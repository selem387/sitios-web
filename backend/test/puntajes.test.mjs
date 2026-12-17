// Puntajes de la operadora (13-dic-2026): orden de las opciones que ve el negocio y validación, sin base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puntajesDe, ordenarPorPuntaje, validarCalificaciones } from '../src/prospectos/puntajes.js';
import { visibles } from '../src/prospectos/rutas.js';
import { crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';

const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: String.fromCharCode(65 + i), nombre: `P${i + 1}` }));

test('el negocio ve primero las de mayor puntaje y al final las sin calificar, en su orden', () => {
  const n = { opciones: ops(6), puntajes: { 2: 5, 4: 9, 6: 5 } };
  assert.deepEqual(visibles(n).map((o) => o.i), [4, 2, 6, 1, 3, 5]);
  assert.deepEqual(visibles({ ...n, ocultas: [4] }).map((o) => o.i), [2, 6, 1, 3, 5]);
  assert.deepEqual(visibles({ opciones: ops(3) }).map((o) => o.i), [1, 2, 3]);
});

test('puntajes inválidos guardados se ignoran', () => {
  assert.deepEqual([...puntajesDe({ puntajes: { 1: 11, 2: 0, 3: 'x', 4: 7, x: 5 } })], [[4, 7]]);
  assert.deepEqual(ordenarPorPuntaje({}, [{ i: 2 }, { i: 1 }]).map((o) => o.i), [1, 2]);
});

test('validación: solo enteros del 1 al 10 en propuestas que existen', () => {
  const { validas, errores } = validarCalificaciones({ opciones: ops(3) }, [{ numero: 1, puntaje: 8 }, { numero: 4, puntaje: 5 }, { numero: 2, puntaje: 12 }, { numero: 3, puntaje: 7.5 }]);
  assert.deepEqual([...validas], [[1, 8]]);
  assert.equal(errores.length, 3);
});

test('la asistente guarda calificaciones con la herramienta y las muestra en ver_propuestas', async () => {
  const n = { id: 7, folio: 'ab12cd', opciones: ops(3), puntajes: { 3: 6 } };
  const llamadas = [];
  const ejecutar = crearEjecutorOperadora({ negocioId: 7, canal: 'telegram', correo: 'intiviso.lab@gmail.com', leer: async () => n,
    calificar: async (x, cal, o) => { llamadas.push({ id: x.id, cal, o }); return { ok: true }; } });
  assert.deepEqual(await ejecutar('calificar_propuestas', { calificaciones: [{ numero: 1, puntaje: 9 }] }), { ok: true });
  assert.deepEqual(llamadas, [{ id: 7, cal: [{ numero: 1, puntaje: 9 }], o: { operadora: 'intiviso.lab@gmail.com', canal: 'telegram' } }]);
  const v = await ejecutar('ver_propuestas');
  assert.deepEqual(v.propuestas.map((p) => p.puntaje), [null, null, 6]);
});

test('la página del negocio enseña 3 diseños y un botón claro para ver los demás (paquete de 4, 17-dic-2026)', async () => {
  const { selectorProspecto, textoVerMas } = await import('../src/prospectos/rutas.js');
  const n = { folio: 'ab12cd', nombre: 'La Trankera', opciones: ops(6), puntajes: { 5: 9 } };
  const h = selectorProspecto(n, 'https://x.test');
  assert.equal((h.match(/<article class="op"/g) || []).length, 3);
  assert.equal((h.match(/<article class="op mas"/g) || []).length, 1);
  assert.ok(h.includes('Ver 1 diseño más'));
  assert.ok(h.indexOf('/p/ab12cd/5?vista=1') < h.indexOf('/p/ab12cd/1?vista=1'));
  assert.equal(textoVerMas(1), 'Ver 1 diseño más');
  assert.equal(textoVerMas(2), 'Ver 2 diseños más');
  const tres = selectorProspecto({ ...n, opciones: ops(3) }, 'https://x.test');
  assert.ok(!tres.includes('class="mas-btn"'));
});
