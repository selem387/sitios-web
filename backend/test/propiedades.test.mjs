import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { limpiarPropiedad, conPropiedades, paginaPropiedad, precioTexto, numeroWhatsapp, claveBot, mensajeWhatsapp } from '../src/panel/propiedades.js';
import { ideaDePropiedad } from '../src/panel/publicador.js';

const HTML = '<html><head><title>X</title><meta name="description" content="d"></head><body class="l-portada"><header class="barra"><nav><a href="#servicios">Servicios</a></nav></header><main><section class="hero h-portada"><h1>Hola</h1></section><section class="sec" id="servicios">S</section></main><footer>F</footer><a class="wa" href="https://wa.me/52999?text=x" target="_blank">wa</a></body></html>';
const P = { id: 3, slug: 'casa-cholul-p-1', creado: '2026-11-06', imagenes: ['https://x/1.jpg', 'https://x/2.jpg'], datos: limpiarPropiedad({ titulo: 'Casa en Cholul', operacion: 'venta', tipo: 'casa', precio: '3,500,000', recamaras: '3', banos: '2.5', colonia: 'Cholul', ciudad: 'Mérida', amenidades: 'Alberca\nTerraza', descripcion: 'Bonita.\n\nCon jardín.' }) };

test('la ficha se valida y normaliza', () => {
  assert.equal(P.datos.precio, 3500000);
  assert.deepEqual(P.datos.amenidades, ['Alberca', 'Terraza']);
  assert.throws(() => limpiarPropiedad({}), /título/);
  assert.equal(limpiarPropiedad({ titulo: 'x', operacion: 'trueque' }).operacion, 'venta');
  assert.equal(precioTexto({ precio: 15000, moneda: 'MXN', operacion: 'renta' }), '$15,000 MXN al mes');
});

test('la sección de propiedades va después de la portada y en el menú', () => {
  const h = conPropiedades(HTML, [P], { base: '/s/demo' });
  assert.ok(h.indexOf('id="propiedades"') > h.indexOf('h-portada') && h.indexOf('id="propiedades"') < h.indexOf('id="servicios"'));
  assert.match(h, /<nav><a href="#propiedades">Propiedades<\/a>/);
  assert.match(h, /href="\/s\/demo\/propiedad\/casa-cholul-p-1"/);
  assert.equal(conPropiedades(HTML, []), HTML);
});

test('la ficha pública conserva el diseño y lleva WhatsApp con la propiedad', () => {
  const h = paginaPropiedad(HTML, P, { base: '', url: 'https://inmo.mx/propiedad/casa-cholul-p-1', negocio: 'Inmo', wa: '529991112233' });
  assert.match(h, /<header class="barra">/);
  assert.match(h, /<h1>Casa en Cholul<\/h1>/);
  assert.match(h, /RealEstateListing/);
  const liga = new URL(h.match(/<a class="wa-ficha" href="([^"]+)"/)[1].replace(/&amp;/g, '&'));
  assert.equal(liga.origin + liga.pathname, 'https://wa.me/529991112233');
  assert.equal(liga.searchParams.get('text'), 'Hola, me interesa la propiedad "Casa en Cholul"');
  assert.match(h, /Preguntar por WhatsApp/);
  assert.equal((h.match(/wa\.me/g) || []).length, 1, 'un solo botón de WhatsApp: el flotante del diseño se quita');
  assert.match(h, /<nav><a href="\/#servicios">/);
  assert.doesNotMatch(h, /id="servicios"/);
});

test('la idea para redes usa solo datos de la ficha', () => {
  const i = ideaDePropiedad(P, 'https://inmo.mx/propiedad/casa-cholul-p-1');
  assert.match(i, /\$3,500,000 MXN/);
  assert.match(i, /3 recámaras/);
  assert.match(i, /no inventes/);
});

