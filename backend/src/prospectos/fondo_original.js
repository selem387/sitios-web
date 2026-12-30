// Fotos de productos con su fondo (30-dic-2026, Sebastián: "les estás quitando el fondo y se ve muy mal, ya no lo hagas, es más
// cambia las fotos recortadas por las originales en todas las propuestas ya hechas"). El generador ya no quita fondos
// (generador/materiales.js). Aquí se busca, para cada PNG "sinfondo-…" que salió en una propuesta, la foto de la que salió:
// - la foto del negocio, que quedó anotada en su análisis (contenido.url);
// - si era un producto sacado de un menú o volante, el recorte con fondo (prod-….jpg) que sigue guardado aunque su liga se
//   perdió: se reconoce comparando los píxeles del PNG con los de cada recorte;
// - si tampoco está, se vuelve a recortar de la imagen del menú, en el lugar donde cabe el PNG.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { imagenesEn, claveUrl, attr, exenta, rellenoFoto, palabraRelleno, esFotoDeFondo, conCssRelleno } from '../generador/imagenes_repetidas.js';

export const RE_PNG = /sinfondo-[\w-]+\.png/g;
export const nombresEn = (t) => [...new Set(String(t || '').match(RE_PNG) || [])];
const base = (u) => String(u || '').split(/[?#]/)[0].split('/').pop();
const respira = () => new Promise((r) => setImmediate(r));
const DIR_CHAT = () => path.join(config.dataDir, 'chat');
const urlDe = (nombre) => `${config.publicUrl}/chat/archivos/${nombre}`;

/* ---------------- ¿De qué foto salió este PNG? ---------------- */

const crudo = async (sharp, img, canales) => { const { data, info } = await (canales === 4 ? img.ensureAlpha() : img.flatten({ background: '#fff' }).removeAlpha()).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, c: info.channels }; };

/** Puntos opacos del PNG repartidos parejo (los del borde del recorte traen mezcla y no cuentan). Mira una rejilla, no cada punto. */
function puntos(p, max) {
  const out = [], paso = Math.max(1, Math.floor(Math.sqrt((p.w * p.h) / (max * 2.5))));
  for (let y = paso >> 1; y < p.h; y += paso) for (let x = paso >> 1; x < p.w; x += paso) if (p.d[(y * p.w + x) * p.c + 3] > 250) out.push([x, y]);
  return out.length > max ? out.filter((_, k) => k % Math.ceil(out.length / max) === 0) : out;
}
/** Diferencia media por color al poner el PNG en (ox, oy) sobre la foto. */
function diferencia(p, f, pts, ox, oy, tope = Infinity) {
  let s = 0; const n = pts.length * 3, max = tope * n;
  for (const [x, y] of pts) {
    const a = (y * p.w + x) * p.c, b = ((y + oy) * f.w + x + ox) * f.c;
    s += Math.abs(p.d[a] - f.d[b]) + Math.abs(p.d[a + 1] - f.d[b + 1]) + Math.abs(p.d[a + 2] - f.d[b + 2]);
    if (s > max) return Infinity;
  }
  return s / n;
}

/** Dónde cabe el PNG dentro de la foto. → {dif, x, y} (dif baja = es esa foto; 0 a 3 cuando salió de ella) o null si no cabe */
export async function dondeCabe(png, foto, { sharp = null, lado = 44 } = {}) {
  const S = sharp || (await import('sharp')).default;
  const [mp, mf] = [await S(png).metadata(), await S(foto).metadata()];
  if (mp.width > mf.width || mp.height > mf.height) return null;
  if (mf.width * mf.height > 40e6) return null; // no cargar en memoria una foto gigante
  const [mayor, mayorF] = [Math.max(mp.width, mp.height), Math.max(mf.width, mf.height)];
  const e = Math.min(1, lado / mayor, Math.max(260 / mayorF, 14 / mayor)); // una foto enorme no se compara punto por punto
  const chico = (b, m, c) => crudo(S, S(b).resize(Math.max(4, Math.round(m.width * e)), Math.max(4, Math.round(m.height * e)), { fit: 'fill' }), c);
  const [p1, f1] = [await chico(png, mp, 4), await chico(foto, mf, 3)];
  const pts1 = puntos(p1, 220);
  if (pts1.length < 12) return null;
  const lista = [];
  for (let y = 0; y <= Math.max(0, f1.h - p1.h); y++) {
    for (let x = 0; x <= Math.max(0, f1.w - p1.w); x++) { const d = diferencia(p1, f1, pts1, x, y, 40); if (d <= 40) lista.push([d, x, y]); }
    if (y % 8 === 7) await respira();
  }
  lista.sort((a, b) => a[0] - b[0]);
  if (!lista.length) return { dif: Infinity, peor: Infinity, x: 0, y: 0 };
  await respira();
  const [p, f] = [await crudo(S, S(png), 4), await crudo(S, S(foto), 3)];
  const pocos = puntos(p, 90), muchos = puntos(p, 1600), r = Math.ceil(1.6 / e), maxX = f.w - p.w, maxY = f.h - p.h;
  let mejor = { dif: Infinity, x: 0, y: 0 };
  for (const [, cx, cy] of lista.slice(0, 3)) {
    const [bx, by] = [Math.round(cx / e), Math.round(cy / e)];
    for (let y = Math.max(0, by - r); y <= Math.min(maxY, by + r); y++) {
      for (let x = Math.max(0, bx - r); x <= Math.min(maxX, bx + r); x++) { const d = diferencia(p, f, pocos, x, y, mejor.dif); if (d < mejor.dif) mejor = { dif: d, x, y }; }
      if (y % 16 === 0) await respira();
    }
    if (mejor.dif < 2) break;
  }
  // La zona que más difiere: dos vasos iguales con distinto letrero se parecen en promedio, pero no ahí.
  if (mejor.dif === Infinity) return { ...mejor, peor: Infinity };
  // Remate con más puntos: en un dibujo de colores planos varias posiciones empatan con pocos.
  const [mx, my] = [mejor.x, mejor.y]; mejor = { ...mejor, dif: Infinity };
  for (let y = Math.max(0, my - 3); y <= Math.min(maxY, my + 3); y++) for (let x = Math.max(0, mx - 3); x <= Math.min(maxX, mx + 3); x++) { const d = diferencia(p, f, muchos, x, y, mejor.dif); if (d < mejor.dif) mejor = { dif: d, x, y }; }
  let peor = 0; // dos rejillas, una corrida media zona: el letrero no se reparte entre cuatro
  for (const c of [0, 0.5]) {
    const zonas = new Map();
    for (const q of muchos) { const k = `${Math.floor((q[0] * 7) / p.w + c)},${Math.floor((q[1] * 7) / p.h + c)}`; if (!zonas.has(k)) zonas.set(k, []); zonas.get(k).push(q); }
    for (const z of zonas.values()) if (z.length >= 8) peor = Math.max(peor, diferencia(p, f, z, mejor.x, mejor.y));
  }
  return { ...mejor, peor };
}
export const ES_ESA = 14; // para la foto anotada en su análisis: basta comprobar que no es otra (guardada otra vez, cambia un poco el color)
const SEGURO = 3, ZONA = 12; // para una que se busca: en la imagen de donde salió da 0 a 3 y ninguna zona pasa de 12
const VENTANA = [-220e3, 3e3]; // el recorte con fondo se guardaba justo antes de mandarlo a quitarle el fondo (150 s de tope)

/** El programa que quitaba el fondo dejó muchas fotos a medio borrar: casi nada opaco y el resto translúcido (así se veían de mal).
 * Para compararlas, lo translúcido cuenta como sólido, con su color tal cual y con el color recuperado (si se guardó oscurecido).
 * → versiones del PNG por comparar; la misma si ya trae bastante opaco. */
export async function versiones(sharp, png) {
  const { data: d, info: i } = await sharp(png).ensureAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const n = i.width * i.height; let opacos = 0, algo = 0, medio = 0;
  for (let k = 3; k < d.length; k += 4) { if (d[k] > 250) opacos++; if (d[k] > 40) algo++; if (d[k] > 110) medio++; }
  await respira();
  if (opacos > n * 0.02 && opacos > algo * 0.25) return [png];
  const tope = medio > n * 0.05 ? 110 : 40, tal = Buffer.from(d), color = Buffer.from(d);
  for (let k = 0; k < d.length; k += 4) {
    const a = d[k + 3], si = a > tope ? 255 : 0;
    tal[k + 3] = color[k + 3] = si;
    if (si && a < 255) for (let c = 0; c < 3; c++) color[k + c] = Math.min(255, Math.round((d[k + c] * 255) / a));
  }
  const hacer = (b) => sharp(b, { raw: { width: i.width, height: i.height, channels: 4 } }).png({ compressionLevel: 1 }).toBuffer();
  return [await hacer(tal), await hacer(color)];
}

/** Cuánto varía el color de lo que quedó en el PNG: un vaso blanco liso cabe en cualquier foto blanca y no prueba nada. */
async function textura(sharp, png) {
  const p = await crudo(sharp, sharp(png).resize(120, 120, { fit: 'inside', withoutEnlargement: true }), 4), v = puntos(p, 500).map(([x, y]) => { const a = (y * p.w + x) * p.c; return (p.d[a] + p.d[a + 1] + p.d[a + 2]) / 3; });
  const m = v.reduce((x, y) => x + y, 0) / (v.length || 1);
  return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / (v.length || 1));
}

