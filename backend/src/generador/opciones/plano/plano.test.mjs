import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, resaltar, primeraOracion } from './plano.js';
import { claro } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Casa Los Robles' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Huerta Arquitectura', arquetipo: 'servicios', subtipo: 'arquitectura_construccion', giro_texto: 'Estudio de arquitectura', ciudad: 'Guadalajara' },
  contacto: { whatsapp: '5213336152290', email: 'estudio@huerta.mx', horarios: 'Lunes a viernes 9:00–18:00', direccion: 'Calle Lerdo de Tejada 2418, Guadalajara' },
  confianza: { fundador: { nombre: 'Arq. Lucía Huerta', rol: 'Directora' }, testimonios: [{ nombre: 'Familia Orozco', texto: 'Nos entendieron.' }] },
  oferta: { diferenciador: 'Eleva tu forma de vivir con un diseño hecho a tu medida. Del terreno a la entrega.', items: [{ nombre: 'Arquitectura residencial', descripcion_corta: 'Casas nuevas' }, { nombre: 'Interiorismo' }], proceso_pasos: ['Conocernos\nVisita.', 'Diseño\nRenders.', 'Obra\nEntrega.'] },
  faq: [{ pregunta: '¿Trabajan fuera?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(66).fill({ titular: 'Huerta es un estudio de diseño residencial.', subtitulo: 'Diseñamos casas completas.', cta: 'Platiquemos de tu proyecto' }), sobre: 'Somos un estudio pequeño.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BV' });

test('la BV sale sola cuando se pide, con su letra y su nombre; teléfono, resaltado, primera oración y color', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BV', 'plano', 'Plano']]);
  assert.equal(telefono('5213336152290'), '33 3615 2290');
  assert.equal(resaltar('Eleva tu forma de vivir con un diseño hecho a tu medida.'), 'Eleva tu forma de vivir con un diseño hecho <b>a tu medida.</b>');
  assert.equal(primeraOracion('La Arq. Huerta diseña. Y más.'), 'La Arq. Huerta diseña.');
  assert.equal(claro('#777777'), '#D9C7A7');
  assert.match(claro('#1F4D3A'), /^#[0-9A-F]{6}$/);
});

test('la BV tiene la forma de su modelo: barra con logotipo ancho y tres rayas, portada solo foto, párrafo centrado, fila de proyectos, invitación resaltada y pie con el logotipo enorme', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-plano">/);
  assert.match(p.html, /<header class="barra pn-barra">[\s\S]*?<span class="pn-marca"><b>HUERTA ARQUITECTURA<\/b>[\s\S]*?<details class="pn-menu">/);
  assert.match(p.html, /<section class="pn-hero" id="inicio"><figure class="pn-hero-foto"><img src="https:\/\/x\/1\.jpg"/);
  assert.match(p.html, /<section class="pn-intro" id="presentacion"><div class="pn-in"><h1><span>Huerta es un estudio de diseño residencial\.<\/span> Diseñamos casas completas\.<\/h1>/);
  assert.match(p.html, /<section class="pn-trabajo" id="trabajo">[\s\S]*?<div class="pn-fila" tabindex="0"><figure><a[^>]*><img src="https:\/\/x\/2\.jpg"[\s\S]*?<b>Casa Los Robles<\/b><span>Guadalajara<\/span>/);
  assert.match(p.html, /<p class="pn-frase">Eleva tu forma de vivir con un diseño hecho <b>a tu medida\.<\/b><\/p>/);
  assert.match(p.html, /<section class="pn-contacto" id="contacto"><div class="pn-in"><nav class="pn-pie-nav" aria-label="Secciones"><a href="#inicio">Inicio<\/a>[\s\S]*?<p class="pn-enorme" style="--n:12" aria-hidden="true"><span>HUERTA<\/span><span>ARQUITECTURA<\/span>/);
  assert.match(p.html, /family=Inter:wght@200[\s\S]*?Michroma/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BV lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
