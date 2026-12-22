// Opción Z "Portadas" (7-dic-2026). Única referencia: writingexamples.com (Webby 2025, Educación, jurado).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Papel crema (#FFF9ED). Arriba, el nombre centrado en letra gótica condensada y una línea de lema en letra con remates.
// 2. Rejilla de cuatro columnas de "portadas de libro": tarjetas altas de color plano con grano, nombre arriba en letra
//    gótica de un color que contrasta, una imagen recortada en forma de ventana (arco, octágono, ojiva), una palabra chica
//    en mayúsculas ("HOW TO") y un subtítulo en letra con remates. Las columnas pares bajan un poco.
// 3. Cierre: suscripción (aquí, botón a WhatsApp), una opinión con firma, y títulos enormes en letra gótica ("Manifesto",
//    "Work With Us") separados por un adorno.
// Letra: Grenze Gotisch (sustituye a Bradley DJR), Fraunces (sustituye a New Spirit) e Inter para las mayúsculas chicas.
//
// Técnica: CSS nativo (clip-path para las ventanas, un SVG en línea para el grano), sin librerías y sin movimiento.
import { esc } from '../../kit/utiles.js';

export const PAR_Z = { titulos: 'Grenze Gotisch', cuerpo: 'Fraunces', ui: 'Inter', estilo: 'elegante' };
export const URL_FUENTES_Z = 'https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@500;600&family=Fraunces:opsz,wght@9..144,300;9..144,400&family=Inter:wght@500&display=swap';
// Pares fondo / letra de las tarjetas (los de la referencia).
export const TONOS = [['#4F6A84', '#B7D7E8'], ['#9CCAD6', '#3B1E6E'], ['#5C4A35', '#F2E08C'], ['#CFA5DA', '#5A2A1E'], ['#234B2C', '#B9E2D6'], ['#C5D9BF', '#8E2A1E'], ['#6E2B27', '#F1B26A'], ['#F0E08D', '#2E5A2C'], ['#3D0C6B', '#9EE0E0'], ['#E9A75E', '#4A1F12']];
const VENTANAS = ['arco', 'octo', 'ojiva', 'ovalo'];

/** Encabezado centrado con el nombre en letra gótica y el lema. */
export function portadaPortadas({ nombre, titular, subtitulo, cta, wa }) {
  return `<section class="pz-hero" id="inicio"><p class="pz-nombre">${esc(nombre)}</p><h1>${esc(titular)}</h1>${subtitulo ? `<p class="pz-sub">${esc(subtitulo)}</p>` : ''}<a class="pz-boton"${wa}>${esc(cta)}</a></section>`;
}

/**
 * Rejilla de portadas: primero las fotos (con su nombre si son productos), luego los servicios sin foto como portadas de
 * solo texto. Ninguna foto lleva un nombre que no sea suyo.
 */
export function rejillaPortadas({ titulo, fotos, items, img, waFoto, wa, antetitulo }) {
  const tarjetas = [];
  fotos.forEach((x, k) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    tarjetas.push({ html: `<div class="pz-ventana pz-${VENTANAS[k % VENTANAS.length]}">${img(x, k === 0 ? { cls: 'rep-ok', eager: true } : {})}</div><p class="pz-ante">${esc(antetitulo)}</p>`, href: waFoto(x), arriba: n });
  });
  items.forEach((it) => tarjetas.push({ html: `<p class="pz-ante">${esc(antetitulo)}</p>${it.detalle ? `<p class="pz-det">${esc(String(it.detalle).split('\n')[0])}</p>` : ''}${it.precio ? `<p class="pz-precio">${esc(it.precio)}</p>` : ''}`, href: wa, arriba: it.nombre, solo: true }));
  if (!tarjetas.length) return '';
  const cards = tarjetas.map((t, k) => {
    const [bg, fg] = TONOS[k % TONOS.length];
    return `<a class="pz-tarjeta${t.solo ? ' pz-texto' : ''}" style="--bg:${bg};--fg:${fg}"${t.href}>${t.arriba ? `<h3 class="pz-cab">${esc(t.arriba)}</h3>` : ''}${t.html}</a>`;
  }).join('');
  return `<div class="pz-rejilla" id="trabajo"><div class="wrap"><h2 class="pz-oculto">${esc(titulo)}</h2><div class="pz-grid${tarjetas.length < 4 ? ` pz-n${tarjetas.length}` : ''}">${cards}</div></div></div>`;
}

