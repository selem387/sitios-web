// Propuesta fija (17-dic-2026): el sitio en vivo de un prospecto sale de la página EXACTA que el negocio aprobó, no de una
// recién generada. Antes, los cambios hechos en la propuesta (los que pide el negocio por WhatsApp y los del equipo) se
// escribían solo en <DATA_DIR>/propuestas/<token>/<letra>.html y el sitio los perdía: el generador volvía a armar la página.
// - Al crear el sitio se guarda en sitios_propuestas el HTML de cada propuesta tal como está en ese momento, junto con lo
//   que entró al generador (brief y fotos en uso).
// - Al mostrarlo: si el dueño no ha cambiado nada, sale esa página. Si cambió algo en su panel o por chat, se unen las tres
//   versiones (generada al publicar ← aprobada, y generada hoy con sus cambios): se conservan las ediciones de la propuesta
//   y entra lo que cambió el dueño. Donde los dos tocaron lo mismo, manda lo último: lo del dueño.
import fs from 'node:fs/promises';
import path from 'node:path';
import { diff3Merge } from 'node-diff3';
import * as db from '../entrevista/db.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';

let listo = false;
export async function migrarPropuestaFija() {
  if (listo) return;
  await db.q(`CREATE TABLE IF NOT EXISTS sitios_propuestas (sitio_id int NOT NULL, letra text NOT NULL, html text NOT NULL, brief jsonb NOT NULL,
    assets jsonb NOT NULL, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (sitio_id, letra))`);
  listo = true;
}

const letraDeOpcion = (o) => o.etiqueta || o.letra;
const TOKEN_OK = /^[A-Za-z0-9_-]{4,64}$/;
const LETRA_OK = /^[A-Z]{1,2}\d?$/;

/** Guarda las propuestas de la entrevista tal como están hoy. Solo prospectos (los únicos que se editan así). → letras */
export async function fijarPropuestas(sv, entrevista, { dir = DIR_PROPUESTAS } = {}) {
  const p = entrevista?.brief?.marca?.propuestas;
  if (!entrevista?.metadata?.prospecto || !TOKEN_OK.test(p?.token || '')) return [];
  await migrarPropuestaFija();
  const assets = (await db.assetsDe(entrevista.id)).filter((a) => a.usar && a.origen !== 'dueno').map((a) => a.id);
  const letras = [];
  for (const o of p.opciones || []) {
    const letra = letraDeOpcion(o);
    if (!LETRA_OK.test(letra || '')) continue;
    const html = await fs.readFile(path.join(dir, p.token, `${o.letra || letra}.html`), 'utf8').catch(() => null);
    if (!html || !/<\/html>/i.test(html)) continue;
    await db.q(`INSERT INTO sitios_propuestas (sitio_id, letra, html, brief, assets) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (sitio_id, letra) DO NOTHING`,
      [sv.id, letra, html, JSON.stringify(entrevista.brief), JSON.stringify(assets)]);
    letras.push(letra);
  }
  return letras;
}

export async function propuestaFija(sitioId, letra) {
  if (!letra) return null;
  await migrarPropuestaFija();
  return (await db.q(`SELECT html, brief, assets FROM sitios_propuestas WHERE sitio_id=$1 AND letra=$2`, [sitioId, letra])).rows[0] || null;
}

/** HTML en piezas: cada etiqueta, cada texto y cada regla de estilo por separado. Unidas dan el mismo texto. */
export function piezas(html) {
  const out = [];
  for (const x of String(html).split(/(<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>)/i)) {
    if (/^<(style|script)\b/i.test(x)) out.push(...x.split(/(?<=[;{}\n])/));
    else out.push(...x.split(/(?=<)|(?<=>)/));
  }
  return out.filter((x) => x !== '');
}

const VACIAS = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;
/** ¿Las etiquetas abren y cierran en orden? (los <p>, <li>… sin cerrar cuentan como rotas). */
export function cuadra(html) {
  const pila = [];
  const sin = String(html).replace(/<!--[\s\S]*?-->/g, '').replace(/(<(style|script|svg)\b[^>]*>)[\s\S]*?(<\/\2>)/gi, '$1$3');
  for (const m of sin.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g)) {
    if (VACIAS.test(m[2]) || m[3]) continue;
    if (!m[1]) pila.push(m[2].toLowerCase());
    else if (pila.pop() !== m[2].toLowerCase()) return false;
  }
  return pila.length === 0;
}

/**
 * Une la página aprobada con los cambios del dueño. base = generada al publicar, aprobada = la guardada, actual = generada
 * hoy con lo del dueño. → { html, conflictos, unida }. Si el resultado quedara mal armado, devuelve la actual (unida:false).
 */
export function unir(base, aprobada, actual) {
  if (base === actual) return { html: aprobada, conflictos: 0, unida: true };
  if (base === aprobada) return { html: actual, conflictos: 0, unida: true };
  let conflictos = 0;
  const out = [];
  for (const r of diff3Merge(piezas(aprobada), piezas(base), piezas(actual), { excludeFalseConflicts: true })) {
    if (r.ok) out.push(...r.ok);
    else { conflictos++; out.push(...r.conflict.b); }
  }
  const html = out.join('');
  return cuadra(html) || !cuadra(actual) ? { html, conflictos, unida: true } : { html: actual, conflictos, unida: false };
}
