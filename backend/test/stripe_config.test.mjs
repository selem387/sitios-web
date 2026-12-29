import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.STRIPE_SECRET_KEY = 'sk_test_x';
delete process.env.PROSPECCION_DATABASE_URL;
const m = await import('../src/prospectos/stripe_config.js');

test('si ya existe el endpoint de Stripe con todos sus eventos no crea nada y solo reporta', async () => {
  const llamadas = [];
  const fetchFn = async (url, o) => { llamadas.push(o.method); return { ok: true, status: 200, json: async () => ({ data: [{ id: 'we_1', url: m.STRIPE_WEBHOOK_URL, enabled_events: m.STRIPE_EVENTOS, status: 'enabled' }] }) }; };
  const r = await m.configurarStripe({ fetchFn });
  assert.equal(r.webhook.ya, true);
  assert.equal(r.webhook.tiene_checkout_completed, true);
  assert.deepEqual(llamadas, ['GET']);
});

test('si al endpoint existente le faltan eventos, se agregan sin quitar los que tiene (15-dic-2026)', async () => {
  const llamadas = [];
  const fetchFn = async (url, o) => {
    llamadas.push([o.method, url.split('/v1')[1], o.body ? [...new URLSearchParams(o.body).values()] : null]);
    if (o.method === 'POST') return { ok: true, status: 200, json: async () => ({ enabled_events: [...new URLSearchParams(o.body).values()] }) };
    return { ok: true, status: 200, json: async () => ({ data: [{ id: 'we_1', url: m.STRIPE_WEBHOOK_URL, enabled_events: ['checkout.session.completed', 'invoice.paid'], status: 'enabled' }] }) };
  };
  const r = await m.configurarStripe({ fetchFn });
  assert.equal(llamadas[1][0], 'POST');
  assert.equal(llamadas[1][1], '/webhook_endpoints/we_1');
  assert.ok(llamadas[1][2].includes('invoice.paid'));
  assert.ok(llamadas[1][2].includes('customer.subscription.deleted'));
  assert.ok(r.webhook.eventos.includes('customer.subscription.deleted'));
});

test('sin base para guardar el secreto no crea el endpoint', async () => {
  const llamadas = [];
  const fetchFn = async (url, o) => { llamadas.push(o.method); return { ok: true, status: 200, json: async () => ({ data: [] }) }; };
  const r = await m.configurarStripe({ fetchFn });
  assert.match(r.error, /no se creó/);
  assert.deepEqual(llamadas, ['GET']);
  assert.ok(!JSON.stringify(m.resultadoStripe()).includes('whsec'));
});

test('un error de Stripe se guarda con su código, sin el texto (se ve sin contraseña, 29-dic-2026)', async () => {
  const err = console.error, dicho = []; console.error = (...a) => dicho.push(a.join(' '));
  try { await m.configurarStripe({ fetchFn: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'Invalid API Key provided: sk_live_xx' } }) }) }); } finally { console.error = err; }
  assert.equal(m.resultadoStripe().error, 'listar 401'); assert.ok(!JSON.stringify(m.resultadoStripe()).includes('sk_live')); assert.equal(dicho.length, 1);
});
