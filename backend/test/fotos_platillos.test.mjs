// Foto de cada platillo con las fotos que ya tiene la página (21-dic-2026): solo a los que no tienen, solo fotos que el
// panel ofrece y sin repetir ninguna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asignarFotos } from '../src/panel/fotos_platillos.js';

const menu = { v: 2, secciones: [
  { seccion: 'ENTRADAS', items: [{ nombre: 'Molleja de res', precio: '230' }, { nombre: 'Guacamole', precio: '89', foto: { url: 'https://x/guac.jpg', img: 'https://x/guac.jpg' } }] },
  { seccion: 'TORTAS', items: [{ nombre: 'CHORIPAN (tamaño de 1 bolillo)', precio: '130', destacado: false }, { nombre: 'Torta de chistorra', precio: '135' }] },
] };
const fotos = [{ url: 'https://x/molleja.jpg', img: 'https://x/molleja.jpg', ancho: 800, alto: 600 }, { url: 'https://x/chori.jpg', img: 'https://x/chori-sf.png', recortado: true }, { url: 'https://x/guac.jpg' }];

test('pone la foto decidida a cada platillo sin foto y conserva lo demás', () => {
  const r = asignarFotos(menu, fotos, [{ seccion: 'Entradas', nombre: 'molleja de res', url: 'https://x/molleja.jpg' }, { seccion: 'TORTAS', nombre: 'Choripan (tamaño de 1 bolillo)', url: 'https://x/chori.jpg' }]);
  assert.equal(r.puestas.length, 2);
  assert.deepEqual(r.menu.secciones[0].items[0].foto, { url: 'https://x/molleja.jpg', img: 'https://x/molleja.jpg', ancho: 800, alto: 600, recortado: false });
  assert.deepEqual(r.menu.secciones[1].items[0].foto, { url: 'https://x/chori.jpg', img: 'https://x/chori-sf.png', ancho: null, alto: null, recortado: true });
  assert.equal(r.menu.secciones[1].items[0].destacado, false, 'no cambia si está destacado');
  assert.equal(r.menu.secciones[0].items[1].foto.url, 'https://x/guac.jpg', 'la que ya tenía se queda');
  assert.equal(menu.secciones[0].items[0].foto, undefined, 'no toca el menú original');
});

test('no repite fotos, no pisa una foto puesta y no usa fotos que el panel no ofrece', () => {
  const r = asignarFotos(menu, fotos, [
    { seccion: 'ENTRADAS', nombre: 'Guacamole', url: 'https://x/molleja.jpg' },
    { seccion: 'TORTAS', nombre: 'Torta de chistorra', url: 'https://x/guac.jpg' },
    { seccion: 'TORTAS', nombre: 'Torta de chistorra', url: 'https://otro/inventada.jpg' },
    { seccion: 'ENTRADAS', nombre: 'No existe', url: 'https://x/molleja.jpg' },
  ]);
  assert.equal(r.puestas.length, 0);
  assert.deepEqual(r.omitidas.map((o) => o.motivo), ['ya tenía foto', 'foto ya usada', 'foto no elegible', 'platillo no encontrado']);
  const r2 = asignarFotos(menu, fotos, [{ seccion: 'ENTRADAS', nombre: 'Molleja de res', url: 'https://x/chori.jpg' }, { seccion: 'TORTAS', nombre: 'Torta de chistorra', url: 'https://x/chori.jpg' }]);
  assert.deepEqual(r2.puestas.map((p) => p.nombre), ['Molleja de res']);
  assert.equal(r2.omitidas[0].motivo, 'foto ya usada');
});
