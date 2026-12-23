import test from 'node:test';
import assert from 'node:assert/strict';
import { comprobarCobro, encenderCobro, cuerpos } from '../src/mes/encender_cobro.js';
import { esReferenciaProspecto } from '../src/prospectos/vendedora.js';

const ahora = new Date('2026-12-23T18:00:00Z');
function falso({ live = true, monto = (c) => (c.mode === 'subscription' ? 0 : c.line_items[0].price_data.unit_amount), aviso = 'buena' } = {}) {
  const firmas = { validas: 3, invalidas: 0 }, abiertas = new Map(), cerradas = [];
  return { firmas, abiertas, cerradas, stripe: {
    crearSesion: async (c) => { const id = `cs_${abiertas.size + 1}`; abiertas.set(id, c); return { id }; },
    obtenerCheckout: async (id) => { const c = abiertas.get(id); return { id, livemode: live, currency: 'mxn', mode: c.mode, amount_total: monto(c), url: 'https://checkout.stripe.com/x' }; },
    vencerSesion: async (id) => { cerradas.push(id); if (aviso === 'buena') firmas.validas++; if (aviso === 'mala') firmas.invalidas++; },
  } };
}
test('abre un pago de cada plan, lo cierra sin cobrar y enciende solo si llegó el aviso', async () => {
  const f = falso(), cambios = [];
  const r = await encenderCobro({ ...f, ahora, mes: '2027-01', esperaMs: 20, paso: 5, cambiar: async (...a) => cambios.push(a) });
  assert.equal(r.ok, true); assert.deepEqual(r.planes.map((p) => p.plan), ['mes', 'trimestre', 'anio']); assert.equal(f.cerradas.length, 3);
  assert.deepEqual(cambios, [['cobro_planes', true]]);
});
test('si algo no cuadra se queda apagado y no deja pagos abiertos', async () => {
  for (const [o, motivo] of [[{ live: false }, /no es la real/], [{ monto: () => 100 }, /cobraría hoy/], [{ aviso: 'mala' }, /firma/], [{ aviso: 'ninguno' }, /llegaron 0 de 3/]]) {
    const f = falso(o), cambios = [], r = await encenderCobro({ ...f, ahora, mes: '2027-01', esperaMs: 10, paso: 5, cambiar: async (...a) => cambios.push(a) });
    assert.equal(r.ok, false); assert.match(r.motivo, motivo); assert.equal(f.cerradas.length, 3); assert.equal(cambios.length, 0);
  }
  const f = falso(); f.stripe.crearSesion = async () => { throw new Error('Invalid API Key'); };
  assert.match((await comprobarCobro({ ...f, ahora, esperaMs: 0 })).motivo, /Invalid API Key/);
});
test('es lo que ve un cliente, pero ningún aviso lo toma por un negocio', async () => {
  const l = await cuerpos({ ahora, mes: '2027-01' });
  assert.deepEqual(l.map((x) => x.cuerpo.line_items[0].price_data.unit_amount), [60000, 144000, 360000]);
  assert.ok(l[0].cuerpo.subscription_data.trial_period_days >= 30);
  for (const x of l) { assert.equal(esReferenciaProspecto(x.cuerpo.client_reference_id), false); assert.ok(!JSON.stringify(x.cuerpo).includes('negocio_id')); }
});
