// Opción CG "Once" (17-dic-2026). Única referencia: 11elevenbar.com (bar y cocina, One Page Love).
// Para restaurantes, bares y cafeterías de noche: entra por el camino de restaurantes con el menú del cliente; si se
// pide para otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (vista el 17-dic-2026 a 1440 px y 390 px):
// 1. Portada oscura a todo el ancho con una tira horizontal de fotos y, al centro, un recuadro sólido con el nombre en
//    letras altas y condensadas; botón con solo el contorno.
// 2. Después, una frase grande en cursiva serif como declaración, centrada en fondo casi negro.
// 3. Carta en dos columnas con filetes dorados finos entre platillos.
// 4. Tira de fotos verticales que se recorre de lado.
// 5. Cita centrada en dorado, visita partida (mapa oscuro y datos) y el nombre enorme en el pie.
// Color: casi negro (#120D0B), hueso (#E9DCC9) y dorado (#C9A36A).
// Letra: Big Shoulders Display (nombre y rótulos), Cormorant Garamond (frases) y Jost (texto).
import { repartidor } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';
import { palabraMasLarga } from '../../kit/nombre_cabe.js';
import { datosRestaurante, imgR, horasR, mapaLiga, mapaHTML, ligaWa } from '../../kit/datos_restaurante.js';

export const PAR_CG = { titulos: 'Big Shoulders Display', cuerpo: 'Jost', ui: 'Jost', estilo: 'moderno' };
export const URL_FUENTES_CG = 'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;900&family=Cormorant+Garamond:ital,wght@0,500;1,500&family=Jost:wght@400;500;600&display=swap';

