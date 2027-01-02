// El embudo del anuncio en el GoHighLevel de TimeWins (31-dic-2026, Sebastián: verlo en un pipeline). La fuente es nuestra base (anuncio_etapas.js); esto solo la refleja.
// - Siempre la subcuenta de TimeWins (GHL_PIT_PROSPECTOS y GHL_LOCATION_ID_PROSPECTOS), aunque estén las llaves de Intiviso. ghl_embudo.js, que es otra cosa ("Venta de
//   páginas web"), sí se va a la de Intiviso cuando están. Ninguno toca el pipeline ni los ids del otro: lo de aquí vive en prospeccion.anuncio_ghl.
// - Cada negocio es un contacto SIN teléfono ni correo y sin etiquetas: ninguna automatización de GoHighLevel tiene a dónde escribirle. El pipeline es "Anuncio de WhatsApp",
//   con las siete etapas; si no existe se crea. En la oportunidad van dos campos: cuántas publicaciones vio y su grupo de tres.
// - La etapa solo avanza, también si alguien la movió a mano allá. Al pagar queda como ganada. Si alguien borró la oportunidad o la pasó a otro pipeline, ya no se toca.
// - Cada tres minutos y solo lo que cambió. Un turno en la base deja pasar a una réplica a la vez. Si GoHighLevel pide esperar (429), se para y sigue en la
//   siguiente vuelta; si uno falla, ese espera cada vez más y los demás siguen.
// - Interruptor 'anuncio_ghl' (automaticos.js): nace APAGADO. Encendido, tampoco hace nada mientras nadie haya escrito por el anuncio.
import * as pdb from './db.js';
import { encendido } from './automaticos.js';
import { ETAPAS, indiceDe, losDelAnuncio } from './anuncio_etapas.js';

