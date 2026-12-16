// Negocios sin WhatsApp (pedido de Sebastián, 15-dic-2026): "algunos números de teléfono no son de WhatsApp" y "cuando no
// tenga whatsapp envíes el correo y le des el enlace a Jessica para que le envíe el mensaje por instagram y por facebook
// messenger". Los negocios no se descartan.
//
// Cómo se sabe: con el propio envío de la plantilla. Meta no avisa antes; YCloud acepta el mensaje y después lo marca
// status=failed con errorCode 131026 ("The message could not be delivered": número sin WhatsApp, términos sin aceptar o
// WhatsApp muy viejo). Meta solo cobra los mensajes entregados, así que el intento fallido no cuesta.
// Aquí: cada 10 minutos se consulta en YCloud el estado de los primeros mensajes enviados (solo lectura). Si falló por
// 131026 (o el envío mismo lo rechazó con ese código), el negocio queda marcado "sin WhatsApp" y entra el plan B:
//  1. correo al negocio con el mismo texto y la misma liga (por el workflow de GHL, desde timewins.site), con liga de baja;
//  2. aviso a la operadora en su chat web y en Telegram con el mensaje listo para copiar y las ligas a su Instagram y a su
//     Messenger, para que ella se lo mande a mano;
//  3. si no tiene correo ni redes, igual se le avisa a ella para que le busque otro contacto.
// Lo mismo cuando la operadora pide mandar el WhatsApp y el negocio no tiene celular válido.
import cron from 'node-cron';
import * as pdb from './db.js';

/** Códigos de error de WhatsApp que significan que el número no recibe WhatsApp. */
export const ERRORES_SIN_WA = ['131026'];
export const esSinWhatsapp = (codigo) => ERRORES_SIN_WA.includes(String(codigo || '').trim());
/** Código de error dentro de un texto de error de YCloud (envío directo rechazado). */
export const codigoEnTexto = (t) => (String(t || '').match(/\b(131026|131\d{3}|13\d{4}|1\d{3})\b/) || [])[1] || null;

