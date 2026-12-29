// REGLA DURA: todo el material que mandó el cliente (logo, imágenes, su foto, reseñas, catálogos, documentos, video)
// aparece en cada propuesta. completarMaterial() agrega una galería con lo que falte; validarMaterial() confirma.
import { sinRepetidas, repetidasPorUrl } from './imagenes_repetidas.js';
import { conDetallesAcomodo, DE_RESTAURANTE } from './kit/acomodo_css.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const contiene = (html, u) => u && (html.includes(u) || html.includes(esc(u)));

/** Lista de assets (y logo) que no aparecen en el HTML. */
export function validarMaterial(html, mat) {
  const faltan = [];
  const logoUrls = [mat.logo?.url, ...Object.values(mat.logo?.tenidos || {})].filter(Boolean);
  if (mat.logo?.url && !logoUrls.some((u) => contiene(html, u))) faltan.push({ clave: 'logo', tipo: 'logo', url: mat.logo.url });
  // Menús (o flyers con precios) que se leyeron: se usan como menú en HTML y recortes de platillos; su imagen no se
  // muestra achicada (regla dura 8-dic-2026), así que no cuentan como material sin usar.
  const leidos = new Set((mat.menus_leidos || []).map((m) => m.url));
  for (const u of mat.usables || []) {
    if (u.urls.some((x) => leidos.has(x))) continue;
    if (mat.logo?.url && u.urls.includes(mat.logo.url) && logoUrls.some((x) => contiene(html, x))) continue;
    if (!u.urls.some((x) => contiene(html, x))) faltan.push({ clave: u.clave, tipo: u.tipo, url: u.urls[1] || u.urls[0], marca: u.tipo === 'logo' ? u.urls.find((x) => /\/logo-[^/]+$/.test(x)) || null : null, ...(u.titulo ? { titulo: u.titulo } : {}), ...(u.copia_de ? { copia_de: u.copia_de } : {}) });
  }
  return faltan;
}

/** Contrato de cada plantilla: ninguna foto se repite salvo las de portada marcadas (sl-img, rep-ok), que pueden volver a
 * salir en "Nuestro trabajo". El generador después quita esas copias (completarMaterial → sinRepetidas). */
export function fotosRepetidas(html, mat) {
  const logos = new Set(logosDe(mat));
  const cuenta = new Map();
  for (const m of html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) { if (/class="[^"]*\b(sl-img|rep-ok)\b/.test(m[0])) continue; const u = m[1].replace(/&amp;/g, '&'); if (!logos.has(u)) cuenta.set(u, (cuenta.get(u) || 0) + 1); }
  return [...cuenta].filter(([, n]) => n > 1).map(([url, n]) => ({ url, veces: n }));
}

/** REGLA DURA (14-dic-2026, Sebastián): en la página final ninguna foto se repite; solo el logo en la barra y el pie
 * (imagenes_repetidas.js). */
export function fotosRepetidasFinal(html, mat) {
  return repetidasPorUrl(html, { logos: logosDe(mat) });
}
const logosDe = (mat) => [mat.logo?.url, ...Object.values(mat.logo?.tenidos || {})].filter(Boolean);

/** Columnas de "Más de nosotros" sin fila a medias (22-dic-2026, Cafetería Impala: 5 fotos dejaban huecos que se llenaban
 * con "Aquí va una foto de tu platillo" aunque hubiera fotos de sobra). En computadora van de 3 en 3 y las últimas 2 o 4
 * más anchas, de 2 en 2; en celular de 2 en 2 y, si son impares, la primera a todo lo ancho. */
export function filasLlenas(n) {
  const g = 'body #mas .wrap>.mas-g';
  let css = '';
  if (n >= 5 && n % 3) {
    const anchas = n % 3 === 2 ? 2 : 4;
    css += `@media(min-width:601px){${g}{grid-template-columns:repeat(6,minmax(0,1fr))}${g}>figure{grid-column:span 2}${g}>figure:nth-last-child(-n+${anchas}){grid-column:span 3}${g}>figure>img{aspect-ratio:4/3!important;height:100%!important}}`;
  } else if (n >= 2) css += `@media(min-width:601px){${g}{grid-template-columns:repeat(${n === 4 ? 2 : Math.min(n, 3)},minmax(0,1fr))}}`;
  if (n >= 3 && n % 2) css += `@media(max-width:600px){${g}{grid-template-columns:repeat(2,minmax(0,1fr))}${g}>figure:first-child{grid-column:span 2}}`;
  return css;
}

