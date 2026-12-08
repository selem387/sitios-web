// Opción BJ "Pétalo" (8-dic-2026). Única referencia: frauenarztpraxis-reisinger.de (ginecóloga en Neutraubling, Alemania).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo rubor (#FEF7F7), texto café grisáceo (#494334), un rosa (#DB9A9E) en titulares, cintas y tarjetas, y un verde
//    olivo (#8C9965) solo en los botones; fotos con esquinas de 30 px.
// 2. Barra rubor: logotipo (flor en círculo y el nombre con remates), ligas al centro y, a la derecha, un círculo rosa
//    con teléfono y un círculo olivo con calendario ("Termin vereinbaren").
// 3. Portada: "Die besondere" chico y el titular Ogg rosa de 80 px; párrafo, botón olivo con calendario y liga subrayada;
//    a la derecha dos fotos redondeadas encimadas (la del consultorio y la de la doctora) y un arco finísimo detrás.
// 4. Cinta rosa redondeada con letras grandes que corren ("Praxisurlaub … Ab 09. November …").
// 5. Foto grande redondeada de la doctora que se deslava hacia abajo, su firma chica y la cita centrada con remates.
// 6. "Bestens aufgehoben – in allen Phasen des Frauseins": titular rosa, texto y lista de servicios con un círculo y una
//    flecha, separados por líneas rosas.
// 7. "Die Praxis": tarjeta rosa encimada a una foto y un mosaico de fotos redondeadas con una tarjeta rosa pálido de texto.
// 8. La doctora: foto, tarjeta rosa con cifras grandes separadas por líneas (5 · +265 · 44 %), cita rosa y desplegables.
// 9. Opiniones en letra con remates rosa, grandes; equipo con un bloque olivo detrás; horario, contacto y mapa.
// Letra: Ogg → Cormorant Garamond; Centra → DM Sans.
//
// Técnica: CSS nativo; la cinta corre con una animación CSS que se detiene con prefers-reduced-motion; un script corto
// cierra el menú del celular.
import { esc, parrafosHTML, fraseDe } from '../../kit/utiles.js';

export const PAR_BJ = { titulos: 'Cormorant Garamond', cuerpo: 'DM Sans', ui: 'DM Sans', estilo: 'elegante' };
export const URL_FUENTES_BJ = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=DM+Sans:wght@400;500&display=swap';

