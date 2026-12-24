// Rehacer los calendarios con las mejoras (23-dic-2026, Sebastián: "vamos regenerándolos en cuanto tengamos, a todos (...) es muy
// significativo poder medir con todas estas mejoras qué tanto éxito tenemos"). Cada uno empieza de cero: textos y videos nuevos.
// - Lo que alguien ya decidió no se pierde: el que ya se envió, aceptó, pagó o tiene correcciones se queda como está y se dice cuál es.
// - Antes de vaciarlo se guarda entero en prospeccion.meses_respaldo, con su calendario, por si hay que volver.
// - `meses.mejoras` dice con qué se hizo cada calendario: es lo que permite medir después.
// - Con freno: el negocio que pasa de TOPE_NEGOCIO dólares se detiene y siguen los demás; si todos juntos pasan de TOPE_TOTAL, se
//   detiene la tanda. Nada de aquí le escribe a nadie ni publica.
import * as pdb from '../prospectos/db.js';
import { cambiar, interruptores } from '../prospectos/automaticos.js';
import { usd } from './gasto.js';

/** 23-dic-2026: con tope de 1 dólar en promedio se frenó en 1.03 (Los Taquitos Árabes costó 1.16) y Sebastián lo puso en 1.75 por negocio. */
export const TOPE_NEGOCIO = 1.75;
/** Se le dijo que los 30 costarían unos 30 dólares en total; bastante más que eso se le pregunta. */
export const TOPE_TOTAL = 33;
/** Los interruptores que cambian lo que se escribe. */
export const DE_TEXTO = ['ofertas', 'resenas_100', 'tono_propio', 'estudio_textos', 'ideas', 'tendencias_mes', 'resultados_pesan'];
const CLAVE = 'regenera';
const dolares = (g) => { const u = usd(g); return u.ia + u.voz + u.oir; };