/** Inserta antes de </main> una galería con lo que falte (imágenes, video, documentos). Devuelve {html, faltan}. */
export function completarMaterial(html, mat, { titulo = 'Más de nuestro trabajo', negocio, acomodo = false } = {}) {
  if (acomodo) html = conDetallesAcomodo(html);
  const pend0 = validarMaterial(html, mat);
  // Copia de otra foto que también falta (29-dic-2026, Coyote Maya AG y AJ: la plaza salía dos veces en "Más de nosotros",
  // de Google y de sus redes, con dos archivos distintos): entra solo la que se queda.
  const claves = new Set(pend0.map((f) => f.clave));
  const pend = acomodo ? pend0.filter((f) => !f.copia_de || !claves.has(f.copia_de)) : pend0;
  // Otra versión del logo que la plantilla no colocó (12-nov-2026, caso La Fondita de Celestún: la plantilla de
  // restaurantes no pinta logos_extra y las 6 opciones tronaban por "material sin usar"): va como marca en el pie,
  // nunca en la galería ni en el slider.
  const marcas = pend.filter((f) => f.tipo === 'logo' && f.clave !== 'logo');
  if (marcas.length) {
    const pie = `<div class="pie-marcas" style="display:flex;justify-content:center;flex-wrap:wrap;gap:16px;margin-bottom:18px">${marcas.map((f) => `<img class="pie-marca" src="${esc(f.marca || f.url)}" alt="" loading="lazy" style="height:auto;width:auto;max-height:140px;max-width:min(80vw,360px);border-radius:12px;object-fit:contain">`).join('')}</div>`;
    html = /<footer[^>]*>/.test(html) ? html.replace(/<footer[^>]*>/, (m) => `${m}${pie}`) : html.replace('</body>', `${pie}</body>`);
  }
  // Promociones (12-dic-2026, Sebastián: "las fotos no quedan donde el usuario espera"): las que la opción no colocó
  // van en su propia sección "Promociones", junto al aviso de promoción o arriba de la página, nunca revueltas en la
  // galería final.
  const promos = pend.filter((f) => f.tipo === 'promocion' && !/\.(mp4|mov|webm|m4v|pdf|docx?|xlsx?)(\?|$)/i.test(f.url));
  if (promos.length) html = conPromociones(html, promos);
  const faltan = pend.filter((f) => f.tipo !== 'logo' && !promos.includes(f));
  // La descripción que dio el análisis, también en "Más de nosotros" (26-dic-2026: salían sin ninguna).
  const todas = [...(mat.fotos || []), ...(mat.local || []), ...(mat.trabajos || []), ...(mat.equipo || []), ...(mat.otras || [])];
  const altDe = (u) => todas.find((x) => x?.url === u)?.alt || '';
  // Marco de la cuadrícula según la forma de sus fotos (29-dic-2026: en 4:3 un platillo tomado de pie salía cortado).
  const formas = faltan.map((f) => todas.find((x) => x?.url === f.url)).filter((x) => x?.ancho && x?.alto);
  const dePie = formas.filter((x) => x.alto > x.ancho * 1.05).length;
  const marco = !acomodo || !dePie || !DE_RESTAURANTE.test(html) ? '4/3' : dePie === formas.length ? '4/5' : '1/1';
  if (faltan.length) {
    const items = faltan.map((f) => {
      if (/\.(mp4|mov|webm|m4v)(\?|$)/i.test(f.url)) return `<figure><video src="${esc(f.url)}" controls playsinline preload="metadata" style="width:100%;border-radius:12px"></video></figure>`;
      if (/\.(pdf|docx?|xlsx?)(\?|$)/i.test(f.url)) return `<p><a class="btn" href="${esc(f.url)}" target="_blank" rel="noopener">Ver documento</a></p>`;
      return `<figure style="margin:0"><img src="${esc(f.url)}" alt="${esc(altDe(f.url))}" loading="lazy" style="width:100%;aspect-ratio:${marco};object-fit:cover;display:block;border-radius:12px"></figure>`;
    }).join('');
    // Cuadrícula pareja, no columnas de periódico (14-dic-2026, Café Montejo AK: con 3 fotos en 2 columnas una quedaba
    // mucho más corta y dejaba un hueco en blanco). Una fila incompleta la llena el relleno al servir (kit/cuadriculas.js).
    const nf = faltan.filter((f) => !/\.(mp4|mov|webm|m4v|pdf|docx?|xlsx?)(\?|$)/i.test(f.url)).length;
    const cols = nf === 4 ? 2 : Math.max(1, Math.min(nf, 3));
    const llenas = nf === faltan.length ? filasLlenas(nf) : '';
    const css = `<style>#mas{padding:clamp(40px,6vw,72px) 0}#mas>.wrap{max-width:1180px;margin:0 auto;padding:0 clamp(18px,4vw,40px);box-sizing:border-box}#mas h2{margin:0 0 18px}#mas .mas-g{display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:10px}@media(max-width:600px){#mas .mas-g{grid-template-columns:repeat(${Math.min(cols, 2)},minmax(0,1fr))}}${llenas}</style>`;
    const sec = `<section class="sec" id="mas">${css}<div class="wrap"><h2>${esc(titulo)}</h2><div class="mas-g">${items}</div></div></section>`;
    // Antes de Contacto (que cierra la página con el mapa); si no hay, al final del contenido.
    const contacto = html.match(/<section[^>]*\bid="contacto"/);
    html = contacto ? html.replace(contacto[0], `${sec}${contacto[0]}`) : html.includes('</main>') ? html.replace('</main>', `${sec}</main>`) : html.replace('</body>', `${sec}</body>`);
  }
  // Cada foto una sola vez: se queda la primera (la de la portada) y se quitan las demás con su tarjeta; una galería
  // que se queda vacía se quita (mejor menos secciones con foto que repetir una).
  const r = sinRepetidas(html, { logos: logosDe(mat), negocio });
  html = r.html;
  return { html, faltan: validarMaterial(html, mat), repetidas: fotosRepetidasFinal(html, mat), quitadas: r.quitadas };
}

