// Conexión con el publicador de IAprop (servicio aparte en el proyecto Easypanel n8n_iaproptech).
// Decisiones de Sebastián (05-dic-2026):
//  - La base de IAprop es la fuente del inventario; el publicador de IAprop escribe aquí las propiedades del asesor
//    por esta API de servicio (header x-servicio = SERVICIO_IAPROP_CLAVE o, si no existe, ENTREVISTA_API_KEY).
//  - Sincronización en los dos sentidos: lo que el asesor cambia en su panel se avisa a IAprop por webhook firmado
//    (HMAC SHA-256 del cuerpo en X-Sitios-Firma). Lo que llega por esta API NO genera aviso (evita el eco).
//  - En un sitio vinculado, el botón "Publicar en redes" del panel manda la propiedad al publicador de IAprop
//    (todas sus redes con botón de WhatsApp, Marketplace y registro para el bot) en lugar de al publicador de timewins.
// Solo sitios hechos con el creador de sitios, inmobiliarios (brief.negocio.arquetipo = 'inmobiliaria').
//
// Rutas (todas con x-servicio):
//   GET    /servicio/iaprop/v1/sitios?url=<url o dominio>          → busca el sitio (o ?correo=&telefono= del cliente)
//   POST   /servicio/iaprop/v1/sitios/:id/vincular {webhook_url, secreto, cliente_id}
//   DELETE /servicio/iaprop/v1/sitios/:id/vincular
//   GET    /servicio/iaprop/v1/sitios/:id/propiedades              → todas (para importar a IAprop)
//   PUT    /servicio/iaprop/v1/sitios/:id/propiedades/:externo     {datos, imagenes?, clave_bot?}  crear o actualizar
//          clave_bot = la clave con la que el bot de WhatsApp reconoce la propiedad (va en el mensaje del botón); null la quita
//   DELETE /servicio/iaprop/v1/sitios/:id/propiedades/:externo
//   POST   /servicio/iaprop/v1/sitios/:id/propiedades/:pid/externo {externo}  liga una propiedad existente del sitio
import crypto from 'node:crypto';
import { config } from '../config.js';
import * as db from '../entrevista/db.js';
import * as S from './sitios.js';
import * as P from './propiedades.js';

const q = db.q;
// Sin variable propia usa la clave de servicio que ya tiene el backend (ENTREVISTA_API_KEY), para no tocar el entorno.
const claveServicio = () => process.env.SERVICIO_IAPROP_CLAVE || config.entrevistaApiKey || '';
const igual = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };

let migrado = false;
export async function migrarIaprop() {
  if (migrado) return;
  await P.migrarPropiedades();
  await q(`ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS externo text;
CREATE UNIQUE INDEX IF NOT EXISTS propiedades_externo_idx ON propiedades (sitio_id, externo) WHERE externo IS NOT NULL;
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS origen text;`);
  migrado = true;
}

/** Datos de vinculación del sitio con IAprop, o null. */
export const vinculo = (sv) => (sv?.publicador?.iaprop?.webhook_url ? sv.publicador.iaprop : null);

const urlBase = (sv) => (sv.dominio ? `https://${sv.dominio}` : `${config.publicUrl}/s/${sv.slug}`);
export const vistaServicio = (sv, p) => ({ id: p.id, externo: p.externo || null, clave_bot: p.clave_bot || null, slug: p.slug, url: `${urlBase(sv)}/propiedad/${p.slug}`, datos: p.datos, imagenes: p.imagenes || [], vistas: p.vistas, actualizado: p.actualizado });

/** Aviso firmado a IAprop. No lanza: si falla, reintenta 2 veces y lo deja en el log. */
export async function avisar(sv, tipo, cuerpo) {
  const v = vinculo(sv);
  if (!v) return null;
  const texto = JSON.stringify({ tipo, sitio_id: sv.id, cliente_id: v.cliente_id || null, fecha: new Date().toISOString(), ...cuerpo });
  const firma = crypto.createHmac('sha256', v.secreto || '').update(texto).digest('hex');
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(v.webhook_url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-sitios-firma': firma }, body: texto, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      if (r.status < 500) { console.error('[iaprop] aviso rechazado', tipo, r.status, j.error || ''); return null; }
    } catch (x) { if (i === 2) console.error('[iaprop] aviso falló', tipo, x.message); }
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
  return null;
}

