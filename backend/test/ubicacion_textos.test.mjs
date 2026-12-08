import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ubicacionDelBrief, MENCIONA_LUGAR } from '../src/generador/propuestas_html.js';

test('ubicación del brief: junta dirección, ciudad y estado sin repetir; vacía si no hay', () => {
  assert.equal(ubicacionDelBrief({}), '');
  assert.equal(ubicacionDelBrief({ negocio: { ciudad: 'Mérida', estado: 'Yucatán' } }), 'Mérida · Yucatán');
  assert.equal(ubicacionDelBrief({ contacto: { direccion: 'Col. Francisco de Montejo, Mérida' }, negocio: { ciudad: 'Mérida' } }), 'Col. Francisco de Montejo, Mérida');
});

test('datos cortos que nombran un lugar (caso La Trankera: "Coyoacán, CDMX" sin ubicación en el brief)', () => {
  for (const x of ['Coyoacán, CDMX', 'En el corazón de Coyoacán', 'A unos pasos del metro']) assert.match(x, MENCIONA_LUGAR, x);
  for (const x of ['Recogida en local', 'WhatsApp para pedidos', 'Sin delivery']) assert.doesNotMatch(x, MENCIONA_LUGAR, x);
});
