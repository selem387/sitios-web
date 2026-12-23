import test from 'node:test';
import assert from 'node:assert/strict';
import { listaDe } from '../src/prospectos/pedidos_23dic.js';

test('la lista lleva solo las propuestas a la vista de cada negocio', () => {
  const negocios = [{ folio: 'pkmbak', v: [{ i: 1, letra: 'AG' }, { i: 3, letra: 'CE' }] }, { folio: '6yg3pc', v: [{ i: 2, letra: 'P' }] }];
  assert.deepEqual(listaDe(negocios, (n) => n.v), [
    { folio: 'pkmbak', numero: 1, letra: 'AG' }, { folio: 'pkmbak', numero: 3, letra: 'CE' }, { folio: '6yg3pc', numero: 2, letra: 'P' },
  ]);
});