/** La foto como se ve: las del celular vienen giradas en sus datos y los recortes se hacían ya derechos. */
const derecha = async (sharp, b) => (b && (await sharp(b).metadata().catch(() => ({}))).orientation > 1 ? sharp(b).rotate().jpeg({ quality: 95 }).toBuffer() : b);

/** Todos los PNG con la foto de la que salieron. assets: filas con {id, entrevista_id, url, analisis}; deQuienes(nombre) = entrevistas en
 * cuyas páginas sale. Solo se buscan en fotos y menús de ese negocio, o en el recorte guardado segundos antes que el PNG.
 * → Map nombre → {url, ancho, alto, como, dif} o {falta} */
export async function mapaDeFotos(nombres, assets, { dir = DIR_CHAT(), decir = () => {}, guardar = null, yaSe = new Map(), alHallar = async () => {}, deQuienes = () => [] } = {}) {
  const sharp = (await import('sharp')).default;
  const leer = (n) => fs.readFile(path.join(dir, n)).catch(() => null);
  const mapa = new Map(), dueno = new Map(), deEntrevista = new Map();
  for (const a of assets) {
    if (!deEntrevista.has(a.entrevista_id)) deEntrevista.set(a.entrevista_id, []);
    deEntrevista.get(a.entrevista_id).push(a);
    const an = a.analisis || {}, sf = an.sin_fondo?.url || (typeof an.sin_fondo === 'string' ? an.sin_fondo : null);
    if (sf) dueno.set(base(sf), { a, foto: an.contenido?.url || a.url });
    for (const p of an.productos || []) if (/sinfondo-/.test(p?.url || '')) dueno.set(base(p.url), { a });
  }
  const recortes = [];
  for (const f of await fs.readdir(dir).catch(() => [])) if (/^prod-.*\.jpg$/.test(f)) { const st = await fs.stat(path.join(dir, f)).catch(() => null); if (st) recortes.push({ f, t: st.mtimeMs }); }
  const nuestra = (u) => (/\/chat\/archivos\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(u || '') && !/sinfondo-/.test(u) ? base(u) : null);
  let van = 0;
  const buscar = async (n) => {
    const png = await leer(n), q = dueno.get(n), m = png && await sharp(png).metadata().catch(() => null);
    if (!m) { mapa.set(n, { falta: png ? 'el PNG está dañado' : 'el PNG ya no está en el disco' }); return; }
    const t = (await fs.stat(path.join(dir, n))).mtimeMs, vs = await versiones(sharp, png), liso = await textura(sharp, vs.at(-1)) < 9;
    const probar = async (nombre) => { 
      const b = await derecha(sharp, await leer(nombre)); let r = null;
      for (const v of b ? vs : []) { const x = await dondeCabe(v, b, { sharp }).catch(() => null); await respira(); if (x && (!r || x.dif < r.dif)) r = x; }
      return r ? { b, r } : null;
    };
    const poner = async (nombre, como, r) => { const x = await sharp(path.join(dir, nombre)).metadata(), g = x.orientation >= 5; mapa.set(n, { url: urlDe(nombre), ancho: g ? x.height : x.width, alto: g ? x.width : x.height, como, dif: +r.dif.toFixed(2), peor: +r.peor.toFixed(1) }); };
    let mejor = null; const probadas = [];
    const ver = async (nombre, a, tope) => { const x = nombre && await probar(nombre); if (!x) return null; probadas.push({ ...x, nombre, a }); if (!mejor || x.r.dif < mejor.dif) mejor = { f: nombre, dif: x.r.dif, peor: x.r.peor }; return x.r.dif < tope && (tope === ES_ESA || x.r.peor < ZONA) ? { ...x, nombre, a } : null; };
    // 1) La foto anotada en su análisis.
    if (q?.foto) { const x = await ver(nuestra(q.foto), q.a, ES_ESA) || await ver(nuestra(q.a.url), q.a, ES_ESA); if (x) { await poner(x.nombre, 'foto', x.r); return; } }
    // 2) El recorte con fondo guardado segundos antes: los mismos píxeles.
    let hallado = null;
    for (const c of recortes.filter((x) => x.t - t > VENTANA[0] && x.t - t < VENTANA[1]).sort((a, b) => b.t - a.t)) { const x = await ver(c.f, null, SEGURO); if (x && (!hallado || x.r.dif < hallado.r.dif)) hallado = x; }
    if (hallado && !liso) { await poner(hallado.nombre, 'recorte', hallado.r); return; }
    // 3) Las imágenes de ese negocio, primero la de su análisis y sus menús. Si es una foto, va completa; si es un menú o volante, se vuelve a recortar de ahí con su fondo.
    const suyos = [...new Set([q?.a, ...[...new Set([q?.a.entrevista_id, ...deQuienes(n)])].flatMap((e) => deEntrevista.get(e) || []).sort((a, b) => /^foto/.test(a.analisis?.tipo || '') - /^foto/.test(b.analisis?.tipo || ''))].filter(Boolean))];
    let x = null; const vistos = new Set();
    for (const a of suyos) { for (const f of [nuestra(a.url), nuestra(a.analisis?.contenido?.url)]) { if (!f || vistos.has(f)) continue; vistos.add(f); const y = await ver(f, a, liso ? 1.5 : SEGURO); if (y && (!x || y.r.dif + y.r.peor / 5 < x.r.dif + x.r.peor / 5)) x = y; } if (x?.r.dif < 0.3 && x.r.peor < 2) break; }
    // 4) La misma foto guardada otra vez cambia de color parejo en todas sus zonas (un letrero distinto cambia solo una), y ninguna otra se le acerca.
    if (!x && !liso) {
      const [p1, p2] = probadas.filter((y) => y.r.dif < Infinity).sort((a, b) => a.r.dif - b.r.dif);
      if (p1 && p1.r.dif < 13 && p1.r.peor < 2.6 * p1.r.dif && (!p2 || p2.r.dif > 2 * p1.r.dif)) x = p1;
    }
    if (x) {
      if (!x.a || /^foto/.test(x.a.analisis?.tipo || '')) await poner(x.nombre, 'foto', x.r);
      else if (guardar) {
        const M = await sharp(x.b).metadata(), g = Math.round(Math.max(m.width, m.height) * 0.04), left = Math.max(0, x.r.x - g), top = Math.max(0, x.r.y - g);
        mapa.set(n, { ...await guardar(sharp(x.b).extract({ left, top, width: Math.min(M.width - left, m.width + 2 * g), height: Math.min(M.height - top, m.height + 2 * g) })), como: 'recortado otra vez del menú', dif: +x.r.dif.toFixed(2), peor: +x.r.peor.toFixed(1) });
      } else await poner(x.nombre, 'está en su menú', x.r);
      return;
    }
    mapa.set(n, { falta: `no encontré su foto (${suyos.length} imágenes del negocio${liso ? ', PNG liso' : ''}; la más parecida: ${mejor ? `${mejor.f} ${mejor.dif.toFixed(1)}/${mejor.peor.toFixed(0)}` : 'ninguna'})` });
  };
  for (const n of nombres) {
    if (yaSe.has(n)) { mapa.set(n, yaSe.get(n)); continue; }
    if (++van % 25 === 0) { await alHallar(mapa); decir(`van ${van} fotos buscadas de ${nombres.length}`); }
    try { await buscar(n); } catch (e) { mapa.set(n, { falta: `no se pudo leer (${String(e.message).slice(0, 80)})` }); }
  }
  return mapa;
}

