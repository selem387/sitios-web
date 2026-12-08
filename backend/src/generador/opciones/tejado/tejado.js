// Opción BA "Tejado" (8-dic-2026). Única referencia: www.carterroofing.com.au (techadores y revestimientos, Perth).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Barra transparente sobre la foto de portada: logo en caja roja con una casita, menú blanco chico, botón rojo y
//    botón con borde blanco.
// 2. Portada: foto a todo lo ancho (620 px), titular blanco de 56 px en dos renglones, texto y los dos botones.
// 3. Banda roja (#EB1326) con una frase en mayúsculas, letra delgada y espaciada.
// 4. "Our Services": titular centrado con la segunda palabra en rojo; fotos en dos columnas con esquinas de 4 px y el
//    nombre debajo en mayúsculas chicas y espaciadas.
// 5. Bloque carbón (#212224): foto a la izquierda y a la derecha un titular en dos tonos (rojo y blanco), texto y botón.
// 6. Banda roja "Products We Work With": titular con raya blanca y lista en tres columnas con un ícono de casita.
// 7. "LET'S WORK TOGETHER": mayúsculas gruesas de 60 px, la segunda parte en rojo, botón rojo y botón con borde.
// 8. Preguntas: renglón chico espaciado ("You ask. We answer."), titular rojo y renglones con "+" separados por línea.
// 9. Reseña grande centrada sobre una foto oscurecida, con flechas, y el nombre en mayúsculas espaciadas.
// 10. Pie rojo: casita, columnas de ligas y redes, línea legal.
// Letra: Gill Sans (no está en Google; se usa Cabin, de la misma familia humanista) y Roboto delgada (la del modelo).
//
// Técnica: CSS nativo; un script corto mueve las reseñas con las flechas y cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BA = { titulos: 'Cabin', cuerpo: 'Roboto', ui: 'Cabin', estilo: 'moderno' };
export const URL_FUENTES_BA = 'https://fonts.googleapis.com/css2?family=Cabin:wght@400;500;600;700&family=Roboto:wght@300;400;500&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const CONECTOR = /^(a|al|con|de|del|el|en|la|las|los|para|por|sin|tu|tus|su|sus|un|una|y|e|o|que|tan|muy|más|mas)$/i;

