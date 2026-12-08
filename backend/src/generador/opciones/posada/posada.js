// Opción BZ "Posada" (8-dic-2026). Única referencia: mosshotel.com.au (hotel boutique en dos bodegas de piedra de 1830
// en Hobart, Tasmania).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Una sola familia geométrica (Jost): titulares de peso 300 en mayúsculas muy espaciadas (50 px, 0.2em), etiquetas
//    de 12 px espaciadas en verde claro (#92B8A1) y textos de 18 px ligeros. Colores: carbón (#231F20) en la barra, las
//    bandas oscuras y el pie; menta pálida (#EEF3EA) y blanco en las secciones; verde musgo (#3E5748) en botones y en
//    una banda. Botones rectos en mayúsculas espaciadas: verde lleno, contorno blanco, carbón.
// 2. Barra carbón: el logotipo serif condensado, el menú en mayúsculas espaciadas, el teléfono y el botón verde.
// 3. Portada: foto oscurecida a pantalla completa con la etiqueta de la dirección, el titular espaciado, un párrafo,
//    píldoras de contorno con íconos (Boutique hotel, 4.5★, Heritage listed) y dos botones.
// 4. Presentación en menta: etiqueta, titular y texto; a la derecha la foto con su nota ("NOTE 1.1 · 39 SALAMANCA
//    PLACE"). Bloque blanco con la dirección y coordenadas en verde, titular y foto.
// 5. Habitaciones en menta: tarjetas blancas con foto, etiqueta del edificio, nombre espaciado, texto, metros, precio y
//    "VIEW ROOM". Banda carbón con mosaico de fotos. Opiniones en tarjetas. Banda verde con foto ("Step outside…").
// 6. "Ready to book your stay?" en carbón con dos botones y el pie en columnas.
// Letra: Jost (la del modelo, en Google Fonts); el logotipo → Bodoni Moda.
// La marca hace el papel del verde musgo (botones, banda verde y etiquetas, aclarada); la menta se tiñe con ella.
//
// Técnica: CSS nativo; un script corto cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BZ = { titulos: 'Jost', cuerpo: 'Jost', ui: 'Jost', estilo: 'elegante' };
export const URL_FUENTES_BZ = 'https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,500&family=Jost:wght@300;400;500&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 951 514 2207 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const TEL = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M5.5 2l1.6 3.2-1.4 1.2a8 8 0 0 0 3.9 3.9l1.2-1.4L14 10.5V13a1 1 0 0 1-1 1A11 11 0 0 1 2 3a1 1 0 0 1 1-1z" fill="currentColor"/></svg>';
const ICONOS = [
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2 13V5h3v8M7 13V3h3v10M12 13V7h2v6M1 13h14" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 1.5l2 4.2 4.5.5-3.4 3 1 4.5L8 11.4l-4.1 2.3 1-4.5-3.4-3 4.5-.5z" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2 14V6l6-4 6 4v8M6 14v-4h4v4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
];

/** Portada: foto oscurecida, la etiqueta, el titular espaciado (h1), el párrafo, las píldoras y dos botones. */
export function portadaPosada({ etiqueta, titular, subtitulo, pildoras, foto, img, enPortada, wa, cta, otro }) {
  if (foto?.url) enPortada.add(foto.url);
  const pils = pildoras.slice(0, 3).map((t, k) => `<li>${ICONOS[k % 3]}<span>${esc(t)}</span></li>`).join('');
  return `<section class="po-hero${foto?.url ? '' : ' sin-foto'}" id="inicio">${foto?.url ? `<figure class="po-hero-foto">${img(foto, { eager: true })}</figure>` : ''}<div class="po-in"><div class="po-hero-txt">${etiqueta ? `<p class="po-eti claro">${esc(etiqueta)}</p>` : ''}<h1>${esc(titular)}</h1>${subtitulo ? `<p class="po-hero-p">${esc(subtitulo)}</p>` : ''}${pils ? `<ul class="po-pils">${pils}</ul>` : ''}<p class="po-bots">${otro ? `<a class="po-boton verde" href="${esc(otro.href)}">${esc(otro.texto)}</a>` : ''}<a class="po-boton contorno"${wa}>${esc(cta)}</a></p></div></div></section>`;
}

