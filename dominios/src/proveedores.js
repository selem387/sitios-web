// Clientes de los servicios externos: GoDaddy (DNS v3), Easypanel (tRPC) y la API de sitios-web.
const env = process.env;
export const C = {
  ip: env.SERVIDOR_IP || '72.62.163.198',
  easypanelUrl: (env.EASYPANEL_URL || 'https://x6jqxs.easypanel.host').replace(/\/$/, ''),
  easypanelToken: env.EASYPANEL_TOKEN || '',
  apiUrl: (env.API_URL || 'http://sitios-web_api:3000').replace(/\/$/, ''),
  apiKey: env.ENTREVISTA_API_KEY || '',
  destino: { projectName: env.DESTINO_PROYECTO || 'sitios-web', serviceName: env.DESTINO_SERVICIO || 'api', port: Number(env.DESTINO_PUERTO || 3000) },
};

async function pedir(url, { metodo = 'GET', headers = {}, cuerpo, timeout = 30000 } = {}) {
  const r = await fetch(url, { method: metodo, headers: { ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...headers }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(timeout) });
  const t = await r.text();
  let d = null; try { d = t ? JSON.parse(t) : null; } catch { d = { texto: t.slice(0, 300) }; }
  if (!r.ok) throw new Error(`${metodo} ${url.split('?')[0]} → ${r.status} ${t.slice(0, 300)}`);
  return d;
}

/* ---------------- Easypanel (tRPC) ---------------- */
async function ep(proc, input, mutacion = false) {
  if (!C.easypanelToken) throw new Error('Falta EASYPANEL_TOKEN');
  const h = { authorization: `Bearer ${C.easypanelToken}` };
  if (!mutacion) return (await pedir(`${C.easypanelUrl}/api/trpc/${proc}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { headers: h }))?.json;
  return (await pedir(`${C.easypanelUrl}/api/trpc/${proc}`, { metodo: 'POST', headers: h, cuerpo: { json: input } }))?.json;
}
const destinoDominio = (host, id, https = true) => ({
  id, host, https, path: '/', wildcard: false, middlewares: [], certificateResolver: 'letsencrypt', destinationType: 'service',
  serviceDestination: { ...C.destino, protocol: 'http', path: '/', composeService: '' },
});

const listar = () => ep('domains.listDomains', { projectName: C.destino.projectName, serviceName: C.destino.serviceName });
const crear = (host, https) => ep('domains.createDomain', destinoDominio(host, `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, https), true);

/** Nombres con ruta hacia el servicio destino (sin el de Easypanel, que trae su propio certificado). */
export const easypanelHosts = async () => (await listar()).map((d) => String(d.host || '').toLowerCase()).filter((h) => h && !h.includes('*') && !h.endsWith('.easypanel.host'));

/** Crea (si faltan) las rutas hacia el servicio destino, sin pedir certificado. Devuelve {creados, existentes}. */
export async function easypanelDominios(hosts) {
  const lista = await listar();
  const out = { creados: [], existentes: [] };
  for (const host of hosts) {
    if (lista.some((d) => d.host === host)) { out.existentes.push(host); continue; }
    await crear(host, false);
    out.creados.push(host);
  }
  return out;
}

/** Pide el certificado: apaga y prende HTTPS de la ruta (guardarla igual no lo vuelve a pedir). La crea si falta. */
export async function easypanelPedirCertificado(host) {
  const d = (await listar()).find((x) => x.host === host);
  if (!d) { await crear(host, true); return; }
  // Lo que ya tenía la ruta (servicio, puerto, reglas) se queda igual; solo van los campos que updateDomain acepta.
  const b = destinoDominio(host, d.id), s = d.serviceDestination || {};
  const base = { ...b, path: d.path || b.path, wildcard: !!d.wildcard, middlewares: d.middlewares || [], certificateResolver: d.certificateResolver || b.certificateResolver,
    serviceDestination: { ...b.serviceDestination, ...Object.fromEntries(Object.keys(b.serviceDestination).filter((k) => s[k] != null).map((k) => [k, s[k]])) } };
  if (d.https) await ep('domains.updateDomain', { ...base, https: false }, true);
  // Nunca se queda apagado por una falla de paso.
  for (let i = 0; ; i++) {
    try { await ep('domains.updateDomain', { ...base, https: true }, true); return; }
    catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 2000)); }
  }
}

/* ---------------- API sitios-web ---------------- */
const api = (ruta, cuerpo, metodo = cuerpo ? 'POST' : 'GET', timeout = 900000) => pedir(`${C.apiUrl}${ruta}`, { metodo, cuerpo, headers: { 'x-api-key': C.apiKey }, timeout });
export const mapearDominio = (dominio, sesion_id, logo_url, modo = 'propuestas') => api('/entrevista/v1/dominios', { dominio, sesion_id, logo_url, modo });
