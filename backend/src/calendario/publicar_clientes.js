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
// - Nunca dos veces: se aparta en la base antes de mandarla y va con un número de solicitud que el publicador no repite. Nunca a otro negocio: solo
//   se miran las cuentas ligadas a su sitio.
// - Si administra varias páginas, o la conectada no lleva su nombre, no sale nada hasta saber cuál es la suya.
// - Al rato se le pregunta al publicador si de verdad salió. Si no, llega un aviso al Telegram de Sebastián.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { fechaLocal } from '../mes/fechas.js';
import { aJson, conCambios, migrar, porReferencia } from './index.js';
import { DIR } from './clientes.js';

export const GRACIA_MIN = 15, INTENTOS = 3, ENTRE_INTENTOS_MIN = 4, REVISAR_MIN = 2, NO_ESTA_MIN = 6, RENDIRSE_MIN = 45;
const MERIDA_MS = 6 * 3600e3, MIN = 60e3;
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Con status si el publicador contestó; sin él, no se sabe si le llegó. */
export async function servicio(ruta, cuerpo, { espera = ruta.endsWith('/publicaciones') ? 200000 : 20000 } = {}) {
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

/** Sus cuentas del publicador: la de su liga para conectar y la de su sitio. Nunca por el nombre: otro negocio puede llamarse igual. → [cliente_id] */
async function cuentasDe(publica, { q }) {
  const suya = async (sql) => (await q(sql, [publica.dominio]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows.map((r) => r.id);
  const ids = [...await suya(`SELECT v.publicador_cliente_id AS id FROM publicacion_vigencia v JOIN sitios_vivos s ON s.entrevista_id=v.entrevista_id WHERE s.dominio=$1`),
    ...await suya(`SELECT publicador->>'cliente_id' AS id FROM sitios_vivos WHERE dominio=$1`)];
  return [...new Set(ids.filter(Boolean).map(String))];
}

const ESTADO = { inactiva: 'sin activar', vencida: 'vencida, hay que conectarla otra vez', revocada: 'sin permiso, hay que conectarla otra vez' };
/** Su Facebook y el Instagram de esa misma página, los dos activos. → { cliente_id, ids: [fb, ig], dice } | { falta } */
export async function susRedes(publica, { q = db.q, pedir = servicio } = {}) {
  const todas = [];
  const cuentas = await cuentasDe(publica, { q });
  if (!cuentas.length) return { falta: `no encuentro la cuenta del publicador de ${publica.dominio}` };
  for (const cliente_id of cuentas) for (const c of (await pedir('/v1/servicio/conexiones/listar', { cliente_id })).conexiones || []) if (['facebook', 'instagram'].includes(c.red)) todas.push({ ...c, cliente_id });
  const fb = todas.filter((c) => c.red === 'facebook'), lista = (l) => l.map((c) => `«${c.nombre}» (${c.pagina_id})`).join(', ');
  if (!fb.length) return { falta: 'todavía no conecta su Facebook', nunca: true };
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

const anotar = (q, token, dia, cambios) => q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], coalesce(decisiones->$2, '{}') || $3::jsonb), actualizado=now() WHERE token=$1`, [token, String(dia), aJson(cambios)]);

/** Cuándo la aprobó: corregirle el texto después no cuenta como volver a aprobarla. */
const aprobo = (d) => new Date(d.aprobada_en || d.en);
/** La de esa fecha, si ya es su hora. → { dia } publicada | { nada } | { falta } | { error } */
async function publicarUna(cal, publica, hoy, { ahora, q, pedir }) {
  const empezo = Date.now(), dia = Number(hoy.slice(8)), p = cal.publicaciones.find((x) => x.dia === dia), d = cal.decisiones?.[dia], e = d?.envio || {};
  if (hoy.slice(0, 7) !== cal.mes || !p || d?.estado !== 'aprobada' || (d.publicada_en && !e.reintentar)) return { nada: true };
  const hora = suHora(cal, dia, publica), pasaron = () => (ahora - hora + Date.now() - empezo) / MIN;
  if (pasaron() < 0 || !(aprobo(d) <= hora)) return { nada: true };
  const tarde = pasaron() >= GRACIA_MIN;
  if (e.avisado || (tarde ? d.publicada_en : (e.intentos || 0) >= INTENTOS || (e.en && ahora - new Date(e.en) < ENTRE_INTENTOS_MIN * MIN))) return { nada: true };
  let redes, error = null;
  try { redes = await susRedes(publica, { q, pedir }); } catch (err) { error = `no se pudieron revisar sus redes: ${String(err.message).slice(0, 250)}`; }
  // Estaba aprobada a tiempo y se le pasó la hora: se dice una vez, con el motivo. Que nunca haya conectado no es novedad: solo queda anotado.
  if (tarde) {
    error ||= redes.falta || 'el servidor no estuvo disponible a su hora';
    await anotar(q, cal.token, dia, { envio: { ...e, error, avisado: true, ...(redes?.nunca ? {} : { aviso: `⚠️ ${cal.negocio}: no salió la publicación del día ${dia}, que ya estaba aprobada. Motivo: ${error}` }) } });
    return { dia, error };
  }
  if (error) return { dia, error };
  if (redes.falta) return { dia, falta: redes.falta };
  // Un reintento va siempre a las mismas cuentas: en otras, el publicador no sabría que ya la tiene y saldría dos veces.
  if (e.ids && JSON.stringify([e.cliente_id, e.ids]) !== JSON.stringify([redes.cliente_id, redes.ids])) return { dia, error: 'sus cuentas cambiaron entre un intento y otro' };
  if (pasaron() >= GRACIA_MIN) return { nada: true };
  // Se aparta antes de mandarla, y se manda lo que quedó en la base en ese momento: si el dueño la cambió o la quitó en este segundo, gana él.
  const envio = { intentos: (e.intentos || 0) + 1, en: ahora.toISOString(), cliente_id: redes.cliente_id, ids: redes.ids, llego: Boolean(e.llego), ...(e.texto ? { texto: e.texto, imagen: e.imagen } : {}) };
  const mia = (await q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb), actualizado=now()
    WHERE token=$1 AND decisiones->$2->>'estado'='aprobada' AND (decisiones->$2->>'publicada_en' IS NULL OR decisiones->$2->'envio'->>'reintentar'='true') AND coalesce(decisiones->$2->>'aprobada_en', decisiones->$2->>'en')::timestamptz <= $4
    AND nullif(decisiones->$2->'envio', 'null') IS NOT DISTINCT FROM $5::jsonb RETURNING *`,
  [cal.token, String(dia), JSON.stringify({ publicada_en: ahora.toISOString(), envio }), hora, d.envio ? JSON.stringify(d.envio) : null])).rows[0];
  if (!mia) return { nada: true };
  // Los reintentos mandan lo mismo que el primero: si una red ya la tiene, la otra no puede salir distinta.
  if (!envio.texto) { const x = conCambios(mia).find((y) => y.dia === dia); envio.texto = x.texto; envio.imagen = x.imagen; }
  try {
    const r = await pedir('/v1/servicio/publicaciones', { cliente_id: redes.cliente_id, conexion_ids: redes.ids, texto: envio.texto, medios: [{ url: envio.imagen, tipo: 'imagen' }], directa: true, guardar_medios: true, codigo: sinPie(envio.texto), origen: 'calendario', solicitud_id: `${cal.referencia}:${dia}` });
    await anotar(q, cal.token, dia, { envio: { ...envio, llego: true, publicaciones: (r.publicaciones || []).map((y) => y.id).filter(Boolean) } });
    return { dia };
  } catch (err) {
    error = String(err.message).slice(0, 300);
    // Aunque conteste que no, puede haber guardado una de las dos. Por eso sigue apartada: si contestó (o no le llegó) se intenta otra vez con el
    // mismo número de solicitud, que no repite; si no contestó, no. Al final revisarSalidas averigua qué pasó y avisa.
    const ultimo = envio.intentos >= INTENTOS || pasaron() + ENTRE_INTENTOS_MIN >= GRACIA_MIN, llego = envio.llego || !err.nollego;
    console.error('[clientes] publicar', cal.referencia, dia, error);
    if (ultimo && !llego) await anotar(q, cal.token, dia, { publicada_en: null, envio: { ...envio, error, avisado: true, aviso: `⚠️ ${cal.negocio}: no salió la publicación del día ${dia}. ${error}` } });
    else await anotar(q, cal.token, dia, { envio: { ...envio, llego, error, ...(!ultimo && (err.status || err.nollego) ? { reintentar: true } : {}) } });
    return { dia, error };
  }
}

