// El embudo del anuncio, para verlo (31-dic-2026): websites.timewins.ai/negocios/anuncio, con el mismo acceso que /arranque/carrusel (solo el operador
// general), y GET /prospectos/v1/anuncio/etapas con la llave interna, solo con números. Aquí nada se cambia y no salen teléfonos.
import crypto from 'node:crypto';
import { config } from '../config.js';
import { ETAPAS, diaDe, losDelAnuncio, resumenes } from './anuncio_etapas.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const GIRO = { cafeteria: 'Cafeterías', restaurante: 'Restaurantes', belleza: 'Salones de belleza' }, giroDe = (g) => GIRO[g] || g;
const pct = (x) => (x == null ? '' : `${String(x).replace(/\.0$/, '')}%`);
const cuando = (d) => (d ? new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'short' }) : '');
const esDia = (x) => (/^20\d\d-\d\d-\d\d$/.test(x || '') && !Number.isNaN(Date.parse(x)) ? x : null);

const tabla = (r) => `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse" class="emb"><thead><tr><th>Paso</th><th>Van aquí</th><th>Llegaron</th><th>Del paso anterior</th><th>De los que escribieron</th></tr></thead><tbody>${r.etapas.map((e) => `<tr><td>${e.nombre}${e.opcional ? ' <small>(se la puede saltar)</small>' : ''}</td><td>${e.estan}</td><td>${e.llegaron}</td><td>${pct(e.pct_de_la_anterior)}</td><td>${pct(e.pct_de_los_que_escribieron)}</td></tr>`).join('')}</tbody></table></div>`;
const linea = (r) => (r.escribieron ? `Escribieron ${r.escribieron} y ${r.pagaron === 1 ? 'pagó 1' : `pagaron ${r.pagaron}`}: ${pct(r.pagaron_pct)}.` : 'Nadie ha escrito en estas fechas.');
const CSS = '<style>.emb th,.emb td{padding:9px 10px;text-align:right;border-bottom:1px solid var(--linea);font-variant-numeric:tabular-nums}.emb th:first-child,.emb td:first-child{text-align:left}.emb th{font-size:13px;font-weight:600;color:var(--suave)}.fem{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:14px 0 20px}.fem label{display:grid;gap:4px;font-size:14px}.fem input{min-height:40px;padding:0 10px;border:1px solid var(--linea);border-radius:10px;font:inherit}.emb small{color:var(--suave)}</style>';
/** El cuerpo de la página. r: resumenes(); l: los negocios de esas fechas. */
export function cuerpo(r, l) {
  const una = (titulo, x) => `<details style="margin-top:14px"><summary><b>${esc(titulo)}</b>. ${linea(x)}</summary>${tabla(x)}</details>`, nombre = Object.fromEntries(ETAPAS.map((e) => [e.clave, e.nombre])), vieron = Object.entries(r.todos.vieron).sort((a, b) => a[0] - b[0]);
  return `${CSS}<h1>Embudo del anuncio</h1><p><b>${linea(r.todos)}</b></p>
<form class="fem" method="get"><label>Escribió desde el<input type="date" name="desde" value="${esc(r.desde || '')}"></label><label>hasta el<input type="date" name="hasta" value="${esc(r.hasta || '')}"></label><button class="b1" type="submit">Ver</button></form>
${r.todos.escribieron ? `${tabla(r.todos)}
<h2 style="margin-top:26px">Cuántas publicaciones han visto</h2><div style="overflow-x:auto"><table class="emb" style="border-collapse:collapse"><thead><tr><th>Vieron</th><th>Negocios</th></tr></thead><tbody>${vieron.map(([g, k]) => `<tr><td>${Number(g) >= 30 ? 'Las 30' : `${g} a ${Number(g) + 2}`}</td><td>${k}</td></tr>`).join('')}</tbody></table></div>
<h2 style="margin-top:26px">Por giro</h2>${Object.entries(r.por_giro).map(([g, x]) => una(giroDe(g), x)).join('')}
<h2 style="margin-top:26px">Por anuncio</h2>${Object.entries(r.por_anuncio).map(([a, x]) => una(a === 'sin' ? 'WhatsApp no dijo cuál' : `Anuncio ${a}`, x)).join('')}
<h2 style="margin-top:26px">Uno por uno</h2><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse" class="emb"><thead><tr><th>Negocio</th><th>Escribió</th><th>Va en</th><th>Desde</th><th>Publicaciones que vio</th></tr></thead><tbody>${[...l].sort((a, b) => b.escribio - a.escribio).map((x) => `<tr><td>${esc(x.nombre || 'Todavía no dice su nombre')}</td><td>${cuando(x.escribio)}</td><td>${nombre[x.etapa]}</td><td>${cuando(x.fechas[x.etapa])}</td><td>${x.vio}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

/** El mismo candado que /arranque/carrusel (rutas.js, registrarArranque). */
async function operadorDe(c) {
  const { cuentaDe, pideCuenta, loginUrl } = await import('../cuentas/index.js'), cuenta = await cuentaDe(c).catch(() => null);
  if (cuenta?.operador) return { cuenta };
  const host = String(c.req.header('x-forwarded-host') || c.req.header('host') || '').split(':')[0];
  return { res: !cuenta && pideCuenta(c) ? c.redirect(loginUrl(`https://${host}/negocios/anuncio`), 302) : c.text('Solo para el equipo (operadores de timewins.ai).', 403) };
}
const igual = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };
const conLlave = (c) => igual(c.req.header('x-api-key'), config.entrevistaApiKey) || igual(c.req.header('x-clave'), process.env.PROSPECCION_WEBHOOK_CLAVE);

export function registrarEtapas(app, { operador = operadorDe, leer = losDelAnuncio, llave = conLlave } = {}) {
  const entre = (c) => ({ desde: esDia(c.req.query('desde')), hasta: esDia(c.req.query('hasta')) });
  app.get('/negocios/anuncio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    if (cuenta.operador !== 'general') return c.redirect('/negocios', 302);
    const { paginaSuelta } = await import('./negocios_pagina.js'), e = entre(c);
    try { const l = await leer(); return c.html(paginaSuelta('Embudo del anuncio', cuerpo(resumenes(l, e), l.filter((x) => (!e.desde || diaDe(x.escribio) >= e.desde) && (!e.hasta || diaDe(x.escribio) <= e.hasta)))), 200, SIN); }
    catch (err) { console.error('[anuncio etapas]', err.message); return c.html(paginaSuelta('Embudo del anuncio', '<h1>Embudo del anuncio</h1><p>No se pudo leer en este momento. Vuelve a intentarlo en unos minutos.</p>'), 502, SIN); }
  });
  app.get('/prospectos/v1/anuncio/etapas', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    try { return c.json(resumenes(await leer(), entre(c)), 200, SIN); } catch (err) { console.error('[anuncio etapas]', err.message); return c.json({ error: 'no se pudo leer' }, 502); }
  });
}
