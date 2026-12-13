// Opción W "Estancia" (7-dic-2026). Única referencia: www.therealhotels.com (Webby 2025, Viajes y estilo de vida, jurado).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Fondo casi negro (#0B0A0E) y letra clara. Portada con fotos chicas sueltas a distintas alturas, una frase corta
//    centrada en letra con remates y, abajo, el nombre gigante de lado a lado.
// 2. Foto a pantalla completa oscurecida con un párrafo en mayúsculas chicas, una línea vertical y un botón píldora blanco.
// 3. Lista centrada de nombres enormes en letra con remates condensada (las series; aquí, los servicios del cliente).
// 4. Fotos a pantalla completa que se apilan al bajar: antetítulo en mayúsculas, título grande, línea vertical,
//    texto corto y botón píldora.
// 5. Cierre "Stay in the know": título enorme, campo píldora con flecha (aquí lleva a WhatsApp) y columnas de enlaces
//    en mayúsculas chicas.
// Letra: Instrument Serif (sustituye a Tartuffo) e Inter para los textos en mayúsculas chicas.
//
// Técnica: CSS nativo (position: sticky para apilar las fotos, sin librerías). En la referencia, la segunda foto y unas
// miniaturas son video; aquí todo es foto. Con "reducir movimiento" nada se mueve.
import { esc } from '../../kit/utiles.js';

export const PAR_W = { titulos: 'Instrument Serif', cuerpo: 'Inter', ui: 'Inter', estilo: 'elegante' };
export const URL_FUENTES_W = 'https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@300;400;500&display=swap';
export const MAX_SUELTAS = 6;
export const MAX_APILADAS = 5;

// Lugares de las fotos sueltas de la portada (en % del ancho y del alto de la portada), como en la referencia.
const LUGARES = [[18, 10, 10], [36, 4, 9], [77, 8, 12], [11, 21, 9], [69, 32, 8], [90, 27, 9]];

/** Tamaño del nombre gigante para que quepa de lado a lado según su número de letras. */
export const tamNombre = (nombre) => Math.max(9, Math.min(22, Math.round(170 / Math.max(4, String(nombre || '').length))));

/** Portada: fotos sueltas, frase centrada y el nombre gigante abajo. */
export function portadaEstancia({ nombre, titular, subtitulo, fotos, img, enPortada }) {
  const sueltas = fotos.slice(0, MAX_SUELTAS).map((x, k) => {
    enPortada.add(x.url);
    const [l, t, w] = LUGARES[k];
    return `<figure class="es-suelta s${k}" style="left:${l}%;top:${t}%;width:${w}vw">${img(x, { cls: 'rep-ok', eager: k < 2 })}</figure>`;
  }).join('');
  return `<section class="es-hero" id="inicio">${sueltas}<div class="es-frase"><h1>${esc(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div><p class="es-nombre" style="--t:${tamNombre(nombre)}vw;--n:${Math.max(4, String(nombre || '').length)}" aria-hidden="true">${esc(nombre)}</p></section>`;
}

/** Lista enorme y centrada con los nombres de los servicios (como las series de la referencia). */
export function listaEstancia({ antetitulo, nombres, wa }) {
  if (nombres.length < 2) return '';
  return `<section class="es-lista" id="lista"><p class="es-ante">${esc(antetitulo)}</p><ul>${nombres.map((n) => `<li><a${wa}>${esc(n)}</a></li>`).join('')}</ul></section>`;
}

/** Fotos a pantalla completa que se apilan; cada una con su título (si es un producto con nombre) y botón. */
export function apiladasEstancia({ titulo, fotos, img, waFoto, ante }) {
  if (!fotos.length) return '';
  const nombre = (x) => (x.tipo === 'foto_producto' && x.nombre ? x.nombre : '');
  // Las fotos con nombre (habitaciones, productos) van primero: son las que llevan título grande.
  const orden = [...fotos.filter((x) => nombre(x)), ...fotos.filter((x) => !nombre(x))];
  const pilas = orden.slice(0, MAX_APILADAS), resto = orden.slice(MAX_APILADAS);
  const capa = (x, k) => `<article class="es-capa" style="z-index:${k + 1}">${img(x, { cls: 'es-capa-img' })}<div class="es-capa-txt"><p class="es-ante">${esc(ante)}</p>${nombre(x) ? `<h3>${esc(nombre(x))}</h3>` : ''}<span class="es-linea" aria-hidden="true"></span><a class="es-pildora"${waFoto(x)}>Más información →</a></div></article>`;
  const mini = resto.length ? `<div class="es-minis">${resto.map((x) => `<figure>${img(x)}</figure>`).join('')}</div>` : '';
  return `<section class="es-apiladas" id="trabajo"><h2 class="es-ante es-ante-sec">${esc(titulo)}</h2>${pilas.map(capa).join('')}${mini}</section>`;
}

/** Ajustes finales: menú tipo hamburguesa con líneas finas, nombre chico en la barra, enlaces del pie en columnas. */
export function retocarEstancia(html, { navs, wa, cta }) {
  let h = html.replace(/<footer>/, `<footer><div class="es-pie-cols">${navs.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')}<a${wa}>${esc(cta)}</a></div>`);
  return h;
}

