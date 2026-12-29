// Opción BT "Toga" (8-dic-2026). Única referencia: herzog.law (despacho de abogados boutique en Zúrich).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Gris azulado muy pálido (#D8E3E6) de fondo con tarjetas blancas de esquinas redondeadas; todo el texto en un solo
//    color salmón (#F56955) y una grotesca suiza (Neue Montreal) de peso normal; el vino casi negro (#4A1010) solo en la
//    píldora del menú y en la última fila de servicios. Sin botones: ligas de texto.
// 2. Portada: tarjeta blanca con dos párrafos grandes a la izquierda, el menú en columna a la derecha y abajo el nombre
//    enorme a todo lo ancho ("HERZOG" en la grotesca y ".law" en una serif fina).
// 3. Una franja visual a todo lo ancho (un objeto de vidrio en 3D) entre secciones.
// 4. "Leistungen": tarjeta blanca con el título grande, el texto a la derecha y filas numeradas (01 Erbrecht…) que se
//    apilan pegadas arriba al bajar, cada una con su lista a la derecha; la última fila en vino.
// 5. "Team" sobre salmón: tarjetas con borde claro (nombre, títulos, cargo, foto chica y "Mehr").
// 6. Pie pálido con P / M / W / A en columnas y el nombre enorme abajo. La píldora vino fija arriba a la derecha dice la
//    sección en curso y "Menu" (en celular, un círculo con "M").
// Letra: Neue Montreal → Inter Tight; la serif del nombre → Instrument Serif. El objeto 3D se reemplaza por fotos del
// cliente a todo lo ancho.
//
// Técnica: CSS nativo (las filas se apilan con position: sticky); un script corto cierra el menú, escribe en la píldora
// la sección en curso y la esconde mientras se ve la portada en computadora.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BT = { titulos: 'Inter Tight', cuerpo: 'Inter Tight', ui: 'Inter Tight', estilo: 'minimalista' };
export const URL_FUENTES_BT = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=Instrument+Serif&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 81 8340 2215 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const FLECHA = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const dosDigitos = (k) => String(k + 1).padStart(2, '0');

/** El nombre enorme como el del modelo: las palabras en la grotesca en mayúsculas y la última en la serif en minúsculas
 *  (si hay dos o más). Si es largo, la serif baja a su renglón. El tamaño sale del renglón más ancho. */
export function nombreEnorme(nombre, clase = '') {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  const serif = ps.length >= 2 ? ps[ps.length - 1].toLowerCase() : '';
  const recto = (serif ? ps.slice(0, -1) : ps).join(' ').toUpperCase();
  const uR = [...recto].length * 0.55, uS = ([...serif].length + 1) * 0.37;
  const junto = !serif || uR + uS <= 9.5;
  const u = Math.max(3, junto ? uR + uS : Math.max(uR, uS)).toFixed(2);
  return `<p class="tg-nombre${junto ? '' : ' dos'}${clase ? ` ${clase}` : ''}" style="--u:${u}" aria-hidden="true"><span class="tg-recto">${esc(recto)}</span>${serif ? `<span class="tg-serif">${junto ? '.' : ''}${esc(serif)}</span>` : ''}</p>`;
}

/** Portada: tarjeta blanca con el titular y el texto grandes, el menú en columna (se llena en final()), la ciudad y el
 *  nombre enorme abajo; después, la foto a todo lo ancho en lugar del objeto de vidrio. */
export function portadaToga({ titular, subtitulo, nombre, ciudad, foto, img, enPortada, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="tg-hero" id="inicio"><div class="tg-tarjeta tg-hero-tj"><div class="tg-hero-g"><div class="tg-hero-txt"><h1>${esc(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}<p><a class="tg-liga"${wa}>${FLECHA}<span>${esc(cta)}</span></a></p></div><nav class="tg-nav-hero" aria-label="Secciones"></nav>${ciudad ? `<p class="tg-ciudad">${esc(ciudad)}</p>` : ''}</div>${nombreEnorme(nombre)}</div>${foto?.url ? `<figure class="tg-visual">${img(foto, { eager: true })}</figure>` : ''}</section>`;
}

/** Una franja de foto a todo lo ancho (como la del objeto de vidrio del modelo). */
export const visualToga = ({ foto, img }) => (foto ? `<figure class="tg-visual">${img(foto)}</figure>` : '');

/** Proceso como la fila vino: los pasos numerados en columnas. */
export function filaProceso({ titulo, pasos, n }) {
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span>${dosDigitos(k)}</span><b>${esc(a.trim())}</b>${resto ? `<small>${esc(resto)}</small>` : ''}</li>`;
  }).join('');
  return `<li class="tg-fila oscura" id="proceso" style="--k:${n}"><h3><span>${dosDigitos(n)}</span>${esc(titulo)}</h3><div class="tg-fila-c"><ol class="tg-pasos">${lis}</ol></div></li>`;
}

