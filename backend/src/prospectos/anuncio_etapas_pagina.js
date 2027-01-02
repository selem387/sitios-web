// El embudo del anuncio, para verlo (31-dic-2026): websites.timewins.ai/negocios/anuncio, con el mismo acceso que /arranque/carrusel (solo el operador
// general), y GET /prospectos/v1/anuncio/etapas con la llave interna, solo con números. Aquí nada se cambia y no salen teléfonos.
import crypto from 'node:crypto';
import { config } from '../config.js';
import { cuenta, ETAPAS, diaDe, losDelAnuncio, resumenes } from './anuncio_etapas.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SIN = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const GIRO = { cafeteria: 'Cafeterías', restaurante: 'Restaurantes', belleza: 'Salones de belleza' }, giroDe = (g) => GIRO[g] || g;
const pct = (x) => (x == null ? '' : `${String(x).replace(/\.0$/, '')}%`);
const cuando = (d) => (d ? new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'short' }) : '');
const esDia = (x) => (/^20\d\d-\d\d-\d\d$/.test(x || '') && !Number.isNaN(Date.parse(x)) ? x : null);

const tabla = (r) => `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse" class="emb"><thead><tr><th>Paso</th><th>Van aquí</th><th>Llegaron</th><th>Del paso anterior</th><th>De los que escribieron</th></tr></thead><tbody>${r.etapas.map((e) => `<tr><td>${e.nombre}${e.opcional ? ' <small>(se la puede saltar)</small>' : ''}</td><td>${e.estan}</td><td>${e.llegaron}</td><td>${pct(e.pct_de_la_anterior)}</td><td>${pct(e.pct_de_los_que_escribieron)}</td></tr>`).join('')}</tbody></table></div>`;
const linea = (r) => (r.escribieron ? `Escribieron ${r.escribieron} y ${r.pagaron === 1 ? 'pagó 1' : `pagaron ${r.pagaron}`}: ${pct(r.pagaron_pct)}.` : 'Nadie ha escrito en estas fechas.');
const CSS = '<style>.emb th,.emb td{padding:9px 10px;text-align:right;border-bottom:1px solid var(--linea);font-variant-numeric:tabular-nums}.emb th:first-child,.emb td:first-child{text-align:left}.emb th{font-size:13px;font-weight:600;color:var(--suave)}.fem{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:14px 0 20px}.fem label{display:grid;gap:4px;font-size:14px}.fem input{min-height:40px;padding:0 10px;border:1px solid var(--linea);border-radius:10px;font:inherit}.emb small{color:var(--suave)}</style>';
const pesos = (x, moneda) => (x == null ? '' : `$${Number(x).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${esc(moneda || '')}`);
/** Una tabla con cada anuncio: hasta dónde llegan los que trae y cuánto costó cada uno. Uno en el que se gastó y del que nadie escribió también sale. */
function porAnuncio(r, { costos = {}, titulos = {}, fuera = [] } = {}) {
  const hay = Object.keys(costos).length > 0, ids = [...new Set([...Object.keys(r.por_anuncio), ...Object.keys(costos)])].sort((a, b) => (r.por_anuncio[b]?.escribieron || 0) - (r.por_anuncio[a]?.escribieron || 0) || a.localeCompare(b));
  if (!ids.length && !fuera.length) return '';
  const llego = (x, k) => x?.etapas.find((e) => e.clave === k)?.llegaron || 0, cada = (g, n) => (g && n ? pesos(g.gasto / n, g.moneda) : '');
  const filas = ids.map((a) => { const x = r.por_anuncio[a], g = costos[a], nombre = a === 'sin' ? 'WhatsApp no dijo cuál' : g?.nombre || titulos[a] || 'Anuncio', e = llego(x, 'escribio'), p = llego(x, 'pago');
    return `<tr><td>${esc(nombre)}${a === 'sin' ? '' : ` <small>(${esc(a)})</small>`}</td><td>${e}</td><td>${llego(x, 'confirmo')}</td><td>${llego(x, 'planes')}</td><td>${p}</td>${hay ? `<td>${pesos(g?.gasto, g?.moneda)}</td><td>${cada(g, e)}</td><td>${cada(g, p)}</td>` : ''}</tr>`; }).join('');
  const tablaDe = ids.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse" class="emb"><thead><tr><th>Anuncio</th><th>Escribieron</th><th>Confirmaron</th><th>Vieron los planes</th><th>Pagaron</th>${hay ? '<th>Gastado</th><th>Por cada uno que escribió</th><th>Por cada uno que pagó</th>' : ''}</tr></thead><tbody>${filas}</tbody></table></div>` : '';
  const nombreDe = (f) => esc(f.titulo || (f.anuncio === 'sin' ? 'uno que WhatsApp no dijo' : 'un anuncio')) + (f.anuncio === 'sin' ? '' : ` (${esc(f.anuncio)})`);
  return `<h2 style="margin-top:26px">Por anuncio</h2>${tablaDe}${hay ? '' : '<p>Lo gastado en cada uno sale aquí cuando se conecte la cuenta de anuncios.</p>'}${hay ? '<p>Lo que costó cada uno se saca entre los que entraron al embudo en estas fechas.</p>' : ''}${fuera.length ? `<p>Tocaron un anuncio y no entraron al embudo: ${fuera.map((f) => `${f.personas} de ${nombreDe(f)}${f.sin_alta ? ', que no está dado de alta' : ''}`).join('; ')}.</p>` : ''}`;
}
/** Cómo van los avisos a Meta. */
function avisosMeta(m) {
  if (!m) return '';
  const por = m.por || {}, n = (k) => por[k] || 0;
  return `<h2 style="margin-top:26px">Avisos a Meta</h2><p>${m.prendido ? (m.faltan.length ? 'Encendidos, pero todavía no sale ninguno: falta conectar Meta.' : 'Encendidos.') : 'Apagados: no sale ninguno.'}${Object.keys(por).length ? ` Recibidos ${n('enviado')}, rechazados ${n('rechazado')}, por volver a intentar ${n('pendiente')}, sin confirmar ${n('sin_confirmar')}.` : ''}${m.pagos_sin_navegador ? ` No se pudo avisar de ${m.pagos_sin_navegador} ${m.pagos_sin_navegador === 1 ? 'pago' : 'pagos'}: pagaron sin abrir antes su calendario.` : ''}</p>`;
}
/** El cuerpo de la página. r: resumenes(); l: los negocios de esas fechas; mas: { costos, titulos, fuera, meta }. */
export function cuerpo(r, l, mas = {}) {
  const una = (titulo, x) => `<details style="margin-top:14px"><summary><b>${esc(titulo)}</b>. ${linea(x)}</summary>${tabla(x)}</details>`, nombre = Object.fromEntries(ETAPAS.map((e) => [e.clave, e.nombre])), vieron = Object.entries(r.todos.vieron).sort((a, b) => a[0] - b[0]);
  return `${CSS}<h1>Embudo del anuncio</h1><p><b>${linea(r.todos)}</b></p>
<form class="fem" method="get"><label>Escribió desde el<input type="date" name="desde" value="${esc(r.desde || '')}"></label><label>hasta el<input type="date" name="hasta" value="${esc(r.hasta || '')}"></label><button class="b1" type="submit">Ver</button></form>
${r.todos.escribieron ? `${tabla(r.todos)}
<h2 style="margin-top:26px">Cuántas publicaciones han visto</h2><div style="overflow-x:auto"><table class="emb" style="border-collapse:collapse"><thead><tr><th>Vieron</th><th>Negocios</th></tr></thead><tbody>${vieron.map(([g, k]) => `<tr><td>${Number(g) >= 30 ? 'Las 30' : `${g} a ${Number(g) + 2}`}</td><td>${k}</td></tr>`).join('')}</tbody></table></div>
<h2 style="margin-top:26px">Por giro</h2>${Object.entries(r.por_giro).map(([g, x]) => una(giroDe(g), x)).join('')}
${porAnuncio(r, mas)}
<h2 style="margin-top:26px">Uno por uno</h2><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse" class="emb"><thead><tr><th>Negocio</th><th>Escribió</th><th>Va en</th><th>Desde</th><th>Publicaciones que vio</th></tr></thead><tbody>${[...l].sort((a, b) => b.escribio - a.escribio).map((x) => `<tr><td>${esc(x.nombre || 'Todavía no dice su nombre')}</td><td>${cuando(x.escribio)}</td><td>${nombre[x.etapa]}</td><td>${cuando(x.fechas[x.etapa])}</td><td>${x.vio}</td></tr>`).join('')}</tbody></table></div>` : porAnuncio(r, mas)}${l.some((x) => !cuenta(x)) ? `<p>En estos números no cuentan ${l.filter((x) => !cuenta(x)).length} de prueba o que ya eran clientes.</p>` : ''}${avisosMeta(mas.meta)}`;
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

/** Lo gastado, los que no entraron y cómo van los avisos. Si algo de esto falla, los números del embudo salen igual. */
async function extra(e, l) {
  const titulos = Object.fromEntries(l.filter((x) => x.anuncio && x.titulo).map((x) => [x.anuncio, x.titulo])), si = (f, no) => f().catch((err) => { console.error('[anuncio etapas]', err.message); return no; });
  const M = await import('./anuncio_meta.js'), C = await import('./anuncio_clics.js');
  const [costos, fuera, meta] = await Promise.all([si(() => M.costos(e), {}), si(() => C.fueraDelEmbudo(e), []), si(() => M.estadoMeta(), null)]);
  return { titulos, costos, fuera, meta };
}
export function registrarEtapas(app, { operador = operadorDe, leer = losDelAnuncio, llave = conLlave } = {}) {
  const entre = (c) => ({ desde: esDia(c.req.query('desde')), hasta: esDia(c.req.query('hasta')) });
  app.get('/negocios/anuncio', async (c) => {
    const { cuenta, res } = await operador(c);
    if (res) return res;
    if (cuenta.operador !== 'general') return c.redirect('/negocios', 302);
    const { paginaSuelta } = await import('./negocios_pagina.js'), e = entre(c);
    try { const l = await leer(), mas = await extra(e, l); return c.html(paginaSuelta('Embudo del anuncio', cuerpo(resumenes(l, e), l.filter((x) => (!e.desde || diaDe(x.escribio) >= e.desde) && (!e.hasta || diaDe(x.escribio) <= e.hasta)), mas)), 200, SIN); }
    catch (err) { console.error('[anuncio etapas]', err.message); return c.html(paginaSuelta('Embudo del anuncio', '<h1>Embudo del anuncio</h1><p>No se pudo leer en este momento. Vuelve a intentarlo en unos minutos.</p>'), 502, SIN); }
  });
  app.get('/prospectos/v1/anuncio/etapas', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    try { const e = entre(c), l = await leer(), { costos, fuera } = await extra(e, l); return c.json({ ...resumenes(l, e), costos, fuera }, 200, SIN); } catch (err) { console.error('[anuncio etapas]', err.message); return c.json({ error: 'no se pudo leer' }, 502); }
  });
}
