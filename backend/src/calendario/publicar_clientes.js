// Publicar en sus redes lo que aprobó un cliente que no viene de Prospectos (2-ene-2027). Sebastián, 31-dic-2026, a "programar las 30 en
// cuanto conecten las dos redes": "Sí, está bien.". El primero es La Trankera. Los de Prospectos salen por mes/publicar.js y aquí no se tocan.
//
// Solo los negocios cuya carpeta dice cómo, en clientes/<negocio>/<mes>.json:
//   "publica": { "hora": "12:00", "dominio": "latrankera.com.mx", "pagina": "trankera", "pagina_id": null }
// - hora: de Mérida. dominio: el de su sitio, para saber cuál es su cuenta del publicador. pagina: lo que debe decir el nombre de su página.
//   pagina_id: el número de su página de Facebook, cuando haya que escogerla a mano.
//
// Qué sale: la de hoy, aprobada antes de su hora, con el texto que dejó el dueño, en su Facebook y su Instagram. Las dos o ninguna.
// - Un día cuya hora ya pasó no sale solo. Los GRACIA_MIN minutos son para cuando el servidor estaba reiniciándose o el publicador no contestó.
// - Nunca dos veces: se aparta en la base antes de mandarla y va con un número de solicitud que el publicador no repite.
// - Si administra varias páginas, o la conectada no lleva su nombre, no sale nada hasta saber cuál es la suya.
// - Al rato se le pregunta al publicador si de verdad salió. Si no, llega un aviso al Telegram de Sebastián.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { fechaLocal } from '../mes/fechas.js';
import { conCambios, migrar, porReferencia } from './index.js';
import { DIR } from './clientes.js';

export const GRACIA_MIN = 15, INTENTOS = 3, ENTRE_INTENTOS_MIN = 4, REVISAR_MIN = 2, RENDIRSE_MIN = 45;
const MERIDA_MS = 6 * 3600e3, MIN = 60e3;
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Con status si el publicador contestó; sin él, no se sabe si le llegó. */
export async function servicio(ruta, cuerpo, { espera = 200000 } = {}) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw Object.assign(new Error('falta PUBLICADOR_SERVICIO_CLAVE'), { status: 0, nollego: true });
  const r = await fetch(`${config.publicadorUrl}${ruta}`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(espera) })
    .catch((e) => { throw Object.assign(new Error(e.cause?.code || e.message), { nollego: ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(e.cause?.code) }); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`publicador ${r.status}: ${String(j.error || '').slice(0, 200)}`), { status: r.status });
  return j;
}

/** Cómo publica ese calendario, o null si no publica solo. */
export async function comoPublica(cal, { dir = DIR } = {}) {
  const m = /^cliente:([a-z0-9-]{2,40}):(20\d\d-\d\d)$/.exec(cal?.referencia || '');
  if (!m) return null;
  const p = JSON.parse(await fs.readFile(path.join(dir, m[1], `${m[2]}.json`), 'utf8').catch(() => '{}')).publica;
  return p && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.hora || '') && p.dominio && norm(p.pagina).length >= 4 ? p : null;
}

/** La hora a la que le toca a ese día. */
export const suHora = (cal, dia, publica) => new Date(Date.parse(`${cal.mes}-${String(dia).padStart(2, '0')}T${publica.hora}:00Z`) + MERIDA_MS);

