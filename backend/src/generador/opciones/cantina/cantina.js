// Opción AJ "Cantina" (8-dic-2026). Única referencia: artsdistrictkitchen.com (cocina de bar dentro de una cervecería).
// Para restaurantes, bares y cocinas de barra: entra por el camino de restaurantes con el menú del cliente; si se pide
// para otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y 390 px):
// 1. Fondo negro con destellos rojizos desenfocados; barra fija con el logo en placa, menú en mayúsculas condensadas,
//    iconos de redes y el teléfono en un botón con borde dorado.
// 2. Portada en collage: foto alta y oscurecida a la izquierda, titular enorme en dorado condensado con una estrella
//    y una palabra en cursiva ("Good times *with* great friends"); a la derecha, dirección y horario con iconos finos;
//    una segunda foto se encima abajo a la derecha y, abajo a la izquierda, una raya dorada con "Desde 2019".
// 3. Secciones de texto con una raya dorada antes del título; fotos encimadas con un bloque dorado o gris detrás.
// 4. Menú: título a la izquierda, categorías en columna alineadas a la derecha (la activa con raya) y los platillos a
//    la derecha: nombre dorado condensado, precio a la orilla y descripción gris chica. En el celular, pestañas que se
//    deslizan.
// 5. "Quiénes somos" con collage y la placa del logo; "Recién salido de la cocina": mosaico de fotos con bloques.
// 6. "Bueno saber": preguntas en acordeón con "+"; contacto en una tarjeta gris con iconos junto al mapa oscuro;
//    tarjeta con tres estrellas para la invitación final entre dos fotos; pie con la placa grande del logo.
// Color: negro, gris carbón y el dorado (#856B39 en el modelo; aquí el color de la marca si es vivo).
// Letra: Big Shoulders Display (sustituye a Bartender), Rye para la placa, Yellowtail para la cursiva y Montserrat.
//
// Los tamaños de letra pasan por el piso de 20 px (conPisoTexto); la placa del nombre usa "font:" porque es un logo.
// Técnica: CSS nativo (grid con encimados, details/summary para las preguntas). Un script corto cambia las categorías
// del menú y oscurece la barra al bajar. Sin librerías; con "reducir movimiento" no hay desplazamiento suave.
import { sinPlatillos, repartidor } from '../../kit/acomodo_fotos.js';
import { esc, noEsPlatillo } from '../../kit/utiles.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';

export const PAR_AJ = { titulos: 'Big Shoulders Display', cuerpo: 'Montserrat', ui: 'Montserrat', estilo: 'moderno' };
export const URL_FUENTES_AJ = 'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Montserrat:ital,wght@0,400;0,500;0,700;1,600&family=Rye&family=Yellowtail&display=swap';
const MAX_ITEMS = 16;
// Palabras que van en cursiva en medio del titular, como el "with" del modelo.
const ENLACES = new Set(['con', 'y', 'de', 'del', 'en', 'para', 'entre', 'a', 'al', 'sin', 'e']);

/** Titular partido en dos renglones; si en medio hay una palabra corta de enlace, va en cursiva (como "with"). */
export function titularCantina(texto) {
  const ps = String(texto || '').replace(/[.]+$/, '').trim().split(/\s+/).filter(Boolean);
  if (ps.length < 2) return { a: ps.join(' '), cursiva: '', b: '' };
  const mitad = ps.length / 2;
  let k = -1;
  ps.forEach((p, i) => { if (i > 0 && i < ps.length - 1 && ENLACES.has(p.toLowerCase()) && (k < 0 || Math.abs(i - mitad) < Math.abs(k - mitad))) k = i; });
  if (k > 0) return { a: ps.slice(0, k).join(' '), cursiva: ps[k], b: ps.slice(k + 1).join(' ') };
  const c = Math.ceil(mitad);
  return { a: ps.slice(0, c).join(' '), cursiva: '', b: ps.slice(c).join(' ') };
}

/** Año de apertura en la historia ("desde 2019", "en 1998 abrimos"), para la raya de la portada. */
export function anioDesde(texto) {
  const m = String(texto || '').match(/\b(19[5-9]\d|20[0-2]\d)\b/);
  return m ? m[1] : '';
}

