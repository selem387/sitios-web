// Guardar un cambio no pisa lo que se guardó mientras tanto (30-dic-2026, caso Tacuara).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mezclar, igual } from '../src/panel/mezcla.js';

test('un cambio de CSS no se lleva la letra que se eligió mientras trabajaba', () => {
  const antes = { propuesta: 'I', css: 'a{}', paleta: { p: '#111111', bg: '#FFFFFF' } };
  const ahora = { ...antes, fuentes: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' }, paleta: { p: '#222222', bg: '#FFFFFF' } };
  assert.deepEqual(mezclar(antes, { ...antes, css: 'b{}', paleta: { p: '#111111', bg: '#000000' } }, ahora),
    { propuesta: 'I', css: 'b{}', paleta: { p: '#222222', bg: '#000000' }, fuentes: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' } });
});
test('al deshacer un intento se respeta lo que alguien ya volvió a cambiar', () => {
  const escrito = { css: 'b{}', fuentes: { titulos: 'X', cuerpo: 'Y' } }, respaldo = { css: 'a{}' };
  assert.deepEqual(mezclar(escrito, respaldo, { css: 'b{}', fuentes: { cuerpo: 'Newsreader', titulos: 'Familjen Grotesk' } }, { respetar: true }), { css: 'a{}', fuentes: { cuerpo: 'Newsreader', titulos: 'Familjen Grotesk' } });
  assert.deepEqual(mezclar(escrito, respaldo, escrito, { respetar: true }), { css: 'a{}' });
});
test('igual no se fija en el orden de las claves', () => { assert.ok(igual({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })); assert.ok(igual(null, undefined)); assert.ok(!igual({ a: 1 }, { a: 2 })); });
