import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6), foto(7, 'foto_producto', { nombre: 'Casona en el Centro' }), foto(8, 'foto_producto', { nombre: 'Techumbre en Izamal' }), foto(9), foto(10)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Piedra y Cal', arquetipo: 'oficios', giro_texto: 'Construcción y restauración', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219994567812', email: 'obras@piedraycal.mx', direccion: 'Calle 59 #512, Centro, Mérida', redes: { instagram: 'piedraycal.obras' } },
  zona: { cobertura: ['Mérida', 'Izamal'] },
  confianza: { historia_corta: 'Desde 2004.', fundador: { nombre: 'Raúl Cauich', rol: 'Fundador' }, cifras: ['+160 obras'], testimonios: [{ nombre: 'Familia Peón · Google', texto: 'Respetaron cada muro.' }, { nombre: 'Carlos · Google', texto: 'Sin sorpresas.' }] },
  oferta: { items: [{ nombre: 'Restauración de casonas', descripcion_corta: 'Mampostería y vigas' }, { nombre: 'Obra nueva' }, { nombre: 'Remodelación' }, { nombre: 'Haciendas' }, { nombre: 'Mantenimiento' }, { nombre: 'Carpintería' }], proceso_pasos: ['Visitamos tu casa\nMedimos.', 'Presupuesto\nCerrado.', 'Obra\nCon residente.'] },
};
const textos = { variantes: Array(45).fill({ titular: 'Obra que perdura', subtitulo: 'Respeto por la casa.', cta: 'Platiquemos tu obra' }), sobre: 'Raúl fundó Piedra y Cal en 2004.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AV' });

test('la AV sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AV', 'cantera', 'Cantera']]);
});

test('la AV tiene la forma de su modelo: foto entera con el nombre, titular enorme, filas de servicios, mensaje, prensa, mapa y pie', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-cantera">/);
  assert.match(p.html, /<details class="cn-menu"><summary aria-label="Menú">/);
  assert.match(p.html, /class="cn-hero" id="inicio"><figure class="cn-hero-foto">[\s\S]*?<p class="cn-nombre">Piedra y Cal<\/p>/);
  assert.match(p.html, /class="cn-intro"[\s\S]*?<h1>Obra que perdura<\/h1>[\s\S]*?Mérida, Izamal/);
  assert.match(p.html, /Servicios principales<\/p><ul class="cn-filas">[\s\S]*?Servicios adicionales/);
  assert.match(p.html, /class="cn-msg[^"]*" id="proceso"[\s\S]*?<i>03<\/i>[\s\S]*?class="cn-firma">Raúl Cauich, fundador/);
  assert.match(p.html, /class="cn-mos n\d"[\s\S]*?Casona en el Centro/);
  assert.match(p.html, /class="cn-res[^"]*" id="resenas"[\s\S]*?Respetaron cada muro/);
  assert.match(p.html, /class="cn-contacto" id="contacto"[\s\S]*?<div class="mapa"><iframe/);
  assert.match(p.html, /<footer class="cn-pie">[\s\S]*?Síguenos/);
  assert.match(p.html, /family=Cormorant\+Garamond/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AV lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
