// Cuentas de timewins.ai en websites (10-dic-2026, decisiones de Sebastián).
// - En los dominios *.timewins.ai nadie platica con Ari sin entrar (celular o correo) en cuentas.timewins.ai.
//   La sesión es la cookie tw_sesion (todo *.timewins.ai); se valida preguntándole a cuentas (/v1/yo), que también
//   revisa que no se haya cerrado a distancia.
// - Cada página (conversación web-… o tg-…) tiene un dueño: cuentas_paginas. Quien no es operador maneja una sola
//   (se queda con las que ya tenía en su navegador al entrar por primera vez). Los operadores manejan varias: el
//   general ve todas; los demás, las suyas y las que se les asignan (operador_paginas).
// - El celular se liga con @Creador_websites_bot: el bot le pasa a cuentas el /start acc_|vin_ y el número compartido.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { HttpError } from '../util.js';

export const CUENTAS_URL = (process.env.CUENTAS_URL || 'https://cuentas.timewins.ai').replace(/\/$/, '');
const CLAVE = process.env.CUENTAS_INTERNO_CLAVE || '';
const COOKIE = process.env.SESION_COOKIE || 'tw_sesion';
const DOMINIO = (process.env.SESION_DOMINIO || '.timewins.ai').toLowerCase();
const CON_CUENTA = process.env.CHAT_CON_CUENTA !== '0';

let listo = null;
export function migrarCuentas() {
  listo ||= db.q(`
    CREATE TABLE IF NOT EXISTS cuentas_paginas (usuario_id text PRIMARY KEY, cuenta_id uuid NOT NULL, creado timestamptz NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS cuentas_paginas_cuenta ON cuentas_paginas (cuenta_id);
    CREATE TABLE IF NOT EXISTS operador_paginas (email text NOT NULL, usuario_id text NOT NULL, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (email, usuario_id));
  `).catch((e) => { listo = null; throw e; });
  return listo;
}

/** ¿Este dominio pide cuenta? Solo los de *.timewins.ai (la cookie no llega a otros dominios). */
export function pideCuenta(c) {
  if (!CON_CUENTA) return false;
  const host = String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0].toLowerCase();
  return host === DOMINIO.slice(1) || host.endsWith(DOMINIO);
}

export const NOMBRE_COOKIE = COOKIE;
export const DOMINIO_COOKIE = DOMINIO;
export const leerCookie = (c) => {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(String(c.req.header('cookie') || ''));
  return m ? decodeURIComponent(m[1]) : '';
};

// Respuesta de cuentas por 30 s por cookie (no se le pregunta en cada mensaje).
const cache = new Map();
// Sesiones cerradas desde este servidor (botón Cerrar sesión): no valen aunque cuentas tarde en enterarse.
const cerradas = new Map();
const hashTok = (tok) => crypto.createHash('sha256').update(tok).digest('hex');
/** Al cerrar sesión: se olvida lo guardado de esa cookie y queda marcada como cerrada (30 días, lo que dura la sesión). */
export function olvidarSesion(tok) {
  if (!tok) return;
  const k = hashTok(tok);
  cache.delete(k);
  cerradas.set(k, Date.now() + 30 * 86400000);
  if (cerradas.size > 5000) for (const [x, vence] of cerradas) if (vence < Date.now() || cerradas.size > 5000) cerradas.delete(x);
}
/** Cuenta de quien hace la petición → {id, ids, email, telefono, nombre, operador} o null. */
export async function cuentaDe(c) {
  const tok = leerCookie(c);
  if (!tok) return null;
  const k = hashTok(tok);
  if ((cerradas.get(k) || 0) > Date.now()) return null;
  const v = cache.get(k);
  if (v && Date.now() - v.t < 30000) return v.cuenta;
  let cuenta = null;
  try {
    const r = await fetch(`${CUENTAS_URL}/v1/yo`, { headers: { cookie: `${COOKIE}=${encodeURIComponent(tok)}` }, signal: AbortSignal.timeout(8000) });
    if (r.ok) cuenta = await r.json();
    else if (r.status !== 401) throw new Error(`cuentas ${r.status}`);
  } catch (err) {
    console.error('[cuentas] /v1/yo', err.message);
    if (v) return v.cuenta; // cuentas no responde: se usa lo último que se supo
    throw new HttpError(503, 'No pude revisar tu sesión. Intenta en un momento.');
  }
  cache.set(k, { t: Date.now(), cuenta });
  if (cache.size > 5000) cache.delete(cache.keys().next().value);
  return cuenta;
}

export const loginUrl = (destino) => `${CUENTAS_URL}/?destino=${encodeURIComponent(destino)}`;

