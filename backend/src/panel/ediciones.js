// Ediciones libres del HTML de un sitio vivo (4-dic-2026, caso Tacuara).
// La IA del editor de cambios puede cambiar cualquier parte de la página armada con pares {buscar, reemplazar}.
// Se guardan en contenido.diseno.ediciones y se aplican en orden al final de renderSitio, así los datos siguen
// saliendo de la base (el panel del dueño sigue funcionando) y lo demás queda como lo pidió el cliente.
// Si el dueño cambia en su panel justo el texto que una edición buscaba, esa edición simplemente deja de aplicarse.

const MAX_EDICIONES = 40;
const MAX_LARGO = 30000;
const PELIGRO = /<script|<\/script|\son[a-z]+\s*=|javascript:|<form|<object|<embed|<base\b|<meta\b[^>]*http-equiv/i;
const IFRAME_OK = /<iframe\b[^>]*\ssrc=["']https:\/\/(www\.)?(google\.com\/maps|maps\.google\.com|youtube\.com\/embed|youtube-nocookie\.com\/embed|player\.vimeo\.com)/i;

/** Valida las ediciones nuevas contra el HTML actual. → { ediciones, errores } */
// `existentes`: pedazos que ya están en la página (scripts, svg, atributos onerror del relleno de fotos); si "reemplazar"
// solo los copia, no cuenta como código nuevo (15-dic-2026: quitar una tarjeta con relleno se rechazaba por su onerror).
export function validarEdiciones(lista, html, { existentes = [] } = {}) {
  const errores = [], ediciones = [];
  if (!Array.isArray(lista)) return { ediciones, errores };
  if (lista.length > MAX_EDICIONES) errores.push(`Son demasiadas ediciones (${lista.length}); máximo ${MAX_EDICIONES}. Usa pedazos más grandes.`);
  let actual = String(html || '');
  lista.slice(0, MAX_EDICIONES).forEach((ed, i) => {
    const buscar = String(ed?.buscar ?? ''), reemplazar = String(ed?.reemplazar ?? '');
    if (!buscar.trim()) { errores.push(`ediciones_html[${i}]: "buscar" está vacío`); return; }
    if (buscar.length > MAX_LARGO || reemplazar.length > MAX_LARGO) { errores.push(`ediciones_html[${i}]: pedazo demasiado largo (máx. ${MAX_LARGO} caracteres)`); return; }
    if (buscar === reemplazar) return;
    if (!actual.includes(buscar)) { errores.push(`ediciones_html[${i}]: "buscar" no está tal cual en HTML ACTUAL (cópialo exacto, sin <svg> y sin cambiar espacios): ${buscar.slice(0, 120)}`); return; }
    let revisar = reemplazar;
    for (const x of existentes) if (x && revisar.includes(x)) revisar = revisar.split(x).join('');
    if (PELIGRO.test(revisar)) { errores.push(`ediciones_html[${i}]: no se permiten scripts, formularios ni atributos on…=`); return; }
    for (const m of reemplazar.match(/<iframe\b[^>]*>/gi) || []) if (!IFRAME_OK.test(m)) errores.push(`ediciones_html[${i}]: solo se permiten iframes de Google Maps, YouTube o Vimeo`);
    actual = actual.split(buscar).join(reemplazar);
    ediciones.push({ buscar, reemplazar });
  });
  return { ediciones, errores };
}

/** Aplica las ediciones guardadas, en orden. Las que ya no encuentran su texto se saltan. */
export function aplicarEdiciones(html, ediciones) {
  if (!Array.isArray(ediciones) || !ediciones.length) return html;
  let out = String(html);
  for (const ed of ediciones) {
    const b = String(ed?.buscar ?? '');
    if (!b || !out.includes(b)) continue;
    const r = String(ed?.reemplazar ?? '');
    if (PELIGRO.test(r)) continue;
    out = out.split(b).join(r);
  }
  return out;
}
