// Las fechas de las 30 publicaciones (23-dic-2026, Sebastián: "se acomodarán a partir del día en que se acepta una propuesta de
// sitio web por parte de negocio"). Se hacen antes de saber cuándo va a aceptar, así que cada una guarda su número (dia: 1 a 30) y
// la fecha sale de `inicio`: el día en que el negocio eligió su página. Un mes con flotante=false es de los de antes: su día 1 es
// el 1 de `mes`. En los flotantes `mes` solo sirve para distinguir un bloque de 30 del siguiente; no se le enseña a nadie.
//
// Las fechas quedan fijas desde ese día, aunque tarde en conectar sus redes: por eso se le dice que no se pierda ninguna y que se
// conecte hoy mismo (Sebastián, 23-dic-2026).
import * as pdb from '../prospectos/db.js';

const MERIDA_MS = 6 * 3600e3;
const local = (d) => new Date(new Date(d).getTime() - MERIDA_MS);
export const fechaLocal = (d) => local(d).toISOString().slice(0, 10);
export const sumarDias = (f, n) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const esFecha = (f) => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(f || '')) && sumarDias(f, 0) === f;

/**
 * x: un mes o un calendario. → 'AAAA-MM-DD', o null si el negocio todavía no elige su página. `dia` es el número de la publicación; si su
 * calendario tiene agenda (horarios.js), la fecha y la hora salen de ahí. Los de antes no la tienen: van en orden y a las 11.
 */
export function fechaDe(x, dia) {
  if (x.flotante && x.inicio && x.agenda?.[dia]?.f) return x.agenda[dia].f;
  if (!x.flotante) return `${x.mes}-${String(dia).padStart(2, '0')}`;
  return x.inicio ? sumarDias(x.inicio, Number(dia) - 1) : null;
}
/** Para decirle a alguien cuál es: "del 5 de enero", o "del día 5" si todavía no tiene fecha. */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const cualDia = (x, dia) => { const f = x.flotante ? fechaDe(x, dia) : null; return f ? `del ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}` : `del día ${dia}`; };
export const horaDe = (x, dia) => (x.flotante && x.inicio && x.agenda?.[dia]?.h) || '11:00';
/** El mes del calendario cuando es fijo; null si va por fechas propias (entonces el regalo son 30 días desde que paga). */
export const mesFijo = (x) => (x && !x.flotante ? x.mes : null);

const calendarios = async (sql, p) => (await import('../entrevista/db.js')).q(sql, p);
/** El día y la hora de cada una según su giro, su horario y lo que dice. Si algo falla, null: van en orden y a las 11. */
export async function agendaPara(n, pubs, inicio) {
  try {
    const H = await import('./horarios.js'), edb = await import('../entrevista/db.js');
    const de = n.prueba ? await pdb.porFolio((await import('./prueba.js')).ORIGEN) || n : n, m = await (await import('./material.js')).materialDe(de);
    const b = (de.entrevista_id && (await edb.obtener(de.entrevista_id))?.brief) || {};
    return H.agendar(pubs, inicio, { familia: H.familiaDe({ ...de, giro_texto: b.negocio?.giro_texto, subtipo: b.negocio?.subtipo }), horarios: m.horarios, ajustes: await H.ajustesGuardados() });
  } catch (e) { console.error('[mes] agenda', n?.folio, e.message); return null; }
}
/** Pone el inicio en su mes y en su calendario (viven en bases distintas), y con él el día y la hora de cada publicación. */
async function poner(m, n, inicio) {
  const pubs = (await pdb.q('UPDATE prospeccion.meses SET inicio=$2 WHERE id=$1 RETURNING publicaciones', [m.id, inicio])).rows[0]?.publicaciones || [];
  await (await import('../calendario/index.js')).migrar();
  const agenda = pubs.length ? await agendaPara(n, pubs, inicio) : null;
  await calendarios('UPDATE calendarios SET inicio=$2, agenda=$3, actualizado=now() WHERE referencia=$1 AND flotante', [`prospecto:${n.folio}:${m.mes}`, inicio, agenda && JSON.stringify(agenda)]);
  return inicio;
}
const bloque = async (n) => { await (await import('./venta.js')).migrarVenta(); return (await pdb.q('SELECT id, mes, inicio, pagado_en FROM prospeccion.meses WHERE negocio_id=$1 AND flotante ORDER BY mes LIMIT 1', [n.id])).rows[0] || null; };

/** El negocio eligió su página: su día 1 es hoy. Si cambia de página antes de contratar, se vuelve a contar. → inicio | null */
export async function alAceptar(n, { ahora = new Date() } = {}) {
  if (n.pago_estado === 'pagado') return null;
  let m = await bloque(n);
  // Los primeros cinco se hicieron para enero: al elegir su página también cuentan desde ese día. Sus publicaciones no nombran fechas.
  if (!m) {
    m = (await pdb.q(`UPDATE prospeccion.meses SET flotante=true WHERE id=(SELECT id FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1) AND pagado_en IS NULL RETURNING id, mes, inicio, pagado_en`, [n.id])).rows[0] || null;
    if (m) { await (await import('../calendario/index.js')).migrar(); await calendarios(`UPDATE calendarios SET flotante=true, publicaciones=(SELECT coalesce(jsonb_agg(p ORDER BY (p->>'dia')::int), '[]'::jsonb) FROM jsonb_array_elements(publicaciones) p WHERE (p->>'dia')::int <= 30) WHERE referencia=$1`, [`prospecto:${n.folio}:${m.mes}`]); }
  }
  return m && !m.pagado_en ? poner(m, n, fechaLocal(ahora)) : null;
}
/** Contrató sin haber pasado por elegir su página en la liga: cuenta desde que contrató. */
export async function alContratar(n, { ahora = new Date() } = {}) {
  const m = await bloque(n);
  return m && !m.inicio ? poner(m, n, fechaLocal(ahora)) : m?.inicio || null;
}

/**
 * El aviso para que se conecte hoy, junto a sus publicaciones. Solo dice "tu primera publicación" si de verdad es la de hoy.
 * → texto, o null si no le toca (mes de los de antes, sin fechas todavía, o ya se acabaron).
 */
export function avisoConectar(cal, { ahora = new Date(), cuentas = 'tu Instagram y tu Facebook' } = {}) {
  if (!cal?.flotante || !cal.inicio) return null;
  const hoy = fechaLocal(ahora);
  if (hoy > sumarDias(cal.inicio, 29)) return null;
  return hoy <= cal.inicio ? `No te pierdas ninguna de las publicaciones que preparamos para ti. Aprovecha desde hoy tu primera publicación: conecta ${cuentas} hoy mismo.`
    : `No te pierdas más publicaciones de las que preparamos para ti. Conecta ${cuentas} hoy mismo.`;
}
