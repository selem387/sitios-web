// Aprender de los resultados (23-dic-2026, Sebastián aprobó la mejora 10): qué le funcionó a cada negocio y a su giro, para hacer
// más de eso. Aquí solo hay cuentas: no lee nada, no guarda nada y no gasta IA. Lo que lee y guarda está en resultados.js.
//
// 1. Cada publicación se compara con la mediana de SU negocio en SU red. Una cuenta grande no gana por tamaño.
// 2. Con pocas publicaciones, o si la diferencia puede ser casualidad, el peso se queda en 1 (como hoy).
// 3. Un peso se mueve como máximo 0.10 por semana y nunca sale de 0.6 a 1.6: nada desaparece y nada se come el mes.

/** Temas grandes. Por negocio se aprende primero esto: con 30 al mes y 22 ángulos, cada ángulo sale una o dos veces y no dice nada. */
export const FAMILIAS = {
  platillo: ['producto', 'antojo', 'detalle', 'comparacion'], oferta: ['promocion', 'evento', 'servicio', 'precio'], resenas: ['resena', 'confianza'],
  dudas: ['pregunta_frecuente', 'guia', 'horario', 'ubicacion', 'lista'], compartir: ['etiqueta', 'reto', 'pregunta', 'para_quien', 'ocasion'], lugar: ['ambiente', 'historia', 'diferenciador'],
};
const DE_ANGULO = new Map(Object.entries(FAMILIAS).flatMap(([f, l]) => l.map((a) => [a, f])));
export const familiaDe = (angulo) => DE_ANGULO.get(angulo) || 'otras';
/** De qué se aprende. Día y hora se miden desde ahora; los usará quien asigne el horario de cada giro. */
export const RASGOS = ['familia', 'angulo', 'formato', 'dia_semana', 'franja'];

export const MIN = 0.6, MAX = 1.6, PASO = 0.1;
/** Menos publicaciones medidas que estas y no se sabe qué es lo normal en ese negocio. */
export const MIN_PUBLICACIONES = 10;
const MIN_VALOR = 3, MIN_NEGOCIOS = 3, MIN_GIRO = 12;
/** Cuántos errores estándar debe pasar una diferencia para creerla, y cuánto se encoge lo que tiene pocos casos. */
const CREER = 1.5, ENCOGE = 4;

// Un envío pesa más que un "me gusta": lleva la publicación a gente que no sigue al negocio.
const PESA = { envios: 0.35, alcance: 0.3, comentarios: 0.2, me_gusta: 0.15 };
/** Lo que se suma antes de dividir: pasar de 0 a 1 comentario no es "infinitas veces más". */
const SUAVE = { envios: 1, alcance: 50, comentarios: 2, me_gusta: 5 };
export const METRICAS = Object.keys(PESA);

const suma = (l) => l.reduce((t, x) => t + x, 0), media = (l) => (l.length ? suma(l) / l.length : 0);
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const entre = (x, a, b) => Math.min(b, Math.max(a, x)), dos = (x) => Math.round(x * 100) / 100;
const esNumero = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], MERIDA_MS = 6 * 3600e3;
/** Las características de una publicación que ya salió, con la hora de Mérida en que salió de verdad. */
export function rasgosDe(p, publicada) {
  const l = new Date(new Date(publicada).getTime() - MERIDA_MS), h = l.getUTCHours();
  return { angulo: p.angulo || null, familia: p.angulo ? familiaDe(p.angulo) : null, formato: p.formato || null, dia_semana: DIAS[l.getUTCDay()], franja: h < 12 ? 'manana' : h < 16 ? 'mediodia' : h < 20 ? 'tarde' : 'noche' };
}

/**
 * Qué tanto gustó cada publicación frente a lo normal de su negocio. filas: [{ pieza, red, metricas, rasgos }], una por red.
 * 0 = lo normal, 1 = el doble, -1 = la mitad. Lo que Meta no dio (null) no cuenta como cero. → [{ pieza, rasgos, puntos }]
 */
