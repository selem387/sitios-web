// Opción CB "Esmalte" (8-dic-2026). Única referencia: eraceramics.com (taller de cerámica de dos personas en Austin,
// Texas; la página de historia y la del proceso).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Portada a toda la pantalla: dos fotos lado a lado (mitad y mitad) y, encima, el nombre enorme en minúsculas, en
//    una grotesca delgada blanca, en dos renglones.
// 2. Debajo, un menú chiquito centrado en grotesca seminegra (Story · Process · Shop · Contact), el activo con un punto.
//    Arriba a la derecha flota fijo el monograma negro (las iniciales, la primera cruzada por una raya).
// 3. Crema (#F9F7F0): un párrafo enorme en serif (Cormorant, ~46 px) que empieza con el nombre en negritas de la
//    grotesca; luego las fotos de los dueños sobre bloques de color (salvia, topo), desfasadas, con un pie en versalitas.
// 4. "Clients & collaborators": la lista de nombres en itálica serif enorme separados por " / ", subrayados en naranja,
//    sobre topo; al pasar el mouse por un nombre aparece una foto encima.
// 5. "Play & Process": bloque naranja con la etiqueta chica, el título blanco en grotesca y una foto ladeada. La página
//    del proceso sigue en bloques de color (verde, topo, gris, salmón): una cita en itálica, párrafos en grotesca
//    delgada y rejillas de tres fotos.
// 6. Cierre de color con el menú repetido abajo.
// Letras: Cormorant Garamond (párrafos, lista, citas) y Jost (nombre, menú, etiquetas; sustituye a la grotesca propia).
// La marca hace el papel del naranja (bloques, subrayados); los topos y salmones se tiñen con ella.
//
// Técnica: CSS nativo; un script corto esconde el monograma mientras se ve la portada y cierra el menú en celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_CB = { titulos: 'Jost', cuerpo: 'Cormorant Garamond', ui: 'Jost', estilo: 'elegante' };
export const URL_FUENTES_CB = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Jost:wght@300;400;500&display=swap';

const CHICAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'the', 'and', '&']);

/** Las iniciales del monograma (hasta dos, sin "de", "la", "y"...). */
export function iniciales(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter((p) => p && !CHICAS.has(p.toLowerCase()));
  return ps.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'A';
}

/** El nombre en dos renglones parejos (como "era / ceramics"). */
export function dosRenglones(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  let mejor = 1, dif = Infinity;
  for (let k = 1; k < ps.length; k++) { const d = Math.abs(ps.slice(0, k).join(' ').length - ps.slice(k).join(' ').length); if (d < dif) { dif = d; mejor = k; } }
  return [ps.slice(0, mejor).join(' '), ps.slice(mejor).join(' ')];
}

/** Teléfono legible: los últimos 10 dígitos como +52 33 1234 5678 (Guadalajara, CDMX, Monterrey) o +52 343 432 0115. */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `+52 ${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `+52 ${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Portada: las dos fotos lado a lado con el nombre enorme encima; el menú (se pone al final) y el párrafo grande (h1). */
export function portadaEsmalte({ nombre, titular, subtitulo, fotos, img, enPortada }) {
  fotos.forEach((f) => enPortada.add(f.url));
  const [a, b] = dosRenglones(String(nombre).toLowerCase());
  const n = Math.max(a.length, b.length, 4);
  const figs = fotos.map((f, k) => `<figure>${img(f, { eager: k === 0 })}</figure>`).join('');
  return `<section class="sm-hero" id="inicio"><div class="sm-fotos f${fotos.length}">${figs}<p class="sm-marca" aria-hidden="true" style="--n:${n}"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}</p></div><!--sm-nav--><div class="sm-intro"><h1><b>${esc(nombre)}</b> — ${esc(titular)}</h1>${subtitulo ? `<p class="sm-sub">${esc(subtitulo)}</p>` : ''}</div></section>`;
}

/** Historia: etiqueta en versalitas, el texto en serif grande y las fotos sobre bloques de color, desfasadas. */
export function sobreEsmalte({ etiqueta, texto, fotos, img, pie }) {
  if (!texto) return '';
  const figs = fotos.map((f, k) => `<figure class="sm-bloque b${k}">${img(f)}</figure>`).join('');
  return `<section class="sm-sobre" id="sobre"><div class="sm-in"><h2 class="sm-eti">${esc(etiqueta)}</h2><div class="sm-sobre-txt">${parrafosHTML(texto, 'sm-grande')}</div>${figs ? `<div class="sm-collage f${fotos.length}">${figs}${pie ? `<p class="sm-eti sm-pie-foto">${esc(pie)}</p>` : ''}</div>` : ''}</div></section>`;
}

/** Catálogo como la lista de clientes: los nombres en itálica enorme separados por " / "; al pasar el mouse (o en
 *  celular, debajo de cada uno) sale su ficha con la foto, el detalle y el precio. */
export function serviciosEsmalte({ etiqueta, intro, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const f = fotos[k];
    const ficha = f || det || precio ? `<span class="sm-ficha${f ? '' : ' sin-foto'}">${f ? img(f) : ''}<span class="sm-ficha-txt">${det ? `<span>${esc(det)}</span>` : ''}${precio ? `<b>${esc(precio)}</b>` : ''}</span></span>` : '';
    return `<li><a class="sm-item"${waFoto({ nombre: g.nombre })}>${esc(g.nombre)}</a>${ficha}${k < grupos.length - 1 ? '<span class="sm-diag" aria-hidden="true">\u00A0/ </span>' : ''}</li>`;
  }).join('');
  return `<section class="sm-sv" id="servicios"><div class="sm-in"><h2 class="sm-eti">${esc(etiqueta)}</h2>${intro ? `<p class="sm-sv-intro">${esc(intro)}</p>` : ''}<ul class="sm-lista">${lis}</ul></div></section>`;
}

