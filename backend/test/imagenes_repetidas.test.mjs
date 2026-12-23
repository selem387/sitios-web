import test from 'node:test';
import assert from 'node:assert/strict';
import { sinRepetidas, repetidasPorUrl, revisarRepetidas, colorPrincipal, actualizarRellenos, palabraRelleno } from '../src/generador/imagenes_repetidas.js';
import { completarMaterial } from '../src/generador/validar_material.js';

const L = 'https://x/chat/archivos/logo.png';
const f = (n) => `https://x/chat/archivos/f${n}.jpg`;
const pagina = (galeria) => `<html><body><header><nav><a href="#"><img class="logo" src="${L}"></a><ul><li><a href="#trabajo">Trabajo</a></li><li><a href="#contacto">Contacto</a></li></ul></nav></header>
<main><section id="portada"><div class="slider"><img class="sl-img" src="${f(1)}"><img class="sl-img" src="${f(2)}"></div><h1>Hola</h1></section>
<section id="trabajo"><h2>Nuestro trabajo</h2><div class="grid">${galeria.map((n) => `<figure class="item"><img class="rep-ok" src="${f(n)}"><figcaption>Foto ${n}</figcaption></figure>`).join('')}</div></section>
<section id="contacto"><h2>Contacto</h2><p>Calle 60, Mérida. Llámanos al 999 000 0000 o escríbenos por WhatsApp para pedir informes y horarios de atención.</p></section></main>
<footer><img alt="logo" src="${L}"><p>© Negocio</p></footer></body></html>`;

test('el generador cambia cada copia por un relleno: foto volteada y desenfocada con el texto encima; la galería se queda', async () => {
  const r = sinRepetidas(pagina([1, 2, 3]), { logos: [L] });
  assert.equal(r.quitadas, 2);
  assert.deepEqual(repetidasPorUrl(r.html, { logos: [L] }), []);
  assert.equal((r.html.match(/class="fp-t">Aquí va una foto de tu trabajo</g) || []).length, 2);
  assert.equal((r.html.match(/data-relleno-foto/g) || []).length, 4);
  assert.match(r.html, /scale\(-1\.15,1\.15\)/);
  assert.match(r.html, /blur\(14px\)/);
  assert.equal((r.html.match(/id="foto-pendiente-css"/g) || []).length, 1);
  assert.ok(r.html.includes('id="trabajo"') && r.html.includes('href="#trabajo"') && r.html.includes('Foto 1'));
  assert.deepEqual(await revisarRepetidas(r.html, { logos: [L], huella: async () => null }), []);
  const sola = sinRepetidas(pagina([1, 2]), { logos: [L] });
  assert.ok(sola.html.includes('id="trabajo"'), 'la galería con puras copias no se quita');
});

test('sin relleno (como antes): la de la portada se queda y la copia sale de la galería; el logo sigue en barra y pie', () => {
  const r = sinRepetidas(pagina([1, 2, 3]), { logos: [L], relleno: false });
  assert.equal(r.quitadas, 2);
  assert.deepEqual(repetidasPorUrl(r.html, { logos: [L] }), []);
  assert.equal((r.html.match(/f1\.jpg/g) || []).length, 1);
  assert.equal((r.html.match(/f3\.jpg/g) || []).length, 1);
  assert.equal((r.html.match(/logo\.png/g) || []).length, 2);
  assert.ok(!r.html.includes('Foto 1'), 'se quita la tarjeta completa, con su pie de foto');
  assert.ok(r.html.includes('id="trabajo"'));
});

test('si la galería se queda sin fotos, se quita la sección y su liga del menú', () => {
  const r = sinRepetidas(pagina([1, 2]), { logos: [L], relleno: false });
  assert.ok(!r.html.includes('id="trabajo"'));
  assert.ok(!r.html.includes('href="#trabajo"'));
  assert.ok(r.html.includes('id="contacto"') && r.html.includes('href="#contacto"'));
});

test('completarMaterial entrega la página sin fotos repetidas', () => {
  const mat = { logo: { url: L }, usables: [1, 2, 3].map((n) => ({ clave: `a${n}`, tipo: 'foto_trabajo', urls: [f(n)] })) };
  const r = completarMaterial(pagina([1, 2, 3]), mat);
  assert.deepEqual(r.repetidas, []);
  assert.deepEqual(r.faltan, []);
});

test('la revisión rechaza la misma foto aunque tenga otro nombre, y respeta logo, cinta oculta y visor', async () => {
  const huella = async (u) => ({ 'https://x/chat/archivos/a.jpg': 0b1010n, 'https://x/chat/archivos/a-copia.jpg': 0b1011n, 'https://x/chat/archivos/b.jpg': 0xffff0000n }[u] ?? null);
  const html = `<header><img src="${L}" class="logo"></header>
<section><img src="https://x/chat/archivos/a.jpg"><img src="https://x/chat/archivos/a-copia.jpg?w=800"></section>
<div class="cinta"><div class="pista"><img src="https://x/chat/archivos/b.jpg"></div><div class="pista" aria-hidden="true"><img src="https://x/chat/archivos/b.jpg"></div></div>
<div class="lightbox"><img src="https://x/chat/archivos/b.jpg"></div>
<footer><img src="${L}" alt="logo"></footer>`;
  const m = await revisarRepetidas(html, { logos: [L], huella });
  assert.equal(m.length, 1);
  assert.match(m[0], /foto repetida: a\.jpg aparece 2 veces/);
  assert.deepEqual(await revisarRepetidas(`<img src="${L}"><section><img src="${L}"></section>`, { logos: [L], huella }), [`foto repetida: logo.png aparece 2 veces (ninguna foto debe repetirse, salvo el logo en la barra y el pie)`]);
});