test('un precio con "$1" no rompe la página (bug de marcadores de reemplazo)', () => {
  const T = { ...P, slug: 't', datos: { ...P.datos, titulo: 'Terreno', precio: 1200000 } };
  const h = conPropiedades(HTML, [T]);
  assert.match(h, /\$1,200,000 MXN/);
  assert.equal((h.match(/class="hero/g) || []).length, 1);
  const f = paginaPropiedad(HTML, T, { wa: '52999' });
  assert.match(f, /\$1,200,000 MXN/);
});

// Lo que hace el bot con el primer mensaje: busca una clave en el texto y toma cualquier liga como ficha de una casa nueva.
// Misma regla que CODIGO_RE de pauta-meta-inmobiliaria/portal/organico.py, más el token IAP- de los anuncios.
const loQueLeeElBot = (texto) => ({
  clave: texto.toUpperCase().match(/IAP-[A-F0-9]{8}/)?.[0] || texto.toUpperCase().match(/(?:^|[^0-9A-Z])(IA(?=[0-9A-Z]{0,3}[0-9])[0-9A-Z]{4})(?![0-9A-Z])/)?.[1] || null,
  liga: /https?:\/\//i.test(texto),
});

test('el mensaje lleva la clave que reconoce el bot, sin liga y sin la clave interna', () => {
  const T = { ...P, clave_bot: 'IA74MF', datos: { ...P.datos, titulo: 'Casa "Zamia" & jardín 100%', clave: 'IA-332' } };
  const h = paginaPropiedad(HTML, T, { url: 'https://inmo.mx/propiedad/z', wa: '529991112233' });
  const texto = new URL(h.match(/<a class="wa-ficha" href="([^"]+)"/)[1].replace(/&amp;/g, '&')).searchParams.get('text');
  assert.equal(texto, 'Hola, me interesa la propiedad "Casa "Zamia" & jardín 100%". Clave: IA74MF');
  assert.deepEqual(loQueLeeElBot(texto), { clave: 'IA74MF', liga: false });
  assert.deepEqual(loQueLeeElBot(mensajeWhatsapp({ ...T, clave_bot: 'IAP-22B59821' })), { clave: 'IAP-22B59821', liga: false });
});

test('sin clave del bot, o con una que el bot no reconoce, el mensaje va sin clave', () => {
  for (const clave_bot of [undefined, null, '', 'IA-332', 'IAGRBL', 'IA74M', 'IA74MFX', 'IAP-123']) {
    const texto = mensajeWhatsapp({ ...P, clave_bot, datos: { ...P.datos, clave: 'IA-332' } });
    assert.equal(texto, 'Hola, me interesa la propiedad "Casa en Cholul"');
    assert.equal(loQueLeeElBot(texto).clave, null);
  }
  assert.equal(claveBot(' ia74mf '), 'IA74MF');
});

test('las claves sembradas de Ángeles las reconoce el bot y ninguna se repite', async () => {
  const s = JSON.parse(await fs.readFile(new URL('../src/semillas/angelesalatorre/semilla.json', import.meta.url), 'utf8'));
  const claves = Object.values(s.claves_bot);
  assert.ok(claves.length >= 25);
  for (const c of claves) assert.equal(loQueLeeElBot(mensajeWhatsapp({ ...P, clave_bot: c })).clave, c);
  assert.equal(new Set(claves).size, claves.length);
});

test('sin número la ficha sale sin botón de WhatsApp (nunca uno roto)', () => {
  const sin = HTML.replace(/<a class="wa"[\s\S]*?<\/a>/, '');
  for (const wa of [null, undefined, '']) assert.doesNotMatch(paginaPropiedad(sin, P, { url: 'https://inmo.mx/x', wa }), /wa\.me|wa-ficha/);
});

test('número de WhatsApp: agrega la lada de México y descarta los incompletos', () => {
  assert.equal(numeroWhatsapp('999 111 2233'), '529991112233');
  assert.equal(numeroWhatsapp('+52 1 999 111 2233'), '529991112233');
  assert.equal(numeroWhatsapp('+529991112233'), '529991112233');
  assert.equal(numeroWhatsapp('0034 612 345 678'), '34612345678');
  for (const v of ['', null, undefined, '12345', 'pendiente']) assert.equal(numeroWhatsapp(v), null);
});
