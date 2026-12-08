// Opción BM "Vaquera" (8-dic-2026). Única referencia: victorytherapytx.com (fisioterapia oncológica en Parker County, Texas).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Estilo vaquero retro: fondo crema (#EEE1BA) con textura de papel, naranja quemado (#E05720), olivo oscuro
//    (#2F3A0A), mostaza olivo (#B39C2D) y óxido (#B85F12). Letra de rancho en mayúsculas para títulos, una de contorno
//    enorme, una manuscrita y Poppins para el texto; óvalos rosas dibujados alrededor de una palabra del titular.
// 2. Barra crema con raya abajo: logotipo, ligas chicas en mayúsculas y "Contact" en un recuadro naranja.
// 3. Portada: titular naranja centrado (la primera palabra con óvalo), texto, botón olivo; dos fotos redondeadas que
//    se salen por las orillas y un sello redondo encimado.
// 4. Cinta mostaza que corre ("Live a vibrant life beyond cancer").
// 5. Banda naranja: el nombre enorme en letra de contorno a la izquierda; a la derecha una frase manuscrita, un
//    titular en mayúsculas, párrafos y un botón de contorno.
// 6. Servicios: íconos en círculos olivo con el nombre en mayúsculas, una foto redondeada y un bloque de cuadros mostaza.
// 7. "Meet Dr Katherine": banda óxido con rayas verticales, foto en arco con un sello y el texto con el nombre en óvalo.
// 8. Cinta naranja "You have questions · We have answers" y preguntas en acordeón centradas.
// 9. Banda mostaza con "Resources & blog" en letra de contorno enorme y tarjetas de foto con píldoras de contorno.
// 10. Cierre crema con patrón de dibujitos, sello, titular con óvalo, frase manuscrita y botón olivo; cinta óxido
//     ("Keep going, cowgirl") y pie olivo con el sello grande, el texto, ligas y botón mostaza.
// Letra: RanchWater → Righteous; ElCaminoOutline → Righteous con contorno; la manuscrita → Yellowtail; Poppins igual.
//
// Técnica: CSS nativo (texturas, rayas y cuadros con degradados); las cintas corren con una animación CSS que se
// detiene con prefers-reduced-motion; un script corto cierra el menú del celular.
import { esc, parrafosHTML, fraseDe } from '../../kit/utiles.js';

export const PAR_BM = { titulos: 'Righteous', cuerpo: 'Poppins', ui: 'Poppins', estilo: 'amigable' };
export const URL_FUENTES_BM = 'https://fonts.googleapis.com/css2?family=Righteous&family=Yellowtail&family=Poppins:wght@400;500;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999-218-7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Encierra en óvalo la palabra que se pide (la primera con más de 3 letras si no se dice cuál); el resto, escapado. */
export function conOvalo(texto, palabra) {
  const t = String(texto || '');
  const ps = t.split(/(\s+)/);
  const k = palabra ? ps.findIndex((p) => p.replace(/[^\p{L}]/gu, '').toLowerCase() === String(palabra).toLowerCase()) : ps.findIndex((p) => p.replace(/[^\p{L}]/gu, '').length > 3);
  if (k < 0) return esc(t);
  return ps.map((p, i) => (i === k ? `<span class="vq-ovalo">${esc(p)}</span>` : esc(p))).join('');
}

// Íconos de línea para los círculos olivo (listón, sol, pesa, corazón, estrella, hoja).
const ICONOS = [
  '<path d="M24 10c-4 0-6 3-6 6 0 5 6 10 6 10s6-5 6-10c0-3-2-6-6-6zM20 24l-8 14M28 24l8 14"/>',
  '<circle cx="24" cy="24" r="7"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/>',
  '<path d="M18 10h12M18 38h12M24 10v28M14 16h20M14 32h20"/>',
  '<path d="M24 38S10 29 10 19a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 10-14 19-14 19z"/>',
  '<path d="M24 8l4.5 10 10.5 1-8 7 2.5 10.5L24 31l-9.5 5.5L17 26l-8-7 10.5-1z"/>',
  '<path d="M12 36C12 20 22 12 38 10c0 16-8 26-24 26zM12 36l14-14"/>',
];
const icono = (k) => `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">${ICONOS[k % ICONOS.length]}</svg>`;