/** ¿Esta cuenta puede ver y escribir en esta página? */
export async function puedeVer(cuenta, usuarioId) {
  if (!cuenta) return false;
  if (cuenta.operador === 'general') return true;
  await migrarCuentas();
  const r = await db.q(`SELECT 1 FROM cuentas_paginas WHERE usuario_id=$1 AND cuenta_id = ANY($2::uuid[])
    UNION ALL SELECT 1 FROM operador_paginas WHERE $3 = 'asignado' AND email = lower($4) AND usuario_id = $1 LIMIT 1`,
  [usuarioId, cuenta.ids || [cuenta.id], cuenta.operador || '', cuenta.email || '']);
  return r.rows.length > 0;
}

const tieneDueno = async (usuarioId) => (await db.q(`SELECT cuenta_id FROM cuentas_paginas WHERE usuario_id=$1`, [usuarioId])).rows[0]?.cuenta_id || null;
const existe = async (usuarioId) => (await db.q(`SELECT 1 FROM entrevistas WHERE usuario_id=$1 LIMIT 1`, [usuarioId])).rows.length > 0;
const propias = async (cuenta) => (await db.q(`SELECT usuario_id FROM cuentas_paginas WHERE cuenta_id = ANY($1::uuid[])`, [cuenta.ids || [cuenta.id]])).rows.map((x) => x.usuario_id);

/** Quien no es operador maneja una sola página. */
export async function puedeCrear(cuenta) {
  if (cuenta?.operador) return true;
  await migrarCuentas();
  return (await propias(cuenta)).length === 0;
}

/**
 * Acceso a una página para escribir o leer. Si la página es nueva (sin entrevista y sin dueño) y `crear`,
 * queda a nombre de la cuenta (si puede crear). Lanza 403 si no le toca.
 */
export async function exigirPagina(cuenta, usuarioId, { crear = false } = {}) {
  await migrarCuentas();
  if (await puedeVer(cuenta, usuarioId)) {
    // El operador general escribe en páginas sin dueño sin quedarse con ellas.
    return;
  }
  if (crear && !(await tieneDueno(usuarioId)) && !(await existe(usuarioId))) {
    if (!(await puedeCrear(cuenta))) throw new HttpError(403, 'Tu cuenta ya tiene su página. Para manejar varias páginas tienes que ser operador.');
    await db.q(`INSERT INTO cuentas_paginas (usuario_id, cuenta_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [usuarioId, cuenta.id]);
    return;
  }
  throw new HttpError(403, 'Esta página no es de tu cuenta.');
}

/** Al entrar por primera vez: las páginas que tenía este navegador (sin dueño) pasan a su cuenta. */
export async function reclamar(cuenta, ids) {
  await migrarCuentas();
  const lista = [...new Set((ids || []).filter((u) => /^web-[a-z0-9-]{8,60}$/.test(String(u))))].slice(0, 50);
  if (!lista.length) return 0;
  const r = await db.q(`INSERT INTO cuentas_paginas (usuario_id, cuenta_id)
    SELECT DISTINCT e.usuario_id, $2::uuid FROM entrevistas e WHERE e.usuario_id = ANY($1) ON CONFLICT (usuario_id) DO NOTHING RETURNING usuario_id`, [lista, cuenta.id]);
  return r.rows.length;
}

/** Páginas que ve la cuenta (ids de conversación), para "Mis páginas". */
export async function paginasDe(cuenta) {
  await migrarCuentas();
  if (cuenta.operador === 'general') {
    return (await db.q(`SELECT usuario_id FROM (SELECT usuario_id, max(actualizado) AS a FROM entrevistas WHERE estado <> 'cancelada' GROUP BY usuario_id) x
      ORDER BY a DESC NULLS LAST LIMIT 100`)).rows.map((x) => x.usuario_id);
  }
  const r = await db.q(`SELECT usuario_id FROM cuentas_paginas WHERE cuenta_id = ANY($1::uuid[])
    UNION SELECT usuario_id FROM operador_paginas WHERE $2 = 'asignado' AND email = lower($3)`, [cuenta.ids || [cuenta.id], cuenta.operador || '', cuenta.email || '']);
  return r.rows.map((x) => x.usuario_id);
}

/** La plática de Telegram (tg-<chat_id>) queda a nombre de la cuenta del celular que la ligó. */
export async function ligarTelegram(chatId, cuentaId) {
  await migrarCuentas();
  await db.q(`INSERT INTO cuentas_paginas (usuario_id, cuenta_id) VALUES ($1,$2) ON CONFLICT (usuario_id) DO UPDATE SET cuenta_id = EXCLUDED.cuenta_id`, [`tg-${chatId}`, cuentaId]);
}

/** API interna de cuentas (x-clave = CUENTAS_INTERNO_CLAVE). */
export async function interno(ruta, { method = 'POST', body } = {}) {
  if (!CLAVE) throw new Error('falta CUENTAS_INTERNO_CLAVE');
  const r = await fetch(`${CUENTAS_URL}${ruta}`, {
    method, headers: { 'x-clave': CLAVE, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(r.status === 401 ? 502 : r.status, j.error || `cuentas ${r.status}`);
  return j;
}
