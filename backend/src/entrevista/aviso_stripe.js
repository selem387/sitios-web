// Avisos de Stripe que no son de nadie nuestro (29-dic-2026). Desde el 23-dic las ligas de comprobación del cobro
// (mes/encender_cobro.js, referencia "comprobacion_…") se cerraban sin pagar y su aviso se buscaba como compra de dominio:
// la base rechazaba la referencia (no es un uuid), se contestaba 500, Stripe reintentaba y estuvo por apagar el punto de conexión.
// Reintentar no arregla una referencia que no existe: se contesta 200 diciendo que se ignoró. Si alguien SÍ pagó y no se
// encuentra a quién acreditarlo, queda anotado en pagos_sin_reconocer (y correo al equipo) antes de contestar; si no se pudo
// anotar es 500, para que Stripe reintente. Los errores nuestros siguen siendo 500.
import * as db from './db.js';
import { avisarEquipo } from './avisos.js';

export const esUuid = (x) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(x || ''));

/** ¿Es un pago de Checkout con una referencia que no es de una página, una suscripción, un prospecto ni una compra? */
export function esAjeno(ev) {
  if (!String(ev?.type || '').startsWith('checkout.session.')) return false;
  const s = ev.data?.object || {}, ref = String(s.client_reference_id || '');
  if (/^pro_\d{1,9}$/.test(ref)) return false;
  if (/^(pag|sus)_/.test(ref)) return !esUuid(ref.slice(4));
  const compra = s.metadata?.compra_id || ref;
  return Boolean(compra) && !esUuid(compra); // sin referencia: compra.js contesta "sin compra_id"
}
/** ¿Entró dinero (o quedó contratado con cupón o mes gratis)? */
export const esPago = (ev) => ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev?.type)
  && ['paid', 'no_payment_required'].includes(ev.data?.object?.payment_status);
// Lo que contestan los demás módulos cuando no encuentran a quién acreditarlo o el cobro no cuadra (moneda o monto).
const SIN_ACREDITAR = /^(referencia ajena|sin compra_id|sin compra|sin entrevista|sin negocio|no existe|moneda|cobro no válido: .*)$/;

// Tabla pagos_sin_reconocer: schema.js.
export async function pagosSinReconocer() {
  return (await db.q('SELECT count(*)::int n FROM pagos_sin_reconocer WHERE atendido IS NULL')).rows[0].n;
}

/** Con el resultado de procesar un aviso: si era un pago y no se acreditó a nadie, lo deja anotado una sola vez. → resultado */
export async function revisarResultado(ev, r, { avisar = avisarEquipo } = {}) {
  const motivo = String(r?.ignorado || r?.error || '');
  if (!esPago(ev) || !SIN_ACREDITAR.test(motivo)) return r;
  const s = ev.data.object, comprobacion = s.metadata?.comprobacion === '1';
  const nuevo = (await db.q(`INSERT INTO pagos_sin_reconocer (sesion, monto_centavos, moneda, motivo, comprobacion) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING sesion`,
    [String(s.id || ev.id), s.amount_total ?? null, s.currency || null, motivo, comprobacion])).rows.length > 0;
  if (nuevo) {
    const monto = `$${((s.amount_total || 0) / 100).toLocaleString('es-MX')} ${String(s.currency || '').toUpperCase()}`;
    console.error('[stripe] pago sin reconocer', s.id, monto, motivo);
    await avisar('Pago sin reconocer en Stripe', `Stripe avisó un pago de ${monto} y el sistema de páginas no lo acreditó a ningún cliente (${comprobacion ? 'es de una liga de comprobación' : motivo}). Puede ser de otro producto. Búscalo en Stripe con ${s.id}.`);
  }
  return { ...r, sin_reconocer: true };
}

/** Aviso con referencia ajena. → { ignorado } */
export const atenderAjeno = (ev, o) => revisarResultado(ev, { ignorado: ev.data.object.metadata?.comprobacion === '1' && !esPago(ev) ? 'comprobacion' : 'referencia ajena' }, o);
