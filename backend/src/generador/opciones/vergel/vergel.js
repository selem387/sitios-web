// Opción BB "Vergel" (8-dic-2026). Única referencia: www.ableslandscapes.com (paisajismo, Carolina del Sur).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Portada a pantalla completa con fotos que se funden una en otra, puntitos abajo a la derecha y "SCROLL" con una
//    flecha fina. Encima, el nombre en mayúsculas romanas grandes y espaciadas (Trajan) y debajo "design | build |
//    maintain" en Garamond minúscula espaciada. Barra transparente: nombre a la izquierda, menú en mayúsculas chicas
//    muy espaciadas y botón "CONTACT" con borde blanco.
// 2. Dos fotos a medio ancho separadas por una línea blanca, con "Our Services" y "View Projects" en Garamond blanca
//    grande al centro.
// 3. Banda verde olivo (#9DA16F): titular Garamond centrado, texto Garamond blanco y botón blanco con letra olivo.
// 4. Franja blanca de sellos redondos (premios).
// 5. Pie arena (#F0EFE9): menú en mayúsculas espaciadas, el nombre dentro de un óvalo oscuro entre dos líneas finas,
//    teléfono, dirección e íconos.
// Letra: Trajan → Cinzel; Garamond Premier → EB Garamond (la carga el modelo); Sweet Sans → Josefin Sans (la carga el modelo).
//
// Técnica: CSS nativo; un script corto funde las fotos de la portada (quieto con movimiento reducido) y cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BB = { titulos: 'EB Garamond', cuerpo: 'EB Garamond', ui: 'Josefin Sans', estilo: 'elegante' };
export const URL_FUENTES_BB = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Josefin+Sans:wght@400;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6)}`;
}

const BAJAR = '<svg viewBox="0 0 30 14" width="30" height="14" aria-hidden="true"><path d="M1 1l14 12L29 1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';

/** Portada: fotos que se funden, el nombre en romanas grandes y el titular en Garamond espaciada. */
export function portadaVergel({ nombre, titular, fotos, img, enPortada, mosaicos }) {
  fotos.forEach((x) => enPortada.add(x.url));
  const diapos = fotos.map((x, k) => `<figure class="vg-diapo${k === 0 ? ' activa' : ''}">${img(x, { eager: k === 0 })}</figure>`).join('');
  const puntos = fotos.length > 1 ? `<div class="vg-puntos" aria-hidden="true">${fotos.map((x, k) => `<i${k === 0 ? ' class="activa"' : ''}></i>`).join('')}</div>` : '';
  const hero = `<section class="vg-hero${fotos.length ? '' : ' sin-foto'}" id="inicio">${diapos}<div class="vg-hero-txt"><p class="vg-nombre">${esc(nombre)}</p><h1>${esc(titular)}</h1></div><a class="vg-bajar" href="#contacto"><span>Bajar</span>${BAJAR}</a>${puntos}</section>`;
  return hero + mosaicos;
}

/** Las dos fotos a medio ancho con el letrero grande al centro (servicios y trabajos). */
export function mosaicosVergel({ tiles, img }) {
  if (tiles.length < 2) return '';
  return `<nav class="vg-mosaicos" aria-label="Accesos">${tiles.map((x) => `<a class="vg-mos" href="#${x.ancla}"><figure>${img(x.foto)}</figure><span>${esc(x.texto)}</span></a>`).join('')}</nav>`;
}

/** Banda olivo: titular centrado, texto y botón blanco con letra olivo. */
export function sobreVergel({ titulo, texto, firma, foto, img, wa, cta }) {
  if (!texto) return '';
  return `<section class="vg-olivo vg-sobre" id="sobre"><div class="vg-in">${foto ? `<figure class="vg-sobre-foto">${img(foto)}</figure>` : ''}<h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'vg-p')}${firma ? `<p class="vg-firma">${esc(firma)}</p>` : ''}<p><a class="vg-boton blanco"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Sellos redondos (los premios del modelo): las cifras del negocio dentro de un círculo con doble borde. */
