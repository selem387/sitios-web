import { compress } from 'hono/compress';
import { createHash } from 'node:crypto';
// Un error suelto en segundo plano no debe tumbar el servidor (cada caída = 502 para todos).
process.on('unhandledRejection', (err) => console.error('unhandledRejection', err));
// Servidor principal: API compatible con Base44 (/api/apps/...), páginas de acceso,
// archivos, funciones Deno, tiempo real y API de administración.
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { Readable } from 'node:stream';
import { config } from './config.js';
import { initControl } from './db.js';
import { getTenant, migrateAllTenants } from './tenants.js';
import { resolveCaller } from './authcore.js';
import { registerEntityRoutes } from './entities.js';
import { registerAuthRoutes } from './auth.js';
import { registerHostedRoutes } from './hosted.js';
import { registerIntegrationRoutes } from './integrations.js';
import { registerAdminRoutes } from './admin.js';
import { registerEntrevistaRoutes, initEntrevista } from './entrevista/index.js';
import { registerGeneradorRoutes } from './generador/index.js';
import { registerChatRoutes } from './chat/index.js';
import { registerOperadoresRoutes } from './cuentas/operadores.js';
import { registerTelegramRoutes, initTelegram } from './telegram/index.js';
import { repararGuardados } from './entrevista/avisos.js';
import { registerPanelRoutes } from './panel/index.js';
import { registerIapropRoutes } from './panel/iaprop.js';
import { registerProspectosRoutes } from './prospectos/rutas.js';
import { registerSenalesRoutes } from './senales/rutas.js';
import { registerCalendarioRoutes } from './calendario/index.js';
import { middlewarePlataforma } from './agencias/index.js';
import { iniciar as iniciarAgencias } from './agencias/produccion.js';
import { middlewareDominios } from './generador/dominios.js';
import { middlewareFavicon } from './chat/favicon_websites.js';
import { registrarSalir, middlewareSinCache } from './cuentas/salir.js';
import { invokeFunction } from './functions.js';
import { attachRealtime } from './realtime.js';
import { scheduleAll } from './automations.js';
import { resolveFilePath, checkPrivateAccess, streamFile } from './storage.js';
import { HttpError, errorBody } from './util.js';

const app = new Hono();

// Compresión gzip/deflate de texto (HTML, CSS, JS, JSON, SVG) > 1 KB; las imágenes no se tocan.
app.use('*', compress());
// ETag en HTML: el navegador que ya tiene la página recibe 304 sin cuerpo (el sitio en vivo se sirve con no-cache).
app.use('*', async (c, next) => {
  await next();
  if (c.req.method !== 'GET' || c.res.status !== 200 || !/^text\/html/.test(c.res.headers.get('content-type') || '') || c.res.headers.has('ETag')) return;
  const cuerpo = await c.res.clone().arrayBuffer();
  const etag = `W/"${createHash('sha1').update(Buffer.from(cuerpo)).digest('base64url').slice(0, 27)}"`;
  if ((c.req.header('if-none-match') || '').split(/\s*,\s*/).includes(etag)) {
    const h = new Headers(c.res.headers); h.delete('content-length'); h.delete('content-type');
    c.res = new Response(null, { status: 304, headers: h });
    c.res.headers.set('ETag', etag);
    return;
  }
  c.res.headers.set('ETag', etag);
});
// Ícono de websites.timewins.ai en todas sus rutas (va dentro del ETag para que el ETag cuente el HTML final).
app.use('*', middlewareFavicon());
// Con sesión de timewins.ai, páginas y datos sin caché (cerrar sesión + Atrás no muestra nada privado).
app.use('*', middlewareSinCache());
// plataforma.timewins.ai (agencias/). Antes de CORS: ninguna otra página puede leer lo de una agencia, ni siquiera otra de timewins.ai.
app.use('*', middlewarePlataforma());
app.use('*', cors({
  origin: (origin) => origin || '*',
  credentials: true,
  allowHeaders: ['Content-Type', 'Authorization', 'X-App-Id', 'X-Origin-URL', 'X-Base44-Anonymous-Id', 'Base44-Functions-Version', 'on-behalf-of', 'X-Data-Env', 'X-API-Key'],
  exposeHeaders: ['Content-Length'],
  maxAge: 86400,
}));

