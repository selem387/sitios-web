// Botón verde de la página de propuestas del negocio (timewins.site/p/<folio>): dice "Me gusta esta" y no se parte en
// dos líneas en el celular (Sebastián, 18-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectorProspecto } from '../src/prospectos/rutas.js';

const ops = (k) => Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}`, nombre: `Diseño ${j + 1}` }));
const impala = { folio: 'nprsx9', nombre: 'Cafetería Impala', token: 't', opciones: ops(7), ocultas: [2] };

test('cada miniatura tiene el botón verde "Me gusta esta" hacia su WhatsApp', () => {
  const h = selectorProspecto(impala, 'https://timewins.site');
  const verdes = [...h.matchAll(/<a class="btn wa" href="([^"]+)">([^<]+)<\/a>/g)];
  assert.equal(verdes.length, 4);
  assert.ok(verdes.every((m) => m[2] === 'Me gusta esta'));
  assert.deepEqual(verdes.map((m) => m[1]), [1, 3, 4, 5].map((i) => `https://timewins.site/w/nprsx9/${i}`));
  assert.doesNotMatch(h, /Elígela|¿Te gusta\?/);
});

test('el texto de los botones de la miniatura no se parte en dos líneas', () => {
  const h = selectorProspecto(impala, 'https://timewins.site');
  assert.match(h, /\.acc \.btn\{[^}]*white-space:nowrap/);
});
