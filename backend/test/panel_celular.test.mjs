// Entrada al panel con celular y código (10-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalCel } from '../src/panel/celular.js';
import { crearCanal } from '../src/telegram/canal.js';
import { enlacePanel } from '../src/panel/sitios.js';

test('celulares a 10 dígitos', () => {
  assert.equal(normalCel('+52 1 999 123 4567'), '9991234567');
  assert.equal(normalCel('529991234567'), '9991234567');
  assert.equal(normalCel('999-123-4567'), '9991234567');
  assert.equal(normalCel('12345'), '');
});

test('la liga del panel ya no lleva llave', () => {
  assert.equal(enlacePanel({ slug: 'la-trankera', llave: 'X'.repeat(30) }).endsWith('/s/la-trankera/admin'), true);
  assert.equal(enlacePanel({ dominio: 'latrankera.mx', llave: 'X'.repeat(30) }), 'https://latrankera.mx/admin');
});

test('el bot manda "/start panel_…" y el número compartido a la entrada del panel, no a Ari', async () => {
  const vistos = [], procesados = [];
  const canal = crearCanal({
    interceptar: async (m) => { vistos.push(m.text || 'contacto'); return Boolean(m.text) || m.contact.phone_number === '5299'; },
    enviar: async () => ({}), guardar: async () => ({}), procesar: async (b) => { procesados.push(b.texto); return { respuestas: [] }; },
    enSerie: (_k, fn) => fn(), esperaTextoMs: 1, esperaArchivosMs: 1, cadaEscribiendoMs: 100000,
  });
  const msg = (extra) => ({ message: { chat: { id: 7, type: 'private' }, from: { id: 7 }, ...extra } });
  assert.equal(await canal.recibir({ update_id: 1, ...msg({ text: '/start panel_abcdefghij' }) }), null);
  assert.equal(await canal.recibir({ update_id: 2, ...msg({ contact: { phone_number: '5299', user_id: 7 } }) }), null);
  await canal.recibir({ update_id: 3, ...msg({ contact: { phone_number: '5288', user_id: 7, first_name: 'Ana' } }) });
  await canal.recibir({ update_id: 4, ...msg({ text: 'hola' }) });
  assert.deepEqual(vistos, ['/start panel_abcdefghij', 'contacto', 'contacto']);
  assert.equal(procesados.length >= 1, true);
});
