// 22-dic-2026: las corregidas que se ven bien pasan a verse en la página del negocio; lo demás de su revisión no cambia.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { conPase, BUENAS } from '../src/prospectos/mostrar_17.js';
import { LAS_17 } from '../src/prospectos/corregir_17.js';
import { aprobadasEn } from '../src/prospectos/rutas.js';

const rev = [{ numero: 4, letra: 'AJ', ok: true, motivos: [] }, { numero: 5, letra: 'CE', ok: false, motivos: ['roto: x'] }, { numero: 6, letra: 'P', ok: false, motivos: ['roto: y'] }];

test('solo cambia la que se vio, y el negocio la ve', () => {
  const n = conPase(rev, 'CE', { numero: 5, letra: 'CE' });
  assert.deepEqual(n[1], { numero: 5, letra: 'CE', ok: true, motivos: [], vista_a_mano: true });
  assert.deepEqual([n[0], n[2]], [rev[0], rev[2]]);
  const neg = { opciones: ['A', 'B', 'C', 'AJ', 'CE', 'P'].map((letra) => ({ letra })) };
  assert.deepEqual(aprobadasEn(neg, { opciones: n }), [4, 5]);
});
test('si cambió la plantilla o ya estaba aprobada, no se toca', () => {
  assert.equal(conPase(rev, 'CF', { numero: 5, letra: 'CE' }), null);
  assert.equal(conPase(rev, 'AJ', { numero: 4, letra: 'AJ' }), null);
});
test('la lista sale de las 17, sin repetir', () => {
  const t = (x) => `${x.folio} ${x.numero} ${x.letra}`;
  assert.ok(BUENAS.length > 0 && BUENAS.every((x) => LAS_17.map(t).includes(t(x))));
  assert.equal(new Set(BUENAS.map(t)).size, BUENAS.length);
});
test('no aprueba el envío ni manda nada', async () => {
  const src = (await fs.readFile(new URL('../src/prospectos/mostrar_17.js', import.meta.url), 'utf8')).replace(/^\s*(\/\/|\/\*).*$/gm, '');
  assert.doesNotMatch(src, /aprobad[oa]s?_en|enviar|telegram|envios|actualizar\(/i);
});
