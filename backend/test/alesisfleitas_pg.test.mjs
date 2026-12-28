// Sitio de Alesis Fleitas (28-dic-2026): semilla directa (sin propuestas con IA), página propia de dos páginas y fotos en
// nuestro lado. Con Postgres (PRUEBAS_PG_URL) y sin internet: las imágenes originales las contesta un servidor de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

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
  const video = path.join(datos, 'muestra.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=720x1920:rate=30:duration=20', '-f', 'lavfi', '-i', 'sine=duration=20', '-metadata', 'location=+20.96-89.59/', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', video]);
  const original = globalThis.fetch, pedidas = [];
  globalThis.fetch = async (u) => {
    u = String(u?.url || u); pedidas.push(u);
    if (/392905f743a94ae69b8a833bf917e637/.test(u)) return new Response('no', { status: 404 }); // una falla: queda la copia del repo
    if (/wixstatic\.com.*\.jpg$/.test(u)) return new Response(grande, { headers: { 'content-type': 'image/jpeg' } });
    if (/wixstatic\.com.*\.gif$/.test(u)) return new Response(Buffer.from('GIF89a-animado'), { headers: { 'content-type': 'image/gif' } });
    if (/^https:\/\/lh3\.googleusercontent\.com\/d\//.test(u)) return new Response(grande, { headers: { 'content-type': 'image/jpeg' } });
    if (/^https:\/\/drive\.usercontent\.google\.com\/download\?id=17Dc5/.test(u)) return new Response('<html>', { headers: { 'content-type': 'text/html' } }); // Google a veces contesta una página de aviso
    if (/^https:\/\/drive\.usercontent\.google\.com\/download\?id=/.test(u)) return new Response(await fs.readFile(video), { headers: { 'content-type': 'video/mp4' } });
    throw new Error(`sin internet en la prueba: ${u}`);
  };
  t.after(async () => { globalThis.fetch = original; await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const { sembrar } = await import('../src/semillas/index.js');
  const r = await sembrar('alesisfleitas');
  assert.equal(r.slug, 'alesis-fleitas');
  const lista = JSON.parse(await fs.readFile(new URL('../src/plantillas/alesisfleitas/originales.json', import.meta.url), 'utf8'));
  const total = Object.keys(lista).length + 5;
  assert.equal(pedidas.length, total); // solo sus imágenes y videos: nada de IA
  assert.ok(pedidas.every((u) => /^https:\/\/(static\.wixstatic\.com\/media|lh3\.googleusercontent\.com\/d|drive\.usercontent\.google\.com\/download)/.test(u)));
  assert.deepEqual({ videos: r.videos, blog: r.blog }, { videos: 4, blog: { entradas: 7, nuevas: 7 } });
  const segunda = await sembrar('alesisfleitas');
  assert.equal(segunda, null); // no se repite
  assert.equal(pedidas.length, total + 2); // solo reintenta la foto y el video que fallaron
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
    assert.ok(!/wixstatic|wixsite\.com\/actor\/|googleusercontent/.test(h) && !/\{\{/.test(h));
    for (const [, u] of h.matchAll(/(?:src|href)="(\/pp\/[^"]+)"/g)) assert.equal((await app.request(u)).status, 200, u);
  }
  const foto = await app.request('/pp/alesisfleitas/retrato-1.jpg');
  const m = await sharp(Buffer.from(await foto.arrayBuffer())).metadata();
  assert.equal(m.width, 1600); // la original, ajustada
  const fallo = await sharp(Buffer.from(await (await app.request('/pp/alesisfleitas/galeria-1.jpg')).arrayBuffer())).metadata();
  assert.equal(fallo.width, 1316); // la copia del repo
  assert.equal((await app.request('/pp/alesisfleitas/logo.gif')).headers.get('content-type'), 'image/gif');
  const recorte = await sharp(Buffer.from(await (await app.request('/pp/alesisfleitas/gira-1.jpg')).arrayBuffer())).metadata();
  assert.ok(Math.abs(recorte.width / recorte.height - 3000 / (2000 * 0.5625)) < 0.01); // sin las bandas de la historia
  const chica = await app.request('/pp/alesisfleitas/galeria-10.jpg?w=480');
  assert.equal((await sharp(Buffer.from(await chica.arrayBuffer())).metadata()).width, 480);
  assert.equal((await sharp(Buffer.from(await (await app.request('/pp/alesisfleitas/galeria-10.jpg?w=99999')).arrayBuffer())).metadata()).width, 1600); // solo anchos previstos

  // Videos: el que no se pudo bajar no deja un reproductor vacío; los demás se sirven por pedazos (Safari).
  assert.ok(html.includes('data-video="reel"') && !html.includes('data-video="cantando"'));
  const v = await app.request('/pp/alesisfleitas/reel.mp4', { headers: { range: 'bytes=0-1' } });
  assert.equal(v.status, 206);
  assert.equal(v.headers.get('content-type'), 'video/mp4');
  assert.match(v.headers.get('content-range'), /^bytes 0-1\/\d+$/);
  assert.equal((await v.arrayBuffer()).byteLength, 2);
  const info = (n) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height:format=duration:format_tags', '-of', 'json', path.join(datos, 'pp', 'alesisfleitas', n)]));
  const im = info('improvisacion.mp4');
  assert.deepEqual([im.streams[0].width, im.streams[0].height], [480, 1280]);
  assert.ok(Math.abs(Number(im.format.duration) - 9.8) < 0.3, im.format.duration); // cortado
  assert.ok(!/location/.test(JSON.stringify(im))); // sin ubicación del teléfono

  // Blog: lista, entrada, liga en el menú y en la portada; nada de correos ni rutas a medias.
  assert.ok(html.includes('href="/s/alesis-fleitas/blog">Blog</a>') && html.includes('HISTORIAS Y NOTICIAS') && chtml.includes('/blog">Blog</a>'));
  const lb = await (await app.request('/s/alesis-fleitas/blog')).text();
  const notas = [...new Set([...lb.matchAll(/href="(\/s\/alesis-fleitas\/blog\/[^"]+)"/g)].map((m) => m[1]))];
  assert.equal(notas.length, 7);
  for (const n of notas) {
    const res = await app.request(n), h = await res.text();
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex'); // versión de revisión
    assert.ok(!/\{\{/.test(h) && !/@(gmail|outlook|hotmail)/.test(h), n);
    assert.equal([...h.matchAll(/rel="canonical"/g)].length, 1);
    assert.equal([...h.matchAll(/og:title/g)].length, 1);
    const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@type'], 'BlogPosting');
    assert.ok(ld.image?.every((u) => u.startsWith('https://sitios.test/pp/alesisfleitas/')));
    for (const u of ld.image) assert.equal((await app.request(u.replace('https://sitios.test', ''))).status, 200, u);
  }
  const persona = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(persona['@type'], 'Person');
  assert.equal(persona.url, 'https://sitios.test/s/alesis-fleitas/');

  // Lo que se oculta en el panel no regresa al volver a sembrar.
  const { ocultarEntrada, cuantasEntradas } = await import('../src/panel/blog.js');
  const sv = (await db.q(`SELECT id FROM sitios_vivos`)).rows[0].id;
  await ocultarEntrada(sv, (await db.q(`SELECT id FROM blog_entradas LIMIT 1`)).rows[0].id);
  await db.q(`UPDATE sitios_vivos SET contenido = contenido - 'blog_semilla'`);
  await sembrar('alesisfleitas');
  assert.equal(await cuantasEntradas(sv), 6);
  for (const x of ['videos.json', 'contacto.html', 'index.html', 'originales.json']) assert.equal((await app.request(`/pp/alesisfleitas/${x}`)).status, 404);
});
