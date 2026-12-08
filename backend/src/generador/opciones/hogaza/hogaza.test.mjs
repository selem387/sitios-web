import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { dosRenglones, pieProducto, columnas } from './hogaza.js';
import { marca, bloque, telefono } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const prod = (n, nombre) => foto(n, 'foto_producto', { nombre });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [prod(2, 'Hogaza campesina'), prod(3, 'Pan de caja'), prod(4, 'Muffin de chocolate'), prod(5, 'Muffin de manzana'), prod(6, 'Muffin de chispas'), foto(7), foto(8), foto(9), foto(10), foto(11), foto(12), foto(13)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Horno Franco', arquetipo: 'tienda', giro_texto: 'Panadería mayorista', ciudad: 'Puebla' },
  contacto: { whatsapp: '5212223184410', email: 'pedidos@hornofranco.mx', horarios: 'Lunes a viernes', direccion: 'Calle 14 Sur 3906, Puebla', redes: { instagram: 'hornofranco' } },
  confianza: { testimonios: [{ nombre: 'Café La Esquina', texto: 'El pan llega temprano.' }] },
  oferta: { items: [{ grupo: 'Panes', nombre: 'Hogaza campesina', descripcion_corta: '900 g', precio: '$85', destacado: true }, { grupo: 'Panes', nombre: 'Pan de caja', descripcion_corta: '700 g', precio: '$70' }, { grupo: 'Muffins', nombre: 'Muffin de chocolate', descripcion_corta: '130 g' }, { grupo: 'Muffins', nombre: 'Muffin de manzana' }, { grupo: 'Muffins', nombre: 'Muffin de chispas' }, { grupo: 'Muffins', nombre: 'Muffin de nuez' }], proceso_pasos: ['Pide\nAntes de las 14:00.', 'Horneamos\nDe madrugada.', 'Entregamos\nAntes de las 7:00.'] },
  faq: [{ pregunta: '¿Pedido mínimo?', respuesta: '300 pesos.' }],
};
const textos = { variantes: Array(73).fill({ titular: 'Horneado bien, horneado honesto.', subtitulo: 'Panadería mayorista de Puebla.', cta: 'Haz tu pedido' }), sobre: 'Volvió la hogaza de centeno.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CC' });

test('la CC sale sola cuando se pide, con su letra y su nombre; renglones, pie de producto, columnas, teléfono y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['CC', 'hogaza', 'Hogaza']]);
  assert.deepEqual(dosRenglones('Good Honest'), ['Good', 'Honest']);
  assert.equal(pieProducto({ nombre: 'Muffin de chocolate', detalle: '130 g', precio: '$38' }, true), 'Muffin de chocolate | 130 g | $38');
  assert.equal(pieProducto({ nombre: 'Muffin de chocolate', detalle: '130 g', precio: '$38' }, false), 'Muffin de chocolate | 130 g');
  assert.deepEqual([1, 3, 4, 5, 7, 8].map(columnas), [1, 3, 4, 3, 4, 4]);
  assert.equal(telefono('5212223184410'), '+52 222 318 4410');
  assert.equal(marca('#999999'), '#234093');
  assert.notEqual(bloque('#7FB0F0'), '#7FB0F0');
});

test('la CC tiene la forma de su modelo: barra encima de la foto, banda con el titular, franja, categorías con etiqueta, productos con pie (uno en mosaico), banda centrada y pie azul con tres columnas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-hogaza">/);
  assert.match(p.html, /<header class="barra hg-barra"><div class="hg-barra-in"><a class="hg-logo" href="#inicio"><span class="hg-marca"><span>Horno<\/span><span>Franco<\/span><\/span><span class="hg-marca-giro">Panadería mayorista<\/span><\/a><nav class="hg-nav">/);
  assert.match(p.html, /<section class="hg-hero" id="inicio"><div class="hg-hero-foto">[\s\S]*?<div class="hg-banda"><div class="hg-in hg-banda-g"><h1>Horneado bien, horneado honesto\.<\/h1>[\s\S]*?<figure class="hg-franja">/);
  assert.match(p.html, /<div class="hg-tiles c2"><a class="hg-tile" href="#g-1">[\s\S]*?<span class="hg-chip">Panes<\/span><\/a>/);
  assert.match(p.html, /<div class="hg-grupo" id="g-1"><h3>Panes<\/h3><div class="hg-prods c2 n2"><figure class="hg-prod"><a[^>]*><img[^>]*2\.jpg[^>]*><span class="hg-chip">Favorito<\/span><\/a><figcaption>Hogaza campesina \| 900 g/);
  assert.match(p.html, /<div class="hg-grupo" id="g-2"><h3>Muffins<\/h3><div class="hg-prods mosaico n3">[\s\S]*?<ul class="hg-lista"><li><a[^>]*>Muffin de nuez<\/a><\/li><\/ul>/);
  assert.match(p.html, /<section class="hg-sobre" id="sobre"><div class="hg-banda centro">/);
  assert.match(p.html, /<section class="hg-contacto" id="contacto">[\s\S]*?<h3>Ubicación<\/h3>[\s\S]*?<h3>Menú<\/h3><p><a href="#inicio">Inicio<\/a><\/p>[\s\S]*?<h3>Redes<\/h3>/);
  assert.match(p.html, /family=Crimson\+Pro[\s\S]*?DM\+Mono[\s\S]*?Hanken\+Grotesk/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la CC lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
