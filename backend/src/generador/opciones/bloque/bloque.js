// Opción AX "Bloque" (8-dic-2026). Única referencia: infinitybuilt.com.au (constructora de casas a la medida, Melbourne).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo pastel (#E7F1DB), tinta casi negra (#272727), bandas casi negras y una gris verdosa (#898F8C).
// 2. Logotipo de palo seco negrísimo en dos renglones con "™"; menú a la derecha en mayúsculas chicas negritas.
// 3. Portada: foto enmarcada a lo ancho con el titular encima abajo a la derecha, un renglón negro grueso y otro delgado.
// 4. Presentación: etiqueta espaciada a la izquierda, texto en columna con la primera frase en negritas y un sello
//    circular con el nombre repetido que gira.
// 5. Banda casi negra: etiqueta, flechas en círculo y carrusel de proyectos con "calle | colonia" (delgada | negrita),
//    tipo y año en mayúsculas chicas y una pastilla negra ("Coming soon").
// 6. Servicios: foto grande a la izquierda; etiqueta, lista numerada con número volado y líneas, liga con flecha.
// 7. Reseñas: etiqueta, titular en mayúsculas, estrellas a la derecha; tres citas con línea vertical, nombre y estrellas.
// 8. Banda negra con texto y foto; banda gris con titular de mayúsculas (primera palabra delgada) y foto; cita grande
//    blanca sobre foto oscurecida; pie pastel con el logotipo enorme y columnas "Who / What / Connect".
// Letra: Inter Tight (por PP Neue Montreal), en todos sus pesos.
//
// Técnica: CSS nativo; un script corto mueve el carrusel con las flechas y cierra el menú. Sin JS el carrusel se
// desliza con el dedo y el menú (un <details>) funciona igual.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_AX = { titulos: 'Inter Tight', cuerpo: 'Inter Tight', ui: 'Inter Tight', estilo: 'moderno' };
export const URL_FUENTES_AX = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@200;400;500;700;900&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** El nombre en dos renglones parejos para el logotipo (una sola palabra queda en uno). */
export function renglones(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/);
  if (ps.length < 2) return [ps.join(' ')];
  let mejor = 1, dif = Infinity;
  for (let k = 1; k < ps.length; k++) { const d = Math.abs(ps.slice(0, k).join(' ').length - ps.slice(k).join(' ').length); if (d < dif) { dif = d; mejor = k; } }
  return [ps.slice(0, mejor).join(' '), ps.slice(mejor).join(' ')];
}

