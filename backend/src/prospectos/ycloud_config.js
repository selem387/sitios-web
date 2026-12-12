// Configuración de YCloud desde el servidor (12-dic-2026, Sebastián): crea con la llave del propio servicio
// (YCLOUD_API_KEY, que nunca sale de aquí) lo que el WhatsApp de prospectos necesita en YCloud:
// 1. El webhook a n8n (sitios-web) con los mensajes entrantes y los ecos de la app WhatsApp Business. Si ya existe uno
//    con esa dirección no lo toca; nunca borra ni cambia los demás.
// 2. La plantilla del primer mensaje, con el texto que Sebastián aprobó. Meta la revisa; mientras no esté aprobada, la
//    fila de WhatsApp no sale (whatsapp.js pregunta aquí si ya se aprobó, a lo más cada 10 minutos).
// Corre una vez al arrancar el servicio; GET /prospectos/v1/whatsapp/ycloud devuelve solo estados e ids (nunca la llave
// ni el secreto de firma del webhook).
const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const KEY = () => process.env.YCLOUD_API_KEY || '';
const FROM = () => String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '');
const IDIOMA = () => process.env.YCLOUD_IDIOMA || 'es_MX';

export const WEBHOOK_URL = 'https://sitios-web-n8n.x6jqxs.easypanel.host/webhook/intiviso-whatsapp';
export const EVENTOS = ['whatsapp.inbound_message.received', 'whatsapp.smb.message.echoes'];
export const PLANTILLA_NOMBRE = 'propuesta_pagina_web';
export const PLANTILLA_CUERPO = 'Hola, {{1}} 👋 Soy {{2}}, de Intiviso. Le preparamos sin costo unas propuestas de página web para su negocio. Puede verlas aquí: {{3}}. Si alguna le gusta, contésteme por aquí y le cuento cómo dejarla publicada con su propio dominio.';
export const PLANTILLA_PIE = 'Si no le interesa, responda BAJA.';
export const PLANTILLA_BOTONES = ['Me interesa', 'No, gracias'];

export function componentesPlantilla() {
  return [
    { type: 'BODY', text: PLANTILLA_CUERPO, example: { body_text: [['Taquería Los Arcos', 'Jessica', 'https://timewins.site/p/ABC123']] } },
    { type: 'FOOTER', text: PLANTILLA_PIE },
    { type: 'BUTTONS', buttons: PLANTILLA_BOTONES.map((text) => ({ type: 'QUICK_REPLY', text })) },
  ];
}

const lista = (j) => (Array.isArray(j) ? j : j?.items || j?.data || []);
const corto = (x) => String(x || '').slice(0, 300);

