// Imagen del menú desde el panel y QR en el dominio del restaurante (19-dic-2026, pedidos de Sebastián, caso La Trankera).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { seccionesMenu, precioTexto, repartir, sitioParaEstilos, letrasDelSitio, htmlMenuImpreso, partirPaginas, pdfMenu, crearMenuImpreso, SECCION_DESTACADOS } from '../src/generador/restaurante/menu_impreso.js';
import { archivoDeRuta, ligasQr, ligasMenuImagen, RUTAS_ARCHIVOS, baseSitio, textosEntregaMenu } from '../src/panel/menu_imagen.js';
import { paginaBistro } from '../src/generador/opciones/bistro/bistro.js';
import { paginaPanel } from '../src/panel/pagina.js';
import { panelDe } from '../src/ari2/agente.js';

const SECS = {
  'EMPANADAS ARGENTINAS': [['Carne de res', '50'], ['Jamon y queso', '50'], ['Espinaca y queso', '50'], ['Elote y queso', '50'], ['ORDEN DE 3 (sabores a elegir)', '135'], ['PRECIO ESPECIAL POR DOCENA', '450']],
  ENTRADAS: [['Provoleta', '120', 'Queso provolone a la parrilla con orégano y chimichurri'], ['Chorizo argentino', '95'], ['Morcilla', '95'], ['Mollejas', '180', 'Mollejas de res a la parrilla con limón']],
  TORTAS: [['Choripán', '110', 'Chorizo argentino, chimichurri y criolla en pan francés'], ['Milanesa napolitana', '135'], ['Lomito completo', '165']],
  'HAMBURGUESAS CON PAPAS': [['Clásica', '130'], ['Trankera', '165', 'Doble carne, huevo frito, tocino y queso'], ['Pollo crispy', '140']],
  'TACOS ORDEN DE 2': [['Arrachera', '110'], ['Chorizo argentino', '95'], ['Vacío', '120']],
  PASTAS: [['Ravioles de ricota', '165', 'Con salsa pomodoro o crema'], ['Ñoquis', '150'], ['Sorrentinos de jamón y queso', '175']],
  BURROS: [['Arrachera', '140'], ['Milanesa', '130']],
  'CORTES AL CARBON': [['Bife de chorizo 330 gs', '390'], ['Rib Eye de 600 gs', '620'], ['Arrachera para 2 personas', '550', 'Con papas, ensalada y chimichurri'], ['Vacío 400 gs', '360']],
};
/** Menú del panel como el de La Trankera; extra = secciones de 10 bebidas de más (para forzar 2 hojas). */
function menuTrankera(extra = 0) {
  const secciones = Object.entries(SECS).map(([seccion, its]) => ({ seccion, items: its.map(([nombre, precio, descripcion = '']) => ({ nombre, precio, descripcion })) }));
  for (let k = 0; k < extra; k++) secciones.push({ seccion: `BEBIDAS ${k + 1}`, items: Array.from({ length: 10 }, (_, i) => ({ nombre: `Bebida especial ${k + 1}-${i + 1}`, precio: String(35 + i * 5), descripcion: i % 3 ? '' : 'Preparada en casa con fruta de temporada' })) });
  secciones.push({ seccion: 'Solo en "Lo más pedido"', solo_destacados: true, items: [{ nombre: 'Choripán + Papas + Empanada + Agua Fresca', precio: '189', foto: { url: 'x' }, destacado: true }] });
  return { v: 2, secciones };
}
const nItems = (secs) => secs.reduce((a, s) => a + s.items.length, 0);
function sitioTrankera() {
  const m = menuTrankera(0);
  const menu = { categorias: m.secciones.filter((s) => !s.solo_destacados).map((s) => ({ nombre: s.seccion, items: s.items })) };
  return paginaBistro({ brief: { negocio: { nombre: 'La Trankera', arquetipo: 'restaurante' } }, mat: {}, nombre: 'La Trankera', letra: 'AI', pal: { primary: '#1E3A8A', fg: '#1E3A8A', bg: '#FAF7F0' }, t: { titular: 'Tu antojo argentino' }, menu });
}

