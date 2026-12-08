import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono } from './muro.js';
import { marca } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Torre Campestre' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Cantil Arquitectos', arquetipo: 'servicios', subtipo: 'arquitectura_construccion', giro_texto: 'Estudio de arquitectura', ciudad: 'León' },
  contacto: { whatsapp: '5214773120950', email: 'hola@cantil.mx', horarios: 'Lunes a viernes 9:00–18:30', direccion: 'Blvd. Campestre 2502, León', redes: { instagram: 'cantil.arq' } },
  confianza: { historia_corta: 'La práctica hace la práctica.', fundador: { nombre: 'Arq. Sofía Cantú', rol: 'Socia' }, testimonios: [{ nombre: 'Grupo Valadez', texto: 'Entendieron cómo trabajamos.' }] },
  oferta: { items: [{ nombre: 'Arquitectura', descripcion_corta: 'Edificios' }, { nombre: 'Interiores' }], proceso_pasos: ['Escuchar\nCómo vives.', 'Diseñar\nMaquetas.', 'Construir\nObra.'] },
  faq: [{ pregunta: '¿Trabajan fuera?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(69).fill({ titular: 'Somos un estudio de arquitectura y diseño.', subtitulo: 'Oficinas y vivienda en León.', cta: 'Platiquemos de tu proyecto' }), sobre: 'Cantil nació en León.\n\nSomos quince personas.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BY' });

test('la BY sale sola cuando se pide, con su letra y su nombre; teléfono y color', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BY', 'muro', 'Muro']]);
  assert.equal(telefono('5214773120950'), '477-312-0950');
  assert.equal(marca('#808080'), '#111111');
  assert.equal(marca('#145a3f'), '#145A3F');
});

test('la BY tiene la forma de su modelo: cajita del logotipo y menú con comas y superíndices, portada con renglón, frase con sangría y fotos con liga, obras con número y pie con cinta y hora', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-muro">/);
  assert.match(p.html, /<header class="barra mr-barra"><a class="mr-logo" href="#inicio"><b>Cantil Arquitectos<\/b><\/a><nav class="mr-nav"><a href="#trabajo">[^<]+<sup>\d+<\/sup>,<\/a>[\s\S]*?<a class="mr-der" href="https:\/\/[^"]*instagram[^"]*"[^>]*>Instagram<\/a>/);
  assert.match(p.html, /<section class="mr-hero" id="inicio"><figure class="mr-hero-foto"><img src="https:\/\/x\/1\.jpg"[\s\S]*?<p class="mr-hero-pie"><span>01<\/span><span>Torre Campestre<\/span><span>León<\/span>/);
  assert.match(p.html, /<section class="mr-frase"><div class="mr-in"><h1>Somos un estudio de arquitectura y diseño\.<\/h1>[\s\S]*?<div class="mr-tarjetas n\d"><figure[^>]*><a href="#trabajo">/);
  assert.match(p.html, /<section class="mr-trabajo" id="trabajo">[\s\S]*?<figcaption><span>01<\/span><span>Torre Campestre<\/span><span>León<\/span>/);
  assert.match(p.html, /<section class="mr-sobre" id="sobre">[\s\S]*?<img src="https:\/\/x\/20\.jpg"/);
  assert.match(p.html, /<section class="mr-contacto" id="contacto">[\s\S]*?<div class="mr-cinta"><div class="mr-pista" aria-hidden="true"><span>La práctica hace la práctica<\/span>[\s\S]*?<span class="mr-hora" data-zona="America\/Mexico_City"><\/span>/);
  assert.match(p.html, /family=Inter\+Tight/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BY lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
