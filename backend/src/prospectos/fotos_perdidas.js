// Fotos que se pierden con un cambio pedido en el editor (23-dic-2026). Yesica, de Intiviso, en Biggy Burguer Kukulkán,
// propuesta 1: "no se ven las imágenes". Pidió cambios de texto (nombres de platillos, agregar "Alitas") y la IA, al volver a
// escribir un pedazo de la página, dejó los <figure> vacíos: se fueron 5 fotos y el panel quedó liso. La revisión con captura
// solo preguntaba si lo pedido se veía. Aquí: contar las fotos antes y después (lo usa editarHtml para no guardar un cambio
// que quita fotos que nadie pidió quitar) y volver a poner las de esa propuesta, sin deshacer los textos que ella cambió.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';
import { imagenesEn, claveUrl } from '../generador/imagenes_repetidas.js';

const RELLENO = /\bdata-relleno-foto\b/i;
/** Fotos de la página (sin los rellenos de "Aquí va una foto"). → Map dirección → veces */
function cuentaFotos(html) {
  const m = new Map();
  for (const o of imagenesEn(html)) {
    if (RELLENO.test(o.el?.attrs || '') || (o.ancestros || []).some((a) => RELLENO.test(a.attrs || ''))) continue;
    const k = claveUrl(o.src);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}
const suma = (m) => [...m.values()].reduce((a, b) => a + b, 0);

/** Qué fotos salen menos veces en `ahora` que en `antes`, y cuántas fotos hay de menos en total. */
export function fotosPerdidas(antes, ahora) {
  const a = cuentaFotos(antes), b = cuentaFotos(ahora);
  return { urls: [...a].filter(([u, v]) => (b.get(u) || 0) < v).map(([u]) => u), menos: Math.max(0, suma(a) - suma(b)) };
}

const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TEXTO = '(?:frases?|palabras?|textos?|titulos?|subtitulos?|nombres?|precios?|parrafos?|letras?|descripcion(?:es)?|horarios?|telefonos?|direccion(?:es)?|correos?|emojis?|comas?|puntos?|comillas|signos?|lineas?|slogan|eslogan)';
/**
 * ¿El pedido da permiso de quitar fotos? 'si' = pide quitar algo que no es un texto ("quita la sopa", "elimina la sección");
 * 'tal_vez' = habla de fotos, logo o portada ("cambia la foto"); 'no' = solo textos o estilos. Lo que va entre comillas y
 * "atributos alt de las imágenes" no cuentan: son textos.
 */
export function permisoFotos(pedido) {
  const t = sinAcentos(pedido).replace(/"[^"]*"|“[^”]*”|‘[^’]*’|(^|[\s(,:])'[^']*'/g, '$1 «t» ')
    .replace(/(?:atributos?|textos?)\s+(?:alt(?:ernativos?)?)(?:\s*\(alt\))?(?:\s+(?:de|en)\s+(?:las?|los?|todas las|sus?|cada)?\s*(?:imagen(?:es)?|fotos?))?(?:\s+correspondientes?)?/g, ' ').replace(/\balt\s+de\s+(?:las?\s+)?(?:imagen(?:es)?|fotos?)/g, ' ');
  const quitar = [...t.matchAll(/\b(?:quit|elimin|borr|sac|retir|remuev|remov|descart)[a-z]*\s+(?:(?:de|del|la|las|el|los|lo|un|una|esa|ese|esta|este|esas|esos|estas|estos|todas?|todos?|solo|tambien|que dice)\s+)*(\S+)/g)];
  if (quitar.some(([, que]) => !new RegExp(`^(?:${TEXTO}\\b|«t»)`).test(que))) return 'si';
  return /\b(?:fotos?|fotografias?|imagen(?:es)?|logos?|logotipos?|slider|carrusel|galerias?|portada|banner|fondo|video)\b/.test(t) ? 'tal_vez' : 'no';
}

/** null si el cambio se puede guardar, o lo que hay que corregirle a la IA. */
export function candadoFotos(antes, ahora, pedido, { declarado = false } = {}) {
  const { urls, menos } = fotosPerdidas(antes, ahora);
  if (!urls.length) return null;
  const p = permisoFotos(pedido);
  if (!menos && p !== 'no') return null; // se cambió una foto por otra, y el pedido hablaba de fotos
  if (p === 'si' || (p === 'tal_vez' && declarado)) return null;
  return `fotos que no se pidió quitar: tus ediciones quitan ${urls.length} foto${urls.length === 1 ? '' : 's'} de la página (${urls.slice(0, 6).map((u) => u.split('/').pop()).join(', ')}). Copia completas las etiquetas <img> (con su src y srcset) en "reemplazar", o usa pedazos más chicos que no las incluyan${p === 'tal_vez' ? '. Si el pedido sí pide quitar esas fotos, repite las ediciones con "quita_fotos": true' : ''}`;
}

const RE_FIGURA = /(<figure\b(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)(<\/figure>)/gi;
const RE_IMG = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
const clase = (tag) => (tag.match(/\sclass="([^"\s]*)/) || [])[1] || '';
const pie = (h) => (h.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i) || [])[1]?.trim() || null;
const figuras = (html) => { const g = new Map(); for (const m of html.matchAll(RE_FIGURA)) { const c = clase(m[1]); if (!g.has(c)) g.set(c, []); g.get(c).push(m); } return g; };