test('precios: el número sale con signo de pesos; lo que ya trae texto se respeta', () => {
  assert.equal(precioTexto('50'), '$50');
  assert.equal(precioTexto('1,250'), '$1,250');
  assert.equal(precioTexto('50 / 90'), '$50 / $90');
  assert.equal(precioTexto('$135'), '$135');
  assert.equal(precioTexto('Precio de temporada'), 'Precio de temporada');
  assert.equal(precioTexto(''), '');
});

test('solo "Lo más pedido": fuera fotos sueltas sin precio, repetidas o que ya están en la carta (La Trankera real)', () => {
  const m = { v: 2, secciones: [{ seccion: 'TACOS', items: [{ nombre: 'Arrachera', precio: '145' }] }, { seccion: 'Solo en "Lo más pedido"', solo_destacados: true, items: [
    { nombre: 'Tortas', precio: '' }, { nombre: 'Coca-Cola con lima y hielo', precio: '' }, { nombre: 'POSTRES Y CAFÉ', precio: '45' }, { nombre: 'POSTRES Y CAFÉ', precio: '45' },
    { nombre: 'ARRACHERA', precio: '145' }, { nombre: 'Chimichurri', precio: '155' }] }] };
  const s = seccionesMenu(m);
  assert.deepEqual(s.map((x) => x.titulo), ['Tacos', SECCION_DESTACADOS]);
  assert.deepEqual(s[1].items.map((i) => i.nombre), ['Postres y café', 'Chimichurri']);
  const sinNada = seccionesMenu({ v: 2, secciones: [{ seccion: 'A', items: [{ nombre: 'x', precio: '1' }] }, { seccion: 'S', solo_destacados: true, items: [{ nombre: 'Tortas' }] }] });
  assert.deepEqual(sinNada.map((x) => x.titulo), ['A'], 'sin platillos con precio no sale la sección');
});

test('van TODOS los platillos de la carta; los de solo "Lo más pedido" con precio al final con ese nombre', () => {
  const s = seccionesMenu(menuTrankera(0));
  const total = Object.values(SECS).reduce((a, x) => a + x.length, 0) + 1;
  assert.equal(nItems(s), total);
  assert.equal(s[s.length - 1].titulo, SECCION_DESTACADOS);
  assert.equal(s[0].items[0].precio, '50', 'sin signo de pesos (buenas prácticas de menú)');
  assert.deepEqual(seccionesMenu({ v: 2, secciones: [{ seccion: 'X', items: [{ nombre: '' }] }] }), [], 'sin platillos no hay secciones');
});

test('repartir en 2 hojas: mismo orden, nada se pierde, pesos parecidos, y una sección solo se parte con 2+ platillos de cada lado', () => {
  const s = seccionesMenu(menuTrankera(5));
  for (const k of [1, 2, 3]) {
    const p = repartir(s, k);
    assert.ok(p.length <= k);
    const planos = p.flat().flatMap((x) => x.items.map((i) => i.nombre));
    assert.deepEqual(planos, s.flatMap((x) => x.items.map((i) => i.nombre)), `k=${k}: mismos platillos en el mismo orden`);
    for (const x of p.flat()) if (x.cont || p.flat().some((y) => y !== x && y.titulo === x.titulo)) assert.ok(x.items.length >= 2, 'una parte de sección con un solo platillo');
  }
  const [a, b] = repartir(s, 2);
  const w = (pg) => pg.reduce((t, x) => t + 2 + x.items.reduce((q, i) => q + 1 + (i.descripcion ? 1 : 0), 0), 0);
  assert.ok(Math.abs(w(a) - w(b)) / (w(a) + w(b)) < 0.25, 'las dos hojas pesan parecido');
});

test('el sitio se usa solo por sus estilos: sin scripts ni fotos, con su dirección base, y se toman sus letras', () => {
  const html = sitioTrankera();
  const limpio = sitioParaEstilos(`${html}<script>alert(1)</script><img src="/chat/archivos/a.jpg" srcset="a 1x">`, 'https://latrankera.com.mx/');
  assert.ok(!/<script/i.test(limpio));
  assert.ok(!/<img\b[^>]*\ssrc=/i.test(limpio) && /data-src="\/chat\/archivos\/a\.jpg"/.test(limpio));
  assert.match(limpio, /<base href="https:\/\/latrankera\.com\.mx\/">/);
  const { links } = letrasDelSitio(html);
  assert.ok(links.some((l) => /Instrument\+Serif/.test(l) && /Courier\+Prime/.test(l)), 'las letras de la plantilla Bistró');
});

