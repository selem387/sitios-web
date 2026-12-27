// Registro de los pedidos de la operadora (12-dic-2026, decisión de Sebastián; Claude Doc "Circuito de mejora: pedidos
// de Jessica → generador y revisión"). Cada cambio que la operadora (hoy Jessica, de Intiviso) pide sobre una propuesta
// queda en prospeccion.pedidos_operadora con el sitio (folio), la plantilla (letra) y el giro, para después separar
// lo que es un detalle de ese negocio de lo que hay que arreglar en el generador y en la revisión automática.
// Entra por dos canales: el chat de websites.timewins.ai (herramienta editar_propuesta) y el bot de Telegram de
// revisión (mensajes que no contestan un aviso). Registrar nunca tumba el flujo: si falla, solo se anota en el log.
import * as pdb from './db.js';
import { porLetra } from '../generador/opciones/registro.js';
import { citas, cambiosDe } from './texto_literal.js';

const corto = (s, n) => (s == null ? null : String(s).slice(0, n));

let listo = false;
export async function migrarPedidos({ q = pdb.q } = {}) {
  if (listo) return;
  await q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.pedidos_operadora (
    id serial PRIMARY KEY,
    creado timestamptz NOT NULL DEFAULT now(),
    operadora text,
    canal text NOT NULL,
    negocio_id int,
    folio text,
    negocio text,
    giro text,
    tipo_google text,
    arquetipo text,
    subtipo text,
    numero int,
    letra text,
    plantilla text,
    plantilla_modelo text,
    liga text,
    pedido text NOT NULL,
    resultado text NOT NULL,
    resumen text,
    ediciones jsonb,
    categoria text,
    clasificacion text,
    estado text NOT NULL DEFAULT 'nuevo',
    arreglo text,
    regla text,
    nota text)`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_letra ON prospeccion.pedidos_operadora (letra)`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_folio ON prospeccion.pedidos_operadora (folio)`);
  // 17-dic-2026: cada pedido le llega a Sebastián con una sugerencia y él decide si va al generador o se queda en el sitio.
  await q(`ALTER TABLE prospeccion.pedidos_operadora ADD COLUMN IF NOT EXISTS sugerencia text, ADD COLUMN IF NOT EXISTS motivo_sugerencia text,
    ADD COLUMN IF NOT EXISTS decision text, ADD COLUMN IF NOT EXISTS decidido timestamptz, ADD COLUMN IF NOT EXISTS avisado timestamptz`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_giro ON prospeccion.pedidos_operadora (giro, creado)`);
  // 26-dic-2026: la misma instrucción en varias propuestas es UN pedido. `grupo` es el id del primero; su aviso de Telegram
  // (aviso_msg) se va completando con el resultado de cada propuesta. `turno` identifica el mensaje de donde salió.
  await q(`ALTER TABLE prospeccion.pedidos_operadora ADD COLUMN IF NOT EXISTS grupo int, ADD COLUMN IF NOT EXISTS turno text, ADD COLUMN IF NOT EXISTS aviso_msg bigint`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_grupo ON prospeccion.pedidos_operadora (grupo)`);
  await agruparViejos({ q }).catch((err) => console.error('[pedidos] juntar los viejos', err.message));
  listo = true;
}

/**
 * Fila de un pedido. `n` es el negocio (prospeccion.negocios), `brief` el de su entrevista (arquetipo y subtipo con
 * que se generó), `numero` la propuesta (1…) y `r` lo que devolvió la edición ({ok, resumen, cambios} o {ok:false, motivo}).
 */
export function filaPedido({ canal, operadora = null, n = null, brief = null, numero = null, pedido, r = null, dominio = null, turno = null }) {
  const i = Number(numero) >= 1 ? Number(numero) : null;
  const op = i && n?.opciones?.[i - 1] ? n.opciones[i - 1] : null;
  const letra = op?.letra || null;
  const resultado = !r ? 'sin_editar' : r.ok ? 'aplicado' : r.noEsta ? 'no_estaba' : 'no_aplicado';
  return {
    operadora: corto(operadora, 200),
    canal,
    negocio_id: n?.id ?? null,
    folio: n?.folio ?? null,
    negocio: corto(n?.nombre, 300),
    giro: corto(n?.giro, 100),
    tipo_google: corto(n?.tipo, 200),
    arquetipo: corto(brief?.negocio?.arquetipo, 100),
    subtipo: corto(brief?.negocio?.subtipo_resuelto || brief?.negocio?.subtipo, 100),
    numero: i,
    letra,
    plantilla: corto(op?.nombre, 200),
    plantilla_modelo: letra ? corto(porLetra(letra)?.modelo, 300) : null,
    liga: n?.folio && i && dominio ? `https://${dominio}/p/${n.folio}/${i}` : null,
    pedido: corto(pedido, 4000) || '',
    resultado,
    resumen: corto(r?.ok ? r.resumen : r?.motivo, 1000),
    ediciones: r?.ok && Array.isArray(r.cambios) ? r.cambios.map((e) => ({ buscar: corto(e.buscar, 4000), reemplazar: corto(e.reemplazar, 4000) })) : null,
    turno: corto(turno, 60),
  };
}

