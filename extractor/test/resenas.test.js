import test from 'node:test';
import assert from 'node:assert/strict';
import { limpiar, leer, placeIdValido, cuantas, TOPE_LECTURA_USD } from '../src/resenas.js';
import { causaDe } from '../src/apify.js';

const ID = 'ChIJ0123456789abcdefghijklm';

test('solo se piden negocios que existen en Google', () => {
  assert.equal(ID.length, 27);
  assert.ok(placeIdValido(ID));
  for (const x of ['prueba:pr4b', 'chat:abc', '', null, 'ChIJcorto', `${ID}x`]) assert.ok(!placeIdValido(x), String(x));
  assert.deepEqual([cuantas(), cuantas(20), cuantas(5000), cuantas('x'), cuantas(-3)], [100, 20, 100, 100, 1]);
});

test('de cada reseña queda lo mínimo: texto, estrellas, fecha y nombre de pila', () => {
  const r = limpiar([
    { text: '  Muy rico\n el pan ', stars: 5, publishedAtDate: '2026-10-02T15:00:00.000Z', name: 'LAURA Pérez Gómez', reviewerUrl: 'https://maps/x', reviewerPhotoUrl: 'https://foto', reviewerId: '99' },
    { text: null, stars: 5, name: 'Solo Estrellas' }, { text: 'Muy rico el pan', stars: 5, name: 'Copia' },
    { text: 'Tardaron mucho', stars: 2, publishedAtDate: 'no es fecha', name: '🌸🌸' }, { text: 'Buen lugar', stars: 9, name: 'x123' },
  ]);
  assert.deepEqual(r, [{ texto: 'Muy rico el pan', estrellas: 5, fecha: '2026-10-02', nombre: 'Laura' }, { texto: 'Tardaron mucho', estrellas: 2, fecha: null, nombre: '' }, { texto: 'Buen lugar', estrellas: null, fecha: null, nombre: '' }]);
});

test('la lectura pide 100, con tope de cobro y solo los campos que usa', async () => {
  let pidio;
  const r = await leer({ place_id: ID }, { correr: async (...a) => { pidio = a; return { items: [{ text: 'Qué rico café', stars: 5, name: 'Ana' }, { stars: 4 }] }; } });
  assert.match(pidio[0], /google-maps-reviews-scraper/);
  assert.deepEqual([pidio[1].placeIds, pidio[1].maxReviews, pidio[2].topeUsd, pidio[2].campos], [[ID], 100, TOPE_LECTURA_USD, 'text,stars,publishedAtDate,name']);
  assert.deepEqual([r.leidas, r.resenas.length], [2, 1]);
});

test('sin saldo y clave mala no se confunden', async () => {
  // Tal cual lo contestó Apify el 21-dic-2026.
  const saldo = "Apify compass~google-maps-reviews-scraper 402: Your remaining usage of $0.00 this billing cycle isn't enough for this run. Increase your limit by upgrading to a paid plan";
  assert.equal(causaDe(saldo), 'sin_saldo');
  assert.equal(causaDe('Apify x 403: Monthly usage hard limit exceeded'), 'sin_saldo');
  assert.equal(causaDe('Apify x 401: User was not found or authentication token is not valid'), 'clave');
  assert.equal(causaDe('sin APIFY_TOKEN'), 'clave');
  assert.equal(causaDe('Apify x 403: Insufficient permissions'), 'permiso');
  assert.equal(causaDe('Apify x: fetch failed'), 'otro');
  assert.deepEqual(await leer({ place_id: ID }, { correr: async () => ({ items: [], error: saldo }) }), { error: saldo, causa: 'sin_saldo' });
});
