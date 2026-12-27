// Ideas solo para fechas especiales (27-dic-2026, Sebastián, por el ejemplo de Cafetería Impala: "eso es algo que tiene mucho que ver con un
// evento en específico y con un descuento muy importante"). Un pico por un aniversario, la Navidad o un 50% no dice qué funciona cualquier día.
// Se decide aquí, sin IA y al leer, así vale igual para las fórmulas ya guardadas. Lo que diga la IA en `ocasion` solo puede agregar marcas.
const HOY = /\b(aniversarios?|inaugura\w*|(gran|nueva) apertura|navid\w*|nochebuena|posadas?|decembrin\w*|villancicos?|a[ñn]o nuevo|fin de a[ñn]o|(d[ií]a|rosca|noche|partir la rosca) de (los )?reyes|reyes magos|san valent[ií]n|14 de febrero|carnaval|cuaresma|semana santa|halloween|hanal pixan|d[ií]a (de (las madres|la madre|(los )?muertos|la mujer|la (hamburguesa|pizza))|del? (ni[ñn]\w*|padres?|amor|taco|caf[eé]|sushi)|mundial|internacional|nacional)|buen fin|black friday|s[uú]per ?bowl|fiestas? patrias?|el grito|edici[oó]n limitada|solo (por )?hoy|[uú]nico d[ií]a|temporada|(?<!\b(y|o|e|d[ií]as?|[aá]bados?|omingos?),? )festiv[ao]s?|festividades|fiestas decembrinas|concierto|festival|mundialista)\b/iu, ADORNO = /[🎄🎅🤶🎃]/u;
const PORCIENTO = /\b(\d{1,2})\s?(?:%|por ciento)/gi;
const REGALA = /\b[2-5]\s?[x×]\s?[1-4]\b|\b(dos|tres|cuatro) por (uno|dos|tres)\b|\bmitad de precio\b|\ba (la )?mitad\b(?! de(l)? (camino|la|d[ií]a|semana|mes))|\b(sorteo|sorteamos|giveaway|rifa|regalamos|te regala\w*|de regalo|cortes[ií]a de la casa|sin costo)\b|(?<!\b(env[ií]os?|wifi|wi-fi|estacionamiento|entrada|parking) )\bgratis\b/i;
/** De aquí para arriba, un descuento es la razón del pico. */
export const GRANDE = 25;
/** En la forma: si para usarla hay que tener un evento o una promoción, tampoco es de todos los días. */
const PIDE_EVENTO = /\b(evento|eventos|celebraci[oó]n|celebraciones|conmemora\w*|cumplea[ñn]os|fecha especial|ocasi[oó]n especial|estacional)\b/i, PIDE_PROMO = /\b(promo|promoci[oó]n|promociones|descuentos?|ofertas?|rebajas?|cup[oó]n|cupones|beneficio exclusivo|precio especial|ahorr\w+)\b/i;

const sinEtiquetas = (t) => String(t || '').replace(/#[\p{L}\p{N}_]+/gu, ' ');
const descuento = (t) => REGALA.exec(t)?.[0] || [...t.matchAll(PORCIENTO)].find((x) => Number(x[1]) >= GRANDE)?.[0] || null;
/**
 * Por qué destacó un hallazgo, si fue por un evento o un descuento grande. → { evento, descuento } con el trozo, o null. De un anuncio se miden
 * los días que lleva activo, no un pico: que traiga un arbolito o un agua gratis no explica que dure.
 */
export function picoDe(h) {
  const t = sinEtiquetas(`${h?.texto || ''} ${h?.dice || ''}`), anuncio = h?.tipo === 'anuncio', evento = HOY.exec(t)?.[0] || (!anuncio && ADORNO.exec(t)?.[0]) || null;
  const d = descuento(anuncio ? t.replace(/\bgratis\b|\bsin costo\b/gi, ' ') : t);
  return evento || d ? { evento, descuento: d } : null;
}
/**
 * ¿La fórmula es solo para fechas especiales? Sí, si su forma pide un evento o una promoción, o si todo de donde salió fue un pico así. Una que
 * también se vio en una publicación cualquiera sigue siendo de todos los días. → { es: 'evento' | 'descuento' | 'evento y descuento', por } | null
 */
export function especialDe(f, hallazgos = []) {
  const forma = [f.nombre, f.gancho, ...(f.pasos || [])].join(' . '), suyos = (f.evidencias || []).map((id) => hallazgos.find((h) => h.id === id)).filter(Boolean), picos = suyos.map(picoDe);
  const todos = suyos.length > 0 && picos.every(Boolean);
  const evento = HOY.exec(forma)?.[0] || PIDE_EVENTO.exec(`${f.nombre} . ${f.gancho}`)?.[0] || (todos && picos.find((p) => p.evento)?.evento) || (f.ocasion === 'evento' && 'lo dijo la IA') || null;
  const desc = descuento(forma) || PIDE_PROMO.exec(forma)?.[0] || (todos && picos.find((p) => p.descuento)?.descuento) || (f.ocasion === 'descuento' && 'lo dijo la IA') || null;
  return evento || desc ? { es: [evento && 'evento', desc && 'descuento'].filter(Boolean).join(' y '), por: [evento, desc].filter(Boolean).join(', ') } : null;
}
/** Las fórmulas de un estudio, con `especial` puesto en las que lo son. */
export const conMarca = (formulas, hallazgos) => (formulas || []).map((f) => { const e = especialDe(f, hallazgos); return e ? { ...f, especial: e.es, especial_por: e.por } : f; });
