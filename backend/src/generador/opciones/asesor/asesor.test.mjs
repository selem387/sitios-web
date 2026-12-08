import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { cifra } from './asesor.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_trabajo', { ancho: 1600, alto: 600 }), foto(3, 'foto_producto', { nombre: 'Casa en Cholul' }), foto(4), foto(5), foto(6)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Sofía Peraza', arquetipo: 'inmobiliaria', giro_texto: 'Asesora inmobiliaria', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219993456712', email: 'sofia@sofiaperaza.mx', direccion: 'Calle 20 #300, Mérida', redes: { instagram: 'sofiaperazamx' } },
  confianza: { historia_corta: 'Asesora independiente.', cifras: ['#1 en ventas de su zona', '+350 casas vendidas', 'Trato directo'], testimonios: [{ nombre: 'Laura y Andrés', texto: 'Vendió nuestra casa en seis semanas.' }] },
  oferta: { items: [{ nombre: 'Vender tu casa', descripcion_corta: 'Valuación y promoción' }, { nombre: 'Comprar con calma' }, { nombre: 'Valuación sin costo' }], proceso_pasos: ['Una conversación.\nUna llamada.', 'Un plan.\nQué ofrece tu casa.', 'Un precio.\nDefendible.'] },
  faq: [{ pregunta: '¿Cuánto cobras?', respuesta: 'El 5%.' }],
};
const textos = { variantes: Array(48).fill({ titular: 'Tú me contratas. Tú trabajas conmigo.', subtitulo: 'Asesoro a familias de Mérida.', cta: 'Agenda una llamada' }), sobre: 'Soy asesora independiente.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BD' });

test('la BD sale sola cuando se pide, con su letra y su nombre; las cifras se parten en número y texto', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BD', 'asesor', 'Asesor']]);
  assert.deepEqual(cifra('+350 casas vendidas'), { n: '+350', t: 'casas vendidas' });
  assert.deepEqual(cifra('#1 en ventas'), { n: '#1', t: 'en ventas' });
  assert.equal(cifra('Trato directo'), null);
});

test('la BD tiene la forma de su modelo: titular con remates en renglones, cifras con líneas, sección pálida con íconos, línea de pasos, tarjeta de calificación y cierre sobre foto', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-asesor">/);
  assert.match(p.html, /<p class="as-ante">Asesora inmobiliaria en Mérida<\/p><h1>Tú me contratas\.<br>Tú trabajas conmigo\.<\/h1>/);
  assert.match(p.html, /<section class="as-cifras"><div class="as-in"><ul class="n2"><li><b>#1<\/b><span>en ventas de su zona<\/span>/);
  assert.match(p.html, /<ul class="as-otras"><li>Trato directo<\/li><\/ul>/);
  assert.match(p.html, /<section class="as-palida as-sv" id="servicios">[\s\S]*?<ul class="as-sv-lista n3"><li><a[^>]*><svg/);
  assert.match(p.html, /<ol class="as-linea"><li><h3>Una conversación\.<\/h3>/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<span>Casa en Cholul <svg class="as-fl"/);
  assert.match(p.html, /<a class="as-calif"[^>]*>[\s\S]*?<b>5\.0<i>\/5<\/i><\/b>/);
  assert.match(p.html, /<div class="as-ct-caja"><figure class="as-ct-foto"><img[^>]*src="https:\/\/x\/2\.jpg"/);
  assert.match(p.html, /<footer class="as-pie">/);
  assert.match(p.html, /family=Tinos/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BD lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
