import { test } from 'node:test';
import assert from 'node:assert/strict';
const { letrasDe, ordenar, siguientesLetras, A_F } = await import('../src/prospectos/sin_af.js');

test('sin A–F: letras de cada opción, y las que no traen letra la toman de su liga', () => {
  const n = { opciones: [{ letra: 'AG' }, { url: 'x/B.html' }] };
  assert.deepEqual(letrasDe(n, (_n, k) => (k === 2 ? 'B' : null)), ['AG', 'B']);
  assert.ok(A_F.test('C') && !A_F.test('AG') && !A_F.test('G'));
});

test('sin A–F: primero la tanda original, luego la actual, luego por reseñas', () => {
  const l = [{ id: 1, folio: 'zzz', resenas: 5 }, { id: 2, folio: 'aaa', resenas: 50 }, { id: 3, folio: '76e6s9' }, { id: 4, folio: 'w9dja9' }, { id: 5, folio: 'act1' }];
  assert.deepEqual(ordenar(l, ['act1']).map((n) => n.folio), ['w9dja9', '76e6s9', 'act1', 'aaa', 'zzz']);
});

test('sin A–F: para completar no se proponen A–G, S ni las que ya tiene', () => {
  const r = siguientesLetras({}, ['U'], () => ({ lista: ['U', 'A', 'Y', 'G', 'S', 'AD'] }), () => ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  assert.deepEqual(r.slice(0, 3), ['Y', 'AD', 'K']);
  assert.ok(!r.some((l) => /^[A-G]$/.test(l) || l === 'S'));
});
