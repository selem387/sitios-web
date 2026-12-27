// El embudo del anuncio (27-dic-2026, Sebastián: "él me dice lo quiero, y nosotros le decimos perfecto, te lo estamos preparando"). Es otra
// línea, aparte de las llamadas: aquí el café escribe primero, desde un anuncio de Instagram o Facebook, y no tiene nada hecho.
//   1. Escribe → se le pide UNA cosa: cómo se llama su café.
//   2. Se busca en Google Maps (anuncio_lugares.js). Si hay varios se le pregunta cuál; si no aparece se le pide otra vez y luego lo ve una persona.
//   3. Se le hacen sus páginas y sus 30 publicaciones, se revisan con capturas y le llega una sola liga (anuncio_produccion.js).
// - Quién llegó por el anuncio lo dice WhatsApp en ese primer mensaje, con el número del anuncio. Solo cuentan los anuncios dados de alta en
//   prospeccion.config 'anuncio_ajustes': el número es de Intiviso y por ahí también le escriben sus clientes.
//     { "anuncios": { "<número del anuncio>": "cafeteria" }, "textos": ["¡Hola! Lo quiero para mi café"], "maximo_dia": 10 }
//   textos: el mensaje que el anuncio deja escrito; sirve si WhatsApp no manda de qué anuncio viene.
// - Su negocio queda marcado (negocios.anuncio_en): no entra a la lista de los operadores ni a los negocios libres. Nadie lo llama en frío.
// - Si alguien del equipo le escribe desde el WhatsApp Business, el sistema se calla y la conversación es de esa persona.
// - Después de mandarle su liga sigue el embudo de siempre: sus páginas, sus publicaciones, dominio y plan en la página, y Ari en el WhatsApp.
// Interruptores (automaticos.js), los dos nacen APAGADOS: 'anuncio' (contestar a los cafés) y 'anuncio_solo' (mandar sin que Sebastián lo vea).
import * as pdb from './db.js';
import { encendido } from './automaticos.js';
import { buscarEnGoogle, donde, elegir } from './anuncio_lugares.js';
import { medirTodo } from '../medidor.js';

/** Dos nombres que no aparecen y lo ve una persona. Tres mensajes que no dicen ninguno (preguntas, por ejemplo), también. */
export const INTENTOS = 2, SIN_NOMBRE = 3;
/** Una plática que se quedó sin contestar en estos días ya no espera nada: si vuelve a escribir sin el anuncio, es otra cosa. */
export const DIAS_ESPERA = 7;
const ABIERTOS = ['nombre', 'elegir', 'preparando', 'revisar', 'aprobado', 'enviando', 'persona'];

