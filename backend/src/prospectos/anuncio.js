// El embudo del anuncio (27-dic-2026, Sebastián: "él me dice lo quiero, y nosotros le decimos perfecto, te lo estamos preparando"). Es otra
// línea, aparte de las llamadas: aquí el negocio (café, restaurante o salón de belleza, según el anuncio) escribe primero, desde un anuncio de Instagram o Facebook, y no tiene nada hecho.
//   1. Escribe → se le pregunta cómo se llama su negocio.
//   2. Se busca en Google Maps (anuncio_lugares.js) y siempre se le pregunta "¿Ese es tu negocio?", con botones. Si hay varios, cuál; si no aparece
//      se le pide el nombre otra vez y luego lo ve una persona.
//   3. Su Instagram, su Facebook, y su primera publicación en cuanto está, para que diga si le gusta (anuncio_platica.js, 31-dic-2026).
//   4. Mientras, se le hacen sus páginas y sus 30 publicaciones, se revisan y le llegan: primero las publicaciones y al final su página (anuncio_produccion.js).
// - El anuncio es de TimeWins. Se le contesta siempre por el número al que escribió (columna desde).
// - Quién llegó por el anuncio lo dice WhatsApp en ese primer mensaje, con el número del anuncio. Solo cuentan los anuncios dados de alta en
//   prospeccion.config 'anuncio_ajustes': a ese número también pueden escribirle clientes.
//     { "anuncios": { "<número del anuncio>": "cafeteria", "<otro>": "restaurante", "<otro>": "belleza" }, "textos": ["¡Hola! Lo quiero para mi café", { "texto": "¡Hola! Lo quiero para mi restaurante", "giro": "restaurante" }, { "texto": "¡Hola! Lo quiero para mi salón", "giro": "belleza" }], "avisar_desde": 20, "pruebas": [] }
//   textos: el mensaje que el anuncio deja escrito; sirve si WhatsApp no manda de qué anuncio viene. Sin giro, es de cafés.
//   avisar_desde: se atienden todos los que lleguen (31-dic-2026, sin máximo por día); al pasar de estos en un día se le avisa a Sebastián, y otra vez cada tantos.
//   pruebas: celulares de 10 dígitos para los que el embudo corre como si fuera de verdad aunque el interruptor esté apagado, y que pueden empezar otra vez cuantas
//     veces quieran. Vacío, nadie. Escriben el mensaje de "textos" o tocan un anuncio dado de alta, igual que cualquiera.
// - Su negocio queda marcado (negocios.anuncio_en): no entra a la lista de los operadores ni a los negocios libres. Nadie lo llama en frío.
// - Si alguien del equipo le escribe desde el WhatsApp Business, el sistema se calla y la conversación es de esa persona.
// - Después de mandarle su liga sigue el embudo de siempre: sus páginas, sus publicaciones, dominio y plan en la página, y Ari en el WhatsApp.
// Interruptores (automaticos.js), los dos nacen APAGADOS: 'anuncio' (contestar a los cafés) y 'anuncio_solo' (mandar sin que Sebastián lo vea).
import * as pdb from './db.js';
import { encendido } from './automaticos.js';
import { buscarEnGoogle, donde, elegir } from './anuncio_lugares.js';
import { medirTodo } from '../medidor.js';
import { dejarDe } from './anuncio_gasto.js';
import { aTiempo, guardarFoto, ponerRedes, quitarRedes, redesDe, yaEsTodo } from './anuncio_material.js';
import { buscarAntes, conBotones, conLista, contestarMuestra, contestarRedes, empezarRedes, enRedes, esNo, esSi, idDe, olvidarAntes, repetirAbierta, TEXTOS, tocoDe, yaLasVio } from './anuncio_platica.js';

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
    ALTER TABLE prospeccion.anuncios ADD COLUMN IF NOT EXISTS fotos jsonb NOT NULL DEFAULT '[]', -- las que mandó por WhatsApp: [{ clave, url, en }]
      ADD COLUMN IF NOT EXISTS redes jsonb,                 -- { instagram, facebook } que dio
      ADD COLUMN IF NOT EXISTS pedido_en timestamptz,       -- cuándo se le pidieron
      ADD COLUMN IF NOT EXISTS espera_hasta timestamptz,    -- hasta cuándo se le espera antes de empezar
      ADD COLUMN IF NOT EXISTS desde text,                  -- el número nuestro al que escribió: por ahí se le contesta
      ADD COLUMN IF NOT EXISTS platica jsonb NOT NULL DEFAULT '{}'; -- en qué va de sus redes y de sus publicaciones (anuncio_platica.js)
    ALTER TABLE prospeccion.anuncios ADD COLUMN IF NOT EXISTS recordado_en timestamptz, -- "¿Seguimos con tus publicaciones?": uno por negocio, se marca antes de mandarlo
      ADD COLUMN IF NOT EXISTS avance jsonb NOT NULL DEFAULT '{}',  -- hasta cuántas se le dijo que van: { "0": 9 } sin cambios, { "1": 3 } con el que pidió
      ADD COLUMN IF NOT EXISTS avisos jsonb NOT NULL DEFAULT '{}';  -- lo apartado y lo detenido que ya se le dijo a Sebastián
    ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS anuncio_wa text; -- el número nuestro al que escribió: los botones de WhatsApp de sus páginas llevan ahí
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

