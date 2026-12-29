// Analizador de TimeWins con Postgres (PRUEBAS_PG_URL): el camino completo de un cliente, que nadie vea lo de otro y que nada gaste búsquedas en redes.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL, SITIO = 'https://websites.timewins.ai';
test('Analizador para clientes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('analizador');
  Object.assign(process.env, { DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, GOOGLE_PLACES_KEY: 'x', SCRAPECREATORS_KEY: 'x' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, nombre text NOT NULL, tipo text, direccion text, web text, maps_url text, resenas int NOT NULL DEFAULT 0, redes jsonb, redes_estado text, redes_datos jsonb, prueba boolean)`);
  await q(`CREATE TABLE prospeccion.gastos (id serial PRIMARY KEY, proveedor text, concepto text, usd numeric, creado timestamptz NOT NULL DEFAULT now())`);
  const DIR = 'C. 60 491, Centro, 97000 Mérida, Yuc., México', neg = (i, nombre, ig, x = {}) => q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, nombre, tipo, direccion, web, resenas, redes_estado, redes_datos) VALUES ($1,$2,'cafe',$3,'Cafetería',$4,$5,$6,'listo',$7)`, [`p${i}`, `folio${i}`, nombre, DIR, x.web || null, 100 - i, JSON.stringify({ ligas: { instagram: `https://www.instagram.com/${ig}/` } })]);
  await neg(1, 'Café Luna', 'cafe.luna', { web: 'https://www.cafeluna.mx/' }); await neg(2, "Burger's Café", 'burgers'); await neg(3, 'Cafetería Impala', 'impala'); await neg(4, 'Kadus', 'kadus_mid');
  // Más famoso y con "Luna" solo en la calle: no sale antes que el que se llama así.
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, nombre, tipo, direccion, resenas) VALUES ('p9','folio9','cafe','El Sereno Café','Cafetería','Calle Luna 5, Centro, 97000 Mérida, Yuc., México',9000)`);
  const Z = await import('../src/analizador/index.js'), D = await import('../src/analizador/datos.js'), A = await import('../src/prospectos/automaticos.js'), { Hono } = await import('hono');
  const log = console.log, registros = []; console.log = (...x) => registros.push(x.join(' '));
  t.after(async () => { console.log = log; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  // Cualquier petición a la red que no sea la de Google simulada es una falla: aquí no se gasta nada.
  const red = globalThis.fetch; globalThis.fetch = async (u) => { throw new Error(`salió a la red: ${u}`); }; t.after(() => { globalThis.fetch = red; });

  await D.migrar();
  const post = (autor, veces, i) => ({ id: `h${i}`, tipo: 'competencia', red: 'instagram', autor, url: `https://www.instagram.com/p/D${i}/`, fecha: '2026-12-03', texto: `Publicación de ${autor} con pan recién hecho`, metricas: { me_gusta: 100 * i, comentarios: 2, veces, formato: 'video' } });
  const mes = [post('impala', 9.5, 1), post('kadus_mid', 4, 2), post('cafe.luna', 3, 3), { ...post('malo', 9, 4), url: 'https://malo.mx/x' }, { id: 'h5', tipo: 'anuncio', red: 'meta_ads', autor: 'Suomi', url: 'https://www.facebook.com/ads/library/?id=5', fecha: '2026-05-01', texto: 'Tu nuevo lugar', metricas: { dias_activo: 211, versiones: 1, formato: 'foto' } }];
  const semana = [{ id: 'h1', tipo: 'viral', red: 'tiktok', autor: 'viralmx', url: 'https://www.tiktok.com/@viralmx/video/1', fecha: '2026-12-25', texto: 'latte de cafetería', metricas: { me_gusta: 1110, comentarios: 3 } }];
  const forma = (id, e, x = {}) => ({ id, nombre: `Forma ${id}`, gancho: 'Abre preguntando si ya conocen el lugar', pasos: ['Muestra la barra', 'Invita a pasar'], evidencias: e, por_que: 'x', con_fotos: true, angulos: ['pregunta'], ...x });
  const estudio = (giro, ciudad, tipo, h, f, dias = 1) => q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, hallazgos, formulas, listo_en) VALUES ($1,$2,$3,$4,'listo',$5,$6, now() - $7::int * interval '1 day')`, [giro, ciudad, tipo, `p${dias}${tipo}`, JSON.stringify(h), JSON.stringify(f), dias]);
  await estudio('cafeteria', 'Mérida', 'mes', mes, [forma('m1', ['h1']), forma('m2', ['h2'], { nombre: '2x1 por día', gancho: 'Abre anunciando una promoción 2x1' })]); await estudio('cafeteria', 'Mérida', 'semana', semana, [forma('s1', ['h1'])]);
  await estudio('pizzeria', 'Mérida', 'mes', [post('vieja', 9, 1)], [], 60);

  const ANA = { id: '00000000-0000-4000-8000-000000000001', email: 'ana@x.mx' }, BETO = { id: '00000000-0000-4000-8000-000000000002' }, JEFE = { id: '00000000-0000-4000-8000-000000000009', operador: 'general' };
  let quien = null, places = [], pedidosGoogle = 0, pidioIA = 0, frase = 'Ven a conocer este rincón de [tu colonia]';
  const app = new Hono();
  Z.registrarAnalizador(app, { cuentaDe: async () => quien, pideCuenta: async (c) => (c.req.header('host') || 'websites.timewins.ai').endsWith('timewins.ai'), mismoSitio: async (c) => c.req.header('origin') === SITIO,
    abierto: async () => A.encendido('analizador_clientes', { fresco: true }), buscar: { pedir: async () => { pedidosGoogle++; return { ok: true, json: async () => ({ places }) }; } },
    pedir: async (o) => { if (o.schema.properties.revision) return { data: { revision: [] } }; pidioIA++; return { model: 'qwen-plus', usage: { input_tokens: 10, output_tokens: 10 }, data: { frases: [...o.contenido.matchAll(/^(\w+) \| /gm)].map((m) => ({ id: m[1], frase })) } }; } });
  const ver = async (ruta) => { const r = await app.request(ruta, { headers: { host: 'websites.timewins.ai' } }); return { s: r.status, a: r.headers.get('location'), t: await r.text(), h: r.headers }; };
  const manda = async (ruta, datos, origin = SITIO) => { const r = await app.request(ruta, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin, host: 'websites.timewins.ai' }, body: new URLSearchParams(datos).toString() }); return { s: r.status, a: r.headers.get('location'), t: await r.text() }; };
  const idBusqueda = (x) => /name="b" value="([^"]+)"/.exec(x)[1], espera = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((s) => setTimeout(s, 30)); } assert.fail('no terminó'); };

  await t.test('sin sesión manda a entrar; cerrado, solo entra el operador general', async () => {
    let r = await ver('/analizador'); assert.equal(r.s, 302); assert.match(r.a, /cuentas\.timewins\.ai.*destino=.*analizador/);
    assert.equal((await manda('/analizador/buscar', { q: 'Café Luna' })).s, 302);
    quien = ANA; r = await ver('/analizador'); assert.match(r.t, /todavía no está abierto/); assert.ok(!r.t.includes('name="q"')); assert.match((await manda('/analizador/buscar', { q: 'Café Luna' })).t, /todavía no está abierto/); assert.match((await ver('/analizador/1')).t, /todavía no está abierto/);
    quien = { ...BETO, operador: 'asignado' }; assert.match((await ver('/analizador')).t, /todavía no está abierto/);
    quien = JEFE; r = await ver('/analizador'); assert.match(r.t, /name="q"/); assert.match(r.t, /cerrado para clientes/); assert.equal(r.h.get('cache-control'), 'no-store');
    assert.equal((await q('SELECT count(*)::int n FROM prospeccion.analizador_busquedas')).rows[0].n, 0);
  });
  await t.test('cerrado, con el pase de prueba entra una cuenta y ve lo de un cliente', async () => {
    const llave = await Z.pase(), con = (ruta, cookie, x = {}) => app.request(ruta, { ...x, headers: { host: 'websites.timewins.ai', origin: SITIO, cookie, ...x.headers } });
    assert.equal(await Z.pase(), llave, 'la misma mientras no venza'); quien = null; assert.equal((await con('/analizador/prueba/otra', '')).status, 404);
    let r = await con(`/analizador/prueba/${llave}`, ''); assert.equal(r.status, 303); assert.equal(r.headers.get('location'), '/analizador'); const galleta = r.headers.get('set-cookie').split(';')[0]; assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure/);
    assert.equal((await con('/analizador', galleta)).status, 302, 'el pase no quita la cuenta');
    quien = { ...BETO, operador: 'asignado' }; let x = await (await con('/analizador', galleta)).text(); assert.match(x, /name="q"/); assert.ok(!x.includes('Solo tú ves esto'));
    r = await con('/analizador/buscar', galleta, { method: 'POST', body: 'q=cafe+luna+merida', headers: { 'content-type': 'application/x-www-form-urlencoded' } }); assert.match(await r.text(), /Café Luna/); assert.equal(pedidosGoogle, 0);
    for (const mala of ['', 'analizador_prueba=x', `analizador_prueba=${'a'.repeat(20)}`]) assert.match(await (await con('/analizador', mala)).text(), /todavía no está abierto/);
    quien = JEFE; x = await (await con('/analizador', galleta)).text(); assert.match(x, /name="q"/); assert.ok(!x.includes('Solo tú ves esto'), 'con el pase, el general ve lo de un cliente'); assert.match(await (await con('/analizador', '')).text(), /Solo tú ves esto/);
    r = await con('/analizador/prueba/salir', galleta); assert.equal(r.status, 303); assert.match(r.headers.get('set-cookie'), /analizador_prueba=; .*Max-Age=0/); quien = { ...BETO, operador: 'asignado' };
    await q(`UPDATE prospeccion.config SET valor='${llave}|1' WHERE clave='analizador_prueba'`); assert.match(await (await con('/analizador', galleta)).text(), /todavía no está abierto/, 'vencido ya no sirve'); assert.notEqual(await Z.pase(), llave);
    await q('DELETE FROM prospeccion.analizador_busquedas');
  });
  await A.cambiar('analizador_clientes', true);
  let ruta;
  await t.test('un cliente: escribe su nombre, confirma, elige competencia y ve su análisis', async () => {
    quien = ANA; assert.ok(!(await ver('/analizador')).t.includes('Solo tú ves esto')); assert.equal((await manda('/analizador/buscar', { q: 'La, Mérida' })).s, 200, 'solo la ciudad no truena');
    let r = await manda('/analizador/buscar', { q: 'cafe luna merida' }); assert.equal(r.s, 200); assert.match(r.t, /Café Luna[\s\S]*El Sereno Café/, 'primero el que se llama así'); assert.ok(!r.t.includes('Kadus')); assert.equal(pedidosGoogle, 0, 'ya lo teníamos: no se paga');
    r = await manda('/analizador/elegir', { b: idBusqueda(r.t), i: '0' }); assert.equal(r.s, 303); assert.match(r.a, /^\/analizador\/\d+\/competencia$/); ruta = r.a.replace('/competencia', '');
    r = await ver(r.a); assert.match(r.t, /value="impala"/); assert.match(r.t, /value="burgers"/); assert.ok(!r.t.includes('value="cafe.luna"'), 'él no es su competencia');
    const cuerpo = new URLSearchParams([['c', 'kadus_mid'], ['c', 'impala'], ['otras', '@nueva.cuenta, @kadus_mid']]);
    r = await app.request(`${ruta}/competencia`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITIO }, body: `${cuerpo}%2C+%40sobra` }); assert.equal(r.status, 422); const dice = await r.text(); assert.match(dice, /role="alert">Elige tres a lo más/); assert.match(dice, /@sobra/, 'lo que escribió sigue ahí'); assert.match(dice, /value="impala" checked/);
    r = await manda(`${ruta}/competencia`, { otras: 'Café Impala' }); assert.equal(r.s, 422); assert.match(r.t, /no es una cuenta de Instagram/); assert.equal((await q('SELECT preguntado FROM prospeccion.analizador WHERE place_id=$1', ['p1'])).rows[0].preguntado, null, 'no se guardó a medias');
    r = await app.request(`${ruta}/competencia`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITIO }, body: cuerpo.toString() }); assert.equal(r.headers.get('location'), ruta);
    assert.deepEqual((await q('SELECT competidores FROM prospeccion.analizador WHERE place_id=$1', ['p1'])).rows[0].competidores, [{ usuario: 'kadus_mid', nombre: 'Kadus' }, { usuario: 'impala', nombre: 'Cafetería Impala' }, { usuario: 'nueva.cuenta', nombre: '' }], 'tres a lo más');
    r = await ver(ruta); assert.equal(r.s, 200);
    for (const x of ['Cafeterías en Mérida', '@impala', '@kadus_mid', '9.5', '211', '@viralmx', 'Forma m1', 'Forma s1', '@nueva.cuenta']) assert.ok(r.t.includes(x), x);
    for (const x of ['malo.mx', 'Publicación de cafe.luna', '2x1 por día']) assert.ok(!r.t.includes(x), `sobra ${x}`);
    assert.equal((await ver('/analizador')).a, ruta, 'al volver entra directo a su análisis');
  });
  await t.test('sus frases se escriben una vez y se guardan', async () => {
    await espera(async () => JSON.parse((await ver(`${ruta}/frases`)).t).frases.m1); assert.equal(pidioIA, 1);
    // Sin la segunda lectura, la que él mismo dice que supone algo no pasa; y si el modelo que razona no contesta sigue el de siempre.
    const F = await import('../src/analizador/frases.js'), pedidos = [], prueba = { id: 0, nombre: 'X', tipo: '', ciudad: '', direccion: '', frases: {}, intentos: {} }, idea = [{ id: 'z', nombre: 'z', gancho: 'z', pasos: [], vistas: [] }];
    assert.equal(await F.escribirFrases(prueba, idea, { pedir: async (o) => { if (o.schema.properties.revision) return { data: {} }; pedidos.push(o.chat || 'el de siempre'); if (o.chat) throw new Error('no contesta'); return { data: { frases: [{ id: 'z', frase: 'Hoy se antoja salir un rato', supone: pedidos.length < 3 ? 'que abren hoy' : '' }] } }; } }), 1);
    assert.deepEqual(pedidos, ['qwen4-max', 'el de siempre', 'qwen4-max', 'el de siempre']);
    // Otra lectura la revisa: la que no pasa se escribe de nuevo con el motivo, y a la tercera se queda sin frase. Si esa lectura falla, pasan las que ya pasaron el código.
    const textos = ['No todo cabe en una maleta', 'Cuando te acuerdas de esa tarde', 'Apartar tu lugar toma dos mensajes'], escribe = async (juez) => { const v = [], frases = []; const n = await F.escribirFrases(prueba, idea, { log: () => {}, pedir: async (o) => { if (o.schema.properties.revision) { frases.push(o.contenido); return juez(o); } v.push(o.contenido); return { data: { frases: [{ id: 'z', frase: textos[v.length - 1], supone: '' }] } }; } }); return { n, v, frases }; };
    let j = await escribe(async (o) => ({ data: { revision: [{ id: 'z', falla: /maleta/.test(o.contenido) ? 5 : 0, motivo: 'no habla de reservar' }] } })); assert.deepEqual([j.n, j.v.length], [1, 2]); assert.match(j.v[1], /YA ESCRIBISTE "No todo cabe en una maleta" y no sirve: no habla de reservar/); assert.match(j.frases[0], /z \| z \| z \| No todo cabe en una maleta/);
    const avisos = []; assert.equal(await F.escribirFrases(prueba, idea, { log: () => {}, pedir: async (o) => { if (o.schema.properties.revision) { avisos.push(o.contenido); return { data: { revision: [{ id: 'z', falla: 0, motivo: '' }] } }; } return { data: { frases: [{ id: 'z', frase: 'Aparta mesa para esa plática: [cómo se aparta]', supone: 'que se aparta' }] } }; } }), 1, 'con la segunda lectura, decide ella'); assert.match(avisos[0], /avisa que supone: que se aparta/);
    j = await escribe(async () => ({ data: { revision: [{ id: 'z', falla: 2, motivo: '' }] } })); assert.deepEqual([j.n, j.v.length], [0, 3]); j = await escribe(async () => { throw new Error('no contesta'); }); assert.deepEqual([j.n, j.v.length], [1, 1]);
    assert.match((await ver(ruta)).t, /este rincón de \[tu colonia\]/); await ver(ruta); assert.equal(pidioIA, 1);
    assert.equal(JSON.parse((await ver(`${ruta}/frases`)).t).escribiendo, false);
    await espera(async () => (await q(`SELECT 1 FROM prospeccion.gastos WHERE concepto='frases del analizador'`)).rows.length); // lo que cuestan queda anotado
    const { escribirFrases, TOPE_DIA } = await import('../src/analizador/frases.js'), otro = { id: 0, nombre: 'X', frases: {}, intentos: {} }, pide = () => assert.fail('pasó del tope'); await q(`INSERT INTO prospeccion.gastos (proveedor, concepto, usd) VALUES ('ia','frases del analizador',$1)`, [TOPE_DIA]);
    assert.equal(await escribirFrases(otro, [{ id: 'z', nombre: 'z', gancho: 'z', pasos: [], vistas: [] }], { pedir: pide }), 0); await q(`DELETE FROM prospeccion.gastos WHERE usd=$1`, [TOPE_DIA]);
  });
  await t.test('lo que Meta midió de un negocio no lo ve quien lo elige: nadie comprueba que sea suyo', async () => {
    await q(`CREATE TABLE prospeccion.resultados (pieza text, red text, permalink text, metricas jsonb, rasgos jsonb, negocio_id int, fuente text, publicada_en timestamptz)`);
    await q(`INSERT INTO prospeccion.resultados SELECT 'pz'||i, 'instagram', 'https://www.instagram.com/p/PRIVADO'||i||'/', jsonb_build_object('alcance', 100*i, 'me_gusta', 10*i), '{}', (SELECT id FROM prospeccion.negocios WHERE place_id='p1'), 'meta', now() - i * interval '1 day' FROM generate_series(1,4) i`);
    quien = ANA; let r = await ver(ruta); assert.equal(r.s, 200); assert.ok(!r.t.includes('Lo que publicamos por ti') && !r.t.includes('PRIVADO'));
    quien = JEFE; r = await ver(ruta); assert.match(r.t, /Lo que publicamos por ti/); quien = ANA;
  });
  await t.test('nadie ve ni toca lo de otro; el operador general sí lo ve', async () => {
    quien = BETO; for (const x of [ruta, `${ruta}/competencia`, `${ruta}/frases`, '/analizador/99999', '/analizador/99999999999']) { const r = await ver(x); assert.equal(r.s, 404, x); assert.ok(!r.t.includes('Café Luna')); }
    assert.equal((await manda(`${ruta}/competencia`, { otras: 'intruso' })).s, 404);
    const suya = (await q('SELECT id FROM prospeccion.analizador_busquedas LIMIT 1')).rows[0].id; assert.equal((await manda('/analizador/elegir', { b: suya, i: '0' })).s, 422, 'ni con la búsqueda de otro');
    for (const b of [{ b: 'x', i: '0' }, { b: suya }, {}]) assert.equal((await manda('/analizador/elegir', b)).s, 422);
    assert.equal((await q('SELECT count(*)::int n FROM prospeccion.analizador WHERE cuenta_id=$1', [BETO.id])).rows[0].n, 0);
    quien = JEFE; assert.equal((await ver(ruta)).s, 200); quien = null; assert.equal((await ver(ruta)).s, 302);
    quien = ANA; assert.equal((await manda('/analizador/buscar', { q: 'x' }, 'https://otro.mx')).s, 403);
    const r = await app.request('/analizador', { headers: { host: 'cafeluna.mx' } }); assert.equal(r.status, 404, 'en el dominio de un cliente no existe');
  });
  await t.test('Google: se cuenta cada búsqueda, hay tope por cuenta y un cliente tiene un negocio a la vez', async () => {
    quien = BETO; places = [{ id: 'g1', displayName: { text: 'Dental Sonríe' }, formattedAddress: 'Av. 1, 77500 Cancún, Q.R., México', primaryTypeDisplayName: { text: 'Clínica dental' } }];
    let r = await manda('/analizador/buscar', { q: 'Dental Sonríe, Cancún' }); assert.equal(pedidosGoogle, 1); assert.equal(Number((await q(`SELECT sum(usd) s FROM prospeccion.gastos WHERE proveedor='google_places'`)).rows[0].s), 0.035);
    r = await manda('/analizador/elegir', { b: idBusqueda(r.t), i: '0' }); const primero = r.a.replace('/competencia', ''); r = await manda(`${primero}/competencia`, { saltar: '1' }); assert.equal(r.a, primero);
    r = await ver(primero); assert.match(r.t, /Todavía no estudiamos tu giro en Cancún/); assert.match(r.t, />Clínica dental en Cancún</, 'su giro, con acentos'); assert.match((await ver(`${primero}/giro`)).t, /selected>Clínica dental</); assert.ok((await D.porEstudiar()).some((x) => x.ciudad === 'Cancún' && x.giro === 'clinica_dental'));
    places = [{ id: 'g2', displayName: { text: 'Café Cancún' }, formattedAddress: 'Av. 2, 77500 Cancún, Q.R., México', primaryTypeDisplayName: { text: 'Cafetería' } }];
    r = await manda('/analizador/buscar', { q: 'Café Cancún' }); r = await manda('/analizador/elegir', { b: idBusqueda(r.t), i: '0' }); const segundo = r.a.replace('/competencia', ''); assert.equal((await ver(primero)).s, 404); assert.equal((await ver('/analizador')).a, segundo);
    r = await ver(segundo); assert.match(r.t, /@viralmx/, 'lo viral sirve en cualquier ciudad'); assert.ok(!r.t.includes('@impala')); assert.match(r.t, /Todavía no tenemos publicaciones de tu competencia en Cancún/);
    places = []; for (let i = pedidosGoogle; i < D.TOPE.cliente; i++) assert.equal((await manda('/analizador/buscar', { q: `Nada ${i} zz` })).s, 422);
    const n = pedidosGoogle; r = await manda('/analizador/buscar', { q: 'Otra más zz' }); assert.match(r.t, /muchas búsquedas hoy/); assert.equal(pedidosGoogle, n, 'pasado el tope ya no pregunta');
    quien = ANA; places = []; await manda('/analizador/buscar', { q: 'Nada de Ana zz' }); assert.equal(pedidosGoogle, n + 1, 'el tope de uno no frena a otro');
  });
  await t.test('cambia su giro; pedir un estudio solo puede el operador general, y nunca con un cliente', async () => {
    const O = await import('../src/mes/estudio/objetivos.js'), mio = (await q('SELECT id FROM prospeccion.analizador WHERE cuenta_id=$1 AND activo', [BETO.id])).rows[0].id;
    quien = BETO; let r = await ver(`/analizador/${mio}/giro`); assert.match(r.t, /<option value="cafeteria" selected>/); assert.match(r.t, /Salones y jardines de eventos/);
    assert.equal((await manda(`/analizador/${mio}/giro`, { giro: 'inventado' })).s, 303); assert.equal((await q('SELECT giro FROM prospeccion.analizador WHERE id=$1', [mio])).rows[0].giro, 'cafeteria');
    await manda(`/analizador/${mio}/giro`, { giro: 'eventos' }); assert.equal((await q('SELECT giro FROM prospeccion.analizador WHERE id=$1', [mio])).rows[0].giro, 'eventos'); r = await ver(`/analizador/${mio}`); assert.match(r.t, /Salones y jardines de eventos en Cancún/); assert.ok(!r.t.includes('Estudiarlo ahora'));
    assert.equal((await manda(`/analizador/${mio}/estudiar`, {})).s, 404); assert.equal(await O.objetivoDe('eventos', 'Cancún'), null); quien = ANA; assert.equal((await manda(`/analizador/${mio}/giro`, { giro: 'bar' })).s, 404, 'el de otro no');
    quien = JEFE; r = await ver(`/analizador/${mio}`); assert.match(r.t, /Estudiarlo ahora/); assert.equal((await manda(`/analizador/${mio}/estudiar`, {})).s, 303); const o = await O.objetivoDe('eventos', 'Cancún'); assert.equal(o.estado, 'Quintana Roo'); assert.ok(o.pedido); assert.match((await ver(`/analizador/${mio}`)).t, /Ya está pedido/);
  });
  await t.test('un estudio vencido ya no se enseña', async () => { const a = await D.analisis({ nombre: 'X', giro: 'pizzeria', ciudad: 'Mérida', redes: {}, competidores: [] }); assert.deepEqual([a.competencia.length, a.falta.includes('mes')], [0, true]); });
  await t.test('la muestra: solo con su enlace, sin sesión, y no cambia al reiniciar', async () => {
    quien = null; const u = await Z.iniciarAnalizador({ pedir: async () => ({ data: { frases: [{ id: 'm1', frase }] } }) }), r = await ver(u.replace(SITIO, '')); assert.equal(r.s, 200); assert.match(r.t, /negocio de muestra/); assert.match(r.t, /@impala/); assert.match(r.t, /este rincón/); assert.match(r.t, /noindex/);
    assert.equal((await ver('/analizador/ejemplo/otra')).s, 404); assert.equal((await ver('/analizador/ejemplo/otra/frases')).s, 404); assert.equal(await Z.iniciarAnalizador({ pedir: async () => ({ data: {} }) }), u);
    const muestra = async () => JSON.parse((await ver(`${u.replace(SITIO, '')}/frases`)).t).frases.m1; assert.equal(await muestra(), frase, 'misma versión: no se borra');
    await q(`UPDATE prospeccion.config SET valor='vieja' WHERE clave='analizador_muestra_frases'`); const vueltas = [], F3 = await import('../src/analizador/frases.js');
    await Z.iniciarAnalizador({ pedir: async (o) => { if (o.schema.properties.revision) return { data: { revision: [] } }; vueltas.push(o.contenido); return { data: { frases: [{ id: 'm1', frase: vueltas.length === 1 ? '[Un momento del día] sin prisa' : 'Una frase nueva para abrir' }] } }; } });
    assert.equal(await muestra(), 'Una frase nueva para abrir', 'versión nueva: se reescribe'); assert.equal(vueltas.length, F3.INTENTOS, 'las que no contesta se piden hasta el tope'); assert.match(vueltas[1], /m1 .*YA ESCRIBISTE "\[Un momento del día\] sin prisa" y no sirve: es la plantilla sin escribir/, 'la que no pasa se pide otra vez con el motivo');
    assert.equal((await q(`SELECT count(*)::int n FROM prospeccion.analizador WHERE place_id='ejemplo'`)).rows[0].n, 1); assert.ok(registros.some((x) => x.includes('[analizador] clientes: ABIERTO')));
    assert.equal((await q('SELECT coalesce(sum(consultas),0)::int n FROM prospeccion.estudio_consultas')).rows[0].n, 0, 'ninguna búsqueda en redes');
  });
});
