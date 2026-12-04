import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { fondoTransparente, pideLogoSinHuecos } from '../src/generador/materiales.js';

// Caso Tacuara (3-dic-2026): "quita el blanco del círculo interior de la letra a del logo".
// Logo verde sobre blanco: un anillo verde con su hueco blanco en medio.
async function anillo() {
  const W = 60, H = 60, data = Buffer.alloc(W * H * 3, 255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 30, y - 30);
    if (d >= 10 && d <= 20) { const k = (y * W + x) * 3; data[k] = 30; data[k + 1] = 120; data[k + 2] = 60; }
  }
  return sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}
const alfaCentro = async (buf) => {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cx = info.width >> 1, cy = info.height >> 1;
  return data[(cy * info.width + cx) * 4 + 3];
};

test('por omisión el hueco interior del logo se respeta', async () => {
  assert.equal(await alfaCentro(await fondoTransparente(await anillo())), 255);
});

test('con huecos:true el hueco interior queda transparente', async () => {
  assert.equal(await alfaCentro(await fondoTransparente(await anillo(), { huecos: true })), 0);
});

test('detecta el pedido de quitar el blanco de adentro del logo', () => {
  assert.equal(pideLogoSinHuecos('por favor tambien quita el blanco del circulo interior de la letra a del logo de tacuara'), true);
  assert.equal(pideLogoSinHuecos('me gusta la I'), false);
  assert.equal(pideLogoSinHuecos('pon el logo más grande'), false);
});

import { sinPedidoLogo } from '../src/generador/materiales.js';
test('quita del pedido solo las partes del logo', () => {
  assert.equal(sinPedidoLogo('me gustaria destacar mas como transformamos los espacios, por favor tambien quita el blanco del circulo interior de la letra a del logo de tacuara'), 'me gustaria destacar mas como transformamos los espacios');
  assert.equal(sinPedidoLogo('quita el blanco del logo'), '');
});
