// Logo del negocio en el encabezado de una propuesta ya armada (13-dic-2026).
// Antes la asistente de la operadora intentaba poner el logo con buscar/reemplazar sobre el HTML y fallaba cuando el
// nombre no aparecía tal cual (piezas, mayúsculas, &amp;…), y nunca veía la imagen que la operadora mandaba al chat.
// Esto lo hace sin IA y sirve para todas las plantillas: busca la barra (<header>), su marca (clase con logo, marca,
// nombre, brand, mono, mini o inicio, o la liga a #inicio) y deja ahí el logo como imagen. No toca nada más.
//
// ponerLogoEnHtml(html, { url, nombre, reemplazar }) → { ok, html, como, motivo }
//   como: 'puesto' | 'cambiado' (había otra imagen y reemplazar=true) | 'ya_tenia' | 'insertado' (sin marca: al inicio de la barra)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CLASE_MARCA = /(?:^|[\s_-])(logo|marca|nombre|brand|mono|mini|inicio|sello)(?:$|[\s_-])/i;
const ETIQUETAS = new Set(['a', 'span', 'div', 'p', 'strong', 'b', 'h1', 'h2', 'figure', 'em']);
export const CSS_LOGO = '.logo-cliente{display:block!important;height:clamp(40px,5vw,56px)!important;width:auto!important;max-width:min(210px,46vw)!important;object-fit:contain!important;margin:0!important}';

/** Cierre de la etiqueta que abre en `desde` (contando las del mismo nombre que se abren dentro). → índice tras el cierre o -1. */
export function cierreDe(html, desde, tag) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = desde;
  let prof = 0;
  for (let m; (m = re.exec(html));) {
    if (m[0].endsWith('/>')) continue;
    if (m[1]) { prof--; if (prof === 0) return re.lastIndex; } else prof++;
  }
  return -1;
}

/** Zona de la barra del negocio: el primer <header> (el aviso de borrador se agrega al servir, no está en el archivo). */
function barra(html) {
  const m = /<header\b[^>]*>/i.exec(html);
  if (!m) return null;
  const fin = cierreDe(html, m.index, 'header');
  return fin > 0 ? { ini: m.index, abre: m.index + m[0].length, fin } : null;
}

/** Elementos de marca dentro de la barra (los de más afuera; uno dentro de otro cuenta una vez). */
function marcas(html, z) {
  const out = [];
  // Lo que está dentro de un menú (<nav>, <details>, <ul>) no es la marca: ahí "#inicio" es la liga Inicio.
  const menus = [];
  const rm = /<(nav|details|ul)\b[^>]*>/gi;
  rm.lastIndex = z.abre;
  for (let m; (m = rm.exec(html)) && m.index < z.fin;) {
    const fin = cierreDe(html, m.index, m[1].toLowerCase());
    if (fin > 0) { menus.push([m.index, fin]); rm.lastIndex = fin; }
  }
  const re = /<([a-z0-9]+)\b([^>]*)>/gi;
  re.lastIndex = z.abre;
  for (let m; (m = re.exec(html)) && m.index < z.fin;) {
    const tag = m[1].toLowerCase();
    if (!ETIQUETAS.has(tag)) continue;
    const clase = (m[2].match(/\bclass\s*=\s*"([^"]*)"/i) || m[2].match(/\bclass\s*=\s*'([^']*)'/i) || [])[1] || '';
    const href = (m[2].match(/\bhref\s*=\s*"([^"]*)"/i) || [])[1] || '';
    const esMarca = CLASE_MARCA.test(clase.replace(/logo-cliente/g, '')) || (tag === 'a' && href === '#inicio' && !/\bbot[oó]n|btn|pil|cta\b/i.test(clase));
    if (!esMarca) continue;
    if (menus.some(([a, b]) => m.index > a && m.index < b)) continue;
    if (out.some((o) => m.index > o.ini && m.index < o.fin)) continue;
    const fin = cierreDe(html, m.index, tag);
    if (fin < 0 || fin > z.fin) continue;
    const abre = m.index + m[0].length;
    out.push({ ini: m.index, abre, cierra: fin - `</${tag}>`.length, fin, tag });
    if (out.length >= 3) break;
  }
  return out;
}

function conCss(html) {
  if (html.includes('id="logo-cliente"')) return html;
  const css = `<style id="logo-cliente">${CSS_LOGO}</style>`;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${css}</head>`) : css + html;
}

export function ponerLogoEnHtml(html, { url, nombre = '', reemplazar = false } = {}) {
  if (!/^https:\/\//.test(String(url || ''))) return { ok: false, html, motivo: 'El logo necesita una liga https.' };
  const z = barra(html);
  if (!z) return { ok: false, html, motivo: 'Esta propuesta no tiene barra de encabezado.' };
  const img = `<img class="logo logo-cliente" src="${esc(url)}" alt="${esc(nombre)}">`;
  const ms = marcas(html, z);
  if (!ms.length) {
    // Sin marca (plantillas que sin logo dejan solo el menú): al inicio de la barra, dentro de su primer contenedor.
    const dentro = /^\s*<div\b[^>]*>/i.exec(html.slice(z.abre, z.fin));
    const pos = z.abre + (dentro ? dentro.index + dentro[0].length : 0);
    const out = `${html.slice(0, pos)}<a class="logo-cliente-a" href="#inicio" aria-label="${esc(nombre || 'Inicio')}">${img}</a>${html.slice(pos)}`;
    return { ok: true, html: conCss(out), como: 'insertado' };
  }
  let out = html;
  let como = 'puesto';
  // De atrás para adelante para no mover los índices.
  for (const m of [...ms].reverse()) {
    const dentro = out.slice(m.abre, m.cierra);
    if (/<img\b/i.test(dentro)) {
      if (!reemplazar) { if (como === 'puesto') como = 'ya_tenia'; continue; }
      out = out.slice(0, m.abre) + img + out.slice(m.cierra);
      como = 'cambiado';
      continue;
    }
    out = out.slice(0, m.abre) + img + out.slice(m.cierra);
    como = como === 'ya_tenia' ? 'puesto' : como;
  }
  if (out === html) return { ok: true, html, como: 'ya_tenia' };
  return { ok: true, html: conCss(out), como };
}
