import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, iniciales, partesNombre } from './rizo.js';
import { tinta, oro } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Cabello' }), foto(3, 'foto_producto', { nombre: 'Uñas' }), foto(4), foto(5), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Salón Jacaranda', arquetipo: 'generico', subtipo: 'generico', giro_texto: 'Salón de belleza', ciudad: 'Querétaro' },
  contacto: { whatsapp: '5214422135580', email: 'citas@jacaranda.mx', horarios: 'Martes a sábado 10:00–20:00', direccion: 'Calle 16 de Septiembre 42, Querétaro', redes: { instagram: 'salonjacaranda' } },
  confianza: { historia_corta: 'El estilo que quieres', testimonios: [{ nombre: 'Fernanda R.', texto: 'El mejor color.' }, { nombre: 'Mónica S.', texto: 'Mi facial favorito.' }] },
  oferta: { items: [{ grupo: 'Cabello', nombre: 'Corte de dama', precio: '$450' }, { grupo: 'Cabello', nombre: 'Peinado', precio: '$650' }, { nombre: 'Uñas', descripcion_corta: 'Manicure con gel', precio: '$380' }], proceso_pasos: ['Escríbenos\nTe recomendamos.', 'Aparta\nTe confirmamos.', 'Disfruta\nCon café.'] },
  faq: [{ pregunta: '¿Necesito cita?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(65).fill({ titular: 'Un salón con la esencia del Centro', subtitulo: 'Estilistas independientes.', cta: 'Agenda tu cita' }), sobre: 'Nuestro equipo ofrece servicios a la medida.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BU' });

test('la BU sale sola cuando se pide, con su letra y su nombre; teléfono, iniciales, logotipo y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BU', 'rizo', 'Rizo']]);
  assert.equal(telefono('5214422135580'), '442-213-5580');
  assert.equal(iniciales('Salón Jacaranda'), 'SJ');
  assert.deepEqual(partesNombre('Salón Jacaranda Estudio'), { firma: 'Salón', resto: 'Jacaranda Estudio' });
  assert.equal(tinta('#808080'), '#8A6A2E');
  assert.equal(oro('#808080'), '#B4914D');
  assert.match(oro('#5B1F4A'), /^#[0-9A-F]{6}$/);
});

test('la BU tiene la forma de su modelo: menú con rayitas, portada con el logotipo en firma, sello con el titular, cuadros de foto con la cita en medio, carta de precios y pie del color de la marca', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-rizo">/);
  assert.match(p.html, /<header class="barra rz-barra">[\s\S]*?<nav class="rz-nav"><a href="#[^"]+">[^<]+<\/a><i aria-hidden="true">\|<\/i>/);
  assert.match(p.html, /<section class="rz-hero" id="inicio"><figure class="rz-hero-foto"><img src="https:\/\/x\/1\.jpg"[^>]*><\/figure><p class="rz-hero-logo"><span class="rz-logo-t lt-grande" style="--n:5"><span class="rz-firma">Salón<\/span><span class="rz-resto">Jacaranda<\/span>/);
  assert.match(p.html, /<section class="rz-intro" id="sobre"><div class="rz-in rz-centro"><svg class="rz-sello"[\s\S]*?<h1>Un salón con la esencia del Centro<\/h1>/);
  assert.match(p.html, /<div class="rz-in rz-cuadros c3"><a class="rz-cuadro"[^>]*><img src="https:\/\/x\/2\.jpg"[^>]*><span>Cabello<\/span><\/a><a class="rz-cuadro cita"[\s\S]*?<span>Agenda tu cita<\/span>/);
  assert.match(p.html, /<span class="rz-fila"><span>Corte de dama<\/span><i aria-hidden="true"><\/i><b>\$450<\/b>/);
  assert.match(p.html, /<span class="rz-fila"><span>Manicure con gel<\/span>/);
  assert.match(p.html, /<section class="rz-contacto" id="contacto">[\s\S]*?<p class="rz-tel"><a[^>]*>442-213-5580<\/a>[\s\S]*?<nav class="rz-pie-nav" aria-label="Secciones"><a href="#inicio">Inicio<\/a>/);
  assert.match(p.html, /family=Gothic\+A1[\s\S]*?Herr\+Von\+Muellerhoff/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BU lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
