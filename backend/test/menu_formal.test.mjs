// Página formal del menú (20-dic-2026, Sebastián): la que abre el QR es solo el menú, con foto de cada platillo y las
// promociones, siguiendo buenas prácticas de menú (precios sin $, destacados en recuadro, sin repetir fotos).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/generador/restaurante/menu_formal.js';
import { contraste } from '../src/entrevista/tema.js';

const foto = (n) => ({ url: `https://img.test/${n}.jpg`, img: `https://img.test/${n}.jpg`, ancho: 900, alto: 600 });
export const MENU = {
  v: 2,
  secciones: [
    { seccion: 'Empanadas', items: [
      { nombre: 'Empanada de carne', precio: '$45.00', descripcion: 'Carne cortada a cuchillo, horneada', foto: foto('a') },
      { nombre: 'Empanada de jamón y queso', precio: '45', descripcion: '', foto: null },
      { nombre: 'Empanada de humita', precio: '45 pesos', descripcion: 'Elote dulce y queso', foto: foto('b'), destacado: true },
    ] },
    { seccion: 'Parrilla', items: [
      { nombre: 'Bife de chorizo', precio: '$390 PESOS!', descripcion: 'Jugoso, a la leña', foto: foto('c'), destacado: true },
      { nombre: 'Entraña', precio: '350', descripcion: 'Con chimichurri', foto: foto('d'), destacado: true },
      { nombre: 'Vacío', precio: '1,290.00', descripcion: 'Para compartir', foto: foto('e'), destacado: true },
      { nombre: 'Provoleta', precio: '160', descripcion: 'Con orégano', foto: foto('a') },
    ] },
    { seccion: 'Lo más pedido', solo_destacados: true, items: [
      { nombre: 'Choripán', precio: '120', foto: foto('f') },
      { nombre: 'Tortas', precio: '', foto: foto('g') },
      { nombre: 'Entraña', precio: '350', foto: foto('h') },
    ] },
  ],
};
export const PROMOS = [
  { titulo: 'Promo empanadas', precio: '$135', descripcion: '3 empanadas y refresco', foto: foto('p1') },
  { titulo: 'Parrillada para 2', precio: '550', descripcion: 'Bife, chorizo y morcilla', foto: foto('c') },
  { titulo: '', precio: '', descripcion: '', foto: null },
];

test('precioMenu: sin signo de pesos, sin centavos ni "pesos"', () => {
  assert.equal(F.precioMenu('$45.00'), '45');
  assert.equal(F.precioMenu('$390 PESOS!'), '390');
  assert.equal(F.precioMenu('1,290.00'), '1,290');
  assert.equal(F.precioMenu('45 pesos'), '45');
  assert.equal(F.precioMenu('50 / 90'), '50 / 90');
  assert.equal(F.precioMenu('Precio del día'), 'Precio del día');
  assert.equal(F.precioMenu(''), '');
});

test('secciones: destacados primero, máximo 2 en recuadro, Lo más pedido arriba solo con precio y sin repetir la carta, fotos sin repetir', () => {
  const vistas = new Set();
  const promos = F.promocionesFormales(PROMOS, { vistas });
  const s = F.seccionesFormales(MENU, { vistas });
  assert.deepEqual(s.map((x) => x.titulo), ['Lo más pedido', 'Empanadas', 'Parrilla']);
  assert.deepEqual(s[0].items.map((i) => i.nombre), ['Choripán'], 'sin precio o ya en la carta no va');
  assert.equal(s[1].items[0].nombre, 'Empanada de humita');
  assert.equal(s[1].items[0].destacado, true);
  const parrilla = s[2].items;
  assert.deepEqual(parrilla.map((i) => i.nombre).slice(0, 3), ['Bife de chorizo', 'Entraña', 'Vacío']);
  assert.equal(parrilla.filter((i) => i.destacado).length, 2, 'solo dos en recuadro');
  // La foto c ya la usó la parrillada (promoción) y la a la empanada de carne: no se repiten.
  assert.equal(parrilla[0].foto, null);
  assert.equal(parrilla.find((i) => i.nombre === 'Provoleta').foto, null);
  const usadas = [...promos.map((p) => p.foto), ...s.flatMap((x) => x.items.map((i) => i.foto))].filter(Boolean);
  assert.equal(new Set(usadas).size, usadas.length);
  assert.equal(promos.length, 2, 'la promoción vacía no se muestra');
  assert.equal(promos[0].precio, '135');
});

