// Microservicio "dominios" (proyecto Easypanel sitios-web).
// Conecta el dominio de un cliente a su sitio, de punta a punta:
//   1 validar el DNS  2 mapeo dominio→sitio  3 rutas en Easypanel (dominio + www, sin certificado)  4 DNS (@ y www)
//   5 propagación  6 certificado del dominio y de www, comprobado entrando a nuestro servidor (certificados.js) → listo
//   Lo que no queda listo ahí lo sigue la vigilancia (cada 5 min): vuelve a pedirlo espaciado y avisa si no se logra.
// API (header X-API-Key = DOMINIOS_API_KEY):
//   POST /v1/dominios {dominio, sesion_id?, modo?: 'vivo'|'chat', logo_url?, dns?: 'auto'|'cliente'}
//   'vivo': el dominio muestra SOLO la opción que eligió el cliente (sitio en vivo + panel). Las 6 propuestas nunca se montan
//   en el dominio del cliente: se entregan como 6 ligas en el host de la API (/p/<token>/A…F).  → 202 {trabajo_id}
//        dns='cliente': el dueño ya apuntó sus registros (otro proveedor); se omite el paso de DNS.
//   DNS: GoDaddy (GODADDY_PAT) o Cloudflare (CLOUDFLARE_API_TOKEN), detectado por nameservers.
//   GET  /v1/dominios/:dominio                                    → último trabajo con pasos
//   GET  /v1/dominios/:dominio/dns                                → registros actuales en GoDaddy
//   POST /v1/certificados {dominios:[...], ya?}                   → estado del certificado de cada dominio asignado + alertas
//   GET  /health
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import pg from 'pg';
import crypto from 'node:crypto';
import * as P from './proveedores.js';
import * as DNS from './dns.js';
import { crearCertificados, ESQUEMA } from './certificados.js';
import { revisarHost } from './revision.js';
import { ejecutarTrabajo } from './trabajo.js';

const PORT = Number(process.env.PORT || 8080);
const API_KEY = process.env.DOMINIOS_API_KEY || '';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
const q = (s, v = []) => pool.query(s, v);

await q(`CREATE TABLE IF NOT EXISTS dominios_trabajos (
  id serial PRIMARY KEY, dominio text NOT NULL, sesion_id uuid, estado text NOT NULL DEFAULT 'pendiente',
  pasos jsonb NOT NULL DEFAULT '[]', error text, resultado jsonb, creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
await q(`CREATE INDEX IF NOT EXISTS dominios_trabajos_dom_idx ON dominios_trabajos (dominio, id DESC)`);
// Trabajos que quedaron a medias por un reinicio: se marcan para que se puedan relanzar.
// Los que ya habían puesto el DNS no se repiten: solo les falta el certificado y de eso se encarga la vigilancia.
await q(`UPDATE dominios_trabajos SET estado=CASE WHEN pasos @> '[{"paso":"dns"}]' THEN 'espera_certificado' ELSE 'interrumpido' END, actualizado=now() WHERE estado IN ('pendiente','en_curso')`);
await q(ESQUEMA);

const enCurso = new Set();
const guardarTrabajo = (id) => ({ estado, pasos, resultado = null, error = null }) => q(`UPDATE dominios_trabajos SET estado=$2, pasos=$3, resultado=COALESCE($4,resultado), error=$5, actualizado=now() WHERE id=$1`,
  [id, estado, JSON.stringify(pasos), resultado ? JSON.stringify(resultado) : null, error]);

const certificados = crearCertificados({
  q,
  hosts: (d) => (DNS.partes(d).nombre === '@' ? [d, `www.${d}`] : [d]),
  dns: DNS.apuntaAqui,
  revisar: (h) => revisarHost(h, { ip: P.C.ip }),
  pedir: P.easypanelPedirCertificado,
});

async function ejecutar(id, datos) {
  enCurso.add(datos.dominio);
  try { await ejecutarTrabajo(datos, { DNS, P, certificados, guardar: guardarTrabajo(id) }); }
  catch (e) { console.error('dominio', datos.dominio, e); }
  finally { enCurso.delete(datos.dominio); }
}

/** Trabajos que quedaron esperando su certificado: en cuanto el dominio y su www pasan la revisión, quedan listos. */
async function cerrarTrabajos() {
  const r = await q(`SELECT DISTINCT ON (dominio) id, dominio, estado, pasos, resultado FROM dominios_trabajos ORDER BY dominio, id DESC`);
  for (const t of r.rows.filter((x) => x.estado === 'espera_certificado' && !enCurso.has(x.dominio))) {
    const c = await certificados.guardado(t.dominio);
    if (!c) continue;
    const { falta_www, ...antes } = t.resultado || {};
    const resultado = { url: `https://${t.dominio}/`, ...antes, hosts: c.hosts, ...(c.falta_www ? { falta_www: true } : {}) };
    if (c.listo) await guardarTrabajo(t.id)({ estado: 'listo', pasos: [...t.pasos, { paso: 'listo', t: new Date().toISOString() }], resultado });
    else await guardarTrabajo(t.id)({ estado: t.estado, pasos: t.pasos, resultado });
  }
}

