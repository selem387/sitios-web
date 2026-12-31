// El tope de las publicaciones de un café que llegó por el anuncio (anuncio.js): el mismo que puso Sebastián para los calendarios. Va aparte
// de la fila de los que se están rehaciendo, que está en pausa y tiene su propio freno (mes/regenerar.js).
import * as pdb from './db.js';
import { usd } from '../mes/gasto.js';

export const TOPE_CALENDARIO = 1.75;
/** Un ensayo cuesta alrededor de 1.10 dólares. El del salón rehízo sus páginas varias veces y Sebastián subió su tope a 1.80 en total, contando lo ya gastado ("Si", 29-dic-2026).
 * Llevaba 1.74; con un dólar más para rehacer las 23 publicaciones que no pasaron ("Pues sí, corrige", 30-dic-2026), 2.74. Llegó a 2.83 sin los videos: 60 centavos más
 * para hacerlos ("Si súbelo", 30-dic-2026), 3.43. */
export const TOPE_ENSAYO = 3.43;
/** El freno se mira antes de empezar cada video y solo ve lo ya anotado. Van tres a la vez y un intento cuesta hasta unos 2 centavos: con este margen, ni los tres que
 * estén a medias lo dejan arriba del tope. */
const MARGEN = 0.08;
/** Cuánto pueden costar sus publicaciones. a: su fila de prospeccion.anuncios */
export const topeDe = (a) => (a?.ensayo ? Math.max(0, (Number(a.platica?.tope) || TOPE_ENSAYO) - MARGEN - dolares(a.gasto || {})) : TOPE_CALENDARIO - MARGEN);
/** Las primeras publicaciones se hacen al mismo tiempo que se revisan sus páginas: lo que cueste esa revisión todavía no está anotado y se aparta. */
const REVISAR_PAGINAS = 0.2;
/** Dólares de un contador (mes/gasto.js o medidor.js). */
export const dolares = (g) => { const u = usd(g); return u.ia + u.voz + u.oir + (Number(g?.otros) || 0); };
// Dijo que ya no quiere, o que ese no es su negocio, con sus publicaciones a medias: no se empieza ninguna más (31-dic-2026). En memoria: tras un reinicio, frenadosAnuncio ya no lo toma.
const dejados = new Set();
export const dejarDe = (negocioId) => { if (negocioId) dejados.add(negocioId); };
export const seguirCon = (negocioId) => { dejados.delete(negocioId); };
const filas = async (sql, p) => (await pdb.q(sql, p).catch((e) => { if (['42P01', '42703'].includes(e.code)) return { rows: [] }; throw e; })).rows;

/** f: su fila de prospeccion.meses. → función que dice por qué parar, o null si no es de los del anuncio */
export async function frenoAnuncio(f) {
  const [a] = await filas(`SELECT ensayo, paso, gasto, to_jsonb(anuncios)->'platica' AS platica FROM prospeccion.anuncios WHERE negocio_id=$1 ORDER BY id DESC LIMIT 1`, [f.negocio_id]);
  if (!a) return null;
  const tope = Math.max(0, topeDe(a) - (a.ensayo && ['redes', 'revision'].includes(a.paso) ? REVISAR_PAGINAS : 0));
  return (g) => (dejados.has(f.negocio_id) ? 'el negocio ya no las quiere' : dolares(g) > tope ? `pasó de su tope de ${+(a.ensayo ? tope : TOPE_CALENDARIO).toFixed(2)} USD` : null);
}
/** Los que no deben seguir: los que se quedaron en el camino (los ve una persona; quien ya pagó no: las del mes que sigue se hacen sin plática abierta) y los que ya pasaron de su tope, que si no estarían siempre primero en la fila sin avanzar y nadie más pasaría. → [folios] */
export async function frenadosAnuncio() {
  const l = await filas(`SELECT DISTINCT ON (m.id) n.folio, m.gasto AS suyo, m.listo_en, to_jsonb(m)->'adelanto'->>'suelto_en' AS suelto, a.ensayo, a.gasto, to_jsonb(n)->>'pago_estado' AS pago, to_jsonb(a)->'platica' AS platica, EXISTS (SELECT 1 FROM prospeccion.anuncios b WHERE b.negocio_id=n.id AND b.estado='preparando') AS sigue
    FROM prospeccion.anuncios a JOIN prospeccion.negocios n ON n.id=a.negocio_id JOIN prospeccion.meses m ON m.negocio_id=n.id WHERE m.estado <> 'listo' OR m.listo_en IS NULL ORDER BY m.id, a.id DESC`, []);
  return [...new Set(l.filter((x) => (!x.listo_en && !x.sigue && x.pago !== 'pagado') || (x.ensayo && x.platica?.solo_primeras && x.suelto) || dolares(x.suyo) > topeDe(x)).map((x) => x.folio))];
}
