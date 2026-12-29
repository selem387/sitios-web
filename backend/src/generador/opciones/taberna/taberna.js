// Opción CF "Taberna" (17-dic-2026). Única referencia: devonshiresoho.co.uk (pub y restaurante, One Page Love).
// Para restaurantes, bares y cantinas: entra por el camino de restaurantes con el menú del cliente; si se pide para otro
// giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (vista el 17-dic-2026 a 1440 px y 390 px):
// 1. Toda la página va dentro de un marco verde oscuro de unos 8 px. Barra con tres palabras en mayúsculas espaciadas
//    (menús, el nombre al centro en versalitas con su año, horario).
// 2. Portada partida en dos fotos lado a lado, cada una con su etiqueta verde de filete claro al centro ("PUBLIC HOUSE",
//    "RESTAURANT") y la dirección en cursiva chica abajo; en celular las dos fotos van una sobre otra.
// 3. Secciones crema con un rótulo chico en versalitas verdes al centro, un párrafo en cursiva serif centrado y angosto,
//    y una foto vertical angosta centrada.
// 4. Botón rojo "BOOK NOW" que en celular se queda pegado abajo.
// Color: verde botella (#2F4A35), crema (#FBF3D3), rojo (#B4121B) en el botón y tinta casi negra.
// Letra: Libre Caslon Text (cursivas y nombre) y Mulish (rótulos en mayúsculas espaciadas).
import { repartidor } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';
import { datosRestaurante, imgR, horasR, mapaLiga, mapaHTML, ligaWa } from '../../kit/datos_restaurante.js';

export const PAR_CF = { titulos: 'Libre Caslon Text', cuerpo: 'Libre Caslon Text', ui: 'Mulish', estilo: 'clasico' };
export const URL_FUENTES_CF = 'https://fonts.googleapis.com/css2?family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Mulish:wght@500;700;800&display=swap';

