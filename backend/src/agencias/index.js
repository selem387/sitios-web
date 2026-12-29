// plataforma.timewins.ai: el acceso de las agencias (29-dic-2026, Sebastián por voz). La agencia entra con su correo, da de alta a su cliente con un
// enlace o su nombre, le genera página y 30 publicaciones, y se las manda desde su WhatsApp.
// - Vive en este mismo servicio, con su propio dominio (PLATAFORMA_HOST). En ese dominio no se ve nada más de websites.
// - Entra quien Sebastián dio de alta en /agencias. La cuenta general ve todas. Cada consulta lleva la agencia (datos.js).
// - Nada de aquí le escribe a nadie.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import * as pdb from '../prospectos/db.js';
import * as D from './datos.js';
import * as V from './pagina.js';
import { limpio, diez } from './ficha.js';
import { leerEntrada, ligaDeRed, NOMBRE, REDES } from './entrada.js';

export const HOST = () => (process.env.PLATAFORMA_HOST || 'plataforma.timewins.ai').toLowerCase();
const hostDe = (c) => String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(',')[0].trim().split(':')[0].toLowerCase();
const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src https:; connect-src 'self'; form-action 'self' https://cuentas.timewins.ai; frame-ancestors 'none'; base-uri 'none'";
const TOPE_SUBIDA = 120 * 1024 * 1024;
const uno = (x) => (Array.isArray(x) ? x[0] : x), t = (b, k, max = 300) => { const x = uno(b?.[k]); return typeof x === 'string' ? limpio(x, max) : ''; };
const version = (x) => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);

/** Lo que escribió la agencia en los datos. → { datos, mal, valores } */
export function leerDatos(b, antes) {
  const v = { nombre: t(b, 'nombre', 120), giro: t(b, 'giro', 80), ciudad: t(b, 'ciudad', 80), direccion: t(b, 'direccion', 240), whatsapp: t(b, 'whatsapp', 30), web: t(b, 'web', 300), notas: t(b, 'notas', 2000), ...Object.fromEntries(REDES.map((r) => [r, t(b, r, 300)])) }, mal = {};
  const datos = { ...antes, nombre: v.nombre, giro: v.giro, ciudad: v.ciudad, notas: v.notas || null, redes: {}, de: { ...(antes.de || {}) } };
  if (v.nombre.length < 2) mal.nombre = 'Escribe el nombre del negocio.';
  if (v.giro.length < 3) mal.giro = 'Escribe a qué se dedica.';
  if (v.ciudad.length < 2) mal.ciudad = 'Escribe la ciudad.';
  // Si cambió la dirección o la ciudad, manda lo que escribió y no la ficha de Google.
  if (v.direccion !== (antes.direccion || '') || v.ciudad !== (antes.ciudad || '')) { datos.direccion = v.direccion || null; if (datos.google) { const { addressComponents: _, ...g } = datos.google; datos.google = g; } if (v.ciudad !== (antes.ciudad || '')) datos.estado = ''; }
  datos.whatsapp = v.whatsapp ? diez(v.whatsapp) || null : null;
  if (v.whatsapp && !datos.whatsapp) mal.whatsapp = 'Escribe los 10 dígitos del celular.';
  if (v.web) {
    const e = leerEntrada(v.web);
    const suya = /^https?:\/\//i.test(v.web) ? v.web : `https://${v.web}`;
    let u = null; try { u = new URL(suya); } catch { /* mal escrita */ }
    if (e.tipo !== 'web' || !u || u.port || u.username || u.password) mal.web = 'Escribe la dirección de su página, como negocio.com.'; else { if (suya !== antes.web) { datos.web = suya; datos.de.web = 'agencia'; datos.texto = null; datos.fotos = []; datos.descripcion = null; } }
  } else { datos.web = null; if (antes.web) { datos.texto = null; datos.fotos = []; datos.descripcion = null; } }
  for (const r of REDES) { const l = ligaDeRed(r, v[r]); if (l === null || l === undefined) mal[r] = `Pega el enlace de su perfil de ${NOMBRE[r]} o su usuario.`; else if (l) { datos.redes[r] = l; if (l !== antes.redes?.[r]) datos.de[r] = 'agencia'; } }
  return { datos, mal, valores: v };
}

