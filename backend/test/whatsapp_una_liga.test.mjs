// El WhatsApp al negocio lleva UNA sola liga: su editor, abierto en la primera propuesta que ve (Sebastián, 17-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatsappNegocio, crearEjecutorOperadora, BOTON_ENVIAR_WA, SISTEMA_OPERADORA } from '../src/prospectos/agente_operadora.js';
import { textoWhatsApp, ligaWhatsApp } from '../src/prospectos/operadora.js';

const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: `A${i}`, nombre: `P${i + 1}` }));
const ligas = (t) => (t.match(/https?:\/\/\S+/g) || []).filter((x) => !x.includes('intiviso.com'));

test('una sola liga, la del editor, abierta en la primera que ve el negocio', () => {
  const n = { folio: 'wykczb', nombre: 'Café La Habana', opciones: ops(4), puntajes: { 3: 9 }, ocultas: [1] };
  const w = whatsappNegocio(n, 'Jessica');
  assert.match(w.liga, /\/p\/wykczb\/3\/editar$/);
  assert.deepEqual(ligas(w.texto), [w.liga]);
});

test('sin puntajes ni ocultas, el editor abre en la propuesta 1; las ocultas no cuentan', () => {
  assert.match(ligaWhatsApp({ folio: 'ab12cd', opciones: ops(2) }), /\/p\/ab12cd\/1\/editar$/);
  assert.match(ligaWhatsApp({ folio: 'ab12cd', opciones: ops(3), ocultas: [1, 2] }), /\/p\/ab12cd\/3\/editar$/);
});

test('textoWhatsApp sin liga usa la del editor (tandas, aprobación automática y plan B), nunca la de vistas previas', () => {
  const t = textoWhatsApp({ folio: 'ab12cd', nombre: 'X', opciones: ops(2) }, 'Jessica');
  assert.deepEqual(ligas(t), [ligaWhatsApp({ folio: 'ab12cd', opciones: ops(2) })]);
  assert.doesNotMatch(t, /\/p\/ab12cd\s/);
});

test('generar_whatsapp muestra un solo mensaje con la liga del editor y un botón de enviar, sin elegir liga', async () => {
  let guardado = null;
  const n = { id: 7, folio: 'ab12cd', nombre: 'Tacos X', celular: '9991234567', opciones: ops(3), ocultas: [1], revision_estado: 'en_revision' };
  const ctx = { negocioId: 7, leer: async () => n, actualizar: async (_, v) => { guardado = v; } };
  const r = await crearEjecutorOperadora(ctx)('generar_whatsapp', {});
  assert.equal(r.ok, true);
  assert.deepEqual(ligas(ctx.final), ['https://' + ligas(ctx.final)[0].split('://')[1]]);
  assert.match(ligas(ctx.final)[0], /\/p\/ab12cd\/2\/editar$/);
  assert.doesNotMatch(ctx.final, /vistas previas|Elige con qué liga/);
  assert.deepEqual(ctx.botonesFijos.slice(0, 1), [BOTON_ENVIAR_WA]);
  assert.ok(!ctx.botonesFijos.some((b) => /vistas previas|con editor/.test(b)));
  assert.equal(guardado.wa_texto.includes('/p/ab12cd/2/editar'), true);
});

test('la asistente ya no ofrece elegir entre vistas previas y editor', () => {
  assert.ok(SISTEMA_OPERADORA.includes(BOTON_ENVIAR_WA));
  assert.doesNotMatch(SISTEMA_OPERADORA, /"Generar WhatsApp del negocio", "Enviar con vistas previas"/);
  assert.doesNotMatch(SISTEMA_OPERADORA, /liga: "previas" o "editor"/);
});

test('enviar_whatsapp ya no pide elegir liga', async () => {
  const n = { id: 7, folio: 'ab12cd', nombre: 'X', opciones: ops(2), wa_texto: null };
  const ctx = { negocioId: 7, leer: async () => n };
  const r = await crearEjecutorOperadora(ctx)('enviar_whatsapp', {});
  assert.equal(r.ok, false);
  assert.match(r.motivo, /generar el WhatsApp/);
  assert.equal(ctx.botonesFijos ?? null, null);
});
