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
