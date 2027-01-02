// Fallas de la voz que se notan al oír el video (27-dic-2026, Tinoc Café: "Esa frase dura poco" salió "Esa frafradura poco").
const PALABRAS = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-zñ]{3,}/g) || [];
/** La palabra en la que se trabó, o null: una que no está en el guion y repite un pedazo seguido ("frafradura", "co-co-con"). */
export function trabada(p, oido) {
  const guion = new Set(PALABRAS([...(p.escenas || []).map((e) => `${e.voz} ${e.pantalla}`), p.cta?.voz, p.cta?.titulo, p.texto].join(' ')));
  const cortada = String(oido || '').match(/(?<![\p{L}])(\p{L}{1,4})(?:[-…]+ ?\1){1,}\p{L}*/iu)?.[0];
  return PALABRAS(oido).find((x) => x.length >= 6 && !guion.has(x) && /^([a-zñ]{2,4})\1[a-zñ]/.test(x)) || cortada || null;
}

/* ---------------- El nombre del negocio (2-ene-2027) ----------------
 * En 11 de 27 videos de "Gertrudis Caffè" la voz decía algo como "Gertrude's": al ver "Caffè" leía el nombre entero en inglés. Quien hace la voz decide el idioma por cómo está
 * escrito, así que se le manda escrito en español y, en esa frase, se le dice cómo leerlo (plantillas.js). En pantalla
 * y en el texto el nombre va siempre como es; donde la voz también se pinta de subtítulo (video_spec), se le manda como es y solo se le dice cómo leerlo. */
const llano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ACENTO = { à: 'á', è: 'é', ì: 'í', ò: 'ó', ù: 'ú', â: 'á', ê: 'é', î: 'í', ô: 'ó', û: 'ú' }, AGUDO = /[àèìòùâêîôû]/i;
/** "Caffè" → "Café", "Trattoria" → "Tratoria". Lo que está en inglés se queda ("Coffee"): así se dice. */
export function enEspanol(w) {
  const marca = AGUDO.test(w), x = String(w).replace(/[àèìòùâêîôû]/gi, (c) => { const a = ACENTO[c.toLowerCase()]; return c === c.toLowerCase() ? a : a.toUpperCase(); });
  return marca || (/([bfmpt])\1/i.test(x) && /[aio]$/i.test(x)) || /^caffe$/i.test(x) ? x.replace(/([bcfmpt])\1/gi, '$1').replace(/^(caf)e$/i, '$1é') : x;
}
/** Algo de su nombre no parece español: a esa frase se le dice en qué idioma va. */
const OTRO = /[àèìòùâêîôûäëïöç]|([bfmpst])\1|[kw]|sh|th|oo|ee|ck|ph|eau|oulang|['’]|(?:ing|ry|ty|ly|ght|and)(?!\p{L})|(?<!\p{L})(?:x(?![aeiouáéíóú])|(?:le|les|chez|du|petit\p{L}*|patisserie|bistro|ristorante|gelato)(?!\p{L}))/iu;
export const pareceDeOtro = (nombre) => OTRO.test(String(nombre || ''));
const partes = (nombre) => String(nombre || '').match(/[\p{L}\p{N}]+/gu) || [];
const COMUNES = /^(el|la|los|las|de|del|y|and|the|cafe|caffe|cafeteria|coffee|restaurante|restaurant|ristorante|trattoria|salon|estetica|barberia|barber|bar|cocina|casa|taqueria|tacos|pizzeria|pizza|panaderia|pasteleria|burger|hamburguesas|studio|estudio|beauty|spa|doña|don|san|santa|shop|house|grill|bakery)$/;
/** La palabra que lo distingue: "Gertrudis" en "Gertrudis Caffè". */
export const loSuyo = (nombre) => partes(nombre).filter((w) => w.length > 3 && !COMUNES.test(llano(w)));
/** La frase como se le manda a la voz: si dice su nombre, escrito como se lee en español. */
export function conSuNombre(voz, nombre) {
  const por = new Map(partes(nombre).filter((w) => enEspanol(w) !== w).map((w) => [llano(w), w]));
  return por.size ? String(voz || '').replace(/[\p{L}\p{N}]+/gu, (w) => (/^\p{Lu}/u.test(w) && por.has(llano(w)) ? enEspanol(AGUDO.test(w) ? w : por.get(llano(w))) : w)) : String(voz || '');
}
export const loNombra = (voz, nombre) => { const t = new Set(partes(voz).map(llano)), l = loSuyo(nombre); return (l.length ? l : partes(nombre).filter((w) => w.length > 2)).some((w) => t.has(llano(w))); };
/**
 * ¿Se graba otra vez por su nombre? Cada vez es otro video pagado. Hasta dos por negocio mientras ninguna segunda toma lo haya dicho bien: si no se arregla, es cómo lo escribe quien
 * transcribe. Si sí sirve, hasta cuatro. Se cuenta con lo que quedó en cada publicación (nombre_otra: 'va' | 'bien' | 'mal'), así que un reinicio no empieza de cero.
 */
export const puedeRepetirNombre = (pubs) => { const l = (pubs || []).map((p) => p.nombre_otra).filter(Boolean); return l.length < (l.includes('bien') ? 4 : 2); };
/** Cómo suena, más o menos: "Gertrúdis" y "jertrudis" son lo mismo; "Gertrude's" no. */
const suena = (t) => llano(t).replace(/['’]/g, '').replace(/h/g, '').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/g(?=[ei])/g, 'j').replace(/z|c(?=[ei])/g, 's').replace(/qu|k|c/g, 'k').replace(/y\b/g, 'i').replace(/(.)\1/g, '$1');
const distancia = (a, b) => { let f = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const g = [i]; for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); f = g; } return f[b.length]; };
/**
 * Su nombre se oyó de otra forma: se compara con lo que se transcribió. Solo cuenta si se oyó algo muy parecido y ninguna vez bien. → { oyo, nombre, cuales: [frases que lo dicen] } | null
 */
export function nombreMal(p, nombre, oido) {
  const frases = [...(p.escenas || []).map((e, i) => [i, e.voz]), ['cta', p.cta?.voz]], oidas = String(oido || '').match(/[\p{L}\p{N}]+(?:['’]\p{L}+)?/gu) || [], guion = new Set(frases.flatMap(([, v]) => partes(v).map(suena)));
  for (const w of loSuyo(nombre)) {
    const cuales = frases.filter(([, v]) => partes(v).some((x) => llano(x) === llano(w))).map(([k]) => k), s = suena(w); if (!cuales.length || oidas.some((x) => suena(x) === s)) continue;
    const oyo = oidas.find((x) => { const y = suena(x); return !guion.has(y) && y.length > 3 && distancia(y, s) <= (s.length >= 6 ? 2 : 1); });
    if (oyo) return { oyo, nombre: w, cuales };
  }
  return null;
}
