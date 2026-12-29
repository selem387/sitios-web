// Opción BQ "Navaja" (8-dic-2026). Única referencia: thegoodfolks.co.uk (barbería en York, Reino Unido).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Blanco y casi negro (#111111), todo en Plus Jakarta Sans: titulares de 63 px en peso 600 con interlineado 1, texto
//    de 14 px con mucho aire (28 px) y etiquetas en mayúsculas espaciadas; fotos en blanco y negro.
// 2. Barra: el nombre en mayúsculas espaciadas con "THE" diminuto subrayado arriba; a la derecha la píldora negra
//    "Book Now" y tres rayas que abren el menú.
// 3. Portada: titular, texto y píldora a la izquierda; a la derecha la foto del local pegada al borde de la pantalla con
//    la esquina de arriba a la izquierda muy redondeada y un sello de texto en círculo que gira con la dirección y
//    "Directions" al centro; "SCROLL" diminuto abajo.
// 4. Secciones partidas por una línea fina: el título enorme a la izquierda y el contenido a la derecha ("About us"
//    con párrafos; "Opening hours" como tabla de renglones con línea).
// 5. Una foto a todo lo ancho con un botón de contorno blanco ("Gift Cards") y una frase blanca que corre abajo.
// 6. "Follow us on Instagram" con la cuenta a la derecha y fotos cuadradas en cuatro columnas.
// 7. Pie negro en columnas con etiquetas espaciadas (FIND US, FOLLOW, NEWSLETTER) y el logotipo a la derecha.
// Letra: Plus Jakarta Sans (igual).
//
// Técnica: CSS nativo (el sello gira y la frase corre con animaciones CSS, quietas con "reducir movimiento"); un script
// corto cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BQ = { titulos: 'Plus Jakarta Sans', cuerpo: 'Plus Jakarta Sans', ui: 'Plus Jakarta Sans', estilo: 'minimalista' };
export const URL_FUENTES_BQ = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&display=swap';

const ARTICULOS = /^(el|la|los|las|the)$/i;

/** Teléfono legible: los últimos 10 dígitos como 55 1234 5678 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Renglones del horario: "Lunes a viernes 10:00–20:00; Domingo cerrado" → [[día, abre, cierra] | [día, 'Cerrado']]. */
export function horasDe(texto) {
  return String(texto || '').split(/\s*[;\n]\s*/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = s.match(/^(.*?)[\s:,]*(\d{1,2}(?:[:.]\d{2})?\s*(?:h|hrs|am|pm)?)\s*(?:–|-|a)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:h|hrs|am|pm)?)\s*(.*)$/i);
    if (m && m[1]) return [`${m[1]}${m[4] ? ` ${m[4]}` : ''}`.trim(), m[2].trim(), m[3].trim()];
    const c = s.match(/^(.*?)[\s:,]*(cerrado)\s*$/i);
    if (c && c[1]) return [c[1].trim(), 'Cerrado'];
    return [s];
  });
}