let listo = false;
export async function migrarSinWhatsapp({ q = pdb.q } = {}) {
  if (listo) return;
  for (const col of ['wa_invalido boolean NOT NULL DEFAULT false', 'wa_invalido_en timestamptz', 'wa_invalido_motivo text', 'plan_b_en timestamptz', 'plan_b jsonb']) {
    await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  listo = true;
}

/** Liga de Messenger a partir de la liga de su página de Facebook. */
export function ligaMessenger(fb) {
  const u = String(fb || '');
  const id = u.match(/profile\.php\?id=(\d+)/);
  if (id) return `https://m.me/${id[1]}`;
  const m = u.match(/facebook\.com\/(.+?)\/?$/i);
  if (!m) return null;
  const partes = m[1].split('/').filter(Boolean);
  if (partes[0]?.toLowerCase() === 'pages') return /^\d+$/.test(partes[2] || '') ? `https://m.me/${partes[2]}` : null;
  return /^[a-z0-9.\-_]+$/i.test(partes[0] || '') ? `https://m.me/${partes[0]}` : null;
}

/** Instagram y Facebook del negocio: los que se validaron con sus redes y, si no, los de su ficha. */
export async function redesDe(n) {
  const l = n?.redes_datos?.ligas || {};
  let ig = l.instagram || null;
  let fb = l.facebook || null;
  if (!ig || !fb) {
    const { candidatosDe } = await import('./redes_enriquecer.js');
    const c = candidatosDe(n);
    ig ||= c.instagram;
    fb ||= c.facebook;
  }
  return { instagram: ig, facebook: fb, messenger: fb ? ligaMessenger(fb) : null };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Correo con el texto de Sebastián (el mismo de la plantilla de WhatsApp) y la liga elegida. */
export function armarCorreoPlanB(n, liga, dominio) {
  const b = `https://${dominio}`;
  return {
    asunto: `Propuestas de página web para ${n.nombre}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:560px">
<p>Hola, equipo de <b>${esc(n.nombre)}</b>:</p>
<p>Vimos que no tienen página web, donde los pueda encontrar la IA y Google. Hicimos propuestas de página web para su negocio, con sus fotos de Google y sus redes, y nos encantaría saber su opinión.</p>
<p><a href="${esc(liga)}" style="color:#1a56db;font-weight:bold">${esc(liga)}</a></p>
<p>Intiviso<br><a href="https://intiviso.com" style="color:#1a56db">https://intiviso.com</a></p>
<p style="margin-top:28px;color:#888;font-size:12px">Si no quieren recibir más correos sobre esto: <a href="${b}/baja/${n.folio}" style="color:#888">${dominio}/baja/${n.folio}</a></p></div>`,
  };
}

// El workflow de GHL lee los campos del contacto: un correo a la vez.
let cola = Promise.resolve();
const enFila = (fn) => { const p = cola.then(fn, fn); cola = p.catch(() => {}); return p; };

async function correoPorGhl(n, liga, dominio) {
  const C = await import('./correos.js');
  if (!process.env.GHL_PIT_PROSPECTOS || !process.env.GHL_LOCATION_ID_PROSPECTOS) throw new Error('faltan las credenciales de GHL de prospectos');
  const etiqueta = C.ETIQUETA[dominio];
  if (!etiqueta) throw new Error(`sin workflow para ${dominio}`);
  const { asunto, html } = armarCorreoPlanB(n, liga, dominio);
  return enFila(async () => {
    const c = await C.ghl('/contacts/upsert', { locationId: process.env.GHL_LOCATION_ID_PROSPECTOS, email: n.correo, companyName: n.nombre, name: n.nombre, phone: n.telefono || undefined,
      tags: ['prospecto-sitio', `giro-${n.giro}`, 'sin-whatsapp'], source: 'prospeccion google maps',
      customFields: [{ key: 'asunto_prospeccion', field_value: asunto }, { key: 'cuerpo_prospeccion', field_value: html }] });
    const contactId = c.contact?.id || c.id;
    await C.ghlTags(contactId, 'DELETE', [etiqueta]).catch(() => {});
    await C.ghlTags(contactId, 'POST', [etiqueta]);
    await new Promise((r) => setTimeout(r, 20000)); // que el workflow lea los campos antes del siguiente
    return { contactId, etiqueta };
  });
}

/** Mensaje para la operadora: qué pasó, si salió el correo, y el texto listo para Instagram y Messenger. */
export function textoOperadora(n, { motivo, cel, correo, redes, texto }) {
  const porque = motivo === 'sin_celular' ? 'no tiene un celular válido' : `no tiene WhatsApp (Meta no pudo entregar el mensaje${cel ? ` al +${cel}` : ''})`;
  const l = [`📵 *${n.nombre}* ${porque}.`];
  if (correo?.ok) l.push(`✉️ Ya le mandé el mensaje por correo a ${n.correo}.`);
  else if (n.correo) l.push(`✉️ No pude mandarle el correo a ${n.correo}: ${correo?.error || 'error'}.`);
  else l.push('✉️ No tiene correo.');
  if (redes.instagram || redes.messenger) {
    l.push(`Mándale este mensaje por ${redes.instagram && redes.messenger ? 'Instagram y por Messenger' : redes.instagram ? 'Instagram' : 'Messenger'} (cópialo y pégalo):`);
    l.push(texto.replace(/\*/g, ''));
    if (redes.instagram) l.push(`Instagram: ${redes.instagram} (toca "Enviar mensaje")`);
    if (redes.messenger) l.push(`Messenger: ${redes.messenger}`);
    else if (redes.facebook) l.push(`Facebook: ${redes.facebook} (toca "Enviar mensaje")`);
  } else if (redes.facebook) {
    l.push('Mándale este mensaje por su Facebook (cópialo y pégalo):', texto.replace(/\*/g, ''), `Facebook: ${redes.facebook} (toca "Enviar mensaje")`);
  } else if (!correo?.ok) {
    l.push(`No le encontré Instagram ni Facebook, y no le llegó nada. No lo descartes: búscale otro contacto${n.telefono ? ` (su teléfono es ${n.telefono})` : ''}.`);
  } else {
    l.push('No le encontré Instagram ni Facebook.');
  }
  return l.join('\n\n');
}

/** Aviso a la operadora en su chat web (tabla avisos de su sesión) y en Telegram. */
async function avisarOperadoraPlanB(n, texto, redes = {}) {
  const out = { web: null, telegram: null };
  try {
    const edb = await import('../entrevista/db.js');
    const { usuarioDe } = await import('./construir.js');
    const e = (await edb.q(`SELECT * FROM entrevistas WHERE usuario_id=$1 AND estado <> 'cancelada' ORDER BY creado DESC LIMIT 1`, [usuarioDe(n.folio)])).rows[0];
    if (e) {
      await edb.insertarMensaje(e.id, { rol: 'agente', contenido: texto });
      out.web = (await edb.q('INSERT INTO avisos (entrevista_id, usuario_id, texto, evento) VALUES ($1,$2,$3,$4) RETURNING id', [e.id, e.usuario_id, texto, 'sin_whatsapp'])).rows[0]?.id || null;
    }
  } catch (err) { console.error('[sin whatsapp] chat web', n.folio, err.message); }
  try {
    const { enviarRevisionTexto, botonesRed } = await import('./telegram_revision.js');
    // Botones para confirmar el envío por Instagram y Messenger (cuentan en el reporte diario, 15-dic-2026).
    out.telegram = (await enviarRevisionTexto(n, texto.replace(/\*/g, ''), botonesRed(n.id, redes))).enviados ?? 0;
  } catch (err) { console.error('[sin whatsapp] telegram', n.folio, err.message); }
  return out;
}

/**
 * Plan B de un negocio sin WhatsApp: lo marca, le manda el correo (si tiene) y le avisa a la operadora. Una sola vez por
 * negocio. `liga` y `texto` son los del mensaje que se iba a mandar.
 */
export async function planB(n, { motivo = 'sin_whatsapp', codigo = null, cel = null, liga = null, texto = null } = {}, deps = {}) {
  const q = deps.q || pdb.q;
  await migrarSinWhatsapp({ q });
  const fila = (await q(`UPDATE prospeccion.negocios SET wa_invalido = true, wa_invalido_en = coalesce(wa_invalido_en, now()),
      wa_invalido_motivo = $2, plan_b_en = now() WHERE id = $1 AND plan_b_en IS NULL RETURNING *`, [n.id, codigo ? `${motivo} ${codigo}` : motivo])).rows[0];
  if (!fila) return { ya: true };
  n = fila;
  const { ligaPropuestas, textoWhatsApp } = await import('./operadora.js');
  liga ||= ligaPropuestas(n);
  texto ||= textoWhatsApp(n, '', liga);
  const { DOMINIOS } = await import('./correos.js');
  const dominio = n.dominio_envio && DOMINIOS().includes(n.dominio_envio) ? n.dominio_envio : DOMINIOS()[0];
  let correo = null;
  if (n.correo && !n.baja) {
    try {
      const r = await (deps.correo || correoPorGhl)(n, liga, dominio);
      correo = { ok: true, ...r };
      await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, dominio, destino, estado, detalle) VALUES ($1,'correo',0,$2,$3,'enviado',$4)
        ON CONFLICT (negocio_id, canal, paso) DO NOTHING`, [n.id, dominio, n.correo, JSON.stringify({ ...r, plan_b: true, liga })]);
    } catch (err) {
      correo = { ok: false, error: err.message.slice(0, 200) };
      console.error('[sin whatsapp] correo', n.folio, err.message);
    }
  }
  const redes = await (deps.redes || redesDe)(n);
  const aviso = textoOperadora(n, { motivo, cel, correo, redes, texto });
  const avisado = await (deps.avisar || avisarOperadoraPlanB)(n, aviso, redes);
  const resumen = { motivo, codigo, correo, redes, avisado, en: new Date().toISOString() };
  await q(`UPDATE prospeccion.negocios SET plan_b = $2, revision_estado = 'sin_whatsapp' WHERE id = $1`, [n.id, JSON.stringify(resumen)]);
  console.log(`[sin whatsapp] ${n.folio} ${n.nombre}: ${motivo}${codigo ? ` ${codigo}` : ''} · correo=${correo ? (correo.ok ? 'sí' : `error ${correo.error}`) : 'no tiene'} · ig=${redes.instagram ? 'sí' : 'no'} messenger=${redes.messenger ? 'sí' : 'no'} · aviso web=${avisado.web ?? '-'} telegram=${avisado.telegram ?? '-'}`);
  return resumen;
}

/** El primer WhatsApp de un negocio no se pudo entregar: marca el envío y arranca el plan B. */
export async function alFallar(v, { codigo, error = null } = {}, deps = {}) {
  const q = deps.q || pdb.q;
  await q(`UPDATE prospeccion.envios SET estado='sin_whatsapp', detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ entrega: 'failed', codigo, error: error ? String(error).slice(0, 300) : null, revisado: new Date().toISOString() })]);
  const n = (await q(`SELECT * FROM prospeccion.negocios WHERE id=$1`, [v.negocio_id])).rows[0];
  if (!n) return null;
  return planB(n, { motivo: 'sin_whatsapp', codigo, cel: v.destino, liga: v.detalle?.variables?.liga, texto: v.detalle?.texto }, deps);
}

