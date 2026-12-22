// 22-dic-2026 (Pizza & Corre): en el menú salía "Evento con trajes típicos y pizzas" y "Pizza hawaiana en bandeja metálica".
import test from 'node:test';
import assert from 'node:assert/strict';
import { datosRestaurante, nombreDeCarta } from '../src/generador/kit/datos_restaurante.js';

test('lo que describe la foto no es un renglón del menú', () => {
  assert.equal(nombreDeCarta('Evento con trajes típicos y pizzas'), '');
  assert.equal(nombreDeCarta('Caja refrigerada de frutas y salchichas'), '');
  assert.equal(nombreDeCarta('Plato platillo de carne con salsa cremosa'), 'Platillo de carne con salsa cremosa');
  assert.equal(nombreDeCarta('Pizza hawaiana en bandeja metálica'), 'Pizza hawaiana');
  assert.equal(nombreDeCarta('Tostadas en plato de unicel'), 'Tostadas');
});
test('los nombres de verdad quedan igual', () => {
  for (const x of ['Lasaña con salsa blanca', 'Tacos en tortilla de maíz', 'Plato de tacos', 'Carnes en su jugo', 'Mesa de botanas', 'Pizza 4 quesos']) assert.equal(nombreDeCarta(x), x);
});
test('la carta y las fotos salen limpias y sin repetir', () => {
  const r = datosRestaurante({ brief: { oferta: { items: ['Pizza hawaiana', 'Pizza hawaiana en bandeja metálica', 'Evento con trajes típicos', 'Lasaña'] } },
    mat: { fotos: [{ url: 'a.jpg', tipo: 'foto_producto', nombre: 'Pizza hawaiana en bandeja metálica' }, { url: 'b.jpg', tipo: 'foto_producto', nombre: 'Evento con trajes típicos' }] } });
  assert.deepEqual(r.grupos[0].items.map((x) => x.nombre), ['Pizza hawaiana', 'Lasaña']);
  assert.deepEqual(r.platillos.map((x) => x.nombre), ['Pizza hawaiana']);
  assert.ok(r.reales.some((x) => x.url === 'b.jpg'));
});
test('el número del menú impreso no sale', () => {
  assert.equal(nombreDeCarta('26) KIMCHI CHI GUE'), 'KIMCHI CHI GUE');
  assert.equal(nombreDeCarta('3 quesos'), '3 quesos');
  const r = datosRestaurante({ menu: { categorias: [{ nombre: 'Soup', items: [{ nombre: '27) SOON DO BU', precio: '$225' }] }] } });
  assert.equal(r.grupos[0].items[0].nombre, 'SOON DO BU');
});
