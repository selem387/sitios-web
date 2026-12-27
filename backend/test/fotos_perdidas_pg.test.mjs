// La reparación de una vez de Biggy Burguer con Postgres real y archivos de verdad (en CI).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('regresa las fotos solo en la propuesta indicada, una vez, sin mostrarla ni tocar las demás', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('fotosperdidas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url;
  const pool = new (await import('pg')).default.Pool({ connectionString: base.url, max: 2 });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fpg-'));
  t.after(async () => { await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });
  const q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.config (clave text PRIMARY KEY, valor text)`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text, nombre text, token text, baja boolean, opciones jsonb, ocultas jsonb)`);
  await q(`CREATE TABLE prospeccion.pedidos_operadora (id serial PRIMARY KEY, creado timestamptz DEFAULT now(), folio text, numero int, pedido text, resultado text, ediciones jsonb)`);
  const foto = (k) => `<figure class="bi-f"><img alt="f${k}" src="https://a.mx/chat/archivos/${k}.jpg"></figure>`;
  const orig = `<body><p>Hamburguesas</p>${foto(1)}${foto(2)}</body>`, rota = '<body><p>Burguers</p><figure class="bi-f"></figure><figure class="bi-f"></figure></body>';
  for (const tk of ['t1', 't2']) {
    await fs.mkdir(path.join(dir, tk));
    for (const [x, h] of [['', rota], ['.prev', rota], ['.orig', orig]]) await fs.writeFile(path.join(dir, tk, `AI.html${x}`), h);
  }
  for (const [f, tk] of [['dz35xs', 't1'], ['otro11', 't2']]) await q(`INSERT INTO prospeccion.negocios (folio, nombre, token, opciones, ocultas) VALUES ($1,$1,$2,'[{"letra":"AI"}]','[1]')`, [f, tk]);
  await q(`INSERT INTO prospeccion.pedidos_operadora (folio, numero, pedido, resultado, ediciones) VALUES ('dz35xs',1,'Cambia ''Hamburguesas'' por ''Burguers''','aplicado',$1)`, [JSON.stringify([{ buscar: foto(1) + foto(2), reemplazar: '' }])]);
  const F = await import('../src/prospectos/fotos_perdidas.js');
  assert.deepEqual(await F.regresarFotosUnaVez({ dir }), { puestas: 2, faltan: [] });
  const lee = (tk, x = '') => fs.readFile(path.join(dir, tk, `AI.html${x}`), 'utf8');
  const bien = orig.replace('Hamburguesas', 'Burguers');
  assert.equal(await lee('t1'), bien);
  assert.equal(await lee('t1', '.prev'), bien, 'Deshacer no se vuelve a llevar las fotos');
  assert.equal(await lee('t1', '.sinfotos'), rota);
  assert.equal(await lee('t2'), rota, 'otro negocio solo se anota');
  assert.deepEqual((await q(`SELECT ocultas FROM prospeccion.negocios WHERE folio='dz35xs'`)).rows[0].ocultas, [1]);
  assert.equal(await F.regresarFotosUnaVez({ dir }), null, 'solo una vez');
});
