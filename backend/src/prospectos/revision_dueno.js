// Revisión de Sebastián, un negocio a la vez (23-dic-2026: "que me los vaya enviando primero a mí, uno por uno, yo los reviso lo apruebo y
// luego me envía otro"). Le llega a su Telegram interno (@websites_timewins_bot, el mismo de los pedidos de Yesica) cada negocio que ya
// tiene sus páginas y sus publicaciones terminadas, con las dos ligas. Al aprobar llega el siguiente; si escribe, queda como cambio.
// - Su aprobación vive en su propia tabla. NO es la de la operadora (propuestas_aprobadas_en, meses.revisado_en): aquí no se tocan, así que
//   aprobar no encarga publicaciones, no gasta y no deja que el negocio vea ni reciba nada.
// - Nunca hay dos abiertos: lo cuida un índice único, también con dos servidores encendidos durante un despliegue.
// - Pedir un cambio no lo aplica solo ni le escribe a nadie: queda guardado y en el registro. El que se deja pendiente vuelve cuando su
//   contenido ya cambió.
// - Solo cuenta lo que llega de su propio chat (TELEGRAM_CHAT_ID). Lo que sale solo respeta su horario de silencio.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';

const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN || '';
const CHAT = () => process.env.TELEGRAM_CHAT_ID || '';
const API = () => (process.env.TELEGRAM_API_URL || 'https://api.telegram.org').replace(/\/$/, '');
export const activo = () => Boolean(TOKEN() && CHAT() && pdb.activo());

async function tg(metodo, cuerpo) {
  const r = await fetch(`${API()}/bot${TOKEN()}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${metodo}: ${j.description || r.status}`);
  return j.result;
}

/** Lo que quedó sin comprobar de un negocio: se le dice en su mismo mensaje. Se quita de aquí cuando se resuelva. */
export const DUDAS = {
  zewrfc: 'una de sus páginas mostraba el logo de "Má K Sushi", y no se pudo comprobar que el Facebook y el correo guardados sean de este negocio.',
  '62zsfr': 'no se pudo comprobar que el correo y el Facebook guardados sean de este negocio.',
  bggac4: 'su calendario anterior prometía un postre de regalo que salió de una reseña. Se escribió otra vez: fíjate que ya no aparezca.',
  '2ww53h': 'una de sus páginas mostraba su propio subtítulo como si fuera la opinión de un cliente.',
};

