// Caso Tacuara (10-dic-2026): con la opción ya elegida Ari preguntó el estilo, "minimalista" se tomó como cambio y se repitió la pregunta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contestaPregunta } from '../src/entrevista/propuestas_cambios.js';
import { faltantes } from '../src/entrevista/requisitos.js';

const Q = '¿Qué estilo te late más para tu página: elegante, fresco, minimalista, cálido, tecnológico o tradicional?';
test('una respuesta literal a la pregunta no es un cambio', () => {
  assert.equal(contestaPregunta('minimalista', Q), true);
  assert.equal(contestaPregunta('Cálido', Q), true);
  assert.equal(contestaPregunta('cambia el título a rojo', Q), false);
  assert.equal(contestaPregunta('minimalista', 'Ya quedó tu cambio.'), false);
});
test('con la opción elegida no se pide el estilo', () => {
  const b = { marca: { propuestas: { estado: 'elegida', elegido: 'H', opciones: [{ letra: 'H' }] } } };
  assert.ok(!faltantes(b, []).some((f) => f.id === 'estilo'));
});
