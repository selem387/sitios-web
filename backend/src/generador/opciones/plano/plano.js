// Opción BV "Plano" (8-dic-2026). Única referencia: gavinmaddock.com (estudio de diseño y arquitectura residencial,
// Ciudad del Cabo y Noosa).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Todo sobre gris carbón (#2B2B2B) con letra blanca y gris (#B9B9B9) en Inter muy delgada (200–300); botones de
//    contorno blanco tenue, sin relleno, con flecha.
// 2. Barra transparente sobre la foto: el logotipo en mayúsculas anchas a la izquierda y tres rayas a la derecha (también
//    en computadora), que abren el menú.
// 3. Portada: una foto de interior o de casa a pantalla completa, sin texto.
// 4. Un párrafo centrado, gris y delgado, que presenta al estudio, con "Learn More →".
// 5. Proyectos en una fila que se desliza: fotos verticales con el nombre en mayúsculas y el lugar en gris debajo;
//    "View More" arriba a la derecha.
// 6. Invitación centrada grande y delgada con las últimas palabras en blanco y peso normal; "Get In Touch".
// 7. Pie: el menú repartido a lo ancho, el logotipo enorme de borde a borde y una foto a todo lo ancho; © abajo.
// Letra: Inter (la del modelo) y, para el logotipo de mayúsculas anchas, Michroma.
// El color de la marca, aclarado, solo en las palabras resaltadas, la línea del menú y los detalles.
//
// Técnica: CSS nativo; un script corto abre y cierra el menú a pantalla completa, pone fondo a la barra al bajar y mueve
// la fila de proyectos con sus flechas.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BV = { titulos: 'Inter', cuerpo: 'Inter', ui: 'Inter', estilo: 'minimalista' };
export const URL_FUENTES_BV = 'https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400&family=Michroma&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 33 3615 2290 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const CONECTOR = /^(a|al|con|de|del|el|en|la|las|lo|los|para|por|sin|su|sus|tu|tus|un|una|y|o|e|que|nuestro|nuestra|nuestros|nuestras)$/i;

/** Resalta las últimas palabras como el modelo ("…with Our Bespoke **Design Solutions**"): las dos últimas, o tres si
 *  la primera de ellas sería un conector. */
export function resaltar(t) {
  const ps = String(t || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 4) return esc(ps.join(' '));
  let k = ps.length - 2;
  while (k > 1 && CONECTOR.test(ps[k - 1])) k--;
  return `${esc(ps.slice(0, k).join(' '))} <b>${esc(ps.slice(k).join(' '))}</b>`;
}

/** Primera oración (sin cortar en "Arq.", "Ing.", "Dr." y otras abreviaturas); vacío si pasa de 160 caracteres. */
export function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$|[.!?](?=\n)/g;
  let m;
  while ((m = re.exec(t))) {
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Mtro|Mtra|Prof|C|No|Av|Col)$/i.test(t.slice(0, m.index))) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 160 && !o.includes('\n\n') ? o : '';
  }
  return t.length <= 160 && !t.includes('\n') ? t : '';
}

const FLECHA = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
const boton = (attrs, texto) => `<a class="pn-boton"${attrs}><span>${esc(texto)}</span>${FLECHA}</a>`;

/** El logotipo de mayúsculas anchas (las palabras en renglones de hasta 12 letras si es enorme). */
export function marcaPlano({ logoHTML, nombre, enorme = false }) {
  if (!enorme && /<img/.test(logoHTML || '')) return `<span class="pn-marca con-logo">${logoHTML}</span>`;
  const n = String(nombre || '').toUpperCase().trim();
  if (!enorme) return `<span class="pn-marca"><b>${esc(n)}</b></span>`;
  const lineas = [];
  for (const p of n.split(/\s+/).filter(Boolean)) {
    const u = lineas[lineas.length - 1];
    if (u && `${u} ${p}`.length <= 12) lineas[lineas.length - 1] = `${u} ${p}`; else lineas.push(p);
  }
  const largo = Math.max(4, ...lineas.map((l) => [...l].length));
  return `<p class="pn-enorme" style="--n:${largo}" aria-hidden="true">${lineas.map((l) => `<span>${esc(l)}</span>`).join('')}</p>`;
}