/** Sección "Promociones" con las imágenes completas (sin recortar: suelen traer texto y precios). */
export function seccionPromociones(promos) {
  const titulo = promos.length && promos.every((f) => f.titulo) ? promos[0].titulo : 'Promociones';
  const items = promos.map((f) => `<figure style="margin:0"><img src="${esc(f.url)}" alt="${esc(f.titulo || 'Promoción')}" loading="lazy" style="width:100%;height:auto;border-radius:14px"></figure>`).join('');
  const cols = promos.length === 1 ? 'max-width:560px;margin:0 auto' : 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px';
  return `<section class="sec promos-fotos" id="promociones"><div class="wrap"><h2>${esc(titulo)}</h2><div style="${cols}">${items}</div></div></section>`;
}

/**
 * Pone la sección de promociones donde se espera: justo después del aviso de promoción si la opción lo pinta; si no,
 * antes de la primera sección de contenido (destacados, menú, servicios, productos o trabajo); si no, antes de Contacto.
 */
export function conPromociones(html, promos) {
  const sec = seccionPromociones(promos);
  const aviso = html.match(/<section[^>]*\bid="promocion"[^>]*>[\s\S]*?<\/section>/);
  if (aviso) return html.replace(aviso[0], `${aviso[0]}${sec}`);
  // Una tarjeta de lealtad no se adelanta a los servicios: va antes de Contacto.
  const primera = !promos.every((f) => f.titulo) && html.match(/<section[^>]*\bid="(destacados|menu|servicios|productos|trabajo|catalogo)"/);
  if (primera) return html.replace(primera[0], `${sec}${primera[0]}`);
  const contacto = html.match(/<section[^>]*\bid="contacto"/);
  if (contacto) return html.replace(contacto[0], `${sec}${contacto[0]}`);
  return html.includes('</main>') ? html.replace('</main>', `${sec}</main>`) : html.replace('</body>', `${sec}</body>`);
}