let listo = null;
export function migrarAnuncio() {
  listo ||= (async () => {
    await (await import('./negocios.js')).migrarNegocios();
    await (await import('./redes_enriquecer.js')).migrar();
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncios (
      id          serial PRIMARY KEY,
      cel         text NOT NULL,                      -- 10 dígitos
      estado      text NOT NULL,                      -- nombre | elegir | preparando | revisar | aprobado | enviando | enviado | persona | no_quiere | ensayado
      ensayo      boolean NOT NULL DEFAULT false,     -- anuncio_ensayo.js: nada de lo suyo sale por WhatsApp ni por Telegram
      anuncio     jsonb,                              -- de qué anuncio llegó
      giro        text,
      dicho       text,                               -- cómo dijo que se llama
      opciones    jsonb,                              -- los que se le preguntaron
      intentos    int NOT NULL DEFAULT 0,             -- veces que no se pudo encontrar
      negocio_id  int,
      paso        text,                               -- paginas | redes | revision | calendario
      fallos      int NOT NULL DEFAULT 0,             -- de este paso; antes de saber cuál es, mensajes que no dicen un nombre
      repasos     int NOT NULL DEFAULT 0,             -- cuántas veces se mandaron rehacer publicaciones que no pasaron
      motivo      text,                               -- por qué lo ve una persona
      revision    jsonb,                              -- qué dijo la revisión de sus páginas y de sus publicaciones
      gasto       jsonb NOT NULL DEFAULT '{}',        -- medidor.js: búsquedas, páginas y revisión (el calendario lleva el suyo en meses.gasto)
      tiempos     jsonb NOT NULL DEFAULT '{}',        -- cuándo terminó cada paso
      ultimo_entrante timestamptz,                    -- WhatsApp deja escribirle libre hasta 24 horas después
      avisado_en  timestamptz,                        -- "seguimos preparándolo"
      empezo_en   timestamptz,
      decidio     text,                               -- quién dijo que se mandara: sebastian | solo
      enviado_en  timestamptz,
      creado      timestamptz NOT NULL DEFAULT now(),
      actualizado timestamptz NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS anuncios_uno ON prospeccion.anuncios (cel) WHERE estado IN (${ABIERTOS.map((x) => `'${x}'`).join(',')});
    CREATE INDEX IF NOT EXISTS anuncios_negocio ON prospeccion.anuncios (negocio_id);
    CREATE TABLE IF NOT EXISTS prospeccion.anuncios_mensajes (
      id serial PRIMARY KEY, anuncio_id int NOT NULL, de text NOT NULL, texto text, externo text, creado timestamptz NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS anuncios_mensajes_externo ON prospeccion.anuncios_mensajes (externo) WHERE externo IS NOT NULL`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}
export const uno = async (sql, p = []) => (await pdb.q(sql, p)).rows[0] || null;
/** Cambia su fila. desde: solo si sigue en ese estado (dos mensajes seguidos no hacen lo mismo dos veces). → la fila, o null */
export async function poner(id, cambios, { desde = null } = {}) {
  const k = Object.keys(cambios), v = k.map((x) => (cambios[x] && typeof cambios[x] === 'object' && !(cambios[x] instanceof Date) ? JSON.stringify(cambios[x]) : cambios[x]));
  return uno(`UPDATE prospeccion.anuncios SET ${k.map((x, i) => `${x}=$${i + 3}`).join(', ')}, actualizado=now() WHERE id=$1 AND ($2::text IS NULL OR estado=$2) RETURNING *`, [id, desde, ...v]);
}

/* ---------------- Ajustes ---------------- */

export const AJUSTES = { anuncios: {}, textos: [], maximo_dia: 10 };
export async function ajustes() {
  const v = (await uno(`SELECT valor FROM prospeccion.config WHERE clave='anuncio_ajustes'`).catch(() => null))?.valor;
  if (!v) return { ...AJUSTES };
  try {
    const j = JSON.parse(v), a = { ...AJUSTES };
    if (j.anuncios && typeof j.anuncios === 'object' && !Array.isArray(j.anuncios)) a.anuncios = Object.fromEntries(Object.entries(j.anuncios).filter(([k, g]) => /^\d{5,}$/.test(k) && typeof g === 'string'));
    if (Array.isArray(j.textos)) a.textos = j.textos.filter((t) => typeof t === 'string' && plano(t).length > 8);
    if (Number.isInteger(j.maximo_dia) && j.maximo_dia >= 0) a.maximo_dia = j.maximo_dia;
    return a;
  } catch { console.error('[anuncio] anuncio_ajustes no es JSON: ningún anuncio dado de alta'); return { ...AJUSTES }; }
}
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** ¿Viene de un anuncio nuestro? → { giro } o null */
export function esDelAnuncio(m, a) {
  if (m.anuncio) return m.anuncio.tipo !== 'post' && a.anuncios[m.anuncio.id] ? { giro: a.anuncios[m.anuncio.id] } : null;
  const t = plano(m.texto);
  return a.textos.some((x) => t.startsWith(plano(x))) ? { giro: 'cafeteria' } : null;
}

/* ---------------- Lo que se le dice ---------------- */

export const TEXTOS = {
  nombre: '¡Perfecto! Para prepararte tu página web y tus publicaciones solo necesito un dato: ¿cómo se llama tu café?',
  ninguno: '¿Me escribes el nombre como aparece en Google Maps, con la colonia o la calle?',
  otraVez: 'Primero te lo preparamos y lo ves sin pagar nada. Para empezar solo dime cómo se llama tu café.',
  escribelo: 'Por aquí no puedo oír notas de voz. ¿Me escribes cómo se llama tu café?',
  noAparece: (dicho) => `No encontré "${dicho}" en Google Maps. ¿Me lo escribes como aparece ahí, con la colonia o la calle?`,
  esEste: (x) => `¿Es este?\n\n*${x.nombre}*\n${donde(x.direccion)}\n\nContéstame sí o no.`,
  cual: (l) => `Encontré varios con ese nombre. ¿Cuál es el tuyo? Contéstame con el número.\n\n${l.map((x, i) => `${i + 1}. *${x.nombre}*, ${donde(x.direccion)}`).join('\n')}\n0. Ninguno de estos`,
  numero: 'Contéstame solo con el número, por favor. Si no es ninguno, 0.',
  preparando: (x) => `¡Listo! Ya estamos preparando lo de *${x.nombre}* (${donde(x.direccion)}): tus propuestas de página web y 30 publicaciones con video, con tu propio contenido. Te llega por aquí en cuanto esté.\n\nSi no es ese café, dímelo y lo corregimos.`,
  seguimos: 'Seguimos con lo de tu café. En cuanto esté te llega por aquí.',
  persona: 'Gracias. Lo va a ver una persona del equipo y te escribe por aquí.',
  adios: 'Entendido, no te escribimos más. ¡Gracias!',
};

/* ---------------- Entender lo que contesta ---------------- */

const SOLO_LO_QUIERE = /^(?:(?:hola+|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?|que tal|ok|okay|si|claro|va|por favor|gracias|me interesa|me gustaria|(?:yo )?(?:si )?(?:lo|la|las|los) quiero|quiero (?:uno|una|esto|el mio|la mia|mas informacion|informacion|info|saber mas)|(?:mas )?info(?:rmacion|rmes)?|para mi (?:cafe|negocio|cafeteria)|como (?:le hago|funciona|es)|precio|cuanto cuesta|vi (?:el|su|tu) anuncio)\s*)+$/;
/** El primer mensaje, sin ningún nombre: "Hola, lo quiero para mi café". */
export const soloLoQuiere = (texto, textos = []) => { const t = plano(texto); return !t || textos.some((x) => plano(x) === t) || SOLO_LO_QUIERE.test(t); };
export const noQuiere = (texto) => /^(?:no gracias|no me interesa.*|ya no(?: lo)? (?:quiero|me interesa).*|(?:por favor )?baja(?: por favor)?|(?:me |fue )?(?:me )?equivoque.*|numero equivocado|dejen? de escribir.*|cancelar?(?:lo)?)$/.test(plano(texto));
/** Mientras se prepara: "no es ese", "ese no es mi café", "me equivoqué de nombre". */
export const noEsEse = (texto) => /\bno (?:es|era) (?:ese|esa|este|esta|mi|el mio|el nombre|la direccion)|\b(?:ese|esa|este|esta)s? no (?:es|son)\b|\bes (?:el )?otr[oa]\b|\bno soy (?:ese|esa|de ahi)\b/.test(plano(texto));

const ESQUEMA = { type: 'object', required: ['tipo'], properties: {
  tipo: { type: 'string', enum: ['nombre', 'pregunta', 'no_quiere', 'otro'], description: 'nombre: dice cómo se llama su negocio (aunque además pregunte algo). pregunta: pregunta algo y no dice el nombre. no_quiere: no le interesa o fue un error. otro: nada de eso' },
  nombre: { type: 'string', description: 'El nombre del negocio, tal como lo escribió, sin "se llama" ni "mi café es"' },
  zona: { type: 'string', description: 'Colonia, calle o plaza, solo si la dijo' } } };
/** Sin IA: quita las frases de siempre y se queda con lo demás. */
export function nombreAMano(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim().replace(/^[¡!¿?.,\s]+|[!?.,\s]+$/g, ''), x = t.replace(/^(?:hola|buenas?(?: tardes| noches)?|buenos d[ií]as)[,.! ]+/i, '').replace(/^(?:mi (?:caf[eé]|cafeter[ií]a|negocio) )?(?:se llama|es|somos|soy de|soy)[: ]+/i, '').trim();
  return /\?/.test(String(texto || '')) || !x || x.length > 80 ? { tipo: 'otro' } : { tipo: 'nombre', nombre: x };
}
/** → { tipo, nombre, zona }. Si la IA falla o devuelve algo que él no escribió, se entiende a mano. */
export async function entender(texto, { pedir = null } = {}) {
  try {
    pedir ||= (await import('../entrevista/claude.js')).pedirJSON;
    const r = await pedir({ system: 'Le preguntamos por WhatsApp al dueño de un café cómo se llama su café, para prepararle su página web. Lee lo que contestó. Un nombre puede ser una palabra común ("Luna", "Gracias a Dios", "El No Sé"): si contesta solo eso, es el nombre. No corrijas ni completes el nombre.', contenido: `Contestó: ${String(texto).slice(0, 500)}`, schema: ESQUEMA, max_tokens: 200, timeoutMs: 30000 });
    const d = r.data || {}, nombre = String(d.nombre || '').trim().slice(0, 80);
    if (d.tipo === 'nombre') return nombre && plano(texto).includes(plano(nombre)) ? { tipo: 'nombre', nombre, zona: plano(texto).includes(plano(d.zona)) ? String(d.zona || '').trim().slice(0, 60) : '' } : nombreAMano(texto);
    if (['pregunta', 'no_quiere', 'otro'].includes(d.tipo)) return { tipo: d.tipo };
  } catch (e) { console.error('[anuncio] entender', e.message); }
  return nombreAMano(texto);
}
/** "2", "la 2", "el segundo", "el del centro" → índice, -1 (ninguno) o null (no se entiende). */
export function cualEligio(texto, l) {
  const t = plano(texto), n = t.match(/^(?:el|la|es|es el|es la|opcion|numero|la opcion|el numero)? ?(\d{1,2})$/);
  if (n) return Number(n[1]) === 0 ? -1 : l[Number(n[1]) - 1] ? Number(n[1]) - 1 : null;
  if (/^(?:ningun[oa]?|no|ningun[oa] de (?:estos|esos|ellos)|no es ningun[oa]|no esta|otr[oa])$/.test(t)) return -1;
  if (l.length === 1) return /^(?:si+|sip|claro|correcto|exacto|asi es|ese(?: es)?|es(?:e| ese| el mio)|ese mero|si (?:es )?ese|si es|si (?:claro|gracias|por favor))$/.test(t) ? 0 : null;
  const o = ['primer', 'segund', 'tercer', 'cuart', 'quint'].findIndex((x) => new RegExp(`\\b${x}[oa]?\\b`).test(t));
  if (o >= 0) return l[o] ? o : null;
  // "el del centro", "calle 60": solo si las palabras que dijo están en uno y no en los demás.
  const w = t.split(' ').filter((x) => x.length > 1 && !['el', 'la', 'de', 'del', 'los', 'en', 'es', 'calle', 'colonia', 'que', 'esta'].includes(x));
  if (!w.length) return null;
  const van = l.map((x, i) => [i, plano(`${x.nombre} ${x.direccion}`).split(' ')]).filter(([, p]) => w.every((y) => p.includes(y)));
  return van.length === 1 ? van[0][0] : null;
}

/* ---------------- Mensajes que llegan ---------------- */

export const abierto = (cel, { ensayo = false } = {}) => uno(`SELECT * FROM prospeccion.anuncios WHERE cel=$1 AND ensayo=$2 AND estado = ANY($3) AND NOT (estado IN ('nombre','elegir','persona') AND coalesce(ultimo_entrante, creado) < now() - $4::int * interval '1 day') ORDER BY id DESC LIMIT 1`, [cel, ensayo, ABIERTOS, DIAS_ESPERA]);
const guardarMensaje = async (id, de, texto, externo = null) => (await pdb.q('INSERT INTO prospeccion.anuncios_mensajes (anuncio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id', [id, de, texto, externo])).rows.length > 0;
/** Le contesta y lo deja guardado. */
export async function decirle(a, texto, mandar) {
  const r = await mandar(`52${a.cel}`, texto);
  await guardarMensaje(a.id, 'nosotros', texto, r?.id || null);
  return r;
}

// Los mensajes de un mismo número se atienden en orden: quien escribe "Café" y enseguida "Luna" no abre dos búsquedas a la vez.
const turnos = new Map();
function enOrden(cel, f) {
  const p = (turnos.get(cel) || Promise.resolve()).catch(() => {}).then(f);
  turnos.set(cel, p);
  return p.finally(() => { if (turnos.get(cel) === p) turnos.delete(cel); });
}

/** m = leerEntrante(). → lo que contesta el webhook, o null si no es de aquí. deps: { mandar(destino, texto), segundoPlano, avisar?, pedir?, buscar?, ensayo? } */
export async function alLlegar(m, deps) {
  const { ensayo = false, segundoPlano } = deps;
  if (!ensayo && !(await encendido('anuncio'))) return null;
  await migrarAnuncio();
  let a = await abierto(m.de, { ensayo });
  const aj = await ajustes(), viene = ensayo ? { giro: 'cafeteria' } : esDelAnuncio(m, aj);
  if (!a) {
    if (!viene) { if (m.anuncio) console.log(`[anuncio] llegó del anuncio ${m.anuncio.id || '(sin número)'}, que no está dado de alta: sigue lo de siempre`); return null; }
    // Una plática vieja sin contestar se cierra: esta empieza de cero.
    await pdb.q(`UPDATE prospeccion.anuncios SET estado='no_quiere', motivo='no contestó', actualizado=now() WHERE cel=$1 AND ensayo=$2 AND estado = ANY($3)`, [m.de, ensayo, ABIERTOS]);
    a = await uno(`INSERT INTO prospeccion.anuncios (cel, estado, ensayo, anuncio, giro, ultimo_entrante) VALUES ($1,'nombre',$2,$3,$4,now()) ON CONFLICT DO NOTHING RETURNING *`, [m.de, ensayo, m.anuncio ? JSON.stringify(m.anuncio) : null, viene.giro])
      || await abierto(m.de, { ensayo });
    a.nuevo = true;
    console.log(`[anuncio] ${a.id} escribió por el anuncio${m.anuncio?.id ? ` ${m.anuncio.id}` : ''}`);
  }
  if (!(await guardarMensaje(a.id, 'cafe', m.texto, m.id))) return { atiende: true, repetido: true };
  await poner(a.id, { ultimo_entrante: new Date() });
  const nuevo = Boolean(a.nuevo);
  segundoPlano(() => enOrden(m.de, async () => {
    const f = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [a.id]), g = structuredClone(f.gasto || {});
    try { await medirTodo(g, () => contestar({ ...f, nuevo }, m, aj, deps)); } finally { await poner(f.id, { gasto: g }); }
  }));
  return { atiende: true, anuncio: true };
}

/** Lo deja en manos de una persona y le avisa a Sebastián. decir: además se lo dice al café. */
export async function aPersona(a, motivo, { mandar = null, avisar = null, decir = false } = {}) {
  a = (await poner(a.id, { estado: 'persona', motivo })) || a;
  console.log(`[anuncio] ${a.id} lo ve una persona: ${motivo}`);
  if (decir) await decirle(a, TEXTOS.persona, mandar).catch((e) => console.error('[anuncio] avisarle que lo ve una persona', a.id, e.message));
  const P = await import('./anuncio_produccion.js');
  await (avisar || P.avisarle)(a, await P.textoPersona(a, motivo));
}

async function contestar(a, m, aj, { mandar, pedir = null, buscar = buscarEnGoogle, avisar = null }) {
  const di = (t) => decirle(a, t, mandar), texto = m.texto, P = () => import('./anuncio_produccion.js');
  const persona = (motivo) => aPersona(a, motivo, { mandar, avisar, decir: true });
  if (noQuiere(texto) && a.estado !== 'persona') { await poner(a.id, { estado: 'no_quiere', motivo: 'dijo que no' }); return di(TEXTOS.adios); }
  if (a.estado === 'persona') return (avisar || (await P()).avisarle)(a, await (await P()).textoEscribio(a, texto));
  if (['preparando', 'revisar', 'aprobado', 'enviando'].includes(a.estado)) {
    if (noEsEse(texto)) return persona(`dice que no es el café que se le está preparando: "${texto.slice(0, 200)}"`);
    await (avisar || (await P()).avisarle)(a, await (await P()).textoEscribio(a, texto));
    // Una vez cada seis horas: si escribe varias veces no se le repite.
    const mio = await uno(`UPDATE prospeccion.anuncios SET avisado_en=now() WHERE id=$1 AND (avisado_en IS NULL OR avisado_en < now() - interval '6 hours') RETURNING id`, [a.id]);
    return mio ? di(TEXTOS.seguimos) : null;
  }
  if (/^\(mandó una nota de voz\)$/.test(texto)) return di(TEXTOS.escribelo);
  if (a.estado === 'elegir') {
    const i = cualEligio(texto, a.opciones || []);
    if (i >= 0 && i !== null) return preparar(a, a.opciones[i], { di });
    // Dijo que ninguno, o contestó con otro nombre: se busca otra vez, y a la segunda lo ve una persona.
    const x = i === -1 ? null : await entender(texto, { pedir });
    if (x?.tipo === 'nombre') return buscarlo(a, x, { di, persona, buscar });
    if (a.intentos + 1 >= INTENTOS) return persona(i === -1 ? `ninguno de los que salen en Google Maps con "${a.dicho}" es el suyo` : `se le preguntó cuál era su café y contestó: "${texto.slice(0, 200)}"`);
    await poner(a.id, { intentos: a.intentos + 1, ...(i === -1 ? { estado: 'nombre', opciones: null } : {}) });
    return di(i === -1 ? TEXTOS.ninguno : a.opciones.length === 1 ? TEXTOS.esEste(a.opciones[0]) : TEXTOS.numero);
  }
  if (a.nuevo && soloLoQuiere(texto, aj.textos)) return di(TEXTOS.nombre);
  const x = soloLoQuiere(texto, aj.textos) ? { tipo: 'pregunta' } : await entender(texto, { pedir });
  if (x.tipo === 'nombre') return buscarlo(a, x, { di, persona, buscar });
  if (x.tipo === 'no_quiere') { await poner(a.id, { estado: 'no_quiere', motivo: 'dijo que no' }); return di(TEXTOS.adios); }
  if (a.nuevo) return di(TEXTOS.nombre);
  if (a.fallos + 1 >= SIN_NOMBRE) return persona(`no dijo cómo se llama su café. Lo último que escribió: "${texto.slice(0, 200)}"`);
  await poner(a.id, { fallos: a.fallos + 1 });
  return di(TEXTOS.otraVez);
}

async function buscarlo(a, { nombre, zona = '' }, { di, persona, buscar }) {
  let lugares;
  try { lugares = await buscar(nombre, { zona }); } catch (e) { console.error('[anuncio] búsqueda', a.id, e.message); await poner(a.id, { dicho: nombre }); return persona(`se llama "${nombre}", pero no se pudo buscar en Google Maps (${e.message.slice(0, 120)})`); }
  const r = elegir(nombre, lugares, { cel: a.cel });
  console.log(`[anuncio] ${a.id} "${nombre}": ${lugares.length} en Google, ${r.es}${r.es === 'uno' ? ` ${r.lugar.nombre}${r.seguro ? '' : ' (hay que preguntarle)'}` : r.es === 'varios' ? ` ${r.lugares.map((x) => x.nombre).join(' | ')}` : ''}`);
  if (r.es === 'uno' && r.seguro) return preparar({ ...a, dicho: nombre }, r.lugar, { di });
  if (r.es === 'ninguno') {
    if (a.intentos + 1 >= INTENTOS) { await poner(a.id, { dicho: nombre }); return persona(`dijo que se llama "${nombre}" y no aparece en Google Maps`); }
    await poner(a.id, { estado: 'nombre', dicho: nombre, opciones: null, intentos: a.intentos + 1 });
    return di(TEXTOS.noAparece(nombre));
  }
  const l = r.es === 'uno' ? [r.lugar] : r.lugares;
  await poner(a.id, { estado: 'elegir', dicho: nombre, opciones: l });
  return di(r.es === 'uno' ? TEXTOS.esEste(l[0]) : TEXTOS.cual(l));
}

async function preparar(a, lugar, { di }) {
  // Si alguien más lo adelantó (o contestó dos veces), no se empieza dos veces.
  const f = await poner(a.id, { estado: 'preparando', paso: 'paginas', dicho: a.dicho || lugar.nombre, opciones: [lugar], fallos: 0 }, { desde: a.estado });
  if (!f) return null;
  await di(TEXTOS.preparando(lugar));
  // La fila lo toma en su siguiente vuelta; aquí solo se da de alta, para que nadie lo llame en frío desde este momento.
  return (await import('./anuncio_produccion.js')).darDeAlta(f, lugar);
}

/* ---------------- Alguien del equipo entró ---------------- */

/** s = leerSaliente(): el mensaje que una persona mandó desde el WhatsApp Business. El sistema ya no le escribe a ese café. */
export async function alIntervenir(s) {
  if (!(await encendido('anuncio'))) return null;
  await migrarAnuncio();
  const a = await abierto(s.a);
  if (!a) return null;
  await guardarMensaje(a.id, 'equipo', s.texto, s.ids[0] || null);
  // Le mandaron a mano la liga de sus propuestas (pasaron las 24 horas, o WhatsApp no aceptó la del sistema): sigue el embudo de siempre.
  const n = a.negocio_id ? await pdb.porId(a.negocio_id) : null;
  if (n && s.texto.includes(`/p/${n.folio}`)) { await (await import('./anuncio_produccion.js')).yaSalio(a, n, { texto: s.texto, externo: s.ids[0] || null, aMano: true }); return { atiende: true, operador: true, primero: true }; }
  if (a.estado !== 'persona') { await poner(a.id, { estado: 'persona', motivo: 'alguien del equipo le escribió desde WhatsApp Business' }); console.log(`[anuncio] ${a.id} lo lleva una persona: le escribieron desde WhatsApp Business`); }
  return { atiende: true, operador: true };
}
