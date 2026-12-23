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

// Plantilla con el texto de Sebastián (14-dic-2026: "cambia el mensaje de whatsapp por: hola equipo de <Cliente>…" y
// "Si" a mandarla a Meta). Variables 1=negocio 2=liga (vistas previas o editor, la que elija la operadora). Se manda a
// revisión al arrancar; mientras Meta no la apruebe, el primer mensaje sigue saliendo con propuesta_pagina_web.
export const PLANTILLA_NUEVA_NOMBRE = 'propuesta_pagina_web_v2';
export const PLANTILLA_NUEVA_CUERPO = 'Hola, equipo de *{{1}}*,\nVimos que no tienen página web, donde los pueda encontrar la IA y Google. Hicimos propuestas de página web para su negocio, con sus fotos de Google y sus redes, y nos encantaría saber su opinión.\n{{2}}\n\nIntiviso\nhttps://intiviso.com';
export const PLANTILLA_NUEVA = {
  nombre: PLANTILLA_NUEVA_NOMBRE, categoria: 'MARKETING',
  componentes: [
    { type: 'BODY', text: PLANTILLA_NUEVA_CUERPO, example: { body_text: [['Taquería Los Arcos', 'https://timewins.site/p/ABC123']] } },
    { type: 'FOOTER', text: PLANTILLA_PIE },
    { type: 'BUTTONS', buttons: PLANTILLA_BOTONES.map((text) => ({ type: 'QUICK_REPLY', text })) },
  ],
};

// Plantilla con páginas y publicaciones (23-dic-2026, texto aprobado por Sebastián: "Me gusta. Sí, me gusta", y "Por supuesto" a mandarla
// a Meta). Variables 1=negocio 2=liga. Dice "Soy Yesica, de Intiviso": los negocios de Blanca (TimeWins, marca.js) no salen con ella.
// Mientras Meta no la apruebe, sigue el texto de antes, también en el mensaje a mano (operadora.js, textoWhatsApp).
export const PLANTILLA_PUBS_NOMBRE = 'propuesta_paginas_y_publicaciones';
export const cuerpoPubs = (negocio, liga, soy = 'Soy Yesica, de Intiviso.') => `Hola, equipo de ${negocio}. ${soy} Les hicimos propuestas de página web y 30 publicaciones con video para su Facebook e Instagram, con su propio contenido. Díganos si les gustan las páginas y qué les parecen las publicaciones. Pueden verlas aquí: ${liga}.`;
export const PLANTILLA_PUBS = {
  nombre: PLANTILLA_PUBS_NOMBRE, categoria: 'MARKETING',
  componentes: [
    { type: 'BODY', text: cuerpoPubs('{{1}}', '{{2}}'), example: { body_text: [['Café Montejo', 'https://timewins.site/p/ABC123']] } },
    { type: 'FOOTER', text: PLANTILLA_PIE },
    { type: 'BUTTONS', buttons: PLANTILLA_BOTONES.map((text) => ({ type: 'QUICK_REPLY', text })) },
  ],
};
/** ¿Este mensaje es el de la plantilla de arriba? (el que la operadora vio al ponerlo en la fila) */
export const esTextoPubs = (t) => /^Hola, equipo de .+\. Soy Yesica, de Intiviso\. Les hicimos propuestas de página web y 30 publicaciones con video /.test(String(t || ''));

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

// Plantillas extra (12-dic-2026): la del seguimiento a quien abrió la propuesta y no contestó (seguimiento.js).
// Se mandan a Meta para aprobación al arrancar; mandarlas a revisión no le escribe a nadie.
const extras = new Map(); // nombre → { estado, motivo, revisado }
export const estadoPlantillaExtra = (nombre) => extras.get(nombre)?.estado || null;
export const plantillaExtraAprobada = (nombre) => estadoPlantillaExtra(nombre) === 'APPROVED';

export async function refrescarPlantillaExtra(nombre, { fetchFn, forzar = false } = {}) {
  const e = extras.get(nombre) || { estado: null, revisado: 0 };
  if (!KEY()) return e;
  if (!forzar && (e.estado === 'APPROVED' || Date.now() - e.revisado < 10 * 60 * 1000)) return e;
  e.revisado = Date.now();
  const antes = e.estado;
  const waba = plantilla.wabaId || (await buscarWaba({ fetchFn })).wabaId;
  if (!waba) { extras.set(nombre, e); return e; }
  plantilla.wabaId = waba;
  const r = await yc('GET', `/whatsapp/templates/${encodeURIComponent(waba)}/${nombre}/${IDIOMA()}`, null, { fetchFn });
  e.estado = r.ok ? String(r.j.status || 'DESCONOCIDO').toUpperCase() : r.status === 404 ? 'NO_EXISTE' : `ERROR_${r.status}`;
  if (r.ok && r.j.reason) e.motivo = corto(r.j.reason);
  // Para enterarse cuando Meta conteste: queda una línea en el registro.
  if (antes && antes !== e.estado) console.log(`[ycloud] plantilla ${nombre}: ${antes} → ${e.estado}${e.motivo && e.motivo !== 'NONE' ? ` (${e.motivo})` : ''}`);
  extras.set(nombre, e);
  return e;
}

