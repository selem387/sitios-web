import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.STRIPE_SECRET_KEY = 'sk_test_x';
delete process.env.PROSPECCION_DATABASE_URL;
const m = await import('../src/prospectos/stripe_config.js');

test('si ya existe el endpoint de Stripe no crea nada y solo reporta', async () => {
  const llamadas = [];
  const fetchFn = async (url, o) => { llamadas.push(o.method); return { ok: true, status: 200, json: async () => ({ data: [{ id: 'we_1', url: m.STRIPE_WEBHOOK_URL, enabled_events: ['checkout.session.completed'], status: 'enabled' }] }) }; };
  const r = await m.configurarStripe({ fetchFn });
  assert.equal(r.webhook.ya, true);
  assert.equal(r.webhook.tiene_checkout_completed, true);
  assert.deepEqual(llamadas, ['GET']);
});

test('sin base para guardar el secreto no crea el endpoint', async () => {
  const llamadas = [];
  const fetchFn = async (url, o) => { llamadas.push(o.method); return { ok: true, status: 200, json: async () => ({ data: [] }) }; };
  const r = await m.configurarStripe({ fetchFn });
  assert.match(r.error, /no se creó/);
  assert.deepEqual(llamadas, ['GET']);
  assert.ok(!JSON.stringify(m.resultadoStripe()).includes('whsec'));
});
