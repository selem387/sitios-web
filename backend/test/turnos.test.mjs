// Los negocios libres: el horario en que salen los avisos y los días de descanso. El recorrido completo está en turnos_pg.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';

const d = (s) => new Date(s);
test('Negocios libres: horario de los avisos', async () => {
  const T = await import('../src/prospectos/turnos.js'), a = T.ajustesDe(), p = T.ajustesDe({}, 'prueba');
  assert.deepEqual(['2026-12-28T14:59:00Z', '2026-12-28T15:00:00Z', '2026-12-29T00:59:00Z', '2026-12-29T01:00:00Z', '2026-12-27T18:00:00Z', '2026-12-25T18:00:00Z', '2027-01-01T18:00:00Z'].map((x) => T.abierta(d(x), a)), [false, true, true, false, false, false, false]);
  assert.deepEqual(['2027-02-01', '2027-02-08', '2027-03-15', '2027-11-15', '2027-11-16'].map((x) => T.esFestivo(d(`${x}T18:00:00Z`))), [true, false, true, true, false]);
  // La prueba: cualquier día, de 8 a 23 de Buenos Aires.
  assert.deepEqual(['2026-12-26T10:59:00Z', '2026-12-26T11:00:00Z', '2026-12-27T01:59:00Z', '2026-12-27T02:00:00Z'].map((x) => T.abierta(d(x), p)), [false, true, true, false]);
  // Un ajuste mal escrito no lo deja sin horario.
  assert.deepEqual(T.ajustesDe({ dias: [], desde: 20, hasta: 9 }), a); assert.deepEqual(T.ajustesDe({ desde: 10, dias: [6], hasta: 14 }), { desde: 10, hasta: 14, dias: [6] });
});
