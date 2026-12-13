// Opción BD "Asesor" (8-dic-2026). Única referencia: johncooper.ca (asesor inmobiliario independiente, Nanaimo, Canadá).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco y negro con un solo azul (#1C75BC) en botones, renglones chicos en mayúsculas y la tarjeta de calificación;
//    secciones en azul muy pálido (#E6EDF5) con arcos blancos gruesos asomando por las esquinas.
// 2. Barra blanca: logotipo, ligas chicas y botón azul cuadrado "Book a Conversation ↗".
// 3. Portada: renglón azul en mayúsculas, titular Times de 80 px ("You hire John. You work with John."), texto gris,
//    botón azul y botón con borde negro con el teléfono; a la derecha la foto.
// 4. Cifras grandes en Times (#1, $500M+, 19+) separadas por líneas verticales; "Hire John. Expect John. Get John."
//    en Times a la izquierda y el texto a la derecha.
// 5. Sección pálida "This work is for a certain kind of decision." con tres columnas de ícono de línea y texto.
// 6. "How a file actually runs": título a la izquierda y pasos en Times sobre una línea vertical con puntos.
// 7. "In Practice": tarjeta azul con la calificación (4.93/5, ★★★★★) y opiniones en tarjetas gris claro.
// 8. "Take a Homeowner Audit": renglones en Times con ícono, flecha ↗ y línea debajo, en dos columnas.
// 9. Cierre: foto oscura con "Start with a conversation." en Times blanca y los dos botones; pie blanco en columnas.
// Letra: Times New Roman → Tinos (la misma medida); Poppins (la del modelo).
//
// Técnica: CSS nativo; un script corto cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BD = { titulos: 'Tinos', cuerpo: 'Poppins', ui: 'Poppins', estilo: 'elegante' };
export const URL_FUENTES_BD = 'https://fonts.googleapis.com/css2?family=Tinos:wght@400&family=Poppins:wght@400;500;600&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Cifra en dos partes: el número grande ("+15", "#1", "$40M") y lo que dice. Si no empieza con número, null. */
export function cifra(texto) {
  const m = String(texto || '').trim().match(/^([#+$]?\s?\d[\d.,]*\s?(?:%|[MK]\b|mil\b)?\+?)\s*(.*)$/i);
  return m ? { n: m[1].replace(/\s+/g, ''), t: m[2] } : null;
}

const FLECHA = '<svg class="as-fl" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const TEL = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5.5 2l1.6 3.2-1.4 1.2a8 8 0 0 0 3.9 3.9l1.2-1.4L14 10.5V13a1 1 0 0 1-1 1A11 11 0 0 1 2 3a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const ICONOS = [
  '<svg viewBox="0 0 40 30" width="36" height="27" aria-hidden="true"><path d="M3 15L12 7l9 8M5 13v13h14V13M19 15l9-8 9 8M21 13v13h14V13M10 26v-6h4v6M26 26v-6h4v6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 40 30" width="36" height="27" aria-hidden="true"><path d="M3 15l11-10 11 10M5 13v14h13M10 27v-7h5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="28" cy="21" r="7" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M28 17v4l3 2" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  '<svg viewBox="0 0 40 30" width="36" height="27" aria-hidden="true"><path d="M3 15l11-10 11 10M5 13v14h12M10 27v-7h4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="27" cy="20" r="6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M31.5 24.5L37 29" stroke="currentColor" stroke-width="1.3"/></svg>',
];
const ESTRELLAS = '<span class="as-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';

const botones = ({ wa, cta, tel }) => `<p class="as-bots"><a class="as-boton azul"${wa}>${esc(cta)} ${FLECHA}</a>${tel ? `<a class="as-boton borde"${wa}>Cel ${esc(telefono(tel))} ${TEL}</a>` : ''}</p>`;

/** Titular en renglones: una oración por renglón (como "You hire John. / You work with John."). */
const renglones = (t) => esc(t).replace(/([.!?])\s+(?=\S)/g, '$1<br>');

/** Portada: renglón azul, titular grande con remates, texto gris, botones y la foto a la derecha. */
export function portadaAsesor({ ante, titular, subtitulo, foto, img, enPortada, wa, cta, tel }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="as-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="as-in"><div class="as-hero-txt">${ante ? `<p class="as-ante">${esc(ante)}</p>` : ''}<h1>${renglones(titular)}</h1>${subtitulo ? `<p class="as-p">${esc(subtitulo)}</p>` : ''}${botones({ wa, cta, tel })}</div>${foto?.url ? `<figure class="as-hero-foto">${img(foto, { eager: true })}</figure>` : ''}</div></section>`;
}

/** Cifras grandes con remates separadas por líneas verticales. */
export function cifrasAsesor({ cifras }) {
  const cs = cifras.map(cifra).filter(Boolean).slice(0, 4);
  if (cs.length < 2) return '';
  return `<section class="as-cifras"><div class="as-in"><ul class="n${cs.length}">${cs.map((x) => `<li><b>${esc(x.n)}</b>${x.t ? `<span>${esc(x.t)}</span>` : ''}</li>`).join('')}</ul></div></section>`;
}

/** Quiénes somos: el titular con remates a la izquierda (una oración por renglón) y el texto a la derecha. */
export function sobreAsesor({ titulo, texto, firma, foto, img, otras }) {
  if (!texto) return '';
  const extra = otras.length ? `<ul class="as-otras">${otras.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  return `<section class="as-sobre" id="sobre"><div class="as-in"><div class="as-sobre-izq"><h2>${renglones(titulo)}</h2>${foto ? `<figure class="as-sobre-foto">${img(foto)}</figure>` : ''}</div><div class="as-sobre-der">${parrafosHTML(texto, 'as-p as-p-g')}${extra}${firma ? `<p class="as-firma">${esc(firma)}</p>` : ''}</div></div></section>`;
}

/** Servicios: sección pálida con arco blanco, titular centrado y columnas con ícono de línea. */
export function serviciosAsesor({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><a${waFoto({ nombre: g.nombre })}>${ICONOS[k % ICONOS.length]}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="as-precio">${esc(precio)}</p>` : ''}</a></li>`;
  }).join('');
  return `<section class="as-palida as-sv" id="servicios"><div class="as-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="as-p as-centro">${esc(texto)}</p>` : ''}<ul class="as-sv-lista n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Pasos: título a la izquierda; a la derecha cada paso en letra con remates sobre una línea vertical con puntos. */
export function procesoAsesor({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="as-proceso" id="proceso"><div class="as-in"><h2>${esc(titulo)}</h2><ol class="as-linea">${lis}</ol></div></section>`;
}

/** Propiedades: fotos con el nombre en letra con remates, flecha ↗ y línea debajo (como los renglones del modelo). */
export function trabajoAsesor({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="as-ft"><a${waFoto(x)}>${img(x)}${nom ? `<span>${esc(nom)} ${FLECHA}</span>` : ''}</a></figure>`;
  }).join('');
  return `<section class="as-trabajo" id="trabajo"><div class="as-in"><h2>${esc(titulo)}</h2><div class="as-fts${fotos.length < 3 ? ` n${fotos.length}` : ''}">${figs}</div></div></section>`;
}

/** Reseñas: sección pálida; tarjeta del color de la marca con la calificación y las opiniones en tarjetas claras. */
export function resenasAsesor({ titulo, testimonios, capturas, img, wa }) {
  if (!testimonios.length && !capturas.length) return '';
  const tarjeta = testimonios.length ? `<a class="as-calif"${wa}><small>Opiniones de clientes</small><span>${ESTRELLAS}</span><b>5.0<i>/5</i></b><small>${testimonios.length === 1 ? 'Una opinión' : `${testimonios.length} opiniones`}</small><em>Pregunta lo que quieras ${FLECHA}</em></a>` : '';
  const tjs = testimonios.map((x) => `<blockquote class="as-op">${ESTRELLAS}<p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="as-op as-cap">${img(x)}</figure>`).join('');
  return `<section class="as-palida as-res" id="resenas"><div class="as-in"><h2>${esc(titulo)}</h2><div class="as-res-rej">${tarjeta}${tjs}${caps}</div></div></section>`;
}

/** Cierre: foto oscura (o el color de la marca) con el titular, texto, botones y datos. */
export function contactoAsesor({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre, foto, img }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const datos = [
    dir ? `<li><small>Oficina</small><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></li>` : '',
    zona ? `<li><small>Dónde</small><span>${esc(zona)}</span></li>` : '',
    horario ? `<li><small>Horario</small><span>${esc(horario)}</span></li>` : '',
    email ? `<li><small>Correo</small><a href="mailto:${esc(email)}">${esc(email)}</a></li>` : '',
  ].join('');
  return `<section class="as-contacto" id="contacto"><div class="as-in"><div class="as-ct-caja${foto ? '' : ' sin-foto'}">${foto ? `<figure class="as-ct-foto">${img(foto)}</figure>` : ''}<div class="as-ct-txt"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}${botones({ wa, cta, tel })}${datos ? `<ul class="as-ct-datos">${datos}</ul>` : ''}</div></div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre en dos renglones (como "JOHN / COOPER") del color de la marca. */
export function marcaAsesor({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="as-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  const k = ps.length > 1 ? Math.ceil(ps.length / 2) : 1;
  return `<span class="as-marca"><b>${esc(ps.slice(0, k).join(' '))}</b>${ps.length > 1 ? `<b>${esc(ps.slice(k).join(' '))}</b>` : ''}</span>`;
}

/** Barra blanca: logotipo, ligas chicas y botón azul cuadrado; en celular un <details>. */
export function barraAsesor({ marca, navs, wa, cta }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra as-barra"><div class="in"><a class="as-logo" href="#inicio">${marca}</a><nav class="as-nav">${links}</nav><a class="as-boton azul chico as-b-cta"${wa}>${esc(cta)} ${FLECHA}</a><details class="as-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="as-panel">${links}<a href="#contacto">Contacto</a><a class="as-boton azul"${wa}>${esc(cta)} ${FLECHA}</a></nav></details></div></header>`;
}

/** Pie blanco: logotipo y redes; columnas de ligas, contacto y dirección; línea legal. */
export function pieAsesor({ dentro, marca, navs, tel, wa, email, dir, redes }) {
  const col = (t, v) => (v ? `<div><p class="as-pie-t">${esc(t)}</p>${v}</div>` : '');
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const ct = [`<a${wa}>WhatsApp</a>`, tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  return `<footer class="as-pie"><div class="as-in"><div class="as-pie-arr"><div class="as-pie-marca">${marca}${rs ? `<div class="as-pie-redes">${rs}</div>` : ''}</div>${col('Ligas', ligas)}${col('Contacto', ct)}${col('Dirección', dir ? `<span>${esc(dir)}</span>` : '')}</div><p class="as-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_ASESOR = `<script>(()=>{const m=document.querySelector('.as-menu');if(!m)return;m.querySelectorAll('.as-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarAsesor(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraAsesor(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieAsesor({ ...o, dentro }));
}

export const CSS_ASESOR = `
html:has(body.l-asesor){background:#FFFFFF}
body.l-asesor{--as-azul:var(--p);--as-palido:var(--mut);--as-tinta:#000000;--as-gris:#626262;--as-linea:#D5D9DE;background:#FFFFFF;color:var(--as-tinta);font-family:'Poppins',system-ui,sans-serif;font-size:16px}
body.l-asesor h1,body.l-asesor h2,body.l-asesor h3{font-family:'Tinos','Times New Roman',serif;font-weight:400;letter-spacing:0;line-height:1.15;color:var(--as-tinta);text-transform:none}
body.l-asesor h2{font-size:clamp(38px,4.4vw,64px);margin:0 0 clamp(30px,3vw,44px)}
body.l-asesor img,body.l-asesor figure{border-radius:0}
.as-in{max-width:1200px;margin:0 auto;padding:0 clamp(16px,3.5vw,40px)}
.as-centro{text-align:center;margin-left:auto!important;margin-right:auto!important}
.as-p{font:400 14px/1.6 'Poppins',sans-serif;color:var(--as-gris);margin:0 0 14px;max-width:38em}
.as-p-g{font-size:16px;color:var(--as-tinta)}
.as-p-g:first-child{font:500 clamp(19px,1.7vw,24px)/1.5 'Poppins',sans-serif}
.as-fl{flex:0 0 auto}
.as-est{color:#F5B800;letter-spacing:1px}
.as-bots{display:flex;flex-wrap:wrap;gap:12px;margin:26px 0 0}
.as-boton{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:10px 20px;border:1px solid transparent;border-radius:0;font:500 15px/1.2 'Poppins',sans-serif;text-decoration:none!important;transition:background-color .2s,color .2s}
.as-boton.azul{background:var(--as-azul);border-color:var(--as-azul);color:#FFFFFF!important}
.as-boton.azul:hover{filter:brightness(1.12)}
.as-boton.borde{background:#FFFFFF;border-color:var(--as-tinta);color:var(--as-tinta)!important}
.as-boton.borde:hover{background:var(--as-tinta);color:#FFFFFF!important}
.as-boton.chico{min-height:38px;padding:8px 16px;font-size:13px}
/* barra */
body.l-asesor .as-barra{position:sticky;top:0;z-index:50;background:#FFFFFF;border:0;box-shadow:0 1px 0 rgba(0,0,0,.06);backdrop-filter:none}
body.l-asesor .as-barra .in{display:flex;align-items:center;gap:clamp(14px,2vw,24px);height:76px;max-width:1200px;padding:0 clamp(16px,3.5vw,40px)}
.as-logo{text-decoration:none;margin-right:auto;min-width:0}
.as-marca{display:flex;flex-direction:column;line-height:1;color:var(--as-azul)}
.as-marca b{display:block;font:600 clamp(17px,1.6vw,21px)/1.12 'Poppins',sans-serif;letter-spacing:.02em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.as-marca .logo{height:44px;width:auto;align-self:flex-start}
body.l-asesor .as-nav{display:flex;gap:clamp(14px,1.8vw,24px)}
.as-nav a{font:400 13px/1 'Poppins',sans-serif;color:var(--as-tinta);text-decoration:none;white-space:nowrap}
.as-nav a:hover{color:var(--as-azul)}
body.l-asesor .as-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.as-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:5px;width:40px;height:40px;padding:0 8px;cursor:pointer;position:relative;z-index:2}
.as-menu summary::-webkit-details-marker{display:none}
.as-menu summary span{display:block;height:2px;background:var(--as-tinta);transition:transform .25s,opacity .25s}
.as-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.as-menu[open] summary span:nth-child(2){opacity:0}
.as-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
body.l-asesor .as-barra .as-panel{position:fixed;left:0;right:0;top:0;padding:90px 20px 30px;background:#FFFFFF;display:flex;flex-direction:column;z-index:1;box-shadow:0 20px 40px rgba(0,0,0,.12)}
.as-panel a:not(.as-boton){font:400 26px/1.2 'Tinos',serif;color:var(--as-tinta);text-decoration:none;padding:12px 0;border-bottom:1px solid var(--as-linea)}
.as-panel .as-boton{margin-top:22px;align-self:flex-start}
/* portada */
.as-hero{padding:clamp(40px,4vw,60px) 0 clamp(50px,5vw,70px)}
.as-hero .as-in{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.85fr);gap:clamp(30px,5vw,70px);align-items:center}
.as-hero.sin-foto .as-in{grid-template-columns:minmax(0,1fr)}
.as-ante{font:500 12px/1.4 'Poppins',sans-serif;letter-spacing:.02em;text-transform:uppercase;color:var(--as-azul);margin:0 0 10px}
body.l-asesor .as-hero h1{font-size:clamp(44px,5.6vw,80px);line-height:1.1;margin:0 0 22px}
.as-hero .as-p{font-size:14px}
body.l-asesor .as-hero-foto{margin:0}
.as-hero-foto img{display:block;width:100%;aspect-ratio:460/530;object-fit:cover}
/* cifras */
.as-cifras{padding:0 0 clamp(40px,5vw,70px)}
.as-cifras ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.as-cifras ul.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.as-cifras ul.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.as-cifras li{border-left:1px solid var(--as-tinta);padding:4px 0 6px 20px;display:flex;flex-direction:column;gap:12px}
.as-cifras b{font:400 clamp(38px,3.6vw,52px)/1 'Tinos',serif}
.as-cifras span{font:400 13px/1.4 'Poppins',sans-serif;color:var(--as-tinta)}
/* quiénes somos */
.as-sobre{padding:clamp(40px,5vw,70px) 0 clamp(70px,8vw,110px)}
.as-sobre .as-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:start}
body.l-asesor .as-sobre h2{font-size:clamp(34px,3.4vw,48px);margin:0}
body.l-asesor .as-sobre-foto{margin:30px 0 0;max-width:340px}
.as-sobre-foto img{width:100%;aspect-ratio:4/5;object-fit:cover}
.as-otras{list-style:none;margin:20px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.as-otras li{font:500 14px/1.5 'Poppins',sans-serif;padding-left:22px;position:relative}
.as-otras li::before{content:"";position:absolute;left:0;top:.6em;width:10px;height:1px;background:var(--as-azul)}
.as-firma{font:500 13px/1.4 'Poppins',sans-serif;margin:20px 0 0}
/* secciones pálidas con arco */
.as-palida{position:relative;overflow:hidden;background:var(--as-palido);padding:clamp(60px,7vw,90px) 0}
.as-palida::before{content:"";position:absolute;width:clamp(180px,17vw,250px);aspect-ratio:1;border-radius:50%;border:clamp(24px,2.4vw,36px) solid #FFFFFF;right:clamp(-120px,-6vw,-60px);top:clamp(-150px,-8vw,-80px);pointer-events:none}
.as-res::before{right:auto;left:clamp(-120px,-6vw,-60px);top:auto;bottom:clamp(-150px,-8vw,-80px)}
.as-palida .as-in{position:relative}
.as-sv h2{text-align:center;max-width:13em;margin-left:auto;margin-right:auto}
.as-sv-lista{list-style:none;margin:clamp(30px,4vw,56px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(24px,3vw,40px)}
.as-sv-lista.n1{grid-template-columns:minmax(0,1fr);max-width:420px;margin-left:auto;margin-right:auto}
.as-sv-lista.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:800px;margin-left:auto;margin-right:auto}
.as-sv-lista a{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;text-decoration:none;color:var(--as-tinta)}
.as-sv-lista svg{color:var(--as-azul);margin-bottom:6px}
body.l-asesor .as-sv h3{font:600 14px/1.45 'Poppins',sans-serif;margin:0;max-width:20em}
.as-sv-lista p{font:400 12px/1.55 'Poppins',sans-serif;color:var(--as-gris);margin:0;max-width:24em}
.as-sv-lista .as-precio{font-weight:600;color:var(--as-azul)}
/* proceso en línea vertical */
.as-proceso{padding:clamp(70px,8vw,110px) 0}
.as-proceso .as-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,60px);align-items:start}
body.l-asesor .as-proceso h2{font-size:clamp(32px,2.8vw,40px);margin:0}
.as-linea{list-style:none;margin:0;padding:0 0 0 30px;border-left:1px solid var(--as-tinta)}
.as-linea li{position:relative;padding:0 0 clamp(34px,4vw,56px)}
.as-linea li:last-child{padding-bottom:0}
.as-linea li::before{content:"";position:absolute;left:-35px;top:.85em;width:9px;height:9px;border-radius:50%;background:var(--as-tinta)}
body.l-asesor .as-linea h3{font-size:clamp(26px,2.2vw,32px);margin:0 0 10px}
.as-linea p{font:400 13px/1.6 'Poppins',sans-serif;color:var(--as-tinta);margin:0;max-width:34em}
/* propiedades */
.as-trabajo{padding:0 0 clamp(70px,8vw,110px)}
.as-fts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:34px 26px}
.as-fts.n1{grid-template-columns:minmax(0,1fr);max-width:760px}
.as-fts.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-asesor .as-ft{margin:0}
.as-ft a{display:block;text-decoration:none;color:var(--as-tinta)}
.as-ft img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:opacity .25s}
.as-ft a:hover img{opacity:.88}
.as-ft span{display:flex;justify-content:space-between;align-items:center;gap:12px;font:400 clamp(19px,1.5vw,21px)/1.3 'Tinos',serif;padding:14px 0 10px;border-bottom:1px solid var(--as-tinta)}
/* reseñas */
.as-res h2{text-align:center}
.as-res-rej{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px;align-items:stretch}
.as-calif{display:flex;flex-direction:column;gap:8px;background:var(--as-azul);color:#FFFFFF;padding:22px;text-decoration:none}
.as-calif small{font:500 11px/1.4 'Poppins',sans-serif;text-transform:uppercase;opacity:.9}
.as-calif b{font:600 clamp(40px,3.6vw,52px)/1 'Poppins',sans-serif}
.as-calif b i{font-style:normal;font-size:.6em;font-weight:500}
.as-calif em{margin-top:auto;padding-top:18px;font:500 12px/1 'Poppins',sans-serif;font-style:normal;display:flex;justify-content:space-between;align-items:center}
body.l-asesor .as-op{margin:0;background:#F7F7F7;border:0;border-radius:0;box-shadow:none;padding:22px;display:flex;flex-direction:column;gap:12px}
.as-op p{font:400 13px/1.65 'Poppins',sans-serif;color:var(--as-tinta);margin:0}
.as-op cite{font:600 12px/1.4 'Poppins',sans-serif;font-style:normal;margin-top:auto}
.as-cap img{width:100%;height:auto}
/* preguntas: renglones con remates, flecha y línea */
body.l-asesor #faq{padding:clamp(70px,8vw,110px) 0}
body.l-asesor #faq .wrap{max-width:1200px;padding:0 clamp(16px,3.5vw,40px)}
body.l-asesor #faq .faq-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 clamp(24px,3vw,40px);align-items:start}
body.l-asesor #faq .faq-l h2{grid-column:1/-1;font-size:clamp(32px,2.8vw,40px);margin:0 0 20px}
body.l-asesor #faq details{border:0;border-bottom:1px solid var(--as-tinta);padding:0;background:none;border-radius:0;box-shadow:none;margin:0 0 18px}
body.l-asesor #faq summary{font:400 18px/1.35 'Tinos',serif;color:var(--as-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0 12px}
body.l-asesor #faq summary::-webkit-details-marker{display:none}
body.l-asesor #faq summary::after{content:"\\2197";flex:0 0 auto;font:400 15px/1 'Poppins',sans-serif;transition:transform .25s}
body.l-asesor #faq details[open] summary::after{transform:rotate(90deg)}
body.l-asesor #faq details p{font:400 13px/1.6 'Poppins',sans-serif;color:var(--as-gris);margin:0 0 16px}
/* cierre con foto oscura */
.as-contacto{padding:0 0 clamp(50px,6vw,80px)}
.as-ct-caja{position:relative;overflow:hidden;background:var(--banda);color:#FFFFFF;min-height:420px;display:flex;align-items:center}
body.l-asesor .as-ct-foto{position:absolute;inset:0;margin:0}
.as-ct-foto img{width:100%;height:100%;object-fit:cover}
.as-ct-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.72) 0%,rgba(0,0,0,.5) 45%,rgba(0,0,0,.15) 80%)}
.as-ct-txt{position:relative;padding:clamp(40px,5vw,60px) clamp(24px,4vw,50px);max-width:640px}
body.l-asesor .as-ct-txt h2{color:#FFFFFF;font-size:clamp(36px,3.4vw,48px);margin:0 0 18px;max-width:11em}
.as-ct-txt>p:not(.as-bots){font:400 13px/1.6 'Poppins',sans-serif;color:rgba(255,255,255,.92);margin:0;max-width:36em}
.as-ct-txt .as-boton.borde{border-color:#FFFFFF}
.as-ct-caja.sin-foto .as-boton.azul{background:#FFFFFF;border-color:#FFFFFF;color:var(--as-azul)!important}
.as-ct-caja.sin-foto .as-boton.borde{background:transparent;color:#FFFFFF!important}
.as-palida+.as-contacto{padding-top:clamp(50px,6vw,80px)}
.as-ct-datos{list-style:none;margin:28px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 24px}
.as-ct-datos li{display:flex;flex-direction:column;gap:3px}
.as-ct-datos small{font:600 10px/1.3 'Poppins',sans-serif;text-transform:uppercase;letter-spacing:.06em;opacity:.8}
.as-ct-datos span,.as-ct-datos a{font:400 13px/1.45 'Poppins',sans-serif;color:#FFFFFF}
/* pie */
body.l-asesor .as-pie{margin:0;border:0;background:#FFFFFF;color:var(--as-tinta);padding:0 0 24px;text-align:left}
.as-pie-arr{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,.8fr));gap:30px;padding-bottom:30px;border-bottom:1px solid var(--as-linea)}
.as-pie-arr>div{display:flex;flex-direction:column;gap:6px}
.as-pie-t{font:600 11px/1.3 'Poppins',sans-serif;text-transform:uppercase;margin:0 0 6px}
body.l-asesor .as-pie-arr a,body.l-asesor .as-pie-arr>div:not(.as-pie-marca)>span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:400 12px/1.5 'Poppins',sans-serif;color:var(--as-tinta);text-decoration:none}
body.l-asesor .as-pie-arr a:hover{color:var(--as-azul)}
.as-pie-redes{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:16px}
.as-pie-legal{margin:20px 0 0;font:400 11px/1.5 'Poppins',sans-serif;color:var(--as-gris)}
body.l-asesor .wa{background:var(--as-azul)}
@media (prefers-reduced-motion:reduce){.as-boton,.as-ft img,.as-menu summary span,body.l-asesor #faq summary::after{transition:none}}
@media (max-width:980px){
  body.l-asesor .as-nav{display:none}
  body.l-asesor .as-menu{display:block}
  .as-cifras ul.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .as-b-cta{display:none}
  .as-hero .as-in,.as-sobre .as-in,.as-proceso .as-in{grid-template-columns:minmax(0,1fr)}
  .as-hero-foto img{aspect-ratio:4/3.6}
  .as-cifras ul,.as-cifras ul.n2,.as-cifras ul.n4{grid-template-columns:minmax(0,1fr);gap:18px}
  .as-sv-lista,.as-sv-lista.n2{grid-template-columns:minmax(0,1fr)}
  .as-fts,.as-fts.n2{grid-template-columns:minmax(0,1fr)}
  body.l-asesor #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  .as-ct-caja{min-height:0;align-items:flex-end}
  .as-ct-foto::after{background:linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,.78) 55%)}
  .as-ct-caja:not(.sin-foto) .as-ct-txt{padding-top:180px}
  .as-ct-datos{grid-template-columns:minmax(0,1fr)}
  .as-pie-arr{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .as-pie-marca{grid-column:1/-1}
}
@media (max-width:420px){
  .as-boton{white-space:normal}
}
`;
