// Cada falla se arregla en la parte que falló (31-dic-2026). Antes casi cualquier falla del video mandaba escribir OTRA publicación: si fallaba la voz o una letra, se
// perdía una idea que estaba bien. Ahora la idea (tema, ángulo, producto y objetivo) se queda siempre, y solo cambia:
//   voz               → otra toma de esa frase: mismo guion, mismas fotos, mismo estilo
//   foto              → otra foto en esa escena, si hay una que sí muestre lo que se dice; si no, se corrige esa frase
//   letras, cara      → el acomodo: otro estilo
//   gancho, cierre    → esa escena
//   guion             → el mismo guion, corregido con el motivo
//   objetivo u otra   → lo que diga el motivo; si no se sabe, primero el acomodo y después el guion
// Agotados los intentos (los topes de siempre, revisor.js), la publicación se aparta con su causa y se sigue con las demás. Escribir otra queda solo para lo que no es
// una falla de esa publicación: repite la idea de otra, su promoción venció o usaba una foto que ya no está.
// Aquí no se le pregunta nada a la IA: se decide qué toca. Lo escribe guion.js (corregir) y lo lleva a cabo generar.js.
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const raices = (t) => plano(t).split(' ').filter((w) => w.length > 3).map((w) => w.replace(/e?s$/, ''));

/** Las causas que se guardan en p.apartada.causa y en meses.detenido.causa. Si fallan varias, manda la primera de esta lista. */
export const CAUSAS = ['foto', 'letras', 'cara', 'voz', 'gancho', 'cierre', 'guion', 'objetivo', 'otro'];
const DE_CRITERIO = { foto: 'foto', foto_escena: 'foto', legible: 'letras', imagen: 'letras', cara: 'cara', voz: 'voz', gancho: 'gancho', cierre: 'cierre', objetivo: 'objetivo', publicable: 'otro' };
/** De un criterio del revisor a su causa. Los que no están (una_idea, se_entiende, concreta, cuida, pedido, voz_sola) son del guion. */
export const causaDe = (criterio) => DE_CRITERIO[criterio] || 'guion';
export const principal = (fallas) => CAUSAS.find((c) => fallas.some((f) => f.causa === c)) || 'otro';

const PISTAS = [['voz', /\b(voz|se oye|oye|audio|sonido|pronunci\w*|silencio)\b/], ['cara', /\b(cara|rostro|ojos|boca|nariz)\b/], ['letras', /\b(letras?|letrero|texto|palabras?|cortad\w*|encimad\w*|tapad\w*|ilegible|no se lee\w*|contraste|recuadro|borros\w*|negro)\b/], ['foto', /\b(foto\w*|imagen|se ve|muestra|aparece)\b/]];
/** Qué se arregla: 'voz' | 'foto' | 'acomodo' | 'gancho' | 'cierre' | 'guion'. veces: cuántas veces se ha intentado arreglar ya. */
export function parteDe(f, { cual = 'pieza', veces = 0 } = {}) {
  const c = f.causa === 'cara' || f.causa === 'letras' ? 'acomodo' : f.causa;
  if (['voz', 'foto', 'acomodo', 'gancho', 'cierre', 'guion'].includes(c)) return c;
  if (cual === 'guion') return 'guion';
  // El guion ya se aprobó antes de hacer el video: si no se sabe qué fue, primero lo que menos cambia.
  const pista = PISTAS.find(([, re]) => re.test(plano(f.detalle)))?.[0];
  return pista && !veces ? (pista === 'voz' || pista === 'foto' ? pista : 'acomodo') : veces ? 'guion' : 'acomodo';
}

