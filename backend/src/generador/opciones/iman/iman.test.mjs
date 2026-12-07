import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { cintaIman } from './iman.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1000, alto: 1000, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Runner Azul' }), foto(3, 'foto_producto', { nombre: 'Runner Rosa' }), foto(4, 'foto_producto', { nombre: 'Retro' }), foto(5), foto(6)], equipo: [foto(8, 'foto_equipo', { personas: true })], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Pisa Fuerte', arquetipo: 'tienda', giro_texto: 'Tienda de tenis', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 2020.', testimonios: [{ nombre: 'Fer', texto: 'Increíbles.' }] },
  oferta: { items: [{ nombre: 'Ediciones cortas', precio_o_rango: '$1,900' }, { nombre: 'Restauración', precio_o_rango: '$650' }] },
};
const textos = { variantes: Array(40).fill({ titular: 'Tenis que cuentan algo', subtitulo: 'Sub', cta: 'Pide los tuyos' }), sobre: 'Ediciones cortas.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AE' });

test('la cinta repite las palabras y necesita al menos dos', () => {
  assert.equal(cintaIman(['Uno']), '');
  assert.equal((cintaIman(['Uno', 'Dos']).match(/<span>Uno<\/span>/g) || []).length, 3);
});

test('la AE sale sola cuando se pide, con la forma de su modelo', () => {
  const ps = gen();
  assert.deepEqual(ps.map((p) => [p.letra, p.layout, p.nombre]), [['AE', 'iman', 'Imán']]);
  const { html } = ps[0];
  assert.match(html, /<body class="l-iman">/);
  assert.match(html, /<h1>Pisa Fuerte<\/h1>/);
  assert.ok((html.match(/class="im-iman i\d"/g) || []).length >= 2);
  assert.match(html, /class="im-cinta"/);
  assert.match(html, /class="im-franja im-franja-larga"/);
  assert.match(html, /class="im-sobre"/);
  assert.match(html, /family=Unbounded/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});

test('la AE lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
