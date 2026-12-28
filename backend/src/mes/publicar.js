// Publicar en sus redes lo que el cliente aprobó (22-dic-2026): una publicación por día, a la hora que le toca según su giro
// (horarios.js, hora de Mérida); los calendarios de antes, a las 11.
// Sale la de hoy si está aprobada; si no, la más vieja aprobada que se quedó atrás (pagó o aprobó a media mes). Nunca una de
// un día que no ha llegado ni una sin aprobar. La primera de cada cliente sale en cuanto se conecta (publicarPrimera). Interruptor 'publicar_mes' (automaticos.js), encendido el 23-dic-2026 (encenderPublicarUnaVez).
import * as pdb from '../prospectos/db.js';
import * as edb from '../entrevista/db.js';
import { config } from '../config.js';
import { encendido, cambiar, interruptores } from '../prospectos/automaticos.js';
import { migrar as migrarCalendario, conCambios } from '../calendario/index.js';
import { migrarVenta } from './venta.js';
import { cualDia, fechaDe, fechaLocal, horaDe, sumarDias } from './fechas.js';
import { anotarPublicada } from './resultados.js';
import { redUnica } from '../prospectos/oferta.js';

export { fechaLocal };
/** Si el servidor estuvo apagado a su hora, todavía sale en las 8 horas que siguen, y nunca después de las 10 de la noche. */
export const ESPERA_MIN = 8 * 60, FIN_MIN = 22 * 60;
const MERIDA_MS = 6 * 3600e3;
const local = (d) => new Date(new Date(d).getTime() - MERIDA_MS);

