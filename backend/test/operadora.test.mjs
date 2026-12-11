// Revisión de prospectos por la operadora (11-dic-2026): lo que se decide en código, sin base, sin red y sin modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { textoWhatsApp, celularDe, mensajeRevision, correoRevision, nombreOperadora, ligaPropuestas } from '../src/prospectos/operadora.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';
import { letraDe, visibles, ocultas, numeroWa } from '../src/prospectos/rutas.js';

const n = { folio: 'ab12cd', nombre: 'La Trankera', celular: '999 123 4567', telefono: null, resenas: 812, rating: 4.6, giro: 'restaurante', tipo: 'Restaurante',
  opciones: [{ letra: 'A', nombre: 'Uno' }, { letra: 'P', nombre: 'Dos' }, { letra: 'AG', nombre: 'Estrellas' }], redes: { instagram: { usuario: 'latrankera', seguidores: 1200 } } };

test('el WhatsApp sigue la plantilla aprobada con nombre de la operadora y una sola liga', () => {
  const t = textoWhatsApp(n, 'Yesica');
  assert.match(t, /^Hola, equipo de \*La Trankera\* 👋\nSoy Yesica, de Intiviso\./);
  assert.ok(t.includes(ligaPropuestas(n)));
  assert.equal((t.match(/https?:\/\//g) || []).length, 1);
  assert.match(t, /¿Qué les parecen\? ¿Hay alguna que les guste\?$/);
});

test('celular a 52 + 10 dígitos y nombre de la operadora por correo', () => {
  assert.equal(celularDe(n), '529991234567');
  assert.equal(celularDe({ celular: '+52 1 55 3575 3914' }), '525535753914');
  assert.equal(celularDe({ telefono: '12345' }), null);
  assert.equal(nombreOperadora('INTIVISO.LAB@gmail.com'), 'Yesica');
});

test('opciones: letra real de cada una y ocultas fuera de lo que ve el prospecto', () => {
  assert.equal(letraDe(n, 3), 'AG');
  const m = { ...n, ocultas: [2] };
  assert.deepEqual(visibles(m).map((o) => o.i), [1, 3]);
  assert.ok(ocultas(m).has(2));
});

test('primer mensaje y correo de revisión llevan las propuestas, los datos y la liga a la sesión', () => {
  const msg = mensajeRevision(n, n.opciones, 'timewins.site');
  assert.ok(msg.includes('https://timewins.site/p/ab12cd/3'));
  assert.match(msg, /generar WhatsApp/);
  const { asunto, html } = correoRevision(n, { operadora: 'Yesica', liga: 'https://websites.timewins.ai/chat?c=web-prospecto-ab12cd' });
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
