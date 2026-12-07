import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { interpretarEleccion } from '../../opciones.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3, 'foto_producto', { nombre: 'Comedor' }), foto(4, 'foto_producto', { nombre: 'Recámara' }), foto(5), foto(6)], equipo: [], local: [foto(7, 'foto_local')], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Marea', arquetipo: 'turismo', giro_texto: 'Casa de playa en renta', ciudad: 'Chelem' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Casa de pescadores restaurada.', testimonios: [{ nombre: 'Mariana', texto: 'Precioso.' }] },
  oferta: { items: [{ nombre: 'Casa completa', precio_o_rango: '$2,400 por noche' }] },
};
const textos = { variantes: Array(40).fill({ titular: 'Una casa de playa tranquila frente a la ciénaga', subtitulo: 'Para cuatro personas.', cta: 'Reservar' }), sobre: 'Casa de pescadores de los años cincuenta.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AA' });

test('la AA (primera de dos letras) sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AA', 'refugio', 'Refugio']]);
  assert.equal(interpretarEleccion('me quedo con la AA').elegido, 'AA');
});

test('la AA tiene la forma de su modelo: nombre gigante, fotos sueltas, carrusel de espacios y botón chico en la barra', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-refugio">/);
  assert.match(p.html, /class="rf-nombre"[^>]*>Casa Marea</);
  assert.match(p.html, /class="rf-reserva"/);
  assert.ok((p.html.match(/class="rf-suelta"/g) || []).length >= 2);
  assert.match(p.html, /class="rf-banda"[\s\S]*<figcaption>Comedor<\/figcaption>/);
  assert.match(p.html, /family=Marcellus/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AA lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
