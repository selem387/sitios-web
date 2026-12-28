// Plantilla propia (14-dic-2026, caso Angeles Alatorre): un sitio en vivo puede mostrar la página exacta que el cliente
// ya tenía (p. ej. hecha en Lovable) en lugar de una propuesta del creador. La página vive en src/plantillas/<nombre>/
// (index.html ya con su CSS, más sus fotos) y el creador solo le agrega lo que administra el panel: la sección de
// propiedades (y su liga en el menú) cuando hay propiedades públicas, el año del pie y la medición. Se activa con
// sitios_vivos.contenido.plantilla_propia = '<nombre>'. El panel, las fichas de propiedad y la publicación siguen igual.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plantillas');
const NOMBRE_OK = /^[a-z0-9-]{1,40}$/;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', ico: 'image/x-icon', css: 'text/css; charset=utf-8', woff2: 'font/woff2', mp4: 'video/mp4' };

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
export async function renderPropia(nombre, { props = [], rejilla = '', medicion = null, previa = false, ciudad = '', base = '', url = '', blog = [], pagina = 'index' } = {}) {
  let html = leer(nombre, pagina).replace(/\{\{ANIO\}\}/g, String(new Date().getFullYear()))
    .replace(/\{\{BASE\}\}/g, base).replace(/\{\{ORIGEN\}\}/g, config.urlClientes || '').replace(/\{\{URL\}\}/g, url);
  html = conVideos(html, nombre);
  if (blog.length) html = html.replace('<!--blog-->', () => seccionBlog(blog, base)).replace('<!--nav-blog-->', `<a href="${base}/blog">Blog</a>`);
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

/**
 * Videos de la plantilla (28-dic-2026, caso Alesis): cada <figure class="video" data-video="reel"> se muestra solo cuando
 * reel.mp4 ya está de nuestro lado; mientras tanto (o si no se pudo copiar) no queda un reproductor vacío.
 */
export const conVideos = (html, nombre) => html.replace(/<figure class="video[^"]*" data-video="([a-z0-9-]+)"[\s\S]*?<\/figure>/g, (m, v) => (rutaArchivo(nombre, `${v}.mp4`) ? m : ''));

const sinSaltos = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const corto = (t, n = 130) => { const s = sinSaltos(t); if (s.length <= n) return s; const c = s.slice(0, n - 1); return `${c.slice(0, Math.max(c.lastIndexOf(' '), n - 30))}…`; };

/** Las tres entradas más nuevas del blog en la portada: así Google y las personas llegan a ellas desde el inicio. */
export function seccionBlog(entradas, base = '') {
  const tarjetas = entradas.slice(0, 3).map((e) => {
    const img = (Array.isArray(e.imagenes) ? e.imagenes : [])[0], href = `${base}/blog/${e.slug}`;
    return `<article class="nota-blog"><a href="${esc(href)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">` : ''}<h3>${esc(e.titulo)}</h3></a><p>${esc(corto(e.texto))}</p></article>`;
  }).join('');
  return `<section class="area blog-inicio" id="blog"><p class="sobre">Blog</p><h2>HISTORIAS Y NOTICIAS</h2><div class="notas">${tarjetas}</div><a class="boton" href="${esc(base)}/blog">Ver todo el blog</a></section>`;
}

/** En páginas internas (ficha de propiedad, legales) las anclas del menú llevan a la portada. */
export const anclasAPortada = (html, base) => html.replace(/href="#/g, `href="${base}/#`);

/** Archivo de la plantilla (fotos) para la ruta /pp/<nombre>/<archivo>. Devuelve { cuerpo, tipo } o null. */
export function archivoPlantilla(nombre, archivo) {
  if (!NOMBRE_OK.test(nombre || '') || !/^[a-z0-9_.-]{1,80}$/i.test(archivo || '') || archivo.startsWith('.') || /\.(html|json)$/i.test(archivo)) return null;
  const tipo = MIME[archivo.split('.').pop().toLowerCase()];
  if (!tipo) return null;
  const ruta = rutaArchivo(nombre, archivo);
  try { return ruta ? { cuerpo: fs.readFileSync(ruta), tipo, ruta } : null; } catch { return null; }
}

/** Dónde está el archivo: el original copiado (volumen) o, si no, la copia del repo. */
function rutaArchivo(nombre, archivo) {
  return [dirOriginales(nombre), path.join(DIR, nombre)].map((d) => path.join(d, archivo)).find((r) => fs.existsSync(r)) || null;
}

const ANCHOS = [480, 800];
/** Foto más chica para celular (?w=480 o ?w=800). Se hace una vez y se guarda; si cambia la original, se rehace. */
export async function archivoAncho(nombre, archivo, w) {
  const a = archivoPlantilla(nombre, archivo);
  if (!a || !ANCHOS.includes(Number(w)) || a.tipo !== 'image/jpeg') return a;
  const chica = path.join(dirOriginales(nombre), 'chicas', `${w}-${archivo}`);
  try { if (fs.statSync(chica).mtimeMs >= fs.statSync(a.ruta).mtimeMs) return { ...a, cuerpo: fs.readFileSync(chica) }; } catch { /* aún no existe */ }
  try {
    const { default: sharp } = await import('sharp');
    const cuerpo = await sharp(a.cuerpo).resize({ width: Number(w), withoutEnlargement: true }).jpeg({ quality: 80, progressive: true }).toBuffer();
    guardarArchivo(chica, cuerpo);
    return { ...a, cuerpo };
  } catch (x) { console.error('[plantilla] foto chica', nombre, archivo, x.message); return a; }
}

let nTmp = 0;
function guardarArchivo(destino, cuerpo) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const tmp = `${destino}.${process.pid}-${nTmp++}.tmp`;
  fs.writeFileSync(tmp, cuerpo);
  fs.renameSync(tmp, destino);
}

/** Pedazo de un archivo para "Range: bytes=…" (Safari no reproduce video sin esto). null = no aplica; false = fuera de rango. */
export function pedazo(rango, total) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(rango || '');
  if (!m || (!m[1] && !m[2])) return null;
  const desde = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
  const hasta = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  return desde > hasta || desde >= total ? false : { desde, hasta };
}

const dirOriginales = (nombre) => path.join(config.dataDir, 'pp', nombre);
const LADO_MAX = 1600;

/**
 * Imágenes en su tamaño original (28-dic-2026): si la plantilla trae originales.json ({ archivo: url }), las copia una sola
 * vez del sitio anterior del cliente a DATA_DIR/pp/<nombre>/, ya ajustadas para web. Desde ahí se sirven, así el sitio no
 * depende del anterior. Mientras no estén (o si alguna falla) se usa la copia del repo. Devuelve cuántas copió.
 * El valor puede ser { url, recorte: [izquierda, arriba, ancho, alto] } con el recorte en partes de 0 a 1.
 */
export async function traerOriginales(nombre, { pedir = fetch } = {}) {
  if (!NOMBRE_OK.test(nombre || '')) return 0;
  let lista;
  try { lista = JSON.parse(fs.readFileSync(path.join(DIR, nombre, 'originales.json'), 'utf8')); } catch { return 0; }
  const dir = dirOriginales(nombre);
  let n = 0;
  for (const [archivo, dato] of Object.entries(lista)) {
    const { url, recorte = null } = typeof dato === 'string' ? { url: dato } : dato || {};
    const destino = path.join(dir, archivo);
    if (!/^[a-z0-9-]+\.(jpg|png|webp|gif)$/.test(archivo) || !/^https:\/\//.test(url || '') || fs.existsSync(destino)) continue;
    try {
      const r = await pedir(url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error(`respuesta ${r.status}`);
      let cuerpo = Buffer.from(await r.arrayBuffer());
      if (/\.jpg$/.test(archivo)) {
        const { default: sharp } = await import('sharp');
        if (recorte) {
          cuerpo = await sharp(cuerpo).rotate().toBuffer();
          const { width: W, height: H } = await sharp(cuerpo).metadata();
          cuerpo = await sharp(cuerpo).extract({ left: Math.round(W * recorte[0]), top: Math.round(H * recorte[1]), width: Math.round(W * recorte[2]), height: Math.round(H * recorte[3]) }).toBuffer();
        }
        cuerpo = await sharp(cuerpo).rotate().resize({ width: LADO_MAX, height: LADO_MAX, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 84, progressive: true }).toBuffer();
      }
      guardarArchivo(destino, cuerpo);
      n++;
    } catch (x) { console.error('[plantilla] original', nombre, archivo, x.message); }
  }
  return n;
}

const FFMPEG = process.env.FFMPEG_BIN || 'ffmpeg';
const correrFfmpeg = (args, ms = 240_000) => new Promise((bien, mal) => {
  const p = spawn(FFMPEG, ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  const t = setTimeout(() => { p.kill('SIGKILL'); mal(new Error('ffmpeg: tiempo agotado')); }, ms);
  p.stderr.on('data', (d) => { err += d; });
  p.on('error', (x) => { clearTimeout(t); mal(x); });
  p.on('close', (c) => { clearTimeout(t); c === 0 ? bien() : mal(new Error(`ffmpeg ${c}: ${err.slice(-200)}`)); });
});

/**
 * Videos de la plantilla (videos.json: { nombre: { url, desde, hasta, portada, espejo } }): los baja una sola vez, los corta
 * y los deja en MP4 ligero para celular (lado mayor de 1280, sin datos del teléfono que grabó) junto con su portada
 * <nombre>.jpg. Uno por uno, para no cargar el servidor. Devuelve cuántos dejó listos.
 */
export async function traerVideos(nombre, { pedir = fetch } = {}) {
  if (!NOMBRE_OK.test(nombre || '')) return 0;
  let lista;
  try { lista = JSON.parse(fs.readFileSync(path.join(DIR, nombre, 'videos.json'), 'utf8')); } catch { return 0; }
  const dir = dirOriginales(nombre);
  let n = 0;
  for (const [v, d] of Object.entries(lista)) {
    const destino = path.join(dir, `${v}.mp4`);
    if (!/^[a-z0-9-]+$/.test(v) || !/^https:\/\//.test(d.url || '') || fs.existsSync(destino)) continue;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'video-'));
    try {
      const r = await pedir(d.url, { signal: AbortSignal.timeout(300_000) });
      if (!r.ok || !/^(video\/|application\/octet-stream)/.test(r.headers.get('content-type') || '')) throw new Error(`respuesta ${r.status} ${r.headers.get('content-type')}`);
      const crudo = path.join(tmp, 'crudo'), listo = path.join(tmp, 'listo.mp4'), portada = path.join(tmp, 'portada.jpg');
      await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(crudo));
      const filtro = `${d.espejo ? 'hflip,' : ''}scale='if(gte(iw,ih),min(1280,iw),-2)':'if(gte(iw,ih),-2,min(1280,ih))',scale=trunc(iw/2)*2:trunc(ih/2)*2`;
      const desde = Number(d.desde || 0), corte = ['-ss', String(desde), ...(d.hasta ? ['-t', String(d.hasta - desde)] : [])];
      await correrFfmpeg([...corte, '-i', crudo, '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-vf', filtro, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-maxrate', '1800k', '-bufsize', '3600k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '112k', '-ac', '2', '-movflags', '+faststart', listo]);
      await correrFfmpeg(['-ss', String(d.portada ?? desde + 1), '-i', crudo, '-frames:v', '1', '-vf', filtro, '-q:v', '3', portada]);
      guardarArchivo(path.join(dir, `${v}.jpg`), fs.readFileSync(portada));
      guardarArchivo(destino, fs.readFileSync(listo));
      n++;
    } catch (x) { console.error('[plantilla] video', nombre, v, x.message); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  return n;
}
