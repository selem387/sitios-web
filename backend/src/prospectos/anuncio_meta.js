// Avisarle a Meta cómo va el anuncio (2-ene-2027, Sebastián: "debes activar el uso de la Conversion API para poder informarle a Meta de cómo está funcionando la campaña").
// - Tres avisos, cada uno una sola vez por negocio, y solo de quien tocó un anuncio nuestro:
//     Confirmó su negocio  LeadSubmitted  pasó en la plática: action_source business_messaging, con el WhatsApp de la empresa y el toque (ctwa_clid)
//     Vio los planes       ViewContent    pasó en su calendario: action_source website
//     Pagó                 Purchase       pasó en la página de pago: action_source website, con lo que de verdad cobró Stripe y su moneda
//   Por qué dos formas: Meta pide que por mensajería vaya solo lo que pasa dentro del chat, y que lo de una página vaya como de sitio web
//   (developers.facebook.com/documentation/ads-commerce/conversions-api/business-messaging, leído el 2-ene-2027). El de sitio web exige el navegador y la dirección de la página.
// - Nada más sale: ni nombre, ni teléfono, ni correo, ni mensajes, ni fotos. La dirección va sin la clave de su calendario.
// - Cada aviso se aparta en la base antes de mandarse. Si Meta no contestó, pudo llegar. En mensajería no quita repetidos: ese queda "sin confirmar" y no se repite. Los de
//   sitio web los reconoce por su event_id durante 48 horas: esos se vuelven a mandar, iguales, mientras tanto. Lo que no salió de aquí y un "no" claro, también.
// - No cuentan los celulares de prueba, los ensayos, el negocio de prueba, los de una agencia, quien ya era cliente ni un pago simulado. Meta no acepta nada de hace más de 7 días.
// - Interruptor 'anuncio_meta' (automaticos.js): nace APAGADO. Encendido tampoco sale nada sin META_CAPI_TOKEN, META_CAPI_DATASET y META_CAPI_WABA en el servidor.
// - Lo gastado por anuncio se lee (nunca se cambia) con la misma llave y META_ADS_CUENTA, para saber cuánto costó cada paso.
import * as pdb from './db.js';
import { config } from '../config.js';
import { encendido } from './automaticos.js';
import { conCandado } from './anuncio_ghl.js';
import { diaDe, losDelAnuncio } from './anuncio_etapas.js';

const GRAPH = () => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v27.0'}`, soloNumero = (x) => (/^\d{5,}$/.test(String(x || '').replace(/^act_/, '')) ? String(x).replace(/^act_/, '') : '');
const LLAVE = () => process.env.META_CAPI_TOKEN || '', DATOS = () => soloNumero(process.env.META_CAPI_DATASET), WABA = () => soloNumero(process.env.META_CAPI_WABA), CUENTA = () => soloNumero(process.env.META_ADS_CUENTA);
/** Lo que falta poner en el servidor, por su nombre. */
export const faltan = () => [['META_CAPI_TOKEN', LLAVE()], ['META_CAPI_DATASET', DATOS()], ['META_CAPI_WABA', WABA()]].filter(([, v]) => !v).map(([k]) => k);
export const AVISOS = { confirmo: 'LeadSubmitted', planes: 'ViewContent', pago: 'Purchase' };
const DIA = 864e5;
/** Un poco menos que los 7 días de Meta, para que no caduque en el camino. */
export const VENCE_MS = 6.9 * DIA;
export const POR_VUELTA = 40;

let listo = null;
export function migrarMeta() {
  const crear = async () => {
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncio_meta (
      negocio_id  int NOT NULL,
      aviso       text NOT NULL,                     -- confirmo | planes | pago
      clic        text NOT NULL,
      estado      text NOT NULL,                     -- enviando | enviado | rechazado | pendiente | sin_confirmar
      ocurrio     timestamptz NOT NULL,
      monto       numeric,
      moneda      text,
      intentos    int NOT NULL DEFAULT 1,
      espera      timestamptz,                       -- rechazado o pendiente: no se intenta antes de esto
      dudoso_desde timestamptz,                      -- el primer intento que pudo llegar
      error       text,
      creado      timestamptz NOT NULL DEFAULT now(),
      actualizado timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (negocio_id, aviso), UNIQUE (clic, aviso))`);
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncio_pagos (
      sesion     text PRIMARY KEY,
      negocio_id int NOT NULL,
      monto      numeric NOT NULL,                   -- lo que cobró Stripe, no el precio de la lista
      moneda     text NOT NULL,
      pagado_en  timestamptz NOT NULL)`);
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncio_navegador (
      negocio_id  int PRIMARY KEY,
      navegador   text NOT NULL,                     -- Meta lo exige en lo que pasa en una página
      actualizado timestamptz NOT NULL DEFAULT now())`);
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncio_costos (
      anuncio text NOT NULL, dia date NOT NULL, nombre text, gasto numeric NOT NULL, moneda text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (anuncio, dia))`);
  };
  // Dos servidores que las crean a la vez: uno falla, y a la segunda ya existen.
  listo ||= crear().catch(crear).catch((e) => { listo = null; throw e; });
  return listo;
}

