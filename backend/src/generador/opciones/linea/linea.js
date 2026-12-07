// Opción X "Línea" (7-dic-2026). Única referencia: 855-how-to-quit.org (Webby 2025, Salud y bienestar, voto del público).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Papel gris claro con grano (#DCDCD7), letra negra. Arriba, un botón píldora negro a la izquierda y el nombre en
//    letra condensada gruesa a la derecha.
// 2. Portada: titular enorme en mayúsculas condensadas, con unos paréntesis que encierran un objeto redondo (una pastilla
//    en la referencia; aquí, la foto principal del cliente en círculo). Debajo, un párrafo corto y un número en gris.
// 3. Tabla de renglones con líneas finas: a la izquierda un círculo de color, luego un nombre grande en letra mono con
//    solo el contorno, una descripción y, a la derecha, etiquetas píldora chiquitas (aquí, el precio).
// 4. Títulos de sección en dos renglones escalonados ("LISTEN TO / HOW THEY QUIT").
// 5. Tabla de noticias con columnas (fecha, título, descripción) separadas por líneas: aquí, preguntas y pasos.
// 6. Pie negro con columnas rotuladas en mono chica y separadas por líneas verticales.
// Letra: Antonio (sustituye a Waldenburg Fett Schmal), Archivo Narrow para el texto y Space Mono para los nombres.
//
// Técnica: CSS nativo, sin librerías y sin movimiento. El grano del papel es un SVG en línea.
import { esc } from '../../kit/utiles.js';

export const PAR_X = { titulos: 'Antonio', cuerpo: 'Archivo Narrow', ui: 'Space Mono', estilo: 'moderno' };
export const URL_FUENTES_X = 'https://fonts.googleapis.com/css2?family=Antonio:wght@600;700&family=Archivo+Narrow:wght@400;500&family=Space+Mono&display=swap';
// Colores de las "pastillas" de la tabla (los de la referencia), el primero es el de la marca.
export const PASTILLAS = ['var(--p)', '#E7B46E', '#C9CF3E', '#D46A8F', '#6FB6D9', '#E5602F', '#5CC7B9', '#B8B6C8'];

/** Titular con los paréntesis y el círculo con la foto principal. */
export function portadaLinea({ titular, subtitulo, foto, img, tel }) {
  const circulo = foto ? `<span class="ln-grupo"><span class="ln-paren" aria-hidden="true">(</span><span class="ln-circulo">${img(foto, { cls: 'rep-ok', eager: true })}</span><span class="ln-paren" aria-hidden="true">)</span></span>` : '';
  return `<section class="ln-hero" id="inicio"><div class="wrap"><h1><span class="ln-tit">${esc(titular)}</span> ${circulo}</h1><div class="ln-hero-pie"><p class="ln-sub">${esc(subtitulo || '')}</p>${tel ? `<p class="ln-tel">${esc(tel)}</p>` : ''}</div></div></section>`;
}

/** Título escalonado en dos renglones: la segunda mitad de las palabras va corrida a la derecha. */
export function tituloEscalonado(texto) {
  const p = String(texto || '').trim().split(/\s+/);
  if (p.length < 2) return esc(texto);
  const k = Math.ceil(p.length / 2);
  return `<span class="ln-r1">${esc(p.slice(0, k).join(' '))}</span><span class="ln-r2">${esc(p.slice(k).join(' '))}</span>`;
}

/** Tabla de servicios: círculo de color, nombre con contorno, descripción y precio en píldora. */
export function tablaServicios({ titulo, grupos, mostrarPrecios, wa, cotizar }) {
  const filas = grupos.flatMap((g) => (g.opciones.length > 1 ? g.opciones.map((o) => ({ ...o, nombre: `${g.nombre} · ${o.nombre}` })) : [{ ...g.opciones[0], nombre: g.nombre }]))
    .filter((o) => o?.nombre);
  if (!filas.length) return '';
  const det = (o) => String(o.detalle || '').replace(/\n+/g, ' · ');
  const fila = (o, k) => `<li class="ln-fila"><span class="ln-pastilla" style="--c:${PASTILLAS[k % PASTILLAS.length]}" aria-hidden="true">${String(k + 1).padStart(2, '0')}</span><a class="ln-nombre"${wa}>${esc(o.nombre)}</a><span class="ln-det">${esc(det(o))}</span><span class="ln-etqs">${mostrarPrecios && o.precio ? `<i>${esc(o.precio)}</i>` : ''}${cotizar ? `<i class="ln-color">${esc(cotizar)}</i>` : ''}</span></li>`;
  return `<section class="sec ln-tabla" id="servicios"><div class="wrap"><h2>${tituloEscalonado(titulo)}</h2><div class="ln-cab" aria-hidden="true"><span></span><span>Servicio</span><span>Descripción</span><span>Detalles</span></div><ol>${filas.map(fila).join('')}</ol></div></section>`;
}

