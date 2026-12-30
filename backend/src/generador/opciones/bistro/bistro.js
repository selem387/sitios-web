// Opción AI "Bistró" (7-dic-2026). Única referencia: www.lepetitbleucafe.com (One Page Love, café/restaurante).
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes con el menú del cliente; si se pide
// para otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Pantalla partida: a la izquierda una columna de papel crema que avanza; a la derecha una foto grande del local,
//    fija y con esquinas redondeadas, que cambia sola, con el horario arriba y una tarjeta "Find us" abajo.
// 2. La columna está hecha de cajas con borde fino y esquinas redondeadas: cabecera con el nombre en cursiva, titular
//    serif centrado, botones rectangulares para pedir; una cinta que corre con las promociones; una tira de fotos.
// 3. Títulos gigantes en serif condensada que llenan el ancho de la columna ("MENU", "ABOUT", "CONTACT").
// 4. Menú en acordeón: una caja por categoría con letra de máquina de escribir y un "+".
// 5. Historia con foto y pie; tira de fotos; contacto con correo y teléfono grandes en mayúsculas.
// Color: un solo tono (turquesa en el modelo, aquí el de la marca) sobre crema.
// Letra: Instrument Serif (títulos), Courier Prime (categorías) y DM Sans (textos).
//
// Técnica: CSS nativo (position: sticky, unidades de contenedor para los títulos gigantes, details/summary para el
// acordeón). Un script corto cambia las fotos de la derecha; con "reducir movimiento" no cambian solas.
import { sinPlatillos, repartidor } from '../../kit/acomodo_fotos.js';
import { esc, noEsPlatillo } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { horasAgrupadas } from '../../kit/horas.js';

// Horario agrupado (16-dic-2026, Mare Que Burger: arriba de la foto salía "lunes: Cerrado" y la caja listaba los 7 días).
// Arriba de la foto va el primer horario abierto ("Martes a domingo: 14:00–22:00"); en las cajas, los días juntados.
export function horarioBistro(texto) {
  const crudas = String(texto || '').split(/;|\n/).map((x) => x.trim()).filter(Boolean);
  // Si ya viene agrupado ("Lunes a viernes: 8:00–18:00") se deja como está.
  const yaAgrupado = crudas.some((x) => /^[^:0-9]+\s(a|y)\s[^:0-9]+:/i.test(x));
  const filas = yaAgrupado ? crudas.map((x) => { const k = x.indexOf(':'); return k > 0 ? [x.slice(0, k).trim(), x.slice(k + 1).trim()] : [null, x]; }) : horasAgrupadas(crudas);
  const linea = ([d, v]) => (d ? `${d}: ${v}` : v);
  const abierta = filas.find(([, v]) => !/^cerrado/i.test(String(v).trim())) || filas[0];
  return { lineas: filas.map(linea), arriba: abierta ? linea(abierta) : '' };
}

export const PAR_AI = { titulos: 'Instrument Serif', cuerpo: 'DM Sans', ui: 'DM Sans', estilo: 'elegante' };
export const URL_FUENTES_AI = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Courier+Prime:wght@400;700&family=DM+Sans:wght@400;500;700&display=swap';
const MAX_ITEMS = 14;

