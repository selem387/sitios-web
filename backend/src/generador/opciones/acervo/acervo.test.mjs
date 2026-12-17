import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { acomodo, dosRenglones, desde } from './acervo.js';
import { paletaAcervo } from './opcion.js';

const foto = (n, tipo = 'foto_trabajo', extra = {}) => ({ url: `https://x/${n}.jpg`, ancho: 1400, alto: 900, alt: `Foto ${n}`, nombre: '', tipo, clave: `a${n}`, ...extra });
const mat = { logo: null, logos_extra: [], hero: foto(1, 'foto_local'), fundador: foto(9, 'foto_fundador', { ancho: 800, alto: 1100 }), fotos: [], trabajos: [foto(2), foto(3), foto(4), foto(5), foto(6), foto(7), foto(8)], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
const brief = {
  negocio: { nombre: 'Instituto Montejo', arquetipo: 'educacion', giro_texto: 'Escuela de idiomas', ciudad: 'Mérida' },
  contacto: { whatsapp: '5219990000000', email: 'hola@montejo.mx', horarios: 'Lun a Vie 8:00 a 20:00; Sáb 9:00 a 13:00', direccion: { calle: 'Calle 60 #320', colonia: 'Centro', ciudad: 'Mérida' }, redes: { instagram: 'montejo', facebook: 'montejo' } },
  confianza: { historia_corta: 'Enseñamos idiomas desde 1998.', cifras: ['25 años', '3,000 alumnos'], testimonios: [{ nombre: 'Daniela Pech', texto: 'Aprendí inglés en un año.' }, { nombre: 'Jorge Canul', texto: 'Los maestros tienen paciencia.' }, { nombre: 'Ana Ruiz', texto: 'Grupos chicos y buen ambiente.' }] },
  oferta: { items: [{ grupo: 'Inglés', nombre: 'Inglés básico', precio_o_rango: '$1,200 al mes', descripcion_corta: 'Dos horas diarias' }, { grupo: 'Inglés', nombre: 'Inglés intermedio', precio_o_rango: '$1,400 al mes' }, { grupo: 'Francés', nombre: 'Francés básico', precio_o_rango: '$1,300 al mes' }, { grupo: 'Niños', nombre: 'Inglés para niños', descripcion_corta: 'De 6 a 12 años' }], proceso_pasos: ['Agenda\nUn examen de ubicación gratis.', 'Elige\nTu horario.', 'Empieza\nEl lunes siguiente.'], diferenciador: 'Grupos de 8 alumnos como máximo.', mostrar_precios: true },
  faq: [{ pregunta: '¿Dan constancia?', respuesta: 'Sí, al terminar cada nivel.' }],
};
const textos = { variantes: Array(80).fill({ titular: 'Aprende un idioma con maestros que te conocen', subtitulo: 'Grupos chicos en el centro de Mérida.', cta: 'Pide informes' }), sobre: 'Somos una escuela familiar desde 1998.' };
const gen = (b = brief, m = mat) => paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CI' });


test('la CI sale sola cuando se pide, con su letra y su nombre; acomodo del mosaico, titular en dos renglones, precio desde y colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['CI', 'acervo', 'Acervo']]);
  assert.deepEqual(acomodo(1), ['ancha3']);
  assert.deepEqual(acomodo(2), ['grande', 'alta']);
  assert.deepEqual(acomodo(4), ['grande', 'chica', 'chica', 'ancha3']);
  assert.deepEqual(acomodo(5), ['grande', 'chica', 'chica', 'ancha2', 'chica']);
  assert.deepEqual(acomodo(6), ['grande', 'chica', 'chica', 'chica', 'chica', 'chica']);
  assert.deepEqual(dosRenglones('Aprende un idioma con maestros que te conocen'), ['Aprende un idioma con', 'maestros que te conocen']);
  assert.equal(desde([{ precio: '$1,400 al mes' }, { precio: '$1,200 al mes' }, { precio: '' }]), '$1,200 al mes');
  const p = paletaAcervo({ base: '#999999' });
  assert.equal(p.accent, '#E0503A');
  assert.notEqual(p.banda, p.primary);
});

