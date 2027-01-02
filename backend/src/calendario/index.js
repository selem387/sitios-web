// Calendario de publicaciones (22-dic-2026, Sebastián por voz): "cuando generamos el sitio web, también generar todas las
// publicaciones del mes y ponerlas accesibles en una página de calendario", para que el cliente las vea una por una
// (video y texto) y al final elija su plan.
//
// - POST /calendario/v1 (X-API-Key): crea o actualiza el calendario de un negocio y mes. → { token, url }. Lo llama quien
//   genera las publicaciones; repetir la misma `referencia` conserva la liga.
// - GET /calendario/<token>: la página. GET /calendario/ejemplo: muestra con un café ficticio (no guarda nada ni cobra).
// - POST /calendario/<token>/evento: qué hizo el cliente (abrió, vio un día, vio los planes, eligió plan). De aquí sale el
//   segundo WhatsApp: calendarios.abierto y calendarios.plan.
// - Calendario de un cliente que no viene de Prospectos (referencia cliente:<negocio>:<mes>): clientes.js. Solo aprueba; sin planes ni pagos.
// - ?eq=1 (o la sesión de un operador): vista del equipo. Se ve igual, pero no cuenta como visita ni elige plan.
// - Calendario de un prospecto (referencia prospecto:<folio>:<mes>): pago, siguientes pasos y aprobación en mes/venta.js y
//   mes/publicar.js. `decisiones` guarda lo que se decidió de cada día; el generador nunca la toca.
// - GET /calendario/<token>/descargar/<dia>: el video o la imagen de ese día, solo en los negocios que llegaron por el anuncio (descargar.js).
// Planes y precios: precio_del_dia.js. El descuento de 3 meses y 1 año dura solo el día en que el negocio ve los planes por primera vez.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { HttpError } from '../util.js';
import { redUnica } from '../prospectos/oferta.js';
import { PLANES, UNA_RED, coincide, oferta, planDe } from './precio_del_dia.js';
import { esFecha, fechaLocal } from '../mes/fechas.js';
import { registrarOfertasDueno } from '../mes/ofertas_confirmar.js';
import { delAnuncio, traer } from './descargar.js';
import { paginaCalendario, paginaNoBajo, paginaNoEsta, paginaAviso, paginaPagoPrueba, paginaPlan, paginaListo, paginaFotos } from './pagina.js';

const DIR_MUESTRA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'muestra');
const REDES = new Set(['facebook', 'instagram', 'tiktok', 'youtube', 'x']);
export const EVENTOS = ['abierto', 'dia', 'planes', 'plan'];

