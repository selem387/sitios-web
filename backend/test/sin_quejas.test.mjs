import test from 'node:test';
import assert from 'node:assert/strict';
import { testimoniosValidos, esQueja } from '../src/generador/datos_brief.js';
import { deGoogle, juntar } from '../src/prospectos/espiga_resenas.js';

test('una queja con 5 estrellas no sale como testimonio en ninguna plantilla', () => {
  const brief = { confianza: { testimonios: [
    { autor: 'Ana', texto: 'Muy muy mal! La comida llegó fría y nadie nos atendió' },
    { autor: 'Luis', texto: 'Pésimo servicio, no lo recomiendo' },
    { autor: 'Rosa', texto: 'Los tacos de cochinita son los mejores de Mérida, siempre volvemos' },
  ] } };
  assert.deepEqual(testimoniosValidos(brief).map((x) => x.autor), ['Rosa']);
});

test('palabras que se parecen a una queja pero no lo son', () => {
  assert.equal(esQueja('Terriblemente rico, volveremos'), false);
  assert.equal(esQueja('Sushi con pescado crudo muy fresco'), false);
  assert.equal(esQueja('No vuelvo a ir a otro lugar, aquí es lo mejor'), true); // ambigua: mejor fuera
});

test('reseñas de Google: solo 4 o 5 estrellas, con nombre de pila y su texto', () => {
  const r = deGoogle([
    { rating: 5, authorAttribution: { displayName: 'María López' }, originalText: { text: 'Excelente sazón y muy buena atención del personal.' } },
    { rating: 2, authorAttribution: { displayName: 'Pedro' }, originalText: { text: 'Tardaron una hora en traer la orden, muy lento.' } },
    { rating: 4, authorAttribution: { displayName: 'Juan' }, text: { text: 'ok' } },
  ]);
  assert.deepEqual(r, [{ nombre: 'María', texto: 'Excelente sazón y muy buena atención del personal.', fuente: 'Google', estrellas: 5 }]);
});

test('juntar: primero las buenas que ya tenía, sin repetir, hasta 3', () => {
  const propias = [{ autor: 'Rosa', texto: 'Los mejores tacos de Mérida' }];
  const google = [{ autor: 'Rosa', texto: 'Los mejores tacos de Mérida!!' }, { autor: 'A', texto: 'Uno' }, { autor: 'B', texto: 'Dos' }, { autor: 'C', texto: 'Tres' }];
  assert.deepEqual(juntar(propias, google).map((x) => x.autor), ['Rosa', 'A', 'B']);
});

test('no regresaré cuenta como queja', () => {
  assert.equal(esQueja('La verdad no regresaré'), true);
});
