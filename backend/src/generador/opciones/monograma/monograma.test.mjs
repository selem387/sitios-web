import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { iniciales } from './monograma.js';

const foto = (n, tipo = 'foto_trabajo') => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}` });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Andrea Canché', arquetipo: 'clinica', giro_texto: 'Nutrióloga deportiva', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Maestría en nutrición deportiva.', testimonios: [{ nombre: 'Jorge', texto: 'Mejoré mi marca.' }] },
  oferta: { items: [{ nombre: 'Planes personalizados', descripcion_corta: 'Cada cuerpo es distinto.' }, { nombre: 'Composición corporal' }] },
};
const textos = { variantes: Array(40).fill({ titular: 'Soy Andrea, nutrióloga deportiva en Mérida.', subtitulo: '', cta: 'Agenda tu consulta' }), sobre: 'Estudié nutrición.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AC' });

test('iniciales del monograma: hasta dos, sin palabras vacías', () => {
  assert.equal(iniciales('Andrea Canché'), 'AC');
  assert.equal(iniciales('Clínica de la Sonrisa'), 'CS');
  assert.equal(iniciales('Dra. María José López'), 'ML');
  assert.equal(iniciales('Óptica'), 'Ó');
});

test('la AC sale sola cuando se pide, con la forma de su modelo', () => {
  const ps = gen();
  assert.deepEqual(ps.map((p) => [p.letra, p.layout, p.nombre]), [['AC', 'monograma', 'Monograma']]);
  const { html } = ps[0];
  assert.match(html, /<body class="l-monograma">/);
  assert.match(html, /class="mg-ini"[^>]*>AC</);
  assert.match(html, /class="mg-nav"[^>]*><a href="#/);
  assert.match(html, /class="mg-ast-pie"/);
  assert.match(html, /family=Inter\+Tight/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});

test('la AC lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
