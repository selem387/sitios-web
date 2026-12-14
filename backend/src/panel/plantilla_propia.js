// Plantilla propia (14-dic-2026, caso Angeles Alatorre): un sitio en vivo puede mostrar la página exacta que el cliente
// ya tenía (p. ej. hecha en Lovable) en lugar de una propuesta del creador. La página vive en src/plantillas/<nombre>/
// (index.html ya con su CSS, más sus fotos) y el creador solo le agrega lo que administra el panel: la sección de
// propiedades (y su liga en el menú) cuando hay propiedades públicas, el año del pie y la medición. Se activa con
// sitios_vivos.contenido.plantilla_propia = '<nombre>'. El panel, las fichas de propiedad y la publicación siguen igual.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plantillas');
const NOMBRE_OK = /^[a-z0-9-]{1,40}$/;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', css: 'text/css; charset=utf-8', woff2: 'font/woff2' };

/** Nombre válido de plantilla propia del sitio, o null. */
export function plantillaDe(sv) {
  const n = sv?.contenido?.plantilla_propia;
  return typeof n === 'string' && NOMBRE_OK.test(n) && fs.existsSync(path.join(DIR, n, 'index.html')) ? n : null;
}

const cacheHtml = new Map();
function leer(nombre) {
  if (!cacheHtml.has(nombre)) cacheHtml.set(nombre, fs.readFileSync(path.join(DIR, nombre, 'index.html'), 'utf8'));
  return cacheHtml.get(nombre);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** Sección de propiedades con el mismo lenguaje visual de la página original (encabezado centrado, línea dorada). */
export function seccionPropia(rejillaHtml, { titulo = 'Propiedades', resalte = 'Disponibles', texto = '' } = {}) {
  return `<section id="propiedades" class="props py-24 md:py-32 bg-background border-t border-border"><div class="container mx-auto px-6"><div class="text-center max-w-3xl mx-auto mb-16"><p class="font-body text-sm uppercase tracking-[0.3em] text-primary mb-4">Propiedades</p><h2 class="font-display text-3xl md:text-4xl lg:text-5xl text-foreground mb-6">${esc(titulo)} <span class="text-primary">${esc(resalte)}</span></h2><div class="w-24 h-px bg-primary mx-auto mb-6"></div>${texto ? `<p class="font-body text-foreground/70 leading-relaxed">${esc(texto)}</p>` : ''}</div>${rejillaHtml}</div></section>`;
}

/**
 * Página de inicio con la plantilla propia. props = propiedades públicas; seccion(props) = HTML de filtros + rejilla
 * (lo arma propiedades.js); medicion = configuración de medición del sitio (solo en el dominio publicado).
 */
export async function renderPropia(nombre, { props = [], rejilla = '', medicion = null, previa = false, ciudad = '' } = {}) {
  let html = leer(nombre).replace(/\{\{ANIO\}\}/g, String(new Date().getFullYear()));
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
  if (!NOMBRE_OK.test(nombre || '') || !/^[a-z0-9_.-]{1,80}$/i.test(archivo || '') || archivo.startsWith('.') || archivo === 'index.html') return null;
  const tipo = MIME[archivo.split('.').pop().toLowerCase()];
  if (!tipo) return null;
  try { return { cuerpo: fs.readFileSync(path.join(DIR, nombre, archivo)), tipo }; } catch { return null; }
}