/** Titular en dos tonos: por el primer punto (si lo hay); si no, la segunda mitad. Nunca deja un conector al final de la primera parte. */
export function partir(texto) {
  const s = String(texto || '').trim();
  const p = s.match(/^(.+?[.:;])\s+(.+)$/);
  if (p) return [p[1], p[2]];
  const ps = s.split(/\s+/);
  if (ps.length < 2) return ['', s];
  let k = Math.ceil(ps.length / 2);
  while (k > 1 && CONECTOR.test(ps[k - 1])) k--;
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

const CASITA = '<svg class="te-casa" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h18v18H3z" fill="currentColor"/><path d="M6.5 12.2 12 7.5l5.5 4.7V17h-3.6v-3.2h-3.8V17H6.5z" fill="var(--te-casa-fondo,#E3122A)"/><path d="M14.6 6.6h1.6v2.6" fill="none" stroke="var(--te-casa-fondo,#E3122A)" stroke-width="1.2"/></svg>';
const FLECHA_I = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const FLECHA_D = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

/** Portada: foto a todo lo ancho, titular blanco, texto y dos botones; abajo la banda roja con la frase en mayúsculas. */
export function portadaTejado({ titular, subtitulo, foto, img, enPortada, wa, cta, tel, frase }) {
  if (foto?.url) enPortada.add(foto.url);
  const [a, b] = partir(titular);
  const h1 = a ? `${esc(a)}<br>${esc(b)}` : esc(b);
  const botones = `<p class="te-bots"><a class="te-boton rojo"${wa}>${esc(cta)}</a>${tel ? `<a class="te-boton linea"${wa}>Llámanos: ${esc(telefono(tel))}</a>` : '<a class="te-boton linea" href="#contacto">Contacto</a>'}</p>`;
  const banda = frase ? `<section class="te-frase"><div class="te-in"><p>${esc(frase)}</p></div></section>` : '';
  return `<section class="te-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="te-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="te-in"><div class="te-hero-txt"><h1>${h1}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}${botones}</div></div></section>${banda}`;
}

/** Titular centrado con la segunda parte en el color de la marca ("Our Services"). */
const dosTonos = (titulo) => { const [a, b] = partir(titulo); return a ? `${esc(a)} <em>${esc(b)}</em>` : `<em>${esc(b)}</em>`; };

/** Trabajos: fotos en dos columnas con el nombre debajo en mayúsculas chicas y espaciadas. */
export function trabajoTejado({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="te-ft">${img(x)}${nom ? `<figcaption><a${waFoto(x)}>${esc(nom)}</a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="te-trabajo" id="trabajo"><div class="te-in"><h2 class="te-centro">${dosTonos(titulo)}</h2><div class="te-fts${fotos.length === 1 ? ' una' : ''}">${figs}</div></div></section>`;
}

/** Bloque carbón: foto a la izquierda; titular en dos tonos, texto, firma y botón a la derecha. */
export function sobreTejado({ titulo, texto, firma, foto, img, wa, cta }) {
  if (!texto) return '';
  const [a, b] = partir(titulo);
  const dos = /[.:;]$/.test(a);
  return `<section class="te-sobre${foto ? '' : ' sin-foto'}" id="sobre">${foto ? `<figure class="te-sobre-foto">${img(foto)}</figure>` : ''}<div class="te-sobre-txt"><h2>${a ? `<em>${esc(a)}</em>${dos ? '<br>' : ' '}` : ''}${esc(b)}</h2>${parrafosHTML(texto, 'te-p')}${firma ? `<p class="te-firma">${esc(firma)}</p>` : ''}<p><a class="te-boton rojo"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Banda roja de servicios: titular con raya blanca y lista en columnas con la casita. */
export function serviciosTejado({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><a${waFoto({ nombre: g.nombre })}>${CASITA}<span><b>${esc(g.nombre)}</b>${det ? `<small>${esc(det)}</small>` : ''}${precio ? `<small class="te-precio">${esc(precio)}</small>` : ''}</span></a></li>`;
  }).join('');
  return `<section class="te-sv" id="servicios"><div class="te-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="te-sv-txt">${esc(texto)}</p>` : ''}<ul class="te-sv-lista">${lis}</ul></div></section>`;
}

/** Pasos: número rojo delgado, titular y texto en columnas separadas por una línea. */
export function procesoTejado({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><i>${String(k + 1).padStart(2, '0')}</i><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="te-proceso" id="proceso"><div class="te-in"><h2 class="te-centro">${dosTonos(titulo)}</h2><ol class="te-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** "Trabajemos juntos": mayúsculas gruesas en dos tonos y dos botones. */
export function llamadoTejado({ wa, cta, tel }) {
  return `<section class="te-juntos"><div class="te-in"><h2>Trabajemos <em>juntos</em></h2><p class="te-bots"><a class="te-boton rojo"${wa}>${esc(cta)}</a>${tel ? `<a class="te-boton linea-roja"${wa}>${esc(telefono(tel))}</a>` : ''}</p></div></section>`;
}

/** Reseñas: una grande centrada sobre la foto oscurecida, con flechas; el nombre en mayúsculas espaciadas. */
export function resenasTejado({ titulo, testimonios, capturas, foto, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x, k) => `<blockquote class="te-res-uno" id="te-r${k}"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const flechas = testimonios.length > 1 ? `<button class="te-res-fl ant" type="button" aria-label="Reseña anterior">${FLECHA_I}</button><button class="te-res-fl sig" type="button" aria-label="Reseña siguiente">${FLECHA_D}</button>` : '';
  const caps = capturas.length ? `<div class="te-in"><div class="te-caps">${capturas.map((x) => `<figure>${img(x)}</figure>`).join('')}</div></div>` : '';
  const banda = testimonios.length ? `<div class="te-res-banda${foto ? '' : ' sin-foto'}">${foto ? `<figure class="te-res-foto">${img(foto)}</figure>` : ''}<h2 class="te-oculto">${esc(titulo)}</h2><div class="te-res-pista" tabindex="0" aria-label="${esc(titulo)}">${tjs}</div>${flechas}</div>` : `<div class="te-in"><h2 class="te-centro">${dosTonos(titulo)}</h2></div>`;
  return `<section class="te-res" id="resenas">${banda}${caps}</section>`;
}

