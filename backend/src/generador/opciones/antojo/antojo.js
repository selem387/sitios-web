// Opción AK "Antojo" (8-dic-2026). Única referencia: falafelinc.org (comida rápida con causa, Washington D. C.).
// Para restaurantes, cafeterías y comida rápida: entra por el camino de restaurantes con el menú del cliente; si se pide
// para otro giro, arma la carta con sus productos o servicios.
//
// Estructura de la referencia (medida el 8-dic-2026 a 1440 px y 390 px):
// 1. Portada a pantalla completa con la foto de la comida; al centro el logo redondo, cinco estrellas en cuadros rojos,
//    un marco blanco con el titular en letra condensada enorme ("VOTED #1") y un renglón delgado; botón rojo de píldora,
//    renglón chico de prensa y el icono del ratón. El borde de abajo es una pincelada blanca.
// 2. Menú centrado debajo de la portada que se queda pegado arriba en una barra blanca con el logo y las redes.
// 3. "Fresh ingredients. Authentic food. Real impact.": producto recortado a la izquierda, tres frases en negritas y el
//    texto; detrás, una palabra gigante en gris casi blanco ("FRESH"). Hojas y ajos sueltos de adorno.
// 4. Banda hueso con bordes de pincel para la causa (foto y dos columnas de texto); frase centrada con palabra gigante.
// 5. Platillos estrella: precio enorme en Montserrat negra ("$4+"), nombre en mayúsculas delgadas, descripción y la foto
//    dentro de un círculo punteado; un platillo solo con contorno punteado irregular.
// 6. Carta en bloques (nombre en negritas, precio a la orilla y la lista en dos columnas) junto a una foto punteada;
//    botón de píldora punteada para el PDF. Salsas en tarjetas grises redondeadas con la foto en círculo punteado.
// 7. Reseñas en banda hueso: comillas gigantes, estrellas rojas, raya roja y nombre; a la derecha, la comida en fila.
// 8. Catering: foto, "Bring some" + palabra enorme + renglón; lista de precios y botón punteado. Pie carbón con el
//    nombre gigante en cursiva de marca de agua, enlaces en mayúsculas espaciadas, logo y redes.
// Color: blanco, hueso (#F6F6F0), negro y rojo (#D71920 en el modelo; aquí el de la marca si es vivo).
// Letra: Oswald (titular de la portada), Montserrat (todo lo demás) y Kaushan Script (marca de agua y sello del nombre).
// Los tamaños de letra pasan por el piso de 20 px (conPisoTexto); el sello del nombre usa "font:" porque es un logo.
//
// Técnica: CSS nativo (position: sticky, bordes de pincel en SVG, contornos punteados con border dashed). Un script
// corto cambia las reseñas; con "reducir movimiento" no cambian solas.
import { portadaSinLetrero, sinPlatillos, repartidor } from '../../kit/acomodo_fotos.js';
import { esc } from '../../kit/utiles.js';
import { lineasHorario } from '../../kit/horas.js';
import { enlacesRedes } from '../../iconos_redes.js';
import { li as liMenu } from '../../kit/menu_foto.js';
import { fotosParejas, columnasParejas } from '../../kit/filas_parejas.js';

export const PAR_AK = { titulos: 'Montserrat', cuerpo: 'Montserrat', ui: 'Montserrat', estilo: 'moderno' };
export const URL_FUENTES_AK = 'https://fonts.googleapis.com/css2?family=Oswald:wght@300;600;700&family=Montserrat:ital,wght@0,300;0,400;0,600;0,700;0,800;0,900;1,400&family=Kaushan+Script&display=swap';
const MAX_ITEMS = 14;

/** Precio grande: "$95", "$25 a $40" → { n: '25', mas: true }. Sin número, null. */
export function precioGrande(precio) {
  const t = String(precio || '');
  const ns = [...t.matchAll(/(\d+(?:[.,]\d{1,2})?)/g)].map((m) => m[1]);
  if (!ns.length) return null;
  const vals = ns.map((x) => Number(x.replace(',', '.')));
  const k = vals.indexOf(Math.min(...vals));
  return { n: ns[k], mas: ns.length > 1 || /desde|\+|más/i.test(t) };
}

/** Titular de la portada: las primeras palabras en grande (hasta 14 letras) y el resto en el renglón delgado. */
export function titularAntojo(texto) {
  const ps = String(texto || '').replace(/[.]+$/, '').trim().split(/\s+/).filter(Boolean);
  let a = [];
  for (const p of ps) { if (a.length && (a.join(' ').length + p.length + 1 > 14 || a.length >= 3)) break; a.push(p); }
  if (ps.length > 1 && a.length === ps.length) a = ps.slice(0, Math.ceil(ps.length / 2));
  return { grande: a.join(' '), delgado: ps.slice(a.length).join(' ') };
}

