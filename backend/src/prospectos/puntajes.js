// Puntajes de la operadora (13-dic-2026, Sebastián: "que Jessica le pueda poner un puntaje del uno al 10 a cada
// propuesta… presentaremos siempre las mejores propuestas primero y las menos puntuadas después").
// El puntaje vigente vive en prospeccion.negocios.puntajes ({"3": 8}); cada calificación queda además en
// prospeccion.puntajes con la plantilla (letra) y el giro, para saber después qué plantillas gustan más.
import * as pdb from './db.js';

let listo = false;
export async function migrarPuntajes() {
  if (listo) return;
  await pdb.migrar();
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS puntajes jsonb`);
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.puntajes (
    id serial PRIMARY KEY, creado timestamptz NOT NULL DEFAULT now(), negocio_id int NOT NULL, opcion int NOT NULL,
    letra text, giro text, puntaje int NOT NULL CHECK (puntaje BETWEEN 1 AND 10), operadora text, canal text)`);
  await pdb.q(`CREATE INDEX IF NOT EXISTS puntajes_letra ON prospeccion.puntajes (letra)`);
  listo = true;
}

/** Map opción → puntaje vigente (1 a 10). */
export function puntajesDe(n) {
  const p = n?.puntajes && typeof n.puntajes === 'object' ? n.puntajes : {};
  const m = new Map();
  for (const [k, v] of Object.entries(p)) {
    const i = Number(k), x = Number(v);
    if (Number.isInteger(i) && i >= 1 && Number.isInteger(x) && x >= 1 && x <= 10) m.set(i, x);
  }
  return m;
}

/** Ordena opciones {i}: primero las calificadas de mayor a menor (empates en su orden), después las sin puntaje. */
export function ordenarPorPuntaje(n, ops) {
  const p = puntajesDe(n);
  return [...ops].sort((a, b) => {
    const pa = p.get(a.i), pb = p.get(b.i);
    if (pa != null && pb != null && pa !== pb) return pb - pa;
    if ((pa != null) !== (pb != null)) return pa != null ? -1 : 1;
    return a.i - b.i;
  });
}

/** Valida [{numero, puntaje}] contra las opciones del negocio. Devuelve {validas, errores}. */
export function validarCalificaciones(n, calificaciones) {
  const total = (n?.opciones || []).length;
  const validas = new Map(), errores = [];
  for (const c of Array.isArray(calificaciones) ? calificaciones : []) {
    const i = Number(c?.numero), x = Number(c?.puntaje);
    if (!(Number.isInteger(i) && i >= 1 && i <= total)) { errores.push(`No existe la propuesta ${c?.numero}; hay ${total}.`); continue; }
    if (!(Number.isInteger(x) && x >= 1 && x <= 10)) { errores.push(`El puntaje de la ${i} debe ser un número entero del 1 al 10.`); continue; }
    validas.set(i, x);
  }
  return { validas, errores };
}

/** Guarda las calificaciones (las nuevas reemplazan a las anteriores de esa misma propuesta). */
export async function calificar(n, calificaciones, { operadora = null, canal = 'chat' } = {}) {
  const { validas, errores } = validarCalificaciones(n, calificaciones);
  if (!validas.size) return { ok: false, motivo: errores.join(' ') || 'No vino ninguna calificación.' };
  await migrarPuntajes();
  const nuevos = Object.fromEntries(puntajesDe(n));
  for (const [i, x] of validas) {
    nuevos[i] = x;
    const o = n.opciones[i - 1] || {};
    await pdb.q(`INSERT INTO prospeccion.puntajes (negocio_id, opcion, letra, giro, puntaje, operadora, canal) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [n.id, i, o.letra || null, n.giro || null, x, operadora, canal]);
  }
  await pdb.actualizar(n.id, { puntajes: nuevos });
  const orden = ordenarPorPuntaje({ puntajes: nuevos }, (n.opciones || []).map((_, k) => ({ i: k + 1 }))).map((o) => o.i);
  return { ok: true, puntajes: nuevos, orden_para_el_negocio: orden, ...(errores.length ? { no_guardadas: errores } : {}) };
}

/** Promedio por plantilla (letra) y giro, con la última calificación de cada propuesta. */
export async function resumenPlantillas() {
  await migrarPuntajes();
  return (await pdb.q(`SELECT letra, giro, count(*)::int calificaciones, round(avg(puntaje)::numeric, 1)::float promedio
    FROM (SELECT DISTINCT ON (negocio_id, opcion) * FROM prospeccion.puntajes ORDER BY negocio_id, opcion, id DESC) u
    GROUP BY letra, giro ORDER BY promedio DESC, calificaciones DESC`)).rows;
}
