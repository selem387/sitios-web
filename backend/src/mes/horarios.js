// A qué hora y qué día sale cada publicación (23-dic-2026, Sebastián: "publicar en el día y la hora que le conviene a cada giro").
// Antes todo salía a las 11, también en Biggy Burguer, que abre a las 18:00.
//
// LOS MOMENTOS Y LOS DÍAS SON SUPUESTOS hasta que haya resultados propios. En qué se basan:
// - Comida: Sprout Social (marzo de 2026, cuentas de todo el mundo, hora local) da para "Food & Beverage" de 11 a 13 h entre semana en
//   Instagram y de 10 a 15 h en Facebook. No mide a Mérida ni separa a los que solo abren de noche.
// - Lo demás es criterio nuestro: salir un poco antes de que la gente decida, y nunca mucho antes de que el negocio abra.
// Por eso los giros con dos momentos los alternan: así los resultados dirán cuál funciona mejor.
// Se cambian sin tocar el código, en prospeccion.config, clave 'horarios_giro': {"hamburguesas":["12:30","19:00"]}.
import { horarioEstructurado } from '../generador/datos_ia.js';

export const HORA_ANTES = '11:00'; // la de los calendarios que ya tenían fechas
export const DESDE = 7 * 60, HASTA = 21 * 60; // nada sale antes de las 7 ni después de las 9 de la noche

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** [familia, cómo se reconoce, momentos]. Gana la primera que coincida: van de lo más particular a lo más general. */
export const FAMILIAS = [
  ['mariscos', /marisc|ceviche|seafood|pescad|ostion|aguachile/, ['11:00']],
  ['hamburguesas', /burg(er|uer)|hambur/, ['12:00', '18:00']],
  ['pizza', /pizz/, ['12:00', '18:30']],
  ['alitas', /\balitas|\bwings/, ['17:30']],
  ['sushi', /sushi|japon|ramen|corean|korean|\bchin[ao]\b|oriental|asiatic/, ['12:00', '18:00']],
  ['helados', /helad|never[ií]a|paleter|ice cream|postre|dessert|crep|frappe|raspad/, ['16:00', '19:00']],
  ['panaderia', /panader|pasteler|reposter|bakery|\bpan\b/, ['07:30', '17:00']],
  ['cafeteria', /cafeter|coffee|\bcafe\b|\bte\b|\btea\b/, ['08:00', '16:30']],
  ['desayunos', /desayun|brunch|breakfast|barbacoa|birria|cochinita/, ['08:00']],
  ['bar', /\bbar\b|cantina|cervec|mezcal|\bpub\b|antro|cocktail|coctel/, ['17:00']],
  ['tacos', /\btac(o|os|ueria)\b|taquer/, ['12:00', '18:30']],
  ['comida', /restaur|comida|cocina|food|grill|bistro|parrill|asador|loncher|fonda|antojit|osteria|trattoria|vegan|pasta/, ['11:30']],
  ['belleza', /estetic|belleza|barber|\bspa\b|unas|\bnails?\b|peluquer|maquill|beauty|manicur|pedicur|cejas|pestana|depilac|estilista|\bhair/, ['10:00', '19:00']],
  ['ejercicio', /gimnasio|\bgym\b|crossfit|yoga|pilates|fitness/, ['07:00', '18:30']],
  ['salud', /dent|clinic|medic|doctor|psicolog|nutri|fisioter|veterin|optic|farmac/, ['12:00', '19:00']],
  ['inmobiliaria', /inmobil|bienes raices|real estate|realt/, ['12:00', '19:00']],
  ['oficios', /plomer|electric|carpint|herrer|albanil|pintor|cerraj|jardin|fumig|taller|mecanic|repair/, ['09:00']],
  ['comercio', /tienda|store|\bshop\b|boutique|florer|regalo|ropa|zapat|papeler|ferreter|muebler/, ['12:00', '18:00']],
];
const GENERAL = ['12:00', '18:00'];
export const DE_COMIDA = new Set(['mariscos', 'hamburguesas', 'pizza', 'alitas', 'sushi', 'helados', 'panaderia', 'cafeteria', 'desayunos', 'bar', 'tacos', 'comida']);

