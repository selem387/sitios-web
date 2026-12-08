import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { piezaPrincipal } from '../src/generador/materiales.js';

// Recorte como el de La Tranquera (8-dic-2026): logo (tinta rala) + renglón delgado de texto + foto (rectángulo lleno).
async function recorte({ conFoto = true } = {}) {
  const W = 600, H = 150, d = Buffer.alloc(W * H * 4);
  const pinta = (x, y) => { const k = (y * W + x) * 4; d[k] = 120; d[k + 1] = 60; d[k + 2] = 20; d[k + 3] = 255; };
  for (let y = 20; y < 130; y++) for (let x = 20; x < 300; x++) if ((x + y) % 3 === 0) pinta(x, y); // logo: un tercio de tinta
  for (let x = 300; x < 430; x++) for (let y = 70; y < 72; y++) pinta(x, y); // renglón de texto chico que los une
  if (conFoto) for (let y = 25; y < 125; y++) for (let x = 430; x < 580; x++) pinta(x, y); // foto
  return sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}

test('del recorte se queda la pieza del logo, sin la foto ni los renglones de al lado', async () => {
  const out = await sharp(await piezaPrincipal(await recorte())).metadata();
  assert.ok(out.width < 320 && out.width > 250, `ancho ${out.width}`);
});

test('con una sola pieza el logo queda igual', async () => {
  const b = await recorte({ conFoto: false });
  const out = await sharp(await piezaPrincipal(b)).metadata();
  assert.ok(out.width >= 400, `ancho ${out.width}`);
});