const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
/** Estado de un mensaje en YCloud (solo lectura). */
export async function estadoMensaje(id) {
  const r = await fetch(`${API()}/whatsapp/messages/${encodeURIComponent(id)}`, { headers: { 'X-API-Key': process.env.YCLOUD_API_KEY || '' }, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud mensaje ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}
export const codigoDe = (m) => String(m?.errorCode || m?.whatsappApiError?.code || m?.error?.whatsappApiError?.code || '') || null;

/**
 * Una pasada: revisa en YCloud los primeros WhatsApp enviados en los últimos 3 días que todavía no se sabe si llegaron.
 * Los que fallaron por "sin WhatsApp" entran al plan B. `desde`: solo los enviados a partir de esa fecha actúan; los
 * anteriores solo se anotan (para no escribirle de golpe a negocios viejos sin que Sebastián lo vea).
 */
export async function pasadaEntregas({ q = pdb.q, estado = estadoMensaje, desde = null, deps = {} } = {}) {
  if (!process.env.YCLOUD_API_KEY && !deps.q) return { apagado: true };
  const filas = (await q(`SELECT v.* FROM prospeccion.envios v WHERE v.canal='whatsapp' AND v.paso=0 AND v.estado='enviado'
    AND v.detalle->>'ycloud_id' IS NOT NULL AND v.detalle->>'entrega' IS NULL
    AND coalesce((v.detalle->>'enviado')::timestamptz, v.creado) > now() - interval '3 days' ORDER BY v.id LIMIT 50`)).rows;
  const out = { revisados: 0, entregados: 0, fallidos: [], pendientes: 0, otros: [] };
  for (const v of filas) {
    let m;
    try { m = await estado(v.detalle.ycloud_id); } catch (err) { console.error('[sin whatsapp] estado', v.id, err.message); continue; }
    out.revisados++;
    const st = String(m?.status || '').toLowerCase();
    const codigo = codigoDe(m);
    if (st === 'failed') {
      const enviado = new Date(v.detalle?.enviado || v.creado);
      if (esSinWhatsapp(codigo) && (!desde || enviado >= new Date(desde))) {
        out.fallidos.push({ envio: v.id, negocio: v.negocio_id, codigo });
        await alFallar(v, { codigo, error: m?.errorMessage }, { q, ...deps });
      } else {
        out.otros.push({ envio: v.id, negocio: v.negocio_id, codigo, mensaje: m?.errorMessage || null, viejo: Boolean(desde && enviado < new Date(desde)) });
        await q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ entrega: 'failed', codigo, error: m?.errorMessage || null, revisado: new Date().toISOString() })]);
      }
    } else if (st === 'delivered' || st === 'read') {
      out.entregados++;
      await q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ entrega: st, revisado: new Date().toISOString() })]);
    } else out.pendientes++;
  }
  if (out.revisados) console.log(`[sin whatsapp] entregas: ${JSON.stringify(out)}`);
  return out;
}

