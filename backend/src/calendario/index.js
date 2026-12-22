// Calendario de publicaciones (22-dic-2026, Sebastián por voz): "cuando generamos el sitio web, también generar todas las
// publicaciones del mes y ponerlas accesibles en una página de calendario", para que el cliente las vea una por una
// (video y texto) y al final elija su plan.
//
// - POST /calendario/v1 (X-API-Key): crea o actualiza el calendario de un negocio y mes. → { token, url }. Lo llama quien
//   genera las publicaciones; repetir la misma `referencia` conserva la liga.
// - GET /calendario/<token>: la página. GET /calendario/ejemplo: muestra con un café ficticio (no guarda nada ni cobra).
// - POST /calendario/<token>/evento: qué hizo el cliente (abrió, vio un día, vio los planes, eligió plan). De aquí sale el
//   segundo WhatsApp: calendarios.abierto y calendarios.plan.
// Planes (22-dic-2026): $10 por publicación por red, 30 al mes en 2 redes = $600; 3 meses con 20% menos; 1 año con 50%.
// El cobro (Stripe) está en cobro.js.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { HttpError } from '../util.js';
import { FRECUENCIAS, PRECIO_PUBLICACION } from '../prospectos/oferta.js';
import { paginaCalendario, paginaNoEsta } from './pagina.js';
import { msiActivo } from './msi.js';

const DIR_MUESTRA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'muestra');
const REDES = new Set(['facebook', 'instagram', 'tiktok', 'youtube', 'x']);
export const EVENTOS = ['abierto', 'dia', 'planes', 'plan'];

function plan(clave, nombre, meses, descuento, menos = 0) {
  const mes = FRECUENCIAS.diario.mensual;
  const normal = mes * meses;
  const total = Math.round(normal * (1 - descuento)) - menos;
  return { clave, nombre, meses, descuento, total, al_mes: Math.round(total / meses), ahorro: normal - total, por_publicacion: Math.round(PRECIO_PUBLICACION * (1 - descuento)) };
}
// El año se cobra a $3,599 y no a $3,600: Stripe solo limita los meses sin intereses por monto y para toda la cuenta. Con los
// 6 meses activos desde $3,600, esta compra ofrece hasta 3 y la de rescate (RESCATE, $3,600) hasta 6.
export const PLANES = [plan('mes', 'Mes a mes', 1, 0), plan('trimestre', '3 meses', 3, 0.2), plan('anio', '1 año', 12, 0.5, 1)];

/** Año con hasta 6 meses sin intereses (6 pagos de $600): no sale en la página, se manda a quien no se decide. */
export const RESCATE = { ...PLANES[2], clave: 'anio6', total: PLANES[2].total + 1 };

let listo = null;
export function migrar({ q = db.q } = {}) {
  listo ||= q(`
    CREATE TABLE IF NOT EXISTS calendarios (
      token          text PRIMARY KEY,
      referencia     text UNIQUE NOT NULL,             -- de quien lo genera, p. ej. entrevista:<id>:2027-01
      negocio        text NOT NULL,
      mes            text NOT NULL,                    -- AAAA-MM
      color          text,
      logo           text,
      publicaciones  jsonb NOT NULL,
      ligas_pago     jsonb NOT NULL DEFAULT '{}',      -- { mes, trimestre, anio } → https
      abierto        timestamptz,                      -- primera vez que el cliente lo abrió
      dias_vistos    int[] NOT NULL DEFAULT '{}',
      planes_vistos  timestamptz,
      plan           text,
      plan_elegido   timestamptz,
      creado         timestamptz NOT NULL DEFAULT now(),
      actualizado    timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS entrevista_id uuid;      -- sin ella no se puede activar el plan: no se cobra
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS pagado timestamptz;
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS pago jsonb;`).catch((e) => { listo = null; throw e; });
  return listo;
}

const esHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const mal = (m) => { throw new HttpError(400, m); };

