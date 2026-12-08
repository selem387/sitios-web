import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, nombreEnorme } from './toga.js';
import { tinta, claro } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Contratos' }), foto(3), foto(4), foto(5), foto(6)], equipo: [foto(30, 'foto_equipo')], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Ibarra Abogados', arquetipo: 'servicios', subtipo: 'legal', giro_texto: 'Despacho de abogados', ciudad: 'Monterrey' },
  contacto: { whatsapp: '5218183402215', email: 'contacto@ibarra.mx', horarios: 'Lunes a viernes 9:00–19:00', direccion: 'Av. Río Mississippi 236, San Pedro' },
  confianza: { fundador: { nombre: 'Lic. Daniela Ibarra', rol: 'Socia fundadora', credenciales: ['Maestría en Derecho Familiar'] }, testimonios: [{ nombre: 'Familia Treviño', texto: 'Resolvieron la sucesión.' }, { nombre: 'Alejandra G.', texto: 'Muy claros.' }] },
  oferta: { items: [{ nombre: 'Sucesiones', descripcion_corta: 'Testamentos y juicios' }, { nombre: 'Derecho familiar' }], proceso_pasos: ['Consulta\nTu caso.', 'Plan\nPor escrito.', 'Seguimiento\nCada avance.'] },
  faq: [{ pregunta: '¿Atienden en línea?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(64).fill({ titular: 'Ibarra Abogados es un despacho boutique en Monterrey.', subtitulo: 'Asesoría a la medida.', cta: 'Agenda una consulta' }), sobre: 'Somos un equipo pequeño a propósito.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BT' });

test('la BT sale sola cuando se pide, con su letra y su nombre; teléfono, nombre enorme y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BT', 'toga', 'Toga']]);
  assert.equal(telefono('5218183402215'), '81 8340 2215');
  assert.match(nombreEnorme('Ibarra Abogados'), /<span class="tg-recto">IBARRA<\/span><span class="tg-serif">\.abogados<\/span>/);
  assert.match(nombreEnorme('Despacho Jurídico Hernández Villarreal'), /class="tg-nombre dos"/);
  assert.equal(tinta('#808080'), '#B23A28');
  assert.match(claro('#8E1B12'), /^#[0-9A-F]{6}$/);
});

test('la BT tiene la forma de su modelo: píldora del menú, tarjeta blanca con el nombre enorme, franja de foto, filas numeradas con la fila vino del proceso, quién atiende sobre el color vivo y pie con letras', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-toga">/);
  assert.match(p.html, /<header class="barra tg-barra"><details class="tg-menu"><summary aria-label="Menú"><span class="tg-donde">Inicio<\/span>/);
  assert.match(p.html, /<section class="tg-hero" id="inicio"><div class="tg-tarjeta tg-hero-tj">[\s\S]*?<h1>Ibarra Abogados es un despacho boutique en Monterrey\.<\/h1>[\s\S]*?<nav class="tg-nav-hero" aria-label="Secciones"><a href="#/);
  assert.match(p.html, /<p class="tg-nombre" style="--u:[\d.]+" aria-hidden="true">[\s\S]*?<figure class="tg-visual"><img src="https:\/\/x\/1\.jpg"/);
  assert.match(p.html, /<ol class="tg-filas"><li class="tg-fila" style="--k:0"><h3><span>01<\/span>Sucesiones<\/h3>[\s\S]*?<li class="tg-fila oscura" id="proceso" style="--k:2">/);
  assert.match(p.html, /<section class="tg-sobre" id="sobre">[\s\S]*?<p class="tg-tj-n">Lic\. Daniela Ibarra<\/p>[\s\S]*?<img src="https:\/\/x\/20\.jpg"[\s\S]*?<img src="https:\/\/x\/30\.jpg"/);
  assert.match(p.html, /<section class="tg-contacto" id="contacto">[\s\S]*?<p><b>T<\/b><span><a[^>]*>81 8340 2215<\/a>[\s\S]*?<p class="tg-nombre pie"/);
  assert.match(p.html, /family=Inter\+Tight[\s\S]*?Instrument\+Serif/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BT lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