export const AJUSTES = { anuncios: {}, textos: [], avisar_desde: 20, pruebas: [] };
export async function ajustes() {
  const v = (await uno(`SELECT valor FROM prospeccion.config WHERE clave='anuncio_ajustes'`).catch(() => null))?.valor;
  if (!v) return { ...AJUSTES };
  try {
    const j = JSON.parse(v), a = { ...AJUSTES };
    if (j.anuncios && typeof j.anuncios === 'object' && !Array.isArray(j.anuncios)) a.anuncios = Object.fromEntries(Object.entries(j.anuncios).filter(([k, g]) => /^\d{5,}$/.test(k) && typeof g === 'string'));
    if (Array.isArray(j.textos)) a.textos = j.textos.filter((t) => plano(textoDe(t)).length > 8);
    if (Number.isInteger(j.avisar_desde) && j.avisar_desde > 0) a.avisar_desde = j.avisar_desde;
    if (Array.isArray(j.pruebas)) a.pruebas = j.pruebas.map(String).filter((x) => /^\d{10}$/.test(x));
    return a;
  } catch { console.error('[anuncio] anuncio_ajustes no es JSON: ningún anuncio dado de alta'); return { ...AJUSTES }; }
}
/** ¿El embudo le contesta a este celular? Con el interruptor encendido, a todos; apagado, solo a los de prueba. */
export const leToca = async (cel, aj = null) => (await encendido('anuncio')) || (aj || await ajustes()).pruebas.includes(String(cel));
/** Un celular de prueba que ya recorrió el embudo y empieza otra vez, o que va a media plática: su mensaje es de aquí aunque su número ya sea el de otro negocio. */
export async function deLaPrueba(m) {
  const aj = await ajustes();
  if (!aj.pruebas.includes(m.de)) return false;
  await migrarAnuncio();
  return Boolean(esDelAnuncio(m, aj) || await abierto(m.de));
}
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const textoDe = (t) => (typeof t === 'string' ? t : typeof t?.texto === 'string' ? t.texto : '');
/** ¿Viene de un anuncio nuestro? → { giro } o null */
export function esDelAnuncio(m, a) {
  if (m.anuncio) return m.anuncio.tipo !== 'post' && a.anuncios[m.anuncio.id] ? { giro: a.anuncios[m.anuncio.id] } : null;
  const t = plano(m.texto), x = a.textos.find((y) => t.startsWith(plano(textoDe(y))));
  return x ? { giro: x.giro || 'cafeteria' } : null;
}

/* ---------------- Lo que se le dice ---------------- */

/** Cómo se le dice a su negocio, según el giro del anuncio. Uno que no está aquí: "tu negocio". */
export const PALABRA = { cafeteria: 'café', restaurante: 'restaurante', belleza: 'salón' };
/** Aprobado por Sebastián, 31-dic-2026: va literal, una sola vez por negocio (anuncio_produccion.js, recordar). */
export const RECORDATORIO = '¿Seguimos con tus publicaciones? Son gratis y sin compromiso. Contéstame y continúas donde te quedaste.';
export const palabraDe = (giro) => PALABRA[giro] || 'negocio';
/**
 * Los textos para un giro. 30-dic-2026, Sebastián: una sola pregunta por mensaje, sin pedirle la zona, y siempre "¿Ese es tu negocio?" antes de
 * empezar. El 27 dijo que "lo de tu café" suena demasiado informal.
 */
export function textosDe(giro) {
  const x = palabraDe(giro);
  return {
    // 31-dic-2026, Sebastián: la página se anuncia desde el principio y llega al final. Que va con su plan se le dice donde la elige (TEXTO_PAGINA).
    nombre: '¡Hola! Te preparamos gratis 30 publicaciones para tus redes y al final te regalamos tu página web. ¿Cómo se llama tu negocio?',
    soloNombre: '¿Cómo se llama tu negocio?',
    yElNombre: '¡Gracias! Ya lo guardé. ¿Cómo se llama tu negocio?',
    ninguno: '¿Me escribes el nombre como aparece en Google Maps?',
    otraVez: 'Primero te lo preparamos y lo ves sin pagar nada. ¿Cómo se llama tu negocio?',
    escribelo: 'Por aquí no puedo oír notas de voz. ¿Me escribes cómo se llama tu negocio?',
    noAparece: (dicho) => `No encontré "${dicho}" en Google Maps. ¿Me lo escribes como aparece ahí?`,
    esEste: (l) => `*${l.nombre}*\n${donde(l.direccion)}\n\n¿Ese es tu negocio?`,
    cual: (l) => `Encontré varios con ese nombre. ¿Cuál es tu negocio?\n\n${l.map((y, i) => `${i + 1}. *${y.nombre}*, ${donde(y.direccion)}`).join('\n')}`,
    graciasRed: (red, pide) => `¡Gracias! Ya guardé tu ${red}.${pide ? ' Si tienes fotos que te gusten, mándamelas por aquí.' : ''}`,
    graciasFotos: '¡Gracias por tus fotos! Si tienes más, mándalas de una vez y las usamos.',
    graciasFotosTarde: '¡Gracias! Ya guardé tus fotos.',
    seguimos: `Seguimos preparando las publicaciones de tu ${x}. En cuanto estén te llegan por aquí, y al final tu página web.`,
    persona: 'Gracias. Lo va a ver una persona del equipo y te escribe por aquí.',
    adios: 'Entendido, no te escribimos más. ¡Gracias!',
  };
}

