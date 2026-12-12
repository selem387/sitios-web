// Revisión de prospectos por una operadora (11-dic-2026, decisiones de Sebastián; doc claude/revision-operadora-intiviso-2026-12-11.md).
// Sin cola de correos: la operadora (hoy Jessica, de Intiviso: intiviso.lab@gmail.com) recibe UN correo con UN prospecto
// (todos sus datos + liga a su sesión de chat, asignada a su cuenta de operadora). En el chat le pide a su asistente
// cambios al HTML de cualquier propuesta, oculta las que no le gusten, genera el WhatsApp para el prospecto (último
// mensaje de la sesión) y pide "Revisar otro prospecto" o descarta el negocio; ahí sale el correo del siguiente.
// Cada prospecto se regenera con las plantillas vigentes; la del siguiente arranca al mandar el correo del anterior.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { construir, usuarioDe } from './construir.js';
import { DOMINIOS, ETIQUETA, ghl, ghlTags } from './correos.js';
import { migrarCuentas } from '../cuentas/index.js';

export const MOTOR_OPERADORA = 'operadora';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CORREO_OPERADORA = () => String(process.env.PROSPECCION_OPERADORA_CORREO || 'intiviso.lab@gmail.com').trim().toLowerCase();
const CHAT_URL = () => String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '');
/** Nombre con el que firma cada operadora el WhatsApp ({{operadora}} de la plantilla). */
export function nombreOperadora(correo) {
  let mapa = { 'intiviso.lab@gmail.com': 'Jessica' };
  try { mapa = { ...mapa, ...JSON.parse(process.env.PROSPECCION_OPERADORAS || '{}') }; } catch {}
  return mapa[String(correo || '').toLowerCase()] || 'el equipo';
}
export const ligaPropuestas = (n) => `https://${DOMINIOS()[0]}/p/${n.folio}`;
/** Celular a 52 + 10 dígitos (México). null si no hay. */
export function celularDe(n) {
  const d = String(n.celular || n.telefono || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
  return d.length === 10 ? `52${d}` : null;
}

/** Texto aprobado de la plantilla de Meta (11-dic-2026). */
export function textoWhatsApp(n, operadora) {
  return `Hola, equipo de *${n.nombre}* 👋\nSoy ${operadora}, de Intiviso. Armamos algunas propuestas de página web para su negocio con sus fotos de Google y sus redes, y nos encantaría saber su opinión:\n${ligaPropuestas(n)}\n¿Qué les parecen? ¿Hay alguna que les guste?`;
}

let listo = false;
export async function migrarOperadora() {
  if (listo) return;
  await pdb.migrar();
  for (const col of ['revision_estado text', 'revision_correo timestamptz', 'regenerado_en timestamptz', 'ocultas jsonb', 'descarte_motivo text', 'wa_texto text', 'operadora text']) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  listo = true;
}

/** Prospectos que faltan por revisar, de más a menos reseñas. */
async function candidatos(limite = 2) {
  return (await pdb.q(`SELECT n.* FROM prospeccion.negocios n
    WHERE NOT n.baja AND n.revision_correo IS NULL AND coalesce(n.revision_estado, '') NOT IN ('descartado', 'fallo')
      AND coalesce(nullif(n.celular, ''), nullif(n.telefono, '')) IS NOT NULL AND n.place_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp')
      AND NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige', 'elige_cambios', 'whatsapp', 'baja'))
    ORDER BY (n.regenerado_en IS NOT NULL) DESC, n.resenas DESC NULLS LAST LIMIT $1`, [limite])).rows.filter((n) => celularDe(n));
}

/** Primer mensaje de la sesión de revisión: las propuestas con sus ligas y qué puede hacer la operadora. */
export function mensajeRevision(n, opciones, dom) {
  return `Propuestas para *${n.nombre}* (folio ${n.folio}), hechas con sus fotos de Google Maps y sus redes:\n\n${opciones.map((o, i) => `*Propuesta ${i + 1}* · ${o.nombre}\nhttps://${dom}/p/${n.folio}/${i + 1}`).join('\n\n')}\n\nPídeme cualquier cambio en cualquiera de ellas (textos, colores, fotos, acomodo) o que oculte las que no te gusten; el prospecto solo verá las que queden. Cuando todo esté bien, dime *generar WhatsApp*. Si este negocio no vale la pena, dime *descartar* y el motivo.`;
}

const corriendo = new Map(); // id → promesa de regeneración en este proceso
/** Regenera las propuestas de un prospecto con las plantillas vigentes (una sola vez a la vez por prospecto). */
export function regenerar(id) {
  if (corriendo.has(id)) return corriendo.get(id);
  const p = (async () => {
    await migrarOperadora();
    await pdb.actualizar(id, { ocultas: null });
    const n = await construir(id, { mensaje: mensajeRevision });
    await pdb.actualizar(id, { regenerado_en: new Date() });
    return pdb.porId(id) || n;
  })().finally(() => corriendo.delete(id));
  corriendo.set(id, p);
  return p;
}

/** Arranca en segundo plano la regeneración del siguiente de la cola (para que su correo salga sin espera). */
export async function adelantarSiguiente() {
  const [sig] = await candidatos(1).catch(() => []);
  if (sig && !sig.regenerado_en) regenerar(sig.id).catch(async (err) => {
    console.error('[operadora] regenerar adelantado', sig.folio, err.message);
    await pdb.actualizar(sig.id, { revision_estado: 'fallo', error: String(err.message || err).slice(0, 500) }).catch(() => {});
  });
  return sig?.folio || null;
}

export function correoRevision(n, { operadora, liga }) {
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
  const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
  const fila = (k, v) => (v ? `<tr><td style="padding:7px 12px 7px 0;color:#666;vertical-align:top;width:34%">${esc(k)}</td><td style="padding:7px 0">${v}</td></tr>` : '');
  const a = (u, t) => (u ? `<a href="${esc(u)}" style="color:#1a56db">${esc(t || u)}</a>` : '');
  const tel = n.telefono ? `<a href="tel:${esc(String(n.telefono).replace(/\s/g, ''))}" style="color:#1a56db">${esc(n.telefono)}</a>` : '';
  const ops = (n.opciones || []).length;
  const asunto = `Revisar propuestas: ${n.nombre}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:600px">
<p>Hola, ${esc(operadora)}:</p>
<p>Ya están listas las <b>${ops} propuestas</b> de página web para <b>${esc(n.nombre)}</b>. Revísalas en el chat: ahí puedes pedir cambios u ocultar las que no te gusten, y al final generar el WhatsApp para el negocio.</p>
<p style="margin:22px 0"><a href="${esc(liga)}" style="background:#1F5E4B;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Abrir la sesión de ${esc(n.nombre)}</a></p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #eee">
${fila('Negocio', `<b>${esc(n.nombre)}</b>`)}${fila('Giro', esc(n.giro || n.tipo))}${fila('Tipo en Google', esc(n.tipo))}
${fila('Reseñas en Google', n.resenas ? `${Number(n.resenas).toLocaleString('es-MX')}${n.rating ? ` · ${n.rating} ★` : ''}` : '')}
${fila('Celular', esc(n.celular))}${fila('Teléfono', tel)}${fila('Correo', esc(n.correo))}${fila('Dirección', esc(n.direccion))}
${fila('Google Maps', a(n.maps_url, 'Abrir ficha'))}${fila('Página que tiene', a(n.web))}
${fila('Instagram', ig?.usuario ? `${a(`https://www.instagram.com/${ig.usuario}/`, '@' + ig.usuario)}${ig.seguidores ? ` · ${Number(ig.seguidores).toLocaleString('es-MX')} seguidores` : ''}` : '')}
${fila('Facebook', fb?.url ? `${a(fb.url, fb.nombre || 'Página')}${fb.seguidores ? ` · ${Number(fb.seguidores).toLocaleString('es-MX')} seguidores` : ''}` : '')}
${fila('Bio', esc(ig?.bio || fb?.intro || ''))}${fila('Folio', esc(n.folio))}
</table>
<p style="color:#888;font-size:13px;margin-top:22px">Entra con tu correo ${esc(CORREO_OPERADORA())}. El siguiente prospecto te llega cuando termines este o lo descartes.</p></div>`;
  return { asunto, html };
}

/** Correo por el workflow de GHL de timewins.site (nunca timewins.ai). */
async function mandarCorreo(destino, asunto, html) {
  const d = DOMINIOS()[0];
  if (!process.env.GHL_PIT_PROSPECTOS || !process.env.GHL_LOCATION_ID_PROSPECTOS) throw new Error('faltan GHL_PIT_PROSPECTOS / GHL_LOCATION_ID_PROSPECTOS');
  const c = await ghl('/contacts/upsert', { locationId: process.env.GHL_LOCATION_ID_PROSPECTOS, email: destino, name: 'Revisión prospectos', tags: ['equipo-revision'],
    customFields: [{ key: 'asunto_prospeccion', field_value: asunto }, { key: 'cuerpo_prospeccion', field_value: html }] });
  const contactId = c.contact?.id || c.id;
  await ghlTags(contactId, 'DELETE', [ETIQUETA[d]]).catch(() => {});
  await ghlTags(contactId, 'POST', [ETIQUETA[d]]);
  return contactId;
}

/** El prospecto que la operadora tiene abierto (a lo más uno). */
export async function enRevision(correo = CORREO_OPERADORA()) {
  await migrarOperadora();
  return (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE operadora = $1 AND revision_estado = 'en_revision' ORDER BY revision_correo DESC LIMIT 1`, [correo])).rows[0] || null;
}

let mandando = null;
/**
 * Manda a la operadora el correo del siguiente prospecto (regenerándolo si no se adelantó) y deja corriendo la
 * regeneración del que sigue. Si ya tiene uno abierto, no manda otro (no se encolan correos).
 * → { ok, folio, nombre, liga } | { ok:false, motivo }
 */
export function mandarSiguiente(opts = {}) {
  if (mandando) return mandando;
  mandando = mandarSiguienteUna(opts).finally(() => { mandando = null; });
  return mandando;
}
async function mandarSiguienteUna({ correo = CORREO_OPERADORA(), forzar = false } = {}) {
  await migrarOperadora();
  const abierto = await enRevision(correo);
  if (abierto && !forzar) return { ok: false, motivo: `Ya tiene abierto ${abierto.nombre} (folio ${abierto.folio}).`, folio: abierto.folio };
  for (let intento = 0; intento < 4; intento++) {
    const [n0] = await candidatos(1);
    if (!n0) return { ok: false, motivo: 'Ya no hay prospectos por revisar.' };
    let n;
    try { n = n0.regenerado_en && n0.token ? n0 : await regenerar(n0.id); } catch (err) {
      console.error('[operadora] regenerar', n0.folio, err.message);
      await pdb.actualizar(n0.id, { revision_estado: 'fallo', error: String(err.message || err).slice(0, 500) });
      continue;
    }
    if (!n?.entrevista_id || !n.token) { await pdb.actualizar(n0.id, { revision_estado: 'fallo' }); continue; }
    const u = usuarioDe(n.folio);
    // La sesión pasa a la asistente de la operadora y queda asignada a su cuenta.
    const e = await edb.obtener(n.entrevista_id);
    await edb.guardar(e.id, { metadata: { ...(e.metadata || {}), motor: MOTOR_OPERADORA, operadora: correo, prospecto: { folio: n.folio, negocio_id: n.id } } });
    await migrarCuentas();
    await edb.q(`INSERT INTO operador_paginas (email, usuario_id) VALUES (lower($1), $2) ON CONFLICT DO NOTHING`, [correo, u]);
    const liga = `${CHAT_URL()}?c=${encodeURIComponent(u)}`;
    const { asunto, html } = correoRevision(n, { operadora: nombreOperadora(correo), liga });
    await mandarCorreo(correo, asunto, html);
    await pdb.actualizar(n.id, { revision_estado: 'en_revision', revision_correo: new Date(), operadora: correo });
    await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'revision',0,$2,'enviado',$3) ON CONFLICT (negocio_id, canal, paso) DO NOTHING`, [n.id, correo, JSON.stringify({ liga })]).catch(() => {});
    adelantarSiguiente().catch(() => {});
    return { ok: true, folio: n.folio, nombre: n.nombre, liga };
  }
  return { ok: false, motivo: 'No se pudieron preparar los siguientes prospectos; revisa el registro.' };
}
