// Fotos de productos con su fondo (30-dic-2026): el generador no quita fondos y de cada PNG viejo se encuentra su foto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
const leer = (f) => fs.readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('el generador ya no pide quitar fondos ni pregunta qué foto se puede recortar', async () => {
  const src = (await leer('generador/materiales.js')).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  assert.doesNotMatch(src, /v1\/sin-fondo|sinFondo\(|"aislable"/);
  assert.match(src, /aislable: false/);
  const { promptFoto } = await import('../src/generador/materiales.js');
  assert.doesNotMatch(promptFoto('Café X', ''), /aislable|sin fondo/i);
});

test('un producto sacado del menú va como foto completa, no como recorte flotando', async () => {
  const { productos } = await import('../src/generador/restaurante/plantilla.js');
  const p = productos({ fotos: [{ url: 'https://x/prod-1.jpg', alt: 'Latte', tipo: 'foto_producto', sin_fondo: null, recorte: true, ancho: 300, alto: 400 }] }, []);
  assert.equal(p[0].img, 'https://x/prod-1.jpg');
  assert.equal(p[0].recortado, false); assert.equal(p[0].recorte, true);
  const { fotosParejas } = await import('../src/generador/kit/filas_parejas.js');
  assert.equal(fotosParejas([{ url: 'a', recorte: true }, { url: 'b' }, { url: 'c' }]).length, 2, 'la galería sigue sin los recortes del menú');
});

/** Foto con textura (bloques de color distintos) para que solo haya un lugar donde quepa el recorte. */
async function escena(sharp, w, h, semilla) {
  const d = Buffer.alloc(w * h * 3); let s = semilla;
  const azar = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const g = 9, cols = Math.ceil(w / g), colores = Array.from({ length: cols * Math.ceil(h / g) }, () => [azar() * 255, azar() * 255, azar() * 255]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = colores[Math.floor(y / g) * cols + Math.floor(x / g)]; for (let k = 0; k < 3; k++) d[(y * w + x) * 3 + k] = c[k]; }
  return sharp(d, { raw: { width: w, height: h, channels: 3 } }).blur(1.2).jpeg({ quality: 88 }).toBuffer();
}
/** Lo que hacía rembg: transparente fuera de un óvalo y recortado a lo que queda. */
async function recorte(sharp, jpg, { x, y, w, h }) {
  const { data } = await sharp(jpg).extract({ left: x, top: y, width: w, height: h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i - w / 2) / (w / 2)) ** 2 + ((j - h / 2) / (h / 2)) ** 2 > 1) data[(j * w + i) * 4 + 3] = 0;
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

test('encuentra de qué foto salió cada PNG: por su análisis, entre los recortes guardados o en el menú', async (t) => {
  const sharp = (await import('sharp')).default;
  const { mapaDeFotos, dondeCabe } = await import('../src/prospectos/fondo_original.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fo-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const foto = await escena(sharp, 900, 1200, 7), p1 = await escena(sharp, 320, 420, 11), p2 = await escena(sharp, 330, 400, 23), menu = await escena(sharp, 1000, 1400, 31), otra = await escena(sharp, 900, 1200, 99);
  await Promise.all([['foto1.jpg', foto], ['prod-a.jpg', p1], ['prod-b.jpg', p2], ['menu1.jpg', menu], ['otra1.jpg', otra],
    ['sinfondo-f1.png', await recorte(sharp, foto, { x: 211, y: 337, w: 460, h: 611 })], ['sinfondo-p1.png', await recorte(sharp, p1, { x: 31, y: 12, w: 250, h: 380 })],
    ['sinfondo-m1.png', await recorte(sharp, menu, { x: 603, y: 901, w: 210, h: 260 })], ['sinfondo-x1.png', await recorte(sharp, await escena(sharp, 500, 500, 5), { x: 20, y: 20, w: 400, h: 400 })]].map(([n, b]) => fs.writeFile(path.join(dir, n), b)));
  const r = await dondeCabe(await fs.readFile(path.join(dir, 'sinfondo-f1.png')), foto);
  assert.deepEqual([r.x, r.y], [211, 337]); assert.ok(r.dif < 1);
  const u = (n) => `https://a.mx/chat/archivos/${n}`;
  const assets = [
    { id: 1, entrevista_id: 'e1', url: u('foto1.jpg'), analisis: { tipo: 'foto_producto', contenido: { url: u('foto1.jpg') }, sin_fondo: { url: u('sinfondo-f1.png') } } },
    { id: 2, entrevista_id: 'e1', url: u('menu1.jpg'), analisis: { tipo: 'menu', contenido: { url: u('menu1.jpg') }, productos: [{ nombre: 'Latte', url: u('sinfondo-p1.png'), sin_fondo: true }, { nombre: 'Moka', url: u('sinfondo-m1.png'), sin_fondo: true }] } },
    { id: 3, entrevista_id: 'e2', url: u('otra1.jpg'), analisis: { tipo: 'foto_local', contenido: { url: u('otra1.jpg') } } },
  ];
  const cortes = [];
  const m = await mapaDeFotos(['sinfondo-f1.png', 'sinfondo-p1.png', 'sinfondo-m1.png', 'sinfondo-x1.png', 'sinfondo-borrado.png'], assets, { dir, guardar: async (img) => { const i = await img.jpeg().toBuffer({ resolveWithObject: true }); cortes.push(i.info); return { url: u('prod-nuevo.jpg'), ancho: i.info.width, alto: i.info.height }; } });
  assert.match(m.get('sinfondo-f1.png').url, /foto1\.jpg$/); assert.equal(m.get('sinfondo-f1.png').como, 'foto'); assert.equal(m.get('sinfondo-f1.png').ancho, 900);
  assert.match(m.get('sinfondo-p1.png').url, /prod-a\.jpg$/); assert.equal(m.get('sinfondo-p1.png').como, 'recorte');
  assert.match(m.get('sinfondo-m1.png').url, /prod-nuevo\.jpg$/); assert.ok(cortes[0].width > 210 && cortes[0].height > 260);
  assert.ok(m.get('sinfondo-x1.png').falta && !m.get('sinfondo-x1.png').url, 'si no está, no inventa otra');
  assert.ok(m.get('sinfondo-borrado.png').falta);
});