/* ---------------- Lo que se anota cuando pasa ---------------- */

/** ¿Entró al embudo? No basta anuncio_en: un negocio que ya estaba en la base y tocó el anuncio no lo lleva. */
async function entro(n) {
  if (!n?.id || n.prueba || n.agencia) return false;
  if (n.anuncio_en) return true;
  return (await pdb.q('SELECT 1 FROM prospeccion.anuncios WHERE negocio_id=$1 AND NOT ensayo LIMIT 1', [n.id]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows.length > 0;
}
/** Cobro confirmado por Stripe (vendedora.js). Uno de prueba o de cero pesos no es un pago. */
export async function anotarPago(n, s, ev) {
  if (ev?.livemode !== true || !(Number(s?.amount_total) > 0) || !s.currency || !s.id || !(await entro(n))) return false;
  await migrarMeta();
  return (await pdb.q('INSERT INTO prospeccion.anuncio_pagos (sesion, negocio_id, monto, moneda, pagado_en) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING sesion', [s.id, n.id, Number(s.amount_total) / 100, String(s.currency).toUpperCase(), ev.created ? new Date(ev.created * 1000) : new Date()])).rows.length > 0;
}
/** El negocio, no alguien del equipo, abrió su calendario (calendario/index.js). */
export async function anotarNavegador(n, navegador) {
  const t = String(navegador || '').trim().slice(0, 500);
  if (!t || !(await entro(n))) return false;
  await migrarMeta();
  await pdb.q('INSERT INTO prospeccion.anuncio_navegador (negocio_id, navegador) VALUES ($1,$2) ON CONFLICT (negocio_id) DO UPDATE SET navegador=EXCLUDED.navegador, actualizado=now()', [n.id, t]);
  return true;
}

/* ---------------- Qué se le avisa ---------------- */

/** El último anuncio que tocó antes de eso. */
const clicAntes = (x, en) => x.clics.filter((c) => c.clic && c.tipo !== 'post' && +new Date(c.creado) <= +new Date(en) + 5000).at(-1)?.clic || null;
/** x: uno de losDelAnuncio(). pago: su primer cobro, o null. → [{ aviso, ocurrio, clic, monto?, moneda? }] */
export function avisosDe(x, pago = null) {
  if (!x.negocio_id || x.de_prueba || x.ya_cliente) return [];
  const l = [['confirmo', x.fechas.confirmo], ['planes', x.fechas.planes], ['pago', pago?.pagado_en]].filter(([, en]) => en).map(([aviso, en]) => ({ aviso, ocurrio: new Date(en), clic: clicAntes(x, en) }));
  return l.filter((a) => a.clic).map((a) => (a.aviso === 'pago' ? { ...a, monto: Number(pago.monto), moneda: pago.moneda } : a));
}
/** Exactamente lo que sale. Los campos están contados a propósito: agregar uno es mandarle a Meta algo más de un negocio. */
export function cargaDe(negocioId, a, { navegador = null } = {}) {
  const base = { event_name: AVISOS[a.aviso], event_time: Math.floor(+a.ocurrio / 1000), event_id: `anuncio-${negocioId}-${a.aviso}` };
  if (a.aviso === 'confirmo') return { ...base, action_source: 'business_messaging', messaging_channel: 'whatsapp', user_data: { whatsapp_business_account_id: WABA(), ctwa_clid: a.clic } };
  return { ...base, action_source: 'website', event_source_url: `${config.urlClientes.replace(/^http:/, 'https:')}/calendario`, user_data: { ctwa_clid: a.clic, client_user_agent: navegador },
    custom_data: a.aviso === 'pago' ? { value: a.monto, currency: a.moneda } : { content_name: 'planes' } };
}

/* ---------------- Meta ---------------- */

/** Ni la llave ni el toque de nadie en un error. */
const limpio = (t) => String(t || '').replaceAll(LLAVE() || '\u0000', '(llave)').replace(/\bEAA[\w-]{10,}/g, '(llave)').replace(/[\w-]{40,}/g, '(clave)').slice(0, 300);
/** La conexión ni se abrió: no salió nada. */
const NO_SALIO = ['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'];
/** dudoso: pudo haber llegado. todos: no es culpa de ese aviso (la llave, un permiso, el límite); no sirve seguir. */
export async function graph(metodo, ruta, cuerpo = null, { pedir = fetch } = {}) {
  let r;
  try { r = await pedir(`${GRAPH()}/${ruta}`, { method: metodo, headers: { Authorization: `Bearer ${LLAVE()}`, ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(30000) }); }
  catch (e) { const no = NO_SALIO.includes(e.cause?.code || e.code); throw Object.assign(new Error(`Meta no contestó: ${limpio(e.cause?.code || e.message)}`), { dudoso: !no, noSalio: no, todos: true }); }
  const j = await r.json().catch(() => null);
  if (r.ok && j && !j.error) return j;
  const c = Number(j?.error?.code) || 0;
  throw Object.assign(new Error(`Meta ${r.status}${c ? ` (${c})` : ''}: ${limpio(j?.error?.error_user_msg || j?.error?.message || 'sin explicación')}`), { dudoso: r.ok || r.status >= 500, todos: r.status === 429 || r.status === 401 || r.status === 403 || [4, 10, 17, 102, 190, 200, 613].includes(c) });
}

/** → { apagado } | { faltan } | { ocupado } | { enviados, rechazados, sin_confirmar, parado? } */
export async function avisar({ pedir = fetch, prendido = () => encendido('anuncio_meta'), leer = losDelAnuncio, ahora = new Date() } = {}) {
  if (!(await prendido())) return { apagado: true };
  if (faltan().length) return { faltan: faltan() };
  const l = (await leer()).filter((x) => x.negocio_id);
  return conCandado(async () => {
    await migrarMeta();
    // El servidor se reinició a la mitad de uno: no se sabe si llegó.
    await pdb.q(`UPDATE prospeccion.anuncio_meta SET dudoso_desde=coalesce(dudoso_desde, actualizado), estado=CASE WHEN aviso <> 'confirmo' THEN 'pendiente' ELSE 'sin_confirmar' END, error='el servidor se reinició al mandarlo', actualizado=now() WHERE estado='enviando' AND actualizado < now() - interval '15 minutes'`);
    const ids = l.map((x) => x.negocio_id), out = { enviados: 0, rechazados: 0, pendientes: 0, sin_confirmar: 0 };
    const pagos = new Map((await pdb.q('SELECT DISTINCT ON (negocio_id) * FROM prospeccion.anuncio_pagos WHERE negocio_id = ANY($1) ORDER BY negocio_id, pagado_en', [ids])).rows.map((p) => [p.negocio_id, p]));
    const navega = new Map((await pdb.q('SELECT negocio_id, navegador FROM prospeccion.anuncio_navegador WHERE negocio_id = ANY($1)', [ids])).rows.map((p) => [p.negocio_id, p.navegador]));
    const ya = new Map((await pdb.q('SELECT * FROM prospeccion.anuncio_meta WHERE negocio_id = ANY($1)', [ids])).rows.map((f) => [`${f.negocio_id} ${f.aviso}`, f]));
    let van = 0;
    for (const x of l) for (const a of avisosDe(x, pagos.get(x.negocio_id))) {
      const f = ya.get(`${x.negocio_id} ${a.aviso}`), edad = +ahora - +a.ocurrio;
      if (f && (!['rechazado', 'pendiente'].includes(f.estado) || (f.espera && new Date(f.espera) > ahora))) continue;
      // Uno de sitio web que pudo llegar se repite, igual, solo mientras Meta lo reconoce: 48 horas.
      if (f?.dudoso_desde && +ahora - +new Date(f.dudoso_desde) > 40 * 36e5) { await pdb.q(`UPDATE prospeccion.anuncio_meta SET estado='sin_confirmar', actualizado=now() WHERE negocio_id=$1 AND aviso=$2`, [x.negocio_id, a.aviso]); out.sin_confirmar++; continue; }
      if (edad > VENCE_MS || edad < -60e3) continue;
      if (a.aviso !== 'confirmo' && !navega.get(x.negocio_id)) continue; // sin el navegador Meta lo rechaza
      if (++van > POR_VUELTA) { out.parado = 'los demás van en la que sigue'; return out; }
      // Se aparta antes de mandarlo: otro servidor, u otro negocio con el mismo toque, ya no puede.
      const mio = (await pdb.q(f ? `UPDATE prospeccion.anuncio_meta SET estado='enviando', intentos=intentos+1, ocurrio=$4, monto=$5, moneda=$6, actualizado=now() WHERE negocio_id=$1 AND aviso=$2 AND clic=$3 AND estado = ANY('{rechazado,pendiente}') RETURNING aviso`
        : `INSERT INTO prospeccion.anuncio_meta (negocio_id, aviso, clic, estado, ocurrio, monto, moneda) VALUES ($1,$2,$3,'enviando',$4,$5,$6) ON CONFLICT DO NOTHING RETURNING aviso`, [x.negocio_id, a.aviso, (a.clic = f?.clic || a.clic), a.ocurrio, a.monto ?? null, a.moneda ?? null])).rows.length > 0;
      if (!mio) continue;
      const queda = (estado, error = null, espera = null, duda = false) => pdb.q('UPDATE prospeccion.anuncio_meta SET estado=$3, error=$4, espera=$5, dudoso_desde=coalesce(dudoso_desde, CASE WHEN $6 THEN now() END), actualizado=now() WHERE negocio_id=$1 AND aviso=$2', [x.negocio_id, a.aviso, estado, error, espera, duda]);
      try {
        // El mismo de la primera vez, con su misma hora: así lo reconoce Meta.
        const r = await graph('POST', `${DATOS()}/events`, { data: [cargaDe(x.negocio_id, a, { navegador: navega.get(x.negocio_id) })] }, { pedir });
        if (r.events_received !== 1) throw Object.assign(new Error('Meta no confirmó que lo recibió'), { dudoso: true });
      } catch (e) {
        console.error('[anuncio meta]', a.aviso, x.negocio_id, e.message);
        if (e.dudoso && a.aviso === 'confirmo') { await queda('sin_confirmar', e.message, null, true); out.sin_confirmar++; }
        else if (e.dudoso || e.noSalio) { await queda('pendiente', e.message, new Date(+ahora + 10 * 60e3), Boolean(e.dudoso)); out.pendientes++; }
        else { await queda('rechazado', e.message, new Date(+ahora + (e.todos ? 1 : 6) * 36e5)); out.rechazados++; }
        if (e.todos || e.dudoso) { out.parado = e.message; return out; }
        continue;
      }
      // Fuera del intento: si esto falla, Meta ya lo tiene. Se queda apartado y no se toma por un rechazo.
      await queda('enviado'); out.enviados++;
    }
    return out;
  }, { clave: 'anuncio_meta_candado' });
}

/* ---------------- Cuánto costó ---------------- */

/** La primera vez que se ve un anuncio se trae todo lo suyo, para no repartir el gasto de una semana entre la gente de varias. */
const DIAS_ATRAS = 90, LEIDO = 'anuncio_costos_leido';
/** Lo gastado por anuncio y por día, desde una semana antes de la última lectura (Meta corrige los de atrás). Solo lee, y solo guarda los nuestros. → { anuncios } | { apagado } | { faltan } | { ninguno } */
export async function traerCostos({ pedir = fetch, ahora = new Date(), prendido = async () => (await encendido('anuncio')) || encendido('anuncio_meta') } = {}) {
  if (!(await prendido())) return { apagado: true };
  const no = [['META_CAPI_TOKEN', LLAVE()], ['META_ADS_CUENTA', CUENTA()]].filter(([, v]) => !v).map(([k]) => k);
  if (no.length) return { faltan: no };
  await migrarMeta(); await (await import('./anuncio_clics.js')).migrarClics();
  const suyos = new Set([...Object.keys((await (await import('./anuncio.js')).ajustes()).anuncios), ...(await pdb.q('SELECT DISTINCT anuncio FROM prospeccion.anuncios_clics WHERE anuncio IS NOT NULL AND tipo IS DISTINCT FROM \'post\'')).rows.map((x) => x.anuncio)]);
  if (!suyos.size) return { ninguno: true };
  // Cuándo se leyó completo la última vez y de cuáles: uno que todavía no gasta no tiene renglones.
  let ya = {}; try { ya = JSON.parse((await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [LEIDO])).rows[0]?.valor || '{}'); } catch { /* se lee todo */ }
  const nuevos = !ya.en || [...suyos].some((a) => !(ya.anuncios || []).includes(a));
  const atras = nuevos ? DIAS_ATRAS : Math.min(DIAS_ATRAS, 7 + Math.ceil(Math.max(0, +ahora - Date.parse(ya.en)) / DIA));
  const d = (n) => diaDe(+ahora - n * DIA), van = []; let sigue = null;
  // Todas las páginas antes de guardar: con la mitad, la próxima lectura ya no volvería por lo que faltó.
  for (let i = 0; i === 0 || sigue; i++) {
    if (i >= 60) throw new Error('Meta mandó demasiadas páginas de gasto: no se guardó ninguna');
    const p = new URLSearchParams({ level: 'ad', time_increment: '1', limit: '500', fields: 'ad_id,ad_name,spend,account_currency,date_start', time_range: JSON.stringify({ since: d(atras), until: d(0) }), ...(sigue ? { after: sigue } : {}) });
    const j = await graph('GET', `act_${CUENTA()}/insights?${p}`, null, { pedir });
    van.push(...(j.data || []).filter((x) => suyos.has(String(x.ad_id)) && Number.isFinite(Number(x.spend))));
    sigue = j.paging?.next ? j.paging?.cursors?.after : null;
  }
  for (const x of van) await pdb.q('INSERT INTO prospeccion.anuncio_costos (anuncio, dia, nombre, gasto, moneda) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (anuncio, dia) DO UPDATE SET nombre=EXCLUDED.nombre, gasto=EXCLUDED.gasto, moneda=EXCLUDED.moneda, actualizado=now()', [String(x.ad_id), x.date_start, String(x.ad_name || '').slice(0, 200) || null, Number(x.spend), String(x.account_currency || '')]);
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [LEIDO, JSON.stringify({ en: new Date(ahora).toISOString(), anuncios: [...suyos] })]);
  return { anuncios: new Set(van.map((x) => String(x.ad_id))).size };
}
/** → { [anuncio]: { nombre, gasto, moneda } } de esas fechas */
export async function costos({ desde = null, hasta = null } = {}) {
  await migrarMeta();
  return Object.fromEntries((await pdb.q(`SELECT anuncio, (array_agg(nombre ORDER BY dia DESC))[1] AS nombre, sum(gasto)::float AS gasto, max(moneda) AS moneda FROM prospeccion.anuncio_costos WHERE ($1::text IS NULL OR dia >= $1::date) AND ($2::text IS NULL OR dia <= $2::date) GROUP BY anuncio`, [desde, hasta])).rows.map(({ anuncio, ...x }) => [anuncio, x]));
}
/** Cómo van los avisos, para la página. → { prendido, faltan, por: { enviado: n, … } } */
export async function estadoMeta() {
  await migrarMeta();
  return { prendido: await encendido('anuncio_meta'), faltan: faltan(), pagos_sin_navegador: (await pdb.q('SELECT count(DISTINCT p.negocio_id)::int AS n FROM prospeccion.anuncio_pagos p LEFT JOIN prospeccion.anuncio_navegador v USING (negocio_id) WHERE v.negocio_id IS NULL')).rows[0].n, por: Object.fromEntries((await pdb.q('SELECT estado, count(*)::int AS n FROM prospeccion.anuncio_meta GROUP BY 1')).rows.map((x) => [x.estado, x.n])) };
}

export function iniciar() {
  if (!pdb.activo()) return;
  let va = false; import('./anuncio_clics.js').then((C) => C.migrarClics()).then(migrarMeta).catch((e) => console.error('[anuncio] tabla', e.message));
  const vuelta = async () => {
    if (va) return; va = true;
    try { const r = await avisar(); if (r.enviados || r.rechazados || r.pendientes || r.sin_confirmar) console.log(`[anuncio meta] ${JSON.stringify(r)}`); } catch (e) { console.error('[anuncio meta]', e.message); } finally { va = false; }
  };
  const gasto = () => traerCostos().then((r) => r.anuncios && console.log(`[anuncio meta] gasto leído de ${r.anuncios} anuncios`)).catch((e) => console.error('[anuncio meta] gasto', e.message));
  setTimeout(vuelta, 150000).unref?.(); setInterval(vuelta, 5 * 60e3).unref?.(); setTimeout(gasto, 160000).unref?.(); setInterval(gasto, 36e5).unref?.();
}
