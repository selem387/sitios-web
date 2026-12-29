// Opción BU "Rizo" (8-dic-2026). Única referencia: salonpaisley.com (salón de belleza en Sacramento, California).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Blanco hueso con un solo color, el dorado (#B4914D), en la barra, los títulos y el pie; texto casi negro, chico y
//    con mucho interlineado. Una sola familia (Gothic A1) en mayúsculas muy espaciadas para el menú y los títulos.
// 2. Portada: foto del salón oscurecida a pantalla completa y el logotipo enorme encima: "Salon" en una firma manuscrita
//    delgada y "PAISLEY" en mayúsculas espaciadas abajo a la derecha. El menú centrado arriba, separado por rayitas.
// 3. Un sello festoneado con las iniciales, el titular dorado en mayúsculas espaciadas, un párrafo centrado, un segundo
//    título negro y otro párrafo.
// 4. Tres cuadros de foto oscurecida con la palabra dorada encima ("HAIR", "REQUEST APPOINTMENT", "SKIN").
// 5. Pie dorado con el logotipo en blanco, la dirección, el teléfono grande, el menú con rayitas y los íconos de redes.
//    En celular, barra blanca con el logotipo y tres rayas.
// Letra: Gothic A1 (la misma del modelo, en Google Fonts); la firma → Herr Von Muellerhoff.
// Como el modelo tiene una sola página corta, la carta de servicios, la galería, las opiniones, el proceso y las
// preguntas se arman con el mismo lenguaje: sello, mayúsculas espaciadas, cuadros de foto y el dorado de la marca.
//
// Técnica: CSS nativo; un script corto pone la barra blanca al bajar y cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BU = { titulos: 'Gothic A1', cuerpo: 'Gothic A1', ui: 'Gothic A1', estilo: 'elegante' };
export const URL_FUENTES_BU = 'https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;600&family=Herr+Von+Muellerhoff&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 442-213-5580 (como el del modelo). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Iniciales del sello: la primera letra de las dos primeras palabras con mayúscula inicial ("Salón Jacaranda" → "SJ"). */
export function iniciales(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter((p) => /^\p{Lu}/u.test(p));
  return (ps.length ? ps : String(nombre || 'S').trim().split(/\s+/)).slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('');
}

/** El logotipo como el del modelo: la primera palabra en la firma manuscrita y el resto en mayúsculas espaciadas. */
export function partesNombre(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return { firma: ps[0] || '', resto: '' };
  return { firma: ps[0], resto: ps.slice(1).join(' ') };
}

/** El sello festoneado con las iniciales (ids únicos por instancia). */
let sellos = 0;
export function sello(nombre, clase = '') {
  sellos += 1;
  const n = 14, R = 40, r = 5.6;
  const pts = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; });
  const d = pts.map(([x, y], k) => { const [x2, y2] = pts[(k + 1) % n]; return `${k ? '' : `M${x.toFixed(2)} ${y.toFixed(2)}`}A${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`; }).join('');
  return `<svg class="rz-sello${clase ? ` ${clase}` : ''}" viewBox="0 0 100 100" role="img" aria-labelledby="rz-s${sellos}"><title id="rz-s${sellos}">${esc(nombre)}</title><path d="${d}Z" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="50" y="57" text-anchor="middle" font-family="Gothic A1,sans-serif" font-weight="600" font-size="22" letter-spacing="1" fill="currentColor">${esc(iniciales(nombre))}</text></svg>`;
}

/** El logotipo en HTML (firma + resto). */
export function logotipo(nombre, clase) {
  const { firma, resto } = partesNombre(nombre);
  return `<span class="rz-logo-t ${clase}${/[gjpqyç]/.test(firma.slice(1)) ? ' baja' : ''}" style="--n:${Math.max(4, [...firma].length)}"><span class="rz-firma">${esc(firma)}</span>${resto ? `<span class="rz-resto">${esc(resto)}</span>` : ''}</span>`;
}

