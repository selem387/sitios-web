// Opción AF "Destilado" (7-dic-2026). Única referencia: www.iandmecoffee.com (One Page Love, producto físico).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Portada casi negra (#161616): un titular enorme en letra muy condensada y en mayúsculas, en dos renglones, con
//    el producto al frente; al bajar el mismo titular se rellena con la foto del producto (texto recortado).
// 2. Foto a pantalla completa con una frase en mayúsculas condensadas al centro y dos sellos que giran (un círculo de
//    borde ondulado y uno liso) con dos palabras cada uno ("NO FLUFF", "NO FILLER").
// 3. Sección de color de marca (verde agua) con un piso inclinado más oscuro, el producto encima y un titular enorme
//    blanco que lo cruza; luego un párrafo corto en blanco.
// 4. Cierre con un titular enorme ("LET'S GET BREWING") y un formulario de líneas.
// Letra: Saira Extra Condensed (sustituye a Moldin Condensed) y Saira Condensed para los textos, de la referencia.
//
// Técnica: CSS nativo (background-clip: text para el titular relleno de foto; los sellos giran con una animación
// CSS que se detiene con "reducir movimiento"). En la referencia la portada es una secuencia de cuadros que avanza con
// el scroll; aquí son dos estados fijos del mismo titular. Sin librerías.
import { esc } from '../../kit/utiles.js';

export const PAR_AF = { titulos: 'Saira Extra Condensed', cuerpo: 'Saira Condensed', ui: 'Saira Condensed', estilo: 'moderno' };
export const URL_FUENTES_AF = 'https://fonts.googleapis.com/css2?family=Saira+Extra+Condensed:wght@600;800&family=Saira+Condensed:wght@300;400;600&display=swap';

/** Parte el titular en dos renglones parejos (la segunda mitad va más grande, como en el modelo). */
export function dosRenglones(texto) {
  const ps = String(texto || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 3) return [ps.join(' '), ''];
  const total = ps.join(' ').length;
  let a = [], k = 0;
  while (k < ps.length - 1 && (a.join(' ').length + ps[k].length) < total * 0.55) a.push(ps[k++]);
  return [a.join(' '), ps.slice(k).join(' ')];
}

const SELLO_ONDA = 'M50 2l6.3 5.9 8.4-2 3.6 7.8 8.6.8.6 8.6 7.8 3.6-2 8.4L89 41.4l-1.4 8.6L93 56.3l-5.9 6.3 2 8.4-7.8 3.6-.8 8.6-8.6.6-3.6 7.8-8.4-2L58.6 96.4 50 98l-6.3-5.9-8.4 2-3.6-7.8-8.6-.8-.6-8.6-7.8-3.6 2-8.4L11 58.6l1.4-8.6L7 43.7l5.9-6.3-2-8.4 7.8-3.6.8-8.6 8.6-.6 3.6-7.8 8.4 2L41.4 11z';

/** Sello que gira: borde ondulado o liso, con dos palabras. */
export const sello = (texto, onda, cls) => `<span class="ds-sello ${cls}" aria-hidden="true"><svg viewBox="0 0 100 100">${onda ? `<path d="${SELLO_ONDA}" fill="none" stroke="currentColor" stroke-width=".8"/>` : '<circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width=".8"/>'}</svg><b>${esc(texto)}</b></span>`;

/** Portada: titular enorme sobre negro, y debajo el mismo titular relleno con la foto principal. */
export function portadaDestilado({ titular, foto, img, enPortada }) {
  const [a, b] = dosRenglones(titular);
  const h = `${esc(a)}${b ? `<br><span>${esc(b)}</span>` : ''}`;
  if (foto?.url) enPortada.add(foto.url);
  const relleno = foto?.url ? ` style="background-image:url('${String(foto.url).replace(/'/g, '%27')}')"` : '';
  return `<section class="ds-hero" id="inicio"><h1 class="ds-titular">${h}</h1><p class="ds-baja">Desliza<span aria-hidden="true"></span></p></section>${foto?.url ? `<section class="ds-relleno"><p class="ds-titular ds-foto"${relleno} aria-hidden="true">${h}</p><figure class="ds-foto-hero">${img(foto, { cls: 'rep-ok' })}</figure></section>` : ''}`;
}

/** Foto a pantalla completa con la frase al centro y los dos sellos que giran. */
export function manifiesto({ frase, foto, img, sellos }) {
  if (!foto || !frase) return '';
  const [a, b] = dosRenglones(frase);
  return `<section class="ds-mani">${img(foto, { cls: 'ds-mani-img' })}<p class="ds-mani-frase">${esc(a)}${b ? `<br><b>${esc(b)}</b>` : ''}</p>${sellos[0] ? sello(sellos[0], true, 'ds-s1') : ''}${sellos[1] ? sello(sellos[1], false, 'ds-s2') : ''}</section>`;
}

