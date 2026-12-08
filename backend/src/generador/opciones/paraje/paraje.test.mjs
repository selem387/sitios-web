import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, columnas } from './paraje.js';
import { tinte } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Casa Mirador' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Taller Bosque Arquitectura', arquetipo: 'servicios', subtipo: 'arquitectura_construccion', giro_texto: 'Despacho de arquitectura', ciudad: 'Valle de Bravo' },
  contacto: { whatsapp: '5217261527708', email: 'hola@tallerbosque.mx', horarios: 'Lunes a viernes 9:00–18:00', direccion: 'Calle Independencia 108, Valle de Bravo' },
  confianza: { fundador: { nombre: 'Arq. Tomás Rivas', rol: 'Fundador' }, testimonios: [{ nombre: 'Familia Mondragón', texto: 'La casa parece haber estado ahí.' }] },
  oferta: { items: [{ nombre: 'Casas de descanso', descripcion_corta: 'Del terreno a la obra' }, { nombre: 'Cabañas' }], proceso_pasos: ['Visita\nEl lugar.', 'Proyecto\nPlanos.', 'Obra\nEntrega.'] },
  faq: [{ pregunta: '¿Trabajan fuera?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(68).fill({ titular: 'Espacios hechos con oficio.', subtitulo: 'Arquitectura en Valle de Bravo.', cta: 'Escríbenos' }), sobre: 'Taller Bosque es un despacho de arquitectura.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BX' });

test('la BX sale sola cuando se pide, con su letra y su nombre; teléfono, columnas y tinte', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BX', 'paraje', 'Paraje']]);
  assert.equal(telefono('5217261527708'), '726 152 7708');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 9].map(columnas), [1, 2, 3, 4, 3, 3, 4, 3]);
  assert.equal(tinte('#999999'), '#7A726A');
});

test('la BX tiene la forma de su modelo: nombre espaciado y tres rayitas sobre la foto, frase centrada, proyectos chicos en tres columnas con su nombre al pasar el mouse y pie con ligas chicas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-paraje">/);
  assert.match(p.html, /<header class="barra pj-barra"><div class="pj-barra-in"><a class="pj-logo" href="#inicio"><b>Taller Bosque Arquitectura<\/b><\/a><details class="pj-menu">/);
  assert.match(p.html, /<section class="pj-hero" id="inicio"><figure class="pj-hero-foto"><img src="https:\/\/x\/1\.jpg"/);
  assert.match(p.html, /<section class="pj-trabajo" id="trabajo"><div class="pj-in"><h1 class="pj-frase">Espacios hechos con oficio\.<\/h1>[\s\S]*?<div class="pj-rejilla c\d"><figure><a[^>]*><img src="https:\/\/x\/2\.jpg"[^>]*><figcaption>Casa Mirador<\/figcaption>/);
  assert.match(p.html, /<section class="pj-sobre" id="sobre"><div class="pj-in pj-centro"><figure class="pj-retrato"><img src="https:\/\/x\/20\.jpg"/);
  assert.match(p.html, /<footer class="pj-pie"><div class="pj-in"><nav aria-label="Secciones"><a href="#/);
  assert.match(p.html, /family=Inter:wght@300;400/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BX lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
