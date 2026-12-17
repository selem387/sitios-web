// 17-dic-2026 (Sebastián: "Sí, claro, complétalos."): los restaurantes que tienen menos de 6 propuestas a la vista se
// completan a 6, igual que Impala: primero las de restaurante que les falten y luego las generales (puente de
// propuestas_html.js). Cada negocio se marca al terminar (completar_seis_<folio>_17dic), así un despliegue a media vuelta
// solo repite el negocio que iba; ese retoma con lo que ya tenga. Nada de esto le escribe a nadie.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

export const HASTA = 6;
export const claveDe = (folio) => `completar_seis_${folio}_17dic`;

/** Corre `trabajo` sobre cada elemento, de `n` en `n` a la vez. */
export async function enParalelo(items, n, trabajo) {
  const cola = [...items];
  const corredores = Array.from({ length: Math.max(1, Math.min(n, cola.length)) }, async () => {
    while (cola.length) { const x = cola.shift(); await trabajo(x); }
  });
  await Promise.all(corredores);
}

/** Elige los negocios a completar: restaurantes con menos de `hasta` a la vista que todavía no se han hecho. */
export async function pendientes({ hasta = HASTA, negocios, visiblesDe, arquetipoDe, hecho }) {
  const out = [];
  const saltados = [];
  for (const n of negocios) {
    if (visiblesDe(n).length >= hasta) continue;
    if (await hecho(n.folio)) continue;
    const giro = await arquetipoDe(n);
    if (giro !== 'restaurante') { saltados.push({ folio: n.folio, nombre: n.nombre, giro }); continue; }
    out.push(n);
  }
  return { pendientes: out, saltados };
}

export async function completarSeisTodos({ hasta = HASTA, concurrencia = 2, deps = {} } = {}) {
  if (!deps.negocios && !pdb.activo()) return null;
  const { visibles } = deps.visiblesDe ? { visibles: deps.visiblesDe } : await import('./rutas.js');
  const negocios = deps.negocios || (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  const arquetipoDe = deps.arquetipoDe || (async (n) => (n.entrevista_id ? (await edb.obtener(n.entrevista_id).catch(() => null))?.brief?.negocio?.arquetipo : null) || null);
  const hecho = deps.hecho || (async (folio) => (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [claveDe(folio)])).rows.length > 0);
  const completar = deps.completar || (async (folio) => (await import('./rehacer_aprobadas.js')).completarAprobadasUnaVez({ clave: claveDe(folio), folio, hasta }));
  const { pendientes: lista, saltados } = await pendientes({ hasta, negocios, visiblesDe: visibles, arquetipoDe, hecho });
  console.log(`[seis] ${lista.length} restaurantes por completar a ${hasta}: ${lista.map((n) => n.folio).join(',')}${saltados.length ? ` · no son restaurante: ${saltados.map((s) => `${s.folio} (${s.giro || 'sin giro'})`).join(', ')}` : ''}`);
  const hechos = [];
  await enParalelo(lista, concurrencia, async (n) => {
    try { await completar(n.folio); } catch (err) { console.error('[seis]', n.folio, err.message); }
    hechos.push(n.folio);
    console.log(`[seis] ${hechos.length}/${lista.length} terminado ${n.folio} ${n.nombre}`);
  });
  if (!deps.negocios) {
    const filas = (await pdb.q(`SELECT folio, nombre, opciones, ocultas, puntajes FROM prospeccion.negocios WHERE folio = ANY($1)`, [lista.map((n) => n.folio)])).rows;
    console.log(`[seis] resumen: ${filas.map((f) => `${f.folio} ${f.nombre}: ${visibles(f).length} visibles (${(f.opciones || []).map((o) => o.letra).join(',')})`).join(' | ')}`);
  }
  return { completados: hechos, saltados };
}
