// Página aparte del menú, formal y con fotos (20-dic-2026, pedido de Sebastián para La Trankera y todos los restaurantes).
// Es lo que abre el QR de las mesas: ya no lleva a una sección de la página principal, sino a una página que es solo el
// menú, con el estilo del sitio (sus colores y sus dos letras), la foto de cada platillo que la tenga y las promociones.
// Buenas prácticas de menú que se siguen (fuentes que le pasamos a Sebastián:
// https://www.webstaurantstore.com/article/89/menu-psychology-the-science-behind-menu-engineering.html y
// https://merchants.doordash.com/es-us/blog/menu-engineering-tips):
// - Promociones en su propio bloque, arriba.
// - En cada categoría, los destacados (lo más pedido) primero y en recuadro; solo 1 o 2 por sección para que resalten.
// - Precios sin signo de pesos ni centavos, justo después de la descripción, sin líneas de puntos.
// - Descripciones cortas, las del panel (no se inventan).
// - Una foto por platillo, sin deformarla (recorte cuadrado centrado) y sin repetir la misma foto en la página.
// - Dos tipos de letra como máximo (los del sitio), mucho espacio en blanco y los colores del sitio.
// - No se corta ninguna categoría aunque tenga muchos platillos: se ordena.
// fotoDe (opcional) cambia la liga de cada foto, para la versión con fotos mejoradas.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limpio = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const clave = (t) => limpio(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const HEX = /^#[0-9a-f]{6}$/i;
export const MAX_DESTACADOS = 2;
export const SECCION_DESTACADOS = 'Lo más pedido';

/** Precio como lo recomiendan los menús: sin "$", sin "pesos" ni centavos. "$1,290.00" → "1,290"; texto libre se deja. */
export function precioMenu(p) {
  let t = limpio(p);
  if (!t) return '';
  t = t.replace(/\$\s*/g, '').replace(/\b(mxn|m\.n\.|pesos?)\b\.?/gi, '').replace(/[!¡]+/g, '').trim();
  t = t.replace(/(\d)[.,]00\b/g, '$1');
  return limpio(t);
}

/**
 * Texto escrito todo en mayúsculas → como oración ("CHORIZO ARG. AL PLATO" → "Chorizo arg. al plato"): un menú formal
 * no grita. Lo que ya trae minúsculas se deja como lo escribió el dueño.
 */
export function sinGritar(t) {
  const s = limpio(t);
  const letras = s.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
  if (letras.length < 4 || letras !== letras.toUpperCase()) return s;
  const b = s.toLocaleLowerCase('es-MX');
  return b.replace(/^([^a-záéíóúüñ]*)([a-záéíóúüñ])/, (m, a, l) => a + l.toLocaleUpperCase('es-MX'));
}
/** Secciones que en realidad son promociones o combos: van arriba, junto a las promociones. */
export const esSeccionPromo = (t) => /^(promo|combo|paquete|especial(es)?\b)/i.test(clave(t));

const fotoUrl = (f) => (f && typeof f === 'object' ? f.img || f.url : typeof f === 'string' ? f : null) || null;

/**
 * Secciones del menú del panel listas para la página: [{titulo, id, items:[{nombre, descripcion, precio, foto, destacado}]}].
 * - Los destacados primero (máximo 2 en recuadro por sección; los demás quedan arriba sin recuadro).
 * - "Lo más pedido" (solo_destacados) va arriba de la carta, solo con lo que tiene precio y no está en la carta.
 * - Ninguna foto se repite en la página (vistas guarda las ya usadas, también las de promociones).
 */
