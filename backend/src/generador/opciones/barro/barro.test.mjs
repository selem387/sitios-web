import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { renglones, telefono, cursiva, partirSobre } from './barro.js';
import { marino } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Piso en diagonal' }), foto(3), foto(4), foto(5), foto(6), foto(7)], equipo: [foto(8, 'foto_equipo')], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Terracota Pisos', arquetipo: 'generico', subtipo: 'generico', giro_texto: 'Pisos de barro y talavera', ciudad: 'Querétaro' },
  contacto: { whatsapp: '5214423318411', email: 'hola@terracota.mx', horarios: 'Lunes a sábado 9:00–18:00', direccion: 'Av. Constituyentes 1450, Querétaro' },
  confianza: { historia_corta: 'Llevamos a tu casa el auténtico piso mexicano', testimonios: [{ nombre: 'Mónica H.', texto: 'Quedó precioso.' }] },
  oferta: { items: [{ nombre: 'Piso de barro', descripcion_corta: 'Lo instalamos a la primera', precio: '$380' }, { nombre: 'Azulejo de talavera' }, { nombre: 'Limpieza y sellado' }], proceso_pasos: ['Visita\nMedimos.', 'Cotización\nEn 48 horas.', 'Instalación\nLimpia.'] },
  faq: [{ pregunta: '¿Venden material?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(62).fill({ titular: 'Pisos de barro y talavera que duran', subtitulo: 'Instalamos.', cta: 'Pide tu cotización' }), sobre: 'Instalamos y sellamos piso de barro en Querétaro.\n\nTenemos diecinueve años de experiencia.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BP' });

test('la BP sale sola cuando se pide, con su letra y su nombre; renglones sin conector al final, cursiva y marino', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BP', 'barro', 'Barro']]);
  assert.deepEqual(renglones('Pisos de barro y talavera que duran toda la vida', 15), ['Pisos de barro', 'y talavera', 'que duran toda', 'la vida']);
  assert.deepEqual(renglones('Hola — mundo bonito', 12), ['Hola mundo', 'bonito']);
  assert.equal(telefono('5214423318411'), '(442) 331-8411');
  assert.equal(cursiva('Instalamos piso de barro.', ['Piso de barro']), 'Instalamos <em>piso de barro</em>.');
  assert.deepEqual(partirSobre('Uno.\n\nDos.'), { frase: 'Uno.', resto: 'Dos.' });
  assert.equal(marino('#777777'), '#002E5D');
});

test('la BP tiene la forma de su modelo: titular en renglones con raya y colores, collage de tres fotos, frase con etiqueta, columnas numeradas, quiénes somos y cierre con zigzag y formulario', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-barro">/);
  assert.match(p.html, /<header class="barra bp-barra">[\s\S]*?<span class="bp-marca"><b>Terracota Pisos<\/b>[\s\S]*?<details class="bp-menu">/);
  assert.match(p.html, /<section class="bp-hero" id="inicio">[\s\S]*?<p class="bp-kick">Querétaro<\/p><h1 class="">[\s\S]*?<span class="bp-l ac1"><span class="bp-raya"[\s\S]*?<span class="bp-l ac2">[\s\S]*?<\/h1>[\s\S]*?<figure class="bp-alta"><img src="https:\/\/x\/1\.jpg"[\s\S]*?<figure class="bp-asoma">[\s\S]*?<figure class="bp-circulo">/);
  assert.match(p.html, /<p class="bp-grande"><span class="bp-kick">[^<]+<\/span>Instalamos y sellamos <em>piso de barro<\/em> en Querétaro\.<\/p>/);
  assert.match(p.html, /<section class="bp-sv" id="servicios">[\s\S]*?<h2><em>Lo<\/em> hacemos mejor\.<\/h2>[\s\S]*?<span class="bp-num">01<\/span><h3>Piso de barro<\/h3>/);
  assert.match(p.html, /<section class="bp-sobre" id="sobre">[\s\S]*?<h2>Llevamos a tu casa el auténtico piso mexicano<\/h2>[\s\S]*?Nuestra especialidad: <b>piso de barro<\/b>/);
  assert.match(p.html, /<section class="bp-contacto" id="contacto">[\s\S]*?class="bp-zz"[\s\S]*?¿Listo para <span>empezar\?<\/span>[\s\S]*?<form class="bp-form" action="https:\/\/wa\.me\/5214423318411"/);
  assert.match(p.html, /family=Playfair\+Display/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BP lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