test('la CI tiene la forma de su modelo: logo al centro con menú oculto, portada de color sin foto, cinta, datos grandes, mosaico desigual, foto ancha, pasos, opinión grande y cierre con mapa', () => {
  const [p] = gen();
  const h = p.html;
  assert.match(h, /<header class="barra ac-barra"><div class="ac-barra-in"><div class="ac-izq"><a class="ac-boton"[^>]*>Pide informes<\/a><span class="ac-hoy">Lun a Vie 8:00 a 20:00<\/span><\/div><a class="ac-logo" href="#inicio"><span class="ac-marca">Instituto Montejo<\/span><\/a><details class="ac-menu"><summary><span>Menú<\/span>/);
  assert.match(h, /<nav class="ac-nav"><a href="#inicio">Inicio<\/a><a href="#horario">Horario<\/a><a href="#servicios">Cursos<\/a><a href="#trabajo">Así son las clases<\/a>/);
  assert.equal((h.match(/<header/g) || []).length, 1);
  assert.match(h, /<section class="ac-hero" id="inicio"><div class="ac-hero-in"><p class="ac-kicker">Escuela de idiomas · Mérida<\/p><h1><span>Aprende un idioma con<\/span><span>maestros que te conocen<\/span><\/h1>/);
  assert.doesNotMatch(h.match(/<section class="ac-hero"[\s\S]*?<\/section>/)[0], /<img/);
  assert.match(h, /<div class="ac-cinta" aria-hidden="true"><div class="ac-cinta-in"><span>Bienvenidos <b>—<\/b><\/span>/);
  assert.match(h, /<section class="ac-datos n3" id="horario">[\s\S]*?<h2>Horario<\/h2><ul><li>Lun a Vie 8:00 a 20:00<\/li><li>Sáb 9:00 a 13:00<\/li><\/ul>[\s\S]*?<p class="ac-grande">Desde \$1,200 al mes<\/p>/);
  assert.match(h, /<div class="ac-mosaico"><a class="ac-tile grande con-foto"[^>]*><img[^>]*><span class="ac-tile-txt"><span class="ac-chip">Inglés<\/span><b>Inglés básico<\/b><span>Dos horas diarias<\/span><em>\$1,200 al mes<\/em>/);
  assert.match(h, /<a class="ac-tile ancha3 con-foto"/);
  assert.match(h, /<section class="ac-destacado" id="trabajo"><div class="ac-dest-foto"><img[^>]*1\.jpg/);
  assert.match(h, /<section class="ac-sec ac-sobre" id="sobre"><div class="wrap ac-sobre-in"><figure class="ac-retrato"><img[^>]*9\.jpg/);
  assert.match(h, /<ol class="ac-pasos n3"><li><b class="paso-t">Agenda<\/b>/);
  assert.match(h, /<section class="ac-opiniones" id="resenas">[\s\S]*?<blockquote class="ac-gran"><p>“Aprendí inglés en un año\.”<\/p><cite>Daniela Pech<\/cite><\/blockquote><ul class="ac-mas"><li>“Los maestros tienen paciencia\.” <b>Jorge Canul<\/b>/);
  assert.match(h, /<section class="ac-contacto" id="contacto">[\s\S]*?<div class="mapa"><iframe/);
  const pos = ['id="horario"', 'id="servicios"', 'id="trabajo"', 'id="sobre"', 'id="proceso"', 'id="resenas"', 'id="faq"', 'id="contacto"'].map((x) => h.indexOf(x));
  assert.ok(pos.every((x, k) => x > 0 && (k === 0 || x > pos[k - 1])), String(pos));
  assert.equal((h.match(/<h1/g) || []).length, 1);
  assert.match(h, /family=Fraunces/);
  assert.doesNotMatch(h, /<script[^>]+src=/);
});

test('la CI lleva todo el material sin repetir fotos; sin fotos para el mosaico usa bloques de color con iniciales', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
  const poco = { ...mat, trabajos: [] };
  const [q] = gen(brief, poco);
  assert.match(q.html, /<a class="ac-tile grande tono0"[^>]*><span class="ac-mono" aria-hidden="true">IB<\/span>/);
  assert.deepEqual(validarMaterial(q.html, poco), []);
  assert.deepEqual(fotosRepetidas(q.html, poco), []);
});

test('la CI sin opiniones, pasos ni dirección no deja secciones vacías', () => {
  const b = { ...brief, confianza: {}, contacto: { whatsapp: '5219990000000' }, oferta: { items: [{ nombre: 'Inglés básico' }, { nombre: 'Inglés intermedio' }] }, faq: [] };
  const [p] = gen(b);
  assert.doesNotMatch(p.html, /id="resenas"|id="proceso"|class="mapa"|id="horario"/);
  assert.match(p.html, /<a class="ac-tile grande con-foto"[\s\S]*?<a class="ac-tile alta con-foto"/);
  assert.deepEqual(validarMaterial(p.html, mat), []);
});
