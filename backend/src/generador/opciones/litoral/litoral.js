// Opción BC "Litoral" (8-dic-2026). Única referencia: hayproperty.co.nz (desarrolladora inmobiliaria, Raglan, Nueva Zelanda).
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px):
// 1. Fondo crema (#FFFDF0) y tinta gris oscuro (#393839); el café arena (#AF8259) en el logotipo, los titulares enormes
//    y las ligas. Barra mínima: un ícono a la izquierda y cuatro ligas en mayúsculas chiquitas repartidas a lo ancho.
// 2. Portada: a la izquierda el logotipo grueso, una frase en negritas de 29 px y un triángulo que apunta abajo; a la
//    derecha una foto grande que llega al borde.
// 3. Bloque de color (azul) con el desarrollo destacado: nombre en letra con remates, frase, "Find out more ›" y dos
//    fotos escalonadas.
// 4. Titulares enormes (120 px, negritas, café arena) a la izquierda — "Way out west", "Bringing nature home" — con un
//    texto chico y una liga en mayúsculas a la derecha, y luego una foto panorámica a todo lo ancho.
// 5. "Featured projects": título chico y "SEE ALL PROJECTS ›" a la izquierda; a la derecha fotos en dos columnas teñidas
//    de amarillo (duotono) con el nombre debajo en mayúsculas chiquitas.
// 6. Pie: el logotipo grande, dirección, teléfonos y correo en columnas, ligas alineadas a la derecha.
// Letra: Area Normal (no está en Google; se usa Figtree, geométrica de la misma familia) y Fraunces para el nombre del
// desarrollo destacado (el modelo usa una letra con remates).
//
// Técnica: CSS nativo; un script corto cierra el menú del celular.
import { esc, parrafosHTML } from '../../kit/utiles.js';

export const PAR_BC = { titulos: 'Figtree', cuerpo: 'Figtree', ui: 'Figtree', estilo: 'moderno' };
export const URL_FUENTES_BC = 'https://fonts.googleapis.com/css2?family=Figtree:wght@500;600;700;800;900&family=Fraunces:opsz,wght@9..144,500&display=swap';

/** Teléfono legible: los últimos 10 dígitos en grupos de 3, 3 y 4 (si no, como venga). */
export function telefono(t) {
  const d = String(t || '').replace(/\D/g, '');
  if (d.length < 10) return String(t || '');
  const x = d.slice(-10);
  return `${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6)}`;
}

const MAS = '<svg class="li-fl" viewBox="0 0 8 12" width="6" height="10" aria-hidden="true"><path d="M2 1l4 5-4 5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
const TRIANGULO = '<svg class="li-tri" viewBox="0 0 30 10" width="30" height="10" aria-hidden="true"><path d="M0 0h30L15 10z" fill="currentColor"/></svg>';
const ICONO = '<svg class="li-ico" viewBox="0 0 20 24" width="16" height="19" aria-hidden="true"><circle cx="10" cy="8" r="7" fill="currentColor"/><path d="M10 15v8" stroke="currentColor" stroke-width="2.4"/></svg>';

/** Tamaño del logotipo según lo largo del nombre (para que quepa en su columna). */
const tamNombre = (n) => { const l = String(n || '').length; return l <= 8 ? 'g' : l <= 16 ? 'm' : 'c'; };

/** Logotipo: el del cliente, o el nombre en negritas gruesas del color de la marca. */
export function logotipoLitoral({ logoHTML, nombre }) {
  if (/<img/.test(logoHTML || '')) return `<span class="li-logotipo con-logo">${logoHTML}</span>`;
  return `<span class="li-logotipo t-${tamNombre(nombre)}">${esc(nombre)}</span>`;
}

/** Portada: logotipo, frase en negritas, texto y triángulo a la izquierda; foto grande al borde a la derecha. */
export function portadaLitoral({ logotipo, titular, subtitulo, foto, img, enPortada }) {
  if (foto?.url) enPortada.add(foto.url);
  return `<section class="li-hero${foto?.url ? '' : ' sin-foto'}" id="inicio"><div class="li-hero-txt">${logotipo}<h1>${esc(titular)}</h1>${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}<a class="li-bajar" href="#contacto" aria-label="Bajar">${TRIANGULO}</a></div>${foto?.url ? `<figure class="li-hero-foto">${img(foto, { eager: true })}</figure>` : ''}</section>`;
}

