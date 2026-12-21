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

test('una foto suelta en "Lo más pedido" se mueve al platillo que es: conserva su lugar y se quita la entrada suelta', () => {
  const m = { v: 2, secciones: [
    { seccion: 'HAMBURGUESAS CON PAPAS', items: [{ nombre: 'BURGUER ESPECIAL', precio: '145' }, { nombre: 'BURGUER TRANKERA', precio: '180' }] },
    { seccion: 'Solo en "Lo más pedido"', solo_destacados: true, items: [{ nombre: 'Hamburguesa con huevo frito y tocino', destacado: true, orden: 7, foto: { url: 'https://x/burger.jpg', img: 'https://x/burger.jpg' } }] },
  ] };
  const r = asignarFotos(m, [{ url: 'https://x/burger.jpg' }], [{ seccion: 'HAMBURGUESAS CON PAPAS', nombre: 'Burguer especial', url: 'https://x/burger.jpg' }, { seccion: 'HAMBURGUESAS CON PAPAS', nombre: 'BURGUER TRANKERA', url: 'https://x/burger.jpg' }]);
  assert.deepEqual(r.puestas.map((p) => [p.nombre, p.movida]), [['BURGUER ESPECIAL', true]]);
  const b = r.menu.secciones[0].items[0];
  assert.deepEqual([b.foto.url, b.destacado, b.orden], ['https://x/burger.jpg', true, 7]);
  assert.equal(r.menu.secciones.length, 1, 'la sección suelta vacía se quita');
  assert.equal(r.omitidas[0].motivo, 'foto ya usada', 'no se repite en otro platillo de la carta');
});

test('las fotos decididas para La Trankera son 12, sin repetir platillo ni foto', async () => {
  const { FOTOS_TRANKERA } = await import('../src/panel/fotos_platillos.js');
  assert.equal(FOTOS_TRANKERA.length, 12);
  assert.equal(new Set(FOTOS_TRANKERA.map((f) => f.url)).size, 12);
  assert.equal(new Set(FOTOS_TRANKERA.map((f) => f.seccion + f.nombre)).size, 12);
});

test('lo que queda pasa la limpieza del panel tal cual (foto, destacado y lugar en "Lo más pedido")', async () => {
  const { limpiarSeccion } = await import('../src/panel/sitios.js');
  const m = { v: 2, secciones: [
    { seccion: 'TORTAS', items: [{ nombre: 'CHORIPAN (tamaño de 1 bolillo)', precio: '130', descripcion: 'Chorizo Argentino, Queso, tomate y cebolla' }] },
    { seccion: 'Solo en "Lo más pedido"', solo_destacados: true, items: [{ nombre: 'Sándwich argentino de chorizo y vegetales', destacado: true, orden: 3, foto: { url: 'https://x/chori.jpg', img: 'https://x/chori.jpg', ancho: 2304, alto: 1632, recortado: false } }, { nombre: 'Chimichurri', destacado: true, orden: 4, foto: { url: 'https://x/chimi.png', img: 'https://x/chimi.png' } }] },
  ] };
  const r = asignarFotos(m, [{ url: 'https://x/chori.jpg' }], [{ seccion: 'TORTAS', nombre: 'CHORIPAN (tamaño de 1 bolillo)', url: 'https://x/chori.jpg' }]);
  const l = limpiarSeccion('menu', r.menu);
  assert.deepEqual(l.secciones[0].items[0], { nombre: 'CHORIPAN (tamaño de 1 bolillo)', precio: '130', descripcion: 'Chorizo Argentino, Queso, tomate y cebolla', foto: { url: 'https://x/chori.jpg', img: 'https://x/chori.jpg', ancho: 2304, alto: 1632, recortado: false }, destacado: true, orden: 3 });
  assert.deepEqual(l.secciones[1].items.map((i) => i.nombre), ['Chimichurri'], 'las demás sueltas se quedan');
  assert.equal(l.secciones[1].solo_destacados, true);
});

test('quitar la foto de un platillo la deja libre para ponerle otra', async () => {
  const { quitarFotos } = await import('../src/panel/fotos_platillos.js');
  const m = { v: 2, secciones: [
    { seccion: 'PASTAS', items: [{ nombre: 'RAVIOLES 4 QUESOS C/SALSA BOLOGNESA', precio: '185', foto: { url: 'https://x/galeria.jpg' } }] },
    { seccion: 'Solo en "Lo más pedido"', solo_destacados: true, items: [{ nombre: 'Ravioli relleno con albahaca fresca', destacado: true, orden: 9, foto: { url: 'https://x/rav.jpg' } }] },
  ] };
  const r = asignarFotos(quitarFotos(m, [{ seccion: 'Pastas', nombre: 'ravioles 4 quesos c/salsa bolognesa' }]), [{ url: 'https://x/rav.jpg' }, { url: 'https://x/galeria.jpg' }], [{ seccion: 'PASTAS', nombre: 'RAVIOLES 4 QUESOS C/SALSA BOLOGNESA', url: 'https://x/rav.jpg' }]);
  assert.deepEqual(r.menu.secciones.map((s) => s.items.map((i) => [i.nombre, i.foto?.url, !!i.destacado])), [[['RAVIOLES 4 QUESOS C/SALSA BOLOGNESA', 'https://x/rav.jpg', true]]]);
  assert.equal(m.secciones[0].items[0].foto.url, 'https://x/galeria.jpg', 'no toca el original');
});
