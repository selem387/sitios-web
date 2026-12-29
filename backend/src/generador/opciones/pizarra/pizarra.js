// Opción CD "Pizarra" (17-dic-2026). Única referencia: pumpandrye.com (restaurante de barrio, One Page Love).
// Para restaurantes, cafeterías y fondas: entra por el camino de restaurantes con el menú del cliente; si se pide para otro
// giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (vista el 17-dic-2026 a 1440 px y 390 px):
// 1. Portada de pizarrón oscuro con dibujos de gis (cubiertos, palabras) y al centro el logo dentro de un marco de doble
//    filete. Arriba a la izquierda, una fila de botones cuadrados de color (pedir, descargar el menú); arriba a la derecha
//    el teléfono y las redes; abajo, un botón redondo para bajar.
// 2. "Welcome!" sobre papel de estraza: un icono chico, el texto dentro de un marco de filete delgado, platillos
//    recortados que flotan a los lados y la firma en letra manuscrita.
// 3. Banda a todo lo ancho con una foto oscurecida y, encima, una frase en cursiva dentro de un marco blanco delgado.
// 4. "What we offer" en tres columnas sobre papel de estraza, con hojas recortadas abajo.
// 5. "Follow us" con botón de color; pie negro con el monograma enmarcado, una raya de diagonales y tres columnas
//    (contacto, síguenos, horario).
// Color: pizarrón (#1F211F), estraza (#D3B58A), negro y el color de la marca en los botones (el modelo usa naranja rojizo).
// Letra: Roboto Slab (títulos y marco del nombre), Source Sans 3 (texto) y Caveat (firma y frases a mano).
import { repartidor } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';
import { datosRestaurante, imgR, horasR, mapaLiga, mapaHTML, ligaWa, rangoPrecios, iniciales } from '../../kit/datos_restaurante.js';

export const PAR_CD = { titulos: 'Roboto Slab', cuerpo: 'Source Sans 3', ui: 'Source Sans 3', estilo: 'clasico' };
export const URL_FUENTES_CD = 'https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@400;600;800&family=Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400&family=Caveat:wght@500;700&display=swap';

