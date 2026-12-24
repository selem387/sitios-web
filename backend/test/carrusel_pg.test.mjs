// Carrusel de portadas de punta a punta con Postgres real (PRUEBAS_PG_URL; en CI hay uno): la operadora aprueba, el botón aparece solo
// cuando ya aprobó páginas y publicaciones, lo manda a un negocio y se mide. YCloud y las capturas son falsos: no sale nada.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
test('Carrusel de portadas: candados, envío de uno en uno, baja y medición', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('carrusel');
  Object.assign(process.env, { DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: 'https://yc.test', RENDER_URL: 'https://render.test' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), A = await import('../src/prospectos/automaticos.js'), C = await import('../src/prospectos/carrusel.js');
  const M = await import('../src/prospectos/carrusel_medicion.js'), R = await import('../src/prospectos/rutas.js'), W = await import('../src/prospectos/whatsapp.js');
  await N.migrarNegocios();

  const original = globalThis.fetch, enviados = [], capturas = [], ajenos = [];
  let meta = 'PENDING', falla = null, estado = { status: 'sent' };
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (u, o = {}) => {
    u = String(u?.url || u);
    if (u === 'https://render.test/v1/captura') { const b = JSON.parse(o.body); capturas.push(b); return json({ url: `https://render.test/files/${b.url.split('/').pop()}.png` }); }
    if (u.startsWith('https://yc.test/whatsapp/phoneNumbers')) return json({ items: [{ phoneNumber: '+525535753914', wabaId: 'w1', qualityRating: 'GREEN' }] });
    if (u.startsWith('https://yc.test/whatsapp/templates/')) return json({ status: meta, qualityRating: 'GREEN' });
    if (u.endsWith('/whatsapp/messages/sendDirectly')) { if (falla) { const f = falla; falla = null; return f(); } enviados.push(JSON.parse(o.body)); return json({ id: `yc-${enviados.length}` }); }
    if (u.startsWith('https://yc.test/whatsapp/messages/')) return json(estado);
    ajenos.push(u); throw new Error('sin internet en la prueba');
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); });

  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}`, url: `https://x.example/${i}` })));
  const pubs = (k) => JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, estado: i < k ? 'lista' : 'video' })));
  const alta = async (folio, nombre, { listas = 30, operadora = null } = {}) => {
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, operadora) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5,$6) RETURNING id`, [`g-${folio}`, folio, nombre, `tok-${folio}`, ops, operadora])).rows[0];
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en) VALUES ($1,'2027-01',$2,$3,$4,now())`, [id, listas === 30 ? 'listo' : 'videos', pubs(listas), `cal-${folio}`]);
    return id;
  };
  const revisadas = (id) => q(`UPDATE prospeccion.meses SET revisado_en=now(), revisado_por='yesica' WHERE negocio_id=$1`, [id]);
  const { Hono } = await import('hono');
  const app = new Hono(), cuenta = { email: 'equipo@intiviso.com', operador: 'general', ids: [], id: 'x' };
  N.registrarNegocios(app, async () => ({ cuenta }));
  app.all('/p/*', (c) => R.atender(c, c.req.path, '', null));
  const o = { host: 'websites.timewins.ai', origin: 'https://websites.timewins.ai' };
  const uno = async (f) => (await (await app.request('/negocios/datos', { headers: o })).json()).items.find((x) => x.f === f);
  const post = async (f, a) => (await app.request(`/negocios/${f}/${a}`, { method: 'POST', headers: o })).json();

  const idA = await alta('aaaa11', 'Café Tres Relojes'), idB = await alta('bbbb11', 'Fonda Pérez'), idC = await alta('cccc11', 'De Blanca', { operadora: 'blanca.banderasrogel95@gmail.com' });
  await alta('dddd11', 'A Medias', { listas: 12 });

  await t.test('apagado no aparece ni se manda, aunque todo esté aprobado', async () => {
    assert.equal((await post('aaaa11', 'aprobar')).ok, true); await revisadas(idA); meta = 'APPROVED';
    assert.equal((await uno('aaaa11')).carr, undefined);
    assert.match((await post('aaaa11', 'carrusel')).motivo, /apagado/);
    assert.equal(enviados.length, 0);
  });
  await t.test('encendido: aparece solo cuando están aprobadas las páginas y las 30 publicaciones', async () => {
    await q(`UPDATE prospeccion.meses SET revisado_en=NULL WHERE negocio_id=$1`, [idA]); await post('aaaa11', 'quitar-aprobacion');
    await A.cambiar('carrusel', true);
    assert.match((await post('aaaa11', 'carrusel')).motivo, /falta aprobar sus páginas/);
    await post('aaaa11', 'aprobar');
    assert.equal((await uno('aaaa11')).e, 'listos'); assert.equal((await uno('aaaa11')).carr, undefined, 'faltan sus publicaciones');
    assert.match((await post('aaaa11', 'carrusel')).motivo, /falta aprobar sus 30 publicaciones/);
    await post('dddd11', 'aprobar'); await q(`UPDATE prospeccion.meses SET revisado_en=now() WHERE calendario='cal-dddd11'`);
    assert.match((await post('dddd11', 'carrusel')).motivo, /van en 12 de 30/);
    await post('cccc11', 'aprobar'); await revisadas(idC);
    assert.equal((await uno('cccc11')).carr, undefined); assert.match((await post('cccc11', 'carrusel')).motivo, /TimeWins/);
    assert.equal(enviados.length, 0); assert.equal(capturas.length, 0);
    await revisadas(idA);
    const a = await uno('aaaa11'); assert.equal(a.carr.n, 6); assert.match(a.carr.texto, /^Hola, equipo de Café Tres Relojes\. Soy Yesica/);
  });
  await t.test('la portada se puede fotografiar y no cuenta como visita', async () => {
    const r = await app.request('/p/aaaa11/portada/2'); assert.equal(r.status, 200);
    const h = await r.text(); assert.match(h, /Café Tres Relojes/); assert.match(h, /src="\/p\/aaaa11\/2\?vista=1"/);
    for (const x of ['/p/aaaa11/portada/9', '/p/zzzz99/portada/1', '/p/aaaa11/portada/x']) assert.equal((await app.request(x)).status, 404, x);
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.clics`)).rows[0].c, 0);
  });
  let codigo;
  await t.test('YCloud lo rechaza: no queda como enviado y se puede volver a intentar', async () => {
    falla = () => json({ error: { message: 'mal' } }, 400);
    assert.match((await post('aaaa11', 'carrusel')).motivo, /no lo aceptó/);
    assert.equal((await uno('aaaa11')).e, 'listos'); assert.ok((await uno('aaaa11')).carr);
  });
  await t.test('se manda a ese negocio y a nadie más, una sola vez', async () => {
    capturas.length = 0;
    const [r, r2] = await Promise.all([post('aaaa11', 'carrusel'), post('aaaa11', 'carrusel')]);
    assert.equal([r, r2].filter((x) => x.ok).length, 1, 'doble toque: uno solo'); assert.equal(enviados.length, 1);
    const e = enviados[0]; assert.equal(e.to, '+529991234567'); assert.equal(e.template.name, 'propuesta_portadas_6');
    const cards = e.template.components[1].cards; assert.equal(cards.length, 6);
    codigo = cards[0].components[2].parameters[0].text.split('/')[1]; assert.match(codigo, /^[a-z0-9]{7}$/);
    assert.equal(cards[3].components[2].parameters[0].text, `aaaa11/${codigo}/4`);
    assert.ok(capturas.every((c) => c.selector === '#portada' && c.ancho === 1200 && /\/p\/aaaa11\/portada\/[1-6]$/.test(c.url)));
    assert.equal((await uno('aaaa11')).e, 'enviados');
    assert.match((await post('aaaa11', 'carrusel')).motivo, /./); assert.equal(enviados.length, 1);
    const n = (await q(`SELECT recorrido, revision_estado, wa_carrusel FROM prospeccion.negocios WHERE id=$1`, [idA])).rows[0];
    assert.ok(n.recorrido.pedido_en, 'al elegir página ve sus publicaciones'); assert.deepEqual(n.wa_carrusel, [1, 2, 3, 4, 5, 6]);
    assert.equal((await uno('bbbb11')).e, 'revisar');
  });
  await t.test('sin respuesta de YCloud no se manda dos veces', async () => {
    await post('bbbb11', 'aprobar'); await revisadas(idB);
    falla = () => { throw new Error('se acabó el tiempo'); };
    assert.match((await post('bbbb11', 'carrusel')).motivo, /no se sabe si salió/);
    assert.match((await post('bbbb11', 'carrusel')).motivo, /ya se le escribió/); assert.equal(enviados.length, 1);
  });
  await t.test('se mide: entregado, leído, abrió, respondió y baja; el tope detiene la prueba', async () => {
    assert.deepEqual(await M.pasadaMedicion(), { revisados: 1 }); estado = { status: 'read' }; await M.pasadaMedicion();
    assert.deepEqual(await M.pasadaMedicion(), { revisados: 0 }, 'ya leído no se vuelve a preguntar');
    const agente = { 'user-agent': 'Mozilla/5.0 (iPhone) Safari', 'x-forwarded-for': '1.2.3.4' };
    assert.equal((await app.request(`/p/aaaa11/${codigo}/abierta`, { method: 'POST', headers: agente })).status, 204);
    const deps = { atender: async () => ({ respuestas: [] }), avisar: async () => {}, clasificar: async () => ({ tema: 'pagina' }), segundoPlano: (f) => { deps.fin = f(); } };
    const llega = async (body, wamid) => { await W.entrante({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { wamid, from: '+529991234567', type: 'text', text: { body } } }, deps); await deps.fin; };
    await q(`UPDATE prospeccion.envios SET destino='529990000000' WHERE negocio_id=$1`, [idB]);
    await llega('Me gustó la 2', 'w1'); await llega('BAJA', 'w2');
    assert.equal((await q(`SELECT baja FROM prospeccion.negocios WHERE id=$1`, [idA])).rows[0].baja, true);
    const x = M.resumen(await M.filasMedicion());
    assert.deepEqual([x.enviados, x.entregados, x.leidos, x.abrieron, x.respondieron, x.bajas, x.otros_fallos], [1, 1, 1, 1, 1, 1, 1]);
    assert.equal(JSON.parse((await q(`SELECT valor FROM prospeccion.config WHERE clave='carrusel_calidad'`)).rows[0].valor).numero, 'GREEN');
    const idE = await alta('eeee11', 'La Siguiente'); await post('eeee11', 'aprobar'); await revisadas(idE);
    assert.ok((await uno('eeee11')).carr); await (await import('../src/prospectos/arranque.js')).ponerAjuste('carrusel_tope', 2);
    assert.equal((await uno('eeee11')).carr, undefined); assert.match((await post('eeee11', 'carrusel')).motivo, /tope de 2/);
    assert.equal(enviados.length, 1);
  });
  await t.test('el botón pregunta antes de mandar', async () => {
    const js = await (await import('node:fs/promises')).readFile(new URL('../src/prospectos/negocios/cliente.js', import.meta.url), 'utf8');
    assert.match(js, /data-portadas=/); assert.match(js, /¿Mandárselo a/); assert.doesNotMatch(js, /data-hace="carrusel"/);
  });
  assert.equal(C.PLANTILLAS_A_META, false);
});
