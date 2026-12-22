// Suscripción mensual al publicador (15-dic-2026, Sebastián): al acabarse los meses gratis, el cliente sigue con su plan.
// Precios desde el 20-dic-2026: $10 por publicación (diario $600, 3 por semana $260, 2 por semana $180; PLANES).
// Quien arrancó gratis (pago_pagina.fuente = 'arranque_gratis'): al contratar, quien lo recomendó gana su mes y, si pidió
// una dirección nueva, empieza la búsqueda y compra de su dirección (va de regalo con sus publicaciones).
// - Liga fija por cliente y plan: websites.timewins.ai/plan/<código de referido>/<plan>. Al abrirla se crea en ese
//   momento una sesión de Stripe Checkout en modo suscripción (las sesiones vencen; la liga no).
// - Si todavía le quedan meses gratis, la suscripción arranca con prueba hasta esa fecha: no se le cobra nada antes.
// - Stripe avisa por el webhook: checkout.session.completed (sus_<entrevista>) → plan "suscrito" en el publicador;
//   customer.subscription.deleted → deja de estar suscrito (conserva los días gratis que le queden).
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { PLANES, SISTEMA, migrar, codigoValido, esArranqueGratis, acreditarReferidor } from './index.js';

const PREFIJO = 'sus_';
const BASE = () => (process.env.LIGAS_BASE || 'https://websites.timewins.ai').replace(/\/$/, '');
const CLAVE = () => process.env.PUBLICADOR_SERVICIO_CLAVE || '';
export const esPlan = (p) => Object.prototype.hasOwnProperty.call(PLANES, p);
export const ligaPlan = (codigo, plan) => `${BASE()}/plan/${codigo}/${plan}`;
export const esReferenciaSuscripcion = (ref) => String(ref || '').startsWith(PREFIJO);

/** Las tres ligas, en el texto que recibe el cliente. */
export function textoPlanes(codigo) {
  return `Para seguir publicando en tus redes, elige tu plan mensual:\nDiario, $${PLANES.diario.precio} al mes: ${ligaPlan(codigo, 'diario')}\n3 veces por semana, $${PLANES.tres_semana.precio} al mes: ${ligaPlan(codigo, 'tres_semana')}\n2 veces por semana, $${PLANES.dos_semana.precio} al mes: ${ligaPlan(codigo, 'dos_semana')}\nSi aún te quedan días gratis, no se te cobra nada hasta que se acaben, y cancelas cuando quieras.`;
}

/** Cuerpo de la sesión de Checkout (modo suscripción). Con días gratis restantes (≥ 2 días), prueba hasta entonces. */
export function cuerpoSesion({ entrevistaId, plan, nombre, vigenteHasta = null, ahora = Date.now() }) {
  const p = PLANES[plan];
  const fin = vigenteHasta ? Math.floor(new Date(vigenteHasta).getTime() / 1000) : 0;
  const prueba = fin > Math.floor(ahora / 1000) + 2 * 86400 + 600 ? fin : null;
  const metadata = { entrevista_id: entrevistaId, plan, tipo: 'publicacion' };
  return {
    mode: 'subscription',
    locale: 'es-419',
    client_reference_id: `${PREFIJO}${entrevistaId}`,
    line_items: [{ quantity: 1, price_data: { currency: 'mxn', unit_amount: p.precio * 100, recurring: { interval: 'month' }, product_data: { name: `Publicación en redes · ${p.nombre}`, description: `${nombre}: publicaciones en tus redes, ${p.nombre}.`.slice(0, 300) } } }],
    metadata,
    subscription_data: { metadata, ...(prueba ? { trial_end: prueba } : {}) },
    success_url: `${BASE()}/pago/suscripcion-lista`,
    cancel_url: `${BASE()}/pago/cancelado`,
  };
}