/** Página completa. */
export function paginaTaberna(d) {
  const D = datosRestaurante(d);
  const p = d.pal || {};
  const wa = ligaWa(D.wa);
  const R = D.acomodo ? repartidor({ reales: D.reales, platillos: D.platillos, portada: null }) : null;
  const reales = R ? [] : [...D.reales], plats = R ? R.plats : [...D.platillos];
  const fotoIzq = R ? R.local() : reales.shift() || plats.shift();
  const fotoDer = R ? R.comida() : plats.shift() || reales.shift();
  const fotoCasa = R ? R.local() : reales.shift() || plats.shift();
  const fotoCocina = R ? R.comida() : plats.shift() || reales.shift();
  const nDest = plats.length >= 6 ? 6 : plats.length >= 4 ? 4 : plats.length >= 2 ? 2 : plats.length;
  const platos = plats.splice(0, nDest);
  const galeria = fotosParejas(R ? R.sobran() : [...reales, ...plats]);
  const horas = horasR(D.horario);
  const mapa = mapaLiga(D);
  const ciudad = D.ciudad ? `${D.ciudad.toUpperCase()}` : '';
  const navIzq = D.grupos.length ? '<a href="#menu">MENÚ</a>' : '<a href="#la-casa">LA CASA</a>';
  const navDer = '<a href="#contacto">HORARIO</a>';
  const marca = D.logo ? `<span class="tb-logo">${D.logoOscuro || D.logo}</span>` : `<span class="tb-nombre"><b>${esc(D.nombre)}</b>${ciudad ? `<i>${esc(ciudad)}</i>` : ''}</span>`;

  const portada = `<section class="tb-portada" id="inicio"><header class="tb-barra"><nav class="tb-nav" aria-label="Secciones">${navIzq}</nav><a class="tb-marca" href="#inicio">${marca}</a><nav class="tb-nav tb-der" aria-label="Contacto">${navDer}</nav></header><div class="tb-dos${fotoDer ? '' : ' uno'}">${fotoIzq ? `<a class="tb-mitad" href="#la-casa">${imgR(fotoIzq, { eager: true })}<span class="tb-etq">LA CASA</span>${D.direccion ? `<em>${esc(D.direccion)}</em>` : ''}</a>` : ''}${fotoDer ? `<a class="tb-mitad" href="${D.grupos.length ? '#menu' : '#contacto'}">${imgR(fotoDer, { eager: true })}<span class="tb-etq">${D.grupos.length ? 'LA COCINA' : 'VISÍTANOS'}</span></a>` : ''}</div><h1>${esc(D.titular || D.nombre)}</h1></section>`;

  const parr = D.parrafos.length ? D.parrafos : [D.subtitulo].filter(Boolean);
  const casa = `<section class="tb-crema" id="la-casa"><p class="tb-rot">LA CASA</p>${parr.slice(0, 2).map((x) => `<p class="tb-cur">${esc(x)}</p>`).join('')}${fotoCasa ? `<figure class="tb-vert">${imgR(fotoCasa)}</figure>` : ''}</section>`;

  // Sin historia, la frase ya salió en "La casa": aquí no se repite (22-dic-2026).
  const fraseCocina = parr.includes(D.subtitulo) ? '' : D.subtitulo;
  const cocina = (fotoCocina || fraseCocina) ? `<section class="tb-crema tb-cocina"><p class="tb-rot">LA COCINA</p><p class="tb-cur">${esc(fraseCocina || D.destacados)}${D.promo ? ` ${esc(D.promo)}.` : ''}</p>${fotoCocina ? `<figure class="tb-ancha">${imgR(fotoCocina)}${fotoCocina.nombre ? `<figcaption>${esc(fotoCocina.nombre)}</figcaption>` : ''}</figure>` : ''}</section>` : '';

  const carta = D.grupos.length ? `<section class="tb-verde" id="menu"><p class="tb-rot">${esc(D.categorias.toUpperCase())}</p><div class="tb-carta n${Math.min(2, D.grupos.length)}">${D.grupos.map((g) => `<div class="tb-grupo"><h2>${esc(g.nombre)}</h2><ul>${g.items.map((it) => liMenu(it, `<span class="tb-it"><b>${esc(it.nombre)}</b>${it.precio ? `<span>${esc(it.precio)}</span>` : ''}</span>${it.descripcion ? `<i>${esc(it.descripcion)}</i>` : ''}`, { bloque: true })).join('')}</ul></div>`).join('')}</div>${D.docs.length ? `<p class="tb-docs">${D.docs.map((u, k) => `<a class="tb-etq tb-etq-l" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `MENÚ ${k + 1} (PDF)` : 'MENÚ EN PDF'}</a>`).join('')}</p>` : ''}</section>` : '';

  const vit = platos.length ? `<section class="tb-crema tb-platos-s"><p class="tb-rot">${esc(D.destacados.toUpperCase())}</p><div class="tb-platos n${platos.length}">${platos.map((x) => `<figure class="tb-plato">${imgR(x)}<figcaption><b>${esc(x.nombre || '')}</b>${x.precio ? `<span>${esc(x.precio)}</span>` : ''}</figcaption></figure>`).join('')}</div></section>` : '';

  const resenas = D.testimonios.length ? `<section class="tb-crema tb-res" id="resenas"><p class="tb-rot">LO QUE DICEN</p>${D.testimonios.slice(0, 3).map((x) => `<blockquote><p class="tb-cur">“${esc(x.texto)}”</p><cite>${esc((x.nombre || 'Cliente').toUpperCase())}</cite></blockquote>`).join('')}</section>` : '';

  const visita = `<section class="tb-crema tb-visita" id="contacto"><p class="tb-rot">${esc(D.visita.toUpperCase())}</p><div class="tb-tabla">${D.direccion ? `<div><h3>DÓNDE</h3><p class="tb-cur">${esc(D.direccion)}</p>${mapa ? `<p><a class="como-llegar" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a></p>` : ''}</div>` : ''}<div><h3>HORARIO</h3>${horas.length ? horas.map((h) => `<p class="tb-cur">${esc(h)}</p>`).join('') : '<p class="tb-cur">Pregúntanos por WhatsApp.</p>'}</div>${D.tel || D.email ? `<div><h3>CONTACTO</h3>${D.tel ? `<p class="tb-cur"><a${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p class="tb-cur"><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}</div>` : ''}</div>${D.direccion ? `<div class="tb-mapa">${mapaHTML(D)}</div>` : ''}</section>`;

  const fotos = galeria.length ? `<section class="tb-crema tb-galeria" aria-label="Fotos de ${esc(D.nombre)}"><div class="tb-gal n${columnasParejas(galeria.length)}">${galeria.map((x) => `<figure>${imgR(x)}</figure>`).join('')}</div></section>` : '';

  const pie = `<footer class="tb-pie"><span class="tb-marca-p">${D.logoOscuro ? `<span class="tb-logo">${D.logoOscuro}</span>` : `<span class="tb-nombre"><b>${esc(D.nombre)}</b>${ciudad ? `<i>${esc(ciudad)}</i>` : ''}</span>`}</span>${D.redes.length ? `<p class="tb-rs">${enlacesRedes(D.redes)}</p>` : ''}<nav class="tb-pnav" aria-label="Pie">${D.grupos.length ? '<a href="#menu">MENÚ</a>' : ''}<a href="#la-casa">LA CASA</a><a href="#contacto">HORARIO</a></nav><p class="tb-copy">© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Taberna</p></footer>`;

  const fijo = `<a class="tb-reserva"${wa}>${esc(D.cta.toUpperCase())}</a>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_CF}" rel="stylesheet">
