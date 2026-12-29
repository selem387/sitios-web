// Opción Y "Tablero" (7-dic-2026). Única referencia: www.lsadgraduates.ie (Webby 2026, Escuelas y universidades, jurado).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Fondo crema verdoso (#FAFCE8). Portada: muro de fotos en columnas con esquinas redondeadas y, flotando arriba al
//    centro, una píldora amarillo limón (buscador en la referencia; aquí, el botón a WhatsApp).
// 2. Debajo del muro, un tablero negro redondeado con una etiqueta "● texto" y un titular enorme en letra con remates muy
//    delgada (Newsreader 200), con el primer renglón sangrado.
// 3. Secciones como tableros redondeados de colores planos (negro, lila, verde, amarillo, gris), cada uno con su etiqueta
//    "● texto". Listas en tres columnas con líneas finas, opiniones en tarjetas de color con letra con remates grande,
//    cifras enormes en letra delgada.
// 4. Pie en cuatro columnas con encabezados subrayados y el nombre gigante, desvanecido, al final.
// Letra: Newsreader (títulos) y Public Sans (texto), como la referencia.
//
// Técnica: CSS nativo, sin librerías. Columnas CSS para el muro; nada se mueve.
import { esc } from '../../kit/utiles.js';

export const PAR_Y = { titulos: 'Newsreader', cuerpo: 'Public Sans', ui: 'Public Sans', estilo: 'elegante' };
export const URL_FUENTES_Y = 'https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,200;6..72,300;6..72,400&family=Public+Sans:wght@300;400;500&display=swap';
export const MAX_MURO = 12;

/** Portada: muro de fotos con la píldora flotante y el tablero negro con el titular. */
export function portadaTablero({ titular, subtitulo, etiqueta, cta, wa, fotos, img, enPortada }) {
  const muro = fotos.slice(0, MAX_MURO).map((x, k) => { enPortada.add(x.url); return `<figure>${img(x, { cls: 'rep-ok', eager: k < 4 })}</figure>`; }).join('');
  return `<section class="tb-hero" id="inicio">${muro ? `<div class="tb-muro" aria-hidden="true">${muro}</div>` : ''}<a class="tb-pildora"${wa}><span aria-hidden="true">→</span><b>${esc(cta)}</b><i aria-hidden="true"></i></a>
<div class="tb-panel tb-negro tb-titular"><p class="tb-etq">${esc(etiqueta)}</p><h1>${esc(titular)}</h1>${subtitulo ? `<p class="tb-sub">${esc(subtitulo)}</p>` : ''}</div></section>`;
}

/** Etiqueta "● texto" en los títulos de sección y nombre gigante desvanecido al final. */
export function retocarTablero(html, { nombre }) {
  let h = html.replace(/(<section class="sec[^"]*" id="(servicios|faq|proceso)"><div class="wrap[^"]*">(?:<div class="faq-l">)?)<h2>([^<]+)<\/h2>/g, '$1<h2 class="tb-etq">$3</h2>');
  h = h.replace(/<footer>/, `<p class="tb-gigante" aria-hidden="true"${String(nombre || '').length > 14 ? ` style="font-size:min(170px,${Math.min(11, 180 / String(nombre).length).toFixed(1)}vw)"` : ''}>${esc(nombre)}</p><footer>`);
  return h;
}

