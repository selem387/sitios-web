import test from 'node:test';
import assert from 'node:assert/strict';
import { comprobarCobro, comprobarUnaRedUnaVez, encenderCobro, encenderCobroUnaVez, cuerpos } from '../src/mes/encender_cobro.js';
import { esReferenciaProspecto } from '../src/prospectos/vendedora.js';

const ahora = new Date('2026-12-23T18:00:00Z');
function falso({ live = true, monto = (c) => (c.subscription_data?.trial_period_days ? 0 : c.line_items[0].price_data.unit_amount), aviso = 'buena' } = {}) {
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
  assert.deepEqual(l.map((x) => x.cuerpo.line_items[0].price_data.unit_amount), [60000, 135000, 360000]);
  assert.equal(l[0].cuerpo.subscription_data.trial_period_days, undefined, 'mes a mes se cobra hoy');
  for (const x of l) { assert.equal(esReferenciaProspecto(x.cuerpo.client_reference_id), false); assert.ok(!JSON.stringify(x.cuerpo).includes('negocio_id')); }
});

test('se enciende una sola vez: si no pasa se intenta en el siguiente arranque, y si luego se apaga a mano no se vuelve a prender', async () => {
  const config = new Map(); let veces = 0, pasa = false;
  const q = async (sql, v = []) => {
    if (/^INSERT/.test(sql.trim())) { if (!config.has(v[0])) config.set(v[0], v[1]); return { rows: [] }; }
    if (/^SELECT 1/.test(sql.trim())) return { rows: config.has(v[0]) ? [{}] : [] };
    return { rows: [] };
  };
  const encender = async (o) => { veces++; assert.equal(o.mes, '2027-01'); return { ok: pasa }; };
  assert.equal((await encenderCobroUnaVez({ q, encender, mes: '2027-01' })).ok, false); assert.equal(config.size, 0);
  pasa = true; assert.equal((await encenderCobroUnaVez({ q, encender, mes: '2027-01' })).ok, true);
  assert.equal(await encenderCobroUnaVez({ q, encender, mes: '2027-01' }), null); assert.equal(veces, 2);
});

test('una sola red: con el cobro encendido se comprueba una vez que Stripe abre $300, sin cobrar ni tocar interruptores', async () => {
  const f = falso(), config = new Map(), dicho = []; let cobra = false, veces = 0, pasa = false;
  const q = async (sql, v = []) => {
    if (/^INSERT/.test(sql.trim())) { config.set(v[0], v[1]); return { rows: [] }; }
    if (/clave = ANY/.test(sql)) return { rows: cobra ? [{ clave: 'auto_cobro_planes', valor: 'si' }] : [] };
    return { rows: /^SELECT 1/.test(sql.trim()) && config.has(v[0]) ? [{}] : [] };
  };
  const { UNA_RED } = await import('../src/calendario/index.js');
  const r = await comprobarCobro({ ...f, ahora, esperaMs: 20, paso: 5, de: UNA_RED });
  assert.equal(r.ok, true); assert.deepEqual(r.planes.map((p) => p.plan), ['una_facebook', 'una_instagram']);
  assert.deepEqual([...f.abiertas.values()].map((c) => [c.mode, c.line_items[0].price_data.unit_amount]), [['subscription', 30000], ['subscription', 30000]]); assert.equal(f.cerradas.length, 2);
  for (const c of f.abiertas.values()) { assert.equal(esReferenciaProspecto(c.client_reference_id), false); assert.ok(!JSON.stringify(c).includes('negocio_id')); }
  const una = () => comprobarUnaRedUnaVez({ q, log: (x) => dicho.push(x), comprobar: async (o) => { veces++; assert.equal(o.de, UNA_RED); return { ok: pasa }; } });
  assert.equal(await una(), null, 'con el cobro apagado no abre nada'); assert.equal(veces, 0);
  cobra = true; assert.equal((await una()).ok, false); assert.equal(config.size, 0, 'si no pasa, se intenta en el siguiente arranque'); assert.match(dicho[0], /NO pasó/);
  pasa = true; assert.equal((await una()).ok, true); assert.equal(await una(), null); assert.equal(veces, 2); assert.deepEqual([...config.keys()], ['una_red_comprobada']);
});

test('3 meses a $1,350: se comprueba una vez que Stripe pide eso, por el camino del cliente, y no cambia a quien ya pagó $1,440', async () => {
  const { comprobarTrimestreUnaVez, conTrimestre } = await import('../src/mes/encender_cobro.js');
  const config = new Map(), dicho = [], sqls = []; let cobra = false, pasa = false, veces = 0, hay = null;
  const q = async (sql, v = []) => {
    sqls.push(sql.trim());
    if (/^INSERT/.test(sql.trim())) { config.set(v[0], v[1]); return { rows: [] }; }
    if (/clave = ANY/.test(sql)) return { rows: cobra ? [{ clave: 'auto_cobro_planes', valor: 'si' }] : [] };
    if (/plan_clave='trimestre'/.test(sql)) return { rows: [{ folio: 'viejo1', pago_estado: 'liga_enviada', pago_sesion: 'cs_1' }, { folio: 'viejo2', pago_estado: 'pagado', pago_sesion: null, plan_hasta: '2027-04-28' }] };
    return { rows: /^SELECT 1/.test(sql.trim()) && config.has(v[0]) ? [{}] : [] };
  };
  const stripe = { obtenerCheckout: async (id) => { assert.equal(id, 'cs_1'); return { status: 'open', amount_total: 144000 }; } };
  assert.deepEqual(await conTrimestre({ q, stripe }), [{ folio: 'viejo1', estado: 'liga_enviada', liga: 'open', monto: 1440, hasta: null }, { folio: 'viejo2', estado: 'pagado', liga: null, monto: null, hasta: '2027-04-28' }]);
  const una = () => comprobarTrimestreUnaVez('f', '2027-01', { q, buscar: async () => hay, clientes: () => conTrimestre({ q, stripe }), log: (...x) => dicho.push(x.join(' ')), comprobar: async (c, o) => { veces++; assert.equal(c, hay); assert.deepEqual(o.de.map((p) => [p.clave, p.total]), [['trimestre', 1350]]); return [{ ok: pasa, hoy: pasa ? 1350 : 1440, url: 'https://checkout.stripe.com/x' }]; } });
  assert.equal(await una(), null, 'con el cobro apagado no abre nada'); assert.equal(veces, 0);
  cobra = true; assert.equal(await una(), null, 'sin calendario no se da por comprobado'); assert.equal(config.size, 0);
  hay = { token: 't' }; assert.equal((await una()).ok, false); assert.equal(config.size, 0); assert.match(dicho.at(-1), /NO pasó/);
  pasa = true; assert.equal((await una()).ok, true); assert.match(dicho.at(-1), /Stripe pide 1350/); assert.equal(await una(), null); assert.equal(veces, 2);
  assert.deepEqual([...config.keys()], ['trimestre_1350_comprobado']); assert.ok(!sqls.some((x) => /UPDATE|DELETE/.test(x.replace(/ON CONFLICT[\s\S]*/, ''))), 'no toca a ningún negocio');
});
