// Lo que se saca de lo ya leído, sin gastar una búsqueda más (27-dic-2026): qué formato, qué arranque, qué largo y qué tema le funciona a la
// competencia, qué hacen sus anuncios, y qué va subiendo de una semana a otra. Es lo que dan Rival IQ, Sprout, Agorapulse, Socialinsider y
// Motion según sus páginas y comparaciones leídas ese día. Todo se cuenta con código y cada cifra dice de cuántas publicaciones salió.
import { norm } from './giros.js';
import { mediana, diaDe, franjaDe } from './reglas.js';

/** Sube cuando cambia lo que se calcula: lo guardado se vuelve a calcular desde lo crudo, sin gastar (index.js, reanalizar). */
export const VERSION_ANALISIS = 4;

/* ---------------- Cómo abre ---------------- */
const primera = (t) => String(t || '').split(/(?<=[.!?…\n])\s|\n/)[0].slice(0, 160);
const ARRANQUES = [
  ['pregunta', (t) => /[¿?]/.test(t)],
  ['oferta o precio', (t, x) => /\$|%|\b\d+\s?x\s?\d+\b/i.test(t) || /\b(descuento|promocion\w*|promo|precio|oferta|gratis|mitad de precio)\b/.test(x)],
  ['lista o número', (t, x) => /^\W*\d+\s+\w+/.test(t) || /\b(razones|tips|consejos|errores|ideas|pasos|cosas|top)\b/.test(x)],
  ['invitación', (t, x) => /^(ven|visita\w*|agenda|reserva|aparta|conoce|celebra|vive|descubre|te esperamos|disfruta|acompana\w*|haz|cotiza|escribenos|manda)\b/.test(x)],
  ['historia o momento', (t, x) => /\b(pov|cuando|asi fue|asi se|hoy|ayer|la historia|recuerdo\w*|nuestr[ao]s? \w+ (de|en))\b/.test(x)],
];
/** Cómo abre una publicación, por su primera frase. */
export function arranqueDe(texto) { const t = primera(texto), x = norm(t); return x ? ARRANQUES.find(([, es]) => es(t, x))?.[0] || 'afirmación' : null; }
export const largoDe = (s) => (s == null ? null : s < 15 ? 'menos de 15 segundos' : s <= 30 ? 'de 15 a 30 segundos' : s <= 60 ? 'de 30 a 60 segundos' : 'más de un minuto');
export const temasDe = (texto, giro) => { const x = norm(texto); return (giro?.temas || []).filter(([, es]) => es.test(x)).map(([t]) => t); };
const PIDE = /\b(dm|mensaje|whatsapp|escribe\w*|llama\w*|agenda|reserva|aparta|cotiza\w*|link|enlace|inbox|informes|contactan\w*)\b/;

/* ---------------- Qué rasgo va con las que funcionan ---------------- */
export const RASGOS = {
  formato: (p) => [p.formato], arranque: (p) => [arranqueDe(p.texto)], largo: (p) => [p.formato === 'video' ? largoDe(p.duracion) : null],
  tema: (p, g) => temasDe(p.texto, g), llamado: (p) => [PIDE.test(norm(p.texto)) ? 'pide escribir o reservar' : 'no pide nada'],
};
export const MINIMO = { publicaciones: 5, cuentas: 2 };
/** Con pocas publicaciones la mediana brinca: se acerca a 1 (lo normal) como si hubiera cinco publicaciones más, del montón. */
const prudente = (v) => (mediana(v) * v.length + 5) / (v.length + 5);
/** → [{ que, veces, ajustado, de, cuentas }], de mejor a peor. `veces` es contra lo normal de cada cuenta. */
export function porRasgo(medidas, leer, giro, { minimo = MINIMO } = {}) {
  const g = new Map();
  for (const p of medidas) for (const k of leer(p, giro)) if (k) g.set(k, [...(g.get(k) || []), p]);
  return [...g].map(([que, l]) => ({ que, veces: Math.round(mediana(l.map((p) => p.veces)) * 100) / 100, ajustado: Math.round(prudente(l.map((p) => p.veces)) * 100) / 100, de: l.length, cuentas: new Set(l.map((p) => p.autor)).size }))
    .filter((x) => x.de >= minimo.publicaciones && x.cuentas >= minimo.cuentas).sort((a, b) => b.ajustado - a.ajustado);
}
/** El formato junto con el tema: "carrusel de XV años" dice más para el calendario del mes que "carrusel" y "XV años" por separado. */
const mezclaDe = (p, g) => temasDe(p.texto, g).map((t) => `${p.formato}: ${t}`);
/** Lo que le funciona a la competencia, por rasgo, y en qué día y a qué hora. */
export function queFunciona(medidas, { giro, estado = '', minimo } = {}) {
  const r = Object.fromEntries(Object.entries(RASGOS).map(([k, leer]) => [k, porRasgo(medidas, leer, giro, { minimo })]));
  return { ...r, mezcla: porRasgo(medidas, mezclaDe, giro, { minimo }), dia: porRasgo(medidas, (p) => [diaDe(p.fecha, estado)], giro, { minimo }), hora: porRasgo(medidas, (p) => [franjaDe(p.fecha, estado)], giro, { minimo }) };
}

