import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { propiedad, cifra } from './fachada.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4, 'foto_producto', { nombre: 'Casa en Temozón Norte' }), foto(5, 'foto_producto', { nombre: 'Casona en el Centro' }), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Albarrada Bienes Raíces', arquetipo: 'inmobiliaria', giro_texto: 'Inmobiliaria', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219992187430', email: 'hola@albarrada.mx', direccion: 'Calle 33 #498, Mérida', redes: { instagram: 'albarradamx' } },
  confianza: { historia_corta: 'Inmobiliaria de Mérida.', cifras: ['+12 años en el mercado', '+400 operaciones cerradas', 'Asesoría legal incluida'], testimonios: [{ nombre: 'Mariana Cetina', texto: 'Vendieron nuestra casa en dos meses.' }] },
  oferta: { items: [{ nombre: 'Vender tu inmueble', descripcion_corta: 'Valuación y promoción' }, { nombre: 'Encontrar tu hogar' }], proceso_pasos: ['Análisis de mercado\nVentas reales de la zona.', 'Valuación\nSin costo.', 'Firma\nHasta la entrega de llaves.'] },
  faq: [{ pregunta: '¿Cuánto cobran?', respuesta: 'El 5%.' }],
};
const textos = { variantes: Array(49).fill({ titular: 'Inmobiliaria especializada en el mercado de Mérida', subtitulo: 'Compra, vende o renta con tranquilidad.', cta: 'Valora tu propiedad' }), sobre: 'Conocemos cada colonia de Mérida.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BE' });

test('la BE sale sola cuando se pide, con su letra y su nombre; las propiedades se parten en lugar y tipo', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BE', 'fachada', 'Fachada']]);
  assert.deepEqual(propiedad('Casona en el Centro'), { lugar: 'El Centro', tipo: 'Casona' });
  assert.deepEqual(propiedad('Terreno 300 m²'), { lugar: 'Terreno 300 m²', tipo: '' });
  assert.deepEqual(cifra('+400 operaciones cerradas'), { n: '+400', t: 'operaciones cerradas' });
});

test('la BE tiene la forma de su modelo: portada con columna de dos fotos y foto ancha, trayectoria, banda pálida con tarjetas, tarjetas de propiedad y cierre azul marino', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-fachada">/);
  assert.match(p.html, /<section class="fc-hero collage" id="inicio"><div class="fc-in"><div class="fc-hero-txt"><h1>Inmobiliaria especializada en el mercado de Mérida<\/h1><p class="fc-lema">Inmobiliaria en Mérida<\/p>/);
  assert.match(p.html, /<figure class="fc-hancha">[\s\S]*?<figure class="fc-hl fc-hl1">[\s\S]*?<figure class="fc-hl fc-hl2">/);
  assert.match(p.html, /<ul class="fc-valores"><li><b>\+12<\/b><span>años en el mercado<\/span><\/li>[\s\S]*?<li class="sin-n"><span>Asesoría legal incluida<\/span>/);
  assert.match(p.html, /<section class="fc-palida" id="servicios">[\s\S]*?<ul class="fc-sv n2"><li><svg/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<span class="fc-tj-fila"><b>Temozón Norte<\/b><i>Consultar<\/i><\/span><small>Casa<\/small>/);
  assert.match(p.html, /<div class="fc-mosaicos"><div class="fc-mos n\d">/);
  assert.match(p.html, /<ol class="fc-pasos"><li><span class="fc-cuadro">1<\/span><h3>Análisis de mercado<\/h3>/);
  assert.match(p.html, /<section class="fc-contacto" id="contacto">[\s\S]*?class="fc-boton verde"/);
  assert.match(p.html, /<footer class="fc-pie">/);
  assert.match(p.html, /family=Playfair\+Display/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BE lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
