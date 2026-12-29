// Opción BN "Diván" (8-dic-2026). Única referencia: nicholassamstag.com (psicoterapeuta y psicoanalista en Nueva York).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Blanco y negro con una grotesca limpia (BDO Grotesk) en titulares grandes de peso normal, texto gris, botones
//    negros rectangulares y tarjetas gris piedra (#EDEDE8); un solo color fuerte: el rojo vino de la tarjeta de opinión.
// 2. Barra blanca: el nombre en letra con remates y la profesión diminuta debajo; a la derecha "Explore •" (abre el
//    menú) y el botón negro "Book an introduction".
// 3. Portada: etiqueta gris chica, titular de 51 px, texto gris y botón negro; a la derecha la foto del terapeuta con una
//    píldora de vidrio esmerilado ("Watch introduction").
// 4. Una frase enorme (40 px) que presenta al terapeuta y una foto panorámica del consultorio con una tarjeta negra
//    encimada al centro ("Background").
// 5. "Dismantle your defenses…": titular, texto y tarjetas gris piedra con una figura geométrica gris y el servicio.
// 6. Opinión en una tarjeta enorme rojo vino: iniciales y ciudad arriba, la cita grande abajo y flechas.
// 7. Dos fotos grandes con una etiqueta de vidrio y flecha ("Explore writing", "The podcast").
// 8. Tarjeta negra con la invitación y dos botones; preguntas con la categoría a la izquierda y cajas gris piedra con
//    "+"; artículos con dibujos de línea; pie negro en columnas.
// Letra: BDO Grotesk → Inter Tight; el nombre del logotipo → Libre Caslon Text.
//
// Técnica: CSS nativo; un script corto cierra el menú y mueve el carrusel de opiniones con sus flechas.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BN = { titulos: 'Inter Tight', cuerpo: 'Inter Tight', ui: 'Inter Tight', estilo: 'minimalista' };
export const URL_FUENTES_BN = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&family=Libre+Caslon+Text:wght@700&display=swap';

/** Teléfono legible: los últimos 10 dígitos como (999) 218 7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `(${x.slice(0, 3)}) ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Primera oración del texto, tal como viene (sin cortar en "Dr.", "Lic." y otras abreviaturas). Vacío si el primer
 *  párrafo no termina en punto antes de 260 caracteres. */
