import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, textoOla } from './columpio.js';
import { pastel, boton } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => foto(n)).concat([foto(12, 'foto_producto', { nombre: 'Sala de espera' }), foto(13)]), equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Columpio Odontopediatría', arquetipo: 'clinica', subtipo: 'dental', giro_texto: 'Dentista para niños', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219993184420', email: 'citas@columpio.mx', horarios: 'Lunes a jueves 9:00–16:00; Viernes 9:00–14:00', direccion: 'Calle 33 #498, Mérida', redes: { instagram: 'columpiodental' } },
  confianza: { historia_corta: 'Odontopediatría.', fundador: { nombre: 'Dra. Mariana Cetina', rol: 'Odontopediatra' }, testimonios: [{ nombre: 'Fernanda', texto: 'Ahora quiere volver.' }] },
  oferta: { items: [{ nombre: 'Atención para peques', descripcion_corta: 'Desde la primera visita' }, { nombre: 'Restaurativa' }, { nombre: 'Preventiva' }], proceso_pasos: ['Agenda\nPor WhatsApp.', 'Visita\nSin prisas.', 'Plan\nClaro.'] },
  faq: [{ pregunta: '¿Desde qué edad?', respuesta: 'Desde el primer diente.' }],
};
const textos = { variantes: Array(55).fill({ titular: 'Cada peque merece una sonrisa sana', subtitulo: 'Somos Columpio y lo hacemos distinto.', cta: 'Agenda una cita' }), sobre: 'La doctora es odontopediatra.\n\nSu idea es un espacio seguro.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BK' });

test('la BK sale sola cuando se pide, con su letra y su nombre; teléfono, ola y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BK', 'columpio', 'Columpio']]);
  assert.equal(telefono('5219993184420'), '(999) 318-4420');
  assert.equal(textoOla('Hola').split('Hola').length - 1, 6);
  assert.equal(pastel('#777777'), '#EBD3CF');
  assert.equal(boton('#808080'), '#111111');
  assert.equal(boton('#2f7f86'), '#2F7F86');
});

test('la BK tiene la forma de su modelo: titular en ola, dos fotos con píldora, manifiesto, círculos, banda y cierre en tres columnas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-columpio">/);
  assert.match(p.html, /<section class="cp-hero" id="inicio"><figure class="cp-hero-foto">[\s\S]*?<h1 class="cp-h1"><span class="cp-sr">Cada peque merece una sonrisa sana<\/span><svg class="cp-ola"[\s\S]*?<textPath href="#cp-ola"/);
  assert.match(p.html, /<section class="cp-sobre" id="sobre">[\s\S]*?<div class="cp-rect"><figure>[\s\S]*?<a class="cp-pild negra" href="#servicios">[\s\S]*?<figure class="cp-circ"><img src="https:\/\/x\/20\.jpg"/);
  assert.match(p.html, /<section class="cp-manif"><figure>[\s\S]*?<p>Somos Columpio y lo hacemos distinto\.<\/p>/);
  assert.match(p.html, /<section class="cp-blanca cp-sv" id="servicios">[\s\S]*?<ul class="cp-tjs n3"><li><figure class="cp-bola">/);
  assert.match(p.html, /<section class="cp-proceso" id="proceso">[\s\S]*?<span class="cp-bola letra" aria-hidden="true">1<\/span><h3>Agenda<\/h3>/);
  assert.match(p.html, /<section class="cp-res" id="resenas">[\s\S]*?<div class="cp-res-izq">[\s\S]*?<blockquote class="cp-op"><p>&ldquo;Ahora quiere volver\.&rdquo;<\/p><cite>Fernanda<\/cite>/);
  assert.match(p.html, /<div class="cp-cierre"><figure>[\s\S]*?<section class="cp-blanca cp-contacto" id="contacto">[\s\S]*?<a class="cp-grande"/);
  assert.match(p.html, /<header class="barra cp-barra">[\s\S]*?<a class="cp-ig" href="https:\/\/instagram\.com\/columpiodental"/);
  assert.match(p.html, /family=Capriola/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BK lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
