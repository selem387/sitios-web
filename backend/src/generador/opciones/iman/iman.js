// Opción AE "Imán" (7-dic-2026). Única referencia: www.magnetlover.com (One Page Love, producto físico).
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Fondo casi negro morado (#120D14) con una cuadrícula tenue; letra crema (#F8E6D1). Todo vive en una columna
//    central enmarcada por líneas finas verticales, con renglones en cajas.
// 2. Franjas de cuatro colores (rosa, amarillo, verde, azul) como firma: un bloque chico arriba de la portada y
//    líneas que cruzan la página entre secciones.
// 3. Portada: barra en cajas (logo, menú con puntos, ícono de correo), una pastilla con el giro, el nombre enorme en
//    letra negra ancha y en mayúsculas, un lema en mayúsculas espaciadas y los productos como imanes inclinados con
//    sombra, regados alrededor.
// 4. Etiquetas en cajita con borde ("THE SITUATION"), párrafos centrados grandes, cinta que corre con palabras enormes
//    ("MUSIC // MEMORIES // MERCH") y el equipo en gafetes con la franja de colores.
// 5. Cierre con el título enorme centrado y los datos en cajas.
// Letra: Unbounded (sustituye a Doner) y Manrope para los textos.
//
// Técnica: CSS nativo (la cinta es una animación CSS que se detiene con "reducir movimiento"). Sin librerías.
import { esc } from '../../kit/utiles.js';

export const PAR_AE = { titulos: 'Unbounded', cuerpo: 'Manrope', ui: 'Manrope', estilo: 'moderno' };
export const URL_FUENTES_AE = 'https://fonts.googleapis.com/css2?family=Unbounded:wght@400;700;900&family=Manrope:wght@400;500;700&display=swap';
export const MAX_IMANES = 6;

// Lugar de cada imán alrededor del nombre: [izquierda %, arriba %, giro en grados, ancho en px].
const LUGARES = [[6, 30, -8, 150], [80, 14, 12, 140], [2, 58, 10, 130], [84, 54, -10, 160], [14, 80, 6, 150], [70, 82, -6, 130]];

const RAYAS = '<span></span><span></span><span></span><span></span>';
export const franja = (cls = '') => `<div class="im-franja ${cls}" aria-hidden="true">${RAYAS}</div>`;

/** Portada: pastilla con el giro, nombre enorme, lema y los productos como imanes inclinados alrededor. */
export function portadaIman({ nombre, giro, titular, fotos, img, enPortada }) {
  const imanes = fotos.slice(0, MAX_IMANES).map((x, k) => {
    enPortada.add(x.url);
    const [l, t, g, w] = LUGARES[k];
    return `<figure class="im-iman i${k}" style="left:${l}%;top:${t}%;--g:${g}deg;--w:${w}px">${img(x, { eager: k < 2 })}</figure>`;
  }).join('');
  return `<section class="im-hero" id="inicio">${franja('im-franja-chica')}${imanes}<div class="im-hero-txt">${giro ? `<p class="im-pastilla">${esc(giro)}</p>` : ''}<h1>${esc(nombre)}</h1><p class="im-lema">${esc(titular)}</p></div></section>${franja('im-franja-larga')}`;
}

/** Cinta que corre con palabras enormes separadas por "//". */
export function cintaIman(palabras) {
  const ps = palabras.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 6);
  if (ps.length < 2) return '';
  const uno = ps.map((p) => `<span>${esc(p)}</span><i>//</i>`).join('');
  return `<div class="im-cinta" aria-hidden="true"><div class="im-cinta-in">${uno}${uno}${uno}</div></div>`;
}