async function publicador(ruta, cuerpo, { fetchFn = fetch } = {}) {
  if (!CLAVE()) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetchFn(`${config.publicadorUrl}${ruta}`, { method: 'POST', headers: { 'x-servicio': CLAVE(), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${ruta} ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

/** Evento de Stripe de una suscripción de publicación. → resultado o null si no es nuestro. */
export async function procesarEventoSuscripcion(ev, { avisar, fetchFn = fetch, q = db.q, iniciarDominio = null } = {}) {
  const o = ev?.data?.object || {};
  const ref = String(o.client_reference_id || '');
  const id = esReferenciaSuscripcion(ref) ? ref.slice(PREFIJO.length) : (o.metadata?.tipo === 'publicacion' ? o.metadata?.entrevista_id : null);
  if (!id) return null;
  const e = await db.obtener(id).catch(() => null);
  if (!e) return { ignorado: 'sin entrevista' };
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  await migrar({ q });
  if (ev.type === 'checkout.session.completed' && esReferenciaSuscripcion(ref)) {
    const plan = esPlan(o.metadata?.plan) ? o.metadata.plan : 'diario';
    const r = await publicador('/v1/servicio/planes/suscripcion', { externo: { sistema: SISTEMA, id: e.id }, nombre: String(e.brief?.negocio?.nombre || e.nombre || 'Negocio').slice(0, 120), plan, estado: 'suscrito', referencia: `stripe:${o.subscription || o.id}` }, { fetchFn });
    await q(`INSERT INTO publicacion_vigencia (entrevista_id, publicador_cliente_id, plan, vigente_hasta, aviso_previo) VALUES ($1,$2,$3,NULL,now())
             ON CONFLICT (entrevista_id) DO UPDATE SET plan=EXCLUDED.plan, aviso_previo=now(), actualizado=now()`, [e.id, r.cliente_id || null, plan]);
    await db.evento(e.id, 'suscripcion_publicacion', { plan, subscription: o.subscription || null }).catch(() => {});
    await avisar(e.id, [`¡Listo! ✅ Quedó tu plan de publicación ${PLANES[plan].nombre} ($${PLANES[plan].precio} al mes). Tus redes siguen publicando sin pausa.`], { evento: 'suscripcion_activada' }).catch(() => {});
    const res = { ok: true, plan };
    await q(`UPDATE entrevistas SET brief = jsonb_set(brief, '{suscripcion_publicacion}', $2::jsonb) WHERE id=$1`, [e.id, JSON.stringify({ plan, desde: new Date().toISOString() })]).catch(() => {});
    return { ...res, ...(await alContratar(e, { avisar, q, fetchFn, iniciarDominio })) };
  }
  if (ev.type === 'customer.subscription.deleted') {
    const plan = esPlan(o.metadata?.plan) ? o.metadata.plan : 'diario';
    await publicador('/v1/servicio/planes/suscripcion', { externo: { sistema: SISTEMA, id: e.id }, nombre: String(e.brief?.negocio?.nombre || e.nombre || 'Negocio').slice(0, 120), plan, estado: 'cancelado', referencia: `stripe-baja:${o.id}` }, { fetchFn });
    await db.evento(e.id, 'suscripcion_cancelada', { subscription: o.id }).catch(() => {});
    return { ok: true, cancelada: true };
  }
  return { ignorado: ev.type };
}

/** Lo que pasa cuando quien arrancó gratis contrata (mes a mes, o 3 meses y 1 año desde el calendario). */
export async function alContratar(e, { avisar, q = db.q, fetchFn = fetch, iniciarDominio = null } = {}) {
  if (!esArranqueGratis(e.brief)) return {};
  return {
    referidor: await acreditarReferidor(e, { avisar, q, fetchFn }).catch((err) => { console.error('[suscripcion] referidor', err.message); return null; }),
    dominio: await dominioAlContratar(e, { avisar, iniciar: iniciarDominio }).catch((err) => { console.error('[suscripcion] dominio', err.message); return null; }),
  };
}

/**
 * Arranque gratis con dirección nueva: la dirección (dominio) va de regalo con sus publicaciones, así que se busca y se
 * compra cuando contrata (no antes: así no se compran direcciones de quien no sigue). Una sola vez.
 */
export async function dominioAlContratar(e, { avisar, iniciar } = {}) {
  const b = e.brief || {};
  const t = b.tecnico || {};
  if (t.quiere_dominio === false || t.tiene_dominio !== false || !String(t.dominio_deseado || '').trim() || t.dominio_flujo) return { iniciado: false };
  iniciar ||= (await import('../entrevista/dominio.js')).iniciarDominio;
  const r = await iniciar(e, b);
  if (r?.textos?.length) await avisar(e.id, ['Ahora vamos por tu dirección propia, que va de regalo con tus publicaciones.', ...r.textos], { evento: 'dominio_al_contratar' });
  return { iniciado: true };
}

/** GET /plan/:codigo/:plan → sesión de Stripe nueva y redirección. GET /pago/suscripcion-lista → gracias. */
export function rutasSuscripcion(app, { crearSesion } = {}) {
  app.get('/plan/:codigo/:plan', async (c) => {
    const codigo = String(c.req.param('codigo') || '').toLowerCase(), plan = String(c.req.param('plan') || '');
    if (!codigoValido(codigo) || !esPlan(plan)) return c.text('Liga no válida', 404);
    try {
      await migrar();
      const fila = (await db.q(`SELECT rc.entrevista_id, pv.vigente_hasta, pv.plan AS plan_actual, e.nombre, e.brief FROM referidos_codigos rc JOIN entrevistas e ON e.id = rc.entrevista_id
                                LEFT JOIN publicacion_vigencia pv ON pv.entrevista_id = rc.entrevista_id WHERE rc.codigo = $1`, [codigo])).rows[0];
      if (!fila) return c.text('Liga no válida', 404);
      const crear = crearSesion || (await import('../dominio/stripe.js')).crearSesion;
      const s = await crear(cuerpoSesion({ entrevistaId: fila.entrevista_id, plan, nombre: fila.brief?.negocio?.nombre || fila.nombre || 'Tu negocio', vigenteHasta: fila.vigente_hasta }));
      await db.evento(fila.entrevista_id, 'suscripcion_liga_abierta', { plan }).catch(() => {});
      return c.redirect(s.url, 303);
    } catch (err) {
      console.error('[suscripcion] liga', codigo, plan, err.message);
      return c.text('No pude abrir el pago en este momento. Intenta de nuevo en unos minutos.', 502);
    }
  });
  app.get('/pago/suscripcion-lista', (c) => c.html('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Plan activado</title><body style="font-family:system-ui;max-width:520px;margin:15vh auto;padding:0 16px;text-align:center"><h1>¡Plan activado! ✅</h1><p>Gracias. Tus redes siguen publicando. Ya puedes regresar a la conversación.</p></body>'));
}
