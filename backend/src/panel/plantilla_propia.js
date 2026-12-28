// Plantilla propia (14-dic-2026, caso Angeles Alatorre): un sitio en vivo puede mostrar la página exacta que el cliente
// ya tenía (p. ej. hecha en Lovable) en lugar de una propuesta del creador. La página vive en src/plantillas/<nombre>/
// (index.html ya con su CSS, más sus fotos) y el creador solo le agrega lo que administra el panel: la sección de
// propiedades (y su liga en el menú) cuando hay propiedades públicas, el año del pie y la medición. Se activa con
// sitios_vivos.contenido.plantilla_propia = '<nombre>'. El panel, las fichas de propiedad y la publicación siguen igual.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plantillas');
const NOMBRE_OK = /^[a-z0-9-]{1,40}$/;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', ico: 'image/x-icon', css: 'text/css; charset=utf-8', woff2: 'font/woff2' };

/** Nombre válido de plantilla propia del sitio, o null. */
export function plantillaDe(sv) {
  const n = sv?.contenido?.plantilla_propia;
  return typeof n === 'string' && NOMBRE_OK.test(n) && fs.existsSync(path.join(DIR, n, 'index.html')) ? n : null;
}

const cacheHtml = new Map();
function leer(nombre, pagina = 'index') {
  const k = `${nombre}/${pagina}`;
  if (!cacheHtml.has(k)) cacheHtml.set(k, fs.readFileSync(path.join(DIR, nombre, `${pagina}.html`), 'utf8'));
  return cacheHtml.get(k);
}

/** La plantilla trae esa página interna (p. ej. "contacto" → contacto.html, 28-dic-2026, caso Alesis Fleitas). */
export const tienePagina = (nombre, pagina) => NOMBRE_OK.test(nombre || '') && /^[a-z0-9-]{1,40}$/.test(pagina || '') && pagina !== 'index' && fs.existsSync(path.join(DIR, nombre, `${pagina}.html`));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** Sección de propiedades con el mismo lenguaje visual de la página original (encabezado centrado, línea dorada). */
export function seccionPropia(rejillaHtml, { titulo = 'Propiedades', resalte = 'Disponibles', texto = '' } = {}) {
  return `<section id="propiedades" class="props py-24 md:py-32 bg-background border-t border-border"><div class="container mx-auto px-6"><div class="text-center max-w-3xl mx-auto mb-16"><p class="font-body text-sm uppercase tracking-[0.3em] text-primary mb-4">Propiedades</p><h2 class="font-display text-3xl md:text-4xl lg:text-5xl text-foreground mb-6">${esc(titulo)} <span class="text-primary">${esc(resalte)}</span></h2><div class="w-24 h-px bg-primary mx-auto mb-6"></div>${texto ? `<p class="font-body text-foreground/70 leading-relaxed">${esc(texto)}</p>` : ''}</div>${rejillaHtml}</div></section>`;
}

/**
 * Página de inicio con la plantilla propia. props = propiedades públicas; seccion(props) = HTML de filtros + rejilla
 * (lo arma propiedades.js); medicion = configuración de medición del sitio (solo en el dominio publicado).
 * base = prefijo de rutas del sitio ('' o /s/<slug>) para {{BASE}}; pagina = página interna de la plantilla.
 */
export async function renderPropia(nombre, { props = [], rejilla = '', medicion = null, previa = false, ciudad = '', base = '', pagina = 'index' } = {}) {
  let html = leer(nombre, pagina).replace(/\{\{ANIO\}\}/g, String(new Date().getFullYear()))
    .replace(/\{\{BASE\}\}/g, base).replace(/\{\{ORIGEN\}\}/g, config.urlClientes || '');
  if (props.length && rejilla) {
    const sec = seccionPropia(rejilla, { texto: ciudad ? `Conozca las propiedades que tengo disponibles en ${ciudad}.` : '' });
    html = html.replace('<!--propiedades-->', () => sec);
    const claseD = 'font-body text-sm uppercase tracking-widest text-foreground/80 hover:text-primary transition-colors duration-300';
    const claseM = 'font-body text-base uppercase tracking-widest text-foreground/80 hover:text-primary transition-colors duration-300';
    html = html.replace('<!--nav-propiedades-->', `<a href="#propiedades" class="${claseD}">Propiedades</a>`)
      .replace('<!--nav-propiedades-movil-->', `<a href="#propiedades" class="${claseM}">Propiedades</a>`);
  }
  if (previa) html = html.replace('</head>', '<meta name="robots" content="noindex"></head>');
  if (!previa && medicion) { const { conMedicion } = await import('./medicion.js'); html = conMedicion(html, medicion); }
  return html;
}

/** En páginas internas (ficha de propiedad, legales) las anclas del menú llevan a la portada. */
export const anclasAPortada = (html, base) => html.replace(/href="#/g, `href="${base}/#`);

/** Archivo de la plantilla (fotos) para la ruta /pp/<nombre>/<archivo>. Devuelve { cuerpo, tipo } o null. */
export function archivoPlantilla(nombre, archivo) {
  if (!NOMBRE_OK.test(nombre || '') || !/^[a-z0-9_.-]{1,80}$/i.test(archivo || '') || archivo.startsWith('.') || /\.(html|json)$/i.test(archivo)) return null;
  const tipo = MIME[archivo.split('.').pop().toLowerCase()];
  if (!tipo) return null;
  for (const dir of [dirOriginales(nombre), path.join(DIR, nombre)]) {
    try { return { cuerpo: fs.readFileSync(path.join(dir, archivo)), tipo }; } catch { /* sigue con la copia del repo */ }
  }
  return null;
}

const dirOriginales = (nombre) => path.join(config.dataDir, 'pp', nombre);
const LADO_MAX = 1600;

/**
 * Imágenes en su tamaño original (28-dic-2026): si la plantilla trae originales.json ({ archivo: url }), las copia una sola
 * vez del sitio anterior del cliente a DATA_DIR/pp/<nombre>/, ya ajustadas para web. Desde ahí se sirven, así el sitio no
 * depende del anterior. Mientras no estén (o si alguna falla) se usa la copia del repo. Devuelve cuántas copió.
 */
export async function traerOriginales(nombre, { pedir = fetch } = {}) {
  if (!NOMBRE_OK.test(nombre || '')) return 0;
  let lista;
  try { lista = JSON.parse(fs.readFileSync(path.join(DIR, nombre, 'originales.json'), 'utf8')); } catch { return 0; }
  const dir = dirOriginales(nombre);
  let n = 0;
  for (const [archivo, url] of Object.entries(lista)) {
    const destino = path.join(dir, archivo);
    if (!/^[a-z0-9-]+\.(jpg|png|webp|gif)$/.test(archivo) || !/^https:\/\//.test(url) || fs.existsSync(destino)) continue;
    try {
      const r = await pedir(url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error(`respuesta ${r.status}`);
      let cuerpo = Buffer.from(await r.arrayBuffer());
      if (/\.jpg$/.test(archivo)) {
        const { default: sharp } = await import('sharp');
        cuerpo = await sharp(cuerpo).rotate().resize({ width: LADO_MAX, height: LADO_MAX, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 84, progressive: true }).toBuffer();
      }
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(`${destino}.tmp`, cuerpo);
      fs.renameSync(`${destino}.tmp`, destino);
      n++;
    } catch (x) { console.error('[plantilla] original', nombre, archivo, x.message); }
  }
  return n;
}
