// Opción AV "Cantera" (8-dic-2026). Única referencia: barrbuild.co.uk (constructora residencial y de restauración, Inglaterra).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Portada: una foto a pantalla completa, sin texto, con el nombre al centro en serif delgada de mayúsculas espaciadas
//    y el giro en letra chica debajo; arriba a la izquierda, solo el botón de menú (tres rayas).
// 2. Papel crema (#F6F3EF): titular enorme en serif de mayúsculas a la izquierda; a la derecha, más abajo, una línea en
//    mayúsculas espaciadas y un párrafo.
// 3. Servicios: título en serif, texto, etiqueta gris ("principales", "adicionales") y filas en mayúsculas espaciadas con
//    flecha y línea debajo; botón rectangular con borde; a la derecha una foto alta.
// 4. "Quiénes somos" sobre beige (#EDE5DF): foto a sangre en la mitad izquierda y el texto a la derecha.
// 5. Mensaje de los directores: etiqueta, titular de mayúsculas, párrafo y firma en cursiva; dos fotos verticales.
// 6. Notas de prensa en bandas beige y durazno (#E3CDBD): etiqueta, titular en mayúsculas muy espaciadas, texto y botón.
// 7. "Ideally located": fondo gris claro degradado, texto, botón oscuro y con borde, mapa en grises con etiquetas oscuras.
// 8. Pie gris carbón (#303030) en cuatro columnas de etiquetas chicas y ligas en mayúsculas.
// Letra: Cormorant Garamond (por Portrait Text) y Jost (por Brown LL).
//
// Técnica: CSS nativo; un script corto fija la barra al bajar y cierra el menú al elegir. Sin JS todo se ve igual
// (el menú es un <details>).
import { esc } from '../../kit/utiles.js';

export const PAR_AV = { titulos: 'Cormorant Garamond', cuerpo: 'Jost', ui: 'Jost', estilo: 'elegante' };
export const URL_FUENTES_AV = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Jost:wght@300;400;500&display=swap';
export const MAX_PRINCIPALES = 6;

const FLECHA = '<span class="cn-fl" aria-hidden="true">&#8594;</span>';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Reparte los servicios como el modelo: principales y adicionales (estos, solo si hay cinco o más). */
export function repartirServicios(grupos) {
  const n = grupos.length;
  if (n < 5) return [grupos, []];
  const k = Math.min(MAX_PRINCIPALES, n - Math.max(2, Math.floor(n / 3)));
  return [grupos.slice(0, k), grupos.slice(k)];
}

