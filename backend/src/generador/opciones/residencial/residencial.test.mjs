import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { lamina, telefono } from './residencial.js';
import { topo, cafe } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Villas en Sisal' }), foto(3, 'foto_producto', { nombre: 'Residencia en Cholul' }), foto(4), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Sacbé Residencias', arquetipo: 'inmobiliaria', giro_texto: 'Residencias de autor', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219991204588', email: 'visitas@sacbe.mx', direccion: 'Calle 21 #110, Mérida', redes: { instagram: 'sacbe' } },
  zona: { cobertura: ['Temozón Norte', 'Sisal'] },
  confianza: { historia_corta: 'Desarrolladora.', cifras: ['15 años construyendo', '+60 residencias entregadas'], testimonios: [{ nombre: 'Familia Ancona', texto: 'La entregaron amueblada y a tiempo.' }] },
  oferta: { items: [{ nombre: 'Desarrollo', descripcion_corta: 'Terrenos con vista' }, { nombre: 'Arquitectura' }], proceso_pasos: ['Visita privada\nSin prisas.', 'Contrato\nClaro.', 'Entrega\nAmueblada.'] },
  faq: [{ pregunta: '¿Se entregan amuebladas?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(50).fill({ titular: 'Residencias diseñadas por un solo equipo', subtitulo: 'Casas de autor en Yucatán.', cta: 'Agenda una visita' }), sobre: 'Arquitectura, obra e interiorismo en un solo equipo.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BF' });

test('la BF sale sola cuando se pide, con su letra y su nombre; láminas, teléfono y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BF', 'residencial', 'Residencial']]);
  assert.deepEqual(lamina('Villas en Sisal'), { lugar: 'Sisal', tipo: 'Villas' });
  assert.equal(telefono('5219991204588'), '(999) 120 4588');
  assert.equal(topo('#888888'), '#D3CBBB');
  assert.equal(cafe('#000000'), '#2B1E16');
  assert.match(topo('#7A6446'), /^#D[0-9A-F]{5}$/);
});

test('la BF tiene la forma de su modelo: portada a pantalla completa con raya, presentación en mayúsculas, carrusel con nombres enormes, tarjetas topo sobre foto y pie crema', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-residencial">/);
  assert.match(p.html, /<section class="rs-hero" id="inicio"><figure class="rs-hero-foto">[\s\S]*?<h1>Residencias diseñadas por un solo equipo<\/h1><span class="rs-raya blanca"/);
  assert.match(p.html, /<section class="rs-intro">[\s\S]*?<p class="rs-caps">Casas de autor en Yucatán\.<\/p><ul class="rs-cifras n2">/);
  assert.match(p.html, /<section class="rs-lugares" id="trabajo">[\s\S]*?<ul class="rs-car"[^>]*><li class="rs-slide"[\s\S]*?<p class="rs-tipo">(Villas|Residencia)<\/p><h3>(Sisal|Cholul)<\/h3>/);
  assert.match(p.html, /<div class="rs-car-nav"><button type="button" class="rs-flecha" data-dir="-1"/);
  assert.match(p.html, /<section class="rs-proc" id="servicios"><figure class="rs-proc-foto">[\s\S]*?<ul class="rs-tarjetas"><li><span class="rs-raya"/);
  assert.match(p.html, /<section class="rs-par al-reves" id="proceso">[\s\S]*?<ol class="rs-pasos"><li><h3><i>01<\/i>Visita privada<\/h3>/);
  assert.match(p.html, /<p class="rs-ct-frase">Residencias de autor en Temozón Norte y Sisal\.<\/p>/);
  assert.match(p.html, /<footer class="rs-pie">[\s\S]*?Volver arriba/);
  assert.match(p.html, /family=Cinzel/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BF lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