/** Sello redondo: el nombre alrededor y una estrella al centro (como el sello del modelo). */
export function sello(nombre, id = 'vq-s') {
  const t = String(nombre || '').toUpperCase().slice(0, 34);
  return `<svg class="vq-sello" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="60" cy="60" r="38" fill="none" stroke="currentColor" stroke-width="1.5"/><defs><path id="${id}" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0"/></defs><text font-size="9.5" letter-spacing="2" fill="currentColor"><textPath href="#${id}">${esc(t)} ★ ${esc(t)} ★</textPath></text><path d="M60 40l5.5 12 13 1.2-10 8.5 3 12.8L60 67.8 48.5 74.5l3-12.8-10-8.5 13-1.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}

/** Portada: dos fotos que se salen por las orillas, el sello y el titular naranja con óvalo, texto y botón olivo. */
export function portadaVaquera({ titular, subtitulo, foto, foto2, img, enPortada, wa, cta, nombre }) {
  [foto, foto2].forEach((x) => x?.url && enPortada.add(x.url));
  const izq = foto?.url ? `<div class="vq-hf izq"><figure>${img(foto, { eager: true })}</figure>${sello(nombre, 'vq-s1')}</div>` : '';
  const der = foto2?.url ? `<div class="vq-hf der"><figure>${img(foto2, { eager: true })}</figure></div>` : '';
  return `<section class="vq-hero${foto?.url ? '' : ' sin-foto'}${foto2?.url ? '' : ' una'}" id="inicio">${izq}<div class="vq-hero-txt"><h1>${conOvalo(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}<a class="vq-boton olivo"${wa}>${esc(cta)}</a></div>${der}</section>`;
}

/** Cinta que corre con frases en mayúsculas (dos copias para que el corrido no tenga corte). */
export function cintaVaquera({ frases, tono }) {
  if (!frases.length) return '';
  const uno = Array(Math.max(1, Math.ceil(6 / frases.length))).fill(frases).flat().map((f) => `<span>${esc(f)}</span>`).join('');
  return `<div class="vq-cinta ${tono}" role="marquee" aria-label="${esc(frases.join('. '))}"><div class="vq-pista" aria-hidden="true">${uno}${uno}</div></div>`;
}

/** Banda de la marca: el nombre enorme en contorno; a la derecha la frase manuscrita, el titular y el texto. */
export function sobreVaquera({ nombre, manuscrita, titulo, texto, boton }) {
  if (!texto) return '';
  const primera = fraseDe(texto);
  const corta = primera && primera.length <= 150 && !/…$/.test(primera);
  const t = String(texto).trim();
  const resto = !corta ? texto : t.startsWith(primera) ? t.slice(primera.length).trim() : t.replace(/\s+/g, ' ').slice(primera.length).trim();
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean).slice(0, 4);
  const largo = Math.max(6, ...ps.map((p) => p.length));
  return `<section class="vq-sobre" id="sobre"><div class="vq-in"><p class="vq-enorme" aria-hidden="true" style="--l:${largo}">${ps.map((p) => `<span>${esc(p)}</span>`).join('')}</p><div class="vq-sobre-txt">${manuscrita ? `<p class="vq-manus">${esc(manuscrita)}</p>` : ''}<h2>${corta ? esc(primera) : esc(titulo)}</h2>${resto ? parrafosHTML(resto, 'vq-p') : ''}${boton ? `<a class="vq-boton contorno" href="#${boton.ancla}">${esc(boton.texto)}</a>` : ''}</div></div></section>`;
}

/** Servicios: círculos olivo con ícono y nombre en mayúsculas; a un lado, una foto redondeada con el bloque de cuadros. */
export function serviciosVaquera({ titulo, texto, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><span class="vq-circ">${icono(k)}</span><div><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}<p class="vq-mas">${precio ? `<b>${esc(precio)}</b>` : ''}<a${waFoto({ nombre: g.nombre })}>Preguntar</a></p></div></li>`;
  }).join('');
  const figs = fotos.map((x) => `<figure>${img(x)}</figure>`).join('');
  return `<section class="vq-sv${fotos.length ? '' : ' sin-foto'}" id="servicios"><div class="vq-in"><div class="vq-sv-izq"><h2>${esc(titulo)}</h2>${texto ? `<p class="vq-p">${esc(texto)}</p>` : ''}<ul class="vq-lista">${lis}</ul></div>${figs ? `<div class="vq-sv-fotos n${fotos.length}">${figs}</div>` : ''}</div></section>`;
}

/** Quien atiende: banda óxido con rayas, foto en arco con sello y el texto con el nombre en óvalo. */
export function quienVaquera({ ante, nombre, rol, texto, foto, img, boton, sello: s }) {
  if (!nombre || (!foto && !texto)) return '';
  return `<section class="vq-quien${foto ? '' : ' sin-foto'}" id="equipo"><div class="vq-in">${foto ? `<div class="vq-arco"><figure>${img(foto)}</figure>${s}</div>` : ''}<div class="vq-quien-txt"><h2>${esc(ante)} <span class="vq-ovalo">${esc(nombre)}</span></h2>${rol ? `<p class="vq-rol">${esc(rol)}</p>` : ''}${texto ? parrafosHTML(texto, 'vq-p') : ''}${boton ? `<a class="vq-boton contorno"${boton.wa}>${esc(boton.texto)}</a>` : ''}</div></div></section>`;
}

