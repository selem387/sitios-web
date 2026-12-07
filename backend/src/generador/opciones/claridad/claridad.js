// Opción U "Claridad" (7-dic-2026). Única referencia: www.complexlaw.co.uk (Webby 2026, Legal, voto del público).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Fondo crudo (#FDF9F6) con dos líneas guía verticales a los lados del contenido y una cuadrícula tenue en la portada.
// 2. Barra blanca baja: logo, menú al centro en letra chica y un botón claro a la derecha.
// 3. Portada centrada: titular grande con remates (PT Serif) cuya última palabra va en cursiva del color de la marca y con
//    un trazo a mano debajo; texto corto; dos botones chicos (uno relleno claro, otro con borde punteado); debajo, una
//    ilustración grande. Aquí la ilustración es la foto principal del cliente dentro de un marco punteado de color claro,
//    con destellos de cuatro puntas alrededor (como los de la referencia).
// 4. Servicios: título centrado con cursiva, tarjetas de color claro con borde punteado, cada una de un tono distinto.
// 5. "Nuestra promesa": tablero con borde fino, texto y etiqueta a la izquierda, foto en marco punteado a la derecha.
// 6. Equipo: retratos redondos sobre círculos de color.
// 7. Opiniones en columnas, preguntas frecuentes en renglones con un cuadrito "+", y un cierre centrado sobre cuadrícula.
// Letra: PT Serif (títulos, peso normal, interletra negativa) e Inter (texto 15–16 px en gris). Botones de 8 px de radio.
//
// Técnica: CSS nativo, sin librerías. Las secciones son las del kit (siguen el mapa del giro); esta opción solo les da
// la forma de la referencia. Nada se mueve salvo un leve levantamiento de tarjetas al pasar el mouse.
import { esc } from '../../kit/utiles.js';

export const PAR_U = { titulos: 'PT Serif', cuerpo: 'Inter', ui: 'Inter', estilo: 'elegante' };
export const URL_FUENTES_U = 'https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600&display=swap';

/** Titular con la última palabra (o las dos últimas si la última es muy corta) en cursiva de color. */
export function conCursiva(texto, { trazo = false } = {}) {
  const t = String(texto || '').trim();
  const palabras = t.split(/\s+/);
  if (palabras.length < 2) return esc(t);
  const n = palabras[palabras.length - 1].replace(/[^\p{L}\p{N}]/gu, '').length <= 3 && palabras.length > 2 ? 2 : 1;
  const ant = palabras.slice(0, -n).join(' '), ult = palabras.slice(-n).join(' ');
  return `${esc(ant)} <em class="cx-cur">${esc(ult)}${trazo ? TRAZO : ''}</em>`;
}

const TRAZO = '<svg class="cx-trazo" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16c60-9 150-13 290-8M40 21c70-6 150-8 220-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const DESTELLO = (cls) => `<svg class="cx-destello ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1c.6 5.6 4.4 10.4 11 11-6.6.6-10.4 5.4-11 11-.6-5.6-4.4-10.4-11-11 6.6-.6 10.4-5.4 11-11Z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>`;

/** Portada: titular centrado con cursiva, texto, dos botones y la foto principal en marco punteado. */
export function portadaClaridad({ titular, subtitulo, cta, wa, foto, img, segundo }) {
  const marco = foto ? `<div class="cx-marco cx-marco-hero">${img(foto, { cls: 'rep-ok', eager: true, sizes: ' sizes="(min-width:1200px) 1100px, 92vw"' })}</div>` : '';
  return `<section class="cx-hero" id="inicio"><div class="cx-cuad" aria-hidden="true"></div>${DESTELLO('d1')}${DESTELLO('d2')}${DESTELLO('d3')}<div class="wrap cx-hero-in"><h1>${conCursiva(titular, { trazo: true })}</h1>${subtitulo ? `<p class="cx-sub">${esc(subtitulo)}</p>` : ''}<div class="cx-botones"><a class="btn cx-b1"${wa}>${esc(cta)}</a>${segundo ? `<a class="btn cx-b2" href="${esc(segundo.href)}">${esc(segundo.texto)}</a>` : ''}</div>${marco}</div></section>`;
}