test('la página: solo menú y promociones, con los colores y letras del sitio, sin $ ni líneas de puntos, y escapa el texto', () => {
  const html = F.htmlMenuFormal({
    nombre: 'La <Trankera>', logo: 'https://img.test/logo.png', menu: MENU, promociones: PROMOS,
    paleta: { bg: '#FAF7F0', fg: '#1E3A8A', primary: '#1E3A8A' }, fuentes: { titulos: 'Instrument Serif', cuerpo: 'DM Sans' },
    ligasFuentes: ['https://fonts.googleapis.com/css2?family=DM+Sans'], inicio: '/', wa: 'https://wa.me/529991112233', url: 'https://latrankera.test/menu', contraste,
  });
  assert.match(html, /<title>Menú · La &lt;Trankera&gt;<\/title>/);
  assert.match(html, /id="promociones"/);
  assert.match(html, /Promo empanadas/);
  assert.match(html, /<link rel="canonical" href="https:\/\/latrankera\.test\/menu">/);
  assert.match(html, /--bg:#FAF7F0/);
  assert.match(html, /--fg:#1E3A8A/);
  assert.match(html, /--ft:'Instrument Serif'/);
  assert.match(html, /--fc:'DM Sans'/);
  assert.match(html, /fonts\.googleapis\.com/);
  assert.match(html, /Pedir por WhatsApp/);
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/g, ''), /\$\d/, 'ningún precio con signo de pesos');
  assert.doesNotMatch(html, /dotted|leader|\.\.\.\./);
  assert.match(html, /<a href="#parrilla">Parrilla<\/a>/);
  assert.equal((html.match(/class="it[^"]*\bdest\b/g) || []).length, 3, 'empanadas 1 + parrilla 2 en recuadro');
  assert.doesNotMatch(html, /<section[^>]*id="(portada|contacto|resenas|visitanos)"/);
  assert.doesNotMatch(html, /<script/);
});

test('colores con poco contraste se corrigen para que se lea', () => {
  const c = F.coloresMenu({ bg: '#FFFFFF', fg: '#F5F5F5', primary: '#FAFAFA' }, contraste);
  assert.ok(contraste(c.fg, c.bg) >= 4.5);
  assert.ok(contraste(c.acento, c.bg) >= 3);
});

test('lookDelSitio lee colores y letras del :root de la plantilla (el último gana)', () => {
  const look = F.lookDelSitio(`<style>:root{--bg:#ffffff;--fg:#111111;--p:#aa0000;--ft:'Playfair Display',serif;--fc:'Inter',sans-serif}</style><style>:root{--fg:#1E3A8A;--p:#1E3A8A}</style>`);
  assert.deepEqual(look.paleta, { bg: '#ffffff', fg: '#1E3A8A', primary: '#1E3A8A' });
  assert.deepEqual(look.fuentes, { titulos: 'Playfair Display', cuerpo: 'Inter' });
});

