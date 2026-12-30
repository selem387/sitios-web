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
cal.registerCalendarioRoutes(app, (h) => async (c) => {
  try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); }
});
after(async () => { if (base) { const { poolFor } = await import('../src/db.js'); await poolFor(base.db).end().catch(() => {}); await base.borrar(); } setTimeout(() => process.exit(), 200).unref(); });

const pub = (dia, extra = {}) => ({ dia, imagen: `https://x.mx/${dia}.jpg`, texto: `Texto ${dia}`, ...extra });
const datos = (extra = {}) => ({ referencia: 'entrevista:1:2027-02', negocio: 'Panadería <b>Sol</b>', mes: '2027-02', color: '#ffee00', publicaciones: [pub(2), pub(1, { video: 'https://x.mx/1.mp4' })], ...extra });

test('planes: $600 al mes, 3 meses $1,350 (7.50 por publicación) y 1 año $3,600 (5 pesos)', () => {
  assert.deepEqual(cal.PLANES.map((p) => [p.clave, p.total, p.al_mes, p.ahorro, p.por_publicacion]),
    [['mes', 600, 600, 0, 10], ['trimestre', 1350, 450, 450, 7.5], ['anio', 3600, 300, 3600, 5]]);
});

test('el plan de 3 meses se lee $1,350 y $7.50, con los centavos completos, en la página y en el pago de prueba', async () => {
  const { peso } = await import('../src/prospectos/oferta.js'), P = await import('../src/calendario/pagina.js'), t = cal.planDe('trimestre'), c = { ...cal.validar(datos()), token: 'x' };
  assert.deepEqual([t.total, t.por_publicacion, t.con_regalo.al_mes, 1440, 600, 300].map(peso), ['$1,350', '$7.50', '$337.50', '$1,440', '$600', '$300']);
  assert.deepEqual([cal.planDe('anio').con_regalo.al_mes, cal.planDe('anio').total].map(peso), ['$277', '$3,600'], 'el de 1 año queda igual');
  const h = P.paginaPlan(c, cal.PLANES, {}); assert.match(h, /<b>\$1,350<\/b> en un solo pago[\s\S]*Son 4 meses a \$337\.50 cada uno\./); assert.doesNotMatch(h, /1,440|\$360|337\.5 /);
  assert.match(P.paginaPagoPrueba(c, t), /\$1,350/);
});

