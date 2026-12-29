// Bot de Telegram de la operadora: "Revision de Sitios Propuestos" (@revision_websites_bot), 11-dic-2026.
// - La operadora abre el bot y comparte su número; si es uno de PROSPECCION_OPERADORAS_CEL (hoy el de Intiviso,
//   525535753914) queda ligada y recibe aquí cada mensaje de sus prospectos (los que tiene asignados: avisos_quien.js) por WhatsApp con lo que contestó Ari.
// - Si contesta (responder) a uno de esos avisos, su texto le llega al prospecto por WhatsApp y Ari deja de contestar
//   esa conversación. Respondiendo /ari a un aviso, Ari la retoma.
// Variable: TELEGRAM_REVISION_TOKEN. Sin ella el bot queda apagado (los avisos solo se registran).
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import * as pdb from './db.js';
import { registrarPedidoTelegram } from './pedidos.js';
import { DOMINIOS } from './correos.js';
import { ocultas, PAQUETE, TEXTO_VER_MAS } from './rutas.js';
import { BOTON_OTRO, BOTON_MAS, BOTON_WHATSAPP, filasPanel, textoResumen } from './revision_flujo.js';
import { BOTON_YA_COMENTE, BOTON_SIN_COMENTAR } from './calentamiento.js';

const TOKEN = () => process.env.TELEGRAM_REVISION_TOKEN || '';
const API = () => (process.env.TELEGRAM_API_URL || 'https://api.telegram.org').replace(/\/$/, '');
export const SECRETO = () => (TOKEN() ? crypto.createHmac('sha256', TOKEN()).update('revision').digest('hex') : '');
// 16-dic-2026: Blanca (nueva operadora), número TEMPORAL que aprobó Sebastián en llamada mientras se confirma el celular
// que usó en el Mystery Shopper. Se suma a los de PROSPECCION_OPERADORAS_CEL sin quitarlos.
export const CELULARES_EXTRA = ['529992632568'];
const CELULARES = () => [...String(process.env.PROSPECCION_OPERADORAS_CEL || '525535753914').split(','), ...CELULARES_EXTRA]
  .map((x) => x.replace(/\D/g, '').slice(-10)).filter(Boolean);
/** ¿El bot acepta este celular como operadora? */
export const esCelularOperadora = (cel) => CELULARES().includes(String(cel || '').replace(/\D/g, '').slice(-10));
export const revisionActivo = () => Boolean(TOKEN());

async function tg(metodo, cuerpo) {
  const r = await fetch(`${API()}/bot${TOKEN()}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  // respondio: Telegram contestó que no, así que es seguro que no se mandó.
  if (!j.ok) throw Object.assign(new Error(`${metodo}: ${r.status} ${j.description || ''}`.trim()), { codigo: j.error_code || r.status, respondio: j.ok === false });
  return j.result;
}
export const tgRevision = tg; // lo usan los negocios libres (turnos.js)

/** Texto suelto a un chat (lo usa el reporte diario). */
export const enviarTexto = (chat_id, text) => tg('sendMessage', { chat_id, text: String(text).slice(0, 4000), disable_web_page_preview: true });

let listo = false;
// Las tablas del bot se crean al arrancar (iniciarRevision) y antes de leerlas en la página de estado, no solo con el
// primer mensaje o aviso (12-dic-2026: la página de estado daba "relation does not exist").
export async function migrar() {
  if (listo) return;
  await pdb.migrar();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.operadoras_tg (chat_id bigint PRIMARY KEY, celular text NOT NULL, nombre text, creado timestamptz NOT NULL DEFAULT now())`);
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS wa_humano_motivo text`);
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.avisos_operadora (id serial PRIMARY KEY, negocio_id int NOT NULL, texto text NOT NULL, enviados int NOT NULL DEFAULT 0, creado timestamptz NOT NULL DEFAULT now())`);
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.tg_avisos (chat_id bigint NOT NULL, message_id bigint NOT NULL, negocio_id int NOT NULL, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (chat_id, message_id))`);
  // Mensajes de revisión de propuestas (no de WhatsApp): contestarlos le habla a la asistente de revisión, no al prospecto.
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.tg_revision (chat_id bigint NOT NULL, message_id bigint NOT NULL, negocio_id int NOT NULL, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (chat_id, message_id))`);
  // 15-dic-2026: numero = la propuesta a la que se le pide un cambio ("Cambiar la 6"); con_botones = el mensaje todavía
  // tiene botones (solo el último mensaje de cada negocio los conserva, para que no queden botones viejos).
  await pdb.q(`ALTER TABLE prospeccion.tg_revision ADD COLUMN IF NOT EXISTS numero int`);
  await pdb.q(`ALTER TABLE prospeccion.tg_revision ADD COLUMN IF NOT EXISTS con_botones boolean NOT NULL DEFAULT false`);
  listo = true;
}

