import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { partirTitular, conCursiva, telefono } from './brote.js';
import { olivo } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Meditación' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Yoga de Barrio', arquetipo: 'generico', subtipo: 'generico', giro_texto: 'Estudio de yoga', ciudad: 'Guadalajara' },
  contacto: { whatsapp: '5213318842265', email: 'hola@yoga.mx', horarios: 'Lunes a viernes 7:00–21:00', direccion: 'Morelos 1820, Guadalajara', redes: { instagram: 'yogadebarrio' } },
  confianza: { historia_corta: 'Movimiento que abre lo posible.', testimonios: [{ nombre: 'Ximena R.', texto: 'Mi lugar favorito.' }] },
  oferta: { items: [{ nombre: 'Clases en estudio', descripcion_corta: 'Diario', precio: '$150' }, { nombre: 'Meditación' }], proceso_pasos: ['Escríbenos\nTe guiamos.', 'Prueba\nUna clase.', 'Elige\nTu paquete.'] },
  faq: [{ pregunta: '¿Necesito experiencia?', respuesta: 'No.' }],
};
const textos = { variantes: Array(64).fill({ titular: 'Una práctica de posibilidades', subtitulo: 'Clase de prueba.', cta: 'Conoce las clases' }), info: ['Fortalece tu cuerpo', 'Suaviza tu mente'], sobre: 'Ayudamos a gente de todos los días.\n\nEmpiezas a sentirte más tú.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BR' });

test('la BR sale sola cuando se pide, con su letra y su nombre; titular partido, cursiva, teléfono y olivo', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BR', 'brote', 'Brote']]);
  assert.deepEqual(partirTitular('Una práctica de posibilidades'), ['Una práctica', 'de posibilidades']);
  assert.deepEqual(partirTitular('Yoga para todos los cuerpos'), ['Yoga para todos', 'los cuerpos']);
  assert.equal(conCursiva('Lo que dicen'), 'Lo <em>que</em> dicen');
  assert.equal(telefono('5213318842265'), '33 1884 2265');
  assert.equal(olivo('#777777'), '#6B7A22');
});

test('la BR tiene la forma de su modelo: aviso, portada olivo con curva y garabatos, cinta lila, presentación con flores, banda oscura, tarjetas con píldora, opiniones sobre cielo y cierre con cintas', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-brote">/);
  assert.match(p.html, /<p class="br-aviso">Estudio de yoga · Guadalajara<\/p><header class="barra br-barra">[\s\S]*?<span class="br-marca"><b>Yoga de<\/b><span class="br-marca-flor">/);
  assert.match(p.html, /<section class="br-hero" id="inicio">[\s\S]*?<h1>Una práctica <em>de posibilidades<\/em><\/h1>[\s\S]*?<img src="https:\/\/x\/1\.jpg"[^>]*><svg class="br-curva"[\s\S]*?class="br-garabato"[\s\S]*?<div class="br-cinta lila">/);
  assert.match(p.html, /<section class="br-sobre" id="sobre">[\s\S]*?<figure class="br-redonda">[\s\S]*?class="br-flores"[\s\S]*?<p class="br-grande">Ayudamos a gente de todos los días\.<\/p>/);
  assert.match(p.html, /<section class="br-banda" id="historia">[\s\S]*?<p class="br-cursiva">Empiezas a sentirte más tú\.<\/p>/);
  assert.match(p.html, /<section class="br-sv" id="servicios"><div class="br-cinta crema">[\s\S]*?<a class="br-tj con-foto"[^>]*><img src="https:\/\/x\/\d+\.jpg"[^>]*><span class="br-tj-n">Clases en estudio/);
  assert.match(p.html, /<section class="br-res" id="resenas">[\s\S]*?<blockquote class="br-op">/);
  assert.match(p.html, /<section class="br-contacto" id="contacto">[\s\S]*?<div class="br-cinta sol">[\s\S]*?@yogadebarrio[\s\S]*?<div class="br-cinta olivo">/);
  assert.match(p.html, /family=Fraunces/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BR lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