/** Página completa. */
export function paginaOnce(d) {
  const D = datosRestaurante(d);
  const p = d.pal || {};
  const wa = ligaWa(D.wa);
  const R = D.acomodo ? repartidor({ reales: D.reales, platillos: D.platillos, portada: null }) : null;
  const reales = R ? [] : [...D.reales], plats = R ? R.plats : [...D.platillos];
  const visitaR = R?.local({ ancha: true }) || null;
  // La tira de la portada: hasta 3 fotos (lugar primero); el resto va a la tira de platillos y a la galería.
  const tira = [];
  if (R) tira.push(...[R.local({ estricto: true }), R.comida(), R.local()].filter(Boolean));
  while (!R && tira.length < 3 && (reales.length || plats.length)) tira.push((tira.length % 2 ? plats.shift() : reales.shift()) || reales.shift() || plats.shift());
  const nRow = plats.length >= 6 ? 6 : plats.length >= 4 ? 4 : plats.length >= 2 ? 2 : plats.length;
  const fila = plats.splice(0, nRow);
  const fotoVisita = R ? visitaR : reales.shift() || plats.shift();
  const galeria = fotosParejas(R ? R.sobran() : [...reales, ...plats]);
  const horas = horasR(D.horario);
  const mapa = mapaLiga(D);

  // Índice fijo a la derecha (en computadora): números y nombres de las secciones; marca dónde va el visitante.
  const secs = [['#nosotros', 'Nosotros'], D.grupos.length && ['#menu', 'Carta'], D.testimonios.length && ['#resenas', 'Reseñas'], ['#contacto', 'Visítanos']].filter(Boolean);
  const indice = `<nav class="on-indice" aria-label="Secciones">${secs.map(([h, x], k) => `<a href="${h}"><b>${String(k + 1).padStart(2, '0')}</b><span>${esc(x)}</span></a>`).join('')}</nav>`;
  // Sin barra arriba: el logo va en la placa y las redes en la visita y el pie. La navegación es solo el índice.
  // El nombre se achica lo necesario para que su palabra más larga quepa entera en la placa y en el pie.
  const largo = (palabraMasLarga(D.nombre.toUpperCase(), 0.68) + 0.1).toFixed(2);
  const portada = `<section class="on-portada" id="inicio"><div class="on-tira n${tira.length}">${tira.map((x, k) => `<figure class="f${k + 1}">${imgR(x, { eager: true })}</figure>`).join('')}</div><div class="on-placa">${D.logo ? `<span class="on-logo">${D.logo}</span>` : ''}<p class="on-nombre" style="--l:${largo}">${esc(D.nombre)}</p>${D.ciudad ? `<p class="on-ciudad">${esc(D.ciudad)}</p>` : ''}<a class="on-btn"${wa}>${esc(D.cta)}</a></div></section>`;

  const parr = D.parrafos.length ? D.parrafos : [D.subtitulo].filter(Boolean);
  const nosotros = `<section class="on-frase" id="nosotros"><h1>${esc(D.titular || D.nombre)}</h1>${parr.slice(0, 2).map((x) => `<p>${esc(x)}</p>`).join('')}</section>`;

  const carta = D.grupos.length ? `<section class="on-carta" id="menu"><p class="on-rot">${esc(D.categorias)}</p><div class="on-cols n${Math.min(2, D.grupos.length)}">${D.grupos.map((g) => `<div class="on-grupo"><h2>${esc(g.nombre)}</h2><ul>${g.items.map((it) => liMenu(it, `<span class="on-it"><b>${esc(it.nombre)}</b>${it.precio ? `<span>${esc(it.precio)}</span>` : ''}</span>${it.descripcion ? `<i>${esc(it.descripcion)}</i>` : ''}`, { bloque: true })).join('')}</ul></div>`).join('')}</div>${D.docs.length ? `<p class="on-docs">${D.docs.map((u, k) => `<a class="on-btn" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `Menú ${k + 1} (PDF)` : 'Menú en PDF'}</a>`).join('')}</p>` : ''}</section>` : '';

  const platos = fila.length ? `<section class="on-platos" aria-label="${esc(D.destacados)}"><p class="on-rot">${esc(D.destacados)}</p><div class="on-fila n${fila.length}">${fila.map((x) => `<figure>${imgR(x)}${x.nombre ? `<figcaption>${esc(x.nombre)}</figcaption>` : ''}</figure>`).join('')}</div></section>` : '';

  const cita = D.testimonios.length ? `<section class="on-cita" id="resenas">${D.testimonios.slice(0, 1).map((x) => `<blockquote><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('')}</section>` : (D.promo ? `<section class="on-cita"><blockquote><p>${esc(D.promo)}</p></blockquote></section>` : '');

  const visita = `<section class="on-visita${D.direccion || fotoVisita ? '' : ' solo'}" id="contacto"><div class="on-vd"><p class="on-rot">${esc(D.visita)}</p>${D.direccion ? `<p class="on-dir">${esc(D.direccion)}</p>` : ''}${horas.length ? `<ul class="on-horas">${horas.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}${D.tel ? `<p><a class="on-tel"${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p><a class="on-tel" href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}<p class="on-bts"><a class="on-btn on-lleno"${wa}>${esc(D.cta)}</a>${mapa ? `<a class="on-btn como-llegar" href="${esc(mapa)}" target="_blank" rel="noopener">Cómo llegar</a>` : ''}</p></div>${D.direccion || fotoVisita ? `<div class="on-vm">${D.direccion ? mapaHTML(D) : ''}${fotoVisita ? `<figure class="on-vf">${imgR(fotoVisita)}</figure>` : ''}</div>` : ''}</section>`;

  const fotos = galeria.length ? `<section class="on-galeria" aria-label="Fotos de ${esc(D.nombre)}"><div class="on-gal n${columnasParejas(galeria.length)}">${galeria.map((x) => `<figure>${imgR(x)}</figure>`).join('')}</div></section>` : '';

  const pie = `<footer class="on-pie"><p class="on-grande" style="--l:${largo}">${esc(D.nombre)}</p><div class="on-pcols">${D.direccion ? `<p>${esc(D.direccion)}</p>` : ''}${D.redes.length ? `<p class="on-rs">${enlacesRedes(D.redes)}</p>` : ''}<p>© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Once</p></div></footer>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_CG}" rel="stylesheet">
