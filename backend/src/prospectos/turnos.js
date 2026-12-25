// La ronda de negocios (25-dic-2026, Sebastián por voz: "un negocio cada uno de nosotros. Una vez que uno lo agarre, se sigue el
// proceso"; "apliquemos el round robin de notificaciones"). Los negocios que él ya aprobó (revision_dueno.js) y que nadie tiene se
// reparten por turnos en @revision_websites_bot:
//   1. Cada negocio le llega a UNA persona con el botón "Tomarlo". Nadie tiene dos ofertas abiertas a la vez.
//   2. A la mitad del plazo, si no lo ha tomado, le llega un recordatorio. Al vencer pasa a quien lleve más tiempo sin recibir uno.
//   3. Si pasó por todos y nadie lo tomó, le llega a Sebastián para que decida: tomarlo, darle otra vuelta o sacarlo de la ronda.
// - Tomarlo lo asigna igual que abrir su editor (asignacion.js): desaparece de la lista de los demás. No aprueba ni manda nada: siguen
//   haciendo falta sus páginas y sus publicaciones aprobadas en Negocios.
// - El plazo se cuenta en horario laboral (AJUSTES). Fuera de él no sale ningún mensaje, pero una oferta abierta se puede tomar.
// - Todo vive en la base: cada paso se aparta con una sola instrucción antes de mandar, así un reinicio o dos servidores encendidos
//   durante un despliegue no pierden turnos ni mandan dos veces.
// - Quien no ha compartido su número con el bot o no tiene cuenta de operador no recibe turnos; entra solo en cuanto los tenga.
// Interruptores (automaticos.js), los dos nacen APAGADOS: 'turnos' (los negocios de verdad) y 'turnos_prueba' (solo Sebastián, con su
// negocio de prueba y un plazo de minutos).
// Personas y horario se cambian sin desplegar en prospeccion.config, clave 'turnos_ajustes':
//   { "plazo": 120, "recordatorio": 60, "desde": 9, "hasta": 19, "dias": [1,2,3,4,5], "personas": { "giancarlo": { "cuenta": "correo" }, "yesica": { "fuera": true } } }
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';

const MIN = 60e3, HORA = 60 * MIN, DIA = 24 * HORA, MERIDA_MS = 6 * HORA; // Mérida: UTC-6 todo el año
const MERIDA = 'America/Merida';
/** Horario propuesto el 25-dic-2026: entre el aviso de las 9 y el reporte de las 7, de lunes a viernes. Minutos y horas de Mérida. */
export const AJUSTES = { plazo: 120, recordatorio: 60, desde: 9, hasta: 19, dias: [1, 2, 3, 4, 5] };
export const PRUEBA = { plazo: 10, recordatorio: 5 };
const REINTENTO = 5 * MIN, MAX_INTENTOS = 24;

const tg = async (metodo, cuerpo) => (await import('./telegram_revision.js')).tgRevision(metodo, cuerpo);
const activo = async () => pdb.activo() && (await import('./telegram_revision.js')).revisionActivo();