export function puntuar(filas) {
  const normal = new Map(), notas = new Map();
  for (const red of new Set(filas.map((f) => f.red))) for (const k of METRICAS) {
    const v = filas.filter((f) => f.red === red).map((f) => f.metricas?.[k]).filter(esNumero);
    if (v.length >= MIN_PUBLICACIONES) normal.set(`${red}:${k}`, mediana(v));
  }
  for (const f of filas) {
    const con = METRICAS.filter((k) => esNumero(f.metricas?.[k]) && normal.has(`${f.red}:${k}`));
    if (!con.length) continue;
    // Tope de 4 veces lo normal: una sola que se hizo viral no decide el mes.
    const nota = suma(con.map((k) => PESA[k] * entre(Math.log2((f.metricas[k] + SUAVE[k]) / (normal.get(`${f.red}:${k}`) + SUAVE[k])), -2, 2))) / suma(con.map((k) => PESA[k]));
    if (!notas.has(f.pieza)) notas.set(f.pieza, { pieza: f.pieza, rasgos: f.rasgos || {}, l: [] });
    notas.get(f.pieza).l.push(nota);
  }
  // La misma publicación en Facebook y en Instagram es un solo caso, no dos.
  return [...notas.values()].map(({ l, ...x }) => ({ ...x, puntos: media(l) }));
}

/** Por cada valor de un rasgo (platillo, resenas…): cuántas hubo y qué tanto se apartan de las demás del negocio. → Map */
function comparar(piezas, rasgo) {
  // Contra la mediana: si un tema gusta mucho, los demás no salen perdiendo solo por eso.
  const centro = mediana(piezas.map((p) => p.puntos)), por = new Map();
  for (const p of piezas) { const v = p.rasgos[rasgo]; if (v) por.set(v, [...(por.get(v) || []), p.puntos - centro]); }
  return por;
}
const desvio = (piezas) => { const c = media(piezas.map((p) => p.puntos)); return Math.sqrt(suma(piezas.map((p) => (p.puntos - c) ** 2)) / Math.max(1, piezas.length - 1)); };
/** A dónde debería llegar el peso. Si la diferencia puede ser casualidad, a 1. */
const meta = (m, n, error) => (Math.abs(m) < CREER * error ? 1 : entre(2 ** (m * (n / (n + ENCOGE))), MIN, MAX));
/** Un paso hacia la meta. Lo que dejó de tener datos vuelve a 1 poco a poco. */
const mover = (antes, hacia) => dos(entre(antes + entre(hacia - antes, -PASO, PASO), MIN, MAX));
function aplicar(antes = {}, medido) {
  const out = {};
  for (const r of RASGOS) {
    const a = antes[r] || {}, l = medido.get(r) || new Map(), van = {};
    for (const v of new Set([...Object.keys(a), ...l.keys()])) {
      const x = l.get(v), peso = mover(a[v]?.peso ?? 1, x?.meta ?? 1);
      if (peso !== 1 || x) van[v] = { peso, n: x?.n || 0 };
    }
    out[r] = van;
  }
  return out;
}

/** Pesos nuevos de un negocio. piezas: lo que da puntuar(). Con pocas publicaciones no concluye nada. */
export function ajustarNegocio(piezas, antes = {}) {
  const medido = new Map(), sd = desvio(piezas);
  if (piezas.length >= MIN_PUBLICACIONES) for (const r of RASGOS) medido.set(r, new Map([...comparar(piezas, r)].filter(([, l]) => l.length >= MIN_VALOR).map(([v, l]) => [v, { n: l.length, meta: meta(media(l), l.length, sd / Math.sqrt(l.length)) }])));
  return aplicar(antes, medido);
}

/** Pesos nuevos de un giro. grupos: [piezas de un negocio, …]. Cada negocio vale igual, publique mucho o poco. */
export function ajustarGiro(grupos, antes = {}) {
  const utiles = grupos.filter((g) => g.length >= MIN_PUBLICACIONES), medido = new Map();
  if (utiles.length >= MIN_NEGOCIOS) for (const r of RASGOS) {
    const por = new Map();
    for (const g of utiles) { const sd = desvio(g); for (const [v, l] of comparar(g, r)) por.set(v, [...(por.get(v) || []), { m: media(l), n: l.length, sd }]); }
    medido.set(r, new Map([...por].filter(([, l]) => l.length >= MIN_NEGOCIOS && suma(l.map((x) => x.n)) >= MIN_GIRO).map(([v, l]) => {
      const n = suma(l.map((x) => x.n)), m = media(l.map((x) => x.m)), entreNegocios = Math.sqrt(suma(l.map((x) => (x.m - m) ** 2)) / (l.length - 1) / l.length);
      return [v, { n, meta: meta(m, n, Math.max(entreNegocios, Math.sqrt(suma(l.map((x) => x.sd ** 2 / x.n))) / l.length)) }];
    })));
  }
  return aplicar(antes, medido);
}

