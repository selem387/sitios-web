// Opción AZ "Trayecto" (8-dic-2026). Única referencia: nynomadsmoving.com (empresa familiar de mudanzas, Nueva York).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Azul marino (#08294D) en barra, portada, banda de llamado y pie; fondo gris casi blanco (#F9FAFB); tarjetas blancas
//    redondeadas (12 px) con borde tenue; amarillo (#F0B930) en trazos hechos a mano, estrellas y el botón flotante.
// 2. Barra marina: logo, menú en letra blanca y botón claro "Get a quote →" (azul grisáceo #DCE4ED, letra marina).
// 3. Portada marina: titular blanco de 58 px con la segunda línea rodeada por un óvalo amarillo dibujado a mano, texto,
//    tarjeta blanca con "5.0 ★★★★★" y botón marino; a la derecha una foto grande redondeada.
// 4. "¿Por qué...?": titular, texto, botón y foto; a la derecha cuatro tarjetas con ícono de línea y titular; un trazo
//    amarillo en espiral cruza entre las columnas.
// 5. Rejilla de servicios: la primera celda es el titular; tarjetas con titular, texto y "Learn more →".
// 6. Banda marina con foto, titular, texto y la tarjeta de calificación con botón.
// 7. "Our services": titular centrado subrayado a mano; fotos redondeadas con una etiqueta blanca encima del borde.
// 8. Reseñas en tarjetas blancas con nombre, "5.0" y estrellas; preguntas en dos columnas con ⊕; cierre centrado con
//    la última palabra subrayada a mano y dos botones; pie marino en columnas.
// Letra: Plus Jakarta Sans (la del modelo) y Open Sans (la del modelo).
//
// Técnica: CSS nativo; un script corto cierra el menú del celular. Sin JS todo funciona (el menú es un <details>).
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_AZ = { titulos: 'Plus Jakarta Sans', cuerpo: 'Open Sans', ui: 'Plus Jakarta Sans', estilo: 'moderno' };
export const URL_FUENTES_AZ = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700&family=Open+Sans:wght@400;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Titular en dos: la segunda parte va rodeada por el óvalo amarillo (por el primer punto o coma; si no, las últimas palabras). */
export function partir(texto) {
  const s = String(texto || '').trim();
  const p = s.match(/^(.+?[.:;,])\s+(.+)$/);
  if (p && p[2].split(/\s+/).length <= 5) return [p[1], p[2]];
  const ps = s.split(/\s+/);
  if (ps.length < 3) return ['', s];
  let k = Math.max(1, ps.length - Math.min(3, Math.ceil(ps.length / 2)));
  while (k > 1 && /^(a|al|con|de|del|el|en|la|las|los|para|por|sin|tu|tus|su|sus|un|una|y|e|o|que)$/i.test(ps[k - 1])) k--;
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

const FLECHA = '<svg class="tr-fl" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M3 8h10M9 4l4 4-4 4"/></svg>';
const ESTRELLAS = '<span class="tr-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';
// Trazos hechos a mano: óvalo alrededor de una frase, subrayado y espiral.
const OVALO = '<svg class="tr-ovalo" viewBox="0 0 300 80" preserveAspectRatio="none" aria-hidden="true"><path d="M262 12C200-2 52 4 16 30c-30 22 18 42 110 44 92 2 172-10 168-36-3-20-60-28-120-28" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>';
const RAYA = '<svg class="tr-raya" viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true"><path d="M4 11C50 3 120 2 196 8M30 14c40-4 90-5 140-2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const ESPIRAL = '<svg class="tr-espiral" viewBox="0 0 220 200" aria-hidden="true"><path d="M4 30c60-10 130 0 150 40 18 36-10 70-40 60-28-10-18-50 16-58 40-10 76 20 82 60 4 30-10 54-28 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const ICONOS = [
  '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M5 18h5l6 4h7a2 2 0 0 0 0-4h-5M5 14h4l4-3h4l6 5M3 13v10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M10 5h12v7a6 6 0 0 1-12 0zM10 8H6a4 4 0 0 0 4 6M22 8h4a4 4 0 0 1-4 6M16 18v5M11 27h10M13 23h6v4h-6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M16 3l3 3 4-1 1 4 4 2-2 4 2 4-4 2-1 4-4-1-3 3-3-3-4 1-1-4-4-2 2-4-2-4 4-2 1-4 4 1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M11.5 16l3 3 6-6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M10 14v14H5V14zM10 26c4 1 8 2 12 2 3 0 4-1 5-3l2-8c.4-2-1-3-3-3h-7l1-5c.3-2-1-4-3-4l-6 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
];

