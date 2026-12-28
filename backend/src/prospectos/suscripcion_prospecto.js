// Candado de la oferta "página de regalo" (17-dic-2026, Sebastián: la página sigue en línea mientras paguen las
// publicaciones). Solo aplica a suscripciones con metadata.oferta = 'pagina_gratis' (las de clientes que pagaron la
// página antes de esa fecha no se tocan).
// Eventos de Stripe (webhook /pagos/stripe/webhook):
//   invoice.payment_failed                      → aviso: no pasó el pago; si no se cubre, la página se pausa.
//   customer.subscription.updated               → cancel_at_period_end: aviso con la fecha en que termina.
//                                                 status unpaid/canceled: se programa la pausa (como una baja).
//                                                 status active después de un aviso: se quita la pausa programada.
//   customer.subscription.deleted               → se programa la pausa en DIAS_GRACIA días, con aviso.
// La pausa la aplica el cron (cada 10 min): sitios_vivos.estado = 'pausado' (el dominio muestra "en pausa").
// Si vuelve a pagar (nueva liga de Ari), procesarPagoProspecto la reactiva.
// Los avisos al negocio salen por WhatsApp solo con el interruptor 'entrega' encendido y sin persona al frente;
// si no, el texto le llega a la operadora para que lo mande ella. A la operadora siempre le llega el aviso.
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';
import { OFERTA, DIAS_GRACIA } from './oferta.js';
import { marcaDe } from './marca.js';

export const EVENTOS = ['invoice.payment_failed', 'customer.subscription.updated', 'customer.subscription.deleted'];

let listo = false;
export async function migrarSuscripcion({ q = pdb.q } = {}) {
  if (listo) return;
  for (const col of ['suscripcion_id text', 'suscripcion_estado text', 'pausa_en timestamptz', 'pausada timestamptz', 'redes_pago int', 'red_pago text', 'mes_gratis_hasta timestamptz']) await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  listo = true;
}

/** Metadatos de la suscripción, venga el evento de la suscripción o de una factura (API vieja y nueva de Stripe). */
export function metadataDe(o = {}) {
  if (o.object === 'invoice') return o.parent?.subscription_details?.metadata || o.subscription_details?.metadata || {};
  return o.metadata || {};
}
/** ¿Es un evento de la suscripción de un prospecto con la página de regalo? */
export const esEventoProspecto = (ev) => EVENTOS.includes(ev?.type) && metadataDe(ev?.data?.object).oferta === OFERTA && /^\d+$/.test(String(metadataDe(ev?.data?.object).negocio_id || ''));

const fecha = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', weekday: 'long', day: 'numeric', month: 'long' });
const finPeriodo = (o) => (o.cancel_at || o.current_period_end || o.items?.data?.[0]?.current_period_end || null);

export const textos = {
  pagoFallido: (n) => `Hola, te escribo de ${marcaDe(n).nombre}. No pasó el cobro de tus publicaciones de este mes 😕 Se vuelve a intentar en unos días. Si cambiaste de tarjeta, contéstame y te ayudamos. Tu página${n.dominio_elegido ? ` ${n.dominio_elegido}` : ''} sigue en línea mientras tus publicaciones estén pagadas; si no se cubre, se pone en pausa.`,
  terminara: (n, cuando) => `Hola, te escribo de ${marcaDe(n).nombre}. Vi que tus publicaciones terminan el ${fecha(cuando)}. Ese día también se pone en pausa tu página${n.dominio_elegido ? ` ${n.dominio_elegido}` : ''}, porque va de regalo mientras tus publicaciones estén activas. Si quieres seguir, no tienes que hacer nada más que avisarme.`,
  baja: (n, cuando) => `Hola, te escribo de ${marcaDe(n).nombre}. Tu suscripción de publicaciones se canceló. Tu página${n.dominio_elegido ? ` ${n.dominio_elegido}` : ''} sigue en línea hasta el ${fecha(cuando)}; ese día se pone en pausa. Si quieres seguir, contéstame y te mando la liga para reactivarla.`,
  pausada: (n) => `Hola, te escribo de ${marcaDe(n).nombre}. Tu página${n.dominio_elegido ? ` ${n.dominio_elegido}` : ''} quedó en pausa porque tus publicaciones ya no están activas. Todo queda guardado: si quieres reactivarla, contéstame y te mando la liga.`,
};

/** Al negocio (si se puede) y siempre a la operadora. */
async function avisar(n, titulo, texto, { enviar = null, avisarEquipo = null, encendida = null } = {}) {
  const prendida = encendida ?? await (await import('./automaticos.js')).encendido('entrega').catch(() => false);
  let nota;
  if (n.wa_humano) nota = `La conversación la llevas tú. Mándale esto:\n\n${texto}`;
  else if (!prendida) nota = `Mándale esto por WhatsApp:\n\n${texto}`;
  else {
    try { await (enviar || (await import('./whatsapp.js')).enviarTexto)(n, texto); nota = `🤖 Ari le dijo:\n\n${texto}`; }
    catch (err) { nota = `⚠️ No se le pudo mandar (${String(err.message).slice(0, 100)}). Mándale tú esto:\n\n${texto}`; }
  }
  const aviso = avisarEquipo || (await import('./telegram_revision.js')).avisarOperadora;
  await aviso(n, [titulo, nota]).catch((err) => console.error('[candado] aviso', n.folio, err.message));
  return nota;
}