/** Tabla de columnas (como las noticias de la referencia) para preguntas frecuentes. */
export function tablaPreguntas({ titulo, faq }) {
  const fq = (faq || []).filter((x) => x.pregunta && x.respuesta);
  if (!fq.length) return '';
  return `<section class="sec ln-noticias" id="faq"><div class="wrap"><h2>${tituloEscalonado(titulo)}</h2><div class="ln-cab3" aria-hidden="true"><span>N.º</span><span>Pregunta</span><span>Respuesta</span></div>${fq.map((x, k) => `<div class="ln-n"><span>${String(k + 1).padStart(2, '0')}</span><h3>${esc(x.pregunta)}</h3><p>${esc(x.respuesta)}</p></div>`).join('')}</div></section>`;
}

/** Títulos escalonados en las secciones del kit, botón "MENÚ" y nombre a la derecha de la barra. */
export function retocarLinea(html) {
  return html.replace(/<h2>([^<]+)<\/h2>/g, (m, t) => `<h2>${tituloEscalonado(t.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'))}</h2>`);
}

const GRANO = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

export const CSS_LINEA = `
html:has(body.l-linea){background:#DCDCD7}
body.l-linea{--ln-papel:#DCDCD7;--ln-tinta:#111111;--ln-gris:#7B7B7B;--ln-linea:#111111;background:var(--ln-papel) ${GRANO};color:var(--ln-tinta);font-size:16px;line-height:1.35}
body.l-linea h1,body.l-linea h2{font-family:var(--ft);font-weight:700;text-transform:uppercase;letter-spacing:-.01em;color:var(--ln-tinta)}
body.l-linea h2{font-size:clamp(46px,5.6vw,80px);line-height:.92;margin-bottom:40px}
.ln-r1,.ln-r2{display:block}.ln-r2{padding-left:clamp(48px,11vw,170px)}
body.l-linea .wrap{max-width:none;padding:0 clamp(16px,2.2vw,32px)}
/* barra: nombre a la derecha y menú en píldora negra a la izquierda */
body.l-linea .barra{background:transparent;border:0;backdrop-filter:none;position:absolute;left:0;right:0}
body.l-linea .barra .in{flex-direction:row-reverse;height:64px}
body.l-linea .barra .nombre{font-family:var(--ft);font-weight:700;font-size:15px;text-transform:uppercase;letter-spacing:.01em}
body.l-linea .barra nav{gap:6px;font:400 12px/1 var(--fc);text-transform:uppercase;letter-spacing:.04em}
body.l-linea .barra nav a{background:var(--ln-tinta);color:var(--ln-papel);padding:9px 14px;border-radius:999px}
body.l-linea .logo{height:34px}
/* portada */
.ln-hero{display:flex;align-items:center;padding:clamp(120px,22vh,220px) 0 60px}
.ln-hero h1{font-size:clamp(52px,9.2vw,140px);line-height:.92}
.ln-grupo{display:inline-flex;align-items:center;white-space:nowrap;vertical-align:top;margin-left:.12em}.ln-paren{font-weight:400;font-size:1em;line-height:1}
.ln-circulo{display:inline-block;width:.78em;height:.78em;border-radius:50%;overflow:hidden;margin:0 .5em;box-shadow:0 .04em .08em rgba(0,0,0,.25),inset 0 0 0 1px rgba(0,0,0,.1)}
.ln-circulo img{width:100%;height:100%;object-fit:cover}
.ln-hero-pie{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-top:22px;flex-wrap:wrap}
.ln-sub{max-width:62ch;font-size:clamp(17px,1.4vw,20px);line-height:1.3}
.ln-tel{font:400 14px/1 var(--fc);color:var(--ln-gris)}
/* tabla de servicios */
.ln-cab,.ln-fila{display:grid;grid-template-columns:110px minmax(0,1.3fr) minmax(0,1fr) auto;gap:24px;align-items:center}
.ln-cab{font:400 10px/1 'Space Mono',monospace;text-transform:uppercase;letter-spacing:.04em;padding:0 0 8px;border-bottom:1px solid var(--ln-linea)}
.ln-tabla ol{list-style:none}
.ln-fila{padding:18px 0;border-bottom:1px solid var(--ln-linea);min-height:84px}
.ln-pastilla{width:62px;height:38px;border-radius:999px;background:var(--c);display:grid;place-items:center;font:400 13px/1 'Space Mono',monospace;color:rgba(0,0,0,.35);box-shadow:inset 0 -3px 6px rgba(0,0,0,.18),inset 0 3px 5px rgba(255,255,255,.45),0 2px 4px rgba(0,0,0,.18)}
.ln-fila:nth-child(3n+2) .ln-pastilla{width:42px;height:42px}
.ln-nombre{font:400 clamp(26px,3vw,44px)/1 'Space Mono',monospace;text-transform:uppercase;color:transparent;-webkit-text-stroke:1px #8A8A8A;text-decoration:none;letter-spacing:-.02em;overflow-wrap:anywhere}
.ln-nombre:hover{-webkit-text-stroke:1px var(--ln-tinta)}
.ln-det{font-size:15px;line-height:1.3}
.ln-etqs{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.ln-etqs i{font:normal 400 10px/1 'Space Mono',monospace;text-transform:uppercase;border:1px solid #9A9A9A;border-radius:999px;padding:4px 8px;color:#6A6A6A;background:transparent;white-space:nowrap}
.ln-etqs i.ln-color{background:var(--p);color:#FFFFFF;border-color:transparent}
@media (max-width:760px){.ln-cab{display:none}.ln-fila{grid-template-columns:56px 1fr auto;gap:10px 14px}.ln-det{grid-column:2/4}.ln-etqs{grid-column:3;grid-row:1}.ln-pastilla{width:48px;height:30px}.ln-fila:nth-child(3n+2) .ln-pastilla{width:32px;height:32px}}
/* preguntas en tabla de columnas */
.ln-cab3,.ln-n{display:grid;grid-template-columns:110px minmax(0,1fr) minmax(0,2.2fr);gap:0}
.ln-cab3{font:400 10px/1 'Space Mono',monospace;text-transform:uppercase;padding-bottom:8px;border-bottom:1px solid var(--ln-linea)}
.ln-n{border-bottom:1px solid var(--ln-linea);padding:0 0 28px;margin-top:10px}
.ln-n>*{border:1px solid var(--ln-linea);border-top:0;padding:6px 10px 10px;font-size:14px;line-height:1.35}
.ln-n>*+*{border-left:0}
.ln-n h3{font-family:var(--fc);font-weight:500;font-size:14px}
@media (max-width:760px){.ln-cab3{display:none}.ln-n{grid-template-columns:44px 1fr}.ln-n p{grid-column:1/3;border-left:1px solid var(--ln-linea)}}
/* secciones del kit con la forma del modelo */
body.l-linea .sec{padding:110px 0 10px}
body.l-linea .sobre{background:transparent;margin-top:0}
body.l-linea .sobre .s-in{align-items:start}
body.l-linea .retrato{border-radius:50%;aspect-ratio:1;max-width:380px}
body.l-linea .retrato img{width:100%;height:100%;object-fit:cover}
body.l-linea .historia{font-size:19px;line-height:1.35;max-width:60ch}
body.l-linea .firma{font:400 12px/1.4 'Space Mono',monospace;text-transform:uppercase}
body.l-linea .cifras li{font-family:var(--ft);font-weight:700;text-transform:uppercase;border-radius:999px;background:transparent;border:1px solid var(--ln-linea)}
body.l-linea .galeria img,body.l-linea .galeria figure{border-radius:0!important}
body.l-linea .galeria.g-car img{height:clamp(280px,36vw,460px)}
body.l-linea .tr-b{border-radius:999px;background:var(--ln-tinta);color:var(--ln-papel);border:0}
body.l-linea .g-eq{columns:auto;display:flex;flex-wrap:wrap;gap:16px}
body.l-linea .g-eq figure{width:150px;height:150px;border-radius:50%!important;overflow:hidden;margin:0}
body.l-linea .g-eq img{width:100%;height:100%;object-fit:cover;border-radius:50%!important}
/* opiniones como renglones: nombre con contorno y texto a la derecha */
body.l-linea .quotes{display:block;border-top:1px solid var(--ln-linea)}
body.l-linea blockquote{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:24px;align-items:center;background:transparent;border:0;border-bottom:1px solid var(--ln-linea);border-radius:0;padding:18px 0}
body.l-linea blockquote cite{order:-1;font:normal 400 clamp(26px,3vw,44px)/1 'Space Mono',monospace;text-transform:uppercase;color:transparent;-webkit-text-stroke:1px #8A8A8A;margin:0}
body.l-linea blockquote p{font-family:var(--fc);font-size:15px;line-height:1.35}
body.l-linea .quotes .cap{margin:18px 0}
@media (max-width:760px){body.l-linea blockquote{grid-template-columns:1fr;gap:10px}}
body.l-linea .pasos li::before{border-radius:999px;background:var(--p);color:#FFFFFF;font-family:'Space Mono',monospace;font-weight:400}
body.l-linea .pasos .paso-t{font-family:var(--ft);font-weight:700;text-transform:uppercase;font-size:24px}
body.l-linea .paq{background:transparent;border:1px solid var(--ln-linea);border-radius:0}
/* contacto: pie negro con columnas rotuladas */
body.l-linea .contacto{background:var(--ln-tinta);color:#EDEDED;margin-top:110px;padding:30px 0 40px}
body.l-linea .contacto h2{color:#EDEDED;font-size:clamp(34px,4vw,56px)}
body.l-linea .contacto .datos{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0;border-top:1px solid #EDEDED}
body.l-linea .datos p{padding:8px 12px 16px;border-left:1px solid #EDEDED;font-size:14px}
body.l-linea .datos b{font:400 10px/1 'Space Mono',monospace;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px;color:#EDEDED}
body.l-linea .datos a{color:#EDEDED}
body.l-linea .contacto .btn{background:#EDEDED;color:var(--ln-tinta);border-radius:999px;font:400 13px/1 'Space Mono',monospace;text-transform:uppercase;min-height:44px}
body.l-linea footer{margin-top:0;background:var(--ln-tinta);color:#9A9A9A;border-top:1px solid #333;font:400 11px/1.5 'Space Mono',monospace}
body.l-linea .wa{background:var(--ln-tinta)}
`;