const COLUMNAS = ['operadora', 'canal', 'negocio_id', 'folio', 'negocio', 'giro', 'tipo_google', 'arquetipo', 'subtipo', 'numero', 'letra', 'plantilla', 'plantilla_modelo', 'liga', 'pedido', 'resultado', 'resumen', 'ediciones', 'turno'];

// ---------------- sugerencia: ¿generador o solo este sitio? ----------------
// Regla (17-dic-2026; Sebastián la aprobó y decide él cada caso): si la operadora pidió lo mismo en otro sitio del mismo
// giro, va al generador porque les sirve a todos; si es de un solo cliente (un color, una foto), se queda en ese sitio.
const VACIAS = new Set(('a al algo como con de del el en es esa ese eso esta este esto la las le les lo los mas más me mi muy no o otra otro para pero ' +
  'pon poner por que qué quita quitar se sea si sin solo su sus te todo todos un una uno unos y ya hay favor porfa porfavor cambia cambiar cambiale ' +
  'hazlo haz hacer mejor propuesta opcion pagina sitio').split(' '));
const sinAcentos = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** Palabras con contenido de un pedido (sin acentos ni palabras vacías; plural y singular cuentan igual). */
export function palabrasDe(texto) {
  return new Set(sinAcentos(texto).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !VACIAS.has(w) && !/^\d+$/.test(w)).map((w) => w.replace(/s$/, '').replace(/e$/, '')));
}
const parecido = (a, b) => {
  const A = palabrasDe(a), B = palabrasDe(b);
  const comunes = [...A].filter((w) => B.has(w)).length;
  return comunes >= 2 ? comunes / Math.min(A.size, B.size) : 0;
};

/** Pedidos previos del mismo giro, en OTROS sitios, que piden lo mismo. `previos` trae {folio, negocio, giro, pedido}. */
export function parecidosEn(fila, previos = []) {
  if (!fila?.giro) return [];
  return previos.filter((p) => p.giro === fila.giro && p.folio && p.folio !== fila.folio && parecido(fila.pedido, p.pedido) >= 0.5);
}

/** → {sugerencia: 'generador'|'sitio', motivo} */
export function sugerir(fila, previos = []) {
  const sitios = [...new Map(parecidosEn(fila, previos).map((p) => [p.folio, p.negocio || p.folio])).values()];
  if (sitios.length) {
    return { sugerencia: 'generador', motivo: `ya lo pidió en ${sitios.length === 1 ? 'otro sitio' : `${sitios.length} sitios más`} de ${fila.giro} (${sitios.slice(0, 3).join(', ')}${sitios.length > 3 ? '…' : ''}) y les serviría a todos` };
  }
  return { sugerencia: 'sitio', motivo: fila?.giro ? `es el primer pedido así en ${fila.giro} y parece un ajuste de este cliente` : 'no sé de qué negocio es y parece un ajuste de un solo sitio' };
}

