// Ari por Telegram (6-dic-2026). El cliente crea su página platicando con el bot, igual que en el chat web,
// siempre con Ari 2 (el agente). Se enciende con la variable TELEGRAM_ARI_TOKEN en el servicio api; sin ella no hace nada.
// Es un bot aparte del interno de Sebastián (@websites_timewins_bot, generador/plantillas_ref.js: TELEGRAM_BOT_TOKEN y
// /telegram/webhook), que aprueba plantillas; no comparten token, ruta ni secreto.
//   POST /telegram/ari/webhook   updates de Telegram (cabecera X-Telegram-Bot-Api-Secret-Token)
//   GET  /telegram/ari/health    estado del canal (sin datos sensibles)
// Usuario: tg-<chat_id>. Los archivos se bajan de Telegram y se guardan donde los del chat web (/chat/archivos).
// Los mensajes que Ari manda sola (opciones listas, pago, cambios aplicados) salen de entrevista/avisos.js → avisarTelegram.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { crearCanal, chatDe, EXT } from './canal.js';

const TOKEN = process.env.TELEGRAM_ARI_TOKEN || '';
const API = (process.env.TELEGRAM_API_URL || 'https://api.telegram.org').replace(/\/$/, '');
const DIR = path.join(config.dataDir, 'chat');
export const telegramActivo = () => Boolean(TOKEN);
// Secreto del webhook derivado del token: Telegram lo manda en cada update y así nadie más puede escribirle a Ari por esta ruta.
const SECRETO = TOKEN ? crypto.createHmac('sha256', TOKEN).update('webhook').digest('hex') : '';
const estado = { bot: null, webhook: null, ultimo_error: null, recibidos: 0, enviados: 0 };

const sinToken = (t) => String(t || '').replaceAll(TOKEN || '\u0000', '<token>');
function anotar(donde, err) {
  estado.ultimo_error = { donde, error: sinToken(err?.message || err).slice(0, 300), cuando: new Date().toISOString() };
  console.error(`[telegram] ${donde}:`, estado.ultimo_error.error);
}

