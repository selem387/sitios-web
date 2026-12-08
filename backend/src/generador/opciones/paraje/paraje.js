// Opción BX "Paraje" (8-dic-2026). Única referencia: faulknerarchitects.com (despacho de arquitectura en California).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco con una sola tinta gris cálido (#7A726A) y una grotesca suiza ligera (Söhne): una frase de 22 px de peso 300 y
//    todo lo demás en 12 px; los nombres de proyecto en mayúsculas con poco espaciado. Mucho aire.
// 2. Portada: una foto a pantalla completa (un interior que mira al paisaje) con el nombre en mayúsculas espaciadas
//    centrado arriba y tres rayitas a la derecha.
// 3. Una sola frase centrada que presenta al despacho.
// 4. Proyectos: fotos verticales chicas en tres columnas con mucho espacio entre ellas; el nombre en mayúsculas aparece
//    debajo al pasar el mouse. "VIEW ALL PROJECTS" centrado y chico.
// 5. Pie: ligas chicas a la izquierda (Contact, Instagram…) y © a la derecha.
// Letra: Söhne → Inter (300/400).
// Como el modelo casi no tiene más, servicios, quiénes somos, opiniones, proceso y preguntas siguen el mismo lenguaje:
// textos centrados, mayúsculas chicas y la frase de 22 px. La marca tiñe el gris cálido de la tinta.
//
// Técnica: CSS nativo; un script corto abre y cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BX = { titulos: 'Inter', cuerpo: 'Inter', ui: 'Inter', estilo: 'minimalista' };
export const URL_FUENTES_BX = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 415 152 7708 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Columnas de la cuadrícula de proyectos: tres, salvo que con dos o cuatro no quede ninguna sola en su renglón. */
export function columnas(n) {
  if (n <= 3) return Math.max(1, n);
  if (n % 3 === 1) return n % 4 === 0 || n % 4 >= 2 ? 4 : 2;
  return 3;
}

/** Portada: la foto a pantalla completa, sin texto encima (el nombre va en la barra). */
export function portadaParaje({ nombre, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="pj-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="pj-hero-foto">${img(foto, { eager: true })}</figure>` : `<p class="pj-hero-nombre">${esc(nombre)}</p>`}</section>`;
}

/** La frase centrada (h1) y, debajo, la cuadrícula de proyectos chicos con su nombre al pasar el mouse. */
export function trabajoParaje({ titular, titulo, fotos, img, waFoto, wa, cta }) {
  const n = fotos.length;
  const figs = fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}<figcaption>${esc(x.tipo === 'foto_producto' && x.nombre ? x.nombre : titulo)}</figcaption></a></figure>`).join('');
  return `<section class="pj-trabajo" id="trabajo"><div class="pj-in"><h1 class="pj-frase">${esc(titular)}</h1>${n ? `<h2 class="pj-sr">${esc(titulo)}</h2><div class="pj-rejilla c${columnas(n)}">${figs}</div>` : ''}<p class="pj-centro"><a class="pj-mini"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Servicios: el título en mayúsculas chicas y cada servicio centrado (nombre, detalle y precio). */
export function serviciosParaje({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="pj-precio">${esc(precio)}</p>` : ''}<a class="pj-mini"${waFoto({ nombre: g.nombre })}>Preguntar</a></li>`;
  }).join('');
  return `<section class="pj-sv" id="servicios"><div class="pj-in"><h2 class="pj-eti">${esc(titulo)}</h2>${texto ? `<p class="pj-frase chica">${esc(texto)}</p>` : ''}<ul class="pj-servicios n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Quiénes somos: una foto vertical chica al centro, el título en mayúsculas chicas y el texto centrado. */
export function sobreParaje({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  return `<section class="pj-sobre" id="sobre"><div class="pj-in pj-centro">${foto ? `<figure class="pj-retrato">${img(foto)}</figure>` : ''}<h2 class="pj-eti">${esc(titulo)}</h2>${parrafosHTML(texto, 'pj-p')}${firma ? `<p class="pj-eti pj-firma">${esc(firma)}</p>` : ''}</div></section>`;
}

/** Opiniones: citas centradas con la frase de 22 px y el nombre en mayúsculas chicas. */
export function resenasParaje({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="pj-op"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="pj-op pj-cap">${img(x)}</figure>`).join('');
  return `<section class="pj-res" id="resenas"><div class="pj-in pj-centro"><h2 class="pj-eti">${esc(titulo)}</h2>${tjs}${caps}</div></section>`;
}