/** Sus cuentas del publicador: la de su sitio, la de su liga para conectar y las que lleven su nombre. → [cliente_id] */
async function cuentasDe(publica, { q, pedir }) {
  const suya = async (sql) => (await q(sql, [publica.dominio]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows.map((r) => r.id);
  const ids = [...await suya(`SELECT v.publicador_cliente_id AS id FROM publicacion_vigencia v JOIN sitios_vivos s ON s.entrevista_id=v.entrevista_id WHERE s.dominio=$1`),
    ...await suya(`SELECT publicador->>'cliente_id' AS id FROM sitios_vivos WHERE dominio=$1`),
    ...((await pedir('/v1/servicio/empresas/buscar', { nombre: publica.pagina })).empresas || []).map((e) => e.cliente_id)];
  return [...new Set(ids.filter(Boolean).map(String))];
}

const ESTADO = { inactiva: 'sin activar', vencida: 'vencida, hay que conectarla otra vez', revocada: 'sin permiso, hay que conectarla otra vez' };
/** Su Facebook y el Instagram de esa misma página, los dos activos. → { cliente_id, ids: [fb, ig], dice } | { falta } */
export async function susRedes(publica, { q = db.q, pedir = servicio } = {}) {
  const todas = [];
  for (const cliente_id of await cuentasDe(publica, { q, pedir })) for (const c of (await pedir('/v1/servicio/conexiones/listar', { cliente_id })).conexiones || []) if (['facebook', 'instagram'].includes(c.red)) todas.push({ ...c, cliente_id });
  const fb = todas.filter((c) => c.red === 'facebook'), lista = (l) => l.map((c) => `«${c.nombre}» (${c.pagina_id})`).join(', ');
  if (!fb.length) return { falta: 'todavía no conecta su Facebook' };
  const suyas = fb.filter((c) => (publica.pagina_id ? String(c.pagina_id) === String(publica.pagina_id) : norm(c.nombre).includes(norm(publica.pagina))));
  const paginas = new Set(suyas.map((c) => String(c.pagina_id)));
  if (!paginas.size) return { falta: `conectó ${lista(fb)} y ninguna dice «${publica.pagina}»: falta saber cuál es la suya` };
  if (paginas.size > 1) return { falta: `hay varias páginas con su nombre, ${lista(suyas)}: falta saber cuál es la suya` };
  // La misma página puede estar en dos cuentas del publicador: sirve la que la tenga activa con su Instagram.
  const par = (f) => ({ f, i: todas.filter((c) => c.red === 'instagram' && c.cliente_id === f.cliente_id && String(c.pagina_id) === String(f.pagina_id)) });
  const pares = suyas.map(par), listo = pares.find(({ f, i }) => f.estado === 'activa' && i.length === 1 && i[0].estado === 'activa');
  if (listo) return { cliente_id: listo.f.cliente_id, ids: [listo.f.id, listo.i[0].id], dice: `Facebook «${listo.f.nombre}» e Instagram ${listo.i[0].usuario || `«${listo.i[0].nombre}»`}` };
  const { f, i } = pares.find((p) => p.f.estado === 'activa') || pares[0];
  if (f.estado !== 'activa') return { falta: `su página «${f.nombre}» está ${ESTADO[f.estado] || f.estado}${f.estado === 'inactiva' && fb.length > 1 ? `: administra varias, ${lista(fb)}, y falta confirmar cuál es la suya` : ''}` };
  if (!i.length) return { falta: `su página «${f.nombre}» no tiene un Instagram ligado` };
  return { falta: i.length > 1 ? 'su página tiene más de un Instagram' : `su Instagram ${i[0].usuario || i[0].nombre} está ${ESTADO[i[0].estado] || i[0].estado}` };
}

/**
 * El publicador le agrega a cada texto "Escríbenos por WhatsApp... y menciona el código" cuando la cuenta tiene número, salvo que el texto ya
 * traiga su código (publicador, comun/whatsapp.ts, conPie). Aquí sale tal como lo aprobó el dueño: su código es la palabra más larga del texto.
 */
export const sinPie = (texto) => texto.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '');

const anotar = (q, token, dia, cambios) => q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], coalesce(decisiones->$2, '{}') || $3::jsonb), actualizado=now() WHERE token=$1`, [token, String(dia), JSON.stringify(cambios)]);

/** La de hoy, si ya es su hora. → { dia } publicada | { nada } | { falta } | { error } */
async function publicarHoy(cal, publica, { ahora, q, pedir, avisar }) {
  const hoy = fechaLocal(ahora), dia = Number(hoy.slice(8)), p = cal.publicaciones.find((x) => x.dia === dia), d = cal.decisiones?.[dia];
  if (hoy.slice(0, 7) !== cal.mes || !p || d?.estado !== 'aprobada' || d.publicada_en) return { nada: true };
  const hora = suHora(cal, dia, publica), pasaron = (ahora - hora) / MIN, e = d.envio || {};
  if (pasaron < 0 || pasaron >= GRACIA_MIN || !(new Date(d.en) <= hora)) return { nada: true };
  if ((e.intentos || 0) >= INTENTOS || (e.en && ahora - new Date(e.en) < ENTRE_INTENTOS_MIN * MIN)) return { nada: true };
  let redes;
  try { redes = await susRedes(publica, { q, pedir }); } catch (err) {
    const error = `no se pudieron revisar sus redes: ${String(err.message).slice(0, 250)}`;
    if (pasaron >= GRACIA_MIN - 2 && !e.avisado) { await anotar(q, cal.token, dia, { envio: { ...e, error, avisado: true } }); await avisar(`⚠️ ${cal.negocio}: no salió la publicación del día ${dia}; ${error}`); }
    return { dia, error };
  }
  if (redes.falta) return { dia, falta: redes.falta };
  // Se aparta antes de mandarla, y se manda lo que quedó en la base en ese momento: si el dueño la cambió o la quitó en este segundo, gana él.
  const envio = { intentos: (e.intentos || 0) + 1, en: ahora.toISOString(), cliente_id: redes.cliente_id, ids: redes.ids };
  const mia = (await q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb), actualizado=now()
    WHERE token=$1 AND decisiones->$2->>'estado'='aprobada' AND decisiones->$2->>'publicada_en' IS NULL AND (decisiones->$2->>'en')::timestamptz <= $4 RETURNING *`,
  [cal.token, String(dia), JSON.stringify({ publicada_en: ahora.toISOString(), envio }), hora])).rows[0];
  if (!mia) return { nada: true };
  const x = conCambios(mia).find((y) => y.dia === dia);
  try {
    const r = await pedir('/v1/servicio/publicaciones', { cliente_id: redes.cliente_id, conexion_ids: redes.ids, texto: x.texto, medios: [{ url: x.imagen, tipo: 'imagen' }], directa: true, guardar_medios: true, codigo: sinPie(x.texto), origen: 'calendario', solicitud_id: `${cal.referencia}:${dia}` });
    const publicaciones = (r.publicaciones || []).map((y) => y.id).filter(Boolean);
    await anotar(q, cal.token, dia, { envio: { ...envio, publicaciones } });
    return { dia };
  } catch (err) {
    const error = String(err.message).slice(0, 300), ultimo = envio.intentos >= INTENTOS || pasaron + ENTRE_INTENTOS_MIN >= GRACIA_MIN;
    // Si contestó que no, no salió: se suelta para intentar otra vez, con el mismo número de solicitud. Si no contestó, o en el último intento se
    // cayó a la mitad (500), puede haber salido: se queda apartada y revisarSalidas averigua.
    const suelta = Boolean(err.nollego || (err.status && !(ultimo && err.status >= 500)));
    await anotar(q, cal.token, dia, { envio: { ...envio, error }, ...(suelta ? { publicada_en: null } : {}) });
    console.error('[clientes] publicar', cal.referencia, dia, error);
    if (suelta && ultimo) await avisar(`⚠️ ${cal.negocio}: no salió la publicación del día ${dia}. ${error}`);
    return { dia, error };
  }
}

