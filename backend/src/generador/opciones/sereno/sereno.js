// Opción BH "Sereno" (8-dic-2026). Única referencia: sydneyfamilydental.ca (clínica dental familiar, Nueva Escocia).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo casi blanco (#FAFAFA), texto gris oscuro, un azul pizarra (#608DAA) en botones y frases con remates, un
//    durazno (#D4B0A0) en el titular y en círculos decorativos, y un azul pizarra claro (#9AB0BA) en el pie.
// 2. Sin barra: el logotipo (nombre en letra manuscrita y "DENTAL 🦷 CENTRE" en mayúsculas) arriba a la izquierda y
//    "OUR MENU ☰" fijo arriba a la derecha en todas las medidas.
// 3. Portada partida: a la izquierda el titular Futura en mayúsculas durazno, tres renglones Playfair en azul pizarra,
//    un párrafo y el botón en píldora con teléfono; a la derecha la foto a media pantalla y un círculo gris detrás.
// 4. Cinta durazno claro con un aviso en mayúsculas espaciadas y una flecha.
// 5. Foto del dentista con un sello redondo de texto que gira; a la derecha la cita en letra manuscrita y la firma.
// 6. Tres columnas con títulos Playfair azul pizarra y texto centrado, con círculos a medio asomar.
// 7. Banda con foto de la sala de espera: "Book Your" manuscrita sobre "A P P O I N T M E N T" muy espaciado, botón y
//    teléfono.  8. "O U R  S E R V I C E S" espaciado y tres columnas con íconos de diente de línea.
// 9. "We know the dentist isn't something you typically / 'Look forward to…'" con la frase manuscrita durazno y una
//    foto de planta con círculos durazno y azul.  10. "YOU'LL ALSO EXPERIENCE" con tres fotos.
// 11. Cierre: foto deslavada con "Come in for a visit!" manuscrita enorme y botón blanco; pie azul pizarra claro en tres
//    columnas (horario y ubicación, preguntas, navegación con el logotipo en blanco) y una franja más oscura.
// Letra: Futura → Jost; Playfair Display (la del modelo); Moontime → Sacramento (manuscrita de trazo fino).
//
// Técnica: CSS nativo; el sello gira con una animación CSS que se apaga con prefers-reduced-motion; un script corto
// cierra el menú.
import { esc, parrafosHTML, fraseDe } from '../../kit/utiles.js';

export const PAR_BH = { titulos: 'Playfair Display', cuerpo: 'Jost', ui: 'Jost', estilo: 'elegante' };
export const URL_FUENTES_BH = 'https://fonts.googleapis.com/css2?family=Jost:wght@400;500&family=Playfair+Display:wght@500;600&family=Sacramento&display=swap';

/** Teléfono legible: los últimos 10 dígitos como (999) 444 5566 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Palabra espaciada letra por letra, como "A P P O I N T M E N T" (con espacios finos para lectores de pantalla). */
export const espaciada = (t) => esc(String(t || '').toUpperCase());

const TEL = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M15.6 11.3l-3.5-1.5a.8.8 0 0 0-.9.2l-1.5 1.9A11.6 11.6 0 0 1 4.1 6.3L6 4.8a.8.8 0 0 0 .2-.9L4.7.4A.8.8 0 0 0 3.8 0L.6.8A.8.8 0 0 0 0 1.5 14.5 14.5 0 0 0 14.5 16a.8.8 0 0 0 .8-.6l.7-3.2a.8.8 0 0 0-.4-.9z"/></svg>';
const DIENTE = '<svg viewBox="0 0 24 28" width="18" height="21" aria-hidden="true"><path d="M6.5 2C3.6 2 2 4.4 2 7.3c0 3 1.4 5 2 7.4.7 2.8 1 9.3 3.3 9.3 2 0 1.8-6.3 4.7-6.3s2.7 6.3 4.7 6.3c2.3 0 2.6-6.5 3.3-9.3.6-2.4 2-4.4 2-7.4C22 4.4 20.4 2 17.5 2c-2.3 0-3.4 1.4-5.5 1.4S8.8 2 6.5 2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
// Íconos de diente de línea, como los del modelo (diente con palomita, dientes en familia, diente con destellos).
const ICONOS = [
  '<svg viewBox="0 0 64 56" width="86" height="76" aria-hidden="true"><path d="M20 6c-7 0-11 5.6-11 12.5 0 7 3.4 11.7 4.8 17.4 1.6 6.6 2.4 16.1 7.8 16.1 4.7 0 4.2-13 11.2-13s6.5 13 11.2 13c5.4 0 6.2-9.5 7.8-16.1 1.4-5.7 4.8-10.4 4.8-17.4C56.6 11.6 52.6 6 45.6 6c-5.4 0-8 3.2-12.8 3.2S25.4 6 20 6z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 30l7 7 13-14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  '<svg viewBox="0 0 80 56" width="100" height="70" aria-hidden="true"><path d="M27 10c-6 0-9.5 4.8-9.5 10.6 0 6 2.9 10 4.1 14.9 1.4 5.6 2 13.8 6.7 13.8 4 0 3.6-11.1 9.6-11.1M53 10c6 0 9.5 4.8 9.5 10.6 0 6-2.9 10-4.1 14.9-1.4 5.6-2 13.8-6.7 13.8-4 0-3.6-11.1-9.6-11.1M27 10c4.6 0 6.8 2.7 11 2.7h4c4.2 0 6.4-2.7 11-2.7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 30c-3 1-4 4-3 8l3 10M72 30c3 1 4 4 3 8l-3 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 64 56" width="86" height="76" aria-hidden="true"><path d="M20 12c-6 0-9.5 4.8-9.5 10.8 0 6 3 10.1 4.2 15 1.4 5.7 2 13.2 6.7 13.2 4 0 3.6-11.2 9.6-11.2s5.6 11.2 9.6 11.2c4.7 0 5.3-7.5 6.7-13.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M44 2v10M39 7h10M54 18v7M50.5 21.5h7M28 18h-4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
];