/** Teléfono legible: los últimos 10 dígitos como 999 218 7430 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

/** Cifra en dos partes: el número grande ("+265", "44%") y lo que dice. Si no empieza con número, null. */
export function cifra(texto) {
  const m = String(texto || '').trim().match(/^([#+$]?\s?\d[\d.,]*\s?(?:%|[MK]\b|mil\b)?\+?)\s*(.*)$/i);
  return m ? { n: m[1].replace(/\s+/g, ''), t: m[2] } : null;
}

const CAL = '<svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true"><rect x="2" y="3.5" width="14" height="12.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 7.5h14M6 1.5v4M12 1.5v4" stroke="currentColor" stroke-width="1.4"/><path d="M5 10h1.5M8.3 10h1.5M11.6 10h1.5M5 13h1.5M8.3 13h1.5" stroke="currentColor" stroke-width="1.4"/></svg>';
const TEL = '<svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true"><path d="M6 2.5l1.7 3.6-1.5 1.3a9 9 0 0 0 4.4 4.4l1.3-1.5 3.6 1.7V15a1 1 0 0 1-1 1A13 13 0 0 1 2 3.5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const FLOR = '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle cx="18" cy="18" r="18" fill="currentColor"/><path d="M18 27V16M18 16c-1.5-3-1.5-6 0-8 1.5 2 1.5 5 0 8zM18 19c-3-.5-5.5-2.5-6.5-5.5 3 .2 5.5 2.4 6.5 5.5zM18 19c3-.5 5.5-2.5 6.5-5.5-3 .2-5.5 2.4-6.5 5.5zM12.5 21c1.5 3 3.5 5 5.5 6 2-1 4-3 5.5-6" fill="none" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PIN = '<svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true"><path d="M9 16.5s5-5 5-9a5 5 0 0 0-10 0c0 4 5 9 5 9z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="9" cy="7.5" r="1.8" fill="currentColor"/></svg>';
const CORREO = '<svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true"><rect x="2" y="4" width="14" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.5 4.8L9 10l6.5-5.2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

/** Portada: renglón chico y titular rosa; texto, botón olivo con calendario y liga; dos fotos redondeadas encimadas. */
export function portadaPetalo({ ante, titular, subtitulo, foto, foto2, img, enPortada, wa, cta }) {
  [foto, foto2].forEach((x) => x?.url && enPortada.add(x.url));
  const fotos = foto?.url ? `<div class="pe-hero-fotos${foto2 ? '' : ' una'}"><figure class="pe-f1">${img(foto, { eager: true })}</figure>${foto2 ? `<figure class="pe-f2">${img(foto2, { eager: true })}</figure>` : ''}</div>` : '';
  return `<section class="pe-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="pe-in"><div class="pe-hero-txt">${ante ? `<p class="pe-ante">${esc(ante)}</p>` : ''}<h1>${esc(titular)}</h1>${subtitulo ? `<p class="pe-p">${esc(subtitulo)}</p>` : ''}<p class="pe-bots"><a class="pe-boton"${wa}>${CAL}<span>${esc(cta)}</span></a><a class="pe-liga" href="#contacto">Contacto</a></p></div>${fotos}</div></section>`;
}

/** Cinta rosa redondeada con los avisos en letra grande que corren (dos copias para que el corrido no tenga corte). */
export function cintaPetalo({ avisos }) {
  if (!avisos.length) return '';
  const uno = avisos.map(([g, c]) => `<span><b>${esc(g)}</b>${c ? `<i>${esc(c)}</i>` : ''}</span>`).join('');
  return `<div class="pe-cinta-caja"><div class="pe-cinta" role="marquee" aria-label="${esc(avisos.map((a) => a.filter(Boolean).join(': ')).join('. '))}"><div class="pe-cinta-pista" aria-hidden="true">${uno}${uno}</div></div></div>`;
}

/** Quién te atiende: foto grande redondeada que se deslava, la firma chica y la primera frase como cita centrada. */
export function sobrePetalo({ titulo, texto, foto, img, firma }) {
  if (!texto) return '';
  const primera = fraseDe(texto);
  const corta = primera && primera.length <= 140 && !/…$/.test(primera);
  const resto = corta ? String(texto).replace(/\s+/g, ' ').trim().slice(primera.length).trim() : texto;
  return `<section class="pe-sobre${foto ? '' : ' sin-foto'}" id="sobre"><div class="pe-in"><div class="pe-sobre-caja">${foto ? `<figure class="pe-sobre-foto">${img(foto)}</figure>` : ''}<div class="pe-sobre-txt"><h2 class="pe-chico">${esc(titulo)}${firma ? ` · ${esc(firma)}` : ''}</h2>${corta ? `<p class="pe-cita">&ldquo;${esc(primera)}&rdquo;</p>` : ''}${resto ? parrafosHTML(resto, 'pe-p') : ''}</div></div></div></section>`;
}

/** Servicios: titular rosa y texto a la izquierda; a la derecha la lista con un círculo y una flecha, con líneas rosas.
 *  Cada servicio abre su descripción. */
export function serviciosPetalo({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const ds = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    return `<details><summary><span class="pe-circ" aria-hidden="true"></span><h3>${esc(g.nombre)}</h3></summary><div>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="pe-precio">${esc(precio)}</p>` : ''}<a class="pe-liga"${waFoto({ nombre: g.nombre })}>Preguntar</a></div></details>`;
  }).join('');
  return `<section class="pe-sv" id="servicios"><div class="pe-in"><div class="pe-sv-txt"><h2>${esc(titulo)}</h2>${texto ? `<p class="pe-p">${esc(texto)}</p>` : ''}</div><div class="pe-lista">${ds}</div></div></section>`;
}

/** Nuestro espacio: tarjeta rosa con el título encimada a la primera foto y un mosaico redondeado con una tarjeta de texto. */
export function trabajoPetalo({ titulo, texto, fotos, img, waFoto }) {
  if (!fotos.length) return '';
  const [f0, ...resto] = fotos;
  const fig = (x) => `<figure><a${waFoto(x)}>${img(x)}</a>${x.tipo === 'foto_producto' && x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`;
  const nota = texto ? `<div class="pe-nota"><p>${esc(texto)}</p></div>` : '';
  const mos = resto.length ? `<div class="pe-mos">${resto.slice(0, 2).map(fig).join('')}${nota}${resto.slice(2).map(fig).join('')}</div>` : '';
  return `<section class="pe-trabajo" id="trabajo"><div class="pe-in"><div class="pe-portada-esp"><h2 class="pe-tarjeta">${esc(titulo)}</h2>${fig(f0)}</div>${mos}</div></section>`;
}

/** Proceso: titular rosa, tarjeta rosa con las cifras grandes (si hay dos o más con número) y los pasos en desplegables. */
export function procesoPetalo({ titulo, pasos, cifras }) {
  if (pasos.length < 3) return '';
  const cs = cifras.map(cifra).filter((x) => x && x.t).slice(0, 3);
  const tarjeta = cs.length >= 2 ? `<ul class="pe-cifras n${cs.length}">${cs.map((x) => `<li><b>${esc(x.n)}</b><span>${esc(x.t)}</span></li>`).join('')}</ul>` : '';
  const ds = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<details${k === 0 ? ' open' : ''}><summary><span class="pe-circ flecha" aria-hidden="true"></span><h3>${esc(a.trim())}</h3></summary>${resto ? `<div><p>${esc(resto)}</p></div>` : ''}</details>`;
  }).join('');
  return `<section class="pe-proceso" id="proceso"><div class="pe-in"><div class="pe-proc-izq"><h2>${esc(titulo)}</h2>${tarjeta}</div><div class="pe-lista">${ds}</div></div></section>`;
}

/** Opiniones: cada opinión en letra con remates rosa, grande, con el nombre chico debajo. */
export function resenasPetalo({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="pe-op"><p>&ldquo;${esc(x.texto)}&rdquo;</p><cite>${esc(x.nombre || 'Paciente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="pe-op pe-cap">${img(x)}</figure>`).join('');
  return `<section class="pe-res" id="resenas"><div class="pe-in"><h2 class="pe-chico">${esc(titulo)}</h2><div class="pe-ops${testimonios.length + capturas.length === 1 ? ' n1' : ''}">${tjs}${caps}</div></div></section>`;
}

/** Equipo: las fotos con un bloque olivo detrás de la primera. */
export function equipoPetalo({ titulo, fotos, img }) {
  if (!fotos.length) return '';
  return `<section class="pe-equipo" id="equipo"><div class="pe-in"><h2>${esc(titulo)}</h2><div class="pe-eqs n${Math.min(fotos.length, 3)}">${fotos.map((x) => `<figure>${img(x)}${x.puesto || x.rol ? `<figcaption>${esc(x.puesto || x.rol)}</figcaption>` : ''}</figure>`).join('')}</div></div></section>`;
}

/** Cierre: horario con remates y contacto con íconos a la izquierda; a la derecha la tarjeta de mapa con la liga. */
export function contactoPetalo({ titulo, wa, cta, tel, dir, horario, email, nombre }) {
  const q = encodeURIComponent(dir ? `${nombre}, ${dir}` : nombre);
  const horas = String(horario || '').split(/[;,]\s*(?=[A-ZÁÉÍÓÚ])/).filter(Boolean);
  const datos = [tel ? `<li>${TEL}<a${wa}>${esc(telefono(tel))}</a></li>` : '', email ? `<li>${CORREO}<a href="mailto:${esc(email)}">${esc(email)}</a></li>` : '', dir ? `<li>${PIN}<span>${esc(dir)}</span></li>` : ''].join('');
  return `<section class="pe-contacto" id="contacto"><div class="pe-in"><div class="pe-ct-txt"><h2>${esc(titulo)}</h2>${horas.length ? `<h3>Horario</h3><ul class="pe-horas">${horas.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}${datos ? `<h3>Contacto</h3><ul class="pe-datos">${datos}</ul>` : ''}<p class="pe-bots"><a class="pe-boton"${wa}>${CAL}<span>${esc(cta)}</span></a></p></div><a class="pe-mapa" href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener"><span class="pe-mapa-pin">${PIN}<b>${esc(nombre)}</b></span><span class="pe-mapa-boton">Abrir en Google Maps &rarr;</span></a></div></section>`;
}

/** Logotipo: el del cliente, o la flor en un círculo y el nombre con remates. */
export function marcaPetalo({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="pe-marca con-logo">${logoHTML}</span>`;
  return `<span class="pe-marca">${FLOR}<b>${esc(nombre)}</b></span>`;
}

/** Barra rubor: logotipo, ligas al centro y los dos círculos (teléfono rosa y calendario olivo con la invitación). */
export function barraPetalo({ marca, navs, wa, cta }) {
  const items = navs.filter(([id]) => id !== 'contacto');
  const links = [...items, ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  return `<header class="barra pe-barra"><div class="in"><a class="pe-logo" href="#inicio">${marca}</a><nav class="pe-nav">${links}</nav><div class="pe-acc"><a class="pe-circulo rosa"${wa} aria-label="Llamar o escribir">${TEL}</a><a class="pe-cita-b"${wa}><span class="pe-circulo olivo">${CAL}</span><span class="pe-cita-t">${esc(cta)}</span></a></div><details class="pe-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="pe-panel">${links}<a class="pe-boton"${wa}>${CAL}<span>${esc(cta)}</span></a></nav></details></div></header>`;
}

/** Pie: renglón chico con el © a la izquierda. */
export function piePetalo({ dentro }) {
  return `<footer class="pe-pie"><div class="pe-in"><p>${dentro}</p></div></footer>`;
}

export const JS_PETALO = `<script>(()=>{const m=document.querySelector('.pe-menu');if(!m)return;m.querySelectorAll('.pe-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarPetalo(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraPetalo(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => piePetalo({ ...o, dentro }));
}

export const CSS_PETALO = `
html:has(body.l-petalo){background:var(--mut)}
body.l-petalo{--pe-rosa:var(--banda);--pe-rubor:var(--mut);--pe-olivo:#7D8A57;--pe-tinta:#494334;--pe-cafe:#817966;--pe-linea:color-mix(in srgb,var(--banda) 55%,#FFFFFF);background:var(--pe-rubor);color:var(--pe-tinta);font-family:'DM Sans',system-ui,sans-serif;font-size:16px}
body.l-petalo h1,body.l-petalo h2,body.l-petalo h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;letter-spacing:-.01em;text-transform:none;color:var(--pe-rosa)}
body.l-petalo img,body.l-petalo figure{border-radius:0}
.pe-in{max-width:1344px;margin:0 auto;padding:0 clamp(16px,3.4vw,48px)}
.pe-p{font:400 16px/1.5 'DM Sans',sans-serif;color:var(--pe-tinta);margin:0 0 16px;max-width:36em}
.pe-ante{font:400 clamp(19px,1.6vw,23px)/1.2 'DM Sans',sans-serif;color:var(--pe-cafe);margin:0 0 8px}
body.l-petalo .pe-chico{font:400 13px/1.4 'DM Sans',sans-serif;letter-spacing:.02em;color:var(--pe-cafe);margin:0 0 16px}
.pe-bots{display:flex;flex-wrap:wrap;align-items:center;gap:14px 30px;margin:30px 0 0}
.pe-boton{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:10px 20px;border-radius:16px;background:var(--pe-olivo);color:#FFFFFF!important;font:400 16px/1.2 'DM Sans',sans-serif;text-decoration:none!important;transition:filter .2s}
.pe-boton:hover{filter:brightness(1.08)}
.pe-liga{display:inline-block;font:400 15px/1.4 'DM Sans',sans-serif;color:var(--pe-rosa)!important;text-decoration:none!important;border-bottom:1px solid var(--pe-linea);padding-bottom:3px}
.pe-liga:hover{border-bottom-color:var(--pe-rosa)}
/* barra */
body.l-petalo .pe-barra{position:sticky;top:0;z-index:50;background:color-mix(in srgb,var(--pe-rubor) 92%,transparent);border:0;box-shadow:none;backdrop-filter:blur(8px)}
body.l-petalo .pe-barra .in{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:20px;height:72px;max-width:1440px;padding:0 clamp(16px,3.4vw,48px)}
.pe-logo{display:block;text-decoration:none;min-width:0;max-width:100%;justify-self:start;position:relative;z-index:2}
.pe-marca{display:flex;align-items:center;gap:10px;color:var(--pe-cafe);min-width:0;max-width:100%}
.pe-marca svg{flex:0 0 auto;color:var(--pe-cafe)}
.pe-marca b{font:500 clamp(24px,2vw,30px)/1 'Cormorant Garamond',serif;color:var(--pe-cafe);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pe-marca .logo{height:44px;width:auto}
body.l-petalo .pe-nav{display:flex;gap:28px}
.pe-nav a{font:400 16px/1 'DM Sans',sans-serif;color:var(--pe-tinta);text-decoration:none;padding:6px 0;border-bottom:1.5px solid transparent;white-space:nowrap}
.pe-nav a:hover{border-bottom-color:var(--pe-rosa)}
.pe-acc{display:flex;align-items:center;gap:12px;justify-self:end}
.pe-circulo{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;color:#FFFFFF!important;flex:0 0 auto}
.pe-circulo.rosa{background:var(--pe-rosa)}
.pe-circulo.olivo{background:var(--pe-olivo)}
.pe-cita-b{display:inline-flex;align-items:center;gap:10px;padding:0 14px 0 0;border:1px solid var(--pe-olivo);border-radius:40px;text-decoration:none!important;color:var(--pe-tinta)!important;font:400 15px/1 'DM Sans',sans-serif;white-space:nowrap}
.pe-cita-b .pe-circulo{margin:-1px 0 -1px -1px}
body.l-petalo .pe-menu{display:none;justify-self:end;border:0;padding:0;margin:0;background:none;box-shadow:none;border-radius:0}
.pe-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:7px;width:44px;height:44px;padding:0 9px;cursor:pointer;position:relative;z-index:2}
.pe-menu summary::-webkit-details-marker{display:none}
.pe-menu summary span{display:block;height:1.5px;background:var(--pe-tinta);transition:transform .25s}
.pe-menu[open] summary span:nth-child(1){transform:translateY(4.25px) rotate(45deg)}
.pe-menu[open] summary span:nth-child(2){transform:translateY(-4.25px) rotate(-45deg)}
body.l-petalo .pe-barra .pe-panel{position:fixed;left:0;right:0;top:0;padding:92px 20px 30px;background:var(--pe-rubor);display:flex;flex-direction:column;z-index:1;box-shadow:0 24px 40px rgba(73,67,52,.12)}
.pe-panel a:not(.pe-boton){font:500 30px/1.2 'Cormorant Garamond',serif;color:var(--pe-rosa);text-decoration:none;padding:10px 0;border-bottom:1px solid var(--pe-linea)}
.pe-panel .pe-boton{margin-top:24px;align-self:flex-start}
/* portada */
.pe-hero{position:relative;padding:clamp(40px,5vw,60px) 0 clamp(40px,6vw,90px);overflow:hidden}
.pe-hero::before{content:"";position:absolute;left:12%;top:14px;width:70vw;height:70vw;max-width:1000px;max-height:1000px;border:1px solid var(--pe-linea);border-radius:50%;pointer-events:none}
.pe-hero .pe-in{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(24px,3vw,40px);align-items:center}
.pe-hero.sin-foto .pe-in{grid-template-columns:minmax(0,1fr)}
body.l-petalo .pe-hero h1{font-size:clamp(46px,5.5vw,80px);line-height:1.08;margin:0 0 clamp(30px,4vw,56px);max-width:9.5em}
.pe-hero-fotos{position:relative;min-height:clamp(360px,38vw,560px)}
body.l-petalo .pe-hero-fotos figure{position:absolute;margin:0;overflow:hidden;border-radius:30px}
.pe-hero-fotos img{width:100%;height:100%;object-fit:cover}
.pe-f1{right:0;top:0;width:76%;height:68%}
.pe-f2{left:0;bottom:0;width:45%;height:57%;box-shadow:0 0 0 0 transparent}
.pe-f2::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(255,255,255,.75) 100%)}
.pe-hero-fotos.una{min-height:0}
.pe-hero-fotos.una .pe-f1{position:relative;width:100%;height:auto;aspect-ratio:5/4}
/* cinta */
.pe-cinta-caja{max-width:1344px;margin:0 auto clamp(70px,8vw,110px);padding:0 clamp(16px,3.4vw,48px)}
.pe-cinta{background:var(--pe-rosa);border-radius:16px;overflow:hidden;color:#FFFFFF}
.pe-cinta-pista{display:flex;width:max-content;animation:pe-corre 34s linear infinite}
.pe-cinta-pista span{display:inline-flex;align-items:center;gap:clamp(30px,6vw,84px);padding:12px clamp(30px,6vw,84px) 12px 0;white-space:nowrap}
.pe-cinta b{font:500 clamp(28px,2.6vw,38px)/1 'Cormorant Garamond',serif}
.pe-cinta i{font:400 16px/1.2 'DM Sans',sans-serif;font-style:normal}
@keyframes pe-corre{to{transform:translateX(-50%)}}
/* quién te atiende */
.pe-sobre{padding:0 0 clamp(70px,8vw,110px)}
.pe-sobre-caja{position:relative;border-radius:30px;overflow:hidden;background:#FFFFFF;text-align:center}
body.l-petalo .pe-sobre-foto{position:relative;margin:0}
.pe-sobre-foto img{display:block;width:100%;height:clamp(400px,46vw,660px);object-fit:cover;object-position:center 18%}
.pe-sobre-foto::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,#FFFFFF 100%)}
.pe-sobre-txt{position:relative;padding:0 clamp(20px,6vw,90px) clamp(40px,5vw,60px);margin-top:-40px;display:flex;flex-direction:column;align-items:center}
.pe-sobre.sin-foto .pe-sobre-txt{margin-top:0;padding-top:50px}
.pe-cita{font:500 clamp(32px,3vw,44px)/1.15 'Cormorant Garamond',serif;color:var(--pe-tinta);margin:0 0 20px;max-width:18em}
.pe-sobre-txt .pe-p{font-size:14px;color:var(--pe-cafe);max-width:46em}
/* servicios en lista */
.pe-sv{padding:clamp(20px,3vw,40px) 0 clamp(70px,8vw,110px)}
.pe-sv .pe-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:start}
body.l-petalo .pe-sv h2,body.l-petalo .pe-proceso h2,body.l-petalo .pe-equipo h2,body.l-petalo .pe-contacto h2{font-size:clamp(36px,3.6vw,52px);line-height:1.1;margin:0 0 22px;max-width:13em}
.pe-lista{border-top:1px solid var(--pe-linea)}
.pe-lista details{border-bottom:1px solid var(--pe-linea)}
.pe-lista summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:14px;padding:12px 4px}
.pe-lista summary::-webkit-details-marker{display:none}
body.l-petalo .pe-lista h3{font:400 15px/1.35 'DM Sans',sans-serif;color:var(--pe-tinta);margin:0}
.pe-circ{flex:0 0 auto;width:24px;height:24px;border-radius:50%;border:1px solid var(--pe-rosa);position:relative}
.pe-circ::before,.pe-circ::after{content:"";position:absolute;left:50%;top:50%;width:10px;height:1.4px;margin:-.7px 0 0 -5px;background:var(--pe-rosa);transition:transform .25s}
.pe-circ::after{transform:rotate(90deg)}
details[open]>summary .pe-circ::after{transform:rotate(0deg)}
.pe-circ.flecha::before{width:1.4px;height:10px;margin:-6px 0 0 -.7px}
.pe-circ.flecha::after{width:6px;height:6px;margin:-2px 0 0 -3px;background:none;border-right:1.4px solid var(--pe-rosa);border-bottom:1.4px solid var(--pe-rosa);transform:rotate(45deg)}
details[open]>summary .pe-circ.flecha{transform:rotate(180deg)}
.pe-circ.flecha{transition:transform .25s}
.pe-lista details>div{padding:0 4px 16px 42px}
.pe-lista p{font:400 15px/1.5 'DM Sans',sans-serif;margin:0 0 8px}
.pe-lista .pe-precio{font-weight:500;color:var(--pe-rosa)}
/* nuestro espacio */
.pe-trabajo{padding:0 0 clamp(70px,8vw,110px)}
.pe-portada-esp{position:relative;display:grid;grid-template-columns:minmax(0,.32fr) minmax(0,.68fr);align-items:end;margin-bottom:12px}
body.l-petalo .pe-tarjeta{grid-column:1;grid-row:1;position:relative;z-index:2;align-self:end;margin:0 -60px 40px 0;background:var(--pe-rosa);color:#FFFFFF;border-radius:30px;padding:clamp(80px,10vw,150px) clamp(16px,2vw,28px) 34px;font-size:clamp(34px,3.2vw,46px);line-height:1}
.pe-portada-esp>figure{grid-column:2;grid-row:1;margin:0}
body.l-petalo .pe-trabajo figure{position:relative;margin:0;border-radius:30px;overflow:hidden}
.pe-trabajo figure a{display:block;height:100%}
.pe-trabajo img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.pe-trabajo a:hover img{transform:scale(1.03)}
.pe-portada-esp img{aspect-ratio:16/9}
.pe-trabajo figcaption{position:absolute;right:14px;bottom:14px;background:var(--pe-rosa);color:#FFFFFF;font:400 13px/1.2 'DM Sans',sans-serif;padding:7px 12px;border-radius:10px}
.pe-mos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:clamp(150px,14vw,200px);gap:12px}
.pe-mos>figure{grid-row:span 2}
.pe-nota{grid-row:span 2;background:color-mix(in srgb,var(--pe-rosa) 18%,#FFFFFF);border-radius:30px;padding:clamp(24px,3vw,40px);display:flex;align-items:center}
.pe-nota p{font:400 15px/1.55 'DM Sans',sans-serif;color:var(--pe-rosa);margin:0;filter:brightness(.8)}
/* proceso */
.pe-proceso{padding:clamp(20px,3vw,40px) 0 clamp(70px,8vw,110px)}
.pe-proceso .pe-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,6vw,90px);align-items:start}
.pe-cifras{list-style:none;margin:30px 0 0;padding:clamp(22px,2.4vw,32px) clamp(16px,2vw,30px);display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--pe-rosa);color:#FFFFFF;border-radius:30px;max-width:584px}
.pe-cifras.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:420px}
.pe-cifras li{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:4px 10px;border-left:1px solid rgba(255,255,255,.6)}
.pe-cifras li:first-child{border-left:0}
.pe-cifras b{font:500 clamp(42px,4vw,58px)/1 'Cormorant Garamond',serif}
.pe-cifras span{font:400 13px/1.3 'DM Sans',sans-serif}
.pe-proceso .pe-lista summary{padding:16px 4px}
body.l-petalo .pe-proceso .pe-lista h3{font-size:17px}
/* opiniones */
.pe-res{padding:clamp(40px,5vw,60px) 0 clamp(80px,9vw,120px)}
.pe-ops{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(40px,5vw,70px) clamp(30px,6vw,90px)}
.pe-ops.n1{grid-template-columns:minmax(0,1fr);max-width:760px}
body.l-petalo .pe-op{margin:0;border:0;padding:0;background:none;box-shadow:none;border-radius:0}
.pe-op p{font:500 clamp(26px,2.4vw,34px)/1.18 'Cormorant Garamond',serif;color:var(--pe-rosa);margin:0 0 14px}
.pe-op cite{font:400 14px/1.3 'DM Sans',sans-serif;font-style:normal;color:var(--pe-cafe)}
.pe-cap img{max-width:100%;height:auto;border-radius:20px!important}
/* equipo */
.pe-equipo{padding:clamp(40px,5vw,60px) 0 clamp(70px,8vw,110px)}
.pe-eqs{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:30px 0 0 30px}
.pe-eqs::before{content:"";position:absolute;left:0;top:0;width:35%;height:60%;background:var(--pe-olivo);opacity:.75;border-radius:30px}
.pe-eqs.n1{grid-template-columns:minmax(0,1fr);max-width:820px}
.pe-eqs.n2{grid-template-columns:repeat(2,minmax(0,1fr))}
body.l-petalo .pe-eqs figure{position:relative;margin:0;border-radius:30px;overflow:hidden}
.pe-eqs img{width:100%;aspect-ratio:4/5;object-fit:cover}
.pe-eqs.n1 img{aspect-ratio:16/9}
.pe-eqs figcaption{font:400 13px/1.3 'DM Sans',sans-serif;padding:10px 4px}
/* preguntas */
body.l-petalo #faq{padding:clamp(40px,5vw,60px) 0 clamp(70px,8vw,110px)}
body.l-petalo #faq .wrap{max-width:1344px;padding:0 clamp(16px,3.4vw,48px)}
body.l-petalo #faq .faq-l{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 clamp(30px,6vw,90px);align-items:start}
body.l-petalo #faq .faq-l h2{grid-row:1/span 20;font-size:clamp(36px,3.6vw,52px);line-height:1.1;margin:0 0 22px}
body.l-petalo #faq details{grid-column:2;border:0;border-bottom:1px solid var(--pe-linea);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-petalo #faq details:first-of-type{border-top:1px solid var(--pe-linea)}
body.l-petalo #faq summary{font:400 16px/1.4 'DM Sans',sans-serif;color:var(--pe-tinta);cursor:pointer;list-style:none;display:flex;align-items:center;gap:14px;padding:14px 4px}
body.l-petalo #faq summary::-webkit-details-marker{display:none}
body.l-petalo #faq summary::before{content:"+";flex:0 0 auto;width:24px;height:24px;border:1px solid var(--pe-rosa);border-radius:50%;color:var(--pe-rosa);display:grid;place-items:center;font:300 18px/1 'DM Sans',sans-serif;transition:transform .25s}
body.l-petalo #faq details[open] summary::before{transform:rotate(45deg)}
body.l-petalo #faq details p{font:400 15px/1.5 'DM Sans',sans-serif;margin:0 4px 16px 42px}
/* cierre */
.pe-contacto{background:#F1EEEA;padding:clamp(70px,8vw,110px) 0}
.pe-contacto .pe-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px clamp(30px,6vw,90px);align-items:center}
body.l-petalo .pe-contacto h3{font-size:clamp(28px,2.2vw,32px);color:var(--pe-cafe);margin:30px 0 12px}
.pe-horas,.pe-datos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.pe-horas li{font:400 14px/1.45 'DM Sans',sans-serif}
.pe-datos li{display:flex;align-items:center;gap:10px;font:400 14px/1.45 'DM Sans',sans-serif}
.pe-datos svg{flex:0 0 auto;color:var(--pe-rosa)}
.pe-datos a,.pe-datos span{color:var(--pe-tinta);text-decoration:none;overflow-wrap:anywhere}
.pe-datos a:hover{text-decoration:underline}
.pe-mapa{position:relative;display:flex;flex-direction:column;justify-content:space-between;min-height:clamp(320px,32vw,460px);border-radius:30px;overflow:hidden;text-decoration:none!important;padding:24px;background-color:#E6E3DE;background-image:linear-gradient(28deg,transparent 47%,#FFFFFF 47.5%,#FFFFFF 50%,transparent 50.5%),linear-gradient(-62deg,transparent 30%,#FFFFFF 30.5%,#FFFFFF 32.5%,transparent 33%),linear-gradient(110deg,transparent 64%,#FFFFFF 64.5%,#FFFFFF 66.5%,transparent 67%),linear-gradient(8deg,transparent 78%,#FFFFFF 78.5%,#FFFFFF 80%,transparent 80.5%)}
.pe-mapa-pin{align-self:center;margin-top:18%;display:inline-flex;align-items:center;gap:8px;background:#FFFFFF;border-radius:12px;padding:8px 12px;color:var(--pe-tinta);font:500 14px/1.2 'DM Sans',sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.08)}
.pe-mapa-pin svg{color:var(--pe-rosa)}
.pe-mapa-boton{align-self:flex-start;background:var(--pe-rosa);color:#FFFFFF;border-radius:12px;padding:9px 14px;font:400 14px/1.2 'DM Sans',sans-serif}
body.l-petalo .pe-pie{margin:0;border:0;background:#F1EEEA;color:var(--pe-tinta);padding:20px 0 90px;text-align:left;border-top:1px solid #E2DDD6}
.pe-pie p{margin:0;font:400 12px/1.5 'DM Sans',sans-serif}
body.l-petalo .pe-pie .pie-marcas{justify-content:flex-start}
body.l-petalo .wa{background:var(--pe-olivo)}
@media (prefers-reduced-motion:reduce){.pe-cinta-pista{animation:none;flex-wrap:wrap;width:auto}.pe-cinta-pista span:nth-child(n+2){display:none}.pe-boton,.pe-circ,.pe-circ::before,.pe-circ::after,.pe-trabajo img,.pe-menu summary span,body.l-petalo #faq summary::before{transition:none}}
@media (max-width:1060px){
  body.l-petalo .pe-barra .in{grid-template-columns:minmax(0,1fr) auto auto}
  body.l-petalo .pe-nav{display:none}
  .pe-cita-t{display:none}
  .pe-cita-b{padding:0;border:0}
  body.l-petalo .pe-menu{display:block}
}
@media (max-width:760px){
  .pe-hero .pe-in,.pe-sv .pe-in,.pe-proceso .pe-in,.pe-contacto .pe-in{grid-template-columns:minmax(0,1fr)}
  body.l-petalo #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-petalo #faq .faq-l h2{grid-row:auto}
  body.l-petalo #faq details{grid-column:1}
  .pe-hero-fotos{min-height:clamp(320px,90vw,420px)}
  .pe-portada-esp{grid-template-columns:minmax(0,1fr)}
  body.l-petalo .pe-tarjeta{grid-row:2;margin:-50px 40% 0 0;padding:40px 18px 22px}
  .pe-portada-esp>figure{grid-column:1}
  .pe-mos{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:clamp(120px,36vw,170px)}
  .pe-ops{grid-template-columns:minmax(0,1fr)}
  .pe-eqs,.pe-eqs.n2{grid-template-columns:minmax(0,1fr);padding:20px 0 0 20px}
  .pe-cifras b{font-size:38px}
  .pe-nota{grid-column:1/-1;grid-row:auto;padding:22px}
  .pe-circulo.rosa{display:none}
  .pe-logo{overflow:hidden}
  .pe-marca b{font-size:21px}
  .pe-sobre-foto img{height:clamp(300px,90vw,420px)}
}
`;
