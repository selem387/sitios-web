// Cobro de los planes elegidos en el calendario (22-dic-2026, Sebastián por voz).
// - Mes a mes: suscripción de $600, con su mes de regalo sin cobro (la misma de referidos/suscripcion.js).
// - 3 meses y 1 año: un solo pago. Al confirmarse, sus meses se suman a los que ya tenga (el de regalo no se pierde: 13).
// - "Dos enlaces": GET /calendario/<token>/pagar/anio ($3,599, hasta 3 meses sin intereses) y .../pagar/anio6 (rescate para
//   quien no se decide: $3,600, hasta 6; "seis pagos de 600").
// Solo se cobra si el calendario tiene entrevista_id: sin ella no habría a quién activarle el plan.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { PLANES, RESCATE, leer, migrar, urlCalendario } from './index.js';
import { msiActivo } from './msi.js';
import { paginaAviso, paginaNoEsta } from './pagina.js';

const PREFIJO = 'cal_';
const POR_CLAVE = new Map([...PLANES, RESCATE].map((p) => [p.clave, p]));

/** Liga para pagar un plan, o null si este calendario no se puede cobrar. */
export function ligaPagar(c, clave) {
  if (!c?.entrevista_id || !POR_CLAVE.has(clave) || (clave === RESCATE.clave && !msiActivo())) return null;
  return `${urlCalendario(c.token)}/pagar/${clave}`;
}

/** Cuerpo de Stripe para los planes de un solo pago. */
export function cuerpoPago(c, plan, { msi = msiActivo() } = {}) {
  const metadata = { tipo: 'calendario', calendario: c.token, plan: plan.clave, meses: plan.meses };
  const nombre = `Publicaciones en redes · ${plan.nombre}`;
  const anual = plan.meses === 12;
  return {
    mode: 'payment',
    locale: 'es-419',
    client_reference_id: `${PREFIJO}${c.token}`,
    payment_method_types: ['card'],
    line_items: [{ quantity: 1, price_data: { currency: 'mxn', unit_amount: plan.total * 100, product_data: { name: nombre, description: `${c.negocio}: una publicación diaria en Facebook e Instagram durante ${plan.nombre}. Empieza al terminar tu mes de regalo.`.slice(0, 300) } } }],
    ...(anual && msi ? { payment_method_options: { card: { installments: { enabled: true } } } } : {}),
    metadata,
    payment_intent_data: { metadata, description: `${nombre} · ${c.negocio}`.slice(0, 300) },
    success_url: `${urlCalendario(c.token)}/listo`,
    cancel_url: urlCalendario(c.token),
  };
}

async function sesionMensual(c, { q }) {
  const { cuerpoSesion } = await import('../referidos/suscripcion.js');
  await (await import('../referidos/index.js')).migrar({ q });
  const v = (await q('SELECT vigente_hasta FROM publicacion_vigencia WHERE entrevista_id=$1', [c.entrevista_id])).rows[0];
  return cuerpoSesion({ entrevistaId: c.entrevista_id, plan: 'diario', nombre: c.negocio, vigenteHasta: v?.vigente_hasta || null });
}

async function sumarMeses(cuerpo, { fetchFn = fetch } = {}) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetchFn(`${config.publicadorUrl}/v1/servicio/planes/meses`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador planes/meses ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

const fecha = (d) => new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Merida' });

/**
 * Pago confirmado por Stripe → suma los meses y avisa una sola vez. Si algo falla lanza, y Stripe lo reintenta: los meses no
 * se duplican porque el publicador reconoce la referencia del pago. → resultado, o null si el evento no es de aquí.
 */
export async function procesarEventoCalendario(ev, { q = db.q, fetchFn = fetch, avisar = null, contratar = null } = {}) {
  const o = ev?.data?.object || {};
  if (!String(o.client_reference_id || '').startsWith(PREFIJO)) return null;
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) return { ignorado: ev.type };
  if (o.payment_status !== 'paid') return { ignorado: 'sin pagar todavía' };
  const c = await leer(o.client_reference_id.slice(PREFIJO.length), { q });
  const plan = POR_CLAVE.get(o.metadata?.plan);
  if (!c || !plan || plan.clave === 'mes') { console.error('[calendario] pago sin calendario o plan', o.id); return { ignorado: 'sin calendario' }; }
  if (o.currency !== 'mxn' || !(o.amount_total > 0)) { console.error('[calendario] monto raro', o.id); return { ignorado: 'monto' }; }
  if (c.pago?.sesion === o.id) return { ok: true, repetido: true };
  const e = await db.obtener(c.entrevista_id);
  if (!e) throw new Error(`calendario ${c.token}: no existe su entrevista`);
  const r = await sumarMeses({ externo: { sistema: 'websites', id: e.id }, nombre: c.negocio, meses: plan.meses, plan: 'diario', motivo: 'pago_calendario', referencia: `stripe:${o.id}` }, { fetchFn });
  const hasta = r.plan?.vigente_hasta || null;
  await (await import('../referidos/index.js')).migrar({ q });
  await q(`INSERT INTO publicacion_vigencia (entrevista_id, publicador_cliente_id, plan, vigente_hasta) VALUES ($1,$2,'diario',$3)
           ON CONFLICT (entrevista_id) DO UPDATE SET publicador_cliente_id=coalesce(EXCLUDED.publicador_cliente_id, publicacion_vigencia.publicador_cliente_id),
             vigente_hasta=EXCLUDED.vigente_hasta, aviso_previo=NULL, actualizado=now()`, [e.id, r.cliente_id || null, hasta]);
  await q(`UPDATE entrevistas SET brief = jsonb_set(coalesce(brief,'{}'::jsonb), '{suscripcion_publicacion}', $2::jsonb) WHERE id=$1`,
    [e.id, JSON.stringify({ plan: 'diario', pago: plan.clave, meses: plan.meses, desde: new Date().toISOString(), hasta })]);
  // Solo quien logra marcarlo pagado sigue: dos avisos de Stripe a la vez no mandan dos mensajes.
  const mio = (await q(`UPDATE calendarios SET pagado=now(), plan=$2, plan_elegido=coalesce(plan_elegido, now()), pago=$3 WHERE token=$1 AND (pago->>'sesion') IS DISTINCT FROM $4 RETURNING token`,
    [c.token, plan.clave === RESCATE.clave ? 'anio' : plan.clave, JSON.stringify({ sesion: o.id, pago: o.payment_intent || null, plan: plan.clave, centavos: o.amount_total, hasta }), o.id])).rows[0];
  if (!mio) return { ok: true, repetido: true };
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  await avisar(e.id, [`¡Listo! ✅ Recibimos tu pago de $${(o.amount_total / 100).toLocaleString('es-MX')}. Tienes publicaciones diarias${hasta ? ` hasta el ${fecha(hasta)}` : ` por ${plan.nombre}`}.`], { evento: 'plan_pagado' }).catch((err) => console.error('[calendario] aviso', err.message));
  // Igual que al contratar mes a mes: quien lo recomendó gana su mes y arranca la dirección de regalo.
  contratar ||= (await import('../referidos/suscripcion.js')).alContratar;
  await contratar(e, { avisar, q, fetchFn }).catch((err) => console.error('[calendario] al contratar', err.message));
  return { ok: true, plan: plan.clave, hasta };
}

