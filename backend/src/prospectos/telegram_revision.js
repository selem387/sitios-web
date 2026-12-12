// Bot de Telegram de la operadora: "Revision de Sitios Propuestos" (@revision_websites_bot), 11-dic-2026.
// - La operadora abre el bot y comparte su número; si es uno de PROSPECCION_OPERADORAS_CEL (hoy el de Intiviso,
//   525535753914) queda ligada y recibe aquí cada mensaje de sus prospectos por WhatsApp con lo que contestó Ari.
// - Si contesta (responder) a uno de esos avisos, su texto le llega al prospecto por WhatsApp y Ari deja de contestar
//   esa conversación. Respondiendo /ari a un aviso, Ari la retoma.
// Variable: TELEGRAM_REVISION_TOKEN. Sin ella el bot queda apagado (los avisos solo se registran).
import crypto from 'node:crypto';
import { config } from '../config.js';
import * as pdb from './db.js';
import { registrarPedidoTelegram } from './pedidos.js';
import { DOMINIOS } from './correos.js';

const TOKEN = () => process.env.TELEGRAM_REVISION_TOKEN || '';
const API = () => (process.env.TELEGRAM_API_URL || 'https://api.telegram.org').replace(/\/$/, '');
export const SECRETO = () => (TOKEN() ? crypto.createHmac('sha256', TOKEN()).update('revision').digest('hex') : '');
const CELULARES = () => String(process.env.PROSPECCION_OPERADORAS_CEL || '525535753914').split(',').map((x) => x.replace(/\D/g, '').slice(-10)).filter(Boolean);
export const revisionActivo = () => Boolean(TOKEN());

async function tg(metodo, cuerpo) {
  const r = await fetch(`${API()}/bot${TOKEN()}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`${metodo}: ${r.status} ${j.description || ''}`.trim());
  return j.result;
}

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
  listo = true;
}

/** Aviso a todas las operadoras ligadas. Cada aviso queda ligado al negocio para poder contestarle. */
// 12-dic-2026: cada aviso queda guardado en prospeccion.avisos_operadora (con cuántos chats lo recibieron), para que no se
// pierda si el bot está apagado o la operadora todavía no liga su chat.
export async function avisarOperadora(n, lineas) {
  const texto = lineas.join('\n\n').slice(0, 3900);
  let aviso = null;
  try {
    await migrar();
    aviso = (await pdb.q(`INSERT INTO prospeccion.avisos_operadora (negocio_id, texto) VALUES ($1,$2) RETURNING id`, [n.id, texto])).rows[0]?.id;
  } catch (err) { console.error('[revision] guardar aviso', err.message); }
  if (!revisionActivo()) { console.log('[revision] (bot apagado)', n.folio, lineas.join(' | ').slice(0, 300)); return; }
  const chats = (await pdb.q(`SELECT chat_id FROM prospeccion.operadoras_tg`)).rows;
  if (!chats.length) console.log('[revision] (sin operadora ligada)', n.folio, texto.slice(0, 200));
  let enviados = 0;
  for (const { chat_id } of chats) {
    try {
      const m = await tg('sendMessage', { chat_id, text: texto, disable_web_page_preview: true });
      await pdb.q(`INSERT INTO prospeccion.tg_avisos (chat_id, message_id, negocio_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [chat_id, m.message_id, n.id]);
      enviados++;
    } catch (err) { console.error('[revision] aviso', err.message); }
  }
  if (aviso && enviados) await pdb.q(`UPDATE prospeccion.avisos_operadora SET enviados=$2 WHERE id=$1`, [aviso, enviados]).catch(() => {});
}

/** Update de Telegram. `enviar(negocio, texto)` manda por WhatsApp al prospecto. */
export async function atenderUpdate(u, { enviar }) {
  await migrar();
  const m = u?.message;
  if (!m || m.chat?.type !== 'private') return;
  const chat = m.chat.id;
  const ligada = (await pdb.q(`SELECT 1 FROM prospeccion.operadoras_tg WHERE chat_id=$1`, [chat])).rows.length > 0;
  if (m.contact) {
    const cel = String(m.contact.phone_number || '').replace(/\D/g, '').slice(-10);
    if (m.contact.user_id !== m.from?.id || !CELULARES().includes(cel)) return tg('sendMessage', { chat_id: chat, text: 'Este número no está dado de alta como operadora.', reply_markup: { remove_keyboard: true } });
    await pdb.q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular, nombre) VALUES ($1,$2,$3) ON CONFLICT (chat_id) DO UPDATE SET celular=EXCLUDED.celular`, [chat, cel, m.from?.first_name || null]);
    return tg('sendMessage', { chat_id: chat, text: 'Listo ✅ Aquí te van a llegar los mensajes de tus prospectos por WhatsApp y lo que les contesta Ari.\n\nPara escribirle tú a un prospecto, contesta (deslizando o "Responder") el aviso de ese negocio: tu texto le llega por WhatsApp y Ari deja de contestarle. Para que Ari retome, contesta /ari a un aviso de ese negocio.', reply_markup: { remove_keyboard: true } });
  }
  if (!ligada) {
    return tg('sendMessage', { chat_id: chat, text: 'Hola 👋 Para recibir aquí los mensajes de tus prospectos, comparte tu número con el botón de abajo.',
      reply_markup: { keyboard: [[{ text: 'Compartir mi número', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } });
  }
  const texto = String(m.text || '').trim();
  const ref = m.reply_to_message?.message_id;
  if (!ref) {
    // Un texto suelto (que no contesta un aviso) suele ser un pedido de cambio: queda en el registro de pedidos
    // (12-dic-2026). La respuesta que ella ve no cambia.
    if (texto && !texto.startsWith('/')) await registrarPedidoTelegram({ texto, operadora: m.from?.first_name ? `telegram:${m.from.first_name}` : `telegram:${chat}`, dominio: DOMINIOS()[0] });
    return tg('sendMessage', { chat_id: chat, text: 'Para escribirle a un prospecto, contesta (Responder) el aviso de ese negocio.' });
  }
  const a = (await pdb.q(`SELECT negocio_id FROM prospeccion.tg_avisos WHERE chat_id=$1 AND message_id=$2`, [chat, ref])).rows[0];
  if (!a) return tg('sendMessage', { chat_id: chat, text: 'No encontré de qué negocio es ese aviso.' });
  const n = await pdb.porId(a.negocio_id);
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
    await tg('setWebhook', { url: `${config.publicUrl}/telegram/revision/webhook`, secret_token: SECRETO(), allowed_updates: ['message'] });
    await tg('setMyDescription', { description: 'Avisos de los prospectos de Intiviso por WhatsApp. Comparte tu número para recibirlos.' }).catch(() => {});
    console.log('[revision] bot listo');
  } catch (err) { console.error('[revision] inicio', err.message); }
}
