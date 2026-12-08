import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, iniciales, dosRenglones } from './losa.js';
import { marca } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Casa Ceiba' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9), foto(10), foto(11)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Garza Vela Arquitectos', arquetipo: 'servicios', subtipo: 'arquitectura_construccion', giro_texto: 'Despacho de arquitectura', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219993124470', email: 'hola@garzavela.mx', horarios: 'Lunes a viernes 8:30–17:30', direccion: 'Calle 33 #498, Mérida' },
  confianza: { historia_corta: 'Diseño centrado en la experiencia', testimonios: [{ nombre: 'Carmen R.', texto: 'Nos escucharon.' }] },
  oferta: { diferenciador: 'Nuestra forma de trabajar es clara. Y más.', items: [{ nombre: 'Casas nuevas', descripcion_corta: 'Del terreno a la obra' }, { nombre: 'Interiorismo' }], proceso_pasos: ['Bocetos\nIdeas.', 'Diseño\nPlantas.', 'Obra\nVisitas.'] },
  faq: [{ pregunta: '¿Trabajan fuera?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(67).fill({ titular: 'El estilo Garza Vela se define por formas sólidas.', subtitulo: '¿Listo para diseñar tu próxima casa?', cta: 'Cuéntanos de tu proyecto' }), sobre: 'Trabajamos de cerca con cada cliente.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BW' });

test('la BW sale sola cuando se pide, con su letra y su nombre; teléfono, iniciales, renglones y color', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BW', 'losa', 'Losa']]);
  assert.equal(telefono('5219993124470'), '999 312 4470');
  assert.equal(iniciales('Garza Vela Arquitectos'), 'GV');
  assert.deepEqual(dosRenglones('Diseño centrado en la experiencia'), ['Diseño centrado', 'en la experiencia']);
  assert.equal(marca('#888888'), '#080807');
});

test('la BW tiene la forma de su modelo: nombre y menú con comas sobre la foto, píldora y círculo fijos, franja del destacado, titulares enormes, obras con número, proceso con frase y pie con iniciales enormes', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-losa">/);
  assert.match(p.html, /<header class="barra ls-barra"><a class="ls-logo" href="#inicio"><b>Garza Vela Arquitectos<\/b><\/a><nav class="ls-nav"><a href="#[^"]+">[^<]+,<\/a>[\s\S]*?<div class="ls-fijos"><a class="ls-pil ls-barra-b"[\s\S]*?<details class="ls-menu"><summary>Menú<\/summary>/);
  assert.match(p.html, /<section class="ls-hero" id="inicio">[\s\S]*?<div class="ls-franja"><span>Proyecto destacado<\/span><span>Casa Ceiba<\/span><span>Mérida<\/span>[\s\S]*?<h1>El estilo Garza Vela se define por formas sólidas\.<\/h1>/);
  assert.match(p.html, /<section class="ls-sobre" id="sobre"><div class="ls-in"><h2 class="ls-enorme"><span>Diseño centrado<\/span><span>en la experiencia<\/span><\/h2>/);
  assert.match(p.html, /<section class="ls-trabajo" id="trabajo">[\s\S]*?<p class="ls-cuenta">\(\d\d\)<\/p>[\s\S]*?<span class="ls-num">\(01\)<\/span><b>Casa Ceiba<\/b>/);
  assert.match(p.html, /<section class="ls-proceso" id="proceso">[\s\S]*?<p class="ls-frase">Nuestra forma de trabajar es clara\.<\/p>/);
  assert.match(p.html, /<section class="ls-contacto" id="contacto">[\s\S]*?<p class="ls-ini" aria-hidden="true">GV<\/p>[\s\S]*?<nav class="ls-pie-nav" aria-label="Secciones"><a href="#inicio">Inicio<\/a>/);
  assert.match(p.html, /family=Inter\+Tight/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BW lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