/** Lo que dijo el revisor, en fallas: [{ causa, criterio, detalle, cita, cuadro }]. Acepta también los puros motivos ("gancho: genérico"). */
export const fallasDe = (r) => (r?.fallas?.length ? r.fallas.map((f) => ({ causa: causaDe(f.criterio), criterio: f.criterio, detalle: f.falla, cita: f.cita || '', ...(f.cuadro ? { cuadro: f.cuadro } : {}) }))
  : (r?.motivos || []).map((m) => { const x = /^([a-z_]+): ([\s\S]*)$/.exec(String(m)); return x ? { causa: causaDe(x[1]), criterio: x[1], detalle: x[2], cita: '' } : { causa: 'otro', criterio: '', detalle: String(m), cita: '' }; }));

const CUADROS = [0.12, 0.4, 0.68, 0.95]; // los mismos momentos del video que se le enseñan (generar.js)
/** En qué escena está la falla: la que tiene lo que cita, la del cuadro que señala o la única cuya frase comparte palabras con el motivo. → número de escena, 'cta' o null */
export function escenaDe(p, f) {
  const es = p.escenas || [], citas = [f.cita, ...[...String(f.detalle || '').matchAll(/["“«']([^"”»']{3,})["”»']/g)].map((x) => x[1])].map(plano).filter((x) => x.length > 2);
  const lee = es.map((e) => [e.pantalla, e.voz, e.cifra, ...(e.items || [])].map(plano).join(' | ')), fin = [p.cta?.titulo, p.cta?.accion, p.cta?.voz].map(plano).join(' | ');
  for (const c of citas) { const i = lee.findIndex((t) => t.includes(c)); if (i >= 0) return i; if (fin.includes(c)) return 'cta'; }
  if (f.nombra) { const i = lee.findIndex((t) => { const s = new Set(raices(t)); return raices(f.nombra).some((w) => s.has(w)); }); if (i >= 0) return i; }
  if (f.cuadro >= 1 && f.cuadro <= CUADROS.length) { const i = Math.floor(CUADROS[f.cuadro - 1] * (es.length + 1)); return i >= es.length ? 'cta' : i; }
  const dice = new Set(raices(f.detalle)), tocan = lee.map((t) => new Set(raices(t).filter((w) => dice.has(w))).size), mas = Math.max(0, ...tocan);
  return mas && tocan.filter((x) => x === mas).length === 1 ? tocan.indexOf(mas) : null;
}

const cosas = (t) => String(t || '').split(/[,;/]|\s(?:y|e|o)\s/).map((x) => raices(x)[0]).filter(Boolean);
const desc = (f) => `${f?.nombre || ''} ${f?.que || ''}`;
/** ¿La descripción de esa foto dice todo lo que se nombra? */
export const muestra = (f, nombra) => { const t = new Set(raices(desc(f))), c = cosas(nombra); return c.length > 0 && c.every((w) => t.has(w)); };
/**
 * Otra foto para esa escena: una que sí muestre lo que nombra, que no salga en otra escena de la publicación y que no se haya probado ya ahí. nombra: lo que dice el texto y la
 * foto no enseña; si no se sabe, las palabras que cita quien la revisó. → la foto o null
 */
export function otraFoto(p, i, m, { nombra = '', cita = '' } = {}) {
  const e = p.escenas[i], usadas = new Set(p.escenas.map((x) => String(x.foto))), malas = new Set(e?.no_va || []);
  // Una foto a pantalla completa no se cambia por una que se vería chica, si se puede.
  const libres = m.fotos.filter((f) => !usadas.has(String(f.id)) && !malas.has(String(f.id))), llena = (f) => (f.ancho && f.alto ? f.ancho / f.alto <= 0.75 : true);
  if (nombra) return libres.filter((f) => muestra(f, nombra)).sort((a, b) => llena(b) - llena(a))[0] || null;
  const dice = raices(cita), va = (f) => { const t = new Set(raices(desc(f))); return dice.filter((w) => t.has(w)).length; };
  return dice.length ? libres.filter((f) => va(f) >= Math.min(2, dice.length)).sort((a, b) => va(b) - va(a) || llena(b) - llena(a))[0] || null : null;
}