// ---------------- ¿es la misma instrucción? ----------------
// 26-dic-2026, Sebastián: "se está repitiendo la misma instrucción en pedidos distintos varias veces". Yesica lo pide una
// vez; la asistente lo hace propuesta por propuesta (y reintenta la que falla, a veces con otras palabras), y cada
// vuelta era un pedido y un aviso. Se juntan los del mismo negocio y la misma persona; lo distinto sigue por separado.
const DIAS_GRUPO = 7;
const MISMO_MOMENTO = 3 * 60 * 1000; // pedidos viejos, sin turno guardado: a menos de 3 minutos cuentan como el mismo mensaje
const REF = String.raw`(?:(?:en|de|a|para|solo) )*(?:las? )?(?:propuestas?|opcion(?:es)?)(?: (?:\d+|y|e))* \d+`;
const RE_REF = new RegExp(`^${REF}\\b| ${REF}$`, 'g'); // "en la propuesta 3 …" o "… en las propuestas 1 y 2": el número ya va aparte
const quitarNumeros = (t) => t.trim().replace(RE_REF, ' ');
const igualado = (t) => quitarNumeros(sinAcentos(t).replace(/[^a-z0-9ñ]+/g, ' ')).replace(/\s+/g, ' ').trim();
const accionDe = (t) => { const x = sinAcentos(t); return ['quit|elimin|borr', 'agreg|anad|inclu|pon|suma', 'cambi|reempla|sustitu|corrig|correg'].findIndex((r) => new RegExp(`\\b(?:${r})`).test(x)); };
const juego = (xs) => [...new Set(xs.map(igualado))].sort().join('|');
const contenido = (a, b) => { const A = palabrasDe(a), B = palabrasDe(b); const n = Math.min(A.size, B.size); return n ? { parte: [...A].filter((w) => B.has(w)).length / n, demas: Math.abs(A.size - B.size), n } : { parte: 0, demas: 0, n: 0 }; };
const mismoTurno = (a, b) => (a.turno || b.turno ? a.turno === b.turno : Boolean(a.creado && b.creado) && Math.abs(new Date(a.creado) - new Date(b.creado)) < MISMO_MOMENTO);

/** ¿`b` (nuevo) pide lo mismo que `a` (anterior)? Traen {pedido, numero, resultado, turno, creado}. */
export function mismaInstruccion(a, b) {
  const ta = igualado(a.pedido), tb = igualado(b.pedido);
  if (!ta || !tb) return false;
  if (ta === tb) return true;
  // "cambia 'X' por 'Y'": lo que manda son los pares, no cómo se redactó lo demás.
  const pa = cambiosDe(a.pedido).map((c) => `${c.de} => ${c.a}`), pb = cambiosDe(b.pedido).map((c) => `${c.de} => ${c.a}`);
  if (pa.length || pb.length) return juego(pa) === juego(pb);
  if (accionDe(a.pedido) !== accionDe(b.pedido)) return false;
  const ca = citas(a.pedido).map((c) => c.texto), cb = citas(b.pedido).map((c) => c.texto), c = contenido(a.pedido, b.pedido);
  // Mismo texto entre comillas y una redacción cabe entera en la otra ("quita 'bowl'" y "quita 'bowl' de todo el texto").
  if (ca.length && juego(ca) === juego(cb) && c.parte === 1 && c.demas <= 4) return true;
  // Reintento de una propuesta que no quedó, dicho con otras palabras.
  if (a.numero != null && a.numero === b.numero && a.resultado !== 'aplicado') {
    const A = new Set(ca.map(igualado)), B = new Set(cb.map(igualado));
    const [men, may] = A.size <= B.size ? [A, B] : [B, A];
    if ((A.size || B.size) && (!men.size || ![...men].every((x) => may.has(x)))) return false;
    return c.n >= 2 && c.parte >= (mismoTurno(a, b) ? 0.5 : 0.8);
  }
  return false;
}

const clase = (canal) => (canal === 'prueba' || canal === 'negocio' ? canal : 'equipo');
const quienPide = (f) => (clase(f.canal) === 'equipo' ? nombreDe(f.operadora) : clase(f.canal));
/** Pedido anterior al que se suma `fila` (el más reciente que pide lo mismo), o null. */
export function anteriorIgual(fila, previos = []) {
  if (!fila?.folio) return null;
  const ahora = fila.creado ? new Date(fila.creado).getTime() : Date.now();
  return [...previos].reverse().find((p) => p.folio === fila.folio && quienPide(p) === quienPide(fila)
    && (!p.creado || ahora - new Date(p.creado).getTime() < DIAS_GRUPO * 864e5) && mismaInstruccion(p, fila)) || null;
}