/**
 * ¿De verdad salieron? Se pregunta por cada cuenta con el mismo número de solicitud: el publicador contesta cómo va la que ya tiene. Si no la tiene,
 * la pregunta va como historia sin foto, que rechaza (400) antes de crear nada (publicador, comun/publicaciones.ts, crearPublicaciones).
 */
const NO_LA_TIENE = /historia lleva|no está activa|cuentas permitidas/;
async function revisarSalidas(cal, publica, { ahora, q, pedir }) {
  for (const [dia, d] of Object.entries(cal.decisiones || {})) {
    const e = d.envio;
    if (!d.publicada_en || !e?.ids || e.revisada || (e.reintentar && ahora - suHora(cal, dia, publica) < GRACIA_MIN * MIN)) continue;
    const van = (ahora - new Date(e.en)) / MIN;
    if (van < REVISAR_MIN) continue;
    const pubs = []; let noTiene = 0;
    for (const id of e.ids) await pedir('/v1/servicio/publicaciones', { cliente_id: e.cliente_id, conexion_ids: [id], texto: '-', medios: [], metadata: { historia: true }, solicitud_id: `${cal.referencia}:${dia}` }, { espera: 20000 }).then((r) => pubs.push(...(r.publicaciones || [])), (err) => { if (err.status === 400 && NO_LA_TIENE.test(err.message)) noTiene++; });
    const mal = pubs.filter((p) => ['error', 'cancelada', 'rechazada'].includes(p.estado)), bien = pubs.filter((p) => p.estado === 'publicada');
    // Acabó si todas tienen su final, o si ya pasó el tiempo que tarda en guardarlas y las que faltan no están.
    const acabo = mal.length + bien.length === pubs.length && pubs.length + (van >= NO_ESTA_MIN ? noTiene : 0) === e.ids.length;
    if (!acabo && van < RENDIRSE_MIN) continue;
    const ligas = Object.fromEntries(bien.map((p) => [p.red, p.permalink || null])), ninguna = noTiene === e.ids.length, todas = bien.length === e.ids.length;
    // Falló el primer intento y mientras tanto el dueño dijo que no: si de verdad no salió, es lo que quería.
    // Lo que dice ahora: pudo arrepentirse mientras se le preguntaba al publicador.
    const quiere = (await q('SELECT decisiones->$2->>\'estado\' AS estado FROM calendarios WHERE token=$1', [cal.token, dia])).rows[0]?.estado === 'aprobada';
    const nota = todas || (ninguna && !quiere) ? null : [...mal.map((p) => `${p.red}: ${p.error || p.estado}`), ...(pubs.length < e.ids.length ? [e.error || 'el publicador no confirmó que saliera en las dos redes'] : []), ...pubs.filter((p) => !mal.includes(p) && !bien.includes(p)).map((p) => `${p.red}: sigue ${p.estado}`)].join('. ');
    // Y si dijo que no pero el publicador ya la tenía, hay que decirlo: quitarla de sus redes solo se puede a mano.
    const falla = quiere || (!nota && !bien.length) ? nota : `El dueño pidió que no saliera, o un cambio, cuando ya estaba mandada: ${bien.length ? 'hay que quitarla a mano si no la quiere' : 'revisa sus redes por si salió'}${nota ? `. ${nota}` : ''}`;
    await anotar(q, cal.token, dia, { ...(ninguna ? { publicada_en: null } : {}), envio: { ...e, reintentar: false, revisada: ahora.toISOString(), ligas, error: falla, avisado: Boolean(falla),
      ...(falla ? { aviso: `⚠️ ${cal.negocio}, día ${dia}: ${bien.length ? `${todas ? '' : 'solo '}salió en ${bien.map((p) => p.red).join(' y ')}` : ninguna ? 'no salió' : 'no está confirmado que saliera'}. ${falla.slice(0, 500)}` } : {}) } });
    console.log(`[clientes] ${cal.referencia} día ${dia}: ${falla ? `PROBLEMA ${falla}` : `salió ${Object.values(ligas).join(' ')}`}`);
  }
}

