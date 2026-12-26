// /negocios/estudio con Postgres (PRUEBAS_PG_URL): pegar la clave de ScrapeCreators y probar un solo giro con todo apagado. Servicios simulados.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL, CLAVE = 'claveDePrueba1234567890';
test('Página del estudio por giro', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('estudio_pagina');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; delete process.env.SCRAPECREATORS_KEY;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL, tipo text, direccion text, telefono text, celular text, token text, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS redes_estado text, ADD COLUMN IF NOT EXISTS redes_datos jsonb');
  await (await import('../src/mes/generar.js')).migrarMeses?.();
  const { Hono } = await import('hono'), P = await import('../src/mes/estudio/pagina.js'), S = await import('../src/mes/estudio/consultas.js'), E = await import('../src/mes/estudio/index.js'), A = await import('../src/prospectos/automaticos.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await (await import('../src/mes/index.js')).migrar?.();

  const hace = (d) => Math.floor((Date.now() - d * 86400e3) / 1000), registros = [];
  let credito = 1200, pedidas = 0, quien = { operador: 'general' };
  const falso = ({ clave = CLAVE, anotar = async () => {} } = {}) => ({ saldo: () => credito, verSaldo: async () => { if (clave !== CLAVE) throw new Error('ScrapeCreators saldo 401'); return credito; }, async pedir(ruta) {
    pedidas++; credito--; await anotar(1);
    if (/adLibrary/.test(ruta)) return { searchResults: [1, 2, 3].map((i) => ({ ad_archive_id: `${pedidas}${i}`, page_name: `Coffee ${i} <b>`, start_date: hace(40 + i), is_active: true, collation_count: 1, snapshot: { body: { text: `Tu café número ${pedidas} ${i} en Mérida te espera con pan recién hecho` } } })) };
    if (/tiktok\/search/.test(ruta)) return { search_item_list: [1, 2, 3, 4].map((i) => ({ aweme_info: { aweme_id: `${pedidas}${i}`, create_time: hace(1), desc: 'latte de cafeteria', author: { unique_id: `u${pedidas}${i}` }, statistics: { digg_count: 1000 * i, play_count: 90000 * i, share_count: 50, comment_count: 20 } } })) };
    return { reels: [], items: [], transcript: '' };
  } });
  const pedir = async (o) => { const n = /hasta (\d+)/.exec(o.contenido)[1] - 2, h = [...o.contenido.matchAll(/\b(h\d+)\b/g)].map((x) => x[1]); return { model: 'claude-opus-5-6', usage: { input_tokens: 10, output_tokens: 10 }, data: { formulas: Array.from({ length: n }, (_, i) => ({ nombre: `Forma ${i}`, gancho: 'Abre con una pregunta', pasos: ['Pregunta', 'Muestra el plato', 'Invita'], ritmo: 'medio', angulos: ['producto'], con_fotos: true, evidencias: [...new Set(h)].slice(0, 2), por_que: 'La gente contesta' })) } }; };
  const app = new Hono();
  P.registrarEstudio(app, async (c) => (quien ? { cuenta: quien } : { res: c.redirect('/entrar', 302) }), { mismoSitio: async (c) => c.req.header('origin') === 'https://websites.timewins.ai', estudioDeps: { cliente: falso, pedir } });
  const ver = async () => { const r = await app.request('/negocios/estudio'); return { r, t: await r.text() }; };
  const mandar = (ruta, datos, h = { origin: 'https://websites.timewins.ai' }) => app.request(`/negocios/estudio/${ruta}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...h }, body: new URLSearchParams(datos).toString() });
  const espera = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((s) => setTimeout(s, 50)); } assert.fail('no terminó'); };
  const log = console.log; console.log = (...x) => registros.push(x.join(' ')); t.after(() => { console.log = log; });

  await t.test('solo la abre el operador general, y desde el mismo sitio', async () => {
    quien = { operador: 'yesica' }; assert.equal((await app.request('/negocios/estudio')).headers.get('location'), '/negocios'); assert.equal((await mandar('clave', { clave: CLAVE })).status, 302);
    quien = null; assert.equal((await app.request('/negocios/estudio')).headers.get('location'), '/entrar');
    quien = { operador: 'general' }; assert.equal((await mandar('clave', { clave: CLAVE }, { origin: 'https://otro.mx' })).status, 403); assert.equal(S.hayClave(), false);
  });
  await t.test('sin clave explica qué hacer y no gasta', async () => {
    const { r, t: x } = await ver(); assert.equal(r.status, 200); assert.match(x, /https:\/\/app\.scrapecreators\.com/); assert.match(x, /type="password"/);
    assert.equal((await mandar('probar', { giro: 'cafeteria' })).status, 400); assert.equal(pedidas, 0);
  });
  await t.test('una clave mala no se guarda y no se repite en la página', async () => {
    for (const mala of ['hola', 'otraClaveQueNoSirve999']) { const r = await mandar('clave', { clave: mala }), x = await r.text(); assert.equal(r.status, 400); assert.ok(!x.includes(mala)); }
    assert.equal(await S.cargarClave(), false); assert.equal(pedidas, 0);
  });
  await t.test('al guardar la buena hace solo cafeterías, sin encender nada', async () => {
    assert.equal((await mandar('clave', { clave: ` ${CLAVE} ` })).status, 303);
    await espera(async () => registros.some((x) => /terminada/.test(x)));
    const f = (await q('SELECT giro, tipo, estado, consultas FROM prospeccion.estudios ORDER BY tipo')).rows;
    assert.deepEqual(f.map((x) => [x.giro, x.tipo, x.estado]), [['cafeteria', 'mes', 'listo'], ['cafeteria', 'semana', 'listo']]);
    assert.equal(f[0].consultas + f[1].consultas, pedidas); assert.ok(pedidas <= E.CUESTA.mes + E.CUESTA.semana);
    const i = await A.interruptores(true); assert.equal(i.estudio_giro, false); assert.equal(i.estudio_textos, false);
    assert.ok(registros.some((x) => x.includes(`crédito 1200 -> ${credito}`)));
  });
  await t.test('la página muestra lo encontrado y nunca la clave; repetir no gasta', async () => {
    const { t: x } = await ver(); assert.match(x, /1,19\d/); assert.match(x, /Forma 0/); assert.ok(!x.includes('Coffee 1 <b>'), 'lo de afuera va escapado');
    assert.ok(!x.includes(CLAVE)); assert.ok(!registros.some((r) => r.includes(CLAVE)));
    const antes = pedidas, n = registros.length; await mandar('probar', { giro: 'cafeteria' }); await espera(async () => registros.slice(n).some((r) => /terminada/.test(r))); assert.equal(pedidas, antes);
  });
  await t.test('las fórmulas de reglas anteriores se rehacen una vez, sin búsquedas, y no si un negocio ya las usa', async () => {
    const antes = pedidas, deps = { pedir }, viejo = () => q(`UPDATE prospeccion.estudios SET gasto = gasto - 'version' - 'intento_version', formulas='[]'`);
    assert.equal(await E.rehacerFormulas({ deps }), 0, 'las nuevas ya están al día');
    await viejo(); assert.equal(await E.rehacerFormulas({ deps }), 2); assert.equal(await E.rehacerFormulas({ deps }), 0); assert.equal(pedidas, antes);
    assert.ok((await q('SELECT formulas FROM prospeccion.estudios')).rows.every((f) => f.formulas.length));
    await q(`UPDATE prospeccion.estudios SET gasto = gasto - 'version' - 'intento_version'`);
    assert.equal(await E.rehacerFormulas({ deps: { pedir: async () => { throw new Error('IA caída'); } } }), 0); assert.ok((await q('SELECT formulas FROM prospeccion.estudios')).rows.every((f) => f.formulas.length), 'si falla se queda la que había');
    await viejo(); await q(`INSERT INTO prospeccion.estudio_usos (giro, formula, semana, negocio_id, mes) VALUES ('cafeteria','x','2026-W52',1,'2027-01')`); assert.equal(await E.rehacerFormulas({ deps }), 0);
  });
  await t.test('el crédito se anota solo cuando cambia', async () => {
    const n = registros.length; await P.mirarSaldo({ hacer: falso }); assert.equal(registros.length, n); credito -= 12; await P.mirarSaldo({ hacer: falso }); assert.match(registros.at(-1), /antes/);
  });
});
