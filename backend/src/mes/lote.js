// Los 29 que estaban por revisar (23-dic-2026, Sebastián: "Genera la de los 29", por unos 28 dólares). Entran una sola vez y con tope:
// si lo gastado más lo que falta va a pasar de ahí, no empieza otro negocio y queda en el registro para avisarle. El interruptor
// 'fila_mes' sigue apagado: los que lleguen después no entran hasta que él lo diga. Nada de aquí le escribe a nadie.
import * as pdb from '../prospectos/db.js';
import { usd } from './gasto.js';

export const TOPE = 28, CUANTOS = 29, POR_NEGOCIO = 0.95;
const CLAVE = 'fila_29';
const total = (g) => { const u = usd(g); return u.ia + u.voz + u.oir; };

/** filas: [{ folio, estado, listo, empezo, gasto }] → { gastado, promedio, frenados: [folios que no deben seguir], listos } */
export function cuenta(filas, { tope = TOPE } = {}) {
  const x = filas.map((f) => ({ ...f, usd: total(f.gasto) })), listos = x.filter((f) => f.listo), faltan = x.filter((f) => !f.listo);
  const gastado = x.reduce((t, f) => t + f.usd, 0), promedio = listos.length ? listos.reduce((t, f) => t + f.usd, 0) / listos.length : POR_NEGOCIO;
  let va = gastado + faltan.filter((f) => f.empezo).reduce((t, f) => t + Math.max(0, promedio - f.usd), 0);
  const frenados = gastado >= tope ? faltan.map((f) => f.folio) : [];
  if (!frenados.length) for (const f of faltan.filter((y) => !y.empezo)) { va += promedio; if (va > tope + 0.005) frenados.push(f.folio); }
  return { gastado, promedio, frenados, listos: listos.length, de: x.length };
}

async function folios() {
  const v = (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows[0]?.valor;
  return v ? JSON.parse(v) : null;
}
export async function estado() {
  const l = await folios().catch(() => null);
  if (!l) return null;
  const filas = (await pdb.q(`SELECT n.folio, m.estado, m.listo_en IS NOT NULL AS listo, jsonb_array_length(m.publicaciones) > 0 AS empezo, m.gasto FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio = ANY($1) ORDER BY m.id`, [l])).rows;
  return cuenta(filas);
}
/** Los que no deben empezar (o seguir) para no pasar del tope. */
export const frenados = async () => (await estado())?.frenados || [];

let dicho = '';
/** Deja en el registro cómo va, cuando cambia. */
export async function decir() {
  const e = await estado();
  if (!e) return null;
  const t = `van ${e.listos} de ${e.de}, ${e.gastado.toFixed(2)} USD de ${TOPE}, ${e.promedio.toFixed(2)} por negocio${e.listos === e.de ? '; TERMINADA' : e.frenados.length && e.frenados.length >= e.de - e.listos ? `; FRENADA por el tope, faltan: ${e.frenados.join(', ')}` : e.frenados.length ? `; sigue, pero a este paso no alcanzaría para: ${e.frenados.join(', ')}` : ''}`;
  if (t !== dicho) console.log(`[fila 29] ${dicho = t}`);
  return e;
}

/** El Apapacho se empezó a escribir como si fuera vegano (tiene opciones vegetarianas, pero sirve pescado y cerdo): empieza otra vez. */
export async function repetirUnaVez({ folio = 'qhat2x', clave = 'fila_29_qhat2x' } = {}) {
  if (!(await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [clave])).rows.length) return 0;
  const r = await pdb.q(`UPDATE prospeccion.meses m SET publicaciones='[]', estado='pendiente', error=NULL, intentos=0 FROM prospeccion.negocios n WHERE n.id=m.negocio_id AND n.folio=$1 AND m.listo_en IS NULL AND jsonb_array_length(m.publicaciones) > 0 RETURNING m.id`, [folio]);
  if (r.rows.length) console.log(`[fila 29] ${folio} empieza otra vez`);
  return r.rows.length;
}

