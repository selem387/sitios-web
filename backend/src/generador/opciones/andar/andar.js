// Opción BI "Andar" (8-dic-2026). Única referencia: walkertonphysio.ca (fisioterapia y lesiones deportivas, Ontario).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Crema (#F4F2EE), texto gris carbón (#414042), un verde salvia (#818777) en botones en píldora y en la sección de
//    osteopatía, salvia oscuro (#5F665C) en la barra y el pie, líneas beige (#E8DCCB) y una banda durazno (#E9DED3).
// 2. Barra salvia oscuro: logotipo Italiana en dos renglones encimados, ligas al centro y botón salvia claro en píldora.
// 3. Portada: "Stay active for years with" en Lato y "Physiotherapy" en Italiana enorme; texto grande y botón ancho en
//    píldora; a la derecha la foto que se funde con el crema y una cápsula de doble línea encima.
// 4. Cuatro cápsulas altas con doble borde beige: título Italiana, texto centrado e ícono salvia abajo.
// 5. "A treatment solution for / Everyone" y "Get Started" en dos columnas escalonadas, con una línea beige vertical,
//    fotos, listas con viñetas y botones anchos.
// 6. Banda oscura con foto y "Registered Massage Therapy" centrado con dos botones.
// 7. "Your care is in / Good Hands": banda durazno con una opinión centrada y flechas a los lados.
// 8. Sección salvia "Osteopathic Care" con texto, desplegables con flecha y botón blanco; dos fotos redondeadas encimadas.
// 9. "A Team of / Experts" con fila de fotos; pie salvia oscuro con monograma en cápsula y columnas.
// Letra: Italiana y Lato (las del modelo, en Google Fonts).
//
// Técnica: CSS nativo; un script corto mueve las opiniones con las flechas (sin script se ven todas en fila deslizable)
// y cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BI = { titulos: 'Italiana', cuerpo: 'Lato', ui: 'Lato', estilo: 'elegante' };
export const URL_FUENTES_BI = 'https://fonts.googleapis.com/css2?family=Italiana&family=Lato:wght@400;700&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999-218-7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

const ENLACE = /^(y|e|o|u|de|del|la|el|los|las|en|con|por|para|a|al|tu|su|que|un|una|sin|se|años?)$/i;

/** Titular en dos tamaños, como "Stay active for years with / Physiotherapy": si trae punto, la primera oración va chica
 *  y el resto grande; si no, las últimas palabras (hasta 18 letras) van grandes. La parte chica nunca termina en una
 *  palabra de enlace: esa palabra pasa a la grande. */
export function dosTamanos(texto) {
  const t = String(texto || '').trim();
  const m = t.match(/^(.+?[.:!?])\s+(.+)$/);
  if (m) return { chico: m[1], grande: m[2] };
  const ps = t.split(/\s+/);
  if (ps.length < 3) return { chico: '', grande: t };
  let k = ps.length - 1;
  while (k > 1 && ps.slice(k - 1).join(' ').length <= 18) k--;
  while (k > 1 && ENLACE.test(ps[k - 1])) k--;
  return { chico: ps.slice(0, k).join(' '), grande: ps.slice(k).join(' ') };
}

/** Título en dos tamaños como HTML: renglón chico en Lato y el resto en Italiana grande. */
const titulo2 = (t, tag = 'h2', cls = '') => {
  const { chico, grande } = dosTamanos(t);
  return `<${tag} class="an-t2${cls ? ` ${cls}` : ''}">${chico ? `<small>${esc(chico)}</small>` : ''}<span>${esc(grande)}</span></${tag}>`;
};

const ICONOS = [
  '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><circle cx="14" cy="10" r="4.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="34" cy="10" r="4.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="24" cy="15" r="4.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M7 44V24a6 6 0 0 1 6-6h2M41 44V24a6 6 0 0 0-6-6h-2M17 44V30a7 7 0 0 1 14 0v14M12 34v10M36 34v10M21 36v8M27 36v8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><rect x="7" y="13" width="6" height="22" rx="2" fill="currentColor"/><rect x="35" y="13" width="6" height="22" rx="2" fill="currentColor"/><rect x="2" y="17" width="5" height="14" rx="2" fill="currentColor"/><rect x="41" y="17" width="5" height="14" rx="2" fill="currentColor"/><rect x="13" y="21.5" width="22" height="5" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><rect x="4" y="6" width="34" height="26" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4 12h34M10 38h12" stroke="currentColor" stroke-width="2.2"/><circle cx="31" cy="30" r="7" fill="#F4F2EE" stroke="currentColor" stroke-width="2.6"/><path d="M36 35l7 7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M24 43S4 31 4 17a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 14-20 26-20 26z" fill="currentColor"/><circle cx="25" cy="17" r="3.4" fill="#F4F2EE"/><path d="M17 26c3-1 6-3 8-6l3 4-5 5 3 7" fill="none" stroke="#F4F2EE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
];
const FLECHA = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d === 'izq' ? 'M20 12H4M10 6l-6 6 6 6' : 'M4 12h16M14 6l6 6-6 6'}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;