/** Productos sobre un piso inclinado de color, con un titular enorme que los cruza. */
export function pisoDestilado({ titulo, frase, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const [a, b] = dosRenglones(frase || titulo);
  const items = fotos.map((x) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="ds-prod">${n ? `<a${waFoto(x)}>` : ''}${img(x)}${n ? `<figcaption>${esc(n)}</figcaption></a>` : ''}</figure>`;
  }).join('');
  return `<section class="ds-piso" id="trabajo"><h2 class="ds-piso-tit">${esc(a)}${b ? `<br><span>${esc(b)}</span>` : ''}</h2><div class="ds-prods">${items}</div></section>`;
}

export const CSS_DESTILADO = `
html:has(body.l-destilado){background:#161616}
body.l-destilado{--ds-negro:#161616;--ds-claro:#F2F2F2;--ds-color:var(--banda);background:var(--ds-negro);color:var(--ds-claro);font-family:var(--fc);font-size:18px;font-weight:300}
body.l-destilado h1,body.l-destilado h2,body.l-destilado h3{font-family:var(--ft);font-weight:800;text-transform:uppercase;color:var(--ds-claro);letter-spacing:-.01em;line-height:.86}
body.l-destilado h2{font-size:clamp(56px,9vw,140px);margin-bottom:30px}
/* barra: logo a la izquierda y menú chico, sobre el fondo */
body.l-destilado .barra{position:absolute;left:0;right:0;background:transparent;border:0;backdrop-filter:none}
body.l-destilado .barra .in{max-width:none;padding:0 clamp(16px,4vw,60px);height:70px}
body.l-destilado .barra .nombre{font:800 26px/1 var(--ft);text-transform:lowercase;color:var(--ds-claro);letter-spacing:-.02em}
body.l-destilado .barra nav{font:400 14px/1 var(--fc);color:var(--ds-claro)}
body.l-destilado .barra .logo{filter:brightness(0) invert(1)}
/* portada */
.ds-hero{min-height:86svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:90px 20px 40px;text-align:center;background:radial-gradient(ellipse at 50% 70%,rgba(120,72,40,.35),transparent 60%),var(--ds-negro)}
.ds-titular{font-family:var(--ft);font-weight:800;text-transform:uppercase;font-size:clamp(54px,8.4vw,128px);line-height:.86;letter-spacing:-.01em;margin:0;color:var(--ds-claro)}
.ds-titular span{font-size:1.5em;line-height:.82}
.ds-baja{margin:auto 0 0;font:600 12px/1 var(--fc);display:flex;flex-direction:column;align-items:center;gap:10px;padding-top:40px}
.ds-baja span{width:1px;height:26px;background:var(--ds-claro)}
.ds-relleno{position:relative;text-align:center;padding:clamp(40px,8vw,100px) 20px 0}
.ds-foto{background-size:cover;background-position:center;-webkit-background-clip:text;background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent}
.ds-foto-hero{margin:clamp(30px,5vw,60px) auto 0;max-width:1100px;clip-path:polygon(8% 0,100% 0,100% 100%,0 100%)}
.ds-foto-hero img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:0!important}
/* manifiesto con sellos */
.ds-mani{position:relative;min-height:100svh;display:grid;place-items:center;overflow:hidden;margin-top:clamp(60px,8vw,110px)}
.ds-mani-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.62);border-radius:0!important}
.ds-mani-frase{position:relative;z-index:1;text-align:center;font:600 clamp(30px,3.6vw,52px)/1.05 var(--ft);text-transform:uppercase;padding:0 20px;margin:0;max-width:22ch}
.ds-mani-frase b{font-weight:800;font-size:1.25em}
.ds-sello{position:absolute;z-index:1;width:clamp(96px,10vw,150px);aspect-ratio:1/1;display:grid;place-items:center;color:var(--ds-claro)}
.ds-sello svg{position:absolute;inset:0;width:100%;height:100%;animation:ds-gira 18s linear infinite}
.ds-sello b{position:relative;font:800 clamp(18px,1.8vw,26px)/.95 var(--ft);text-transform:uppercase;text-align:center;max-width:6ch}
.ds-s1{left:8%;top:18%}.ds-s2{right:10%;bottom:20%}
.ds-s2 svg{animation-direction:reverse}
@keyframes ds-gira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ds-sello svg{animation:none}}
/* piso inclinado de color con productos */
.ds-piso{position:relative;background:var(--ds-color);overflow:hidden;padding:clamp(70px,10vw,140px) clamp(16px,4vw,60px) 0;min-height:100svh;display:flex;flex-direction:column}
.ds-piso::after{content:"";position:absolute;left:0;right:0;bottom:0;height:34%;background:rgba(0,0,0,.18);clip-path:polygon(0 30%,100% 0,100% 100%,0 100%)}
.ds-piso-tit{position:relative;z-index:3;text-align:right;font-size:clamp(64px,9.6vw,150px)!important;color:#FFFFFF!important;margin:0 0 -.35em!important;align-self:flex-end;max-width:12ch}
.ds-piso-tit span{font-size:.62em}
.ds-prods{position:relative;z-index:2;display:flex;gap:clamp(14px,2vw,30px);align-items:flex-end;justify-content:flex-start;margin-top:auto;padding-bottom:clamp(40px,6vw,80px);overflow-x:auto;scrollbar-width:none}
.ds-prod{flex:0 0 clamp(170px,19vw,280px);margin:0}
.ds-prod img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:0!important;box-shadow:0 30px 40px rgba(0,0,0,.35)}
.ds-prod a{color:#FFFFFF;text-decoration:none;border:0!important;padding:0!important;background:none!important}
.ds-prod figcaption{font:600 clamp(18px,1.6vw,24px)/1.1 var(--ft);text-transform:uppercase;margin-top:12px}
/* resto en negro */
body.l-destilado .sec{padding:clamp(80px,10vw,140px) 0;background:transparent}
body.l-destilado .wrap{max-width:1100px}
body.l-destilado .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,60px);align-items:center}
body.l-destilado .sobre .s-in.sin-foto{grid-template-columns:1fr}
body.l-destilado .sobre .retrato{border-radius:0;max-width:none}
body.l-destilado .sobre h2{font-size:clamp(48px,6vw,90px)}
body.l-destilado .sobre .historia{font-size:clamp(18px,1.5vw,22px);line-height:1.45;color:var(--ds-claro)}
body.l-destilado .cifras li{background:transparent;border:1px solid rgba(242,242,242,.4);border-radius:999px;color:var(--ds-claro);font:600 20px/1 var(--ft);text-transform:uppercase}
body.l-destilado .paq{background:transparent;border:0;border-top:1px solid rgba(242,242,242,.25);border-radius:0;padding:20px 0;box-shadow:none;color:var(--ds-claro)}
body.l-destilado .paq-cab h3,body.l-destilado .paq-cab h4{font:800 clamp(28px,3vw,44px)/1 var(--ft);text-transform:uppercase}
body.l-destilado .paq-cab em{color:var(--ds-claro);opacity:.8;font-style:normal;font-weight:600;font-size:22px}
body.l-destilado .paq-det span,body.l-destilado .paq p{color:rgba(242,242,242,.75)}
body.l-destilado .grupo-t{color:var(--ds-claro)}
body.l-destilado .btn{border-radius:999px!important;background:rgba(242,242,242,.18);color:#FFFFFF;font:400 20px/1 var(--fc);min-height:50px;padding:0 12px 0 30px;gap:14px;box-shadow:none}
body.l-destilado .btn::after{content:"→";display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#FFFFFF;color:var(--ds-negro);font-size:16px}
body.l-destilado img,body.l-destilado figure{border-radius:0!important}
body.l-destilado .g-eq img,body.l-destilado .galeria img{filter:grayscale(.2)}
body.l-destilado blockquote{background:transparent;border:0;border-top:1px solid rgba(242,242,242,.25);border-radius:0;box-shadow:none}
body.l-destilado blockquote p{font:600 clamp(24px,2.4vw,34px)/1.1 var(--ft);text-transform:uppercase;color:var(--ds-claro)}
body.l-destilado blockquote cite{color:rgba(242,242,242,.7);font-style:normal}
body.l-destilado .pasos li::before{background:var(--ds-color);color:#FFFFFF}
body.l-destilado .pasos .paso-t{font:800 26px/1 var(--ft);text-transform:uppercase}
body.l-destilado details{border-color:rgba(242,242,242,.25)}
body.l-destilado summary{font:600 clamp(22px,2vw,28px)/1.1 var(--ft);text-transform:uppercase;color:var(--ds-claro)}
body.l-destilado details p{color:rgba(242,242,242,.75)}
/* cierre: titular enorme y datos en renglones de línea */
body.l-destilado .contacto h2{font-size:clamp(64px,11vw,170px);text-align:center}
body.l-destilado .contacto .datos{display:grid;gap:0;max-width:760px;margin:0 auto;justify-items:stretch}
body.l-destilado .contacto .datos p{border-bottom:1px solid rgba(242,242,242,.4);padding:16px 0;margin:0;display:flex;justify-content:space-between;gap:16px;color:var(--ds-claro)}
body.l-destilado .datos b{font:300 18px/1.3 var(--fc);color:rgba(242,242,242,.7)}
body.l-destilado .datos a{color:var(--ds-claro);border:0!important;padding:0!important;background:none!important;min-height:0!important}
body.l-destilado .contacto .rs .red{color:var(--ds-claro);background:transparent!important}
body.l-destilado .contacto .btn{display:flex;width:max-content;margin:34px auto 0}
body.l-destilado footer{margin:0;border:0;background:var(--ds-negro);color:rgba(242,242,242,.6);font-size:13px;padding:30px 20px 90px}
body.l-destilado .wa{background:var(--ds-color)}
@media (max-width:760px){
  .ds-titular span{font-size:1.3em}
  .ds-s1{left:4%;top:8%}.ds-s2{right:4%;bottom:8%}
  .ds-piso-tit{text-align:left;align-self:flex-start}
  body.l-destilado .sobre .s-in{grid-template-columns:1fr}
  body.l-destilado .barra nav{display:none}
}
`;
