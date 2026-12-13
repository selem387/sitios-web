// Opción AA "Refugio" (7-dic-2026). Única referencia: kereliott.com (One Page Love, alojamiento).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Fondo crema (#F3F1E6) y tinta verde casi negra (#1F2926); una sola familia de letra humanista con remates suaves.
// 2. Barra mínima: el nombre chico a la izquierda y un botón oscuro y pequeño ("Booking") fijo a la derecha.
// 3. Portada: una frase de dos renglones arriba a la izquierda y, abajo, el nombre gigante de lado a lado; la foto
//    principal asoma bajo el nombre y sigue a todo lo ancho al bajar.
// 4. Párrafos grandes (unos 30 px) en lugar de títulos: la historia de la casa y la zona.
// 5. Fotos sueltas a distintas alturas y anchos, alternando izquierda y derecha, con un pie diminuto debajo.
// 6. Una banda un tono más oscura con una sola foto centrada y flechas finas a los lados (carrusel).
// 7. Cierre en texto grande: "Para reservar, escríbenos…" con los enlaces subrayados; pie de una línea.
// Letra: Marcellus (sustituye a Trust en el nombre gigante) y Alegreya Sans para los textos.
//
// Técnica: CSS nativo (rejilla de 12 columnas para las fotos sueltas y scroll-snap para el carrusel; las flechas
// solo desplazan la tira). Sin librerías. Con "reducir movimiento" el desplazamiento es instantáneo.
import { esc } from '../../kit/utiles.js';

export const PAR_AA = { titulos: 'Marcellus', cuerpo: 'Alegreya Sans', ui: 'Alegreya Sans', estilo: 'elegante' };
export const URL_FUENTES_AA = 'https://fonts.googleapis.com/css2?family=Marcellus&family=Alegreya+Sans:ital,wght@0,300;0,400;0,500;1,400&display=swap';

// Lugar de cada foto suelta en la rejilla de 12 columnas: [columna de inicio, ancho en columnas, margen arriba].
const LUGARES = [[1, 4, 0], [8, 5, 18], [5, 4, 4], [1, 5, 10], [9, 4, 0], [3, 6, 8], [8, 4, 14], [1, 4, 0]];

/** Tamaño del nombre gigante para que llene el ancho según su número de letras. */
export const tamNombre = (nombre) => Math.max(8, Math.min(26, Math.round(190 / Math.max(4, String(nombre || '').length))));

const pie = (x) => (x?.tipo === 'foto_producto' && x.nombre ? x.nombre : '');

