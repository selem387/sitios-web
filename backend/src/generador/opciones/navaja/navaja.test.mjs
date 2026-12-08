import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { horasDe, telefono, marcaNavaja } from './navaja.js';
import { detalle } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: n === 5 ? 1600 : 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Fade clásico' }), foto(3), foto(4), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'La Navaja Barbería', arquetipo: 'generico', subtipo: 'generico', giro_texto: 'Barbería', ciudad: 'Coyoacán' },
  contacto: { whatsapp: '5215541207733', email: 'hola@lanavaja.mx', horarios: 'Lunes cerrado; Martes a viernes 10:00–20:00', direccion: { calle: 'Francisco Sosa 214', ciudad: 'Coyoacán, CDMX' }, redes: { instagram: 'lanavaja' } },
  confianza: { historia_corta: 'Barbería.', testimonios: [{ nombre: 'Rodrigo M.', texto: 'El mejor fade.' }] },
  oferta: { items: [{ nombre: 'Corte de cabello', descripcion_corta: 'Con lavado', precio: '$280' }, { nombre: 'Arreglo de barba', precio: '$200' }], proceso_pasos: ['Agenda\nPor WhatsApp.', 'Llega\nCafé.', 'Sal\nComo nuevo.'] },
  faq: [{ pregunta: '¿Sin cita?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(62).fill({ titular: 'Una barbería de hoy en Coyoacán.', subtitulo: 'Te dejamos muy bien.', cta: 'Agenda tu corte' }), sobre: 'Traemos lo mejor de la barbería.\n\nNuestros barberos son del barrio.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BQ' });

test('la BQ sale sola cuando se pide, con su letra y su nombre; horario, teléfono, logotipo con artículo y detalle', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BQ', 'navaja', 'Navaja']]);
  assert.deepEqual(horasDe('Lunes cerrado; Martes a viernes 10:00–20:00; Sábado 9:00-14:00'), [['Lunes', 'Cerrado'], ['Martes a viernes', '10:00', '20:00'], ['Sábado', '9:00', '14:00']]);
  assert.equal(telefono('5215541207733'), '55 4120 7733');
  assert.equal(marcaNavaja({ nombre: 'La Navaja Barbería' }), '<span class="nq-marca"><small>La</small><b>Navaja Barbería</b></span>');
  assert.equal(detalle('#777777'), '#3A3A3A');
});

test('la BQ tiene la forma de su modelo: portada con foto redondeada y sello que gira, secciones partidas, banda con frase que corre, horario en renglones, galería cuadrada y pie negro', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-navaja">/);
  assert.match(p.html, /<header class="barra nq-barra">[\s\S]*?<small>La<\/small><b>Navaja Barbería<\/b>[\s\S]*?class="nq-pil chica"[\s\S]*?<details class="nq-menu">/);
  assert.match(p.html, /<section class="nq-hero" id="inicio">[\s\S]*?<h1>Una barbería de hoy en Coyoacán\.<\/h1>[\s\S]*?<div class="nq-hero-foto"><figure><img src="https:\/\/x\/1\.jpg"[\s\S]*?<a class="nq-sello"[\s\S]*?<textPath[^>]*>Francisco Sosa 214 • Coyoacán • <\/textPath>/);
  assert.match(p.html, /<section class="nq-sec" id="sobre">[\s\S]*?<div class="nq-partida"><h2>[^<]+<\/h2><div class="nq-der"><p class="nq-p">Traemos/);
  assert.match(p.html, /<div class="nq-banda"><img src="https:\/\/x\/5\.jpg"[\s\S]*?<div class="nq-corre" aria-hidden="true">/);
  assert.match(p.html, /<ul class="nq-horas"><li><span>Lunes<\/span><span>Cerrado<\/span><\/li><li class="h3"><span>Martes a viernes<\/span><span>10:00<\/span>/);
  assert.match(p.html, /<section class="nq-sec" id="trabajo">[\s\S]*?<a class="nq-cuenta" href="https:\/\/instagram\.com\/lanavaja"[^>]*>@lanavaja<\/a>[\s\S]*?<div class="nq-galeria c\d">/);
  assert.match(p.html, /<section class="nq-contacto" id="contacto">[\s\S]*?Encuéntranos[\s\S]*?<a class="nq-pie-logo"/);
  assert.match(p.html, /family=Plus\+Jakarta\+Sans/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BQ lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