/** Datos parejos venga de restaurantes (d.menu, d.fotosSl) o de la plantilla general (brief). */
export function datosAntojo(d) {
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
  const k0 = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  let productosF = (prods.length || d.menu?.administrado ? prods.map((p) => ({ url: p.img, alt: p.nombre, nombre: p.nombre, recortado: p.recortado, recorte: p.recorte, precio: p.precio, descripcion: p.descripcion }))
    : (mat.fotos || []).filter((x) => x.tipo === 'foto_producto').map((x) => ({ url: x.url, alt: x.nombre || x.alt, nombre: x.nombre, recortado: x.sin_fondo, recorte: x.recorte })))
    .filter((x, i, a) => x.url && a.findIndex((y) => y.url === x.url) === i && !reales.some((r) => r.url === x.url))
    // Un platillo con el mismo nombre sale una sola vez (16-dic-2026: Santa Albahaca mostraba dos tarjetas iguales).
    .filter((x, i, a) => !k0(x.nombre) || a.findIndex((y) => k0(y.nombre) === k0(x.nombre)) === i);
  // Lo que no es un platillo (bolsas de entrega, el local, el letrero) no va en las tarjetas de platillos
  // (16-dic-2026, Mare Que Burger: "Bolsas de entrega" salía en "(Casi) famosos"); pasa a las fotos del negocio.
  const noPlatillo = (x) => /\b(bolsas?|empaques?|envolturas?|local|fachada|interior|letreros?|logos?|uniformes?)\b/.test(k0(x.nombre || x.alt));
  for (const x of productosF.filter(noPlatillo)) if (!x.recortado && !x.recorte && !reales.some((r) => r.url === x.url)) reales.push({ url: x.url, alt: x.alt || x.nombre });
  productosF = productosF.filter((x) => !noPlatillo(x));
  // A cada foto de producto le toca el precio y la descripción de su platillo en la carta (por nombre).
  const k = (s) => String(s || '').toLowerCase().trim();
  const todos = grupos.flatMap((g) => g.items);
  for (const f of productosF) {
    const it = todos.find((x) => k(x.nombre) === k(f.nombre)) || todos.find((x) => k(x.nombre) && k(f.nombre) && (k(x.nombre).includes(k(f.nombre)) || k(f.nombre).includes(k(x.nombre))));
    if (it) { f.precio = f.precio || it.precio; f.descripcion = f.descripcion || it.descripcion; }
  }
  const dir = d.direccion || [c.direccion?.calle || (typeof c.direccion === 'string' ? c.direccion : ''), c.direccion?.colonia, c.direccion?.ciudad].filter(Boolean).join(', ');
  return {
    letra: d.letra, nombre: d.nombre || brief.negocio?.nombre || '', logo: d.logoBarra || '', logoOscuro: d.logoOscuro || d.logoBarra || '',
    titular: t.titular || '', subtitulo: t.subtitulo || '', cta: t.cta || 'Pide por WhatsApp', visita: t.visita || 'Visítanos',
    destacados: t.destacados || 'Lo más pedido', categorias: t.categorias || 'Nuestra carta', info: (t.info || d.info || []).filter(Boolean).slice(0, 3),
    historia: String(t.sobre || brief.confianza?.historia_corta || '').trim(), promo: d.promo || brief.oferta?.promocion_actual || '',
    grupos, productosF, reales, acomodo: !!d.acomodo, portada: d.acomodo ? portadaSinLetrero(d.portada || null, reales) : null, docs: [...(d.menuDocs || d.menu?.docs || []), ...(d.menus || [])], testimonios: d.testimonios || [],
    horario: d.horarios || (typeof c.horarios === 'string' ? c.horarios : ''), direccion: dir, ciudad: c.direccion?.ciudad || brief.negocio?.ciudad || '',
    tel: d.tel || '', email: d.email || c.email || '', redes: d.redes || [],
  };
}

const img = (x, { cls = '', eager = false } = {}) => x ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(x.url)}" alt="${esc(x.alt || x.nombre || '')}" loading="${eager ? 'eager' : 'lazy'}"${x.ancho ? ` width="${x.ancho}" height="${x.alto}"` : ''}>` : '';
const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.7l7.1-.6z" fill="currentColor"/></svg>';
// Pinceladas: borde irregular para pasar de la foto al blanco y de blanco a hueso.
const PINCEL = (cls) => `<svg class="an-pincel ${cls}" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V22l30 6 26-9 40 7 22-12 45 10 18-6 52 8 30-11 41 9 24-5 38 7 46-10 27 8 33-4 44 9 29-12 38 10 21-5 49 7 35-9 26 6 43-8 31 10 47-7 22 5 39-9 28 8 42-6 36 9 25-10 48 8 30-6 41 7 27-9 37 8 29-5 46 9 33-11 24 6 38-4L1440 26V60z" fill="currentColor"/><path d="M0 60V36l55-4 70 6 90-5 80 7 110-6 95 5 120-4 85 6 130-5 100 4 120-6 95 5 150-4 90 5 50-3L1440 33V60z" fill="currentColor" opacity=".6"/></svg>`;
// Sello del nombre: nunca parte una palabra (23-dic-2026: "Restauran-te", "TAQUERI-A"). Si la palabra más larga no cabe
// en el círculo, la letra se achica para que quepa entera.
export const escalaSello = (nombre) => { const larga = Math.max(0, ...String(nombre || '').split(/\s+/).map((w) => [...w].length)); return larga > 6 ? Math.max(0.5, +(6 / larga).toFixed(2)) : 1; };
const sello = (nombre) => { const k = escalaSello(nombre); return `<span class="an-sello" aria-hidden="true"><i>${ESTRELLA.repeat(5)}</i><b${k < 1 ? ` style="font-size:${(1.32 * k).toFixed(2)}em"` : ''}>${esc(nombre)}</b></span>`; };
// Hashtag del pie: solo si es corto. Uno largo se partía en celular ("#LACORONELAHAMBURGUESA S", 23-dic-2026).
export const hashtag = (nombre) => { const h = String(nombre || '').replace(/[^\p{L}\p{N}]/gu, ''); return h && h.length <= 18 ? `#${h}` : ''; };
const precioHTML = (p) => { const g = precioGrande(p); return g ? `<p class="an-precio"><sup>$</sup>${esc(g.n)}${g.mas ? '<sup>+</sup>' : ''}</p>` : ''; };
/** Palabra gigante del fondo: la primera con sentido y entera. De "Lo que ofrecemos" salía un "LO" suelto (22-dic-2026, Cafetería Impala). */
const GENERICAS = /^(LOS|LAS|UNA|UNOS|UNAS|QUE|QUÉ|CON|PARA|POR|DEL|SUS|TUS|NUESTR[OA]S?|OFRECEMOS|MÁS|MENÚ|CASI|CAFETERÍA|RESTAURANTE|TAQUERÍA)$/;
export function palabra(...textos) {
  for (const t of textos) {
    const p = String(t || '').toUpperCase().split(/\s+/).map((x) => x.replace(/[^\p{L}]/gu, '')).find((x) => x.length >= 3 && x.length <= 10 && !GENERICAS.test(x));
    if (p) return p;
  }
  return '';
}