/** Portada: titular en dos tamaños, texto grande y botón ancho; la foto se funde con el crema y lleva una cápsula. */
export function portadaAndar({ titular, subtitulo, foto, img, enPortada, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="an-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="an-hero-txt">${titulo2(titular, 'h1')}${subtitulo ? `<p class="an-hero-p">${esc(subtitulo)}</p>` : ''}<a class="an-boton ancho"${wa}>${esc(cta)}</a></div>${foto?.url ? `<div class="an-hero-foto"><figure>${img(foto, { eager: true })}</figure><span class="an-capsula" aria-hidden="true"></span></div>` : ''}</section>`;
}

/** Proceso: cápsulas altas con doble borde, título Italiana, texto centrado e ícono abajo. */
export function procesoAndar({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}<span class="an-ic">${ICONOS[k % ICONOS.length]}</span></li>`;
  }).join('');
  return `<section class="an-proceso" id="proceso"><div class="an-in"><h2 class="an-oculto">${esc(titulo)}</h2><ol class="an-capsulas n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Quiénes somos: columna con línea beige: título en dos tamaños, foto, texto, lista y botón ancho; al lado otra columna
 *  escalonada con la segunda foto, la firma y la lista de cifras. */
export function sobreAndar({ titulo, texto, foto, foto2, img, wa, cta, cifras, firma }) {
  if (!texto) return '';
  const [p1, ...resto] = String(texto).split(/\n\s*\n/);
  const lista = cifras.length ? `<p class="an-negrita">Por qué elegirnos:</p><ul class="an-vinetas">${cifras.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const der = foto2 || resto.length || firma ? `<div class="an-col an-col-b">${foto2 ? `<figure class="an-foto">${img(foto2)}</figure>` : ''}${resto.length ? parrafosHTML(resto.join('\n\n'), 'an-p') : ''}${firma ? `<p class="an-firma">${esc(firma)}</p>` : ''}</div>` : '';
  return `<section class="an-sobre${der ? '' : ' una'}" id="sobre"><div class="an-in"><div class="an-col">${titulo2(titulo)}<hr>${foto ? `<figure class="an-foto">${img(foto)}</figure>` : ''}${parrafosHTML(p1, 'an-p')}${lista}<a class="an-boton ancho"${wa}>${esc(cta)}</a></div>${der}</div></section>`;
}

/** Banda oscura con foto: renglón en mayúsculas, título Italiana, texto y dos botones. */
export function bandaAndar({ foto, img, ante, titulo, texto, wa, cta }) {
  return `<section class="an-banda${foto ? '' : ' sin-foto'}">${foto ? `<figure class="an-banda-foto">${img(foto)}</figure>` : ''}<div class="an-banda-txt">${ante ? `<p class="an-ante">${esc(ante)}</p>` : ''}<p class="an-banda-t">${esc(titulo)}</p>${texto ? `<p class="an-banda-p">${esc(texto)}</p>` : ''}<p class="an-bots"><a class="an-boton"${wa}>${esc(cta)}</a><a class="an-boton" href="#servicios">Ver servicios</a></p></div></section>`;
}

/** Opiniones: banda durazno, título en dos tamaños, una opinión centrada a la vez con flechas a los lados. */
export function resenasAndar({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<li><blockquote><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Paciente')}</cite></blockquote></li>`).join('');
  const caps = capturas.map((x) => `<li><figure class="an-cap">${img(x)}</figure></li>`).join('');
  const n = testimonios.length + capturas.length;
  const flechas = n > 1 ? `<button type="button" class="an-fl izq" aria-label="Anterior">${FLECHA('izq')}</button><button type="button" class="an-fl der" aria-label="Siguiente">${FLECHA('der')}</button>` : '';
  return `<section class="an-res" id="resenas"><div class="an-in"><h2 class="an-t2 centro"><small>${esc(titulo)}</small><span>En buenas manos</span></h2><hr><div class="an-car-caja"><ul class="an-car">${tjs}${caps}</ul>${flechas}</div></div></section>`;
}

/** Servicios: sección del color de la marca con título Italiana blanco, texto, desplegables y botón blanco; a la
 *  derecha dos fotos redondeadas encimadas. */
export function serviciosAndar({ titulo, texto, ante, grupos, fotos, img, wa, precios }) {
  if (!grupos.length) return '';
  const ds = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const cuerpo = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : '';
    const lista = !una ? `<ul>${g.opciones.map((o) => `<li>${esc(o.nombre)}${precios && o.precio ? ` · ${esc(o.precio)}` : ''}</li>`).join('')}</ul>` : '';
    return `<details${k === 0 ? ' open' : ''}><summary>${esc(g.nombre)}</summary><div>${cuerpo ? `<p>${esc(cuerpo)}</p>` : ''}${lista}${precio && una ? `<p class="an-precio">${esc(precio)}</p>` : ''}</div></details>`;
  }).join('');
  const fs = fotos.filter(Boolean).slice(0, 2);
  return `<section class="an-sv${fs.length ? '' : ' sin-foto'}" id="servicios"><div class="an-in"><div class="an-sv-txt">${ante ? `<p class="an-sv-ante">${esc(ante)}</p>` : ''}<h2>${esc(titulo)}</h2>${texto ? `<p class="an-sv-p">${esc(texto)}</p>` : ''}<div class="an-acord">${ds}</div><a class="an-boton blanco ancho"${wa}>Pregunta por tu tratamiento</a></div>${fs.length ? `<div class="an-sv-fotos n${fs.length}">${fs.map((x) => `<figure>${img(x)}</figure>`).join('')}</div>` : ''}</div></section>`;
}