/** Tarjeta blanca con "5.0 ★★★★★" y el botón marino (la del modelo, sin decir de dónde son las reseñas). */
const calificacion = (wa, cta, nota) => `<div class="tr-calif"><div><p><b>5.0</b>${ESTRELLAS}</p><small>${esc(nota)}</small></div><a class="tr-boton marino"${wa}>${esc(cta)} ${FLECHA}</a></div>`;

/** Portada marina: titular con el óvalo amarillo, texto, tarjeta de calificación y foto grande redondeada. */
export function portadaTrayecto({ titular, subtitulo, extra, foto, img, enPortada, wa, cta, nota, conResenas }) {
  if (foto?.url) enPortada.add(foto.url);
  const [a, b] = partir(titular);
  return `<section class="tr-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="tr-in"><div class="tr-hero-txt"><h1>${a ? `${esc(a)} ` : ''}<span class="tr-marcado">${esc(b)}${OVALO}</span></h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}${extra ? `<p>${extra}</p>` : ''}${conResenas ? calificacion(wa, cta, nota) : `<a class="tr-boton claro"${wa}>${esc(cta)} ${FLECHA}</a>`}</div>${foto?.url ? `<figure class="tr-hero-foto">${img(foto, { eager: true })}</figure>` : ''}</div></section>`;
}

/** "¿Por qué...?": titular, texto, botón y foto; a la derecha tarjetas con ícono (las cifras del negocio). */
export function sobreTrayecto({ titulo, texto, firma, foto, cifras, img, wa, cta }) {
  if (!texto && !foto) return '';
  const tjs = cifras.slice(0, 4).map((x, k) => `<article class="tr-tj">${ICONOS[k % ICONOS.length]}<h3>${esc(x)}</h3></article>`).join('');
  return `<section class="tr-sobre${tjs ? '' : ' sin-cifras'}" id="sobre"><div class="tr-in"><div class="tr-sobre-izq"><h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'tr-p')}${firma ? `<p class="tr-firma">${esc(firma)}</p>` : ''}<p><a class="tr-boton marino chico"${wa}>${esc(cta)} ${FLECHA}</a></p>${foto ? `<figure class="tr-sobre-foto">${img(foto)}</figure>` : ''}</div>${tjs ? `${ESPIRAL}<div class="tr-tjs n${Math.min(cifras.length, 4)}">${tjs}</div>` : ''}</div></section>`;
}

/** Rejilla de servicios: la primera celda es el titular; tarjetas con texto y "Cotizar →". */
export function serviciosTrayecto({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const tjs = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<article class="tr-tj"><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="tr-precio">${esc(precio)}</p>` : ''}<a class="tr-mas"${waFoto({ nombre: g.nombre })}>Cotizar ${FLECHA}</a></article>`;
  }).join('');
  return `<section class="tr-sv" id="servicios"><div class="tr-in"><div class="tr-sv-rej"><div class="tr-sv-cab"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}</div>${tjs}</div></div></section>`;
}

/** Banda marina de llamado: foto, titular, texto y la tarjeta de calificación. */
export function llamadoTrayecto({ titulo, texto, foto, img, wa, cta, nota, conResenas }) {
  return `<section class="tr-llamado${foto ? '' : ' sin-foto'}"><div class="tr-in"><div class="tr-ll-caja">${foto ? `<figure class="tr-ll-foto">${img(foto)}</figure>` : ''}<div class="tr-ll-txt"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${conResenas ? calificacion(wa, cta, nota) : `<a class="tr-boton claro"${wa}>${esc(cta)} ${FLECHA}</a>`}</div></div></div></section>`;
}

