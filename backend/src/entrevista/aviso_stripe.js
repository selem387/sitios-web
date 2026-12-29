// Avisos de Stripe cuya referencia no es de nadie nuestro (29-dic-2026). Desde el 23-dic las ligas de comprobación del cobro
// (mes/encender_cobro.js, referencia "comprobacion_…") se cerraban sin pagar y su aviso se buscaba como compra de dominio:
// la base rechazaba la referencia (no es un uuid), se contestaba 500, Stripe reintentaba y estuvo por apagar el punto de conexión.
// Reintentar no arregla una referencia que no existe: se contesta 200 diciendo que se ignoró. Si alguien SÍ pagó con ella,
// además se le avisa al equipo, para que ningún cobro quede sin que nadie se entere. Los errores nuestros siguen siendo 500.
import { avisarEquipo } from './avisos.js';

export const esUuid = (x) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x || ''));
const COMPLETADOS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];
const PAGADO = ['paid', 'no_payment_required'];

/** ¿Es un pago de Checkout con una referencia que no es de una página, una suscripción, un prospecto ni una compra? */
export function esAjeno(ev) {
  if (!String(ev?.type || '').startsWith('checkout.session.')) return false;
  const s = ev.data?.object || {}, ref = String(s.client_reference_id || '');
  if (/^pro_\d+$/.test(ref)) return false;
  if (/^(pag|sus)_/.test(ref)) return !esUuid(ref.slice(4));
  const compra = s.metadata?.compra_id || ref;
  return Boolean(compra) && !esUuid(compra); // sin referencia: compra.js ya lo ignora
}

/** → { ignorado, avisado? } */
export async function atenderAjeno(ev, { avisar = avisarEquipo } = {}) {
  const s = ev.data.object;
  const comprobacion = s.metadata?.comprobacion === '1';
  if (!COMPLETADOS.includes(ev.type) || !PAGADO.includes(s.payment_status)) return { ignorado: comprobacion ? 'comprobacion' : 'referencia ajena' };
  const monto = `$${((s.amount_total || 0) / 100).toLocaleString('es-MX')} ${String(s.currency || '').toUpperCase()}`;
  console.error('[stripe] pago sin reconocer', s.id, monto);
  await avisar('Pago sin reconocer en Stripe', `Entró un pago de ${monto} que no corresponde a ningún cliente del sistema${comprobacion ? ' (es de una liga de comprobación)' : ''}. Búscalo en Stripe con ${s.id} y atiéndelo a mano.`);
  return { ignorado: 'pago sin reconocer', avisado: true };
}
