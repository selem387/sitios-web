import test from 'node:test';
import assert from 'node:assert/strict';
import { letraPorEstilo } from '../src/semillas/index.js';

test('elige la primera opción del estilo pedido, en orden', () => {
  const ops = [{ etiqueta: 'G', estilo: 'moderno' }, { etiqueta: 'H', estilo: 'lujo' }, { etiqueta: 'I', estilo: 'elegante' }];
  assert.equal(letraPorEstilo(ops, ['elegante', 'lujo']), 'I');
  assert.equal(letraPorEstilo(ops, ['calido']), 'G');
  assert.equal(letraPorEstilo([], ['lujo']), null);
});