/* ---------------- Entender lo que contesta ---------------- */

/** Con una pregunta abierta sobre sus redes o sus publicaciones, "me equivoqué", "no quiero" o "cancelar" contestan esa pregunta. */
const yaNoQuiereNada = (texto) => noQuiere(texto) && !/^(?:(?:me |fue )?(?:me )?equivoque|no(?: lo)? quiero|cancelar?(?:lo)?|no gracias)\b(?! de numero)/.test(plano(texto));
const SOLO_LO_QUIERE = /^(?:(?:hola+|buen(?:os|as)?(?: (?:dias?|tardes?|noches?))?|que tal|ok|okay|si|claro|va|por favor|gracias|me interesa|me gustaria|(?:yo )?(?:si )?(?:lo|la|las|los) quiero|quiero (?:uno|una|esto|el mio|la mia|mas informacion|informacion|info|saber mas)|(?:mas )?info(?:rmacion|rmes)?|para mi (?:cafe|negocio|cafeteria|restaurante?|restaurant|taqueria|cocina|salon(?: de (?:belleza|unas))?|estetica|peluqueria|barberia|spa)|como (?:le hago|funciona|es)|precio|cuanto cuesta|vi (?:el|su|tu) anuncio)\s*)+$/;
/** El primer mensaje, sin ningún nombre: "Hola, lo quiero para mi café". */
export const soloLoQuiere = (texto, textos = []) => { const t = plano(texto); return !t || textos.some((x) => plano(textoDe(x)) === t) || SOLO_LO_QUIERE.test(t); };
export const noQuiere = (texto) => /^(?:no gracias|(?:no|ya no)(?: lo)?(?: me interesa| quiero nada| quiero)(?: (?:gracias|nada|ya|por ahora|el servicio|la pagina|lo de la pagina|las publicaciones|muchas))*|(?:por favor )?baja(?: por favor)?|(?:me |fue )?(?:me )?equivoque(?: (?:de numero|gracias|perdon|disculpa|disculpe))*|numero equivocado|(?:ya )?dejen? de (?:escribir\w*|molestar\w*|mandar\w*)(?: .*)?|(?:(?:hola|oigan?|por favor|porfa|ya) )*no (?:me|nos) (?:(?:vuelvan?|vuelvas) a )?(?:escrib\w+|molest\w+|(?:mand|envi)\w+ (?:ya |mas |nada |mensajes?)\b.*|(?:mand|envi)\w+ (?:mas|nada))(?: (?:mas|por favor|porfa|gracias|ya|nada))*|(?:por favor )?(?:quit|borr|elimin|saqu)[ae]n?(?:me|nos) de (?:su|la|esta|sus) lista.*|cancelar?(?:lo)?)$/.test(plano(texto));
/** Mientras se prepara: "no es ese", "ese no es mi café", "me equivoqué de nombre". */
export const noEsSuNegocio = (texto) => /\bno (?:es|era|son) (?:mi|nuestr[oa]|el|la) (?:negocio|empresa|local)\b(?! que)|\b(?:me )?equivoca\w* de negocio\b|\b(?:ese|este) negocio no es\b/.test(plano(texto));
export const noEsEse = (texto) => /\bno (?:es|era) (?:ese|esa|este|esta|mi|el mio|el nombre|la direccion)|\b(?:ese|esa|este|esta)s? no (?:es|son)\b|\bes (?:el )?otr[oa]\b|\bno soy (?:ese|esa|de ahi)\b/.test(plano(texto));

const ESQUEMA = { type: 'object', required: ['tipo'], properties: {
  tipo: { type: 'string', enum: ['nombre', 'pregunta', 'no_quiere', 'otro'], description: 'nombre: dice cómo se llama su negocio (aunque además pregunte algo). pregunta: pregunta algo y no dice el nombre. no_quiere: no le interesa o fue un error. otro: nada de eso' },
  nombre: { type: 'string', description: 'El nombre del negocio, tal como lo escribió, sin "se llama" ni "mi café es"' },
  zona: { type: 'string', description: 'Colonia, calle o plaza, solo si la dijo' } } };