/** Junta los pedidos guardados antes de este cambio (solo los que no tienen grupo). No avisa ni cambia decisiones. */
export async function agruparViejos({ q = pdb.q } = {}) {
  const filas = (await q(`SELECT id, creado, canal, operadora, folio, numero, pedido, resultado, turno, grupo FROM prospeccion.pedidos_operadora
    WHERE creado > (SELECT min(creado) - interval '${DIAS_GRUPO} days' FROM prospeccion.pedidos_operadora WHERE grupo IS NULL) ORDER BY id`)).rows || [];
  if (!filas.some((f) => f.grupo == null)) return null;
  const vistos = [], grupos = new Map();
  for (const f of filas) {
    if (f.grupo == null) { f.grupo = anteriorIgual(f, vistos)?.grupo ?? f.id; grupos.set(f.grupo, [...(grupos.get(f.grupo) || []), f.id]); }
    vistos.push(f);
  }
  for (const [g, ids] of grupos) await q(`UPDATE prospeccion.pedidos_operadora SET grupo=$1 WHERE id = ANY($2::int[]) AND grupo IS NULL`, [g, ids]);
  const total = [...grupos.values()].reduce((s, x) => s + x.length, 0), repetidos = [...grupos].filter(([, ids]) => ids.length > 1);
  console.log(`[pedidos] juntados: ${total} avisos eran ${grupos.size} instrucciones · repetidas ${repetidos.map(([g, ids]) => `#${g} x${ids.length} (${ids.join(',')})`).join(' · ') || 'ninguna'}`);
  return { total, instrucciones: grupos.size, repetidos: repetidos.length };
}

const RESULTADO = { aplicado: 'ya quedó aplicado en ese sitio', no_aplicado: 'no se pudo aplicar', no_estaba: 'ese texto no está en esa propuesta, no había nada que cambiar', sin_editar: 'llegó por Telegram, sin editar' };
const DECISION = { generador: 'Al generador', sitio: 'Solo este sitio' };
const nombreDe = (operadora) => {
  const o = String(operadora || '');
  if (o.startsWith('telegram:')) return o.slice(9);
  let mapa = { 'intiviso.lab@gmail.com': 'Yesica' };
  try { mapa = { ...mapa, ...JSON.parse(process.env.PROSPECCION_OPERADORAS || '{}') }; } catch {}
  const n = mapa[o.toLowerCase()] || 'la operadora';
  return /^jessica$/i.test(n) ? 'Yesica' : n;
};

/** Lo último que pasó en cada propuesta. "Ese texto no está" después de "ya quedó" es que ya se había cambiado. */
export function porPropuesta(filas) {
  const m = new Map();
  for (const f of filas) {
    const antes = m.get(f.numero ?? null);
    if (antes?.resultado === 'aplicado' && f.resultado === 'no_estaba') continue;
    m.set(f.numero ?? null, f);
  }
  return [...m.values()].sort((x, y) => (x.numero ?? 99) - (y.numero ?? 99));
}

const motivoCorto = (f, n) => (f.resultado === 'no_aplicado' && f.resumen ? ` (${String(f.resumen).slice(0, n)})` : '');
const EN_LISTA = { aplicado: 'ya quedó', no_aplicado: 'no se pudo', no_estaba: 'no trae ese texto', sin_editar: 'sin editar' };
/** Texto del aviso a Sebastián (su Telegram interno, @websites_timewins_bot). `filas`: el pedido en cada propuesta. */
export function textoAviso(fila, id, { sugerencia, motivo }, filas = [fila]) {
  const primera = filas[0] || fila, cada = porPropuesta(filas), una = cada.length === 1 ? cada[0] : null;
  const plantilla = (f) => (f.letra ? `${f.plantilla || 'sin nombre'} (${f.letra})` : 'no se sabe');
  // Si en otro mensaje lo pidió con algo más, se lee en su renglón: juntar no esconde nada de lo que escribió.
  const base = palabrasDe(primera.pedido);
  const distinto = (f) => (f.turno !== primera.turno && [...palabrasDe(f.pedido)].some((w) => !base.has(w)) ? ` · lo pidió así: "${String(f.pedido).slice(0, 200)}"` : '');
  return [
    primera.canal === 'prueba' ? `Pedido #${id}, prueba del equipo` : `Pedido #${id} de ${nombreDe(primera.operadora)}`,
    `Sitio: ${primera.negocio || 'no se sabe cuál'}${primera.folio ? ` (${primera.folio})` : ''}`,
    `Giro: ${primera.giro || 'no se sabe'}`,
    una ? `Plantilla: ${plantilla(una)}${una.letra && una.numero ? `, propuesta ${una.numero}` : ''}` : null,
    `Pidió: "${String(primera.pedido || '').slice(0, 600)}"`,
    una ? `Resultado: ${RESULTADO[una.resultado] || una.resultado}${motivoCorto(una, 200)}${distinto(una)}` : `Resultado en ${cada.length} propuestas:`,
    ...(una ? [] : cada.map((f) => `${f.numero ? `Propuesta ${f.numero}, ${plantilla(f)}` : 'Sin número'}: ${EN_LISTA[f.resultado] || f.resultado}${motivoCorto(f, 120)}${distinto(f)}`)),
    una ? (una.liga ? `Liga: ${una.liga}` : null) : (cada.find((f) => f.liga) ? `Liga: ${cada.find((f) => f.liga).liga.replace(/\/\d+$/, '')}` : null),
    '',
    `Sugiero: ${DECISION[sugerencia]}, porque ${motivo}.`,
  ].filter((x) => x !== null).join('\n');
}

const tgActivo = () => Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
export async function tgLlamar(metodo, cuerpo) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, ...cuerpo }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram: ${j.description || r.status}`);
  return j.result;
}
const tgEnviar = (cuerpo) => tgLlamar('sendMessage', cuerpo);
const tgEditar = (cuerpo) => tgLlamar('editMessageText', cuerpo);
export const avisoActivo = tgActivo;

// Uno a la vez por llave: dos cambios casi juntos no deben crear dos grupos ni mandar dos avisos.
const filasDe = new Map();
function enFila(llave, fn) {
  const p = (filasDe.get(llave) || Promise.resolve()).catch(() => {}).then(fn);
  filasDe.set(llave, p);
  p.catch(() => {}).finally(() => { if (filasDe.get(llave) === p) filasDe.delete(llave); });
  return p;
}

/**
 * Aviso con los dos botones. El primero de una instrucción manda el mensaje; los siguientes completan ESE mismo mensaje
 * (sin otra notificación). Devuelve true si salió.
 */
export async function avisarPedido(fila, id, sug, { q = null, grupo = id, enviar = tgEnviar, editar = tgEditar, activo = tgActivo, espera = 3000 } = {}) {
  if (!activo()) return false;
  return enFila(`aviso:${grupo}`, async () => {
    const guardadas = q ? (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE grupo=$1 ORDER BY id`, [grupo])).rows || [] : [];
    const filas = guardadas.length ? guardadas : [fila];
    const cuerpo = { text: textoAviso(fila, grupo, sug, filas).slice(0, 4000), link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: 'Al generador', callback_data: `ped:gen:${grupo}` }, { text: 'Solo este sitio', callback_data: `ped:sitio:${grupo}` }]] } };
    const msg = guardadas.map((f) => f.aviso_msg).find((x) => x != null);
    if (msg != null) {
      for (let k = 0; ; k++) {
        try { await editar({ message_id: Number(msg), ...cuerpo }); return true; } catch (err) {
          if (/not modified/i.test(err.message)) return true;
          if (/message to edit not found|can't be edited|MESSAGE_ID_INVALID/i.test(err.message)) break; // lo borró: se manda otro
          if (k) throw err;
          await new Promise((r) => setTimeout(r, espera));
        }
      }
    }
    const r = await enviar(cuerpo);
    if (q && r?.message_id != null) await q(`UPDATE prospeccion.pedidos_operadora SET aviso_msg=$2 WHERE grupo=$1`, [grupo, r.message_id]);
    return true;
  });
}