let listo = null;
export function migrarRevisionDueno() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.revision_dueno (
      negocio_id  int PRIMARY KEY,
      estado      text NOT NULL,                   -- enviado | cambios (abiertos) | aparte (pidió cambios y siguió con otro) | aprobado
      mensaje_id  bigint,                          -- el que tiene los botones; null: se está mandando
      mensajes    bigint[] NOT NULL DEFAULT '{}',  -- todos los de este negocio, para saber a cuál contesta
      cambios     jsonb NOT NULL DEFAULT '[]',     -- [{ texto, en, mensaje, orden }]; orden: qué propuesta era cada opción que él veía
      huella      text,                            -- cómo estaban sus páginas y publicaciones cuando pidió el cambio
      visto       text,
      visto_en    timestamptz,
      intento_en  timestamptz NOT NULL DEFAULT now(),
      enviado_en  timestamptz,
      decidido_en timestamptz,
      creado      timestamptz NOT NULL DEFAULT now());
    CREATE UNIQUE INDEX IF NOT EXISTS revision_dueno_uno ON prospeccion.revision_dueno ((true)) WHERE estado IN ('enviado','cambios')`).catch((e) => { listo = null; throw e; });
  return listo;
}
const uno = async (sql, p = []) => (await pdb.q(sql, p)).rows[0] || null;
const abierto = () => uno(`SELECT * FROM prospeccion.revision_dueno WHERE estado IN ('enviado','cambios')`);

/* ---------------- Cuál sigue ---------------- */

/** Con qué mejoras debe estar hecho un calendario para enseñárselo (23-dic-2026: los que se hicieron sin las reseñas y sin el estudio del giro se rehacen). */
export const MEJORAS_PEDIDAS = ['resenas_100', 'estudio_textos'];

/** Los que ya tienen sus páginas y sus publicaciones terminadas y todavía no le llegan, en el orden en que le tocan. */
export async function candidatos({ escritos = null, tanda = null } = {}) {
  await migrarRevisionDueno();
  const N = await import('./negocios.js'), { visibles } = await import('./rutas.js');
  await N.migrarNegocios();
  escritos ||= (await import('../mes/generar.js')).escritosDe;
  // Los que se están rehaciendo con las mejoras esperan a que les toque: su calendario de ahora es el de antes.
  const t = await (tanda || (await import('../mes/regenerar.js')).estadoTanda)(), esperan = new Set([...(t?.cola || []), ...(t?.faltan || [])]);
  const filas = (await pdb.q(`SELECT t.*, m.mejoras AS mes_mejoras FROM (${N.SQL_NEGOCIOS}) t JOIN prospeccion.meses m ON m.id = (t.mes_pub->>'id')::int
    WHERE NOT t.baja AND NOT t.prueba AND t.place_id NOT LIKE 'chat:%' AND t.token IS NOT NULL AND m.estado='listo' AND m.listo_en IS NOT NULL AND m.calendario IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM prospeccion.revision_dueno r WHERE r.negocio_id = t.id) ORDER BY (m.mejoras IS NULL), m.listo_en, t.id`)).rows, out = [];
  for (const f of filas) {
    if (esperan.has(f.folio)) continue;
    if (f.mes_mejoras && !MEJORAS_PEDIDAS.every((k) => (f.mes_mejoras.con || []).includes(k))) continue;
    if (!f.mes_mejoras && !(await escritos(f.folio, f.mes_pub.mes)).length) continue;
    const nv = visibles(f).length;
    if (nv >= N.MINIMO && ['revisar', 'listos'].includes(N.etapaDe(f, nv).e)) out.push(f);
  }
  return out;
}

const calendarioDe = async (n) => { const m = await (await import('../mes/venta.js')).mesDe(n); return { m, cal: m?.calendario ? await (await import('../calendario/index.js')).leer(m.calendario) : null }; };
const comoLasVe = async (n) => { const R = await import('./rutas.js'); return R.paraNegocio(await R.conRevision(n)); };

/** Cambia cuando cambian sus páginas o sus publicaciones. */
export async function huellaDe(n) {
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js'), { letraDe } = await import('./rutas.js');
  const { cal } = await calendarioDe(n), h = crypto.createHash('sha1');
  for (const o of await comoLasVe(n)) h.update(`${o.i}:`).update(await fs.readFile(path.join(DIR_PROPUESTAS, String(n.token), `${letraDe(n, o.i)}.html`)).catch(() => ''));
  if (cal) h.update(JSON.stringify((await import('../calendario/index.js')).conCambios(cal).map((p) => [p.dia, p.video || p.imagen, p.texto])));
  return h.digest('hex');
}

/* ---------------- Los mensajes ---------------- */

const boton = (texto, accion, id) => [{ text: texto, callback_data: `rev:${accion}:${id}` }];
const teclado = (filas) => ({ inline_keyboard: filas });
const plural = (n, u, v) => `${n} ${n === 1 ? u : v}`;

export function textoNegocio(n, { sitios, publicaciones, calendario, notas = [], cambios = [], sinMejoras = false }) {
  const pedidos = cambios.slice(-5).map((c) => `- ${String(c.texto).slice(0, 300)}`);
  return [
    cambios.length ? `${n.nombre} cambió después de lo que pediste` : `Negocio por revisar: ${n.nombre}`,
    cambios.length ? `Lo que pediste:\n${pedidos.join('\n')}` : null,
    `Sus páginas (${sitios}):\nhttps://${DOMINIOS()[0]}/p/${n.folio}?eq=1`,
    `Sus publicaciones (${publicaciones}):\n${calendario}?eq=1`,
    sinMejoras ? 'Estas publicaciones se hicieron sin las reseñas de Google ni el estudio de su giro.' : null,
    DUDAS[n.folio] ? `Ojo: ${DUDAS[n.folio]}` : null,
    notas.length ? `Fíjate en estas publicaciones:\n${notas.slice(0, 3).map(([d, t]) => `- Día ${d}: ${String(t).slice(0, 200)}`).join('\n')}` : null,
    'Si está bien, toca Aprobar y te llega el siguiente. Si quieres un cambio, escríbelo aquí.',
    'Aprobar no le manda nada al negocio ni a la operadora.',
  ].filter(Boolean).join('\n\n').slice(0, 4000);
}