/** Portada: la foto a pantalla completa, sin texto (el nombre queda para lectores de pantalla). */
export function portadaPlano({ nombre, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="pn-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="pn-hero-foto">${img(foto, { eager: true })}</figure>` : `<p class="pn-hero-nombre">${esc(nombre)}</p>`}<a class="pn-bajar" href="#presentacion" aria-label="Bajar"><span></span></a></section>`;
}

/** El párrafo centrado, gris y delgado que presenta al estudio (el titular en blanco al inicio) y el botón. */
export function presentacionPlano({ titular, subtitulo, wa, cta, otro }) {
  return `<section class="pn-intro" id="presentacion"><div class="pn-in"><h1><span>${esc(titular)}</span>${subtitulo ? ` ${esc(subtitulo)}` : ''}</h1><p class="pn-bots">${otro ? boton(` href="${esc(otro.href)}"`, otro.texto) : boton(wa, cta)}</p></div></section>`;
}

/** Proyectos: la fila que se desliza con fotos verticales, el nombre en mayúsculas y el lugar en gris. */
export function trabajoPlano({ titulo, fotos, img, waFoto, lugar }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x, k) => `<figure><a${waFoto(x)}>${img(x)}</a><figcaption><b>${esc(x.tipo === 'foto_producto' && x.nombre ? x.nombre : `${titulo} ${String(k + 1).padStart(2, '0')}`)}</b>${lugar ? `<span>${esc(lugar)}</span>` : ''}</figcaption></figure>`).join('');
  const flechas = fotos.length > 2 ? `<span class="pn-flechas"><button type="button" class="pn-fl" data-dir="-1" aria-label="Anterior">${FLECHA}</button><button type="button" class="pn-fl" data-dir="1" aria-label="Siguiente">${FLECHA}</button></span>` : '';
  return `<section class="pn-trabajo" id="trabajo"><div class="pn-in pn-cab"><h2>${esc(titulo)}</h2>${flechas}</div><div class="pn-fila" tabindex="0">${figs}</div></section>`;
}

/** Servicios: renglones delgados con el número, el nombre grande y el detalle en gris. */
export function serviciosPlano({ titulo, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><span class="pn-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(g.nombre)}</h3><div>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="pn-precio">${esc(precio)}</p>` : ''}<a class="pn-liga"${waFoto({ nombre: g.nombre })}>Preguntar ${FLECHA}</a></div></li>`;
  }).join('');
  return `<section class="pn-sv" id="servicios"><div class="pn-in"><h2>${esc(titulo)}</h2><ol class="pn-lista">${lis}</ol></div></section>`;
}

/** Quiénes somos: la foto a la izquierda y el texto delgado a la derecha, con la firma. */
export function sobrePlano({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  return `<section class="pn-sobre" id="sobre"><div class="pn-in pn-sobre-g${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto)}</figure>` : ''}<div><h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'pn-p')}${firma ? `<p class="pn-firma">${esc(firma)}</p>` : ''}</div></div></section>`;
}

/** Opiniones: citas grandes y delgadas en columnas, con el nombre en mayúsculas. */
export function resenasPlano({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="pn-op"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="pn-op pn-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="pn-res" id="resenas"><div class="pn-in"><h2>${esc(titulo)}</h2><div class="pn-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Proceso: columnas con el número delgado y una línea arriba. */
export function procesoPlano({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="pn-num">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="pn-proceso" id="proceso"><div class="pn-in"><h2>${esc(titulo)}</h2><ol class="pn-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** La invitación centrada, grande y delgada, con las últimas palabras resaltadas y el botón. */
export function llamadoPlano({ frase, wa, cta }) {
  if (!frase) return '';
  return `<section class="pn-llamado"><div class="pn-in"><p class="pn-frase">${resaltar(frase)}</p><p class="pn-bots">${boton(wa, cta)}</p></div></section>`;
}

/** Pie (con id de contacto): el menú a lo ancho (se llena en final()), el logotipo enorme, los datos y una foto. */
export function contactoPlano({ titulo, nombre, dir, horario, tel, wa, email, foto, img }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [tel ? `<p><span>Teléfono</span><a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p><span>Correo</span><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', dir ? `<p><span>Estudio</span><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '', horario ? `<p><span>Horario</span>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''].join('');
  return `<section class="pn-contacto" id="contacto"><div class="pn-in"><nav class="pn-pie-nav" aria-label="Secciones"></nav>${marcaPlano({ nombre, enorme: true })}<h2 class="pn-sr">${esc(titulo)}</h2>${datos ? `<div class="pn-datos">${datos}</div>` : ''}</div>${foto ? `<figure class="pn-pie-foto">${img(foto)}</figure>` : ''}</section>`;
}