/** Aviso a quien lleva el negocio y a Sebastián (avisos_quien.js). Cada aviso queda ligado al negocio para poder contestarle. */
// 12-dic-2026: cada aviso queda guardado en prospeccion.avisos_operadora (con cuántos chats lo recibieron), para que no se
// pierda si el bot está apagado o la operadora todavía no liga su chat.
export async function avisarOperadora(n, lineas) {
  if (n?.prueba) return console.log('[prueba] aviso', n.folio, lineas.join(' | ').slice(0, 200)); // negocio de prueba (mes/prueba.js)
  const texto = lineas.join('\n\n').slice(0, 3900);
  let aviso = null;
  try {
    await migrar();
    aviso = (await pdb.q(`INSERT INTO prospeccion.avisos_operadora (negocio_id, texto) VALUES ($1,$2) RETURNING id`, [n.id, texto])).rows[0]?.id;
  } catch (err) { console.error('[revision] guardar aviso', err.message); }
  if (!revisionActivo()) { console.log('[revision] (bot apagado)', n.folio, lineas.join(' | ').slice(0, 300)); return; }
  const Q = await import('./avisos_quien.js'), de = await Q.destinosDe(n);
  if (!de.destinos.length) console.log('[revision] (sin operadora ligada)', n.folio, texto.slice(0, 200));
  let enviados = 0;
  for (const { chat: chat_id, persona } of de.destinos) {
    try {
      const m = await tg('sendMessage', { chat_id, text: persona.general ? `${texto}\n\n${Q.deQuien(de)}` : texto, disable_web_page_preview: true });
      await pdb.q(`INSERT INTO prospeccion.tg_avisos (chat_id, message_id, negocio_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [chat_id, m.message_id, n.id]);
      enviados++;
    } catch (err) { console.error('[revision] aviso', err.message); }
  }
  if (aviso && enviados) await pdb.q(`UPDATE prospeccion.avisos_operadora SET enviados=$2 WHERE id=$1`, [aviso, enviados]).catch(() => {});
}

/** Update de Telegram. `enviar(negocio, texto)` manda por WhatsApp al prospecto. */
export async function atenderUpdate(u, { enviar, turno = turnoOperadora }) {
  await migrar();
  if (u?.callback_query) return atenderBoton(u.callback_query, { turno });
  const m = u?.message;
  if (!m || m.chat?.type !== 'private') return;
  const chat = m.chat.id;
  if (m.contact) {
    const cel = String(m.contact.phone_number || '').replace(/\D/g, '').slice(-10);
    const R = await import('./reporte_diario.js');
    const esOp = esCelularOperadora(cel);
    const rep = R.destinoDe(cel);
    if (m.contact.user_id !== m.from?.id || (!esOp && !rep)) return tg('sendMessage', { chat_id: chat, text: 'Este número no está dado de alta.', reply_markup: { remove_keyboard: true } });
    const textos = [], yo = (await (await import('./turnos.js')).equipo()).find((p) => p.cel === cel);
    if (esOp) await pdb.q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular, nombre) VALUES ($1,$2,$3) ON CONFLICT (chat_id) DO UPDATE SET celular=EXCLUDED.celular`, [chat, cel, m.from?.first_name || null]);
    // Giancarlo se liga por el reporte, pero también lleva negocios: le llegan los mensajes de los suyos (26-dic-2026).
    if (esOp || (yo?.cuenta && yo.clave !== 'sebastian')) {
      textos.push('Listo ✅ Aquí te van a llegar los mensajes de tus prospectos por WhatsApp y lo que les contesta Ari.\n\nPara escribirle tú a un prospecto, contesta (deslizando o "Responder") el aviso de ese negocio: tu texto le llega por WhatsApp y Ari deja de contestarle. Para que Ari retome, contesta /ari a un aviso de ese negocio.');
    }
    // Reporte diario de propuestas enviadas (15-dic-2026): Sebastián, Jessica y Giancarlo.
    if (rep) {
      await R.ligar(chat, cel, rep.nombre);
      // Solo se le promete a quien lo recibe (26-dic-2026): hoy, a Sebastián.
      if (R.ACTIVOS().includes(cel)) textos.push(`${esOp ? '' : 'Listo ✅ '}${rep.nombre ? `${rep.nombre}, a` : 'A'}quí te llegará de lunes a viernes a las 7 pm el reporte de las propuestas de página web que se enviaron.`);
      console.log(`[reporte] ligado ${rep.nombre || ''} (…${cel.slice(-4)})`);
    }
    // Los negocios libres (turnos.js).
    const equipo = await (await import('./turnos.js')).textoEquipo(cel).catch(() => null);
    if (equipo) textos.push(`${textos.length ? '' : 'Listo ✅ '}${equipo}`);
    if (!textos.length) textos.push('Listo ✅ Tu número quedó registrado.');
    await tg('sendMessage', { chat_id: chat, text: textos.join('\n\n'), reply_markup: { remove_keyboard: true } });
    if (rep && cel === R.SEBASTIAN) await R.pruebaUnaVez().catch((e) => console.error('[reporte] prueba', e.message));
    return;
  }
  // Solo quien es del equipo, y solo sobre sus negocios (avisos_quien.js).
  const Q = await import('./avisos_quien.js'), yo = await Q.personaDe(chat), ligada = Boolean(yo?.operadora.has(Number(chat))), ref = m.reply_to_message?.message_id;
  if (!ligada && !(yo && ref)) {
    const R = await import('./reporte_diario.js');
    if (await R.chatEnReporte(chat)) return tg('sendMessage', { chat_id: chat, text: 'Aquí te llegan los avisos en cuanto haya. No hace falta que escribas nada.' });
    return tg('sendMessage', { chat_id: chat, text: 'Hola 👋 Para recibir aquí los avisos de Intiviso, comparte tu número con el botón de abajo.',
      reply_markup: { keyboard: [[{ text: 'Compartir mi número', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
  }
  // Operadora ya ligada que todavía no recibe el reporte (por ejemplo, se ligó con otro número): /reporte o /start.
  if (/^\/(reporte|start)\b/i.test(String(m.text || '').trim()) && !(await (await import('./reporte_diario.js')).chatEnReporte(chat))) {
    return tg('sendMessage', { chat_id: chat, text: 'Para recibir aquí el reporte de las propuestas enviadas, comparte tu número con el botón de abajo.',
      reply_markup: { keyboard: [[{ text: 'Compartir mi número', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
  }
  const texto = String(m.text || m.caption || '').trim();
  // Fotos (13-dic-2026: el logo que manda la operadora): se guardan como archivo del chat y le llegan a la asistente.
  const foto = Array.isArray(m.photo) && m.photo.length ? m.photo[m.photo.length - 1].file_id : (/^image\//.test(m.document?.mime_type || '') ? m.document.file_id : null);
  const media = foto ? await guardarFotoTg(foto).then((url) => (url ? [{ url }] : [])).catch((err) => { console.error('[revision] foto telegram', err.message); return []; }) : [];
  // Revisión de propuestas por Telegram (13-dic-2026): contestar un mensaje de revisión, o escribir suelto cuando hay un
  // prospecto abierto y el interruptor está encendido, le habla a la asistente de revisión de ese prospecto.
  const rev = ref ? (await pdb.q(`SELECT negocio_id, numero FROM prospeccion.tg_revision WHERE chat_id=$1 AND message_id=$2`, [chat, ref])).rows[0] : null;
  // Contestar el "¿Qué le cambio a la 6?" lleva el número de la propuesta, para que la asistente no tenga que adivinarla.
  const suyo = rev && await pdb.porId(rev.negocio_id);
  if (rev && !Q.puede(yo, suyo)) return tg('sendMessage', { chat_id: chat, text: Q.AJENO_TG });
  if (rev) return texto || media.length ? turno(chat, suyo, rev.numero && texto ? `En la propuesta ${rev.numero}: ${texto}` : texto, media) : tg('sendMessage', { chat_id: chat, text: 'Por ahora solo leo texto e imágenes.' });
  if (!ref && (media.length || (texto && !texto.startsWith('/'))) && (await revisionTgEncendida())) {
    const abierto = await (await import('./operadora.js')).enRevision(yo.general ? undefined : yo.cuenta || undefined).catch(() => null);
    if (abierto && Q.puede(yo, abierto)) return turno(chat, abierto, texto, media);
  }
  if (!ref) {
    // Un texto suelto (que no contesta un aviso) suele ser un pedido de cambio: queda en el registro de pedidos
    // (12-dic-2026). La respuesta que ella ve no cambia.
    if (texto && !texto.startsWith('/')) await registrarPedidoTelegram({ texto, operadora: m.from?.first_name ? `telegram:${m.from.first_name}` : `telegram:${chat}`, dominio: DOMINIOS()[0] });
    return tg('sendMessage', { chat_id: chat, text: 'Para escribirle a un prospecto, contesta (Responder) el aviso de ese negocio.' });
  }
  const a = (await pdb.q(`SELECT negocio_id FROM prospeccion.tg_avisos WHERE chat_id=$1 AND message_id=$2`, [chat, ref])).rows[0];
  if (!a) return tg('sendMessage', { chat_id: chat, text: 'No encontré de qué negocio es ese aviso.' });
  const n = await pdb.porId(a.negocio_id);
  if (!Q.puede(yo, n)) return tg('sendMessage', { chat_id: chat, text: Q.AJENO_TG });
  if (/^\/ari\b/i.test(texto)) {
    await pdb.actualizar(n.id, { wa_humano: false, wa_humano_motivo: null });
    return tg('sendMessage', { chat_id: chat, text: `Ari vuelve a contestarle a ${n.nombre}.` });
  }
  if (!texto) return tg('sendMessage', { chat_id: chat, text: 'Por ahora solo puedo pasarle texto.' });
  try {
    await enviar(n, texto, { de: 'operadora' });
    await pdb.actualizar(n.id, { wa_humano: true, wa_humano_motivo: 'operadora_telegram' });
    return tg('sendMessage', { chat_id: chat, text: `Enviado a ${n.nombre} ✅ Ari ya no le contesta; para que retome, contesta /ari a un aviso de este negocio.` });
  } catch (err) {
    return tg('sendMessage', { chat_id: chat, text: `No se pudo enviar: ${err.message.slice(0, 200)}${/24|window|session/i.test(err.message) ? ' (pasaron más de 24 horas desde su último mensaje: WhatsApp solo deja escribir con plantilla).' : ''}` });
  }
}

/** Estado del bot sin datos ni token: su usuario, si el webhook apunta aquí y el último error que reporta Telegram. */
export async function infoBot() {
  if (!revisionActivo()) return { activo: false };
  try {
    const [yo, w] = await Promise.all([tg('getMe', {}), tg('getWebhookInfo', {})]);
    return { activo: true, usuario: yo?.username || null, webhook_ok: w?.url === `${config.publicUrl}/telegram/revision/webhook`,
      pendientes: w?.pending_update_count ?? null, ultimo_error: w?.last_error_message ? String(w.last_error_message).slice(0, 150) : null,
      ultimo_error_fecha: w?.last_error_date ? new Date(w.last_error_date * 1000).toISOString() : null };
  } catch (e) { return { activo: true, error: String(e.message).slice(0, 150) }; }
}

export async function iniciarRevision() {
  if (pdb.activo()) await migrar().catch((e) => console.error('[revision] migrar', e.message));
  if (!revisionActivo()) { console.log('[revision] sin TELEGRAM_REVISION_TOKEN: bot apagado'); return; }
  try {
    if (!/^https:\/\//.test(config.publicUrl)) throw new Error('PUBLIC_URL no es https');
    await tg('setWebhook', { url: `${config.publicUrl}/telegram/revision/webhook`, secret_token: SECRETO(), allowed_updates: ['message', 'callback_query'] });
    await tg('setMyDescription', { description: 'Avisos de los prospectos de Intiviso por WhatsApp. Comparte tu número para recibirlos.' }).catch(() => {});
    console.log('[revision] bot listo');
    if (pdb.activo()) await (await import('./avisos_quien.js')).bitacoraAvisos().catch((e) => console.error('[avisos]', e.message));
    await (await import('./recados.js')).mandarRecados().catch((e) => console.error('[recados]', e.message));
    await encenderUnaVez().catch((e) => console.error('[revision] encender telegram', e.message));
    await reenviarFlujoUnaVez().catch((e) => console.error('[revision] reenvío flujo', e.message));
  } catch (err) { console.error('[revision] inicio', err.message); }
}

// ---------- Revisión de propuestas por Telegram (13-dic-2026, pedido de Sebastián) ----------
// Con el interruptor revision_telegram encendido, el prospecto que se le manda a la operadora por correo le llega también
// aquí: datos del negocio, liga a cada propuesta y a su sesión, y botones. Lo que conteste (o escriba suelto mientras
// tenga ese prospecto abierto) lo atiende la misma asistente del chat web: cambios, ocultar o descartar propuestas, generar WhatsApp.

export async function revisionTgEncendida() {
  if (!revisionActivo()) return false;
  try { return await (await import('./automaticos.js')).encendido('revision_telegram'); } catch { return false; }
}

// Carrusel de WhatsApp (13-dic-2026): este botón lo manda directo, sin pasar por la asistente. Solo aparece cuando está listo.
export const BOTON_ENVIAR = 'Enviar por WhatsApp';
const carruselListo = async (n) => Boolean((await import('./carrusel.js').then((C) => C.estadoCarrusel(n)).catch(() => ({}))).listo);

/** callback_data ≤ 64 bytes: "rt:<negocio>:<texto del botón>" recortado por bytes. */
export function datoBoton(negocioId, texto) {
  let d = `rt:${negocioId}:${texto}`;
  while (Buffer.byteLength(d) > 64) d = d.slice(0, -1);
  return d;
}
// Botones de una propuesta (15-dic-2026): "rp:<negocio>:<acción>:<número>" (c cambiar, k calificar, d descartar,
// m mostrar, o lista de ocultas, p panel) y el puntaje "rc:<negocio>:<número>:<puntaje>". No pasan por la asistente.
export const datoPropuesta = (negocioId, accion, i = 0) => `rp:${negocioId}:${accion}:${i}`;

/** Teclado de Telegram. `botones`: lista de textos (un botón por fila) o filas [{texto, accion, i}] del panel. */
export function teclado(negocioId, botones) {
  if (!botones?.length) return undefined;
  const filas = botones.map((f) => (Array.isArray(f) ? f : [{ texto: f, accion: 't' }]).map((b) => ({
    text: b.texto,
    callback_data: b.dato || (b.accion === 't' ? datoBoton(negocioId, b.texto) : datoPropuesta(negocioId, b.accion, b.i)),
  })));
  return { inline_keyboard: filas };
}

/** Panel: una fila por propuesta visible y abajo los botones del negocio entero. */
export async function panel(n) {
  const filas = filasPanel(n);
  if (await carruselListo(n)) filas.splice(filas.length - 2, 0, [{ texto: BOTON_ENVIAR, accion: 't' }]);
  return filas;
}

/** Texto del primer mensaje de revisión (sin formato, para que ningún nombre rompa el mensaje). Una sola liga. */
export function textoRevisionTg(n, { liga, dom = DOMINIOS()[0], rev = null, nota = '' } = {}) {
  const datos = [n.giro || n.tipo, n.resenas ? `${Number(n.resenas).toLocaleString('es-MX')} reseñas${n.rating ? ` · ${n.rating} ★` : ''}` : null].filter(Boolean).join(' · ');
  const auto = rev?.veredicto === 'dudosa' ? '\nLa revisión automática la marcó como dudosa: fíjate sobre todo en el celular.' : '';
  return [
    `${nota ? `${nota}\n\n` : ''}Nuevo prospecto para revisar: ${n.nombre}${datos ? `\n${datos}` : ''}${auto}`,
    textoResumen(n, { dom }),
    `Califica cada una del 1 al 10: el negocio verá primero las ${PAQUETE} mejor calificadas y un botón "${TEXTO_VER_MAS}" para las demás. Cuando estén bien, toca ${BOTON_WHATSAPP}.`,
  ].join('\n\n').slice(0, 3900);
}

/** Quita los botones de los mensajes anteriores de ese negocio en ese chat: solo el último los conserva. */
async function quitarBotonesViejos(chat, negocioId, salvo = null) {
  const viejos = (await pdb.q(`SELECT message_id FROM prospeccion.tg_revision WHERE chat_id=$1 AND negocio_id=$2 AND con_botones AND message_id <> coalesce($3, 0)`, [chat, negocioId, salvo])).rows;
  for (const { message_id } of viejos) await tg('editMessageReplyMarkup', { chat_id: chat, message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
  if (viejos.length) await pdb.q(`UPDATE prospeccion.tg_revision SET con_botones=false WHERE chat_id=$1 AND negocio_id=$2 AND message_id = ANY($3::bigint[])`, [chat, negocioId, viejos.map((v) => v.message_id)]);
}

async function enviarRev(chat, n, texto, botones, { numero = null, contestar = null } = {}) {
  const kb = teclado(n.id, botones);
  const markup = kb || (contestar ? { force_reply: true, input_field_placeholder: contestar.slice(0, 64) } : null);
  const m = await tg('sendMessage', { chat_id: chat, text: String(texto).slice(0, 3900), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : {}) });
  await pdb.q(`INSERT INTO prospeccion.tg_revision (chat_id, message_id, negocio_id, numero, con_botones) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [chat, m.message_id, n.id, numero, Boolean(kb)]);
  if (kb) await quitarBotonesViejos(chat, n.id, m.message_id).catch((err) => console.error('[revision] quitar botones', err.message));
  return m;
}

/** Manda un mensaje de la asistente de revisión (con botones) a quien lleva el negocio, en el chat de revisión:
 *  si lo contestan, va a la asistente, no al prospecto. */
export async function enviarRevisionTexto(n, texto, botones = []) {
  if (!revisionActivo()) return { enviados: 0, motivo: 'bot apagado' };
  await migrar();
  const chats = (await (await import('./avisos_quien.js')).destinosDe(n, { revision: true })).destinos;
  let enviados = 0;
  for (const { chat: chat_id } of chats) {
    try { await enviarRev(chat_id, n, texto, botones); enviados++; } catch (err) { console.error('[revision] telegram texto', err.message); }
  }
  return { enviados, chats: chats.length };
}

/** Manda el prospecto a quien le toca revisarlo (avisos_quien.js). Apagado → no manda nada. `forzar` solo para la prueba del bot. */
export async function enviarRevisionTg(n, { liga = null, rev = null, forzar = false, nota = '' } = {}) {
  if (!forzar && !(await revisionTgEncendida())) return { enviados: 0, motivo: 'apagado' };
  if (!revisionActivo()) return { enviados: 0, motivo: 'bot apagado' };
  await migrar();
  const chats = (await (await import('./avisos_quien.js')).destinosDe(n, { revision: true })).destinos;
  let enviados = 0;
  const botones = await panel(n);
  for (const { chat: chat_id } of chats) {
    try { await enviarRev(chat_id, n, textoRevisionTg(n, { liga, rev, nota }), botones); enviados++; } catch (err) { console.error('[revision] telegram propuesta', err.message); }
  }
  return { enviados };
}

/** Un turno con la asistente de revisión desde Telegram; su respuesta (con botones) vuelve al chat. */
async function guardarFotoTg(fileId) {
  const f = await tg('getFile', { file_id: fileId });
  const ext = (String(f?.file_path || '').match(/\.(png|jpe?g|webp)$/i)?.[1] || 'jpg').toLowerCase();
  const r = await fetch(`${API()}/file/bot${TOKEN()}/${f.file_path}`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`descarga ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 10 * 1024 * 1024) return null;
  const nombre = `tg-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  const dir = path.join(config.dataDir, 'chat');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, nombre), buf);
  return `${config.publicUrl}/chat/archivos/${nombre}`;
}

export async function turnoOperadora(chat, n, texto, media = []) {
  if (!n?.folio) return tg('sendMessage', { chat_id: chat, text: 'No encontré ese prospecto.' });
  const [{ procesarOperadora }, { usuarioDe }, { CORREO_OPERADORA }] = await Promise.all([import('./agente_operadora.js'), import('./construir.js'), import('./operadora.js')]);
  await tg('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  try {
    const r = await procesarOperadora({ usuario_id: usuarioDe(n.folio), texto, cuenta: { email: CORREO_OPERADORA() }, canal: 'telegram', media });
    // Si el paso que sigue es del negocio entero (elegir la liga del WhatsApp, revisar otro), van esos botones; si no, el panel.
    const n2 = await pdb.porId(n.id);
    const botones = r.botones_fijos ? r.botones : n2?.revision_estado === 'en_revision' ? await panel(n2) : r.botones;
    return enviarRev(chat, n2 || n, (r.respuestas || []).join('\n\n') || 'Listo.', botones);
  } catch (err) {
    console.error('[revision] turno telegram', err.message);
    return tg('sendMessage', { chat_id: chat, text: 'No pude hacer eso ahorita. ¿Me lo pides otra vez?' });
  }
}

async function atenderBoton(cq, { turno }) {
  const chat = cq.message?.chat?.id;
  await tg('answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
  const dato = String(cq.data || '');
  if (/^tur:/.test(dato)) return (await import('./turnos.js')).atenderBotonTurno(cq); // los negocios libres
  if (/^anu:/.test(dato)) return (await import('./anuncio_produccion.js')).atenderBotonAnuncio(cq); // los que llegaron por el anuncio
  const x = dato.match(/^rx:(\d+):(ig|ms)$/);
  if (x && chat) return botonRed(cq, Number(x[1]), x[2] === 'ig' ? 'instagram' : 'messenger');
  const m = dato.match(/^rt:(\d+):(.+)$/s);
  const p = dato.match(/^rp:(\d+):([ckdmop]):(\d+)$/);
  const c = dato.match(/^rc:(\d+):(\d+):(\d+)$/);
  if (!chat || !(m || p || c)) return;
  const Q = await import('./avisos_quien.js'), yo = await Q.personaDe(chat);
  if (!yo) return;
  // Quita los botones del mensaje tocado para que no se toque dos veces.
  await tg('editMessageReplyMarkup', { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
  await pdb.q(`UPDATE prospeccion.tg_revision SET con_botones=false WHERE chat_id=$1 AND message_id=$2`, [chat, cq.message.message_id]).catch(() => {});
  const n = await pdb.porId(Number((m || p || c)[1]));
  if (!n) return tg('sendMessage', { chat_id: chat, text: 'No encontré ese prospecto.' });
  if (!Q.puede(yo, n)) return tg('sendMessage', { chat_id: chat, text: Q.AJENO_TG });
  if (c) return botonPuntaje(chat, n, Number(c[2]), Number(c[3]));
  if (p) return botonPropuesta(chat, n, p[2], Number(p[3]), { turno });
  if (m[2] === BOTON_ENVIAR) return enviarBoton(chat, n);
  if (m[2] === BOTON_YA_COMENTE || m[2] === BOTON_SIN_COMENTAR) return botonCalentamiento(chat, n, m[2]);
  return turno(chat, n, m[2]);
}

const nombreDe = (n, i) => `la ${i} (${n.opciones?.[i - 1]?.nombre || `Propuesta ${i}`})`;
const filasDe = (xs, porFila) => xs.reduce((a, x, k) => { if (k % porFila === 0) a.push([]); a[a.length - 1].push(x); return a; }, []);

/** Botones de una propuesta: los resuelve el sistema sin la asistente, con el número fijo de la propuesta. */
export async function botonPropuesta(chat, n, accion, i, { turno = turnoOperadora } = {}) {
  const total = (n.opciones || []).length;
  if (accion === 'p') return enviarRev(chat, n, textoResumen(n), await panel(n));
  if (accion === 'o') {
    const oc = [...ocultas(n)].sort((a, b) => a - b);
    if (!oc.length) return enviarRev(chat, n, `No hay propuestas ocultas.\n\n${textoResumen(n)}`, await panel(n));
    return enviarRev(chat, n, `¿Cuál vuelvo a mostrar al negocio?\n${oc.map((x) => `${x}. ${n.opciones?.[x - 1]?.nombre || ''}`).join('\n')}`,
      [...filasDe(oc.map((x) => ({ texto: `Mostrar la ${x}`, accion: 'm', i: x })), 3), [{ texto: 'Cancelar', accion: 'p', i: 0 }]]);
  }
  if (!(i >= 1 && i <= total)) return enviarRev(chat, n, `No existe la propuesta ${i}.\n\n${textoResumen(n)}`, await panel(n));
  if (accion === 'c') return enviarRev(chat, n, `¿Qué le cambio a ${nombreDe(n, i)}? Escríbelo contestando este mensaje.`, null, { numero: i, contestar: `Cambio para la ${i}` });
  if (accion === 'k') {
    const nums = Array.from({ length: 10 }, (_, k) => ({ texto: String(k + 1), dato: `rc:${n.id}:${i}:${k + 1}` }));
    return enviarRev(chat, n, `¿Qué calificación le das a ${nombreDe(n, i)}? Del 1 al 10.`, [nums.slice(0, 5), nums.slice(5), [{ texto: 'Cancelar', accion: 'p', i: 0 }]]);
  }
  if (accion === 'm') {
    await pdb.actualizar(n.id, { ocultas: [...ocultas(n)].filter((x) => x !== i) });
    const n2 = await pdb.porId(n.id);
    return enviarRev(chat, n2, `Listo: el negocio vuelve a ver ${nombreDe(n2, i)}.\n\n${textoResumen(n2)}`, await panel(n2));
  }
  if (accion === 'd') {
    const nuevas = [...new Set([...ocultas(n), i])].sort((a, b) => a - b);
    // Regla de Sebastián (13-dic-2026): si se descartarían todas, no se ocultan; se sugiere hacer propuestas nuevas.
    if (nuevas.length >= total) {
      return enviarRev(chat, n, `${nombreDe(n, i)[0].toUpperCase()}${nombreDe(n, i).slice(1)} es la última que verá el negocio, así que no la oculto. ¿Hago propuestas nuevas para ${n.nombre}? Tardan unos 15 minutos y reemplazan a las de ahora.`,
        [[{ texto: BOTON_MAS, accion: 't' }], [{ texto: 'Cancelar', accion: 'p', i: 0 }]]);
    }
    await pdb.actualizar(n.id, { ocultas: nuevas });
    const n2 = await pdb.porId(n.id);
    return enviarRev(chat, n2, `Descarté ${nombreDe(n2, i)}: el negocio ya no la verá.\n\n${textoResumen(n2)}`, await panel(n2));
  }
  return turno(chat, n, String(accion));
}

/** Puntaje tocado en los botones 1 a 10. */
export async function botonPuntaje(chat, n, i, puntaje) {
  const { calificar } = await import('./puntajes.js');
  const { CORREO_OPERADORA } = await import('./operadora.js');
  const r = await calificar(n, [{ numero: i, puntaje }], { operadora: CORREO_OPERADORA(), canal: 'telegram' });
  const n2 = await pdb.porId(n.id);
  return enviarRev(chat, n2, `${r.ok ? `Listo: ${nombreDe(n2, i)} quedó con ${puntaje}.` : `No se guardó: ${r.motivo}`}\n\n${textoResumen(n2)}`, await panel(n2));
}

/** Botón "Enviar por WhatsApp": manda el carrusel al negocio y dice cómo salió. */
async function enviarBoton(chat, n) {
  if (!n) return tg('sendMessage', { chat_id: chat, text: 'No encontré ese prospecto.' });
  const [C, { CORREO_OPERADORA }] = await Promise.all([import('./carrusel.js'), import('./operadora.js')]);
  await tg('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  // Calentamiento (16-dic-2026): primero el comentario en su publicación estrella; el WhatsApp sale al día siguiente.
  const est = await C.estadoCarrusel(n).catch((e) => ({ listo: false, motivo: e.message }));
  if (!est.listo) return enviarRev(chat, n, `No se mandó a ${n.nombre}: ${est.motivo}`, await panel(n));
  const pr = await (await import('./calentamiento.js')).preparar(n, { tipo: 'carrusel', correo: CORREO_OPERADORA() }).catch((e) => { console.error('[calentamiento] preparar', n.folio, e.message); return { calentar: false }; });
  if (pr.calentar) return enviarRev(chat, n, pr.texto, pr.ya ? [BOTON_OTRO] : pr.botones);
  const r = await C.enviarCarrusel(n, { correo: CORREO_OPERADORA() }).catch((e) => ({ ok: false, motivo: e.message }));
  return enviarRev(chat, n, r.ok ? `Listo: a ${n.nombre} le llegó por WhatsApp el carrusel con las portadas de sus páginas ${r.enviados.join(', ')}. Ari contesta lo que responda y aquí te aviso.` : `No se mandó a ${n.nombre}: ${r.motivo}`,
    r.ok ? [BOTON_OTRO] : await panel(n));
}

/** "Ya comenté" (programa el WhatsApp para mañana) o "Enviar sin comentar" (sale ya). */
async function botonCalentamiento(chat, n, boton) {
  const K = await import('./calentamiento.js');
  if (boton === BOTON_YA_COMENTE) {
    const r = await K.yaComente(n);
    return enviarRev(chat, n, r.ok ? r.texto : `No se programó: ${r.motivo}`, [BOTON_OTRO]);
  }
  await tg('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  const r = await K.enviarYa(n).catch((e) => ({ ok: false, motivo: e.message }));
  return enviarRev(chat, n, r.ok ? `Listo: le mandé el WhatsApp a ${n.nombre} sin el comentario.${r.enviados ? ` Diseños ${r.enviados.join(', ')}.` : ''}` : `No se mandó a ${n.nombre}: ${r.motivo}`,
    r.ok ? [BOTON_OTRO] : [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR]);
}

/**
 * Encendido de la revisión por Telegram (13-dic-2026, Sebastián: "el envío de Telegram ya mismo y envíale la primera
 * propuesta"). Corre una sola vez: enciende el interruptor y manda el prospecto que la operadora tiene abierto si no se le
 * ha mandado ya por aquí. La marca en prospeccion.config evita que se repita en cada arranque.
 */
export async function encenderUnaVez() {
  if (!pdb.activo()) return;
  await migrar();
  const A = await import('./automaticos.js');
  await A.interruptores({ fresco: true });
  const ya = (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = 'revision_telegram_inicio'`)).rows.length > 0;
  if (ya) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('revision_telegram_inicio', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  await A.cambiar('revision_telegram', true);
  const [O, { usuarioDe }] = await Promise.all([import('./operadora.js'), import('./construir.js')]);
  const n = await O.enRevision();
  if (!n) { console.log('[revision] telegram encendido; sin prospecto abierto'); return; }
  const mandado = (await pdb.q(`SELECT 1 FROM prospeccion.tg_revision WHERE negocio_id = $1 LIMIT 1`, [n.id])).rows.length > 0;
  if (mandado) { console.log('[revision] telegram encendido; ese prospecto ya se había mandado'); return; }
  const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
  const r = await enviarRevisionTg(n, { liga });
  console.log(`[revision] telegram encendido; prospecto abierto ${n.folio} mandado a ${r.enviados} chats`);
}

/**
 * Reenvío a Jessica con el flujo nuevo (13-dic-2026, Sebastián: "Le puedes volver a enviar la propuesta a Yesica con las
 * nuevas modificaciones en el flujo?"). Una sola vez: manda otra vez Café La Habana (wykczb) por Telegram con la
 * explicación del puntaje y los 3 diseños. Nada al negocio. La marca en prospeccion.config evita repetirlo.
 */
export const REENVIO_FLUJO = { clave: 'revision_telegram_reenvio_flujo_13dic', folio: 'wykczb',
  nota: 'Te lo mando otra vez con dos cambios: ahora puedes calificar cada diseño del 1 al 10, y el negocio verá primero los 4 mejor calificados, con un botón para ver más.' };
export async function reenviarFlujoUnaVez() {
  if (!pdb.activo()) return;
  await migrar();
  const ya = (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [REENVIO_FLUJO.clave])).rows.length > 0;
  if (ya) return;
  const n = await pdb.porFolio(REENVIO_FLUJO.folio);
  if (!n) { console.log(`[revision] reenvío flujo: no encontré ${REENVIO_FLUJO.folio}`); return; }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [REENVIO_FLUJO.clave, new Date().toISOString()]);
  const { usuarioDe } = await import('./construir.js');
  const liga = `${String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '')}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
  const r = await enviarRevisionTg(n, { liga, nota: REENVIO_FLUJO.nota });
  console.log(`[revision] reenvío flujo ${n.folio} (${n.nombre}): ${r.enviados} chats${r.motivo ? `, ${r.motivo}` : ''}`);
}

/**
 * Botones del aviso de "sin WhatsApp" (15-dic-2026, para el reporte diario): la operadora confirma que le mandó el mensaje
 * al negocio por Instagram o por Messenger. Queda en prospeccion.envios con su hora y solo se quita el botón tocado.
 */
export const BOTON_RED = { instagram: 'Ya se lo mandé por Instagram', messenger: 'Ya se lo mandé por Messenger' };
export const datoRed = (negocioId, red) => `rx:${negocioId}:${red === 'instagram' ? 'ig' : 'ms'}`;
export function botonesRed(negocioId, redes = {}) {
  const b = [];
  if (redes.instagram) b.push([{ texto: BOTON_RED.instagram, dato: datoRed(negocioId, 'instagram') }]);
  if (redes.messenger || redes.facebook) b.push([{ texto: BOTON_RED.messenger, dato: datoRed(negocioId, 'messenger') }]);
  return b;
}

async function botonRed(cq, negocioId, red) {
  const chat = cq.message.chat.id;
  const Q = await import('./avisos_quien.js'), yo = await Q.personaDe(chat);
  if (!yo) return;
  const n = await pdb.porId(negocioId);
  if (!n) return tg('sendMessage', { chat_id: chat, text: 'No encontré ese negocio.' });
  if (!Q.puede(yo, n)) return tg('sendMessage', { chat_id: chat, text: Q.AJENO_TG });
  const { marcarRed, hora } = await import('./reporte_diario.js');
  const r = await marcarRed(n.id, red, { por: cq.from?.first_name ? `telegram:${cq.from.first_name}` : `telegram:${chat}` });
  const quedan = (cq.message.reply_markup?.inline_keyboard || []).map((fila) => fila.filter((b) => b.callback_data !== cq.data)).filter((fila) => fila.length);
  await tg('editMessageReplyMarkup', { chat_id: chat, message_id: cq.message.message_id, reply_markup: { inline_keyboard: quedan } }).catch(() => {});
  const nombre = red === 'instagram' ? 'Instagram' : 'Messenger';
  return tg('sendMessage', { chat_id: chat, reply_parameters: { message_id: cq.message.message_id, allow_sending_without_reply: true },
    text: r.nuevo ? `Anotado ✅ ${n.nombre}: se lo mandaste por ${nombre} a las ${hora(r.en || new Date())}. Va en el reporte de las 7 pm.` : `Ya estaba anotado: ${n.nombre} por ${nombre}${r.en ? ` a las ${hora(r.en)}` : ''}.` });
}
