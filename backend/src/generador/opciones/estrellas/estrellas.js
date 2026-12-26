// Opción AG "Estrellas" (7-dic-2026). Única referencia: madie.es (One Page Love, restaurante/repostería).
// Para restaurantes, cafeterías y panaderías: entra por el camino de restaurantes (restaurante/plantilla.js) con el menú
// del cliente; si se pide para otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (medida el 7-dic-2026 a 1440 px):
// 1. Papel crema (#F6EFE6), tinta vino (#63001E) y rosa claro (#F7A1C4) en pastillas.
// 2. Portada en una tarjeta redondeada con la foto oscura del local; titular en letra ancha y mayúsculas: dos renglones
//    solo con contorno y el último relleno; texto chico, pastilla rosa y un enlace; un sello circular que gira.
// 3. Historia centrada: etiqueta chica entre rayas, título con contorno y una segunda línea en cursiva con serifa;
//    abajo una onda que pasa a la banda vino, donde hay un mazo de fotos con flechas.
// 4. Carta: "Las" en cursiva y "ESTRELLAS" enorme; pastillas por categoría; cada categoría con su nombre en contorno y su
//    número; productos en dos columnas con foto recortada, nombre en mayúsculas y descripción en cursiva chica.
// 5. Foto a todo lo ancho con titular centrado (contorno + relleno) y pastilla; galería de fotos redondeadas;
//    "Encuéntranos" en la banda vino con tarjetas de horario, teléfono y correo; pie vino con el nombre.
// Letra: Archivo ancho (sustituye a Dazzle Unicase), EB Garamond cursiva (sustituye a Cottorway) e Inter.
//
// Técnica: CSS nativo (text-stroke para el contorno, ondas en SVG); el mazo de fotos cambia con un script corto.
// Sin librerías. Con "reducir movimiento" el sello no gira.
import { sinPlatillos, repartidor, temaFoto } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { lineasHorario } from '../../kit/horas.js';

export const PAR_AG = { titulos: 'Archivo', cuerpo: 'Inter', ui: 'Inter', estilo: 'moderno' };
export const URL_FUENTES_AG = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800&family=EB+Garamond:ital,wght@1,500&family=Inter:wght@400;600;700&display=swap';
const MAX_POR_CATEGORIA = 12;

const ONDA_ABAJO = '<svg class="eg-onda" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40C240 0 480 0 720 30s480 60 720 20V90H0Z" fill="currentColor"/></svg>';
const ONDA_ARRIBA = '<svg class="eg-onda eg-onda-arr" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50C240 90 480 90 720 60S1200 0 1440 40V0H0Z" fill="currentColor"/></svg>';

