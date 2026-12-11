// Foto de cada platillo dentro del menú escrito (10-dic-2026, caso La Trankera: el dueño le ponía foto a un platillo en
// su panel y la foto no aparecía en la carta; solo salía si además lo marcaba "Destacar").
// Los platillos destacados ya muestran su foto en "Lo más pedido", así que en la carta solo llevan foto los demás
// (regla dura: ninguna foto se repite en un mismo sitio). Cada plantilla envuelve el renglón con liFoto().

const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Renglón del menú con su foto: devuelve los atributos extra del <li> y su contenido.
 * Sin foto regresa el contenido tal cual (la página se ve idéntica a antes).
 * bloque = true cuando el renglón original apila sus partes (nombre arriba, descripción abajo) en vez de ponerlas en fila.
 */
export function liFoto(it, interior, { bloque = false } = {}) {
  if (!it?.img) return { cls: '', html: interior };
  const dim = it.ancho && it.alto ? ` width="${Math.round(it.ancho)}" height="${Math.round(it.alto)}"` : '';
  const foto = `<img class="mfoto${it.recortado ? ' mfoto-rec' : ''}" src="${escH(it.img)}" alt="${escH(it.nombre)}" loading="lazy"${dim}>`;
  return { cls: 'mf', html: `${foto}<div class="mf-c${bloque ? ' mf-b' : ''}">${interior}</div>` };
}

/** <li> completo: clase propia del renglón (si tenía) más "mf" cuando lleva foto. */
export function li(it, interior, { clase = '', bloque = false } = {}) {
  const r = liFoto(it, interior, { bloque });
  const c = [clase, r.cls].filter(Boolean).join(' ');
  return `<li${c ? ` class="${c}"` : ''}>${r.html}</li>`;
}

export const MENU_FOTO_CSS = 'li.mf{display:flex!important;align-items:center;gap:.85rem}'
  + 'li.mf>.mfoto{flex:none;width:72px!important;height:72px!important;max-width:none;object-fit:cover;border-radius:12px;margin:0!important}'
  + 'li.mf>.mfoto.mfoto-rec{object-fit:contain;background:transparent}'
  + 'li.mf>.mf-c{flex:1;min-width:0;display:flex;justify-content:space-between;align-items:baseline;gap:.75rem}'
  + 'li.mf>.mf-c.mf-b{display:block}'
  + '@media (max-width:520px){li.mf>.mfoto{width:60px!important;height:60px!important}}';

/** Agrega el estilo de las fotos del menú una sola vez, solo si la página trae alguna. */
export function conMenuFotos(html) {
  if (!/class="[^"]*\bmf\b/.test(html) || html.includes('id="menu-fotos-css"')) return html;
  return html.replace('</head>', () => `<style id="menu-fotos-css">${MENU_FOTO_CSS}</style></head>`);
}
