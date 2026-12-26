// Auditoría de fotos (26-dic-2026, Sebastián: "revisa si las fotos que está extrayendo en creador de sitios de Google my
// business y redes sociales están siendo exhaustivamente analizadas y descriptas para luego clasificarse y utilizarse
// coherentemente"). SOLO LEE: cruza cada foto guardada (assets y su análisis) con el lugar donde quedó en cada propuesta a
// la vista y lo deja en el registro. No llama a ningún modelo de IA, no cambia propuestas y no le escribe a nadie.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { attr, claveUrl, imagenesQueCuentan } from '../generador/imagenes_repetidas.js';

const base = (u) => claveUrl(u).split('/').slice(-2).join('/');
const texto = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim();
const clase = (el) => (attr(el?.attrs, 'class') || '').split(/\s+/)[0] || '';

/** De dónde salió la foto. */
export function origenDe(a = {}) {
  if (a.origen === 'redes' || /^redes_/.test(a.clave || '') || /instagram|facebook/i.test(a.nota || '')) return 'redes';
  if (/google/i.test(a.nota || '')) return 'google';
  return 'cliente';
}

/** Cada foto de la página con su lugar: sección, casilla, y el texto con el que se presenta (pie o nombre de la tarjeta). */
export function lugaresDe(html) {
  return imagenesQueCuentan(html).map((o) => {
    const sec = [...o.ancestros].reverse().find((x) => ['section', 'header', 'footer', 'main'].includes(x.name));
    const caja = [...o.ancestros].reverse().find((x) => ['figure', 'article', 'li', 'a', 'div'].includes(x.name) && clase(x));
    const tarjeta = [...o.ancestros].reverse().find((x) => ['figure', 'article', 'li'].includes(x.name));
    const padre = tarjeta?.name === 'figure' ? [...o.ancestros].reverse().find((x) => ['article', 'li'].includes(x.name)) : null;
    const pieDe = (t) => {
      const h = t ? html.slice(t.openEnd, t.end) : '';
      return texto((h.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i) || h.match(/<h[2-5]\b[^>]*>([\s\S]*?)<\/h[2-5]>/i) || [])[1]);
    };
    return { url: o.src, seccion: attr(sec?.attrs, 'id') || clase(sec) || sec?.name || '', casilla: clase(caja) || clase(o.el), nombre: (pieDe(tarjeta) || pieDe(padre)).slice(0, 70), alt: (attr(o.el.attrs, 'alt') || '').slice(0, 90) };
  });
}

/** Cruza los lugares con las fotos guardadas. */
export function cruzar(lugares, assets) {
  const m = new Map();
  for (const a of assets) for (const u of [a.url, a.analisis?.contenido?.url, a.analisis?.sin_fondo?.url]) if (u) m.set(claveUrl(u), a);
  return lugares.map((l) => ({ ...l, asset: m.get(claveUrl(l.url)) || null }));
}

const sumar = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
export function conteo(assets) {
  const r = {};
  for (const a of assets) {
    const g = (r[origenDe(a)] ||= { fotos: 0, en_uso: 0, apagadas: 0, sin_analisis: 0, version_vieja: 0, sin_descripcion: 0, letras_desc: 0, con_nombre: 0, tipo: {}, calidad: {}, apagadas_nota: 0 });
    g.fotos++; g[a.usar === false ? 'apagadas' : 'en_uso']++;
    if (a.usar === false && /^promoci/i.test(a.nota || '')) g.apagadas_nota++;
    if (a.usar === false) continue;
    const an = a.analisis;
    if (!an) { g.sin_analisis++; continue; }
    if (an.version !== 5) g.version_vieja++;
    if (!an.descripcion) g.sin_descripcion++; else g.letras_desc += an.descripcion.length;
    if (an.nombre) g.con_nombre++;
    sumar(g.tipo, an.tipo || '?'); sumar(g.calidad, an.calidad || '?');
  }
  return r;
}

const html1 = (dir, token, letra) => fs.readFile(path.join(dir, token, `${letra}.html`), 'utf8').catch(() => null);
const juntar = (t, r) => { for (const [k, v] of Object.entries(r)) { if (typeof v === 'number') sumar(t, k, v); else juntar(t[k] ||= {}, v); } return t; };