// Cabeceras de seguridad en todas las respuestas (también las de dominios de clientes, por eso va antes).
// Panel /admin: nadie lo puede meter en un iframe (clickjacking). Sitios y propuestas: solo el mismo sitio.
const ES_PANEL = /^\/(admin(\/|$)|s\/[^/]+\/admin(\/|$))/;
app.use('*', async (c, next) => {
  await next();
  const h = c.res.headers;
  const panel = ES_PANEL.test(c.req.path);
  const fija = (k, v) => { if (!h.has(k)) h.set(k, v); };
  try {
    fija('X-Content-Type-Options', 'nosniff');
    fija('Referrer-Policy', 'strict-origin-when-cross-origin');
    fija('Strict-Transport-Security', 'max-age=31536000');
    fija('X-Frame-Options', panel ? 'DENY' : 'SAMEORIGIN');
    fija('Content-Security-Policy', panel ? "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" : "frame-ancestors 'self'; base-uri 'self'; object-src 'none'");
    if (panel) fija('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  } catch { /* respuestas con cabeceras inmutables (p. ej. redirecciones de fetch): se dejan como vienen */ }
});

// Dominios propios de clientes (p. ej. toolatte.cafe → propuestas de diseño). Va antes de todas las rutas.
app.use('*', middlewareDominios());

function handleError(c, err) {
  const status = err instanceof HttpError ? err.status : 500;
  if (status >= 500) console.error(err);
  return c.json(errorBody(err instanceof HttpError ? err : new HttpError(500, err.message || 'Internal error')), status);
}

// Identifica la app: prefijo /t/<slug>, parámetro :appId, header X-App-Id o ?app_id.
export async function resolveTenant(c, explicit) {
  const id = explicit || c.req.param('appId') || c.req.header('x-tenant-slug') || c.req.header('x-app-id') || c.req.query('app_id');
  if (!id) return null;
  return getTenant(id);
}

// Envoltura común: resuelve app, usuario y cuerpo, y serializa la respuesta.
function ctx(handler, { rawBody = false } = {}) {
  return async (c) => {
    try {
      const tenant = await resolveTenant(c);
      if (!tenant) throw new HttpError(400, 'App no identificada');
      const caller = await resolveCaller(tenant, c.req.header('authorization'));
      if (caller.kind === 'invalid') throw new HttpError(401, 'Invalid or expired token', { reason: 'auth_required' });
      let body;
      if (!rawBody && !['GET', 'HEAD'].includes(c.req.method)) body = await c.req.json().catch(() => undefined);
      const result = await handler(c, { tenant, caller, body });
      if (result instanceof Response) return result;
      return c.json(result === undefined ? null : result);
    } catch (err) {
      return handleError(c, err);
    }
  };
}

const wrap = (handler) => async (c) => {
  try {
    const result = await handler(c);
    if (result instanceof Response) return result;
    return c.json(result === undefined ? null : result);
  } catch (err) {
    return handleError(c, err);
  }
};

app.get('/health', (c) => c.json({ ok: true }));

// Ajustes públicos que el AuthContext de las apps consulta al cargar.
app.get('/api/apps/public/prod/public-settings/by-id/:appId', ctx(async (c, { tenant, caller }) => {
  const requiresAuth = Boolean(tenant.settings.requires_auth);
  if (requiresAuth && caller.kind !== 'user' && caller.kind !== 'service') {
    throw new HttpError(403, 'Authentication required', { reason: 'auth_required' });
  }
  return {
    id: tenant.app_id,
    public_settings: {
      name: tenant.name,
      requires_auth: requiresAuth,
      auth_config: { password: tenant.settings.auth?.password !== false, google: Boolean(tenant.secrets.GOOGLE_CLIENT_ID) },
      ...(tenant.settings.public || {}),
    },
  };
}));

registerEntityRoutes(app, ctx);
registerAuthRoutes(app, ctx);
registerIntegrationRoutes(app, ctx);
// Plan de referidos (15-dic-2026): GET /r/<código> y barrido de meses de publicación. Antes de las rutas de sitios.
{ const R = await import('./referidos/index.js'); R.rutasReferidos(app); if (process.env.NODE_ENV !== 'test') R.iniciarBarrido(); }
// Conexión de redes de clientes fijos desde los enlaces cortos de timewins.ai (27-dic-2026).
{ const K = await import('./referidos/conectar_corto.js'); K.rutasConectarCorto(app); if (process.env.NODE_ENV !== 'test') setTimeout(() => K.diagnostico().catch((err) => console.error('[redes conectar]', err.message)), 30000).unref?.(); }
// Clientes de las agencias: sus páginas y publicaciones se hacen de fondo (agencias/produccion.js).
if (process.env.NODE_ENV !== 'test') setTimeout(iniciarAgencias, 50000).unref?.();
// Publicaciones del mes de Cheranguerán, a su hora y solo en sus cuentas (29-dic-2026): referidos/programa_cliente.js.
if (process.env.NODE_ENV !== 'test') import('./referidos/programa_cliente.js').then((m) => m.iniciar()).catch((err) => console.error('[programa]', err.message));
// Fotos de cada platillo de La Trankera (21-dic-2026): primero el diagnóstico en el registro (panel/fotos_platillos.js).
// Liga para que La Trankera conecte su Facebook (21-dic-2026): queda en el registro una vez que el publicador da la que dura días.
if (process.env.NODE_ENV !== 'test') Promise.all([import('./referidos/liga_operador.js'), import('./panel/fotos_platillos.js')]).then(([L, F]) => L.iniciarLigaTrankera({ unaVez: F.unaVez })).catch((err) => console.error('[redes trankera]', err.message));
// Alta de operadoras pedidas por Sebastián (22-dic-2026: Blanca). Idempotente; deja en el log la lista sin datos privados extra.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./cuentas/operadores.js').then((m) => m.asegurarOperadoras()).then((r) => console.log(`[operadores] agregadas=${r.agregadas.join(',') || 'ninguna'} · lista=${r.operadoras.map((o) => `${o.email}${o.general ? '(general)' : ''}${o.entro ? '' : '(aún no entra)'}`).join(', ')}`)).catch((err) => console.error('[operadores] alta', err.message)), 20000).unref?.();
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./panel/fotos_platillos.js').then((m) => m.diagnosticoTrankeraUnaVez().then(() => m.diagnosticoChatTrankeraUnaVez()).then(() => m.fotosTrankeraUnaVez()).then(() => m.fotosTrankeraV2UnaVez()).then(() => m.diagnosticoUsuarioTrankeraUnaVez())).catch((err) => console.error('[fotos platillos]', err.message)), 60000).unref?.();
// Tacuara (30-dic-2026): letra del menú, fotos de Espacios y tacuara.space, una sola vez (panel/tacuara_sitio.js).
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./panel/tacuara_sitio.js').then((m) => m.tacuaraUnaVez()).catch((err) => console.error('[tacuara]', err.message)), 20000).unref?.();
// Qué tan bien entiende la IA los pedidos (entrevista/evalua_interprete.js): conversaciones armadas, no toca a ningún cliente. Una vez por versión.
if (process.env.NODE_ENV !== 'test') setTimeout(() => Promise.all([import('./panel/fotos_platillos.js'), import('./entrevista/evalua_interprete.js')]).then(([F, V]) => F.unaVez('evalua_interprete_v2', () => V.evaluarYContar({ modelos: [undefined] }))).catch((err) => console.error('[interprete eval]', err.message)), 45000).unref?.();
// Cuentas de Instagram que en realidad eran un pedazo de otra palabra ("instalación" → @laci). Solo lee; queda en el registro.
if (process.env.NODE_ENV !== 'test') setTimeout(() => Promise.all([import('./panel/fotos_platillos.js'), import('./entrevista/db.js')]).then(([F, D]) => F.unaVez('instagram_inventados_v1', async () => {
  const r = await D.q(`SELECT e.id, e.brief#>>'{negocio,nombre}' AS nombre, e.brief#>>'{contacto,redes,instagram}' AS ig, s.slug FROM entrevistas e LEFT JOIN sitios_vivos s ON s.entrevista_id=e.id
    WHERE lower(e.brief#>>'{contacto,redes,instagram}') ~ '(^|/)(laci|lamos|lado|lada|lar|lan|ual|uales)/?$'`);
  console.log(`[instagram inventado] ${r.rows.length}: ${r.rows.map((x) => `${x.nombre} (${x.slug || 'sin sitio'}) ${x.ig}`).join(' · ')}`);
})).catch((err) => console.error('[instagram inventado]', err.message)), 60000).unref?.();
// La conversación de Tacuara de punta a punta con un negocio inventado, una vez por versión (panel/prueba_conversacion.js).
if (process.env.NODE_ENV !== 'test') setTimeout(() => Promise.all([import('./panel/fotos_platillos.js'), import('./panel/prueba_conversacion.js')]).then(([F, P]) => F.unaVez('prueba_conversacion_v1', () => P.correrPrueba())).catch((err) => console.error('[prueba chat]', err.message)), 150000).unref?.();
registerHostedRoutes(app, ctx, resolveTenant);
registerAdminRoutes(app, wrap);
registerEntrevistaRoutes(app, wrap);
registerGeneradorRoutes(app, wrap);
registrarSalir(app);
registerChatRoutes(app, wrap);
registerOperadoresRoutes(app, wrap);
registerTelegramRoutes(app);
registerPanelRoutes(app, wrap);
registerIapropRoutes(app);
// Publicación automática en redes de las propiedades nuevas del panel (sitios vinculados a IAprop con el interruptor encendido).
if (process.env.NODE_ENV !== 'test') (await import('./panel/auto_publicar.js')).iniciarAutoPublicar();
if (process.env.NODE_ENV !== 'test') (await import('./semillas/index.js')).iniciarSemillas();
registerProspectosRoutes(app);
// El embudo del anuncio por etapas (31-dic-2026): la página para verlo y, con el interruptor 'anuncio_ghl' (apagado), su pipeline en GoHighLevel.
if (process.env.PROSPECCION_DATABASE_URL) {
  (await import('./prospectos/anuncio_etapas_pagina.js')).registrarEtapas(app);
  if (process.env.NODE_ENV !== 'test') { (await import('./prospectos/anuncio_ghl.js')).iniciar(); (await import('./prospectos/anuncio_meta.js')).iniciar(); }
}
registerSenalesRoutes(app);
registerCalendarioRoutes(app, wrap);
// Los calendarios de clientes que no vienen de Prospectos (calendario/clientes.js): se guardan al arrancar, sin tocar lo que el dueño ya decidió.
if (process.env.NODE_ENV !== 'test') setTimeout(() => import('./calendario/clientes.js').then((m) => m.sembrar()).then((l) => l.forEach((x) => console.log(`[calendario] ${x.referencia} ${x.url} cambiaron=${x.cambiaron.join(',') || 'ninguna'}`))).catch((err) => console.error('[calendario clientes]', err.message)), 15000).unref?.();
// Y lo que aprueban sale en sus redes a su hora (calendario/publicar_clientes.js).
if (process.env.NODE_ENV !== 'test') import('./calendario/publicar_clientes.js').then((m) => m.iniciar()).catch((err) => console.error('[clientes]', err.message));
// Analizador de TimeWins para clientes (27-dic-2026). Cerrado a clientes hasta que Sebastián diga.
{ const Z = await import('./analizador/index.js'); Z.registrarAnalizador(app); if (process.env.NODE_ENV !== 'test') setTimeout(() => Z.iniciarAnalizador().catch((e) => console.error('[analizador]', e.message)), 110000).unref?.(); }
// Prueba de plantillas (13-dic-2026): toda plantilla nueva o cambiada pasa la revisión visual antes de quedar lista para
// que Sebastián la apruebe; las correcciones que la dejan pasar se cargan aquí y salen en todas sus páginas.
{
  const pp = await import('./generador/prueba_plantillas.js');
  pp.rutas(app);
  // Reglas que Sebastián manda "Al generador" (27-dic-2026): se cargan antes de armar cualquier página nueva.
  const rg = await import('./prospectos/reglas_generador.js');
  rg.rutas(app);
  rg.iniciar().catch((e) => console.error('[reglas generador] inicio', e.message));
  if (process.env.NODE_ENV !== 'test') setTimeout(() => pp.iniciar().catch((e) => console.error('[prueba plantillas]', e.message)), 45000).unref?.();
}

// Funciones backend: el SDK hace POST /api/apps/:appId/functions/:name.
async function proxyFunction(c, tenant, name) {
  const url = new URL(c.req.url);
  const headers = {};
  for (const [k, v] of c.req.raw.headers) {
    if (!['host', 'connection', 'content-length', 'authorization'].includes(k)) headers[k] = v;
  }
  const res = await invokeFunction(tenant, name, {
    method: c.req.method,
    body: ['GET', 'HEAD'].includes(c.req.method) ? undefined : Buffer.from(await c.req.arrayBuffer()),
    headers,
    userAuthorization: c.req.header('authorization'),
    search: url.search,
  });
  const out = new Headers(res.headers);
  out.delete('content-encoding');
  out.delete('content-length');
  return new Response(res.body, { status: res.status, headers: out });
}

app.all('/api/apps/:appId/functions/:name{.+}', async (c) => {
  try {
    const tenant = await resolveTenant(c);
    return await proxyFunction(c, tenant, c.req.param('name'));
  } catch (err) {
    return handleError(c, err);
  }
});

// functions.fetch() del SDK: /api/functions/<ruta>, la app llega por header o prefijo.
app.all('/api/functions/:name{.+}', async (c) => {
  try {
    const tenant = await resolveTenant(c);
    if (!tenant) throw new HttpError(400, 'App no identificada');
    return await proxyFunction(c, tenant, c.req.param('name'));
  } catch (err) {
    return handleError(c, err);
  }
});

// Analítica y logs de navegación del SDK: se aceptan y se descartan.
app.post('/api/apps/:appId/analytics/track/batch', (c) => c.json({ ok: true }));
app.post('/api/apps/:appId/app-logs/:appIdAgain/log-user-in-app/:page', (c) => c.json({ ok: true }));
app.post('/api/app-logs/:appId/log-user-in-app/:page', (c) => c.json({ ok: true }));
app.get('/api/app-logs/:appId', (c) => c.json([]));
app.get('/api/app-logs/:appId/stats', (c) => c.json({}));

// Agentes y conectores OAuth de Base44: aún no soportados.
app.all('/api/apps/:appId/agents/*', (c) => c.json(errorBody(new HttpError(501, 'Agentes de IA aún no soportados en este backend')), 501));
app.all('/api/apps/:appId/payments/*', (c) => c.json(errorBody(new HttpError(501, 'Pagos de Base44 no soportados; usa Stripe/MercadoPago desde una función')), 501));

// Archivos públicos y privados (con firma).
app.get('/files/*', async (c) => {
  try {
    const rel = decodeURIComponent(c.req.path.replace(/^\/files\//, ''));
    const [appId, visibility] = rel.split('/');
    if (visibility === 'private') {
      const tenant = await getTenant(appId);
      if (!checkPrivateAccess(tenant, rel, c.req.query('expires'), c.req.query('sig'))) throw new HttpError(403, 'Enlace vencido o inválido');
    } else if (visibility !== 'public') {
      throw new HttpError(404, 'Archivo no encontrado');
    }
    // ?w=480|800|1200|1600: versión reducida en WebP de fotos públicas (srcset de los sitios, imagenes.js).
    const w = Number(c.req.query('w'));
    if (w && visibility === 'public') {
      const { reducida } = await import('./imagenes.js');
      const buf = await reducida(resolveFilePath(rel), w).catch(() => null);
      if (buf) return c.body(buf, 200, { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' });
    }
    const { stream, size, mime } = await streamFile(resolveFilePath(rel));
    return new Response(Readable.toWeb(stream), {
      headers: {
        'Content-Type': mime,
        'Content-Length': String(size),
        'Cache-Control': visibility === 'public' ? 'public, max-age=31536000, immutable' : 'private, no-store',
      },
    });
  } catch (err) {
    return handleError(c, err);
  }
});

app.notFound((c) => c.json(errorBody(new HttpError(404, `Ruta no encontrada: ${c.req.method} ${c.req.path}`)), 404));
app.onError((err, c) => handleError(c, err));

// Prefijo /t/<slug>: permite usar https://api/t/<slug> como VITE_BASE44_APP_BASE_URL.
async function fetchWithPrefix(req, env) {
  const url = new URL(req.url);
  const m = url.pathname.match(/^\/t\/([a-z0-9-]+)(\/.*)?$/);
  if (!m) return app.fetch(req, env);
  url.pathname = m[2] || '/';
  const headers = new Headers(req.headers);
  headers.set('x-tenant-slug', m[1]);
  const init = { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body, duplex: 'half' };
  return app.fetch(new Request(url, init), env);
}

async function main() {
  await initControl();
  await migrateAllTenants();
  await initEntrevista();
  await repararGuardados().catch((e) => console.error('repararGuardados', e.message));
  const server = serve({ fetch: fetchWithPrefix, port: config.port, hostname: '0.0.0.0' }, (info) => {
    console.log(`sitios-web backend escuchando en :${info.port}`);
  });
  attachRealtime(server);
  initTelegram().catch((e) => console.error('initTelegram', e.message));
  await scheduleAll();
}

if (process.env.NODE_ENV !== 'test') {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

export { app, fetchWithPrefix };
