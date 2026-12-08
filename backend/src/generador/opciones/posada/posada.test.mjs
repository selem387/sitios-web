import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono } from './posada.js';
import { musgo, etiquetas } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Habitación Patio' }), foto(3, 'foto_producto', { nombre: 'Suite Terraza' }), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9), foto(10), foto(11)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Tecolote', arquetipo: 'turismo', subtipo: 'hotel', giro_texto: 'Hotel boutique', ciudad: 'Oaxaca' },
  contacto: { whatsapp: '5219515142207', email: 'reservas@casatecolote.mx', horarios: 'Recepción las 24 horas', direccion: 'Calle Murguía 312, Oaxaca', redes: { instagram: 'casatecolote' } },
  confianza: { historia_corta: 'Una estancia muy oaxaqueña', testimonios: [{ nombre: 'Simón H.', texto: 'Una joya escondida.' }, { nombre: 'Daniela M.', texto: 'Silencioso y precioso.' }] },
  oferta: { diferenciador: 'Sal a la calle y Oaxaca se abre para ti. Todo está cerca.', items: [{ nombre: 'Habitación Patio', descripcion_corta: 'Cama king', precio: '$2,200' }, { nombre: 'Suite Terraza', precio: '$3,400' }], proceso_pasos: ['Escríbenos\nFechas.', 'Confirma\nPago.', 'Llega\nMezcal.'] },
  faq: [{ pregunta: '¿Incluye desayuno?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(70).fill({ titular: 'Dos casonas. Un hotel en Oaxaca.', subtitulo: 'Hotel boutique en el centro.', cta: 'Reserva por WhatsApp' }), info: ['Hotel boutique', '4.8★ en reseñas'], sobre: 'Casa Tecolote ofrece una estancia.\n\nSal por la puerta.\n\nLas casonas son de 1860.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BZ' });

test('la BZ sale sola cuando se pide, con su letra y su nombre; teléfono y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BZ', 'posada', 'Posada']]);
  assert.equal(telefono('5219515142207'), '951 514 2207');
  assert.equal(musgo('#777777'), '#3E5748');
  assert.match(etiquetas('#1E6145'), /^#[0-9A-F]{6}$/);
});

test('la BZ tiene la forma de su modelo: barra carbón con teléfono y botón, portada con píldoras, presentación en menta con nota, habitaciones en tarjetas, mosaico carbón, banda verde y cierre con columnas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-posada">/);
  assert.match(p.html, /<header class="barra po-barra">[\s\S]*?<b>Casa Tecolote<\/b>[\s\S]*?<a class="po-tel"[^>]*><svg[\s\S]*?951 514 2207<\/a>[\s\S]*?<a class="po-boton verde chico po-barra-b"/);
  assert.match(p.html, /<section class="po-hero" id="inicio">[\s\S]*?<h1>Dos casonas\. Un hotel en Oaxaca\.<\/h1>[\s\S]*?<ul class="po-pils"><li><svg[\s\S]*?<span>Hotel boutique<\/span>/);
  assert.match(p.html, /<section class="po-sobre" id="sobre"><div class="po-menta">[\s\S]*?<h2 class="po-tit">Una estancia muy oaxaqueña<\/h2>[\s\S]*?<figcaption>Nota 1\.1 · Oaxaca<\/figcaption>/);
  assert.match(p.html, /<section class="po-sv" id="servicios">[\s\S]*?<ul class="po-tjs n2"><li><figure><img src="https:\/\/x\/2\.jpg"[\s\S]*?<h3>Habitación Patio<\/h3>/);
  assert.match(p.html, /<section class="po-trabajo" id="trabajo">[\s\S]*?<div class="po-mosaico c\d">/);
  assert.match(p.html, /<section class="po-verde">[\s\S]*?<h2 class="po-tit">Sal a la calle y Oaxaca se abre para ti\.<\/h2>/);
  assert.match(p.html, /<section class="po-contacto" id="contacto">[\s\S]*?<nav class="po-pie-nav" aria-label="Secciones"><a href="#inicio">Inicio<\/a>/);
  assert.match(p.html, /family=Bodoni\+Moda[\s\S]*?Jost/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BZ lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
