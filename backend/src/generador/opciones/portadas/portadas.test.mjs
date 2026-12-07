import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_producto', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 900, alto: 1200, alt: `Foto ${n}`, nombre: `Producto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1, 'foto_trabajo'), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4)], equipo: [], local: [foto(5, 'foto_local')], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Cava Norte', arquetipo: 'tienda', giro_texto: 'Vinos y quesos', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2019.', testimonios: [{ nombre: 'Laura', texto: 'Excelente.' }] },
  oferta: { items: [{ nombre: 'Caja regalo', precio_o_rango: '$850' }] },
};
const textos = { variantes: Array(30).fill({ titular: 'Vinos y quesos escogidos uno por uno', subtitulo: 'Sub', cta: 'Pide tu caja' }), sobre: 'Recorremos viñedos.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'Z' });

test('la Z sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['Z', 'portadas', 'Portadas']]);
});

test('la Z tiene la forma de su modelo: nombre gótico centrado y rejilla de portadas con ventanas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-portadas">/);
  assert.match(p.html, /class="pz-nombre">Cava Norte</);
  assert.match(p.html, /class="pz-grid"/);
  assert.ok((p.html.match(/class="pz-tarjeta/g) || []).length >= 4);
  assert.match(p.html, /<h3 class="pz-cab">Producto 2<\/h3>/);
  assert.match(p.html, /class="pz-ventana pz-(arco|octo|ojiva|ovalo)"/);
  assert.match(p.html, /family=Grenze\+Gotisch/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la Z lleva todo el material sin repetir fotos y no le pone nombre a fotos que no son productos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
  assert.doesNotMatch(p.html, /pz-cab">Producto 5</);
});