let listo = null;
export function migrarRegenerar() {
  listo ||= (async () => {
    await (await import('./generar.js')).migrar();
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.meses_respaldo (
        id          serial PRIMARY KEY,
        negocio_id  int NOT NULL,
        folio       text NOT NULL,
        mes         text NOT NULL,
        fila        jsonb NOT NULL,      -- prospeccion.meses tal como estaba
        calendario  jsonb,               -- su fila de calendarios, con decisiones y revisión
        motivo      text,
        creado      timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

/** Con qué mejoras se escribe, según lo que está encendido ahora. → { en, con: [..] } */
export async function conQue({ leer = interruptores, ahora = new Date() } = {}) {
  const v = await leer();
  return { en: ahora.toISOString(), con: ['giro', ...DE_TEXTO.filter((k) => v[k])] };
}

/** Por qué no se debe reemplazar un calendario, o [] si se puede. f: su fila de meses; cal: la de calendarios (o null); aMano: guiones escritos a mano. */
export function porQueNo(f, cal, { aMano = [] } = {}) {
  const d = Object.values(cal?.decisiones || {}), no = [];
  if (f.pagado_en) no.push('ya pagó');
  if (f.inicio) no.push('ya aceptó su página');
  if (f.enviado_en) no.push('ya se le envió al negocio');
  if (d.some((x) => x.publicada_en)) no.push('ya tiene publicaciones que salieron');
  if (d.some((x) => x.estado)) no.push('ya decidieron sobre alguna publicación');
  if (d.some((x) => x.texto)) no.push('tiene textos corregidos a mano');
  if ((f.publicaciones || []).some((p) => p.rehecha && !p.fecha_local)) no.push('el equipo mandó cambiar alguna publicación');
  if (f.revisado_en) no.push('la operadora ya aprobó las 30');
  if (aMano.length) no.push('sus guiones se escribieron a mano');
  return no;
}

const calDe = async (folio, mes) => { const C = await import('../calendario/index.js'); await C.migrar(); return C.porReferencia(`prospecto:${folio}:${mes}`); };
/** Todos los que tienen calendario o lo están haciendo, y si se pueden rehacer. → [{ folio, nombre, mes, no: [..] }] */
export async function revisarTodos({ escritos = null } = {}) {
  await migrarRegenerar();
  escritos ||= (await import('./generar.js')).escritosDe;
  const l = (await pdb.q(`SELECT m.*, n.folio, n.nombre FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE NOT n.baja AND NOT n.prueba ORDER BY m.id`)).rows, out = [];
  for (const f of l) out.push({ folio: f.folio, nombre: f.nombre, mes: f.mes, id: f.id, listo: Boolean(f.listo_en), no: porQueNo(f, await calDe(f.folio, f.mes), { aMano: await escritos(f.folio, f.mes) }) });
  return out;
}

/** Guarda lo que hay y deja el mes en cero, para que la fila lo haga otra vez. → { ok } | { no: [motivos] } */
export async function rehacerMes(folio, { motivo = 'con las mejoras', escritos = null } = {}) {
  await migrarRegenerar();
  const G = await import('./generar.js'), n = await pdb.porFolio(folio);
  const f = n && (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id])).rows[0];
  if (!f) return { no: ['no tiene calendario'] };
  if (G.haciendose().includes(f.id)) return { no: ['se está haciendo en este momento'] };
  const cal = await calDe(folio, f.mes), no = porQueNo(f, cal, { aMano: await (escritos || G.escritosDe)(folio, f.mes) });
  if (no.length) return { no };
  if (f.publicaciones.length) await pdb.q('INSERT INTO prospeccion.meses_respaldo (negocio_id, folio, mes, fila, calendario, motivo) VALUES ($1,$2,$3,$4,$5,$6)', [n.id, folio, f.mes, JSON.stringify(f), cal && JSON.stringify(cal), motivo]);
  // Si algo cambió entre leerlo y vaciarlo (la operadora lo aprobó, se envió), no se toca.
  const r = await pdb.q(`UPDATE prospeccion.meses SET publicaciones='[]', ideas=NULL, mejoras=NULL, estado='pendiente', error=NULL, intentos=0, listo_en=NULL, calendario=NULL, gasto='{}'
    WHERE id=$1 AND enviado_en IS NULL AND pagado_en IS NULL AND inicio IS NULL AND revisado_en IS NULL AND publicaciones=$2::jsonb RETURNING id`, [f.id, JSON.stringify(f.publicaciones)]);
  if (!r.rows.length) return { no: ['cambió mientras se preparaba'] };
  if (cal) await (await import('../entrevista/db.js')).q(`UPDATE calendarios SET revision='{}', actualizado=now() WHERE token=$1`, [cal.token]);
  return { ok: true };
}

/* ---------------- La tanda ---------------- */
/**
 * Lo que se manda hacer al subir. Una orden nueva es otro `paso`; la misma no corre dos veces. null = nada.
 * { paso, pausar: 'por qué' } detiene la tanda entera, también lo que va a medias, sin borrar nada; { paso, seguir: true } la reanuda.
 * { paso, encender: ['ideas', …], folios: ['43khae'] | null (todos los que se pueda), cuantos: 1 (los primeros que se pueda de esa lista) }
 */
// 23-dic-2026: la prueba con Márago salió bien y siguen todos los que se pueda, de a uno. Las promociones confirmadas y las fechas de
// Mérida pasaron su ensayo con la IA real (4 de 4 cada una); las fechas se escriben cuando el negocio acepta.
// 24-dic-2026: detenida. Sebastián quiere que las publicaciones que ven antes de aceptar tengan "la mejor calidad posible", y faltan la 3
// (reseñas) y la 5 (estudio de su giro). Para seguir: otro paso con seguir: true.
export const PLAN = { paso: 'pausa-1', pausar: 'espera las mejoras 3 y 5' };
export async function correrPlan({ plan = PLAN, escritos = null, log = console.log } = {}) {
  if (!plan) return null;
  await migrarRegenerar();
  if ((await leerTanda())?.pasos.includes(plan.paso)) return null;
  if (plan.pausar || plan.seguir) {
    const t = (await leerTanda()) || { pasos: [], folios: [] };
    await ponerTanda({ ...t, pasos: [...t.pasos, plan.paso], pausa: plan.pausar || null });
    log(`[rehacer] ${plan.pausar ? `DETENIDA: ${plan.pausar}` : 'sigue'}`);
    await decirTanda(log);
    return { pausa: plan.pausar || null };
  }
  for (const k of plan.encender || []) { await cambiar(k, true); log(`[rehacer] encendido: ${k}`); }
  return ordenar({ paso: plan.paso, folios: plan.folios ?? null, cuantos: plan.cuantos, escritos, log });
}

async function leerTanda() { const v = (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows[0]?.valor; return v ? JSON.parse(v) : null; }
const ponerTanda = (t) => pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [CLAVE, JSON.stringify(t)]);

/**
 * Mete a la tanda los folios que se pueda (o todos). `paso` es el nombre de esta orden: la misma no corre dos veces, aunque el servidor
 * se reinicie. → { entran, quedan: [{ folio, nombre, no }] } o null si ya había corrido
 */
export async function ordenar({ paso, folios = null, cuantos = Infinity, escritos = null, log = console.log } = {}) {
  await migrarRegenerar();
  const t = (await leerTanda()) || { pasos: [], folios: [] };
  if (t.pasos.includes(paso)) return null;
  const cola = t.cola || [], todos = await revisarTodos({ escritos }), van = todos.filter((x) => !t.folios.includes(x.folio) && !cola.includes(x.folio) && (!folios || folios.includes(x.folio))), entran = [], quedan = [];
  // Primero los que no tienen calendario completo: a esos no se les quita nada mientras esperan.
  van.sort((a, b) => (folios ? folios.indexOf(a.folio) - folios.indexOf(b.folio) : a.listo - b.listo));
  for (const x of van) {
    if (entran.length >= cuantos) break;
    if (x.no.length) quedan.push({ folio: x.folio, nombre: x.nombre, no: x.no }); else entran.push(x.folio);
  }
  await ponerTanda({ ...t, pasos: [...t.pasos, paso], cola: [...cola, ...entran], motivo: paso });
  log(`[rehacer] ${paso}: entran ${entran.length}: ${entran.join(', ') || '-'}`);
  for (const x of quedan) log(`[rehacer] se queda como está ${x.folio} ${x.nombre}: ${x.no.join('; ')}`);
  await avanzar({ escritos, log });
  return { entran, quedan };
}

/**
 * Empieza los que siguen, de a VENTANA: uno hace sus videos mientras el otro escribe. Cada calendario se vacía hasta que le toca, así el
 * anterior se sigue viendo; y si la tanda se frena por gasto, los que faltan se quedan con el suyo. → los que empezaron
 */
export const VENTANA = 2;
export async function avanzar({ ventana = VENTANA, escritos = null, log = console.log } = {}) {
  await migrarRegenerar();
  const out = [];
  for (let t = await leerTanda(); t?.cola?.length; t = await leerTanda()) {
    const e = await estadoTanda();
    if (e.frenada || e.haciendo >= ventana) break;
    const [folio, ...cola] = t.cola, r = await rehacerMes(folio, { motivo: t.motivo || 'con las mejoras', escritos });
    await ponerTanda({ ...t, cola, folios: r.ok ? [...t.folios, folio] : t.folios });
    if (r.ok) out.push(folio); else log(`[rehacer] se queda como está ${folio}: ${r.no.join('; ')}`);
  }
  if (out.length) log(`[rehacer] empiezan: ${out.join(', ')}`);
  return out;
}

/**
 * Cómo va: { de, listos, gastado, promedio, detenidos, atorados, frenada }. null si no hay tanda.
 * El que pasa de su tope se detiene solo él y siguen los demás (23-dic-2026, Sebastián: "Solo para el negocio que pase el tope.
 * Continúa con los demás."). `frenada` es para todos: cuando la suma pasa de TOPE_TOTAL.
 */
export async function estadoTanda({ tope = TOPE_NEGOCIO, tope_total = TOPE_TOTAL } = {}) {
  await migrarRegenerar();
  const t = await leerTanda();
  if (!t?.folios.length && !t?.cola?.length) return null;
  const l = (await pdb.q(`SELECT n.folio, m.estado, m.intentos, m.listo_en IS NOT NULL AS listo, m.gasto FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio = ANY($1) ORDER BY m.id`, [t.folios])).rows.map((x) => ({ ...x, usd: dolares(x.gasto) }));
  const listos = l.filter((x) => x.listo), gastado = l.reduce((s, x) => s + x.usd, 0), detenidos = l.filter((x) => !x.listo && x.usd > tope), vivos = l.filter((x) => !x.listo && x.usd <= tope);
  // Uno que ya agotó sus intentos no detiene a los demás.
  return { folios: t.folios, cola: t.cola || [], haciendo: vivos.filter((x) => x.intentos < 6).length, atorados: vivos.filter((x) => x.intentos >= 6).map((x) => x.folio), detenidos: detenidos.map((x) => ({ folio: x.folio, usd: x.usd })), de: l.length + (t.cola || []).length, listos: listos.length, gastado, promedio: listos.length ? listos.reduce((s, x) => s + x.usd, 0) / listos.length : 0, frenada: gastado > tope_total || Boolean(t.pausa), pausa: t.pausa || null, faltan: l.filter((x) => !x.listo).map((x) => x.folio) };
}
/** Los de la tanda que no deben seguir: el que pasó de su tope, o todos los que faltan si ya se pasó del total. */
export const frenadosTanda = (e) => (!e ? [] : e.frenada ? e.faltan : e.detenidos.map((x) => x.folio));
/** Para detener a uno a media hechura: una función que dice por qué parar, o null si ese mes no es de la tanda o ya estaba entregado. */
export async function frenoDe(f, { tope = TOPE_NEGOCIO } = {}) {
  const t = !f.listo_en && await leerTanda().catch(() => null);
  if (!t?.folios?.length || !(await pdb.q('SELECT 1 FROM prospeccion.negocios WHERE id=$1 AND folio = ANY($2)', [f.negocio_id, t.folios])).rows.length) return null;
  return (g) => (t.pausa ? `detenida: ${t.pausa}` : dolares(g) > tope ? `pasó de su tope de ${tope} USD` : null);
}
let dicho = '';
export async function decirTanda(log = console.log) {
  const e = await estadoTanda();
  if (!e) return null;
  const fin = !e.cola.length && !e.haciendo;
  const t = `van ${e.listos} de ${e.de}, ${e.gastado.toFixed(2)} USD, ${e.promedio.toFixed(2)} por negocio${e.pausa ? `; DETENIDA: ${e.pausa}; a medias o sin empezar: ${[...e.faltan, ...e.cola].join(', ')}` : e.frenada ? `; FRENADA: el tope de todos es ${TOPE_TOTAL} USD` : fin ? '; TERMINADA' : ''}${e.detenidos.length ? `; detenidos por su tope de ${TOPE_NEGOCIO}: ${e.detenidos.map((x) => `${x.folio} (${x.usd.toFixed(2)})`).join(', ')}` : ''}${e.atorados.length ? `; no salieron: ${e.atorados.join(', ')}` : ''}`;
  if (t !== dicho) log(`[rehacer] ${dicho = t}`);
  return e;
}
