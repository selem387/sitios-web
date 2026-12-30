// Guardar un cambio sin pisar lo que se guardó mientras se trabajaba (30-dic-2026, caso Tacuara: el editor tardó minutos
// con otro pedido, guardó la página completa como estaba al empezar y se llevó la letra que el cliente acababa de elegir).
// Este módulo no importa nada: funciones puras, se prueban en test/mezcla.test.mjs.

const plano = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const canon = (v) => (Array.isArray(v) ? v.map(canon) : plano(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
/** Mismo contenido, sin importar el orden de las claves (Postgres las reordena). null y "no está" son lo mismo. */
export const igual = (a, b) => JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null));

/**
 * Lleva a `ahora` solo lo que cambió entre `antes` y `nuevo`; lo demás se queda como esté ahora.
 * @param {object} antes  lo que había cuando empezó el trabajo
 * @param {object} nuevo  cómo debe quedar
 * @param {object} ahora  lo que hay guardado en este momento
 * @param {{respetar?: boolean}} o respetar: si alguien ya cambió lo mismo, se queda lo de ahora (al deshacer un intento)
 */
export function mezclar(antes, nuevo, ahora, { respetar = false } = {}) {
  const a = antes || {}, n = nuevo || {}, out = { ...(ahora || {}) };
  for (const k of new Set([...Object.keys(a), ...Object.keys(n)])) {
    if (igual(a[k], n[k])) continue;
    if (k === 'paleta' && plano(out[k]) && (plano(a[k]) || plano(n[k]))) {
      const p = mezclar(a[k], n[k], out[k], { respetar });
      if (Object.keys(p).length) out[k] = p; else delete out[k];
      continue;
    }
    if (respetar && !igual(out[k], a[k])) continue;
    if (n[k] === undefined || n[k] === null) delete out[k]; else out[k] = n[k];
  }
  return out;
}
