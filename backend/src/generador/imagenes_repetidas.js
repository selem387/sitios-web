// Ninguna foto se repite en un sitio (14-dic-2026, Sebastián: "para todo el resto de los casos no puede haber dos fotos
// iguales repetidas"). Excepciones: el logo en la barra de navegación y en el pie, el favicon (no es <img>), las copias
// ocultas de una cinta que corre sin fin (aria-hidden) y la foto en grande de un visor o galería (lightbox) cuya
// miniatura ya está en la página. Lo usan el generador (quita las repetidas antes de guardar) y la revisión automática
// (rechaza la propuesta, comparando la huella de cada foto para cachar la misma foto con otro nombre).
import { rutaLocal } from '../imagenes.js';
import { giroProbable } from './fotos_por_seccion.js';

const VACIOS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'param']);
const BARRA_PIE = new Set(['header', 'nav', 'footer']);
const VISOR = /\b(lightbox|visor|modal|dialog|zoom|ampliad[ao])\b/i;
const ES_LOGO = /logo|marca|brand|data-logo-operadora/i;
const ITEM = new Set(['figure', 'li', 'a', 'div', 'article', 'picture']);

export function attr(attrs, nombre) {
  const m = String(attrs || '').match(new RegExp(`(?:^|\\s)${nombre}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
}
const sinAmp = (u) => String(u || '').replace(/&amp;/g, '&').trim();
/** Misma foto aunque cambie el tamaño pedido (?w=) o el ancla. */
export const claveUrl = (u) => sinAmp(u).split('#')[0].replace(/[?&]w=\d+/, '').replace(/\?$/, '');

/**
 * Recorre el HTML y devuelve cada imagen (<img src> y fondos en style="…url(…)") con sus ancestros.
 * Cada ancestro es {name, attrs, start, openEnd, end}; end se llena al cerrarse.
 */
export function imagenesEn(html) {
  const s = String(html || '');
  const re = /<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const pila = [];
  const fuera = [];
  let m;
  while ((m = re.exec(s))) {
    if (m[1] || m[0].startsWith('<!--')) continue;
    if (m[2]) {
      const n = m[2].toLowerCase();
      for (let i = pila.length - 1; i >= 0; i--) {
        if (pila[i].name === n) { for (let k = pila.length - 1; k >= i; k--) pila[k].end = pila[k].end ?? m.index + m[0].length; pila.length = i; break; }
      }
      continue;
    }
    const name = m[3].toLowerCase();
    const attrs = m[4] || '';
    const el = { name, attrs, start: m.index, openEnd: m.index + m[0].length, end: null };
    if (name === 'img') {
      const src = attr(attrs, 'src');
      if (src && !/^data:/i.test(src)) fuera.push({ tipo: 'img', src: sinAmp(src), el: { ...el, end: el.openEnd }, ancestros: [...pila] });
    } else {
      const st = attr(attrs, 'style');
      const u = st && st.match(/url\(\s*(?:&quot;|["'])?([^"')&]+?\.(?:jpe?g|png|webp|avif)(?:\?[^"')]*)?)(?:&quot;|["'])?\s*\)/i);
      if (u) fuera.push({ tipo: 'fondo', src: sinAmp(u[1]), el, ancestros: [...pila] });
    }
    if (!VACIOS.has(name) && !/\/\s*$/.test(attrs)) pila.push(el);
  }
  for (const e of pila) e.end = e.end ?? s.length;
  return fuera;
}

/** Si la imagen cae en una excepción: logo de barra o pie, copia oculta de una cinta, o foto en grande de un visor. */
export function exenta(o, { logos = [] } = {}) {
  const cadena = [...o.ancestros, o.el];
  const enBarraPie = o.ancestros.some((a) => BARRA_PIE.has(a.name) || /\b(barra|navbar|site-header|pie|site-footer)\b/i.test(`${attr(a.attrs, 'class') || ''} ${attr(a.attrs, 'id') || ''}`));
  const pareceLogo = ES_LOGO.test(o.el.attrs) || logos.some((l) => l && claveUrl(l) === claveUrl(o.src)) || cadena.slice(-3).some((a) => ES_LOGO.test(`${attr(a.attrs, 'class') || ''} ${attr(a.attrs, 'id') || ''}`));
  if (enBarraPie && pareceLogo) return 'logo';
  if (cadena.some((a) => /^true$/i.test(attr(a.attrs, 'aria-hidden') || '') && a !== o.el)) return 'oculta';
  if (cadena.some((a) => /\bdata-relleno-foto\b/i.test(a.attrs))) return 'relleno';
  if (cadena.some((a) => a.name === 'dialog' || VISOR.test(`${attr(a.attrs, 'class') || ''} ${attr(a.attrs, 'id') || ''} ${attr(a.attrs, 'role') || ''}`))) return 'visor';
  return null;
}

/** Imágenes del HTML que cuentan para la regla (sin las exentas), en orden. */
export function imagenesQueCuentan(html, opts = {}) {
  return imagenesEn(html).filter((o) => !exenta(o, opts));
}

/** Repetidas por URL (sin las exentas). → [{url, veces}] */
export function repetidasPorUrl(html, opts = {}) {
  const cuenta = new Map();
  for (const o of imagenesQueCuentan(html, opts)) { const k = claveUrl(o.src); cuenta.set(k, (cuenta.get(k) || 0) + 1); }
  return [...cuenta].filter(([, n]) => n > 1).map(([url, veces]) => ({ url, veces }));
}

const textoDe = (html) => String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Generador: deja cada foto una sola vez (la primera, que suele ser la de la portada). Cada copia se cambia por un
 * relleno (14-dic-2026, Sebastián: "es peor que falte una sección"): la misma foto volteada en espejo y desenfocada, con
 * el texto "Aquí va una foto de tu negocio" encima en una caja del color principal del sitio. El relleno no cuenta para
 * la regla de no repetir. Con {relleno:false} se hace lo de antes: quitar la copia con su tarjeta y las secciones de fotos
 * que se queden vacías. → {html, quitadas}
 */
export function sinRepetidas(html, opts = {}) {
  let s = String(html || '');
  let quitadas = 0;
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const imgs = imagenesQueCuentan(s, opts);
    const vistas = new Set();
    let objetivo = null;
    for (const o of imgs) { const k = claveUrl(o.src); if (vistas.has(k)) { objetivo = o; break; } vistas.add(k); }
    if (!objetivo) break;
    let a = objetivo.el.start, b = objetivo.el.end;
    if (objetivo.tipo === 'img' && opts.relleno !== false) {
      const tagR = s.slice(objetivo.el.start, objetivo.el.openEnd);
      s = s.slice(0, a) + rellenoFoto(tagR, palabraRelleno(s, a, opts.negocio), { fondo: esFotoDeFondo(s, tagR) }) + s.slice(objetivo.el.openEnd);
    } else if (objetivo.tipo === 'img') {
      // La tarjeta más grande que solo tiene esta foto y poco texto (un pie de foto, un nombre).
      for (let i = objetivo.ancestros.length - 1; i >= 0; i--) {
        const an = objetivo.ancestros[i];
        if (!ITEM.has(an.name) || an.end == null) break;
        const dentro = s.slice(an.start, an.end);
        if ((dentro.match(/<img\b/gi) || []).length !== 1 || /<(section|main|header|footer|nav|h1|h2)\b/i.test(dentro) || textoDe(dentro).length > 140) break;
        a = an.start; b = an.end;
      }
      s = s.slice(0, a) + s.slice(b);
    } else {
      // Fondo repetido: se le quita solo la imagen de fondo.
      const tag = s.slice(objetivo.el.start, objetivo.el.openEnd);
      const limpio = tag.replace(/background(-image)?\s*:[^;"]*url\([^)]*\)[^;"]*;?/i, '');
      if (limpio === tag) break;
      s = s.slice(0, objetivo.el.start) + limpio + s.slice(objetivo.el.openEnd);
    }
    quitadas++;
  }
  if (quitadas && opts.relleno === false) s = quitarSeccionesVacias(s);
  else if (quitadas) s = conCssRelleno(s);
  return { html: s, quitadas };
}

export const TEXTO_RELLENO = 'Aquí va una foto de tu negocio';
// Si la foto no carga, queda un pixel transparente (la imagen conserva su tamaño) sobre fondo del color del sitio.
const SIN_FOTO = "this.onerror=null;this.removeAttribute('srcset');this.src='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';this.parentNode.classList.add('fp-sin')";
const CAMARA = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

const luz = (c) => {
  let r, g, b;
  const h = String(c).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})(?:[0-9a-f]{2})?$/i);
  if (h) { const x = h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1]; [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); }
  else { const m = String(c).match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i); if (!m) return null; [r, g, b] = m.slice(1, 4).map(Number); }
  const l = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * l(r) + 0.7152 * l(g) + 0.0722 * l(b);
};
const PREFERIDOS = [/^(primary|primario|principal|color-primario|marca|brand)$/, /^(accent|acento)$/, /(primar|princip|marca|brand)/, /(accent|acento)/, /^(fg|vino|tinta|ink|texto|text)$/, /./];
/** Color principal del sitio (de sus variables CSS), oscuro para que el texto blanco se lea. */
export function colorPrincipal(html) {
  const vars = [];
  for (const m of String(html || '').matchAll(/--([\w-]+)\s*:\s*(#[0-9a-f]{3,8}\b|rgba?\([^)]*\))/gi)) vars.push([m[1].toLowerCase(), m[2]]);
  for (const re of PREFERIDOS) {
    const c = vars.find(([n, v]) => re.test(n) && (luz(v) ?? 1) < 0.18 && !/^(--)?(bg|fondo|papel|crema|blanco|white|surface)/.test(n));
    if (c) return c[1];
  }
  return '#1f2937';
}

/** Hoja de estilos del relleno (una por página). En espacios chicos (miniaturas) va una cámara en vez del texto. */
export function cssRelleno(color) {
  return `<style id="foto-pendiente-css">.foto-pendiente{display:block;position:relative;overflow:hidden;line-height:0;width:100%;height:auto;container-type:inline-size}`
    + `.foto-pendiente.fp-sin{background:linear-gradient(135deg,color-mix(in srgb,${color} 30%,#fff),color-mix(in srgb,${color} 55%,#fff))}.foto-pendiente.fp-sin>img{filter:none!important}`
    + `.foto-pendiente>img{filter:blur(14px) saturate(.85)!important;transform:scale(-1.15,1.15)!important;object-fit:cover!important}`
    // Si la plantilla deja la foto en su alto natural (galerías por columnas), una foto vertical debajo del relleno hacía
    // una tarjeta altísima con un hueco blanco al lado (23-dic-2026, Coyote Maya AK, "Más de nosotros"). Proporción 4:3
    // con la menor prioridad posible: cualquier proporción que ponga la plantilla gana.
    + `:where(.foto-pendiente:not([data-fondo]))>img{aspect-ratio:4/3}`
    + `.foto-pendiente-txt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:86%;box-sizing:border-box;padding:10px 16px;border-radius:10px;background:color-mix(in srgb,${color} 86%,transparent);color:#fff;font-family:inherit;font-weight:600;font-size:clamp(14px,1.6vw,17px);line-height:1.3;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.25);letter-spacing:normal;text-transform:none}`
    + `.foto-pendiente-txt svg{display:none;width:22px;height:22px}`
    + `.foto-pendiente[data-fondo]{position:absolute;inset:0;width:100%;height:100%}.foto-pendiente[data-fondo]>img{width:100%;height:100%}.foto-pendiente[data-fondo] .foto-pendiente-txt{display:none}`
    // Plantillas donde la foto va suelta dentro de un marco con forma (30-dic-2026: el relleno quedaba invisible en CE y CG, y a medio
    // círculo en AK): llena el marco. En los círculos chicos va la cámara, que el texto no cabe.
    + `:is(.rc-pieza figure,.on-tira figure,.an-circ)>.foto-pendiente{position:absolute;inset:0;width:100%;height:100%}:is(.rc-ovalo,.rc-ovalo2)>.foto-pendiente{position:absolute;inset:10px;width:auto;height:auto;border-radius:50%}:is(.rc-ovalo,.rc-ovalo2)>.foto-pendiente>img{inset:0;width:100%;height:100%}`
    + `.an-circ>.foto-pendiente{border-radius:50%}.an-circ .foto-pendiente-txt{max-width:74%}.an-circ-ch .foto-pendiente-txt{padding:10px;border-radius:999px;max-width:none}.an-circ-ch .foto-pendiente-txt svg{display:block}.an-circ-ch .foto-pendiente-txt .fp-t{display:none}`
    + `@container (max-width:200px){.foto-pendiente-txt{padding:8px 10px;max-width:90%;font-size:14px;width:auto}}`
    + `@container (max-width:110px){.foto-pendiente-txt{padding:9px;border-radius:999px;max-width:none}.foto-pendiente-txt svg{display:block}.foto-pendiente-txt .fp-t{display:none}}</style>`;
}

// Qué foto falta, según el giro y la sección (Sebastián, 14-dic-2026): "Aquí va una foto de tu platillo / propiedad /
// proyecto / trabajo terminado / producto / servicio / promoción / destacado…"; "de tu negocio" solo si no hay otra.
export const textoRelleno = (palabra = 'negocio') => `Aquí va una foto de tu ${palabra || 'negocio'}`;
const GIRO_PALABRA = { restaurante: 'platillo', inmobiliaria: 'propiedad', oficios: 'trabajo terminado', tienda: 'producto', educacion: 'clase' };
const SECCION_PALABRA = [
  [/promo/i, 'promoción'],
  [/equipo|\bteam\b|asesores|staff|nosotros-equipo/i, 'equipo'],
  [/servic/i, 'servicio'],
  [/destac|favorit|recomend|m[aá]s pedido|populares/i, 'destacado'],
  [/carta|men[uú]|menu|platillo|producto|cat[aá]logo|tienda|shop/i, 'producto'],
  [/galer|trabajo|portafolio|proyecto|obra|propiedad/i, 'trabajo'],
  [/nosotros|local|instalaci|portada|hero|inicio/i, 'local'],
];
const SECCION_MANDA = new Set(['promoción', 'equipo', 'local']);
export function palabraDeGiro(negocio) {
  if (!negocio) return null;
  const t = `${negocio.giro_texto || ''} ${negocio.giro || ''} ${negocio.tipo || ''} ${negocio.subtipo || ''} ${negocio.nombre || ''}`;
  if (/arquitect/i.test(t)) return 'proyecto';
  return GIRO_PALABRA[giroProbable({ ...negocio, giro_texto: t })] || null;
}
/** Palabra del relleno para la foto que empieza en `pos`: la sección que la contiene y el giro del negocio. */
export function palabraRelleno(html, pos, negocio) {
  const s = String(html || '');
  const ini = s.lastIndexOf('<section', pos);
  const fin = ini < 0 ? -1 : s.indexOf('</section>', ini);
  let ctx = '';
  if (ini >= 0 && (fin < 0 || fin > pos)) {
    const abre = s.slice(ini, s.indexOf('>', ini) + 1);
    const tit = (s.slice(ini, pos).match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i) || [])[1] || '';
    ctx = `${abre} ${tit.replace(/<[^>]+>/g, ' ')}`;
  }
  const deSeccion = (SECCION_PALABRA.find(([re]) => re.test(ctx)) || [])[1] || null;
  if (deSeccion && SECCION_MANDA.has(deSeccion)) return deSeccion;
  return palabraDeGiro(negocio) || deSeccion || 'negocio';
}

/** ¿La foto es fondo de una banda o portada (posición absoluta, con texto de la plantilla encima)? (14-dic-2026, La Burg:
 * el relleno en el flujo normal dejaba el texto de la banda flotando sobre blanco y parecía un botón repetido). */
export function esFotoDeFondo(html, tag) {
  const t = String(tag || '');
  if (/\sstyle="[^"]*position\s*:\s*absolute/i.test(t)) return true;
  const clases = (attr(t.replace(/^<img/i, '<x'), 'class') || '').split(/\s+/).filter((c) => /^[\w-]+$/.test(c));
  if (!clases.length) return false;
  const css = [...String(html || '').matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  return clases.some((c) => new RegExp(`\\.${c}(?![\\w-])[^{}]*\\{[^}]*position\\s*:\\s*absolute`, 'i').test(css));
}

/** Cambia un <img> repetido por el relleno: la foto volteada y desenfocada con el texto encima.
 * Si es foto de fondo, el relleno ocupa todo el fondo y no lleva letrero (el texto de la plantilla ya va encima). */
export function rellenoFoto(tag, palabra = 'negocio', { fondo = false } = {}) {
  const texto = textoRelleno(palabra);
  const t = String(tag).replace(/\s(alt|aria-hidden|loading|onerror|width|height|data-relleno-foto)(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?(?=[\s>/])/gi, '').replace(/\s*\/?>$/, '');
  // el alto lo pone la plantilla (proporción de la tarjeta), no el tamaño de la foto que va debajo
  const t2 = t.replace(/\sstyle="([^"]*)"/i, (m, st) => {
    const limpio = st.split(';').map((x) => x.trim()).filter((x) => x && !/^(max-|min-)?height\s*:|^aspect-ratio\s*:/i.test(x)).join(';');
    return limpio ? ` style="${limpio}"` : '';
  });
  return `<span class="foto-pendiente" data-relleno-foto role="img" aria-label="${texto}"${fondo ? ' data-fondo' : ''}>${t2} alt="" aria-hidden="true" loading="lazy" data-relleno-foto onerror="${SIN_FOTO}"><span class="foto-pendiente-txt" aria-hidden="true">${CAMARA}<span class="fp-t">${texto}</span></span></span>`;
}

/** Pone (o actualiza) la hoja de estilos del relleno si la página tiene alguno. */
export function conCssRelleno(html) {
  let s = String(html || '').replace(/<style id="foto-pendiente-css">[\s\S]*?<\/style>/, '');
  if (!s.includes('class="foto-pendiente"')) return s;
  const css = cssRelleno(colorPrincipal(s));
  return /<\/head>/i.test(s) ? s.replace(/<\/head>/i, `${css}</head>`) : css + s;
}

/** Rellenos de la primera versión (estilos en línea, 14-dic-2026) → versión con hoja de estilos y miniaturas. */
export function actualizarRellenos(html, { negocio } = {}) {
  const s = String(html || '').replace(/<span class="foto-pendiente" data-relleno-foto style="[^"]*">(<img\b[^>]*>)<span class="foto-pendiente-txt" style="[^"]*">Aquí va una foto de tu negocio<\/span><\/span>/g,
    (_, img, off, todo) => rellenoFoto(img.replace(/filter:blur\(14px\) saturate\(\.85\);transform:scale\(-1\.15,1\.15\);object-fit:cover/, '').replace(/\sstyle="\s*;?\s*"/, '').replace(/;(")/, '$1'), palabraRelleno(todo, off, negocio)));
  const s2 = s.replace(/<span class="foto-pendiente" data-relleno-foto role="img" aria-label="[^"]*"(?: data-fondo)?>(<img\b[^>]*>)(<span class="foto-pendiente-txt" aria-hidden="true">[\s\S]*?<\/span><\/span>)<\/span>/g,
    (_, img, _t, off, todo) => rellenoFoto(img, palabraRelleno(todo, off, negocio), { fondo: esFotoDeFondo(todo, img) }));
  return conCssRelleno(s2);
}

/** Secciones de fotos (galería, trabajo, más) que se quedaron sin ninguna imagen ni texto propio. */
function quitarSeccionesVacias(html) {
  let s = html;
  for (const m of [...s.matchAll(/<section\b([^>]*)>[\s\S]*?<\/section>/gi)].reverse()) {
    const id = attr(m[1], 'id');
    const cuerpo = m[0];
    if (/<(img|video|iframe|svg|form|picture)\b/i.test(cuerpo) || /url\(/i.test(cuerpo)) continue;
    if (textoDe(cuerpo.replace(/<h[1-6][\s\S]*?<\/h[1-6]>/gi, '')).length > 60) continue;
    if (!/(trabajo|galer|mas|fotos|portafolio|obra|proyectos|nosotros-fotos)/i.test(`${id || ''} ${attr(m[1], 'class') || ''} ${textoDe(cuerpo)}`)) continue;
    s = s.slice(0, m.index) + s.slice(m.index + m[0].length);
    if (id) s = s.replace(new RegExp(`<li\\b[^>]*>\\s*<a\\b[^>]*href="#${id}"[^>]*>[\\s\\S]*?<\\/a>\\s*<\\/li>|<a\\b[^>]*href="#${id}"[^>]*>[\\s\\S]*?<\\/a>`, 'g'), '');
  }
  return s;
}

/* ---------- Revisión: misma foto aunque tenga otro nombre (huella de la imagen) ---------- */

// Fotos de redes (23-dic-2026, Coyote Maya Bistró): las que bajó el extractor de redes no están en el disco de este
// servicio, sino en el extractor (otro servicio nuestro). Sin leerlas, su huella salía vacía y la misma foto de Google y de
// Facebook se colaba dos veces. Solo se leen de nuestros propios servicios.
const HOST_PROPIO = /^https:\/\/[\w.-]+\.x6jqxs\.easypanel\.host\//i;
const remotas = new Map();
async function bajarPropia(url) {
  const u = String(url || '');
  if (!HOST_PROPIO.test(u) || !/\.(?:jpe?g|png|webp)(?:$|[?#])/i.test(u)) return null;
  if (remotas.has(u)) return remotas.get(u);
  const p = (async () => {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) return null;
      const b = Buffer.from(await r.arrayBuffer());
      return b.length > 0 && b.length < 25e6 ? b : null;
    } catch { return null; }
  })();
  remotas.set(u, p);
  return p;
}
/** Lo que sharp puede leer: la ruta en disco o, si es de otro servicio nuestro, la foto bajada. */
async function origenDe(url) { return rutaLocal(url) || await bajarPropia(url); }

const huellas = new Map();
/** Huella perceptual (dHash de 64 bits) de una foto nuestra (en disco o en otro servicio nuestro); null si no se puede
 * leer o es un ícono. */
export async function huellaDe(url) {
  const ruta = await origenDe(url);
  if (!ruta) return null;
  const clave = typeof ruta === 'string' ? ruta : String(url);
  if (huellas.has(clave)) return huellas.get(clave);
  let h = null;
  try {
    const sharp = (await import('sharp')).default;
    const meta = await sharp(ruta).metadata();
    if ((meta.width || 0) >= 100 || (meta.height || 0) >= 100) {
      const px = await sharp(ruta).rotate().greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
      let bits = 0n;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
      h = bits;
    } else h = 'icono';
  } catch { h = null; }
  huellas.set(clave, h);
  return h;
}
const distancia = (a, b) => { let x = a ^ b, n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; };

const centros = new Map();
/** Huella del cuadrado del centro de la foto (23-dic-2026, Coyote Maya Bistró: los mismos chilaquiles salían dos veces;
 * una de las copias era un recorte de la otra, y la huella de la foto entera no se parecía). null si no se puede leer. */
export async function huellaCentroDe(url) {
  const ruta = await origenDe(url);
  if (!ruta) return null;
  const clave = typeof ruta === 'string' ? ruta : String(url);
  if (centros.has(clave)) return centros.get(clave);
  let h = null;
  try {
    const sharp = (await import('sharp')).default;
    const meta = await sharp(ruta).metadata();
    const lado = Math.min(meta.width || 0, meta.height || 0);
    if (lado >= 100) {
      const cuadro = await sharp(ruta).rotate().resize(256, 256, { fit: 'cover', position: 'centre' }).toBuffer();
      const px = await sharp(cuadro).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
      let bits = 0n;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
      h = bits;
    }
  } catch { h = null; }
  centros.set(clave, h);
  return h;
}
const cerca = (a, b) => typeof a === 'bigint' && typeof b === 'bigint' && distancia(a, b) <= 4;
/** Dos fotos son la misma si tienen la misma URL, si se parecen enteras o si se parece el cuadrado del centro. */
const mismaFoto = (a, b) => a.k === b.k || cerca(a.h, b.h) || cerca(a.c, b.c);

/**
 * Revisión: fotos repetidas en la página (por URL y por huella). → [motivo] (vacío si no hay)
 * deps.huella se puede cambiar en pruebas.
 */
export async function revisarRepetidas(html, { logos = [], huella = huellaDe, centro = huella === huellaDe ? huellaCentroDe : async () => null } = {}) {
  const imgs = imagenesQueCuentan(html, { logos });
  const grupos = []; // {k, h, c, nombre, veces}
  for (const o of imgs) {
    const k = claveUrl(o.src);
    const h = await huella(k).catch(() => null);
    if (h === 'icono') continue;
    const c = await centro(k).catch(() => null);
    const g = grupos.find((x) => mismaFoto(x, { k, h, c }));
    if (g) g.veces++;
    else grupos.push({ k, h, c, nombre: k.split('?')[0].split('/').pop(), veces: 1 });
  }
  return grupos.filter((g) => g.veces > 1).map((g) => `foto repetida: ${g.nombre} aparece ${g.veces} veces (ninguna foto debe repetirse, salvo el logo en la barra y el pie)`);
}

/**
 * Generador, después de armar la página (23-dic-2026, Coyote Maya AK: la misma foto de la plaza salía dos veces en
 * "Más de nosotros" con dos nombres de archivo distintos; sinRepetidas solo compara la URL). Igual que sinRepetidas,
 * pero por huella: cada copia que se ve igual a una anterior se cambia por el relleno. → {html, quitadas}
 */
export async function sinRepetidasPorHuella(html, { logos = [], negocio = null, huella = huellaDe, centro = huella === huellaDe ? huellaCentroDe : async () => null } = {}) {
  let s = String(html || '');
  let quitadas = 0;
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const vistos = [];
    let objetivo = null;
    for (const o of imagenesQueCuentan(s, { logos })) {
      const k = claveUrl(o.src);
      const h = await huella(k).catch(() => null);
      if (h === 'icono') continue;
      const c = await centro(k).catch(() => null);
      const igual = vistos.some((x) => mismaFoto(x, { k, h, c }));
      if (!igual) { vistos.push({ k, h, c }); continue; }
      if (o.tipo === 'img') { objetivo = o; break; }
    }
    if (!objetivo) break;
    const tag = s.slice(objetivo.el.start, objetivo.el.openEnd);
    s = s.slice(0, objetivo.el.start) + rellenoFoto(tag, palabraRelleno(s, objetivo.el.start, negocio), { fondo: esFotoDeFondo(s, tag) }) + s.slice(objetivo.el.openEnd);
    quitadas++;
  }
  // Sin su hoja de estilos el relleno sale como una cámara enorme (23-dic-2026, Coyote Maya AK en computadora).
  if (quitadas) s = conCssRelleno(s);
  return { html: s, quitadas };
}
