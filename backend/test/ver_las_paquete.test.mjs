// "‹ Ver las N" (17-dic-2026): cada página de propuesta cuenta solo las que ve el negocio (su paquete de 4),
// no todas las generadas. Impala tenía 7 y la barra decía "Ver las 7" aunque el negocio ve 4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoVerLas } from '../src/prospectos/rutas.js';

const neg = (k, ocultas = []) => ({ folio: 'nprsx9', opciones: Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}` })), ocultas });

test('con 7 generadas y 1 oculta dice "Ver las 4"', () => {
  assert.equal(textoVerLas(neg(7, [2])), 'Ver las 4');
});
test('con 3 visibles dice "Ver las 3"', () => {
  assert.equal(textoVerLas(neg(4, [1])), 'Ver las 3');
});
test('con una sola visible no dice "Ver las 1"', () => {
  assert.equal(textoVerLas(neg(2, [1])), 'Ver la propuesta');
});
test('sin opciones no dice "Ver las 0"', () => {
  assert.equal(textoVerLas({ folio: 'x' }), 'Ver las propuestas');
});
test('ningún archivo arma "Ver las" con el total de opciones ni con un 6 fijo', async () => {
  const fs = await import('node:fs/promises');
  for (const f of ['src/prospectos/rutas.js', 'src/prospectos/correos.js']) {
    const s = await fs.readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /Ver las \$\{\(n\.opciones/, f);
    assert.doesNotMatch(s, />Ver las 6</, f);
  }
});
