// Alta de Blanca como operadora (22-dic-2026): se agrega una sola vez, como operadora normal, sin tocar a las demás
// y sin mandarle nada (solo se llama a la API interna de cuentas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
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

test('Giancarlo: su correo llega del archivo privado, se da de alta una vez como operadora normal y es su cuenta en los negocios libres', async (t) => {
  const { cuentasPrivadas } = await import('../src/cuentas/equipo_privado.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'equipo-')), ruta = path.join(dir, 'equipo.json'), antes = process.env.EQUIPO_PRIVADO;
  t.after(async () => { if (antes === undefined) delete process.env.EQUIPO_PRIVADO; else process.env.EQUIPO_PRIVADO = antes; await fs.rm(dir, { recursive: true }); });
  process.env.EQUIPO_PRIVADO = ruta;
  assert.deepEqual(await cuentasPrivadas(), {}, 'sin archivo no hay ninguno');
  await fs.writeFile(ruta, 'no es json'); assert.deepEqual(await cuentasPrivadas(), {});
  await fs.writeFile(ruta, JSON.stringify({ giancarlo: { cuenta: ' Persona@Ejemplo.mx ' }, otro: { cuenta: 'sin arroba' } })); assert.deepEqual(await cuentasPrivadas(), { giancarlo: 'persona@ejemplo.mx' });
  const f = cuentasFalsa([{ email: 'blanca.banderasrogel95@gmail.com', general: false, ultimo_acceso: null }]);
  assert.deepEqual((await asegurarOperadoras({ llamar: f.llamar })).agregadas, ['persona@ejemplo.mx']);
  assert.deepEqual((await asegurarOperadoras({ llamar: f.llamar })).agregadas, []);
  const gian = (await (await import('../src/prospectos/turnos.js')).personas()).find((p) => p.clave === 'giancarlo');
  assert.equal(gian.cuenta, 'persona@ejemplo.mx');
});
