import { test } from 'node:test';
import assert from 'node:assert/strict';
// Estas pruebas son del comportamiento con las A–F de restaurante encendidas (apagadas por omisión desde el 14-dic-2026).
process.env.RESTAURANTE_AF = '1';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../../propuestas_html.js');
const { paginasGenerales } = await import('../../propuestas_general.js');
const { validarMaterial, fotosRepetidas } = await import('../../validar_material.js');
const { precioGrande, titularAntojo } = await import('./antojo.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Taquería La Buena Causa', arquetipo: 'restaurante', subtipo: 'taqueria', ciudad: 'Puebla' }, contacto: { whatsapp: '522221234567', horarios: 'Lun a Sáb 12:00 a 23:00', direccion: { calle: 'Av. 5 de Mayo 1204', ciudad: 'Puebla' } }, marca: { estilo: 'moderno' }, oferta: { promocion_actual: 'Martes de dos por uno' }, confianza: { testimonios: [{ nombre: 'Daniela', texto: 'Los mejores tacos.' }] } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#C8102E'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [foto(2, { nombre: 'Tacos al pastor' }), foto(3, { nombre: 'Elote asado' })], trabajos: [], equipo: [], local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Tacos', items: [{ nombre: 'Tacos al pastor', precio: '$25', descripcion: 'Con piña.' }, { nombre: 'Gringa', precio: '$45' }] }, { seccion: 'Para acompañar', items: [{ nombre: 'Elote asado', precio: '$40' }] }] });
const textos = { variantes: Array.from({ length: 40 }, () => ({ titular: 'Los tacos favoritos del centro de Puebla', subtitulo: 'Ingredientes frescos. Sazón de casa.', cta: 'Pide por WhatsApp' })), info: [], sobre: 'Taquería de barrio.\n\nDonamos un plato por orden.' };

test('el precio grande toma el menor monto y marca "+" si hay rango; el titular se parte en grande y delgado', () => {
  assert.deepEqual(precioGrande('$95'), { n: '95', mas: false });
  assert.deepEqual(precioGrande('$25 a $40'), { n: '25', mas: true });
  assert.equal(precioGrande('a consultar'), null);
  assert.deepEqual(titularAntojo('Los tacos favoritos del centro de Puebla'), { grande: 'Los tacos', delgado: 'favoritos del centro de Puebla' });
  assert.deepEqual(titularAntojo('Bienvenidos'), { grande: 'Bienvenidos', delgado: '' });
});

test('la AK entra por el camino de restaurantes solo si se pide, con el menú del cliente', async () => {
  const normal = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  // Aprobada el 12-dic-2026: con fotos reales y menú sale sola y va antes que las A–F.
  const letras = normal.paginas.map((p) => p.letra);
  assert.ok(letras.includes('AK'), 'aprobada: sale sola con el material del cliente');
  assert.ok(letras.indexOf('AK') < letras.indexOf('A'), 'va antes que las A–F');
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'AK' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['AK', 'Antojo']], '"AK" no arma también la A');
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-antojo">/);
  assert.match(html, /<div class="an-marco"><h1><span class="an-g">Los tacos<\/span><span class="an-d">favoritos del centro de Puebla<\/span><\/h1>/);
  assert.match(html, /class="an-cuadros"/, 'con reseñas van las cinco estrellas');
  assert.match(html, /<p class="an-precio"><sup>\$<\/sup>25<\/p><h3>Tacos al pastor<\/h3>/);
  assert.match(html, /<h3><span>Tacos<\/span><em>\$25–45<\/em><\/h3>/);
  assert.match(html, /family=Oswald/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.equal((html.match(/class="mapa"/g) || []).length, 1, 'un solo mapa');
  assert.equal(r.faltan.length, 0);
});

test('la AK también se arma por la plantilla general, usa todas las fotos y ninguna se repite', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, confianza: {}, oferta: { items: [{ nombre: 'Caja de tacos', precio_o_rango: '$300' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AK' });
  assert.equal(p.letra, 'AK');
  assert.match(p.html, /Caja de tacos/);
  assert.doesNotMatch(p.html, /class="an-cuadros"/, 'sin reseñas no hay estrellas');
  for (const n of [1, 2, 3, 5, 6]) assert.match(p.html, new RegExp(`https://x.test/${n}.jpg`));
  assert.deepEqual(validarMaterial(p.html, m), []);
  assert.deepEqual(fotosRepetidas(p.html, m), []);
});

test('el sello nunca parte una palabra: la letra se achica si la palabra es larga', async () => {
  const { escalaSello } = await import('./antojo.js');
  assert.equal(escalaSello('Crush'), 1);
  assert.ok(escalaSello('TAQUERÍA LA ESPIGA') < 1);
  assert.ok(escalaSello('Restaurante') < 1);
  assert.ok(escalaSello('Supercalifragilístico') >= 0.5);
});

test('el hashtag del pie solo sale si es corto', async () => {
  const { hashtag } = await import('./antojo.js');
  assert.equal(hashtag('Crush'), '#Crush');
  assert.equal(hashtag("Burger's 66 Mérida"), '#Burgers66Mérida');
  assert.equal(hashtag('La Coronela Hamburguesas'), '');
});