/** Qué frases no se oyeron bien: aquellas a las que les falta más de una de cada cuatro palabras. Si no se puede saber cuál fue, todas. → [0, 2, 'cta'] */
export function malOidas(p, oido) {
  const oidas = new Set(raices(oido)), todas = [...p.escenas.map((e, i) => [i, e.voz]), ['cta', p.cta?.voz]].filter(([, v]) => v);
  const mal = oido ? todas.filter(([, v]) => { const w = raices(v); return w.length && w.filter((x) => oidas.has(x)).length / w.length < 0.75; }).map(([k]) => k) : [];
  return mal.length ? mal : todas.map(([k]) => k);
}
/** Marca esas frases para grabarse otra vez (plantillas.js, otraToma). Cambia p. */
export function repetirToma(p, cuales) { p.tomas = { ...p.tomas }; for (const k of cuales) p.tomas[k] = (p.tomas[k] || 0) + 1; }

/** Se rindió: no sale, no cuenta y no detiene a las demás. Cambia p. */
export function apartar(p, causa, detalle, ahora = new Date()) {
  for (const k of ['corrige', 'en_revision', 'espera', 'va', 'queda', 'fijo', 'ultimo']) delete p[k];
  return Object.assign(p, { estado: 'apartada', apartada: { causa: CAUSAS.includes(causa) ? causa : 'otro', detalle: String(detalle || '').slice(0, 300), en: ahora.toISOString() }, motivo: p.motivo || String(detalle || '').slice(0, 400) });
}
/** No salió: 'fallo' es como se llamaba antes y así quedó en los meses de antes. */
export const noSalio = (p) => ['fallo', 'apartada'].includes(p.estado);

/** Se apartó porque su idea era obvia o repetida: de eso hay otras ideas, no es que el proceso esté mal, y no detiene al negocio (2-ene-2027). */
const DE_IDEA = /\(guion, \d de \d\): (obvia|distinta): /;
/** Con cuántas seguidas por la misma causa se detiene el negocio. */
export const SEGUIDAS = 3;
/**
 * ¿Hay que detenerlo? Se cuentan las que se APARTAN, en el orden en que terminaron, sin ninguna buena en medio. No las que fallan una revisión: una de cada tres falla la primera vez y
 * casi todas se arreglan, así que tres seguidas pasarían solas en uno de cada diez negocios. Que tres agoten sus tres intentos por lo mismo ya no es casualidad: es el proceso.
 * → { causa, detalle, dias: [n, n, n], en } o null
 */
export function racha(pubs, ahora = new Date()) {
  const fin = pubs.map((p) => ({ p, en: p.estado === 'apartada' ? p.apartada?.en : p.estado === 'lista' ? p.hecha_en : null })).filter((x) => x.en && !x.p.apartada?.contada && !(x.p.estado === 'apartada' && DE_IDEA.test(x.p.motivo || ''))).sort((a, b) => (a.en < b.en ? -1 : a.en > b.en ? 1 : a.p.n - b.p.n)).slice(-SEGUIDAS).map((x) => x.p);
  // "otro" junta lo que no tiene nombre: ahí es la misma causa solo si además dice lo mismo ("tiene un tramo en negro"). Sin contar lo que se midió ni en qué escena fue: "dura 61.3 segundos" y "dura 64.8 segundos" son la misma.
  const lo = (p) => plano(String(p.apartada.detalle || '').replace(/\d+\.\d+|(?<=escena )\d+/g, ' ')), igual = (p) => p.apartada.causa === fin[0].apartada.causa && (p.apartada.causa !== 'otro' || lo(p) === lo(fin[0]));
  if (fin.length < SEGUIDAS || !fin.every((p) => p.estado === 'apartada' && igual(p))) return null;
  return { causa: fin[0].apartada.causa, detalle: fin.at(-1).apartada.detalle, dias: fin.map((p) => p.n), en: ahora.toISOString() };
}
