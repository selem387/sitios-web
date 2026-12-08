import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1200, alto: 800, alt: `Foto ${n}`, tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1), fundador: null, fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5, 'foto_producto', { nombre: 'Muebles grandes' }), foto(6, 'foto_producto', { nombre: 'Mudanzas foráneas' }), foto(7)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Mudanzas Itzá', arquetipo: 'oficios', giro_texto: 'Mudanzas', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219993456789', email: 'hola@mudanzasitza.mx', direccion: 'Calle 60 #380, Mérida', redes: { instagram: 'mudanzasitza' } },
  confianza: { historia_corta: 'Empresa familiar.', cifras: ['Trato personal', '+10 años de experiencia'], testimonios: [{ nombre: 'Karla Medina', texto: 'Los mejores de Mérida.' }] },
  oferta: { items: [{ nombre: 'Mudanzas residenciales', descripcion_corta: 'Sin estrés' }, { nombre: 'Mudanzas locales' }, { nombre: 'Fletes chicos' }], proceso_pasos: ['Cotiza\nPor WhatsApp.', 'Empacamos\nCon cuidado.', 'Acomodamos\nCada caja.'] },
};
const textos = { variantes: Array(45).fill({ titular: 'Una mudanza que se siente más ligera', subtitulo: 'Te acompañamos.', cta: 'Pide tu cotización' }), sobre: 'Somos una empresa familiar.' };
const gen = () => paginasGenerales({ brief, mat, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AZ' });

test('la AZ sale sola cuando se pide, con su letra y su nombre', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['AZ', 'trayecto', 'Trayecto']]);
});

test('la AZ tiene la forma de su modelo: titular con óvalo a mano, calificación, tarjetas con ícono, rejilla, banda, fotos con etiqueta y cierre subrayado', () => {
  const [p] = gen();
  assert.match(p.html, /<body class="l-trayecto">/);
  assert.match(p.html, /<h1>Una mudanza que se <span class="tr-marcado">siente más ligera<svg class="tr-ovalo"/);
  assert.match(p.html, /class="tr-calif"><div><p><b>5.0<\/b>/);
  assert.match(p.html, /id="sobre"[\s\S]*?<article class="tr-tj"><svg[\s\S]*?<h3>Trato personal<\/h3>/);
  assert.match(p.html, /class="tr-sv-rej"><div class="tr-sv-cab"><h2>[^<]+<\/h2>[\s\S]*?Cotizar/);
  assert.match(p.html, /class="tr-llamado[^"]*"/);
  assert.match(p.html, /id="trabajo"[\s\S]*?<figcaption><b>Muebles grandes<\/b>/);
  assert.match(p.html, /id="resenas"[\s\S]*?Los mejores de Mérida/);
  assert.match(p.html, /id="contacto"[\s\S]*?<span class="tr-subr">[^<]+<svg class="tr-raya"/);
  assert.match(p.html, /<footer class="tr-pie">/);
  assert.match(p.html, /family=Plus\+Jakarta\+Sans/);
  assert.equal((p.html.match(/<h1/g) || []).length, 1);
});

test('la AZ lleva todo el material sin repetir fotos', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
});