/** Crea la plantilla si no existe (def: { nombre, categoria, componentes }). Nunca cambia ni borra una que ya exista. */
export async function configurarPlantillaExtra(def, { fetchFn } = {}) {
  const e = await refrescarPlantillaExtra(def.nombre, { fetchFn, forzar: true });
  if (e.estado && e.estado !== 'NO_EXISTE' && !e.estado.startsWith('ERROR')) return { ok: true, ya: true, nombre: def.nombre, estado: e.estado, motivo: e.motivo || null };
  const waba = plantilla.wabaId || (await buscarWaba({ fetchFn })).wabaId;
  if (!waba) return { ok: false, nombre: def.nombre, error: 'sin cuenta de WhatsApp en YCloud' };
  const c = await yc('POST', '/whatsapp/templates', { wabaId: waba, name: def.nombre, language: IDIOMA(), category: def.categoria || 'MARKETING', components: def.componentes }, { fetchFn });
  if (!c.ok) return { ok: false, nombre: def.nombre, error: `crear ${c.status}: ${corto(c.j?.error?.message || JSON.stringify(c.j))}` };
  extras.set(def.nombre, { estado: String(c.j.status || 'PENDING').toUpperCase(), revisado: Date.now() });
  return { ok: true, creada: true, nombre: def.nombre, estado: extras.get(def.nombre).estado };
}

let resultado = { corrido: false };
// Webhook viejo de Intiviso hacia el n8n de timewins. Sebastián pidió pausarlo (12 dic 2026) para que
// un prospecto no reciba respuestas dobles. Solo se pausa, nunca se borra, y solo si el nuevo ya está activo.
export const WEBHOOK_VIEJO = { id: '6b1c854140fe2d23724a1e98', host: 'timewins-n8n.x6jqxs.easypanel.host' };

export async function pausarWebhookViejo({ fetchFn } = {}) {
  const g = await yc('GET', `/webhookEndpoints/${WEBHOOK_VIEJO.id}`, null, { fetchFn });
  if (g.status === 404) return { ok: true, id: WEBHOOK_VIEJO.id, no_existe: true };
  if (!g.ok) return { ok: false, id: WEBHOOK_VIEJO.id, error: `leer ${g.status}: ${corto(g.j?.error?.message || JSON.stringify(g.j))}` };
  let host = '';
  try { host = new URL(g.j.url).host; } catch { /* url rara: no se toca */ }
  if (host !== WEBHOOK_VIEJO.host) return { ok: false, id: WEBHOOK_VIEJO.id, error: 'la url ya no es la de timewins; no se tocó' };
  if (g.j.status && g.j.status !== 'active') return { ok: true, id: WEBHOOK_VIEJO.id, ya_pausado: true, estado: g.j.status };
  let ultimo = null;
  for (const status of ['disabled', 'inactive']) {
    const r = await yc('PATCH', `/webhookEndpoints/${WEBHOOK_VIEJO.id}`, { status }, { fetchFn });
    if (r.ok) return { ok: true, id: WEBHOOK_VIEJO.id, pausado: true, estado: r.j?.status || status };
    ultimo = r;
    if (r.status !== 400) break;
  }
  return { ok: false, id: WEBHOOK_VIEJO.id, error: `pausar ${ultimo.status}: ${corto(ultimo.j?.error?.message || JSON.stringify(ultimo.j))}` };
}

export const resultadoConfiguracion = () => ({ ...resultado, plantilla_estado: plantilla.estado, plantilla_motivo: plantilla.motivo || null,
  plantillas_extra: Object.fromEntries([...extras].map(([k, v]) => [k, { estado: v.estado, motivo: v.motivo || null }])) });

export async function configurarYcloud({ fetchFn } = {}) {
  if (!KEY()) { resultado = { corrido: true, cuando: new Date().toISOString(), error: 'Falta YCLOUD_API_KEY en el servicio api' }; return resultado; }
  const webhook = await configurarWebhook({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  const plant = await configurarPlantilla({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  const nuevoActivo = webhook.ok && (webhook.estado === 'active' || webhook.creado);
  const viejo = nuevoActivo
    ? await pausarWebhookViejo({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }))
    : { ok: false, error: 'no se pausó porque el webhook nuevo no está activo' };
  const { PLANTILLA_SEGUIMIENTO } = await import('./seguimiento.js');
  const seguimiento = await configurarPlantillaExtra(PLANTILLA_SEGUIMIENTO, { fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  // Carrusel con miniaturas (13-dic-2026): solo se manda a revisión de Meta; enviarlo sigue apagado.
  const carrusel = await (await import('./carrusel.js')).configurarCarrusel({ fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  // Variante que menciona el comentario del día anterior (16-dic-2026, calentamiento.js).
  const carruselComentario = await (await import('./carrusel.js')).configurarCarrusel({ fetchFn, comentario: true }).catch((e) => ({ ok: false, error: corto(e.message) }));
  const nueva = await configurarPlantillaExtra(PLANTILLA_NUEVA, { fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  const pubs = await configurarPlantillaExtra(PLANTILLA_PUBS, { fetchFn }).catch((e) => ({ ok: false, error: corto(e.message) }));
  // Publicaciones del mes y planes (22-dic-2026, mes/venta.js): solo se mandan a revisión de Meta; enviarlas sigue apagado.
  const V = await import('../mes/venta.js'), venta = {};
  // Pedir fotos al dueño (23-dic-2026, Sebastián: "prepara la plantilla para la revisión de meta"); enviarla sigue apagado ('pedir_fotos_wa').
  const { PLANTILLA_FOTOS } = await import('../mes/fotos_dueno.js');
  for (const def of [V.PLANTILLA_PUBLICACIONES, V.PLANTILLA_PLANES, PLANTILLA_FOTOS]) venta[def.nombre] = (await configurarPlantillaExtra(def, { fetchFn }).catch((e) => ({ error: corto(e.message) })));
  resultado = { corrido: true, cuando: new Date().toISOString(), venta, webhook, plantilla: plant, webhook_viejo: viejo, plantilla_seguimiento: seguimiento, plantilla_carrusel: carrusel, plantilla_carrusel_comentario: carruselComentario, plantilla_nueva: nueva, plantilla_pubs: pubs };
  console.log('[ycloud] configuración', JSON.stringify(resultado));
  return resultado;
}
