// Datos parejos para las plantillas de restaurante hechas a partir de un modelo (17-dic-2026: Pizarra, Rincón, Taberna y
// Once). Sirve igual si la página viene del camino de restaurantes (d.menu, d.fotosSl) o de la plantilla general (brief).
// Reglas que cuida: ninguna foto se repite (el reparto saca cada foto una sola vez), un platillo con el mismo nombre sale
// una vez, lo que no es platillo (bolsas, el local, el letrero) va con las fotos del negocio y a cada foto de producto le
// toca el precio de su platillo en la carta.
import { esc } from './utiles.js';
import { lineasHorario } from './horas.js';
import { sinPlatillos } from './acomodo_fotos.js';

const MAX_ITEMS = 14;
const k0 = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const noPlatillo = (x) => /\b(bolsas?|empaques?|envolturas?|local|fachada|interior|letreros?|logos?|uniformes?)\b/.test(k0(x.nombre || x.alt));

// 22-dic-2026 (Pizza & Corre): los nombres salidos de describir una foto no son renglones del menú ("Evento con trajes
// típicos y pizzas") ni dicen en qué se sirvió ("Pizza hawaiana en bandeja metálica").
const NO_ES_DE_LA_CARTA = /\b(eventos?|trajes?|personas?|clientes?|comensales|grupo de|mujeres|hombres|meser[oa]s?|mascota|triciclo|celebracion|ambiente|mesas? con|decoracion|refrigerad[oa]s?|tematic[oa]s?|circuito)\b/;
const RECIPIENTE = /\s+(?:servid[oa]s?\s+)?(?:en|sobre)\s+(?:una?\s+)?(?:bandeja|charola|caja|tabla|plato|canasta|mesa|envase|recipiente|empaque)\b(?!\s+de\s+(?!madera|cart[oó]n|metal|pl[aá]stico|unicel|barro)).*$/i;
/** "26) KIMCHI CHI GUE" → "KIMCHI CHI GUE" (número del menú impreso; "4 quesos" y "2x1" quedan igual). */
export const sinNumero = (nombre) => String(nombre || '').trim().replace(/^\d{1,3}\s*[).]\s*(?=\p{L})/u, '');
/** Nombre como va en una carta; '' si no es algo que se pida. */
export function nombreDeCarta(nombre) {
  const t = sinNumero(nombre);
  if (NO_ES_DE_LA_CARTA.test(k0(t)) || noPlatillo({ nombre: t })) return '';
  const corto = t.replace(/^platos?\s+(?=platillos?\b)/i, '').replace(RECIPIENTE, '').trim().replace(/^./, (x) => x.toUpperCase());
  return corto.length >= 4 ? corto : t;
}

/** Dirección sin partes repetidas (22-dic-2026, La Coronela: "20 #45c Leandro Valle, Leandro Valle, 97144 Mérida, Yuc.,
 *  Leandro Valle, 97144, Mérida, Yucatán"): la calle de Google ya trae colonia, código postal y ciudad. */