/** Página completa. */
export function paginaAntojo(d) {
  const D = datosAntojo(d);
  const p = d.pal || {};
  const wa = d.wa ? ` href="${esc(d.wa)}" target="_blank" rel="noopener"` : ' href="#contacto"';
  // Reparto: cada foto sale una sola vez.
  const R = D.acomodo ? repartidor({ reales: D.reales, platillos: D.productosF, portada: D.portada }) : null;
  const reales = R ? [] : [...D.reales], prods = R ? R.plats : [...D.productosF];
  const parrafos = D.historia.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
  // Con acomodo: primero los lugares que hablan del negocio (Visítanos, Nosotros, Historia, Reseñas) y luego los de comida.
  const visitaR = R?.local() || null;
  const conIntro = parrafos.length || D.info.length >= 2 || D.subtitulo;
  const introR = R && conIntro ? R.local() : null, resenaR = R && D.testimonios.length ? R.gente({ ancha: true }) : null, causaR = R && parrafos.length > 1 ? R.local() : null;
  const fondo = R ? D.portada || R.local() : reales.shift() || prods.shift();
  const conPrecio = prods.filter((x) => precioGrande(x.precio));
  const estrellas = conPrecio.slice(0, 2);
  const solo = conPrecio[2] || null;
  const usados = new Set([...estrellas, solo].filter(Boolean).map((x) => x.url));
  let resto = prods.filter((x) => !usados.has(x.url));
  if (R) R.plats.splice(0, R.plats.length, ...resto);
  const cartaR = R?.comida() || null;
  if (R) resto = R.plats;
  const fotoIntro = R ? introR : resto.shift() || reales.shift();
  const fotoCausa = R ? causaR : reales.shift() || resto.shift();
  const fotoCarta = R ? cartaR : resto.shift() || reales.shift();
  // Tarjetas: 6 (3 columnas en computadora), 4 o 2 (2 columnas): filas siempre llenas, también en celular.
  const tarjetas = resto.splice(0, resto.length >= 6 ? 6 : resto.length >= 4 ? 4 : resto.length >= 2 ? 2 : resto.length);
  const fotoResena = R ? resenaR : D.testimonios.length ? (reales.shift() || resto.shift()) : null;
  const fotoVisita = R ? visitaR : reales.shift() || resto.shift();
  // Galería: solo fotos completas y en un número que llena las filas (sin huecos ni recortes sin fondo).
  const galeria = fotosParejas(R ? R.sobran() : [...reales, ...resto]);
  const T = titularAntojo(D.titular);
  const frases = (D.info.length >= 2 ? D.info : D.subtitulo.split(/(?<=[.!?])\s+/)).map((x) => x.trim()).filter(Boolean).slice(0, 3);
  const horas = D.horario ? lineasHorario(D.horario) : [];
  const marca = D.logoOscuro ? `<span class="an-logo">${D.logoOscuro}</span>` : sello(D.nombre);
  const navs = [parrafos.length && ['#nosotros', 'Nosotros'], D.grupos.length && ['#menu', 'Menú'], D.testimonios.length && ['#resenas', 'Reseñas'], ['#contacto', 'Visítanos'], [d.wa || '#contacto', 'Pide ya']].filter(Boolean);
  const nav = navs.map(([h, x]) => `<a href="${esc(h)}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''}>${esc(x)}</a>`).join('');
  const rs = D.redes.length ? `<span class="an-rs">${enlacesRedes(D.redes)}</span>` : '';

  const portada = `<section class="an-portada" id="inicio">${fondo ? `<figure class="an-fondo">${img(fondo, { eager: true })}</figure>` : ''}<div class="an-centro"><span class="an-marca-p">${marca}</span>${D.testimonios.length ? `<p class="an-cuadros" aria-label="Cinco estrellas">${ESTRELLA.repeat(5).split('</svg>').filter(Boolean).map((s) => `<span>${s}</svg></span>`).join('')}</p>` : ''}<div class="an-marco"><h1><span class="an-g">${esc(T.grande)}</span>${T.delgado ? `<span class="an-d">${esc(T.delgado)}</span>` : ''}</h1></div><a class="an-pil"${wa}>${esc(D.cta)}</a>${D.subtitulo ? `<p class="an-prensa">${esc(D.subtitulo)}</p>` : ''}<span class="an-raton" aria-hidden="true"></span></div>${PINCEL('abajo')}</section>`;

  const barra = `<header class="an-barra"><a class="an-mini" href="#inicio" aria-label="${esc(D.nombre)}">${D.logo ? `<span class="an-logo">${D.logo}</span>` : sello(D.nombre)}</a><nav class="an-nav" aria-label="Secciones">${nav}</nav>${rs}</header>`;

  const intro = (parrafos.length || frases.length) ? `<section class="an-sec an-intro" id="nosotros"><span class="an-gig" aria-hidden="true">${esc(palabra(D.nombre, D.grupos[0]?.nombre))}</span>${fotoIntro ? `<figure class="an-recorte">${img(fotoIntro)}</figure>` : ''}<div class="an-itxt">${frases.length ? `<h2>${frases.map((x) => `<span>${esc(x)}</span>`).join('')}</h2>` : `<h2>${esc(D.nombre)}</h2>`}${parrafos[0] ? `<p>${esc(parrafos[0])}</p>` : ''}</div></section>` : '';

  const causa = parrafos.length > 1 ? `<section class="an-banda an-causa">${PINCEL('arriba')}<div class="an-causa-in"><div class="an-ctit"><p class="an-pre">Nuestra historia</p><h2>${esc(D.nombre)}.</h2></div>${fotoCausa ? `<figure class="an-cfoto">${img(fotoCausa)}</figure>` : ''}<div class="an-ccols">${parrafos.slice(1, 4).map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>${PINCEL('abajo-h')}</section>` : '';

  const frase = D.promo ? `<section class="an-sec an-frase"><span class="an-gig" aria-hidden="true">HOY</span><h2>${esc(D.visita)}.</h2><p>${esc(D.promo)}</p></section>` : '';

  const plato = (x, cls) => `<article class="an-plato ${cls}">${precioHTML(x.precio)}<h3>${esc(x.nombre)}</h3>${x.descripcion ? `<p>${esc(x.descripcion)}</p>` : ''}<figure class="an-circ">${img(x)}</figure></article>`;
  const destacados = estrellas.length ? `<section class="an-sec an-dest" id="menu"><span class="an-gig" aria-hidden="true">${esc(palabra(D.destacados, D.nombre))}</span><h2 class="an-h2">${esc(D.destacados)}</h2><div class="an-platos n${estrellas.length}">${estrellas.map((x) => plato(x, '')).join('')}</div>${solo ? `<article class="an-plato an-solo">${precioHTML(solo.precio)}<h3>${esc(solo.nombre)}</h3>${solo.descripcion ? `<p>${esc(solo.descripcion)}</p>` : ''}<figure class="an-blob">${img(solo)}</figure></article>` : ''}</section>` : '';

  const rango = (g) => { const ns = g.items.map((x) => precioGrande(x.precio)).filter(Boolean).map((x) => Number(x.n.replace(',', '.'))); if (!ns.length) return ''; const mn = Math.min(...ns), mx = Math.max(...ns); return mn === mx ? `$${mn}` : `$${mn}–${mx}`; };
  const carta = D.grupos.length ? `<section class="an-sec an-carta"${estrellas.length ? '' : ' id="menu"'}><h2 class="an-h2">${esc(D.categorias)}</h2><div class="an-carta-in${fotoCarta ? '' : ' sin-foto'}">${fotoCarta ? `<figure class="an-punteada">${img(fotoCarta)}</figure>` : ''}<div class="an-bloques">${D.grupos.map((g) => `<div class="an-bloque"><h3><span>${esc(g.nombre)}</span><em>${esc(rango(g))}</em></h3><ul>${g.items.map((it) => liMenu(it, `<span>${esc(it.nombre)}</span>${it.precio ? `<small>${esc(it.precio)}</small>` : ''}`)).join('')}</ul></div>`).join('')}</div></div>${D.docs.length ? `<p class="an-docs">${D.docs.map((u, k) => `<a class="an-pil-p" href="${esc(u)}" target="_blank" rel="noopener">${D.docs.length > 1 ? `Menú ${k + 1} (PDF)` : 'Descarga el menú (PDF)'} <span aria-hidden="true">↓</span></a>`).join('')}</p>` : ''}</section>` : '';

  const salsas = tarjetas.length ? `<section class="an-sec an-salsas"><h2 class="an-h2">(Casi) famosos en ${esc(D.ciudad || 'la ciudad')}.</h2><p class="an-lead">Lo que más se pide en la barra, para acompañar o para llevar.</p><div class="an-tarjetas n${tarjetas.length}">${tarjetas.map((x) => `<article class="an-tarjeta"><figure class="an-circ an-circ-ch">${img(x)}</figure><h3>${esc(x.nombre || '')}</h3>${x.descripcion ? `<p>${esc(x.descripcion)}</p>` : ''}${x.precio ? `<small>${esc(x.precio)}</small>` : ''}</article>`).join('')}</div></section>` : '';

  const resenas = D.testimonios.length ? `<section class="an-banda an-resenas" id="resenas">${PINCEL('arriba')}<div class="an-res-in"><h2 class="an-h2">Reseñas</h2><p class="an-lead">Lo que dicen quienes ya vinieron. No nos creas a nosotros: créeles a ellos.</p><div class="an-res-cuerpo${fotoResena ? '' : ' sin-foto'}"><div class="an-citas"><span class="an-comillas" aria-hidden="true">“</span>${D.testimonios.slice(0, 6).map((x, k) => `<blockquote class="an-cita${k ? '' : ' on'}"><p class="an-est" aria-label="Cinco estrellas">${ESTRELLA.repeat(5)}</p><p>${esc(x.texto)}</p><cite>${esc(x.nombre || 'Cliente')}</cite></blockquote>`).join('')}${D.testimonios.length > 1 ? `<p class="an-puntos" aria-hidden="true">${D.testimonios.slice(0, 6).map((_, k) => `<span class="${k ? '' : 'on'}"></span>`).join('')}</p>` : ''}</div>${fotoResena ? `<figure class="an-rfoto">${img(fotoResena)}</figure>` : ''}</div></div>${PINCEL('abajo-h')}</section>` : '';

  const mapaUrl = D.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${D.nombre} ${D.direccion}`)}` : '';
  const visita = `<section class="an-sec an-visita" id="contacto"><div class="an-vis-in${fotoVisita ? '' : ' sin-foto'}">${fotoVisita ? `<figure class="an-vfoto">${img(fotoVisita)}</figure>` : ''}<div class="an-vtxt"><p class="an-pre-g">Date una vuelta a</p><h2 class="an-enorme">${esc(D.nombre)}</h2><p class="an-pre-g">y prueba la carta completa.</p>${D.direccion ? `<p class="an-vd"><b>Dónde</b>${esc(D.direccion)}</p>` : ''}${horas.length ? `<p class="an-vd"><b>Horario</b>${horas.map(esc).join('<br>')}</p>` : ''}${D.tel ? `<p class="an-vd"><b>WhatsApp</b><a${wa}>${esc(D.tel)}</a></p>` : ''}${D.email ? `<p class="an-vd"><b>Correo</b><a href="mailto:${esc(D.email)}">${esc(D.email)}</a></p>` : ''}<p class="an-vbtn"><a class="an-pil-p"${wa}>${esc(D.cta)} <span aria-hidden="true">→</span></a>${mapaUrl ? `<a class="como-llegar" href="${esc(mapaUrl)}" target="_blank" rel="noopener">Cómo llegar <span aria-hidden="true">→</span></a>` : ''}</p></div></div>${D.direccion ? `<div class="an-mapa"><div class="mapa"><iframe title="Mapa: cómo llegar a ${esc(D.nombre)}" src="https://www.google.com/maps?q=${encodeURIComponent(`${D.nombre}, ${D.direccion}`)}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></div>` : ''}</section>`;

  const fotos = galeria.length ? `<section class="an-sec an-galeria" aria-label="Fotos de ${esc(D.nombre)}"><div class="an-gal n${columnasParejas(galeria.length)}">${galeria.map((x) => `<figure>${img(x)}</figure>`).join('')}</div></section>` : '';

  const pie = `<footer class="an-pie"><span class="an-agua" aria-hidden="true">${esc(D.nombre)}</span><nav class="an-pnav" aria-label="Pie">${nav}</nav><span class="an-pmarca">${D.logoOscuro ? `<span class="an-logo">${D.logoOscuro}</span>` : sello(D.nombre)}</span><div class="an-pder">${D.redes.length ? `<p class="an-rs">${enlacesRedes(D.redes)}</p>` : ''}${hashtag(D.nombre) ? `<p class="an-hash">${esc(hashtag(D.nombre))}</p>` : ''}</div><p class="an-copy">© ${new Date().getFullYear()} ${esc(D.nombre)} · Propuesta ${esc(D.letra)}: Antojo</p></footer>`;

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(D.nombre)} · Propuesta ${esc(D.letra)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${URL_FUENTES_AK}" rel="stylesheet">
<style>
:root{--blanco:${p.bg || '#FFFFFF'};--tinta:${p.fg || '#111111'};--rojo:${p.banda || '#D71920'};--on-rojo:#FFFFFF;--hueso:${p.muted || '#F6F6F0'};--carbon:#231F20;--palido:#F1F1EA}
${CSS_ANTOJO}
</style></head>
<body class="l-antojo">
<main>${portada}${barra}${intro}${causa}${frase}${destacados}${carta}${salsas}${resenas}${visita}${fotos}</main>
${pie}
<span class="etq">Propuesta ${esc(D.letra)}</span>
${JS_ANTOJO}
</body></html>`;
}

export const JS_ANTOJO = `<script>(()=>{const cs=[...document.querySelectorAll('.an-cita')],ps=[...document.querySelectorAll('.an-puntos span')];if(cs.length<2||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let a=0;setInterval(()=>{cs[a].classList.remove('on');ps[a]&&ps[a].classList.remove('on');a=(a+1)%cs.length;cs[a].classList.add('on');ps[a]&&ps[a].classList.add('on');},6000);})();</script>`;

export const CSS_ANTOJO = `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth;background:var(--blanco)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body.l-antojo{background:var(--blanco);color:var(--tinta);font-family:'Montserrat',sans-serif;font-size:15px;line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:clip}
img{max-width:100%;height:auto;display:block}a{color:inherit}
a:focus-visible{outline:2px solid var(--rojo);outline-offset:3px}
/* sello del nombre (cuando no hay logo) */
.an-sello{display:inline-grid;place-items:center;align-content:center;width:7.4em;height:7.4em;border-radius:50%;border:.14em solid currentColor;box-shadow:inset 0 0 0 .3em transparent,inset 0 0 0 .38em currentColor;text-align:center;padding:1.1em .7em .9em;gap:.25em}
.an-sello i{display:flex;gap:.08em}.an-sello i svg{width:.8em;height:.8em}
.an-sello b{font:400 1.32em/1.05 'Kaushan Script',cursive;overflow-wrap:normal;word-break:normal;hyphens:none;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.an-logo img{max-height:70px;width:auto;max-width:170px}
/* portada */
.an-portada{position:relative;min-height:100svh;display:grid;place-items:center;color:#FFFFFF;overflow:hidden;background:var(--carbon)}
.an-fondo{position:absolute;inset:0;margin:0}.an-fondo img{width:100%;height:100%;object-fit:cover}
.an-fondo::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.42)}
.an-centro{position:relative;z-index:2;display:grid;justify-items:center;gap:22px;padding:60px 16px 110px;text-align:center;max-width:100%}
.an-marca-p{font:400 15px/1 'Montserrat',sans-serif;color:#F3C969}
.an-marca-p .an-logo img{max-height:120px;max-width:220px}
.an-cuadros{display:flex;gap:10px;margin-bottom:-6px}
.an-cuadros span{display:grid;place-items:center;width:clamp(40px,3.6vw,52px);height:clamp(40px,3.6vw,52px);background:var(--rojo);border-radius:3px;color:#FFFFFF}.an-cuadros svg{width:72%;height:72%}
.an-marco{border:2px solid rgba(255,255,255,.9);padding:clamp(20px,2.6vw,36px) clamp(26px,3.4vw,50px) clamp(24px,3vw,40px);max-width:min(92vw,820px)}
.an-marco h1{display:grid;gap:6px;font-family:'Oswald',sans-serif;text-transform:none}
.an-g{font-weight:700;font-size:clamp(54px,7.4vw,116px);line-height:.98;text-transform:uppercase;letter-spacing:-.005em;overflow-wrap:anywhere}
.an-d{font-weight:300;font-size:clamp(28px,3.2vw,46px);line-height:1.1}
.an-pil{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 38px;border-radius:999px;background:var(--rojo);color:var(--on-rojo);font-weight:700;font-size:15px;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.25)}
.an-pil:hover{filter:brightness(1.08)}
.an-prensa{max-width:52ch;font-size:15px;color:rgba(255,255,255,.88)}
.an-raton{width:22px;height:34px;border:1.5px solid rgba(255,255,255,.8);border-radius:12px;position:relative;margin-top:6px}
.an-raton::after{content:"";position:absolute;left:50%;top:7px;width:2px;height:7px;margin-left:-1px;background:#FFFFFF;border-radius:2px;animation:an-baja 1.8s infinite}
@keyframes an-baja{50%{transform:translateY(6px);opacity:.3}}
@media (prefers-reduced-motion:reduce){.an-raton::after{animation:none}}
.an-pincel{position:absolute;left:0;width:100%;height:clamp(28px,4vw,60px);color:var(--blanco);z-index:3;display:block}
.an-pincel.abajo{bottom:-1px}
.an-pincel.arriba{top:-1px;transform:scaleY(-1);color:var(--blanco)}
.an-pincel.abajo-h{bottom:-1px;color:var(--blanco)}
/* barra */
.an-barra{position:sticky;top:0;z-index:40;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:20px;background:var(--blanco);padding:10px clamp(16px,2vw,28px);box-shadow:0 8px 24px rgba(0,0,0,.06)}
.an-mini{justify-self:start;text-decoration:none;font:400 6.5px/1 'Montserrat',sans-serif;color:var(--tinta)}
.an-mini .an-logo img{max-height:46px}
.an-nav{display:flex;gap:clamp(16px,2.4vw,38px);font-weight:600;font-size:11px;letter-spacing:.18em;text-transform:uppercase}
.an-nav a{text-decoration:none}.an-nav a:hover{color:var(--rojo)}
.an-rs{justify-self:end;display:flex;gap:10px}.an-rs a{display:inline-grid;place-items:center;width:28px;height:28px}.an-rs svg{width:17px;height:17px;fill:currentColor}
.an-barra .an-rs .red-pend{display:none}
/* palabras gigantes de fondo */
.an-sec{position:relative;padding:clamp(70px,8vw,120px) clamp(16px,6vw,90px);overflow:hidden}
.an-gig{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:900 clamp(140px,24vw,380px)/.8 'Montserrat',sans-serif;color:var(--palido);white-space:nowrap;pointer-events:none;z-index:0;letter-spacing:-.02em}
.an-sec>*:not(.an-gig){position:relative;z-index:1}
.an-h2{font-weight:700;font-size:clamp(26px,2.4vw,34px);line-height:1.2;text-align:center;margin-bottom:12px}
.an-lead{text-align:center;max-width:52ch;margin:0 auto 44px;font-size:14px}
/* intro */
.an-intro{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:clamp(30px,4vw,60px);align-items:center;padding-top:clamp(90px,10vw,150px);padding-bottom:clamp(90px,10vw,150px);padding-left:max(16px,calc((100% - 1180px) / 2));padding-right:max(16px,calc((100% - 1180px) / 2))}
.an-intro .an-gig{left:60%}
.an-recorte{justify-self:end;width:min(100%,340px);margin:0;aspect-ratio:1;border-radius:50%;overflow:hidden;box-shadow:0 30px 50px -20px rgba(0,0,0,.35)}
.an-recorte img{width:100%;height:100%;object-fit:cover}
.an-itxt h2{display:grid;font-weight:700;font-size:clamp(24px,2.1vw,30px);line-height:1.3;margin-bottom:24px}
.an-itxt p{max-width:46ch;font-size:13.5px}
/* banda hueso */
.an-banda{position:relative;background:var(--hueso);padding:clamp(90px,9vw,140px) clamp(16px,6vw,90px)}
.an-causa-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px 50px;max-width:1080px;margin:0 auto;align-items:end}
.an-pre{font-weight:700;font-size:20px}
.an-ctit h2{font-weight:700;font-size:clamp(40px,4.4vw,64px);line-height:1.05;overflow-wrap:anywhere}
.an-cfoto{margin:0;box-shadow:0 30px 40px -24px rgba(0,0,0,.45)}.an-cfoto img{width:100%;aspect-ratio:16/9;object-fit:cover}
.an-ccols{grid-column:1/-1;columns:2;column-gap:50px;font-size:13.5px;margin-top:20px}
.an-ccols p{break-inside:avoid;margin-bottom:12px}
/* frase */
.an-frase{text-align:center;padding-top:clamp(100px,11vw,170px);padding-bottom:clamp(100px,11vw,170px)}
.an-frase h2{font-weight:700;font-size:clamp(24px,2.1vw,30px);margin-bottom:12px}
.an-frase p{max-width:46ch;margin:0 auto;font-size:14px}
/* platillos estrella */
.an-dest{text-align:center}
.an-dest .an-h2{margin-bottom:40px}
.an-platos{display:grid;grid-template-columns:repeat(2,minmax(0,330px));justify-content:center;gap:clamp(30px,6vw,90px)}
.an-platos.n1{grid-template-columns:minmax(0,380px)}
.an-plato{display:grid;justify-items:center;align-content:start;gap:4px}
.an-precio{font:900 clamp(80px,8vw,120px)/1 'Montserrat',sans-serif;letter-spacing:-.04em;display:flex;align-items:flex-start}
.an-precio sup{font-size:.3em;font-weight:700;margin-top:.15em;letter-spacing:0}
.an-plato h3{font-weight:300;font-size:clamp(26px,2.2vw,32px);letter-spacing:.06em;text-transform:uppercase;line-height:1.1}
.an-plato>p:not(.an-precio){font-size:12.5px;max-width:34ch}
.an-circ{position:relative;width:min(78%,270px);aspect-ratio:1;margin:34px 0 0}
.an-circ::before{content:"";position:absolute;inset:-18px;border:2px dashed var(--tinta);border-radius:50%}
.an-circ img{width:100%;height:100%;object-fit:cover;border-radius:50%;box-shadow:16px 24px 30px -12px rgba(0,0,0,.35)}
.an-solo{margin:clamp(60px,7vw,110px) auto 0;max-width:420px}
.an-blob{position:relative;width:min(86%,320px);margin:40px 0 0}
.an-blob::before{content:"";position:absolute;inset:-16px;border:2px dashed var(--tinta);border-radius:46% 54% 41% 59% / 55% 42% 58% 45%}
.an-blob img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:44% 56% 40% 60% / 52% 40% 60% 48%}
/* carta */
.an-carta-in{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:clamp(30px,5vw,70px);max-width:1000px;margin:40px auto 0;align-items:start}
.an-carta-in.sin-foto{grid-template-columns:1fr;max-width:820px}
.an-punteada{position:relative;margin:16px}
.an-punteada::before{content:"";position:absolute;inset:-14px;border:2px dashed var(--tinta);border-radius:22px}
.an-punteada img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:12px}
.an-bloques{display:grid;gap:40px}
.an-bloque h3{display:flex;justify-content:space-between;gap:16px;font-weight:800;font-size:19px;text-transform:uppercase;margin-bottom:10px}
.an-bloque h3 em{font-style:normal;white-space:nowrap}
.an-bloque ul{list-style:none;columns:2;column-gap:40px;font-size:13px}
.an-bloque li{break-inside:avoid;display:flex;justify-content:space-between;gap:10px;padding:3px 0}
.an-bloque li small{font-size:12px;color:#55524C;white-space:nowrap}
.an-docs{display:flex;justify-content:center;gap:14px;flex-wrap:wrap;margin-top:50px}
.an-pil-p,.an-visita .como-llegar{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 28px;border:1.5px dashed var(--tinta);border-radius:999px;background:var(--blanco);font-size:13.5px;text-decoration:none}
.an-pil-p span,.an-visita .como-llegar span{color:var(--rojo)}
.an-pil-p:hover,.an-visita .como-llegar:hover{border-color:var(--rojo)}
/* tarjetas */
.an-tarjetas{display:grid;grid-template-columns:repeat(3,minmax(0,220px));justify-content:center;gap:12px}.an-tarjetas.n1{grid-template-columns:minmax(0,220px)}.an-tarjetas.n2,.an-tarjetas.n4{grid-template-columns:repeat(2,minmax(0,220px))}
.an-tarjeta{background:#F7F7F5;border-radius:16px;padding:36px 18px 28px;text-align:center;display:grid;justify-items:center;gap:6px;align-content:start}
.an-circ-ch{width:min(62%,130px);margin:0 0 18px}.an-circ-ch::before{inset:-12px;border-width:1.5px}
.an-tarjeta h3{font-weight:800;font-size:13px;letter-spacing:.06em;text-transform:uppercase;margin-top:12px}
.an-tarjeta p{font-size:12px;color:#55524C}
.an-tarjeta small{font-weight:700;font-size:12px;color:var(--rojo)}
/* reseñas */
.an-res-in{max-width:1180px;margin:0 auto}
.an-res-cuerpo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:center}
.an-res-cuerpo.sin-foto{grid-template-columns:minmax(0,640px);justify-content:center}
.an-citas{position:relative;padding:40px 0 0 60px;min-height:280px;display:grid}
.an-comillas{position:absolute;left:-10px;top:-50px;font:400 280px/1 Georgia,serif;color:#E3E3DB;z-index:0}
.an-cita{grid-area:1/1;position:relative;z-index:1;opacity:0;visibility:hidden;transition:opacity .6s}
.an-cita.on{opacity:1;visibility:visible}
.an-est{display:flex;gap:6px;color:var(--rojo);margin-bottom:14px}.an-est svg{width:20px;height:20px}
.an-cita p:not(.an-est){font-size:13.5px;max-width:52ch}
.an-cita cite{display:flex;align-items:center;gap:14px;margin-top:30px;font-weight:700;font-size:13px;font-style:normal}
.an-cita cite::before{content:"";width:38px;height:3px;background:var(--rojo)}
.an-puntos{grid-area:2/1;display:flex;gap:8px;justify-content:center;margin-top:30px}
.an-puntos span{width:10px;height:10px;border-radius:50%;border:1.5px solid #9C988F}.an-puntos span.on{background:#55524C;border-color:#55524C}
.an-rfoto{margin:0 calc(-1 * clamp(16px,6vw,90px)) 0 0}.an-rfoto img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px 0 0 16px}
/* visita */
.an-vis-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:clamp(30px,5vw,70px);max-width:1080px;margin:0 auto;align-items:center}
.an-vis-in.sin-foto{grid-template-columns:minmax(0,640px);justify-content:center}
.an-vfoto{margin:0;box-shadow:0 30px 40px -24px rgba(0,0,0,.45)}.an-vfoto img{width:100%;aspect-ratio:4/3;object-fit:cover}
.an-pre-g{font-weight:700;font-size:clamp(20px,1.8vw,24px)}
.an-enorme{font-weight:700;font-size:clamp(44px,4.6vw,66px);line-height:1.05;margin:6px 0;overflow-wrap:anywhere}
.an-vd{display:grid;margin-top:18px;font-size:14px}.an-vd b{font-weight:800;font-size:12px;letter-spacing:.14em;text-transform:uppercase}
.an-vd a{text-decoration:none}
.an-vbtn{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.an-mapa{max-width:1080px;margin:60px auto 0}
.an-mapa iframe{display:block;width:100%;height:340px;border:0;border-radius:16px;filter:grayscale(.85) contrast(1.05)}
/* galería */
.an-galeria{padding-top:0}
.an-gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;max-width:1180px;margin:0 auto}
.an-gal.n1{grid-template-columns:minmax(0,640px);justify-content:center}.an-gal.n2{grid-template-columns:repeat(2,minmax(0,1fr))}.an-gal.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.an-gal figure{margin:0}.an-gal img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px}
/* pie */
.an-pie{position:relative;overflow:hidden;background:var(--carbon);color:#FFFFFF;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:30px;padding:110px clamp(16px,9vw,130px) 50px}
.an-agua{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) rotate(-8deg);font:400 clamp(110px,16vw,240px)/1 'Kaushan Script',cursive;color:rgba(255,255,255,.04);white-space:nowrap;pointer-events:none}
.an-pnav{display:grid;gap:12px;font-weight:600;font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;position:relative}
.an-pnav a{text-decoration:none}.an-pnav a:hover{color:#F3C969}
.an-pmarca{position:relative;font:400 15px/1 'Montserrat',sans-serif;color:#F3C969}
.an-pmarca .an-logo img{max-height:130px;max-width:220px}
.an-pder{position:relative;justify-self:end;display:grid;gap:10px}
.an-pie .an-rs{justify-self:start}.an-pie .an-rs a{color:#FFFFFF}
.an-hash{font-weight:600;font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;overflow-wrap:anywhere;max-width:100%}
.an-pder{min-width:0;max-width:100%}
.an-copy{grid-column:1/-1;text-align:center;font-size:11px;color:rgba(255,255,255,.55);margin-top:50px;position:relative}
.etq{position:fixed;left:14px;bottom:14px;z-index:50;background:var(--rojo);color:var(--on-rojo);font:700 11px/1 'Montserrat',sans-serif;padding:8px 12px;border-radius:999px}
@media (max-width:980px){.an-barra{grid-template-columns:auto 1fr}.an-barra .an-rs{display:none}.an-nav{justify-self:end}}
@media (max-width:760px){
  .an-centro{gap:18px;padding-bottom:90px}
  .an-marca-p{font-size:12px}
  .an-cuadros{gap:7px}
  .an-barra{grid-template-columns:auto minmax(0,1fr);gap:12px}
  .an-mini{font:400 6px/1 'Montserrat',sans-serif}
  .an-nav{-webkit-mask-image:linear-gradient(90deg,#000 80%,transparent);mask-image:linear-gradient(90deg,#000 80%,transparent)}
  .an-nav{gap:14px;overflow-x:auto;scrollbar-width:none;justify-self:stretch;justify-content:flex-start;padding:6px 0}
  .an-nav::-webkit-scrollbar{display:none}
  .an-nav a{white-space:nowrap}
  .an-intro{grid-template-columns:1fr;text-align:center;justify-items:center}
  .an-intro .an-gig{left:50%;top:22%}
  .an-recorte{justify-self:center;width:min(80%,280px)}
  .an-itxt p{margin:0 auto}
  .an-causa-in{grid-template-columns:1fr}
  .an-ccols{columns:1}
  .an-platos{grid-template-columns:minmax(0,340px);gap:70px}
  .an-carta-in{grid-template-columns:1fr}
  .an-punteada{max-width:300px;margin:16px auto}
  .an-bloque ul{columns:1}
  .an-tarjetas,.an-tarjetas.n2,.an-tarjetas.n4{grid-template-columns:repeat(2,minmax(0,1fr))}.an-tarjetas.n1{grid-template-columns:minmax(0,260px)}
  .an-res-cuerpo{grid-template-columns:1fr}
  .an-citas{padding-left:20px}
  .an-rfoto{margin:0 -16px 0 0}
  .an-vis-in{grid-template-columns:1fr}
  .an-gal,.an-gal.n2,.an-gal.n3{grid-template-columns:repeat(2,minmax(0,1fr))}.an-gal.n1{grid-template-columns:minmax(0,1fr)}
  .an-pie{grid-template-columns:1fr;justify-items:center;text-align:center;padding-top:80px}
  .an-pnav{justify-items:center}
  .an-pder{justify-self:center;justify-items:center}
}
`;
