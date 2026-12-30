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
import { imagenesEn, claveUrl, attr } from '../generador/imagenes_repetidas.js';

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
  if (!lista.length) return { dif: Infinity, x: 0, y: 0 };
  await respira();
  const [p, f] = [await crudo(S, S(png), 4), await crudo(S, S(foto), 3)];
  const pocos = puntos(p, 90), muchos = puntos(p, 900), r = Math.ceil(1.6 / e), maxX = f.w - p.w, maxY = f.h - p.h;
  let mejor = { dif: Infinity, x: 0, y: 0 };
  for (const [, cx, cy] of lista.slice(0, 3)) {
    const [bx, by] = [Math.round(cx / e), Math.round(cy / e)];
    for (let y = Math.max(0, by - r); y <= Math.min(maxY, by + r); y++) {
      for (let x = Math.max(0, bx - r); x <= Math.min(maxX, bx + r); x++) { const d = diferencia(p, f, pocos, x, y, mejor.dif); if (d < mejor.dif) mejor = { dif: d, x, y }; }
      if (y % 16 === 0) await respira();
    }
    if (mejor.dif < 2) break;
  }
  return { ...mejor, dif: diferencia(p, f, muchos, mejor.x, mejor.y) };
}
export const ES_ESA = 6; // el mismo archivo da 0 a 3; otra foto parecida del mismo platillo pasa de 15

/** Todos los PNG con la foto de la que salieron. assets: filas con {id, url, analisis, entrevista_id}. → Map nombre → {url, ancho, alto, como, dif} o {falta} */
export async function mapaDeFotos(nombres, assets, { dir = DIR_CHAT(), decir = () => {}, guardar = null, yaSe = new Map(), alHallar = async () => {} } = {}) {
  const sharp = (await import('sharp')).default;
  const leer = (n) => fs.readFile(path.join(dir, n)).catch(() => null);
  const mapa = new Map(), deQuien = new Map();
  for (const a of assets) {
    const an = a.analisis || {}, sf = an.sin_fondo?.url || (typeof an.sin_fondo === 'string' ? an.sin_fondo : null);
    if (sf) deQuien.set(base(sf), { a, foto: an.contenido?.url || a.url });
    for (const p of an.productos || []) if (p?.url && /sinfondo-/.test(p.url)) deQuien.set(base(p.url), { a, producto: p });
  }
  const archivos = (await fs.readdir(dir).catch(() => [])).filter((f) => /^prod-.*\.jpg$/.test(f));
  const recortes = [];
  for (const f of archivos) { const st = await fs.stat(path.join(dir, f)).catch(() => null), m = await sharp(path.join(dir, f)).metadata().catch(() => null); if (st && m) recortes.push({ f, t: st.mtimeMs, w: m.width, h: m.height }); }
  let van = 0;
  for (const n of nombres) {
    if (yaSe.has(n)) { mapa.set(n, yaSe.get(n)); continue; }
    if (++van % 25 === 0) { await alHallar(mapa); decir(`van ${van} fotos buscadas de ${nombres.size ?? nombres.length}`); }
    const png = await leer(n), q = deQuien.get(n);
    if (!png) { mapa.set(n, { falta: 'el PNG ya no está en el disco', ...(q?.foto ? { url: q.foto, como: 'foto', sinComprobar: true } : {}) }); continue; }
    const m = await sharp(png).metadata().catch(() => null);
    if (!m) { mapa.set(n, { falta: 'el PNG está dañado' }); continue; }
    const t = (await fs.stat(path.join(dir, n))).mtimeMs;
    const probar = async (nombre) => { const b = await leer(nombre); return b ? { b, r: await dondeCabe(png, b, { sharp }).catch(() => null) } : null; };
    const poner = async (nombre, como, r) => { const x = await sharp(path.join(dir, nombre)).metadata(), g = x.orientation >= 5; mapa.set(n, { url: urlDe(nombre), ancho: g ? x.height : x.width, alto: g ? x.width : x.height, como, dif: +r.dif.toFixed(2), entrevista: q?.a.entrevista_id || null, asset: q?.a.id || null }); };
    if (q?.foto) { const x = await probar(base(q.foto)); if (x?.r && x.r.dif < ES_ESA) { await poner(base(q.foto), 'foto', x.r); continue; } decir(`${n}: su foto ${base(q.foto)} no coincide (${x?.r?.dif ?? 'no se pudo leer'})`); }
    // Se comparan todos los que caben: dos vasos blancos se parecen, y el bueno da casi cero (los mismos píxeles) o le gana claro al que sigue.
    let mejor = null, segundo = Infinity;
    const cand = recortes.filter((c) => c.w >= m.width && c.h >= m.height).sort((a, b) => (Math.abs(t - a.t) - Math.abs(t - b.t)));
    for (const c of cand) { const x = await probar(c.f); await respira(); if (!x?.r) continue; if (!mejor || x.r.dif < mejor.r.dif) { segundo = mejor?.r.dif ?? Infinity; mejor = { f: c.f, r: x.r }; } else segundo = Math.min(segundo, x.r.dif); if (mejor.r.dif < 1.5) break; /* los mismos píxeles: es ese */ }
    if (mejor && (mejor.r.dif < 2.5 || (mejor.r.dif < ES_ESA && segundo > mejor.r.dif * 2 + 1.5))) { await poner(mejor.f, 'recorte', mejor.r); continue; }
    // En la imagen del menú de donde se sacó.
    let hecho = false;
    for (const a of assets.filter((x) => q && x.id === q.a.id && /\/chat\/archivos\/[\w-]+\.(jpe?g|png|webp)$/i.test(x.analisis?.contenido?.url || x.url || ''))) {
      const de = base(a.analisis?.contenido?.url || a.url), x = await probar(de); await respira();
      if (!x?.r || x.r.dif >= ES_ESA) continue;
      if (!/^foto/.test(a.analisis?.tipo || '') && guardar) {
        const M = await sharp(x.b).metadata(), g = Math.round(Math.max(m.width, m.height) * 0.05), left = Math.max(0, x.r.x - g), top = Math.max(0, x.r.y - g);
        const g2 = await guardar(sharp(x.b).extract({ left, top, width: Math.min(M.width - left, m.width + 2 * g), height: Math.min(M.height - top, m.height + 2 * g) }));
        mapa.set(n, { ...g2, como: 'recortada otra vez del menú', dif: +x.r.dif.toFixed(2), entrevista: a.entrevista_id, asset: a.id });
      } else await poner(de, /^foto/.test(a.analisis?.tipo || '') ? 'foto' : 'del menú (por recortar)', x.r);
      hecho = true; break;
    }
    if (!hecho) mapa.set(n, { falta: `no encontré su foto (la más parecida: ${mejor ? `${mejor.f} ${mejor.r.dif.toFixed(1)}, la que sigue ${segundo.toFixed(1)}` : 'ninguna'})`, entrevista: q?.a.entrevista_id || null });
  }
  return mapa;
}

