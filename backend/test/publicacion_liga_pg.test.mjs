// La muestra del 30-dic-2026 de punta a punta con Postgres (PRUEBAS_PG_URL): las tarjetas, la página de cada publicación, "Ver mis páginas web",
// "No me interesa publicar en redes sociales", y el envío único al celular de Sebastián. YCloud y las capturas son falsos: no sale nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Tarjetas con publicaciones y la página que abren', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('pubsliga'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'pl-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: 'https://yc.test', PROSPECCION_WEBHOOK_CLAVE: 'clave', RENDER_URL: 'https://render.test', PROSPECCION_GHL_EMBUDO: '0' });
  delete process.env.TELEGRAM_REVISION_TOKEN;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora(); await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), M = await import('../src/prospectos/carrusel_publicaciones.js'), L = await import('../src/prospectos/publicacion_liga.js'), C = await import('../src/calendario/index.js'), G = await import('../src/prospectos/ligas.js'), R = await import('../src/prospectos/rutas.js'), pdb = await import('../src/prospectos/db.js');
  const { SEBASTIAN } = await import('../src/prospectos/reporte_diario.js'), P = await import('../src/mes/prueba.js');
  await N.migrarNegocios(); await (await import('../src/prospectos/whatsapp.js')).migrarWhatsapp(); await (await import('../src/prospectos/recorrido.js')).migrarRecorrido(); await (await import('../src/prospectos/carrusel.js')).migrarCarrusel();

  const original = globalThis.fetch, enviados = [], fotos = []; let falla = null, estado = 'delivered';
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (u, o = {}) => {
    u = String(u?.url || u);
    if (u === 'https://render.test/v1/captura') { fotos.push(JSON.parse(o.body)); return json({ url: `https://render.test/files/${fotos.length}.png` }); }
    if (u.startsWith('https://yc.test/whatsapp/messages/yc-')) return json({ status: estado });
    if (!u.endsWith('/whatsapp/messages/sendDirectly')) throw new Error(`sin internet en la prueba: ${u}`);
    if (falla) { const f = falla; falla = null; return f(); }
    enviados.push(JSON.parse(o.body)); return json({ id: `yc-${enviados.length}` });
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const pubs = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i + 1}.jpg`, video: i % 7 === 3 ? null : `https://x.mx/${i + 1}.mp4`, texto: `Frase del día ${i + 1} <b>rica</b>.\n\nMás texto.\n\n#Algo`, estado: 'lista' }));
  const alta = async (folio, nombre, { x = {}, mes = true, revisado = true } = {}) => {
    const dir = path.join(datos, 'propuestas', `tok-${folio}`); await fs.mkdir(dir, { recursive: true });
    for (const l of 'ABCDEF') await fs.writeFile(path.join(dir, `${l}.html`), `<!doctype html><html><head></head><body><h1>${nombre} ${l}</h1></body></html>`);
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, propuestas_aprobadas_en) VALUES ($1,$1,'restaurante','Mérida',$2,'9991110001','construido',$3,$4,now()) RETURNING id`, [folio, nombre, `tok-${folio}`, JSON.stringify([...'ABCDEF'].map((l) => ({ letra: l, nombre: `Diseño ${l}` })))]))[0];
    let token = null;
    if (mes) { ({ token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: nombre, mes: '2027-01', color: '#aa3311', publicaciones: pubs, flotante: true }));
      await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, flotante, revisado_en) VALUES ($1,'2027-01','listo',$2,$3,now(),true,$4)`, [id, JSON.stringify(pubs), token, revisado ? new Date() : null]); }
    for (const [c, v] of Object.entries(x)) await q(`UPDATE prospeccion.negocios SET ${c}=$2 WHERE id=$1`, [id, v]);
    return { id, token };
  };
  const neg = async (id) => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0], clics = (id, tipo) => q('SELECT * FROM prospeccion.clics WHERE negocio_id=$1 AND tipo=$2 ORDER BY id', [id, tipo]);
  const { Hono } = await import('hono'), app = new Hono(); for (const x of ['/p/*', '/r/*']) app.all(x, (c) => R.atender(c, c.req.path, '', null));
  let quien = { email: 'selem@x.mx', operador: 'general' };
  M.registrarMuestra(app, async (c) => (quien ? { cuenta: quien } : { res: c.redirect('/entrar') }), { mismoSitio: () => true }); R.registerProspectosRoutes(app);
  C.registerCalendarioRoutes(app, (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); }, { mira: async (c) => ({ equipo: c.req.query('eq') === '1', operador: false }) });
  const ve = async (r, h = {}) => { const x = await app.request(r, { headers: { 'user-agent': 'iPhone', ...h } }); return { s: x.status, a: x.headers.get('location'), t: await x.text() }; };
  const manda = async (r, cuerpo = null, h = {}) => { const x = await app.request(r, { method: 'POST', headers: { 'user-agent': 'iPhone', ...(cuerpo ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...h }, body: cuerpo && new URLSearchParams(cuerpo).toString() }); return { s: x.status, a: x.headers.get('location'), t: await x.text() }; };

  await t.test('la página: los dos botones arriba, la publicación, y abajo el que no quiere redes', async () => {
    const { id } = await alta('pubaa1', 'Café <Luna>'), codigo = await G.crearCodigo({ id }, { canal: 'whatsapp' }), h = (await ve(`/p/pubaa1/${codigo}/ver/5`)).t;
    const orden = ['Ver las 30 publicaciones', 'Ver mis páginas web', 'Publicación 5 de 30', 'https://x.mx/5.mp4', 'Frase del día 5 &lt;b&gt;rica&lt;/b&gt;', 'No me interesa publicar en redes sociales'].map((s) => h.indexOf(s));
    assert.ok(orden.every((x) => x > 0), String(orden)); assert.deepEqual([...orden].sort((a, b) => a - b), orden); assert.doesNotMatch(h, /Café <Luna>|undefined|null/);
    assert.match((await ve(`/p/pubaa1/${codigo}/ver/4`)).t, /<img src="https:\/\/x\.mx\/4\.jpg"/, 'sin video, su foto');
    // Pedir la página no cuenta: cuenta cuando la tiene a la vista. Dos veces seguidas es una.
    assert.equal((await clics(id, 'ver')).length, 0); assert.equal((await manda(`/p/pubaa1/${codigo}/ver/5`)).s, 204); await manda(`/p/pubaa1/${codigo}/ver/5`); await manda(`/p/pubaa1/${codigo}/ver/4`);
    assert.equal((await clics(id, 'ver')).length, 1); assert.deepEqual((await clics(id, 'ver_publicacion')).map((x) => [x.opcion, x.codigo]), [[5, codigo], [4, codigo]]);
    const m = (await q('SELECT dias_vistos, abierto_en FROM prospeccion.meses WHERE negocio_id=$1', [id]))[0]; assert.equal(m.dias_vistos, 2); assert.equal(m.abierto_en, null, 'ver una no es haber abierto las 30');
    // Los dos botones llevan a donde dicen.
    const c = await manda('/r/pubaa1/primero', { que: 'publicaciones' }); assert.match(c.a, /\/calendario\/[\w-]{22}$/);
    const p = await ve(`/p/pubaa1/${codigo}/paginas`); assert.equal(p.a, `/p/pubaa1/${codigo}?elegir=1`); assert.match((await ve(p.a)).t, /Te hicimos varias opciones de página web/);
  });

  await t.test('sin publicaciones a la vista, un día que no existe o un código ajeno: nunca una página rota', async () => {
    await alta('pubbb1', 'Sin mes', { mes: false }); assert.equal((await ve('/p/pubbb1/ver/3')).a, '/p/pubbb1');
    await alta('pubbb2', 'Sin revisar', { revisado: false }); assert.equal((await ve('/p/pubbb2/ver/3')).a, '/p/pubbb2'); assert.equal((await ve('/p/pubbb2/tarjeta/3')).s, 404);
    assert.equal((await ve('/p/pubaa1/ver/31')).a, '/p/pubaa1'); assert.equal((await ve('/p/noexiste/ver/3')).s, 404); assert.equal((await ve('/p/pubaa1/bcd2345/ver/3')).s, 200);
  });

  await t.test('el equipo y los robots no cuentan ni deciden por el negocio', async () => {
    const { id } = await alta('pubcc1', 'Café Tres');
    await manda('/p/pubcc1/ver/2', null, { cookie: 'tw_eq=1' }); await manda('/p/pubcc1/ver/2', null, { 'user-agent': 'WhatsApp/2.23' }); await manda('/p/pubcc1/sin-redes', {}, { cookie: 'tw_eq=1' });
    assert.equal((await clics(id, 'ver_publicacion')).length, 0); assert.equal((await clics(id, 'sin_redes')).length, 0); assert.ok(!(await neg(id)).recorrido?.sin_redes_en);
    assert.doesNotMatch((await ve('/p/pubcc1/ver/2', { cookie: 'tw_eq=1' })).t, /action="\/r\/pubcc1\/primero"/);
    // Con ?eq=1 y sin cookie: lo que manda esa página lleva el eq y tampoco cuenta.
    const h = (await ve('/p/pubcc1/ver/2?eq=1')).t; assert.match(h, /fetch\(location\.pathname\+location\.search/); assert.match(h, /action="\/p\/pubcc1\/sin-redes\?eq=1"/); assert.match(h, /href="[^"]+\/calendario\/[\w-]{22}\?eq=1"/); await manda('/p/pubcc1/ver/2?eq=1'); await manda('/p/pubcc1/sin-redes?eq=1', {});
    // El código de otro negocio, o uno de prueba.
    const ajeno = await G.crearCodigo({ id: (await q(`SELECT id FROM prospeccion.negocios WHERE folio='pubaa1'`))[0].id }, { canal: 'whatsapp' }), prueba = await G.crearCodigo({ id }, { canal: 'prueba' });
    for (const k of [ajeno, prueba]) { await manda(`/p/pubcc1/${k}/ver/3`); await manda(`/p/pubcc1/${k}/sin-redes`, {}); }
    await ve(`/p/pubcc1/${ajeno}`); assert.equal((await ve(`/p/pubcc1/${ajeno}/paginas`)).a, `/p/pubcc1/${ajeno}?elegir=1`); await ve(`/p/pubcc1/${ajeno}?elegir=1`); await manda('/p/pubcc1/sin-redes', {}, { 'user-agent': 'facebookexternalhit/1.1' });
    assert.equal((await q('SELECT * FROM prospeccion.clics WHERE negocio_id=$1', [id])).length, 0); assert.equal((await q('SELECT dias_vistos FROM prospeccion.meses WHERE negocio_id=$1', [id]))[0].dias_vistos, 0); assert.ok(!(await neg(id)).recorrido?.sin_redes_en);
  });

  await t.test('no le interesan las redes: queda anotado, no es baja, ve sus páginas y su dominio sin planes, y puede cambiar de idea', async () => {
    const { id } = await alta('pubdd1', 'Café Cuatro'); assert.equal((await ve('/p/pubdd1/sin-redes')).a, '/p/pubdd1', 'abrir la liga no decide nada');
    const r = await manda('/p/pubdd1/sin-redes', {}); assert.equal(r.a, '/p/pubdd1?elegir=1'); await manda('/p/pubdd1/sin-redes', {});
    let n = await neg(id); assert.ok(n.recorrido.sin_redes_en); assert.equal(n.baja, false); assert.equal((await clics(id, 'sin_redes')).length, 1);
    const h = (await ve(r.a)).t; assert.match(h, /Entendido, sin publicaciones en redes/); assert.match(h, /Después escoges tu dominio\./); assert.doesNotMatch(h, /30 publicaciones|tu plan/i); assert.match(h, /Sí quiero ver mis publicaciones/);
    // Vuelve a abrir su liga: sus páginas, no la pregunta ni las publicaciones.
    assert.match((await ve('/p/pubdd1')).t, /Entendido, sin publicaciones/);
    // Ve otra tarjeta por curiosidad: no cambia lo que dijo.
    await manda('/p/pubdd1/ver/6'); assert.match((await ve('/p/pubdd1')).t, /Entendido, sin publicaciones/);
    assert.equal((await manda('/r/pubdd1/elegir/2')).a, '/r/pubdd1/dominio'); assert.doesNotMatch((await ve('/r/pubdd1/dominio')).t, /publicaciones, y lo renovamos|Tu plan/);
    const f = await manda('/r/pubdd1/dominio', { despues: '1' }); assert.equal(f.a, '/r/pubdd1/tuyo'); const fin = (await ve(f.a)).t; assert.match(fin, /te escribe por WhatsApp/); assert.doesNotMatch(fin, /Elegir mi plan/);
    assert.ok(!(await neg(id)).recorrido.pubs_en, 'no dice que vio las 30');
    assert.match((await import('../src/mes/venta.js')).paraFicha({ ...(await neg(id)), mes_pub: await (await import('../src/mes/venta.js')).mesDe(await neg(id)) }, { ahora: new Date() }).estado, /^No le interesa publicar en redes\. Eligió su página/);
    // Desde otra tarjeta, "Ver las 30" también le quita eso; y en la del dominio, el botón es para cambiar de idea.
    const tj = (await ve('/p/pubdd1/ver/7')).t; assert.match(tj, /action="\/r\/pubdd1\/primero"><input type="hidden" name="que" value="publicaciones">/); assert.match(tj, /href="\/p\/pubdd1\/paginas">Ver mis páginas web/); assert.match((await ve('/r/pubdd1/dominio')).t, /Sí quiero ver mis publicaciones/);
    await new Promise((ok) => setTimeout(ok, 150)); const av = (await q('SELECT texto FROM prospeccion.avisos_operadora WHERE negocio_id=$1 ORDER BY id', [id])).map((x) => x.texto); assert.match(av[0], /No es baja/); assert.match(av.join('\n'), /eligió su página \(la opción 2\).*escríbele tú/s);
    // Cambia de idea.
    assert.match((await manda('/r/pubdd1/primero', { que: 'publicaciones' })).a, /\/calendario\//); n = await neg(id); assert.equal(n.recorrido.sin_redes_en, null); assert.equal(n.opcion_elegida, 2, 'conserva su página'); assert.match((await ve('/r/pubdd1/tuyo')).t, /Elegir mi plan/);
  });

  await t.test('quien ya contrató: ve sus páginas, sin botones para elegir otra ni el de no querer redes', async () => {
    const { id } = await alta('pubee1', 'Café Cinco'); await manda('/r/pubee1/primero', { que: 'pagina' }); await manda('/r/pubee1/elegir/1'); await q(`UPDATE prospeccion.negocios SET pago_estado='pagado' WHERE id=$1`, [id]);
    const h = (await ve('/p/pubee1/ver/3')).t; assert.doesNotMatch(h, /No me interesa publicar|action="\/r\//); const l = await ve('/p/pubee1/paginas'); assert.equal(l.a, '/p/pubee1?elegir=1'); const p = (await ve(l.a)).t; assert.match(p, /Tus páginas web/); assert.match(p, /Verla completa/); assert.doesNotMatch(p, /Me gusta esta|elige la que|\/baja\//);
    await manda('/p/pubee1/sin-redes', {}); assert.ok(!(await neg(id)).recorrido.sin_redes_en);
  });

  await t.test('las tarjetas: texto y botón dentro de lo que admite WhatsApp, y la imagen con la publicación', async () => {
    assert.equal(M.TARJETAS, 5); for (const b of M.BOTONES) assert.ok(b.length <= 20, b);
    assert.equal(M.textoPrimero('Café Luna'), 'Hola, equipo de Café Luna. Soy Yesica, de Intiviso. Les hicimos 30 publicaciones con video para su Facebook e Instagram, con su propio contenido, y una página web que las reúne. Díganos qué les parecen. Si no les interesa, nos avisan y no les volvemos a escribir.');
    assert.equal(M.frase('Sí, son camarones. Y sí, van en la hamburguesa.\n\nSalteados'), 'Sí, son camarones. Y sí, van en la hamburguesa.'); assert.equal(M.frase(`${'Corta. '.repeat(8)}${'larga '.repeat(20)}`).at(-1), '.'); assert.equal(M.textoTarjeta(pubs[4]), 'Publicación 5 de 30, con video.'); assert.equal(M.textoTarjeta(pubs[3]), 'Publicación 4 de 30.'); assert.ok(M.frase('palabra '.repeat(60)).length <= 91);
    assert.deepEqual(M.escoger(pubs, 5).map((p) => p.dia), [1, 2, 3, 5, 6], 'primero las que tienen video');
    const h = (await ve('/p/pubaa1/tarjeta/5')).t; assert.match(h, /https:\/\/x\.mx\/5\.jpg/); assert.match(h, /Publicación 5 de 30/); assert.match(h, /Frase del día 5 &lt;b&gt;rica/); assert.match(h, /id="portada"/);
    // La página del equipo está en otro dominio y la enseña en un recuadro.
    assert.match((await app.request('/p/pubaa1/tarjeta/5')).headers.get('content-security-policy'), /frame-ancestors 'self' https:\/\/websites\.timewins\.ai;/);
  });

  // El original que se copia para las pruebas.
  await alta(P.ORIGEN, 'Mare Que Burger');
  const otra = await P.empezar({ email: 'prueba.hola' }, SEBASTIAN);

  await t.test('la muestra: solo la cuenta general la ve, y sin haber escrito él antes no sale', async () => {
    quien = { email: 'yesica@x.mx', operador: 'operador' }; assert.equal((await ve('/negocios/muestra')).s, 404); assert.equal((await manda('/negocios/muestra')).s, 404); quien = null; assert.equal((await ve('/negocios/muestra')).a, '/entrar');
    quien = { email: 'selem@x.mx', operador: 'general' }; const h = (await ve('/negocios/muestra')).t;
    assert.match(h, /Hola, equipo de Mare Que Burger\. Soy Yesica/); assert.equal((h.match(/class="tj"/g) || []).length, 5); assert.equal((h.match(/Ver mis páginas web<\/a>/g) || []).length, 5); assert.match(h, /primero hay que escribirle a Intiviso/); assert.doesNotMatch(h, /<button class="b1">Mandar/); assert.ok(!h.includes(SEBASTIAN), 'el número completo no sale');
    assert.match((await manda('/negocios/muestra')).t, /Ya pasaron 24 horas/); assert.equal(enviados.length, 0);
    // Lo que escribió hace más de un día no abre la ventana.
    await q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, creado) VALUES ($1,'prospecto','Ver', now() - interval '25 hours')`, [otra.id]); assert.equal((await M.ventana()).abierta, false);
  });

  await t.test('sale una sola vez, solo a su celular, y no toca a ningún negocio de verdad', async () => {
    await q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, creado) VALUES ($1,'prospecto','Ver', now() - interval '10 hours')`, [otra.id]); assert.match((await ve('/negocios/muestra')).t, /Mandar la muestra a ese WhatsApp/);
    const reales = async () => JSON.stringify(await q(`SELECT * FROM prospeccion.negocios WHERE NOT prueba ORDER BY id`)), antes = await reales();
    // Si WhatsApp la rechaza, se puede intentar otra vez.
    falla = () => json({ error: { message: 'no' } }, 400); assert.match((await manda('/negocios/muestra')).t, /WhatsApp no la aceptó/); assert.equal(await M.estadoEnvio(), null);
    const r = await Promise.all([manda('/negocios/muestra'), manda('/negocios/muestra')]); assert.equal(enviados.length, 1, 'dos toques, un mensaje'); assert.ok(r.some((x) => x.a === '/negocios/muestra'));
    const m = enviados[0]; assert.equal(m.to, `+52${SEBASTIAN}`); assert.equal(m.interactive.type, 'carousel'); assert.equal(m.interactive.body.text, M.textoPrimero('Mare Que Burger'));
    const cs = m.interactive.action.cards; assert.equal(cs.length, 5); assert.deepEqual(cs.map((c) => c.card_index), [0, 1, 2, 3, 4]); const cod = cs[0].action.parameters.url.match(/\/p\/(\w+)\/(\w{7})\/ver\/4$/);
    for (const c of cs) { assert.equal(c.type, 'cta_url'); assert.equal(c.action.parameters.display_text, 'Ver esta publicación'); assert.match(c.header.image.link, /^https:\/\/render\.test/); assert.ok(c.body.text.length <= 160); const u = new URL(c.action.parameters.url); assert.equal((await ve(u.pathname)).s, 200); }
    assert.ok(fotos.every((f) => /\/p\/pr\w{6}\/tarjeta\/\d+$/.test(f.url) && f.selector === '#portada'));
    const n = await pdb.porFolio(cod[1]); assert.equal(n.prueba, true); assert.equal(n.wa_humano, true, 'Ari no le contesta'); assert.notEqual(n.id, otra.id);
    assert.equal(await reales(), antes); assert.equal((await M.comoVa()).estado, 'delivered'); assert.match((await ve('/negocios/muestra')).t, /WhatsApp confirma que ya llegó/); await manda('/negocios/muestra'); assert.equal(enviados.length, 1);
    // Lo que conteste llega a este negocio de prueba. Si dice que no quiere más mensajes, queda de baja; no se le contesta nada.
    const escribe = (texto, id) => app.request('/prospectos/v1/whatsapp/entrante', { method: 'POST', headers: { 'content-type': 'application/json', 'x-clave': 'clave' }, body: JSON.stringify({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id, wamid: id, from: `+521${SEBASTIAN}`, to: '+525535753914', type: 'text', text: { body: texto } } }) });
    await escribe('Me gustaron', 'w1'); await new Promise((ok) => setTimeout(ok, 300)); assert.equal((await pdb.porId(n.id)).baja, false); await escribe('Ya no me escriban, gracias', 'w2'); await new Promise((ok) => setTimeout(ok, 300)); assert.equal((await pdb.porId(n.id)).baja, true); assert.equal((await pdb.porId(otra.id)).baja, false); assert.equal(enviados.length, 1);
  });
});
