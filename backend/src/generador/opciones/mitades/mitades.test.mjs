import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { conPuntos } from './mitades.js';
import { vivo } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo') => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}` });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [2, 3, 4, 5, 6, 7].map((n) => foto(n)), equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Muro Norte', arquetipo: 'generico', giro_texto: 'Gimnasio de escalada', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000', horarios: 'Lunes → viernes / 17:00 → 22:00', direccion: { calle: 'Calle 21 #330', colonia: 'Chuburná', ciudad: 'Mérida' } },
  confianza: { historia_corta: 'Desde 2019.', testimonios: [{ nombre: 'Daniela', texto: 'Aprendí rápido.' }] },
  oferta: { items: [{ nombre: 'Día', precio_o_rango: '$120' }, { nombre: 'Mensualidad', precio_o_rango: '$950' }] },
};
const textos = { variantes: Array(40).fill({ titular: 'Menos plática. Más magnesia', subtitulo: 'El muro más grande de Mérida.', cta: 'Reserva' }), sobre: 'Trescientos metros de muro.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AD' });

test('lema con puntos en color y color vivo para las bandas', () => {
  assert.equal(conPuntos('Menos plática. Más magnesia'), 'Menos plática<span class="md-p">.</span> Más magnesia<span class="md-p">.</span>');
  assert.ok(vivo('#FF5B2A')); assert.ok(!vivo('#1A1A1A')); assert.ok(!vivo('#9A9A9A'));
});

test('la AD sale sola cuando se pide, con la forma de su modelo', () => {
  const ps = gen();
  assert.deepEqual(ps.map((p) => [p.letra, p.layout, p.nombre]), [['AD', 'mitades', 'Mitades']]);
  const { html } = ps[0];
  assert.match(html, /<body class="l-mitades">/);
  assert.match(html, /class="md-hero-foto"/);
  assert.match(html, /class="md-banda md-frase"/);
  assert.ok((html.match(/class="md-par md-(izq|der)"/g) || []).length >= 2);
  assert.match(html, /class="md-precios"><li><b>\$120<\/b><small>Día<\/small>/);
  assert.match(html, /class="md-dir"/);
  assert.match(html, /family=Jost/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
});

test('la AD lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
