// Pruebas del analizador de calidad (comprobaciones objetivas) con páginas de ejemplo en un navegador real.
// Correr: node --test render/test/   (necesita playwright; en el contenedor de render ya viene).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { revisarPagina } from '../src/revisar.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const nav = await chromium.launch();
after(() => nav.close());
const PIX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const revisar = async (html, ancho = 390) => {
  const p = await nav.newPage({ viewport: { width: ancho, height: ancho <= 500 ? 844 : 800 } });
  await p.setContent(`<!doctype html><html lang="es-MX"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:20px/1.5 sans-serif}h1{font-size:40px;margin:0}p{margin:0}a{font-size:20px}</style></head><body>${html}</body></html>`);
  const r = await revisarPagina(p); await p.close(); return r.problemas;
};
const tiene = (probs, re) => probs.some((x) => re.test(x));

// Como la propuesta A de La Tranquera en celular (7-dic-2026): foto en la barra, portada a media columna, botones encimados.
const MAL = `<header class="barra" style="display:flex;gap:8px;padding:8px"><img class="logo" src="${PIX}#logo.png" width="120" height="50"><img src="${PIX}#pastel.jpg" width="50" height="50"><nav><a href="#">Menú</a></nav></header>
<main><section class="hero" style="padding:24px"><div style="width:52%"><h1>Milanesa napolitana auténtica</h1><p>Cubierta con salsa de tomate, queso derretido y tomate fresco.</p>
<a class="btn" style="display:inline-block;padding:14px 28px;background:#046;color:#fff;border-radius:40px">Ordena ya</a><a class="btn" style="display:inline-block;margin:-8px 0 0 20px;padding:14px 28px;border:2px solid #046;border-radius:40px">Ver menú</a></div></section></main>`;
const BIEN = `<header class="barra" style="padding:8px"><img class="logo" src="${PIX}#logo.png" width="120" height="50"><nav><a href="#">Menú</a></nav></header>
<main><section class="hero" style="padding:24px"><h1>Milanesa napolitana auténtica</h1><p>Cubierta con salsa de tomate, queso derretido y tomate fresco.</p>
<div style="display:flex;flex-direction:column;gap:12px;margin-top:16px"><a class="btn" style="padding:14px 28px;background:#046;color:#fff;border-radius:40px;text-align:center">Ordena ya</a><a class="btn" style="padding:14px 28px;border:2px solid #046;border-radius:40px;text-align:center">Ver menú</a></div></section>
<section id="menu" style="padding:24px"><h2>Lo más pedido</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><h3>Empanadas</h3><p>De carne, jugosas.</p></div><div><h3>Asado</h3><p>Corte argentino.</p></div></div></section></main>`;

