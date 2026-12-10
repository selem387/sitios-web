import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginaBistro } from '../src/generador/opciones/bistro/bistro.js';

// Caso La Trankera (10-dic-2026).
const base = { letra: 'AI', nombre: 'N', textos: { titular: 'T' }, pal: {}, menu: { categorias: [{ nombre: 'Postres y café', items: [{ nombre: 'Café', precio: '40' }] }], productos: [{ img: 'p1.jpg', nombre: 'POSTRES Y CAFÉ' }, { img: 'p2.jpg', nombre: 'Flan' }, { img: 'p3.jpg', nombre: 'Flan' }, { img: 'p4.jpg', nombre: 'Choripán' }] } };

test('Bistró: sin pies repetidos ni con el nombre de una categoría', () => {
  const h = paginaBistro(base);
  assert.ok(!/<figcaption>POSTRES Y CAFÉ<\/figcaption>/.test(h));
  assert.ok(!/<figcaption>Flan<\/figcaption>/.test(h));
  assert.match(h, /<figcaption>Choripán<\/figcaption>/);
});

test('Bistró: al panel grande van primero las fotos de más resolución', () => {
  const h = paginaBistro({ ...base, fotosSl: [{ url: 'chica.jpg', ancho: 389, alto: 500 }, { url: 'grande.jpg', ancho: 1080, alto: 1350 }] });
  const panel = h.slice(h.indexOf('class="bi-der"'));
  assert.ok(panel.indexOf('grande.jpg') > -1 && panel.indexOf('chica.jpg') === -1, 'la chica no va al panel grande');
});

test('Bistró: en celular la barra va antes que las fotos', () => {
  const h = paginaBistro(base);
  assert.match(h, /\.bi-cab\{position:sticky;top:8px;order:1\}/);
  assert.match(h, /\.bi-der\{[^}]*order:2\}/);
});