export function primeraOracion(texto) {
  const t = String(texto || '').trim();
  const re = /[.!?](?=\s+[¿¡"“(]?[A-ZÁÉÍÓÚÑ])|[.!?]$|[.!?](?=\n)/g;
  let m;
  while ((m = re.exec(t))) {
    const antes = t.slice(0, m.index);
    if (/(^|\s)(Dr|Dra|Lic|Ing|Arq|Sr|Sra|Srta|Mtro|Mtra|Prof|C|No|Av|Col)$/i.test(antes)) continue;
    const o = t.slice(0, m.index + 1);
    return o.length <= 260 && !o.includes('\n\n') ? o : '';
  }
  return t.length <= 260 && !t.includes('\n') ? t : '';
}

/** Iniciales de un nombre ("Mariana G." → "M.G."). */
export function iniciales(nombre) {
  const ps = String(nombre || '').replace(/[,(].*$/, '').trim().split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2);
  return ps.map((p) => `${p.charAt(0).toUpperCase()}.`).join('');
}

// Figuras geométricas grises de las tarjetas (como las del modelo: círculos cortados, rombo en cuadro, flechas).
const FIGURAS = [
  '<path d="M20 10h40a20 20 0 0 1 0 40H20a20 20 0 0 1 0-40zM20 50h40a20 20 0 0 1 0 40H20a20 20 0 0 1 0-40z"/>',
  '<path d="M10 10h80v80H10z M50 22L78 50 50 78 22 50z" fill-rule="evenodd"/>',
  '<path d="M10 14l20 18 20-18v24L30 56 10 38zM50 14l20 18 20-18v24L70 56 50 38zM10 52l20 18 20-18v24L30 94 10 76zM50 52l20 18 20-18v24L70 94 50 76z"/>',
  '<path d="M50 8a42 42 0 1 1 0 84 42 42 0 0 1 0-84zm0 20a22 22 0 1 0 0 44 22 22 0 0 0 0-44z" fill-rule="evenodd"/>',
  '<path d="M8 90L50 10l42 80zM50 46L30 84h40z" fill-rule="evenodd"/>',
  '<path d="M10 10h36v36H10zM54 54h36v36H54zM54 10a18 18 0 1 1 0 36zM46 54a18 18 0 1 0 0 36z"/>',
];
const figura = (k) => `<svg class="dv-figura" viewBox="0 0 100 100" aria-hidden="true">${FIGURAS[k % FIGURAS.length]}</svg>`;
const FLECHA = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const PIN = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M8 15s4.5-4.5 4.5-8a4.5 4.5 0 0 0-9 0c0 3.5 4.5 8 4.5 8z" fill="currentColor"/></svg>';

/** Portada: etiqueta, titular, texto gris y botón negro; a la derecha la foto con su píldora de vidrio. */
export function portadaDivan({ etiqueta, titular, subtitulo, foto, img, enPortada, wa, cta, pildora }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="dv-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="dv-in"><div class="dv-hero-txt">${etiqueta ? `<p class="dv-tag">${esc(etiqueta)}</p>` : ''}<h1>${esc(titular)}</h1>${subtitulo ? `<p class="dv-gris">${esc(subtitulo)}</p>` : ''}<a class="dv-boton"${wa}>${esc(cta)}</a></div>${foto?.url ? `<figure class="dv-hero-foto">${img(foto, { eager: true })}${pildora ? `<a class="dv-vidrio" href="${esc(pildora.href)}">${pildora.href === '#contacto' ? PIN : ''}<span>${esc(pildora.texto)}</span>${pildora.href === '#contacto' ? '' : FLECHA}</a>` : ''}</figure>` : ''}</div></section>`;
}

/** La frase enorme que presenta y la foto panorámica con la tarjeta negra encimada (el resto del texto). */
export function sobreDivan({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  const primera = primeraOracion(texto);
  const corta = primera && primera.length <= 220;
  const resto = corta ? String(texto).trim().slice(primera.length).trim() : texto;
  const tarjeta = resto || firma ? `<div class="dv-negra"><h3>${esc(titulo)}</h3>${firma ? `<p class="dv-firma">${esc(firma)}</p>` : ''}${resto ? parrafosHTML(resto, 'dv-p') : ''}</div>` : '';
  const pano = foto || tarjeta ? `<div class="dv-pano${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto)}</figure>` : ''}${tarjeta}</div>` : '';
  return `<section class="dv-sobre" id="sobre"><div class="dv-in">${corta ? `<h2 class="dv-enorme">${esc(primera)}</h2>` : `<h2 class="dv-enorme">${esc(titulo)}</h2>`}${pano}</div></section>`;
}

/** Servicios: titular, texto y tarjetas gris piedra con la figura geométrica arriba y el servicio abajo. */
export function serviciosDivan({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><div class="dv-fig-caja">${figura(k)}</div><div class="dv-tj-txt"><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}<p class="dv-mas">${precio ? `<b>${esc(precio)}</b>` : ''}<a${waFoto({ nombre: g.nombre })}>Preguntar ${FLECHA}</a></p></div></li>`;
  }).join('');
  return `<section class="dv-sv" id="servicios"><div class="dv-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="dv-intro">${esc(texto)}</p>` : ''}<ul class="dv-tjs n${Math.min(grupos.length, 3)}">${lis}</ul></div></section>`;
}

/** Opiniones: tarjetas enormes del color de la marca (iniciales y ciudad arriba, la cita abajo) en carrusel con flechas. */
export function resenasDivan({ titulo, testimonios, capturas, img, ciudad }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="dv-op"><p class="dv-quien"><b>${esc(iniciales(x.nombre) || 'Paciente')}</b>${ciudad ? `<span>${esc(ciudad)}</span>` : ''}</p><p class="dv-cita">&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Paciente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="dv-op dv-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  const flechas = n > 1 ? `<div class="dv-flechas"><button type="button" class="dv-fl" data-dir="-1" aria-label="Anterior">${FLECHA}</button><button type="button" class="dv-fl" data-dir="1" aria-label="Siguiente">${FLECHA}</button></div>` : '';
  return `<section class="dv-res" id="resenas"><div class="dv-in"><h2 class="dv-sr">${esc(titulo)}</h2><div class="dv-carrusel"><div class="dv-pista" tabindex="0">${tjs}${caps}</div>${flechas}</div></div></section>`;
}

/** Galería: fotos grandes de dos en dos con una etiqueta de vidrio y flecha. */
export function trabajoDivan({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}${x.tipo === 'foto_producto' && x.nombre ? `<span class="dv-vidrio grande"><span>${esc(x.nombre)}</span>${FLECHA}</span>` : ''}</a></figure>`;
  return `<section class="dv-trabajo" id="trabajo"><div class="dv-in"><h2>${esc(titulo)}</h2><div class="dv-galeria${fotos.length === 1 ? ' n1' : ''}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Proceso: columnas con el número en una caja gris piedra, el paso y el texto gris (como los artículos del modelo). */
export function procesoDivan({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="dv-num" aria-hidden="true">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="dv-proceso" id="proceso"><div class="dv-in"><h2>${esc(titulo)}</h2><ol class="dv-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Tarjeta negra con la invitación y dos botones. */
export function llamadoDivan({ texto, wa, cta, otro }) {
  return `<div class="dv-in dv-llamado-caja"><div class="dv-llamado"><p>${esc(texto)}</p><p class="dv-bots"><a class="dv-boton gris"${wa}>${esc(cta)}</a>${otro ? `<a class="dv-boton linea" href="${esc(otro.href)}">${esc(otro.texto)}</a>` : ''}</p></div></div>`;
}

/** Pie negro (con id de contacto): dirección y horario, teléfono y correo, ligas rápidas y el botón. */
export function contactoDivan({ titulo, dir, horario, tel, wa, email, navs, cta, nombre, giro }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  return `<section class="dv-contacto" id="contacto"><div class="dv-in"><div class="dv-ct-marca"><h2>${esc(titulo)}</h2><p class="dv-nombre">${esc(nombre)}</p>${giro ? `<p class="dv-gris">${esc(giro)}</p>` : ''}</div><div>${dir ? `<h3>Dirección</h3><p>${esc(dir)}</p><p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a></p>` : ''}${horario ? `<h3>Horario</h3><p>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''}</div><div>${tel ? `<h3>Teléfono</h3><p><a${wa}>${esc(telefono(tel))}</a></p>` : ''}${email ? `<h3>Correo</h3><p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}<p><a class="dv-boton gris"${wa}>${esc(cta)}</a></p></div><nav><h3>Ligas rápidas</h3>${navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav></div></section>`;
}

/** Logotipo: el del cliente, o el nombre con remates y la profesión diminuta debajo. */
export function marcaDivan({ logoHTML, nombre, giro }) {
  if (/<img/.test(logoHTML || '')) return `<span class="dv-marca con-logo">${logoHTML}</span>`;
  return `<span class="dv-marca"><b>${esc(nombre)}</b>${giro ? `<small>${esc(giro)}</small>` : ''}</span>`;
}

/** Barra blanca: logotipo; "Explorar •" abre el menú (en celular, tres rayas) y el botón negro. */
export function barraDivan({ marca, navs, wa, cta }) {
  const links = [['inicio', 'Inicio'], ...navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra dv-barra"><div class="in"><a class="dv-logo" href="#inicio">${marca}</a><div class="dv-acc"><details class="dv-menu"><summary><span class="dv-explorar">Explorar <i aria-hidden="true">•</i></span><span class="dv-rayas" aria-label="Menú"><span></span><span></span><span></span></span></summary><nav class="dv-panel">${links}<a class="dv-boton" ${wa.trim()}>${esc(cta)}</a></nav></details><a class="dv-boton dv-barra-b"${wa}>${esc(cta)}</a></div></div></header>`;
}