/** Datos parejos venga de restaurantes (d.menu, d.fotosSl) o de la plantilla general (brief). */
export function datosBistro(d) {
  const brief = d.brief || {}, mat = d.mat || {}, c = brief.contacto || {};
  const t = d.t || d.textos || {};
  let grupos = (d.menu?.categorias || []).map((g) => ({ nombre: g.nombre, items: (g.items || []).slice(0, MAX_ITEMS) })).filter((g) => g.items.length);
  if (!grupos.length) {
    const m = new Map();
    for (const it of brief.oferta?.items || []) {
      const x = typeof it === 'string' ? { nombre: it } : it;
      if (!x?.nombre) continue;
      const g = String(x.grupo || '').trim() || 'Lo que ofrecemos';
      if (!m.has(g)) m.set(g, { nombre: g, items: [] });
      m.get(g).items.push({ nombre: x.nombre, precio: brief.oferta?.mostrar_precios === false ? '' : (x.precio_o_rango || x.precio || ''), descripcion: x.descripcion_corta || x.descripcion || '' });
    }
    grupos = [...m.values()];
  }
  const prods = (d.menu?.productos || []).filter((x) => x.img);
  const reales = sinPlatillos(d, d.fotosSl?.length ? d.fotosSl : [mat.hero, ...(mat.local || []), ...(mat.trabajos || []), ...(mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto')].filter(Boolean))
    .filter((x, i, a) => x?.url && a.findIndex((y) => y?.url === x.url) === i);
  let productosF = (prods.length || d.menu?.administrado ? prods.map((p) => ({ url: p.img, alt: p.nombre, nombre: p.nombre, recortado: p.recortado, recorte: p.recorte }))
    : (mat.fotos || []).filter((x) => x.tipo === 'foto_producto').map((x) => ({ url: x.url, alt: x.nombre || x.alt, nombre: x.nombre, recorte: x.recorte })))
    .filter((x, i, a) => x.url && a.findIndex((y) => y.url === x.url) === i && !reales.some((r) => r.url === x.url));
  // Lo que no es platillo (bolsas, local…) no va en la tira de platillos con su nombre: pasa a las fotos del negocio.
  for (const x of productosF.filter(noEsPlatillo)) if (!x.recortado && !x.recorte) reales.push({ url: x.url, alt: x.alt || x.nombre });
  productosF = productosF.filter((x) => !noEsPlatillo(x));
  const dir = d.direccion || [c.direccion?.calle || (typeof c.direccion === 'string' ? c.direccion : ''), c.direccion?.colonia, c.direccion?.ciudad].filter(Boolean).join(', ');
  const cinta = [brief.oferta?.promocion_actual || d.promo, ...grupos.map((g) => g.nombre)].filter(Boolean).slice(0, 6);
  return {
    letra: d.letra, nombre: d.nombre || brief.negocio?.nombre || '', logo: d.logoBarra || '',
    titular: t.titular || '', subtitulo: t.subtitulo || '', cta: t.cta || 'Pide por WhatsApp', visita: t.visita || 'Visítanos',
    historia: String(t.sobre || brief.confianza?.historia_corta || '').trim(), cinta, grupos, productosF, reales, acomodo: !!d.acomodo, portada: d.acomodo ? d.portada || null : null,
    docs: [...(d.menuDocs || d.menu?.docs || []), ...(d.menus || [])], testimonios: d.testimonios || [],
    horario: d.horarios || (typeof c.horarios === 'string' ? c.horarios : ''), direccion: dir,
    tel: d.tel || '', email: d.email || c.email || '', redes: d.redes || [],
  };
}

const img = (x, { cls = '', eager = false } = {}) => `<img${cls ? ` class="${cls}"` : ''} src="${esc(x.url)}" alt="${esc(x.alt || x.nombre || '')}" loading="${eager ? 'eager' : 'lazy'}"${x.ancho ? ` width="${x.ancho}" height="${x.alto}"` : ''}>`;
const gigante = (t) => `<h2 class="bi-gig" style="--n:${Math.max(4, String(t).length)}"><span>${esc(t)}</span></h2>`;

/** Página completa. */
export function paginaBistro(d) {
  const D = datosBistro(d);
  const p = d.pal || {};
  const wa = d.wa ? ` href="${esc(d.wa)}" target="_blank" rel="noopener"` : ' href="#contacto"';
  // A la derecha van hasta 4 fotos del local; las demás, a la historia y a la tira final.
  const parrafos = D.historia.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
  let fijas = D.reales.slice(0, 4), resto = D.reales.slice(4);
  let fotoHist = resto[0] || null, tiraFin = resto.slice(1, 7);
  if (D.acomodo) {
    // "Nosotros" y las fotos de la derecha, del lugar o su gente; la comida va en su tira, con nombre, y al final.
    const R = repartidor({ reales: D.reales, platillos: D.productosF.slice(8), portada: D.portada });
    D.productosF = D.productosF.filter((x) => x.url !== D.portada?.url).slice(0, 8);
    fotoHist = parrafos.length ? R.local({ estricto: true }) : null;
    fijas = D.portada ? [D.portada] : [];
    while (fijas.length < 4 && R.hayLocal()) fijas.push(R.local({ estricto: true }));
    tiraFin = R.sobran().filter((x) => !D.productosF.some((y) => y.url === x.url)).slice(0, 6);
    if (!fijas.length && tiraFin.length) fijas = [tiraFin.shift()];
  }
  const mapa = D.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${D.nombre} ${D.direccion}`)}` : '';
  const derecha = fijas.length ? `<aside class="bi-der" aria-label="Fotos de ${esc(D.nombre)}"><div class="bi-fotos">${fijas.map((x, k) => `<figure class="bi-f${k ? '' : ' on'}">${img(x, { eager: k === 0 })}</figure>`).join('')}${D.horario ? `<p class="bi-abierto">${esc(horarioBistro(D.horario).arriba)}</p>` : ''}${fijas.length > 1 ? `<p class="bi-puntos">${fijas.map((_, k) => `<span class="${k ? '' : 'on'}"></span>`).join('')}</p>` : ''}${D.direccion ? `<a class="bi-find" href="${esc(mapa)}" target="_blank" rel="noopener"><b>Encuéntranos <span aria-hidden="true">→</span></b><small>${esc(D.direccion)}</small></a>` : ''}</div></aside>` : '';
  const cab = `<header class="bi-caja bi-cab"><span class="bi-marca">${D.logo || esc(D.nombre)}</span><a class="bi-pedir"${wa}>Pedir</a></header>`;
  const intro = `<section class="bi-caja bi-intro" id="inicio"><h1>${esc(D.titular)}</h1>${D.subtitulo ? `<p class="bi-sub">${esc(D.subtitulo)}</p>` : ''}<p class="bi-etq">${esc(D.cta)}</p><a class="bi-btn"${wa}>Pedir por WhatsApp</a>${D.docs.length ? `<p class="bi-etq">Nuestro menú</p><a class="bi-btn bi-btn-o" href="${esc(D.docs[0])}" target="_blank" rel="noopener">Ver menú</a>` : ''}</section>`;
  const dobles = (D.horario || D.direccion) ? `<div class="bi-dos">${D.horario ? `<section class="bi-caja"><p class="bi-etq">Abierto</p><p class="bi-dato">${horarioBistro(D.horario).lineas.map(esc).join('<br>')}</p></section>` : ''}${D.direccion ? `<section class="bi-caja"><p class="bi-etq">Dónde</p><p class="bi-dato">${esc(D.direccion)}</p></section>` : ''}</div>` : '';
  const cinta = D.cinta.length > 1 ? `<div class="bi-cinta" aria-hidden="true"><div class="bi-cinta-in">${[0, 1].map(() => D.cinta.map((x) => `<span>${esc(x)}</span>`).join('')).join('')}</div></div>` : '';
  const tiraProd = D.productosF.length ? `<div class="bi-caja bi-tira">${D.productosF.slice(0, 8).map((x) => `<figure>${img(x)}${x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('')}</div>` : '';
  const menu = D.grupos.length ? `<section class="bi-sec" id="carta">${gigante('Menú')}${D.grupos.map((g, k) => `<details class="bi-caja bi-acord"${k === 0 ? ' open' : ''}><summary><span>${esc(g.nombre)}</span><i aria-hidden="true">+</i></summary><ul>${g.items.map((it) => liMenu(it, `<p><b>${esc(it.nombre)}</b>${it.descripcion ? `<small>${esc(it.descripcion)}</small>` : ''}</p>${it.precio ? `<em>${esc(it.precio)}</em>` : ''}`)).join('')}</ul></details>`).join('')}${D.docs.length > 1 ? `<p class="bi-docs">${D.docs.map((u, k) => `<a class="bi-btn bi-btn-o" href="${esc(u)}" target="_blank" rel="noopener">Menú ${k + 1}</a>`).join('')}</p>` : ''}</section>` : '';
  const nosotros = parrafos.length ? `<section class="bi-sec" id="historia">${gigante('Nosotros')}<div class="bi-caja bi-hist">${fotoHist ? `<figure>${img(fotoHist)}</figure>` : ''}${parrafos.slice(0, 4).map((x) => `<p>${esc(x)}</p>`).join('')}</div></section>` : '';
  const resenas = D.testimonios.length ? `<section class="bi-sec">${D.testimonios.slice(0, 3).map((x) => `<blockquote class="bi-caja"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || '')}</cite></blockquote>`).join('')}</section>` : '';
  const tiraFinal = tiraFin.length ? `<section class="bi-sec"><p class="bi-etq bi-etq-izq">${esc(D.nombre)} <i>en fotos</i></p><div class="bi-tira bi-tira-alta">${tiraFin.map((x) => `<figure>${img(x)}</figure>`).join('')}</div></section>` : '';
  const contacto = `<section class="bi-sec" id="contacto">${gigante('Contacto')}<div class="bi-caja bi-cont">${D.email ? `<a href="mailto:${esc(D.email)}">${esc(D.email)}</a>` : ''}${D.tel ? `<a${wa}>${esc(D.tel)}</a>` : ''}${D.horario ? `<p>${horarioBistro(D.horario).lineas.map(esc).join('<br>')}</p>` : ''}${D.redes.length ? `<p class="rs">${enlacesRedes(D.redes)}</p>` : ''}<a class="bi-btn"${wa}>${esc(D.cta)}</a></div></section>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_AI}" rel="stylesheet">
<style>
:root{--papel:${p.bg || '#FBF8F1'};--tono:${p.fg || '#14838F'};--on-tono:${p.onPrimary || '#FFFFFF'};--linea:${p.border || 'rgba(20,131,143,.35)'}}
${CSS_BISTRO}
</style></head>
<body class="l-bistro">
<div class="bi-todo"><main class="bi-izq">${cab}${intro}${dobles}${cinta}${tiraProd}${menu}${nosotros}${resenas}${tiraFinal}${contacto}<footer class="bi-pie"><span>© ${new Date().getFullYear()} ${esc(D.nombre)}</span><span>Propuesta ${esc(D.letra)}: Bistró</span><a href="#inicio">Subir ↑</a></footer></main>${derecha}</div>
<span class="etq">Propuesta ${esc(D.letra)}</span>
${JS_BISTRO}
</body></html>`;
}

export const JS_BISTRO = `<script>(()=>{const fs=[...document.querySelectorAll('.bi-f')],ps=[...document.querySelectorAll('.bi-puntos span')];if(fs.length<2||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let a=0;setInterval(()=>{fs[a].classList.remove('on');ps[a]&&ps[a].classList.remove('on');a=(a+1)%fs.length;fs[a].classList.add('on');ps[a]&&ps[a].classList.add('on');},5000);})();</script>`;

export const CSS_BISTRO = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--papel)}
body.l-bistro{background:var(--papel);color:var(--tono);font-family:'DM Sans',sans-serif;font-size:15px;line-height:1.55;-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible,summary:focus-visible{outline:3px solid var(--tono);outline-offset:3px}
.bi-todo{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:12px;padding:12px;align-items:start}
.bi-izq{display:grid;gap:12px;min-width:0;container-type:inline-size}
.bi-caja{border:1px solid var(--linea);border-radius:6px;background:var(--papel)}
.bi-cab{position:sticky;top:12px;z-index:20;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:12px 18px}
.bi-marca{grid-column:2;font:italic 400 clamp(26px,3vw,40px)/1 'Instrument Serif',serif;text-align:center}
.bi-marca img{height:40px;width:auto}
.bi-pedir{grid-column:3;justify-self:end;font:700 11px/1 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;text-decoration:none}
.bi-intro{text-align:center;padding:clamp(36px,6vw,70px) clamp(20px,3vw,40px);display:grid;justify-items:center;gap:10px}
.bi-intro h1{font:400 clamp(30px,3vw,44px)/1.1 'Instrument Serif',serif;max-width:18ch;margin-bottom:10px}
.bi-sub{max-width:40ch;margin-bottom:20px;opacity:.9}
.bi-etq{font:700 12px/1.3 'DM Sans',sans-serif;letter-spacing:.08em;text-transform:uppercase;margin-top:12px}
.bi-etq-izq{text-align:left;margin:0 0 10px}.bi-etq i{font:italic 400 18px 'Instrument Serif',serif;text-transform:none;letter-spacing:0}
.bi-btn{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 18px;border:2px solid var(--tono);border-radius:3px;background:var(--tono);color:var(--on-tono);font:700 11px/1 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;box-shadow:inset 0 0 0 2px var(--papel)}
.bi-btn-o{background:transparent;color:var(--tono);box-shadow:none}
.bi-dos{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.bi-dos .bi-caja{padding:22px;text-align:center}
.bi-dato{font:400 20px/1.3 'Instrument Serif',serif}
.bi-cinta{overflow:hidden;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea);padding:10px 0}
.bi-cinta-in{display:flex;gap:40px;width:max-content;animation:bi-corre 26s linear infinite}
.bi-cinta span{font:700 11px/1 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}
@keyframes bi-corre{to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.bi-cinta-in{animation:none}}
.bi-tira{display:flex;gap:10px;overflow-x:auto;padding:10px;scrollbar-width:thin;scrollbar-color:var(--linea) transparent}
.bi-tira figure{flex:0 0 clamp(120px,32%,180px);margin:0}
.bi-tira img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:4px}
.bi-tira figcaption{font-size:12px;margin-top:6px}
.bi-tira-alta figure{flex-basis:clamp(150px,40%,220px)}.bi-tira-alta img{aspect-ratio:3/4}
.bi-sec{display:grid;gap:12px}
/* 8-dic-2026: a 200px y con overflow oculto, "MENÚ" y "CONTACTO" salían desproporcionados y con la parte
   de arriba de las letras cortada. Ahora miden a lo más 2.4 veces el titular de la portada y no se recortan. */
.bi-gig{font:400 clamp(40px,min(18cqw,calc(120cqw / var(--n))),100px)/1 'Instrument Serif',serif;text-transform:uppercase;letter-spacing:-.02em;text-align:center;white-space:nowrap;overflow:visible;padding-top:.14em;margin:clamp(20px,4vw,50px) 0 0}
.bi-gig span{display:inline-block;transform:scaleY(1.18);transform-origin:bottom}
.bi-acord summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 18px;font:400 clamp(16px,1.6vw,20px)/1.2 'Courier Prime',monospace;text-transform:uppercase}
.bi-acord summary::-webkit-details-marker{display:none}
.bi-acord summary i{font-style:normal;font-size:24px;transition:transform .25s}
.bi-acord[open] summary i{transform:rotate(45deg)}
.bi-acord ul{list-style:none;padding:0 18px 16px;display:grid;gap:12px}
.bi-acord li{display:flex;justify-content:space-between;gap:16px;border-top:1px dashed var(--linea);padding-top:10px}
.bi-acord b{display:block;font-weight:700}.bi-acord small{display:block;font-size:13px;opacity:.85}
.bi-acord em{font:400 18px/1 'Instrument Serif',serif;font-style:normal;white-space:nowrap}
.bi-acord li>p{flex:1 1 auto;min-width:0;text-align:left}
.bi-docs{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.bi-hist{padding:clamp(20px,3vw,34px);text-align:center;display:grid;gap:14px;justify-items:center}
.bi-hist figure{margin:0 0 6px;width:100%}.bi-hist img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:4px}
.bi-hist p{max-width:52ch;font-size:16px}
blockquote.bi-caja{padding:22px;text-align:center}
blockquote.bi-caja p{font:italic 400 22px/1.3 'Instrument Serif',serif}
blockquote.bi-caja cite{display:block;margin-top:8px;font:700 11px/1 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase;font-style:normal}
.bi-cont{padding:clamp(26px,4vw,44px) 20px;text-align:center;display:grid;gap:10px;justify-items:center}
.bi-cont>a:not(.bi-btn){font:500 clamp(18px,2.2vw,26px)/1.2 'DM Sans',sans-serif;text-transform:uppercase;text-decoration:none;overflow-wrap:anywhere}
.bi-cont .rs{display:flex;gap:12px}.bi-cont .rs a{display:inline-grid;place-items:center;width:34px;height:34px}.bi-cont .rs svg{width:20px;height:20px;fill:currentColor}
.bi-pie{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;padding:16px 4px 60px;font:700 10px/1.4 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase}
.bi-pie a{text-decoration:none}
/* derecha: fotos fijas */
.bi-der{position:sticky;top:12px;height:calc(100svh - 24px)}
.bi-fotos{position:relative;height:100%;border-radius:8px;overflow:hidden;background:var(--tono)}
.bi-f{position:absolute;inset:0;margin:0;opacity:0;transition:opacity 1s}
.bi-f.on{opacity:1}
.bi-f img{width:100%;height:100%;object-fit:cover}
.bi-abierto{position:absolute;top:16px;left:0;right:0;text-align:center;color:#FFFFFF;font:500 12px/1 'DM Sans',sans-serif;text-shadow:0 1px 6px rgba(0,0,0,.5)}
.bi-puntos{position:absolute;left:18px;bottom:22px;display:flex;gap:6px}
.bi-puntos span{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.55)}.bi-puntos span.on{background:#FFFFFF}
.bi-find{position:absolute;right:16px;bottom:16px;width:min(240px,70%);background:var(--papel);border:1px solid var(--linea);border-radius:6px;padding:12px 14px;text-decoration:none;display:grid;gap:4px}
.bi-find b{display:flex;justify-content:space-between;font:700 11px/1 'DM Sans',sans-serif;letter-spacing:.12em;text-transform:uppercase}
.bi-find small{font-size:12px;line-height:1.35;opacity:.85}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--tono);color:var(--on-tono);font:600 11px/1 'DM Sans',sans-serif;padding:8px 12px;border-radius:999px}
@media (max-width:860px){
  .bi-todo{grid-template-columns:1fr}
  .bi-der{position:relative;top:0;height:72svh;order:-1}
  .bi-cab{position:sticky;top:8px}
  .bi-dos{grid-template-columns:1fr}
}
`;
