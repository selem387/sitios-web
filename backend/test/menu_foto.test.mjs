// Foto de cada platillo en el menú escrito (10-dic-2026, caso La Trankera).
import test from 'node:test';
import assert from 'node:assert/strict';
import { menuEscrito, sembrarMenu } from '../src/panel/contenido_extra.js';
import { li, conMenuFotos } from '../src/generador/kit/menu_foto.js';

const foto = { url: 'https://x.test/a.jpg', img: 'https://x.test/a.jpg', ancho: 800, alto: 600, recortado: false };

test('el platillo con foto (no destacado) la lleva en el menú escrito; el destacado no la repite', () => {
  const m = { v: 2, secciones: [{ seccion: 'Tacos', items: [
    { nombre: 'Pastor', precio: '$25', descripcion: '', foto, destacado: false },
    { nombre: 'Suadero', precio: '$25', descripcion: '', foto: { ...foto, url: 'https://x.test/b.jpg', img: 'https://x.test/b.jpg' }, destacado: true },
    { nombre: 'Gringa', precio: '$45', descripcion: '', foto: null, destacado: false },
  ] }] };
  const [s] = menuEscrito(m);
  assert.equal(s.items[0].img, 'https://x.test/a.jpg');
  assert.equal(s.items[1].img, undefined);
  assert.equal(s.items[2].img, undefined);
});

test('renglón con foto lleva la imagen y la clase mf; sin foto queda idéntico', () => {
  assert.equal(li({ nombre: 'Gringa' }, '<b>Gringa</b>'), '<li><b>Gringa</b></li>');
  const h = li({ nombre: 'Pastor', img: 'https://x.test/a.jpg' }, '<b>Pastor</b>');
  assert.match(h, /^<li class="mf"><img class="mfoto" src="https:\/\/x.test\/a.jpg" alt="Pastor"/);
  assert.match(conMenuFotos(`<html><head></head><body><ul>${h}</ul></body></html>`), /id="menu-fotos-css"/);
  assert.doesNotMatch(conMenuFotos('<html><head></head><body></body></html>'), /menu-fotos-css/);
});

test('sembrarMenu pega la foto al platillo aunque el nombre difiera en mayúsculas o acentos', () => {
  const mat = { menu_texto: [{ seccion: 'Cortes', items: [{ nombre: 'Arrachera Clásica', precio: '$250', descripcion: '300 g' }] }],
    fotos: [{ url: 'https://x.test/c.jpg', tipo: 'foto_producto', nombre: 'arrachera clasica', alt: 'arrachera clasica' }] };
  const m = sembrarMenu(mat);
  assert.equal(m.secciones.length, 1);
  assert.equal(m.secciones[0].items[0].foto.url, 'https://x.test/c.jpg');
});

test('sembrarMenu pega la foto al platillo que más se parece (caso La Trankera)', async () => {
  const { masParecido } = await import('../src/panel/contenido_extra.js');
  const secs = [
    { seccion: 'Tortas', items: [{ nombre: 'CHORIPAN (tamaño de 1 bolillo)', precio: '$130' }] },
    { seccion: 'Entradas', items: [{ nombre: 'PAPAS A LA FRANCESA', precio: '$75' }] },
    { seccion: 'Tacos', items: [{ nombre: 'ARRACHERA', precio: '$145' }] },
    { seccion: 'Cortes', items: [{ nombre: 'POLLO AL CHIMICHURRI', precio: '$155' }, { nombre: 'ARRACHERA', precio: '$320' }, { nombre: 'BIFE DE CHORIZO (RIB EYE)', precio: '$430' }] },
  ];
  assert.equal(masParecido(secs, 'Bife de Chorizo 330gs').nombre, 'BIFE DE CHORIZO (RIB EYE)');
  assert.equal(masParecido(secs, 'Arrachera para 2 personas').precio, '$320');
  assert.equal(masParecido(secs, 'Choripán + Papas a la Francesa + Empanada + Agua Fresca').nombre, 'CHORIPAN (tamaño de 1 bolillo)');
  assert.equal(masParecido(secs, 'Chimichurri'), null);
  assert.equal(masParecido(secs, 'Postres y café'), null);
});
