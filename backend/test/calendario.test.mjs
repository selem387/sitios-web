// Calendario de publicaciones: datos, planes, página de muestra y (con PRUEBAS_PG_URL) el ciclo completo con Postgres.
process.env.NODE_ENV = 'test';
process.env.ENTREVISTA_API_KEY = 'clave-prueba';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
let base = null;
if (PG) {
  base = await (await import('./ayuda/pg.mjs')).basePropia('calendario');
  process.env.DATABASE_URL = base.url;
  process.env.ENTREVISTA_DB = base.db;
}
const { Hono } = await import('hono');
const cal = await import('../src/calendario/index.js');
const { paginaCalendario, colorLegible } = await import('../src/calendario/pagina.js');

const app = new Hono();
const sesiones = [];
const cobro = await import('../src/calendario/cobro.js');
cal.registerCalendarioRoutes(app, (h) => async (c) => {
  try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); }
}, { cobro: { crearSesion: async (cuerpo, llave) => { sesiones.push({ cuerpo, llave }); return { url: `https://checkout.stripe.com/${sesiones.length}` }; } } });
await new Promise((r) => setTimeout(r, 50));
after(async () => { if (base) { const { poolFor } = await import('../src/db.js'); await poolFor(base.db).end().catch(() => {}); await base.borrar(); } setTimeout(() => process.exit(), 200).unref(); });

const pub = (dia, extra = {}) => ({ dia, imagen: `https://x.mx/${dia}.jpg`, texto: `Texto ${dia}`, ...extra });
const datos = (extra = {}) => ({ referencia: 'entrevista:1:2027-02', negocio: 'Panadería <b>Sol</b>', mes: '2027-02', color: '#ffee00', publicaciones: [pub(2), pub(1, { video: 'https://x.mx/1.mp4' })], ...extra });

test('planes: $600 al mes, 3 meses $1,440 y 1 año $3,599 (5 pesos por publicación)', () => {
  assert.deepEqual(cal.PLANES.map((p) => [p.clave, p.total, p.al_mes, p.ahorro, p.por_publicacion]),
    [['mes', 600, 600, 0, 10], ['trimestre', 1440, 480, 360, 8], ['anio', 3599, 300, 3601, 5]]);
});

test('validar rechaza calendarios incompletos y ordena los días', () => {
  assert.deepEqual(cal.validar(datos()).publicaciones.map((p) => p.dia), [1, 2]);
  const falla = (x, re) => assert.throws(() => cal.validar(datos(x)), re);
  falla({ mes: '2027-13' }, /AAAA-MM/);
  falla({ negocio: ' ' }, /negocio/);
  falla({ publicaciones: [] }, /faltan/);
  falla({ publicaciones: [pub(29)] }, /no válido/);
  falla({ publicaciones: [pub(3), pub(3)] }, /repetido/);
  falla({ publicaciones: [pub(3, { texto: '' })] }, /texto/);
  falla({ publicaciones: [pub(3, { imagen: 'javascript:alert(1)' })] }, /imagen/);
  falla({ ligas_pago: { anio: 'http://x' } }, /liga de pago/);
});

test('la página escapa los datos del negocio y acomoda el mes', () => {
  const p = cal.validar(datos({ publicaciones: [pub(1, { texto: '</script><script>alert(1)</script>' })] }));
  const h = paginaCalendario({ ...p, token: 't' }, cal.PLANES);
  assert.ok(!h.includes('<b>Sol</b>'));
  assert.ok(!h.includes('</script><script>alert'));
  assert.match(h, /aria-label="lunes 1, ver imagen"/); // 1 de febrero de 2027 es lunes
  assert.equal((h.match(/class="dia vacio"/g) || []).length, 27);
  assert.ok(h.indexOf('Mes a mes') < h.indexOf('3 meses') && h.indexOf('3 meses') < h.indexOf('1 año'));
});

