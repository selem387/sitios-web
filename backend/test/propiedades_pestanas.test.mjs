import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rejillaPropiedades, enPestana } from '../src/panel/propiedades.js';

const prop = (id, operacion) => ({ id, slug: `p-${id}`, imagenes: [], datos: { titulo: `P${id}`, operacion, tipo: 'casa', estado: 'disponible', precio: 1000 } });

test('venta o renta sale en las dos pestañas; preventa en venta', () => {
  assert.equal(enPestana('venta_renta', 'venta'), true);
  assert.equal(enPestana('venta_renta', 'renta'), true);
  assert.equal(enPestana('preventa', 'venta'), true);
  assert.equal(enPestana('renta', 'venta'), false);
});

test('siempre hay pestañas Venta y Renta, abre en Venta y oculta las rentas', () => {
  const h = rejillaPropiedades([prop(1, 'venta'), prop(2, 'renta')]);
  assert.match(h, /role="tablist"/);
  assert.match(h, /aria-selected="true" tabindex="0" data-f="venta">Venta <span class="n">1/);
  assert.match(h, /data-f="renta">Renta <span class="n">1/);
  assert.match(h, /href="\/propiedad\/p-1" data-op="venta">/);
  assert.match(h, /href="\/propiedad\/p-2" data-op="renta" hidden>/);
});

test('con solo ventas siguen las dos pestañas; con solo rentas abre en Renta', () => {
  const v = rejillaPropiedades([prop(1, 'venta')]);
  assert.match(v, /data-f="renta">Renta <span class="n">0/);
  assert.match(v, /data-vacio="renta" hidden>Por ahora no hay propiedades en renta/);
  const r = rejillaPropiedades([prop(2, 'renta')]);
  assert.match(r, /aria-selected="true" tabindex="0" data-f="renta"/);
  assert.match(r, /data-op="renta">/);
});
