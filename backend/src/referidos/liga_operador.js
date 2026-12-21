// Liga para que el cliente conecte su Facebook, dada al operador (21-dic-2026, Sebastián por voz).
// "El login de Facebook no lo puede hacer el operador porque no le va a dar el cliente su contraseña": cuando empieza la
// publicación, el operador recibe la liga y se la manda al cliente por WhatsApp, de forma personal. El cliente la abre en
// su celular, entra con su Facebook y da el permiso para la página de su negocio.
// - POST /chat/v1/redes/liga {usuario_id} (solo operadores) → { url, modo, dura_dias }: liga nueva para esa página.
// - El chat web, a quien entra como operador, le muestra junto a cada liga de conexión cómo mandársela al cliente.
// La liga que dura días (url_compartible) la da el publicador desde su PR 14; sin él llega la de Meta, que vence en 20 min.
import * as db from '../entrevista/db.js';
import { HttpError } from '../util.js';
import { ligaMeta } from './index.js';

export const esCompartible = (meta) => Boolean(meta?.url) && (meta.modo === 'socio' || /\/conectar\/[A-Za-z0-9_-]{10,}$/.test(meta.url));

/** Última entrevista de una página (conversación). */
async function entrevistaDe(usuarioId, { q = db.q } = {}) {
  const r = (await q(`SELECT id FROM entrevistas WHERE usuario_id=$1 AND estado <> 'cancelada' ORDER BY creado DESC LIMIT 1`, [usuarioId])).rows[0];
  return r ? db.obtener(r.id) : null;
}

/** Liga para conectar Facebook e Instagram de una página. → { url, modo, compartible } | null */
export async function ligaDePagina(usuarioId, { fetchFn = fetch, q = db.q, obtener = null } = {}) {
  const e = obtener ? await obtener(usuarioId) : await entrevistaDe(usuarioId, { q });
  if (!e) return null;
  const meta = await ligaMeta(e, { fetchFn, q });
  return meta ? { url: meta.url, modo: meta.modo, compartible: esCompartible(meta), cliente_id: meta.cliente_id } : null;
}

/** Texto para el operador (lo que va a ver si pide la liga). */
export function textoOperador(url, compartible) {
  return `Esta liga es para el dueño del negocio. Mándasela por WhatsApp, de forma personal: él la abre en su celular, entra con su Facebook y da el permiso para la página de su negocio (no su perfil personal). No le pidas su contraseña.${compartible ? ' La liga sirve 30 días.' : ' Esta liga vence en 20 minutos.'}\n${url}`;
}

/** Ruta para el chat web: wrap convierte el resultado en JSON y los HttpError en su estado. */
export function rutasLigaOperador(app, wrap, { auth, puedeVer, fetchFn = fetch, q = db.q, obtener = null } = {}) {
  app.post('/chat/v1/redes/liga', wrap(async (c) => {
    const cuenta = await auth(c);
    if (!cuenta?.operador) throw new HttpError(403, 'Solo los operadores piden la liga para mandársela al cliente.');
    const b = await c.req.json().catch(() => ({}));
    const u = String(b.usuario_id || '');
    if (!/^(web-[a-z0-9-]{8,60}|tg-\d{1,20})$/.test(u)) throw new HttpError(400, 'página inválida');
    if (!(await puedeVer(cuenta, u))) throw new HttpError(403, 'Esta página no es tuya.');
    const r = await ligaDePagina(u, { fetchFn, q, obtener });
    if (!r) throw new HttpError(404, 'Esta página todavía no tiene conversación.');
    return { url: r.url, modo: r.modo, dura_dias: r.compartible ? 30 : 0, texto: textoOperador(r.url, r.compartible) };
  }));
}

/**
 * La Trankera (21-dic-2026): Sebastián pidió la liga para que el dueño conecte su Facebook. Se saca una sola vez, cuando el
 * publicador ya da la liga que dura días, y queda en el registro del servicio ("[redes trankera]"). No se le manda a nadie.
 */
export async function ligaTrankera({ q = db.q, fetchFn = fetch, log = console.log, obtener = db.obtener } = {}) {
  const sv = (await q(`SELECT id, entrevista_id, publicador FROM sitios_vivos WHERE dominio='latrankera.com.mx' ORDER BY id DESC LIMIT 1`)).rows[0];
  if (!sv) { log('[redes trankera] sin sitio latrankera.com.mx'); return { listo: true }; }
  const e = await obtener(sv.entrevista_id);
  if (!e) { log('[redes trankera] sin entrevista'); return { listo: true }; }
  const meta = await ligaMeta(e, { fetchFn, q });
  // v2 (21-dic-2026): la liga /conectar/ del publicador, que abre el botón de Facebook de Publicador TimeWins.
  if (!/\/conectar\/[A-Za-z0-9_-]{10,}$/.test(meta?.url || '')) { log('[redes trankera] el publicador todavía no da la liga /conectar; se reintenta'); return { listo: false }; }
  const propia = sv.publicador?.cliente_id;
  log(`[redes trankera] liga ${meta.url} modo ${meta.modo} cliente ${meta.cliente_id}${propia && propia !== meta.cliente_id ? ` OJO: el sitio tiene otra cuenta del publicador (${propia})` : ''} | llaves del sitio en el publicador: ${Object.keys(sv.publicador || {}).join(',') || 'ninguna'}`);
  return { listo: true, url: meta.url };
}

export function iniciarLigaTrankera({ unaVez }) {
  let hecho = false;
  const correr = async () => {
    if (hecho) return;
    try {
      await unaVez('liga_redes_trankera_v2', async () => {
        const r = await ligaTrankera();
        if (!r.listo) throw new Error('reintentar');
        return r;
      });
      hecho = true;
    } catch (err) { if (err.message !== 'reintentar') console.error('[redes trankera]', err.message); }
  };
  setTimeout(correr, 90000).unref?.();
  const t = setInterval(() => { if (hecho) clearInterval(t); else correr(); }, 10 * 60000);
  t.unref?.();
}