/** Aviso sin esperar (para crear, editar, fotos y borrar desde el panel). */
export function avisarPropiedad(sv, tipo, p) {
  if (!vinculo(sv)) return;
  const cuerpo = tipo === 'propiedad.borrada' ? { propiedad: { id: p.id, externo: p.externo || null } } : { propiedad: vistaServicio(sv, p) };
  avisar(sv, tipo, cuerpo).catch(() => {});
}

/** "Publicar en redes" en un sitio vinculado: lo manda a IAprop y responde con lo que dijo el publicador de IAprop. */
export async function publicarViaIaprop(sv, p) {
  if (!(p.imagenes || []).length) throw Object.assign(new Error('Agrega al menos una foto de la propiedad para publicarla.'), { status: 409 });
  const r = await avisar(sv, 'propiedad.publicar', { propiedad: vistaServicio(sv, p) });
  if (!r) throw Object.assign(new Error('No pude enviar la propiedad a publicar. Intenta en unos minutos.'), { status: 502 });
  return { redes: r.redes || ['Facebook', 'Instagram', 'Marketplace'], mensaje: r.mensaje || null, ids: r.ids || [] };
}

/** Busca el sitio a partir de lo que escribió el asesor (dominio, liga completa o liga de vista previa /s/<slug>). */
async function buscarSitio(entrada) {
  const t = String(entrada || '').trim().toLowerCase();
  if (!t) return null;
  const slug = t.match(/\/s\/([a-z0-9-]+)/)?.[1];
  if (slug) return S.porSlug(slug);
  const host = t.replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '');
  if (!host) return null;
  const r = await q(`SELECT id FROM sitios_vivos WHERE lower(regexp_replace(coalesce(dominio,''),'^www\\.','')) = $1 OR lower(coalesce(url_publica,'')) LIKE $2 LIMIT 1`, [host, `%//${host}%`]);
  return r.rows[0] ? S.porId(r.rows[0].id) : null;
}

// Correos gratuitos: su dominio no dice nada del sitio del asesor.
const GRATUITOS = /^(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|me|msn|aol|proton|protonmail|prodigy|gmx|zoho)\./i;
const diez = (t) => String(t || '').replace(/\D/g, '').slice(-10);

/**
 * Sitio inmobiliario de un cliente de IAprop a partir de sus datos de contacto (14-dic-2026): para que el publicador
 * vincule solo los sitios sin esperar el comando /sitio. Cuenta como suyo si el dominio de su correo (no gratuito) es el
 * del sitio, o si su correo o su celular son los del sitio (correo de acceso o contacto del brief). Solo devuelve un
 * sitio si hay exactamente uno.
 */
export async function buscarPorContacto({ correo = '', telefono = '' } = {}) {
  if (!String(correo || '').includes('@') && diez(telefono).length < 10) return null;
  const r = await q(`SELECT s.id, s.dominio, s.admin_email, e.brief->'contacto' AS contacto FROM sitios_vivos s JOIN entrevistas e ON e.id = s.entrevista_id
    WHERE s.estado = 'activo' AND e.brief->'negocio'->>'arquetipo' = 'inmobiliaria'`);
  const id = elegirPorContacto(r.rows, { correo, telefono });
  const coinciden = r.rows.filter((x) => coincideContacto(x, { correo, telefono })).map((x) => x.id);
  console.log(`[iaprop] búsqueda por contacto: ${r.rows.length} sitios inmobiliarios activos, coinciden [${coinciden.join(', ')}], elegido ${id ?? 'ninguno'}`);
  return id ? S.porId(id) : null;
}