/**
 * Diagnóstico de una vez (solo lectura): estado en YCloud de todos los primeros WhatsApp que ya salieron, para ver qué
 * error real manda Meta. No marca ni manda nada.
 */
export async function diagnosticoUnaVez({ clave = 'sin_whatsapp_diagnostico_15dic', q = pdb.q, estado = estadoMensaje } = {}) {
  if (!pdb.activo() || !process.env.YCLOUD_API_KEY) return;
  if ((await q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const filas = (await q(`SELECT v.id, v.negocio_id, v.detalle->>'ycloud_id' AS yid, v.detalle->>'enviado' AS enviado FROM prospeccion.envios v
    WHERE v.canal='whatsapp' AND v.detalle->>'ycloud_id' IS NOT NULL ORDER BY v.id`)).rows;
  const cuenta = {};
  const fallas = [];
  for (const f of filas) {
    try {
      const m = await estado(f.yid);
      const st = String(m?.status || '?');
      cuenta[st] = (cuenta[st] || 0) + 1;
      if (st === 'failed') fallas.push({ envio: f.id, negocio: f.negocio_id, codigo: codigoDe(m), mensaje: m?.errorMessage || null, wa: m?.whatsappApiError || null, enviado: f.enviado });
    } catch (err) { cuenta.error = (cuenta.error || 0) + 1; console.error('[sin whatsapp] diagnóstico', f.id, err.message); }
  }
  console.log(`[sin whatsapp] diagnóstico: ${filas.length} WhatsApp con id de YCloud · estados ${JSON.stringify(cuenta)} · fallas ${JSON.stringify(fallas).slice(0, 3000)}`);
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify({ total: filas.length, cuenta, fallas }).slice(0, 20000)]);
}

/** Desde cuándo actúa el plan B automático: la primera vez que arrancó esta parte (guardado en prospeccion.config). */
export async function fechaDesde({ q = pdb.q } = {}) {
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('sin_whatsapp_desde', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  return (await q(`SELECT valor FROM prospeccion.config WHERE clave='sin_whatsapp_desde'`)).rows[0]?.valor;
}

export function programarSinWhatsapp() {
  const correr = async () => {
    if (!pdb.activo()) return;
    const desde = process.env.SIN_WA_DESDE || String(await fechaDesde()).replace(/^"|"$/g, '');
    await pasadaEntregas({ desde });
  };
  cron.schedule('*/10 * * * *', () => correr().catch((e) => console.error('[sin whatsapp] pasada', e.message)), { timezone: 'America/Merida' });
}
