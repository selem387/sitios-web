// Opción BY "Muro" (8-dic-2026). Única referencia: westofwest.com (estudio de arquitectura e interiores en Portland y
// Los Ángeles).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco con letra gris carbón (#333333) en una grotesca de trazo uniforme (Sequel Sans), todo de peso normal; el
//    menú de 24 px con comas y la cantidad de obras y artículos en superíndice ("Works⁹⁴, Journal¹¹²,").
// 2. Barra fija: el logotipo en una cajita negra con letra blanca, el menú y "Instagram" a la derecha.
// 3. Portada: foto a pantalla completa con un renglón abajo en blanco: número, nombre del proyecto, ciudad y "All Works".
// 4. La frase enorme (84 px) con el primer renglón con sangría.
// 5. Fotos grandes con ligas subrayadas debajo ("Explore Works", "Read Journal", "Explore Studio").
// 6. Pie: una cinta que corre con "Practice takes Practice —", las oficinas en columnas, teléfono y correo subrayados,
//    la hora del estudio en vivo y el ©.
// Letra: Sequel Sans → Inter Tight.
// La marca, en la cajita del logotipo (en lugar del negro), los superíndices y los subrayados.
//
// Técnica: CSS nativo (la cinta corre con animación CSS, quieta con "reducir movimiento"); un script corto abre el menú
// en celular y pone la hora en vivo.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BY = { titulos: 'Inter Tight', cuerpo: 'Inter Tight', ui: 'Inter Tight', estilo: 'minimalista' };
export const URL_FUENTES_BY = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 477-312-0950 (como el del modelo). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

const n2 = (k) => String(k + 1).padStart(2, '0');

/** Portada: la foto a pantalla completa y el renglón blanco de abajo (número, proyecto, ciudad y la liga a las obras). */
export function portadaMuro({ foto, img, enPortada, nombre, lugar, obras }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="mr-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="mr-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<p class="mr-hero-pie"><span>01</span><span>${esc(nombre)}</span><span>${esc(lugar)}</span>${obras ? `<a href="#trabajo">${esc(obras)}</a>` : '<span></span>'}</p></section>`;
}

/** La frase enorme (h1) con sangría y, debajo, las fotos grandes con su liga subrayada. */
export function frase({ titular, subtitulo, tarjetas, img }) {
  const tjs = tarjetas.map((t, k) => `<figure class="${k === 2 ? 'ancha' : ''}"><a href="${esc(t.href)}">${img(t.foto)}</a><figcaption><a href="${esc(t.href)}">${esc(t.texto)}</a></figcaption></figure>`).join('');
  return `<section class="mr-frase"><div class="mr-in"><h1>${esc(titular)}</h1>${subtitulo ? `<p class="mr-sub">${esc(subtitulo)}</p>` : ''}${tjs ? `<div class="mr-tarjetas n${tarjetas.length}">${tjs}</div>` : ''}</div></section>`;
}

/** Obras: el título con la cantidad en superíndice y las fotos en dos columnas con número, nombre y ciudad debajo. */
export function trabajoMuro({ titulo, fotos, img, waFoto, lugar }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x, k) => `<figure><a${waFoto(x)}>${img(x)}</a><figcaption><span>${n2(k)}</span><span>${x.tipo === 'foto_producto' && x.nombre ? esc(x.nombre) : ''}</span><span>${esc(lugar)}</span></figcaption></figure>`).join('');
  return `<section class="mr-trabajo" id="trabajo"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}<sup>${fotos.length}</sup></h2><div class="mr-obras${fotos.length % 2 ? ' impar' : ''}">${figs}</div></div></section>`;
}

/** Servicios: renglones grandes con el número en superíndice, el detalle y el precio a la derecha. */
export function serviciosMuro({ titulo, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(', ');
    return `<li><h3>${esc(g.nombre)}<sup>${n2(k)}</sup></h3><div><p>${esc(det)}</p>${precio ? `<p class="mr-precio">${esc(precio)}</p>` : ''}<a class="mr-sub-a"${waFoto({ nombre: g.nombre })}>Preguntar</a></div></li>`;
  }).join('');
  return `<section class="mr-sv" id="servicios"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}<sup>${grupos.length}</sup></h2><ul class="mr-lista">${lis}</ul></div></section>`;
}

/** Estudio: el texto grande con sangría a la izquierda y la foto (de quien atiende o del estudio) a la derecha. */
export function sobreMuro({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  const [p1, ...resto] = String(texto).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return `<section class="mr-sobre" id="sobre"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}</h2><div class="mr-sobre-g${foto ? '' : ' sin-foto'}"><div><p class="mr-grande">${esc(p1)}</p>${resto.length ? parrafosHTML(resto.join('\n\n'), 'mr-p') : ''}${firma ? `<p class="mr-firma">${esc(firma)}</p>` : ''}</div>${foto ? `<figure>${img(foto)}</figure>` : ''}</div></div></section>`;
}

/** Opiniones: citas grandes con sangría y el nombre chico. */
export function resenasMuro({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="mr-op"><p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="mr-op mr-cap">${img(x)}</figure>`).join('');
  return `<section class="mr-res" id="resenas"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}<sup>${testimonios.length + capturas.length}</sup></h2><div class="mr-ops">${tjs}${caps}</div></div></section>`;
}

