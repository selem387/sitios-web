import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, renglones } from './silueta.js';
import { azul, cielo } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2), foto(3, 'foto_producto', { nombre: 'Consultorio 1' }), foto(4), foto(5), foto(6), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Clínica Dental Altabrisa', arquetipo: 'clinica', subtipo: 'dental', giro_texto: 'Odontología integral', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219992417763', email: 'hola@altabrisa.mx', horarios: 'Lunes a viernes 8:00–18:00; Sábados 9:00–14:00', direccion: 'Calle 20 #301, Mérida' },
  confianza: { historia_corta: 'Odontología integral.', fundador: { nombre: 'Dra. Regina Peniche', rol: 'Directora clínica' }, testimonios: [{ nombre: 'Daniela M.', texto: 'Muy amables.' }, { nombre: 'Cynthia E.', texto: 'Cero espera.' }] },
  oferta: { items: [{ nombre: 'Excelencia clínica', descripcion_corta: 'Planes a tu medida' }, { nombre: 'Tecnología de punta' }], proceso_pasos: ['Agenda\nPor WhatsApp.', 'Diagnóstico\nDigital.', 'Plan\nPor escrito.'] },
  faq: [{ pregunta: '¿Atienden sábados?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(56).fill({ titular: 'Tu mejor sonrisa, con la mejor tecnología.', subtitulo: 'Odontología integral.', cta: 'Agenda una cita' }), sobre: 'Nos enfocamos en darte la mejor atención, a tu ritmo.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BL' });

test('la BL sale sola cuando se pide, con su letra y su nombre; teléfono, renglones del logotipo y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BL', 'silueta', 'Silueta']]);
  assert.equal(telefono('5219992417763'), '999.241.7763');
  assert.deepEqual(renglones('Clínica Dental Altabrisa'), ['Clínica', 'Dental', 'Altabrisa']);
  assert.deepEqual(renglones('Consultorio de la Dra. Peniche Ruiz'), ['Consultorio de la', 'Dra.', 'Peniche Ruiz']);
  assert.equal(azul('#777777'), '#1B66C4');
  assert.equal(cielo('#777777'), '#DDEEFB');
});

test('la BL tiene la forma de su modelo: ilustración con caja del logotipo, texto centrado, opiniones, franjas, ventajas con íconos y pie oscuro', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-silueta">/);
  assert.match(p.html, /<section class="sl-hero" id="inicio"><svg class="sl-ciudad"[\s\S]*?<a class="sl-caja" href="#inicio"><span class="sl-marca"><span>Clínica<\/span><span>Dental<\/span><span>Altabrisa<\/span><\/span><\/a><div class="sl-hero-txt"><h1>Tu mejor sonrisa, con la mejor tecnología\.<\/h1>/);
  assert.match(p.html, /<section class="sl-intro" id="sobre">[\s\S]*?<ul class="sl-esp"><li>Excelencia clínica<\/li><li>Tecnología de punta<\/li><\/ul>/);
  assert.match(p.html, /<section class="sl-res" id="resenas">[\s\S]*?<div class="sl-ops n2"><blockquote class="sl-op"><span class="sl-estrellas"/);
  assert.match(p.html, /<figure class="sl-banda"><img src="https:\/\/x\/1\.jpg"[\s\S]*?<section class="sl-sv" id="servicios">[\s\S]*?<svg class="sl-icono"[\s\S]*?<figure class="sl-banda quien"><img src="https:\/\/x\/20\.jpg"[^>]*><figcaption>Dra\. Regina Peniche, directora clínica<\/figcaption>/);
  assert.match(p.html, /<section class="sl-contacto" id="contacto">[\s\S]*?<div class="sl-cols n3"><div><h3>Horario<\/h3>/);
  assert.match(p.html, /<header class="barra sl-barra">[\s\S]*?<a class="sl-boton"/);
  assert.match(p.html, /family=Playfair\+Display/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BL lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
