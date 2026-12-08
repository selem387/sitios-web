// Opción BE "Fachada" (8-dic-2026). Única referencia: danimagroup.com (inmobiliaria de Madrid, España).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco con tinta azul marino (#001133) en todo el texto, un naranja (#F7874A) solo en el botón de la barra y en
//    "Ver Portfolio", botones azul marino en píldora (radio 80 px), una banda azul muy pálida y secciones gris claro.
// 2. Barra blanca: logotipo (ícono de casa + nombre con "G R O U P" espaciado debajo), ligas grises y botón naranja.
// 3. Portada: titular Playfair Display de 64 px en mayúsculas a la izquierda, un renglón en negritas y un párrafo;
//    a la derecha una columna angosta con dos fotos apiladas y, debajo del texto, una foto ancha que llega hasta ellas.
// 4. "Tradición y vanguardia": foto vertical a la izquierda; renglón chico, titular en mayúsculas y texto a la derecha.
// 5. "Trayectoria / Nuestra experiencia nos define" y los valores en dos columnas (negritas + texto ligero) bajo una línea.
// 6. Opiniones de Google en tarjetas gris claro de cuatro columnas, con estrellas y el nombre con su inicial en círculo.
// 7. Banda azul pálida "Te ayudamos sea cuál sea tu necesidad" con tarjetas blancas: ícono de línea, título Playfair
//    y botón azul marino en píldora.
// 8. Preguntas frecuentes en una columna angosta centrada, con flecha hacia abajo y líneas grises.
// 9. "Últimas ventas" sobre gris: tarjetas blancas con foto, el barrio en Playfair, la píldora "Vendido" y los datos.
// 10. "¿Qué servicios ofrecemos?": titular en mayúsculas, línea y columnas con ícono en un cuadro gris y negritas.
// 11. "El equipo": retratos redondos centrados.  12. Banda azul marino con la pregunta en Playfair y el botón verde de
//    WhatsApp; pie azul marino con logotipo blanco y columnas de ligas.
// Letra: Playfair Display y Roboto (las mismas del modelo, en Google Fonts).
//
// Técnica: CSS nativo; un script corto cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BE = { titulos: 'Playfair Display', cuerpo: 'Roboto', ui: 'Roboto', estilo: 'elegante' };
export const URL_FUENTES_BE = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=Roboto:wght@300;400;500;700&display=swap';

