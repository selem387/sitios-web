import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completarSeisTodos, enParalelo, claveDe, viejasVisibles, ocultarViejasTodos } from '../src/prospectos/completar_seis.js';

const vis = (n) => (n.opciones || []).filter((_, i) => !(n.ocultas || []).includes(i + 1));
const neg = (folio, letras, ocultas = []) => ({ folio, nombre: folio, opciones: letras.map((letra) => ({ letra })), ocultas });

test('completa a 6 solo los restaurantes con menos de 6 a la vista que no se han hecho', async () => {
  const negocios = [neg('a', ['AG', 'AI']), neg('b', ['AG', 'AI', 'AJ', 'AK', 'Z', 'CD']), neg('c', ['AG']), neg('d', ['AO']), neg('e', ['AG', 'AI', 'AJ', 'AK', 'Z', 'CD', 'CF'], [2]), neg('f', ['AG'])];
  const giros = { a: 'restaurante', b: 'restaurante', c: 'restaurante', d: 'oficios', e: 'restaurante', f: 'restaurante' };
  const llamados = [];
  const r = await completarSeisTodos({ deps: { negocios, visiblesDe: vis, arquetipoDe: async (n) => giros[n.folio], hecho: async (f) => f === 'c', completar: async (f) => { llamados.push(f); } } });
  assert.deepEqual(llamados.sort(), ['a', 'f']);
  assert.deepEqual(r.saltados.map((s) => s.folio), ['d']);
});

test('un error en un negocio no detiene a los demás', async () => {
  const negocios = [neg('a', ['AG']), neg('b', ['AG'])];
  const llamados = [];
  const r = await completarSeisTodos({ deps: { negocios, visiblesDe: vis, arquetipoDe: async () => 'restaurante', hecho: async () => false, completar: async (f) => { llamados.push(f); if (f === 'a') throw new Error('falló'); } } });
  assert.deepEqual(llamados.sort(), ['a', 'b']);
  assert.equal(r.completados.length, 2);
});

test('enParalelo no corre más de n a la vez', async () => {
  let activos = 0; let max = 0;
  await enParalelo([1, 2, 3, 4, 5], 2, async () => { activos++; max = Math.max(max, activos); await new Promise((r) => setTimeout(r, 5)); activos--; });
  assert.equal(max, 2);
});

test('cada negocio tiene su propia marca', () => { assert.equal(claveDe('2uub36'), 'completar_seis_2uub36_17dic'); });

test('viejasVisibles da solo las A–F que no están ocultas', () => {
  assert.deepEqual(viejasVisibles(neg('x', ['A', 'B', 'D', 'E', 'F', 'AG', 'AI', 'AJ', 'AK', 'CD'], [1, 2, 4, 5])), [3]);
  assert.deepEqual(viejasVisibles(neg('y', ['AG', 'AF', 'AI'])), []);
});

test('oculta las A–F a la vista de los restaurantes y los completa de nuevo; otros giros no se tocan', async () => {
  const negocios = [neg('h', ['A', 'B', 'D', 'AG'], [1, 2]), neg('i', ['AG', 'AI']), neg('j', ['C', 'AO']), neg('k', ['E'])];
  const giros = { h: 'restaurante', i: 'restaurante', j: 'oficios', k: 'restaurante' };
  const ocultados = []; const completados = [];
  const r = await ocultarViejasTodos({ deps: { negocios, arquetipoDe: async (n) => giros[n.folio], hecho: async (f) => f === 'k', ocultar: async (n, nums) => { ocultados.push([n.folio, nums]); }, completar: async (f) => { completados.push(f); } } });
  assert.deepEqual(ocultados, [['h', [3]]]);
  assert.deepEqual(completados, ['h']);
  assert.deepEqual(r.otros, ['j (1)']);
});
