// 17-dic-2026: Aula (CH) y Acervo (CI) pasaron la prueba de plantillas; educación llega a 8 sin A–F en sus primeras 8.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GIROS } from '../src/generador/giros/index.js';
import { porLetra } from '../src/generador/opciones/registro.js';

const lista = GIROS.educacion.variantes.base.lista;

test('educación: Aula y Acervo están en la lista y existen', () => {
  for (const l of ['CH', 'CI']) {
    assert.ok(lista.includes(l), l);
    assert.ok(porLetra(l), `${l} sin opción`);
  }
});

test('educación: las primeras 8 de la lista no son A–F', () => {
  const primeras = lista.slice(0, 8);
  assert.equal(primeras.length, 8);
  assert.deepEqual(primeras.filter((l) => /^[A-G]$/.test(l)), [], primeras.join());
});