// Dibujos de gis del pizarrón (tenedor, cuchillo, taza, estrella, espiga) en blanco muy tenue.
const GIS = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="2" stroke-linecap="round"><path d="M30 20v40M24 20v16a6 6 0 0 0 12 0V20M30 60v40"/><path d="M70 20c8 6 8 30 0 40v40"/><path d="M130 40h40v22a20 20 0 0 1-40 0zM170 46h8a8 8 0 0 1 0 16h-8"/><path d="M200 150l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z"/><path d="M40 170c20-30 40-30 60 0M60 150v50M50 160l10 8 10-8M50 176l10 8 10-8"/><path d="M120 120c10 0 10 10 20 10s10-10 20-10"/><circle cx="110" cy="200" r="14"/><path d="M150 205h40"/></svg>`);
const ICONO = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 6v14a5 5 0 0 1-10 0V6M11 6v36M34 6c6 4 6 20 0 26v10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Página completa. */
export function paginaPizarra(d) {
  const D = datosRestaurante(d);
  const p = d.pal || {};
  const wa = ligaWa(D.wa);
  // Reparto: cada foto sale una sola vez.
  const R = D.acomodo ? repartidor({ reales: D.reales, platillos: D.platillos, portada: null }) : null;
  const reales = R ? [] : [...D.reales], plats = R ? R.plats : [...D.platillos];
  const visitaR = R?.local() || null;
  const fotoBanda = R ? R.gente({ ancha: true }) : reales.shift() || plats.shift();
  const flotan = plats.splice(0, 2);
  const nDest = plats.length >= 6 ? 6 : plats.length >= 4 ? 4 : plats.length >= 2 ? 2 : plats.length;
  const destacados = plats.splice(0, nDest);
  const fotoVisita = R ? visitaR : reales.shift() || plats.shift();
  const galeria = fotosParejas(R ? R.sobran() : [...reales, ...plats]);
  const horas = horasR(D.horario);
  const mapa = mapaLiga(D);
  const marca = D.logoOscuro ? `<span class="pz-logo">${D.logoOscuro}</span>` : `<span class="pz-nombre">${esc(D.nombre)}</span>`;
  const navs = [D.parrafos.length && ['#bienvenida', 'Bienvenida'], D.grupos.length && ['#menu', 'Menú'], D.testimonios.length && ['#resenas', 'Reseñas'], ['#contacto', 'Visítanos']].filter(Boolean);
  const nav = navs.map(([h, x]) => `<a href="${esc(h)}">${esc(x)}</a>`).join('');
  // Solo una reseña real va entre comillas (23-dic-2026, La Coronela: sin reseñas, el subtítulo salía como cita firmada por el
  // propio negocio, y repetido por tercera vez). Sin reseña, la banda lleva la promoción como texto, o solo la foto.
  const cita = D.testimonios[0] ? { texto: D.testimonios[0].texto, de: D.testimonios[0].nombre || 'Cliente' } : null;
  const promoBanda = !cita && D.promo ? `<p class="pz-cita pz-promo">${esc(D.promo)}</p>` : '';

  const botones = [`<a class="pz-cuadro"${wa}>${esc(D.cta)}</a>`, D.grupos.length && `<a class="pz-cuadro" href="#menu">Ver la carta</a>`, D.docs[0] && `<a class="pz-cuadro" href="${esc(D.docs[0])}" target="_blank" rel="noopener">Descarga el menú</a>`, mapa && `<a class="pz-cuadro" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a>`].filter(Boolean).slice(0, 3).join('');
  const portada = `<section class="pz-portada" id="inicio"><header class="pz-arriba"><nav class="pz-botones" aria-label="Acciones">${botones}</nav><div class="pz-datos">${D.tel ? `<a class="pz-tel"${wa}>${esc(D.tel)}</a>` : ''}${D.redes.length ? `<span class="pz-rs">${enlacesRedes(D.redes)}</span>` : ''}</div></header><div class="pz-centro"><header class="pz-escudo">${marca}</header><h1>${esc(D.titular || D.nombre)}</h1>${D.subtitulo ? `<p class="pz-sub">${esc(D.subtitulo)}</p>` : ''}<nav class="pz-nav" aria-label="Secciones">${nav}</nav></div><a class="pz-bajar" href="#bienvenida" aria-label="Bajar">${FLECHA}</a></section>`;

  // Menú lateral fijo en computadora (la referencia no lo tiene: le da a la Pizarra una estructura propia, criterio 9).
  const riel = `<aside class="pz-riel pz-barra" aria-label="Menú"><a class="pz-riel-marca" href="#inicio">${D.logoOscuro ? `<span class="pz-logo">${D.logoOscuro}</span>` : `<span class="pz-ini">${esc(D.nombre)}</span>`}</a><nav class="pz-riel-nav" aria-label="Secciones">${navs.map(([h, x], k) => `<a href="${esc(h)}"><em>${String(k + 1).padStart(2, '0')}</em>${esc(x)}</a>`).join('')}</nav><a class="pz-cuadro pz-riel-cta"${wa}>${esc(D.cta)}</a></aside>`;

  const texto = D.parrafos[0] || D.subtitulo;
  const bienvenida = `<section class="pz-kraft pz-bien" id="bienvenida"><span class="pz-ico">${ICONO}</span><h2>¡Bienvenidos!</h2><div class="pz-bien-in${flotan.length ? ` f${flotan.length}` : ''}">${flotan[0] ? `<figure class="pz-flota izq">${imgR(flotan[0])}</figure>` : ''}<div class="pz-marco">${texto ? `<p>${esc(texto)}</p>` : ''}${D.parrafos.slice(1, 3).map((x) => `<p>${esc(x)}</p>`).join('')}<p class="pz-firma">${esc(D.nombre)}</p></div>${flotan[1] ? `<figure class="pz-flota der">${imgR(flotan[1])}</figure>` : ''}</div></section>`;

  const banda = fotoBanda ? `<section class="pz-banda"${D.testimonios.length ? ' id="resenas"' : ''}>${imgR(fotoBanda, { cls: 'pz-bfondo' })}${cita ? `<blockquote class="pz-cita"><p>“${esc(cita.texto)}”</p><cite>${esc(cita.de)}</cite></blockquote>` : promoBanda}</section>` : '';

  const carta = D.grupos.length ? `<section class="pz-kraft pz-carta" id="menu"><span class="pz-ico">${ICONO}</span><h2>${esc(D.categorias)}</h2><div class="pz-cols n${Math.min(3, D.grupos.length)}">${D.grupos.map((g) => `<div class="pz-grupo"><h3><span>${esc(g.nombre)}</span>${rangoPrecios(g.items) ? `<em>${esc(rangoPrecios(g.items))}</em>` : ''}</h3><ul>${g.items.map((it) => liMenu(it, `<span class="pz-it"><b>${esc(it.nombre)}</b>${it.descripcion ? `<i>${esc(it.descripcion)}</i>` : ''}</span>${it.precio ? `<small>${esc(it.precio)}</small>` : ''}`)).join('')}</ul></div>`).join('')}</div>${D.docs.length ? `<p class="pz-docs">${D.docs.map((u, k) => `<a class="pz-cuadro" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `Menú ${k + 1} (PDF)` : 'Descarga el menú (PDF)'}</a>`).join('')}</p>` : ''}</section>` : '';

  const dest = destacados.length ? `<section class="pz-pizarron pz-dest"${D.grupos.length ? '' : ' id="menu"'}><h2>${esc(D.destacados)}</h2><p class="pz-mano">recién hecho, todos los días</p><div class="pz-platos n${destacados.length}">${destacados.map((x) => `<article class="pz-plato"><figure>${imgR(x)}</figure><h3>${esc(x.nombre || '')}</h3>${x.descripcion ? `<p>${esc(x.descripcion)}</p>` : ''}${x.precio ? `<small>${esc(x.precio)}</small>` : ''}</article>`).join('')}</div></section>` : '';

  const resenas = D.testimonios.length > 1 ? `<section class="pz-kraft pz-resenas"><h2>Lo que dicen de nosotros</h2><div class="pz-res n${Math.min(3, D.testimonios.length - 1)}">${D.testimonios.slice(1, 4).map((x) => `<blockquote class="pz-marco"><p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('')}</div></section>` : '';

  const visita = `<section class="pz-pizarron pz-visita" id="contacto"><div class="pz-vis-in${fotoVisita ? '' : ' sin-foto'}">${fotoVisita ? `<figure class="pz-vfoto">${imgR(fotoVisita)}</figure>` : ''}<div class="pz-vtxt"><h2>${esc(D.visita)}</h2>${D.direccion ? `<p class="pz-vd"><b>Dónde</b>${esc(D.direccion)}</p>` : ''}${horas.length ? `<p class="pz-vd"><b>Horario</b>${horas.map(esc).join('<br>')}</p>` : ''}${D.tel ? `<p class="pz-vd"><b>WhatsApp</b><a${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p class="pz-vd"><b>Correo</b><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}<p class="pz-vbtn"><a class="pz-cuadro"${wa}>${esc(D.cta)}</a>${mapa ? `<a class="pz-cuadro pz-cuadro-l como-llegar" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a>` : ''}</p></div></div>${D.direccion ? `<div class="pz-mapa">${mapaHTML(D)}</div>` : ''}</section>`;

  const fotos = galeria.length ? `<section class="pz-kraft pz-galeria" aria-label="Fotos de ${esc(D.nombre)}"><h2>Síguenos</h2>${D.redes.length ? `<p class="pz-rs pz-rs-c">${enlacesRedes(D.redes)}</p>` : ''}<div class="pz-gal n${columnasParejas(galeria.length)}">${galeria.map((x) => `<figure>${imgR(x)}</figure>`).join('')}</div></section>` : '';

  const pie = `<footer class="pz-pie"><div class="pz-mono">${D.logoOscuro ? `<span class="pz-logo">${D.logoOscuro}</span>` : `<span class="pz-ini">${esc(iniciales(D.nombre))}</span>`}</div><hr class="pz-diag"><div class="pz-pcols"><div><h3>Contacto</h3>${D.direccion ? `<p>${esc(D.direccion)}</p>` : ''}${D.tel ? `<p><a${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}</div><div><h3>Síguenos</h3>${D.redes.length ? `<p class="pz-rs">${enlacesRedes(D.redes)}</p>` : `<p><a${wa}>${esc(D.cta)}</a></p>`}<nav class="pz-pnav" aria-label="Pie">${nav}</nav></div><div><h3>Horario</h3>${horas.length ? horas.map((h) => `<p>${esc(h)}</p>`).join('') : '<p>Pregúntanos por WhatsApp.</p>'}</div></div><p class="pz-copy">© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Pizarra</p></footer>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_CD}" rel="stylesheet">
<style>
:root{--pizarron:#1F211F;--estraza:${p.muted || '#D3B58A'};--tinta:#211B14;--color:${p.primary || '#D9542B'};--on-color:${p.onPrimary || '#FFFFFF'};--gis:#F2EEE6}
${CSS_PIZARRA}
</style></head>
<body class="l-pizarra">
${riel}
<main>${portada}${bienvenida}${banda}${carta}${dest}${resenas}${visita}${fotos}</main>
${pie}
<span class="etq">Propuesta ${esc(D.letra)}</span>
</body></html>`;
}

export const CSS_PIZARRA = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--pizarron)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-pizarra{background:var(--estraza);color:var(--tinta);font-family:'Source Sans 3',sans-serif;font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible{outline:2px solid var(--color);outline-offset:3px}
h1,h2,h3{font-family:'Roboto Slab',serif;line-height:1.15}
.pz-pizarron,.pz-portada{background-color:var(--pizarron);background-image:radial-gradient(ellipse at 30% 20%,rgba(255,255,255,.06),transparent 60%),url("data:image/svg+xml,${GIS}");color:var(--gis)}
.pz-kraft{background-color:var(--estraza);background-image:repeating-linear-gradient(97deg,rgba(0,0,0,.025) 0 2px,transparent 2px 7px),radial-gradient(ellipse at 70% 10%,rgba(255,255,255,.18),transparent 55%)}
/* botones cuadrados */
.pz-cuadro{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;background:var(--color);color:var(--on-color);font-family:'Roboto Slab',serif;font-weight:600;font-size:14px;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:2px solid var(--color)}
.pz-cuadro:hover{filter:brightness(1.1)}
.pz-cuadro-l{background:transparent;color:inherit;border-color:currentColor}
/* portada */
.pz-portada{position:relative;min-height:100svh;display:grid;grid-template-rows:auto 1fr auto;padding:18px clamp(16px,3vw,40px) 30px}
.pz-arriba{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap}
.pz-botones{display:flex;gap:8px;flex-wrap:wrap}
.pz-datos{display:flex;align-items:center;gap:16px;font-weight:600;font-size:15px}
.pz-tel{text-decoration:none;letter-spacing:.04em}
.pz-rs{display:flex;gap:10px}.pz-rs>*{display:inline-grid;place-items:center;width:34px;height:34px}.pz-rs svg{width:20px;height:20px;fill:currentColor}
.pz-centro{display:grid;justify-items:center;align-content:center;gap:22px;text-align:center;padding:40px 0}
.pz-escudo{border:3px double var(--gis);outline:1px solid var(--gis);outline-offset:8px;padding:clamp(22px,3vw,40px) clamp(26px,4vw,60px);max-width:min(88vw,560px)}
.pz-nombre{display:block;font-family:'Roboto Slab',serif;font-weight:800;font-size:clamp(34px,4.6vw,64px);line-height:1.02;letter-spacing:.04em;text-transform:uppercase;overflow-wrap:anywhere}
.pz-logo img{max-height:150px;width:auto;max-width:min(70vw,320px)}
.pz-centro h1{font-weight:400;font-size:clamp(28px,3vw,42px);max-width:24ch}
.pz-sub{font-family:'Caveat',cursive;font-size:clamp(24px,2.2vw,30px);max-width:36ch;color:#E9DFC9}
.pz-nav{display:flex;gap:clamp(14px,2.4vw,34px);flex-wrap:wrap;justify-content:center;font-weight:700;font-size:14px;letter-spacing:.18em;text-transform:uppercase}
.pz-nav a{text-decoration:none;border-bottom:1px solid transparent}.pz-nav a:hover{border-color:currentColor}
.pz-bajar{justify-self:center;display:grid;place-items:center;width:58px;height:58px;border-radius:50%;background:var(--color);color:var(--on-color)}.pz-bajar svg{width:26px;height:26px}
/* papel */
.pz-kraft,.pz-pizarron{position:relative;padding:clamp(70px,8vw,120px) clamp(16px,6vw,90px);text-align:center}
.pz-ico{display:inline-block;width:46px;height:46px;color:var(--tinta)}.pz-ico svg{width:100%;height:100%}
.pz-kraft h2,.pz-pizarron h2{font-weight:800;font-size:clamp(34px,3.8vw,54px);margin:10px 0 30px}
.pz-bien-in{display:grid;grid-template-columns:minmax(0,640px);justify-content:center;align-items:center;gap:clamp(20px,3vw,50px)}
.pz-bien-in.f1{grid-template-columns:minmax(0,240px) minmax(0,640px)}
.pz-bien-in.f2{grid-template-columns:minmax(0,240px) minmax(0,640px) minmax(0,240px)}
.pz-marco{border:1px solid var(--tinta);outline:1px solid var(--tinta);outline-offset:-8px;padding:clamp(28px,3.6vw,50px);display:grid;gap:14px;font-size:18px}
.pz-firma{font-family:'Caveat',cursive;font-size:34px;font-weight:700;margin-top:6px}
.pz-flota{margin:0}.pz-flota img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:50%;box-shadow:0 26px 40px -18px rgba(0,0,0,.55);border:6px solid var(--gis)}
.pz-flota.izq{transform:rotate(-5deg)}.pz-flota.der{transform:rotate(6deg)}
/* banda */
.pz-banda{position:relative;min-height:min(70vh,620px);display:grid;place-items:center;padding:80px 16px;overflow:hidden;background:#111}
.pz-bfondo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.42)}
.pz-cita{position:relative;max-width:760px;border:1px solid rgba(255,255,255,.85);padding:clamp(28px,4vw,54px);color:#FFFFFF;text-align:center}
.pz-cita p{font-family:'Roboto Slab',serif;font-style:italic;font-size:clamp(24px,2.4vw,34px);line-height:1.35}
.pz-cita cite{display:block;margin-top:18px;font-family:'Caveat',cursive;font-style:normal;font-size:28px}
/* carta */
.pz-cols{columns:3;column-gap:50px;max-width:1180px;margin:0 auto;text-align:left}
.pz-cols.n1{columns:1;max-width:640px}.pz-cols.n2{columns:2;max-width:900px}
.pz-grupo{break-inside:avoid;margin-bottom:40px;border-top:3px double var(--tinta);padding-top:14px}
.pz-grupo h3{display:flex;justify-content:space-between;gap:12px;font-weight:800;font-size:22px;text-transform:uppercase;letter-spacing:.04em;margin-bottom:10px}
.pz-grupo h3 em{font-style:normal;font-weight:600;font-size:16px;color:#5A4630;white-space:nowrap}
.pz-grupo ul{list-style:none;display:grid;gap:10px}
.pz-grupo li{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.pz-it{display:grid}.pz-it b{font-weight:700;font-size:17px}.pz-it i{font-size:15px;color:#4A3B29}
.pz-grupo small{font-weight:700;font-size:16px;white-space:nowrap}
.pz-docs{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:20px}
/* destacados */
.pz-mano{font-family:'Caveat',cursive;font-size:30px;margin:-18px 0 40px;color:#E9DFC9}
.pz-platos{display:grid;grid-template-columns:repeat(3,minmax(0,300px));justify-content:center;gap:clamp(24px,3vw,44px)}
.pz-platos.n1{grid-template-columns:minmax(0,380px)}.pz-platos.n2,.pz-platos.n4{grid-template-columns:repeat(2,minmax(0,320px))}
.pz-plato{display:grid;justify-items:center;gap:8px;align-content:start}
.pz-plato figure{margin:0 0 10px;padding:10px;border:1px solid rgba(255,255,255,.7);width:100%}
.pz-plato img{width:100%;aspect-ratio:4/3;object-fit:cover}
.pz-plato h3{font-weight:600;font-size:22px}
.pz-plato p{font-size:16px;color:#D9D3C7;max-width:32ch}
.pz-plato small{font-family:'Caveat',cursive;font-size:30px;color:var(--gis)}
/* reseñas */
.pz-res{display:grid;grid-template-columns:repeat(3,minmax(0,340px));justify-content:center;gap:24px}
.pz-res.n1{grid-template-columns:minmax(0,560px)}.pz-res.n2{grid-template-columns:repeat(2,minmax(0,420px))}
.pz-res cite{font-family:'Caveat',cursive;font-style:normal;font-size:28px}
/* visita */
.pz-vis-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,70px);max-width:1080px;margin:0 auto;align-items:center;text-align:left}
.pz-vis-in.sin-foto{grid-template-columns:minmax(0,640px);justify-content:center}
.pz-vfoto{margin:0;padding:10px;border:1px solid rgba(255,255,255,.7)}.pz-vfoto img{width:100%;aspect-ratio:4/3;object-fit:cover}
.pz-visita h2{margin-top:0}
.pz-vd{display:grid;margin-top:16px;font-size:18px}.pz-vd b{font-family:'Roboto Slab',serif;font-weight:600;font-size:14px;letter-spacing:.16em;text-transform:uppercase;color:#E9DFC9}
.pz-vd a{text-decoration:none}
.pz-vbtn{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.pz-mapa{max-width:1080px;margin:56px auto 0}
.pz-mapa iframe{display:block;width:100%;height:340px;border:0;filter:grayscale(.9) invert(.88) contrast(.9)}
/* galería */
.pz-rs-c{justify-content:center;margin:-14px 0 30px}
.pz-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-width:1180px;margin:0 auto}
.pz-gal.n1{grid-template-columns:minmax(0,640px);justify-content:center}.pz-gal.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.pz-gal.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.pz-gal figure{margin:0;background:var(--gis);padding:8px}.pz-gal img{width:100%;aspect-ratio:1;object-fit:cover}
/* pie */
.pz-pie{background:#0E0E0D;color:#EDE7DA;padding:80px clamp(16px,6vw,90px) 40px;text-align:center}
.pz-mono{display:inline-grid;place-items:center;min-width:120px;min-height:120px;border:3px double #EDE7DA;padding:16px}
.pz-ini{font-family:'Roboto Slab',serif;font-weight:800;font-size:46px;letter-spacing:.06em}
.pz-pie .pz-logo img{max-height:110px;max-width:220px}
.pz-diag{border:0;height:14px;margin:40px auto;max-width:1180px;background:repeating-linear-gradient(135deg,#EDE7DA 0 2px,transparent 2px 9px);opacity:.55}
.pz-pcols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px;max-width:1080px;margin:0 auto;font-size:16px}
.pz-pcols h3{font-weight:600;font-size:16px;letter-spacing:.2em;text-transform:uppercase;margin-bottom:12px;color:var(--color)}
.pz-pcols p{margin-bottom:6px}.pz-pcols a{text-decoration:none}
.pz-pcols .pz-rs{justify-content:center}
.pz-pnav{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:12px;font-size:14px;letter-spacing:.12em;text-transform:uppercase}
.pz-pnav a{text-decoration:none}
.pz-copy{margin-top:50px;font-size:14px;color:rgba(237,231,218,.6)}
/* menú lateral fijo (solo computadora) */
.pz-riel{display:none}
@media (min-width:1100px){
  body.l-pizarra{padding-left:188px}
  .pz-riel{display:flex;flex-direction:column;gap:30px;position:fixed;inset:0 auto 0 0;width:188px;z-index:45;padding:30px 18px;background:#141514;color:var(--gis);border-right:3px double rgba(242,238,230,.35);overflow-y:auto}
  .pz-riel-marca{text-decoration:none;text-align:center}.pz-riel .pz-logo img{max-height:80px;max-width:140px;margin:0 auto}
  .pz-riel .pz-ini{display:block;font-family:'Roboto Slab',serif;font-weight:800;font-size:20px;line-height:1.15;text-transform:uppercase;overflow-wrap:anywhere}
  .pz-riel-nav{display:grid;gap:4px}
  .pz-riel-nav a{display:flex;gap:10px;align-items:baseline;padding:10px 4px;border-bottom:1px dashed rgba(242,238,230,.3);text-decoration:none;font-weight:700;font-size:15px;letter-spacing:.08em;text-transform:uppercase}
  .pz-riel-nav em{font-family:'Caveat',cursive;font-style:normal;font-size:20px;color:var(--color)}
  .pz-riel-cta{margin-top:auto;flex:none;min-height:0;padding:12px 10px;line-height:1.25;font-size:14px;text-align:center}
  .pz-arriba .pz-botones,.pz-centro .pz-nav{display:none}
  .pz-arriba{justify-content:flex-end}
}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--color);color:var(--on-color);font:700 11px/1 'Source Sans 3',sans-serif;padding:8px 12px;border-radius:2px}
@media (min-width:1100px){.etq{left:auto;right:14px}}
@media (max-width:980px){.pz-bien-in.f2,.pz-bien-in.f1{grid-template-columns:repeat(2,minmax(0,220px));justify-content:center}.pz-bien-in .pz-marco{grid-column:1/-1;grid-row:1}.pz-bien-in.f1{grid-template-columns:minmax(0,260px)}.pz-cols{columns:2}}
@media (max-width:760px){
  .pz-arriba{justify-content:center}.pz-botones{justify-content:center}.pz-datos{width:100%;justify-content:center}
  .pz-cuadro{min-height:44px;padding:0 14px;font-size:14px}
  .pz-cols,.pz-cols.n2{columns:1}
  .pz-platos,.pz-platos.n2,.pz-platos.n4{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.pz-platos.n1{grid-template-columns:minmax(0,1fr)}
  .pz-plato h3{font-size:18px}
  .pz-res,.pz-res.n2{grid-template-columns:1fr}
  .pz-vis-in{grid-template-columns:1fr}
  .pz-gal,.pz-gal.n2,.pz-gal.n3{grid-template-columns:repeat(2,minmax(0,1fr))}.pz-gal.n1{grid-template-columns:minmax(0,1fr)}
  .pz-pcols{grid-template-columns:1fr}
}
`;
