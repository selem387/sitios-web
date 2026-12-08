import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Jardines de agua' }), foto(7), foto(8), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Jardines Xcanatún', arquetipo: 'oficios', giro_texto: 'Paisajismo', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219997654321', email: 'hola@jardinesxcanatun.mx', direccion: 'Carretera Mérida–Progreso km 12', redes: { instagram: 'jardinesxcanatun' } },
  confianza: { historia_corta: 'Paisajismo desde 2008.', cifras: ['Desde 2008', 'Plantas de la región', 'Riego eficiente'], testimonios: [{ nombre: 'Familia Rosado', texto: 'Cada planta está pensada.' }] },
  oferta: { items: [{ nombre: 'Diseño de jardines', descripcion_corta: 'Planos y renders' }, { nombre: 'Construcción' }, { nombre: 'Mantenimiento' }], proceso_pasos: ['Visita\nConocemos tu espacio.', 'Diseño\nPlano y presupuesto.', 'Obra\nConstruimos.'] },
  faq: [{ pregunta: '¿Trabajan jardines pequeños?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(46).fill({ titular: 'Jardines que se disfrutan todo el año', subtitulo: 'Diseño, construcción y mantenimiento.', cta: 'Contáctanos' }), sobre: 'Nos encargamos de todo.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BB' });

test('la BB sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BB', 'vergel', 'Vergel']]);
});

test('la BB tiene la forma de su modelo: portada con fotos que se funden, nombre en romanas, dos mosaicos, banda olivo, sellos y pie con óvalo', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-vergel">/);
  assert.match(p.html, /<section class="vg-hero" id="inicio"><figure class="vg-diapo activa">[\s\S]*?<figure class="vg-diapo">/);
  assert.match(p.html, /<p class="vg-nombre">Jardines Xcanatún<\/p><h1>Jardines que se disfrutan todo el año<\/h1>/);
  assert.match(p.html, /<nav class="vg-mosaicos"[^>]*><a class="vg-mos" href="#servicios">[\s\S]*?<a class="vg-mos" href="#trabajo">/);
  assert.match(p.html, /<section class="vg-olivo vg-sobre" id="sobre">/);
  assert.match(p.html, /class="vg-sellos"[\s\S]*?<li><span>Riego eficiente<\/span><\/li>/);
  assert.match(p.html, /<ul class="vg-sv-lista n3"><li><h3>Diseño de jardines<\/h3>/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<a class="vg-ft con-nombre"[^>]*><figure>[\s\S]*?<span>Jardines de agua<\/span>/);
  assert.match(p.html, /<blockquote class="vg-cita"><p>“Cada planta está pensada\.”<\/p><cite>Familia Rosado<\/cite>/);
  assert.match(p.html, /<footer class="vg-pie">[\s\S]*?<span class="vg-ovalo">Jardines Xcanatún<\/span>/);
  assert.match(p.html, /family=Cinzel/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BB lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
