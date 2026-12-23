// Resultados de lo publicado (23-dic-2026, mejora 10). Qué se guarda de cada publicación que salió, cómo se leen sus likes,
// comentarios, envíos y alcance, y el ajuste de cada semana. Las cuentas están en aprender.js.
//
// Dos interruptores (automaticos.js), los dos APAGADOS hasta que Sebastián diga:
// - resultados: cada lunes lee lo publicado por medio del publicador y ajusta los pesos. No cambia ninguna publicación.
// - resultados_pesan: los pesos influyen en las ideas que se escriben de ahí en adelante. Lo ya escrito no se toca.
// Nada de aquí le escribe a nadie ni publica. Lo de ejemplo queda marcado con fuente='ejemplo' y nunca se mezcla con lo de verdad.
import * as pdb from '../prospectos/db.js';
import { config } from '../config.js';
import { encendido } from '../prospectos/automaticos.js';
import { fechaLocal, sumarDias } from './fechas.js';
import { ajustarGiro, ajustarNegocio, juntar, METRICAS, puntuar, rasgosDe, resumen } from './aprender.js';

const pick = (o, l) => Object.fromEntries(l.map((k) => [k, o[k]]));
const DIA = 86400e3, MERIDA_MS = 6 * 3600e3;
/** Se mide a los 7 días: casi todo ya pasó y Meta tarda hasta 48 horas en dar sus números. Después de 35 ya no se intenta. */
export const MADURA = 7, VENCE = 35, VENTANA = 120;
const HORA = 6;

