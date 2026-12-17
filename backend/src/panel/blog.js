// Blog de cada sitio en vivo (13-dic-2026, pedido de Sebastián): cada publicación que el publicador hace en las redes
// del negocio se vuelve también una entrada del blog del sitio, para que su contenido lo encuentren Google y las IA.
// - No es una sección de la portada: solo una liga discreta "Blog" en el pie, y solo cuando hay al menos una entrada.
//   Sin entradas, /blog regresa al inicio (nunca una página vacía).
// - /blog (lista, JSON-LD Blog) y /blog/<slug> (entrada, JSON-LD BlogPosting y Open Graph tipo article para compartir).
// - Entran al sitemap.xml, al mapa del sitio y a llms.txt.
// - Fuentes: (1) sincronización con el publicador para los sitios cuya marca vive en la cuenta de sitios-web
//   (sitios_vivos.publicador.marca_id); (2) webhook publicacion.publicada de clientes del publicador de prospectos
//   pagados, ligados por su dominio; (3) POST /entrevista/v1/sitios-vivos/:id/blog (X-API-Key) para cualquier otra.
// Una entrada por idea publicada (el "grupo" del publicador junta Facebook, Instagram, etc.). El texto es el que salió en
// redes, sin el pie de WhatsApp con código ni los renglones de solo hashtags. Nada se inventa ni lo reescribe la IA.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { CSS_LEGAL } from './legales.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limpio = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const fechaMx = (d) => new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' });
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export const SCHEMA_BLOG = `
CREATE TABLE IF NOT EXISTS blog_entradas (
  id          serial PRIMARY KEY,
  sitio_id    int NOT NULL REFERENCES sitios_vivos(id) ON DELETE CASCADE,
  origen      text NOT NULL DEFAULT 'publicador',
  origen_id   text NOT NULL,
  slug        text NOT NULL,
  titulo      text NOT NULL,
  texto       text NOT NULL,
  imagenes    jsonb NOT NULL DEFAULT '[]',
  videos      jsonb NOT NULL DEFAULT '[]',
  redes       jsonb NOT NULL DEFAULT '[]',
  publicada   timestamptz NOT NULL DEFAULT now(),
  oculta      boolean NOT NULL DEFAULT false,
  creado      timestamptz NOT NULL DEFAULT now(),
  actualizado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sitio_id, origen, origen_id),
  UNIQUE (sitio_id, slug)
);
CREATE INDEX IF NOT EXISTS blog_entradas_sitio ON blog_entradas (sitio_id, publicada DESC) WHERE NOT oculta;`;

let migrado = false;
export async function migrarBlog({ q = db.q } = {}) {
  if (migrado) return;
  await q(SCHEMA_BLOG);
  migrado = true;
}

// ---------- Texto → entrada ----------

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;

