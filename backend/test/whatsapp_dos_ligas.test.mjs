// WhatsApp de la sesión de revisión con dos ligas: vistas previas o editor del negocio (Sebastián, 14-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textosWhatsApp, crearEjecutorOperadora } from '../src/prospectos/agente_operadora.js';

const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: `A${i}`, nombre: `P${i + 1}` }));

test('las dos versiones usan la misma plantilla y solo cambia la liga', () => {
  const n = { folio: 'wykczb', nombre: 'Café La Habana', opciones: ops(4), puntajes: { 3: 9 }, ocultas: [1] };
  const t = textosWhatsApp(n, 'Jessica');
  assert.match(t.ligas.previas, /\/p\/wykczb$/);
  assert.match(t.ligas.editor, /\/p\/wykczb\/3\/editar$/);
  assert.ok(t.previas.includes(t.ligas.previas) && !t.previas.includes('/editar'));
  assert.ok(t.editor.includes(t.ligas.editor));
  assert.equal(t.previas.replace(t.ligas.previas, 'X'), t.editor.replace(t.ligas.editor, 'X'));
});

test('sin puntajes ni ocultas, el editor abre en la propuesta 1', () => {
  assert.match(textosWhatsApp({ folio: 'ab12cd', nombre: 'X', opciones: ops(2) }, 'Jessica').ligas.editor, /\/p\/ab12cd\/1\/editar$/);
});

test('enviar_whatsapp pide elegir la liga si no la dicen', async () => {
  const n = { id: 7, folio: 'ab12cd', nombre: 'X', opciones: ops(2), wa_texto: 'hola' };
  const ctx = { negocioId: 7, leer: async () => n };
  const r = await crearEjecutorOperadora(ctx)('enviar_whatsapp', {});
  assert.equal(r.ok, false);
  assert.deepEqual(ctx.botonesFijos, ['Enviar con vistas previas', 'Enviar con editor']);
});
