// Opción BL "Silueta" (8-dic-2026). Única referencia: bloomdentalgroup.com (consultorio dental en San Mateo, California).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo blanco, texto gris (#333) en Raleway delgada; titulares en Playfair Display muy negra; un azul (#1E6FD0) en
//    el botón, los títulos de las ventajas y los íconos de línea.
// 2. Barra blanca delgada: ligas en mayúsculas chicas y grises y el botón azul rectangular "Book an appointment" en
//    Playfair. El logotipo vive en una caja blanca encimada a la portada y pasa a la barra al bajar.
// 3. Portada sin foto: una ilustración plana de la ciudad (cielo azul pálido, un sol amarillo enorme, edificios en cafés,
//    grises y arenas, un puente con su cable y nubes; aquí, en lugar de la pirámide y el puente, una iglesia de dos torres) y, a la derecha, el titular negro en tres renglones con el botón.
// 4. Texto centrado en Raleway delgada, la lista de especialidades en mayúsculas y una rayita gris.
// 5. Tres opiniones centradas, cada una con su sello (Zocdoc, Google, Yelp), la cita chica y el nombre en Playfair.
// 6. Fotos a todo lo ancho que se mueven más lento que la página (el doctor, el consultorio, las pastas de dientes).
// 7. Cuatro ventajas: ícono geométrico de línea azul, título azul en Playfair y texto delgado.
// 8. Pie gris oscuro en tres columnas centradas (horario, ubicación, correo y teléfono) con títulos en Playfair blanca.
// Letra: Playfair Display y Raleway (Google Fonts); Gotham del pie → Montserrat.
//
// Técnica: la ilustración es un SVG propio (el cielo y el sol toman el tono de la marca); CSS nativo; un script corto
// pasa el logotipo a la barra, mueve las fotos con la página (quietas con prefers-reduced-motion) y cierra el menú.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BL = { titulos: 'Playfair Display', cuerpo: 'Raleway', ui: 'Raleway', estilo: 'elegante' };
export const URL_FUENTES_BL = 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Raleway:wght@300;400;500&family=Montserrat:wght@400&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999.218.7430 (como el del modelo); si no, como venga. */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)}.${x.slice(3, 6)}.${x.slice(6)}`;
}

/** El nombre en renglones para la caja del logotipo: una palabra por renglón (las cortas se juntan), tres como máximo. */
export function renglones(nombre) {
  const ps = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  const out = [];
  for (const p of ps) {
    const u = out[out.length - 1];
    if (u && (u.length + p.length < 9 || /^(de|del|la|las|el|los|y|e)$/i.test(p) || out.length >= 3)) out[out.length - 1] = `${u} ${p}`;
    else out.push(p);
  }
  return out;
}

// Íconos geométricos de línea, como los del modelo (estallido, círculos y triángulos, diamante, círculo y cuadro…).
const ICONOS = [
  '<path d="M32 6v14M32 44v14M6 32h14M44 32h14M14 14l9 9M41 41l9 9M50 14l-9 9M23 41l-9 9"/>',
  '<circle cx="20" cy="15" r="7"/><circle cx="44" cy="15" r="7"/><path d="M12 32l14 11-14 11zM52 32L38 43l14 11z"/>',
  '<path d="M8 22l24-12 24 12-24 34z"/><path d="M8 22h48"/>',
  '<circle cx="40" cy="15" r="9"/><path d="M8 58V24l24 20v14zM32 34h24v24H32"/>',
  '<rect x="10" y="10" width="44" height="44" rx="22"/><path d="M10 32h44M32 10v44"/>',
  '<path d="M32 8l24 42H8z"/><circle cx="32" cy="36" r="8"/>',
];
const icono = (k) => `<svg class="sl-icono" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">${ICONOS[k % ICONOS.length]}</svg>`;

