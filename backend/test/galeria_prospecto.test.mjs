// La liga al negocio vuelve a abrir primero su página de propuestas, la misma de antes (Sebastián, 17-dic-2026, a pedido
// de Jessica): miniaturas de su paquete de 4, primero 3 y "Ver 1 diseño más". Para modificar una, "Verla completa" y en
// su barra "Pedir cambios", que abre su editor como segundo paso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectorProspecto } from '../src/prospectos/rutas.js';
import { ligaWhatsApp, textoWhatsApp } from '../src/prospectos/operadora.js';

const ops = (k) => Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}`, nombre: `Diseño ${j + 1}` }));
const impala = { folio: 'nprsx9', nombre: 'Cafetería Impala', token: 't', opciones: ops(7), ocultas: [2] };
const B = 'https://timewins.site';

test('la liga del WhatsApp es la página de propuestas de Impala', () => {
  assert.match(ligaWhatsApp(impala), /^https:\/\/[^/]+\/p\/nprsx9$/);
  assert.ok(textoWhatsApp(impala, 'Jessica').includes(`${ligaWhatsApp(impala)}\n`));
});

test('esa página muestra el paquete de 4 con miniaturas y "Ver 1 diseño más", sin la oculta', () => {
  const h = selectorProspecto(impala, B);
  assert.equal((h.match(/<article class="op/g) || []).length, 4);
  assert.equal((h.match(/<article class="op mas"/g) || []).length, 1);
  assert.match(h, /Ver 1 diseño más/);
  assert.equal((h.match(/<iframe src="https:\/\/timewins\.site\/p\/nprsx9\/\d\?vista=1"/g) || []).length, 4);
  assert.doesNotMatch(h, /\/p\/nprsx9\/2[?/"]/);
  const completas = [...h.matchAll(/<a class="btn sec" href="([^"]+)">Verla completa<\/a>/g)].map((m) => m[1]);
  assert.deepEqual(completas, [1, 3, 4, 5].map((i) => `${B}/p/nprsx9/${i}`));
});
