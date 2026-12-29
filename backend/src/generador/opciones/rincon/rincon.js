// Opción CE "Rincón" (17-dic-2026). Única referencia: tabkitchenbakery.com (cocina y panadería, One Page Love).
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes con el menú del cliente; si se pide para
// otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (vista el 17-dic-2026 a 1440 px y 390 px):
// 1. Barra mínima en letra de máquina: el nombre a la izquierda y la colonia a la derecha.
// 2. Portada beige: el titular partido en dos ("A Quiet Corner" arriba, "That Feels Like Home" abajo y corrido a la
//    derecha) con un óvalo de filete negro en medio que enmarca la imagen; ramas de hojas verdes asoman por las orillas.
// 3. El nombre dentro de una corona de enredadera dibujada, con su frase en letra de mano; debajo, el texto en letra de
//    máquina, angosto y centrado.
// 4. "Everyone" en letra cursiva grande con otro óvalo de filete doble y el texto de para quién es.
// 5. La carta como hoja de cuaderno: categorías con renglones de puntos hasta el precio.
// Color: beige (#EFDDBF), crema (#F7EAD3), verde hoja (#55744A), tinta verde muy oscura y guinda (#5B2A22) en la corona.
// Letra: Young Serif (titulares), Sometype Mono (texto) y Pinyon Script (palabras a mano).
import { repartidor } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';
import { tamanoQueCabe } from '../../kit/nombre_cabe.js';
import { datosRestaurante, imgR, horasR, mapaLiga, mapaHTML, ligaWa } from '../../kit/datos_restaurante.js';

export const PAR_CE = { titulos: 'Young Serif', cuerpo: 'Sometype Mono', ui: 'Sometype Mono', estilo: 'clasico' };
export const URL_FUENTES_CE = 'https://fonts.googleapis.com/css2?family=Young+Serif&family=Sometype+Mono:wght@400;500;700&family=Pinyon+Script&display=swap';

// Rama de hojas (se refleja para el otro lado).
const RAMA = '<svg viewBox="0 0 160 420" aria-hidden="true"><path d="M150 10C110 90 70 180 40 410" fill="none" stroke="currentColor" stroke-width="4"/><g fill="currentColor"><path d="M132 52c-40-6-62 14-66 40 30 4 58-10 66-40z"/><path d="M118 90c20-34 54-38 74-22-16 28-46 38-74 22z" transform="translate(-30 20)"/><path d="M104 150c-42-4-64 18-66 44 32 2 58-14 66-44z"/><path d="M96 190c20-34 54-38 74-22-16 28-46 38-74 22z" transform="translate(-30 30)"/><path d="M80 260c-42-4-64 18-66 44 32 2 58-14 66-44z"/><path d="M70 300c20-34 54-38 74-22-16 28-46 38-74 22z" transform="translate(-34 34)"/><path d="M58 360c-36 0-54 22-52 44 28-2 50-18 52-44z"/></g></svg>';
// Corona de enredadera alrededor del nombre.
const CORONA = '<svg class="rc-corona" viewBox="0 0 400 300" aria-hidden="true"><ellipse cx="200" cy="150" rx="176" ry="122" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor">' +
  Array.from({ length: 22 }, (_, k) => { const a = (k / 22) * Math.PI * 2; const x = 200 + 176 * Math.cos(a), y = 150 + 122 * Math.sin(a); const g = (a * 180) / Math.PI + 90; return `<path d="M0 0c-6-12-2-22 8-26 4 12 0 22-8 26z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${g.toFixed(0)})"/><circle r="3" cx="${(x + 10 * Math.cos(a + 0.4)).toFixed(1)}" cy="${(y + 10 * Math.sin(a + 0.4)).toFixed(1)}"/>`; }).join('') + '</g></svg>';

