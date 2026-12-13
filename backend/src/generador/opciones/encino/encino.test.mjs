import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, dosRenglones } from './encino.js';
import { cafe } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Habitación Encino' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Los Encinos', arquetipo: 'turismo', subtipo: 'hotel', giro_texto: 'Casa de huéspedes', ciudad: 'Tapalpa' },
  contacto: { whatsapp: '5213434320115', email: 'hola@losencinos.mx', horarios: 'Check-in desde las 15:00', direccion: 'Camino a Las Piedrotas km 2, Tapalpa', redes: { instagram: 'losencinos' } },
  confianza: { historia_corta: 'Un lugar pensado en comunión con el bosque', testimonios: [{ nombre: 'Ana y Rodrigo', texto: 'Un lugar para bajar el ritmo.' }] },
  oferta: { diferenciador: 'El bosque es lo que escapa a la prisa del mundo.', items: [{ nombre: 'Habitación Encino', descripcion_corta: 'Cama king', precio: '$2,400' }, { nombre: 'Suite Terraza' }], proceso_pasos: ['Escríbenos\nFechas.', 'Aparta\nAnticipo.', 'Llega\nCafé.'] },
  faq: [{ pregunta: '¿Incluye desayuno?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(71).fill({ titular: 'En el rumor de los encinos, una pausa de calma.', subtitulo: 'Casa de huéspedes.', cta: 'Reservar' }), sobre: 'Una casa elegante y sin tiempo.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CA' });

test('la CA sale sola cuando se pide, con su letra y su nombre; teléfono, renglones del nombre y color', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['CA', 'encino', 'Encino']]);
  assert.equal(telefono('5213434320115'), '+52 343 432 0115');
  assert.deepEqual(dosRenglones('Les Grands Chênes'), ['Les Grands', 'Chênes']);
  assert.deepEqual(dosRenglones('Los Encinos'), ['Los', 'Encinos']);
  assert.equal(cafe('#999999'), '#704E32');
});

test('la CA tiene la forma de su modelo: menú de máquina con raya, círculo fijo para reservar, el nombre en dos renglones, la foto con la frase, el dibujo con su pie, la casa, las habitaciones y el pie carbón', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-encino">/);
  assert.match(p.html, /<header class="barra ec-barra"><div class="ec-barra-in"><nav class="ec-nav">[\s\S]*?<a class="ec-circulo fijo"[^>]*>Reservar<\/a><\/header>/);
  assert.match(p.html, /<section class="ec-hero" id="inicio"><div class="ec-cab"><p class="ec-maq ec-frase-chica">Casa de huéspedes en Tapalpa<\/p><p class="ec-nombre" aria-hidden="true"><span>Los<\/span><span>Encinos<\/span><\/p>[\s\S]*?<h1>En el rumor de los encinos, una pausa de calma\.<\/h1>/);
  assert.match(p.html, /<section class="ec-bosque">[\s\S]*?<span class="ec-fig-pie" aria-hidden="true">Fig\. 1 · Hoja de encino<\/span>/);
  assert.match(p.html, /<section class="ec-sobre" id="sobre">[\s\S]*?<p class="ec-frase">Un lugar pensado en comunión con el bosque<\/p>/);
  assert.match(p.html, /<section class="ec-sv" id="servicios">[\s\S]*?<ol class="ec-cuartos"><li><span class="ec-maq">01<\/span><h3>Habitación Encino<\/h3>/);
  assert.match(p.html, /<section class="ec-contacto" id="contacto">[\s\S]*?<p class="ec-nombre claro" aria-hidden="true">/);
  assert.match(p.html, /family=Courier\+Prime[\s\S]*?EB\+Garamond[\s\S]*?IBM\+Plex\+Sans/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la CA lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});

test('con logo del cliente, la CA lo pone a la izquierda de la barra y no deja material sin usar', () => {
  const conLogo = { ...mat, logo: { url: 'https://x/logo.png', ancho: 600, alto: 600, alt: 'Los Encinos', mono: false, clave: 'logo' } };
  const [p] = paginasGenerales({ brief, mat: conLogo, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CA' });
  assert.match(p.html, /<header class="barra ec-barra con-logo"><div class="ec-barra-in"><a class="ec-logo" href="#inicio"[^>]*><img class="logo" src="https:\/\/x\/logo\.png"/);
  assert.deepEqual(validarMaterial(p.html, conLogo).filter((f) => f.clave === 'logo'), []);
});
