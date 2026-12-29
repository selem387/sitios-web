// Pedir un giro en una ciudad (27-dic-2026), con Postgres (PRUEBAS_PG_URL) y ScrapeCreators y la IA simulados: se hace una vez, no le quita su
// lugar a los de Mérida, no guarda quién comentó y se puede volver a analizar sin gastar.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL;
test('Giro y ciudad configurables', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('objetivos');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; delete process.env.SCRAPECREATORS_KEY; delete process.env.ESTUDIO_TOPE_MES;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL, tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric,
    resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS redes_estado text, ADD COLUMN IF NOT EXISTS redes_datos jsonb');
  await (await import('../src/mes/index.js')).migrar?.();
  const E = await import('../src/mes/estudio/index.js'), O = await import('../src/mes/estudio/objetivos.js'), P = await import('../src/mes/estudio/pagina.js'), A = await import('../src/prospectos/automaticos.js'), S = await import('../src/mes/estudio/consultas.js'), { Hono } = await import('hono');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await E.migrar();

  const ahora = new Date(), hace = (d) => Math.floor((ahora - d * 86400e3) / 1000), pedidas = [], GENTE = 'maria.lopez.privada', DIJO = 'mi hija cumple quince, precio?';
  const falso = ({ quedan = 99, anotar = async () => {} } = {}) => ({ saldo: () => 900, verSaldo: async () => 900, async pedir(ruta, p) {
    if (quedan-- <= 0) throw new S.SinPresupuesto('tope');
    pedidas.push([ruta, p]); await anotar(1);
    if (/adLibrary/.test(ruta)) return { searchResults: [1, 2].map((i) => ({ ad_archive_id: `${pedidas.length}${i}`, page_name: `Salón ${i}`, start_date: hace(40 + i), is_active: true, collation_count: 1, snapshot: { body: { text: `Renta de salón ${i} para bodas en Uruapan, cotiza hoy` }, link_url: 'https://wa.me/52' } })) };
    if (/user\/posts/.test(ruta)) return { items: [90, 10, 11, 9, 10, 10, 10].map((n, i) => ({ code: `${p.handle}${i}`, taken_at: hace(i + 3), like_count: n, comment_count: i ? 0 : 5, play_count: n * 50, caption: { text: i === 3 ? `${'a'.repeat(399)}🎉 y más` : `Tu boda ${i} en nuestro jardín de eventos` } })) };
    if (/post\/comments/.test(ruta)) return { comments: [{ text: DIJO, user: { username: GENTE, id: '1' } }, { text: 'Info', user: { username: 'otro.nombre' } }] };
    if (/suggestions/.test(ruta)) return { suggestions: [{ text: 'salon de eventos para xv' }] };
    if (/search\/profiles/.test(ruta)) return { profiles: [{ username: 'salon.lejos', full_name: 'Salón de eventos', biography: 'Monterrey' }, { username: 'jardin.aqui', full_name: 'Jardín de eventos', biography: 'Morelia, Mich. Michoacán' }, { username: 'zapatos', full_name: 'Zapatería' }, { username: 'privado', full_name: 'Salón de eventos', is_private: true }] };
    if (/reels/.test(ruta)) return { reels: [{ shortcode: 'R1', url: 'https://www.instagram.com/reel/R1/', caption: 'Mis xv años', taken_at: hace(1), like_count: 900, comment_count: 2, owner: { username: 'v' }, comments: [{ text: 'Cuánto cuesta?', owner: { username: GENTE } }] }] };
    if (/tiktok\/search/.test(ruta)) return { search_item_list: [1, 2, 3, 4].map((i) => ({ aweme_info: { aweme_id: `${pedidas.length}${i}`, create_time: hace(1), desc: 'xv años en el salón #misxv', author: { unique_id: `u${i}` }, statistics: { digg_count: 1000 * i, share_count: 3, collect_count: 9, play_count: 9000 } } })) };
    return { transcript: '' };
  } });
  const pedir = async (o) => { const n = /hasta (\d+)/.exec(o.contenido)[1] - 2; return { model: 'qwen-plus', usage: { input_tokens: 10, output_tokens: 10 }, data: { formulas: Array.from({ length: n }, (_, i) => ({ nombre: `Forma ${'abcdefghij'[i]}`, gancho: 'Abre con [una duda de sus clientes]', pasos: ['Responde con [su espacio]', 'Invita a venir'], ritmo: 'medio', angulos: ['pregunta'], con_fotos: true, evidencias: ['h1', 'h2'], por_que: 'x' })) } }; };
  const deps = { cliente: falso, pedir, giros: async () => [] }, dicho = [], log = (x) => dicho.push(x), pasada = (o = {}) => E.pasada({ deps, clave: () => true, prendido: async () => true, log, ahora, ...o });
  const uno = async (sql, p) => (await q(sql, p)).rows[0];

  await t.test('Uruapan se pide una sola vez, con su competencia y la cuenta del salón aparte', async () => {
    assert.equal(await O.sembrar(), true); assert.equal(await O.sembrar(), false);
    const o = await O.objetivoDe('eventos', 'uruapan'); assert.equal(o.cuentas.length, 8); assert.equal(o.propia, 'cherangueraneventos'); assert.equal(o.renovar, false); assert.ok(o.pedido);
  });
  await t.test('se hace antes que lo de siempre, con su ciudad en cada búsqueda y sin pasar de lo dicho', async () => {
    const r = await pasada(); assert.deepEqual([r.clave, r.ciudad, r.tipo, r.estado], ['eventos', 'Uruapan', 'mes', 'listo']);
    assert.match(pedidas[0][1].query, /uruapan$/); assert.ok(pedidas.length <= 18); assert.ok(pedidas.length <= E.cuestaDe('mes', await O.objetivoDe('eventos', 'Uruapan')));
    assert.ok(!pedidas.some(([, p]) => p.include_replies), 'las respuestas cuestan quince: nunca');
    const f = await uno(`SELECT * FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`); assert.match(f.formulas[0].id, /^eventos-uruapan-\d{4}-\d\d-1$/); assert.ok(f.hallazgos.some((h) => h.tipo === 'anuncio')); assert.ok(!f.hallazgos.some((h) => h.autor === 'cherangueraneventos'), 'lo suyo no es su competencia');
    assert.equal(f.analisis.propia.autor, 'cherangueraneventos'); assert.ok(f.analisis.propia.mejores.length); assert.equal(f.analisis.dudas.dudas[0].duda, 'Cuánto cuesta'); assert.deepEqual(f.analisis.sugerencias, ['salon de eventos para xv']); assert.equal(f.analisis.con_vistas, 56); assert.ok(f.version >= 1); assert.ok(f.analisis.calidad.secciones >= 3); assert.equal(f.crudo.anuncios.length, 4); assert.ok(!JSON.stringify(f.crudo.anuncios).includes('wa.me/52'), 'de la liga solo queda el sitio');
    const s = await pasada(); assert.deepEqual([s.tipo, s.estado], ['semana', 'listo']); assert.equal(pedidas.find(([x]) => /reels\/search/.test(x))[1].query, 'salón de eventos');
    assert.deepEqual(await pasada(), { nada: true }); assert.equal((await O.objetivoDe('eventos', 'Uruapan')).pedido, null);
  });
  await t.test('no queda en la base quién comentó ni lo que escribió', async () => {
    const todo = JSON.stringify((await q('SELECT * FROM prospeccion.estudios')).rows); assert.ok(!todo.includes(GENTE)); assert.ok(!todo.includes('mi hija')); assert.ok(!dicho.join().includes(GENTE));
  });
  await t.test('no se renueva solo si no se marcó, y si se marcó va después de los de Mérida', async () => {
    const luego = new Date(+ahora + 40 * 86400e3), giros = async () => [{ clave: 'cafeteria', negocios: 1 }]; assert.equal(await E.siguiente({ ahora: luego, giros: async () => [] }), null);
    await O.ponerObjetivo({ giro: 'eventos', ciudad: 'Uruapan', renovar: true, pedir: false }); const o = await O.objetivoDe('eventos', 'Uruapan'); assert.equal(o.cuentas.length, 8, 'lo que no se manda se queda'); assert.equal(o.estado, 'Michoacán');
    assert.equal((await E.siguiente({ ahora: luego, giros })).clave, 'cafeteria'); assert.equal((await E.siguiente({ ahora: luego, giros: async () => [] })).clave, 'eventos');
    await O.ponerObjetivo({ giro: 'eventos', ciudad: 'Uruapan', renovar: false, pedir: false });
  });
  await t.test('otra ciudad sin competencia dicha: la busca una vez, y no paga otra vez lo viral', async () => {
    const antes = pedidas.length; await O.ponerObjetivo({ giro: 'eventos', ciudad: 'Morelia', estado: 'Mich.' });
    assert.equal((await pasada()).ciudad, 'Morelia'); const nuevas = pedidas.slice(antes); assert.equal(nuevas.filter(([x]) => /search\/profiles/.test(x)).length, 1); assert.ok(!nuevas.some(([, p]) => ['zapatos', 'privado'].includes(p.handle)));
    assert.deepEqual((await O.objetivoDe('eventos', 'Morelia')).cuentas.map((c) => c.usuario), ['jardin.aqui', 'salon.lejos'], 'primero la de ahí'); const n = pedidas.length; assert.deepEqual(await pasada({ ahora: new Date() }), { nada: true }); assert.equal(pedidas.length, n);
  });
  await t.test('cambian las cuentas que se hacen: se repiten desde lo guardado sin gastar, y si truenan se queda lo de antes', async () => {
    const V = (await import('../src/mes/estudio/medidas.js')).VERSION_ANALISIS, n = pedidas.length, antes = (await uno(`SELECT analisis FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`)).analisis;
    assert.equal(await E.reanalizar({ log, version: V }), 0, 'al día');
    assert.equal(await E.reanalizar({ log, version: V + 1, calcular: () => { throw new Error('mal hecho'); } }), 0); assert.deepEqual((await uno(`SELECT analisis FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`)).analisis, antes); assert.ok(dicho.some((x) => /se queda el anterior \(mal hecho\)/.test(x)));
    assert.equal(await E.reanalizar({ log, version: V + 1 }), 3); assert.deepEqual((await uno(`SELECT analisis FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`)).analisis, antes); assert.equal(pedidas.length, n);
    // Una versión que saca menos con lo mismo no se queda, y se dice.
    await E.reanalizar({ log, version: V + 2, calcular: () => ({ publicaciones: 0 }) }); assert.deepEqual((await uno(`SELECT analisis FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`)).analisis, antes); assert.ok(dicho.some((x) => /^EMPEORA eventos-uruapan mes/.test(x)));
    // Marcha atrás: la guardada quedó con una versión más nueva y se vuelve a calcular con la que hay, aunque saque menos.
    await q(`UPDATE prospeccion.estudios SET analisis = analisis || '{"calidad":{"secciones":9}}' WHERE ciudad='Uruapan' AND tipo='mes'`); assert.equal(await E.reanalizar({ log }), 3); assert.deepEqual((await uno(`SELECT analisis FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`)).analisis, antes);
    await E.decirCalidad({ log }); assert.ok(dicho.some((x) => /^calidad eventos-uruapan mes \S+ v\d+: \{.*"secciones":\d/.test(x))); assert.ok(dicho.some((x) => /^calidad en total/.test(x)));
  });
  await t.test('si cambian las reglas, los hallazgos ya leídos se vuelven a escoger sin gastar y sin cambiarles el número', async () => {
    const f = await uno(`SELECT * FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`), de = (l) => l.map((h) => `${h.id} ${h.url}`), n = pedidas.length;
    assert.deepEqual(de(E.depurar(f, { giro: (await import('../src/mes/estudio/giros.js')).giroPorClave('eventos'), objetivo: null }).filter((h) => h.tipo === 'competencia')), de(f.hallazgos.filter((h) => h.tipo === 'competencia')));
    const ajeno = { ...f.hallazgos.find((h) => h.tipo === 'anuncio'), id: 'h99', url: 'https://www.facebook.com/ads/library/?id=99999' };
    await q('UPDATE prospeccion.estudios SET hallazgos=$2, version=1 WHERE id=$1', [f.id, JSON.stringify([...f.hallazgos.slice(1), ajeno])]); await E.reanalizar({ log });
    const g = await uno(`SELECT hallazgos FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`); assert.ok(!g.hallazgos.some((h) => h.id === 'h99'), 'el que ya no cumple se va'); assert.deepEqual(de(g.hallazgos.slice(0, -1)), de(f.hallazgos.slice(1))); assert.equal(g.hallazgos.at(-1).url, f.hallazgos[0].url, 'y el que faltaba entra'); assert.equal(pedidas.length, n);
    await q('UPDATE prospeccion.estudios SET hallazgos=$2 WHERE id=$1', [f.id, JSON.stringify(f.hallazgos)]);
  });
  await t.test('un estudio que quedó corto se retoma: no paga otra vez lo que ya leyó', async () => {
    const f = await uno(`SELECT * FROM prospeccion.estudios WHERE ciudad='Uruapan' AND tipo='mes'`), viejo = { ...f.crudo, comentadas: 0, dudas: null }; delete viejo.anuncios; const n = pedidas.length;
    await q(`UPDATE prospeccion.estudios SET estado='vacio', version=1, hallazgos='[]', crudo=$2 WHERE id=$1`, [f.id, JSON.stringify(viejo)]);
    assert.equal(await O.retomarUruapan(), true); assert.equal(await O.retomarUruapan(), false); const r = await pasada({ ahora: new Date() }); assert.deepEqual([r.ciudad, r.tipo, r.estado], ['Uruapan', 'mes', 'listo']);
    assert.deepEqual(pedidas.slice(n).map(([x]) => x.split('/').pop()), ['ads', 'ads', 'comments', 'comments', 'comments']);
  });
  await t.test('la pantalla: un giro nuevo con sus palabras, solo el operador general y desde el mismo sitio', async () => {
    await S.guardarClave('claveDePrueba123456'); await A.cambiar('estudio_giro', false);
    let quien = { operador: 'general' }; const app = new Hono(), SITIO = 'https://websites.timewins.ai'; P.registrarEstudio(app, async (c) => (quien ? { cuenta: quien } : { res: c.redirect('/entrar', 302) }), { mismoSitio: async (c) => c.req.header('origin') === SITIO, estudioDeps: deps });
    const manda = (d, origin = SITIO) => app.request('/negocios/estudio/objetivo', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin }, body: new URLSearchParams(d).toString() });
    let x = await (await app.request('/negocios/estudio')).text(); assert.match(x, /Salones y jardines de eventos en Uruapan/); assert.match(x, /<option value="eventos">/); assert.match(x, /Quintana Roo/);
    const dental = { giro: 'otro', nombre: 'Clínicas <b>dentales</b>', busca: 'dentista, ortodoncia', reconoce: 'brackets', excluye: 'vacante', ciudad: 'Cancún', estado: 'Quintana Roo', cuentas: '@dental.uno https://www.instagram.com/dental2/', propia: '' };
    assert.equal((await manda(dental, 'https://otro.mx')).status, 403); quien = null; assert.equal((await manda(dental)).status, 302); quien = { operador: 'general' };
    assert.equal((await manda({ ...dental, ciudad: '' })).status, 400); assert.equal((await manda({ ...dental, nombre: '' })).status, 400); assert.equal((await q('SELECT count(*)::int n FROM prospeccion.estudio_giros')).rows[0].n, 0);
    assert.equal((await manda(dental)).status, 303); const o = (await O.objetivos()).find((y) => y.ciudad === 'Cancún'); assert.deepEqual(o.cuentas.map((c) => c.usuario), ['dental.uno', 'dental2']); assert.equal(o.estado, 'Quintana Roo');
    x = await (await app.request('/negocios/estudio')).text(); assert.ok(!x.includes('<b>dentales</b>')); assert.match(x, /Pedido, se hace en unos minutos/);
  });
});