async function servicio(ruta, cuerpo) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetch(`${config.publicadorUrl}${ruta}`, { method: 'POST', headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

/** La que toca hoy entre todos sus calendarios. cals: [{ token, mes, flotante, inicio, agenda, publicaciones, decisiones }] → { cal, p } | null */
export function laDeHoy(cals, ahora = new Date(), { cualquiera = false } = {}) {
  const hoy = fechaLocal(ahora);
  const todas = cals.flatMap((cal) => conCambios(cal).map((p) => ({ cal, p, fecha: fechaDe(cal, p.dia) }))).filter((x) => x.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!cualquiera && todas.some((x) => x.p.publicada && fechaLocal(x.p.publicada) === hoy)) return null; // una por día
  const puede = todas.filter((x) => x.p.decision === 'aprobada' && !x.p.publicada && (cualquiera || (x.fecha <= hoy && !(x.p.vence < hoy)))); // la de una fiesta que ya pasó no sale
  return puede.find((x) => x.fecha === hoy) || puede[0] || null;
}

/** ¿Se puede publicar? Falso solo si esa publicación anuncia algo que ya nadie confirma. */
async function ofertaSigue(n, x, ahora) {
  const p = (await pdb.q(`SELECT p FROM prospeccion.meses m, jsonb_array_elements(m.publicaciones) p WHERE m.negocio_id=$1 AND m.mes=$2 AND (p->>'dia')::int=$3 AND p ? 'oferta'`, [n.id, x.cal.mes, x.p.dia])).rows[0]?.p;
  return !p || (await import('./ofertas_confirmar.js')).sigueVigente(n, p, { ahora });
}
/** ¿Ya es la hora de hoy para este negocio? Es la de la publicación que tiene hoy en su calendario, aunque salga otra que se quedó atrás. */
export function esSuHora(cals, ahora = new Date()) {
  const hoy = fechaLocal(ahora), l = local(ahora), va = l.getUTCHours() * 60 + l.getUTCMinutes();
  const h = cals.flatMap((cal) => cal.publicaciones.filter((p) => fechaDe(cal, p.dia) === hoy).map((p) => horaDe(cal, p.dia))).at(-1) || '11:00', [a, b] = h.split(':').map(Number);
  return va >= a * 60 + b && va < Math.min(FIN_MIN, a * 60 + b + ESPERA_MIN);
}

/** Publica la que toca de un negocio. → { folio, dia, mes } | { nada } | { error } */
export async function publicarUna(n, { ahora = new Date(), pedir = servicio, prueba = false, avisar = null, aSuHora = false } = {}) {
  await migrarCalendario();
  const cals = (await edb.q(`SELECT token, mes, flotante, inicio, agenda, publicaciones, decisiones FROM calendarios WHERE referencia LIKE $1 ORDER BY mes`, [`prospecto:${n.folio}:%`])).rows;
  const x = (!aSuHora || esSuHora(cals, ahora)) && laDeHoy(cals, ahora, { cualquiera: prueba });
  if (!x) return { nada: true };
  // Quien paga una sola red publica solo en esa. Si todavía no la conecta (o conectó la otra), espera: no se gasta la de hoy.
  const red = redUnica(n), suyas = async () => ((await pedir('/v1/servicio/conexiones/listar', { cliente_id: n.publicador_cliente_id })).conexiones || []).filter((c) => c.estado === 'activa' && (red ? c.red === red : ['facebook', 'instagram'].includes(c.red))).map((c) => c.id);
  if (red && !prueba && !(await suyas().catch((e) => { console.error('[mes] su red', n.folio, e.message); return []; })).length) return { nada: true };
  // Una promoción se comprueba otra vez al salir: si terminó, cambió o su confirmación ya es vieja, no se publica y sigue la que toque.
  if (!prueba && !(await ofertaSigue(n, x, ahora))) {
    await edb.q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb) WHERE token=$1`, [x.cal.token, String(x.p.dia), JSON.stringify({ estado: 'no', nota: 'La promoción ya no está confirmada.' })]);
    console.log(`[mes] ${n.folio} día ${x.p.dia}: no sale, su promoción ya no está confirmada`);
    return publicarUna(n, { ahora, pedir, prueba, avisar });
  }
  const poner = (cambios) => edb.q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb) WHERE token=$1`, [x.cal.token, String(x.p.dia), JSON.stringify(cambios)]);
  // Se aparta antes de publicar: dos pasadas a la vez no publican dos veces.
  const mia = (await edb.q(`UPDATE calendarios SET decisiones = jsonb_set(decisiones, ARRAY[$2], (decisiones->$2) || $3::jsonb) WHERE token=$1 AND decisiones->$2->>'estado'='aprobada' AND decisiones->$2->>'publicada_en' IS NULL RETURNING token`,
    [x.cal.token, String(x.p.dia), JSON.stringify({ publicada_en: ahora.toISOString() })])).rows[0];
  if (!mia) return { nada: true };
  if (prueba) return { folio: n.folio, dia: x.p.dia, mes: x.cal.mes, prueba: true };
  try {
    const ids = await suyas();
    if (!ids.length) throw new Error('no tiene cuentas activas');
    const r = await pedir('/v1/servicio/publicaciones', { cliente_id: n.publicador_cliente_id, conexion_ids: ids, texto: x.p.texto, medios: [{ url: x.p.video || x.p.imagen, tipo: x.p.video ? 'video' : 'imagen' }], directa: true, guardar_medios: true, origen: 'calendario', metadata: { calendario: x.cal.token, dia: x.p.dia } });
    await poner({ publicaciones: (r.publicaciones || []).map((p) => p.id).filter(Boolean) });
    // Para aprender después qué funcionó. Ya salió: si esto falla, solo queda en el registro.
    await anotarPublicada(n, { mes: x.cal.mes, p: x.p, publicaciones: r.publicaciones, ahora }).catch((e) => console.error('[resultados] anotar', n.folio, e.message));
    return { folio: n.folio, dia: x.p.dia, mes: x.cal.mes };
  } catch (e) {
    // Puede haber salido: no se reintenta sola. Queda marcada con su error y se avisa al equipo.
    await poner({ error: String(e.message).slice(0, 300) });
    console.error('[mes] publicar', n.folio, e.message);
    avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
    await avisar(n, [`⚠️ No pude publicar la ${cualDia(x.cal, x.p.dia)} de *${n.nombre}*: ${e.message.slice(0, 200)}`]).catch(() => {});
    return { folio: n.folio, error: e.message };
  }
}

// Solo con un plan pagado y vigente: mes a mes mientras su cobro pase (si falla, se detiene hasta que se ponga al corriente), o 3 meses y
// 1 año hasta su fecha. Quien pagó antes de que hubiera planes, o cuyo plan no quedó guardado, no publica.
const SQL_PUEDE = `pago_estado='pagado' AND (plan_clave='mes' OR plan_hasta > $1) AND coalesce(suscripcion_estado,'') <> 'pago_fallido' AND NOT prueba AND NOT baja AND pausada IS NULL AND publicador_cliente_id IS NOT NULL AND redes_conectadas_en IS NOT NULL`;
const migrarTodo = async () => { await migrarVenta(); await (await import('../prospectos/bienvenida.js')).migrarBienvenida(); await (await import('../prospectos/suscripcion_prospecto.js')).migrarSuscripcion(); };
/**
 * La primera no espera a su hora (Sebastián, 23-dic-2026: "aprovecha desde hoy tu primera publicación"): sale en cuanto el cliente
 * tiene las dos cosas, sus redes conectadas y al menos una aprobada, en el orden en que las haga. De ahí en adelante, una por día.
 */
export async function publicarPrimera(n, { ahora = new Date(), prendido = encendido, ...deps } = {}) {
  if (!(await prendido('publicar_mes'))) return { apagado: true };
  await migrarTodo(); await migrarCalendario();
  const f = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE id=$2 AND ${SQL_PUEDE}`, [ahora, n.id])).rows[0];
  if (!f) return { nada: true };
  const ya = (await edb.q(`SELECT 1 FROM calendarios c, jsonb_each(c.decisiones) d WHERE c.referencia LIKE $1 AND d.value->>'publicada_en' IS NOT NULL LIMIT 1`, [`prospecto:${f.folio}:%`])).rows.length;
  return ya ? { nada: true } : publicarUna(f, { ahora, ...deps });
}

export async function pasadaPublicar({ ahora = new Date(), prendido = encendido, ...deps } = {}) {
  const h = local(ahora).getUTCHours();
  if (h < 7 || h * 60 >= FIN_MIN || !(await prendido('publicar_mes'))) return [];
  await migrarTodo();
  const ns = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE ${SQL_PUEDE}`, [ahora])).rows;
  const out = [];
  for (const n of ns) { const r = await publicarUna(n, { ahora, aSuHora: true, ...deps }); if (!r.nada) out.push(r); }
  return out;
}