/** Servicios como "Leistungen": tarjeta blanca con el título grande y el texto; filas numeradas que se apilan, cada una
 *  con sus opciones a la derecha; al final, la fila vino con el proceso (si hay). */
export function serviciosToga({ titulo, texto, grupos, waFoto, precios, proceso }) {
  if (!grupos.length) return '';
  const filas = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const items = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean) : g.opciones.map((o) => [o.nombre, precios && o.precio ? o.precio : ''].filter(Boolean).join(' · '));
    const precio = precios && una ? una.precio : '';
    return `<li class="tg-fila" style="--k:${k}"><h3><span>${dosDigitos(k)}</span>${esc(g.nombre)}</h3><div class="tg-fila-c"><ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}${precio ? `<li class="tg-precio">${esc(precio)}</li>` : ''}</ul><a class="tg-liga"${waFoto({ nombre: g.nombre })}>${FLECHA}<span>Preguntar</span></a></div></li>`;
  }).join('');
  const pr = proceso ? filaProceso({ ...proceso, n: grupos.length }) : '';
  return `<section class="tg-sv" id="servicios"><div class="tg-tarjeta tg-sv-tj"><div class="tg-sv-cab"><h2 class="tg-grande">${esc(titulo)}</h2>${texto ? `<p class="tg-texto">${esc(texto)}</p>` : ''}</div><ol class="tg-filas">${filas}${pr}</ol></div></section>`;
}

