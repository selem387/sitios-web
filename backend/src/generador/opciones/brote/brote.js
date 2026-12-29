// Opción BR "Brote" (8-dic-2026). Única referencia: peoplesyoga.org (estudio de yoga comunitario en Los Ángeles).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y a 390 px):
// 1. Crema (#F7F1EA) con letra café (#482812) y un verde olivo (#7A8A2A) fuerte; pasteles en franjas y fondos: lima
//    (#EBF5CA), lila (#E3A8EC), azul cielo (#CFE0F8) y amarillo (#F9E58C). Titulares en una serif suave con cursivas
//    (Boogy Brut), etiquetas y botones en mayúsculas pequeñas; botones en píldora (lima sobre olivo, café sobre crema).
// 2. Franja olivo arriba con el aviso; barra crema con el logotipo retro y el menú en mayúsculas pequeñas olivo.
// 3. Portada: panel olivo con el titular (la segunda línea en cursiva) y la píldora lima; a la derecha la foto, con la
//    orilla del olivo en curva y garabatos de línea (lima y lila) encima.
// 4. Cinta lila que corre con frases en mayúsculas separadas por puntos; frase de presentación enorme junto a una foto
//    redondeada con flores dibujadas y la píldora café.
// 5. Foto a todo lo ancho, oscurecida, con la pregunta en serif blanca, el texto en cursiva y dos píldoras de contorno.
// 6. Cinta "OTHER WAYS TO MOVE WITH US" y tarjetas de foto redondeadas con la píldora crema del nombre abajo.
// 7. Opiniones sobre azul cielo ("What *people* are saying"); bloque de meditación gratis con formulario y foto en ventana
//    redondeada sobre cielo; cinta amarilla con la cuenta; cinta olivo con "BEND. BOND. BECOME." enorme; pie olivo.
// Letra: Boogy Brut → Fraunces (con cursiva); el texto → Figtree; el logotipo → Bagel Fat One.
//
// Técnica: CSS nativo (las cintas corren con animación CSS, quietas con "reducir movimiento"); un script corto cierra
// el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BR = { titulos: 'Fraunces', cuerpo: 'Figtree', ui: 'Figtree', estilo: 'divertido' };
export const URL_FUENTES_BR = 'https://fonts.googleapis.com/css2?family=Bagel+Fat+One&family=Figtree:wght@400;500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 33 1234 5678 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return /^(33|55|81)/.test(x) ? `${x.slice(0, 2)} ${x.slice(2, 6)} ${x.slice(6)}` : `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Parte el titular en dos: la primera mitad recta y la segunda en cursiva, sin dejar un conector al final de la primera. */
export function partirTitular(t) {
  const ps = String(t || '').trim().split(/\s+/);
  if (ps.length < 3) return [ps.join(' '), ''];
  let k = Math.ceil(ps.length / 2);
  while (k > 1 && /^(a|al|con|de|del|el|en|la|las|lo|los|para|por|sin|su|sus|tu|tus|un|una|y|o|e|que)$/i.test(ps[k - 1])) k--;
  return [ps.slice(0, k).join(' '), ps.slice(k).join(' ')];
}

/** Título con una palabra en cursiva: la segunda si hay tres o más, la última si hay dos ("What *people* are saying"). */
export function conCursiva(t) {
  const ps = String(t || '').trim().split(/\s+/);
  const k = ps.length >= 3 ? 1 : ps.length - 1;
  return ps.map((p, i) => (i === k ? `<em>${esc(p)}</em>` : esc(p))).join(' ');
}

