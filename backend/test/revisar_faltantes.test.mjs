// Revisión de las propuestas que el negocio no ve (22-dic-2026): solo las que faltan, sin tocar el resto ni inventar aprobadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { faltantesDe, unir, revisarFaltantes, sinPasar } from '../src/prospectos/revisar_faltantes.js';
import { conRevision, paraNegocio } from '../src/prospectos/rutas.js';

const neg = (k, ocultas = []) => ({ id: 1, folio: 'abc123', nombre: 'Prueba', token: 't0k', ocultas, opciones: Array.from({ length: k }, (_, j) => ({ letra: `L${j + 1}`, nombre: `D${j + 1}`, url: `https://x.test/${j + 1}` })) });
const rev = (k, malas = []) => ({ opciones: Array.from({ length: k }, (_, j) => ({ numero: j + 1, letra: `L${j + 1}`, ok: !malas.includes(j + 1), motivos: malas.includes(j + 1) ? ['foto rota'] : [] })) });
function falso(vigente, veredictos) {
  const f = { revisadas: [], guardada: null, completa: 0,
    revisionVigente: async () => f.guardada || vigente,
    revisarOpcion: async (n, o) => { f.revisadas.push(o.numero); const v = veredictos[o.numero]; const r = Array.isArray(v) ? v.shift() : v; return { numero: o.numero, letra: o.letra, ok: r === true, motivos: r === true ? [] : [r] }; },
    guardarRevision: async (n, opciones) => { f.guardada = { opciones }; return f.guardada; },
    revisarProspecto: async (n) => { f.completa++; f.guardada = { opciones: n.opciones.map((o, j) => ({ numero: j + 1, letra: o.letra, ok: veredictos[j + 1] === true, motivos: veredictos[j + 1] === true ? [] : ['x'] })) }; return f.guardada; } };
  return f;
}
const ve = async (n, f) => paraNegocio(await conRevision(n, { vigente: f.revisionVigente })).map((o) => o.i);

test('revisa solo las que faltan, y solo la que pasa aparece', async () => {
  const n = neg(7, [6]), f = falso(rev(5, [5]), { 5: true, 7: 'botón cortado' });
  const r = await revisarFaltantes(n, { ra: f, fresco: async () => n });
  assert.deepEqual(f.revisadas, [5, 7], 'ni las 4 primeras ni la quitada');
  assert.deepEqual(r.pasan.map((x) => x.numero), [5]);
  assert.equal(r.pasan[0].antes, 'foto rota');
  assert.deepEqual(r.no.map((x) => [x.numero, x.motivos]), [[7, ['botón cortado']]]);
  assert.deepEqual(await ve(n, f), [1, 2, 3, 4, 5]);
  assert.equal(f.guardada.opciones.length, 6, 'conserva lo de las demás');
});

test('si la IA no respondió se intenta otra vez, y sin veredicto no se aprueba', async () => {
  const n = neg(6), f = falso(rev(4), { 5: ['no se pudo revisar con IA', true], 6: 'no se pudo revisar con IA' });
  const r = await revisarFaltantes(n, { ra: f, fresco: async () => n });
  assert.deepEqual(f.revisadas, [5, 5, 6, 6]);
  assert.deepEqual(r.pasan.map((x) => x.numero), [5]);
  assert.deepEqual(await ve(n, f), [1, 2, 3, 4, 5]);
});

test('sin revisión vigente se hace la completa; si no falta nada no se revisa', async () => {
  const n = neg(6), f = falso(null, { 1: true, 2: true, 3: true, 4: true, 5: true, 6: false });
  const r = await revisarFaltantes(n, { ra: f });
  assert.equal(f.completa, 1); assert.deepEqual(r.pasan.map((x) => x.numero), [5]); assert.deepEqual(r.no.map((x) => x.numero), [6]);
  const g = falso(rev(6), {});
  assert.equal(await revisarFaltantes(n, { ra: g }), null); assert.deepEqual(g.revisadas, []);
});

test('si las propuestas cambiaron mientras se revisaba, no se guarda nada', async () => {
  const n = neg(6), f = falso(rev(4), { 5: true, 6: true });
  assert.equal((await revisarFaltantes(n, { ra: f, fresco: async () => ({ ...n, token: 'otro' }) })).cambio, true);
  assert.equal(f.guardada, null);
});

test('unir y faltantesDe', () => {
  assert.deepEqual(unir([{ numero: 2, ok: true }, { numero: 5, ok: false }], [{ numero: 5, ok: true }, { numero: 6, ok: true }]).map((o) => [o.numero, o.ok]), [[2, true], [5, true], [6, true]]);
  assert.deepEqual(faltantesDe(neg(6)).map((o) => o.numero), [5, 6]);
});

test('no corrige, no regenera, no oculta y no manda nada', async () => {
  const src = (await fs.readFile(new URL('../src/prospectos/revisar_faltantes.js', import.meta.url), 'utf8')).replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(src, /corregir|regenerar|aprobarSolo|enviar|mandar|telegram|ocultas|fs\.writeFile|envios/i);
});

test('la que trae el nombre partido deja de salir; si cambió la plantilla o ya no pasaba, no se toca', async () => {
  const n = neg(6), r = rev(6);
  const x = { numero: 6, letra: 'L6', motivo: 'roto: nombre partido' };
  const nuevas = sinPasar(r.opciones, x);
  assert.deepEqual(paraNegocio(await conRevision(n, { vigente: async () => ({ opciones: nuevas }) })).map((o) => o.i), [1, 2, 3, 4, 5]);
  assert.deepEqual(nuevas[5].motivos, ['roto: nombre partido']);
  assert.equal(sinPasar(r.opciones, { ...x, letra: 'OTRA' }), null);
  assert.equal(sinPasar(rev(6, [6]).opciones, x), null);
  assert.equal(sinPasar(null, x), null);
});