/** Guarda la decisión de Sebastián (puede cambiarla después), para esa instrucción en todas sus propuestas. → {id, decision, negocio, giro, propuestas} o null. */
export async function decidirPedido(id, decision, { q = pdb.q } = {}) {
  if (!['generador', 'sitio'].includes(decision)) return null;
  await migrarPedidos({ q });
  const r = await q(`UPDATE prospeccion.pedidos_operadora SET decision=$2, decidido=now()
    WHERE id=$1 OR grupo=(SELECT grupo FROM prospeccion.pedidos_operadora WHERE id=$1) RETURNING id, decision, negocio, giro, numero`, [Number(id), decision]);
  const filas = r.rows || [], f = filas.find((x) => x.id === Number(id)) || filas[0];
  return f ? { id: f.id, decision: f.decision, negocio: f.negocio, giro: f.giro, propuestas: new Set(filas.map((x) => x.numero).filter((x) => x != null)).size } : null;
}

/** Botón del aviso ("ped:gen:12" / "ped:sitio:12") → texto de confirmación, o null si el botón no es de pedidos. */
export async function atenderBotonPedido(data, { q = pdb.q, reglas = q === pdb.q ? () => import('./reglas_generador.js') : null } = {}) {
  const m = /^ped:(gen|sitio):(\d+)$/.exec(String(data || ''));
  if (!m) return null;
  const r = await decidirPedido(Number(m[2]), m[1] === 'gen' ? 'generador' : 'sitio', { q });
  if (!r) return `No encontré el pedido #${m[2]}.`;
  const todas = r.propuestas > 1 ? ` Vale para las ${r.propuestas} propuestas donde lo pidió.` : '';
  // Desde el 27-dic-2026 el botón hace el trabajo: reglas_generador.js escribe la regla, la prueba y le avisa.
  const G = reglas ? await reglas() : null;
  let sigue = '';
  if (G && r.decision === 'generador') {
    const f = G.activo() ? await G.encolarPedido(r.id, { q }) : null;
    sigue = !f ? '' : f.nueva ? ' Escribo la regla, la pruebo en sitios de muestra y te aviso aquí.' : f.estado === 'aplicada' ? ' Su regla ya está activa.' : ' Su regla ya está en camino; te aviso aquí.';
  } else if (G && await G.retirarPedido(r.id, { q })) sigue = ' Quité del generador la regla que había salido de este pedido.';
  return (r.decision === 'generador' ? `Guardado: el pedido #${r.id} va al generador${r.giro ? ` (${r.giro})` : ''}.` : `Guardado: el pedido #${r.id} se queda solo en ${r.negocio || 'ese sitio'}.`) + todas + sigue;
}

