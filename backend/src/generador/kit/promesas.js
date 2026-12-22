// 16-dic-2026 (Mare Que Burger, AJ): el texto de la portada decía "recoge en menos de 15 minutos" y el negocio nunca
// dio ese tiempo. Un tiempo o una cantidad de espera que no viene de los datos del negocio es una promesa inventada:
// se quita la oración que la trae (o solo la frase, si es un titular o un botón).
const UNIDAD = '(?:minutos?|mins?\\.?|horas?|hrs?\\.?|segundos?|d[ií]as?)';
const PROMESA = new RegExp(`(?:\\s*(?:en|a)\\s+)?(?:(?:menos de|m[aá]ximo|solo|s[oó]lo|apenas|unos?)\\s+)?(\\d+)\\s*${UNIDAD}(?![\\p{L}])`, 'giu');

// 22-dic-2026 (Crush, Bistró): "Tu antojo listo en minutos" promete tiempo sin cifra. Cuenta igual, salvo que el negocio
// hable de minutos en sus datos.
const VAGA = /(?:\s*(?:en|a los)\s+)(?:(?:pocos|unos|solo|s[oó]lo)\s+)?minutos(?![\p{L}])/giu;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Números de tiempo que aparecen en el texto y no en la fuente (los datos del negocio). */
export function promesasInventadas(texto, fuente = '') {
  const f = norm(typeof fuente === 'string' ? fuente : JSON.stringify(fuente || {}));
  const fuera = [];
  for (const m of String(texto || '').matchAll(PROMESA)) {
    const n = m[1];
    if (!new RegExp(`\\b${n}\\s*${UNIDAD}`, 'iu').test(f)) fuera.push(m[0].trim());
  }
  if (!/minutos/.test(f)) for (const m of String(texto || '').matchAll(VAGA)) fuera.push(m[0].trim());
  return fuera;
}

/** Quita las oraciones con una promesa de tiempo que no está en la fuente. modo 'frase' quita solo la frase. */
export function sinPromesasInventadas(texto, fuente = '', { modo = 'oracion' } = {}) {
  const t = String(texto || '');
  if (!promesasInventadas(t, fuente).length) return t;
  if (modo === 'frase') {
    return t.replace(PROMESA, (m, n) => (promesasInventadas(m, fuente).length ? '' : m)).replace(VAGA, (m) => (promesasInventadas(m, fuente).length ? '' : m)).replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/,\s*([.!?]|$)/g, '$1').trim();
  }
  const oraciones = t.match(/[^.!?]+[.!?]*/g) || [t];
  return oraciones.filter((o) => !promesasInventadas(o, fuente).length).join('').replace(/\s{2,}/g, ' ').trim();
}

// 22-dic-2026 (Crush, restaurante vegano): la portada de Estrellas decía "Hechas con carne jugosa". En un negocio vegano o
// vegetariano ningún texto habla de carne: se quita la oración (o se descarta el titular) salvo que diga que es vegetal.
const ANIMAL = /\b(carnes?|pollo|res|cerdo|puerco|pescados?|mariscos?|camar[oó]n(?:es)?|tocino|jam[oó]n|chorizo|at[uú]n|salm[oó]n)\b/iu;
const VEGETAL = /\b(vegan[oa]s?|vegetal(?:es)?|de soya|plant[- ]based|seit[aá]n|tofu)\b/iu;
// El giro de Google ("Restaurante vegano") no siempre llega al brief (Crush: giro_texto "Restaurante"); también cuentan
// su menú y sus reseñas cuando hablan de lo vegano dos veces o más.
export const esVegano = (brief) => /vegan|vegetarian/i.test(JSON.stringify(brief?.negocio || {}))
  || (JSON.stringify({ o: brief?.oferta || {}, c: brief?.confianza || {} }).match(/vegan|vegetarian/gi) || []).length >= 2;
export const hablaDeCarne = (t) => String(t || '').split(/(?<=[.!?])\s+/).some((o) => ANIMAL.test(o) && !VEGETAL.test(o));
export function sinCarne(texto) {
  const oraciones = String(texto || '').match(/[^.!?]+[.!?]*/g) || [];
  return oraciones.filter((o) => !hablaDeCarne(o)).join('').replace(/\s{2,}/g, ' ').trim();
}