<style>
:root{--noche:#120D0B;--hueso:#E9DCC9;--oro:${p.primary || '#C9A36A'};--on-oro:${p.onPrimary || '#120D0B'};--placa:${p.banda || '#1E1612'}}
${CSS_ONCE}
</style></head>
<body class="l-once">
${indice}
<main>${portada}${nosotros}${carta}${platos}${cita}${visita}${fotos}</main>
${pie}
<span class="etq">Propuesta ${esc(D.letra)}</span>
<script>(()=>{const ls=[...document.querySelectorAll('.on-indice a')];if(!ls.length||!('IntersectionObserver' in window))return;const io=new IntersectionObserver((es)=>es.forEach((e)=>{if(e.isIntersecting)ls.forEach((a)=>a.classList.toggle('activo',a.getAttribute('href')==='#'+e.target.id));}),{rootMargin:'-45% 0px -50% 0px'});ls.forEach((a)=>{const t=document.querySelector(a.getAttribute('href'));if(t)io.observe(t);});})();</script>
</body></html>`;
}

export const CSS_ONCE = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-once{background:var(--noche);color:var(--hueso);font-family:'Jost',sans-serif;font-size:17px;line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:clip}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible{outline:2px solid var(--oro);outline-offset:3px}
.on-rot,.on-nav,.on-btn,.on-ciudad,.on-grupo h2,.on-cita cite{font-family:'Big Shoulders Display',sans-serif;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
.on-rot{color:var(--oro);font-size:16px;margin-bottom:30px;text-align:center}
.on-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 26px;border:1px solid var(--oro);color:var(--oro);font-size:16px;text-decoration:none;transition:background .3s,color .3s}
.on-btn:hover,.on-lleno{background:var(--oro);color:var(--on-oro)}
/* portada */
.on-portada{position:relative;min-height:min(100svh,900px);display:grid;place-items:center;overflow:hidden}
.on-barra{position:absolute;inset:0 0 auto;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px clamp(16px,3vw,44px)}
.on-mini{font-family:'Big Shoulders Display',sans-serif;font-weight:900;font-size:22px;letter-spacing:.08em;text-transform:uppercase;text-decoration:none}
.on-logo img{max-height:52px;width:auto;max-width:170px}
.on-indice{position:fixed;right:clamp(14px,2vw,30px);top:50%;transform:translateY(-50%);z-index:40;display:grid;gap:14px;padding:18px 14px;background:rgba(18,13,11,.72);border-left:1px solid var(--oro);backdrop-filter:blur(6px)}
.on-indice a{display:grid;grid-template-columns:24px 1fr;align-items:baseline;gap:10px;text-decoration:none;color:var(--hueso)}
.on-indice b{font-family:'Big Shoulders Display',sans-serif;font-weight:900;font-size:22px;color:var(--oro)}
.on-indice span{font-family:'Big Shoulders Display',sans-serif;font-weight:700;font-size:15px;letter-spacing:.16em;text-transform:uppercase}
.on-indice a.activo span,.on-indice a:hover span{color:var(--oro)}
.on-rs{display:flex;gap:10px}.on-rs>*{display:inline-grid;place-items:center;width:36px;height:36px}.on-rs svg{width:19px;height:19px;fill:currentColor}
/* portada: collage de fotos sueltas, enmarcadas y giradas, alrededor de la placa */
.on-portada{padding:clamp(40px,6vw,80px) 0}
.on-tira{position:absolute;inset:0}
.on-tira figure{position:absolute;margin:0;overflow:hidden;border:7px solid var(--hueso);box-shadow:0 24px 50px rgba(0,0,0,.55)}
.on-tira figure img{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:cover;filter:saturate(.9)}
.on-tira .f1{left:4%;top:8%;width:30%;height:56%;transform:rotate(-4deg)}
.on-tira .f2{right:5%;top:5%;width:26%;height:46%;transform:rotate(3deg)}
.on-tira .f3{right:14%;bottom:6%;width:28%;height:38%;transform:rotate(-2deg)}
.on-tira.n1 .f1{left:6%;top:10%;width:40%;height:70%}
.on-tira.n2 .f2{top:auto;bottom:7%;right:6%;width:32%;height:52%}
.on-placa{position:relative;z-index:3;background:var(--placa);padding:clamp(34px,4vw,56px) clamp(30px,5vw,70px);text-align:center;display:grid;justify-items:center;gap:14px;max-width:min(92vw,640px);box-shadow:0 30px 60px rgba(0,0,0,.45)}
.on-nombre{font-family:'Big Shoulders Display',sans-serif;font-weight:900;font-size:min(clamp(54px,8vw,120px),calc((min(92vw,640px) - 2*clamp(30px,5vw,70px))/var(--l,6)));line-height:1;text-transform:uppercase;letter-spacing:.02em}
.on-ciudad{color:var(--oro);font-size:16px}
/* frase */
.on-frase{padding:clamp(80px,10vw,150px) clamp(18px,8vw,140px);text-align:center;max-width:1100px;margin:0 auto}
.on-frase h1{font-family:'Cormorant Garamond',serif;font-style:italic;font-weight:500;font-size:clamp(36px,4.6vw,66px);line-height:1.12;margin-bottom:34px}
.on-frase p{max-width:62ch;margin:0 auto 14px;color:#CDBFAB}
/* carta */
.on-carta{padding:clamp(60px,7vw,110px) clamp(18px,6vw,90px);border-top:1px solid rgba(201,163,106,.3)}
.on-cols{columns:2;column-gap:90px;max-width:1100px;margin:0 auto}.on-cols.n1{columns:1;max-width:640px}
.on-grupo{break-inside:avoid;margin-bottom:50px}
.on-grupo h2{font-size:28px;color:var(--oro);margin-bottom:10px}
.on-grupo ul{list-style:none}
.on-grupo li{padding:14px 0;border-bottom:1px solid rgba(201,163,106,.35)}
.on-it{display:flex;justify-content:space-between;gap:16px}.on-it b{font-weight:600}.on-it span{color:var(--oro);white-space:nowrap}
.on-grupo i{display:block;color:#BDAF9B;font-size:16px}
.on-docs{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:10px}
/* platillos */
.on-platos{padding:clamp(50px,6vw,90px) 0 clamp(60px,7vw,110px)}
.on-fila{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:10px;padding:0 clamp(16px,3vw,44px)}
.on-fila.n6{--n:6}.on-fila.n4{--n:4}.on-fila.n2{--n:2}.on-fila.n1{--n:1;max-width:700px;margin:0 auto}
.on-fila figure{margin:0}.on-fila img{width:100%;aspect-ratio:3/4;object-fit:cover}
.on-fila.n1 img{aspect-ratio:16/10}
.on-fila figcaption{margin-top:10px;font-size:16px;font-weight:600}
/* cita */
.on-cita{padding:clamp(70px,8vw,120px) clamp(18px,8vw,140px);text-align:center;background:var(--placa)}
.on-cita blockquote{max-width:820px;margin:0 auto 40px}
.on-cita p{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:clamp(26px,2.8vw,38px);line-height:1.3;color:var(--oro)}
.on-cita cite{display:block;margin-top:16px;font-style:normal;font-size:15px}
/* visita */
.on-visita{display:grid;grid-template-columns:1fr 1.2fr;min-height:520px}.on-visita.solo{grid-template-columns:1fr;min-height:0;text-align:center}.on-visita.solo .on-vd .on-rot{text-align:center}.on-visita.solo .on-bts{justify-content:center}
.on-vd{padding:clamp(50px,6vw,90px) clamp(18px,5vw,80px);display:grid;align-content:center;gap:14px}
.on-vd .on-rot{text-align:left;margin-bottom:6px}
.on-dir{font-family:'Cormorant Garamond',serif;font-size:28px;line-height:1.25}
.on-horas{list-style:none;color:#CDBFAB}
.on-tel{text-decoration:none;font-weight:500}
.on-bts{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}
.on-vm{display:grid;grid-auto-rows:1fr}
.on-vm .mapa iframe{display:block;width:100%;height:100%;min-height:320px;border:0;filter:invert(.9) hue-rotate(180deg) grayscale(.5)}
.on-vf{margin:0}.on-vf img{width:100%;height:100%;min-height:280px;object-fit:cover}
/* galería */
.on-galeria{padding:clamp(50px,6vw,90px) clamp(16px,3vw,44px)}
.on-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:1300px;margin:0 auto}
.on-gal.n1{grid-template-columns:minmax(0,700px);justify-content:center}.on-gal.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.on-gal.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.on-gal figure{margin:0}.on-gal img{width:100%;aspect-ratio:1;object-fit:cover}
/* pie */
.on-pie{padding:60px clamp(16px,3vw,44px) 40px;border-top:1px solid rgba(201,163,106,.3);overflow:hidden}
.on-grande{font-family:'Big Shoulders Display',sans-serif;font-weight:900;font-size:min(clamp(64px,15vw,230px),calc((100vw - 2*clamp(16px,3vw,44px) - 20px)/var(--l,6)));line-height:1;text-transform:uppercase;color:var(--oro);text-align:center}
.on-pcols{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;margin-top:30px;font-size:15px;color:#BDAF9B}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--oro);color:var(--on-oro);font:600 11px/1 'Jost',sans-serif;padding:8px 12px;letter-spacing:.08em}
@media (max-width:760px){
  .on-indice{display:none}
  .on-portada{min-height:0;display:block;padding:0 0 30px}
  .on-tira{position:relative;inset:auto;height:330px;width:100%;justify-self:stretch;align-self:stretch}
  .on-tira .f1{left:4%;top:16px;width:54%;height:230px}
  .on-tira .f2{right:4%;top:40px;width:44%;height:170px}
  .on-tira .f3{right:auto;left:34%;bottom:0;width:42%;height:140px}
  .on-tira.n1 .f1{left:6%;width:88%;height:290px}
  .on-tira.n2 .f2{bottom:auto;top:110px;width:50%;height:200px}
  .on-tira figure{border-width:5px}
  .on-placa{margin:-20px auto 0;width:92vw}
  .on-fila,.on-fila.n6,.on-fila.n4{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:72%;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px}
  .on-fila figure{scroll-snap-align:start}
  .on-fila.n1{grid-auto-columns:100%}
  .on-cols{columns:1}
  .on-visita{grid-template-columns:1fr}
  .on-pcols{flex-direction:column;text-align:center}
}
`;
