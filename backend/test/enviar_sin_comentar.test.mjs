// "Enviar sin comentar" (17-dic-2026, Sebastián con captura de Cafetería Impala): Jessica tocó el botón y el chat le volvió
// a pedir el comentario. Ahora los botones del comentario los atiende el sistema, no la IA: "Enviar sin comentar" deja el
// WhatsApp en la fila de salida y "Ya comenté" lo programa para mañana. Con el comentario pendiente, "Revisar otro
// prospecto" ofrece esos dos botones.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { botonCalentamientoDe, atajoCalentamiento, crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';
import { BOTON_YA_COMENTE, BOTON_SIN_COMENTAR } from '../src/prospectos/calentamiento.js';
import { BOTON_OTRO } from '../src/prospectos/revision_flujo.js';

test('reconoce los dos botones (y escritos a mano); lo demás va a la IA', () => {
  assert.equal(botonCalentamientoDe(BOTON_SIN_COMENTAR), 'sin_comentar');
  assert.equal(botonCalentamientoDe('enviar sin comentar'), 'sin_comentar');
  assert.equal(botonCalentamientoDe('Mándalo ya sin comentar'), 'sin_comentar');
  assert.equal(botonCalentamientoDe(BOTON_YA_COMENTE), 'ya_comente');
  assert.equal(botonCalentamientoDe('ya comente'), 'ya_comente');
  assert.equal(botonCalentamientoDe('Otro prospecto'), null);
  assert.equal(botonCalentamientoDe('cámbiale el color a la 1'), null);
  assert.equal(botonCalentamientoDe(''), null);
});

const impala = (estado = 'por_comentar') => ({ id: 7, folio: 'nprsx9', nombre: 'Cafetería Impala', revision_estado: 'en_revision',
  calentamiento: { estado, liga: 'https://www.instagram.com/p/x/', comentario: '¡Qué buena pinta!', envio: { tipo: 'plantilla', destino: '529991234567' } } });

test('"Enviar sin comentar" con el comentario pendiente: manda ya, sin pedir el comentario otra vez', async () => {
  const llamadas = [];
  const K = { enviarYa: async (n) => { llamadas.push(n.folio); return { ok: true }; }, yaComente: async () => assert.fail('no debe programar') };
  const r = await atajoCalentamiento('Enviar sin comentar', 7, { leer: async () => impala(), K, activo: () => true });
  assert.deepEqual(llamadas, ['nprsx9']);
  assert.match(r.texto, /Listo: el WhatsApp a Cafetería Impala va sin el comentario/);
  assert.doesNotMatch(r.texto, /Deja el comentario/);
  assert.deepEqual(r.botones, [BOTON_OTRO]);
});

test('"Enviar sin comentar" sin envío guardado: sigue a la IA (null)', async () => {
  const n = { ...impala(), calentamiento: null };
  assert.equal(await atajoCalentamiento('Enviar sin comentar', 7, { leer: async () => n, K: {} }), null);
  assert.equal(await atajoCalentamiento('Enviar sin comentar', 7, { leer: async () => impala('omitido'), K: {} }), null);
});

test('si no sale, lo dice y deja los dos botones', async () => {
  const K = { enviarYa: async () => ({ ok: false, motivo: 'a este negocio ya se le escribió por WhatsApp' }) };
  const r = await atajoCalentamiento(BOTON_SIN_COMENTAR, 7, { leer: async () => impala(), K });
  assert.match(r.texto, /No salió el WhatsApp a Cafetería Impala: a este negocio ya se le escribió/);
  assert.deepEqual(r.botones, [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR]);
});

test('"Ya comenté": lo programa y ofrece otro prospecto', async () => {
  const K = { yaComente: async () => ({ ok: true, texto: 'Listo: el WhatsApp a Cafetería Impala sale mañana a las 10:37, mencionando tu comentario.' }) };
  const r = await atajoCalentamiento(BOTON_YA_COMENTE, 7, { leer: async () => impala(), K });
  assert.match(r.texto, /sale mañana/);
  assert.deepEqual(r.botones, [BOTON_OTRO]);
});

test('"Revisar otro prospecto" con el comentario pendiente: ofrece los dos botones', async () => {
  const ctx = { negocioId: 7, leer: async () => impala(), correo: 'intiviso.lab@gmail.com' };
  const r = await crearEjecutorOperadora(ctx)('siguiente_prospecto', {});
  assert.equal(r.ok, false);
  assert.match(r.motivo, /espera el comentario/);
  assert.deepEqual(ctx.botonesFijos, [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR]);
});