/** Portada: frase arriba a la izquierda, nombre gigante abajo y la foto principal asomando debajo. */
export function portadaRefugio({ nombre, titular, subtitulo, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  const n = String(nombre || '');
  return `<section class="rf-hero" id="inicio"><div class="rf-arriba"><h1>${esc(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div><p class="rf-nombre" style="--t:${tamNombre(n)}vw;--n:${Math.max(4, n.length)}" aria-hidden="true">${esc(n)}</p>${foto?.url ? `<figure class="rf-principal">${img(foto, { cls: 'rep-ok', eager: true })}</figure>` : ''}</section>`;
}

/** Fotos sueltas en la rejilla, alternando lados, con su pie diminuto (solo si la foto tiene nombre). */
export function sueltasRefugio({ id, titulo, fotos, img }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x, k) => {
    const [ini, ancho, arriba] = LUGARES[k % LUGARES.length];
    const p = pie(x);
    return `<figure class="rf-suelta" style="--c:${ini};--w:${ancho};--m:${arriba}vh">${img(x)}${p ? `<figcaption>${esc(p)}</figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="rf-sueltas" id="${id}"><h2 class="rf-oculto">${esc(titulo)}</h2><div class="rf-rejilla">${figs}</div></section>`;
}

/** Banda más oscura con una foto a la vez y flechas finas; la tira se desliza también con el dedo. */
export function carruselRefugio({ fotos, img, titulo }) {
  if (fotos.length < 2) return '';
  const items = fotos.map((x) => `<figure class="rf-car-item">${img(x)}${pie(x) ? `<figcaption>${esc(pie(x))}</figcaption>` : ''}</figure>`).join('');
  return `<section class="rf-banda" id="espacios" aria-roledescription="carrusel" aria-label="${esc(titulo)}"><button class="rf-flecha rf-prev" type="button" aria-label="Foto anterior">⟵</button><div class="rf-tira" tabindex="0">${items}</div><button class="rf-flecha rf-sig" type="button" aria-label="Foto siguiente">⟶</button></section>`;
}

export const JS_REFUGIO = `<script>(()=>{const n=document.querySelector('.rf-nombre');if(n){const ver=()=>document.body.classList.toggle('rf-bajo',n.getBoundingClientRect().bottom<0);addEventListener('scroll',ver,{passive:true});ver();}const red=matchMedia('(prefers-reduced-motion: reduce)').matches;document.querySelectorAll('.rf-banda').forEach(b=>{const t=b.querySelector('.rf-tira');const paso=d=>t.scrollBy({left:d*t.clientWidth,behavior:red?'auto':'smooth'});b.querySelector('.rf-prev').addEventListener('click',()=>paso(-1));b.querySelector('.rf-sig').addEventListener('click',()=>paso(1));});})();</script>`;

/** Ajustes finales: botón oscuro chico en la barra y los enlaces del menú en el pie. */
export function retocarRefugio(html, { navs, wa, cta }) {
  return html
    .replace(/(<header class="barra">[\s\S]*?<\/nav>)/, `$1<a class="rf-reserva"${wa}>${esc(cta)}</a>`)
    .replace(/<footer>/, `<footer><div class="rf-pie-nav">${navs.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')}</div>`);
}

export const CSS_REFUGIO = `
html:has(body.l-refugio){background:#F3F1E6}
body.l-refugio{--rf-papel:#F3F1E6;--rf-banda:#E6E3D5;--rf-tinta:#1F2926;--rf-suave:rgba(31,41,38,.66);background:var(--rf-papel);color:var(--rf-tinta);font-family:var(--fc);font-weight:400}
body.l-refugio h1,body.l-refugio h2,body.l-refugio h3,body.l-refugio h4{font-family:var(--fc);font-weight:400;color:var(--rf-tinta);letter-spacing:0}
body.l-refugio h2{font-size:clamp(22px,2.1vw,30px);line-height:1.25;margin-bottom:22px}
.rf-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* barra: nombre chico, sin menú, botón oscuro pequeño */
body.l-refugio .barra{position:fixed;left:0;right:0;top:0;background:transparent;border:0;backdrop-filter:none;z-index:50}
body.l-refugio .barra .in{max-width:none;padding:0 clamp(16px,1.5vw,22px);height:58px}
body.l-refugio .barra .nombre{font:400 clamp(18px,1.4vw,21px)/1.2 var(--fc);color:var(--rf-tinta);opacity:0;transition:opacity .3s}
body.l-refugio.rf-bajo .barra .nombre{opacity:1}
body.l-refugio .barra nav{display:none!important}
body.l-refugio .barra .menu-btn,body.l-refugio .barra .hamb{display:none!important}
.rf-reserva{margin-left:auto;display:inline-flex;align-items:center;min-height:30px;padding:0 10px;border-radius:2px;background:var(--rf-tinta);color:var(--rf-papel)!important;font:400 14px/1 var(--fc);text-decoration:none!important;border:0!important}
.rf-reserva:hover{background:#000}
/* portada */
.rf-hero{position:relative;padding:0 clamp(16px,1.5vw,22px)}
.rf-arriba{min-height:calc(100svh - var(--t) * 1.02 - 14px);padding-top:18px;padding-right:110px}
.rf-arriba h1{font:400 clamp(18px,1.4vw,21px)/1.3 var(--fc);max-width:34ch;margin:0}
.rf-arriba p{font-size:clamp(15px,1.1vw,17px);line-height:1.4;color:var(--rf-suave);max-width:40ch;margin:10px 0 0}
.rf-nombre{font-family:var(--ft);font-size:var(--t);line-height:.9;letter-spacing:-.02em;white-space:nowrap;margin:0 0 14px;color:var(--rf-tinta)}
.rf-principal{margin:0}
.rf-principal img{width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;border-radius:0!important}
/* textos grandes: historia, zona, servicios */
body.l-refugio .sec{padding:clamp(70px,12vh,130px) 0}
body.l-refugio .wrap{max-width:none;padding-left:clamp(16px,1.5vw,22px);padding-right:clamp(16px,1.5vw,22px)}
body.l-refugio .sobre{background:transparent}
body.l-refugio .sobre .s-in{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,4fr);gap:clamp(24px,5vw,90px);align-items:start}
body.l-refugio .sobre .s-in>div{grid-column:1;grid-row:1}
body.l-refugio .sobre .retrato{grid-column:2;grid-row:1;max-width:none;margin:clamp(40px,12vh,140px) 0 0;border-radius:0}
body.l-refugio .sobre .s-in.sin-foto{grid-template-columns:1fr}
body.l-refugio .sobre .retrato img{border-radius:0!important}
body.l-refugio .sobre h2,body.l-refugio #servicios h2,body.l-refugio #resenas h2,body.l-refugio #equipo h2,body.l-refugio #proceso h2,body.l-refugio #faq h2,body.l-refugio #video h2{font-size:clamp(15px,1.1vw,17px);color:var(--rf-suave);margin-bottom:18px}
body.l-refugio .sobre .historia,body.l-refugio .grande{font-size:clamp(22px,2.1vw,30px);line-height:1.25;max-width:44ch;color:var(--rf-tinta);margin:0 0 .7em}
body.l-refugio .sobre .firma{font-size:15px;color:var(--rf-suave)}
body.l-refugio .cifras li{background:transparent;border:0;border-top:1px solid var(--rf-tinta);border-radius:0;color:var(--rf-tinta);font:400 clamp(20px,1.8vw,26px)/1.2 var(--fc);padding:10px 0 0}
/* servicios como renglones de texto grande */
body.l-refugio .paqs{display:block;max-width:1100px}
body.l-refugio .paq-cab{display:flex;justify-content:space-between;align-items:baseline;gap:16px;flex-wrap:wrap}
body.l-refugio #servicios .centro{text-align:left}
body.l-refugio .btn{border-radius:2px!important;min-height:44px;padding:0 16px;background:var(--rf-tinta);color:var(--rf-papel);font:400 15px/1 var(--fc);box-shadow:none}
body.l-refugio .paq{background:transparent;border:0;border-top:1px solid rgba(31,41,38,.25);border-radius:0;padding:18px 0;box-shadow:none}
body.l-refugio .paq-cab h3,body.l-refugio .paq-cab h4{font-size:clamp(22px,2.1vw,30px);line-height:1.2}
body.l-refugio .paq-cab em{color:var(--rf-tinta);font-style:normal;font-size:clamp(18px,1.6vw,22px)}
body.l-refugio .paq-det span,body.l-refugio .paq p{color:var(--rf-suave);font-size:17px}
body.l-refugio .grupo-t{font-size:15px;color:var(--rf-suave)}
body.l-refugio .grupo-t::after{background:rgba(31,41,38,.25)}
/* fotos sueltas */
.rf-sueltas{padding:clamp(40px,8vh,90px) clamp(16px,1.5vw,22px)}
.rf-rejilla{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:clamp(12px,1.5vw,22px);row-gap:clamp(40px,9vh,110px);align-items:start}
.rf-suelta{grid-column:var(--c) / span var(--w);margin:var(--m) 0 0}
.rf-suelta img{width:100%;height:auto;border-radius:0!important}
.rf-suelta figcaption,.rf-car-item figcaption{font-size:11px;line-height:1.3;color:var(--rf-tinta);margin-top:6px}
/* banda con carrusel */
.rf-banda{position:relative;background:var(--rf-banda);padding:clamp(40px,7vh,70px) 0;display:grid;grid-template-columns:1fr minmax(0,min(560px,62vw)) 1fr;align-items:center}
.rf-tira{grid-column:2;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.rf-tira::-webkit-scrollbar{display:none}
.rf-car-item{flex:0 0 100%;margin:0;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center}
.rf-car-item img{max-width:100%;max-height:min(70vh,620px);width:auto;height:auto;border-radius:0!important}
.rf-flecha{justify-self:center;background:none;border:0;color:var(--rf-tinta);font-size:30px;line-height:1;cursor:pointer;min-width:44px;min-height:44px}
.rf-prev{grid-column:1;grid-row:1}.rf-sig{grid-column:3;grid-row:1}
.rf-flecha:hover{opacity:.6}
/* opiniones, equipo, proceso, preguntas */
body.l-refugio blockquote{background:transparent;border:0;border-top:1px solid rgba(31,41,38,.25);border-radius:0;padding:20px 0;box-shadow:none}
body.l-refugio blockquote p{font-size:clamp(22px,2.1vw,30px);line-height:1.25;color:var(--rf-tinta)}
body.l-refugio blockquote cite{font-size:14px;color:var(--rf-suave);font-style:normal}
body.l-refugio .pasos li::before{background:transparent;border:1px solid var(--rf-tinta);color:var(--rf-tinta);font-weight:400}
body.l-refugio .pasos .paso-t{font-size:clamp(20px,1.8vw,26px);font-weight:400}
body.l-refugio .pasos .paso-d{color:var(--rf-suave)}
body.l-refugio details{border-color:rgba(31,41,38,.25)}
body.l-refugio summary{font-size:clamp(20px,1.8vw,26px);color:var(--rf-tinta)}
body.l-refugio details p{color:var(--rf-suave);font-size:17px}
body.l-refugio img{border-radius:0!important}
body.l-refugio figure{border-radius:0!important}
/* cierre en texto grande con enlaces subrayados */
body.l-refugio .contacto{padding:clamp(80px,14vh,150px) 0 40px}
body.l-refugio .contacto h2{font-size:clamp(30px,3.2vw,46px);line-height:1.25;color:var(--rf-tinta);max-width:30ch}
body.l-refugio .contacto .datos{display:grid;gap:14px;max-width:none;justify-items:start}
body.l-refugio .datos p{font-size:clamp(20px,2vw,28px);line-height:1.3;display:block}
body.l-refugio .datos b{display:inline;font-weight:400;color:var(--rf-suave);margin-right:.35em}
body.l-refugio .datos b::after{content:":"}
body.l-refugio .datos a{border:0!important;padding:0!important;background:none!important;border-radius:0!important;min-height:0!important;display:inline!important;color:var(--rf-tinta);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.18em}
body.l-refugio .contacto .btn{margin-top:30px;min-height:44px;padding:0 16px;border-radius:2px;background:var(--rf-tinta);color:var(--rf-papel);font-weight:400}
body.l-refugio footer{margin-top:0;border:0;background:var(--rf-papel);color:var(--rf-tinta);padding:30px clamp(16px,1.5vw,22px) 90px;font-size:13px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
.rf-pie-nav{display:flex;flex-wrap:wrap;gap:6px 18px}
.rf-pie-nav a{color:var(--rf-tinta);text-decoration:underline;text-underline-offset:.2em;border:0!important;padding:0!important;background:none!important;min-height:0!important}
body.l-refugio .wa{background:var(--rf-tinta)}body.l-refugio .wa svg{fill:var(--rf-papel)}
@media (max-width:760px){
  .rf-arriba{padding-right:0;padding-top:72px;min-height:calc(78svh - var(--t) * 1.02)}
  .rf-arriba h1,.rf-arriba p{max-width:none}
  .rf-nombre{font-size:min(var(--t),calc(180vw / var(--n)))}
  .rf-principal img{aspect-ratio:4/5}
  .rf-rejilla{grid-template-columns:repeat(6,minmax(0,1fr));row-gap:46px}
  .rf-suelta{grid-column:auto / span 4;margin-top:0}
  .rf-suelta:nth-child(even){grid-column:3 / span 4}
  .rf-banda{grid-template-columns:44px minmax(0,1fr) 44px}
  body.l-refugio .sobre .s-in{grid-template-columns:1fr}
  body.l-refugio .sobre .retrato{grid-column:1;grid-row:2;margin:20px 0 0 25%}
}
`;
