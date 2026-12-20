// El chat de Ari hace de chat del publicador (20-dic-2026). Sebastián: "llevar la conversación a la del publicador y
// interactuar con el publicador como si estuvieras en un chat de él, pero poniendo como interfaz el chat" de
// websites.timewins.ai. Y "prefiero que siempre se les pida permiso": cada publicación llega aquí con sus botones
// (Publicar, Cambiar texto, Rechazar) y el cliente decide.
//
// - Al arrancar sus publicaciones (alPagar) se abre su chat en el publicador (POST /v1/servicio/chat/abrir).
// - Lo que el publicador le manda (textos, fotos, videos, botones) llega firmado a POST /publicador/chat y se guarda
//   como aviso del chat web (con media y botones); el chat lo recoge con /chat/v1/avisos.
// - Lo que el cliente escribe va al publicador si el publicador espera su respuesta o si habla de sus publicaciones;
//   lo demás (su página, dirección, menú) lo sigue atendiendo Ari. Los botones van directo al publicador.
// Solo para conversaciones del chat web (canal web): Telegram y WhatsApp siguen como estaban.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';

const CLAVE = () => process.env.PUBLICADOR_SERVICIO_CLAVE || '';
export const URL_CHAT = () => `${config.publicUrl}/publicador/chat`;

let migrado = false;
export async function migrar({ q = db.q } = {}) {
  if (migrado) return;
  await q(`
    CREATE TABLE IF NOT EXISTS publicador_chats (
      chat_id        bigint PRIMARY KEY,
      entrevista_id  uuid NOT NULL UNIQUE REFERENCES entrevistas(id) ON DELETE CASCADE,
      usuario_id     text NOT NULL,
      cliente_id     text NOT NULL,
      secreto        text NOT NULL,
      creado         timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS publicador_chats_usuario_idx ON publicador_chats (usuario_id);
    CREATE TABLE IF NOT EXISTS publicador_botones (
      id             text PRIMARY KEY,
      chat_id        bigint NOT NULL,
      usuario_id     text NOT NULL,
      mensaje_id     integer NOT NULL,
      texto          text NOT NULL,
      datos          text NOT NULL,
      creado         timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE avisos ADD COLUMN IF NOT EXISTS media jsonb;
    ALTER TABLE avisos ADD COLUMN IF NOT EXISTS botones jsonb;
    ALTER TABLE avisos ADD COLUMN IF NOT EXISTS mensaje_pub integer;`);
  migrado = true;
}