/** Contacto: renglón chico espaciado, titular rojo y los datos en columnas con línea. */
export function contactoTejado({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const dato = (t, v) => (v ? `<li><small>${esc(t)}</small><span>${v}</span></li>` : '');
  const datos = [
    dato('WhatsApp', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''),
    dato('Dónde', dir ? `${esc(dir)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a>` : ''),
    dato('Zona que atendemos', zona ? esc(zona) : ''),
    dato('Horario', horario ? esc(horario) : ''),
    dato('Correo', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''),
  ].join('');
  return `<section class="te-contacto" id="contacto"><div class="te-in"><p class="te-chico">Estamos para ayudarte</p><h2>${esc(titulo)}</h2>${texto ? `<p class="te-p">${esc(texto)}</p>` : ''}${datos ? `<ul class="te-ct-datos">${datos}</ul>` : ''}<p class="te-bots"><a class="te-boton rojo"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Logo: el del cliente, o la caja roja con la casita y el nombre en mayúsculas (en dos renglones si cabe). */
export function marcaTejado({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="te-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  const k = ps.length > 1 ? Math.ceil(ps.length / 2) : 1;
  const [a, b] = [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
  return `<span class="te-marca"><span class="te-marca-a">${CASITA}${esc(a)}</span>${b ? `<span class="te-marca-b">${esc(b)}</span>` : ''}</span>`;
}

/** Barra sobre la foto: logo, menú, botón rojo y botón con borde; en celular un <details> de tres rayas. */
export function barraTejado({ marca, navs, wa, cta }) {
  const items = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']];
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra te-barra"><div class="in"><a class="te-logo" href="#inicio">${marca}</a><nav class="te-nav">${links}</nav><a class="te-boton rojo chico te-b-cta"${wa}>${esc(cta)}</a><details class="te-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="te-panel">${links}<a class="te-boton rojo"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie rojo: casita y datos; columnas de ligas, servicios y redes; línea legal. */
export function pieTejado({ dentro, navs, servicios, tel, wa, email, dir, redes, nombre }) {
  const col = (t, v) => (v ? `<div><p class="te-pie-t">${esc(t)}</p>${v}</div>` : '');
  const datos = [dir ? `<span>${esc(dir)}</span>` : '', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const sv = servicios.slice(0, 7).map((s) => `<a href="#servicios">${esc(s)}</a>`).join('');
  const ligas = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = [`<a${wa}>WhatsApp</a>`, ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  return `<footer class="te-pie"><div class="te-in"><div class="te-pie-arr"><div class="te-pie-marca">${CASITA}<p class="te-pie-nom">${esc(nombre)}</p><div class="te-pie-datos">${datos}</div></div>${col('Explora', ligas)}${col('Servicios', sv)}${col('Síguenos', rs)}</div><p class="te-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_TEJADO = `<script>(()=>{const m=document.querySelector('.te-menu');if(m){m.querySelectorAll('.te-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const p=document.querySelector('.te-res-pista');if(!p)return;const quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;const ir=d=>{const w=p.clientWidth,n=p.children.length,i=Math.round(p.scrollLeft/w);const j=(i+d+n)%n;p.scrollTo({left:j*w,behavior:quieto?'auto':'smooth'})};
const a=document.querySelector('.te-res-fl.ant'),s=document.querySelector('.te-res-fl.sig');a&&a.addEventListener('click',()=>ir(-1));s&&s.addEventListener('click',()=>ir(1));})();</script>`;

export function retocarTejado(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraTejado(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieTejado({ ...o, dentro }));
}

export const CSS_TEJADO = `
html:has(body.l-tejado){background:var(--te-rojo,#E3122A)}
body.l-tejado{--te-rojo:var(--banda);--te-casa-fondo:var(--banda);--te-carbon:#212224;--te-tinta:#212224;--te-gris:#55585E;--te-linea:#D9D9D9;background:#FFFFFF;color:var(--te-tinta);font-family:var(--fc);font-weight:300;font-size:16px}
body.l-tejado h1,body.l-tejado h2,body.l-tejado h3{font-family:var(--ft);font-weight:500;letter-spacing:0;line-height:1.2;color:var(--te-tinta);text-transform:none}
body.l-tejado h2{font-size:clamp(30px,2.8vw,40px);margin:0 0 clamp(30px,3vw,44px)}
body.l-tejado h2 em{font-style:normal;color:var(--te-rojo)}
body.l-tejado img,body.l-tejado figure{border-radius:0}
.te-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,3.8vw,56px)}
.te-centro{text-align:center}
.te-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.te-casa{width:22px;height:22px;flex:0 0 auto;color:#FFFFFF}
.te-p{font:300 16px/1.6 var(--fc);margin:0 0 14px;max-width:36em}
.te-bots{display:flex;flex-wrap:wrap;gap:14px;margin:0}
.te-boton{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:11px 24px 9px;border-radius:4px;border:1px solid transparent;font:400 16px/1.2 var(--ft);text-decoration:none!important;transition:background-color .2s,color .2s,border-color .2s}
.te-boton.rojo{background:var(--te-rojo);border-color:var(--te-rojo);color:#FFFFFF!important}
.te-boton.rojo:hover{filter:brightness(1.1)}
.te-boton.linea{border-color:#FFFFFF;color:#FFFFFF!important;background:transparent}
.te-boton.linea:hover{background:#FFFFFF;color:var(--te-tinta)!important}
.te-boton.linea-roja{border-color:var(--te-rojo);color:var(--te-rojo)!important;background:transparent}
.te-boton.linea-roja:hover{background:var(--te-rojo);color:#FFFFFF!important}
.te-boton.chico{min-height:36px;padding:8px 18px 6px;font-size:14px}
.te-chico{font:400 11px/1.4 var(--fc);letter-spacing:.22em;text-transform:uppercase;color:var(--te-gris);margin:0 0 6px}
/* barra sobre la foto */
body.l-tejado .te-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;box-shadow:none;backdrop-filter:none}
body.l-tejado .te-barra .in{display:flex;align-items:center;gap:clamp(14px,2vw,26px);height:96px;max-width:1300px;padding:0 clamp(16px,3.8vw,56px)}
.te-logo{text-decoration:none;min-width:0;margin-right:auto}
.te-marca{display:inline-flex;flex-direction:column;align-items:stretch;line-height:1;color:#FFFFFF;border:2px solid #FFFFFF;max-width:min(60vw,280px)}
.te-marca>span{display:flex;align-items:center;gap:6px;padding:4px 8px 3px;font:700 17px/1.1 var(--ft);letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.te-marca-a{background:var(--te-carbon)}
.te-marca-b{background:var(--te-rojo);letter-spacing:.14em!important;justify-content:center}
.te-marca .te-casa{width:16px;height:16px;--te-casa-fondo:var(--te-carbon)}
.te-marca.con-logo{border:0}
.te-marca .logo{height:52px;width:auto}
body.l-tejado .te-nav{display:flex;gap:clamp(12px,1.4vw,20px)}
.te-nav a{font:400 14px/1 var(--ft);color:#FFFFFF;text-decoration:none;white-space:nowrap}
.te-nav a:hover{text-decoration:underline;text-underline-offset:5px}
body.l-tejado .te-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.te-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:5px;width:42px;height:42px;padding:0 9px;cursor:pointer;position:relative;z-index:2}
.te-menu summary::-webkit-details-marker{display:none}
.te-menu summary span{display:block;height:2px;background:#FFFFFF;transition:transform .25s,opacity .25s}
.te-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.te-menu[open] summary span:nth-child(2){opacity:0}
.te-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
body.l-tejado .te-barra .te-panel{position:fixed;left:0;right:0;top:0;padding:100px 20px 30px;background:var(--te-carbon);display:flex;flex-direction:column;gap:0;z-index:1;box-shadow:0 20px 40px rgba(0,0,0,.3)}
.te-panel a:not(.te-boton){font:400 22px/1.2 var(--ft);color:#FFFFFF;text-decoration:none;padding:13px 0;border-bottom:1px solid rgba(255,255,255,.14)}
.te-panel .te-boton{margin-top:22px;align-self:flex-start}
/* portada */
.te-hero{position:relative;min-height:clamp(560px,46vw,680px);display:flex;align-items:center;background:var(--te-carbon);color:#FFFFFF;overflow:hidden}
.te-hero-foto{position:absolute;inset:0;margin:0}
.te-hero-foto img{width:100%;height:100%;object-fit:cover;display:block}
.te-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,16,18,.62) 0%,rgba(15,16,18,.38) 45%,rgba(15,16,18,.08) 75%),linear-gradient(180deg,rgba(15,16,18,.45) 0%,rgba(15,16,18,0) 28%)}
.te-hero .te-in{position:relative;width:100%;padding-top:110px;padding-bottom:60px}
.te-hero-txt{max-width:640px}
body.l-tejado .te-hero h1{font-size:clamp(38px,3.9vw,56px);line-height:1.15;color:#FFFFFF;margin:0 0 18px}
.te-hero-txt>p:not(.te-bots){font:400 clamp(16px,1.25vw,19px)/1.5 var(--ft);color:#FFFFFF;margin:0 0 30px;max-width:30em}
/* banda roja con la frase */
.te-frase{background:var(--te-rojo);color:#FFFFFF;padding:clamp(50px,5.5vw,84px) 0}
.te-frase p{font:400 clamp(18px,1.7vw,24px)/1.5 var(--ft);letter-spacing:.09em;text-transform:uppercase;margin:0;max-width:62em}
/* trabajos en dos columnas */
.te-trabajo{padding:clamp(60px,7vw,100px) 0 clamp(70px,8vw,110px)}
.te-fts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:30px 14px;max-width:1120px;margin:0 auto}
.te-fts.una{grid-template-columns:minmax(0,1fr);max-width:760px}
body.l-tejado .te-ft{margin:0}
body.l-tejado .te-ft img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:4px}
.te-ft figcaption{text-align:center;margin-top:16px}
.te-ft figcaption a{font:500 12px/1.3 var(--ft);letter-spacing:.2em;text-transform:uppercase;color:var(--te-tinta);text-decoration:none}
.te-ft figcaption a:hover{color:var(--te-rojo)}
/* bloque carbón */
.te-sobre{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);background:var(--te-carbon);color:#FFFFFF;min-height:520px}
.te-sobre.sin-foto{grid-template-columns:minmax(0,1fr)}
body.l-tejado .te-sobre-foto{margin:0;position:relative;min-height:320px}
.te-sobre-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.te-sobre-txt{align-self:center;padding:clamp(50px,6vw,90px) clamp(24px,5.5vw,90px)}
.te-sobre.sin-foto .te-sobre-txt{max-width:900px;margin:0 auto}
body.l-tejado .te-sobre h2{color:#FFFFFF;margin:0 0 20px;font-size:clamp(30px,2.8vw,40px)}
.te-sobre .te-p{color:rgba(255,255,255,.9);font-weight:400}
.te-firma{font:500 14px/1.4 var(--ft);letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.75);margin:0 0 24px}
.te-sobre-txt .te-boton{margin-top:10px}
/* banda roja de servicios */
.te-sv{background:var(--te-rojo);color:#FFFFFF;padding:clamp(60px,6vw,86px) 0}
body.l-tejado .te-sv h2{color:#FFFFFF;display:inline-block;padding-bottom:18px;border-bottom:1px solid rgba(255,255,255,.8);min-width:min(100%,430px);margin:0 0 30px}
.te-sv-txt{font:400 16px/1.6 var(--fc);margin:-10px 0 30px;max-width:44em}
.te-sv-lista{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 30px}
.te-sv-lista a{display:flex;align-items:flex-start;gap:16px;padding:12px 10px;color:#FFFFFF;text-decoration:none;border-radius:4px;transition:background-color .2s}
.te-sv-lista a:hover{background:rgba(0,0,0,.08)}
.te-sv-lista .te-casa{width:26px;height:26px;margin-top:-1px}
.te-sv-lista b{display:block;font:400 clamp(18px,1.4vw,20px)/1.3 var(--ft)}
.te-sv-lista small{display:block;font:300 14px/1.5 var(--fc);color:rgba(255,255,255,.92);margin-top:4px}
.te-sv-lista .te-precio{font-weight:500}
/* proceso */
.te-proceso{padding:clamp(70px,8vw,110px) 0 0}
.te-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0}
.te-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.te-pasos li{padding:6px clamp(18px,2.4vw,34px) 10px;border-left:1px solid var(--te-linea)}
.te-pasos li:first-child{border-left:0}
.te-pasos i{display:block;font:300 44px/1 var(--ft);font-style:normal;color:var(--te-rojo);margin-bottom:14px}
body.l-tejado .te-pasos h3{font-size:22px;margin:0 0 8px}
.te-pasos p{font:300 15px/1.6 var(--fc);color:var(--te-gris);margin:0}
/* trabajemos juntos */
.te-juntos{padding:clamp(80px,9vw,120px) 0;border-bottom:1px solid #8A8A8A;text-align:center}
body.l-tejado .te-juntos h2{font:700 clamp(38px,4.2vw,60px)/1.05 var(--ft);text-transform:uppercase;margin:0 0 30px}
.te-juntos .te-bots{justify-content:center}
/* preguntas */
body.l-tejado #faq{padding:clamp(60px,7vw,90px) 0}
body.l-tejado #faq .wrap{max-width:1300px;padding:0 clamp(16px,3.8vw,56px)}
body.l-tejado #faq .faq-l{display:block}
body.l-tejado #faq .faq-l h2{color:var(--te-rojo);font-size:clamp(26px,2.2vw,32px);margin:0 0 20px}
body.l-tejado #faq .faq-l h2::before{content:"Tú preguntas. Nosotros respondemos.";display:block;font:400 11px/1.4 var(--fc);letter-spacing:.22em;text-transform:uppercase;color:var(--te-gris);margin-bottom:6px}
body.l-tejado #faq details{border:0;border-bottom:1px solid var(--te-linea);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-tejado #faq summary{font:400 16px/1.4 var(--ft);color:var(--te-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:18px;padding:18px 0}
body.l-tejado #faq summary::-webkit-details-marker{display:none}
body.l-tejado #faq summary::after{content:"+";flex:0 0 auto;font:300 26px/1 var(--fc);transition:transform .25s}
body.l-tejado #faq details[open] summary::after{transform:rotate(45deg)}
body.l-tejado #faq details p{font:300 15px/1.6 var(--fc);color:var(--te-gris);margin:0 0 18px;max-width:60ch}
/* reseñas sobre la foto */
.te-res-banda{position:relative;background:var(--te-carbon);color:#FFFFFF;min-height:500px;display:flex;align-items:center;overflow:hidden}
.te-res-foto{position:absolute;inset:0;margin:0}
.te-res-foto img{width:100%;height:100%;object-fit:cover}
.te-res-foto::after{content:"";position:absolute;inset:0;background:rgba(15,16,18,.62)}
.te-res-pista{position:relative;display:flex;width:100%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;outline:0}
.te-res-pista::-webkit-scrollbar{display:none}
.te-res-uno{flex:0 0 100%;scroll-snap-align:start;margin:0;background:none;border:0;border-radius:0;box-shadow:none;opacity:1!important;translate:none!important;padding:70px clamp(64px,14vw,220px);text-align:center;box-sizing:border-box}
.te-res-uno p{font:400 clamp(21px,2vw,28px)/1.45 var(--ft);color:#FFFFFF;margin:0 auto 26px;max-width:30em}
.te-res-uno cite{font:400 14px/1.4 var(--ft);font-style:normal;letter-spacing:.3em;text-transform:uppercase;color:rgba(255,255,255,.9)}
.te-res-fl{position:absolute;top:50%;transform:translateY(-50%);z-index:2;background:none;border:0;color:#FFFFFF;cursor:pointer;padding:10px;opacity:.85}
.te-res-fl:hover{opacity:1}
.te-res-fl.ant{left:clamp(4px,3vw,40px)}
.te-res-fl.sig{right:clamp(4px,3vw,40px)}
.te-caps{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:16px;padding:40px 0 0}
.te-caps figure{margin:0}
.te-caps img{width:100%;height:auto;border:1px solid var(--te-linea)}
/* contacto */
.te-contacto{padding:clamp(70px,8vw,100px) 0}
body.l-tejado .te-contacto h2{color:var(--te-rojo);margin-bottom:16px}
.te-contacto .te-p{color:var(--te-gris)}
.te-ct-datos{list-style:none;margin:30px 0 34px;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));border-top:1px solid var(--te-linea)}
.te-ct-datos li{padding:18px 20px 18px 0;border-bottom:1px solid var(--te-linea);display:flex;flex-direction:column;gap:6px}
.te-ct-datos small{font:400 11px/1.4 var(--fc);letter-spacing:.2em;text-transform:uppercase;color:var(--te-gris)}
.te-ct-datos span{font:400 17px/1.45 var(--ft);color:var(--te-tinta)}
.te-ct-datos a{color:var(--te-rojo)}
/* pie rojo */
body.l-tejado .te-pie{margin:0;border:0;background:var(--te-rojo);color:#FFFFFF;padding:clamp(50px,5vw,64px) 0 24px;text-align:left}
.te-pie-arr{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(3,minmax(0,.7fr));gap:30px}
.te-pie-marca .te-casa{width:48px;height:48px}
.te-pie-nom{font:500 22px/1.2 var(--ft);margin:16px 0 0}
.te-pie-datos{display:flex;flex-direction:column;gap:6px;margin-top:14px}
.te-pie-arr>div{display:flex;flex-direction:column;gap:8px}
.te-pie-t{font:500 11px/1.3 var(--ft);letter-spacing:.16em;text-transform:uppercase;margin:0 0 6px;color:#FFFFFF}
body.l-tejado .te-pie-arr a,body.l-tejado .te-pie-datos span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:300 14px/1.5 var(--fc);color:#FFFFFF;text-decoration:none}
body.l-tejado .te-pie-arr a:hover{text-decoration:underline}
.te-pie-legal{margin:clamp(36px,4vw,54px) 0 0;padding-top:18px;border-top:1px solid rgba(255,255,255,.4);font:300 12px/1.5 var(--fc);color:#FFFFFF;text-align:center}
.te-pie-legal a{color:#FFFFFF}
@media (prefers-reduced-motion:reduce){.te-boton,.te-menu summary span,.te-sv-lista a,body.l-tejado #faq summary::after{transition:none}.te-res-pista{scroll-behavior:auto}}
@media (max-width:1120px){
  body.l-tejado .te-nav{display:none}
  body.l-tejado .te-menu{display:block}
  .te-sv-lista{grid-template-columns:repeat(2,minmax(0,1fr))}
  .te-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr));gap:30px 0}
  .te-pasos.n4 li:nth-child(3){border-left:0}
}
@media (max-width:820px){
  body.l-tejado .te-barra .in{height:84px}
  .te-b-cta{display:none}
  .te-hero{min-height:620px;text-align:center}
  .te-hero-foto::after{background:rgba(15,16,18,.5)}
  .te-hero-txt{margin:0 auto}
  .te-hero .te-bots{justify-content:center;flex-direction:column;align-items:center}
  .te-frase{text-align:center}
  .te-fts{grid-template-columns:minmax(0,1fr);gap:26px}
  .te-sobre{grid-template-columns:minmax(0,1fr)}
  body.l-tejado .te-sobre-foto{min-height:0;aspect-ratio:4/3}
  .te-sobre-txt{text-align:center;padding:44px 20px 50px}
  .te-sobre .te-p{margin-left:auto;margin-right:auto}
  .te-sv-lista{grid-template-columns:minmax(0,1fr)}
  .te-pasos,.te-pasos.n4{grid-template-columns:minmax(0,1fr);gap:0}
  .te-pasos li,.te-pasos.n4 li:nth-child(3){border-left:0;border-top:1px solid var(--te-linea);padding:22px 0}
  .te-pasos li:first-child{border-top:0}
  .te-res-banda{min-height:440px}
  .te-res-uno{padding:60px 54px}
  .te-res-fl{padding:4px}
  .te-pie-arr{grid-template-columns:minmax(0,1fr);text-align:center}
  .te-pie-arr>div{align-items:center}
}
@media (max-width:480px){
  .te-boton{white-space:normal;text-align:center}
  .te-marca>span{font-size:15px}
}
`;