const PETALO = '<ellipse cx="20" cy="8.5" rx="4.2" ry="7.5"/>';
const FLOR = `<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="currentColor">${[0, 45, 90, 135, 180, 225, 270, 315].map((g) => `<g transform="rotate(${g} 20 20)">${PETALO}</g>`).join('')}<circle cx="20" cy="20" r="6.5" fill="var(--br-crema,#F7F1EA)"/><circle cx="20" cy="20" r="3.5"/></g></svg>`;
// Garabatos de línea de la portada y de la foto de presentación (como los del modelo).
const GARABATOS = '<svg class="br-garabato" viewBox="0 0 600 600" preserveAspectRatio="none" aria-hidden="true"><path d="M60 40c80 60 40 140 120 150s110-90 190-40 40 150 140 170" fill="none" stroke="#EBF5CA" stroke-width="7" stroke-linecap="round"/><path d="M380 20c30 40 90 20 110 60s-30 80 20 110" fill="none" stroke="#EBF5CA" stroke-width="7" stroke-linecap="round"/><path d="M300 30c40-10 70 10 110-5" fill="none" stroke="#E3A8EC" stroke-width="8" stroke-linecap="round"/><path d="M500 470c-40 10-50 60-20 80" fill="none" stroke="#E3A8EC" stroke-width="6" stroke-linecap="round"/><circle cx="540" cy="330" r="7" fill="#E3A8EC"/><circle cx="562" cy="352" r="5" fill="#E3A8EC"/></svg>';
const FLORES = '<svg class="br-flores" viewBox="0 0 120 200" aria-hidden="true"><g fill="none" stroke="#E3A8EC" stroke-width="3.5" stroke-linecap="round"><path d="M60 196V70M60 120c-20-10-34-26-36-46M60 150c18-8 30-22 34-40"/><path d="M60 70c-14-2-26-14-22-28 6 4 12 4 16-2 4 8 12 8 18 2 4 14-6 26-12 28z"/><path d="M24 74c-10 0-18-10-14-20 6 2 10 0 12-4 6 4 12 4 14 0 2 12-4 22-12 24zM94 110c10-2 18-12 14-22-6 2-10 0-12-4-6 4-12 4-14 0-2 12 4 22 12 26z"/></g></svg>';

/** Una cinta que corre: el texto repetido en una pista que se mueve sola. */
export function cinta({ textos, clase }) {
  const pedazo = textos.map((t) => `<span>${esc(t)}</span><i aria-hidden="true"></i>`).join('');
  return `<div class="br-cinta ${clase}"><div class="br-pista" aria-hidden="true">${pedazo.repeat(Math.max(2, Math.ceil(8 / Math.max(1, textos.length))))}${pedazo.repeat(Math.max(2, Math.ceil(8 / Math.max(1, textos.length))))}</div><p class="br-sr">${esc(textos.join(' · '))}</p></div>`;
}

/** Portada: panel olivo con el titular y la píldora lima; la foto con la orilla en curva y los garabatos. */
export function portadaBrote({ titular, wa, cta, foto, img, enPortada, frases }) {
  if (foto?.url) enPortada.add(foto.url);
  const [a, b] = partirTitular(titular);
  return `<section class="br-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="br-hero-g"><div class="br-hero-txt"><h1>${esc(a)}${b ? ` <em>${esc(b)}</em>` : ''}</h1><a class="br-pil lima"${wa}>${esc(cta)}</a></div>${foto?.url ? `<div class="br-hero-foto">${img(foto, { eager: true })}<svg class="br-curva" viewBox="0 0 100 600" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H62C30 90 18 170 58 260S96 430 40 600H0z"/></svg>${GARABATOS}</div>` : ''}</div>${frases.length ? cinta({ textos: frases, clase: 'lila' }) : ''}</section>`;
}

/** Presentación: foto redondeada con flores a la izquierda; etiqueta y la frase enorme con la píldora café. */
export function sobreBrote({ etiqueta, frase, foto, img, wa, cta }) {
  if (!frase) return '';
  return `<section class="br-sobre" id="sobre"><div class="br-in"><div class="br-sobre-g${foto ? '' : ' sin-foto'}">${foto ? `<figure class="br-redonda">${img(foto)}${FLORES}</figure>` : ''}<div><p class="br-kick">${esc(etiqueta)}</p><p class="br-grande">${esc(frase)}</p><a class="br-pil cafe"${wa}>${esc(cta)}</a></div></div></div></section>`;
}