/** Proceso suelto (cuando no hay servicios propios): la tarjeta vino con los pasos. */
export function procesoToga({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  return `<section class="tg-sv tg-solo-proceso"><div class="tg-tarjeta tg-sv-tj"><ol class="tg-filas">${filaProceso({ titulo, pasos, n: 0 })}</ol></div></section>`;
}

/** Quién atiende como "Team" sobre el color vivo: el título, el texto y tarjetas con borde claro (quien atiende con sus
 *  títulos y su cargo, y el equipo), cada una con su foto chica. */
export function sobreToga({ titulo, texto, fund, fotoFund, equipo, img, wa }) {
  if (!texto && !fotoFund && !equipo.length) return '';
  const tjs = [];
  if (fund?.nombre || fotoFund) tjs.push(`<li><p class="tg-tj-n">${esc(fund?.nombre || 'Quien te atiende')}</p>${(fund?.credenciales || []).length ? `<p>${esc(fund.credenciales.join(', '))}</p>` : ''}<div class="tg-tj-pie">${fund?.rol ? `<p>${esc(fund.rol)}</p>` : ''}<div class="tg-tj-fila">${fotoFund ? `<figure>${img(fotoFund)}</figure>` : '<span></span>'}<a class="tg-mas"${wa}>Agendar</a></div></div></li>`);
  equipo.forEach((f) => tjs.push(`<li><p class="tg-tj-n">${esc(f.nombre && f.tipo !== 'foto_equipo' ? f.nombre : 'Nuestro equipo')}</p><div class="tg-tj-pie"><div class="tg-tj-fila"><figure>${img(f)}</figure><a class="tg-mas"${wa}>Escribir</a></div></div></li>`));
  return `<section class="tg-sobre" id="sobre"><div class="tg-sobre-g"><div class="tg-sobre-txt"><h2 class="tg-grande">${esc(titulo)}</h2>${texto ? parrafosHTML(texto, 'tg-p') : ''}</div>${tjs.length ? `<ul class="tg-tjs n${Math.min(tjs.length, 3)}">${tjs.join('')}</ul>` : ''}</div></section>`;
}

/** Galería: tarjeta blanca con el título y las fotos con su número (y su nombre, si lo tiene). */
export function trabajoToga({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const cols = n <= 3 ? n : [3, 4].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const figs = fotos.map((x, k) => `<figure><a${waFoto(x)}>${img(x)}</a><figcaption><span>${dosDigitos(k)}</span>${x.tipo === 'foto_producto' && x.nombre ? esc(x.nombre) : ''}</figcaption></figure>`).join('');
  return `<section class="tg-trabajo" id="trabajo"><div class="tg-tarjeta"><h2 class="tg-grande">${esc(titulo)}</h2><div class="tg-galeria c${cols}">${figs}</div></div></section>`;
}

/** Opiniones: el título grande y tarjetas con borde del color vivo sobre el fondo pálido. */
export function resenasToga({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x, k) => `<blockquote class="tg-op"><span class="tg-op-n">${dosDigitos(k)}</span><p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="tg-op tg-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="tg-res" id="resenas"><h2 class="tg-grande">${esc(titulo)}</h2><div class="tg-ops n${Math.min(n, 3)}">${tjs}${caps}</div></section>`;
}

/** Pie pálido (con id de contacto): letras en columna (T, C, H, D) con sus datos, la liga y el nombre enorme abajo. */
export function contactoToga({ titulo, nombre, dir, horario, tel, wa, email, cta, zona }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const fila = (l, v) => `<p><b>${l}</b><span>${v}</span></p>`;
  const izq = [tel ? fila('T', `<a${wa}>${esc(telefono(tel))}</a>`) : '', email ? fila('C', `<a href="mailto:${esc(email)}">${esc(email)}</a>`) : '', horario ? fila('H', esc(horario).replace(/;\s*/g, '<br>')) : ''].join('');
  const der = [dir ? fila('D', `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>`) : '', zona ? fila('Z', esc(zona)) : ''].join('');
  return `<section class="tg-contacto" id="contacto"><h2 class="tg-grande">${esc(titulo)}</h2><div class="tg-ct-g"><div>${izq}</div><div>${der}</div><p class="tg-ct-liga"><a class="tg-liga"${wa}>${FLECHA}<span>${esc(cta)}</span></a></p></div>${nombreEnorme(nombre, 'pie')}</section>`;
}

/** La píldora vino fija: la sección en curso y "Menú" (en celular, el círculo con la M); abre el panel con las ligas. */
export function barraToga({ navs, wa, cta, logoHTML }) {
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const logo = /<img/.test(logoHTML || '') ? `<a class="tg-logo" href="#inicio">${logoHTML}</a>` : '';
  return `<header class="barra tg-barra">${logo}<details class="tg-menu"><summary aria-label="Menú"><span class="tg-donde">Inicio</span><span class="tg-m-txt">Menú</span><span class="tg-m-cel" aria-hidden="true">M</span></summary><nav class="tg-panel">${links}<a class="tg-liga" ${wa.trim()}>${FLECHA}<span>${esc(cta)}</span></a></nav></details></header>`;
}

export const JS_TOGA = `<script>(()=>{const m=document.querySelector('.tg-menu');if(!m)return;m.querySelectorAll('.tg-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false});
const d=m.querySelector('.tg-donde'),h=document.querySelector('.tg-hero-tj'),nom={};m.querySelectorAll('.tg-panel a[href^="#"]').forEach(a=>{nom[a.getAttribute('href').slice(1)]=a.textContent});
const secs=[...document.querySelectorAll('main section[id]')].filter(s=>nom[s.id]);
const ver=()=>{let act='inicio';for(const s of secs){if(s.getBoundingClientRect().top<innerHeight*.4)act=s.id}d.textContent=nom[act]||'';document.body.classList.toggle('tg-arriba',!!h&&h.getBoundingClientRect().bottom>80)};
addEventListener('scroll',ver,{passive:true});addEventListener('resize',ver);ver()})();</script>`;

export function retocarToga(html, o) {
  const navHero = o.navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraToga(o))
    .replace('<nav class="tg-nav-hero" aria-label="Secciones"></nav>', () => `<nav class="tg-nav-hero" aria-label="Secciones">${navHero}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="tg-pie"><p>${dentro}</p></footer>`);
}

export const CSS_TOGA = `
body.l-toga{--tg-fondo:var(--mut);--tg-vivo:var(--banda);--tg-tinta:var(--p);--tg-vino:color-mix(in srgb,var(--p) 55%,#120404);--tg-borde:clamp(8px,.85vw,12px);background:var(--tg-fondo);color:var(--tg-tinta);font-family:'Inter Tight',system-ui,sans-serif;font-size:16px;line-height:1.2}
body.l-toga h1,body.l-toga h2,body.l-toga h3{font-family:'Inter Tight',system-ui,sans-serif;font-weight:400;letter-spacing:-.005em;text-transform:none;color:inherit;line-height:1.17}
body.l-toga img,body.l-toga figure{border-radius:0}
body.l-toga main{padding:var(--tg-borde) var(--tg-borde) 0}
.tg-tarjeta{background:#FFFFFF;border-radius:16px;padding:clamp(16px,2.5vw,36px)}
body.l-toga .tg-grande{font-size:clamp(34px,3.35vw,48px);line-height:1.05;letter-spacing:-.02em;color:var(--tg-vivo);margin:0}
.tg-texto,.tg-p{font:400 clamp(17px,1.65vw,24px)/1.17 'Inter Tight',sans-serif;margin:0 0 1em}
.tg-liga{display:inline-flex;align-items:center;gap:8px;color:var(--tg-tinta);text-decoration:none;font:400 clamp(17px,1.65vw,24px)/1.2 'Inter Tight',sans-serif;min-height:40px}
.tg-liga span{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.tg-liga:hover span{text-decoration-thickness:2px}
.tg-liga svg{flex:0 0 auto;width:.8em;height:.8em}
/* píldora del menú */
body.l-toga .tg-barra{position:fixed;top:0;left:0;right:0;z-index:50;height:0;background:none;backdrop-filter:none;border:0;box-shadow:none}
.tg-logo{position:fixed;left:calc(var(--tg-borde) + 14px);top:calc(var(--tg-borde) + 10px);display:none}
.tg-logo .logo{height:38px;width:auto}
body.l-toga .tg-menu{position:fixed;right:calc(var(--tg-borde) + 16px);top:calc(var(--tg-borde) + 14px);margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0;transition:opacity .3s}
.tg-menu summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:0;background:var(--tg-vino);color:#FFFFFF;border-radius:8px;font:400 14px/1 'Inter Tight',sans-serif;min-height:40px;padding:0 4px}
.tg-menu summary::-webkit-details-marker{display:none}
body.l-toga .tg-menu summary::after{display:none}
.tg-donde{padding:0 14px;border-right:1px solid rgba(255,255,255,.3);max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tg-m-txt{padding:0 14px}
.tg-m-cel{display:none}
body.tg-arriba .tg-menu:not([open]){opacity:0;pointer-events:none}
body.l-toga .tg-barra .tg-panel{position:absolute;right:0;top:calc(100% + 8px);width:min(320px,calc(100vw - 2 * var(--tg-borde) - 32px));background:var(--tg-vino);border-radius:12px;padding:14px 18px 18px;display:flex;flex-direction:column}
body.l-toga .tg-panel a{color:#FFFFFF;text-decoration:none;font:400 22px/1.2 'Inter Tight',sans-serif;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.15)}
body.l-toga .tg-panel a:hover{opacity:.75}
body.l-toga .tg-panel .tg-liga{border:0;margin-top:10px;font-size:17px}
/* portada */
.tg-hero-tj{display:flex;flex-direction:column;justify-content:space-between;min-height:calc(100vh - 2 * var(--tg-borde) - 60px);padding-bottom:clamp(16px,2vw,28px)}
.tg-hero-g{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,1.4fr) auto auto;gap:20px clamp(28px,4.5vw,90px);align-items:start}
.tg-hero-txt{grid-column:1;max-width:35em}
body.l-toga .tg-hero h1{font-size:clamp(20px,1.65vw,24px);line-height:1.17;margin:0 0 1.17em;color:var(--tg-tinta);max-width:22em}
.tg-hero-txt p{font:400 clamp(17px,1.65vw,24px)/1.17 'Inter Tight',sans-serif;margin:0 0 1.17em;max-width:22em}
.tg-nav-hero{grid-column:3;display:flex;flex-direction:column}
body.l-toga .tg-nav-hero a{font:400 clamp(17px,1.65vw,24px)/1.17 'Inter Tight',sans-serif;color:var(--tg-tinta);text-decoration:none;white-space:nowrap}
body.l-toga .tg-nav-hero a:hover{text-decoration:underline;text-underline-offset:4px}
.tg-ciudad{grid-column:4;justify-self:end;margin:0;font:400 clamp(17px,1.65vw,24px)/1.17 'Inter Tight',sans-serif;opacity:.7;text-align:right}
.tg-nombre{margin:clamp(40px,5vw,80px) 0 0;color:var(--tg-vivo);font-size:min(260px,calc((min(100vw,1440px) - 2 * var(--tg-borde) - 2 * clamp(16px,2.5vw,36px)) / var(--u)));line-height:.82;white-space:nowrap;display:flex;align-items:baseline;letter-spacing:-.035em}
.tg-nombre.dos{flex-direction:column;align-items:flex-start;gap:.06em}
.tg-recto{font-family:'Inter Tight',sans-serif;font-weight:500}
.tg-serif{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-.01em}
.tg-nombre.dos .tg-serif{align-self:flex-end}
body.l-toga .tg-visual{margin:var(--tg-borde) calc(-1 * var(--tg-borde)) 0;height:clamp(360px,62vw,820px);overflow:hidden}
.tg-visual img{width:100%;height:100%;object-fit:cover}
/* servicios */
.tg-sv{margin-top:var(--tg-borde)}
.tg-sv-tj{padding-bottom:0;overflow:clip}
.tg-sv-cab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;padding-bottom:clamp(60px,8vw,120px)}
.tg-filas{list-style:none;margin:0 calc(-1 * clamp(16px,2.5vw,36px));padding:0}
.tg-fila{position:sticky;top:calc(var(--k) * 46px);background:linear-gradient(180deg,#FFFFFF 0,#EAF0F2 100%);border-top:1px solid #E3EAEC;min-height:clamp(260px,26vw,380px);padding:0 clamp(16px,2.5vw,36px) 40px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}
body.l-toga .tg-fila h3{grid-column:1;display:flex;align-items:center;gap:20px;height:46px;margin:0;font-size:clamp(15px,1.2vw,17px);color:var(--tg-tinta)}
.tg-fila h3 span{opacity:.7;min-width:2ch}
.tg-fila-c{grid-column:2;padding-top:12px}
.tg-fila-c ul{list-style:none;margin:0 0 14px;padding:0}
.tg-fila-c li{font:400 clamp(15px,1.2vw,17px)/1.35 'Inter Tight',sans-serif;color:#2A1A18;margin:0 0 6px}
.tg-fila-c li.tg-precio{color:var(--tg-tinta);margin-top:12px}
.tg-fila-c .tg-liga{font-size:clamp(15px,1.2vw,17px)}
.tg-fila.oscura{background:var(--tg-vino);color:#FFFFFF;border-top:0;border-radius:0 0 16px 16px}
body.l-toga .tg-fila.oscura h3{color:#FFFFFF}
.tg-pasos{list-style:none;margin:0;padding:0;display:grid;gap:18px}
.tg-pasos li{display:grid;grid-template-columns:2.4ch minmax(0,1fr);gap:4px 14px;color:#FFFFFF}
.tg-pasos span{grid-row:span 2;opacity:.6;font-size:15px}
.tg-pasos b{font:400 clamp(17px,1.4vw,20px)/1.25 'Inter Tight',sans-serif}
.tg-pasos small{font:400 15px/1.4 'Inter Tight',sans-serif;opacity:.8}
/* quién atiende */
.tg-sobre{margin:var(--tg-borde) calc(-1 * var(--tg-borde)) 0;background:var(--tg-vivo);color:var(--tg-vino);padding:clamp(30px,3vw,46px) clamp(16px,2.8vw,48px) clamp(50px,5vw,80px)}
.tg-sobre-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start}
body.l-toga .tg-sobre .tg-grande{color:var(--tg-vino);margin-bottom:.6em}
.tg-sobre .tg-p{font-size:clamp(17px,1.35vw,20px);max-width:28em}
.tg-tjs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.tg-tjs.n1{grid-template-columns:minmax(0,1fr);max-width:420px}.tg-tjs.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.tg-tjs li{border:1px solid rgba(255,255,255,.55);border-radius:10px;padding:12px;min-height:clamp(320px,30vw,420px);display:flex;flex-direction:column}
.tg-tjs li>p{font:400 15px/1.3 'Inter Tight',sans-serif;margin:0 0 4px}
.tg-tjs .tg-tj-n{font-weight:500;font-size:16px}
.tg-tj-pie{margin-top:auto}
.tg-tj-pie>p{font:400 15px/1.3 'Inter Tight',sans-serif;margin:0 0 10px}
.tg-tj-fila{display:flex;justify-content:space-between;align-items:flex-end;gap:10px}
body.l-toga .tg-tj-fila figure{margin:0;width:min(150px,60%);aspect-ratio:3/4;overflow:hidden}
.tg-tj-fila img{width:100%;height:100%;object-fit:cover}
.tg-mas{color:var(--tg-vino);font:400 15px/1 'Inter Tight',sans-serif;text-decoration:none;padding:8px 0}
.tg-mas:hover{text-decoration:underline}
/* galería */
.tg-trabajo{margin-top:var(--tg-borde)}
.tg-galeria{display:flex;flex-wrap:wrap;gap:24px 12px;margin-top:clamp(40px,5vw,80px)}
.tg-galeria figure{flex:1 1 calc(25% - 12px);min-width:0}.tg-galeria.c1 figure{flex-basis:100%}.tg-galeria.c2 figure{flex-basis:calc(50% - 12px)}.tg-galeria.c3 figure{flex-basis:calc(33.33% - 12px)}
body.l-toga .tg-galeria figure{margin:0}
.tg-galeria a{display:block;overflow:hidden;border-radius:8px}
.tg-galeria img{width:100%;height:clamp(180px,17vw,250px);object-fit:cover;transition:transform .6s}
.tg-galeria a:hover img{transform:scale(1.03)}
.tg-galeria figcaption{display:flex;gap:14px;font:400 15px/1.3 'Inter Tight',sans-serif;padding-top:8px}
.tg-galeria figcaption span{opacity:.6}
/* opiniones */
.tg-res{padding:clamp(60px,7vw,110px) clamp(4px,1.5vw,24px) clamp(40px,4vw,60px)}
.tg-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:clamp(30px,4vw,60px)}
.tg-ops.n1{grid-template-columns:minmax(0,1fr);max-width:720px}.tg-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-toga .tg-op{margin:0;background:transparent;border:1px solid var(--tg-vivo);border-radius:10px;box-shadow:none;padding:14px;min-height:260px;display:flex;flex-direction:column;color:var(--tg-tinta)}
.tg-op-n{font:400 15px/1 'Inter Tight',sans-serif;opacity:.6;margin-bottom:14px}
body.l-toga .tg-op p{font:400 clamp(18px,1.5vw,22px)/1.25 'Inter Tight',sans-serif;margin:0 0 24px}
body.l-toga .tg-op cite{margin-top:auto;font:400 15px/1.3 'Inter Tight',sans-serif;font-style:normal;color:var(--tg-tinta)}
.tg-cap img{width:100%;height:auto;border-radius:6px}
/* preguntas */
body.l-toga #faq{padding:0 0 clamp(30px,3vw,50px)}
body.l-toga #faq .wrap{max-width:none;padding:0}
body.l-toga #faq .faq-l{background:#FFFFFF;border-radius:16px;padding:clamp(16px,2.5vw,36px);counter-reset:tgq}
body.l-toga #faq h2{font-size:clamp(34px,3.35vw,48px);line-height:1.05;letter-spacing:-.02em;color:var(--tg-vivo);margin:0 0 clamp(30px,4vw,60px)}
body.l-toga #faq details{counter-increment:tgq;border:0;border-top:1px solid #E3EAEC;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-toga #faq summary{display:grid;grid-template-columns:2.4ch minmax(0,1fr) auto;gap:20px;align-items:center;min-height:46px;padding:10px 0;font:400 clamp(15px,1.2vw,17px)/1.3 'Inter Tight',sans-serif;color:var(--tg-tinta);cursor:pointer;list-style:none}
body.l-toga #faq summary::-webkit-details-marker{display:none}
body.l-toga #faq summary::before{content:counter(tgq,decimal-leading-zero);opacity:.7}
body.l-toga #faq summary::after{content:"+";font-size:20px;transition:transform .25s}
body.l-toga #faq details[open] summary::after{transform:rotate(45deg)}
body.l-toga #faq details p{font:400 clamp(15px,1.2vw,17px)/1.4 'Inter Tight',sans-serif;color:#2A1A18;margin:0;padding:0 0 18px calc(2.4ch + 20px);max-width:52em}
/* equipo y video */
body.l-toga .g-eq img{border-radius:8px}
body.l-toga .video{border-radius:12px}
/* pie */
.tg-contacto{padding:clamp(60px,7vw,110px) clamp(4px,1.5vw,24px) 0}
.tg-ct-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:clamp(30px,4vw,60px)}
.tg-ct-g p{display:grid;grid-template-columns:2.4ch minmax(0,1fr);gap:20px;margin:0 0 14px;font:400 clamp(16px,1.35vw,19px)/1.3 'Inter Tight',sans-serif}
.tg-ct-g b{font-weight:400;opacity:.7}
.tg-ct-g span{overflow-wrap:anywhere}
.tg-ct-g a{color:var(--tg-tinta);text-decoration:none}
.tg-ct-g a:hover{text-decoration:underline}
.tg-ct-g p.tg-ct-liga{display:block;justify-self:end}
.tg-nombre.pie{margin-top:clamp(60px,9vw,140px);margin-bottom:0}
body.l-toga .tg-pie{margin:0;border:0;background:none;color:var(--tg-tinta);padding:18px calc(var(--tg-borde) + clamp(4px,1.5vw,24px)) 90px;text-align:right}
.tg-pie p{margin:0;font:400 13px/1.4 'Inter Tight',sans-serif;opacity:.8}
body.l-toga .tg-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-toga .wa{background:var(--tg-vino)}
@media (prefers-reduced-motion:reduce){body.l-toga .tg-menu,.tg-galeria img,body.l-toga #faq summary::after{transition:none}}
@media (max-width:1000px){
  .tg-hero-g{grid-template-columns:minmax(0,3fr) auto}
  .tg-nav-hero{grid-column:2}
  .tg-ciudad{display:none}
  .tg-sobre-g{grid-template-columns:minmax(0,1fr)}
  .tg-galeria.c4 figure{flex-basis:calc(50% - 12px)}
  .tg-ct-g{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .tg-ct-g p.tg-ct-liga{justify-self:start}
}
@media (max-width:760px){
  body.tg-arriba .tg-menu:not([open]){opacity:1;pointer-events:auto}
  .tg-donde,.tg-m-txt{display:none}
  .tg-m-cel{display:grid;place-items:center;width:44px;height:44px}
  .tg-menu summary{border-radius:50%;padding:0;min-height:44px}
  body.l-toga .tg-menu{top:calc(var(--tg-borde) + 6px);right:calc(var(--tg-borde) + 6px)}
  .tg-hero-tj{min-height:0}
  .tg-hero-g{grid-template-columns:minmax(0,1fr)}
  .tg-hero-txt{padding-right:46px}
  .tg-nav-hero,.tg-ciudad{display:none}
  .tg-sv-cab,.tg-fila{grid-template-columns:minmax(0,1fr)}
  .tg-sv-cab{padding-bottom:40px}
  .tg-fila{position:relative;top:auto;min-height:0;gap:0;padding-bottom:26px}
  .tg-fila-c{grid-column:1;padding-top:4px}
  .tg-galeria.c3 figure,.tg-galeria.c4 figure{flex-basis:calc(50% - 12px)}
  .tg-tjs,.tg-tjs.n3,.tg-ops,.tg-ops.n2,.tg-ct-g{grid-template-columns:minmax(0,1fr)}
  .tg-tjs li{min-height:0}
  .tg-tj-fila figure{width:58%}
  .tg-op{min-height:0}
  body.l-toga .tg-visual{height:62vw}
}
`;