export const CSS_ESTANCIA = `
html:has(body.l-estancia){background:#0B0A0E}
body.l-estancia{--es-negro:#0B0A0E;--es-claro:#F3F1F1;--es-gris:rgba(243,241,241,.62);--es-acento:var(--p);background:var(--es-negro);color:var(--es-claro);font-weight:300}
body.l-estancia h1,body.l-estancia h2,body.l-estancia h3{font-family:var(--ft);font-weight:400;color:var(--es-claro)}
body.l-estancia h2{font-size:clamp(44px,8vw,128px);line-height:.95;letter-spacing:-.03em;text-align:center}
.es-ante{font:400 12px/1.45 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:var(--es-claro);max-width:46ch;margin:0 auto;text-align:center}
.es-pildora,body.l-estancia .btn{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 18px;border-radius:999px;background:var(--es-claro);color:var(--es-negro);font:500 12px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;margin-top:0}
.es-pildora:hover,body.l-estancia .btn:hover{background:#FFFFFF}
.es-linea{display:block;width:1px;height:clamp(60px,12vh,120px);background:rgba(243,241,241,.55);margin:22px auto}
/* barra: nombre chico a la izquierda y menú en mayúsculas chicas */
body.l-estancia .barra{position:fixed;left:0;right:0;background:transparent;border:0;backdrop-filter:none;mix-blend-mode:difference}
body.l-estancia .barra .in{max-width:none;padding:0 28px;height:64px}
body.l-estancia .barra .nombre{font:400 11px/1.3 var(--fc);letter-spacing:.06em;text-transform:uppercase;border-left:1px solid var(--es-claro);padding-left:10px;max-width:22ch;color:#FFFFFF}
body.l-estancia .barra nav{font:400 11px/1 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:#FFFFFF}
body.l-estancia .barra .logo{filter:brightness(0) invert(1);height:44px;width:auto;max-width:170px;object-fit:contain}
/* portada */
.es-hero{position:relative;min-height:max(100svh,640px);overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;padding-top:22vh}
.es-suelta{position:absolute;margin:0;aspect-ratio:4/3}
.es-suelta img{width:100%;height:100%;object-fit:cover}
.es-suelta.s1,.es-suelta.s4{aspect-ratio:3/2}.es-suelta.s3{aspect-ratio:3/4}
.es-frase{position:relative;z-index:2;text-align:center;padding:0 20px}
.es-frase h1{font-size:clamp(26px,2.4vw,36px);line-height:1.25;max-width:22ch;margin:0 auto}
.es-frase p{margin:16px auto 0;max-width:34ch;font-size:13px;line-height:1.5;color:var(--es-gris)}
.es-nombre{position:relative;z-index:1;font-family:var(--ft);font-size:var(--t);line-height:.86;letter-spacing:-.035em;text-align:center;white-space:nowrap;margin:0 0 -.04em;color:var(--es-claro)}
@media (max-width:760px){.es-hero{padding-top:max(250px,36vh);min-height:640px}.es-suelta{width:24vw!important}.es-suelta.s0{left:5%!important;top:12%!important}.es-suelta.s1{left:38%!important;top:7%!important}.es-suelta.s2{left:70%!important;top:13%!important}.es-suelta.s3{left:24%!important;top:24%!important;width:18vw!important}.es-suelta.s4,.es-suelta.s5{display:none}.es-nombre{font-size:min(calc(var(--t) * 1.4),calc(200vw / var(--n)))}}
/* sobre: foto a pantalla completa oscurecida con el texto encima */
body.l-estancia .sobre{background:transparent;margin:0;padding:0}
body.l-estancia .sobre .wrap.s-in{position:relative;max-width:none;padding:clamp(120px,24vh,240px) 20px;min-height:100svh;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
body.l-estancia .sobre .retrato{position:absolute;inset:0;max-width:none;border-radius:0;z-index:0}
body.l-estancia .sobre .retrato img{width:100%;height:100%;object-fit:cover;filter:brightness(.5)}
body.l-estancia .sobre .s-in>div{position:relative;z-index:1;max-width:620px}
body.l-estancia .sobre h2{font-size:clamp(40px,5vw,72px);margin-bottom:22px}
body.l-estancia .sobre .historia{font:400 13px/1.55 var(--fc);letter-spacing:.08em;text-transform:uppercase;color:var(--es-claro);max-width:none}
body.l-estancia .sobre .firma{font:400 12px/1.4 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:var(--es-gris)}
body.l-estancia .sobre .historias::after{content:"";display:block;width:1px;height:90px;background:rgba(243,241,241,.55);margin:26px auto 0}
body.l-estancia .cifras{justify-content:center}body.l-estancia .cifras li{background:transparent;border:1px solid rgba(243,241,241,.4);color:var(--es-claro);border-radius:999px;font-size:20px}
body.l-estancia .sobre .s-in.sin-foto{min-height:0}
/* lista enorme */
.es-lista{padding:clamp(80px,14vh,140px) 20px;text-align:center}
.es-lista ul{list-style:none;margin-top:clamp(40px,8vh,90px)}
.es-lista li{font-family:var(--ft);font-size:clamp(44px,7.6vw,120px);line-height:1.08;letter-spacing:-.025em}
.es-lista li a{text-decoration:none;color:var(--es-claro);transition:color .3s}
.es-lista li a:hover{color:var(--es-gris)}
/* fotos que se apilan */
.es-apiladas{position:relative;padding-top:40px}
.es-ante-sec{font-family:var(--fc)!important;font-size:12px!important;letter-spacing:.1em!important;margin-bottom:40px!important}
.es-capa{position:sticky;top:0;height:100svh;min-height:560px;overflow:hidden;display:grid;place-items:center}
.es-capa-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.62)}
.es-capa-txt{position:relative;text-align:center;padding:0 20px;display:flex;flex-direction:column;align-items:center}
.es-capa h3{font-size:clamp(44px,5.6vw,84px);line-height:1;letter-spacing:-.02em;margin-top:22px}
.es-minis{position:relative;z-index:20;background:var(--es-negro);display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;padding:40px clamp(16px,3vw,40px)}
.es-minis img{width:100%;aspect-ratio:4/3;object-fit:cover}
/* servicios con precios: renglones finos */
body.l-estancia #servicios h2{margin-bottom:46px}
body.l-estancia .paq{background:transparent;border:0;border-top:1px solid rgba(243,241,241,.25);border-radius:0;padding:22px 0}
body.l-estancia .paq-cab h3,body.l-estancia .paq-cab h4{font-size:32px}
body.l-estancia .paq-cab em{color:var(--es-claro);font:400 13px/1 var(--fc);letter-spacing:.08em}
body.l-estancia .paq-det span{color:var(--es-gris)}
body.l-estancia .grupo-t::after{background:rgba(243,241,241,.25)}
/* opiniones, proceso, preguntas */
body.l-estancia .sec{padding:clamp(80px,12vh,130px) 0 20px}
body.l-estancia blockquote{background:transparent;border:0;border-top:1px solid rgba(243,241,241,.25);border-radius:0;padding:24px 0;text-align:center}
body.l-estancia blockquote p{font-size:clamp(24px,2.4vw,32px);line-height:1.2;color:var(--es-claro)}
body.l-estancia blockquote cite{font:400 11px/1.4 var(--fc);letter-spacing:.12em;text-transform:uppercase;color:var(--es-gris)}
body.l-estancia .pasos li::before{background:transparent;border:1px solid rgba(243,241,241,.5);color:var(--es-claro);font-weight:400}
body.l-estancia .pasos .paso-t{font-family:var(--ft);font-size:28px;font-weight:400}
body.l-estancia .pasos .paso-d{color:var(--es-gris)}
body.l-estancia #faq .faq-l{max-width:900px;margin:0 auto}
body.l-estancia details{border-color:rgba(243,241,241,.25)}
body.l-estancia summary{font-size:clamp(22px,2.2vw,30px);color:var(--es-claro)}
body.l-estancia details p{color:var(--es-gris)}
body.l-estancia .g-eq{columns:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
body.l-estancia .g-eq img,body.l-estancia .galeria img{border-radius:0!important}
body.l-estancia .galeria figure{border-radius:0!important}
/* cierre: título enorme, campo píldora hacia WhatsApp */
body.l-estancia .contacto{padding:clamp(90px,14vh,150px) 0 20px;text-align:center}
body.l-estancia .contacto h2{font-size:clamp(56px,8.8vw,128px);margin-bottom:18px}
body.l-estancia .contacto .datos{max-width:760px;margin:0 auto;justify-items:center;color:var(--es-gris)}
body.l-estancia .datos b{font:400 11px/1.4 var(--fc);letter-spacing:.12em;text-transform:uppercase;color:var(--es-claro);margin-bottom:6px}
body.l-estancia .datos p{align-items:center}
body.l-estancia .contacto .btn{width:min(100%,760px);justify-content:space-between;min-height:52px;margin-top:34px;padding:0 8px 0 22px;background:#1A191E;color:var(--es-gris);font-weight:400}
body.l-estancia .contacto .btn::after{content:"→";display:grid;place-items:center;width:46px;height:36px;border-radius:999px;background:var(--es-claro);color:var(--es-negro);font-size:16px}
body.l-estancia footer{margin-top:0;border:0;background:var(--es-negro);color:var(--es-gris);padding:60px 20px 100px;font:400 11px/1.6 var(--fc);letter-spacing:.06em}
.es-pie-cols{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 46px;margin-bottom:34px;text-transform:uppercase;letter-spacing:.12em;font-size:11px}
.es-pie-cols a{color:var(--es-claro);text-decoration:none;border:0!important;padding:0!important;background:none!important;min-height:0!important}
body.l-estancia .wa{background:var(--es-claro)}body.l-estancia .wa svg{fill:var(--es-negro)}
@media (prefers-reduced-motion:reduce){.es-capa{position:relative}}
`;
