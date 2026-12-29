// Opción AD "Mitades" (7-dic-2026). Única referencia: desclimbing.com (One Page Love, deporte).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Toda la página en mitades: de un lado texto sobre blanco, del otro una foto que llena su mitad; los lados se
//    alternan al bajar.
// 2. Portada: logo chico arriba a la izquierda y el lema en dos renglones grandes y delgados con el punto final en
//    naranja; la otra mitad, una foto a todo lo alto.
// 3. Bandas naranjas (#FF5B2A) a todo lo ancho con texto blanco centrado: una frase, el horario con flechas y los precios
//    (cifra grande con su etiqueta diminuta subrayada al lado).
// 4. Cada bloque de texto abre con una etiqueta diminuta en mayúsculas naranjas subrayada y sigue con párrafos de 18 px.
// 5. Banda gris clara con la dirección grande centrada; cierre partido: mitad naranja con los datos en blanco y mitad
//    blanca con el último aviso.
// Letra: Jost (sustituye a Galliano), delgada en los textos grandes.
//
// Técnica: CSS nativo (rejilla de dos columnas; en celular se apila con la foto arriba). Sin librerías ni movimiento.
import { esc } from '../../kit/utiles.js';

export const PAR_AD = { titulos: 'Jost', cuerpo: 'Jost', ui: 'Jost', estilo: 'moderno' };
export const URL_FUENTES_AD = 'https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;700&display=swap';

/** Pinta en naranja los puntos finales del lema (y le pone uno si no lo tiene). */
export function conPuntos(texto) {
  let t = esc(String(texto || '').trim());
  if (!/[.!?…]$/.test(t)) t += '.';
  return t.replace(/([.!?…])(?=\s|$)/g, '<span class="md-p">$1</span>');
}