/** La ilustración de la portada: cielo y sol (del tono de la marca), edificios planos, un puente con su cable y nubes. */
function ciudad() {
  const ed = [
    [70, 380, 110, '#5E6160'], [170, 300, 58, '#7B4B37'], [200, 360, 40, '#8A5A44'], [262, 450, 112, '#B39A7F'],
    [520, 250, 86, '#9DB0AC'], [610, 330, 70, '#A98F8C'], [700, 300, 112, '#D7C38C'], [820, 470, 96, '#E8C59D'],
    [330, 470, 130, '#958583'], [1010, 480, 88, '#C9B08E'], [1110, 430, 70, '#A39A8F'], [1190, 500, 120, '#DDBF9A'], [1320, 455, 80, '#8E8A86'],
  ].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${620 - y}" fill="${c}"/>`).join('');
  return `<svg class="sl-ciudad" viewBox="0 0 1440 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="1440" height="620" fill="var(--sl-cielo)"/><circle cx="660" cy="170" r="300" fill="var(--sl-sol)"/>${ed}<g fill="#C49384"><rect x="455" y="330" width="190" height="290"/><rect x="455" y="235" width="48" height="110"/><rect x="597" y="235" width="48" height="110"/><rect x="461" y="205" width="36" height="32"/><rect x="603" y="205" width="36" height="32"/><path d="M463 206a16 16 0 0 1 32 0zM605 206a16 16 0 0 1 32 0z"/><rect x="477" y="168" width="4" height="24"/><rect x="619" y="168" width="4" height="24"/><polygon points="520,330 550,290 580,330"/></g><path d="M530 620V455a20 20 0 0 1 40 0v165" fill="#8E6457"/><circle cx="550" cy="380" r="16" fill="#8E6457"/><path d="M386 250v370" stroke="#3C3B3A" stroke-width="7"/><path d="M-20 560Q190 420 386 255Q620 420 900 545T1460 600" stroke="#3C3B3A" stroke-width="4" fill="none"/><g fill="#FFFFFF" opacity=".72"><rect x="560" y="470" width="260" height="70" rx="35"/><rect x="720" y="500" width="300" height="70" rx="35"/><rect x="1080" y="540" width="280" height="60" rx="30"/><rect x="-40" y="560" width="300" height="70" rx="35"/></g></svg>`;
}

/** Portada: la ilustración, la caja blanca del logotipo y el titular negro con el botón de la marca. */
export function portadaSilueta({ titular, marcaCaja, wa, cta }) {
  return `<section class="sl-hero" id="inicio">${ciudad()}<a class="sl-caja" href="#inicio">${marcaCaja}</a><div class="sl-hero-txt"><h1>${esc(titular)}</h1><a class="sl-boton grande"${wa}>${esc(cta)}</a></div></section>`;
}

/** Texto centrado, las especialidades en mayúsculas y la rayita gris. */
export function introSilueta({ titulo, texto, lista }) {
  if (!texto && !lista.length) return '';
  return `<section class="sl-intro" id="sobre"><div class="sl-in"><h2 class="sl-etiqueta">${esc(titulo)}</h2>${texto ? parrafosHTML(texto, 'sl-intro-p') : ''}${lista.length ? `<ul class="sl-esp">${lista.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<span class="sl-raya" aria-hidden="true"></span></div></section>`;
}

/** Tres opiniones centradas: estrellas (en lugar del sello de cada plataforma), la cita chica y el nombre en Playfair. */
export function resenasSilueta({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const est = '<span class="sl-estrellas" aria-label="5 de 5">★★★★★</span>';
  const tjs = testimonios.map((x) => `<blockquote class="sl-op">${est}<p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Paciente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="sl-op sl-cap">${img(x)}</figure>`).join('');
  const n = Math.min(testimonios.length + capturas.length, 3);
  return `<section class="sl-res" id="resenas"><div class="sl-in"><h2 class="sl-etiqueta">${esc(titulo)}</h2><div class="sl-ops n${n}">${tjs}${caps}</div></div></section>`;
}

/** Foto a todo lo ancho que se mueve más lento que la página; con pie si es de quien atiende. */
export function bandaSilueta({ foto, img, pie }) {
  if (!foto) return '';
  return `<figure class="sl-banda${pie ? ' quien' : ''}">${img(foto)}${pie ? `<figcaption>${esc(pie)}</figcaption>` : ''}</figure>`;
}

/** Ventajas (servicios): ícono de línea, título de la marca en Playfair y texto delgado. */
export function serviciosSilueta({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g, k) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<li>${icono(k)}<div><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}<p class="sl-mas">${precio ? `<b>${esc(precio)}</b>` : ''}<a${waFoto({ nombre: g.nombre })}>Preguntar</a></p></div></li>`;
  }).join('');
  return `<section class="sl-sv" id="servicios"><div class="sl-in"><h2>${esc(titulo)}</h2>${texto ? `<p class="sl-intro-p">${esc(texto)}</p>` : ''}<ul class="sl-ventajas">${lis}</ul></div></section>`;
}

