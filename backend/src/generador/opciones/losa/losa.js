// Opción BW "Losa" (8-dic-2026). Única referencia: oharchitecture.com.au (despacho de arquitectura residencial en
// Brisbane, Australia).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Blanco (#FCFCFC) y negro (#080807) con una sola grotesca (Neue Montreal): titulares enormes en mayúsculas de peso
//    medio y renglones muy juntos (120 px), textos de 20 px, etiquetas chicas entre paréntesis ("(OUR STUDIO)",
//    "(02) MYRTLE POOL HOUSE 2024") y píldoras negras con un circulito ("GET IN TOUCH ○").
// 2. Portada: foto a pantalla completa con el nombre arriba a la izquierda, el menú en mayúsculas separado por comas y
//    la píldora; a media altura una franja de etiquetas del proyecto destacado; abajo, la frase grande en blanco.
// 3. Al bajar quedan fijas la píldora y el círculo blanco "MENU".
// 4. "EXPERIENCE FOCUSED DESIGN": titular enorme, una foto chica y el texto en la tercera columna, la etiqueta a la
//    derecha. "FEATURED WORKS (06)": fotos en dos columnas desfasadas, con número, nombre y año debajo.
// 5. El proceso: foto chica y lista numerada a la izquierda, la frase grande con sangría a la derecha. La opinión con dos
//    fotos. "FOCUSED ON QUALITY / DRIVEN BY CREATIVITY" con el segundo renglón recorrido. Pie con foto, el menú grande,
//    los datos con letras (A, E, P, H) y las iniciales enormes ("OH").
// Letra: Neue Montreal → Inter Tight.
// El color de la marca, en las píldoras (en lugar del negro) y en los números entre paréntesis.
//
// Técnica: CSS nativo; un script corto muestra el círculo del menú al bajar, abre y cierra el panel.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BW = { titulos: 'Inter Tight', cuerpo: 'Inter Tight', ui: 'Inter Tight', estilo: 'minimalista' };
export const URL_FUENTES_BW = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999 312 4470 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Iniciales enormes del pie ("Garza Vela Arquitectos" → "GV"): las dos primeras palabras con mayúscula inicial. */
export function iniciales(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter((p) => /^\p{Lu}/u.test(p));
  return (ps.length ? ps : [String(nombre || 'A')]).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('');
}

const CONECTOR = /^(a|al|con|de|del|el|en|la|las|lo|los|para|por|sin|su|sus|tu|tus|un|una|y|o|e|que)$/i;

/** Parte un titular enorme en dos renglones (el segundo va recorrido a la derecha, como en el modelo), sin dejar un
 *  conector al final del primero. */