/** Proceso: columnas centradas con el número chico. */
export function procesoParaje({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span>${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="pj-proceso" id="proceso"><div class="pj-in"><h2 class="pj-eti pj-centro">${esc(titulo)}</h2><ol class="pj-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Contacto: los datos centrados en mayúsculas chicas, la liga y la foto ancha chica. */
export function contactoParaje({ titulo, nombre, dir, horario, tel, wa, email, cta, foto, img }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [dir ? `<p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '', tel ? `<p><a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''].join('');
  return `<section class="pj-contacto" id="contacto"><div class="pj-in pj-centro">${foto ? `<figure class="pj-ancha">${img(foto)}</figure>` : ''}<h2 class="pj-eti">${esc(titulo)}</h2><div class="pj-datos">${datos}</div><p><a class="pj-mini"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Barra sobre la foto: el nombre en mayúsculas espaciadas y tres rayitas que abren el menú. */
export function barraParaje({ nombre, logoHTML, navs, wa, cta }) {
  const logo = /<img/.test(logoHTML || '') ? `<span class="pj-logo-img">${logoHTML}</span>` : `<b>${esc(nombre)}</b>`;
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra pj-barra"><div class="pj-barra-in"><a class="pj-logo" href="#inicio">${logo}</a><details class="pj-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="pj-panel">${links}<a ${wa.trim()}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie: ligas chicas a la izquierda y © a la derecha. */
export function pieParaje({ navs, dentro }) {
  return `<footer class="pj-pie"><div class="pj-in"><nav aria-label="Secciones">${navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav><p>${dentro}</p></div></footer>`;
}

export const JS_PARAJE = `<script>(()=>{const b=document.querySelector('.pj-barra');if(!b)return;const m=b.querySelector('.pj-menu');m.querySelectorAll('.pj-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false});
const h=document.querySelector('.pj-hero');const ver=()=>b.classList.toggle('llena',!h||h.getBoundingClientRect().bottom<70);addEventListener('scroll',ver,{passive:true});ver()})();</script>`;

export function retocarParaje(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraParaje(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieParaje({ navs: o.navs, dentro }));
}

export const CSS_PARAJE = `
body.l-paraje{--pj-tinta:color-mix(in srgb,var(--p) 30%,#7A726A);--pj-linea:#E6E2DD;background:#FFFFFF;color:var(--pj-tinta);font-family:'Inter',system-ui,sans-serif;font-weight:300;font-size:13px;line-height:1.6;letter-spacing:.02em}
body.l-paraje h1,body.l-paraje h2,body.l-paraje h3{font-family:'Inter',system-ui,sans-serif;font-weight:300;letter-spacing:.02em;text-transform:none;color:var(--pj-tinta);line-height:1.4}
body.l-paraje img,body.l-paraje figure{border-radius:0}
.pj-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,3vw,40px)}
.pj-centro{text-align:center}
.pj-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
body.l-paraje .pj-eti{font:400 12px/1.5 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;margin:0 0 26px}
body.l-paraje .pj-frase{font:300 clamp(18px,1.55vw,22px)/1.45 'Inter',sans-serif;letter-spacing:.02em;text-align:center;max-width:36em;margin:0 auto clamp(60px,6vw,90px)}
body.l-paraje .pj-frase.chica{font-size:clamp(16px,1.3vw,18px);margin-bottom:clamp(40px,4vw,60px)}
.pj-p{font:300 15px/1.75 'Inter',sans-serif;max-width:36em;margin:0 auto 1em}
.pj-mini{display:inline-flex;align-items:center;min-height:40px;font:400 12px/1.4 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--pj-tinta);text-decoration:none;border-bottom:1px solid transparent;transition:border-color .3s}
.pj-mini:hover{border-bottom-color:currentColor}
/* barra */
body.l-paraje .pj-barra{position:fixed;top:0;left:0;right:0;z-index:50;background:transparent;backdrop-filter:none;border:0;box-shadow:none;transition:background-color .35s}
body.l-paraje .pj-barra.llena{background:rgba(255,255,255,.96)}
.pj-barra-in{position:relative;display:flex;align-items:center;justify-content:center;height:56px;padding:0 clamp(16px,3vw,40px)}
.pj-logo{color:#FFFFFF;text-decoration:none;max-width:calc(100% - 110px);transition:color .35s}
.pj-logo b{display:block;font:400 clamp(14px,1.2vw,17px)/1 'Inter',sans-serif;letter-spacing:.09em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pj-logo-img .logo{height:34px;width:auto;max-width:200px}
.pj-barra.llena .pj-logo{color:var(--pj-tinta)}
body.l-paraje .pj-menu{position:absolute;right:clamp(10px,2.4vw,34px);top:6px;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.pj-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:4px;width:44px;height:44px;padding:0 13px}
.pj-menu summary::-webkit-details-marker{display:none}
body.l-paraje .pj-menu summary::after{display:none}
.pj-menu summary span{display:block;height:1px;background:#FFFFFF;transition:transform .3s,opacity .3s,background-color .35s}
.pj-barra.llena .pj-menu summary span,.pj-menu[open] summary span{background:var(--pj-tinta)}
.pj-menu[open] summary span:nth-child(1){transform:translateY(5px) rotate(45deg)}
.pj-menu[open] summary span:nth-child(2){opacity:0}
.pj-menu[open] summary span:nth-child(3){transform:translateY(-5px) rotate(-45deg)}
body.l-paraje .pj-barra .pj-panel{position:absolute;right:0;top:calc(100% + 6px);min-width:240px;background:#FFFFFF;box-shadow:0 10px 30px rgba(0,0,0,.08);padding:14px 22px 18px;display:flex;flex-direction:column;text-align:right}
body.l-paraje .pj-panel a{font:400 12px/1.4 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--pj-tinta);text-decoration:none;padding:10px 0}
body.l-paraje .pj-panel a:hover{color:#2B2724}
/* portada */
.pj-hero{position:relative;height:100vh;height:100svh;min-height:480px;background:#5A544E;overflow:hidden}
body.l-paraje .pj-hero-foto{position:absolute;inset:0;margin:0}
.pj-hero-foto img{width:100%;height:100%;object-fit:cover}
.pj-hero-foto::after{content:"";position:absolute;inset:0 0 auto;height:120px;background:linear-gradient(rgba(0,0,0,.3),transparent)}
.pj-hero.sin-foto{display:grid;place-items:center;background:#F4F1ED}
.pj-hero-nombre{font:300 clamp(24px,3vw,40px)/1.2 'Inter',sans-serif;letter-spacing:.09em;text-transform:uppercase;margin:0;padding:0 16px;text-align:center}
/* frase y proyectos */
.pj-trabajo{padding:clamp(60px,6vw,90px) 0 clamp(70px,7vw,110px)}
.pj-rejilla{--g:clamp(30px,9vw,140px);--c:3;display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(30px,4vw,60px) var(--g);max-width:1180px;margin:0 auto}
.pj-rejilla.c1{--c:1;max-width:320px}.pj-rejilla.c2{--c:2;max-width:760px}.pj-rejilla.c4{--c:4;--g:clamp(24px,5vw,80px)}
body.l-paraje .pj-rejilla figure{margin:0;flex:0 0 calc((100% - (var(--c) - 1) * var(--g)) / var(--c));min-width:0}
.pj-rejilla a{display:block;color:var(--pj-tinta);text-decoration:none}
.pj-rejilla img{width:100%;aspect-ratio:4/5;object-fit:cover;transition:opacity .4s}
.pj-rejilla a:hover img{opacity:.88}
.pj-rejilla figcaption{font:400 12px/1.4 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;text-align:center;padding-top:12px;opacity:0;transition:opacity .35s}
.pj-rejilla a:hover figcaption,.pj-rejilla a:focus-visible figcaption{opacity:1}
@media (hover:none){.pj-rejilla figcaption{opacity:1}}
.pj-trabajo .pj-centro{margin:clamp(40px,4vw,60px) 0 0}
/* servicios */
.pj-sv{padding:clamp(40px,4vw,60px) 0 clamp(70px,7vw,110px);border-top:1px solid var(--pj-linea)}
.pj-sv .pj-eti{text-align:center;margin-top:clamp(30px,3vw,50px)}
.pj-servicios{list-style:none;margin:0 auto;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(40px,4vw,60px) clamp(30px,4vw,60px);max-width:1000px;text-align:center}
.pj-servicios.n1{grid-template-columns:minmax(0,1fr);max-width:420px}.pj-servicios.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:720px}
body.l-paraje .pj-servicios h3{font:400 12px/1.5 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;margin:0 0 10px;color:#2B2724}
.pj-servicios p{font:300 14px/1.7 'Inter',sans-serif;margin:0 0 6px}
.pj-servicios .pj-precio{color:#2B2724}
/* quiénes somos */
.pj-sobre{padding:clamp(70px,7vw,110px) 0;border-top:1px solid var(--pj-linea)}
body.l-paraje .pj-retrato{margin:0 auto 40px;width:min(300px,70%)}
.pj-retrato img{width:100%;aspect-ratio:4/5;object-fit:cover}
.pj-firma{margin-top:26px!important}
/* opiniones */
.pj-res{padding:clamp(70px,7vw,110px) 0;border-top:1px solid var(--pj-linea)}
body.l-paraje .pj-op{margin:0 auto clamp(40px,4vw,60px);max-width:40em;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
body.l-paraje .pj-op p{font:300 clamp(17px,1.45vw,21px)/1.5 'Inter',sans-serif;color:var(--pj-tinta);margin:0 0 14px}
body.l-paraje .pj-op cite{font:400 12px/1.4 'Inter',sans-serif;font-style:normal;letter-spacing:.07em;text-transform:uppercase;color:var(--pj-tinta)}
.pj-cap img{width:100%;height:auto}
/* proceso */
.pj-proceso{padding:clamp(70px,7vw,110px) 0;border-top:1px solid var(--pj-linea)}
.pj-pasos{list-style:none;margin:0 auto;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,4vw,60px);max-width:1000px;text-align:center}
.pj-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.pj-pasos span{display:block;font:400 12px/1 'Inter',sans-serif;letter-spacing:.07em;margin-bottom:12px}
body.l-paraje .pj-pasos h3{font:400 12px/1.5 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;color:#2B2724;margin:0 0 8px}
.pj-pasos p{font:300 14px/1.7 'Inter',sans-serif;margin:0}
/* preguntas */
body.l-paraje #faq{padding:clamp(70px,7vw,110px) 0;border-top:1px solid var(--pj-linea)}
body.l-paraje #faq .wrap{max-width:760px}
body.l-paraje #faq h2{font:400 12px/1.5 'Inter',sans-serif;letter-spacing:.07em;text-transform:uppercase;text-align:center;margin:0 0 30px}
body.l-paraje #faq details{border:0;border-bottom:1px solid var(--pj-linea);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-paraje #faq details:first-of-type{border-top:1px solid var(--pj-linea)}
body.l-paraje #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:center;padding:16px 0;font:300 15px/1.5 'Inter',sans-serif;color:#2B2724;cursor:pointer;list-style:none}
body.l-paraje #faq summary::-webkit-details-marker{display:none}
body.l-paraje #faq summary::after{content:"+";font:300 18px/1 'Inter',sans-serif;color:var(--pj-tinta);transition:transform .3s}
body.l-paraje #faq details[open] summary::after{transform:rotate(45deg)}
body.l-paraje #faq details p{font:300 14px/1.7 'Inter',sans-serif;color:var(--pj-tinta);margin:0;padding:0 0 18px}
/* equipo y video */
body.l-paraje .g-eq{max-width:960px;margin:0 auto 60px}
/* contacto */
.pj-contacto{padding:clamp(70px,7vw,110px) 0 clamp(50px,5vw,80px);border-top:1px solid var(--pj-linea)}
body.l-paraje .pj-ancha{margin:0 auto 50px;max-width:620px}
.pj-ancha img{width:100%;aspect-ratio:3/2;object-fit:cover}
.pj-datos p{font:300 14px/1.7 'Inter',sans-serif;margin:0 0 6px;overflow-wrap:anywhere}
.pj-datos a{color:var(--pj-tinta);text-decoration:none}
.pj-datos a:hover{text-decoration:underline}
/* pie */
body.l-paraje .pj-pie{margin:0;border:0;background:#FFFFFF;color:var(--pj-tinta);padding:20px 0 90px;text-align:left}
.pj-pie .pj-in{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;max-width:none}
.pj-pie nav{display:flex;flex-wrap:wrap;gap:4px 22px}
body.l-paraje .pj-pie nav a{font:400 12px/1.4 'Inter',sans-serif;color:var(--pj-tinta);text-decoration:none;padding:6px 0;min-height:0;margin:0;background:none;border:0}
body.l-paraje .pj-pie nav a:hover{text-decoration:underline}
.pj-pie p{margin:0;font:400 12px/1.4 'Inter',sans-serif}
body.l-paraje .pj-pie p a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-paraje .wa{background:#5A544E}
@media (prefers-reduced-motion:reduce){body.l-paraje .pj-barra,.pj-logo,.pj-menu summary span,.pj-rejilla img,.pj-rejilla figcaption,.pj-mini,body.l-paraje #faq summary::after{transition:none}}
@media (max-width:760px){
  .pj-rejilla.c3,.pj-rejilla.c4{--c:2;--g:24px}
  .pj-servicios,.pj-servicios.n2,.pj-pasos,.pj-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .pj-pie .pj-in{flex-direction:column;align-items:flex-start}
}
`;
