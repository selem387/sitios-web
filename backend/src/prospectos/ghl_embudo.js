// Embudo de venta de páginas en GoHighLevel (12-dic-2026, Sebastián: "que el equipo de Intiviso lo vea ahí").
// La fuente principal sigue siendo la base de prospección (arranque.js); esto solo lo refleja en GHL, subcuenta de
// GHL_LOCATION_ID_PROSPECTOS, con el token GHL_PIT_PROSPECTOS.
// - Cada prospecto al que ya se le escribió por WhatsApp es un contacto SIN teléfono ni correo: así ningún workflow de
//   GHL puede mandarle nada. Su WhatsApp y la liga de sus propuestas van en una nota del contacto.
// - Etiquetas: prospecto-pagina + pagina-enviada | pagina-abrio | pagina-respondio | pagina-pago.
// - Oportunidad en el pipeline "Venta de páginas web" (PROSPECCION_GHL_PIPELINE) si existe; la etapa se elige por el
//   nombre (envi…, abri…, respond…, pag…/ganad…) y solo avanza. Si no existe, se crea solo con sus 4 etapas
//   (POST /opportunities/pipelines, Version v3, permiso pipelines.create); si el token no tiene ese permiso, solo etiquetas.
// - Se concilia cada 5 minutos y al momento de cada evento. Apagar: ajuste ghl_embudo = false o PROSPECCION_GHL_EMBUDO=0.
import cron from 'node-cron';
import * as pdb from './db.js';
import { SQL_ETAPAS, etapaDe, ligaDe, ajuste, ponerAjuste, migrarArranque } from './arranque.js';

const GHL = 'https://services.leadconnectorhq.com';
// Destino: la subcuenta de Intiviso si están GHL_PIT_INTIVISO y GHL_LOCATION_ID_INTIVISO (13-dic, Sebastián eligió que el
// equipo de Intiviso lo vea en su propio GHL); si no, la subcuenta timewins.ai de prospección.
const INTIVISO = () => Boolean(process.env.GHL_PIT_INTIVISO && process.env.GHL_LOCATION_ID_INTIVISO);
const PIT = () => (INTIVISO() ? process.env.GHL_PIT_INTIVISO : process.env.GHL_PIT_PROSPECTOS) || '';
const LOC = () => (INTIVISO() ? process.env.GHL_LOCATION_ID_INTIVISO : process.env.GHL_LOCATION_ID_PROSPECTOS) || '';
export const destino = () => (INTIVISO() ? 'intiviso' : 'timewins.ai');
export const ETAPAS = ['enviada', 'abrio', 'respondio', 'pago'];
const NOMBRES = { enviada: 'Propuesta enviada', abrio: 'Abrió la propuesta', respondio: 'Respondió', pago: 'Pagó' };
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export async function activo() {
  if (!PIT() || !LOC() || process.env.PROSPECCION_GHL_EMBUDO === '0') return false;
  return (await ajuste('ghl_embudo', true)) !== false;
}