export function sellosVergel({ cifras }) {
  if (cifras.length < 2) return '';
  return `<section class="vg-sellos" aria-label="Por qué elegirnos"><ul>${cifras.slice(0, 6).map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ul></section>`;
}

/** Servicios: titular centrado, nombres en Garamond con su detalle, separados por líneas finas, y "Cotizar". */
export function serviciosVergel({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="vg-precio">${esc(precio)}</p>` : ''}<a class="vg-mas"${waFoto({ nombre: g.nombre })}>Cotizar</a></li>`;
  }).join('');
  return `<section class="vg-sv" id="servicios"><div class="vg-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="vg-intro">${esc(texto)}</p>` : ''}<ul class="vg-sv-lista n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Trabajos: fotos en rejilla con filete blanco; las que tienen nombre lo llevan al centro en Garamond blanca. */
export function trabajoVergel({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return nom ? `<a class="vg-ft con-nombre"${waFoto(x)}><figure>${img(x)}</figure><span>${esc(nom)}</span></a>` : `<figure class="vg-ft">${img(x)}</figure>`;
  }).join('');
  return `<section class="vg-trabajo" id="trabajo"><h2 class="vg-oculto">${esc(titulo)}</h2><div class="vg-fts${fotos.length <= 4 ? ` n${fotos.length}` : ''}${fotos.length > 4 && fotos.length % 3 ? ` resto${fotos.length % 3}` : ''}">${figs}</div></section>`;
}