export function dosRenglones(t) {
  const ps = String(t || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  let k = Math.ceil(ps.length / 2);
  while (k > 1 && CONECTOR.test(ps[k - 1])) k--;
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

const n2 = (k) => `(${String(k + 1).padStart(2, '0')})`;
const CIRCULO = '<span class="ls-circ" aria-hidden="true"></span>';
const pildora = (attrs, texto) => `<a class="ls-pil"${attrs}>${esc(texto)}${CIRCULO}</a>`;
const enorme = (t, clase = '') => { const [a, b] = dosRenglones(t); return `<h2 class="ls-enorme${clase ? ` ${clase}` : ''}"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}</h2>`; };

/** Portada: foto a pantalla completa, la franja de etiquetas del proyecto destacado y la frase grande (h1) abajo. */
export function portadaLosa({ titular, foto, img, enPortada, destacado, lugar, verTexto }) {
  if (foto?.url) enPortada.add(foto.url);
  const franja = `<div class="ls-franja"><span>Proyecto destacado</span><span>${esc(destacado || '')}</span><span>${esc(lugar || '')}</span>${verTexto ? `<a href="#trabajo">${esc(verTexto)}${CIRCULO}</a>` : '<span></span>'}</div>`;
  return `<section class="ls-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="ls-hero-foto">${img(foto, { eager: true })}</figure>` : ''}${franja}<div class="ls-hero-pie"><h1>${esc(titular)}</h1><a class="ls-bajar" href="#sobre">(Baja)</a></div></section>`;
}

/** El estudio: titular enorme, una foto chica y el texto en la tercera columna; la etiqueta a la derecha. */
export function sobreLosa({ titulo, etiqueta, texto, foto, img, wa, cta }) {
  if (!texto) return '';
  return `<section class="ls-sobre" id="sobre"><div class="ls-in">${enorme(titulo)}<div class="ls-sobre-g"><div class="ls-sobre-c">${foto ? `<figure class="ls-chica">${img(foto)}</figure>` : ''}${parrafosHTML(texto, 'ls-p')}<p>${pildora(wa, cta)}</p></div><p class="ls-eti">(${esc(etiqueta)})</p></div></div></section>`;
}

/** Obras destacadas: titular enorme con el número de obras entre paréntesis y las fotos en dos columnas desfasadas. */
export function trabajoLosa({ titulo, fotos, img, waFoto, lugar, wa, cta }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x, k) => `<figure class="${k % 4 === 1 || k % 4 === 2 ? 'alta' : 'baja'}"><a${waFoto(x)}>${img(x)}</a><figcaption><span class="ls-num">${n2(k)}</span>${x.tipo === 'foto_producto' && x.nombre ? `<b>${esc(x.nombre)}</b>` : ''}${lugar ? `<span class="ls-lugar">${esc(lugar)}</span>` : ''}</figcaption></figure>`).join('');
  const [a, b] = dosRenglones(titulo);
  return `<section class="ls-trabajo" id="trabajo"><div class="ls-in"><div class="ls-tr-cab"><h2 class="ls-enorme"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}</h2><p class="ls-cuenta">(${String(fotos.length).padStart(2, '0')})</p></div><div class="ls-obras${fotos.length === 1 ? ' una' : ''}">${figs}</div><p class="ls-centro">${pildora(wa, cta)}</p></div></section>`;
}

/** Servicios: titular enorme y renglones con el número entre paréntesis, el nombre, el detalle y el precio. */
export function serviciosLosa({ titulo, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><span class="ls-num">${n2(k)}</span><h3>${esc(g.nombre)}</h3><p>${esc(det)}${precio ? ` <b>${esc(precio)}</b>` : ''}</p><a class="ls-liga"${waFoto({ nombre: g.nombre })}>Preguntar${CIRCULO}</a></li>`;
  }).join('');
  return `<section class="ls-sv" id="servicios"><div class="ls-in">${enorme(titulo)}<ol class="ls-renglones">${lis}</ol></div></section>`;
}