async function publicador(metodo, ruta, cuerpo, { fetchFn = fetch } = {}) {
  if (!CLAVE()) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetchFn(`${config.publicadorUrl}${ruta}`, {
    method: metodo, headers: { 'x-servicio': CLAVE(), ...(cuerpo ? { 'content-type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${ruta} ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

const esWeb = (e) => !e?.canal || e.canal === 'web';

/** Abre (idempotente) el chat del publicador de esta página. → { chat_id } o null si no aplica. */
export async function abrirChat(e, clienteId, { q = db.q, fetchFn = fetch } = {}) {
  if (!e || !clienteId || !esWeb(e) || e.metadata?.prospecto) return null;
  await migrar({ q });
  const ya = (await q('SELECT chat_id FROM publicador_chats WHERE entrevista_id=$1', [e.id])).rows[0];
  if (ya) return { chat_id: String(ya.chat_id), nuevo: false };
  const nombre = e.brief?.contacto?.nombre || e.brief?.negocio?.nombre || null;
  const r = await publicador('POST', '/v1/servicio/chat/abrir', { cliente_id: String(clienteId), externo_id: `websites:${e.id}`, url: URL_CHAT(), nombre }, { fetchFn });
  await q(`INSERT INTO publicador_chats (chat_id, entrevista_id, usuario_id, cliente_id, secreto) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (entrevista_id) DO UPDATE SET chat_id=EXCLUDED.chat_id, secreto=EXCLUDED.secreto, cliente_id=EXCLUDED.cliente_id`,
  [r.chat_id, e.id, e.usuario_id, String(clienteId), r.secreto]);
  await db.evento(e.id, 'publicador_chat_abierto', { chat_id: String(r.chat_id) }).catch(() => {});
  return { chat_id: String(r.chat_id), nuevo: true };
}

/** Páginas que ya tienen cliente en el publicador pero todavía no su chat (las de antes de este cambio). */
export async function abrirPendientes({ q = db.q, fetchFn = fetch } = {}) {
  await migrar({ q });
  const filas = (await q(`SELECT v.entrevista_id, v.publicador_cliente_id FROM publicacion_vigencia v
                            LEFT JOIN publicador_chats c ON c.entrevista_id = v.entrevista_id
                           WHERE v.publicador_cliente_id IS NOT NULL AND v.redes_desde IS NOT NULL AND c.chat_id IS NULL LIMIT 20`)).rows;
  let n = 0;
  for (const f of filas) {
    const e = await db.obtener(f.entrevista_id).catch(() => null);
    if (!esWeb(e)) continue;
    try { if ((await abrirChat(e, f.publicador_cliente_id, { q, fetchFn }))?.nuevo) n++; } catch (err) { console.error('[publicador-chat] abrir', f.entrevista_id, err.message); }
  }
  return n;
}

// ---------- Lo que manda el publicador ----------

const igual = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Botones del publicador → botones del chat: los de acción quedan con un id propio (el cliente nunca ve sus datos). */
async function botonesChat(chat, mensajeId, filas, { q }) {
  const lista = [];
  for (const f of filas || []) for (const b of f || []) {
    if (!b?.texto) continue;
    if (b.url && /^https:\/\//.test(b.url)) { lista.push({ texto: String(b.texto).slice(0, 80), url: String(b.url) }); continue; }
    if (!b.datos) { lista.push({ texto: String(b.texto).slice(0, 80) }); continue; }
    const id = crypto.randomBytes(12).toString('hex');
    await q('INSERT INTO publicador_botones (id, chat_id, usuario_id, mensaje_id, texto, datos) VALUES ($1,$2,$3,$4,$5,$6)', [id, chat.chat_id, chat.usuario_id, mensajeId, String(b.texto).slice(0, 80), String(b.datos)]);
    lista.push({ texto: String(b.texto).slice(0, 80), id });
  }
  return lista;
}

/** POST /publicador/chat: verifica la firma y guarda el evento como aviso del chat. → { status, cuerpo } */
export async function recibir(crudo, firma, { q = db.q } = {}) {
  await migrar({ q });
  let d;
  try { d = JSON.parse(crudo); } catch { return { status: 400, cuerpo: { error: 'JSON inválido' } }; }
  const chat = (await q('SELECT * FROM publicador_chats WHERE chat_id=$1', [String(d?.chat_id || '0').replace(/[^\d-]/g, '') || '0'])).rows[0];
  if (!chat) return { status: 404, cuerpo: { error: 'no existe ese chat' } };
  const esperada = crypto.createHmac('sha256', chat.secreto).update(crudo).digest('hex');
  if (!igual(String(firma || ''), esperada)) return { status: 401, cuerpo: { error: 'firma no válida' } };
  const ev = d.evento || {};
  const aviso = (texto, extra = {}) => q(`INSERT INTO avisos (entrevista_id, usuario_id, texto, evento, media, botones, mensaje_pub) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [chat.entrevista_id, chat.usuario_id, texto || '', extra.evento || 'publicador', extra.media ? JSON.stringify(extra.media) : null, extra.botones ? JSON.stringify(extra.botones) : null, extra.mensaje_pub ?? null]);
  if (ev.tipo === 'texto') {
    const botones = await botonesChat(chat, Number(ev.mensaje_id) || 0, ev.botones, { q });
    await db.insertarMensaje(chat.entrevista_id, { rol: 'agente', contenido: String(ev.texto || '') });
    await aviso(String(ev.texto || ''), { botones: botones.length ? botones : null, mensaje_pub: Number(ev.mensaje_id) || null });
  } else if (ev.tipo === 'imagen' || ev.tipo === 'video') {
    if (!/^https:\/\//.test(String(ev.url || ''))) return { status: 400, cuerpo: { error: 'url no válida' } };
    await db.insertarMensaje(chat.entrevista_id, { rol: 'agente', tipo: 'imagen', contenido: `[${ev.texto || ev.tipo}] ${ev.url}` });
    await aviso(String(ev.texto || ''), { media: [{ tipo: ev.tipo, url: String(ev.url) }], mensaje_pub: Number(ev.mensaje_id) || null });
  } else if (ev.tipo === 'botones') {
    const botones = await botonesChat(chat, Number(ev.mensaje_id) || 0, ev.botones, { q });
    await aviso('', { evento: 'publicador_botones', botones, mensaje_pub: Number(ev.mensaje_id) || 0 });
  } else if (ev.tipo === 'aviso') {
    await aviso(String(ev.texto || ''), { evento: 'publicador_aviso' });
  } else return { status: 400, cuerpo: { error: 'evento desconocido' } };
  return { status: 200, cuerpo: { ok: true } };
}

// ---------- Lo que escribe el cliente ----------

const SISTEMA_RUTA = `En el chat de websites.timewins.ai el cliente habla con Ari, que le hizo su página web, y con el publicador, que prepara y publica sus redes sociales. Decide a quién va su ÚLTIMO mensaje:
- "publicador": habla de sus publicaciones en redes sociales: las propuestas que le llegaron, aprobarlas, rechazarlas o cambiar su texto, qué publicar, cuándo empiezan o cuántas salen, fotos o videos para publicar, colores de sus videos, conectar Facebook, Instagram o TikTok, o contesta algo que el publicador le acaba de preguntar.
- "ari": habla de su página web (cambios, textos, fotos de la página, menú, precios de la página, diseño), su dirección o dominio, pagos de la página, o cualquier otra cosa.
Si no está claro, "ari".`;
const ESQUEMA_RUTA = { type: 'object', properties: { destino: { type: 'string', enum: ['publicador', 'ari'] } }, required: ['destino'] };

async function clasificarIA(texto, historial) {
  const { pedirJSON, MODELO_MEMORIA } = await import('../entrevista/claude.js');
  const r = await pedirJSON({ model: MODELO_MEMORIA, max_tokens: 100, system: SISTEMA_RUTA, schema: ESQUEMA_RUTA, contenido: `ÚLTIMOS MENSAJES:\n${historial || '(ninguno)'}\n\nÚLTIMO MENSAJE DEL CLIENTE: ${texto}` });
  return r.data?.destino === 'publicador' ? 'publicador' : 'ari';
}

async function chatDe(usuarioId, { q }) {
  return (await q(`SELECT c.* FROM publicador_chats c JOIN entrevistas e ON e.id = c.entrevista_id
                    WHERE c.usuario_id=$1 AND e.estado='completada' ORDER BY c.creado DESC LIMIT 1`, [String(usuarioId)])).rows[0] || null;
}

/**
 * Antes de pasarle el mensaje a Ari: si es un botón del publicador o un mensaje para el publicador, se lo manda y
 * regresa la respuesta para el chat (la respuesta del publicador llega después como aviso). Si no, null (sigue Ari).
 */
export async function atenderChat({ usuario_id, texto = '', media = [], boton = null }, { q = db.q, fetchFn = fetch, clasificar = clasificarIA } = {}) {
  await migrar({ q });
  const chat = await chatDe(usuario_id, { q });
  if (!chat) return null;
  const listo = { respuestas: [], publicador: true };
  if (boton) {
    const b = (await q('SELECT * FROM publicador_botones WHERE id=$1 AND usuario_id=$2', [String(boton), String(usuario_id)])).rows[0];
    if (!b) return { respuestas: ['Ese botón ya no está disponible. Si quieres, dime qué necesitas y te ayudo.'] };
    await db.insertarMensaje(chat.entrevista_id, { rol: 'cliente', contenido: b.texto });
    await publicador('POST', '/v1/servicio/chat/boton', { chat_id: String(b.chat_id), datos: b.datos, mensaje_id: b.mensaje_id }, { fetchFn });
    return listo;
  }
  const fotos = (media || []).filter((m) => m?.tipo === 'imagen' || m?.tipo === 'video');
  const t = String(texto || '').trim();
  if (!t && !fotos.length) return null;
  let destino = 'ari';
  const est = await publicador('GET', `/v1/servicio/chat/estado?chat_id=${encodeURIComponent(chat.chat_id)}`, null, { fetchFn }).catch(() => ({}));
  if (est.espera) destino = 'publicador';
  else if (t) {
    const previos = await db.ultimosMensajes(chat.entrevista_id, 6).catch(() => []);
    const hist = previos.map((m) => `${m.rol === 'cliente' ? 'Cliente' : 'Ari o publicador'}: ${(m.transcripcion || m.contenido || '').slice(0, 300)}`).join('\n');
    destino = await clasificar(t, hist).catch((err) => { console.error('[publicador-chat] clasificar', err.message); return 'ari'; });
  }
  if (destino !== 'publicador') return null;
  if (t) await db.insertarMensaje(chat.entrevista_id, { rol: 'cliente', contenido: t });
  for (const m of fotos) await db.insertarMensaje(chat.entrevista_id, { rol: 'cliente', tipo: 'imagen', contenido: `[${m.tipo}] ${m.url}` });
  await publicador('POST', '/v1/servicio/chat/mensaje', { chat_id: String(chat.chat_id), texto: t, media: fotos.map((m) => ({ url: m.url, tipo: m.tipo })) }, { fetchFn });
  return listo;
}

/**
 * Historial del chat abierto en otro navegador o después: a cada mensaje del publicador que llevaba botones se le ponen
 * otra vez, en su estado más reciente (si ya se aprobó, la marca "✅ Aprobada" en vez de los botones). Cambia `items`.
 */
export async function botonesEnHistorial(usuarioId, items, { q = db.q } = {}) {
  await migrar({ q });
  const avs = (await q(`SELECT texto, evento, botones, mensaje_pub FROM avisos WHERE usuario_id=$1 AND mensaje_pub IS NOT NULL
                          AND evento IN ('publicador','publicador_botones') ORDER BY id`, [String(usuarioId)])).rows;
  if (!avs.length) return items;
  const estado = new Map();
  for (const a of avs) if (a.evento === 'publicador_botones') estado.set(a.mensaje_pub, a.botones || []);
  const conBotones = avs.filter((a) => a.evento === 'publicador' && a.botones);
  let k = 0;
  for (const it of items) {
    if (k >= conBotones.length || it.de !== 'ari' || !it.texto) continue;
    const a = conBotones.slice(k).findIndex((x) => x.texto === it.texto);
    if (a < 0) continue;
    const av = conBotones[k + a];
    k += a + 1;
    it.mpub = av.mensaje_pub;
    const b = estado.has(av.mensaje_pub) ? estado.get(av.mensaje_pub) : av.botones;
    if (b?.length) it.botones = b;
  }
  return items;
}

export function rutasChatPublicador(app) {
  app.post('/publicador/chat', async (c) => {
    const crudo = await c.req.text();
    const r = await recibir(crudo, c.req.header('x-publicador-firma')).catch((err) => { console.error('[publicador-chat] recibir', err.message); return { status: 500, cuerpo: { error: 'error' } }; });
    return c.json(r.cuerpo, r.status);
  });
}