export function crear(deps = {}) {
  const cuentas = () => import('../cuentas/index.js'), salir = () => import('../cuentas/salir.js');
  const cuentaDe = deps.cuentaDe || (async (c) => (await cuentas()).cuentaDe(c)), mismoSitio = deps.mismoSitio || (async (c) => (await salir()).mismoSitio(c));
  const P = () => import('./produccion.js'), M = () => import('./mensaje.js'), W = () => import('./vista.js');
  const app = new Hono(), html = (c, x, s = 200) => c.html(x, s, SIN), ir = (c, a) => { c.header('cache-control', 'no-store'); return c.redirect(a, 303); };
  const solos = new Set(), solo = (clave, f) => { const p = f().catch((e) => console.error('[agencias]', clave, e.message)).finally(() => solos.delete(p)); solos.add(p); return p; };
  app.esperar = () => Promise.all([...solos]);

  app.use('*', async (c, next) => { await next(); try { c.res.headers.set('Content-Security-Policy', CSP); c.res.headers.set('X-Frame-Options', 'DENY'); c.res.headers.set('Referrer-Policy', 'same-origin'); c.res.headers.set('X-Content-Type-Options', 'nosniff'); c.res.headers.set('Strict-Transport-Security', 'max-age=31536000'); } catch { /* respuesta con cabeceras fijas */ } });
  const archivo = (n, tipo) => async (c) => c.body(await fs.readFile(new URL(n, import.meta.url)), 200, { 'content-type': tipo, 'cache-control': 'public, max-age=300' });
  app.get('/estilo.css', archivo('./estilo.css', 'text/css; charset=utf-8'));
  app.get('/app.js', archivo('./app.js', 'text/javascript; charset=utf-8'));
  app.get('/robots.txt', (c) => c.text('User-agent: *\nDisallow: /\n'));

  const muy = (c) => c.text('Es demasiado para subirlo de una vez. Regresa y súbelo en partes.', 413);
  app.post('/a/:ag/c/:cl/fotos', bodyLimit({ maxSize: TOPE_SUBIDA, onError: muy }));
  app.use('*', async (c, next) => (c.req.method === 'POST' && !c.req.path.endsWith('/fotos') ? bodyLimit({ maxSize: 256 * 1024, onError: muy })(c, next) : next()));

  /** Todo lo demás pide sesión. post: además tiene que venir de esta misma página. */
  const con = (hacer, { post = false, dato = false } = {}) => async (c) => {
    let x = {};
    try {
      if (!pdb.activo()) return c.text('No encontrado', 404);
      if (post && !await mismoSitio(c)) return c.text('Solicitud no válida.', 403);
      const cuenta = await cuentaDe(c);
      if (!cuenta) { if (dato) return c.json({}, 401, SIN); const { loginUrl } = await cuentas(); c.header('cache-control', 'no-store'); return c.redirect(loginUrl(`https://${HOST()}${c.req.method === 'GET' ? c.req.path : '/'}`), 302); }
      const mias = await D.misAgencias(cuenta);
      x = { general: D.esGeneral(cuenta), varias: mias.length > 1 };
      const quien = String(cuenta.email || cuenta.telefono || cuenta.id || '').slice(0, 160);
      return await hacer(c, { cuenta, mias, x, quien });
    } catch (e) {
      if (e.status === 503) return c.text(e.message, 503);
      console.error('[agencias]', c.req.method, c.req.routePath, e.message);
      return dato ? c.json({}, 500, SIN) : html(c, V.fallo(x), 500);
    }
  };
  /** Con una agencia suya; si no es suya, no existe. */
  const conAgencia = (hacer, o = {}) => con(async (c, s) => { const a = s.mias.find((y) => y.clave === c.req.param('ag')); return a ? hacer(c, a, s) : o.dato ? c.json({}, 404, SIN) : html(c, V.noEsta(s.x), 404); }, o);
  const conCliente = (hacer, o = {}) => conAgencia(async (c, a, s) => { const k = await D.suCliente(a, c.req.param('cl')); return k ? hacer(c, a, k, s) : o.dato ? c.json({}, 404, SIN) : html(c, V.noEsta({ ...s.x, agencia: a }), 404); }, o);
  const POST = { post: true }, casa = (a, k) => `/a/${a.clave}/c/${k.clave}`;

  app.get('/', con(async (c, { mias, x, cuenta }) => {
    if (!mias.length) return html(c, V.sinAcceso(D.correoOk(cuenta.email)), 403);
    return mias.length === 1 && !c.req.query('todas') ? ir(c, `/a/${mias[0].clave}`) : html(c, V.elegirAgencia(mias, x));
  }));
  app.get('/a/:ag', conAgencia(async (c, a, { x }) => html(c, V.lista(a, await D.clientesDe(a), x))));
  app.get('/a/:ag/nuevo', conAgencia(async (c, a, { x }) => html(c, V.nuevo(a, x))));
  app.post('/a/:ag/nuevo', conAgencia(async (c, a, { x, quien }) => {
    const b = await c.req.parseBody(), entrada = String(uno(b.entrada) || '').trim().slice(0, 1200), ciudad = t(b, 'ciudad', 80), e = leerEntrada(entrada);
    // El enlace corto de TikTok se abre para ver de quién es; los demás que no son de un perfil se dicen de una vez.
    if (e.tipo === 'vacio' && !(e.falta === 'perfil' && e.red === 'tiktok')) return html(c, V.nuevo(a, x, { falta: e.falta || 'entrada', entrada, ciudad }), 422);
    if (!await D.apartarAlta(a, D.ALTAS_DIA)) return html(c, V.nuevo(a, x, { falta: 'limite', entrada, ciudad }), 429);
    const k = await D.crearCliente(a, { entrada, ciudad, por: quien });
    solo(k.clave, async () => (await P()).buscar(k, deps.ficha));
    return ir(c, casa(a, k));
  }, POST));

  const sello = async (k) => { const n = k.negocio_id ? await pdb.porId(k.negocio_id) : null; return { n, v: version([k.estado, k.paso, k.falta, k.fotos.length, n?.token, k.paso === 'calendario' && n ? await (await W()).avance(n) : 0]) }; };
  const aparte = (k, x) => (x.general ? D.enNuestraLista(k) : null);
  const ver = async (c, a, k, x, mas = {}, estado = 200) => {
    const { n, v } = await sello(k), vivo = { url: `${casa(a, k)}/estado`, v, cada: k.estado === 'preparando' ? 20000 : 4000 }, w = await W();
    if (k.estado === 'buscando' || k.estado === 'completando') return html(c, V.esperando(a, k, x, vivo), estado);
    if (k.estado === 'elegir') return html(c, V.cual(a, k, x), estado);
    if (k.estado === 'revisar') return html(c, V.revisar(a, k, x, { sinWa: !a.wa && a.clave !== 'intiviso', otro: await aparte(k, x), ...mas }), estado);
    const paginas = await w.paginas(n);
    if (k.estado === 'preparando') return html(c, V.haciendo(a, k, x, vivo, { avance: k.paso === 'calendario' ? await w.avance(n) : null, paginas: k.paso === 'calendario' ? paginas : [] }), estado);
    if (k.estado === 'detenido') return html(c, V.detenido(a, k, x, { paginas, ...mas }), estado);
    const publicaciones = await w.publicaciones(n);
    const m = await M(), otro = await aparte(k, x), lleno = x.general && await (await P()).lleno(k);
    if (k.estado === 'listo') return html(c, V.listo(a, k, x, { paginas, publicaciones, otro, lleno, haciendo: await m.haciendo(n), ...mas }), estado);
    return html(c, V.mandar(a, k, x, { m: m.para(a, k, n), hizo: await m.loQueHizo(k, n), nuevas: await w.conSusFotos(n), otro, lleno, paginas, publicaciones, ...mas }), estado);
  };
  app.get('/a/:ag/c/:cl', conCliente((c, a, k, { x }) => ver(c, a, k, x)));
  app.get('/a/:ag/c/:cl/estado', conCliente(async (c, a, k) => c.json({ v: (await sello(k)).v }, 200, SIN), { dato: true }));

  app.post('/a/:ag/c/:cl/elegir', conCliente(async (c, a, k) => {
    const i = t(await c.req.parseBody(), 'i', 10), lugar = /^\d$/.test(i) ? k.opciones[Number(i)] : null;
    if (!lugar && i !== 'ninguno') return ir(c, casa(a, k));
    // "Ninguno": se sigue con lo que mandó. Un enlace de Google que no era no deja nada que buscar.
    const f = await D.cambiar(a.id, k.id, lugar ? { lugar, estado: 'completando' } : k.tipo === 'google' ? { datos: { ...k.datos, nombre: '' }, falta: 'nombre', estado: 'revisar' } : { lugar: null, estado: 'completando' }, { desde: 'elegir' });
    if (f?.estado === 'completando') solo(k.clave, async () => (await P()).completar(f, deps.ficha));
    return ir(c, casa(a, k));
  }, POST));

  app.post('/a/:ag/c/:cl/datos', conCliente(async (c, a, k, { x, quien }) => {
    if (k.estado !== 'revisar') return ir(c, casa(a, k));
    const b = await c.req.parseBody(), { datos, mal, valores } = leerDatos(b, k.datos), generar = t(b, 'que', 20) === 'generar';
    if (Object.keys(mal).length) return ver(c, a, k, x, { mal, valores }, 422);
    const f = await D.cambiar(a.id, k.id, { datos, falta: null }, { desde: 'revisar' });
    if (!f) return ir(c, casa(a, k));
    if (!generar) return ver(c, a, f, x, { aviso: 'Datos guardados.' });
    if (!a.wa && a.clave !== 'intiviso') return ver(c, a, f, x);
    if (!await (await P()).cabeOtro(2)) return ver(c, a, f, x, { aviso: 'Tus datos quedaron guardados. Este mes ya se llegó al máximo que se puede generar entre todas las agencias. Avísale a TimeWins para seguir.' });
    if (!await D.apartarPedido(a, a.maximo_dia)) return ver(c, a, f, x, { aviso: `Tus datos quedaron guardados. Hoy ya se generaron ${a.maximo_dia} clientes, que es el máximo por día. Mañana puedes generar este.` });
    if (!await D.cambiar(a.id, k.id, { estado: 'preparando', paso: 'material', pedido_en: new Date(), fallos: 0, repasos: 0, avisos: [], motivo: null }, { desde: 'revisar' })) { await D.devolverPedido(a); return ir(c, casa(a, k)); }
    console.log(`[agencias] ${k.clave} generar, por ${quien.replace(/^(.{2}).*(@.*)$/, '$1…$2')}`);
    solo(k.clave, async () => (await P()).pasada({ deps: deps.produccion || {} }));
    return ir(c, casa(a, k));
  }, POST));

  app.post('/a/:ag/c/:cl/fotos', conCliente(async (c, a, k, { x }) => {
    if (!['revisar', 'detenido'].includes(k.estado)) return ir(c, casa(a, k));
    if (Number(c.req.header('content-length') || 0) > TOPE_SUBIDA) return ver(c, a, k, x, { aviso: 'Son demasiadas fotos juntas. Súbelas en grupos de 8.' }, 413);
    const l = [].concat((await c.req.parseBody({ all: true })).fotos || []).filter((f) => f && typeof f !== 'string').slice(0, D.MAX_FOTOS), F = deps.fotos || await import('../mes/fotos_dueno.js');
    let van = 0, malas = 0, motivo = '';
    for (const f of l) {
      try { const g = await F.revisarFoto(Buffer.from(await f.arrayBuffer())); if (await D.sumarFoto(a, k.id, { clave: g.clave, url: await F.escribirFoto(g) })) van++; } catch (e) { malas++; motivo = e.amable || e.status ? e.message : 'No pudimos abrir ese archivo.'; }
    }
    const f = await D.suCliente(a, k.clave);
    return ver(c, a, f, x, { aviso: [van ? `${van === 1 ? 'Subimos 1 foto' : `Subimos ${van} fotos`}.` : malas ? '' : 'Esas fotos ya estaban o ya son muchas.', malas ? `${malas === 1 ? 'Una no se pudo usar' : `${malas} no se pudieron usar`}: ${motivo}` : ''].filter(Boolean).join(' ') });
  }, POST));
  app.post('/a/:ag/c/:cl/quitar-foto', conCliente(async (c, a, k) => { await D.quitarFoto(a, k.id, t(await c.req.parseBody(), 'foto', 80)); return ir(c, casa(a, k)); }, POST));

  app.post('/a/:ag/c/:cl/continuar', conCliente(async (c, a, k, { x }) => {
    if (k.estado === 'detenido' && (k.falta !== 'tope' || x.general)) { const p = await P(); if (!await p.cabeOtro()) return ver(c, a, k, x, { aviso: 'Este mes ya se llegó al máximo que se puede generar entre todas las agencias. Avísale a TimeWins para seguir.' }); if (await p.continuar(k, { mas: k.falta === 'tope' ? 1 : 0 })) solo(k.clave, () => p.pasada({ deps: deps.produccion || {} })); }
    return ir(c, casa(a, k));
  }, POST));
  app.post('/a/:ag/c/:cl/aprobar', conCliente(async (c, a, k, { quien }) => { if (k.estado === 'listo') await (await M()).aprobar(a, k, quien); return ir(c, casa(a, k)); }, POST));
  // Cambios a una publicación: su texto o su video. Las páginas se cambian en el editor de siempre.
  app.post('/a/:ag/c/:cl/cambiar', conCliente(async (c, a, k, { x }) => {
    if (!['listo', 'aprobado', 'enviado'].includes(k.estado)) return ir(c, casa(a, k));
    const b = await c.req.parseBody(), dia = Number(t(b, 'dia', 3)), texto = String(uno(b.texto) || '').replace(/\r/g, '').trim().slice(0, 2200);
    return ver(c, a, k, x, { aviso: await (await P()).cambiar(k, { dia, texto, video: t(b, 'video', 600) }) });
  }, POST));
  app.post('/a/:ag/c/:cl/autorizar', conCliente(async (c, a, k, { x }) => { if (!x.general) return html(c, V.noEsta({ ...x, agencia: a }), 404); await (await P()).autorizar(k); return ir(c, casa(a, k)); }, POST));
  app.post('/a/:ag/c/:cl/mostrar', conCliente(async (c, a, k) => {
    const n = k.estado === 'enviado' ? await pdb.porId(k.negocio_id) : null, m = n && await (await W()).conSusFotos(n);
    if (m) await (await import('../mes/fotos_dueno.js')).mostrar(m.id);
    return ir(c, casa(a, k));
  }, POST));
  app.post('/a/:ag/c/:cl/numero', conCliente(async (c, a, k, { x }) => {
    const cel = diez(t(await c.req.parseBody(), 'whatsapp', 30));
    if (!cel) return ver(c, a, k, x, { malo: 'Escribe los 10 dígitos del celular.' }, 422);
    if (await D.cambiar(a.id, k.id, { datos: { ...k.datos, whatsapp: cel } }, { desde: 'aprobado' }) && k.negocio_id) await pdb.actualizar(k.negocio_id, { celular: cel });
    return ir(c, casa(a, k));
  }, POST));
  app.post('/a/:ag/c/:cl/enviado', conCliente(async (c, a, k, { quien }) => { if (k.datos.whatsapp) await D.cambiar(a.id, k.id, { estado: 'enviado', enviado_en: new Date(), enviado_por: quien }, { desde: 'aprobado' }); return ir(c, casa(a, k)); }, POST));
  app.post('/a/:ag/c/:cl/archivar', conCliente(async (c, a, k) => { if ((k.negocio_id ? await pdb.porId(k.negocio_id) : null)?.pago_estado === 'pagado') return ir(c, casa(a, k)); await D.cambiar(a.id, k.id, { archivado_en: new Date() }); return ir(c, `/a/${a.clave}`); }, POST));

  /* Agencias y accesos: solo la cuenta general. Para los demás no existe. */
  const deGeneral = (hacer, o) => con((c, s) => (s.x.general ? hacer(c, s) : html(c, V.noEsta(s.x), 404)), o);
  const agencias = async (c, x, mas, estado) => html(c, V.agencias(await D.todas(), x, mas), estado);
  const deAgencia = (b, antes = null) => {
    const nombre = t(b, 'nombre', 80), w = t(b, 'wa', 30), wa = diez(w), s = t(b, 'sitio', 200), sitio = s && (/^https:\/\//i.test(s) ? s : `https://${s.replace(/^http:\/\//i, '')}`), m = Number(t(b, 'maximo_dia', 5));
    const mal = nombre.length < 2 ? 'Escribe el nombre.' : w && !wa ? 'El WhatsApp lleva 10 dígitos.' : sitio && leerEntrada(sitio).tipo !== 'web' ? 'Esa página no es válida.' : antes && !(Number.isInteger(m) && m >= 0 && m <= 50) ? 'El máximo por día va de 0 a 50.' : '';
    return { mal, x: { nombre, wa, sitio, maximo_dia: m } };
  };
  app.get('/agencias', deGeneral((c, { x }) => agencias(c, x)));
  app.post('/agencias/nueva', deGeneral(async (c, { x }) => { const r = deAgencia(await c.req.parseBody()); if (r.mal) return agencias(c, x, { mal: { nueva: r.mal } }, 422); const a = await D.crearAgencia(r.x); return agencias(c, x, { aviso: `${a.nombre} quedó creada. Falta decir quién entra.` }); }, POST));
  app.post('/agencias/:clave/guardar', deGeneral(async (c, { x }) => { const k = c.req.param('clave'), r = deAgencia(await c.req.parseBody(), true); if (r.mal) return agencias(c, x, { mal: { [k]: r.mal } }, 422); const a = await D.guardarAgencia(k, r.x); return a ? agencias(c, x, { aviso: `${a.nombre} quedó guardada.` }) : html(c, V.noEsta(x), 404); }, POST));
  app.post('/agencias/:clave/persona', deGeneral(async (c, { x, quien }) => { const k = c.req.param('clave'), correo = D.correoOk(t(await c.req.parseBody(), 'correo', 160)); if (!correo) return agencias(c, x, { mal: { [k]: 'Ese correo no es válido.' } }, 422); await D.ponerPersona(k, correo, quien); return agencias(c, x, { aviso: `${correo} ya puede entrar. No se le mandó ningún aviso.` }); }, POST));
  app.post('/agencias/:clave/quitar', deGeneral(async (c, { x }) => { const correo = t(await c.req.parseBody(), 'correo', 160).toLowerCase(); await D.quitarPersona(c.req.param('clave'), correo); return agencias(c, x, { aviso: `${correo} ya no entra a esa agencia.` }); }, POST));

  app.notFound((c) => html(c, V.noEsta({ sin: true }), 404));
  return app;
}

/** Va antes que las demás rutas: en este dominio solo existe esto (y cerrar sesión, que es de todos los de timewins.ai). */
export function middlewarePlataforma(deps = {}) {
  const app = crear(deps);
  return async (c, next) => (hostDe(c) !== HOST() || c.req.path === '/salir' ? next() : app.fetch(c.req.raw));
}