test('versión con fotos mejoradas: fotoDe cambia las ligas de las fotos', () => {
  const html = F.htmlMenuFormal({ nombre: 'X', menu: MENU, promociones: PROMOS, paleta: {}, contraste, fotoDe: (u) => u.replace('img.test', 'mejoradas.test') });
  assert.match(html, /mejoradas\.test\/a\.jpg/);
  assert.doesNotMatch(html, /src="https:\/\/img\.test/);
});

test('con Postgres: la página del menú de un restaurante sale del panel (menú y promociones) con el look de su página', { skip: !process.env.PRUEBAS_PG_URL && 'sin PRUEBAS_PG_URL' }, async () => {
  const crypto = await import('node:crypto');
  const fs = await import('node:fs/promises'); const os = await import('node:os'); const path = await import('node:path');
  const base = await (await import('./ayuda/pg.mjs')).basePropia('menuformal');
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: await fs.mkdtemp(path.join(os.tmpdir(), 'mformal-')), PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const { menuFormal } = await import('../src/panel/index.js');
  await edb.migrar();
  const id = crypto.randomUUID();
  await edb.crear({ id, usuario_id: 'u-mf', canal: 'web' });
  const opcion = { etiqueta: 'AI', letra: 'AI', paleta: { bg: '#FAF7F0', fg: '#8B1A1A', primary: '#8B1A1A' }, tipografia: { titulos: 'Instrument Serif', cuerpo: 'DM Sans' } };
  await edb.guardar(id, { brief: { negocio: { nombre: 'La Trankera Prueba', arquetipo: 'restaurante' }, contacto: { whatsapp: '9991112233' }, marca: { propuestas: { elegido: 'AI', opciones: [opcion] } } } });
  let sv = (await S.crearSitioVivo(await edb.obtener(id), {}), (await edb.q(`UPDATE sitios_vivos SET dominio='latrankera.test' WHERE entrevista_id=$1 RETURNING *`, [id])).rows[0]);
  sv = await S.guardarSeccion(sv, 'menu', MENU);
  sv = await S.guardarSeccion(sv, 'promociones', { items: PROMOS.slice(0, 2) });
  const e = await edb.obtener(id);
  // El dueño pidió letra azul: la página publicada la trae en su :root y el menú la respeta.
  const html = '<style>:root{--bg:#FAF7F0;--fg:#1E3A8A;--p:#1E3A8A}</style>';
  const out = await menuFormal(e, sv, html, { url: 'https://latrankera.test/menu' });
  assert.ok(out, 'restaurante con menú: página formal');
  assert.match(out, /Promo empanadas/);
  assert.match(out, /Parrillada para 2/);
  assert.match(out, /Bife de chorizo/);
  assert.match(out, /--fg:#1E3A8A/);
  assert.match(out, /https:\/\/wa\.me\/529991112233/);
  assert.match(out, /<link rel="canonical" href="https:\/\/latrankera\.test\/menu">/);
  // Un giro que no es restaurante no tiene página de menú formal.
  const otro = crypto.randomUUID();
  await edb.crear({ id: otro, usuario_id: 'u-mf2', canal: 'web' });
  await edb.guardar(otro, { brief: { negocio: { nombre: 'Dentista', arquetipo: 'salud' }, marca: { propuestas: { elegido: 'AI', opciones: [opcion] } } } });
  const sv2 = (await S.crearSitioVivo(await edb.obtener(otro), {}), (await edb.q(`UPDATE sitios_vivos SET dominio='dentista.test' WHERE entrevista_id=$1 RETURNING *`, [otro])).rows[0]);
  assert.equal(await menuFormal(await edb.obtener(otro), sv2, html), null);
});

test('fotos mejoradas: retoque cuadrado, solo de fotos del menú, se guarda una vez y no se pide por huellas raras', async () => {
  const fs = await import('node:fs/promises'); const os = await import('node:os'); const path = await import('node:path');
  const sharp = (await import('sharp')).default;
  process.env.DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'fmej-'));
  const { config } = await import('../src/config.js');
  config.dataDir = process.env.DATA_DIR;
  const FM = await import('../src/panel/fotos_mejoradas.js');
  const original = await sharp({ create: { width: 900, height: 600, channels: 3, background: { r: 150, g: 110, b: 90 } } }).jpeg().toBuffer();
  const urls = FM.fotosDelMenu(MENU, PROMOS);
  assert.ok(urls.includes('https://img.test/a.jpg') && urls.includes('https://img.test/p1.jpg'));
  let pedidas = 0;
  const fetchFn = async () => { pedidas++; return { ok: true, arrayBuffer: async () => original }; };
  const h = FM.huellaFoto('https://img.test/a.jpg');
  const out = await FM.fotoMejorada(h, urls, { fetchFn });
  const m = await sharp(out).metadata();
  assert.deepEqual([m.format, m.width, m.height], ['jpeg', FM.LADO, FM.LADO]);
  const [a, b] = await Promise.all([sharp(original).stats(), sharp(out).stats()]);
  const media = (s) => s.channels.slice(0, 3).map((c) => c.mean);
  const [r0, g0, b0] = media(a), [r1, g1, b1] = media(b);
  assert.ok(r1 / b1 > r0 / b0, 'luz más cálida');
  assert.ok(Math.abs(r1 - r0) < 60 && Math.abs(g1 - g0) < 60, 'sin cambiar el platillo de color');
  await FM.fotoMejorada(h, urls, { fetchFn });
  assert.equal(pedidas, 1, 'la segunda vez sale de lo guardado');
  assert.equal(await FM.fotoMejorada(FM.huellaFoto('https://otro.test/x.jpg'), urls, { fetchFn }), null, 'solo fotos de su menú');
  assert.equal(await FM.fotoMejorada('../../etc/passwd', urls, { fetchFn }), null);
});

test('menú formal: sin mayúsculas gritonas y las secciones de promoción o combo van arriba', () => {
  assert.equal(F.sinGritar('CHORIZO ARG. AL PLATO'), 'Chorizo arg. al plato');
  assert.equal(F.sinGritar('PARRILLADA CHICA (2 PERSONAS)'), 'Parrillada chica (2 personas)');
  assert.equal(F.sinGritar('Jamon y queso'), 'Jamon y queso');
  assert.equal(F.sinGritar('BBQ'), 'BBQ');
  const s = F.seccionesFormales({ secciones: [
    { seccion: 'ENTRADAS', items: [{ nombre: 'GUACAMOLE', precio: '89' }] },
    { seccion: 'Promoción imperdible!', items: [{ nombre: 'Bife', precio: '299' }] },
    { seccion: 'Combo Estrella', items: [{ nombre: 'Choripán + papas', precio: '199' }] },
  ] });
  assert.deepEqual(s.map((x) => x.titulo), ['Promoción imperdible!', 'Combo Estrella', 'Entradas']);
  assert.equal(s[2].items[0].nombre, 'Guacamole');
});
