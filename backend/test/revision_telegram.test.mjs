import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/prospectos/telegram_revision.js';
import { NOMBRES } from '../src/prospectos/automaticos.js';

const n = { id: 7, folio: 'wykczb', nombre: 'Café La Habana', giro: 'cafetería', resenas: 1234, rating: 4.6, opciones: [{ nombre: 'Estrellas' }, { nombre: 'Brisa' }] };

test('el mensaje de revisión trae negocio, liga a cada propuesta, cómo pedir cambios y la sesión', () => {
  const t = T.textoRevisionTg(n, { liga: 'https://websites.timewins.ai/chat?c=web-prospecto-wykczb', dom: 'timewins.site', rev: { veredicto: 'dudosa' } });
  assert.match(t, /^Nuevo prospecto para revisar: Café La Habana\ncafetería · 1,234 reseñas · 4.6 ★/);
  assert.ok(t.includes('1. Estrellas: https://timewins.site/p/wykczb/1'));
  assert.ok(t.includes('2. Brisa: https://timewins.site/p/wykczb/2'));
  assert.ok(t.includes('contesta (Responder) este mensaje'));
  assert.ok(t.includes('dudosa'));
  assert.ok(t.endsWith('https://websites.timewins.ai/chat?c=web-prospecto-wykczb'));
});

test('los datos de los botones caben en 64 bytes aunque lleven acentos', () => {
  const d = T.datoBoton(123456, 'Revisar otro prospecto ñññññññññññññññññññññ');
  assert.ok(Buffer.byteLength(d) <= 64);
  assert.match(d, /^rt:123456:Revisar otro/);
});

test('apagado por defecto: no manda nada a Telegram', async () => {
  assert.ok(NOMBRES.includes('revision_telegram'));
  assert.equal(await T.revisionTgEncendida(), false);
  assert.deepEqual(await T.enviarRevisionTg(n, { liga: null }), { enviados: 0, motivo: 'apagado' });
});

test('el reenvío con el flujo nuevo explica el puntaje y los 3 diseños, y solo va a Jessica', () => {
  const t = T.textoRevisionTg(n, { liga: null, dom: 'timewins.site', nota: T.REENVIO_FLUJO.nota });
  assert.match(t, /^Te lo mando otra vez/);
  assert.ok(t.includes('"1: 8, 2: 5, 3: 9"'));
  assert.ok(t.includes('verá primero las 3 mejor calificadas'));
  assert.ok(t.includes('"Ver 3 diseños más"'));
  assert.equal(T.REENVIO_FLUJO.folio, 'wykczb');
});
