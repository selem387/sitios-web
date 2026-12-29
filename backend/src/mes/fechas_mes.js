// Pone en el mes de un negocio las publicaciones que hablan de una fecha de Mérida (fechas_locales.js). Con el interruptor
// 'fechas_locales' apagado no hace nada. Cada una pasa por las mismas revisiones que las demás y el negocio la aprueba antes de que salga.
import * as pdb from '../prospectos/db.js';
import { encendido } from '../prospectos/automaticos.js';
import { fechaLocal, sumarDias } from './fechas.js';
import { fechasPara, marca, MARGEN, POR_BLOQUE } from './fechas_locales.js';

/** La idea especial del estudio de su giro para esa fecha; si no hay o falla, se escribe como siempre. */
const conIdea = async (n, x, giro, L) => {
  const idea = await (await import('./estudio/index.js')).ideaParaFecha(n, x, { giro }).catch((e) => { L(`sin idea para ${x.nombre}: ${e.message}`); return null; });
  if (idea) L(`fecha local ${x.nombre}: con la idea "${idea.nombre}" (${idea.id})`);
  return idea ? { ...x, idea } : x;
};
/** El cliente de una agencia puede ser de cualquier ciudad: las fechas de Mérida solo son para los de aquí. */
const deOtroLado = (n) => Boolean(n.agencia) && !n.agencia.yucatan;
async function familia(n) {
  const edb = await import('../entrevista/db.js'), b = (n.entrevista_id && (await edb.obtener(n.entrevista_id))?.brief) || {};
  return (await import('./horarios.js')).familiaDe({ ...n, giro_texto: b.negocio?.giro_texto, subtipo: b.negocio?.subtipo });
}

/** Desde el segundo bloque ya se sabe en qué días cae: se escriben primero, y luego las demás. m: su material. → publicaciones nuevas */
export async function escribirLocales(f, n, m, { escribir, prendido = encendido, fechas, L = () => {}, idea = conIdea } = {}) {
  if (!f.flotante || !f.inicio || n.prueba || deOtroLado(n) || f.publicaciones.some((p) => p.fecha_local) || !(await prendido('fechas_locales'))) return [];
  const out = [];
  for (const y of fechasPara(await familia(n), f.inicio, sumarDias(f.inicio, 29), { ...(fechas ? { fechas } : {}) })) {
    let x = await idea(n, y, m.giro, L);
    const una = async () => (await escribir({ ...m, fecha_local: x }, { cuantas: 1, previas: [...f.publicaciones, ...out], log: L })).publicaciones[0];
    let p = await una();
    // Si con la idea no sale ninguna que pase la revisión, se escribe sin ella.
    if (!p && x.idea) { x = y; p = await una(); }
    L(`fecha local ${x.nombre}, para el ${x.sale}: ${p ? 'escrita' : 'no salió ninguna que pasara la revisión'}`);
    if (p) out.push({ ...p, ...marca(x) });
  }
  return out;
}

/**
 * Al contratar: hasta dos de sus primeras 30 se cambian por una de fecha, en el día que le toca. Solo las que el negocio no ha tocado
 * y que salen dentro de 4 días o más; mientras se hace la nueva se ve la de antes, y si no sale, se queda. → claves de las fechas
 */
export async function sumarLocales(n, { ahora = new Date(), prendido = encendido, fechas, idea = conIdea } = {}) {
  if (n.prueba || deOtroLado(n) || !(await prendido('fechas_locales'))) return [];
  const f = (await pdb.q(`SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND flotante AND inicio IS NOT NULL AND estado='listo' AND calendario IS NOT NULL ORDER BY mes DESC LIMIT 1`, [n.id])).rows[0];
  const C = await import('../calendario/index.js'), cal = f && await C.leer(f.calendario);
  if (!cal?.agenda) return [];
  const ya = f.publicaciones.filter((p) => p.fecha_local).map((p) => p.fecha_local.clave), out = [], fin = sumarDias(f.inicio, 29);
  for (const x of fechasPara(await familia(n), sumarDias(fechaLocal(ahora), MARGEN), fin, { ...(fechas ? { fechas } : {}) })) {
    if (ya.length + out.length >= POR_BLOQUE || ya.includes(x.clave)) continue;
    // Si la de ese día ya la decidió o la corrigieron, la del día siguiente, mientras no pase la fiesta.
    const libre = (d) => f.publicaciones.find((p) => p.estado === 'lista' && !p.fecha_local && !p.oferta && !p.tendencia && !cal.decisiones?.[p.dia] && cal.agenda[p.dia]?.f === d);
    let sale = x.sale, p = libre(sale);
    while (!p && sale < x.vence && sale < fin) { sale = sumarDias(sale, 1); p = libre(sale); }
    if (!p) continue;
    const { anterior: _, ...antes } = p;
    Object.assign(p, marca(await idea(n, { ...x, sale }, '', (t) => console.log(`[mes] ${n.folio} ${t}`))), { anterior: antes, rehecha: true, estrena: true, estado: 'reescribir', nota: '', version: (p.version || 0) + 1, intentos: 0, sin: [], motivo: null, aviso: null });
    out.push(x.clave);
  }
  if (out.length) { await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', intentos=0 WHERE id=$1 AND estado='listo'`, [f.id, JSON.stringify(f.publicaciones)]); console.log(`[mes] ${n.folio} fechas locales: ${out.join(', ')}`); }
  return out;
}

/** Antes de enseñar la nueva: si aprobó la de antes mientras se hacía, esa aprobación ya no vale. */
export async function estrenar(f) {
  const C = await import('../calendario/index.js');
  for (const p of f.publicaciones.filter((x) => x.estrena && x.estado === 'lista')) { if (!p.anterior && p.fecha_local && f.calendario) await C.olvidar(f.calendario, p.dia); delete p.estrena; }
}
