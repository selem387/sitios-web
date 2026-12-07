import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { tamNombre } from './estancia.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1400, alto: 900, alt: `Foto ${n}`, nombre: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Suite Henequén' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Santiago', arquetipo: 'turismo', giro_texto: 'Hotel boutique', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Casona de 1890.' },
  oferta: { items: [{ nombre: 'Suites' }, { nombre: 'Desayuno' }, { nombre: 'Tours' }] },
};
const textos = { variantes: Array(30).fill({ titular: 'Una casona para descansar', subtitulo: 'Sub', cta: 'Reserva' }), sobre: 'Restauramos esta casona.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'W' });

test('la W sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['W', 'estancia', 'Estancia']]);
});

test('la W tiene la forma de su modelo: fotos sueltas, nombre gigante, lista enorme, fotos que se apilan', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-estancia">/);
  assert.match(p.html, /class="es-suelta s0"/);
  assert.match(p.html, /class="es-nombre"[^>]*>Casa Santiago</);
  assert.match(p.html, /<section class="es-lista" id="servicios">[\s\S]*<li><a[^>]*>Suites<\/a><\/li>/);
  assert.match(p.html, /<section class="es-apiladas" id="trabajo">/);
  assert.match(p.html.split('class="es-capa"')[1], /<h3>Suite Henequén<\/h3>/); // las fotos con nombre van primero
  assert.match(p.html, /family=Instrument\+Serif/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la W lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});

test('el nombre gigante se achica según su largo', () => {
  assert.ok(tamNombre('Casa Santiago') < tamNombre('Lumi'));
  assert.ok(tamNombre('Un nombre de negocio larguísimo de verdad') >= 9);
});