/** Lo propio y lo del giro juntos: mientras más publicaciones suyas se han medido, más manda lo propio. → { rasgo: { valor: peso } } o null si todavía no dice nada. */
export function juntar(negocio, giro) {
  const out = {};
  let dice = false;
  for (const r of RASGOS) {
    const a = negocio?.[r] || {}, b = giro?.[r] || {};
    out[r] = {};
    for (const v of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const c = a[v] ? a[v].n / (a[v].n + 10) : 0, peso = dos(entre((a[v]?.peso ?? 1) ** c * (b[v]?.peso ?? 1) ** (1 - c), MIN, MAX));
      if (peso !== 1) { out[r][v] = peso; dice = true; }
    }
  }
  return dice ? out : null;
}

/** Peso de un ángulo: el suyo si ya se sabe; si no, el de su tema. Sin pesos, 1. */
export const pesoAngulo = (pesos, angulo) => pesos?.angulo?.[angulo] ?? pesos?.familia?.[familiaDe(angulo)] ?? 1;
/** Para calificar una idea completa (ángulo, y si ya se sabe, formato, día y hora). Sin pesos, 1. */
export const pesoIdea = (pesos, x) => dos(entre(pesoAngulo(pesos, x.angulo) * ['formato', 'dia_semana', 'franja'].reduce((t, r) => t * (pesos?.[r]?.[x[r]] ?? 1), 1), MIN, MAX));

/** Cuántas del mes conviene hacer de cada ángulo. Todos tienen al menos una si caben: se hace más de lo que funciona sin dejar de probar lo demás. → Map */
export function cuotas(pesos, angulos, total) {
  const base = total >= angulos.length ? 1 : 0, w = angulos.map((a) => pesoAngulo(pesos, a)), t = suma(w) || 1;
  const x = angulos.map((a, i) => { const ideal = Math.max(base, (total * w[i]) / t); return { a, ideal, n: Math.max(base, Math.floor(ideal)) }; });
  let faltan = total - suma(x.map((y) => y.n));
  while (faltan > 0) { x.sort((p, q) => (q.ideal - q.n) - (p.ideal - p.n)); x[0].n += 1; faltan--; }
  while (faltan < 0) { const y = x.filter((z) => z.n > base).sort((p, q) => (p.ideal - p.n) - (q.ideal - q.n))[0]; if (!y) break; y.n -= 1; faltan++; }
  return new Map(angulos.map((a) => [a, x.find((y) => y.a === a).n]));
}

/** Lo que ve quien escribe: cuántas van y cuántas conviene, primero lo que falta. */
export function angulosConPeso(pesos, angulos, ya, total, nombres) {
  const c = cuotas(pesos, angulos, total), van = (a) => ya.filter((p) => p.angulo === a).length;
  return angulos.map((a) => ({ a, faltan: c.get(a) - van(a) })).sort((x, y) => y.faltan - x.faltan).map(({ a }) => `${a} (${van(a)} de ${c.get(a)}): ${nombres[a]}`).join('\n');
}

const NOMBRE = { platillo: 'platillos', oferta: 'ofertas y servicios', resenas: 'reseñas', dudas: 'dudas y datos útiles', compartir: 'para compartir o etiquetar', lugar: 'el lugar y su historia', otras: 'otras' };
/** En español sencillo, para el registro y para contárselo a alguien. */
export function resumen(pesos) {
  const l = Object.entries(pesos?.familia || {}).map(([f, x]) => [f, typeof x === 'number' ? x : x.peso]).filter(([, p]) => p !== 1).sort((a, b) => b[1] - a[1]);
  return l.length ? l.map(([f, p]) => `${p > 1 ? 'más' : 'menos'} de ${NOMBRE[f] || f} (${p > 1 ? '+' : ''}${Math.round((p - 1) * 100)}%)`).join(', ') : 'todavía sin conclusiones';
}