/** Retoques finales: cursiva en los títulos de sección, etiquetas sobre algunos títulos y botón en la barra. */
export function retocarClaridad(html, { wa, cta, etiquetas = {} }) {
  let h = html.replace(/<h2>([^<]+)<\/h2>/g, (m, t) => `<h2>${conCursiva(t.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'))}</h2>`);
  for (const [id, txt] of Object.entries(etiquetas)) {
    if (!txt) continue;
    // En "trabajo" el título comparte renglón con las flechas: la etiqueta va arriba de ese renglón.
    const re = new RegExp(`(<section[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?)(<div class="tr-cab">|<h2>)`);
    h = h.replace(re, `$1<span class="cx-pill"><i aria-hidden="true"></i>${esc(txt)}</span>$2`);
  }
  // Botón claro a la derecha de la barra, como "Start your claim" en la referencia.
  h = h.replace(/(<header class="barra"><div class="wrap in">[\s\S]*?<\/nav>)/, `$1<a class="cx-barra-btn"${wa}>${esc(cta)}</a>`);
  // Líneas guía a los lados del contenido.
  h = h.replace(/<main>/, '<div class="cx-guias" aria-hidden="true"></div><main>');
  return h;
}

export const CSS_CLARIDAD = `
html:has(body.l-claridad){background:#FDF9F6}
body.l-claridad{--cx-papel:#FDF9F6;--cx-tinta:var(--fg);--cx-gris:color-mix(in srgb,var(--fg) 62%,var(--cx-papel));--cx-linea:color-mix(in srgb,var(--p) 22%,#E9E2DC);--cx-t1:color-mix(in srgb,var(--p) 14%,#FFFFFF);--cx-t1b:color-mix(in srgb,var(--p) 40%,#FFFFFF);--cx-t2:#F8EEE3;--cx-t2b:#E3C7A6;--cx-t2f:#5D3D0C;--cx-t3:#ECF1F9;--cx-t3b:#B9CBE6;--cx-t3f:#0C3F6E;background:var(--cx-papel);color:var(--cx-gris);font-size:16px}
body.l-claridad h1,body.l-claridad h2,body.l-claridad h3,body.l-claridad summary,body.l-claridad blockquote cite{color:var(--cx-tinta)}
body.l-claridad h1{font-size:clamp(40px,6.4vw,76px);line-height:1.1;letter-spacing:-.012em;font-weight:400}
body.l-claridad h2{font-size:clamp(30px,4vw,44px);line-height:1.15;letter-spacing:-.01em;margin-bottom:18px}
body.l-claridad h3{font-size:22px;line-height:1.3;letter-spacing:-.01em}
.cx-cur{font-style:italic;color:var(--p);position:relative;white-space:nowrap}
.cx-trazo{position:absolute;left:-2%;right:-2%;bottom:-.2em;width:104%;height:.32em;color:var(--p);overflow:visible}
main{position:relative;z-index:1}
.cx-guias{position:fixed;inset:0;margin:0 auto;max-width:1240px;border-left:1px dashed var(--cx-linea);border-right:1px dashed var(--cx-linea);pointer-events:none;z-index:0}
/* barra */
body.l-claridad .barra{background:color-mix(in srgb,#FFFFFF 92%,transparent);border-bottom:1px solid var(--cx-linea)}
body.l-claridad .barra .in{height:72px;gap:24px;max-width:1240px}
body.l-claridad .barra nav{gap:26px;font-size:14px;font-weight:500;color:var(--cx-gris);margin:0 auto}
body.l-claridad .barra nav a:hover{color:var(--cx-tinta)}
.cx-barra-btn{flex:0 0 auto;display:inline-flex;align-items:center;min-height:44px;padding:10px 20px;border-radius:8px;background:var(--cx-t1);border:1px solid var(--cx-t1b);color:var(--cx-tinta);font-weight:500;font-size:14px;text-decoration:none}
.cx-barra-btn:hover{background:var(--cx-t1b)}
@media (max-width:760px){.cx-barra-btn{padding:8px 14px;font-size:13px}}
/* botones */
body.l-claridad .btn{border-radius:8px;padding:12px 24px;min-height:46px;font-size:15px;font-weight:500;background:var(--cx-t1);color:var(--cx-tinta);border:1px solid var(--cx-t1b);box-shadow:none}
body.l-claridad .btn:hover{background:var(--cx-t1b)}
body.l-claridad .btn.cx-b2{background:transparent;border:1px dashed var(--cx-linea);color:var(--cx-gris)}
body.l-claridad .btn.cx-b2:hover{border-color:var(--cx-t1b);color:var(--cx-tinta)}
/* portada */
.cx-hero{position:relative;padding:72px 0 40px;text-align:center;overflow:hidden}
.cx-cuad{position:absolute;inset:0;background-image:linear-gradient(var(--cx-linea) 1px,transparent 1px),linear-gradient(90deg,var(--cx-linea) 1px,transparent 1px);background-size:72px 72px;opacity:.35;-webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%);mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%)}
.cx-hero-in{position:relative}
.cx-hero h1{max-width:15ch;margin:0 auto}
.cx-sub{max-width:56ch;margin:22px auto 0;font-size:17px;line-height:1.6;color:var(--cx-gris)}
.cx-botones{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:26px}.cx-botones .btn{margin-top:0}
.cx-destello{position:absolute;width:26px;height:26px;color:var(--cx-tinta);opacity:.55}
.cx-destello.d1{left:9%;top:150px}.cx-destello.d2{right:12%;top:110px;width:20px;height:20px}.cx-destello.d3{right:7%;top:300px;width:16px;height:16px}
.cx-marco{background:var(--cx-t1);border:1.5px dashed var(--cx-t1b);border-radius:18px;padding:14px}
.cx-marco img{width:100%;border-radius:10px;object-fit:cover}
.cx-marco-hero{margin:52px auto 0;max-width:1100px}.cx-marco-hero img{aspect-ratio:16/7.2;height:auto}
@media (max-width:760px){.cx-hero{padding:48px 0 24px}.cx-marco-hero img{aspect-ratio:4/3.4}.cx-destello.d1{left:4%;top:40px}.cx-destello.d2,.cx-destello.d3{display:none}}
/* secciones */
body.l-claridad .sec{padding:96px 0 24px}
body.l-claridad .wrap{max-width:1180px;padding:0 24px}
body.l-claridad .sec-intro{color:var(--cx-gris);font-size:17px}
.cx-pill{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:8px;background:var(--cx-t1);border:1px solid var(--cx-t1b);font-size:13px;font-weight:500;color:var(--cx-tinta);margin-bottom:18px}
.cx-pill i{width:9px;height:9px;border:2px solid var(--p);border-radius:50% 50% 50% 0;transform:rotate(-45deg)}
/* servicios: título centrado y tarjetas punteadas de tres tonos */
body.l-claridad #servicios .wrap>h2,body.l-claridad #servicios .sec-intro{text-align:center;margin-left:auto;margin-right:auto}
body.l-claridad #servicios .sec-intro{max-width:64ch;margin-top:-4px}
body.l-claridad #servicios .paqs{grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin-top:34px}
body.l-claridad .paq{border-radius:12px;padding:26px 24px 30px;border:1.5px dashed var(--cx-t1b);background:var(--cx-t1);transition:transform .25s ease}
body.l-claridad .paq:hover{transform:translateY(-3px)}
body.l-claridad .paqs .paq:nth-child(3n+2){background:var(--cx-t2);border-color:var(--cx-t2b)}body.l-claridad .paqs .paq:nth-child(3n+2) :is(h3,h4){color:var(--cx-t2f)}
body.l-claridad .paqs .paq:nth-child(3n){background:var(--cx-t3);border-color:var(--cx-t3b)}body.l-claridad .paqs .paq:nth-child(3n) :is(h3,h4){color:var(--cx-t3f)}
body.l-claridad .paq-cab h3,body.l-claridad .paq-cab h4{font-family:var(--ft);font-weight:400;font-size:22px}
body.l-claridad .paq-cab em{color:var(--cx-tinta);font-weight:600}
body.l-claridad .paq-det span,body.l-claridad .paq-det ul.inc{font-size:15px;color:var(--cx-gris);line-height:1.6}
body.l-claridad .grupo-t{font-size:26px}body.l-claridad .grupo-t::after{background:none;border-top:1px dashed var(--cx-linea)}
body.l-claridad #servicios .centro{margin-top:30px}
/* sobre: tablero con texto a la izquierda y foto en marco a la derecha */
body.l-claridad .sobre{background:transparent;margin-top:0;padding-bottom:24px}
body.l-claridad .sobre .s-in{background:#FFFFFF;border:1px solid var(--cx-linea);border-radius:16px;padding:clamp(24px,4vw,48px);gap:clamp(24px,4vw,56px)}
body.l-claridad .sobre .retrato{order:2;max-width:none;border-radius:16px;background:var(--cx-t1);border:1.5px dashed var(--cx-t1b);padding:14px}
body.l-claridad .sobre .retrato img{border-radius:10px;aspect-ratio:1/1;object-fit:cover}
body.l-claridad .historia{font-size:17px;line-height:1.65;color:var(--cx-gris)}
body.l-claridad .firma{color:var(--cx-tinta);font-weight:600}
body.l-claridad .cifras li{font-size:20px;border-radius:10px;border:1px dashed var(--cx-t1b);background:var(--cx-t1);color:var(--cx-tinta)}
@media (min-width:900px){body.l-claridad .sobre .s-in{grid-template-columns:1.1fr .9fr}body.l-claridad .sobre .s-in.sin-foto{grid-template-columns:1fr}}
/* equipo: retratos redondos sobre círculos de color */
body.l-claridad .g-eq{display:flex;flex-wrap:wrap;justify-content:center;gap:18px;columns:auto;margin-top:36px}
body.l-claridad .g-eq figure{width:clamp(110px,13vw,150px);aspect-ratio:1;border-radius:50%!important;overflow:hidden;margin:0;background:var(--cx-t1)}
body.l-claridad .g-eq figure:nth-child(3n+2){background:var(--cx-t2)}body.l-claridad .g-eq figure:nth-child(3n){background:var(--cx-t3)}
body.l-claridad .g-eq img{width:100%;height:100%;object-fit:cover;border-radius:50%!important}
/* trabajo: carrusel en marcos punteados */
body.l-claridad .galeria.g-car figure{background:var(--cx-t1);border:1.5px dashed var(--cx-t1b);padding:10px;border-radius:14px}
body.l-claridad .galeria.g-car img{height:clamp(300px,40vw,440px);border-radius:8px}
body.l-claridad .tr-b{border-radius:8px;background:#FFFFFF;border:1px solid var(--cx-linea)}
body.l-claridad .galeria img{border-radius:10px}
/* opiniones en columnas, sin tarjeta */
body.l-claridad .quotes{gap:0;margin-top:30px;border-top:1px solid var(--cx-linea)}
body.l-claridad blockquote{background:transparent;border:0;border-radius:0;padding:28px 28px 28px 0;display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:14px}
body.l-claridad blockquote p{font-family:var(--fc);font-size:15.5px;line-height:1.65;color:var(--cx-gris)}
body.l-claridad blockquote cite{font-family:var(--ft);font-size:21px;margin-top:0;color:var(--cx-tinta)}
@media (min-width:900px){body.l-claridad .quotes blockquote+blockquote{padding-left:28px;border-left:1px solid var(--cx-linea)}}
body.l-claridad .quotes .cap img{border-radius:12px;border:1.5px dashed var(--cx-t1b)}
/* proceso: rejilla de valores con cuadrito numerado */
body.l-claridad .pasos li{padding-left:0;padding-top:58px}
body.l-claridad .pasos li::before{top:0;left:0;width:40px;height:40px;border-radius:8px;background:var(--cx-t1);border:1px solid var(--cx-t1b);color:var(--p);font-weight:600}
body.l-claridad .pasos .paso-t{font-family:var(--ft);font-weight:400;font-size:22px;color:var(--cx-tinta);margin-bottom:8px}
body.l-claridad .pasos .paso-d{font-size:15px;line-height:1.6;color:var(--cx-gris);opacity:1}
/* preguntas: título centrado, renglones con cuadrito "+" */
body.l-claridad #faq .faq-l{max-width:980px;margin:0 auto}
body.l-claridad #faq h2{text-align:center;font-size:clamp(34px,4.6vw,52px);margin-bottom:40px}
body.l-claridad details{border-bottom:1px solid var(--cx-linea);padding:22px 0}
body.l-claridad summary{font-family:var(--fc);font-size:16px;font-weight:500;display:flex;justify-content:space-between;align-items:center;gap:20px}
body.l-claridad summary::after{content:"+";flex:0 0 auto;width:28px;height:28px;border:1px solid var(--cx-linea);border-radius:6px;display:grid;place-items:center;font-size:18px;color:var(--cx-gris);background:#FFFFFF}
body.l-claridad details[open] summary::after{content:"–"}
body.l-claridad details p{font-size:15.5px;line-height:1.65}
/* contacto: cierre centrado sobre cuadrícula */
body.l-claridad .contacto{margin-top:72px;padding:0}
body.l-claridad .contacto .wrap{position:relative;text-align:center;padding:clamp(56px,8vw,110px) 24px;border-top:1px solid var(--cx-linea);border-bottom:1px solid var(--cx-linea);background-image:linear-gradient(var(--cx-linea) 1px,transparent 1px),linear-gradient(90deg,var(--cx-linea) 1px,transparent 1px);background-size:25% 33.4%;background-position:center;--cx-linea:color-mix(in srgb,var(--p) 12%,#EFE9E3)}
body.l-claridad .contacto .wrap>*{position:relative}
body.l-claridad .contacto h2{font-size:clamp(32px,4.4vw,50px);background:var(--cx-papel);display:inline-block;padding:6px 18px;border-radius:10px}
body.l-claridad .contacto .datos{max-width:860px;margin:18px auto 0;gap:12px;background:var(--cx-papel);padding:18px;border-radius:14px;border:1px solid var(--cx-linea)}
body.l-claridad .datos b{font-family:var(--ft);font-size:19px;color:var(--cx-tinta)}
body.l-claridad .datos p{font-size:15px}
body.l-claridad footer{margin-top:0;border-top:0;background:var(--cx-papel);color:var(--cx-gris);position:relative;z-index:1}
@media (max-width:760px){body.l-claridad .contacto .wrap{background-size:50% 25%}body.l-claridad .sec{padding-top:72px}}
`;
