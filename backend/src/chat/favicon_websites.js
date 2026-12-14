// Favicon de websites.timewins.ai en todas sus rutas (Sebastián, 14-dic-2026): las páginas del equipo (/arranque,
// /editor, panel…) llevan el mismo ícono que la página principal. Se pone de forma central, así las rutas nuevas lo
// heredan. No toca páginas que ya traen su propio ícono ni las de los negocios (/p/, /s/, /w/, dominios de clientes).
import { FAVICON_TW } from './pagina.js';
import { config } from '../config.js';

const HOSTS = () => new Set(['websites.timewins.ai', (() => { try { return new URL(config.urlClientes).hostname; } catch { return ''; } })()].filter(Boolean));
const DE_NEGOCIO = /^\/(p|s|w|t)\//;
export const LINK_ICONO = `<link rel="icon" type="image/svg+xml" href="${FAVICON_TW}">`;

/** Pone el ícono de websites.timewins.ai si la página no trae uno. */
export function ponerFavicon(html) {
  if (/<link[^>]+rel=["']?(shortcut )?icon/i.test(html)) return html;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}${LINK_ICONO}`);
  return html;
}

export function middlewareFavicon() {
  return async (c, next) => {
    await next();
    const host = String(c.req.header('host') || '').split(':')[0].toLowerCase();
    if (!HOSTS().has(host) || DE_NEGOCIO.test(c.req.path) || c.req.method !== 'GET' || c.res.status !== 200) return;
    if (!/^text\/html/.test(c.res.headers.get('content-type') || '')) return;
    const html = await c.res.clone().text();
    const nuevo = ponerFavicon(html);
    if (nuevo === html) return;
    const h = new Headers(c.res.headers); h.delete('content-length');
    c.res = new Response(nuevo, { status: 200, headers: h });
  };
}
