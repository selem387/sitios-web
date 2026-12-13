import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as B from '../src/panel/blog.js';
import { conPieCompleto } from '../src/panel/pie.js';
import { mapaDelSitio } from '../src/panel/legales.js';
import { config } from '../src/config.js';

const brief = { negocio: { nombre: 'Panadería Lupita', ciudad: 'Puebla' } };
const sitio = '<html lang="es"><head><title>Panadería Lupita</title><!--seo--><meta name="description" content="x"><meta property="og:type" content="website"><!--/seo--><link rel="canonical" href="https://lupita.mx/"></head><body><header><nav id="menu-sitio"><a href="#pan">Pan</a></nav></header><main><p>portada</p></main><section class="pf-std" id="preguntas"><h2>Preguntas frecuentes</h2></section><footer class="viejo">x</footer></body></html>';

const pubs = [
  { id: 'a1', grupo: 'g1', red: 'instagram', marca_id: 'm1', estado: 'publicada', texto: '🥐 Conchas recién horneadas cada mañana. Ven por las tuyas.\n\n#pan #puebla', medios: [{ url: 'https://cdn.x/1.jpg', tipo: 'imagen' }], permalink: 'https://instagram.com/p/1', publicada: '2026-12-10T15:00:00Z' },
  { id: 'a2', grupo: 'g1', red: 'facebook', marca_id: 'm1', estado: 'publicada', codigo: 'LUP7', texto: '🥐 Conchas recién horneadas cada mañana. Ven por las tuyas a la sucursal del centro.\n\nPide por WhatsApp al 22 1234 5678 con el código LUP7', medios: [{ url: 'https://cdn.x/1.jpg', tipo: 'imagen' }, { url: 'https://cdn.x/2.jpg', tipo: 'imagen' }], permalink: 'https://www.facebook.com/123', publicada: '2026-12-10T15:01:00Z' },
  { id: 'b1', grupo: 'g2', red: 'facebook', marca_id: 'm1', estado: 'error', texto: 'No salió' },
];

test('una entrada por idea publicada: texto de Facebook, sin pie de WhatsApp ni hashtags, con fotos y ligas a cada red', () => {
  const [e, ...resto] = B.entradasDePublicaciones(pubs);
  assert.equal(resto.length, 0, 'las publicaciones con error no entran');
  assert.equal(e.origen_id, 'g1');
  assert.ok(e.texto.includes('sucursal del centro'));
  assert.ok(!e.texto.includes('LUP7') && !e.texto.includes('#pan'));
  assert.equal(e.titulo, 'Conchas recién horneadas cada mañana');
  assert.match(e.slug, /^conchas-recien-horneadas-cada-manana-g1$/);
  assert.deepEqual(e.imagenes, ['https://cdn.x/1.jpg', 'https://cdn.x/2.jpg']);
  assert.deepEqual(e.redes.map((r) => r.red), ['facebook', 'instagram']);
  assert.equal(e.publicada, '2026-12-10T15:00:00Z');
});

test('título corto aunque la primera frase sea larga, y respaldo con la fecha', () => {
  const t = B.tituloDe('Este fin de semana tenemos una promoción especial en todos nuestros pasteles de tres leches y de chocolate para toda la familia');
  assert.ok(t.length <= 71 && t.endsWith('…'), t);
  assert.match(B.tituloDe('#solo #hashtags', '2026-12-10T15:00:00Z'), /^Publicación del 10 de diciembre de 2026$/);
});

