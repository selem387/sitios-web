import test from 'node:test';
import assert from 'node:assert/strict';
import { ensayar } from '../src/mes/ensayo.js';

test('el ensayo solo escribe en el registro: compara giros, escribe pocos guiones una sola vez y no toca ningún mes', async () => {
  const hecho = [], dicho = []; let ya = false;
  const q = async (sql) => { hecho.push(sql);
    if (/INSERT INTO prospeccion.config/.test(sql)) { const r = ya ? [] : [{ clave: 'x' }]; ya = true; return { rows: r }; }
    if (/SELECT n.folio/.test(sql)) return { rows: [{ folio: 'aaa', nombre: 'Due Torri', tipo: 'Restaurante italiano', giro: 'restaurante', entrevista_id: 1 }] };
    return { rows: [{ fotos: [{ id: '1', nombre: 'pasta', que: 'pasta' }] }] }; };
  const p = { angulo: 'producto', tema: 'pasta', fuente: { cita: 'Pasta' }, escenas: [{ foto: '1', pantalla: 'x', voz: 'y' }], cta: { titulo: 't', voz: 'v' }, texto: 'Hola' };
  const deps = { q, obtener: async () => ({ brief: { negocio: { giro_texto: 'Due Torri' } } }), porFolio: async (folio) => ({ id: 1, folio }), materialDe: async () => ({ giro: 'Restaurante italiano', fotos: [] }), medir: () => async () => ({ data: {} }),
    escribir: async (m, o) => { assert.equal(m.fotos.length, 1); assert.equal(o.cuantas, 2); return { publicaciones: [p] }; }, inventos: async ([x]) => [/abuela|cumpleañeros/.test(x.texto) ? [x.texto.split('\n')[0]] : []] };
  const o = { ensayo: { clave: 'c', folios: ['aaa'], cuantas: 2 }, log: (t) => dicho.push(t), deps };
  assert.deepEqual(await ensayar(o), { aaa: 1 }); assert.equal(await ensayar(o), null, 'una sola vez');
  assert.ok(dicho.some((t) => /brief: Due Torri \| Google: Restaurante italiano .* queda: Restaurante italiano/.test(t)));
  assert.equal(dicho.filter((t) => /caso broma.* pasa$/.test(t) && !/NO pasa/.test(t)).length, 2); assert.equal(dicho.filter((t) => /caso invento.*NO pasa/.test(t)).length, 2);
  assert.ok(hecho.every((s) => !/UPDATE|DELETE/.test(s) && (!/INSERT/.test(s) || /config/.test(s))));
});