export function direccionSinRepetir(dir) {
  const norma = (s) => k0(s).replace(/[.#]/g, '').replace(/\byucatan\b/g, 'yuc').trim();
  const out = [];
  for (const p of String(dir || '').split(',').map((x) => x.trim()).filter(Boolean)) {
    const n = norma(p);
    const ya = out.some((q, i) => { const m = norma(q); return m === n || (i === 0 ? m.endsWith(` ${n}`) : ` ${m} `.includes(` ${n} `)); });
    if (n && !ya) out.push(p);
  }
  return out.join(', ');
}

export function datosRestaurante(d) {
  const brief = d.brief || {}, mat = d.mat || {}, c = brief.contacto || {};
  const t = d.t || d.textos || {};
  let grupos = (d.menu?.categorias || []).map((g) => ({ nombre: g.nombre, items: (g.items || []).slice(0, MAX_ITEMS).map((x) => ({ ...x, nombre: sinNumero(x.nombre) })) })).filter((g) => g.items.length);
  if (!grupos.length) {
    const m = new Map();
    for (const it of brief.oferta?.items || []) {
      const x = typeof it === 'string' ? { nombre: it } : it;
      const nombre = nombreDeCarta(x?.nombre);
      if (!nombre) continue;
      const g = String(x.grupo || '').trim() || 'Lo que ofrecemos';
      if (!m.has(g)) m.set(g, { nombre: g, items: [] });
      if (m.get(g).items.some((y) => k0(y.nombre) === k0(nombre))) continue;
      m.get(g).items.push({ nombre, precio: brief.oferta?.mostrar_precios === false ? '' : (x.precio_o_rango || x.precio || ''), descripcion: x.descripcion_corta || x.descripcion || '' });
    }
    grupos = [...m.values()];
  }
  const prods = (d.menu?.productos || []).filter((x) => x.img);
  if (!grupos.length && prods.length) grupos = [{ nombre: 'Lo más pedido', items: prods.slice(0, MAX_ITEMS).map((p) => ({ nombre: p.nombre, precio: p.precio, descripcion: p.descripcion })) }];
  const reales = sinPlatillos(d, d.fotosSl?.length ? d.fotosSl : [mat.hero, ...(mat.local || []), ...(mat.trabajos || []), ...(mat.fotos || []).filter((x) => !x.sin_fondo && x.tipo !== 'foto_producto')].filter(Boolean))
    .filter((x, i, a) => x?.url && a.findIndex((y) => y?.url === x.url) === i).map((x) => ({ ...x, ...(x.nombre ? { nombre: nombreDeCarta(x.nombre) } : {}) }));
  let platillos = (prods.length || d.menu?.administrado ? prods.map((p) => ({ url: p.img, alt: p.nombre, nombre: p.nombre, recortado: p.recortado, recorte: p.recorte, precio: p.precio, descripcion: p.descripcion, ancho: p.ancho, alto: p.alto }))
    : (mat.fotos || []).filter((x) => x.tipo === 'foto_producto').map((x) => ({ url: x.url, alt: x.nombre || x.alt, nombre: x.nombre, recortado: x.sin_fondo, recorte: x.recorte, ancho: x.ancho, alto: x.alto })))
    .filter((x, i, a) => x.url && a.findIndex((y) => y.url === x.url) === i && !reales.some((r) => r.url === x.url))
    .filter((x, i, a) => !k0(x.nombre) || a.findIndex((y) => k0(y.nombre) === k0(x.nombre)) === i);
  const noSePide = (x) => noPlatillo(x) || (k0(x.nombre) && !nombreDeCarta(x.nombre));
  for (const x of platillos.filter(noSePide)) if (!x.recortado && !x.recorte && !reales.some((r) => r.url === x.url)) reales.push({ url: x.url, alt: x.alt || x.nombre });
  platillos = platillos.filter((x) => !noSePide(x)).map((x) => (x.nombre ? { ...x, nombre: nombreDeCarta(x.nombre) } : x));
  const todos = grupos.flatMap((g) => g.items);
  for (const f of platillos) {
    const it = todos.find((x) => k0(x.nombre) === k0(f.nombre)) || todos.find((x) => k0(x.nombre) && k0(f.nombre) && (k0(x.nombre).includes(k0(f.nombre)) || k0(f.nombre).includes(k0(x.nombre))));
    if (it) { f.precio = f.precio || it.precio; f.descripcion = f.descripcion || it.descripcion; }
  }
  const dir = direccionSinRepetir(d.direccion || [c.direccion?.calle || (typeof c.direccion === 'string' ? c.direccion : ''), c.direccion?.colonia, c.direccion?.ciudad].filter(Boolean).join(', '));
  const historia = String(t.sobre || brief.confianza?.historia_corta || '').trim();
  return {
    letra: d.letra, nombre: d.nombre || brief.negocio?.nombre || '', logo: d.logoBarra || '', logoOscuro: d.logoOscuro || d.logoBarra || '',
    titular: t.titular || '', subtitulo: t.subtitulo || '', cta: t.cta || 'Pide por WhatsApp', visita: t.visita || 'Visítanos',
    destacados: t.destacados || 'Lo más pedido', categorias: t.categorias || 'Nuestra carta', info: (t.info || d.info || []).filter(Boolean).slice(0, 3),
    historia, parrafos: historia.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean), promo: d.promo || brief.oferta?.promocion_actual || '',
    grupos, platillos, reales, acomodo: !!d.acomodo, portada: d.acomodo ? d.portada || null : null, docs: [...(d.menuDocs || d.menu?.docs || []), ...(d.menus || [])].filter((x, i, a) => x && a.indexOf(x) === i), testimonios: d.testimonios || [],
    horario: d.horarios || (typeof c.horarios === 'string' ? c.horarios : ''), direccion: dir, ciudad: c.direccion?.ciudad || brief.negocio?.ciudad || '',
    tel: d.tel || '', email: d.email || c.email || '', redes: d.redes || [], wa: d.wa || '',
  };
}

/** <img> de una foto del reparto. */
export const imgR = (x, { cls = '', eager = false } = {}) => (x ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(x.url)}" alt="${esc(x.alt || x.nombre || '')}" loading="${eager ? 'eager' : 'lazy'}"${x.ancho ? ` width="${x.ancho}" height="${x.alto}"` : ''}>` : '');

/** Renglones del horario, con los días seguidos que abren igual en uno solo ("Martes a domingo: 17:30–22:30"). */
export const horasR = (h) => lineasHorario(h);

/** Liga de Google Maps y mapa incrustado (uno solo por página, con la clase "mapa" que vigilan las pruebas). */
export const mapaLiga = (D) => (D.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${D.nombre} ${D.direccion}`)}` : '');
export const mapaHTML = (D) => (D.direccion ? `<div class="mapa"><iframe title="Mapa: cómo llegar a ${esc(D.nombre)}" src="https://www.google.com/maps?q=${encodeURIComponent(`${D.nombre}, ${D.direccion}`)}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>` : '');

/** Atributos del botón principal: WhatsApp si hay, si no, al contacto de la página. */
export const ligaWa = (wa) => (wa ? ` href="${esc(wa)}" target="_blank" rel="noopener"` : ' href="#contacto"');

/** Rango de precios de una categoría: "$25–45" (o "$25" si es uno solo). */
export function rangoPrecios(items) {
  const ns = (items || []).flatMap((x) => [...String(x.precio || '').matchAll(/(\d+(?:[.,]\d{1,2})?)/g)].map((m) => Number(m[1].replace(',', '.')))).filter((n) => n > 0);
  if (!ns.length) return '';
  const mn = Math.min(...ns), mx = Math.max(...ns);
  return mn === mx ? `$${mn}` : `$${mn}–${mx}`;
}

/** Iniciales del nombre (hasta 2) para monogramas. */
export const iniciales = (nombre) => String(nombre || '').split(/\s+/).filter((p) => /^[\p{L}\p{N}]/u.test(p) && !/^(de|del|la|las|el|los|y|&)$/i.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '★';

/** ¿El color tiene saturación y luz suficientes para hacer de color de marca? Si no, cada plantilla usa el de su modelo. */
export function colorVivo(hex) {
  const m = String(hex || '').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return sat >= 0.35 && l >= 0.2 && l <= 0.8;
}
