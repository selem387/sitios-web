// La Espiga (23-dic-2026, Sebastián: "Por supuesto" a cambiar las quejas de clientes que salían como recomendaciones en
// sus propuestas por reseñas buenas y reales de Google). Se quitan las quejas del brief, se completan con reseñas de 4 o 5
// estrellas de su ficha de Google que no traen queja (con su texto, solo recortado por frases), se guarda el brief y se
// rehacen en la misma liga las propuestas que mostraban una queja. Si no alcanzan las buenas, la sección se queda con
// las que hay (o sin reseñas): nunca se inventa una. No le escribe a nadie. Una vez por clave y por letra.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';
import { soloBuenas, muestra } from './resenas_malas.js';

const nombrePila = (s) => String(s || '').trim().split(/\s+/)[0] || '';
const plano = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Reseñas de Google de 4 o 5 estrellas como testimonios del brief (texto original). */
export const deGoogle = (reviews = []) => reviews
  .filter((r) => (r?.rating ?? 0) >= 4)
  .map((r) => ({ nombre: nombrePila(r.authorAttribution?.displayName), texto: String(r.originalText?.text || r.text?.text || '').trim(), fuente: 'Google', estrellas: r.rating }))
  .filter((x) => x.nombre && x.texto.length >= 20);

/** Las buenas que ya tenía y, detrás, las de Google que no repiten ninguna; hasta `max`. */
export function juntar(propias = [], google = [], max = 3) {
  const vistos = new Set(propias.map((x) => plano(x.texto).slice(0, 40)));
  const nuevas = google.filter((x) => { const k = plano(x.texto).slice(0, 40); if (vistos.has(k)) return false; vistos.add(k); return true; });
  return [...propias, ...nuevas].slice(0, max);
}

export async function resenasBuenasUnaVez({ clave, folio }) {
  if (!pdb.activo()) return;
  const L = (t) => console.log(`[sin-quejas] ${folio} ${t}`);
  const hecho = (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length > 0;
  const n = await pdb.porFolio(folio);
  if (!n?.entrevista_id) { L('sin entrevista'); return; }
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { visibles } = await import('./rutas.js');
  const e = await edb.obtener(n.entrevista_id);
  const tes = e?.brief?.confianza?.testimonios || [];
  // Qué propuestas muestran una queja hoy (con el brief de antes).
  const buenasAntes = await soloBuenas(tes);
  const malas = tes.filter((x) => !buenasAntes.includes(x));
  const conQueja = [];
  for (const o of visibles(n)) {
    const html = await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`), 'utf8').catch(() => '');
    const q = malas.filter((x) => muestra(html, x.texto));
    L(`propuesta ${o.i} (${o.letra}): ${q.length ? `muestra ${q.length} queja(s): ${q.map((x) => String(x.texto).slice(0, 70)).join(' | ')}` : 'sin quejas'}`);
    if (q.length) conQueja.push(o.letra);
  }
  if (!hecho) {
    let google = [];
    try { const { fichaGoogle } = await import('./construir.js'); google = await soloBuenas(deGoogle((await fichaGoogle(n.place_id)).reviews)); }
    catch (err) { L(`Google: ${err.message}`); }
    const nuevas = juntar(buenasAntes, google);
    L(`reseñas: tenía ${tes.length} (${malas.length} quejas); de Google sirven ${google.length}; quedan ${nuevas.length}: ${nuevas.map((x) => `${x.nombre || x.autor || '?'}: ${String(x.texto).slice(0, 60)}`).join(' | ')}`);
    await edb.guardar(n.entrevista_id, { brief: { ...e.brief, confianza: { ...(e.brief.confianza || {}), testimonios: nuevas } } });
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify({ antes: tes, despues: nuevas, con_queja: conQueja })]);
  }
  const guardado = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave = $1`, [clave])).rows[0]?.valor;
  const letras = (typeof guardado === 'string' ? JSON.parse(guardado) : guardado)?.con_queja || conQueja;
  const m = await import('./rehacer_aprobadas.js');
  for (const letra of letras) {
    const st = await fs.stat(path.join(DIR_PROPUESTAS, n.token, `${letra}.html`)).catch(() => null);
    const ed = st ? (await pdb.q(`SELECT count(*)::int AS c FROM prospeccion.pedidos_operadora WHERE folio = $1 AND letra = $2 AND creado > $3`, [folio, letra, st.mtime]).catch(() => ({ rows: [{ c: 0 }] }))).rows[0].c : 0;
    if (ed) { L(`${letra}: tiene ${ed} cambios pedidos por la operadora; no se rehace para no perderlos`); continue; }
    await m.rehacerMontejoAJUnaVez({ clave: `${clave}_${letra.toLowerCase()}`, folio, letra, mantener: true });
  }
  L('terminado');
}
