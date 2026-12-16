import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fotosMosaico, columnasMosaico, paginaCantina } from '../src/generador/opciones/cantina/cantina.js';

// 16-dic-2026 (AJ de Santa Albahaca): el mosaico "Recién salido de la cocina" dejaba la última fila con una foto y dos
// huecos, y usaba recortes sin fondo que se veían mal cortados.
const fotos = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ url: `https://x/f${i}.jpg`, alt: `f${i}`, ...extra }));

test('mosaico: nunca usa recortes sin fondo', () => {
  const r = fotosMosaico([...fotos(6), ...fotos(4, { recortado: true }).map((x, i) => ({ ...x, url: `https://x/r${i}.png` }))]);
  assert.equal(r.length, 6);
  assert.ok(r.every((x) => !x.recortado));
});

test('mosaico: el número de fotos llena todas las filas en computadora y en celular (2 columnas)', () => {
  for (let n = 0; n <= 20; n++) {
    const k = fotosMosaico(fotos(n)).length;
    const cols = columnasMosaico(k);
    assert.ok(k <= n && k <= 12);
    if (k > 1) {
      assert.equal(k % cols, 0, `${n} fotos: ${k} en ${cols} columnas deja hueco en computadora`);
      assert.equal(k % 2, 0, `${n} fotos: ${k} en 2 columnas deja hueco en celular`);
    }
  }
  assert.equal(fotosMosaico(fotos(10)).length, 8);
  assert.equal(fotosMosaico(fotos(7)).length, 6);
});

test('mosaico: la página usa cuadrícula pareja con la clase de columnas correcta', () => {
  const html = paginaCantina({ letra: 'AJ', nombre: 'Santa Albahaca', brief: { negocio: { nombre: 'Santa Albahaca', giro: 'restaurante' } }, mat: { fotos: fotos(20, { tipo: 'foto' }) } });
  const mos = html.match(/<div class="ca-mos n(\d)">([\s\S]*?)<\/div><\/section>/);
  assert.ok(mos, 'hay mosaico');
  const n = (mos[2].match(/<figure/g) || []).length;
  assert.equal(n % Number(mos[1]), 0);
  assert.equal(n % 2, 0);
  assert.doesNotMatch(mos[2], /ca-rec/);
  assert.doesNotMatch(html, /\.ca-mos\{columns:/);
  assert.match(html, /\.ca-mos\{display:grid/);
});