/** Barra transparente: el logotipo y las tres rayas, que abren el menú a pantalla completa. */
export function barraPlano({ marca, navs, wa, cta }) {
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra pn-barra"><div class="pn-barra-in"><a class="pn-logo" href="#inicio">${marca}</a><details class="pn-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="pn-panel">${links}${boton(` ${wa.trim()}`, cta)}</nav></details></div></header>`;
}

export const JS_PLANO = `<script>(()=>{const b=document.querySelector('.pn-barra');if(b){const m=b.querySelector('.pn-menu');const cerrar=()=>{m.open=false};m.querySelectorAll('.pn-panel a').forEach(a=>a.addEventListener('click',cerrar));addEventListener('keydown',e=>{if(e.key==='Escape')cerrar()});m.addEventListener('toggle',()=>document.body.classList.toggle('pn-abierto',m.open));
const ver=()=>b.classList.toggle('llena',scrollY>40);addEventListener('scroll',ver,{passive:true});ver()}
const q=matchMedia('(prefers-reduced-motion: reduce)').matches;document.querySelectorAll('.pn-trabajo').forEach(s=>{const f=s.querySelector('.pn-fila');s.querySelectorAll('.pn-fl').forEach(x=>x.addEventListener('click',()=>{const w=f.querySelector('figure');const d=(w?w.getBoundingClientRect().width+20:f.clientWidth*.5)*(+x.dataset.dir);f.scrollBy({left:d,behavior:q?'auto':'smooth'})}))})})();</script>`;