/**
 * Guarda la fila y avisa a Sebastián. Si ya había pedido lo mismo en ese negocio (otra propuesta o un reintento), se suma
 * a ese pedido: misma sugerencia, misma decisión y el mismo aviso, con el resultado nuevo. Siempre queda una fila por
 * intento. Devuelve el id o null; nunca lanza (no debe frenar a la operadora).
 */
export async function registrarPedido(fila, { q = pdb.q, avisar = avisarPedido } = {}) {
  try {
    if (q === pdb.q && !pdb.activo()) return null;
    await migrarPedidos({ q });
    return await enFila(`pedido:${fila.folio || 'sin negocio'}`, () => guardar(fila, { q, avisar }));
  } catch (err) {
    console.error('[pedidos] registrar', err.message);
    return null;
  }
}

async function guardar(fila, { q, avisar }) {
  const vals = COLUMNAS.map((k) => (k === 'ediciones' && fila[k] != null ? JSON.stringify(fila[k]) : fila[k] ?? null));
  const r = await q(`INSERT INTO prospeccion.pedidos_operadora (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, k) => `$${k + 1}`).join(', ')}) RETURNING id`, vals);
  const id = r.rows?.[0]?.id ?? null;
  if (id == null) return null;
  const delNegocio = fila.folio
    ? (await q(`SELECT id, grupo, creado, canal, operadora, folio, numero, pedido, resultado, turno, sugerencia, motivo_sugerencia FROM prospeccion.pedidos_operadora
        WHERE folio=$1 AND id<$2 AND creado > now() - interval '${DIAS_GRUPO} days' ORDER BY id`, [fila.folio, id])).rows || []
    : [];
  const igual = anteriorIgual(fila, delNegocio), grupo = igual ? igual.grupo ?? igual.id : id;
  let sug;
  if (igual?.sugerencia) {
    sug = { sugerencia: igual.sugerencia, motivo: igual.motivo_sugerencia };
  } else {
    const previos = fila.giro
      ? (await q(`SELECT folio, negocio, giro, pedido FROM prospeccion.pedidos_operadora WHERE giro=$1 AND id<>$2 AND canal<>'prueba' AND creado > now() - interval '120 days' ORDER BY creado DESC LIMIT 500`, [fila.giro, id])).rows || []
      : [];
    sug = sugerir(fila, previos);
  }
  await q(`UPDATE prospeccion.pedidos_operadora SET sugerencia=$2, motivo_sugerencia=$3, grupo=$4 WHERE id=$1`, [id, sug.sugerencia, sug.motivo, grupo]);
  // Lo que Sebastián ya decidió para esta instrucción vale también aquí; no se le vuelve a preguntar.
  if (igual) await q(`UPDATE prospeccion.pedidos_operadora n SET decision=g.decision, decidido=g.decidido, aviso_msg=g.aviso_msg FROM prospeccion.pedidos_operadora g WHERE n.id=$1 AND g.id=$2`, [id, igual.id]);
  // El aviso no se espera: Telegram puede tardar y la operadora no debe notarlo.
  Promise.resolve().then(() => avisar(fila, id, sug, { q, grupo }))
    .then((ok) => (ok ? q(`UPDATE prospeccion.pedidos_operadora SET avisado=now() WHERE id=$1`, [id]) : null))
    .catch((err) => console.error('[pedidos] aviso', err.message));
  return id;
}

