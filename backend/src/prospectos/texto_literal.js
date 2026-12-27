// Cambios de un texto por otro, sin IA (26-dic-2026, Barbacoa Tulancingo). Yesica pidió "cambia 'Barbacoa deshebrada en
// plato de madera' por 'Barbacoa'" en las 6 propuestas: en la 5 la IA lo hizo AL REVÉS y dijo "aplicado", y en la 1, que
// no trae ese texto, inventó un pedazo que no existe y salió "no se pudo aplicar" (y la asistente lo volvió a intentar).
//  - Si el pedido es SOLO cambiar un texto entre comillas por otro, se hace aquí, exacto, en los textos y en alt/title.
//  - Si ese texto no está en la propuesta, se dice así ({noEsta}) en vez de "no se pudo".
//  - Todo lo demás sigue a la IA, con los pedazos exactos donde sale lo que va entre comillas (pistas).

const sinAcentos = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// Comillas de cualquier tipo. La simple solo abre o cierra si no está pegada a una letra ("Burger's 66" no la parte).
const RE_CITA = /(?<![\p{L}\p{N}])'(.+?)'(?![\p{L}\p{N}])|"([^"]+)"|“([^”]+)”|‘(.+?)’(?![\p{L}\p{N}])|«([^»]+)»/gu;

/** Textos entre comillas de un pedido, en orden: [{texto, i, fin}]. */
export function citas(pedido) {
  return [...String(pedido || '').matchAll(RE_CITA)].map((m) => ({ texto: m.slice(1).find((x) => x != null).trim(), i: m.index, fin: m.index + m[0].length })).filter((c) => c.texto);
}

/** Pares 'X' por 'Y' de un pedido: [{de, a}]. */
export function cambiosDe(pedido) {
  const t = String(pedido || ''), cs = citas(t), out = [];
  for (let k = 0; k + 1 < cs.length; k++) {
    if (/^\s*(?:por|a)\s*$/i.test(t.slice(cs[k].fin, cs[k + 1].i))) { out.push({ de: cs[k].texto, a: cs[k + 1].texto }); k++; }
  }
  return out;
}

const VERBO_CAMBIAR = String.raw`(?:c[aá]mbi|reempl[aá]|sustit[uú]|corr[ií]g|corr[eé]g)\p{L}*`;
const OBJETO = String.raw`(?:(?:el|la|los|las)\s+)?(?:(?:texto|palabra|frase)s?\s+)?`;
const RE_INICIO_CAMBIO = new RegExp(String.raw`^${VERBO_CAMBIAR}\s+${OBJETO}$`, 'iu');
const RE_ENTRE = new RegExp(String.raw`^\s*(?:[,;]\s*(?:y\s+)?|y\s+)(?:${VERBO_CAMBIAR}\s+)?${OBJETO}$`, 'iu');
const RE_INICIO_QUITAR = /^(?:quit|elimin|borr)\p{L}*\s+(?:la|las|el|los)\s+(?:palabra|frase|texto)s?\s+$/iu;
// Lo que puede venir después sin cambiar el sentido ("en todo el texto y en el atributo alt de la imagen correspondiente").
const DE_MAS = new Set('en de del todo todos toda todas el la los las texto textos visible visibles y tambien atributo atributos alt imagen imagenes correspondiente correspondientes pagina propuesta lugares donde aparezca aparezcan aparece'.split(' '));
const sinMas = (cola) => sinAcentos(cola).split(/[^a-z0-9ñ]+/).filter(Boolean).every((w) => DE_MAS.has(w));

/** ¿El pedido es solo un cambio de textos? → {cambiar: [{de, a}]} | {quitar: 'X'} | null (null: lleva algo más, va a la IA). */
export function pedidoLiteral(pedido) {
  const t = String(pedido || '').trim().replace(/^por\s?fa(?:vor)?\s*,?\s*/i, '');
  const cs = citas(t);
  if (!cs.length) return null;
  const inicio = t.slice(0, cs[0].i);
  if (cs.length === 1 && RE_INICIO_QUITAR.test(inicio)) return sinMas(t.slice(cs[0].fin)) ? { quitar: cs[0].texto } : null;
  if (cs.length % 2 || !RE_INICIO_CAMBIO.test(inicio)) return null;
  const pares = cambiosDe(t);
  if (pares.length !== cs.length / 2) return null;
  for (let k = 1; k + 1 < cs.length; k += 2) if (!RE_ENTRE.test(t.slice(cs[k].fin, cs[k + 1].i))) return null;
  return sinMas(t.slice(cs[cs.length - 1].fin)) ? { cambiar: pares } : null;
}

// ---------------- dónde está un texto en la página ----------------
const RE_PIEZA = /<(script|style|svg)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|<\/?[a-z!](?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+|</gi;
const RE_ATRIBUTO = /\s(?:alt|title|aria-label|placeholder)=(?:"([^"]*)"|'([^']*)')/gi;