/** Titular en dos partes: la primera en negritas y el resto delgado (por el primer punto o coma; si no, por la mitad). */
export function partir(texto) {
  const s = String(texto || '').trim();
  const p = s.match(/^(.+?[.:;,])\s+(.+)$/);
  if (p) return [p[1], p[2]];
  const ps = s.split(/\s+/);
  if (ps.length < 3) return [s, ''];
  // Sin dejar al final del primer renglón una palabra de enlace ("en", "de", "y"...): se pasa al segundo.
  let k = Math.ceil(ps.length / 2);
  while (k > 1 && /^(a|al|con|de|del|el|en|la|las|los|para|por|sin|tu|tus|su|sus|un|una|y|e|o)$/i.test(ps[k - 1])) k--;
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

/** "Casa en Temozón" → ["Casa", "Temozón"]: delgada | negrita, como "Millers Rd | Seaholme". */
export function nombreProyecto(n) {
  const s = String(n || '').trim();
  const m = s.match(/^(.+?)\s+(?:en|·|\||-|—)\s+(.+)$/i);
  return m ? [m[1], m[2]] : [s, ''];
}

/** Logotipo de dos renglones negrísimo con su "™"; o el logo del cliente. */
export function logotipo({ logoHTML, nombre, cls = '' }) {
  if (/<img/.test(logoHTML || '')) return `<span class="bq-logo con-logo ${cls}">${logoHTML}</span>`;
  const r = renglones(nombre);
  const l = Math.max(8, ...r.map((x) => [...x].length));
  return `<span class="bq-logo ${cls}" style="--l:${l}">${r.map((x, k) => `<span>${esc(x)}${k === r.length - 1 ? '<sup>&#8482;</sup>' : ''}</span>`).join('')}</span>`;
}

const FLECHA = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.3" d="M2 8h11M9 4l4 4-4 4"/></svg>';
const ESTRELLAS = '<span class="bq-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';
const liga = (t, attrs) => `<a class="bq-liga"${attrs}>${esc(t)} ${FLECHA}</a>`;

/** Sello circular: el nombre repetido alrededor de un círculo, girando despacio. */
export function sello(nombre) {
  const t = `${String(nombre || '').toUpperCase()} · `;
  const rep = t.repeat(Math.max(2, Math.ceil(46 / t.length)));
  return `<svg class="bq-sello" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="bq-circ" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0"/></defs><text><textPath href="#bq-circ" textLength="288" lengthAdjust="spacingAndGlyphs">${esc(rep)}</textPath></text></svg>`;
}

/** Portada: la foto enmarcada con el titular encima (negritas y delgada) y la presentación con el sello. */
export function portadaBloque({ nombre, titular, etiqueta, lead, texto, foto, img, enPortada, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  const [a, b] = partir(titular);
  const h1 = `<h1><b>${esc(a)}</b>${b ? ` <span>${esc(b)}</span>` : ''}</h1>`;
  const hero = `<section class="bq-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="bq-in"><div class="bq-marco">${foto?.url ? `<figure>${img(foto, { eager: true })}</figure>` : ''}${h1}</div></div></section>`;
  const intro = `<section class="bq-intro"><div class="bq-in"><p class="bq-etq">${esc(etiqueta)}</p><div class="bq-intro-txt">${lead ? `<p class="bq-lead">${esc(lead)}</p>` : ''}${texto ? `<p>${esc(texto)}</p>` : ''}<p>${liga(cta, wa)}</p></div>${sello(nombre)}</div></section>`;
  return hero + intro;
}

/** Proyectos en banda casi negra: etiqueta, flechas en círculo y carrusel con nombre delgada | negrita y tipo. */
export function proyectosBloque({ etiqueta, titulo, fotos, img, waFoto, tipo }) {
  if (!fotos.length) return '';
  const cards = fotos.map((x) => {
    const con = x.tipo === 'foto_producto' && x.nombre;
    const [a, b] = con ? nombreProyecto(x.nombre) : ['', ''];
    return `<figure class="bq-pr">${img(x)}${con ? `<figcaption><a${waFoto(x)}><span class="bq-pr-n">${esc(a)}${b ? ` | <b>${esc(b)}</b>` : ''}</span><small>${esc(tipo)}</small></a></figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="bq-proyectos" id="trabajo"><div class="bq-in"><div class="bq-pr-cab"><div><p class="bq-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div><div class="bq-flechas"><button type="button" class="bq-ant" aria-label="Anteriores">${FLECHA}</button><button type="button" class="bq-sig" aria-label="Siguientes">${FLECHA}</button></div></div></div><div class="bq-car" tabindex="0" aria-label="${esc(titulo)}">${cards}</div></section>`;
}

/** Servicios: foto grande a la izquierda y la lista numerada con número volado y líneas. */
export function serviciosBloque({ etiqueta, titulo, grupos, foto, img, waFoto, precios, enlace }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><a${waFoto({ nombre: g.nombre })}><sup>${k + 1}</sup><span><b>${esc(g.nombre)}</b>${det ? `<small>${esc(det)}</small>` : ''}</span>${precio ? `<em>${esc(precio)}</em>` : ''}</a></li>`;
  }).join('');
  return `<section class="bq-sv${foto ? '' : ' sin-foto'}" id="servicios"><div class="bq-in">${foto ? `<figure class="bq-sv-foto">${img(foto)}</figure>` : ''}<div class="bq-sv-txt"><p class="bq-etq">${esc(etiqueta)}</p><h2 class="bq-oculto">${esc(titulo)}</h2><ol>${lis}</ol>${enlace ? `<p>${liga(enlace[0], enlace[1])}</p>` : ''}</div></div></section>`;
}

/** Reseñas: etiqueta, titular de mayúsculas con estrellas a la derecha y citas en columnas con línea vertical. */
export function resenasBloque({ etiqueta, titulo, testimonios, capturas, img, wa, cta }) {
  if (!testimonios.length && !capturas.length) return '';
  const qs = testimonios.map((x) => `<blockquote><p>&#8220;${esc(x.texto)}&#8221;</p><div class="bq-cita-pie">${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}${ESTRELLAS}</div></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="cap">${img(x)}</figure>`).join('');
  return `<section class="bq-res" id="resenas"><div class="bq-in"><div class="bq-res-cab"><div><p class="bq-etq">${esc(etiqueta)}</p><h2>${esc(titulo)}</h2></div><p class="bq-cinco">${ESTRELLAS}<small>Opiniones de clientes</small></p></div><div class="bq-citas n${Math.min(testimonios.length + capturas.length, 3)}">${qs}${caps}</div><p class="bq-res-ligas">${liga(cta, wa)}</p></div></section>`;
}

/** Banda negra con texto y foto (quiénes somos). */
export function sobreBloque({ etiqueta, texto, firma, foto, img, cifras }) {
  if (!texto && !foto) return '';
  const cfs = cifras.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('');
  return `<section class="bq-sobre${foto ? '' : ' sin-foto'}" id="sobre"><div class="bq-in"><div class="bq-sobre-txt"><h2 class="bq-etq">${esc(etiqueta)}</h2>${parrafosHTML(texto, 'bq-p')}${firma ? `<p class="bq-firma">${esc(firma)}</p>` : ''}${cfs ? `<ul class="bq-cifras">${cfs}</ul>` : ''}</div>${foto ? `<figure class="bq-sobre-foto">${img(foto)}</figure>` : ''}</div></section>`;
}

/** Banda gris: titular de mayúsculas con la primera palabra delgada, pasos en párrafos y una foto. */
export function procesoBloque({ titulo, pasos, foto, img }) {
  if (pasos.length < 3) return '';
  const [p0, ...pr] = String(titulo).split(/\s+/);
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><b><sup>${k + 1}</sup>${esc(a.trim())}</b>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="bq-proceso${foto ? '' : ' sin-foto'}" id="proceso"><div class="bq-in"><div class="bq-pc-txt"><h2><span>${esc(p0)}</span>${pr.length ? ` ${esc(pr.join(' '))}` : ''}</h2><ol>${lis}</ol></div>${foto ? `<figure class="bq-pc-foto">${img(foto)}</figure>` : ''}</div></section>`;
}

/** Cita grande blanca sobre una foto oscurecida. */
export function citaBloque({ texto, nombre, foto, img }) {
  if (!texto) return '';
  return `<section class="bq-cita${foto ? '' : ' sin-foto'}">${foto ? `<figure class="bq-cita-foto">${img(foto)}</figure>` : ''}<div class="bq-in"><blockquote><p>&#8220;${esc(texto)}&#8221;</p>${nombre ? `<cite>&#8211; ${esc(nombre)}</cite>` : ''}</blockquote></div></section>`;
}

/** Contacto en banda casi negra: titular de mayúsculas negritas y delgadas, datos en columnas y botón. */
export function contactoBloque({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const [a, b] = partir(titulo);
  const col = (t, v) => (v ? `<div><p class="bq-etq">${esc(t)}</p><p>${v}</p></div>` : '');
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const datos = [col('Dónde', dir ? `${esc(dir)}<br>${liga('Cómo llegar', ` href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener"`)}` : zona ? esc(zona) : ''), col('WhatsApp y correo', [tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].filter(Boolean).join('<br>')), col('Horario', horario ? esc(horario) : '')].join('');
  return `<section class="bq-contacto" id="contacto"><div class="bq-in"><h2><b>${esc(a)}</b>${b ? ` <span>${esc(b)}</span>` : ''}</h2><div class="bq-ct-fila">${texto ? `<p class="bq-ct-txt">${esc(texto)}</p>` : ''}<a class="bq-boton"${wa}>${esc(cta)} ${FLECHA}</a></div>${datos ? `<div class="bq-ct-datos">${datos}</div>` : ''}</div></section>`;
}

/** Barra: el logotipo a la izquierda y el menú en mayúsculas a la derecha; en celular, un <details> de tres rayas. */
export function barraBloque({ logo, navs, wa, cta }) {
  const items = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']];
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra bq-barra"><div class="in"><a class="bq-inicio" href="#inicio">${logo}</a><nav class="bq-nav">${links}</nav><details class="bq-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="bq-panel">${links}<a class="bq-boton"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie pastel: el logotipo enorme y columnas "Dónde / Qué / Síguenos"; línea legal abajo. */
export function pieBloque({ dentro, logo, navs, tel, wa, email, dir, redes }) {
  const col = (t, v) => (v ? `<div><p class="bq-etq">${esc(t)}</p>${v}</div>` : '');
  const quien = [dir ? `<span>${esc(dir)}</span>` : '', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const que = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = [`<a${wa}>WhatsApp</a>`, ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  return `<footer class="bq-pie"><div class="bq-in"><div class="bq-pie-arr"><a class="bq-pie-logo" href="#inicio">${logo}</a>${col('Dónde', quien)}${col('Qué', que)}${col('Síguenos', rs)}</div><div class="bq-pie-legal"><span>${dentro}</span><a href="#inicio">Volver arriba &#8593;</a></div></div></footer>`;
}

export const JS_BLOQUE = `<script>(()=>{document.querySelectorAll('.bq-proyectos').forEach(s=>{const g=s.querySelector('.bq-car'),a=s.querySelector('.bq-ant'),b=s.querySelector('.bq-sig');if(!g||!a||!b)return;
const paso=()=>{const f=g.querySelector('.bq-pr');return f?f.getBoundingClientRect().width+16:g.clientWidth*.8};
const est=()=>{a.disabled=g.scrollLeft<4;b.disabled=g.scrollLeft+g.clientWidth>=g.scrollWidth-4;s.querySelector('.bq-flechas').hidden=g.scrollWidth<=g.clientWidth+4};
a.addEventListener('click',()=>g.scrollBy({left:-paso(),behavior:'smooth'}));b.addEventListener('click',()=>g.scrollBy({left:paso(),behavior:'smooth'}));
g.addEventListener('scroll',est,{passive:true});addEventListener('resize',est,{passive:true});addEventListener('load',est);est()});
const m=document.querySelector('.bq-menu');if(m){m.querySelectorAll('.bq-panel a').forEach(x=>x.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}})();</script>`;

export function retocarBloque(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraBloque(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieBloque({ ...o, logo: o.logoPie, dentro }));
}

export const CSS_BLOQUE = `
html:has(body.l-bloque){background:var(--banda)}
body.l-bloque{--bq-pastel:var(--banda);--bq-tinta:#272727;--bq-gris:#898F8C;background:var(--bq-pastel);color:var(--bq-tinta);font-family:var(--fc);font-weight:400;font-size:15px;letter-spacing:-.01em}
body.l-bloque h1,body.l-bloque h2,body.l-bloque h3{font-family:var(--ft);color:inherit;letter-spacing:-.03em;line-height:1;text-transform:uppercase}
body.l-bloque img,body.l-bloque figure{border-radius:0}
.bq-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,1.75vw,25px)}
.bq-etq{font:500 11px/1.4 var(--fc);letter-spacing:.12em;text-transform:uppercase;margin:0 0 14px}
.bq-oculto{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.bq-liga{display:inline-flex;align-items:center;gap:14px;padding:8px 0 9px;border-bottom:1px solid currentColor;color:inherit!important;text-decoration:none!important;font:400 14px/1 var(--fc)}
.bq-liga svg{transition:transform .25s}
.bq-liga:hover svg{transform:translateX(4px)}
.bq-boton{display:inline-flex;align-items:center;gap:12px;min-height:50px;padding:0 24px;border-radius:999px;background:var(--bq-pastel);color:var(--bq-tinta)!important;font:500 14px/1 var(--fc);text-decoration:none!important;white-space:nowrap}
.bq-est{letter-spacing:3px;font-size:13px}
/* logotipo */
.bq-logo{display:inline-flex;flex-direction:column;font:900 min(clamp(26px,2.6vw,38px),calc(36vw / var(--l,10)))/.82 var(--ft);letter-spacing:-.045em;text-transform:uppercase;color:var(--bq-tinta)}
.bq-logo sup{font:700 .3em/1 var(--fc);letter-spacing:0;vertical-align:top;margin-left:2px;position:relative;top:.2em}
.bq-logo .logo{height:56px;width:auto}
/* barra */
body.l-bloque .bq-barra{position:sticky;top:0;z-index:50;background:var(--bq-pastel);border:0;box-shadow:none;backdrop-filter:none}
body.l-bloque .bq-barra .in{display:flex;align-items:flex-start;justify-content:space-between;gap:30px;max-width:1440px;padding:22px clamp(16px,1.75vw,25px) 20px}
.bq-inicio{text-decoration:none}
body.l-bloque .bq-nav{display:flex;gap:clamp(28px,6vw,95px);padding-top:4px}
.bq-nav a{font:700 11px/1 var(--fc);letter-spacing:.02em;text-transform:uppercase;color:var(--bq-tinta);text-decoration:none}
.bq-nav a:hover{text-decoration:underline}
body.l-bloque .bq-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.bq-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:6px;width:40px;height:40px;cursor:pointer;padding:0 6px;position:relative;z-index:2}
.bq-menu summary::-webkit-details-marker{display:none}
.bq-menu summary span{display:block;height:1.5px;background:var(--bq-tinta);transition:transform .25s,opacity .25s}
.bq-menu[open] summary span:nth-child(1){transform:translateY(7.5px) rotate(45deg)}
.bq-menu[open] summary span:nth-child(2){opacity:0}
.bq-menu[open] summary span:nth-child(3){transform:translateY(-7.5px) rotate(-45deg)}
body.l-bloque .bq-barra .bq-panel{position:fixed;inset:0;background:var(--bq-pastel);padding:110px 16px 40px;display:flex;flex-direction:column;gap:4px;z-index:1;overflow:auto}
.bq-panel a:not(.bq-boton){font:700 34px/1.15 var(--ft);letter-spacing:-.03em;text-transform:uppercase;color:var(--bq-tinta);text-decoration:none;padding:8px 0;border-bottom:1px solid rgba(39,39,39,.25)}
.bq-panel .bq-boton{margin-top:26px;align-self:flex-start;background:var(--bq-tinta);color:var(--bq-pastel)!important}
/* portada: foto enmarcada y titular encima */
.bq-hero{padding:14px 0 0}
.bq-marco{position:relative;min-height:clamp(420px,52vw,760px);background:var(--bq-tinta);overflow:hidden;display:flex;align-items:flex-end;justify-content:flex-end}
.bq-marco figure{position:absolute;inset:0;margin:0}
.bq-marco img{width:100%;height:100%;object-fit:cover}
.bq-marco figure::after{content:"";position:absolute;inset:45% 0 0;background:linear-gradient(transparent,rgba(0,0,0,.35))}
body.l-bloque .bq-hero h1{position:relative;z-index:1;margin:0;padding:0 clamp(16px,1.6vw,22px) clamp(14px,1.4vw,20px);max-width:13em;text-align:right;font-size:clamp(38px,4.45vw,64px);line-height:.98;color:var(--bq-pastel)}
.bq-hero h1 b{display:block;font-weight:700}
.bq-hero h1 span{display:block;font-weight:200}
.bq-hero.sin-foto .bq-marco{min-height:clamp(320px,34vw,500px)}
/* presentación con sello */
.bq-intro{padding:clamp(60px,6vw,90px) 0 clamp(70px,7vw,110px)}
.bq-intro .bq-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr);gap:24px;align-items:start}
.bq-intro-txt{max-width:540px}
.bq-intro-txt p{font:400 15px/1.45 var(--fc);margin:0 0 16px}
.bq-intro-txt .bq-lead{font:500 16px/1.4 var(--fc)}
.bq-sello{justify-self:end;width:clamp(110px,9vw,130px);height:auto;fill:var(--bq-tinta);font:900 14.2px/1 var(--ft);letter-spacing:-.02em;animation:bq-gira 22s linear infinite}
@keyframes bq-gira{to{transform:rotate(360deg)}}
/* proyectos: banda casi negra con carrusel */
.bq-proyectos{background:var(--bq-tinta);color:var(--bq-pastel);padding:clamp(60px,5vw,70px) 0 clamp(50px,5vw,60px)}
.bq-pr-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:34px}
body.l-bloque .bq-pr-cab h2{font:500 clamp(24px,2.2vw,32px)/1.05 var(--ft);letter-spacing:-.03em;margin:0}
.bq-flechas{display:flex;gap:12px}
.bq-flechas button{width:42px;height:42px;border-radius:50%;border:1px solid var(--bq-pastel);background:transparent;color:var(--bq-pastel);display:grid;place-items:center;cursor:pointer;transition:background .2s,color .2s}
.bq-flechas button:hover{background:var(--bq-pastel);color:var(--bq-tinta)}
.bq-flechas .bq-ant svg{transform:scaleX(-1)}
.bq-flechas button:disabled{opacity:.35;cursor:default}
.bq-car{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding-inline:clamp(16px,1.75vw,25px);padding:0 clamp(16px,1.75vw,25px) 6px;scrollbar-width:none;max-width:1440px;margin:0 auto}
.bq-car::-webkit-scrollbar{display:none}
.bq-pr{flex:0 0 clamp(270px,24.6vw,354px);margin:0;scroll-snap-align:start}
.bq-pr img{width:100%;aspect-ratio:354/245;object-fit:cover}
.bq-pr figcaption{padding-top:14px}
.bq-pr figcaption a{display:flex;flex-direction:column;gap:6px;color:var(--bq-pastel);text-decoration:none}
.bq-pr-n{font:200 18px/1.15 var(--fc);text-transform:uppercase;letter-spacing:-.02em}
.bq-pr-n b{font-weight:500}
.bq-pr small{font:400 10px/1.3 var(--fc);letter-spacing:.04em;text-transform:uppercase;opacity:.85}
/* servicios: foto grande y lista numerada */
.bq-sv{padding:clamp(24px,2vw,30px) 0 clamp(60px,6vw,90px)}
.bq-sv .bq-in{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:24px;align-items:center}
.bq-sv.sin-foto .bq-in{grid-template-columns:minmax(0,1fr);max-width:900px}
.bq-sv-foto{margin:0}
.bq-sv-foto img{width:100%;aspect-ratio:850/695;object-fit:cover}
.bq-sv-txt .bq-etq{max-width:26em;line-height:1.6;margin-bottom:40px}
.bq-sv ol{list-style:none;margin:0 0 34px;padding:0;border-top:1px solid var(--bq-tinta)}
.bq-sv li{border-bottom:1px solid var(--bq-tinta)}
.bq-sv li a{display:grid;grid-template-columns:20px 1fr auto;gap:0 8px;align-items:baseline;padding:10px 0 9px;color:var(--bq-tinta);text-decoration:none}
.bq-sv sup{font:400 10px/1 var(--fc);align-self:start;padding-top:4px}
.bq-sv li b{display:block;font:400 clamp(18px,1.3vw,19px)/1.25 var(--fc);letter-spacing:-.02em}
.bq-sv li small{display:block;font:400 13px/1.4 var(--fc);opacity:.7;margin-top:3px}
.bq-sv li em{font:500 13px/1 var(--fc);font-style:normal;white-space:nowrap}
.bq-sv li a:hover b{text-decoration:underline}
/* reseñas */
.bq-res{padding:clamp(60px,6vw,90px) 0}
.bq-res-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:clamp(30px,3vw,44px)}
body.l-bloque .bq-res h2{font:500 clamp(24px,2.2vw,32px)/1.05 var(--ft);margin:0;max-width:22em}
.bq-cinco{display:flex;flex-direction:column;align-items:flex-end;gap:4px;margin:0}
.bq-cinco .bq-est{font-size:16px}
.bq-cinco small{font:400 11px/1 var(--fc)}
.bq-citas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.bq-citas.n1{grid-template-columns:minmax(0,1fr);max-width:720px}
.bq-citas.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.bq-citas blockquote{margin:0;padding:0 0 0 18px;border:0;border-left:2px solid var(--bq-tinta);background:none;box-shadow:none;display:flex;flex-direction:column;justify-content:space-between;gap:24px;border-radius:0}
.bq-citas blockquote p{font:400 15px/1.55 var(--fc);margin:0}
.bq-cita-pie{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;border:0;background:none}
.bq-citas cite{font:400 13px/1.3 var(--fc);font-style:normal}
.bq-citas .cap img{width:100%;height:auto}
.bq-res-ligas{margin:clamp(40px,4vw,56px) 0 0}
/* quiénes somos: banda negra */
.bq-sobre{background:var(--bq-tinta);color:var(--bq-pastel);padding:clamp(24px,2vw,30px) 0}
.bq-sobre .bq-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.1fr);gap:clamp(24px,4vw,60px);align-items:start}
.bq-sobre.sin-foto .bq-in{grid-template-columns:minmax(0,1fr);max-width:900px}
.bq-sobre-txt{padding:clamp(20px,2vw,30px) 0}
body.l-bloque .bq-sobre .bq-etq{font:500 11px/1.4 var(--fc);letter-spacing:.12em;margin:0 0 16px}
.bq-p{font:400 15px/1.45 var(--fc);margin:0 0 14px;color:var(--bq-pastel);opacity:.92}
.bq-firma{font:500 14px/1.4 var(--fc);margin:20px 0 0}
.bq-cifras{list-style:none;margin:26px 0 0;padding:0;display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.25)}
.bq-cifras li{padding:10px 0;border-bottom:1px solid rgba(255,255,255,.25);font:500 13px/1.3 var(--fc);text-transform:uppercase;letter-spacing:.04em;background:none;border-radius:0;color:var(--bq-pastel)}
.bq-sobre-foto{margin:0}
.bq-sobre-foto img{width:100%;aspect-ratio:850/540;object-fit:cover}
/* proceso: banda gris */
.bq-proceso{background:var(--bq-gris);color:var(--bq-pastel);padding:clamp(24px,2vw,30px) 0}
.bq-proceso .bq-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:clamp(24px,3vw,40px);align-items:stretch}
.bq-proceso.sin-foto .bq-in{grid-template-columns:minmax(0,1fr);max-width:900px}
.bq-pc-txt{padding:0 0 clamp(20px,2vw,30px)}
body.l-bloque .bq-proceso h2{font:700 clamp(38px,3.6vw,52px)/.98 var(--ft);letter-spacing:-.035em;margin:0 0 clamp(30px,3.5vw,50px);color:var(--bq-pastel)}
.bq-proceso h2 span{font-weight:200}
.bq-proceso ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:18px;max-width:440px}
.bq-proceso li b{display:block;font:500 15px/1.3 var(--fc);margin-bottom:4px}
.bq-proceso li sup{font:400 10px/1 var(--fc);margin-right:8px}
.bq-proceso li p{font:400 14px/1.45 var(--fc);margin:0;opacity:.92}
.bq-pc-foto{margin:0}
.bq-pc-foto img{width:100%;height:100%;min-height:420px;object-fit:cover}
/* cita grande sobre foto */
.bq-cita{position:relative;min-height:clamp(520px,58vw,840px);display:flex;align-items:center;background:var(--bq-tinta);overflow:hidden}
.bq-cita-foto{position:absolute;inset:0;margin:0}
.bq-cita-foto img{width:100%;height:100%;object-fit:cover}
.bq-cita-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.3))}
.bq-cita .bq-in{position:relative;z-index:1;width:100%}
.bq-cita blockquote{margin:0 0 0 clamp(0px,7.5vw,108px);max-width:780px;padding:0;border:0;background:none;box-shadow:none}
.bq-cita blockquote p{font:400 clamp(22px,2.1vw,30px)/1.22 var(--fc);letter-spacing:-.02em;color:#FFFFFF;margin:0}
.bq-cita cite{display:block;margin-top:30px;font:400 clamp(18px,1.6vw,22px)/1.2 var(--fc);font-style:normal;color:#FFFFFF}
/* contacto: banda casi negra */
.bq-contacto{background:var(--bq-tinta);color:var(--bq-pastel);padding:clamp(70px,7vw,110px) 0}
body.l-bloque .bq-contacto h2{font-size:clamp(40px,5.2vw,76px);line-height:.95;margin:0 0 40px;color:var(--bq-pastel)}
.bq-contacto h2 b{display:block;font-weight:700}.bq-contacto h2 span{display:block;font-weight:200}
.bq-ct-fila{display:flex;justify-content:space-between;align-items:center;gap:30px;padding-bottom:40px;border-bottom:1px solid rgba(255,255,255,.25)}
.bq-ct-txt{font:400 16px/1.5 var(--fc);max-width:34em;margin:0}
.bq-ct-datos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;padding-top:34px}
.bq-ct-datos p:not(.bq-etq){font:400 15px/1.5 var(--fc);margin:0}
.bq-ct-datos a{color:var(--bq-pastel)}
.bq-ct-datos .bq-liga{margin-top:10px;font-size:13px}
/* preguntas */
body.l-bloque #faq{padding:clamp(60px,6vw,90px) 0}
body.l-bloque #faq .wrap{max-width:1440px;padding:0 clamp(16px,1.75vw,25px)}
body.l-bloque .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:0 24px;align-items:start}
body.l-bloque .faq-l h2{grid-row:span 40;font:500 clamp(24px,2.2vw,32px)/1.05 var(--ft);margin:0}
body.l-bloque #faq details{grid-column:2;border:0;border-bottom:1px solid var(--bq-tinta);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-bloque #faq details:first-of-type{border-top:1px solid var(--bq-tinta)}
body.l-bloque #faq summary{font:400 19px/1.3 var(--fc);letter-spacing:-.02em;color:var(--bq-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;padding:12px 0}
body.l-bloque #faq summary::-webkit-details-marker{display:none}
body.l-bloque #faq summary::after{content:"+";font-weight:200;font-size:24px;line-height:.8}
body.l-bloque #faq details[open] summary::after{content:"\\2212"}
body.l-bloque #faq details p{font:400 15px/1.5 var(--fc);margin:0 0 16px;max-width:60ch}
/* pie */
body.l-bloque .bq-pie{margin:0;border:0;background:var(--bq-pastel);color:var(--bq-tinta);padding:clamp(50px,5vw,70px) 0 24px;text-align:left}
.bq-pie-arr{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,.7fr));gap:24px;align-items:start}
body.l-bloque .bq-pie-logo{display:inline-block;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;text-decoration:none;max-width:100%}
.bq-pie .bq-logo{font-size:min(68px,calc(60vw / var(--l,10)))}
.bq-pie-arr>div{display:flex;flex-direction:column;gap:5px}
body.l-bloque .bq-pie-arr>div>a,.bq-pie-arr>div>span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:400 13px/1.45 var(--fc);color:var(--bq-tinta);text-decoration:none}
body.l-bloque .bq-pie-arr>div>a:hover{text-decoration:underline}
.bq-pie-arr .bq-etq{font-size:9px;margin-bottom:6px}
.bq-pie-legal{display:flex;justify-content:space-between;gap:20px;margin-top:clamp(40px,4vw,60px);padding-top:16px;border-top:1px solid var(--bq-tinta);font:400 10px/1.4 var(--fc);text-transform:uppercase}
body.l-bloque .bq-pie-legal a{display:inline;border:0;padding:0;margin:0;min-height:0;background:none;font:inherit;color:inherit;text-decoration:none}
body.l-bloque .wa{background:var(--bq-tinta)}
@media (prefers-reduced-motion:reduce){.bq-sello{animation:none}.bq-liga svg,.bq-flechas button,.bq-menu summary span{transition:none}}
@media (max-width:900px){
  body.l-bloque .bq-nav{display:none}
  body.l-bloque .bq-menu{display:block}
  body.l-bloque .bq-barra .in{align-items:center;padding:14px 16px}
  .bq-logo{font-size:min(30px,calc(62vw / var(--l,10)))}
  .bq-intro .bq-in{grid-template-columns:minmax(0,1fr)}
  .bq-sello{justify-self:start;width:120px}
  .bq-sv .bq-in,.bq-sobre .bq-in,.bq-proceso .bq-in{grid-template-columns:minmax(0,1fr)}
  .bq-citas,.bq-citas.n2{grid-template-columns:minmax(0,1fr);gap:40px}
  .bq-res-cab{flex-direction:column;align-items:flex-start}
  .bq-cinco{align-items:flex-start}
  .bq-pc-foto img{min-height:0;aspect-ratio:4/3}
  .bq-ct-fila{flex-direction:column;align-items:flex-start}
  .bq-ct-datos{grid-template-columns:minmax(0,1fr)}
  body.l-bloque .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-bloque .faq-l h2{grid-row:auto;margin-bottom:24px}
  body.l-bloque #faq details{grid-column:1}
  .bq-pie-arr{grid-template-columns:minmax(0,1fr)}
  .bq-pie .bq-logo{font-size:min(56px,calc(118vw / var(--l,10)))}
  .bq-pie-legal{flex-direction:column}
}
@media (max-width:560px){
  .bq-marco{min-height:300px}
  body.l-bloque .bq-hero h1{font-size:clamp(30px,9vw,40px)}
  .bq-pr{flex-basis:78vw}
  .bq-cita{min-height:0;padding:80px 0}
  .bq-boton{white-space:normal;text-align:left;padding:14px 22px}
}
`;