async function yc(metodo, ruta, cuerpo, { fetchFn = fetch } = {}) {
  const r = await fetchFn(`${API()}${ruta}`, {
    method: metodo, headers: { 'X-API-Key': KEY(), 'content-type': 'application/json' },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}), signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

// Estado de la plantilla en Meta, con caché para no preguntar en cada pasada.
let plantilla = { estado: null, revisado: 0 };
export const plantillaAprobada = () => plantilla.estado === 'APPROVED';

export async function refrescarPlantilla({ fetchFn, forzar = false, wabaId } = {}) {
  if (!KEY()) return plantilla;
  if (!forzar && plantilla.estado === 'APPROVED') return plantilla;
  if (!forzar && Date.now() - plantilla.revisado < 10 * 60 * 1000) return plantilla;
  plantilla.revisado = Date.now();
  const waba = wabaId || plantilla.wabaId || (await buscarWaba({ fetchFn })).wabaId;
  if (!waba) return plantilla;
  plantilla.wabaId = waba;
  const r = await yc('GET', `/whatsapp/templates/${encodeURIComponent(waba)}/${PLANTILLA_NOMBRE}/${IDIOMA()}`, null, { fetchFn });
  plantilla.estado = r.ok ? String(r.j.status || 'DESCONOCIDO').toUpperCase() : r.status === 404 ? 'NO_EXISTE' : `ERROR_${r.status}`;
  if (r.ok && r.j.reason) plantilla.motivo = corto(r.j.reason);
  return plantilla;
}

async function buscarWaba({ fetchFn } = {}) {
  const r = await yc('GET', '/whatsapp/phoneNumbers?limit=100', null, { fetchFn });
  if (!r.ok) return { error: `phoneNumbers ${r.status}: ${corto(r.j?.error?.message || JSON.stringify(r.j))}` };
  const n = lista(r.j).find((x) => String(x.phoneNumber || '').replace(/\D/g, '').endsWith(FROM().slice(-10)));
  return n ? { wabaId: n.wabaId } : { error: 'el número de Intiviso no aparece en esta cuenta de YCloud' };
}

export async function configurarWebhook({ fetchFn } = {}) {
  const r = await yc('GET', '/webhookEndpoints?limit=100', null, { fetchFn });
  if (!r.ok) return { ok: false, error: `listar ${r.status}: ${corto(r.j?.error?.message || JSON.stringify(r.j))}` };
  const todos = lista(r.j);
  const otros = todos.filter((e) => e.url !== WEBHOOK_URL).map((e) => ({ id: e.id, url: e.url, eventos: e.enabledEvents, estado: e.status }));
  const ya = todos.find((e) => e.url === WEBHOOK_URL);
  if (ya) return { ok: true, ya: true, id: ya.id, estado: ya.status, eventos: ya.enabledEvents, faltan: EVENTOS.filter((x) => !(ya.enabledEvents || []).includes(x)), otros };
  const c = await yc('POST', '/webhookEndpoints', { url: WEBHOOK_URL, enabledEvents: EVENTOS, description: 'Intiviso → n8n sitios-web (prospectos de páginas)', status: 'active' }, { fetchFn });
  if (!c.ok) return { ok: false, error: `crear ${c.status}: ${corto(c.j?.error?.message || JSON.stringify(c.j))}`, otros };
  // El secreto de firma (c.j.secret) no se guarda ni se devuelve: n8n no verifica firmas.
  return { ok: true, creado: true, id: c.j.id, estado: c.j.status, eventos: c.j.enabledEvents, otros };
}

export async function configurarPlantilla({ fetchFn } = {}) {
  const w = await buscarWaba({ fetchFn });
  if (!w.wabaId) return { ok: false, error: w.error };
  const p = await refrescarPlantilla({ fetchFn, forzar: true, wabaId: w.wabaId });
  if (p.estado && p.estado !== 'NO_EXISTE' && !p.estado.startsWith('ERROR')) return { ok: true, ya: true, nombre: PLANTILLA_NOMBRE, estado: p.estado, motivo: p.motivo };
  const c = await yc('POST', '/whatsapp/templates', { wabaId: w.wabaId, name: PLANTILLA_NOMBRE, language: IDIOMA(), category: 'MARKETING', components: componentesPlantilla() }, { fetchFn });
  if (!c.ok) return { ok: false, error: `crear ${c.status}: ${corto(c.j?.error?.message || JSON.stringify(c.j))}` };
  plantilla = { ...plantilla, estado: String(c.j.status || 'PENDING').toUpperCase(), revisado: Date.now() };
  return { ok: true, creada: true, nombre: PLANTILLA_NOMBRE, estado: plantilla.estado };
}

let resultado = { corrido: false };
export const resultadoConfiguracion = () => ({ ...resultado, plantilla_estado: plantilla.estado, plantilla_motivo: plantilla.motivo || null });

export async function configurarYcloud({ fetchFn } = {}) {
  if (!KEY()) { resultado = { corrido: true, cuando: new Date().toISOString(), error: 'Falta YCLOUD_API_KEY en el servicio api' }; return resultado; }
  const webhook = await configurarWebhook({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  const plant = await configurarPlantilla({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  resultado = { corrido: true, cuando: new Date().toISOString(), webhook, plantilla: plant };
  console.log('[ycloud] configuración', JSON.stringify(resultado));
  return resultado;
}