/** Proceso: columnas centradas con el número grande en Playfair de la marca. */
export function procesoSilueta({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><b>${String(k + 1).padStart(2, '0')}</b><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="sl-proceso" id="proceso"><div class="sl-in"><h2>${esc(titulo)}</h2><ol class="sl-pasos n${Math.min(pasos.length, 4)}">${lis}</ol></div></section>`;
}

/** Galería: cuadros parejos con una línea blanca entre ellos. */
export function trabajoSilueta({ titulo, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`;
  return `<section class="sl-trabajo" id="trabajo"><div class="sl-in"><h2>${esc(titulo)}</h2><div class="sl-galeria n${Math.min(fotos.length, 3)}">${fotos.map(fig).join('')}</div></div></section>`;
}

/** Pie gris oscuro en tres columnas centradas: horario, ubicación, correo y teléfono; la zona en letra chica. */
export function contactoSilueta({ titulo, horario, dir, email, tel, wa, zona, cta, nombre }) {
  const horas = String(horario || '').split(/[;]\s*/).filter(Boolean);
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const cols = [
    horas.length ? `<div><h3>Horario</h3>${horas.map((h) => `<p>${esc(h)}</p>`).join('')}</div>` : '',
    dir ? `<div><h3>Ubicación</h3><p>${esc(dir)}</p><p><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a></p></div>` : '',
    email || tel ? `<div><h3>${email && tel ? 'Correo y teléfono' : email ? 'Correo' : 'Teléfono'}</h3>${email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ''}${tel ? `<p><a${wa}>${esc(telefono(tel))}</a></p>` : ''}</div>` : '',
  ].filter(Boolean);
  return `<section class="sl-contacto" id="contacto"><div class="sl-in"><h2 class="sl-etiqueta">${esc(titulo)}</h2><div class="sl-cols n${Math.max(cols.length, 1)}">${cols.join('')}</div><p class="sl-ct-b"><a class="sl-boton grande"${wa}>${esc(cta)}</a></p>${zona ? `<p class="sl-zona">${esc(zona)}</p>` : ''}</div></section>`;
}

/** Logotipo: el del cliente, o el nombre en mayúsculas delgadas (en renglones dentro de la caja, en uno en la barra). */
export function marcaSilueta({ logoHTML, nombre, caja }) {
  if (/<img/.test(logoHTML || '')) return `<span class="sl-marca con-logo">${logoHTML}</span>`;
  return caja ? `<span class="sl-marca">${renglones(nombre).map((r) => `<span>${esc(r)}</span>`).join('')}</span>` : `<span class="sl-marca"><span>${esc(nombre)}</span></span>`;
}

/** Barra blanca delgada: logotipo (aparece al bajar), ligas grises en mayúsculas y el botón; menú de tres rayas en celular. */
export function barraSilueta({ marca, navs, wa, cta }) {
  const links = navs.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra sl-barra"><div class="in"><a class="sl-logo" href="#inicio">${marca}</a><nav class="sl-nav">${links}<a class="sl-boton"${wa}>${esc(cta)}</a></nav><details class="sl-menu"><summary aria-label="Menú"><span></span><span></span><span></span></summary><nav class="sl-panel">${links}<a class="sl-boton grande"${wa}>${esc(cta)}</a></nav></details></div></header>`;
}

export const JS_SILUETA = `<script>(()=>{const m=document.querySelector('.sl-menu');if(m){m.querySelectorAll('.sl-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})}
const b=document.querySelector('.sl-barra'),c=document.querySelector('.sl-caja');if(b){if(c&&'IntersectionObserver'in window)new IntersectionObserver(([e])=>b.classList.toggle('ver-logo',!e.isIntersecting),{rootMargin:'-60px 0px 0px 0px'}).observe(c);else b.classList.add('ver-logo')}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const fs=[...document.querySelectorAll('.sl-banda img')];if(!fs.length)return;let pend=false;
const mover=()=>{pend=false;const H=innerHeight;for(const i of fs){const r=i.parentElement.getBoundingClientRect();if(r.bottom<0||r.top>H)continue;const k=(r.top+r.height/2-H/2)/(H+r.height);i.style.transform='translate3d(0,'+(k*-22).toFixed(2)+'%,0)'}};
addEventListener('scroll',()=>{if(!pend){pend=true;requestAnimationFrame(mover)}},{passive:true});mover()})();</script>`;

export function retocarSilueta(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraSilueta(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => `<footer class="sl-pie"><div class="sl-in"><p>${dentro}</p></div></footer>`);
}

export const CSS_SILUETA = `
body.l-silueta{--sl-azul:var(--p);--sl-cielo:var(--banda);--sl-sol:#F6F1C2;--sl-tinta:#333333;--sl-negro:#222222;--sl-gris:#777777;--sl-oscuro:#3A3A3A;background:#FFFFFF;color:var(--sl-tinta);font-family:'Raleway',system-ui,sans-serif;font-weight:300;font-size:15px}
body.l-silueta h1,body.l-silueta h2,body.l-silueta h3{font-family:'Playfair Display',Georgia,serif;font-weight:900;letter-spacing:0;text-transform:none;color:var(--sl-negro)}
body.l-silueta img,body.l-silueta figure{border-radius:0}
.sl-in{max-width:1180px;margin:0 auto;padding:0 clamp(16px,4vw,48px)}
.sl-boton{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:30px;padding:6px 10px;background:var(--sl-azul);color:#FFFFFF!important;font:700 12px/1.2 'Playfair Display',Georgia,serif;text-decoration:none!important;border-radius:0;transition:filter .2s}
.sl-boton:hover{filter:brightness(1.12)}
.sl-boton.grande{min-height:48px;padding:10px 18px;font-size:clamp(16px,1.3vw,18px)}
body.l-silueta .sl-etiqueta{font:400 12px/1.4 'Raleway',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--sl-gris);margin:0 0 26px;text-align:center}
/* barra */
body.l-silueta .sl-barra{position:sticky;top:0;z-index:50;background:#FFFFFF;border:0;box-shadow:0 1px 3px rgba(0,0,0,.12)}
body.l-silueta .sl-barra .in{display:flex;align-items:center;justify-content:space-between;gap:24px;height:60px;max-width:1440px;padding:0 clamp(16px,6.5vw,94px)}
.sl-logo{display:block;min-width:0;max-width:100%;text-decoration:none;color:var(--sl-negro);opacity:0;visibility:hidden;transition:opacity .3s,visibility .3s}
.sl-barra.ver-logo .sl-logo{opacity:1;visibility:visible}
.sl-marca{display:flex;flex-direction:column;min-width:0;max-width:100%;font:400 19px/1.18 'Raleway',sans-serif;letter-spacing:.02em;text-transform:uppercase;color:var(--sl-negro)}
.sl-marca>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl-marca .logo{height:40px;width:auto;align-self:flex-start}
body.l-silueta .sl-nav{display:flex;align-items:center;gap:clamp(12px,1.5vw,22px);flex:0 1 auto;min-width:0}
.sl-nav a:not(.sl-boton){font:400 11px/1.2 'Raleway',sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#666666;text-decoration:none;white-space:nowrap}
.sl-nav a:not(.sl-boton):hover{color:var(--sl-azul)}
.sl-nav .sl-boton{white-space:nowrap}
body.l-silueta .sl-menu{display:none;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.sl-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:4px;width:40px;height:40px;padding:0 10px;cursor:pointer;position:relative;z-index:2}
.sl-menu summary::-webkit-details-marker{display:none}
.sl-menu summary span{display:block;height:2px;background:var(--sl-negro);transition:transform .25s,opacity .25s}
.sl-menu[open] summary span:nth-child(1){transform:translateY(6px) rotate(45deg)}
.sl-menu[open] summary span:nth-child(2){opacity:0}
.sl-menu[open] summary span:nth-child(3){transform:translateY(-6px) rotate(-45deg)}
body.l-silueta .sl-barra .sl-panel{position:fixed;left:0;right:0;top:60px;padding:10px 24px 30px;background:#FFFFFF;display:flex;flex-direction:column;box-shadow:0 18px 30px rgba(0,0,0,.12);z-index:1}
.sl-panel a:not(.sl-boton){font:400 14px/1.2 'Raleway',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--sl-tinta);text-decoration:none;padding:16px 0;border-bottom:1px solid #EEEEEE}
.sl-panel .sl-boton{margin-top:22px;align-self:flex-start}
/* portada */
.sl-hero{position:relative;height:clamp(560px,calc(100svh - 60px),840px);overflow:hidden;background:var(--sl-cielo)}
.sl-ciudad{position:absolute;inset:0;width:100%;height:100%;display:block}
.sl-caja{position:absolute;left:0;top:clamp(24px,3vw,44px);z-index:2;background:#FFFFFF;padding:16px 18px;text-decoration:none;max-width:min(320px,calc(100% - 32px))}
.sl-caja .sl-marca{font-size:clamp(16px,1.3vw,19px)}
.sl-caja .sl-marca>span{white-space:normal}
.sl-caja .sl-marca .logo{height:64px;width:auto;align-self:flex-start}
.sl-hero-txt{position:absolute;left:50%;top:50%;transform:translateY(-58%);width:min(42%,560px);z-index:1}
body.l-silueta .sl-hero h1{font-size:clamp(40px,4.2vw,62px);line-height:1.08;margin:0 0 28px;max-width:9em;color:var(--sl-negro);letter-spacing:-.01em}
/* texto centrado */
.sl-intro{padding:clamp(56px,6vw,90px) 0 clamp(40px,5vw,70px);text-align:center}
.sl-intro-p{font:300 clamp(16px,1.3vw,18px)/1.5 'Raleway',sans-serif;color:var(--sl-tinta);max-width:44em;margin:0 auto 14px}
.sl-esp{list-style:none;margin:30px 0 0;padding:0;display:flex;flex-direction:column;gap:2px}
.sl-esp li{font:300 clamp(15px,1.2vw,17px)/1.45 'Raleway',sans-serif;text-transform:uppercase;letter-spacing:.02em}
.sl-raya{display:block;width:140px;height:1px;background:#BBBBBB;margin:56px auto 0}
/* opiniones */
.sl-res{padding:0 0 clamp(56px,6vw,90px)}
.sl-ops{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(30px,5vw,70px)}
.sl-ops.n1{grid-template-columns:minmax(0,1fr);max-width:520px;margin:0 auto}
.sl-ops.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:820px;margin:0 auto}
body.l-silueta .sl-op{margin:0;border:0;padding:0;background:none;box-shadow:none;border-radius:0;text-align:center;display:flex;flex-direction:column;align-items:center}
.sl-estrellas{font:400 20px/1 Arial,sans-serif;letter-spacing:3px;color:#E8B323;margin:0 0 16px}
.sl-op p{font:300 14px/1.45 'Raleway',sans-serif;margin:0 0 12px;color:var(--sl-tinta)}
body.l-silueta .sl-op cite{font:700 16px/1.3 'Playfair Display',serif;font-style:normal;color:var(--sl-negro)}
.sl-cap img{max-width:100%;height:auto}
/* fotos a todo lo ancho */
body.l-silueta .sl-banda{position:relative;margin:0;height:clamp(300px,42vw,600px);overflow:hidden}
.sl-banda img{position:absolute;left:0;top:-15%;width:100%;height:130%;object-fit:cover;will-change:transform}
.sl-banda.quien img{object-position:50% 22%}
.sl-banda figcaption{position:absolute;left:clamp(16px,6.5vw,94px);bottom:24px;background:#FFFFFF;color:var(--sl-negro);font:700 15px/1.3 'Playfair Display',serif;padding:10px 14px;max-width:calc(100% - 32px)}
/* ventajas */
.sl-sv{padding:clamp(56px,6vw,90px) 0}
body.l-silueta .sl-sv h2,body.l-silueta .sl-proceso h2,body.l-silueta .sl-trabajo h2,body.l-silueta #faq h2{font-size:clamp(32px,3vw,44px);line-height:1.12;text-align:center;margin:0 0 20px}
.sl-sv .sl-intro-p{text-align:center;margin-bottom:10px}
.sl-ventajas{list-style:none;margin:40px auto 0;padding:0;max-width:1100px;display:flex;flex-direction:column;gap:clamp(34px,3.6vw,50px)}
.sl-ventajas li{display:grid;grid-template-columns:64px minmax(0,1fr);gap:clamp(20px,2.4vw,34px);align-items:start}
.sl-icono{fill:none;stroke:var(--sl-azul);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}
body.l-silueta .sl-ventajas h3{font-size:clamp(21px,1.6vw,24px);line-height:1.2;color:var(--sl-azul);margin:6px 0 10px}
.sl-ventajas p{font:300 15px/1.5 'Raleway',sans-serif;margin:0 0 8px;max-width:52em}
.sl-mas{display:flex;gap:16px;align-items:baseline;flex-wrap:wrap}
.sl-mas b{font-weight:500}
.sl-mas a{color:var(--sl-azul);text-decoration:underline;text-underline-offset:3px;font-weight:400}
/* proceso */
.sl-proceso{padding:clamp(56px,6vw,90px) 0;background:#F6F6F6}
.sl-pasos{list-style:none;margin:40px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px clamp(24px,4vw,56px);text-align:center}
.sl-pasos.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.sl-pasos b{display:block;font:900 clamp(40px,3.6vw,52px)/1 'Playfair Display',serif;color:var(--sl-azul);margin:0 0 12px}
body.l-silueta .sl-pasos h3{font-size:20px;font-weight:700;line-height:1.25;margin:0 0 8px}
.sl-pasos p{font:300 15px/1.5 'Raleway',sans-serif;margin:0}
/* galería */
.sl-trabajo{padding:clamp(56px,6vw,90px) 0}
.sl-galeria{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:40px}
.sl-galeria.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
.sl-galeria.n1{grid-template-columns:minmax(0,1fr);max-width:820px;margin-left:auto;margin-right:auto}
body.l-silueta .sl-galeria figure{position:relative;margin:0;overflow:hidden}
.sl-galeria a{display:block}
.sl-galeria img{display:block;width:100%;aspect-ratio:1;object-fit:cover;transition:transform .5s}
.sl-galeria.n1 img{aspect-ratio:16/10}
.sl-galeria a:hover img{transform:scale(1.04)}
.sl-galeria figcaption{position:absolute;left:0;bottom:0;background:#FFFFFF;color:var(--sl-negro);font:700 14px/1.3 'Playfair Display',serif;padding:8px 12px;max-width:100%}
/* preguntas */
body.l-silueta #faq{padding:clamp(56px,6vw,90px) 0}
body.l-silueta #faq .wrap{max-width:900px;padding:0 clamp(16px,4vw,48px)}
body.l-silueta #faq h2{margin-bottom:36px}
body.l-silueta #faq details{border:0;border-bottom:1px solid #DDDDDD;padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-silueta #faq details:first-of-type{border-top:1px solid #DDDDDD}
body.l-silueta #faq summary{font:700 clamp(17px,1.4vw,19px)/1.35 'Playfair Display',serif;color:var(--sl-negro);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:16px;padding:18px 2px}
body.l-silueta #faq summary::-webkit-details-marker{display:none}
body.l-silueta #faq summary::after{content:"+";flex:0 0 auto;color:var(--sl-azul);font:300 26px/1 'Raleway',sans-serif;transition:transform .25s}
body.l-silueta #faq details[open] summary::after{transform:rotate(45deg)}
body.l-silueta #faq details p{font:300 15px/1.55 'Raleway',sans-serif;margin:0 2px 20px}
/* pie oscuro */
.sl-contacto{background:var(--sl-oscuro);color:#FFFFFF;padding:clamp(60px,6.5vw,96px) 0 clamp(30px,3vw,40px);text-align:center}
body.l-silueta .sl-contacto .sl-etiqueta{color:#BBBBBB}
.sl-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 30px;max-width:860px;margin:0 auto}
.sl-cols.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:600px}
.sl-cols.n1{grid-template-columns:minmax(0,1fr)}
body.l-silueta .sl-cols h3{font-size:clamp(22px,1.7vw,25px);color:#FFFFFF;margin:0 0 12px}
.sl-cols p{font:400 14px/1.5 'Montserrat',sans-serif;margin:0;overflow-wrap:anywhere}
.sl-cols a{color:color-mix(in srgb,var(--sl-cielo) 55%,#FFFFFF)!important;text-decoration:underline;text-underline-offset:2px}
.sl-ct-b{margin:46px 0 0}
.sl-zona{font:400 11px/1.6 'Montserrat',sans-serif;color:#CCCCCC;margin:34px auto 0;max-width:60em}
body.l-silueta .sl-pie{margin:0;border:0;background:var(--sl-oscuro);color:#BBBBBB;padding:0 0 90px;text-align:center}
.sl-pie p{margin:0;font:400 11px/1.6 'Montserrat',sans-serif}
body.l-silueta .sl-pie a:not(.pie-logo){background:none;border:0;padding:0;color:inherit;text-decoration:underline}
body.l-silueta .sl-pie .pie-marcas{justify-content:center}
body.l-silueta .wa{background:var(--sl-azul)}
@media (min-width:761px){
  .sl-galeria>figure:last-child:nth-child(3n+1):not(:first-child){grid-column:1/-1}
  .sl-galeria>figure:last-child:nth-child(3n+1):not(:first-child) img{aspect-ratio:3/1}
  .sl-galeria>figure:nth-last-child(2):nth-child(3n+1):not(:first-child){grid-column:span 2}
  .sl-galeria>figure:nth-last-child(2):nth-child(3n+1):not(:first-child) a{height:100%}
  .sl-galeria>figure:nth-last-child(2):nth-child(3n+1):not(:first-child) img{aspect-ratio:auto;height:100%}
}
@media (prefers-reduced-motion:reduce){.sl-boton,.sl-logo,.sl-galeria img,.sl-menu summary span,body.l-silueta #faq summary::after{transition:none}.sl-banda img{top:0;height:100%}}
@media (max-width:1100px){
  body.l-silueta .sl-nav{display:none}
  body.l-silueta .sl-menu{display:block}
}
@media (max-width:760px){
  .sl-marca{font-size:16px}
  .sl-hero{height:auto;min-height:clamp(600px,100svh,760px);display:flex;flex-direction:column}
  .sl-ciudad{top:auto;height:56%}
  .sl-caja{position:relative;top:0;margin:24px 0 0;align-self:flex-start}
  .sl-hero-txt{position:relative;left:auto;top:auto;transform:none;width:auto;padding:34px 16px 0}
  body.l-silueta .sl-hero h1{font-size:clamp(36px,10vw,44px);margin-bottom:22px}
  .sl-ops,.sl-ops.n2{grid-template-columns:minmax(0,1fr);gap:48px}
  .sl-ventajas li{grid-template-columns:minmax(0,1fr);gap:14px;justify-items:start}
  .sl-pasos,.sl-pasos.n4{grid-template-columns:minmax(0,1fr)}
  .sl-galeria,.sl-galeria.n2{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
  .sl-galeria.n1{grid-template-columns:minmax(0,1fr)}
  .sl-galeria>figure:last-child:nth-child(2n+1){grid-column:1/-1}
  .sl-galeria>figure:last-child:nth-child(2n+1) img{aspect-ratio:2/1}
  .sl-galeria figcaption{font-size:12px;padding:6px 8px}
  .sl-cols,.sl-cols.n2{grid-template-columns:minmax(0,1fr)}
  .sl-banda.quien img{object-position:50% 22%}
.sl-banda figcaption{left:16px;bottom:16px}
}
`;
