// Opción BO "Huella" (8-dic-2026). Única referencia: gelredierenartsen.nl (veterinaria rural en Países Bajos).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Fondo crema (#FFF8E3), letra casi negra; dos colores fuertes: el verde olivo de los bloques (#486628) y el naranja
//    (#FF6700) de los titulares, el logotipo y los botones; los círculos de los íconos en rojo naranja (#E23203).
// 2. Titulares en una grotesca ancha y muy gruesa con letras juntas (Landour); el texto en DM Sans de peso medio.
// 3. Barra sobre el verde: el logotipo en una píldora naranja, el menú en píldoras crema con letra naranja y "Contacto"
//    a la derecha. En celular, el logotipo y una píldora "Menu".
// 4. Portada verde con una forma diagonal más clara; titular crema enorme, dos píldoras naranjas con su círculo rojo
//    pegado (calendario, ubicación) y el texto a la derecha; abajo tres tarjetas con foto, degradado verde, el nombre de
//    la categoría y un círculo crema con flecha, montadas entre el verde y el crema.
// 5. Una frase grande en naranja; una tarjeta verde con la cita del director (comillas verde limón, foto redonda, nombre |
//    cargo) junto a una foto.
// 6. Bloque naranja redondeado con el equipo: titular crema, texto y un mosaico escalonado de fotos que se funde en
//    naranja con la píldora "Meer over ons".
// 7. Historias de pacientes: titular naranja centrado y tarjetas de foto con degradado verde y el título encima.
// 8. Base de conocimiento: titular naranja a la izquierda, texto a la derecha y renglones con foto redonda, nombre y
//    cargo en naranja, el título y un círculo rojo con flecha, separados por líneas durazno.
// 9. Bloque verde "Te ayudamos": foto con etiqueta en píldora y tres columnas (cita, horario y ubicación, urgencias) con
//    círculos crema con flecha. Pie crema en columnas con títulos naranjas, ubicaciones con círculo rojo y franja naranja.
// 10. Siempre a la vista, abajo al centro: "Afspraak maken", "Bel ons" y el círculo de WhatsApp.
// Letra: Landour → Archivo ancha (125) en 800; cuerpo DM Sans.
//
// Técnica: CSS nativo; un script corto cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BO = { titulos: 'Archivo', cuerpo: 'DM Sans', ui: 'DM Sans', estilo: 'fresco' };
export const URL_FUENTES_BO = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 378 123 4567 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Primera oración del texto, sin cortar en "Dr.", "Lic." y otras abreviaturas. Vacío si no termina antes de 260 letras. */
export function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$|[.!?](?=\n)/g;
  let m;
  while ((m = re.exec(t))) {
    const antes = t.slice(0, m.index);
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Srta|Mtro|Mtra|Prof|MVZ|C|No|Av|Col)$/i.test(antes)) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 260 && !o.includes('\n\n') ? o : '';
  }
  return t.length <= 260 && !t.includes('\n') ? t : '';
}

/** Parte el texto de "sobre": la frase naranja (primer párrafo si es corto, si no su primera oración) y la cita (lo demás). */
export function partirSobre(texto) {
  const t = String(texto || '').replace(/\r/g, '').trim();
  if (!t) return { frase: '', cita: '' };
  const [p1, ...resto] = t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  if (p1.length <= 330) return { frase: p1, cita: resto.join('\n\n') };
  const o = primeraOracion(p1);
  if (!o) return { frase: '', cita: t };
  return { frase: o, cita: [p1.slice(o.length).trim(), ...resto].filter(Boolean).join('\n\n') };
}

/** Texto sin acentos ni mayúsculas, para comparar nombres. */
export const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const FLECHA = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DIAGONAL = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M6 6l8 8M14 7v7H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CALENDARIO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 6h14v13H5zM5 10h14M9 3.5v4M15 3.5v4M13 16.5l4-4 1.5 1.5-4 4H13z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const PIN = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 21s6.5-6.2 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9.8" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
const MAS = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const COMILLAS = '<svg class="hu-comillas" viewBox="0 0 40 30" aria-hidden="true"><path d="M8 0h9L9 30H0zM27 0h9l-8 30h-9z"/></svg>';
const WA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.1-.5-.2-.7.1l-1 1.3c-.2.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.6 5.7 5 2.1.9 3 1 4 .8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5l-.6-.3Z"/></svg>';
const RED = {
  Instagram: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16.6" cy="7.4" r="1.1" fill="currentColor"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M13.4 20v-7h2.4l.4-2.8h-2.8V8.5c0-.8.3-1.4 1.4-1.4h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.6 1.3-3.6 3.7v2H8.1V13h2.4v7z" fill="currentColor"/></svg>',
};

/** Píldora naranja con su círculo rojo pegado (como "Afspraak maken" con el calendario). */
const pildora = (attrs, texto, icono, cls = '') => `<a class="hu-pil${cls ? ` ${cls}` : ''}"${attrs}><span class="hu-pil-t">${esc(texto)}</span><span class="hu-pil-c">${icono}</span></a>`;

