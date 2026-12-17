import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginasGenerales } from '../../propuestas_general.js';
import { fotosRepetidas, validarMaterial } from '../../validar_material.js';
import { pestanasDe } from './aula.js';
import { paletaAula } from './opcion.js';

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
const gen = (b = brief, m = mat) => paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CH' });

test('la CH sale sola cuando se pide, con su letra y su nombre; pestañas por grupo o por curso; colores', () => {
  assert.deepEqual(gen().map((p) => [p.letra, p.layout, p.nombre]), [['CH', 'aula', 'Aula']]);
  assert.deepEqual(pestanasDe([{ nombre: 'Inglés', opciones: [{ nombre: 'A' }, { nombre: 'B' }] }]).map((p) => p.nombre), ['A', 'B']);
  assert.deepEqual(pestanasDe([{ nombre: 'Inglés', opciones: [{ nombre: 'A' }] }, { nombre: 'Francés', opciones: [{ nombre: 'C' }] }]).map((p) => [p.nombre, p.cursos.length]), [['Inglés', 1], ['Francés', 1]]);
  assert.equal(paletaAula({ base: '#999999' }).primary, '#A51C30');
});

test('la CH tiene la forma de su modelo: franja arriba, cuadro en la barra, foto con tarjeta flotante, pestañas, alumnos, columnas, fila de fotos, cierre de color y mapa', () => {
  const [p] = gen();
  const h = p.html;
  assert.match(h, /<body class="l-aula"><div class="au-util"><div class="wrap au-util-in"><span>Lun a Vie 8:00 a 20:00<\/span><a[^>]*>WhatsApp /);
  assert.match(h, /<\/nav><a class="au-cuadro"[^>]*>Pide informes<\/a><\/div><\/header>/);
  assert.match(h, /<section class="au-hero" id="inicio"><div class="au-hero-foto"><img[^>]*1\.jpg[^>]*><\/div><div class="wrap au-hero-in"><div class="au-tarjeta"><p class="au-kicker">Escuela de idiomas · Mérida<\/p><h1>Aprende un idioma con maestros que te conocen<\/h1>/);
  assert.match(h, /<ul class="au-rapidas"><li><a href="#servicios">Ver cursos<svg[\s\S]*?<li><a href="#proceso">Cómo inscribirte[\s\S]*?<li><a href="https:\/\/www\.google\.com\/maps[^"]*" target="_blank" rel="noopener">Cómo llegar/);
  assert.match(h, /<section class="au-sec au-cursos-sec" id="servicios">[\s\S]*?<div class="au-pestanas n3"><input class="au-r" type="radio" name="au-tab" id="au-t1" checked><input[^>]*id="au-t2"><input[^>]*id="au-t3"><div class="au-tabs" role="tablist"><label for="au-t1" id="au-l1" role="tab">Inglés<\/label><label for="au-t2" id="au-l2" role="tab">Francés<\/label><label for="au-t3" id="au-l3" role="tab">Niños<\/label><\/div>/);
  assert.match(h, /<h4>Inglés básico<\/h4><em>\$1,200 al mes<\/em><\/div><p>Dos horas diarias<\/p>/);
  assert.match(h, /<section class="au-sec au-alumnos-sec" id="resenas">[\s\S]*?<ul class="au-alumnos n3"><li class="au-alumno"><span class="au-ini" aria-hidden="true">DP<\/span><p>“Aprendí inglés en un año\.”<\/p><b>Daniela Pech<\/b>/);
  assert.match(h, /<section class="au-sec au-cols-sec" id="sobre">[\s\S]*?<div class="au-cols n3"><div class="au-col"><figure class="au-retrato"><img[^>]*9\.jpg[\s\S]*?<h3>Nuestra historia<\/h3><p>Somos una escuela familiar desde 1998\.<\/p>[\s\S]*?<h3>Lo que nos distingue<\/h3>[\s\S]*?<li>25 años<\/li><li>3,000 alumnos<\/li>/);
  assert.match(h, /<section class="au-sec au-fila-sec" id="trabajo">[\s\S]*?<div class="au-fila"><figure>/);
  assert.match(h, /<section class="au-cierre" id="proceso">[\s\S]*?<ol class="au-pasos"><li><b class="paso-t">Agenda<\/b>[\s\S]*?<div class="au-botones"><a class="au-btn au-btn-1"[^>]*>Pide informes<\/a><a class="au-btn" href="#servicios">Ver cursos<\/a><a class="au-btn" href="https:\/\/www\.google\.com\/maps/);
  assert.match(h, /<section class="au-sec au-contacto" id="contacto">[\s\S]*?<div class="mapa"><iframe[\s\S]*?<b>Horario<\/b>Lun a Vie 8:00 a 20:00<br>Sáb 9:00 a 13:00/);
  // Orden: cursos, alumnos, columnas, fila, cierre, preguntas, contacto.
  const pos = ['id="servicios"', 'id="resenas"', 'id="sobre"', 'id="trabajo"', 'id="proceso"', 'id="faq"', 'id="contacto"'].map((x) => h.indexOf(x));
  assert.ok(pos.every((x, k) => x > 0 && (k === 0 || x > pos[k - 1])), String(pos));
  assert.equal((h.match(/<h1/g) || []).length, 1);
  assert.match(h, /family=Libre\+Caslon\+Text/);
  assert.doesNotMatch(h, /<script[^>]+src=/);
});

test('la CH lleva todo el material sin repetir fotos; con pocas fotos las pestañas van sin foto', () => {
  const [p] = gen();
  assert.deepEqual(validarMaterial(p.html, mat), []);
  assert.deepEqual(fotosRepetidas(p.html, mat), []);
  assert.match(p.html, /au-panel au-p1 con-foto/);
  const poco = { ...mat, trabajos: mat.trabajos.slice(0, 2) };
  const [q] = gen(brief, poco);
  assert.doesNotMatch(q.html, /class="au-panel au-p\d con-foto"/);
  assert.deepEqual(validarMaterial(q.html, poco), []);
  assert.deepEqual(fotosRepetidas(q.html, poco), []);
});

test('la CH con un solo grupo pone una pestaña por curso; sin opiniones ni dirección no deja secciones vacías', () => {
  const b = { ...brief, confianza: {}, contacto: { whatsapp: '5219990000000' }, oferta: { items: [{ nombre: 'Inglés básico' }, { nombre: 'Inglés intermedio' }] }, faq: [] };
  const [p] = gen(b);
  assert.match(p.html, /<label for="au-t1" id="au-l1" role="tab">Inglés básico<\/label><label for="au-t2" id="au-l2" role="tab">Inglés intermedio<\/label>/);
  assert.doesNotMatch(p.html, /id="resenas"|class="mapa"/);
  assert.deepEqual(validarMaterial(p.html, mat), []);
});
