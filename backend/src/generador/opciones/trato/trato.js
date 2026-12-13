// Opción BG "Trato" (8-dic-2026). Única referencia: gristrealty.com (inmobiliaria de Carolina del Norte, EUA).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco y negro con un solo amarillo (#FFC700) en el botón "Contact" y en la sección de opiniones; tarjetas gris
//    muy claro (#F3F3F1) con esquinas de 16 px; pie negro.
// 2. Barra blanca: logotipo con remates, ligas al centro y botón amarillo en píldora.
// 3. Portada: foto de sala con velo oscuro, titular Instrument Serif de 130 px en blanco ("Proven Experience. /
//    Modern Approach."), "Start Your Search" con la barra de búsqueda y el borde de abajo curvo en blanco.
// 4. Cifras en cuatro tarjetas grises en cursiva ("300 managed / transactions").
// 5. "The method behind the difference": titular centrado de 100 px con la segunda mitad en cursiva; foto con esquinas
//    redondas a la izquierda y, a la derecha, texto grande con remates, "The method ❊" y pasos numerados en letra
//    monoespaciada (01, 02…) sobre una línea, con título en negritas.
// 6. "The transaction, tailored to you" y tres tarjetas grises (Sellers, Buyers, Investors) con título de 50 px, la
//    comisión, el texto, una lista con viñetas y el botón negro en píldora a todo lo ancho.
// 7. Sección amarilla "Your next chapter, told by others": tarjetas blancas con foto de casa arriba, la opinión y el nombre.
// 8. "Start the conversation, ready when you are" con el formulario; pie negro "Trusted. Proven. Local.", redes y boletín.
// Letra: Instrument Serif (la del modelo), Hanken Grotesk para el texto y Fragment Mono para los números.
//
// Técnica: CSS nativo. La barra de búsqueda y el formulario del cierre son formularios que abren WhatsApp con lo escrito
// (wa.me acepta el texto en ?text=), así funcionan sin script; un script corto cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BG = { titulos: 'Instrument Serif', cuerpo: 'Hanken Grotesk', ui: 'Hanken Grotesk', estilo: 'elegante' };
export const URL_FUENTES_BG = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Hanken+Grotesk:wght@400;500;600&family=Fragment+Mono&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999-218-7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}-${x.slice(3, 6)}-${x.slice(6)}`;
}

/** Titular en dos voces, como "The method *behind the difference*": la segunda mitad (desde la coma o el punto que la
 *  parte; si no hay, las últimas palabras) va en cursiva. Nunca deja una palabra de enlace al final de la primera parte. */
export function dosVoces(texto) {
  const t = String(texto || '').trim();
  const m = t.match(/^(.+?[,.:;])\s+(.+)$/);
  if (m && m[1].length >= 6) return `${esc(m[1])}<br><em>${esc(m[2])}</em>`;
  const ps = t.split(/\s+/);
  if (ps.length < 3) return esc(t);
  const ENLACE = /^(y|e|o|u|de|del|la|el|los|las|en|con|por|para|a|al|tu|su|que|un|una|sin|se)$/i;
  let k = Math.ceil(ps.length / 2);
  while (k > 1 && ENLACE.test(ps[k - 1])) k--;
  return `${esc(ps.slice(0, k).join(' '))}<br><em>${esc(ps.slice(k).join(' '))}</em>`;
}

/** Titular de portada: una oración por renglón ("Proven Experience. / Modern Approach."). */
const renglones = (t) => esc(t).replace(/([.!?])\s+(?=\S)/g, '$1<br>');

/** Cifra en dos renglones para las tarjetas: "+400 operaciones cerradas" → "+400 operaciones / cerradas". */
export function cifraRenglones(texto) {
  const ps = String(texto || '').trim().split(/\s+/);
  if (ps.length < 3) return esc(ps.join(' '));
  const k = Math.ceil(ps.length / 2);
  return `${esc(ps.slice(0, k).join(' '))}<br>${esc(ps.slice(k).join(' '))}`;
}

const ASTERISCO = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 1v18M1 10h18M3.6 3.6l12.8 12.8M16.4 3.6L3.6 16.4" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="3" fill="var(--tt-fondo,#fff)" stroke="currentColor" stroke-width="1.6"/></svg>';
const LUPA = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13 13l5 5" stroke="currentColor" stroke-width="1.8"/></svg>';
const FLECHA = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 10l14-7-5 15-2.5-5.5z" fill="currentColor"/></svg>';

/** Portada: foto con velo, titular enorme en renglones, la búsqueda (abre WhatsApp con lo escrito) y el borde curvo. */
export function portadaTrato({ titular, subtitulo, foto, img, enPortada, numero, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  const busca = numero
    ? `<form class="tt-busca" action="https://wa.me/${esc(numero)}" method="get" target="_blank" rel="noopener"><label for="tt-q">Empieza tu búsqueda</label><div class="tt-busca-fila"><span class="tt-busca-ic">${FLECHA}</span><input id="tt-q" name="text" type="text" placeholder="Colonia, zona o presupuesto" autocomplete="off"><button type="submit">${LUPA}<span>Buscar</span></button></div></form>`
    : `<p class="tt-hero-bots"><a class="tt-boton acento"${wa}>${esc(cta)}</a></p>`;
  return `<section class="tt-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="tt-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="tt-in tt-hero-txt"><h1>${renglones(titular)}</h1>${subtitulo ? `<p class="tt-hero-sub">${esc(subtitulo)}</p>` : ''}${busca}</div></section>`;
}

/** Cifras en tarjetas grises redondeadas, en cursiva y en dos renglones. */
export function cifrasTrato({ cifras }) {
  if (cifras.length < 2) return '';
  return `<section class="tt-cifras"><div class="tt-in"><ul class="n${Math.min(cifras.length, 4)}">${cifras.slice(0, 4).map((x) => `<li>${cifraRenglones(x)}</li>`).join('')}</ul></div></section>`;
}

/** Quiénes somos: titular centrado enorme en dos voces; foto redondeada a la izquierda y el texto grande a la derecha. */
export function sobreTrato({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  const [lead, ...resto] = String(texto).split(/\n\s*\n/);
  return `<section class="tt-sobre${foto ? '' : ' sin-foto'}" id="sobre"><div class="tt-in"><h2 class="tt-gigante">${dosVoces(titulo)}</h2><div class="tt-sobre-rej">${foto ? `<figure class="tt-sobre-foto">${img(foto)}</figure>` : ''}<div class="tt-sobre-txt"><p class="tt-lead">${esc(lead.trim())}</p>${resto.length ? parrafosHTML(resto.join('\n\n'), 'tt-p') : ''}${firma ? `<p class="tt-firma">${esc(firma)}</p>` : ''}</div></div></div></section>`;
}

/** Proceso: titular en dos voces a la izquierda; a la derecha "El método ❊" y los pasos con número monoespaciado y línea. */
export function procesoTrato({ titulo, texto, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="tt-num">${String(k + 1).padStart(2, '0')}</span><div><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</div></li>`;
  }).join('');
  return `<section class="tt-proceso" id="proceso"><div class="tt-in"><h2 class="tt-medio">${dosVoces(titulo)}</h2><div class="tt-metodo">${texto ? `<p class="tt-lead">${esc(texto)}</p>` : ''}<p class="tt-metodo-t">El método ${ASTERISCO}</p><ol class="tt-pasos">${lis}</ol></div></div></section>`;
}