/** Dónde queda el producto dentro de su foto (0 a 1): el centro de lo que el recorte había dejado visible. Sirve para que la tarjeta,
 * que corta los lados, no deje fuera el platillo. */
async function centroDe(sharp, png, foto) {
  if (!png || !foto) return null;
  let r = null; for (const v of await versiones(sharp, png)) { const x = await dondeCabe(v, foto, { sharp }).catch(() => null); if (x && (!r || x.dif < r.dif)) r = x; }
  if (!r || r.dif > ES_ESA) return null;
  const { data: d, info: i } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), M = await sharp(foto).metadata();
  let t = 0, sx = 0, sy = 0;
  for (let y = 0; y < i.height; y += 4) for (let x = 0; x < i.width; x += 4) { const a = d[(y * i.width + x) * 4 + 3]; if (a > 40) { t += a; sx += a * x; sy += a * y; } }
  return t ? [+((r.x + sx / t) / M.width).toFixed(3), +((r.y + sy / t) / M.height).toFixed(3)] : null;
}

/** De qué imagen del negocio y de qué parte de ella es cada foto hallada (m.de), para no poner dos veces el mismo pedazo y poder
 * abrir el encuadre. deQuienes como en mapaDeFotos. */
export async function ubicar(mapa, assets, { dir = DIR_CHAT(), deQuienes = () => [], decir = () => {} } = {}) {
  const sharp = (await import('sharp')).default, leer = (n) => fs.readFile(path.join(dir, n)).catch(() => null);
  let van = 0;
  for (const [n, m] of mapa) {
    if (!m.url) continue;
    if (++van % 50 === 0) decir(`van ${van} fotos ubicadas`);
    if (m.centro === undefined) m.centro = await centroDe(sharp, await leer(n), await derecha(sharp, await leer(base(m.url)))).catch(() => null);
    if (m.de) continue;
    const f = base(m.url), entera = assets.find((a) => [a.url, a.analisis?.contenido?.url].some((u) => u && base(u) === f));
    if (entera) { m.de = { id: entera.id, tipo: entera.analisis?.tipo, x: 0, y: 0, w: 1, h: 1 }; continue; }
    const suya = assets.find((a) => (a.analisis?.productos || []).some((p) => [n, f].includes(base(p?.url)))), q = new Set(deQuienes(n));
    const chica = await leer(f);
    if (!chica) continue;
    for (const a of [suya, ...assets.filter((x) => x !== suya && q.has(x.entrevista_id))].filter(Boolean)) {
      const nombre = base(a.url), b = /^[\w-]+\.(?:jpe?g|png|webp)$/i.test(nombre) ? await derecha(sharp, await leer(nombre)) : null;
      const r = b && await dondeCabe(chica, b, { sharp }).catch(() => null); await respira();
      if (!r || r.dif > 4.5) continue;
      const M = await sharp(b).metadata();
      m.de = { id: a.id, f: nombre, tipo: a.analisis?.tipo, x: r.x / M.width, y: r.y / M.height, w: m.ancho / M.width, h: m.alto / M.height };
      break;
    }
  }
}
/** Cuánto comparten dos pedazos de la misma imagen (0 nada, 1 el mismo). */
export function comparten(a, b) {
  if (!a || !b || a.id !== b.id) return 0;
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w <= 0 || h <= 0 ? 0 : (w * h) / (a.w * a.h + b.w * b.h - w * h);
}
/** ¿Se ven como la misma foto? Un acercamiento a un platillo de una foto de la mesa no lo es; dos recortes del mismo platillo, sí. */
const entera = (z) => z.w * z.h > 0.97;
export const casiIgual = (a, b) => !!a && !!b && comparten(a, b) > (entera(a) || entera(b) ? 0.6 : 0.5);
/** El mismo producto con el encuadre abierto (más de lo que lo rodea en la foto): para los que el recorte dejó mal cortados. */
export async function abrir(m, { dir = DIR_CHAT(), guardar, veces = 1.7 } = {}) {
  if (!m.de?.f || m.de.w * m.de.h > 0.85) return null;
  const sharp = (await import('sharp')).default, b = await derecha(sharp, await fs.readFile(path.join(dir, m.de.f)).catch(() => null));
  if (!b) return null;
  const M = await sharp(b).metadata(), { x, y, w, h } = m.de, W = Math.min(1, w * veces), H = Math.min(1, h * veces);
  const X = Math.min(1 - W, Math.max(0, x + w / 2 - W / 2)), Y = Math.min(1 - H, Math.max(0, y + h / 2 - H / 2));
  const left = Math.round(X * M.width), top = Math.round(Y * M.height);
  return { ...await guardar(sharp(b).extract({ left, top, width: Math.min(M.width - left, Math.round(W * M.width)), height: Math.min(M.height - top, Math.round(H * M.height)) })), de: { ...m.de, x: X, y: Y, w: W, h: H }, centro: m.centro ? [(x + m.centro[0] * w - X) / W, (y + m.centro[1] * h - Y) / H] : null };
}

/** Solo un pedazo [x, y, ancho, alto] de la foto hallada. */
export async function cortar(m, [x, y, w, h], { dir = DIR_CHAT(), guardar }) {
  const sharp = (await import('sharp')).default, b = await fs.readFile(path.join(dir, base(m.url))), M = await sharp(b).metadata();
  const g = await guardar(sharp(b).extract({ left: Math.round(x * M.width), top: Math.round(y * M.height), width: Math.floor(w * M.width), height: Math.floor(h * M.height) }));
  return { ...g, pedido: [x, y, w, h], centro: null, de: m.de && { ...m.de, x: m.de.x + x * m.de.w, y: m.de.y + y * m.de.h, w: w * m.de.w, h: h * m.de.h } };
}

/* ---------------- Cambia el PNG por su foto en una página ---------------- */