/** Portada: la foto del salón oscurecida a pantalla completa y el logotipo enorme encima. */
export function portadaRizo({ nombre, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="rz-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="rz-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<p class="rz-hero-logo">${logotipo(nombre, 'lt-grande')}</p></section>`;
}

/** Presentación: el sello, el titular dorado (h1), el subtítulo, un segundo título negro y el texto, todo centrado. */
export function sobreRizo({ nombre, titular, subtitulo, titulo, texto }) {
  return `<section class="rz-intro" id="sobre"><div class="rz-in rz-centro">${sello(nombre)}<h1>${esc(titular)}</h1>${subtitulo ? `<p class="rz-p">${esc(subtitulo)}</p>` : ''}${texto ? `<h2 class="rz-negro">${esc(titulo)}</h2>${parrafosHTML(texto, 'rz-p')}` : ''}</div></section>`;
}

/** Los cuadros de foto oscurecida con la palabra en mayúsculas: un servicio por cuadro y la cita en el de en medio. */
export function cuadrosRizo({ grupos, fotos, ctaFoto, img, waFoto, wa, cta }) {
  if (!grupos.length) return '';
  const cuadro = (txt, href, f, clase = '') => `<a class="rz-cuadro${f ? '' : ' liso'}${clase}"${href}>${f ? img(f) : ''}<span>${esc(txt)}</span></a>`;
  const lista = grupos.map((g, k) => cuadro(g.nombre, waFoto({ nombre: g.nombre }), fotos[k] || null));
  lista.splice(Math.min(1, lista.length), 0, cuadro(cta, wa, ctaFoto || null, ' cita'));
  const n = lista.length;
  const cols = n <= 3 ? n : n % 3 === 0 ? 3 : n % 4 === 0 ? 4 : 3;
  return `<div class="rz-in rz-cuadros c${cols}">${lista.join('')}</div>`;
}

/** Carta de servicios: cada grupo con su título dorado y sus opciones con puntos guía hasta el precio. */
export function cartaRizo({ titulo, texto, grupos, precios }) {
  if (!grupos.length) return '';
  const bloques = grupos.map((g) => {
    const filas = g.opciones.map((o) => {
      const igual = !o.nombre || o.nombre === g.nombre;
      const nombre = igual ? (o.detalle || g.nombre) : o.nombre;
      const det = igual ? '' : o.detalle;
      return `<li><span class="rz-fila"><span>${esc(nombre)}</span><i aria-hidden="true"></i>${precios && o.precio ? `<b>${esc(o.precio)}</b>` : ''}</span>${det ? `<small>${esc(det)}</small>` : ''}</li>`;
    }).join('');
    return `<div class="rz-bloque"><h3>${esc(g.nombre)}</h3><ul>${filas}</ul></div>`;
  }).join('');
  return `<div class="rz-in rz-carta"><h2>${esc(titulo)}</h2>${texto ? `<p class="rz-p rz-centro">${esc(texto)}</p>` : ''}<div class="rz-bloques n${Math.min(grupos.length, 2)}">${bloques}</div></div>`;
}

/** Galería: cuadros de foto pegados con una línea blanca, y el nombre en dorado al pasar el mouse. */
export function trabajoRizo({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const cols = n <= 4 ? n : [4, 3, 5].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return `<section class="rz-trabajo" id="trabajo"><div class="rz-in"><h2>${esc(titulo)}</h2><div class="rz-galeria c${cols}">${fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}${x.tipo === 'foto_producto' && x.nombre ? `<span>${esc(x.nombre)}</span>` : ''}</a></figure>`).join('')}</div></div></section>`;
}

/** Opiniones: el sello chico, el título y citas centradas con estrellas y el nombre en mayúsculas espaciadas. */
export function resenasRizo({ nombre, titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="rz-op"><span class="rz-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Clienta')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="rz-op rz-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="rz-res" id="resenas"><div class="rz-in rz-centro">${sello(nombre, 'chico')}<h2>${esc(titulo)}</h2><div class="rz-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Proceso: tres columnas centradas con el número en la firma manuscrita. */
export function procesoRizo({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="rz-num" aria-hidden="true">${k + 1}</span><h3>${esc(a.trim())}</h3>${resto ? `<p class="rz-p">${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="rz-proceso" id="proceso"><div class="rz-in rz-centro"><h2>${esc(titulo)}</h2><ol class="rz-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

const IG = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor"/></svg>';
const FB = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15.5 21.5v-7h2.3l.4-2.7h-2.7v-1.7c0-.8.3-1.3 1.4-1.3h1.4V6.4a17 17 0 0 0-2-.1c-2 0-3.4 1.2-3.4 3.4v2.1h-2.3v2.7h2.3v7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const TK = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 6.5v8.2a2.4 2.4 0 1 1-2-2.4M13 6.5c.4 1.7 1.7 2.8 3.4 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const ICONOS = { Instagram: IG, Facebook: FB, TikTok: TK };

/** Pie dorado (con id de contacto): el logotipo en blanco, la dirección, el teléfono grande, el horario, el menú con
 *  rayitas, la invitación y los íconos de redes. */
export function contactoRizo({ titulo, nombre, dir, horario, tel, wa, email, cta, redes }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const iconos = redes.filter(([n]) => ICONOS[n]).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(n)}">${ICONOS[n]}</a>`).join('');
  return `<section class="rz-contacto" id="contacto"><div class="rz-in rz-ct-g"><div class="rz-ct-izq"><a class="rz-ct-logo" href="#inicio">${logotipo(nombre, 'lt-pie')}</a>${dir ? `<p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : ''}${tel ? `<p class="rz-tel"><a${wa}>${esc(telefono(tel))}</a></p>` : ''}${email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}</div><div class="rz-ct-der"><h2>${esc(titulo)}</h2>${horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''}<p><a class="rz-boton"${wa}>${esc(cta)}</a></p><nav class="rz-pie-nav" aria-label="Secciones"></nav>${iconos ? `<p class="rz-redes">${iconos}</p>` : ''}</div></div></section>`;
}

/** Barra: en computadora, el menú centrado con rayitas sobre la foto (blanca al bajar, con el logotipo chico); en
 *  celular, blanca con el logotipo y tres rayas. */
export function barraRizo({ nombre, logoHTML, navs, wa, cta }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`);
  const logo = /<img/.test(logoHTML || '') ? `<span class="rz-logo-img">${logoHTML}</span>` : logotipo(nombre, 'lt-barra');
  return `<header class="barra rz-barra"><div class="rz-barra-in"><a class="rz-logo" href="#inicio">${logo}</a><nav class="rz-nav">${[...links, `<a ${wa.trim()}>${esc(cta)}</a>`].join('<i aria-hidden="true">|</i>')}</nav><details class="rz-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="rz-panel"><a href="#inicio">Inicio</a>${links.join('')}<a class="rz-boton" ${wa.trim()}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_RIZO = `<script>(()=>{const b=document.querySelector('.rz-barra');if(!b)return;const m=b.querySelector('.rz-menu');m.querySelectorAll('.rz-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false});
const h=document.querySelector('.rz-hero');const ver=()=>b.classList.toggle('llena',!h||h.getBoundingClientRect().bottom<90);addEventListener('scroll',ver,{passive:true});ver()})();</script>`;

export function retocarRizo(html, o) {
  const pie = [['inicio', 'Inicio'], ...o.navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('<i aria-hidden="true">|</i>');
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraRizo(o))
    .replace('<nav class="rz-pie-nav" aria-label="Secciones"></nav>', () => `<nav class="rz-pie-nav" aria-label="Secciones">${pie}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="rz-pie"><p>${dentro}</p></footer>`);
}

export const CSS_RIZO = `
body.l-rizo{--rz-oro:var(--banda);--rz-tinta:var(--p);--rz-claro:color-mix(in srgb,var(--banda) 45%,#FFFFFF);--rz-hueso:#FAF8F4;--rz-negro:#1B1B1B;background:var(--rz-hueso);color:var(--rz-negro);font-family:'Gothic A1',system-ui,sans-serif;font-size:14px;line-height:1.9;letter-spacing:.04em}
body.l-rizo h1,body.l-rizo h2,body.l-rizo h3{font-family:'Gothic A1',system-ui,sans-serif;font-weight:500;text-transform:uppercase;letter-spacing:.3em;line-height:1.45;color:var(--rz-oro)}
body.l-rizo img,body.l-rizo figure{border-radius:0}
.rz-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,2.4vw,32px)}
.rz-centro{text-align:center}
.rz-p{font:400 14px/2.1 'Gothic A1',sans-serif;letter-spacing:.05em;margin:0 auto 1em;max-width:46em}
.rz-boton{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 26px;border:1px solid currentColor;font:600 12px/1.2 'Gothic A1',sans-serif;letter-spacing:.25em;text-transform:uppercase;text-decoration:none!important;transition:background-color .25s,color .25s}
/* logotipo */
.rz-logo-t{display:inline-grid;line-height:1;color:inherit}
.rz-firma{font-family:'Herr Von Muellerhoff',cursive;font-weight:400;letter-spacing:0;text-transform:none;white-space:nowrap}
.rz-resto{font:600 1em/1 'Gothic A1',sans-serif;letter-spacing:.18em;text-transform:uppercase;white-space:nowrap}
.rz-logo-t.lt-grande .rz-firma{font-size:min(360px,calc(82vw / (var(--n) * .36)));line-height:.9;padding:0 .2em 0 .08em}
.rz-logo-t.lt-grande .rz-resto{font-size:clamp(20px,2.6vw,38px);justify-self:end;margin-top:-.4em;margin-right:.2em}
/* La g, la j, la p, la q y la y de la firma bajan y cruzaban el resto del nombre. */
.rz-logo-t.lt-grande.baja .rz-resto{margin-top:calc(min(360px,82vw / (var(--n) * .36)) * .2)}
.rz-logo-t.lt-barra{display:inline-flex;align-items:baseline;gap:6px}
.rz-logo-t.lt-barra .rz-firma{font-size:44px;line-height:.8}
.rz-logo-t.lt-barra .rz-resto{font-size:13px}
.rz-logo-t.lt-pie{display:inline-flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.rz-logo-t.lt-pie .rz-firma{font-size:58px;line-height:.9}
.rz-logo-t.lt-pie .rz-resto{font-size:15px}
.rz-sello{display:block;width:62px;height:62px;margin:0 auto 34px;color:var(--rz-oro)}
.rz-sello.chico{width:48px;height:48px;margin-bottom:22px}
/* barra */
body.l-rizo .rz-barra{position:fixed;top:0;left:0;right:0;z-index:50;background:transparent;backdrop-filter:none;border:0;box-shadow:none;transition:background-color .3s,box-shadow .3s}
.rz-barra-in{display:flex;align-items:center;justify-content:center;height:58px;padding:0 clamp(16px,2.4vw,32px);max-width:1440px;margin:0 auto;position:relative}
.rz-logo{position:absolute;left:clamp(16px,2.4vw,32px);top:50%;transform:translateY(-50%);color:var(--rz-tinta);text-decoration:none;opacity:0;pointer-events:none;transition:opacity .3s;max-width:calc(50% - 300px);overflow:hidden}
.rz-logo-img .logo{height:40px;width:auto}
body.l-rizo .rz-barra .rz-nav{display:flex;align-items:center;gap:14px;flex-wrap:nowrap}
body.l-rizo .rz-nav a{font:600 12px/1 'Gothic A1',sans-serif;letter-spacing:.25em;text-transform:uppercase;color:var(--rz-claro);text-decoration:none;white-space:nowrap}
body.l-rizo .rz-nav a:hover{color:#FFFFFF}
.rz-nav i{font-style:normal;color:var(--rz-claro);opacity:.6;font-size:12px}
body.l-rizo .rz-barra.llena{background:#FFFFFF;box-shadow:0 1px 0 rgba(0,0,0,.08)}
.rz-barra.llena .rz-logo{opacity:1;pointer-events:auto}
body.l-rizo .rz-barra.llena .rz-nav a{color:var(--rz-tinta)}
body.l-rizo .rz-barra.llena .rz-nav i{color:var(--rz-tinta)}
body.l-rizo .rz-menu{display:none;position:static;margin:0 0 0 auto;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.rz-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 9px}
.rz-menu summary::-webkit-details-marker{display:none}
body.l-rizo .rz-menu summary::after{display:none}
.rz-menu summary span{display:block;height:3px;border-radius:2px;background:var(--rz-negro);transition:transform .25s,opacity .25s}
.rz-menu[open] summary span:nth-child(1){transform:translateY(8px) rotate(45deg)}
.rz-menu[open] summary span:nth-child(2){opacity:0}
.rz-menu[open] summary span:nth-child(3){transform:translateY(-8px) rotate(-45deg)}
body.l-rizo .rz-barra .rz-panel{position:absolute;left:0;right:0;top:100%;background:#FFFFFF;border-top:1px solid #EEE9E0;box-shadow:0 14px 30px rgba(0,0,0,.08);padding:10px 16px 26px;display:flex;flex-direction:column;align-items:center;z-index:3}
body.l-rizo .rz-panel a:not(.rz-boton){font:600 13px/1 'Gothic A1',sans-serif;letter-spacing:.25em;text-transform:uppercase;color:var(--rz-tinta);text-decoration:none;padding:15px 0}
.rz-panel .rz-boton{margin-top:12px;color:var(--rz-tinta)}
/* portada */
.rz-hero{position:relative;min-height:100vh;min-height:100svh;display:grid;place-items:center;background:#2A2522;overflow:hidden}
body.l-rizo .rz-hero-foto{position:absolute;inset:0;margin:0}
.rz-hero-foto img{width:100%;height:100%;object-fit:cover}
.rz-hero-foto::after{content:"";position:absolute;inset:0;background:rgba(18,14,12,.52)}
.rz-hero-logo{position:relative;margin:0;padding:80px 16px 40px;color:#FFFFFF;max-width:100%}
/* presentación */
.rz-intro{padding:clamp(80px,9vw,140px) 0 clamp(50px,5vw,80px)}
body.l-rizo .rz-intro h1{font-size:clamp(16px,1.4vw,20px);margin:0 auto 14px;max-width:42em}
body.l-rizo .rz-intro .rz-negro{color:var(--rz-negro);font-size:clamp(14px,1.1vw,16px);margin:clamp(40px,4vw,60px) auto 10px;max-width:40em}
/* servicios */
.rz-sv{padding:clamp(30px,3vw,50px) 0 clamp(70px,7vw,110px)}
.rz-cuadros{display:flex;flex-wrap:wrap;gap:2px}
.rz-cuadro{position:relative;flex:1 1 calc(33.33% - 2px);min-width:0;height:clamp(240px,23.5vw,330px);display:grid;place-items:center;overflow:hidden;text-decoration:none;background:var(--rz-tinta)}
.rz-cuadros.c4 .rz-cuadro{flex-basis:calc(25% - 2px)}.rz-cuadros.c2 .rz-cuadro{flex-basis:calc(50% - 2px)}.rz-cuadros.c1 .rz-cuadro{flex-basis:100%}
.rz-cuadro img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .8s}
.rz-cuadro::after{content:"";position:absolute;inset:0;background:rgba(15,12,10,.55);transition:background-color .4s}
.rz-cuadro.liso::after{background:repeating-linear-gradient(135deg,rgba(255,255,255,.04) 0 2px,transparent 2px 14px)}
.rz-cuadro span{position:relative;z-index:1;padding:0 20px;text-align:center;font:400 clamp(22px,2.2vw,32px)/1.15 'Gothic A1',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--rz-claro);overflow-wrap:anywhere}
.rz-cuadro:hover img{transform:scale(1.05)}
.rz-cuadro:hover::after{background:rgba(15,12,10,.4)}
.rz-carta{margin-top:clamp(70px,7vw,110px)}
body.l-rizo .rz-carta h2,body.l-rizo .rz-trabajo h2,body.l-rizo .rz-res h2,body.l-rizo .rz-proceso h2,body.l-rizo #faq h2{font-size:clamp(16px,1.4vw,20px);text-align:center;margin:0 auto 20px}
.rz-bloques{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px clamp(40px,6vw,100px);margin-top:clamp(36px,4vw,56px)}
.rz-bloques.n1{grid-template-columns:minmax(0,1fr);max-width:640px;margin-left:auto;margin-right:auto}
body.l-rizo .rz-bloque h3{font-size:13px;color:var(--rz-negro);letter-spacing:.3em;margin:0 0 14px;padding-bottom:10px;border-bottom:1px solid var(--rz-oro)}
.rz-bloque ul{list-style:none;margin:0;padding:0}
.rz-bloque li{margin:0 0 10px}
.rz-fila{display:flex;align-items:baseline;gap:10px;font:400 14px/1.6 'Gothic A1',sans-serif}
.rz-fila i{flex:1 1 auto;border-bottom:1px dotted #B9B2A6;transform:translateY(-4px);min-width:20px}
.rz-fila b{font-weight:600;color:var(--rz-tinta);white-space:nowrap}
.rz-bloque small{display:block;font:400 12.5px/1.7 'Gothic A1',sans-serif;color:#6A645C}
/* galería */
.rz-trabajo{padding:0 0 clamp(70px,7vw,110px)}
.rz-galeria{display:flex;flex-wrap:wrap;gap:2px;margin-top:clamp(30px,3vw,46px)}
.rz-galeria figure{margin:0;flex:1 1 calc(25% - 2px);min-width:0}
.rz-galeria.c5 figure{flex-basis:calc(20% - 2px)}.rz-galeria.c3 figure{flex-basis:calc(33.33% - 2px)}.rz-galeria.c2 figure{flex-basis:calc(50% - 2px)}.rz-galeria.c1 figure{flex-basis:100%}
.rz-galeria a{position:relative;display:block;overflow:hidden}
.rz-galeria img{width:100%;height:clamp(200px,20vw,300px);object-fit:cover;transition:transform .8s}
.rz-galeria a:hover img{transform:scale(1.05)}
.rz-galeria span{position:absolute;left:0;right:0;bottom:0;padding:30px 14px 14px;background:linear-gradient(transparent,rgba(15,12,10,.6));color:var(--rz-claro);font:500 12px/1.3 'Gothic A1',sans-serif;letter-spacing:.25em;text-transform:uppercase;text-align:center}
/* opiniones */
.rz-res{padding:clamp(70px,7vw,110px) 0;background:#FFFFFF}
.rz-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,4vw,60px);margin-top:clamp(30px,3vw,46px)}
.rz-ops.n1{grid-template-columns:minmax(0,1fr);max-width:640px;margin-left:auto;margin-right:auto}.rz-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-rizo .rz-op{margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
.rz-est{display:block;color:var(--rz-oro);letter-spacing:.3em;font-size:13px;margin-bottom:12px}
body.l-rizo .rz-op p{font:400 15px/2 'Gothic A1',sans-serif;letter-spacing:.04em;color:var(--rz-negro);margin:0 0 14px}
body.l-rizo .rz-op cite{font:600 11.5px/1.4 'Gothic A1',sans-serif;font-style:normal;letter-spacing:.3em;text-transform:uppercase;color:var(--rz-tinta)}
.rz-cap img{width:100%;height:auto}
/* proceso */
.rz-proceso{padding:clamp(70px,7vw,110px) 0}
.rz-pasos{list-style:none;margin:clamp(30px,3vw,46px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,4vw,60px)}
.rz-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.rz-num{display:block;font:400 96px/1 'Herr Von Muellerhoff',cursive;color:var(--rz-oro);margin-bottom:6px;letter-spacing:0}
body.l-rizo .rz-pasos h3{font-size:13px;color:var(--rz-negro);margin:0 0 8px}
/* preguntas */
body.l-rizo #faq{padding:0 0 clamp(70px,7vw,110px)}
body.l-rizo #faq .wrap{max-width:820px}
body.l-rizo #faq details{border:0;border-bottom:1px solid #E4DED3;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-rizo #faq details:first-of-type{border-top:1px solid #E4DED3}
body.l-rizo #faq summary{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:18px 4px;font:600 12.5px/1.6 'Gothic A1',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--rz-negro);cursor:pointer;list-style:none}
body.l-rizo #faq summary::-webkit-details-marker{display:none}
body.l-rizo #faq summary::after{content:"+";font:300 22px/1 'Gothic A1',sans-serif;color:var(--rz-oro);transition:transform .25s}
body.l-rizo #faq details[open] summary::after{transform:rotate(45deg)}
body.l-rizo #faq details p{font:400 14px/2 'Gothic A1',sans-serif;color:#4A453F;margin:0;padding:0 4px 20px}
/* equipo y video */
body.l-rizo .g-eq{margin-bottom:60px}
/* pie dorado */
.rz-contacto{background:var(--rz-oro);color:#FFFFFF;padding:clamp(40px,4vw,60px) 0}
.rz-ct-g{display:flex;justify-content:space-between;gap:40px;flex-wrap:wrap}
.rz-ct-izq p,.rz-ct-der p{margin:0 0 8px;font:400 13px/1.7 'Gothic A1',sans-serif;letter-spacing:.08em}
.rz-ct-izq a,.rz-ct-der a{color:#FFFFFF;text-decoration:none}
.rz-ct-izq a:hover,.rz-ct-der a:hover{text-decoration:underline}
.rz-ct-logo{display:inline-block;margin-bottom:12px;text-decoration:none!important}
.rz-tel{font-size:19px!important;letter-spacing:.1em!important}
.rz-ct-der{text-align:right;display:flex;flex-direction:column;align-items:flex-end}
body.l-rizo .rz-ct-der h2{color:#FFFFFF;font-size:14px;margin:0 0 8px}
.rz-ct-der .rz-boton{margin:10px 0 16px;color:#FFFFFF}
body.l-rizo .rz-ct-der .rz-boton:hover{background:#FFFFFF;color:var(--rz-oro);text-decoration:none}
.rz-pie-nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px 10px;margin:4px 0 14px}
body.l-rizo .rz-pie-nav a{font:500 11.5px/1.4 'Gothic A1',sans-serif;letter-spacing:.15em;text-transform:uppercase}
.rz-pie-nav i{font-style:normal;opacity:.8;font-size:11px}
.rz-redes{display:flex;gap:12px}
.rz-redes a{display:grid;place-items:center;width:40px;height:40px}
body.l-rizo .rz-pie{margin:0;border:0;background:var(--rz-oro);color:#FFFFFF;padding:0 clamp(16px,2.4vw,32px) 90px;text-align:right}
.rz-pie p{margin:0 auto;max-width:1236px;font:400 11px/1.5 'Gothic A1',sans-serif;letter-spacing:.06em;border-top:1px solid rgba(255,255,255,.35);padding-top:14px}
body.l-rizo .rz-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-rizo .wa{background:var(--rz-tinta)}
@media (prefers-reduced-motion:reduce){body.l-rizo .rz-barra,.rz-logo,.rz-cuadro img,.rz-cuadro::after,.rz-galeria img,.rz-menu summary span,body.l-rizo #faq summary::after,.rz-boton{transition:none}}
@media (max-width:1180px){
  body.l-rizo .rz-barra .rz-nav{display:none}
  body.l-rizo .rz-menu{display:block}
  body.l-rizo .rz-barra{background:#FFFFFF;box-shadow:0 1px 0 rgba(0,0,0,.08)}
  .rz-barra-in{justify-content:space-between;height:72px}
  .rz-logo{position:static;transform:none;opacity:1;pointer-events:auto;max-width:calc(100% - 60px)}
  .rz-logo-t.lt-barra .rz-firma{font-size:52px}
  .rz-hero{min-height:calc(100vh - 72px);margin-top:72px}
}
@media (max-width:860px){
  .rz-cuadros.c3 .rz-cuadro,.rz-cuadros.c4 .rz-cuadro{flex-basis:calc(50% - 2px)}
  .rz-galeria.c5 figure,.rz-galeria.c4 figure,.rz-galeria.c3 figure{flex-basis:calc(50% - 2px)}
  .rz-bloques,.rz-ops,.rz-ops.n2,.rz-pasos,.rz-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .rz-ct-g{flex-direction:column;align-items:center;text-align:center}
  .rz-ct-izq{text-align:center}
  .rz-ct-der{text-align:center;align-items:center}
  .rz-pie-nav{justify-content:center}
  body.l-rizo .rz-pie{text-align:center}
}
@media (max-width:560px){
  .rz-cuadros .rz-cuadro,.rz-cuadros.c3 .rz-cuadro,.rz-cuadros.c4 .rz-cuadro{flex-basis:100%;height:200px}
  .rz-galeria img{height:160px}
  .rz-logo-t.lt-barra .rz-firma{font-size:44px}
  .rz-logo-t.lt-barra .rz-resto{font-size:12px}
  .rz-hero{min-height:calc(100svh - 72px)}
}
`;