/** Portada: mitad de texto (nombre y lema) y mitad de foto a todo lo alto. */
export function portadaMitades({ nombre, logo, titular, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="md-hero" id="inicio"><div class="md-hero-txt"><p class="md-marca">${logo || esc(nombre)}</p><h1>${conPuntos(titular)}</h1></div>${foto?.url ? `<figure class="md-hero-foto">${img(foto, { cls: 'rep-ok', eager: true })}</figure>` : ''}</section>`;
}

/** Banda naranja con una frase centrada. */
export const bandaFrase = (texto) => (texto ? `<section class="md-banda md-frase"><p>${esc(texto)}</p></section>` : '');

/** Banda naranja con el horario (renglones grandes) y los precios: cifra grande y su etiqueta diminuta subrayada. */
export function bandaPrecios({ horario, precios, antetitulo }) {
  if (!horario && precios.length < 2) return '';
  const hs = horario ? `<p class="md-horario">${String(horario).split(/\n|;/).map((x) => esc(x.trim())).filter(Boolean).join('<br>')}</p>` : '';
  const ps = precios.length >= 2 ? `${antetitulo ? `<p class="md-etq md-etq-b">${esc(antetitulo)}</p>` : ''}<ul class="md-precios">${precios.map((p) => `<li><b>${esc(p.precio)}</b><small>${esc(p.nombre)}</small></li>`).join('')}</ul>` : '';
  return `<section class="md-banda md-tarifas">${hs}${ps}</section>`;
}

/** Una mitad de texto (una sección del kit) junto a una mitad de foto; el lado de la foto se alterna. */
export function mitad({ html, foto, img, lado }) {
  if (!html) return '';
  if (!foto) return `<div class="md-par md-solo">${html}</div>`;
  return `<div class="md-par md-${lado}"><figure class="md-par-foto">${img(foto)}</figure><div class="md-par-txt">${html}</div></div>`;
}

/** Fotos que sobran: una tira de mitades de foto sin texto, de dos en dos. */
export function sobrantes({ fotos, img, titulo }) {
  if (!fotos.length) return '';
  return `<section class="md-sobran" id="trabajo"><h2 class="md-oculto">${esc(titulo)}</h2>${fotos.map((x) => `<figure>${img(x)}</figure>`).join('')}</section>`;
}

/** Banda gris clara con la dirección grande y centrada. */
export const bandaDireccion = (dir) => (dir ? `<section class="md-dir"><p>${esc(dir).replace(/, /, ',<br>')}</p></section>` : '');

export const CSS_MITADES = `
html:has(body.l-mitades){background:#FFFFFF}
body.l-mitades{--md-naranja:var(--p);--md-tinta:#1A1A1A;--md-gris:#F2F2F2;background:#FFFFFF;color:var(--md-tinta);font-family:var(--fc);font-weight:400;font-size:18px}
body.l-mitades h1,body.l-mitades h2,body.l-mitades h3{font-family:var(--ft);font-weight:300;color:var(--md-tinta);letter-spacing:0}
.md-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.md-p{color:var(--md-naranja)}
/* la barra del kit no se usa: el logo va dentro de la portada */
body.l-mitades .barra{display:none}
/* portada partida */
.md-hero{display:grid;grid-template-columns:1fr 1fr;min-height:100svh}
.md-hero-txt{display:flex;flex-direction:column;justify-content:space-between;padding:clamp(28px,3.5vw,52px) clamp(20px,4.4vw,64px) clamp(40px,8vh,110px)}
.md-marca{font:700 clamp(20px,1.6vw,24px)/1.3 var(--ft);text-transform:uppercase;letter-spacing:.04em;margin:0}
.md-marca img{height:clamp(30px,3vw,44px);width:auto}
.md-hero h1{font-size:clamp(44px,5vw,74px);line-height:1.22;margin:0;max-width:12ch}
.md-hero-foto{margin:0;position:relative;min-height:60svh}
.md-hero-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:0!important}
/* bandas naranjas */
.md-banda{background:var(--md-naranja);color:#FFFFFF;text-align:center;padding:clamp(50px,8vw,110px) 20px}
body.l-mitades .md-frase p{font:300 clamp(26px,2.4vw,36px)/1.35 var(--ft);max-width:26ch;margin:0 auto}
body.l-mitades .md-horario{font:300 clamp(26px,2.4vw,36px)/1.4 var(--ft);margin:0 0 30px}
.md-etq-b{color:#FFFFFF!important;border-color:#FFFFFF!important}
.md-precios{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:16px clamp(24px,3vw,48px)}
.md-precios li{display:flex;align-items:flex-start;gap:6px}
body.l-mitades .md-precios b{font:300 clamp(28px,2.6vw,40px)/1 var(--ft)}
.md-precios small{font:500 11px/1.2 var(--fc);border-bottom:1px solid #FFFFFF;padding-bottom:2px;max-width:12ch;text-align:left}
/* etiqueta diminuta naranja subrayada */
.md-etq,body.l-mitades .md-par h2,body.l-mitades .md-solo h2,body.l-mitades .contacto h2{display:inline-block;font:500 11px/1.4 var(--fc)!important;text-transform:uppercase;letter-spacing:.02em;color:var(--md-naranja)!important;border-bottom:1px solid var(--md-naranja);padding-bottom:2px;margin:0 0 30px!important}
/* mitades: texto y foto alternando */
.md-par{display:grid;grid-template-columns:1fr 1fr;min-height:min(100svh,820px)}
.md-par-foto{margin:0;position:relative;min-height:50svh}
.md-par-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:0!important}
.md-der .md-par-foto{order:2}
.md-par-txt{display:flex;align-items:center}
.md-par-txt>section,.md-solo>section{width:100%}
body.l-mitades .md-par .sec,body.l-mitades .md-solo .sec{padding:clamp(50px,8vh,100px) clamp(20px,4.4vw,64px);background:transparent}
body.l-mitades .md-par .wrap,body.l-mitades .md-solo .wrap{max-width:560px;padding:0;margin:0}
body.l-mitades .md-solo .wrap{max-width:900px;margin:0 auto}
:where(body.l-mitades) p,:where(body.l-mitades) li{font-size:18px;line-height:1.5}
body.l-mitades .sobre .s-in{display:block}
body.l-mitades .sobre .retrato{max-width:240px;margin:0 0 26px;border-radius:0}
body.l-mitades .sobre .historia{font-size:18px;max-width:none}
body.l-mitades .cifras li{background:transparent;border:0;border-bottom:1px solid var(--md-naranja);border-radius:0;color:var(--md-tinta);font:300 26px/1.2 var(--ft);padding:0 0 4px}
body.l-mitades .paq{background:transparent;border:0;border-top:1px solid #E6E6E6;border-radius:0;padding:16px 0;box-shadow:none}
body.l-mitades .paq-cab h3,body.l-mitades .paq-cab h4{font:400 22px/1.2 var(--ft)}
body.l-mitades .paq-cab em{color:var(--md-naranja);font-style:normal}
body.l-mitades .md-sin-precio .paq-cab em{display:none}
body.l-mitades .grupo-t{font-size:15px}
body.l-mitades .btn{border-radius:0!important;background:var(--md-naranja);color:#FFFFFF;font:500 15px/1 var(--fc);min-height:46px;padding:0 22px;box-shadow:none}
body.l-mitades .centro{text-align:left}
body.l-mitades img,body.l-mitades figure{border-radius:0!important}
body.l-mitades .g-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:24px;columns:auto}
body.l-mitades blockquote{background:transparent;border:0;border-left:2px solid var(--md-naranja);border-radius:0;padding:4px 0 4px 18px;box-shadow:none}
body.l-mitades blockquote p{font:300 24px/1.35 var(--ft)}
body.l-mitades blockquote cite{font-size:13px;font-style:normal}
body.l-mitades .pasos li::before{background:var(--md-naranja);color:#FFFFFF;border-radius:0}
body.l-mitades summary{font:400 20px/1.3 var(--ft)}
/* fotos sobrantes en mitades */
.md-sobran{display:grid;grid-template-columns:1fr 1fr}
.md-sobran figure{margin:0;aspect-ratio:1/1}
.md-sobran img{width:100%;height:100%;object-fit:cover;border-radius:0!important}
/* dirección en banda gris */
.md-dir{background:var(--md-gris);text-align:center;padding:clamp(50px,7vw,90px) 20px}
body.l-mitades .md-dir p{font:300 clamp(24px,2.4vw,36px)/1.35 var(--ft);margin:0}
/* cierre partido: mitad naranja con los datos, mitad blanca con el aviso */
body.l-mitades .contacto{padding:0;margin:0}
body.l-mitades .contacto .wrap{max-width:none;padding:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto auto 1fr}
body.l-mitades .contacto .datos{grid-column:1;grid-row:1 / span 3;background:var(--md-naranja);color:#FFFFFF;padding:clamp(50px,8vh,100px) clamp(20px,4.4vw,64px);display:grid;gap:12px;align-content:start;max-width:none;justify-items:start}
body.l-mitades .contacto .datos p{font-size:14px;line-height:1.6;color:#FFFFFF}
body.l-mitades .datos b{display:block;font-weight:500;font-size:11px;text-transform:uppercase;letter-spacing:.04em}
body.l-mitades .datos a{color:#FFFFFF;border:0!important;padding:0!important;background:none!important;min-height:0!important;border-radius:0!important}
body.l-mitades .contacto .rs .red{color:#FFFFFF}
body.l-mitades .contacto h2{grid-column:2;grid-row:1;justify-self:start;margin:clamp(50px,8vh,100px) clamp(20px,4.4vw,64px) 20px!important}
body.l-mitades .contacto .btn{grid-column:2;grid-row:2;justify-self:start;margin:0 clamp(20px,4.4vw,64px)}
body.l-mitades footer{margin:0;border:0;background:#FFFFFF;color:var(--md-tinta);font-size:12px;padding:30px clamp(20px,4.4vw,64px) 90px;text-align:left}
body.l-mitades .wa{background:var(--md-naranja)}
@media (max-width:820px){
  .md-hero,.md-par,body.l-mitades .contacto .wrap{grid-template-columns:1fr}
  .md-hero-foto{order:-1;min-height:56svh}
  .md-hero-txt{gap:40px;position:relative;z-index:1;background:#FFFFFF}
  body.l-mitades .md-hero .md-hero-txt{min-height:44svh!important;padding-top:34px!important}
  .md-par{min-height:0}.md-der .md-par-foto{order:0}
  .md-par-foto{min-height:62vw}
  body.l-mitades .contacto .datos,body.l-mitades .contacto h2,body.l-mitades .contacto .btn{grid-column:1;grid-row:auto}
  body.l-mitades .contacto .btn{margin-bottom:40px}
  body.l-mitades .contacto .datos{order:3}
}
`;