const min = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b; };
const texto = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const esHora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(h || ''));
/** "17:30" → "5:30 de la tarde". */
export function horaDicha(h) {
  const m = min(h), a = Math.floor(m / 60), x = `${a % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
  return `${x === '1' || /^1:/.test(x) ? 'a la' : 'a las'} ${x} ${a < 12 ? 'de la mañana' : a < 13 ? 'del mediodía' : a < 19 ? 'de la tarde' : 'de la noche'}`;
}

/**
 * A qué se dedica. Primero lo que dice Google (tipo) y el brief, y solo si eso es genérico ("Restaurante"), su nombre: Mare Que Burger
 * está como restaurante. Con el nombre no se decide nada fuera de la comida. → clave de FAMILIAS, o 'general'
 */
export function familiaDe({ tipo = '', giro_texto = '', giro = '', subtipo = '', nombre = '' } = {}) {
  const busca = (t) => FAMILIAS.find(([, re]) => re.test(norm(t)))?.[0];
  const nom = norm(nombre), g = norm(giro_texto), suyo = g && !nom.includes(g) ? giro_texto : ''; // a veces giro_texto trae el nombre
  const a = [tipo, suyo, giro].map((x) => busca(String(x || '').replace(/_/g, ' '))).filter(Boolean), claro = a.find((x) => x !== 'comida');
  if (claro) return claro;
  const b = busca(nombre);
  if ((a.length || !tipo) && b && b !== 'comida' && DE_COMIDA.has(b)) return b;
  return subtipo === 'cafeteria_panaderia' ? 'cafeteria' : a[0] || 'general';
}

const INGLES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Su horario de Google → [domingo … sábado], cada día { abre, cierra } en minutos o null si cierra. null si no se entiende o no hay. */
export function semanaDe(horarios) {
  const h = horarioEstructurado(horarios);
  if (!h) return null;
  return INGLES.map((d) => {
    const r = h.filter((x) => x.dayOfWeek.includes(d)).map((x) => { const a = min(x.opens), c = min(x.closes); return [a, c <= a ? c + 1440 : c]; });
    return r.length ? { abre: Math.min(...r.map((x) => x[0])), cierra: Math.max(...r.map((x) => x[1])) } : null;
  });
}

/** Lo que el texto dice del momento: un "¿no has desayunado?" no puede salir a las 6 de la tarde. */
const MANANA = /desayun|buenos dias|por la manana|media manana|antes del trabajo/, NOCHE = /\bcen(a|as|ar|amos)\b|esta noche|por la noche|de noche|buenas noches|anochec/, TARDE = /(baja|cae|se mete|ponga|pone) el sol|atardecer|(cae|caer|cayendo) la tarde|puesta de sol/;
/** Los días que nombra el texto: "de martes a jueves" sale en uno de esos; "domingo familiar", en domingo. */
const SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
function diasDichos(t) {
  const x = norm(t), out = new Set(), D = '(domingo|lunes|martes|miercoles|jueves|viernes|sabado)s?';
  for (const m of x.matchAll(new RegExp(`\\b${D} a ${D}\\b`, 'g'))) { let i = SEMANA.indexOf(m[1]); const f = SEMANA.indexOf(m[2]); for (let k = 0; k < 7; k++) { out.add(i); if (i === f) break; i = (i + 1) % 7; } }
  SEMANA.forEach((d, i) => { if (new RegExp(`\\b${d}s?\\b`).test(x)) out.add(i); });
  if (/fin(es)? de semana/.test(x)) { out.add(6); out.add(0); }
  return out;
}

/** La hora de una publicación. dia: 0 domingo … 6 sábado; turno: cuál de los momentos le toca. → { h, por } */
export function horaPara(familia, { dia = 1, semana = null, dice = '', turno = 0, ajustes = {} } = {}) {
  const propios = (Array.isArray(ajustes?.[familia]) ? ajustes[familia] : []).filter(esHora);
  const lista = (propios.length ? propios : FAMILIAS.find(([f]) => f === familia)?.[2] || GENERAL).map(min).sort((a, b) => a - b), t = norm(dice);
  // El día que cierra se usa el horario de los demás días: su gente es la misma.
  const abierto = semana?.[dia] || semana?.find(Boolean) || null, cerrado = Boolean(semana && !semana[dia]), comida = DE_COMIDA.has(familia);
  let m = lista[turno % lista.length], por = propios.length ? 'hora ajustada para su giro' : 'hora sugerida para su giro';
  if (comida && MANANA.test(t) && !NOCHE.test(t) && (!abierto || abierto.abre < 11 * 60)) { m = 8 * 60; por = 'habla de la mañana'; }
  else if (comida && NOCHE.test(t) && !MANANA.test(t) && (!abierto || abierto.cierra > 19 * 60)) { m = Math.max(m, 18 * 60); por = 'habla de la noche'; }
  else if (comida && TARDE.test(t) && !MANANA.test(t) && (!abierto || abierto.cierra > 18 * 60)) { m = Math.max(m, 17 * 60); por = 'habla del atardecer'; }
  if (abierto) {
    const desde = abierto.abre - 60, hasta = Math.max(desde, abierto.cierra - 90);
    if (m < desde) { m = desde; por = `una hora antes de abrir (${texto(abierto.abre % 1440)})`; } else if (m > hasta) { m = Math.floor(hasta / 5) * 5; por = `antes de cerrar (${texto(abierto.cierra % 1440)})`; }
  }
  if (cerrado) por += '; ese día no abre';
  return { h: texto(Math.min(HASTA, Math.max(DESDE, Math.round(m / 5) * 5))), por };
}

/** Qué ángulo va mejor en qué días. 0 domingo … 6 sábado. Supuestos: los planes, antes del fin de semana; la plática, al empezar la semana. */
const PLAN = { 4: 2, 5: 2, 6: 1 }, DECIDE = { 3: 1, 4: 1, 5: 1 }, PLATICA = { 1: 1, 2: 1 }, PRACTICO = { 1: 1, 2: 1, 3: 1 };
export const DIAS_ANGULO = { ocasion: PLAN, para_quien: PLAN, etiqueta: PLAN, ambiente: PLAN, resena: DECIDE, confianza: DECIDE, diferenciador: DECIDE, guia: DECIDE, ubicacion: DECIDE, horario: DECIDE,
  servicio: PRACTICO, pregunta_frecuente: PRACTICO, historia: PLATICA, detalle: PLATICA, pregunta: PLATICA, comparacion: PLATICA, reto: PLATICA, lista: PLATICA };
/** Las que no invitan a ir ese día: para cuando no abre. */
const SIN_IR = new Set(['pregunta', 'comparacion', 'etiqueta', 'historia', 'detalle', 'reto', 'resena', 'confianza', 'lista']);

const sumar = (f, n) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const diaSemana = (f) => new Date(`${f}T00:00:00Z`).getUTCDay();
const loQueDice = (p) => [p.texto, ...(p.escenas || []).flatMap((e) => [e.pantalla, e.voz]), p.cta?.titulo, p.cta?.voz].filter(Boolean).join(' ').replace(/\*/g, '');

/**
 * Reparte las publicaciones en los 30 días que empiezan en `inicio`. El número de cada una (dia) no cambia: por él van lo que aprobó el
 * negocio y lo que revisó la operadora. Solo se mueve su fecha, y nada más si gana algo: al empezar van en su orden, y se intercambian
 * de a dos sin juntar dos del mismo ángulo o la misma foto. Las que traen `fecha` (fechas_locales.js) se quedan en ella.
 * → { "<dia>": { f: 'AAAA-MM-DD', h: 'HH:MM', por } }, para los 30 números aunque falten publicaciones
 */
export function agendar(pubs, inicio, { familia = 'general', horarios = '', ajustes = {}, total = 30 } = {}) {
  const semana = semanaDe(horarios), por = new Map(pubs.map((p) => [Number(p.dia), p]));
  const lugar = Array.from({ length: total }, (_, i) => i + 1); // lugar[i] = número de la publicación que va el día i
  const x = new Map([...por].map(([d, p]) => { const t = loQueDice(p); return [d, { a: p.angulo, foto: String(p.escenas?.[0]?.foto ?? ''), dias: diasDichos(t), fija: p.fecha || null, tendencia: Boolean(p.tendencia) }]; }));
  const wd = Array.from({ length: total }, (_, i) => diaSemana(sumar(inicio, i))), quieto = new Set();
  for (const [d, y] of x) if (y.fija) { const i = Math.round((Date.parse(y.fija) - Date.parse(inicio)) / 86400e3), j = lugar.indexOf(d); if (i >= 0 && i < total && !quieto.has(i)) { [lugar[i], lugar[j]] = [lugar[j], lugar[i]]; quieto.add(i); } }
  const suelto = (d, i) => { const y = x.get(d); if (!y) return 0; const w = wd[i];
    return (y.dias.size ? (y.dias.has(w) ? 6 : y.dias.size < 6 ? -6 : 0) : DIAS_ANGULO[y.a]?.[w] || 0) + (semana && !semana[w] ? (SIN_IR.has(y.a) ? 2 : -2) : 0); };
  const junto = (i) => { const a = x.get(lugar[i]), b = x.get(lugar[i + 1]); return a && b ? (a.a && a.a === b.a ? -5 : 0) + (a.foto && a.foto === b.foto ? -3 : 0) : 0; };
  const cerca = (i, j) => { let s = suelto(lugar[i], i) + suelto(lugar[j], j); for (const k of new Set([i - 1, i, j - 1, j])) if (k >= 0 && k < total - 1) s += junto(k); return s; };
  for (let vuelta = 0, cambio = true; cambio && vuelta < 20; vuelta++) { cambio = false;
    for (let i = 0; i < total; i++) for (let j = i + 1; j < total; j++) { if (quieto.has(i) || quieto.has(j)) continue;
      // Las de tendencia (tendencias.js) no salen de su semana: va una en cada una.
      if (Math.floor(i / 7) !== Math.floor(j / 7) && (x.get(lugar[i])?.tendencia || x.get(lugar[j])?.tendencia)) continue;
      const antes = cerca(i, j); [lugar[i], lugar[j]] = [lugar[j], lugar[i]]; if (cerca(i, j) > antes) cambio = true; else [lugar[i], lugar[j]] = [lugar[j], lugar[i]]; } }
  return Object.fromEntries(lugar.map((d, i) => { const p = por.get(d), r = horaPara(familia, { dia: wd[i], semana, dice: p ? loQueDice(p) : '', turno: i, ajustes }); return [d, { f: sumar(inicio, i), ...r }]; }));
}

/** Los ajustes guardados (los escribe el equipo o el estudio por giro). Algo mal escrito no cuenta. */
export async function ajustesGuardados({ q = null } = {}) {
  q ||= (await import('../prospectos/db.js')).q;
  try { const r = (await q(`SELECT valor FROM prospeccion.config WHERE clave='horarios_giro'`)).rows[0]; const v = r && JSON.parse(r.valor); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
