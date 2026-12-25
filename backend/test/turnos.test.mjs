// La ronda de negocios por turnos: su horario laboral, los días de descanso y cómo dice la hora. El recorrido completo está en turnos_pg.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';

const d = (s) => new Date(s);
test('Ronda: plazo en horario laboral', async () => {
  const T = await import('../src/prospectos/turnos.js'), a = T.ajustesDe();
  const s = (x, m = 120) => T.sumar(d(x), m, a).toISOString();
  assert.equal(s('2026-12-28T15:00:00Z'), '2026-12-28T17:00:00.000Z', 'lunes 9 a 11');
  assert.equal(s('2026-12-29T00:30:00Z'), '2026-12-29T16:30:00.000Z', 'lunes 6:30 pm: media hora hoy y hora y media mañana');
  assert.equal(s('2026-12-25T00:30:00Z'), '2026-12-28T16:30:00.000Z', 'el 25 es descanso y luego hay fin de semana');
  assert.equal(s('2026-12-26T18:00:00Z', 60), '2026-12-28T16:00:00.000Z', 'en sábado empieza a contar el lunes a las 9');
  assert.deepEqual(['2026-12-28T14:59:00Z', '2026-12-28T15:00:00Z', '2026-12-29T00:59:00Z', '2026-12-29T01:00:00Z', '2026-12-27T18:00:00Z', '2026-12-25T18:00:00Z', '2027-01-01T18:00:00Z'].map((x) => T.abierta(d(x), a)), [false, true, true, false, false, false, false]);
  assert.deepEqual(['2027-02-01', '2027-02-08', '2027-03-15', '2027-11-15', '2027-11-16'].map((x) => T.esFestivo(d(`${x}T18:00:00Z`))), [true, false, true, true, false]);
  assert.equal(T.cuando('2026-12-28T17:00:00.000Z', { ahora: d('2026-12-28T15:00:00Z') }), 'las 11:00 a.m.');
  assert.equal(T.cuando(d('2026-12-28T19:05:00Z'), { ahora: d('2026-12-28T17:05:00Z'), zona: 'America/Argentina/Buenos_Aires' }), 'la 1:05 p.m. de Mérida (4:05 p.m. para ti)');
  assert.equal(T.cuando(d('2026-12-29T16:30:00Z'), { ahora: d('2026-12-29T00:30:00Z') }), 'el martes 29 a las 10:30 a.m.');
  // Un ajuste mal escrito no deja la ronda sin horario.
  assert.deepEqual(T.ajustesDe({ plazo: 'x', dias: [], desde: 20, hasta: 9 }), a); assert.equal(T.ajustesDe({ plazo: 60 }).recordatorio, 60 / 2);
});