/** Revisa y limpia lo que manda el generador. Nunca se guarda un calendario incompleto. */
export function validar(d) {
  const mes = String(d?.mes || '');
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)) mal('mes debe ser AAAA-MM');
  const negocio = String(d.negocio || '').trim().slice(0, 120) || mal('falta negocio');
  const referencia = String(d.referencia || '').trim().slice(0, 200) || mal('falta referencia');
  const [a, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  if (!Array.isArray(d.publicaciones) || !d.publicaciones.length) mal('faltan publicaciones');
  const dias = new Set();
  const publicaciones = d.publicaciones.map((p) => {
    const dia = Number(p?.dia);
    if (!Number.isInteger(dia) || dia < 1 || dia > ultimo) mal(`día no válido: ${p?.dia}`);
    if (dias.has(dia)) mal(`día repetido: ${dia}`);
    dias.add(dia);
    if (!esHttps(p.imagen)) mal(`día ${dia}: falta la imagen (https)`);
    if (p.video && !esHttps(p.video)) mal(`día ${dia}: video no válido`);
    const texto = String(p.texto || '').trim() || mal(`día ${dia}: falta el texto`);
    const redes = (Array.isArray(p.redes) ? p.redes : []).filter((r) => REDES.has(r));
    return { dia, imagen: p.imagen, video: p.video || null, texto: texto.slice(0, 5000), redes: redes.length ? redes : ['facebook', 'instagram'] };
  }).sort((x, y) => x.dia - y.dia);
  const ligas_pago = {};
  for (const p of PLANES) if (d.ligas_pago?.[p.clave]) ligas_pago[p.clave] = esHttps(d.ligas_pago[p.clave]) ? d.ligas_pago[p.clave] : mal(`liga de pago no válida: ${p.clave}`);
  const entrevista_id = d.entrevista_id || null;
  if (entrevista_id && !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(entrevista_id)) mal('entrevista_id no válido');
  return { entrevista_id, referencia, negocio, mes, color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color.toLowerCase() : null, logo: esHttps(d.logo) ? d.logo : null, publicaciones, ligas_pago };
}

export const urlCalendario = (token) => `${config.urlClientes}/calendario/${token}`;

/** Crea el calendario o lo actualiza si ya existe esa referencia (la liga no cambia). */
export async function guardar(datos, { q = db.q } = {}) {
  const d = validar(datos);
  await migrar({ q });
  const r = await q(`INSERT INTO calendarios (token, referencia, negocio, mes, color, logo, publicaciones, ligas_pago, entrevista_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      ON CONFLICT (referencia) DO UPDATE SET negocio=EXCLUDED.negocio, mes=EXCLUDED.mes, color=EXCLUDED.color, logo=EXCLUDED.logo,
        publicaciones=EXCLUDED.publicaciones, ligas_pago=EXCLUDED.ligas_pago, entrevista_id=coalesce(EXCLUDED.entrevista_id, calendarios.entrevista_id), actualizado=now() RETURNING token`,
  [crypto.randomBytes(16).toString('base64url'), d.referencia, d.negocio, d.mes, d.color, d.logo, JSON.stringify(d.publicaciones), JSON.stringify(d.ligas_pago), d.entrevista_id]);
  return { token: r.rows[0].token, url: urlCalendario(r.rows[0].token) };
}

const tokenOk = (t) => /^[A-Za-z0-9_-]{22}$/.test(t);
export async function leer(token, { q = db.q } = {}) {
  if (!tokenOk(token)) return null;
  await migrar({ q });
  return (await q('SELECT * FROM calendarios WHERE token=$1', [token])).rows[0] || null;
}

