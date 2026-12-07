import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Torre Altabrisa' }), foto(7, 'foto_producto', { nombre: 'Oficinas Paseo 60' })], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Kanán', arquetipo: 'servicios', giro_texto: 'Construcción de interiores', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2014.', testimonios: [{ nombre: 'Rodrigo', texto: 'Cumplieron.' }] },
  oferta: { items: ['Tablaroca', 'Aislamiento', 'Plafones', 'Pintura'].map((nombre) => ({ nombre })) },
};
const textos = { variantes: Array(40).fill({ titular: 'Interiores firmes desde la primera estructura', subtitulo: 'Sub', cta: 'Pide una cotización' }), sobre: 'Valoramos la rapidez.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AB' });

test('la AB sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AB', 'obra', 'Obra']]);
});

test('la AB tiene la forma de su modelo: foto de portada con esquinas cortadas, servicios fijos, tira de proyectos y nombre gigante al pie', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-obra">/);
  assert.match(p.html, /class="ob-hero-foto"/);
  assert.match(p.html, /class="ob-sv-lista"><li class="on" data-k="0">Tablaroca<\/li>/);
  assert.match(p.html, /class="ob-tira"[\s\S]*Torre Altabrisa/);
  assert.match(p.html, /class="ob-gigante"[^>]*>Kanán</);
  assert.match(p.html, /family=Geist/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AB lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
