// A quién le llega por Telegram lo que pasa con cada negocio (26-dic-2026, Sebastián por voz: "cada operador puede ver solamente las de
// sus negocios"). Antes, cada aviso les llegaba a todas las personas ligadas al bot.
// - Lo que contesta un negocio (y sus pagos, cambios y avisos): a quien lo tiene asignado y a Sebastián, que ve todo.
// - Si nadie lo tiene, o quien lo tiene no está en el bot, le llega solo a Sebastián: ninguna respuesta se pierde.
// - La revisión de propuestas: a quien lo tiene o, si nadie lo ha tomado, a quien se le mandó a revisar. A Sebastián, si se ligó como operadora.
// - Contestar un aviso o tocar un botón también es solo de quien lo tiene: un mensaje viejo no sirve para escribirle a un negocio ajeno.
// El equipo (celular y cuenta de cada quien) es el de los negocios libres (turnos.js).
import * as pdb from './db.js';

const diez = (x) => String(x || '').replace(/\D/g, '').slice(-10), min = (x) => String(x || '').trim().toLowerCase() || null;
const filas = async (sql, p = []) => (await pdb.q(sql, p)).rows;

/** El equipo con sus chats. Un celular dado de alta en PROSPECCION_OPERADORAS_CEL que no es de nadie más es de Intiviso (Yesica). */
async function equipo() {
  const T = await import('./turnos.js'), R = await import('./reporte_diario.js');
  await (await import('./telegram_revision.js')).migrar(); await R.migrarReporte();
  const gente = (await T.equipo()).map((p) => ({ ...p, cuenta: min(p.cuenta), general: p.clave === 'sebastian', chats: new Set(), operadora: new Set() }));
  const deCel = (cel) => gente.find((p) => p.cel === diez(cel));
  for (const x of await filas('SELECT chat_id, celular FROM prospeccion.operadoras_tg')) { const p = deCel(x.celular) || gente.find((g) => g.clave === 'intiviso'); p?.chats.add(Number(x.chat_id)); p?.operadora.add(Number(x.chat_id)); }
  for (const x of await filas('SELECT chat_id, celular FROM prospeccion.reporte_tg')) deCel(x.celular)?.chats.add(Number(x.chat_id));
  return gente;
}

/** → { dueno: persona | null, asignado, destinos: [{ chat, persona }] }. El dueño se lee en ese momento: pudo cambiar desde que se leyó el negocio. */
export async function destinosDe(n, { revision = false } = {}) {
  const x = (await filas('SELECT * FROM prospeccion.negocios WHERE id=$1', [n.id]))[0] || n, gente = await equipo();
  const asignado = min(x.asignado_a), cuenta = asignado || (revision ? min(x.operadora) || (await import('./operadora.js')).CORREO_OPERADORA() : null);
  const dueno = gente.find((p) => cuenta && p.cuenta === cuenta) || null, jefe = gente.find((p) => p.general), destinos = new Map();
  for (const c of dueno?.chats || []) destinos.set(c, dueno);
  for (const c of (revision && destinos.size ? jefe?.operadora : jefe?.chats) || []) destinos.set(c, jefe);
  return { dueno, asignado, destinos: [...destinos].map(([chat, persona]) => ({ chat, persona })) };
}
/** Renglón que solo ve Sebastián: de quién es. */
export const deQuien = ({ dueno, asignado }) => (dueno?.general ? 'Es tuyo.' : dueno ? `Lo lleva ${dueno.nombre}${dueno.chats.size ? '' : ', que todavía no comparte su número con el bot: solo te llega a ti'}.`
  : asignado ? `Lo lleva ${asignado.replace(/^cuenta:.*/, 'otro operador')}, que no está en el bot: solo te llega a ti.` : 'Nadie ha tomado este negocio: solo te llega a ti.');

/** ¿De quién es este chat? null: de nadie del equipo. */
export const personaDe = async (chat) => (await equipo()).find((p) => p.chats.has(Number(chat))) || null;
/** ¿Puede atender este negocio? El suyo, el que nadie tiene, y Sebastián cualquiera. */
export const puede = (p, n) => Boolean(p) && (p.general || !n?.asignado_a || min(n.asignado_a) === p.cuenta);
export const AJENO_TG = 'Ese negocio lo lleva otra persona del equipo.';

/** Al arrancar, en el registro: a quién le llegan las respuestas de los negocios a los que ya se les escribió. Solo lee. */
export async function bitacoraAvisos(decir = console.log) {
  await (await import('./negocios.js')).migrarNegocios();
  const l = await filas(`SELECT n.* FROM prospeccion.negocios n WHERE NOT n.baja AND NOT n.prueba AND EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id=n.id AND v.paso=0 AND v.estado IN ('manual','enviado')) ORDER BY n.id`), out = [];
  for (const n of l) out.push(`${n.folio} → ${(await destinosDe(n)).destinos.map((d) => d.persona.nombre).join(' y ') || 'nadie'}${n.asignado_a ? '' : ' (sin operador)'}`);
  decir(`[avisos] respuestas de los ${l.length} ya enviados: ${out.join(', ') || '-'}`);
}
