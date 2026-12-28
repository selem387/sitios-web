// Lo que la página de un salón no puede afirmar (28-dic-2026, George Márquez Salón: "alisa, fortalece y da brillo sin formol", "recuperar la salud y
// vitalidad del cabello", y nadie lo había dicho). Es la misma regla de sus publicaciones (mes/belleza.js), más lo que se dice de un tratamiento.
import { PROMESAS_SALON } from '../../mes/belleza.js';

const TRATAMIENTO = [/\bformol\b|\bformald\w*|\b(?:sin|cero|0 ?%) (?:qu[ií]micos?|parabenos|sulfatos)\b/i, /\bsalud (?:de|del|y vitalidad|capilar)\b|\bvitalidad\b|\bsan(?:ar|a)\b|\bcura(?:r|n|tiv\w*)?\b/i,
  /\brepar(?:a|an|ar|ador|adora|adores)\b(?! (?:de )?(?:tus |las |una )?u[ñn]a)|\breconstru\w*|\bfortalec\w*|\bregenera\w*|\brestaura(?:r|ci[oó]n|dor\w*)?\b|\bprev(?:iene|ienen|enir)\b/i, /\bdurader\w*|\bgarantiz\w*|\bcertificaci[oó]n\w*|\bcertificad[oa]s? (?:en|por|internacional\w*)\b/i,
  /\bequipo (?:peque[ñn]o|chico|grande|familiar|de (?:\d+|dos|tres|cuatro|cinco|seis))\b/i, /\ba\u00f1os de experiencia\b|\bm[aá]s de \d+ a\u00f1os\b/i, /\breduc\w* el frizz\b|\bbrillo intenso\b(?! para)|\ba profundidad\b/i];
const REGLAS = [...PROMESAS_SALON, ...TRATAMIENTO];
/** Lo que se dice en lugar de una descripción que promete de más. */
export const SIN_PROMESA = ['Escríbenos y te contamos cómo es.', 'Pregúntanos qué incluye.', 'Platícanos qué buscas y te decimos.'];

/** ¿Promete algo que no está en `dicho` (sus reseñas y su historia)? */
export const prometeDeMas = (texto, dicho = '') => REGLAS.some((x) => { const h = x.exec(String(texto || '').replace(/\bno (?:\S+ ){0,3}sin (?:previa )?cita\b/gi, '')); return h && !new RegExp(h[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(dicho); });
/** Quita las frases que prometen de más. */
export const sinPromesaDeSalon = (texto, dicho = '') => (String(texto || '').match(/[^.!?]+[.!?]*/g) || []).filter((f) => !prometeDeMas(f, dicho)).join('').trim();

/** Lo que sí está dicho: sus reseñas y su historia. dueno: además lo que el dueño contó de sus servicios (el brief de Ari); el de un prospecto lo escribió la IA. */
const dichoDe = (brief = {}, dueno = false) => [dueno && JSON.stringify([brief.oferta, brief.faq, brief.negocio]), brief.confianza?.historia_corta, ...(brief.confianza?.testimonios || []).map((t) => t?.texto)].filter(Boolean).join(' · ');
/** El brief y los textos de un salón, sin promesas. Ninguno de los dos se cambia: devuelve copias. vacias: la descripción que promete queda en blanco. */
export function cuidarSalon(brief = {}, textos = {}, { vacias = false, dueno = false } = {}) {
  const dicho = dichoDe(brief, dueno), frases = (l) => l.filter((x) => typeof x !== 'string' || !prometeDeMas(x, dicho)), otra = (t, k) => (t && prometeDeMas(t, dicho) ? (vacias ? '' : SIN_PROMESA[k % SIN_PROMESA.length]) : t);
  const items = (brief.oferta?.items || []).map((x, k) => (x && typeof x === 'object' ? { ...x, descripcion_corta: otra(x.descripcion_corta, k) } : x));
  const variantes = (textos.variantes || []).map((v) => v && { ...v, titular: prometeDeMas(v.titular, dicho) ? '' : v.titular, subtitulo: sinPromesaDeSalon(v.subtitulo, dicho) }), bien = variantes.filter((v) => v?.titular);
  return {
    brief: { ...brief, oferta: { ...brief.oferta, items, diferenciador: sinPromesaDeSalon(brief.oferta?.diferenciador, dicho) }, faq: (brief.faq || []).filter((x) => !prometeDeMas(x?.respuesta, dicho)) },
    textos: { ...textos, sobre: sinPromesaDeSalon(textos.sobre, dicho), variantes: variantes.map((v, k) => (v && !v.titular ? { ...v, titular: bien.length ? bien[k % bien.length].titular : `Tu cita en ${brief.negocio?.nombre || 'el salón'}` } : v)),
      ...(Array.isArray(textos.info) ? { info: frases(textos.info) } : {}), ...Object.fromEntries(['destacados', 'categorias', 'visita'].filter((k) => typeof textos[k] === 'string').map((k) => [k, frases([textos[k]])[0] || ''])),
      ...(textos.descripciones ? { descripciones: Object.fromEntries(Object.entries(textos.descripciones).map(([n, t], k) => [n, otra(t, k)])) } : {}),
      ...(textos.diapositivas ? { diapositivas: textos.diapositivas.filter((x) => !prometeDeMas(`${x?.titular} ${x?.apoyo}`, dicho)) } : {}) },
  };
}

/** Las descripciones que quedaron en blanco, escritas otra vez con una sola llamada corta; la que vuelva a prometer se cambia por una invitación a escribir. */
export async function describirSalon(brief = {}, textos = {}, { pedir }) {
  const limpio = cuidarSalon(brief, textos, { vacias: true }), dicho = dichoDe(brief), de = limpio.textos.descripciones || {};
  const faltan = (limpio.brief.oferta?.items || []).filter((x) => x?.nombre && !x.descripcion_corta && !de[x.nombre]).map((x) => x.nombre);
  if (!faltan.length) return limpio;
  const llaves = faltan.map((n, k) => `s${k + 1}`), props = Object.fromEntries(llaves.map((l) => [l, { type: 'string' }]));
  const d = await pedir({ system: 'Describes servicios de un salón de belleza para su página. Una línea de máximo 80 caracteres por servicio, en español de México, que diga qué se le hace a la clienta o cuándo pedirlo. No digas qué logra ni cuánto dura: nada de reparar, fortalecer, salud, sin formol, garantías, técnicas, marcas ni precios. Sin emojis. Usa las mismas llaves.', contenido: JSON.stringify(Object.fromEntries(faltan.map((n, k) => [llaves[k], n]))), schema: { type: 'object', properties: props, required: llaves }, max_tokens: 700 })
    .then((r) => r?.data || {}).catch((err) => { console.error('[salon] descripciones', err.message); return {}; });
  const nuevas = Object.fromEntries(faltan.map((n, k) => { const t = typeof d[llaves[k]] === 'string' ? d[llaves[k]].trim() : ''; return [n, t && t.length <= 110 && !prometeDeMas(t, dicho) ? t : SIN_PROMESA[k % SIN_PROMESA.length]]; }));
  return { brief: limpio.brief, textos: { ...limpio.textos, descripciones: { ...de, ...nuevas } } };
}