/** Logotipo de texto: el artículo del inicio diminuto y subrayado arriba, lo demás en mayúsculas espaciadas. */
export function marcaNavaja({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="nq-marca con-logo">${logoHTML}</span>`;
  const [a, ...r] = String(nombre || '').trim().split(/\s+/);
  if (r.length && ARTICULOS.test(a)) return `<span class="nq-marca"><small>${esc(a)}</small><b>${esc(r.join(' '))}</b></span>`;
  return `<span class="nq-marca"><b>${esc(nombre)}</b></span>`;
}

const FLECHA = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

/** El sello que gira: el texto alrededor de un círculo y la liga al mapa al centro. */
function sello(texto, mapa) {
  return `<a class="nq-sello" href="${esc(mapa)}" target="_blank" rel="noopener"><svg class="nq-sello-c" viewBox="0 0 160 160" aria-hidden="true"><defs><path id="nq-sello-ruta" d="M80 80m-62 0a62 62 0 1 1 124 0a62 62 0 1 1-124 0"/></defs><text><textPath href="#nq-sello-ruta" textLength="386" lengthAdjust="spacing">${esc(texto)}</textPath></text></svg><span>Cómo llegar</span></a>`;
}

/** Portada: titular, texto y píldora; la foto pegada a la orilla con la esquina redondeada y el sello. */
export function portadaNavaja({ titular, subtitulo, wa, cta, foto, img, enPortada, selloTexto, mapa }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="nq-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="nq-hero-txt"><h1>${esc(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}<a class="nq-pil"${wa}>${esc(cta)}</a><span class="nq-scroll" aria-hidden="true">Desliza</span></div>${foto?.url ? `<div class="nq-hero-foto"><figure>${img(foto, { eager: true })}</figure>${selloTexto && mapa ? sello(selloTexto, mapa) : ''}</div>` : ''}</section>`;
}

/** Sección partida: línea fina, el título enorme a la izquierda y el contenido a la derecha. */
const partida = (id, titulo, cuerpo, extra = '') => `<section class="nq-sec" id="${id}"><div class="nq-in"><div class="nq-partida"><h2>${esc(titulo)}</h2><div class="nq-der">${cuerpo}</div></div>${extra}</div></section>`;

export function sobreNavaja({ titulo, texto }) {
  if (!texto) return '';
  return partida('sobre', titulo, parrafosHTML(texto, 'nq-p'));
}

/** Servicios como la tabla de horario: renglones con línea; el servicio, su detalle y el precio. */
export function serviciosNavaja({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const filas = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><a class="nq-fila"${waFoto({ nombre: g.nombre })}><span class="nq-fila-t"><h3>${esc(g.nombre)}</h3>${det ? `<span>${esc(det)}</span>` : ''}</span><b>${precio ? esc(precio) : ''}</b><i aria-hidden="true">${FLECHA}</i></a></li>`;
  }).join('');
  return partida('servicios', titulo, `${texto ? `<p class="nq-p">${esc(texto)}</p>` : ''}<ul class="nq-tabla">${filas}</ul>`);
}

/** Horario: renglones con el día, la hora de abrir, la raya y la de cerrar. */
export function horarioNavaja({ titulo, horas }) {
  if (!horas.length) return '';
  const filas = horas.map((h) => `<li${h.length === 3 ? ' class="h3"' : ''}><span>${esc(h[0])}</span>${h.length === 3 ? `<span>${esc(h[1])}</span><span aria-hidden="true">-</span><span>${esc(h[2])}</span>` : h[1] ? `<span>${esc(h[1])}</span>` : ''}</li>`).join('');
  return `<section class="nq-sec" id="horario"><div class="nq-in"><div class="nq-partida"><h2>${esc(titulo)}</h2><div class="nq-der"><ul class="nq-horas">${filas}</ul></div></div></div></section>`;
}

/** La foto a todo lo ancho con el botón de contorno y la frase que corre. */
export function bandaNavaja({ foto, img, wa, boton, frase }) {
  if (!foto) return '';
  const pedazo = `<span>${esc(frase)}</span><span aria-hidden="true">•</span>`;
  return `<div class="nq-banda">${img(foto)}<a class="nq-contorno"${wa}>${esc(boton)}</a><div class="nq-corre" aria-hidden="true"><div class="nq-pista">${pedazo.repeat(6)}</div></div><p class="nq-sr">${esc(frase)}</p></div>`;
}

/** Galería: título y la cuenta (o la ciudad) a la derecha; fotos cuadradas en columnas. */
export function trabajoNavaja({ titulo, cuenta, cuentaUrl, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const cols = n <= 4 ? n : [4, 3].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}${x.tipo === 'foto_producto' && x.nombre ? `<span class="nq-pie-foto">${esc(x.nombre)}</span>` : ''}</a></figure>`;
  return `<section class="nq-sec" id="trabajo"><div class="nq-in"><div class="nq-cab"><h2>${esc(titulo)}</h2>${cuenta ? (cuentaUrl ? `<a class="nq-cuenta" href="${esc(cuentaUrl)}" target="_blank" rel="noopener">${esc(cuenta)}</a>` : `<span class="nq-cuenta">${esc(cuenta)}</span>`) : ''}</div><div class="nq-galeria c${cols}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Opiniones: partida, citas grandes separadas por línea. */
export function resenasNavaja({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="nq-op"><p>“${esc(x.texto)}”</p>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="nq-op nq-cap">${img(x)}</figure>`).join('');
  return partida('resenas', titulo, `${tjs}${caps}`);
}

/** Proceso: partida, renglones numerados. */
export function procesoNavaja({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="nq-n">${String(k + 1).padStart(2, '0')}</span><div><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</div></li>`;
  }).join('');
  return partida('proceso', titulo, `<ol class="nq-pasos">${lis}</ol>`);
}

/** Pie negro (con id de contacto): dirección, redes, contacto y el logotipo a la derecha. */
export function contactoNavaja({ titulo, dir, mapa, redes, tel, wa, email, cta, marca }) {
  const col = (t, c) => (c ? `<div class="nq-col"><h3>${esc(t)}</h3>${c}</div>` : '');
  return `<section class="nq-contacto" id="contacto"><div class="nq-in"><h2 class="nq-sr">${esc(titulo)}</h2><div class="nq-cols">${col('Encuéntranos', dir ? `<p><a href="${esc(mapa)}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '')}${col('Síguenos', redes.length ? `<p>${redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('<br>')}</p>` : '')}${col('Agenda', `${tel ? `<p><a${wa}>${esc(telefono(tel))}</a></p>` : ''}${email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}<p><a class="nq-pil blanca"${wa}>${esc(cta)}</a></p>`)}<a class="nq-pie-logo" href="#inicio">${marca}</a></div></div></section>`;
}

/** Barra: logotipo, píldora negra y las tres rayas que abren el menú. */
export function barraNavaja({ marca, navs, wa, cta }) {
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra nq-barra"><div class="nq-in"><a class="nq-logo" href="#inicio">${marca}</a><div class="nq-acc"><a class="nq-pil chica"${wa}>${esc(cta)}</a><details class="nq-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="nq-panel">${links}</nav></details></div></div></header>`;
}

export const JS_NAVAJA = `<script>(()=>{const m=document.querySelector('.nq-menu');if(!m)return;m.querySelectorAll('.nq-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarNavaja(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraNavaja(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="nq-pie"><div class="nq-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_NAVAJA = `
body.l-navaja{--nq-negro:#111111;--nq-gris:#6E6E6E;--nq-linea:#D9D9D9;--nq-marca:var(--p);background:#FFFFFF;color:var(--nq-negro);font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:15px;line-height:1.85}
body.l-navaja h1,body.l-navaja h2,body.l-navaja h3{font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-weight:600;letter-spacing:-.02em;text-transform:none;color:var(--nq-negro)}
body.l-navaja img,body.l-navaja figure{border-radius:0}
body.l-navaja main img{filter:grayscale(1);transition:filter .6s}
body.l-navaja main a:hover img,body.l-navaja .nq-hero-foto:hover img{filter:grayscale(0)}
.nq-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,2.3vw,32px)}
.nq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.nq-pil{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:12px 28px;border-radius:999px;background:var(--nq-negro);color:#FFFFFF!important;font:500 14px/1.2 'Plus Jakarta Sans',sans-serif;text-decoration:none!important;transition:background-color .25s,color .25s}
.nq-pil:hover{background:var(--nq-marca)}
.nq-pil.chica{min-height:40px;padding:9px 24px;font-size:13px}
.nq-pil.blanca{background:#FFFFFF;color:var(--nq-negro)!important}
.nq-pil.blanca:hover{background:var(--nq-marca);color:#FFFFFF!important}
/* barra */
body.l-navaja .nq-barra{position:relative;z-index:50;background:#FFFFFF;backdrop-filter:none;border:0;box-shadow:none}
.nq-barra .nq-in{display:flex;align-items:center;justify-content:space-between;gap:16px;height:clamp(72px,6.9vw,100px)}
.nq-logo{display:block;min-width:0;text-decoration:none;color:var(--nq-negro)}
.nq-marca{display:flex;align-items:flex-start;gap:6px;min-width:0}
.nq-marca small{font:600 10px/1 'Plus Jakarta Sans',sans-serif;text-transform:uppercase;letter-spacing:.06em;border-bottom:1.5px solid currentColor;padding-bottom:2px;margin-top:2px}
.nq-marca b{font:600 clamp(17px,1.6vw,23px)/1 'Plus Jakarta Sans',sans-serif;text-transform:uppercase;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-top:6px}
.nq-pie-logo .nq-marca b{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.25}
.nq-marca .logo{height:44px;width:auto;max-width:200px}
.nq-acc{display:flex;align-items:center;gap:14px;flex:0 0 auto}
body.l-navaja .nq-menu{position:static;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.nq-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:6px;width:44px;height:44px;padding:0 8px}
.nq-menu summary::-webkit-details-marker{display:none}
body.l-navaja .nq-menu summary::after{display:none}
.nq-menu summary span{display:block;height:1.5px;background:var(--nq-negro);transition:transform .25s,opacity .25s}
.nq-menu[open] summary span:nth-child(1){transform:translateY(7.5px) rotate(45deg)}
.nq-menu[open] summary span:nth-child(2){opacity:0}
.nq-menu[open] summary span:nth-child(3){transform:translateY(-7.5px) rotate(-45deg)}
body.l-navaja .nq-barra .nq-panel{position:absolute;left:0;right:0;top:100%;background:#FFFFFF;border-top:1px solid var(--nq-linea);border-bottom:1px solid var(--nq-linea);padding:16px clamp(16px,2.3vw,32px) 28px;display:flex;flex-direction:column;z-index:3}
.nq-panel a{font:600 clamp(28px,3.4vw,46px)/1.25 'Plus Jakarta Sans',sans-serif;letter-spacing:-.02em;color:var(--nq-negro);text-decoration:none;padding:4px 0}
.nq-panel a:hover{color:var(--nq-gris)}
/* portada */
.nq-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.62fr);align-items:center;gap:clamp(24px,4vw,60px);padding:clamp(20px,3vw,40px) 0 clamp(70px,8vw,110px) clamp(16px,2.3vw,32px);max-width:1440px;margin:0 auto}
.nq-hero.sin-foto{grid-template-columns:minmax(0,1fr);padding-top:clamp(60px,8vw,120px)}
.nq-hero-txt{position:relative;padding-bottom:clamp(60px,9vw,130px)}
body.l-navaja .nq-hero h1{font-size:clamp(38px,4.4vw,63px);line-height:1;margin:0 0 26px;max-width:11.5em}
.nq-hero-txt p{max-width:30em;margin:0 0 26px;font-size:15px;line-height:1.9}
.nq-scroll{position:absolute;left:0;bottom:0;font:500 10px/1 'Plus Jakarta Sans',sans-serif;letter-spacing:.32em;text-transform:uppercase;color:#9A9A9A}
.nq-hero-foto{position:relative}
body.l-navaja .nq-hero-foto figure{margin:0;border-radius:clamp(60px,7vw,100px) 0 0 0;overflow:hidden}
.nq-hero-foto img{display:block;width:100%;aspect-ratio:1.02;object-fit:cover}
.nq-sello{position:absolute;left:14%;top:50%;transform:translateY(-50%);width:clamp(130px,12.6vw,180px);aspect-ratio:1;display:grid;place-items:center;color:#FFFFFF!important;text-decoration:none!important}
.nq-sello-c{position:absolute;inset:0;width:100%;height:100%;fill:currentColor;font:600 11.5px/1 'Plus Jakarta Sans',sans-serif;letter-spacing:.2em;text-transform:uppercase;animation:nq-gira 22s linear infinite;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))}
.nq-sello::before{content:"";position:absolute;inset:6%;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.62) 0,rgba(0,0,0,.45) 62%,transparent 72%)}
.nq-sello span{position:relative;font:500 14px/1 'Plus Jakarta Sans',sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.5)}
.nq-sello:hover span{text-decoration:underline}
@keyframes nq-gira{to{transform:rotate(360deg)}}
/* secciones partidas */
.nq-sec{padding:0 0 clamp(80px,9vw,130px)}
.nq-partida{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px clamp(30px,5vw,80px);border-top:1px solid var(--nq-linea);padding-top:clamp(30px,3vw,44px)}
body.l-navaja .nq-partida h2,body.l-navaja .nq-cab h2,body.l-navaja #faq h2{font-size:clamp(34px,4.4vw,63px);line-height:1;margin:0}
.nq-der{min-width:0}
.nq-p{margin:0 0 18px;max-width:40em}
.nq-tabla,.nq-horas,.nq-pasos{list-style:none;margin:0;padding:0;border-top:1px solid var(--nq-negro)}
.nq-tabla li,.nq-horas li,.nq-pasos li{border-bottom:1px solid var(--nq-negro)}
.nq-fila{display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:20px;align-items:center;padding:20px 0;color:var(--nq-negro);text-decoration:none}
.nq-fila-t{min-width:0}
body.l-navaja .nq-fila h3{font-size:17px;line-height:1.4;font-weight:600;margin:0}
.nq-fila-t span{display:block;color:var(--nq-gris);font-size:14px;line-height:1.6;margin-top:4px}
.nq-fila b{font-weight:500;white-space:nowrap}
.nq-fila i{display:grid;place-items:center;transition:transform .25s}
.nq-fila:hover i{transform:translateX(4px)}
.nq-horas li{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:12px;padding:19px 0;font-size:14px;line-height:1.5}
.nq-horas li.h3{grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr) 30px minmax(0,.7fr)}
.nq-horas li.h3 span:nth-child(3){text-align:center}
.nq-pasos li{display:grid;grid-template-columns:56px minmax(0,1fr);gap:12px;padding:22px 0}
.nq-n{font:500 12px/1.8 'Plus Jakarta Sans',sans-serif;letter-spacing:.2em;color:var(--nq-gris)}
body.l-navaja .nq-pasos h3{font-size:17px;margin:0 0 4px}
.nq-pasos p{margin:0;color:var(--nq-gris);font-size:14px;line-height:1.7}
body.l-navaja .nq-op{margin:0 0 30px;padding:0 0 30px;border:0;border-bottom:1px solid var(--nq-linea);border-radius:0;background:none;box-shadow:none}
.nq-op p{font:500 clamp(20px,1.7vw,25px)/1.45 'Plus Jakarta Sans',sans-serif;letter-spacing:-.015em;margin:0}
body.l-navaja .nq-op cite{display:block;margin-top:14px;font:500 11px/1.4 'Plus Jakarta Sans',sans-serif;font-style:normal;letter-spacing:.28em;text-transform:uppercase;color:var(--nq-gris)}
.nq-cap img{max-width:100%;height:auto;filter:none!important}
/* banda */
.nq-banda{position:relative;overflow:hidden;margin:0 0 clamp(80px,9vw,130px);height:clamp(420px,52vw,760px)}
.nq-banda>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.nq-contorno{position:absolute;left:clamp(16px,2.3vw,32px);top:clamp(16px,2.3vw,32px);display:inline-flex;align-items:center;min-height:52px;padding:12px 18px;border:1.5px solid rgba(255,255,255,.85);border-radius:6px;color:#FFFFFF!important;font:400 15px/1.2 'Plus Jakarta Sans',sans-serif;text-decoration:none!important;background:rgba(0,0,0,.08);transition:background-color .25s}
.nq-contorno:hover{background:rgba(255,255,255,.18)}
.nq-corre{position:absolute;left:0;right:0;bottom:clamp(14px,2vw,26px);overflow:hidden;white-space:nowrap}
.nq-pista{display:inline-flex;gap:28px;padding-left:28px;animation:nq-corre 40s linear infinite;font:600 clamp(22px,2.2vw,32px)/1.2 'Plus Jakarta Sans',sans-serif;color:#FFFFFF;letter-spacing:-.01em;text-shadow:0 1px 8px rgba(0,0,0,.35)}
@keyframes nq-corre{to{transform:translateX(-50%)}}
/* galería */
.nq-cab{display:flex;align-items:flex-end;justify-content:space-between;gap:16px 30px;flex-wrap:wrap;border-top:1px solid var(--nq-linea);padding-top:clamp(30px,3vw,44px);margin-bottom:clamp(30px,3vw,46px)}
.nq-cuenta{font-size:14px;color:var(--nq-negro);text-decoration:none}
a.nq-cuenta:hover{text-decoration:underline}
.nq-galeria{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.nq-galeria.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.nq-galeria.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.nq-galeria.c1{grid-template-columns:minmax(0,1fr);max-width:720px}
body.l-navaja .nq-galeria figure{margin:0;overflow:hidden}
.nq-galeria a{position:relative;display:block}
.nq-galeria img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
.nq-pie-foto{position:absolute;left:10px;bottom:10px;max-width:calc(100% - 20px);background:#FFFFFF;color:var(--nq-negro);border-radius:999px;padding:5px 12px;font:500 12px/1.3 'Plus Jakarta Sans',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* preguntas */
body.l-navaja #faq{padding:0 0 clamp(80px,9vw,130px)}
body.l-navaja #faq .wrap{max-width:1440px;padding:0 clamp(16px,2.3vw,32px)}
body.l-navaja #faq .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 clamp(30px,5vw,80px);border-top:1px solid var(--nq-linea);padding-top:clamp(30px,3vw,44px);align-items:start}
body.l-navaja #faq h2{grid-column:1;grid-row:1/span 20}
body.l-navaja #faq details{grid-column:2;border:0;border-bottom:1px solid var(--nq-negro);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-navaja #faq details:first-of-type{border-top:1px solid var(--nq-negro)}
body.l-navaja #faq summary{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:19px 0;font:600 16px/1.4 'Plus Jakarta Sans',sans-serif;color:var(--nq-negro);cursor:pointer;list-style:none}
body.l-navaja #faq summary::-webkit-details-marker{display:none}
body.l-navaja #faq summary::after{content:"+";font:400 22px/1 'Plus Jakarta Sans',sans-serif;transition:transform .25s}
body.l-navaja #faq details[open] summary::after{transform:rotate(45deg)}
body.l-navaja #faq details p{margin:-6px 0 0;padding:0 0 20px;color:var(--nq-gris);font-size:14px;line-height:1.8}
/* contacto: pie negro */
.nq-contacto{background:var(--nq-negro);color:#FFFFFF;padding:clamp(60px,6vw,80px) 0 clamp(40px,4vw,56px)}
.nq-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(0,1.2fr);gap:36px 30px;align-items:start}
body.l-navaja .nq-col h3{font:400 12px/1.4 'Plus Jakarta Sans',sans-serif;letter-spacing:.3em;text-transform:uppercase;color:#FFFFFF;margin:0 0 26px}
.nq-col p{margin:0 0 10px;font-size:14px;line-height:1.9;overflow-wrap:anywhere}
.nq-col a:not(.nq-pil){color:#FFFFFF;text-decoration:none}
.nq-col a:not(.nq-pil):hover{text-decoration:underline}
.nq-col .nq-pil{margin-top:12px}
.nq-pie-logo{justify-self:end;color:#FFFFFF;text-decoration:none;min-width:0;max-width:100%}
.nq-pie-logo .nq-marca.con-logo{background:#FFFFFF;padding:8px 14px;border-radius:8px}
body.l-navaja .nq-pie{margin:0;padding:22px 0 90px;border:0;border-top:1px solid #2E2E2E;background:var(--nq-negro);color:#A5A5A5;text-align:left}
.nq-pie p{margin:0;font-size:12px;line-height:1.6}
body.l-navaja .nq-pie a:not(.pie-logo){background:none;border:0;padding:0;margin:0;min-height:0;color:inherit;text-decoration:underline}
body.l-navaja .wa{background:var(--nq-negro);box-shadow:0 0 0 1.5px #FFFFFF,0 8px 20px rgba(0,0,0,.3)}
@media (prefers-reduced-motion:reduce){.nq-sello-c,.nq-pista{animation:none}body.l-navaja main img,.nq-pil,.nq-fila i,.nq-menu summary span{transition:none}}
@media (max-width:900px){
  .nq-hero{grid-template-columns:minmax(0,1fr);padding-right:clamp(16px,2.3vw,32px)}
  .nq-hero-txt{padding-bottom:40px}
  .nq-scroll{display:none}
  .nq-hero-foto{max-width:560px;margin-right:calc(-1 * clamp(16px,2.3vw,32px))}
  .nq-cols{grid-template-columns:repeat(2,minmax(0,1fr))}
  .nq-pie-logo{justify-self:start}
  .nq-galeria,.nq-galeria.c3{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .nq-pil.chica{display:none}
  .nq-partida,body.l-navaja #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-navaja #faq h2{grid-row:auto;margin-bottom:26px}
  body.l-navaja #faq details{grid-column:1}
  .nq-horas li,.nq-horas li.h3{grid-template-columns:minmax(0,1.1fr) minmax(0,.6fr) 20px minmax(0,.6fr);font-size:13px}
  .nq-horas li:not(.h3){grid-template-columns:minmax(0,1.1fr) minmax(0,1.4fr)}
  .nq-cols{grid-template-columns:minmax(0,1fr)}
  .nq-banda{height:440px}
  .nq-contorno{min-height:46px;font-size:14px}
}
`;
