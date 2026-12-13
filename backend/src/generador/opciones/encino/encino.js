// Opción CA "Encino" (8-dic-2026). Única referencia: maisonlesgrandschenes.com (casa de huéspedes familiar en el
// bosque del Périgord, Francia).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Crema (#F0ECE6) con tinta gris carbón (#343636); tres letras: una serif clásica (EB Garamond, 24 px) para los
//    textos y frases, una de máquina de escribir (Courier, 12 px, mayúsculas) para etiquetas y menú, y una grotesca en
//    mayúsculas para el nombre. El café (#704E32) en las ligas y en el círculo "Réserver" que flota arriba a la derecha.
// 2. Cabecera: el menú de máquina centrado con una raya debajo; a la izquierda una frase chica en dos renglones; al
//    centro el nombre en dos renglones.
// 3. Una foto a todo lo ancho con una frase grande en serif blanca encima, abajo a la izquierda.
// 4. "La forêt": un dibujo de línea en una tarjetita arena con su pie vertical ("FIG. 1 · ÉCORCE DE CHÊNE") y el texto.
// 5. "La maison": etiqueta, frase serif, texto, liga café y dos fotos desfasadas. "Les chambres": foto a la izquierda y
//    bloque arena con la frase grande. "La découverte": texto, foto y otro dibujo. "Le bien-être" en topo.
// 6. Pie carbón centrado: etiqueta, el nombre, la dirección y los datos en máquina; ligas abajo.
// Letras: EB Garamond, Courier Prime y, para el nombre, IBM Plex Sans.
// La marca hace el papel del café (círculo, ligas); los arenas y el topo se tiñen con ella.
//
// Técnica: CSS nativo; un script corto cierra el menú en celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_CA = { titulos: 'EB Garamond', cuerpo: 'EB Garamond', ui: 'Courier Prime', estilo: 'elegante' };
export const URL_FUENTES_CA = 'https://fonts.googleapis.com/css2?family=Courier+Prime&family=EB+Garamond:wght@400;500&family=IBM+Plex+Sans:wght@400&display=swap';

/** Teléfono legible: los últimos 10 dígitos como +52 343 432 0115. */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `+52 ${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** El nombre en dos renglones parejos (como "LES GRANDS / CHÊNES"). */
export function dosRenglones(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return [ps.join(' '), ''];
  let mejor = 1, dif = Infinity;
  for (let k = 1; k < ps.length; k++) { const d = Math.abs(ps.slice(0, k).join(' ').length - ps.slice(k).join(' ').length); if (d < dif) { dif = d; mejor = k; } }
  return [ps.slice(0, mejor).join(' '), ps.slice(mejor).join(' ')];
}

const nombreHTML = (nombre) => { const [a, b] = dosRenglones(nombre); return `<span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}`; };

// Dibujos de línea como los del modelo (una hoja de encino y unas ramas), en la tarjetita arena.
const DIBUJOS = [
  '<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M50 112V18M50 18c-6 6-14 4-16 12s6 10 2 16-14 2-14 12 10 8 8 16-10 6-8 14 12 4 14 10M50 18c6 6 14 4 16 12s-6 10-2 16 14 2 14 12-10 8-8 16 10 6 8 14-12 4-14 10M50 40l-10 8M50 58l12 8M50 76l-12 8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 140 100" aria-hidden="true"><path d="M8 80c20-6 30-24 46-28s28 8 44 2 22-26 34-30M54 52c-4-14 4-26 16-32M98 54c6 10 4 22-6 30M30 68c-10-8-12-20-6-30" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M70 20c4-6 12-8 16-4-4 6-10 8-16 4zM24 38c-2-7 2-14 8-14 2 7-2 13-8 14zM92 84c6-2 12 2 12 8-6 2-12-2-12-8z" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
];

/** Una tarjetita arena con el dibujo y su pie vertical en máquina ("FIG. 1 · HOJA DE ENCINO"). */
const figura = (k, pie) => `<div class="ec-fig"><span class="ec-fig-pie" aria-hidden="true">Fig. ${k + 1} · ${esc(pie)}</span><span class="ec-fig-caja">${DIBUJOS[k % DIBUJOS.length]}</span></div>`;

/** Cabecera (es la portada): la frase chica, el nombre en dos renglones y, abajo, la foto con la frase grande (h1). */
export function portadaEncino({ nombre, frase, titular, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="ec-hero" id="inicio"><div class="ec-cab"><p class="ec-maq ec-frase-chica">${esc(frase)}</p><p class="ec-nombre" aria-hidden="true">${nombreHTML(nombre)}</p></div><div class="ec-hero-foto${foto?.url ? '' : ' sin-foto'}">${foto?.url ? `<figure>${img(foto, { eager: true })}</figure>` : ''}<div class="ec-hero-txt"><p class="ec-maq">${esc(nombre)}</p><h1>${esc(titular)}</h1></div></div></section>`;
}

