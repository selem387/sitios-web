// Nombres del negocio que caben enteros (22-dic-2026: "TAQUE/RIA" en el óvalo de la CE y "RESTAURAN/TE" en la CG). El
// tamaño sale de la palabra más larga y de cuántos renglones ocupa, así ninguna palabra se parte. Sin navegador: los
// anchos son aproximados, siempre un poco de más.
const ancho1 = (c) => (/[iíjl.,'’|!:;1]/.test(c) ? 0.42 : /[mwMW@%]/.test(c) ? 1.02 : /[A-ZÁÉÍÓÚÜÑ&]/.test(c) ? 0.8 : /[ftrsI]/.test(c) ? 0.54 : /\s/.test(c) ? 0.32 : 0.65);
/** Ancho en em de un texto en letra normal; k ajusta para letras más angostas (0.62, las condensadas) o más anchas. */
export const anchoEm = (texto, k = 1) => [...String(texto || '')].reduce((s, c) => s + ancho1(c), 0) * k;
/** Renglones que ocupa a un tamaño dado, o Infinity si una palabra no cabe entera. */
export function renglones(texto, tam, ancho, k = 1) {
  const ps = String(texto || '').trim().split(/\s+/).filter(Boolean).map((p) => anchoEm(p, k) * tam);
  if (ps.some((x) => x > ancho)) return Infinity;
  let n = 1, x = 0;
  const e = 0.32 * k * tam;
  for (const p of ps) { if (x && x + e + p > ancho) { n++; x = p; } else x += (x ? e : 0) + p; }
  return n;
}
/** El tamaño más grande, entre min y max, con el que el nombre cabe en ancho × alto. Todo en la misma unidad. */
export function tamanoQueCabe(texto, { ancho, alto = Infinity, max, min = 1, interlinea = 1, k = 1 }) {
  for (let t = max; t > min; t -= max / 100) {
    const n = renglones(texto, t, ancho, k);
    if (Number.isFinite(n) && n * t * interlinea <= alto) return Math.floor(t * 100) / 100;
  }
  return min;
}
/** Ancho en em de la palabra más larga (para calc() cuando el ancho depende de la pantalla). */
export const palabraMasLarga = (texto, k = 1) => Math.max(1, ...String(texto || '').split(/\s+/).map((p) => anchoEm(p, k)));
