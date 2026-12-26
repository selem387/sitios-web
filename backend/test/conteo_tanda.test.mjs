import test from 'node:test';
import assert from 'node:assert/strict';
import { conteoSinAF } from '../src/prospectos/plantillas_usadas.js';

test('conteoSinAF cuenta las buenas visibles con y sin A–F y A–G', () => {
  const n = { ocultas: [3] };
  const rev = { ocultar: [5], opciones: [
    { numero: 1, letra: 'A', ok: true }, { numero: 2, letra: 'AG', ok: true }, { numero: 3, letra: 'AI', ok: true },
    { numero: 4, letra: 'G', ok: true }, { numero: 5, letra: 'AK', ok: true }, { numero: 6, letra: 'B', ok: false }] };
  const r = conteoSinAF(n, rev, () => null);
  assert.equal(r.con_af, 3);
  assert.equal(r.sin_af, 2);
  assert.equal(r.sin_ag, 1);
  assert.equal(r.buenas, '1=A 2=AG 4=G');
});