/** Proceso: la etiqueta, una foto chica y la lista numerada a la izquierda; la frase grande con sangría a la derecha. */
export function procesoLosa({ titulo, frase, pasos, foto, img, wa, cta }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="ls-num">${n2(k)}</span><span><b>${esc(a.trim())}</b>${resto ? `<small>${esc(resto)}</small>` : ''}</span></li>`;
  }).join('');
  return `<section class="ls-proceso" id="proceso"><div class="ls-in ls-pr-g"><div class="ls-pr-izq"><p class="ls-eti">(${esc(titulo)})</p>${foto ? `<figure class="ls-chica">${img(foto)}</figure>` : ''}<ol class="ls-pasos">${lis}</ol></div><div class="ls-pr-der">${frase ? `<p class="ls-frase">${esc(frase)}</p>` : ''}<p>${pildora(wa, cta)}</p></div></div></section>`;
}

/** Opiniones: la etiqueta, dos fotos (si hay) y las citas en columnas con el nombre en mayúsculas. */
export function resenasLosa({ titulo, testimonios, capturas, fotos, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="ls-op"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="ls-op ls-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="ls-res" id="resenas"><div class="ls-in"><p class="ls-eti">(${esc(titulo)})</p>${fotos.length ? `<div class="ls-res-fotos n${fotos.length}">${fotos.map((f) => `<figure>${img(f)}</figure>`).join('')}</div>` : ''}<div class="ls-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** La invitación: la pregunta chica, el titular enorme con el segundo renglón recorrido y la píldora. */
export function llamadoLosa({ pregunta, titulo, wa, cta }) {
  return `<section class="ls-llamado"><div class="ls-in"><p class="ls-preg">${esc(pregunta)}</p>${enorme(titulo, 'recorrido')}<p class="ls-centro">${pildora(wa, cta)}</p></div></section>`;
}

/** Pie (con id de contacto): la foto y las iniciales enormes, el menú grande (se llena en final()) y los datos con letras. */
export function contactoLosa({ titulo, nombre, dir, horario, tel, wa, email, foto, img, zona }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const fila = (l, v) => `<p><b>${l}:</b> ${v}</p>`;
  const datos = [dir ? fila('D', `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>`) : '', email ? fila('C', `<a href="mailto:${esc(email)}">${esc(email)}</a>`) : '', tel ? fila('T', `<a${wa}>${esc(telefono(tel))}</a>`) : '', horario ? fila('H', esc(horario).replace(/;\s*/g, ' · ')) : ''].join('');
  return `<section class="ls-contacto" id="contacto"><div class="ls-in ls-ct-g"><div class="ls-ct-izq">${foto ? `<figure class="ls-chica">${img(foto)}</figure>` : ''}<p class="ls-ini" aria-hidden="true">${esc(iniciales(nombre))}</p></div><div><p class="ls-eti">(Navegación)</p><nav class="ls-pie-nav" aria-label="Secciones"></nav></div><div><h2 class="ls-eti">(${esc(titulo)})</h2>${zona ? `<p class="ls-p">${esc(zona)}</p>` : ''}${datos ? `<div class="ls-datos">${datos}</div>` : ''}</div></div></section>`;
}

/** Barra: el nombre y el menú con comas sobre la portada (se van al bajar); la píldora y el círculo "Menú" quedan fijos. */
export function barraLosa({ nombre, logoHTML, navs, wa, cta }) {
  const logo = /<img/.test(logoHTML || '') ? `<span class="ls-logo-img">${logoHTML}</span>` : `<b>${esc(nombre)}</b>`;
  const comas = navs.map(([id, t], k) => `<a href="#${id}">${esc(t)}${k < navs.length - 1 ? ',' : ''}</a>`).join(' ');
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra ls-barra"><a class="ls-logo" href="#inicio">${logo}</a><nav class="ls-nav">${comas}</nav><div class="ls-fijos"><a class="ls-pil ls-barra-b" ${wa.trim()}>${esc(cta)}${CIRCULO}</a><details class="ls-menu"><summary>Menú</summary><nav class="ls-panel">${links}</nav></details></div></header>`;
}

export const JS_LOSA = `<script>(()=>{const m=document.querySelector('.ls-menu');if(!m)return;m.querySelectorAll('.ls-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false});
const ver=()=>document.body.classList.toggle('ls-arriba',scrollY<200);addEventListener('scroll',ver,{passive:true});ver()})();</script>`;

