// Cómo le fue al carrusel de portadas (24-dic-2026): enviados, entregados, leídos, abrieron, respondieron, eligieron y bajas, para
// decidir con números si se sigue. Solo lee: no le escribe a nadie. Página para la cuenta general: /arranque/carrusel.
// Lo que se puede saber y lo que no:
// - "Leído" depende de que el negocio tenga activadas las confirmaciones de lectura: el número real puede ser mayor.
// - "Abrió" lo avisa la página al quedar a la vista, con el código de ese envío; el equipo y los robots no cuentan (ligas.js).
// - WhatsApp no dice quién bloquea. Lo que sí da es la calidad del número y la de la plantilla (verde, amarilla, roja), que bajan con
//   los bloqueos y los reportes: se guardan antes del primer envío y en cada pasada para ver si se mueven.
import cron from 'node-cron';
import * as pdb from './db.js';
import { estadoMensaje, codigoDe } from './sin_whatsapp.js';
import { TAMANOS, nombrePlantilla, pideBaja } from './carrusel.js';

const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const DE_CARRUSEL = `v.canal='whatsapp' AND v.paso=0 AND v.detalle->>'carrusel' IN ('portadas','ver')`; // 'ver': el que sale cuando lo piden (escribe_ver.js)

async function leerYcloud(ruta) {
  const r = await fetch(`${API()}${ruta}`, { headers: { 'X-API-Key': process.env.YCLOUD_API_KEY || '' }, signal: AbortSignal.timeout(20000) });
  return r.ok ? r.json() : null;
}
/** Calidad que le da Meta al número y a cada plantilla del carrusel. → { numero, limite, plantillas: { nombre: calidad } } */
export async function calidad({ leer = leerYcloud } = {}) {
  const de = String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '').slice(-10);
  const t = await leer('/whatsapp/phoneNumbers?limit=100').catch(() => null);
  const n = (t?.items || t?.data || []).find((x) => String(x.phoneNumber || '').replace(/\D/g, '').endsWith(de));
  const plantillas = {};
  if (n?.wabaId) for (const k of TAMANOS) {
    const p = await leer(`/whatsapp/templates/${encodeURIComponent(n.wabaId)}/${nombrePlantilla(k)}/${process.env.YCLOUD_IDIOMA || 'es_MX'}`).catch(() => null);
    if (p) plantillas[nombrePlantilla(k)] = p.qualityRating || 'UNKNOWN';
  }
  return { numero: n?.qualityRating || null, limite: n?.messagingLimit || null, plantillas };
}

