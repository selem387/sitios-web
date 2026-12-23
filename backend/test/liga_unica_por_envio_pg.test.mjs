// Liga única por envío (22-dic-2026, Sebastián), de punta a punta con Postgres real: lo que sale a un negocio lleva su
// código, abrir esa liga cuenta como que el negocio entró, y nada más cuenta. YCloud se imita: ningún mensaje sale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RUTA_LIGA, nuevoCodigo, ponerCodigo } from '../src/prospectos/ligas.js';

test('códigos: distintos, sin confundirse con el número de una propuesta ni con el editor', () => {
  const cs = Array.from({ length: 5000 }, nuevoCodigo);
  assert.equal(new Set(cs).size, cs.length);
  for (const c of cs.slice(0, 200)) { assert.match(c, /^[bcdfghjkmnpqrstvwxyz][a-z2-9]{6}$/); assert.match(`/p/ab12cd/${c}/12`, RUTA_LIGA); }
  for (const r of ['/p/ab12cd', '/p/ab12cd/3', '/p/ab12cd/12', '/p/ab12cd/3/editar', '/p/ab12cd/editar', '/w/ab12cd/3']) assert.doesNotMatch(r, RUTA_LIGA);
});
test('poner el código: en todas las ligas de ese negocio y en ninguna otra', () => {
  const p = (t) => ponerCodigo(t, 'ab12cd', 'kkkkkkk');
  assert.equal(p('Mira https://timewins.site/p/ab12cd\n\nIntiviso'), 'Mira https://timewins.site/p/ab12cd/kkkkkkk\n\nIntiviso');
  assert.equal(p('https://timewins.site/p/ab12cd.'), 'https://timewins.site/p/ab12cd/kkkkkkk.');
  assert.equal(p('<a href="https://x.site/p/ab12cd/3">'), '<a href="https://x.site/p/ab12cd/kkkkkkk/3">');
  assert.equal(p('https://x.site/p/ab12cd/bbbbbbb/12'), 'https://x.site/p/ab12cd/kkkkkkk/12', 'reemplaza el código de otro envío');
  for (const t of ['https://x.site/p/ab12cd/3/editar', 'https://x.site/p/ab12cde', 'https://x.site/w/ab12cd/3', 'https://x.site/baja/ab12cd', 'sin liga']) assert.equal(p(t), t);
});