/** Nuestro espacio: título en dos tamaños y fila de fotos (como la fila de Instagram del modelo). */
export function trabajoAndar({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('');
  return `<section class="an-trabajo" id="trabajo"><div class="an-in">${titulo2(titulo)}<div class="an-fila${fotos.length < 4 ? ` n${fotos.length}` : ''}">${figs}</div></div></section>`;
}

/** Equipo: fotos en cápsula. */
export function equipoAndar({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="an-equipo" id="equipo"><div class="an-in">${titulo2(titulo)}<div class="an-eqs">${fotos.map((x) => `<figure>${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Monograma en cápsula: las iniciales del nombre encimadas en Italiana. */
export function monograma(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÁÉÍÓÚÑ]/.test(w));
  const ini = (ps.length > 1 ? [ps[0], ps[1]] : [ps[0] || '']).map((w) => w.charAt(0).toUpperCase());
  return `<span class="an-mono" aria-hidden="true"><b>${esc(ini[0] || '')}</b>${ini[1] ? `<b>${esc(ini[1])}</b>` : ''}</span>`;
}

/** Cierre: bloque salvia oscuro como el pie del modelo: monograma en cápsula y botón; columnas de contacto y horario. */
export function contactoAndar({ titulo, nombre, frase, wa, cta, tel, dir, horario, email, redes }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const col = (t, v) => (v ? `<div class="an-ct-col"><p class="an-ct-t">${esc(t)}</p>${v}</div>` : '');
  const escribe = [email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', dir ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>` : ''].join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  return `<section class="an-contacto" id="contacto"><div class="an-in"><div class="an-ct-marca">${monograma(nombre)}<a class="an-boton claro"${wa}>${esc(cta)}</a></div><div class="an-ct-cols"><h2>${esc(titulo)}</h2>${col('Escríbenos', escribe)}${col('Horario', horario ? `<span>${esc(horario)}</span>` : '')}${col('Redes', rs)}${frase ? `<p class="an-ct-frase">${esc(frase)}</p>` : ''}</div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre en Italiana en dos renglones encimados y el giro chico en mayúsculas. */
export function marcaAndar({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="an-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  const k = ps.length > 1 ? Math.ceil(ps.length / 2) : 1;
  return `<span class="an-marca"><b>${esc(ps.slice(0, k).join(' '))}</b>${ps.length > 1 ? `<b class="dos">${esc(ps.slice(k).join(' '))}</b>` : ''}${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra salvia oscuro: logotipo, ligas al centro y botón en píldora; en celular un <details>. */
export function barraAndar({ marca, navs, wa, cta }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = [...items, ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra an-barra"><div class="in"><a class="an-logo" href="#inicio">${marca}</a><nav class="an-nav">${links}</nav><a class="an-boton claro an-b-cta"${wa}>${esc(cta)}</a><details class="an-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="an-panel">${links}<a class="an-boton claro"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie: franja crema con el © a la izquierda. */
export function pieAndar({ dentro }) {
  return `<footer class="an-pie"><div class="an-in"><p>${dentro}</p></div></footer>`;
}

export const JS_ANDAR = `<script>(()=>{const m=document.querySelector('.an-menu');if(m){m.querySelectorAll('.an-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const c=document.querySelector('.an-car');if(!c)return;const q=matchMedia('(prefers-reduced-motion: reduce)');const n=c.children.length;
const ir=d=>{let k=Math.round(c.scrollLeft/c.clientWidth)+d;if(k<0)k=n-1;if(k>=n)k=0;c.scrollTo({left:k*c.clientWidth,behavior:q.matches?'auto':'smooth'})};
const i=document.querySelector('.an-fl.izq'),r=document.querySelector('.an-fl.der');if(i)i.addEventListener('click',()=>ir(-1));if(r)r.addEventListener('click',()=>ir(1));})();</script>`;

export function retocarAndar(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraAndar(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieAndar({ ...o, dentro }));
}

export const CSS_ANDAR = `
html:has(body.l-andar){background:#F4F2EE}
body.l-andar{--an-salvia:var(--p);--an-oscuro:var(--banda);--an-claro:var(--mut);--an-crema:#F4F2EE;--an-beige:#E8DCCB;--an-durazno:#E9DED3;--an-tinta:#414042;background:var(--an-crema);color:var(--an-tinta);font-family:'Lato',system-ui,sans-serif;font-size:16px}
body.l-andar h1,body.l-andar h2,body.l-andar h3{font-family:'Italiana',Georgia,serif;font-weight:400;letter-spacing:.01em;text-transform:none;color:inherit}
body.l-andar img,body.l-andar figure{border-radius:0}
.an-in{max-width:1240px;margin:0 auto;padding:0 clamp(16px,4vw,60px)}
.an-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.an-p{font:400 17px/1.45 'Lato',sans-serif;color:var(--an-tinta);margin:0 0 16px}
.an-t2{margin:0;display:flex;flex-direction:column;line-height:1}
.an-t2 small{font:400 clamp(20px,1.7vw,24px)/1.2 'Italiana',serif;margin-bottom:6px}
.an-t2 span{font:400 clamp(46px,5vw,72px)/1.08 'Italiana',serif;padding-left:clamp(0px,9vw,150px)}
.an-t2.centro{align-items:center;text-align:center}
.an-t2.centro span{padding-left:0}
.an-boton{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:12px 36px;border-radius:300px;background:var(--an-salvia);color:#FFFFFF!important;font:400 15px/1.25 'Lato',sans-serif;text-align:center;text-decoration:none!important;transition:filter .2s,background-color .2s}
.an-boton:hover{filter:brightness(1.1)}
.an-boton.ancho{display:flex;width:100%;max-width:465px}
.an-boton.blanco{background:#FFFFFF;color:var(--an-salvia)!important}
.an-boton.claro{background:var(--an-claro);color:#FFFFFF!important}
.an-ante{font:400 15px/1.3 'Lato',sans-serif;letter-spacing:.06em;text-transform:uppercase;margin:0 0 8px}
/* barra */
body.l-andar .an-barra{position:sticky;top:0;z-index:50;background:var(--an-oscuro);border:0;box-shadow:none;backdrop-filter:none;color:#FFFFFF}
body.l-andar .an-barra .in{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:24px;height:clamp(84px,9vw,132px);max-width:1440px;padding:0 clamp(16px,7vw,100px)}
.an-logo{color:#FFFFFF;text-decoration:none;min-width:0;justify-self:start;position:relative;z-index:2}
.an-marca{display:flex;flex-direction:column;line-height:.8;min-width:0}
.an-marca b{font:400 clamp(28px,3vw,44px)/.82 'Italiana',serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-marca b.dos{padding-left:.5em}
.an-marca small{font:400 clamp(10px,1vw,14px)/1.2 'Lato',sans-serif;letter-spacing:.14em;text-transform:uppercase;padding-left:3.4em;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-marca .logo{height:64px;width:auto;align-self:flex-start}
body.l-andar .an-nav{display:flex;gap:clamp(20px,3vw,44px);justify-self:center}
.an-nav a{font:400 18px/1 'Lato',sans-serif;color:#FFFFFF;text-decoration:none;white-space:nowrap}
.an-nav a:hover{text-decoration:underline;text-underline-offset:5px}
.an-b-cta{justify-self:end;min-height:54px;padding:12px 30px}
body.l-andar .an-menu{display:none;justify-self:end;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.an-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:6px;width:44px;height:44px;padding:0 9px;cursor:pointer;position:relative;z-index:2}
.an-menu summary::-webkit-details-marker{display:none}
.an-menu summary span{display:block;height:2px;background:#FFFFFF;transition:transform .25s,opacity .25s}
.an-menu[open] summary span:nth-child(1){transform:translateY(8px) rotate(45deg)}
.an-menu[open] summary span:nth-child(2){opacity:0}
.an-menu[open] summary span:nth-child(3){transform:translateY(-8px) rotate(-45deg)}
body.l-andar .an-barra .an-panel{position:fixed;left:0;right:0;top:0;padding:110px 24px 34px;background:var(--an-oscuro);display:flex;flex-direction:column;z-index:1;box-shadow:0 24px 40px rgba(0,0,0,.2)}
.an-panel a:not(.an-boton){font:400 30px/1.2 'Italiana',serif;color:#FFFFFF;text-decoration:none;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.2)}
.an-panel .an-boton{margin-top:24px;align-self:flex-start}
/* portada */
.an-hero{position:relative;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);align-items:center;min-height:clamp(560px,48vw,700px);overflow:hidden}
.an-hero-txt{position:relative;z-index:2;padding:clamp(50px,6vw,90px) 0 clamp(50px,6vw,90px) clamp(16px,7vw,100px)}
body.l-andar .an-hero h1 small{font:400 clamp(24px,2.3vw,33px)/1.2 'Lato',sans-serif;margin-bottom:0}
body.l-andar .an-hero h1 span{font-size:clamp(48px,5vw,72px);padding-left:clamp(0px,3.6vw,52px);overflow-wrap:break-word}
.an-hero-p{font:400 clamp(19px,1.7vw,24px)/1.4 'Lato',sans-serif;margin:34px 0 34px clamp(0px,3.6vw,52px);max-width:19em}
.an-hero-txt .an-boton{margin-left:clamp(0px,3.6vw,52px)}
.an-hero-foto{position:relative;align-self:stretch;margin:clamp(70px,7vw,108px) 0 0}
body.l-andar .an-hero-foto figure{position:absolute;inset:0;margin:0;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 26%);mask-image:linear-gradient(90deg,transparent 0%,#000 26%)}
.an-hero-foto img{width:100%;height:100%;object-fit:cover}
.an-capsula{position:absolute;left:32%;top:-58px;width:clamp(170px,20vw,292px);height:calc(100% - 50px);border:8px solid var(--an-salvia);border-radius:300px;opacity:.85;pointer-events:none}
.an-capsula::after{content:"";position:absolute;inset:12px;border:2px solid var(--an-salvia);border-radius:300px}
.an-hero.sin-foto{grid-template-columns:minmax(0,1fr)}
/* cápsulas */
.an-proceso{padding:clamp(30px,4vw,40px) 0 clamp(70px,8vw,110px)}
.an-capsulas{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(20px,3.4vw,50px)}
.an-capsulas.n3{grid-template-columns:repeat(3,minmax(0,1fr));max-width:900px;margin:0 auto}
.an-capsulas li{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;padding:clamp(40px,4vw,56px) clamp(18px,2.4vw,34px) clamp(50px,5vw,70px);border:3px solid var(--an-beige);border-radius:300px;min-height:clamp(380px,31vw,440px)}
.an-capsulas li::before{content:"";position:absolute;inset:6px;border:1.5px solid var(--an-beige);border-radius:300px;pointer-events:none}
body.l-andar .an-capsulas h3{font-size:clamp(23px,2vw,28px);line-height:1.2;margin:0 0 22px}
.an-capsulas p{font:400 15px/1.35 'Lato',sans-serif;margin:0}
.an-ic{margin-top:auto;padding-top:24px;color:var(--an-salvia)}
/* quiénes somos en dos columnas escalonadas */
.an-sobre{padding:clamp(40px,5vw,70px) 0 clamp(70px,8vw,110px)}
.an-sobre .an-in{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 clamp(30px,8vw,110px)}
.an-sobre.una .an-in{grid-template-columns:minmax(0,1fr);max-width:760px}
.an-col{position:relative;padding:40px 0 30px clamp(20px,4vw,56px);border-left:5px solid var(--an-beige)}
.an-col-b{margin-top:clamp(140px,20vw,280px)}
.an-col hr{border:0;border-top:1px solid #DCD5CA;margin:34px 0 50px calc(-1 * clamp(70px,7vw,100px))}
body.l-andar .an-foto{margin:0 0 14px}
.an-foto img{display:block;width:100%;aspect-ratio:462/300;object-fit:cover}
.an-negrita{font:700 17px/1.4 'Lato',sans-serif;margin:20px 0 14px}
.an-vinetas{margin:0 0 40px;padding:0 0 0 40px;display:flex;flex-direction:column;gap:8px}
.an-vinetas li{font:400 17px/1.3 'Lato',sans-serif}
.an-firma{font:italic 400 17px/1.4 'Lato',sans-serif;margin:10px 0 0}
/* banda oscura */
.an-banda{position:relative;min-height:clamp(380px,30vw,430px);display:flex;align-items:center;justify-content:center;text-align:center;color:#FFFFFF;background:#3E3A37;overflow:hidden}
body.l-andar .an-banda-foto{position:absolute;inset:0;margin:0}
.an-banda-foto img{width:100%;height:100%;object-fit:cover}
.an-banda-foto::after{content:"";position:absolute;inset:0;background:rgba(40,34,32,.62)}
.an-banda-txt{position:relative;padding:50px 16px;max-width:720px;display:flex;flex-direction:column;align-items:center}
.an-banda-t{font:400 clamp(30px,2.6vw,38px)/1.2 'Italiana',serif;margin:0 0 14px}
.an-banda-p{font:400 16px/1.45 'Lato',sans-serif;margin:0 0 28px;max-width:34em}
.an-bots{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:0}
.an-banda .an-boton{background:var(--an-claro);min-width:200px}
/* opiniones */
.an-res{background:var(--an-durazno);padding:clamp(40px,5vw,50px) 0 clamp(40px,5vw,60px)}
.an-res hr{border:0;border-top:1px solid var(--an-tinta);width:130px;margin:18px auto 30px}
body.l-andar .an-res .an-t2 small{font-family:'Lato',sans-serif;font-size:18px}
body.l-andar .an-res .an-t2 span{font-size:clamp(38px,3.4vw,50px)}
.an-car-caja{position:relative;max-width:900px;margin:0 auto;padding:0 64px}
.an-car{list-style:none;margin:0;padding:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.an-car::-webkit-scrollbar{display:none}
.an-car>li{flex:0 0 100%;scroll-snap-align:start;display:flex;justify-content:center}
body.l-andar .an-car blockquote{margin:0;border:0;padding:0;background:none;box-shadow:none;text-align:center;max-width:620px}
.an-car p{font:400 clamp(17px,1.4vw,19px)/1.5 'Lato',sans-serif;margin:0 0 16px}
.an-car cite{font:400 18px/1.3 'Italiana',serif;font-style:normal}
.an-cap img{max-width:100%;height:auto}
.an-fl{position:absolute;top:50%;margin-top:-22px;width:44px;height:44px;border-radius:50%;border:0;background:#FFFFFF;color:var(--an-tinta);display:grid;place-items:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.06)}
.an-fl.izq{left:0}.an-fl.der{right:0}
.an-fl:hover{background:var(--an-salvia);color:#FFFFFF}
/* servicios en el color de la marca */
.an-sv{background:var(--an-salvia);color:#FFFFFF;padding:clamp(50px,6vw,70px) 0}
.an-sv .an-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,70px);align-items:center}
.an-sv.sin-foto .an-in{grid-template-columns:minmax(0,1fr);max-width:820px}
.an-sv-ante{font:400 clamp(18px,1.5vw,22px)/1.2 'Italiana',serif;margin:0 0 4px}
body.l-andar .an-sv h2{font-size:clamp(40px,4.4vw,63px);line-height:1.05;margin:0 0 26px;padding-left:clamp(0px,2.4vw,34px)}
.an-sv-p{font:400 15px/1.45 'Lato',sans-serif;margin:0 0 18px;max-width:34em}
.an-acord{border-top:1px solid rgba(255,255,255,.6);margin:0 0 30px;max-width:34em}
.an-acord details{border-bottom:1px solid rgba(255,255,255,.6)}
.an-acord summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:12px;padding:14px 0;font:400 clamp(19px,1.5vw,21px)/1.3 'Lato',sans-serif}
.an-acord summary::-webkit-details-marker{display:none}
.an-acord summary::before{content:"";flex:0 0 auto;width:8px;height:8px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:translateY(-3px) rotate(45deg);transition:transform .25s}
.an-acord details[open] summary::before{transform:translateY(2px) rotate(-135deg)}
.an-acord details>div{padding:0 0 16px 20px}
.an-acord p,.an-acord li{font:400 15px/1.45 'Lato',sans-serif;margin:0 0 6px}
.an-acord ul{margin:0;padding-left:18px}
.an-acord .an-precio{font-weight:700}
.an-sv .an-boton.blanco{max-width:340px}
.an-sv-fotos{position:relative;min-height:clamp(360px,34vw,480px)}
body.l-andar .an-sv-fotos figure{position:absolute;margin:0;border-radius:24px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.an-sv-fotos figure:nth-child(1){left:6%;top:0;width:60%;height:68%}
.an-sv-fotos figure:nth-child(2){right:0;bottom:0;width:58%;height:66%}
.an-sv-fotos.n1 figure:nth-child(1){left:0;width:100%;height:100%}
.an-sv-fotos img{width:100%;height:100%;object-fit:cover}
/* nuestro espacio */
.an-trabajo{padding:clamp(70px,8vw,110px) 0}
.an-trabajo .an-t2{margin-bottom:34px}
.an-fila{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:10px}
.an-fila.n1{grid-template-columns:minmax(0,1fr);max-width:600px}
.an-fila.n2,.an-fila.n3{grid-template-columns:repeat(var(--n,3),minmax(0,1fr))}
.an-fila.n2{--n:2}
body.l-andar .an-fila figure{margin:0}
.an-fila a{display:block;overflow:hidden}
.an-fila img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;transition:transform .5s}
.an-fila a:hover img{transform:scale(1.04)}
.an-fila figcaption{font:400 15px/1.3 'Lato',sans-serif;margin-top:8px}
/* equipo */
.an-equipo{padding:clamp(60px,7vw,100px) 0}
.an-equipo .an-t2{margin-bottom:34px}
.an-eqs{display:flex;flex-wrap:wrap;gap:24px}
body.l-andar .an-eqs figure{margin:0;width:200px}
body.l-andar .an-eqs img{width:200px;height:300px;object-fit:cover;border-radius:200px}
.an-eqs figcaption{font:400 15px/1.3 'Lato',sans-serif;text-align:center;margin-top:10px}
/* preguntas */
body.l-andar #faq{padding:clamp(60px,7vw,100px) 0}
body.l-andar #faq .wrap{max-width:900px;padding:0 clamp(16px,4vw,60px)}
body.l-andar #faq .faq-l h2{font-size:clamp(40px,4.4vw,63px);line-height:1.05;margin:0 0 30px;text-align:center}
body.l-andar #faq details{border:0;border-bottom:1px solid #D8CFC2;padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-andar #faq details:first-of-type{border-top:1px solid #D8CFC2}
body.l-andar #faq summary{font:400 19px/1.35 'Lato',sans-serif;color:var(--an-tinta);cursor:pointer;list-style:none;display:flex;align-items:center;gap:14px;padding:18px 0}
body.l-andar #faq summary::-webkit-details-marker{display:none}
body.l-andar #faq summary::before{content:"";flex:0 0 auto;width:8px;height:8px;border-right:1.6px solid var(--an-salvia);border-bottom:1.6px solid var(--an-salvia);transform:translateY(-3px) rotate(45deg);transition:transform .25s}
body.l-andar #faq details[open] summary::before{transform:translateY(2px) rotate(-135deg)}
body.l-andar #faq details p{font:400 16px/1.55 'Lato',sans-serif;margin:0 0 18px 22px}
/* cierre */
.an-contacto{background:var(--an-oscuro);color:#FFFFFF;padding:clamp(60px,6vw,80px) 0}
.an-contacto .an-in{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,2fr);gap:40px clamp(30px,6vw,90px);align-items:start}
.an-ct-marca{display:flex;flex-direction:column;align-items:flex-start;gap:34px}
.an-mono{position:relative;display:grid;place-items:center;width:110px;height:200px;border-radius:120px;border:3px solid var(--an-claro);color:var(--an-claro)}
.an-mono::before{content:"";position:absolute;inset:-9px;border:1px solid var(--an-claro);border-radius:130px}
.an-mono b{font:400 72px/.8 'Italiana',serif;grid-area:1/1}
.an-mono b:nth-child(1){transform:translate(-14px,-14px)}
.an-mono b:nth-child(2){transform:translate(14px,14px)}
.an-ct-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px}
body.l-andar .an-ct-cols h2{grid-column:1/-1;font-size:clamp(36px,3.6vw,52px);color:#FFFFFF;margin:0 0 6px}
.an-ct-col{display:flex;flex-direction:column;gap:8px;min-width:0}
.an-ct-t{font:400 15px/1.3 'Lato',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--an-claro);margin:0 0 6px}
body.l-andar .an-ct-col a,.an-ct-col span{font:700 15px/1.45 'Lato',sans-serif;color:#FFFFFF;text-decoration:none;overflow-wrap:anywhere}
body.l-andar .an-ct-col a:hover{text-decoration:underline;text-underline-offset:3px}
.an-ct-frase{grid-column:1/-1;font:italic 400 15px/1.5 'Lato',sans-serif;margin:10px 0 0;max-width:42em;opacity:.92}
body.l-andar .an-pie{margin:0;border:0;background:var(--an-crema);color:var(--an-tinta);padding:18px 0 90px;text-align:left}
.an-pie p{margin:0;font:400 12px/1.5 'Lato',sans-serif}
body.l-andar .an-pie .pie-marcas{justify-content:flex-start}
body.l-andar .wa{background:var(--an-salvia)}
@media (prefers-reduced-motion:reduce){.an-boton,.an-fila img,.an-menu summary span,.an-acord summary::before,body.l-andar #faq summary::before{transition:none}}
@media (max-width:1060px){
  body.l-andar .an-barra .in{grid-template-columns:minmax(0,1fr) auto}
  body.l-andar .an-nav,.an-b-cta{display:none}
  body.l-andar .an-menu{display:block}
  .an-capsulas{grid-template-columns:repeat(2,minmax(0,1fr));max-width:640px;margin:0 auto}
  .an-ct-cols{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .an-hero{grid-template-columns:minmax(0,1fr);min-height:0}
  .an-hero-txt{padding:44px 16px 30px}
  .an-hero-foto{margin:0;height:auto}
  body.l-andar .an-hero-foto figure{position:relative;-webkit-mask-image:linear-gradient(180deg,transparent 0%,#000 22%);mask-image:linear-gradient(180deg,transparent 0%,#000 22%)}
  .an-hero-foto img{height:auto;aspect-ratio:4/4.2}
  .an-capsula{left:50%;margin-left:-80px;top:14%;width:160px;height:76%;border-width:6px}
  .an-capsulas,.an-capsulas.n3{grid-template-columns:minmax(0,1fr);max-width:340px}
  .an-capsulas,.an-capsulas.n3{max-width:300px}
  .an-capsulas li{min-height:360px}
  .an-sobre .an-in{grid-template-columns:minmax(0,1fr)}
  .an-col-b{margin-top:40px}
  .an-col hr{margin-left:-24px}
  .an-sv .an-in{grid-template-columns:minmax(0,1fr)}
  .an-sv-fotos{min-height:320px}
  .an-car-caja{padding:0 0 60px}
  .an-fl{top:auto;bottom:0;margin-top:0}
  .an-fl.izq{left:calc(50% - 54px)}.an-fl.der{right:calc(50% - 54px)}
  .an-contacto .an-in{grid-template-columns:minmax(0,1fr)}
  .an-ct-cols{grid-template-columns:minmax(0,1fr)}
  .an-fila.n3{--n:2}
}
`;