/* ---------------- Cuánto publica cada quien ---------------- */
/** Instagram pone hasta tres fijadas al principio, que pueden ser de hace años: no dicen cada cuánto publica. Se reconocen porque después viene una más nueva. */
const sinFijadas = (l) => l.filter((p, i) => i >= 3 || !l.slice(i + 1).some((x) => x.fecha > p.fecha));
/** Publicaciones por semana y mezcla de formatos de cada cuenta, con lo que se alcanzó a leer. */
export function ritmoDe(cuentas) {
  return cuentas.map(sinFijadas).filter((l) => l.length >= 3).map((l) => {
    const f = l.map((p) => +p.fecha).sort((a, b) => b - a), dias = Math.max(1, (f[0] - f.at(-1)) / 86400e3), n = {};
    for (const p of l) n[p.formato] = (n[p.formato] || 0) + 1;
    return { autor: l[0].autor, por_semana: Math.round(((l.length - 1) / dias) * 70) / 10, ultima: new Date(f[0]).toISOString().slice(0, 10), leidas: l.length, formatos: n };
  }).sort((a, b) => b.por_semana - a.por_semana);
}

/* ---------------- Lo que la gente busca ---------------- */
// Las sugerencias de TikTok traen salones con nombre propio y de otras ciudades ("salón de eventos cochabamba"): solo sirve lo que dice qué quiere la gente.
const DE_BUSCAR = /\b(cerca|alberca|piscina|jardin|patio|terraza|playa|precios?|cuanto|costo|barat[ao]s?|economic[ao]s?|gratis|pequen[ao]s?|grandes?|chic[ao]s?|elegantes?|modern[ao]s?|rustic[ao]s?|aesthetic|bonit[ao]s?|decorac\w*|decorad[ao]s?|disenos?|ideas?|recetas?|como|que|mejor(es)?|nuev[ao]s?|casa|domicilio|infantil(es)?|ninos|vista|noche|desayuno\w*|navidad\w*|amor|temporada|abiert[ao]s?|negocio|menu|paquetes?|sencill[ao]s?|lujo\w*)\b/;
const LEJOS = /\b(houston|dallas|chicago|los angeles|miami|texas|tx|usa|cochabamba|la paz|bogota|medellin|cali|lima|quito|guayaquil|caracas|santiago|buenos aires|madrid|barcelona|monterrey|mty|guadalajara|gdl|cdmx|puebla|culiacan|tijuana|leon|queretaro|toluca|cancun|merida|hermosillo|chihuahua|veracruz|saltillo|torreon|morelia|uruapan|oaxaca|acapulco|mazatlan|aguascalientes|san luis|reynosa|juarez|villahermosa|tampico|zapopan|ecatepec)\b/;
export function loQueBuscan(sugerencias, { giro, ciudad = '' } = {}) {
  const base = new Set(norm(giro?.busca?.[0] || '').split(' ')), v = new Set();
  return (sugerencias || []).filter((s) => { const x = norm(s), resto = x.split(' ').filter((w) => !base.has(w)).join(' ').replace(new RegExp(`\\b${norm(ciudad) || '-'}\\b`, 'g'), ' ');
    return !v.has(x) && v.add(x) && !LEJOS.test(resto) && (DE_BUSCAR.test(resto) || temasDe(resto, giro).length > 0); });
}

/* ---------------- Huecos: lo que funciona o se busca y casi nadie publica ---------------- */
export function oportunidades(medidas, { giro, tema = [], sugerencias = [] } = {}) {
  if (!giro?.temas || medidas.length < 20) return [];
  const n = medidas.length, cuenta = new Map(giro.temas.map(([t]) => [t, 0]));
  for (const p of medidas) for (const t of temasDe(p.texto, giro)) cuenta.set(t, cuenta.get(t) + 1);
  return giro.temas.map(([t]) => {
    const parte = cuenta.get(t) / n, x = tema.find((y) => y.que === t), buscan = sugerencias.filter((s) => temasDe(s, giro).includes(t));
    if (parte > 0.15 || !(x?.ajustado >= 1.1 || buscan.length)) return null;
    return { tema: t, publican: Math.round(parte * 100), veces: x?.ajustado >= 1.1 ? x.veces : null, buscan: buscan.slice(0, 3) };
  }).filter(Boolean).sort((a, b) => (b.veces || 0) - (a.veces || 0) || b.buscan.length - a.buscan.length).slice(0, 4);
}

