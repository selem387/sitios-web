// Sin la letra Spectral (14-dic-2026, Sebastián: "evita usar Spectral"). El catálogo ya no la ofrece; esta vuelta de una vez
// cambia el nombre de la letra en las propuestas que ya existen (y en sus copias .orig y .negocio), en el mismo archivo, así
// que las ediciones de Jessica se quedan. Cambia el par completo igual que el catálogo, para que títulos y texto sigan
// contrastando. Después vuelve a revisar con capturas a los negocios tocados. No avisa a nadie.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { sinLetraProhibida } from '../generador/fuentes.js';

// La pareja que trae la página decide el par nuevo (mismo cambio que en el catálogo).
const MAPAS = [
  ['Familjen Grotesk', { 'Familjen Grotesk': 'Funnel Display', Spectral: 'Funnel Sans' }],
  ['Schibsted Grotesk', { 'Schibsted Grotesk': 'Zalando Sans Expanded', Spectral: 'Zalando Sans' }],
  ['Gabarito', { Gabarito: 'Parkinsans', Spectral: 'Zalando Sans' }],
  ['Hanken Grotesk', { Spectral: 'Ancizar Serif', 'Hanken Grotesk': 'Host Grotesk' }],
];
const POR_DEFECTO = { Spectral: 'Ancizar Serif' };
const SANS = ['Funnel Sans', 'Funnel Display', 'Zalando Sans Expanded', 'Zalando Sans', 'Parkinsans', 'Host Grotesk'];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cambia Spectral (y su pareja) por el par nuevo en un HTML. Devuelve { html, cambio, mapa }. */
export function sinSpectral(html) {
  const h = String(html || '');
  if (!/\bSpectral\b/.test(h)) return { html: h, cambio: false, mapa: null };
  const mapa = (MAPAS.find(([pareja]) => h.includes(pareja)) || [null, POR_DEFECTO])[1];
  const viejos = Object.keys(mapa);
  // Ligas de Google Fonts: cada familia vieja se pide con pesos que la nueva sí tiene (si no, Google rechaza toda la hoja).
  let out = h.replace(new RegExp(`family=(${viejos.map((v) => esc(v.replace(/ /g, '+'))).join('|')})(?::[^&"'\\s<>)]*)?`, 'g'), (m, v, i, s) => {
    const nueva = mapa[v.replace(/\+/g, ' ')];
    const conItalica = /ital/.test(m) && nueva === 'Ancizar Serif';
    return `family=${nueva.replace(/ /g, '+')}${conItalica ? ':ital,wght@0,400;0,500;0,600;0,700;1,400' : ':wght@400;500;600;700'}`;
  });
  out = out.replace(new RegExp(`\\b(${viejos.map(esc).join('|')})\\b`, 'g'), (v) => mapa[v]);
  // La letra genérica de respaldo sigue a la nueva: sans-serif para las sans, serif para Ancizar.
  out = out.replace(new RegExp(`(['"])(${SANS.map(esc).join('|')})\\1([^;}"<>]*?)(?<![\\w-])serif\\b`, 'g'), '$1$2$1$3sans-serif');
  out = out.replace(/(['"])Ancizar Serif\1([^;}"<>]*?)\bsans-serif\b/g, '$1Ancizar Serif$1$2serif');
  return { html: out, cambio: out !== h, mapa };
}

async function archivosDe(dir) {
  const r = [];
  for (const token of await fs.readdir(dir).catch(() => [])) {
    const d = path.join(dir, token);
    const st = await fs.stat(d).catch(() => null);
    if (!st?.isDirectory()) continue;
    for (const f of await fs.readdir(d).catch(() => [])) if (/\.(html|orig|negocio)$/.test(f)) r.push({ token, archivo: path.join(d, f) });
  }
  return r;
}

export async function sinSpectralUnaVez({ clave = 'sin_spectral_14dic', tope = 40 } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const tokens = new Set();
  let cambiados = 0;
  for (const { token, archivo } of await archivosDe(DIR_PROPUESTAS)) {
    const html = await fs.readFile(archivo, 'utf8').catch(() => null);
    if (!html) continue;
    const r = sinSpectral(html);
    if (!r.cambio) continue;
    await fs.writeFile(archivo, r.html, 'utf8');
    cambiados++; tokens.add(token);
  }
  console.log(`[sin spectral] archivos cambiados ${cambiados} en ${tokens.size} carpetas`);
  // Los datos de cada opción (brief.marca.propuestas.opciones[].tipografia) y la letra elegida, al par nuevo.
  const negocios = tokens.size ? (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token = ANY($1)`, [[...tokens]])).rows : [];
  for (const n of negocios) {
    if (!n.entrevista_id) continue;
    const e = await edb.obtener(n.entrevista_id).catch(() => null);
    const m = e?.brief?.marca;
    if (!m) continue;
    const ops = (m.propuestas?.opciones || []).map((o) => (o?.tipografia ? { ...o, tipografia: sinLetraProhibida(o.tipografia) } : o));
    const marca = { ...m, ...(m.propuestas ? { propuestas: { ...m.propuestas, opciones: ops } } : {}), ...(m.tipografia_elegida?.titulos ? { tipografia_elegida: sinLetraProhibida(m.tipografia_elegida) } : {}) };
    if (JSON.stringify(marca) !== JSON.stringify(m)) await edb.guardar(e.id, { brief: { ...e.brief, marca } }).catch((err) => console.error('[sin spectral] brief', n.folio, err.message));
  }
  // Revisión con capturas de los negocios tocados (sin avisar a nadie).
  const RA = await import('./revision_auto.js');
  const { buenasVisibles } = await import('./mas_propuestas.js');
  for (const n of negocios.filter((x) => (x.opciones || []).length).slice(0, tope)) {
    const rev = await RA.revisarProspecto(n, { reusar: false }).catch((err) => { console.error('[sin spectral] revisar', n.folio, err.message); return null; });
    if (rev) console.log(`[sin spectral] ${n.folio} ${n.nombre}: buenas visibles ${buenasVisibles(n, rev).map((o) => o.numero).join(',') || 'ninguna'}`);
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  console.log(`[sin spectral] listo · ${negocios.length} negocios`);
}
