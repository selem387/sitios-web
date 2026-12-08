import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(12, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6), foto(7, 'foto_producto', { nombre: 'Cocina en Temozón' }), foto(8, 'foto_producto', { nombre: 'Libreros de nogal' }), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Taller Ceiba', arquetipo: 'oficios', giro_texto: 'Carpintería y ebanistería', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219991239876', email: 'hola@tallerceiba.mx', direccion: 'Calle 72 #455, Centro, Mérida', redes: { instagram: 'tallerceiba' } },
  confianza: { historia_corta: 'Desde 1972.', fundador: { nombre: 'Anselmo Chí', rol: 'Fundador' }, cifras: ['Desde 1972', '+900 cocinas entregadas'], testimonios: [{ nombre: 'Mariana · Google', texto: 'Cada cajón cierra como el primer día.' }] },
  oferta: { items: [{ nombre: 'Cocinas a la medida', descripcion_corta: 'En maderas finas' }, { nombre: 'Carpintería arquitectónica' }, { nombre: 'Restauración' }], proceso_pasos: ['Visita\nMedimos.', 'Diseño\nPlanos.', 'Taller\nA mano.'] },
};
const textos = { variantes: Array(45).fill({ titular: 'Carpintería y ebanistería desde 1972.', subtitulo: 'Muebles para toda la vida.', cta: 'Escríbenos' }), sobre: 'Fundado en 1972 por don Anselmo.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AW' });

test('la AW sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AW', 'oficio', 'Oficio']]);
});

test('la AW tiene la forma de su modelo: nombre enorme, fichas dispersas con [Más], párrafo en columnas, banda y pie', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-oficio">/);
  assert.match(p.html, /<a class="of-b-l" href="#contacto">Contacto<\/a>[\s\S]*?<details class="of-menu"><summary>Menú<\/summary>/);
  assert.match(p.html, /<p class="of-gigante" style="--n:12">Taller Ceiba<\/p>/);
  assert.match(p.html, /class="of-ficha f-intro"><div class="of-ficha-cab"><h1 class="of-t">Carpintería y ebanistería desde 1972.<\/h1><a class="of-mas" href="#sobre">\[Más\]<\/a>/);
  assert.match(p.html, /id="servicios"[\s\S]*?<h3 class="of-t">Cocinas a la medida<\/h3>[\s\S]*?\[Cotizar\]/);
  assert.match(p.html, /id="trabajo"[\s\S]*?Cocina en Temozón/);
  assert.match(p.html, /id="sobre"[\s\S]*?f-sobre[\s\S]*?class="of-cols"><li><span>Desde<\/span><b>1972<\/b>/);
  assert.match(p.html, /class="of-contacto" id="contacto"><div class="of-banda"><figure class="of-banda-foto">/);
  assert.match(p.html, /<footer class="of-pie">[\s\S]*?Con oficio desde 1972/);
  assert.match(p.html, /family=Newsreader/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AW lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
