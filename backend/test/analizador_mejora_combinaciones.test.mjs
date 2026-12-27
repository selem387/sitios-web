// La mezcla de formato y tema: solo se dice con cinco publicaciones y dos cuentas, como lo demás.
import test from 'node:test';
import assert from 'node:assert/strict';
import { queFunciona } from '../src/mes/estudio/medidas.js';
import { giroPorClave } from '../src/mes/estudio/giros.js';

const giro = giroPorClave('eventos'), p = (autor, formato, texto, veces) => ({ autor, formato, texto, veces, fecha: new Date('2026-12-01T18:00:00Z'), duracion: null });
test('dice qué formato va mejor con qué tema, con cuántas publicaciones y cuentas', () => {
  const l = [...[1, 2, 3].map(() => p('a', 'carrusel', 'Tus XV años', 3)), ...[1, 2, 3].map(() => p('b', 'carrusel', 'Mis quince', 2.8)), ...[1, 2, 3].map(() => p('a', 'foto', 'Tus XV años', 0.8)), ...[1, 2, 3].map(() => p('b', 'foto', 'Mis XV', 0.9)), ...[1, 2, 3, 4, 5, 6].map(() => p('a', 'video', 'Tu boda', 9))];
  const m = queFunciona(l, { giro }).mezcla;
  assert.deepEqual(m.map((x) => [x.que, x.de, x.cuentas]), [['carrusel: XV años', 6, 2], ['foto: XV años', 6, 2]], 'la de una sola cuenta no se dice');
  assert.ok(m[0].veces > 2.5 && m[1].ajustado < 1);
});