/** Bloque de color con la propiedad destacada: nombre con remates, frase, liga y dos fotos escalonadas. */
export function destacadaLitoral({ nombre, texto, fotos, img, waFoto }) {
  if (fotos.length < 2) return '';
  return `<section class="li-dest"><div class="li-dest-txt"><p class="li-dest-nom">${esc(nombre)}</p>${texto ? `<p>${esc(texto)}</p>` : ''}<a${waFoto(fotos[0])}>Pregunta por ella ${MAS}</a>${ICONO}</div><figure class="li-dest-a">${img(fotos[0])}</figure><figure class="li-dest-b">${img(fotos[1])}</figure></section>`;
}

/** Titular enorme a la izquierda, texto chico y liga a la derecha; debajo una foto panorámica. */
function bloqueGrande({ id, titulo, cuerpo, liga, foto, img }) {
  return `<section class="li-grande"${id ? ` id="${id}"` : ''}><div class="li-in li-grande-cab"><h2>${esc(titulo)}</h2><div class="li-grande-txt">${cuerpo}${liga || ''}</div></div>${foto ? `<figure class="li-pano">${img(foto)}</figure>` : ''}</section>`;
}

/** Quiénes somos: titular enorme, texto, firma y "Visítanos ›"; la foto panorámica. */
export function sobreLitoral({ titulo, texto, firma, foto, img, wa }) {
  if (!texto) return '';
  return bloqueGrande({ id: 'sobre', titulo, cuerpo: `${parrafosHTML(texto, 'li-p')}${firma ? `<p class="li-firma">${esc(firma)}</p>` : ''}`, liga: `<a class="li-liga"${wa}>Escríbenos ${MAS}</a>`, foto, img });
}

/** Servicios: titular enorme y la lista a la derecha (nombre en negritas, detalle y "Pregunta ›"). */
export function serviciosLitoral({ titulo, texto, grupos, waFoto, precios }) {
  if (!grupos.length) return '';
  const lis = grupos.map((g) => {
    const una = g.opciones.length === 1 ? g.opciones[0] : null;
    const det = una ? [una.nombre !== g.nombre ? una.nombre : '', una.detalle].filter(Boolean).join('. ') : g.opciones.map((o) => o.nombre).filter(Boolean).join(' · ');
    const precio = precios ? (una ? una.precio : g.opciones.map((o) => o.precio).filter(Boolean)[0]) : '';
    return `<li><h3>${esc(g.nombre)}</h3>${det ? `<p>${esc(det)}</p>` : ''}${precio ? `<p class="li-precio">${esc(precio)}</p>` : ''}<a class="li-liga"${waFoto({ nombre: g.nombre })}>Pregunta ${MAS}</a></li>`;
  }).join('');
  return bloqueGrande({ id: 'servicios', titulo, cuerpo: `${texto ? `<p class="li-p">${esc(texto)}</p>` : ''}<ul class="li-sv">${lis}</ul>` });
}

/** Propiedades: título chico y liga a la izquierda; fotos en duotono amarillo en dos columnas con el nombre debajo. */
export function trabajoLitoral({ titulo, fotos, img, waFoto, wa }) {
  if (!fotos.length) return '';
  const figs = fotos.map((x) => {
    const nom = x.tipo === 'foto_producto' && x.nombre ? x.nombre : '';
    return `<figure class="li-ft"><a class="li-tinte"${waFoto(x)}>${img(x)}</a>${nom ? `<figcaption>${esc(nom)}</figcaption>` : ''}</figure>`;
  }).join('');
  return `<section class="li-trabajo" id="trabajo"><div class="li-in li-tr-rej"><div class="li-tr-cab"><h2>${esc(titulo)}</h2><a class="li-liga"${wa}>Pregunta por todas ${MAS}</a></div><div class="li-fts${fotos.length === 1 ? ' una' : ''}">${figs}</div></div></section>`;
}

