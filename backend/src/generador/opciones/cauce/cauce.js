// Opción AQ "Cauce" (8-dic-2026). Única referencia: www.metoliusriversolutions.com (plomería y calefacción, Oregon).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Verde casi negro (#293229) con letra crema (#F3F1ED); gris claro (#D6D6D2) en secciones claras; un azul cobalto
//    (#0A4CC2) en la banda de credenciales, los botones y las líneas finas; mostaza (#E2B13C) en logo, subrayados y
//    recuadros; oliva (#6B7425) en el cierre y el nombre gigante del pie.
// 2. Barra flotante redondeada y oscura: rombo y nombre a la izquierda, menú en mayúsculas con "+", teléfono y botón
//    pastilla claro.
// 3. Portada: la foto recortada con la forma del logo (cápsulas diagonales y una columna redonda) sobre el verde;
//    etiqueta subrayada en mostaza, titular enorme en dos renglones (el segundo recorrido a la derecha), texto, botón
//    pastilla con borde y un testimonio en recuadro mostaza abajo a la derecha.
// 4. Tarjetas grandes con borde azul fino y esquinas muy redondas, unidas por líneas que corren entre ellas; íconos de
//    línea en naranja, título, texto y un círculo con flecha.
// 5. Banda azul con las credenciales; sección oscura con foto redondeada y tarjetas con íconos mostaza; sección clara
//    con la historia y una foto con la forma del logo; carrusel de fotos redondeadas con flechas en círculo.
// 6. Preguntas en acordeón sobre verde con un recuadro mostaza; cierre oliva enmarcado por líneas; pie con el nombre
//    gigante en oliva.
// Letra: Plus Jakarta Sans (la del modelo) para titulares, muy apretada, y DM Sans para textos.
//
// Técnica: CSS nativo (mask-image con la forma en SVG) y un script corto para el menú del celular. Sin librerías.
// El carrusel usa las flechas comunes de la plantilla (#trabajo .g-car).
import { esc } from '../../kit/utiles.js';

export const PAR_AQ = { titulos: 'Plus Jakarta Sans', cuerpo: 'DM Sans', ui: 'DM Sans', estilo: 'moderno' };
export const URL_FUENTES_AQ = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&family=DM+Sans:wght@300;400;500&display=swap';
export const MAX_SERVICIOS = 8;

// Forma de la portada (como el logo del modelo): cápsula diagonal, columna redonda y franja de arriba.
const svg = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const FORMA_PC = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 900"><rect x="-130" y="300" width="1260" height="440" rx="220" transform="rotate(-45 500 520)"/><rect x="1020" y="60" width="265" height="1000" rx="132"/><rect x="520" y="-220" width="765" height="330" rx="120"/></svg>');
const FORMA_CEL = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844"><rect x="-120" y="330" width="760" height="230" rx="115" transform="rotate(-45 195 445)"/><rect x="250" y="-60" width="170" height="520" rx="85"/><rect x="60" y="-200" width="360" height="300" rx="80"/></svg>');
const FORMA_SOBRE = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 560"><rect x="0" y="0" width="600" height="560" rx="120"/></svg>');

