import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_producto', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 1200, alt: `Foto ${n}`, nombre: `Producto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1, 'foto_trabajo'), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4)], equipo: [], local: [foto(5, 'foto_local')], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Barro de Ticul', arquetipo: 'tienda', giro_texto: 'Cerámica', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000' },
  confianza: { historia_corta: 'Desde 1978.', testimonios: [{ nombre: 'Ana', texto: 'Muy bonitas.' }] },
  oferta: { promocion_actual: 'Envío gratis', items: [{ nombre: 'Tazas', precio_o_rango: '$180' }] },
};
const textos = { variantes: Array(30).fill({ titular: 'Barro hecho a mano', subtitulo: 'Sub', cta: 'Haz tu pedido' }), sobre: 'Taller familiar.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'V' });

test('la V sale solo cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['V', 'isla', 'Isla']]);
});

test('la V tiene la forma de su modelo: aviso arriba, portada partida en banda, vitrina con manchas, pie con menú', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-isla"><div class="hp-aviso">Envío gratis<\/div>/);
  assert.match(p.html, /class="hp-banda hp-hero"/);
  assert.match(p.html, /class="sec hp-vitrina" id="trabajo"/);
  assert.equal((p.html.match(/class="hp-prod"/g) || []).length >= 3, true);
  assert.match(p.html, /<h3>Producto 2<\/h3>/);
  assert.match(p.html, /<footer><nav class="hp-pie-nav">/);
  assert.match(p.html, /family=Outfit/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la V lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