/** Textos que se leen en la página: nodos de texto y alt/title/aria-label. `trozo` es el pedazo exacto del HTML. */
export function segmentos(html) {
  const out = [], h = String(html || '');
  let etiqueta = '';
  for (const m of h.matchAll(RE_PIEZA)) {
    const p = m[0];
    if (m[1] || p.startsWith('<!--')) { etiqueta = ''; continue; }
    if (p[0] === '<') {
      for (const a of p.matchAll(RE_ATRIBUTO)) if ((a[1] ?? a[2]).trim()) out.push({ texto: a[1] ?? a[2], trozo: a[0], contexto: p });
      etiqueta = p;
    } else if (p.trim()) {
      const antes = h[m.index - 1] === '>' ? '>' : '', despues = h[m.index + p.length] === '<' ? '<' : '';
      out.push({ texto: p, trozo: `${antes}${p}${despues}`, contexto: `${etiqueta}${p}`, nodo: true });
    }
  }
  return out;
}

const IGUALES = { '&': '(?:&amp;|&)', '<': '&lt;', '>': '(?:&gt;|>)', "'": "(?:'|’|&#39;|&#x27;|&apos;)", '’': "(?:'|’|&#39;|&#x27;|&apos;)", '"': '(?:"|“|”|&quot;)' };
const patron = (x) => [...String(x).trim().replace(/\s+/g, ' ')].map((c) => (c === ' ' ? '(?:\\s|&nbsp;|\\u00a0)+' : IGUALES[c] || c.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&'))).join('');
const reDe = (xs) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...xs].sort((a, b) => b.length - a.length).map((x) => `(?:${patron(x)})`).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
const escapar = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plano = (s) => sinAcentos(String(s).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&apos;|’/g, "'").replace(/&quot;|“|”/g, '"')).replace(/\s+/g, ' ').trim();

/** Veces que sale un texto (completo, sin importar mayúsculas) en lo que se lee de la página. */
export const veces = (html, x) => segmentos(html).reduce((s, g) => s + [...g.texto.matchAll(reDe([x]))].length, 0);

const mayus = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
/** El texto nuevo con las mayúsculas de donde estaba el viejo ("nuestras hamburguesas" → "nuestras burguers"). */
function comoEstaba(hallado, de, a) {
  if (hallado.length > 1 && mayus(hallado) && !mayus(de)) return a.toUpperCase();
  const h = hallado[0], d = de[0];
  if (mayus(d) && !mayus(h) && h !== h.toUpperCase()) return a[0].toLowerCase() + a.slice(1);
  if (!mayus(d) && mayus(h)) return a[0].toUpperCase() + a.slice(1);
  return a;
}

function distancia(a, b) {
  let f = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i++) {
    const g = [i];
    for (let j = 1; j <= b.length; j++) g[j] = Math.min(g[j - 1] + 1, f[j] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    f = g;
  }
  return f[b.length];
}
const palabras = (t) => [...new Set(plano(t).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2))];
const casi = (a, b) => a === b || a.replace(/e?s$/, '') === b.replace(/e?s$/, '') || (Math.min(a.length, b.length) >= 5 && distancia(a, b) <= (a.length >= 9 ? 2 : 1));
/** ¿Hay algo parecido (otra ortografía, orden o una palabra de más)? Entonces decide la IA, no se dice "no está". */
function hayParecido(segs, x) {
  const X = palabras(x);
  if (!X.length) return true;
  return segs.some((g) => { const W = palabras(g.texto); return X.filter((w) => W.some((v) => casi(w, v))).length / X.length >= 0.7; });
}
/** ¿El texto está partido entre etiquetas, o en un script o un dibujo? Tampoco se puede decir "no está". */
function escondido(html, segs, x) {
  const p = plano(x), nodos = segs.filter((g) => g.nodo).map((g) => g.texto);
  return plano(nodos.join('')).includes(p) || plano(nodos.join(' ')).includes(p) || plano(html).includes(p);
}

const lista = (xs) => xs.map((x) => `"${x}"`).join(', ').replace(/, ([^,]*)$/, ' y $1');
/**
 * Resuelve sin IA un pedido que solo cambia textos.
 * → null (va a la IA) | {noEsta: true, motivo} | {ediciones: [{buscar, reemplazar}], resumen}
 */