/** Manda (o reintenta) el mensaje de una fila ya apartada. Si Telegram falla, la fila queda sin mensaje y se reintenta después. */
async function mandar(fila, n) {
  const { m, cal } = await calendarioDe(n);
  if (!cal) {
    // Lo están rehaciendo: suelta el turno y vuelve a la fila cuando termine.
    await pdb.q(`DELETE FROM prospeccion.revision_dueno WHERE negocio_id=$1 AND enviado_en IS NULL`, [n.id]);
    throw new Error(`${n.folio} sin calendario`);
  }
  const notas = Object.entries(await (await import('../mes/revision.js')).notas(cal));
  const con = (await uno('SELECT mejoras FROM prospeccion.meses WHERE id=$1', [m.id]))?.mejoras?.con || [];
  const texto = textoNegocio(n, { sinMejoras: !MEJORAS_PEDIDAS.every((k) => con.includes(k)), sitios: (await comoLasVe(n)).length, publicaciones: cal.publicaciones.length, calendario: (await import('../mes/venta.js')).urlDe(m.calendario), notas, cambios: fila.cambios });
  const x = await tg('sendMessage', { chat_id: CHAT(), text: texto, link_preview_options: { is_disabled: true }, reply_markup: teclado([boton('Aprobar', 'ok', n.id)]) });
  await pdb.q('UPDATE prospeccion.revision_dueno SET mensaje_id=$2, mensajes=array_append(mensajes, $2::bigint), enviado_en=now() WHERE negocio_id=$1', [n.id, x.message_id]);
  console.log(`[dueño] enviado ${n.folio} ${n.nombre}`);
  return n;
}