test('una sola red: $300 al mes, aparte de los tres planes y debajo de ellos', async () => {
  assert.deepEqual(cal.UNA_RED.map((p) => [p.clave, p.red, p.total, p.meses, p.por_publicacion]), [['una_facebook', 'facebook', 300, 1, 10], ['una_instagram', 'instagram', 300, 1, 10]]);
  assert.equal(cal.planDe('una_instagram').nombre, 'Una sola red, Instagram'); assert.equal(cal.planDe('una_tiktok'), null); assert.equal(cal.planDe('anio').total, 3600);
  for (const h of [await (await app.request('/calendario/ejemplo/plan')).text(), await (await app.request('/calendario/ejemplo')).text()]) {
    const tarjetas = h.match(/<div class="planes">.*?<\/article><\/div>/s)[0];
    assert.deepEqual([...tarjetas.matchAll(/data-plan="(\w+)"/g)].map((x) => x[1]), ['anio', 'trimestre', 'mes']); assert.doesNotMatch(tarjetas, /\$300\b|sola red/);
    const una = h.match(/<details class="unared"[^>]*>.*?<\/details>/s)[0];
    assert.ok(h.indexOf('class="unared"') > h.indexOf('class="planes"')); assert.doesNotMatch(una, /<details[^>]* open/, 'cerrada: la abre quien piense que es mucho');
    assert.match(una, /<summary>¿\$600 al mes es mucho por ahora\?<\/summary>/); assert.doesNotMatch(una.match(/<summary>.*?<\/summary>/)[0], /300/);
    assert.match(una, /una sola red por \$300 al mes.*Pagas \$300 hoy y \$300 cada mes\. Cancelas cuando quieras\./s); assert.doesNotMatch(una, /desde|ustedes/i);
    assert.deepEqual([...una.matchAll(/data-plan="(\w+)"[^>]*>([^<]+)</g)].map((x) => [x[1], x[2]]), [['una_facebook', 'Solo en Facebook'], ['una_instagram', 'Solo en Instagram']]);
  }
  assert.equal(((await (await app.request('/calendario/ejemplo')).text()).match(/id="una-red"/g) || []).length, 0, 'ahí los planes salen dos veces: sin id repetido');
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
  // El que más conviene va primero (23-dic-2026), en la página y en la ventana.
  assert.deepEqual([...h.matchAll(/<h3>(1 año|3 meses|Mes a mes)/g)].map((x) => x[1]), ['1 año', '3 meses', 'Mes a mes', '1 año', '3 meses', 'Mes a mes']);
  assert.match(h, /Tu febrero ya está hecho\. Solo falta publicarlo\./);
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

test('revisión del equipo: logo y nombre, ventana con flechas en el título; la del negocio no cambia de encabezado', () => {
  const base = { ...cal.validar(datos({ negocio: 'Restaurante Los Almendros de la Calle Sesenta', logo: 'https://x.mx/l.png' })), token: 't' }, pinta = (o, x = {}) => paginaCalendario({ ...base, ...x }, cal.PLANES, o);
  const eq = pinta({ equipo: true, operador: true, espera: true, revisa: { faltan: [1, 2] } }), neg = pinta({});
  assert.match(eq, /<body class="deequipo revisa">/); assert.match(eq, /class="quien"><img [^>]*><span>Restaurante Los Almendros/); assert.match(neg, /<body>/); assert.doesNotMatch(neg, /class="quien"><img [^>]*><span>/);
  assert.match(pinta({ equipo: true, operador: true, revisa: { faltan: [] } }, { logo: null }), /class="quien"><span>/);
  assert.match(eq, /class="tope dias"><button[^>]*ant"[^]*id="fecha"[^]*sig"/); assert.match(eq, /'Publicación del '\+p\.fecha/); assert.match(eq, /'Modificar texto'[^]*'Modificar video'/);
  assert.doesNotMatch(eq, /[Rr]ehacer esta|mándala rehacer/); assert.match(eq, /El video se está regenerando\./);
  assert.equal((eq.match(/<video/g) || []).length, 0, 'los videos no se cargan de entrada'); assert.match(eq, /'touchend'/);
  assert.match(eq, /toca "Aprobar"/); assert.doesNotMatch(eq, /Está bien|Revisada/); assert.match(eq, /Terminar y mostrárselas al negocio/); assert.equal((pinta({ equipo: true, operador: true, revisa: { faltan: [1] } }).match(/marca aprobada">Aprobada/g) || []).length, 1);
  new Function(eq.match(/<script>([^]*)<\/script>/)[1]); // el guion de la página compila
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

test('adelanto (faltan videos): el equipo ve foto, texto y lo que dirá; el negocio todavía no', { skip: !PG }, async () => {
  const guion = { formato: 'Cine', cierre: 'Ven. Ven hoy.', escenas: [{ pantalla: '*Hola* tú', voz: 'Hola a ti.' }] };
  const { token } = await cal.guardar(datos({ referencia: 'prospecto:zz11zz:2027-02', publicaciones: [pub(1, { video: 'https://x.mx/1.mp4' }), pub(2, { adelanto: guion })] }));
  const de = await app.request(`/calendario/${token}`), h = await de.text();
  assert.match(h, /casi listas/); assert.doesNotMatch(h, /Texto 2|Hola a ti/);
  const eq = await (await app.request(`/calendario/${token}?eq=1`)).text();
  assert.match(eq, /1 de 2 videos hechos/); assert.match(eq, /Hola a ti\./); assert.match(eq, /"pantalla":"Hola tú"/);
  for (const r of ['pagar/mes', 'listo', 'redes']) assert.equal((await app.request(`/calendario/${token}/${r}`)).status, 409, r);
  const manda = (r, b) => app.request(`/calendario/${token}/${r}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.equal((await manda('decidir', { dia: 1, que: 'aprobar' })).status, 409);
  assert.deepEqual(await (await manda('evento', { tipo: 'plan', plan: 'mes' })).json(), { ok: true });
  const c = await cal.leer(token); assert.equal(c.plan, null); assert.equal(c.abierto, null);
  await cal.guardar(datos({ referencia: 'prospecto:zz11zz:2027-02', publicaciones: [pub(1, { video: 'https://x.mx/1.mp4' }), pub(2, { video: 'https://x.mx/2.mp4' })] }));
  assert.match(await (await app.request(`/calendario/${token}`)).text(), /Tu febrero ya está listo/, 'la misma liga, ya completa');
});