/** Titular en renglones: todos con contorno menos el último, que va relleno. */
// Sello circular (23-dic-2026): con el nombre repetido 3 veces, un nombre largo daba más de una vuelta y se encimaba
// ("LA CORO LA CORONELA…", "OSTOSTERIA…"). Se repite las veces que caben (~30 letras por vuelta) y textLength lo
// ajusta para que cierre justo en la vuelta. Recibe el nombre ya escapado y en mayúsculas.
export const LARGO_SELLO = 237;
export const textoSello = (nombreEsc) => {
  const base = `${nombreEsc} · `;
  const letras = base.replace(/&[a-z#0-9]+;/gi, 'x').length;
  const veces = Math.max(1, Math.min(3, Math.round(30 / letras)));
  return `<textPath href="#eg-c" textLength="${LARGO_SELLO}" lengthAdjust="spacingAndGlyphs">${base.repeat(veces)}</textPath>`;
};
/** Arregla el sello de una Estrellas ya guardada (idempotente: solo toca el sello viejo, sin textLength). */
export const conSelloQueCierra = (html) => String(html).replace(/<textPath href="#eg-c">([^<]*)<\/textPath>/, (m, t) => textoSello(t.split(' · ')[0]));

export function contorno(texto, { renglones = 3 } = {}) {
  const ps = String(texto || '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return `<b>${esc(ps.join(' '))}</b>`;
  const n = Math.min(renglones, ps.length);
  const por = Math.ceil(ps.length / n);
  const rs = [];
  for (let k = 0; k < ps.length; k += por) rs.push(ps.slice(k, k + por).join(' '));
  return rs.map((r, k) => (k === rs.length - 1 ? `<b>${esc(r)}</b>` : `<span class="eg-cont">${esc(r)}</span>`)).join('<br>');
}

/** Datos parejos venga de restaurantes (d.menu, d.fotosSl) o de la plantilla general (brief). */
export function datosEstrellas(d) {
  const brief = d.brief || {}, mat = d.mat || {}, c = brief.contacto || {};
  const t = d.t || d.textos || {};
  const cats = (d.menu?.categorias?.length ? d.menu.categorias : (() => {
    const m = new Map();
    for (const it of brief.oferta?.items || []) {
      const x = typeof it === 'string' ? { nombre: it } : it;
      if (!x?.nombre) continue;
      const g = String(x.grupo || '').trim() || 'Lo que ofrecemos';
      if (!m.has(g)) m.set(g, { nombre: g, items: [] });
      m.get(g).items.push({ nombre: x.nombre, precio: brief.oferta?.mostrar_precios === false ? '' : (x.precio_o_rango || x.precio || ''), descripcion: x.descripcion_corta || x.descripcion || '' });
    }
    return [...m.values()];
  })()).map((g) => ({ nombre: g.nombre, items: (g.items || []).slice(0, MAX_POR_CATEGORIA) })).filter((g) => g.items.length);
  const prods = (d.menu?.productos || []).filter((x) => x.img);
  const k = (s) => String(s || '').toLowerCase().trim();
  const fotoDe = (nombre) => prods.find((p) => k(p.nombre) === k(nombre)) || prods.find((p) => k(p.nombre) && (k(p.nombre).includes(k(nombre)) || k(nombre).includes(k(p.nombre))));
  // Si el menú no trae categorías pero hay productos con foto, la carta son esos productos.
  const grupos = cats.length ? cats : (prods.length ? [{ nombre: 'Lo más pedido', items: prods.slice(0, MAX_POR_CATEGORIA).map((p) => ({ nombre: p.nombre, precio: p.precio, descripcion: p.descripcion })) }] : []);
  const usadas = new Set();
  const conFoto = grupos.map((g) => ({ ...g, items: g.items.map((it) => { if (it.img && !usadas.has(it.img)) { usadas.add(it.img); return it; } const p = fotoDe(it.nombre); if (p && !usadas.has(p.img)) { usadas.add(p.img); return { ...it, img: p.img, recortado: p.recortado }; } return it; }) }));
  // Fotos reales (local, trabajos): restaurantes las traen en fotosSl; la plantilla general, en mat.
  const reales = sinPlatillos(d, d.fotosSl?.length ? d.fotosSl : [mat.hero, ...(mat.local || []), ...(mat.trabajos || []), ...(mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto')].filter(Boolean))
    .filter((x, i, a) => x?.url && a.findIndex((y) => y?.url === x.url) === i);
  const dir = d.direccion || [c.direccion?.calle || (typeof c.direccion === 'string' ? c.direccion : ''), c.direccion?.colonia, c.direccion?.ciudad].filter(Boolean).join(', ');
  return {
    letra: d.letra, nombre: d.nombre || brief.negocio?.nombre || '', logo: d.logoBarra || '', logoOscuro: d.logoOscuro || d.logoBarra || '',
    titular: t.titular || '', subtitulo: t.subtitulo || '', cta: t.cta || 'Pide por WhatsApp', visita: t.visita || 'Visítanos',
    historia: String(t.sobre || brief.confianza?.historia_corta || '').trim(),
    promo: d.promo || brief.oferta?.promocion_actual || '',
    grupos: conFoto, sueltos: prods.filter((p) => !usadas.has(p.img)).slice(0, d.acomodo ? 13 : 6), docs: d.menuDocs || d.menu?.docs || [], menus: d.menus || [],
    reales, acomodo: !!d.acomodo, portada: d.acomodo ? d.portada || null : null, testimonios: d.testimonios || [], horario: d.horarios || (typeof c.horarios === 'string' ? c.horarios : ''), direccion: dir,
    tel: d.tel || '', email: d.email || c.email || '', redes: d.redes || [], instagram: String(c.instagram || '').replace(/^@/, ''),
  };
}

const img = (x, { cls = '', eager = false } = {}) => `<img${cls ? ` class="${cls}"` : ''} src="${esc(x.url || x.img)}" alt="${esc(x.alt || x.nombre || '')}" loading="${eager ? 'eager' : 'lazy'}"${x.ancho ? ` width="${x.ancho}" height="${x.alto}"` : ''}>`;

/** Página completa. */
export function paginaEstrellas(d) {
  const D = datosEstrellas(d);
  const p = d.pal || {}, f = d.f || {};
  const wa = d.wa ? ` href="${esc(d.wa)}" target="_blank" rel="noopener"` : ' href="#contacto"';
  // Ninguna foto se repite (19-dic-2026, Mare Que Burger AG: la misma foto salía en el mazo, en "lo más pedido" y en la
  // galería, y al guardar se cambiaba por 7 rellenos). Cada foto va una sola vez: portada, mazo, carta, sueltos, banda y
  // galería, en ese orden; la galería lleva solo las que sobran y tantas columnas como fotos.
  const clave = (u) => String(u || '').replace(/&amp;/g, '&').split('#')[0].replace(/[?&]w=\d+/, '').replace(/\?$/, '');
  const vistas = new Set();
  const tomar = (u) => { const k = clave(u); if (!k || vistas.has(k)) return false; vistas.add(k); return true; };
  // Con acomodo (kit/acomodo_fotos.js): el mazo "Un vistazo a…" lleva el lugar y su gente; la banda "¿Se te antojó?" y
  // "Mira lo que preparamos", comida. Los platillos con renglón en la carta van junto a su nombre.
  const R = D.acomodo ? repartidor({ reales: D.reales, portada: D.portada }) : null;
  const lugarR = [];
  if (R) while (lugarR.length < 4 && R.hayLocal()) lugarR.push(R.local({ estricto: true }));
  const reales = (R ? [D.portada || lugarR.shift(), ...lugarR, ...R.sobran()].filter(Boolean) : D.reales).filter((x) => !vistas.has(clave(x.url)));
  const [hero, ...resto0] = reales; if (hero) tomar(hero.url);
  const mazo = R ? resto0.slice(0, Math.max(lugarR.length, Math.min(2, resto0.length))).filter((x) => tomar(x.url)) : resto0.filter((x) => tomar(x.url)).slice(0, 4);
  for (const x of resto0) if (!mazo.includes(x)) vistas.delete(clave(x.url));
  D.grupos = D.grupos.map((g) => ({ ...g, items: g.items.map((it) => (it.img && !tomar(it.img) ? { ...it, img: '', recortado: false } : it)) }));
  D.sueltos = D.sueltos.filter((x) => tomar(x.img));
  let resto = resto0.filter((x) => !mazo.includes(x) && !vistas.has(clave(x.url)));
  if (R) {
    resto = resto.filter((x) => temaFoto(x) === 'comida');
    // Los platillos sin renglón en la carta (sueltos) se reparten: uno a la banda; con 4 o más, parte a "Mira lo que
    // preparamos", y hasta 6 se quedan junto a la carta con su nombre.
    const m = resto.length + D.sueltos.length - 1;
    const enGaleria = m < 4 ? 0 : m === 4 ? 2 : Math.min(6, Math.max(3, m - 6));
    while (resto.length < 1 + enGaleria && D.sueltos.length) { const p = D.sueltos.pop(); resto.push({ url: p.img, alt: p.nombre, nombre: p.nombre, ancho: p.ancho, alto: p.alto }); vistas.delete(clave(p.img)); }
    D.sueltos = D.sueltos.slice(0, 6);
  }
  const banda = resto[0] || null; if (banda) tomar(banda.url);
  const galeria = resto.slice(banda ? 1 : 0).filter((x) => tomar(x.url)).slice(0, 6);
  // Columnas sin fila a medias: en computadora una por foto; en celular 2 o 3 según cuántas haya.
  const colsCel = (n) => (n <= 3 ? n : n === 4 ? 2 : 3);
  const parrafos = D.historia.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
  const nav = [['inicio', 'Inicio'], parrafos.length ? ['historia', 'Historia'] : null, D.grupos.length ? ['carta', 'Carta'] : null, ['contacto', D.visita]].filter(Boolean);
  const sello = `<span class="eg-sello" aria-hidden="true"><svg viewBox="0 0 100 100"><defs><path id="eg-c" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0"/></defs><text>${textoSello(esc(String(D.nombre).toUpperCase()))}</text></svg></span>`;
  const portada = `<section class="eg-hero" id="inicio"><div class="eg-hero-tarj">${hero ? img(hero, { cls: 'eg-hero-img', eager: true }) : ''}<div class="eg-hero-txt"><h1 class="eg-tit">${contorno(D.titular)}</h1>${D.subtitulo ? `<p class="eg-sub">${esc(D.subtitulo)}</p>` : ''}<p class="eg-acc"><a class="eg-pill"${wa}>${esc(D.cta)} →</a>${D.grupos.length ? '<a class="eg-link" href="#carta">Ver la carta</a>' : ''}</p></div>${sello}</div></section>`;
  const historia = parrafos.length ? `<section class="eg-hist" id="historia"><p class="eg-etq">Nuestra historia</p><h2 class="eg-h2">${contorno(D.nombre, { renglones: 1 }).replace(/<\/?b>/g, '').replace(/^/, '<span class="eg-cont">').replace(/$/, '</span>')}<br><i>${esc(parrafos.length > 1 ? 'desde el principio' : 'en pocas palabras')}</i></h2>${parrafos.slice(0, 3).map((x) => `<p>${esc(x)}</p>`).join('')}</section>` : '';
  const bandaMazo = mazo.length ? `<section class="eg-vino eg-mazo-sec">${ONDA_ARRIBA}<div class="eg-mazo-in"><div class="eg-mazo-txt"><p>${esc(parrafos[3] || `Un vistazo a ${D.nombre}.`)}</p>${mazo.length > 1 ? `<p class="eg-flechas"><button type="button" class="eg-ant" aria-label="Foto anterior">←</button><button type="button" class="eg-sig" aria-label="Foto siguiente">→</button><span class="eg-cuenta">01 / ${String(mazo.length).padStart(2, '0')}</span></p>` : ''}</div><div class="eg-mazo" data-n="${mazo.length}">${mazo.map((x, k) => `<figure class="eg-carta" style="--k:${k}">${img(x)}</figure>`).join('')}</div></div>${ONDA_ABAJO}</section>` : '';
  const pastillas = D.grupos.length > 1 ? `<nav class="eg-pills" aria-label="Categorías">${D.grupos.map((g, k) => `<a class="eg-pill${k ? ' eg-pill-o' : ''}" href="#cat-${k}">${esc(g.nombre)}</a>`).join('')}</nav>` : '';
  const carta = D.grupos.length ? `<section class="eg-carta-sec" id="carta"><div class="eg-carta-cab"><h2 class="eg-h2 eg-izq"><i>Nuestra</i><br><b>carta</b></h2></div>${pastillas}${D.grupos.map((g, k) => `<div class="eg-cat" id="cat-${k}"><h3><span>${esc(g.nombre)}</span><small>${String(g.items.length).padStart(2, '0')}</small></h3><ul class="eg-items">${g.items.map((it) => `<li${it.img ? '' : ' class="eg-sin-img"'}>${it.img ? `<img src="${esc(it.img)}" alt="${esc(it.nombre)}" loading="lazy" class="${it.recortado ? 'eg-rec' : ''}">` : ''}<div><p class="eg-it-n">${esc(it.nombre)}${it.precio ? ` <em>${esc(it.precio)}</em>` : ''}</p>${it.descripcion ? `<p class="eg-it-d">${esc(it.descripcion)}</p>` : ''}</div></li>`).join('')}</ul></div>`).join('')}${D.sueltos.length ? `<ul class="eg-sueltos" style="--n:${D.sueltos.length};--nc:${colsCel(D.sueltos.length)}">${D.sueltos.map((x) => `<li><img src="${esc(x.img)}" alt="${esc(x.nombre)}" loading="lazy"><p>${esc(x.nombre)}${x.precio ? ` <em>${esc(x.precio)}</em>` : ''}</p></li>`).join('')}</ul>` : ''}${D.docs.length || D.menus.length ? `<p class="eg-docs">${[...D.docs, ...D.menus].map((u, k) => `<a class="eg-pill eg-pill-o" href="${esc(u)}" target="_blank" rel="noopener">Ver menú${D.docs.length + D.menus.length > 1 ? ` ${k + 1}` : ''}</a>`).join('')}</p>` : ''}</section>` : '';
  const fotoBanda = true ? `<section class="eg-banda${banda ? '' : ' eg-banda-sin'}">${banda ? img(banda, { cls: 'eg-banda-img' }) : ''}<div class="eg-banda-txt"><h2 class="eg-tit">${contorno(D.promo || '¿Se te antojó?')}</h2><a class="eg-pill"${wa}>${esc(D.cta)} →</a></div></section>` : '';
  const resenas = D.testimonios.length ? `<section class="eg-res"><p class="eg-etq">Lo que dicen</p><div class="eg-res-in">${D.testimonios.slice(0, 3).map((x) => `<blockquote><p>“${esc(x.texto)}”</p><cite>${esc(x.nombre || '')}</cite></blockquote>`).join('')}</div></section>` : '';
  const gal = galeria.length ? `<section class="eg-gal${galeria.length < 3 ? ' pocas' : ''}"><div class="eg-gal-cab"><h2 class="eg-h2 eg-izq"><span class="eg-cont">Mira lo que</span><br><b>preparamos</b></h2>${D.instagram ? `<a class="eg-pill" href="https://instagram.com/${esc(D.instagram)}" target="_blank" rel="noopener">@${esc(D.instagram)} en Instagram →</a>` : ''}</div><div class="eg-gal-fila" style="--n:${galeria.length};--nc:${colsCel(galeria.length)}">${galeria.map((x) => `<figure>${img(x)}</figure>`).join('')}</div></section>` : '';
  const datos = [D.horario ? ['Horario', lineasHorario(D.horario).map(esc).join('<br>')] : null, D.tel ? ['WhatsApp', `<a${wa}>${esc(D.tel)}</a>`] : null, D.email ? ['Correo', `<a href="mailto:${esc(D.email)}">${esc(D.email)}</a>`] : null, D.redes.length ? ['Síguenos', `<span class="rs">${enlacesRedes(D.redes)}</span>`] : null].filter(Boolean);
  const contacto = `<section class="eg-vino eg-cont-sec" id="contacto">${ONDA_ARRIBA}<p class="eg-etq eg-etq-cl">Pásate a vernos</p><h2 class="eg-h2"><span class="eg-cont">${esc(D.visita)}</span></h2><div class="eg-cont-in">${D.direccion ? `<div class="eg-dir"><p>${esc(D.direccion)}</p><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${D.nombre} ${D.direccion}`)}" target="_blank" rel="noopener">Abrir en mapas →</a></div>` : ''}<div class="eg-datos">${datos.map(([e, v]) => `<p><small>${e}</small>${v}</p>`).join('')}<a class="eg-pill"${wa}>${esc(D.cta)} →</a></div></div></section>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_AG}" rel="stylesheet">
<style>
:root{--papel:${p.bg || '#F6EFE6'};--vino:${p.fg || '#63001E'};--rosa:${p.muted || '#F7A1C4'};--on-rosa:${p.onMuted || '#3A0012'};--crema:${p.crema || '#F6EFE6'};--ft:'Archivo',sans-serif;--fi:'EB Garamond',serif;--fc:'${f.cuerpo || 'Inter'}','Inter',sans-serif}
${CSS_ESTRELLAS}
</style></head>
<body class="l-estrellas">
<header class="barra"><div class="in">${D.logo ? `<span class="eg-lg eg-lg-osc">${D.logoOscuro}</span><span class="eg-lg eg-lg-cla">${D.logo}</span>` : `<span class="nombre">${esc(D.nombre)}</span>`}<nav>${nav.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav></div></header>
<main>${portada}${historia}${bandaMazo}${carta}${fotoBanda}${resenas}${gal}${contacto}</main>
<footer class="eg-pie"><p class="eg-pie-n">${esc(D.nombre)}</p><p>© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Estrellas</p></footer>
<span class="etq">Propuesta ${esc(D.letra)}</span>
${JS_ESTRELLAS}
</body></html>`;
}

export const JS_ESTRELLAS = `<script>(()=>{document.querySelectorAll('.eg-mazo-sec').forEach(s=>{const cs=[...s.querySelectorAll('.eg-carta')],n=cs.length,c=s.querySelector('.eg-cuenta');let a=0;const pon=()=>{cs.forEach((x,k)=>x.style.setProperty('--k',(k-a+n)%n));if(c)c.textContent=String(a+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');};s.querySelector('.eg-sig')?.addEventListener('click',()=>{a=(a+1)%n;pon();});s.querySelector('.eg-ant')?.addEventListener('click',()=>{a=(a-1+n)%n;pon();});});const b=document.querySelector('header.barra');if(b){const v=()=>b.classList.toggle('solida',scrollY>40);addEventListener('scroll',v,{passive:true});v();}})();</script>`;

export const CSS_ESTRELLAS = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--papel)}
body.l-estrellas{background:var(--papel);color:var(--vino);font-family:var(--fc);font-size:15px;line-height:1.6;-webkit-font-smoothing:antialiased}
img{max-width:100%;height:auto;display:block}a{color:inherit}button{font:inherit;color:inherit;cursor:pointer}
a:focus-visible,button:focus-visible{outline:3px solid var(--rosa);outline-offset:3px}
.eg-cont{-webkit-text-stroke:1.5px var(--trazo,var(--vino));color:transparent}
.eg-hero,.eg-banda,.eg-vino{--trazo:var(--crema)}
.eg-tit,.eg-h2{overflow-wrap:anywhere}
.eg-tit,.eg-h2{font-family:var(--ft);font-weight:800;font-stretch:125%;text-transform:uppercase;line-height:1.02;letter-spacing:.01em}
.eg-h2 i{font-family:var(--fi);font-style:italic;font-weight:500;text-transform:none;font-stretch:100%;letter-spacing:0}
.eg-pill{display:inline-flex;align-items:center;min-height:40px;padding:0 18px;border-radius:999px;background:var(--rosa);color:var(--on-rosa);font:700 11px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;border:1px solid var(--rosa)}
.eg-pill-o{background:transparent;color:var(--vino);border-color:var(--vino)}
.eg-etq{max-width:none;display:flex;align-items:center;justify-content:center;gap:12px;font:600 10px/1 var(--fc);letter-spacing:.2em;text-transform:uppercase;margin-bottom:18px}
.eg-etq::before,.eg-etq::after{content:"";width:22px;height:1px;background:currentColor;opacity:.6}
/* barra */
header.barra{position:fixed;top:0;left:0;right:0;z-index:40;transition:background .3s}
header.barra.solida{background:var(--papel)}
header.barra .in{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px clamp(20px,3vw,40px)}
header.barra .nombre{font:800 22px/1 var(--ft);font-stretch:125%;text-transform:uppercase;color:var(--crema);mix-blend-mode:difference}
header.barra.solida .nombre{color:var(--vino);mix-blend-mode:normal}
header.barra img{height:42px;width:auto;max-width:150px;object-fit:contain}
.eg-lg{display:inline-flex;align-items:center}.eg-lg-cla{display:none}header.barra.solida .eg-lg-osc{display:none}header.barra.solida .eg-lg-cla{display:inline-flex}
/* 19-dic-2026: el botón del menú en celular (movil.js) tomaba el color vino y no se veía sobre la portada oscura. */
header.barra:not(.solida) .menu-btn{color:#FFFFFF;background:rgba(0,0,0,.35)}
header.barra nav{display:flex;gap:6px;background:color-mix(in srgb,var(--papel) 80%,transparent);border-radius:999px;padding:4px}
header.barra nav a{font:600 11px/1 var(--fc);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;padding:9px 12px;border-radius:999px}
header.barra nav a:first-child{background:var(--vino);color:var(--papel)}
/* portada */
.eg-hero{padding:10px}
.eg-hero-tarj{position:relative;min-height:calc(100svh - 20px);border-radius:16px;overflow:hidden;display:flex;align-items:flex-end;background:#1B0B0C}
.eg-hero-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.55)}
.eg-hero-txt{position:relative;z-index:2;padding:clamp(24px,4vw,56px);max-width:760px;color:#FFFFFF}
.eg-hero .eg-tit{font-size:clamp(32px,4.4vw,62px);color:#FFFFFF}
/* Sobre una foto el titular va relleno, no hueco (22-dic-2026, Cafetería Impala: en contorno sobre su letrero de neón no se leía);
   el último renglón conserva la diferencia con el color claro de la marca. */
.eg-hero .eg-cont,.eg-banda .eg-cont{-webkit-text-stroke:0;color:#FFFFFF}.eg-hero .eg-tit b,.eg-banda .eg-tit b{color:var(--rosa)}
.eg-hero .eg-tit,.eg-banda .eg-tit{text-shadow:0 2px 22px rgba(0,0,0,.55)}
.eg-hero-tarj::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.62),rgba(0,0,0,.34) 45%,rgba(0,0,0,0) 75%)}
.eg-sub{max-width:46ch;margin:18px 0 24px;font-size:15px;opacity:.92}
.eg-acc{display:flex;flex-wrap:wrap;gap:18px;align-items:center}
.eg-link{font:600 11px/1 var(--fc);letter-spacing:.12em;text-transform:uppercase;text-decoration:none}
.eg-sello{position:absolute;right:clamp(16px,3vw,40px);bottom:clamp(16px,3vw,40px);width:110px;height:110px;color:#FFFFFF;z-index:1}
.eg-sello svg{width:100%;height:100%;animation:eg-gira 20s linear infinite}
.eg-sello text{font:700 8.6px var(--fc);letter-spacing:.18em;fill:currentColor}
@keyframes eg-gira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.eg-sello svg{animation:none}}
/* historia */
.eg-hist{text-align:center;padding:clamp(80px,12vw,150px) 20px clamp(60px,8vw,100px);max-width:720px;margin:0 auto}
.eg-hist .eg-h2{font-size:clamp(36px,5vw,72px);margin-bottom:28px}
.eg-hist .eg-h2 i{font-size:.8em}
.eg-hist p:not(.eg-etq){margin:0 auto 14px;max-width:56ch}
/* bandas vino con onda */
.eg-vino{position:relative;background:var(--vino);color:var(--crema);overflow-x:clip}
.eg-onda{display:block;width:100%;height:clamp(40px,6vw,90px);color:var(--papel);background:var(--vino)}
.eg-onda-arr{color:var(--papel);transform:scaleY(-1) scaleX(-1)}
.eg-mazo-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,5vw,80px);align-items:center;padding:clamp(40px,6vw,80px) clamp(20px,6vw,100px)}
.eg-mazo-txt p{max-width:44ch;margin-bottom:18px}
.eg-flechas{display:flex;align-items:center;gap:10px}
.eg-flechas button{width:40px;height:40px;border-radius:50%;border:0;background:var(--rosa);color:var(--on-rosa);font-size:16px}
.eg-cuenta{font:600 11px/1 var(--fc);letter-spacing:.14em;opacity:.7;margin-left:6px}
.eg-mazo{position:relative;aspect-ratio:4/5;max-width:420px;width:100%;justify-self:center}
.eg-carta{position:absolute;inset:0;margin:0;border-radius:18px;overflow:hidden;box-shadow:0 22px 40px rgba(0,0,0,.35);transform:translate(calc(var(--k) * 14px),calc(var(--k) * -10px)) rotate(calc(var(--k) * 3deg));z-index:calc(10 - var(--k));transition:transform .45s ease}
.eg-carta img{width:100%;height:100%;object-fit:cover}
/* carta */
.eg-carta-sec{max-width:1100px;margin:0 auto;padding:clamp(80px,10vw,130px) clamp(20px,4vw,40px)}
.eg-carta-cab{display:flex;flex-wrap:wrap;align-items:flex-end;gap:20px 40px;margin-bottom:30px}
.eg-izq{text-align:left}
.eg-carta-cab .eg-h2{font-size:clamp(46px,7vw,100px);line-height:.95}
.eg-carta-cab .eg-h2 i{font-size:.62em}
.eg-carta-intro{max-width:36ch;border-left:2px solid var(--vino);padding-left:18px}
.eg-pills{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:40px}
.eg-cat{margin-bottom:50px}
.eg-cat h3{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid color-mix(in srgb,var(--vino) 35%,transparent);padding-bottom:8px;margin-bottom:24px;font-family:var(--ft);font-weight:800;font-stretch:125%;text-transform:uppercase;font-size:clamp(20px,2vw,28px)}
.eg-cat h3 span{-webkit-text-stroke:1px var(--vino);color:transparent}
.eg-cat h3 small{font:600 11px/1 var(--fc);letter-spacing:.1em}
.eg-items{list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 40px}
.eg-items li{display:grid;grid-template-columns:76px 1fr;gap:16px;align-items:start}
.eg-items img{width:76px;height:76px;object-fit:cover;border-radius:12px}
.eg-items img.eg-rec{object-fit:contain;border-radius:0;filter:drop-shadow(0 8px 10px rgba(0,0,0,.18))}
.eg-items li.eg-sin-img{grid-template-columns:1fr;border-left:2px solid var(--rosa);padding-left:14px}
.eg-it-n{font:800 14px/1.25 var(--ft);font-stretch:125%;text-transform:uppercase}
.eg-it-n em{font:600 13px/1 var(--fc);font-style:normal;margin-left:6px;white-space:nowrap}
.eg-it-d{font-family:var(--fi);font-style:italic;font-size:15px;line-height:1.35;opacity:.85;margin-top:4px}
.eg-sueltos{list-style:none;display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:20px;margin-top:20px}
.eg-sueltos img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:14px}
.eg-sueltos p{font:800 12px/1.3 var(--ft);font-stretch:125%;text-transform:uppercase;margin-top:8px}
.eg-docs{display:flex;flex-wrap:wrap;gap:10px}
/* foto banda */
.eg-banda{position:relative;min-height:90svh;display:grid;place-items:center;overflow:hidden;text-align:center}
.eg-banda-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.5)}
.eg-banda-sin{min-height:60svh;background:var(--vino)}
.eg-banda-txt{position:relative;z-index:1;color:#FFFFFF;padding:20px;display:grid;justify-items:center;gap:26px}
.eg-banda .eg-tit{font-size:clamp(36px,6vw,86px);color:#FFFFFF;max-width:16ch}
/* reseñas */
.eg-res{padding:clamp(70px,9vw,120px) clamp(20px,4vw,40px);max-width:1100px;margin:0 auto}
.eg-res-in{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}
.eg-res blockquote{background:color-mix(in srgb,var(--rosa) 30%,var(--papel));border-radius:18px;padding:26px}
.eg-res blockquote p{font-family:var(--fi);font-style:italic;font-size:21px;line-height:1.35}
.eg-res cite{display:block;margin-top:12px;font:700 11px/1 var(--fc);letter-spacing:.12em;text-transform:uppercase;font-style:normal}
/* galería */
.eg-gal{padding:clamp(70px,9vw,120px) clamp(20px,4vw,50px)}
.eg-gal-cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:34px}
.eg-gal .eg-h2{font-size:clamp(34px,4.6vw,64px)}
.eg-gal-fila{display:grid;grid-template-columns:repeat(var(--n,6),minmax(0,1fr));gap:12px;max-width:calc(var(--n,6) * 320px);margin:0 auto}
/* 22-dic-2026 (Cafetería Impala): con una o dos fotos sobraba casi toda la pantalla; van a un lado del título, en grande. */
@media (min-width:761px){.eg-gal.pocas{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:clamp(30px,5vw,80px)}.eg-gal.pocas .eg-h2{font-size:clamp(28px,4vw,56px)}.eg-gal.pocas .eg-gal-cab{flex-direction:column;align-items:flex-start;margin:0}.eg-gal.pocas .eg-gal-fila{max-width:900px;width:100%}.eg-gal.pocas .eg-gal-fila figure:only-child{aspect-ratio:4/3}}
.eg-gal-fila figure{margin:0;aspect-ratio:3/4;border-radius:14px;overflow:hidden}
.eg-gal-fila img{width:100%;height:100%;object-fit:cover}
/* contacto */
.eg-cont-sec{text-align:center;padding-bottom:clamp(60px,8vw,100px)}
.eg-cont-sec .eg-h2{font-size:clamp(40px,6vw,86px);margin:0 20px 40px}
.eg-etq-cl{padding-top:clamp(40px,6vw,70px)}
.eg-cont-in{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;max-width:980px;margin:0 auto;padding:0 20px;text-align:left}
.eg-dir,.eg-datos{border-radius:18px;padding:28px;background:color-mix(in srgb,var(--vino) 70%,#000)}
.eg-dir p{font:800 clamp(20px,2vw,28px)/1.2 var(--ft);font-stretch:125%;text-transform:uppercase;margin-bottom:16px}
.eg-dir a{font:600 11px/1 var(--fc);letter-spacing:.14em;text-transform:uppercase;text-decoration:none;border-bottom:1px solid currentColor}
.eg-datos{display:grid;gap:14px;align-content:start}
.eg-datos small{display:block;font:600 10px/1.4 var(--fc);letter-spacing:.18em;text-transform:uppercase;opacity:.7}
.eg-datos a{text-decoration:none}
.eg-datos .eg-pill{justify-self:start;margin-top:6px}
.eg-datos .rs{display:flex;gap:10px;align-items:center;margin-left:-7px}.eg-datos .rs .red{margin:0;background:none;color:inherit;display:inline-grid;place-items:center;width:34px;height:34px}.eg-datos .rs svg{width:20px;height:20px;fill:currentColor}
.eg-pie{background:var(--vino);color:var(--crema);text-align:center;padding:20px 20px 100px;border-top:1px solid color-mix(in srgb,var(--crema) 18%,transparent)}
.eg-pie-n{font:800 clamp(40px,7vw,100px)/1 var(--ft);font-stretch:125%;text-transform:uppercase;margin:20px 0 30px}
.eg-pie p:last-child{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.7}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--vino);color:var(--crema);font:600 11px/1 var(--fc);padding:8px 12px;border-radius:999px}
@media (max-width:760px){
  header.barra nav{display:none}
  .eg-mazo-in{grid-template-columns:1fr}
  .eg-items{grid-template-columns:1fr}
  .eg-gal-fila,.eg-sueltos{grid-template-columns:repeat(var(--nc,3),minmax(0,1fr))}
  .eg-sello{width:84px;height:84px;top:80px;bottom:auto}
  .eg-hero .eg-tit{font-size:clamp(24px,7.4vw,34px)}
  .eg-h2,.eg-banda .eg-tit{font-size:clamp(28px,9vw,44px)!important}
  .eg-carta-cab .eg-h2{font-size:clamp(40px,12vw,60px)!important}
}
`;