export const JS_DIVAN = `<script>(()=>{const m=document.querySelector('.dv-menu');if(m){m.querySelectorAll('.dv-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})}
document.querySelectorAll('.dv-carrusel').forEach(c=>{const p=c.querySelector('.dv-pista');c.querySelectorAll('.dv-fl').forEach(b=>b.addEventListener('click',()=>{const w=p.clientWidth;const k=Math.round(p.scrollLeft/w)+(+b.dataset.dir);const n=p.children.length;p.scrollTo({left:((k+n)%n)*w,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}))})})();</script>`;

export function retocarDivan(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraDivan(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="dv-pie"><div class="dv-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_DIVAN = `
body.l-divan{--dv-marca:var(--p);--dv-piedra:#EDEDE8;--dv-gris:#6B6B66;--dv-negro:#0A0A0A;background:#FFFFFF;color:var(--dv-negro);font-family:'Inter Tight',system-ui,sans-serif;font-size:16px}
body.l-divan h1,body.l-divan h2,body.l-divan h3{font-family:'Inter Tight',system-ui,sans-serif;font-weight:400;letter-spacing:-.02em;text-transform:none;color:var(--dv-negro)}
body.l-divan img,body.l-divan figure{border-radius:0}
.dv-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,1.2vw,18px)}
.dv-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.dv-gris{font:400 15px/1.5 'Inter Tight',sans-serif;color:var(--dv-gris);margin:0 0 30px;max-width:38em}
.dv-p{font:400 14px/1.55 'Inter Tight',sans-serif;margin:0 0 14px}
.dv-boton{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:10px 26px;background:var(--dv-negro);color:#FFFFFF!important;font:400 14px/1.2 'Inter Tight',sans-serif;text-decoration:none!important;border-radius:2px;transition:background-color .2s}
.dv-boton:hover{background:#333333}
.dv-boton.gris{background:#3A3A38}
.dv-boton.gris:hover{background:#55554F}
.dv-boton.linea{background:transparent;border:1px solid rgba(255,255,255,.55)}
.dv-boton.linea:hover{background:rgba(255,255,255,.1)}
.dv-vidrio{display:inline-flex;align-items:center;gap:10px;background:rgba(255,255,255,.22);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#FFFFFF!important;border-radius:3px;padding:9px 16px;font:400 13px/1.2 'Inter Tight',sans-serif;text-decoration:none!important}
.dv-vidrio.grande{font-size:clamp(17px,1.5vw,22px);padding:12px 18px;gap:clamp(30px,5vw,80px)}
/* barra */
body.l-divan .dv-barra{position:sticky;top:0;z-index:50;background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border:0;box-shadow:none}
body.l-divan .dv-barra .in{display:flex;align-items:center;justify-content:space-between;gap:20px;height:64px;max-width:1440px;padding:0 clamp(16px,1.2vw,18px)}
.dv-logo{display:block;min-width:0;max-width:100%;text-decoration:none;color:var(--dv-negro)}
.dv-marca{display:flex;flex-direction:column;min-width:0;max-width:100%}
.dv-marca b{font:700 15px/1.15 'Libre Caslon Text',Georgia,serif;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dv-marca small{font:400 8.5px/1.2 'Inter Tight',sans-serif;color:var(--dv-gris);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dv-marca .logo{height:38px;width:auto;align-self:flex-start}
.dv-acc{display:flex;align-items:center;gap:14px;flex:0 0 auto}
.dv-barra-b{min-height:34px;padding:6px 14px;font-size:13px}
body.l-divan .dv-menu{position:relative;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.dv-menu summary{list-style:none;cursor:pointer;display:flex;align-items:center;min-height:40px}
.dv-menu summary::-webkit-details-marker{display:none}
.dv-explorar{font:400 14px/1 'Inter Tight',sans-serif}
.dv-explorar i{font-style:normal;display:inline-block;transition:transform .25s}
.dv-menu[open] .dv-explorar i{transform:scale(1.6)}
.dv-rayas{display:none;flex-direction:column;justify-content:center;gap:4px;width:40px;height:40px;padding:0 10px}
.dv-rayas span{display:block;height:1.5px;background:var(--dv-negro);transition:transform .25s,opacity .25s}
.dv-menu[open] .dv-rayas span:nth-child(1){transform:translateY(5.5px) rotate(45deg)}
.dv-menu[open] .dv-rayas span:nth-child(2){opacity:0}
.dv-menu[open] .dv-rayas span:nth-child(3){transform:translateY(-5.5px) rotate(-45deg)}
body.l-divan .dv-barra .dv-panel{position:absolute;right:0;top:calc(100% + 12px);min-width:260px;background:#FFFFFF;border:1px solid #E4E4DE;box-shadow:0 18px 40px rgba(0,0,0,.08);padding:10px 20px 20px;display:flex;flex-direction:column;z-index:3}
.dv-panel a:not(.dv-boton){font:400 18px/1.2 'Inter Tight',sans-serif;color:var(--dv-negro);text-decoration:none;padding:12px 0;border-bottom:1px solid #EEEEEA}
.dv-panel a:not(.dv-boton):hover{color:var(--dv-gris)}
.dv-panel .dv-boton{margin-top:18px;display:none}
/* portada */
.dv-hero{padding:clamp(20px,2.4vw,36px) 0 clamp(60px,7vw,110px)}
.dv-hero .dv-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,3vw,40px);align-items:center}
.dv-hero.sin-foto .dv-in{grid-template-columns:minmax(0,1fr);padding-top:clamp(50px,6vw,90px)}
.dv-tag{display:inline-block;font:400 11px/1.2 'Inter Tight',sans-serif;background:var(--dv-piedra);border-radius:2px;padding:5px 8px;margin:0 0 28px}
body.l-divan .dv-hero h1{font-size:clamp(36px,3.55vw,52px);line-height:1.1;margin:0 0 24px;max-width:12em}
body.l-divan .dv-hero-foto{position:relative;margin:0;width:min(100%,600px)}
.dv-hero-foto img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover}
.dv-hero-foto .dv-vidrio{position:absolute;right:clamp(16px,5%,30px);bottom:clamp(16px,5%,30px);max-width:calc(100% - 32px)}
/* sobre */
.dv-sobre{padding:0 0 clamp(80px,9vw,140px)}
body.l-divan .dv-enorme{font-size:clamp(28px,2.8vw,40px);line-height:1.18;letter-spacing:-.015em;margin:0 0 clamp(30px,3vw,46px);max-width:36em}
.dv-pano{position:relative;display:grid;grid-template-columns:minmax(0,1fr);min-height:clamp(420px,43vw,620px)}
body.l-divan .dv-pano figure{position:absolute;inset:0;margin:0;overflow:hidden}
.dv-pano img{width:100%;height:100%;object-fit:cover}
.dv-negra{position:relative;margin-left:25%;width:min(36%,520px);background:var(--dv-negro);color:#FFFFFF;padding:clamp(20px,2vw,28px) clamp(20px,1.6vw,24px);align-self:stretch}
.dv-pano.sin-foto{min-height:0}
.dv-pano.sin-foto .dv-negra{margin:0;width:auto}
body.l-divan .dv-negra h3{font-size:19px;color:#BBBBBB;margin:0 0 20px}
.dv-firma{font:500 14px/1.4 'Inter Tight',sans-serif;margin:0 0 14px}
.dv-negra .dv-p{font-size:13.5px;color:#FFFFFF}
/* servicios */
.dv-sv{padding:0 0 clamp(80px,9vw,140px)}
body.l-divan .dv-sv h2,body.l-divan .dv-trabajo h2,body.l-divan .dv-proceso h2,body.l-divan #faq h2{font-size:clamp(30px,2.8vw,40px);line-height:1.15;margin:0 0 16px;max-width:18em}
.dv-intro{font:400 16px/1.45 'Inter Tight',sans-serif;margin:0 0 40px;max-width:44em}
.dv-tjs{list-style:none;margin:40px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.dv-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.dv-tjs.n1{grid-template-columns:minmax(0,1fr);max-width:620px}
.dv-tjs li{background:var(--dv-piedra);display:flex;flex-direction:column;min-height:clamp(380px,32vw,470px)}
.dv-fig-caja{flex:1 1 auto;display:grid;place-items:center;padding:clamp(30px,4vw,56px) 20px}
.dv-figura{width:clamp(60px,5.6vw,80px);height:auto;fill:#C9C9C2}
.dv-tj-txt{padding:0 clamp(12px,1vw,16px) clamp(14px,1.2vw,18px)}
body.l-divan .dv-tjs h3{font-size:15px;font-weight:500;letter-spacing:0;margin:0 0 10px}
.dv-tjs p{font:400 13px/1.5 'Inter Tight',sans-serif;color:#44443F;margin:0 0 10px}
.dv-mas{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.dv-mas b{font-weight:500;color:var(--dv-negro)}
.dv-mas a{display:inline-flex;align-items:center;gap:6px;color:var(--dv-negro);text-decoration:none;font-weight:500}
.dv-mas a:hover{text-decoration:underline}
/* opiniones */
.dv-res{padding:0 0 clamp(80px,9vw,140px)}
.dv-carrusel{position:relative}
.dv-pista{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}
.dv-pista::-webkit-scrollbar{display:none}
body.l-divan .dv-op{flex:0 0 100%;scroll-snap-align:start;margin:0;border:0;border-radius:0;box-shadow:none;background:var(--dv-marca);color:#FFFFFF;min-height:clamp(440px,40vw,580px);padding:clamp(14px,1.2vw,18px);display:flex;flex-direction:column}
.dv-quien{margin:0;display:flex;flex-direction:column;font:400 14px/1.4 'Inter Tight',sans-serif;color:#FFFFFF}
.dv-quien b{font-weight:400}
.dv-quien span{opacity:.7}
.dv-cita{margin:auto 0 0;font:400 clamp(22px,2.2vw,32px)/1.25 'Inter Tight',sans-serif;letter-spacing:-.01em;max-width:24em;padding-bottom:clamp(40px,5vw,70px)}
body.l-divan .dv-op cite{font:500 16px/1.3 'Inter Tight',sans-serif;font-style:normal;color:#FFFFFF!important;opacity:1!important}
.dv-cap{display:grid;place-items:center}
.dv-cap img{max-width:100%;max-height:520px;height:auto}
.dv-flechas{position:absolute;right:clamp(14px,1.2vw,18px);bottom:clamp(14px,1.2vw,18px);display:flex;gap:6px}
.dv-fl{display:grid;place-items:center;width:38px;height:38px;border:0;border-radius:2px;background:rgba(255,255,255,.18);color:#FFFFFF;cursor:pointer}
.dv-fl:hover{background:rgba(255,255,255,.3)}
.dv-fl[data-dir="-1"] svg{transform:rotate(180deg)}
/* galería */
.dv-trabajo{padding:0 0 clamp(80px,9vw,140px)}
.dv-galeria{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:30px}
.dv-galeria.n1{grid-template-columns:minmax(0,1fr)}
body.l-divan .dv-galeria figure{margin:0;overflow:hidden}
.dv-galeria a{position:relative;display:block}
.dv-galeria img{display:block;width:100%;aspect-ratio:1.06;object-fit:cover;transition:transform .6s}
.dv-galeria.n1 img{aspect-ratio:2/1}
.dv-galeria>figure:last-child:nth-child(odd):not(:first-child){grid-column:1/-1}
.dv-galeria>figure:last-child:nth-child(odd):not(:first-child) img{aspect-ratio:2.12}
.dv-galeria a:hover img{transform:scale(1.03)}
.dv-galeria .dv-vidrio{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:calc(100% - 32px)}
.dv-galeria .dv-vidrio span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* proceso */
.dv-proceso{padding:0 0 clamp(80px,9vw,140px)}
.dv-pasos{list-style:none;margin:30px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.dv-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.dv-num{display:grid;place-items:center;aspect-ratio:1.5;background:var(--dv-piedra);font:400 clamp(48px,5vw,72px)/1 'Inter Tight',sans-serif;color:#C9C9C2;margin:0 0 14px}
body.l-divan .dv-pasos h3{font-size:17px;line-height:1.25;margin:0 0 8px}
.dv-pasos p{font:400 13px/1.5 'Inter Tight',sans-serif;color:var(--dv-gris);margin:0}
/* invitación */
.dv-llamado-caja{padding-bottom:clamp(80px,9vw,140px)}
.dv-llamado{background:var(--dv-negro);color:#FFFFFF;border-radius:2px;padding:clamp(50px,5vw,70px) 20px;text-align:center}
.dv-llamado>p:first-child{font:400 clamp(22px,1.8vw,26px)/1.3 'Inter Tight',sans-serif;margin:0 0 30px}
.dv-bots{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0}
/* preguntas */
body.l-divan #faq{padding:0 0 clamp(80px,9vw,140px)}
body.l-divan #faq .wrap{max-width:1440px;padding:0 clamp(16px,1.2vw,18px)}
body.l-divan #faq .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:8px clamp(24px,3vw,40px);align-items:start}
body.l-divan #faq .faq-l h2{grid-column:1/-1;max-width:none;padding-bottom:30px;border-bottom:1px solid #E4E4DE;margin-bottom:22px}
body.l-divan #faq .faq-l::after{content:"Dudas comunes";grid-column:1;grid-row:2;font:400 20px/1.3 'Inter Tight',sans-serif}
body.l-divan #faq details{grid-column:2;border:0;padding:0;background:var(--dv-piedra);border-radius:2px;box-shadow:none;margin:0}
body.l-divan #faq summary{font:400 14px/1.4 'Inter Tight',sans-serif;color:var(--dv-negro);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;padding:12px}
body.l-divan #faq summary::-webkit-details-marker{display:none}
body.l-divan #faq summary::after{content:"+";flex:0 0 auto;font:300 20px/1 'Inter Tight',sans-serif;transition:transform .25s}
body.l-divan #faq details[open] summary::after{transform:rotate(45deg)}
body.l-divan #faq details p{font:400 14px/1.55 'Inter Tight',sans-serif;color:#44443F;margin:0;padding:0 12px 14px}
/* pie negro */
.dv-contacto{background:var(--dv-negro);color:#FFFFFF;padding:clamp(50px,5vw,70px) 0 30px}
.dv-contacto .dv-in{display:grid;grid-template-columns:minmax(0,1.4fr) repeat(3,minmax(0,1fr));gap:30px}
body.l-divan .dv-contacto h2{font-size:13px;color:#FFFFFF;margin:0 0 16px}
.dv-nombre{font:700 clamp(22px,2vw,30px)/1.15 'Libre Caslon Text',Georgia,serif;margin:0 0 8px}
.dv-contacto .dv-gris{color:#9A9A94;font-size:13px}
body.l-divan .dv-contacto h3{font-size:13px;font-weight:400;letter-spacing:0;color:#FFFFFF;margin:0 0 6px}
.dv-contacto p{font:400 13px/1.5 'Inter Tight',sans-serif;color:#B5B5AE;margin:0 0 18px;overflow-wrap:anywhere}
.dv-contacto a:not(.dv-boton){color:#B5B5AE;text-decoration:none}
.dv-contacto a:not(.dv-boton):hover{color:#FFFFFF}
.dv-contacto nav{display:flex;flex-direction:column;gap:6px}
.dv-contacto nav a{font:400 13px/1.4 'Inter Tight',sans-serif}
/* Sobre el pie negro el botón gris casi no se veía. */
.dv-contacto .dv-boton.gris{background:#FFFFFF;color:#0A0A0A!important}
.dv-contacto .dv-boton.gris:hover{background:#EDEDE8}
body.l-divan .dv-pie{margin:0;border:0;background:var(--dv-negro);color:#77776F;padding:18px 0 90px;border-top:1px solid #222220}
.dv-pie p{margin:0;font:400 12px/1.5 'Inter Tight',sans-serif}
body.l-divan .dv-pie a:not(.pie-logo){background:none;border:0;padding:0;color:inherit;text-decoration:underline}
body.l-divan .wa{background:var(--dv-negro)}
@media (prefers-reduced-motion:reduce){.dv-boton,.dv-galeria img,.dv-rayas span,.dv-explorar i,body.l-divan #faq summary::after{transition:none}}
@media (max-width:900px){
  .dv-contacto .dv-in{grid-template-columns:repeat(2,minmax(0,1fr))}
  .dv-tjs,.dv-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
  .dv-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .dv-explorar,.dv-barra-b{display:none}
  .dv-rayas{display:flex}
  body.l-divan .dv-barra .dv-panel{position:fixed;left:0;right:0;top:64px;min-width:0;border:0;border-top:1px solid #EEEEEA;padding:6px 16px 24px}
  .dv-panel .dv-boton{display:inline-flex;align-self:flex-start}
  .dv-hero .dv-in{grid-template-columns:minmax(0,1fr)}
  .dv-pano{min-height:0;display:block}
  body.l-divan .dv-pano figure{position:relative;aspect-ratio:4/3}
  .dv-negra{margin:0;width:auto}
  .dv-tjs,.dv-tjs.n2,.dv-pasos,.dv-pasos.n4,.dv-galeria{grid-template-columns:minmax(0,1fr)}
  .dv-tjs li{min-height:0}
  .dv-fig-caja{min-height:220px}
  body.l-divan .dv-op{min-height:440px}
  body.l-divan #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-divan #faq .faq-l::after{display:none}
  body.l-divan #faq details{grid-column:1}
  .dv-contacto .dv-in{grid-template-columns:minmax(0,1fr)}
}
`;
