import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, iniciales, primeraOracion } from './divan.js';
import { vino } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'El consultorio' }), foto(3), foto(4)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Andrés Cámara, Ph.D.', arquetipo: 'clinica', subtipo: 'psicologia', giro_texto: 'Psicólogo clínico', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219994302218', email: 'consulta@camara.mx', horarios: 'Lunes a viernes 9:00–20:00', direccion: 'Calle 27 #402, Mérida' },
  confianza: { historia_corta: 'Psicólogo clínico.', fundador: { nombre: 'Dr. Andrés Cámara', rol: 'Psicoanalista' }, testimonios: [{ nombre: 'Mariana S.', texto: 'Mi vida cambió.' }, { nombre: 'Rodrigo P.', texto: 'Muy humano.' }] },
  oferta: { items: [{ nombre: 'Psicoterapia individual', descripcion_corta: 'A tu ritmo' }, { nombre: 'Terapia de pareja' }, { nombre: 'Supervisión' }], proceso_pasos: ['Llamada\n15 minutos.', 'Inicio\nTu historia.', 'Proceso\nSemanal.'] },
  faq: [{ pregunta: '¿Atienden en línea?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(58).fill({ titular: 'Autoconocimiento y crecimiento personal.', subtitulo: 'Terapia para entenderte.', cta: 'Agenda una primera cita' }), sobre: 'El Dr. Andrés Cámara es psicólogo clínico con 20 años de experiencia.\n\nSe formó en la Ciudad de México.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BN' });

test('la BN sale sola cuando se pide, con su letra y su nombre; teléfono, iniciales, primera oración y vino', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BN', 'divan', 'Diván']]);
  assert.equal(telefono('5219994302218'), '(999) 430 2218');
  assert.equal(iniciales('Mariana Sosa'), 'M.S.');
  assert.equal(primeraOracion('La Dra. Ruiz atiende en Mérida. Y en línea.'), 'La Dra. Ruiz atiende en Mérida.');
  assert.equal(primeraOracion('Un texto sin punto'), 'Un texto sin punto');
  assert.equal(vino('#777777'), '#8A0D0D');
});

test('la BN tiene la forma de su modelo: portada con quien atiende y píldora de vidrio, frase enorme con panorámica y tarjeta negra, tarjetas piedra, opinión grande y pie negro', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-divan">/);
  assert.match(p.html, /<section class="dv-hero" id="inicio">[\s\S]*?<p class="dv-tag">Psicólogo clínico en Mérida<\/p><h1>Autoconocimiento y crecimiento personal\.<\/h1>[\s\S]*?<figure class="dv-hero-foto"><img src="https:\/\/x\/20\.jpg"[^>]*><a class="dv-vidrio" href="#trabajo">/);
  assert.match(p.html, /<h2 class="dv-enorme">El Dr\. Andrés Cámara es psicólogo clínico con 20 años de experiencia\.<\/h2><div class="dv-pano"><figure><img src="https:\/\/x\/1\.jpg"[\s\S]*?<div class="dv-negra"><h3>[\s\S]*?Se formó en la Ciudad de México\./);
  assert.match(p.html, /<ul class="dv-tjs n3"><li><div class="dv-fig-caja"><svg class="dv-figura"/);
  assert.match(p.html, /<div class="dv-carrusel"><div class="dv-pista" tabindex="0"><blockquote class="dv-op"><p class="dv-quien"><b>M\.S\.<\/b><span>Mérida<\/span>[\s\S]*?class="dv-flechas"/);
  assert.match(p.html, /<section class="dv-trabajo" id="trabajo">[\s\S]*?<span class="dv-vidrio grande"><span>El consultorio<\/span>/);
  assert.match(p.html, /<div class="dv-llamado">[\s\S]*?<section class="dv-contacto" id="contacto">/);
  assert.match(p.html, /<header class="barra dv-barra">[\s\S]*?<span class="dv-explorar">Explorar/);
  assert.match(p.html, /family=Inter\+Tight/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BN lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
