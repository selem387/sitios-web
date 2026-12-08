import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5, 'foto_producto', { nombre: 'Techos de teja' }), foto(6, 'foto_producto', { nombre: 'Lámina y multipanel' }), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Techos Cocom', arquetipo: 'oficios', giro_texto: 'Techos e impermeabilización', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219991234567', email: 'contacto@techoscocom.mx', direccion: 'Calle 42 #215, Mérida', redes: { instagram: 'techoscocom' } },
  confianza: { historia_corta: 'Más de 25 años techando Yucatán.', cifras: ['+25 años', 'Garantía por escrito'], testimonios: [{ nombre: 'Mariana Pech', texto: 'Muy limpios y puntuales.' }, { nombre: 'Luis Herrera', texto: 'No ha entrado ni una gota.' }] },
  oferta: { items: [{ nombre: 'Techos de teja', descripcion_corta: 'Instalación y reparación' }, { nombre: 'Impermeabilización' }, { nombre: 'Canalones' }], proceso_pasos: ['Visita\nSin costo.', 'Cotización\nEn 24 horas.', 'Obra\nLimpia.'] },
  faq: [{ pregunta: '¿Dan garantía?', respuesta: 'Sí, por escrito.' }],
};
const textos = { variantes: Array(46).fill({ titular: 'Techos que protegen. Acabados que duran', subtitulo: 'Especialistas en teja y lámina.', cta: 'Pide tu cotización' }), sobre: 'Somos una empresa familiar.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BA' });

test('la BA sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BA', 'tejado', 'Tejado']]);
});

test('la BA tiene la forma de su modelo: portada con banda roja, fotos con nombre, bloque carbón, lista roja, "trabajemos juntos", reseña sobre foto y pie rojo', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-tejado">/);
  assert.match(p.html, /<span class="te-marca"><span class="te-marca-a"><svg class="te-casa"/);
  assert.match(p.html, /<h1>Techos que protegen\.<br>Acabados que duran<\/h1>/);
  assert.match(p.html, /<section class="te-frase"><div class="te-in"><p>Más de 25 años techando Yucatán\.<\/p>/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<figcaption><a[^>]*>Techos de teja<\/a>/);
  assert.match(p.html, /<section class="te-sobre" id="sobre"><figure class="te-sobre-foto">/);
  assert.match(p.html, /<section class="te-sv" id="servicios">[\s\S]*?<ul class="te-sv-lista"><li><a[^>]*><svg class="te-casa"/);
  assert.match(p.html, /<h2>Trabajemos <em>juntos<\/em><\/h2>/);
  assert.match(p.html, /class="te-res-banda"><figure class="te-res-foto">[\s\S]*?<cite>Mariana Pech<\/cite>[\s\S]*?te-res-fl sig/);
  assert.match(p.html, /<footer class="te-pie">/);
  assert.match(p.html, /family=Cabin/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BA lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