export async function auditarFotosUnaVez({ clave = 'auditoria_fotos_26dic', detalle = [], dir = null, L = (t) => console.log(`[auditoria fotos] ${t}`) } = {}) {
  if (!pdb.activo()) return null;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return null;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const carpeta = dir || (await import('../generador/propuestas_html.js')).DIR_PROPUESTAS;
  const total = {}, matriz = {};
  const ver = async ({ quien, giro, token, opciones, assets, conDetalle }) => {
    juntar(total[giro] ||= {}, conteo(assets));
    const usadas = new Set(); const props = [];
    for (const o of opciones) {
      const h = await html1(carpeta, token, o.letra);
      if (!h) continue;
      const xs = cruzar(lugaresDe(h), assets);
      let ajenas = 0;
      for (const x of xs) {
        if (x.asset) usadas.add(x.asset.id); else { ajenas++; continue; }
        const g = ((matriz[giro] ||= {})[o.letra] ||= {});
        sumar(g[`${x.seccion}>${x.casilla}${x.nombre ? '+nombre' : ''}`] ||= {}, x.asset.analisis?.tipo || 'sin_analisis');
      }
      props.push({ n: o.n, letra: o.letra, fotos: xs.length, ajenas });
      if (conDetalle) L(`lugar ${quien} ${o.n} ${o.letra} ${JSON.stringify(xs.map((x) => [x.seccion, x.casilla, x.asset?.id ?? base(x.url), x.nombre || x.alt]))}`);
    }
    const vivas = assets.filter((a) => a.usar !== false && a.analisis?.tipo !== 'logo' && a.tipo !== 'logo' && /\.(jpe?g|png|webp)(\?|$)/i.test(a.url));
    L(`negocio ${quien} ${JSON.stringify({ giro, en_uso: vivas.length, sin_analisis: vivas.filter((a) => !a.analisis).length, nunca_salen: vivas.filter((a) => !usadas.has(a.id)).map((a) => a.id), props })}`);
    if (conDetalle) for (const a of assets) L(`foto ${quien} ${JSON.stringify([a.id, origenDe(a), a.usar === false ? 0 : 1, a.tipo, a.analisis?.tipo || null, a.analisis?.calidad || a.calidad, a.analisis?.ancho || null, a.analisis?.nombre || '', a.analisis?.descripcion || '', (a.nota || '').slice(0, 160), a.url])}`);
  };
  const ids = new Set();
  const { visibles } = await import('./rutas.js');
  for (const n of (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND jsonb_array_length(COALESCE(opciones,'[]'::jsonb)) > 0 ORDER BY folio`)).rows) {
    if (!n.entrevista_id) continue;
    ids.add(String(n.entrevista_id));
    const assets = await edb.assetsDe(n.entrevista_id).catch(() => []);
    await ver({ quien: n.folio, giro: 'prospecto', token: n.token, opciones: visibles(n).map((o) => ({ letra: o.letra, n: o.i })), assets, conDetalle: detalle === 'todos' || detalle.includes(n.folio) }).catch((e) => L(`error ${n.folio} ${e.message}`));
  }
  // Los sitios pedidos por el chat (otros giros): los que tienen propuestas y fotos.
  const es = (await edb.q(`SELECT id, brief FROM entrevistas WHERE brief->'marca'->'propuestas'->>'token' IS NOT NULL ORDER BY creado DESC LIMIT 200`)).rows;
  for (const e of es) {
    if (ids.has(String(e.id))) continue;
    const p = e.brief.marca.propuestas;
    const assets = await edb.assetsDe(e.id).catch(() => []);
    if (assets.filter((a) => a.usar !== false).length < 3) continue;
    const quien = `chat-${String(e.id).slice(0, 8)}`;
    await ver({ quien, giro: e.brief.negocio?.arquetipo || 'sin_giro', token: p.token, opciones: (p.opciones || []).map((o, i) => ({ letra: o.letra, n: i + 1 })), assets, conDetalle: detalle === 'todos' || detalle.includes(quien) }).catch((x) => L(`error ${quien} ${x.message}`));
  }
  for (const [g, t] of Object.entries(total)) L(`total ${g} ${JSON.stringify(t)}`);
  for (const [g, m] of Object.entries(matriz)) for (const [l, x] of Object.entries(m)) L(`matriz ${g} ${l} ${JSON.stringify(x)}`);
  L('listo');
  return { total, matriz };
}