/** Foto a todo lo ancho oscurecida con la pregunta, el texto en cursiva y dos píldoras de contorno. */
export function bandaBrote({ titulo, texto, foto, img, wa, cta, otro }) {
  if (!texto) return '';
  return `<section class="br-banda${foto ? '' : ' sin-foto'}" id="historia">${foto ? img(foto) : ''}<div class="br-banda-txt"><h2>${esc(titulo)}</h2>${parrafosHTML(texto, 'br-cursiva')}<p class="br-dos"><a class="br-pil contorno"${wa}>${esc(cta)}</a>${otro ? `<a class="br-pil contorno" href="${esc(otro.href)}">${esc(otro.texto)}</a>` : ''}</p></div></section>`;
}

const PASTELES = ['lima', 'lila', 'cielo', 'sol'];

/** Servicios: la cinta con el nombre de la sección y tarjetas de foto redondeadas con la píldora crema del nombre. */
export function serviciosBrote({ titulo, grupos, fotos, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const tjs = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const f = fotos[k];
    return `<li><a class="br-tj ${f ? 'con-foto' : PASTELES[k % 4]}"${waFoto({ nombre: g.nombre })}>${f ? img(f) : `<span class="br-tj-flor">${FLOR}</span>`}<span class="br-tj-n">${esc(g.nombre)}</span></a>${det || precio ? `<p class="br-tj-d">${det ? esc(det) : ''}${precio ? ` <b>${esc(precio)}</b>` : ''}</p>` : ''}</li>`;
  }).join('');
  return `<section class="br-sv" id="servicios">${cinta({ textos: [titulo], clase: 'crema' })}<div class="br-in"><h2 class="br-sr">${esc(titulo)}</h2><ul class="br-tjs n${Math.min(grupos.length, 4)}">${tjs}</ul></div></section>`;
}

/** Galería: titular con cursiva y fotos redondeadas en mosaico. */
export function trabajoBrote({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}${x.tipo === 'foto_producto' && x.nombre ? `<span class="br-tj-n">${esc(x.nombre)}</span>` : ''}</a></figure>`;
  const n = fotos.length;
  const cols = n <= 4 ? n : [4, 3].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  return `<section class="br-trabajo" id="trabajo"><div class="br-in"><h2>${conCursiva(titulo)}</h2><div class="br-galeria c${cols}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Opiniones sobre azul cielo: titular con cursiva y tarjetas crema redondeadas (con foto si sobra). */
export function resenasBrote({ titulo, testimonios, fotos, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x, k) => `<blockquote class="br-op">${fotos[k] ? `<span class="br-op-foto">${img(fotos[k])}</span>` : `<span class="br-op-flor ${PASTELES[(k + 1) % 4]}">${FLOR}</span>`}<p>“${esc(x.texto)}”</p>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="br-op br-cap">${img(x)}</figure>`).join('');
  const n = testimonios.length + capturas.length;
  return `<section class="br-res" id="resenas"><div class="br-in"><h2>${conCursiva(titulo)}</h2><div class="br-ops n${Math.min(n, 3)}">${tjs}${caps}</div></div></section>`;
}

