// Avisos de Stripe por la ruta real /pagos/stripe/webhook, con Postgres (PRUEBAS_PG_URL): firma, repetidos, tipos desconocidos,
// referencias ajenas (lo que falló del 23 al 29-dic-2026) y errores nuestros. Datos inventados; nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const PG = process.env.PRUEBAS_PG_URL, SECRETO = 'whsec_inventado';
test('Avisos de Stripe', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('avisos');
  process.env.NODE_ENV = 'test'; process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  process.env.STRIPE_WEBHOOK_SECRET = SECRETO; process.env.STRIPE_SECRET_KEY = 'sk_test_inventada';
  for (const k of ['AVISOS_EQUIPO_EMAIL', 'PUBLICADOR_SERVICIO_CLAVE', 'YCLOUD_API_KEY']) delete process.env[k];
  const fetchReal = globalThis.fetch, dicho = [], consola = { warn: console.warn, error: console.error };
  globalThis.fetch = async (u) => { throw new Error(`sin internet: ${u}`); };
  console.warn = (...a) => dicho.push(a.join(' ')); console.error = (...a) => dicho.push(a.map((x) => x?.message || String(x)).join(' '));
  const { Hono } = await import('hono');
  const db = await import('../src/entrevista/db.js'), sc = await import('../src/prospectos/stripe_config.js');
  await db.migrar();
  const app = new Hono();
  (await import('../src/entrevista/index.js')).registerEntrevistaRoutes(app, (f) => async (c) => c.json(await f(c)));
  t.after(async () => {
    globalThis.fetch = fetchReal; Object.assign(console, consola);
    setTimeout(() => process.exit(), 300).unref();
  });

  const firmar = (cuerpo, { secreto = SECRETO, ts = Math.floor(Date.now() / 1000) } = {}) => `t=${ts},v1=${crypto.createHmac('sha256', secreto).update(`${ts}.${cuerpo}`).digest('hex')}`;
  const mandar = async (ev, { firma, ...o } = {}) => {
    const cuerpo = JSON.stringify(ev), r = await app.request('/pagos/stripe/webhook', { method: 'POST', body: cuerpo, headers: { 'stripe-signature': firma ?? firmar(cuerpo, o) } });
    return { codigo: r.status, ...(await r.json()) };
  };
  const sesion = (type, object) => ({ id: `evt_${crypto.randomBytes(4).toString('hex')}`, object: 'event', type, data: { object: { id: 'cs_x', object: 'checkout.session', ...object } } });
  const comprobacion = (plan) => sesion('checkout.session.expired', { client_reference_id: `comprobacion_${plan}`, payment_status: 'unpaid', metadata: { comprobacion: '1', plan } });

  await t.test('las ligas de comprobación cerradas sin pagar se contestan 200 y no avisan a nadie', async () => {
    for (const p of ['mes', 'trimestre', 'anio', 'calendario', 'una_facebook', 'una_instagram']) assert.deepEqual(await mandar(comprobacion(p)), { codigo: 200, ignorado: 'comprobacion' });
    assert.equal(dicho.length, 0);
  });
  await t.test('firma inválida, vencida, incompleta o de otro secreto: 400 y no se procesa', async () => {
    const antes = { ...sc.firmas }, ev = comprobacion('mes');
    assert.equal((await mandar(ev, { firma: 't=1,v1=abc' })).codigo, 400);
    assert.equal((await mandar(ev, { firma: '' })).codigo, 400);
    assert.equal((await mandar(ev, { secreto: 'whsec_otro' })).codigo, 400);
    assert.equal((await mandar(ev, { ts: Math.floor(Date.now() / 1000) - 3600 })).codigo, 400);
    assert.equal(sc.firmas.invalidas, antes.invalidas + 4); assert.equal(sc.firmas.validas, antes.validas);
  });
  await t.test('tipo de aviso desconocido: 200 e ignorado', async () => {
    assert.equal((await mandar({ id: 'evt_1', type: 'payout.paid', data: { object: { id: 'po_1', object: 'payout' } } })).codigo, 200);
    assert.deepEqual(await mandar(sesion('checkout.session.algo_nuevo', { client_reference_id: crypto.randomUUID() })), { codigo: 200, ignorado: 'checkout.session.algo_nuevo' });
  });
  const anotados = async () => (await db.q('SELECT count(*)::int n FROM pagos_sin_reconocer')).rows[0].n;
  await t.test('un pago que no es de nadie: 200, anotado y avisado una sola vez aunque se repita', async () => {
    await (await import('../src/prospectos/db.js')).q('CREATE SCHEMA IF NOT EXISTS prospeccion');
    await (await import('../src/prospectos/db.js')).q('CREATE TABLE IF NOT EXISTS prospeccion.negocios (id serial PRIMARY KEY, nombre text)');
    const u = crypto.randomUUID();
    for (const [ref, motivo, metadata = {}] of [['otro_producto_7', 'referencia ajena'], ['pag_noesuuid', 'referencia ajena'], ['sus_noesuuid', 'sin entrevista', { tipo: 'publicacion', entrevista_id: 'noesuuid' }], ['comprobacion_mes', 'referencia ajena', { comprobacion: '1' }],
      [undefined, 'sin compra_id'], [u, 'sin compra'], [`pag_${u}`, 'no existe'], [`sus_${u}`, 'sin entrevista'], ['pro_999', 'sin negocio'], ['pro_99999999999', 'referencia ajena']]) {
      dicho.length = 0;
      const antes = await anotados(), ev = sesion('checkout.session.completed', { id: `cs_${ref}`, client_reference_id: ref, payment_status: 'paid', amount_subtotal: 500000, amount_total: 500000, currency: 'mxn', metadata, customer_details: { email: 'persona@ejemplo.com' } });
      for (const vez of [1, 2]) { const r = await mandar(ev); assert.equal(r.codigo, 200, `${ref} ${vez}`); assert.equal(r.sin_reconocer, true, ref); if (ref !== 'sus_noesuuid') assert.equal(r.ignorado || r.error, motivo); }
      assert.equal(await anotados(), antes + 1, ref);
      assert.equal(dicho.filter((x) => /aviso equipo.*Pago sin reconocer.*\$5,000 MXN/.test(x)).length, 1, ref);
      assert.ok(!dicho.join().includes('persona@'), 'sin datos de la persona');
    }
    assert.equal(await (await import('../src/entrevista/aviso_stripe.js')).pagosSinReconocer(), 10);
    // Cobros que no cuadran (moneda o monto): tampoco se pierden en silencio.
    for (const [id, s, motivo] of [['cs_usd', { client_reference_id: 'pro_999', currency: 'usd', amount_total: 60000 }, /^moneda$/], ['cs_poco', { client_reference_id: `pag_${u}`, currency: 'mxn', amount_subtotal: 100, amount_total: 100 }, /^cobro no válido: subtotal/]]) {
      const r = await mandar(sesion('checkout.session.completed', { id, payment_status: 'paid', ...s })); assert.equal(r.sin_reconocer, true); assert.match(r.ignorado, motivo);
    }
    assert.equal(await anotados(), 12);
  });
  await t.test('si no se pudo anotar ese pago es 500, no se da por atendido', async () => {
    await db.q('ALTER TABLE pagos_sin_reconocer RENAME TO pagos_x');
    try { assert.equal((await mandar(sesion('checkout.session.completed', { client_reference_id: 'otro_8', payment_status: 'paid', amount_total: 100, currency: 'mxn' }))).codigo, 500); } finally { await db.q('ALTER TABLE pagos_x RENAME TO pagos_sin_reconocer'); }
  });
  await t.test('los pagos de clientes de verdad nunca se toman por ajenos', async () => {
    const { esAjeno } = await import('../src/entrevista/aviso_stripe.js'), u = crypto.randomUUID();
    for (const s of [{ client_reference_id: 'pro_12' }, { client_reference_id: `pag_${u}` }, { client_reference_id: `sus_${u}` }, { client_reference_id: u }, { client_reference_id: u.toUpperCase() }, { client_reference_id: 'x', metadata: { compra_id: u } }]) assert.equal(esAjeno(sesion('checkout.session.completed', s)), false, JSON.stringify(s));
    // Por la ruta: el de una página queda pagado; el de una suscripción y el de un prospecto llegan a su módulo (aquí truenan por falta de publicador y de columnas: 500, no ignorado).
    const x = await db.crear({ id: u, usuario_id: 'web-pagina', canal: 'web' }), antes = await anotados();
    const p = { payment_status: 'paid', amount_subtotal: 500000, amount_total: 500000, currency: 'mxn' };
    assert.equal((await mandar(sesion('checkout.session.completed', { ...p, client_reference_id: `pag_${x.id}` }))).ok, true);
    assert.equal((await db.obtener(x.id)).brief.pago_pagina.estado, 'pagado');
    assert.equal((await mandar(sesion('checkout.session.completed', { ...p, client_reference_id: `sus_${x.id}`, metadata: { plan: 'diario' } }))).codigo, 500);
    await (await import('../src/prospectos/db.js')).q(`INSERT INTO prospeccion.negocios (id, nombre) VALUES (12, 'Inventado')`);
    assert.equal((await mandar(sesion('checkout.session.completed', { ...p, client_reference_id: 'pro_12' }))).codigo, 500);
    assert.equal(await anotados(), antes);
  });

  const e = await db.crear({ id: crypto.randomUUID(), usuario_id: 'web-prueba', canal: 'web' }), compra = crypto.randomUUID();
  await db.q(`INSERT INTO dominios_compras (id, entrevista_id, dominio, estado, titularidad, precio) VALUES ($1,$2,'ejemplo-inventado.com','pago_pendiente','iaprop','{"total_mxn":300}')`, [compra, e.id]);
  const estado = async () => (await db.q('SELECT estado, cobrado_centavos FROM dominios_compras WHERE id=$1', [compra])).rows[0];
  const pago = sesion('checkout.session.completed', { client_reference_id: compra, payment_status: 'paid', amount_total: 30000, currency: 'mxn', payment_intent: 'pi_x', metadata: { compra_id: compra } });

  await t.test('error nuestro (la base falla): 500 para que Stripe reintente, y el reintento sí registra el pago', async () => {
    await db.q('ALTER TABLE dominios_compras RENAME TO dominios_compras_x');
    assert.equal((await mandar(pago)).codigo, 500);
    await db.q('ALTER TABLE dominios_compras_x RENAME TO dominios_compras');
    assert.equal((await estado()).estado, 'pago_pendiente');
    assert.deepEqual(await mandar(pago), { codigo: 200, ok: true });
    assert.equal((await estado()).cobrado_centavos, 30000); assert.notEqual((await estado()).estado, 'pago_pendiente');
  });
  await t.test('el mismo aviso repetido no se registra dos veces', async () => {
    const avisos = async () => (await db.q(`SELECT count(*)::int n FROM avisos WHERE evento='dominio_pagado'`)).rows[0].n, antes = await avisos();
    assert.equal(antes, 1);
    assert.deepEqual(await mandar(pago), { codigo: 200, ok: true, repetido: true });
    assert.equal(await avisos(), 1);
  });
  await t.test('suscripción: si falla la base es 500, no "sin entrevista"', async () => {
    const baja = { id: 'evt_2', type: 'customer.subscription.deleted', data: { object: { id: 'sub_x', object: 'subscription', metadata: { tipo: 'publicacion', entrevista_id: crypto.randomUUID() } } } };
    assert.deepEqual(await mandar(baja), { codigo: 200, ignorado: 'sin entrevista' });
    await db.q('ALTER TABLE entrevistas RENAME TO entrevistas_x');
    try { assert.equal((await mandar(baja)).codigo, 500); } finally { await db.q('ALTER TABLE entrevistas_x RENAME TO entrevistas'); }
    baja.data.object.metadata.entrevista_id = 'noesuuid';
    assert.deepEqual(await mandar(baja), { codigo: 200, ignorado: 'sin entrevista' });
  });
  await t.test('el aviso propio pasa por la ruta real, contesta 200 y no se cuenta como de Stripe', async () => {
    const antes = sc.firmas.validas, fetchFn = (u, o) => app.request(new URL(u).pathname, o);
    assert.deepEqual(await sc.avisoPropio({ fetchFn }), { ok: true, codigo: 200 }); assert.equal(sc.firmas.validas, antes);
    assert.deepEqual(await sc.avisoPropio({ fetchFn, ahora: 0 }), { ok: false, codigo: 400 });
  });
});

