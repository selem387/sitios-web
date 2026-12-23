// Un negocio, un operador (22-dic-2026): dos operadoras y la cuenta general recorren la lista y el editor con las rutas y la base
// reales (PRUEBAS_PG_URL; en CI hay una). Imports dinámicos: la base se lee al importar.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const PG = process.env.PRUEBAS_PG_URL;
test('Asignación: quien le da a "Editar sitios" se queda con el negocio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('asignacion');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  await edb.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/cuentas/index.js')).migrarCuentas();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), E = await import('../src/prospectos/editor.js');
  await N.migrarNegocios();
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); });

  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}`, url: `https://x.example/${i}` })));
  for (const [f, nom, op] of [['aaaa11', 'Café Uno'], ['bbbb11', 'Café Dos'], ['cccc11', 'Café Tres'], ['dddd11', 'Café de Jessica', 'intiviso.lab@gmail.com']]) await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, operadora) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5,$6)`, [`g-${f}`, f, nom, `tok-${f}`, ops, op || null]);

  const { Hono } = await import('hono');
  const app = new Hono();
  const de = (email, operador) => { const id = crypto.randomUUID(); return { email, operador, id, ids: [id] }; };
  const CUENTAS = { ana: de('Ana@x.mx', 'asignado'), bea: de('bea@x.mx', 'asignado'), general: de('g@x.mx', 'general') };
  const operador = async (c) => ({ cuenta: CUENTAS[c.req.header('x-quien')] });
  N.registrarNegocios(app, operador); E.registrarEditor(app, operador);
  const h = (quien) => ({ host: 'websites.timewins.ai', origin: 'https://websites.timewins.ai', 'x-quien': quien });
  const ver = (quien, ruta) => app.request(ruta, { headers: h(quien) }), post = (quien, ruta) => app.request(ruta, { method: 'POST', headers: h(quien) });
  const lista = async (quien) => (await (await ver(quien, '/negocios/datos')).json()).items;
  const folios = async (quien) => (await lista(quien)).map((x) => x.f).sort();
  const dueno = async (f) => (await q(`SELECT asignado_a FROM prospeccion.negocios WHERE folio=$1`, [f])).rows[0].asignado_a;
  const TODOS = ['aaaa11', 'bbbb11', 'cccc11', 'dddd11'];

  await t.test('al principio nadie tiene ninguno y todas ven todo; ver la lista no asigna', async () => {
    for (const k of ['ana', 'bea', 'general']) assert.deepEqual(await folios(k), TODOS, k);
    await ver('ana', '/negocios');
    for (const f of TODOS) assert.equal(await dueno(f), null, f);
  });
  await t.test('Ana le da a "Editar sitios": es suyo, Bea ya no lo ve y la general sí', async () => {
    const r = await ver('ana', '/editor/aaaa11/1');
    assert.equal(r.status, 200); assert.match(await r.text(), /data-lista="aprobar"/);
    assert.equal(await dueno('aaaa11'), 'ana@x.mx');
    assert.deepEqual(await folios('ana'), TODOS); assert.deepEqual(await folios('bea'), ['bbbb11', 'cccc11', 'dddd11']); assert.deepEqual(await folios('general'), TODOS);
    assert.doesNotMatch(await (await ver('bea', '/negocios')).text(), /Café Uno/, 'tampoco viene escondido en la página');
    assert.equal((await lista('general')).find((x) => x.f === 'aaaa11').o, 'ana@x.mx', 'la general ve de quién es');
  });
  await t.test('Bea lo abre desde una lista vieja o una liga: sale el cartel con el botón a la lista', async () => {
    for (const ruta of ['/editor/aaaa11/1', '/editor/aaaa11/3']) {
      const r = await ver('bea', ruta), html = await r.text();
      assert.equal(r.status, 409); assert.match(html, /<h2>Este negocio está asignado a otro operador<\/h2>/); assert.match(html, /<a class="b1" href="\/negocios">Regresar al listado de negocios<\/a>/);
      assert.equal(r.headers.get('cache-control'), 'no-store'); assert.doesNotMatch(html, /ana@x\.mx/i);
    }
    assert.equal((await ver('bea', '/editor/aaaa11')).headers.get('location'), '/editor/aaaa11/1');
  });
  await t.test('Bea tampoco puede cambiarle nada, y Ana sí', async () => {
    for (const a of ['quitar', 'mostrar', 'pedir', 'deshacer']) { const r = await post('bea', `/editor/aaaa11/2/${a}`); assert.equal(r.status, 409, a); assert.equal((await r.json()).mensaje, 'Este negocio está asignado a otro operador.'); }
    for (const a of ['html', 'version']) assert.equal((await ver('bea', `/editor/aaaa11/2/${a}`)).status, 409, a);
    for (const a of ['aprobar', 'quitar-aprobacion', 'generar', 'contesto', 'deshacer', 'ya-comente']) { const r = await post('bea', `/negocios/aaaa11/${a}`); assert.equal(r.status, 409, a); assert.equal((await r.json()).ok, false); }
    for (const a of ['enviar', 'seguir', 'responder', 'cobro']) { const r = await post('bea', `/negocios/aaaa11/${a}`); assert.equal(r.status, 409, a); assert.match(await r.text(), /asignado a otro operador/); }
    assert.equal((await (await post('ana', '/editor/aaaa11/2/quitar')).json()).ok, true);
    assert.equal((await (await post('ana', '/negocios/aaaa11/aprobar')).json()).ok, true);
    assert.equal((await lista('ana')).find((x) => x.f === 'aaaa11').e, 'listos'); assert.ok(!(await folios('bea')).includes('aaaa11'), 'en Por enviar tampoco');
  });
  await t.test('la general abre y edita cualquiera sin quedárselo ni quitárselo a nadie', async () => {
    for (const f of ['aaaa11', 'bbbb11']) assert.equal((await ver('general', `/editor/${f}/1`)).status, 200, f);
    assert.equal((await (await post('general', '/editor/bbbb11/2/quitar')).json()).ok, true);
    assert.equal(await dueno('aaaa11'), 'ana@x.mx'); assert.equal(await dueno('bbbb11'), null);
    assert.ok((await folios('bea')).includes('bbbb11'));
  });
  await t.test('las dos le dan al mismo tiempo: solo una se queda con él', async () => {
    for (let k = 0; k < 10; k++) {
      await q(`UPDATE prospeccion.negocios SET asignado_a=NULL WHERE folio='cccc11'`);
      const r = await Promise.all((k % 2 ? ['ana', 'bea'] : ['bea', 'ana']).map((x) => ver(x, '/editor/cccc11/1').then((y) => [x, y.status])));
      assert.deepEqual(r.map((x) => x[1]).sort(), [200, 409]);
      assert.equal(await dueno('cccc11'), `${r.find((x) => x[1] === 200)[0]}@x.mx`);
    }
  });
  await t.test('a quien se le mandó la revisión no cuenta como asignado', async () => {
    assert.equal((await lista('bea')).find((x) => x.f === 'dddd11').o, 'Yesica');
    assert.equal((await ver('bea', '/editor/dddd11/1')).status, 200);
    const n = (await q(`SELECT asignado_a, operadora FROM prospeccion.negocios WHERE folio='dddd11'`)).rows[0];
    assert.deepEqual([n.asignado_a, n.operadora], ['bea@x.mx', 'intiviso.lab@gmail.com'], 'el remitente del WhatsApp no cambia');
    assert.equal((await lista('general')).find((x) => x.f === 'dddd11').o, 'bea@x.mx');
  });
  await t.test('uno hecho en el chat queda de quien lo edita', async () => {
    const id = crypto.randomUUID(); await edb.crear({ id, usuario_id: 'web-aaaaaaaa1111', canal: 'web' });
    await edb.guardar(id, { brief: { negocio: { nombre: 'Galería Paso Lento' }, marca: { propuestas: { token: 'tokchat1234567890', opciones: JSON.parse(ops) } } } });
    await edb.q(`INSERT INTO cuentas_paginas (usuario_id, cuenta_id) VALUES ('web-aaaaaaaa1111',$1)`, [CUENTAS.ana.id]);
    const r = await post('ana', `/negocios/chat-${id}/editar`); assert.equal(r.status, 303);
    const dir = (await ver('ana', r.headers.get('location'))).headers.get('location'); assert.equal((await ver('ana', dir)).status, 200);
    const f = dir.split('/')[2]; assert.equal(await dueno(f), 'ana@x.mx'); assert.ok(!(await folios('bea')).includes(f)); assert.equal((await ver('bea', dir)).status, 409);
  });
  await t.test('"Info del negocio": sus datos y sus propuestas para cualquier operador, sin asignarlo; la de otro da el cartel', async () => {
    await q(`UPDATE prospeccion.negocios SET asignado_a=NULL, maps_url='https://maps.example/cafe', direccion='Calle 60', ocultas='[2]', redes='{"instagram":{"usuario":"cafe.dos","seguidores":1200}}' WHERE folio='bbbb11'`);
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, creado) SELECT id, 'ver', '2026-12-22T09:04:18Z' FROM prospeccion.negocios WHERE folio='bbbb11'`);
    for (const k of ['ana', 'bea', 'general']) {
      const r = await ver(k, '/negocios/bbbb11/info'), h = await r.text();
      assert.match(h, /<li>22 dic 2026, 3:04\s?a\.\s?m\.: se abrió su liga/, 'la hora de Mérida, no la técnica');
      assert.equal(r.status, 200, k); assert.match(h, /<title>Info del negocio · Café Dos<\/title>/); assert.match(h, /<b>Info del negocio<\/b>/);
      for (const x of ['https://maps.example/cafe', '@cafe.dos', 'Calle 60', 'Sus 5 propuestas', 'Actividad']) assert.ok(h.includes(x), x);
      assert.equal([...h.matchAll(/href="https:\/\/timewins\.site\/p\/bbbb11\/\d\?eq=1"/g)].length, 5, 'un botón por propuesta, y no cuentan como visita');
      assert.match(h, /href="\/negocios">Regresar al listado de negocios</); assert.doesNotMatch(h, /\/prospectos|Autorizar envío/);
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }
    assert.equal(await dueno('bbbb11'), null, 'mirar la info no lo asigna');
    assert.match(await (await ver('ana', '/negocios')).text(), /Info del negocio/); assert.doesNotMatch(await (await ver('ana', '/negocios')).text(), /Vista del negocio/);
    await q(`UPDATE prospeccion.negocios SET asignado_a='ana@x.mx' WHERE folio='bbbb11'`);
    assert.equal((await ver('ana', '/negocios/bbbb11/info')).status, 200); assert.equal((await ver('general', '/negocios/bbbb11/info')).status, 200);
    const r = await ver('bea', '/negocios/bbbb11/info'); assert.equal(r.status, 409); assert.match(await r.text(), /asignado a otro operador/);
    assert.equal((await ver('ana', '/negocios/zzzz99/info')).status, 404);
  });
  await t.test('"Editar publicaciones": cuenta las hechas, abre su calendario de equipo y respeta la asignación', async () => {
    const M = await import('../src/mes/generar.js'), C = await import('../src/calendario/index.js');
    await M.migrar(); await C.migrar();
    await q(`UPDATE prospeccion.negocios SET asignado_a=NULL WHERE folio IN ('bbbb11','cccc11')`);
    const pub = async (k, f) => (await lista(k)).find((x) => x.f === f).pub, ruta = '/negocios/cccc11/publicaciones';
    assert.equal(await pub('ana', 'cccc11'), 0);
    const vacio = await ver('ana', ruta); assert.equal(vacio.status, 404); assert.match(await vacio.text(), /todavía no tiene publicaciones/);
    assert.equal(await dueno('cccc11'), null, 'sin publicaciones no se queda con él');
    // Mes a medio hacer: su calendario ya existe con la referencia, pero el mes todavía no lo tiene puesto.
    const tok = 'a'.repeat(22), ps = [{ estado: 'lista' }, { estado: 'lista' }, { estado: 'pendiente' }];
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, publicaciones) SELECT id, '2027-01', $1 FROM prospeccion.negocios WHERE folio='cccc11'`, [JSON.stringify(ps)]);
    await edb.q(`INSERT INTO calendarios (token, referencia, negocio, mes, publicaciones) VALUES ($1,'prospecto:cccc11:2027-01','Café Tres','2027-01','[]')`, [tok]);
    assert.equal(await pub('ana', 'cccc11'), 2, 'solo las que ya están hechas');
    assert.ok(!JSON.stringify(await lista('ana')).includes(tok), 'el token no sale a la página');
    const r = await ver('ana', ruta); assert.equal(r.status, 302); assert.match(r.headers.get('location'), new RegExp(`/calendario/${tok}\\?eq=1$`)); assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(await dueno('cccc11'), 'ana@x.mx', 'como al editar sus sitios: se queda con él');
    const b = await ver('bea', ruta); assert.equal(b.status, 409); assert.match(await b.text(), /asignado a otro operador/);
    assert.equal((await ver('general', ruta)).status, 302); assert.equal(await dueno('cccc11'), 'ana@x.mx');
    assert.equal((await ver('ana', '/negocios/zzzz99/publicaciones')).status, 404);
  });
  await t.test('"Liberar negocio": una operadora no lo ve ni puede usarlo, ni con la dirección directa', async () => {
    await q(`UPDATE prospeccion.negocios SET asignado_a='ana@x.mx', asignado_en=now() WHERE folio='aaaa11'`);
    for (const k of ['ana', 'bea']) {
      assert.ok((await lista(k)).every((x) => !('lib' in x)), `${k}: su lista no trae el botón`);
      assert.doesNotMatch(await (await ver(k, '/negocios')).text(), /"lib":/);
      for (const f of ['aaaa11', 'dddd11', 'zzzz99']) {
        const r = await post(k, `/negocios/${f}/liberar`);
        assert.equal(r.status, 403, `${k} ${f}`); assert.equal((await r.json()).motivo, 'Solo la cuenta general puede liberar un negocio.');
      }
      assert.equal((await ver(k, '/negocios/aaaa11/liberar')).status, 404, 'abrir la dirección tampoco hace nada');
    }
    assert.equal(await dueno('aaaa11'), 'ana@x.mx', 'sigue siendo de Ana, ni ella misma lo suelta');
    assert.equal((await (await import('../src/prospectos/asignacion.js')).liberar({ id: 1 }, null)).ok, false, 'sin cuenta no se libera');
    const r = await app.request('/negocios/aaaa11/liberar', { method: 'POST', headers: { ...h('general'), origin: 'https://otro.example' } });
    assert.equal(r.status, 403); assert.equal(await dueno('aaaa11'), 'ana@x.mx', 'desde otro sitio no');
  });
  await t.test('la general lo libera: vuelve al listado de todas y lo toma quien lo edite', async () => {
    const antes = (await q(`SELECT * FROM prospeccion.negocios WHERE folio='aaaa11'`)).rows[0];
    await q(`UPDATE prospeccion.negocios SET asignado_a=NULL WHERE folio='cccc11'`);
    const l = await lista('general');
    assert.equal(l.find((x) => x.f === 'aaaa11').lib, 1); assert.ok(!('lib' in l.find((x) => x.f === 'cccc11')), 'el que nadie tiene no lleva botón');
    assert.ok(!(await folios('bea')).includes('aaaa11'));
    const r = await post('general', '/negocios/aaaa11/liberar'); assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true, mensaje: 'Café Uno quedó libre. Ya aparece en el listado de todas las operadoras.' });
    for (const k of ['ana', 'bea', 'general']) assert.ok((await folios(k)).includes('aaaa11'), k);
    const x = (await lista('general')).find((y) => y.f === 'aaaa11'); assert.ok(!('lib' in x)); assert.equal(x.o, ''); assert.equal(x.e, 'listos', 'sigue en su etapa');
    const luego = (await q(`SELECT * FROM prospeccion.negocios WHERE folio='aaaa11'`)).rows[0];
    assert.deepEqual({ ...luego }, { ...antes, asignado_a: null, asignado_en: null }, 'no cambia nada más');
    assert.equal((await (await post('general', '/negocios/aaaa11/liberar')).json()).ok, true, 'otra vez no falla');
    assert.equal((await ver('bea', '/editor/aaaa11/1')).status, 200); assert.equal(await dueno('aaaa11'), 'bea@x.mx');
    assert.ok(!(await folios('ana')).includes('aaaa11')); assert.equal((await ver('ana', '/editor/aaaa11/1')).status, 409);
  });
  await t.test('los tres de Yesica quedan a su nombre una sola vez, sin quitarle nada a nadie', async () => {
    const { asignarYesicaUnaVez, YESICA } = await import('../src/prospectos/asignar_yesica.js');
    await q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
    await q(`UPDATE prospeccion.negocios SET asignado_a=NULL, asignado_en=NULL WHERE folio IN ('aaaa11','bbbb11')`); await q(`UPDATE prospeccion.negocios SET asignado_a='bea@x.mx' WHERE folio='cccc11'`);
    CUENTAS.yesica = de('Intiviso.Lab@gmail.com', 'asignado');
    const dicho = [], folios3 = ['aaaa11', 'bbbb11', 'cccc11', 'zzzz99'], va = () => asignarYesicaUnaVez({ folios: folios3, decir: (x) => dicho.push(x) });
    const rs = await Promise.all([va(), va()]);
    assert.deepEqual(Object.assign({}, ...rs), { aaaa11: 'asignado', bbbb11: 'asignado', cccc11: 'lo tiene otra persona', zzzz99: 'no existe' });
    assert.deepEqual([await dueno('aaaa11'), await dueno('bbbb11'), await dueno('cccc11')], [YESICA, YESICA, 'bea@x.mx']);
    for (const f of ['aaaa11', 'bbbb11']) { assert.ok((await folios('yesica')).includes(f)); assert.ok(!(await folios('ana')).includes(f)); assert.ok((await folios('general')).includes(f)); }
    assert.ok(dicho.some((x) => /Blanca ve \d+ y de esos tres: ninguno/.test(x)), dicho.join(' | '));
    await post('general', '/negocios/aaaa11/liberar'); assert.deepEqual(await va(), {}); assert.equal(await dueno('aaaa11'), null, 'si se libera, otro arranque no se lo devuelve');
  });
  await t.test('el editor que abre el negocio no cambia', async () => {
    const r = await app.request('/x'); assert.equal(r.status, 404);
    const c = { req: { path: '/p/aaaa11/1/editar', method: 'GET', query: () => undefined, header: () => undefined }, html: (b, s = 200) => ({ b, s }), text: (b, s = 200) => ({ b, s }), json: (b, s = 200) => ({ b, s }), redirect: (b, s) => ({ b, s }) };
    const e = await E.atenderEditorNegocio(c, '/p/aaaa11/1/editar', ''); assert.equal(e.s, 200); assert.doesNotMatch(e.b, /asignado a otro/);
  });
});