/** Anota lo que hizo el cliente. → { ok, pago? } */
export async function anotar(token, ev, { q = db.q } = {}) {
  if (!EVENTOS.includes(ev?.tipo)) mal('evento desconocido');
  const c = await leer(token, { q });
  if (!c) throw new HttpError(404, 'No existe ese calendario');
  if (ev.tipo === 'abierto') await q('UPDATE calendarios SET abierto=coalesce(abierto, now()) WHERE token=$1', [token]);
  if (ev.tipo === 'planes') await q('UPDATE calendarios SET planes_vistos=coalesce(planes_vistos, now()) WHERE token=$1', [token]);
  if (ev.tipo === 'dia') {
    const dia = Number(ev.dia);
    if (!c.publicaciones.some((p) => p.dia === dia)) mal('día no válido');
    await q('UPDATE calendarios SET dias_vistos=array_append(dias_vistos, $2::int) WHERE token=$1 AND NOT ($2::int = ANY(dias_vistos))', [token, dia]);
  }
  if (ev.tipo === 'plan') {
    if (!PLANES.some((p) => p.clave === ev.plan)) mal('plan no válido');
    await q('UPDATE calendarios SET plan=$2, plan_elegido=now() WHERE token=$1', [token, ev.plan]);
    return { ok: true, pago: c.ligas_pago?.[ev.plan] || (await import('./cobro.js')).ligaPagar(c, ev.plan) };
  }
  return { ok: true };
}

let muestra = null;
export async function ejemplo() {
  muestra ||= JSON.parse(await fs.readFile(path.join(DIR_MUESTRA, 'publicaciones.json'), 'utf8'));
  const n = (d) => String(d).padStart(2, '0');
  return {
    token: 'ejemplo', negocio: 'Café Luna', mes: '2027-01', color: '#1b2452', logo: null, ligas_pago: {},
    publicaciones: muestra.map((p) => ({ dia: p.dia, texto: p.texto, redes: ['facebook', 'instagram'], imagen: `/calendario/muestra/${n(p.dia)}.webp`, video: p.video ? `/calendario/muestra/${n(p.dia)}.mp4` : null })),
  };
}

const TIPOS = { webp: 'image/webp', mp4: 'video/mp4' };
async function servirMuestra(c) {
  const m = /^(\d\d)\.(webp|mp4)$/.exec(c.req.param('nombre'));
  const buf = m && await fs.readFile(path.join(DIR_MUESTRA, m[0])).catch(() => null);
  if (!buf) return c.text('no', 404);
  const h = { 'content-type': TIPOS[m[2]], 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400' };
  // Safari solo reproduce video si se le contesta por partes (206).
  const r = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') || '');
  if (r && (r[1] || r[2])) {
    const ini = r[1] ? Number(r[1]) : Math.max(0, buf.length - Number(r[2]));
    const fin = r[1] && r[2] ? Math.min(Number(r[2]), buf.length - 1) : buf.length - 1;
    if (ini > fin) return c.body(null, 416, { 'content-range': `bytes */${buf.length}` });
    return c.body(buf.subarray(ini, fin + 1), 206, { ...h, 'content-range': `bytes ${ini}-${fin}/${buf.length}` });
  }
  return c.body(buf, 200, h);
}

function autorizar(c) {
  const a = Buffer.from(String(c.req.header('x-api-key') || '')), b = Buffer.from(String(config.entrevistaApiKey || ''));
  if (!b.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(401, 'X-API-Key inválida');
}

export function registerCalendarioRoutes(app, wrap, { q = db.q, cobro = {} } = {}) {
  import('./cobro.js').then((m) => m.rutasCobro(app, { q, ...cobro })).catch((e) => console.error('[calendario] cobro', e.message));
  app.post('/calendario/v1', wrap(async (c) => { autorizar(c); return guardar(await c.req.json().catch(() => mal('JSON inválido')), { q }); }));
  app.get('/calendario/muestra/:nombre', servirMuestra);
  app.get('/calendario/:token', wrap(async (c) => {
    const t = c.req.param('token');
    const cal = t === 'ejemplo' ? await ejemplo() : await leer(t, { q });
    c.header('x-robots-tag', 'noindex, nofollow');
    c.header('cache-control', 'no-cache');
    return cal ? c.html(paginaCalendario(cal, PLANES, { msi: msiActivo() })) : c.html(paginaNoEsta(), 404);
  }));
  app.post('/calendario/:token/evento', wrap(async (c) => {
    const ev = await c.req.json().catch(() => mal('JSON inválido'));
    return c.req.param('token') === 'ejemplo' ? { ok: true, ejemplo: true } : anotar(c.req.param('token'), ev, { q });
  }));
}
