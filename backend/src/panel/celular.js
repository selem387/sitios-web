// Entrada al panel con celular y código (10-dic-2026, decisión de Sebastián): reemplaza la liga mágica permanente.
// - El dueño escribe su celular en /admin; si es uno de los celulares del sitio, le llega un código de 6 números.
// - El código llega por Telegram (bot @Creador_websites_bot); cuando Ari tenga su número de WhatsApp, también por ahí.
// - Si ese celular todavía no está ligado a un chat de Telegram, el panel le da una liga al bot: la abre, comparte su
//   número con el botón de Telegram y el bot le manda el código.
// Celulares del sitio: el de la sesión (el que compartió en Telegram o validó) y el WhatsApp/teléfono que muestra su página
// (regla del 7-dic-2026: si el sitio muestra un celular se usa ese).
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { otpCode } from '../util.js';

const q = db.q;
let listo = false;
export async function migrarCelular() {
  if (listo) return;
  await q(`CREATE TABLE IF NOT EXISTS celulares_telegram (celular text PRIMARY KEY, chat_id bigint NOT NULL, actualizado timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS celulares_telegram_chat_idx ON celulares_telegram (chat_id);
CREATE TABLE IF NOT EXISTS panel_ingresos (nonce text PRIMARY KEY, sitio_id bigint NOT NULL, celular text NOT NULL, chat_id bigint, creado timestamptz NOT NULL DEFAULT now());
ALTER TABLE panel_ingresos ADD COLUMN IF NOT EXISTS requiere_chat bigint;`);
  listo = true;
}

