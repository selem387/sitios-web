import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { dosTamanos, monograma } from './andar.js';
import { salvia } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [2, 3, 4, 5, 6, 7, 8, 9].map((n) => foto(n)), equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Andar Fisioterapia', arquetipo: 'clinica', subtipo: 'medica', giro_texto: 'Fisioterapia y lesiones deportivas', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219995102236', email: 'citas@andar.mx', horarios: 'Lunes a jueves 8:00–19:00', direccion: 'Calle 33 #510, Mérida', redes: { instagram: 'andar' } },
  confianza: { historia_corta: 'Fisioterapia.', cifras: ['Rehabilitación deportiva', 'Pilates clínico'], testimonios: [{ nombre: 'Karla', texto: 'Hoy cargo a mis hijos sin miedo.' }, { nombre: 'Jorge', texto: 'Volví a correr.' }] },
  oferta: { items: [{ nombre: 'Fisioterapia', descripcion_corta: 'Terapia manual' }, { nombre: 'Pilates clínico' }], proceso_pasos: ['Equipo titulado\nFormación.', 'Equipo especializado\nReformer.', 'Basado en evidencia\nInvestigación.', 'Centrado en ti\nUno a uno.'] },
  faq: [{ pregunta: '¿Necesito receta?', respuesta: 'No.' }],
};
const textos = { variantes: Array(53).fill({ titular: 'Mantente activo por muchos años con fisioterapia', subtitulo: 'Reduce el dolor y muévete mejor.', cta: 'Agenda tu cita' }), sobre: 'Un plan para cada quien.\n\nEmpezamos con una valoración.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BI' });

test('la BI sale sola cuando se pide, con su letra y su nombre; titular en dos tamaños, monograma y salvia', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BI', 'andar', 'Andar']]);
  assert.deepEqual(dosTamanos('Mantente activo por muchos años con fisioterapia'), { chico: 'Mantente activo por muchos', grande: 'años con fisioterapia' });
  assert.deepEqual(dosTamanos('Muévete mejor. Fisioterapia'), { chico: 'Muévete mejor.', grande: 'Fisioterapia' });
  assert.match(monograma('Andar Fisioterapia'), /<b>A<\/b><b>F<\/b>/);
  assert.equal(salvia('#777777'), '#6E7465');
});

test('la BI tiene la forma de su modelo: barra oscura, portada con foto fundida y cápsula, cápsulas con íconos, columnas con línea, opiniones con flechas, servicios en desplegables con dos fotos y cierre con monograma', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-andar">/);
  assert.match(p.html, /<h1 class="an-t2"><small>Mantente activo por muchos<\/small><span>años con fisioterapia<\/span><\/h1>/);
  assert.match(p.html, /<div class="an-hero-foto"><figure>[\s\S]*?<span class="an-capsula"/);
  assert.match(p.html, /<ol class="an-capsulas n4"><li><h3>Equipo titulado<\/h3><p>Formación\.<\/p><span class="an-ic"><svg/);
  assert.match(p.html, /<section class="an-sobre" id="sobre">[\s\S]*?<ul class="an-vinetas"><li>Rehabilitación deportiva<\/li>/);
  assert.match(p.html, /<section class="an-res" id="resenas">[\s\S]*?<span>En buenas manos<\/span>[\s\S]*?<button type="button" class="an-fl izq"/);
  assert.match(p.html, /<section class="an-sv" id="servicios">[\s\S]*?<details open><summary>Fisioterapia<\/summary>[\s\S]*?<div class="an-sv-fotos n2">/);
  assert.match(p.html, /<section class="an-contacto" id="contacto">[\s\S]*?<span class="an-mono"/);
  assert.match(p.html, /family=Italiana/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BI lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
