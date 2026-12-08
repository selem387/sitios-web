import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Cocina abierta · Copó' }), foto(7, 'foto_producto', { nombre: 'Baño principal · Montebello' })], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Ceiba', arquetipo: 'oficios', giro_texto: 'Remodelación de interiores', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219994567812', email: 'hola@casaceiba.mx' },
  confianza: { historia_corta: 'Desde 2016.', cifras: ['Desde 2016'], testimonios: [{ nombre: 'Mariana', texto: 'Quedó como la imaginamos.' }] },
  oferta: { items: [{ nombre: 'Diagnóstico', descripcion_corta: 'Visitamos tu casa.' }, { nombre: 'Diseño' }, { nombre: 'Coordinación de obra' }, { nombre: 'Trámites' }], proceso_pasos: ['Experiencia\nOficiales con oficio.', 'De la A a la Z\nUn solo equipo.', 'Calidad\nGarantía por escrito.'] },
};
const textos = { variantes: Array(40).fill({ titular: 'Una casa como nueva', subtitulo: 'Un solo equipo de la A a la Z.', cta: 'Pide tu cotización' }), sobre: 'Somos un taller de remodelación.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AO' });

test('la AO sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AO', 'arco', 'Arco']]);
});

test('la AO tiene la forma de su modelo: barra en pastilla, foto en arco, servicios con ícono, proyectos desfasados y contacto gigante', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-arco">/);
  assert.match(p.html, /class="ar-nav" id="ar-nav"><a class="on" href="#inicio">/);
  assert.match(p.html, /class="ar-etq">Desde 2016</);
  assert.match(p.html, /class="ar-hero-foto"/);
  assert.match(p.html, /class="ar-sv-it"><span class="ar-ico"[\s\S]*?<h3>Diagnóstico<\/h3><p>Visitamos tu casa.<\/p>/);
  assert.match(p.html, /class="ar-pr-cols"[\s\S]*Cocina abierta · Copó/);
  assert.match(p.html, /<ol class="pasos"><li><span class="ar-ico"/);
  assert.match(p.html, /class="ar-gigante"[\s\S]*class="ar-tel"[^>]*>999 456 7812</);
  assert.match(p.html, /family=Gloock/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AO lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