test('avisos sin entregar: junta las páginas, solo lee y solo cuenta', async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_inventada';
  const { sinEntregar } = await import('../src/prospectos/stripe_config.js'), pedidas = [];
  const ev = (id, type, metadata) => ({ id, type, data: { object: { metadata, customer_details: { email: 'persona@ejemplo.com' } } } });
  const fetchFn = async (u, o) => { pedidas.push([o.method, u]); return { ok: true, status: 200, json: async () => (u.includes('starting_after') ? { has_more: false, data: [ev('evt_3', 'checkout.session.completed', {})] } : { has_more: true, data: [ev('evt_1', 'checkout.session.expired', { comprobacion: '1' }), ev('evt_2', 'invoice.payment_failed', null)] }) }; };
  const r = await sinEntregar({ fetchFn });
  assert.deepEqual(r, { total: 3, de_comprobacion: 1, con_pago: 1, tipos: { 'checkout.session.expired': 1, 'invoice.payment_failed': 1, 'checkout.session.completed': 1 } });
  assert.ok(pedidas.every(([m]) => m === 'GET')); assert.match(pedidas[1][1], /starting_after=evt_2/);
  assert.match((await sinEntregar({ fetchFn: async () => ({ ok: false, status: 401, json: async () => ({ error: { message: 'no' } }) }) })).error, /^eventos 401$/);
});
