// Descargar una publicación, de punta a punta con Postgres (PRUEBAS_PG_URL): a quién se le ofrece, quién puede y qué archivo sale.
// El publicador está simulado; si algo intenta salir a internet, la prueba lo ve.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
test('Descargar una publicación', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('descargar');
  Object.assign(process.env, { NODE_ENV: 'test', PUBLIC_URL: 'https://api.prueba', URL_CLIENTES: 'https://websites.timewins.ai', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PROSPECCION_GHL_EMBUDO: '0' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios(); await (await import('../src/prospectos/recorrido.js')).migrarRecorrido();
  const C = await import('../src/calendario/index.js'), V = await import('../src/mes/venta.js'); await V.migrarVenta();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  const V3 = 'https://publicador.timewins.ai/media/tres.mp4', pub = (dia, x = {}) => ({ dia, imagen: `https://api.prueba/chat/archivos/f-${dia}.jpg`, video: `https://publicador.timewins.ai/media/${dia}.mp4`, texto: `Texto ${dia}`, ...x });
  const PUBS = [pub(1), pub(2, { video: null }), pub(3, { video: V3 }), pub(4, { video: 'https://otro.mx/4.mp4' }), pub(5)];
  const poner = async (folio, { anuncio = true, agencia = null, revisado = true, recorrido = null, pubs = PUBS, fotos_dueno = {}, pago = null } = {}) => {
    const id = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, estado, token, anuncio_en, agencia, recorrido, pago_estado) VALUES ($1,$2,'cafeteria','anuncio','Café Ñandú','construido',$3,$4,$5,$6,$7) RETURNING id`, [`g${folio}`, folio, `tok${folio}`, anuncio ? new Date() : null, agencia && JSON.stringify(agencia), recorrido && JSON.stringify(recorrido), pago])).rows[0].id;
    const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: 'Café Ñandú', mes: '2027-01', publicaciones: pubs, flotante: true, inicio: '2026-12-31' });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en, flotante, inicio, fotos_dueno) VALUES ($1,'2027-01','listo',$2,$3,now(),$4,true,'2026-12-31',$5)`, [id, JSON.stringify(pubs), token, revisado ? new Date() : null, JSON.stringify(fotos_dueno)]);
    return token;
  };
  const { Hono } = await import('hono'), pedidos = [], app = new Hono();
  let contesta = null;
  const bajar = async (u, o) => { pedidos.push(String(u)); if (contesta) return contesta(u, o); const v = /\.mp4$/.test(String(u)), b = `archivo de ${u}`; return new Response(b, { headers: { 'content-type': v ? 'video/mp4' : 'image/jpeg', 'content-length': String(b.length) } }); };
  C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { bajar, mira: async (c) => ({ operador: false, equipo: c.req.query('eq') === '1' }), mismoSitio: () => true });
  const ver = async (token, eq = '') => (await app.request(`/calendario/${token}${eq}`)).text(), pide = (token, dia, resto = '', o) => app.request(`/calendario/${token}/descargar/${dia}${resto}`, o);
  const suyo = await poner('anun11');

  await t.test('el negocio del anuncio tiene los botones, también en la vista del equipo; los demás no, ni pueden bajar', async () => {
    for (const eq of ['', '?eq=1']) assert.match(await ver(suyo, eq), /class="elegir lleno baja"[^]*Copiar texto/);
    const { token: suelto } = await C.guardar({ referencia: 'entrevista:1:2027-01', negocio: 'Sol', mes: '2027-01', publicaciones: PUBS });
    for (const [k, token] of Object.entries({ frio: await poner('frio11', { anuncio: false }), cliente: await poner('clie11', { anuncio: false, pago: 'pagado' }), agencia: await poner('agen11', { agencia: { id: 1, nombre: 'Agencia' } }), suelto, ejemplo: 'ejemplo' })) for (const eq of ['', '?eq=1']) {
      const h = await ver(token, eq); assert.match(h, /id="ver"/, k); assert.doesNotMatch(h, /Copiar texto|descargar/, k);
      const r = await pide(token, 1, eq); assert.equal(r.status, 404, k); assert.match(r.headers.get('content-type'), /text\/html/);
    }
    assert.deepEqual(pedidos, []);
  });
  await t.test('entrega el archivo de ese día y ninguno más, con su nombre', async () => {
    const r = await pide(suyo, 3); assert.equal(r.status, 200); assert.equal(await r.text(), `archivo de ${V3}`);
    assert.deepEqual(['content-type', 'content-disposition', 'content-length', 'cache-control', 'x-robots-tag'].map((k) => r.headers.get(k)), ['video/mp4', 'attachment; filename="cafe-nandu-dia-3.mp4"', String(`archivo de ${V3}`.length), 'no-store', 'noindex, nofollow']);
    const f = await pide(suyo, 2); assert.equal(f.headers.get('content-disposition'), 'attachment; filename="cafe-nandu-dia-2.jpg"'); assert.equal(await f.text(), 'archivo de https://api.prueba/chat/archivos/f-2.jpg');
    assert.equal((await pide(suyo, 1, '?eq=1')).status, 200);
    const h = await pide(suyo, 1, '', { method: 'HEAD' }); assert.equal(h.status, 200); assert.equal(await h.text(), '');
  });
  await t.test('día o liga que no existen, y otra dirección en la petición', async () => {
    pedidos.length = 0;
    for (const d of ['6', '0', '99', '-1', '1.5', 'uno', '1e0', '001', '%31%20', encodeURIComponent(V3), '..%2F..%2Fplan']) assert.equal((await pide(suyo, d)).status, 404, d);
    for (const x of ['x'.repeat(22), 'corto', `${suyo}x`]) assert.equal((await pide(x, 1)).status, 404);
    assert.deepEqual(pedidos, []);
    const r = await pide(suyo, 1, `?url=${encodeURIComponent('https://malo.mx/x.mp4')}&video=https://malo.mx/x.mp4`); assert.equal(r.status, 200); await r.text();
    assert.deepEqual(pedidos, ['https://publicador.timewins.ai/media/1.mp4']);
    // Un calendario con un archivo de otro dominio: se ve, pero por aquí no se trae.
    assert.equal((await pide(suyo, 4)).status, 502); assert.equal(pedidos.length, 1);
  });
  await t.test('si el archivo ya no está o el publicador no contesta, lo dice y deja regresar', async () => {
    contesta = async () => new Response('no', { status: 404 });
    const r = await pide(suyo, 1), h = await r.text(); assert.equal(r.status, 404); assert.match(h, /Ese archivo ya no está/); assert.ok(h.includes(`href="/calendario/${suyo}"`)); assert.equal(r.headers.get('content-disposition'), null);
    contesta = async () => { throw new TypeError('fetch failed'); };
    const s = await pide(suyo, 1, '?eq=1'), g = await s.text(); assert.equal(s.status, 502); assert.match(g, /Vuelve a intentarlo/); assert.ok(g.includes(`href="/calendario/${suyo}?eq=1"`)); assert.doesNotMatch(g, /publicador|fetch/);
    contesta = null;
  });
  await t.test('si todavía no las puede ver, tampoco bajarlas; el equipo sí, menos la que no tiene su video', async () => {
    const espera = await poner('espe11', { revisado: false }); pedidos.length = 0;
    const r = await pide(espera, 1); assert.equal(r.status, 409); assert.match(await r.text(), /casi listas/); assert.deepEqual(pedidos, []); assert.equal((await pide(espera, 1, '?eq=1')).status, 200);
    const casi = await poner('casi11', { pubs: [pub(1), pub(2, { video: null, adelanto: { formato: 'x', escenas: [], cierre: 'y' } })] });
    assert.equal((await pide(casi, 1)).status, 409); assert.equal((await pide(casi, 1, '?eq=1')).status, 200); assert.equal((await pide(casi, 2, '?eq=1')).status, 404);
  });
  await t.test('se baja la misma que se ve: con fotos nuevas sin revisar, el negocio la de antes y el equipo la nueva', async () => {
    const token = await poner('foto11', { fotos_dueno: { previas: { 1: { video: 'https://publicador.timewins.ai/media/antes.mp4', imagen: 'https://api.prueba/chat/archivos/antes.jpg', texto: 'Antes' } } } });
    assert.match(await (await pide(token, 1)).text(), /antes\.mp4/); assert.match(await (await pide(token, 1, '?eq=1')).text(), /media\/1\.mp4/);
    await C.decidir(suyo, { dia: 3, que: 'texto', texto: 'Texto corregido' }, { por: 'equipo' }); assert.match(await ver(suyo), /"texto":"Texto corregido"/, 'el que se copia es el corregido');
  });
  await t.test('quien las ve antes de elegir su página solo baja las 30 que ve, y bajar no cuenta como nada', async () => {
    const { token } = await C.guardar({ referencia: 'prospecto:pagi11:2027-01', negocio: 'Café', mes: '2027-01', publicaciones: [pub(1), pub(31)] });
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, anuncio_en, recorrido) VALUES ('gpagi11','pagi11','cafeteria','anuncio','Café','tokpagi',now(),$1)`, [JSON.stringify({ pedido_en: new Date().toISOString() })]);
    assert.equal((await pide(token, 1)).status, 200); assert.equal((await pide(token, 31)).status, 404); assert.equal((await pide(token, 31, '?eq=1')).status, 200);
    const c = await C.leer(suyo), m = (await q(`SELECT m.* FROM prospeccion.meses m WHERE m.calendario=$1`, [suyo])).rows[0];
    assert.deepEqual([c.abierto, c.dias_vistos, c.planes_vistos, m.abierto_en, m.visto_en, m.dias_vistos], [null, [], null, null, null, 0]);
  });
  await t.test('nada salió a internet', () => assert.deepEqual(salio, []));
});