/** "La forêt": el dibujo en su tarjetita y el texto con su etiqueta. */
export function bosqueEncino({ etiqueta, texto, pie }) {
  if (!texto) return '';
  return `<section class="ec-bosque"><div class="ec-in ec-bosque-g">${figura(0, pie)}<div><h2 class="ec-maq">${esc(etiqueta)}</h2><p class="ec-p">${esc(texto)}</p></div></div></section>`;
}

/** "La maison": etiqueta, frase serif, texto y liga café; a la derecha dos fotos desfasadas. */
export function sobreEncino({ etiqueta, frase, texto, fotos, img, liga }) {
  if (!texto && !frase) return '';
  const figs = fotos.map((f, k) => `<figure class="${k ? 'chica' : 'alta'}">${img(f)}</figure>`).join('');
  return `<section class="ec-sobre" id="sobre"><div class="ec-in"><div class="ec-raya"></div><div class="ec-sobre-g${fotos.length ? ` f${fotos.length}` : ' sin-foto'}"><div class="ec-sobre-txt"><h2 class="ec-maq">${esc(etiqueta)}</h2>${frase ? `<p class="ec-frase">${esc(frase)}</p>` : ''}${texto ? parrafosHTML(texto, 'ec-p') : ''}${liga ? `<p><a class="ec-liga" href="${esc(liga.href)}">${esc(liga.texto)} →</a></p>` : ''}</div>${figs ? `<div class="ec-sobre-fotos">${figs}</div>` : ''}</div></div></section>`;
}