/**
 * El primer repaso de pantallas cambió de más: en El Apapacho quitó "¿Comer o *leer*?" y "¿Ceviche con *nopal*?" por frases más flojas
 * (23-dic-2026). Lo que todavía se está haciendo vuelve a su video de antes; lo que ya salió vuelve a su frase y se hace otra vez.
 * Todo pasa después por la regla nueva, que solo mira platillos y productos. [la que quedó, la original]
 */
export const CORRIGE = { qhat2x: [['Todo va bien *revuelto*', '¿Ceviche con *nopal*?'], ['El sabor empieza *abajo*', 'La base es *miltomate*'], ['Para seguir a *gusto*', 'Sí, hay *mosquitos*'], ['Para *elegir* con calma', 'Ella pidió *probar*'], ['Alexandra lo *contó*', 'Y arriba, una *librería*'],
  ['No hay que *escoger*', '¿Comer o *leer*?'], ['Después toca *curiosear*', 'Arriba, *librería feminista*'], ['Lleva de *todo* dentro', 'Nopal *curado* dentro'], ['Todo en una *dirección*', 'Mole, libros y *murales*'], ['Conectada con el *restaurante*', 'Dos: una librería *arriba*'],
  ['Con *pico de gallo*', 'Lleva *nopal* curado'], ['*Totopos* van al lado', 'Base de *miltomate* tatemado'], ['El nombre lo *dice*', 'Y luego está el *arte*'], ['Ese es el *fondo*', 'Salsa de *miltomate*'], ['Son sus *palabras*', '"Pero el mole *uff*"']],
'6354qd': [['También se *lleva*', 'Rapokki *con queso*'], ['¿Lo dices *coreanas*?', '¿Botanas *coreanas*?']], '43khae': [] };
export async function corregirUnaVez({ que = CORRIGE, clave = 'fila_29_fotos_4' } = {}) {
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  if (!(await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,now()::text) ON CONFLICT DO NOTHING RETURNING clave', [clave])).rows.length) return 0;
  let k = 0;
  for (const [folio, pares] of Object.entries(que)) {
    const f = (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.estado IN ('listo','videos') AND m.enviado_en IS NULL AND m.revisado_en IS NULL ORDER BY m.id LIMIT 1`, [folio])).rows[0];
    if (!f) continue;
    for (const p of f.publicaciones) {
      // Las que mandó rehacer el equipo no se tocan.
      if (p.rehecha || !p.escenas) continue;
      if (p.anterior && p.estado === 'pendiente') { const { version } = p, a = p.anterior; for (const x of Object.keys(p)) delete p[x]; Object.assign(p, a, { version, estado: 'lista' }); }
      const van = p.escenas.map((e) => [e, pares.find(([mala]) => mala === e.pantalla)?.[1]]).filter(([, buena]) => buena);
      if (van.length) {
        const antes = p.estado === 'lista' ? structuredClone(p) : null;
        if (antes) delete antes.repasar;
        for (const [e, buena] of van) e.pantalla = buena;
        for (const x of ['pantallas', 'portada', 'repasar']) delete p[x];
        Object.assign(p, { ...(antes ? { anterior: antes } : {}), estado: 'pendiente', version: (p.version || 0) + 1, intentos: 0, sin: [], motivo: null, aviso: null }); k++;
      } else if (p.estado === 'lista') p.repasar = true;
    }
    await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', intentos=0 WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones)]);
  }
  console.log(`[fila 29] ${k} videos se hacen otra vez`);
  return k;
}

/** Los mete a la fila una sola vez. → folios que entraron, o null si ya estaba */
export async function soltarUnaVez({ encargar, muestra = [] }) {
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  if (await folios()) return null;
  const ya = async () => (await pdb.q('SELECT n.folio FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE m.por_revisar AND NOT n.prueba AND n.folio <> ALL($1) ORDER BY m.id', [muestra])).rows.map((x) => x.folio);
  // Si un reinicio lo cortó a la mitad, completa los que falten.
  await encargar({ prendido: async () => true, muestra: [], maximo: CUANTOS - (await ya()).length });
  const l = await ya();
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, JSON.stringify(l)]);
  console.log(`[fila 29] entraron ${l.length}: ${l.join(', ')}`);
  return l;
}