export const CSS_TABLERO = `
html:has(body.l-tablero){background:#FAFCE8}
body.l-tablero{--tb-crema:#FAFCE8;--tb-negro:#000000;--tb-lila:#C8A8F6;--tb-verde:#3EEB86;--tb-limon:#EEF54A;--tb-gris:#E2E3DA;background:var(--tb-crema);color:#000;font-size:17px;font-weight:300}
body.l-tablero h1,body.l-tablero h2,body.l-tablero h3{font-family:var(--ft);font-weight:200;letter-spacing:-.01em;line-height:1.05}
body.l-tablero h2{font-size:clamp(40px,4.9vw,70px);margin-bottom:28px}
body.l-tablero .wrap{max-width:none;padding:0 clamp(10px,1.4vw,24px)}
.tb-panel{border-radius:10px;padding:clamp(22px,3.6vw,52px)}
.tb-negro{background:var(--tb-negro);color:#FFFFFF}
.tb-etq{display:block;font:400 15px/1.2 var(--fc)!important;letter-spacing:0!important;margin:0 0 22px!important}
.tb-etq::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;background:currentColor;margin-right:10px;vertical-align:1px}
/* barra */
body.l-tablero .barra{background:color-mix(in srgb,var(--tb-crema) 92%,transparent);border-bottom:0}
body.l-tablero .barra nav{font-weight:400;font-size:15px}
/* portada */
.tb-hero{position:relative;padding:10px clamp(10px,1.4vw,24px) 0}
.tb-muro{columns:5 220px;column-gap:24px;max-height:min(78vh,720px);overflow:hidden;margin:0 -12px}
.tb-muro figure{margin:0 0 24px;break-inside:avoid}
.tb-muro img{width:100%;height:auto;border-radius:10px}
.tb-pildora{position:absolute;top:28px;left:50%;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:16px;width:min(560px,86vw);min-height:68px;padding:0 26px;border-radius:10px;background:var(--tb-limon);color:#000;text-decoration:none;font:400 19px/1.2 var(--fc);box-shadow:0 10px 30px rgba(0,0,0,.18)}
.tb-pildora b{flex:1;text-align:center;font-weight:400}
.tb-pildora i{width:13px;height:13px;border-radius:50%;background:#000}
.tb-titular{position:relative;z-index:2;margin-top:-150px}
.tb-titular h1{font-size:clamp(44px,8vw,116px);line-height:1.05;text-indent:clamp(0px,18vw,250px);color:#FFFFFF}
.tb-sub{max-width:56ch;margin:28px 0 0 auto;font-size:17px;line-height:1.55;color:rgba(255,255,255,.86)}
@media (max-width:760px){.tb-muro{columns:2;column-gap:10px;max-height:520px;margin:0}.tb-muro figure{margin-bottom:10px}.tb-titular{margin-top:-90px}.tb-titular h1{text-indent:0}.tb-pildora{min-height:56px;font-size:16px;top:16px}}
/* secciones como tableros de color */
body.l-tablero main>.sec,body.l-tablero main>section.sobre{margin:24px clamp(10px,1.4vw,24px) 0;border-radius:10px;padding:clamp(26px,3.6vw,52px) 0}
body.l-tablero #servicios{background:var(--tb-negro);color:#FFFFFF}
body.l-tablero #servicios .paqs{grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:0 28px}
body.l-tablero #servicios .paq{background:transparent;border:0;border-bottom:1px solid rgba(255,255,255,.35);border-radius:0;padding:14px 0}
body.l-tablero #servicios .paq-cab h3,body.l-tablero #servicios .paq-cab h4{font-family:var(--fc);font-weight:400;font-size:16px;color:#FFFFFF}
body.l-tablero #servicios .paq-cab em{color:#FFFFFF;font-weight:400}
body.l-tablero #servicios .paq-det span{color:rgba(255,255,255,.7)}
body.l-tablero #servicios .grupo-t{color:#FFFFFF;font-size:30px}body.l-tablero #servicios .grupo-t::after{background:rgba(255,255,255,.35)}
body.l-tablero #servicios .btn{background:var(--tb-limon);color:#000}
body.l-tablero #servicios .sec-intro{color:rgba(255,255,255,.8)}
body.l-tablero .sobre{background:var(--tb-lila)}
body.l-tablero .sobre .s-in{gap:clamp(20px,3vw,48px)}
body.l-tablero .sobre .retrato{order:2;border-radius:10px;max-width:none}
body.l-tablero .sobre .retrato img{border-radius:10px;aspect-ratio:4/3;object-fit:cover}
body.l-tablero .historia{font-size:17px;line-height:1.6}
body.l-tablero .firma{font-weight:500}
body.l-tablero .cifras{gap:6px 40px}body.l-tablero .cifras li{background:transparent;border:0;padding:0;font:100 clamp(40px,5vw,76px)/1.05 var(--fc);letter-spacing:-.02em}
@media (min-width:900px){body.l-tablero .sobre .s-in{grid-template-columns:1.2fr 1fr}}
body.l-tablero #trabajo{background:var(--tb-gris)}
body.l-tablero .galeria img,body.l-tablero .galeria.g-car figure{border-radius:10px!important}
body.l-tablero .tr-b{border-radius:10px;border-color:#000;background:transparent}
body.l-tablero #resenas{background:transparent;padding-left:0;padding-right:0}
body.l-tablero #resenas .wrap{padding:0}
body.l-tablero #resenas h2{padding:0 4px}
body.l-tablero .quotes{gap:24px}
body.l-tablero blockquote{border:0;border-radius:10px;padding:clamp(22px,2.6vw,36px);background:var(--tb-lila);display:flex;flex-direction:column;gap:22px}
body.l-tablero .quotes blockquote:nth-child(2n){background:var(--tb-limon)}body.l-tablero .quotes blockquote:nth-child(3n){background:var(--tb-verde)}
body.l-tablero blockquote p{font-size:clamp(24px,2.2vw,30px);font-weight:300;line-height:1.2}
body.l-tablero blockquote cite{align-self:flex-start;font:400 13px/1 var(--fc);background:rgba(255,255,255,.6);padding:7px 10px;border-radius:6px;color:#000;margin:0}
body.l-tablero #proceso{background:var(--tb-verde)}
body.l-tablero .pasos li::before{background:#000;color:#FFF;font-weight:400}
body.l-tablero .pasos .paso-t{font-family:var(--ft);font-weight:300;font-size:28px}
body.l-tablero #faq{background:var(--tb-gris)}
body.l-tablero details{border-color:rgba(0,0,0,.25)}
body.l-tablero summary{font-family:var(--fc);font-size:17px;font-weight:400;display:flex;justify-content:space-between;gap:14px}
body.l-tablero summary::after{content:"";width:11px;height:11px;border-radius:50%;background:#000;flex:0 0 auto;margin-top:6px}
body.l-tablero details[open] summary::after{background:var(--tb-verde);box-shadow:0 0 0 1px #000}
body.l-tablero .g-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;columns:auto}
body.l-tablero .g-eq img{border-radius:10px!important;aspect-ratio:3/4;object-fit:cover;filter:grayscale(1)}
/* contacto: pie en columnas con encabezados subrayados */
body.l-tablero .contacto{background:transparent;margin-top:48px!important}
body.l-tablero .contacto h2{font-size:clamp(36px,4vw,58px)}
body.l-tablero .contacto .datos{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px 28px}
body.l-tablero .contacto .mapa{max-width:100%!important;margin:22px 0 0!important;overflow:hidden}
body.l-tablero .datos b{font:400 14px/1.3 var(--fc);text-decoration:underline;text-underline-offset:3px;margin-bottom:6px}
body.l-tablero .datos p{font-size:15px}
body.l-tablero .btn{border-radius:10px;background:#000;color:#FFF;font-weight:400}
.tb-gigante{font:300 clamp(48px,11vw,170px)/1 var(--fc);letter-spacing:-.03em;color:rgba(0,0,0,.14);white-space:nowrap;overflow:hidden;padding:30px clamp(10px,1.4vw,24px) .22em;margin:0}
body.l-tablero footer{margin-top:0;border-top:0;text-align:left;padding-left:clamp(10px,1.4vw,24px)}
`;