/** Datos parejos venga de restaurantes (d.menu, d.fotosSl) o de la plantilla general (brief). */
export function datosCantina(d) {
  const brief = d.brief || {}, mat = d.mat || {}, c = brief.contacto || {};
  const t = d.t || d.textos || {};
  let grupos = (d.menu?.categorias || []).map((g) => ({ nombre: g.nombre, items: (g.items || []).slice(0, MAX_ITEMS) })).filter((g) => g.items.length);
  if (!grupos.length) {
    const m = new Map();
    for (const it of brief.oferta?.items || []) {
      const x = typeof it === 'string' ? { nombre: it } : it;
      if (!x?.nombre) continue;
      const g = String(x.grupo || '').trim() || 'Lo que ofrecemos';
      if (!m.has(g)) m.set(g, { nombre: g, items: [] });
      m.get(g).items.push({ nombre: x.nombre, precio: brief.oferta?.mostrar_precios === false ? '' : (x.precio_o_rango || x.precio || ''), descripcion: x.descripcion_corta || x.descripcion || '' });
    }
    grupos = [...m.values()];
  }
  const prods = (d.menu?.productos || []).filter((x) => x.img);
  if (!grupos.length && prods.length) grupos = [{ nombre: 'Lo más pedido', items: prods.slice(0, MAX_ITEMS).map((p) => ({ nombre: p.nombre, precio: p.precio, descripcion: p.descripcion })) }];
  const reales = sinPlatillos(d, d.fotosSl?.length ? d.fotosSl : [mat.hero, ...(mat.local || []), ...(mat.trabajos || []), ...(mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto')].filter(Boolean))
    .filter((x, i, a) => x?.url && a.findIndex((y) => y?.url === x.url) === i);
  const productosF = (prods.length || d.menu?.administrado ? prods.map((p) => (p.recortado && p.url && p.url !== p.img ? { url: p.url, alt: p.nombre, nombre: p.nombre } : { url: p.img, alt: p.nombre, nombre: p.nombre, recortado: !!p.recortado, recorte: p.recorte }))
    : (mat.fotos || []).filter((x) => x.tipo === 'foto_producto').map((x) => ({ url: x.url, alt: x.nombre || x.alt, nombre: x.nombre, recorte: x.recorte })))
    .filter((x, i, a) => x.url && a.findIndex((y) => y.url === x.url) === i && !reales.some((r) => r.url === x.url));
  const dir = d.direccion || [c.direccion?.calle || (typeof c.direccion === 'string' ? c.direccion : ''), c.direccion?.colonia, c.direccion?.ciudad].filter(Boolean).join(', ');
  const historia = String(t.sobre || brief.confianza?.historia_corta || '').trim();
  return {
    letra: d.letra, nombre: d.nombre || brief.negocio?.nombre || '', logo: d.logoOscuro || d.logoBarra || '', // Cantina es de fondo negro: siempre la versión del logo para fondo oscuro.
    titular: t.titular || '', subtitulo: t.subtitulo || '', cta: t.cta || 'Pide por WhatsApp', visita: t.visita || 'Visítanos',
    destacados: t.destacados || 'Para compartir', historia, desde: anioDesde(historia), promo: d.promo || brief.oferta?.promocion_actual || '',
    grupos, productosF, reales, acomodo: !!d.acomodo, portada: d.acomodo ? d.portada || null : null, faq: (brief.faq || []).filter((x) => x?.pregunta && x?.respuesta).slice(0, 8),
    docs: [...(d.menuDocs || d.menu?.docs || []), ...(d.menus || [])], testimonios: d.testimonios || [],
    horario: d.horarios || (typeof c.horarios === 'string' ? c.horarios : ''), direccion: dir, ciudad: c.direccion?.ciudad || brief.negocio?.ciudad || '',
    tel: d.tel || '', email: d.email || c.email || '', redes: d.redes || [],
  };
}

const img = (x, { cls = '', eager = false } = {}) => x ? `<img${cls || x.recortado ? ` class="${[cls, x.recortado ? 'ca-rec' : ''].filter(Boolean).join(' ')}"` : ''} src="${esc(x.url)}" alt="${esc(x.alt || x.nombre || '')}" loading="${eager ? 'eager' : 'lazy'}"${x.ancho ? ` width="${x.ancho}" height="${x.alto}"` : ''}>` : '';
const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 7.1 7.6.6-5.8 5 1.8 7.5L12 18l-6.6 4 1.8-7.5-5.8-5 7.6-.6z" fill="currentColor"/></svg>';
const I_PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-6.1-6-11a6 6 0 1 1 12 0c0 4.9-6 11-6 11z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const I_RELOJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const I_TEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5l2.6 3.4-1.6 2.2a11 11 0 0 0 7.3 7.3l2.2-1.6 3.4 2.6-1.2 2.9c-8.5.2-15.9-7.2-15.7-15.7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const I_MSJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';

/** Placa del nombre (cuando no hay logo): marco redondeado dorado con estrella y letra de cartel. */
// 14-dic-2026 (AJ de Café Montejo): Google da "lunes: 8:00–23:30" por día; antes salía "LUNES::" y siete renglones.
import { horasAgrupadas } from '../../kit/horas.js';
export { horasAgrupadas };

function placa(nombre, ciudad, cls = '') {
  return `<span class="ca-placa ${cls}" aria-hidden="true"><i>${ESTRELLA}</i><b>${esc(nombre)}</b>${ciudad ? `<small>${esc(ciudad)}</small>` : ''}</span>`;
}

/** Fotos del mosaico "Recién salido de la cocina": sin recortes, en un número que llena todas las filas. */
export const fotosMosaico = (fotos) => fotosParejas(fotos);
export const columnasMosaico = columnasParejas;

/** Frase de la carta: los nombres de sus categorías o, si la única es genérica, sus platillos (22-dic-2026, Cafetería
 * Impala: decía "En la carta hay lo que ofrecemos"). */
export function fraseCarta(grupos) {
  const generica = grupos.length === 1 && /^(lo que ofrecemos|lo m[aá]s pedido|men[uú]|carta|general|platillos)$/i.test(String(grupos[0].nombre || '').trim());
  const todos = (generica ? grupos[0].items : grupos).map((x) => String(x.nombre || '').trim()).filter(Boolean);
  const v = todos.slice(0, 4).map((x) => x.charAt(0).toLowerCase() + x.slice(1));
  if (!v.length) return '';
  const mas = todos.length > v.length;
  const y = (x) => (/^h?i(?!e)/i.test(x) ? 'e' : 'y');
  // "sopas y sándwiches y pan dulce y bebidas" no se entiende: si un nombre ya trae "y", el último entra con "además de".
  const conY = v.length > 1 && v.some((x) => / [ye] /i.test(x));
  const lista = !mas && conY ? `${v.slice(0, -1).map((x) => `<b>${esc(x)}</b>`).join(', ')}, además de <b>${esc(v.at(-1))}</b>` : mas || v.length === 1 ? v.map((x) => `<b>${esc(x)}</b>`).join(', ') : `${v.slice(0, -1).map((x) => `<b>${esc(x)}</b>`).join(', ')} ${y(v.at(-1))} <b>${esc(v.at(-1))}</b>`;
  return `En la carta hay ${lista}${mas ? ' y más' : ''}: para compartir en la mesa o pedir para llevar.`;
}

/** Página completa. */
export function paginaCantina(d) {
  const D = datosCantina(d);
  const p = d.pal || {};
  const wa = d.wa ? ` href="${esc(d.wa)}" target="_blank" rel="noopener"` : ' href="#contacto"';
  // Reparto de fotos: cada foto sale una sola vez. Primero las del local y luego las de producto, alternadas.
  const cola = [];
  for (let k = 0; k < Math.max(D.reales.length, D.productosF.length); k++) { if (D.reales[k]) cola.push(D.reales[k]); if (D.productosF[k]) cola.push(D.productosF[k]); }
  const toma = (n) => cola.splice(0, n);
  let heroA, heroB, pinta, somos, cierre, menuR = null;
  if (D.acomodo) {
    // Cada lugar pide lo suyo: "Lo más pedido", el menú y "Recién salido de la cocina", comida; "Quiénes somos" y
    // "Visítanos", el lugar o su gente. Lo del lugar que sobra va a "Más de nosotros".
    const R = repartidor({ reales: D.reales, platillos: D.productosF.filter((x) => !noEsPlatillo(x)), portada: D.portada });
    const conHistoria = !!D.historia.trim();
    cierre = R.hayLocal() + R.hayComida() >= 8 || R.hayLocal() >= 3 ? [R.local()] : [];
    somos = conHistoria ? [R.local()].filter(Boolean) : [];
    heroA = D.portada || R.local(); pinta = [R.comida(), R.comida()].filter(Boolean);
    if (cierre.length) cierre.push(R.local());
    if (conHistoria && R.hayLocal()) somos.push(R.local());
    heroB = R.comida() || R.local();
    if (D.grupos.length && R.hayComida() >= 3) menuR = R.comida();
    cola.length = 0;
    for (let f = R.comida(); f; f = R.comida()) cola.push(f);
  } else {
    [heroA, heroB] = toma(2);
    pinta = toma(2);
    somos = toma(2);
    cierre = cola.length >= 3 ? [cola.shift(), cola.pop()] : [];
  }
  // 16-dic-2026 (AJ de Santa Albahaca): el mosaico en columnas dejaba la última fila con una sola foto y dos huecos, y
  // los recortes sin fondo de los productos se veían mal cortados. Ahora va en cuadrícula pareja, solo con fotos
  // completas y en un número que llena todas las filas en computadora (4, 3 o 2 columnas) y en celular (2).
  // 16-dic-2026 (AJ de Mare Que Burger): las bolsas de entrega salían en "Recién salido de la cocina". Una foto de
  // producto que no es platillo (bolsas, empaques, logos…) no va en "Lo más pedido" ni en el mosaico de cocina: se
  // cambia por un platillo de "Quiénes somos". Las fotos del local no se tocan.
  const empaques = new Set(D.productosF.filter(noEsPlatillo).map((x) => x.url));
  for (const g of [pinta, cola]) {
    for (let k = 0; k < g.length; k++) {
      if (!empaques.has(g[k]?.url)) continue;
      const j = somos.findIndex((x) => x && !empaques.has(x.url) && !noEsPlatillo(x));
      if (j < 0) break;
      [somos[j], g[k]] = [g[k], somos[j]];
    }
  }
  // 22-dic-2026 (Cafetería Impala): junto a un menú corto quedaba media pantalla vacía; ahí va una foto, si alcanzan.
  const j = !D.acomodo && D.grupos.length && cola.length >= 5 ? cola.findIndex((x) => !x.recortado && !x.recorte && !empaques.has(x.url)) : -1;
  const fotoMenu = j >= 0 ? cola.splice(j, 1)[0] : menuR;
  const mosaico = fotosMosaico(cola);
  const T = titularCantina(D.titular);
  const parrafos = D.historia.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
  const horas = D.horario ? D.horario.split(/;|\n/).map((x) => x.trim()).filter(Boolean) : [];
  const horaHTML = horasAgrupadas(horas).map(([dia, hora]) => (dia ? `<span><b>${esc(dia)}:</b> ${esc(hora)}</span>` : `<span>${esc(hora)}</span>`)).join('');
  const mapaUrl = D.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${D.nombre} ${D.direccion}`)}` : '';
  const marca = D.logo ? `<span class="ca-logo">${D.logo}</span>` : placa(D.nombre, D.ciudad);
  const navs = [D.grupos.length && ['#menu', 'Menú'], parrafos.length && ['#nosotros', 'Nosotros'], ['#preguntas', 'Preguntas'], ['#contacto', 'Contacto']].filter(Boolean);
  const telBtn = D.tel ? `<a class="ca-tel"${wa}>${esc(D.tel)}</a>` : `<a class="ca-tel"${wa}>${esc(D.cta)}</a>`;
  const barra = `<header class="ca-barra"><a class="ca-marca" href="#inicio" aria-label="${esc(D.nombre)}">${marca}<span class="ca-mini">${ESTRELLA}</span></a><nav class="ca-nav" aria-label="Secciones">${navs.map(([h, x]) => `<a href="${h}">${esc(x)}</a>`).join('')}</nav><div class="ca-der">${D.redes.length ? `<span class="ca-rs">${enlacesRedes(D.redes)}</span>` : ''}${telBtn}</div></header>`;

  const info = `<div class="ca-info">${D.direccion ? `<p class="ca-dato">${I_PIN}<span>${esc(D.direccion)}${D.tel ? `<a${wa}>${esc(D.tel)}</a>` : ''}</span></p>` : ''}${horas.length ? `<p class="ca-dato ca-horas">${I_RELOJ}<span>${horaHTML}</span></p>` : ''}</div>`;
  const desde = D.desde ? `Sirviendo en ${D.ciudad || 'la ciudad'} desde ${D.desde}` : (D.promo || D.visita);
  const portada = `<section class="ca-portada${heroA ? '' : ' sin-foto'}" id="inicio">${heroA ? `<figure class="ca-pa">${img(heroA, { eager: true })}</figure>` : ''}<div class="ca-tit"><h1><span class="ca-l1"><i class="ca-est">${ESTRELLA}</i>${esc(T.a)}${T.cursiva ? ` <em>${esc(T.cursiva)}</em>` : ''}</span>${T.b ? `<span class="ca-l2">${esc(T.b)}</span>` : ''}</h1>${D.subtitulo ? `<p class="ca-sub">${esc(D.subtitulo)}</p>` : ''}${info}<p class="ca-acc"><a class="ca-btn"${wa}>${esc(D.cta)}</a>${D.grupos.length ? '<a class="ca-btn ca-btn-o" href="#menu">Ver el menú</a>' : ''}</p></div>${heroB ? `<figure class="ca-pb">${img(heroB)}</figure>` : ''}<p class="ca-desde"><span>${esc(desde)}</span></p></section>`;

  const collage = (fs, cls) => fs.length ? `<div class="ca-col ${cls} n${fs.length}"><span class="ca-bloque" aria-hidden="true"></span>${fs.map((x, k) => `<figure class="ca-cf${k}">${img(x)}</figure>`).join('')}</div>` : '';
  const textoPinta = D.promo ? [D.promo] : [];
  const pintaSec = `<section class="ca-sec ca-pinta${pinta.length ? '' : ' sin-foto'}">${collage(pinta, 'ca-col-a')}<div class="ca-txt"><h2 class="ca-h2">${esc(D.destacados)}</h2>${D.grupos.length ? `<p>${fraseCarta(D.grupos)}</p>` : ''}${textoPinta.map((x) => `<p>${esc(x)}</p>`).join('')}<p class="ca-acc"><a class="ca-btn ca-btn-o"${wa}>${esc(D.cta)}</a></p></div></section>`;

  const menu = D.grupos.length ? `<section class="ca-sec ca-menu${fotoMenu ? ' con-foto' : ''}" id="menu"><h2 class="ca-tmenu">Menú</h2><div class="ca-cats" role="tablist" aria-label="Categorías del menú">${D.grupos.map((g, k) => `<button type="button" role="tab" id="ca-t${k}" aria-controls="ca-g${k}" aria-selected="${k === 0}">${esc(g.nombre)}</button>`).join('')}</div><div class="ca-platos">${D.grupos.map((g, k) => `<div class="ca-grupo" role="tabpanel" id="ca-g${k}" aria-labelledby="ca-t${k}"${k ? ' hidden' : ''}><h3 class="ca-gn">${esc(g.nombre)}</h3><ul>${g.items.map((it) => liMenu(it, `<p class="ca-pn"><b>${esc(it.nombre)}</b>${it.precio ? `<em>${esc(it.precio)}</em>` : ''}</p>${it.descripcion ? `<p class="ca-pd">${esc(it.descripcion)}</p>` : ''}`, { bloque: true })).join('')}</ul></div>`).join('')}${D.docs.length ? `<p class="ca-docs">${D.docs.map((u, k) => `<a class="ca-btn ca-btn-o" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `Menú ${k + 1}` : 'Ver el menú completo'}</a>`).join('')}</p>` : ''}</div>${fotoMenu ? `<figure class="ca-mf">${img(fotoMenu)}</figure>` : ''}</section>` : '';

  const nosotros = parrafos.length ? `<section class="ca-sec ca-somos${somos.length ? '' : ' sin-foto'}" id="nosotros">${somos.length ? `<div class="ca-col ca-col-b n${somos.length}"><span class="ca-bloque" aria-hidden="true"></span>${somos.map((x, k) => `<figure class="ca-cf${k}">${img(x)}</figure>`).join('')}<span class="ca-sello">${D.logo ? `<span class="ca-logo">${D.logo}</span>` : placa(D.nombre, D.ciudad, 'clara')}</span></div>` : ''}<div class="ca-txt"><h2 class="ca-h2">Quiénes somos</h2>${parrafos.slice(0, 5).map((x) => `<p>${esc(x)}</p>`).join('')}</div></section>` : '';

  const resenas = D.testimonios.length ? `<section class="ca-sec ca-resenas" aria-label="Lo que dicen"><div class="ca-estrellas" aria-hidden="true">${ESTRELLA}${ESTRELLA}${ESTRELLA}</div>${D.testimonios.slice(0, 3).map((x) => `<blockquote><p>“${esc(x.texto)}”</p>${x.nombre ? `<cite>${esc(x.nombre)}</cite>` : ''}</blockquote>`).join('')}</section>` : '';

  const cocina = mosaico.length ? `<section class="ca-sec ca-cocina"><div class="ca-cab"><h2 class="ca-h2">Recién salido de la cocina</h2>${D.redes.length ? `<a class="ca-btn ca-btn-o" href="${esc(D.redes[0][1])}" target="_blank" rel="noopener">Síguenos</a>` : ''}</div><div class="ca-mos n${columnasMosaico(mosaico.length)}">${mosaico.map((x, k) => `<figure class="ca-m${k % 6}">${img(x)}</figure>`).join('')}</div></section>` : '';

  // "Bueno saber": las preguntas del cliente; si no hay, las respuestas que sí da su información (horario, dónde, pedidos).
  const preguntas = D.faq.length ? D.faq : [
    horas.length && { pregunta: '¿Cuál es su horario?', respuesta: horas.join('. ') },
    D.direccion && { pregunta: '¿Dónde están?', respuesta: D.direccion },
    d.wa && { pregunta: '¿Cómo hago un pedido?', respuesta: `Escríbenos por WhatsApp${D.tel ? ` al ${D.tel}` : ''} y te confirmamos tu pedido.` },
    D.promo && { pregunta: '¿Tienen alguna promoción?', respuesta: D.promo },
    D.docs.length && { pregunta: '¿Puedo ver el menú completo?', respuesta: 'Sí, está en la sección de menú de esta página.' },
  ].filter(Boolean);
  const faq = preguntas.length ? `<section class="ca-sec ca-faq" id="preguntas"><h2 class="ca-h2">Bueno saber</h2><div class="ca-acord">${preguntas.map((x) => `<details><summary><span>${esc(x.pregunta)}</span><i aria-hidden="true"></i></summary><p>${esc(x.respuesta)}</p></details>`).join('')}</div></section>` : '';

  const contacto = `<section class="ca-sec ca-contacto" id="contacto"><div class="ca-tarjeta"><h2 class="ca-h2">Contacto</h2>${D.direccion ? `<p class="ca-dato">${I_PIN}<span><b>Dónde</b>${esc(D.direccion)}</span></p>` : ''}${horas.length ? `<p class="ca-dato">${I_RELOJ}<span><b>Horario</b>${horaHTML}</span></p>` : ''}${D.tel ? `<p class="ca-dato">${I_TEL}<span><b>Teléfono</b><a${wa}>${esc(D.tel)}</a></span></p>` : ''}${D.email ? `<p class="ca-dato">${I_MSJ}<span><b>Escríbenos</b><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></span></p>` : ''}<p class="ca-acc"><a class="ca-btn"${wa}>${esc(D.cta)}</a>${mapaUrl ? `<a class="como-llegar" href="${esc(mapaUrl)}" target="_blank" rel="noopener">Cómo llegar</a>` : ''}</p></div>${D.direccion ? `<div class="ca-mapa"><div class="mapa"><iframe title="Mapa: cómo llegar a ${esc(D.nombre)}" src="https://www.google.com/maps?q=${encodeURIComponent(`${D.nombre}, ${D.direccion}`)}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></div>` : ''}</section>`;

  const invitacion = `<section class="ca-sec ca-inv${cierre.length ? '' : ' sin-foto'}">${cierre[0] ? `<figure class="ca-i0">${img(cierre[0])}</figure>` : ''}<div class="ca-itar"><div class="ca-estrellas" aria-hidden="true">${ESTRELLA}${ESTRELLA}${ESTRELLA}</div><h2 class="ca-h2">${esc(D.visita)}</h2><p>${esc(D.promo || `Te esperamos en ${D.nombre}${D.ciudad ? `, ${D.ciudad}` : ''}.`)}</p><a class="ca-btn"${wa}>${esc(D.cta)}</a></div>${cierre[1] ? `<figure class="ca-i1">${img(cierre[1])}</figure>` : ''}</section>`;

  const pie = `<footer class="ca-pie"><span class="ca-pie-marca">${D.logo ? `<span class="ca-logo">${D.logo}</span>` : placa(D.nombre, D.ciudad, 'grande')}</span>${D.redes.length ? `<p class="ca-rs">${enlacesRedes(D.redes)}</p>` : ''}<p>© ${new Date().getFullYear()} ${esc(D.nombre)}. Todos los derechos reservados.</p><p>Propuesta ${esc(D.letra)}: Cantina</p></footer>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_AJ}" rel="stylesheet">
<style>
:root{--negro:${p.bg || '#0B0A09'};--texto:${p.fg || '#CFCAC2'};--oro:${p.primary || '#B39C6E'};--on-oro:${p.onPrimary || '#0B0A09'};--gris:${p.muted || '#211F1C'};--banda:${p.banda || p.primary || '#856B39'}}
${CSS_CANTINA}
</style></head>
<body class="l-cantina">
${barra}
<main>${portada}${pintaSec}${menu}${nosotros}${resenas}${cocina}${faq}${contacto}${invitacion}</main>
${pie}
<span class="etq">Propuesta ${esc(D.letra)}</span>
${JS_CANTINA}
</body></html>`;
}

export const JS_CANTINA = `<script>(()=>{const b=document.querySelector('.ca-barra');const f=()=>b&&b.classList.toggle('fija',scrollY>40);f();addEventListener('scroll',f,{passive:true});
const ts=[...document.querySelectorAll('.ca-cats [role=tab]')];ts.forEach((t,k)=>{t.addEventListener('click',()=>{ts.forEach((x,j)=>{x.setAttribute('aria-selected',j===k);const g=document.getElementById('ca-g'+j);if(g)g.hidden=j!==k;});t.scrollIntoView({block:'nearest',inline:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});t.addEventListener('keydown',(e)=>{const n=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;if(!n)return;e.preventDefault();const x=ts[(k+n+ts.length)%ts.length];x.focus();x.click();});});})();</script>`;

export const CSS_CANTINA = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--negro)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-cantina{background:var(--negro);color:var(--texto);font-family:'Montserrat',sans-serif;font-size:14.5px;line-height:1.75;-webkit-font-smoothing:antialiased;overflow-x:hidden;position:relative}
body.l-cantina::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(circle at 3% 22%,rgba(170,28,22,.38) 0 6px,transparent 26px),radial-gradient(circle at 97% 64%,rgba(170,28,22,.34) 0 8px,transparent 30px),radial-gradient(circle at 47% 94%,rgba(170,28,22,.26) 0 5px,transparent 22px),radial-gradient(circle at 62% 12%,rgba(170,28,22,.2) 0 4px,transparent 18px),var(--negro);filter:blur(3px)}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--oro);outline-offset:3px}
.ca-h2,.ca-tmenu,.ca-tit h1,.ca-nav,.ca-tel,.ca-btn,.ca-pn,.ca-cats button,.ca-acord summary,.ca-desde,.ca-dato b,.ca-info{font-family:'Big Shoulders Display',sans-serif}
/* barra */
.ca-barra{position:fixed;top:0;left:0;right:0;z-index:40;display:flex;align-items:center;gap:32px;padding:18px clamp(16px,2.5vw,36px);transition:background .3s,padding .3s}
.ca-barra.fija{background:var(--negro,#0e0c0a);padding-top:10px;padding-bottom:10px;box-shadow:0 1px 0 rgba(255,255,255,.06)}
.ca-marca{display:flex;align-items:center;text-decoration:none;flex:0 0 auto}
.ca-marca .ca-placa{font:400 14px/1 'Montserrat',sans-serif}
.ca-mini{display:none;width:30px;height:30px;color:var(--oro)}.ca-mini svg{width:100%;height:100%}
.ca-barra.fija .ca-marca .ca-placa,.ca-barra.fija .ca-marca .ca-logo{display:none}.ca-barra.fija .ca-mini{display:block}
.ca-logo img{max-height:110px;width:auto;max-width:180px}
.ca-nav{display:flex;gap:clamp(18px,2.6vw,42px);flex:1;font-weight:800;font-size:15px;letter-spacing:.06em;text-transform:uppercase}
.ca-nav a{text-decoration:none;color:#FFFFFF;position:relative}
.ca-nav a:hover{color:var(--oro)}
.ca-der{display:flex;align-items:center;gap:22px;margin-left:auto}
.ca-rs{display:flex;gap:14px;align-items:center}.ca-barra .ca-rs .red-pend{display:none}.ca-rs a{display:inline-grid;place-items:center;width:22px;height:22px;color:#FFFFFF}.ca-rs svg{width:17px;height:17px;fill:currentColor}
.ca-tel{display:inline-flex;align-items:center;min-height:46px;padding:0 26px;border:1.5px solid var(--oro);color:var(--oro);font-weight:700;font-size:19px;letter-spacing:.06em;text-decoration:none;white-space:nowrap}
/* Sobre la foto de portada el botón del teléfono quedaba sin contraste (paredes claras); lleva fondo oscuro mientras la barra no está fija (14-dic-2026). */
.ca-barra:not(.fija) .ca-tel{background:rgba(11,10,9,.62)}
.ca-tel:hover{background:var(--oro);color:var(--on-oro)}
/* placa del nombre */
.ca-placa{display:inline-grid;justify-items:center;gap:2px;max-width:13em;padding:.75em 1.3em .7em;border-radius:46% / 32%;border:.22em double var(--negro);background:var(--oro);color:var(--negro);box-shadow:0 0 0 .18em var(--oro);text-align:center}
.ca-placa i{width:.9em;height:.9em;display:block}.ca-placa i svg{width:100%;height:100%}
.ca-placa b{font:400 1.25em/1 'Rye',serif;text-transform:uppercase;letter-spacing:.01em;overflow-wrap:anywhere}
.ca-placa small{font:400 1.05em/1 'Yellowtail',cursive}
.ca-placa.clara{background:#F4EFE6;box-shadow:0 0 0 .18em #F4EFE6;border-color:var(--negro)}
.ca-placa.grande{font:400 clamp(20px,2.4vw,30px)/1 'Montserrat',sans-serif}
/* botones */
.ca-acc{display:flex;flex-wrap:wrap;gap:14px;margin-top:26px}
.ca-btn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 26px;background:var(--oro);color:var(--on-oro);border:1.5px solid var(--oro);font-weight:800;font-size:17px;letter-spacing:.08em;text-transform:uppercase;text-decoration:none}
.ca-btn-o,.ca-acc .como-llegar{background:transparent;color:var(--oro)}
.ca-acc .como-llegar{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 26px;border:1.5px solid var(--oro);font:800 17px/1 'Big Shoulders Display',sans-serif;letter-spacing:.08em;text-transform:uppercase;text-decoration:none}
.ca-btn:hover{filter:brightness(1.12)}
/* titulares con raya */
.ca-h2{position:relative;color:var(--oro);font-weight:800;font-size:clamp(30px,2.8vw,40px);line-height:.95;letter-spacing:.03em;text-transform:uppercase;margin-bottom:24px}
.ca-txt .ca-h2::before,.ca-faq .ca-h2::before,.ca-cab .ca-h2::before{content:"";position:absolute;right:calc(100% + 18px);top:.42em;width:clamp(30px,4.5vw,64px);height:3px;background:var(--oro)}
/* portada */
.ca-portada{position:relative;display:grid;grid-template-columns:15vw 33vw 4vw 1fr 8vw;grid-template-rows:minmax(min(84svh,800px),auto) auto;padding-bottom:40px}
.ca-pa{grid-column:2/4;grid-row:1;margin:0;overflow:hidden;position:relative}
.ca-pa::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.25),rgba(0,0,0,.55))}
.ca-pa img{width:100%;height:100%;object-fit:cover}
.ca-tit{grid-column:3/6;grid-row:1;align-self:center;position:relative;z-index:2;padding:120px 0 70px;margin-left:-6vw}
.ca-tit h1{color:var(--oro);font-weight:800;font-size:clamp(50px,7vw,112px);line-height:.88;letter-spacing:.01em;text-transform:uppercase;text-shadow:0 2px 18px rgba(0,0,0,.45)}
.ca-tit h1 span{display:block}
.ca-l1{position:relative}
.ca-est{position:absolute;right:calc(100% + .12em);top:.12em;width:.62em;height:.62em;color:var(--oro)}.ca-est svg{width:100%;height:100%}
.ca-tit h1 em{display:inline-block;font:400 .5em/1 'Yellowtail',cursive;text-transform:none;letter-spacing:0;vertical-align:.5em;margin-left:.15em;padding-bottom:.08em;border-bottom:2px solid var(--oro);transform:rotate(-8deg)}
.ca-sub{max-width:46ch;margin:22px 0 0 calc(clamp(50px,7vw,112px) * .62);color:#E9E4DC;font-size:15px}
.ca-info{margin:26px 0 0 calc(clamp(50px,7vw,112px) * .62);display:grid;gap:16px;font-weight:700;font-size:20px;line-height:1.2;text-transform:uppercase;color:#FFFFFF;letter-spacing:.02em}
.ca-dato{display:flex;gap:14px;align-items:flex-start}
.ca-dato svg{flex:0 0 20px;width:20px;height:20px;color:var(--oro);margin-top:1px}
.ca-dato span{display:grid}.ca-dato a{color:var(--oro);text-decoration:none}
.ca-horas b{color:var(--oro);font-weight:700}
.ca-tit .ca-acc{margin-left:calc(clamp(50px,7vw,112px) * .62)}
.ca-pb{grid-column:3/5;grid-row:2;margin:-45px 0 0;position:relative;z-index:1;align-self:start}
.ca-pb img{width:100%;aspect-ratio:16/10;object-fit:cover}
.ca-desde{grid-column:1/3;grid-row:2;align-self:end;justify-self:center;margin:40px 0 0 10vw;text-align:center;color:var(--oro);font-weight:800;font-size:clamp(20px,1.8vw,26px);line-height:1.05;letter-spacing:.05em;text-transform:uppercase;max-width:14em}
.ca-desde span{display:block;padding-top:18px;border-top:5px solid var(--oro)}
.ca-portada.sin-foto{grid-template-columns:12vw 1fr 8vw;min-height:80svh}
.ca-portada.sin-foto .ca-tit{grid-column:2;margin:0;padding-top:22svh}
.ca-portada.sin-foto .ca-pb{grid-column:2/4}
.ca-portada.sin-foto .ca-desde{grid-column:2;justify-self:start;margin-left:0}
/* secciones */
.ca-sec{position:relative;padding:clamp(70px,9vw,130px) clamp(16px,11vw,160px)}
.ca-txt{max-width:500px}
.ca-txt p{margin-bottom:16px}.ca-txt b{color:var(--oro);font-style:italic}
.ca-pinta,.ca-somos{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:clamp(36px,5vw,80px);align-items:center}
.ca-pinta.sin-foto,.ca-somos.sin-foto{grid-template-columns:1fr;padding-left:clamp(60px,20vw,300px)}
/* collages con bloque detrás */
.ca-col{position:relative;display:grid;grid-template-columns:repeat(12,1fr);grid-template-rows:repeat(12,minmax(0,1fr));aspect-ratio:5/4;min-width:0}
.ca-col figure{margin:0;overflow:hidden;position:relative;z-index:1}.ca-col img{width:100%;height:100%;object-fit:cover}
.ca-bloque{position:absolute;background:var(--banda);z-index:0}
.ca-col-a .ca-bloque{left:12%;top:0;width:34%;height:30%}
.ca-col-a .ca-cf0{grid-column:1/7;grid-row:3/11}
.ca-col-a .ca-cf1{grid-column:5/12;grid-row:2/13;box-shadow:-10px 0 30px rgba(0,0,0,.5)}
.ca-col-a.n1 .ca-cf0{grid-column:2/12;grid-row:2/13}
.ca-col-b .ca-bloque{left:0;bottom:4%;width:42%;height:46%;background:var(--gris)}
.ca-col-b .ca-cf0{grid-column:1/10;grid-row:1/9}
.ca-col-b .ca-cf1{grid-column:3/9;grid-row:6/13;box-shadow:0 0 30px rgba(0,0,0,.55)}
.ca-col-b.n1 .ca-cf0{grid-column:1/11;grid-row:1/12}
.ca-sello{position:absolute;right:-2%;top:6%;z-index:3;font:400 clamp(11px,1.15vw,16px)/1 'Montserrat',sans-serif}
.ca-sello .ca-logo img{max-height:150px;background:#F4EFE6;padding:10px;border-radius:12px}
/* menú */
.ca-menu{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,600px) minmax(0,.55fr);column-gap:clamp(30px,3vw,44px);align-items:start;padding-top:clamp(80px,9vw,120px)}
.ca-tmenu{grid-column:1/-1;color:var(--oro);font-weight:800;font-size:clamp(30px,2.8vw,40px);letter-spacing:.04em;text-transform:uppercase;margin:0 0 40px;padding-left:calc((100% - 600px) * .5)}
.ca-cats{display:flex;flex-direction:column;align-items:flex-end;gap:14px;position:sticky;top:110px}
.ca-cats button{all:unset;font-family:'Big Shoulders Display',sans-serif;cursor:pointer;position:relative;color:#E9E4DC;font-weight:800;font-size:15px;letter-spacing:.06em;text-transform:uppercase;text-align:right;padding:4px 0}
.ca-cats button:hover{color:var(--oro)}
.ca-cats button[aria-selected=true]{color:var(--oro)}
.ca-cats button[aria-selected=true]::before{content:"";position:absolute;right:calc(100% + 14px);top:50%;width:28px;height:2px;background:var(--oro)}
.ca-cats button:focus-visible{outline:2px solid var(--oro);outline-offset:4px}
.ca-platos{max-width:600px}
.ca-mf{margin:0;overflow:hidden}.ca-mf img{display:block;width:100%;height:100%;object-fit:cover}
@media (min-width:861px){.ca-menu.con-foto{grid-template-columns:minmax(0,.7fr) minmax(0,1fr) minmax(0,.9fr)}.ca-menu.con-foto .ca-tmenu{grid-column:2/3;padding-left:0}.ca-menu.con-foto .ca-cats{grid-column:1;grid-row:2}.ca-menu.con-foto .ca-platos{grid-column:2;grid-row:2}.ca-menu.con-foto .ca-mf{grid-column:3;grid-row:1/3;aspect-ratio:4/5;max-height:560px;width:100%}}
.ca-gn{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.ca-nota{font:italic 600 13px/1.5 'Montserrat',sans-serif;color:#9D978E;margin-bottom:24px}
.ca-grupo ul{list-style:none;display:grid;gap:26px}
.ca-pn{display:flex;justify-content:space-between;gap:24px;align-items:baseline}
.ca-pn b{color:var(--oro);font-weight:800;font-size:21px;letter-spacing:.03em;text-transform:uppercase;line-height:1.1}
.ca-pn em{font-style:normal;color:#E9E4DC;font-weight:700;font-size:19px;white-space:nowrap}
.ca-pd{font-size:13.5px;color:#B3ADA4;margin-top:6px;max-width:48ch}
.ca-docs{display:flex;gap:12px;flex-wrap:wrap;margin-top:36px}
/* reseñas */
.ca-resenas{display:flex;flex-wrap:wrap;justify-content:center;gap:22px;padding-top:30px;padding-bottom:30px}
.ca-resenas .ca-estrellas{flex:0 0 100%}
.ca-resenas blockquote{background:var(--gris);padding:30px 28px;flex:1 1 300px;max-width:440px}
.ca-resenas blockquote p{font:600 17px/1.5 'Montserrat',sans-serif;color:#F0EBE3;font-style:italic}
.ca-resenas cite{display:block;margin-top:12px;color:var(--oro);font:800 15px/1 'Big Shoulders Display',sans-serif;letter-spacing:.1em;text-transform:uppercase;font-style:normal}
.ca-estrellas{display:flex;justify-content:center;align-items:flex-end;gap:10px;color:var(--oro)}
.ca-estrellas svg{width:30px;height:30px}.ca-estrellas svg:nth-child(2){width:46px;height:46px}
/* cocina: mosaico */
.ca-cab{display:flex;align-items:center;justify-content:center;gap:30px;flex-wrap:wrap;margin-bottom:50px;padding-left:80px}
.ca-cab .ca-h2{margin:0}
.ca-mos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;max-width:1000px;margin:0 auto;position:relative}
.ca-mos::before{content:"";position:absolute;right:-4%;top:-6%;width:16%;height:46%;background:var(--banda)}
.ca-mos::after{content:"";position:absolute;left:-6%;bottom:12%;width:18%;height:40%;background:var(--gris)}
.ca-mos figure{margin:0;overflow:hidden;position:relative;z-index:1}.ca-mos img{display:block;width:100%;height:100%;aspect-ratio:1/1;object-fit:cover;transition:transform .5s}
.ca-mos figure:hover img{transform:scale(1.05)}
.ca-mos.n1{grid-template-columns:minmax(0,1fr);max-width:640px}.ca-mos.n2{grid-template-columns:repeat(2,minmax(0,1fr));max-width:820px}.ca-mos.n3{grid-template-columns:repeat(3,minmax(0,1fr));max-width:860px}
/* preguntas */
.ca-faq{max-width:none;padding-bottom:40px;padding-left:clamp(16px,27vw,390px);padding-right:clamp(16px,27vw,390px)}
.ca-acord details{border-bottom:1px solid rgba(255,255,255,.14)}
.ca-acord summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px 0;color:var(--oro);font-weight:800;font-size:19px;letter-spacing:.04em;text-transform:uppercase;line-height:1.15}
.ca-acord summary::-webkit-details-marker{display:none}
.ca-acord summary i{position:relative;flex:0 0 14px;height:14px}
.ca-acord summary i::before,.ca-acord summary i::after{content:"";position:absolute;left:0;right:0;top:6px;height:2px;background:var(--oro);transition:transform .25s}
.ca-acord summary i::after{transform:rotate(90deg)}
.ca-acord details[open] summary i::after{transform:rotate(0)}
.ca-acord details p{padding:0 30px 18px 0;color:#C9C3BA}
/* contacto */
.ca-contacto{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);align-items:center;padding-left:clamp(16px,4vw,60px);padding-right:clamp(16px,12vw,180px)}
.ca-tarjeta{background:var(--gris);padding:clamp(30px,4vw,56px) clamp(24px,4vw,56px);position:relative;z-index:2;margin-right:-8%;margin-bottom:-60px}
.ca-tarjeta .ca-h2::before{display:none}
.ca-tarjeta .ca-dato{margin-bottom:18px;font-size:14.5px;line-height:1.55}
.ca-tarjeta .ca-dato b{color:var(--oro);font-weight:800;font-size:17px;letter-spacing:.06em;text-transform:uppercase}
.ca-tarjeta .ca-dato span span{display:block}.ca-tarjeta .ca-dato span span b{font:600 14.5px 'Montserrat',sans-serif;text-transform:none;letter-spacing:0}
.ca-mapa{position:relative;z-index:1;height:clamp(300px,32vw,460px)}.ca-mapa .mapa{height:100%}
.ca-mapa iframe{display:block;width:100%;height:100%;border:0;filter:invert(.92) hue-rotate(180deg) sepia(.35) saturate(.9) brightness(.9)}
/* invitación final */
.ca-inv{display:grid;grid-template-columns:1fr minmax(0,1.3fr) 1fr;align-items:center;padding-top:clamp(110px,12vw,170px)}
.ca-inv figure{margin:0;position:relative;z-index:1}.ca-inv img{width:100%;aspect-ratio:3/4;object-fit:cover}
.ca-i0{margin-right:-8%!important;transform:translateY(30px)}
.ca-i1{margin-left:-8%!important;transform:translateY(-30px)}.ca-i1 img{aspect-ratio:4/3}
.ca-itar{background:var(--gris);padding:clamp(34px,4vw,54px) clamp(24px,3.5vw,50px);text-align:center;position:relative;z-index:2;display:grid;justify-items:center;gap:6px}
.ca-itar .ca-estrellas{margin-bottom:10px}
.ca-itar .ca-h2{margin-bottom:6px}
.ca-itar p{max-width:40ch;margin-bottom:18px}
.ca-inv.sin-foto{grid-template-columns:minmax(0,640px);justify-content:center}
/* Secciones que agrega el generador fuera de la plantilla ("Más de nosotros", "Promociones"): con el mismo margen y
   titular que las demás, nunca pegadas al borde (14-dic-2026, AJ Montejo). */
.l-cantina section.sec{padding:clamp(70px,8vw,130px) clamp(20px,6vw,90px)}
.l-cantina section.sec .wrap{max-width:1180px;margin:0 auto}
.l-cantina section.sec h2{position:relative;font-family:'Big Shoulders Display',sans-serif;color:var(--oro);font-weight:800;font-size:clamp(30px,2.8vw,40px);line-height:.95;letter-spacing:.03em;text-transform:uppercase;margin:0 0 24px}
.l-cantina section.sec img{border-radius:0!important}
/* Platillo recortado de una foto (bordes difuminados o sin fondo): sobre un panel claro y completo, como foto de producto,
   no flotando sobre un cuadro negro (14-dic-2026, AJ Montejo). */
figure:has(> img.ca-rec){background:radial-gradient(circle at 50% 42%,#faf6ef 0,#ebe2d4 100%)}
img.ca-rec{object-fit:contain!important;padding:7%;box-sizing:border-box}
/* "Más de nosotros" en cuadrícula pareja (con columnas de periódico, 3 fotos dejaban un hueco abajo que nadie detectaba;
   en cuadrícula el relleno de tarjetas de ejemplo la completa). */
.l-cantina #mas .wrap>div{columns:auto!important;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.l-cantina #mas figure{margin:0!important}.l-cantina #mas img{aspect-ratio:4/5;object-fit:cover;height:100%!important}
/* pie */
.ca-pie{display:grid;justify-items:center;gap:12px;padding:40px 16px 90px;text-align:center;font-size:12px;color:#8F897F}
.ca-pie-marca{margin-bottom:16px}.ca-pie-marca .ca-logo img{max-height:160px;max-width:260px}
.ca-pie .ca-rs a{color:var(--oro)}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--oro);color:var(--on-oro);font:700 11px/1 'Montserrat',sans-serif;padding:8px 12px;border-radius:999px}
@media (max-width:1100px){.ca-rs{display:none}.ca-nav{gap:20px}}
@media (max-width:860px){
  body.l-cantina{font-size:15px}
  .ca-barra{gap:12px;padding:12px 16px}
  .ca-nav{display:none}
  .ca-marca .ca-placa{font:400 8px/1 'Montserrat',sans-serif}
  .ca-logo img{max-height:60px;max-width:104px}
  .ca-tel{min-height:40px;padding:0 clamp(8px,2.6vw,14px);font-size:clamp(13px,3.8vw,16px);letter-spacing:.02em}
  .ca-der{min-width:0;gap:12px}
  /* 14-dic-2026 (Sebastián, AJ en celular): la foto de portada llena todo el ancho y el titular se monta sobre su parte de abajo;
     antes la foto ocupaba el 68% pegada arriba a la izquierda y dejaba vacío a la derecha y abajo. */
  .ca-portada{display:block;padding:0 0 30px;min-height:0}
  .ca-pa{height:min(64svh,560px);width:100%;margin:0}
  .ca-pa::after{background:linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,.1) 30%,rgba(0,0,0,.55) 65%,var(--negro) 100%)}
  .ca-tit{margin:-170px 0 0;padding:0 18px;text-align:center}
  /* Interlineado y estrella con aire: con .86 la coma bajaba al renglón de abajo y la estrella quedaba detrás de las
     letras (14-dic-2026, AJ Montejo). */
  .ca-tit h1{font-size:clamp(58px,19vw,88px);line-height:.96}
  .ca-tit h1 em{display:block;width:max-content;margin:.06em auto .1em;font-size:.42em;vertical-align:0}
  .ca-est{display:none}
  .ca-sub,.ca-info,.ca-tit .ca-acc{margin-left:0}
  .ca-sub{margin:20px auto 0}
  .ca-info{margin:24px 0 0;text-align:left;font-size:18px}
  .ca-tit .ca-acc{justify-content:center}
  .ca-pb{margin:30px 0 0 22%;width:78%}
  .ca-desde{margin:40px auto 0;max-width:12em}
  .ca-portada.sin-foto .ca-tit{padding-top:120px;margin:0}
  .ca-sec{padding:70px 20px}
  .ca-pinta,.ca-somos,.ca-pinta.sin-foto,.ca-somos.sin-foto{grid-template-columns:1fr;padding-left:20px;gap:36px}
  .ca-txt{max-width:none}
  .ca-txt .ca-h2::before,.ca-faq .ca-h2::before,.ca-cab .ca-h2::before{position:static;display:block;width:44px;margin-bottom:14px}
  .ca-sello{right:2%;top:-8%}
  .ca-menu{display:block}
  .ca-tmenu{margin:0 0 26px}
  .ca-mf{aspect-ratio:4/3;margin-top:30px}
  .ca-cats{position:static;flex-direction:row;align-items:center;gap:22px;overflow-x:auto;scrollbar-width:none;margin:0 -20px 26px;padding:4px 20px 10px;border-bottom:1px solid rgba(255,255,255,.12)}
  .ca-cats::-webkit-scrollbar{display:none}
  .ca-cats button{white-space:nowrap;font-size:16px}
  .ca-cats button[aria-selected=true]::before{right:0;left:0;top:auto;bottom:-6px;width:auto}
  .ca-cab{padding-left:0;justify-content:flex-start}
  .ca-mos,.ca-mos.n2,.ca-mos.n3{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ca-mos.n1{grid-template-columns:minmax(0,1fr)}
  .ca-mos::before{right:-20px;width:24%}.ca-mos::after{left:-20px;width:24%}
  .ca-faq{padding-left:20px;padding-right:20px}
  .ca-contacto{grid-template-columns:minmax(0,1fr);padding:60px 0 0}
  .ca-tarjeta{margin:0 20px -40px;padding:32px 22px}
  .ca-mapa{height:320px}
  /* 14-dic-2026 (AJ Montejo): en celular la tarjeta va a todo el ancho y las dos fotos lado a lado, mismo tamaño y alineadas
     (antes quedaban desfasadas, una encimada sobre la otra y con hueco a la derecha). */
  .ca-inv{grid-template-columns:1fr 1fr;gap:12px;padding:70px 20px 60px}
  .ca-itar{grid-column:1/-1;grid-row:1;margin:0 0 4px}
  .ca-i0,.ca-i1{grid-row:2;margin:0!important;transform:none}.ca-inv .ca-i1 img{aspect-ratio:3/4}
  .ca-info .ca-horas span span,.ca-tarjeta .ca-dato span span{display:block}
  .ca-cab .ca-btn{min-height:46px;padding:0 22px}
  .l-cantina #mas .wrap>div{grid-template-columns:1fr 1fr;gap:10px}
  .ca-inv.sin-foto{grid-template-columns:1fr}
}
`;
