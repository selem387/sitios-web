// Configuración del webhook de Stripe con la llave del servicio (12-dic-2026, pedido de Sebastián).
// Si no existe un endpoint de Stripe hacia /pagos/stripe/webhook, lo crea y guarda su secreto de firma en la base
// (prospeccion.config): el secreto nunca se imprime ni se devuelve. No toca ningún otro ajuste de Stripe.
import * as pdb from './db.js';

export const STRIPE_WEBHOOK_URL = 'https://sitios-web-api.x6jqxs.easypanel.host/pagos/stripe/webhook';
// 17-dic-2026: customer.subscription.updated e invoice.payment_failed para el candado de la página de regalo.
export const STRIPE_EVENTOS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired', 'customer.subscription.deleted', 'customer.subscription.updated', 'invoice.payment_failed'];
const KEY = () => process.env.STRIPE_SECRET_KEY || '';
const corto = (x) => String(x || '').slice(0, 200);

async function st(metodo, ruta, form, { fetchFn = fetch } = {}) {
  const r = await fetchFn(`https://api.stripe.com/v1${ruta}`, {
    method: metodo,
    headers: { authorization: `Bearer ${KEY()}`, ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? form.toString() : undefined, signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

async function migrar() {
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
}

// Secretos de firma válidos: el de la variable y el guardado en la base (si se creó el endpoint desde aquí).
let secretoBase = null;
export async function cargarSecretoBase() {
  if (!pdb.activo()) return null;
  try { await migrar(); secretoBase = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave='stripe_webhook_secret'`)).rows[0]?.valor || null; }
  catch (e) { console.error('[stripe] leer secreto', e.message); }
  return secretoBase;
}
export const secretosStripe = () => [process.env.STRIPE_WEBHOOK_SECRET, secretoBase].filter(Boolean);

// Cuántas firmas de Stripe pasaron o fallaron desde que arrancó el servicio (sin datos del pago).
export const firmas = { validas: 0, invalidas: 0, ultima_valida: null, ultimo_error: null };
export function anotarFirma(ok, error) {
  if (ok) { firmas.validas++; firmas.ultima_valida = new Date().toISOString(); }
  else { firmas.invalidas++; firmas.ultimo_error = corto(error); }
}

let resultado = { corrido: false };
export const resultadoStripe = () => ({ ...resultado, secreto_variable: Boolean(process.env.STRIPE_WEBHOOK_SECRET), secreto_base: Boolean(secretoBase), firmas });

export async function configurarStripe({ fetchFn } = {}) {
  const cuando = new Date().toISOString();
  if (!KEY()) return (resultado = { corrido: true, cuando, error: 'Falta STRIPE_SECRET_KEY en el servicio api' });
  await cargarSecretoBase();
  const l = await st('GET', '/webhook_endpoints?limit=100', null, { fetchFn });
  if (!l.ok) return (resultado = { corrido: true, cuando, error: `listar ${l.status}: ${corto(l.j?.error?.message)}` });
  const todos = l.j?.data || [];
  const otros = todos.filter((e) => e.url !== STRIPE_WEBHOOK_URL).map((e) => ({ id: e.id, url: e.url, eventos: e.enabled_events, estado: e.status }));
  const ya = todos.find((e) => e.url === STRIPE_WEBHOOK_URL);
  const modo = String(KEY()).startsWith('sk_live') || String(KEY()).startsWith('rk_live') ? 'live' : 'test';
  if (ya) {
    let ev = ya.enabled_events || [];
    // Eventos nuevos (15-dic-2026: bajas de suscripción): se agregan al endpoint que ya existe, sin quitar ninguno.
    const faltan = ev.includes('*') ? [] : STRIPE_EVENTOS.filter((x) => !ev.includes(x));
    if (faltan.length) {
      const f = new URLSearchParams();
      [...ev, ...faltan].forEach((x, i) => f.append(`enabled_events[${i}]`, x));
      const u = await st('POST', `/webhook_endpoints/${ya.id}`, f, { fetchFn });
      if (u.ok) ev = u.j.enabled_events || [...ev, ...faltan];
      else console.error('[stripe] agregar eventos', u.status, corto(u.j?.error?.message));
    }
    const tiene = ev.includes('*') || ev.includes('checkout.session.completed');
    return (resultado = { corrido: true, cuando, modo, webhook: { ya: true, id: ya.id, estado: ya.status, eventos: ev, tiene_checkout_completed: tiene }, otros });
  }
  if (!pdb.activo()) return (resultado = { corrido: true, cuando, modo, error: 'no hay endpoint y no hay base para guardar el secreto: no se creó', otros });
  const form = new URLSearchParams({ url: STRIPE_WEBHOOK_URL, description: 'sitios-web: pagos de páginas y prospectos de Intiviso' });
  STRIPE_EVENTOS.forEach((e, i) => form.append(`enabled_events[${i}]`, e));
  const c = await st('POST', '/webhook_endpoints', form, { fetchFn });
  if (!c.ok) return (resultado = { corrido: true, cuando, modo, error: `crear ${c.status}: ${corto(c.j?.error?.message)}`, otros });
  try {
    await migrar();
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('stripe_webhook_secret', $1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [c.j.secret]);
    secretoBase = c.j.secret;
  } catch (e) {
    return (resultado = { corrido: true, cuando, modo, webhook: { creado: true, id: c.j.id, estado: c.j.status }, error: `se creó pero no se pudo guardar el secreto: ${corto(e.message)}`, otros });
  }
  return (resultado = { corrido: true, cuando, modo, webhook: { creado: true, id: c.j.id, estado: c.j.status, eventos: c.j.enabled_events, secreto_guardado: true }, otros });
}
