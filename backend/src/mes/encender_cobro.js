// Encender el cobro real de los planes (23-dic-2026). A "¿Enciendo el cobro real de los planes?" Sebastián contestó
// "si hagamos todos los pasos necesarios para dejarlo listo" (23-dic, 01:45 UTC): se enciende al arrancar, una sola vez.
// Antes de encenderlo se comprueba con la llave que usa el sitio, sin cobrar nada: se abre un pago de cada plan, se revisa que
// Stripe lo guardó con su monto, se cierra sin pagar y se espera a que llegue su aviso con la firma buena. Si algo no cuadra,
// el interruptor se queda apagado.
import { PLANES, UNA_RED } from '../calendario/index.js';
import * as pdb from '../prospectos/db.js';
import { cambiar, interruptores } from '../prospectos/automaticos.js';
import { cuerpoPago } from './venta.js';

const NEGOCIO = { id: 0, folio: 'comprobacion', nombre: 'Comprobación del cobro', dominio_elegido: '' };
const FALSO = { token: 'comprobacion' };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Lo mismo que abre un cliente, con una referencia que ningún aviso reconoce como suya. */
export async function cuerpos({ ahora = new Date(), planes = PLANES } = {}) {
  const { crearPago } = await import('../prospectos/vendedora.js'), out = [];
  for (const p of planes) {
    let c;
    if (p.meses === 1) await crearPago(NEGOCIO, 'diario', { ...(p.red ? { redes: 1, red: p.red } : {}), crear: async (x) => { c = x; return { id: '', url: '' }; }, ahora, mesGratis: false });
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
export async function comprobarCobro({ stripe = null, firmas = null, ahora = new Date(), esperaMs = 60000, paso = 2000, de = PLANES } = {}) {
  stripe ||= await import('../dominio/stripe.js');
  firmas ||= (await import('../prospectos/stripe_config.js')).firmas;
  const antes = { validas: firmas.validas, invalidas: firmas.invalidas }, planes = [];
  for (const { plan, cuerpo } of await cuerpos({ ahora, planes: de })) {
    let id = null, motivo = '';
    try {
      const s = await stripe.crearSesion(cuerpo, `comprobacion-${plan.clave}-${ahora.getTime()}`);
      id = s.id;
      const g = await stripe.obtenerCheckout(id), debe = plan.total * 100;
      motivo = g.livemode !== true ? 'la llave no es la real' : g.currency !== 'mxn' ? `moneda ${g.currency}` : g.amount_total !== debe ? `cobraría hoy ${g.amount_total / 100} y debe ser ${debe / 100}`
        : plan.meses === 1 && g.mode !== 'subscription' ? 'no es suscripción' : !g.url ? 'no tiene liga de pago' : '';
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

/** El plan de una sola red (28-dic-2026), ya con el cobro encendido: la misma comprobación, una sola vez. No enciende ni apaga nada. */
export async function comprobarUnaRedUnaVez({ q = pdb.q, comprobar = comprobarCobro, log = console.log, ...o } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  if (!(await interruptores({ q, fresco: true })).cobro_planes) return null;
  const clave = 'una_red_comprobada';
  if ((await q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [clave])).rows.length) return null;
  const r = await comprobar({ ...o, de: UNA_RED });
  if (r.ok) await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [clave, new Date().toISOString()]);
  log(`[mes] cobro de una sola red: ${r.ok ? 'abre bien en Stripe' : 'NO pasó'}`, JSON.stringify(r));
  return r;
}

/**
 * Lo que ve un cliente de verdad: con el cobro encendido, elegir cada plan en el calendario de un negocio real abre Stripe con su
 * monto. Usa el mismo camino que su botón, pero no anota nada en el negocio, no avisa a nadie y la referencia del pago no es la
 * suya. Tocar dos veces debe abrir el mismo pago. Las ligas quedan abiertas `abiertaMs` para verlas y luego se cierran sin pagar.
 */
export async function comprobarCalendario(cal, { stripe = null, ahora = new Date(), abiertaMs = 0, de = PLANES, log = (t) => console.log(`[mes] ${t}`) } = {}) {
  stripe ||= await import('../dominio/stripe.js');
  const V = await import('./venta.js'), out = [];
  const crear = (c, llave) => {
    const metadata = { comprobacion: '1' }, x = { ...c, client_reference_id: 'comprobacion_calendario', metadata };
    for (const k of ['subscription_data', 'payment_intent_data']) if (x[k]) x[k] = { ...x[k], metadata };
    return stripe.crearSesion(x, `comprobacion-${llave}`);
  };
  for (const p of de) {
    const r = { plan: p.clave, ok: false };
    try {
      const a = await V.pagar(cal, p.clave, { crear, ahora, anotar: false }), b = await V.pagar(cal, p.clave, { crear, ahora: new Date(+ahora + 1000), anotar: false });
      r.sesion = a?.sesion || null; r.url = a?.url || null;
      const g = r.sesion ? await stripe.obtenerCheckout(r.sesion) : {};
      r.hoy = g.amount_total == null ? null : g.amount_total / 100;
      r.motivo = !/^https:\/\/checkout\.stripe\.com\//.test(r.url || '') ? `no abre Stripe${a?.aviso ? `: ${a.aviso[0]}` : ''}` : g.livemode !== true ? 'no es cobro real' : b?.sesion !== r.sesion ? 'tocar dos veces abre dos pagos' : r.hoy !== p.total ? `hoy cobraría ${r.hoy}` : '';
      r.ok = !r.motivo;
    } catch (e) { r.motivo = String(e.message).slice(0, 200); }
    out.push(r); log(`calendario ${cal.referencia} plan ${p.clave}: ${r.ok ? 'abre Stripe' : r.motivo} | hoy ${r.hoy} | ${r.url}`);
  }
  if (abiertaMs) await espera(abiertaMs);
  for (const r of out) if (r.sesion) await stripe.vencerSesion(r.sesion).then(() => { r.cerrada = true; }, (e) => { r.cerrada = false; r.motivo ||= e.message; });
  log(`calendario ${cal.referencia}: ${out.filter((r) => r.ok).length} de ${out.length} planes bien; ligas de comprobación cerradas: ${out.filter((r) => r.cerrada).length}`);
  return out;
}
/** Una sola vez, ya con el cobro encendido, con el calendario del primer negocio. */
export async function comprobarCalendarioUnaVez(folio, mes, o = {}) {
  if (!pdb.activo() || !(await interruptores({ fresco: true })).cobro_planes) return null;
  const clave = 'cobro_planes_calendario';
  if ((await pdb.q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [clave])).rows.length) return null;
  const cal = (await (await import('../entrevista/db.js')).q('SELECT * FROM calendarios WHERE referencia=$1', [`prospecto:${folio}:${mes}`])).rows[0];
  if (!cal) return null;
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [clave, new Date().toISOString()]);
  return comprobarCalendario(cal, { abiertaMs: 10 * 60000, ...o });
}

/** Clientes de verdad con el plan de 3 meses: quién ya lo pagó y quién tiene una liga abierta, con lo que cobra. Solo lee; a nadie se le cambia nada. */
export async function conTrimestre({ q = pdb.q, stripe = null } = {}) {
  const filas = (await q(`SELECT folio, pago_estado, pago_sesion, plan_hasta FROM prospeccion.negocios WHERE NOT prueba AND plan_clave='trimestre' AND pago_estado IS NOT NULL ORDER BY folio`)).rows, out = [];
  if (filas.length) stripe ||= await import('../dominio/stripe.js');
  for (const f of filas) {
    const s = f.pago_sesion ? await stripe.obtenerCheckout(f.pago_sesion).catch(() => null) : null;
    out.push({ folio: f.folio, estado: f.pago_estado, liga: s?.status || null, monto: s?.amount_total == null ? null : s.amount_total / 100, hasta: f.plan_hasta || null });
  }
  return out;
}
/**
 * El plan de 3 meses a $1,350 (29-dic-2026), ya con el cobro encendido: abre su pago por el mismo camino que un cliente, revisa cuánto
 * pide Stripe, deja la liga abierta 15 minutos para verla y la cierra sin pagar. No enciende nada ni toca a ningún negocio. Se repite
 * en cada arranque hasta que pase una vez.
 */
export async function comprobarTrimestreUnaVez(folio, mes, { q = pdb.q, buscar = null, comprobar = comprobarCalendario, clientes = conTrimestre, log = console.log, ...o } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  if (!(await interruptores({ q, fresco: true })).cobro_planes) return null;
  const clave = 'trimestre_1350_comprobado';
  if ((await q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [clave])).rows.length) return null;
  log('[mes] plan de 3 meses, clientes de verdad que ya lo tenían:', JSON.stringify(await clientes({ q }).catch((e) => ({ error: String(e.message).slice(0, 200) }))));
  buscar ||= async () => (await (await import('../entrevista/db.js')).q('SELECT * FROM calendarios WHERE referencia=$1', [`prospecto:${folio}:${mes}`])).rows[0];
  const cal = await buscar();
  if (!cal) { log('[mes] plan de 3 meses: no hay calendario para comprobarlo'); return null; }
  const [r] = await comprobar(cal, { abiertaMs: 15 * 60000, de: PLANES.filter((p) => p.clave === 'trimestre'), ...o });
  if (r?.ok) await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [clave, new Date().toISOString()]);
  log(`[mes] plan de 3 meses: ${r?.ok ? `Stripe pide ${r.hoy}` : 'NO pasó'}`, JSON.stringify({ ...r, url: undefined }));
  return r;
}