export function retocarLosa(html, o) {
  const pie = [['inicio', 'Inicio'], ...o.navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraLosa(o))
    .replace('<nav class="ls-pie-nav" aria-label="Secciones"></nav>', () => `<nav class="ls-pie-nav" aria-label="Secciones">${pie}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="ls-pie"><div class="ls-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_LOSA = `
body.l-losa{--ls-blanco:#FCFCFC;--ls-negro:#080807;--ls-marca:var(--p);--ls-linea:#D9D9D6;background:var(--ls-blanco);color:var(--ls-negro);font-family:'Inter Tight',system-ui,sans-serif;font-size:16px;line-height:1.2;letter-spacing:-.01em}
body.l-losa h1,body.l-losa h2,body.l-losa h3{font-family:'Inter Tight',system-ui,sans-serif;font-weight:400;letter-spacing:-.03em;text-transform:none;color:inherit;line-height:1.2}
body.l-losa img,body.l-losa figure{border-radius:0}
.ls-in{max-width:1440px;margin:0 auto;padding:0 clamp(12px,.9vw,14px)}
.ls-centro{text-align:center;margin:clamp(30px,3vw,50px) 0 0}
.ls-eti{font:500 11px/1.3 'Inter Tight',sans-serif;text-transform:uppercase;letter-spacing:0;margin:0 0 12px}
body.l-losa .ls-enorme{font-size:clamp(48px,8.35vw,120px);font-weight:500;line-height:.95;letter-spacing:-.035em;text-transform:uppercase;margin:0;overflow-wrap:anywhere}
.ls-enorme span{display:block}
.ls-enorme.recorrido span+span{padding-left:6%}
.ls-p{font:400 clamp(16px,1.2vw,17.5px)/1.25 'Inter Tight',sans-serif;margin:0 0 1em;max-width:28em}
.ls-pil{display:inline-flex;align-items:center;gap:12px;min-height:40px;padding:8px 10px 8px 16px;border-radius:40px;background:var(--ls-marca);color:#FFFFFF!important;font:500 11.5px/1.1 'Inter Tight',sans-serif;text-transform:uppercase;letter-spacing:0;text-decoration:none!important;transition:transform .25s}
.ls-pil:hover{transform:translateY(-1px)}
.ls-circ{display:inline-block;flex:0 0 auto;width:7px;height:7px;border:1.2px solid currentColor;border-radius:50%;transition:background-color .25s}
.ls-pil:hover .ls-circ,.ls-liga:hover .ls-circ{background:currentColor}
.ls-num{font:500 12px/1.3 'Inter Tight',sans-serif;color:var(--ls-marca)}
.ls-liga{display:inline-flex;align-items:center;gap:8px;font:500 11.5px/1.2 'Inter Tight',sans-serif;text-transform:uppercase;color:var(--ls-negro);text-decoration:none;padding:8px 0}
.ls-chica{margin:0 0 18px;overflow:hidden}
.ls-chica img{width:100%;aspect-ratio:4/3;object-fit:cover}
/* barra */
body.l-losa .ls-barra{position:absolute;top:0;left:0;right:0;z-index:50;height:0;background:none;backdrop-filter:none;border:0;box-shadow:none}
.ls-logo{position:absolute;left:clamp(12px,.9vw,14px);top:14px;color:#FFFFFF;text-decoration:none;max-width:calc(50% - 40px)}
.ls-logo b{display:block;font:500 clamp(22px,2vw,29px)/1 'Inter Tight',sans-serif;letter-spacing:-.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls-logo-img .logo{height:40px;width:auto;max-width:220px}
body.l-losa .ls-barra .ls-nav{position:absolute;left:25%;top:22px;display:flex;flex-wrap:wrap;gap:4px}
body.l-losa .ls-nav a{font:600 11.5px/1.2 'Inter Tight',sans-serif;text-transform:uppercase;color:#FFFFFF;text-decoration:none}
body.l-losa .ls-nav a:hover{text-decoration:underline}
.ls-fijos{position:fixed;right:clamp(12px,.9vw,14px);top:12px;display:flex;align-items:center;gap:6px;z-index:51}
body.l-losa .ls-menu{position:relative;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0;transition:opacity .3s,transform .3s}
.ls-menu summary{list-style:none;cursor:pointer;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#F2F2EF;color:var(--ls-negro);font:500 10.5px/1 'Inter Tight',sans-serif;text-transform:uppercase;box-shadow:0 1px 0 rgba(0,0,0,.06)}
.ls-menu summary::-webkit-details-marker{display:none}
body.l-losa .ls-menu summary::after{display:none}
body.ls-arriba .ls-menu:not([open]){opacity:0;pointer-events:none;transform:scale(.6)}
body.l-losa .ls-barra .ls-panel{position:absolute;right:0;top:calc(100% + 8px);width:min(300px,calc(100vw - 24px));background:var(--ls-blanco);border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.14);padding:16px 20px 20px;display:flex;flex-direction:column}
body.l-losa .ls-panel a{font:500 26px/1.15 'Inter Tight',sans-serif;letter-spacing:-.03em;color:var(--ls-negro);text-decoration:none;padding:3px 0}
body.l-losa .ls-panel a:hover{color:var(--ls-marca)}
/* portada */
.ls-hero{position:relative;height:100vh;height:100svh;min-height:560px;color:#FFFFFF;background:#3A3A36;overflow:hidden}
body.l-losa .ls-hero-foto{position:absolute;inset:0;margin:0}
.ls-hero-foto img{width:100%;height:100%;object-fit:cover}
.ls-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.32),rgba(0,0,0,.08) 35%,rgba(0,0,0,.1) 60%,rgba(0,0,0,.5))}
.ls-franja{position:absolute;left:0;right:0;top:50%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:0 clamp(12px,.9vw,14px);font:600 11.5px/1.2 'Inter Tight',sans-serif;text-transform:uppercase}
.ls-franja span:nth-child(3){text-align:center}
.ls-franja a{justify-self:end;display:inline-flex;align-items:center;gap:8px;color:#FFFFFF;text-decoration:underline;text-underline-offset:3px}
.ls-hero-pie{position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;padding:0 clamp(12px,.9vw,14px)}
body.l-losa .ls-hero h1{font-size:clamp(24px,2.27vw,33px);line-height:1.2;letter-spacing:-.03em;max-width:19em;margin:0;color:#FFFFFF}
.ls-bajar{flex:0 0 auto;color:#FFFFFF;font:600 11px/1 'Inter Tight',sans-serif;text-transform:uppercase;text-decoration:none;padding:6px 0}
/* el estudio */
.ls-sobre{padding:clamp(50px,5vw,80px) 0 clamp(80px,9vw,140px)}
.ls-sobre-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:20px}
.ls-sobre-c{grid-column:3}
.ls-sobre .ls-chica img{aspect-ratio:3/2}
.ls-sobre .ls-p{font-size:clamp(16px,1.15vw,17px)}
.ls-sobre .ls-eti{grid-column:4;justify-self:end;margin-top:calc(clamp(160px,13vw,190px))}
/* obras */
.ls-trabajo{padding:0 0 clamp(80px,9vw,140px)}
.ls-tr-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:clamp(20px,2vw,30px)}
.ls-tr-cab .ls-enorme span+span{padding-left:6%}
.ls-cuenta{font:500 clamp(40px,5vw,72px)/1 'Inter Tight',sans-serif;letter-spacing:-.04em;margin:0;color:var(--ls-marca)}
.ls-obras{columns:2;column-gap:12px}
.ls-obras.una{columns:1}
body.l-losa .ls-obras figure{break-inside:avoid;margin:0 0 clamp(40px,5vw,80px)}
.ls-obras figure:nth-child(4n+1){width:50%}
.ls-obras figure:nth-child(4n+3){width:80%;margin-left:auto}
.ls-obras a{display:block;overflow:hidden}
.ls-obras img{width:100%;object-fit:cover;transition:transform .8s}
.ls-obras .baja img{aspect-ratio:4/3}
.ls-obras .alta img{aspect-ratio:4/5}
.ls-obras a:hover img{transform:scale(1.03)}
.ls-obras figcaption{display:flex;gap:14px;align-items:baseline;padding-top:8px;font:500 11.5px/1.2 'Inter Tight',sans-serif;text-transform:uppercase}
.ls-obras figcaption b{font-weight:600}
.ls-lugar{margin-left:auto}
/* servicios */
.ls-sv{padding:0 0 clamp(80px,9vw,140px)}
.ls-renglones{list-style:none;margin:clamp(30px,3vw,50px) 0 0;padding:0;border-top:1px solid var(--ls-linea)}
.ls-renglones li{display:grid;grid-template-columns:60px minmax(0,1.2fr) minmax(0,1.4fr) auto;gap:16px;align-items:baseline;padding:16px 0;border-bottom:1px solid var(--ls-linea)}
body.l-losa .ls-renglones h3{font-size:clamp(22px,2vw,30px);font-weight:500;margin:0}
.ls-renglones p{font:400 15px/1.35 'Inter Tight',sans-serif;margin:0;color:#3A3A36}
.ls-renglones p b{display:block;margin-top:6px;color:var(--ls-negro);font-weight:600}
/* proceso */
.ls-proceso{padding:0 0 clamp(80px,9vw,140px)}
.ls-pr-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,2fr);gap:12px}
.ls-pr-izq{grid-column:1}
.ls-pr-der{grid-column:3}
.ls-pasos{list-style:none;margin:0;padding:0}
.ls-pasos li{display:grid;grid-template-columns:38px minmax(0,1fr);gap:6px;padding:8px 0;border-bottom:1px solid var(--ls-linea);font:400 13.5px/1.35 'Inter Tight',sans-serif}
.ls-pasos b{display:block;font-weight:500}
.ls-pasos small{display:block;font-size:12.5px;color:#5A5A55;margin-top:2px}
.ls-frase{font:400 clamp(30px,3.9vw,56px)/1.05 'Inter Tight',sans-serif;letter-spacing:-.035em;text-indent:1.3em;margin:0 0 34px}
/* opiniones */
.ls-res{padding:0 0 clamp(80px,9vw,140px)}
.ls-res-fotos{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,2fr);gap:12px;margin-bottom:30px}
.ls-res-fotos.n1{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}
body.l-losa .ls-res-fotos figure{margin:0}
.ls-res-fotos figure:nth-child(2){grid-column:3}
.ls-res-fotos img{width:100%;aspect-ratio:3/2;object-fit:cover}
.ls-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 12px}
.ls-ops.n1{grid-template-columns:minmax(0,1fr);max-width:620px}.ls-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-losa .ls-op{margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
body.l-losa .ls-op p{font:400 clamp(17px,1.4vw,20.5px)/1.22 'Inter Tight',sans-serif;margin:0 0 14px;color:var(--ls-negro)}
body.l-losa .ls-op cite{font:600 11.5px/1.2 'Inter Tight',sans-serif;font-style:normal;text-transform:uppercase;color:var(--ls-negro)}
.ls-cap img{width:100%;height:auto}
/* preguntas */
body.l-losa #faq{padding:0 0 clamp(80px,9vw,140px)}
body.l-losa #faq .wrap{max-width:1440px;padding:0 clamp(12px,.9vw,14px)}
body.l-losa #faq .faq-l{counter-reset:lsq}
body.l-losa #faq h2{font-size:clamp(48px,8.35vw,120px);font-weight:500;line-height:.95;letter-spacing:-.035em;text-transform:uppercase;margin:0 0 clamp(30px,3vw,50px)}
body.l-losa #faq details{counter-increment:lsq;border:0;border-bottom:1px solid var(--ls-linea);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-losa #faq details:first-of-type{border-top:1px solid var(--ls-linea)}
body.l-losa #faq summary{display:grid;grid-template-columns:60px minmax(0,1fr) auto;gap:16px;align-items:baseline;padding:16px 0;font:500 clamp(18px,1.5vw,22px)/1.25 'Inter Tight',sans-serif;letter-spacing:-.02em;color:var(--ls-negro);cursor:pointer;list-style:none}
body.l-losa #faq summary::-webkit-details-marker{display:none}
body.l-losa #faq summary::before{content:"(" counter(lsq,decimal-leading-zero) ")";font:500 12px/1 'Inter Tight',sans-serif;color:var(--ls-marca)}
body.l-losa #faq summary::after{content:"+";font:400 22px/1 'Inter Tight',sans-serif;transition:transform .25s}
body.l-losa #faq details[open] summary::after{transform:rotate(45deg)}
body.l-losa #faq details p{font:400 16px/1.4 'Inter Tight',sans-serif;color:#3A3A36;margin:0;padding:0 0 18px 76px;max-width:48em}
/* invitación */
.ls-llamado{padding:0 0 clamp(60px,6vw,90px);border-bottom:1px solid var(--ls-linea)}
.ls-preg{font:400 16.5px/1.2 'Inter Tight',sans-serif;margin:0 0 6px}
/* pie */
.ls-contacto{padding:clamp(30px,3vw,46px) 0 0}
.ls-ct-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1fr);gap:12px}
.ls-ct-g>div:nth-child(3){grid-column:3/5}
.ls-ct-izq .ls-chica img{aspect-ratio:4/5}
.ls-ini{margin:0;font:500 clamp(90px,12vw,175px)/.8 'Inter Tight',sans-serif;letter-spacing:-.06em}
.ls-pie-nav{display:flex;flex-direction:column}
body.l-losa .ls-pie-nav a{font:500 clamp(24px,1.95vw,28px)/1.1 'Inter Tight',sans-serif;letter-spacing:-.035em;color:var(--ls-negro);text-decoration:none}
body.l-losa .ls-pie-nav a:hover{color:var(--ls-marca)}
.ls-datos p{font:400 13.5px/1.4 'Inter Tight',sans-serif;margin:0}
.ls-datos a{color:var(--ls-negro);text-decoration:none}
.ls-datos a:hover{text-decoration:underline}
body.l-losa .ls-contacto h2.ls-eti{font-size:11px;letter-spacing:0;margin-bottom:12px}
.ls-contacto .ls-p{font-size:13.5px;margin-bottom:14px}
body.l-losa .ls-pie{margin:0;border:0;background:var(--ls-blanco);color:var(--ls-negro);padding:26px 0 90px;text-align:left}
.ls-pie p{margin:0;font:500 11px/1.4 'Inter Tight',sans-serif;text-transform:uppercase}
body.l-losa .ls-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-losa .wa{background:var(--ls-marca)}
@media (prefers-reduced-motion:reduce){.ls-pil,.ls-circ,.ls-obras img,body.l-losa .ls-menu,body.l-losa #faq summary::after{transition:none}}
@media (max-width:1000px){
  body.l-losa .ls-barra .ls-nav{display:none}
  body.ls-arriba .ls-menu:not([open]){opacity:1;pointer-events:auto;transform:none}
  .ls-sobre-g{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .ls-sobre-c{grid-column:2}
  .ls-sobre .ls-eti{grid-column:1;grid-row:1;justify-self:start;margin-top:0}
  .ls-pr-g{grid-template-columns:minmax(0,1fr) minmax(0,2fr)}
  .ls-pr-der{grid-column:2}
  .ls-renglones li{grid-template-columns:48px minmax(0,1fr) auto}
  .ls-renglones li p{grid-column:2/4}
  .ls-renglones li .ls-liga{grid-column:2;grid-row:3}
  .ls-ops{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ls-obras figure:nth-child(4n+1){width:75%}
  .ls-ct-g{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .ls-ct-g>div:nth-child(3){grid-column:1/-1}
}
@media (max-width:640px){
  .ls-barra-b{display:none}
  .ls-logo{max-width:calc(100% - 90px)}
  .ls-franja{grid-template-columns:minmax(0,1fr) minmax(0,1fr);top:auto;bottom:150px}
  .ls-franja span:nth-child(3){text-align:right}
  .ls-franja span:nth-child(2),.ls-franja a{display:none}
  .ls-sobre-g,.ls-pr-g,.ls-ops,.ls-ops.n2,.ls-ct-g{grid-template-columns:minmax(0,1fr)}
  .ls-sobre-c,.ls-pr-izq,.ls-pr-der,.ls-ct-g>div:nth-child(3){grid-column:1}
  .ls-obras{columns:1}
  .ls-obras figure:nth-child(4n+1),.ls-obras figure:nth-child(4n+3){width:100%}
  .ls-obras .alta img{aspect-ratio:4/3}
  .ls-obras figure{margin-bottom:30px}
  .ls-res-fotos,.ls-res-fotos.n1{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .ls-res-fotos figure:nth-child(2){grid-column:2}
  body.l-losa #faq summary{grid-template-columns:42px minmax(0,1fr) auto}
  body.l-losa #faq details p{padding-left:58px}
  .ls-ct-izq .ls-chica{max-width:60%}
}
`;
