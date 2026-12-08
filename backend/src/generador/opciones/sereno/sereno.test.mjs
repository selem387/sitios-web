import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { marcaSereno, telefono } from './sereno.js';
import { azul, claro } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(9, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Alborada Dental', arquetipo: 'clinica', subtipo: 'medica', giro_texto: 'Clínica dental familiar', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219992764410', email: 'citas@alborada.mx', horarios: 'Lunes a viernes 9:00–19:00', direccion: 'Calle 25 #182, Mérida', redes: { instagram: 'alborada' } },
  confianza: { historia_corta: 'Clínica familiar.', cifras: ['Dos revisiones al año'], fundador: { nombre: 'Dra. Mariana Cervera', rol: 'Cirujana dentista' }, testimonios: [{ nombre: 'Rocío', texto: 'Por fin sin miedo al dentista.' }] },
  oferta: { items: [{ nombre: 'Revisiones', descripcion_corta: 'Sin prisas' }, { nombre: 'Atención familiar' }, { nombre: 'Restauración' }], proceso_pasos: ['Un equipo que te cuida\nTe acompañamos.', 'Sin juicios\nEscuchamos.', 'Un espacio que relaja\nComo en casa.'] },
  faq: [{ pregunta: '¿Atienden niños?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(52).fill({ titular: 'Una odontología que va más allá de los dientes', subtitulo: 'Generamos confianza.', cta: 'Agenda tu cita' }), sobre: 'Trabajamos contigo, uno a uno.\n\nAquí nadie te apura.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BH' });

test('la BH sale sola cuando se pide, con su letra y su nombre; logotipo, teléfono y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BH', 'sereno', 'Sereno']]);
  assert.match(marcaSereno({ nombre: 'Alborada Dental', giro: 'Clínica dental familiar', ciudad: 'Mérida' }), /<b>Alborada Dental<\/b><small>CLÍNICA <svg[\s\S]*?<\/svg> FAMILIAR<\/small>/);
  assert.match(marcaSereno({ nombre: 'Clínica Dental', giro: 'Clínica dental', ciudad: 'Mérida' }), /<small><svg[\s\S]*?<\/svg> MÉRIDA<\/small>/);
  assert.equal(telefono('5219992764410'), '(999) 276 4410');
  assert.equal(azul('#888888'), '#4F7C99');
  assert.match(claro('#4F7C99'), /^#[0-9A-F]{6}$/);
});

test('la BH tiene la forma de su modelo: portada partida, menú fijo, cinta, sello que gira con cita manuscrita, banda de cita, servicios con íconos de diente, cierre con frase manuscrita y pie azul', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-sereno">/);
  assert.match(p.html, /<details class="se-menu"><summary><span class="se-menu-t">Menú<\/span>/);
  assert.match(p.html, /<section class="se-hero" id="inicio"><div class="se-hero-txt"><h1>Una odontología que va más allá de los dientes<\/h1><p class="se-frase">Generamos confianza\.<\/p>/);
  assert.match(p.html, /<a class="se-cinta"[^>]*><span>Dos revisiones al año<\/span>/);
  assert.match(p.html, /<div class="se-sobre-foto"><figure>[\s\S]*?<span class="se-sello"[\s\S]*?<textPath[^>]*>ALBORADA DENTAL • MÉRIDA • <\/textPath>[\s\S]*?<p class="se-cita">&ldquo;Trabajamos contigo, uno a uno\.&rdquo;<\/p><p class="se-firma">&ndash; Dra\. Mariana Cervera, Cirujana dentista<\/p>/);
  assert.match(p.html, /<section class="se-banda"><figure class="se-banda-foto">[\s\S]*?<span class="se-man">Agenda tu<\/span><span class="se-esp-g">CITA<\/span>/);
  assert.match(p.html, /<section class="se-sv" id="servicios">[\s\S]*?<ul class="se-cols se-sv-lista"><li><a[^>]*><svg/);
  assert.match(p.html, /<h2 class="se-man-g">¡Ven a visitarnos!<\/h2>/);
  assert.match(p.html, /<nav class="se-pie-nav"><a href="#/);
  assert.match(p.html, /family=Sacramento/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BH lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
