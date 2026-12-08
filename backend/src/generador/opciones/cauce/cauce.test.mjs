import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Baño principal · Temozón' }), foto(7, 'foto_producto', { nombre: 'Calentador · Altabrisa' })], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Cenote del Norte', arquetipo: 'oficios', giro_texto: 'Plomería y gas', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219995550147', email: 'servicio@cenote.mx' },
  confianza: { historia_corta: 'Desde 2009.', cifras: ['Técnicos con licencia', 'Desde 2009'], testimonios: [{ nombre: 'Patricia', texto: 'Llegaron a tiempo.' }] },
  oferta: { items: [{ nombre: 'Para constructoras', descripcion_corta: 'Un solo equipo.' }, { nombre: 'Para tu casa' }, { nombre: 'Calentadores' }], proceso_pasos: ['Plomería\nA la medida.', 'Gas\nCon dictamen.', 'Urgencias\nA toda hora.'] },
  faq: [{ pregunta: '¿Cobran la visita?', respuesta: 'No.' }],
};
const textos = { variantes: Array(40).fill({ titular: 'Plomería Cenote del Norte', subtitulo: 'Instalaciones desde 2009.', cta: 'Pide una visita' }), sobre: 'Empezamos en 2009.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AQ' });

test('la AQ sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AQ', 'cauce', 'Cauce']]);
});

test('la AQ tiene la forma de su modelo: foto con la forma del logo, testimonio, tarjetas, banda de credenciales, mostaza y nombre gigante', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-cauce">/);
  assert.match(p.html, /class="cc-hero-foto"/);
  assert.match(p.html, /<h1[^>]*><span>Plomería<\/span><span class="b">Cenote del Norte<\/span><\/h1>/);
  assert.match(p.html, /class="cc-tes"><blockquote>[\s\S]*Llegaron a tiempo/);
  assert.match(p.html, /class="cc-tj"><span class="cc-ico"[\s\S]*?<h3>Para constructoras<\/h3><p>Un solo equipo.<\/p>/);
  assert.match(p.html, /class="cc-cred"[\s\S]*Técnicos con licencia/);
  assert.match(p.html, /class="cc-proceso" id="proceso"[\s\S]*<h3>Urgencias<\/h3>/);
  assert.match(p.html, /id="faq"[\s\S]*class="cc-mas"/);
  assert.match(p.html, /class="cc-gigante"[\s\S]*Cenote del Norte/);
  assert.match(p.html, /family=Plus\+Jakarta\+Sans/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AQ lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
