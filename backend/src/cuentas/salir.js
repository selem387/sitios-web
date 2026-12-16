// Cerrar sesión en websites.timewins.ai (16-dic-2026, Sebastián: "no tiene botón para cerrar sesión, agrégaselo
// siguiendo las mejores prácticas").
// - Botón visible en las páginas con sesión (chat, /arranque, /editor, /operadores), también en celular.
// - Sale por POST (nunca por una liga GET que cualquier página podría abrir) y solo si el Origin o Referer es el mismo
//   sitio (protección contra CSRF, además de la cookie SameSite=Lax).
// - Cierra la sesión en el servidor: cuentas la marca revocada (POST /v1/salir) y aquí queda olvidada al momento.
// - Borra la cookie tw_sesion con los mismos atributos con que cuentas la puso (Domain=.timewins.ai; Path=/).
// - Las páginas con sesión van con Cache-Control: no-store y se recargan si el navegador las saca de su memoria al
//   tocar Atrás: después de salir, Atrás manda a entrar de nuevo.
import { CUENTAS_URL, pideCuenta, leerCookie, olvidarSesion, loginUrl, NOMBRE_COOKIE, DOMINIO_COOKIE } from './index.js';

export const RUTA_SALIR = '/salir';

/** Formulario de salida + recarga al volver con Atrás. `clase` da el estilo de cada página. */
export function botonSalir({ clase = 'tw-salir', claseBoton = '', texto = 'Cerrar sesión', id = 'salirF', oculto = false } = {}) {
  return `<form method="post" action="${RUTA_SALIR}" id="${id}" class="${clase}" data-salir${oculto ? ' hidden' : ''}><button type="submit"${claseBoton ? ` class="${claseBoton}"` : ''}>${texto}</button></form>`
    + `<script>addEventListener('pageshow',function(e){if(e.persisted)location.reload()})</script>`;
}

const hostDe = (c) => String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0].toLowerCase();

/** ¿La petición viene de una página de este mismo sitio? (Origin, o Referer si el navegador no manda Origin). */
export function mismoSitio(c) {
  const host = hostDe(c);
  const fuente = c.req.header('origin') || c.req.header('referer') || '';
  if (!fuente || fuente === 'null') return false;
  try { return new URL(fuente).hostname.toLowerCase() === host; } catch { return false; }
}

const borrarCookie = () => {
  const comun = `${NOMBRE_COOKIE}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Lax`;
  return [`${comun}; Domain=${DOMINIO_COOKIE}`, comun]; // la de todo *.timewins.ai y, por si acaso, la de este host
};

/** Revoca la sesión en cuentas. Si cuentas no contesta, la sesión ya quedó olvidada aquí y la cookie se borra igual. */
async function revocarEnCuentas(tok, fetcher = fetch) {
  try {
    const r = await fetcher(`${CUENTAS_URL}/v1/salir`, { method: 'POST', headers: { cookie: `${NOMBRE_COOKIE}=${encodeURIComponent(tok)}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) console.error('[salir] cuentas respondió', r.status);
    return r.ok;
  } catch (err) { console.error('[salir] cuentas', err.message); return false; }
}

export function registrarSalir(app, { fetcher } = {}) {
  app.post(RUTA_SALIR, async (c) => {
    if (!pideCuenta(c)) return c.text('No encontrado', 404);
    if (!mismoSitio(c)) return c.text('Solicitud no válida.', 403);
    const tok = leerCookie(c);
    if (tok) { olvidarSesion(tok); await revocarEnCuentas(tok, fetcher); }
    const h = new Headers({ location: loginUrl(`https://${hostDe(c)}/`), 'cache-control': 'no-store', 'clear-site-data': '"cache"' });
    for (const x of borrarCookie()) h.append('set-cookie', x);
    console.log('[salir] sesión cerrada', tok ? 'con cookie' : 'sin cookie');
    return new Response(null, { status: 303, headers: h });
  });
  // Una liga GET a /salir no cierra nada (eso permitiría sacar a alguien con solo hacerle abrir una imagen): manda al inicio.
  app.get(RUTA_SALIR, (c) => (pideCuenta(c) ? c.redirect('/', 302) : c.text('No encontrado', 404)));
}

/** Páginas y datos con sesión: que el navegador no los guarde (Atrás después de salir no los muestra). */
export function middlewareSinCache() {
  return async (c, next) => {
    await next();
    if (!pideCuenta(c) || !leerCookie(c)) return;
    if (!/^(text\/html|application\/json)/.test(c.res.headers.get('content-type') || '')) return;
    try { c.res.headers.set('Cache-Control', 'no-store'); }
    catch { const h = new Headers(c.res.headers); h.set('Cache-Control', 'no-store'); c.res = new Response(c.res.body, { status: c.res.status, headers: h }); }
  };
}