const ICONOS = [
  '<path d="M14 8h16v10H14zM30 11h8a6 6 0 0 1 6 6v25M44 42v6M20 18v8a6 6 0 0 0 6 6h4M22 8V4h4v4M38 42h12"/>',
  '<path d="M8 30 32 10l24 20M14 25v29h36V25"/><path d="M26 54V38h12v16M20 32h6v6h-6zM44 18V8h6v15"/>',
  '<path d="M32 8s-16 18-16 30a16 16 0 0 0 32 0C48 26 32 8 32 8z"/><path d="M25 40a7 7 0 0 0 7 7"/>',
  '<path d="M32 56c-10 0-16-7-16-15 0-10 8-14 10-24 6 4 8 10 8 14 3-2 4-5 4-8 5 5 10 10 10 18 0 8-6 15-16 15z"/>',
  '<circle cx="32" cy="32" r="8"/><path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M15 49l6-6M43 21l6-6"/>',
  '<path d="M14 50 40 24M36 14a10 10 0 0 0 14 14l-6-6 2-6 6-2M14 50l-4 4M18 14l10 10M14 18l4-4"/>',
  '<rect x="10" y="14" width="44" height="36" rx="4"/><path d="M10 24h44M18 32h12M18 40h20"/>',
  '<path d="M16 54V20M28 54V20M40 54V20M52 54V20M10 20h48M10 54h48M16 10h36"/>',
];
export const icono = (k, cls = 'cc-ico') => `<span class="${cls}" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ICONOS[k % ICONOS.length]}</svg></span>`;
const FLECHA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export const ROMBO = '<svg class="cc-rombo" viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d="M20 2 38 20 20 38 2 20zm0 9-9 9 9 9 9-9z"/></svg>';
const boton = (texto, href, cls = '') => `<a class="cc-boton ${cls}"${href}>${esc(texto)}<i>${FLECHA}</i></a>`;

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Parte el titular en dos renglones parejos (el segundo va recorrido a la derecha, como en el modelo). */
export function dosRenglones(texto) {
  const ps = String(texto || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  const total = ps.join(' ').length;
  const a = [];
  let k = 0;
  while (k < ps.length - 1 && (a.join(' ').length + ps[k].length) < total * 0.55) a.push(ps[k++]);
  if (!a.length) a.push(ps[k++]);
  return [a.join(' '), ps.slice(k).join(' ')];
}

/** Portada: foto con la forma del logo, titular en dos renglones, texto, botón y testimonio en recuadro. */
export function portadaCauce({ etiqueta, titular, subtitulo, cta, wa, foto, img, enPortada, testimonio }) {
  if (foto?.url) enPortada.add(foto.url);
  const [a, b] = dosRenglones(titular);
  const n = String(titular || '').length;
  const tam = Math.max(3.6, Math.min(7.2, 150 / Math.max(10, n))).toFixed(2);
  const tes = testimonio ? `<figure class="cc-tes"><blockquote><span aria-hidden="true">&#8220;</span>${esc(testimonio.texto)}</blockquote>${testimonio.nombre ? `<figcaption><i></i>${esc(testimonio.nombre)}</figcaption>` : ''}</figure>` : '';
  return `<section class="cc-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="cc-hero-foto">${img(foto, { eager: true })}</figure><span class="cc-hero-raya" aria-hidden="true"></span>` : ''}<div class="cc-hero-in">${etiqueta ? `<p class="cc-etq">${esc(etiqueta)}</p>` : ''}<h1 style="--t:${tam}vw"><span>${esc(a)}</span>${b ? `<span class="b">${esc(b)}</span>` : ''}</h1><div class="cc-hero-pie"><div>${subtitulo ? `<p class="cc-hero-sub">${esc(subtitulo)}</p>` : ''}${boton(cta, wa, 'claro')}</div>${tes}</div></div></section>`;
}

/** Servicios: tarjetas grandes con borde fino, ícono de línea, título, texto y círculo con flecha. */
export function serviciosCauce({ titulo, intro, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const tjs = grupos.slice(0, MAX_SERVICIOS).map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre, una.detalle].filter(Boolean).join('. ') : '';
    const ops = !una ? `<ul>${g.opciones.map((o) => `<li><span>${esc(o.nombre || '')}</span>${precios && o.precio ? `<em>${esc(o.precio)}</em>` : ''}</li>`).join('')}</ul>` : '';
    const precio = una && precios && una.precio ? `<em class="cc-precio">${esc(una.precio)}</em>` : '';
    return `<article class="cc-tj">${icono(k)}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio}${ops}<a class="cc-circulo"${waFoto({ nombre: g.nombre })} aria-label="Pedir ${esc(g.nombre)} por WhatsApp">${FLECHA}</a></article>`;
  }).join('');
  return `<section class="cc-sv" id="servicios"><div class="cc-in"><h2>${esc(titulo)}</h2>${intro ? `<p class="cc-intro">${esc(intro)}</p>` : ''}<div class="cc-tjs${grupos.length === 1 ? ' una' : ''}">${tjs}</div></div></section>`;
}

/** Banda azul con las credenciales (cifras del cliente) con un ícono pequeño cada una. */
export function credencialesCauce({ titulo, texto, cifras }) {
  if (cifras.length < 2) return '';
  return `<section class="cc-cred"><div class="cc-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="cc-intro">${esc(texto)}</p>` : ''}<ul>${cifras.map((x, k) => `<li>${icono(k + 4, 'cc-ico-chico')}<span>${esc(x)}</span></li>`).join('')}</ul></div></section>`;
}