/** Sitios en vivo del negocio (por su sesión o por su dominio). */
async function cambiarSitio(n, estado) {
  const r = await edb.q(`UPDATE sitios_vivos SET estado=$3, version=version+1, actualizado=now()
    WHERE ($1::uuid IS NOT NULL AND entrevista_id=$1::uuid) OR ($2::text IS NOT NULL AND dominio=lower($2)) RETURNING id`, [n.entrevista_id || null, n.dominio_elegido || null, estado]).catch((err) => { console.error('[candado] sitio', n.folio, err.message); return { rows: [] }; });
  if (r.rows.length) { const { invalidar } = await import('../panel/sitios.js'); for (const x of r.rows) invalidar(x.id); }
  return r.rows.length;
}

/** Evento de Stripe de la suscripción de un prospecto. → resultado */
export async function procesarEventoProspecto(ev, deps = {}) {
  await migrarSuscripcion();
  const o = ev.data.object;
  const n = await pdb.porId(Number(metadataDe(o).negocio_id));
  if (!n) return { ignorado: 'sin negocio' };
  const ahora = deps.ahora || new Date();
  if (ev.type === 'invoice.payment_failed') {
    if (n.suscripcion_estado === 'pago_fallido') return { ok: true, repetido: true };
    await pdb.actualizar(n.id, { suscripcion_estado: 'pago_fallido' });
    await avisar(n, `💳 A *${n.nombre}* no le pasó el cobro de sus publicaciones (Stripe reintenta).`, textos.pagoFallido(n), deps);
    return { ok: true, aviso: 'pago_fallido' };
  }
  const baja = ev.type === 'customer.subscription.deleted' || ['unpaid', 'canceled', 'incomplete_expired'].includes(o.status);
  if (baja) {
    if (n.pausa_en || n.pausada) return { ok: true, repetido: true };
    const cuando = new Date(ahora.getTime() + DIAS_GRACIA * 86400e3);
    await pdb.actualizar(n.id, { suscripcion_estado: 'baja', pausa_en: cuando, pago_estado: 'baja' });
    await avisar(n, `⛔ *${n.nombre}* dejó de pagar sus publicaciones. Su página se pausa el ${fecha(cuando)} si no reactiva.`, textos.baja(n, cuando), deps);
    return { ok: true, pausa_en: cuando.toISOString() };
  }
  if (o.cancel_at_period_end) {
    if (n.suscripcion_estado === 'cancelara') return { ok: true, repetido: true };
    const fin = finPeriodo(o);
    await pdb.actualizar(n.id, { suscripcion_estado: 'cancelara' });
    if (fin) await avisar(n, `⚠️ *${n.nombre}* canceló sus publicaciones; terminan el ${fecha(fin * 1000)} y ese día se pausa su página.`, textos.terminara(n, fin * 1000), deps);
    return { ok: true, aviso: 'cancelara' };
  }
  if (o.status === 'active' && ['pago_fallido', 'cancelara'].includes(n.suscripcion_estado)) {
    await pdb.actualizar(n.id, { suscripcion_estado: 'activa' });
    const avisarEquipo = deps.avisarEquipo || (await import('./telegram_revision.js')).avisarOperadora;
    await avisarEquipo(n, [`✅ *${n.nombre}* volvió a estar al corriente con sus publicaciones.`]).catch(() => {});
    return { ok: true, activa: true };
  }
  return { ignorado: `${ev.type} ${o.status || ''}`.trim() };
}

/** Volvió a pagar (nueva suscripción): se quita la pausa programada o aplicada. */
export async function reactivar(n, { suscripcion = null } = {}) {
  await migrarSuscripcion();
  const estaba = Boolean(n.pausada);
  await pdb.actualizar(n.id, { suscripcion_estado: 'activa', pausa_en: null, pausada: null, ...(suscripcion ? { suscripcion_id: suscripcion } : {}) });
  if (estaba) await cambiarSitio(n, 'activo');
  return estaba;
}

/** Cron (cada 10 min): aplica las pausas vencidas. */
export async function cronPausas(deps = {}) {
  if (!pdb.activo()) return [];
  await migrarSuscripcion();
  const rs = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE pausa_en IS NOT NULL AND pausa_en <= now() AND pausada IS NULL LIMIT 20`)).rows;
  const hechas = [];
  for (const n of rs) {
    const sitios = await cambiarSitio(n, 'pausado');
    await pdb.actualizar(n.id, { pausada: new Date() });
    await avisar(n, `⏸️ La página de *${n.nombre}* quedó en pausa (${sitios} sitio${sitios === 1 ? '' : 's'}): sus publicaciones ya no están pagadas.`, textos.pausada(n), deps);
    hechas.push(n.folio);
  }
  return hechas;
}