/** Servicios: tarjetas grises redondeadas con título grande, precio con remates, texto, viñetas y botón negro. */
export function serviciosTrato({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : '';
    const lista = !una ? g.opciones.map((o) => `<li>${esc(o.nombre)}${precios && o.precio ? ` <span>${esc(o.precio)}</span>` : ''}</li>`).join('') : '';
    return `<li><h3>${esc(g.nombre)}</h3>${precio && una ? `<p class="tt-precio">${esc(precio)}</p>` : ''}${det ? `<p>${esc(det)}</p>` : ''}${lista ? `<ul class="tt-vinetas">${lista}</ul>` : ''}<a class="tt-boton negro ancho"${waFoto({ nombre: g.nombre })}>Empezar</a></li>`;
  }).join('');
  return `<section class="tt-sv" id="servicios"><div class="tt-in"><div class="tt-sv-cab"><h2 class="tt-medio">${dosVoces(titulo)}</h2>${texto ? `<p class="tt-p">${esc(texto)}</p>` : ''}</div><ul class="tt-tarjetas n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Propiedades: tarjetas grises redondeadas con foto y el nombre con remates; las sin nombre, solo la foto. */
export function trabajoTrato({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<li><a${waFoto(x)}><figure>${img(x)}</figure>${nom ? `<span>${esc(nom)}<i aria-hidden="true">&nearr;</i></span>` : ''}</a></li>`;
  }).join('');
  return `<section class="tt-trabajo" id="trabajo"><div class="tt-in"><h2 class="tt-medio">${dosVoces(titulo)}</h2><ul class="tt-props${fotos.length < 3 ? ` n${fotos.length}` : ''}">${figs}</ul></div></section>`;
}

