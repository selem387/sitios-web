// Los 29 con tope de gasto (23-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cuenta, TOPE } from '../src/mes/lote.js';

const gasto = (usd) => ({ letras: Math.round((usd / 30) * 1e6) });
const n = (k, x) => Array.from({ length: k }, (_, i) => ({ folio: `f${i}`, listo: false, empezo: false, gasto: {}, ...x }));
test('con lo calculado caben los 29; si cada uno cuesta más, se frena antes de pasar del tope', () => {
  assert.deepEqual(cuenta(n(29)).frenados, []);
  const caro = cuenta([...n(10, { listo: true, gasto: gasto(1.5) }), ...n(19).map((f, i) => ({ ...f, folio: `g${i}` }))]);
  assert.equal(caro.listos, 10); assert.ok(Math.abs(caro.gastado - 15) < 0.01);
  assert.equal(caro.frenados.length, 19 - Math.floor((TOPE - 15 + 0.005) / 1.5));
  // Los que ya empezaron terminan, y lo que les falta se aparta.
  const medio = cuenta([...n(18, { listo: true, gasto: gasto(1.5) }), { folio: 'a', listo: false, empezo: true, gasto: gasto(0.9) }, { folio: 'b', listo: false, empezo: false, gasto: {} }]);
  assert.deepEqual(medio.frenados, ['b']);
  // Pasado el tope no sigue ninguno.
  assert.deepEqual(cuenta([...n(19, { listo: true, gasto: gasto(1.5) }), { folio: 'a', listo: false, empezo: true, gasto: gasto(0.1) }]).frenados, ['a']);
});
