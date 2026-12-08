import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { dosVoces, cifraRenglones } from './trato.js';
import { acento } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Casa en Cholul' }), foto(3, 'foto_producto', { nombre: 'Casa en Conkal' }), foto(4), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Ceiba Realty', arquetipo: 'inmobiliaria', giro_texto: 'Inmobiliaria', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219993318840', email: 'hola@ceiba.mx', direccion: 'Calle 60 #355, Mérida', redes: { instagram: 'ceiba' } },
  confianza: { historia_corta: 'Inmobiliaria en Mérida.', cifras: ['300 operaciones cerradas', '12 años de experiencia'], testimonios: [{ nombre: 'Lucía', texto: 'Vendieron nuestra casa en seis semanas.' }, { nombre: 'Mario', texto: 'Compré con Infonavit.' }] },
  oferta: { items: [{ grupo: 'Vender', nombre: 'Fotos y video' }, { grupo: 'Vender', nombre: 'Firma ante notario' }, { nombre: 'Comprar', descripcion_corta: 'Recorridos y papeles' }], proceso_pasos: ['Comunicación clara\nSin promesas vacías.', 'Experiencia\nCada colonia.', 'Transparencia\nCada gasto.'] },
  faq: [{ pregunta: '¿Cuánto cobran?', respuesta: 'El 5%.' }],
};
const textos = { variantes: Array(51).fill({ titular: 'Experiencia probada. Trato moderno.', subtitulo: 'Comprar o vender casa sale mejor con experiencia.', cta: 'Escríbenos' }), sobre: 'Somos un equipo pequeño de asesores.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BG' });

test('la BG sale sola cuando se pide, con su letra y su nombre; titulares en dos voces y el acento aclarado', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BG', 'trato', 'Trato']]);
  assert.equal(dosVoces('Cómo comprar o rentar con nosotros'), 'Cómo comprar<br><em>o rentar con nosotros</em>');
  assert.equal(dosVoces('La operación, a tu medida'), 'La operación,<br><em>a tu medida</em>');
  assert.equal(cifraRenglones('300 operaciones cerradas'), '300 operaciones<br>cerradas');
  assert.equal(acento('#999999'), '#FFC700');
  assert.equal(acento('#8A6800'), '#FABD00');
});

test('la BG tiene la forma de su modelo: titular enorme en renglones con búsqueda que abre WhatsApp, cifras en tarjetas, método numerado, tarjetas grises con viñetas, opiniones con foto y pie negro', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-trato">/);
  assert.match(p.html, /<h1>Experiencia probada\.<br>Trato moderno\.<\/h1>/);
  assert.match(p.html, /<form class="tt-busca" action="https:\/\/wa\.me\/5219993318840" method="get"[^>]*>[\s\S]*?<input id="tt-q" name="text"/);
  assert.match(p.html, /<section class="tt-cifras"><div class="tt-in"><ul class="n2"><li>300 operaciones<br>cerradas<\/li>/);
  assert.match(p.html, /<ol class="tt-pasos"><li><span class="tt-num">01<\/span><div><h3>Comunicación clara<\/h3>/);
  assert.match(p.html, /<ul class="tt-tarjetas n2"><li><h3>Vender<\/h3><ul class="tt-vinetas"><li>Fotos y video<\/li>/);
  assert.match(p.html, /<section class="tt-res" id="resenas">[\s\S]*?<li class="tt-op"><figure>/);
  assert.match(p.html, /<form class="tt-form" action="https:\/\/wa\.me\/5219993318840"/);
  assert.match(p.html, /<footer class="tt-pie">[\s\S]*?Confianza\. Experiencia\. Mérida\./);
  assert.match(p.html, /family=Instrument\+Serif/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BG lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