/** Texto limpio para el blog: sin el pie de WhatsApp con código y sin renglones que son solo hashtags. */
export function textoParaBlog(texto = '', { codigo = null } = {}) {
  let parrafos = String(texto || '').replace(/\r/g, '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (codigo) parrafos = parrafos.filter((p) => !p.toUpperCase().includes(String(codigo).toUpperCase()));
  parrafos = parrafos.map((p) => p.split('\n').filter((l) => !/^\s*(#[\p{L}\p{N}_]+\s*)+$/u.test(l)).join('\n').trim()).filter(Boolean);
  return parrafos.join('\n\n');
}

/** Título: la primera frase del texto, sin emojis ni hashtags, de hasta 70 caracteres. */
export function tituloDe(texto = '', fecha = null) {
  const primera = limpio(String(texto).split(/\n/)[0].replace(EMOJI, '').replace(/#[\p{L}\p{N}_]+/gu, '')).replace(/^[\s\-–—•·*:,.!¡?¿]+/, '');
  let t = (primera.match(/^.+?[.!?](?=\s|$)/) || [primera])[0].replace(/[.:,;]$/, '').trim();
  if (t.length > 70) { const c = t.slice(0, 69); t = `${c.slice(0, Math.max(c.lastIndexOf(' '), 40))}…`; }
  return t || (fecha ? `Publicación del ${fechaMx(fecha)}` : 'Publicación');
}

export function slugDe(titulo, origenId = '') {
  const base = String(titulo).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/…/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'publicacion';
  const sufijo = String(origenId).replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase();
  return sufijo ? `${base}-${sufijo}` : base;
}

const ORDEN_RED = { facebook: 0, linkedin: 1, instagram: 2, youtube: 3, tiktok: 4 };
const NOMBRE_RED = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' };

/**
 * Publicaciones del publicador (ya publicadas) → entradas, una por grupo.
 * Toma el texto de Facebook si existe (el más completo), si no el de la primera red; junta las fotos y las ligas a cada red.
 */
export function entradasDePublicaciones(pubs = []) {
  const grupos = new Map();
  for (const p of pubs) {
    if (!p || p.estado !== 'publicada' || !p.texto) continue;
    const k = String(p.grupo || p.id);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(p);
  }
  const out = [];
  for (const [k, ps] of grupos) {
    ps.sort((a, b) => (ORDEN_RED[a.red] ?? 9) - (ORDEN_RED[b.red] ?? 9));
    const base = ps[0];
    const texto = textoParaBlog(base.texto, { codigo: base.codigo });
    if (texto.length < 20) continue;
    const medios = ps.flatMap((p) => (Array.isArray(p.medios) ? p.medios : []));
    const url = (m) => (typeof m === 'string' ? m : m?.url);
    const tipo = (m) => (typeof m === 'string' ? (/\.(mp4|mov|webm)(\?|$)/i.test(m) ? 'video' : 'imagen') : m?.tipo || 'imagen');
    const imagenes = [...new Set(medios.filter((m) => tipo(m) === 'imagen').map(url).filter((u) => /^https:\/\//.test(u || '')))].slice(0, 10);
    const videos = [...new Set(medios.filter((m) => tipo(m) === 'video').map(url).filter((u) => /^https:\/\//.test(u || '')))].slice(0, 3);
    const redes = ps.filter((p) => /^https:\/\//.test(p.permalink || '')).map((p) => ({ red: p.red, url: p.permalink }));
    const publicada = ps.map((p) => p.publicada).filter(Boolean).sort()[0] || base.creado || new Date().toISOString();
    const titulo = tituloDe(texto, publicada);
    out.push({ origen: 'publicador', origen_id: k, marca_id: base.marca_id || null, titulo, slug: slugDe(titulo, k), texto, imagenes, videos, redes, publicada });
  }
  return out;
}

// ---------- Base de datos ----------

/** Guarda (o actualiza) entradas de un sitio. → cuántas nuevas. */
export async function guardarEntradas(sitioId, entradas, { q = db.q } = {}) {
  await migrarBlog({ q });
  let nuevas = 0;
  for (const e of entradas) {
    // Si el slug ya lo usa otra entrada del sitio, se le agrega otro sufijo.
    let slug = e.slug;
    const ocupado = (await q(`SELECT 1 FROM blog_entradas WHERE sitio_id=$1 AND slug=$2 AND NOT (origen=$3 AND origen_id=$4)`, [sitioId, slug, e.origen, e.origen_id])).rows.length;
    if (ocupado) slug = `${slug}-${String(e.origen_id).replace(/[^a-z0-9]/gi, '').slice(-6).toLowerCase()}`;
    const r = await q(`INSERT INTO blog_entradas (sitio_id, origen, origen_id, slug, titulo, texto, imagenes, videos, redes, publicada)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (sitio_id, origen, origen_id) DO UPDATE SET texto=EXCLUDED.texto, imagenes=EXCLUDED.imagenes, videos=EXCLUDED.videos,
        redes=EXCLUDED.redes, actualizado=now()
      RETURNING (xmax = 0) AS nueva`,
    [sitioId, e.origen, String(e.origen_id), slug, e.titulo, e.texto, JSON.stringify(e.imagenes || []), JSON.stringify(e.videos || []), JSON.stringify(e.redes || []), e.publicada]);
    if (r.rows[0]?.nueva) nuevas++;
  }
  return nuevas;
}

export async function listarEntradas(sitioId, { q = db.q, limite = 200 } = {}) {
  await migrarBlog({ q });
  return (await q(`SELECT id, slug, titulo, texto, imagenes, videos, redes, publicada, actualizado FROM blog_entradas WHERE sitio_id=$1 AND NOT oculta ORDER BY publicada DESC LIMIT $2`, [sitioId, limite])).rows;
}

export async function cuantasEntradas(sitioId, { q = db.q } = {}) {
  await migrarBlog({ q });
  return Number((await q(`SELECT count(*)::int AS n FROM blog_entradas WHERE sitio_id=$1 AND NOT oculta`, [sitioId])).rows[0]?.n || 0);
}

export async function entradaPorSlug(sitioId, slug, { q = db.q } = {}) {
  await migrarBlog({ q });
  return (await q(`SELECT * FROM blog_entradas WHERE sitio_id=$1 AND slug=$2 AND NOT oculta`, [sitioId, slug])).rows[0] || null;
}

export async function ocultarEntrada(sitioId, id, { q = db.q } = {}) {
  await migrarBlog({ q });
  return (await q(`UPDATE blog_entradas SET oculta=true, actualizado=now() WHERE sitio_id=$1 AND id=$2 RETURNING id`, [sitioId, Number(id)])).rows[0] || null;
}

// ---------- Fuentes ----------

/** Entrada escrita a mano o mandada por otro sistema (POST con X-API-Key). */
export function entradaManual(b = {}) {
  const texto = textoParaBlog(b.texto);
  if (texto.length < 20) throw Object.assign(new Error('El texto de la entrada es muy corto.'), { status: 400 });
  const origen_id = String(b.id || b.origen_id || `${Date.now()}`).slice(0, 80);
  const publicada = b.publicada && !Number.isNaN(Date.parse(b.publicada)) ? new Date(b.publicada).toISOString() : new Date().toISOString();
  const titulo = limpio(b.titulo).slice(0, 120) || tituloDe(texto, publicada);
  return {
    origen: String(b.origen || 'api').slice(0, 40), origen_id, titulo, slug: slugDe(titulo, origen_id), texto, publicada,
    imagenes: (b.imagenes || []).filter((u) => /^https:\/\//.test(String(u))).slice(0, 10),
    videos: (b.videos || []).filter((u) => /^https:\/\//.test(String(u))).slice(0, 3),
    redes: (b.redes || []).filter((r) => r && /^https:\/\//.test(String(r.url))).map((r) => ({ red: String(r.red || ''), url: String(r.url) })).slice(0, 6),
  };
}

/** Sitio vivo de una publicación del publicador: por la marca (cuenta de sitios-web) o por metadata.sitio_vivo_id. */
async function sitiosPorMarca(q, marcasProspectos) {
  const r = await q(`SELECT id, dominio, publicador->>'marca_id' AS marca FROM sitios_vivos WHERE estado='activo'`);
  const m = new Map(r.rows.filter((x) => x.marca).map((x) => [x.marca, x.id]));
  // Negocios de prospección que pagaron (marca creada con la clave de sitios-web): su sitio es el de su dominio.
  const porDominio = new Map(r.rows.filter((x) => x.dominio).map((x) => [x.dominio, x.id]));
  for (const { marca, dominio } of await marcasProspectos().catch(() => [])) {
    const id = porDominio.get(String(dominio || '').toLowerCase());
    if (marca && id && !m.has(marca)) m.set(marca, id);
  }
  return m;
}
const marcasDeProspectos = async () => {
  const pdb = await import('../prospectos/db.js');
  return (await pdb.q(`SELECT publicador_marca_id AS marca, dominio_elegido AS dominio FROM prospeccion.negocios WHERE publicador_marca_id IS NOT NULL AND dominio_elegido IS NOT NULL`)).rows;
};

/**
 * Trae del publicador lo publicado con la clave de sitios-web y lo pasa al blog de cada sitio.
 * → { revisadas, nuevas, sitios } ; sin configuración del publicador no hace nada.
 */
export async function sincronizarConPublicador({ q = db.q, fetchFn = fetch, invalidar = null, marcasProspectos = marcasDeProspectos } = {}) {
  if (!config.publicadorUrl || !config.publicadorClave) return { revisadas: 0, nuevas: 0, sitios: 0, sin_config: true };
  await migrarBlog({ q });
  const marcas = await sitiosPorMarca(q, marcasProspectos);
  if (!marcas.size) return { revisadas: 0, nuevas: 0, sitios: 0 };
  const r = await fetchFn(`${config.publicadorUrl}/v1/publicaciones?estado=publicada&limite=200`, { headers: { authorization: `Bearer ${config.publicadorClave}` }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`publicador /v1/publicaciones ${r.status}`);
  const pubs = await r.json();
  const porSitio = new Map();
  for (const p of Array.isArray(pubs) ? pubs : []) {
    const sitio = marcas.get(p.marca_id) || (Number(p.metadata?.sitio_vivo_id) && [...marcas.values()].includes(Number(p.metadata.sitio_vivo_id)) ? Number(p.metadata.sitio_vivo_id) : null);
    if (!sitio) continue;
    if (!porSitio.has(sitio)) porSitio.set(sitio, []);
    porSitio.get(sitio).push(p);
  }
  let nuevas = 0;
  for (const [sitio, ps] of porSitio) {
    const n = await guardarEntradas(sitio, entradasDePublicaciones(ps), { q });
    if (n && invalidar) invalidar(sitio);
    nuevas += n;
  }
  return { revisadas: Array.isArray(pubs) ? pubs.length : 0, nuevas, sitios: porSitio.size };
}

/** Una publicación que llegó por webhook (publicacion.publicada) para el sitio en vivo con ese dominio. */
export async function recibirPublicacion(p, { dominio, q = db.q, invalidar = null } = {}) {
  if (!dominio) return { ignorado: 'sin dominio' };
  await migrarBlog({ q });
  const sv = (await q(`SELECT id FROM sitios_vivos WHERE dominio=$1 AND estado='activo'`, [String(dominio).toLowerCase()])).rows[0];
  if (!sv) return { ignorado: 'sin sitio en vivo' };
  const n = await guardarEntradas(sv.id, entradasDePublicaciones([p]), { q });
  if (n && invalidar) invalidar(sv.id);
  return { sitio_id: sv.id, nuevas: n };
}

/**
 * Aviso publicacion.publicada de un sitio con su propia cuenta en el publicador (16-dic-2026, caso La Trankera): no necesita
 * dominio. La firma se revisa con el secreto de ese sitio (sitios_vivos.publicador.blog_secreto).
 */
export async function avisoDeSitio(sitioId, crudo, firma, { q = db.q, invalidar = null } = {}) {
  const id = Number(sitioId);
  if (!Number.isInteger(id) || id <= 0) return { status: 404, cuerpo: { error: 'no existe' } };
  const sv = (await q(`SELECT id, publicador->>'blog_secreto' AS secreto FROM sitios_vivos WHERE id=$1 AND estado='activo'`, [id])).rows[0];
  const esperada = Buffer.from(sv?.secreto ? crypto.createHmac('sha256', sv.secreto).update(crudo).digest('hex') : '');
  const recibida = Buffer.from(String(firma || ''));
  if (!esperada.length || esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return { status: 401, cuerpo: { error: 'no' } };
  let b;
  try { b = JSON.parse(crudo); } catch { return { status: 400, cuerpo: { error: 'json' } }; }
  if (b?.evento !== 'publicacion.publicada') return { status: 200, cuerpo: { ignorado: String(b?.evento || '') } };
  await migrarBlog({ q });
  const entradas = entradasDePublicaciones([b.datos]);
  // Cada red avisa por separado: la misma idea junta las ligas de Facebook e Instagram, y el texto de Facebook manda.
  for (const e of entradas) {
    const ya = (await q(`SELECT texto, imagenes, videos, redes FROM blog_entradas WHERE sitio_id=$1 AND origen=$2 AND origen_id=$3`, [sv.id, e.origen, String(e.origen_id)])).rows[0];
    if (!ya) continue;
    const antes = ya.redes || [];
    if (b.datos.red !== 'facebook' && antes.some((r) => r.red === 'facebook')) Object.assign(e, { texto: ya.texto });
    e.redes = [...antes.filter((r) => !e.redes.some((x) => x.red === r.red)), ...e.redes].sort((x, y) => (ORDEN_RED[x.red] ?? 9) - (ORDEN_RED[y.red] ?? 9));
    e.imagenes = [...new Set([...(ya.imagenes || []), ...e.imagenes])].slice(0, 10);
    e.videos = [...new Set([...(ya.videos || []), ...e.videos])].slice(0, 3);
  }
  const nuevas = await guardarEntradas(sv.id, entradas, { q });
  if (invalidar) invalidar(sv.id);
  return { status: 200, cuerpo: { sitio_id: sv.id, nuevas } };
}

let reloj = null;
/** Cada 30 minutos (y 2 minutos después de arrancar). */
export function iniciarSincronizacion({ invalidar = null, cada = 30 * 60000 } = {}) {
  if (reloj || process.env.NODE_ENV === 'test' || !config.publicadorUrl || !config.publicadorClave) return;
  const correr = () => sincronizarConPublicador({ invalidar })
    .then((r) => { if (r.nuevas) console.log('[blog] sincronización', JSON.stringify(r)); })
    .catch((e) => console.error('[blog] sincronización', e.message));
  setTimeout(correr, 120000).unref?.();
  reloj = setInterval(correr, cada);
  reloj.unref?.();
}

// ---------- Páginas ----------

const CSS_BLOG = `<style>.blog .bl-lista{list-style:none;margin:0;padding:0;display:grid;gap:28px}
.blog .bl-item{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:0 0 28px;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent)}
@media(min-width:700px){.blog .bl-item.con-foto{grid-template-columns:200px minmax(0,1fr);gap:24px}}
.blog .bl-item img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block}
.blog .bl-item h2{margin:0 0 .3em!important;font-size:clamp(1.2rem,3.6vw,1.5rem)!important}.blog .bl-item h2 a{text-decoration:none}
.blog time{font-size:14px;opacity:.75}.blog .bl-res{margin:.4em 0 0}
.blog .bl-foto{width:100%;max-height:70vh;object-fit:cover;border-radius:12px;margin:0 0 1.4em;display:block}
.blog .bl-galeria{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;margin:1.4em 0}.blog .bl-galeria img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px}
.blog video{width:100%;border-radius:12px;margin:0 0 1.2em}.blog .bl-redes{margin-top:2em;font-size:15px}.blog .bl-volver{display:inline-block;margin-top:2em}</style>`;

const resumen = (t, n = 155) => { const s = limpio(t); if (s.length <= n) return s; const c = s.slice(0, n - 1); return `${c.slice(0, Math.max(c.lastIndexOf(' '), n - 30))}…`; };
const parrafos = (t) => String(t).split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const arr = (x) => (Array.isArray(x) ? x : typeof x === 'string' ? JSON.parse(x || '[]') : []);

/** Arma la página con encabezado, letras, colores y pie del sitio; reemplaza <main>, título y etiquetas para compartir. */
function conCuerpo(htmlSitio, { titulo, descripcion, url, imagen, tipo = 'website', ld, cuerpo, base = '', nombre = '' }) {
  const meta = `<link rel="canonical" href="${esc(url)}"><meta name="description" content="${esc(descripcion)}">`
    + `<meta property="og:type" content="${tipo}"><meta property="og:locale" content="es_MX"><meta property="og:site_name" content="${esc(nombre)}">`
    + `<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descripcion)}"><meta property="og:url" content="${esc(url)}">`
    + (imagen ? `<meta property="og:image" content="${esc(imagen)}"><meta name="twitter:image" content="${esc(imagen)}">` : '')
    + `<meta name="twitter:card" content="${imagen ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${esc(titulo)}"><meta name="twitter:description" content="${esc(descripcion)}">`
    + `<script type="application/ld+json">${json(ld)}</script>`;
  return htmlSitio
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, '')
    .replace(/<link rel="canonical"[^>]*>/, '')
    .replace(/<meta name="description"[^>]*>/, '')
    .replace(/<main([^>]*)>[\s\S]*<\/main>/, (m, at) => `<main${at}>${CSS_LEGAL}${CSS_BLOG}${cuerpo}</main>`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(titulo)}${nombre ? ` · ${esc(nombre)}` : ''}</title>`)
    .replace('</head>', () => `${meta}</head>`)
    .replace(/(<nav[\s\S]*?<\/nav>)/, (nav) => nav.replace(/href="#/g, `href="${base}/#`))
    // Las secciones propias de la portada (preguntas frecuentes) no van en el blog.
    .replace(/<section class="pf-std"[\s\S]*?<\/section>/, '');
}

const editor = (brief, raiz) => ({ '@type': 'Organization', name: brief.negocio?.nombre || '', url: raiz });

/** Página /blog con todas las entradas. */
export function paginaListaBlog(htmlSitio, brief, entradas, { base = '', urlRaiz }) {
  const nombre = brief.negocio?.nombre || '';
  const url = `${urlRaiz}blog`;
  const titulo = `Blog de ${nombre}`.trim();
  const descripcion = resumen(`Noticias, novedades y publicaciones de ${nombre}${brief.negocio?.ciudad ? ` en ${brief.negocio.ciudad}` : ''}.`);
  const items = entradas.map((e) => {
    const img = arr(e.imagenes)[0];
    const href = `${base}/blog/${e.slug}`;
    return `<li class="bl-item${img ? ' con-foto' : ''}">${img ? `<a href="${esc(href)}" tabindex="-1" aria-hidden="true"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"></a>` : ''}<div><h2><a href="${esc(href)}">${esc(e.titulo)}</a></h2><time datetime="${esc(new Date(e.publicada).toISOString())}">${esc(fechaMx(e.publicada))}</time><p class="bl-res">${esc(resumen(e.texto, 200))}</p></div></li>`;
  }).join('');
  const ld = {
    '@context': 'https://schema.org', '@type': 'Blog', name: titulo, url, description: descripcion, inLanguage: 'es-MX', publisher: editor(brief, urlRaiz),
    blogPost: entradas.slice(0, 50).map((e) => ({ '@type': 'BlogPosting', headline: e.titulo, url: `${url}/${e.slug}`, datePublished: new Date(e.publicada).toISOString(), ...(arr(e.imagenes)[0] ? { image: arr(e.imagenes)[0] } : {}) })),
  };
  const cuerpo = `<section class="aviso blog"><h1>Blog</h1><ul class="bl-lista">${items}</ul></section>`;
  return conCuerpo(htmlSitio, { titulo, descripcion, url, imagen: arr(entradas[0]?.imagenes)[0], ld, cuerpo, base, nombre });
}

/** Página de una entrada. */
export function paginaEntrada(htmlSitio, brief, e, { base = '', urlRaiz }) {
  const nombre = brief.negocio?.nombre || '';
  const url = `${urlRaiz}blog/${e.slug}`;
  const imagenes = arr(e.imagenes); const videos = arr(e.videos); const redes = arr(e.redes);
  const descripcion = resumen(e.texto);
  const fecha = new Date(e.publicada).toISOString();
  const ld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: e.titulo, description: descripcion, articleBody: limpio(e.texto),
    datePublished: fecha, dateModified: new Date(e.actualizado || e.publicada).toISOString(), inLanguage: 'es-MX', url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url }, author: editor(brief, urlRaiz), publisher: editor(brief, urlRaiz),
    isPartOf: { '@type': 'Blog', name: `Blog de ${nombre}`.trim(), url: `${urlRaiz}blog` },
    ...(imagenes.length ? { image: imagenes } : {}),
    ...(redes.length ? { sameAs: redes.map((r) => r.url) } : {}),
  };
  const cuerpo = `<article class="aviso blog"><h1>${esc(e.titulo)}</h1><p><time datetime="${esc(fecha)}">${esc(fechaMx(e.publicada))}</time></p>`
    + (imagenes[0] ? `<img class="bl-foto" src="${esc(imagenes[0])}" alt="${esc(e.titulo)}" decoding="async">` : '')
    + videos.map((v) => `<video src="${esc(v)}" controls preload="metadata" playsinline></video>`).join('')
    + parrafos(e.texto)
    + (imagenes.length > 1 ? `<div class="bl-galeria">${imagenes.slice(1).map((u) => `<img src="${esc(u)}" alt="" loading="lazy" decoding="async">`).join('')}</div>` : '')
    + (redes.length ? `<p class="bl-redes">También en ${redes.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(NOMBRE_RED[r.red] || r.red)}</a>`).join(' · ')}</p>` : '')
    + `<a class="bl-volver" href="${esc(`${base}/blog`)}">← Más del blog</a></article>`;
  return conCuerpo(htmlSitio, { titulo: e.titulo, descripcion, url, imagen: imagenes[0], tipo: 'article', ld, cuerpo, base, nombre });
}

/** Renglones para sitemap.xml. */
export function urlsSitemap(entradas, raiz) {
  if (!entradas.length) return [];
  const dia = (d) => new Date(d).toISOString().slice(0, 10);
  return [`<url><loc>${raiz}blog</loc><lastmod>${dia(entradas[0].publicada)}</lastmod></url>`, ...entradas.map((e) => `<url><loc>${raiz}blog/${e.slug}</loc><lastmod>${dia(e.actualizado || e.publicada)}</lastmod></url>`)];
}

/** Sección para llms.txt. */
export function seccionLlms(entradas, raiz) {
  if (!entradas.length) return '';
  return `\n## Blog\n\n${entradas.slice(0, 30).map((e) => `- [${e.titulo}](${raiz}blog/${e.slug}): ${resumen(e.texto, 160)}`).join('\n')}\n`;
}

export const urlRaizDe = (host) => `https://${host}/`;