/** Portada verde: titular, las dos píldoras, el texto y las tarjetas de categoría entre el verde y el crema. */
export function portadaHuella({ titular, subtitulo, wa, cta, segunda, tarjetas, img, enPortada }) {
  const tjs = tarjetas.map((x, k) => {
    if (x.foto?.url) enPortada.add(x.foto.url);
    return `<a class="hu-cat${x.foto ? '' : ' sin-foto'}" href="${esc(x.href)}">${x.foto ? img(x.foto, { eager: true }) : `<span class="hu-cat-n" aria-hidden="true">${String(k + 1).padStart(2, '0')}</span>`}<span class="hu-cat-t">${esc(x.nombre)}</span><span class="hu-circ crema">${FLECHA}</span></a>`;
  }).join('');
  return `<section class="hu-hero${tarjetas.length ? '' : ' sin-cats'}" id="inicio"><div class="hu-in hu-hero-in"><h1>${esc(titular)}</h1><div class="hu-hero-pie"><div class="hu-pils">${pildora(wa, cta, CALENDARIO)}${segunda ? pildora(` href="${esc(segunda.href)}"`, segunda.texto, PIN) : ''}</div>${subtitulo ? `<p class="hu-hero-txt">${esc(subtitulo)}</p>` : ''}</div></div>${tjs ? `<div class="hu-cats-fondo"><div class="hu-in"><div class="hu-cats n${tarjetas.length}">${tjs}</div></div></div>` : ''}</section>`;
}

/** La frase naranja grande y, abajo, la tarjeta verde con la cita (comillas, foto redonda, nombre | cargo) y una foto. */
export function sobreHuella({ titulo, frase, cita, foto, avatar, img, nombre, rol }) {
  if (!frase && !cita) return '';
  const quien = nombre ? `<p class="hu-quien">${avatar ? `<span class="hu-avatar">${img(avatar)}</span>` : ''}<span class="hu-quien-t"><span>${esc(nombre)}</span>${rol ? `<span>${esc(rol)}</span>` : ''}</span></p>` : '';
  const tarjeta = cita ? `<div class="hu-cita">${COMILLAS}<blockquote>${parrafosHTML(cita, 'hu-cita-p')}</blockquote>${quien}</div>` : '';
  const par = tarjeta || foto ? `<div class="hu-in"><div class="hu-par${tarjeta && foto ? '' : tarjeta ? ' solo-cita' : ' solo-foto'}">${tarjeta}${foto ? `<figure class="hu-par-foto">${img(foto)}</figure>` : ''}</div></div>` : '';
  return `<section class="hu-sobre" id="sobre"><div class="hu-in"><div class="hu-estrecho"><h2 class="hu-sr">${esc(titulo)}</h2>${frase ? `<p class="hu-frase">${esc(frase)}</p>` : ''}</div></div>${par}</section>`;
}

/** Servicios como la base de conocimiento: titular naranja y texto, renglones con número redondo, servicio, precio y
 *  círculo rojo con flecha (pregunta por WhatsApp), y la píldora del final. */
export function serviciosHuella({ titulo, texto, grupos, waFoto, precios, wa, cta }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><a class="hu-fila"${waFoto({ nombre: g.nombre })}><span class="hu-num">${String(k + 1).padStart(2, '0')}</span><span class="hu-fila-t"><h3>${esc(g.nombre)}</h3>${det ? `<span class="hu-fila-d">${esc(det)}</span>` : ''}</span>${precio ? `<span class="hu-precio">${!una && g.opciones.length > 1 ? 'Desde ' : ''}${esc(precio)}</span>` : ''}<span class="hu-circ rojo">${FLECHA}</span></a></li>`;
  }).join('');
  return `<section class="hu-sv" id="servicios"><div class="hu-in"><div class="hu-estrecho"><div class="hu-cab"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}</div><ul class="hu-filas">${lis}</ul><p class="hu-centro">${pildora(wa, cta, FLECHA, 'oscura')}</p></div></div></section>`;
}

/** Bloque naranja con el mosaico escalonado de fotos que se funde en naranja con la píldora crema. */
export function trabajoHuella({ titulo, texto, fotos, img, waFoto, boton }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}${x.tipo === 'foto_producto' && x.nombre ? `<span class="hu-etq">${esc(x.nombre)}</span>` : ''}</a></figure>`;
  // Columnas: las que dejan la última fila más llena (6, 5 o 4), para que no quede una foto sola.
  const n = fotos.length;
  const cols = n <= 6 ? n : [6, 5, 4].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return `<section class="hu-trabajo" id="trabajo"><div class="hu-in"><div class="hu-naranja"><div class="hu-naranja-txt"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}</div><div class="hu-mosaico c${cols}">${fotos.map(fig).join('')}</div>${boton ? `<div class="hu-funde"><a class="hu-pil crema" href="${esc(boton.href)}"><span class="hu-pil-t">${esc(boton.texto)}</span><span class="hu-pil-c">${DIAGONAL}</span></a></div>` : ''}</div></div></section>`;
}

/** Historias: titular naranja centrado y tarjetas (con foto y degradado verde, o verdes) con la opinión encima. */
export function resenasHuella({ titulo, texto, testimonios, fotos, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x, k) => {
    const f = fotos[k];
    const largo = String(x.texto).length > 150 ? ' largo' : '';
    return `<blockquote class="hu-hist${f ? '' : ' sin-foto'}${largo}">${f ? img(f) : COMILLAS}<span class="hu-hist-t"><span class="hu-hist-p">“${esc(x.texto)}”</span>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</span></blockquote>`;
  }).join('');
  const caps = capturas.map((x) => `<figure class="hu-hist hu-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="hu-res" id="resenas"><div class="hu-in"><div class="hu-res-cab"><h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ''}</div><div class="hu-hists n${n === 1 ? 1 : n === 3 ? 3 : 2}">${tjs}${caps}</div></div></section>`;
}