/** Presentación en menta: etiqueta, titular y primer párrafo; debajo, el resto del texto y la foto con su nota. Luego el
 *  bloque blanco con la dirección en verde, el segundo titular y la segunda foto (si hay). */
export function sobrePosada({ etiqueta, titulo, texto, foto, foto2, img, nota, direccion, titulo2, faq }) {
  if (!texto) return '';
  const ps = String(texto).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const [p1, ...resto] = ps;
  const segundo = foto2 && resto.length >= 2 ? resto.pop() : '';
  const fig = (f, n) => `<figure class="po-nota">${img(f)}<figcaption>${esc(n)}</figcaption></figure>`;
  const bloque2 = segundo ? `<div class="po-sobre2"><div class="po-in po-dos"><div>${direccion ? `<p class="po-dir">${esc(direccion)}</p>` : ''}<h2 class="po-tit">${esc(titulo2)}</h2><p class="po-p">${esc(segundo)}</p></div>${fig(foto2, `${nota.replace('1.1', '2.1')}`)}</div></div>` : '';
  return `<section class="po-sobre" id="sobre"><div class="po-menta"><div class="po-in"><p class="po-eti">${esc(etiqueta)}</p><h2 class="po-tit">${esc(titulo)}</h2><p class="po-p po-ancho">${esc(p1)}</p><div class="po-dos${foto ? '' : ' sin-foto'}"><div>${resto.length ? parrafosHTML(resto.join('\n\n'), 'po-p') : ''}${faq ? `<p><a class="po-boton carbon" href="#faq">${esc(faq)}</a></p>` : ''}</div>${foto ? fig(foto, nota) : ''}</div></div></div>${bloque2}</section>`;
}

