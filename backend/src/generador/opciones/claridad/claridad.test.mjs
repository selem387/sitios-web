import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { conCursiva } from './claridad.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1400, alto: 900, alt: `Foto ${n}`, nombre: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1, 'foto_trabajo', { personas: true }), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5)], equipo: [foto(6, 'foto_equipo'), foto(7, 'foto_equipo')], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Ríos & Canul', arquetipo: 'servicios', giro_texto: 'Despacho de abogados', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000', email: 'hola@x.mx' },
  confianza: { historia_corta: 'Desde 2009.', testimonios: [{ nombre: 'Ana', texto: 'Muy claros.' }, { nombre: 'Luis', texto: 'Rápidos.' }] },
  oferta: { items: [{ nombre: 'Familiar', descripcion_corta: 'Divorcios' }, { nombre: 'Civil', descripcion_corta: 'Escrituras' }, { nombre: 'Laboral', descripcion_corta: 'Despidos' }], proceso_pasos: ['Llamada', 'Diagnóstico', 'Acuerdo'] },
  faq: [{ pregunta: '¿Cuánto cuesta?', respuesta: 'Nada la primera vez.' }],
};
const textos = { variantes: Array(30).fill({ titular: 'Resolvemos asuntos legales sin complicarte', subtitulo: 'Sub', cta: 'Agenda una consulta' }), sobre: 'Somos un despacho familiar.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'U' });

test('la U sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['U', 'claridad', 'Claridad']]);
});

test('la U tiene la forma de su modelo: portada centrada con cursiva y trazo, marco punteado, botón en la barra', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-claridad">/);
  assert.match(p.html, /class="cx-hero"/);
  assert.match(p.html, /<h1>Resolvemos asuntos legales sin <em class="cx-cur">complicarte<svg class="cx-trazo"/);
  assert.match(p.html, /class="cx-marco cx-marco-hero"/);
  assert.match(p.html, /class="cx-barra-btn"/);
  assert.match(p.html, /family=PT\+Serif/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
  assert.doesNotMatch(p.html, /<script[^>]+src=/); // sin librerías
});

test('la U lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});

test('conCursiva pone en cursiva la última palabra (o las dos últimas si la última es corta)', () => {
  assert.equal(conCursiva('Cómo te ayudamos'), 'Cómo te <em class="cx-cur">ayudamos</em>');
  assert.equal(conCursiva('Lo que hacemos por ti'), 'Lo que hacemos <em class="cx-cur">por ti</em>');
  assert.equal(conCursiva('Clientes'), 'Clientes');
});
