// Opción AC "Monograma" (7-dic-2026). Única referencia: matteogorini.com (One Page Love, salud).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Portada a pantalla completa en verde pastel (#C4ECB1): entre dos líneas finas, las iniciales enormes a la izquierda
//    y un asterisco de ocho brazos a la derecha; abajo, nombre y profesión en dos renglones grandes y el menú en
//    negritas chicas alineado a la derecha; otra línea al final.
// 2. Bloque blanco: un párrafo grande (unos 43 px) que presenta a la persona y una foto ancha cargada a la derecha;
//    debajo, la trayectoria en dos columnas de texto chico.
// 3. Banda gris carbón (#3D3A36): "Servicios" en verde y los servicios en dos columnas, cada uno con un punto y su
//    nombre en verde negrita y la descripción en blanco.
// 4. Contacto en verde: título, dos columnas de datos en texto chico y el asterisco grande en blanco abajo a la izquierda.
// Letra: Inter Tight e Inter (sustituyen a Helvetica Neue).
//
// Técnica: CSS nativo; el asterisco es un SVG en línea. Sin librerías ni movimiento.
import { esc } from '../../kit/utiles.js';

export const PAR_AC = { titulos: 'Inter Tight', cuerpo: 'Inter', ui: 'Inter', estilo: 'moderno' };
export const URL_FUENTES_AC = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400&family=Inter:wght@400;600;700&display=swap';

// Palabras que no dan inicial ("Clínica de la Sonrisa" → CS).
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'the', 'and', '&', 'dr', 'dr.', 'dra', 'dra.', 'lic', 'lic.']);

/** Iniciales para el monograma: hasta dos, de las palabras con contenido del nombre. */
export function iniciales(nombre) {
  const ps = String(nombre || '').normalize('NFC').split(/[\s\-–—·]+/).filter((p) => p && !VACIAS.has(p.toLowerCase()));
  const letras = ps.map((p) => (p.match(/\p{L}|\p{N}/u) || [''])[0].toUpperCase()).filter(Boolean);
  return (letras.length > 2 ? [letras[0], letras[letras.length - 1]] : letras).join('') || String(nombre || '?').slice(0, 1).toUpperCase();
}