/** Vitrina: los productos como imanes inclinados en rejilla, con su nombre debajo. */
export function vitrinaIman({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const giros = [-4, 3, -2, 5, -5, 2];
  const items = fotos.map((x, k) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="im-vit" style="--g:${giros[k % giros.length]}deg">${n ? `<a${waFoto(x)}>` : ''}${img(x)}${n ? `<figcaption>${esc(n)}</figcaption></a>` : ''}</figure>`;
  }).join('');
  return `<section class="im-vitrina" id="trabajo"><p class="im-etq">${esc(titulo)}</p><h2 class="im-oculto">${esc(titulo)}</h2><div class="im-vit-rejilla">${items}</div></section>`;
}

/** Ajustes finales: ícono de WhatsApp en la caja derecha de la barra y franja larga antes del cierre. */
export function retocarIman(html, { wa }) {
  return html
    .replace(/(<header class="barra">[\s\S]*?<\/nav>)/, `$1<a class="im-sobre"${wa} aria-label="Escríbenos por WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3z M3 5l9 8 9-8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></a>`)
    .replace('<section class="sec contacto"', `${franja('im-franja-larga')}<section class="sec contacto"`);
}

export const CSS_IMAN = `
html:has(body.l-iman){background:#120D14}
body.l-iman{--im-fondo:#120D14;--im-crema:#F8E6D1;--im-linea:rgba(248,230,209,.14);--im-rosa:#E8336D;--im-amarillo:#F4C21B;--im-verde:#18B15B;--im-azul:#1BA0E2;
  background-color:var(--im-fondo);background-image:linear-gradient(var(--im-linea) 1px,transparent 1px),linear-gradient(90deg,var(--im-linea) 1px,transparent 1px);background-size:56px 56px;background-attachment:fixed;color:var(--im-crema);font-family:var(--fc);font-size:15px}
body.l-iman main{max-width:1000px;margin:0 auto;border-left:1px solid var(--im-linea);border-right:1px solid var(--im-linea);background:rgba(18,13,20,.86)}
body.l-iman h1,body.l-iman h2,body.l-iman h3{font-family:var(--ft);font-weight:900;color:var(--im-crema);letter-spacing:.01em;line-height:.92;text-transform:uppercase}
body.l-iman h2{font-size:clamp(34px,4.8vw,56px);text-align:center;margin-bottom:34px}
.im-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* franjas de colores */
.im-franja{display:flex;height:6px}
.im-franja span{flex:1}
.im-franja span:nth-child(1){background:var(--im-rosa)}.im-franja span:nth-child(2){background:var(--im-amarillo)}.im-franja span:nth-child(3){background:var(--im-verde)}.im-franja span:nth-child(4){background:var(--im-azul)}
.im-franja-chica{position:absolute;top:0;left:50%;transform:translateX(-50%);width:42px;height:34px;flex-direction:row}
.im-franja-chica span{height:100%}
.im-franja-larga{height:5px;max-width:1000px;margin:0 auto}
/* barra en cajas */
body.l-iman .barra{position:sticky;top:0;background:var(--im-fondo);border:0;backdrop-filter:none;z-index:40}
body.l-iman .barra .in{max-width:1000px;margin:0 auto;padding:0;height:58px;border:1px solid var(--im-linea);border-top:0;display:grid;grid-template-columns:auto 1fr 58px;align-items:stretch}
body.l-iman .barra .nombre,body.l-iman .barra .logo{grid-column:1;align-self:center;justify-self:center;font:900 13px/1 var(--ft);color:var(--im-rosa);text-transform:uppercase;padding:0 18px;max-width:none;white-space:nowrap}
body.l-iman .barra .logo{height:28px}
body.l-iman .barra nav{grid-column:2;justify-content:center;gap:0;border-left:1px solid var(--im-linea);border-right:1px solid var(--im-linea);font:500 10px/1 var(--fc);letter-spacing:.14em;text-transform:uppercase}
body.l-iman .barra nav a{color:var(--im-crema);padding:0 14px}
body.l-iman .barra nav a+a::before{content:"·";margin-right:14px;margin-left:-14px;color:var(--im-crema)}
.im-sobre{grid-column:3;display:grid;place-items:center;color:var(--im-crema)!important;border:0!important;background:none!important}
.im-sobre svg{width:22px;height:22px}
/* portada */
.im-hero{position:relative;min-height:min(92svh,820px);display:grid;place-items:center;padding:90px 20px 70px;overflow:hidden;border-bottom:1px solid var(--im-linea)}
.im-hero-txt{position:relative;z-index:2;text-align:center}
.im-pastilla{display:inline-block;border:1px solid var(--im-linea);border-radius:999px;padding:8px 16px;font:500 10px/1 var(--fc);letter-spacing:.12em;text-transform:uppercase;margin:0 0 18px;background:var(--im-fondo)}
.im-hero h1{font-size:clamp(54px,12vw,150px);line-height:.84;margin:0 auto;max-width:7ch;overflow-wrap:anywhere}
.im-lema{font:400 clamp(12px,1.2vw,15px)/1.5 var(--fc);letter-spacing:.22em;text-transform:uppercase;margin:24px auto 0;max-width:46ch}
.im-iman{position:absolute;z-index:1;width:var(--w);aspect-ratio:1/1;margin:0;transform:rotate(var(--g));border-radius:12px;overflow:hidden;box-shadow:0 18px 30px rgba(0,0,0,.55),0 2px 0 rgba(255,255,255,.08) inset;background:var(--im-crema)}
.im-iman img{width:100%;height:100%;object-fit:cover;border-radius:0!important}
/* cinta */
.im-cinta{overflow:hidden;border-bottom:1px solid var(--im-linea);border-top:1px solid var(--im-linea);padding:14px 0}
.im-cinta-in{display:flex;white-space:nowrap;width:max-content;animation:im-corre 30s linear infinite}
.im-cinta span{font:900 clamp(44px,6.4vw,86px)/1 var(--ft);text-transform:uppercase;color:var(--im-crema);letter-spacing:-.01em;transform:scaleY(1.15);display:inline-block}
.im-cinta i{font:400 clamp(44px,6.4vw,86px)/1 var(--ft);color:var(--im-verde);margin:0 .3em;font-style:normal}
@keyframes im-corre{to{transform:translateX(-33.333%)}}
@media (prefers-reduced-motion:reduce){.im-cinta-in{animation:none}}
/* etiquetas en caja y textos centrados */
.im-etq,body.l-iman .sec:not(.contacto) h2{display:block;width:max-content;max-width:90%;margin:0 auto 28px;border:1px solid var(--im-linea);padding:9px 14px;font:500 10px/1 var(--fc)!important;letter-spacing:.14em;text-transform:uppercase;color:var(--im-crema);text-align:center}
body.l-iman .sec{padding:clamp(60px,9vw,110px) 0;border-bottom:1px solid var(--im-linea)}
body.l-iman .wrap{max-width:820px}
body.l-iman .sobre .s-in{display:block;text-align:center}
body.l-iman .sobre .retrato{max-width:220px;margin:0 auto 30px;transform:rotate(-4deg);border-radius:12px;overflow:hidden;box-shadow:0 18px 30px rgba(0,0,0,.55)}
body.l-iman .sobre .historia{font:400 clamp(19px,1.9vw,24px)/1.4 var(--fc);max-width:none;color:var(--im-crema)}
body.l-iman .cifras{justify-content:center}
body.l-iman .cifras li{background:transparent;border:1px solid var(--im-linea);border-radius:0;color:var(--im-crema);font:700 16px/1.2 var(--ft)}
/* servicios en cajas */
body.l-iman .paqs{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:0;border:1px solid var(--im-linea)}
body.l-iman .paq{background:transparent;border:0;border-right:1px solid var(--im-linea);border-bottom:1px solid var(--im-linea);border-radius:0;padding:24px;box-shadow:none;color:var(--im-crema)}
body.l-iman .paq-cab h3,body.l-iman .paq-cab h4{font:700 18px/1.25 var(--ft);text-transform:none;letter-spacing:0}
body.l-iman .paq-cab em{color:var(--im-amarillo);font-style:normal;font-weight:700}
body.l-iman .paq-det span,body.l-iman .paq p{color:rgba(248,230,209,.75)}
body.l-iman .grupo-t{color:var(--im-crema)}
body.l-iman .btn{border-radius:999px!important;background:var(--im-crema);color:var(--im-fondo);font:700 11px/1 var(--fc);letter-spacing:.14em;text-transform:uppercase;min-height:44px;padding:0 22px;box-shadow:none}
/* vitrina de imanes */
.im-vitrina{padding:clamp(60px,9vw,110px) clamp(16px,4vw,50px);border-bottom:1px solid var(--im-linea)}
.im-vit-rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:clamp(24px,3vw,40px)}
.im-vit{margin:0;transform:rotate(var(--g))}
.im-vit img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:12px!important;box-shadow:0 18px 30px rgba(0,0,0,.55);background:var(--im-crema)}
.im-vit a{color:var(--im-crema);text-decoration:none;border:0!important;padding:0!important;background:none!important}
.im-vit figcaption{font:700 13px/1.3 var(--ft);text-transform:uppercase;margin-top:12px;text-align:center}
/* equipo en gafetes */
body.l-iman .g-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,240px));justify-content:center;gap:30px;columns:auto}
body.l-iman .g-eq figure{background:#1E1822;border:1px solid var(--im-linea);border-radius:14px!important;padding:44px 22px 22px;position:relative;overflow:hidden}
body.l-iman .g-eq figure::before{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);width:44px;height:30px;background:linear-gradient(90deg,var(--im-rosa) 0 25%,var(--im-amarillo) 25% 50%,var(--im-verde) 50% 75%,var(--im-azul) 75%)}
body.l-iman .g-eq img{border-radius:50%!important;aspect-ratio:1/1;object-fit:cover;border:4px solid var(--im-crema)}
/* opiniones, proceso, preguntas */
body.l-iman blockquote{background:transparent;border:1px solid var(--im-linea);border-radius:0;box-shadow:none}
body.l-iman blockquote p{font:700 clamp(18px,1.6vw,22px)/1.35 var(--ft);color:var(--im-crema)}
body.l-iman blockquote cite{color:var(--im-amarillo);font-style:normal}
body.l-iman .pasos li::before{background:var(--im-crema);color:var(--im-fondo);border-radius:0}
body.l-iman .pasos .paso-t{font-family:var(--ft);font-weight:700}
body.l-iman details{border-color:var(--im-linea)}
body.l-iman summary{font:700 17px/1.3 var(--ft);color:var(--im-crema)}
body.l-iman details p{color:rgba(248,230,209,.75)}
body.l-iman img,body.l-iman figure{border-radius:0}
/* cierre */
body.l-iman .contacto{text-align:center;border-bottom:0}
body.l-iman .contacto h2{font-size:clamp(40px,6vw,72px)}
body.l-iman .contacto .datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0;border:1px solid var(--im-linea);max-width:none;text-align:left}
body.l-iman .contacto .datos p{border-right:1px solid var(--im-linea);border-bottom:1px solid var(--im-linea);padding:18px;margin:0;color:var(--im-crema)}
body.l-iman .datos b{font:500 10px/1.4 var(--fc);letter-spacing:.14em;text-transform:uppercase;color:rgba(248,230,209,.7)}
body.l-iman .datos a{color:var(--im-crema);border:0!important;padding:0!important;background:none!important;min-height:0!important}
body.l-iman .contacto .rs .red{color:var(--im-crema);background:transparent!important;border:1px solid var(--im-linea)}
body.l-iman .contacto .btn{margin-top:30px}
body.l-iman footer{margin:0 auto;max-width:1000px;border:1px solid var(--im-linea);border-top:0;background:var(--im-fondo);color:rgba(248,230,209,.7);font:500 10px/1.5 var(--fc);letter-spacing:.14em;text-transform:uppercase;padding:22px 20px 90px}
body.l-iman .wa{background:var(--im-verde)}
@media (max-width:760px){
  body.l-iman .barra nav{display:none}
  body.l-iman .barra .in{grid-template-columns:1fr 58px}
  body.l-iman .barra .nombre,body.l-iman .barra .logo{justify-self:start}
  .im-hero{min-height:640px;padding-top:120px;align-content:start}
  .im-iman{width:calc(var(--w) * .58)}
  .im-iman.i0{left:2%!important;top:72%!important}.im-iman.i1{left:70%!important;top:9%!important}.im-iman.i2{left:4%!important;top:10%!important}.im-iman.i3{left:72%!important;top:74%!important}.im-iman.i4,.im-iman.i5{display:none}
  .im-hero h1{font-size:clamp(48px,15vw,90px)}
  .im-vit-rejilla{grid-template-columns:repeat(2,minmax(0,1fr))}
}
`;
