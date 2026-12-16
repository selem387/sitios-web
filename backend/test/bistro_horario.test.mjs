import { test } from 'node:test';
import assert from 'node:assert/strict';
import { horarioBistro, paginaBistro } from '../src/generador/opciones/bistro/bistro.js';

// 16-dic-2026 (Mare Que Burger): arriba de la foto salía "lunes: Cerrado" y la caja listaba los 7 días uno por uno.
const H = 'lunes: Cerrado; martes: 14:00–22:00; miércoles: 14:00–22:00; jueves: 14:00–22:00; viernes: 14:00–22:00; sábado: 14:00–22:00; domingo: 14:00–22:00';

test('horario de bistró: días juntados y arriba el primer horario abierto', () => {
  const h = horarioBistro(H);
  assert.deepEqual(h.lineas, ['Lunes: Cerrado', 'Martes a domingo: 14:00–22:00']);
  assert.equal(h.arriba, 'Martes a domingo: 14:00–22:00');
});

test('horario de bistró: sin días cerrados, arriba va el primero', () => {
  assert.equal(horarioBistro('Lunes a viernes: 8:00–18:00; Sábado: 9:00–14:00').arriba, 'Lunes a viernes: 8:00–18:00');
});

const base = { letra: 'AI', nombre: 'Mare', brief: { negocio: { nombre: 'Mare' } }, horarios: H,
  mat: { hero: { url: 'https://x/h.jpg' }, local: [{ url: 'https://x/l.jpg' }], fotos: [
    { url: 'https://x/b.jpg', tipo: 'foto_producto', nombre: 'Bolsas de entrega Mare Que Burger' },
    { url: 'https://x/p.jpg', tipo: 'foto_producto', nombre: 'Hamburguesa con papas' }] } };

test('página de bistró: nunca "lunes: Cerrado" arriba de la foto ni 7 renglones', () => {
  const html = paginaBistro(base);
  assert.match(html, /<p class="bi-abierto">Martes a domingo: 14:00–22:00<\/p>/);
  assert.doesNotMatch(html, /miércoles: 14:00/);
});

test('página de bistró: las bolsas de entrega no salen como platillo con su nombre', () => {
  const html = paginaBistro(base);
  assert.doesNotMatch(html, /<figcaption[^>]*>Bolsas de entrega/);
  assert.match(html, /Hamburguesa con papas/);
  assert.match(html, /https:\/\/x\/b\.jpg/); // la foto se usa entre las del negocio
});