export function seccionesFormales(menu, { vistas = new Set(), fotoDe = (u) => u } = {}) {
  const enCarta = new Set();
  for (const s of menu?.secciones || []) if (!s.solo_destacados) for (const i of s.items || []) enCarta.add(clave(i.nombre));
  const usar = (f) => { const u = fotoUrl(f); if (!u || !/^https?:\/\//.test(u) || vistas.has(u)) return null; vistas.add(u); return fotoDe(u) || u; };
  const out = [];
  const ids = new Set();
  const idDe = (t) => { let b = clave(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'seccion'; let id = b, n = 2; while (ids.has(id)) id = `${b}-${n++}`; ids.add(id); return id; };
  const todas = menu?.secciones || [];
  const promoSec = (s) => !s.solo_destacados && esSeccionPromo(s.seccion);
  const secs = [...todas.filter(promoSec), ...todas.filter((s) => s.solo_destacados), ...todas.filter((s) => !s.solo_destacados && !promoSec(s))];
  for (const s of secs) {
    let items = (s.items || []).map((i, k) => ({ k, nombre: sinGritar(i.nombre), descripcion: sinGritar(i.descripcion), precio: precioMenu(i.precio), f: i.foto, destacado: !!i.destacado, orden: Number.isFinite(i.orden) ? i.orden : null })).filter((i) => i.nombre);
    if (s.solo_destacados) {
      const v = new Set();
      items = items.filter((i) => { const c = `${clave(i.nombre)}|${i.precio}`; if (!i.precio || enCarta.has(clave(i.nombre)) || v.has(c)) return false; v.add(c); return true; });
    }
    if (!items.length) continue;
    items.sort((a, b) => (b.destacado - a.destacado) || ((a.orden ?? a.k) - (b.orden ?? b.k)));
    let marcados = 0;
    const lista = items.map((i) => {
      const recuadro = i.destacado && marcados < MAX_DESTACADOS && !s.solo_destacados;
      if (recuadro) marcados++;
      return { nombre: i.nombre, descripcion: i.descripcion, precio: i.precio, foto: usar(i.f), destacado: recuadro };
    });
    const titulo = s.solo_destacados ? SECCION_DESTACADOS : sinGritar(s.seccion) || 'Menú';
    out.push({ titulo, id: idDe(titulo), solo_destacados: !!s.solo_destacados, items: lista });
  }
  return out;
}

/** Promociones del panel con algo que mostrar: [{titulo, precio, descripcion, foto}]. */
export function promocionesFormales(items, { vistas = new Set(), fotoDe = (u) => u } = {}) {
  return (items || []).map((p) => {
    const u = fotoUrl(p.foto);
    const foto = u && /^https?:\/\//.test(u) && !vistas.has(u) ? (vistas.add(u), fotoDe(u) || u) : null;
    return { titulo: limpio(p.titulo), precio: precioMenu(p.precio), descripcion: limpio(p.descripcion), foto };
  }).filter((p) => p.titulo || p.foto);
}

/** Colores de la página a partir de la paleta del sitio, con contraste suficiente para leer. */
export function coloresMenu(paleta = {}, contraste) {
  const bg = HEX.test(paleta.bg) ? paleta.bg : '#FFFFFF';
  const fg0 = HEX.test(paleta.fg) ? paleta.fg : '#1A1A1A';
  const fg = contraste(fg0, bg) >= 4.5 ? fg0 : contraste('#FFFFFF', bg) > contraste('#111111', bg) ? '#FFFFFF' : '#111111';
  const ac0 = [paleta.primary, paleta.accent, paleta.p].find((x) => HEX.test(x)) || fg;
  const acento = contraste(ac0, bg) >= 3 ? ac0 : fg;
  const card = HEX.test(paleta.card) && contraste(fg, paleta.card) >= 4.5 ? paleta.card : null;
  return { bg, fg, acento, card };
}

const CSS = `*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;scroll-padding-top:72px}
body{background:var(--bg);color:var(--fg);font-family:var(--fc);font-size:17px;line-height:1.5;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%}
a{color:inherit}
.wrap{max-width:760px;margin:0 auto;padding:0 20px}
header.cab{padding:36px 0 18px;text-align:center}
.cab .logo{width:88px;height:88px;object-fit:contain;margin:0 auto 14px}
.cab .neg{font-family:var(--ft);font-size:clamp(26px,6vw,38px);line-height:1.1;letter-spacing:-.01em}
.cab .titulo{display:inline-block;margin-top:10px;font-size:13px;letter-spacing:.32em;text-transform:uppercase;color:var(--acento)}
nav.cats{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--linea)}
nav.cats .wrap{display:flex;gap:8px;overflow-x:auto;padding-top:12px;padding-bottom:12px;scrollbar-width:none}
nav.cats .wrap::-webkit-scrollbar{display:none}
nav.cats a{flex:none;text-decoration:none;font-size:14px;padding:7px 14px;border:1px solid var(--linea);border-radius:999px;white-space:nowrap}
section.sec{padding:40px 0 8px}
.sec h2{font-family:var(--ft);font-size:clamp(24px,5vw,32px);line-height:1.15;margin-bottom:6px}
.sec .raya{width:44px;height:3px;background:var(--acento);border-radius:2px;margin-bottom:22px}
.promos{display:grid;gap:16px}
.promo{display:grid;grid-template-columns:120px 1fr;gap:16px;align-items:center;padding:14px;border:1.5px solid var(--acento);border-radius:16px;background:var(--suave)}
.promo .ph{width:120px;height:120px;border-radius:12px;overflow:hidden}
.promo.sin-foto{grid-template-columns:1fr}
.promo h3{font-family:var(--ft);font-size:20px;line-height:1.2}
.promo .etq{display:inline-block;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--acento);margin-bottom:4px}
ul.items{list-style:none;display:grid;gap:4px}
li.it{display:grid;grid-template-columns:1fr;gap:14px;padding:14px 0;border-bottom:1px solid var(--linea)}
li.it.con-foto{grid-template-columns:96px 1fr;align-items:start}
li.it:last-child{border-bottom:0}
li.it.dest{padding:16px;margin:6px 0 10px;border:1.5px solid var(--acento);border-radius:16px;background:var(--suave)}
li.it.dest.con-foto{grid-template-columns:132px 1fr}
.ph{width:100%;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:var(--linea)}
.ph img{width:100%;height:100%;object-fit:cover}
.it h3{font-family:var(--fc);font-weight:700;font-size:18px;line-height:1.25}
.it .marca{display:inline-block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--acento);margin-bottom:3px}
.desc{font-size:15px;line-height:1.45;opacity:.82;margin-top:3px}
.precio{font-weight:700;font-size:17px;margin-top:6px;color:var(--fg)}
.rapidos{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.rapidos .it{border:0;padding:0;display:block}
.rapidos .ph{margin-bottom:8px}
.rapidos h3{font-size:16px}
footer.pie{padding:44px 0 120px;text-align:center;font-size:14px;opacity:.85}
footer.pie a{display:inline-block;margin-top:8px}
.pedir{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:9;background:var(--acento);color:var(--on-acento);text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.22);white-space:nowrap}
@media (min-width:700px){li.it.con-foto{grid-template-columns:120px 1fr}li.it.dest.con-foto{grid-template-columns:168px 1fr}.rapidos{grid-template-columns:repeat(3,1fr)}.promo{grid-template-columns:160px 1fr}.promo .ph{width:160px;height:160px}}
@media print{nav.cats,.pedir{display:none}}`;

const foto = (u, alt) => (u ? `<div class="ph"><img src="${esc(u)}" alt="${esc(alt)}" loading="lazy"></div>` : '');

/**
 * HTML completo de la página del menú.
 * d: {nombre, logo, menu, promociones (items del panel), paleta, fuentes:{titulos,cuerpo}, ligasFuentes, carasFuentes, inicio, wa, url,
 *     contraste (función de contraste de colores), fotoDe?, robots?}
 */
export function htmlMenuFormal(d) {
  const vistas = new Set();
  const fotoDe = d.fotoDe || ((u) => u);
  const promos = promocionesFormales(d.promociones, { vistas, fotoDe });
  const secciones = seccionesFormales(d.menu, { vistas, fotoDe });
  const c = coloresMenu(d.paleta || {}, d.contraste);
  const onAc = d.contraste('#FFFFFF', c.acento) >= d.contraste('#111111', c.acento) ? '#FFFFFF' : '#111111';
  const ft = d.fuentes?.titulos || 'Georgia', fc = d.fuentes?.cuerpo || 'system-ui';
  const nombre = limpio(d.nombre) || 'Nuestro menú';
  const cats = [...(promos.length ? [{ id: 'promociones', titulo: 'Promociones' }] : []), ...secciones];
  const bloquePromos = promos.length ? `<section class="sec" id="promociones"><h2>Promociones</h2><div class="raya"></div><div class="promos">${promos.map((p) => `<article class="promo${p.foto ? '' : ' sin-foto'}">${foto(p.foto, p.titulo)}<div><span class="etq">Promoción</span>${p.titulo ? `<h3>${esc(p.titulo)}</h3>` : ''}${p.descripcion ? `<p class="desc">${esc(p.descripcion)}</p>` : ''}${p.precio ? `<p class="precio">${esc(p.precio)}</p>` : ''}</div></article>`).join('')}</div></section>` : '';
  const item = (i) => `<li class="it${i.foto ? ' con-foto' : ''}${i.destacado ? ' dest' : ''}">${foto(i.foto, i.nombre)}<div>${i.destacado ? '<span class="marca">Lo más pedido</span>' : ''}<h3>${esc(i.nombre)}</h3>${i.descripcion ? `<p class="desc">${esc(i.descripcion)}</p>` : ''}${i.precio ? `<p class="precio">${esc(i.precio)}</p>` : ''}</div></li>`;
  const bloqueSec = (s) => s.solo_destacados
    ? `<section class="sec" id="${s.id}"><h2>${esc(s.titulo)}</h2><div class="raya"></div><div class="rapidos">${s.items.map((i) => `<div class="it">${foto(i.foto, i.nombre)}<h3>${esc(i.nombre)}</h3>${i.precio ? `<p class="precio">${esc(i.precio)}</p>` : ''}</div>`).join('')}</div></section>`
    : `<section class="sec" id="${s.id}"><h2>${esc(s.titulo)}</h2><div class="raya"></div><ul class="items">${s.items.map(item).join('')}</ul></section>`;
  const vacio = !secciones.length && !promos.length;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Menú · ${esc(nombre)}</title><meta name="description" content="${esc(`Menú de ${nombre}${promos.length ? ', con sus promociones' : ''}.`)}">
${d.url ? `<link rel="canonical" href="${esc(d.url)}">` : ''}${d.robots ? `<meta name="robots" content="${esc(d.robots)}">` : ''}
${(d.ligasFuentes || []).length ? `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>${d.ligasFuentes.map((l) => `<link rel="stylesheet" href="${esc(l)}">`).join('')}` : ''}${d.carasFuentes ? `<style>${d.carasFuentes.replace(/<\/style/gi, '')}</style>` : ''}
<style>:root{--bg:${c.bg};--fg:${c.fg};--acento:${c.acento};--on-acento:${onAc};--linea:color-mix(in srgb,${c.fg} 14%,transparent);--suave:${c.card || `color-mix(in srgb,${c.acento} 7%,${c.bg})`};--ft:'${ft.replace(/'/g, '')}',Georgia,serif;--fc:'${fc.replace(/'/g, '')}',system-ui,sans-serif}
${CSS}</style></head><body data-menu-formal>
<header class="cab wrap">${d.logo ? `<img class="logo" src="${esc(d.logo)}" alt="${esc(nombre)}">` : ''}<p class="neg">${esc(nombre)}</p><span class="titulo">Menú</span></header>
${cats.length > 1 ? `<nav class="cats" aria-label="Categorías"><div class="wrap">${cats.map((s) => `<a href="#${s.id}">${esc(s.titulo)}</a>`).join('')}</div></nav>` : ''}
<main class="wrap">${bloquePromos}${secciones.map(bloqueSec).join('')}${vacio ? '<section class="sec"><p>Pronto verás aquí nuestro menú.</p></section>' : ''}</main>
<footer class="pie wrap"><p>${esc(nombre)}</p>${d.inicio ? `<a href="${esc(d.inicio)}">Ver nuestra página</a>` : ''}</footer>
${d.wa ? `<a class="pedir" href="${esc(d.wa)}" target="_blank" rel="noopener">Pedir por WhatsApp</a>` : ''}
</body></html>`;
}

/**
 * Lo que la página publicada dice de su look: colores y letras de su :root (las variables de la plantilla), para que el
 * menú se vea como el sitio aunque el dueño haya pedido cambios de color o letra. Solo lo que se reconoce.
 */
export function lookDelSitio(html) {
  const h = String(html || '');
  const out = { paleta: {}, fuentes: {} };
  const ultimo = (re) => { let m, v = null; const r = new RegExp(re, 'g'); while ((m = r.exec(h))) v = m[1]; return v; };
  const hex = (n) => { const v = ultimo(`--${n}:\\s*(#[0-9a-fA-F]{6})\\b`); return v || null; };
  for (const [k, n] of [['bg', 'bg'], ['fg', 'fg'], ['primary', 'p'], ['accent', 'acc'], ['card', 'card']]) { const v = hex(n); if (v) out.paleta[k] = v; }
  const ft = ultimo("--ft:\\s*'([^']+)'"), fc = ultimo("--fc:\\s*'([^']+)'");
  if (ft) out.fuentes.titulos = ft;
  if (fc) out.fuentes.cuerpo = fc;
  return out;
}