/**
 * Encendido de la publicación en redes (23-dic-2026). A "¿Enciendo la publicación en redes, para que salga solo lo que cada cliente apruebe?"
 * Sebastián contestó "Si". Una sola vez, con la marca 'publicar_mes_inicio': si luego se apaga a mano, no se vuelve a prender. Encender no
 * debe soltar nada de lo que ya estaba hecho: si algún negocio ya tiene algo aprobado que saldría solo, se queda apagado y lo dice.
 */
export async function encenderPublicarUnaVez({ ahora = new Date(), log = console.log } = {}) {
  if (!pdb.activo()) return null;
  await interruptores({ fresco: true }); // deja lista la tabla
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave='publicar_mes_inicio'`)).rows.length) return null;
  await migrarTodo(); await migrarCalendario();
  const pueden = (await pdb.q(`SELECT folio FROM prospeccion.negocios WHERE ${SQL_PUEDE}`, [ahora])).rows.map((x) => x.folio);
  const pagados = (await pdb.q(`SELECT count(*)::int c FROM prospeccion.negocios WHERE pago_estado='pagado' AND NOT prueba`)).rows[0].c;
  const cals = (await edb.q(`SELECT split_part(c.referencia, ':', 2) AS folio, count(d.key) FILTER (WHERE d.value->>'estado'='aprobada' AND d.value->>'publicada_en' IS NULL)::int AS aprobadas
    FROM calendarios c LEFT JOIN LATERAL jsonb_each(c.decisiones) d ON true WHERE c.referencia LIKE 'prospecto:%' GROUP BY c.token, c.referencia`)).rows;
  const saldrian = [...new Set(cals.filter((c) => c.aprobadas && pueden.includes(c.folio)).map((c) => c.folio))];
  const r = { calendarios: cals.length, con_aprobadas: cals.filter((c) => c.aprobadas).length, pagados, pueden: pueden.length, saldrian };
  if (!saldrian.length) {
    await cambiar('publicar_mes', true);
    await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('publicar_mes_inicio', $1) ON CONFLICT DO NOTHING`, [ahora.toISOString()]);
  }
  log(`[mes] publicación en redes ${saldrian.length ? 'SIGUE APAGADA: algo ya aprobado saldría solo' : 'encendida'}`, JSON.stringify(r));
  return { encendida: !saldrian.length, ...r };
}