export { PLANES, UNA_RED, planDe };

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
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS decisiones jsonb NOT NULL DEFAULT '{}';
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS flotante boolean NOT NULL DEFAULT false; -- las fechas salen de inicio (mes/fechas.js)
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS inicio text;
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS agenda jsonb; -- { "<dia>": { f: fecha, h: hora, por } } (mes/horarios.js); sin ella, en orden y a las 11
    ALTER TABLE calendarios ADD COLUMN IF NOT EXISTS revision jsonb NOT NULL DEFAULT '{}'; -- lo que ya revisó la operadora (mes/revision.js)
    -- { "<dia>": { estado: aprobada|no|cambio, texto, nota, en, publicada_en } }`).catch((e) => { listo = null; throw e; });
  return listo;
}

const esHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const mal = (m) => { throw new HttpError(400, m); };

/** Lo que dirá un video que todavía no está hecho; solo lo ve el equipo. */
const limpiaAdelanto = (a) => ({ formato: String(a.formato || '').slice(0, 60), cierre: String(a.cierre || '').slice(0, 300),
  escenas: (Array.isArray(a.escenas) ? a.escenas : []).slice(0, 8).map((e) => ({ pantalla: String(e?.pantalla || '').replace(/\*/g, '').slice(0, 80), voz: String(e?.voz || '').slice(0, 300) })) });
/** ¿Le faltan videos? Entonces solo lo ve el equipo. */
export const enAdelanto = (cal) => cal.publicaciones.some((p) => p.adelanto);
const AVISO_ADELANTO = ['Tus publicaciones están casi listas', 'Estamos terminando los videos. Te avisamos por WhatsApp en cuanto puedas verlas.'];
/** Revisa y limpia lo que manda el generador. Nunca se guarda un calendario incompleto. */
export function validar(d) {
  const mes = String(d?.mes || '');
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)) mal('mes debe ser AAAA-MM');
  const negocio = String(d.negocio || '').trim().slice(0, 120) || mal('falta negocio');
  const referencia = String(d.referencia || '').trim().slice(0, 200) || mal('falta referencia');
  const [a, m] = mes.split('-').map(Number);
  const flotante = d.flotante === true, inicio = flotante && d.inicio ? (esFecha(d.inicio) ? d.inicio : mal('inicio debe ser AAAA-MM-DD')) : null;
  const ultimo = flotante ? 30 : new Date(Date.UTC(a, m, 0)).getUTCDate();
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
    return { dia, imagen: p.imagen, ...(esHttps(p.mini) ? { mini: p.mini } : {}), video: p.video || null, texto: texto.slice(0, 5000), redes: redes.length ? redes : ['facebook', 'instagram'], ...(p.adelanto && !p.video ? { adelanto: limpiaAdelanto(p.adelanto) } : {}), ...(esFecha(p.vence) ? { vence: p.vence } : {}) };
  }).sort((x, y) => x.dia - y.dia);
  const ligas_pago = {};
  for (const p of PLANES) if (d.ligas_pago?.[p.clave]) ligas_pago[p.clave] = esHttps(d.ligas_pago[p.clave]) ? d.ligas_pago[p.clave] : mal(`liga de pago no válida: ${p.clave}`);
  return { referencia, negocio, mes, color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color.toLowerCase() : null, logo: esHttps(d.logo) ? d.logo : null, publicaciones, ligas_pago, flotante, inicio };
}

export const urlCalendario = (token) => `${config.urlClientes}/calendario/${token}`;

/** Crea el calendario o lo actualiza si ya existe esa referencia (la liga no cambia). */
export async function guardar(datos, { q = db.q } = {}) {
  const d = validar(datos);
  await migrar({ q });
  const r = await q(`INSERT INTO calendarios (token, referencia, negocio, mes, color, logo, publicaciones, ligas_pago, flotante, inicio) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (referencia) DO UPDATE SET negocio=EXCLUDED.negocio, mes=EXCLUDED.mes, color=EXCLUDED.color, logo=EXCLUDED.logo,
        publicaciones=EXCLUDED.publicaciones, ligas_pago=EXCLUDED.ligas_pago, flotante=EXCLUDED.flotante, inicio=EXCLUDED.inicio, actualizado=now() RETURNING token`,
  [crypto.randomBytes(16).toString('base64url'), d.referencia, d.negocio, d.mes, d.color, d.logo, JSON.stringify(d.publicaciones), JSON.stringify(d.ligas_pago), d.flotante, d.inicio]);
  return { token: r.rows[0].token, url: urlCalendario(r.rows[0].token) };
}

/** El día y la hora de cada publicación (mes/horarios.js). null: en orden y a las 11. */
export const ponerAgenda = (token, agenda, { q = db.q } = {}) => q('UPDATE calendarios SET agenda=$2, actualizado=now() WHERE token=$1', [token, agenda && JSON.stringify(agenda)]);

const tokenOk = (t) => /^[A-Za-z0-9_-]{22}$/.test(t);
/** El de esa referencia, o null. */
export const porReferencia = async (ref) => (await db.q('SELECT * FROM calendarios WHERE referencia=$1', [ref])).rows[0] || null;
export async function leer(token, { q = db.q } = {}) {
  if (!tokenOk(token)) return null;
  await migrar({ q });
  return (await q('SELECT * FROM calendarios WHERE token=$1', [token])).rows[0] || null;
}

const esProspecto = (cal) => /^prospecto:/.test(cal?.referencia || '');
/** Publicaciones con el texto corregido por el cliente o el equipo, si lo hay. */
export const conCambios = (cal) => cal.publicaciones.map((p) => { const d = cal.decisiones?.[p.dia]; return { ...p, ...(d?.texto ? { texto: d.texto } : {}), decision: d?.estado || null, nota: d?.nota || null, publicada: d?.publicada_en || null }; });

/** Para guardar en la base: un emoji cortado a la mitad (por un slice) o un carácter nulo no son JSON válido para ella. */
const limpio = (s) => String(s || '').replace(/[\0\p{Cs}]/gu, '');
export const aJson = (x) => JSON.stringify(x, (k, v) => (typeof v === 'string' ? limpio(v) : v));

export const DECISIONES = { aprobar: 'aprobada', no: 'no', cambio: 'cambio', pendiente: null };
/** Decide sobre un día (o 'todas' las que faltan). Lo ya publicado no cambia. → decisiones */
export async function decidir(token, { dia, que, texto, nota } = {}, { q = db.q, por = 'cliente' } = {}) {
  const c = await leer(token, { q });
  if (!c) throw new HttpError(404, 'No existe ese calendario');
  if (que !== 'texto' && !Object.hasOwn(DECISIONES, que)) mal('acción desconocida');
  const dias = dia === 'todas' ? c.publicaciones.map((p) => p.dia).filter((d) => !c.decisiones?.[d]?.estado) : [Number(dia)];
  if (dia === 'todas' && que !== 'aprobar') mal('solo se pueden aprobar todas');
  const nuevo = {}, esperan = [];
  for (const d of dias) {
    if (!c.publicaciones.some((p) => p.dia === d)) mal('día no válido');
    const a = c.decisiones?.[d] || {};
    // Su primer intento falló y espera el siguiente (publicar_clientes.js): todavía puede decir que no salga.
    const aTiempo = a.envio?.reintentar === true && ['no', 'cambio'].includes(que);
    if (a.publicada_en && !aTiempo) throw new HttpError(409, a.envio?.reintentar ? 'Esa publicación está a medio salir: por ahora solo se puede pedir que no salga o un cambio.' : a.envio && !a.envio.revisada ? 'Esa publicación ya está saliendo.' : 'Esa publicación ya salió.');
    if (aTiempo) esperan.push(d);
    const x = { ...a, en: new Date().toISOString(), por };
    if (que === 'texto') {
      x.texto = limpio(texto).trim().slice(0, 2200) || mal('El texto no puede quedar vacío.');
      // Lo que aprobó el cliente es ese texto: si el equipo lo cambia después, le toca aprobarlo otra vez antes de que salga.
      if (por === 'equipo' && a.estado === 'aprobada' && x.texto !== (a.texto || c.publicaciones.find((p) => p.dia === d).texto)) x.estado = null;
    }
    else { if (que === 'aprobar') { if (a.estado !== 'aprobada') x.aprobada_en = x.en; } else delete x.aprobada_en; x.estado = DECISIONES[que]; x.nota = que === 'cambio' ? limpio(nota).trim().slice(0, 1000) || mal('Escribe qué quieres cambiar.') : null; }
    nuevo[d] = x;
  }
  if (!dias.length) return c.decisiones || {};
  // Si en este instante la tomó lo que publica (mes/publicar.js, publicar_clientes.js), no se le encima: ya salió.
  const r = (await q(`UPDATE calendarios SET decisiones = decisiones || $2::jsonb, actualizado=now() WHERE token=$1${Object.keys(nuevo).map((d) => ` AND (${esperan.includes(Number(d)) ? `decisiones->'${Number(d)}'->'envio'->>'reintentar'='true' OR ` : ''}decisiones->'${Number(d)}'->>'publicada_en' IS NULL)`).join('')} RETURNING decisiones`, [token, aJson(nuevo)])).rows[0];
  if (!r) throw new HttpError(409, 'Esa publicación ya salió.');
  return r.decisiones;
}

/** Se rehizo esa publicación: lo decidido sobre la anterior ya no vale. siNoHaSalido: si en este instante la tomó lo que publica, se queda como está. */
export const olvidar = (token, dia, { texto = null, siNoHaSalido = false, q = db.q } = {}) => q('UPDATE calendarios SET decisiones = (decisiones - $2) || $3::jsonb, revision = revision - $2, actualizado=now() WHERE token=$1' + (siNoHaSalido ? " AND decisiones->$2->>'publicada_en' IS NULL" : ''), [token, String(dia), JSON.stringify(texto ? { [dia]: { texto } } : {})]);

/** La misma página otra vez, con lo que vale ahora. La marca hace que el navegador la pida de nuevo aunque ya esté en ella. */
export const recarga = (volver, ahora = new Date()) => volver.replace(/(?=#|$)/, `?v=${+ahora}`);
/** Anota lo que hizo el cliente. ev.total: el precio que tenía a la vista al tocar un plan. → { ok, pago? } */
export async function anotar(token, ev, { q = db.q, ahora = new Date() } = {}) {
  if (!EVENTOS.includes(ev?.tipo)) mal('evento desconocido');
  const c = await leer(token, { q });
  if (!c) throw new HttpError(404, 'No existe ese calendario');
  if (enAdelanto(c)) return { ok: true };
  let o = oferta({ desde: c.planes_vistos, ahora }), volver = `/calendario/${token}#planes`;
  if (esProspecto(c)) {
    const V = await import('../mes/venta.js'), x = await V.contexto(c).catch(() => null);
    if (x?.m && !(await import('../mes/revision.js')).visible(x.n, x.m)) return { ok: true };
    if (x) { o = V.ofertaDe(x.n, { ahora }); volver = V.volverDe(x.n, c); }
  }
  if (ev.tipo === 'abierto') await q('UPDATE calendarios SET abierto=coalesce(abierto, now()) WHERE token=$1', [token]);
  if (ev.tipo === 'planes') await q('UPDATE calendarios SET planes_vistos=coalesce(planes_vistos, $2) WHERE token=$1', [token, ahora]);
  if (ev.tipo === 'dia') {
    const dia = Number(ev.dia);
    if (!c.publicaciones.some((p) => p.dia === dia)) mal('día no válido');
    await q('UPDATE calendarios SET dias_vistos=array_append(dias_vistos, $2::int) WHERE token=$1 AND NOT ($2::int = ANY(dias_vistos))', [token, dia]);
  }
  if (ev.tipo === 'plan') {
    const p = o.planDe(ev.plan) || mal('plan no válido');
    // Tocó un precio que ya no es (se le hizo de noche con la página abierta, o la tenía desde antes de un cambio): primero ve el que es.
    if (!coincide(p, ev.total)) return { ok: true, pago: recarga(volver, ahora) };
    await q('UPDATE calendarios SET plan=$2, plan_elegido=$3, planes_vistos=coalesce(planes_vistos, $3) WHERE token=$1', [token, ev.plan, ahora]);
  }
  const r = esProspecto(c) ? await (await import('../mes/venta.js')).alEvento(c, ev, { ahora }).catch((e) => { console.error('[calendario] prospecto', e.message); return {}; }) : {};
  return ev.tipo === 'plan' ? { ok: true, pago: r.pago || (o.dia || planDe(ev.plan).meses === 1 ? c.ligas_pago?.[ev.plan] : null) || null } : { ok: true };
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

