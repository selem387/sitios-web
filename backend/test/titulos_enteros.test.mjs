import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { conCuadriculasCompletas, JS_TITULOS } from '../src/generador/kit/cuadriculas.js';

// 16-dic-2026 (Mare Que Burger AG): el titular partía "HAMBURGUESAS" en "HAMBURGUES / AS".
test('títulos: el script va en cada propuesta servida, una sola vez', () => {
  const h = conCuadriculasCompletas('<html><body><h1 style="overflow-wrap:anywhere">Hamburguesas</h1></body></html>');
  assert.equal((h.match(/id="tw-titulos"/g) || []).length, 1);
  assert.equal(conCuadriculasCompletas(h), h);
});

// Simula el navegador: un título de 400 px de ancho cuya palabra más larga mide 0.9 × tamaño de letra × 10 letras.
function simula({ ancho, letras, fs, ow = 'anywhere' }) {
  const el = { dataset: {}, style: {}, clientWidth: ancho };
  Object.defineProperty(el, 'scrollWidth', { get() { const f = parseFloat(el.style.fontSize) || fs; const palabra = 0.6 * f * letras; return el.style.overflowWrap === 'normal' ? Math.max(ancho, palabra) : ancho; } });
  const ctx = { window: {}, document: { readyState: 'complete', querySelectorAll: () => [el], fonts: null }, innerWidth: 1366, addEventListener() {}, setTimeout() {}, clearTimeout() {},
    getComputedStyle: () => ({ display: 'block', overflowWrap: el.style.overflowWrap || ow, wordBreak: 'normal', fontSize: `${fs}px` }) };
  vm.runInNewContext(JS_TITULOS, ctx);
  return el;
}

test('títulos: si una palabra no cabe, baja la letra hasta que quepa sin partirla', () => {
  const el = simula({ ancho: 600, letras: 12, fs: 100 }); // 720 px a 100 px → cabe a ~83 px
  const f = parseFloat(el.style.fontSize);
  assert.ok(f < 100 && 0.6 * f * 12 <= 601, `quedó en ${f}px`);
  assert.equal(el.style.overflowWrap, 'normal');
});

test('títulos: si cabe, no toca el tamaño', () => {
  const el = simula({ ancho: 900, letras: 12, fs: 100 });
  assert.equal(el.style.fontSize, undefined);
});

test('títulos: si ni al 55% cabe, lo deja como estaba', () => {
  const el = simula({ ancho: 200, letras: 30, fs: 100 });
  assert.equal(el.style.fontSize, '');
  assert.equal(el.style.overflowWrap, '');
});

test('títulos: no toca los que ya no parten palabras', () => {
  const el = simula({ ancho: 300, letras: 12, fs: 100, ow: 'normal' });
  assert.equal(el.style.fontSize, undefined);
});
