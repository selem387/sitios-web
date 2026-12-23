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

test('la CD (Pizarra) sale por el camino de restaurantes con el menú, una sola h1, un solo mapa y sin fotos repetidas', async () => {
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'CD' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['CD', 'Pizarra']]);
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-pizarra">/);
  assert.match(html, /<h1>Cocina yucateca de casa en el centro de Mérida<\/h1>/);
  assert.match(html, /class="pz-escudo"/, 'el nombre va en el marco de doble filete');
  assert.match(html, /<h3><span>Platos fuertes<\/span><em>\$120–135<\/em><\/h3>/);
  assert.match(html, /La mejor cochinita del centro/);
  assert.match(html, /family=Roboto\+Slab/);
  assert.doesNotMatch(html, /Spectral/);
  assert.match(html, /<aside class="pz-riel[ "]/, 'menú lateral fijo en computadora (estructura propia)');
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.equal((html.match(/class="mapa"/g) || []).length, 1, 'un solo mapa');
  for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.match(html, new RegExp(`https://x.test/${n}.jpg`));
  assert.deepEqual(fotosRepetidas(html, mat()), []);
  assert.equal(r.faltan.length, 0);
});

test('la CD también se arma por la plantilla general y usa todas las fotos sin repetir', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, confianza: {}, oferta: { items: [{ nombre: 'Pastel de chocolate', precio_o_rango: '$300' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'CD' });
  assert.equal(p.letra, 'CD');
  assert.match(p.html, /Pastel de chocolate/);
  assert.deepEqual(validarMaterial(p.html, m), []);
  assert.deepEqual(fotosRepetidas(p.html, m), []);
});

test('la CD con logo: el logo del riel, del escudo y del pie no cuentan como fotos repetidas (no se cambian por relleno)', async () => {
  const { repetidasPorUrl } = await import('../../imagenes_repetidas.js');
  const conLogo = { ...mat(), logo: { url: 'https://x.test/logo.png', ancho: 600, alto: 600, alt: 'Fonda Doña Lupe', mono: false, clave: 'logo' } };
  const r = await renderPropuestas(brief, conLogo, textos, { mapa: 'nuevo', solo: 'CD' });
  const { html } = r.paginas[0];
  assert.match(html, /<header class="pz-escudo">/, 'el escudo de la portada cuenta como barra');
  assert.match(html, /<aside class="pz-riel pz-barra"/, 'el riel cuenta como barra');
  const rep = repetidasPorUrl(html);
  const lista = Array.isArray(rep) ? rep : [...(rep?.values?.() || [])];
  assert.equal(JSON.stringify(lista).includes('logo'), false, 'el logo no sale como repetido');
  assert.doesNotMatch(html, /Aquí va una foto de tu local/);
});

test('sin reseñas, la CD no pone el subtítulo entre comillas firmado por el negocio', async () => {
  const b = { ...brief, oferta: {}, confianza: { testimonios: [] } };
  const r = await renderPropuestas(b, mat(), textos, { mapa: 'nuevo', solo: 'CD' });
  const { html } = r.paginas[0];
  assert.doesNotMatch(html, /<blockquote class="pz-cita">/);
  assert.equal((html.match(/Recetas de la abuela, todos los días\./g) || []).length <= 2, true, 'el subtítulo no se repite una tercera vez');
});