/** Clientes al corriente: del día 20 en adelante se encarga su mes siguiente. */
export async function encargarSiguientes({ ahora = new Date(), encargar = null, mesSiguiente = null } = {}) {
  await migrarVenta();
  const G = await import('./generar.js'); encargar ||= G.encargar; mesSiguiente ||= G.mesSiguiente;
  await (await import('../prospectos/suscripcion_prospecto.js')).migrarSuscripcion();
  const flotantes = await siguientesFlotantes({ ahora, encargar });
  if (local(ahora).getUTCDate() < 20) return flotantes;
  const mes = mesSiguiente(ahora);
  const ns = (await pdb.q(`SELECT n.id, n.folio FROM prospeccion.negocios n WHERE n.pago_estado='pagado' AND NOT n.prueba AND NOT n.baja AND n.pausada IS NULL AND (n.plan_hasta IS NULL OR n.plan_hasta > $1)
    AND EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.pagado_en IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND (m.mes=$2 OR m.flotante))`, [new Date(`${mes}-01T06:00:00Z`), mes])).rows;
  for (const n of ns) { await encargar(n.id, { mes }); console.log(`[mes] ${n.folio} encargado para ${mes} (cliente)`); }
  return [...flotantes, ...ns.map((n) => n.folio)];
}
/** Los que cuentan desde el día que aceptaron: diez días antes de que se acaben sus 30 se encargan las 30 que siguen.
 * Empiezan el día 31, o 30 días después de su primer pago si contrató después de elegir su página: así el segundo mes empieza cuando se paga y
 * los días que se le habían pasado salen antes, en el hueco. */
async function siguientesFlotantes({ ahora, encargar }) {
  const hoy = fechaLocal(ahora), out = [];
  const ns = (await pdb.q(`SELECT * FROM (SELECT n.*, m.mes, to_char(greatest(m.inicio::date, (m.pagado_en AT TIME ZONE 'America/Merida')::date) + 30, 'YYYY-MM-DD') AS sigue FROM prospeccion.negocios n JOIN LATERAL (SELECT x.* FROM prospeccion.meses x WHERE x.negocio_id=n.id ORDER BY x.mes DESC LIMIT 1) m ON true
    WHERE n.pago_estado='pagado' AND NOT n.prueba AND NOT n.baja AND n.pausada IS NULL AND m.flotante AND m.inicio IS NOT NULL) x
    WHERE x.sigue <= $1 AND (x.plan_hasta IS NULL OR x.plan_hasta > (x.sigue::date::timestamp AT TIME ZONE 'America/Merida'))`, [sumarDias(hoy, 10)])).rows;
  for (const n of ns) {
    const [a, k] = n.mes.split('-').map(Number), mes = new Date(Date.UTC(a, k, 1)).toISOString().slice(0, 7), inicio = n.sigue;
    await encargar(n.id, { mes, flotante: true, inicio }); console.log(`[mes] ${n.folio} encargadas las que siguen, desde ${inicio} (cliente)`); out.push(n.folio);
  }
  return out;
}