/* ---------------- Anuncios ---------------- */
const cuantos = (l, leer) => { const g = new Map(); for (const x of l) { const k = leer(x); if (k) g.set(k, (g.get(k) || 0) + 1); } return [...g].map(([que, veces]) => ({ que, veces })).sort((a, b) => b.veces - a.veces); };
/** A dónde mandan, con qué formato y qué cambió contra el estudio anterior: los que siguen, los nuevos y los que ya no están. */
export function deAnuncios(anuncios, antes = null) {
  const id = (a) => a.url, ya = new Set((antes || []).map(id)), hoy = new Set(anuncios.map(id));
  return { total: anuncios.length, lleva_a: cuantos(anuncios, (a) => a.metricas?.lleva_a), formato: cuantos(anuncios, (a) => a.metricas?.formato), arranque: cuantos(anuncios, (a) => arranqueDe(a.texto)),
    ...(antes ? { siguen: anuncios.filter((a) => ya.has(id(a))).length, nuevos: anuncios.filter((a) => !ya.has(id(a))).map(id), se_fueron: antes.filter((a) => !hoy.has(id(a))).length } : {}) };
}

/* ---------------- Qué va subiendo ---------------- */
const VACIAS = new Set('fyp fypシ foryou foryoupage parati paratii viral virales trend trending tendencia tiktok tiktokmexico reels reel reelsinstagram instagram mexico mx explore explorar xyzbca capcut humor'.split(' '));
export const etiquetasDe = (t) => [...new Set((String(t || '').match(/#[\p{L}\p{N}_]+/gu) || []).map((x) => norm(x.slice(1)).replace(/ /g, '')).filter((x) => x.length > 3 && !VACIAS.has(x)))];
/** Las señales de una semana: qué parte de los videos las lleva y de cuántas cuentas. Se guardan para compararlas con las que siguen. */
export function senalesDe(videos, { giro } = {}) {
  const g = new Map(), pon = (tipo, que, v) => { const k = `${tipo}|${que}`, x = g.get(k) || { tipo, que, videos: 0, cuentas: new Set() }; x.videos++; x.cuentas.add(v.autor); g.set(k, x); };
  for (const v of videos) {
    for (const e of etiquetasDe(v.texto)) pon('etiqueta', e, v);
    for (const t of temasDe(v.texto, giro)) pon('tema', t, v);
    if (v.audio) pon('audio', String(v.audio).slice(0, 80), v);
    const a = arranqueDe(v.texto), l = largoDe(v.duracion);
    if (a) pon('arranque', a, v); if (l) pon('largo', l, v);
  }
  return { videos: videos.length, senales: [...g.values()].map((x) => ({ ...x, cuentas: x.cuentas.size, parte: Math.round((x.videos / videos.length) * 1000) / 1000 })).filter((x) => x.cuentas >= 2).sort((a, b) => b.cuentas - a.cuentas).slice(0, 120) };
}
export const SUBE = { veces: 1.5, cuentas: 3, videos: 10, semanas: 4 };
/**
 * Lo que sube contra las semanas anteriores (hasta cuatro). Con la primera no hay contra qué comparar y se dice. Una búsqueda trae unos cuantos
 * videos, no todos los de la red: por eso pide tres cuentas distintas y vez y media, y no habla de porcentajes de la red.
 */
export function queSube(hoy, antes = [], { r = SUBE } = {}) {
  const l = antes.filter((x) => x?.videos >= r.videos).slice(0, r.semanas);
  if (!l.length || hoy.videos < r.videos) return { comparado_con: l.length, suben: [], bajan: [] };
  const parte = (s, x) => s.senales.find((y) => y.tipo === x.tipo && y.que === x.que)?.parte || 0, media = (x) => l.reduce((t, s) => t + parte(s, x), 0) / l.length, piso = 1 / hoy.videos;
  const suben = hoy.senales.filter((x) => x.cuentas >= r.cuentas).map((x) => ({ ...x, antes: Math.round(media(x) * 1000) / 1000 })).filter((x) => x.parte >= r.veces * Math.max(x.antes, piso)).map((x) => ({ ...x, nueva: x.antes === 0 })).sort((a, b) => b.parte - b.antes - (a.parte - a.antes)).slice(0, 8);
  const vistas = new Map(l.flatMap((s) => s.senales).filter((x) => x.cuentas >= r.cuentas).map((x) => [`${x.tipo}|${x.que}`, x]));
  const bajan = [...vistas.values()].map((x) => ({ tipo: x.tipo, que: x.que, antes: Math.round(media(x) * 1000) / 1000, parte: parte(hoy, x) })).filter((x) => x.antes >= 0.1 && x.parte * r.veces <= x.antes).sort((a, b) => b.antes - b.parte - (a.antes - a.parte)).slice(0, 5);
  return { comparado_con: l.length, suben, bajan };
}