/** Cifra en dos partes: el número grande ("+15", "#1", "$40M") y lo que dice. Si no empieza con número, null. */
export function cifra(texto) {
  const m = String(texto || '').trim().match(/^([#+$]?\s?\d[\d.,]*\s?(?:%|[MK]\b|mil\b)?\+?)\s*(.*)$/i);
  return m ? { n: m[1].replace(/\s+/g, ''), t: m[2] } : null;
}

/** Nombre de una propiedad en dos partes, como las tarjetas del modelo ("Arganzuela / Embajadores"):
 *  "Casa en Temozón Norte" → { lugar: 'Temozón Norte', tipo: 'Casa' }. Si no dice "en", todo es el lugar. */
export function propiedad(nombre) {
  const s = String(nombre || '').trim();
  const m = s.match(/^(.{2,40}?)\s+en\s+(.{2,})$/i);
  const may = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  return m ? { lugar: may(m[2].trim()), tipo: m[1].trim() } : { lugar: s, tipo: '' };
}

const FLECHA = '<svg class="fc-fl" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const WA = '<svg viewBox="0 0 32 32" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.1-.5-.2-.7.1l-1 1.3c-.2.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.7 5 2.1.9 3 1 4 .8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.6-.3Z"/></svg>';
const CASA = '<svg viewBox="0 0 28 32" width="26" height="30" aria-hidden="true"><path d="M2 12.5L14 2l12 10.5V30H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 30V17a4 4 0 0 1 8 0v13" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
// Íconos de línea delgada, como los del modelo (persona en marco, llave, casa con signo de pesos, portafolio, banco, documento).
const ICONOS = [
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M3 9V3h6M23 3h6v6M29 23v6h-6M9 29H3v-6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="16" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 25c1.2-4.6 4.4-7 8-7s6.8 2.4 8 7" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="8" cy="16" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M13 16h16M24 16v4M28 16v3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M4 14L16 4l12 10M7 12v15h18V12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M18.5 15.5c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2-.5-2.5-1.5M16 12.5v1.5M16 22v1.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect x="4" y="9" width="24" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 9V6h8v3M4 16h24" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M4 11L16 4l12 7zM6 27h20M5 30h22M8 14v10M13 14v10M19 14v10M24 14v10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M7 3h13l5 5v21H7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 11h7M11 15h10M11 19h6M19 27l7-7 2 2-7 7h-2z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
];
const ESTRELLAS = '<span class="fc-est" aria-label="Cinco estrellas">&#9733;&#9733;&#9733;&#9733;&#9733;</span>';
const CHEQUE = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="#1A73E8"/><path d="M4.5 8.2l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" stroke-width="1.6"/></svg>';
// Colores de los círculos con la inicial (como los avatares de Google del modelo).
const AVATARES = ['#7B1FA2', '#388E3C', '#C2185B', '#455A64', '#F4511E', '#1976D2'];

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Portada: titular en mayúsculas, renglón en negritas, párrafo y botones; a la derecha dos fotos apiladas y, bajo el
 *  texto, la foto principal a lo ancho. Con una sola foto, la foto va a la derecha a toda la altura. */
export function portadaFachada({ lema, titular, subtitulo, foto, lado, img, enPortada, wa, cta }) {
  const fotos = [foto, ...lado].filter((x) => x?.url);
  fotos.forEach((x) => enPortada.add(x.url));
  const forma = !foto?.url ? 'sin-foto' : lado.length >= 2 ? 'collage' : lado.length === 1 ? 'una-lado' : 'sola';
  const ladoHTML = lado.map((x, k) => `<figure class="fc-hl fc-hl${k + 1}">${img(x, { eager: true })}</figure>`).join('');
  return `<section class="fc-hero ${forma}" id="inicio"><div class="fc-in"><div class="fc-hero-txt"><h1>${esc(titular)}</h1>${lema ? `<p class="fc-lema">${esc(lema)}</p>` : ''}${subtitulo ? `<p class="fc-p">${esc(subtitulo)}</p>` : ''}<p class="fc-bots"><a class="fc-boton marino"${wa}>${esc(cta)} ${FLECHA}</a></p></div>${foto?.url ? `<figure class="fc-hancha">${img(foto, { eager: true })}</figure>` : ''}${ladoHTML}</div></section>`;
}

/** Quiénes somos: foto vertical a la izquierda; renglón chico, titular en mayúsculas y texto a la derecha. */
export function sobreFachada({ ante, titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  return `<section class="fc-sobre${foto ? '' : ' sin-foto'}" id="sobre"><div class="fc-in">${foto ? `<figure class="fc-sobre-foto">${img(foto)}</figure>` : ''}<div class="fc-sobre-txt">${ante ? `<p class="fc-ante">${esc(ante)}</p>` : ''}<h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'fc-p')}${firma ? `<p class="fc-firma">${esc(firma)}</p>` : ''}</div></div></section>`;
}

/** Trayectoria: titular en mayúsculas y las cifras como los valores del modelo, en dos columnas bajo una línea. */
export function trayectoriaFachada({ titulo, cifras }) {
  if (cifras.length < 2) return '';
  const lis = cifras.slice(0, 6).map((x) => {
    const c = cifra(x);
    return c && c.t ? `<li><b>${esc(c.n)}</b><span>${esc(c.t)}</span></li>` : `<li class="sin-n"><span>${esc(x)}</span></li>`;
  }).join('');
  return `<section class="fc-tray"><div class="fc-in"><p class="fc-ante">Trayectoria</p><h2>${esc(titulo)}</h2><ul class="fc-valores">${lis}</ul></div></section>`;
}

/** Servicios: banda azul pálida con el titular centrado y tarjetas blancas (ícono, título Playfair, texto y píldora). */
export function serviciosFachada({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li>${ICONOS[k % 3]}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="fc-precio">${esc(precio)}</p>` : ''}<a class="fc-boton marino chico"${waFoto({ nombre: g.nombre })}>Preguntar</a></li>`;
  }).join('');
  const n = grupos.length === 1 ? 1 : grupos.length === 2 || grupos.length === 4 ? 2 : 3;
  return `<section class="fc-palida" id="servicios"><div class="fc-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="fc-p fc-centro">${esc(texto)}</p>` : ''}<ul class="fc-sv n${n}">${lis}</ul></div></section>`;
}

/** Propiedades: sobre gris, tarjetas blancas con foto, el lugar en Playfair, la píldora y el tipo debajo;
 *  las fotos sin nombre siguen en un mosaico como el del modelo. */
export function trabajoFachada({ titulo, tarjetas, mosaico, img, waFoto, wa, ciudad }) {
  if (!tarjetas.length && !mosaico.length) return '';
  const tjs = tarjetas.map((x) => {
    const { lugar, tipo } = propiedad(x.nombre);
    return `<li><a${waFoto(x)}><figure>${img(x)}</figure><span class="fc-tj-fila"><b>${esc(lugar)}</b><i>Consultar</i></span>${tipo || ciudad ? `<small>${esc(tipo || ciudad)}</small>` : ''}<em>Pide fotos y precio por WhatsApp</em></a></li>`;
  }).join('');
  // El mosaico va en grupos de hasta cinco fotos, cada grupo con su acomodo, para que nunca queden huecos.
  const grupos = [];
  for (let k = 0; k < mosaico.length; k += 5) grupos.push(mosaico.slice(k, k + 5));
  const mos = grupos.map((g) => `<div class="fc-mos n${g.length}">${g.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a></figure>`).join('')}</div>`).join('');
  return `<section class="fc-gris fc-trabajo" id="trabajo"><div class="fc-in"><h2>${esc(titulo)}</h2>${tjs ? `<ul class="fc-tjs${tarjetas.length < 3 ? ` n${tarjetas.length}` : ''}">${tjs}</ul>` : ''}${mos ? `<div class="fc-mosaicos">${mos}</div>` : ''}<p class="fc-centro fc-mas"><a class="fc-boton acento"${wa}>Ver más propiedades ${FLECHA}</a></p></div></section>`;
}

/** Proceso: renglón chico, titular en mayúsculas, línea y columnas con el número en un cuadro gris (los íconos del modelo). */
export function procesoFachada({ titulo, texto, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="fc-cuadro">${k + 1}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="fc-proceso" id="proceso"><div class="fc-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="fc-p">${esc(texto)}</p>` : ''}<ol class="fc-pasos${pasos.length === 4 ? ' n4' : ''}">${lis}</ol></div></section>`;
}

/** Opiniones: tarjeta de calificación como la de Google del modelo y tarjetas gris claro con el nombre debajo. */
export function resenasFachada({ titulo, testimonios, capturas, img, wa }) {
  if (!testimonios.length && !capturas.length) return '';
  const cab = testimonios.length ? `<div class="fc-calif"><p><b>Opiniones</b> de clientes</p><p class="fc-calif-n"><b>5.0</b>${ESTRELLAS}<small>(${testimonios.length})</small></p><a class="fc-boton azulg chico"${wa}>Déjanos tu opinión</a></div>` : '';
  const tjs = testimonios.map((x, k) => {
    const nom = x.nombre || 'Cliente';
    return `<figure class="fc-op"><blockquote>${ESTRELLAS}<p>${esc(x.texto)}</p></blockquote><figcaption><i style="background:${AVATARES[k % AVATARES.length]}">${esc(nom.trim().charAt(0).toUpperCase())}</i><span>${esc(nom)} ${CHEQUE}</span></figcaption></figure>`;
  }).join('');
  const caps = capturas.map((x) => `<figure class="fc-op fc-cap">${img(x)}</figure>`).join('');
  return `<section class="fc-res" id="resenas"><div class="fc-in"><h2>${esc(titulo)}</h2>${cab}<div class="fc-ops">${tjs}${caps}</div></div></section>`;
}

/** Equipo: retratos redondos centrados, con el nombre en Playfair si lo trae. */
export function equipoFachada({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => `<figure class="fc-eq">${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('');
  return `<section class="fc-equipo" id="equipo"><div class="fc-in"><h2>${esc(titulo)}</h2><div class="fc-eqs">${figs}</div></div></section>`;
}

/** Cierre: banda azul marino con la pregunta en Playfair y el botón verde de WhatsApp; debajo, los datos. */
export function contactoFachada({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const datos = [
    tel ? `<li><small>WhatsApp</small><a${wa}>${esc(telefono(tel))}</a></li>` : '',
    dir ? `<li><small>Oficina</small><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></li>` : '',
    zona ? `<li><small>Zonas</small><span>${esc(zona)}</span></li>` : '',
    horario ? `<li><small>Horario</small><span>${esc(horario)}</span></li>` : '',
    email ? `<li><small>Correo</small><a href="mailto:${esc(email)}">${esc(email)}</a></li>` : '',
  ].join('');
  return `<section class="fc-contacto" id="contacto"><div class="fc-in"><div class="fc-ct-fila"><div><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}</div><a class="fc-boton verde"${wa}>${WA} ${esc(cta)}</a></div>${datos ? `<ul class="fc-ct-datos">${datos}</ul>` : ''}</div></section>`;
}

/** Logotipo: el del cliente, o el ícono de casa con la primera palabra en Playfair y el resto espaciado debajo. */
export function marcaFachada({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="fc-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  const resto = ps.slice(1).join(' ');
  return `<span class="fc-marca">${CASA}<span class="fc-marca-t"><b>${esc(ps[0] || '')}</b>${resto ? `<small>${esc(resto)}</small>` : ''}</span></span>`;
}

/** Barra blanca: logotipo, ligas grises y botón del color de la marca; en celular un <details>. */
export function barraFachada({ marca, navs, wa, cta }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra fc-barra"><div class="in"><a class="fc-logo" href="#inicio">${marca}</a><nav class="fc-nav">${links}<a href="#contacto">Contacto</a></nav><a class="fc-boton acento cuadro fc-b-cta"${wa}>${esc(cta)}</a><details class="fc-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="fc-panel">${links}<a href="#contacto">Contacto</a><a class="fc-boton acento cuadro"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

/** Pie azul marino: logotipo blanco y redes; columnas de ligas, contacto y dirección; línea legal a la derecha. */
export function pieFachada({ dentro, marca, navs, tel, wa, email, dir, redes }) {
  const col = (t, v) => (v ? `<div><p class="fc-pie-t">${esc(t)}</p>${v}</div>` : '');
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const ct = [`<a${wa}>WhatsApp</a>`, tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join('');
  const rs = redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('');
  return `<footer class="fc-pie"><div class="fc-in"><div class="fc-pie-arr"><div class="fc-pie-marca">${marca}</div>${col('Ligas', ligas)}${col('Contacto', ct)}${col('Dirección', dir ? `<span>${esc(dir)}</span>` : '')}${col('Redes', rs)}</div><p class="fc-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_FACHADA = `<script>(()=>{const m=document.querySelector('.fc-menu');if(!m)return;m.querySelectorAll('.fc-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarFachada(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraFachada(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieFachada({ ...o, dentro }));
}

export const CSS_FACHADA = `
html:has(body.l-fachada){background:#FFFFFF}
body.l-fachada{--fc-acento:var(--p);--fc-palido:var(--mut);--fc-marino:var(--banda);--fc-tinta:#001133;--fc-gris:#EEEEEE;--fc-linea:#E2E5EA;background:#FFFFFF;color:var(--fc-tinta);font-family:'Roboto',system-ui,sans-serif;font-weight:300;font-size:16px}
body.l-fachada h1,body.l-fachada h2,body.l-fachada h3{font-family:'Playfair Display',Georgia,serif;font-weight:400;letter-spacing:0;color:var(--fc-tinta)}
body.l-fachada h2{font-size:clamp(32px,3.4vw,48px);line-height:1.2;text-transform:uppercase;margin:0 0 18px}
body.l-fachada img,body.l-fachada figure{border-radius:0}
body.l-fachada b,body.l-fachada strong{font-weight:700}
.fc-in{max-width:1280px;margin:0 auto;padding:0 clamp(16px,3.4vw,48px)}
.fc-centro{text-align:center;margin-left:auto!important;margin-right:auto!important}
.fc-p{font:300 16px/1.5 'Roboto',sans-serif;color:var(--fc-tinta);margin:0 0 14px;max-width:42em}
.fc-ante{font:400 15px/1.4 'Roboto',sans-serif;color:var(--fc-tinta);margin:0 0 8px}
.fc-fl{flex:0 0 auto}
.fc-est{color:#FBBC04;letter-spacing:1px;font-size:15px}
.fc-bots{display:flex;flex-wrap:wrap;gap:12px;margin:28px 0 0}
.fc-boton{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:12px 24px;border:1px solid transparent;border-radius:80px;font:400 16px/1.2 'Roboto',sans-serif;text-decoration:none!important;transition:background-color .2s,filter .2s,color .2s}
.fc-boton.marino{background:var(--fc-tinta);border-color:var(--fc-tinta);color:#FFFFFF!important}
.fc-boton.marino:hover{background:#0B2A5E}
.fc-boton.acento{background:var(--fc-acento);border-color:var(--fc-acento);color:#FFFFFF!important}
.fc-boton.acento:hover,.fc-boton.verde:hover,.fc-boton.azulg:hover{filter:brightness(1.1)}
.fc-boton.cuadro{border-radius:8px}
.fc-boton.verde{background:#25D366;border-color:#25D366;color:#FFFFFF!important;border-radius:6px;font-weight:500}
.fc-boton.azulg{background:#1A56C9;border-color:#1A56C9;color:#FFFFFF!important;font-weight:500}
.fc-boton.chico{min-height:40px;padding:9px 20px;font-size:14px}
/* barra */
body.l-fachada .fc-barra{position:sticky;top:0;z-index:50;background:#FFFFFF;border:0;box-shadow:none;backdrop-filter:none}
body.l-fachada .fc-barra .in{display:flex;align-items:center;gap:clamp(14px,2.4vw,40px);height:72px;max-width:1440px;padding:0 clamp(16px,3.4vw,48px)}
.fc-logo{text-decoration:none;margin-right:auto;min-width:0;color:var(--fc-tinta);position:relative;z-index:2}
.fc-marca{display:flex;align-items:center;gap:8px;color:var(--fc-tinta);min-width:0}
.fc-marca svg{flex:0 0 auto}
.fc-marca-t{display:flex;flex-direction:column;min-width:0}
.fc-marca-t b{font:400 clamp(22px,2vw,28px)/1 'Playfair Display',serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fc-marca-t small{font:500 8px/1.2 'Roboto',sans-serif;letter-spacing:.42em;text-transform:uppercase;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fc-marca .logo{height:46px;width:auto}
body.l-fachada .fc-nav{display:flex;gap:clamp(18px,2.6vw,40px)}
.fc-nav a{font:400 15px/1 'Roboto',sans-serif;color:#4A5468;text-decoration:none;white-space:nowrap}
.fc-nav a:hover{color:var(--fc-tinta)}
.fc-b-cta{min-height:40px;padding:9px 20px;font-size:15px}
body.l-fachada .fc-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.fc-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:5px;width:40px;height:40px;padding:0 9px;cursor:pointer;position:relative;z-index:2}
.fc-menu summary::-webkit-details-marker{display:none}
.fc-menu summary span{display:block;height:2px;background:var(--fc-tinta);transition:transform .25s,opacity .25s}
.fc-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.fc-menu[open] summary span:nth-child(2){opacity:0}
.fc-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
body.l-fachada .fc-barra .fc-panel{position:fixed;left:0;right:0;top:0;padding:86px 20px 30px;background:#FFFFFF;display:flex;flex-direction:column;z-index:1;box-shadow:0 20px 40px rgba(0,17,51,.14)}
.fc-panel a:not(.fc-boton){font:400 24px/1.25 'Playfair Display',serif;color:var(--fc-tinta);text-decoration:none;padding:12px 0;border-bottom:1px solid var(--fc-linea)}
.fc-panel .fc-boton{margin-top:22px;align-self:flex-start}
/* portada */
.fc-hero{padding:clamp(40px,8vw,120px) 0 clamp(60px,8vw,120px)}
.fc-hero .fc-in{display:grid;grid-template-columns:minmax(0,3.3fr) minmax(0,1fr);grid-template-areas:"txt l1" "ancha l2";column-gap:0;row-gap:0}
.fc-hero-txt{grid-area:txt;padding-right:clamp(20px,6vw,120px);align-self:center}
body.l-fachada .fc-hero h1{font-size:clamp(40px,4.45vw,64px);line-height:1.1;text-transform:uppercase;margin:0 0 22px;max-width:11.5em}
.fc-lema{font:500 17px/1.4 'Roboto',sans-serif;margin:0 0 18px}
.fc-hero .fc-p{max-width:44em}
body.l-fachada .fc-hl,body.l-fachada .fc-hancha{margin:0}
.fc-hl img,.fc-hancha img{display:block;width:100%;height:100%;object-fit:cover}
.fc-hl1{grid-area:l1;align-self:end;aspect-ratio:323/360;margin-top:56px!important}
.fc-hl2{grid-area:l2;aspect-ratio:323/440;margin-top:32px!important}
.fc-hancha{grid-area:ancha;margin-top:132px!important;height:clamp(300px,41vw,590px)}
.fc-hero.una-lado .fc-hl1{grid-area:l1}
.fc-hero.una-lado .fc-in{grid-template-areas:"txt l1" "ancha ancha"}
.fc-hero.una-lado .fc-hancha{margin-top:40px!important}
.fc-hero.sola .fc-in{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);grid-template-areas:"txt ancha"}
.fc-hero.sola .fc-hancha{margin-top:0!important;height:auto;aspect-ratio:4/5}
.fc-hero.sin-foto .fc-in{grid-template-columns:minmax(0,1fr);grid-template-areas:"txt"}
/* quiénes somos */
.fc-sobre{padding:clamp(40px,6vw,100px) 0}
.fc-sobre .fc-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,2.6vw,36px);align-items:end}
.fc-sobre.sin-foto .fc-in{grid-template-columns:minmax(0,1fr)}
body.l-fachada .fc-sobre-foto{margin:0}
.fc-sobre-foto img{display:block;width:100%;aspect-ratio:620/760;object-fit:cover}
.fc-sobre-txt{padding-bottom:clamp(0px,8vw,120px)}
body.l-fachada .fc-sobre h2{font-size:clamp(32px,3.4vw,48px);max-width:13em}
.fc-sobre .fc-p{color:var(--fc-tinta)}
.fc-firma{font:500 14px/1.4 'Roboto',sans-serif;margin:18px 0 0}
/* trayectoria */
.fc-tray{padding:clamp(30px,5vw,70px) 0 clamp(50px,7vw,100px)}
.fc-valores{list-style:none;margin:40px 0 0;padding:44px 0 0;border-top:1px solid var(--fc-linea);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:40px clamp(24px,5vw,80px)}
.fc-valores li{display:flex;flex-direction:column;gap:8px}
.fc-valores b{font:400 clamp(36px,3.2vw,46px)/1.05 'Playfair Display',serif}
.fc-valores span{font:300 16px/1.5 'Roboto',sans-serif}
.fc-valores .sin-n span{font-weight:700}
/* reseñas */
.fc-res{padding:clamp(60px,7vw,100px) 0}
body.l-fachada .fc-res h2{text-align:center;text-transform:none;font-size:clamp(28px,2.6vw,36px)}
.fc-calif{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px;background:#F6F7F9;border-radius:8px;padding:18px 22px;margin:0 0 16px}
.fc-calif p{margin:0;font:400 16px/1.3 'Roboto',sans-serif}
.fc-calif p b{font-weight:500}
.fc-calif-n{display:flex;align-items:center;gap:8px}
.fc-calif-n b{font:500 20px/1 'Roboto',sans-serif}
.fc-calif-n small{font:400 12px/1 'Roboto',sans-serif;color:#70757A}
.fc-ops{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:16px 16px}
body.l-fachada .fc-op{margin:0;display:flex;flex-direction:column;gap:12px}
body.l-fachada .fc-op blockquote{margin:0;background:#F6F7F9;border:0;border-radius:8px;box-shadow:none;padding:18px 18px 20px;flex:1;display:flex;flex-direction:column;gap:10px}
.fc-op blockquote p{font:400 14px/1.5 'Roboto',sans-serif;color:var(--fc-tinta);margin:0}
.fc-op figcaption{display:flex;align-items:center;gap:10px;font:500 14px/1.3 'Roboto',sans-serif;padding:0 4px}
.fc-op figcaption i{flex:0 0 auto;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#FFFFFF;font:500 15px/1 'Roboto',sans-serif;font-style:normal}
.fc-op figcaption span{display:inline-flex;align-items:center;gap:5px}
.fc-cap img{width:100%;height:auto;border-radius:8px!important}
/* servicios: banda pálida con tarjetas */
.fc-palida{background:var(--fc-palido);padding:clamp(56px,6vw,80px) 0}
body.l-fachada .fc-palida h2{text-align:center;text-transform:none;font-size:clamp(28px,2.6vw,36px);max-width:16em;margin-left:auto;margin-right:auto}
.fc-sv{list-style:none;margin:clamp(24px,3vw,40px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.fc-sv.n1{grid-template-columns:minmax(0,1fr);max-width:520px;margin-left:auto;margin-right:auto}
.fc-sv.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:1000px;margin-left:auto;margin-right:auto}
.fc-sv li{background:#FFFFFF;display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;padding:clamp(30px,3.4vw,46px) clamp(20px,2.6vw,36px)}
.fc-sv svg{color:var(--fc-tinta);margin-bottom:6px}
body.l-fachada .fc-sv h3{font-size:clamp(21px,1.7vw,24px);line-height:1.35;margin:0;max-width:14em}
.fc-sv p{font:300 15px/1.5 'Roboto',sans-serif;margin:0;max-width:26em}
.fc-sv .fc-precio{font-weight:500}
.fc-sv .fc-boton{margin-top:auto}
.fc-sv li>p:last-of-type{margin-bottom:8px}
/* propiedades */
.fc-gris{background:var(--fc-gris)}
.fc-trabajo{padding:clamp(56px,6vw,80px) 0}
body.l-fachada .fc-trabajo h2{text-align:center;text-transform:none;font-size:clamp(28px,2.6vw,36px)}
.fc-tjs{list-style:none;margin:clamp(20px,2.6vw,32px) auto 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;max-width:1100px}
.fc-tjs.n1{grid-template-columns:minmax(0,1fr);max-width:520px}
.fc-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:820px}
.fc-tjs a{display:flex;flex-direction:column;background:#FFFFFF;padding:8px 8px 16px;text-decoration:none;color:var(--fc-tinta);height:100%}
body.l-fachada .fc-tjs figure{margin:0 0 12px;overflow:hidden}
.fc-tjs img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .5s}
.fc-tjs a:hover img{transform:scale(1.03)}
.fc-tj-fila{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0 4px}
.fc-tj-fila b{font:400 clamp(19px,1.5vw,22px)/1.25 'Playfair Display',serif;min-width:0}
.fc-tj-fila i{flex:0 0 auto;font:400 12px/1 'Roboto',sans-serif;font-style:normal;border:1px solid var(--fc-linea);border-radius:80px;padding:6px 12px;background:#F6F7F9}
.fc-tjs small{font:400 13px/1.4 'Roboto',sans-serif;padding:2px 4px 0}
.fc-tjs em{font:300 13px/1.4 'Roboto',sans-serif;font-style:normal;color:#4A5468;padding:12px 4px 0;margin-top:auto}
.fc-mosaicos{display:flex;flex-direction:column;gap:12px;margin:clamp(24px,3vw,40px) auto 0;max-width:1100px}
.fc-mos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:clamp(150px,15vw,230px);gap:12px}
.fc-mos figure{margin:0;overflow:hidden}
.fc-mos a{display:block;height:100%}
.fc-mos img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.fc-mos a:hover img{transform:scale(1.03)}
.fc-mos.n1{grid-template-columns:minmax(0,1fr)}
.fc-mos.n1 figure,.fc-mos.n2 figure{grid-row:span 2}
.fc-mos.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.fc-mos.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
.fc-mos.n3 figure:first-child{grid-row:span 2}
.fc-mos.n4{grid-template-columns:repeat(3,minmax(0,1fr))}
.fc-mos.n4 figure:first-child{grid-row:span 2}
.fc-mos.n4 figure:last-child{grid-column:span 2}
.fc-mos.n5 figure:first-child{grid-column:span 2;grid-row:span 2}
.fc-mas{margin:clamp(28px,3vw,40px) 0 0}
/* proceso */
.fc-proceso{padding:clamp(60px,7vw,100px) 0}
.fc-proceso .fc-p{max-width:40em}
.fc-pasos{list-style:none;margin:36px 0 0;padding:56px 0 0;border-top:1px solid var(--fc-linea);display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:52px clamp(24px,4vw,60px)}
.fc-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.fc-pasos li{display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.fc-cuadro{width:48px;height:48px;display:grid;place-items:center;background:#F2F2F2;font:400 22px/1 'Playfair Display',serif;margin-bottom:12px}
body.l-fachada .fc-pasos h3{font:700 16px/1.45 'Roboto',sans-serif;margin:0}
.fc-pasos p{font:300 15px/1.5 'Roboto',sans-serif;margin:0}
/* equipo */
.fc-equipo{padding:clamp(56px,6vw,90px) 0;text-align:center}
body.l-fachada .fc-equipo h2{text-transform:none;font-size:clamp(28px,2.6vw,36px)}
.fc-eqs{display:flex;flex-wrap:wrap;justify-content:center;gap:28px 60px;margin-top:30px;padding-top:40px;border-top:1px solid var(--fc-linea)}
body.l-fachada .fc-eq{margin:0;width:140px}
body.l-fachada .fc-eq img{width:120px;height:120px;border-radius:50%;object-fit:cover;margin:0 auto}
.fc-eq figcaption{font:400 15px/1.3 'Roboto',sans-serif;margin-top:10px}
/* preguntas */
body.l-fachada #faq{padding:clamp(60px,7vw,100px) 0}
body.l-fachada #faq .wrap{max-width:760px;padding:0 clamp(16px,3.4vw,48px)}
body.l-fachada #faq .faq-l h2{font-size:clamp(28px,2.6vw,36px);text-transform:none;margin:0 0 26px}
body.l-fachada #faq .faq-l h2::before{content:"Te escuchamos";display:block;font:400 14px/1.4 'Roboto',sans-serif;margin:0 0 6px}
body.l-fachada #faq details{border:0;border-bottom:1px solid var(--fc-linea);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-fachada #faq summary{font:400 16px/1.4 'Roboto',sans-serif;color:var(--fc-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 6px}
body.l-fachada #faq summary::-webkit-details-marker{display:none}
body.l-fachada #faq summary::after{content:"";flex:0 0 auto;width:8px;height:8px;border-right:1.6px solid currentColor;border-bottom:1.6px solid currentColor;transform:translateY(-3px) rotate(45deg);transition:transform .25s}
body.l-fachada #faq details[open] summary::after{transform:translateY(2px) rotate(-135deg)}
body.l-fachada #faq details p{font:300 15px/1.55 'Roboto',sans-serif;color:var(--fc-tinta);margin:0 6px 18px}
/* cierre azul marino */
.fc-contacto{background:linear-gradient(110deg,#0B1F4D 0%,var(--fc-marino) 60%);color:#FFFFFF;padding:clamp(60px,7vw,100px) 0 clamp(40px,5vw,60px)}
.fc-ct-fila{display:flex;justify-content:space-between;align-items:center;gap:30px}
body.l-fachada .fc-contacto h2{color:#FFFFFF;text-transform:none;font-size:clamp(28px,2.6vw,36px);line-height:1.25;max-width:22em;margin:0}
.fc-ct-fila p{font:300 16px/1.5 'Roboto',sans-serif;color:rgba(255,255,255,.88);margin:14px 0 0;max-width:40em}
.fc-ct-fila .fc-boton{flex:0 0 auto}
.fc-ct-datos{list-style:none;margin:clamp(40px,5vw,60px) 0 0;padding:30px 0 0;border-top:1px solid rgba(255,255,255,.16);display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:18px 30px}
.fc-ct-datos li{display:flex;flex-direction:column;gap:4px}
.fc-ct-datos small{font:500 13px/1.3 'Roboto',sans-serif;color:#FFFFFF}
.fc-ct-datos span,.fc-ct-datos a{font:300 14px/1.5 'Roboto',sans-serif;color:rgba(255,255,255,.82);text-decoration:none}
.fc-ct-datos a:hover{color:#FFFFFF}
/* pie */
body.l-fachada .fc-pie{margin:0;border:0;background:var(--fc-marino);color:#FFFFFF;padding:clamp(40px,5vw,60px) 0 90px;text-align:left}
.fc-pie-arr{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(4,minmax(0,1fr));gap:30px}
.fc-pie-arr>div{display:flex;flex-direction:column;gap:8px;min-width:0}
.fc-pie-marca{color:#FFFFFF}
.fc-pie-marca .fc-marca{color:#FFFFFF}
.fc-pie-marca .fc-marca-t b{font-size:24px}
.fc-pie-t{font:500 14px/1.3 'Roboto',sans-serif;margin:0 0 4px;color:#FFFFFF}
body.l-fachada .fc-pie-arr>div:not(.fc-pie-marca) a,body.l-fachada .fc-pie-arr>div:not(.fc-pie-marca)>span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:300 13px/1.5 'Roboto',sans-serif;color:rgba(255,255,255,.72);text-decoration:none;overflow-wrap:anywhere}
body.l-fachada .fc-pie-arr>div:not(.fc-pie-marca) a:hover{color:#FFFFFF}
.fc-pie-legal{margin:40px 0 0;font:300 12px/1.5 'Roboto',sans-serif;color:rgba(255,255,255,.72);text-align:right}
body.l-fachada .fc-pie-legal .pie-marcas{justify-content:flex-end}
body.l-fachada .wa{background:#25D366}
@media (prefers-reduced-motion:reduce){.fc-boton,.fc-tjs img,.fc-mos img,.fc-menu summary span,body.l-fachada #faq summary::after{transition:none}}
@media (max-width:1060px){
  body.l-fachada .fc-nav{display:none}
  body.l-fachada .fc-menu{display:block}
  .fc-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .fc-pie-arr{grid-template-columns:repeat(2,minmax(0,1fr))}
  .fc-pie-marca{grid-column:1/-1}
}
@media (max-width:760px){
  .fc-b-cta{display:none}
  .fc-hero .fc-in,.fc-hero.una-lado .fc-in{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"txt txt" "ancha ancha" "l1 l2"}
  .fc-hero.una-lado .fc-hl1{grid-area:l1/l1/l2/l2}
  .fc-hero.sola .fc-in{grid-template-columns:minmax(0,1fr);grid-template-areas:"txt" "ancha"}
  .fc-hero-txt{padding-right:0}
  .fc-hancha,.fc-hero.una-lado .fc-hancha{margin-top:30px!important;height:auto;aspect-ratio:4/3.7}
  .fc-hero.sola .fc-hancha{margin-top:30px!important;aspect-ratio:4/3.7}
  .fc-hl1{margin:16px 8px 0 0!important;align-self:start}
  .fc-hl2{margin:32px 0 0 8px!important;aspect-ratio:323/400}
  .fc-sobre .fc-in{grid-template-columns:minmax(0,1fr)}
  .fc-sobre-txt{padding-bottom:0}
  .fc-valores{grid-template-columns:minmax(0,1fr);gap:28px}
  .fc-sv,.fc-sv.n2{grid-template-columns:minmax(0,1fr)}
  .fc-tjs,.fc-tjs.n2{grid-template-columns:minmax(0,1fr)}
  .fc-mos,.fc-mos.n3,.fc-mos.n4,.fc-mos.n5{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:clamp(130px,40vw,190px)}
  .fc-mos figure:nth-child(n){grid-column:auto;grid-row:auto}
  .fc-mos.n3 figure:first-child,.fc-mos.n4 figure:first-child,.fc-mos.n4 figure:last-child,.fc-mos.n5 figure:first-child{grid-column:span 2}
  .fc-mos.n1 figure:nth-child(n),.fc-mos.n2 figure:nth-child(n){grid-row:span 2}
  .fc-mos.n2{grid-auto-rows:clamp(90px,26vw,130px)}
  .fc-pasos,.fc-pasos.n4{grid-template-columns:minmax(0,1fr);gap:36px}
  .fc-ct-fila{flex-direction:column;align-items:stretch}
  .fc-ct-fila .fc-boton{align-self:stretch}
  .fc-pie-legal{text-align:left}
}
@media (max-width:420px){
  .fc-boton{white-space:normal;text-align:center}
}
`;
