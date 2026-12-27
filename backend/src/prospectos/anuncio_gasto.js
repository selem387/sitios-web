// El tope de las publicaciones de un café que llegó por el anuncio (anuncio.js): el mismo que puso Sebastián para los calendarios. Va aparte
// de la fila de los que se están rehaciendo, que está en pausa y tiene su propio freno (mes/regenerar.js).
import * as pdb from './db.js';
import { usd } from '../mes/gasto.js';

export const TOPE_CALENDARIO = 1.75;
/** Dólares de un contador (mes/gasto.js o medidor.js). */
export const dolares = (g) => { const u = usd(g); return u.ia + u.voz + u.oir + (Number(g?.otros) || 0); };
const filas = async (sql, p) => (await pdb.q(sql, p).catch((e) => { if (['42P01', '42703'].includes(e.code)) return { rows: [] }; throw e; })).rows;

/** f: su fila de prospeccion.meses. → función que dice por qué parar, o null si no es de los del anuncio */
export async function frenoAnuncio(f, { tope = TOPE_CALENDARIO } = {}) {
  if (!(await filas('SELECT 1 FROM prospeccion.anuncios WHERE negocio_id=$1 LIMIT 1', [f.negocio_id])).length) return null;
  return (g) => (dolares(g) > tope ? `pasó de su tope de ${tope} USD` : null);
}
/** Los que se quedaron en el camino (pasaron del tope, los ve una persona): su calendario a medias no sigue gastando. → [folios] */
export const frenadosAnuncio = async () => (await filas(`SELECT DISTINCT n.folio FROM prospeccion.anuncios a JOIN prospeccion.negocios n ON n.id=a.negocio_id JOIN prospeccion.meses m ON m.negocio_id=n.id
  WHERE m.listo_en IS NULL AND NOT EXISTS (SELECT 1 FROM prospeccion.anuncios b WHERE b.negocio_id=n.id AND b.estado='preparando')`, [])).map((x) => x.folio);
