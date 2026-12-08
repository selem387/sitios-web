// Opción BF "Residencial" (8-dic-2026). Única referencia: paynecoleresidences.com (residencias de lujo, Estados Unidos).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo crema (#F0E9DF), texto negro, tarjetas topo (#D3CBBB) y una sola banda café oscuro; sin barra visible.
// 2. Portada a pantalla completa: foto al atardecer, titular Orpheus Pro de 56 px en mayúsculas centrado en blanco,
//    una raya vertical delgada y "GET IN TOUCH" en letra chica espaciada.
// 3. Presentación: raya vertical y un párrafo en mayúsculas de 13 px muy espaciado, centrado en una columna angosta.
// 4. "WHERE WE BUILD": carrusel a todo lo ancho; cada lugar es una foto con su nombre en Orpheus de 96 px blanco,
//    "LEARN MORE →" debajo y el nombre del siguiente asomando a la derecha; "Click and Drag" abajo.
// 5. "A RARE OPPORTUNITY": guion y renglón chico espaciado, texto y "WHO WE ARE →" a la izquierda; foto grande a la derecha.
// 6. "A SEAMLESS PROCESS": foto de fondo a todo lo ancho y cuatro tarjetas topo (2 × 2) con una raya vertical arriba,
//    título Orpheus en mayúsculas y texto centrado.
// 7. "EXPERIENCE THE RESIDENCE BEFORE IT EXISTS": foto a la izquierda; guion, renglón chico, texto y "INQUIRE PRIVATELY →".
// 8. Pie crema: texto con los lugares, teléfono y correo; ligas chicas en mayúsculas; © y "BACK TO TOP ↑".
// Letra: Orpheus Pro → Cinzel (romana clásica en mayúsculas); Forma DJR → Instrument Sans. Las h2 son los renglones
// chicos espaciados, como en el modelo.
//
// Técnica: CSS nativo con scroll-snap para el carrusel; un script corto mueve el carrusel con las flechas, cuenta la
// lámina actual y cierra el menú del celular. Sin script el carrusel se desliza igual con el dedo o la rueda.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BF = { titulos: 'Cinzel', cuerpo: 'Instrument Sans', ui: 'Instrument Sans', estilo: 'elegante' };
export const URL_FUENTES_BF = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500&family=Instrument+Sans:wght@400;500&display=swap';

/** Teléfono legible: los últimos 10 dígitos como (999) 218 7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Nombre de una lámina: "Residencia en Temozón Norte" → { lugar: 'Temozón Norte', tipo: 'Residencia' }. */
export function lamina(nombre) {
  const s = String(nombre || '').trim();
  const m = s.match(/^(.{2,40}?)\s+en\s+(.{2,})$/i);
  return m ? { lugar: m[2].trim(), tipo: m[1].trim() } : { lugar: s, tipo: '' };
}