/** Proceso: círculos olivo con el número y el paso en mayúsculas, en columnas. */
export function procesoVaquera({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="vq-circ num">${k + 1}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="vq-proceso" id="proceso"><div class="vq-in"><h2>${esc(titulo)}</h2><ol class="vq-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Opiniones: tarjetas crema con raya naranja, la cita y el nombre en letra de rancho. */
export function resenasVaquera({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="vq-op"><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="vq-op vq-cap">${img(x)}</figure>`).join('');
  return `<section class="vq-res" id="resenas"><div class="vq-in"><h2>${esc(titulo)}</h2><div class="vq-ops n${Math.min(testimonios.length + capturas.length, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Galería: banda mostaza con el título enorme en contorno y tarjetas de foto redondeadas con píldora de contorno. */
export function trabajoVaquera({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`;
  return `<section class="vq-trabajo" id="trabajo"><div class="vq-in"><h2 class="vq-contorno">${esc(titulo)}</h2><div class="vq-galeria n${Math.min(fotos.length, 3)}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Cierre crema con patrón: sello, titular con óvalo en la última palabra, frase manuscrita y botón olivo. */
export function llamadoVaquera({ titulo, manuscrita, wa, cta, sello: s }) {
  const ult = String(titulo).trim().split(/\s+/).pop().replace(/[^\p{L}]/gu, '');
  return `<section class="vq-llamado"><div class="vq-in">${s}<h2>${conOvalo(titulo, ult)}</h2>${manuscrita ? `<p class="vq-manus">${esc(manuscrita)}</p>` : ''}<a class="vq-boton olivo"${wa}>${esc(cta)}</a></div></section>`;
}

const REDES = {
  Instagram: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="currentColor"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M13.5 21v-7.5H16l.5-3h-3V8.7c0-.9.3-1.5 1.6-1.5h1.6V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.1H8v3h2.5V21z" fill="currentColor"/></svg>',
};

/** Pie olivo (con id de contacto): sello grande, texto y datos; ligas; botón mostaza y redes. */
export function contactoVaquera({ titulo, texto, email, tel, wa, dir, horario, navs, cta, redes, sello: s }) {
  const datos = [email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', tel ? `<p>Teléfono: <a${wa}>${esc(telefono(tel))}</a></p>` : '', dir ? `<p>${esc(dir)}</p>` : '', horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''].join('');
  const rs = redes.map(([n, u]) => `<a class="vq-red" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(n)}">${REDES[n] || esc(n.slice(0, 2).toLowerCase())}</a>`).join('');
  return `<section class="vq-contacto" id="contacto"><div class="vq-in">${s}<div class="vq-ct-txt"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${datos}</div><nav class="vq-ct-nav">${navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav><div class="vq-ct-acc"><a class="vq-boton mostaza"${wa}>${esc(cta)}</a>${rs ? `<p class="vq-redes">${rs}</p>` : ''}</div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre en letra de rancho con el giro en manuscrita debajo. */
export function marcaVaquera({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="vq-marca con-logo">${logoHTML}</span>`;
  return `<span class="vq-marca"><b>${esc(nombre)}</b>${giro ? `<i>${esc(giro)}</i>` : ''}</span>`;
}

/** Barra crema con raya: logotipo, ligas chicas en mayúsculas y el recuadro naranja; menú en el celular. */
export function barraVaquera({ marca, navs, wa, cta }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra vq-barra"><div class="in"><a class="vq-logo" href="#inicio">${marca}</a><nav class="vq-nav">${links}<a class="vq-boton caja"${wa}>${esc(cta)}</a></nav><details class="vq-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="vq-panel">${links}<a href="#contacto">Contacto</a><a class="vq-boton olivo"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_VAQUERA = `<script>(()=>{const m=document.querySelector('.vq-menu');if(!m)return;m.querySelectorAll('.vq-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarVaquera(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraVaquera(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="vq-pie"><div class="vq-in"><p>${dentro}</p></div></footer>`);
}

// Textura de papel (ruido muy suave) y patrón de dibujitos del cierre.
const PAPEL = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .25 0 0 0 0 .1 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)'/%3E%3C/svg%3E")`;
const DIBUJOS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' fill='none' stroke='%23C9B88A' stroke-width='1.6' stroke-linejoin='round' stroke-linecap='round'%3E%3Cpath d='M30 14l3.5 8 8.5 1-6.5 5.5 2 8.5L30 32.5 22.5 37l2-8.5L18 23l8.5-1z'/%3E%3Cpath d='M118 30c-4 0-6 3-6 6 0 5 6 10 6 10s6-5 6-10c0-3-2-6-6-6zM114 44l-6 10M122 44l6 10'/%3E%3Ccircle cx='44' cy='112' r='7'/%3E%3Cpath d='M44 98v4M44 122v4M30 112h4M54 112h4'/%3E%3Cpath d='M126 128s-12-8-12-16a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 16-12 16z'/%3E%3C/svg%3E")`;

export const CSS_VAQUERA = `
html:has(body.l-vaquera){background:#EEE1BA}
body.l-vaquera{--vq-crema:#EEE1BA;--vq-naranja:var(--p);--vq-olivo:#2F3A0A;--vq-mostaza:#B09A2C;--vq-oxido:#A6560F;--vq-tinta:#3D2003;--vq-ovalo:color-mix(in srgb,var(--p) 40%,#FFFFFF);background:var(--vq-crema) ${PAPEL};color:var(--vq-tinta);font-family:'Poppins',system-ui,sans-serif;font-size:15px}
body.l-vaquera h1,body.l-vaquera h2,body.l-vaquera h3{font-family:'Righteous',system-ui,sans-serif;font-weight:400;letter-spacing:.01em;text-transform:uppercase;color:var(--vq-naranja)}
body.l-vaquera img,body.l-vaquera figure{border-radius:0}
.vq-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,4vw,56px)}
.vq-p{font:400 14px/1.6 'Poppins',sans-serif;margin:0 0 14px;max-width:40em}
.vq-manus{font:400 clamp(26px,2.3vw,34px)/1.1 'Yellowtail',cursive;margin:0 0 10px;text-transform:none}
.vq-ovalo{position:relative;display:inline-block;padding:0 .12em}
.vq-ovalo::before{content:"";position:absolute;left:-.18em;right:-.18em;top:-.14em;bottom:-.1em;border:2px solid var(--vq-ovalo);border-radius:50%;transform:rotate(-3deg);pointer-events:none}
.vq-contorno{color:transparent!important;-webkit-text-stroke:1.6px var(--vq-olivo)}
/* botones */
.vq-boton{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:10px 22px;font:600 11px/1.2 'Poppins',sans-serif;letter-spacing:.14em;text-transform:uppercase;text-decoration:none!important;border-radius:0;transition:background-color .2s,color .2s,transform .2s}
.vq-boton:hover{transform:translateY(-2px)}
.vq-boton.olivo{background:var(--vq-olivo);color:var(--vq-crema)!important}
.vq-boton.mostaza{background:var(--vq-mostaza);color:var(--vq-olivo)!important}
.vq-boton.caja{min-height:40px;border:2px solid var(--vq-naranja);color:var(--vq-naranja)!important;background:transparent}
.vq-boton.caja:hover{background:var(--vq-naranja);color:var(--vq-crema)!important}
.vq-boton.contorno{border:1.5px solid currentColor;border-radius:999px;color:inherit!important;background:transparent;min-height:40px}
/* barra */
body.l-vaquera .vq-barra{position:sticky;top:0;z-index:50;background:var(--vq-crema) ${PAPEL};border:0;border-bottom:1.5px solid var(--vq-tinta);box-shadow:none}
body.l-vaquera .vq-barra .in{display:flex;align-items:center;justify-content:space-between;gap:24px;height:clamp(76px,6.4vw,92px);max-width:1440px;padding:0 clamp(16px,4vw,60px)}
.vq-logo{position:relative;z-index:2;display:block;min-width:0;max-width:min(100%,360px);text-decoration:none}
.vq-marca{display:flex;flex-direction:column;align-items:center;min-width:0;max-width:100%;color:var(--vq-naranja)}
.vq-marca b{font:400 clamp(22px,2vw,30px)/1 'Righteous',sans-serif;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.vq-marca i{font:400 clamp(15px,1.2vw,18px)/1 'Yellowtail',cursive;font-style:normal;margin-top:-2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;color:var(--vq-oxido)}
.vq-marca .logo{height:56px;width:auto}
body.l-vaquera .vq-nav{display:flex;align-items:center;gap:clamp(16px,2vw,28px)}
.vq-nav a:not(.vq-boton){font:600 10.5px/1.2 'Poppins',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--vq-tinta);text-decoration:none;white-space:nowrap;padding:4px 0;border-bottom:1.5px solid transparent}
.vq-nav a:not(.vq-boton):hover{border-bottom-color:var(--vq-tinta)}
.vq-nav .vq-boton{white-space:nowrap;margin-left:clamp(8px,2vw,30px)}
body.l-vaquera .vq-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.vq-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:7px;width:46px;height:46px;padding:0 8px;cursor:pointer;position:relative;z-index:2}
.vq-menu summary::-webkit-details-marker{display:none}
.vq-menu summary span{display:block;height:2px;background:var(--vq-tinta);transition:transform .25s}
.vq-menu[open] summary span:nth-child(1){transform:translateY(4.5px) rotate(45deg)}
.vq-menu[open] summary span:nth-child(2){transform:translateY(-4.5px) rotate(-45deg)}
body.l-vaquera .vq-barra .vq-panel{position:fixed;left:0;right:0;top:0;height:100vh;height:100svh;overflow:auto;padding:100px 24px 40px;background:var(--vq-naranja);display:flex;flex-direction:column;align-items:flex-start;z-index:1}
.vq-panel a:not(.vq-boton){font:400 34px/1.15 'Righteous',sans-serif;text-transform:uppercase;color:var(--vq-crema);text-decoration:none;padding:8px 0}
.vq-panel .vq-boton{margin-top:26px}
.vq-menu[open] summary span{background:var(--vq-crema)}
.vq-barra:has(.vq-menu[open]) .vq-marca{color:var(--vq-crema)}
.vq-barra:has(.vq-menu[open]) .vq-marca i{color:var(--vq-crema)}
/* portada */
.vq-hero{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);align-items:center;gap:clamp(20px,3vw,50px);padding:clamp(40px,5vw,80px) 0 clamp(60px,6vw,90px);overflow:hidden}
.vq-hero.una{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}
.vq-hero.sin-foto{grid-template-columns:minmax(0,1fr);padding:clamp(70px,9vw,130px) 16px}
.vq-hf{position:relative}
body.l-vaquera .vq-hf figure{margin:0;overflow:hidden;border-radius:18px;aspect-ratio:4/5}
.vq-hf.izq figure{margin-left:-20%}
.vq-hf.der figure{margin-right:-20%}
.vq-hero.una .vq-hf.izq figure{margin-left:0;aspect-ratio:5/4;border-radius:0 18px 18px 0}
.vq-hf img{width:100%;height:100%;object-fit:cover}
.vq-hf .vq-sello{position:absolute;right:-12%;bottom:-14%;width:clamp(90px,9vw,130px);height:auto;color:var(--vq-oxido);background:var(--vq-crema);border-radius:50%;padding:4px}
.vq-hero-txt{text-align:center;padding:0 8px}
.vq-hero.una .vq-hero-txt{text-align:left;padding-right:clamp(16px,4vw,56px)}
body.l-vaquera .vq-hero h1{font-size:clamp(30px,2.6vw,40px);line-height:1.14;margin:0 auto 22px;max-width:15em;color:var(--vq-naranja)}
.vq-hero.una h1{margin-left:0}
.vq-hero-txt p{font:400 15px/1.5 'Poppins',sans-serif;max-width:26em;margin:0 auto 28px}
.vq-hero.una .vq-hero-txt p{margin-left:0}
/* cintas */
.vq-cinta{overflow:hidden;border-top:1.5px solid var(--vq-tinta);border-bottom:1.5px solid var(--vq-tinta)}
.vq-cinta.mostaza{background:var(--vq-mostaza);color:var(--vq-crema)}
.vq-cinta.naranja{background:var(--vq-naranja);color:var(--vq-crema)}
.vq-cinta.oxido{background:var(--vq-oxido);color:var(--vq-crema)}
.vq-pista{display:flex;width:max-content;animation:vq-corre 40s linear infinite}
.vq-pista span{font:400 clamp(15px,1.25vw,18px)/1 'Righteous',sans-serif;text-transform:uppercase;letter-spacing:.03em;padding:14px clamp(18px,2vw,30px);white-space:nowrap}
@keyframes vq-corre{to{transform:translateX(-50%)}}
/* banda de la marca */
.vq-sobre{background:var(--vq-naranja);color:var(--vq-crema);border-bottom:1.5px solid var(--vq-tinta);overflow:hidden}
.vq-sobre .vq-in{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:clamp(24px,4vw,60px);align-items:center;padding-top:clamp(50px,6vw,90px);padding-bottom:clamp(50px,6vw,90px);max-width:1440px}
.vq-enorme{margin:0 0 0 calc(-1*clamp(16px,4vw,56px));display:flex;flex-direction:column;gap:clamp(8px,1.4vw,22px)}
.vq-enorme span{font:400 min(108px,7.4vw,calc(68vw / var(--l)))/1 'Righteous',sans-serif;text-transform:uppercase;letter-spacing:.02em;color:transparent;-webkit-text-stroke:1.5px var(--vq-crema);white-space:nowrap}
.vq-sobre-txt .vq-manus{color:var(--vq-crema)}
body.l-vaquera .vq-sobre h2{font-size:clamp(20px,1.7vw,25px);line-height:1.15;color:var(--vq-crema);margin:0 0 22px;max-width:22em}
.vq-sobre .vq-p{font-size:13.5px}
.vq-sobre .vq-boton{margin-top:14px}
/* servicios */
.vq-sv{position:relative;padding:clamp(60px,6vw,90px) 0;overflow:hidden}
.vq-sv::after{content:"";position:absolute;right:0;top:0;bottom:0;width:clamp(60px,6vw,90px);background:repeating-linear-gradient(90deg,rgba(176,154,44,.95) 0 4px,transparent 4px 10px),repeating-linear-gradient(0deg,rgba(176,154,44,.75) 0 4px,rgba(176,154,44,.35) 4px 10px);border-left:1.5px solid var(--vq-tinta)}
.vq-sv .vq-in{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:clamp(30px,5vw,70px);align-items:start;padding-right:clamp(80px,9vw,140px)}
.vq-sv.sin-foto .vq-in{grid-template-columns:minmax(0,1fr)}
body.l-vaquera .vq-sv h2,body.l-vaquera .vq-proceso h2,body.l-vaquera .vq-res h2,body.l-vaquera #faq h2{font-size:clamp(30px,2.8vw,42px);line-height:1.1;margin:0 0 20px}
.vq-lista{list-style:none;margin:30px 0 0;padding:0;display:flex;flex-direction:column;gap:28px}
.vq-sv.sin-foto .vq-lista{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px 40px}
.vq-lista li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:center}
.vq-circ{display:grid;place-items:center;width:88px;height:88px;border-radius:50%;background:var(--vq-olivo);color:var(--vq-crema);box-shadow:inset 0 0 0 5px var(--vq-olivo),inset 0 0 0 6.5px var(--vq-crema);flex:0 0 auto}
.vq-circ svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
.vq-circ.num{font:400 36px/1 'Righteous',sans-serif}
body.l-vaquera .vq-lista h3{font-size:clamp(17px,1.4vw,20px);line-height:1.12;color:var(--vq-olivo);margin:0 0 4px}
.vq-lista p{font:400 13.5px/1.5 'Poppins',sans-serif;margin:0 0 4px}
.vq-mas{display:flex;gap:14px;flex-wrap:wrap;align-items:baseline}
.vq-mas b{font-weight:600}
.vq-mas a{font:600 11px/1.3 'Poppins',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--vq-naranja);text-decoration:underline;text-underline-offset:3px}
.vq-sv-fotos{display:grid;gap:20px}
body.l-vaquera .vq-sv-fotos figure{margin:0;border-radius:18px;overflow:hidden;border:1.5px solid var(--vq-tinta)}
.vq-sv-fotos img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}
/* quien atiende */
.vq-quien{background:var(--vq-oxido) repeating-linear-gradient(90deg,rgba(0,0,0,.09) 0 3px,transparent 3px 14px);color:var(--vq-crema);border-top:1.5px solid var(--vq-tinta);border-bottom:1.5px solid var(--vq-tinta);overflow:hidden}
.vq-quien .vq-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:center;padding-top:clamp(50px,6vw,80px);padding-bottom:clamp(50px,6vw,80px)}
.vq-quien.sin-foto .vq-in{grid-template-columns:minmax(0,1fr);max-width:760px}
.vq-arco{position:relative;justify-self:center;width:min(100%,420px)}
body.l-vaquera .vq-arco figure{margin:0;border-radius:999px 999px 0 0;overflow:hidden;aspect-ratio:4/5;border:1.5px solid var(--vq-tinta);background:var(--vq-crema)}
.vq-arco img{width:100%;height:100%;object-fit:cover;object-position:center 20%}
.vq-arco .vq-sello{position:absolute;right:-8%;top:44%;width:clamp(90px,9vw,120px);height:auto;color:var(--vq-crema)}
body.l-vaquera .vq-quien h2{font-size:clamp(28px,2.6vw,38px);line-height:1.2;color:var(--vq-crema);margin:0 0 10px}
.vq-quien .vq-ovalo::before{border-color:color-mix(in srgb,var(--vq-mostaza) 70%,#FFFFFF)}
.vq-rol{font:400 clamp(22px,1.8vw,26px)/1.2 'Yellowtail',cursive;margin:0 0 18px}
.vq-quien .vq-p{font-size:13.5px}
.vq-quien .vq-boton{margin-top:10px}
/* proceso */
.vq-proceso{padding:clamp(60px,6vw,90px) 0;text-align:center}
.vq-pasos{list-style:none;margin:36px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(24px,3vw,50px)}
.vq-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.vq-pasos li{display:flex;flex-direction:column;align-items:center}
body.l-vaquera .vq-pasos h3{font-size:19px;line-height:1.15;color:var(--vq-olivo);margin:18px 0 8px}
.vq-pasos p{font:400 13.5px/1.55 'Poppins',sans-serif;margin:0;max-width:22em}
/* opiniones */
.vq-res{padding:clamp(60px,6vw,90px) 0;border-top:1.5px solid var(--vq-tinta)}
body.l-vaquera .vq-res h2{text-align:center}
.vq-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:30px}
.vq-ops.n1{grid-template-columns:minmax(0,1fr);max-width:620px;margin-left:auto;margin-right:auto}
.vq-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:900px;margin-left:auto;margin-right:auto}
body.l-vaquera .vq-op{margin:0;padding:28px 26px;background:rgba(255,255,255,.28);border:1.5px solid var(--vq-tinta);border-top:8px solid var(--vq-naranja);border-radius:0;box-shadow:none}
.vq-op p{font:400 14.5px/1.6 'Poppins',sans-serif;margin:0 0 14px}
body.l-vaquera .vq-op cite{font:400 17px/1.2 'Righteous',sans-serif;font-style:normal;text-transform:uppercase;color:var(--vq-naranja)}
.vq-cap{padding:10px!important}
.vq-cap img{max-width:100%;height:auto}
/* preguntas */
body.l-vaquera #faq{padding:clamp(50px,5vw,80px) 0}
body.l-vaquera #faq .wrap{max-width:860px;padding:0 clamp(16px,4vw,56px)}
body.l-vaquera #faq h2{text-align:center}
body.l-vaquera #faq details{border:0;border-bottom:1.5px solid var(--vq-tinta);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-vaquera #faq details:first-of-type{border-top:1.5px solid var(--vq-tinta)}
body.l-vaquera #faq summary{font:600 13px/1.4 'Poppins',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--vq-tinta);cursor:pointer;list-style:none;display:grid;grid-template-columns:20px minmax(0,1fr) 20px;gap:10px;align-items:center;text-align:center;padding:18px 2px}
body.l-vaquera #faq summary::-webkit-details-marker{display:none}
body.l-vaquera #faq summary::before{content:"+";font:400 20px/1 'Poppins',sans-serif;transition:transform .25s}
body.l-vaquera #faq details[open] summary::before{content:"–"}
body.l-vaquera #faq details p{font:400 14px/1.6 'Poppins',sans-serif;text-align:center;margin:0 auto 22px;max-width:40em}
/* galería */
.vq-trabajo{background:var(--vq-mostaza);border-top:1.5px solid var(--vq-tinta);border-bottom:1.5px solid var(--vq-tinta);padding:clamp(50px,5vw,80px) 0;overflow:hidden}
body.l-vaquera .vq-trabajo h2{font-size:clamp(46px,6.6vw,96px);line-height:1.05;text-align:center;margin:0 0 clamp(30px,3vw,46px);overflow-wrap:anywhere}
.vq-galeria{display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(20px,3vw,40px);max-width:1100px;margin:0 auto}
.vq-galeria>figure{flex:0 1 calc((100% - 2*clamp(20px,3vw,40px))/3);min-width:0}
.vq-galeria.n1>figure{flex-basis:min(100%,640px)}
.vq-galeria.n2>figure{flex-basis:calc((100% - clamp(20px,3vw,40px))/2);max-width:400px}
body.l-vaquera .vq-galeria figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:16px}
.vq-galeria a{display:block;width:100%;border-radius:18px;overflow:hidden;border:1.5px solid var(--vq-tinta)}
.vq-galeria img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .5s}
.vq-galeria a:hover img{transform:scale(1.04)}
.vq-galeria figcaption{font:600 10px/1.2 'Poppins',sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--vq-crema);border:1.5px solid var(--vq-crema);border-radius:999px;padding:9px 16px;text-align:center}
/* llamado final */
.vq-llamado{background:var(--vq-crema) ${DIBUJOS};padding:clamp(60px,7vw,100px) 0;text-align:center}
.vq-llamado .vq-in{display:flex;flex-direction:column;align-items:center}
.vq-llamado .vq-sello{width:clamp(80px,7vw,100px);height:auto;color:var(--vq-oxido);background:var(--vq-crema);border-radius:50%;margin:0 0 22px}
body.l-vaquera .vq-llamado h2{font-size:clamp(28px,2.6vw,38px);line-height:1.25;margin:0 0 8px}
.vq-llamado .vq-manus{color:var(--vq-tinta);margin-bottom:24px}
/* pie olivo */
.vq-contacto{background:var(--vq-olivo);color:var(--vq-crema);padding:clamp(50px,5vw,80px) 0}
.vq-contacto .vq-in{display:grid;grid-template-columns:auto minmax(0,1.6fr) minmax(0,.7fr) auto;gap:clamp(24px,4vw,60px);align-items:center}
.vq-contacto .vq-sello{width:clamp(130px,13vw,190px);height:auto;color:var(--vq-crema)}
body.l-vaquera .vq-ct-txt h2{font-size:clamp(22px,1.9vw,28px);color:var(--vq-crema);margin:0 0 12px}
.vq-ct-txt p{font:400 13px/1.6 'Poppins',sans-serif;margin:0 0 10px;max-width:42em;overflow-wrap:anywhere}
.vq-ct-txt a{color:var(--vq-crema);text-decoration:underline;text-underline-offset:3px}
.vq-ct-nav{display:flex;flex-direction:column;align-items:center;gap:6px}
.vq-ct-nav a{font:500 12px/1.3 'Poppins',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--vq-crema);text-decoration:underline;text-underline-offset:3px}
.vq-ct-acc{display:flex;flex-direction:column;align-items:center;gap:14px}
.vq-redes{display:flex;gap:8px;margin:0}
.vq-red{display:grid;place-items:center;width:28px;height:28px;background:var(--vq-mostaza);color:var(--vq-olivo)!important;font:600 11px/1 'Poppins',sans-serif;text-decoration:none!important;text-transform:uppercase}
body.l-vaquera .vq-pie{margin:0;border:0;background:var(--vq-mostaza);color:var(--vq-olivo);padding:14px 0 90px;text-align:center}
.vq-pie p{margin:0;font:400 12px/1.5 'Poppins',sans-serif}
body.l-vaquera .vq-pie a:not(.pie-logo){background:none;border:0;padding:0;color:inherit;text-decoration:underline}
body.l-vaquera .vq-pie .pie-marcas{justify-content:center}
body.l-vaquera .wa{background:var(--vq-olivo)}
@media (prefers-reduced-motion:reduce){.vq-pista{animation:none;width:auto;flex-wrap:wrap;justify-content:center}.vq-pista span:nth-child(n+2){display:none}.vq-boton,.vq-galeria img,.vq-menu summary span{transition:none}.vq-boton:hover{transform:none}}
@media (max-width:1100px){
  body.l-vaquera .vq-nav{display:none}
  body.l-vaquera .vq-menu{display:block}
  .vq-contacto .vq-in{grid-template-columns:auto minmax(0,1fr)}
  .vq-ct-nav{align-items:flex-start}
  .vq-ct-acc{align-items:flex-start}
}
@media (max-width:760px){
  .vq-marca b{font-size:20px}
  .vq-hero,.vq-hero.una{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 14px;padding-top:30px}
  .vq-hero-txt{grid-column:1/-1;grid-row:1;padding:0 16px}
  .vq-hero.una .vq-hero-txt{text-align:center;padding:0 16px}
  .vq-hero.una h1,.vq-hero.una .vq-hero-txt p{margin-left:auto}
  body.l-vaquera .vq-hero h1{font-size:clamp(26px,7.4vw,32px)}
  .vq-hf.izq figure{margin-left:0;border-radius:0 18px 18px 0}
  .vq-hf.der figure{margin-right:0;border-radius:18px 0 0 18px}
  .vq-hero.una .vq-hf.izq{grid-column:1/-1}
  .vq-hero.una .vq-hf.izq figure{margin-right:16px}
  .vq-hf .vq-sello{right:-20px;bottom:-26px;width:84px}
  .vq-sobre .vq-in{grid-template-columns:minmax(0,1fr)}
  .vq-enorme{margin:0 calc(-1*clamp(16px,4vw,56px));overflow:hidden}
  .vq-enorme span{font-size:min(64px,calc(132vw / var(--l)))}
  .vq-sv::after{display:none}
  .vq-sv .vq-in{grid-template-columns:minmax(0,1fr);padding-right:clamp(16px,4vw,56px)}
  .vq-sv.sin-foto .vq-lista{grid-template-columns:minmax(0,1fr)}
  .vq-circ{width:74px;height:74px}
  .vq-quien .vq-in{grid-template-columns:minmax(0,1fr)}
  .vq-arco{width:min(80%,320px)}
  .vq-pasos,.vq-pasos.n4,.vq-ops,.vq-ops.n2{grid-template-columns:minmax(0,1fr)}
  .vq-galeria>figure,.vq-galeria.n2>figure{flex-basis:100%;max-width:none}
  .vq-contacto .vq-in{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center}
  .vq-ct-nav,.vq-ct-acc{align-items:center}
  .vq-ct-txt p{margin-left:auto;margin-right:auto}
}
`;
