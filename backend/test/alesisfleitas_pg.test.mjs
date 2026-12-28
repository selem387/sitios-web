// Sitio de Alesis Fleitas (28-dic-2026): semilla directa (sin propuestas con IA), página propia de dos páginas y fotos en
// nuestro lado. Con Postgres (PRUEBAS_PG_URL) y sin internet: las imágenes originales las contesta un servidor de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('La semilla de Alesis deja su sitio en vivo, como lo abriría una persona', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('alesis');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'alesis-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, URL_CLIENTES: 'https://sitios.test' });
  const db = await import('../src/entrevista/db.js');
  await db.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  const { default: sharp } = await import('sharp');
  const grande = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#123456' } }).jpeg().toBuffer();
  const original = globalThis.fetch, pedidas = [];
  globalThis.fetch = async (u) => {
    u = String(u?.url || u); pedidas.push(u);
    if (/392905f743a94ae69b8a833bf917e637/.test(u)) return new Response('no', { status: 404 }); // una falla: queda la copia del repo
    if (/wixstatic\.com.*\.jpg$/.test(u)) return new Response(grande, { headers: { 'content-type': 'image/jpeg' } });
    if (/wixstatic\.com.*\.gif$/.test(u)) return new Response(Buffer.from('GIF89a-animado'), { headers: { 'content-type': 'image/gif' } });
    throw new Error(`sin internet en la prueba: ${u}`);
  };
  t.after(async () => { globalThis.fetch = original; await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const { sembrar } = await import('../src/semillas/index.js');
  const r = await sembrar('alesisfleitas');
  assert.equal(r.slug, 'alesis-fleitas');
  assert.equal(pedidas.length, 14); // solo sus imágenes: nada de IA
  assert.ok(pedidas.every((u) => u.startsWith('https://static.wixstatic.com/media/')));
  const segunda = await sembrar('alesisfleitas');
  assert.equal(segunda, null); // no se repite
  assert.equal(pedidas.length, 15); // solo reintenta la que falló
  assert.equal((await db.q(`SELECT count(*)::int n FROM sitios_vivos`)).rows[0].n, 1);
  assert.ok(!(await db.q(`SELECT to_jsonb(s) j FROM sitios_vivos s`)).rows[0].j.publicador?.auto_publicar); // publicación automática apagada

  const { Hono } = await import('hono'), app = new Hono();
  (await import('../src/panel/index.js')).registerPanelRoutes(app, (h) => async (c) => c.json(await h(c)));
  const inicio = await app.request('/s/alesis-fleitas');
  const html = await inicio.text();
  assert.equal(inicio.status, 200);
  assert.equal(inicio.headers.get('x-robots-tag'), 'noindex');
  assert.ok(html.includes('ALESIS FLEITAS') && html.includes('Sucedió en Belén') && html.includes('href="/s/alesis-fleitas/contacto"'));
  const cont = await app.request('/s/alesis-fleitas/contacto'), chtml = await cont.text();
  assert.equal(cont.status, 200);
  assert.ok(chtml.includes('+52 9996359630') && chtml.includes('href="/s/alesis-fleitas/#story"') && chtml.includes('<form'));
  assert.ok((await (await app.request('/s/alesis-fleitas')).text()).includes('Galería')); // la caché no mezcla las dos páginas
  assert.equal((await app.request('/s/alesis-fleitas/no-existe')).status, 404);
  assert.equal((await app.request('/s/alesis-fleitas/index')).status, 404);

  // Cada archivo que piden las páginas sale de nuestro lado, y ninguna imagen queda enlazada a Wix.
  for (const h of [html, chtml]) {
    assert.ok(!/wixstatic|wixsite\.com\/actor\//.test(h) && !/\{\{/.test(h));
    for (const [, u] of h.matchAll(/(?:src|href)="(\/pp\/[^"]+)"/g)) assert.equal((await app.request(u)).status, 200, u);
  }
  const foto = await app.request('/pp/alesisfleitas/retrato-1.jpg');
  const m = await sharp(Buffer.from(await foto.arrayBuffer())).metadata();
  assert.equal(m.width, 1600); // la original, ajustada
  const fallo = await sharp(Buffer.from(await (await app.request('/pp/alesisfleitas/galeria-1.jpg')).arrayBuffer())).metadata();
  assert.equal(fallo.width, 1316); // la copia del repo
  assert.equal((await app.request('/pp/alesisfleitas/logo.gif')).headers.get('content-type'), 'image/gif');
  for (const x of ['contacto.html', 'index.html', 'originales.json']) assert.equal((await app.request(`/pp/alesisfleitas/${x}`)).status, 404);
});
