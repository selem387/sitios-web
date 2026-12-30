// Un negocio, un operador (22-dic-2026, Sebastián: "una vez que una operadora le da a editar propuestas de un negocio ese negocio
// queda asignado a esa operadora y los otros operadores no pueden verlo más en sus listados").
// - Se asigna al abrir su editor, venga de la lista o de una liga. El primero que llega se lo queda, aunque entren al mismo tiempo.
// - También al escribirle desde Negocios, si nadie lo tenía (26-dic-2026): lo que conteste le llega a quien le escribió (avisos_quien.js).
// - La cuenta general ve todo ("ve todo"), nunca se topa con el cartel y no se queda con ninguno por mirarlo o editarlo. Al aprobarlo o
//   escribirle sí, si nadie lo tenía (27-dic-2026, Sebastián: "yo puedo también aprobar negocios y esos negocios se atribuyen a mí").
// - Solo la cuenta general lo libera (23-dic-2026, por si alguien lo tocó por error): vuelve al listado de todas las operadoras.
// - `operadora` es otra cosa: a quién se le mandó la revisión y desde qué número sale el WhatsApp. Aquí no se toca.
import * as pdb from './db.js';

export const COLUMNAS = ['asignado_a text', 'asignado_en timestamptz', 'anuncio_en timestamptz'];
export const AJENO = 'Este negocio está asignado a otro operador.';

/** Con qué se reconoce a un operador: su correo, o sus cuentas si entró con celular. La primera es la que se guarda. */
export const claves = (cuenta) => [cuenta?.email ? String(cuenta.email).toLowerCase() : null, ...[cuenta?.id, ...(cuenta?.ids || [])].filter(Boolean).map((x) => `cuenta:${x}`)].filter(Boolean);
const general = (cuenta) => !cuenta || cuenta.operador === 'general';

/** ¿Es de otro operador? El que llegó por el anuncio (27-dic-2026, Sebastián: son líneas distintas) solo lo ve la cuenta general, hasta que se le asigne a alguien. */
export const ajeno = (n, cuenta) => Boolean(n?.asignado_a || n?.anuncio_en) && !general(cuenta) && !claves(cuenta).includes(n.asignado_a);

/** ¿Lo tiene asignado él? La cuenta general ve todos, también los que nadie tiene. */
export const suyo = (n, cuenta) => general(cuenta) || Boolean(n?.asignado_a && claves(cuenta).includes(n.asignado_a));

/** Se lo queda si nadie lo tiene. aprueba: lo aprobó o le escribió; entonces la cuenta general también se lo queda. → true si puede seguir; false si ya es de otro. */
export async function tomar(n, cuenta, { q = pdb.q, aprueba = false } = {}) {
  if (general(cuenta) && !(aprueba && cuenta?.email)) return true;
  // El que ya se le dio a otra operadora (hoy, Blanca) sigue siendo para ella: si pasara a la general, también cambiaría con qué marca se le escribe.
  if (general(cuenta) && n.operadora && n.operadora.toLowerCase() !== (await import('./operadora.js')).CORREO_OPERADORA()) return true;
  const [yo] = claves(cuenta);
  if (!yo) return !n.asignado_a;
  await (await import('./negocios.js')).migrarNegocios({ q });
  // Una sola instrucción: si dos entran a la vez, la base deja pasar a uno.
  const r = (await q(`UPDATE prospeccion.negocios SET asignado_a = $2, asignado_en = now() WHERE id = $1 AND asignado_a IS NULL${general(cuenta) ? '' : ' AND anuncio_en IS NULL'} RETURNING id`, [n.id, yo])).rows;
  if (r.length) { console.log(`[negocios] ${n.folio} asignado a ${yo}`); return true; }
  const a = (await q(`SELECT asignado_a, anuncio_en FROM prospeccion.negocios WHERE id = $1`, [n.id])).rows[0];
  return !ajeno(a, cuenta);
}

/** Solo la cuenta general libera. Aquí no vale "sin cuenta": hace falta que lo sea. */
export const puedeLiberar = (cuenta) => cuenta?.operador === 'general';
export const NO_LIBERA = 'Solo la cuenta general puede liberar un negocio.';
/** Deja el negocio sin operador. No cambia nada más de él. */
export async function liberar(n, cuenta, { q = pdb.q } = {}) {
  if (!puedeLiberar(cuenta)) return { ok: false, motivo: NO_LIBERA };
  const mensaje = `${n.nombre} quedó libre. Ya aparece en el listado de todas las operadoras.`;
  const r = (await q(`UPDATE prospeccion.negocios SET asignado_a = NULL, asignado_en = NULL WHERE id = $1 AND asignado_a IS NOT NULL RETURNING id`, [n.id])).rows;
  if (!r.length) return { ok: true, ya: true, mensaje };
  console.log(`[negocios] ${n.folio} liberado, lo tenía ${n.asignado_a || '-'}`);
  return { ok: true, mensaje };
}

/** El cartel. */
export const cartel = async (c, n) => c.html((await import('./negocios_pagina.js')).paginaAviso(n.nombre, 'Este negocio está asignado a otro operador', 'Regresar al listado de negocios'), 409, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