test('el color del negocio siempre deja leer el texto blanco', () => {
  const lum = (h) => h.slice(1).match(/../g).map((x) => { const s = parseInt(x, 16) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
  for (const c of ['#ffffff', '#ffee00', '#ff69b4', '#000000', null, 'x']) assert.ok(1.05 / (lum(colorLegible(c)) + 0.05) >= 4.5, String(c));
});

test('muestra: 30 publicaciones con todos sus archivos y textos que coinciden con el día', async () => {
  const e = await cal.ejemplo();
  assert.equal(e.publicaciones.length, 30);
  assert.equal(new Set(e.publicaciones.map((p) => p.texto)).size, 30);
  for (const p of e.publicaciones) for (const u of [p.imagen, p.video].filter(Boolean)) assert.equal((await app.request(u)).status, 200, u);
  const v = e.publicaciones.find((p) => p.video).video;
  const r = await app.request(v, { headers: { range: 'bytes=0-99' } });
  assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100);
  const h = await app.request('/calendario/ejemplo');
  assert.equal(h.status, 200); assert.equal(h.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal((await app.request('/calendario/muestra/..%2Findex.js')).status, 404);
});

test('sin clave no se crea; token desconocido da 404', async () => {
  assert.equal((await app.request('/calendario/v1', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await app.request('/calendario/corto')).status, 404);
});

test('ciclo completo con Postgres', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const pide = (ruta, cuerpo) => app.request(ruta, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': 'clave-prueba' }, body: JSON.stringify(cuerpo) });
  const uno = await (await pide('/calendario/v1', datos({ ligas_pago: { mes: 'https://pago.mx/mes' } }))).json();
  assert.match(uno.url, /\/calendario\/[\w-]{22}$/);
  const dos = await (await pide('/calendario/v1', datos({ negocio: 'Sol', ligas_pago: { mes: 'https://pago.mx/mes' } }))).json();
  assert.equal(dos.token, uno.token, 'la liga no cambia al actualizar');
  assert.match(await (await app.request(`/calendario/${uno.token}`)).text(), /Publicaciones de Sol/);
  const ev = (x) => pide(`/calendario/${uno.token}/evento`, x);
  await ev({ tipo: 'abierto' }); await ev({ tipo: 'dia', dia: 1 }); await ev({ tipo: 'dia', dia: 1 }); await ev({ tipo: 'planes' });
  assert.equal((await ev({ tipo: 'dia', dia: 20 })).status, 400);
  assert.equal((await ev({ tipo: 'plan', plan: 'gratis' })).status, 400);
  assert.deepEqual(await (await ev({ tipo: 'plan', plan: 'mes' })).json(), { ok: true, pago: 'https://pago.mx/mes' });
  assert.deepEqual(await (await ev({ tipo: 'plan', plan: 'anio' })).json(), { ok: true, pago: null });
  const c = await cal.leer(uno.token);
  assert.ok(c.abierto && c.planes_vistos && c.plan_elegido);
  assert.deepEqual(c.dias_vistos, [1]); assert.equal(c.plan, 'anio');
});

test('dos enlaces: el año a $3,599 (hasta 3 meses) y el de rescate a $3,600 (hasta 6 pagos de $600)', () => {
  const c = { token: 't'.repeat(22), negocio: 'Sol', entrevista_id: 'x' };
  const anio = cobro.cuerpoPago(c, cal.PLANES[2], { msi: true }), seis = cobro.cuerpoPago(c, cal.RESCATE, { msi: true });
  assert.deepEqual([anio, seis].map((x) => x.line_items[0].price_data.unit_amount), [359900, 360000]);
  for (const x of [anio, seis]) { assert.equal(x.mode, 'payment'); assert.equal(x.payment_method_options.card.installments.enabled, true); }
  assert.equal(cobro.cuerpoPago(c, cal.PLANES[1], { msi: true }).payment_method_options, undefined, '3 meses de servicio va sin plazos');
  assert.equal(cobro.cuerpoPago(c, cal.PLANES[2], { msi: false }).payment_method_options, undefined);
  assert.equal(cobro.ligaPagar({ ...c, entrevista_id: null }, 'anio'), null, 'sin a quién activar no se cobra');
  assert.equal(cobro.ligaPagar(c, 'anio6'), null, 'apagado mientras Stripe no esté configurado');
  const v = cal.validar(datos());
  assert.ok(!paginaCalendario({ ...v, token: 't' }, cal.PLANES).includes('sin intereses'));
  assert.match(paginaCalendario({ ...v, token: 't' }, cal.PLANES, { msi: true }), /hasta 3 meses sin intereses/);
});

test('eventos ajenos o sin pagar no activan nada', async () => {
  const ev = (o, type = 'checkout.session.completed') => cobro.procesarEventoCalendario({ type, data: { object: o } });
  assert.equal(await ev({ client_reference_id: 'sus_1' }), null);
  assert.equal(await ev({}), null);
  assert.ok((await ev({ client_reference_id: 'cal_x', payment_status: 'unpaid' })).ignorado);
  assert.ok((await ev({ client_reference_id: 'cal_x' }, 'checkout.session.expired')).ignorado);
});

test('pago del año de punta a punta con Postgres', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  process.env.PUBLICADOR_SERVICIO_CLAVE = 'svc'; process.env.CALENDARIO_MSI = '1';
  const db = await import('../src/entrevista/db.js'); await db.migrar();
  const crypto = await import('node:crypto');
  const e = await db.crear({ id: crypto.randomUUID(), usuario_id: 'u-cal', canal: 'web', metadata: {} });
  const { token } = await cal.guardar(datos({ referencia: 'pago', entrevista_id: e.id }));
  const ir = (x) => app.request(`/calendario/${token}/${x}`, { redirect: 'manual' });
  const elige = await (await app.request(`/calendario/${token}/evento`, { method: 'POST', body: JSON.stringify({ tipo: 'plan', plan: 'anio' }) })).json();
  assert.match(elige.pago, /\/pagar\/anio$/);
  sesiones.length = 0;
  for (const p of ['mes', 'trimestre', 'anio', 'anio6', 'anio6']) { const r = await ir(`pagar/${p}`); assert.equal(r.status, 303, p); assert.match(r.headers.get('location'), /^https:\/\/checkout\.stripe/); }
  assert.deepEqual(sesiones.map((s) => s.cuerpo.line_items[0].price_data.unit_amount), [60000, 144000, 359900, 360000, 360000]);
  assert.equal(sesiones[0].cuerpo.mode, 'subscription');
  assert.equal(sesiones[3].llave, sesiones[4].llave, 'dos toques, un solo pago');
  assert.match(await (await ir('listo')).text(), /confirmando tu pago/);

  const pedidos = [], avisos = [];
  const deps = { fetchFn: async (u, o) => { pedidos.push(JSON.parse(o.body)); return new Response(JSON.stringify({ cliente_id: crypto.randomUUID(), plan: { vigente_hasta: '2028-01-22T18:00:00Z' } })); }, avisar: async (id, t) => { avisos.push(t[0]); }, contratar: async () => {} };
  const ev = { type: 'checkout.session.completed', data: { object: { id: 'cs_1', client_reference_id: `cal_${token}`, payment_status: 'paid', currency: 'mxn', amount_total: 360000, metadata: { plan: 'anio6' } } } };
  await assert.rejects(cobro.procesarEventoCalendario(ev, { ...deps, fetchFn: async () => new Response('{}', { status: 500 }) }), /500/);
  assert.equal((await cal.leer(token)).pagado, null, 'si el publicador falla no queda pagado y Stripe reintenta');
  assert.equal((await cobro.procesarEventoCalendario(ev, deps)).plan, 'anio6');
  assert.ok((await cobro.procesarEventoCalendario(ev, deps)).repetido);
  assert.equal(pedidos.length, 1); assert.equal(pedidos[0].meses, 12); assert.equal(pedidos[0].referencia, 'stripe:cs_1');
  assert.equal(avisos.length, 1); assert.match(avisos[0], /\$3,600.*22 de enero de 2028/);
  assert.equal((await db.obtener(e.id)).brief.suscripcion_publicacion.meses, 12);
  assert.match(await (await ir('listo')).text(), /Pago recibido/);
  assert.match(await (await ir('pagar/anio')).text(), /ya está pagado/);
  assert.equal(sesiones.length, 5, 'pagado: no se abre otro cobro');
  delete process.env.CALENDARIO_MSI;
});