/** Sello redondo con el texto alrededor y un diente al centro (gira despacio). */
function sello(texto) {
  const t = esc(String(texto || '').toUpperCase());
  return `<span class="se-sello" aria-hidden="true"><svg viewBox="0 0 120 120" width="120" height="120"><defs><path id="se-circ" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0"/></defs><circle cx="60" cy="60" r="58" fill="#FFFFFF"/><text><textPath href="#se-circ" textLength="286">${t}</textPath></text><g transform="translate(46 44) scale(1.15)">${DIENTE.replace('<svg viewBox="0 0 24 28" width="18" height="21" aria-hidden="true">', '').replace('</svg>', '')}</g></svg></span>`;
}

const botonTel = (t, attrs, cls = '') => `<a class="se-boton${cls ? ` ${cls}` : ''}"${attrs}>${TEL}<span>${esc(t)}</span></a>`;

/** Portada partida: titular en mayúsculas, la frase con remates, el párrafo y el botón; la foto a media pantalla. */
export function portadaSereno({ titular, subtitulo, texto, foto, img, enPortada, wa, cta }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="se-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="se-hero-txt"><h1>${esc(titular)}</h1>${subtitulo ? `<p class="se-frase">${esc(subtitulo)}</p>` : ''}${texto ? `<p class="se-p">${esc(texto)}</p>` : ''}${botonTel(cta, wa)}</div>${foto?.url ? `<figure class="se-hero-foto">${img(foto, { eager: true })}</figure>` : ''}</section>`;
}

/** Cinta durazno claro con un aviso en mayúsculas espaciadas y una flecha. */
export function cintaSereno({ texto, wa }) {
  if (!texto) return '';
  return `<a class="se-cinta"${wa}><span>${esc(texto)}</span><svg viewBox="0 0 10 16" width="8" height="13" aria-hidden="true"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></svg></a>`;
}

/** Quién te atiende: foto con el sello que gira; la primera frase en letra manuscrita, el resto del texto y la firma. */
export function sobreSereno({ titulo, texto, foto, img, firma, selloTexto }) {
  if (!texto) return '';
  const primera = fraseDe(texto);
  const corta = primera && primera.length <= 150 && !/…$/.test(primera);
  const resto = corta ? String(texto).replace(/\s+/g, ' ').trim().slice(primera.length).trim() : texto;
  return `<section class="se-sobre${foto ? '' : ' sin-foto'}" id="sobre"><div class="se-in">${foto ? `<div class="se-sobre-foto"><figure>${img(foto)}</figure>${sello(selloTexto)}</div>` : ''}<div class="se-sobre-txt"><h2>${esc(titulo)}</h2>${corta ? `<p class="se-cita">&ldquo;${esc(primera)}&rdquo;</p>` : ''}${firma ? `<p class="se-firma">&ndash; ${esc(firma)}</p>` : ''}${resto ? parrafosHTML(resto, 'se-p') : ''}</div></div></section>`;
}