export const ASTERISCO = (cls) => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="7" stroke-linecap="butt"><path d="M50 0V100M0 50H100M14.6 14.6 85.4 85.4M85.4 14.6 14.6 85.4"/></g></svg>`;

/** Portada verde con iniciales y asterisco, y el bloque blanco con el párrafo grande (h1) y la foto principal. */
export function portadaMonograma({ nombre, giro, titular, subtitulo, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  const ini = iniciales(nombre);
  return `<section class="mg-hero" id="inicio"><div class="mg-marca"><p class="mg-ini" style="--n:${ini.length}" aria-hidden="true">${esc(ini)}</p>${ASTERISCO('mg-ast')}</div><div class="mg-pie-hero"><p class="mg-quien">${esc(nombre)}${giro ? `<br>${esc(giro)}` : ''}</p><nav class="mg-nav" aria-label="Secciones"><!--mg-nav--></nav></div></section><section class="mg-intro"><h1>${esc(titular)}</h1>${subtitulo ? `<p class="mg-sub">${esc(subtitulo)}</p>` : ''}${foto?.url ? `<figure class="mg-foto">${img(foto, { cls: 'rep-ok', eager: true })}</figure>` : ''}</section>`;
}

/** Ajustes finales: el menú de la portada (las secciones que sí salieron) y el asterisco blanco al cierre del contacto. */
export function retocarMonograma(html, { navs }) {
  return html.replace('<!--mg-nav-->', navs.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')).replace(/(<section class="sec contacto" id="contacto"><div class="wrap">[\s\S]*?)(<\/div><\/section>)/, `$1${ASTERISCO('mg-ast-pie')}$2`);
}

export const CSS_MONOGRAMA = `
html:has(body.l-monograma){background:#FFFFFF}
body.l-monograma{--mg-verde:#C4ECB1;--mg-tinta:#3D3A36;--mg-carbon:#3D3A36;background:#FFFFFF;color:var(--mg-tinta);font-family:var(--fc);font-size:15px}
body.l-monograma h1,body.l-monograma h2,body.l-monograma h3{font-family:var(--ft);font-weight:400;letter-spacing:-.01em;color:var(--mg-tinta)}
body.l-monograma h2{font-size:clamp(28px,3vw,43px);line-height:1.1;margin-bottom:34px}
body.l-monograma .barra{display:none}
/* portada verde */
.mg-hero{background:var(--mg-verde);min-height:100svh;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(20px,3vw,44px) clamp(16px,3vw,44px)}
.mg-marca{display:flex;justify-content:space-between;align-items:center;border-top:2px solid var(--mg-tinta);border-bottom:2px solid var(--mg-tinta);padding:clamp(14px,2vw,28px) 0}
.mg-ini{font:300 clamp(130px,min(30vw,46vh),460px)/.8 var(--ft);letter-spacing:-.04em;margin:0;color:var(--mg-tinta)}
.mg-ast{width:clamp(90px,min(17vw,30vh),260px);height:auto;color:var(--mg-tinta);flex:0 0 auto}
.mg-pie-hero{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;border-bottom:2px solid var(--mg-tinta);padding-bottom:clamp(12px,1.4vw,20px);margin-top:40px}
.mg-quien{font:400 clamp(30px,3vw,43px)/1.1 var(--ft);letter-spacing:-.02em;margin:0}
.mg-nav{display:flex;flex-direction:column;align-items:flex-end;font:700 15px/1.3 var(--fc)}
.mg-nav a{color:var(--mg-tinta);text-decoration:none;border:0!important;padding:0!important;background:none!important;min-height:0!important}
.mg-nav a:hover{text-decoration:underline}
/* bloque blanco con el párrafo grande */
.mg-intro{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:clamp(12px,2vw,28px);padding:clamp(40px,6vw,80px) clamp(16px,3vw,44px) 0}
.mg-intro h1{grid-column:1 / span 10;font:400 clamp(28px,3vw,43px)/1.12 var(--ft);letter-spacing:-.015em;margin:0;max-width:34ch}
.mg-sub{grid-column:1 / span 7;font-size:clamp(17px,1.4vw,21px);line-height:1.4;margin:18px 0 0}
.mg-foto{grid-column:4 / -1;margin:clamp(24px,3vw,40px) 0 0}
.mg-foto img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:0!important}
/* trayectoria en dos columnas de texto chico */
body.l-monograma .sec{padding:clamp(50px,7vw,90px) 0}
body.l-monograma .wrap{max-width:none;padding-left:clamp(16px,3vw,44px);padding-right:clamp(16px,3vw,44px)}
body.l-monograma .sobre{background:#FFFFFF}
body.l-monograma .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:clamp(20px,3vw,44px);align-items:start}
body.l-monograma .sobre .retrato{max-width:none;border-radius:0}
body.l-monograma .sobre .retrato img{aspect-ratio:4/5;object-fit:cover;max-height:560px;width:100%}
body.l-monograma .sobre .s-in.sin-foto{grid-template-columns:1fr}
body.l-monograma .sobre h2{font-size:15px;font-family:var(--fc);font-weight:700;margin-bottom:14px}
body.l-monograma .historias{columns:2 260px;column-gap:clamp(20px,3vw,44px)}
body.l-monograma .sobre .historia{font-size:15px;line-height:1.45;max-width:none;break-inside:avoid;margin:0 0 14px}
body.l-monograma .cifras li{background:transparent;border:0;border-top:2px solid var(--mg-tinta);border-radius:0;color:var(--mg-tinta);font:400 clamp(22px,2vw,28px)/1.2 var(--ft);padding:8px 0 0}
/* servicios en banda gris carbón */
body.l-monograma #servicios{background:var(--mg-carbon);color:#FFFFFF}
body.l-monograma #servicios h2{color:var(--mg-verde)}
body.l-monograma #servicios .paqs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:30px clamp(20px,3vw,44px)}
body.l-monograma #servicios .paq{background:transparent;border:0;border-radius:0;padding:0;box-shadow:none;color:#FFFFFF}
body.l-monograma #servicios .paq-cab h3,body.l-monograma #servicios .paq-cab h4{font:700 15px/1.35 var(--fc);color:var(--mg-verde);letter-spacing:0}
body.l-monograma #servicios .paq-cab h3::before,body.l-monograma #servicios .paq-cab h4::before{content:". "}
body.l-monograma #servicios .paq-cab em{color:#FFFFFF;font-style:normal;font-size:14px}
body.l-monograma #servicios .paq-det span,body.l-monograma #servicios .paq p,body.l-monograma #servicios li{color:#FFFFFF;font-size:15px;line-height:1.45}
body.l-monograma #servicios .grupo-t{color:var(--mg-verde);font-size:15px}
body.l-monograma #servicios .grupo-t::after{background:rgba(196,236,177,.4)}
body.l-monograma #servicios .centro{text-align:left;margin-top:40px}
body.l-monograma #servicios .btn{background:var(--mg-verde);color:var(--mg-tinta)}
body.l-monograma #servicios a:not(.btn){color:var(--mg-verde)}
/* botones: rectos y sobrios */
body.l-monograma .btn{border-radius:0!important;background:var(--mg-tinta);color:#FFFFFF;font:700 15px/1 var(--fc);min-height:44px;padding:0 18px;box-shadow:none}
/* galería, opiniones, proceso, preguntas */
body.l-monograma img,body.l-monograma figure{border-radius:0!important}
body.l-monograma .quotes{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))!important;gap:20px clamp(20px,3vw,44px)}
body.l-monograma blockquote{max-width:none;background:transparent;border:0;border-top:2px solid var(--mg-tinta);border-radius:0;padding:16px 0;box-shadow:none}
body.l-monograma blockquote p{font:400 clamp(20px,1.8vw,26px)/1.3 var(--ft)}
body.l-monograma blockquote cite{font:700 14px/1.3 var(--fc);font-style:normal}
body.l-monograma .pasos li::before{background:var(--mg-verde);color:var(--mg-tinta);border-radius:0}
body.l-monograma summary{font:400 clamp(18px,1.6vw,22px)/1.3 var(--ft)}
body.l-monograma details{border-color:var(--mg-tinta)}
/* contacto en verde */
body.l-monograma .contacto{background:var(--mg-verde);margin:0;padding-bottom:clamp(30px,4vw,50px)}
body.l-monograma .contacto .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:clamp(20px,3vw,44px);align-items:start}
body.l-monograma .contacto h2{grid-column:1 / -1}
body.l-monograma .contacto .datos{grid-column:2;display:grid;gap:12px;max-width:none;justify-items:start;font-size:15px}
body.l-monograma .datos b{font-weight:700}
body.l-monograma .datos a{color:var(--mg-tinta);font-weight:700;border:0!important;padding:0!important;background:none!important;min-height:0!important;border-radius:0!important}
body.l-monograma .contacto .btn{grid-column:1;grid-row:2;justify-self:start}
.mg-ast-pie{grid-column:1;width:clamp(100px,11vw,160px);height:auto;color:#FFFFFF;margin-top:clamp(40px,6vw,90px)}
body.l-monograma footer{margin:0;border:0;background:var(--mg-verde);color:var(--mg-tinta);font:700 12px/1.4 var(--fc);padding:0 clamp(16px,3vw,44px) 90px;text-align:left}
body.l-monograma .wa{background:var(--mg-tinta)}body.l-monograma .wa svg{fill:var(--mg-verde)}
@media (max-width:760px){
  .mg-hero{min-height:76svh}
  .mg-ini{font-size:clamp(110px,38vw,180px)}
  .mg-pie-hero{flex-direction:column;align-items:flex-start}
  .mg-nav{align-items:flex-start}
  .mg-intro h1,.mg-sub,.mg-foto{grid-column:1 / -1}
  body.l-monograma .sobre .s-in,body.l-monograma .contacto .wrap{grid-template-columns:1fr}
  body.l-monograma .contacto .datos,body.l-monograma .contacto .btn,.mg-ast-pie{grid-column:1;grid-row:auto}
}
`;
