import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { dosRenglones } from './destilado.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Clásico' }), foto(3, 'foto_producto', { nombre: 'Con coco' }), foto(4), foto(5)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Frío Lento', arquetipo: 'tienda', giro_texto: 'Café cold brew', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2021.', cifras: ['Sin azúcar', 'Sin relleno'], testimonios: [{ nombre: 'Rafa', texto: 'Lo mejor.' }] },
  oferta: { items: [{ nombre: 'Botella', precio_o_rango: '$65' }] },
};
const textos = { variantes: Array(40).fill({ titular: 'Café frío que rompe el molde', subtitulo: 'Le quitamos al café todo lo que sobra.', cta: 'Esto no es café para todos' }), sobre: 'Cold brew con convicción.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AF' });

test('el titular se parte en dos renglones', () => {
  assert.deepEqual(dosRenglones('Café frío que rompe el molde'), ['Café frío que', 'rompe el molde']);
  assert.deepEqual(dosRenglones('Hola mundo'), ['Hola mundo', '']);
});

test('la AF sale sola cuando se pide, con la forma de su modelo', () => {
  const ps = gen();
  assert.deepEqual(ps.map((p) => [p.letra, p.layout, p.nombre]), [['AF', 'destilado', 'Destilado']]);
  const { html } = ps[0];
  assert.match(html, /<body class="l-destilado">/);
  assert.match(html, /<h1 class="ds-titular">Café frío que<br><span>rompe el molde<\/span><\/h1>/);
  assert.match(html, /class="ds-titular ds-foto" style="background-image:url\('https:\/\/x\/1.jpg'\)"/);
  assert.match(html, /class="ds-sello ds-s1"[\s\S]*Sin azúcar/);
  assert.match(html, /class="ds-piso" id="trabajo"[\s\S]*<figcaption>Clásico<\/figcaption>/);
  assert.match(html, /family=Saira\+Extra\+Condensed/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});

test('la AF lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