/** Adorno entre los títulos enormes del cierre. */
export const ADORNO = '<svg class="pz-adorno" viewBox="0 0 120 20" aria-hidden="true"><path d="M2 10c18-12 38 12 58 0s40-12 58 0M30 10c10 6 20 6 30 0s20-6 30 0" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

export function retocarPortadas(html) {
  return html.replace(/(<section class="sec contacto" id="contacto">)/, `<div class="pz-sep">${ADORNO}</div>$1`);
}

const GRANO = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .12 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

export const CSS_PORTADAS = `
html:has(body.l-portadas){background:#FFF9ED}
body.l-portadas{--pz-papel:#FFF9ED;--pz-tinta:#2E2618;--pz-gris:#6E6250;background:var(--pz-papel);color:var(--pz-tinta);font-family:var(--fc);font-weight:300;font-size:17px}
body.l-portadas h1,body.l-portadas h2,body.l-portadas h3{font-family:var(--ft);font-weight:600;letter-spacing:0;line-height:1}
body.l-portadas h2{font-size:clamp(56px,8vw,114px);text-align:center;color:var(--pz-gris);margin-bottom:40px}
body.l-portadas .wrap{max-width:1440px;padding:0 clamp(16px,2.8vw,40px)}
body.l-portadas .barra{background:var(--pz-papel);border:0}
body.l-portadas .barra nav{font:500 12px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase}
/* encabezado */
.pz-hero{text-align:center;padding:clamp(40px,7vw,90px) 20px clamp(30px,4vw,50px)}
.pz-nombre{font-family:var(--ft);font-weight:600;font-size:clamp(54px,8vw,104px);line-height:1;color:var(--pz-gris);margin:0}
.pz-hero h1{font-family:var(--fc);font-weight:300;font-size:clamp(20px,1.8vw,24px);line-height:1.3;max-width:40ch;margin:18px auto 0;color:var(--pz-gris)}
.pz-sub{max-width:52ch;margin:12px auto 0;font-size:16px;color:var(--pz-gris)}
.pz-boton,body.l-portadas .btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;margin-top:26px;padding:0 26px;border-radius:999px;background:#59019E;color:#FFF9ED;font:400 17px/1 var(--fc);text-decoration:none}
/* portadas */
.pz-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.pz-rejilla{padding-top:10px}
.pz-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(16px,2.8vw,40px)}
.pz-tarjeta{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;padding:clamp(20px,2.2vw,30px) clamp(16px,2vw,26px) clamp(26px,2.6vw,38px);border-radius:6px;background:var(--bg) ${GRANO};color:var(--fg);text-decoration:none;min-height:clamp(340px,32vw,480px);justify-content:center;transition:transform .3s}
.pz-tarjeta:hover{transform:translateY(-4px)}
.pz-grid .pz-tarjeta:nth-child(4n+2),.pz-grid .pz-tarjeta:nth-child(4n+4){margin-top:-12px}
.pz-cab{font-family:var(--ft);font-weight:600;font-size:clamp(28px,2.7vw,44px);line-height:1;margin:0}
.pz-ventana{width:62%;aspect-ratio:3/4;overflow:hidden;background:rgba(0,0,0,.15)}
.pz-ventana img{width:100%;height:100%;object-fit:cover;border-radius:0!important}
.pz-arco{border-radius:999px 999px 0 0}
.pz-octo{clip-path:polygon(22% 0,78% 0,100% 14%,100% 86%,78% 100%,22% 100%,0 86%,0 14%)}
.pz-ojiva{clip-path:polygon(50% 0,72% 6%,86% 16%,86% 30%,100% 34%,100% 100%,0 100%,0 34%,14% 30%,14% 16%,28% 6%)}
.pz-ovalo{border-radius:50%}
.pz-ante{font:500 11px/1 Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;margin:6px 0 0}
.pz-tarjeta h3{font-family:var(--fc);font-weight:400;font-size:clamp(22px,1.9vw,30px);line-height:1.1;margin:0}
.pz-texto{justify-content:center}.pz-texto .pz-cab{font-size:clamp(34px,3.2vw,52px)}.pz-texto h3{display:none}
.pz-det{font-size:15px;line-height:1.4;max-width:24ch;margin:0;opacity:.9}
.pz-precio{font:500 12px/1 Inter,sans-serif;letter-spacing:.1em;text-transform:uppercase;margin:0}
/* con menos de cuatro portadas, tantas columnas como portadas y al centro: sin hueco a la derecha (22-dic-2026) */
@media (min-width:1001px){.pz-n1,.pz-n2,.pz-n3{justify-content:center}.pz-n1{grid-template-columns:minmax(0,340px)}.pz-n2{grid-template-columns:repeat(2,minmax(0,340px))}.pz-n3{grid-template-columns:repeat(3,minmax(0,340px))}}
@media (max-width:1000px){.pz-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pz-grid .pz-tarjeta:nth-child(4n+4){margin-top:0}.pz-grid .pz-tarjeta:nth-child(2n){margin-top:-12px}}
@media (max-width:560px){.pz-grid{gap:12px}.pz-tarjeta{min-height:300px;padding:16px 12px 22px}.pz-cab{font-size:26px}.pz-tarjeta h3{font-size:19px}.pz-ventana{width:76%}}
/* secciones del kit con el tono del modelo */
body.l-portadas .sec{padding-top:clamp(70px,9vw,120px)}
body.l-portadas .sobre{background:transparent;margin-top:0;text-align:center}
body.l-portadas .sobre .s-in{grid-template-columns:1fr!important;justify-items:center}
body.l-portadas .sobre .retrato{max-width:300px;border-radius:999px 999px 0 0}
body.l-portadas .historia{font-size:19px;line-height:1.6;margin:0 auto}
body.l-portadas .firma{font:500 12px/1.4 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase}
body.l-portadas .cifras{justify-content:center}body.l-portadas .cifras li{border-color:var(--pz-tinta);background:transparent}
body.l-portadas .paq-cab{flex-wrap:wrap}
body.l-portadas #servicios .paq{background:transparent;border:1px solid rgba(46,38,24,.25);border-radius:6px}
body.l-portadas .paq-cab h3,body.l-portadas .paq-cab h4{font-family:var(--fc);font-weight:400;font-size:22px}
body.l-portadas .quotes{max-width:980px;margin:0 auto}
body.l-portadas blockquote{background:transparent;border:0;text-align:center}
body.l-portadas blockquote p{font-family:var(--fc);font-size:clamp(20px,1.8vw,24px);font-weight:300}
body.l-portadas blockquote cite{font-family:var(--ft);font-weight:500;font-size:24px;color:var(--pz-gris)}
body.l-portadas .galeria img{border-radius:6px}
body.l-portadas .g-eq{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;columns:auto}
body.l-portadas .g-eq figure{width:200px;border-radius:999px 999px 0 0!important;overflow:hidden;margin:0}
body.l-portadas .g-eq img{aspect-ratio:3/4;object-fit:cover;border-radius:0!important}
body.l-portadas summary{font-family:var(--fc);font-weight:400}
body.l-portadas #faq .faq-l{max-width:900px;margin:0 auto}
body.l-portadas .pasos li::before{background:#59019E;color:#FFF9ED}
.pz-sep{display:flex;justify-content:center;padding-top:60px}.pz-adorno{width:120px;color:var(--pz-gris)}
body.l-portadas .contacto{text-align:center;padding-top:20px!important}
body.l-portadas .contacto .datos{max-width:900px;margin:0 auto;justify-items:center}
body.l-portadas .datos b{font-family:var(--ft);font-weight:500;font-size:26px}
body.l-portadas .datos p{align-items:center}
body.l-portadas footer{border-top:0;color:var(--pz-gris)}
`;