const SILUETA = /^(?:ca-rec|eg-rec|mfoto-rec)$/; // en el <img>: estilos de "recorte flotando" de cada plantilla
const SILUETA_PADRE = /^(?:recorte|es-recorte)$/; // en su <figure>
const conAttr = (tag, k, v) => { const re = new RegExp(`\\s${k}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, 'i'); return re.test(tag) ? tag.replace(re, () => ` ${k}="${v}"`) : tag.replace(/\s*\/?>$/, (f) => ` ${k}="${v}"${f}`); };
const sinClases = (tag, re) => tag.replace(/\sclass="([^"]*)"/i, (_, c) => { const q = c.split(/\s+/).filter((x) => x && !re.test(x)).join(' '); return q ? ` class="${q}"` : ''; });
const conEstilo = (tag, css) => { const st = attr(tag.replace(/^<img/i, '<x'), 'style') || ''; return /object-position/i.test(st) ? tag : conAttr(tag, 'style', `${st}${st && !/;\s*$/.test(st) ? ';' : ''}${css}`.replace(/"/g, '&quot;')); };
/** La tarjeta corta lo que sobra de la foto: que se quede con el lado donde está el platillo. */
const lado = (c) => `${Math.round(100 * Math.min(1, Math.max(0, 0.5 + (c - 0.5) * 1.8)))}%`;
const encuadre = (c) => (c && c.some((x) => Math.abs(x - 0.5) > 0.06) ? `object-position:${lado(c[0])} ${lado(c[1])}` : '');
export const MARCA = 'data-con-fondo';
const CSS_ID = 'con-fondo-css';
// Donde la plantilla dejaba flotar la silueta, la foto completa va con su marco: llena el espacio, sin sombra de silueta.
const CSS = `<style id="${CSS_ID}">:is(.vasos,.trio,.circulo,.vis1,.fc-esc-prod) img[${MARCA}]{filter:none!important}`
  + `:is(.vasos,.trio,.circulo) img[${MARCA}]{aspect-ratio:3/4;object-fit:cover!important;border-radius:16px}.vis1 img[${MARCA}]{object-fit:cover!important;border-radius:18px}`
  + `.fc-esc-prod img[${MARCA}]{object-fit:cover!important;border-radius:18px}figure.fp-pf:not(.recorte)+.fp-aro{display:none}`
  + `.on-tira figure>img[${MARCA}]{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;object-fit:cover!important}</style>`;
const TARJETA = new Set(['figure', 'li', 'article', 'a', 'div', 'span', 'picture']);
const texto = (h) => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const llano = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const escA = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sinEsc = (t) => String(t).replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** ¿La foto lleva al lado el nombre de lo que enseña (pie, tarjeta de platillo, renglón del menú)? */
function conNombre(s, o) {
  for (const a of o.ancestros.slice(-4).reverse()) {
    if (!TARJETA.has(a.name) || a.end == null) return false;
    const dentro = s.slice(a.start, a.end);
    if ((dentro.match(/<img\b/gi) || []).length !== 1 || /<(?:section|main|h1)\b/i.test(dentro)) return false;
    const t = texto(dentro); if (t) return t.length <= 220;
  }
  return false;
}

/**
 * Cambia en el HTML cada PNG sin fondo por la foto de la que salió, en su mismo lugar; textos y lo demás quedan igual.
 * Ninguna foto se repite: si la original (o casi el mismo pedazo de ella) ya salía en la página, se queda donde estaba, o en el primer
 * platillo que la nombra; en el otro lugar va otra foto del negocio que no salga (si no nombra un platillo) o el relleno "Aquí va una foto de tu…". Solo cambian los lugares que tenían un PNG.
 * → { html, cambiadas, repetidas:[nombre], faltan:[nombre] }
 */
export function conFondoOriginal(html, mapa, { libres = [], misma = (a, b) => a === b, negocio = null } = {}) {
  let s = String(html || '');
  const es = (n) => /^sinfondo-.*\.png$/.test(n), tiene = (n) => !!mapa.get(n)?.url;
  const todos = nombresEn(s), faltan = todos.filter((n) => !tiene(n));
  if (faltan.length === todos.length) return { html: s, cambiadas: 0, repetidas: [], faltan };
  const lugares = imagenesEn(s).map((o) => { const crudo = base(claveUrl(o.src)), png = es(crudo) && tiene(crudo); return { o, crudo, png, final: png ? base(mapa.get(crudo).url) : crudo, cuenta: !exenta(o) }; });
  for (const l of lugares) l.nombre = l.png && l.o.tipo === 'img' && conNombre(s, l.o);
  // Un lugar de adorno (portada, cierre) que no nombra el platillo puede llevar cualquier otra foto del negocio que no salga ya.
  const nombrada = (l) => { if (l.nombre) return true; const t = llano(attr(s.slice(l.o.el.start, l.o.el.openEnd).replace(/^<img/i, '<x'), 'alt') || ''), sec = [...l.o.ancestros].reverse().find((a) => /^(?:section|header|footer)$/.test(a.name) && a.end != null); return !!t && !!sec && llano(texto(s.slice(sec.start, sec.end))).includes(t); };
  // Si no queda ninguna libre, la portada toma una de la galería (la de forma más parecida) y el relleno va en la galería, no en la portada (Impala CG).
  const deImg = (l, a) => attr(s.slice(l.o.el.start, l.o.el.openEnd).replace(/^<img/i, '<x'), a) || '';
  const deGaleria = (l) => {
    const van = lugares.filter((k) => !k.png && k.cuenta && !k.relleno && k.o.tipo === 'img' && !es(k.crudo) && k.o.el.start > l.o.el.start && !nombrada(k)
      && k.o.ancestros.some((a) => a.end != null && !/^(?:main|body|html)$/.test(a.name) && !(a.start < l.o.el.start && a.end > l.o.el.start) && lugares.filter((x) => x.cuenta && x.o.tipo === 'img' && x.o.el.start > a.start && x.o.el.start < a.end).length >= 8));
    const m = mapa.get(l.crudo), forma = (a, b) => (+a && +b ? Math.log(a / b) : 0), quiere = forma(m.ancho, m.alto) || forma(deImg(l, 'width'), deImg(l, 'height')), lejos = (k) => Math.abs(forma(deImg(k, 'width'), deImg(k, 'height')) - quiere);
    return van.reverse().sort((a, b) => lejos(a) - lejos(b))[0];
  };
  // Ni otra toma de algo que ya sale (Kadus: la bebida con dona de oso, por cuarta vez): se sabe por su descripción.
  const palabras = (t) => new Set(llano(t).split(' ').filter((p) => p.length > 2 && !/^(?:con|sin|una|uno|del|los|las|sobre|para|por|fondo|servid[oa]s?)$/.test(p)));
  const otraToma = (x, l) => { const a = palabras(x.alt || ''); return lugares.some((k) => { if (k === l || !k.cuenta || k.o.tipo !== 'img') return false; const b = palabras(deImg(k, 'alt')), n = [...b].filter((p) => a.has(p)).length; return n >= 3 && n / Math.min(a.size, b.size) >= 0.75; }); };
  const repetidas = [], quedan = [], turno = (l) => (!l.png ? 0 : l.o.tipo !== 'img' ? 1 : l.nombre ? 2 : 3);
  for (const l of lugares) if (l.png && mapa.get(l.crudo).relleno && l.o.tipo === 'img') { if (nombrada(l)) l.relleno = true; else l.otra = true; } // no tiene un encuadre que sirva
  // Se acomodan por turno: lo que no era PNG no se toca, luego los platillos con nombre. Cada una se compara con todas las que ya quedaron.
  for (const l of lugares.filter((x) => x.cuenta && !x.relleno).sort((a, b) => turno(a) - turno(b))) {
    const choca = (f) => quedan.some((k) => misma(k.final, f));
    if (l.png && (l.otra || (!quedan.some((k) => k.crudo === l.crudo && k.final === l.final) && choca(l.final)))) { // la que ya salía dos veces con el mismo archivo no es de este cambio
      const cerrada = l.otra ? null : mapa.get(l.crudo).sinAbrir; // con el encuadre abierto se parece a otra: con el suyo no
      if (cerrada && !choca(base(cerrada.url))) { l.usa = cerrada; l.final = base(cerrada.url); }
      else {
        const f = l.o.tipo === 'img' && !nombrada(l) && libres.find((x) => !choca(base(x.url)) && !otraToma(x, l) && !lugares.some((k) => k !== l && k.cuenta && misma(k.final, base(x.url))));
        if (f) { l.usa = f; l.final = base(f.url); quedan.push(l); continue; }
        const g = l.o.tipo === 'img' && !nombrada(l) && deGaleria(l);
        if (g) { g.relleno = true; l.usa = { url: claveUrl(g.o.src), alt: sinEsc(deImg(g, 'alt')), ancho: deImg(g, 'width'), alto: deImg(g, 'height') }; l.final = g.crudo; quedan.push(l); continue; }
        repetidas.push(l.crudo); if (l.o.tipo === 'img') { l.relleno = true; continue; }
      }
    }
    quedan.push(l);
  }
  const cambios = new Map();
  const poner = (tag, de, f) => tag.replace(/(?:(?:https?:)?\/\/|(?:\.\.)?\/chat\/)[^\s"',()&;]+/g, (u) => (base(u) === de ? f.url + (u.match(/\?w=\d+/) || [''])[0] : u));
  for (const l of lugares) {
    if (!l.png) {
      if (l.relleno) cambios.set(l.o.el.start, [l.o.el.openEnd, rellenoFoto(s.slice(l.o.el.start, l.o.el.openEnd), palabraRelleno(s, l.o.el.start, negocio))]);
      continue;
    }
    const { o } = l, m = l.usa || mapa.get(l.crudo);
    let tag = cambios.get(o.el.start)?.[1] || s.slice(o.el.start, o.el.openEnd);
    tag = poner(tag, l.crudo, m);
    if (o.tipo === 'img') {
      tag = sinClases(tag, SILUETA); if (!l.relleno) tag = conAttr(tag, MARCA, '1');
      if (m.alt) tag = conAttr(tag, 'alt', escA(m.alt));
      if (m.ancho && m.alto && /\swidth=/i.test(tag)) tag = conAttr(conAttr(tag, 'width', m.ancho), 'height', m.alto);
      if (!l.relleno && encuadre(m.centro)) tag = conEstilo(tag, encuadre(m.centro));
      if (l.relleno) tag = rellenoFoto(tag, palabraRelleno(s, o.el.start, negocio), { fondo: esFotoDeFondo(s, tag) });
    }
    cambios.set(o.el.start, [o.el.openEnd, tag]);
    for (const a of o.ancestros.slice(-2)) {
      const c = (attr(a.attrs, 'class') || '').split(/\s+/);
      if (!(c.some((x) => SILUETA_PADRE.test(x)) || (c.includes('ph') && !c.includes('foto')))) continue;
      const t = cambios.get(a.start)?.[1] || s.slice(a.start, a.openEnd);
      cambios.set(a.start, [a.openEnd, c.includes('ph') ? conAttr(t, 'class', [...c, 'foto'].join(' ')) : sinClases(t, SILUETA_PADRE)]);
    }
  }
  for (const [a, [b, t]] of [...cambios].sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + t + s.slice(b);
  // Las demás menciones (precarga de la portada, datos de la página, visor en grande).
  s = s.replace(/https?:\\?\/\\?\/[\w.:-]+(?:\\?\/[\w.~%-]+)*?\\?\/(sinfondo-[\w-]+\.png)/g, (u, n) => { const f = lugares.find((l) => l.usa && l.crudo === n)?.usa || mapa.get(n); return f?.url ? (u.includes('\\/') ? f.url.replace(/\//g, '\\/') : f.url) : u; });
  if (s.includes('class="foto-pendiente"')) s = conCssRelleno(s);
  if (!s.includes(`id="${CSS_ID}"`)) s = /<\/head>/i.test(s) ? s.replace(/<\/head>/i, (x) => CSS + x) : CSS + s;
  const raras = nombresEn(s).filter((n) => !faltan.includes(n)); // una liga escrita de otro modo
  return { html: s, cambiadas: todos.length - faltan.length - raras.length, repetidas, faltan: [...faltan, ...raras] };
}

/* ---------------- Las propuestas ya hechas ---------------- */

const DIR_RESPALDO = () => path.join(config.dataDir, 'respaldos', 'fondo_original_30dic');
const existe = (f) => fs.access(f).then(() => true, () => false);
/** De un golpe: un despliegue a medias nunca deja un archivo cortado. */
const temporal = (f) => `${f}.${process.pid}${Math.random().toString(36).slice(2, 8)}.tmp30`;
async function escribir(f, datos) { const t = temporal(f); await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(t, datos); await fs.rename(t, f); }
const leerJSON = async (f) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return []; } };
const ENSAYO = 'F30', HOJAS = 'F30hojas30dic';
/** Las que un revisor vio mal encuadradas, comparando recorte, encuadre abierto y foto entera: 'amplia' (encuadre abierto), 'entera'
 * (la foto completa) o 'relleno' (la imagen no enseña ese producto). */
export const ELEGIDAS = Object.fromEntries(Object.entries({
  amplia: 'eGW9fx8ASmaY gVULaKlCKPCj 8HcBxtTdojeM DqWnuryhI-TT eQMr6kOzjVW5 SNNxCftVr1yL mbfMjgIqvC5l yFu-R764bZ2g Zb6T9-QA8Zip vjlvrtyVp6BJ OIg785gvd98e -B6tr2lXzIQa gxwYmrVhgdxd',
  entera: 'YwDye-EKLUTN',
  relleno: 'XpUbb2j-gRLv 6MvLnXw-n-3H noSNlF2wjtyk tHEJfL-Yf6RR epjeeDFasceW 4RNuqdaPBmIN TzFR0JVU38ru zQRstWzbadsw yYgnewu3IYwg ZJyGnYUVqtee',
}).flatMap(([e, l]) => l.split(' ').map((n) => [`sinfondo-${n}.png`, e])));
// Solo un pedazo [x, y, ancho, alto] de la foto: las chicas impresas en un menú, con su texto debajo.
Object.assign(ELEGIDAS, { 'sinfondo-GNf4JX3uQj1z.png': [0.03, 0.02, 0.69, 0.49], 'sinfondo-oLJRDyGd0wLH.png': [0.05, 0, 0.92, 0.51], 'sinfondo-kGEAAKWfVYH-.png': [0.04, 0.03, 0.72, 0.47], 'sinfondo-6SH8iC6BnjtR.png': [0.05, 0, 0.69, 0.51],
  'sinfondo-ZMVYSEBY2NCw.png': [0.02, 0, 0.7, 0.62] }); // y el vaso con su dona, sin la tabla vacía
export function conEleccion(m, e, assets = []) {
  if (!m.url || !e) return m;
  if (e === 'relleno') return { ...m, relleno: true };
  if (Array.isArray(e)) return m.corte?.url ? { ...m, ...m.corte } : m;
  if (e === 'amplia' && m.amplia?.url) return { ...m, ...m.amplia, sinAbrir: m };
  const c = e === 'entera' && assets.find((a) => a.id === m.de?.id)?.analisis?.contenido;
  return c?.url ? { ...m, url: c.url, ancho: c.ancho, alto: c.alto, de: { ...m.de, x: 0, y: 0, w: 1, h: 1 }, centro: null } : m;
}
const esEnsayo = (t, todos) => t === HOJAS || (t.startsWith(ENSAYO) && todos.includes(t.slice(ENSAYO.length)));

export async function propuestasConPng(dir) {
  const out = [];
  const todos = await fs.readdir(dir).catch(() => []);
  for (const token of todos) if (!esEnsayo(token, todos)) for (const f of await fs.readdir(path.join(dir, token)).catch(() => [])) {
    if (!/^[A-Z]{1,2}\d?\.html/.test(f) || /\.tmp30$/.test(f)) continue;
    const ruta = path.join(dir, token, f), nombres = nombresEn(await fs.readFile(ruta, 'utf8').catch(() => ''));
    if (nombres.length) out.push({ token, archivo: f, ruta, nombres });
    await respira();
  }
  return out;
}

/** Análisis de una foto sin recortes: el producto suelto vuelve a su foto completa y lo sacado del menú a su recorte con fondo. Lo que no se encontró se queda fuera. */
export function analisisConFondo(an, mapa) {
  const nuevo = { ...an };
  if (an.sin_fondo) { delete nuevo.sin_fondo; nuevo.aislable = false; }
  if (Array.isArray(an.productos)) nuevo.productos = an.productos.flatMap((p) => {
    if (!/sinfondo-/.test(p?.url || '')) return [p];
    const m = mapa.get(base(p.url));
    if (!m?.url || m.relleno) return [];
    const { sin_fondo: _, ...resto } = p;
    return [{ ...resto, url: m.url, ancho: m.ancho, alto: m.alto }];
  });
  return nuevo;
}

/** Cambia los archivos de las propuestas y las copias con las que trabaja el editor (.prev, .orig…), guardando antes cómo estaban.
 * Conserva la fecha del archivo, que es como se sabe si tiene cambios pedidos (2 ms más, para que se rehaga su miniatura). Si
 * alguien lo edita justo entonces, se vuelve a leer y no se pierde su cambio. */
export async function cambiarPaginas(dir, mapa, { respaldo = DIR_RESPALDO(), opciones = async () => ({}), decir = () => {} } = {}) {
  const r = { paginas: 0, cambiadas: 0, sinPoder: [], repetidas: [], errores: [] };
  for (const p of await propuestasConPng(dir)) {
    r.paginas++;
    // Un archivo que falle (lo borraron, el disco) no detiene a los demás.
    try {
      for (let vuelta = 0; vuelta < 4; vuelta++) {
        const html = await fs.readFile(p.ruta, 'utf8').catch(() => null), st = await fs.stat(p.ruta).catch(() => null);
        if (html == null || !st) break; // lo borraron mientras tanto
        const x = conFondoOriginal(html, mapa, await opciones(p.token));
        if (x.html !== html) {
          const t = temporal(p.ruta), copia = path.join(respaldo, 'propuestas', p.token, p.archivo);
          try {
            await fs.writeFile(t, x.html);
            await fs.utimes(t, st.atimeMs / 1000, (st.mtimeMs + 2) / 1000);
            if (await fs.readFile(p.ruta, 'utf8').catch(() => null) !== html) { await fs.rm(t, { force: true }); continue; }
            if (!(await existe(copia))) await escribir(copia, html); // ya se vio dos veces igual: no es una página a medio guardar
            await fs.rename(t, p.ruta);
          } catch (e) { await fs.rm(t, { force: true }).catch(() => {}); throw e; }
          r.cambiadas++;
          decir(`${p.token}/${p.archivo}: ${x.cambiadas} fotos con su fondo${x.repetidas.length ? `, ${x.repetidas.length} repetidas resueltas` : ''}${x.faltan.length ? `, ${x.faltan.length} sin original` : ''}`);
        }
        if (x.faltan.length) r.sinPoder.push(`${p.token}/${p.archivo}: ${x.faltan.join(', ')}`);
        if (x.repetidas.length) r.repetidas.push(`${p.token}/${p.archivo}: ${x.repetidas.join(', ')}`);
        break;
      }
    } catch (e) { r.errores.push(`${p.token}/${p.archivo}: ${e.message}`); }
    await respira();
  }
  return r;
}

/** Deja las propuestas como estaban antes del cambio (todas, o solo las de `token`). No corre sola: es para deshacerlo si hace falta. */
export async function restaurar(dir, { respaldo = DIR_RESPALDO(), token = null } = {}) {
  let n = 0;
  for (const t of token ? [token] : await fs.readdir(path.join(respaldo, 'propuestas')).catch(() => [])) for (const f of await fs.readdir(path.join(respaldo, 'propuestas', t)).catch(() => [])) {
    if (!(await existe(path.join(dir, t)))) continue;
    await escribir(path.join(dir, t, f), await fs.readFile(path.join(respaldo, 'propuestas', t, f))); n++;
  }
  return n;
}

const L = (t) => console.log(`[fondo original] ${t}`);
const marcada = async (clave) => (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length > 0;
const marcar = (clave) => pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);

/** Lo que comparten el ensayo y el cambio: páginas con PNG, de quién es cada una y de qué foto salió cada PNG (se guarda para no buscar dos veces). */
async function preparar({ dir, dirChat, respaldo }) {
  await fs.mkdir(respaldo, { recursive: true });
  const vivos = new Set((await edb.q(`SELECT entrevista_id FROM sitios_vivos`)).rows.map((r) => r.entrevista_id));
  const assets = (await edb.q(`SELECT id, entrevista_id, clave, url, tipo, usar, origen, analisis FROM assets WHERE analisis IS NOT NULL ORDER BY id`)).rows;
  const conSf = assets.filter((a) => /sinfondo-/.test(JSON.stringify(a.analisis)));
  const paginas = await propuestasConPng(dir);
  const deToken = new Map((await edb.q(`SELECT id, brief#>>'{marca,propuestas,token}' AS token FROM entrevistas WHERE brief#>>'{marca,propuestas,token}' IS NOT NULL`)).rows.map((r) => [r.token, r.id]));
  const negocios = (await pdb.q(`SELECT to_jsonb(n) AS n FROM prospeccion.negocios n WHERE token IS NOT NULL`)).rows.map((r) => r.n);
  for (const n of negocios) if (n.entrevista_id) deToken.set(n.token, n.entrevista_id);
  const nombres = [...new Set([...paginas.flatMap((p) => p.nombres), ...conSf.filter((a) => !vivos.has(a.entrevista_id)).flatMap((a) => nombresEn(JSON.stringify(a.analisis)))])];
  L(`empieza: ${paginas.length} archivos, ${nombres.length} fotos recortadas`);
  const quienes = new Map();
  for (const p of paginas) for (const x of p.nombres) { if (!quienes.has(x)) quienes.set(x, new Set()); if (deToken.has(p.token)) quienes.get(x).add(deToken.get(p.token)); }
  const archivo = path.join(respaldo, 'mapa2.json'), { guardarImagen, mismaFoto } = await import('../generador/materiales.js');
  const yaSe = new Map(await leerJSON(archivo)), guardarMapa = (m) => escribir(archivo, JSON.stringify([...new Map([...yaSe, ...m])].filter(([, x]) => x.url)));
  const mapa = await mapaDeFotos(nombres, assets, { dir: dirChat, decir: L, yaSe, alHallar: guardarMapa, guardar: (img) => guardarImagen(img, 'prod'), deQuienes: (n) => [...(quienes.get(n) || [])] });
  const deQ = (n) => [...(quienes.get(n) || [])];
  await ubicar(mapa, assets, { dir: dirChat, deQuienes: deQ, decir: L });
  // Las que se ven en propuestas de negocios: además, con el encuadre abierto, para elegir en la hoja de revisión.
  const deNegocio = new Set(negocios.filter((n) => !n.baja).flatMap((n) => (n.opciones || []).map((o) => `${n.token}/${o.letra}.html`)));
  const enUso = new Set(paginas.filter((p) => deNegocio.has(`${p.token}/${p.archivo}`)).flatMap((p) => p.nombres));
  for (const n of enUso) { const m = mapa.get(n); if (m?.url && m.amplia === undefined) m.amplia = await abrir(m, { dir: dirChat, guardar: (img) => guardarImagen(img, 'prod') }).catch(() => null); }
  for (const [n, e] of Object.entries(ELEGIDAS)) { const m = mapa.get(n); if (Array.isArray(e) && m?.url && String(m.corte?.pedido) !== String(e)) m.corte = await cortar(m, e, { dir: dirChat, guardar: (img) => guardarImagen(img, 'prod') }).catch(() => null); }
  await guardarMapa(mapa);
  const cuenta = {}; for (const [, m] of mapa) cuenta[m.url ? m.como : 'sin original'] = (cuenta[m.url ? m.como : 'sin original'] || 0) + 1;
  L(`fotos: ${JSON.stringify(cuenta)}`);
  for (const [n, m] of mapa) if (!m.url) L(`sin original ${n}: ${m.falta}`);
  const elegido = new Map([...mapa].map(([n, m]) => [n, conEleccion(m, ELEGIDAS[n], assets)]));
  const huella = new Map(assets.filter((a) => a.analisis?.huella && a.analisis.contenido?.url).map((a) => [base(a.analisis.contenido.url), a.analisis.huella]));
  const zona = new Map(); // archivo → de qué imagen y qué parte
  for (const a of assets) for (const u of [a.url, a.analisis?.contenido?.url]) if (u) zona.set(base(u), { id: a.id, x: 0, y: 0, w: 1, h: 1 });
  for (const m of elegido.values()) for (const x of [m.sinAbrir, m]) if (x?.url && x.de) zona.set(base(x.url), x.de);
  const misma = (a, b) => a === b || (huella.has(a) && huella.has(b) && mismaFoto(huella.get(a), huella.get(b))) || casiIgual(zona.get(a), zona.get(b));
  const opciones = async (token) => {
    const n = negocios.find((x) => x.token === token), e = deToken.get(token);
    return { misma, negocio: n ? { giro: n.giro, tipo: n.tipo, nombre: n.nombre } : null, libres: !e ? [] : assets.filter((a) => a.entrevista_id === e && a.usar && a.origen !== 'dueno' && /^foto_(?:local|trabajo|producto)$/.test(a.analisis?.tipo || '') && !a.analisis.es_captura && a.analisis.calidad === 'buena' && a.analisis.contenido?.url && !/\b(?:textos?|cartel|anuncio|flyer|promoci[oó]n|presentaci[oó]n)\b/i.test(a.analisis.descripcion || '')) // sin letras de una publicación encima
      .map((a) => ({ url: a.analisis.contenido.url, ancho: a.analisis.contenido.ancho, alto: a.analisis.contenido.alto, alt: a.analisis.descripcion || '' })) };
  };
  return { vivos, assets, conSf, paginas, negocios, mapa: elegido, crudo: mapa, enUso, opciones };
}

/** Ensayo, una vez: busca las originales y deja una copia ya cambiada de cada propuesta de los negocios en /p/F30<token>/<letra>, para
 * verlas antes. No toca ninguna propuesta. */
export async function ensayoUnaVez({ clave = 'fondo_original_ensayo6_30dic', dir = null, dirChat = DIR_CHAT(), respaldo = DIR_RESPALDO() } = {}) {
  if (!pdb.activo() || await marcada(clave)) return null;
  const donde = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  const { assets, paginas, negocios, mapa, crudo: sinElegir, enUso, opciones } = await preparar({ dir: donde, dirChat, respaldo });
  let hechas = 0;
  for (const n of negocios.filter((x) => !x.baja)) for (const [k, o] of (n.opciones || []).entries()) {
    const p = paginas.find((x) => x.token === n.token && x.archivo === `${o.letra}.html`);
    if (!p) continue;
    const x = conFondoOriginal(await fs.readFile(p.ruta, 'utf8'), mapa, await opciones(n.token));
    await escribir(path.join(donde, `${ENSAYO}${n.token}`, p.archivo), x.html);
    const oculta = (Array.isArray(n.ocultas) ? n.ocultas : []).includes(k + 1);
    L(`ensayo ${n.folio}/${k + 1} ${oculta ? 'oculta ' : ''}${n.nombre}: /p/${ENSAYO}${n.token}/${o.letra} · ${x.cambiadas} fotos [${p.nombres.map((y) => { const m = mapa.get(y); return m?.url ? `${m.como} ${m.dif}/${m.peor}` : 'sin original'; }).join(', ')}]${x.repetidas.length ? ` · repetidas ${x.repetidas.join(', ')}` : ''}${x.faltan.length ? ` · sin original ${x.faltan.join(', ')}` : ''}`);
    hechas++;
  }
  // Hojas para elegir el encuadre: PNG de antes, foto con fondo, encuadre abierto y foto entera, con el nombre que lleva en la página.
  const nombres = new Map();
  for (const p of paginas) if (p.nombres.some((x) => enUso.has(x))) for (const o of imagenesEn(await fs.readFile(p.ruta, 'utf8').catch(() => ''))) { const b = base(claveUrl(o.src)); if (enUso.has(b)) { if (!nombres.has(b)) nombres.set(b, new Set()); nombres.get(b).add(attr(o.el.attrs, 'alt') || ''); } }
  const lista = [...enUso], letras = [...(await import('../generador/opciones/letras.js')).LETRAS], foto = (u, t) => `<figure><div>${u ? `<img src="${u}">` : '—'}</div><figcaption>${t}</figcaption></figure>`;
  for (let k = 0; k * 8 < lista.length && letras[k]; k++) await escribir(path.join(donde, HOJAS, `${letras[k]}.html`), `<!doctype html><meta charset="utf-8"><title>Hoja ${letras[k]}</title><style>body{margin:8px;font:15px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#fff}section{border:1px solid #999;padding:6px}figure{margin:0;display:inline-block;width:24%}figure div{height:170px;background:#ddd}img{width:100%;height:170px;object-fit:contain}figcaption{font-size:12px}h3{margin:0 0 4px;font-size:15px}</style><body>${lista.slice(k * 8, k * 8 + 8).map((n) => {
    const m = sinElegir.get(n) || {}, a = assets.find((x) => x.id === m.de?.id), c = a?.analisis?.contenido;
    return `<section><h3>${n.replace('sinfondo-', '').replace('.png', '')} · ${[...(nombres.get(n) || [])].filter(Boolean).slice(0, 2).join(' / ').slice(0, 110)}</h3>${foto(urlDe(n), 'antes')}${foto(m.url, `con fondo ${m.ancho || ''}x${m.alto || ''} (${m.como || m.falta || ''})`)}${foto(m.amplia?.url, `amplia ${m.amplia?.ancho || ''}x${m.amplia?.alto || ''}`)}${foto(m.de ? c?.url : null, `entera, ${m.de?.tipo || ''}`)}<p>${ELEGIDAS[n] ? `Elegida: ${ELEGIDAS[n]}` : ''} centro ${m.centro || '—'}</p>${ELEGIDAS[n] || m.centro ? `<div style="width:170px;height:170px;overflow:hidden"><img style="object-fit:cover;${encuadre(mapa.get(n)?.centro)}" src="${mapa.get(n)?.url}"></div>` : ''}</section>`;
  }).join('')}</body>`);
  await marcar(clave);
  L(`hojas: ${Math.ceil(lista.length / 8)} en /p/${HOJAS}/A, ${lista.length} fotos, ${lista.filter((n) => sinElegir.get(n)?.de).length} ubicadas, ${lista.filter((n) => sinElegir.get(n)?.amplia).length} con encuadre abierto`);
  L(`ensayo listo: ${hechas} páginas`);
  return { hechas, mapa };
}

/** Una vez (se retoma si un despliegue la corta; lo ya cambiado no se repite): las fotos con su fondo en todas las propuestas ya
 * hechas y en los análisis de donde salen las siguientes. NO toca los sitios en vivo de clientes ni sus fotos, no cambia textos,
 * no le escribe a nadie. Antes guarda cómo estaba todo en <datos>/respaldos/fondo_original_30dic. */
export async function fondoOriginalUnaVez({ clave = 'fondo_original_aplicado_30dic', dir = null, dirChat = DIR_CHAT(), respaldo = DIR_RESPALDO(), espera = 8 * 60e3 } = {}) {
  if (!pdb.activo() || await marcada(clave)) return null;
  const donde = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  const libre = await fs.statfs(config.dataDir).then((d) => d.bavail * d.bsize / 1e9, () => null);
  if (libre != null && libre < 1.5) { L(`no empieza: solo quedan ${libre.toFixed(1)} GB para el respaldo`); return null; }
  const { vivos, conSf, mapa, opciones } = await preparar({ dir: donde, dirChat, respaldo });
  const r = await cambiarPaginas(donde, mapa, { respaldo, opciones, decir: L });
  L(`páginas: ${r.cambiadas} de ${r.paginas} archivos cambiados; ${r.repetidas.length} con una foto que ya salía; ${r.sinPoder.length} con alguna sin original`);
  for (const x of r.sinPoder) L(`sin original en ${x}`);
  const errores = [...r.errores], copia = path.join(respaldo, 'analisis.json'), antes = new Map(await leerJSON(copia));
  /** Los análisis que todavía traen recortes, leídos en el momento; los de sitios en vivo no se tocan. */
  const analisis = async () => {
    const filas = (await edb.q(`SELECT id, analisis FROM assets a WHERE analisis::text LIKE '%sinfondo-%' AND NOT EXISTS (SELECT 1 FROM sitios_vivos s WHERE s.entrevista_id = a.entrevista_id) ORDER BY id`)).rows;
    for (const a of filas) if (!antes.has(a.id)) antes.set(a.id, a.analisis);
    if (filas.length) await escribir(copia, JSON.stringify([...antes]));
    let n = 0;
    for (const a of filas) try { n += (await edb.q(`UPDATE assets SET analisis = $2 WHERE id = $1 AND analisis = $3::jsonb`, [a.id, JSON.stringify(analisisConFondo(a.analisis, mapa)), JSON.stringify(a.analisis)])).rowCount; } catch (e) { errores.push(`análisis ${a.id}: ${e.message}`); }
    return n;
  };
  L(`análisis: ${await analisis()} fotos cambiadas; ${conSf.filter((a) => vivos.has(a.entrevista_id)).length} son de sitios en vivo y no se tocan`);
  // Un cambio del editor que ya venía en camino pudo guardar la página de antes: se vuelve a mirar unos minutos después.
  let mas = 0;
  for (let k = 0; k < 6; k++) {
    await new Promise((x) => setTimeout(x, espera));
    const otra = await cambiarPaginas(donde, mapa, { respaldo, opciones, decir: L });
    mas += otra.cambiadas; errores.push(...otra.errores);
    if (await analisis() + otra.cambiadas === 0 && k) break;
  }
  const todos = await fs.readdir(donde).catch(() => []);
  for (const t of todos) if (esEnsayo(t, todos)) await fs.rm(path.join(donde, t), { recursive: true, force: true }); // las copias del ensayo
  for (const e of errores) L(`error en ${e}`);
  if (!errores.length) await marcar(clave); // con errores se vuelve a intentar en el siguiente arranque
  L(`${errores.length ? 'terminó con errores' : 'listo'}; en las siguientes miradas, ${mas} archivos más`);
  return { ...r, segunda: mas, mapa };
}

/** Dos fotos distintas del mismo plato, o la foto entera y su acercamiento, que a la vista son la misma (las vio el revisor en las propuestas ya cambiadas):
 * se queda la del platillo `queda` y en la otra va el relleno. Solo donde salen las dos. */
export const PARECIDAS = [
  { token: 'xKbcllEdG2xe', alt: 'Tacos con salsas en botella', queda: 'Taco al pastor con lechuga, crema y tomate' }, // Taquería Los Arcos
  { token: 'QxTpxu6RxqN8', alt: 'Bebida con donut en forma de oso', queda: 'Bebida fría con donut de oso' }, // Kadus Café
  { token: 'qryhBxOPoqxo', alt: 'Sándwich de mariscos servido en pan baguette', queda: 'Sándwich de mariscos' }, // Mariscos de Mazatlán
];
export function sinParecidas(html, { alt, queda }, negocio = null) {
  let s = String(html || '');
  const van = imagenesEn(s).filter((o) => o.tipo === 'img' && !exenta(o)).map((o) => ({ o, alt: sinEsc(attr(o.el.attrs, 'alt') || '').trim() }));
  if (!van.some((x) => x.alt === queda)) return s;
  for (const { o } of van.filter((x) => x.alt !== queda && x.alt.startsWith(alt)).reverse()) s = s.slice(0, o.el.start) + rellenoFoto(s.slice(o.el.start, o.el.openEnd), palabraRelleno(s, o.el.start, negocio), { fondo: esFotoDeFondo(s, s.slice(o.el.start, o.el.openEnd)) }) + s.slice(o.el.openEnd);
  return s === html ? s : conCssRelleno(s);
}
export async function sinParecidasUnaVez({ clave = 'fondo_original_parecidas_30dic', dir = null, lista = PARECIDAS, negocioDe = null } = {}) {
  if (!pdb.activo() || await marcada(clave)) return null;
  const donde = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  let n = 0;
  for (const x of lista) for (const f of (await fs.readdir(path.join(donde, x.token)).catch(() => [])).filter((y) => /^[A-Z]{1,2}\d?\.html/.test(y) && !/\.tmp30$/.test(y))) {
    const ruta = path.join(donde, x.token, f), html = await fs.readFile(ruta, 'utf8'), st = await fs.stat(ruta), nuevo = sinParecidas(html, x, { giro: 'restaurante', ...negocioDe });
    if (nuevo === html) continue;
    await escribir(ruta, nuevo); await fs.utimes(ruta, st.atimeMs / 1000, (st.mtimeMs + 2) / 1000); n++;
    L(`parecidas ${x.token}/${f}: relleno en "${x.alt}"`);
  }
  await marcar(clave);
  L(`parecidas: ${n} archivos`);
  return n;
}
