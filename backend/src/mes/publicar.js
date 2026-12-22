// Publicar en sus redes lo que el cliente aprobó (22-dic-2026): una publicación por día, a las 11 de la mañana de Mérida.
// Sale la de hoy si está aprobada; si no, la más vieja aprobada que se quedó atrás (pagó o aprobó a media mes). Nunca una de
// un día que no ha llegado ni una sin aprobar. Interruptor 'publicar_mes' (automaticos.js), APAGADO hasta que Sebastián diga.
import * as pdb from '../prospectos/db.js';
import * as edb from '../entrevista/db.js';
import { config } from '../config.js';
import { encendido } from '../prospectos/automaticos.js';
import { migrar as migrarCalendario, conCambios } from '../calendario/index.js';
import { migrarVenta } from './venta.js';

export const HORA_PUBLICA = 11;
const MERIDA_MS = 6 * 3600e3;
const local = (d) => new Date(new Date(d).getTime() - MERIDA_MS);
export const fechaLocal = (d) => local(d).toISOString().slice(0, 10);

async function servicio(ruta, cuerpo) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetch(`${config.publicadorUrl}${ruta}`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

/** La que toca hoy entre todos sus calendarios. cals: [{ token, mes, publicaciones, decisiones }] → { cal, p } | null */
export function laDeHoy(cals, ahora = new Date(), { cualquiera = false } = {}) {
  const hoy = fechaLocal(ahora);
  const todas = cals.flatMap((cal) => conCambios(cal).map((p) => ({ cal, p, fecha: `${cal.mes}-${String(p.dia).padStart(2, '0')}` }))).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!cualquiera && todas.some((x) => x.p.publicada && fechaLocal(x.p.publicada) === hoy)) return null; // una por día
  const puede = todas.filter((x) => x.p.decision === 'aprobada' && !x.p.publicada && (cualquiera || x.fecha <= hoy));
  return puede.find((x) => x.fecha === hoy) || puede[0] || null;
}

/** Publica la que toca de un negocio. → { folio, dia, mes } | { nada } | { error } */
export async function publicarUna(n, { ahora = new Date(), pedir = servicio, prueba = false, avisar = null } = {}) {
  await migrarCalendario();
  const cals = (await edb.q(`SELECT token, mes, publicaciones, decisiones FROM calendarios WHERE referencia LIKE $1`, [`prospecto:${n.folio}:%`])).rows;
  const x = laDeHoy(cals, ahora, { cualquiera: prueba });
  if (!x) return { nada: true };
  const poner = (cambios) => edb.q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb) WHERE token=$1`, [x.cal.token, String(x.p.dia), JSON.stringify(cambios)]);
  // Se aparta antes de publicar: dos pasadas a la vez no publican dos veces.
  const mia = (await edb.q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb) WHERE token=$1 AND decisiones->$2->>'estado'='aprobada' AND decisiones->$2->>'publicada_en' IS NULL RETURNING token`,
    [x.cal.token, String(x.p.dia), JSON.stringify({ publicada_en: ahora.toISOString() })])).rows[0];
  if (!mia) return { nada: true };
  if (prueba) return { folio: n.folio, dia: x.p.dia, mes: x.cal.mes, prueba: true };
  try {
    const { conexiones = [] } = await pedir('/v1/servicio/conexiones/listar', { cliente_id: n.publicador_cliente_id });
    const ids = conexiones.filter((c) => c.estado === 'activa' && ['facebook', 'instagram'].includes(c.red)).map((c) => c.id);
    if (!ids.length) throw new Error('no tiene cuentas activas');
    const r = await pedir('/v1/servicio/publicaciones', { cliente_id: n.publicador_cliente_id, conexion_ids: ids, texto: x.p.texto, medios: [{ url: x.p.video || x.p.imagen, tipo: x.p.video ? 'video' : 'imagen' }], directa: true, guardar_medios: true, origen: 'calendario', metadata: { calendario: x.cal.token, dia: x.p.dia } });
    await poner({ publicaciones: (r.publicaciones || []).map((p) => p.id).filter(Boolean) });
    return { folio: n.folio, dia: x.p.dia, mes: x.cal.mes };
  } catch (e) {
    // Puede haber salido: no se reintenta sola. Queda marcada con su error y se avisa al equipo.
    await poner({ error: String(e.message).slice(0, 300) });
    console.error('[mes] publicar', n.folio, e.message);
    avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
    await avisar(n, [`⚠️ No pude publicar la del día ${x.p.dia} de *${n.nombre}*: ${e.message.slice(0, 200)}`]).catch(() => {});
    return { folio: n.folio, error: e.message };
  }
}

export async function pasadaPublicar({ ahora = new Date(), prendido = encendido, ...deps } = {}) {
  const h = local(ahora).getUTCHours();
  if (h < HORA_PUBLICA || h >= HORA_PUBLICA + 8 || !(await prendido('publicar_mes'))) return [];
  await migrarVenta();
  await (await import('../prospectos/bienvenida.js')).migrarBienvenida();
  await (await import('../prospectos/suscripcion_prospecto.js')).migrarSuscripcion();
  const ns = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE pago_estado='pagado' AND NOT prueba AND NOT baja AND pausada IS NULL AND publicador_cliente_id IS NOT NULL AND redes_conectadas_en IS NOT NULL AND (plan_hasta IS NULL OR plan_hasta > $1)`, [ahora])).rows;
  const out = [];
  for (const n of ns) { const r = await publicarUna(n, { ahora, ...deps }); if (!r.nada) out.push(r); }
  return out;
}

/** Clientes al corriente: del día 20 en adelante se encarga su mes siguiente. */
export async function encargarSiguientes({ ahora = new Date(), encargar = null, mesSiguiente = null } = {}) {
  if (local(ahora).getUTCDate() < 20) return [];
  await migrarVenta();
  const G = await import('./generar.js'); encargar ||= G.encargar; mesSiguiente ||= G.mesSiguiente;
  await (await import('../prospectos/suscripcion_prospecto.js')).migrarSuscripcion();
  const mes = mesSiguiente(ahora);
  const ns = (await pdb.q(`SELECT n.id, n.folio FROM prospeccion.negocios n WHERE n.pago_estado='pagado' AND NOT n.prueba AND NOT n.baja AND n.pausada IS NULL AND (n.plan_hasta IS NULL OR n.plan_hasta > $1)
    AND EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.pagado_en IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.mes=$2)`, [new Date(`${mes}-01T06:00:00Z`), mes])).rows;
  for (const n of ns) { await encargar(n.id, { mes }); console.log(`[mes] ${n.folio} encargado para ${mes} (cliente)`); }
  return ns.map((n) => n.folio);
}
