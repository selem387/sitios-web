// Alta de Blanca como operadora (22-dic-2026): se agrega una sola vez, como operadora normal, sin tocar a las demás
// y sin mandarle nada (solo se llama a la API interna de cuentas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { asegurarOperadoras, ALTAS_OPERADORAS } from '../src/cuentas/operadores.js';

function cuentasFalsa(inicial) {
  const ops = inicial.map((o) => ({ ...o }));
  const llamadas = [];
  const llamar = async (ruta, { method = 'POST', body } = {}) => {
    llamadas.push([method, ruta, body]);
    assert.equal(ruta, '/interno/operadores');
    if (method === 'GET') return ops.map((o) => ({ ...o }));
    assert.equal(method, 'POST');
    assert.deepEqual(Object.keys(body), ['email']);
    if (!ops.some((o) => o.email === body.email)) ops.push({ email: body.email, general: false, ultimo_acceso: null });
    return { ok: true };
  };
  return { ops, llamadas, llamar };
}

test('Blanca queda como operadora normal con su Gmail, una sola vez, y las demás no cambian', async () => {
  assert.deepEqual(ALTAS_OPERADORAS, ['blanca.banderasrogel95@gmail.com']);
  const f = cuentasFalsa([
    { email: 'selem387@gmail.com', general: true, ultimo_acceso: '2026-12-22' },
    { email: 'intiviso.lab@gmail.com', general: false, ultimo_acceso: '2026-12-22' },
  ]);
  const r = await asegurarOperadoras({ llamar: f.llamar });
  assert.deepEqual(r.agregadas, ['blanca.banderasrogel95@gmail.com']);
  assert.deepEqual(r.operadoras.find((o) => o.email === 'blanca.banderasrogel95@gmail.com'), { email: 'blanca.banderasrogel95@gmail.com', general: false, entro: false });
  assert.equal(r.operadoras.find((o) => o.email === 'selem387@gmail.com').general, true);
  assert.equal(r.operadoras.length, 3);
  // Segunda vez (otro arranque): no vuelve a agregarla.
  const antes = f.llamadas.filter(([m]) => m === 'POST').length;
  const r2 = await asegurarOperadoras({ llamar: f.llamar });
  assert.deepEqual(r2.agregadas, []);
  assert.equal(f.llamadas.filter(([m]) => m === 'POST').length, antes);
});

test('si cuentas no responde, el error sale (no se da por hecha el alta)', async () => {
  await assert.rejects(asegurarOperadoras({ llamar: async () => { throw new Error('cuentas 503'); } }), /cuentas 503/);
});
