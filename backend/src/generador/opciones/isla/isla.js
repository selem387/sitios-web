// Opción V "Isla" (7-dic-2026). Única referencia: www.heardislandpebbles.com (Webby 2026, Raros/experimentales, voto del público).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px y 390 px):
// 1. Franja de aviso color ladrillo arriba; barra crema con el menú a la izquierda en letra mono chica, el nombre al
//    centro y los íconos a la derecha.
// 2. Portada partida dentro de una banda azul cielo: foto a la izquierda y panel crema con esquinas redondeadas a la
//    derecha, con un titular grande en letra geométrica redondeada y un botón píldora ladrillo en letra mono.
// 3. Texto centrado (título grande y un párrafo), y bloques partidos foto/panel que se alternan.
// 4. Productos: cada foto sobre una mancha blanca de forma orgánica, con etiquetas píldora encima; nombre y precio
//    centrados debajo.
// 5. Banda ladrillo con tres columnas (prensa en la referencia; aquí, opiniones de clientes).
// 6. Preguntas centradas con flecha a la derecha, equipo en tarjetas beige (foto arriba), banda azul con la red social
//    y pie verde olivo con el menú centrado.
// Letra: Outfit (sustituye a Ambit), Archivo para el texto y DM Mono para menú y botones.
//
// Técnica: CSS nativo, sin librerías. Las secciones son las del kit (siguen el mapa del giro) salvo "trabajo", que aquí
// es la vitrina de productos con manchas; nada se mueve salvo un leve giro de la mancha al pasar el mouse.
import { esc } from '../../kit/utiles.js';

export const PAR_V = { titulos: 'Outfit', cuerpo: 'Archivo', ui: 'DM Mono', estilo: 'moderno' };
export const URL_FUENTES_V = 'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500&family=Archivo:wght@400;500&family=DM+Mono:wght@400;500&display=swap';

// Manchas blancas detrás de cada producto (como en la referencia): cuatro formas que se alternan.
const MANCHAS = ['58% 42% 47% 53% / 46% 52% 48% 54%', '43% 57% 62% 38% / 55% 41% 59% 45%', '61% 39% 44% 56% / 42% 58% 42% 58%', '47% 53% 38% 62% / 60% 44% 56% 40%'];

/** Portada partida en banda: foto a la izquierda, panel crema con titular y botón píldora. */
export function portadaIsla({ titular, subtitulo, cta, wa, foto, img }) {
  return `<section class="hp-banda hp-hero" id="inicio"><div class="hp-partida">${foto ? `<div class="hp-foto">${img(foto, { cls: 'rep-ok', eager: true, sizes: ' sizes="(min-width:900px) 50vw, 100vw"' })}</div>` : ''}<div class="hp-panel"><h1>${esc(titular)}</h1>${subtitulo ? `<p class="hp-sub">${esc(subtitulo)}</p>` : ''}<a class="hp-pildora"${wa}>${esc(cta)}</a></div></div></section>`;
}

/** Vitrina de productos: foto sobre mancha blanca, etiqueta píldora, nombre y enlace a WhatsApp por producto. */
export function vitrinaIsla({ titulo, fotos, img, waFoto, etiqueta }) {
  if (!fotos.length) return '';
  // Solo los productos (fotos con nombre de producto) llevan nombre y "Pedir información"; las demás fotos del taller o
  // del local van en la misma vitrina sobre su mancha, sin texto.
  const esProducto = (x) => x.tipo === 'foto_producto' && (x.nombre || '').trim();
  const tarjeta = (x, k) => `<article class="hp-prod"><div class="hp-mancha" style="border-radius:${MANCHAS[k % MANCHAS.length]}">${etiqueta ? `<span class="hp-etq">${esc(etiqueta)}</span>` : ''}${img(x, { cls: 'hp-prod-img' })}</div>${esProducto(x) ? `<h3>${esc(x.nombre)}</h3><a class="hp-prod-wa"${waFoto(x)}>Pedir información →</a>` : ''}</article>`;
  const orden = [...fotos.filter(esProducto), ...fotos.filter((x) => !esProducto(x))];
  return `<section class="sec hp-vitrina" id="trabajo"><div class="wrap"><h2>${esc(titulo)}</h2><div class="hp-prods">${orden.map(tarjeta).join('')}</div></div></section>`;
}

