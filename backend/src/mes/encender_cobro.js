// Encender el cobro real de los planes (23-dic-2026). A "¿Enciendo el cobro real de los planes?" Sebastián contestó
// "si hagamos todos los pasos necesarios para dejarlo listo" (23-dic, 01:45 UTC): se enciende al arrancar, una sola vez.
// Antes de encenderlo se comprueba con la llave que usa el sitio, sin cobrar nada: se abre un pago de cada plan, se revisa que
// Stripe lo guardó con su monto, se cierra sin pagar y se espera a que llegue su aviso con la firma buena. Si algo no cuadra,
// el interruptor se queda apagado.
import { PLANES } from '../calendario/index.js';
import * as pdb from '../prospectos/db.js';
import { cambiar, interruptores } from '../prospectos/automaticos.js';
import { cuerpoPago, finRegalo } from './venta.js';

const NEGOCIO = { id: 0, folio: 'comprobacion', nombre: 'Comprobación del cobro', dominio_elegido: '' };
const FALSO = { token: 'comprobacion' };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Lo mismo que abre un cliente, con una referencia que ningún aviso reconoce como suya. */
export async function cuerpos({ ahora = new Date(), mes = null } = {}) {
  const { crearPago } = await import('../prospectos/vendedora.js'), out = [];
  for (const p of PLANES) {
    let c;
    if (p.clave === 'mes') await crearPago(NEGOCIO, 'diario', { crear: async (x) => { c = x; return { id: '', url: '' }; }, ahora, mesGratis: true, primer: finRegalo(mes, ahora) });
    else c = cuerpoPago(NEGOCIO, FALSO, p, { ahora });
    const metadata = { comprobacion: '1', plan: p.clave };
    c = { ...c, client_reference_id: `comprobacion_${p.clave}`, metadata };
    if (c.subscription_data) c.subscription_data = { ...c.subscription_data, metadata };
    if (c.payment_intent_data) c.payment_intent_data = { ...c.payment_intent_data, metadata };
    out.push({ plan: p, cuerpo: c });
  }
  return out;
}

/** → { ok, planes: [{ plan, ok, motivo }], firmas, motivo? } */
export async function comprobarCobro({ stripe = null, firmas = null, ahora = new Date(), mes = null, esperaMs = 60000, paso = 2000 } = {}) {
  stripe ||= await import('../dominio/stripe.js');
  firmas ||= (await import('../prospectos/stripe_config.js')).firmas;
  const antes = { validas: firmas.validas, invalidas: firmas.invalidas }, planes = [];
  for (const { plan, cuerpo } of await cuerpos({ ahora, mes })) {
    let id = null, motivo = '';
    try {
      const s = await stripe.crearSesion(cuerpo, `comprobacion-${plan.clave}-${ahora.getTime()}`);
      id = s.id;
      const g = await stripe.obtenerCheckout(id), debe = plan.clave === 'mes' ? 0 : plan.total * 100;
      motivo = g.livemode !== true ? 'la llave no es la real' : g.currency !== 'mxn' ? `moneda ${g.currency}` : g.amount_total !== debe ? `cobraría hoy ${g.amount_total / 100} y debe ser ${debe / 100}`
        : plan.clave === 'mes' && g.mode !== 'subscription' ? 'no es suscripción' : !g.url ? 'no tiene liga de pago' : '';
    } catch (e) { motivo = String(e.message).slice(0, 200); }
    if (id) await stripe.vencerSesion(id).catch((e) => { motivo ||= `no se pudo cerrar: ${String(e.message).slice(0, 120)}`; });
    planes.push({ plan: plan.clave, ok: !motivo, motivo });
  }
  if (planes.some((p) => !p.ok)) return { ok: false, planes, firmas: 0, motivo: planes.find((p) => !p.ok).motivo };
  for (let t = 0; t < esperaMs && firmas.validas - antes.validas < planes.length; t += paso) await espera(paso);
  const llegaron = firmas.validas - antes.validas;
  if (firmas.invalidas > antes.invalidas) return { ok: false, planes, firmas: llegaron, motivo: 'el aviso de Stripe llegó con una firma que no reconocemos' };
  if (llegaron < planes.length) return { ok: false, planes, firmas: llegaron, motivo: `llegaron ${llegaron} de ${planes.length} avisos de Stripe` };
  return { ok: true, planes, firmas: llegaron };
}

export async function encenderCobro(o = {}) {
  const r = await comprobarCobro(o);
  if (r.ok) await (o.cambiar || cambiar)('cobro_planes', true);
  console.log(`[mes] cobro real ${r.ok ? 'encendido' : 'sigue apagado'}`, JSON.stringify(r));
  return r;
}

const MARCA = 'cobro_planes_inicio';
/**
 * Corre al arrancar hasta que la comprobación pase una vez; de ahí en adelante manda el interruptor (si luego se apaga a
 * mano, un despliegue no lo vuelve a prender). Si no pasa, se queda apagado y se intenta en el siguiente arranque.
 */
export async function encenderCobroUnaVez({ q = pdb.q, encender = encenderCobro, ...o } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  await interruptores({ q, fresco: true }); // deja lista la tabla
  if ((await q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [MARCA])).rows.length) return null;
  const r = await encender(o);
  if (r.ok) await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [MARCA, new Date().toISOString()]);
  return r;
}