/** Una vez al arrancar: deja en el registro si la cuenta de Stripe es de México (requisito de los meses sin intereses). */
export async function revisarCuenta({ fetchFn = fetch } = {}) {
  const k = process.env.STRIPE_SECRET_KEY || '';
  if (!k) return console.log('[calendario] Stripe sin configurar');
  const r = await fetchFn('https://api.stripe.com/v1/account', { headers: { authorization: `Bearer ${k}` }, signal: AbortSignal.timeout(20000) });
  const a = await r.json().catch(() => ({}));
  console.log(r.ok ? `[calendario] Stripe: país ${a.country}, moneda ${a.default_currency}, cobros ${a.charges_enabled ? 'activos' : 'inactivos'}, modo ${/_live_/.test(k) ? 'real' : 'prueba'}, meses sin intereses ${msiActivo() ? 'prendidos' : 'apagados'}` : `[calendario] Stripe: no pude leer la cuenta (${r.status})`);
}

export function rutasCobro(app, { q = db.q, crearSesion = null } = {}) {
  app.get('/calendario/:token/pagar/:plan', async (c) => {
    c.header('cache-control', 'no-store'); c.header('x-robots-tag', 'noindex, nofollow');
    try {
      const cal = await leer(c.req.param('token'), { q });
      const plan = POR_CLAVE.get(c.req.param('plan'));
      if (!cal || !plan) return c.html(paginaNoEsta(), 404);
      if (cal.pagado) return c.html(paginaAviso('Tu plan ya está pagado', 'No hace falta pagar otra vez. Tus publicaciones siguen saliendo.'));
      if (!ligaPagar(cal, plan.clave)) return c.html(paginaAviso('Esta liga no está disponible', 'No se hizo ningún cargo. Contéstanos por WhatsApp y te ayudamos.'), 409);
      // Con un plan mensual activo no se le vende otro encima: pagaría dos veces.
      if ((await db.obtener(cal.entrevista_id))?.brief?.suscripcion_publicacion) return c.html(paginaAviso('Ya tienes un plan', 'No se hizo ningún cargo. Si quieres cambiarlo, contéstanos por WhatsApp.'));
      const cuerpo = plan.clave === 'mes' ? await sesionMensual(cal, { q }) : cuerpoPago(cal, plan);
      // Tocar dos veces seguidas abre el mismo pago, no dos.
      const llave = crypto.createHash('sha256').update(`${JSON.stringify(cuerpo)}|${Math.floor(Date.now() / 36e5)}`).digest('hex').slice(0, 40);
      const s = await (crearSesion || (await import('../dominio/stripe.js')).crearSesion)(cuerpo, `cal-${llave}`);
      return c.redirect(s.url, 303);
    } catch (err) {
      console.error('[calendario] pagar', err.message);
      return c.html(paginaAviso('No pudimos abrir el pago', 'No se hizo ningún cargo. Vuelve a intentarlo en unos minutos.'), 502);
    }
  });
  app.get('/calendario/:token/listo', async (c) => {
    c.header('cache-control', 'no-store');
    const cal = await leer(c.req.param('token'), { q }).catch(() => null);
    if (!cal) return c.html(paginaNoEsta(), 404);
    return c.html(cal.pagado
      ? paginaAviso('Pago recibido', `Gracias. Las publicaciones de ${cal.negocio} ya están activas${cal.pago?.hasta ? ` hasta el ${fecha(cal.pago.hasta)}` : ''}.`)
      : paginaAviso('Estamos confirmando tu pago', 'Tarda unos segundos. Esta página se actualiza sola.', '<meta http-equiv="refresh" content="5">'));
  });
  if (process.env.NODE_ENV !== 'test') setTimeout(() => revisarCuenta().catch((e) => console.error('[calendario] Stripe', e.message)), 15000).unref?.();
}
