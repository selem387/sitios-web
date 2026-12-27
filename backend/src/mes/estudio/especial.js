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
// En qué fecha del calendario (fechas_locales.json, campo `ocasion`) entra cada idea especial (27-dic-2026, Sebastián: "Sí, hazlo así").
const FIESTAS = [['posadas', /\bposadas?\b/i], ['navidad', /\b(navid\w*|nochebuena|decembrin\w*|villancicos?)\b|[🎄🎅🤶]/iu], ['reyes', /\b(d[ií]a|rosca|noche) de (los )?reyes\b|\breyes magos\b/i], ['candelaria', /\b(candelaria|tamalada)\b/i],
  ['amor', /\b(san valent[ií]n|14 de febrero|d[ií]a del amor)\b/i], ['muertos', /\b(d[ií]a de (los )?muertos|hanal pixan|ancestral\w*)\b/i], ['madres', /\bd[ií]a de (las madres|la madre)\b/i], ['padre', /\bd[ií]a del padre\b/i], ['nino', /\bd[ií]a del? ni[ñn]\w*/i], ['patrias', /\b(fiestas? patrias?|el grito)\b/i], ['halloween', /\bhalloween\b|🎃/iu]];
/** Días que cambian con cada negocio o cada cliente: no están en ningún calendario. */
const PROPIOS = /\b(aniversarios?|inaugura\w*|(gran|nueva) apertura|cumplea[ñn]os)\b/i;
/** Un gancho con el hueco de la ocasión ("[una festividad]") sirve para la que toque. */
const HUECO = /\[[^\]]*\b(ocasi[oó]n|festividad|celebraci[oó]n|temporada|fiesta)\b[^\]]*\]/i;
const fiesta = (t) => FIESTAS.find(([, re]) => re.test(t))?.[0] || null;
/** La fecha de una idea especial: una clave de FIESTAS, 'cualquiera' si se adapta a la que toque, o null si no tiene (se queda guardada). */
export function fechaDeIdea(f, hallazgos = []) {
  const forma = [f.nombre, f.gancho, ...(f.pasos || [])].join(' . '), suyos = (f.evidencias || []).map((id) => hallazgos.find((h) => h.id === id)).filter(Boolean);
  if (PROPIOS.test(forma)) return null;
  if (HUECO.test(f.gancho)) return fiesta(f.gancho) || 'cualquiera';
  if (fiesta(forma)) return fiesta(forma);
  const l = suyos.filter(picoDe).map((h) => { const t = sinEtiquetas(`${h.texto || ''} ${h.dice || ''}`); return PROPIOS.test(t) ? null : fiesta(t) || (/-12-/.test(String(h.fecha || '')) && HOY.test(t) ? 'navidad' : null); });
  return l.length && l.every((x) => x === l[0]) ? l[0] : null;
}
/** ¿Esta promoción confirmada es de las grandes? Solo con una así se usa una idea que vive de un descuento. */
export const ofertaGrande = (o) => o?.tipo === 'promocion' && Boolean(descuento(String(o.texto || '')));
// Lo que la idea pide tener, además del descuento: si la promoción confirmada no lo dice, esa idea no le queda. La que salió de un evento con
// descuento (Impala: aniversario a la mitad) pide que la promoción sea de un evento.
const PIDE = [[/\b[2-5]\s?[x×]\s?[1-4]\b|\bdos por uno\b/i, /\b[2-5]\s?[x×]\s?[1-4]\b|\b(dos|tres) por (uno|dos)\b/i], [/\b(d[ií]a (de la semana|espec[ií]fico)|cada d[ií]a|otro d[ií]a)\b/i, /\b(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?)\b/i], [/\b(plataforma|delivery|aplicaci[oó]n)\b/i, /\b(domicilio|rappi|uber|didi|app)\b/i], [/\baniversarios?\b/i, /\baniversario\b/i], [HUECO, /(?!)/]];
export const leQueda = (f, o) => { const forma = [f.nombre, f.gancho, ...(f.pasos || [])].join(' . '); return (!/evento/.test(f.especial || '') || HOY.test(o.texto)) && PIDE.every(([pide, tiene]) => !pide.test(forma) || tiene.test(o.texto)); };
/** Las fórmulas de un estudio, con `especial` puesto en las que lo son, y en qué fecha entran o si dependen de un descuento. */
export const conMarca = (formulas, hallazgos) => (formulas || []).map((f) => { const e = especialDe(f, hallazgos); return e ? { ...f, especial: e.es, especial_por: e.por, con_descuento: /descuento/.test(e.es), fecha: fechaDeIdea(f, hallazgos) } : f; });
