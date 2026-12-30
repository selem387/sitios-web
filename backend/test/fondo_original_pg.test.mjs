// El cambio de una vez en las propuestas ya hechas, con Postgres y archivos de verdad (en CI).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('cambia todas las propuestas y sus copias, guarda cómo estaban, respeta los sitios en vivo y corre una sola vez', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fopg-'));
  const b = await (await import('./ayuda/pg.mjs')).basePropia('fondooriginal');
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: b.url, PROSPECCION_DATABASE_URL: b.url, ENTREVISTA_DB: `${b.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://a.mx' });
  const sharp = (await import('sharp')).default, { escena, recorte } = await import('./ayuda/fotos.mjs');
  const edb = await import('../src/entrevista/db.js'), pdb = await import('../src/prospectos/db.js');
  await edb.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  const pool = new (await import('pg')).default.Pool({ connectionString: b.url, max: 2 });
  t.after(async () => { await pool.end().catch(() => {}); await fs.rm(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  await pool.query(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await pool.query(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS prospeccion.negocios (id serial PRIMARY KEY, folio text, nombre text, token text, entrevista_id uuid, opciones jsonb)`);
  const chat = path.join(dir, 'chat'), props = path.join(dir, 'propuestas'), resp = path.join(dir, 'resp');
  await fs.mkdir(chat, { recursive: true });
  const u = (n) => `https://a.mx/chat/archivos/${n}`;
  const foto = await escena(sharp, 700, 900, 3), prod = await escena(sharp, 300, 380, 8);
  for (const [n, x] of [['menu.jpg', await escena(sharp, 500, 500, 77)], ['f1.jpg', foto], ['prod-1.jpg', prod], ['sinfondo-1.png', await recorte(sharp, foto, { x: 100, y: 150, w: 400, h: 500 })], ['sinfondo-2.png', await recorte(sharp, prod, { x: 20, y: 30, w: 240, h: 300 })], ['sinfondo-3.png', await recorte(sharp, foto, { x: 90, y: 140, w: 420, h: 520 })]]) await fs.writeFile(path.join(chat, n), x);
  const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
  const an = [{ tipo: 'foto_producto', aislable: true, contenido: { url: u('f1.jpg'), ancho: 700, alto: 900 }, sin_fondo: { url: u('sinfondo-1.png'), ancho: 400, alto: 500 } }, { tipo: 'menu', contenido: { url: u('menu.jpg') }, productos: [{ nombre: 'Latte', url: u('sinfondo-2.png'), ancho: 240, alto: 300, sin_fondo: true }] }];
  for (const [k, id] of ids.entries()) {
    await edb.q(`INSERT INTO entrevistas (id, usuario_id, canal, brief) VALUES ($1,$2,'web',$3)`, [id, `u${k}`, JSON.stringify({ marca: { propuestas: { token: `token000${k}` } } })]);
    for (const [j, x] of an.entries()) await edb.q(`INSERT INTO assets (entrevista_id, clave, url, analisis) VALUES ($1,$2,$3,$4)`, [id, `a${j}`, x.contenido.url, JSON.stringify(k ? { ...x, ...(x.sin_fondo ? { sin_fondo: { url: u('sinfondo-3.png') } } : {}) } : x)]);
  }
  await edb.q(`INSERT INTO sitios_vivos (entrevista_id, slug, admin_email) VALUES ($1,'vivo','x@x.mx')`, [ids[1]]);
  const pagina = `<body><p>Hola</p><figure class="recorte"><img class="ca-rec" src="${u('sinfondo-1.png')}" alt="Vaso"></figure><img src="${u('sinfondo-2.png')}" alt="Latte" width="240" height="300"></body>`;
  await fs.mkdir(path.join(props, 'token0000'), { recursive: true });
  const f = (x) => path.join(props, 'token0000', `AI.html${x}`);
  for (const x of ['', '.prev', '.orig']) await fs.writeFile(f(x), pagina);
  await fs.utimes(f(''), 1.7e9, 1.7e9);
  const F = await import('../src/prospectos/fondo_original.js');
  await pool.query(`INSERT INTO prospeccion.negocios (folio, nombre, token, entrevista_id, opciones) VALUES ('fol123','Café X','token0000',$1,'[{"letra":"AI"}]')`, [ids[0]]);
  assert.equal((await F.ensayoUnaVez({ dir: props, dirChat: chat, respaldo: resp })).hechas, 1);
  assert.equal(await fs.readFile(f(''), 'utf8'), pagina, 'el ensayo no toca la propuesta');
  assert.match(await fs.readFile(path.join(props, 'F30hojas30dic', 'A.html'), 'utf8'), /f1\.jpg[\s\S]*Latte/); assert.equal((await F.propuestasConPng(props)).length, 3, 'las copias y hojas no cuentan como propuestas');
  const copia = path.join(props, 'F30token0000', 'AI.html'); assert.match(await fs.readFile(copia, 'utf8'), /f1\.jpg/);
  assert.equal((await edb.q(`SELECT count(*)::int AS n FROM assets WHERE analisis::text ~ 'sinfondo-'`)).rows[0].n, 4);
  await fs.writeFile(path.join(resp, 'analisis.json'), '[[1,'); // un respaldo cortado por un despliegue no detiene nada
  const corre = F.fondoOriginalUnaVez({ dir: props, dirChat: chat, respaldo: resp, espera: 1500 });
  await fs.mkdir(path.join(props, 'token0009')); // mientras tanto el editor guarda una página de antes
  await new Promise((x) => setTimeout(x, 900)); await fs.writeFile(path.join(props, 'token0009', 'AG.html'), pagina);
  const r = await corre;
  assert.doesNotMatch(await fs.readFile(path.join(props, 'token0009', 'AG.html'), 'utf8'), /sinfondo-/);
  await assert.rejects(fs.access(copia), 'las copias del ensayo se quitan');
  assert.equal(r.cambiadas, 3); assert.deepEqual(r.sinPoder, []);
  for (const x of ['', '.prev', '.orig']) {
    const h = await fs.readFile(f(x), 'utf8');
    assert.doesNotMatch(h, /sinfondo-|class="[^"]*recorte|ca-rec/); assert.match(h, /f1\.jpg/); assert.match(h, /prod-1\.jpg" alt="Latte" width="300" height="380"/); assert.match(h, /<p>Hola<\/p>/);
    assert.equal(await fs.readFile(path.join(resp, 'propuestas', 'token0000', `AI.html${x}`), 'utf8'), pagina, 'queda cómo estaba');
  }
  const ms = (await fs.stat(f(''))).mtimeMs; assert.ok(ms > 1.7e12 && ms < 1.7e12 + 10, 'conserva la fecha');
  const a = (await edb.q(`SELECT entrevista_id, clave, analisis FROM assets ORDER BY id`)).rows;
  assert.equal(a[0].analisis.sin_fondo, undefined); assert.equal(a[0].analisis.aislable, false); assert.match(a[1].analisis.productos[0].url, /prod-1\.jpg$/); assert.equal(a[1].analisis.productos[0].sin_fondo, undefined);
  assert.match(a[2].analisis.sin_fondo.url, /sinfondo-3/, 'el sitio en vivo queda igual'); assert.equal(a[3].analisis.productos[0].sin_fondo, true);
  const guardado = new Map(JSON.parse(await fs.readFile(path.join(resp, 'analisis.json'), 'utf8'))); assert.equal(guardado.size, 2);
  assert.equal(await F.fondoOriginalUnaVez({ dir: props, dirChat: chat, respaldo: resp }), null, 'una sola vez');
});
