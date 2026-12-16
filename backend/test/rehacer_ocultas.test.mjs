import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rehacerOcultas } from '../src/prospectos/rehacer_aprobadas.js';

const negocio = { folio: 'yw5ubh', opciones: [{ letra: 'AG' }, { letra: 'AI' }, { letra: 'AJ' }, { letra: 'AK' }], ocultas: [3, 4] };

test('rehace solo las ocultas, con su letra', async () => {
  const pedidas = [];
  await rehacerOcultas(negocio, { rehacer: async (n, letra) => { pedidas.push(letra); return { ok: true }; } });
  assert.deepEqual(pedidas, ['AJ', 'AK']);
});

test('las que pasan dejan de estar ocultas; las que no, siguen ocultas', async () => {
  const r = await rehacerOcultas(negocio, { rehacer: async (n, letra) => (letra === 'AJ' ? { ok: true } : { ok: false, motivos: ['portada en celular'] }) });
  assert.deepEqual(r.ocultas, [4]);
  assert.deepEqual(r.resultados.map((x) => [x.letra, x.ok]), [['AJ', true], ['AK', false]]);
  assert.deepEqual(r.resultados[1].motivos, ['portada en celular']);
});

test('un error al rehacer no tumba el resto y deja la opción oculta', async () => {
  const r = await rehacerOcultas(negocio, { rehacer: async (n, letra) => { if (letra === 'AJ') throw new Error('falló'); return { ok: true }; } });
  assert.deepEqual(r.ocultas, [3]);
  assert.equal(r.resultados[0].motivos[0], 'falló');
});

test('sin ocultas no rehace nada', async () => {
  let llamadas = 0;
  const r = await rehacerOcultas({ ...negocio, ocultas: [] }, { rehacer: async () => { llamadas++; return { ok: true }; } });
  assert.equal(llamadas, 0);
  assert.deepEqual(r.ocultas, []);
});

test('un número oculto que ya no existe queda anotado y no se intenta', async () => {
  const r = await rehacerOcultas({ ...negocio, ocultas: [7] }, { rehacer: async () => ({ ok: true }) });
  assert.deepEqual(r.ocultas, []);
  assert.equal(r.resultados[0].motivos[0], 'ya no existe esa opción');
});
