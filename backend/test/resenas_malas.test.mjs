// Las quejas de clientes no van como testimonios en la página del negocio (22-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soloBuenas, muestra } from '../src/prospectos/resenas_malas.js';
import { soloDe4 } from '../src/prospectos/construir.js';

const T = [{ texto: 'Delicioso, el servicio es excelente.' }, { texto: 'Muy muy mal! La carne no tiene sabor' }, { texto: 'Está muy rico, pero me cobraron de más.' }];

test('las quejas se quedan fuera, aunque traigan elogios', async () => {
  let pedido = '';
  const r = await soloBuenas(T, { pedir: async (o) => { pedido = o.contenido; return { data: { con_queja: [2] } }; } });
  assert.deepEqual(r, [T[0]]);
  assert.doesNotMatch(pedido, /Muy muy mal/);
});
test('si la IA no contesta, por lo menos salen las obvias', async () => {
  // 23-dic: "me cobraron de más" ya se nota por sus palabras, sin la IA.
  assert.deepEqual(await soloBuenas(T, { pedir: async () => { throw new Error('x'); } }), [T[0]]);
  assert.deepEqual(await soloBuenas([]), []);
});
test('al armar el brief solo entran reseñas de 4 y 5 estrellas', () => {
  assert.deepEqual(soloDe4([{ rating: 5 }, { rating: 3 }, { rating: 4 }, { rating: 1 }]).map((x) => x.rating), [5, 4]);
  assert.deepEqual(soloDe4(undefined), []);
});
test('encuentra la reseña en la página aunque cambien los signos', () => {
  assert.equal(muestra('<li>“Muy <b>muy</b> mal! La carne no tiene sabor súper”</li>', T[1].texto), true);
  assert.equal(muestra('<p>Otra cosa</p>', T[1].texto), false);
});