/** "Play & Process" como galería: bloque de la marca con la etiqueta, el título blanco y la foto ladeada; debajo, las
 *  demás fotos en renglones que se llenan. */
export function trabajoEsmalte({ etiqueta, titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const [ladeada, ...resto] = fotos;
  const pie = (x) => (x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : '');
  const figs = resto.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a>${pie(x)}</figure>`).join('');
  // Columnas por renglón: las que dejen el último renglón más lleno (los de abajo se estiran para llenarlo).
  const n = resto.length;
  const cols = n <= 4 ? Math.max(n, 1) : [3, 4].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  return `<section class="sm-tr" id="trabajo"><div class="sm-in"><div class="sm-tr-cab"><div><p class="sm-eti">${esc(etiqueta)}</p><h2 class="sm-titulo">${esc(titulo)}</h2>${texto ? `<p class="sm-ligera">${esc(texto)}</p>` : ''}</div><figure class="sm-ladeada"><a${waFoto(ladeada)}>${img(ladeada)}</a>${pie(ladeada)}</figure></div>${figs ? `<div class="sm-galeria c${cols}">${figs}</div>` : ''}</div></section>`;
}

/** Opiniones como la cita del proceso: itálica serif centrada; las demás, más chicas en dos columnas. */
export function resenasEsmalte({ etiqueta, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const [p, ...resto] = testimonios;
  const otras = resto.map((x) => `<blockquote><p>“${esc(x.texto)}”</p><cite class="sm-eti">${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="sm-cap">${img(x)}</figure>`).join('');
  return `<section class="sm-res" id="resenas"><div class="sm-in"><h2 class="sm-eti">${esc(etiqueta)}</h2>${p ? `<blockquote class="sm-cita"><p>“${esc(p.texto)}”</p><cite class="sm-eti">${esc(p.nombre || 'Cliente')}</cite></blockquote>` : ''}${otras ? `<div class="sm-otras">${otras}</div>` : ''}${caps ? `<div class="sm-caps">${caps}</div>` : ''}</div></section>`;
}

/** Proceso: el título en grotesca delgada grande y los pasos en columnas de texto chico, como la página del proceso. */
export function procesoEsmalte({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="sm-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="sm-proceso" id="proceso"><div class="sm-in"><h2 class="sm-ligera grande">${esc(titulo)}</h2><ol class="sm-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Cierre de color (con id de contacto): la etiqueta, la cuenta o el nombre grande, los datos en serif y el botón. */
export function contactoEsmalte({ titulo, nombre, cuenta, dir, horario, tel, wa, email, redes, cta }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [
    dir ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>` : '',
    horario ? esc(horario).replace(/;\s*/g, '<br>') : '',
    tel ? `<a${wa}>WhatsApp ${esc(telefono(tel))}</a>` : '',
    email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '',
  ].filter(Boolean).map((x) => `<p>${x}</p>`).join('');
  return `<section class="sm-contacto" id="contacto"><div class="sm-in"><p class="sm-eti">${esc(titulo)}</p><p class="sm-cuenta">${esc(cuenta)}</p><div class="sm-datos">${datos}</div>${redes.length ? `<p class="sm-redes">${redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('')}</p>` : ''}<p><a class="sm-boton"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** El menú chiquito centrado (uno con su punto: arriba el primero, abajo el último) y, en celular, "Menú". */
const menu = (navs, clase, activo) => {
  const links = navs.map(([id, t], k) => `<a href="#${id}"${k === activo ? ' class="on"' : ''}>${esc(t)}</a>`).join('');
  return `<nav class="sm-nav ${clase}" aria-label="Secciones"><div class="sm-links">${links}</div><details class="sm-menu"><summary>Menú</summary><div class="sm-panel"><a href="#inicio">Inicio</a>${navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</div></details></nav>`;
};

/** Barra: solo el monograma fijo arriba a la derecha (o el logo del cliente si lo hay). */
export function barraEsmalte({ nombre, logo }) {
  const marca = logo || `<span class="sm-ini" aria-hidden="true">${[...iniciales(nombre)].map((l) => `<span>${esc(l)}</span>`).join('')}</span>`;
  return `<header class="barra sm-barra"><a class="sm-mono${logo ? ' con-logo' : ''}" href="#inicio" aria-label="${esc(nombre)}, al inicio">${marca}</a></header>`;
}

export const JS_ESMALTE = `<script>(()=>{const h=document.querySelector('.sm-fotos'),m=document.querySelector('.sm-mono');if(h&&m&&'IntersectionObserver'in window){document.documentElement.classList.add('sm-js');new IntersectionObserver(([e])=>m.classList.toggle('ver',!e.isIntersecting),{rootMargin:'-40% 0px 0px 0px'}).observe(h);}if(m){const o='.sm-tr,.sm-contacto,.sm-pie';let t=0;const f=()=>{t=0;const r=m.getBoundingClientRect(),s=document.elementsFromPoint(r.left+r.width/2,r.top+r.height/2).find(e=>!m.contains(e)&&e!==m.parentNode&&e.closest('section,footer'));m.classList.toggle('claro',!!(s&&s.closest(o)))};addEventListener('scroll',()=>{if(!t)t=requestAnimationFrame(f)},{passive:true});f()}document.querySelectorAll('.sm-menu').forEach(d=>{d.querySelectorAll('.sm-panel a').forEach(a=>a.addEventListener('click',()=>{d.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')d.open=false});document.addEventListener('click',e=>{if(d.open&&!d.contains(e.target))d.open=false})})})();</script>`;

export function retocarEsmalte(html, o) {
  // El menú en el orden en que salen las secciones en la página.
  const pos = (id) => { const k = html.indexOf(`id="${id}"`); return k < 0 ? Infinity : k; };
  o = { ...o, navs: [...o.navs].sort((a, b) => pos(a[0]) - pos(b[0])) };
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraEsmalte(o))
    .replace('<!--sm-nav-->', () => menu(o.navs, 'arriba', 0))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="sm-pie">${menu(o.navs, 'abajo', o.navs.length - 1)}<p class="sm-legal">${dentro}</p></footer>`);
}

export const CSS_ESMALTE = `
body.l-esmalte{--sm-crema:#F9F7F0;--sm-tinta:#1E1E1C;--sm-marca:var(--banda);--sm-liga:var(--p);--sm-topo:color-mix(in srgb,var(--banda) 16%,#D3C0AE);--sm-salmon:color-mix(in srgb,var(--banda) 22%,#F0CDB8);--sm-gris:#D8D5CA;--sm-salvia:color-mix(in srgb,var(--banda) 8%,#A3BCB8);background:var(--sm-crema);color:var(--sm-tinta);font-family:'Cormorant Garamond',Georgia,serif;font-size:21px;line-height:1.4}
body.l-esmalte h1,body.l-esmalte h2,body.l-esmalte h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:400;letter-spacing:0;text-transform:none;color:inherit;line-height:1.2}
body.l-esmalte img,body.l-esmalte figure{border-radius:0}
.sm-in{max-width:1180px;margin:0 auto;padding:0 clamp(16px,4vw,60px)}
body.l-esmalte .sm-eti{font:500 11px/1.4 Jost,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;margin:0 0 18px}
.sm-grande{font:400 clamp(26px,3.1vw,44px)/1.32 'Cormorant Garamond',Georgia,serif;margin:0 0 .6em}
.sm-ligera{font:300 clamp(18px,1.5vw,21px)/1.55 Jost,system-ui,sans-serif;margin:0;max-width:30em}
body.l-esmalte .sm-ligera.grande{font-size:clamp(24px,2.4vw,34px);line-height:1.4;max-width:22em;font-family:Jost,system-ui,sans-serif;font-weight:300}
/* monograma */
body.l-esmalte .sm-barra{position:fixed;top:clamp(16px,3vw,44px);right:clamp(16px,2.6vw,40px);left:auto;z-index:60;background:none;border:0;box-shadow:none;backdrop-filter:none;padding:0;height:auto;width:auto}
.sm-mono{display:block;color:var(--sm-tinta);text-decoration:none;transition:opacity .4s}
.sm-mono.claro{color:#FFFFFF}
.sm-js .sm-mono:not(.ver){opacity:0;pointer-events:none}
.sm-ini{display:flex;font:300 clamp(48px,5.4vw,78px)/.9 Jost,system-ui,sans-serif;letter-spacing:-.02em}
.sm-ini span{position:relative}
.sm-ini span:first-child::before{content:"";position:absolute;left:-.12em;right:.18em;top:52%;height:.075em;background:currentColor}
.sm-mono.con-logo img{max-height:64px;max-width:150px;width:auto}
/* portada */
.sm-fotos{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));height:100vh;height:100svh;min-height:520px;max-height:1000px;overflow:hidden;background:var(--sm-topo)}
.sm-fotos.f1{grid-template-columns:minmax(0,1fr)}
.sm-fotos.f0{height:auto;min-height:60vh}
body.l-esmalte .sm-fotos figure{margin:0;overflow:hidden}
.sm-fotos img{width:100%;height:100%;object-fit:cover}
.sm-fotos::after{content:"";position:absolute;inset:0;background:rgba(20,16,12,.16);pointer-events:none}
.sm-fotos.f0::after{display:none}
.sm-marca{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:center;align-items:center;margin:0;color:#FFFFFF;font:300 min(12vw,calc(88vw / (var(--n) * .52)))/.98 Jost,system-ui,sans-serif;letter-spacing:-.01em;white-space:nowrap;text-shadow:0 2px 30px rgba(0,0,0,.18)}
.sm-fotos.f0 .sm-marca{position:relative;inset:auto;padding:12vh 0;color:var(--sm-tinta);text-shadow:none}
.sm-marca span:first-child{transform:translateX(-.35em)}
.sm-marca span:last-child:not(:first-child){transform:translateX(.25em)}
/* menú chiquito */
.sm-nav{position:relative;display:flex;justify-content:center;padding:28px 16px}
.sm-links{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 26px}
body.l-esmalte .sm-links a{position:relative;font:500 11.5px/1.4 Jost,system-ui,sans-serif;color:var(--sm-tinta);text-decoration:none;letter-spacing:.02em;padding:6px 0}
.sm-links a.on{transform:translateY(-8px)}
.sm-links a.on::after{content:"";position:absolute;left:50%;top:calc(100% + 2px);width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:currentColor}
.sm-links a:hover{text-decoration:underline;text-underline-offset:4px}
body.l-esmalte .sm-menu{display:none;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.sm-menu summary{list-style:none;cursor:pointer;font:500 12px/1 Jost,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.1em;padding:14px 18px;margin:0!important;border:1px solid currentColor;border-radius:40px}
.sm-menu summary::-webkit-details-marker{display:none}
body.l-esmalte .sm-menu summary::after{display:none}
.sm-panel{position:absolute;left:16px;right:16px;top:calc(100% - 8px);z-index:20;display:flex;flex-direction:column;align-items:center;padding:16px 0 22px;background:var(--sm-crema);color:var(--sm-tinta);box-shadow:0 18px 40px rgba(0,0,0,.14)}
body.l-esmalte .sm-panel a{font:italic 400 28px/1.3 'Cormorant Garamond',Georgia,serif;color:var(--sm-tinta);text-decoration:none;padding:5px 0}
/* párrafo grande de la portada */
.sm-intro{max-width:1180px;margin:0 auto;padding:clamp(30px,5vw,70px) clamp(16px,4vw,60px) clamp(60px,7vw,110px)}
body.l-esmalte .sm-intro h1{font:400 clamp(30px,3.3vw,47px)/1.3 'Cormorant Garamond',Georgia,serif;max-width:21em;margin:0 0 0 clamp(0px,12vw,170px)}
.sm-intro h1 b{font:500 .9em/1 Jost,system-ui,sans-serif;letter-spacing:-.01em}
.sm-sub{font:300 clamp(16px,1.3vw,19px)/1.5 Jost,system-ui,sans-serif;margin:22px 0 0 clamp(0px,12vw,170px);max-width:34em}
/* historia */
.sm-sobre{padding:0 0 clamp(70px,8vw,130px)}
body.l-esmalte .sm-sobre .sm-eti,.sm-sobre-txt{margin-left:clamp(0px,12vw,170px)}
.sm-sobre-txt{max-width:22em}
.sm-sobre-txt .sm-grande{font-size:clamp(24px,2.5vw,36px)}
.sm-collage{position:relative;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));margin-top:clamp(50px,6vw,90px)}
body.l-esmalte .sm-bloque{margin:0;padding:clamp(18px,3vw,46px) clamp(18px,3vw,46px) 0;display:flex;align-items:flex-end;justify-content:center}
.sm-bloque img{width:100%;aspect-ratio:4/5;object-fit:cover}
.sm-bloque.b0{grid-column:6/12;grid-row:1;background:var(--sm-salvia)}
.sm-bloque.b1{grid-column:2/7;grid-row:1;align-self:end;margin-bottom:-60px!important;background:var(--sm-topo);z-index:1}
.sm-bloque.b1 img{aspect-ratio:1}
.sm-collage.f1 .sm-bloque.b0{grid-column:4/10}
.sm-pie-foto{grid-column:6/12;grid-row:2;text-align:right;padding-top:14px}
.sm-collage.f1 .sm-pie-foto{grid-column:4/10}
/* catálogo en lista */
.sm-sv{background:var(--sm-topo);padding:clamp(70px,8vw,120px) 0}
.sm-sv .sm-eti{text-align:center}
.sm-sv-intro{font:300 clamp(17px,1.4vw,20px)/1.5 Jost,system-ui,sans-serif;text-align:center;max-width:34em;margin:0 auto 34px}
.sm-lista{list-style:none;margin:0 auto;padding:0;max-width:980px;text-align:center;font:italic 400 clamp(34px,4.4vw,62px)/1.62 'Cormorant Garamond',Georgia,serif}
.sm-lista li{display:inline;position:relative}
body.l-esmalte .sm-item{color:var(--sm-tinta);text-decoration:underline;text-decoration-color:var(--sm-marca);text-decoration-thickness:1px;text-underline-offset:.22em}
.sm-item:hover{text-decoration-thickness:2px}
@media (min-width:761px) and (hover:hover){.sm-item{white-space:nowrap}}
.sm-ficha{position:absolute;left:50%;top:50%;z-index:5;width:min(300px,70vw);transform:translate(-50%,-46%);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .3s,transform .4s,visibility .3s;display:flex;flex-direction:column;background:var(--sm-crema);box-shadow:0 24px 50px rgba(0,0,0,.2);text-align:left}
.sm-ficha img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover}
.sm-ficha-txt{display:flex;flex-direction:column;gap:4px;padding:12px 14px 14px;font:400 15px/1.4 Jost,system-ui,sans-serif;font-style:normal}
.sm-ficha-txt b{font-weight:500}
.sm-lista li:hover .sm-ficha,.sm-lista li:focus-within .sm-ficha{opacity:1;visibility:visible;transform:translate(-50%,-50%)}
/* galería */
.sm-tr{background:var(--sm-marca);color:#FFFFFF;padding:clamp(70px,8vw,120px) 0}
.sm-tr-cab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.8fr);gap:clamp(30px,5vw,80px);align-items:center;margin-bottom:clamp(60px,7vw,110px)}
body.l-esmalte .sm-titulo{font:500 clamp(38px,4.6vw,66px)/1.08 Jost,system-ui,sans-serif;letter-spacing:-.01em;margin:0 0 24px;color:#FFFFFF}
.sm-tr .sm-ligera{color:rgba(255,255,255,.92)}
body.l-esmalte .sm-ladeada{margin:0;transform:rotate(9deg);box-shadow:0 30px 60px rgba(0,0,0,.25);max-width:420px;justify-self:center}
.sm-ladeada img{width:100%;aspect-ratio:4/5;object-fit:cover}
.sm-ladeada figcaption{position:absolute;left:12px;bottom:10px;color:#FFFFFF;font:500 12px/1.3 Jost,sans-serif;text-shadow:0 1px 8px rgba(0,0,0,.5)}
.sm-galeria{--k:3;display:flex;flex-wrap:wrap;gap:10px}
.sm-galeria.c1{--k:1}.sm-galeria.c2{--k:2}.sm-galeria.c4{--k:4}
body.l-esmalte .sm-galeria figure{position:relative;flex:1 1 calc((100% - (var(--k) - 1) * 10px) / var(--k));margin:0;height:clamp(300px,30vw,440px);overflow:hidden}
.sm-galeria a{display:block;height:100%}
.sm-galeria img{width:100%;height:100%;object-fit:cover;transition:transform .8s}
.sm-galeria a:hover img{transform:scale(1.03)}
.sm-galeria figcaption{position:absolute;left:0;right:0;bottom:0;padding:26px 12px 10px;background:linear-gradient(transparent,rgba(0,0,0,.5));color:#FFFFFF;font:500 13px/1.3 Jost,sans-serif}
/* opiniones */
.sm-res{background:var(--sm-salmon);padding:clamp(70px,8vw,120px) 0;text-align:center}
body.l-esmalte .sm-res blockquote{margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.sm-cita p{font:italic 400 clamp(28px,3vw,42px)/1.3 'Cormorant Garamond',Georgia,serif;max-width:22em;margin:0 auto 20px}
body.l-esmalte .sm-res cite{display:block;font-style:normal}
.sm-otras{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px 60px;max-width:900px;margin:50px auto 0}
.sm-otras p{font:italic 400 clamp(20px,1.7vw,24px)/1.4 'Cormorant Garamond',Georgia,serif;margin:0 0 10px}
.sm-caps{display:flex;flex-wrap:wrap;justify-content:center;gap:20px;margin-top:40px}
.sm-cap{margin:0}.sm-cap img{max-width:340px;width:100%;height:auto}
/* proceso */
.sm-proceso{background:var(--sm-gris);padding:clamp(70px,8vw,120px) 0}
body.l-esmalte .sm-proceso h2{margin:0 0 clamp(40px,5vw,70px)}
.sm-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px}
.sm-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.sm-pasos li:nth-child(even){margin-top:50px}
.sm-num{display:block;font:500 11px/1 Jost,sans-serif;letter-spacing:.08em;margin-bottom:14px}
body.l-esmalte .sm-pasos h3{font:italic 400 clamp(24px,2.1vw,30px)/1.2 'Cormorant Garamond',Georgia,serif;margin:0 0 10px}
.sm-pasos p{font:300 15px/1.6 Jost,system-ui,sans-serif;margin:0;max-width:20em}
/* preguntas */
body.l-esmalte #faq{padding:clamp(70px,8vw,120px) 0}
body.l-esmalte #faq .wrap{max-width:1180px;padding:0 clamp(16px,4vw,60px)}
body.l-esmalte #faq h2{font:500 11px/1.4 Jost,sans-serif;text-transform:uppercase;letter-spacing:.08em;margin:0 0 18px}
body.l-esmalte #faq details{border:0;border-top:1px solid rgba(30,30,28,.25);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-esmalte #faq details:last-of-type{border-bottom:1px solid rgba(30,30,28,.25)}
body.l-esmalte #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:baseline;padding:18px 0;font:italic 400 clamp(24px,2.2vw,32px)/1.25 'Cormorant Garamond',Georgia,serif;color:var(--sm-tinta);cursor:pointer;list-style:none}
body.l-esmalte #faq summary::-webkit-details-marker{display:none}
body.l-esmalte #faq summary::after{content:"+";font:300 22px/1 Jost,sans-serif;color:var(--sm-liga);transition:transform .25s}
body.l-esmalte #faq details[open] summary::after{transform:rotate(45deg)}
body.l-esmalte #faq details p{font:300 17px/1.6 Jost,system-ui,sans-serif;color:var(--sm-tinta);margin:0;padding:0 0 20px;max-width:40em}
body.l-esmalte .g-eq{margin-bottom:60px}
/* cierre */
.sm-contacto{background:var(--sm-marca);color:#FFFFFF;padding:clamp(80px,9vw,140px) 0 clamp(30px,4vw,50px)}
.sm-contacto a{color:#FFFFFF;text-decoration:none}
.sm-contacto a:hover{text-decoration:underline;text-underline-offset:4px}
.sm-cuenta{font:500 clamp(34px,4.4vw,62px)/1.1 Jost,system-ui,sans-serif;letter-spacing:-.01em;margin:0 0 34px;overflow-wrap:anywhere}
.sm-datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px 40px;max-width:900px}
.sm-datos p{font:400 clamp(20px,1.7vw,24px)/1.35 'Cormorant Garamond',Georgia,serif;margin:0}
.sm-redes{display:flex;flex-wrap:wrap;gap:8px 24px;margin:30px 0 0;font:500 12px/1.4 Jost,sans-serif;text-transform:uppercase;letter-spacing:.08em}
body.l-esmalte .sm-boton{display:inline-block;margin-top:34px;padding:16px 30px;border-radius:40px;background:#FFFFFF;color:var(--sm-tinta);font:500 13px/1 Jost,sans-serif;text-transform:uppercase;letter-spacing:.1em;text-decoration:none;white-space:nowrap}
.sm-boton:hover{background:var(--sm-crema)}
body.l-esmalte .sm-pie{margin:0;border:0;background:var(--sm-marca);color:#FFFFFF;padding:10px 0 90px;text-align:center}
.sm-pie .sm-links a{color:#FFFFFF}
.sm-pie .sm-panel{top:auto;bottom:calc(100% - 8px)}
.sm-legal{font:300 13px/1.5 Jost,sans-serif;margin:6px 16px 0;opacity:.8}
body.l-esmalte .sm-pie a{background:none;border:0;padding:0;min-height:0;margin:0;color:#FFFFFF}
body.l-esmalte .sm-pie .sm-panel a{color:var(--sm-tinta);padding:5px 0}
body.l-esmalte .sm-pie p a:not(.pie-logo){color:inherit;text-decoration:underline}
body.l-esmalte .wa{background:var(--sm-marca)}
@media (prefers-reduced-motion:reduce){.sm-mono,.sm-ficha,.sm-galeria img,body.l-esmalte #faq summary::after{transition:none}}
@media (max-width:900px){
  .sm-tr-cab{grid-template-columns:minmax(0,1fr)}
  body.l-esmalte .sm-ladeada{max-width:300px;transform:rotate(7deg)}
  .sm-pasos,.sm-pasos.n4{grid-template-columns:minmax(0,1fr);gap:28px}
  .sm-pasos li:nth-child(even){margin-top:0}
  .sm-otras{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:760px),(hover:none){
  .sm-lista{font-size:clamp(32px,8vw,44px);line-height:1.25;text-align:left;max-width:640px}
  .sm-lista li{display:block;padding:14px 0;border-bottom:1px solid rgba(30,30,28,.18)}
  .sm-diag{display:none}
  .sm-ficha{position:static;transform:none;opacity:1;visibility:visible;width:auto;flex-direction:row;align-items:flex-start;gap:14px;background:none;box-shadow:none;margin-top:10px}
  .sm-ficha img{width:84px;flex:0 0 84px}
  .sm-ficha-txt{padding:0}
  .sm-lista li:hover .sm-ficha,.sm-lista li:focus-within .sm-ficha{transform:none}
}
@media (max-width:760px){
  .sm-links{display:none}
  body.l-esmalte .sm-menu{display:block}
  .sm-fotos{height:78vh;height:78svh;min-height:460px}
  body.l-esmalte .sm-intro h1,.sm-sub,body.l-esmalte .sm-sobre .sm-eti,.sm-sobre-txt{margin-left:0}
  .sm-collage{grid-template-columns:repeat(6,minmax(0,1fr))}
  .sm-bloque.b0,.sm-collage.f1 .sm-bloque.b0{grid-column:2/7}
  .sm-bloque.b1{grid-column:1/4;margin-bottom:-40px!important}
  .sm-pie-foto,.sm-collage.f1 .sm-pie-foto{grid-column:1/7}
  .sm-collage.f2 .sm-pie-foto{padding-top:54px}
  .sm-galeria.c3,.sm-galeria.c4{--k:2}
  body.l-esmalte .sm-galeria figure{height:clamp(220px,62vw,420px)}
  .sm-mono .sm-ini{font-size:36px}
  .sm-marca{font-size:min(19vw,calc(88vw / (var(--n) * .52)))}
}
`;