export function resolverLiteral(html, pedido) {
  const p = pedidoLiteral(pedido);
  if (!p) return null;
  const segs = segmentos(html);
  const buscados = p.quitar ? [p.quitar] : p.cambiar.map((c) => c.de);
  const esta = (x) => segs.some((g) => reDe([x]).test(g.texto));
  const faltan = buscados.filter((x) => !esta(x));
  if (faltan.some((x) => escondido(html, segs, x) || hayParecido(segs, x))) return null;
  if (faltan.length === buscados.length) return { noEsta: true, motivo: `el texto ${lista(faltan)} no está en esta propuesta, así que no había nada que cambiar.` };
  if (p.quitar) return null; // quitar una palabra puede dejar la frase coja: la acomoda la IA
  const pares = p.cambiar.filter((c) => !faltan.includes(c.de));
  // Una palabra suelta dentro de una frase o del nombre del negocio necesita criterio; sola en su lugar, no.
  const re = reDe(pares.map((c) => c.de));
  for (const c of pares) {
    if (/\s/.test(c.de)) continue;
    if (segs.some((g) => reDe([c.de]).test(g.texto) && plano(g.texto) !== plano(c.de))) return null;
  }
  const ediciones = new Map();
  for (const g of segs) {
    const nuevo = g.texto.replace(re, (h) => { const c = pares.find((x) => new RegExp(`^(?:${patron(x.de)})$`, 'iu').test(h)); return c ? escapar(comoEstaba(h, c.de, c.a)) : h; });
    if (nuevo !== g.texto) ediciones.set(g.trozo, g.trozo.replace(g.texto, () => nuevo));
  }
  if (!ediciones.size || ediciones.size > 40) return null;
  return { ediciones: [...ediciones].map(([buscar, reemplazar]) => ({ buscar, reemplazar })),
    resumen: `Cambié ${pares.map((c) => `"${c.de}" por "${c.a}"`).join(', ')}.${faltan.length ? ` En esta propuesta no está ${lista(faltan)}.` : ''}` };
}

/** Pedazos exactos del HTML donde sale lo que el pedido trae entre comillas, para que la IA los copie tal cual. */
export function pistas(html, pedido, { porTexto = 4, total = 12 } = {}) {
  const segs = segmentos(html), out = new Set();
  for (const c of citas(pedido)) {
    const x = plano(c.texto);
    if (x.length < 3) continue;
    segs.filter((g) => plano(g.texto).includes(x) && g.contexto.length <= 700).slice(0, porTexto).forEach((g) => { if (out.size < total) out.add(g.contexto.trim()); });
  }
  return [...out];
}

/** ¿El cambio salió al revés (ahora hay más del texto que se pidió cambiar)? → frase del error | null */
export function alReves(antes, despues, pedido) {
  for (const { de, a } of cambiosDe(pedido)) {
    if (plano(a).includes(plano(de))) continue;
    if (veces(despues, de) > veces(antes, de)) return `cambio al revés: el pedido es cambiar "${de}" por "${a}" y tus ediciones pusieron "${de}" donde no estaba`;
  }
  return null;
}

/**
 * Cambia palabras en todo lo que se lee de una página (textos y alt/title), respetando las mayúsculas de donde estaban.
 * Lo usan las reglas del generador (27-dic-2026). No toca scripts, estilos, dibujos, ligas ni lo que venga en `proteger`:
 * el nombre del negocio se queda igual dentro de una frase, y una frase que sea parte de una reseña no se cambia.
 */
export function cambiarTextos(html, pares, { proteger = [] } = {}) {
  const ps = (pares || []).filter((p) => String(p?.de || '').trim() && String(p?.a || '').trim());
  if (!ps.length) return String(html || '');
  const re = reDe(ps.map((p) => p.de)), deCual = ps.map((p) => [new RegExp(`^(?:${patron(p.de)})$`, 'iu'), p]);
  const fijos = proteger.map((x) => String(x).trim()).filter((x) => x.length > 2), nombres = fijos.filter((x) => x.length <= 80), frases = fijos.map(plano).filter((x) => x.length > 25);
  const guarda = nombres.length ? new RegExp(nombres.sort((a, b) => b.length - a.length).map(patron).join('|'), 'giu') : null;
  const cambia = (t) => {
    const pl = plano(t);
    if (!pl || frases.some((f) => f.includes(pl) && pl.length > 12 || pl.includes(f))) return t;
    const swap = (x) => x.replace(re, (h) => { const p = (deCual.find(([r]) => r.test(h)) || [])[1]; return p ? escapar(comoEstaba(h, p.de, p.a)) : h; });
    if (!guarda) return swap(t);
    let out = '', i = 0;
    for (const m of t.matchAll(guarda)) { out += swap(t.slice(i, m.index)) + m[0]; i = m.index + m[0].length; }
    return out + swap(t.slice(i));
  };
  return String(html || '').replace(RE_PIEZA, (p, bloque) => {
    if (bloque || p.startsWith('<!--')) return p;
    if (p[0] !== '<') return p.trim() ? cambia(p) : p;
    return p.replace(RE_ATRIBUTO, (a, x, y) => { const v = x ?? y; const n = v.trim() ? cambia(v) : v; return n === v ? a : a.replace(v, () => n); });
  });
}