/** Cifra en dos partes: el número ("+15", "#1", "98%") y lo que dice. Si no empieza con número, null. */
export function cifra(texto) {
  const m = String(texto || '').trim().match(/^([#+$]?\s?\d[\d.,]*\s?(?:%|[MK]\b|mil\b)?\+?)\s*(.*)$/i);
  return m ? { n: m[1].replace(/\s+/g, ''), t: m[2] } : null;
}

const raya = (cls = '') => `<span class="rs-raya${cls ? ` ${cls}` : ''}" aria-hidden="true"></span>`;
const etiqueta = (t, cls = '') => `<h2 class="rs-label${cls ? ` ${cls}` : ''}"><span class="rs-guion" aria-hidden="true"></span>${esc(t)}</h2>`;
const mini = (t, attrs, cls = '') => `<a class="rs-mini${cls ? ` ${cls}` : ''}"${attrs}>${esc(t)} <span aria-hidden="true">&rarr;</span></a>`;

/** Portada: foto a pantalla completa, titular centrado, raya vertical y la invitación en letra chica. */
export function portadaResidencial({ titular, foto, img, enPortada, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="rs-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="rs-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="rs-hero-txt"><h1>${esc(titular)}</h1>${raya('blanca')}<a class="rs-mini blanco"${wa}>${esc(cta)}</a></div></section>`;
}

/** Presentación: raya vertical, el párrafo en mayúsculas espaciado y, si hay, las cifras en una fila. */
export function introResidencial({ texto, cifras }) {
  const cs = cifras.map((x) => ({ x, c: cifra(x) }));
  const fila = cs.length >= 2 ? `<ul class="rs-cifras n${Math.min(cs.length, 4)}">${cs.slice(0, 4).map(({ x, c }) => (c && c.t ? `<li><b>${esc(c.n)}</b><span>${esc(c.t)}</span></li>` : `<li class="sin-n"><span>${esc(x)}</span></li>`)).join('')}</ul>` : '';
  if (!texto && !fila) return '';
  return `<section class="rs-intro"><div class="rs-in">${raya()}${texto ? `<p class="rs-caps">${esc(texto)}</p>` : ''}${fila}</div></section>`;
}

/** Lugares: carrusel a todo lo ancho, cada foto con su nombre enorme, la invitación y las flechas con el contador. */
export function trabajoResidencial({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const slides = fotos.map((x, k) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? lamina(x.nombre) : null;
    return `<li class="rs-slide" aria-label="${k + 1} de ${n}"><figure>${img(x)}</figure><div class="rs-slide-txt">${nom?.tipo ? `<p class="rs-tipo">${esc(nom.tipo)}</p>` : ''}${nom ? `<h3>${esc(nom.lugar)}</h3>` : ''}${mini(nom ? 'Pide informes' : 'Pregunta por esta', waFoto(x), 'blanco')}</div></li>`;
  }).join('');
  const nav = n > 1 ? `<div class="rs-car-nav"><button type="button" class="rs-flecha" data-dir="-1" aria-label="Anterior">&larr;</button><span class="rs-cuenta"><b>01</b> / ${String(n).padStart(2, '0')}</span><button type="button" class="rs-flecha" data-dir="1" aria-label="Siguiente">&rarr;</button></div>` : '';
  return `<section class="rs-lugares${n > 1 ? '' : ' uno'}" id="trabajo">${etiqueta(titulo, 'blanca')}<ul class="rs-car" tabindex="0">${slides}</ul>${nav}${n > 1 ? '<p class="rs-desliza" aria-hidden="true">Desliza</p>' : ''}</section>`;
}

/** Quiénes somos: guion y renglón chico, texto e invitación a la izquierda; foto grande a la derecha. */
export function sobreResidencial({ titulo, texto, foto, img, wa, firma }) {
  if (!texto) return '';
  return `<section class="rs-par${foto ? '' : ' sin-foto'}" id="sobre"><div class="rs-in"><div class="rs-par-txt">${etiqueta(titulo)}${parrafosHTML(texto, 'rs-p')}${firma ? `<p class="rs-firma">${esc(firma)}</p>` : ''}${mini('Platiquemos', wa)}</div>${foto ? `<figure class="rs-par-foto">${img(foto)}</figure>` : ''}</div></section>`;
}

/** Servicios: foto de fondo a todo lo ancho, renglón chico arriba y tarjetas topo con raya vertical. */
export function serviciosResidencial({ titulo, texto, grupos, foto, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li>${raya()}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="rs-precio">${esc(precio)}</p>` : ''}${mini('Preguntar', waFoto({ nombre: g.nombre }))}</li>`;
  }).join('');
  return `<section class="rs-proc${foto ? '' : ' sin-foto'}" id="servicios">${foto ? `<figure class="rs-proc-foto">${img(foto)}</figure>` : ''}<div class="rs-proc-cab">${etiqueta(titulo, 'blanca')}${texto ? `<p>${esc(texto)}</p>` : ''}</div><div class="rs-in"><ul class="rs-tarjetas${grupos.length === 1 ? ' n1' : ''}">${lis}</ul></div></section>`;
}

/** Proceso: foto a la izquierda; guion, renglón chico y los pasos como renglones con su título espaciado. */
export function procesoResidencial({ titulo, texto, pasos, foto, img, wa }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><h3><i>${String(k + 1).padStart(2, '0')}</i>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="rs-par al-reves${foto ? '' : ' sin-foto'}" id="proceso"><div class="rs-in">${foto ? `<figure class="rs-par-foto">${img(foto)}</figure>` : ''}<div class="rs-par-txt">${etiqueta(titulo)}${texto ? `<p class="rs-p">${esc(texto)}</p>` : ''}<ol class="rs-pasos">${lis}</ol>${mini('Pregunta en privado', wa)}</div></div></section>`;
}

/** Opiniones: renglón chico centrado y cada opinión centrada bajo una raya vertical, con el nombre espaciado. */
export function resenasResidencial({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="rs-op">${raya()}<p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="rs-op rs-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="rs-res" id="resenas"><div class="rs-in">${etiqueta(titulo, 'centro')}<div class="rs-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Equipo: fotos verticales en fila, como las del modelo. */
export function equipoResidencial({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="rs-equipo" id="equipo"><div class="rs-in">${etiqueta(titulo)}<div class="rs-eqs">${fotos.map((x) => `<figure>${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Cierre crema como el pie del modelo: texto con los lugares, teléfono y correo a la izquierda; datos a la derecha. */
export function contactoResidencial({ titulo, frase, wa, cta, tel, dir, horario, email, nombre }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const der = [
    dir ? `<li><small>Oficina</small><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></li>` : '',
    horario ? `<li><small>Horario</small><span>${esc(horario)}</span></li>` : '',
  ].join('');
  return `<section class="rs-contacto" id="contacto"><div class="rs-in"><div class="rs-ct-izq">${etiqueta(titulo)}${frase ? `<p class="rs-ct-frase">${esc(frase)}</p>` : ''}${tel ? `<p class="rs-ct-dato"><a${wa}>${esc(telefono(tel))}</a></p>` : ''}${email ? `<p class="rs-ct-dato"><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}<p class="rs-ct-boton"><a class="rs-boton"${wa}>${esc(cta)}</a></p></div>${der ? `<ul class="rs-ct-der">${der}</ul>` : ''}</div></section>`;
}

/** Logotipo: el del cliente, o el nombre en Cinzel espaciado. */
export function marcaResidencial({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="rs-marca con-logo">${logoHTML}</span>`;
  return `<span class="rs-marca">${esc(nombre)}</span>`;
}

/** Barra sobre la foto (el modelo no tiene barra visible): logotipo, ligas chicas espaciadas y, en celular, un <details>. */
export function barraResidencial({ marca, navs, wa, cta }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra rs-barra"><div class="in"><a class="rs-logo" href="#inicio">${marca}</a><nav class="rs-nav">${links}<a href="#contacto">Contacto</a></nav><details class="rs-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="rs-panel">${links}<a href="#contacto">Contacto</a><a class="rs-boton"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie crema: ligas chicas y redes; © a la izquierda y "Volver arriba ↑" a la derecha. */
export function pieResidencial({ dentro, navs, redes }) {
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  return `<footer class="rs-pie"><div class="rs-in"><nav class="rs-pie-ligas">${ligas}${rs}</nav><div class="rs-pie-fin"><p class="rs-pie-legal">${dentro}</p><a class="rs-arriba" href="#inicio">Volver arriba &uarr;</a></div></div></footer>`;
}

export const JS_RESIDENCIAL = `<script>(()=>{const m=document.querySelector('.rs-menu');if(m){m.querySelectorAll('.rs-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const c=document.querySelector('.rs-car');if(!c)return;const n=c.children.length,b=document.querySelector('.rs-cuenta b'),q=matchMedia('(prefers-reduced-motion: reduce)');
const actual=()=>Math.round(c.scrollLeft/c.clientWidth);
document.querySelectorAll('.rs-flecha').forEach(f=>f.addEventListener('click',()=>{let k=actual()+ +f.dataset.dir;if(k<0)k=n-1;if(k>=n)k=0;c.scrollTo({left:k*c.clientWidth,behavior:q.matches?'auto':'smooth'})}));
let t;c.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>{if(b)b.textContent=String(actual()+1).padStart(2,'0')},60)},{passive:true});
let x0=null,s0=0;c.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;x0=e.clientX;s0=c.scrollLeft;c.classList.add('arrastra')});
addEventListener('pointermove',e=>{if(x0===null)return;c.scrollLeft=s0-(e.clientX-x0)});
addEventListener('pointerup',()=>{if(x0===null)return;x0=null;c.classList.remove('arrastra');c.scrollTo({left:actual()*c.clientWidth,behavior:q.matches?'auto':'smooth'})});})();</script>`;

export function retocarResidencial(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraResidencial(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieResidencial({ ...o, dentro }));
}

export const CSS_RESIDENCIAL = `
html:has(body.l-residencial){background:#F0E9DF}
body.l-residencial{--rs-crema:#F0E9DF;--rs-topo:var(--mut);--rs-cafe:var(--banda);--rs-tinta:#000000;--rs-gris:#4A4540;background:var(--rs-crema);color:var(--rs-tinta);font-family:'Instrument Sans',system-ui,sans-serif;font-size:16px}
body.l-residencial h1,body.l-residencial h3{font-family:'Cinzel','Times New Roman',serif;font-weight:400;letter-spacing:.01em;text-transform:uppercase;color:inherit}
body.l-residencial h2{font:500 13px/1.5 'Instrument Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:inherit;margin:0}
body.l-residencial img,body.l-residencial figure{border-radius:0}
.rs-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,5vw,72px)}
.rs-raya{display:block;width:1px;height:50px;background:currentColor;margin:0 auto}
.rs-raya.blanca{background:#FFFFFF}
.rs-label{display:flex;align-items:center;gap:16px}
.rs-guion{display:block;width:36px;height:1px;background:currentColor;flex:0 0 auto}
.rs-label.blanca,.rs-label.centro{justify-content:center}
.rs-label.blanca .rs-guion,.rs-label.centro .rs-guion{display:none}
.rs-p{font:400 16px/1.55 'Instrument Sans',sans-serif;color:var(--rs-tinta);margin:0 0 20px;max-width:34em}
.rs-mini{display:inline-flex;align-items:center;gap:8px;min-height:44px;font:500 12px/1 'Instrument Sans',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--rs-tinta);text-decoration:none!important}
.rs-mini span{transition:transform .25s}
.rs-mini:hover span{transform:translateX(4px)}
.rs-mini.blanco{color:#FFFFFF}
.rs-boton{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 26px;border:1px solid var(--rs-tinta);font:500 12px/1.2 'Instrument Sans',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--rs-tinta)!important;text-decoration:none!important;transition:background-color .25s,color .25s}
.rs-boton:hover{background:var(--rs-tinta);color:var(--rs-crema)!important}
/* barra sobre la foto */
body.l-residencial .rs-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;box-shadow:none;backdrop-filter:none;color:#FFFFFF}
body.l-residencial .rs-barra .in{display:flex;align-items:center;gap:30px;height:84px;max-width:1440px;padding:0 clamp(16px,5vw,72px)}
.rs-logo{color:inherit;text-decoration:none;margin-right:auto;min-width:0}
.rs-marca{display:block;font:400 clamp(16px,1.5vw,20px)/1.2 'Cinzel',serif;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:inherit}
.rs-marca .logo{height:46px;width:auto}
body.l-residencial .rs-nav{display:flex;gap:clamp(18px,2.4vw,36px)}
.rs-nav a{font:500 11px/1 'Instrument Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;white-space:nowrap;opacity:.92}
.rs-nav a:hover{opacity:1;text-decoration:underline;text-underline-offset:5px}
body.l-residencial .rs-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.rs-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:8px;width:44px;height:44px;padding:0 8px;cursor:pointer;position:relative;z-index:2}
.rs-menu summary::-webkit-details-marker{display:none}
.rs-menu summary span{display:block;height:1px;background:#FFFFFF;transition:transform .25s,background-color .25s}
.rs-menu[open] summary span{background:var(--rs-tinta)}
.rs-menu[open] summary span:nth-child(1){transform:translateY(4.5px) rotate(45deg)}
.rs-menu[open] summary span:nth-child(2){transform:translateY(-4.5px) rotate(-45deg)}
body.l-residencial .rs-barra .rs-panel{position:fixed;inset:0;padding:110px 24px 40px;background:var(--rs-crema);display:flex;flex-direction:column;align-items:center;z-index:1;overflow:auto}
.rs-panel a:not(.rs-boton){font:400 26px/1.25 'Cinzel',serif;text-transform:uppercase;color:var(--rs-tinta);text-decoration:none;padding:14px 0;text-align:center}
.rs-panel .rs-boton{margin-top:26px}
.rs-menu[open]~.rs-logo,.rs-barra:has(.rs-menu[open]) .rs-logo{color:var(--rs-tinta);position:relative;z-index:2}
/* portada */
.rs-hero{position:relative;min-height:100svh;display:flex;align-items:center;justify-content:center;color:#FFFFFF;background:var(--rs-cafe);overflow:hidden}
body.l-residencial .rs-hero-foto{position:absolute;inset:0;margin:0}
.rs-hero-foto img{width:100%;height:100%;object-fit:cover}
.rs-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.32) 0%,rgba(0,0,0,.18) 40%,rgba(0,0,0,.28) 100%)}
.rs-hero-txt{position:relative;text-align:center;padding:120px clamp(16px,5vw,72px) 80px;max-width:1000px;display:flex;flex-direction:column;align-items:center;gap:24px}
body.l-residencial .rs-hero h1{font-size:clamp(28px,3.9vw,56px);line-height:1.2;margin:0;text-shadow:0 1px 18px rgba(0,0,0,.25)}
.rs-hero-txt .rs-raya{margin:0}
/* presentación */
.rs-intro{padding:clamp(50px,5vw,60px) 0 clamp(70px,7vw,100px);text-align:center}
.rs-intro .rs-raya{margin-bottom:28px}
.rs-caps{font:400 13px/2 'Instrument Sans',sans-serif;letter-spacing:.16em;text-transform:uppercase;max-width:700px;margin:0 auto}
.rs-cifras{list-style:none;margin:clamp(44px,5vw,64px) auto 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));max-width:1000px}
.rs-cifras.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:600px}
.rs-cifras.n3{grid-template-columns:repeat(3,minmax(0,1fr));max-width:820px}
.rs-cifras li{display:flex;flex-direction:column;align-items:center;gap:10px;padding:6px 18px;border-left:1px solid rgba(0,0,0,.25)}
.rs-cifras li:first-child{border-left:0}
.rs-cifras b{font:400 clamp(32px,3vw,44px)/1 'Cinzel',serif}
.rs-cifras span{font:500 11px/1.5 'Instrument Sans',sans-serif;letter-spacing:.16em;text-transform:uppercase}
.rs-cifras .sin-n{justify-content:center}
/* carrusel de lugares */
.rs-lugares{position:relative;color:#FFFFFF;background:var(--rs-cafe)}
.rs-lugares>.rs-label{position:absolute;top:36px;left:0;right:0;z-index:3;pointer-events:none}
.rs-car{list-style:none;margin:0;padding:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;cursor:grab}
.rs-car::-webkit-scrollbar{display:none}
.rs-car.arrastra{scroll-snap-type:none;cursor:grabbing;user-select:none}
.rs-car:focus-visible{outline:3px solid #FFFFFF;outline-offset:-6px}
.rs-slide{position:relative;flex:0 0 100%;scroll-snap-align:start;height:clamp(520px,82vh,860px);display:flex;align-items:flex-end;justify-content:center;overflow:hidden}
body.l-residencial .rs-slide figure{position:absolute;inset:0;margin:0}
.rs-slide img{width:100%;height:100%;object-fit:cover;pointer-events:none;-webkit-user-drag:none}
.rs-slide figure::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.3) 0%,rgba(0,0,0,.08) 35%,rgba(0,0,0,.38) 100%)}
.rs-slide-txt{position:relative;text-align:center;padding:0 clamp(16px,5vw,72px) clamp(96px,11vh,130px);display:flex;flex-direction:column;align-items:center;gap:6px}
body.l-residencial .rs-slide h3{font-size:clamp(46px,6.7vw,96px);line-height:1.12;margin:0;max-width:12em;overflow-wrap:break-word;text-shadow:0 2px 24px rgba(0,0,0,.25)}
.rs-tipo{font:500 12px/1.4 'Instrument Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;margin:0 0 6px}
.rs-car-nav{position:absolute;left:0;right:0;bottom:22px;z-index:3;display:flex;justify-content:center;align-items:center;gap:18px;font:500 12px/1 'Instrument Sans',sans-serif;letter-spacing:.16em}
.rs-cuenta b{font-weight:500}
.rs-flecha{width:44px;height:44px;border:1px solid rgba(255,255,255,.6);border-radius:50%;background:transparent;color:#FFFFFF;font:400 18px/1 'Instrument Sans',sans-serif;cursor:pointer;transition:background-color .25s,color .25s}
.rs-flecha:hover{background:#FFFFFF;color:var(--rs-tinta)}
.rs-desliza{position:absolute;left:0;right:0;bottom:76px;z-index:3;margin:0;text-align:center;font:italic 400 12px/1 'Instrument Sans',sans-serif;opacity:.85;pointer-events:none}
.rs-lugares.uno .rs-slide-txt{padding-bottom:70px}
/* texto con foto */
.rs-par{padding:clamp(80px,9vw,130px) 0}
.rs-par .rs-in{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:start}
.rs-par.al-reves .rs-in{grid-template-columns:minmax(0,1fr) minmax(0,.78fr)}
.rs-par.sin-foto .rs-in{grid-template-columns:minmax(0,1fr);max-width:860px}
.rs-par-txt .rs-label{margin:0 0 30px}
body.l-residencial .rs-par-foto{margin:0}
.rs-par-foto img{display:block;width:100%;aspect-ratio:765/600;object-fit:cover}
.rs-par:not(.al-reves) .rs-par-foto{margin-top:clamp(0px,4vw,60px)}
.rs-firma{font:500 12px/1.4 'Instrument Sans',sans-serif;letter-spacing:.16em;text-transform:uppercase;margin:0 0 10px}
.rs-pasos{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column}
.rs-pasos li{padding:18px 0;border-top:1px solid rgba(0,0,0,.18)}
.rs-pasos li:last-child{border-bottom:1px solid rgba(0,0,0,.18)}
body.l-residencial .rs-pasos h3{font:500 12px/1.5 'Instrument Sans',sans-serif;letter-spacing:.18em;margin:0 0 6px;display:flex;gap:14px}
.rs-pasos h3 i{font-style:normal;opacity:.6}
.rs-pasos p{font:400 15px/1.55 'Instrument Sans',sans-serif;margin:0;padding-left:34px}
/* servicios sobre foto */
.rs-proc{position:relative;background:var(--rs-cafe);padding:0 0 clamp(60px,6vw,90px);overflow:hidden}
body.l-residencial .rs-proc-foto{position:absolute;inset:0;margin:0}
.rs-proc-foto img{width:100%;height:100%;object-fit:cover}
.rs-proc-foto::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.12)}
.rs-proc-cab{position:relative;background:rgba(43,30,22,.72);color:#FFFFFF;padding:34px clamp(16px,5vw,72px);text-align:center;margin-bottom:clamp(30px,3vw,40px)}
.rs-proc.sin-foto .rs-proc-cab{background:transparent}
.rs-proc-cab p{font:400 15px/1.55 'Instrument Sans',sans-serif;margin:14px auto 0;max-width:40em;opacity:.92}
.rs-proc .rs-in{position:relative}
.rs-tarjetas{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:50px}
.rs-tarjetas.n1{grid-template-columns:minmax(0,1fr);max-width:620px;margin:0 auto}
.rs-tarjetas li{background:var(--rs-topo);color:var(--rs-tinta);text-align:center;padding:0 clamp(20px,3.6vw,50px) clamp(30px,3vw,44px);display:flex;flex-direction:column;align-items:center}
.rs-tarjetas .rs-raya{margin-bottom:26px}
body.l-residencial .rs-tarjetas h3{font-size:clamp(22px,1.9vw,26px);line-height:1.3;margin:0 0 14px}
.rs-tarjetas p{font:400 16px/1.5 'Instrument Sans',sans-serif;margin:0 0 8px;max-width:32em}
.rs-tarjetas .rs-precio{font-weight:500}
.rs-tarjetas .rs-mini{margin-top:auto}
/* opiniones */
.rs-res{padding:clamp(80px,9vw,120px) 0;text-align:center}
.rs-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,4vw,60px);margin-top:clamp(30px,3vw,44px)}
.rs-ops.n1{grid-template-columns:minmax(0,1fr);max-width:760px;margin-left:auto;margin-right:auto}
.rs-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:980px;margin-left:auto;margin-right:auto}
body.l-residencial .rs-op{margin:0;border:0;background:none;padding:0;box-shadow:none;display:flex;flex-direction:column;align-items:center;gap:22px}
.rs-op p{font:400 clamp(17px,1.4vw,20px)/1.6 'Instrument Sans',sans-serif;margin:0}
.rs-op cite{font:500 11px/1.4 'Instrument Sans',sans-serif;font-style:normal;letter-spacing:.2em;text-transform:uppercase}
.rs-cap img{width:100%;height:auto}
/* equipo */
.rs-equipo{padding:clamp(70px,8vw,110px) 0}
.rs-equipo .rs-label{margin-bottom:30px}
.rs-eqs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:24px}
body.l-residencial .rs-eqs figure{margin:0}
.rs-eqs img{width:100%;aspect-ratio:4/5;object-fit:cover}
.rs-eqs figcaption{font:500 11px/1.4 'Instrument Sans',sans-serif;letter-spacing:.18em;text-transform:uppercase;margin-top:10px}
/* preguntas */
body.l-residencial #faq{padding:clamp(70px,8vw,110px) 0;background:transparent}
body.l-residencial #faq .wrap{max-width:900px;padding:0 clamp(16px,5vw,72px)}
body.l-residencial #faq .faq-l h2{text-align:center;margin:0 0 34px}
body.l-residencial #faq details{border:0;border-top:1px solid rgba(0,0,0,.2);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-residencial #faq details:last-child{border-bottom:1px solid rgba(0,0,0,.2)}
body.l-residencial #faq summary{font:400 clamp(17px,1.5vw,20px)/1.35 'Cinzel',serif;text-transform:uppercase;color:var(--rs-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:18px;padding:22px 0}
body.l-residencial #faq summary::-webkit-details-marker{display:none}
body.l-residencial #faq summary::after{content:"+";flex:0 0 auto;font:300 24px/1 'Instrument Sans',sans-serif;transition:transform .25s}
body.l-residencial #faq details[open] summary::after{transform:rotate(45deg)}
body.l-residencial #faq details p{font:400 15px/1.6 'Instrument Sans',sans-serif;color:var(--rs-gris);margin:0 0 22px;max-width:44em}
/* cierre */
.rs-contacto{padding:clamp(80px,9vw,120px) 0 clamp(40px,5vw,60px);border-top:1px solid rgba(0,0,0,.12)}
.rs-contacto .rs-in{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:40px clamp(30px,6vw,90px);align-items:start}
.rs-ct-izq .rs-label{margin:0 0 30px}
.rs-ct-frase{font:400 clamp(22px,2.2vw,30px)/1.4 'Cinzel',serif;text-transform:uppercase;margin:0 0 30px;max-width:24em}
.rs-ct-dato{margin:0 0 10px}
.rs-ct-dato a{font:400 15px/1.4 'Instrument Sans',sans-serif;letter-spacing:.06em;color:var(--rs-tinta);text-decoration:none}
.rs-ct-dato a:hover{text-decoration:underline;text-underline-offset:4px}
.rs-ct-boton{margin:30px 0 0}
.rs-ct-der{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:24px}
.rs-ct-der li{display:flex;flex-direction:column;gap:6px}
.rs-ct-der small{font:500 11px/1.4 'Instrument Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase}
.rs-ct-der span,.rs-ct-der a{font:400 15px/1.55 'Instrument Sans',sans-serif;color:var(--rs-tinta);text-decoration:none}
/* pie */
body.l-residencial .rs-pie{margin:0;border:0;background:var(--rs-crema);color:var(--rs-tinta);padding:0 0 90px;text-align:left}
.rs-pie-ligas{display:flex;flex-wrap:wrap;gap:10px 30px;padding:30px 0;border-top:1px solid rgba(0,0,0,.12)}
body.l-residencial .rs-pie-ligas a,body.l-residencial .rs-arriba{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:500 11px/1.6 'Instrument Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--rs-tinta);text-decoration:none}
body.l-residencial .rs-pie-ligas a:hover,body.l-residencial .rs-arriba:hover{text-decoration:underline;text-underline-offset:4px}
.rs-pie-fin{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap}
.rs-pie-legal{margin:0;font:400 12px/1.5 'Instrument Sans',sans-serif}
body.l-residencial .rs-pie-legal .pie-marcas{justify-content:flex-start}
body.l-residencial .wa{background:var(--rs-cafe)}
@media (prefers-reduced-motion:reduce){.rs-mini span,.rs-boton,.rs-flecha,.rs-menu summary span,body.l-residencial #faq summary::after{transition:none}}
@media (max-width:900px){
  body.l-residencial .rs-nav{display:none}
  body.l-residencial .rs-menu{display:block}
  .rs-cifras,.rs-cifras.n3{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:28px}
  .rs-cifras li:nth-child(odd){border-left:0}
  .rs-ops,.rs-ops.n2{grid-template-columns:minmax(0,1fr);max-width:640px;margin-left:auto;margin-right:auto}
}
@media (max-width:760px){
  .rs-par .rs-in,.rs-par.al-reves .rs-in,.rs-contacto .rs-in{grid-template-columns:minmax(0,1fr)}
  .rs-par:not(.al-reves) .rs-par-foto{margin-top:0}
  .rs-tarjetas{grid-template-columns:minmax(0,1fr);gap:26px}
  .rs-slide{height:clamp(480px,78svh,700px)}
  .rs-caps{font-size:12px;letter-spacing:.14em}
  .rs-pasos p{padding-left:0}
}
@media (max-width:420px){
  .rs-cifras,.rs-cifras.n2,.rs-cifras.n3{grid-template-columns:minmax(0,1fr)}
  .rs-cifras li{border-left:0;border-top:1px solid rgba(0,0,0,.2);padding-top:22px}
  .rs-cifras li:first-child{border-top:0}
}
`;
