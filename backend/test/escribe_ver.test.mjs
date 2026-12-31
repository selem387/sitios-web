// "Escribe ver" (escribe_ver.js): qué cuenta como la palabra, qué no, y qué recibe el negocio.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const E = await import('../src/prospectos/escribe_ver.js');
const { entrante } = await import('../src/prospectos/whatsapp.js');

test('la palabra, sola o con cortesía', () => {
  for (const t of ['ver', 'Ver', 'VER', 'ver.', '¡Ver!', '"ver"', 'Ver 👀', ' ver ', 'veer', 'Ber', 'Hola, ver', 'Hola buenas tardes, ver por favor', 'Sí, ver', 'ok ver', 'Ver, gracias', 'Ver por favor, muchas gracias', 'Quiero ver', 'quisiera verlas', 'Ver páginas', 'ver mis publicaciones',
    'Ver las portadas', 'quiero ver mis páginas y publicaciones', 'Hola, Café Luna, ver', 'Ver Café Luna', 'Ver ver', 'ver x favor', 'ver xfa', 'ver porfis', 'ver plis', 'ver pls', 'Ver, si es tan amable', 'Hola Yesica, ver', 'Hola señorita, ver', 'Hola, ¿cómo está? Ver', 'soy Juan de Café Luna, ver', 'Soy de Café Luna ver',
    'ver buenas tardes', 'Ver hola', 'Ver ok', 'Va, ver', 'Bueno, ver', 'gracias, ver', 'ver Yesi', 'la palabra ver', 'ver todas', 'me gustaría ver', 'sí me gustaría verlas', '𝘃𝗲𝗿', '𝗩𝗲𝗿']) assert.equal(E.pideVer(t, 'Café Luna'), true, t);
});
test('la palabra dentro de otra cosa no manda nada', () => {
  for (const t of ['', '👍', 'a ver', 'A ver...', 'vamos a ver', 'a ver si me interesa', 'ver si me interesa', 'Ver si', 'no quiero ver', 'no ver', 'deja ver', 'Déjame ver', 'quiero ver el precio', 'ver precios', 'ya lo voy a ver', 'tengo que ver con mi socio', 'nos vamos a volver a ver', 'haber', 'verano',
    'verde', 'veremos', 'volver', 'quiero', 'Hola', 'nada que ver', '¿Qué tiene que ver?', 'https://ver.mx', `ver ${'x '.repeat(60)}`, 'va a ver', 'va a haber', 'sale, a ver', 'por favor no ver', 'soy de Café Luna, a ver', 'ver mi pedido', 'para ver', 'ver ok pero cuánto cuesta', 'Vet', 'v e r', 'va ver', 'Va verlo', 'sí va ver', 'claro, sí va verlo', 'Soy el encargado de ver las páginas', 'Soy la encargada de ver las publicaciones', 'Soy quien se encarga de ver las publicaciones', 'Somos los encargados de ver las páginas web', 'Soy el responsable de ver todo', 'Soy fan de ver', 'Somos de Ver.', 'soy de Café Luna, soy el encargado de ver las páginas'])
    assert.equal(E.pideVer(t, 'Café Luna'), false, t);
  assert.equal(E.pideVer('vamos a ver', 'Vamos A'), false); assert.equal(E.pideVer('ver', 'Ver'), true);
});
test('un hola o la palabra en otra frase: se le avisa a quien está en la llamada', () => {
  for (const t of ['Hola', 'hola buenas tardes', 'Hola, Café Luna', 'a ver', 'Quiero', 'deja ver', 'Vet', 'v e r', 'ver mi pedido']) assert.equal(E.casi(t, 'Café Luna'), true, t);
  for (const t of ['ver', '', '👍', 'Le mando su pedido', '¿Dónde están ubicados?', 'verano', 'Hola, quiero cotizar unos volantes']) assert.equal(E.casi(t, 'Café Luna'), false, t);
});
test('el mensaje: sus páginas en tarjetas con botón, sin precios, sin nombre de persona y dentro de los límites de WhatsApp', () => {
  const t = E.textoVer({ nombre: 'Café Luna' }, 6);
  assert.equal(t, '¡Gracias, equipo de *Café Luna*! Estas son las 6 páginas web que les hicimos, con su propio contenido. Pueden tocar cada una para verla. Al elegir la que más les guste, ven enseguida sus 30 publicaciones gratuitas para Facebook e Instagram.\n\nDígannos qué les parecen. Si quieren cambiar algo, lo ajustamos.\n\nEquipo de Intiviso', 'el texto que aprobó Sebastián, letra por letra');
  assert.match(E.textoVer({ nombre: 'Café Luna' }, 4), /Estas son las 4 páginas web/);
  assert.match(t, /^¡Gracias, equipo de \*Café Luna\*! Estas son las 6 páginas web que les hicimos/); assert.match(t, /30 publicaciones gratuitas/); assert.match(t, /Equipo de Intiviso$/); assert.doesNotMatch(t, /\$|peso|Soy |BAJA/);
  const c = E.cuerpoVer('529991234567', t, [1, 2, 3, 4].map((numero) => ({ numero, liga: `https://x.mx/p/abcd/${numero}`, imagen: `https://r.mx/${numero}.png` })));
  assert.match(E.textoVer({ nombre: `*Tacos*\nPepe | ${'muy '.repeat(300)}` }, 4), /^¡Gracias, equipo de \*Tacos Pepe\*!/); assert.ok(E.textoVer({ nombre: 'largo '.repeat(300) }, 6).length < 1024);
  assert.ok(E.textoVer({ nombre: `a${'😀'.repeat(60)}` }, 6).isWellFormed(), 'el corte no parte un emoji'); const t0 = Date.now(); E.pideVer('hola '.repeat(13000)); E.casi('hola '.repeat(13000)); assert.ok(Date.now() - t0 < 100, 'un mensaje enorme no lo detiene');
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
test('el segundo mensaje: un botón a sus publicaciones, dentro de los límites de WhatsApp', () => {
  const c = E.cuerpoPublicaciones('529991234567', 'https://x.mx/calendario/abc');
  assert.equal(c.to, '+529991234567'); assert.equal(c.type, 'interactive'); assert.equal(c.interactive.type, 'cta_url'); assert.deepEqual(c.interactive.action, { name: 'cta_url', parameters: { display_text: 'Ver publicaciones', url: 'https://x.mx/calendario/abc' } });
  assert.ok(Buffer.byteLength(E.BOTON_PUBLICACIONES) <= 20); assert.match(c.interactive.body.text, /30 publicaciones gratuitas/); assert.doesNotMatch(c.interactive.body.text, /\$|peso|\bIA\b/);
});
test('si las portadas no se confirman, el segundo mensaje se entiende solo; si no se entregan, el respaldo lleva un botón a sus páginas', () => {
  const n = { nombre: '*Tacos* Pepe' }, solo = E.textoPublicacionesSolo(n), pag = E.textoPaginas(n, 6);
  assert.equal(solo, '¡Gracias, equipo de *Tacos Pepe*! Aquí está el calendario con sus 30 publicaciones gratuitas para Facebook e Instagram. Pueden tocar el botón para verlas. También les mandamos las páginas web que les hicimos.');
  assert.match(pag, /Pueden tocar el botón para verlas\. Al elegir la que más les guste/); assert.doesNotMatch(pag, /tocar cada una/);
  const c = E.cuerpoPaginas('529991234567', pag, 'https://x.mx/p/abcd/k1'); assert.equal(c.interactive.type, 'cta_url'); assert.equal(c.interactive.body.text, pag); assert.deepEqual(c.interactive.action.parameters, { display_text: 'Ver páginas web', url: 'https://x.mx/p/abcd/k1' });
  assert.ok(Buffer.byteLength(E.BOTON_PAGINAS) <= 20); for (const t of [solo, pag]) assert.doesNotMatch(t, /\$|peso|\bIA\b/);
});
test('si esta parte falla, el WhatsApp de siempre sigue trabajando', async () => {
  const falla = async () => { throw new Error('caída'); };
  const ev = { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: 'a', from: '+529991234567', type: 'text', text: { body: 'ver' } } };
  assert.deepEqual(await entrante(ev, { db: { buscar: async () => null }, ver: { alEscribir: falla, desconocido: falla }, avisar: async () => {}, atender: async () => ({}) }), { atiende: false });
});