/** Portada: foto a pantalla completa con el nombre al centro; debajo, el titular enorme y el párrafo a la derecha. */
export function portadaCantera({ nombre, giro, etiqueta, titular, subtitulo, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  const hero = `<section class="cn-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="cn-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="cn-hero-marca"><p class="cn-nombre">${esc(nombre)}</p>${giro ? `<p class="cn-giro">${esc(giro)}</p>` : ''}</div><a class="cn-bajar" href="#cn-intro" aria-label="Bajar"><span></span></a></section>`;
  const intro = `<section class="cn-intro" id="cn-intro"><div class="cn-in"><h1>${esc(titular)}</h1>${etiqueta || subtitulo ? `<div class="cn-intro-txt">${etiqueta ? `<p class="cn-etq-n">${esc(etiqueta)}</p>` : ''}${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div>` : ''}</div></section>`;
  return hero + intro;
}

/** Servicios: filas en mayúsculas con flecha y línea, en principales y adicionales; foto alta a la derecha. */
export function serviciosCantera({ titulo, texto, grupos, foto, img, waFoto, wa, cta, precios }) {
  if (!grupos.length) return '';
  const [pri, adi] = repartirServicios(grupos);
  const fila = (g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><a${waFoto({ nombre: g.nombre })}><span class="cn-sv-t"><b>${esc(g.nombre)}</b>${det ? `<small>${esc(det)}</small>` : ''}</span>${precio ? `<em>${esc(precio)}</em>` : ''}${FLECHA}</a></li>`;
  };
  const lista = (etq, gs) => (gs.length ? `<p class="cn-gris">${esc(etq)}</p><ul class="cn-filas">${gs.map(fila).join('')}</ul>` : '');
  return `<section class="cn-sv${foto ? '' : ' sin-foto'}" id="servicios"><div class="cn-in"><div class="cn-sv-txt"><h2 class="cn-h2s">${esc(titulo)}</h2>${texto ? `<p class="cn-p">${esc(texto)}</p>` : ''}${lista(adi.length ? 'Servicios principales' : 'Lo que hacemos', pri)}${lista('Servicios adicionales', adi)}<p class="cn-acc"><a class="cn-boton"${wa}>${esc(cta)}</a></p></div>${foto ? `<figure class="cn-sv-foto">${img(foto)}</figure>` : ''}</div></section>`;
}

/** Mensaje: etiqueta, titular de mayúsculas, pasos en párrafos numerados y firma en cursiva; dos fotos verticales. */
export function procesoCantera({ etiqueta, titulo, pasos, firma, fotos, img }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><i>${String(k + 1).padStart(2, '0')}</i><div><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</div></li>`;
  }).join('');
  const fs = fotos.filter(Boolean).slice(0, 2);
  return `<section class="cn-msg${fs.length ? ` f${fs.length}` : ' sin-foto'}" id="proceso"><div class="cn-in"><div class="cn-msg-txt"><p class="cn-etq-n">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2><ol>${lis}</ol>${firma ? `<p class="cn-firma">${esc(firma)}</p>` : ''}</div>${fs.length ? `<div class="cn-msg-fotos">${fs.map((x) => `<figure>${img(x)}</figure>`).join('')}</div>` : ''}</div></section>`;
}

/** Trabajos: fotos verticales y horizontales alternadas, con el nombre en mayúsculas chicas debajo. */
export function trabajoCantera({ etiqueta, titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x, k) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="t${k % 5}">${img(x)}${nom ? `<figcaption><a${waFoto(x)}>${esc(nom)} ${FLECHA}</a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="cn-trabajo" id="trabajo"><div class="cn-in"><div class="cn-cab"><div><p class="cn-etq-n">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div>${texto ? `<p class="cn-p">${esc(texto)}</p>` : ''}</div><div class="cn-mos n${Math.min(fotos.length, 5)}">${figs}</div></div></section>`;
}

/** Reseñas como las notas de prensa: banda durazno con etiqueta, titular espaciado, la cita y una foto; el resto en columnas. */
export function resenasCantera({ titulo, testimonios, capturas, foto, img, wa, cta }) {
  if (!testimonios.length && !capturas.length) return '';
  const [pri, ...resto] = testimonios;
  const fuente = (n) => { const p = String(n || '').split('·').map((s) => s.trim()); return p.length > 1 ? p : [p[0], '']; };
  const cab = pri ? (() => { const [n, f] = fuente(pri.nombre); return `<p class="cn-etq-n">${esc(f || 'Lo que dicen nuestros clientes')}</p><h2>${esc(titulo)}</h2><blockquote><p>&#8220;${esc(pri.texto)}&#8221;</p>${n ? `<cite>${esc(n)}</cite>` : ''}</blockquote>`; })() : `<p class="cn-etq-n">Lo que dicen nuestros clientes</p><h2>${esc(titulo)}</h2>`;
  const cols = resto.map((x) => { const [n, f] = fuente(x.nombre); return `<blockquote><p>&#8220;${esc(x.texto)}&#8221;</p>${n ? `<cite>${esc(n)}${f ? ` <span>· ${esc(f)}</span>` : ''}</cite>` : ''}</blockquote>`; }).join('');
  const caps = capturas.map((x) => `<figure class="cap">${img(x)}</figure>`).join('');
  return `<section class="cn-res${foto ? '' : ' sin-foto'}" id="resenas"><div class="cn-in"><div class="cn-res-pri"><div class="cn-res-txt">${cab}<p class="cn-acc"><a class="cn-boton"${wa}>${esc(cta)}</a></p></div>${foto ? `<figure class="cn-res-foto">${img(foto)}</figure>` : ''}</div>${cols || caps ? `<div class="cn-res-mas">${cols}${caps}</div>` : ''}</div></section>`;
}

/** "Dónde estamos": gris claro degradado, texto con botones y el mapa en grises con su etiqueta oscura. */
export function contactoCantera({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const fila = (t, v) => (v ? `<div><dt>${esc(t)}</dt><dd>${v}</dd></div>` : '');
  const filas = [fila('Dirección', dir ? esc(dir) : ''), fila('Cobertura', zona ? esc(zona) : ''), fila('Horario', horario ? esc(horario) : ''), fila('WhatsApp', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''), fila('Correo', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '')].join('');
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const llegar = dir ? `<a class="cn-boton" href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a>` : '';
  const mapa = dir ? `<div class="cn-mapa"><div class="mapa"><iframe title="Mapa: cómo llegar a ${esc(nombre)}" src="https://www.google.com/maps?q=${q}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div><span class="cn-pin" aria-hidden="true"><b>${esc(nombre)}</b></span></div>` : '';
  return `<section class="cn-contacto${mapa ? '' : ' sin-mapa'}" id="contacto"><div class="cn-in"><div class="cn-ct-txt"><h2 class="cn-h2s">${esc(titulo)}</h2>${texto ? `<p class="cn-p">${esc(texto)}</p>` : ''}${filas ? `<dl>${filas}</dl>` : ''}<p class="cn-acc"><a class="cn-boton oscuro"${wa}>${esc(cta)}</a>${llegar}</p></div>${mapa}</div></section>`;
}

/** Marca chica de la barra fija: el logo del cliente o el nombre en serif de mayúsculas. */
export function marcaCantera({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML)) return `<span class="cn-marca con-logo">${logoHTML}</span>`;
  return `<span class="cn-marca">${esc(nombre)}</span>`;
}

/** Barra: solo el menú de tres rayas (un <details>, funciona sin JS), la marca al bajar y el botón a WhatsApp. */
export function barraCantera({ marca, nombre, navs, wa, cta }) {
  const links = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra cn-barra"><div class="in"><details class="cn-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="cn-panel"><p class="cn-panel-marca">${esc(nombre)}</p>${links}<a class="cn-boton oscuro"${wa}>${esc(cta)}</a></nav></details><a class="cn-logo" href="#inicio">${marca}</a><a class="cn-wa"${wa}>${esc(cta)}</a></div></header>`;
}

/** Pie gris carbón en columnas: menú, contacto, redes y visita; la línea legal abajo. */
export function pieCantera({ dentro, navs, tel, wa, email, redes, dir, horario }) {
  const col = (t, v) => (v ? `<div><p class="cn-pie-t">${esc(t)}</p>${v}</div>` : '');
  const menu = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const contacto = [tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  const visita = [dir ? `<span>${esc(dir)}</span>` : '', horario ? `<span>${esc(horario)}</span>` : ''].join('');
  return `<footer class="cn-pie"><div class="cn-in"><div class="cn-pie-cols">${col('Menú', menu)}${col('Contacto', contacto)}${col('Síguenos', rs)}${col('Visítanos', visita)}</div><p class="cn-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_CANTERA = `<script>(()=>{const b=document.body;b.classList.add('cn-js');const h=document.querySelector('.cn-hero');
const f=()=>b.classList.toggle('cn-solida',scrollY>(h?h.offsetHeight-80:40));addEventListener('scroll',f,{passive:true});f();
const m=document.querySelector('.cn-menu');if(m)m.querySelectorAll('.cn-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));
addEventListener('keydown',e=>{if(e.key==='Escape'&&m)m.open=false})})();</script>`;

export function retocarCantera(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraCantera(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieCantera({ ...o, dentro }));
}

export const CSS_CANTERA = `
html:has(body.l-cantera){background:#303030}
body.l-cantera{--cn-crema:#F6F3EF;--cn-beige:#EDE5DF;--cn-durazno:var(--banda);--cn-carbon:#303030;--cn-tinta:#111111;--cn-gris:#8A8784;background:var(--cn-crema);color:var(--cn-tinta);font-family:var(--fc);font-weight:300;font-size:16px}
body.l-cantera h1,body.l-cantera h2,body.l-cantera h3{font-family:var(--ft);font-weight:500;letter-spacing:0;line-height:1.02;color:var(--cn-tinta);text-transform:uppercase}
body.l-cantera h2{font-size:clamp(32px,2.9vw,42px);margin:0 0 30px}
body.l-cantera img,body.l-cantera figure{border-radius:0}
.cn-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,4.2vw,60px)}
.cn-etq-n{font:400 13px/1.4 var(--fc);letter-spacing:.09em;text-transform:uppercase;color:var(--cn-tinta);margin:0 0 10px}
.cn-gris{font:400 12px/1.3 var(--fc);letter-spacing:.09em;text-transform:uppercase;color:var(--cn-gris);margin:44px 0 4px}
.cn-p{font:300 16px/1.55 var(--fc);color:var(--cn-tinta);max-width:31em;margin:0}
body.l-cantera .cn-h2s{font-size:clamp(28px,2.1vw,32px);text-transform:none;line-height:1.15;margin:0 0 22px}
.cn-boton{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 24px;border:1px solid var(--cn-tinta);border-radius:0;background:transparent;color:var(--cn-tinta)!important;font:400 12px/1 var(--fc);letter-spacing:.12em;text-transform:uppercase;text-decoration:none!important;transition:background .2s,color .2s}
.cn-boton:hover{background:var(--cn-tinta);color:var(--cn-crema)!important}
.cn-boton.oscuro{background:var(--cn-carbon);border-color:var(--cn-carbon);color:#FFFFFF!important}
.cn-boton.oscuro:hover{background:#000000}
.cn-acc{display:flex;flex-wrap:wrap;gap:10px;margin:40px 0 0}
.cn-fl{font-family:var(--fc);font-size:14px;line-height:1}
/* barra: tres rayas sobre la foto; al bajar, papel crema con la marca */
body.l-cantera .cn-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;backdrop-filter:none;box-shadow:none;transition:background .3s,box-shadow .3s}
body.l-cantera.cn-js .cn-barra{position:fixed}
body.l-cantera .cn-barra .in{display:flex;align-items:center;justify-content:flex-start;gap:20px;height:76px;max-width:none;padding:0 clamp(16px,2.2vw,32px)}
body.l-cantera.cn-solida .cn-barra{background:var(--cn-crema);box-shadow:0 1px 0 rgba(0,0,0,.08)}
body.l-cantera .cn-menu{position:relative;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.cn-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:6px;width:44px;height:44px;cursor:pointer;padding:0 8px}
.cn-menu summary::-webkit-details-marker{display:none}
.cn-menu summary span{display:block;height:1px;background:#FFFFFF;transition:transform .25s,opacity .25s,background .3s}
body.l-cantera.cn-solida .cn-menu summary span,.cn-menu[open] summary span{background:var(--cn-tinta)}
.cn-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.cn-menu[open] summary span:nth-child(2){opacity:0}
.cn-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
.cn-menu summary{position:relative;z-index:2}
body.l-cantera .cn-barra .cn-panel{position:fixed;top:0;left:0;bottom:0;width:min(420px,100%);background:var(--cn-crema);padding:110px clamp(24px,3vw,48px) 40px;display:flex;flex-direction:column;gap:4px;box-shadow:0 0 60px rgba(0,0,0,.18);overflow:auto;z-index:1}
.cn-panel a:not(.cn-boton){font:500 28px/1.2 var(--ft);text-transform:uppercase;color:var(--cn-tinta);text-decoration:none;padding:12px 0;border-bottom:1px solid rgba(0,0,0,.12)}
.cn-panel a:not(.cn-boton):hover{opacity:.6}
.cn-panel .cn-boton{margin-top:30px;align-self:flex-start}
.cn-panel-marca{font:400 12px/1.3 var(--fc);letter-spacing:.14em;text-transform:uppercase;color:var(--cn-gris);margin:0 0 18px}
.cn-logo{text-decoration:none;opacity:0;pointer-events:none;transition:opacity .3s;min-width:0}
body.l-cantera.cn-solida .cn-logo{opacity:1;pointer-events:auto}
.cn-marca{display:block;font:500 22px/1 var(--ft);letter-spacing:.08em;text-transform:uppercase;color:var(--cn-tinta);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cn-marca .logo{height:44px;width:auto}
.cn-wa{margin-left:auto;display:inline-flex;align-items:center;min-height:42px;padding:0 18px;border:1px solid rgba(255,255,255,.8);color:#FFFFFF!important;font:400 12px/1 var(--fc);letter-spacing:.12em;text-transform:uppercase;text-decoration:none!important;white-space:nowrap;transition:background .3s,color .3s,border-color .3s}
body.l-cantera.cn-solida .cn-wa{background:var(--cn-carbon);border-color:var(--cn-carbon)}
/* portada: la foto entera y el nombre al centro */
.cn-hero{position:relative;height:100vh;height:100svh;min-height:520px;overflow:hidden;background:var(--cn-carbon);display:grid;place-items:center}
.cn-hero-foto{position:absolute;inset:0;margin:0}
.cn-hero-foto img{width:100%;height:100%;object-fit:cover}
.cn-hero-foto::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,.32),rgba(0,0,0,.08) 70%),linear-gradient(rgba(0,0,0,.28),transparent 22%)}
.cn-hero-marca{position:relative;z-index:1;text-align:center;color:#FFFFFF;padding:0 16px;max-width:1100px}
.cn-nombre{font:400 clamp(44px,6.4vw,96px)/1 var(--ft);letter-spacing:.06em;text-transform:uppercase;margin:0;text-shadow:0 2px 30px rgba(0,0,0,.25)}
.cn-giro{font:400 13px/1.4 var(--fc);letter-spacing:.22em;text-transform:uppercase;margin:16px 0 0}
.cn-bajar{position:absolute;left:50%;bottom:28px;z-index:1;width:20px;height:56px;margin-left:-10px;overflow:hidden}
.cn-bajar span{position:absolute;left:50%;top:0;width:1px;height:100%;background:rgba(255,255,255,.75);animation:cn-baja 2.2s ease-in-out infinite}
@keyframes cn-baja{0%{transform:translateY(-100%)}60%,100%{transform:translateY(100%)}}
/* titular enorme y párrafo a la derecha */
.cn-intro{padding:clamp(70px,8.5vw,124px) 0 clamp(50px,5vw,80px)}
body.l-cantera .cn-intro h1{font-size:clamp(38px,4.45vw,64px);line-height:1;margin:0;max-width:15em}
.cn-intro-txt{margin:56px 0 0 calc(50% + 4%);max-width:540px}
.cn-intro-txt p:not(.cn-etq-n){font:300 16px/1.45 var(--fc);margin:0}
.cn-intro-txt .cn-etq-n{margin-bottom:18px}
/* servicios en filas */
.cn-sv{padding:clamp(40px,5vw,80px) 0 clamp(70px,8vw,120px)}
.cn-sv .cn-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(30px,8vw,120px);align-items:start}
.cn-sv-txt{padding-left:clamp(0px,4.4vw,64px);max-width:552px}
.cn-sv.sin-foto .cn-in{grid-template-columns:minmax(0,1fr)}
.cn-sv.sin-foto .cn-sv-txt{max-width:760px}
.cn-filas{list-style:none;margin:0;padding:0}
.cn-filas li{border-bottom:1px solid rgba(0,0,0,.55)}
.cn-filas a{display:flex;align-items:center;gap:16px;padding:22px 0 20px;color:var(--cn-tinta);text-decoration:none}
.cn-sv-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.cn-sv-t b{font:400 15px/1.3 var(--fc);letter-spacing:.1em;text-transform:uppercase}
.cn-sv-t small{font:300 14px/1.45 var(--fc);color:#5E5B58}
.cn-filas em{font:400 14px/1 var(--fc);font-style:normal;white-space:nowrap}
.cn-filas .cn-fl{transition:transform .25s}
.cn-filas a:hover .cn-fl{transform:translateX(5px)}
.cn-sv-foto{margin:0;position:sticky;top:100px}
.cn-sv-foto img{width:100%;aspect-ratio:648/830;object-fit:cover;max-height:calc(100vh - 140px)}
/* quiénes somos: foto a sangre a la izquierda, beige */
body.l-cantera .sobre{background:var(--cn-beige);margin:0;padding:0}
body.l-cantera .sobre .wrap{max-width:none;padding:0}
body.l-cantera .sobre .s-in{display:grid;grid-template-columns:minmax(0,708fr) minmax(0,732fr);gap:0;align-items:stretch}
body.l-cantera .sobre .retrato{margin:0;min-height:clamp(420px,50vw,780px);position:relative}
body.l-cantera .sobre .retrato img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
body.l-cantera .sobre .s-in>div{padding:clamp(60px,7vw,100px) clamp(16px,4.2vw,60px) clamp(60px,7vw,100px) clamp(24px,9.5vw,136px);align-self:center;max-width:680px}
body.l-cantera .sobre .s-in.sin-foto{grid-template-columns:minmax(0,1fr)}
body.l-cantera .sobre .s-in.sin-foto>div{margin:0 auto;max-width:820px;padding-left:clamp(16px,4.2vw,60px)}
body.l-cantera .sobre h2{margin-bottom:34px}
body.l-cantera .sobre .firma{font:400 13px/1.4 var(--fc);letter-spacing:.09em;text-transform:uppercase;color:var(--cn-tinta);margin:-16px 0 22px}
body.l-cantera .sobre .historia{font:300 16px/1.45 var(--fc);color:var(--cn-tinta);margin:0 0 16px}
body.l-cantera .sobre .cred{font:300 14px/1.5 var(--fc);color:#5E5B58}
body.l-cantera .cifras{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:0;list-style:none;margin:34px 0 0;padding:0;border-top:1px solid rgba(0,0,0,.25)}
body.l-cantera .cifras li{background:none;border:0;border-radius:0;padding:16px 16px 0 0;font:400 12px/1.45 var(--fc);letter-spacing:.09em;text-transform:uppercase;color:var(--cn-tinta)}
body.l-cantera .g-eq{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:24px;padding:clamp(50px,5vw,80px) 0}
body.l-cantera .g-eq img{width:100%;aspect-ratio:4/5;object-fit:cover}
body.l-cantera .g-eq figure{margin:0}
/* mensaje: pasos y dos fotos verticales */
.cn-msg{padding:clamp(70px,8vw,120px) 0}
.cn-msg .cn-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(30px,8vw,120px);align-items:start}
.cn-msg.sin-foto .cn-in{grid-template-columns:minmax(0,1fr)}
.cn-msg-txt{max-width:540px}
.cn-msg.sin-foto .cn-msg-txt{max-width:900px}
body.l-cantera .cn-msg h2{font-size:clamp(34px,3vw,44px);margin-bottom:34px}
.cn-msg ol{list-style:none;margin:0;padding:0}
.cn-msg li{display:grid;grid-template-columns:40px 1fr;gap:8px;padding:0 0 22px}
.cn-msg li i{font:400 12px/1.9 var(--fc);font-style:normal;letter-spacing:.1em;color:var(--cn-gris)}
body.l-cantera .cn-msg h3{font:400 14px/1.6 var(--fc);letter-spacing:.1em;margin:0 0 4px}
.cn-msg li p{font:300 16px/1.45 var(--fc);margin:0}
.cn-firma{font:300 italic 16px/1.4 var(--fc);margin:6px 0 0}
.cn-msg-fotos{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.cn-msg.f1 .cn-msg-fotos{grid-template-columns:1fr}
.cn-msg-fotos figure{margin:0}
.cn-msg-fotos img{width:100%;aspect-ratio:312/363;object-fit:cover}
.cn-msg.f1 .cn-msg-fotos img{aspect-ratio:648/560}
/* trabajos */
.cn-trabajo{background:var(--cn-beige);padding:clamp(70px,8vw,120px) 0}
.cn-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:30px;margin-bottom:clamp(30px,3.4vw,50px)}
body.l-cantera .cn-cab h2{margin:0;font-size:clamp(34px,3vw,44px)}
.cn-cab .cn-p{max-width:30em}
.cn-mos{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:24px;align-items:start}
.cn-mos figure{margin:0;grid-column:span 2}
.cn-mos img{width:100%;aspect-ratio:4/5;object-fit:cover;transition:opacity .3s}
.cn-mos .t0,.cn-mos .t1{grid-column:span 3}
.cn-mos .t0 img,.cn-mos .t1 img{aspect-ratio:648/460}
.cn-mos .t0:last-child,.cn-mos .t2:last-child{grid-column:span 6}.cn-mos .t0:last-child img,.cn-mos .t2:last-child img{aspect-ratio:16/7}
.cn-mos .t2:nth-last-child(2),.cn-mos .t3:last-child{grid-column:span 3}.cn-mos .t2:nth-last-child(2) img,.cn-mos .t3:last-child img{aspect-ratio:648/460}
.cn-mos figure:hover img{opacity:.9}
.cn-mos figcaption{padding-top:12px}
.cn-mos figcaption a{font:400 13px/1.4 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:var(--cn-tinta);text-decoration:none}
/* reseñas como nota de prensa en la banda durazno */
.cn-res{background:var(--cn-durazno);padding:clamp(60px,6vw,90px) 0}
.cn-res-pri{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(30px,8vw,120px);align-items:center}
.cn-res.sin-foto .cn-res-pri{grid-template-columns:minmax(0,1fr)}
.cn-res-txt{max-width:560px}
.cn-res.sin-foto .cn-res-txt{max-width:900px}
body.l-cantera .cn-res h2{font:500 clamp(22px,1.75vw,26px)/1.25 var(--ft);letter-spacing:.12em;margin:0 0 24px}
.cn-res blockquote{margin:0;padding:0;border:0;background:none;box-shadow:none}
.cn-res-pri blockquote p{font:300 16px/1.55 var(--fc);margin:0}
.cn-res cite{display:block;margin-top:14px;font:300 italic 15px/1.4 var(--fc)}
.cn-res cite span{font-style:normal;color:rgba(0,0,0,.55)}
.cn-res-foto{margin:0}
.cn-res-foto img{width:100%;aspect-ratio:648/460;object-fit:cover}
.cn-res-mas{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:30px clamp(24px,3vw,48px);margin-top:clamp(50px,5vw,70px);padding-top:30px;border-top:1px solid rgba(0,0,0,.3)}
.cn-res-mas blockquote p{font:400 19px/1.4 var(--ft);margin:0}
.cn-res-mas .cap img{width:100%;height:auto}
/* preguntas */
body.l-cantera #faq{background:var(--cn-crema);padding:clamp(70px,8vw,120px) 0}
body.l-cantera #faq .wrap{max-width:1440px;padding:0 clamp(16px,4.2vw,60px)}
body.l-cantera .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:0 clamp(30px,8vw,120px);align-items:start}
body.l-cantera .faq-l h2{grid-row:span 40;font-size:clamp(34px,3vw,44px)}
body.l-cantera #faq details{grid-column:2;border:0;border-bottom:1px solid rgba(0,0,0,.55);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-cantera #faq summary{font:400 15px/1.4 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:var(--cn-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;padding:22px 0 20px}
body.l-cantera #faq summary::-webkit-details-marker{display:none}
body.l-cantera #faq summary::after{content:"+";font-size:18px;line-height:1}
body.l-cantera #faq details[open] summary::after{content:"\\2212"}
body.l-cantera #faq details p{font:300 16px/1.5 var(--fc);color:var(--cn-tinta);margin:0 0 22px;max-width:60ch}
/* dónde estamos */
.cn-contacto{background:linear-gradient(180deg,#F3F2F0,#E4E3E0);padding:clamp(70px,8vw,120px) 0}
.cn-contacto .cn-in{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(30px,6vw,90px);align-items:center}
.cn-contacto.sin-mapa .cn-in{grid-template-columns:minmax(0,1fr)}
.cn-ct-txt{max-width:500px}
.cn-contacto dl{margin:30px 0 0;border-top:1px solid rgba(0,0,0,.2)}
.cn-contacto dl div{display:grid;grid-template-columns:110px 1fr;gap:12px;padding:14px 0;border-bottom:1px solid rgba(0,0,0,.2)}
.cn-contacto dt{font:400 11px/1.9 var(--fc);letter-spacing:.12em;text-transform:uppercase;color:#6E6B68}
.cn-contacto dd{margin:0;font:300 15px/1.5 var(--fc)}
.cn-contacto dd a{color:var(--cn-tinta)}
.cn-mapa{position:relative;height:clamp(360px,36vw,520px);background:#D9D8D5}
.cn-mapa .mapa{height:100%}
.cn-mapa iframe{display:block;width:100%;height:100%;border:0;filter:grayscale(1) contrast(1.05) brightness(1.04)}
.cn-pin{position:absolute;left:50%;top:14%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none}
.cn-pin b{background:var(--cn-carbon);color:#FFFFFF;font:400 11px/1.25 var(--fc);letter-spacing:.12em;text-transform:uppercase;padding:7px 10px;max-width:220px;text-align:center}
.cn-pin::after{content:"";width:1px;height:clamp(70px,8vw,110px);background:var(--cn-carbon)}
.cn-pin::before{content:"";order:3;width:9px;height:9px;border-radius:50%;background:var(--cn-carbon);margin-top:-1px}
/* pie */
body.l-cantera .cn-pie{margin:0;border:0;background:var(--cn-carbon);color:#FFFFFF;padding:clamp(50px,5vw,70px) 0 34px;text-align:left}
.cn-pie-cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px}
.cn-pie-cols>div{display:flex;flex-direction:column;align-items:flex-start;gap:12px}
.cn-pie-t{font:400 11px/1.3 var(--fc);letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.55);margin:0 0 6px}
.cn-pie-cols a{display:inline;border:0;border-radius:0;padding:0;margin:0;background:none;min-height:0;font:400 13px/1.4 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;overflow-wrap:anywhere}
.cn-pie-cols a:hover{opacity:.7}
.cn-pie-cols span{font:300 14px/1.5 var(--fc);color:rgba(255,255,255,.85)}
.cn-pie-legal{margin:clamp(50px,6vw,90px) 0 0;font:400 11px/1.5 var(--fc);letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.55)}
body.l-cantera .wa{background:var(--cn-carbon)}
@media (prefers-reduced-motion:reduce){.cn-bajar span{animation:none;transform:none}.cn-filas .cn-fl,.cn-boton,.cn-barra,.cn-menu summary span{transition:none}}
@media (max-width:980px){
  .cn-intro-txt{margin-left:30%}
  .cn-sv .cn-in,.cn-msg .cn-in,.cn-res-pri,.cn-contacto .cn-in{grid-template-columns:minmax(0,1fr)}
  .cn-sv-txt{padding-left:0;max-width:none}
  .cn-sv-foto{position:static}
  .cn-sv-foto img{aspect-ratio:4/3;max-height:none}
  .cn-msg-txt,.cn-res-txt,.cn-ct-txt{max-width:none}
  body.l-cantera .sobre .s-in{grid-template-columns:minmax(0,1fr)}
  body.l-cantera .sobre .retrato{min-height:0}
  body.l-cantera .sobre .retrato img{position:static;aspect-ratio:4/3}
  body.l-cantera .sobre .s-in>div{padding:60px clamp(16px,4.2vw,60px);max-width:none}
  body.l-cantera .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-cantera .faq-l h2,body.l-cantera #faq details{grid-column:1;grid-row:auto}
  .cn-pie-cols{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){
  body.l-cantera .cn-barra .in{height:64px}
  .cn-wa{display:none}
  .cn-nombre{font-size:clamp(38px,11vw,56px);letter-spacing:.04em}
  .cn-giro{font-size:11px}
  .cn-intro-txt{margin:36px 0 0}
  .cn-cab{flex-direction:column;align-items:flex-start}
  .cn-mos{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .cn-trabajo .cn-mos figure[class]{grid-column:span 1}
  .cn-trabajo .cn-mos figure[class] img{aspect-ratio:4/5}
  .cn-trabajo .cn-mos figure[class]:first-child,.cn-trabajo .cn-mos figure[class]:last-child:nth-child(even){grid-column:span 2}
  .cn-trabajo .cn-mos figure[class]:first-child img,.cn-trabajo .cn-mos figure[class]:last-child:nth-child(even) img{aspect-ratio:4/3}
  .cn-mos figcaption a{font-size:11px}
  .cn-msg-fotos{gap:12px}
  .cn-contacto dl div{grid-template-columns:1fr;gap:2px}
  .cn-mapa{height:340px}
  .cn-pie-cols{grid-template-columns:minmax(0,1fr)}
  .cn-panel a:not(.cn-boton){font-size:24px}
}
`;