/** Proceso: columnas con el número en superíndice. */
export function procesoMuro({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><h3>${esc(a.trim())}<sup>${n2(k)}</sup></h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="mr-proceso" id="proceso"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}</h2><ol class="mr-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** La cinta que corre del pie: la frase repetida con rayas. */
export function cinta(texto) {
  const pedazo = `<span>${esc(texto)}</span><span aria-hidden="true">—</span>`.repeat(6);
  return `<div class="mr-cinta"><div class="mr-pista" aria-hidden="true">${pedazo}${pedazo}</div><p class="mr-sr">${esc(texto)}</p></div>`;
}

/** Pie (con id de contacto): la cinta, la ciudad con la dirección, el horario, teléfono y correo subrayados, la hora en
 *  vivo y el ©. */
export function contactoMuro({ titulo, lema, nombre, ciudad, dir, horario, tel, wa, email, cta }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  return `<section class="mr-contacto" id="contacto"><div class="mr-in"><h2 class="mr-tit">${esc(titulo)}</h2><p class="mr-cta"><a class="mr-sub-a grande"${wa}>${esc(cta)}</a></p></div>${cinta(lema)}<div class="mr-in mr-pie-g"><div>${ciudad ? `<p>${esc(ciudad)}</p>` : ''}${dir ? `<p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : ''}</div><div>${horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''}</div><div>${tel ? `<p><a class="mr-sub-a"${wa}>${esc(telefono(tel))}</a></p>` : ''}${email ? `<p><a class="mr-sub-a" href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}</div><div class="mr-hora-c"><p><span class="mr-reloj" aria-hidden="true"></span><span class="mr-hora" data-zona="America/Mexico_City"></span></p></div></div></section>`;
}

/** Barra fija: la cajita del logotipo, el menú con comas y superíndices, y una liga a la derecha; en celular, "Menú". */
export function barraMuro({ nombre, logoHTML, navs, cuentas, derecha, wa, cta }) {
  const logo = /<img/.test(logoHTML || '') ? `<span class="mr-logo-img">${logoHTML}</span>` : `<b>${esc(nombre)}</b>`;
  const comas = navs.map(([id, t], k) => `<a href="#${id}">${esc(t)}${cuentas[id] ? `<sup>${cuentas[id]}</sup>` : ''}${k < navs.length - 1 ? ',' : ''}</a>`).join(' ');
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra mr-barra"><a class="mr-logo" href="#inicio">${logo}</a><nav class="mr-nav">${comas}</nav><a class="mr-der"${derecha.attrs}>${esc(derecha.texto)}</a><details class="mr-menu"><summary>Menú</summary><nav class="mr-panel">${links}<a ${wa.trim()}>${esc(cta)}</a></nav></details></header>`;
}

export const JS_MURO = `<script>(()=>{const m=document.querySelector('.mr-menu');if(m){m.querySelectorAll('.mr-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})}
const h=document.querySelector('.mr-hora');if(h){const z=h.dataset.zona;const f=()=>{try{h.textContent=new Date().toLocaleTimeString('es-MX',{timeZone:z,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})+' hora del centro'}catch(e){}};f();setInterval(f,1000)}})();</script>`;

export function retocarMuro(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraMuro(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="mr-pie"><div class="mr-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_MURO = `
body.l-muro{--mr-tinta:#333333;--mr-marca:var(--p);background:#FFFFFF;color:var(--mr-tinta);font-family:'Inter Tight',system-ui,sans-serif;font-size:16px;line-height:1.25;letter-spacing:-.02em}
body.l-muro h1,body.l-muro h2,body.l-muro h3{font-family:'Inter Tight',system-ui,sans-serif;font-weight:400;letter-spacing:-.03em;text-transform:none;color:inherit;line-height:1.1}
body.l-muro img,body.l-muro figure{border-radius:0}
body.l-muro sup{font-size:.45em;vertical-align:super;line-height:0;margin-left:.08em;color:var(--mr-marca);letter-spacing:0}
.mr-in{max-width:1440px;margin:0 auto;padding:0 4px}
.mr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.mr-sub-a{color:var(--mr-tinta);text-decoration:underline;text-decoration-color:var(--mr-marca);text-decoration-thickness:1px;text-underline-offset:3px}
.mr-sub-a:hover{text-decoration-thickness:2px}
.mr-sub-a.grande{font-size:clamp(22px,2vw,28px)}
body.l-muro .mr-tit{font-size:clamp(30px,3.3vw,48px);margin:0 0 clamp(24px,2.4vw,36px)}
.mr-p{font:400 17px/1.35 'Inter Tight',sans-serif;margin:0 0 1em;max-width:34em}
/* barra */
body.l-muro .mr-barra{position:fixed;top:0;left:0;right:0;z-index:50;display:flex;align-items:center;gap:20px;height:40px;padding:0 4px;background:rgba(255,255,255,.9);backdrop-filter:blur(8px);border:0;box-shadow:none}
.mr-logo{flex:0 0 auto;max-width:40%;text-decoration:none}
.mr-logo b{display:block;background:var(--mr-marca);color:#FFFFFF;font:500 13px/1 'Inter Tight',sans-serif;letter-spacing:-.02em;padding:6px 7px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-logo-img .logo{height:30px;width:auto;max-width:160px}
body.l-muro .mr-barra .mr-nav{flex:1 1 auto;display:flex;justify-content:center;gap:6px;margin-right:clamp(0px,8vw,140px);min-width:0;flex-wrap:nowrap}
body.l-muro .mr-nav a{font:400 clamp(16px,1.65vw,24px)/1 'Inter Tight',sans-serif;letter-spacing:-.02em;color:var(--mr-tinta);text-decoration:none;white-space:nowrap}
body.l-muro .mr-nav a:hover{text-decoration:underline;text-decoration-color:var(--mr-marca)}
.mr-der{flex:0 0 auto;font:400 clamp(16px,1.65vw,24px)/1 'Inter Tight',sans-serif;color:var(--mr-tinta);text-decoration:none}
.mr-der:hover{text-decoration:underline}
body.l-muro .mr-menu{display:none;position:static;margin:0 0 0 auto;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.mr-menu summary{list-style:none;cursor:pointer;display:flex;align-items:center;min-height:40px;padding:0 6px;font:400 20px/1 'Inter Tight',sans-serif;color:var(--mr-tinta)}
.mr-menu summary::-webkit-details-marker{display:none}
body.l-muro .mr-menu summary::after{display:none}
body.l-muro .mr-barra .mr-panel{position:absolute;left:0;right:0;top:100%;background:#FFFFFF;padding:10px 6px 24px;display:flex;flex-direction:column;box-shadow:0 14px 30px rgba(0,0,0,.08)}
body.l-muro .mr-panel a{font:400 34px/1.15 'Inter Tight',sans-serif;letter-spacing:-.03em;color:var(--mr-tinta);text-decoration:none;padding:3px 0}
body.l-muro .mr-panel a:last-child{font-size:20px;margin-top:14px;text-decoration:underline;text-decoration-color:var(--mr-marca);text-underline-offset:4px}
/* portada */
.mr-hero{position:relative;height:100vh;height:100svh;min-height:520px;background:#D9D9D6;overflow:hidden}
body.l-muro .mr-hero-foto{position:absolute;inset:0;margin:0}
.mr-hero-foto img{width:100%;height:100%;object-fit:cover}
.mr-hero-foto::after{content:"";position:absolute;inset:auto 0 0;height:140px;background:linear-gradient(transparent,rgba(0,0,0,.35))}
.mr-hero-pie{position:absolute;left:0;right:0;bottom:8px;margin:0;padding:0 4px;display:grid;grid-template-columns:1fr 2fr 2fr 1fr;gap:12px;color:#FFFFFF;font:400 clamp(15px,1.4vw,20px)/1.2 'Inter Tight',sans-serif}
.mr-hero.sin-foto .mr-hero-pie{color:var(--mr-tinta)}
.mr-hero-pie a{justify-self:end;color:inherit;text-decoration:none}
.mr-hero-pie a:hover{text-decoration:underline}
/* frase */
.mr-frase{padding:clamp(60px,7vw,110px) 0 clamp(80px,8vw,120px)}
body.l-muro .mr-frase h1{font-size:clamp(38px,5.85vw,84px);line-height:.98;letter-spacing:-.035em;text-indent:20%;max-width:15em;margin:0 0 30px}
.mr-sub{font:400 clamp(17px,1.4vw,20px)/1.3 'Inter Tight',sans-serif;max-width:32em;margin:0 0 clamp(50px,5vw,80px)}
.mr-tarjetas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px 10px}
.mr-tarjetas.n1{grid-template-columns:minmax(0,1fr)}
body.l-muro .mr-tarjetas figure{margin:0}
.mr-tarjetas figure.ancha{grid-column:1/-1}
.mr-tarjetas img{width:100%;aspect-ratio:3/1.6;object-fit:cover}
.mr-tarjetas figure.ancha img,.mr-tarjetas.n1 img{aspect-ratio:2.1}
.mr-tarjetas figcaption{padding-top:8px;font:400 15px/1.2 'Inter Tight',sans-serif}
.mr-tarjetas figcaption a{color:var(--mr-tinta);text-decoration:underline;text-decoration-color:var(--mr-marca);text-underline-offset:3px}
/* obras */
.mr-trabajo,.mr-sv,.mr-sobre,.mr-res,.mr-proceso{padding:0 0 clamp(80px,8vw,130px)}
.mr-obras{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px 10px}
body.l-muro .mr-obras figure{margin:0}
.mr-obras.impar figure:first-child{grid-column:1/-1}
.mr-obras.impar figure:first-child img{aspect-ratio:2.1}
.mr-obras a{display:block;overflow:hidden}
.mr-obras img{width:100%;aspect-ratio:3/2;object-fit:cover;transition:transform .8s}
.mr-obras a:hover img{transform:scale(1.025)}
.mr-obras figcaption{display:grid;grid-template-columns:1fr 3fr 2fr;gap:10px;padding-top:8px;font:400 15px/1.2 'Inter Tight',sans-serif}
.mr-obras figcaption span:last-child{text-align:right}
/* servicios */
.mr-lista{list-style:none;margin:0;padding:0;border-top:1px solid #DADAD7}
.mr-lista li{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px;padding:18px 0 22px;border-bottom:1px solid #DADAD7}
body.l-muro .mr-lista h3{font-size:clamp(28px,3vw,44px);margin:0}
.mr-lista p{font:400 17px/1.35 'Inter Tight',sans-serif;margin:0 0 8px}
.mr-lista .mr-precio{color:#111111}
/* estudio */
.mr-sobre-g{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:10px;align-items:start}
.mr-sobre-g.sin-foto{grid-template-columns:minmax(0,1fr)}
.mr-grande{font:400 clamp(24px,2.5vw,36px)/1.1 'Inter Tight',sans-serif;letter-spacing:-.03em;text-indent:20%;margin:0 0 28px;max-width:22em}
.mr-firma{font:400 15px/1.3 'Inter Tight',sans-serif;margin:20px 0 0}
body.l-muro .mr-sobre figure{margin:0}
.mr-sobre img{width:100%;aspect-ratio:4/5;object-fit:cover}
/* opiniones */
.mr-ops{display:grid;gap:clamp(40px,4vw,60px)}
body.l-muro .mr-op{margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none;max-width:1100px}
body.l-muro .mr-op p{font:400 clamp(24px,2.5vw,36px)/1.1 'Inter Tight',sans-serif;letter-spacing:-.03em;text-indent:20%;margin:0 0 14px;color:var(--mr-tinta)}
body.l-muro .mr-op cite{font:400 15px/1.3 'Inter Tight',sans-serif;font-style:normal;color:var(--mr-tinta)}
.mr-cap img{max-width:520px;width:100%;height:auto}
/* proceso */
.mr-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px 10px}
.mr-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.mr-pasos li{border-top:1px solid #DADAD7;padding-top:14px}
body.l-muro .mr-pasos h3{font-size:clamp(22px,2vw,28px);margin:0 0 10px}
.mr-pasos p{font:400 16px/1.35 'Inter Tight',sans-serif;margin:0;max-width:24em}
/* preguntas */
body.l-muro #faq{padding:0 0 clamp(80px,8vw,130px)}
body.l-muro #faq .wrap{max-width:1440px;padding:0 4px}
body.l-muro #faq h2{font-size:clamp(30px,3.3vw,48px);margin:0 0 30px}
body.l-muro #faq details{border:0;border-bottom:1px solid #DADAD7;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-muro #faq details:first-of-type{border-top:1px solid #DADAD7}
body.l-muro #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:center;padding:16px 0;font:400 clamp(20px,1.8vw,26px)/1.2 'Inter Tight',sans-serif;letter-spacing:-.02em;color:var(--mr-tinta);cursor:pointer;list-style:none}
body.l-muro #faq summary::-webkit-details-marker{display:none}
body.l-muro #faq summary::after{content:"+";color:var(--mr-marca);transition:transform .3s}
body.l-muro #faq details[open] summary::after{transform:rotate(45deg)}
body.l-muro #faq details p{font:400 17px/1.35 'Inter Tight',sans-serif;margin:0;padding:0 0 18px;max-width:40em;color:var(--mr-tinta)}
/* pie */
.mr-contacto{padding:clamp(40px,4vw,60px) 0 0}
.mr-cta{margin:0 0 clamp(80px,8vw,140px)}
.mr-cinta{overflow:hidden;padding:10px 0;border-top:1px solid #EAEAE7}
.mr-pista{display:flex;width:max-content;gap:10px;font:400 12px/1 'Inter Tight',sans-serif;animation:mr-corre 40s linear infinite}
@keyframes mr-corre{to{transform:translateX(-50%)}}
.mr-pie-g{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:20px;padding-top:30px;padding-bottom:20px}
.mr-pie-g p{font:400 15px/1.25 'Inter Tight',sans-serif;margin:0}
.mr-pie-g a{color:var(--mr-tinta);text-decoration:none}
.mr-pie-g a.mr-sub-a{text-decoration:underline;text-decoration-color:var(--mr-marca)}
.mr-hora-c{text-align:right}
.mr-reloj{display:inline-block;width:10px;height:10px;border:1px solid currentColor;border-radius:50%;margin-right:6px;vertical-align:-1px}
body.l-muro .mr-pie{margin:0;border:0;background:#FFFFFF;color:var(--mr-tinta);padding:0 0 90px;text-align:right}
.mr-pie p{margin:0;font:400 15px/1.3 'Inter Tight',sans-serif}
body.l-muro .mr-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-muro .wa{background:var(--mr-marca)}
@media (prefers-reduced-motion:reduce){.mr-pista{animation:none}.mr-obras img,body.l-muro #faq summary::after{transition:none}}
@media (max-width:900px){
  body.l-muro .mr-barra .mr-nav,.mr-der{display:none}
  body.l-muro .mr-menu{display:block}
  .mr-hero-pie{grid-template-columns:1fr 3fr 2fr}
  .mr-hero-pie a{display:none}
  .mr-lista li,.mr-sobre-g{grid-template-columns:minmax(0,1fr)}
  .mr-sobre img{aspect-ratio:4/3}
  .mr-pasos,.mr-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .mr-pie-g{grid-template-columns:1fr 1fr}
  .mr-hora-c{text-align:left}
}
@media (max-width:560px){
  .mr-tarjetas,.mr-obras{grid-template-columns:minmax(0,1fr)}
  .mr-tarjetas img,.mr-obras img,.mr-obras.impar figure:first-child img{aspect-ratio:4/3}
  .mr-hero-pie{grid-template-columns:auto 1fr;font-size:15px}
  .mr-hero-pie span:nth-child(3){display:none}
  .mr-pie-g{grid-template-columns:minmax(0,1fr)}
  body.l-muro .mr-pie{text-align:left}
  body.l-muro .mr-frase h1{text-indent:12%}
}
`;