const GHL = 'https://services.leadconnectorhq.com';
export const PIPELINE = 'Anuncio de WhatsApp';
export const CAMPOS = { vio: 'Publicaciones que vio', grupo: 'Publicaciones que vio, por grupo', anuncio: 'Anuncio del que vino' };
const TIPO = { anuncio: 'TEXT' }, NO_SE_SABE = 'No se sabe';
/** Su título y su número en Meta: el título solo se puede repetir. */
export const anuncioDe = (x) => (x.anuncio ? `${x.titulo ? `${String(x.titulo).slice(0, 120)} ` : ''}(${x.anuncio})` : NO_SE_SABE);
/** Cómo se mandan los campos de una oportunidad: cambió de nombre entre versiones y la que no toca se ignora sin avisar. La prueba (anuncio_ghl_prueba.js) dice cuál sirve. */
export const FORMATOS = [{ version: '2021-07-28', nombre: 'field_value' }, { version: 'v3', nombre: 'fieldValue' }];
export const POR_VUELTA = 40, CADA_MS = 3 * 60e3, TOPE_MS = 4 * 60e3;
const PIT = () => process.env.GHL_PIT_PROSPECTOS || '';
export const LOC = () => process.env.GHL_LOCATION_ID_PROSPECTOS || '';
export const hayLlave = () => Boolean(PIT() && LOC());
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Ni la llave ni datos de nadie en un error: puede acabar en el registro. */
export const limpio = (t, n = 200) => String(t || '').replaceAll(PIT() || '\u0000', '(llave)').replace(/pit-[\w-]{8,}/gi, '(llave)').replace(/[^\s"'<>,]+@[^\s"'<>,]+/g, '(correo)').replace(/\+?\d[\d ()-]{7,}\d/g, '(número)').slice(0, n);
/** Llama a GoHighLevel. El límite es de 100 llamadas cada 10 segundos: van de una en una y con una pausa. */
export async function api(metodo, ruta, cuerpo, { version = '2021-07-28', pedir = fetch, pausa = 120 } = {}) {
  if (pausa) await espera(pausa);
  let r;
  try { r = await pedir(`${GHL}${ruta}`, { method: metodo, headers: { Authorization: `Bearer ${PIT()}`, Version: version, 'Content-Type': 'application/json', Accept: 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(30000) }); }
  catch (e) { throw Object.assign(new Error(`GHL ${metodo} ${ruta.split('?')[0].replace(/\/[\w-]{16,}/g, '/…')} sin respuesta: ${limpio(e.message, 80)}`), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`GHL ${metodo} ${ruta.split('?')[0].replace(/\/[\w-]{16,}/g, '/…')} ${r.status}: ${limpio(j.message ? [j.message].flat().join('; ') : JSON.stringify(j))}`), { status: r.status, cuerpo: j });
  return j;
}
/** Con esto no sirve seguir con los demás: sin permiso, o pidió esperar. */
const paraTodo = (e) => [401, 403, 429].includes(e.status);
export const noEsta = (e) => e.status === 404 || (e.status === 400 && /not found|no longer exists|does not exist/i.test(e.message));

/* ---------------- El pipeline y los campos ---------------- */

/** La lista que se pidió. Una respuesta sin ella no quiere decir que no haya nada: con eso se crearía todo otra vez (31-dic-2026). */
export const lista = (j, k) => { if (!Array.isArray(j?.[k])) throw new Error(`GHL contestó sin "${k}"; no se crea nada y se sigue en la próxima vuelta`); return j[k]; };
const leerPipe = (p) => { const s = p.stages || [], por = {}; for (const e of ETAPAS) { const x = s.find((y) => norm(y.name) === norm(e.nombre)); if (x) por[e.clave] = x.id; } return { id: p.id, etapas: por, faltan: ETAPAS.filter((e) => !por[e.clave]).map((e) => e.nombre) }; };
export async function pipeline({ llamar = api, crear = true } = {}) {
  const buscar = async () => lista(await llamar('GET', `/opportunities/pipelines?locationId=${LOC()}`), 'pipelines').find((x) => norm(x.name) === norm(PIPELINE));
  let p = await buscar();
  if (!p && crear) {
    try {
      const j = await llamar('POST', '/opportunities/pipelines', { name: PIPELINE, locationId: LOC(), showInFunnel: true, showInPieChart: true, stages: ETAPAS.map((e, i) => ({ name: e.nombre, position: i + 1, showInFunnel: true, showInPieChart: true })) }, { version: 'v3' });
      p = j.pipeline?.stages ? j.pipeline : j.stages ? j : null; // recién creado, la lista puede tardar en tenerlo
    } catch (e) { if (!/PIPELINE_DUPLICATE_NAME|already exists/i.test(`${e.message} ${JSON.stringify(e.cuerpo || {})}`)) throw e; }
    p ||= await buscar();
    if (!p) throw new Error('GHL no enseña todavía el pipeline recién creado; se sigue en la próxima vuelta');
  }
  return p ? leerPipe(p) : null;
}
/** → { vio: id, grupo: id }. Los que falten se crean, si crear. */
export async function campos({ llamar = api, crear = true } = {}) {
  const ya = lista(await llamar('GET', `/locations/${LOC()}/customFields?model=opportunity`), 'customFields').filter((x) => !x.model || x.model === 'opportunity'), van = {};
  for (const [k, nombre] of Object.entries(CAMPOS)) {
    let x = ya.find((y) => norm(y.name) === norm(nombre));
    if (!x && crear) { const j = await llamar('POST', `/locations/${LOC()}/customFields`, { name: nombre, dataType: TIPO[k] || 'NUMERICAL', model: 'opportunity' }); x = j.customField || j; }
    if (x?.id) van[k] = x.id; else if (crear) throw new Error(`GHL no devolvió el id del campo "${nombre}"`);
  }
  return van;
}
export const conCampos = (ids, x, formato = FORMATOS[0]) => ({ customFields: Object.entries(ids).map(([k, id]) => ({ id, [formato.nombre]: String(x[k]) })) });

/* ---------------- Uno ---------------- */

let listo = null;
export function migrarGhl() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.anuncio_ghl (
      anuncio_id  int PRIMARY KEY,                  -- el primer renglón de ese negocio en prospeccion.anuncios
      subcuenta   text NOT NULL,
      contacto    text,
      oportunidad text,
      nombre      text,
      etapa       text,
      vio         int NOT NULL DEFAULT 0,
      ganada      boolean NOT NULL DEFAULT false,
      quitada     text,                             -- alguien la borró o la movió de pipeline en GHL, o resultó ser otro que ya estaba: no se toca más
      fallos      int NOT NULL DEFAULT 0,
      espera      timestamptz,                      -- falló: no se intenta antes de esto
      error       text,
      anuncio     text,                             -- el que lo trajo, como quedó escrito allá
      creado      timestamptz NOT NULL DEFAULT now(),
      actualizado timestamptz NOT NULL DEFAULT now())`).then(() => pdb.q('ALTER TABLE prospeccion.anuncio_ghl ADD COLUMN IF NOT EXISTS anuncio text')).catch((e) => { listo = null; throw e; });
  return listo;
}
const poner = async (id, x) => { const k = Object.keys(x); return (await pdb.q(`UPDATE prospeccion.anuncio_ghl SET ${k.map((c, i) => `${c}=$${i + 2}`).join(', ')}, actualizado=now() WHERE anuncio_id=$1 RETURNING *`, [id, ...k.map((c) => x[c])])).rows[0]; };
/** Quien todavía no dice su negocio se distingue por su número en nuestra lista; nunca por su celular. */
export const nombreDe = (x) => String(x.nombre || `Sin nombre todavía (${x.id})`).slice(0, 200);
/** Lo que debe decir GHL, contando lo que ya dice: ni la etapa ni las vistas bajan. → null si ya está */
export function queFalta(x, f = null) {
  const etapa = ETAPAS[Math.max(x.indice, f?.etapa ? indiceDe(f.etapa) : 0)].clave, vio = Math.max(x.vio, f?.vio || 0), nombre = nombreDe(x), ganada = etapa === 'pago';
  const anuncio = f?.anuncio && f.anuncio !== NO_SE_SABE ? f.anuncio : anuncioDe(x); // el que lo trajo no cambia aunque después toque otro
  if (f?.quitada || (f?.oportunidad && f.etapa === etapa && f.vio === vio && f.nombre === nombre && f.ganada === ganada && f.anuncio === anuncio)) return null;
  return { etapa, vio, grupo: Math.min(30, Math.floor(vio / 3) * 3), nombre, ganada, anuncio };
}
/** Sin correo ni teléfono, GHL exige nombre y apellido (422; senales/ghl.js). */
const suNombre = (t) => ({ firstName: t, lastName: '(anuncio)', name: `${t} (anuncio)`, companyName: t });
async function llevar(x, f, d, { llamar, pipe, ids, formato }) {
  const va = async (metodo, ruta, cuerpo) => llamar(metodo, ruta, cuerpo, { version: formato.version }), titulo = d.nombre;
  let estaba = Boolean(f.contacto);
  if (!f.contacto) {
    const c = await llamar('POST', '/contacts/', { locationId: LOC(), ...suNombre(titulo), source: 'Anuncio de WhatsApp (sitios-web)' }), id = c.contact?.id || c.id;
    if (!id) throw new Error('GHL no devolvió el id del contacto');
    f = await poner(x.id, { contacto: id, nombre: titulo });
  } else if (f.nombre !== titulo) await llamar('PUT', `/contacts/${f.contacto}`, suNombre(titulo));
  const suEtapa = pipe.etapas[d.etapa] || ETAPAS.slice(0, indiceDe(d.etapa) + 1).reverse().map((e) => pipe.etapas[e.clave]).find(Boolean); // si alguien borró esa columna, la anterior que quede
  if (!suEtapa) throw new Error(`el pipeline "${PIPELINE}" ya no tiene sus etapas`);
  const datos = { name: titulo, ...conCampos(ids, d, formato) };
  if (!f.oportunidad && estaba) {
    // El contacto es de otra vuelta: pudo crearse la oportunidad y no llegarnos la respuesta.
    const o = lista(await llamar('GET', `/opportunities/search?location_id=${LOC()}&pipeline_id=${pipe.id}&contact_id=${f.contacto}&status=all&limit=1`), 'opportunities')[0];
    if (o?.id) f = await poner(x.id, { oportunidad: o.id });
  }
  if (!f.oportunidad) {
    const j = await va('POST', '/opportunities/', { ...datos, pipelineId: pipe.id, locationId: LOC(), pipelineStageId: suEtapa, status: d.ganada ? 'won' : 'open', contactId: f.contacto }), id = j.opportunity?.id || j.id;
    if (!id) throw new Error('GHL no devolvió el id de la oportunidad');
    return poner(x.id, { oportunidad: id, nombre: titulo, etapa: d.etapa, vio: d.vio, ganada: d.ganada, anuncio: d.anuncio, fallos: 0, espera: null, error: null });
  }
  // Pudieron moverla allá: se mira antes para no regresarla.
  let o;
  try { o = (await llamar('GET', `/opportunities/${f.oportunidad}`)).opportunity || {}; } catch (e) { if (noEsta(e)) return poner(x.id, { quitada: 'ya no está en GHL', error: null }); throw e; }
  if (!o.pipelineStageId) throw new Error('GHL contestó sin la etapa de la oportunidad; no se mueve'); // sin saber dónde está podría regresarla
  if (o.pipelineId && o.pipelineId !== pipe.id) return poner(x.id, { quitada: 'la pasaron a otro pipeline', error: null });
  const orden = ETAPAS.map((e) => pipe.etapas[e.clave]), adelante = orden.indexOf(suEtapa) > orden.indexOf(o.pipelineStageId);
  await va('PUT', `/opportunities/${f.oportunidad}`, { ...datos, ...(adelante ? { pipelineStageId: suEtapa } : {}), ...(d.ganada && o.status !== 'won' ? { status: 'won' } : {}) });
  return poner(x.id, { nombre: titulo, etapa: d.etapa, vio: d.vio, ganada: d.ganada, anuncio: d.anuncio, fallos: 0, espera: null, error: null });
}

/* ---------------- Todos ---------------- */

/**
 * Una réplica a la vez, y la misma no se encima. Es un renglón con hora de caducar y no un candado de conexión: la base de prospección da cuatro conexiones para todo
 * y una vuelta puede tardar minutos. Si el servidor se cae a la mitad, caduca solo. → lo que dé f, o { ocupado: true }
 */
export async function conCandado(f, { clave = 'anuncio_ghl_candado', ms = 9 * 60e3 } = {}) {
  const ahora = Date.now(), hasta = `${new Date(ahora + ms).toISOString()} ${Math.random().toString(36).slice(2)}`;
  const mio = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now() WHERE prospeccion.config.valor < $3 RETURNING clave`, [clave, hasta, new Date(ahora).toISOString()])).rows.length > 0;
  if (!mio) return { ocupado: true };
  try { return await f(); } finally { await pdb.q('DELETE FROM prospeccion.config WHERE clave=$1 AND valor=$2', [clave, hasta]).catch((e) => console.error('[anuncio ghl] candado', e.message)); }
}
let fijo = { t: 0, v: null };
/** Vuelve a leer el pipeline y los campos en la siguiente vuelta. */
export const olvidar = () => { fijo = { t: 0, v: null }; };
async function delPipeline(llamar) {
  if (fijo.v && fijo.v.loc === LOC() && Date.now() - fijo.t < 10 * 60e3) return fijo.v;
  const pipe = await pipeline({ llamar }), ids = await campos({ llamar });
  if (pipe.faltan.length) console.error(`[anuncio ghl] al pipeline "${PIPELINE}" le faltan etapas: ${pipe.faltan.join(', ')}`);
  const k = Number((await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave='anuncio_ghl_formato'`)).rows[0]?.valor || 0);
  fijo = { t: Date.now(), v: { loc: LOC(), pipe, ids, formato: FORMATOS[k] || FORMATOS[0] } };
  return fijo.v;
}
/** → { apagado } | { nadie } | { ocupado } | { negocios, hechos, errores, parado? } */
export async function conciliar({ llamar = api, prendido = () => encendido('anuncio_ghl'), leer = losDelAnuncio, ahora = new Date() } = {}) {
  if (!hayLlave() || !(await prendido())) return { apagado: true };
  const l = await leer();
  if (!l.length) return { nadie: true };
  return conCandado(async () => {
    await migrarGhl();
    // Otra subcuenta: los ids guardados son de la de antes.
    await pdb.q('DELETE FROM prospeccion.anuncio_ghl WHERE subcuenta <> $1', [LOC()]);
    const F = new Map((await pdb.q('SELECT * FROM prospeccion.anuncio_ghl')).rows.map((f) => [f.anuncio_id, f])), van = [], out = { negocios: l.length, hechos: 0, errores: 0 };
    for (const x of l) { const f = F.get(x.id), d = queFalta(x, f); if (d && !(f?.espera && new Date(f.espera) > ahora)) van.push([x, d]); }
    // Dos celulares que resultaron ser del mismo negocio, o uno que dejó de contar: su tarjeta sobra. No se borra: queda como abandonada.
    const siguen = new Set(l.map((x) => x.id)), sobran = [...F.values()].filter((f) => !siguen.has(f.anuncio_id) && !f.quitada && f.oportunidad && !(f.espera && new Date(f.espera) > ahora));
    if (!van.length && !sobran.length) return out;
    let C;
    try { C = await delPipeline(llamar); } catch (e) { fijo = { t: 0, v: null }; console.error('[anuncio ghl]', e.message); return { ...out, errores: 1, parado: e.message }; }
    const hacer = [...van.map(([x, d]) => [x.id, async () => {
      const f = F.get(x.id) || (await pdb.q('INSERT INTO prospeccion.anuncio_ghl (anuncio_id, subcuenta) VALUES ($1,$2) ON CONFLICT (anuncio_id) DO UPDATE SET subcuenta=EXCLUDED.subcuenta RETURNING *', [x.id, LOC()])).rows[0];
      await llevar(x, f, d, { llamar, ...C });
    }]), ...sobran.map((f) => [f.anuncio_id, async () => { await llamar('PUT', `/opportunities/${f.oportunidad}`, { status: 'abandoned' }).catch((e) => { if (!noEsta(e)) throw e; }); await poner(f.anuncio_id, { quitada: 'es otro que ya estaba, o ya no cuenta', error: null }); }])];
    let seguidos = 0; const fin = Date.now() + TOPE_MS;
    for (const [id, f] of hacer.slice(0, POR_VUELTA)) {
      if (Date.now() > fin) { out.parado = 'se acabó el tiempo de esta vuelta'; break; }
      try { await f(); out.hechos++; seguidos = 0; } catch (e) {
        out.errores++; console.error('[anuncio ghl]', id, e.message);
        if (paraTodo(e)) { if (e.status !== 429) fijo = { t: 0, v: null }; out.parado = e.message; break; } // no es culpa de este negocio: no se le cuenta
        const v = (F.get(id)?.fallos || 0) + 1;
        await poner(id, { fallos: v, espera: new Date(+ahora + Math.min(6 * 60, 3 * 2 ** v) * 60e3), error: limpio(e.message, 300) }).catch(() => {});
        fijo.t = 0; // pudieron borrar una etapa o un campo: se vuelve a leer
        if (++seguidos >= 3) { out.parado = 'tres fallos seguidos'; break; }
      }
    }
    if (hacer.length > POR_VUELTA) out.quedan = hacer.length - POR_VUELTA;
    return out;
  });
}

export function iniciar() {
  if (!pdb.activo()) return;
  let va = false;
  const vuelta = async () => {
    if (va) return; va = true;
    try { const T = await import('./anuncio_ghl_prueba.js'); await T.pedirUnaVez(); await T.comprobar(); const r = await conciliar(); if (r.hechos || r.errores) console.log(`[anuncio ghl] ${JSON.stringify(r)}`); }
    catch (e) { console.error('[anuncio ghl]', e.message); } finally { va = false; }
  };
  setTimeout(vuelta, 130000).unref?.(); setInterval(vuelta, CADA_MS).unref?.();
}
