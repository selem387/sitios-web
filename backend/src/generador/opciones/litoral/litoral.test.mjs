import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Casa Chuburná' }), foto(3), foto(4, 'foto_trabajo', { ancho: 1600, alto: 600 }), foto(5), foto(6, 'foto_producto', { nombre: 'Villas Sisal' }), foto(7), foto(8), foto(9)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Kaan', arquetipo: 'inmobiliaria', giro_texto: 'Desarrolladora inmobiliaria', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219992345678', email: 'hola@kaanpropiedades.mx', direccion: 'Calle 21 #98, Mérida', redes: { instagram: 'kaanpropiedades' } },
  confianza: { historia_corta: 'Desarrolladora local.', testimonios: [{ nombre: 'Familia Méndez', texto: 'Nos entregaron a tiempo.' }] },
  oferta: { items: [{ nombre: 'Casas en preventa', descripcion_corta: 'Precios de lanzamiento' }, { nombre: 'Casas de playa' }], proceso_pasos: ['Conoce\nVisita la casa muestra.', 'Elige\nEl modelo.', 'Estrena\nTus llaves.'] },
  faq: [{ pregunta: '¿Aceptan Infonavit?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(47).fill({ titular: 'Casas pensadas para vivir la costa', subtitulo: 'Diseño cuidadoso y materiales de la región.', cta: 'Agenda una visita' }), sobre: 'Somos una desarrolladora local.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BC' });

test('la BC sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BC', 'litoral', 'Litoral']]);
});

test('la BC tiene la forma de su modelo: logotipo grueso, destacada en bloque de color, titulares enormes con panorámica, propiedades en duotono y pie con logotipo', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-litoral">/);
  assert.match(p.html, /<section class="li-hero" id="inicio"><div class="li-hero-txt"><span class="li-logotipo t-g">Kaan<\/span><h1>Casas pensadas para vivir la costa<\/h1>/);
  assert.match(p.html, /<section class="li-dest"><div class="li-dest-txt"><p class="li-dest-nom">(Casa Chuburná|Villas Sisal)<\/p>/);
  assert.match(p.html, /<section class="li-grande" id="sobre"><div class="li-in li-grande-cab"><h2>[^<]+<\/h2>[\s\S]*?<figure class="li-pano"><img[^>]*src="https:\/\/x\/4\.jpg"/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<a class="li-tinte"[^>]*><img[\s\S]*?<figcaption>(Casa Chuburná|Villas Sisal)<\/figcaption>/);
  assert.match(p.html, /<blockquote class="li-cita"><p>“Nos entregaron a tiempo\.”<\/p><cite>Familia Méndez<\/cite>/);
  assert.match(p.html, /<footer class="li-pie"><div class="li-in"><div class="li-pie-logo"><span class="li-logotipo/);
  assert.match(p.html, /family=Figtree/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BC lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