/** Opiniones: sección del color de la marca; tarjetas blancas con foto de casa arriba (si hay), la opinión y el nombre. */
export function resenasTrato({ titulo, testimonios, fotos, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x, k) => `<li class="tt-op">${fotos[k] ? `<figure>${img(fotos[k])}</figure>` : ''}<blockquote><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote></li>`).join('');
  const caps = capturas.map((x) => `<li class="tt-op tt-cap"><figure>${img(x)}</figure></li>`).join('');
  return `<section class="tt-res" id="resenas"><div class="tt-in"><h2 class="tt-medio">${dosVoces(titulo)}</h2><ul class="tt-ops">${tjs}${caps}</ul></div></section>`;
}

/** Equipo: fotos con esquinas redondas en fila. */
export function equipoTrato({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="tt-equipo" id="equipo"><div class="tt-in"><h2 class="tt-medio">${dosVoces(titulo)}</h2><div class="tt-eqs">${fotos.map((x) => `<figure>${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Cierre: titular en dos voces y datos a la izquierda; a la derecha el formulario que abre WhatsApp con el mensaje. */
export function contactoTrato({ titulo, texto, numero, wa, cta, tel, dir, horario, email, nombre }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const datos = [
    tel ? `<li><small>Teléfono</small><a${wa}>${esc(telefono(tel))}</a></li>` : '',
    email ? `<li><small>Correo</small><a href="mailto:${esc(email)}">${esc(email)}</a></li>` : '',
    dir ? `<li><small>Oficina</small><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></li>` : '',
    horario ? `<li><small>Horario</small><span>${esc(horario)}</span></li>` : '',
  ].join('');
  const form = numero
    ? `<form class="tt-form" action="https://wa.me/${esc(numero)}" method="get" target="_blank" rel="noopener"><label for="tt-msg">¿En qué te podemos ayudar?</label><textarea id="tt-msg" name="text" rows="5" placeholder="Hola, me interesa vender mi casa en…"></textarea><button type="submit" class="tt-boton negro">Enviar por WhatsApp</button></form>`
    : `<p><a class="tt-boton negro"${wa}>${esc(cta)}</a></p>`;
  return `<section class="tt-contacto" id="contacto"><div class="tt-in"><div class="tt-ct-izq"><h2 class="tt-medio">${dosVoces(titulo)}</h2>${texto ? `<p class="tt-p">${esc(texto)}</p>` : ''}${datos ? `<ul class="tt-ct-datos">${datos}</ul>` : ''}</div>${form}</div></section>`;
}

/** Logotipo: el del cliente, o el nombre con remates (la primera palabra grande y el resto chico, como "GRIST / realty"). */
export function marcaTrato({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="tt-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  return `<span class="tt-marca"><b>${esc(ps[0] || '')}</b>${ps.length > 1 ? `<small>${esc(ps.slice(1).join(' '))}</small>` : ''}</span>`;
}

/** Barra blanca: logotipo, ligas al centro y botón del color de la marca en píldora; en celular un <details>. */
export function barraTrato({ marca, navs, wa }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra tt-barra"><div class="in"><a class="tt-logo" href="#inicio">${marca}</a><nav class="tt-nav">${links}</nav><a class="tt-boton acento tt-b-cta" href="#contacto">Contacto</a><details class="tt-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="tt-panel">${links}<a href="#contacto">Contacto</a><a class="tt-boton acento"${wa}>WhatsApp</a></nav></details></div></header>`;
}

/** Pie negro: frase de tres palabras con remates y el texto legal; columnas de redes, ligas y contacto. */
export function pieTrato({ dentro, frase, navs, redes, tel, wa, email }) {
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  const ct = [`<a${wa}>WhatsApp</a>`, tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const col = (t, v) => (v ? `<div><p class="tt-pie-t">${esc(t)}</p>${v}</div>` : '');
  return `<footer class="tt-pie"><div class="tt-in"><div class="tt-pie-arr"><div class="tt-pie-frase"><p class="tt-pie-grande">${esc(frase)}</p><p class="tt-pie-legal">${dentro}</p></div>${col('Redes', rs)}${col('Ligas', ligas)}${col('Contacto', ct)}</div></div></footer>`;
}

export const JS_TRATO = `<script>(()=>{const m=document.querySelector('.tt-menu');if(!m)return;m.querySelectorAll('.tt-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarTrato(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraTrato(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieTrato({ ...o, dentro }));
}

export const CSS_TRATO = `
html:has(body.l-trato){background:#FFFFFF}
body.l-trato{--tt-acento:var(--banda);--tt-gris:#F3F3F1;--tt-tinta:#000000;--tt-suave:#4D4D4D;--tt-fondo:#FFFFFF;background:#FFFFFF;color:var(--tt-tinta);font-family:'Hanken Grotesk',system-ui,sans-serif;font-size:16px}
body.l-trato h1,body.l-trato h2,body.l-trato h3{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-.01em;text-transform:none;color:inherit}
body.l-trato h2 em,body.l-trato h1 em{font-style:italic}
body.l-trato img,body.l-trato figure{border-radius:0}
.tt-in{max-width:1360px;margin:0 auto;padding:0 clamp(16px,3vw,44px)}
.tt-p{font:400 16px/1.55 'Hanken Grotesk',sans-serif;color:var(--tt-suave);margin:0 0 14px;max-width:38em}
.tt-lead{font:400 clamp(21px,1.9vw,26px)/1.25 'Instrument Serif',serif;margin:0 0 30px;max-width:24em}
body.l-trato .tt-gigante{font-size:clamp(46px,7.1vw,102px);line-height:1;text-align:center;margin:0 auto clamp(50px,7vw,110px);max-width:12em}
body.l-trato .tt-medio{font-size:clamp(38px,4.1vw,59px);line-height:1.05;margin:0}
.tt-boton{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 32px;border:0;border-radius:300px;font:500 15px/1.2 'Hanken Grotesk',sans-serif;text-decoration:none!important;cursor:pointer;transition:filter .2s,background-color .2s}
.tt-boton.acento{background:var(--tt-acento);color:#000000!important}
.tt-boton.negro{background:#000000;color:#FFFFFF!important}
.tt-boton:hover{filter:brightness(1.12)}
.tt-boton.negro:hover{background:#2A2A2A}
.tt-boton.ancho{width:100%;min-height:34px;padding:7px 20px}
/* barra */
body.l-trato .tt-barra{position:sticky;top:0;z-index:50;background:#FFFFFF;border:0;box-shadow:none;backdrop-filter:none}
body.l-trato .tt-barra .in{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:20px;height:clamp(76px,7.6vw,110px);max-width:1440px;padding:0 clamp(16px,3vw,44px)}
.tt-logo{color:var(--tt-tinta);text-decoration:none;min-width:0;justify-self:start;position:relative;z-index:2}
.tt-marca{display:flex;flex-direction:column;line-height:.9;min-width:0}
.tt-marca b{font:400 clamp(30px,3.3vw,48px)/.9 'Instrument Serif',serif;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tt-marca small{font:400 clamp(13px,1.2vw,17px)/1.1 'Instrument Serif',serif;font-style:italic;letter-spacing:.12em;padding-left:1.6em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tt-marca .logo{height:54px;width:auto;align-self:flex-start}
body.l-trato .tt-nav{display:flex;gap:16px;justify-self:center}
.tt-nav a{font:400 16px/1 'Hanken Grotesk',sans-serif;color:var(--tt-tinta);text-decoration:none;white-space:nowrap}
.tt-nav a:hover{text-decoration:underline;text-underline-offset:4px}
.tt-b-cta{justify-self:end;min-height:48px;padding:12px 40px}
body.l-trato .tt-menu{display:none;justify-self:end;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.tt-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 10px;cursor:pointer;position:relative;z-index:2}
.tt-menu summary::-webkit-details-marker{display:none}
.tt-menu summary span{display:block;height:2px;background:var(--tt-tinta);transition:transform .25s,opacity .25s}
.tt-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.tt-menu[open] summary span:nth-child(2){opacity:0}
.tt-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
body.l-trato .tt-barra .tt-panel{position:fixed;left:0;right:0;top:0;padding:100px 20px 34px;background:#FFFFFF;display:flex;flex-direction:column;z-index:1;box-shadow:0 24px 40px rgba(0,0,0,.14)}
.tt-panel a:not(.tt-boton){font:400 34px/1.15 'Instrument Serif',serif;color:var(--tt-tinta);text-decoration:none;padding:10px 0;border-bottom:1px solid #E5E5E0}
.tt-panel .tt-boton{margin-top:24px;align-self:flex-start}
/* portada */
.tt-hero{position:relative;min-height:clamp(560px,calc(100svh - 110px),820px);display:flex;align-items:center;color:#FFFFFF;background:#2B2620;overflow:hidden;padding:clamp(60px,8vw,110px) 0 clamp(130px,13vw,190px)}
body.l-trato .tt-hero-foto{position:absolute;inset:0;margin:0}
.tt-hero-foto img{width:100%;height:100%;object-fit:cover}
.tt-hero-foto::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.34)}
.tt-hero::after{content:"";position:absolute;left:-12%;right:-12%;bottom:-1px;height:clamp(50px,7vw,100px);background:#FFFFFF;border-radius:50% 50% 0 0/100% 100% 0 0;z-index:1}
.tt-hero-txt{position:relative;z-index:2;width:100%}
body.l-trato .tt-hero h1{font-size:clamp(54px,9vw,130px);line-height:.92;letter-spacing:-.015em;margin:0 auto;max-width:9.5em;text-align:center;text-shadow:0 2px 30px rgba(0,0,0,.2)}
.tt-hero-sub{font:400 17px/1.5 'Hanken Grotesk',sans-serif;max-width:36em;margin:22px auto 0;text-align:center;opacity:.95}
.tt-hero-bots{text-align:center;margin:30px 0 0}
.tt-busca{max-width:900px;margin:clamp(40px,5vw,60px) auto 0}
.tt-busca label{display:block;font:400 clamp(22px,1.9vw,26px)/1.2 'Instrument Serif',serif;margin:0 0 14px}
.tt-busca-fila{display:flex;gap:8px;align-items:stretch}
.tt-busca-ic{flex:0 0 auto;width:40px;display:grid;place-items:center;background:rgba(60,60,60,.75);color:#FFFFFF}
.tt-busca input{flex:1;min-width:0;height:44px;border:0;border-radius:0;background:rgba(255,255,255,.94);padding:0 14px;font:400 16px/1 'Hanken Grotesk',sans-serif;color:#000000}
.tt-busca input::placeholder{color:#555555}
.tt-busca button{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 18px;border:0;background:rgba(60,60,60,.85);color:#FFFFFF;font:400 16px/1 'Hanken Grotesk',sans-serif;cursor:pointer}
.tt-busca button:hover{background:#000000}
/* cifras */
.tt-cifras{padding:0 0 clamp(60px,7vw,90px);margin-top:-6px;position:relative;z-index:2}
.tt-cifras ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.tt-cifras ul.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.tt-cifras ul.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.tt-cifras li{background:var(--tt-gris);border-radius:16px;padding:26px 18px;text-align:center;font:italic 400 clamp(21px,1.8vw,26px)/1.15 'Instrument Serif',serif;display:grid;place-items:center;min-height:108px}
/* quiénes somos */
.tt-sobre{padding:clamp(30px,4vw,60px) 0 clamp(60px,7vw,100px)}
.tt-sobre-rej{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,8vw,124px);align-items:center}
.tt-sobre.sin-foto .tt-sobre-rej{grid-template-columns:minmax(0,1fr);max-width:760px;margin:0 auto}
body.l-trato .tt-sobre-foto{margin:0;border-radius:16px;overflow:hidden}
.tt-sobre-foto img{display:block;width:100%;aspect-ratio:615/640;object-fit:cover}
.tt-firma{font:600 15px/1.4 'Hanken Grotesk',sans-serif;margin:16px 0 0}
/* proceso */
.tt-proceso{padding:clamp(60px,7vw,100px) 0}
.tt-proceso .tt-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,8vw,124px);align-items:start}
.tt-metodo-t{display:flex;align-items:center;gap:10px;font:400 clamp(22px,1.9vw,26px)/1 'Instrument Serif',serif;margin:0 0 18px}
.tt-pasos{list-style:none;margin:0;padding:0}
.tt-pasos li{display:grid;grid-template-columns:56px minmax(0,1fr);border-top:1px solid #000000;padding:6px 0 26px}
.tt-num{font:400 14px/1.6 'Fragment Mono',ui-monospace,monospace}
.tt-pasos li>div{padding-top:28px}
body.l-trato .tt-pasos h3{font:600 16px/1.4 'Hanken Grotesk',sans-serif;margin:0 0 4px}
.tt-pasos p{font:400 16px/1.45 'Hanken Grotesk',sans-serif;margin:0;color:var(--tt-tinta)}
/* servicios */
.tt-sv{padding:clamp(60px,7vw,100px) 0}
.tt-sv-cab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:30px clamp(30px,8vw,124px);align-items:end;margin-bottom:clamp(30px,4vw,56px)}
.tt-sv-cab .tt-p{margin:0}
.tt-tarjetas{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.tt-tarjetas.n1{grid-template-columns:minmax(0,1fr);max-width:600px}
.tt-tarjetas.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.tt-tarjetas>li{background:var(--tt-gris);border-radius:16px;padding:clamp(28px,4vw,56px) clamp(22px,4vw,56px);display:flex;flex-direction:column;gap:18px}
body.l-trato .tt-tarjetas h3{font-size:clamp(38px,3.5vw,50px);line-height:1;margin:0 0 10px}
.tt-tarjetas p{font:400 16px/1.45 'Hanken Grotesk',sans-serif;margin:0}
.tt-tarjetas .tt-precio{font:400 24px/1.1 'Instrument Serif',serif}
.tt-vinetas{margin:0;padding:0 0 0 22px;display:flex;flex-direction:column;gap:10px}
.tt-vinetas li{font:400 16px/1.4 'Hanken Grotesk',sans-serif;padding-left:6px}
.tt-vinetas li::marker{content:"\\2022";font-size:12px}
.tt-vinetas span{color:var(--tt-suave);white-space:nowrap}
.tt-tarjetas .tt-boton{margin-top:auto}
.tt-tarjetas>li>p:last-of-type,.tt-vinetas{margin-bottom:16px}
/* propiedades */
.tt-trabajo{padding:clamp(40px,5vw,70px) 0 clamp(60px,7vw,100px)}
.tt-trabajo .tt-medio{margin-bottom:clamp(30px,4vw,50px)}
.tt-props{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.tt-props.n1{grid-template-columns:minmax(0,1fr);max-width:760px}
.tt-props.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.tt-props a{display:block;background:var(--tt-gris);border-radius:16px;overflow:hidden;color:var(--tt-tinta);text-decoration:none;height:100%}
body.l-trato .tt-props figure{margin:0;overflow:hidden}
.tt-props img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .5s}
.tt-props a:hover img{transform:scale(1.03)}
.tt-props span{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px 18px;font:400 clamp(22px,1.9vw,26px)/1.15 'Instrument Serif',serif}
.tt-props span i{font-style:normal;font-family:'Hanken Grotesk',sans-serif;font-size:18px}
/* opiniones en el color de la marca */
.tt-res{background:var(--tt-acento);color:#000000;padding:clamp(70px,8vw,110px) 0}
.tt-res .tt-medio{margin-bottom:clamp(30px,4vw,50px)}
.tt-ops{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:12px;align-items:stretch}
.tt-op{background:#FFFFFF;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
body.l-trato .tt-op figure{margin:8px 8px 0;border-radius:10px;overflow:hidden}
.tt-op figure img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.tt-cap figure img{aspect-ratio:auto;height:auto}
body.l-trato .tt-op blockquote{margin:0;border:0;padding:22px 22px 24px;background:none;box-shadow:none;display:flex;flex-direction:column;gap:20px;flex:1}
.tt-op p{font:400 15px/1.5 'Hanken Grotesk',sans-serif;margin:0}
.tt-op cite{font:400 15px/1.3 'Hanken Grotesk',sans-serif;font-style:normal;margin-top:auto}
/* equipo */
.tt-equipo{padding:clamp(60px,7vw,100px) 0}
.tt-equipo .tt-medio{margin-bottom:30px}
.tt-eqs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:12px}
body.l-trato .tt-eqs figure{margin:0;border-radius:16px;overflow:hidden;background:var(--tt-gris)}
.tt-eqs img{width:100%;aspect-ratio:4/5;object-fit:cover}
.tt-eqs figcaption{padding:12px 16px;font:400 15px/1.3 'Hanken Grotesk',sans-serif}
/* preguntas */
body.l-trato #faq{padding:clamp(60px,7vw,100px) 0}
body.l-trato #faq .wrap{max-width:1360px;padding:0 clamp(16px,3vw,44px)}
body.l-trato #faq .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 clamp(30px,8vw,124px);align-items:start}
body.l-trato #faq .faq-l h2{grid-row:1/span 20;font-size:clamp(38px,4.1vw,59px);line-height:1.05;margin:0 0 24px}
body.l-trato #faq details{grid-column:2;border:0;border-top:1px solid #000000;padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-trato #faq details:last-child{border-bottom:1px solid #000000}
body.l-trato #faq summary{font:400 clamp(21px,1.8vw,25px)/1.25 'Instrument Serif',serif;color:var(--tt-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 0}
body.l-trato #faq summary::-webkit-details-marker{display:none}
body.l-trato #faq summary::after{content:"+";flex:0 0 auto;font:400 16px/1 'Fragment Mono',monospace;transition:transform .25s}
body.l-trato #faq details[open] summary::after{transform:rotate(45deg)}
body.l-trato #faq details p{font:400 16px/1.5 'Hanken Grotesk',sans-serif;color:var(--tt-suave);margin:0 0 20px}
/* cierre */
.tt-contacto{padding:clamp(70px,8vw,110px) 0}
.tt-contacto .tt-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px clamp(30px,8vw,124px);align-items:start}
.tt-ct-izq .tt-medio{margin-bottom:24px}
.tt-ct-datos{list-style:none;margin:28px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 24px}
.tt-ct-datos li{display:flex;flex-direction:column;gap:4px}
.tt-ct-datos small{font:400 12px/1.3 'Fragment Mono',monospace;text-transform:uppercase;color:var(--tt-suave)}
.tt-ct-datos a,.tt-ct-datos span{font:400 16px/1.45 'Hanken Grotesk',sans-serif;color:var(--tt-tinta);text-decoration:none;overflow-wrap:anywhere}
.tt-ct-datos a:hover{text-decoration:underline;text-underline-offset:3px}
.tt-form{display:flex;flex-direction:column;gap:10px}
.tt-form label{font:400 15px/1.3 'Hanken Grotesk',sans-serif}
.tt-form textarea{width:100%;min-height:150px;border:1px solid #BDBDB8;border-radius:6px;padding:12px 14px;font:400 16px/1.45 'Hanken Grotesk',sans-serif;color:#000000;background:#FFFFFF;resize:vertical}
.tt-form textarea:focus{outline:2px solid #000000;outline-offset:1px}
.tt-form .tt-boton{align-self:flex-start;border-radius:6px;padding:10px 22px}
/* pie negro */
body.l-trato .tt-pie{margin:0;border:0;background:#000000;color:#FFFFFF;padding:clamp(50px,6vw,80px) 0 100px;text-align:left}
.tt-pie-arr{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,.7fr));gap:30px}
.tt-pie-arr>div{display:flex;flex-direction:column;gap:8px;min-width:0}
.tt-pie-grande{font:400 clamp(38px,4.1vw,59px)/1 'Instrument Serif',serif;margin:0 0 20px}
.tt-pie-t{font:400 clamp(28px,2.6vw,38px)/1 'Instrument Serif',serif;margin:0 0 8px}
body.l-trato .tt-pie-arr>div:not(.tt-pie-frase) a{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:400 15px/1.5 'Hanken Grotesk',sans-serif;color:#FFFFFF;text-decoration:none;overflow-wrap:anywhere}
body.l-trato .tt-pie-arr>div:not(.tt-pie-frase) a:hover{text-decoration:underline;text-underline-offset:3px}
.tt-pie-legal{margin:0;font:400 13px/1.5 'Hanken Grotesk',sans-serif;color:rgba(255,255,255,.78);max-width:30em}
body.l-trato .tt-pie-legal .pie-marcas{justify-content:flex-start}
body.l-trato .wa{background:#000000;box-shadow:0 0 0 2px #FFFFFF,0 8px 20px rgba(0,0,0,.25)}
@media (prefers-reduced-motion:reduce){.tt-boton,.tt-props img,.tt-menu summary span,body.l-trato #faq summary::after{transition:none}}
@media (max-width:1000px){
  body.l-trato .tt-barra .in{grid-template-columns:minmax(0,1fr) auto}
  body.l-trato .tt-nav,.tt-b-cta{display:none}
  body.l-trato .tt-menu{display:block}
  .tt-cifras ul,.tt-cifras ul.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tt-tarjetas,.tt-tarjetas.n2{grid-template-columns:minmax(0,1fr)}
  .tt-pie-arr{grid-template-columns:repeat(3,minmax(0,1fr))}
  .tt-pie-frase{grid-column:1/-1}
}
@media (max-width:760px){
  .tt-sobre-rej,.tt-proceso .tt-in,.tt-sv-cab,.tt-contacto .tt-in{grid-template-columns:minmax(0,1fr)}
  body.l-trato #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-trato #faq .faq-l h2{grid-row:auto}
  body.l-trato #faq details{grid-column:1}
  .tt-props,.tt-props.n2{grid-template-columns:minmax(0,1fr)}
  .tt-busca-fila{flex-wrap:wrap}
  .tt-busca input{flex:1 1 calc(100% - 48px)}
  .tt-busca button{flex:1 1 100%;justify-content:center}
  .tt-ct-datos{grid-template-columns:minmax(0,1fr)}
  .tt-pie-arr{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tt-hero{padding-top:50px}
}
@media (max-width:420px){
  .tt-cifras ul,.tt-cifras ul.n2,.tt-cifras ul.n3{grid-template-columns:minmax(0,1fr)}
  .tt-cifras li{min-height:0;padding:20px 16px}
}
`;
