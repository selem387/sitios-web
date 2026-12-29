import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo') => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, nombre: `Foto ${n}`, tipo, clave: `a${n}` });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [2, 3, 4, 5, 6].map((n) => foto(n)), equipo: [foto(7, 'foto_equipo')], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Taller Paleta', arquetipo: 'educacion', giro_texto: 'Escuela de arte', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2017.', cifras: ['2017', '+900 alumnos'], testimonios: [{ nombre: 'Marcela', texto: 'Aprendí mucho.' }, { nombre: 'Jorge', texto: 'Muy bien.' }] },
  oferta: { items: [{ nombre: 'Acuarela', precio_o_rango: '$1,200' }, { nombre: 'Cerámica', precio_o_rango: '$1,400' }], proceso_pasos: ['Clase muestra', 'Inscripción', 'Exposición'] },
  faq: [{ pregunta: '¿Necesito experiencia?', respuesta: 'No.' }],
};
const textos = { variantes: Array(30).fill({ titular: 'Una escuela de arte para aprender haciendo', subtitulo: 'Sub', cta: 'Pregunta por los talleres' }), sobre: 'Abrimos en 2017.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'Y' });

test('la Y sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['Y', 'tablero', 'Tablero']]);
});

test('la Y tiene la forma de su modelo: muro de fotos, píldora flotante, tablero negro con el titular, nombre gigante', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-tablero">/);
  assert.match(p.html, /class="tb-muro"/);
  assert.match(p.html, /class="tb-pildora"/);
  assert.match(p.html, /class="tb-panel tb-negro tb-titular"><p class="tb-etq">Taller Paleta · Mérida<\/p><h1>/);
  assert.match(p.html, /<h2 class="tb-etq">/);
  assert.match(p.html, /class="tb-gigante"[^>]*>Taller Paleta</);
  assert.match(p.html, /family=Newsreader/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la Y lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});

test('la Y achica el nombre gigante cuando es largo, para que no salga cortado', () => {
  assert.match(gen()[0].html, /class="tb-gigante" aria-hidden="true">Taller Paleta</);
  const [p] = paginasGenerales({ brief: { ...brief, negocio: { ...brief.negocio, nombre: 'George Márquez Salón Uno' } }, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'Y' });
  assert.match(p.html, /class="tb-gigante" aria-hidden="true" style="font-size:min\(170px,7\.5vw\)">/);
});