/** Proceso sobre verde: foto redondeada a la izquierda y los pasos en tarjetas con ícono mostaza. */
export function procesoCauce({ titulo, etiqueta, pasos, foto, img, wa, cta }) {
  if (pasos.length < 3) return '';
  const tjs = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    return `<article class="cc-paso">${icono(k + 1, 'cc-ico-paso')}<div><h3>${esc(a.trim())}</h3>${r.join(' ').trim() ? `<p>${esc(r.join(' ').trim())}</p>` : ''}</div></article>`;
  }).join('');
  return `<section class="cc-proceso${foto ? '' : ' sin-foto'}" id="proceso"><div class="cc-pr-cab"><p class="cc-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div>${foto ? `<figure class="cc-pr-foto">${img(foto)}</figure>` : ''}<div class="cc-pasos">${tjs}${boton(cta, wa, 'claro')}</div></section>`;
}

/** Trabajos: título centrado, botón azul y carrusel de fotos redondeadas con flechas en círculo abajo. */
export function trabajoCauce({ titulo, texto, fotos, img, waFoto, wa, cta }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const n = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure>${img(x)}${n ? `<figcaption><a${waFoto(x)}>${esc(n)}</a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="cc-trabajo" id="trabajo"><div class="cc-in cc-centro"><h2>${esc(titulo)}</h2>${texto ? `<p class="cc-intro">${esc(texto)}</p>` : ''}${boton(cta, wa, 'azul')}</div><div class="galeria g-car" tabindex="0" aria-label="${esc(titulo)}">${figs}</div><div class="tr-nav"><button type="button" class="tr-b tr-ant" aria-label="Fotos anteriores">&#8592;</button><button type="button" class="tr-b tr-sig" aria-label="Más fotos">&#8594;</button></div></section>`;
}

/** Recuadro mostaza al final de las preguntas. */
export const masInfo = ({ wa, cta }) => `<div class="cc-mas"><p class="cc-mas-t">¿Necesitas más información?</p><p>Con gusto resolvemos cualquier otra duda.</p>${boton(cta, wa, 'oscuro')}</div>`;

/** Cierre oliva enmarcado por líneas con los datos de contacto. */
export function contactoCauce({ titulo, texto, wa, cta, tel, dir, horario, email, redes }) {
  const datos = [tel ? ['Teléfono', `<a${wa}>${esc(telefono(tel))}</a>`] : null, email ? ['Correo', `<a href="mailto:${esc(email)}">${esc(email)}</a>`] : null, dir ? ['Dirección', esc(dir)] : null, horario ? ['Horario', esc(horario)] : null, redes.length ? ['Redes', redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')] : null].filter(Boolean);
  return `<section class="cc-contacto" id="contacto"><div class="cc-marco"><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><h2>${esc(titulo)}</h2>${texto ? `<p class="cc-intro">${esc(texto)}</p>` : ''}${boton(cta, wa, 'claro')}${datos.length ? `<dl class="cc-datos">${datos.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}</div></section>`;
}

/** Marca: el logo del cliente o el rombo mostaza con el nombre en dos renglones. */
export function marcaCauce({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML)) return `<span class="cc-marca con-logo">${logoHTML}</span>`;
  const [a, b] = dosRenglones(nombre);
  return `<span class="cc-marca">${ROMBO}<b>${esc(a)}${b ? `<br>${esc(b)}` : ''}</b></span>`;
}

/** Barra flotante redondeada, menú en mayúsculas, teléfono y botón pastilla; menú en el celular. */
export function barraCauce({ marca, navs, wa, tel, cta }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}<i aria-hidden="true">+</i></a>`).join('');
  return `<header class="barra cc-barra"><div class="in"><a class="cc-logo" href="#inicio">${marca}</a><nav class="cc-nav" id="cc-nav">${links}<a href="#contacto">Contacto<i aria-hidden="true">+</i></a></nav><div class="cc-acc">${tel ? `<a class="cc-tel"${wa}>${esc(telefono(tel))}</a>` : ''}<a class="cc-pastilla"${wa}>${esc(cta)}</a><button type="button" class="cc-menu" aria-label="Menú" aria-controls="cc-nav" aria-expanded="false"><span></span><span></span></button></div></div></header>`;
}

/** Ajustes finales: barra propia, recuadro mostaza tras las preguntas y pie con el nombre gigante en oliva. */
export function retocarCauce(html, { marca, navs, wa, tel, cta, nombre }) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraCauce({ marca, navs, wa, tel, cta }))
    .replace(/(<section class="sec" id="faq">[\s\S]*?)(<\/div><\/div><\/section>)/, (m, a, b) => `${a}${masInfo({ wa, cta })}${b}`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="cc-pie"><p class="cc-gigante" aria-hidden="true">${ROMBO}<span>${esc(nombre)}</span></p><p class="cc-pie-l">${dentro}</p></footer>`);
}

export const JS_CAUCE = `<script>(()=>{const b=document.querySelector('.cc-menu'),n=document.getElementById('cc-nav');if(!b||!n)return;b.addEventListener('click',()=>{const a=n.classList.toggle('abierto');b.setAttribute('aria-expanded',a)});n.addEventListener('click',e=>{if(e.target.closest('a')){n.classList.remove('abierto');b.setAttribute('aria-expanded','false')}})})();</script>`;

export const CSS_CAUCE = `
html:has(body.l-cauce){background:#293229}
body.l-cauce{--cc-verde:#293229;--cc-crema:#F3F1ED;--cc-gris:#D6D6D2;--cc-azul:var(--banda);--cc-mostaza:#E2B13C;--cc-oliva:#6B7425;--cc-naranja:#D9532C;background:var(--cc-verde);color:var(--cc-crema);font-family:var(--fc);font-size:15px;font-weight:400}
body.l-cauce h1,body.l-cauce h2,body.l-cauce h3{font-family:var(--ft);font-weight:500;letter-spacing:-.06em;line-height:1;color:inherit}
body.l-cauce h2{font-size:clamp(38px,4.45vw,64px);margin:0 0 18px}
body.l-cauce img{border-radius:0}
.cc-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,5.5vw,80px)}
.cc-centro{text-align:center}
.cc-etq{display:inline-block;font:400 13px/1.3 var(--fc);text-transform:uppercase;letter-spacing:.02em;border-bottom:2px solid var(--cc-mostaza);padding-bottom:2px;margin:0 0 22px}
.cc-intro{font-size:15px;line-height:1.6;max-width:56ch;margin:0 auto 26px;opacity:.9}
.cc-boton{display:inline-flex;align-items:center;gap:14px;min-height:42px;padding:0 6px 0 18px;border-radius:999px;font:400 13px/1 var(--fc);text-transform:uppercase;letter-spacing:.02em;text-decoration:none!important;transition:background .2s,color .2s}
.cc-boton i{display:grid;place-items:center;width:28px;height:28px;border-radius:50%}
.cc-boton.claro{border:1px solid currentColor;color:inherit}.cc-boton.claro i{background:var(--cc-crema);color:var(--cc-verde)}
.cc-boton.claro:hover{background:var(--cc-crema);color:var(--cc-verde)}.cc-boton.claro:hover i{background:var(--cc-verde);color:var(--cc-crema)}
.cc-boton.azul{background:var(--cc-azul);color:#FFFFFF}.cc-boton.azul i{background:#FFFFFF;color:var(--cc-azul)}
.cc-boton.oscuro{background:var(--cc-gris);color:var(--cc-verde)}.cc-boton.oscuro i{background:var(--cc-verde);color:var(--cc-crema)}
.cc-ico{display:block;width:clamp(70px,6.2vw,90px);height:clamp(70px,6.2vw,90px);color:var(--cc-naranja);margin:0 auto 22px}
.cc-ico svg,.cc-ico-chico svg,.cc-ico-paso svg{width:100%;height:100%}
/* barra flotante */
body.l-cauce .cc-barra{position:sticky;top:0;z-index:40;height:0;overflow:visible;background:none;border:0;backdrop-filter:none}
.cc-barra .in{display:flex;align-items:center;gap:24px;margin:8px clamp(8px,3.3vw,48px) 0;height:58px;padding:0 20px;max-width:none;border-radius:18px;background:rgba(25,30,25,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:var(--cc-crema)}
.cc-logo{text-decoration:none;color:var(--cc-crema);flex:0 0 auto}
.cc-marca{display:flex;align-items:center;gap:8px}
.cc-marca b{font:600 15px/1.05 var(--ft);letter-spacing:-.03em}
.cc-rombo{width:38px;height:38px;color:var(--cc-mostaza);flex:0 0 auto}
.cc-marca .logo{height:40px}
.cc-nav{display:flex;gap:clamp(18px,3vw,46px);margin:0 auto}
.cc-nav a{font:400 14px/1 var(--fc);text-transform:uppercase;color:var(--cc-crema);text-decoration:none;white-space:nowrap}
.cc-nav a i{font-style:normal;margin-left:10px;font-size:13px}
.cc-acc{display:flex;align-items:center;gap:20px}
.cc-tel{font:400 13px/1 var(--fc);color:var(--cc-crema);text-decoration:none;white-space:nowrap}
.cc-pastilla{display:inline-flex;align-items:center;min-height:34px;padding:0 16px;border-radius:999px;background:var(--cc-gris);color:var(--cc-verde)!important;font:400 13px/1 var(--fc);text-transform:uppercase;text-decoration:none;white-space:nowrap}
.cc-menu{display:none;width:38px;height:38px;border:0;background:none;color:var(--cc-crema);cursor:pointer;flex-direction:column;justify-content:center;align-items:flex-end;gap:6px}
.cc-menu span{display:block;width:16px;height:1.6px;background:currentColor}
/* portada */
.cc-hero{position:relative;min-height:max(640px,100svh);display:flex;align-items:flex-end;overflow:hidden;background:var(--cc-verde)}
.cc-hero-foto{position:absolute;inset:0;margin:0;-webkit-mask:${FORMA_PC} center / cover no-repeat;mask:${FORMA_PC} center / cover no-repeat}
.cc-hero-foto img{width:100%;height:100%;object-fit:cover;filter:brightness(.62)}
.cc-hero-raya{position:absolute;inset:0;pointer-events:none;background:linear-gradient(135deg,transparent calc(50% - 28px),var(--cc-verde) calc(50% - 28px),var(--cc-verde) calc(50% + 28px),transparent calc(50% + 28px)) 62% 0 / 60% 70% no-repeat}
.cc-hero-in{position:relative;z-index:1;width:100%;padding:150px clamp(16px,5.5vw,80px) clamp(60px,10vh,110px)}
body.l-cauce .cc-hero h1{font-size:clamp(46px,var(--t),104px);line-height:.98;letter-spacing:-.07em;margin:0 0 clamp(40px,7vh,80px);color:var(--cc-crema)}
.cc-hero h1 span{display:block}.cc-hero h1 .b{padding-left:clamp(40px,20vw,300px)}
.cc-hero-pie{display:flex;justify-content:space-between;align-items:flex-end;gap:30px}
.cc-hero-sub{font-size:16px;line-height:1.45;max-width:30em;margin:0 0 22px}
.cc-tes{margin:0;max-width:440px;border:1px solid var(--cc-mostaza);border-radius:12px;padding:16px 28px 18px;background:rgba(41,50,41,.25)}
body.l-cauce .cc-tes blockquote{font-size:16px;line-height:1.4;margin:0;position:relative;background:none;border:0;padding:0;box-shadow:none;color:var(--cc-crema)}
.cc-tes blockquote span{color:var(--cc-mostaza);font:700 26px/1 var(--ft);position:absolute;left:-20px;top:-2px}
.cc-tes figcaption{display:flex;align-items:center;gap:12px;margin-top:16px;font:400 12px/1.3 var(--fc);text-transform:uppercase}
.cc-tes figcaption i{order:-1;display:none}
.cc-tes figcaption::before{content:"";width:60px;height:2px;background:var(--cc-mostaza);order:1}
/* servicios: tarjetas con borde fino unidas por líneas */
.cc-sv{background:var(--cc-gris);color:var(--cc-verde);padding:clamp(70px,9vw,130px) 0;position:relative;overflow:hidden}
.cc-sv h2{text-align:center}
.cc-sv .cc-intro{text-align:center}
.cc-tjs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;position:relative}
.cc-tjs.una{grid-template-columns:minmax(0,1fr);max-width:640px;margin:0 auto}
.cc-tjs::before{content:"";position:absolute;left:50%;top:-60px;bottom:-60px;width:1px;background:var(--cc-azul);opacity:.7}
.cc-tjs.una::before{display:none}
.cc-tj{position:relative;z-index:1;background:var(--cc-gris);border:1px solid var(--cc-azul);border-radius:28px;padding:clamp(34px,3.5vw,50px) clamp(22px,4vw,60px);text-align:center}
.cc-tj h3{font-size:clamp(22px,1.75vw,26px);letter-spacing:-.05em;margin:0 0 16px}
.cc-tj p{font-size:14px;line-height:1.55;max-width:42ch;margin:0 auto 18px}
.cc-tj ul{list-style:none;padding:0;margin:0 auto 18px;max-width:380px;text-align:left}
.cc-tj li{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid rgba(41,50,41,.18);font-size:14px}
.cc-tj li em,.cc-precio{font-style:normal;font-weight:500}
.cc-precio{display:block;margin:-6px 0 18px}
.cc-circulo{display:inline-grid;place-items:center;width:32px;height:32px;border:1.5px solid var(--cc-verde);border-radius:50%;color:var(--cc-verde);text-decoration:none}
.cc-circulo:hover{background:var(--cc-verde);color:var(--cc-crema)}
/* credenciales en banda azul */
.cc-cred{background:var(--cc-azul);color:#FFFFFF;padding:clamp(70px,8vw,110px) 0;text-align:center}
.cc-cred ul{display:flex;flex-wrap:wrap;justify-content:center;gap:30px clamp(30px,6vw,90px);list-style:none;margin:30px 0 0;padding:0}
.cc-cred li{display:flex;flex-direction:column;align-items:center;gap:12px;max-width:200px;font:500 clamp(17px,1.3vw,19px)/1.15 var(--ft);letter-spacing:-.04em}
.cc-ico-chico{display:block;width:24px;height:24px;color:var(--cc-mostaza)}
/* proceso sobre verde */
.cc-proceso{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,3vw,40px) clamp(30px,5vw,70px);padding:clamp(70px,9vw,130px) clamp(16px,5.5vw,80px) clamp(70px,9vw,130px) 0;align-items:start}
.cc-proceso.sin-foto{grid-template-columns:minmax(0,1fr);padding-left:clamp(16px,5.5vw,80px)}
.cc-pr-cab{grid-column:2}.cc-proceso.sin-foto .cc-pr-cab{grid-column:1}
.cc-pr-foto{grid-column:1;grid-row:1 / span 2;margin:0;border-radius:0 40px 40px 0;overflow:hidden;position:sticky;top:90px}
.cc-pr-foto img{width:100%;aspect-ratio:4/3.4;object-fit:cover}
.cc-pasos{grid-column:2;display:flex;flex-direction:column;gap:14px;align-items:flex-start}
.cc-proceso.sin-foto .cc-pasos{grid-column:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.cc-paso{display:flex;gap:26px;align-items:center;width:100%;border:1px solid rgba(243,241,237,.6);border-radius:24px;padding:clamp(22px,2.4vw,34px)}
.cc-ico-paso{flex:0 0 clamp(56px,5vw,72px);height:clamp(56px,5vw,72px);color:var(--cc-mostaza)}
.cc-paso h3{font-size:clamp(21px,1.6vw,24px);letter-spacing:-.04em;margin:0 0 8px}
.cc-paso p{font-size:14px;line-height:1.5;margin:0;opacity:.88}
.cc-pasos .cc-boton{margin-top:10px}
/* sobre: claro, foto con la forma redonda y la franja diagonal */
body.l-cauce .sobre{background:var(--cc-gris);color:var(--cc-verde);margin:0;padding:clamp(70px,9vw,130px) 0;overflow:hidden}
body.l-cauce .sobre .wrap{max-width:1300px;padding:0 0 0 clamp(16px,5.5vw,80px)}
body.l-cauce .sobre .s-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:clamp(30px,5vw,70px);align-items:center}
body.l-cauce .sobre .s-in.sin-foto{grid-template-columns:minmax(0,1fr);max-width:760px;padding-right:clamp(16px,5.5vw,80px)}
body.l-cauce .sobre .s-in>div{grid-row:1;grid-column:1}
body.l-cauce .sobre .retrato{grid-row:1;grid-column:2;margin:0;position:relative;-webkit-mask:${FORMA_SOBRE} center / 100% 100% no-repeat;mask:${FORMA_SOBRE} center / 100% 100% no-repeat;border-radius:120px 0 0 120px;overflow:hidden}
body.l-cauce .sobre .retrato img{width:100%;aspect-ratio:600/560;object-fit:cover}
body.l-cauce .sobre .retrato::after{content:"";position:absolute;inset:0;background:linear-gradient(135deg,transparent calc(50% - 22px),var(--cc-gris) calc(50% - 22px),var(--cc-gris) calc(50% + 22px),transparent calc(50% + 22px)) 30% 30% / 60% 60% no-repeat}
body.l-cauce .sobre h2{color:var(--cc-verde)}
body.l-cauce .sobre .firma{font:400 13px/1.3 var(--fc);text-transform:uppercase;border-bottom:2px solid var(--cc-mostaza);display:inline-block;margin-bottom:18px}
body.l-cauce .sobre .historia{font-size:15px;line-height:1.6;max-width:52ch;color:var(--cc-verde)}
body.l-cauce:has(.cc-cred) .sobre .cifras{display:none}
body.l-cauce .cifras{display:flex;flex-wrap:wrap;gap:8px;list-style:none;margin:20px 0 0;padding:0}
body.l-cauce .cifras li{background:var(--cc-azul);color:#FFFFFF;border-radius:999px;padding:9px 16px;font:400 13px/1 var(--fc);text-transform:uppercase}
/* trabajos: carrusel claro */
.cc-trabajo{background:var(--cc-gris);color:var(--cc-verde);padding:clamp(40px,6vw,80px) 0 clamp(70px,8vw,110px)}
.cc-trabajo h2{color:var(--cc-verde)}
body.l-cauce .cc-trabajo .galeria.g-car{margin-top:clamp(40px,5vw,60px);gap:16px;padding:0 clamp(16px,5.5vw,80px) 4px;scroll-padding-inline:clamp(16px,5.5vw,80px);scrollbar-width:none}
body.l-cauce .cc-trabajo .galeria.g-car::-webkit-scrollbar{display:none}
body.l-cauce .cc-trabajo .galeria.g-car figure{flex:0 0 clamp(220px,17vw,260px);overflow:visible;border-radius:16px}
body.l-cauce .cc-trabajo .galeria.g-car img{width:100%;height:auto;aspect-ratio:1/1;object-fit:cover;border-radius:16px}
.cc-trabajo figcaption{margin-top:10px;font:400 13px/1.35 var(--fc)}
.cc-trabajo figcaption a{color:var(--cc-verde);text-decoration:none}
.cc-trabajo .tr-nav{justify-content:center;margin-top:30px}
body.l-cauce .tr-b{width:34px;height:34px;border:1.5px solid var(--cc-verde);background:none;color:var(--cc-verde);font-size:16px;border-radius:50%}
body.l-cauce .tr-b:hover{background:var(--cc-verde);color:var(--cc-crema)}
/* reseñas y preguntas sobre verde */
body.l-cauce .resenas,body.l-cauce #faq{background:var(--cc-verde);color:var(--cc-crema);padding:clamp(70px,9vw,120px) 0}
body.l-cauce .resenas .wrap,body.l-cauce #faq .wrap{max-width:1300px;padding:0 clamp(16px,5.5vw,80px)}
body.l-cauce .resenas h2,body.l-cauce #faq h2{text-align:center;margin-bottom:40px}
body.l-cauce .quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
body.l-cauce blockquote:not(.cc-tes blockquote){background:none;border:1px solid var(--cc-mostaza);border-radius:16px;padding:22px 26px;box-shadow:none;margin:0}
body.l-cauce .quotes blockquote p{font-size:16px;line-height:1.45;color:var(--cc-crema)}
body.l-cauce .quotes blockquote cite{display:flex;align-items:center;gap:12px;margin-top:16px;font:400 12px/1.3 var(--fc);font-style:normal;text-transform:uppercase;color:var(--cc-crema)}
body.l-cauce .quotes blockquote cite::after{content:"";width:50px;height:2px;background:var(--cc-mostaza)}
body.l-cauce .faq-l{max-width:1000px;margin:0 auto}
body.l-cauce details{border:0;border-bottom:1px solid rgba(243,241,237,.5);padding:20px 0;background:none;border-radius:0}
body.l-cauce details:first-of-type{border-top:1px solid rgba(243,241,237,.5)}
body.l-cauce summary{font:500 clamp(18px,1.5vw,22px)/1.25 var(--ft);letter-spacing:-.04em;cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px}
body.l-cauce summary::-webkit-details-marker{display:none}
body.l-cauce summary::after{content:"";width:9px;height:9px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);margin:4px 6px 0 0;flex:0 0 auto;transition:transform .2s}
body.l-cauce details[open] summary::after{transform:rotate(225deg);margin-top:10px}
body.l-cauce details p{font-size:15px;line-height:1.6;margin-top:12px;opacity:.88;max-width:70ch}
.cc-mas{margin-top:50px;background:var(--cc-mostaza);color:var(--cc-verde);border-radius:22px;padding:clamp(26px,3vw,40px);display:grid;grid-template-columns:1fr auto;gap:6px 20px;align-items:center}
.cc-mas-t{font:500 clamp(26px,2.5vw,36px)/1 var(--ft);letter-spacing:-.06em;margin:0;grid-column:1}
.cc-mas p:not(.cc-mas-t){grid-column:1;margin:0;font-size:14px}
.cc-mas .cc-boton{grid-column:2;grid-row:1 / span 2}
/* cierre oliva enmarcado */
.cc-contacto{background:var(--cc-oliva);color:var(--cc-crema);padding:clamp(60px,6vw,90px) clamp(16px,5.5vw,80px)}
.cc-marco{position:relative;max-width:1100px;margin:0 auto;border:1px solid rgba(243,241,237,.55);border-radius:28px;padding:clamp(50px,7vw,110px) clamp(20px,4vw,60px);text-align:center}
.cc-marco>i{position:absolute;width:1px;height:clamp(60px,6vw,90px);background:rgba(243,241,237,.55)}
.cc-marco .l1{left:30%;top:calc(-1 * clamp(60px,6vw,90px))}.cc-marco .l2{left:70%;top:calc(-1 * clamp(60px,6vw,90px))}
.cc-marco .l3{left:30%;bottom:calc(-1 * clamp(60px,6vw,90px))}.cc-marco .l4{left:70%;bottom:calc(-1 * clamp(60px,6vw,90px))}
.cc-contacto h2{color:var(--cc-crema)}
.cc-datos{display:flex;flex-wrap:wrap;justify-content:center;gap:20px clamp(24px,4vw,50px);margin:40px 0 0}
.cc-datos dt{font:400 11px/1.3 var(--fc);text-transform:uppercase;letter-spacing:.06em;opacity:.75;margin-bottom:6px}
.cc-datos dd{margin:0;font-size:15px;max-width:26ch}
.cc-datos a{color:var(--cc-crema);text-decoration:none}
/* pie con el nombre gigante */
body.l-cauce .cc-pie{margin:0;border:0;background:var(--cc-verde);color:rgba(243,241,237,.7);padding:clamp(40px,5vw,70px) clamp(16px,5.5vw,80px) 26px;font:400 12px/1.5 var(--fc);text-align:left}
.cc-gigante{display:flex;align-items:center;gap:.25em;margin:0 0 26px;color:var(--cc-oliva);font:600 clamp(34px,6.4vw,92px)/1 var(--ft);letter-spacing:-.05em;filter:brightness(1.15)}
.cc-gigante .cc-rombo{width:1.15em;height:1.15em;color:var(--cc-oliva)}
.cc-gigante span{overflow-wrap:anywhere}
.cc-pie-l{margin:0}
body.l-cauce .wa{background:var(--cc-azul)}
@media (prefers-reduced-motion:reduce){.cc-boton,.cc-circulo,body.l-cauce summary::after{transition:none}}
@media (max-width:1100px){.cc-tel{display:none}.cc-nav{gap:20px}.cc-nav a i{display:none}}
@media (max-width:860px){
  .cc-barra .in{margin:6px 8px 0;height:52px;padding:0 10px 0 14px}
  .cc-nav{display:none;position:absolute;top:58px;left:8px;right:8px;flex-direction:column;gap:0;background:rgba(25,30,25,.96);border-radius:18px;padding:8px 18px}
  .cc-nav.abierto{display:flex}
  .cc-nav a{padding:15px 0;border-bottom:1px solid rgba(243,241,237,.15)}
  .cc-pastilla{display:none}
  .cc-menu{display:flex}
  .cc-acc{margin-left:auto}
  .cc-hero{min-height:760px}
  .cc-hero-foto{-webkit-mask-image:${FORMA_CEL};mask-image:${FORMA_CEL}}
  .cc-hero-raya{display:none}
  .cc-hero-in{padding:120px 16px 40px}
  .cc-hero h1 .b{padding-left:14vw}
  .cc-hero-pie{flex-direction:column;align-items:stretch}
  .cc-tes{max-width:none}
  .cc-tjs{grid-template-columns:1fr}
  .cc-tjs::before{display:none}
  .cc-proceso{grid-template-columns:1fr;padding-right:16px}
  .cc-pr-cab,.cc-pasos,.cc-pr-foto{grid-column:1;grid-row:auto;padding-left:16px}
  .cc-pr-foto{position:relative;top:0;padding:0;margin-right:16px}
  .cc-paso{flex-direction:column;text-align:center;align-items:center}
  .cc-pasos{align-items:center}
  body.l-cauce .sobre .wrap{padding:0}
  body.l-cauce .sobre .s-in{grid-template-columns:1fr}
  body.l-cauce .sobre .s-in>div{padding:0 16px}
  body.l-cauce .sobre .retrato,body.l-cauce .sobre .s-in>div{grid-column:1;grid-row:auto}
  body.l-cauce .sobre .retrato{margin-left:16px}
  body.l-cauce .cc-trabajo .galeria.g-car figure{flex-basis:56vw}
  .cc-mas{grid-template-columns:1fr}.cc-mas .cc-boton{grid-column:1;grid-row:auto;justify-self:start;margin-top:12px}
  .cc-contacto{padding:60px 16px}
  .cc-datos{flex-direction:column;align-items:center}
}
`;
