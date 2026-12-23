import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.YCLOUD_API_KEY = 'k-prueba';
process.env.YCLOUD_FROM = '525535753914';
const m = await import('../src/prospectos/ycloud_config.js');

function falso(rutas) {
  const llamadas = [];
  const fetchFn = async (url, o) => {
    const ruta = url.replace(/^https:\/\/api\.ycloud\.com\/v2/, '');
    llamadas.push({ metodo: o.method, ruta, cuerpo: o.body ? JSON.parse(o.body) : null });
    const r = rutas(o.method, ruta) || { status: 404, j: {} };
    return { ok: r.status < 300, status: r.status, json: async () => r.j };
  };
  return { fetchFn, llamadas };
}

test('crea el webhook y la plantilla cuando no existen, sin tocar otros endpoints ni devolver el secreto', async () => {
  const { fetchFn, llamadas } = falso((metodo, ruta) => {
    if (ruta.startsWith('/webhookEndpoints?')) return { status: 200, j: { items: [{ id: 'otro', url: 'https://otro.com/x', enabledEvents: ['whatsapp.inbound_message.received'], status: 'active' }] } };
    if (metodo === 'POST' && ruta === '/webhookEndpoints') return { status: 200, j: { id: 'nuevo', status: 'active', enabledEvents: m.EVENTOS, secret: 'NO-DEBE-SALIR' } };
    if (ruta.startsWith('/whatsapp/phoneNumbers')) return { status: 200, j: { items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] } };
    if (metodo === 'POST' && ruta === '/whatsapp/templates') return { status: 200, j: { status: 'PENDING' } };
    return null;
  });
  const r = await m.configurarYcloud({ fetchFn });
  assert.equal(r.webhook.creado, true);
  assert.equal(r.webhook.otros[0].id, 'otro');
  assert.ok(!JSON.stringify(r).includes('NO-DEBE-SALIR'));
  assert.equal(r.plantilla.creada, true);
  const p = llamadas.find((x) => x.metodo === 'POST' && x.ruta === '/whatsapp/templates').cuerpo;
  assert.equal(p.wabaId, 'waba1');
  assert.equal(p.name, 'propuesta_pagina_web');
  assert.equal(p.category, 'MARKETING');
  assert.equal(p.language, 'es_MX');
  assert.equal(llamadas.filter((x) => ['DELETE', 'PATCH', 'PUT'].includes(x.metodo)).length, 0);
  assert.equal(m.plantillaAprobada(), false);
});

test('no duplica: si el webhook y la plantilla ya existen, solo reporta', async () => {
  const { fetchFn, llamadas } = falso((metodo, ruta) => {
    if (ruta.startsWith('/webhookEndpoints?')) return { status: 200, j: { items: [{ id: 'ya', url: m.WEBHOOK_URL, enabledEvents: m.EVENTOS, status: 'active' }] } };
    if (ruta.startsWith('/whatsapp/phoneNumbers')) return { status: 200, j: { items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] } };
    if (ruta === '/whatsapp/templates/waba1/propuesta_pagina_web/es_MX') return { status: 200, j: { status: 'APPROVED' } };
    if (ruta === '/whatsapp/templates/waba1/seguimiento_propuesta/es_MX') return { status: 200, j: { status: 'PENDING' } };
    if (ruta === '/whatsapp/templates/waba1/propuesta_pagina_web_v2/es_MX') return { status: 200, j: { status: 'PENDING' } };
    if (/\/waba1\/(publicaciones_del_mes|planes_publicaciones|pedir_fotos_publicaciones|propuesta_paginas_y_publicaciones)\/es_MX$/.test(ruta)) return { status: 200, j: { status: 'PENDING' } };
    return null;
  });
  const r = await m.configurarYcloud({ fetchFn });
  assert.equal(r.plantilla_seguimiento.ya, true);
  assert.equal(r.webhook.ya, true);
  assert.equal(r.plantilla.ya, true);
  assert.equal(llamadas.filter((x) => x.metodo !== 'GET').length, 0);
  assert.equal(m.plantillaAprobada(), true);
});

test('pausa el webhook viejo de timewins solo con PATCH de status, sin borrarlo', async () => {
  const { fetchFn, llamadas } = falso((metodo, ruta) => {
    if (metodo === 'GET' && ruta === `/webhookEndpoints/${m.WEBHOOK_VIEJO.id}`) return { status: 200, j: { id: m.WEBHOOK_VIEJO.id, url: 'https://timewins-n8n.x6jqxs.easypanel.host/webhook/abc', status: 'active' } };
    if (metodo === 'PATCH') return { status: 200, j: { status: 'disabled' } };
    return null;
  });
  const r = await m.pausarWebhookViejo({ fetchFn });
  assert.equal(r.pausado, true);
  const p = llamadas.find((x) => x.metodo === 'PATCH');
  assert.deepEqual(p.cuerpo, { status: 'disabled' });
  assert.equal(llamadas.filter((x) => x.metodo === 'DELETE').length, 0);
});

test('no toca el webhook viejo si su url ya no es la de timewins', async () => {
  const { fetchFn, llamadas } = falso((metodo) => (metodo === 'GET' ? { status: 200, j: { url: 'https://otra.com/x', status: 'active' } } : null));
  const r = await m.pausarWebhookViejo({ fetchFn });
  assert.equal(r.ok, false);
  assert.equal(llamadas.filter((x) => x.metodo !== 'GET').length, 0);
});

test('la plantilla de seguimiento se manda a Meta si no existe y nunca se toca si ya existe', async () => {
  const { PLANTILLA_SEGUIMIENTO } = await import('../src/prospectos/seguimiento.js');
  const { fetchFn, llamadas } = falso((metodo, ruta) => {
    if (ruta.startsWith('/whatsapp/phoneNumbers')) return { status: 200, j: { items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] } };
    if (metodo === 'GET' && ruta === '/whatsapp/templates/waba1/seguimiento_propuesta/es_MX') return { status: 404, j: {} };
    if (metodo === 'POST' && ruta === '/whatsapp/templates') return { status: 200, j: { status: 'PENDING' } };
    return null;
  });
  const r = await m.configurarPlantillaExtra(PLANTILLA_SEGUIMIENTO, { fetchFn });
  assert.equal(r.creada, true);
  const post = llamadas.find((x) => x.metodo === 'POST' && x.ruta === '/whatsapp/templates');
  assert.equal(post.cuerpo.name, 'seguimiento_propuesta');
  assert.equal(post.cuerpo.category, 'MARKETING');
  assert.equal(llamadas.filter((x) => ['DELETE', 'PATCH', 'PUT'].includes(x.metodo)).length, 0);
});
