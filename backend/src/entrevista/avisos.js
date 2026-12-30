// Mensajes que Ari manda sin que el cliente escriba (pago recibido, dominio registrado, página conectada).
// Se guardan como mensaje del agente + fila en `avisos` (el chat web los recoge con /chat/v1/avisos)
// si la conversación es de Telegram salen directo a su chat y, si la entrevista tiene callback_url (WhatsApp),
// se envían como evento "aviso".
import * as db from './db.js';
import { sendMail } from '../mail.js';
import { repararTexto } from '../texto.js';

/** El equipo puso su dominio y él todavía no contrata en el chat: ni avisos del dominio ni la liga del panel. */
export const dominioEnSilencio = (e) => !!e?.metadata?.dominio_sin_avisos && e?.brief?.pago_pagina?.estado !== 'pagado';

export async function avisar(entrevistaId, textos, { evento = 'aviso', datos = {}, guardar = true, forzar = false } = {}) {
  const e = await db.obtener(entrevistaId);
  if (!e) return;
  // El equipo puso el dominio por fuera de la conversación (30-dic-2026, Tacuara): esos avisos no le llegan al cliente
  // hasta que cierre su contratación en el chat; ahí ya espera la liga de su panel.
  if (!forzar && dominioEnSilencio(e) && (evento === 'acceso_entregado' || evento.startsWith('dominio_'))) { await db.evento(e.id, 'aviso_callado', { evento }).catch(() => {}); return; }
  const lista = (Array.isArray(textos) ? textos : [textos]).filter(Boolean).map(repararTexto);
  for (const t of lista) {
    // guardar:false → el mensaje ya está en el historial (p. ej. respuesta de procesarMensaje); solo se entrega.
    if (guardar) await db.insertarMensaje(e.id, { rol: 'agente', contenido: t, bloque: e.bloque_actual });
    await db.q('INSERT INTO avisos (entrevista_id, usuario_id, texto, evento) VALUES ($1,$2,$3,$4)', [e.id, e.usuario_id, t, evento]);
  }
  await db.evento(e.id, evento, { ...datos, mensajes: lista.length });
  // Conversación por Telegram (telegram/index.js): el aviso sale directo al chat del cliente.
  if (e.canal === 'telegram') {
    const { avisarTelegram } = await import('../telegram/index.js');
    if (await avisarTelegram(e.usuario_id, lista, datos)) await db.q('UPDATE avisos SET entregado=now() WHERE entrevista_id=$1 AND entregado IS NULL', [e.id]).catch(() => {});
    else await db.evento(e.id, 'telegram_fallo', { evento }).catch(() => {});
  }
  // Prospecto que ya pagó (17-dic-2026): su sesión no tiene chat propio; el aviso sale por WhatsApp o a la operadora.
  if (e.metadata?.prospecto) await (await import('../prospectos/publicacion_pagada.js')).alAvisar(e, lista, { evento }).catch((err) => console.error('aviso prospecto', err.message));
  if (!e.callback_url) return;
  const payload = { evento: 'aviso', tipo: evento, sesion_id: e.id, usuario_id: e.usuario_id, canal: e.canal, mensajes: lista, datos, metadata: e.metadata };
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(e.callback_url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
      if (r.ok) return;
    } catch { /* reintenta */ }
    await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
  }
  await db.evento(e.id, 'callback_fallo', { evento });
}

/** Avisos aún no entregados al chat web de un usuario; los marca como entregados. */
export async function pendientesChat(usuarioId) {
  const r = await db.q(`UPDATE avisos SET entregado=now() WHERE id IN (
      SELECT id FROM avisos WHERE usuario_id=$1 AND entregado IS NULL ORDER BY id LIMIT 20)
    RETURNING id, texto, evento, creado, media, botones, mensaje_pub`, [usuarioId]);
  return r.rows.sort((a, b) => a.id - b.id).map((x) => ({ ...x, texto: repararTexto(x.texto) }));
}

