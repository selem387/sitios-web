import { test } from 'node:test';
import assert from 'node:assert/strict';
// Estas pruebas son del comportamiento con las A–F de restaurante encendidas (apagadas por omisión desde el 14-dic-2026).
process.env.RESTAURANTE_AF = '1';
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../../propuestas_html.js');
const { paginasGenerales } = await import('../../propuestas_general.js');
const { validarMaterial, fotosRepetidas } = await import('../../validar_material.js');
const { titularCantina, anioDesde } = await import('./cantina.js');

const foto = (n, extra = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Foto ${n}`, tipo: 'foto_producto', clave: `a${n}`, ...extra });
const brief = { negocio: { nombre: 'Cocina Barrio Antiguo', arquetipo: 'restaurante', subtipo: 'bar_restaurante', ciudad: 'Monterrey' }, contacto: { whatsapp: '528112345678', horarios: 'Dom a Jue 13:00 a 23:00; Vie y Sáb 13:00 a 01:00', direccion: { calle: 'Padre Mier 1020', ciudad: 'Monterrey' } }, marca: { estilo: 'moderno' }, oferta: { promocion_actual: 'Hora feliz de 17 a 19' }, faq: [{ pregunta: '¿Hacen reservaciones?', respuesta: 'Sí, para grupos.' }], confianza: { testimonios: [{ nombre: 'Ana', texto: 'Las mejores alitas.' }] } };
const mat = () => ({ logo: null, logos_extra: [], colores: ['#8C6B2F'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [foto(2, { nombre: 'Alitas búfalo' }), foto(3, { nombre: 'Tacos al pastor' })], trabajos: [], equipo: [], local: [foto(5, { tipo: 'foto_local' }), foto(6, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [],
  menu_texto: [{ seccion: 'Botanas', items: [{ nombre: 'Alitas búfalo', precio: '$165', descripcion: 'Diez piezas.' }, { nombre: 'Nachos', precio: '$145' }] }, { seccion: 'Tacos', items: [{ nombre: 'Tacos al pastor', precio: '$95' }] }] });
const textos = { variantes: Array.from({ length: 40 }, () => ({ titular: 'Buenos ratos con buenos amigos', subtitulo: 'Cocina de barra para compartir', cta: 'Pide por WhatsApp' })), info: [], sobre: 'Abrimos en 2019.\n\nCocina de barra.' };

test('el titular se parte en dos renglones con la palabra de enlace en cursiva, y el año sale de la historia', () => {
  assert.deepEqual(titularCantina('Buenos ratos con buenos amigos'), { a: 'Buenos ratos', cursiva: 'con', b: 'buenos amigos' });
  assert.deepEqual(titularCantina('Tacos, alitas y cerveza fría'), { a: 'Tacos, alitas', cursiva: 'y', b: 'cerveza fría' });
  assert.deepEqual(titularCantina('Cocina norteña abierta tarde'), { a: 'Cocina norteña', cursiva: '', b: 'abierta tarde' });
  assert.equal(anioDesde('Abrimos en 2019 dentro de la cervecería'), '2019');
  assert.equal(anioDesde('Cocina de barrio'), '');
});

test('la AJ entra por el camino de restaurantes solo si se pide, con el menú del cliente', async () => {
  const normal = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' });
  // Aprobada el 12-dic-2026: con fotos reales y menú sale sola y va antes que las A–F.
  const letras = normal.paginas.map((p) => p.letra);
  assert.ok(letras.includes('AJ'), 'aprobada: sale sola con el material del cliente');
  assert.ok(letras.indexOf('AJ') < letras.indexOf('A'), 'va antes que las A–F');
  const r = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: 'AJ' });
  assert.deepEqual(r.paginas.map((p) => [p.letra, p.nombre]), [['AJ', 'Cantina']], '"AJ" no arma también la A');
  const { html } = r.paginas[0];
  assert.match(html, /<body class="l-cantina">/);
  assert.match(html, /<h1><span class="ca-l1"><i class="ca-est">/);
  assert.match(html, /<em>con<\/em>/);
  assert.match(html, /role="tab" id="ca-t0" aria-controls="ca-g0" aria-selected="true">Botanas<\/button>/);
  assert.match(html, /\$165/);
  assert.match(html, /¿Hacen reservaciones\?/);
  assert.match(html, /Sirviendo en Monterrey desde 2019/);
  assert.match(html, /family=Big\+Shoulders\+Display/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.equal((html.match(/class="mapa"/g) || []).length, 1, 'un solo mapa');
  assert.equal(r.faltan.length, 0);
});

test('la AJ también se arma por la plantilla general, usa todas las fotos y ninguna se repite', () => {
  const b = { ...brief, negocio: { ...brief.negocio, arquetipo: 'tienda' }, oferta: { items: [{ nombre: 'Caja de botanas', precio_o_rango: '$300' }] } };
  const m = mat(); delete m.menu_texto;
  const [p] = paginasGenerales({ brief: b, mat: m, textos, pares: [{ titulos: 'Gloock', cuerpo: 'Hanken Grotesk', estilo: 'elegante' }], urlFuentes: () => '', solo: 'AJ' });
  assert.equal(p.letra, 'AJ');
  assert.match(p.html, /Caja de botanas/);
  assert.deepEqual(validarMaterial(p.html, m), []);
  assert.deepEqual(fotosRepetidas(p.html, m), []);
});
