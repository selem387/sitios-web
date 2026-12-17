// Revisión de prospectos por la operadora (11-dic-2026): lo que se decide en código, sin base, sin red y sin modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { textoWhatsApp, celularDe, mensajeRevision, correoRevision, nombreOperadora, ligaPropuestas, ligaWhatsApp } from '../src/prospectos/operadora.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';
import { letraDe, visibles, ocultas, numeroWa } from '../src/prospectos/rutas.js';

const n = { folio: 'ab12cd', nombre: 'La Trankera', celular: '999 123 4567', telefono: null, resenas: 812, rating: 4.6, giro: 'restaurante', tipo: 'Restaurante',
  opciones: [{ letra: 'A', nombre: 'Uno' }, { letra: 'P', nombre: 'Dos' }, { letra: 'AG', nombre: 'Estrellas' }], redes: { instagram: { usuario: 'latrankera', seguidores: 1200 } } };

test('el WhatsApp usa el texto de Sebastián, una liga de propuestas y firma con intiviso.com', () => {
  const t = textoWhatsApp(n, 'Jessica');
  assert.match(t, /^Hola, equipo de \*La Trankera\*,\nVimos que no tienen página web, donde los pueda encontrar la IA y Google\./);
  assert.ok(t.includes(ligaWhatsApp(n)) && !t.includes(ligaPropuestas(n) + '\n'));
  assert.equal((t.match(/https?:\/\//g) || []).length, 2);
  assert.match(t, /\n\nIntiviso\nhttps:\/\/intiviso\.com$/);
});

test('celular a 52 + 10 dígitos y nombre de la operadora por correo', () => {
  assert.equal(celularDe(n), '529991234567');
  assert.equal(celularDe({ celular: '+52 1 55 3575 3914' }), '525535753914');
  assert.equal(celularDe({ telefono: '12345' }), null);
  assert.equal(nombreOperadora('INTIVISO.LAB@gmail.com'), 'Jessica');
});

test('opciones: letra real de cada una y ocultas fuera de lo que ve el prospecto', () => {
  assert.equal(letraDe(n, 3), 'AG');
  const m = { ...n, ocultas: [2] };
  assert.deepEqual(visibles(m).map((o) => o.i), [1, 3]);
  assert.ok(ocultas(m).has(2));
});

test('primer mensaje y correo de revisión llevan las propuestas, los datos y la liga a la sesión', () => {
  const msg = mensajeRevision(n, n.opciones, 'timewins.site');
  // Una sola liga, la del editor del equipo (16-dic-2026): chat a la izquierda, lista arriba y vista a la derecha.
  assert.ok(msg.includes('https://websites.timewins.ai/editor/ab12cd/1'));
  assert.equal((msg.match(/https:\/\//g) || []).length, 1);
  assert.ok(!msg.includes('https://timewins.site/p/ab12cd/3'));
  assert.match(msg, /Generar WhatsApp del negocio/);
  const { asunto, html } = correoRevision(n, { operadora: 'Jessica', liga: 'https://websites.timewins.ai/chat?c=web-prospecto-ab12cd' });
  assert.equal(asunto, 'Revisar propuestas: La Trankera');
  assert.ok(html.includes('chat?c=web-prospecto-ab12cd'));
  assert.ok(html.includes('999 123 4567') && html.includes('@latrankera') && html.includes('812'));
});

test('editarHtml aplica ediciones válidas, respalda el original y rechaza scripts', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'op-'));
  const f = path.join(dir, 'A.html');
  await fs.writeFile(f, '<html><body><h1>Hola mundo</h1><p>Texto</p></body></html>');
  const ok = await editarHtml(f, 'cambia el título', { pedir: async () => ({ data: { ediciones: [{ buscar: '<h1>Hola mundo</h1>', reemplazar: '<h1>Bienvenidos</h1>' }], resumen: 'Cambié el título.' } }) });
  assert.equal(ok.ok, true);
  assert.match(await fs.readFile(f, 'utf8'), /Bienvenidos/);
  assert.match(await fs.readFile(`${f}.orig`, 'utf8'), /Hola mundo/);
  const malo = await editarHtml(f, 'mete un script', { pedir: async () => ({ data: { ediciones: [{ buscar: '<p>Texto</p>', reemplazar: '<p onclick="x()">Texto</p>' }] } }) });
  assert.equal(malo.ok, false);
  assert.doesNotMatch(await fs.readFile(f, 'utf8'), /onclick/);
  const nada = await editarHtml(f, 'imposible', { pedir: async () => ({ data: { ediciones: [], imposible: 'Eso no está en la página.' } }) });
  assert.deepEqual(nada, { ok: false, motivo: 'Eso no está en la página.' });
});

test('lo que escribe un prospecto de la operadora llega al número de Intiviso', () => {
  assert.equal(numeroWa({ operadora: 'intiviso.lab@gmail.com' }), '525535753914');
  assert.notEqual(numeroWa({}), '525535753914');
});

// ---- Etapa 2: WhatsApp, vendedora y pago ----
const { vencimientoOferta, precioVigente, crearPago, esReferenciaProspecto, PRECIO_HOY, PRECIO_DESPUES } = await import('../src/prospectos/vendedora.js');
const { leerEntrante, cuerpoPlantilla, diez } = await import('../src/prospectos/whatsapp.js');

test('el precio de hoy vale hasta las 11 de la noche; después de las 8, hasta las 11 del día siguiente', () => {
  // 15:00 en Mérida (21:00 UTC) → 23:00 Mérida del mismo día (05:00 UTC del día siguiente)
  assert.equal(vencimientoOferta(new Date('2026-12-11T21:00:00Z')).toISOString(), '2026-12-12T05:00:00.000Z');
  // 21:30 en Mérida (03:30 UTC del 12) → 23:00 Mérida del 12 (05:00 UTC del 13)
  assert.equal(vencimientoOferta(new Date('2026-12-12T03:30:00Z')).toISOString(), '2026-12-13T05:00:00.000Z');
  const n = { oferta_hasta: '2026-12-12T05:00:00Z' };
  assert.equal(precioVigente(n, new Date('2026-12-12T04:59:00Z')), PRECIO_HOY);
  assert.equal(precioVigente(n, new Date('2026-12-12T05:01:00Z')), PRECIO_DESPUES);
});

test('la liga de pago cobra la página hoy y la suscripción con 30 días gratis, en pesos', async () => {
  let cuerpo;
  const p = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'La Trankera', dominio_elegido: 'latrankera.online', oferta_hasta: '2026-12-12T05:00:00Z' }, 'diario',
    { crear: async (c) => { cuerpo = c; return { url: 'https://checkout.stripe.com/x', id: 'cs_1' }; }, ahora: new Date('2026-12-11T21:00:00Z') });
  assert.equal(p.precio, 1290);
  assert.equal(cuerpo.mode, 'subscription');
  assert.equal(cuerpo.client_reference_id, 'pro_7');
  assert.ok(esReferenciaProspecto(cuerpo.client_reference_id));
  assert.equal(cuerpo.line_items[0].price_data.unit_amount, 129000);
  assert.equal(cuerpo.line_items[0].price_data.recurring, undefined);
  assert.deepEqual(cuerpo.line_items[1].price_data.recurring, { interval: 'month' });
  assert.equal(cuerpo.line_items[1].price_data.unit_amount, 99000);
  assert.equal(cuerpo.subscription_data.trial_period_days, 30);
  assert.ok(cuerpo.line_items.every((l) => l.price_data.currency === 'mxn'));
  const tarde = await crearPago({ id: 7, folio: 'ab12cd', nombre: 'X', oferta_hasta: '2026-12-12T05:00:00Z' }, 'tres', { crear: async () => ({}), ahora: new Date('2026-12-13T00:00:00Z') });
  assert.equal(tarde.precio, 2190);
  assert.equal(tarde.mensual, 590);
});

test('mensaje entrante de YCloud (directo o reenviado por n8n) y plantilla con sus 3 variables', () => {
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { from: '+5219991234567', to: '+525535753914', type: 'text', text: { body: '¡Me encantó la 2!' }, wamid: 'wamid.X' } };
  assert.deepEqual(leerEntrante(ev), { de: '9991234567', texto: '¡Me encantó la 2!', id: 'wamid.X', nombre: null, payload: null });
  assert.equal(leerEntrante({ body: ev }).texto, '¡Me encantó la 2!');
  assert.equal(leerEntrante([{ body: ev }]).de, '9991234567');
  assert.equal(leerEntrante({}), null);
  assert.equal(diez('+52 1 999 123 4567'), '9991234567');
  const c = cuerpoPlantilla('529991234567', { negocio: 'La Trankera', operadora: 'Jessica', liga: 'https://timewins.site/p/ab12cd' });
  assert.equal(c.to, '+529991234567');
  assert.deepEqual(c.template.components[0].parameters.map((x) => x.text), ['La Trankera', 'Jessica', 'https://timewins.site/p/ab12cd']);
});

test('correo de revisión: explica puntaje 1–10, los 3 mejores con "Ver 3 diseños más" y la nota del reenvío', async () => {
  const O = await import('../src/prospectos/operadora.js');
  const n = { folio: 'wykczb', nombre: 'Café La Habana', opciones: [{}, {}, {}, {}] };
  const { html } = O.correoRevision(n, { operadora: 'Jessica', liga: 'https://websites.timewins.ai/chat?c=x', nota: O.REENVIO_CORREO_FLUJO.nota });
  assert.ok(html.includes('del 1 al 10'));
  assert.ok(html.includes('3 mejor calificadas'));
  assert.ok(html.includes('Ver 3 diseños más'));
  assert.ok(html.includes('Te lo mando otra vez'));
  assert.ok(!O.correoRevision(n, { operadora: 'Jessica', liga: 'x' }).html.includes('Te lo mando otra vez'));
  assert.equal(O.REENVIO_CORREO_FLUJO.folio, 'wykczb');
});