// asignados: los que la API tiene puestos en algún sitio, llegue por donde llegue (null: todavía no manda su lista). nuevos: recién puestos.
let asignados = null, vigilando = null;
const nuevos = new Set();
/** Repasa todos los dominios: los que tienen trabajo, los que la API tiene asignados y los que ya tienen ruta en el servidor. */
export function vigilar() {
  vigilando ||= (async () => {
    const recien = new Set(nuevos); // recién asignados: se revisan completos aunque ya se conocieran
    const filas = (await q(`SELECT DISTINCT ON (dominio) dominio, estado FROM dominios_trabajos ORDER BY dominio, id DESC`)).rows, trabajos = filas.filter((x) => ['listo', 'espera_certificado'].includes(x.estado)).map((x) => x.dominio);
    // A las direcciones propias y a los sitios en pausa se les cuida el certificado; que la página abra solo se le exige al sitio de un cliente.
    const exigir = new Set([...(asignados || []), ...nuevos, ...filas.filter((x) => x.estado === 'espera_certificado').map((x) => x.dominio)]);
    const rutas = (await P.easypanelHosts().catch((e) => { console.error('[certificado] rutas', e.message); return []; })).map((h) => h.replace(/^www\./, ''));
    const r = await certificados.vigilar([...exigir, ...trabajos, ...rutas].filter((d) => !enCurso.has(d)), { soloCertificado: (d) => asignados !== null && !exigir.has(d), estricto: (d) => recien.has(d) });
    await cerrarTrabajos();
    return r;
  })().finally(() => { vigilando = null; });
  return vigilando;
}

const app = new Hono();
const igual = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };
app.get('/health', (c) => c.json({ ok: true, en_curso: [...enCurso], godaddy: !!process.env.GODADDY_PAT, cloudflare: !!process.env.CLOUDFLARE_API_TOKEN, easypanel: !!P.C.easypanelToken }));
app.use('/v1/*', async (c, next) => { if (!igual(c.req.header('x-api-key'), API_KEY)) return c.json({ error: 'X-API-Key inválida' }, 401); await next(); });

const limpiar = (d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');

app.post('/v1/dominios', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const dominio = limpiar(b.dominio);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) return c.json({ error: 'dominio inválido' }, 400);
  const modo = b.modo === 'chat' ? 'chat' : 'vivo';
  if (modo === 'vivo' && !/^[0-9a-f-]{36}$/.test(String(b.sesion_id || ''))) return c.json({ error: 'sesion_id inválido' }, 400);
  if (enCurso.has(dominio)) return c.json({ error: 'ya hay un trabajo en curso para ese dominio' }, 409);
  const r = await q(`INSERT INTO dominios_trabajos (dominio, sesion_id, estado) VALUES ($1,$2,'pendiente') RETURNING id`, [dominio, b.sesion_id || null]);
  ejecutar(r.rows[0].id, { dominio, sesion_id: b.sesion_id || null, logo_url: b.logo_url || undefined, modo, dnsCliente: b.dns === 'cliente' });
  return c.json({ trabajo_id: r.rows[0].id, dominio, modo, estado: 'pendiente', consulta: `/v1/dominios/${dominio}` }, 202);
});

app.get('/v1/dominios/:dominio', async (c) => {
  const r = await q(`SELECT * FROM dominios_trabajos WHERE dominio=$1 ORDER BY id DESC LIMIT 1`, [limpiar(c.req.param('dominio'))]);
  return r.rows[0] ? c.json(r.rows[0]) : c.json({ error: 'sin trabajos' }, 404);
});

app.get('/v1/dominios/:dominio/dns', async (c) => {
  try { return c.json(await DNS.registros(limpiar(c.req.param('dominio')))); }
  catch (e) { return c.json({ error: e.message }, 502); }
});

// La API manda la lista completa de dominios asignados a sitios (chat, compra, panel, semillas, scripts). Con ya:true se revisan ahora.
app.post('/v1/certificados', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const lista = [...new Set((Array.isArray(b.dominios) ? b.dominios : []).map(limpiar).filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)))].slice(0, 500);
  if (b.ya) { for (const d of lista) nuevos.add(d); vigilar().catch((e) => console.error('[certificado]', e.message)); }
  else { asignados = new Set(lista); nuevos.clear(); }
  const estados = [];
  for (const d of lista) estados.push(await certificados.guardado(d) || { dominio: d, listo: false, hosts: [] });
  return c.json({ dominios: estados, alertas: b.ya ? [] : await certificados.alertas() });
});

app.post('/v1/certificados/vistas', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  await certificados.alertasVistas((Array.isArray(b.hosts) ? b.hosts : []).map(String).slice(0, 500));
  return c.json({ ok: true });
});

setTimeout(() => { vigilar().catch((e) => console.error('[certificado]', e.message)); setInterval(() => vigilar().catch((e) => console.error('[certificado]', e.message)), 5 * 60e3); }, 30e3);

serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, () => console.log(`dominios escuchando en :${PORT}`));