/** Folio y número de propuesta mencionados en un texto libre ("ab12cd propuesta 3 …", "la 2 de ab12cd"). */
export function referenciasDe(texto) {
  const t = String(texto || '').toLowerCase();
  const folios = [...new Set(t.match(/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{5,8}\b/g) || [])];
  const num = t.match(/\b(?:propuesta|opci[oó]n|la|el|#)\s*(\d)\b/);
  return { folios, numero: num ? Number(num[1]) : null };
}

/**
 * Pedido que llega por Telegram (texto que no contesta un aviso). Liga el negocio por el folio que mencione; si no
 * menciona ninguno y solo hay un prospecto en revisión, ese. Se registra sin editar nada.
 */
export async function registrarPedidoTelegram({ texto, operadora = null, dominio = null }, { q = pdb.q } = {}) {
  try {
    if (q === pdb.q && !pdb.activo()) return null;
    const { folios, numero } = referenciasDe(texto);
    let n = null;
    if (folios.length) n = (await q(`SELECT * FROM prospeccion.negocios WHERE folio = ANY($1::text[]) LIMIT 1`, [folios])).rows[0] || null;
    if (!n) {
      const abiertos = (await q(`SELECT * FROM prospeccion.negocios WHERE revision_estado = 'en_revision' ORDER BY revision_correo DESC LIMIT 2`)).rows;
      if (abiertos.length === 1) n = abiertos[0];
    }
    return registrarPedido(filaPedido({ canal: 'telegram', operadora, n, numero, pedido: texto, dominio }), { q });
  } catch (err) {
    console.error('[pedidos] telegram', err.message);
    return null;
  }
}

/** Comprobación en vivo: inserta una fila de prueba dentro de una transacción y la deshace. No deja nada guardado. */
export async function comprobar() {
  if (!pdb.activo()) return { ok: false, motivo: 'sin base de prospección' };
  const c = await pdb.cliente();
  try {
    await migrarPedidos({ q: (s, p) => c.query(s, p) });
    await c.query('BEGIN');
    const fila = filaPedido({ canal: 'prueba', n: { id: null, folio: 'prueba1', nombre: 'Prueba', giro: 'restaurante', tipo: 'Restaurante', opciones: [{ letra: 'AG', nombre: 'Estrellas' }] }, brief: { negocio: { arquetipo: 'restaurante', subtipo: 'restaurante' } }, numero: 1, pedido: 'prueba de registro', r: { ok: true, resumen: 'prueba', cambios: [{ buscar: 'a', reemplazar: 'b' }] } });
    const r = await c.query(`INSERT INTO prospeccion.pedidos_operadora (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, k) => `$${k + 1}`).join(', ')}) RETURNING folio, letra, giro, plantilla_modelo`, COLUMNAS.map((k) => (k === 'ediciones' ? JSON.stringify(fila[k]) : fila[k] ?? null)));
    // Recorrido completo (17-dic-2026): dos pedidos iguales en sitios distintos del mismo giro → el segundo sugiere
    // generador; la decisión de Sebastián queda guardada. Sin aviso real (avisar falso) y todo se deshace al final.
    const qc = (s, p) => c.query(s, p);
    const sin = async () => false;
    const otro = { ...fila, canal: 'chat', folio: 'prueba2', negocio: 'Prueba 2', pedido: 'el logo del encabezado más grande' };
    await registrarPedido({ ...fila, canal: 'chat', pedido: 'logo del encabezado más grande, se ve chico' }, { q: qc, avisar: sin });
    const id2 = await registrarPedido(otro, { q: qc, avisar: sin });
    const decidido = await atenderBotonPedido(`ped:gen:${id2}`, { q: qc });
    const v = (await c.query(`SELECT sugerencia, decision FROM prospeccion.pedidos_operadora WHERE id=$1`, [id2])).rows[0] || {};
    const reales = (await c.query(`SELECT count(*)::int AS total, count(avisado)::int AS avisados, count(decision)::int AS decididos FROM prospeccion.pedidos_operadora WHERE canal<>'prueba' AND folio NOT LIKE 'prueba%'`)).rows[0];
    await c.query('ROLLBACK');
    const g = r.rows[0] || {};
    const okReg = g.folio === 'prueba1' && g.letra === 'AG' && g.giro === 'restaurante';
    const okDec = v.sugerencia === 'generador' && v.decision === 'generador' && /generador/.test(decidido || '');
    return { ok: okReg && okDec, guardaria: { folio: g.folio, letra: g.letra, giro: g.giro, plantilla_modelo: Boolean(g.plantilla_modelo) },
      decision: { sugerencia: v.sugerencia || null, decision: v.decision || null }, aviso_telegram: avisoActivo(), pedidos: reales };
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    console.error('[pedidos] comprobar', err.message);
    return { ok: false, motivo: 'falló la escritura de prueba' };
  } finally {
    c.release();
  }
}

/** Últimos pedidos, para la revisión semanal (más nuevos primero). */
export async function listarPedidos({ dias = 14, limite = 200 } = {}, { q = pdb.q } = {}) {
  await migrarPedidos({ q });
  const d = Math.min(Math.max(Number(dias) || 14, 1), 365);
  const l = Math.min(Math.max(Number(limite) || 200, 1), 1000);
  return (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE creado > now() - ($1 || ' days')::interval ORDER BY creado DESC LIMIT $2`, [String(d), l])).rows;
}

/** Solo lectura, al log: qué ha marcado Sebastián y los demás pedidos del equipo, una línea por instrucción. */
export async function logDecididos({ q = pdb.q } = {}) {
  await migrarPedidos({ q });
  const r = await q(`SELECT coalesce(grupo, id) AS grupo, max(decision) AS decision, min(canal) AS canal, min(folio) AS folio, min(negocio) AS negocio, min(giro) AS giro,
      string_agg(DISTINCT letra, ',') AS letras, string_agg(DISTINCT resultado, ',') AS resultados, (array_agg(pedido ORDER BY id))[1] AS pedido, (array_agg(resumen ORDER BY id DESC))[1] AS resumen,
      left((array_agg(ediciones::text ORDER BY id DESC) FILTER (WHERE ediciones IS NOT NULL))[1], 1500) AS ediciones
    FROM prospeccion.pedidos_operadora WHERE canal <> 'prueba' GROUP BY 1 ORDER BY (max(decision) IS NULL), 1`);
  for (const p of r.rows || []) {
    const linea = `[decididos] #${p.grupo} ${p.decision || 'sin decidir'} ${p.canal} ${p.folio || '-'} ${p.negocio || ''} (${p.giro || '-'}; ${p.letras || '-'}) ${p.resultados}: ${String(p.pedido).slice(0, p.decision ? 900 : 220)}`;
    console.log(p.decision ? `${linea} | ${p.resumen || ''} | ${p.ediciones || ''}` : linea);
  }
  return r.rows || [];
}
