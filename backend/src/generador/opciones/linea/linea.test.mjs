import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { tituloEscalonado } from './linea.js';

const foto = (n, tipo = 'foto_trabajo') => ({ url: `https://x/${n}.jpg`, ancho: 1400, alto: 900, alt: `Foto ${n}`, nombre: `Foto ${n}`, tipo, clave: `a${n}` });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4)], equipo: [foto(5, 'foto_equipo')], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Clínica Sonríe', arquetipo: 'clinica', giro_texto: 'Clínica dental', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2014.', testimonios: [{ nombre: 'Rocío', texto: 'Sin dolor.' }] },
  oferta: { items: [{ nombre: 'Limpieza', precio_o_rango: '$650', descripcion_corta: 'Con ultrasonido.' }, { nombre: 'Resinas', precio_o_rango: '$800' }, { nombre: 'Ortodoncia', precio_o_rango: '$18,000' }] },
  faq: [{ pregunta: '¿Aceptan tarjeta?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(30).fill({ titular: 'Sonríe sin miedo al dentista', subtitulo: 'Sub', cta: 'Agenda tu cita' }), sobre: 'Abrí la clínica en 2014.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'X' });

test('la X sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['X', 'linea', 'Línea']]);
});

test('la X tiene la forma de su modelo: paréntesis con círculo, tabla de servicios con pastillas, preguntas en columnas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-linea">/);
  assert.match(p.html, /<span class="ln-grupo"><span class="ln-paren"[^>]*>\(<\/span><span class="ln-circulo">/);
  assert.match(p.html, /<section class="sec ln-tabla" id="servicios">/);
  assert.equal((p.html.match(/class="ln-fila"/g) || []).length, 3);
  assert.match(p.html, /<i>\$650<\/i>/);
  assert.match(p.html, /<section class="sec ln-noticias" id="faq">/);
  assert.match(p.html, /family=Antonio/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la X lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});

test('los títulos se escalonan en dos renglones', () => {
  assert.equal(tituloEscalonado('Preguntas frecuentes'), '<span class="ln-r1">Preguntas</span><span class="ln-r2">frecuentes</span>');
  assert.equal(tituloEscalonado('Tratamientos'), 'Tratamientos');
});
