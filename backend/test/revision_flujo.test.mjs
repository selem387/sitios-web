// Flujo de revisión claro (15-dic-2026, Sebastián: Telegram confuso con 9 ligas, números que cambian y botones ambiguos).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/prospectos/revision_flujo.js';
import * as T from '../src/prospectos/telegram_revision.js';
import { vistaEquipo } from '../src/prospectos/rutas.js';
import { crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';

const ops = ['Producto protagonista', 'Tu menú al frente', 'Tu logo al centro', 'Dos tonos', 'Minimalista tipo carta', 'Estrellas', 'Bistró', 'Cantina', 'Antojo'].map((nombre) => ({ nombre }));
const impala = { id: 42, nombre: 'Cafetería Impala', folio: 'nprsx9', giro: 'cafetería', ocultas: [1, 2, 3, 4, 5], opciones: ops, revision_estado: 'en_revision' };

test('la lista usa el número fijo de cada propuesta, aparta las ocultas y da una sola liga', () => {
  const t = F.textoResumen(impala, { dom: 'timewins.site' });
  assert.ok(t.includes('Ábrelas aquí (chat a la izquierda, lista de propuestas arriba y la vista a la derecha): https://websites.timewins.ai/editor/nprsx9/6'));
  assert.ok(t.includes('6. Estrellas\n7. Bistró\n8. Cantina\n9. Antojo'));
  assert.ok(t.includes('Ocultas (el negocio no las ve): 1 a 5.'));
  assert.equal((t.match(/https:\/\//g) || []).length, 1);
  assert.ok(!/\n1\. /.test(t), 'no se renumera como 1, 2, 3');
});

test('con puntajes dice el orden en que las verá el negocio, sin las ocultas', () => {
  const t = F.textoResumen({ ...impala, ocultas: [1, 2, 3, 4, 5, 7], puntajes: { 6: 8, 9: 9, 2: 10 } }, { dom: 'timewins.site' });
  assert.ok(t.includes('6. Estrellas · 8/10'));
  assert.ok(t.includes('Ocultas (el negocio no las ve): 1, 2, 3, 4, 5 y 7.'));
  assert.ok(t.includes('El negocio las verá en este orden: 9, 6, 8.'));
});

test('panel: una fila por propuesta visible con su número y abajo los botones del negocio', () => {
  const kb = T.teclado(42, F.filasPanel(impala)).inline_keyboard;
  assert.deepEqual(kb[0].map((b) => b.text), ['Cambiar la 6', 'Calificar la 6', 'Descartar la 6']);
  assert.deepEqual(kb[3].map((b) => b.text), ['Cambiar la 9', 'Calificar la 9', 'Descartar la 9']);
  assert.deepEqual(kb[0].map((b) => b.callback_data), ['rp:42:c:6', 'rp:42:k:6', 'rp:42:d:6']);
  assert.deepEqual(kb.slice(4).map((f) => f.map((b) => b.text)), [['Volver a mostrar una oculta'], ['Generar WhatsApp del negocio'], ['Revisar otro prospecto']]);
  assert.ok(kb.flat().every((b) => Buffer.byteLength(b.callback_data) <= 64));
  assert.ok(!kb.flat().some((b) => /^Descartar propuestas$|^Calificar propuestas$/.test(b.text)));
});

test('los botones que escribe la IA no pueden ser ambiguos', () => {
  assert.deepEqual(F.botonesClaros(['Descartar propuestas', 'Calificar propuestas', 'Generar WhatsApp', 'Descartar la 7', 'Revisar otro prospecto']),
    ['Generar WhatsApp del negocio', 'Descartar la 7', 'Revisar otro prospecto']);
});

test('la página del equipo muestra los números fijos, puntajes y las ocultas aparte', () => {
  const h = vistaEquipo({ ...impala, token: 't', puntajes: { 6: 8 } }, 'https://timewins.site');
  assert.ok(h.includes('Propuesta 6 · Estrellas'));
  assert.ok(h.includes('Calificación 8/10'));
  assert.ok(h.includes('Ocultas: el negocio no las ve (5)'));
  assert.ok(h.includes('href="https://timewins.site/p/nprsx9/6?eq=1"'));
  assert.ok(h.includes('href="https://timewins.site/p/nprsx9/1?vista=1"'));
  assert.ok(h.includes('noindex'));
});

test('la asistente no oculta otra si le piden una que ya estaba oculta, y la lista sale con números fijos', async () => {
  const ctx = { negocioId: 42, leer: async () => impala, e: { id: 1 } };
  const ejecutar = crearEjecutorOperadora(ctx);
  const r = await ejecutar('ocultar_propuestas', { numeros: [2] });
  assert.equal(r.ok, false);
  assert.deepEqual(r.ya_ocultas, [2]);
  assert.deepEqual(r.visibles.map((o) => o.numero), [6, 7, 8, 9]);
  const v = await ejecutar('ver_propuestas', {});
  assert.equal(v.liga_unica, 'https://websites.timewins.ai/editor/nprsx9/6');
  assert.equal(ctx.mostrarLista, true);
  assert.ok(v.propuestas.every((o) => !('liga' in o)));
});