/** Aviso de arriba (promoción del cliente o sus datos rápidos). */
export function avisoIsla({ promo, info }) {
  const txt = String(promo || '').trim() || (info || []).filter(Boolean).join(' · ');
  return txt ? `<div class="hp-aviso">${esc(txt)}</div>` : '';
}

/** Botón píldora a la derecha de la barra y el menú también en el pie. */
export function retocarIsla(html, { wa, cta, navs }) {
  let h = html.replace(/(<header class="barra"><div class="wrap in">[\s\S]*?<\/nav>)/, `$1<a class="hp-pildora hp-barra-btn"${wa}>${esc(cta)}</a>`);
  const menu = navs.length ? `<nav class="hp-pie-nav">${navs.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')}</nav>` : '';
  h = h.replace(/<footer>/, `<footer>${menu}`);
  return h;
}

export const CSS_ISLA = `
html:has(body.l-isla){background:#F9F4E5}
body.l-isla{--hp-crema:#F9F4E5;--hp-beige:#EFE8D6;--hp-tinta:#111111;--hp-gris:rgba(0,0,0,.72);--hp-boton:var(--p);--hp-banda:color-mix(in srgb,#ACCCEC 82%,var(--p));--hp-olivo:color-mix(in srgb,#666B3A 80%,var(--p));background:var(--hp-crema);color:var(--hp-gris);font-size:17px;line-height:1.6}
body.l-isla h1,body.l-isla h2,body.l-isla h3{font-family:var(--ft);font-weight:400;color:var(--hp-tinta);letter-spacing:.01em;line-height:1.1}
body.l-isla h1{font-size:clamp(40px,5.2vw,72px)}
body.l-isla h2{font-size:clamp(32px,4.2vw,60px);text-align:center;margin-bottom:26px}
body.l-isla .wrap{max-width:1360px;padding:0 clamp(16px,2.6vw,40px)}
.hp-aviso{background:var(--hp-boton);color:#F2EFDD;text-align:center;font:400 13px/1.4 'DM Mono',monospace;padding:9px 16px;letter-spacing:.02em}
.hp-pildora,body.l-isla .btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 30px;border-radius:42px;background:var(--hp-boton);color:#F9F4E5;font:400 15px/1 'DM Mono',monospace;letter-spacing:.06em;text-decoration:none;border:0;margin-top:0}
.hp-pildora:hover,body.l-isla .btn:hover{filter:brightness(1.08)}
/* barra: menú a la izquierda, nombre al centro, botón a la derecha */
body.l-isla .barra{background:var(--hp-crema);border-bottom:0;backdrop-filter:none}
body.l-isla .barra .in{display:grid;grid-template-columns:1fr auto 1fr;height:96px;max-width:1360px}
body.l-isla .barra nav{order:-1;gap:18px;font:400 13px/1 'DM Mono',monospace;letter-spacing:.04em;flex-wrap:wrap}
body.l-isla .barra nav a:first-child{text-decoration:underline;text-underline-offset:5px}
body.l-isla .barra .nombre{font-family:var(--ft);font-size:26px;color:var(--hp-tinta);text-align:center}
body.l-isla .barra .logo{margin:0 auto}
.hp-barra-btn{justify-self:end;min-height:42px;padding:0 20px;font-size:13px}
@media (max-width:760px){body.l-isla .barra .in{grid-template-columns:1fr auto;height:72px}body.l-isla .barra .nombre{font-size:21px;text-align:left}.hp-barra-btn{padding:0 14px;font-size:12px}}
/* bandas y bloques partidos */
.hp-banda{background:var(--hp-banda);padding:20px clamp(16px,2.6vw,40px)}
.hp-partida{max-width:1360px;margin:0 auto;display:grid;border-radius:12px;overflow:hidden;background:var(--hp-crema)}
.hp-foto img{width:100%;height:100%;object-fit:cover;aspect-ratio:4/3}
.hp-panel{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:22px;padding:clamp(32px,5vw,72px)}
.hp-panel h1{max-width:11ch}
.hp-sub{max-width:44ch;font-size:17px}
@media (min-width:900px){.hp-partida{grid-template-columns:1fr 1fr;min-height:min(78vh,760px)}.hp-foto img{aspect-ratio:auto}}
/* sobre: bloque partido azul con texto a la izquierda y foto a la derecha */
body.l-isla .sobre{background:var(--hp-crema);margin-top:0;padding:72px clamp(16px,2.6vw,40px) 24px}
body.l-isla .sobre .s-in{max-width:1360px;padding:0;border-radius:12px;overflow:hidden;background:var(--hp-banda);gap:0;align-items:stretch}
body.l-isla .sobre .s-in>div{padding:clamp(32px,5vw,80px);display:flex;flex-direction:column;justify-content:center}
body.l-isla .sobre .s-in h2{text-align:left;font-size:clamp(32px,3.6vw,52px)}
body.l-isla .sobre .retrato{order:2;max-width:none;border-radius:0}
body.l-isla .sobre .retrato img{width:100%;height:100%;object-fit:cover;aspect-ratio:1/1}
body.l-isla .historia{font-size:16px;color:var(--hp-tinta);max-width:52ch}
body.l-isla .firma{font:500 13px/1.4 'DM Mono',monospace;letter-spacing:.06em;text-transform:uppercase}
body.l-isla .cifras li{font-family:var(--ft);font-size:19px;border-radius:42px;border:0;background:var(--hp-crema);color:var(--hp-tinta)}
body.l-isla .sobre .s-in.sin-foto{background:transparent;text-align:center}body.l-isla .sobre .s-in.sin-foto h2{text-align:center}body.l-isla .sobre .sin-foto .historia{margin:0 auto}
@media (min-width:900px){body.l-isla .sobre .s-in{grid-template-columns:1fr 1fr}}
/* vitrina de productos con manchas */
.hp-vitrina{padding-top:88px}
.hp-prods{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:clamp(20px,3vw,40px) clamp(16px,2vw,28px)}
.hp-prod{text-align:center}
.hp-mancha{position:relative;background:#FFFFFF;aspect-ratio:1/1;display:grid;place-items:center;padding:13%;transition:transform .5s ease}
.hp-prod:hover .hp-mancha{transform:rotate(-3deg)}
.hp-prod-img{width:100%;height:100%;object-fit:cover;border-radius:44% 56% 50% 50% / 50% 46% 54% 50%}
.hp-etq{position:absolute;top:6%;right:4%;z-index:1;background:var(--hp-banda);color:var(--hp-tinta);font:400 12px/1 'DM Mono',monospace;padding:7px 12px;border-radius:42px}
.hp-prod h3{font-size:24px;margin-top:18px}
.hp-prod-wa{display:inline-block;margin-top:6px;font:400 13px/1.4 'DM Mono',monospace;color:var(--hp-tinta);text-underline-offset:4px}
@media (max-width:620px){.hp-prods{grid-template-columns:1fr 1fr;gap:22px 12px}.hp-prod h3{font-size:18px;margin-top:10px}.hp-prod-wa{font-size:12px}.hp-etq{font-size:10px;padding:5px 8px}}
/* servicios / lista de precios: tarjetas beige */
body.l-isla #servicios .paqs{gap:16px}
body.l-isla .paq{background:var(--hp-beige);border:0;border-radius:12px;padding:26px;text-align:center}
body.l-isla .paq-cab{flex-direction:column;align-items:center;gap:6px}
body.l-isla .paq-cab h3,body.l-isla .paq-cab h4{font-size:24px}
body.l-isla .paq-cab em{font:500 14px/1 'DM Mono',monospace;color:var(--hp-tinta)}
body.l-isla .paq-det span{font-size:15px}
body.l-isla .grupo-t{justify-content:center;font-size:30px}body.l-isla .grupo-t::after{display:none}
body.l-isla .centro .btn{margin-top:28px}
/* opiniones: banda ladrillo en tres columnas */
body.l-isla .resenas{background:var(--hp-boton);color:#F2EFDD;padding:56px 0 64px;margin-top:88px}
body.l-isla .resenas h2{color:#F9F4E5;font-size:clamp(30px,3.4vw,46px)}
body.l-isla .resenas blockquote{background:transparent;border:0;text-align:center;padding:12px 18px}
body.l-isla .resenas blockquote p{font-family:var(--ft);font-size:21px;color:#F9F4E5;line-height:1.35}
body.l-isla .resenas blockquote cite{color:#F2EFDD;font:400 13px/1.4 'DM Mono',monospace;letter-spacing:.06em}
body.l-isla .resenas .cap img{border:0}
/* proceso */
body.l-isla .pasos li::before{background:var(--hp-banda);color:var(--hp-tinta);font-family:'DM Mono',monospace;font-weight:500}
body.l-isla .pasos .paso-t{font-family:var(--ft);font-weight:400;font-size:22px;color:var(--hp-tinta)}
/* equipo: tarjetas beige con foto arriba */
body.l-isla .g-eq{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;columns:auto}body.l-isla .g-eq figure{width:min(100%,300px)}
body.l-isla .g-eq figure{background:var(--hp-beige);border-radius:12px!important;overflow:hidden;margin:0}
body.l-isla .g-eq img{aspect-ratio:4/5;object-fit:cover;border-radius:0!important}
/* trabajo y galerías */
body.l-isla .galeria img{border-radius:12px}
/* preguntas: centradas con flecha */
body.l-isla #faq .faq-l{max-width:960px;margin:0 auto}
body.l-isla details{border-bottom:1px solid rgba(0,0,0,.14);padding:16px 0}
body.l-isla summary{font-family:var(--fc);font-size:17px;color:var(--hp-tinta);display:flex;justify-content:space-between;gap:16px}
body.l-isla summary::after{content:"";width:10px;height:10px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);margin-top:5px;flex:0 0 auto;transition:transform .2s}
body.l-isla details[open] summary::after{transform:rotate(225deg);margin-top:10px}
/* contacto: banda azul centrada */
body.l-isla .contacto{background:var(--hp-banda);margin-top:88px;padding:72px 0;text-align:center}
body.l-isla .contacto h2{margin-bottom:18px}
body.l-isla .contacto .datos{max-width:980px;margin:0 auto;justify-items:center}
body.l-isla .datos b{font:400 12px/1.4 'DM Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--hp-tinta);margin-bottom:6px}
body.l-isla .datos p{align-items:center;color:var(--hp-tinta)}
body.l-isla .contacto .btn{margin-top:28px}
/* pie verde olivo con el menú centrado */
body.l-isla footer{margin-top:0;background:var(--hp-olivo);color:#F2EFDD;border-top:0;padding:40px 20px 96px;font:400 13px/1.6 'DM Mono',monospace}
.hp-pie-nav{display:flex;justify-content:center;flex-wrap:wrap;gap:8px 20px;margin-bottom:26px;font:400 14px/1.4 var(--fc)}
.hp-pie-nav a{color:#F9F4E5;text-decoration:none;border:0!important;padding:0!important;background:none!important;min-height:0!important}.hp-pie-nav a:first-child{text-decoration:underline;text-underline-offset:4px}
/* la promoción ya va en el aviso de arriba */
body.l-isla .promo{display:none}
body.l-isla .sec{padding-top:88px}
`;