/** Llamada a la API de Telegram. Reintenta si Telegram pide esperar (429) o si la red falla. */
export async function tg(metodo, cuerpo = {}, { intentos = 3 } = {}) {
  let ultimo;
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(`${API}/bot${TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { if (metodo.startsWith('send') && metodo !== 'sendChatAction') estado.enviados++; return j.result; }
      ultimo = new Error(`${metodo}: ${r.status} ${j.description || ''}`.trim());
      if (r.status === 429) { await new Promise((ok) => setTimeout(ok, Math.min(30, Number(j.parameters?.retry_after) || 2) * 1000)); continue; }
      if (r.status < 500) break; // 400/403 (p. ej. el cliente bloqueó al bot): reintentar no lo arregla
    } catch (err) { ultimo = new Error(`${metodo}: ${sinToken(err.message)}`); }
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
  throw ultimo;
}

/** Baja un archivo de Telegram y lo deja en /chat/archivos. → {url, mime, tipo} */
async function guardar(a) {
  const f = await tg('getFile', { file_id: a.file_id });
  if (!f?.file_path) throw new Error('getFile sin ruta');
  const r = await fetch(`${API}/file/bot${TOKEN}/${f.file_path}`, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`descarga ${r.status}`);
  await fs.mkdir(DIR, { recursive: true });
  const base = crypto.randomBytes(12).toString('base64url').replace(/_/g, '-');
  let mime = a.mime;
  let nombre = `${base}.${EXT[mime]}`;
  await fs.writeFile(path.join(DIR, nombre), Buffer.from(await r.arrayBuffer()));
  // Un .mov (iPhone) no se reproduce en todos los navegadores: se guarda como MP4, igual que en el chat web.
  if (mime === 'video/quicktime') {
    const { aMp4 } = await import('../chat/index.js');
    const crudo = path.join(DIR, nombre);
    try { await aMp4(crudo, path.join(DIR, `${base}.mp4`)); }
    catch (err) { await fs.rm(path.join(DIR, `${base}.mp4`), { force: true }); await fs.rm(crudo, { force: true }); throw err; }
    await fs.rm(crudo, { force: true });
    nombre = `${base}.mp4`; mime = 'video/mp4';
  }
  return { url: `${config.publicUrl}/chat/archivos/${nombre}`, mime, tipo: a.tipo };
}

/** Un turno con Ari 2. `trabajos` (opciones, lectura de redes) siguen en segundo plano y avisan solos al terminar. */
async function procesar(b) {
  const { procesarMensaje2 } = await import('../ari2/agente.js');
  const { depsReales } = await import('../ari2/deps.js');
  const { trabajos, ...r } = await procesarMensaje2(b, await depsReales());
  return r;
}

let canal = null;
async function elCanal() {
  if (canal) return canal;
  const { enSerie } = await import('../entrevista/agente.js');
  canal = crearCanal({ enviar: tg, guardar, procesar, enSerie, registrar: anotar });
  return canal;
}

/** La llama entrevista/avisos.js cuando la conversación es de Telegram. No lanza: un aviso que no sale queda en eventos. */
export async function avisarTelegram(usuarioId, textos, datos = {}) {
  if (!TOKEN || chatDe(usuarioId) === null) return false;
  try { return await (await elCanal()).avisar(usuarioId, textos, datos); }
  catch (err) { anotar('aviso', err); return false; }
}

// Acceso por celular (10-dic-2026): la página de entrar manda a t.me/<bot>?start=acc_<token> (o vin_ desde el perfil).
// El bot pide el número con el botón de Telegram (llega verificado) y cuentas.timewins.ai liga celular, chat y cuenta.
// La plática de este chat (tg-<chat_id>) queda a nombre de esa cuenta.
const BOTON_NUMERO = { reply_markup: { keyboard: [[{ text: '📱 Compartir mi número', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } };
async function accesoCelular(m) {
  if (!m?.chat || m.chat.type !== 'private' || m.from?.is_bot) return false;
  const chat_id = m.chat.id;
  const { interno, ligarTelegram } = await import('../cuentas/index.js');
  // Liga de referido (15-dic-2026): t.me/<bot>?start=ref_<código>. Se anota quién lo recomendó y sigue como un /start normal.
  const ref = /^\/start(?:@\w+)?\s+ref_([a-z0-9]{4,12})$/i.exec(String(m.text || '').trim());
  if (ref) {
    const R = await import('../referidos/index.js');
    await R.anotarLiga(`tg-${chat_id}`, ref[1].toLowerCase()).catch((err) => anotar('referido', err));
    m.text = '/start';
    return false;
  }
  const ini = /^\/start(?:@\w+)?\s+(?:acc|vin)_([A-Za-z0-9_-]{20,60})$/.exec(String(m.text || '').trim());
  if (ini) {
    const r = await interno('/interno/telegram/inicio', { body: { token: ini[1], chat_id } }).catch((err) => { anotar('acceso', err); return { ok: false }; });
    await tg('sendMessage', r.ok
      ? { chat_id, text: r.proposito === 'vincular' ? 'Para agregar tu celular a tu cuenta, toca el botón de abajo 👇 "Compartir mi número".' : 'Para entrar a websites.timewins.ai con tu celular, toca el botón de abajo 👇 "Compartir mi número". Telegram me lo manda verificado; no se comparte con nadie más.', ...BOTON_NUMERO }
      : { chat_id, text: 'Esa liga ya venció. Vuelve a la página y pide una nueva.' });
    return true;
  }
  if (!m.contact) return false;
  if (!m.contact.user_id || m.contact.user_id !== m.from?.id) {
    await tg('sendMessage', { chat_id, text: 'Necesito tu propio número: toca el botón "📱 Compartir mi número".', ...BOTON_NUMERO });
    return true;
  }
  // Su celular verificado por Telegram: sirve para reconocerlo si alguien dice que él lo recomendó.
  import('../referidos/index.js').then((R) => R.anotarTelefono(`tg-${chat_id}`, m.contact.phone_number)).catch((err) => anotar('referido', err));
  const nombre = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || null;
  const r = await interno('/interno/telegram/contacto', { body: { chat_id, telefono: m.contact.phone_number, nombre } }).catch((err) => { anotar('acceso', err); return null; });
  if (!r) { await tg('sendMessage', { chat_id, text: 'Tuve un problema para ligar tu número. Intenta de nuevo en un momento desde la página.', reply_markup: { remove_keyboard: true } }); return true; }
  if (!r.pendiente) return false; // compartió un contacto sin estar entrando: lo atiende Ari como siempre
  if (r.ok && r.usuario_id) await ligarTelegram(chat_id, r.usuario_id);
  await tg('sendMessage', { chat_id, text: r.mensaje, reply_markup: { remove_keyboard: true } });
  return true;
}

const igual = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };

export function registerTelegramRoutes(app) {
  app.post('/telegram/ari/webhook', async (c) => {
    if (!TOKEN) return c.json({ error: 'Telegram no configurado' }, 503);
    if (!igual(c.req.header('x-telegram-bot-api-secret-token'), SECRETO)) return c.json({ error: 'no' }, 401);
    const update = await c.req.json().catch(() => null);
    if (update) {
      estado.recibidos++;
      // Se contesta 200 de inmediato (si no, Telegram repite el mensaje); Ari responde en segundo plano.
      // Antes, el acceso por celular a websites.timewins.ai: /start acc_|vin_<token> y el número compartido.
      accesoCelular(update.message).then(async (atendido) => {
        if (!atendido) (await elCanal()).recibir(update)?.catch?.((err) => anotar('recibir', err));
      }).catch((err) => anotar('recibir', err));
    }
    return c.json({ ok: true });
  });

  app.get('/telegram/ari/health', (c) => c.json({ activo: Boolean(TOKEN), bot: estado.bot, webhook: estado.webhook, recibidos: estado.recibidos, enviados: estado.enviados, ultimo_error: estado.ultimo_error }));
}

/** Al arrancar: le dice a Telegram a dónde mandar los mensajes y deja lista la ficha del bot. No tumba el servidor si falla. */
export async function initTelegram() {
  if (!TOKEN) return;
  try {
    const yo = await tg('getMe');
    estado.bot = yo?.username || null;
    if (!/^https:\/\//.test(config.publicUrl)) { anotar('webhook', new Error('PUBLIC_URL no es https; no se registró el webhook')); return; }
    const url = `${config.publicUrl}/telegram/ari/webhook`;
    await tg('setWebhook', { url, secret_token: SECRETO, allowed_updates: ['message'], max_connections: 20 });
    estado.webhook = url;
    await tg('setMyCommands', { commands: [{ command: 'start', description: 'Crear o continuar tu página web' }, { command: 'reintentar', description: 'Volver a preparar tus opciones si se atoraron' }] }).catch((err) => anotar('comandos', err));
    await tg('setMyDescription', { description: 'Soy tu asistente para la creación de tu sitio web. Cuéntame de tu negocio, mándame tus fotos y te preparo opciones de diseño para que elijas. Toca INICIAR para empezar.' }).catch(() => {});
    await tg('setMyShortDescription', { short_description: 'Crea la página web de tu negocio platicando por aquí.' }).catch(() => {});
    console.log(`[telegram] @${estado.bot} recibiendo en ${url}`);
  } catch (err) { anotar('inicio', err); }
}