/** Una pasada: pregunta en YCloud por los enviados de los últimos 7 días que todavía no se leen. */
export async function pasadaMedicion({ q = pdb.q, estado = estadoMensaje, medirCalidad = calidad } = {}) {
  const filas = (await q(`SELECT v.id, v.detalle FROM prospeccion.envios v WHERE ${DE_CARRUSEL} AND v.detalle->>'ycloud_id' IS NOT NULL
    AND coalesce(v.detalle->'medida'->>'estado','') NOT IN ('read','failed') AND v.creado > now() - interval '7 days' ORDER BY v.id LIMIT 200`)).rows;
  for (const v of filas) {
    const m = await estado(v.detalle.ycloud_id).catch((e) => { console.error('[carrusel] medir', v.id, e.message); return null; });
    if (m?.status) await q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE id=$1 AND detalle->>'ycloud_id'=$3`, [v.id, JSON.stringify({ medida: { estado: String(m.status).toLowerCase(), codigo: codigoDe(m), en: new Date().toISOString() } }), v.detalle.ycloud_id]); // mientras se preguntaba pudo salir otra vez (escribe_ver.js)
  }
  if (!filas.length) return { revisados: 0 };
  const c = await medirCalidad().catch(() => null);
  if (c?.numero) await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('carrusel_calidad', $1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [JSON.stringify({ ...c, en: new Date().toISOString() })]);
  return { revisados: filas.length };
}

/** Una fila por negocio que lo recibió. */
export async function filasMedicion({ q = pdb.q } = {}) {
  return (await q(`SELECT n.folio, n.nombre, n.baja, v.creado, v.estado AS envio, v.detalle->'medida'->>'estado' AS medida, v.detalle->'medida'->>'codigo' AS codigo, jsonb_array_length(v.detalle->'tarjetas') AS tarjetas,
      (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id=n.id AND k.codigo=v.detalle->>'codigo' AND k.tipo='ver') AS abrio,
      (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id=n.id AND k.tipo IN ('elige','elige_cambios') AND k.creado > v.creado) AS eligio,
      (SELECT json_agg(m.texto ORDER BY m.id) FROM prospeccion.wa_mensajes m WHERE m.negocio_id=n.id AND m.de='prospecto' AND m.creado > v.creado) AS respuestas
    FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id=v.negocio_id WHERE ${DE_CARRUSEL} AND v.estado <> 'enviando' ORDER BY v.creado`)).rows;
}
/** Las cuentas. Leer supone haberlo recibido, aunque WhatsApp no haya avisado la entrega. Contestar "BAJA" cuenta como baja, no como respuesta. */
export function resumen(filas) {
  const si = (f) => filas.filter(f).length, contesto = (f) => (f.respuestas || []).some((t) => !pideBaja(t));
  return { enviados: si((f) => f.envio !== 'error'), entregados: si((f) => ['delivered', 'read'].includes(f.medida)), leidos: si((f) => f.medida === 'read'), abrieron: si((f) => f.abrio), respondieron: si(contesto),
    eligieron: si((f) => f.eligio), bajas: si((f) => f.baja), sin_whatsapp: si((f) => f.envio === 'sin_whatsapp' || f.codigo === '131026'),
    // 131049: Meta no lo entregó porque esa persona ya recibió demasiada publicidad. No es culpa del mensaje.
    frenados_por_meta: si((f) => f.medida === 'failed' && f.codigo === '131049'), otros_fallos: si((f) => f.envio === 'error' || (f.medida === 'failed' && !['131026', '131049'].includes(f.codigo))) };
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLOR = { GREEN: 'Verde (alta)', YELLOW: 'Amarilla (media)', RED: 'Roja (baja)', UNKNOWN: 'Todavía sin calificar' };
const TITULO = { enviados: 'Enviados', entregados: 'Entregados', leidos: 'Leídos', abrieron: 'Abrieron una página', respondieron: 'Respondieron', eligieron: 'Eligieron página', bajas: 'Pidieron la baja', sin_whatsapp: 'Sin WhatsApp', frenados_por_meta: 'Meta no lo entregó', otros_fallos: 'Otros fallos' };
export function paginaMedicion(filas, cal, tope) {
  const r = resumen(filas), pct = (x) => (r.enviados ? ` <small>${Math.round((x / r.enviados) * 100)}%</small>` : ''), ya = (x) => (x ? 'Sí' : 'No');
  const c = cal ? `Número: ${COLOR[cal.numero] || esc(cal.numero)}. ${Object.entries(cal.plantillas || {}).map(([n, x]) => `Plantilla de ${n.slice(-1)} portadas: ${COLOR[x] || esc(x)}.`).join(' ')}` : 'Se mide a partir del primer envío.';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Carrusel de portadas</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:0;color:#1A1D23;background:#fff}main{max-width:960px;margin:auto;padding:24px 16px 60px}h1{font-size:26px;margin:0 0 6px}h2{font-size:18px;margin:28px 0 8px}p{margin:0;color:#4b5058}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;margin:20px 0 0}dt{font-size:14px;color:#4b5058}dd{margin:0;font-size:28px;font-weight:700}small{font-size:14px;font-weight:400;color:#4b5058}.t{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:640px}th,td{text-align:left;padding:8px 10px 8px 0;border-bottom:1px solid #DEE0E3;font-size:15px}</style></head><body><main>
<h1>Carrusel de portadas</h1><p>${r.enviados} de ${tope} negocios de la prueba.</p>
<dl>${Object.entries(TITULO).map(([k, t]) => `<div><dt>${t}</dt><dd>${r[k]}${k === 'enviados' ? '' : pct(r[k])}</dd></div>`).join('')}</dl>
<h2>Bloqueos</h2><p>WhatsApp no dice quién bloquea; si suben, baja esta calificación. ${c}</p>
<h2>Uno por uno</h2>${filas.length ? `<div class="t"><table><thead><tr><th>Negocio</th><th>Portadas</th><th>Mensaje</th><th>Abrió</th><th>Eligió</th><th>Respondió</th></tr></thead><tbody>${filas.map((f) => `<tr><td>${esc(f.nombre)}</td><td>${f.tarjetas}</td><td>${{ sent: 'Enviado', accepted: 'Enviado', delivered: 'Entregado', read: 'Leído', failed: `No llegó (${esc(f.codigo || 'sin código')})` }[f.medida] || (f.envio === 'error' ? 'No se sabe si salió' : 'Enviado')}</td><td>${ya(f.abrio)}</td><td>${ya(f.eligio)}</td><td>${f.baja ? 'Baja' : ya(f.respuestas?.length)}</td></tr>`).join('')}</tbody></table></div>` : '<p>Todavía no se le ha mandado a ningún negocio.</p>'}</main></body></html>`;
}

export function programarMedicion() {
  cron.schedule('7,37 * * * *', () => { if (pdb.activo() && process.env.YCLOUD_API_KEY) pasadaMedicion().catch((e) => console.error('[carrusel] medición', e.message)); }, { timezone: 'America/Merida' });
}