let listo = null;
export function migrarTurnos() {
  listo ||= (async () => {
    await (await import('./telegram_revision.js')).migrar();
    await (await import('./negocios.js')).migrarNegocios();
    await (await import('./revision_dueno.js')).migrarRevisionDueno();
    await (await import('./reporte_diario.js')).migrarReporte();
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.rondas (
      negocio_id  int PRIMARY KEY,
      modo        text NOT NULL,                      -- real | prueba
      estado      text NOT NULL,                      -- ronda | decide (Sebastián) | tomado | aparte (él lo sacó) | fuera (dejó de estar aprobado)
      vuelta      int NOT NULL DEFAULT 1,
      tomado_por  text,
      decide_en   timestamptz,                        -- cuándo se le preguntó; null: falta mandárselo
      decide_int  timestamptz,
      decide_msgs bigint[] NOT NULL DEFAULT '{}',
      desde       timestamptz NOT NULL,
      cerrado_en  timestamptz);
    CREATE TABLE IF NOT EXISTS prospeccion.turnos (
      id           serial PRIMARY KEY,
      negocio_id   int NOT NULL,
      modo         text NOT NULL,
      vuelta       int NOT NULL,
      persona      text NOT NULL,
      nombre       text NOT NULL,
      cuenta       text NOT NULL,
      chat_id      bigint NOT NULL,
      estado       text NOT NULL DEFAULT 'abierto',   -- abierto | tomado | paso | fuera
      motivo       text,                              -- vencio | no_llego | lo que lo cerró
      texto        text,
      mensajes     bigint[] NOT NULL DEFAULT '{}',
      ofrecido_en  timestamptz NOT NULL,
      enviando_en  timestamptz,                       -- se intentó mandar y Telegram no lo rechazó
      intento_en   timestamptz NOT NULL,
      intentos     int NOT NULL DEFAULT 1,
      recordar_en  timestamptz NOT NULL,
      recordado_en timestamptz,
      vence_en     timestamptz NOT NULL,
      cerrado_en   timestamptz);
    CREATE UNIQUE INDEX IF NOT EXISTS turnos_un_negocio ON prospeccion.turnos (negocio_id) WHERE estado='abierto';
    CREATE UNIQUE INDEX IF NOT EXISTS turnos_una_persona ON prospeccion.turnos (modo, persona) WHERE estado='abierto';
    CREATE UNIQUE INDEX IF NOT EXISTS turnos_una_vez ON prospeccion.turnos (negocio_id, vuelta, persona)`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}
const filas = async (sql, p = []) => (await pdb.q(sql, p)).rows, uno = async (sql, p = []) => (await filas(sql, p))[0] || null;

/* ---------------- Personas y horario ---------------- */

const CLAVE = 'turnos_ajustes', entero = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
async function guardados() {
  const v = (await uno('SELECT valor FROM prospeccion.config WHERE clave=$1', [CLAVE]))?.valor;
  if (!v) return {};
  try { const j = JSON.parse(v); return j && typeof j === 'object' ? j : {}; } catch { console.error(`[turnos] ${CLAVE} no es JSON: se usa lo de siempre`); return {}; }
}
/** Lo guardado encima de lo de siempre. Un valor que no sirve se ignora: nunca deja la ronda sin horario. */
export function ajustesDe(j = {}, modo = 'real') {
  const a = { ...AJUSTES };
  if (entero(j.plazo, 2, 6000)) a.plazo = j.plazo;
  if (entero(j.desde, 0, 23) && entero(j.hasta, 1, 24) && j.desde < j.hasta) Object.assign(a, { desde: j.desde, hasta: j.hasta });
  if (Array.isArray(j.dias) && j.dias.length && j.dias.every((d) => entero(d, 0, 6))) a.dias = j.dias;
  a.recordatorio = entero(j.recordatorio, 1, a.plazo - 1) ? j.recordatorio : Math.floor(a.plazo / 2);
  return modo === 'prueba' ? { ...a, ...PRUEBA, prueba: true } : a;
}

/** Quiénes están en la ronda, en su orden (Sebastián, 25-dic-2026: Yesica, el celular de Intiviso, Giancarlo y él). */
export async function personas(j = {}) {
  const R = await import('./reporte_diario.js'), O = await import('./operadora.js');
  const cel = (nombre) => R.DESTINOS().find((d) => new RegExp(`^${nombre}`, 'i').test(d.nombre || ''))?.cel || null;
  const intiviso = String(process.env.PROSPECCION_OPERADORAS_CEL || '525535753914').split(',')[0].replace(/\D/g, '').slice(-10);
  return [
    { clave: 'yesica', nombre: 'Yesica', cel: cel('Yesica'), cuenta: O.CORREO_OPERADORA() },
    { clave: 'intiviso', nombre: 'el celular de Intiviso', cel: intiviso, cuenta: O.CORREO_OPERADORA() }, // también lo lee Yesica: "déjalo"
    { clave: 'giancarlo', nombre: 'Giancarlo', cel: cel('Giancarlo'), cuenta: null },
    { clave: 'sebastian', nombre: 'Sebastián', cel: R.SEBASTIAN, cuenta: 'selem387@gmail.com', zona: 'America/Argentina/Buenos_Aires' }, // está en Buenos Aires: ve las dos horas
  ].map((p) => { const x = j.personas?.[p.clave] || {}; return { ...p, ...(typeof x.cuenta === 'string' && x.cuenta.includes('@') ? { cuenta: x.cuenta.trim().toLowerCase() } : {}), ...(typeof x.zona === 'string' ? { zona: x.zona } : {}), fuera: x.fuera === true }; }).filter((p) => !p.fuera);
}
/** A quién se le puede mandar y qué le falta a los demás. → { listas: [{…, chat}], faltan: [{ nombre, falta }] } */
export async function quienes(j = {}, modo = 'real') {
  const { chatsDe } = await import('./reporte_diario.js'), r = { listas: [], faltan: [] };
  for (const p of await personas(j)) {
    if (modo === 'prueba' && p.clave !== 'sebastian') continue;
    const chat = p.cel ? (await chatsDe(p.cel)).map(Number).sort((a, b) => a - b)[0] : null;
    const falta = [!p.cel && 'no tiene celular guardado', p.cel && !chat && 'no ha compartido su número con el bot', !p.cuenta && 'no tiene cuenta de operador'].filter(Boolean);
    if (falta.length) r.faltan.push({ nombre: p.nombre, falta: falta.join(' y ') }); else r.listas.push({ ...p, chat });
  }
  return r;
}
const chatSebastian = async () => { const R = await import('./reporte_diario.js'); return (await R.chatsDe(R.SEBASTIAN)).map(Number).sort((a, b) => a - b)[0] || null; };

const local = (d) => new Date(+d - MERIDA_MS); // sus campos UTC son la hora de Mérida
/** Descansos obligatorios de México: fecha fija o el lunes en que se recorren (primero de febrero, tercero de marzo y de noviembre). */
export function esFestivo(d) {
  const l = local(d), m = l.getUTCMonth() + 1, dia = l.getUTCDate(), lunes = l.getUTCDay() === 1, k = Math.ceil(dia / 7);
  return ['1-1', '5-1', '9-16', '12-25'].includes(`${m}-${dia}`) || (lunes && ((m === 2 && k === 1) || (m === 3 && k === 3) || (m === 11 && k === 3)));
}
const habil = (d, a) => a.dias.includes(local(d).getUTCDay()) && !esFestivo(d);
/** ¿Se puede mandar ahora? La prueba solo respeta el silencio de la noche. */
export function abierta(d, a) { const h = local(d).getUTCHours(); return a.prueba ? h >= 8 && h < 23 : habil(d, a) && h >= a.desde && h < a.hasta; }
/** El instante en que se cumplen esos minutos contando solo horario laboral. */
export function sumar(desde, minutos, a) {
  if (a.prueba) return new Date(+desde + minutos * MIN);
  let t = +desde, falta = minutos * MIN;
  for (let i = 0; i < 1000; i++) {
    const dia0 = Math.floor((t - MERIDA_MS) / DIA) * DIA + MERIDA_MS, ini = Math.max(t, dia0 + a.desde * HORA), fin = dia0 + a.hasta * HORA;
    if (habil(t, a) && ini < fin) { if (falta <= fin - ini) return new Date(ini + falta); falta -= fin - ini; }
    t = dia0 + DIA;
  }
  throw new Error('sin horario laboral');
}
const enZona = (d, timeZone, o) => new Intl.DateTimeFormat('es-MX', { timeZone, ...o }).format(d);
const reloj = (d, z) => enZona(d, z, { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ');
/** "las 3:15 p.m." o "el lunes 28 a las 10:30 a.m."; a quien está en otra zona, también en la suya. */
export function cuando(fecha, { ahora = new Date(), zona = null } = {}) {
  const d = new Date(fecha);
  const dia = (z) => enZona(d, z, { weekday: 'long', day: 'numeric' }).replace(',', ''), hoy = local(d).toISOString().slice(0, 10) === local(ahora).toISOString().slice(0, 10);
  const mia = zona && zona !== MERIDA && reloj(d, zona) !== reloj(d, MERIDA) ? ` de Mérida (${reloj(d, zona)} para ti)` : '';
  return `${hoy ? '' : `el ${dia(MERIDA)} a `}${/^1:/.test(reloj(d, MERIDA)) ? 'la' : 'las'} ${reloj(d, MERIDA)}${mia}`;
}

/* ---------------- Qué negocios ---------------- */

/** Los que pueden estar en la ronda: aprobados por Sebastián y todavía sin mandar. Los que ya tienen a alguien vienen con asignado_a. */
export async function negocios(modo = 'real') {
  const N = await import('./negocios.js'), { visibles } = await import('./rutas.js');
  if (modo === 'prueba') {
    const { folioDe } = await import('../mes/prueba.js');
    return filas(`SELECT t.*, now() AS aprobado_dueno FROM (${N.SQL_NEGOCIOS}) t WHERE t.prueba AND NOT t.baja AND t.folio=$1`, [folioDe({ email: 'selem387@gmail.com' })]);
  }
  return (await filas(`SELECT t.*, d.decidido_en AS aprobado_dueno FROM (${N.SQL_NEGOCIOS}) t JOIN prospeccion.revision_dueno d ON d.negocio_id=t.id AND d.estado='aprobado'
    WHERE NOT t.baja AND NOT t.prueba ORDER BY d.decidido_en, t.id`)).filter((f) => ['revisar', 'listos'].includes(N.etapaDe(f, visibles(f).length).e));
}

/* ---------------- Los mensajes ---------------- */

const boton = (texto, dato) => [{ text: texto, callback_data: `tur:${dato}` }];
const cabeza = (a) => (a.prueba ? 'PRUEBA. Solo te llega a ti y el plazo es de minutos.\n\n' : '');
const plural = (n, u, v) => `${n} ${n === 1 ? u : v}`;
const calendarioDe = async (f) => (f.mes_pub?.calendario ? (await import('../mes/venta.js')).urlDe(f.mes_pub.calendario) : null);
async function ligasDe(f) {
  const { visibles } = await import('./rutas.js'), cal = await calendarioDe(f);
  return [`Sus páginas (${visibles(f).length}):\nhttps://${DOMINIOS()[0]}/p/${f.folio}?eq=1`, cal && `Sus publicaciones (${Number(f.mes_pub.listas) || 0}):\n${cal}?eq=1`].filter(Boolean);
}
async function textoOferta(f, p, t, a, ahora) {
  const datos = [f.giro || f.tipo, f.resenas ? `${Number(f.resenas).toLocaleString('es-MX')} reseñas${f.rating ? `, ${f.rating} estrellas` : ''}` : null].filter(Boolean).join(' · ');
  return [`${cabeza(a)}Te toca un negocio: ${f.nombre}${datos ? `\n${datos}` : ''}`, ...(await ligasDe(f)),
    `Tienes hasta ${cuando(t.vence_en, { ahora, zona: p.zona })} para tomarlo. Si no, le toca a otra persona.`, 'Tomarlo no le manda nada al negocio.'].join('\n\n').slice(0, 3900);
}
/** Lo que sigue al tomarlo: el proceso de siempre en Negocios. */
export async function textoTomado(f, cuenta, a = {}) {
  const { ligaEquipo, origenEquipo } = await import('./revision_flujo.js'), { aprobadas } = await import('./negocios.js');
  // Las promociones que se le encontraron, para preguntar en la llamada por cuáles siguen (25-dic-2026, Sebastián).
  const promos = await (await import('./automaticos.js')).encendido('ofertas').catch(() => false);
  const pasos = [promos && `Llama y pregunta cuáles de sus promociones siguen. Aquí están:\n${origenEquipo()}/negocios/${f.folio}/promociones`,
    !aprobadas(f) && `Revisa sus páginas y apruébalas:\n${ligaEquipo(f)}`,
    f.mes_pub?.calendario && !f.mes_pub.revisado_en && `Revisa sus publicaciones y apruébalas:\n${origenEquipo()}/negocios/${f.folio}/publicaciones`,
    `Mándaselo desde Negocios:\n${origenEquipo()}/negocios`].filter(Boolean);
  return [`${cabeza(a)}${f.nombre} es tuyo. Ya no le llega a nadie más.`, `Entra con ${cuenta}. Lo que sigue:`, ...pasos.map((x, i) => `${i + 1}. ${x}`)].join('\n\n').slice(0, 3900);
}
const decir = (chat, text, filasBotones = null) => tg('sendMessage', { chat_id: chat, text, disable_web_page_preview: true, ...(filasBotones ? { reply_markup: { inline_keyboard: filasBotones } } : {}) });
const sinBotones = (chat, ids) => Promise.all((ids || []).map((id) => tg('editMessageReplyMarkup', { chat_id: chat, message_id: Number(id), reply_markup: { inline_keyboard: [] } }).catch(() => {})));
/** El turno se cerró: el mensaje dice qué pasó y se queda sin botón, sin mandar otro. */
async function cerrarMensajes(t, nota) {
  const [primero, ...otros] = t.mensajes || [];
  if (primero && t.texto) await tg('editMessageText', { chat_id: Number(t.chat_id), message_id: Number(primero), text: `${t.texto}\n\n${nota}`, disable_web_page_preview: true }).catch(() => sinBotones(Number(t.chat_id), [primero]));
  await sinBotones(Number(t.chat_id), otros);
}
/** Si Telegram contestó que no, es seguro que no llegó. Sin respuesta no se sabe: no se repite. */
const rechazo = (e) => Boolean(e?.respondio), bloqueado = (e) => rechazo(e) && [400, 403].includes(e.codigo);

/* ---------------- La pasada ---------------- */

let corriendo = false;
/** Cada minuto. Con los interruptores apagados no hace nada. */
export async function pasada({ ahora = new Date(), prendidos = null } = {}) {
  if (corriendo || !(await activo())) return null;
  const v = prendidos || await (await import('./automaticos.js')).interruptores();
  if (!v.turnos && !v.turnos_prueba) return null;
  corriendo = true;
  try {
    await migrarTurnos();
    const j = await guardados();
    if (v.turnos_prueba) await ronda('prueba', ahora, j);
    if (v.turnos) { await ronda('real', ahora, j); await resumenDelDia(ahora, ajustesDe(j)); }
    return true;
  } finally { corriendo = false; }
}

async function ronda(modo, ahora, j) {
  const a = ajustesDe(j, modo);
  if (!abierta(ahora, a)) return;
  const q = await quienes(j, modo), por = new Map((await negocios(modo)).map((f) => [f.id, f]));
  await entrar(modo, ahora, por);
  await salir(modo, ahora, por);
  await vencer(modo, ahora);
  await reintentar(modo, ahora, a, por, q);
  await recordar(modo, ahora, a, por, q);
  await repartir(modo, ahora, a, por, q);
  await preguntar(modo, ahora, a, por);
}

/** Entran los que nadie tiene. Vuelven a entrar los que se aprobaron otra vez y los que la cuenta general liberó. */
async function entrar(modo, ahora, por) {
  for (const f of por.values()) {
    if (modo === 'real' && f.asignado_a) continue;
    const r = await uno(`INSERT INTO prospeccion.rondas (negocio_id, modo, estado, desde) VALUES ($1,$2,'ronda',$3) ON CONFLICT DO NOTHING RETURNING vuelta`, [f.id, modo, ahora])
      // Ya había pasado por aquí. Se lee otra vez con su renglón bloqueado: pudo tomarlo alguien mientras corría esta pasada.
      || (modo === 'real' && await enTransaccion(async (q) => {
        const x = await q(`SELECT estado FROM prospeccion.rondas WHERE negocio_id=$1 AND modo='real' FOR UPDATE`, [f.id]);
        if (!['fuera', 'tomado'].includes(x?.estado) || (await q('SELECT asignado_a FROM prospeccion.negocios WHERE id=$1', [f.id])).asignado_a) return null;
        return q(`UPDATE prospeccion.rondas SET estado='ronda', vuelta=vuelta+1, desde=$2, tomado_por=NULL, decide_en=NULL, decide_int=NULL, decide_msgs='{}', cerrado_en=NULL WHERE negocio_id=$1 RETURNING vuelta`, [f.id, ahora]);
      }));
    if (r) console.log(`[turnos] entra ${f.folio} ${f.nombre}${r.vuelta > 1 ? `, vuelta ${r.vuelta}` : ''}`);
  }
}

/** Salen los que alguien tomó por otro lado (Negocios) y los que dejaron de estar aprobados o ya se mandaron. */
async function salir(modo, ahora, por) {
  for (const r of await filas(`SELECT r.*, n.folio, n.nombre, n.asignado_a FROM prospeccion.rondas r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE r.modo=$1 AND r.estado IN ('ronda','decide')`, [modo])) {
    const suyo = modo === 'real' ? r.asignado_a : null;
    // El que acaba de entrar pudo aprobarse después de leer la lista (otro servidor encendido): se ve en la siguiente.
    if (!suyo && (por.has(r.negocio_id) || +new Date(r.desde) > +ahora - MIN)) continue;
    const t = await uno(`SELECT * FROM prospeccion.turnos WHERE negocio_id=$1 AND estado='abierto'`, [r.negocio_id]), mio = Boolean(suyo && t && t.cuenta === suyo);
    const c = await uno(`UPDATE prospeccion.rondas SET estado=$2, tomado_por=$3, cerrado_en=$4 WHERE negocio_id=$1 AND estado IN ('ronda','decide') RETURNING negocio_id`, [r.negocio_id, suyo ? 'tomado' : 'fuera', mio ? t.persona : suyo, ahora]);
    if (!c) continue;
    const g = t && await uno(`UPDATE prospeccion.turnos SET estado=$2, motivo=$3, cerrado_en=$4 WHERE id=$1 AND estado='abierto' RETURNING *`, [t.id, mio ? 'tomado' : 'fuera', suyo ? 'desde Negocios' : 'ya no está en la ronda', ahora]);
    if (g) await cerrarMensajes(g, mio ? 'Ya lo tomaste desde Negocios.' : suyo ? 'Lo tomó otra persona desde Negocios.' : 'Ya no está en la ronda. No tienes que hacer nada.');
    if (r.decide_msgs.length) await sinBotones(await chatSebastian(), r.decide_msgs);
    console.log(`[turnos] sale ${r.folio} ${r.nombre}: ${suyo ? `lo tiene ${suyo}` : 'ya no está aprobado o ya se mandó'}`);
  }
}

async function vencer(modo, ahora) {
  for (const t of await filas(`UPDATE prospeccion.turnos SET estado='paso', motivo=CASE WHEN enviando_en IS NULL THEN 'no_llego' ELSE 'vencio' END, cerrado_en=$2 WHERE modo=$1 AND estado='abierto' AND vence_en <= $2 RETURNING *`, [modo, ahora])) {
    await cerrarMensajes(t, 'Se cumplió el plazo y ya no es tu turno.');
    console.log(`[turnos] ${t.nombre} dejó pasar ${(await pdb.porId(t.negocio_id))?.folio} (${t.motivo})`);
  }
}

async function enviarOferta(t, f, p, a, ahora) {
  const texto = await textoOferta(f, p, t, a, ahora);
  try {
    const x = await decir(p.chat, texto, [boton('Tomarlo', `t:${t.id}`)]);
    await pdb.q(`UPDATE prospeccion.turnos SET texto=$2, mensajes=array_append(mensajes, $3::bigint) WHERE id=$1`, [t.id, texto, x.message_id]);
    console.log(`[turnos] ${f.folio} ${f.nombre} → ${p.nombre}, hasta ${new Date(t.vence_en).toISOString()}`);
  } catch (e) {
    console.error(`[turnos] ${f.folio} → ${p.nombre}`, e.message);
    if (bloqueado(e)) await pdb.q(`UPDATE prospeccion.turnos SET estado='paso', motivo='no_llego', cerrado_en=$2 WHERE id=$1 AND estado='abierto'`, [t.id, ahora]);
    else if (rechazo(e)) await pdb.q(`UPDATE prospeccion.turnos SET enviando_en=NULL WHERE id=$1 AND estado='abierto'`, [t.id]);
    // Sin respuesta: pudo haber llegado. No se repite; su recordatorio también trae el botón.
  }
}
const personaDe = (q, t) => q.listas.find((p) => p.clave === t.persona) || { nombre: t.nombre, chat: Number(t.chat_id) };

/** Las que Telegram rechazó: otra vez cada cinco minutos, con su plazo desde cero. */
async function reintentar(modo, ahora, a, por, q) {
  for (const t of await filas(`UPDATE prospeccion.turnos SET enviando_en=$2, intento_en=$2, intentos=intentos+1, ofrecido_en=$2, recordar_en=$3, vence_en=$4
      WHERE modo=$1 AND estado='abierto' AND enviando_en IS NULL AND intento_en <= $5 AND intentos < ${MAX_INTENTOS} RETURNING *`, [modo, ahora, sumar(ahora, a.recordatorio, a), sumar(ahora, a.plazo, a), new Date(+ahora - REINTENTO)])) await enviarOferta(t, por.get(t.negocio_id), personaDe(q, t), a, ahora);
}

async function recordar(modo, ahora, a, por, q) {
  for (const t of await filas(`UPDATE prospeccion.turnos SET recordado_en=$2 WHERE modo=$1 AND estado='abierto' AND enviando_en IS NOT NULL AND recordado_en IS NULL AND recordar_en <= $2 AND vence_en > $2 RETURNING *`, [modo, ahora])) {
    const f = por.get(t.negocio_id), p = personaDe(q, t);
    try {
      const x = await decir(p.chat, `${cabeza(a)}Recordatorio: ${f.nombre} sigue esperando que lo tomes. Tienes hasta ${cuando(t.vence_en, { ahora, zona: p.zona })} para hacerlo.`, [boton('Tomarlo', `t:${t.id}`)]);
      const g = await uno(`UPDATE prospeccion.turnos SET mensajes=array_append(mensajes, $2::bigint) WHERE id=$1 RETURNING estado`, [t.id, x.message_id]);
      if (g.estado !== 'abierto') await sinBotones(p.chat, [x.message_id]); // lo tomó mientras salía
      console.log(`[turnos] recordatorio de ${f.folio} a ${p.nombre}`);
    } catch (e) {
      console.error(`[turnos] recordatorio ${f.folio}`, e.message);
      if (rechazo(e) && !bloqueado(e)) await pdb.q(`UPDATE prospeccion.turnos SET recordado_en=NULL, recordar_en=$2 WHERE id=$1 AND estado='abierto'`, [t.id, new Date(+ahora + REINTENTO)]);
    }
  }
}

/** A cada negocio sin turno abierto le toca la persona libre que lleve más tiempo sin recibir uno y que no lo haya visto en esta vuelta. */
async function repartir(modo, ahora, a, por, q) {
  if (!q.listas.length) return;
  const ocupadas = new Set((await filas(`SELECT persona FROM prospeccion.turnos WHERE modo=$1 AND estado='abierto'`, [modo])).map((x) => x.persona));
  const ultimo = new Map((await filas(`SELECT persona, max(id) AS id FROM prospeccion.turnos WHERE modo=$1 GROUP BY persona`, [modo])).map((x) => [x.persona, x.id]));
  for (const r of await filas(`SELECT r.* FROM prospeccion.rondas r WHERE r.modo=$1 AND r.estado='ronda' AND NOT EXISTS (SELECT 1 FROM prospeccion.turnos t WHERE t.negocio_id=r.negocio_id AND t.estado='abierto') ORDER BY r.desde, r.negocio_id`, [modo])) {
    const f = por.get(r.negocio_id);
    if (!f) continue;
    const ya = new Set((await filas(`SELECT persona FROM prospeccion.turnos WHERE negocio_id=$1 AND vuelta=$2`, [r.negocio_id, r.vuelta])).map((x) => x.persona));
    const quedan = q.listas.filter((p) => !ya.has(p.clave));
    if (!quedan.length) { await pdb.q(`UPDATE prospeccion.rondas SET estado='decide', decide_en=NULL, decide_int=NULL WHERE negocio_id=$1 AND estado='ronda' AND vuelta=$2`, [r.negocio_id, r.vuelta]); continue; }
    const p = quedan.filter((x) => !ocupadas.has(x.clave)).sort((x, y) => (ultimo.get(x.clave) || 0) - (ultimo.get(y.clave) || 0))[0]; // empate: el orden de la lista
    if (!p) continue; // los que faltan tienen otro en la mano: espera
    // Se aparta antes de mandar. Los índices únicos dejan pasar a uno aunque haya dos servidores, y solo si nadie lo tiene.
    const t = await uno(`INSERT INTO prospeccion.turnos (negocio_id, modo, vuelta, persona, nombre, cuenta, chat_id, ofrecido_en, enviando_en, intento_en, recordar_en, vence_en)
      SELECT n.id,$2,$3,$4,$5,$6,$7,$8,$8,$8,$9,$10 FROM prospeccion.negocios n JOIN prospeccion.rondas r ON r.negocio_id=n.id AND r.estado='ronda' AND r.vuelta=$3 WHERE n.id=$1 AND ($2='prueba' OR n.asignado_a IS NULL)
      ON CONFLICT DO NOTHING RETURNING *`, [f.id, modo, r.vuelta, p.clave, p.nombre, p.cuenta, p.chat, ahora, sumar(ahora, a.recordatorio, a), sumar(ahora, a.plazo, a)]);
    if (!t) continue;
    ocupadas.add(p.clave); ultimo.set(p.clave, t.id);
    await enviarOferta(t, f, p, a, ahora);
  }
}

/** Dio la vuelta completa: decide Sebastián. Se le vuelve a preguntar cada día hábil hasta que conteste. */
async function preguntar(modo, ahora, a, por) {
  const chat = await chatSebastian();
  if (!chat) return;
  const hoy0 = new Date(Math.floor((+ahora - MERIDA_MS) / DIA) * DIA + MERIDA_MS);
  for (const r of await filas(`UPDATE prospeccion.rondas SET decide_en=$2, decide_int=$2 WHERE modo=$1 AND estado='decide' AND (decide_en IS NULL OR decide_en < $3) AND (decide_int IS NULL OR decide_int <= $4) RETURNING *`, [modo, ahora, hoy0, new Date(+ahora - REINTENTO)])) {
    const f = por.get(r.negocio_id);
    if (!f) continue;
    const l = await filas(`SELECT nombre, motivo FROM prospeccion.turnos WHERE negocio_id=$1 AND vuelta=$2 AND estado='paso' ORDER BY id`, [r.negocio_id, r.vuelta]);
    const de = (m) => l.filter((x) => (m === 'no_llego') === (x.motivo === 'no_llego')).map((x) => x.nombre).join(', ');
    const k = `${r.negocio_id}:${r.vuelta}`;
    try {
      const x = await decir(chat, [`${cabeza(a)}Nadie tomó ${f.nombre}. ¿Qué hacemos?`, [de('vencio') && `Lo dejaron pasar: ${de('vencio')}.`, de('no_llego') && `No les llegó: ${de('no_llego')}.`].filter(Boolean).join('\n'), ...(await ligasDe(f))].filter(Boolean).join('\n\n').slice(0, 3900),
        [boton('Lo tomo yo', `y:${k}`), boton('Darle otra vuelta', `v:${k}`), boton('Sacarlo de la ronda', `f:${k}`)]);
      await sinBotones(chat, r.decide_msgs);
      await pdb.q(`UPDATE prospeccion.rondas SET decide_msgs=ARRAY[$2::bigint] WHERE negocio_id=$1`, [r.negocio_id, x.message_id]);
      console.log(`[turnos] ${f.folio} ${f.nombre}: dio la vuelta completa, decide Sebastián`);
    } catch (e) {
      console.error(`[turnos] decisión ${f.folio}`, e.message);
      if (rechazo(e)) await pdb.q(`UPDATE prospeccion.rondas SET decide_en=NULL WHERE negocio_id=$1 AND estado='decide'`, [r.negocio_id]);
    }
  }
}

/* ---------------- Los botones ---------------- */

async function enTransaccion(hacer) {
  const c = await pdb.cliente();
  try { await c.query('BEGIN'); const r = await hacer(async (s, p = []) => (await c.query(s, p)).rows[0] || null); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

/** "Tomarlo". Los renglones quedan bloqueados mientras se decide: si dos lo tocan a la vez, o justo vence, solo uno se lo queda. */
async function tomar(id, chat, ahora) {
  return enTransaccion(async (q) => {
    const t = await q(`SELECT * FROM prospeccion.turnos WHERE id=$1 AND chat_id=$2 FOR UPDATE`, [id, chat]);
    if (!t) return null;
    if (t.estado !== 'abierto') return { t, como: t.estado };
    const n = await q(`SELECT asignado_a FROM prospeccion.negocios WHERE id=$1 FOR UPDATE`, [t.negocio_id]), otro = t.modo === 'real' && n.asignado_a && n.asignado_a !== t.cuenta;
    if (t.modo === 'real' && !n.asignado_a) await q(`UPDATE prospeccion.negocios SET asignado_a=$2, asignado_en=$3 WHERE id=$1`, [t.negocio_id, t.cuenta, ahora]);
    const g = await q(`UPDATE prospeccion.turnos SET estado=$2, motivo=$3, cerrado_en=$4 WHERE id=$1 RETURNING *`, [id, otro ? 'fuera' : 'tomado', otro ? 'desde Negocios' : null, ahora]);
    await q(`UPDATE prospeccion.rondas SET estado='tomado', tomado_por=$2, cerrado_en=$3 WHERE negocio_id=$1`, [t.negocio_id, otro ? n.asignado_a : t.persona, ahora]);
    return { t: g, como: otro ? 'otro' : 'ahora' };
  });
}
/** Lo que decide Sebastián de uno que dio la vuelta. */
const decidir = (id, vuelta, que, ahora) => enTransaccion(async (q) => {
  const r = await q(`SELECT * FROM prospeccion.rondas WHERE negocio_id=$1 FOR UPDATE`, [id]);
  if (r?.estado !== 'decide' || r.vuelta !== vuelta) return null;
  if (que === 'v') return q(`UPDATE prospeccion.rondas SET estado='ronda', vuelta=vuelta+1, desde=$2, decide_en=NULL, decide_int=NULL WHERE negocio_id=$1 RETURNING *`, [id, ahora]);
  if (que === 'f') return q(`UPDATE prospeccion.rondas SET estado='aparte', cerrado_en=$2 WHERE negocio_id=$1 RETURNING *`, [id, ahora]);
  const yo = (await personas(await guardados())).find((p) => p.clave === 'sebastian')?.cuenta || 'selem387@gmail.com';
  if (r.modo === 'real' && !(await q(`UPDATE prospeccion.negocios SET asignado_a=$2, asignado_en=$3 WHERE id=$1 AND (asignado_a IS NULL OR asignado_a=$2) RETURNING id`, [id, yo, ahora]))) return null;
  return { ...(await q(`UPDATE prospeccion.rondas SET estado='tomado', tomado_por='sebastian', cerrado_en=$2 WHERE negocio_id=$1 RETURNING *`, [id, ahora])), cuenta: yo };
});

const conMes = async (id) => { const n = await pdb.porId(id); return n && { ...n, mes_pub: await (await import('../mes/venta.js')).mesDe(n) }; };
/** Botón de estos mensajes, desde el webhook del bot (que ya comprobó el secreto). Solo cuenta en el chat privado al que se le mandó. */
export async function atenderBotonTurno(cq, { ahora = new Date() } = {}) {
  const chat = Number(cq.message?.chat?.id), m = /^tur:(?:t:(\d+)|([yvf]):(\d+):(\d+))$/.exec(String(cq.data || ''));
  if (!m || !chat || Number(cq.from?.id) !== chat) return null;
  await migrarTurnos();
  if (m[1]) {
    const r = await tomar(Number(m[1]), chat, ahora);
    if (!r) return null;
    const f = await conMes(r.t.negocio_id), a = ajustesDe({}, r.t.modo);
    if (r.como === 'tomado') return decir(chat, `${f.nombre} ya es tuyo.`);
    if (r.como === 'paso') return decir(chat, `Se cumplió tu plazo para ${f.nombre}. Ya no es tu turno.`);
    if (r.como === 'fuera') return decir(chat, `${f.nombre} ya no está en la ronda.`);
    if (r.como === 'otro') { await cerrarMensajes(r.t, 'Lo tomó otra persona desde Negocios.'); return decir(chat, `${f.nombre} lo acaba de tomar otra persona.`); }
    await cerrarMensajes(r.t, 'Lo tomaste.');
    console.log(`[turnos] ${r.t.nombre} tomó ${f.folio} ${f.nombre}`);
    return decir(chat, await textoTomado(f, r.t.cuenta, a));
  }
  if (chat !== await chatSebastian()) return null;
  const id = Number(m[3]), r = await decidir(id, Number(m[4]), m[2], ahora), f = await conMes(id);
  if (!f) return null;
  if (!r) return decir(chat, `${f.nombre} ya se había resuelto.`);
  await sinBotones(chat, [cq.message.message_id]);
  console.log(`[turnos] Sebastián decidió ${f.folio} ${f.nombre}: ${{ y: 'lo toma', v: 'otra vuelta', f: 'sale de la ronda' }[m[2]]}`);
  return decir(chat, m[2] === 'y' ? await textoTomado(f, r.cuenta, ajustesDe({}, r.modo)) : m[2] === 'v' ? `${f.nombre} empieza otra vuelta.` : `${f.nombre} salió de la ronda. Sigue en Negocios, sin nadie asignado.`);
}

/* ---------------- Quién toma y quién deja pasar ---------------- */

const veces = (v) => [...new Set(v)].map((x) => { const k = v.filter((y) => y === x).length; return k > 1 ? `${x} (${k} veces)` : x; }).join(', ');
const contar = (l) => Object.entries(l.reduce((o, x) => { (o[x.quien] ||= []).push(x.negocio); return o; }, {})).map(([k, v]) => `- ${k[0].toUpperCase()}${k.slice(1)}: ${veces(v)}`).join('\n');
/** Texto del día, o null si no se movió nada. */
export async function textoResumen(desde, hasta) {
  const l = await filas(`SELECT t.nombre AS quien, t.estado, t.motivo, n.nombre AS negocio FROM prospeccion.turnos t JOIN prospeccion.negocios n ON n.id=t.negocio_id WHERE t.modo='real' AND t.cerrado_en >= $1 AND t.cerrado_en < $2 AND t.estado IN ('tomado','paso') ORDER BY t.cerrado_en, t.id`, [desde, hasta]);
  if (!l.length) return null;
  const tomaron = l.filter((x) => x.estado === 'tomado'), pasaron = l.filter((x) => x.estado === 'paso' && x.motivo !== 'no_llego'), no = l.filter((x) => x.motivo === 'no_llego');
  const espera = await filas(`SELECT n.nombre FROM prospeccion.rondas r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE r.modo='real' AND r.estado='decide' ORDER BY r.desde`);
  return [`La ronda de hoy: ${plural(tomaron.length, 'negocio tomado', 'negocios tomados')} y ${plural(pasaron.length, 'turno que se dejó pasar', 'turnos que se dejaron pasar')}.`, tomaron.length && `Tomaron:\n${contar(tomaron)}`, pasaron.length && `Dejaron pasar:\n${contar(pasaron)}`,
    no.length && `No les llegó:\n${contar(no)}`, espera.length && `Esperan que decidas: ${espera.map((x) => x.nombre).join(', ')}.`].filter(Boolean).join('\n\n').slice(0, 3900);
}
/** Al cerrar el horario, a Sebastián. Una vez por día y solo si hubo movimiento. */
async function resumenDelDia(ahora, a) {
  if (!habil(ahora, a) || local(ahora).getUTCHours() < a.hasta) return;
  const dia = local(ahora).toISOString().slice(0, 10), inicio = new Date(Date.parse(`${dia}T00:00:00Z`) + MERIDA_MS), chat = await chatSebastian();
  if (!chat || await uno('SELECT 1 FROM prospeccion.config WHERE clave=$1', [`turnos_resumen_${dia}`])) return;
  // Lo que se tomó anoche, después del resumen de ayer, cuenta hoy.
  const previo = await uno(`SELECT valor FROM prospeccion.config WHERE clave='turnos_resumen'`), desde = previo ? new Date(previo.valor) : inicio;
  if (!(await uno(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [`turnos_resumen_${dia}`, ahora.toISOString()]))) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_resumen',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [ahora.toISOString()]);
  const texto = await textoResumen(desde, ahora);
  if (texto) await decir(chat, texto).catch((e) => console.error('[turnos] resumen', e.message));
}

/* ---------------- Solo ---------------- */

/** Cómo va, en el registro. Solo lee. */
export async function bitacoraTurnos(decirlo = console.log) {
  await migrarTurnos();
  const j = await guardados(), a = ajustesDe(j), q = await quienes(j), l = await filas(`SELECT r.*, n.folio, n.nombre, (SELECT t.nombre FROM prospeccion.turnos t WHERE t.negocio_id=r.negocio_id AND t.estado='abierto') AS de FROM prospeccion.rondas r JOIN prospeccion.negocios n ON n.id=r.negocio_id ORDER BY r.desde`);
  decirlo(`[turnos] en la ronda: ${q.listas.map((p) => p.nombre).join(', ') || 'nadie'}; faltan: ${q.faltan.map((x) => `${x.nombre} (${x.falta})`).join(', ') || 'ninguno'}; ${a.plazo} min de plazo, de ${a.desde} a ${a.hasta} h de Mérida, días ${a.dias.join(',')}`);
  decirlo(`[turnos] entrarían ahora: ${(await negocios()).filter((f) => !f.asignado_a).map((f) => f.folio).join(', ') || 'ninguno'}; ${l.map((r) => `${r.modo === 'prueba' ? 'prueba ' : ''}${r.folio} ${r.estado}${r.de ? ` (${r.de})` : r.tomado_por ? ` (${r.tomado_por})` : ''}`).join(', ') || 'sin rondas'}`);
}
export function iniciarTurnos() {
  if (!pdb.activo()) return;
  const avisa = (e) => console.error('[turnos]', e.message);
  setTimeout(() => import('./automaticos.js').then((A) => A.encenderTurnosPruebaUnaVez()).then(() => bitacoraTurnos()).catch(avisa), 55000).unref?.();
  setInterval(() => pasada().catch(avisa), 60000).unref?.();
}
