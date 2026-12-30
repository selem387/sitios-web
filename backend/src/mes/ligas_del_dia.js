// Las ligas de pago con descuento se acaban con el día (calendario/precio_del_dia.js). Stripe solo deja vencer una sesión 30 minutos después
// de abrirla o más tarde: la que se abre antes de las 11:29 PM vence sola a la medianoche; la de la última media hora la cierra el servidor.
// Cada una queda apuntada en prospeccion.ligas_del_dia antes de dársela al negocio, así que un reinicio a la medianoche no la deja abierta: se
// cierra al arrancar y, si el servidor no volviera, Stripe la vence a más tardar a las 12:31. Quien ya pagó no se toca: Stripe no deja cerrarla.
import * as pdb from '../prospectos/db.js';

/** Lo menos que Stripe acepta son 30 minutos; uno más por lo que tarde en llegarle. */
const MINIMO = 31 * 60e3;
/** Cuándo se le dice a Stripe que venza. hora: la de la sesión (redondeada, para que tocar dos veces abra la misma); reloj: la de verdad. */
export const venceEn = (hasta, { hora, reloj }) => Math.min(hora.getTime() + 23 * 3600e3, hasta - reloj >= MINIMO ? hasta.getTime() : hasta.getTime() + MINIMO);

let listo = null;
export const migrarLigas = () => { listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.ligas_del_dia (sesion text PRIMARY KEY, negocio_id int NOT NULL, cierra timestamptz NOT NULL, creado timestamptz NOT NULL DEFAULT now(), cerrada_en timestamptz, como text)`).catch((e) => { listo = null; throw e; }); return listo; };
export async function apuntar(sesion, negocioId, cierra) {
  await migrarLigas();
  await pdb.q('INSERT INTO prospeccion.ligas_del_dia (sesion, negocio_id, cierra) VALUES ($1,$2,$3) ON CONFLICT (sesion) DO NOTHING', [sesion, negocioId, cierra]);
}

/** Cada cuánto se revisa. Las que vencen antes de la siguiente vuelta se esperan, para cerrarlas justo a tiempo. */
export const VUELTA = 10000;
let corriendo = false;
/** → [{ sesion, como: 'cerrada'|'pagada'|'vencida'|'sin respuesta' }] */
export async function cerrarVencidas({ ahora = null, stripe = null, espera = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  if (corriendo || !pdb.activo()) return [];
  corriendo = true;
  try {
    await migrarLigas();
    const ya = ahora || new Date(), l = (await pdb.q('SELECT sesion, negocio_id, cierra FROM prospeccion.ligas_del_dia WHERE cerrada_en IS NULL AND cierra <= $1 ORDER BY cierra LIMIT 100', [new Date(+ya + VUELTA)])).rows, r = [];
    if (!l.length) return r;
    stripe ||= await import('../dominio/stripe.js');
    for (const x of l) {
      const falta = new Date(x.cierra) - (ahora || new Date());
      if (falta > 0) await espera(falta);
      let como = null;
      try { await stripe.vencerSesion(x.sesion); como = 'cerrada'; } catch (e) {
        // Ya no estaba abierta: la pagó o Stripe la venció sola. Si no se sabe, se intenta en la vuelta que sigue.
        const s = await stripe.obtenerCheckout(x.sesion).catch(() => null);
        como = { complete: 'pagada', expired: 'vencida' }[s?.status] || null;
        // Una hora después Stripe ya la venció de todos modos: no se sigue preguntando.
        if (!como && (ahora || new Date()) - new Date(x.cierra) > 36e5) como = 'sin respuesta';
        if (!como) { console.error('[planes] no se pudo cerrar una liga del día', x.negocio_id, String(e.message).slice(0, 160)); continue; }
      }
      await pdb.q('UPDATE prospeccion.ligas_del_dia SET cerrada_en=now(), como=$2 WHERE sesion=$1', [x.sesion, como]);
      r.push({ sesion: x.sesion, como });
    }
    if (r.length) console.log(`[planes] ligas con el precio del día, al terminar el día: ${r.map((x) => x.como).join(', ')}`);
    return r;
  } finally { corriendo = false; }
}
