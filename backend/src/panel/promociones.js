// Promociones administrables desde el panel (19-dic-2026, caso La Trankera).
// Antes la sección "Promociones" de la página solo mostraba las fotos que la IA clasificó como promoción
// (generador/validar_material.js) y el dueño no podía cambiarlas. Ahora cada promoción es un registro del panel:
// foto, título, precio y descripción, que se agregan, quitan y reordenan.
// - Mientras el dueño no guarde la sección, la página se ve igual que antes (sale la sección automática).
// - En cuanto la guarda, la sección sale de sus datos: reemplaza a la automática en el mismo lugar; si no había, se pone
//   donde va la automática (después del aviso de promoción o antes del menú/servicios); sin promociones, se quita.
import { conPromociones } from '../generador/validar_material.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NO_IMAGEN = /\.(mp4|mov|webm|m4v|pdf|docx?|xlsx?)(\?|$)/i;
export const MAX_PROMOCIONES = 24;

/** Lo que hoy muestra la sección automática: una promoción por cada foto clasificada como promoción, con el nombre,
 * precio y descripción leídos del anuncio (materiales.js, textoPromocion) para que el dueño no los escriba de cero. */
export function sembrarPromociones(mat) {
  const vistas = new Set();
  const items = [];
  for (const f of mat?.promociones || []) {
    if (!f?.url || NO_IMAGEN.test(f.url) || vistas.has(f.url)) continue;
    vistas.add(f.url);
    const t = f.texto || {};
    items.push({ titulo: t.titulo || '', precio: t.precio || '', descripcion: t.descripcion || '', foto: { url: f.url, img: f.url, ancho: f.ancho || null, alto: f.alto || null, recortado: false } });
  }
  return { items: items.slice(0, MAX_PROMOCIONES) };
}

/** Una tarjeta: la foto completa (los anuncios suelen traer texto y precio, no se recortan) y debajo título, precio y descripción. */
function tarjeta(p) {
  const foto = p.foto?.url ? `<img src="${esc(p.foto.img || p.foto.url)}" alt="${esc(p.titulo || 'Promoción')}" loading="lazy"${p.foto.ancho && p.foto.alto ? ` width="${p.foto.ancho}" height="${p.foto.alto}"` : ''} style="width:100%;height:auto;display:block;border-radius:14px">` : '';
  const cab = p.titulo || p.precio
    ? `<p class="promo-cab" style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:10px 0 0">${p.titulo ? `<b class="promo-titulo" style="font-size:1.1em;line-height:1.25">${esc(p.titulo)}</b>` : '<span></span>'}${p.precio ? `<span class="promo-precio" style="font-weight:700;font-size:1.15em;white-space:nowrap">${esc(p.precio)}</span>` : ''}</p>`
    : '';
  const desc = p.descripcion ? `<span class="promo-desc" style="display:block;margin-top:4px;font-size:15px;line-height:1.45;opacity:.9">${esc(p.descripcion)}</span>` : '';
  const pie = cab || desc ? `<figcaption style="text-align:left">${cab}${desc}</figcaption>` : '';
  return `<figure class="promo" style="margin:0">${foto}${pie}</figure>`;
}

/** Sección "Promociones" con lo que el dueño guardó en su panel ('' si no hay ninguna que mostrar). */
export function seccionPromocionesPanel(items) {
  const lista = (Array.isArray(items) ? items : []).filter((p) => p && (p.foto?.url || p.titulo));
  if (!lista.length) return '';
  const cols = lista.length === 1 ? 'max-width:560px;margin:0 auto' : 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:18px;align-items:start';
  return `<section class="sec promos-fotos promos-panel" id="promociones"><div class="wrap"><h2>Promociones</h2><div class="promos-lista" style="${cols}">${lista.map(tarjeta).join('')}</div></div></section>`;
}

const RE_SECCION = /<section\b[^>]*\bid="promociones"[^>]*>[\s\S]*?<\/section>/;

/** Pone en la página la sección de promociones del panel en lugar de la automática. */
export function conPromocionesPanel(html, items) {
  const sec = seccionPromocionesPanel(items);
  if (RE_SECCION.test(html)) {
    const out = html.replace(RE_SECCION, () => sec);
    return sec ? out : out.replace(/<a\b[^>]*href="#promociones"[^>]*>[^<]*<\/a>/g, '');
  }
  if (!sec) return html;
  // conPromociones arma su propia sección con las fotos; se usa solo para saber dónde va y luego se cambia por la nuestra.
  return conPromociones(html, [{ url: '__promos__' }]).replace(RE_SECCION, () => sec);
}

/** Valida lo que manda el panel. foto ausente = se conserva la que tenía esa promoción (cambios por chat solo de textos). */
export function limpiarPromociones(d = {}, { txt, largo, limpiarFoto }) {
  return {
    items: (Array.isArray(d.items) ? d.items : []).slice(0, MAX_PROMOCIONES).map((p) => ({
      titulo: txt(p?.titulo, 90), precio: txt(p?.precio, 40), descripcion: largo(p?.descripcion, 300),
      ...(p?.foto === undefined ? {} : { foto: limpiarFoto(p.foto) }),
    })).filter((p) => p.titulo || p.foto?.url || p.foto === undefined),
  };
}

/** Las promociones que llegan sin foto (undefined) conservan la que tenían en la misma posición. */
export function conservarFotosPromociones(limpio, antes) {
  const previas = antes?.items || [];
  limpio.items = limpio.items.map((p, i) => (p.foto === undefined ? { ...p, foto: previas[i]?.foto || null } : p)).filter((p) => p.titulo || p.foto?.url);
  return limpio;
}
