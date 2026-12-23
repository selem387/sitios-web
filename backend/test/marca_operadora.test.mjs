// Marca por operadora (23-dic-2026, Sebastián: "Blanca no pertenece a Intiviso", "deben escribirle el nombre de Time
// Winds"): todo lo que lee el negocio de Blanca dice TimeWins y https://timewins.ai; lo de Yesica sigue como Intiviso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { marcaDe } from '../src/prospectos/marca.js';
import { textoWhatsApp } from '../src/prospectos/operadora.js';
import { mensajeManual } from '../src/prospectos/arranque.js';
import { textoPasoAEquipo } from '../src/prospectos/whatsapp.js';
import { textoBienvenida } from '../src/prospectos/bienvenida.js';
import { textos } from '../src/prospectos/suscripcion_prospecto.js';
import { armarCorreoPlanB } from '../src/prospectos/sin_whatsapp.js';
import * as R from '../src/prospectos/remitente.js';
import { almacenMemoria } from './remitente.test.mjs';

const BLANCA = 'blanca.banderasrogel95@gmail.com', YESICA = 'intiviso.lab@gmail.com';
const deBlanca = { id: 1, folio: 'ab12cd', nombre: 'Tacos Prueba', operadora: YESICA, asignado_a: BLANCA, dominio_elegido: 'tacosprueba.com' };
const deYesica = { id: 2, folio: 'zz99yy', nombre: 'Café Prueba', operadora: YESICA, asignado_a: null };

test('de quién es la marca: asignado primero, luego la columna operadora; sin dato, Intiviso', () => {
  assert.equal(marcaDe(deBlanca).nombre, 'TimeWins');
  assert.equal(marcaDe({ operadora: 'Blanca.BanderasRogel95@gmail.com ' }).sitio, 'https://timewins.ai');
  assert.equal(marcaDe(deYesica).nombre, 'Intiviso');
  assert.equal(marcaDe({}).nombre, 'Intiviso');
  assert.equal(marcaDe(BLANCA).nombre, 'TimeWins');
});

test('negocio de Blanca: WhatsApp a mano, mensaje manual, paso al equipo, bienvenida y avisos de cobro dicen TimeWins', () => {
  const todos = [
    textoWhatsApp(deBlanca, 'Blanca', 'https://timewins.site/p/ab12cd/x1'),
    mensajeManual(deBlanca, { quien: 'Blanca' }),
    textoPasoAEquipo('Blanca', marcaDe(deBlanca).nombre),
    textoBienvenida(deBlanca, { mesGratis: { hasta: '2027-02-01T12:00:00Z', mensual: 600 } }),
    textoBienvenida(deBlanca, {}),
    ...Object.values(textos).map((f) => f(deBlanca, '2027-02-01T12:00:00Z')),
  ];
  for (const t of todos) { assert.doesNotMatch(t, /Intiviso|intiviso\.com/i, t); assert.match(t, /TimeWins/, t); }
  assert.match(todos[0], /\n\nTimeWins\nhttps:\/\/timewins\.ai$/);
  assert.match(todos[1], /^Hola, ¿qué tal\? Soy Blanca, de TimeWins/);
});

test('negocio de Yesica: todo sigue como Intiviso, igual que antes', () => {
  assert.match(textoWhatsApp(deYesica, 'Yesica', 'https://timewins.site/p/zz99yy/x2'), /\n\nIntiviso\nhttps:\/\/intiviso\.com$/);
  assert.match(mensajeManual(deYesica), /Soy Yesica, de Intiviso/);
  assert.equal(textoPasoAEquipo('Yesica').includes('del equipo de Intiviso'), true);
  assert.match(textoBienvenida(deYesica, {}), /confiar en Intiviso/);
  assert.match(textos.pausada(deYesica), /te escribo de Intiviso/);
});

test('correo del plan B: firma y remitente con la marca de la operadora', async () => {
  const { html } = armarCorreoPlanB(deBlanca, 'https://timewins.site/p/ab12cd', 'timewins.site', marcaDe(BLANCA));
  assert.match(html, /TimeWins<br><a href="https:\/\/timewins\.ai"/);
  assert.doesNotMatch(html, /intiviso/i);
  assert.match(armarCorreoPlanB(deYesica, 'x', 'timewins.site').html, /Intiviso<br><a href="https:\/\/intiviso\.com"/);
  const almacen = almacenMemoria();
  await almacen.guardar(BLANCA, { correo: 'blanca@timewins.ai', correo_validado: new Date(), nombre: 'Blanca' });
  await almacen.guardar(YESICA, { correo: 'yesica@intiviso.com', correo_validado: new Date(), nombre: 'Yesica' });
  const salieron = [];
  const deps = { almacen, dominio: async () => ({ listo: true, estado: 'verified' }), enviar: async (m) => { salieron.push(m); return { id: 'x' }; } };
  await R.enviarComoOperadora(BLANCA, { para: 'n@negocio.mx', asunto: 'a', html: 'h' }, deps);
  await R.enviarComoOperadora(YESICA, { para: 'n@negocio.mx', asunto: 'a', html: 'h' }, deps);
  assert.deepEqual(salieron.map((m) => m.from), ['Blanca · TimeWins <blanca@timewins.ai>', 'Yesica · Intiviso <yesica@intiviso.com>']);
});