/** Trabajos: titular centrado subrayado a mano; fotos redondeadas con etiqueta blanca encima del borde (si tienen nombre). */
export function trabajoTrayecto({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="tr-ft${nom ? ' con-nombre' : ''}">${img(x)}${nom ? `<figcaption><b>${esc(nom)}</b><a${waFoto(x)}>Pregunta por esto ${FLECHA}</a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="tr-trabajo" id="trabajo"><div class="tr-in"><h2 class="tr-centro"><span class="tr-subr">${esc(titulo)}${RAYA}</span></h2><div class="tr-fts">${figs}</div></div></section>`;
}

/** Reseñas en tarjetas blancas con nombre, "5.0" y estrellas. */
export function resenasTrayecto({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="tr-tj"><cite>${esc(x.nombre || 'Cliente')}</cite><p class="tr-res-cal"><b>5.0</b>${ESTRELLAS}</p><p>${esc(x.texto)}</p></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="tr-tj cap">${img(x)}</figure>`).join('');
  return `<section class="tr-res" id="resenas"><div class="tr-in"><h2 class="tr-centro"><span class="tr-subr">${esc(titulo)}${RAYA}</span></h2><div class="tr-res-rej">${tjs}${caps}</div></div></section>`;
}

/** Pasos en tarjetas con número amarillo grande. */
export function procesoTrayecto({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li class="tr-tj"><i>${k + 1}</i><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="tr-proceso" id="proceso"><div class="tr-in"><h2 class="tr-centro"><span class="tr-subr">${esc(titulo)}${RAYA}</span></h2><ol class="tr-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Cierre centrado: titular con la última parte subrayada a mano, texto, dos botones y los datos. */
export function contactoTrayecto({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const [a, b] = partir(titulo);
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const dato = (ico, v) => (v ? `<li>${ico}<span>${v}</span></li>` : '');
  const I_PIN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
  const I_RELOJ = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const I_MAIL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 6h18v12H3zM3 7l9 6 9-6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const datos = [dato(I_PIN, dir ? `${esc(dir)} · <a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a>` : zona ? esc(zona) : ''), dato(I_RELOJ, horario ? esc(horario) : ''), dato(I_MAIL, email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '')].join('');
  return `<section class="tr-contacto" id="contacto"><div class="tr-in"><h2>${a ? `${esc(a)} ` : ''}<span class="tr-subr">${esc(b)}${RAYA}</span></h2>${texto ? `<p class="tr-ct-txt">${esc(texto)}</p>` : ''}<p class="tr-ct-bot"><a class="tr-boton marino"${wa}>${esc(cta)} ${FLECHA}</a>${tel ? `<a class="tr-boton claro"${wa}>${esc(telefono(tel))}</a>` : ''}</p>${datos ? `<ul class="tr-ct-datos">${datos}</ul>` : ''}</div></section>`;
}

/** Logo: el del cliente, o el nombre en negritas con el giro chico encima. */
export function marcaTrayecto({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="tr-marca con-logo">${logoHTML}</span>`;
  return `<span class="tr-marca">${giro ? `<small>${esc(giro)}</small>` : ''}<b>${esc(nombre)}</b></span>`;
}

/** Barra marina: logo, menú y botón claro; en celular un <details> de tres rayas. */
export function barraTrayecto({ marca, navs, wa, cta }) {
  const items = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']];
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra tr-barra"><div class="in"><a class="tr-logo" href="#inicio">${marca}</a><nav class="tr-nav">${links}</nav><a class="tr-boton claro chico tr-b-cta"${wa}>${esc(cta)} ${FLECHA}</a><details class="tr-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="tr-panel">${links}<a class="tr-boton claro"${wa}>${esc(cta)} ${FLECHA}</a></nav></details></div></header>`;
}

/** Pie marino: logo y datos con íconos; columnas de servicios, ligas y redes; línea legal. */
export function pieTrayecto({ dentro, marca, navs, servicios, tel, wa, email, dir, redes }) {
  const col = (t, v) => (v ? `<div><p class="tr-pie-t">${esc(t)}</p>${v}</div>` : '');
  const datos = [dir ? `<span>${esc(dir)}</span>` : '', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const sv = servicios.slice(0, 7).map((s) => `<a href="#servicios">${esc(s)}</a>`).join('');
  const ligas = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = [`<a${wa}>WhatsApp</a>`, ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  return `<footer class="tr-pie"><div class="tr-in"><div class="tr-pie-arr"><div class="tr-pie-marca">${marca}<div class="tr-pie-datos">${datos}</div></div>${col('Servicios', sv)}${col('Enlaces', ligas)}${col('Síguenos', rs)}</div><p class="tr-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_TRAYECTO = `<script>(()=>{const m=document.querySelector('.tr-menu');if(!m)return;m.querySelectorAll('.tr-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarTrayecto(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraTrayecto(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieTrayecto({ ...o, dentro }));
}

export const CSS_TRAYECTO = `
html:has(body.l-trayecto){background:var(--tr-marino,#08294D)}
body.l-trayecto{--tr-marino:var(--banda);--tr-amarillo:#F0B930;--tr-claro:#DCE4ED;--tr-fondo:#F9FAFB;--tr-tinta:#151C24;--tr-gris:#5A6472;--tr-borde:#E3E8EE;background:var(--tr-fondo);color:var(--tr-tinta);font-family:var(--fc);font-size:15px}
body.l-trayecto h1,body.l-trayecto h2,body.l-trayecto h3{font-family:var(--ft);font-weight:700;letter-spacing:-.02em;line-height:1.15;color:var(--tr-tinta);text-transform:none}
body.l-trayecto h2{font-size:clamp(30px,2.8vw,40px);margin:0 0 18px}
body.l-trayecto img{border-radius:0}
.tr-in{max-width:1280px;margin:0 auto;padding:0 clamp(16px,3.5vw,50px)}
.tr-fl{flex:0 0 auto;transition:transform .2s}
a:hover>.tr-fl{transform:translateX(3px)}
.tr-est{color:var(--tr-amarillo);letter-spacing:2px;font-size:15px}
.tr-boton{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 24px;border-radius:12px;font:600 16px/1 var(--ft);text-decoration:none!important;white-space:nowrap;transition:filter .2s,transform .2s}
.tr-boton:hover{filter:brightness(1.12)}
.tr-boton.marino{background:var(--tr-marino);color:#FFFFFF!important}
.tr-boton.claro{background:var(--tr-claro);color:var(--tr-marino)!important}
.tr-boton.chico{min-height:40px;padding:0 16px;font-size:15px}
.tr-centro{text-align:center}
.tr-subr{position:relative;display:inline-block;white-space:nowrap}
.tr-raya{position:absolute;left:-4%;right:-4%;bottom:-.32em;width:108%;height:.34em;color:var(--tr-amarillo);pointer-events:none}
.tr-tj{background:#FFFFFF;border:1px solid var(--tr-borde);border-radius:12px;box-shadow:0 1px 2px rgba(16,24,40,.04);padding:24px}
/* barra */
body.l-trayecto .tr-barra{position:sticky;top:0;z-index:50;background:var(--tr-marino);border:0;box-shadow:none;backdrop-filter:none}
body.l-trayecto .tr-barra .in{display:flex;align-items:center;gap:clamp(16px,3vw,40px);height:72px;max-width:1280px;padding:0 clamp(16px,3.5vw,50px)}
.tr-logo{text-decoration:none;color:#FFFFFF;min-width:0}
.tr-marca{display:flex;flex-direction:column;line-height:1;color:#FFFFFF}
.tr-marca small{font:600 8px/1.2 var(--ft);letter-spacing:.12em;text-transform:uppercase;opacity:.85;margin-bottom:3px}
.tr-marca b{font:700 19px/1 var(--ft);letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr-marca .logo{height:42px;width:auto;align-self:flex-start}
body.l-trayecto .tr-nav{display:flex;gap:clamp(16px,2.4vw,34px);margin:0 auto 0 clamp(0px,8vw,120px)}
.tr-nav a{font:500 14px/1 var(--ft);color:#FFFFFF;text-decoration:none;white-space:nowrap}
.tr-nav a:hover{color:var(--tr-amarillo)}
.tr-b-cta{margin-left:auto}
body.l-trayecto .tr-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.tr-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:6px;width:40px;height:40px;padding:0 7px;cursor:pointer;position:relative;z-index:2}
.tr-menu summary::-webkit-details-marker{display:none}
.tr-menu summary span{display:block;height:2px;border-radius:2px;background:#FFFFFF;transition:transform .25s,opacity .25s}
.tr-menu[open] summary span:nth-child(1){transform:translateY(8px) rotate(45deg)}
.tr-menu[open] summary span:nth-child(2){opacity:0}
.tr-menu[open] summary span:nth-child(3){transform:translateY(-8px) rotate(-45deg)}
body.l-trayecto .tr-barra .tr-panel{position:fixed;left:0;right:0;top:0;padding:90px 20px 30px;background:var(--tr-marino);display:flex;flex-direction:column;gap:2px;z-index:1;box-shadow:0 20px 40px rgba(0,0,0,.25)}
.tr-panel a:not(.tr-boton){font:600 22px/1.2 var(--ft);color:#FFFFFF;text-decoration:none;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.15)}
.tr-panel .tr-boton{margin-top:20px;align-self:flex-start}
/* portada marina */
.tr-hero{background:var(--tr-marino);color:#FFFFFF;padding:clamp(30px,3vw,40px) 0 0;overflow:hidden}
.tr-hero .tr-in{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:center}
.tr-hero.sin-foto .tr-in{grid-template-columns:minmax(0,1fr);max-width:900px;padding-bottom:80px}
body.l-trayecto .tr-hero h1{font-size:clamp(40px,4vw,58px);line-height:1.12;color:#FFFFFF;margin:0 0 26px}
.tr-marcado{position:relative;display:inline-block;padding:0 .12em}
.tr-ovalo{position:absolute;left:-6%;top:-14%;width:112%;height:128%;color:var(--tr-amarillo);pointer-events:none}
.tr-hero-txt p{font:400 15px/1.6 var(--fc);color:rgba(255,255,255,.88);max-width:34em;margin:0 0 14px}
.tr-hero-txt p a{color:#FFFFFF}
.tr-calif{display:inline-flex;align-items:center;gap:clamp(16px,3vw,32px);background:#FFFFFF;border-radius:12px;padding:14px 16px 14px 18px;margin-top:20px;box-shadow:0 10px 30px rgba(0,0,0,.18);max-width:100%}
.tr-calif p{display:flex;align-items:center;gap:8px;margin:0;color:var(--tr-tinta)!important}
.tr-calif p b{font:700 16px/1 var(--ft)}
.tr-calif small{display:block;margin-top:5px;font:400 11px/1.2 var(--fc);color:var(--tr-gris)}
.tr-hero-foto{margin:0;align-self:end}
.tr-hero-foto img{display:block;width:100%;aspect-ratio:620/650;object-fit:cover;border-radius:16px 16px 0 0}
/* por qué elegirnos */
.tr-sobre{padding:clamp(70px,8vw,110px) 0}
.tr-sobre .tr-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,70px);align-items:start;position:relative}
.tr-sobre.sin-cifras .tr-in{grid-template-columns:minmax(0,1fr);max-width:860px}
.tr-p{font:400 15px/1.65 var(--fc);color:var(--tr-gris);margin:0 0 14px;max-width:34em}
.tr-firma{font:600 14px/1.4 var(--ft);margin:0 0 18px}
.tr-sobre-foto{margin:30px 0 0}
.tr-sobre-foto img{width:100%;aspect-ratio:600/400;object-fit:cover;border-radius:12px}
.tr-tjs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;position:relative;z-index:1}
.tr-tjs.n1{grid-template-columns:minmax(0,1fr)}
.tr-tjs .tr-tj{min-height:clamp(200px,20vw,280px);display:flex;flex-direction:column;gap:18px;color:var(--tr-marino)}
.tr-tjs.n3 .tr-tj:last-child{grid-column:span 2;min-height:0}
body.l-trayecto .tr-tjs h3{font-size:clamp(21px,1.9vw,27px);line-height:1.2;margin:0;color:var(--tr-tinta)}
.tr-espiral{position:absolute;left:38%;top:-30px;width:220px;height:200px;color:var(--tr-amarillo);pointer-events:none;z-index:0}
/* servicios en rejilla */
.tr-sv{padding:0 0 clamp(70px,8vw,110px)}
.tr-sv-rej{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.tr-sv-cab{display:flex;flex-direction:column;justify-content:center;padding:10px}
.tr-sv-cab p{font:400 14px/1.6 var(--fc);color:var(--tr-gris);margin:0}
.tr-sv .tr-tj{display:flex;flex-direction:column;gap:12px;padding:20px}
body.l-trayecto .tr-sv h3{font-size:18px;margin:0}
.tr-sv .tr-tj p{font:400 13px/1.6 var(--fc);color:var(--tr-gris);margin:0}
.tr-sv .tr-precio{font-weight:600!important;color:var(--tr-marino)!important}
.tr-mas{display:inline-flex;align-items:center;gap:6px;margin-top:auto;font:500 13px/1 var(--ft);color:var(--tr-marino)!important;text-decoration:none!important}
/* banda de llamado */
.tr-llamado{padding:0 0 clamp(70px,8vw,110px)}
.tr-ll-caja{display:grid;grid-template-columns:minmax(0,.55fr) minmax(0,1fr);align-items:center;gap:clamp(24px,4vw,60px);background:var(--tr-marino);border-radius:0;color:#FFFFFF;padding:0 clamp(24px,4vw,60px) 0 0;min-height:240px}
.tr-llamado.sin-foto .tr-ll-caja{grid-template-columns:minmax(0,1fr);padding:50px clamp(24px,4vw,60px)}
.tr-ll-foto{margin:-40px 0 0;align-self:stretch}
.tr-ll-foto img{width:100%;height:calc(100% + 40px);min-height:280px;object-fit:cover;border-radius:0 0 0 0}
.tr-ll-txt{padding:40px 0}
body.l-trayecto .tr-ll-txt h2{color:#FFFFFF;font-size:clamp(28px,2.4vw,36px);margin-bottom:12px}
.tr-ll-txt p{font:400 14px/1.6 var(--fc);color:rgba(255,255,255,.85);margin:0;max-width:40em}
/* trabajos: fotos con etiqueta blanca */
.tr-trabajo{padding:0 0 clamp(70px,8vw,110px)}
.tr-trabajo h2,.tr-res h2,.tr-proceso h2{margin-bottom:clamp(40px,4vw,56px)}
.tr-fts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 20px}
.tr-ft{position:relative;margin:0 0 0;display:flex;flex-direction:column;align-items:center}
.tr-ft img{width:100%;aspect-ratio:360/260;object-fit:cover;border-radius:12px}
.tr-ft.con-nombre{margin-bottom:34px}
.tr-ft figcaption{position:relative;margin:-56px 18px 0;width:calc(100% - 36px);background:#FFFFFF;border-radius:10px;border-bottom:3px solid var(--tr-amarillo);box-shadow:0 8px 24px rgba(16,24,40,.08);padding:16px 14px 14px;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center}
.tr-ft figcaption b{font:700 clamp(17px,1.5vw,20px)/1.2 var(--ft);color:var(--tr-tinta)}
.tr-ft figcaption a{display:inline-flex;align-items:center;gap:6px;font:500 12px/1 var(--ft);color:var(--tr-marino);text-decoration:none}
/* reseñas */
.tr-res{padding:clamp(60px,7vw,100px) 0}
.tr-res-rej{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:16px;align-items:start}
.tr-res blockquote{margin:0;padding:18px}
.tr-res cite{display:block;font:600 13px/1.3 var(--ft);font-style:normal;color:var(--tr-tinta);margin-bottom:10px}
.tr-res-cal{display:flex;align-items:center;gap:8px;margin:0 0 10px!important}
.tr-res-cal b{font:600 12px/1 var(--ft)}
.tr-res blockquote p{font:400 13px/1.6 var(--fc);color:var(--tr-gris);margin:0}
.tr-res .cap img{width:100%;height:auto;border-radius:8px}
/* proceso */
.tr-proceso{padding:0 0 clamp(70px,8vw,110px)}
.tr-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.tr-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.tr-pasos i{display:block;font:700 44px/1 var(--ft);font-style:normal;color:var(--tr-amarillo);margin-bottom:16px}
body.l-trayecto .tr-pasos h3{font-size:19px;margin:0 0 8px}
.tr-pasos p{font:400 14px/1.6 var(--fc);color:var(--tr-gris);margin:0}
/* preguntas */
body.l-trayecto #faq{padding:clamp(60px,7vw,100px) 0}
body.l-trayecto #faq .wrap{max-width:1280px;padding:0 clamp(16px,3.5vw,50px)}
body.l-trayecto .faq-l{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:0 clamp(30px,6vw,90px);align-items:start}
body.l-trayecto .faq-l h2{grid-row:span 40;font-size:clamp(30px,2.8vw,40px)}
body.l-trayecto #faq details{grid-column:2;border:0;border-bottom:1px solid var(--tr-borde);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-trayecto #faq summary{font:700 16px/1.35 var(--ft);color:var(--tr-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 0}
body.l-trayecto #faq summary::-webkit-details-marker{display:none}
body.l-trayecto #faq summary::after{content:"+";flex:0 0 22px;height:22px;border:1.5px solid currentColor;border-radius:50%;display:grid;place-items:center;font:500 16px/1 var(--ft)}
body.l-trayecto #faq details[open] summary::after{content:"\\2212"}
body.l-trayecto #faq details p{font:400 14px/1.65 var(--fc);color:var(--tr-gris);margin:0 0 18px;max-width:60ch}
/* cierre centrado */
.tr-contacto{padding:clamp(70px,8vw,110px) 0;text-align:center}
body.l-trayecto .tr-contacto h2{max-width:16em;margin:0 auto 22px;line-height:1.25}
.tr-ct-txt{font:400 14px/1.6 var(--fc);color:var(--tr-gris);max-width:40em;margin:0 auto 26px}
.tr-ct-bot{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:0}
.tr-ct-datos{list-style:none;display:flex;flex-wrap:wrap;justify-content:center;gap:12px 34px;margin:40px 0 0;padding:0}
.tr-ct-datos li{display:flex;align-items:flex-start;gap:8px;font:400 14px/1.5 var(--fc);color:var(--tr-gris);text-align:left}
.tr-ct-datos svg{color:var(--tr-marino);flex:0 0 auto;margin-top:1px}
.tr-ct-datos a{color:var(--tr-marino)}
/* pie */
body.l-trayecto .tr-pie{margin:0;border:0;background:var(--tr-marino);color:#FFFFFF;padding:clamp(50px,5vw,70px) 0 26px;text-align:left}
.tr-pie-arr{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(3,minmax(0,.8fr));gap:30px}
.tr-pie-marca .tr-marca b{font-size:26px}
.tr-pie-datos{display:flex;flex-direction:column;gap:6px;margin-top:22px}
.tr-pie-arr>div{display:flex;flex-direction:column;gap:6px}
.tr-pie-t{font:700 15px/1.3 var(--ft);margin:0 0 8px;color:#FFFFFF}
body.l-trayecto .tr-pie-arr a,body.l-trayecto .tr-pie-datos span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:400 13px/1.5 var(--fc);color:rgba(255,255,255,.85);text-decoration:none}
body.l-trayecto .tr-pie-arr a:hover{color:var(--tr-amarillo)}
.tr-pie-legal{margin:clamp(40px,5vw,60px) 0 0;padding-top:18px;border-top:1px solid rgba(255,255,255,.15);font:400 12px/1.5 var(--fc);color:rgba(255,255,255,.7);text-align:center}
body.l-trayecto .wa{background:var(--tr-amarillo);color:var(--tr-marino)}
body.l-trayecto .wa svg{fill:var(--tr-marino)}
@media (prefers-reduced-motion:reduce){.tr-fl,.tr-boton,.tr-menu summary span{transition:none}a:hover>.tr-fl{transform:none}}
@media (max-width:1080px){
  body.l-trayecto .tr-nav{display:none}
  body.l-trayecto .tr-menu{display:block}
  .tr-sv-rej{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tr-sv-cab{grid-column:span 2}
  .tr-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:820px){
  .tr-b-cta{display:none}
  .tr-menu{margin-left:auto}
  .tr-hero .tr-in,.tr-sobre .tr-in{grid-template-columns:minmax(0,1fr)}
  .tr-hero-foto img{aspect-ratio:4/3.4}
  .tr-espiral{display:none}
  .tr-ll-caja{grid-template-columns:minmax(0,1fr);padding:0}
  .tr-ll-foto{margin:0}
  .tr-ll-foto img{height:auto;min-height:0;aspect-ratio:16/9}
  .tr-ll-txt{padding:30px 20px 34px}
  .tr-fts{grid-template-columns:minmax(0,1fr)}
  .tr-pasos,.tr-pasos.n4{grid-template-columns:minmax(0,1fr)}
  body.l-trayecto .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-trayecto .faq-l h2{grid-row:auto}
  body.l-trayecto #faq details{grid-column:1}
  .tr-pie-arr{grid-template-columns:minmax(0,1fr)}
  .tr-calif{flex-wrap:wrap}
}
@media (max-width:560px){
  .tr-sv-rej{grid-template-columns:minmax(0,1fr)}
  .tr-sv-cab{grid-column:auto}
  .tr-tjs{grid-template-columns:minmax(0,1fr)}
  .tr-tjs.n3 .tr-tj:last-child{grid-column:auto}
  .tr-tjs .tr-tj{min-height:0}
  .tr-subr{white-space:normal}
  .tr-boton{white-space:normal;text-align:center;padding:12px 20px}
}
`;
