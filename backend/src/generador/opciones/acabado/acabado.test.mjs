import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_local'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6, 'foto_producto', { nombre: 'Muro en chukum · Santa Lucía' }), foto(7, 'foto_producto', { nombre: 'Cocina laqueada · Temozón' })], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Cal y Muro', arquetipo: 'oficios', giro_texto: 'Pintura y acabados decorativos', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219991237788', email: 'hola@calymuro.mx' },
  zona: { cobertura: ['Centro', 'Itzimná', 'Altabrisa'] },
  confianza: { historia_corta: 'Desde 2018.', cifras: ['Desde 2018', 'Garantía por escrito'], testimonios: [{ nombre: 'Daniela', texto: 'Quedó impecable.' }] },
  oferta: { items: [{ nombre: 'Chukum', descripcion_corta: 'El acabado maya a la cal.' }, { nombre: 'Estuco veneciano' }, { nombre: 'Tapiz' }], proceso_pasos: ['Visita\nVemos tu espacio.', 'Aplicación\nA mano.', 'Revisión\nContigo.'] },
};
const textos = { variantes: Array(40).fill({ titular: 'Muros que hacen que una casa se sienta terminada', subtitulo: 'Aplicado a mano.', cta: 'Agenda tu visita' }), sobre: 'Aprendió el oficio a los catorce años.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AP' });

test('la AP sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AP', 'acabado', 'Acabado']]);
});

test('la AP tiene la forma de su modelo: portada con cursiva, tarjetas de servicios, carrusel, vidrio esmerilado y pie azul', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-acabado">/);
  assert.match(p.html, /<h1>Muros que hacen que una casa se sienta <em>terminada<\/em><\/h1>/);
  assert.match(p.html, /class="ac-franja">Desde 2018 · Garantía por escrito</);
  assert.match(p.html, /class="ac-tarjeta[^"]*"[^>]*>[\s\S]*?<b>Chukum<\/b><span>El acabado maya a la cal.<\/span>/);
  assert.match(p.html, /class="ac-invita"/);
  assert.match(p.html, /id="trabajo"><h2 class="ac-oculto">[\s\S]*class="galeria g-car"[\s\S]*Muro en chukum/);
  assert.match(p.html, /class="ac-zona"[\s\S]*<li>Itzimná<\/li>/);
  assert.match(p.html, /class="ac-vidrio"/);
  assert.match(p.html, /class="ac-contacto" id="contacto"[\s\S]*999 123 7788/);
  assert.match(p.html, /family=Geist/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AP lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