/* ---------------- Solo lee: dónde salen ---------------- */

export async function propuestasConPng(dir) {
  const out = [];
  for (const token of await fs.readdir(dir).catch(() => [])) for (const f of await fs.readdir(path.join(dir, token)).catch(() => [])) {
    if (!/^[A-Z]{1,2}\d?\.html/.test(f)) continue;
    const html = await fs.readFile(path.join(dir, token, f), 'utf8').catch(() => ''), nombres = nombresEn(html);
    if (nombres.length) out.push({ token, archivo: f, ruta: path.join(dir, token, f), nombres });
    await respira();
  }
  return out;
}

/** Una vez, sin cambiar nada: deja en el registro qué propuestas, sitios en vivo y análisis traen fotos sin fondo, y de qué foto salió cada una. */
export async function inventarioUnaVez({ clave = 'inventario_sin_fondo_30dic' } = {}) {
  if (!pdb.activo()) return null;
  // Se marca al final: si un despliegue lo corta, se repite en el siguiente arranque (no cambia nada).
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return null;
  const L = (t) => console.log(`[fondo original] ${t}`);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const ps = await propuestasConPng(DIR_PROPUESTAS);
  const assets = (await edb.q(`SELECT id, entrevista_id, clave, url, tipo, usar, analisis FROM assets WHERE analisis IS NOT NULL`)).rows;
  const vivos = (await edb.q(`SELECT id, entrevista_id, slug, dominio, estado, contenido::text AS c FROM sitios_vivos`)).rows;
  const briefs = (await edb.q(`SELECT id, brief#>>'{negocio,nombre}' AS nombre, brief#>>'{marca,propuestas,token}' AS token, brief::text AS b FROM entrevistas WHERE brief::text LIKE '%sinfondo-%' OR brief#>>'{marca,propuestas,token}' IS NOT NULL`)).rows;
  const negocios = (await pdb.q(`SELECT id, folio, nombre, token, entrevista_id, baja, opciones, ocultas FROM prospeccion.negocios WHERE token IS NOT NULL`)).rows;
  const conSf = assets.filter((a) => /sinfondo-/.test(JSON.stringify(a.analisis)));
  const nombres = new Set([...ps.flatMap((p) => p.nombres), ...conSf.flatMap((a) => nombresEn(JSON.stringify(a.analisis)))]);
  L(`archivos de propuestas con PNG: ${ps.length} (${ps.filter((p) => /\.html$/.test(p.archivo)).length} páginas) · fotos analizadas con PNG: ${conSf.length} · PNG distintos: ${nombres.size}`);
  for (const v of vivos) {
    const suyos = conSf.filter((a) => a.entrevista_id === v.entrevista_id);
    const jpg = assets.filter((a) => a.entrevista_id === v.entrevista_id && a.usar).flatMap((a) => a.analisis?.productos || []).filter((x) => x?.url && !x.sin_fondo).length;
    if (jpg) L(`sitio en vivo ${v.id} ${v.dominio || v.slug}: ${jpg} recortes de menú ya con su fondo; menú guardado ${/"v": ?2/.test(v.c) ? 'sí' : 'no'}`);
    if (suyos.length || /sinfondo-/.test(v.c)) L(`sitio en vivo ${v.id} ${v.dominio || v.slug} (${v.estado}): ${suyos.filter((a) => a.usar).length} fotos con PNG en uso, ${nombresEn(v.c).length} en su contenido`);
  }
  L(`briefs con PNG: ${briefs.filter((b) => /sinfondo-/.test(b.b)).map((b) => `${b.nombre} (${nombresEn(b.b).length})`).join(', ') || 'ninguno'}`);
  const otras = (await pdb.q(`SELECT folio FROM prospeccion.negocios n WHERE n::text LIKE '%sinfondo-%'`)).rows;
  L(`filas de negocios con PNG: ${otras.map((x) => x.folio).join(', ') || 'ninguna'}`);
  const mapa = await mapaDeFotos(nombres, assets, { decir: L });
  for (const [n, m] of mapa) L(`foto ${n} → ${m.url ? `${base(m.url)} ${m.ancho || '?'}x${m.alto || '?'} (${m.como}, ${m.dif ?? 's/c'})` : 'SIN ORIGINAL'}${m.falta ? ` · ${m.falta}` : ''}`);
  for (const p of ps) {
    const n = negocios.find((x) => x.token === p.token), e = briefs.find((x) => x.token === p.token), letra = p.archivo.split('.')[0];
    const k = (n?.opciones || []).findIndex((o) => o.letra === letra) + 1;
    const quien = n ? `${n.folio} ${n.nombre} ${k ? `propuesta ${k}${(n.ocultas || []).includes(k) ? ' (oculta)' : ''}` : 'letra fuera de su lista'}${n.baja ? ' BAJA' : ''}` : e ? `chat ${e.nombre} (${e.id})` : 'sin negocio';
    await respira();
    const html = await fs.readFile(p.ruta, 'utf8').catch(() => ''), imgs = imagenesEn(html), urls = new Set(imgs.map((o) => base(claveUrl(o.src))));
    L(`página ${p.token}/${p.archivo} · ${quien} · ${p.nombres.length} PNG, ${(html.match(RE_PNG) || []).length} veces`);
    for (const o of imgs.filter((x) => /sinfondo-/.test(x.src))) {
      const orig = mapa.get(base(claveUrl(o.src)));
      L(`  ${letra} ${base(claveUrl(o.src))} ${o.tipo}.${attr(o.el.attrs, 'class') || ''} en ${o.ancestros.slice(-4).map((a) => `${a.name}.${(attr(a.attrs, 'class') || '').split(' ').join('.')}${attr(a.attrs, 'id') ? `#${attr(a.attrs, 'id')}` : ''}`).join(' > ')}${orig?.url && urls.has(base(orig.url)) ? ' · LA ORIGINAL YA ESTÁ EN LA PÁGINA' : ''}`);
    }
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  L('inventario listo');
  return { paginas: ps.length, mapa };
}

/* ---------------- Cambia el PNG por su foto en una página ya hecha ---------------- */

const SILUETA = /^(?:ca-rec|eg-rec|mfoto-rec)$/; // en el <img>: estilos de "recorte flotando" de cada plantilla
const SILUETA_PADRE = /^(?:recorte|es-recorte)$/; // en su <figure>
const conAttr = (tag, k, v) => { const re = new RegExp(`\\s${k}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, 'i'); return re.test(tag) ? tag.replace(re, ` ${k}="${v}"`) : tag.replace(/\s*\/?>$/, (f) => ` ${k}="${v}"${f}`); };
const sinClases = (tag, re) => tag.replace(/\sclass="([^"]*)"/i, (_, c) => { const q = c.split(/\s+/).filter((x) => x && !re.test(x)).join(' '); return q ? ` class="${q}"` : ''; });
export const MARCA = 'data-con-fondo';

/** Cambia en el HTML cada PNG sin fondo por la foto de la que salió, en su mismo lugar y sin tocar textos ni lo demás.
 * Si esa foto ya sale en la página (ninguna se repite), pone una del negocio que no salga (`libres`); si no hay, queda anotado
 * en `repetidas`. → { html, cambiadas, repetidas:[nombre], faltan:[nombre] } */
export function conFondoOriginal(html, mapa, { libres = [], misma = (a, b) => a === b } = {}) {
  let s = String(html || '');
  const faltan = new Set(), repetidas = [], cambios = [];
  const imgs = imagenesEn(s), nom = (o) => base(claveUrl(o.src)), es = (n) => /^sinfondo-.*\.png$/.test(n);
  const enPagina = imgs.map(nom).filter((n) => !es(n)), sobran = libres.filter((f) => !enPagina.some((n) => misma(n, base(f.url))) && ![...mapa.values()].some((m) => m.url && misma(base(m.url), base(f.url))));
  const puestas = new Map(); // PNG → foto que queda en su lugar (la misma siempre)
  for (const o of imgs) {
    const n = nom(o);
    if (!es(n) || puestas.has(n)) continue;
    const m = mapa.get(n);
    if (!m?.url || m.sinComprobar) { faltan.add(n); continue; }
    const b = base(m.url);
    if (![...enPagina, ...[...puestas.values()].map((x) => base(x.url))].some((x) => misma(x, b))) { puestas.set(n, m); continue; }
    const otra = sobran.shift();
    if (otra) puestas.set(n, { ...otra, otra: true }); else { puestas.set(n, m); repetidas.push(n); }
  }
  for (const n of nombresEn(s)) if (!puestas.has(n)) { const m = mapa.get(n); if (m?.url && !m.sinComprobar) puestas.set(n, m); else faltan.add(n); }
  const vistos = new Set();
  for (const o of imgs) {
    const f = puestas.get(nom(o));
    if (!f || !es(nom(o))) continue;
    let tag = s.slice(o.el.start, o.el.openEnd);
    if (o.tipo === 'img') {
      tag = conAttr(sinClases(tag, SILUETA), MARCA, '1');
      if (f.ancho && f.alto && /\swidth=/i.test(tag)) tag = conAttr(conAttr(tag, 'width', f.ancho), 'height', f.alto);
      if (f.otra && f.alt && !/\salt=""/.test(tag)) tag = conAttr(tag, 'alt', String(f.alt).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
    }
    cambios.push([o.el.start, o.el.openEnd, tag]);
    for (const a of o.ancestros.slice(-2)) {
      const c = (attr(a.attrs, 'class') || '').split(/\s+/);
      if (vistos.has(a.start) || !(c.some((x) => SILUETA_PADRE.test(x)) || (c.includes('ph') && !c.includes('foto')))) continue;
      vistos.add(a.start);
      const t = s.slice(a.start, a.openEnd);
      cambios.push([a.start, a.openEnd, c.includes('ph') ? conAttr(t, 'class', [...c, 'foto'].join(' ')) : sinClases(t, SILUETA_PADRE)]);
    }
  }
  for (const [a, b, t] of cambios.sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + t + s.slice(b);
  // La dirección completa (también en srcset, precargas, fondos y datos de la página); se conserva el tamaño pedido (?w=).
  s = s.replace(/https?:(?:\\?\/){2}[^\s"'<>()\\]*?(?:\\?\/[\w.-]+)*?\\?\/(sinfondo-[\w-]+\.png)/g, (u, n) => { const f = puestas.get(n); return f ? (u.includes('\\/') ? f.url.replace(/\//g, '\\/') : f.url) : u; });
  return { html: s, cambiadas: puestas.size, repetidas, faltan: [...faltan] };
}

/* ---------------- El cambio en las propuestas ya hechas ---------------- */

const DIR_RESPALDO = () => path.join(config.dataDir, 'respaldos', 'fondo_original_30dic');
const existe = (f) => fs.access(f).then(() => true, () => false);

/** Análisis de una foto sin recortes: el producto suelto vuelve a su foto completa y lo sacado del menú a su recorte con fondo. Lo que no se encontró se queda fuera. */
export function analisisConFondo(an, mapa) {
  const nuevo = { ...an };
  if (an.sin_fondo) { delete nuevo.sin_fondo; nuevo.aislable = false; }
  if (Array.isArray(an.productos)) nuevo.productos = an.productos.flatMap((p) => {
    if (!/sinfondo-/.test(p?.url || '')) return [p];
    const m = mapa.get(base(p.url));
    if (!m?.url || m.sinComprobar) return [];
    const { sin_fondo: _, ...resto } = p;
    return [{ ...resto, url: m.url, ancho: m.ancho, alto: m.alto }];
  });
  return nuevo;
}

/** Cambia los archivos de las propuestas (y las copias con las que trabaja el editor), guardando antes cómo estaban. Conserva la
 * fecha del archivo, que es como se sabe si tiene cambios pedidos por la operadora (2 ms más, para que se rehaga su miniatura). */
export async function cambiarPaginas(dir, mapa, { respaldo = DIR_RESPALDO(), libresDe = async () => [], misma, alGuardar = (h) => h, decir = () => {} } = {}) {
  const r = { paginas: 0, cambiadas: 0, sinPoder: [], repetidas: [] };
  for (const p of await propuestasConPng(dir)) {
    const html = await fs.readFile(p.ruta, 'utf8');
    const x = conFondoOriginal(html, mapa, { libres: await libresDe(p.token), ...(misma ? { misma } : {}) });
    r.paginas++;
    if (x.faltan.length) r.sinPoder.push(`${p.token}/${p.archivo}: ${x.faltan.join(', ')}`);
    if (x.repetidas.length) r.repetidas.push(`${p.token}/${p.archivo}: ${x.repetidas.join(', ')}`);
    if (x.html === html) continue;
    const copia = path.join(respaldo, 'propuestas', p.token, p.archivo);
    await fs.mkdir(path.dirname(copia), { recursive: true });
    if (!(await existe(copia))) await fs.writeFile(copia, html);
    const st = await fs.stat(p.ruta);
    await fs.writeFile(`${p.ruta}.tmp30`, await alGuardar(x.html, p)); await fs.rename(`${p.ruta}.tmp30`, p.ruta);
    await fs.utimes(p.ruta, st.atimeMs / 1000, (st.mtimeMs + 2) / 1000);
    r.cambiadas++;
    decir(`${p.token}/${p.archivo}: ${x.cambiadas} fotos con su fondo${x.repetidas.length ? `, ${x.repetidas.length} ya salían en la página` : ''}${x.faltan.length ? `, ${x.faltan.length} sin original` : ''}`);
    await respira();
  }
  return r;
}

/** Una vez (se retoma si un despliegue la corta; lo ya cambiado no se repite): las fotos con su fondo en todas las propuestas ya
 * hechas y en los análisis de donde salen las siguientes. NO toca los sitios en vivo de clientes ni sus fotos, no cambia textos,
 * no le escribe a nadie. Antes guarda cómo estaba todo en <datos>/respaldos/fondo_original_30dic. */
export async function fondoOriginalUnaVez({ clave = 'fondo_original_aplicado_30dic', dir = null, dirChat = DIR_CHAT(), respaldo = DIR_RESPALDO() } = {}) {
  if (!pdb.activo()) return null;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return null;
  const L = (t) => console.log(`[fondo original] ${t}`);
  const base0 = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  await fs.mkdir(respaldo, { recursive: true });
  const vivos = new Set((await edb.q(`SELECT entrevista_id FROM sitios_vivos`)).rows.map((r) => r.entrevista_id));
  const assets = (await edb.q(`SELECT id, entrevista_id, clave, url, tipo, usar, origen, nota, analisis FROM assets WHERE analisis IS NOT NULL ORDER BY id`)).rows;
  const conSf = assets.filter((a) => /sinfondo-/.test(JSON.stringify(a.analisis)));
  const paginas = await propuestasConPng(base0);
  const nombres = [...new Set([...paginas.flatMap((p) => p.nombres), ...conSf.filter((a) => !vivos.has(a.entrevista_id)).flatMap((a) => nombresEn(JSON.stringify(a.analisis)))])];
  L(`empieza: ${paginas.length} archivos, ${nombres.length} fotos recortadas`);
  const archivoMapa = path.join(respaldo, 'mapa.json'), { guardarImagen } = await import('../generador/materiales.js');
  const yaSe = new Map(JSON.parse(await fs.readFile(archivoMapa, 'utf8').catch(() => '[]')));
  const guardarMapa = (m) => fs.writeFile(archivoMapa, JSON.stringify([...yaSe, ...m]));
  const mapa = await mapaDeFotos(nombres, assets, { dir: dirChat, decir: L, yaSe, alHallar: guardarMapa, guardar: (img) => guardarImagen(img, 'prod') });
  await guardarMapa(mapa);
  const sin = [...mapa].filter(([, m]) => !m.url || m.sinComprobar);
  L(`fotos: ${mapa.size - sin.length} con su original, ${sin.length} sin ella`);

  // Otras fotos del mismo negocio, para cuando la original ya sale en la página.
  const deToken = new Map((await edb.q(`SELECT id, brief#>>'{marca,propuestas,token}' AS token FROM entrevistas WHERE brief#>>'{marca,propuestas,token}' IS NOT NULL`)).rows.map((r) => [r.token, r.id]));
  for (const n of (await pdb.q(`SELECT token, entrevista_id FROM prospeccion.negocios WHERE token IS NOT NULL AND entrevista_id IS NOT NULL`)).rows) deToken.set(n.token, n.entrevista_id);
  const libresDe = async (token) => assets.filter((a) => a.entrevista_id === deToken.get(token) && a.usar && a.origen !== 'dueno' && /^foto_(?:local|trabajo|producto)$/.test(a.analisis?.tipo || '') && !a.analisis.es_captura && a.analisis.calidad === 'buena' && a.analisis.contenido?.url)
    .map((a) => ({ url: a.analisis.contenido.url, ancho: a.analisis.contenido.ancho, alto: a.analisis.contenido.alto, alt: a.analisis.descripcion || '' }));
  const huella = new Map(assets.filter((a) => a.analisis?.huella && a.analisis.contenido?.url).map((a) => [base(a.analisis.contenido.url), a.analisis.huella]));
  const { mismaFoto } = await import('../generador/materiales.js');
  const misma = (a, b) => a === b || (huella.has(a) && huella.has(b) && mismaFoto(huella.get(a), huella.get(b)));
  const r = await cambiarPaginas(base0, mapa, { respaldo, libresDe, misma, decir: L });
  L(`páginas: ${r.cambiadas} de ${r.paginas} archivos cambiados; ${r.repetidas.length} con una foto que ya salía; ${r.sinPoder.length} con alguna sin original`);
  for (const x of r.repetidas) L(`ya salía: ${x}`);
  for (const x of r.sinPoder) L(`sin original: ${x}`);

  const copia = path.join(respaldo, 'analisis.json'), antes = new Map(JSON.parse(await fs.readFile(copia, 'utf8').catch(() => '[]')));
  const porCambiar = conSf.filter((a) => !vivos.has(a.entrevista_id));
  for (const a of porCambiar) if (!antes.has(a.id)) antes.set(a.id, a.analisis);
  await fs.writeFile(copia, JSON.stringify([...antes]));
  for (const a of porCambiar) await edb.q(`UPDATE assets SET analisis = $2 WHERE id = $1 AND analisis = $3::jsonb`, [a.id, JSON.stringify(analisisConFondo(a.analisis, mapa)), JSON.stringify(a.analisis)]);
  L(`análisis: ${porCambiar.length} fotos cambiadas; ${conSf.length - porCambiar.length} son de sitios en vivo y no se tocan`);
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  L('listo');
  return { ...r, mapa };
}
