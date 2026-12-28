// "Escribe ver" (escribe_ver.js): qué cuenta como la palabra, qué no, y qué recibe el negocio.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/prospectos/escribe_ver.js');
const { entrante } = await import('../src/prospectos/whatsapp.js');

test('la palabra, sola o con cortesía', () => {
  for (const t of ['ver', 'Ver', 'VER', 'ver.', '¡Ver!', '"ver"', 'Ver 👀', ' ver ', 'veer', 'Ber', 'Hola, ver', 'Hola buenas tardes, ver por favor', 'Sí, ver', 'ok ver', 'Ver, gracias', 'Ver por favor, muchas gracias', 'Quiero ver', 'quisiera verlas', 'Ver páginas', 'ver mis publicaciones',
    'Ver las portadas', 'quiero ver mis páginas y publicaciones', 'Hola, Café Luna, ver', 'Ver Café Luna']) assert.equal(E.pideVer(t, 'Café Luna'), true, t);
});
test('la palabra dentro de otra cosa no manda nada', () => {
  for (const t of ['', '👍', 'a ver', 'A ver...', 'vamos a ver', 'a ver si me interesa', 'ver si me interesa', 'Ver si', 'no quiero ver', 'no ver', 'deja ver', 'Déjame ver', 'quiero ver el precio', 'ver precios', 'ya lo voy a ver', 'tengo que ver con mi socio', 'nos vamos a volver a ver', 'haber', 'verano',
    'verde', 'veremos', 'volver', 'quiero', 'Hola', 'nada que ver', '¿Qué tiene que ver?', 'https://ver.mx', `ver ${'x '.repeat(60)}`]) assert.equal(E.pideVer(t, 'Café Luna'), false, t);
});
test('un hola o la palabra en otra frase: se le avisa a quien está en la llamada', () => {
  for (const t of ['Hola', 'hola buenas tardes', 'Hola, Café Luna', 'a ver', 'Quiero', 'quiero saber el precio', 'deja ver']) assert.equal(E.casi(t, 'Café Luna'), true, t);
  for (const t of ['ver', '', '👍', 'Le mando su pedido', '¿Dónde están ubicados?', 'verano']) assert.equal(E.casi(t, 'Café Luna'), false, t);
});
test('el mensaje: sus páginas en tarjetas con botón, sin precios, sin nombre de persona y dentro de los límites de WhatsApp', () => {
  const t = E.textoVer({ nombre: 'Café Luna' }, 6);
  assert.match(t, /^¡Gracias, equipo de \*Café Luna\*! Estas son las 6 páginas web que les hicimos/); assert.match(t, /30 publicaciones gratuitas/); assert.match(t, /Equipo de Intiviso$/); assert.doesNotMatch(t, /\$|peso|Soy |BAJA/);
  const c = E.cuerpoVer('529991234567', t, [1, 2, 3, 4].map((numero) => ({ numero, liga: `https://x.mx/p/abcd/${numero}`, imagen: `https://r.mx/${numero}.png` })));
  assert.equal(c.type, 'interactive'); assert.equal(c.to, '+529991234567'); assert.equal(c.interactive.type, 'carousel'); assert.equal(c.interactive.body.text, t); assert.ok(t.length < 1024);
  const k = c.interactive.action.cards; assert.deepEqual(k.map((x) => x.card_index), [0, 1, 2, 3]);
  assert.deepEqual(k[1], { card_index: 1, type: 'cta_url', header: { type: 'image', image: { link: 'https://r.mx/2.png' } }, body: { text: 'Opción 2 de página web' }, action: { name: 'cta_url', parameters: { display_text: 'Ver esta página', url: 'https://x.mx/p/abcd/2' } } });
  assert.ok(k.every((x) => x.action.parameters.display_text.length <= 20 && x.body.text.length <= 160));
  assert.equal(E.numeroParaDecir(), '55 3575 3914');
});
test('la prueba es solo del celular de Sebastián con su negocio de prueba', () => {
  const S = '5527069296', p = { prueba: true, asignado_a: E.CUENTA_PRUEBA }, v = { ver_carrusel: false, ver_prueba: true };
  assert.equal(E.prendido(v, p, S), true); assert.equal(E.prendido(v, p, '9991112222'), false); assert.equal(E.prendido(v, { ...p, asignado_a: 'otra@x.mx' }, S), false); assert.equal(E.prendido(v, { prueba: false }, S), false);
  assert.equal(E.prendido({ ver_carrusel: true, ver_prueba: false }, p, S), false); assert.equal(E.prendido({ ver_carrusel: true }, {}, '9991112222'), true);
});
test('si esta parte falla, el WhatsApp de siempre sigue trabajando', async () => {
  const falla = async () => { throw new Error('caída'); };
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: 'a', from: '+529991234567', type: 'text', text: { body: 'ver' } } };
  assert.deepEqual(await entrante(ev, { db: { buscar: async () => null }, ver: { alEscribir: falla, desconocido: falla }, avisar: async () => {}, atender: async () => ({}) }), { atiende: false });
});