/** El siguiente, si no hay ninguno abierto. → negocio enviado o null */
export async function mandarSiguiente(deps = {}) {
  if (!activo()) return null;
  await migrarRevisionDueno();
  const a = await abierto();
  if (a) {
    if (a.mensaje_id) return null;
    // Se apartó y su mensaje no salió: se intenta otra vez, uno solo a la vez.
    const f = await uno(`UPDATE prospeccion.revision_dueno SET intento_en=now() WHERE negocio_id=$1 AND mensaje_id IS NULL AND intento_en < now() - interval '5 minutes' RETURNING *`, [a.negocio_id]);
    return f ? mandar(f, await pdb.porId(f.negocio_id)) : null;
  }
  const v = await uno(`SELECT negocio_id FROM prospeccion.revision_dueno WHERE estado='aparte' AND visto IS DISTINCT FROM huella AND visto_en < now() - interval '1 hour' ORDER BY visto_en LIMIT 1`);
  if (v) return reenviar(v.negocio_id);
  for (const n of await candidatos(deps)) {
    const f = await uno(`INSERT INTO prospeccion.revision_dueno (negocio_id, estado) VALUES ($1,'enviado') ON CONFLICT DO NOTHING RETURNING *`, [n.id]);
    return f ? mandar(f, n) : null;
  }
  return null;
}
/** Uno con cambios pedidos cuyo contenido ya cambió: se le enseña otra vez. */
async function reenviar(id) {
  const antes = await uno('SELECT mensaje_id FROM prospeccion.revision_dueno WHERE negocio_id=$1', [id]);
  const f = await uno(`UPDATE prospeccion.revision_dueno SET estado='enviado', mensaje_id=NULL, huella=NULL, visto=NULL, visto_en=NULL, intento_en=now() WHERE negocio_id=$1 AND estado IN ('aparte','cambios') RETURNING *`, [id]).catch((e) => { if (e.code === '23505') return null; throw e; });
  if (!f) return null;
  if (antes?.mensaje_id) await sinBotones(antes.mensaje_id);
  return mandar(f, await pdb.porId(id));
}
/** ¿Ya cambió lo que pidió cambiar? Se espera a que lleve una hora sin moverse, para no enseñárselo a medias. */
async function mirarCambios() {
  for (const f of (await pdb.q(`SELECT * FROM prospeccion.revision_dueno WHERE estado IN ('aparte','cambios') AND huella IS NOT NULL`)).rows) {
    const n = await pdb.porId(f.negocio_id), { m } = await calendarioDe(n);
    if (m?.estado !== 'listo') continue;
    const h = await huellaDe(n);
    if (h !== (f.visto || f.huella)) await pdb.q('UPDATE prospeccion.revision_dueno SET visto=$2, visto_en=now() WHERE negocio_id=$1', [f.negocio_id, h]);
    else if (f.estado === 'cambios' && f.visto && f.visto !== f.huella && Date.now() - new Date(f.visto_en) > 3600e3) await reenviar(f.negocio_id);
  }
}

/* ---------------- Lo que contesta ---------------- */

const sinBotones = (message_id) => tg('editMessageReplyMarkup', { chat_id: CHAT(), message_id: Number(message_id), reply_markup: teclado([]) }).catch(() => {});
const decir = (text, filas = null) => tg('sendMessage', { chat_id: CHAT(), text, link_preview_options: { is_disabled: true }, ...(filas ? { reply_markup: teclado(filas) } : {}) });
const NO_HAY = 'Por ahora no hay otro terminado. El siguiente te llega solo en cuanto esté, entre 8 de la mañana y 11 de la noche.';
/** Después de contestar llega el siguiente a cualquier hora: él está ahí. */
async function seguir(deps) {
  if (await abierto() || !(await (deps.prendido || (await import('./automaticos.js')).encendido)('revision_dueno'))) return;
  const n = await mandarSiguiente(deps).catch((e) => { console.error('[dueño] siguiente', e.message); return undefined; });
  if (n === null && !(await abierto())) await decir(NO_HAY);
}

async function aprobar(id, deps) {
  const f = await uno(`UPDATE prospeccion.revision_dueno SET estado='aprobado', decidido_en=now(), huella=NULL, visto=NULL, visto_en=NULL WHERE negocio_id=$1 AND estado <> 'aprobado' RETURNING *`, [id]);
  if (!f) return null;
  const n = await pdb.porId(id);
  if (f.mensaje_id) await sinBotones(f.mensaje_id);
  console.log(`[dueño] aprobado ${n.folio} ${n.nombre}`);
  await decir(`Aprobado: ${n.nombre}.`);
  await seguir(deps);
  return n;
}
/** Botón de estos mensajes ("rev:ok:12", "rev:sig:12"). El que llama ya comprobó el secreto y el chat. → aviso corto o null si no es de aquí */
export async function atenderBotonDueno(data, deps = {}) {
  const m = /^rev:(ok|sig):(\d+)$/.exec(String(data || ''));
  if (!m) return null;
  await migrarRevisionDueno();
  if (m[1] === 'ok') return (await aprobar(Number(m[2]), deps)) ? 'Aprobado' : 'Ese ya estaba aprobado.';
  const f = await uno(`UPDATE prospeccion.revision_dueno SET estado='aparte' WHERE negocio_id=$1 AND estado='cambios' RETURNING *`, [Number(m[2])]);
  if (!f) return 'Ese ya no estaba abierto.';
  await sinBotones(f.mensaje_id);
  await seguir(deps);
  return 'Queda pendiente';
}

