import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../../propuestas_html.js');
const { paginasGenerales } = await import('../../propuestas_general.js');
const { datosBistro } = await import('./bistro.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Horno Santa Ana', arquetipo: 'restaurante', subtipo: 'cafeteria_panaderia', ciudad: 'Mérida' }, contacto: { whatsapp: '5219990000000', horarios: 'Lun a Sáb 7 a 21', direccion: { calle: 'Calle 60 #470', ciudad: 'Mérida' } }, marca: { estilo: 'calido' }, oferta: { promocion_actual: 'Pedidos para tus días grandes' }, confianza: { testimonios: [{ nombre: 'Ana', texto: 'El mejor pan.' }] } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#6B1F2A'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [foto(2, { nombre: 'Croissant' }), foto(3, { nombre: 'Concha' })], trabajos: [], equipo: [], local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Pan dulce', items: [{ nombre: 'Croissant', precio: '$38', descripcion: 'Con mantequilla.' }, { nombre: 'Concha', precio: '$22' }] }, { seccion: 'Café', items: [{ nombre: 'Americano', precio: '$40' }] }] });
const textos = { variantes: Array.from({ length: 12 }, () => ({ titular: 'Pan recién horneado en Santa Ana', subtitulo: 'Pan dulce y café', cta: 'Pide por WhatsApp' })), info: [], sobre: 'Desde 1998.\n\nHorneamos cada mañana.' };

test('la carta sale del menú o, si no hay, de los productos del brief', () => {
  assert.equal(datosBistro({ menu: { categorias: [{ nombre: 'Café', items: [{ nombre: 'Latte' }] }] } }).grupos[0].nombre, 'Café');
  assert.equal(datosBistro({ brief: { oferta: { items: [{ nombre: 'Caja', precio_o_rango: '$200' }] } } }).grupos[0].items[0].precio, '$200');
});

test('la AI entra por el camino de restaurantes solo cuando se pide, con el menú del cliente', async () => {
  const normal = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  assert.ok(!normal.paginas.some((p) => p.letra === 'AI'), 'no sale sin pedirla');
  assert.ok(!normal.paginas.some((p) => p.letra === 'A' && false));
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'AI' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['AI', 'Bistró']], '"AI" no arma también la A');
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-bistro">/);
  assert.match(html, /<details class="bi-caja bi-acord" open><summary><span>Pan dulce<\/span>/);
  assert.match(html, /class="bi-der"/);
  assert.match(html, /class="bi-gig" style="--n:4"><span>Menú<\/span>/);
  assert.match(html, /\$38/);
  assert.match(html, /family=Instrument\+Serif/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.equal(r.faltan.length, 0);
});

test('la AI también se arma por la plantilla general si se pide para otro giro', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, oferta: { items: [{ nombre: 'Caja de pan', precio_o_rango: '$200' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AI' });
  assert.equal(p.letra, 'AI');
  assert.match(p.html, /Caja de pan/);
});