async function api(method, ruta, body, version = '2021-07-28') {
  const r = await fetch(`${GHL}${ruta}`, { method, headers: { Authorization: `Bearer ${PIT()}`, Version: version, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GHL ${method} ${ruta.split('?')[0]} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}

/** Etapa del pipeline por su nombre. */
export function etapaPorNombre(nombre) {
  const n = norm(nombre);
  if (/pag|ganad|cerrad|vendid|won/.test(n)) return 'pago';
  if (/respond|contest|interes|platic/.test(n)) return 'respondio';
  if (/abri|vio |visto|abierta/.test(n)) return 'abrio';
  if (/envi|contactad|nuev/.test(n)) return 'enviada';
  return null;
}

/** Pipeline de venta de páginas (con caché de 10 min). → {id, name, etapas: {enviada: stageId, …}} | null */
let cachePipe = { t: 0, v: undefined };
export async function pipeline() {
  if (cachePipe.v !== undefined && Date.now() - cachePipe.t < 600000) return cachePipe.v;
  const j = await api('GET', `/opportunities/pipelines?locationId=${LOC()}`);
  const buscado = norm(process.env.PROSPECCION_GHL_PIPELINE || 'Venta de páginas web');
  const ps = j.pipelines || [];
  const p = ps.find((x) => norm(x.name) === buscado) || ps.find((x) => /pagina/.test(norm(x.name)) && /venta|web|sitio/.test(norm(x.name)));
  let v = null;
  if (!p && !process.env.PROSPECCION_GHL_PIPELINE) {
    const creado = await crearPipeline();
    if (creado) return pipeline();
  }
  if (p) {
    const etapas = {};
    for (const s of p.stages || []) { const e = etapaPorNombre(s.name); if (e && !etapas[e]) etapas[e] = s.id; }
    v = { id: p.id, name: p.name, etapas };
  }
  // Si no está, se vuelve a buscar al minuto (GHL puede tardar en listar uno recién creado).
  cachePipe = { t: v ? Date.now() : Date.now() - 540000, v };
  return v;
}

/** Crea el pipeline "Venta de páginas web" con sus 4 etapas. Si falla, reintenta a la hora. */
export let creacion = null;
export async function crearPipeline({ llamar = api } = {}) {
  if (creacion?.creado) return false; // una sola vez por proceso: evita repetirlo si GHL tarda en listarlo
  if (creacion?.error && Date.now() - creacion.t < 3600000) return false;
  try {
    const j = await llamar('POST', '/opportunities/pipelines', { name: 'Venta de páginas web', locationId: LOC(), showInFunnel: true, showInPieChart: true,
      stages: ETAPAS.map((e, i) => ({ name: NOMBRES[e], position: i + 1, showInFunnel: true, showInPieChart: true })) }, 'v3');
    const id = j.pipeline?.id || j.id || null;
    if (!id) { creacion = { t: Date.now(), error: `GHL respondió sin id: ${JSON.stringify(j).slice(0, 160)}` }; return false; }
    creacion = { t: Date.now(), creado: true, id };
  } catch (err) {
    // Ya existe con ese nombre (otra réplica lo creó): basta con volver a leer.
    if (/PIPELINE_DUPLICATE_NAME/.test(err.message)) creacion = { t: Date.now(), creado: true, ya_existia: true, id: (err.message.match(/"id":"([^"]+)"/) || [])[1] || null };
    else { creacion = { t: Date.now(), error: err.message.slice(0, 200) }; return false; }
  }
  cachePipe = { t: 0, v: undefined };
  return true;
}

let migrado = false;
async function migrar() {
  if (migrado) return;
  await migrarArranque();
  for (const col of ['ghl_contacto text', 'ghl_oportunidad text', 'ghl_etapa text', 'ghl_error text']) await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  // Si cambió la subcuenta destino, los ids guardados son de la otra: se vuelven a crear en la nueva.
  const antes = await ajuste('ghl_embudo_subcuenta', null);
  if (antes !== LOC()) {
    if (antes) await pdb.q('UPDATE prospeccion.negocios SET ghl_contacto = NULL, ghl_oportunidad = NULL, ghl_etapa = NULL, ghl_error = NULL WHERE ghl_contacto IS NOT NULL OR ghl_error IS NOT NULL');
    await ponerAjuste('ghl_embudo_subcuenta', LOC());
  }
  migrado = true;
}

/** Lleva un negocio a su etapa en GHL. f = fila de SQL_ETAPAS; n = negocio (columnas ghl_*). */
export async function sincronizar(f, n, { llamar = api, pipe = null } = {}) {
  const etapa = etapaDe(f);
  let contacto = n.ghl_contacto;
  if (!contacto) {
    const c = await llamar('POST', '/contacts/', { locationId: LOC(), name: f.nombre, companyName: f.nombre, source: 'Venta de páginas (sitios-web)',
      tags: ['prospecto-pagina', `giro-${f.giro || 'otro'}`] });
    contacto = c.contact?.id || c.id;
    if (!contacto) throw new Error('GHL no devolvió el id del contacto');
    await pdb.actualizar(n.id, { ghl_contacto: contacto });
    await llamar('POST', `/contacts/${contacto}/notes`, { body: `Propuestas: ${ligaDe(f)}\nWhatsApp: +${f.destino}\nFolio: ${f.folio}${f.rating ? `\nGoogle: ${f.rating} ⭐, ${f.resenas} reseñas` : ''}` }).catch(() => {});
  }
  const hasta = ETAPAS.indexOf(etapa);
  await llamar('POST', `/contacts/${contacto}/tags`, { tags: ETAPAS.slice(0, hasta + 1).map((e) => `pagina-${e}`) });
  const p = pipe === null ? await pipeline() : pipe;
  let oportunidad = n.ghl_oportunidad;
  if (p) {
    // La etapa más alta que exista en el pipeline sin pasarse de la real.
    const e = ETAPAS.slice(0, hasta + 1).reverse().find((x) => p.etapas[x]);
    if (e) {
      // Valor: lo que paga al mes por sus publicaciones (la página va de regalo desde el 17-dic-2026).
      const { mensualDe } = await import('./oferta.js');
      const cuerpo = { pipelineStageId: p.etapas[e], status: etapa === 'pago' ? 'won' : 'open', monetaryValue: mensualDe(n.frecuencia, n.redes_pago) };
      if (!oportunidad) {
        const o = await llamar('POST', '/opportunities/', { ...cuerpo, pipelineId: p.id, locationId: LOC(), name: `Página web · ${f.nombre}`, contactId: contacto });
        oportunidad = o.opportunity?.id || o.id || null;
      } else await llamar('PUT', `/opportunities/${oportunidad}`, cuerpo);
    }
  }
  await pdb.actualizar(n.id, { ghl_oportunidad: oportunidad || null, ghl_etapa: etapa, ghl_error: null });
  return etapa;
}

let ultimo = null;
/** Concilia todos (o uno): sincroniza los que en GHL no están en su etapa actual. */
export async function conciliar({ id = null } = {}) {
  if (!(await activo())) return { apagado: true };
  await migrar();
  // Los que llegaron por el anuncio tienen su propio pipeline (anuncio_ghl.js, 31-dic-2026).
  const filas = (await pdb.q(`SELECT e.*, n.ghl_contacto, n.ghl_oportunidad, n.ghl_etapa, n.frecuencia, n.redes_pago FROM (${SQL_ETAPAS}) e JOIN prospeccion.negocios n ON n.id = e.id
    WHERE n.anuncio_en IS NULL ${id ? 'AND e.id = $1' : ''}`, id ? [id] : [])).rows;
  const pipe = await pipeline().catch((err) => { ultimo = { error: err.message, cuando: new Date().toISOString() }; return null; });
  let hechos = 0, errores = 0;
  for (const f of filas) {
    if (f.ghl_etapa === etapaDe(f) && f.ghl_contacto) continue;
    try { await sincronizar(f, f, { pipe }); hechos++; }
    catch (err) { errores++; await pdb.actualizar(f.id, { ghl_error: err.message.slice(0, 300) }).catch(() => {}); ultimo = { error: err.message, cuando: new Date().toISOString() }; }
  }
  return { revisados: filas.length, hechos, errores };
}

let cola = Promise.resolve();
export function sincronizarUno(id) {
  cola = cola.then(() => conciliar({ id })).catch((err) => console.error('[ghl embudo]', err.message));
  return cola;
}

export function programarGhl() {
  cron.schedule('*/5 * * * *', () => { cola = cola.then(() => conciliar()).catch((err) => console.error('[ghl embudo]', err.message)); });
}

/** Para la página de estado: sin nombres de prospectos. */
export async function estadoGhl() {
  const out = { activo: await activo().catch(() => false), destino: destino(), token: Boolean(PIT()), subcuenta: Boolean(LOC()) };
  if (!out.token || !out.subcuenta) return out;
  try { const p = await pipeline(); out.pipeline = p ? { nombre: p.name, etapas: Object.keys(p.etapas) } : null; }
  catch (err) { out.pipeline_error = err.message.slice(0, 200); }
  if (creacion) out.creacion_pipeline = creacion.error ? { error: creacion.error } : { creado: true, ya_existia: Boolean(creacion.ya_existia), con_id: Boolean(creacion.id) };
  if (!out.pipeline) out.falta = `${creacion?.error ? 'GHL no dejó crearlo (¿falta el permiso pipelines.create en el token?). ' : ''}Crear en GHL el pipeline "Venta de páginas web" con etapas: ${ETAPAS.map((e) => NOMBRES[e]).join(', ')}. Mientras, solo van etiquetas.`;
  try {
    const w = await api('GET', `/workflows/?locationId=${LOC()}`);
    out.workflows = (w.workflows || []).map((x) => ({ nombre: x.name, estado: x.status }));
  } catch (err) { out.workflows_error = err.message.slice(0, 200); }
  try {
    await migrar();
    out.conteo = (await pdb.q(`SELECT count(*) FILTER (WHERE ghl_contacto IS NOT NULL)::int contactos, count(*) FILTER (WHERE ghl_error IS NOT NULL)::int con_error,
      count(*) FILTER (WHERE ghl_oportunidad IS NOT NULL)::int oportunidades FROM prospeccion.negocios`)).rows[0];
  } catch {}
  out.ultimo_error = ultimo;
  return out;
}
