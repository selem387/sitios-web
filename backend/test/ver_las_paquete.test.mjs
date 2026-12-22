// El texto para volver a la página de propuestas no dice cuántas son (22-dic-2026, Sebastián: "que no diga cuántas").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoVerLas } from '../src/prospectos/rutas.js';

const neg = (k, ocultas = []) => ({ folio: 'nprsx9', opciones: Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}` })), ocultas });

test('con varias dice "Ver todas", sin número', () => {
  for (const n of [neg(7, [2]), neg(4, [1]), neg(6), neg(2)]) assert.equal(textoVerLas(n), 'Ver todas');
});
test('con una sola visible dice "Ver la propuesta"', () => {
  assert.equal(textoVerLas(neg(2, [1])), 'Ver la propuesta');
});
test('sin opciones no dice un número', () => {
  assert.doesNotMatch(textoVerLas({ folio: 'x' }), /\d/);
});
test('ningún archivo arma "Ver las" con un número', async () => {
  const fs = await import('node:fs/promises');
  for (const f of ['src/prospectos/rutas.js', 'src/prospectos/correos.js']) {
    const s = await fs.readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /Ver las (\$\{|\d)/, f);
  }
});
