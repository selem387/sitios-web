// "Contésteme el hola" (hola.js): qué cuenta como saludo, qué como respuesta de una persona, y qué dice el mensaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const H = await import('../src/prospectos/hola.js');
const { entrante } = await import('../src/prospectos/whatsapp.js');

test('el hola de la operadora: solo un saludo cuenta', () => {
  for (const t of ['Hola', 'hola', '¡Hola! 👋', 'Holaa', 'Hola, buenas tardes', 'Buenos días', 'Hola, ¿qué tal?', 'Hola, soy Yesica de Intiviso', 'Hola, equipo de Café Luna', 'Hola Café Luna, buen día']) assert.equal(H.esHola(t, 'Café Luna'), true, t);
  for (const t of ['', '👋', 'Hola, ya quedó su lona', 'Hola, ¿me confirma su pedido?', 'Hola https://timewins.site/p/abc123', 'Gracias', 'Le marco en un momento', 'Hola, equipo de Tacos Pepe', `Hola ${'a '.repeat(80)}`]) assert.equal(H.esHola(t, 'Café Luna'), false, t);
});

test('la respuesta automática del WhatsApp del negocio no es una respuesta; lo que escribe una persona sí', () => {
  for (const t of ['¡Hola! Gracias por comunicarte con Café Luna. ¿Cómo podemos ayudarte?', 'Gracias por escribirnos, en breve te atendemos', 'Bienvenido a Tacos Pepe', 'Hola, este es nuestro menú: https://menu.mx/pepe', 'En un momento te atendemos', 'x'.repeat(161)]) assert.equal(H.esAutomatico(t), true, t);
  for (const t of ['Hola', 'hola buenas tardes', 'Sí, dígame', 'Ok', '👍', '(mandó una nota de voz)', 'Hola, ¿en qué le ayudo?', 'Sí, mándemelas por favor, gracias']) assert.equal(H.esAutomatico(t), false, t);
});

test('si dice que no o que es número equivocado, se nota; un sí no se confunde', () => {
  for (const t of ['No me interesa', 'no, gracias', 'No nos interesa por ahora', 'Número equivocado', 'Está equivocado', 'No me escriban por favor', 'Dejen de mandar mensajes', 'no quiero nada']) assert.equal(H.noQuiere(t), true, t);
  for (const t of ['Hola', 'Sí me interesa', 'No, gracias a ustedes', 'Mándemelas', 'No las he visto', 'Claro que no hay problema']) assert.equal(H.noQuiere(t), false, t);
});

test('el mensaje: gracias, sus publicaciones y su liga, sin precios ni venta', () => {
  const t = H.textoHola({ nombre: 'Café Luna' }, { listas: 30, calendario: 'abcdefghijklmnopqrstuv' });
  assert.match(t, /^¡Gracias por contestar! Estas son las 30 publicaciones gratuitas que hicimos para \*Café Luna\*, con su propio contenido:\nhttps?:\/\/\S+\/calendario\/abcdefghijklmnopqrstuv\n/);
  assert.match(t, /Equipo de Intiviso$/); assert.doesNotMatch(t, /\$|peso|plan|promoci/i);
});

test('si esta parte falla, el WhatsApp de siempre sigue trabajando', async () => {
  const falla = async () => { throw new Error('caída'); };
  const db = { buscar: async () => null };
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: 'a', from: '+529991234567', type: 'text', text: { body: 'hola' } } };
  assert.deepEqual(await entrante(ev, { db, hola: { alContestar: falla, alSaludar: falla }, avisar: async () => {}, atender: async () => ({}) }), { atiende: false });
});
