// Opción AW "Oficio" (8-dic-2026). Única referencia: laurencemcintosh.co.uk (constructora y taller de carpintería
// arquitectónica, Edimburgo).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Papel gris muy claro (#F3F3F3) y una sola tinta café (#573E30) para todo: letras, líneas y etiquetas.
// 2. Barra mínima: "CONTACT" a la izquierda, "MENU" a la derecha, en mayúsculas chicas de palo seco; arriba, el nombre
//    enorme en serif delgada a todo lo ancho, que al bajar queda chico al centro de la barra.
// 3. Fichas dispersas en una rejilla de 12 columnas con mucho aire: etiqueta diminuta en mayúsculas, titular en serif de
//    32-37 px con "[MORE]" al pie a la derecha y una foto debajo; cada ficha cambia de columna, de ancho y de altura.
// 4. Párrafo centrado en mayúsculas chicas de serif con interlineado amplio y tres columnas separadas por líneas
//    verticales ("Proud members of").
// 5. "Enquire": foto oscura a todo lo ancho con titular blanco centrado, párrafo y "[CONTACT]".
// 6. Pie: datos del estudio y correo en columnas finas, emblema con el año, tres columnas centradas de ligas y una línea.
// Letra: Newsreader (por Louize) y Archivo (por ROM).
//
// Técnica: CSS nativo; un script corto muestra el nombre chico al bajar y cierra el menú. Sin JS todo se ve
// (el menú es un <details>).
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_AW = { titulos: 'Newsreader', cuerpo: 'Newsreader', ui: 'Archivo', estilo: 'elegante' };
export const URL_FUENTES_AW = 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;1,6..72,300&family=Archivo:wght@500;600&display=swap';
export const MAX_SERVICIOS = 8;

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Año de fundación si alguna cifra lo trae ("Desde 1972"); si no, vacío. */
export function anio(cifras = []) {
  for (const c of cifras) { const m = String(c).match(/\b(19[0-9]{2}|20[0-9]{2})\b/); if (m) return m[1]; }
  return '';
}

/** Cifra en etiqueta chica y texto en serif ("+160 obras entregadas" → "+160" y "obras entregadas"). */
export function cifra(x) {
  const s = String(x || '').trim();
  const m = s.match(/^([+]?[\d.,]+[%+]?|desde\s+\d{4})\s+(.+)$/i);
  if (m) return [m[1], m[2]];
  const ps = s.split(/\s+/);
  return ps.length > 1 ? [ps[0], ps.slice(1).join(' ')] : ['', s];
}

const mas = (texto, attrs) => `<a class="of-mas"${attrs}>[${esc(texto)}]</a>`;

/** Una ficha: etiqueta diminuta, titular en serif con "[Más]" al pie y una foto debajo (cualquiera puede faltar). */
export function ficha({ etq = '', titulo = '', texto = '', enlace = null, foto = null, img, cls = '', h = 'h3' }) {
  const cab = titulo || enlace ? `<div class="of-ficha-cab">${titulo ? `<${h} class="of-t${titulo.length > 90 ? ' largo' : ''}">${esc(titulo)}</${h}>` : '<span></span>'}${enlace ? mas(enlace[0], enlace[1]) : ''}</div>` : '';
  return `<article class="of-ficha${foto ? '' : ' sin-foto'}${cls ? ` ${cls}` : ''}">${etq ? `<p class="of-etq">${esc(etq)}</p>` : ''}${cab}${texto ? `<p class="of-ficha-txt">${esc(texto)}</p>` : ''}${foto ? `<figure>${img(foto)}</figure>` : ''}</article>`;
}

const cabecera = (etq, titulo) => `<header class="of-sec-cab">${etq ? `<p class="of-etq">${esc(etq)}</p>` : ''}<h2>${esc(titulo)}</h2></header>`;

