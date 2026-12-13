// Siguiente prospecto elegido a mano (13-dic-2026): rehacer propuestas cuando sus redes llegaron después.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pideRegenerar } from '../src/prospectos/operadora.js';

test('se rehacen las propuestas si sus redes trajeron fotos después de la última vez', () => {
  const base = { token: 'tk', regenerado_en: '2026-12-13T10:00:00Z' };
  assert.equal(pideRegenerar(base), false);
  assert.equal(pideRegenerar({ ...base, regenerado_en: null }), true);
  assert.equal(pideRegenerar({ ...base, redes_estado: 'listo', redes_en: '2026-12-13T20:00:00Z', redes_datos: { fotos: 12 } }), true);
  assert.equal(pideRegenerar({ ...base, redes_estado: 'listo', redes_en: '2026-12-13T20:00:00Z', redes_datos: { fotos: 0 } }), false);
  assert.equal(pideRegenerar({ ...base, redes_estado: 'listo', redes_en: '2026-12-13T09:00:00Z', redes_datos: { fotos: 12 } }), false);
  assert.equal(pideRegenerar({ ...base, redes_estado: 'espera_apify', redes_en: '2026-12-13T20:00:00Z', redes_datos: { fotos: 12 } }), false);
});
