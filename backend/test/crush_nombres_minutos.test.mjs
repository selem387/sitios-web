// Crush (22-dic-2026): "Tu antojo listo en minutos" y "Platillo principal (posiblemente pozole o menudo)".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sinPromesasInventadas, promesasInventadas } from '../src/generador/kit/promesas.js';
import { nombreLimpio, productos } from '../src/generador/restaurante/plantilla.js';

test('"en minutos" sin cifra también es promesa inventada', () => {
  assert.equal(sinPromesasInventadas('Tu antojo listo en minutos', '{}', { modo: 'frase' }), 'Tu antojo listo');
  assert.equal(sinPromesasInventadas('Llega, recoge y disfruta en minutos. Sin complicaciones.', '{}'), 'Sin complicaciones.');
  assert.deepEqual(promesasInventadas('Listo en minutos', 'Entregamos en 20 minutos'), [], 'si el negocio habla de minutos, se queda');
});

test('el nombre del platillo no lleva las dudas del análisis de la foto', () => {
  assert.equal(nombreLimpio('Platillo principal (posiblemente pozole o menudo)'), 'Platillo principal');
  assert.equal(nombreLimpio('Hamburguesa (doble)'), 'Hamburguesa (doble)');
  const ps = productos({ fotos: [{ url: 'https://x.test/1.jpg', tipo: 'foto_producto', alt: 'Platillo principal (posiblemente pozole o menudo)' }] }, []);
  assert.equal(ps[0].nombre, 'Platillo principal');
});

test('negocio vegano: ningún texto habla de carne', async () => {
  const { esVegano, sinCarne, hablaDeCarne } = await import('../src/generador/kit/promesas.js');
  assert.equal(esVegano({ negocio: { giro_texto: 'Restaurante vegano' } }), true);
  assert.equal(esVegano({ negocio: { giro_texto: 'Hamburguesería' } }), false);
  assert.equal(esVegano({ negocio: { giro_texto: 'Restaurante' }, oferta: { items: ['Hamburguesas', 'Comida vegana'] }, confianza: { testimonios: [{ texto: 'Gran lugar de comida vegana' }] } }), true, 'Crush: el giro no lo dice, el menú y las reseñas sí');
  assert.equal(esVegano({ negocio: { giro_texto: 'Restaurante' }, oferta: { items: ['Ensalada vegana'] } }), false, 'una sola mención no basta');
  assert.equal(esVegano({ negocio: { giro_texto: 'Restaurante' }, oferta: { items: ['Comida mexicana', 'Opciones ovo-lactovegetarianas'] }, confianza: { testimonios: [{ texto: 'Con muchísimas opciones ovo-lactovegetarianas. Y opción vegana' }] } }), false, 'El Apapacho: tener opciones no lo hace vegetariano');
  assert.equal(sinCarne('Hechas con carne jugosa, pan artesanal y toppings frescos. Todo en un solo bocado.'), 'Todo en un solo bocado.');
  assert.equal(hablaDeCarne('Hamburguesa de carne vegetal'), false);
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/generador/propuestas_html.js', import.meta.url), 'utf8');
  assert.match(src, /esVegano\(brief\) \? 'Es un negocio vegano/);
  assert.match(src, /veg \? \(modo === 'frase'/);
});