/** Portada: el nombre enorme a todo lo ancho y las dos primeras fichas (el titular con la foto principal y la de trabajos). */
export function portadaOficio({ nombre, logoHTML, titular, etiqueta, subtitulo, foto, foto2, img, enPortada, masSobre, masTrabajo }) {
  if (foto?.url) enPortada.add(foto.url);
  if (foto2?.url) enPortada.add(foto2.url);
  const n = Math.max(8, [...String(nombre)].length);
  const marca = /<img/.test(logoHTML || '') ? `<span class="of-gigante con-logo">${logoHTML}</span>` : `<p class="of-gigante" style="--n:${n}">${esc(nombre)}</p>`;
  const intro = ficha({ titulo: titular, enlace: masSobre, foto, img, cls: 'f-intro', h: 'h1' });
  const port = subtitulo || foto2 ? ficha({ etq: etiqueta, titulo: subtitulo, enlace: masTrabajo, foto: foto2, img, cls: 'f-port' }) : '';
  return `<section class="of-portada" id="inicio"><div class="of-in">${marca}<div class="of-fichas of-par">${intro}${port}</div></div></section>`;
}

/** Servicios: una ficha por servicio, con su foto si la hay y "[Cotizar]" a WhatsApp. */
export function serviciosOficio({ etiqueta, seccion = '', titulo, texto, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const fs = grupos.slice(0, MAX_SERVICIOS).map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return ficha({ etq: precio ? `${etiqueta} · ${precio}` : etiqueta, titulo: g.nombre, texto: det, enlace: ['Cotizar', waFoto({ nombre: g.nombre })], foto: fotos[k] || null, img });
  }).join('');
  const resto = grupos.slice(MAX_SERVICIOS).map((g) => `<li><a${waFoto({ nombre: g.nombre })}>${esc(g.nombre)}</a></li>`).join('');
  return `<section class="of-sec of-sv" id="servicios"><div class="of-in">${cabecera(seccion, titulo)}${texto ? `<p class="of-sec-intro">${esc(texto)}</p>` : ''}<div class="of-fichas">${fs}</div>${resto ? `<ul class="of-mas-sv">${resto}</ul>` : ''}</div></section>`;
}