test('el HTML de la imagen lleva el sitio escondido, los datos y no se puede romper con un nombre de platillo', () => {
  const secs = seccionesMenu({ v: 2, secciones: [{ seccion: 'Raros', items: [{ nombre: '</script><script>x()</script>', precio: '1' }] }] });
  const h = htmlMenuImpreso({ secciones: secs, nombre: 'La Trankera', sitioHtml: sitioTrankera(), baseUrl: 'https://latrankera.com.mx/', dominio: 'latrankera.com.mx' });
  assert.match(h, /<iframe id="sitio"[^>]*srcdoc="/);
  assert.equal((h.match(/<\/script>/g) || []).length, 2, 'solo los dos scripts propios');
  assert.match(h, /function repartir\(/);
});

test('el PNG del render se parte en hojas carta y el PDF sale en carta con una hoja por imagen', async () => {
  const hoja = (color) => sharp({ create: { width: 1700, height: 2200, channels: 3, background: color } }).png().toBuffer();
  const dos = await sharp({ create: { width: 1700, height: 4400, channels: 3, background: '#fff' } }).composite([{ input: await hoja('#123456'), top: 2200, left: 0 }]).png().toBuffer();
  const p = await partirPaginas(dos);
  assert.equal(p.length, 2);
  for (const x of p) assert.deepEqual([(await sharp(x).metadata()).width, (await sharp(x).metadata()).height], [1700, 2200]);
  assert.equal((await partirPaginas(await hoja('#fff'))).length, 1);
  const pdf = await PDFDocument.load(await pdfMenu(p));
  assert.equal(pdf.getPageCount(), 2);
  assert.deepEqual(Object.values(pdf.getPage(0).getSize()), [612, 792]);
});

test('crearMenuImpreso con un render de prueba: 1 hoja → 1 PNG y PDF; menú vacío avisa qué hacer', async () => {
  let html = '';
  const imagen = async (h) => { html = h; return sharp({ create: { width: 1700, height: 2200, channels: 3, background: '#fff' } }).png().toBuffer(); };
  const r = await crearMenuImpreso({ menu: menuTrankera(0), nombre: 'La Trankera', sitioHtml: sitioTrankera(), baseUrl: 'https://latrankera.com.mx/', urlMenu: 'https://latrankera.com.mx/menu' }, { imagen });
  assert.equal(r.paginas.length, 1);
  assert.ok(r.pdf.length > 1000);
  assert.match(html, /"dominio":"latrankera\.com\.mx"/, 'al pie va su dominio');
  assert.match(html, /"qr":"data:image\/png;base64,/, 'y el QR a su página del menú');
  await assert.rejects(crearMenuImpreso({ menu: { v: 2, secciones: [] } }, { imagen }), /Menú, precios y fotos/);
});

test('QR, tarjetas e imagen del menú se sirven en el dominio del sitio con nombres fijos', () => {
  const sv = { dominio: 'latrankera.com.mx', slug: 'la-trankera' };
  assert.equal(baseSitio(sv), 'https://latrankera.com.mx');
  const r = ligasQr({ url_menu: 'https://latrankera.com.mx/menu', qr: 'https://api.x/chat/archivos/qr-menu-abc.png', tarjetas: 'https://api.x/chat/archivos/tarjetas-mesa-abc.pdf' }, baseSitio(sv));
  assert.equal(r.qr, 'https://latrankera.com.mx/qr-menu.png');
  assert.equal(r.tarjetas, 'https://latrankera.com.mx/tarjetas-de-mesa.pdf');
  assert.equal(r.url_menu, 'https://latrankera.com.mx/menu');
  assert.match(r.qr_archivo, /qr-menu-abc\.png$/, 'el archivo original queda para adjuntarlo por WhatsApp');
  const l = ligasMenuImagen({ paginas: ['menu-1-a.png', 'menu-2-b.png'], pdf: 'menu-c.pdf', creado: '2026-12-19T10:00:00Z' }, baseSitio(sv));
  assert.match(l.paginas[0], /^https:\/\/latrankera\.com\.mx\/menu\.png\?v=/);
  assert.match(l.paginas[1], /^https:\/\/latrankera\.com\.mx\/menu-2\.png\?v=/);
  assert.match(l.pdf, /^https:\/\/latrankera\.com\.mx\/menu\.pdf\?v=/);
  assert.equal(ligasMenuImagen(null, 'x'), null);
  for (const ruta of ['/qr-menu.png', '/tarjetas-de-mesa.pdf', '/menu.png', '/menu-2.png', '/menu.pdf']) assert.ok(RUTAS_ARCHIVOS.test(ruta), ruta);
  for (const ruta of ['/menu', '/menu.jpg', '/qr-menu.png/x', '/../menu.png']) assert.ok(!RUTAS_ARCHIVOS.test(ruta), ruta);
});

test('cada ruta lleva solo a los archivos guardados de ESE sitio (nada de nombres de otro lado)', () => {
  const brief = { marca: { qr_menu: { qr: 'https://api.x/chat/archivos/qr-menu-abc.png', tarjetas: 'https://api.x/chat/archivos/tarjetas-mesa-abc.pdf' }, menu_imagen: { paginas: ['menu-1-a.png', 'menu-2-b.png'], pdf: 'menu-c.pdf' } } };
  assert.deepEqual(archivoDeRuta(brief, '/qr-menu.png'), { nombre: 'qr-menu-abc.png', tipo: 'image/png', descarga: 'qr-menu.png' });
  assert.equal(archivoDeRuta(brief, '/tarjetas-de-mesa.pdf').tipo, 'application/pdf');
  assert.equal(archivoDeRuta(brief, '/menu.png').nombre, 'menu-1-a.png');
  assert.equal(archivoDeRuta(brief, '/menu-2.png').nombre, 'menu-2-b.png');
  assert.equal(archivoDeRuta(brief, '/menu-3.png'), null);
  assert.equal(archivoDeRuta(brief, '/menu-1.png'), null);
  assert.equal(archivoDeRuta(brief, '/menu.pdf').nombre, 'menu-c.pdf');
  assert.equal(archivoDeRuta({ marca: { menu_imagen: { paginas: ['../../etc/passwd'] } } }, '/menu.png'), null);
  assert.equal(archivoDeRuta({}, '/qr-menu.png'), null);
});

test('el panel de restaurantes trae "Imagen de tu menú" y su script es JavaScript válido; Ari la conoce', () => {
  const html = paginaPanel({});
  assert.match(html, /function menuImgSec\(/);
  assert.match(html, /S\.appendChild\(menuImgSec\(\)\)/);
  assert.match(html, /\/menu-imagen/);
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(m[1]));
  assert.ok(panelDe({ negocio: { arquetipo: 'restaurante' } }).secciones.some((s) => /Imagen de tu menú/.test(s)));
  assert.ok(!panelDe({ negocio: { arquetipo: 'servicios' } }).secciones.some((s) => /Imagen de tu menú/.test(s)));
});

// Con un Chrome de verdad: arma la imagen como el servicio render y revisa que la letra quepa en 1 hoja (menú normal) o
// en 2 (menú largo), sin pasarse del tamaño mínimo. Se salta si no hay Chrome (en GitHub Actions sí hay).
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'].find((p) => p && fs.existsSync(p));
test('en Chrome: menú normal en 1 hoja con letra ≥15 px; menú largo en 2 hojas con letra ≥13 px; con todos los platillos', { skip: !CHROME && 'sin Chrome' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-'));
  for (const [extra, hojas, min] of [[0, 1, 15], [5, 2, 13]]) {
    const secs = seccionesMenu(menuTrankera(extra));
    const f = path.join(dir, `m${extra}.html`);
    fs.writeFileSync(f, htmlMenuImpreso({ secciones: secs, nombre: 'La Trankera', sitioHtml: sitioTrankera(), baseUrl: 'https://latrankera.com.mx/', dominio: 'latrankera.com.mx' }));
    const dom = execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=850,1100', '--virtual-time-budget=20000', '--dump-dom', `file://${f}`], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
    const body = dom.match(/<body([^>]*)>/)[1];
    assert.match(body, /data-listo="1"/);
    assert.ok(!/data-error/.test(body), body);
    assert.ok(!/data-excedido/.test(body), 'no se pasó del tamaño');
    assert.equal(Number(body.match(/data-paginas="(\d+)"/)[1]), hojas, `extra=${extra}`);
    assert.ok(Number(body.match(/data-letra="([\d.]+)"/)[1]) >= min);
    for (const s of secs) for (const i of s.items) assert.ok(dom.includes(i.nombre.replace(/&/g, '&amp;')), `falta ${i.nombre}`);
  }
});

test('tarjetas de mesa: el nombre largo va en dos líneas y no toca el marco', async () => {
  const { lineasNombre } = await import('../src/generador/restaurante/qr_mesa.js');
  assert.deepEqual(lineasNombre('Café Luz'), { lineas: ['Café Luz'], fz: 84 });
  const t = lineasNombre('Restaurant argentino La Trankera');
  assert.deepEqual(t.lineas, ['Restaurant argentino', 'La Trankera']);
  for (const n of ['Restaurant argentino La Trankera', 'Taquería y Parrilla Los Compadres de Mérida Centro']) {
    const r = lineasNombre(n);
    for (const l of r.lineas) assert.ok(l.length * 0.64 * r.fz <= 1095, `${l} cabe`);
  }
});

test('tarjetas de mesa: marco y textos de un solo tono (el del texto del sitio)', async () => {
  const { pngTarjeta, coloresTarjeta } = await import('../src/generador/restaurante/qr_mesa.js');
  const colores = coloresTarjeta({ bg: '#FAF7F0', fg: '#1E3A8A', primary: '#C0392B' });
  const qr = await sharp({ create: { width: 200, height: 200, channels: 3, background: '#000' } }).png().toBuffer();
  const png = await pngTarjeta({ qr, nombre: 'La Trankera', url: 'https://latrankera.com.mx/menu', colores });
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
  const marco = px(Math.round(info.width / 2), 42);
  assert.ok(marco[2] > marco[0], `marco azul, no rojo: ${marco}`);
});

test('mensajes de Ari: ligas completas y visibles en el dominio del sitio, al publicar y al cambiar el menú', () => {
  const b = 'https://latrankera.com.mx';
  const pub = textosEntregaMenu(b, { paginas: 2 }).join('\n');
  for (const l of [`${b}/menu`, `${b}/qr-menu.png`, `${b}/tarjetas-de-mesa.pdf`, `${b}/menu.png`, `${b}/menu-2.png`, `${b}/menu.pdf`]) assert.ok(pub.includes(l), l);
  assert.ok(!/\]\(|<a |\?v=/.test(pub), 'sin ligas escondidas detrás de texto ni parámetros');
  const cambio = textosEntregaMenu(b, { paginas: 1, primera: false, qr: false });
  assert.equal(cambio.length, 1);
  assert.match(cambio[0], /^Actualicé la imagen de tu menú/);
  assert.ok(cambio[0].includes(`${b}/menu.png`) && !cambio[0].includes('menu-2'));
  assert.equal(textosEntregaMenu(b, { primera: false, qr: true }).length, 2, 'con QR nuevo también avisa del QR y las tarjetas');
  assert.ok(!textosEntregaMenu(b, { menu: false }).join('').includes(`${b}/menu.png`), 'sin imagen no promete la imagen');
});

test('menú impreso (20-dic-2026): promociones primero, foto de cada platillo sin repetir, sin líneas de puntos', () => {
  const foto = (n) => ({ url: `https://img.test/${n}.jpg` });
  const s = seccionesMenu({ v: 2, secciones: [
    { seccion: 'TACOS', items: [{ nombre: 'Arrachera', precio: '$145.00', foto: foto('a') }, { nombre: 'Sirloin', precio: '130', foto: foto('a') }] },
    { seccion: 'Combo Estrella', items: [{ nombre: 'Choripán + papas', precio: '199', foto: foto('b') }] },
  ] }, { promociones: [{ titulo: 'Empanadas Argentinas', precio: '$135', descripcion: 'Caseras', foto: foto('p') }, { titulo: '', foto: null }] });
  assert.deepEqual(s.map((x) => x.titulo), ['Promociones', 'Combo Estrella', 'Tacos']);
  assert.deepEqual(s[0].items, [{ nombre: 'Empanadas Argentinas', precio: '135', descripcion: 'Caseras', foto: 'https://img.test/p.jpg' }]);
  assert.equal(s[2].items[0].precio, '145');
  assert.equal(s[2].items[0].foto, 'https://img.test/a.jpg');
  assert.equal(s[2].items[1].foto, null, 'la misma foto no se repite');
  const h = htmlMenuImpreso({ secciones: s, nombre: 'X' });
  assert.doesNotMatch(h, /dotted/, 'sin líneas de puntos');
  assert.match(h, /class="ft"/, 'el render pone la foto de cada platillo');
});

// 21-dic-2026 (La Trankera real): al ponerle foto a 12 platillos ya no cabían todas en 2 hojas y la imagen se quedó sin
// ninguna foto, ni las de las promociones. Ahora: todas → solo las de las promociones → ninguna.
test('en Chrome: si no caben todas las fotos en 2 hojas, se quedan las de las promociones', { skip: !CHROME && 'sin Chrome' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'menu-fotos-'));
  const px = 'data:image/png;base64,' + (await sharp({ create: { width: 40, height: 40, channels: 3, background: '#c0392b' } }).png().toBuffer()).toString('base64');
  const armar = (extra, todas) => {
    const secs = seccionesMenu(menuTrankera(extra)).map((s) => ({ ...s, items: s.items.map((i, k) => ({ ...i, foto: todas || k === 0 ? px : null })) }));
    return [{ titulo: 'Promociones', items: [{ nombre: 'Empanadas Argentinas', precio: '135', descripcion: 'Caseras y hechas a mano.', foto: px }, { nombre: 'Parrillada para 2 personas', precio: '550', descripcion: 'Con rib eye, arrachera y chorizo argentino.', foto: px }] }, { titulo: 'Combo estrella', items: [{ nombre: 'Choripán + Papas + Empanada + Agua Fresca', precio: '199', descripcion: '', foto: px }] }, ...secs];
  };
  const render = (secs, nombre) => {
    const f = path.join(dir, nombre);
    fs.writeFileSync(f, htmlMenuImpreso({ secciones: secs, nombre: 'La Trankera', sitioHtml: sitioTrankera(), baseUrl: 'https://latrankera.com.mx/', dominio: 'latrankera.com.mx' }));
    const dom = execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=850,1100', '--virtual-time-budget=20000', '--dump-dom', `file://${f}`], { encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'] });
    const body = dom.match(/<body([^>]*)>/)[1];
    assert.match(body, /data-listo="1"/);
    assert.ok(!/data-error/.test(body), body);
    return { body, fotos: body.match(/data-fotos="(\d)"/)[1], paginas: Number(body.match(/data-paginas="(\d+)"/)[1]), imgs: (dom.match(/<img class="ft" src="data:/g) || []).length, dom };
  };
  // Pocas fotos: caben todas.
  const pocas = render(armar(0, false), 'pocas.html');
  assert.equal(pocas.fotos, '2');
  assert.ok(pocas.imgs >= 3 + 3, `todas las fotos (${pocas.imgs})`);
  // Foto en cada platillo de un menú largo: no caben todas; quedan las 3 de promociones y combo, en 2 hojas a lo más.
  const muchas = render(armar(3, true), 'muchas.html');
  assert.equal(muchas.fotos, '1', muchas.body);
  assert.equal(muchas.imgs, 3);
  assert.ok(muchas.paginas <= 2, `hojas: ${muchas.paginas}`);
  assert.ok(!/data-excedido/.test(muchas.body));
  for (const n of ['Empanadas Argentinas', 'Parrillada para 2 personas', 'Bebida especial 3-10']) assert.ok(muchas.dom.includes(n), `falta ${n}`);
});