/** "Les chambres": la foto a la izquierda y el bloque arena con la frase grande; debajo, cada habitación en renglón. */
export function serviciosEncino({ etiqueta, frase, grupos, foto, img, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre && una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li><span class="ec-maq">${String(k + 1).padStart(2, '0')}</span><h3>${esc(g.nombre)}</h3><p>${esc(det)}</p><p class="ec-precio">${precio ? `<span class="ec-maq">${esc(precio)}</span>` : ''}<a class="ec-liga"${waFoto({ nombre: g.nombre })}>Preguntar →</a></p></li>`;
  }).join('');
  return `<section class="ec-sv" id="servicios"><div class="ec-sv-g${foto ? '' : ' sin-foto'}">${foto ? `<figure>${img(foto)}</figure>` : ''}<div class="ec-sv-txt"><h2 class="ec-maq">${esc(etiqueta)}</h2>${frase ? `<p class="ec-frase grande">${esc(frase)}</p>` : ''}</div></div><div class="ec-in"><ol class="ec-cuartos">${lis}</ol></div></section>`;
}

/** "La découverte" como galería: etiqueta, texto corto, el segundo dibujo y las fotos con su pie de máquina. */
export function trabajoEncino({ etiqueta, texto, fotos, img, waFoto, pie }) {
  if (!fotos.length) return '';
  const n = fotos.length;
  const cols = n <= 3 ? n : [3, 4].map((k) => [k, (n % k || k) / k]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const figs = fotos.map((x, k) => `<figure><a${waFoto(x)}>${img(x)}</a><figcaption class="ec-maq">Fig. ${k + 2}${x.tipo === 'foto_producto' && x.nombre ? ` · ${esc(x.nombre)}` : ''}</figcaption></figure>`).join('');
  return `<section class="ec-trabajo" id="trabajo"><div class="ec-in"><div class="ec-tr-cab"><div><h2 class="ec-maq">${esc(etiqueta)}</h2>${texto ? `<p class="ec-p">${esc(texto)}</p>` : ''}</div>${figura(1, pie)}</div><div class="ec-galeria c${cols}">${figs}</div></div></section>`;
}

/** "Le bien-être" como opiniones: bloque topo con la cita grande en serif clara y la foto a la derecha. */
export function resenasEncino({ etiqueta, testimonios, capturas, foto, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const [p, ...resto] = testimonios;
  const otras = resto.map((x) => `<blockquote class="ec-op-chica"><p>“${esc(x.texto)}”</p><cite class="ec-maq">${esc(x.nombre || 'Huésped')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="ec-cap">${img(x)}</figure>`).join('');
  return `<section class="ec-res" id="resenas"><div class="ec-res-g${foto ? '' : ' sin-foto'}"><div class="ec-res-txt"><h2 class="ec-maq">${esc(etiqueta)}</h2>${p ? `<blockquote class="ec-op"><p>“${esc(p.texto)}”</p><cite class="ec-maq">${esc(p.nombre || 'Huésped')}</cite></blockquote>` : ''}${otras}${caps}</div>${foto ? `<figure>${img(foto)}</figure>` : ''}</div></section>`;
}

/** Proceso: renglones con el número de máquina y el paso en serif. */
export function procesoEncino({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><span class="ec-maq">${String(k + 1).padStart(2, '0')}</span><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="ec-proceso" id="proceso"><div class="ec-in"><h2 class="ec-maq">${esc(titulo)}</h2><ol class="ec-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Pie carbón centrado (con id de contacto): etiqueta, el nombre, los datos en máquina y las ligas abajo. */
export function contactoEncino({ titulo, etiqueta, nombre, dir, horario, tel, wa, email, redes, cta }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  return `<section class="ec-contacto" id="contacto"><div class="ec-in ec-centro"><h2 class="ec-maq">${esc(titulo)}</h2><p class="ec-maq ec-gris">${esc(etiqueta)}</p><p class="ec-nombre claro" aria-hidden="true">${nombreHTML(nombre)}</p>${dir ? `<p class="ec-maq"><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">${esc(dir)}</a></p>` : ''}<p class="ec-maq">${tel ? `<a${wa}>${esc(telefono(tel))}</a><br>` : ''}${email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''}</p>${horario ? `<p class="ec-maq">${esc(horario).replace(/;\s*/g, '<br>')}</p>` : ''}${redes.length ? `<p class="ec-maq">${redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' · ')}</p>` : ''}<p><a class="ec-circulo grande"${wa}>${esc(cta)}</a></p></div></section>`;
}

/** Barra: el menú de máquina centrado con su raya; el círculo para reservar flota fijo arriba a la derecha. */
export function barraEncino({ navs, wa, reservar, ciudad, logo = '' }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  // El modelo no lleva logo (el nombre va grande en la portada); el del cliente va a la izquierda de la barra. Sin él,
  // la página tronaba por "material sin usar: logo" (prueba de plantillas, 13-dic-2026).
  return `<header class="barra ec-barra${logo ? ' con-logo' : ''}"><div class="ec-barra-in">${logo ? `<a class="ec-logo" href="#inicio" aria-label="Inicio">${logo}</a>` : ''}<nav class="ec-nav">${links}</nav>${ciudad ? `<span class="ec-ciudad ec-maq">${esc(ciudad)}</span>` : ''}<details class="ec-menu"><summary class="ec-maq">Menú</summary><nav class="ec-panel"><a href="#inicio">Inicio</a>${links}</nav></details></div><a class="ec-circulo fijo"${wa}>${esc(reservar)}</a></header>`;
}

export const JS_ENCINO = `<script>(()=>{const m=document.querySelector('.ec-menu');if(!m)return;m.querySelectorAll('.ec-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false});document.addEventListener('click',e=>{if(m.open&&!m.contains(e.target))m.open=false})})();</script>`;

export function retocarEncino(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraEncino(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="ec-pie"><div class="ec-in"><p class="ec-maq">${dentro}</p><nav class="ec-maq">${[['inicio', 'Inicio'], ...o.navs].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav></div></footer>`);
}

export const CSS_ENCINO = `
body.l-encino{--ec-crema:#F0ECE6;--ec-tinta:#343636;--ec-cafe:var(--p);--ec-arena:color-mix(in srgb,var(--p) 12%,#E8DFD3);--ec-topo:color-mix(in srgb,var(--p) 22%,#A99B8C);--ec-carbon:#313534;background:var(--ec-crema);color:var(--ec-tinta);font-family:'EB Garamond',Georgia,serif;font-size:20px;line-height:1.35}
body.l-encino h1,body.l-encino h2,body.l-encino h3{font-family:'EB Garamond',Georgia,serif;font-weight:400;letter-spacing:0;text-transform:none;color:inherit;line-height:1.2}
body.l-encino img,body.l-encino figure{border-radius:0}
.ec-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,1.4vw,20px)}
.ec-centro{text-align:center}
body.l-encino .ec-maq{font:400 12px/1.45 'Courier Prime','Courier New',monospace;text-transform:uppercase;letter-spacing:0;margin:0 0 12px}
.ec-p{font:400 clamp(19px,1.65vw,24px)/1.3 'EB Garamond',Georgia,serif;margin:0 0 .8em;max-width:19em}
.ec-frase{font:400 clamp(26px,2.4vw,34px)/1.25 'EB Garamond',Georgia,serif;margin:0 0 20px;max-width:15em}
.ec-frase.grande{font-size:clamp(26px,2.4vw,34px);max-width:14em}
.ec-liga{font:400 clamp(18px,1.4vw,20px)/1.3 'EB Garamond',Georgia,serif;color:var(--ec-cafe);text-decoration:none}
.ec-liga:hover{text-decoration:underline;text-underline-offset:4px}
.ec-nombre{margin:0;display:flex;flex-direction:column;align-items:center;font:400 clamp(34px,4.1vw,58px)/1.05 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--ec-tinta);text-align:center}
.ec-circulo{display:grid;place-items:center;width:80px;height:80px;border-radius:50%;background:var(--ec-cafe);color:var(--ec-crema)!important;font:400 19px/1.05 'EB Garamond',Georgia,serif;text-align:center;text-decoration:none!important;transform:rotate(-20deg);padding:8px;transition:transform .35s}
.ec-circulo:hover{transform:rotate(-8deg) scale(1.04)}
.ec-circulo.grande{width:120px;height:120px;font-size:20px;margin:30px auto 0}
/* barra */
body.l-encino .ec-barra{position:relative;z-index:50;background:var(--ec-crema);backdrop-filter:none;border:0;box-shadow:none}
.ec-barra-in{position:relative;display:flex;justify-content:center;align-items:center;height:42px;margin:0 clamp(16px,1.4vw,20px);border-bottom:1px solid var(--ec-tinta)}
body.l-encino .ec-barra .ec-nav{display:flex;gap:20px}
body.l-encino .ec-nav a{font:400 12px/1 'Courier Prime','Courier New',monospace;text-transform:uppercase;color:var(--ec-tinta);text-decoration:none}
body.l-encino .ec-nav a:hover{text-decoration:underline}
.ec-ciudad{position:absolute;right:0;top:50%;transform:translateY(-50%);margin:0!important}
.ec-barra.con-logo .ec-barra-in{height:60px}
.ec-logo{position:absolute;left:0;top:50%;transform:translateY(-50%);display:flex;align-items:center}
body.l-encino .ec-logo .logo{height:44px;width:auto;max-width:170px;object-fit:contain;display:block}
.ec-barra.con-logo .ec-circulo.fijo{top:70px}
body.l-encino .ec-menu{display:none;position:static;margin:0;padding:0;border:0;background:none;box-shadow:none;border-radius:0}
.ec-menu summary{list-style:none;cursor:pointer;display:flex;align-items:center;min-height:42px;padding:0 8px;margin:0!important}
.ec-menu summary::-webkit-details-marker{display:none}
body.l-encino .ec-menu summary::after{display:none}
body.l-encino .ec-barra .ec-panel{position:absolute;left:0;right:0;top:100%;background:var(--ec-crema);border-bottom:1px solid var(--ec-tinta);padding:10px 0 20px;display:flex;flex-direction:column;align-items:center;z-index:3}
body.l-encino .ec-panel a{font:400 26px/1.3 'EB Garamond',Georgia,serif;color:var(--ec-tinta);text-decoration:none;padding:6px 0}
.ec-circulo.fijo{position:fixed;right:clamp(14px,1.4vw,20px);top:52px;z-index:60;box-shadow:0 6px 20px rgba(0,0,0,.12)}
/* cabecera y foto */
.ec-cab{position:relative;display:flex;justify-content:center;align-items:center;min-height:clamp(110px,10vw,140px);padding:18px clamp(16px,1.4vw,20px)}
.ec-frase-chica{position:absolute;left:clamp(16px,1.4vw,20px);top:50%;transform:translateY(-50%);max-width:22ch;margin:0!important}
.ec-hero-foto{position:relative;height:clamp(420px,62vw,860px);overflow:hidden;background:var(--ec-arena)}
body.l-encino .ec-hero-foto figure{position:absolute;inset:0;margin:0}
.ec-hero-foto img{width:100%;height:100%;object-fit:cover}
.ec-hero-foto figure::after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,rgba(20,18,15,.55))}
.ec-hero-txt{position:absolute;left:clamp(16px,1.4vw,20px);right:clamp(16px,1.4vw,20px);bottom:clamp(20px,3vw,44px);display:grid;grid-template-columns:auto minmax(0,1fr);gap:20px;align-items:baseline;color:#FFFFFF}
.ec-hero-foto.sin-foto .ec-hero-txt{color:var(--ec-tinta)}
.ec-hero-txt .ec-maq{margin:0!important;color:inherit}
body.l-encino .ec-hero h1{font-size:clamp(26px,2.4vw,34px);line-height:1.2;max-width:19em;margin:0;color:inherit}
/* bosque */
.ec-bosque{padding:clamp(50px,5vw,80px) 0 clamp(50px,5vw,80px)}
.ec-bosque-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,2vw,30px);align-items:start}
.ec-bosque-g .ec-fig{justify-self:end}
.ec-fig{display:flex;align-items:flex-end;gap:10px}
.ec-fig-pie{writing-mode:vertical-rl;transform:rotate(180deg);font:400 10.5px/1.3 'Courier Prime',monospace;text-transform:uppercase;color:#8A8E8E}
.ec-fig-caja{display:grid;place-items:center;width:clamp(80px,7vw,104px);aspect-ratio:4/5;background:var(--ec-arena);color:#3A3330;padding:10px}
.ec-fig-caja svg{width:100%;height:auto}
.ec-bosque .ec-p{font-size:clamp(18px,1.4vw,20px);max-width:22em}
/* la casa */
.ec-sobre{padding:0 0 clamp(70px,7vw,110px)}
.ec-raya{border-top:1px solid var(--ec-tinta);margin-bottom:clamp(40px,4vw,60px)}
.ec-sobre-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:30px}
.ec-sobre-g.sin-foto{grid-template-columns:minmax(0,1fr)}
.ec-sobre-fotos{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:20px;align-items:start}
body.l-encino .ec-sobre-fotos figure{margin:0}
.ec-sobre-fotos .alta{grid-column:2;grid-row:1}
.ec-sobre-fotos .chica{grid-column:1;grid-row:1;margin-top:clamp(120px,14vw,220px)!important}
.ec-sobre-g.f1 .ec-sobre-fotos{grid-template-columns:minmax(0,1fr)}
.ec-sobre-g.f1 .ec-sobre-fotos .alta{grid-column:1}
.ec-sobre-fotos img{width:100%;object-fit:cover}
.ec-sobre-fotos .alta img{aspect-ratio:4/5}
.ec-sobre-fotos .chica img{aspect-ratio:4/5}
.ec-sobre .ec-p{font-size:clamp(17px,1.3vw,19px);max-width:20em}
/* habitaciones */
.ec-sv{padding:0 0 clamp(70px,7vw,110px)}
.ec-sv-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:var(--ec-arena);min-height:clamp(460px,48vw,700px)}
.ec-sv-g.sin-foto{grid-template-columns:minmax(0,1fr);min-height:0}
body.l-encino .ec-sv-g figure{margin:0;overflow:hidden}
.ec-sv-g img{width:100%;height:100%;object-fit:cover}
.ec-sv-txt{display:flex;flex-direction:column;justify-content:center;padding:clamp(40px,5vw,80px) clamp(20px,4vw,60px)}
.ec-cuartos{list-style:none;margin:clamp(40px,4vw,60px) 0 0;padding:0;border-top:1px solid var(--ec-tinta)}
.ec-cuartos li{display:grid;grid-template-columns:60px minmax(0,1fr) minmax(0,1.2fr) auto;gap:20px;align-items:baseline;padding:20px 0;border-bottom:1px solid rgba(52,54,54,.3)}
body.l-encino .ec-cuartos h3{font-size:clamp(24px,2.1vw,30px);margin:0}
.ec-cuartos p{font:400 18px/1.35 'EB Garamond',Georgia,serif;margin:0}
.ec-precio{display:flex;flex-direction:column;align-items:flex-end;gap:2px;text-align:right}
.ec-precio .ec-maq{margin:0!important}
/* galería */
.ec-trabajo{padding:0 0 clamp(70px,7vw,110px)}
.ec-tr-cab{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:30px;align-items:end;margin-bottom:clamp(30px,3vw,50px)}
.ec-galeria{display:grid;gap:30px 20px}
.ec-galeria.c1{grid-template-columns:minmax(0,1fr)}.ec-galeria.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.ec-galeria.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.ec-galeria.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
body.l-encino .ec-galeria figure{margin:0}
.ec-galeria a{display:block;overflow:hidden}
.ec-galeria img{width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .8s}
.ec-galeria a:hover img{transform:scale(1.03)}
.ec-galeria figcaption{padding-top:8px;margin:0!important;color:#6F7373}
/* opiniones */
.ec-res{padding:0 0 clamp(70px,7vw,110px)}
.ec-res-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:var(--ec-topo);color:#F3ECE3;min-height:clamp(460px,48vw,700px)}
.ec-res-g.sin-foto{grid-template-columns:minmax(0,1fr);min-height:0}
.ec-res-txt{display:flex;flex-direction:column;justify-content:center;padding:clamp(40px,5vw,80px) clamp(20px,4vw,60px)}
.ec-res-txt .ec-maq{color:#E6DACB}
body.l-encino .ec-op,body.l-encino .ec-op-chica{margin:0 0 26px;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
body.l-encino .ec-op p{font:400 clamp(26px,2.4vw,34px)/1.22 'EB Garamond',Georgia,serif;color:#F3ECE3;margin:0 0 12px;max-width:14em}
body.l-encino .ec-op-chica p{font:400 clamp(17px,1.3vw,19px)/1.35 'EB Garamond',Georgia,serif;color:#F3ECE3;margin:0 0 8px;max-width:22em}
body.l-encino .ec-res cite{font-style:normal;color:#E6DACB}
body.l-encino .ec-res-g>figure{margin:0;overflow:hidden}
.ec-res-g>figure img{width:100%;height:100%;object-fit:cover}
.ec-cap img{max-width:360px;width:100%;height:auto}
/* proceso */
.ec-proceso{padding:0 0 clamp(70px,7vw,110px)}
.ec-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px;border-top:1px solid var(--ec-tinta);padding-top:20px}
.ec-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
body.l-encino .ec-pasos h3{font-size:clamp(22px,1.9vw,27px);margin:0 0 8px}
.ec-pasos p{font:400 18px/1.35 'EB Garamond',Georgia,serif;margin:0;max-width:18em}
/* preguntas */
body.l-encino #faq{padding:0 0 clamp(70px,7vw,110px)}
body.l-encino #faq .wrap{max-width:1440px;padding:0 clamp(16px,1.4vw,20px)}
body.l-encino #faq h2{font:400 12px/1.45 'Courier Prime',monospace;text-transform:uppercase;margin:0 0 12px}
body.l-encino #faq details{border:0;border-top:1px solid rgba(52,54,54,.35);padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
body.l-encino #faq details:last-of-type{border-bottom:1px solid rgba(52,54,54,.35)}
body.l-encino #faq summary{display:flex;justify-content:space-between;gap:20px;align-items:baseline;padding:16px 0;font:400 clamp(22px,1.9vw,27px)/1.25 'EB Garamond',Georgia,serif;color:var(--ec-tinta);cursor:pointer;list-style:none}
body.l-encino #faq summary::-webkit-details-marker{display:none}
body.l-encino #faq summary::after{content:"+";font:400 14px/1 'Courier Prime',monospace;color:var(--ec-cafe);transition:transform .25s}
body.l-encino #faq details[open] summary::after{transform:rotate(45deg)}
body.l-encino #faq details p{font:400 19px/1.4 'EB Garamond',Georgia,serif;color:var(--ec-tinta);margin:0;padding:0 0 18px;max-width:34em}
/* equipo y video */
body.l-encino .g-eq{margin-bottom:60px}
/* pie */
.ec-contacto{background:var(--ec-carbon);color:var(--ec-crema);padding:clamp(80px,9vw,140px) 0 clamp(40px,4vw,60px)}
.ec-contacto .ec-maq{color:var(--ec-crema)}
.ec-contacto .ec-gris{opacity:.7}
.ec-contacto a{color:var(--ec-crema);text-decoration:none}
.ec-contacto a:hover{text-decoration:underline}
.ec-nombre.claro{color:#E9DFD3;margin:0 0 20px}
body.l-encino .ec-contacto .ec-circulo{color:var(--ec-crema)!important;text-decoration:none}
body.l-encino .ec-pie{margin:0;border:0;background:var(--ec-carbon);color:rgba(240,236,230,.55);padding:20px 0 90px;text-align:left}
.ec-pie .ec-in{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}
.ec-pie .ec-maq{margin:0!important}
.ec-pie nav{display:flex;flex-wrap:wrap;gap:4px 18px}
body.l-encino .ec-pie a{background:none;border:0;padding:0;min-height:0;margin:0;color:var(--ec-crema);text-decoration:none}
body.l-encino .ec-pie p a:not(.pie-logo){color:inherit;text-decoration:underline}
body.l-encino .wa{background:var(--ec-cafe)}
@media (prefers-reduced-motion:reduce){.ec-circulo,.ec-galeria img,body.l-encino #faq summary::after{transition:none}}
@media (max-width:900px){
  body.l-encino .ec-barra .ec-nav,.ec-ciudad{display:none}
  body.l-encino .ec-logo .logo{max-width:120px}
  body.l-encino .ec-menu{display:block}
  .ec-cab{flex-direction:column;gap:12px}
  .ec-frase-chica{position:static;transform:none;text-align:center}
  .ec-sobre-g,.ec-sv-g,.ec-res-g{grid-template-columns:minmax(0,1fr)}
  .ec-sv-g figure,.ec-res-g>figure{aspect-ratio:4/3}
  .ec-cuartos li{grid-template-columns:44px minmax(0,1fr)}
  .ec-cuartos li>p{grid-column:2}
  .ec-precio{align-items:flex-start;text-align:left}
  .ec-galeria.c3,.ec-galeria.c4{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ec-pasos,.ec-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .ec-hero-txt{grid-template-columns:minmax(0,1fr);gap:8px}
}
@media (max-width:560px){
  .ec-bosque-g{grid-template-columns:minmax(0,1fr)}
  .ec-bosque-g .ec-fig{justify-self:start}
  .ec-tr-cab{grid-template-columns:minmax(0,1fr)}
  .ec-galeria.c2,.ec-galeria.c3,.ec-galeria.c4{grid-template-columns:minmax(0,1fr)}
  .ec-circulo.fijo{width:64px;height:64px;font-size:15px;top:50px}
  .ec-sobre-fotos .chica{margin-top:60px!important}
}
`;