/** Proceso: tarjetas pastel numeradas. */
export function procesoBrote({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li class="${PASTELES[k % 4]}"><span class="br-num">${k + 1}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="br-proceso" id="proceso"><div class="br-in"><h2>${conCursiva(titulo)}</h2><ol class="br-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Contacto como el bloque de meditación: titular, datos y píldoras; la foto en ventana redondeada sobre cielo. */
export function contactoBrote({ titulo, texto, foto, img, wa, cta, tel, dir, horario, email, nombre, cuenta, cuentaUrl, palabra }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const datos = [dir ? `<p><b>Visítanos</b><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : '', horario ? `<p><b>Horario</b>${esc(horario).replace(/;\s*/g, '<br>')}</p>` : '', tel ? `<p><b>WhatsApp</b><a${wa}>${esc(telefono(tel))}</a></p>` : '', email ? `<p><b>Correo</b><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''].join('');
  const cintas = `${cuenta ? `<a class="br-cinta-a" href="${esc(cuentaUrl || '#contacto')}"${cuentaUrl ? ' target="_blank" rel="noopener"' : ''}>${cinta({ textos: [cuenta], clase: 'sol' })}</a>` : ''}${palabra ? cinta({ textos: [palabra], clase: 'olivo' }) : ''}`;
  return `<section class="br-contacto" id="contacto"><div class="br-ct-g${foto ? '' : ' sin-foto'}"><div class="br-ct-txt"><h2>${esc(titulo)}</h2>${texto ? `<p class="br-ct-p">${esc(texto)}</p>` : ''}<div class="br-datos">${datos}</div><a class="br-pil cafe"${wa}>${esc(cta)}</a></div>${foto ? `<div class="br-ventana"><figure>${img(foto)}</figure></div>` : ''}</div>${cintas}</section>`;
}

/** Logotipo: el del cliente, o el nombre en letra retro con una flor en medio (como el del modelo). */
export function marcaBrote({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="br-marca con-logo">${logoHTML}</span>`;
  const ps = String(nombre || '').trim().split(/\s+/);
  if (ps.length >= 2) {
    const k = Math.ceil(ps.length / 2);
    return `<span class="br-marca"><b>${esc(ps.slice(0, k).join(' '))}</b><span class="br-marca-flor">${FLOR}</span><b>${esc(ps.slice(k).join(' '))}</b></span>`;
  }
  return `<span class="br-marca"><b>${esc(nombre)}</b><span class="br-marca-flor">${FLOR}</span></span>`;
}

/** Franja de aviso, barra crema con el logotipo y el menú en mayúsculas pequeñas; en celular, tres rayas. */
export function barraBrote({ marca, navs, aviso }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `${aviso ? `<p class="br-aviso">${esc(aviso)}</p>` : ''}<header class="barra br-barra"><div class="br-in"><a class="br-logo" href="#inicio">${marca}</a><nav class="br-nav">${links}</nav><details class="br-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="br-panel"><a href="#inicio">Inicio</a>${links}</nav></details></div></header>`;
}

/** Pie olivo en columnas con títulos lima y la flor grande. */
export function pieBrote({ servicios, navs, redes }) {
  const col = (t, xs) => (xs.length ? `<div><h3>${esc(t)}</h3><ul>${xs.join('')}</ul></div>` : '');
  return `<div class="br-pie-cols"><div class="br-in"><div class="br-pcs">${col('Servicios', servicios.slice(0, 6).map((s) => `<li><a href="#servicios">${esc(s)}</a></li>`))}${col('Navegación', navs.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`))}${col('Síguenos', redes.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`))}<span class="br-pie-flor">${FLOR}</span></div></div></div>`;
}

export const JS_BROTE = `<script>(()=>{const m=document.querySelector('.br-menu');if(!m)return;m.querySelectorAll('.br-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarBrote(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraBrote(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="br-pie">${o.pie}<div class="br-in"><p class="br-legal">${dentro}</p></div></footer>`);
}