test('página de la entrada: BlogPosting, Open Graph de artículo, canonical propio, sin la portada ni preguntas frecuentes', () => {
  const [e] = B.entradasDePublicaciones(pubs);
  const h = B.paginaEntrada(sitio, brief, { ...e, id: 1 }, { base: '', urlRaiz: 'https://lupita.mx/' });
  assert.ok(h.includes('"@type":"BlogPosting"') && h.includes('"articleBody"') && h.includes('"datePublished":"2026-12-10T15:00:00.000Z"'));
  assert.ok(h.includes('<meta property="og:type" content="article">') && h.includes('og:image" content="https://cdn.x/1.jpg"'));
  assert.equal((h.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(h.includes('href="https://lupita.mx/blog/conchas-recien-horneadas-cada-manana-g1"'));
  assert.ok(!h.includes('portada') && !h.includes('Preguntas frecuentes') && !h.includes('content="website"'));
  assert.ok(h.includes('href="/#pan"'), 'el menú regresa a la portada');
  assert.ok(h.includes('https://www.facebook.com/123') && h.includes('← Más del blog'));
});

test('lista del blog con JSON-LD Blog; sitemap y llms.txt con cada entrada; vacío no agrega nada', () => {
  const [e] = B.entradasDePublicaciones(pubs);
  const h = B.paginaListaBlog(sitio, brief, [e], { base: '/s/lupita', urlRaiz: 'https://x/s/lupita/' });
  assert.ok(h.includes('"@type":"Blog"') && h.includes('"blogPost"') && h.includes('href="/s/lupita/blog/conchas'));
  assert.equal(B.urlsSitemap([e], 'https://lupita.mx/').length, 2);
  assert.ok(B.seccionLlms([e], 'https://lupita.mx/').includes('## Blog\n\n- [Conchas recién horneadas cada mañana](https://lupita.mx/blog/conchas'));
  assert.deepEqual(B.urlsSitemap([], 'https://lupita.mx/'), []);
  assert.equal(B.seccionLlms([], 'https://lupita.mx/'), '');
});

test('el pie liga al blog solo cuando tiene entradas; el mapa del sitio también', () => {
  assert.ok(!conPieCompleto(sitio, brief, { base: '' }).includes('/blog'));
  assert.ok(conPieCompleto(sitio, brief, { base: '', blog: true }).includes('<li><a href="/blog">Blog</a></li>'));
  const sinNav = sitio.replace(/<nav[\s\S]*?<\/nav>/, '');
  assert.ok(conPieCompleto(sinNav, brief, { base: '', blog: true }).includes('· <a href="/blog">Blog</a>'));
  const [e] = B.entradasDePublicaciones(pubs);
  assert.ok(mapaDelSitio(brief, { html: sitio, blog: [e] }).includes('<h2>Blog</h2>'));
  assert.ok(!mapaDelSitio(brief, { html: sitio }).includes('<h2>Blog</h2>'));
});

test('entrada mandada por otro sistema: valida texto y solo ligas https', () => {
  assert.throws(() => B.entradaManual({ texto: 'corto' }));
  const e = B.entradaManual({ id: 'x9', texto: 'Abrimos nueva sucursal en Cholula este sábado.', imagenes: ['http://no', 'https://si/1.jpg'] });
  assert.deepEqual(e.imagenes, ['https://si/1.jpg']);
  assert.equal(e.titulo, 'Abrimos nueva sucursal en Cholula este sábado');
});

// Base falsa mínima para las consultas del blog.
function baseFalsa() {
  const filas = [];
  const sitios = [{ id: 7, dominio: 'lupita.mx', marca: 'm1' }, { id: 8, dominio: 'otro.mx', marca: null }];
  const q = async (sql, p = []) => {
    if (/CREATE TABLE/.test(sql)) return { rows: [] };
    if (/FROM sitios_vivos WHERE estado='activo'$/.test(sql.trim())) return { rows: sitios };
    if (/FROM sitios_vivos WHERE dominio=\$1/.test(sql)) return { rows: sitios.filter((s) => s.dominio === p[0]) };
    if (/SELECT 1 FROM blog_entradas/.test(sql)) return { rows: filas.filter((f) => f.sitio_id === p[0] && f.slug === p[1] && !(f.origen === p[2] && f.origen_id === p[3])) };
    if (/INSERT INTO blog_entradas/.test(sql)) {
      const ya = filas.find((f) => f.sitio_id === p[0] && f.origen === p[1] && f.origen_id === p[2]);
      if (ya) { ya.texto = p[5]; return { rows: [{ nueva: false }] }; }
      filas.push({ sitio_id: p[0], origen: p[1], origen_id: p[2], slug: p[3], titulo: p[4], texto: p[5] });
      return { rows: [{ nueva: true }] };
    }
    throw new Error(`consulta no esperada: ${sql}`);
  };
  return { q, filas };
}

test('sincronización con el publicador: pasa lo publicado al blog del sitio de su marca, sin duplicar', async () => {
  const antes = { url: config.publicadorUrl, clave: config.publicadorClave };
  config.publicadorUrl = 'https://pub.x'; config.publicadorClave = 'k';
  try {
    const { q, filas } = baseFalsa();
    const invalidados = [];
    const fetchFn = async (u) => { assert.match(u, /estado=publicada/); return { ok: true, json: async () => [...pubs, { ...pubs[1], id: 'c1', grupo: 'g3', marca_id: 'm9', texto: 'De una marca sin sitio, no entra a ningún blog.' }] }; };
    const r = await B.sincronizarConPublicador({ q, fetchFn, invalidar: (id) => invalidados.push(id), marcasProspectos: async () => [] });
    assert.deepEqual({ nuevas: r.nuevas, sitios: r.sitios }, { nuevas: 1, sitios: 1 });
    assert.deepEqual(invalidados, [7]);
    assert.equal(filas.length, 1);
    const otra = await B.sincronizarConPublicador({ q, fetchFn, marcasProspectos: async () => [] });
    assert.equal(otra.nuevas, 0);
    // Marca de un prospecto que pagó: su sitio es el de su dominio.
    const p2 = await B.sincronizarConPublicador({ q, fetchFn, marcasProspectos: async () => [{ marca: 'm9', dominio: 'otro.mx' }] });
    assert.equal(p2.nuevas, 1);
    assert.equal(filas.at(-1).sitio_id, 8);
  } finally { config.publicadorUrl = antes.url; config.publicadorClave = antes.clave; }
});

test('webhook publicacion.publicada de un prospecto que pagó: se reconoce por la firma y entra al blog de su dominio', async () => {
  const bien = await import('../src/prospectos/bienvenida.js');
  process.env.PROSPECCION_WEBHOOK_CLAVE = 'secreto-prueba';
  const negocios = [{ id: 3, folio: 'aaa', dominio_elegido: 'lupita.mx' }, { id: 4, folio: 'bbb', dominio_elegido: null }];
  const q = async (sql) => (/ALTER TABLE/.test(sql) ? { rows: [] } : { rows: negocios });
  const cuerpo = JSON.stringify({ evento: 'publicacion.publicada', datos: pubs[1] });
  const firma = crypto.createHmac('sha256', bien.secretoWebhook(3)).update(cuerpo).digest('hex');
  const recibidas = [];
  const alBlog = async (pub, dominio) => { recibidas.push([pub.id, dominio]); return { nuevas: 1 }; };
  assert.equal((await bien.webhookPublicador(cuerpo, 'mala', { q, alBlog })).status, 401);
  const r = await bien.webhookPublicador(cuerpo, firma, { q, alBlog });
  assert.equal(r.status, 200);
  assert.deepEqual(recibidas, [['a2', 'lupita.mx']]);
});
