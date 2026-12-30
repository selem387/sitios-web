// "Quítale el blanco al logo" se arregla en la imagen; lo demás que pida en el mismo mensaje no se pierde (30-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pedidoDelLogo } from '../src/generador/materiales.js';
test('reconoce el pedido del logo, y si pide algo más', () => {
  for (const [t, pide, solo] of [
    ['quítale el blanco al logo', true, true], ['Sácale el fondo blanco al logo porfa', true, true], ['al logo, quítale lo blanco de adentro', true, true],
    ['quita el fondo blanco del logo, gracias', true, true], ['quita el fondo blanco del logo y pon mi teléfono 5512345678', true, false],
    ['quita el blanco del logo. También cambia el título', true, false], ['cambia el fondo blanco de la portada y quita el logo del pie', false], ['quita el fondo blanco del logo y agranda los botones', true, false], ['quita el fondo blanco del logo y del menú', true, false], ['quita el fondo blanco del logo también cambia el color del menú', true, false],
    ['quita el logo y pon un fondo blanco', false], ['quita el fondo blanco de la portada y agranda el logo', false], ['haz el logo más grande', false], ['quita la sección de historia', false],
  ]) { const r = pedidoDelLogo(t); assert.equal(r.pide, pide, t); if (pide) assert.equal(r.solo, solo, t); }
});