/** Titular partido: la primera mitad arriba del óvalo y el resto abajo. */
export function titularPartido(texto) {
  const ps = String(texto || '').replace(/[.]+$/, '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return { arriba: ps.join(' '), abajo: '' };
  const k = Math.max(1, Math.min(ps.length - 1, Math.round(ps.length / 2.4)));
  return { arriba: ps.slice(0, k).join(' '), abajo: ps.slice(k).join(' ') };
}

/** Página completa. */
export function paginaRincon(d) {
  const D = datosRestaurante(d);
  const p = d.pal || {};
  const wa = ligaWa(D.wa);
  const R = D.acomodo ? repartidor({ reales: D.reales, platillos: D.platillos, portada: null }) : null;
  const reales = R ? [] : [...D.reales], plats = R ? R.plats : [...D.platillos];
  const fotoOvalo = R ? R.local() : reales.shift() || plats.shift();
  const fotoTodos = R ? R.gente({ ancha: true }) : reales.shift() || plats.shift();
  const nDest = plats.length >= 6 ? 6 : plats.length >= 4 ? 4 : plats.length >= 2 ? 2 : plats.length;
  const vitrina = plats.splice(0, nDest);
  const galeria = fotosParejas(R ? R.sobran() : [...reales, ...plats]);
  const horas = horasR(D.horario);
  const mapa = mapaLiga(D);
  const T = titularPartido(D.titular || D.nombre);
  const navs = [D.grupos.length && ['#menu', 'Carta'], D.testimonios.length && ['#resenas', 'Reseñas'], ['#contacto', 'Visítanos']].filter(Boolean);
  const nav = navs.map(([h, x]) => `<a href="${esc(h)}">${esc(x)}</a>`).join('');

  const barra = `<header class="rc-barra"><a class="rc-marca" href="#inicio">${D.logo ? `<span class="rc-logo">${D.logo}</span>` : esc(D.nombre.toUpperCase())}</a><span class="rc-lugar">${esc((D.ciudad || '').toUpperCase())}</span><details class="rc-menu"><summary><span class="rc-hamb" aria-hidden="true"><i></i><i></i><i></i></span>Menú</summary><nav class="rc-nav" aria-label="Secciones">${nav}<a class="rc-btn" href="#contacto">${esc(D.visita)}</a></nav></details></header>`;

  // Portada de puro texto grande (sin foto): la foto en óvalo baja a la sección de la casa.
  const portada = `<section class="rc-portada" id="inicio"><span class="rc-rama izq">${RAMA}</span><span class="rc-rama der">${RAMA}</span><h1><span class="rc-arriba">${esc(T.arriba)}</span>${T.abajo ? `<span class="rc-abajo">${esc(T.abajo)}</span>` : ''}</h1>${D.subtitulo ? `<p class="rc-bajada">${esc(D.subtitulo)}</p>` : ''}<p class="rc-cta"><a class="rc-btn"${wa}>${esc(D.cta)}</a>${D.grupos.length ? `<a class="rc-btn rc-btn-l" href="#menu">${esc(D.categorias)}</a>` : ''}</p></section>`;

  // El nombre cabe entero en la corona, en cualquier ancho (el tamaño va en cqw: centésimas del ancho del sello). La frase
  // va dentro solo si es corta; si no, ya está en la portada y en el texto de abajo.
  const frase = D.subtitulo.length <= 34 ? D.subtitulo || 'hecho en casa' : '';
  const sello = (alto, max) => `style="font-size:${tamanoQueCabe(D.nombre, { ancho: 62, alto, max, min: 4 })}cqw"`;
  // Sin historia no se repite la frase de la portada.
  const parr = D.parrafos;
  const casa = `<section class="rc-casa${fotoOvalo ? ' con-foto' : ''}">${fotoOvalo ? `<figure class="rc-ovalo">${imgR(fotoOvalo, { eager: true })}</figure>` : ''}<div class="rc-casa-txt"><div class="rc-sello">${CORONA}<span class="rc-sello-in">${D.logo ? `<span class="rc-logo">${D.logo}</span>` : `<b ${sello(frase ? 27 : 38, 12.6)}>${esc(D.nombre)}</b>`}${frase ? `<i>${esc(frase)}</i>` : ''}</span></div>${parr.slice(0, 2).map((x) => `<p class="rc-maq">${esc(x)}</p>`).join('')}</div></section>`;

  const todos = `<section class="rc-todos"><h2 class="rc-script">Para todos</h2>${fotoTodos ? `<figure class="rc-ovalo2">${imgR(fotoTodos)}</figure>` : ''}<p class="rc-maq">${esc(parr[2] || D.promo || `En ${D.nombre} caben las familias, los amigos, quien viene solo con un libro y quien pasa por algo para llevar. Cada quien trae su historia y nosotros la acompañamos con algo rico.`)}</p></section>`;

  const vit = vitrina.length ? `<section class="rc-vitrina"><h2>${esc(D.destacados)}</h2><div class="rc-vgrid n${vitrina.length}">${vitrina.map((x) => `<article class="rc-pieza"><figure>${imgR(x)}</figure><h3>${esc(x.nombre || '')}</h3>${x.precio ? `<small>${esc(x.precio)}</small>` : ''}</article>`).join('')}</div></section>` : '';

  // Carta en pestañas (una por categoría, sin JavaScript): así la carta no es otra lista larga como en las demás.
  const grupoHTML = (g) => `<ul>${g.items.map((it) => liMenu(it, `<span class="rc-it"><span>${esc(it.nombre)}</span><i aria-hidden="true"></i>${it.precio ? `<b>${esc(it.precio)}</b>` : ''}</span>${it.descripcion ? `<em>${esc(it.descripcion)}</em>` : ''}`, { bloque: true })).join('')}</ul>`;
  const pestanas = D.grupos.length > 1
    ? `<div class="rc-tabs">${D.grupos.map((g, k) => `<input type="radio" name="rc-tab" id="rc-t${k}" class="rc-radio"${k === 0 ? ' checked' : ''}>`).join('')}<div class="rc-etiquetas" role="tablist">${D.grupos.map((g, k) => `<label for="rc-t${k}" role="tab">${esc(g.nombre)}</label>`).join('')}</div><div class="rc-paneles">${D.grupos.map((g, k) => `<div class="rc-panel rc-p${k}" role="tabpanel"><h3>${esc(g.nombre)}</h3>${grupoHTML(g)}</div>`).join('')}</div><style>${D.grupos.map((g, k) => `#rc-t${k}:checked~.rc-paneles .rc-p${k}{display:block}#rc-t${k}:checked~.rc-etiquetas label[for=rc-t${k}]{background:var(--hoja);color:var(--on-hoja);border-color:var(--hoja)}`).join('')}</style></div>`
    : D.grupos.map((g) => `<div class="rc-grupo rc-solo"><h3>${esc(g.nombre)}</h3>${grupoHTML(g)}</div>`).join('');
  const carta = D.grupos.length ? `<section class="rc-carta" id="menu"><div class="rc-hoja"><h2>${esc(D.categorias)}</h2>${pestanas}${D.docs.length ? `<p class="rc-docs">${D.docs.map((u, k) => `<a class="rc-btn rc-btn-l" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `Menú ${k + 1} (PDF)` : 'Descarga el menú (PDF)'}</a>`).join('')}</p>` : ''}</div></section>` : '';

  // Una sola opinión grande sobre la banda guinda; las demás, en renglones cortos debajo (no tarjetas).
  const [cita1, ...otras] = D.testimonios;
  const resenas = cita1 ? `<section class="rc-resenas" id="resenas"><h2 class="rc-script">Nos dicen</h2><blockquote class="rc-gran"><p>“${esc(cita1.texto)}”</p><cite>${esc(cita1.nombre || 'Cliente')}</cite></blockquote>${otras.length ? `<ul class="rc-mas">${otras.slice(0, 2).map((x) => `<li>“${esc(x.texto)}” <b>${esc(x.nombre || 'Cliente')}</b></li>`).join('')}</ul>` : ''}</section>` : '';
  // Con dos o más renglones de horario, va en su propia tabla (día y horas); si no, se queda en la visita.
  const filas = horas.map((h) => { const m = h.match(/^([^:0-9]+):\s*(\S.*)$/) || h.match(/^(.*?[a-záéíóúñ.])\s*:?\s*(\d.*)$/i); return m ? [m[1].trim(), m[2].trim()] : [h, '']; });
  const tablaHoras = horas.length >= 2 ? `<section class="rc-horario" id="horario"><h2>Horario</h2><table class="rc-tabla"><tbody>${filas.map(([a, b]) => (b ? `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>` : `<tr><td colspan="2">${esc(a)}</td></tr>`)).join('')}</tbody></table></section>` : '';

  const visita = `<section class="rc-visita" id="contacto"><h2>${esc(D.visita)}</h2><div class="rc-datos">${D.direccion ? `<p><b>DÓNDE</b>${esc(D.direccion)}</p>` : ''}${horas.length && !tablaHoras ? `<p><b>HORARIO</b>${horas.map(esc).join('<br>')}</p>` : ''}${D.tel ? `<p><b>WHATSAPP</b><a${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p><b>CORREO</b><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}</div><p class="rc-vbtn"><a class="rc-btn"${wa}>${esc(D.cta)}</a>${mapa ? `<a class="rc-btn rc-btn-l como-llegar" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a>` : ''}</p>${D.direccion ? `<div class="rc-mapa">${mapaHTML(D)}</div>` : ''}</section>`;

  const fotos = galeria.length ? `<section class="rc-galeria" aria-label="Fotos de ${esc(D.nombre)}"><div class="rc-gal n${columnasParejas(galeria.length)}">${galeria.map((x) => `<figure>${imgR(x)}</figure>`).join('')}</div></section>` : '';

  const pie = `<footer class="rc-pie"><div class="rc-sello rc-sello-p">${CORONA}<span class="rc-sello-in">${D.logoOscuro ? `<span class="rc-logo">${D.logoOscuro}</span>` : `<b ${sello(38, 14)}>${esc(D.nombre)}</b>`}</span></div>${D.redes.length ? `<p class="rc-rs">${enlacesRedes(D.redes)}</p>` : ''}<nav class="rc-pnav" aria-label="Pie">${nav}</nav><p class="rc-copy">© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Rincón</p></footer>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_CE}" rel="stylesheet">
<style>
:root{--beige:#EFDDBF;--crema:#F7EAD3;--hoja:${p.primary || '#55744A'};--on-hoja:${p.onPrimary || '#FFFFFF'};--tinta:#22301F;--guinda:${p.banda || '#5B2A22'}}
${CSS_RINCON}
</style></head>
<body class="l-rincon">
${barra}
<main>${portada}${casa}${carta}${tablaHoras}${vit}${resenas}${todos}${visita}${fotos}</main>
${pie}
<span class="etq">Propuesta ${esc(D.letra)}</span>
<script>document.querySelectorAll('.rc-nav a').forEach((a)=>a.addEventListener('click',()=>{a.closest('details').open=false;}));</script>
</body></html>`;
}

export const CSS_RINCON = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--crema)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-rincon{background:var(--crema);color:var(--tinta);font-family:'Sometype Mono',monospace;font-size:16px;line-height:1.7;-webkit-font-smoothing:antialiased;overflow-x:clip}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible{outline:2px solid var(--hoja);outline-offset:3px}
h1,h2,h3{font-family:'Young Serif',serif;font-weight:400;line-height:1.08}
.rc-barra{position:sticky;top:0;z-index:40;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;padding:12px clamp(16px,2.6vw,36px);background:var(--beige);font-size:15px;letter-spacing:.04em}
.rc-marca{text-decoration:none;justify-self:start}.rc-logo img{max-height:44px;width:auto;max-width:160px}
.rc-lugar{justify-self:center;font-size:15px;letter-spacing:.2em}
/* menú escondido también en computadora: un botón "Menú" abre la lista */
.rc-menu{justify-self:end;position:relative}
.rc-menu summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:10px;min-height:46px;padding:0 20px;border:2px solid var(--tinta);border-radius:999px;font-size:15px;letter-spacing:.08em;text-transform:uppercase}
.rc-menu summary::-webkit-details-marker{display:none}
.rc-hamb{display:grid;gap:4px}.rc-hamb i{display:block;width:18px;height:2px;background:currentColor}
.rc-nav{position:absolute;right:0;top:calc(100% + 10px);display:grid;gap:4px;min-width:250px;padding:18px;background:var(--crema);border:2px solid var(--tinta);border-radius:26px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
.rc-nav a{text-decoration:none;padding:10px 8px;font-size:17px;font-family:'Young Serif',serif}.rc-nav a:hover{text-decoration:underline}
.rc-nav .rc-btn{margin-top:8px;font-family:'Sometype Mono',monospace;font-size:15px}
.rc-btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 30px;border-radius:999px;background:var(--hoja);color:var(--on-hoja);font-weight:500;font-size:15px;letter-spacing:.04em;text-decoration:none;border:2px solid var(--hoja)}
.rc-btn:hover{filter:brightness(1.08)}
.rc-btn-l{background:transparent;color:var(--tinta);border-color:var(--tinta)}
/* portada */
.rc-portada{position:relative;background:var(--beige);min-height:min(78vh,720px);display:grid;align-content:center;justify-items:center;padding:clamp(60px,8vw,120px) clamp(70px,12vw,200px);overflow:hidden;text-align:center}
.rc-portada h1{display:grid;justify-items:center;gap:clamp(4px,1vw,12px);position:relative;z-index:1;color:var(--tinta)}
.rc-arriba{font-size:clamp(50px,8vw,128px);max-width:14ch}
.rc-abajo{font-family:'Pinyon Script',cursive;font-size:clamp(46px,6.4vw,104px);color:var(--guinda);line-height:1.15;max-width:18ch}
.rc-bajada{position:relative;z-index:1;max-width:48ch;margin-top:clamp(18px,2vw,28px);font-size:17px}
.rc-cta{display:flex;justify-content:center;flex-wrap:wrap;gap:12px}
.rc-ovalo{display:block;margin:0;width:100%;aspect-ratio:4/5;border-radius:50%;padding:10px;border:4px solid #111;box-shadow:inset 0 0 0 3px var(--crema),inset 0 0 0 5px #111}
.rc-ovalo{position:relative}.rc-ovalo img{position:absolute;inset:10px;width:calc(100% - 20px);height:calc(100% - 20px);max-width:none;object-fit:cover;border-radius:50%}
.rc-casa.con-foto{display:grid;grid-template-columns:minmax(0,760px);justify-content:center;justify-items:center;gap:clamp(26px,4vw,44px)}.rc-casa.con-foto .rc-ovalo{width:min(78vw,380px)}.rc-casa-txt .rc-maq{max-width:62ch;margin-left:auto;margin-right:auto}
.rc-rama{position:absolute;top:12%;width:clamp(90px,11vw,170px);color:var(--hoja);z-index:0;pointer-events:none}
.rc-rama.izq{left:-14px}.rc-rama.der{right:-14px;transform:scaleX(-1)}
.rc-rama svg{width:100%;height:auto;display:block}
.rc-cta{margin-top:clamp(26px,3vw,40px);position:relative;z-index:1}
/* la casa */
.rc-casa,.rc-todos,.rc-vitrina,.rc-resenas,.rc-visita,.rc-galeria{padding:clamp(70px,8vw,120px) clamp(16px,6vw,90px);text-align:center}
.rc-sello{container-type:inline-size;position:relative;width:min(84vw,460px);aspect-ratio:4/3;margin:0 auto 40px;color:var(--guinda);display:grid;place-items:center}
.rc-corona{position:absolute;inset:0;width:100%;height:100%}
.rc-sello-in{position:relative;display:grid;justify-items:center;gap:6px;max-width:70%}
.rc-sello-in b{font-family:'Young Serif',serif;font-weight:400;line-height:1}
.rc-sello-in i{font-family:'Pinyon Script',cursive;font-style:normal;font-size:clamp(20px,7cqw,32px);border-top:2px solid currentColor;padding-top:6px;line-height:1.2}
.rc-sello-in .rc-logo img{max-height:min(120px,38cqw);max-width:min(220px,56cqw)}
.rc-maq{max-width:46ch;margin:0 auto 18px;font-size:17px}
/* para todos */
.rc-todos{background:var(--beige)}
.rc-script{font-family:'Pinyon Script',cursive;font-size:clamp(60px,7vw,110px);color:var(--guinda);line-height:1.1;margin-bottom:20px}
.rc-ovalo2{width:min(80vw,420px);aspect-ratio:4/3;margin:0 auto 34px;border-radius:50%;padding:8px;border:3px double var(--guinda)}
.rc-ovalo2{position:relative}.rc-ovalo2 img{position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);max-width:none;object-fit:cover;border-radius:50%}
/* vitrina */
.rc-vitrina h2,.rc-visita h2,.rc-hoja h2{font-size:clamp(36px,4vw,58px);margin-bottom:40px}
.rc-vgrid{display:grid;grid-template-columns:repeat(3,minmax(0,280px));justify-content:center;gap:clamp(24px,3vw,40px)}
.rc-vgrid.n1{grid-template-columns:minmax(0,340px)}.rc-vgrid.n2,.rc-vgrid.n4{grid-template-columns:repeat(2,minmax(0,300px))}
.rc-pieza{display:grid;justify-items:center;gap:8px}
.rc-pieza figure{margin:0 0 8px;width:100%;aspect-ratio:3/4;border-radius:999px 999px 16px 16px;overflow:hidden;border:3px solid var(--tinta)}
.rc-pieza figure{position:relative}.rc-pieza img{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover}
.rc-pieza h3{font-size:24px}.rc-pieza small{font-size:16px;font-weight:700;color:var(--guinda)}
/* carta */
.rc-carta{padding:clamp(60px,7vw,110px) clamp(16px,6vw,90px);background:var(--beige)}
.rc-hoja{max-width:1020px;margin:0 auto;background:var(--crema);padding:clamp(34px,5vw,70px);border-radius:6px;box-shadow:0 30px 50px -30px rgba(34,48,31,.45);background-image:repeating-linear-gradient(0deg,transparent 0 33px,rgba(34,48,31,.07) 33px 34px);text-align:center}
.rc-radio{position:absolute;opacity:0;pointer-events:none}
.rc-etiquetas{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-bottom:34px}
.rc-etiquetas label{cursor:pointer;font-family:'Sometype Mono',monospace;font-size:15px;letter-spacing:.06em;text-transform:uppercase;padding:10px 18px;border:1.5px solid var(--tinta);border-radius:999px;color:var(--tinta);background:transparent}
.rc-panel{display:none;max-width:620px;margin:0 auto;text-align:left}.rc-panel h3{text-align:center}
.rc-solo{max-width:620px;margin:0 auto;text-align:left}
.rc-grupo{break-inside:avoid;margin-bottom:36px}
.rc-grupo h3,.rc-panel h3{font-size:28px;color:var(--guinda);margin-bottom:12px}
.rc-grupo ul,.rc-panel ul{list-style:none;display:grid;gap:10px}
.rc-it{display:flex;align-items:baseline;gap:8px}.rc-it i{flex:1;border-bottom:2px dotted rgba(34,48,31,.45);transform:translateY(-4px)}
.rc-it b{font-weight:700;white-space:nowrap}
.rc-grupo em,.rc-panel em{display:block;font-style:normal;font-size:15px;color:#4F5C4B}
.rc-docs{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:10px}
/* reseñas */
.rc-resenas{background:var(--guinda);color:#FFF8EC}.rc-resenas .rc-script{color:#FFF8EC}
.rc-gran{max-width:900px;margin:0 auto;display:grid;gap:18px}.rc-gran p{font-family:var(--fs,inherit);font-size:clamp(24px,3vw,38px);line-height:1.3}
.rc-gran cite{font-family:'Pinyon Script',cursive;font-style:normal;font-size:40px;color:#F3D9A8}
.rc-mas{list-style:none;padding:0;margin:40px auto 0;max-width:820px;display:grid;gap:14px;border-top:1px solid rgba(255,248,236,.35);padding-top:28px}.rc-mas li{font-size:16px;line-height:1.55}.rc-mas b{display:block;font-weight:600;font-size:14px;letter-spacing:.12em;text-transform:uppercase;margin-top:4px;color:#F3D9A8}
.rc-horario{padding:clamp(60px,7vw,100px) clamp(16px,6vw,90px);text-align:center;background:var(--crema)}.rc-horario h2{font-size:clamp(36px,4vw,58px);margin-bottom:30px}
.rc-tabla{margin:0 auto;border-collapse:collapse;width:min(100%,640px);font-size:17px}.rc-tabla th,.rc-tabla td{padding:14px 18px;border-bottom:2px dotted var(--tinta);text-align:left}.rc-tabla th{font-weight:600;letter-spacing:.06em}.rc-tabla td{text-align:right}
/* visita */
.rc-visita{background:var(--beige)}
.rc-datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px;max-width:980px;margin:0 auto;text-align:center}
.rc-datos{align-items:start}.rc-datos p{display:grid;gap:4px;align-content:start;font-size:17px}.rc-datos b{letter-spacing:.14em;font-size:14px;color:var(--guinda)}.rc-datos a{text-decoration:none}
.rc-tabla th+td{white-space:nowrap}
.rc-vbtn{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin:34px auto 0}
/* El arco recortaba el botón "Abrir en Maps" del mapa (22-dic-2026). */
.rc-mapa{max-width:900px;margin:50px auto 0;border-radius:24px;overflow:hidden;border:3px solid var(--tinta)}
.rc-mapa iframe{display:block;width:100%;height:360px;border:0;filter:sepia(.35) saturate(.8)}
/* galería */
.rc-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;max-width:1180px;margin:0 auto}
.rc-gal.n1{grid-template-columns:minmax(0,640px);justify-content:center}.rc-gal.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.rc-gal.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.rc-gal figure{margin:0}.rc-gal img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:50%}
/* pie */
.rc-pie{background:var(--guinda);color:#F7EAD3;padding:70px 16px 40px;text-align:center}
.rc-sello-p{color:#F7EAD3;width:min(80vw,340px);margin-bottom:24px}
.rc-rs{display:flex;justify-content:center;gap:12px;margin-bottom:20px}.rc-rs>*{display:inline-grid;place-items:center;width:36px;height:36px}.rc-rs svg{width:20px;height:20px;fill:currentColor}
.rc-pnav{display:flex;justify-content:center;gap:24px;flex-wrap:wrap;font-size:15px}.rc-pnav a{text-decoration:none}
.rc-copy{margin:40px auto 0;font-size:14px;opacity:.7}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--tinta);color:#F7EAD3;font:500 11px/1 'Sometype Mono',monospace;padding:8px 12px;border-radius:999px}
@media (max-width:860px){.rc-barra{grid-template-columns:1fr auto}.rc-lugar{display:none}.rc-nav{min-width:min(86vw,300px)}}
@media (max-width:760px){
  .rc-portada{min-height:0;padding:56px 20px 64px}
  .rc-rama{top:auto;bottom:4%;width:70px;opacity:.55}
  .rc-casa.con-foto{grid-template-columns:1fr}.rc-ovalo{width:min(78vw,340px);margin:0 auto}
  .rc-vgrid,.rc-vgrid.n2,.rc-vgrid.n4{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.rc-vgrid.n1{grid-template-columns:minmax(0,1fr)}
  .rc-pieza h3{font-size:19px}
  .rc-etiquetas{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;padding-bottom:8px}.rc-etiquetas label{white-space:nowrap}

  .rc-mapa{border-radius:24px}
  .rc-gal,.rc-gal.n2,.rc-gal.n3{grid-template-columns:repeat(2,minmax(0,1fr))}.rc-gal.n1{grid-template-columns:minmax(0,1fr)}
}
`;
