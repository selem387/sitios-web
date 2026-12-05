import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarEdiciones, aplicarEdiciones } from '../src/panel/ediciones.js';

const html = '<nav><a href="#servicios">Servicios</a></nav><section id="servicios"><h2>Servicios</h2><figure><img src="/a.jpg"><figcaption>Muro verde</figcaption></figure></section>';

test('valida y aplica ediciones libres en orden', () => {
  const r = validarEdiciones([{ buscar: '>Servicios<', reemplazar: '>Espacios<' }], html);
  assert.deepEqual(r.errores, []);
  const out = aplicarEdiciones(html, r.ediciones);
  assert.equal((out.match(/Espacios/g) || []).length, 2);
  assert.ok(!out.includes('>Servicios<'));
});

test('rechaza lo que no está tal cual en la página', () => {
  assert.equal(validarEdiciones([{ buscar: '<h2>Paquetes</h2>', reemplazar: 'x' }], html).errores.length, 1);
});

test('rechaza scripts y atributos on…=', () => {
  assert.equal(validarEdiciones([{ buscar: '<h2>Servicios</h2>', reemplazar: '<h2 onclick="x()">S</h2>' }], html).errores.length, 1);
  assert.equal(validarEdiciones([{ buscar: '<h2>Servicios</h2>', reemplazar: '<script>x</script>' }], html).errores.length, 1);
});

test('una edición cuyo texto ya no existe se salta sin romper la página', () => {
  assert.equal(aplicarEdiciones(html, [{ buscar: 'no existe', reemplazar: 'x' }]), html);
});