/**
 * ¿De verdad salieron? Se pregunta por cada cuenta con el mismo número de solicitud: el publicador contesta cómo va la que ya tiene. Si no la tiene,
 * la pregunta va como historia sin foto, que rechaza antes de crear nada (publicador, comun/publicaciones.ts, crearPublicaciones).
 */
async function revisarSalidas(cal, { ahora, q, pedir, avisar }) {
  for (const [dia, d] of Object.entries(cal.decisiones || {})) {
    const e = d.envio;
    if (!d.publicada_en || !e?.ids || e.revisada) continue;
    const van = (ahora - new Date(e.en)) / MIN;
    if (van < REVISAR_MIN) continue;
    const pubs = [];
    for (const id of e.ids) await pedir('/v1/servicio/publicaciones', { cliente_id: e.cliente_id, conexion_ids: [id], texto: '-', medios: [], metadata: { historia: true }, solicitud_id: `${cal.referencia}:${dia}` }).then((r) => pubs.push(...(r.publicaciones || [])), () => {});
    const mal = pubs.filter((p) => ['error', 'cancelada', 'rechazada'].includes(p.estado)), bien = pubs.filter((p) => p.estado === 'publicada');
    const todas = pubs.length === e.ids.length, acabo = todas && mal.length + bien.length === pubs.length;
    if (!acabo && van < RENDIRSE_MIN) continue;
    const ligas = Object.fromEntries(bien.map((p) => [p.red, p.permalink || null])), falla = bien.length === e.ids.length ? null : mal.map((p) => `${p.red}: ${p.error || p.estado}`).join('. ') || e.error || 'el publicador no confirmó que saliera en las dos redes';
    await anotar(q, cal.token, dia, { envio: { ...e, revisada: ahora.toISOString(), ligas, error: falla } });
    console.log(`[clientes] ${cal.referencia} día ${dia}: ${falla ? `PROBLEMA ${falla}` : `salió ${Object.values(ligas).join(' ')}`}`);
    if (falla) await avisar(`⚠️ ${cal.negocio}, día ${dia}: ${bien.length ? `salió en ${bien.map((p) => p.red).join(' y ')}, pero hubo un problema` : 'no está confirmado que saliera'}. ${falla.slice(0, 500)}`);
  }
}