/** Celular a sus últimos 10 dígitos (México: quita 52 / 521). '' si no parece un celular. */
export function normalCel(x) {
  const d = String(x || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : '';
}

const hash = (sitioId, codigo) => crypto.createHash('sha256').update(`${sitioId}:cel:${codigo}`).digest('hex');
const etiqueta = (cel) => `cel:${cel}`;

/** Celulares con los que se puede entrar al panel de este sitio. */
export async function celularesDueno(sv, e) {
  await migrarCelular();
  const set = new Set();
  const add = (v) => { const n = normalCel(v); if (n) set.add(n); };
  add(e?.metadata?.celular);
  for (const c of [e?.brief?.contacto, sv?.contenido?.contacto]) { add(c?.whatsapp); add(c?.telefono); }
  const chat = /^tg-(-?\d+)$/.exec(String(e?.usuario_id || ''))?.[1];
  if (chat) for (const r of (await q(`SELECT celular FROM celulares_telegram WHERE chat_id=$1`, [chat])).rows) add(r.celular);
  return set;
}

/** Guarda el celular que alguien compartió de sí mismo en Telegram (y lo liga a su sesión de Ari si es de Telegram). */
export async function guardarCelularTelegram(chatId, telefono) {
  await migrarCelular();
  const cel = normalCel(telefono);
  if (!cel) return null;
  await q(`INSERT INTO celulares_telegram (celular, chat_id, actualizado) VALUES ($1,$2,now()) ON CONFLICT (celular) DO UPDATE SET chat_id=EXCLUDED.chat_id, actualizado=now()`, [cel, chatId]);
  await q(`UPDATE entrevistas SET metadata = coalesce(metadata,'{}'::jsonb) || jsonb_build_object('celular', $2::text) WHERE usuario_id=$1 AND coalesce(metadata->>'celular','')=''`, [`tg-${chatId}`, cel]).catch(() => {});
  return cel;
}

async function crearCodigo(sv, cel) {
  const recientes = (await q(`SELECT count(*)::int AS n FROM codigos_panel WHERE sitio_id=$1 AND creado > now() - interval '1 hour'`, [sv.id])).rows[0].n;
  if (recientes >= 6) return { error: 'Ya pediste varios códigos. Espera unos minutos e inténtalo de nuevo.' };
  const codigo = otpCode();
  await q(`INSERT INTO codigos_panel (sitio_id, email, codigo_hash, expira) VALUES ($1,$2,$3, now() + interval '10 minutes')`, [sv.id, etiqueta(cel), hash(sv.id, codigo)]);
  return { codigo };
}

const textoCodigo = (codigo, negocio) => `Tu código para entrar al panel de ${negocio || 'tu página'} es ${codigo}\n\nVence en 10 minutos. No lo compartas con nadie.`;

/**
 * El dueño pide su código. → {ok, via:'telegram'} | {ok:false, enlazar:'https://t.me/…'} | {ok:false, error}
 * deps: { enviarTelegram(chatId, texto), botTelegram() → usuario del bot }
 */
export async function pedirCodigoCelular(sv, e, celular, negocio, deps) {
  await migrarCelular();
  const cel = normalCel(celular);
  if (!cel) return { ok: false, error: 'Escribe tu celular a 10 dígitos.' };
  // Página creada por Telegram: si su celular todavía no está ligado, puede ligarlo desde el mismo chat donde la creó.
  const chatSesion = /^tg-(-?\d+)$/.exec(String(e?.usuario_id || ''))?.[1] || null;
  const registrado = (await celularesDueno(sv, e)).has(cel);
  if (!registrado && !chatSesion) return { ok: false, error: 'Ese celular no está registrado en esta página. Usa el que diste al crear tu página o el WhatsApp de tu negocio.' };
  const chat = registrado ? (await q(`SELECT chat_id FROM celulares_telegram WHERE celular=$1`, [cel])).rows[0]?.chat_id : null;
  if (chat) {
    const r = await crearCodigo(sv, cel);
    if (r.error) return { ok: false, error: r.error };
    try { await deps.enviarTelegram(chat, textoCodigo(r.codigo, negocio)); return { ok: true, via: 'telegram' }; }
    catch (err) { console.error('[panel] código por Telegram', sv.id, err.message); /* el chat ya no sirve (bloqueó al bot): se liga de nuevo */ }
  }
  const bot = deps.botTelegram?.();
  if (!bot) return { ok: false, error: 'No pudimos mandar el código en este momento. Inténtalo en unos minutos.' };
  const nonce = crypto.randomBytes(12).toString('base64url').replace(/[-_]/g, 'x');
  await q(`INSERT INTO panel_ingresos (nonce, sitio_id, celular, requiere_chat) VALUES ($1,$2,$3,$4)`, [nonce, sv.id, cel, registrado ? null : chatSesion]);
  await q(`DELETE FROM panel_ingresos WHERE creado < now() - interval '1 day'`).catch(() => {});
  return { ok: false, enlazar: `https://t.me/${bot}?start=panel_${nonce}` };
}

export async function validarCodigoCelular(sv, celular, codigo) {
  const cel = normalCel(celular);
  const c = String(codigo || '').replace(/\D/g, '');
  if (!cel || c.length !== 6) return false;
  const fila = (await q(`SELECT * FROM codigos_panel WHERE sitio_id=$1 AND email=$2 AND usado IS NULL AND expira > now() ORDER BY id DESC LIMIT 1`, [sv.id, etiqueta(cel)])).rows[0];
  if (!fila || fila.intentos >= 5) return false;
  if (fila.codigo_hash !== hash(sv.id, c)) { await q(`UPDATE codigos_panel SET intentos=intentos+1 WHERE id=$1`, [fila.id]); return false; }
  await q(`UPDATE codigos_panel SET usado=now() WHERE id=$1`, [fila.id]);
  return true;
}

/* ---------------- Lado del bot de Telegram ---------------- */

const BOTON_NUMERO = { keyboard: [[{ text: 'Compartir mi número', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };

/**
 * Mensajes del bot que son de la entrada al panel (no de la plática con Ari). → true si lo atendió.
 * - "/start panel_<nonce>": pide compartir el número.
 * - Contacto propio: se guarda siempre; si hay un ingreso pendiente de ese chat, manda el código.
 * deps: { tg(metodo, cuerpo), negocioDeSitio(sitioId), sitio(sitioId) }
 */
export async function atenderTelegram(m, deps) {
  const chatId = m?.chat?.id;
  if (!chatId) return false;
  const texto = String(m.text || '').trim();
  const st = /^\/start(?:@\w+)?\s+panel_([A-Za-z0-9]{8,40})$/.exec(texto);
  if (st) {
    await migrarCelular();
    const r = await q(`UPDATE panel_ingresos SET chat_id=$2 WHERE nonce=$1 AND creado > now() - interval '30 minutes' RETURNING sitio_id`, [st[1], chatId]);
    if (!r.rows.length) { await deps.tg('sendMessage', { chat_id: chatId, text: 'Esa liga ya venció. Vuelve a tu panel y pide el código otra vez.' }); return true; }
    await deps.tg('sendMessage', { chat_id: chatId, text: 'Para mandarte tu código de entrada al panel, toca el botón "Compartir mi número".', reply_markup: BOTON_NUMERO });
    return true;
  }
  if (!m.contact) return false;
  // Solo cuenta el número propio (no el de un contacto que reenvió).
  if (m.contact.user_id && m.from?.id && m.contact.user_id !== m.from.id) return false;
  const cel = await guardarCelularTelegram(chatId, m.contact.phone_number);
  await migrarCelular();
  const pend = (await q(`SELECT * FROM panel_ingresos WHERE chat_id=$1 AND creado > now() - interval '30 minutes' ORDER BY creado DESC LIMIT 1`, [chatId])).rows[0];
  if (!pend) return false; // no venía del panel: la plática con Ari sigue como siempre
  await q(`DELETE FROM panel_ingresos WHERE nonce=$1`, [pend.nonce]);
  const quitar = { remove_keyboard: true };
  if (cel !== pend.celular) {
    await deps.tg('sendMessage', { chat_id: chatId, text: `Ese número no es el que escribiste en el panel. Vuelve a tu panel y escribe el celular de esta cuenta de Telegram.`, reply_markup: quitar });
    return true;
  }
  if (pend.requiere_chat && String(pend.requiere_chat) !== String(chatId)) {
    await deps.tg('sendMessage', { chat_id: chatId, text: 'Ese celular no está registrado en la página. Entra con la cuenta de Telegram con la que la creaste, o usa el WhatsApp de tu negocio.', reply_markup: quitar });
    return true;
  }
  const sv = await deps.sitio(pend.sitio_id);
  const r = sv ? await crearCodigo(sv, cel) : { error: 'No encontré tu página.' };
  await deps.tg('sendMessage', { chat_id: chatId, text: r.error || textoCodigo(r.codigo, await deps.negocioDeSitio(pend.sitio_id)), reply_markup: quitar });
  return true;
}
