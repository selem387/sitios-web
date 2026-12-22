// 22-dic-2026 (Sebastián, por voz: "Bien." a revisar las propuestas que no aparecen): el negocio ve todas sus propuestas
// (paraNegocio, rutas.js), pero las que pasan de 4 solo salen con la revisión automática aprobada. Esta vuelta le pasa esa
// misma revisión a las que les falta. Solo revisa: no corrige, no regenera, no oculta, no aprueba el envío y no le escribe
// a nadie. La que no pasa sigue sin salir y su motivo queda en la bitácora "[faltantes]".
import * as pdb from './db.js';
import { visibles, paraNegocio, conRevision, letraDe, bitacoraNegocioVe } from './rutas.js';

const SIN_REVISAR = /no se pudo revisar con IA/;

/** Propuestas a la vista que el negocio todavía no ve porque su revisión no las aprueba. */
export function faltantesDe(n) {
  const ve = new Set(paraNegocio(n).map((o) => o.i));
  return visibles(n).filter((o) => !ve.has(o.i) && o.url).map((o) => ({ numero: o.i, letra: letraDe(n, o.i), url: o.url }));
}

/** Une lo nuevo con la última revisión: lo de las demás propuestas se queda igual. */
export function unir(opciones, nuevas) {
  const m = new Map((opciones || []).map((o) => [Number(o.numero), o]));
  for (const x of nuevas) m.set(Number(x.numero), x);
  return [...m.values()].sort((a, b) => a.numero - b.numero);
}

/** Revisa las que le faltan a un negocio y guarda el resultado. → { folio, nombre, pasan:[n], no:[{numero, motivos}] } | null */
export async function revisarFaltantes(n0, { ra = null, fresco = pdb.porId } = {}) {
  const RA = ra || await import('./revision_auto.js');
  const vigente = await RA.revisionVigente(n0);
  const faltan = faltantesDe(await conRevision(n0, { vigente: async () => vigente }));
  if (!faltan.length) return null;
  let nuevas = [];
  if (vigente) {
    for (const o of faltan) {
      let r = await RA.revisarOpcion(n0, o);
      // Si la IA o las capturas no respondieron no es un veredicto: un intento más.
      if (!r.ok && (r.motivos || []).some((m) => SIN_REVISAR.test(m))) r = await RA.revisarOpcion(n0, o);
      nuevas.push(r);
    }
    // Mientras se revisaba pudo cambiar (otra revisión, propuestas nuevas): se une a lo que haya ahora.
    const n = await fresco(n0.id);
    if (!n || n.token !== n0.token) return { folio: n0.folio, nombre: n0.nombre, cambio: true, pasan: [], no: [] };
    nuevas = nuevas.filter((x) => letraDe(n, x.numero) === x.letra);
    await RA.guardarRevision(n, unir((await RA.revisionVigente(n))?.opciones, nuevas));
  } else {
    // Sin revisión vigente: la completa, como la hace el sitio.
    const fila = await RA.revisarProspecto(n0, { reusar: false });
    const nums = new Set(faltan.map((o) => o.numero));
    nuevas = (fila.opciones || []).filter((x) => nums.has(Number(x.numero)));
  }
  const antes = new Map((vigente?.opciones || []).map((o) => [Number(o.numero), o]));
  const previo = (x) => { const a = antes.get(Number(x.numero)); return !a || a.letra !== x.letra ? 'sin revisar' : (a.motivos || []).join('; ') || 'sin motivo'; };
  return {
    folio: n0.folio, nombre: n0.nombre, completa: !vigente,
    pasan: nuevas.filter((x) => x.ok).map((x) => ({ numero: x.numero, letra: x.letra, antes: previo(x) })),
    no: nuevas.filter((x) => !x.ok).map((x) => ({ numero: x.numero, letra: x.letra, motivos: x.motivos || [], antes: previo(x) })),
  };
}

/** Una sola vez por negocio; si un despliegue corta la vuelta, sigue con los que falten. */
export async function revisarFaltantesUnaVez({ clave = 'revisar_faltantes_22dic' } = {}) {
  if (!pdb.activo()) return;
  const hecho = async (k) => (await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [k])).rows.length > 0;
  const marcar = (k, v) => pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [k, v]);
  if (await hecho(clave)) return;
  const decir = (t) => console.log(`[faltantes] ${t}`);
  const lista = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  const cola = [];
  for (const n of lista) if (!await hecho(`${clave}_${n.folio}`) && faltantesDe(await conRevision(n)).length) cola.push(n);
  decir(`${cola.length} negocios por revisar: ${cola.map((n) => n.folio).join(',')}`);
  let pasan = 0, no = 0;
  const trabajador = async () => {
    for (let n = cola.shift(); n; n = cola.shift()) {
      const r = await revisarFaltantes(n).catch((err) => { console.error('[faltantes]', n.folio, err.message); return null; });
      if (!r || r.cambio) { decir(`${n.folio} ${n.nombre}: ${r ? 'cambió mientras se revisaba' : 'no se pudo'}`); continue; }
      pasan += r.pasan.length; no += r.no.length;
      for (const x of r.pasan) decir(`PASA ${r.folio} ${r.nombre} · ${x.numero} (${x.letra})${r.completa ? ' · revisión completa' : ''} · antes: ${x.antes.slice(0, 300)}`);
      for (const x of r.no) decir(`NO PASA ${r.folio} ${r.nombre} · ${x.numero} (${x.letra})${r.completa ? ' · revisión completa' : ''} · ${x.motivos.join(' | ').slice(0, 900)} · antes: ${x.antes.slice(0, 300)}`);
      await marcar(`${clave}_${n.folio}`, JSON.stringify(r));
    }
  };
  await Promise.all([trabajador(), trabajador()]);
  await marcar(clave, new Date().toISOString());
  decir(`listo: pasaron ${pasan}, no pasaron ${no}`);
  await bitacoraNegocioVe();
}

// Al abrir las que pasaron (22-dic-2026) dos traen el nombre del negocio partido a media palabra: la IA lo marcó en la
// revisión anterior y esta vez no lo vio. Es una falla de las reglas (algo cortado dentro de la página): no se muestran.
export const NOMBRE_PARTIDO = [
  { folio: '76e6s9', numero: 6, letra: 'CE', motivo: 'roto: nombre del negocio partido en el sello y en el pie ("Barbac / oa Tulanci / ngo")' },
  { folio: 't5cwj3', numero: 5, letra: 'CG', motivo: 'roto: nombre del negocio partido en la portada de computadora ("RESTAURAN / TE")' },
];

/** Corrige el resultado de esas propuestas en la revisión vigente. Con la misma plantilla y solo si estaban aprobadas. */
export function sinPasar(opciones, { numero, letra, motivo }) {
  const o = (opciones || []).find((x) => Number(x.numero) === numero);
  if (!o || o.letra !== letra || o.ok !== true) return null;
  return unir(opciones, [{ ...o, ok: false, motivos: [motivo] }]);
}

export async function nombrePartidoUnaVez({ clave = 'nombre_partido_22dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const RA = await import('./revision_auto.js');
  for (const x of NOMBRE_PARTIDO) {
    const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = $1`, [x.folio])).rows[0];
    const nuevas = n && sinPasar((await RA.revisionVigente(n))?.opciones, x);
    if (nuevas) await RA.guardarRevision(n, nuevas);
    console.log(`[faltantes] ${x.folio} · ${x.numero}: ${nuevas ? `no se muestra, ${x.motivo}` : 'sin cambio'}`);
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  await bitacoraNegocioVe();
}
