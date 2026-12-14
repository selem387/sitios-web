import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tocaPublicar, MIN_QUIETA, ESPERA_REINTENTO_MIN } from '../src/panel/auto_publicar.js';

const ahora = Date.parse('2026-12-14T21:00:00Z');
const hace = (min) => new Date(ahora - min * 60000).toISOString();
const auto = { activo: true, desde: '2026-12-14T20:00:00Z' };
const base = { origen: 'panel', creado: hace(30), actualizado: hace(MIN_QUIETA + 1), imagenes: ['https://x/1.jpg'], datos: { estado: 'disponible' }, publicaciones: [] };

test('propiedad nueva del panel con fotos y quieta se publica', () => {
  assert.equal(tocaPublicar(base, auto, ahora), true);
});

test('no se publica sin interruptor, sin fotos, recién editada, vieja, del bot u oculta', () => {
  assert.equal(tocaPublicar(base, null, ahora), false);
  assert.equal(tocaPublicar(base, { activo: false }, ahora), false);
  assert.equal(tocaPublicar({ ...base, imagenes: [] }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, actualizado: hace(1) }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, creado: '2026-12-13T10:00:00Z' }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, origen: 'iaprop' }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, origen: null }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, datos: { estado: 'vendido' } }, auto, ahora), false);
});

test('se publica una sola vez y reintenta con espera hasta 3 fallos', () => {
  assert.equal(tocaPublicar({ ...base, publicaciones: [{ fecha: hace(60), via: 'iaprop', redes: ['Facebook'] }] }, auto, ahora), false);
  const fallo = (min) => ({ fecha: hace(min), via: 'iaprop', auto: true, error: 'x' });
  assert.equal(tocaPublicar({ ...base, actualizado: hace(2), publicaciones: [fallo(2)] }, auto, ahora), false);
  assert.equal(tocaPublicar({ ...base, actualizado: hace(ESPERA_REINTENTO_MIN + 1), publicaciones: [fallo(ESPERA_REINTENTO_MIN + 1)] }, auto, ahora), true);
  assert.equal(tocaPublicar({ ...base, publicaciones: [fallo(90), fallo(60), fallo(30)] }, auto, ahora), false);
});