/** Proceso: tres columnas (o más) con título Playfair azul pizarra y texto centrado, con un círculo asomando arriba. */
export function procesoSereno({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="se-proceso" id="proceso"><div class="se-in"><h2 class="se-esp">${espaciada(titulo)}</h2><ol class="se-cols${pasos.length === 4 ? ' n4' : ''}">${lis}</ol></div></section>`;
}

/** Banda de cita: foto de la sala con "Agenda tu" manuscrita sobre "CITA" muy espaciada, el botón y el teléfono. */
export function bandaSereno({ foto, img, wa, cta, tel, manuscrita, palabra }) {
  return `<section class="se-banda${foto ? '' : ' sin-foto'}">${foto ? `<figure class="se-banda-foto">${img(foto)}</figure>` : ''}<div class="se-banda-txt"><p class="se-banda-t"><span class="se-man">${esc(manuscrita)}</span><span class="se-esp-g">${espaciada(palabra)}</span></p>${botonTel(cta, wa)}${tel ? `<p class="se-banda-tel">O llámanos con cualquier duda al <a${wa}>${esc(telefono(tel))}</a></p>` : ''}</div></section>`;
}

/** Servicios: título espaciado y columnas centradas con ícono de diente de línea, título y texto. */
export function serviciosSereno({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><a${waFoto({ nombre: g.nombre })}>${ICONOS[k % ICONOS.length]}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="se-precio">${esc(precio)}</p>` : ''}</a></li>`;
  }).join('');
  return `<section class="se-sv" id="servicios"><div class="se-in"><h2 class="se-esp">${espaciada(titulo)}</h2>${texto ? `<p class="se-p se-centro">${esc(texto)}</p>` : ''}<ul class="se-cols se-sv-lista${grupos.length === 4 ? ' n4' : grupos.length < 3 ? ` n${grupos.length}` : ''}">${lis}</ul></div></section>`;
}

/** Pacientes: titular con remates y la frase manuscrita durazno; las opiniones; a la derecha la foto con dos círculos. */
export function resenasSereno({ titulo, manuscrita, testimonios, capturas, foto, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="se-op"><p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Paciente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="se-op se-cap">${img(x)}</figure>`).join('');
  return `<section class="se-res${foto ? '' : ' sin-foto'}" id="resenas"><div class="se-res-txt"><h2>${esc(titulo)}</h2><p class="se-man-d">&ldquo;${esc(manuscrita)}&rdquo;</p><div class="se-ops">${tjs}${caps}</div></div>${foto ? `<div class="se-res-foto"><figure>${img(foto)}</figure></div>` : ''}</section>`;
}

