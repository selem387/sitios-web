// El embudo del anuncio de punta a punta con Postgres (PRUEBAS_PG_URL): lo que cada paso deja guardado de verdad, y su pipeline en un GoHighLevel de mentira que
// se comporta como el real (ids propios, campos por id, 404 de lo borrado). Nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
/** GoHighLevel en memoria. falla(metodo, ruta, cuerpo) puede devolver { status, cuerpo } o lanzar. */
function falso({ pipelines = [], campo = 'field_value' } = {}) {
  let k = 0; const g = { pipelines, campos: [], contactos: new Map(), ops: new Map(), llamadas: [], falla: null, id: (p) => `${p}${String(++k).padStart(20, '0')}` };
  const no = (s) => ({ status: s, j: { message: `${s === 404 ? 'Opportunity not found' : 'mal'}` } });
  const atiende = (m, ruta, b, version) => {
    const u = new URL(ruta, 'https://x'), p = u.pathname, id = p.split('/')[2], q = u.searchParams;
    if (p === '/opportunities/pipelines') { if (m === 'GET') return { j: { pipelines: g.pipelines } }; const x = { id: g.id('pipe'), name: b.name, stages: b.stages.map((s) => ({ ...s, id: g.id('etapa') })) }; g.pipelines.push(x); return { j: { pipeline: x } }; }
    if (p.endsWith('/customFields')) { if (m === 'GET') return { j: { customFields: g.campos } }; const x = { id: g.id('campo'), ...b }; g.campos.push(x); return { j: { customField: x } }; }
    if (p === '/workflows/') return { j: { workflows: [{ name: 'Prospeccion - correo por timewins.site', status: 'published' }, { name: 'Bienvenida a juan@cafe.mx 9991234567', status: 'draft' }] } };
    if (p === '/opportunities/search') { let l = [...g.ops.values()]; if (q.get('contact_id')) l = l.filter((o) => o.contactId === q.get('contact_id')); if (q.get('q')) l = l.filter((o) => o.name.includes(q.get('q'))); return { j: { opportunities: l, meta: { total: l.length } } }; }
    if (p === '/contacts/') { if (m === 'POST') { if (!b.email && !b.phone && !(b.firstName && b.lastName)) return { status: 422, j: { message: 'firstName and lastName required' } }; const x = { id: g.id('cont'), ...b }; g.contactos.set(x.id, x); return { j: { contact: { id: x.id } } }; } return { j: { contacts: [...g.contactos.values()].filter((c) => c.name.includes(q.get('query'))).map((c) => ({ id: c.id, contactName: c.name.toLowerCase() })) } }; }
    const pon = (o) => { for (const c of b.customFields || []) if (c[campo] !== undefined && (campo === 'field_value') === (version === '2021-07-28')) o.campos[c.id] = c[campo]; const { customFields, ...r } = b; Object.assign(o, r); return o; };
    if (p === '/opportunities/') { const o = pon({ id: g.id('opor'), campos: {} }); g.ops.set(o.id, o); return { j: { opportunity: { id: o.id } } }; }
    const L = p.startsWith('/contacts/') ? g.contactos : g.ops, x = L.get(id); if (!x) return no(404);
    if (m === 'DELETE') { L.delete(id); return { j: { succeded: true } }; }
    if (m === 'PUT') { if (L === g.ops) pon(x); else Object.assign(x, b); return { j: { ok: true } }; }
    return { j: L === g.ops ? { opportunity: { ...x, customFields: Object.entries(x.campos).map(([i, v]) => ({ id: i, fieldValue: v })) } } : { contact: x } };
  };
  g.fetch = async (url, o) => {
    const ruta = url.replace('https://services.leadconnectorhq.com', ''), b = o.body ? JSON.parse(o.body) : null; g.llamadas.push({ m: o.method, ruta, b, h: o.headers });
    const f = g.falla?.(o.method, ruta, b), r = f || atiende(o.method, ruta, b, o.headers.Version);
    if (f?.despues) { atiende(o.method, ruta, b, o.headers.Version); throw new Error('The operation was aborted due to timeout'); }
    return new Response(JSON.stringify(r.j || {}), { status: r.status || 200 });
  };
  g.que = () => g.llamadas.map((x) => `${x.m} ${x.ruta.split('?')[0].replace(/\/(opor|cont)\d+/, '/$1')}`);
  return g;
}

