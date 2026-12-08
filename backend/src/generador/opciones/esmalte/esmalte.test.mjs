import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { iniciales, dosRenglones, telefono } from './esmalte.js';
import { marca, bloque } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Taza Canela' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Tlali Cerámica', arquetipo: 'tienda', giro_texto: 'Taller de cerámica', ciudad: 'Guadalajara' },
  contacto: { whatsapp: '5213312345678', email: 'hola@tlali.mx', horarios: 'Lunes a viernes de 10 a 18 h', direccion: 'Calle Morelos 210, Guadalajara', redes: { instagram: 'tlaliceramica' } },
  confianza: { historia_corta: 'Dos pares de manos', testimonios: [{ nombre: 'Café Nopal', texto: 'Las tazas aguantan el día entero.' }] },
  oferta: { diferenciador: 'Todo se tornea a mano.', items: [{ nombre: 'Taza Canela', descripcion_corta: 'Gres con esmalte canela', precio: '$380' }, { nombre: 'Plato Ceniza' }], proceso_pasos: ['Escríbenos\nQué piezas.', 'Aparta\nAnticipo.', 'Recibe\nEnvío.'] },
  faq: [{ pregunta: '¿Hacen envíos?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(72).fill({ titular: 'Vajilla hecha a mano para la mesa de todos los días.', subtitulo: 'Taller de cerámica.', cta: 'Pide la tuya' }), sobre: 'Somos dos ceramistas.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CB' });

test('la CB sale sola cuando se pide, con su letra y su nombre; iniciales, renglones, teléfono y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['CB', 'esmalte', 'Esmalte']]);
  assert.equal(iniciales('Era Ceramics'), 'EC');
  assert.equal(iniciales('Casa de la Loza'), 'CL');
  assert.deepEqual(dosRenglones('era ceramics'), ['era', 'ceramics']);
  assert.equal(telefono('5213312345678'), '+52 33 1234 5678');
  assert.equal(marca('#999999'), '#B5620F');
  assert.equal(bloque('#7E3412'), '#7E3412');
  assert.notEqual(bloque('#F0A060'), '#F0A060');
});

test('la CB tiene la forma de su modelo: monograma fijo, dos fotos con el nombre enorme, menú chiquito con punto, el párrafo grande, la lista en itálica con fichas, el bloque ladeado y el cierre de color', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-esmalte">/);
  assert.match(p.html, /<header class="barra sm-barra"><a class="sm-mono" href="#inicio"[^>]*><span class="sm-ini" aria-hidden="true"><span>T<\/span><span>C<\/span><\/span><\/a><\/header>/);
  assert.match(p.html, /<section class="sm-hero" id="inicio"><div class="sm-fotos f2">[\s\S]*?<p class="sm-marca" aria-hidden="true" style="--n:8"><span>tlali<\/span><span>cerámica<\/span><\/p><\/div><nav class="sm-nav arriba"[\s\S]*?<a href="#sobre" class="on">/);
  assert.match(p.html, /<div class="sm-intro"><h1><b>Tlali Cerámica<\/b> — Vajilla hecha a mano para la mesa de todos los días\.<\/h1>/);
  assert.match(p.html, /<ul class="sm-lista"><li><a class="sm-item"[^>]*>Taza Canela<\/a><span class="sm-ficha"><img[^>]*2\.jpg[\s\S]*?<span class="sm-diag" aria-hidden="true">\u00A0\/ <\/span><\/li>/);
  assert.match(p.html, /<section class="sm-tr" id="trabajo">[\s\S]*?<figure class="sm-ladeada">/);
  assert.match(p.html, /<section class="sm-contacto" id="contacto">[\s\S]*?<p class="sm-cuenta">@tlaliceramica<\/p>/);
  assert.match(p.html, /<footer class="sm-pie"><nav class="sm-nav abajo"/);
  assert.match(p.html, /family=Cormorant\+Garamond[\s\S]*?Jost/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la CB lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