/** Pasos: título chico a la izquierda; a la derecha números grandes del color de la marca, nombre y texto. */
export function procesoLitoral({ titulo, pasos }) {
  if (pasos.length < 3) return '';
  const lis = pasos.map((p, k) => {
    const [a, ...r] = String(typeof p === 'object' ? `${p.titulo || ''}\n${p.texto || ''}` : p).split('\n');
    const resto = r.join(' ').trim();
    return `<li><i>${k + 1}</i><h3>${esc(a.trim())}</h3>${resto ? `<p>${esc(resto)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="li-proceso" id="proceso"><div class="li-in li-tr-rej"><div class="li-tr-cab"><h2>${esc(titulo)}</h2></div><ol class="li-pasos">${lis}</ol></div></section>`;
}

/** Reseñas: la cita en negritas grandes del color de la marca y el nombre en mayúsculas chiquitas. */
export function resenasLitoral({ titulo, testimonios, capturas, img }) {
  if (!testimonios.length && !capturas.length) return '';
  const tjs = testimonios.map((x) => `<blockquote class="li-cita"><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('');
  const caps = capturas.map((x) => `<figure class="li-cap">${img(x)}</figure>`).join('');
  return `<section class="li-res" id="resenas"><div class="li-in li-tr-rej"><div class="li-tr-cab"><h2>${esc(titulo)}</h2></div><div class="li-res-lista">${tjs}${caps}</div></div></section>`;
}

/** Contacto: titular enorme, datos en columnas y botón; la última foto panorámica. */
export function contactoLitoral({ titulo, texto, wa, cta, tel, dir, zona, horario, email, nombre, foto, img }) {
  const q = dir ? encodeURIComponent(`${nombre}, ${dir}`) : '';
  const dato = (t, v) => (v ? `<li><small>${esc(t)}</small><span>${v}</span></li>` : '');
  const datos = [
    dato('Teléfono', tel ? `<a${wa}>${esc(telefono(tel))}</a>` : ''),
    dato('Oficina', dir ? `${esc(dir)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${q}" target="_blank" rel="noopener">Cómo llegar</a>` : ''),
    dato('Dónde', zona ? esc(zona) : ''),
    dato('Horario', horario ? esc(horario) : ''),
    dato('Correo', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''),
  ].join('');
  const cuerpo = `${texto ? `<p class="li-p">${esc(texto)}</p>` : ''}${datos ? `<ul class="li-ct-datos">${datos}</ul>` : ''}<p><a class="li-boton"${wa}>${esc(cta)} ${MAS}</a></p>`;
  return bloqueGrande({ id: 'contacto', titulo, cuerpo, foto, img });
}

/** Barra mínima: ícono (o el logo del cliente) y las ligas repartidas a lo ancho; en celular un <details>. */
export function barraLitoral({ logoHTML, navs, wa }) {
  const items = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']];
  const links = items.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const marca = /<img/.test(logoHTML || '') ? logoHTML : ICONO;
  return `<header class="barra li-barra"><div class="in"><a class="li-logo" href="#inicio" aria-label="Inicio">${marca}</a><nav class="li-nav">${links}</nav><details class="li-menu"><summary aria-label="Menú"><span></span><span></span></summary><nav class="li-panel">${links}<a${wa}>WhatsApp ${MAS}</a></nav></details></div></header>`;
}

/** Pie crema: logotipo grande, datos en columnas y ligas alineadas a la derecha; línea legal. */
export function pieLitoral({ dentro, logotipo, navs, tel, wa, email, dir, redes }) {
  const col = (v) => (v ? `<div>${v}</div>` : '');
  const ligas = [...navs.filter(([id]) => id !== 'contacto'), ['contacto', 'Contacto']].map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');
  const rs = [`<a${wa}>WhatsApp</a>`, ...redes.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`)].join('');
  return `<footer class="li-pie"><div class="li-in"><div class="li-pie-logo">${logotipo}</div><div class="li-pie-arr"><div class="li-pie-redes"><p>Síguenos</p>${rs}</div>${col(dir ? `<span>${esc(dir)}</span>` : '')}${col([tel ? `<a${wa}>${esc(telefono(tel))}</a>` : '', email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : ''].join(''))}<nav class="li-pie-nav">${ligas}</nav></div><p class="li-pie-legal">${dentro}</p></div></footer>`;
}

export const JS_LITORAL = `<script>(()=>{const m=document.querySelector('.li-menu');if(!m)return;m.querySelectorAll('.li-panel a').forEach(a=>a.addEventListener('click',()=>{m.open=false}));addEventListener('keydown',e=>{if(e.key==='Escape')m.open=false})})();</script>`;

export function retocarLitoral(html, o) {
  return html
    .replace(/<header class="barra">[\s\S]*?<\/header>/, () => barraLitoral(o))
    .replace(/<footer>([\s\S]*?)<\/footer>/, (m, dentro) => pieLitoral({ ...o, dentro }));
}

export const CSS_LITORAL = `
html:has(body.l-litoral){background:var(--li-crema,#FFFDF0)}
body.l-litoral{--li-arena:var(--p);--li-crema:#FFFDF0;--li-tinta:#393839;--li-gris:#5E5C58;--li-amarillo:#F6DE8A;background:var(--li-crema);color:var(--li-tinta);font-family:'Figtree',system-ui,sans-serif;font-weight:600;font-size:15px}
body.l-litoral h1,body.l-litoral h2,body.l-litoral h3{font-family:'Figtree',system-ui,sans-serif;font-weight:800;letter-spacing:.01em;line-height:1.05;color:var(--li-tinta);text-transform:none}
body.l-litoral img,body.l-litoral figure{border-radius:0}
.li-in{max-width:1440px;margin:0 auto;padding:0 clamp(16px,1.4vw,20px)}
.li-fl{flex:0 0 auto;margin-left:3px;transition:transform .2s}
a:hover>.li-fl{transform:translateX(3px)}
.li-p{font:600 15px/1.5 'Figtree',sans-serif;letter-spacing:-.01em;margin:0 0 14px;max-width:24em}
.li-liga{display:inline-flex;align-items:center;gap:4px;font:800 12px/1.2 'Figtree',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--li-arena)!important;text-decoration:none!important}
.li-boton{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 24px;border-radius:999px;background:var(--li-arena);color:#FFFFFF!important;font:800 13px/1 'Figtree',sans-serif;letter-spacing:.06em;text-transform:uppercase;text-decoration:none!important;transition:filter .2s}
.li-boton:hover{filter:brightness(1.1)}
/* barra mínima */
body.l-litoral .li-barra{position:absolute;top:0;left:0;right:0;z-index:50;background:transparent;border:0;box-shadow:none;backdrop-filter:none}
body.l-litoral .li-barra .in{display:flex;align-items:center;gap:20px;height:40px;max-width:1440px;padding:0 clamp(16px,1.4vw,20px)}
.li-logo{display:flex;align-items:center;color:var(--li-arena);text-decoration:none}
.li-logo .logo{height:40px;width:auto;max-width:200px}
body.l-litoral .li-nav{flex:1;display:flex;justify-content:space-around;padding-left:clamp(0px,14vw,220px)}
.li-nav a{font:800 9px/1 'Figtree',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--li-tinta);text-decoration:none;white-space:nowrap}
.li-nav a:hover{color:var(--li-arena)}
body.l-litoral .li-menu{display:none;margin-left:auto;border:0;padding:0;background:none;box-shadow:none;border-radius:0}
.li-menu summary{list-style:none;display:flex;flex-direction:column;justify-content:center;gap:6px;width:40px;height:40px;padding:0 8px;cursor:pointer;position:relative;z-index:2}
.li-menu summary::-webkit-details-marker{display:none}
.li-menu summary span{display:block;height:2.5px;background:var(--li-tinta);transition:transform .25s}
.li-menu[open] summary span:nth-child(1){transform:translateY(4.25px) rotate(45deg)}
.li-menu[open] summary span:nth-child(2){transform:translateY(-4.25px) rotate(-45deg)}
body.l-litoral .li-barra .li-panel{position:fixed;inset:0;padding:90px 20px 30px;background:var(--li-crema);display:flex;flex-direction:column;gap:6px;z-index:1}
.li-panel a{font:800 clamp(38px,11vw,56px)/1.1 'Figtree',sans-serif;color:var(--li-arena);text-decoration:none;display:flex;align-items:center}
.li-panel a .li-fl{width:12px;height:18px;margin-left:10px}
/* portada */
.li-hero{display:grid;grid-template-columns:minmax(0,.56fr) minmax(0,1fr);gap:clamp(20px,6vw,100px);padding:clamp(80px,6.2vw,90px) 0 0 clamp(16px,1.4vw,20px);max-width:1440px;margin:0 auto}
.li-hero.sin-foto{grid-template-columns:minmax(0,1fr);padding-bottom:60px}
.li-hero-txt{display:flex;flex-direction:column;align-items:flex-start;min-width:0}
.li-logotipo{display:block;font:900 clamp(56px,6.6vw,96px)/.9 'Figtree',sans-serif;letter-spacing:-.04em;text-transform:uppercase;color:var(--li-arena);overflow-wrap:anywhere;max-width:100%}
.li-logotipo.t-m{font-size:clamp(42px,4.4vw,64px)}
.li-logotipo.t-c{font-size:clamp(34px,3.2vw,46px);line-height:.95}
.li-logotipo .logo{height:clamp(60px,6vw,90px);width:auto}
body.l-litoral .li-hero h1{font:800 clamp(22px,2vw,29px)/1.27 'Figtree',sans-serif;letter-spacing:.02em;margin:clamp(50px,7vw,110px) 0 0 clamp(0px,2vw,28px);max-width:12em}
.li-hero-txt>p{font:600 15px/1.5 'Figtree',sans-serif;margin:16px 0 0 clamp(0px,2vw,28px);max-width:22em;color:var(--li-gris)}
.li-bajar{margin:clamp(40px,5vw,70px) 0 30px clamp(0px,2vw,28px);color:var(--li-arena)}
body.l-litoral .li-hero-foto{margin:0;min-height:0}
.li-hero-foto img{display:block;width:100%;height:100%;min-height:420px;max-height:640px;aspect-ratio:1100/740;object-fit:cover}
/* propiedad destacada en bloque de color */
.li-dest{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,.85fr) minmax(0,.6fr);grid-template-rows:auto auto;background:var(--banda);color:#FFFFFF;margin:clamp(50px,6vw,90px) 0 0;padding:clamp(30px,3vw,40px) clamp(16px,1.4vw,20px) clamp(30px,3vw,40px)}
.li-dest-txt{grid-row:span 2;display:flex;flex-direction:column;align-items:flex-start;padding:10px clamp(0px,2vw,30px) 0 clamp(4px,1vw,14px);position:relative;min-height:100%}
.li-dest-nom{font:500 clamp(40px,4.4vw,64px)/1 'Fraunces',Georgia,serif;letter-spacing:-.01em;margin:0 0 clamp(40px,6vw,90px)}
.li-dest-txt p:not(.li-dest-nom){font:600 15px/1.45 'Figtree',sans-serif;margin:0 0 16px;max-width:20em;color:rgba(255,255,255,.92)}
.li-dest-txt a{display:inline-flex;align-items:center;font:700 13px/1 'Figtree',sans-serif;color:#FFFFFF;text-decoration:none}
.li-dest-txt .li-ico{color:rgba(255,255,255,.85);margin-top:auto;padding-top:40px;width:24px;height:29px}
body.l-litoral .li-dest figure{margin:0}
.li-dest img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}
.li-dest-a{grid-column:2;grid-row:1}
.li-dest-b{grid-column:3;grid-row:2;margin-top:-30px!important}
/* bloques con titular enorme */
.li-grande{padding:clamp(70px,8vw,120px) 0 0}
.li-grande-cab{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:clamp(20px,4vw,60px);align-items:center}
body.l-litoral .li-grande h2{font:800 clamp(52px,8.3vw,120px)/1.03 'Figtree',sans-serif;letter-spacing:.015em;color:var(--li-arena);margin:0;overflow-wrap:break-word;hyphens:auto}
.li-grande-txt{padding:10px 0}
.li-firma{font:800 12px/1.3 'Figtree',sans-serif;letter-spacing:.06em;text-transform:uppercase;margin:0 0 14px;color:var(--li-gris)}
body.l-litoral .li-pano{margin:clamp(40px,5vw,70px) clamp(16px,1.4vw,20px) 0}
.li-pano img{display:block;width:100%;aspect-ratio:1400/420;object-fit:cover}
.li-fund{margin:30px auto 0!important;display:block}
.li-fund img{display:block;width:min(100%,420px);aspect-ratio:4/5;object-fit:cover}
.li-sv{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:22px;max-width:26em}
body.l-litoral .li-sv h3{font:800 17px/1.25 'Figtree',sans-serif;margin:0 0 4px}
.li-sv p{font:600 14px/1.5 'Figtree',sans-serif;color:var(--li-gris);margin:0 0 6px}
.li-sv .li-precio{color:var(--li-tinta)}
/* propiedades en duotono */
.li-trabajo,.li-proceso,.li-res{padding:clamp(80px,9vw,130px) 0 0}
.li-tr-rej{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1fr);gap:clamp(20px,4vw,60px);align-items:start}
.li-tr-cab{position:sticky;top:30px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
body.l-litoral .li-tr-cab h2{font:800 22px/1.25 'Figtree',sans-serif;letter-spacing:.02em;margin:0}
.li-fts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 20px;align-items:start}
.li-fts.una{grid-template-columns:minmax(0,1fr)}
body.l-litoral .li-ft{margin:0}
.li-ft:nth-child(2n){margin-top:clamp(0px,4vw,60px)}
.li-tinte{position:relative;display:block;overflow:hidden;background:var(--li-amarillo)}
.li-tinte img{display:block;width:100%;aspect-ratio:394/328;object-fit:cover;filter:grayscale(1) contrast(1.05);mix-blend-mode:multiply;transition:filter .5s,mix-blend-mode .5s}
.li-tinte:hover img,.li-tinte:focus-visible img{filter:none;mix-blend-mode:normal}
.li-ft figcaption{font:900 10px/1.3 'Figtree',sans-serif;letter-spacing:.06em;text-transform:uppercase;margin-top:10px;color:var(--li-tinta)}
@media (hover:none){.li-tinte img{filter:none;mix-blend-mode:normal}}
/* proceso */
.li-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 30px}
.li-pasos i{display:block;font:800 clamp(52px,5vw,72px)/1 'Figtree',sans-serif;font-style:normal;color:var(--li-arena);margin-bottom:10px}
body.l-litoral .li-pasos h3{font:800 18px/1.25 'Figtree',sans-serif;margin:0 0 6px}
.li-pasos p{font:600 14px/1.5 'Figtree',sans-serif;color:var(--li-gris);margin:0;max-width:22em}
/* reseñas */
.li-res-lista{display:flex;flex-direction:column;gap:clamp(36px,4vw,56px)}
body.l-litoral .li-cita{margin:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
.li-cita p{font:800 clamp(22px,2.2vw,32px)/1.22 'Figtree',sans-serif;color:var(--li-arena);margin:0 0 14px;max-width:24em}
.li-cita cite{font:900 10px/1.3 'Figtree',sans-serif;font-style:normal;letter-spacing:.08em;text-transform:uppercase;color:var(--li-tinta)}
body.l-litoral .li-cap{margin:0;max-width:520px}
.li-cap img{width:100%;height:auto}
/* preguntas */
body.l-litoral #faq{padding:clamp(80px,9vw,130px) 0 0}
body.l-litoral #faq .wrap{max-width:1440px;padding:0 clamp(16px,1.4vw,20px)}
body.l-litoral #faq .faq-l{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1fr);gap:0 clamp(20px,4vw,60px);align-items:start}
body.l-litoral #faq .faq-l h2{grid-row:span 40;font:800 22px/1.25 'Figtree',sans-serif;letter-spacing:.02em;margin:0}
body.l-litoral #faq details{grid-column:2;border:0;border-top:2px solid var(--li-tinta);padding:0;background:none;border-radius:0;box-shadow:none;margin:0}
body.l-litoral #faq details:last-of-type{border-bottom:2px solid var(--li-tinta)}
body.l-litoral #faq summary{font:800 17px/1.3 'Figtree',sans-serif;color:var(--li-tinta);cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0}
body.l-litoral #faq summary::-webkit-details-marker{display:none}
body.l-litoral #faq summary::after{content:"";flex:0 0 auto;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:8px solid var(--li-arena);transition:transform .25s}
body.l-litoral #faq details[open] summary::after{transform:rotate(180deg)}
body.l-litoral #faq details p{font:600 14px/1.55 'Figtree',sans-serif;color:var(--li-gris);margin:0 0 18px;max-width:40em}
/* contacto */
.li-ct-datos{list-style:none;margin:6px 0 24px;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 24px}
.li-ct-datos li{display:flex;flex-direction:column;gap:4px}
.li-ct-datos small{font:900 10px/1.3 'Figtree',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--li-gris)}
.li-ct-datos span{font:700 15px/1.45 'Figtree',sans-serif}
.li-ct-datos a{color:var(--li-arena)}
/* pie */
body.l-litoral .li-pie{margin:0;border:0;background:var(--li-crema);color:var(--li-arena);padding:clamp(70px,8vw,110px) 0 24px;text-align:left}
.li-pie-logo .li-logotipo{font-size:clamp(56px,6.6vw,96px)}
.li-pie-logo .li-logotipo.t-m{font-size:clamp(42px,4.4vw,64px)}
.li-pie-logo .li-logotipo.t-c{font-size:clamp(34px,3.2vw,46px)}
.li-pie-arr{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,.6fr) minmax(0,.6fr) minmax(0,.6fr);gap:24px;align-items:end;margin-top:clamp(50px,6vw,90px)}
.li-pie-arr>div{display:flex;flex-direction:column;gap:2px}
body.l-litoral .li-pie a,body.l-litoral .li-pie-arr span{display:inline;border:0;border-radius:0;padding:0;margin:0;min-height:0;background:none;font:700 15px/1.3 'Figtree',sans-serif;color:var(--li-arena);text-decoration:none}
body.l-litoral .li-pie a:hover{text-decoration:underline}
.li-pie-redes p{font:700 15px/1.3 'Figtree',sans-serif;margin:0 0 4px;color:var(--li-tinta)}
.li-pie-nav{display:flex;flex-direction:column;align-items:flex-end;gap:2px}
.li-pie-legal{margin:clamp(40px,4vw,60px) 0 0;font:600 12px/1.5 'Figtree',sans-serif;color:var(--li-gris)}
.li-pie-legal a{color:var(--li-gris)!important;font:600 12px/1.5 'Figtree',sans-serif!important}
body.l-litoral .wa{background:var(--li-arena)}
@media (prefers-reduced-motion:reduce){.li-fl,.li-tinte img,.li-boton,.li-menu summary span,body.l-litoral #faq summary::after{transition:none}a:hover>.li-fl{transform:none}}
@media (max-width:900px){
  body.l-litoral .li-nav{display:none}
  body.l-litoral .li-menu{display:block}
  body.l-litoral .li-barra .in{height:56px}
  .li-hero{grid-template-columns:minmax(0,1fr);padding:70px 0 0;gap:0}
  .li-hero-txt{padding:0 16px}
  body.l-litoral .li-hero h1,.li-hero-txt>p,.li-bajar{margin-left:0}
  body.l-litoral .li-hero h1{margin-top:36px}
  .li-bajar{margin:30px 0 26px}
  .li-hero-foto img{min-height:0;aspect-ratio:4/3.3}
  .li-dest{grid-template-columns:minmax(0,1fr) minmax(0,.7fr);padding:30px 16px}
  .li-dest-txt{grid-column:1/-1;grid-row:auto;padding:0 0 26px}
  .li-dest-nom{margin-bottom:24px}
  .li-dest-txt .li-ico{display:none}
  .li-dest-a{grid-column:1;grid-row:auto}
  .li-dest-b{grid-column:2;grid-row:auto;margin-top:40px!important}
  .li-grande-cab,.li-tr-rej,body.l-litoral #faq .faq-l{grid-template-columns:minmax(0,1fr)}
  body.l-litoral #faq .faq-l h2{grid-row:auto;margin-bottom:18px}
  body.l-litoral #faq details{grid-column:1}
  .li-tr-cab{position:static;margin-bottom:10px}
  .li-pano img{aspect-ratio:16/9}
  .li-pie-arr{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
  .li-pie-nav{align-items:flex-start}
}
@media (max-width:560px){
  .li-fts{gap:20px 12px}
  .li-pasos,.li-ct-datos{grid-template-columns:minmax(0,1fr)}
  .li-pie-arr{grid-template-columns:minmax(0,1fr)}
}
`;