test('el relleno toma el color principal del sitio (oscuro, para letra blanca) y se actualiza desde la primera versión', () => {
  assert.equal(colorPrincipal('<style>:root{--papel:#F6EFE6;--vino:#1D3B12;--rosa:#C9E0A0}</style>'), '#1D3B12');
  assert.equal(colorPrincipal('<style>:root{--bg:#fff;--primary:#0b5d4b;--accent:#ffcc00}</style>'), '#0b5d4b');
  assert.equal(colorPrincipal('<style>:root{--primary:#ffe08a;--fg:#222222}</style>'), '#222222');
  const v1 = `<html><head><style>:root{--primary:#0b5d4b}</style></head><body><ul><li><span class="foto-pendiente" data-relleno-foto style="display:block;position:relative;overflow:hidden;line-height:0"><img src="https://x/a.jpg" style="filter:blur(14px) saturate(.85);transform:scale(-1.15,1.15);object-fit:cover" alt="" aria-hidden="true" loading="lazy" data-relleno-foto><span class="foto-pendiente-txt" style="position:absolute">Aquí va una foto de tu negocio</span></span><p>Hotcakes</p></li></ul></body></html>`;
  const v2 = actualizarRellenos(v1);
  assert.ok(!v2.includes('style="display:block;position:relative'));
  assert.match(v2, /<style id="foto-pendiente-css">[^<]*#0b5d4b/);
  assert.match(v2, /<img src="https:\/\/x\/a\.jpg" alt="" aria-hidden="true" loading="lazy" data-relleno-foto onerror="[^"]*fp-sin[^"]*">/);
  assert.equal(actualizarRellenos(v2), v2);
  // un relleno ya en hoja de estilos pero sin respaldo para foto rota también se actualiza
  const sinOnerror = v2.replace(/ onerror="[^"]*"/, '');
  assert.equal(actualizarRellenos(sinOnerror), v2);
  assert.match(v2, /\.foto-pendiente\.fp-sin\{background/);
});

test('el texto del relleno dice qué foto falta según el giro y la sección', () => {
  const sec = (id, h2) => `<main><section id="${id}"><h2>${h2}</h2><ul><li>`;
  const en = (html, negocio) => palabraRelleno(html, html.length, negocio);
  assert.equal(en(sec('carta', 'Nuestra carta'), { giro: 'Cafetería' }), 'platillo');
  assert.equal(en(sec('carta', 'Nuestra carta'), null), 'producto');
  assert.equal(en(sec('promociones', 'Promociones'), { giro: 'Restaurante' }), 'promoción');
  assert.equal(en(sec('servicios', 'Servicios'), null), 'servicio');
  assert.equal(en(sec('destacados', 'Lo destacado'), null), 'destacado');
  assert.equal(en(sec('propiedades', 'Propiedades'), { giro: 'Inmobiliaria' }), 'propiedad');
  assert.equal(en(sec('trabajo', 'Proyectos'), { giro: 'Despacho de arquitectura' }), 'proyecto');
  assert.equal(en(sec('trabajo', 'Trabajos'), { giro: 'Plomería' }), 'trabajo terminado');
  assert.equal(en(sec('equipo', 'Nuestro equipo'), { giro: 'Plomería' }), 'equipo');
  assert.equal(en('<main><div>', null), 'negocio');
  const v = actualizarRellenos(sinRepetidas(`<html><head></head><body><section id="carta"><h2>Carta</h2><ul><li><img src="https://x/a.jpg"></li><li><img src="https://x/a.jpg"></li></ul></section></body></html>`).html, { negocio: { giro: 'Cafetería' } });
  assert.match(v, /class="fp-t">Aquí va una foto de tu platillo</);
  assert.match(v, /aria-label="Aquí va una foto de tu platillo"/);
});

// 14-dic-2026 (La Burg): la foto de fondo de una banda se rellena ocupando el fondo y sin letrero encima.
test('relleno de una foto de fondo (posición absoluta) ocupa el fondo y no lleva letrero', async () => {
  const { esFotoDeFondo, rellenoFoto, cssRelleno } = await import('../src/generador/imagenes_repetidas.js');
  const html = '<style>.eg-banda-img{position:absolute;inset:0;object-fit:cover}.g img{width:100%}</style><section class="eg-banda"><img class="eg-banda-img" src="a.jpg"></section>';
  assert.equal(esFotoDeFondo(html, '<img class="eg-banda-img" src="a.jpg">'), true);
  assert.equal(esFotoDeFondo(html, '<img class="otra" src="a.jpg">'), false);
  assert.equal(esFotoDeFondo('', '<img style="position:absolute;inset:0" src="a.jpg">'), true);
  const r = rellenoFoto('<img class="eg-banda-img" src="a.jpg">', 'platillo', { fondo: true });
  assert.match(r, /data-fondo>/);
  assert.match(cssRelleno('#c00'), /\.foto-pendiente\[data-fondo\]\{position:absolute;inset:0/);
  assert.match(cssRelleno('#c00'), /\.foto-pendiente\[data-fondo\] \.foto-pendiente-txt\{display:none\}/);
  const act = actualizarRellenos(html.replace('<img class="eg-banda-img" src="a.jpg">', rellenoFoto('<img class="eg-banda-img" src="a.jpg">', 'platillo')));
  assert.match(act, /data-fondo>/);
  assert.equal((act.match(/class="foto-pendiente"/g) || []).length, 1);
});

test('el mapa no toca la orilla de la pantalla', async () => {
  const { mapaHTML } = await import('../src/generador/datos_brief.js');
  const m = mapaHTML({ negocio: { nombre: 'X', direccion: 'Calle 1, Mérida' } });
  if (m) assert.match(m, /max-width:min\(980px,calc\(100% - 32px\)\)/);
});

test('sinRepetidasPorHuella cambia por relleno la misma foto con otro nombre (23-dic-2026, Coyote Maya AK)', async () => {
  const { sinRepetidasPorHuella } = await import('../src/generador/imagenes_repetidas.js');
  const huella = async (u) => (/plaza/.test(u) ? 0b1010n : /otra/.test(u) ? 0b111100001111n : null);
  const html = '<main><section id="mas"><div class="mas-g"><figure><img src="/m/plaza-a.jpg" alt=""></figure><figure><img src="/m/otra.jpg" alt=""></figure><figure><img src="/m/rec-plaza-b.jpg" alt=""></figure></div></section></main>';
  const r = await sinRepetidasPorHuella(html, { huella });
  assert.equal(r.quitadas, 1);
  assert.match(r.html, /<img src="\/m\/plaza-a\.jpg"/);
  assert.match(r.html, /data-relleno-foto[\s\S]*rec-plaza-b\.jpg/);
  assert.match(r.html, /<style id="foto-pendiente-css">/);
  const sin = await sinRepetidasPorHuella('<img src="/m/a.jpg"><img src="/m/b.jpg">', { huella: async () => null });
  assert.equal(sin.quitadas, 0);
});

test('el relleno sin proporción de la plantilla queda 4:3, con la menor prioridad (Coyote Maya AK, 23-dic)', async () => {
  const { cssRelleno } = await import('../src/generador/imagenes_repetidas.js');
  const css = cssRelleno('#c00');
  assert.match(css, /:where\(\.foto-pendiente:not\(\[data-fondo\]\)\)>img\{aspect-ratio:4\/3\}/);
});

test('la misma foto recortada (se parece el centro, no la foto entera) también pasa a relleno (Coyote Maya, 23-dic)', async () => {
  const { sinRepetidasPorHuella, revisarRepetidas } = await import('../src/generador/imagenes_repetidas.js');
  const huella = async (u) => (/chila-a/.test(u) ? 0b1n : /chila-b/.test(u) ? 0xffffffffn : 0xf0f0f0f0f0n);
  const centro = async (u) => (/chila/.test(u) ? 0b1010n : /otra/.test(u) ? 0xff00ff00ffn : null);
  const html = '<section><img src="/m/chila-a.jpg"><img src="/m/otra.jpg"><img src="/m/chila-b.jpg"></section>';
  const r = await sinRepetidasPorHuella(html, { huella, centro });
  assert.equal(r.quitadas, 1);
  assert.match(r.html, /chila-a\.jpg/);
  assert.match(r.html, /<span class="foto-pendiente"[^>]*><img src="\/m\/chila-b\.jpg"/);
  assert.match(r.html, /<img src="\/m\/otra\.jpg">/);
  const m = await revisarRepetidas(html, { huella, centro });
  assert.equal(m.length, 1);
  assert.match(m[0], /chila-a\.jpg aparece 2 veces/);
});

test('la huella solo baja fotos de nuestros propios servicios (23-dic)', async () => {
  const { huellaDe, huellaCentroDe } = await import('../src/generador/imagenes_repetidas.js');
  const antes = globalThis.fetch;
  const pedidas = [];
  globalThis.fetch = async (u) => { pedidas.push(String(u)); return { ok: false }; };
  try {
    assert.equal(await huellaDe('https://otro-sitio.com/files/x/f1.jpg'), null);
    assert.equal(await huellaCentroDe('https://otro-sitio.com/files/x/f1.jpg'), null);
    assert.equal(pedidas.length, 0);
    assert.equal(await huellaDe('https://sitios-web-extractor-redes.x6jqxs.easypanel.host/files/abc/f16.jpg'), null);
    assert.deepEqual(pedidas, ['https://sitios-web-extractor-redes.x6jqxs.easypanel.host/files/abc/f16.jpg']);
  } finally { globalThis.fetch = antes; }
});
