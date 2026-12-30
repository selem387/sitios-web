// El servicio completo encendido, con Easypanel de mentira y sin salida a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const PG = process.env.PRUEBAS_PG_URL;
test('el servicio arranca, retoma lo pendiente y contesta por los certificados', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = `serv_${process.pid}_${Date.now()}`;
  const raiz = new pg.Client({ connectionString: PG }); await raiz.connect(); await raiz.query(`CREATE DATABASE ${base}`);
  const u = new URL(PG); u.pathname = `/${base}`;
  const c = new pg.Client({ connectionString: u.href }); await c.connect();
  await c.query(`CREATE TABLE dominios_trabajos (id serial PRIMARY KEY, dominio text NOT NULL, sesion_id uuid, estado text NOT NULL DEFAULT 'pendiente', pasos jsonb NOT NULL DEFAULT '[]', error text, resultado jsonb, creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await c.query(`INSERT INTO dominios_trabajos (dominio, estado, pasos) VALUES ('uno.invalid','en_curso','[{"paso":"validado"}]'), ('dos.invalid','en_curso','[{"paso":"validado"},{"paso":"dns"}]'), ('tres.invalid','listo','[]')`);
  const ep = http.createServer((q, s) => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify({ json: [{ host: 'www.tres.invalid', https: true, id: '1' }, { host: 'x.easypanel.host', https: true, id: '2' }] })); });
  await new Promise((ok) => ep.listen(0, '127.0.0.1', ok));
  const puerto = 20000 + (process.pid % 20000);
  const p = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/index.js')], { env: { PATH: process.env.PATH, PORT: String(puerto), DATABASE_URL: u.href, DOMINIOS_API_KEY: 'k', EASYPANEL_URL: `http://127.0.0.1:${ep.address().port}`, EASYPANEL_TOKEN: 't', SERVIDOR_IP: '127.0.0.1' }, stdio: 'pipe' });
  let salida = ''; p.stdout.on('data', (d) => { salida += d; }); p.stderr.on('data', (d) => { salida += d; });
  t.after(async () => { p.kill(); ep.close(); await c.end(); await raiz.query(`DROP DATABASE ${base} WITH (FORCE)`); await raiz.end(); });
  const pedir = async (cuerpo, clave = 'k') => { const r = await fetch(`http://127.0.0.1:${puerto}/v1/certificados`, { method: 'POST', headers: { 'x-api-key': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }); return { s: r.status, d: await r.json() }; };
  for (let i = 0; i < 100 && !salida.includes('escuchando'); i++) await new Promise((r) => setTimeout(r, 50));
  assert.match(salida, /escuchando/);
  const e = Object.fromEntries((await c.query('SELECT dominio, estado FROM dominios_trabajos')).rows.map((x) => [x.dominio, x.estado]));
  assert.deepEqual(e, { 'uno.invalid': 'interrumpido', 'dos.invalid': 'espera_certificado', 'tres.invalid': 'listo' });
  assert.equal((await pedir({ dominios: [] }, 'otra')).s, 401);
  assert.equal((await pedir({ dominios: ['cuatro.invalid'], ya: true })).s, 200);
  let filas = [];
  for (let i = 0; i < 200 && filas.length < 6; i++) { await new Promise((r) => setTimeout(r, 50)); filas = (await c.query('SELECT host, estado FROM dominios_certificados ORDER BY host')).rows; }
  assert.deepEqual(filas.map((x) => x.host), ['cuatro.invalid', 'dos.invalid', 'tres.invalid', 'www.cuatro.invalid', 'www.dos.invalid', 'www.tres.invalid'], salida);
  const r = await pedir({ dominios: ['cuatro.invalid', 'nunca.invalid'] });
  assert.deepEqual(r.d.dominios.map((x) => [x.dominio, x.listo]), [['cuatro.invalid', false], ['nunca.invalid', false]]); assert.deepEqual(r.d.alertas, []);
});