/** Sin IA: quita las frases de siempre y se queda con lo demás. */
export function nombreAMano(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim().replace(/^[¡!¿?.,\s]+|[!?.,\s]+$/g, ''), x = t.replace(/^(?:hola|buenas?(?: tardes| noches)?|buenos d[ií]as)[,.! ]+/i, '').replace(/^(?:mi (?:caf[eé]|cafeter[ií]a|negocio|restaurante?|taquer[ií]a|sal[oó]n(?: de (?:belleza|u[ñn]as))?|est[eé]tica|peluquer[ií]a|barber[ií]a|spa) )?(?:se llama|es|somos|soy de|soy)[: ]+/i, '').trim();
  return /\?/.test(String(texto || '')) || !x || x.length > 80 ? { tipo: 'otro' } : { tipo: 'nombre', nombre: x };
}
/** → { tipo, nombre, zona }. Si la IA falla o devuelve algo que él no escribió, se entiende a mano. */
export async function entender(texto, { pedir = null, giro = 'cafeteria' } = {}) {
  try {
    pedir ||= (await import('../entrevista/claude.js')).pedirJSON;
    const r = await pedir({ system: `Le preguntamos por WhatsApp ${giro === 'belleza' ? 'a quien lleva un salón de belleza' : `al dueño de un ${palabraDe(giro)}`} cómo se llama su ${palabraDe(giro)}, para prepararle su página web. Lee lo que contestó. Un nombre puede ser una palabra común ("Luna", "Gracias a Dios", "El No Sé"): si contesta solo eso, es el nombre. No corrijas ni completes el nombre. Si además da su cuenta de Instagram, esa no es el nombre.`, contenido: `Contestó: ${String(texto).slice(0, 500)}`, schema: ESQUEMA, max_tokens: 200, timeoutMs: 30000 });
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

/** Una frase corta que solo pregunta el precio. "Café Precio Justo" no lo es. */
const PREGUNTA_PRECIO = /^(?:(?:hola|oye|disculpa|perdon|pero|y|ok|si|aja) )*(?:(?:que |cual es (?:el |su )?)?(?:precio|costo)s?|(?:esto |eso )?(?:cuanto|en cuanto|a cuanto|como cuanto)\b.{0,40}|(?:esto |eso )?(?:tiene|tienen|lleva) (?:algun )?(?:costo|precio)|(?:es|esto es|de verdad es|si es) gratis|(?:hay|tengo) que pagar.{0,20}|(?:me )?cobran?(?: algo)?)$/;

/* ---------------- Mensajes que llegan ---------------- */

export const abierto = (cel, { ensayo = false } = {}) => uno(`SELECT * FROM prospeccion.anuncios WHERE cel=$1 AND ensayo=$2 AND estado = ANY($3) AND NOT (estado IN ('nombre','elegir','persona') AND coalesce(ultimo_entrante, creado) < now() - $4::int * interval '1 day') ORDER BY id DESC LIMIT 1`, [cel, ensayo, ABIERTOS, DIAS_ESPERA]);
const guardarMensaje = async (id, de, texto, externo = null) => (await pdb.q('INSERT INTO prospeccion.anuncios_mensajes (anuncio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id', [id, de, texto, externo])).rows.length > 0;
/** ¿Ya se le dijo eso hace poco? Quien manda diez fotos recibe un solo "gracias". */
const yaSeLeDijo = async (a, texto, minutos = 60) => Boolean(await uno(`SELECT 1 FROM prospeccion.anuncios_mensajes WHERE anuncio_id=$1 AND de='nosotros' AND texto=$2 AND creado > now() - $3::int * interval '1 minute' LIMIT 1`, [a.id, texto, minutos]));
/** Le contesta y lo deja guardado. mensaje: un texto, o uno con botones (anuncio_platica.js). */
export async function decirle(a, mensaje, mandar) {
  const texto = typeof mensaje === 'string' ? mensaje : `${mensaje.texto}\n[${mensaje.botones.join('] [')}]`, r = await mandar(`52${a.cel}`, mensaje, { desde: a.desde || null });
  await guardarMensaje(a.id, 'nosotros', texto, r?.id || null);
  return r;
}

// Los mensajes de un mismo número se atienden en orden: quien escribe "Café" y enseguida "Luna" no abre dos búsquedas a la vez.
const turnos = new Map();
export function enOrden(cel, f) {
  const p = (turnos.get(cel) || Promise.resolve()).catch(() => {}).then(f);
  turnos.set(cel, p);
  return p.finally(() => { if (turnos.get(cel) === p) turnos.delete(cel); });
}

/** m = leerEntrante(). → lo que contesta el webhook, o null si no es de aquí. deps: { mandar(destino, texto), segundoPlano, avisar?, pedir?, buscar?, bajar?, ensayo?, giro? } */
export async function alLlegar(m, deps) {
  const { ensayo = false, segundoPlano } = deps;
  const aj = await ajustes();
  if (!ensayo && !(await leToca(m.de, aj))) return null;
  await migrarAnuncio();
  let a = await abierto(m.de, { ensayo });
  const viene = ensayo ? { giro: deps.giro || 'cafeteria' } : esDelAnuncio(m, aj);
  if (!a) {
    if (!viene) { if (m.anuncio) console.log(`[anuncio] llegó del anuncio ${m.anuncio.id || '(sin número)'}, que no está dado de alta: sigue lo de siempre`); return null; }
    // Una plática vieja sin contestar se cierra: esta empieza de cero.
    await pdb.q(`UPDATE prospeccion.anuncios SET estado='no_quiere', motivo='no contestó', actualizado=now() WHERE cel=$1 AND ensayo=$2 AND estado = ANY($3)`, [m.de, ensayo, ABIERTOS]);
    a = await uno(`INSERT INTO prospeccion.anuncios (cel, estado, ensayo, anuncio, giro, desde, platica, ultimo_entrante) VALUES ($1,'nombre',$2,$3,$4,$5,$6,now()) ON CONFLICT DO NOTHING RETURNING *`, [m.de, ensayo, m.anuncio ? JSON.stringify(m.anuncio) : null, viene.giro, m.a || null, JSON.stringify(deps.platica || {})])
      || await abierto(m.de, { ensayo });
    a.nuevo = true;
    console.log(`[anuncio] ${a.id} escribió por el anuncio${m.anuncio?.id ? ` ${m.anuncio.id}` : ''}`);
  }
  if (!(await guardarMensaje(a.id, 'cafe', m.texto, m.id))) return { atiende: true, repetido: true };
  await poner(a.id, { ultimo_entrante: new Date() });
  const nuevo = Boolean(a.nuevo);
  segundoPlano(() => enOrden(m.de, async () => {
    const f = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [a.id]), g = {}; // solo lo de este mensaje: mientras, otro paso puede estar anotando lo suyo
    try { await medirTodo(g, () => contestar({ ...f, nuevo }, m, aj, deps)); } finally { await (await import('./anuncio_produccion.js')).sumar(f.id, g); }
  }));
  return { atiende: true, anuncio: true };
}

/** Lo deja en manos de una persona y le avisa a Sebastián. decir: además se lo dice al café. */
export async function aPersona(a, motivo, { mandar = null, avisar = null, decir = false } = {}) {
  a = (await poner(a.id, { estado: 'persona', motivo })) || a;
  console.log(`[anuncio] ${a.id} lo ve una persona: ${motivo}`);
  if (decir) await decirle(a, textosDe(a.giro).persona, mandar).catch((e) => console.error('[anuncio] avisarle que lo ve una persona', a.id, e.message));
  const P = await import('./anuncio_produccion.js');
  await (avisar || P.avisarle)(a, await P.textoPersona(a, motivo));
}

// Contesta al recordatorio sin decir nada más: "sí", "ok", "hola", "sí, seguimos". No contesta la pregunta de antes: se le repite.
const SIGO = new Set('si sip claro ok okay va dale orale simon aja hola buenas buenos buen dia dias tarde tardes noche noches seguimos sigamos sigue sigan seguir continuamos continuemos continuar adelante gracias por favor porfa quiero que con mis publicaciones listo aqui estoy perdon'.split(' '));
const soloSigue = (t) => { const x = plano(t); return Boolean(x) ? x.split(' ').every((w) => SIGO.has(w)) : esSi(t); };
const trasRecordatorio = async (a) => Boolean(a.recordado_en) && (await uno(`SELECT texto FROM prospeccion.anuncios_mensajes WHERE anuncio_id=$1 AND de='nosotros' ORDER BY id DESC LIMIT 1`, [a.id]))?.texto === RECORDATORIO;

async function contestar(a, m, aj, { mandar, pedir = null, buscar = buscarEnGoogle, avisar = null, bajar = null, conFotosNuevas = null, redes = {} }) {
  const T = textosDe(a.giro), di = (t) => decirle(a, t, mandar), unaVez = async (t, minutos) => ((await yaSeLeDijo(a, t, minutos)) ? null : di(t)), P = () => import('./anuncio_produccion.js');
  const avisa = async (t) => (avisar || (await P()).avisarle)(a, t), escribio = async (t) => avisa(await (await P()).textoEscribio(a, t));
  const persona = (motivo) => { if (haciendo) dejarDe(a.negocio_id); return aPersona(a, motivo, { mandar, avisar, decir: true }); }, haciendo = ['preparando', 'revisar', 'aprobado', 'enviando'].includes(a.estado);

  // Su foto se guarda en cualquier momento: la liga de WhatsApp caduca. Lo que escribió con ella se atiende como un mensaje más.
  if (haciendo) await yaLasVio(a);
  const callado = haciendo && a.platica?.humano; // ya habló con él alguien del equipo: el sistema no le contesta, y lo suyo se sigue haciendo
  if (m.imagen) {
    const r = await guardarFoto(a, m.imagen, { deps: { ...(bajar ? { bajar } : {}), ...(conFotosNuevas ? { conFotosNuevas } : {}) } }).catch((e) => ({ error: e }));
    if (r.error) {
      console.error('[anuncio] foto', a.id, r.error.message);
      if (r.error.amable && a.estado !== 'persona' && !callado) await unaVez(r.error.message, 10);
      else if (!r.error.amable || callado) await escribio('(mandó una foto que no se pudo guardar; está en la conversación de WhatsApp Business)');
    } else if (!r.ya) {
      const aviso = r.entra ? r.tarde ? '(está mandando fotos; se guardan solas y entran en las publicaciones que faltan)' : '(está mandando fotos; se guardan solas y entran en sus páginas y sus publicaciones)' : '(está mandando fotos; se guardan solas, pero ya no entran en lo que se le está haciendo)';
      // Un "gracias" y un aviso por tanda, no uno por foto.
      if (callado) { if (r.primera) await escribio(aviso); }
      else if (haciendo) { if (await unaVez(r.entra && !r.tarde ? T.graciasFotos : T.graciasFotosTarde)) { console.log(`[anuncio] ${a.id} está mandando fotos`); await escribio(aviso); } }
      else if (a.estado === 'persona') { if (r.primera) await escribio(aviso); }
      else if (a.estado === 'nombre' && !a.nuevo && !m.imagen.pie) return r.primera ? unaVez(T.yElNombre) : null;
    }
    if (!m.imagen.pie) return a.nuevo ? di(T.nombre) : null;
  }
  const texto = m.imagen ? m.imagen.pie : m.texto, sinRedes = quitarRedes(texto) || texto;
  // Lo que se le preguntó mientras se le prepara: su Instagram, su Facebook y qué le parecen sus primeras publicaciones. "No, gracias" ahí es una
  // respuesta; "ya no me interesa" y "ese no es mi negocio" valen siempre.
  if (callado) return m.payload ? null : escribio(texto);
  // "No es ese", "esa no es mi comida": casi siempre habla de su cuenta de Instagram o de lo que está viendo. Solo cuenta si nombra su negocio.
  const otroNegocio = a.platica?.muestra || enRedes(a) ? noEsSuNegocio(texto) : noEsEse(texto);
  // Dijo que sí y luego tocó "No" en "¿Ese es tu negocio?": se detiene, para no hacerle el de otro.
  const tocado = tocoDe(a, m);
  if (haciendo && tocado?.[0] === 'neg') return tocado[1] === 'no' && !a.platica?.muestra?.vistas?.length ? persona('primero dijo que sí era su negocio y después tocó "No"') : null;
  const adios = async () => { olvidarAntes(a); if (haciendo) dejarDe(a.negocio_id); await poner(a.id, { estado: 'no_quiere', motivo: 'dijo que no' }); await avisa(`Del anuncio, ${a.opciones?.[0]?.nombre || a.dicho}: ya no quiere que se le escriba. Dijo: "${texto.slice(0, 200)}"`); return di(T.adios); };
  // Contesta al recordatorio: "sí" u "ok" es que sigue, no la respuesta a "¿Ese es tu negocio?". Se le repite lo que tenía pendiente. "No" es que ya no.
  if (!m.payload && !m.imagen && a.estado !== 'persona' && await trasRecordatorio(a)) {
    if (noQuiere(texto) || esNo(texto)) return adios();
    if (soloSigue(texto)) {
      if (a.estado === 'nombre') return di(T.soloNombre);
      if (a.estado === 'elegir') return di(pregunta(a, T, a.opciones));
      if (await repetirAbierta(a, di)) return null;
    }
  }
  // Se le acaban de pedir tres fotos: "no quiero" es que no las manda.
  const pidio = a.platica?.muestra?.tres_fotos, porFotos = Boolean(pidio) && !a.platica.muestra.espera && Date.now() - new Date(pidio) < 6 * 3600e3;
  if (haciendo && porFotos && noQuiere(texto) && !yaNoQuiereNada(texto)) return di(T.seguimos);
  const despide = a.platica?.muestra?.espera || enRedes(a) ? yaNoQuiereNada : noQuiere;
  if (haciendo && !otroNegocio && !(despide(texto) && !yaEsTodo(texto))) {
    if (await contestarRedes(a, m, texto, { di, escribio, persona, adios, pedir, ...redes })) return null;
    if (await contestarMuestra(a, m, texto, { ...(await (await P()).deMuestra(a, { mandar, avisar })), persona, pedir, adios })) return null;
  }
  const suya = await redesDe(texto, a.estado === 'preparando' ? a.opciones?.[0]?.nombre || a.dicho || '' : '', redes.seguir ? { seguir: redes.seguir } : {}), van = suya?.instagram || suya?.facebook ? { instagram: suya.instagram, facebook: suya.facebook } : null;
  if (van) {
    a.redes = { ...a.redes, ...Object.fromEntries(Object.entries(van).filter(([, v]) => v)) };
    await poner(a.id, { redes: a.redes });
    await ponerRedes(a.negocio_id, van);
    console.log(`[anuncio] ${a.id} dio sus redes: ${Object.values(van).filter(Boolean).join(' ')}`);
  }

  // Se le acaba de pedir algo que no es obligatorio: "no gracias" quiere decir que no tiene, no que ya no quiere su página.
  if (haciendo && yaEsTodo(sinRedes)) {
    if (a.estado === 'preparando' && !a.empezo_en) await poner(a.id, { espera_hasta: new Date() }); else await escribio(texto);
    if (await unaVez(T.seguimos, 360)) await poner(a.id, { avisado_en: new Date() });
    return null;
  }
  // "No, gracias" a "¿Ese es tu negocio?" quiere decir que no es ese.
  if (noQuiere(texto) && a.estado !== 'persona' && !(a.estado === 'elegir' && esNo(sinRedes))) return adios();
  if (a.estado === 'persona') return escribio(texto);
  if (haciendo) {
    if (otroNegocio) return persona(`dice que no es el negocio que se le está preparando: "${texto.slice(0, 200)}"`);
    await escribio(texto);
    if (van) return unaVez(T.graciasRed(van.instagram ? 'Instagram' : 'Facebook', aTiempo(a) && !(await uno('SELECT jsonb_array_length(fotos) AS n FROM prospeccion.anuncios WHERE id=$1', [a.id])).n));
    // Una vez cada seis horas: si escribe varias veces no se le repite.
    const mio = await uno(`UPDATE prospeccion.anuncios SET avisado_en=now() WHERE id=$1 AND (avisado_en IS NULL OR avisado_en < now() - interval '6 hours') RETURNING id`, [a.id]);
    return mio ? di(T.seguimos) : null;
  }
  if (/^\(mandó una nota de voz\)$/.test(texto)) return di(a.estado === 'elegir' ? TEXTOS.escribelo : T.escribelo);
  if (a.estado === 'elegir') {
    if (van && !quitarRedes(texto)) return unaVez(T.graciasRed(van.instagram ? 'Instagram' : 'Facebook'));
    const toco = tocoDe(a, m);
    if (toco && toco[0] !== 'neg') return null;
    // "¿Cuánto cuesta?" aquí es lo más común: se le contesta y se le repite la pregunta, sin gastarle un intento (31-dic-2026; a la segunda pasaba a una persona).
    if (!toco && PREGUNTA_PRECIO.test(plano(sinRedes))) { await di(TEXTOS.gratis); return di(pregunta(a, T, a.opciones)); }
    const uno1 = a.opciones?.length === 1, i = toco ? (toco[1] === 'no' ? -1 : Number(toco[1])) : uno1 && esSi(sinRedes) ? 0 : uno1 && esNo(sinRedes) ? -1 : cualEligio(sinRedes, a.opciones || []);
    if (i >= 0 && i !== null && a.opciones[i]) return preparar(a, a.opciones[i], { di, redes });
    // Dijo que ninguno, o contestó con otro nombre: se busca otra vez, y a la segunda lo ve una persona.
    const x = i === -1 ? null : await entender(sinRedes, { pedir, giro: a.giro });
    if (x?.tipo === 'no_quiere') return adios(); // antes contaba como un intento y se le volvía a preguntar (31-dic-2026)
    if (x?.tipo === 'nombre') return buscarlo(a, x, { di, T, persona, buscar, redes });
    if (i === -1) olvidarAntes(a);
    if (a.intentos + 1 >= INTENTOS) return persona(i === -1 ? `ninguno de los que salen en Google Maps con "${a.dicho}" es el suyo` : `se le preguntó cuál era su negocio y contestó: "${texto.slice(0, 200)}"`);
    await poner(a.id, { intentos: a.intentos + 1, ...(i === -1 ? { estado: 'nombre', opciones: null } : {}) });
    return di(i === -1 ? T.ninguno : pregunta(a, T, a.opciones));
  }
  if (a.nuevo && soloLoQuiere(texto, aj.textos)) return di(T.nombre);
  if (van && !quitarRedes(texto)) return a.nuevo ? di(T.nombre) : di(T.yElNombre);
  const x = soloLoQuiere(texto, aj.textos) ? { tipo: 'pregunta' } : await entender(sinRedes, { pedir, giro: a.giro });
  if (x.tipo === 'nombre') return buscarlo(a, x, { di, T, persona, buscar, redes });
  if (x.tipo === 'no_quiere') { await poner(a.id, { estado: 'no_quiere', motivo: 'dijo que no' }); return di(T.adios); }
  if (a.nuevo) return di(T.nombre);
  if (a.fallos + 1 >= SIN_NOMBRE) return persona(`no dijo cómo se llama su negocio. Lo último que escribió: "${texto.slice(0, 200)}"`);
  await poner(a.id, { fallos: a.fallos + 1 });
  return di(T.otraVez);
}

/** "¿Ese es tu negocio?" con Sí y No o, si hay varios, la lista para escoger. */
const pregunta = (a, T, l) => (l.length === 1 ? conBotones(T.esEste(l[0]), [{ id: idDe(a, 'neg', 0), title: 'Sí' }, { id: idDe(a, 'neg', 'no'), title: 'No' }])
  : conLista(T.cual(l), 'Escoger', [...l.map((x, i) => ({ id: idDe(a, 'neg', i), title: x.nombre, description: donde(x.direccion) })), { id: idDe(a, 'neg', 'no'), title: 'Ninguno de estos' }]));

async function buscarlo(a, { nombre, zona = '' }, { di, T, persona, buscar, redes = {} }) {
  let lugares;
  try { lugares = await buscar(nombre, { zona, giro: a.giro || 'cafeteria' }); } catch (e) { console.error('[anuncio] búsqueda', a.id, e.message); await poner(a.id, { dicho: nombre }); return persona(`se llama "${nombre}", pero no se pudo buscar en Google Maps (${e.message.slice(0, 120)})`); }
  const r = elegir(nombre, lugares, { cel: a.cel, giro: a.giro });
  console.log(`[anuncio] ${a.id} "${nombre}": ${lugares.length} en Google, ${r.es}${r.es === 'uno' ? ` ${r.lugar.nombre}${r.seguro ? '' : ' (se parece)'}` : r.es === 'varios' ? ` ${r.lugares.map((x) => x.nombre).join(' | ')}` : ''}`);
  if (r.es === 'ninguno') {
    if (a.intentos + 1 >= INTENTOS) { await poner(a.id, { dicho: nombre }); return persona(`dijo que se llama "${nombre}" y no aparece en Google Maps`); }
    await poner(a.id, { estado: 'nombre', dicho: nombre, opciones: null, intentos: a.intentos + 1 });
    return di(T.noAparece(nombre));
  }
  const l = r.es === 'uno' ? [r.lugar] : r.lugares;
  await poner(a.id, { estado: 'elegir', dicho: nombre, opciones: l });
  // Mientras contesta se buscan ya sus redes, del único o del primero: si dice que sí, no espera (31-dic-2026).
  buscarAntes(a, l[0], redes);
  return di(pregunta(a, T, l)); // aunque el nombre sea el mismo: se le hace su página a quien dijo que sí
}

async function preparar(a, lugar, { di, redes = {} }) {
  // Si alguien más lo adelantó (o contestó dos veces), no se empieza dos veces.
  const ahora = new Date(), f = await poner(a.id, { estado: 'preparando', paso: 'paginas', dicho: a.dicho || lugar.nombre, opciones: [lugar], fallos: 0, pedido_en: ahora, espera_hasta: ahora }, { desde: a.estado });
  if (!f) return null;
  // La fila lo toma en su siguiente vuelta; aquí solo se da de alta, para que nadie lo llame en frío desde este momento.
  const g = await (await import('./anuncio_produccion.js')).darDeAlta(f, lugar);
  // Ya lo teníamos (es cliente, o lo lleva alguien): se le dice que le contesta una persona.
  if (!g?.negocio_id || g.estado !== 'preparando') { olvidarAntes(a); if (g?.estado === 'persona') await di(textosDe(g.giro).persona); return g; }
  await empezarRedes(g, { ...await pdb.porId(g.negocio_id), web: lugar.web || null }, { di, ...redes });
  return g;
}

/* ---------------- Después de sus 30 ---------------- */

export const TEXTO_PAGINA = (liga) => `Y esta es tu página web. Elige la que más te guste. Tu página y tu dominio van de regalo mientras siga tu plan de publicaciones, y ahí mismo ves los planes.\n${liga}`;
/** Tocó un botón cuando ya le habían llegado sus 30: su página web. Los de los videos de antes ya no hacen nada. n: su negocio */
export async function alBoton(n, m, { mandar, guardar, avisar }) {
  const a = await uno('SELECT * FROM prospeccion.anuncios WHERE negocio_id=$1 AND cel=$2 ORDER BY id DESC LIMIT 1', [n.id, m.de]), toco = a && tocoDe(a, m);
  if (!toco || !(await leToca(m.de)) || n.wa_humano) return null;
  if (toco[0] === 'gusta' && toco[2] === 'no') { await mandar(`52${a.cel}`, TEXTOS.tarde, { desde: a.desde || null }); await guardar(TEXTOS.tarde, null); return avisar?.(n, [`💬 *${n.nombre}* dijo que no le gustó la publicación ${toco[1]}, ya con las 30 entregadas.`]); }
  if (toco[0] !== 'pagina') return null;
  const texto = TEXTO_PAGINA(`https://${(await import('./correos.js')).DOMINIOS()[0]}/p/${n.folio}?elegir=1`), r = await mandar(`52${a.cel}`, texto, { desde: a.desde || null });
  await guardar(texto, r?.id || null);
  console.log(`[anuncio] ${n.folio} pidió ver su página web`);
  return avisar?.(n, [`💬 *${n.nombre}* tocó "Ver mi página web" y ya le llegó.`]);
}

/* ---------------- Alguien del equipo entró ---------------- */

/** s = leerSaliente(): el mensaje que una persona mandó desde el WhatsApp Business. El sistema ya no le escribe a ese café. */
export async function alIntervenir(s) {
  if (!(await leToca(s.a))) return null;
  await migrarAnuncio();
  const a = await abierto(s.a);
  if (!a) return null;
  await guardarMensaje(a.id, 'equipo', s.texto, s.ids[0] || null);
  // Le mandaron a mano la liga de sus propuestas (pasaron las 24 horas, o WhatsApp no aceptó la del sistema): sigue el embudo de siempre.
  const n = a.negocio_id ? await pdb.porId(a.negocio_id) : null;
  if (n && s.texto.includes(`/p/${n.folio}`)) { await (await import('./anuncio_produccion.js')).yaSalio(a, n, { texto: s.texto, externo: s.ids[0] || null, aMano: true }); return { atiende: true, operador: true, primero: true }; }
  // Lo suyo ya se está haciendo: contesta la persona, sus publicaciones siguen, y al terminar sale solo con el visto bueno de Sebastián.
  if (n && ['preparando', 'revisar', 'aprobado'].includes(a.estado)) {
    await enOrden(a.cel, async () => {
      const f = await uno('SELECT * FROM prospeccion.anuncios WHERE id=$1', [a.id]), p = f.platica || {};
      if (p.humano) return;
      await poner(a.id, { platica: { ...p, humano: new Date().toISOString(), muestra: { ...(p.muestra || { vistas: [], pedidas: [], buenas: [], cambios: 0 }), modo: 'todas', espera: null, quiere: false, fin: true } } });
      const m = await uno('SELECT id FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]); if (m) await (await import('../mes/generar.js')).soltar(m.id);
      console.log(`[anuncio] ${a.id} le contesta una persona; sus publicaciones siguen`);
    });
    return { atiende: true, operador: true };
  }
  if (a.estado !== 'persona') { await poner(a.id, { estado: 'persona', motivo: 'alguien del equipo le escribió desde WhatsApp Business' }); console.log(`[anuncio] ${a.id} lo lleva una persona: le escribieron desde WhatsApp Business`); }
  return { atiende: true, operador: true };
}