const PG = process.env.PRUEBAS_PG_URL;
test('cada envío con su liga, y solo cuenta quien entra por ella', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('ligas');
  const fs = await import('node:fs/promises'), path = await import('node:path');
  const datos = await fs.mkdtemp(path.join((await import('node:os')).tmpdir(), 'ligas-'));
  Object.assign(process.env, { DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'x', YCLOUD_PLANTILLA_PRIMER_MENSAJE: 'propuesta_pagina_web', PROSPECCION_DOMINIOS: 'timewins.site' });
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), R = await import('../src/prospectos/rutas.js'), W = await import('../src/prospectos/whatsapp.js'), S = await import('../src/prospectos/seguimiento.js'), A = await import('../src/prospectos/arranque.js');
  await N.migrarNegocios();
  const original = globalThis.fetch, salio = [], ajeno = [];
  globalThis.fetch = async (u, o) => {
    if (/ycloud/.test(String(u))) { salio.push(JSON.parse(o.body)); return new Response(JSON.stringify({ id: `y${salio.length}` }), { status: 200 }); }
    ajeno.push(String(u?.url || u)); throw new Error('sin internet en la prueba');
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); });
  const alta = async (folio, nombre) => (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5) RETURNING id`,
    [`g-${folio}`, folio, nombre, `tok-${folio}`, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })))])).rows[0].id;
  const enFila = (id, folio) => q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,'529991234567','pendiente',$2)`,
    [id, JSON.stringify({ texto: `Hola\nhttps://timewins.site/p/${folio}\n\nIntiviso`, variables: { negocio: 'X', operadora: 'Jessica', liga: `https://timewins.site/p/${folio}` } })]);

  const { Hono } = await import('hono');
  const app = new Hono();
  app.all('*', async (c) => (await R.atender(c, c.req.path.replace(/\/+$/, '') || '/', '', 'timewins.site')) || c.text('No encontrado', 404));
  const CEL = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  const pide = (ruta, h = {}, method = 'GET') => app.request(ruta, { method, headers: { 'user-agent': CEL, 'x-forwarded-for': '189.1.1.1', ...h } });
  // Como un navegador de verdad: abre la página y, si la página trae el aviso, lo manda.
  const abre = async (ruta, h = {}) => { const r = await pide(ruta, h), html = await r.text(), u = html.match(/fetch\('([^']+\/abierta)'/)?.[1]; if (u) assert.equal((await pide(u, h, 'POST')).status, 204); return { r, html, u }; };
  const estado = async (folio) => N.etapaDe(await N.unNegocio(folio), 6).estado;
  const a = await alta('aaaa11', 'Café Tres Relojes'), b = await alta('bbbb11', 'Fonda Norte');
  await enFila(a, 'aaaa11'); await enFila(b, 'bbbb11');
  let ca, cb;

  await t.test('el WhatsApp que sale lleva su código y queda guardado con cuál salió', async () => {
    assert.equal((await W.pasadaWhatsapp()).enviados, 2);
    const ligas = salio.map((m) => m.template.components[0].parameters.at(-1).text);
    for (const l of ligas) assert.match(l, /^https:\/\/timewins\.site\/p\/(aaaa11|bbbb11)\/[a-z0-9]{7}$/);
    [ca, cb] = ['aaaa11', 'bbbb11'].map((f) => ligas.find((l) => l.includes(f)).split('/').pop());
    assert.notEqual(ca, cb);
    const e = (await q(`SELECT detalle FROM prospeccion.envios WHERE negocio_id=$1`, [a])).rows[0].detalle;
    assert.equal(e.codigo, ca); assert.ok(e.texto.includes(`/p/aaaa11/${ca}\n`));
    assert.ok((await q(`SELECT texto FROM prospeccion.wa_mensajes WHERE negocio_id=$1`, [a])).rows[0].texto.includes(ca));
    assert.equal(await estado('aaaa11'), 'No ha abierto la liga');
  });
  await t.test('no cuentan: vistas previas, quien no ve la página, la liga sin código, ni un código de otro negocio', async () => {
    const wa = { 'user-agent': 'WhatsApp/2.24.25.78 A' };
    await abre(`/p/aaaa11/${ca}`, wa);
    await pide(`/p/aaaa11/${ca}`); // pide el HTML con un navegador normal y no lo muestra (robots que revisan ligas)
    await abre('/p/aaaa11'); await abre('/p/aaaa11?eq=1');
    const { r, u } = await abre(`/p/aaaa11/${cb}`); assert.equal(r.status, 200, 'la página abre igual'); assert.equal(u, undefined);
    assert.equal((await pide(`/p/aaaa11/${cb}/abierta`, {}, 'POST')).status, 204);
    assert.equal((await pide('/p/aaaa11/bbbbbbb')).status, 200, 'mal copiada, abre igual');
    assert.equal(await estado('aaaa11'), 'No ha abierto la liga');
  });
  await t.test('el equipo: el navegador que abrió la "Vista del negocio" desde Negocios no cuenta ni con la liga del negocio', async () => {
    assert.equal((await pide('/p/aaaa11?eq=1&de=negocios')).headers.get('set-cookie'), null, 'con ?eq=1 a secas no se marca: pudo llegarle a un negocio');
    const ck = (await pide('/p/aaaa11?eq=1&de=negocios', { referer: 'https://websites.timewins.ai/' })).headers.get('set-cookie');
    assert.match(ck, /^tw_eq=1; .*HttpOnly; Secure; SameSite=Lax/);
    await abre(`/p/aaaa11/${ca}`, { cookie: 'tw_eq=1' }); await abre('/p/aaaa11', { cookie: 'tw_eq=1' });
    assert.equal(await estado('aaaa11'), 'No ha abierto la liga');
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.clics WHERE tipo='ver_equipo' AND codigo=$1`, [ca])).rows[0].c, 1);
  });
  await t.test('con la sesión del panel viejo: ?eq=1 enseña lo que ve el negocio, no su ficha', async () => {
    const llave = await R.crearAcceso('Equipo', 'operadora'), ck = (await pide(`/acceso/${llave}?d=1`)).headers.get('set-cookie').split(';')[0];
    assert.match(await (await pide('/p/aaaa11', { cookie: ck })).text(), /<b>Info del negocio<\/b>/, 'a secas sigue siendo su ficha');
    const h = await (await pide('/p/aaaa11?eq=1', { cookie: ck })).text();
    assert.match(h, /opciones de página web/); assert.doesNotMatch(h, /Info del negocio/);
    assert.equal(h, await (await pide('/p/aaaa11?eq=1')).text(), 'lo mismo con sesión que sin ella');
  });
  await t.test('el negocio entra: se ve en Negocios cuándo, y recargar no es otra visita', async () => {
    const { html } = await abre(`/p/aaaa11/${ca}`);
    assert.equal(html.replace(/<script>\(function\(\)\{var ya[^]*?<\/script>/, ''), await (await pide('/p/aaaa11')).text(), 've la misma página de siempre');
    await abre(`/p/aaaa11/${ca}`);
    assert.match(await estado('aaaa11'), /^Abrió su liga el \d+ de [a-z]+, \d+:\d\d [ap]\.m\.$/);
    await abre(`/p/aaaa11/${ca}`, { 'x-forwarded-for': '200.2.2.2' });
    assert.match(await estado('aaaa11'), /^Abrió su liga 2 veces, la primera el /);
    assert.equal(await estado('bbbb11'), 'No ha abierto la liga');
    const f = (await A.embudo()).filas; assert.ok(f.find((x) => x.folio === 'aaaa11').abrio); assert.equal(f.find((x) => x.folio === 'bbbb11').abrio, null);
  });
  await t.test('el seguimiento automático solo le escribe a quien entró por su liga, y con otra liga', async () => {
    await q(`UPDATE prospeccion.envios SET detalle = detalle || jsonb_build_object('enviado', now() - interval '6 hours'), creado = now() - interval '6 hours'`);
    await q(`UPDATE prospeccion.clics SET creado = now() - interval '3 hours'`);
    await abre('/p/bbbb11'); await q(`UPDATE prospeccion.clics SET creado = now() - interval '3 hours'`);
    const c = await S.candidatosAbrio({ q }); assert.deepEqual(c.map((x) => x.folio), ['aaaa11']);
    const van = [];
    await S.pasadaSeguimiento({ que: 'abrio', mandar: true, q, plantillaLista: async () => true, enviarPlantilla: async (id, dest, nom, v) => { van.push(v[1]); return { id: 's' }; }, dominio: 'timewins.site', ahora: '2026-12-22T18:00:00Z' });
    assert.equal(van.length, 1); assert.match(van[0], /\/p\/aaaa11\/[a-z0-9]{7}$/); assert.ok(!van[0].endsWith(ca));
  });
  await t.test('lo que contesta Ari también, y una propuesta suelta abre y cuenta', async () => {
    await W.enviarTexto({ id: b, folio: 'bbbb11' }, 'La 2 está aquí: https://timewins.site/p/bbbb11/2');
    const l = salio.at(-1).text.body.match(/\/p\/bbbb11\/[a-z0-9]{7}\/2$/)?.[0]; assert.ok(l);
    const { DIR_PROPUESTAS } = await import('../src/generador/propuestas_html.js');
    const dir = path.join(DIR_PROPUESTAS, 'tok-bbbb11'); assert.ok(dir.startsWith(datos)); await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'B.html'), '<!doctype html><html><body><h1>Fonda Norte</h1></body></html>');
    const { r, html, u } = await abre(l); assert.equal(r.status, 200); assert.match(html, /Fonda Norte/); assert.ok(u);
    assert.doesNotMatch(await (await pide(`${l}?vista=1`)).text(), /abierta/, 'las miniaturas no avisan');
    assert.match(await estado('bbbb11'), /^Abrió su liga el /);
  });
  await t.test('las ligas de antes siguen abriendo y se dice que no se sabe quién fue', async () => {
    const c = await alta('cccc11', 'Cafetería Vieja');
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle, creado) VALUES ($1,'whatsapp',0,'529991234567','enviado','{}', now() - interval '1 hour')`, [c]);
    assert.equal(await estado('cccc11'), 'No ha abierto la liga');
    const { r } = await abre('/p/cccc11'); assert.equal(r.status, 200);
    assert.equal(await estado('cccc11'), 'Se abrió su liga, pero pudo ser alguien del equipo');
  });
  await t.test('la liga de prueba recorre lo mismo y no cuenta', async () => {
    const { ligaDePrueba } = await import('../src/prospectos/ligas.js');
    const d = await alta('dddd11', 'Sin Escribirle'), p = { q, dominio: 'timewins.site', decir: () => {} };
    const l = await ligaDePrueba(p); assert.deepEqual([l.folio, l.veces], ['dddd11', 0]);
    await abre(`/p/dddd11/${l.codigo}`); assert.deepEqual(await ligaDePrueba(p), { ...l, veces: 1 }, 'siempre la misma');
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.clics WHERE negocio_id=$1 AND tipo='ver'`, [d])).rows[0].c, 0);
  });
  assert.deepEqual(ajeno, [], 'nada más salió a internet');
});