/**
 * De los sitios que coinciden con el contacto, el que es claramente suyo: primero el que tiene el dominio de su correo
 * (si hay una copia de prueba con el mismo correo, gana el que ya tiene su dominio), luego el único con dominio propio,
 * luego el único que coincide. Si sigue habiendo empate, ninguno. Pura.
 */
export function elegirPorContacto(filas, contacto) {
  const ok = filas.filter((x) => coincideContacto(x, contacto));
  const c = String(contacto?.correo || '').trim().toLowerCase();
  const dom = c.includes('@') && !GRATUITOS.test(c.split('@')[1]) ? c.split('@')[1] : '';
  const limpio = (x) => String(x.dominio || '').toLowerCase().replace(/^www\./, '');
  for (const grupo of [ok.filter((x) => dom && limpio(x) === dom), ok.filter((x) => limpio(x)), ok]) {
    const ids = [...new Set(grupo.map((x) => x.id))];
    if (ids.length === 1) return ids[0];
    if (ids.length > 1) return null;
  }
  return null;
}

/** ¿El sitio (fila con dominio, admin_email y contacto del brief) es de quien tiene este correo o celular? Pura. */
export function coincideContacto(x, { correo = '', telefono = '' } = {}) {
  const c = String(correo || '').trim().toLowerCase();
  const dom = c.includes('@') ? c.split('@')[1] : '';
  const tel = diez(telefono);
  const k = x.contacto || {};
  const dominio = String(x.dominio || '').toLowerCase().replace(/^www\./, '');
  const porDominio = Boolean(dom && !GRATUITOS.test(dom) && dominio && dominio === dom);
  const porCorreo = Boolean(c && [x.admin_email, k.email].some((v) => String(v || '').trim().toLowerCase() === c));
  const porTel = tel.length === 10 && [k.whatsapp, k.telefono].some((v) => diez(v) === tel);
  return porDominio || porCorreo || porTel;
}