/** Nota de voz → texto. El audio se guarda solo mientras se transcribe. */
async function oirNota(voz, transcribir) {
  const f = await tg('getFile', { file_id: voz.file_id }), r = await fetch(`${API()}/file/bot${TOKEN()}/${f.file_path}`, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`nota de voz ${r.status}`);
  const nombre = `${crypto.randomBytes(18).toString('base64url').replace(/_/g, '-')}.ogg`, dir = path.join(config.dataDir, 'chat'), archivo = path.join(dir, nombre);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(archivo, Buffer.from(await r.arrayBuffer()));
  try { return String((await (transcribir || (await import('../entrevista/claude.js')).transcribirAudio)(`${config.publicUrl}/chat/archivos/${nombre}`))?.texto || '').trim(); }
  finally { await fs.rm(archivo, { force: true }).catch(() => {}); }
}
const APRUEBA = /^(?:s[ií][,. ]*)?(?:lo |la |est[aá] |queda )?(?:aprobad[oa]|apruebo|aprobar|apru[eé]balo|aprobado as[ií])[\s.!]*$/i;
const CORTO = /^(?:ok|okay|s[ií]|va|dale|listo|bien|est[aá] bien|perfecto|excelente|me gusta|de acuerdo|👍|✅)[\s.!]*$/iu;

/** Mensaje escrito o nota de voz: aprueba si lo dice con esa palabra; si no, es un cambio para el negocio abierto (o para el que contesta). */
export async function atenderMensajeDueno(m, { transcribir = null, ...deps } = {}) {
  await migrarRevisionDueno();
  const ref = m.reply_to_message?.message_id;
  if (/^\/start\b/i.test(m.text || '')) return decir('Aquí te llegan los negocios por revisar, uno por uno.');
  const f = (ref && await uno('SELECT * FROM prospeccion.revision_dueno WHERE $1::bigint = ANY(mensajes)', [ref])) || (ref ? null : await abierto());
  if (!f) return decir(ref ? 'Ese mensaje no es de un negocio por revisar. Para pedir un cambio, responde al mensaje de ese negocio.' : 'Ahora no tienes ningún negocio por revisar. Para pedir un cambio en uno anterior, responde a su mensaje.');
  if (f.cambios.some((c) => c.mensaje === m.message_id)) return null; // Telegram lo repitió
  let texto = String(m.text || m.caption || '').trim();
  if (m.voice) texto = await oirNota(m.voice, transcribir).catch((e) => { console.error('[dueño] nota de voz', e.message); return ''; });
  if (!texto) return decir(m.voice ? 'No pude entender tu nota de voz. Escríbelo, por favor, o mándala otra vez.' : 'Aquí solo puedo leer texto y notas de voz.');
  const n = await pdb.porId(f.negocio_id);
  if (APRUEBA.test(texto)) return (await aprobar(n.id, deps)) || decir(`${n.nombre} ya estaba aprobado.`);
  if (CORTO.test(texto)) return f.estado === 'aprobado' ? null : decir(`¿Apruebo ${n.nombre}? Si es así, toca Aprobar en su mensaje o escribe "aprobado".`);
  const cambio = { texto: texto.slice(0, 2000), en: new Date().toISOString(), mensaje: m.message_id, orden: (await comoLasVe(n)).map((o) => o.i) };
  const g = await uno(`UPDATE prospeccion.revision_dueno SET cambios = cambios || $2::jsonb, huella=coalesce(huella, $3), estado=CASE WHEN estado IN ('enviado','cambios') THEN 'cambios' ELSE 'aparte' END, decidido_en=NULL
    WHERE negocio_id=$1 AND NOT cambios @> $4::jsonb RETURNING *`, [n.id, JSON.stringify([cambio]), await huellaDe(n), JSON.stringify([{ mensaje: m.message_id }])]);
  if (!g) return null;
  console.log(`[dueño] cambio en ${n.folio} ${n.nombre}: ${texto.slice(0, 600)}`);
  const esta = g.estado === 'cambios';
  const x = await decir(`Anotado para ${n.nombre}: "${texto.slice(0, 900)}"\n\n${f.estado === 'aprobado' ? 'Le quité tu aprobación. ' : ''}No se cambia solo: queda guardado, sin aprobar, y te lo vuelvo a mandar cuando ya esté distinto.${esta ? ' Puedes escribir otro cambio o seguir con el siguiente.' : ''}`,
    [boton('Aprobar así', 'ok', n.id), ...(esta ? [boton('Dejarlo pendiente y ver el siguiente', 'sig', n.id)] : [])]);
  if (g.mensaje_id) await sinBotones(g.mensaje_id);
  await pdb.q('UPDATE prospeccion.revision_dueno SET mensaje_id=$2, mensajes=array_append(mensajes, $2::bigint) WHERE negocio_id=$1', [n.id, x.message_id]);
  return g;
}

