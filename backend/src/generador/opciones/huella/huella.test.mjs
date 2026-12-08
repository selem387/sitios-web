import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { telefono, partirSobre, primeraOracion } from './huella.js';
import { verde } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: foto(20, 'foto_fundador'), fotos: [], trabajos: [foto(2, 'foto_producto', { nombre: 'Caballos' }), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8), foto(9)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Veterinaria Los Altos', arquetipo: 'clinica', subtipo: 'veterinaria', giro_texto: 'Médicos veterinarios', ciudad: 'Tepatitlán' },
  contacto: { whatsapp: '5213787814420', email: 'citas@vetlosaltos.mx', horarios: 'Lunes a sábado 8:00–20:00', direccion: 'Av. Hidalgo 318, Tepatitlán' },
  confianza: { historia_corta: 'Veterinaria.', fundador: { nombre: 'MVZ Lucía Gutiérrez', rol: 'Directora médica' }, testimonios: [{ nombre: 'Familia Orozco', texto: 'Canelo corre como antes.' }, { nombre: 'Rancho El Mezquite', texto: 'Muy pacientes.' }] },
  oferta: { items: [{ nombre: 'Perros y gatos', descripcion_corta: 'Consulta y vacunas', precio: '$450' }, { nombre: 'Ganado' }, { nombre: 'Caballos' }], proceso_pasos: ['Escríbenos\nTe damos cita.', 'Revisión\nCon calma.', 'Seguimiento\nPor WhatsApp.'] },
  faq: [{ pregunta: '¿Van al rancho?', respuesta: 'Sí.' }],
};
const textos = { variantes: Array(60).fill({ titular: 'Tu veterinaria en Los Altos.', subtitulo: 'Te ayudamos.', cta: 'Agenda una cita' }), sobre: 'Queremos lo mejor para tu animal.\n\nHaciendo lo mismo de siempre no se avanza.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'BO' });

test('la BO sale sola cuando se pide, con su letra y su nombre; teléfono, partir "sobre" y el verde', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['BO', 'huella', 'Huella']]);
  assert.equal(telefono('5213787814420'), '378 781 4420');
  assert.deepEqual(partirSobre('Una frase.\n\nLa cita.'), { frase: 'Una frase.', cita: 'La cita.' });
  assert.equal(primeraOracion('El MVZ. Ruiz atiende. Y más.'), 'El MVZ. Ruiz atiende.');
  assert.equal(verde('#777777'), '#486628');
  assert.equal(verde('#3F5F24'), '#3F5F24');
});

test('la BO tiene la forma de su modelo: portada verde con píldoras y tarjetas de categoría, frase naranja con la cita, mosaico naranja, historias, renglones y bloque verde', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-huella">/);
  assert.match(p.html, /<header class="barra hu-barra">[\s\S]*?<span class="hu-marca"><b>Veterinaria Los Altos<\/b>[\s\S]*?<summary><span>Menú<\/span>/);
  assert.match(p.html, /<section class="hu-hero" id="inicio">[\s\S]*?<h1>Tu veterinaria en Los Altos\.<\/h1>[\s\S]*?class="hu-pil"[\s\S]*?<div class="hu-cats n3"><a class="hu-cat" href="#servicios"><img src="https:\/\/x\/1\.jpg"[\s\S]*?Perros y gatos[\s\S]*?<img src="https:\/\/x\/2\.jpg"[^>]*><span class="hu-cat-t">Caballos/);
  assert.match(p.html, /<p class="hu-frase">Queremos lo mejor para tu animal\.<\/p>[\s\S]*?<div class="hu-cita">[\s\S]*?Haciendo lo mismo[\s\S]*?MVZ Lucía Gutiérrez<\/span><span>Directora médica/);
  assert.match(p.html, /<section class="hu-trabajo" id="trabajo">[\s\S]*?<div class="hu-naranja">[\s\S]*?<div class="hu-mosaico c\d">/);
  assert.match(p.html, /<section class="hu-res" id="resenas">[\s\S]*?<blockquote class="hu-hist/);
  assert.match(p.html, /<ul class="hu-filas"><li><a class="hu-fila"[^>]*><span class="hu-num">01<\/span>/);
  assert.match(p.html, /<section class="hu-contacto" id="contacto">[\s\S]*?<img src="https:\/\/x\/20\.jpg"[\s\S]*?<span class="hu-etq">MVZ Lucía Gutiérrez – Directora médica/);
  assert.match(p.html, /<footer class="hu-pie">[\s\S]*?<div class="hu-franja">/);
  assert.match(p.html, /<div class="hu-flota">/);
  assert.match(p.html, /family=Archivo:wdth,wght@125,800/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la BO lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