const quienEs = async (c) => (await import('../cuentas/index.js')).cuentaDe(c).catch(() => null);
/** ¿Quien mira es del equipo? Por ?eq=1 (solo mira) o por su sesión de operador (además puede corregir). */
async function quienMira(c) {
  const cuenta = await (await import('../cuentas/index.js')).cuentaDe(c).catch(() => null);
  return { operador: Boolean(cuenta?.operador), equipo: Boolean(cuenta?.operador) || c.req.query('eq') === '1' };
}

export function registerCalendarioRoutes(app, wrap, { q = db.q, mira = quienMira, cuentaDe = quienEs, mismoSitio = null, bajar = undefined } = {}) {
  const V = () => import('../mes/venta.js');
  const cabeceras = (c) => { c.header('x-robots-tag', 'noindex, nofollow'); c.header('cache-control', 'no-store'); };
  const cuerpo = (c) => c.req.json().catch(() => mal('JSON inválido'));
  // Las publicaciones tal como las ve quien abre la página: el equipo, las de ahora; el negocio, las de antes mientras no se revisen las que se rehicieron.
  const queVe = async (cal, x, { equipo, sinDia }) => conCambios(equipo || !x?.m ? cal : (await import('../mes/fotos_dueno.js')).comoLoVe(cal, x.m)).filter((p) => !sinDia || p.dia <= 30);
  // El negocio de prueba lo recorre alguien del equipo con su sesión abierta: ahí hace de negocio, salvo en la vista del equipo (?eq=1).
  const quien = async (c, x) => (x?.prueba && c.req.query('eq') !== '1' ? { equipo: false, operador: false } : mira(c));
  const propio = async (c) => (mismoSitio || (await import('../cuentas/salir.js')).mismoSitio)(c);
  registrarOfertasDueno(app, { mismoSitio });
  app.post('/calendario/v1', wrap(async (c) => { autorizar(c); return guardar(await cuerpo(c), { q }); }));
  app.get('/calendario/muestra/:nombre', servirMuestra);
  app.get('/calendario/clientes/:negocio/:nombre', async (c) => (await import('./clientes.js')).servirCliente(c));
  // La muestra enseña también los pasos de la liga única y la revisión de la operadora, para verlos y practicar sin tocar a nadie.
  const muestraDe30 = async (inicio) => { const e = await ejemplo(); const publicaciones = e.publicaciones.filter((p) => p.dia <= 30), agenda = inicio ? (await import('../mes/horarios.js')).agendar(publicaciones, inicio, { familia: 'cafeteria' }) : null; return { ...e, flotante: true, inicio, agenda, publicaciones: conCambios({ ...e, publicaciones }) }; };
  // ?ver=despues: la misma página al día siguiente, ya sin el descuento.
  app.get('/calendario/ejemplo/plan', async (c) => { cabeceras(c); const o = oferta(c.req.query('ver') === 'despues' ? { desde: Date.now() - 86400e3 } : {}); return c.html(paginaPlan(await muestraDe30(null), o.planes, { oferta: o, dominio: 'cafeluna.com', enlaces: [['/calendario/ejemplo?ver=elegida', 'Ver mis publicaciones']] })); });
  app.get('/calendario/:token', wrap(async (c) => {
    const t = c.req.param('token'), ver = t === 'ejemplo' ? c.req.query('ver') : null;
    if (ver === 'elegida') { cabeceras(c); return c.html(paginaCalendario(await muestraDe30(fechaLocal(new Date())), PLANES, { rec: { paso: 'publicaciones', sigue: { url: '/calendario/ejemplo/plan', boton: 'Elegir mi dominio' } } })); }
    if (ver === 'revisar') { cabeceras(c); const m = await muestraDe30(null); return c.html(paginaCalendario(m, PLANES, { equipo: true, operador: true, espera: true, revisa: { faltan: m.publicaciones.map((p) => p.dia) } })); }
    if (ver === 'fotos') { cabeceras(c); const m = await muestraDe30(fechaLocal(new Date())), F = await import('../mes/fotos_dueno.js'); return c.html(paginaCalendario(m, PLANES, { rec: { paso: 'publicaciones', sigue: { url: '/calendario/ejemplo/plan', boton: 'Elegir mi dominio' } }, fotos: { estado: 'pedir', liga: '/calendario/ejemplo/fotos', texto: F.textoVentana({ usadas: 6 }), repiten: m.publicaciones.map((p) => p.dia) } })); }
    const cal = t === 'ejemplo' ? await ejemplo() : await leer(t, { q });
    c.header('x-robots-tag', 'noindex, nofollow');
    c.header('cache-control', 'no-cache');
    if (!cal) return c.html(paginaNoEsta(), 404);
    const K = await import('./clientes.js');
    if (K.esCliente(cal)) { const { equipo } = await mira(c), P = await import('./publicar_clientes.js'); return c.html(paginaCalendario({ ...cal, publicaciones: P.comoVan(cal) }, [], { equipo, cliente: true, soloAprobar: true, resumen: equipo ? { ...K.resumen(cal), sale: await P.estado(cal, { q }).catch((e) => { console.error('[clientes] estado', e.message); return null; }) } : null })); }
    const x = esProspecto(cal) ? await (await V()).contexto(cal).catch((e) => { console.error('[calendario] contexto', e.message); return null; }) : null;
    const { equipo, operador } = t === 'ejemplo' ? {} : await quien(c, x);
    const adelanto = enAdelanto(cal);
    // El negocio no las ve hasta que la operadora las revisó (mes/revision.js).
    const R = await import('../mes/revision.js'), espera = Boolean(x?.m) && !R.visible(x.n, x.m);
    if ((adelanto || espera) && !equipo) return c.html(paginaAviso(...AVISO_ADELANTO));
    // Con pocas fotos se le dice en la ventana de cada una y ahí agrega más (mes/fotos_dueno.js, interruptor 'pedir_fotos'). Las que se rehicieron con las que mandó las
    // revisa primero la operadora; mientras, él ve las de antes.
    const F = await import('../mes/fotos_dueno.js'), nuevas = espera || adelanto || !x?.m ? [] : F.enEspera(x.m);
    const revisa = operador && !adelanto && (espera || nuevas.length) ? { faltan: (await R.porRevisar(cal)).filter((d) => espera || nuevas.includes(d)), notas: await R.notas(cal), rehechas: nuevas.length } : null;
    const fotos = x && !equipo && !adelanto && !espera ? await F.paraCalendario(cal, x).catch((e) => { console.error('[calendario] fotos', e.message); return null; }) : null;
    // Quien las ve antes de elegir su página las ve por número: sus fechas cuentan desde ese día (mes/fechas.js), aunque su mes sea de los que nacieron con fechas de enero.
    const rec = await (await V()).enLiga(cal, x), sinDia = !equipo && rec?.paso === 'pagina' ? { flotante: true, inicio: null, agenda: null } : null;
    const o = x ? (await V()).ofertaDe(x.n) : oferta({ desde: cal.planes_vistos });
    const red = x?.pagado ? redUnica(x.n) : null; // paga una sola red: cada publicación dice solo esa
    return c.html(paginaCalendario({ ...cal, ...sinDia, publicaciones: (await queVe(cal, x, { equipo, sinDia })).map((p) => (red ? { ...p, redes: [red] } : p)) }, o.planes, { oferta: o, fotos, guarda: delAnuncio(x?.n), equipo, adelanto, operador: operador && Boolean(x) && !adelanto, cliente: Boolean(x?.pagado), prueba: Boolean(x?.prueba) && !equipo, rec, revisa, espera, haciendo: operador && x ? await R.haciendo(cal) : [], tendencias: equipo && x ? await R.tendencias(cal) : {}, ofertas: operador && x ? await (await import('../mes/ofertas_confirmar.js')).porConfirmar(x.n).catch((e) => { console.error('[calendario] ofertas', e.message); return null; }) : null }));
  }));
  // Se baja lo mismo que se ve, y solo cuando se puede ver. Del navegador llega el día, nunca una dirección.
  app.get('/calendario/:token/descargar/:dia', wrap(async (c) => {
    cabeceras(c);
    const cal = await leer(c.req.param('token'), { q }), x = esProspecto(cal) ? await (await V()).contexto(cal).catch((e) => { console.error('[calendario] contexto', e.message); return false; }) : null;
    if (x === false) return c.html(paginaNoBajo(cal), 502);
    if (!delAnuncio(x?.n)) return c.html(paginaNoEsta(), 404);
    const { equipo } = await quien(c, x), espera = Boolean(x.m) && !(await import('../mes/revision.js')).visible(x.n, x.m);
    if ((enAdelanto(cal) || espera) && !equipo) return c.html(paginaAviso(...AVISO_ADELANTO), 409);
    const sinDia = !equipo && (await (await V()).enLiga(cal, x))?.paso === 'pagina', dia = c.req.param('dia');
    const p = /^\d{1,2}$/.test(dia) && (await queVe(cal, x, { equipo, sinDia })).find((y) => y.dia === Number(dia) && !y.adelanto);
    if (!p) return c.html(paginaNoEsta(), 404);
    try {
      const r = await traer(p, { negocio: cal.negocio, rango: c.req.header('range'), solo: c.req.raw.method === 'HEAD' ? 'cabeceras' : null, bajar });
      return c.body(r.cuerpo, r.status, r.cabeceras);
    } catch (e) {
      console.error('[calendario] descargar', x.n.folio, p.dia, e.message);
      return c.html(paginaNoBajo(cal, { yaNo: e.status === 404, equipo }), e.status || 502);
    }
  }));
  // Lo que pregunta la página del equipo mientras se regenera un video.
  app.get('/calendario/:token/avance', wrap(async (c) => {
    cabeceras(c);
    const cal = await leer(c.req.param('token'), { q }), x = esProspecto(cal) ? await (await V()).contexto(cal) : null;
    if (!x || !(await quien(c, x)).operador) throw new HttpError(404, 'No existe ese calendario');
    const R = await import('../mes/revision.js'), haciendo = await R.haciendo(cal), faltan = await R.porRevisar(cal), notas = await R.notas(cal);
    return { publicaciones: conCambios(cal).map((p) => ({ dia: p.dia, video: p.video, imagen: p.imagen, texto: p.texto, decision: p.decision, nota: p.nota, haciendo: haciendo.includes(p.dia), bien: !faltan.includes(p.dia), fijate: notas[p.dia] || null })) };
  }));
  app.post('/calendario/:token/evento', wrap(async (c) => {
    const ev = await cuerpo(c), t = c.req.param('token');
    if (t === 'ejemplo') return { ok: true, ejemplo: true };
    // Alguien del equipo no arranca el día de un negocio ni cuenta como su visita, aunque la página que tiene abierta lo mande.
    const cal = await leer(t, { q }), x = esProspecto(cal) ? await (await V()).contexto(cal).catch(() => null) : null;
    if (cal && (await quien(c, x)).equipo) return { ok: true };
    // Con cualquier visita: puede pagar con la liga de WhatsApp sin volver a ver aquí los planes.
    if (x?.n && ['abierto', 'dia', 'planes', 'plan'].includes(ev?.tipo)) await import('../prospectos/anuncio_meta.js').then((m) => m.anotarNavegador(x.n, c.req.header('user-agent'))).catch((e) => console.error('[anuncio meta] navegador', e.message));
    return anotar(t, ev, { q });
  }));
  // Aprobar, rechazar, pedir un cambio o corregir el texto: el cliente cuando ya tiene su plan; el equipo, con su sesión, solo
  // corrige el texto o manda hacer otro video. Aprobar es siempre del cliente.
  app.post('/calendario/:token/decidir', wrap(async (c) => {
    const t = c.req.param('token'), d = await cuerpo(c), cal = await leer(t, { q });
    if ((await import('./clientes.js')).esCliente(cal)) {
      if ((await mira(c)).equipo) throw new HttpError(403, 'Aprobar sus publicaciones le toca al negocio.');
      return { ok: true, decisiones: Object.fromEntries(Object.entries(await decidir(t, d, { q })).map(([k, { estado, texto, nota }]) => [k, { estado, texto, nota }])) };
    }
    if (!cal || !esProspecto(cal)) throw new HttpError(404, 'No existe ese calendario');
    if (enAdelanto(cal)) throw new HttpError(409, 'Todavía se están haciendo los videos de este calendario.');
    const x = await (await V()).contexto(cal), { operador } = await quien(c, x);
    if (operador) {
      if (!(await propio(c))) throw new HttpError(403, 'Solicitud no válida.');
      if (d.que === 'rehacer') return (await import('../mes/generar.js')).rehacer(cal, Number(d.dia), String(d.nota || '')).then((r) => ({ ok: true, ...r }));
      const R = await import('../mes/revision.js'), yo = await cuentaDe(c), por = yo?.email || null;
      if (['bien', 'texto'].includes(d.que) && (await R.haciendo(cal)).includes(Number(d.dia))) throw new HttpError(409, 'Su video se está regenerando. Espera a que esté.');
      if (d.que === 'bien') return { ok: true, ...(await R.marcar(cal, d.dia, { por })) };
      if (d.que === 'revisadas') {
        const r = await R.aprobar(cal, { por });
        // Quien las aprueba se queda con el negocio si nadie lo tenía (prospectos/asignacion.js).
        if (yo && !x.n.prueba) await (await import('../prospectos/asignacion.js')).tomar(x.n, yo, { aprueba: true }).catch((e) => console.error('[calendario] asignar', x.n.folio, e.message));
        return r;
      }
      if (d.que !== 'texto') throw new HttpError(403, 'Aprobar sus publicaciones le toca al negocio.');
    } else if (!x?.pagado) throw new HttpError(403, 'Todavía no se puede.');
    // Si decide sobre una que se rehizo y la operadora no ha revisado, vale la que él está viendo.
    if (!operador && x.m) await (await import('../mes/fotos_dueno.js')).quedarse(cal, x.m, d.dia === 'todas' ? cal.publicaciones.map((p) => p.dia).filter((k) => !cal.decisiones?.[k]?.estado) : [Number(d.dia)]);
    const decisiones = await decidir(t, d, { q, por: operador ? 'equipo' : 'cliente' });
    // Ya con sus redes conectadas, la primera que aprueba sale en ese momento (con el interruptor 'publicar_mes').
    if (!operador && d.que === 'aprobar' && x.n.redes_conectadas_en) (await import('../mes/publicar.js')).publicarPrimera(x.n).catch((e) => console.error('[calendario] primera', x.n.folio, e.message));
    if (!operador && d.que === 'cambio') await (await V()).alPedirCambio(cal, x, d).catch((e) => console.error('[calendario] aviso de cambio', e.message));
    return { ok: true, decisiones };
  }));
  // Pago de los planes de un prospecto. Los demás calendarios siguen a la ruta que siga (o al 404).
  const prospecto = (hacer) => async (c, next) => {
    cabeceras(c);
    const cal = await leer(c.req.param('token'), { q }).catch(() => null);
    if (!esProspecto(cal)) return next();
    if (enAdelanto(cal)) return c.html(paginaAviso(...AVISO_ADELANTO), 409);
    const y = await (await V()).contexto(cal).catch(() => null);
    if (y?.m && !(await import('../mes/revision.js')).visible(y.n, y.m)) return c.html(paginaAviso(...AVISO_ADELANTO), 409);
    try { return await hacer(c, cal, await V()) || c.html(paginaNoEsta(), 404); } catch (e) {
      console.error('[calendario]', c.req.path.replace(/[\w-]{22}/, '…'), e.message);
      return c.html(paginaAviso('No pudimos abrir esta página', 'No se hizo ningún cargo. Vuelve a intentarlo en unos minutos.'), 502);
    }
  };
  const ir = (c, r) => (r?.url ? c.redirect(r.url, 303) : r?.aviso ? c.html(paginaAviso(...r.aviso), 409) : null);
  // El paso de los planes, para los que van en la liga única. Los demás los tienen en su calendario.
  app.get('/calendario/:token/plan', prospecto(async (c, cal, v) => {
    const x = await v.contexto(cal);
    if (!x) return null;
    if (x.pagado) return c.redirect(`/calendario/${cal.token}/listo`, 303);
    // Sin haber elegido página todavía no hay plan que enseñarle.
    const { equipo } = await quien(c, x), rec = await v.enLiga(cal, x);
    if (!equipo && rec?.paso === 'pagina') return c.redirect(rec.sigue.url, 303);
    const p = await v.pasoPlan(cal, x);
    return p ? c.html(paginaPlan(cal, p.oferta.planes, { ...p, equipo, prueba: x.prueba })) : c.redirect(`/calendario/${cal.token}#planes`, 303);
  }));
  app.get('/calendario/:token/pagar/:plan', prospecto(async (c, cal, v) => {
    if ((await quien(c, await v.contexto(cal))).equipo) return c.html(paginaAviso('Vista del equipo', 'Aquí el negocio pasa a pagar su plan. Desde una cuenta del equipo no se abre el pago.'));
    return ir(c, await v.pagar(cal, c.req.param('plan'), { visto: c.req.query('t') || null }));
  }));
  // Solo en el negocio de prueba: verlo como si ya hubiera pasado la medianoche, y regresar.
  app.post('/calendario/:token/dia', prospecto(async (c, cal, v) => ir(c, await v.moverDia(cal, (await c.req.parseBody()).a))));
  app.get('/calendario/:token/pago-prueba/:plan', prospecto(async (c, cal, v) => {
    const x = await v.contexto(cal), plan = x && v.ofertaDe(x.n).planDe(c.req.param('plan'));
    if (!x?.prueba || !plan) return null;
    return coincide(plan, c.req.query('t')) ? c.html(paginaPagoPrueba(cal, plan, v.volverDe(x.n, cal))) : c.redirect(recarga(v.volverDe(x.n, cal)), 303);
  }));
  app.post('/calendario/:token/pago-prueba/:plan', prospecto(async (c, cal, v) => ir(c, await v.pagarPrueba(cal, c.req.param('plan'), { visto: c.req.query('t') || null }))));
  app.get('/calendario/:token/listo', prospecto(async (c, cal, v) => {
    const x = await v.contexto(cal);
    return x ? c.html(paginaListo(cal, await v.pasos(cal, x))) : null;
  }));
  // El dueño manda más fotos (mes/fotos_dueno.js).
  app.get('/calendario/ejemplo/fotos', async (c) => { cabeceras(c); return c.html(paginaFotos(await ejemplo(), { usadas: 6, pide: (await import('../mes/fotos_dueno.js')).PIDE, estado: 'pedir', que: 'tus platillos, tu local y tu equipo' })); });
  app.post('/calendario/ejemplo/fotos', async (c) => c.json({ error: 'Esta es una muestra: aquí no se guarda nada.' }, 409));
  app.get('/calendario/:token/fotos', prospecto(async (c, cal) => {
    const F = await import('../mes/fotos_dueno.js'), a = await F.abrir(cal);
    return a && c.html(paginaFotos(cal, { usadas: a.usadas, pide: F.PIDE, estado: a.info?.estado || 'pedir', que: a.que, prueba: a.x.prueba }));
  }));
  app.post('/calendario/:token/fotos', prospecto(async (c, cal) => {
    const F = await import('../mes/fotos_dueno.js'), a = await F.abrir(cal), json = /json/.test(c.req.header('accept') || '');
    if (!a) return json ? c.json({ error: 'Esta liga ya no recibe fotos.' }, 404) : null;
    if (Number(c.req.header('content-length')) > (json ? 1 : 12) * F.MAX_MB * 1024 * 1024 + 65536) return json ? c.json({ error: `Esa foto pesa más de ${F.MAX_MB} MB. Prueba con otra.` }, 413) : c.html(paginaAviso('Pesan demasiado', 'Manda menos fotos a la vez.'), 413);
    const l = [(await c.req.parseBody({ all: true })).foto].flat().filter((f) => f && typeof f !== 'string' && f.size).slice(0, json ? 1 : 20), van = [], error = [];
    if (!l.length) error.push('No llegó ninguna foto. Vuelve a escogerla.');
    for (const f of l) try { van.push(await F.recibir(a.x.n, a.x.m.id, Buffer.from(await f.arrayBuffer()))); } catch (e) { if (!e.amable) console.error('[fotos dueño] recibir', a.x.n.folio, e.message); error.push(e.amable ? e.message : 'No se pudo guardar. Vuelve a intentarlo.'); if (json) return c.json({ error: error[0] }, e.status || 500); }
    if (json) return van.length ? c.json({ ok: true, recibidas: van.at(-1).recibidas }) : c.json({ error: error[0] }, 400);
    return c.html(paginaAviso(van.length ? '¡Gracias! Ya tenemos tus fotos' : 'No se pudo', van.length ? 'Vamos a rehacer algunas de tus publicaciones con ellas y las vas a ver en tu calendario.' : error[0]), van.length ? 200 : 400);
  }));
  app.post('/calendario/:token/simular', prospecto(async (c, cal, v) => ir(c, await v.simularDia(cal))));
  app.get('/calendario/:token/redes', prospecto(async (c, cal, v) => ir(c, await v.ligaRedesDe(cal))));
}
