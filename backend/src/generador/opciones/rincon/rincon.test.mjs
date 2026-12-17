import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../../propuestas_html.js');
const { paginasGenerales } = await import('../../propuestas_general.js');
const { validarMaterial, fotosRepetidas } = await import('../../validar_material.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Fonda Doña Lupe', arquetipo: 'restaurante', subtipo: 'fonda', ciudad: 'Mérida' }, contacto: { whatsapp: '529991234567', horarios: 'Lun a Sáb 8:00 a 17:00; Dom 9:00 a 14:00', direccion: { calle: 'Calle 60 #400', ciudad: 'Mérida' }, instagram: 'https://instagram.com/donalupe' }, marca: { estilo: 'clasico' }, oferta: { promocion_actual: 'Comida corrida de lunes a viernes' }, confianza: { testimonios: [{ nombre: 'Daniela', texto: 'La mejor cochinita del centro.' }, { nombre: 'Jorge', texto: 'Sazón de casa y muy buen trato.' }] } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#2E7D32'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [foto(2, { nombre: 'Cochinita pibil' }), foto(3, { nombre: 'Panuchos' }), foto(4, { nombre: 'Sopa de lima' }), foto(7, { nombre: 'Relleno negro' })], trabajos: [], equipo: [], local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Platos fuertes', items: [{ nombre: 'Cochinita pibil', precio: '$120', descripcion: 'Con cebolla morada.' }, { nombre: 'Relleno negro', precio: '$135' }] }, { seccion: 'Antojitos', items: [{ nombre: 'Panuchos', precio: '$25' }, { nombre: 'Salbutes', precio: '$22' }] }, { seccion: 'Caldos', items: [{ nombre: 'Sopa de lima', precio: '$90' }] }] });
const textos = { variantes: Array.from({ length: 40 }, () => ({ titular: 'Cocina yucateca de casa en el centro de Mérida', subtitulo: 'Recetas de la abuela, todos los días.', cta: 'Pide por WhatsApp' })), info: [], sobre: 'Fonda familiar desde 1998.\n\nTodo se cocina en leña.' };

test('la CE (Rincón) sale por el camino de restaurantes con el menú, una sola h1, un solo mapa y sin fotos repetidas', async () => {
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'CE' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['CE', 'Rincón']]);
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-rincon">/);
  assert.match(html, /<h1><span class="rc-arriba">Cocina yucateca de casa<\/span><span class="rc-abajo">en el centro de Mérida<\/span><\/h1>/, 'portada de puro texto grande');
  const portada = html.slice(html.indexOf('class="rc-portada"'), html.indexOf('class="rc-casa'));
  assert.doesNotMatch(portada, /<img/, 'la portada no lleva foto');
  assert.match(html, /<section class="rc-casa con-foto"><figure class="rc-ovalo"><img/, 'la foto en óvalo va en la casa');
  assert.match(html, /class="rc-corona"/, 'el nombre va dentro de la corona');
  assert.match(html, /<span class="rc-it"><span>Cochinita pibil<\/span><i aria-hidden="true"><\/i><b>\$120<\/b><\/span>/, 'renglón de puntos hasta el precio');
  assert.match(html, /La mejor cochinita del centro/);
  assert.match(html, /family=Young\+Serif/);
  assert.doesNotMatch(html, /Spectral/);
  assert.match(html, /<details class="rc-menu">/, 'menú escondido detrás de un botón también en computadora');
  assert.equal((html.match(/<h1/g) || []).length, 1);
  const grupos = (html.match(/<label for="rc-t\d+" role="tab">/g) || []).length;
  assert.ok(grupos >= 2, "una pestaña por categoría"); assert.match(html, /<div class="rc-tabs"><input type="radio" name="rc-tab" id="rc-t0" class="rc-radio" checked>/, 'la carta va en pestañas, una por categoría');
  assert.ok(html.indexOf('class="rc-casa') < html.indexOf('id="menu"') && html.indexOf('id="menu"') < html.indexOf('class="rc-vitrina"'), 'orden: portada, casa, carta, vitrina');
  assert.equal((html.match(/class="mapa"/g) || []).length, 1, 'un solo mapa');
  for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.match(html, new RegExp(`https://x.test/${n}.jpg`));
  assert.deepEqual(fotosRepetidas(html, mat()), []);
  assert.equal(r.faltan.length, 0);
  // Estructura propia (no repetir la P): una opinión grande y el horario en tabla.
  assert.match(html, /<blockquote class="rc-gran"><p>“La mejor cochinita del centro\.”<\/p><cite>Daniela<\/cite><\/blockquote><ul class="rc-mas"><li>“Sazón de casa y muy buen trato\.” <b>Jorge<\/b><\/li><\/ul>/);
  assert.doesNotMatch(html, /rc-citas/, 'sin opiniones en tarjetas');
  assert.match(html, /<table class="rc-tabla"><tbody><tr><th scope="row">Lun a Sáb<\/th><td>8:00 a 17:00<\/td><\/tr><tr><th scope="row">Dom<\/th><td>9:00 a 14:00<\/td><\/tr><\/tbody><\/table>/);
  assert.doesNotMatch(html, /<b>HORARIO<\/b>/, 'el horario no se repite en la visita');
  assert.ok(html.indexOf('id="menu"') < html.indexOf('id="horario"') && html.indexOf('id="horario"') < html.indexOf('id="resenas"'), 'orden: carta, horario, opiniones');
});

test('la CE también se arma por la plantilla general y usa todas las fotos sin repetir', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, confianza: {}, oferta: { items: [{ nombre: 'Pastel de chocolate', precio_o_rango: '$300' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CE' });
  assert.equal(p.letra, 'CE');
  assert.match(p.html, /Pastel de chocolate/);
  assert.deepEqual(validarMaterial(p.html, m), []);
  assert.deepEqual(fotosRepetidas(p.html, m), []);
});