test('detecta foto en la barra, portada a media columna y botones encimados en celular', async () => {
  const p = await revisar(MAL);
  assert.ok(tiene(p, /^la barra de navegación tiene 2 imágenes/), p.join(' | '));
  assert.ok(tiene(p, /^en celular el texto de la sección #hero usa solo el \d+% del ancho/), p.join(' | '));
  assert.ok(tiene(p, /^botones encimados: "Ordena ya" con "Ver menú"/), p.join(' | '));
});

test('portada dentro de la columna del sitio (con márgenes) y botones pegados en escalera, como salió en producción', async () => {
  const p = await revisar(`<header class="barra"><b>Logo</b></header><main><div style="padding:0 20px"><section class="hero"><div style="width:57%"><h1>Milanesa napolitana auténtica</h1><p>Cubierta con salsa de tomate, queso derretido y tomate fresco.</p>
<div><a class="btn" style="display:inline-block;padding:14px 22px;background:#046;color:#fff;border-radius:40px">Ordena ya</a><a style="display:inline-block;margin-left:16px;padding:10px 20px;border:2px solid #046;border-radius:40px">Ver menú</a></div></div></section></div></main>`);
  assert.ok(tiene(p, /^en celular el texto de la sección #hero usa solo/), p.join(' | '));
  assert.ok(tiene(p, /^botones encimados o en escalera/), p.join(' | '));
});

test('una página bien hecha no dispara ninguno de los tres (ni una rejilla de tarjetas a dos columnas)', async () => {
  const p = await revisar(BIEN);
  assert.ok(!tiene(p, /barra de navegación|en celular el texto|botones encimados/), p.join(' | '));
});

test('en computadora una portada a dos columnas no cuenta como media columna', async () => {
  const p = await revisar(MAL.replace('margin:-8px 0 0 20px', 'margin:0 0 0 20px'), 1366);
  assert.ok(!tiene(p, /en celular el texto|botones encimados/), p.join(' | '));
});

test('títulos cortados por su caja y desproporcionados frente al titular (caso Bistró, La Tranquera)', async () => {
  const p = await revisar(`<header class="barra"><b>Logo</b></header><main><section class="hero"><h1 style="font-size:40px">Sabor argentino auténtico</h1><p>Choripán, empanadas y parrilladas.</p></section>
<section id="menu"><h2 style="font:200px/.82 serif;overflow:hidden;white-space:nowrap;text-transform:uppercase"><span style="display:inline-block;transform:scaleY(1.18);transform-origin:bottom">Menú</span></h2><p>Empanadas argentinas de carne de res.</p></section></main>`, 1366);
  assert.ok(tiene(p, /^texto cortado: el título "Menú"/), p.join(' | '));
  assert.ok(tiene(p, /^título desproporcionado: "Menú" mide 200px/), p.join(' | '));
});

test('el contenido de un acordeón cerrado no cuenta como texto encimado', async () => {
  const items = Array.from({ length: 6 }, (_, i) => `<p>Platillo número ${i} con su descripción</p>`).join('');
  const p = await revisar(`<header class="barra"><b>Logo</b></header><main><section><h1>Menú</h1><details><summary>Empanadas</summary><div style="display:grid">${items}</div></details><details><summary>Tortas</summary><div style="display:grid">${items}</div></details></section></main>`, 1366);
  assert.ok(!tiene(p, /texto encimado/), p.join(' | '));
});

test('logo con una foto abajo y a un lado (columnas encimadas) y logo limpio', async () => {
  const { createRequire } = await import('node:module');
  const sharp = createRequire(new URL('../../backend/package.json', import.meta.url))('sharp');
  const W = 520, H = 170, d = Buffer.alloc(W * H * 4), d2 = Buffer.alloc(W * H * 4);
  for (let y = 5; y < 100; y++) for (let x = 40; x < 400; x++) if ((x + y) % 3 === 0) for (const b of [d, d2]) { const k = (y * W + x) * 4; b[k] = 120; b[k + 1] = 60; b[k + 2] = 20; b[k + 3] = 255; }
  for (let y = 115; y < 165; y++) for (let x = 350; x < 470; x++) { const k = (y * W + x) * 4; d[k] = (x * 7) % 256; d[k + 1] = (y * 11) % 256; d[k + 2] = ((x + y) * 5) % 256; d[k + 3] = 255; }
  const url = async (b) => 'data:image/png;base64,' + (await sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()).toString('base64');
  const pag = (src) => `<header class="barra" style="padding:8px"><img class="logo" src="${src}" style="height:60px"></header><main><section><h1>Hola</h1><p>Texto de prueba suficiente.</p></section></main>`;
  const mal = await revisar(pag(await url(d)), 1366), bien = await revisar(pag(await url(d2)), 1366);
  assert.ok(tiene(mal, /^el logo de la barra trae 2 piezas sueltas/), mal.join(' | '));
  assert.ok(!tiene(bien, /el logo/), bien.join(' | '));
});

test('celular: barra abajo de una foto enorme, nombres repetidos, foto estirada y galería con huecos (sitio de La Trankera)', async () => {
  const { createRequire } = await import('node:module');
  const sharp = createRequire(new URL('../../backend/package.json', import.meta.url))('sharp');
  const chica = 'data:image/png;base64,' + (await sharp({ create: { width: 200, height: 150, channels: 3, background: '#c84' } }).png().toBuffer()).toString('base64');
  const fig = (t) => `<figure style="margin:0"><img src="${chica}" style="width:160px;height:120px"><figcaption>${t}</figcaption></figure>`;
  const huecos = Array.from({ length: 6 }, (_, k) => `<img src="${chica}" style="display:block;width:150px;height:110px;margin:${k % 2 ? '0 0 0 200px' : '0'}">`).join('');
  const p = await revisar(`<div style="height:640px"><img src="${chica}" style="width:390px;height:640px;object-fit:cover"></div><header class="barra"><b>Logo</b> <a href="#">Pedir</a></header><main><section><h1>Hola</h1><div style="display:flex;gap:8px">${fig('POSTRES Y CAFÉ')}${fig('POSTRES Y CAFÉ')}</div></section><section id="mas"><div>${huecos}</div></section></main>`);
  assert.ok(tiene(p, /^en celular la barra con el logo no está arriba/), p.join(' | '));
  assert.ok(tiene(p, /^nombres repetidos en las fotos: "postres y café"/), p.join(' | '));
  assert.ok(tiene(p, /^foto estirada \(se ve borrosa\)/), p.join(' | '));
  assert.ok(tiene(p, /^galería con huecos/), p.join(' | '));
});