/** Un aviso queda pendiente en la base hasta que se pudo mandar: si Telegram falla o el servidor se reinicia, sale en la vuelta siguiente. */
async function mandarAvisos(cal, { q, avisar }) {
  for (const [dia, d] of Object.entries(cal?.decisiones || {})) {
    if (!d?.envio?.aviso) continue;
    try { await avisar(d.envio.aviso); } catch (e) { console.error('[clientes] aviso', e.message); continue; }
    await q(`UPDATE calendarios SET decisiones = decisiones #- ARRAY[$2,'envio','aviso'] WHERE token=$1`, [cal.token, dia]);
  }
}

const aSebastian = async (texto) => { const A = await import('../senales/aviso.js'); if (A.listo()) await A.avisar(texto); else console.error('[clientes] aviso sin Telegram', texto); };
let corriendo = false;
/** Cada minuto. → lo que pasó con cada calendario al que le tocaba */
export async function pasadaClientes({ ahora = new Date(), q = db.q, pedir = servicio, avisar = aSebastian, dir = DIR } = {}) {
  if (corriendo) return [];
  corriendo = true;
  const out = [], ayer = fechaLocal(new Date(ahora - 864e5)), hoy = fechaLocal(ahora);
  try {
    await migrar({ q });
    const negocios = (await fs.readdir(dir, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name);
    for (const n of negocios) {
      for (const ref of [...new Set([ayer, hoy].map((f) => `cliente:${n}:${f.slice(0, 7)}`))]) {
        try {
          const cal = await porReferencia(ref), publica = cal && await comoPublica(cal, { dir });
          if (!publica) continue;
          // La de ayer ya no sale: se mira por si el servidor estuvo apagado hasta la medianoche y nadie supo que faltó.
          for (const f of [ayer, hoy]) {
            const r = await publicarUna(cal, publica, f, { ahora, q, pedir }).catch((e) => { console.error('[clientes]', ref, f, e.message); return { error: e.message }; });
            if (!r.nada) { out.push({ ref, ...r }); if (r.falta) console.log(`[clientes] ${ref} día ${r.dia}: no sale, ${r.falta}`); }
          }
          await revisarSalidas(await porReferencia(ref), publica, { ahora, q, pedir });
          await mandarAvisos(await porReferencia(ref), { q, avisar });
        } catch (e) { console.error('[clientes]', ref, e.message); out.push({ ref, error: e.message }); }
      }
    }
  } finally { corriendo = false; }
  return out;
}

/**
 * Sus publicaciones como las ve el dueño. Con el intento fallido y esperando el siguiente todavía no ha salido: puede decir que no. Y mientras
 * no se sepa que salió, no se le dice "Publicada".
 */
export const comoVan = (cal) => conCambios(cal).map((p) => {
  const e = cal.decisiones?.[p.dia]?.envio;
  if (!p.publicada || !e) return p;
  if (e.reintentar) return { ...p, publicada: null };
  return e.revisada ? (e.error && !Object.keys(e.ligas || {}).length ? { ...p, va: 'Revisando' } : p) : { ...p, va: 'Saliendo' };
});

/** Para la vista del equipo: cómo están sus redes, qué salió y qué se quedó sin salir. null si ese calendario no publica solo. */
export async function estado(cal, { ahora = new Date(), q = db.q, pedir = (r, b) => servicio(r, b, { espera: 5000 }), dir = DIR } = {}) {
  const publica = await comoPublica(cal, { dir });
  if (!publica) return null;
  const redes = await susRedes(publica, { q, pedir }).then((r) => (r.falta ? `Falta: ${r.falta}.` : `Conectadas: ${r.dice}.`)).catch((e) => `No se pudieron revisar ahora (${e.message}).`);
  const de = (f) => cal.publicaciones.map((p) => ({ dia: p.dia, ...cal.decisiones?.[p.dia] })).filter(f);
  return { hora: publica.hora, redes, salieron: de((d) => d.publicada_en && d.envio?.revisada && !d.envio.error).map((d) => ({ dia: d.dia, ligas: d.envio.ligas })), saliendo: de((d) => d.publicada_en && !d.envio?.revisada).map((d) => d.dia),
    problemas: de((d) => d.envio?.error && d.envio.avisado).map((d) => ({ dia: d.dia, error: d.envio.error })),
    tarde: de((d) => d.estado === 'aprobada' && !d.publicada_en && aprobo(d) > suHora(cal, d.dia, publica)).map((d) => d.dia) };
}

export function iniciar() {
  const vuelta = () => pasadaClientes().catch((e) => console.error('[clientes]', e.message));
  setTimeout(vuelta, 40000).unref?.(); setInterval(vuelta, MIN).unref?.();
}