/** Trabajos: las fotos con nombre llevan su ficha completa; las demás, solo la foto, en la misma rejilla dispersa. */
export function trabajoOficio({ etiqueta, titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fs = fotos.map((x) => (x.tipo === 'foto_producto' && x.nombre ? ficha({ etq: etiqueta, titulo: x.nombre, enlace: ['Ver', waFoto(x)], foto: x, img }) : ficha({ foto: x, img }))).join('');
  return `<section class="of-sec of-trabajo" id="trabajo"><div class="of-in">${cabecera(etiqueta, titulo)}<div class="of-fichas">${fs}</div></div></section>`;
}

/** Sobre: ficha con la foto del fundador (si hay), párrafo centrado en mayúsculas y las cifras en tres columnas. */
export function sobreOficio({ titulo, texto, firma, foto, cifras, img }) {
  if (!texto && !foto) return '';
  const cfs = cifras.slice(0, 3).map((x) => { const [a, b] = cifra(x); return `<li><span>${a ? esc(a) : '&#160;'}</span><b>${esc(b)}</b></li>`; }).join('');
  const fichaF = foto ? `<div class="of-fichas of-solo">${ficha({ etq: titulo, titulo: firma, foto, img, cls: 'f-sobre' })}</div>` : '';
  return `<section class="of-sec of-sobre" id="sobre"><div class="of-in">${fichaF}<div class="of-sobre-txt">${foto ? '' : `<h2 class="of-mini">${esc(titulo)}</h2>`}${parrafosHTML(texto, 'of-cap')}${firma && !foto ? `<p class="of-firma">${esc(firma)}</p>` : ''}</div>${cfs ? `<ul class="of-cols">${cfs}</ul>` : ''}</div></section>`;
}

/** Proceso: titular centrado y los pasos en columnas separadas por líneas verticales. */
export function procesoOficio({ etiqueta, titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span>Paso ${k + 1}</span><b>${esc(a.trim())}</b>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="of-sec of-proceso" id="proceso"><div class="of-in">${cabecera(etiqueta, titulo)}<ol class="of-cols n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Reseñas: fichas sin foto con la cita en serif y el nombre entre corchetes. */
export function resenasOficio({ etiqueta, titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const fs = testimonios.map((x) => `<article class="of-ficha sin-foto of-cita"><p class="of-etq">${esc(etiqueta)}</p><blockquote><p>&#8220;${esc(x.texto)}&#8221;</p>${x.nombre ? `<cite>[${esc(x.nombre)}]</cite>` : ''}</blockquote></article>`).join('');
  const caps = capturas.map((x) => `<article class="of-ficha"><figure class="cap">${img(x)}</figure></article>`).join('');
  return `<section class="of-sec of-resenas" id="resenas"><div class="of-in">${cabecera('', titulo)}<div class="of-fichas of-citas">${fs}${caps}</div></div></section>`;
}

/** Contacto: la banda oscura con foto ("Enquire") y debajo los datos en columnas finas, entre líneas. */
export function contactoOficio({ titulo, texto, wa, cta, tel, dir, zona, horario, email, foto, img, nombre }) {
  const col = (t, v) => (v ? `<div><p class="of-etq">${esc(t)}</p><p>${v}</p></div>` : '');
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const lugar = dir ? `${esc(dir)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">[Cómo llegar]</a>` : zona ? esc(zona) : '';
  const datos = [col(dir ? 'Taller' : 'Dónde trabajamos', lugar), col('Correo y teléfono', [email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''].filter(Boolean).join('<br>')), col('Horario', horario ? esc(horario) : '')].join('');
  return `<section class="of-contacto${foto ? '' : ' sin-foto'}" id="contacto"><div class="of-banda">${foto ? `<figure class="of-banda-foto">${img(foto)}</figure>` : ''}<div class="of-banda-txt"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${mas(cta, wa)}</div></div><div class="of-in"><div class="of-datos">${datos}<div class="of-escribe"><a class="of-caja"${wa}>${esc(cta)}</a></div></div></div></section>`;
}

/** Emblema: estrella de líneas finas, como el del pie del modelo. */
const EMBLEMA = '<svg class="of-emblema" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M20 2v36M2 20h36M7.3 7.3l25.4 25.4M32.7 7.3 7.3 32.7"/><path d="M20 11l9 9-9 9-9-9z"/><path d="M12 8h16M12 32h16M8 12v16M32 12v16"/></g></svg>';

/** Barra: "Contacto" a la izquierda, el nombre chico al centro (al bajar) y "Menú" a la derecha (un <details>). */
export function barraOficio({ nombre, navs, wa, cta }) {
  const links = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra of-barra"><div class="in"><a class="of-b-l" href="#contacto">Contacto</a><a class="of-chico" href="#inicio">${esc(nombre)}</a><details class="of-menu"><summary>Menú</summary><nav class="of-panel">${links}<a class="of-mas"${wa}>[${esc(cta)}]</a></nav></details></div></header>`;
}

/** Pie: emblema con el año, tres columnas centradas de ligas y la línea legal. */
export function pieOficio({ dentro, navs, servicios, wa, tel, email, redes, anio, ciudad }) {
  const col = (t, v) => (v ? `<div><p class="of-etq">${esc(t)}</p>${v}</div>` : '');
  const sv = servicios.slice(0, 5).map((s) => `<a href="#servicios">${esc(s)}</a>`).join('');
  const nos = navs.filter(([id]) => id !== 'contacto' && id !== 'servicios').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const ct = [tel ? `<a${wa}>WhatsApp</a>` : '', email ? `<a href="mailto:${esc(email)}">Correo</a>` : '', ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  const lema = anio ? `Con oficio desde ${anio}` : ciudad ? `Hecho a mano en ${ciudad}` : '';
  return `<footer class="of-pie"><div class="of-in"><div class="of-pie-emb">${EMBLEMA}${anio || ciudad ? `<p>${esc(anio || ciudad)}</p>` : ''}</div><div class="of-pie-cols">${col('Servicios', sv)}${col('Nosotros', nos)}${col('Contacto', ct)}</div><div class="of-pie-legal"><span>${dentro}</span>${lema ? `<span class="of-lema">${esc(lema)}</span>` : ''}</div></div></footer>`;
}

export const JS_OFICIO = `<script>(()=>{const b=document.body;b.classList.add('of-js');const g=document.querySelector('.of-gigante');
const f=()=>b.classList.toggle('of-bajo',!g||g.getBoundingClientRect().bottom<40);addEventListener('scroll',f,{passive:true});f();
const m=document.querySelector('.of-menu');if(m){m.querySelectorAll('.of-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));
addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}})();</script>`;

export function retocarOficio(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraOficio(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieOficio({ ...o, dentro }));
}

export const CSS_OFICIO = `
html:has(body.l-oficio){background:#F3F3F3}
body.l-oficio{--of-papel:#F3F3F3;--of-tinta:var(--banda);--of-linea:color-mix(in srgb,var(--banda) 28%,transparent);background:var(--of-papel);color:var(--of-tinta);font-family:var(--fc);font-weight:300;font-size:16px}
body.l-oficio h1,body.l-oficio h2,body.l-oficio h3{font-family:var(--ft);font-weight:300;letter-spacing:-.01em;line-height:1.08;color:var(--of-tinta);text-transform:none}
body.l-oficio img,body.l-oficio figure{border-radius:0}
body.l-oficio a{color:var(--of-tinta)}
.of-in{max-width:1440px;margin:0 auto;padding:0 12px}
.of-etq{font:600 10px/1.3 "Archivo",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--of-tinta);opacity:.75;margin:0 0 14px}
.of-mas{font:500 10px/1 "Archivo",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--of-tinta)!important;text-decoration:none!important;white-space:nowrap}
.of-mas:hover{opacity:.6}
/* barra mínima */
body.l-oficio .of-barra{position:sticky;top:0;z-index:50;background:var(--of-papel);border:0;box-shadow:none;backdrop-filter:none}
body.l-oficio .of-barra .in{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:44px;max-width:none;padding:0 12px}
.of-b-l,.of-menu summary{font:500 11px/1 "Archivo",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--of-tinta);text-decoration:none}
.of-chico{font:300 17px/1 var(--ft);text-transform:uppercase;letter-spacing:-.01em;color:var(--of-tinta);text-decoration:none;white-space:nowrap;transition:opacity .3s;max-width:52vw;overflow:hidden;text-overflow:ellipsis}
body.l-oficio.of-js:not(.of-bajo) .of-chico{opacity:0;pointer-events:none}
body.l-oficio .of-menu{justify-self:end;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.of-menu summary{list-style:none;cursor:pointer;padding:14px 0;position:relative;z-index:2}
.of-menu summary::-webkit-details-marker{display:none}
.of-menu[open] summary::after{content:" ×"}
body.l-oficio .of-barra .of-panel{position:fixed;left:0;right:0;top:0;padding:80px 16px 50px;background:var(--of-papel);border-bottom:1px solid var(--of-linea);display:flex;flex-direction:column;align-items:center;gap:6px;z-index:1}
.of-panel a:not(.of-mas){font:300 clamp(28px,3vw,40px)/1.25 var(--ft);color:var(--of-tinta);text-decoration:none}
.of-panel a:not(.of-mas):hover{font-style:italic}
.of-panel .of-mas{margin-top:22px}
/* el nombre enorme */
.of-gigante{display:block;margin:0;padding-top:2px;text-align:center;font:300 min(calc(129vw / var(--n,14)),11vw,170px)/.92 var(--ft);letter-spacing:-.02em;text-transform:uppercase;color:var(--of-tinta);white-space:nowrap}
.of-gigante.con-logo{display:flex;justify-content:center;padding:10px 0}
.of-gigante .logo{height:clamp(70px,9vw,130px);width:auto}
/* fichas dispersas */
.of-portada{padding-bottom:clamp(80px,9vw,140px)}
.of-fichas{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:12px;row-gap:clamp(70px,9vw,150px);align-items:start}
.of-par{margin-top:clamp(120px,15vw,230px)}
.of-ficha{min-width:0}
.of-ficha-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:30px}
body.l-oficio .of-t{font:300 clamp(26px,2.4vw,37px)/1.1 var(--ft);letter-spacing:-.01em;margin:0;max-width:20em}
body.l-oficio .of-t.largo{font-size:clamp(22px,1.9vw,29px)}
body.l-oficio .f-intro h1.of-t{font-size:clamp(26px,2.2vw,32px);max-width:12em}
.of-ficha-txt{font:300 17px/1.45 var(--fc);margin:-14px 0 28px;max-width:30em;opacity:.9}
.of-ficha figure{margin:0;overflow:hidden}
.of-ficha img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;transition:transform .8s ease}
.of-ficha:hover img{transform:scale(1.025)}
.of-fichas>.of-ficha:nth-child(6n+1){grid-column:1/span 4}
.of-fichas>.of-ficha:nth-child(6n+2){grid-column:7/span 6;margin-top:clamp(80px,10vw,150px)}
.of-fichas>.of-ficha:nth-child(6n+2) img{aspect-ratio:16/10}
.of-fichas>.of-ficha:nth-child(6n+3){grid-column:2/span 3}
.of-fichas>.of-ficha:nth-child(6n+3) img{aspect-ratio:3/4}
.of-fichas>.of-ficha:nth-child(6n+4){grid-column:8/span 5;margin-top:clamp(60px,8vw,120px)}
.of-fichas>.of-ficha:nth-child(6n+5){grid-column:1/span 5}
.of-fichas>.of-ficha:nth-child(6n+5) img{aspect-ratio:3/2}
.of-fichas>.of-ficha:nth-child(6n){grid-column:9/span 3;margin-top:clamp(80px,12vw,180px)}
.of-fichas>.of-ficha:nth-child(6n) img{aspect-ratio:3/4}
.of-fichas>.of-ficha.sin-foto{align-self:start}
.of-par>.f-intro{grid-column:1/span 4}
.of-par>.f-port{grid-column:7/span 6;margin-top:clamp(140px,19vw,280px)}
.of-solo>.of-ficha{grid-column:8/span 4!important;margin:0!important}
/* secciones */
.of-sec{padding:clamp(70px,8vw,130px) 0}
.of-sec-cab{text-align:center;margin:0 auto clamp(50px,6vw,90px);max-width:820px}
body.l-oficio .of-sec-cab h2{font-size:clamp(34px,3.2vw,48px);margin:0}
.of-sec-intro{text-align:center;max-width:36em;margin:-40px auto clamp(50px,6vw,90px);font:300 18px/1.5 var(--fc)}
.of-mas-sv{list-style:none;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 30px;margin:clamp(60px,7vw,100px) 0 0;padding:0}
.of-mas-sv a{font:300 22px/1.3 var(--ft);text-decoration:none}
/* sobre: párrafo centrado en mayúsculas chicas y columnas con líneas */
.of-sobre .of-solo{margin-bottom:clamp(70px,8vw,120px)}
.of-sobre-txt{max-width:860px;margin:0 auto;text-align:center}
body.l-oficio .of-mini{font:500 10px/1.3 "Archivo",sans-serif;letter-spacing:.1em;text-transform:uppercase;opacity:.75;margin:0 0 26px}
.of-cap{font:400 13px/2.05 var(--fc);letter-spacing:.06em;text-transform:uppercase;margin:0 0 18px}
.of-firma{font:300 italic 18px/1.4 var(--fc);margin:22px 0 0}
.of-cols{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));max-width:900px;margin:clamp(60px,7vw,100px) auto 0;padding:0}
.of-cols.n4{grid-template-columns:repeat(4,minmax(0,1fr));max-width:1200px}
.of-cols li{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px clamp(14px,2vw,30px) 14px;border-left:1px solid var(--of-linea)}
.of-cols li:first-child{border-left:0}
.of-cols span{font:500 10px/1.3 "Archivo",sans-serif;letter-spacing:.1em;text-transform:uppercase;opacity:.7;padding:0 12px 12px;border-bottom:1px solid var(--of-linea);margin-bottom:16px;min-width:50%}
.of-cols b{font:300 21px/1.25 var(--ft);max-width:12em}
.of-cols p{font:300 16px/1.5 var(--fc);margin:12px 0 0;opacity:.9}
/* proceso */
.of-proceso{border-top:1px solid var(--of-linea)}
.of-proceso .of-cols{margin-top:0}
/* reseñas */
.of-citas{row-gap:clamp(50px,6vw,90px)}
.of-cita blockquote{margin:0;padding:0;border:0;background:none;box-shadow:none}
.of-cita blockquote p{font:300 clamp(22px,1.9vw,28px)/1.25 var(--ft);margin:0}
.of-cita cite{display:block;margin-top:18px;font:500 10px/1.3 "Archivo",sans-serif;font-style:normal;letter-spacing:.06em;text-transform:uppercase}
.of-citas>.of-ficha:nth-child(n){margin-top:0}
.of-citas>.of-ficha:nth-child(3n+1){grid-column:1/span 5}
.of-citas>.of-ficha:nth-child(3n+2){grid-column:8/span 5;margin-top:clamp(60px,8vw,120px)}
.of-citas>.of-ficha:nth-child(3n){grid-column:4/span 5}
.of-ficha .cap img{aspect-ratio:auto}
/* preguntas */
body.l-oficio #faq{padding:clamp(70px,8vw,130px) 0;border-top:1px solid var(--of-linea)}
body.l-oficio #faq .wrap{max-width:900px;padding:0 16px}
body.l-oficio #faq .faq-l h2{text-align:center;font-size:clamp(34px,3.2vw,48px);margin:0 0 50px}
body.l-oficio #faq details{border:0;border-top:1px solid var(--of-linea);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-oficio #faq details:last-of-type{border-bottom:1px solid var(--of-linea)}
body.l-oficio #faq summary{font:300 clamp(20px,1.7vw,24px)/1.3 var(--ft);color:var(--of-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:22px 0}
body.l-oficio #faq summary::-webkit-details-marker{display:none}
body.l-oficio #faq summary::after{content:"[+]";font:500 10px/1 "Archivo",sans-serif;letter-spacing:.06em}
body.l-oficio #faq details[open] summary::after{content:"[−]"}
body.l-oficio #faq details p{font:300 17px/1.5 var(--fc);color:var(--of-tinta);margin:0 0 24px;max-width:60ch}
/* contacto: banda oscura con foto y datos en columnas */
.of-contacto{padding:0 0 clamp(40px,5vw,60px)}
.of-banda{position:relative;min-height:clamp(380px,41vw,590px);display:grid;place-items:center;background:var(--of-tinta);overflow:hidden}
.of-banda-foto{position:absolute;inset:0;margin:0}
.of-banda-foto img{width:100%;height:100%;object-fit:cover}
.of-banda-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(25,18,12,.5),rgba(25,18,12,.42))}
.of-banda-txt{position:relative;z-index:1;text-align:center;color:#FFFFFF;max-width:640px;padding:60px 16px}
body.l-oficio .of-banda-txt h2{color:#FFFFFF;font-size:clamp(32px,2.6vw,40px);margin:0 0 18px}
.of-banda-txt p{font:300 17px/1.45 var(--fc);margin:0 0 26px}
.of-banda-txt .of-mas{color:#FFFFFF!important}
.of-datos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.4fr);gap:24px;padding:34px 0;margin-top:10px;border-top:1px solid var(--of-linea);border-bottom:1px solid var(--of-linea)}
.of-datos .of-etq{margin-bottom:8px}
.of-datos p:not(.of-etq){font:300 16px/1.45 var(--fc);margin:0}
.of-datos a{text-decoration:none}
.of-datos a[href^="https://www.google"]{font:500 10px/2.4 "Archivo",sans-serif;letter-spacing:.06em;text-transform:uppercase}
.of-escribe{display:flex;align-items:flex-start;justify-content:flex-end}
.of-caja{display:block;width:100%;max-width:420px;border:1px solid var(--of-linea);padding:13px 16px;font:500 10px/1.2 "Archivo",sans-serif;letter-spacing:.3em;text-transform:uppercase;text-align:center;text-decoration:none!important;transition:background .2s}
.of-caja:hover{background:color-mix(in srgb,var(--banda) 8%,transparent)}
/* pie */
body.l-oficio .of-pie{margin:0;border:0;background:var(--of-papel);color:var(--of-tinta);padding:clamp(60px,7vw,100px) 0 20px;text-align:center}
.of-pie-emb{display:flex;flex-direction:column;align-items:center;gap:10px;opacity:.85}
.of-pie-emb p{font:400 15px/1 var(--fc);letter-spacing:.2em;margin:0}
.of-pie-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));max-width:900px;margin:clamp(60px,6vw,90px) auto 0;gap:30px}
.of-pie-cols>div{display:flex;flex-direction:column;align-items:center;gap:6px}
body.l-oficio .of-pie-cols a{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:300 15px/1.4 var(--fc);color:var(--of-tinta);opacity:.8;text-decoration:none}
body.l-oficio .of-pie-cols a:hover{opacity:1;font-style:italic}
.of-pie-legal{display:flex;justify-content:space-between;gap:20px;margin-top:clamp(60px,7vw,100px);padding-top:16px;border-top:1px solid var(--of-linea);font:500 9px/1.5 "Archivo",sans-serif;letter-spacing:.08em;text-transform:uppercase;text-align:left}
.of-lema{opacity:.55;letter-spacing:.3em}
body.l-oficio .wa{background:var(--of-tinta)}
@media (prefers-reduced-motion:reduce){.of-ficha img,.of-chico{transition:none}.of-ficha:hover img{transform:none}}
@media (max-width:860px){
  .of-fichas{grid-template-columns:minmax(0,1fr);row-gap:70px}
  .of-fichas>.of-ficha:nth-child(n),.of-par>.f-intro,.of-par>.f-port,.of-solo>.of-ficha{grid-column:1!important;margin-top:0!important}
  .of-citas>.of-ficha:nth-child(n){grid-column:1}
  .of-par{margin-top:60px}
  .of-ficha{text-align:center}
  .of-ficha-cab{flex-direction:column;align-items:center;gap:14px;margin-bottom:26px}
  .of-ficha-txt{margin:-8px auto 24px}
  .of-fichas>.of-ficha:nth-child(n) img{aspect-ratio:4/5}
  .of-fichas>.of-ficha:nth-child(2n) img{aspect-ratio:4/3}
  .of-cols,.of-cols.n4{grid-template-columns:minmax(0,1fr);gap:34px}
  .of-cols li{border-left:0}
  .of-datos{grid-template-columns:minmax(0,1fr);text-align:center}
  .of-escribe{justify-content:center}
  .of-pie-cols{grid-template-columns:minmax(0,1fr)}
  .of-pie-legal{flex-direction:column;align-items:center;text-align:center}
}
`;
