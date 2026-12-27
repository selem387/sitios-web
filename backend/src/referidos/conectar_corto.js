// Conexión de redes para clientes fijos (27-dic-2026, Sebastián por voz): los enlaces cortos de timewins.ai/<cliente>/<red>
// cuentan la entrada allá y redirigen aquí. Aquí se pide al publicador una liga nueva cada vez, así el enlace corto no vence:
// - facebook: la página del publicador con el botón "Entrar con Facebook" (conecta también Instagram).
// - youtube: la pantalla de Google. La liga del publicador vence a los 20 minutos, por eso no se puede mandar tal cual.
// GET /redes/conectar/:cliente/:red → 302. Solo los clientes y redes de esta lista, y solo hacia los destinos permitidos.
import { config } from '../config.js';
import { interno } from '../cuentas/index.js';

const CLAVE = () => process.env.PUBLICADOR_SERVICIO_CLAVE || '';
/** nombre: como aparece en el publicador y en la página que ve el cliente. */
export const CLIENTES = { cherangueran: { nombre: 'Cheranguerán' } };
export const REDES = ['facebook', 'youtube'];
const SISTEMA = 'timewins-enlaces';
/** Página de timewins.ai que recibe al cliente cuando Google termina (le agrega /?conexion=<mensaje>). */
export const URL_LISTO = 'https://timewins.ai/conexion-lista';

// La dirección pública del publicador, fija: config.publicadorUrl en producción es la interna y no sirve para comparar.
const PUBLICADOR_PUBLICO = 'https://publicador.timewins.ai';
const DESTINOS = {
  facebook: (u) => u.origin === PUBLICADOR_PUBLICO && /^\/conectar\/[A-Za-z0-9_-]{10,40}$/.test(u.pathname),
  youtube: (u) => u.origin === 'https://cuentas.timewins.ai' && u.pathname === '/youtube' && Boolean(u.searchParams.get('estado')),
};
export function destinoValido(red, url) {
  try { return Boolean(DESTINOS[red]?.(new URL(url))); } catch { return false; }
}

async function publicador(ruta, cuerpo, { fetchFn = fetch } = {}) {
  if (!CLAVE()) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetchFn(`${config.publicadorUrl}${ruta}`, {
    method: 'POST', headers: { 'x-servicio': CLAVE(), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${ruta} ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

/** Correos de los operadores generales: quedan como dueños de la empresa en el publicador (YouTube lo exige para conectar). */
const correosAgencia = async () => (await interno('/interno/operadores', { method: 'GET' })).filter((o) => o.general && o.email).map((o) => o.email);

// Lo ya pedido se reusa unos minutos: la de YouTube vence a los 20 y la de Facebook dura días.
const guardadas = new Map();
const enCurso = new Map(); // dos entradas a la vez comparten la misma petición (si no, la empresa podría darse de alta dos veces)
export const olvidar = () => { guardadas.clear(); enCurso.clear(); };
const VIDA = { facebook: 10 * 60000, youtube: 5 * 60000 };

/** Liga para conectar esa red de ese cliente. → url */
export async function ligaDe(cliente, red, { fetchFn = fetch, agencia = correosAgencia, ahora = Date.now } = {}) {
  const c = Object.hasOwn(CLIENTES, cliente) ? CLIENTES[cliente] : null;
  if (!c || !REDES.includes(red)) return null;
  const clave = `${cliente}/${red}`, ya = guardadas.get(clave);
  if (ya && ya.hasta > ahora()) return ya.url;
  if (!enCurso.has(cliente)) enCurso.set(cliente, (async () => publicador('/v1/servicio/conexiones/meta/liga', { externo: { sistema: SISTEMA, id: cliente }, nombre: c.nombre, agencia_emails: await agencia() }, { fetchFn }))().finally(() => enCurso.delete(cliente)));
  const meta = await enCurso.get(cliente);
  const url = red === 'facebook' ? meta.url_compartible
    : (await publicador('/v1/servicio/conexiones/youtube/liga', { cliente_id: meta.cliente_id, volver: URL_LISTO }, { fetchFn })).url;
  if (!destinoValido(red, url)) throw new Error(`destino no permitido para ${red}: ${URL.canParse(url) ? new URL(url).origin : 'sin liga'}`);
  guardadas.set(clave, { url, hasta: ahora() + VIDA[red] });
  return url;
}

const pagina = (titulo, texto) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titulo}</title><body style="font-family:system-ui,sans-serif;background:#f7f5f2;color:#1d1a17;margin:0;padding:20px;line-height:1.5"><main style="max-width:520px;margin:12vh auto 0;background:#fff;border:1px solid #e6dfd6;border-radius:16px;padding:24px;text-align:center"><h1 style="font-size:24px;margin:0 0 12px">${titulo}</h1><p>${texto}</p></main></body></html>`;

export function rutasConectarCorto(app, opciones = {}) {
  app.get('/redes/conectar/:cliente/:red', async (c) => {
    const cab = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
    try {
      const url = await ligaDe(c.req.param('cliente'), c.req.param('red'), opciones);
      if (!url) return c.html(pagina('Este enlace no existe', 'Revisa que esté completo o pídele uno nuevo a quien te lo mandó.'), 404, cab);
      for (const [k, v] of Object.entries(cab)) c.header(k, v);
      return c.redirect(url, 302);
    } catch (err) {
      console.error('[redes conectar]', c.req.param('cliente'), c.req.param('red'), err.message);
      return c.html(pagina('No pudimos abrir la conexión', 'Intenta otra vez en unos minutos con el mismo enlace.'), 503, cab);
    }
  });
}

/** Al arrancar: solo mira si el cliente ya existe en el publicador con otro registro (para no duplicarlo). No crea nada. */
export async function diagnostico({ fetchFn = fetch, log = console.log } = {}) {
  for (const [clave, c] of Object.entries(CLIENTES)) {
    const { empresas } = await publicador('/v1/servicio/empresas/buscar', { nombre: c.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 9) }, { fetchFn });
    log(`[redes conectar] ${clave}: ${empresas.length} empresa(s) en el publicador ${JSON.stringify(empresas.map((e) => ({ id: e.cliente_id, nombre: e.nombre, cuentas: e.conexiones.map((x) => `${x.red}:${x.usuario || x.nombre}:${x.estado}`) })))}`);
  }
}