export function retocarPlano(html, o) {
  const pie = [['inicio', 'Inicio'], ...o.navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraPlano(o))
    .replace('<nav class="pn-pie-nav" aria-label="Secciones"></nav>', () => `<nav class="pn-pie-nav" aria-label="Secciones">${pie}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="pn-pie"><div class="pn-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_PLANO = `
body.l-plano{--pn-fondo:#2B2B2B;--pn-gris:#B9B9B9;--pn-linea:rgba(255,255,255,.14);--pn-acento:var(--banda);background:var(--pn-fondo);color:#FFFFFF;font-family:'Inter',system-ui,sans-serif;font-weight:200;font-size:15px;line-height:1.5}
body.l-plano h1,body.l-plano h2,body.l-plano h3{font-family:'Inter',system-ui,sans-serif;font-weight:200;letter-spacing:-.01em;text-transform:none;color:#FFFFFF;line-height:1.25}
body.l-plano img,body.l-plano figure{border-radius:0}
.pn-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,1.4vw,24px)}
.pn-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.pn-boton{display:inline-flex;align-items:center;gap:14px;min-height:48px;padding:12px 30px;border:1px solid rgba(255,255,255,.2);border-radius:2px;color:#FFFFFF!important;font:200 16px/1.2 'Inter',sans-serif;text-decoration:none!important;transition:border-color .3s,background-color .3s}
.pn-boton:hover{border-color:var(--pn-acento);background:rgba(255,255,255,.04)}
.pn-boton svg{transition:transform .3s}
.pn-boton:hover svg{transform:translateX(4px)}
.pn-bots{margin:0;display:flex;justify-content:center;flex-wrap:wrap;gap:10px}
.pn-liga{display:inline-flex;align-items:center;gap:8px;color:#FFFFFF;text-decoration:none;font:300 14px/1.4 'Inter',sans-serif;border-bottom:1px solid var(--pn-acento);padding:4px 0}
.pn-num{font:300 13px/1 'Inter',sans-serif;color:var(--pn-acento);letter-spacing:.04em}
/* barra */
body.l-plano .pn-barra{position:fixed;top:0;left:0;right:0;z-index:50;background:transparent;backdrop-filter:none;border:0;box-shadow:none;transition:background-color .35s}
body.l-plano .pn-barra.llena{background:rgba(43,43,43,.94)}
.pn-barra-in{display:flex;align-items:center;justify-content:space-between;gap:20px;height:60px;padding:0 clamp(16px,1.4vw,24px);max-width:1440px;margin:0 auto}
.pn-logo{position:relative;z-index:2;min-width:0;color:#FFFFFF;text-decoration:none}
.pn-marca{display:block;min-width:0}
.pn-marca b{display:block;font:400 clamp(15px,1.25vw,18px)/1 'Michroma',sans-serif;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pn-marca .logo{height:36px;width:auto;max-width:200px}
body.l-plano .pn-menu{position:static;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.pn-menu summary{position:relative;z-index:2;list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 11px}
.pn-menu summary::-webkit-details-marker{display:none}
body.l-plano .pn-menu summary::after{display:none}
.pn-menu summary span{display:block;height:1px;background:#FFFFFF;transition:transform .3s,opacity .3s}
.pn-menu[open] summary span:nth-child(1){transform:translateY(6px) rotate(45deg)}
.pn-menu[open] summary span:nth-child(2){opacity:0}
.pn-menu[open] summary span:nth-child(3){transform:translateY(-6px) rotate(-45deg)}
body.l-plano .pn-barra .pn-panel{position:fixed;inset:0;z-index:1;background:#232323;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:90px clamp(16px,6vw,110px) 60px;overflow-y:auto}
body.l-plano .pn-panel a:not(.pn-boton){font:200 clamp(34px,5vw,72px)/1.15 'Inter',sans-serif;letter-spacing:-.02em;color:#FFFFFF;text-decoration:none;padding:4px 0}
body.l-plano .pn-panel a:not(.pn-boton):hover{color:var(--pn-acento)}
.pn-panel .pn-boton{margin-top:30px}
body.pn-abierto{overflow:hidden}
/* portada */
.pn-hero{position:relative;height:100vh;height:100svh;min-height:520px;background:#1F1F1F;overflow:hidden}
body.l-plano .pn-hero-foto{position:absolute;inset:0;margin:0}
.pn-hero-foto img{width:100%;height:100%;object-fit:cover}
.pn-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.35),transparent 22%,transparent 75%,rgba(0,0,0,.3))}
.pn-hero.sin-foto{display:grid;place-items:center}
.pn-hero-nombre{font:400 clamp(28px,5vw,64px)/1 'Michroma',sans-serif;margin:0;padding:0 16px;text-align:center}
.pn-bajar{position:absolute;left:50%;bottom:24px;width:44px;height:44px;margin-left:-22px;display:grid;place-items:center}
.pn-bajar span{width:1px;height:34px;background:linear-gradient(#FFFFFF,transparent)}
/* presentación */
.pn-intro{padding:clamp(80px,8vw,130px) 0 clamp(70px,7vw,110px)}
body.l-plano .pn-intro h1{max-width:30em;margin:0 auto 46px;text-align:center;font:200 clamp(17px,1.4vw,20px)/1.8 'Inter',sans-serif;color:var(--pn-gris);letter-spacing:0}
.pn-intro h1 span{color:#FFFFFF;font-weight:300}
/* proyectos */
.pn-trabajo{padding:0 0 clamp(80px,8vw,130px)}
.pn-cab{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:20px}
body.l-plano .pn-cab h2{font-size:18px;margin:0}
.pn-flechas{display:flex;gap:6px}
.pn-fl{display:grid;place-items:center;width:44px;height:44px;border:1px solid rgba(255,255,255,.2);border-radius:2px;background:none;color:#FFFFFF;cursor:pointer}
.pn-fl:hover{border-color:var(--pn-acento)}
.pn-fl[data-dir="-1"] svg{transform:rotate(180deg)}
.pn-fila{display:flex;gap:20px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:clamp(16px,1.4vw,24px);padding:0 clamp(16px,1.4vw,24px) 6px;scrollbar-width:none}
.pn-fila::-webkit-scrollbar{display:none}
body.l-plano .pn-fila figure{flex:0 0 clamp(250px,24vw,350px);margin:0;scroll-snap-align:start}
.pn-fila a{display:block;overflow:hidden}
.pn-fila img{width:100%;aspect-ratio:7/9;object-fit:cover;transition:transform .8s}
.pn-fila a:hover img{transform:scale(1.04)}
.pn-fila figcaption{text-align:center;padding-top:20px}
.pn-fila figcaption b{display:block;font:300 16px/1.4 'Inter',sans-serif;text-transform:uppercase}
.pn-fila figcaption span{display:block;font:200 15px/1.4 'Inter',sans-serif;color:var(--pn-gris)}
/* servicios */
.pn-sv{padding:0 0 clamp(80px,8vw,130px)}
body.l-plano .pn-sv h2,body.l-plano .pn-sobre h2,body.l-plano .pn-res h2,body.l-plano .pn-proceso h2,body.l-plano #faq h2{font-size:clamp(28px,2.6vw,38px);margin:0 0 clamp(30px,3vw,50px)}
.pn-lista{list-style:none;margin:0;padding:0;border-top:1px solid var(--pn-linea)}
.pn-lista li{display:grid;grid-template-columns:60px minmax(0,1.2fr) minmax(0,1fr);gap:20px;align-items:baseline;padding:26px 0;border-bottom:1px solid var(--pn-linea)}
body.l-plano .pn-lista h3{font-size:clamp(22px,2vw,30px);margin:0}
.pn-lista p{font:200 15px/1.6 'Inter',sans-serif;color:var(--pn-gris);margin:0 0 10px}
.pn-lista p.pn-precio{color:#FFFFFF;font-weight:300}
/* sobre */
.pn-sobre{padding:0 0 clamp(80px,8vw,130px)}
.pn-sobre-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,90px);align-items:center}
.pn-sobre-g.sin-foto{grid-template-columns:minmax(0,1fr);max-width:900px}
body.l-plano .pn-sobre figure{margin:0;overflow:hidden}
.pn-sobre img{width:100%;aspect-ratio:4/5;object-fit:cover}
.pn-p{font:200 clamp(16px,1.25vw,18px)/1.8 'Inter',sans-serif;color:var(--pn-gris);margin:0 0 1em;max-width:36em}
.pn-firma{font:300 14px/1.4 'Inter',sans-serif;text-transform:uppercase;letter-spacing:.06em;margin:24px 0 0}
/* opiniones */
.pn-res{padding:0 0 clamp(80px,8vw,130px)}
.pn-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,3vw,50px)}
.pn-ops.n1{grid-template-columns:minmax(0,1fr);max-width:860px}.pn-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-plano .pn-op{margin:0;padding:24px 0 0;background:none;border:0;border-top:1px solid var(--pn-linea);border-radius:0;box-shadow:none}
body.l-plano .pn-op p{font:200 clamp(19px,1.6vw,24px)/1.45 'Inter',sans-serif;color:#FFFFFF;margin:0 0 20px}
body.l-plano .pn-op cite{font:300 13px/1.4 'Inter',sans-serif;font-style:normal;text-transform:uppercase;letter-spacing:.06em;color:var(--pn-gris)}
.pn-cap img{width:100%;height:auto}
/* proceso */
.pn-proceso{padding:0 0 clamp(80px,8vw,130px)}
.pn-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(24px,3vw,40px)}
.pn-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.pn-pasos li{border-top:1px solid var(--pn-linea);padding-top:20px}
body.l-plano .pn-pasos h3{font-size:22px;margin:16px 0 10px}
.pn-pasos p{font:200 15px/1.6 'Inter',sans-serif;color:var(--pn-gris);margin:0}
/* preguntas */
body.l-plano #faq{padding:0 0 clamp(80px,8vw,130px)}
body.l-plano #faq .wrap{max-width:1440px;padding:0 clamp(16px,1.4vw,24px)}
body.l-plano #faq details{border:0;border-bottom:1px solid var(--pn-linea);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-plano #faq details:first-of-type{border-top:1px solid var(--pn-linea)}
body.l-plano #faq summary{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:22px 0;font:200 clamp(18px,1.5vw,22px)/1.4 'Inter',sans-serif;color:#FFFFFF;cursor:pointer;list-style:none}
body.l-plano #faq summary::-webkit-details-marker{display:none}
body.l-plano #faq summary::after{content:"+";font:200 26px/1 'Inter',sans-serif;color:var(--pn-acento);transition:transform .3s}
body.l-plano #faq details[open] summary::after{transform:rotate(45deg)}
body.l-plano #faq details p{font:200 15px/1.7 'Inter',sans-serif;color:var(--pn-gris);margin:0;padding:0 0 22px;max-width:46em}
/* invitación */
.pn-llamado{padding:clamp(60px,7vw,120px) 0 clamp(90px,9vw,150px)}
.pn-frase{max-width:17em;margin:0 auto 50px;text-align:center;font:200 clamp(30px,3.3vw,48px)/1.35 'Inter',sans-serif;color:var(--pn-gris);letter-spacing:-.01em}
.pn-frase b{font-weight:300;color:var(--pn-acento)}
/* equipo y video */
body.l-plano .g-eq img,body.l-plano .video{border-radius:0}
/* pie */
.pn-contacto{padding:0}
.pn-pie-nav{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:0 0 10px}
body.l-plano .pn-pie-nav a{font:300 15px/1.4 'Inter',sans-serif;color:#FFFFFF;text-decoration:none;padding:6px 0;border-bottom:1px solid transparent}
body.l-plano .pn-pie-nav a:hover{border-bottom-color:var(--pn-acento)}
.pn-enorme{margin:0 0 clamp(30px,3vw,50px);display:flex;flex-direction:column;font:400 min(220px,calc((min(100vw,1440px) - 2 * clamp(16px,1.4vw,24px)) / (var(--n) * .95)))/1.05 'Michroma',sans-serif;letter-spacing:-.04em;color:#FFFFFF;white-space:nowrap}
.pn-datos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;padding:0 0 clamp(40px,4vw,60px)}
.pn-datos p{margin:0;font:200 15px/1.6 'Inter',sans-serif;color:#FFFFFF;overflow-wrap:anywhere}
.pn-datos span{display:block;color:var(--pn-gris);font-size:13px;margin-bottom:4px}
.pn-datos a{color:#FFFFFF;text-decoration:none}
.pn-datos a:hover{text-decoration:underline;text-decoration-color:var(--pn-acento)}
body.l-plano .pn-pie-foto{margin:0;height:clamp(260px,34vw,520px);overflow:hidden}
.pn-pie-foto img{width:100%;height:100%;object-fit:cover}
body.l-plano .pn-pie{margin:0;border:0;background:var(--pn-fondo);color:var(--pn-gris);padding:18px 0 90px;text-align:left}
.pn-pie p{margin:0;font:200 13px/1.5 'Inter',sans-serif}
body.l-plano .pn-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-plano .wa{background:#1F1F1F;border:1px solid rgba(255,255,255,.2)}
@media (prefers-reduced-motion:reduce){body.l-plano .pn-barra,.pn-boton,.pn-boton svg,.pn-fila img,.pn-menu summary span,body.l-plano #faq summary::after{transition:none}}
@media (max-width:900px){
  .pn-lista li{grid-template-columns:44px minmax(0,1fr)}
  .pn-lista li>div{grid-column:2}
  .pn-sobre-g,.pn-ops,.pn-ops.n2,.pn-pasos,.pn-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .pn-datos{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pn-sobre img{aspect-ratio:4/3}
}
@media (max-width:560px){
  body.l-plano .pn-fila figure{flex-basis:80%}
  .pn-datos{grid-template-columns:minmax(0,1fr)}
  .pn-pie-nav{justify-content:space-between}
  body.l-plano .pn-intro h1{text-align:center}
}
`;
