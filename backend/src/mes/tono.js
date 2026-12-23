// El tono propio de cada negocio (23-dic-2026, Sebastián aprobó la mejora 4): cómo escribe en sus redes y qué publicaciones suyas
// gustaron más, para que las del mes suenen a él y no a una agencia. Todo se mide con código sobre lo que ya está guardado: no gasta
// IA ni consultas, y nada se le atribuye que no haya escrito. Solo con redes comprobadas; sin ellas no hay tono y se escribe como siempre.
import { publicacionesDe, redesPropias } from './material.js';

/** Con menos publicaciones suyas que estas no se puede decir cómo escribe. */
export const MINIMO = 4;
/** Con menos publicaciones con likes que estas no se sabe qué es "lo normal" en esa red. */
const MINIMO_LIKES = 5;
const EJEMPLOS = 6, FAVORITAS = 4;
/** Cuántas del mes parten de lo que más gustó: una de cada tres. Con más, el mes se vuelve la misma publicación. */
export const cuotaDe = (total) => Math.floor(total / 3);

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const clave = (s) => plano(s).replace(/ /g, '').slice(0, 60);
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const EMOJI = /\p{Extended_Pictographic}(?:[\u{FE0F}\u{1F3FB}-\u{1F3FF}]|\u{200D}\p{Extended_Pictographic})*/gu;
const emojisDe = (t) => (String(t).match(EMOJI) || []).map((x) => x.replace(/[\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu, ''));
// \b no sirve con acentos: después de "tú" no hay frontera.
const palabra = (l, f = 'giu') => new RegExp(`(?<!\\p{L})(?:${l})(?!\\p{L})`, f);
const TU = palabra('tú|tu|tus|te|ti|contigo|tuy[oa]s?'), USTED = palabra('usted|ustedes|les (?:invitamos|esperamos|recordamos|compartimos|agradecemos|deseamos)|l[oa]s esperamos|le esperamos|su (?:visita|mesa|pedido|preferencia|reservación|reserva)|estimad[oa]s?|apreciables?');
const cuenta = (r, t) => (String(t).match(r) || []).length;

/** Avisos que no dicen cómo escribe: vacantes, cierres, cambios de horario. */
const AVISO = /solicit(o|amos|a)\b|vacante|\bcurr[ií]cul|estar[aá] cerrad|cerrad[oa]s?\b|\bcerra(mos|remos)\b|ajustes en nuestros horarios|nuevos horarios|[uú]nete a nuestro equipo|gana dinero|organizas bazares|estaremos laborando|laborar|sucursal .* trabaj|\bextravi|descanse en paz|luto\b/i;
/** Lo que gustó por la fecha, el regalo o el precio no se puede repetir cualquier día. Las promociones van por su propio camino. */
const PASAJERO = /navid|nochebuena|a[ñn]o nuevo|fin de a[ñn]o|posada|\breyes\b|san valent|d[ií]a de(l)? |halloween|muertos|grito|patria|sept?iembre|diciembre|sorteo|gana(dor|r)|rifa|regal(o|a|amos)|gratis|promo|descuento|2 ?x|3 ?x ?2|\$|% ?|cover|boletos|superbowl|mundial/i;

/**
 * Quita lo que repite en todas (dirección, teléfonos, "Abierto de 6 p.m. a 1 a.m."): es su firma, no su tono.
 * Son los pedazos de 5 palabras o más que salen en tres publicaciones y en al menos una de cada cuatro.
 */
export function sinFirma(textos) {
  const N = 5, dichas = textos.map((t) => String(t).split(/\s+/).filter(Boolean)), veces = new Map();
  const gramas = (l) => l.slice(0, Math.max(0, l.length - N + 1)).map((_, i) => l.slice(i, i + N).map((w) => plano(w) || w).join(' '));
  for (const l of dichas) for (const g of new Set(gramas(l))) veces.set(g, (veces.get(g) || 0) + 1);
  const tope = Math.max(3, textos.length / 4);
  return dichas.map((l) => {
    const fuera = new Set();
    gramas(l).forEach((g, i) => { if (veces.get(g) >= tope) for (let k = 0; k < N; k++) fuera.add(i + k); });
    return l.filter((_, i) => !fuera.has(i)).join(' ');
  });
}
/** Sin ligas, teléfonos, cuentas ni ubicación: los datos de contacto van aparte y no son su manera de hablar. */
const sinContacto = (t) => String(t).replace(/https?:\/\/\S+|\b(?:www\.|wa\.me|wa\.link|menu\.)\S+|\S+@\S+\.\S+|@[\w.]+/gi, ' ').replace(/📍[^.!?\n#]*/gu, ' ').replace(/(?:\+?\d[\d .()-]{6,}\d)/g, ' ')
  .replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();

/** Todas las suyas, con sus likes si se saben, sin repetir. `destacadas`: las que guardó el extractor ({fuente, liga, texto, fecha, me_gusta, comentarios}). */
export function muestrasDe(n, destacadas = null) {
  const con = [...(destacadas || n?.redes_datos?.destacadas || []), n?.redes_datos?.estrella].filter((p) => p?.texto), por = new Map();
  for (const p of con) { const k = clave(p.texto); if (k.length >= 10 && !por.has(k)) por.set(k, { texto: p.texto, red: p.fuente === 'facebook' ? 'facebook' : 'instagram', me_gusta: Number(p.me_gusta) || 0, comentarios: Number(p.comentarios) || 0 }); }
  for (const p of publicacionesDe(n)) {
    const k = clave(p.texto), ya = por.get(k);
    if (!ya) por.set(k, { texto: p.texto, red: p.red }); else if (p.texto.length > ya.texto.length) ya.texto = p.texto; // las que traen likes vienen cortadas a 400 letras
  }
  return [...por.values()];
}

/** Qué tanto gustó cada una frente a lo normal de esa red: 200 likes en Instagram y 20 en Facebook pueden ser lo mismo. */
function favoritas(ms) {
  const peso = (p) => p.me_gusta + 3 * p.comentarios, out = [];
  for (const red of ['instagram', 'facebook']) {
    const l = ms.filter((p) => p.red === red && p.me_gusta !== undefined);
    if (l.filter((p) => peso(p) > 0).length < MINIMO_LIKES) continue;
    const normal = Math.max(1, mediana(l.map(peso)));
    for (const p of l) if (peso(p) >= 5 && peso(p) / normal >= 1.5) out.push({ ...p, veces: Math.round((peso(p) / normal) * 10) / 10 });
  }
  return out.filter((p) => !PASAJERO.test(p.texto) && !AVISO.test(p.texto) && p.limpio.length >= 25).sort((a, b) => b.veces - a.veces).slice(0, FAVORITAS)
    .map((p, i) => ({ id: `G${i + 1}`, texto: p.limpio.slice(0, 320), red: p.red, me_gusta: p.me_gusta, comentarios: p.comentarios, veces: p.veces }));
}

/** Pedazos cortos que repite en varias ("Te esperamos en barrio de Santiago"): sus maneras de saludar y de cerrar. Lo que va en más de la mitad es su firma. */
function frasesDe(textos) {
  const veces = new Map(), dicha = new Map();
  for (const t of textos) {
    const suyas = new Set();
    for (const o of String(t).replace(EMOJI, '.').split(/[.!?¡¿\n:;…#]+/)) {
      const l = o.trim().split(/\s+/).filter(Boolean);
      for (let n = 4; n <= 8; n++) for (let i = 0; i + n <= l.length; i++) { const s = l.slice(i, i + n).join(' '), k = plano(s); if (!/\d/.test(k) && !DE_CONTACTO.test(k) && k.split(' ').filter((w) => w.length > 3).length >= 2) { suyas.add(k); if (!dicha.has(k)) dicha.set(k, s.replace(/^[,"“”'()-]+|[,"“”'()-]+$/g, '')); } }
    }
    for (const k of suyas) veces.set(k, (veces.get(k) || 0) + 1);
  }
  const l = [...veces].filter(([, v]) => v >= 3 && v <= textos.length / 2).sort((a, b) => b[0].length - a[0].length), out = [];
  for (const [k, v] of l) if (!out.some((x) => x.k.includes(k) || k.includes(x.k))) out.push({ k, v });
  return out.sort((a, b) => b.v - a.v).slice(0, 4).map((x) => dicha.get(x.k));
}
const DE_CONTACTO = /whats|llam|calle|coloni|domicili|abierto|avenida|sucursal|pedidos/;
const repetidos = (listas, tope) => { const m = new Map(); for (const l of listas) for (const x of new Set(l)) m.set(x, (m.get(x) || 0) + 1); return [...m].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, tope).map(([x]) => x); };

/**
 * Cómo escribe un negocio, o null si no se sabe (redes sin comprobar o muy pocas publicaciones).
 * `google`: publicaciones de su ficha de Google ([{texto}]). Son de apoyo: solo entran si las de sus redes no alcanzan. Hoy nadie las
 * trae; quedan previstas para cuando Apify vuelva a leer.
 */
export function tonoDe(n, { destacadas = null, google = [] } = {}) {
  const suyas = redesPropias(n) ? muestrasDe(n, destacadas) : [];
  let ms = limpiar(suyas), fuente = 'redes';
  if (ms.length < MINIMO && google.length) {
    const g = limpiar(google.map((p) => ({ texto: p.texto, red: 'google' })));
    if (g.length) { fuente = ms.length ? 'redes y Google' : 'Google'; ms = [...ms, ...g]; }
  }
  if (ms.length < MINIMO) return null;
  const textos = ms.map((p) => p.limpio), todo = textos.join('\n'), tu = cuenta(TU, todo), usted = cuenta(USTED, todo);
  const hashtags = ms.map((p) => (p.texto.match(/#\p{L}[\p{L}\p{N}_]+/gu) || []).map((x) => x.toLowerCase())), gustan = favoritas(ms), elegidas = new Set(gustan.map((g) => g.texto.slice(0, 40)));
  // De ejemplo, las que más dicen (las que más gustaron van aparte). Las de temporada solo entran si hacen falta para darse una idea.
  const nota = (p) => (p.limpio.length < 40 ? 2 : 0) - Math.min(p.limpio.length, 260) / 260;
  const orden = ms.filter((p) => !elegidas.has(p.limpio.slice(0, 40))).sort((a, b) => nota(a) - nota(b)), siempre = orden.filter((p) => !PASAJERO.test(p.texto));
  const ejemplos = [...siempre, ...orden.filter((p) => !siempre.includes(p)).slice(0, Math.max(0, 4 - siempre.length - gustan.length))].slice(0, EJEMPLOS);
  return {
    fuente, publicaciones: ms.length,
    // Solo se afirma el trato si es claro; muchos mezclan.
    trato: tu >= 3 && tu >= 3 * usted ? 'tu' : usted >= 3 && usted >= 2 * tu ? 'usted' : null, solo_tu: tu >= 3 && !usted,
    emojis: { por_publicacion: Math.round(mediana(textos.map((t) => emojisDe(t).length))), suyos: repetidos(textos.map(emojisDe), 6) },
    largo: Math.round(mediana(textos.map((t) => t.length)) / 10) * 10,
    pregunta: textos.filter((t) => /\?/.test(t)).length / textos.length, exclama: textos.filter((t) => /!/.test(t)).length / textos.length,
    frases: frasesDe(ms.map((p) => sinContacto(p.texto))), hashtags: repetidos(hashtags, 4),
    ejemplos: ejemplos.map((p) => p.limpio.slice(0, 260)),
    gustan, textos: ms.map((p) => sinContacto(p.texto)),
  };
}
function limpiar(ms) {
  const l = ms.filter((p) => !AVISO.test(p.texto)), s = sinFirma(l.map((p) => p.texto));
  return l.map((p, i) => ({ ...p, limpio: sinContacto(s[i]) })).filter((p) => p.limpio.length >= 20);
}

/** Lo que se agrega a las instrucciones de quien escribe; '' si no hay tono. */
export function tonoEnTexto(t) {
  if (!t) return '';
  const e = t.emojis.por_publicacion;
  return `

CÓMO ESCRIBE ESTE NEGOCIO (medido en ${t.publicaciones} publicaciones suyas de ${t.fuente}). Esto manda sobre el tono de los ejemplos de arriba: quien lo sigue debe creer que lo escribió la misma persona de siempre. Las reglas sobre los datos no cambian.
${[t.trato === 'tu' ? '- Le habla de tú a la gente.' : t.trato === 'usted' ? '- Le habla de usted a la gente, también en la voz y en el cierre: "Escríbanos", "Lo esperamos", nunca "Escríbenos" ni "tu".' : '- No tiene un trato fijo: usa el de sus ejemplos y no lo mezcles dentro de una misma publicación.',
    e ? `- Pone unos ${Math.min(e, 5)} emojis por publicación${t.emojis.suyos.length ? `; los suyos: ${t.emojis.suyos.join(' ')}` : ''}. Van solo en texto, y esto manda sobre el tope de dos.` : '- Casi no usa emojis: no pongas.',
    `- Sus textos miden unas ${t.largo} letras${t.largo < 130 ? ': es de pocas palabras. Quédate cerca del mínimo permitido' : ''}.`,
    t.exclama >= 0.6 ? '- Escribe con entusiasmo, con signos de admiración.' : t.exclama <= 0.2 ? '- Escribe tranquilo: casi sin signos de admiración.' : '', t.pregunta >= 0.4 ? '- Le pregunta cosas a su gente muy seguido.' : '',
    t.frases.length ? `- Frases que repite (úsalas de vez en cuando, no en todas): ${t.frases.map((x) => `"${x}"`).join(', ')}` : '', t.hashtags.length ? `- Sus hashtags: ${t.hashtags.join(' ')}` : ''].filter(Boolean).join('\n')}
Así escribe. Copia cómo suena (sus palabras, sus modismos, su humor, su ritmo, cómo saluda y cómo cierra), no lo que dice: nada de frases enteras, ni sus precios, promociones, fechas o eventos. Tampoco copies sus faltas de ortografía.
${t.ejemplos.map((x) => `· ${x}`).join('\n')}${t.gustan.length ? `

LO QUE MÁS LE GUSTA A SU GENTE (sus publicaciones con más reacciones de lo normal en su cuenta)
${t.gustan.map((g) => `${g.id}. ${g.texto} [${g.me_gusta} me gusta y ${g.comentarios} comentarios: ${g.veces} veces lo normal]`).join('\n')}
Fíjate en qué la hizo gustar (el tema, el chiste, la pregunta, la situación) y haz otra con esa misma idea y otro producto o momento. En "inspirada" pon su clave (${t.gustan.map((g) => g.id).join(', ')}); si la publicación no sale de ninguna, déjalo vacío. No digas que gustó ni cuántos likes tuvo.` : ''}`;
}

/** Cuántas van ya de cada favorita y si en esta tanda toca una. */
export function tocaFavorita(t, ya, total) {
  if (!t?.gustan.length) return '';
  const van = new Map(t.gustan.map((g) => [g.id, 0]));
  for (const p of ya) if (van.has(p.inspirada)) van.set(p.inspirada, van.get(p.inspirada) + 1);
  const suma = [...van.values()].reduce((a, b) => a + b, 0), cuota = cuotaDe(total);
  const sigue = [...van].sort((a, b) => a[1] - b[1])[0][0];
  return `INSPIRADAS EN LO QUE MÁS GUSTA: van ${suma} de ${cuota} (${[...van].map(([k, v]) => `${k}: ${v}`).join(', ')}). ${suma >= cuota ? 'Ya son suficientes: en esta tanda, ninguna.' : `En esta tanda, una sale de ${sigue}, con otro ángulo u otro producto que las anteriores.`}\n\n`;
}

const COPIA = 9;
/** Lo que delata que no lo escribió el negocio, o que se copió una suya. Vacío = pasa. */
export function revisarTono(p, t) {
  if (!t) return [];
  const mal = [], dicho = [p.texto, ...(p.escenas || []).flatMap((e) => [e.pantalla, e.voz]), p.cta?.titulo, p.cta?.accion, p.cta?.voz].map((x) => String(x || ''));
  // Lo que va entre comillas lo dijo un cliente: ahí el trato es suyo.
  const propio = dicho.join('\n').replace(/"[^"]*"|“[^”]*”|«[^»]*»/g, ' ');
  if (t.trato === 'usted') { const h = palabra('tú|tu|tus|ti|contigo|escríbenos|mándanos|vente|etiquétalo', 'iu').exec(propio); if (h) mal.push(`este negocio habla de usted y aquí dice "${h[0]}"`); }
  if (t.solo_tu) { const h = palabra('usted|escríbanos|mándenos', 'iu').exec(propio); if (h) mal.push(`este negocio habla de tú y aquí dice "${h[0]}"`); }
  if (!['promocion', 'evento'].includes(p.angulo)) {
    const suyas = t.textos.map((x) => ` ${plano(x)} `);
    for (const d of dicho) {
      const l = plano(d).split(' ');
      const i = l.findIndex((_, k) => k + COPIA <= l.length && suyas.some((s) => s.includes(` ${l.slice(k, k + COPIA).join(' ')} `)));
      if (i >= 0) { mal.push(`copia una publicación suya ("${l.slice(i, i + COPIA).join(' ')}"): dilo de otra manera`); break; }
    }
  }
  return mal;
}

/**
 * El tono de un negocio con lo que ya se leyó de sus redes. Si solo se guardó su publicación estrella, pide al extractor la lista que
 * dejó de esa misma lectura (no vuelve a leer sus redes ni gasta) y la guarda. Si no contesta, sigue con lo que hay.
 */
export async function tonoGuardado(n, deps = {}) {
  let destacadas = n.redes_datos?.destacadas || null;
  if (!destacadas && redesPropias(n) && n.redes_datos?.extraccion) {
    destacadas = await (deps.leerDestacadas || (await import('../prospectos/redes_enriquecer.js')).destacadasGuardadas)(n).catch(() => null);
  }
  return tonoDe(n, { destacadas });
}
/** Para el registro: con qué tono se escribieron. */
export const tonoParaRegistro = (t) => (t ? [`tono | ${t.publicaciones} publicaciones de ${t.fuente}; trato ${t.trato || 'mixto'}; ${t.emojis.por_publicacion} emojis; ${t.largo} letras; frases: ${t.frases.join(' / ') || 'ninguna'}`, ...t.gustan.map((g) => `tono | ${g.id} ${g.veces}x (${g.me_gusta} me gusta, ${g.comentarios} comentarios): ${g.texto.slice(0, 200)}`)]
  : ['tono | sin redes comprobadas o con muy pocas publicaciones: se escribe con el tono de siempre']);