/** Pasos: número romano en Cinzel, nombre y texto en Garamond, centrados. */
export function procesoVergel({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const lis = pasos.slice(0, 8).map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><i>${ROM[k]}</i><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="vg-proceso" id="proceso"><div class="vg-in"><h2>${esc(titulo)}</h2><ol class="vg-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Reseñas en fondo arena: cita en Garamond cursiva y nombre en mayúsculas espaciadas. */
export function resenasVergel({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="vg-cita"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="vg-cap">${img(x)}</figure>`).join('');
  return `<section class="vg-res" id="resenas"><div class="vg-in"><h2>${esc(titulo)}</h2><div class="vg-res-rej n${Math.min(testimonios.length + capturas.length, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Cierre olivo: titular, texto, datos en mayúsculas espaciadas y el botón blanco. */
export function contactoVergel({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const dato = (t, v) => (v ? `<li><small>${esc(t)}</small><span>${v}</span></li>` : '');
  const datos = [
    dato('Teléfono', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''),
    dato('Dirección', dir ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a>` : ''),
    dato('Dónde trabajamos', zona ? esc(zona) : ''),
    dato('Horario', horario ? esc(horario) : ''),
    dato('Correo', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''),
  ].join('');
  return `<section class="vg-olivo vg-contacto" id="contacto"><div class="vg-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="vg-p">${esc(texto)}</p>` : ''}${datos ? `<ul class="vg-ct-datos">${datos}</ul>` : ''}<p><a class="vg-boton blanco"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Logo: el del cliente, o el nombre en romanas espaciadas. */
export function marcaVergel({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="vg-marca con-logo">${logoHTML}</span>`;
  return `<span class="vg-marca">${esc(nombre)}</span>`;
}

/** Barra transparente: nombre, menú en mayúsculas espaciadas y botón con borde blanco; en celular un <details>. */
export function barraVergel({ marca, navs, wa }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra vg-barra"><div class="in"><a class="vg-logo" href="#inicio">${marca}</a><nav class="vg-nav">${links}</nav><a class="vg-boton borde vg-b-cta" href="#contacto">Contacto</a><details class="vg-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="vg-panel">${links}<a href="#contacto">Contacto</a><a class="vg-boton blanco"${wa}>WhatsApp</a></nav></details></div></header>`;
}

/** Pie arena: menú espaciado, el nombre en un óvalo oscuro entre dos líneas, datos y redes. */
export function pieVergel({ dentro, navs, tel, wa, dir, redes, nombre, logoHTML }) {
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const ovalo = /<img/.test(logoHTML || '') ? `<span class="vg-ovalo con-logo">${logoHTML}</span>` : `<span class="vg-ovalo">${esc(nombre)}</span>`;
  const datos = [tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', dir ? `<span>${esc(dir)}</span>` : ''].filter(Boolean).join('');
  const rs = [`<a${wa}>WhatsApp</a>`, ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  return `<footer class="vg-pie"><div class="vg-in"><nav class="vg-pie-nav">${ligas}</nav><div class="vg-pie-ovalo">${ovalo}</div><div class="vg-pie-datos">${datos}</div><div class="vg-pie-redes">${rs}</div><p class="vg-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_VERGEL = `<script>(()=>{const m=document.querySelector('.vg-menu');if(m){m.querySelectorAll('.vg-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const h=document.querySelector('.vg-hero'),b=document.querySelector('.vg-bajar');b&&h&&b.addEventListener('click',e=>{const n=h.nextElementSibling||h.parentElement.nextElementSibling;if(n){e.preventDefault();n.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}});
const ds=[...document.querySelectorAll('.vg-diapo')],ps=[...document.querySelectorAll('.vg-puntos i')];if(ds.length<2||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let i=0;setInterval(()=>{if(document.hidden)return;ds[i].classList.remove('activa');ps[i]&&ps[i].classList.remove('activa');i=(i+1)%ds.length;ds[i].classList.add('activa');ps[i]&&ps[i].classList.add('activa')},5500);})();</script>`;

export function retocarVergel(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraVergel(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieVergel({ ...o, dentro }));
}

export const CSS_VERGEL = `
html:has(body.l-vergel){background:var(--vg-arena,#F0EFE9)}
body.l-vergel{--vg-olivo:var(--banda);--vg-arena:#F0EFE9;--vg-tinta:#3A3B33;--vg-gris:#6B6C62;--vg-linea:#C9C8BE;--vg-oscuro:#4A4B45;background:#FFFFFF;color:var(--vg-tinta);font-family:'EB Garamond',Georgia,serif;font-size:18px}
body.l-vergel h1,body.l-vergel h2,body.l-vergel h3{font-family:'EB Garamond',Georgia,serif;font-weight:400;letter-spacing:0;line-height:1.15;color:var(--vg-tinta);text-transform:none}
body.l-vergel h2{font-size:clamp(32px,3.2vw,46px);margin:0 0 24px;text-align:center}
body.l-vergel img,body.l-vergel figure{border-radius:0}
.vg-in{max-width:1180px;margin:0 auto;padding:0 clamp(16px,4vw,60px)}
.vg-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.vg-p{font:400 clamp(17px,1.3vw,19px)/1.6 'EB Garamond',Georgia,serif;margin:0 auto 16px;max-width:36em}
.vg-boton{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:16px 30px 14px;border-radius:1px;font:600 13px/1 'Josefin Sans',sans-serif;letter-spacing:.22em;text-transform:uppercase;text-decoration:none!important;transition:background-color .25s,color .25s}
.vg-boton.blanco{background:#FFFFFF;color:var(--vg-olivo)!important}
.vg-boton.blanco:hover{background:var(--vg-arena)}
.vg-boton.borde{border:1px solid #FFFFFF;color:#FFFFFF!important;padding:10px 18px 8px;min-height:0;font-size:11px;border-radius:2px}
.vg-boton.borde:hover{background:#FFFFFF;color:var(--vg-tinta)!important}
/* barra transparente */
body.l-vergel .vg-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;box-shadow:none;backdrop-filter:none}
body.l-vergel .vg-barra .in{display:flex;align-items:center;gap:clamp(18px,2.6vw,36px);height:80px;max-width:none;padding:0 clamp(16px,3.4vw,50px)}
.vg-logo{text-decoration:none;margin-right:auto;min-width:0}
.vg-marca{display:block;font:400 clamp(17px,1.6vw,23px)/1.35 'Cinzel',serif;padding-top:2px;letter-spacing:.1em;text-transform:uppercase;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 12px rgba(0,0,0,.25)}
.vg-marca .logo{height:48px;width:auto}
body.l-vergel .vg-nav{display:flex;gap:clamp(18px,2.4vw,36px)}
.vg-nav a{font:600 11px/1 'Josefin Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;white-space:nowrap;text-shadow:0 1px 10px rgba(0,0,0,.3)}
.vg-nav a:hover{opacity:.75}
body.l-vergel .vg-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.vg-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:8px;width:42px;height:42px;padding:0 8px;cursor:pointer;position:relative;z-index:2}
.vg-menu summary::-webkit-details-marker{display:none}
.vg-menu summary span{display:block;height:1.5px;background:#FFFFFF;transition:transform .25s}
.vg-menu[open] summary span:nth-child(1){transform:translateY(4.75px) rotate(45deg)}
.vg-menu[open] summary span:nth-child(2){transform:translateY(-4.75px) rotate(-45deg)}
body.l-vergel .vg-barra .vg-panel{position:fixed;inset:0;padding:110px 24px 40px;background:var(--vg-olivo);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;z-index:1}
.vg-panel a:not(.vg-boton){font:600 15px/1 'Josefin Sans',sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#FFFFFF;text-decoration:none}
.vg-panel .vg-boton{margin-top:12px}
/* portada con fotos que se funden */
.vg-hero{position:relative;height:100vh;height:100svh;min-height:560px;max-height:1000px;display:flex;align-items:center;justify-content:center;background:var(--vg-oscuro);color:#FFFFFF;overflow:hidden;text-align:center}
body.l-vergel .vg-diapo{position:absolute;inset:0;margin:0;opacity:0;transition:opacity 1.6s ease}
body.l-vergel .vg-diapo.activa{opacity:1}
.vg-diapo img{width:100%;height:100%;object-fit:cover;display:block}
.vg-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,22,16,.38) 0%,rgba(20,22,16,.12) 22%,rgba(20,22,16,.22) 60%,rgba(20,22,16,.4) 100%);pointer-events:none}
.vg-hero-txt{position:relative;z-index:2;padding:0 20px;max-width:1100px}
.vg-nombre{font:400 clamp(34px,5.4vw,76px)/1.05 'Cinzel',serif;letter-spacing:.1em;text-transform:uppercase;margin:0 0 14px;text-shadow:0 2px 24px rgba(0,0,0,.3);overflow-wrap:anywhere}
body.l-vergel .vg-hero h1{font:500 clamp(20px,2.1vw,30px)/1.35 'EB Garamond',Georgia,serif;letter-spacing:.12em;color:#FFFFFF;margin:0 auto;max-width:34em;text-shadow:0 1px 14px rgba(0,0,0,.35)}
.vg-bajar{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:2;display:flex;flex-direction:column;align-items:center;gap:6px;color:#FFFFFF;text-decoration:none;opacity:.85}
.vg-bajar span{font:600 9px/1 'Josefin Sans',sans-serif;letter-spacing:.3em;text-transform:uppercase}
.vg-puntos{position:absolute;right:clamp(96px,8vw,130px);bottom:30px;z-index:2;display:flex;gap:7px}
.vg-puntos i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.5);transition:background-color .4s}
.vg-puntos i.activa{background:#FFFFFF}
/* dos mosaicos */
.vg-mosaicos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:10px 0 0;background:#FFFFFF}
.vg-mos{position:relative;display:block;aspect-ratio:720/420;overflow:hidden;text-decoration:none}
body.l-vergel .vg-mos figure{margin:0;position:absolute;inset:0}
.vg-mos img{width:100%;height:100%;object-fit:cover;transition:transform 1.2s ease}
.vg-mos:hover img{transform:scale(1.04)}
.vg-mos::after{content:"";position:absolute;inset:0;background:rgba(20,22,16,.22)}
.vg-mos span{position:absolute;inset:0;z-index:1;display:grid;place-items:center;padding:0 16px;text-align:center;font:400 clamp(32px,3.4vw,50px)/1.1 'EB Garamond',Georgia,serif;color:#FFFFFF;text-shadow:0 2px 18px rgba(0,0,0,.35)}
/* bandas olivo */
.vg-olivo{background:var(--vg-olivo);color:#FFFFFF;text-align:center;padding:clamp(70px,8vw,110px) 0}
body.l-vergel .vg-olivo h2{color:#FFFFFF}
.vg-olivo .vg-p{color:#FFFFFF}
.vg-olivo .vg-boton{margin-top:22px}
.vg-sobre{margin-top:10px}
body.l-vergel .vg-sobre-foto{margin:0 auto 40px;width:min(100%,420px)}
.vg-sobre-foto img{width:100%;aspect-ratio:4/3;object-fit:cover}
.vg-firma{font:600 12px/1.4 'Josefin Sans',sans-serif;letter-spacing:.22em;text-transform:uppercase;margin:6px 0 0;opacity:.9}
/* sellos */
.vg-sellos{background:#FAFAF8;padding:clamp(24px,3vw,34px) 16px}
.vg-sellos ul{list-style:none;margin:0 auto;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:clamp(12px,2vw,26px);max-width:1000px}
.vg-sellos li{width:clamp(100px,8vw,116px);aspect-ratio:1;border-radius:50%;border:1.5px solid var(--vg-olivo);display:grid;place-items:center;padding:5px;background:#FFFFFF}
.vg-sellos span{width:100%;height:100%;border-radius:50%;border:1px dashed var(--vg-olivo);display:grid;place-items:center;padding:0 6px;text-align:center;font:600 10px/1.3 'Josefin Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--vg-olivo);overflow-wrap:break-word;hyphens:auto}
/* servicios */
.vg-sv{padding:clamp(70px,8vw,110px) 0}
.vg-intro{font:400 19px/1.6 'EB Garamond',Georgia,serif;color:var(--vg-gris);text-align:center;max-width:36em;margin:-8px auto 40px}
.vg-sv-lista{list-style:none;margin:clamp(30px,3vw,46px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:1px solid var(--vg-linea)}
.vg-sv-lista.n1{grid-template-columns:minmax(0,1fr);max-width:600px;margin-left:auto;margin-right:auto}
.vg-sv-lista.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.vg-sv-lista li{padding:34px clamp(16px,2.4vw,34px);text-align:center;border-bottom:1px solid var(--vg-linea);display:flex;flex-direction:column;align-items:center;gap:10px}
.vg-sv-lista li+li{border-left:1px solid var(--vg-linea)}
.vg-sv-lista.n3 li:nth-child(3n+1){border-left:0}
.vg-sv-lista.n2 li:nth-child(2n+1){border-left:0}
body.l-vergel .vg-sv h3{font-size:clamp(24px,2vw,28px);margin:0}
.vg-sv-lista p{font:400 17px/1.5 'EB Garamond',Georgia,serif;color:var(--vg-gris);margin:0}
.vg-sv-lista .vg-precio{color:var(--vg-tinta)}
.vg-mas{margin-top:auto;padding-top:8px;font:600 11px/1 'Josefin Sans',sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--vg-olivo);text-decoration:none;border-bottom:1px solid currentColor;padding-bottom:4px}
/* trabajos en rejilla con filete blanco */
.vg-trabajo{padding:0;background:#FFFFFF}
.vg-fts{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.vg-fts>*{grid-column:span 2}
.vg-fts.n1>*{grid-column:span 6}
.vg-fts.n2>*,.vg-fts.n4>*,.vg-fts.resto2>:nth-last-child(-n+2){grid-column:span 3}
.vg-fts.resto1>:last-child{grid-column:span 6}
.vg-fts.n1 img,.vg-fts.resto1>:last-child img{aspect-ratio:16/7}
.vg-ft{position:relative;display:block;margin:0;overflow:hidden;text-decoration:none}
body.l-vergel .vg-ft figure{margin:0}
.vg-ft img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform 1.2s ease}
.vg-ft:hover img{transform:scale(1.04)}
.vg-ft.con-nombre::after{content:"";position:absolute;inset:0;background:rgba(20,22,16,.24)}
.vg-ft span{position:absolute;inset:0;z-index:1;display:grid;place-items:center;padding:0 16px;text-align:center;font:400 clamp(26px,2.4vw,36px)/1.1 'EB Garamond',Georgia,serif;color:#FFFFFF;text-shadow:0 2px 16px rgba(0,0,0,.35)}
/* proceso */
.vg-proceso{padding:clamp(70px,8vw,110px) 0}
.vg-pasos{list-style:none;margin:clamp(30px,3vw,46px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px clamp(20px,3vw,44px);text-align:center}
.vg-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.vg-pasos i{display:block;font:400 30px/1 'Cinzel',serif;font-style:normal;color:var(--vg-olivo);margin-bottom:14px}
body.l-vergel .vg-pasos h3{font-size:25px;margin:0 0 8px}
.vg-pasos p{font:400 17px/1.5 'EB Garamond',Georgia,serif;color:var(--vg-gris);margin:0}
/* reseñas */
.vg-res{background:var(--vg-arena);padding:clamp(70px,8vw,110px) 0}
.vg-res-rej{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(30px,4vw,60px);margin-top:clamp(30px,3vw,46px);align-items:start}
.vg-res-rej.n1{grid-template-columns:minmax(0,1fr);max-width:760px;margin-left:auto;margin-right:auto}
.vg-res-rej.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-vergel .vg-cita{margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none;text-align:center}
.vg-cita p{font:italic 400 clamp(20px,1.6vw,23px)/1.45 'EB Garamond',Georgia,serif;color:var(--vg-tinta);margin:0 0 18px}
.vg-cita cite{font:600 11px/1.4 'Josefin Sans',sans-serif;font-style:normal;letter-spacing:.24em;text-transform:uppercase;color:var(--vg-gris)}
body.l-vergel .vg-cap{margin:0}
.vg-cap img{width:100%;height:auto}
/* preguntas */
body.l-vergel #faq{padding:clamp(70px,8vw,110px) 0}
body.l-vergel #faq .wrap{max-width:860px;padding:0 clamp(16px,4vw,60px)}
body.l-vergel #faq .faq-l{display:block}
body.l-vergel #faq details{border:0;border-bottom:1px solid var(--vg-linea);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-vergel #faq details:first-of-type{border-top:1px solid var(--vg-linea)}
body.l-vergel #faq summary{font:400 21px/1.35 'EB Garamond',Georgia,serif;color:var(--vg-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:18px;padding:20px 0}
body.l-vergel #faq summary::-webkit-details-marker{display:none}
body.l-vergel #faq summary::after{content:"+";flex:0 0 auto;font:300 24px/1 'Josefin Sans',sans-serif;color:var(--vg-olivo);transition:transform .25s}
body.l-vergel #faq details[open] summary::after{transform:rotate(45deg)}
body.l-vergel #faq details p{font:400 18px/1.55 'EB Garamond',Georgia,serif;color:var(--vg-gris);margin:0 0 20px}
/* contacto olivo */
.vg-ct-datos{list-style:none;margin:30px auto 0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:22px clamp(26px,4vw,56px);max-width:1000px}
.vg-ct-datos li{display:flex;flex-direction:column;gap:8px;align-items:center;max-width:20em}
.vg-ct-datos small{font:600 11px/1.3 'Josefin Sans',sans-serif;letter-spacing:.24em;text-transform:uppercase;opacity:.9}
.vg-ct-datos span{font:400 19px/1.4 'EB Garamond',Georgia,serif}
.vg-ct-datos a{color:#FFFFFF;text-decoration:none;border-bottom:1px solid rgba(255,255,255,.5)}
/* pie arena */
body.l-vergel .vg-pie{margin:0;border:0;background:var(--vg-arena);color:var(--vg-tinta);padding:clamp(44px,5vw,60px) 0 30px;text-align:center}
.vg-pie-nav{display:flex;flex-wrap:wrap;justify-content:center;gap:12px clamp(18px,2vw,30px)}
body.l-vergel .vg-pie a,body.l-vergel .vg-pie-datos span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;text-decoration:none;color:var(--vg-tinta)}
body.l-vergel .vg-pie-nav a{font:600 11px/1.4 'Josefin Sans',sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--vg-gris)}
.vg-pie-ovalo{display:flex;align-items:center;gap:0;margin:30px 0 26px}
.vg-pie-ovalo::before,.vg-pie-ovalo::after{content:"";flex:1;height:1px;background:var(--vg-gris);opacity:.7}
.vg-ovalo{display:inline-grid;place-items:center;min-width:150px;max-width:70%;min-height:58px;padding:10px 26px;border-radius:50%;background:var(--vg-oscuro);box-shadow:0 0 0 3px var(--vg-arena),0 0 0 4px var(--vg-oscuro);font:400 13px/1.2 'Cinzel',serif;letter-spacing:.06em;text-transform:uppercase;color:#FFFFFF}
.vg-ovalo.con-logo{background:none;box-shadow:none}
.vg-ovalo .logo{height:58px;width:auto}
.vg-pie-datos{display:flex;flex-direction:column;align-items:center;gap:4px;font:400 16px/1.5 'EB Garamond',Georgia,serif}
.vg-pie-redes{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 22px;margin-top:20px}
body.l-vergel .vg-pie-redes a{font:600 11px/1.4 'Josefin Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--vg-olivo)}
body.l-vergel .vg-pie a:hover{opacity:.7}
.vg-pie-legal{margin:30px 0 0;font:400 14px/1.5 'EB Garamond',Georgia,serif;color:var(--vg-gris)}
body.l-vergel .wa{background:var(--vg-olivo)}
@media (prefers-reduced-motion:reduce){body.l-vergel .vg-diapo,.vg-mos img,.vg-ft img,.vg-boton,.vg-menu summary span,body.l-vergel #faq summary::after{transition:none}.vg-mos:hover img,.vg-ft:hover img{transform:none}}
@media (max-width:1000px){
  body.l-vergel .vg-nav,.vg-b-cta{display:none}
  body.l-vergel .vg-menu{display:block}
  .vg-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .vg-mosaicos{grid-template-columns:minmax(0,1fr)}
  .vg-mos{aspect-ratio:4/3.2}
  .vg-sv-lista,.vg-sv-lista.n2{grid-template-columns:minmax(0,1fr)}
  .vg-sv-lista li+li{border-left:0}
  .vg-fts{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .vg-fts>*,.vg-fts.n2>*,.vg-fts.n4>*,.vg-fts.resto2>:nth-last-child(-n+2),.vg-fts.resto1>:last-child{grid-column:span 1}
  .vg-fts.n1>*,.vg-fts>:nth-child(3n+1){grid-column:span 2}
  .vg-fts>:nth-child(3n+1) img{aspect-ratio:16/10}
  .vg-mosaicos{gap:6px;padding-top:6px}
  .vg-ft span{font-size:21px}
  .vg-pasos,.vg-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .vg-res-rej,.vg-res-rej.n2{grid-template-columns:minmax(0,1fr)}
  .vg-hero{max-height:none}
}
`;