/** Id del último aviso de un usuario (0 si no hay). */
export async function ultimoAviso(usuarioId) {
  const r = await db.q('SELECT COALESCE(MAX(id), 0)::int AS id FROM avisos WHERE usuario_id=$1', [usuarioId]);
  return r.rows[0].id;
}

/** Avisos posteriores a `desde` (y hasta `hasta`). Cada navegador lleva su propio cursor: con la conversación abierta en
 * dos navegadores (12-nov-2026: Sebastián y Blanca), el primero que preguntaba se quedaba los avisos y al otro no le
 * llegaban hasta recargar. */
export async function desdeChat(usuarioId, desde, hasta, { q = db.q } = {}) {
  // Cursor igual o mayor al último aviso (16-dic-2026): el chat manda ?desde=999999999999 para abrir "en silencio";
  // ese número no cabe en un integer y la consulta tronaba, el navegador se quedaba sin cursor y volvía a mostrar
  // avisos viejos (la lista vieja de 7 ligas de Impala). Ahora: nada nuevo y lo anterior queda como visto.
  if (!(Number(desde) < Number(hasta))) {
    await q('UPDATE avisos SET entregado=now() WHERE usuario_id=$1 AND id <= $2 AND entregado IS NULL', [usuarioId, hasta]).catch(() => {});
    return [];
  }
  const r = await q('SELECT id, texto, evento, media, botones, mensaje_pub FROM avisos WHERE usuario_id=$1 AND id > $2 AND id <= $3 ORDER BY id LIMIT 50', [usuarioId, desde, hasta]);
  if (r.rows.length) await q('UPDATE avisos SET entregado=now() WHERE usuario_id=$1 AND id <= $2 AND entregado IS NULL', [usuarioId, r.rows.at(-1).id]).catch(() => {});
  return r.rows.map((x) => ({ ...x, texto: repararTexto(x.texto) }));
}

/** Arregla mensajes y avisos guardados con doble codificación (idempotente; corre al arrancar). */
export async function repararGuardados() {
  let n = 0;
  for (const [tabla, col] of [['mensajes', 'contenido'], ['mensajes', 'transcripcion'], ['avisos', 'texto']]) {
    const r = await db.q(`SELECT id, ${col} AS t FROM ${tabla} WHERE ${col} ~ '[ÃÂ]|ð'`).catch(() => ({ rows: [] }));
    for (const x of r.rows) {
      const t = repararTexto(x.t);
      if (t !== x.t) { await db.q(`UPDATE ${tabla} SET ${col}=$1 WHERE id=$2`, [t, x.id]); n++; }
    }
  }
  if (n) console.log(`[texto] ${n} mensajes con acentos rotos reparados`);
}

/** Aviso interno para el equipo (traspasos, compras que requieren revisión). */
export async function avisarEquipo(asunto, texto, entrevistaId = null) {
  // Conversación de prueba (panel/prueba_conversacion.js): queda en el registro y no le llega a nadie.
  if (entrevistaId && (await db.obtener(entrevistaId).catch(() => null))?.metadata?.prueba) { console.log(`[prueba chat] aviso al equipo (no se mandó): ${asunto}`); return; }
  if (entrevistaId) await db.evento(entrevistaId, 'aviso_equipo', { asunto, texto: texto.slice(0, 1000) }).catch(() => {});
  if (entrevistaId) await import('../prospectos/publicacion_pagada.js').then((m) => m.alAvisarEquipo(entrevistaId, asunto, texto)).catch((err) => console.error('aviso operadora', err.message));
  const para = process.env.AVISOS_EQUIPO_EMAIL;
  if (!para) { console.warn(`[aviso equipo] ${asunto}: ${texto}`); return; }
  await sendMail(null, { to: para, subject: `[Sitios web] ${asunto}`, text: texto, from_name: 'Ari · sitios-web' }).catch((err) => console.error('aviso equipo', err.message));
}
