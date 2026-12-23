import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sinPalabra } from '../src/prospectos/pedidos_23dic.js';

test('Estrellas: el título se vuelve a armar sin "auténtica" (Coyote Maya, 23-dic)', () => {
  const html = '<title>Coyote Maya · Comida yucateca auténtica</title><meta name="description" content="Comida yucateca auténtica en Mérida"><h1 class="eg-tit"><span class="eg-cont">Comida</span><br><span class="eg-cont">yucateca</span><br><b>auténtica</b></h1><p>Ven.</p><style>.x{color:red}</style>';
  const r = sinPalabra(html);
  assert.match(r.html, /<h1 class="eg-tit"><span class="eg-cont">Comida<\/span><br><b>yucateca<\/b><\/h1>/);
  assert.match(r.html, /<title>Coyote Maya · Comida yucateca<\/title>/);
  assert.match(r.html, /content="Comida yucateca en Mérida"/);
  assert.doesNotMatch(r.html, /auténtic/i);
  assert.match(r.html, /<style>\.x\{color:red\}<\/style>/);
  assert.ok(r.cambios >= 3);
});

test('Taberna: título simple y texto sin la palabra; lo demás queda igual', () => {
  const r = sinPalabra('<h1>Comida yucateca auténtica en Mérida</h1><p>Sabor local.</p>');
  assert.equal(r.html, '<h1>Comida yucateca en Mérida</h1><p>Sabor local.</p>');
  assert.equal(sinPalabra('<p>Sin cambios.</p>').cambios, 0);
});
