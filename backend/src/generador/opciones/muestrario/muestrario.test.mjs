import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Tinas' }), foto(7, 'foto_producto', { nombre: 'Regaderas' }), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Baño', arquetipo: 'oficios', giro_texto: 'Remodelación de baños', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219992223344', email: 'hola@casabano.mx', direccion: 'Av. Cámara de Comercio 301, Mérida' },
  confianza: { historia_corta: 'Desde 2016.', cifras: ['8 baños para recorrer', '27 marcas'], testimonios: [{ nombre: 'Sofía', texto: 'Nos dio muchas ideas.' }] },
  oferta: { items: [{ nombre: 'Remodelación de baños', descripcion_corta: 'El cuarto completo' }, { nombre: 'Cocinas' }], proceso_pasos: ['Asesoría\nUno a uno.', 'Elige\nTodo en un lugar.', 'Construye\nCon nuestro equipo.'] },
};
const textos = { variantes: Array(40).fill({ titular: 'Diseñado aquí. Construido juntos.', subtitulo: 'Recorre ocho baños terminados.', cta: 'Pide tu cotización' }), sobre: 'Abrimos la sala en 2016.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AT' });

test('la AT sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AT', 'muestrario', 'Muestrario']]);
});

test('la AT tiene la forma de su modelo: titular con cursiva, cifras, foto chica encima, mosaico, pasos, reseñas y visita', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-muestrario">/);
  assert.match(p.html, /<h1>Diseñado aquí. <em>Construido juntos.<\/em><\/h1>/);
  assert.match(p.html, /class="mu-cifras"><li><b>8<\/b><span>baños para recorrer<\/span>/);
  assert.match(p.html, /class="mu-chica"/);
  assert.match(p.html, /class="mu-mos n\d"[\s\S]*Tinas/);
  assert.match(p.html, /class="mu-proceso[^"]*" id="proceso"[\s\S]*<i>3<\/i>/);
  assert.match(p.html, /class="mu-resenas"[\s\S]*Nos dio muchas ideas/);
  assert.match(p.html, /class="mu-contacto[^"]*" id="contacto"[\s\S]*Cómo llegar/);
  assert.match(p.html, /family=Fraunces/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AT lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
