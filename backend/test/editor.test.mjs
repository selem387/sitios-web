// Editor con chat de cada propuesta y botón único "Pedir cambios" (Sebastián, 14-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/prospectos/editor.js');
const B = await import('../src/generador/barra_borrador.js');

const n = { id: 1, folio: 'abc123', token: 'tok12345', nombre: 'Tacos Don Pepe', opciones: [{ nombre: 'Uno' }, { nombre: 'Dos' }, { nombre: 'Tres' }, { nombre: 'Cuatro' }], ocultas: [2] };

test('barra: un solo botón "Pedir cambios", sin los tres de antes', () => {
  const h = B.conBarraBorrador('<html><body><p>x</p></body></html>', { acciones: { cambios: '/p/abc123/1/editar' }, modo: 'ir' });
  assert.match(h, /Pedir cambios/);
  assert.doesNotMatch(h, /Me gusta como est|No me gusta/);
  assert.match(h, /\/p\/abc123\/1\/editar/);
  assert.match(h, /"modo":"ir"/);
  assert.equal(B.conBarraBorrador('<body></body>', { acciones: {} }), '<body></body>');
});

test('editor del negocio: solo sus propuestas visibles, numeradas como las ve, sin las ocultas', () => {
  const h = E.paginaEditor(n, 3, { negocio: true });
  assert.match(h, /Opción 2 · Tres/);
  assert.doesNotMatch(h, /Dos/);
  assert.match(h, /Regresar a la original/);
  assert.match(h, /\/p\/abc123\/3\/editar\/html/);
  assert.doesNotMatch(h, /Solo el equipo/);
});

test('editor del equipo: todas, con las ocultas marcadas', () => {
  const h = E.paginaEditor(n, 1, {});
  assert.match(h, /Propuesta 2 · Dos \(oculta\)/);
  assert.match(h, /\/editor\/abc123\/1\/html/);
  assert.match(h, /Solo el equipo/);
});

test('el texto del negocio se escapa en el historial', () => {
  const h = E.paginaEditor(n, 1, { negocio: true, hist: [{ pedido: '<script>x</script>', resultado: 'aplicado', resumen: 'ok' }] });
  assert.doesNotMatch(h, /<script>x<\/script>/);
});

test('tope por hora del negocio', async () => {
  const q = async () => ({ rows: [{ c: 12 }] });
  assert.equal(await E.excedeTope(n, { q, tope: 12 }), true);
  assert.equal(await E.excedeTope(n, { q: async () => ({ rows: [{ c: 3 }] }), tope: 12 }), false);
});