/**
 * Vuelve a poner en `ahora` las fotos que `original` tenía en cada <figure> y que ya no están, en su mismo lugar y sin tocar
 * nada más. Si el nombre del platillo cambió, su foto toma el nombre nuevo. → { html, puestas, faltan }
 */
export function restaurarFotos(original, ahora, { sinFrase = null } = {}) {
  const a = figuras(original), poner = [];
  let quedan = new Set(fotosPerdidas(original, ahora).urls);
  for (const [c, hoy] of figuras(ahora)) {
    const antes = a.get(c) || [];
    if (antes.length !== hoy.length) continue; // se quitó o agregó una tarjeta: no se adivina cuál es cuál
    hoy.forEach((f, k) => {
      if (/<img\b/i.test(f[2])) return;
      let imgs = (antes[k][2].match(RE_IMG) || []).filter((t) => imagenesEn(t).some((o) => quedan.has(claveUrl(o.src))));
      if (!imgs.length) return;
      const [p0, p1] = [pie(antes[k][2]), pie(f[2])];
      imgs = imgs.map((t) => {
        let x = p0 && p1 ? t.replace(/\salt="([^"]*)"/, (m, v) => (v.trim() === p0 ? ` alt="${p1.replace(/"/g, '&quot;')}"` : m)) : t;
        if (sinFrase) x = x.replace(/\salt="([^"]*)"/, (m, v) => ` alt="${v.split(sinFrase).join('').trim()}"`);
        return x;
      });
      poner.push([f.index + f[1].length, imgs.join('')]);
    });
  }
  let html = ahora;
  for (const [i, t] of poner.sort((x, y) => y[0] - x[0])) html = html.slice(0, i) + t + html.slice(i);
  return { html, puestas: poner.length, faltan: fotosPerdidas(original, html).urls };
}

/**
 * Una vez: regresa las fotos de una propuesta desde la copia de antes del primer cambio, y deja en el registro cualquier otra
 * propuesta con fotos de menos (esas no las toca). Guarda la versión sin fotos en `.sinfotos`. No la muestra ni la quita de
 * la página del negocio: eso lo decide la operadora.
 */
export async function regresarFotosUnaVez({ clave = 'regresar_fotos_dz35xs_23dic', folio = 'dz35xs', letra = 'AI', sinFrase = ' con salsa y vegetales', dir = null } = {}) {
  if (!pdb.activo()) return null;
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING clave`, [clave, new Date().toISOString()])).rows.length) return null;
  const L = (t) => console.log(`[fotos perdidas] ${t}`);
  const base = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  const leer = (f) => fs.readFile(f, 'utf8').catch(() => null);
  const ns = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  let hecho = null;
  for (const n of ns) for (const [k, o] of (n.opciones || []).entries()) {
    const archivo = path.join(base, n.token, `${o.letra}.html`);
    const [html, orig] = [await leer(archivo), await leer(`${archivo}.orig`)];
    if (!html || !orig) continue;
    const { urls, menos } = fotosPerdidas(orig, html);
    if (!menos) continue;
    L(`${n.folio}/${k + 1} (${o.letra}) ${n.nombre}: ${menos} fotos de menos [${urls.map((u) => u.split('/').pop()).join(' | ')}]`);
    if (n.folio !== folio || o.letra !== letra) continue;
    const ps = (await pdb.q(`SELECT id, creado, pedido, ediciones FROM prospeccion.pedidos_operadora WHERE folio = $1 AND numero = $2 AND resultado = 'aplicado' ORDER BY id`, [folio, k + 1]).catch(() => ({ rows: [] }))).rows;
    for (const p of ps) {
      const eds = Array.isArray(p.ediciones) ? p.ediciones : [];
      const van = eds.map((e) => fotosPerdidas(String(e.buscar || ''), String(e.reemplazar || '')).menos).reduce((x, y) => x + y, 0);
      L(`pedido #${p.id} ${new Date(p.creado).toISOString()} permiso ${permisoFotos(p.pedido)}, ${eds.length} ediciones, quitó ${van} fotos: ${String(p.pedido).slice(0, 220)}`);
    }
    // Si alguien pidió quitar fotos en esta propuesta, no se le regresan a ciegas.
    if (ps.some((p) => permisoFotos(p.pedido) === 'si')) { L(`${folio}/${k + 1}: hay un pedido de quitar algo; no la toco`); continue; }
    const r = restaurarFotos(orig, html, { sinFrase });
    if (!r.puestas) { L(`${folio}/${k + 1}: no encontré dónde ponerlas`); continue; }
    await fs.access(`${archivo}.sinfotos`).catch(() => fs.writeFile(`${archivo}.sinfotos`, html));
    await fs.writeFile(archivo, r.html);
    // "Deshacer" regresa a .prev: que tampoco se lleve las fotos.
    const prev = await leer(`${archivo}.prev`);
    if (prev) { const rp = restaurarFotos(orig, prev, { sinFrase }); if (rp.puestas) await fs.writeFile(`${archivo}.prev`, rp.html); }
    L(`${folio}/${k + 1}: regresé las fotos en ${r.puestas} lugares; faltan ${r.faltan.length}${r.faltan.length ? ` [${r.faltan.join(' | ')}]` : ''}`);
    hecho = { puestas: r.puestas, faltan: r.faltan };
  }
  L('listo');
  return hecho;
}