/** Nuestro espacio: título espaciado y fotos en tres columnas, con círculos que asoman entre ellas. */
export function trabajoSereno({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('');
  return `<section class="se-trabajo" id="trabajo"><div class="se-in"><h2 class="se-esp">${espaciada(titulo)}</h2><div class="se-fotos${fotos.length === 1 ? ' n1' : fotos.length === 4 ? ' c4' : ''}">${figs}</div></div></section>`;
}

/** Equipo: retratos redondos centrados. */
export function equipoSereno({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="se-equipo" id="equipo"><div class="se-in"><h2 class="se-esp">${espaciada(titulo)}</h2><div class="se-eqs">${fotos.map((x) => `<figure>${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Cierre: foto deslavada con la frase manuscrita enorme y el botón blanco; debajo el bloque azul pizarra claro con
 *  horario y ubicación, preguntas y navegación con el logotipo en blanco (las ligas se ponen al final, cuando ya se
 *  conocen todas las secciones de la página). */
export function contactoSereno({ manuscrita, foto, img, wa, cta, tel, dir, horario, email, nombre, aviso, redes, marca }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const c1 = [aviso ? `<p class="se-aviso">${esc(aviso)}</p>` : '', horario ? `<p class="se-pt">Horario</p><p class="se-pv">${esc(horario)}</p>` : '', dir ? `<p class="se-pt">Ubicación</p><p class="se-pv"><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : ''].join('');
  const c2 = [tel ? `<p class="se-pt">WhatsApp</p><p class="se-pv"><a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p class="se-pt">Correo</p><p class="se-pv"><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', redes.length ? `<p class="se-pt">Redes</p><p class="se-redes">${redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(n)}">${esc(n.charAt(0))}</a>`).join('')}</p>` : ''].join('');
  return `<section class="se-contacto" id="contacto"><div class="se-visita${foto ? '' : ' sin-foto'}">${foto ? `<figure class="se-visita-foto">${img(foto)}</figure>` : ''}<div class="se-visita-txt"><h2 class="se-man-g">${esc(manuscrita)}</h2><a class="se-boton blanco"${wa}>${TEL}<span>${esc(cta)}</span></a></div></div><div class="se-azul"><div class="se-in"><div class="se-col"><h3>Horario y ubicación</h3>${c1}</div><div class="se-col"><h3>¿Preguntas?</h3>${c2}</div><div class="se-col"><h3>Navegación</h3><nav class="se-pie-nav"></nav><span class="se-pie-logo">${marca}</span></div></div></div></section>`;
}

/** Logotipo: el del cliente, o el nombre en letra manuscrita y abajo el giro en mayúsculas con un diente en medio. */
export function marcaSereno({ logoHTML, nombre, giro, ciudad }) {
  if (/<img/.test(logoHTML || '')) return `<span class="se-marca con-logo">${logoHTML}</span>`;
  // El renglón de abajo lleva las palabras del giro que no están ya en el nombre; si no queda ninguna, la ciudad.
  const sin = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const enNombre = new Set(sin(nombre).split(/\s+/));
  const quedan = String(giro || '').trim().split(/\s+/).filter((w) => w && !enNombre.has(sin(w)));
  const ps = (quedan.length ? quedan : String(ciudad || '').trim().split(/\s+/)).filter(Boolean).map((w) => w.toUpperCase());
  const k = Math.ceil(ps.length / 2);
  const abajo = ps.length > 1 ? `${esc(ps.slice(0, k).join(' '))} ${DIENTE} ${esc(ps.slice(k).join(' '))}` : ps.length ? `${DIENTE} ${esc(ps[0])}` : '';
  return `<span class="se-marca"><b>${esc(nombre)}</b>${abajo ? `<small>${abajo}</small>` : ''}</span>`;
}

/** Barra: logotipo arriba a la izquierda (no fijo) y "MENÚ ☰" fijo arriba a la derecha, como el modelo. */
export function barraSereno({ marca, navs, wa, cta }) {
  const links = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra se-barra"><div class="in"><a class="se-logo" href="#inicio">${marca}</a><details class="se-menu"><summary><span class="se-menu-t">Menú</span><span class="se-menu-ic" aria-hidden="true"><i></i><i></i><i></i></span></summary><nav class="se-panel">${links}${botonTel(cta, wa)}</nav></details></div></header>`;
}

/** Pie: franja azul pizarra oscura con el © a la izquierda. */
export function pieSereno({ dentro }) {
  return `<footer class="se-pie"><div class="se-in"><p>${dentro}</p></div></footer>`;
}

export const JS_SERENO = `<script>(()=>{const m=document.querySelector('.se-menu');if(!m)return;m.querySelectorAll('.se-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarSereno(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraSereno(o))
    .replace('<nav class="se-pie-nav"></nav>', () => `<nav class="se-pie-nav">${[...o.navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieSereno({ ...o, dentro }));
}

export const CSS_SERENO = `
html:has(body.l-sereno){background:#FAFAFA}
body.l-sereno{--se-azul:var(--p);--se-claro:var(--mut);--se-oscuro:var(--banda);--se-durazno:#CFA898;--se-durazno-c:#EFE5E1;--se-tinta:#333333;--se-gris:#EDEDED;background:#FAFAFA;color:var(--se-tinta);font-family:'Jost',system-ui,sans-serif;font-size:17px}
body.l-sereno h1,body.l-sereno h2,body.l-sereno h3{font-family:'Playfair Display',Georgia,serif;font-weight:500;letter-spacing:0;text-transform:none;color:inherit}
body.l-sereno img,body.l-sereno figure{border-radius:0}
.se-in{max-width:1340px;margin:0 auto;padding:0 clamp(16px,4vw,60px)}
.se-centro{text-align:center;margin-left:auto!important;margin-right:auto!important}
.se-p{font:400 17px/1.6 'Jost',sans-serif;color:var(--se-tinta);margin:0 0 16px;max-width:38em}
.se-man,.se-man-d,.se-man-g,.se-cita{font-family:'Sacramento',cursive;font-weight:400}
body.l-sereno .se-esp{font:500 clamp(26px,2.8vw,40px)/1.25 'Playfair Display',serif;letter-spacing:.3em;text-transform:uppercase;text-align:center;margin:0 0 clamp(40px,5vw,70px);padding-left:.3em}
.se-boton{display:inline-flex;align-items:center;justify-content:center;gap:12px;min-height:54px;padding:12px 44px;border-radius:120px;background:var(--se-azul);color:#FFFFFF!important;font:500 15px/1.2 'Jost',sans-serif;letter-spacing:.06em;text-decoration:none!important;transition:filter .2s,transform .2s}
.se-boton:hover{filter:brightness(1.1)}
.se-boton.blanco{background:#FFFFFF;color:var(--se-oscuro)!important}
.se-boton svg{flex:0 0 auto}
/* barra: logotipo arriba y el menú fijo a la derecha */
body.l-sereno .se-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;box-shadow:none;backdrop-filter:none;pointer-events:none}
body.l-sereno .se-barra .in{display:flex;align-items:flex-start;justify-content:space-between;max-width:none;height:auto;padding:28px clamp(16px,3.4vw,50px) 0}
.se-logo{pointer-events:auto;text-decoration:none;color:var(--se-azul);min-width:0;max-width:calc(100% - 140px)}
.se-marca{display:flex;flex-direction:column;align-items:center;line-height:1;color:inherit}
.se-marca b{font:400 clamp(34px,3.3vw,48px)/1 'Sacramento',cursive;color:var(--se-azul);text-align:center;max-width:100%;padding:0 4px;overflow-wrap:break-word}
.se-marca small{display:flex;align-items:center;gap:8px;font:400 clamp(17px,1.8vw,26px)/1 'Jost',sans-serif;color:var(--se-oscuro);margin-top:2px;white-space:nowrap}
.se-marca small svg{color:var(--se-azul)}
.se-marca .logo{height:64px;width:auto}
body.l-sereno .se-menu{position:fixed;top:clamp(16px,3vw,40px);right:clamp(16px,3.4vw,50px);z-index:60;pointer-events:auto;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0;display:block}
.se-menu summary{list-style:none;display:flex;align-items:center;gap:14px;min-height:44px;padding:6px 14px;border-radius:40px;background:rgba(250,250,250,.88);cursor:pointer;font:500 14px/1 'Jost',sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#1F1F1F;position:relative;z-index:2}
.se-menu summary::-webkit-details-marker{display:none}
.se-menu-ic{display:flex;flex-direction:column;gap:7px;width:30px}
.se-menu-ic i{display:block;height:2px;background:#1F1F1F;transition:transform .25s,opacity .25s}
.se-menu[open] .se-menu-ic i:nth-child(1){transform:translateY(9px) rotate(45deg)}
.se-menu[open] .se-menu-ic i:nth-child(2){opacity:0}
.se-menu[open] .se-menu-ic i:nth-child(3){transform:translateY(-9px) rotate(-45deg)}
body.l-sereno .se-barra .se-panel{position:absolute;top:0;right:0;width:min(360px,calc(100vw - 32px));padding:74px 28px 28px;background:#FFFFFF;border-radius:24px;box-shadow:0 24px 50px rgba(0,0,0,.14);display:flex;flex-direction:column;z-index:1}
.se-panel a:not(.se-boton){font:500 22px/1.3 'Playfair Display',serif;color:var(--se-tinta);text-decoration:none;padding:10px 0;border-bottom:1px solid #ECECEC}
.se-panel .se-boton{margin-top:22px;padding:12px 24px}
/* portada partida */
.se-hero{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:min(850px,100svh);overflow:hidden}
.se-hero::before{content:"";position:absolute;left:calc(50% - 90px);top:8%;width:clamp(200px,22vw,320px);aspect-ratio:1;border-radius:50%;background:#EEEEEE;z-index:0}
.se-hero-txt{position:relative;z-index:1;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(160px,15vw,200px) clamp(24px,5vw,80px) clamp(60px,6vw,90px) clamp(16px,3.2vw,46px)}
body.l-sereno .se-hero h1{font:500 clamp(30px,3vw,44px)/1.12 'Jost',sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--se-durazno);margin:0 0 10px;max-width:15em}
.se-frase{font:500 clamp(26px,2.6vw,38px)/1.25 'Playfair Display',serif;letter-spacing:.02em;color:var(--se-azul);margin:0 0 26px;max-width:15em}
.se-hero-txt .se-p{margin-bottom:26px}
body.l-sereno .se-hero-foto{position:relative;z-index:1;margin:0}
.se-hero-foto img{display:block;width:100%;height:100%;object-fit:cover}
.se-hero.sin-foto{grid-template-columns:minmax(0,1fr);min-height:0}
.se-hero.sin-foto::before{left:auto;right:6%}
/* cinta */
.se-cinta{display:flex;align-items:center;justify-content:center;gap:14px;min-height:50px;padding:12px 20px;background:var(--se-durazno-c);color:#2C2C2C;text-decoration:none;font:500 13px/1.4 'Playfair Display',serif;letter-spacing:.12em;text-transform:uppercase;text-align:center}
.se-cinta:hover span{text-decoration:underline;text-underline-offset:4px}
/* quién te atiende */
.se-sobre{padding:clamp(80px,9vw,130px) 0}
.se-sobre .se-in{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:center}
.se-sobre.sin-foto .se-in{grid-template-columns:minmax(0,1fr);max-width:900px;text-align:center}
.se-sobre-foto{position:relative}
.se-sobre-foto::before{content:"";position:absolute;left:12%;bottom:-48px;width:clamp(120px,12vw,180px);aspect-ratio:1;border-radius:50%;background:var(--se-claro);z-index:0}
body.l-sereno .se-sobre-foto figure{position:relative;z-index:1;margin:0}
.se-sobre-foto img{display:block;width:100%;aspect-ratio:415/470;object-fit:cover}
.se-sello{position:absolute;z-index:2;top:-34px;right:-34px;width:clamp(96px,9vw,124px);color:var(--se-durazno)}
.se-sello svg{width:100%;height:auto;animation:se-gira 22s linear infinite}
.se-sello text{font:500 9.6px/1 'Jost',sans-serif;letter-spacing:.12em;fill:var(--se-durazno)}
@keyframes se-gira{to{transform:rotate(360deg)}}
.se-sobre-txt{text-align:right}
.se-sobre.sin-foto .se-sobre-txt{text-align:center}
body.l-sereno .se-sobre h2{font-size:clamp(15px,1.2vw,17px);font-family:'Jost',sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--se-durazno);margin:0 0 22px}
.se-cita{font-size:clamp(34px,3.1vw,46px);line-height:1.35;color:var(--se-oscuro);margin:0 0 14px}
.se-firma{font:italic 500 clamp(18px,1.4vw,21px)/1.3 'Playfair Display',serif;color:var(--se-oscuro);margin:0 0 30px}
.se-sobre-txt .se-p{margin-left:auto}
.se-sobre.sin-foto .se-p{margin-left:auto;margin-right:auto}
/* proceso en columnas */
.se-proceso{padding:clamp(60px,7vw,100px) 0 clamp(70px,8vw,110px)}
.se-cols{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:50px clamp(24px,4vw,60px)}
.se-cols.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.se-cols.n1{grid-template-columns:minmax(0,1fr);max-width:480px;margin:0 auto}
.se-cols.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:900px;margin:0 auto}
.se-proceso .se-cols li{position:relative;text-align:center;padding-top:70px}
.se-proceso .se-cols li::before{content:"";position:absolute;top:0;left:50%;width:100px;height:50px;margin-left:-50px;border-radius:0 0 100px 100px;background:var(--se-claro);opacity:.85}
.se-proceso .se-cols li:nth-child(2)::before{background:var(--se-durazno);opacity:.55}
body.l-sereno .se-proceso h3{font-size:clamp(20px,1.6vw,23px);line-height:1.3;color:var(--se-azul);margin:0 0 14px}
.se-cols p{font:400 15px/1.75 'Jost',sans-serif;margin:0 auto;max-width:24em}
/* banda de cita */
.se-banda{position:relative;min-height:clamp(380px,34vw,490px);display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--se-oscuro);color:#FFFFFF;text-align:center}
body.l-sereno .se-banda-foto{position:absolute;inset:0;margin:0}
.se-banda-foto img{width:100%;height:100%;object-fit:cover}
.se-banda-foto::after{content:"";position:absolute;inset:0;background:rgba(40,52,60,.34)}
.se-banda-txt{position:relative;padding:50px clamp(16px,4vw,40px);display:flex;flex-direction:column;align-items:center;gap:26px}
.se-banda-t{margin:0;display:flex;flex-direction:column;align-items:center}
.se-man{font-size:clamp(58px,6vw,88px);line-height:.8;margin-bottom:-.12em;text-shadow:0 2px 16px rgba(0,0,0,.2)}
.se-esp-g{font:500 clamp(30px,3.6vw,52px)/1.1 'Playfair Display',serif;letter-spacing:.5em;padding-left:.5em;text-shadow:0 2px 16px rgba(0,0,0,.2)}
.se-banda-tel{margin:0;font:400 16px/1.4 'Jost',sans-serif;text-shadow:0 1px 8px rgba(0,0,0,.3)}
.se-banda-tel a{color:#FFFFFF}
/* servicios */
.se-sv{padding:clamp(80px,9vw,110px) 0 clamp(70px,8vw,110px)}
.se-sv-lista a{display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;color:var(--se-tinta);text-decoration:none}
.se-sv-lista svg{color:var(--se-oscuro);margin-bottom:10px}
body.l-sereno .se-sv-lista h3{font:400 clamp(21px,1.8vw,25px)/1.45 'Jost',sans-serif;margin:0;max-width:14em}
.se-sv-lista .se-precio{font-weight:500;color:var(--se-azul)}
.se-sv-lista a:hover h3{color:var(--se-azul)}
/* pacientes con foto */
.se-res{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.85fr);gap:clamp(30px,5vw,80px);align-items:center;padding:clamp(60px,7vw,100px) 0 clamp(60px,7vw,100px) clamp(16px,3.6vw,52px);max-width:1440px;margin:0 auto}
.se-res.sin-foto{grid-template-columns:minmax(0,1fr);padding-right:clamp(16px,3.6vw,52px);max-width:1000px}
body.l-sereno .se-res h2{font-size:clamp(34px,3.4vw,48px);line-height:1.15;color:#3A3A3A;margin:0;max-width:13em}
.se-man-d{font-size:clamp(50px,5vw,72px);line-height:1.1;color:var(--se-durazno);margin:4px 0 28px}
.se-ops{display:flex;flex-direction:column;gap:22px}
body.l-sereno .se-op{margin:0;padding:0 0 22px;border:0;border-bottom:1px solid #E3E3E3;background:none;box-shadow:none;border-radius:0}
.se-op p{font:400 17px/1.6 'Jost',sans-serif;margin:0 0 10px;max-width:36em}
.se-op cite{font:500 13px/1.3 'Jost',sans-serif;font-style:normal;letter-spacing:.16em;text-transform:uppercase;color:var(--se-azul)}
.se-cap img{max-width:100%;height:auto}
.se-res-foto{position:relative;align-self:stretch;min-height:420px}
.se-res-foto::before,.se-res-foto::after{content:"";position:absolute;border-radius:50%;z-index:0}
.se-res-foto::before{left:-68px;top:8%;width:clamp(100px,8.5vw,124px);aspect-ratio:1;background:var(--se-durazno)}
.se-res-foto::after{right:18%;top:-44px;width:clamp(160px,18vw,260px);aspect-ratio:1;background:var(--se-claro)}
body.l-sereno .se-res-foto figure{position:relative;z-index:1;margin:0;height:100%}
.se-res-foto img{display:block;width:100%;height:100%;min-height:420px;object-fit:cover}
/* nuestro espacio */
.se-trabajo{padding:clamp(70px,8vw,110px) 0}
.se-fotos{--se-g:clamp(20px,3.6vw,52px);display:flex;flex-wrap:wrap;justify-content:center;gap:var(--se-g);position:relative}
.se-fotos>figure{flex:0 0 calc((100% - 2 * var(--se-g)) / 3);min-width:0}
.se-fotos.c4>figure{flex-basis:calc((100% - 3 * var(--se-g)) / 4)}
.se-fotos.n1>figure{flex-basis:min(100%,560px)}
body.l-sereno .se-fotos figure{position:relative;margin:0}
.se-fotos figure:nth-child(3n+1)::before{content:"";position:absolute;right:-30px;top:55%;width:60px;aspect-ratio:1;border-radius:50%;background:var(--se-durazno);opacity:.75;z-index:0}
.se-fotos figure:nth-child(3n+2)::before{content:"";position:absolute;left:50%;top:-34px;width:90px;margin-left:-45px;aspect-ratio:1;border-radius:50%;background:var(--se-claro);z-index:0}
.se-fotos a{position:relative;z-index:1;display:block}
.se-fotos img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;transition:opacity .3s}
.se-fotos a:hover img{opacity:.9}
.se-fotos figcaption{font:500 14px/1.4 'Jost',sans-serif;letter-spacing:.12em;text-transform:uppercase;text-align:center;margin-top:12px}
/* equipo */
.se-equipo{padding:clamp(60px,7vw,100px) 0}
.se-eqs{display:flex;flex-wrap:wrap;justify-content:center;gap:30px}
body.l-sereno .se-eqs figure{margin:0;width:200px;text-align:center}
body.l-sereno .se-eqs img{width:180px;height:180px;border-radius:50%;object-fit:cover;margin:0 auto}
.se-eqs figcaption{font:400 15px/1.3 'Jost',sans-serif;margin-top:12px}
/* preguntas */
body.l-sereno #faq{padding:clamp(60px,7vw,100px) 0}
body.l-sereno #faq .wrap{max-width:900px;padding:0 clamp(16px,4vw,60px)}
body.l-sereno #faq .faq-l h2{font:500 clamp(26px,2.8vw,40px)/1.25 'Playfair Display',serif;letter-spacing:.3em;text-transform:uppercase;text-align:center;margin:0 0 40px;padding-left:.3em}
body.l-sereno #faq details{border:0;border-bottom:1px solid #DCDCDC;padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-sereno #faq summary{font:500 clamp(18px,1.5vw,21px)/1.35 'Playfair Display',serif;color:var(--se-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:18px;padding:20px 0}
body.l-sereno #faq summary::-webkit-details-marker{display:none}
body.l-sereno #faq summary::after{content:"";flex:0 0 auto;width:26px;height:26px;border-radius:50%;background:var(--se-claro) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M5 1v8M1 5h8' stroke='%23fff' stroke-width='1.6'/%3E%3C/svg%3E") center/12px no-repeat;transition:transform .25s}
body.l-sereno #faq details[open] summary::after{transform:rotate(45deg)}
body.l-sereno #faq details p{font:400 16px/1.65 'Jost',sans-serif;margin:0 0 20px;max-width:44em}
/* cierre */
.se-visita{position:relative;min-height:clamp(320px,30vw,440px);display:flex;align-items:center;justify-content:center;overflow:hidden;background:#EDEDED;text-align:center}
body.l-sereno .se-visita-foto{position:absolute;inset:0;margin:0}
.se-visita-foto img{width:100%;height:100%;object-fit:cover}
.se-visita-foto::after{content:"";position:absolute;inset:0;background:rgba(250,250,250,.58)}
.se-visita-txt{position:relative;display:flex;flex-direction:column;align-items:center;gap:26px;padding:50px 16px}
body.l-sereno .se-man-g{font:400 clamp(64px,8.4vw,121px)/1 'Sacramento',cursive;color:var(--se-oscuro);margin:0;letter-spacing:0}
.se-azul{background:var(--se-claro);color:#FFFFFF;padding:clamp(50px,5vw,70px) 0 clamp(50px,5vw,64px)}
.se-azul .se-in{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px}
.se-col{min-width:0}
body.l-sereno .se-col h3{font:600 clamp(26px,2.3vw,34px)/1.2 'Playfair Display',serif;color:#FFFFFF;margin:0 0 28px;padding-bottom:30px;border-bottom:1px solid rgba(255,255,255,.4)}
.se-aviso{display:inline-block;background:#FFFFFF;color:var(--se-azul);font:500 14px/1.4 'Jost',sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:9px 12px;margin:0 0 26px}
.se-pt{font:500 14px/1.3 'Jost',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--se-oscuro);margin:0 0 10px}
.se-pv{font:500 15px/1.6 'Jost',sans-serif;letter-spacing:.06em;text-transform:uppercase;margin:0 0 24px;overflow-wrap:anywhere}
.se-pv a{color:#FFFFFF;text-decoration:none}
.se-pv a:hover{text-decoration:underline;text-underline-offset:3px}
.se-redes{display:flex;gap:10px;margin:0}
.se-redes a{width:48px;height:48px;border-radius:50%;background:#F2F2F2;color:var(--se-claro);display:grid;place-items:center;font:600 18px/1 'Jost',sans-serif;text-decoration:none;text-transform:uppercase}
.se-pie-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 20px;margin-bottom:40px}
.se-pie-nav a{font:500 14px/1.3 'Jost',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#FFFFFF;text-decoration:none}
.se-pie-nav a:hover{text-decoration:underline;text-underline-offset:3px}
.se-pie-logo .se-marca{align-items:flex-start;color:#FFFFFF}
.se-pie-logo .se-marca b,.se-pie-logo .se-marca small,.se-pie-logo .se-marca small svg{color:#FFFFFF}
body.l-sereno .se-pie{margin:0;border:0;background:var(--se-oscuro);color:#FFFFFF;padding:24px 0 90px;text-align:left}
.se-pie p{margin:0;font:400 14px/1.5 'Jost',sans-serif}
body.l-sereno .se-pie .pie-marcas{justify-content:flex-start}
body.l-sereno .wa{background:var(--se-azul)}
@media (prefers-reduced-motion:reduce){.se-sello svg{animation:none}.se-boton,.se-menu-ic i,.se-fotos img,body.l-sereno #faq summary::after{transition:none}}
@media (max-width:1000px){
  .se-cols.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .se-azul .se-in{grid-template-columns:repeat(2,minmax(0,1fr))}
  .se-azul .se-col:last-child{grid-column:1/-1}
}
@media (max-width:760px){
  .se-hero{grid-template-columns:minmax(0,1fr);min-height:0}
  .se-hero::before{left:auto;right:-60px;top:110px}
  .se-hero-txt{padding:150px 16px 40px}
  .se-hero-foto img{aspect-ratio:4/4.4;height:auto}
  .se-sobre .se-in{grid-template-columns:minmax(0,1fr);gap:70px}
  .se-sobre-foto{margin-right:30px}
  .se-sello{right:-26px}
  .se-sobre-txt{text-align:left}
  .se-sobre-txt .se-p{margin-left:0}
  .se-cols,.se-cols.n2,.se-cols.n4{grid-template-columns:minmax(0,1fr)}
  .se-res{grid-template-columns:minmax(0,1fr);padding-right:16px}
  .se-res-foto{margin-left:50px;min-height:0}
  .se-res-foto img{min-height:0;aspect-ratio:4/3.6;height:auto}
  .se-fotos>figure,.se-fotos.c4>figure{flex-basis:100%}
  .se-fotos{--se-g:40px}
  .se-fotos figure:nth-child(3n+1)::before{right:-12px}
  .se-azul .se-in{grid-template-columns:minmax(0,1fr)}
  .se-esp-g{letter-spacing:.32em;padding-left:.32em}
  body.l-sereno .se-esp,body.l-sereno #faq .faq-l h2{letter-spacing:.18em;padding-left:.18em}
}
@media (max-width:420px){
  .se-boton{padding:12px 26px}
  .se-marca small{font-size:15px}
  .se-marca b{font-size:30px}
}
`;
