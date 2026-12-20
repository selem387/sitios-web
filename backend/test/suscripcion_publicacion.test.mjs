// Suscripción mensual al publicador (15-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cuerpoSesion, textoPlanes, ligaPlan, esReferenciaSuscripcion } from '../src/referidos/suscripcion.js';

test('sesión de suscripción: precio mensual en MXN, referencia sus_ y metadata del plan', () => {
  const s = cuerpoSesion({ entrevistaId: 'e1', plan: 'tres_semana', nombre: 'Café' });
  assert.equal(s.mode, 'subscription');
  assert.equal(s.client_reference_id, 'sus_e1');
  assert.equal(s.line_items[0].price_data.unit_amount, 26000); // 3 por semana: 13 × 2 redes × $10
  assert.equal(s.line_items[0].price_data.currency, 'mxn');
  assert.deepEqual(s.line_items[0].price_data.recurring, { interval: 'month' });
  assert.equal(s.subscription_data.metadata.tipo, 'publicacion');
  assert.equal(s.subscription_data.trial_end, undefined);
  assert.ok(esReferenciaSuscripcion(s.client_reference_id));
});

test('con días gratis restantes no se cobra hasta que se acaban; con menos de 2 días se cobra ya', () => {
  const ahora = Date.parse('2026-12-15T12:00:00Z');
  const s = cuerpoSesion({ entrevistaId: 'e1', plan: 'diario', nombre: 'X', vigenteHasta: '2027-01-10T00:00:00Z', ahora });
  assert.equal(s.subscription_data.trial_end, Date.parse('2027-01-10T00:00:00Z') / 1000);
  assert.equal(cuerpoSesion({ entrevistaId: 'e1', plan: 'diario', nombre: 'X', vigenteHasta: '2026-12-16T00:00:00Z', ahora }).subscription_data.trial_end, undefined);
});

test('el texto lleva las tres ligas con sus precios', () => {
  const t = textoPlanes('abc123');
  for (const p of ['diario', 'tres_semana', 'dos_semana']) assert.ok(t.includes(ligaPlan('abc123', p)));
  assert.match(t, /\$600/); assert.match(t, /\$260/); assert.match(t, /\$180/); assert.doesNotMatch(t, /\$890|\$650|\$590/);
});
