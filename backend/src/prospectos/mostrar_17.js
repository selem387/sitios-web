// 22-dic-2026 (Sebastián: "si" a corregir las 17 propuestas que no aparecían). Ya rehechas y abiertas una por una en
// computadora y celular: las de BUENAS pasan a verse en la página del negocio (se marca su revisión como aprobada). Solo
// eso: no aprueba el envío, no cambia las demás propuestas y no le escribe a nadie.
import * as pdb from './db.js';
import { unir } from './revisar_faltantes.js';

export const BUENAS = [
  ['62zsfr', 5, 'CE'], ['dz35xs', 5, 'CE'], ['t5cwj3', 5, 'CG'], ['pkmbak', 6, 'CE'], ['pkmbak', 7, 'CF'], ['pkmbak', 8, 'CG'],
  ['6yg3pc', 5, 'CE'], ['3h32t7', 5, 'CE'], ['3h32t7', 6, 'CF'], ['6354qd', 5, 'CE'], ['2ww53h', 6, 'CF'],
  ['62zsfr', 6, 'P'], ['6yg3pc', 6, 'P'], ['76e6s9', 6, 'CE'], ['zewrfc', 6, 'AG'], ['bn58uy', 6, 'CF'], ['2uub36', 5, 'Z'],
].map(([folio, numero, letra]) => ({ folio, numero, letra }));

/** La propuesta aprobada en la revisión vigente. null si ya no es la misma plantilla o ya estaba aprobada. */
export function conPase(opciones, letraActual, { numero, letra }) {
  if (letraActual !== letra) return null;
  const o = (opciones || []).find((x) => Number(x.numero) === numero);
  if (o && o.letra === letra && o.ok === true) return null;
  return unir(opciones, [{ ...(o?.letra === letra ? o : {}), numero, letra, ok: true, motivos: [], vista_a_mano: true }]);
}

/** Una vez por propuesta: las que se agreguen después a la lista también pasan. */
export async function mostrar17UnaVez({ clave = 'mostrar_17_22dic', lista = BUENAS, ra = null } = {}) {
  if (!pdb.activo()) return;
  const llave = (x) => `${clave}_${x.folio}_${x.letra}`;
  const hechas = new Set((await pdb.q(`SELECT clave FROM prospeccion.config WHERE clave LIKE $1`, [`${clave}\\_%`])).rows.map((r) => r.clave));
  const faltan = lista.filter((x) => !hechas.has(llave(x)));
  if (!faltan.length) return;
  const RA = ra || await import('./revision_auto.js');
  for (const x of faltan) {
    const n = await pdb.porFolio(x.folio);
    const vigente = n && await RA.revisionVigente(n);
    const nuevas = vigente && conPase(vigente.opciones, (n.opciones || [])[x.numero - 1]?.letra, x);
    if (nuevas) await RA.guardarRevision(n, nuevas);
    console.log(`[mostrar17] ${x.folio} · ${x.numero} (${x.letra}): ${nuevas ? 'ya se muestra' : !vigente ? 'sin revisión vigente' : 'sin cambio'}`);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [llave(x), new Date().toISOString()]);
  }
  const { bitacoraNegocioVe } = await import('./rutas.js');
  await bitacoraNegocioVe();
}