/** Proceso: columnas con el número en círculo rojo, el paso y el texto. */
export function procesoHuella({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="hu-circ rojo num" aria-hidden="true">${k + 1}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="hu-proceso" id="proceso"><div class="hu-in"><div class="hu-estrecho"><div class="hu-cab"><h2>${esc(titulo)}</h2></div><ol class="hu-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></div></section>`;
}

/** Bloque verde de contacto: foto con su etiqueta en píldora, titular, texto y tres columnas con círculo crema. */
export function contactoHuella({ titulo, texto, foto, etiqueta, img, wa, cta, tel, dir, horario, email, nombre }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const col = (t, d, attrs, extra = '') => `<div class="hu-col"><h3>${esc(t)}</h3>${d ? `<p>${d}</p>` : ''}${extra}<a class="hu-circ crema"${attrs} aria-label="${esc(t)}">${FLECHA}</a></div>`;
  const cols = [
    col(cta, 'Por WhatsApp, a la hora que te acomode.', wa),
    dir || horario ? col('Horario y ubicación', [dir ? esc(dir) : '', horario ? esc(horario).replace(/;\s*/g, '<br>') : ''].filter(Boolean).join('<br>'), ` href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener"`) : '',
    tel ? col('Llámanos', esc(telefono(tel)), ` href="tel:+${esc(String(tel).replace(/\D/g, ''))}"`, email ? `<p><a class="hu-correo" href="mailto:${esc(email)}">${esc(email)}</a></p>` : '') : email ? col('Escríbenos', esc(email), ` href="mailto:${esc(email)}"`) : '',
  ].filter(Boolean);
  return `<section class="hu-contacto" id="contacto"><div class="hu-in"><div class="hu-verde${foto ? '' : ' sin-foto'}">${foto ? `<figure class="hu-ct-foto">${img(foto)}${etiqueta ? `<span class="hu-etq">${esc(etiqueta)}</span>` : ''}</figure>` : ''}<div class="hu-ct-txt"><h2>${esc(titulo)}</h2>${texto ? `<p class="hu-ct-p">${esc(texto)}</p>` : ''}<div class="hu-cols n${cols.length}">${cols.join('')}</div></div></div></div></section>`;
}

/** Pie crema en columnas: servicios, navegación, ubicación con círculo rojo y contacto con redes. */
export function pieHuella({ servicios, navs, nombre, dir, tel, wa, email, redes, horario }) {
  const lista = (t, xs) => (xs.length ? `<div class="hu-pc"><h3>${esc(t)}</h3><ul>${xs.join('')}</ul></div>` : '');
  const sv = lista('Servicios', servicios.slice(0, 6).map((s) => `<li><a href="#servicios">${esc(s)}</a></li>`));
  const nv = lista('Navegación', navs.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`));
  const ub = dir || tel ? `<div class="hu-pc hu-pc-ub"><h3>Ubicación</h3><div class="hu-lugar"><span class="hu-circ rojo">${PIN}</span><div><b>${esc(nombre)}</b>${dir ? `<p>${esc(dir)}</p>` : ''}${horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''}${tel ? `<p><a${wa}>${esc(telefono(tel))}</a></p>` : ''}</div></div></div>` : '';
  const ct = email || redes.length ? `<div class="hu-pc"><h3>Contacto</h3>${email ? `<p><b>Escríbenos</b></p><p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}${redes.length ? `<p><b>Síguenos</b></p><p class="hu-redes">${redes.map(([n, u]) => `<a class="hu-circ rojo" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(n)}">${RED[n] || `<b>${esc(n.charAt(0))}</b>`}</a>`).join('')}</p>` : ''}</div>` : '';
  return `<div class="hu-pie-cols"><div class="hu-in"><div class="hu-estrecho"><div class="hu-pcs">${sv}${nv}${ub}${ct}</div></div></div></div>`;
}

/** Logotipo: el del cliente en una píldora crema, o el nombre en letra ancha dentro de la píldora naranja. */
export function marcaHuella({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="hu-marca con-logo">${logoHTML}</span>`;
  return `<span class="hu-marca"><b>${esc(nombre)}</b>${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra sobre el verde: logotipo, menú en píldoras al centro y la píldora de contacto; en celular, la píldora "Menú". */
export function barraHuella({ marca, navs, contacto }) {
  const links = navs.filter(([id]) => id !== 'contacto').map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra hu-barra"><div class="hu-in"><a class="hu-logo" href="#inicio">${marca}</a><details class="hu-menu"><summary><span>Menú</span></summary><nav class="hu-panel"><a href="#inicio">Inicio</a>${links}<a href="#contacto">${esc(contacto)}</a></nav></details><nav class="hu-nav">${links}</nav><a class="hu-nav-ct" href="#contacto">${esc(contacto)}</a></div></header>`;
}

/** Siempre a la vista, abajo: píldora de cita, píldora de llamada y el círculo de WhatsApp. */
export function flotanteHuella({ wa, cta, tel }) {
  const corto = cta.length > 22 ? 'Escríbenos' : cta;
  return `<div class="hu-flota"><a class="hu-fl"${wa}><span class="hu-fl-l">${esc(cta)}</span><span class="hu-fl-c">${esc(corto)}</span></a>${tel ? `<a class="hu-fl hu-fl-tel" href="tel:+${esc(String(tel).replace(/\D/g, ''))}">Llámanos</a>` : ''}<a class="hu-fl-wa"${wa} aria-label="Escríbenos por WhatsApp">${WA}</a></div>`;
}

export const JS_HUELLA = `<script>(()=>{const m=document.querySelector('.hu-menu');if(!m)return;m.querySelectorAll('.hu-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarHuella(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraHuella(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="hu-pie">${o.pie}<div class="hu-franja"><div class="hu-in"><p>${dentro}</p><span class="hu-pie-marca">${o.marca}</span></div></div></footer>`)
    .replace(/<a class="wa"[\s\S]*?<\/a>/, () => o.flotante);
}

export const CSS_HUELLA = `
body.l-huella{--hu-verde:var(--p);--hu-nar:var(--banda);--hu-rojo:#E23203;--hu-crema:#FFF8E3;--hu-tinta:#161506;--hu-durazno:#F9DDB5;--hu-claro:color-mix(in srgb,var(--hu-verde) 88%,#FFFFFF);--hu-limon:color-mix(in srgb,var(--hu-verde) 30%,#D9F27A);background:var(--hu-crema);color:var(--hu-tinta);font-family:'DM Sans',system-ui,sans-serif;font-size:16px;font-weight:500;line-height:1.5}
body.l-huella h1,body.l-huella h2{font-family:'Archivo',system-ui,sans-serif;font-stretch:125%;font-weight:800;letter-spacing:-.045em;text-transform:none;line-height:1.12}
body.l-huella h3{font-family:'DM Sans',system-ui,sans-serif;font-weight:600;letter-spacing:-.01em;text-transform:none}
body.l-huella img,body.l-huella figure{border-radius:0}
.hu-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,2.8vw,40px)}
.hu-estrecho{max-width:1152px;margin:0 auto}
.hu-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.hu-centro{text-align:center;margin:clamp(40px,5vw,64px) 0 0}
/* círculos y píldoras */
.hu-circ{display:inline-grid;place-items:center;flex:0 0 auto;width:48px;height:48px;border-radius:50%;transition:transform .25s}
.hu-circ.crema{background:var(--hu-crema);color:var(--hu-nar)}
.hu-circ.rojo{background:var(--hu-rojo);color:#FFFFFF}
.hu-pil{display:inline-flex;align-items:center;text-decoration:none!important;max-width:100%}
.hu-pil-t{display:inline-flex;align-items:center;min-height:48px;padding:10px 32px;border-radius:999px;background:var(--hu-nar);color:#FFFFFF;font:400 16px/1.2 'DM Sans',sans-serif;letter-spacing:-.02em;transition:background-color .2s}
.hu-pil-c{display:grid;place-items:center;flex:0 0 auto;width:48px;height:48px;border-radius:50%;background:var(--hu-rojo);color:#FFFFFF;margin-left:2px;transition:transform .25s}
.hu-pil:hover .hu-pil-c{transform:rotate(-12deg)}
.hu-pil.crema .hu-pil-t{background:var(--hu-crema);color:var(--hu-nar)}
.hu-pil:hover .hu-pil-t{background:color-mix(in srgb,var(--hu-nar) 88%,#000000)}
.hu-pil.crema:hover .hu-pil-t{background:#FFFFFF}
/* barra */
body.l-huella .hu-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;backdrop-filter:none;border:0;box-shadow:none}
.hu-barra .hu-in{display:flex;align-items:center;gap:16px;height:76px;padding-top:2px}
.hu-logo{display:block;min-width:0;flex:0 1 auto;text-decoration:none;margin-right:auto}
.hu-marca{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;background:var(--hu-nar);color:var(--hu-crema);border-radius:999px;padding:6px 16px 8px}
.hu-marca b{font:800 clamp(20px,2vw,28px)/1.1 'Archivo',sans-serif;font-stretch:125%;letter-spacing:-.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.hu-marca small{font:500 11px/1 'DM Sans',sans-serif;white-space:nowrap;letter-spacing:-.01em}
.hu-marca.con-logo{background:var(--hu-crema);padding:6px 14px}
.hu-marca .logo{height:34px;width:auto;max-width:180px}
.hu-nav{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin-right:auto}
.hu-nav a,.hu-nav-ct,.hu-menu summary span{display:inline-flex;align-items:center;min-height:40px;padding:8px 20px;border-radius:999px;background:var(--hu-crema);color:var(--hu-nar)!important;font:600 16px/1.2 'DM Sans',sans-serif;letter-spacing:-.02em;text-decoration:none!important;white-space:nowrap;transition:background-color .2s}
.hu-nav a:hover,.hu-nav-ct:hover{background:#FFFFFF}
body.l-huella .hu-menu{display:none;position:relative;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.hu-menu summary{list-style:none;cursor:pointer}
.hu-menu summary::-webkit-details-marker{display:none}
body.l-huella .hu-menu summary::after{display:none}
body.l-huella .hu-panel{position:absolute;right:0;top:calc(100% + 10px);width:min(300px,calc(100vw - 32px));background:var(--hu-crema);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.18);padding:10px 22px 18px;display:flex;flex-direction:column;z-index:3}
.hu-panel a{font:600 19px/1.2 'DM Sans',sans-serif;color:var(--hu-nar);text-decoration:none;padding:13px 0;border-bottom:2px solid var(--hu-durazno)}
.hu-panel a:last-child{border-bottom:0}
/* portada */
.hu-hero{position:relative;background:var(--hu-verde);color:var(--hu-crema);overflow:hidden;padding-top:clamp(150px,17vw,250px)}
.hu-hero::before{content:"";position:absolute;inset:0 0 0 auto;width:min(46%,680px);background:var(--hu-claro);clip-path:polygon(28% 0,100% 0,100% 62%,40% 100%,22% 100%,30% 55%);opacity:.55;pointer-events:none}
.hu-hero.sin-cats{padding-bottom:clamp(80px,9vw,130px)}
.hu-hero-in{position:relative;max-width:1232px}
body.l-huella .hu-hero h1{font-size:clamp(38px,4.45vw,64px);line-height:1.1;color:var(--hu-crema);margin:0 0 clamp(40px,6vw,86px);max-width:19em}
.hu-hero-pie{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px 64px;align-items:center;padding-bottom:clamp(60px,6.5vw,96px)}
.hu-pils{display:flex;flex-wrap:wrap;gap:12px 8px}
.hu-hero-txt{font:500 18px/1.5 'DM Sans',sans-serif;letter-spacing:-.035em;margin:0;max-width:34em}
.hu-cats-fondo{position:relative;background:linear-gradient(to bottom,transparent 50%,var(--hu-crema) 50%)}
.hu-cats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.hu-cats.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.hu-cat{position:relative;display:block;overflow:hidden;border-radius:16px;border:4px solid var(--hu-claro);aspect-ratio:.86;text-decoration:none;color:var(--hu-crema);background:var(--hu-claro)}
.hu-cats.n2 .hu-cat{aspect-ratio:1.3}
.hu-cat img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s}
.hu-cat::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,transparent 45%,color-mix(in srgb,var(--hu-verde) 88%,transparent) 100%)}
.hu-cats .hu-cat.sin-foto{aspect-ratio:auto;min-height:clamp(180px,16vw,240px);background:color-mix(in srgb,var(--hu-verde) 78%,#000000)}
.hu-cat.sin-foto::after{background:none}
.hu-cat-n{position:absolute;left:28px;top:22px;font:800 clamp(40px,4vw,60px)/1 'Archivo',sans-serif;font-stretch:125%;letter-spacing:-.05em;color:var(--hu-limon)}
.hu-cat:hover img{transform:scale(1.04)}
.hu-cat:hover .hu-circ{transform:translateX(4px)}
.hu-cat-t{position:absolute;left:28px;right:96px;bottom:26px;z-index:1;font:600 clamp(24px,2.3vw,33px)/1.15 'DM Sans',sans-serif;letter-spacing:-.03em}
.hu-cat .hu-circ{position:absolute;right:28px;bottom:28px;z-index:1}
/* sobre */
.hu-sobre{padding:clamp(70px,7.5vw,108px) 0 0}
.hu-frase{font:700 clamp(23px,2.25vw,32px)/1.4 'DM Sans',sans-serif;letter-spacing:-.025em;color:var(--hu-nar);max-width:24em;margin:0 0 clamp(70px,8vw,118px)}
.hu-par{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);gap:16px}
.hu-par.solo-cita,.hu-par.solo-foto{grid-template-columns:minmax(0,1fr)}
.hu-cita{background:var(--hu-verde);color:var(--hu-crema);border-radius:16px;padding:clamp(48px,8vw,124px) clamp(24px,8vw,136px) clamp(48px,6vw,96px);text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}
.hu-comillas{width:30px;height:auto;fill:var(--hu-limon);margin:0 0 clamp(34px,5vw,74px)}
body.l-huella .hu-cita blockquote{margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0;max-width:30em}
.hu-cita-p{font:500 18px/1.65 'DM Sans',sans-serif;letter-spacing:-.03em;margin:0 0 12px}
.hu-quien{display:flex;flex-direction:column;align-items:center;gap:14px;margin:clamp(30px,4vw,48px) 0 0}
.hu-avatar{display:block;width:80px;height:80px;border-radius:50%;overflow:hidden}
body.l-huella .hu-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}
.hu-quien-t{display:flex;flex-wrap:wrap;justify-content:center;font:500 17px/1.3 'DM Sans',sans-serif;letter-spacing:-.03em}
.hu-quien-t span+span{border-left:1px solid color-mix(in srgb,var(--hu-crema) 45%,transparent);margin-left:16px;padding-left:16px}
body.l-huella .hu-par-foto{margin:0;border-radius:16px;overflow:hidden;min-height:clamp(360px,40vw,580px);position:relative}
.hu-par-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hu-par.solo-foto .hu-par-foto{min-height:0;aspect-ratio:2.4}
/* trabajo: bloque naranja */
.hu-trabajo{padding:16px 0 0}
.hu-naranja{position:relative;background:var(--hu-nar);color:#FFFFFF;border-radius:16px;padding:clamp(48px,9vw,130px) clamp(16px,4.4vw,64px) 0;overflow:hidden}
.hu-naranja-txt{max-width:740px;margin:0 0 clamp(30px,3vw,44px)}
body.l-huella .hu-naranja h2{font-size:clamp(30px,3.35vw,48px);color:var(--hu-crema);margin:0 0 18px}
.hu-naranja-txt p{font:500 18px/1.5 'DM Sans',sans-serif;letter-spacing:-.035em;margin:0}
.hu-mosaico{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-items:start;padding-bottom:clamp(36px,4vw,60px)}
.hu-mosaico.c1{grid-template-columns:minmax(0,1fr)}.hu-mosaico.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.hu-mosaico.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.hu-mosaico.c4{grid-template-columns:repeat(4,minmax(0,1fr))}.hu-mosaico.c5{grid-template-columns:repeat(5,minmax(0,1fr))}.hu-mosaico.c5 img{aspect-ratio:.7}.hu-mosaico.c5 figure:nth-child(odd) img{aspect-ratio:.77}
body.l-huella .hu-mosaico figure{margin:0;border-radius:6px;overflow:hidden}
.hu-mosaico figure:nth-child(odd){margin-top:18px}
.hu-mosaico a{position:relative;display:block}
.hu-mosaico img{display:block;width:100%;aspect-ratio:.63;object-fit:cover;transition:transform .6s}
.hu-mosaico figure:nth-child(odd) img{aspect-ratio:.69}
.hu-mosaico.c1 img,.hu-mosaico.c1 figure:nth-child(odd) img{aspect-ratio:2}
.hu-mosaico.c2 img,.hu-mosaico.c2 figure:nth-child(odd) img{aspect-ratio:1.25}
.hu-mosaico a:hover img{transform:scale(1.04)}
.hu-etq{position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);background:var(--hu-crema);color:var(--hu-nar);border-radius:999px;padding:7px 14px;font:600 14px/1.2 'DM Sans',sans-serif;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hu-funde{position:absolute;left:0;right:0;bottom:0;height:min(48%,260px);display:flex;align-items:flex-end;justify-content:center;padding-bottom:clamp(30px,3vw,46px);background:linear-gradient(to bottom,transparent,color-mix(in srgb,var(--hu-nar) 82%,transparent) 55%,var(--hu-nar));pointer-events:none}
.hu-funde a{pointer-events:auto}
.hu-mosaico:has(+ .hu-funde){padding-bottom:clamp(16px,2vw,30px)}
/* historias */
.hu-res{padding:clamp(90px,9vw,130px) 0 0}
.hu-res-cab{text-align:center;max-width:780px;margin:0 auto clamp(36px,4vw,56px)}
body.l-huella .hu-res h2,body.l-huella .hu-cab h2,body.l-huella #faq h2{font-size:clamp(30px,3.35vw,48px);color:var(--hu-nar);margin:0 0 18px}
.hu-res-cab p{font:500 18px/1.5 'DM Sans',sans-serif;letter-spacing:-.035em;margin:0}
.hu-hists{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;max-width:1152px;margin:0 auto}
.hu-hists.n1{grid-template-columns:minmax(0,1fr);max-width:568px}
.hu-hists.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.hu-hists.n3 .hu-hist-p{font-size:clamp(19px,1.7vw,24px)}
body.l-huella .hu-hist{position:relative;margin:0;padding:0;border:0;box-shadow:none;border-radius:16px;overflow:hidden;min-height:clamp(420px,44vw,640px);background:var(--hu-verde);color:var(--hu-crema);display:flex;flex-direction:column;justify-content:flex-end}
.hu-hist>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hu-hist:not(.sin-foto)::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,transparent 35%,color-mix(in srgb,var(--hu-verde) 90%,transparent) 88%)}
.hu-hist.sin-foto{background:linear-gradient(160deg,var(--hu-claro),var(--hu-verde) 60%);min-height:clamp(340px,32vw,460px);justify-content:space-between}
.hu-hist.sin-foto .hu-comillas{margin:clamp(28px,3vw,40px) 0 0 clamp(24px,2.3vw,32px)}
.hu-hist-t{position:relative;z-index:1;display:block;padding:0 clamp(24px,2.3vw,32px) clamp(28px,2.8vw,40px)}
.hu-hist-p{display:block;font:600 clamp(21px,2.1vw,30px)/1.45 'DM Sans',sans-serif;letter-spacing:-.025em}
.hu-hist.largo .hu-hist-p{font-size:clamp(18px,1.6vw,22px)}
body.l-huella .hu-hist cite{display:block;margin-top:14px;font:600 15px/1.3 'DM Sans',sans-serif;font-style:normal;color:var(--hu-crema);opacity:.9}
body.l-huella .hu-cap{background:#FFFFFF;display:grid;place-items:center;padding:20px}
.hu-cap img{max-width:100%;max-height:560px;height:auto;border-radius:8px}
.hu-hists.n2>:last-child:nth-child(odd):not(:first-child){grid-column:1/-1}
/* servicios y preguntas como base de conocimiento */
.hu-sv,.hu-proceso{padding:clamp(90px,9vw,130px) 0 0}
.hu-cab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px 48px;align-items:end;margin:0 0 clamp(36px,4.5vw,64px)}
body.l-huella .hu-cab h2{margin:0;max-width:12em}
.hu-cab p{font:500 18px/1.5 'DM Sans',sans-serif;letter-spacing:-.035em;margin:0}
.hu-filas{list-style:none;margin:0;padding:0;border-top:3px solid var(--hu-durazno)}
.hu-filas li{border-bottom:3px solid var(--hu-durazno)}
.hu-fila{display:flex;align-items:center;gap:clamp(16px,2.4vw,32px);padding:32px 0;text-decoration:none!important;color:var(--hu-tinta)}
.hu-num{display:grid;place-items:center;flex:0 0 auto;width:80px;height:80px;border-radius:50%;background:var(--hu-durazno);color:var(--hu-nar);font:800 24px/1 'Archivo',sans-serif;font-stretch:125%;letter-spacing:-.04em}
.hu-fila-t{flex:1 1 auto;min-width:0}
body.l-huella .hu-fila h3{font-size:clamp(20px,1.8vw,24px);line-height:1.25;margin:0;color:var(--hu-tinta)}
.hu-fila-d{display:block;font:500 16px/1.45 'DM Sans',sans-serif;letter-spacing:-.02em;color:color-mix(in srgb,var(--hu-tinta) 72%,var(--hu-crema));margin-top:6px}
.hu-precio{flex:0 0 auto;font:600 16px/1.2 'DM Sans',sans-serif;color:var(--hu-nar);white-space:nowrap}
.hu-fila:hover .hu-circ{transform:translateX(4px)}
.hu-fila:hover h3{color:var(--hu-nar)}
.hu-pil.oscura .hu-pil-t{background:var(--hu-nar)}
/* proceso */
.hu-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px}
.hu-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.hu-circ.num{font:800 20px/1 'Archivo',sans-serif;font-stretch:125%;margin:0 0 22px}
body.l-huella .hu-pasos h3{font-size:19px;line-height:1.3;margin:0 0 8px}
.hu-pasos p{font:500 16px/1.5 'DM Sans',sans-serif;letter-spacing:-.02em;color:color-mix(in srgb,var(--hu-tinta) 72%,var(--hu-crema));margin:0}
/* preguntas */
body.l-huella #faq{padding:clamp(90px,9vw,130px) 0 0}
body.l-huella #faq .wrap{max-width:1232px;padding:0 clamp(16px,2.8vw,40px)}
body.l-huella #faq .faq-l{border-bottom:3px solid var(--hu-durazno)}
body.l-huella #faq h2{margin:0 0 clamp(36px,4.5vw,64px);max-width:12em}
body.l-huella #faq details{border:0;border-top:3px solid var(--hu-durazno);padding:0;background:none;box-shadow:none;border-radius:0;margin:0}
body.l-huella #faq summary{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:28px 0;font:600 clamp(19px,1.7vw,23px)/1.3 'DM Sans',sans-serif;letter-spacing:-.02em;color:var(--hu-tinta);cursor:pointer;list-style:none}
body.l-huella #faq summary::-webkit-details-marker{display:none}
body.l-huella #faq summary::after{content:"+";display:grid;place-items:center;flex:0 0 auto;width:48px;height:48px;border-radius:50%;background:var(--hu-rojo);color:#FFFFFF;font:500 26px/1 'DM Sans',sans-serif;transition:transform .25s}
body.l-huella #faq details[open] summary::after{transform:rotate(45deg)}
body.l-huella #faq details p{font:500 17px/1.6 'DM Sans',sans-serif;letter-spacing:-.02em;color:color-mix(in srgb,var(--hu-tinta) 78%,var(--hu-crema));margin:-8px 0 0;padding:0 68px 28px 0;max-width:52em}
/* contacto: bloque verde */
.hu-contacto{padding:clamp(100px,11vw,176px) 0 0}
.hu-verde{position:relative;display:grid;grid-template-columns:minmax(0,432px) minmax(0,1fr);gap:clamp(30px,5.5vw,80px);background:var(--hu-verde);color:var(--hu-crema);border-radius:16px;padding:16px;overflow:hidden}
.hu-verde::before{content:"";position:absolute;inset:0 0 0 auto;width:52%;background:var(--hu-claro);clip-path:polygon(0 0,35% 0,100% 0,100% 0,38% 100%,4% 100%);opacity:.5;pointer-events:none}
.hu-verde.sin-foto{grid-template-columns:minmax(0,1fr);padding:clamp(40px,5vw,64px) clamp(24px,5vw,64px)}
body.l-huella .hu-ct-foto{position:relative;margin:0;border-radius:12px;overflow:hidden;min-height:clamp(380px,37.5vw,540px)}
.hu-ct-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hu-ct-foto .hu-etq{left:16px;bottom:16px;font-size:16px;padding:10px 16px}
.hu-ct-txt{position:relative;display:flex;flex-direction:column;padding:clamp(20px,3.4vw,50px) clamp(0px,4vw,60px) clamp(20px,3.4vw,50px) 0}
body.l-huella .hu-ct-txt h2{font-size:clamp(30px,2.8vw,40px);color:var(--hu-crema);margin:0 0 18px}
.hu-ct-p{font:500 18px/1.5 'DM Sans',sans-serif;letter-spacing:-.035em;margin:0 0 40px;max-width:46em}
.hu-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:auto}
.hu-cols.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.hu-cols.n1{grid-template-columns:minmax(0,1fr)}
body.l-huella .hu-col h3{font-size:18px;line-height:1.3;color:var(--hu-crema);margin:0 0 12px}
.hu-col p{font:500 16px/1.5 'DM Sans',sans-serif;letter-spacing:-.02em;color:color-mix(in srgb,var(--hu-crema) 72%,var(--hu-verde));margin:0 0 10px;overflow-wrap:anywhere}
.hu-col a:not(.hu-circ){color:inherit}
.hu-col .hu-circ{margin-top:16px}
.hu-col .hu-circ:hover{transform:translateX(4px)}
/* pie */
body.l-huella .hu-pie{margin:0;padding:0;border:0;background:var(--hu-crema);color:var(--hu-tinta);text-align:left}
.hu-pie-cols{padding:clamp(80px,9vw,130px) 0 clamp(60px,6vw,90px)}
.hu-pcs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:40px 32px}
body.l-huella .hu-pc h3{font:700 clamp(21px,1.75vw,25px)/1.2 'DM Sans',sans-serif;letter-spacing:-.02em;color:var(--hu-nar);margin:0 0 22px}
.hu-pc ul{list-style:none;margin:0;padding:0}
.hu-pc li{margin:0 0 6px}
.hu-pc p{font:500 16px/1.5 'DM Sans',sans-serif;letter-spacing:-.02em;margin:0 0 8px;overflow-wrap:anywhere}
.hu-pc b{font-weight:700}
body.l-huella .hu-pie .hu-pc a:not(.hu-circ){display:inline;background:none;border:0;border-radius:0;padding:0;margin:0;min-height:0;color:var(--hu-tinta);text-decoration:none;font:500 16px/1.75 'DM Sans',sans-serif;letter-spacing:-.02em}
body.l-huella .hu-pie .hu-pc a:not(.hu-circ):hover{color:var(--hu-nar)}
.hu-lugar{display:flex;gap:16px;align-items:flex-start}
.hu-lugar b{display:block;margin:4px 0 8px}
.hu-redes{display:flex;gap:2px}
body.l-huella .hu-pie .hu-redes .hu-circ{display:inline-grid;padding:0;margin:0;border:0;min-height:0;color:#FFFFFF}
.hu-redes .hu-circ:hover{transform:translateY(-3px)}
.hu-franja{background:var(--hu-nar);color:var(--hu-crema)}
.hu-franja .hu-in{display:flex;align-items:center;justify-content:space-between;gap:24px;padding-top:26px;padding-bottom:26px}
.hu-franja p{margin:0;font:500 15px/1.5 'DM Sans',sans-serif}
body.l-huella .hu-franja a:not(.pie-logo){background:none;border:0;padding:0;color:inherit;text-decoration:underline}
.hu-pie-marca .hu-marca{background:none;padding:0}
.hu-pie-marca .hu-marca.con-logo{background:var(--hu-crema);padding:6px 14px}
/* botones flotantes */
.hu-flota{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:2px}
.hu-fl{display:inline-flex;align-items:center;min-height:40px;padding:8px 20px;border-radius:999px;background:var(--hu-crema);color:var(--hu-nar)!important;font:600 16px/1.2 'DM Sans',sans-serif;letter-spacing:-.02em;text-decoration:none!important;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.14)}
.hu-fl:hover{background:#FFFFFF}
.hu-fl-c{display:none}
.hu-fl-wa{display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:var(--hu-verde);box-shadow:0 4px 14px rgba(0,0,0,.2);margin-left:2px;transition:transform .25s}
.hu-fl-wa:hover{transform:scale(1.06)}
.hu-fl-wa svg{width:26px;height:26px;fill:var(--hu-crema)}
@media (prefers-reduced-motion:reduce){.hu-circ,.hu-pil-t,.hu-pil-c,.hu-cat img,.hu-mosaico img,.hu-fl-wa,body.l-huella #faq summary::after{transition:none}}
@media (max-width:1100px){
  body.l-huella .hu-nav{display:none}
  body.l-huella .hu-menu{display:block;order:3}
  .hu-pcs{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hu-mosaico,.hu-mosaico.c5,.hu-mosaico.c4{grid-template-columns:repeat(3,minmax(0,1fr))}
  .hu-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:860px){
  .hu-hero-pie,.hu-cab{grid-template-columns:minmax(0,1fr)}
  .hu-par{grid-template-columns:minmax(0,1fr)}
  .hu-verde{grid-template-columns:minmax(0,1fr)}
  .hu-ct-txt{padding:10px 6px 20px}
  .hu-cols,.hu-cols.n2{grid-template-columns:minmax(0,1fr)}
  .hu-col{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;align-items:start}
  .hu-col h3,.hu-col p{grid-column:1}
  .hu-col .hu-circ{grid-column:2;grid-row:1/span 3;margin:0}
  .hu-hists,.hu-hists.n3{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:760px){
  .hu-nav-ct{display:none}
  .hu-barra .hu-in{height:72px}
  .hu-marca small{display:none}
  .hu-marca b{font-size:17px}
  .hu-ct-foto .hu-etq{white-space:normal;border-radius:18px}
  .hu-hero{padding-top:118px}
  .hu-hero::before{width:70%;opacity:.35}
  .hu-hero-pie{padding-bottom:44px}
  .hu-pils{flex-direction:column;align-items:flex-start}
  .hu-cats,.hu-cats.n2{grid-template-columns:minmax(0,1fr);gap:12px}
  .hu-cats-fondo{background:linear-gradient(to bottom,transparent 60%,var(--hu-crema) 60%)}
  .hu-cat,.hu-cats.n2 .hu-cat{aspect-ratio:2.75}
  .hu-cats .hu-cat.sin-foto{min-height:0;aspect-ratio:3.2}
  .hu-cat-t{left:12px;bottom:14px;right:76px;font-size:24px}
  .hu-cat .hu-circ{right:12px;bottom:12px}
  .hu-cat-n{left:12px;top:12px;font-size:30px}
  .hu-frase{margin-bottom:56px}
  .hu-cita{padding:44px 16px 40px}
  body.l-huella .hu-par-foto{min-height:0;aspect-ratio:1}
  .hu-par.solo-foto .hu-par-foto{aspect-ratio:1.3}
  .hu-naranja{padding-left:16px;padding-right:16px}
  .hu-mosaico,.hu-mosaico.c4,.hu-mosaico.c5{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .hu-mosaico figure:nth-child(odd){margin-top:0}
  .hu-mosaico figure:nth-child(3n+2){margin-top:14px}
  .hu-mosaico .hu-etq{left:6px;bottom:6px;max-width:calc(100% - 12px);font-size:12px;padding:5px 9px}
  .hu-mosaico.c1{grid-template-columns:minmax(0,1fr)}
  .hu-fila{flex-wrap:wrap;gap:12px 16px;padding:24px 0}
  .hu-num{width:56px;height:56px;font-size:18px}
  .hu-fila-t{flex:1 1 calc(100% - 140px)}
  .hu-precio{order:4;flex:1 1 auto;padding-left:72px}
  .hu-pasos,.hu-pasos.n4{grid-template-columns:minmax(0,1fr)}
  body.l-huella #faq details p{padding-right:0}
  .hu-pcs{grid-template-columns:minmax(0,1fr)}
  .hu-franja .hu-in{flex-direction:column;text-align:center}
  .hu-flota{left:auto;right:12px;transform:none;bottom:14px}
  .hu-fl-tel,.hu-fl-l{display:none}
  .hu-fl-c{display:inline}
}
`;
