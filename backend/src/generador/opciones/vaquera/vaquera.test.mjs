import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, conOvalo } from './vaquera.js';
import { naranja } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4, 'foto_producto', { nombre: 'Terapia manual' }), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Brío Fisioterapia', arquetipo: 'clinica', subtipo: 'fisioterapia', giro_texto: 'Fisioterapia y rehabilitación', ciudad: 'Hermosillo' },
  contacto: { whatsapp: '5216622138841', email: 'hola@brio.mx', horarios: 'Lunes a viernes 7:00–19:00', direccion: 'Blvd. Kino 905, Hermosillo', redes: { instagram: 'briofisio' } },
  confianza: { historia_corta: 'Fisioterapeuta y mamá de dos.', cifras: ['Vive con fuerza'], fundador: { nombre: 'Lic. Ximena Durazo', rol: 'Fisioterapeuta' }, testimonios: [{ nombre: 'Mariana G.', texto: 'Volví a cabalgar.' }] },
  oferta: { items: [{ nombre: 'Prehabilitación', descripcion_corta: 'Antes de tu cirugía' }, { nombre: 'Evaluación' }, { nombre: 'Tratamiento' }], proceso_pasos: ['Agenda\nPor WhatsApp.', 'Evaluación\nSin prisas.', 'Plan\nPor escrito.'] },
  faq: [{ pregunta: '¿Atienden hombres?', respuesta: 'Pregúntanos.' }],
};
const textos = { variantes: Array(57).fill({ titular: 'Fisioterapia personalizada para mujeres', subtitulo: 'Recupera tu fuerza.', cta: 'Agenda tu sesión' }), sobre: 'Te acompañamos en cada etapa de tu recuperación.\n\nCombinamos terapia manual y movimiento.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BM' });

test('la BM sale sola cuando se pide, con su letra y su nombre; teléfono, óvalo y naranja', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BM', 'vaquera', 'Vaquera']]);
  assert.equal(telefono('5216622138841'), '662-213-8841');
  assert.equal(conOvalo('Lo más bonito'), 'Lo más <span class="vq-ovalo">bonito</span>');
  assert.equal(conOvalo('Agenda tu sesión', 'sesión'), 'Agenda tu <span class="vq-ovalo">sesión</span>');
  assert.equal(naranja('#808080'), '#B4410F');
});

test('la BM tiene la forma de su modelo: titular con óvalo entre dos fotos, cintas, banda con nombre en contorno, íconos, arco, galería mostaza y pie olivo', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-vaquera">/);
  assert.match(p.html, /<section class="vq-hero" id="inicio"><div class="vq-hf izq"><figure>[\s\S]*?<svg class="vq-sello"[\s\S]*?<h1><span class="vq-ovalo">Fisioterapia<\/span> personalizada para mujeres<\/h1>[\s\S]*?<div class="vq-hf der">/);
  assert.match(p.html, /<div class="vq-cinta mostaza" role="marquee"/);
  assert.match(p.html, /<section class="vq-sobre" id="sobre"><div class="vq-in"><p class="vq-enorme" aria-hidden="true" style="--l:12"><span>Brío<\/span><span>Fisioterapia<\/span><\/p>[\s\S]*?<h2>Te acompañamos en cada etapa de tu recuperación\.<\/h2><p class="vq-p">Combinamos/);
  assert.match(p.html, /<section class="vq-sv" id="servicios">[\s\S]*?<span class="vq-circ"><svg/);
  assert.match(p.html, /<section class="vq-quien" id="equipo">[\s\S]*?<div class="vq-arco"><figure><img src="https:\/\/x\/20\.jpg"[\s\S]*?<span class="vq-ovalo">Lic\. Ximena Durazo<\/span>/);
  assert.match(p.html, /<div class="vq-cinta naranja"[\s\S]*?id="faq"/);
  assert.match(p.html, /<section class="vq-trabajo" id="trabajo"><div class="vq-in"><h2 class="vq-contorno">/);
  assert.match(p.html, /<section class="vq-llamado">[\s\S]*?<div class="vq-cinta oxido"[\s\S]*?<section class="vq-contacto" id="contacto">[\s\S]*?aria-label="Instagram"><svg/);
  assert.match(p.html, /family=Righteous/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BM lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