let listo = null;
export function migrarResultados() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.resultados (
      id            text PRIMARY KEY,                -- el de la publicación en el publicador (una por red)
      negocio_id    int NOT NULL,
      giro          text NOT NULL,
      pieza         text NOT NULL,                   -- <folio>:<mes>:<día>: la misma en Facebook e Instagram
      red           text NOT NULL,
      post_id       text,                            -- el identificador en la red
      permalink     text,
      publicada_en  timestamptz NOT NULL,
      rasgos        jsonb NOT NULL DEFAULT '{}',     -- { familia, angulo, formato, dia_semana, franja }: de esto se aprende
      ficha         jsonb NOT NULL DEFAULT '{}',     -- { tema, fotos, portada, duracion, corregida }: para entenderla después
      metricas      jsonb,                           -- { me_gusta, comentarios, envios, alcance }; null = la red no lo dio
      medida_en     timestamptz,
      falta         text,                            -- permiso que faltó o error de la última lectura
      fuente        text NOT NULL DEFAULT 'meta',    -- meta | ejemplo
      creado        timestamptz NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS resultados_negocio ON prospeccion.resultados (negocio_id, publicada_en);
    CREATE TABLE IF NOT EXISTS prospeccion.pesos (
      ambito        text NOT NULL,                   -- negocio | giro
      clave         text NOT NULL,                   -- negocios.id o la clave del giro
      fuente        text NOT NULL DEFAULT 'meta',
      pesos         jsonb NOT NULL,
      medidas       int NOT NULL DEFAULT 0,
      semana        text NOT NULL,                   -- el lunes del último ajuste: no se ajusta dos veces la misma semana
      actualizado   timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (ambito, clave, fuente))`).catch((e) => { listo = null; throw e; });
  return listo;
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, '_').replace(/^_|_$/g, '');
/** Con quién se compara: el giro guardado, y aparte las cafeterías y panaderías, que publican muy distinto a un restaurante. */
export const claveGiro = (n) => (norm(n.giro) === 'restaurante' && /cafe|coffee|panader|baker|pasteler|reposter|postre|helad|never|paleter/.test(norm(n.tipo)) ? 'cafeteria_panaderia' : norm(n.giro) || 'otro');

/**
 * Al publicar: deja anotado qué se publicó, en qué red y con qué características. publicaciones: lo que contestó el publicador.
 * Se guarda siempre, también con los interruptores apagados: lo que no se anota hoy no se puede aprender después.
 */
export async function anotarPublicada(n, { mes, p, publicaciones, ahora = new Date(), fuente = 'meta' }) {
  await migrarResultados();
  const f = (await pdb.q('SELECT publicaciones FROM prospeccion.meses WHERE negocio_id=$1 AND mes=$2', [n.id, mes])).rows[0], g = f?.publicaciones.find((x) => x.dia === p.dia) || {};
  const ficha = { tema: g.tema || null, fotos: (g.escenas || []).map((e) => String(e.foto)), portada: g.portada ?? null, duracion: g.duracion ?? null, corregida: Boolean(g.texto && p.texto && g.texto !== p.texto) };
  let k = 0;
  for (const x of publicaciones || []) {
    if (!x?.id || !['facebook', 'instagram'].includes(x.red)) continue;
    k += (await pdb.q(`INSERT INTO prospeccion.resultados (id, negocio_id, giro, pieza, red, post_id, permalink, publicada_en, rasgos, ficha, fuente) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (id) DO NOTHING RETURNING id`,
      [String(x.id), n.id, claveGiro(n), `${n.folio}:${mes}:${p.dia}`, x.red, x.post_id || null, x.permalink || null, ahora, JSON.stringify(rasgosDe(g, ahora)), JSON.stringify(ficha), fuente])).rows.length;
  }
  return k;
}

/** Los números de verdad: el publicador tiene los permisos de cada página y es el que le pregunta a Meta. */
export async function fuenteMeta(n, ids) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetch(`${config.publicadorUrl}/v1/servicio/publicaciones/resultados`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify({ cliente_id: n.publicador_cliente_id, ids }), signal: AbortSignal.timeout(120000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j.resultados || [];
}

const numero = (x) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.round(x) : null);
/** Lee lo que ya maduró y no se ha medido. → { medidas, sin: [errores] } */
export async function leer({ ahora = new Date(), pedir = fuenteMeta, fuente = 'meta' } = {}) {
  await migrarResultados();
  const filas = (await pdb.q(`SELECT r.id, r.publicada_en, r.rasgos, n.id AS negocio_id, n.folio, n.publicador_cliente_id FROM prospeccion.resultados r JOIN prospeccion.negocios n ON n.id=r.negocio_id
    WHERE r.medida_en IS NULL AND r.fuente=$1 AND r.publicada_en <= $2 AND r.publicada_en > $3 AND NOT n.baja ORDER BY r.publicada_en`, [fuente, new Date(+ahora - MADURA * DIA), new Date(+ahora - VENCE * DIA)])).rows;
  const por = new Map(), sin = [];
  for (const f of filas) por.set(f.negocio_id, [...(por.get(f.negocio_id) || []), f]);
  let medidas = 0;
  for (const l of por.values()) for (let i = 0; i < l.length; i += 25) {
    const tanda = l.slice(i, i + 25);
    let r;
    // Un negocio que falla (quitó el permiso, borró la página) no detiene a los demás; se intenta otra vez la semana que sigue.
    try { r = await pedir({ id: l[0].negocio_id, folio: l[0].folio, publicador_cliente_id: l[0].publicador_cliente_id }, tanda.map((x) => x.id), tanda); } catch (e) { sin.push(`${l[0].folio}: ${e.message}`); break; }
    for (const x of r) {
      const f = tanda.find((y) => y.id === String(x.id));
      if (!f) continue;
      const m = Object.fromEntries(METRICAS.map((k) => [k, numero(x.metricas?.[k])])), hay = Object.values(m).some((v) => v !== null), falta = [x.falta].flat().filter(Boolean).join('; ').slice(0, 300) || null;
      const salio = x.publicada && !Number.isNaN(+new Date(x.publicada)) ? new Date(x.publicada) : null;
      // La hora en que salió de verdad manda sobre la hora en que se pidió.
      await pdb.q(`UPDATE prospeccion.resultados SET metricas=$2, medida_en=$3, falta=$4, post_id=coalesce($5, post_id), permalink=coalesce($6, permalink), publicada_en=coalesce($7, publicada_en), rasgos=$8 WHERE id=$1`,
        [f.id, hay ? JSON.stringify(m) : null, hay ? ahora : null, falta, x.post_id || null, x.permalink || null, salio, JSON.stringify(salio ? { ...f.rasgos, ...pick(rasgosDe({}, salio), ['dia_semana', 'franja']) } : f.rasgos)]);
      if (hay) medidas++;
    }
  }
  return { medidas, sin };
}

export const lunesDe = (ahora) => { const d = fechaLocal(ahora), s = new Date(`${d}T00:00:00Z`).getUTCDay(); return sumarDias(d, -((s + 6) % 7)); };
/** Ajusta los pesos de cada negocio y de cada giro. Repetirlo en la misma semana no los mueve otra vez. → [{ ambito, clave, medidas, resumen }] */
export async function ajustar({ ahora = new Date(), fuente = 'meta' } = {}) {
  await migrarResultados();
  const semana = lunesDe(ahora), filas = (await pdb.q(`SELECT negocio_id, giro, pieza, red, metricas, rasgos FROM prospeccion.resultados WHERE medida_en IS NOT NULL AND fuente=$1 AND publicada_en > $2 AND publicada_en <= $3`, [fuente, new Date(+ahora - VENTANA * DIA), ahora])).rows;
  const guardados = new Map((await pdb.q('SELECT ambito, clave, pesos, semana FROM prospeccion.pesos WHERE fuente=$1', [fuente])).rows.map((x) => [`${x.ambito}:${x.clave}`, x]));
  const negocios = new Map(), giros = new Map(), out = [];
  for (const f of filas) { const k = String(f.negocio_id); if (!negocios.has(k)) negocios.set(k, { giro: f.giro, filas: [] }); negocios.get(k).filas.push(f); }
  const poner = async (ambito, clave, medidas, hacer) => {
    const ya = guardados.get(`${ambito}:${clave}`);
    if (ya && ya.semana >= semana) return;
    const pesos = hacer(ya?.pesos || {});
    await pdb.q(`INSERT INTO prospeccion.pesos (ambito, clave, fuente, pesos, medidas, semana) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (ambito, clave, fuente) DO UPDATE SET pesos=EXCLUDED.pesos, medidas=EXCLUDED.medidas, semana=EXCLUDED.semana, actualizado=now() WHERE prospeccion.pesos.semana < EXCLUDED.semana`, [ambito, clave, fuente, JSON.stringify(pesos), medidas, semana]);
    out.push({ ambito, clave, medidas, resumen: resumen(pesos) });
  };
  for (const [id, x] of negocios) { x.piezas = puntuar(x.filas); giros.set(x.giro, [...(giros.get(x.giro) || []), x.piezas]); await poner('negocio', id, x.piezas.length, (antes) => ajustarNegocio(x.piezas, antes)); }
  for (const [g, grupos] of giros) await poner('giro', g, grupos.reduce((t, l) => t + l.length, 0), (antes) => ajustarGiro(grupos, antes));
  // Los que ya no tienen nada medido en la ventana vuelven poco a poco a pesar igual.
  for (const [k, x] of guardados) { const viejo = x.ambito === 'negocio' ? !negocios.has(x.clave) : !giros.has(x.clave); if (viejo) await poner(x.ambito, x.clave, 0, (antes) => (x.ambito === 'negocio' ? ajustarNegocio([], antes) : ajustarGiro([], antes))); }
  return out;
}

/** Los pesos con los que se escribe para un negocio, o null: apagado, sin datos o sin conclusiones todavía se escribe como siempre. */
export async function pesosPara(n, { prendido = encendido, fuente = 'meta' } = {}) {
  if (!(await prendido('resultados_pesan'))) return null;
  await migrarResultados();
  const r = (await pdb.q(`SELECT ambito, pesos FROM prospeccion.pesos WHERE fuente=$1 AND ((ambito='negocio' AND clave=$2) OR (ambito='giro' AND clave=$3))`, [fuente, String(n.id), claveGiro(n)])).rows;
  return juntar(r.find((x) => x.ambito === 'negocio')?.pesos, r.find((x) => x.ambito === 'giro')?.pesos);
}

const CLAVE = 'resultados_semana';
let hasta = 0;
/** Una vez por semana, desde el lunes a las 6 de la mañana. Si algo falla se intenta otra vez en una hora. → { semana, … } | null */
export async function pasadaResultados({ ahora = new Date(), prendido = encendido, pedir = fuenteMeta, log = (t) => console.log(`[resultados] ${t}`) } = {}) {
  if (+ahora < hasta || !(await prendido('resultados'))) return null;
  const semana = lunesDe(ahora), l = new Date(+ahora - MERIDA_MS);
  if (l.getUTCDay() === 1 && l.getUTCHours() < HORA) return null;
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  if (((await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows[0]?.valor || '') >= semana) return null;
  hasta = +ahora + 3600e3;
  const r = await leer({ ahora, pedir });
  // Si el lunes nada se pudo leer, casi siempre es que el publicador está caído: se espera una hora. Desde el martes se sigue con lo que haya.
  if (!r.medidas && r.sin.length && l.getUTCDay() === 1) { log(`nada se pudo leer, se intenta en una hora: ${r.sin.join(' | ')}`); return null; }
  const a = await ajustar({ ahora });
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [CLAVE, semana]);
  hasta = 0;
  log(`semana del ${semana}: ${r.medidas} medidas${r.sin.length ? `; sin leer: ${r.sin.join(' | ')}` : ''}`);
  for (const x of a) log(`${x.ambito} ${x.clave}, ${x.medidas} publicaciones: ${x.resumen}`);
  return { semana, ...r, ajustes: a };
}
