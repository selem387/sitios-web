import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6), foto(7, 'foto_producto', { nombre: 'Residencia en Temozón' }), foto(8, 'foto_producto', { nombre: 'Townhouses en Montebello' }), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Casa Norte Constructora', arquetipo: 'oficios', giro_texto: 'Constructora de casas', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219997654321', email: 'hola@casanorte.mx', direccion: 'Calle 20 #112, Mérida', redes: { instagram: 'casanorte.mid' } },
  confianza: { historia_corta: 'Buena gente construyendo casas.', cifras: ['+60 casas'], testimonios: [{ nombre: 'Arq. Daniel Sosa · Director', texto: 'Fundé Casa Norte para cambiar eso.' }, { nombre: 'Fernanda', texto: 'Quedamos muy contentos.' }] },
  oferta: { items: [{ nombre: 'Casas a la medida' }, { nombre: 'Demolición y casa nueva' }, { nombre: 'Townhouses' }], proceso_pasos: ['Conocernos\nPlaticamos.', 'Diseño\nPlanos.', 'Obra\nAvances.'] },
};
const textos = { variantes: Array(45).fill({ titular: 'Casas a la medida en el norte de Mérida', subtitulo: 'Trato personal.', cta: 'Empieza tu obra' }), sobre: 'Nuestra pasión por construir.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AX' });

test('la AX sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AX', 'bloque', 'Bloque']]);
});

test('la AX tiene la forma de su modelo: logotipo de dos renglones, foto enmarcada, sello, carrusel, lista numerada, bandas y cita', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-bloque">/);
  assert.match(p.html, /<span class="bq-logo " style="--l:\d+"><span>Casa Norte<\/span><span>Constructora<sup>&#8482;<\/sup><\/span><\/span>/);
  assert.match(p.html, /class="bq-marco"><figure>[\s\S]*?<h1><b>Casas a la medida<\/b> <span>en el norte de Mérida<\/span><\/h1>/);
  assert.match(p.html, /<svg class="bq-sello"[\s\S]*?CASA NORTE CONSTRUCTORA/);
  assert.match(p.html, /class="bq-proyectos" id="trabajo"[\s\S]*?Residencia \| <b>Temozón<\/b>/);
  assert.match(p.html, /class="bq-sv[^"]*" id="servicios"[\s\S]*?<sup>3<\/sup><span><b>Townhouses<\/b>/);
  assert.match(p.html, /class="bq-res" id="resenas"[\s\S]*?Quedamos muy contentos/);
  assert.match(p.html, /class="bq-cita[^"]*"[\s\S]*?Fundé Casa Norte/);
  assert.match(p.html, /<footer class="bq-pie">/);
  assert.match(p.html, /family=Inter\+Tight/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AX lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