/** Habitaciones en menta: tarjetas blancas con foto (si alcanzan), etiqueta, nombre espaciado, texto, precio y botón. */
export function serviciosPosada({ etiqueta, titulo, texto, grupos, fotos, img, waFoto, precios, lugar, wa, cta }) {
  if (!grupos.length) return '';
  const tjs = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const f = fotos[k];
    return `<li>${f ? `<figure>${img(f)}</figure>` : ''}<div class="po-tj-txt">${lugar ? `<p class="po-eti verde">${esc(lugar)}</p>` : ''}<h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}<div class="po-tj-pie">${precio ? `<span>${esc(precio)}</span>` : '<span></span>'}<a class="po-boton linea"${waFoto({ nombre: g.nombre })}>Preguntar</a></div></div></li>`;
  }).join('');
  return `<section class="po-sv" id="servicios"><div class="po-in"><p class="po-eti">${esc(etiqueta)}</p><h2 class="po-tit">${esc(titulo)}</h2>${texto ? `<p class="po-p po-ancho">${esc(texto)}</p>` : ''}<ul class="po-tjs n${grupos.length === 4 ? 4 : Math.min(grupos.length, 3)}${fotos.length ? '' : ' sin-foto'}">${tjs}</ul><p class="po-centro"><a class="po-boton carbon"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Galería en la banda carbón: etiqueta, titular, texto y el mosaico de fotos pegadas. */
export function trabajoPosada({ etiqueta, titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const cols = n <= 5 ? n : [5, 4, 6].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return `<section class="po-trabajo" id="trabajo"><div class="po-in"><p class="po-eti">${esc(etiqueta)}</p><h2 class="po-tit">${esc(titulo)}</h2>${texto ? `<p class="po-p po-ancho">${esc(texto)}</p>` : ''}<div class="po-mosaico c${cols}">${fotos.map((x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Opiniones en menta: etiqueta, titular y tarjetas blancas con la cita y el nombre en mayúsculas chicas. */
export function resenasPosada({ etiqueta, titulo, testimonios, capturas, img, lugar }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="po-op"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Huésped')}${lugar ? ` · ${esc(lugar)}` : ''}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="po-op po-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="po-res" id="resenas"><div class="po-in"><p class="po-eti">${esc(etiqueta)}</p><h2 class="po-tit">${esc(titulo)}</h2><div class="po-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Proceso (cómo reservar) en carbón: columnas con el número espaciado. */
export function procesoPosada({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="po-eti">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="po-proceso" id="proceso"><div class="po-in"><h2 class="po-tit">${esc(titulo)}</h2><ol class="po-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Banda verde con la foto a la derecha: etiqueta, titular, texto y el botón para llegar. */
export function alrededorPosada({ etiqueta, titulo, texto, foto, img, mapa }) {
  if (!titulo) return '';
  return `<section class="po-verde"><div class="po-in po-dos${foto ? '' : ' sin-foto'}"><div><p class="po-eti">${esc(etiqueta)}</p><h2 class="po-tit">${esc(titulo)}</h2>${texto ? `<p class="po-p">${esc(texto)}</p>` : ''}${mapa ? `<p><a class="po-boton contorno chico" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a></p>` : ''}</div>${foto ? `<figure>${img(foto)}</figure>` : ''}</div></section>`;
}

/** Cierre (con id de contacto): "¿Listo para reservar?" con dos botones y el pie en columnas. */
export function contactoPosada({ titulo, pregunta, nombre, dir, horario, tel, wa, email, cta, otro, redes, mapa }) {
  const col = (t, xs) => (xs.length ? `<div><h3>${esc(t)}</h3>${xs.join('')}</div>` : '');
  const datos = [dir ? `<p><a href="${esc(mapa)}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '', tel ? `<p><a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '', horario ? `<p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''].filter(Boolean);
  return `<section class="po-contacto" id="contacto"><div class="po-in po-cta"><div><h2 class="po-tit">${esc(pregunta)}</h2><p class="po-p">${esc(titulo)}${tel ? `. O llámanos al <b>${esc(telefono(tel))}</b>` : ''}</p></div><p class="po-bots"><a class="po-boton verde"${wa}>${esc(cta)}</a>${otro ? `<a class="po-boton contorno" href="${esc(otro.href)}">${esc(otro.texto)}</a>` : ''}</p></div><div class="po-in po-cols">${col(nombre, datos)}<div><h3>Explora</h3><nav class="po-pie-nav" aria-label="Secciones"></nav></div>${col('Síguenos', redes.map(([n, u]) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></p>`))}</div></section>`;
}

/** Barra carbón: el logotipo, el menú espaciado, el teléfono y el botón verde; en celular, tres rayas y menú grande. */
export function barraPosada({ nombre, logoHTML, navs, tel, wa, cta }) {
  const logo = /<img/.test(logoHTML || '') ? `<span class="po-logo-img">${logoHTML}</span>` : `<b>${esc(nombre)}</b>`;
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra po-barra"><div class="po-in po-barra-in"><a class="po-logo" href="#inicio">${logo}</a><nav class="po-nav">${links}${tel ? `<a class="po-tel"${wa}>${TEL}${esc(telefono(tel))}</a>` : ''}</nav><a class="po-boton verde chico po-barra-b"${wa}>${esc(cta)}</a><details class="po-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="po-panel"><a href="#inicio">Inicio</a>${links}<a class="po-boton verde" ${wa.trim()}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_POSADA = `<script>(()=>{const m=document.querySelector('.po-menu');if(!m)return;m.querySelectorAll('.po-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarPosada(html, o) {
  const pie = [['inicio', 'Inicio'], ...o.navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraPosada(o))
    .replace('<nav class="po-pie-nav" aria-label="Secciones"></nav>', () => `<nav class="po-pie-nav" aria-label="Secciones">${pie}</nav>`)
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="po-pie"><div class="po-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_POSADA = `
body.l-posada{--po-carbon:#231F20;--po-verde:var(--p);--po-verde-claro:var(--banda);--po-menta:color-mix(in srgb,var(--p) 9%,#F6F8F3);--po-texto:#3A3536;background:#FFFFFF;color:var(--po-texto);font-family:'Jost',system-ui,sans-serif;font-weight:300;font-size:16px;line-height:1.7}
body.l-posada h1,body.l-posada h2,body.l-posada h3{font-family:'Jost',system-ui,sans-serif;font-weight:300;text-transform:uppercase;letter-spacing:.2em;color:var(--po-carbon);line-height:1.2}
body.l-posada img,body.l-posada figure{border-radius:0}
.po-in{max-width:1300px;margin:0 auto;padding:0 clamp(16px,5vw,72px)}
.po-centro{text-align:center;margin:clamp(30px,3vw,46px) 0 0}
.po-eti{font:400 12px/1.5 'Jost',sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--po-verde-claro);margin:0 0 14px}
.po-eti.verde{color:var(--po-verde);letter-spacing:.2em}
body.l-posada .po-tit{font-size:clamp(28px,3.45vw,50px);margin:0 0 20px;max-width:24em;overflow-wrap:break-word}
.po-p{font:300 clamp(16px,1.25vw,18px)/1.75 'Jost',sans-serif;margin:0 0 1em;color:var(--po-texto)}
.po-ancho{max-width:36em}
.po-boton{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:46px;padding:12px 30px;font:400 13px/1.2 'Jost',sans-serif;letter-spacing:.2em;text-transform:uppercase;text-decoration:none!important;border:1px solid transparent;transition:background-color .25s,color .25s,border-color .25s}
.po-boton.chico{min-height:34px;padding:8px 16px;font-size:12px}
.po-boton.verde{background:var(--po-verde);color:#FFFFFF!important}
.po-boton.verde:hover{background:color-mix(in srgb,var(--po-verde) 80%,#000)}
.po-boton.contorno{border-color:rgba(255,255,255,.7);color:#FFFFFF!important}
.po-boton.contorno:hover{background:rgba(255,255,255,.1)}
.po-boton.carbon{background:var(--po-carbon);color:#FFFFFF!important}
.po-boton.carbon:hover{background:#000}
.po-boton.linea{min-height:34px;padding:7px 16px;font-size:12px;border-color:var(--po-carbon);color:var(--po-carbon)!important}
.po-boton.linea:hover{background:var(--po-carbon);color:#FFFFFF!important}
.po-bots{display:flex;flex-wrap:wrap;gap:10px;margin:0}
.po-dos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:start}
.po-dos.sin-foto{grid-template-columns:minmax(0,1fr)}
/* barra */
body.l-posada .po-barra{position:sticky;top:0;z-index:50;background:var(--po-carbon);backdrop-filter:none;border:0;box-shadow:none}
.po-barra-in{display:flex;align-items:center;gap:22px;height:60px}
.po-logo{flex:0 0 auto;max-width:45%;min-width:0;color:#FFFFFF;text-decoration:none;margin-right:auto}
.po-logo b{display:block;font:500 clamp(24px,2.1vw,30px)/1 'Bodoni Moda',Georgia,serif;letter-spacing:-.06em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.po-logo-img .logo{height:40px;width:auto;max-width:180px}
body.l-posada .po-barra .po-nav{display:flex;align-items:center;gap:clamp(16px,2vw,30px)}
body.l-posada .po-nav a{font:400 12px/1 'Jost',sans-serif;letter-spacing:.3em;text-transform:uppercase;color:rgba(255,255,255,.85);text-decoration:none;white-space:nowrap}
body.l-posada .po-nav a:hover{color:#FFFFFF}
body.l-posada .po-nav .po-tel{display:inline-flex;align-items:center;gap:6px;font-size:14px;letter-spacing:.05em;text-transform:none}
body.l-posada .po-menu{display:none;position:static;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.po-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 11px}
.po-menu summary::-webkit-details-marker{display:none}
body.l-posada .po-menu summary::after{display:none}
.po-menu summary span{display:block;height:1px;background:#FFFFFF;transition:transform .25s,opacity .25s}
.po-menu[open] summary span:nth-child(1){transform:translateY(6px) rotate(45deg)}
.po-menu[open] summary span:nth-child(2){opacity:0}
.po-menu[open] summary span:nth-child(3){transform:translateY(-6px) rotate(-45deg)}
body.l-posada .po-barra .po-panel{position:absolute;left:0;right:0;top:100%;height:calc(100vh - 60px);overflow-y:auto;background:var(--po-carbon);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:30px 16px}
body.l-posada .po-panel a:not(.po-boton){font:300 clamp(24px,6vw,31px)/1.3 'Jost',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#FFFFFF;text-decoration:none;padding:6px 0;text-align:center}
.po-panel .po-boton{margin-top:20px}
/* portada */
.po-hero{position:relative;min-height:calc(100vh - 60px);display:flex;align-items:center;color:#FFFFFF;background:var(--po-carbon);overflow:hidden}
body.l-posada .po-hero-foto{position:absolute;inset:0;margin:0}
.po-hero-foto img{width:100%;height:100%;object-fit:cover}
.po-hero-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,16,15,.72),rgba(20,16,15,.45) 60%,rgba(20,16,15,.3))}
.po-hero .po-in{position:relative;width:100%;padding-top:70px;padding-bottom:70px}
.po-hero-txt{max-width:640px;margin-left:clamp(0px,10vw,150px)}
.po-eti.claro{color:#BBC4BF}
body.l-posada .po-hero h1{font-size:clamp(28px,3.05vw,44px);letter-spacing:.2em;color:#FFFFFF;margin:0 0 18px}
.po-hero-p{font:300 clamp(17px,1.65vw,24px)/1.45 'Jost',sans-serif;letter-spacing:.03em;color:#D8E0DB;margin:0 0 26px}
.po-pils{list-style:none;margin:0 0 34px;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.po-pils li{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid rgba(255,255,255,.35);border-radius:30px;background:rgba(255,255,255,.06);font:400 11px/1.3 'Jost',sans-serif;letter-spacing:.22em;text-transform:uppercase;color:#FFFFFF}
.po-hero .po-boton{min-width:200px}
/* presentación */
.po-menta{background:var(--po-menta);padding:clamp(60px,7vw,110px) 0}
.po-sobre .po-dos{margin-top:clamp(40px,5vw,70px)}
.po-nota{margin:0}
.po-nota img{width:100%;aspect-ratio:4/3;object-fit:cover}
.po-nota figcaption{font:400 11px/1.4 'Jost',sans-serif;letter-spacing:.25em;text-transform:uppercase;color:var(--po-verde-claro);padding-top:8px}
.po-sobre2{padding:clamp(60px,7vw,110px) 0}
.po-dir{font:400 clamp(14px,1.25vw,18px)/1.5 'Jost',sans-serif;letter-spacing:.3em;text-transform:uppercase;color:var(--po-verde);margin:0 0 20px}
.po-sobre2 .po-tit{max-width:12em}
/* habitaciones */
.po-sv{background:var(--po-menta);padding:clamp(60px,7vw,110px) 0}
.po-tjs{list-style:none;margin:clamp(36px,4vw,56px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.po-tjs.n1{grid-template-columns:minmax(0,1fr);max-width:440px}.po-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.po-tjs.n4{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.po-tjs li{background:#FFFFFF;display:flex;flex-direction:column}
body.l-posada .po-tjs figure{margin:0;overflow:hidden}
.po-tjs img{width:100%;aspect-ratio:4/3;object-fit:cover}
.po-tj-txt{padding:22px 20px 20px;display:flex;flex-direction:column;flex:1 1 auto}
body.l-posada .po-tjs h3{font-size:clamp(22px,2.15vw,31px);letter-spacing:.1em;margin:0 0 12px}
.po-tj-txt>p:not(.po-eti){font:300 15px/1.65 'Jost',sans-serif;margin:0 0 18px}
.po-tj-pie{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:14px;border-top:1px solid #E3E6E1}
.po-tj-pie span{font:400 14px/1.3 'Jost',sans-serif;letter-spacing:.05em;color:var(--po-carbon)}
/* galería */
.po-trabajo{background:var(--po-carbon);padding:clamp(60px,7vw,110px) 0}
body.l-posada .po-trabajo .po-tit{color:#FFFFFF}
.po-trabajo .po-p{color:#C9C4C2}
.po-mosaico{display:flex;flex-wrap:wrap;gap:4px;margin-top:clamp(30px,3vw,46px)}
.po-mosaico figure{position:relative;margin:0;flex:1 1 calc(20% - 4px);min-width:0;overflow:hidden}
.po-mosaico.c4 figure{flex-basis:calc(25% - 4px)}.po-mosaico.c6 figure{flex-basis:calc(16.66% - 4px)}.po-mosaico.c3 figure{flex-basis:calc(33.33% - 4px)}.po-mosaico.c2 figure{flex-basis:calc(50% - 4px)}.po-mosaico.c1 figure{flex-basis:100%}
.po-mosaico a{display:block}
.po-mosaico img{width:100%;height:clamp(150px,13vw,190px);object-fit:cover;transition:transform .7s}
.po-mosaico a:hover img{transform:scale(1.05)}
.po-mosaico figcaption{position:absolute;left:8px;bottom:8px;background:rgba(35,31,32,.8);color:#FFFFFF;font:400 10.5px/1.3 'Jost',sans-serif;letter-spacing:.2em;text-transform:uppercase;padding:5px 9px;max-width:calc(100% - 16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* opiniones */
.po-res{background:var(--po-menta);padding:clamp(60px,7vw,110px) 0}
.po-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:clamp(30px,3vw,46px)}
.po-ops.n1{grid-template-columns:minmax(0,1fr);max-width:640px}.po-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-posada .po-op{margin:0;background:#FFFFFF;border:0;border-radius:0;box-shadow:none;padding:24px 22px}
body.l-posada .po-op p{font:300 16px/1.7 'Jost',sans-serif;color:var(--po-texto);margin:0 0 16px}
body.l-posada .po-op cite{font:400 11px/1.4 'Jost',sans-serif;font-style:normal;letter-spacing:.22em;text-transform:uppercase;color:#7B7577}
.po-cap img{width:100%;height:auto}
/* proceso */
.po-proceso{background:var(--po-carbon);padding:clamp(60px,7vw,110px) 0}
body.l-posada .po-proceso .po-tit{color:#FFFFFF}
.po-pasos{list-style:none;margin:clamp(30px,3vw,46px) 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px}
.po-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.po-pasos li{border-top:1px solid rgba(255,255,255,.18);padding-top:18px}
body.l-posada .po-pasos h3{font-size:18px;letter-spacing:.2em;color:#FFFFFF;margin:0 0 10px}
.po-pasos p{font:300 15px/1.65 'Jost',sans-serif;color:#C9C4C2;margin:0}
/* banda verde */
.po-verde{background:var(--po-verde);padding:clamp(60px,7vw,100px) 0;color:#FFFFFF}
body.l-posada .po-verde .po-tit{color:#FFFFFF;max-width:12em}
.po-verde .po-p{color:rgba(255,255,255,.85)}
.po-verde .po-eti{color:rgba(255,255,255,.7)}
.po-verde .po-dos{align-items:center}
body.l-posada .po-verde figure{margin:0}
.po-verde img{width:100%;aspect-ratio:4/3;object-fit:cover}
/* preguntas */
body.l-posada #faq{padding:clamp(60px,7vw,110px) 0}
body.l-posada #faq .wrap{max-width:1300px;padding:0 clamp(16px,5vw,72px)}
body.l-posada #faq h2{font-size:clamp(28px,3.45vw,50px);letter-spacing:.2em;margin:0 0 30px}
body.l-posada #faq details{border:0;border-bottom:1px solid #E3E6E1;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-posada #faq details:first-of-type{border-top:1px solid #E3E6E1}
body.l-posada #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:center;padding:18px 0;font:400 14px/1.5 'Jost',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--po-carbon);cursor:pointer;list-style:none}
body.l-posada #faq summary::-webkit-details-marker{display:none}
body.l-posada #faq summary::after{content:"+";font:300 22px/1 'Jost',sans-serif;color:var(--po-verde);transition:transform .25s}
body.l-posada #faq details[open] summary::after{transform:rotate(45deg)}
body.l-posada #faq details p{font:300 16px/1.7 'Jost',sans-serif;color:var(--po-texto);margin:0;padding:0 0 20px;max-width:46em}
/* equipo y video */
body.l-posada .g-eq{margin-bottom:60px}
/* cierre y pie */
.po-contacto{background:var(--po-carbon);color:#C9C4C2;padding:clamp(60px,6vw,90px) 0 0}
.po-cta{display:flex;justify-content:space-between;align-items:center;gap:30px;flex-wrap:wrap;padding-bottom:clamp(50px,5vw,80px);border-bottom:1px solid rgba(255,255,255,.12)}
body.l-posada .po-cta .po-tit{color:#FFFFFF;font-size:clamp(26px,2.4vw,34px);margin-bottom:10px}
.po-cta .po-p{color:#C9C4C2;font-size:15px;margin:0}
.po-cta .po-p b{color:#FFFFFF;font-weight:500}
.po-cols{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(2,minmax(0,1fr));gap:30px;padding-top:clamp(40px,4vw,60px);padding-bottom:30px}
body.l-posada .po-cols h3{font:400 11px/1.4 'Jost',sans-serif;letter-spacing:.3em;color:#FFFFFF;margin:0 0 16px}
.po-cols p{font:300 13.5px/1.6 'Jost',sans-serif;margin:0 0 8px;overflow-wrap:anywhere}
.po-cols a{color:#C9C4C2;text-decoration:none}
.po-cols a:hover{color:#FFFFFF}
.po-pie-nav{display:flex;flex-direction:column;gap:6px}
body.l-posada .po-pie-nav a{font:300 13.5px/1.5 'Jost',sans-serif}
body.l-posada .po-pie{margin:0;border:0;background:var(--po-carbon);color:#8D8789;padding:18px 0 90px;text-align:center;border-top:1px solid rgba(255,255,255,.08)}
.po-pie p{margin:0;font:300 12px/1.5 'Jost',sans-serif}
body.l-posada .po-pie a:not(.pie-logo){background:none;border:0;padding:0;min-height:0;margin:0;color:inherit;text-decoration:underline}
body.l-posada .wa{background:var(--po-verde)}
@media (prefers-reduced-motion:reduce){.po-boton,.po-mosaico img,.po-menu summary span,body.l-posada #faq summary::after{transition:none}}
@media (max-width:1240px){
  body.l-posada .po-barra .po-nav{display:none}
  body.l-posada .po-menu{display:block}
}
@media (max-width:1100px){
  .po-hero-txt{margin-left:0}
  .po-tjs,.po-tjs.n4,.po-ops{grid-template-columns:repeat(2,minmax(0,1fr))}
  .po-mosaico.c5 figure,.po-mosaico.c6 figure{flex-basis:calc(33.33% - 4px)}
}
@media (max-width:760px){
  .po-barra-b{display:none}
  .po-logo{max-width:calc(100% - 60px)}
  .po-dos,.po-tjs,.po-tjs.n2,.po-tjs.n4,.po-ops,.po-ops.n2,.po-pasos,.po-pasos.n4,.po-cols{grid-template-columns:minmax(0,1fr)}
  .po-hero .po-boton{min-width:0;flex:1 1 auto;white-space:normal}
  .po-mosaico figure,.po-mosaico.c4 figure,.po-mosaico.c5 figure,.po-mosaico.c6 figure,.po-mosaico.c3 figure{flex-basis:calc(50% - 4px)}
  .po-mosaico img{height:130px}
}
`;