export function registerIapropRoutes(app) {
  const base = '/servicio/iaprop/v1';
  const json = (c, d, s = 200) => c.json(d, s, { 'cache-control': 'no-store' });
  const con = (fn) => async (c) => {
    if (!claveServicio() || !igual(c.req.header('x-servicio'), claveServicio())) return json(c, { error: 'No autorizado' }, 401);
    try { await S.migrarPanel(); await migrarIaprop(); return await fn(c); }
    catch (e) { const s = e.status || 400; if (s >= 500) console.error('[iaprop]', e); return json(c, { error: e.message || 'Error' }, s); }
  };
  const sitio = async (c) => {
    const sv = await S.porId(Number(c.req.param('id')));
    if (!sv) throw Object.assign(new Error('Sitio no encontrado'), { status: 404 });
    const e = await db.obtener(sv.entrevista_id);
    return { sv, e, inmobiliario: e?.brief?.negocio?.arquetipo === 'inmobiliaria' };
  };
  const exigirInventario = (x) => { if (!x.inmobiliario) throw Object.assign(new Error('El sitio no es inmobiliario: no tiene inventario de propiedades'), { status: 409 }); };

  app.get(`${base}/sitios`, con(async (c) => {
    const sv = (await buscarSitio(c.req.query('url'))) || (await buscarPorContacto({ correo: c.req.query('correo'), telefono: c.req.query('telefono') }));
    if (!sv) return json(c, { encontrado: false });
    const e = await db.obtener(sv.entrevista_id);
    const inmobiliario = e?.brief?.negocio?.arquetipo === 'inmobiliaria';
    return json(c, {
      encontrado: true, sitio_id: sv.id, slug: sv.slug, dominio: sv.dominio || null, url: urlBase(sv), estado: sv.estado,
      negocio: e?.brief?.negocio?.nombre || null, admin_email: sv.admin_email, inmobiliario, tiene_inventario: inmobiliario,
      vinculado: Boolean(vinculo(sv)), cliente_id: vinculo(sv)?.cliente_id || null,
    });
  }));

  app.post(`${base}/sitios/:id/vincular`, con(async (c) => {
    const x = await sitio(c); exigirInventario(x);
    const b = await c.req.json().catch(() => ({}));
    if (!/^https?:\/\//.test(String(b.webhook_url || ''))) return json(c, { error: 'Falta webhook_url' }, 400);
    if (String(b.secreto || '').length < 24) return json(c, { error: 'El secreto debe tener al menos 24 caracteres' }, 400);
    const iaprop = { webhook_url: String(b.webhook_url), secreto: String(b.secreto), cliente_id: b.cliente_id ?? null, desde: new Date().toISOString() };
    await q(`UPDATE sitios_vivos SET publicador = publicador || $2::jsonb WHERE id=$1`, [x.sv.id, JSON.stringify({ iaprop })]);
    const props = await P.listar(x.sv.id);
    return json(c, { ok: true, sitio_id: x.sv.id, propiedades: props.map((p) => vistaServicio(x.sv, p)) });
  }));

  app.delete(`${base}/sitios/:id/vincular`, con(async (c) => {
    const x = await sitio(c);
    await q(`UPDATE sitios_vivos SET publicador = publicador - 'iaprop' WHERE id=$1`, [x.sv.id]);
    return json(c, { ok: true });
  }));

  app.get(`${base}/sitios/:id/propiedades`, con(async (c) => {
    const x = await sitio(c); exigirInventario(x);
    return json(c, { propiedades: (await P.listar(x.sv.id)).map((p) => vistaServicio(x.sv, p)) });
  }));

  app.put(`${base}/sitios/:id/propiedades/:externo`, con(async (c) => {
    const x = await sitio(c); exigirInventario(x);
    const externo = String(c.req.param('externo')).slice(0, 80);
    const b = await c.req.json().catch(() => ({}));
    const actual = (await q(`SELECT * FROM propiedades WHERE sitio_id=$1 AND externo=$2`, [x.sv.id, externo])).rows[0];
    let p = actual ? await P.actualizar(x.sv.id, actual.id, b.datos || {}) : await P.crear(x.sv.id, b.datos || {});
    if (!actual) p = (await q(`UPDATE propiedades SET externo=$3, origen='iaprop' WHERE sitio_id=$1 AND id=$2 RETURNING *`, [x.sv.id, p.id, externo])).rows[0];
    if (Array.isArray(b.imagenes)) p = await P.ponerImagenes(x.sv.id, p.id, b.imagenes);
    if (b.clave_bot !== undefined) {
      const con = await P.ponerClaveBot(x.sv.id, p.id, b.clave_bot);
      if (con) p = con; else console.error('[iaprop] clave del bot no guardada (inválida o de otra propiedad)', externo, String(b.clave_bot).slice(0, 20));
    }
    await S.subirVersion(x.sv);
    return json(c, { ok: true, creada: !actual, propiedad: vistaServicio(x.sv, p) });
  }));

  app.delete(`${base}/sitios/:id/propiedades/:externo`, con(async (c) => {
    const x = await sitio(c);
    const r = await q(`DELETE FROM propiedades WHERE sitio_id=$1 AND externo=$2 RETURNING id`, [x.sv.id, String(c.req.param('externo'))]);
    if (r.rowCount) await S.subirVersion(x.sv);
    return json(c, { ok: true, borrada: r.rowCount > 0 });
  }));

  app.post(`${base}/sitios/:id/propiedades/:pid/externo`, con(async (c) => {
    const x = await sitio(c); exigirInventario(x);
    const b = await c.req.json().catch(() => ({}));
    const externo = String(b.externo || '').slice(0, 80);
    if (!externo) return json(c, { error: 'Falta externo' }, 400);
    const r = await q(`UPDATE propiedades SET externo=$3 WHERE sitio_id=$1 AND id=$2 RETURNING *`, [x.sv.id, Number(c.req.param('pid')), externo]);
    if (!r.rowCount) return json(c, { error: 'Propiedad no encontrada' }, 404);
    return json(c, { ok: true, propiedad: vistaServicio(x.sv, r.rows[0]) });
  }));
}