<style>
:root{--verde:${p.banda || '#2F4A35'};--crema:#FBF3D3;--rojo:${p.primary || '#B4121B'};--on-rojo:${p.onPrimary || '#FFFFFF'};--tinta:#1C221D}
${CSS_TABERNA}
</style></head>
<body class="l-taberna">
<main>${portada}${casa}${cocina}${carta}${vit}${resenas}${visita}${fotos}</main>
${pie}
${fijo}
<span class="etq">Propuesta ${esc(D.letra)}</span>
</body></html>`;
}

export const CSS_TABERNA = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--verde)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-taberna{background:var(--crema);color:var(--tinta);font-family:'Libre Caslon Text',serif;font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:clip;border:clamp(6px,.6vw,10px) solid var(--verde)}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible{outline:2px solid var(--rojo);outline-offset:3px}
.tb-rot,.tb-nav,.tb-etq,.tb-pnav,.tb-tabla h3,.tb-reserva,.tb-res cite{font-family:'Mulish',sans-serif;font-weight:800;letter-spacing:.2em}
.tb-cur{font-style:italic;font-size:19px;line-height:1.7;max-width:54ch;margin:0 auto 14px}
/* portada */
.tb-portada{position:relative;background:var(--verde)}
.tb-barra{position:absolute;inset:0 0 auto;z-index:5;display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:16px;padding:16px clamp(16px,2vw,28px);color:#FFFFFF;background:linear-gradient(rgba(0,0,0,.45),transparent)}
.tb-nav{display:flex;gap:24px;font-size:14px}.tb-nav a{text-decoration:none}.tb-der{justify-self:end}
.tb-marca{text-decoration:none;text-align:center}
.tb-nombre{display:grid;justify-items:center;gap:2px}
.tb-nombre b{font-weight:400;font-size:clamp(26px,2.6vw,38px);letter-spacing:.06em;text-transform:uppercase;line-height:1.05}
.tb-nombre i{font-size:14px;letter-spacing:.2em}
.tb-logo img{max-height:86px;width:auto;max-width:220px}
.tb-dos{display:grid;grid-template-columns:1fr 1fr;gap:8px;height:min(92svh,820px)}
.tb-dos.uno{grid-template-columns:1fr}
.tb-mitad{position:relative;display:grid;place-items:center;overflow:hidden;text-decoration:none;color:#FFFFFF}
.tb-mitad img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .8s ease}
.tb-mitad:hover img{transform:scale(1.03)}
.tb-mitad::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.18)}
.tb-etq{position:relative;z-index:2;display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 26px;background:var(--verde);color:#F4E7B8;border:1px solid #F4E7B8;outline:4px solid var(--verde);font-size:14px;text-decoration:none}
.tb-mitad em{position:absolute;z-index:2;right:22px;bottom:18px;font-size:16px}
.tb-portada h1{background:var(--crema);color:var(--verde);text-align:center;font-weight:400;font-size:clamp(30px,3.4vw,50px);line-height:1.15;padding:clamp(60px,7vw,100px) clamp(16px,8vw,120px) 0}
/* crema */
.tb-crema{padding:clamp(60px,7vw,110px) clamp(16px,6vw,90px);text-align:center}
.tb-rot{color:var(--verde);font-size:15px;margin:0 auto 34px}
.tb-vert{width:min(78vw,300px);margin:46px auto 0}.tb-vert img{width:100%;aspect-ratio:3/4;object-fit:cover}
.tb-ancha{max-width:760px;margin:46px auto 0}.tb-ancha img{width:100%;aspect-ratio:16/10;object-fit:cover}
.tb-ancha figcaption{font-style:italic;font-size:16px;margin-top:10px}
/* carta en verde */
.tb-verde{background:var(--verde);color:#F4E7B8;padding:clamp(70px,8vw,120px) clamp(16px,6vw,90px);text-align:center}
.tb-verde .tb-rot{color:#F4E7B8}
.tb-carta{columns:2;column-gap:80px;max-width:980px;margin:0 auto}.tb-carta.n1{columns:1;max-width:560px}
.tb-grupo{break-inside:avoid;margin-bottom:46px}
.tb-grupo h2{font-weight:400;font-style:italic;font-size:32px;margin-bottom:16px}
.tb-grupo ul{list-style:none;display:grid;gap:14px}
.tb-it{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}.tb-it b{font-weight:700;font-size:17px;letter-spacing:.06em;text-transform:uppercase}.tb-it span{font-size:17px}
.tb-grupo i{display:block;font-size:16px;opacity:.85}
.tb-docs{margin-top:20px}.tb-etq-l{outline:0;background:transparent}
/* platillos */
.tb-platos{display:grid;grid-template-columns:repeat(3,minmax(0,300px));justify-content:center;gap:22px}
.tb-platos.n1{grid-template-columns:minmax(0,420px)}.tb-platos.n2,.tb-platos.n4{grid-template-columns:repeat(2,minmax(0,340px))}
.tb-plato{margin:0}.tb-plato img{width:100%;aspect-ratio:4/5;object-fit:cover}
.tb-plato figcaption{display:grid;gap:2px;margin-top:12px}.tb-plato b{font-family:'Mulish',sans-serif;font-weight:800;font-size:14px;letter-spacing:.16em;text-transform:uppercase}.tb-plato span{font-style:italic}
/* reseñas */
.tb-res blockquote{max-width:720px;margin:0 auto 40px}.tb-res cite{font-style:normal;font-size:14px;color:var(--verde)}
/* visita */
.tb-tabla{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:30px;max-width:980px;margin:0 auto}
.tb-tabla h3{font-size:14px;color:var(--verde);margin-bottom:10px}
.tb-tabla .tb-cur{margin-bottom:4px}.tb-tabla a{text-decoration:none}
.tb-tabla .como-llegar{font-family:'Mulish',sans-serif;font-weight:700;font-size:14px;letter-spacing:.14em;text-transform:uppercase;color:var(--rojo);text-decoration:underline}
.tb-mapa{max-width:980px;margin:50px auto 0;border:8px solid var(--verde)}
.tb-mapa iframe{display:block;width:100%;height:360px;border:0;filter:sepia(.25)}
/* galería */
.tb-galeria{padding-top:0}
.tb-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:1180px;margin:0 auto}
.tb-gal.n1{grid-template-columns:minmax(0,640px);justify-content:center}.tb-gal.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.tb-gal.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.tb-gal figure{margin:0}.tb-gal img{width:100%;aspect-ratio:1;object-fit:cover}
/* pie */
.tb-pie{background:var(--verde);color:#F4E7B8;padding:70px 16px 110px;text-align:center;display:grid;justify-items:center;gap:22px}
.tb-rs{display:flex;gap:12px;justify-content:center}.tb-rs>*{display:inline-grid;place-items:center;width:36px;height:36px}.tb-rs svg{width:20px;height:20px;fill:currentColor}
.tb-pnav{display:flex;gap:26px;flex-wrap:wrap;justify-content:center;font-size:14px}.tb-pnav a{text-decoration:none}
.tb-copy{font-size:14px;opacity:.7}
.tb-reserva{position:fixed;right:22px;bottom:22px;z-index:45;display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 30px;background:var(--rojo);color:var(--on-rojo);font-size:14px;text-decoration:none;box-shadow:0 10px 26px rgba(0,0,0,.3)}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--verde);color:#F4E7B8;font:800 11px/1 'Mulish',sans-serif;padding:8px 12px;letter-spacing:.1em}
@media (max-width:760px){
  .tb-barra{grid-template-columns:1fr;justify-items:center;gap:8px;padding:12px}
  .tb-nav{display:none}
  .tb-dos{grid-template-columns:1fr;height:auto}
  .tb-mitad{height:58svh}
  .tb-mitad em{left:16px;right:16px;text-align:center}
  .tb-carta{columns:1}
  .tb-platos,.tb-platos.n2,.tb-platos.n4{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tb-platos.n1{grid-template-columns:minmax(0,1fr)}
  .tb-gal,.tb-gal.n2,.tb-gal.n3{grid-template-columns:repeat(2,minmax(0,1fr))}.tb-gal.n1{grid-template-columns:minmax(0,1fr)}
  .tb-reserva{left:0;right:0;bottom:0;min-height:56px;box-shadow:none}
  .etq{bottom:66px}
}
`;
