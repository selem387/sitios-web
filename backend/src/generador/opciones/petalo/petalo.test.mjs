import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { cifra, telefono } from './petalo.js';
import { rosa } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3, 'foto_producto', { nombre: 'Consultorio' }), foto(4), foto(5), foto(6)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Consultorio Lucía Ancona', arquetipo: 'clinica', subtipo: 'medica', giro_texto: 'Ginecología y obstetricia', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219991457732', email: 'citas@ancona.mx', horarios: 'Lunes a viernes 9:00–14:00; Sábados 9:00–13:00', direccion: 'Calle 7 #315, Mérida', redes: { instagram: 'ancona' } },
  confianza: { historia_corta: 'Ginecóloga.', cifras: ['12 años de experiencia', '+3,000 pacientes', 'Trato cercano'], fundador: { nombre: 'Dra. Lucía Ancona', rol: 'Ginecóloga' }, testimonios: [{ nombre: 'Paola', texto: 'Me sentí acompañada.' }] },
  oferta: { items: [{ nombre: 'Control de embarazo', descripcion_corta: 'Ultrasonidos' }, { nombre: 'Papanicolaou' }], proceso_pasos: ['Agenda\nPor WhatsApp.', 'Consulta\nCon calma.', 'Plan\nPor escrito.'] },
  faq: [{ pregunta: '¿Atienden adolescentes?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(54).fill({ titular: 'Ginecología en Mérida, con calma y cercanía', subtitulo: 'Calidad médica y trato humano.', cta: 'Agenda tu cita' }), sobre: 'Lo más importante es que mis pacientes se sientan cómodas.\n\nLa salud de la mujer es algo personal.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BJ' });

test('la BJ sale sola cuando se pide, con su letra y su nombre; cifras, teléfono y rosa', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BJ', 'petalo', 'Pétalo']]);
  assert.deepEqual(cifra('+3,000 pacientes'), { n: '+3,000', t: 'pacientes' });
  assert.equal(telefono('5219991457732'), '999 145 7732');
  assert.equal(rosa('#777777'), '#D48F94');
  assert.match(rosa('#A86A70'), /^#D[0-9A-F]{5}$/);
});

test('la BJ tiene la forma de su modelo: barra con círculos, portada con dos fotos encimadas, cinta que corre, cita de la doctora, lista con círculos, tarjeta rosa del espacio, cifras en tarjeta y mapa', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-petalo">/);
  assert.match(p.html, /<div class="pe-acc"><a class="pe-circulo rosa"/);
  assert.match(p.html, /<h1>Ginecología en Mérida, con calma y cercanía<\/h1>[\s\S]*?<div class="pe-hero-fotos"><figure class="pe-f1">[\s\S]*?<figure class="pe-f2">/);
  assert.match(p.html, /<div class="pe-cinta" role="marquee"[^>]*><div class="pe-cinta-pista" aria-hidden="true"><span><b>Ginecología y obstetricia<\/b><i>en Mérida<\/i><\/span>/);
  assert.match(p.html, /<p class="pe-cita">&ldquo;Lo más importante es que mis pacientes se sientan cómodas\.&rdquo;<\/p>/);
  assert.match(p.html, /<div class="pe-lista"><details><summary><span class="pe-circ"[^>]*><\/span><h3>Control de embarazo<\/h3>/);
  assert.match(p.html, /<div class="pe-portada-esp"><h2 class="pe-tarjeta">/);
  assert.match(p.html, /<ul class="pe-cifras n2"><li><b>12<\/b><span>años de experiencia<\/span>/);
  assert.match(p.html, /<a class="pe-mapa" href="https:\/\/www\.google\.com\/maps\/search\//);
  assert.match(p.html, /family=Cormorant\+Garamond/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BJ lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
