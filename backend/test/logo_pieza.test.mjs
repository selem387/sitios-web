import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { piezaPrincipal } from '../src/generador/materiales.js';

// Recorte como el de La Tranquera (8-dic-2026): logo (tinta rala) + renglón delgado de texto + foto (rectángulo lleno).
async function recorte({ conFoto = true } = {}) {
  const W = 600, H = 150, d = Buffer.alloc(W * H * 4);
  const pinta = (x, y) => { const k = (y * W + x) * 4; d[k] = 120; d[k + 1] = 60; d[k + 2] = 20; d[k + 3] = 255; };
  for (let y = 20; y < 130; y++) for (let x = 20; x < 300; x++) if ((x + y) % 3 === 0) pinta(x, y); // logo: un tercio de tinta
  for (let x = 300; x < 415; x++) for (let y = 70; y < 72; y++) pinta(x, y); // renglón de texto chico entre los dos
  if (conFoto) for (let y = 25; y < 125; y++) for (let x = 430; x < 580; x++) { const k = (y * W + x) * 4; d[k] = (x * 7) % 256; d[k + 1] = (y * 11) % 256; d[k + 2] = ((x + y) * 5) % 256; d[k + 3] = 255; } // foto: llena y de muchos colores
  return sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

test('del recorte se queda la pieza del logo, sin la foto ni los renglones de al lado', async () => {
  const out = await sharp(await piezaPrincipal(await recorte())).metadata();
  assert.ok(out.width < 420 && out.width > 250, `ancho ${out.width}`); // sin la foto (empieza en x=430)
});

test('con una sola pieza el logo queda igual', async () => {
  const b = await recorte({ conFoto: false });
  const out = await sharp(await piezaPrincipal(b)).metadata();
  assert.ok(out.width >= 400, `ancho ${out.width}`);
});

test('foto abajo y a un lado del logo, con columnas encimadas (2ª tanda de La Trankera)', async () => {
  const W = 520, H = 170, d = Buffer.alloc(W * H * 4);
  for (let y = 5; y < 100; y++) for (let x = 40; x < 400; x++) if ((x + y) % 3 === 0) { const k = (y * W + x) * 4; d[k] = 120; d[k + 1] = 60; d[k + 2] = 20; d[k + 3] = 255; }
  for (let y = 115; y < 165; y++) for (let x = 350; x < 470; x++) { const k = (y * W + x) * 4; d[k] = (x * 7) % 256; d[k + 1] = (y * 11) % 256; d[k + 2] = ((x + y) * 5) % 256; d[k + 3] = 255; }
  const out = await sharp(await piezaPrincipal(await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer())).metadata();
  assert.ok(out.height < 110 && out.width < 380, `${out.width}x${out.height}`);
});
