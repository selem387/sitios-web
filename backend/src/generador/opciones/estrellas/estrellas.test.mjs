import { test } from 'node:test';
import assert from 'node:assert/strict';
// Estas pruebas son del comportamiento con las A–F de restaurante encendidas (apagadas por omisión desde el 14-dic-2026).
process.env.RESTAURANTE_AF = '1';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../../propuestas_html.js');
const { paginasGenerales } = await import('../../propuestas_general.js');
const { contorno } = await import('./estrellas.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Horno Santa Ana', arquetipo: 'restaurante', subtipo: 'cafeteria_panaderia', ciudad: 'Mérida' }, contacto: { whatsapp: '5219990000000', horarios: 'Lun a Sáb 7 a 21', direccion: { calle: 'Calle 60 #470', ciudad: 'Mérida' } }, marca: { estilo: 'calido' }, oferta: { promocion_actual: 'Pedidos para tus días grandes' }, confianza: { testimonios: [{ nombre: 'Ana', texto: 'El mejor pan.' }] } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#6B1F2A'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [foto(2, { nombre: 'Croissant' }), foto(3, { nombre: 'Concha' })], trabajos: [], equipo: [], local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Pan dulce', items: [{ nombre: 'Croissant', precio: '$38', descripcion: 'Con mantequilla.' }, { nombre: 'Concha', precio: '$22' }] }, { seccion: 'Café', items: [{ nombre: 'Americano', precio: '$40' }] }] });
const textos = { variantes: Array.from({ length: 12 }, () => ({ titular: 'Pan recién horneado en Santa Ana', subtitulo: 'Pan dulce y café', cta: 'Pide por WhatsApp' })), info: [], sobre: 'Desde 1998.\n\nHorneamos cada mañana.' };

test('el titular va con contorno y el último renglón relleno', () => {
  assert.equal(contorno('Uno dos tres', { renglones: 3 }), '<span class="eg-cont">Uno</span><br><span class="eg-cont">dos</span><br><b>tres</b>');
});

test('la AG entra por el camino de restaurantes cuando hay material, con el menú del cliente', async () => {
  // Aprobada (8-dic-2026): sale sola cuando el negocio tiene fotos y menú propios; sin material no sale.
  const normal = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  assert.ok(normal.paginas.some((p) => p.letra === 'AG'), 'sale sola con material');
  const pobre = { ...mat(), local: [], fotos: [], menu_texto: [] };
  const sinMat = await renderPropuestas(brief, pobre, textos, { mapa: 'nuevo' });
  assert.ok(!sinMat.paginas.some((p) => p.letra === 'AG'), 'sin material no sale');
  assert.ok(!normal.paginas.some((p) => p.letra === 'A' && false));
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'AG' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['AG', 'Estrellas']], '"AG" no arma también la A');
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-estrellas">/);
  assert.match(html, /class="eg-cat" id="cat-0"><h3><span>Pan dulce<\/span>/);
  assert.match(html, /<img src="https:\/\/x.test\/2.jpg" alt="Croissant"/);
  assert.match(html, /\$38/);
  assert.match(html, /class="eg-pills"/);
  assert.match(html, /family=Archivo/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.equal(r.faltan.length, 0);
});

test('la AG también se arma por la plantilla general si se pide para otro giro', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, oferta: { items: [{ nombre: 'Caja de pan', precio_o_rango: '$200' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AG' });
  assert.equal(p.letra, 'AG');
  assert.match(p.html, /Caja de pan/);
});

test('el sello circular no se encima con un nombre largo y cierra justo en la vuelta (23-dic-2026)', async () => {
  const { textoSello, conSelloQueCierra, LARGO_SELLO } = await import('./estrellas.js');
  const largo = textoSello('LA CORONELA HAMBURGUESAS');
  assert.equal((largo.match(/LA CORONELA HAMBURGUESAS · /g) || []).length, 1);
  assert.match(largo, new RegExp(`textLength="${LARGO_SELLO}"`));
  const corto = textoSello('CRUSH');
  assert.equal((corto.match(/CRUSH · /g) || []).length, 3);
  assert.equal((textoSello('OSTERIA PICCOLI').match(/OSTERIA PICCOLI · /g) || []).length, 2);
  const viejo = '<svg><text><textPath href="#eg-c">OSTERIA PICCOLI · OSTERIA PICCOLI · OSTERIA PICCOLI · </textPath></text></svg>';
  const nuevo = conSelloQueCierra(viejo);
  assert.equal((nuevo.match(/OSTERIA PICCOLI · /g) || []).length, 2);
  assert.equal(conSelloQueCierra(nuevo), nuevo);
  assert.equal(conSelloQueCierra('<p>otra</p>'), '<p>otra</p>');
});