export const CSS_BROTE = `
body.l-brote{--br-crema:#F7F1EA;--br-cafe:#482812;--br-olivo:var(--p);--br-lima:#EBF5CA;--br-lila:#E3A8EC;--br-cielo:#CFE0F8;--br-sol:#F9E58C;background:var(--br-crema);color:var(--br-cafe);font-family:'Figtree',system-ui,sans-serif;font-size:16px;line-height:1.55}
body.l-brote h1,body.l-brote h2,body.l-brote h3{font-family:'Fraunces',Georgia,serif;font-weight:400;letter-spacing:-.01em;text-transform:none;color:inherit}
body.l-brote h1 em,body.l-brote h2 em{font-style:italic}
body.l-brote img,body.l-brote figure{border-radius:0}
.br-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,5vw,72px)}
.br-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.br-kick{font:700 13px/1.35 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.02em;margin:0 0 18px;max-width:26em}
.br-pil{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:42px;padding:10px 26px;border-radius:24px;font:700 13px/1.2 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;text-decoration:none!important;transition:transform .25s,background-color .25s}
.br-pil:hover{transform:translateY(-2px)}
.br-pil.lima{background:var(--br-lima);color:var(--br-cafe)!important}
.br-pil.cafe{background:var(--br-cafe);color:var(--br-crema)!important}
.br-pil.contorno{border:1.5px solid var(--br-lima);color:var(--br-lima)!important;background:rgba(0,0,0,.12)}
/* aviso y barra */
.br-aviso{margin:0;background:var(--br-olivo);color:var(--br-lima);text-align:center;font:600 11px/1.3 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;padding:7px 16px}
body.l-brote .br-barra{position:sticky;top:0;z-index:50;background:var(--br-crema);backdrop-filter:none;border:0;border-bottom:1px solid color-mix(in srgb,var(--br-olivo) 30%,transparent);box-shadow:none}
.br-barra .br-in{display:flex;align-items:center;justify-content:space-between;gap:20px;height:64px}
.br-logo{display:block;min-width:0;text-decoration:none;color:var(--br-olivo)}
.br-marca{display:flex;align-items:center;gap:6px;min-width:0}
.br-marca b{font:400 clamp(18px,1.55vw,22px)/1 'Bagel Fat One',system-ui,sans-serif;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.br-marca-flor{display:block;width:24px;flex:0 0 auto}
.br-marca-flor svg{width:100%;height:auto}
.br-marca .logo{height:40px;width:auto;max-width:200px}
.br-nav{display:flex;gap:clamp(18px,3vw,44px);margin-right:clamp(0px,12vw,180px)}
body.l-brote .br-nav a{font:600 12px/1 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;color:var(--br-olivo);text-decoration:none}
body.l-brote .br-nav a:hover{text-decoration:underline}
body.l-brote .br-menu{display:none;position:static;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.br-menu summary{list-style:none;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:5px;width:44px;height:44px;padding:0 10px}
.br-menu summary::-webkit-details-marker{display:none}
body.l-brote .br-menu summary::after{display:none}
.br-menu summary span{display:block;height:2px;background:var(--br-olivo);transition:transform .25s,opacity .25s}
.br-menu[open] summary span:nth-child(1){transform:translateY(7px) rotate(45deg)}
.br-menu[open] summary span:nth-child(2){opacity:0}
.br-menu[open] summary span:nth-child(3){transform:translateY(-7px) rotate(-45deg)}
body.l-brote .br-barra .br-panel{position:absolute;left:0;right:0;top:100%;background:var(--br-olivo);padding:12px 20px 26px;display:flex;flex-direction:column;z-index:3}
.br-panel a{font:400 30px/1.3 'Fraunces',Georgia,serif;color:var(--br-lima);text-decoration:none;padding:6px 0}
/* portada */
.br-hero{background:var(--br-olivo);color:var(--br-crema)}
.br-hero-g{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);min-height:clamp(440px,42vw,600px)}
.br-hero.sin-foto .br-hero-g{grid-template-columns:minmax(0,1fr)}
.br-hero-txt{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:60px clamp(16px,5vw,72px)}
body.l-brote .br-hero h1{font-size:clamp(46px,6.25vw,90px);line-height:1.02;color:var(--br-crema);margin:0 0 clamp(26px,3vw,40px);max-width:9em}
body.l-brote .br-hero h1 em{display:block}
.br-hero-foto{position:relative;overflow:hidden;background:var(--br-cielo)}
.br-hero-foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.br-curva{position:absolute;left:-1px;top:0;width:clamp(50px,7vw,110px);height:100%;fill:var(--br-olivo)}
.br-garabato{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
/* cintas */
.br-cinta{overflow:hidden;white-space:nowrap;padding:10px 0}
.br-pista{display:inline-flex;align-items:center;gap:30px;padding-left:30px;animation:br-corre 60s linear infinite;font:700 13px/1.2 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.02em}
.br-pista i{display:block;width:14px;height:14px;border-radius:50%;background:currentColor;opacity:.5;flex:0 0 auto}
@keyframes br-corre{to{transform:translateX(-50%)}}
.br-cinta.lila{background:var(--br-lila);color:var(--br-cafe)}
.br-cinta.lila i{background:var(--br-lima);opacity:1}
.br-cinta.crema{color:var(--br-cafe);padding:18px 0}
.br-cinta.crema i{background:var(--br-olivo);opacity:1}
.br-cinta.sol{background:var(--br-sol);color:var(--br-cafe);padding:16px 0}
.br-cinta.sol .br-pista{font-size:14px}
.br-cinta.sol i{display:none}
.br-cinta.olivo{background:var(--br-olivo);color:color-mix(in srgb,var(--br-sol) 85%,var(--br-olivo));padding:14px 0}
.br-cinta.olivo .br-pista{font:800 clamp(22px,2.2vw,32px)/1.1 'Figtree',sans-serif;gap:18px;padding-left:18px}
.br-cinta.olivo i{display:none}
.br-cinta-a{display:block;text-decoration:none}
/* presentación */
.br-sobre{padding:clamp(40px,4vw,60px) 0 clamp(70px,8vw,110px)}
.br-sobre-g{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1fr);gap:clamp(30px,4vw,60px);align-items:center}
.br-sobre-g.sin-foto{grid-template-columns:minmax(0,1fr);max-width:900px}
body.l-brote .br-redonda{position:relative;margin:0;border-radius:16px;overflow:hidden;border:1px solid color-mix(in srgb,var(--br-cafe) 20%,transparent)}
.br-redonda img{width:100%;aspect-ratio:.86;object-fit:cover}
.br-flores{position:absolute;left:4%;top:-2%;width:22%;height:auto}
.br-grande{font:400 clamp(26px,2.5vw,36px)/1.08 'Fraunces',Georgia,serif;letter-spacing:-.005em;margin:0 0 30px}
/* banda */
.br-banda{position:relative;display:grid;place-items:center;min-height:clamp(480px,46vw,660px);background:var(--br-cafe);color:#FFFFFF;overflow:hidden;text-align:center}
.br-banda>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.5)}
.br-banda-txt{position:relative;max-width:860px;padding:60px 20px}
body.l-brote .br-banda h2{font-size:clamp(30px,2.6vw,38px);line-height:1.1;color:#FFFFFF;max-width:14em;margin:0 auto 26px}
.br-cursiva{font:italic 400 clamp(18px,1.45vw,21px)/1.5 'Fraunces',Georgia,serif;margin:0 0 14px}
.br-dos{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:34px 0 0}
/* servicios */
.br-sv{padding:0 0 clamp(70px,8vw,110px)}
.br-tjs{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.br-tjs.n3{grid-template-columns:repeat(3,minmax(0,1fr))}.br-tjs.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.br-tjs.n1{grid-template-columns:minmax(0,420px)}
.br-tj{position:relative;display:block;border-radius:10px;overflow:hidden;aspect-ratio:.84;border:1px solid color-mix(in srgb,var(--br-cafe) 25%,transparent);text-decoration:none;color:var(--br-cafe)}
.br-tjs.n2 .br-tj,.br-tjs.n1 .br-tj{aspect-ratio:1.45}
.br-tj img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s}
.br-tj:hover img{transform:scale(1.04)}
.br-tj.lima{background:var(--br-lima)}.br-tj.lila{background:var(--br-lila)}.br-tj.cielo{background:var(--br-cielo)}.br-tj.sol{background:var(--br-sol)}
.br-tj-flor{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:38%;color:var(--br-olivo);opacity:.85}
.br-tj-flor svg{width:100%;height:auto}
.br-tj-n{position:absolute;left:8%;right:8%;bottom:16px;display:flex;align-items:center;justify-content:center;text-align:center;min-height:38px;padding:8px 14px;border-radius:24px;background:var(--br-crema);border:1px solid color-mix(in srgb,var(--br-cafe) 25%,transparent);font:700 12.5px/1.2 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.02em;color:var(--br-cafe)}
.br-tj-d{font-size:14px;line-height:1.5;margin:12px 4px 0}
.br-tj-d b{font-weight:700;white-space:nowrap}
/* galería */
.br-trabajo,.br-proceso{padding:0 0 clamp(70px,8vw,110px)}
body.l-brote .br-trabajo h2,body.l-brote .br-proceso h2,body.l-brote .br-res h2,body.l-brote #faq h2{font-size:clamp(32px,2.6vw,38px);line-height:1.1;color:var(--br-olivo);text-align:center;margin:0 0 clamp(30px,3vw,40px)}
/* la última fila incompleta queda al centro */
.br-galeria{--c:4;display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.br-galeria.c3{--c:3}.br-galeria.c2{--c:2}.br-galeria.c1{--c:1;max-width:760px;margin:0 auto}
body.l-brote .br-galeria figure{flex:0 0 calc((100% - (var(--c) - 1) * 10px) / var(--c));margin:0;border-radius:10px;overflow:hidden}
.br-galeria a{position:relative;display:block}
.br-galeria img{display:block;width:100%;aspect-ratio:.86;object-fit:cover;transition:transform .6s}
.br-galeria figure:nth-child(even) img{aspect-ratio:.86}
.br-galeria a:hover img{transform:scale(1.04)}
/* opiniones */
.br-res{background:var(--br-cielo);padding:clamp(40px,4vw,60px) 0 clamp(60px,6vw,90px);margin:0 0 clamp(70px,8vw,110px)}
.br-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;max-width:1000px;margin:0 auto}
.br-ops.n1{grid-template-columns:minmax(0,1fr);max-width:420px}.br-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:720px}
body.l-brote .br-op{margin:0;padding:0 0 22px;border:1px solid color-mix(in srgb,var(--br-cafe) 30%,transparent);border-radius:10px;background:var(--br-crema);box-shadow:none;overflow:hidden;display:flex;flex-direction:column}
.br-op-foto{display:block;aspect-ratio:1.1;overflow:hidden}
.br-op-foto img{width:100%;height:100%;object-fit:cover}
.br-op-flor{display:grid;place-items:center;height:110px;color:var(--br-olivo)}
.br-op-flor svg{width:48px;height:48px}
.br-op-flor.lima{background:var(--br-lima)}.br-op-flor.lila{background:var(--br-lila)}.br-op-flor.cielo{background:color-mix(in srgb,var(--br-cielo) 60%,#FFFFFF)}.br-op-flor.sol{background:var(--br-sol)}
.br-op p{font:italic 400 clamp(18px,1.4vw,20px)/1.45 'Fraunces',Georgia,serif;margin:20px 22px 0;color:var(--br-cafe)}
body.l-brote .br-op cite{display:block;margin:14px 22px 0;font:700 12px/1.3 'Figtree',sans-serif;font-style:normal;text-transform:uppercase;letter-spacing:.03em;color:var(--br-olivo)}
.br-cap{padding:14px!important}.br-cap img{width:100%;height:auto;border-radius:6px}
/* proceso */
.br-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.br-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.br-pasos li{border-radius:10px;padding:26px 24px 30px;border:1px solid color-mix(in srgb,var(--br-cafe) 20%,transparent)}
.br-pasos li.lima{background:var(--br-lima)}.br-pasos li.lila{background:var(--br-lila)}.br-pasos li.cielo{background:var(--br-cielo)}.br-pasos li.sol{background:var(--br-sol)}
.br-num{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--br-cafe);color:var(--br-crema);font:400 20px/1 'Fraunces',Georgia,serif;margin:0 0 20px}
body.l-brote .br-pasos h3{font-size:24px;line-height:1.15;margin:0 0 8px}
.br-pasos p{margin:0;font-size:15px;line-height:1.55}
/* preguntas */
body.l-brote #faq{padding:0 0 clamp(70px,8vw,110px)}
body.l-brote #faq .wrap{max-width:900px;padding:0 clamp(16px,5vw,72px)}
body.l-brote #faq details{border:1px solid color-mix(in srgb,var(--br-cafe) 25%,transparent);border-radius:24px;background:var(--br-lima);padding:0;margin:0 0 10px;box-shadow:none}
body.l-brote #faq summary{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 24px;font:600 17px/1.35 'Figtree',sans-serif;color:var(--br-cafe);cursor:pointer;list-style:none}
body.l-brote #faq summary::-webkit-details-marker{display:none}
body.l-brote #faq summary::after{content:"+";display:grid;place-items:center;flex:0 0 auto;width:30px;height:30px;border-radius:50%;background:var(--br-cafe);color:var(--br-crema);font:400 20px/1 'Figtree',sans-serif;transition:transform .25s}
body.l-brote #faq details[open] summary::after{transform:rotate(45deg)}
body.l-brote #faq details p{margin:-4px 0 0;padding:0 24px 20px;font-size:15px;line-height:1.6;color:var(--br-cafe)}
/* contacto */
.br-contacto{margin:0}
.br-ct-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:clamp(420px,36vw,520px)}
.br-ct-g.sin-foto{grid-template-columns:minmax(0,1fr)}
.br-ct-txt{padding:clamp(40px,4vw,60px) clamp(16px,5vw,72px)}
body.l-brote .br-contacto h2{font-size:clamp(32px,2.6vw,38px);line-height:1.1;margin:0 0 14px}
.br-ct-p{margin:0 0 24px;max-width:26em}
.br-datos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 24px;margin:0 0 30px;max-width:560px}
.br-datos p{display:flex;flex-direction:column;margin:0;font-size:15px;line-height:1.5;overflow-wrap:anywhere}
.br-datos b{font:700 12px/1.4 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;color:var(--br-olivo);margin-bottom:4px}
.br-datos a{color:inherit;text-decoration:none}
.br-datos a:hover{text-decoration:underline}
.br-ventana{position:relative;background:linear-gradient(180deg,#9EC3EE,#D9E8F8);display:grid;place-items:center;padding:clamp(20px,3vw,40px) 0 0;overflow:hidden}
body.l-brote .br-ventana figure{margin:0;width:min(68%,380px);border-radius:999px 999px 0 0;overflow:hidden;align-self:end}
.br-ventana img{width:100%;aspect-ratio:.8;object-fit:cover}
/* pie */
body.l-brote .br-pie{margin:0;padding:0 0 90px;border:0;background:var(--br-olivo);color:var(--br-lima);text-align:left}
.br-pie-cols{padding:clamp(36px,4vw,56px) 0 30px}
.br-pcs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:30px}
body.l-brote .br-pcs h3{font:700 13px/1.3 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;color:var(--br-lima);margin:0 0 12px}
.br-pcs ul{list-style:none;margin:0;padding:0}
body.l-brote .br-pie .br-pcs a{display:inline;background:none;border:0;border-radius:0;padding:0;margin:0;min-height:0;color:var(--br-crema);text-decoration:none;font:500 13px/2 'Figtree',sans-serif}
body.l-brote .br-pie .br-pcs a:hover{text-decoration:underline}
.br-pie-flor{display:block;width:64px;color:var(--br-crema)}
.br-pie-flor svg{width:100%;height:auto}
.br-legal{margin:0;font:600 11px/1.6 'Figtree',sans-serif;text-transform:uppercase;letter-spacing:.03em;color:var(--br-lima)}
body.l-brote .br-legal a:not(.pie-logo){background:none;border:0;padding:0;margin:0;min-height:0;color:inherit;text-decoration:underline}
body.l-brote .wa{background:var(--br-cafe)}
@media (prefers-reduced-motion:reduce){.br-pista{animation:none}.br-pil,.br-tj img,.br-galeria img,.br-menu summary span,body.l-brote #faq summary::after{transition:none}}
@media (max-width:1000px){
  .br-nav{display:none}
  body.l-brote .br-menu{display:block}
  .br-tjs,.br-tjs.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .br-galeria,.br-galeria.c3{--c:2}
  .br-pasos.n4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .br-pcs{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:760px){
  .br-hero-g{grid-template-columns:minmax(0,1fr);min-height:0}
  .br-hero-txt{padding:36px 16px 40px}
  .br-hero-foto{height:300px}
  .br-curva{display:none}
  .br-sobre-g{grid-template-columns:minmax(0,1fr)}
  .br-sobre-g>div{order:-1}
  .br-ops,.br-ops.n2,.br-pasos,.br-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .br-ct-g{grid-template-columns:minmax(0,1fr)}
  .br-ventana{min-height:340px}
  .br-datos{grid-template-columns:minmax(0,1fr)}
  .br-tjs.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .br-tjs.n3>li:last-child:nth-child(odd){grid-column:1/-1}
  .br-tjs.n3>li:last-child:nth-child(odd) .br-tj{aspect-ratio:1.7}
  .br-tj-n{font-size:11px;bottom:10px;left:6%;right:6%;padding:7px 8px}
}
`;
