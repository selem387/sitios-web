import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porAgregar, pruebaTerminada, NUEVAS_RESTAURANTE } from '../src/prospectos/nuevas_restaurante.js';
import { giro } from '../src/generador/giros/restaurante.js';

const res = (o) => Object.entries(o).map(([letra, estado]) => ({ letra, estado }));

test('las nuevas de restaurante están en la lista del giro', () => {
  for (const l of NUEVAS_RESTAURANTE) assert.ok(giro.variantes.base.lista.includes(l), l);
});

test('a Impala solo se agregan las que pasan la prueba, no tiene y no se intentaron', () => {
  const resultados = res({ CD: 'pasa', CE: 'repite_estructura', CF: 'pasa', CG: 'pasa' });
  assert.deepEqual(porAgregar({ resultados, tiene: ['AG', 'CG'], hechas: [] }), ['CD', 'CF']);
  assert.deepEqual(porAgregar({ resultados, tiene: [], hechas: ['CD'] }), ['CF', 'CG']);
});

test('se espera a que la prueba de plantillas termine con esas letras', () => {
  assert.equal(pruebaTerminada({ resultados: res({ CD: 'pasa', CE: 'cambio', CF: 'pasa', CG: 'pasa' }) }), false);
  assert.equal(pruebaTerminada({ resultados: res({ CD: 'pasa', CE: 'falla', CF: 'pasa', CG: 'pasa' }), cola: { corriendo: true, pendientes: ['CE'] } }), false);
  assert.equal(pruebaTerminada({ resultados: res({ CD: 'pasa', CE: 'falla', CF: 'pasa', CG: 'repite_estructura' }) }), true);
});