test('El embudo del anuncio por etapas', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('etapas');
  Object.assign(process.env, { NODE_ENV: 'test', PUBLIC_URL: 'https://api.prueba', URL_CLIENTES: 'https://websites.timewins.ai', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PROSPECCION_GHL_EMBUDO: '0',
    GHL_PIT_PROSPECTOS: 'pit-de-timewins-1', GHL_LOCATION_ID_PROSPECTOS: 'locTIMEWINS1234567890', GHL_PIT_INTIVISO: 'pit-de-intiviso-1', GHL_LOCATION_ID_INTIVISO: 'locINTIVISO1234567890', PROSPECCION_WEBHOOK_CLAVE: 'clave-interna' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const E = await import('../src/prospectos/anuncio_etapas.js'), A = await import('../src/prospectos/anuncio.js'), H = await import('../src/prospectos/anuncio_ghl.js'), T = await import('../src/prospectos/anuncio_ghl_prueba.js'), I = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), V = await import('../src/mes/venta.js'), L = await import('../src/prospectos/ligas.js'), pdb = await import('../src/prospectos/db.js');
  const original = globalThis.fetch, salio = []; globalThis.fetch = async (u) => { salio.push(String(u)); throw new Error('sin internet en la prueba'); };
  const error = console.error; console.error = () => {};
  t.after(async () => { globalThis.fetch = original; console.error = error; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  let G = falso(); const llamar = (m, r, b, o = {}) => H.api(m, r, b, { ...o, pedir: G.fetch, pausa: 0 }), concilia = (x = {}) => H.conciliar({ llamar, prendido: async () => true, ...x });
  const de = async (id) => (await E.losDelAnuncio()).find((x) => x.id === id), op = async (id) => { const f = (await q('SELECT * FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [id]))[0], o = f && G.ops.get(f.oportunidad); return o && { etapa: G.pipelines.find((p) => p.name === H.PIPELINE).stages.find((s) => s.id === o.pipelineStageId)?.name, estado: o.status, nombre: o.name, vio: o.campos[G.campos.find((c) => c.name === H.CAMPOS.vio).id], grupo: o.campos[G.campos.find((c) => c.name === H.CAMPOS.grupo).id], contacto: G.contactos.get(o.contactId) }; };

  await t.test('apagado de nacimiento: ni una llamada ni una tabla; encendido sin negocios, tampoco', async () => {
    assert.equal(await I.encendido('anuncio_ghl', { fresco: true }), false);
    assert.deepEqual(await H.conciliar({ llamar, leer: async () => { throw new Error('no debía leer'); } }), { apagado: true });
    await I.cambiar('anuncio_ghl', true); assert.deepEqual(await H.conciliar({ llamar }), { nadie: true }); await I.cambiar('anuncio_ghl', false);
    assert.deepEqual(G.llamadas, []); assert.equal((await q(`SELECT to_regclass('prospeccion.anuncio_ghl') AS t`))[0].t, null);
    const pit = process.env.GHL_PIT_PROSPECTOS; delete process.env.GHL_PIT_PROSPECTOS; assert.deepEqual(await concilia(), { apagado: true }, 'sin la llave de TimeWins no usa la de Intiviso'); process.env.GHL_PIT_PROSPECTOS = pit;
  });

  // Un negocio de verdad, con las funciones de siempre.
  await I.cambiar('anuncio', true); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1)`, [JSON.stringify({ anuncios: { 55555: 'cafeteria' }, maximo_dia: 50 })]);
  const cel = '9990000201'; let k = 0;
  const llega = async (texto, payload = null, x = {}) => { const van = []; await A.alLlegar({ de: cel, a: '5219990007636', texto, id: `m${++k}`, nombre: null, payload, ...x }, { mandar: async () => ({ id: `s${++k}` }), segundoPlano: (f) => van.push(f()), avisar: async () => {}, buscar: async (n) => [{ place_id: 'g1', nombre: n, direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }], pedir: async () => { throw new Error('sin IA'); }, redes: { ligasWeb: async () => ({}), candidatas: async () => ({ instagram: ['https://www.instagram.com/cafeuno.mid/'], facebook: [] }) } }); await Promise.all(van); };
  let a, n;
  await t.test('Escribió: sale en la primera etapa, sin teléfono ni correo, y en la subcuenta de TimeWins', async () => {
    await llega('Hola, lo quiero', null, { anuncio: { tipo: 'ad', id: '55555' } }); [a] = await q('SELECT * FROM prospeccion.anuncios');
    const x = await de(a.id); assert.equal(x.etapa, 'escribio'); assert.equal(x.anuncio, '55555');
    assert.deepEqual(await concilia(), { negocios: 1, hechos: 1, errores: 0 });
    const o = await op(a.id); assert.equal(o.etapa, 'Escribió'); assert.equal(o.estado, 'open'); assert.equal(o.nombre, `Sin nombre todavía (${a.id})`); assert.equal(o.vio, '0');
    assert.deepEqual(Object.keys(o.contacto).sort(), ['companyName', 'firstName', 'id', 'lastName', 'locationId', 'name', 'source']); assert.ok(!JSON.stringify(G.llamadas.map((l) => l.b)).includes(cel));
    for (const l of G.llamadas) { assert.equal(l.h.Authorization, 'Bearer pit-de-timewins-1'); assert.ok(!`${l.ruta}${JSON.stringify(l.b)}`.includes('INTIVISO')); }
    assert.deepEqual(G.pipelines.map((p) => [p.name, p.stages.map((s) => s.name)]), [[H.PIPELINE, E.ETAPAS.map((e) => e.nombre)]]); assert.deepEqual(G.campos.map((c) => [c.name, c.dataType, c.model]), [['Publicaciones que vio', 'NUMERICAL', 'opportunity'], ['Publicaciones que vio, por grupo', 'NUMERICAL', 'opportunity'], ['Anuncio del que vino', 'TEXT', 'opportunity']]);
  });
  await t.test('sin cambios no manda nada', async () => { const antes = G.llamadas.length; assert.deepEqual(await concilia(), { negocios: 1, hechos: 0, errores: 0 }); assert.equal(G.llamadas.length, antes); });

  await t.test('Confirmó su negocio y Dio sus redes, con lo que deja la plática', async () => {
    await llega('Café Uno'); await llega('Sí', `anu:${a.id}:neg:0`); [n] = await q('SELECT * FROM prospeccion.negocios'); assert.equal((await de(a.id)).etapa, 'confirmo');
    await concilia(); assert.deepEqual([(await op(a.id)).etapa, (await op(a.id)).nombre, (await op(a.id)).contacto.companyName], ['Confirmó su negocio', 'Café Uno', 'Café Uno']); assert.equal(G.ops.size, 1); assert.equal(G.contactos.size, 1);
    await llega('Sí', `anu:${a.id}:instagram:0`); const x = await de(a.id); assert.equal(x.etapa, 'redes'); assert.ok(x.fechas.redes);
  });

  const PUBS = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: 'lista', imagen: 'https://x.mx/1.jpg', video: 'https://x.mx/1.mp4', texto: `Texto ${i + 1}` })); let token;
  await t.test('Está viendo sus publicaciones: en WhatsApp y en el calendario, sin contar dos veces; el equipo no cuenta', async () => {
    await V.migrarVenta(); await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, adelanto) VALUES ($1,'2027-02','adelanto',$2,'{"cuantas":3}')`, [n.id, JSON.stringify(PUBS.slice(0, 3))]);
    const pone = async (vistas) => A.poner(a.id, { platica: { ...(await q('SELECT platica FROM prospeccion.anuncios WHERE id=$1', [a.id]))[0].platica, muestra: { vistas } } }), en = new Date(Date.now() - 1).toISOString();
    await pone([{ n: 1, clave: '1.0', en, salio: true }]); assert.equal((await de(a.id)).etapa, 'redes', 'salió, pero no consta que la viera');
    await llega('ya la vi, gracias'); let x = await de(a.id); assert.deepEqual([x.etapa, x.vio, x.grupo], ['viendo', 1, 0]);
    ({ token } = await C.guardar({ referencia: `prospecto:${n.folio}:2027-02`, negocio: 'Café Uno', mes: '2027-02', publicaciones: PUBS, flotante: true, inicio: null }));
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='listo', calendario=$3, listo_en=now(), revisado_en=now() WHERE negocio_id=$1`, [n.id, JSON.stringify(PUBS), token]);
    const { Hono } = await import('hono'), app = new Hono(); let equipo = true;
    C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira: async () => ({ equipo, operador: false }), mismoSitio: () => true });
    const evento = async (ev) => assert.equal((await app.request(`/calendario/${token}/evento`, { method: 'POST', body: JSON.stringify(ev) })).status, 200);
    await evento({ tipo: 'abierto' }); await evento({ tipo: 'dia', dia: 9 }); assert.equal((await de(a.id)).vio, 1, 'lo abrió el equipo');
    equipo = false; await evento({ tipo: 'abierto' }); for (const dia of [1, 2, 3, 4, 5, 6, 7, 7]) await evento({ tipo: 'dia', dia });
    x = await de(a.id); assert.deepEqual([x.etapa, x.vio, x.grupo], ['viendo', 7, 6]); await concilia(); const o = await op(a.id); assert.deepEqual([o.etapa, o.vio, o.grupo], ['Está viendo sus publicaciones', '7', '6']);
  });
  await t.test('un mes que se le haga después no cambia lo que vio', async () => { await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones) VALUES ($1,'2027-03','pendiente','[]')`, [n.id]); assert.equal((await de(a.id)).vio, 7); await q(`DELETE FROM prospeccion.meses WHERE mes='2027-03'`); });

  await t.test('Vio su página, Vio los planes y Pagó: ganada', async () => {
    await L.abrioPagina(n, 'codigo1', 2); assert.equal((await de(a.id)).etapa, 'pagina'); await concilia(); assert.equal((await op(a.id)).etapa, 'Vio su página web');
    await C.anotar(token, { tipo: 'planes' }); assert.equal((await de(a.id)).etapa, 'planes'); await concilia(); assert.deepEqual([(await op(a.id)).etapa, (await op(a.id)).estado], ['Vio los planes', 'open']);
    await V.alPagar(n, { metadata: { plan: 'mes' } }); await q(`UPDATE prospeccion.negocios SET pago_estado='pagado' WHERE id=$1`, [n.id]);
    assert.equal((await de(a.id)).etapa, 'pago'); await concilia(); assert.deepEqual([(await op(a.id)).etapa, (await op(a.id)).estado], ['Pagó', 'won']);
    const antes = G.llamadas.length; await concilia(); assert.equal(G.llamadas.length, antes);
  });

  await t.test('un ensayo, el negocio de prueba y uno de agencia no entran', async () => {
    const [g] = await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, anuncio_en, agencia) VALUES ('ag','agen11','cafeteria','agencia','De agencia',now(),'{"id":1}') RETURNING id`), [p] = await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, prueba) VALUES ('pr','prue11','cafeteria','x','Prueba',true) RETURNING id`);
    await q(`INSERT INTO prospeccion.anuncios (cel, estado, ensayo, negocio_id) VALUES ('0000000014','ensayado',true,$1), ('9990000301','enviado',false,$2), ('9990000302','enviado',false,$3)`, [n.id, g.id, p.id]);
    assert.deepEqual((await E.losDelAnuncio()).map((x) => x.id), [a.id]);
  });

  const nuevo = async (c, nombre, x = {}) => { const [m] = await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, anuncio_en) VALUES ($1,$2,'restaurante','anuncio',$3,now()) RETURNING id`, [`g${c}`, `f${c}`, nombre]); return (await q(`INSERT INTO prospeccion.anuncios (cel, estado, giro, negocio_id, pedido_en) VALUES ($1,$2,'restaurante',$3,now()) RETURNING id, negocio_id`, [c, x.estado || 'preparando', m.id]))[0]; };
  let b;
  await t.test('un fallo no detiene a los demás, espera y se reintenta; si la respuesta no llegó, no se crea dos veces', async () => {
    b = await nuevo('9990000401', 'Fonda Dos'); const c = await nuevo('9990000402', 'Fonda Tres');
    G.falla = (m, r, x) => (m === 'POST' && r === '/opportunities/' && x.name === 'Fonda Dos' ? { despues: true } : null);
    let r = await concilia(); assert.deepEqual([r.hechos, r.errores], [1, 1]); assert.equal((await op(c.id)).etapa, 'Confirmó su negocio');
    let [f] = await q('SELECT * FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [b.id]); assert.equal(f.fallos, 1); assert.ok(f.contacto && !f.oportunidad && f.espera); assert.match(f.error, /sin respuesta/);
    G.falla = null; assert.equal((await concilia()).hechos, 0, 'todavía espera');
    r = await concilia({ ahora: new Date(Date.now() + 10 * 60e3) }); assert.equal(r.hechos, 1); assert.equal([...G.ops.values()].filter((o) => o.name === 'Fonda Dos').length, 1, 'se queda con la que ya estaba');
    [f] = await q('SELECT * FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [b.id]); assert.equal(f.fallos, 0); assert.equal(f.error, null);
  });
  await t.test('límite de GoHighLevel o falta de permiso: se para, no le cuenta al negocio y no deja la llave en el error', async () => {
    const d = await nuevo('9990000403', 'Fonda Cuatro'), e = await nuevo('9990000404', 'Fonda Cinco');
    G.falla = (m) => (m === 'POST' ? { status: 429, j: { message: 'Too many requests pit-de-timewins-1 ana@x.mx' } } : null); const antes = G.llamadas.length, r = await concilia();
    assert.equal(r.errores, 1); assert.match(r.parado, / 429: /); assert.doesNotMatch(r.parado, /pit-de|ana@/); assert.ok(G.llamadas.slice(antes).filter((l) => l.m === 'POST').length === 1);
    assert.equal((await q('SELECT coalesce(max(fallos),0)::int AS f FROM prospeccion.anuncio_ghl WHERE anuncio_id = ANY($1)', [[d.id, e.id]]))[0].f, 0);
    G.falla = null; assert.equal((await concilia()).hechos, 2);
  });
  await t.test('la etapa no regresa: ni si nuestros datos bajan, ni si alguien la adelantó allá', async () => {
    const pipe = G.pipelines.find((p) => p.name === H.PIPELINE), [f] = await q('SELECT * FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [b.id]), o = G.ops.get(f.oportunidad);
    o.pipelineStageId = pipe.stages[4].id; await q(`UPDATE prospeccion.negocios SET recorrido='{}', nombre='Fonda Dos Centro' WHERE id=$1`, [b.negocio_id]); await concilia();
    assert.deepEqual([(await op(b.id)).etapa, (await op(b.id)).nombre], ['Vio su página web', 'Fonda Dos Centro']);
    assert.equal(H.queFalta({ id: 1, nombre: 'x', indice: 1, vio: 2, anuncio: '777', titulo: 'Otro' }, { oportunidad: 'o', etapa: 'planes', vio: 9, nombre: 'x', ganada: false, anuncio: 'Cafés (55555)' }), null, 'el que lo trajo no cambia');
    assert.deepEqual(H.queFalta({ id: 1, nombre: 'x', indice: 1, vio: 10 }, { oportunidad: 'o', etapa: 'planes', vio: 9, nombre: 'x', ganada: false }), { etapa: 'planes', vio: 10, grupo: 9, nombre: 'x', ganada: false, anuncio: 'No se sabe' });
  });
  await t.test('si allá la borran o la pasan a otro pipeline, se deja en paz', async () => {
    const [f] = await q('SELECT * FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [b.id]); G.ops.delete(f.oportunidad); await q(`UPDATE prospeccion.negocios SET planes_desde=now() WHERE id=$1`, [b.negocio_id]); await concilia();
    assert.equal((await q('SELECT quitada FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [b.id]))[0].quitada, 'ya no está en GHL'); const antes = G.llamadas.length; await concilia(); assert.equal(G.llamadas.length, antes);
  });
  await t.test('dos réplicas: solo una trabaja', async () => {
    await nuevo('9990000405', 'Fonda Seis'); H.olvidar(); let suelta, entro; const puerta = new Promise((ok) => { suelta = ok; }), ya = new Promise((ok) => { entro = ok; });
    const primera = concilia({ llamar: async (...x) => { entro(); await puerta; return llamar(...x); } }); await ya; assert.deepEqual(await concilia(), { ocupado: true }); suelta(); assert.equal((await primera).hechos, 1); assert.equal((await concilia()).hechos, 0); assert.equal([...G.ops.values()].filter((o) => o.name === 'Fonda Seis').length, 1);
    await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ghl_candado','2027-01-01T00:00:00.000Z')`); // una que se cayó
    const real = Date.now; Date.now = () => real() + 365 * 864e5; try { assert.ok(!(await concilia()).ocupado); } finally { Date.now = real; }
  });
  await t.test('dos celulares del mismo negocio: la tarjeta que sobra queda como abandonada', async () => {
    const [s] = await q(`INSERT INTO prospeccion.anuncios (cel, estado) VALUES ('9990000500','nombre') RETURNING id`); await concilia(); const suya = (await q('SELECT oportunidad FROM prospeccion.anuncio_ghl WHERE anuncio_id=$1', [s.id]))[0].oportunidad;
    await q('UPDATE prospeccion.anuncios SET negocio_id=$2, pedido_en=now() WHERE id=$1', [s.id, n.id]); await concilia(); assert.equal(G.ops.get(suya).status, 'abandoned'); assert.equal((await op(a.id)).estado, 'won');
  });
  await t.test('el pipeline de siempre y lo suyo no se tocan', async () => {
    assert.ok(!G.que().some((x) => /^DELETE/.test(x))); const cols = (await q(`SELECT column_name FROM information_schema.columns WHERE table_schema='prospeccion' AND table_name='negocios' AND column_name LIKE 'ghl_%'`)).map((x) => x.column_name); assert.deepEqual(cols, []);
    H.olvidar(); G = falso({ pipelines: [{ id: 'viejo', name: 'Venta de páginas web', stages: [{ id: 'v1', name: 'Propuesta enviada' }, { id: 'v4', name: 'Pagó' }] }] }); await q('DELETE FROM prospeccion.anuncio_ghl'); await concilia();
    assert.equal(G.pipelines.length, 2); assert.ok([...G.ops.values()].every((o) => o.pipelineId !== 'viejo'));
  });

  await t.test('la página y los números: solo el operador general, y con la llave interna', async () => {
    const { Hono } = await import('hono'), P = await import('../src/prospectos/anuncio_etapas_pagina.js'), app = new Hono(); let cuenta = { operador: 'general' };
    P.registrarEtapas(app, { operador: async (c) => (cuenta ? { cuenta } : { res: c.text('no', 403) }) });
    const h = await (await app.request('/negocios/anuncio')).text(); assert.match(h, /Embudo del anuncio/); assert.match(h, /Café Uno/); assert.doesNotMatch(h, /999000/);
    cuenta = { operador: 'operadora' }; assert.equal((await app.request('/negocios/anuncio')).status, 302); cuenta = null; assert.equal((await app.request('/negocios/anuncio')).status, 403);
    const r = '/prospectos/v1/anuncio/etapas'; assert.equal((await app.request(r)).status, 401); assert.equal((await app.request(r, { headers: { 'x-clave': 'otra' } })).status, 401);
    const j = await (await app.request(r, { headers: { 'x-clave': 'clave-interna' } })).json(); assert.equal(j.todos.pagaron, 1); assert.equal(j.por_anuncio['55555'].pagaron_pct, 100); assert.ok(!JSON.stringify(j).includes('Café'));
    // Sin operador puesto se usa el candado de verdad.
    const app2 = new Hono(); P.registrarEtapas(app2); assert.equal((await app2.request('/negocios/anuncio')).status, 403);
  });

  /* ---- La comprobación en el servidor ---- */
  const dicho = [], decir = (x) => dicho.push(x), comprueba = (x = {}) => T.comprobar({ llamar, decir, pausa: 0, ...x }), estado = async () => (await q(`SELECT valor FROM prospeccion.config WHERE clave='anuncio_ghl_prueba'`))[0]?.valor;
  await t.test('mirar: solo lee, una vez, y sin llaves ni datos de nadie', async () => {
    G = falso(); await comprueba(); assert.ok(G.llamadas.length >= 4 && G.llamadas.every((l) => l.m === 'GET')); const todo = dicho.join('\n');
    assert.match(todo, /subcuenta de TimeWins locT…90/); assert.match(todo, /2 automatizaciones, 1 publicadas/); assert.match(todo, /"Bienvenida a \(correo\) \(número\)": draft/); assert.doesNotMatch(todo, /pit-de|locTIMEWINS|juan@|9991234567/); assert.match(todo, /vive hoy en intiviso/);
    const antes = G.llamadas.length; await comprueba(); assert.equal(G.llamadas.length, antes, 'no se repite, y crear no corre si nadie lo pidió'); assert.equal(await estado(), undefined);
    await T.pedirUnaVez(); assert.equal(await estado(), 'crear'); await q(`UPDATE prospeccion.config SET valor='pasó ayer' WHERE clave='anuncio_ghl_prueba'`); await T.pedirUnaVez(); assert.equal(await estado(), 'pasó ayer', 'una sola vez');
  });
  await t.test('mirar sin un permiso lo dice y sigue con lo demás', async () => { dicho.length = 0; G = falso(); G.falla = (m, r) => (r.startsWith('/workflows') ? { status: 401, j: { message: 'The token is not authorized for this scope.' } } : null); await T.mirar({ llamar, decir }); assert.ok(dicho.some((x) => /automatizaciones: NO SE PUDO \(a la llave le falta el permiso workflows\.readonly\)/.test(x))); assert.ok(dicho.some((x) => /campos de oportunidad/.test(x))); });
  const pide = () => q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ghl_prueba','crear') ON CONFLICT (clave) DO UPDATE SET valor='crear'`), vacio = () => { assert.equal(G.ops.size, 0); assert.equal(G.contactos.size, 0); };
  await t.test('crear: recorre las siete, lee de vuelta y lo borra; una sola vez', async () => {
    dicho.length = 0; G = falso(); await pide(); const r = await comprueba(); assert.deepEqual(r.crear, { bien: true, limpio: true }); vacio(); assert.equal(dicho.filter((x) => /leído de vuelta: bien/.test(x)).length, 7); assert.match(await estado(), /^pasó /); assert.equal(G.pipelines.length, 1); assert.equal(G.campos.length, 3);
    const c = G.llamadas.find((l) => l.m === 'POST' && l.ruta === '/contacts/').b; assert.ok(!('phone' in c) && !('email' in c)); const antes = G.llamadas.length; await comprueba(); assert.equal(G.llamadas.length, antes);
  });
  await t.test('crear: si los campos solo entran con el nombre nuevo, lo descubre y lo deja apuntado', async () => { G = falso({ campo: 'fieldValue' }); await pide(); assert.equal((await comprueba()).crear.bien, true); assert.equal((await q(`SELECT valor FROM prospeccion.config WHERE clave='anuncio_ghl_formato'`))[0].valor, '1'); vacio(); await q(`DELETE FROM prospeccion.config WHERE clave='anuncio_ghl_formato'`); });
  await t.test('crear: falle donde falle, no queda nada', async () => {
    for (const mal of [(m, r, x, i) => m === 'PUT' && i > 9 ? { status: 422, j: { message: 'no' } } : null, (m, r) => (m === 'POST' && r === '/opportunities/' ? { status: 400, j: { message: 'no' } } : null), (m, r) => (m === 'POST' && r === '/opportunities/' ? { despues: true } : null), (m, r) => (m === 'POST' && r.endsWith('/customFields') ? { status: 403, j: { message: 'no' } } : null)]) {
      G = falso(); let i = 0; G.falla = (m, r, x) => mal(m, r, x, ++i); await pide(); const r = await comprueba(); assert.equal(r.crear.bien, false); assert.equal(r.crear.limpio, true, JSON.stringify(dicho.slice(-4))); vacio(); assert.match(await estado(), /^no pasó /);
    }
  });
  await t.test('crear: si no se pudo borrar, o el servidor se reinició a la mitad, se limpia después', async () => {
    G = falso(); G.falla = (m) => (m === 'DELETE' ? { status: 500, j: { message: 'caído' } } : null); await pide(); dicho.length = 0; const r = await comprueba(); assert.equal(r.crear.limpio, false); assert.ok(dicho.some((x) => /OJO, no se pudo borrar/.test(x))); assert.match(await estado(), /^corriendo Prueba del sistema /);
    G.contactos.set('ajeno', { id: 'ajeno', name: 'Café de otro' }); G.falla = null; assert.deepEqual(await comprueba(), {}, 'espera un rato'); assert.equal((await comprueba({ ahora: new Date(Date.now() + 20 * 60e3) })).limpiar, true); assert.equal(G.ops.size, 0); assert.deepEqual([...G.contactos.keys()], ['ajeno']); assert.match(await estado(), /limpio$/);
    // Se reinició a la mitad y la búsqueda todavía no lo encuentra: se borra por su id.
    G = falso(); G.contactos.set('c-mitad', { id: 'c-mitad', name: 'Prueba del sistema abc' }); G.ops.set('o-mitad', { id: 'o-mitad', name: 'Prueba del sistema abc', campos: {} }); G.falla = (m, r) => (m === 'GET' && /search|contacts\/\?/.test(r) ? { j: { opportunities: [], contacts: [] } } : null);
    await q(`UPDATE prospeccion.config SET valor='corriendo Prueba del sistema abc', actualizado=now() - interval '20 minutes' WHERE clave='anuncio_ghl_prueba'`); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ghl_prueba_ids','{"contacto":"c-mitad","oportunidad":"o-mitad"}') ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor`);
    assert.equal((await comprueba()).limpiar, true); vacio();
    // Se creó la oportunidad, no llegó la respuesta y la búsqueda todavía no la encuentra: se vuelve a buscar en un rato.
    G = falso(); G.falla = (m, r) => (m === 'POST' && r === '/opportunities/' ? { despues: true } : m === 'GET' && /opportunities\/search/.test(r) ? { j: { opportunities: [] } } : null); await pide(); assert.equal((await comprueba()).crear.limpio, false); assert.equal(G.ops.size, 1);
    G.falla = null; assert.equal((await comprueba({ ahora: new Date(Date.now() + 20 * 60e3) })).limpiar, true); vacio();
    // Se creó el contacto y no llegó la respuesta: no se da por limpio a la primera.
    G = falso(); G.falla = (m, r) => (m === 'POST' && r === '/contacts/' ? { despues: true } : null); await pide(); assert.equal((await comprueba()).crear.limpio, false); vacio();
  });
  await t.test('GoHighLevel contesta 200 con algo raro: no se crea nada de más ni se regresa a nadie', async () => {
    for (const cual of ['/opportunities/pipelines', '/customFields']) { G = falso(); await H.pipeline({ llamar }); await H.campos({ llamar }); const antes = [G.pipelines.length, G.campos.length]; G.falla = (m, r) => (m === 'GET' && r.split('?')[0].endsWith(cual) ? { j: {} } : null); await assert.rejects(async () => { await H.pipeline({ llamar }); await H.campos({ llamar }); }, /contestó sin/); assert.deepEqual([G.pipelines.length, G.campos.length], antes, cual); }
    // Sin decir en qué etapa está, no se sabe si alguien la adelantó: no se mueve.
    G = falso(); H.olvidar(); await q('DELETE FROM prospeccion.anuncio_ghl'); const uno = (indice, vio) => [{ id: 99001, nombre: 'Café Raro', indice, vio }]; await concilia({ leer: async () => uno(1, 0) }); const o = [...G.ops.values()][0]; o.pipelineStageId = G.pipelines[0].stages[5].id;
    G.falla = (m, r) => (m === 'GET' && r.startsWith('/opportunities/opor') ? { j: {} } : null); const r = await concilia({ leer: async () => uno(3, 4) }); assert.equal(r.errores, 1); assert.equal(o.pipelineStageId, G.pipelines[0].stages[5].id);
    await q('DELETE FROM prospeccion.anuncio_ghl'); H.olvidar();
  });
  await t.test('el pipeline de siempre no toma a los del anuncio', async () => {
    const E = await import('../src/prospectos/ghl_embudo.js'); process.env.PROSPECCION_GHL_EMBUDO = '1';
    const [n] = await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, estado, token, anuncio_en, opciones) VALUES ('gEmb','emb1','cafeteria','anuncio','Café Aparte','construido','tEmb',now(),'[{"letra":"A"}]') RETURNING id`);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, destino, paso, estado) VALUES ($1,'whatsapp','529990009999',0,'enviado')`, [n.id]);
    const antes = globalThis.fetch; G = falso(); globalThis.fetch = G.fetch;
    try { await E.conciliar({ id: n.id }); assert.equal(G.llamadas.filter((l) => l.ruta.startsWith('/contacts')).length, 0); await q('UPDATE prospeccion.negocios SET anuncio_en=NULL WHERE id=$1', [n.id]); await E.conciliar({ id: n.id }); assert.ok(G.llamadas.some((l) => l.m === 'POST' && l.ruta === '/contacts/'), 'los demás, igual que siempre'); }
    finally { globalThis.fetch = antes; process.env.PROSPECCION_GHL_EMBUDO = '0'; await q('DELETE FROM prospeccion.envios WHERE negocio_id=$1', [n.id]); await q('DELETE FROM prospeccion.negocios WHERE id=$1', [n.id]); }
  });
  await t.test('nada salió a internet', () => assert.deepEqual(salio, []));
});