const aSebastian = async (texto) => { const A = await import('../senales/aviso.js'); if (A.listo()) await A.avisar(texto); else console.error('[clientes] aviso sin Telegram', texto); };
let corriendo = false;
/** Cada minuto. → lo que pasó con cada calendario al que le tocaba */
export async function pasadaClientes({ ahora = new Date(), q = db.q, pedir = servicio, avisar = aSebastian, dir = DIR } = {}) {
  if (corriendo) return [];
  corriendo = true;
  const out = [], avisa = (t) => Promise.resolve(avisar(t)).catch((e) => console.error('[clientes] aviso', e.message));
  try {
    await migrar({ q });
    const negocios = (await fs.readdir(dir, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name);
    for (const n of negocios) {
      for (const ref of [...new Set([`cliente:${n}:${fechaLocal(new Date(ahora - 864e5)).slice(0, 7)}`, `cliente:${n}:${fechaLocal(ahora).slice(0, 7)}`])]) {
        try {
          const cal = await porReferencia(ref), publica = cal && await comoPublica(cal, { dir });
          if (!publica) continue;
          const r = await publicarHoy(cal, publica, { ahora, q, pedir, avisar: avisa });
          if (!r.nada) { out.push({ ref, ...r }); if (r.falta) console.log(`[clientes] ${ref} día ${r.dia}: no sale, ${r.falta}`); }
          await revisarSalidas(await porReferencia(ref), { ahora, q, pedir, avisar: avisa });
        } catch (e) { console.error('[clientes]', ref, e.message); out.push({ ref, error: e.message }); }
      }
    }
  } finally { corriendo = false; }
  return out;
}

/** Para la vista del equipo: cómo están sus redes, qué salió y qué se quedó sin salir. null si ese calendario no publica solo. */
export async function estado(cal, { ahora = new Date(), q = db.q, pedir = (r, b) => servicio(r, b, { espera: 5000 }), dir = DIR } = {}) {
  const publica = await comoPublica(cal, { dir });
  if (!publica) return null;
  const redes = await susRedes(publica, { q, pedir }).then((r) => (r.falta ? `Falta: ${r.falta}.` : `Conectadas: ${r.dice}.`)).catch((e) => `No se pudieron revisar ahora (${e.message}).`);
  const de = (f) => cal.publicaciones.map((p) => ({ dia: p.dia, ...cal.decisiones?.[p.dia] })).filter(f);
  return { hora: publica.hora, redes, salieron: de((d) => d.publicada_en && d.envio?.revisada && !d.envio.error).map((d) => ({ dia: d.dia, ligas: d.envio.ligas })), saliendo: de((d) => d.publicada_en && !d.envio?.revisada).map((d) => d.dia),
    problemas: de((d) => d.envio?.error && (d.envio.revisada || !d.publicada_en)).map((d) => ({ dia: d.dia, error: d.envio.error })),
    tarde: de((d) => d.estado === 'aprobada' && !d.publicada_en && !d.envio && ahora - suHora(cal, d.dia, publica) >= GRACIA_MIN * MIN).map((d) => d.dia) };
}

export function iniciar() {
  const vuelta = () => pasadaClientes().catch((e) => console.error('[clientes]', e.message));
  setTimeout(vuelta, 40000).unref?.(); setInterval(vuelta, MIN).unref?.();
}