/* ---------------- Solo ---------------- */

export const enHorario = (ahora = new Date()) => { const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Merida', hour: 'numeric', hourCycle: 'h23' }).format(ahora)); return h >= 8 && h < 23; };
let corriendo = false;
export async function pasadaDueno({ ahora = new Date(), prendido = null, ...deps } = {}) {
  if (corriendo || !activo() || !enHorario(ahora)) return null;
  if (!(await (prendido || (await import('./automaticos.js')).encendido)('revision_dueno'))) return null;
  corriendo = true;
  try { await migrarRevisionDueno(); await mirarCambios(); return await mandarSiguiente(deps); } finally { corriendo = false; }
}

/** Cómo va, en el registro: cuántos aprobó, cuál tiene abierto y qué cambios pidió. */
export async function bitacoraDueno(decirlo = console.log) {
  await migrarRevisionDueno();
  const l = (await pdb.q('SELECT r.*, n.folio, n.nombre FROM prospeccion.revision_dueno r JOIN prospeccion.negocios n ON n.id=r.negocio_id ORDER BY r.creado')).rows, de = (e) => l.filter((x) => x.estado === e).map((x) => `${x.folio} ${x.nombre}`);
  decirlo(`[dueño] aprobados ${de('aprobado').length}: ${de('aprobado').join(', ') || '-'}; abierto: ${[...de('enviado'), ...de('cambios')].join(', ') || '-'}; pendientes con cambios: ${de('aparte').join(', ') || '-'}; esperan turno: ${(await candidatos()).map((x) => x.folio).join(', ') || '-'}`);
  for (const x of l.filter((y) => y.cambios.length && y.estado !== 'aprobado')) for (const c of x.cambios) decirlo(`[dueño] pidió en ${x.folio} ${x.nombre} (las veía en este orden: ${(c.orden || []).join(', ')}): ${c.texto}`);
}
export function iniciarDueno() {
  if (!activo()) return;
  const avisa = (e) => console.error('[dueño]', e.message);
  console.log(`[dueño] su chat ${/^\d+$/.test(CHAT()) ? 'es privado: puede escribir cambios' : 'es un GRUPO: ahí no se aceptan mensajes'}`);
  // Encendida el 24-dic-2026: empieza con los que tienen sus guiones a mano, que no se van a rehacer; los demás llegan cuando se rehagan.
  setTimeout(() => import('./automaticos.js').then((A) => A.encenderDuenoUnaVez()).then(() => bitacoraDueno()).catch(avisa), 40000).unref?.();
  setInterval(() => pasadaDueno().catch(avisa), 60000).unref?.();
}
