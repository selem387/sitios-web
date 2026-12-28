// Los negocios libres (Sebastián por voz, 25 al 27-dic-2026). Los que ya tienen sus páginas y publicaciones terminadas (terminados.js) y que
// nadie tiene les llegan a TODOS, también a él, que es uno más: "que lo reciban sin esperarme". Nadie los aprueba antes. Llegan
// en @revision_websites_bot, con un solo botón: "Lo tomo yo".
//   - De a uno (28-dic-2026, Sebastián por voz: "les tiene que llegar el primero a los tres y ver cuál lo toma. Y cuando uno lo tome,
//     automáticamente le llega el otro a los otros dos"): el siguiente sale solo cuando alguien toma el que está ofrecido, y a quien lo tomó
//     no le llega. Si nadie lo toma, el siguiente espera, sin plazo. El que se termina después les llega a todos.
//   - El primero que lo toca se lo queda. A quien llega después el bot le dice que ya lo tomó otra persona. Si el siguiente ya le llegó, se
//     lo dice; si no, con el botón "Ver otro negocio" lo ve en ese momento. El mismo negocio nunca le llega dos veces.
//   - Sin plazos, turnos ni recordatorios. El que nadie toma sigue libre, y Sebastián lo ve en el resumen al cerrar el día.
// - Tomarlo lo asigna igual que abrir su editor (asignacion.js): desaparece de la lista de los demás. No aprueba ni manda nada: siguen
//   haciendo falta sus páginas y sus publicaciones aprobadas en Negocios.
// - Los avisos salen en horario laboral (AJUSTES). Los botones contestan a cualquier hora.
// - Todo vive en la base: cada aviso se aparta antes de mandar, así un reinicio o dos servidores encendidos durante un despliegue no lo
//   repiten. El que Telegram no confirmó se manda otra vez: repetirlo no hace daño, perderlo sí.
// - Quien no ha compartido su número con el bot o no tiene cuenta de operador no recibe nada; entra solo en cuanto los tenga.
// Interruptores (automaticos.js): 'turnos' (los negocios de verdad; encendido el 26-dic-2026 con el sí de Sebastián) y 'turnos_prueba' (solo
// él, con su negocio de prueba; antes le llega uno inventado que "ya tomó otra persona", para que vea los dos caminos).
// Personas y horario se cambian sin desplegar en prospeccion.config, clave 'turnos_ajustes':
//   { "desde": 9, "hasta": 19, "dias": [1,2,3,4,5], "personas": { "giancarlo": { "cuenta": "correo" }, "blanca": { "fuera": true } } }
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { DUDAS, terminados } from './terminados.js';

const MIN = 60e3, HORA = 60 * MIN, MERIDA_MS = 6 * HORA; // Mérida: UTC-6 todo el año
/** Horario propuesto el 25-dic-2026: entre el aviso de las 9 y el reporte de las 7, de lunes a viernes, hora de Mérida. */
export const AJUSTES = { desde: 9, hasta: 19, dias: [1, 2, 3, 4, 5] };
const REINTENTO = 5 * MIN, MAX_INTENTOS = 24;

const tg = async (metodo, cuerpo) => (await import('./telegram_revision.js')).tgRevision(metodo, cuerpo);
const activo = async () => pdb.activo() && (await import('./telegram_revision.js')).revisionActivo();

let listo = null;
export function migrarTurnos() {
  listo ||= (async () => {
    await (await import('./telegram_revision.js')).migrar();
    await (await import('./negocios.js')).migrarNegocios();
    await (await import('./reporte_diario.js')).migrarReporte();
    // Las tablas rondas y turnos son de la versión por turnos (25-dic-2026): solo tuvo la prueba de Sebastián y ya no se usan.
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.libres (
      negocio_id  int PRIMARY KEY,
      modo        text NOT NULL,                      -- real | prueba
      estado      text NOT NULL,                      -- libre | tomado | fuera (se está rehaciendo o ya se mandó)
      vez         int NOT NULL DEFAULT 1,             -- sube si vuelve a quedar libre: les llega otra vez a todos
      persona     text,                               -- quién lo tomó desde Telegram; null si fue desde Negocios
      cuenta      text,
      desde       timestamptz NOT NULL,
      cerrado_en  timestamptz);
    ALTER TABLE prospeccion.libres ADD COLUMN IF NOT EXISTS salio_en timestamptz; -- desde cuándo se ofrece; null = espera a que tomen el anterior
    ALTER TABLE prospeccion.libres ADD COLUMN IF NOT EXISTS sin text;             -- cuenta de quien tomó el anterior: este no le llega
    CREATE TABLE IF NOT EXISTS prospeccion.libres_avisos (
      negocio_id  int NOT NULL,
      vez         int NOT NULL,
      persona     text NOT NULL,
      estado      text NOT NULL,                      -- mandando | enviado | no_llego
      intento_en  timestamptz NOT NULL,
      intentos    int NOT NULL DEFAULT 1,
      PRIMARY KEY (negocio_id, vez, persona))`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}
const filas = async (sql, p = []) => (await pdb.q(sql, p)).rows, uno = async (sql, p = []) => (await filas(sql, p))[0] || null;

/* ---------------- Personas y horario ---------------- */

const CLAVE = 'turnos_ajustes', entero = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
async function guardados() {
  const v = (await uno('SELECT valor FROM prospeccion.config WHERE clave=$1', [CLAVE]))?.valor;
  if (!v) return {};
  try { const j = JSON.parse(v); return j && typeof j === 'object' ? j : {}; } catch { console.error(`[turnos] ${CLAVE} no es JSON: se usa lo de siempre`); return {}; }
}
/** Lo guardado encima de lo de siempre. Un valor que no sirve se ignora: nunca se queda sin horario. */
export function ajustesDe(j = {}, modo = 'real') {
  const a = { ...AJUSTES };
  if (entero(j.desde, 0, 23) && entero(j.hasta, 1, 24) && j.desde < j.hasta) Object.assign(a, { desde: j.desde, hasta: j.hasta });
  if (Array.isArray(j.dias) && j.dias.length && j.dias.every((d) => entero(d, 0, 6))) a.dias = j.dias;
  return modo === 'prueba' ? { ...a, prueba: true } : a;
}

/**
 * El equipo (Sebastián, 26-dic-2026: Yesica, Giancarlo, Blanca y él). A Yesica le llegan en el celular de Intiviso, que es el que lee:
 * en los dos le llegaría doble cada negocio.
 */
export async function personas(j = {}, { todas = false } = {}) {
  const R = await import('./reporte_diario.js'), O = await import('./operadora.js'), { CELULARES_EXTRA } = await import('./telegram_revision.js'), { ALTAS_OPERADORAS } = await import('../cuentas/operadores.js'), privadas = await (await import('../cuentas/equipo_privado.js')).cuentasPrivadas();
  const cel = (nombre) => R.DESTINOS().find((d) => new RegExp(`^${nombre}`, 'i').test(d.nombre || ''))?.cel || null;
  const intiviso = String(process.env.PROSPECCION_OPERADORAS_CEL || '525535753914').split(',')[0].replace(/\D/g, '').slice(-10);
  return [
    { clave: 'intiviso', nombre: 'Yesica', cel: intiviso, cuenta: O.CORREO_OPERADORA() },
    { clave: 'giancarlo', nombre: 'Giancarlo', cel: cel('Giancarlo'), cuenta: privadas.giancarlo || null }, // su correo no va en el repositorio (cuentas/equipo_privado.js)
    { clave: 'blanca', nombre: 'Blanca', cel: CELULARES_EXTRA[0].slice(-10), cuenta: ALTAS_OPERADORAS[0] },
    { clave: 'sebastian', nombre: 'Sebastián', cel: R.SEBASTIAN, cuenta: 'selem387@gmail.com' },
  ].map((p) => { const x = j.personas?.[p.clave] || {}; return { ...p, ...(typeof x.cuenta === 'string' && x.cuenta.includes('@') ? { cuenta: x.cuenta.trim().toLowerCase() } : {}), fuera: x.fuera === true }; }).filter((p) => todas || !p.fuera);
}
/** Todo el equipo, también quien no recibe negocios libres (avisos_quien.js). */
export async function equipo() { await (await import('./reporte_diario.js')).migrarReporte(); return personas(await guardados(), { todas: true }); }
/** A quién se le puede mandar y qué le falta a los demás. → { listas: [{…, chat}], faltan: [{ nombre, falta }] } */
export async function quienes(j = {}, modo = 'real') {
  const { chatsDe } = await import('./reporte_diario.js'), r = { listas: [], faltan: [] };
  for (const p of await personas(j)) {
    if (modo === 'prueba' && p.clave !== 'sebastian') continue;
    const chat = p.cel ? (await chatsDe(p.cel)).map(Number).sort((a, b) => a - b)[0] : null;
    const falta = [!p.cel && 'no tiene celular guardado', p.cel && !chat && 'no ha compartido su número con el bot', !p.cuenta && 'no tiene cuenta de operador'].filter(Boolean);
    if (falta.length) r.faltan.push({ nombre: p.nombre, falta: falta.join(' y ') }); else r.listas.push({ ...p, chat });
  }
  return r;
}
/** Lo que el bot le dice a alguien del equipo cuando comparte su número. null: ese celular no recibe negocios, o están apagados. */
export async function textoEquipo(cel) {
  if (!(await (await import('./automaticos.js')).encendido('turnos').catch(() => false))) return null;
  const j = await guardados(), a = ajustesDe(j), p = (await personas(j)).find((x) => x.cel === cel);
  if (!p) return null;
  const llegan = `aquí te van a llegar los negocios libres, ${a.dias.join() === '1,2,3,4,5' ? 'de lunes a viernes ' : ''}de ${a.desde} a ${a.hasta} h de Mérida.`;
  return `${p.nombre}, ${p.cuenta ? llegan : `tu número ya quedó. Falta tu cuenta para entrar a Negocios; en cuanto esté, ${llegan}`}\n\nToca "Lo tomo yo" en el que quieras: se lo queda quien lo toque primero.`;
}
const chatSebastian = async () => { const R = await import('./reporte_diario.js'); return (await R.chatsDe(R.SEBASTIAN)).map(Number).sort((a, b) => a - b)[0] || null; };

const local = (d) => new Date(+d - MERIDA_MS); // sus campos UTC son la hora de Mérida
/** Descansos obligatorios de México: fecha fija o el lunes en que se recorren (primero de febrero, tercero de marzo y de noviembre). */
export function esFestivo(d) {
  const l = local(d), m = l.getUTCMonth() + 1, dia = l.getUTCDate(), lunes = l.getUTCDay() === 1, k = Math.ceil(dia / 7);
  return ['1-1', '5-1', '9-16', '12-25'].includes(`${m}-${dia}`) || (lunes && ((m === 2 && k === 1) || (m === 3 && k === 3) || (m === 11 && k === 3)));
}
const habil = (d, a) => a.dias.includes(local(d).getUTCDay()) && !esFestivo(d);
/** ¿Se puede avisar ahora? La prueba solo respeta la noche de Sebastián, que está en Buenos Aires (UTC-3). */
export function abierta(d, a) {
  if (a.prueba) { const h = new Date(+d - 3 * HORA).getUTCHours(); return h >= 8 && h < 23; }
  const h = local(d).getUTCHours(); return habil(d, a) && h >= a.desde && h < a.hasta;
}

/* ---------------- Qué negocios ---------------- */

/** Los que se pueden repartir: terminados y todavía sin mandar. Los que ya tienen a alguien vienen con asignado_a. */
export async function negocios(modo = 'real') {
  if (modo === 'prueba') {
    const N = await import('./negocios.js'), { folioDe } = await import('../mes/prueba.js');
    return filas(`SELECT t.* FROM (${N.SQL_NEGOCIOS}) t WHERE t.prueba AND NOT t.baja AND t.folio=$1`, [folioDe({ email: 'selem387@gmail.com' })]);
  }
  return terminados();
}

/* ---------------- Los mensajes ---------------- */

const boton = (texto, dato) => [{ text: texto, callback_data: `tur:${dato}` }];
const cabeza = (a) => (a.prueba ? 'PRUEBA. Solo te llega a ti.\n\n' : '');
const EJEMPLO = 'Café de Ejemplo';
const calendarioDe = async (f) => (f.mes_pub?.calendario ? (await import('../mes/venta.js')).urlDe(f.mes_pub.calendario) : null);
async function ligasDe(f) {
  const { visibles } = await import('./rutas.js'), cal = await calendarioDe(f);
  return [`Sus páginas (${visibles(f).length}):\nhttps://${DOMINIOS()[0]}/p/${f.folio}?eq=1`, cal && `Sus publicaciones (${Number(f.mes_pub.listas) || 0}):\n${cal}?eq=1`].filter(Boolean);
}
const CIERRE = 'Es de quien lo tome primero. Tomarlo no le manda nada al negocio.';
async function textoLibre(f, a) {
  const datos = [f.giro || f.tipo, f.resenas ? `${Number(f.resenas).toLocaleString('es-MX')} reseñas${f.rating ? `, ${f.rating} estrellas` : ''}` : null].filter(Boolean).join(' · ');
  return [`${cabeza(a)}Negocio libre: ${f.nombre}${datos ? `\n${datos}` : ''}`, ...(await ligasDe(f)), ...(DUDAS[f.folio] ? [`Ojo: ${DUDAS[f.folio]}`] : []), CIERRE].join('\n\n').slice(0, 3900);
}
/** Lo que sigue al tomarlo: el proceso de siempre en Negocios. */
export async function textoTomado(f, cuenta, a = {}) {
  const { ligaEquipo, origenEquipo } = await import('./revision_flujo.js'), { aprobadas } = await import('./negocios.js');
  // Las promociones que se le encontraron, para preguntar en la llamada por cuáles siguen (25-dic-2026, Sebastián).
  const promos = await (await import('./automaticos.js')).encendido('ofertas').catch(() => false);
  const pasos = [promos && `Llama y pregunta cuáles de sus promociones siguen. Aquí están:\n${origenEquipo()}/negocios/${f.folio}/promociones`,
    !aprobadas(f) && `Revisa sus páginas y apruébalas:\n${ligaEquipo(f)}`,
    f.mes_pub?.calendario && !f.mes_pub.revisado_en && `Revisa sus publicaciones y apruébalas:\n${origenEquipo()}/negocios/${f.folio}/publicaciones`,
    `Mándaselo desde Negocios:\n${origenEquipo()}/negocios`].filter(Boolean);
  return [`${cabeza(a)}${f.nombre} es tuyo.`, `Entra con ${cuenta}. Lo que sigue:`, ...pasos.map((x, i) => `${i + 1}. ${x}`)].join('\n\n').slice(0, 3900);
}
const decir = (chat, text, filasBotones = null) => tg('sendMessage', { chat_id: chat, text, disable_web_page_preview: true, ...(filasBotones ? { reply_markup: { inline_keyboard: filasBotones } } : {}) });
const sinBoton = (chat, id) => tg('editMessageReplyMarkup', { chat_id: chat, message_id: Number(id), reply_markup: { inline_keyboard: [] } }).catch(() => {});
const mandarLibre = async (chat, f, vez, a) => decir(chat, await textoLibre(f, a), [boton('Lo tomo yo', `t:${f.id}:${vez}`)]);
/** En la prueba, el primero es inventado y "ya lo tomó otra persona". */
const mandarEjemplo = (chat, f, a) => decir(chat, `${cabeza(a)}Negocio libre: ${EJEMPLO}\nInventado, para que veas qué pasa cuando otra persona llegó antes.\n\n${CIERRE}`, [boton('Lo tomo yo', `e:${f.id}`)]);
/** Telegram contestó que a esa persona no se le puede mandar. */
const bloqueado = (e) => Boolean(e?.respondio) && [400, 403].includes(e.codigo);

/* ---------------- La pasada ---------------- */

let corriendo = false;
/** Cada minuto. Con los interruptores apagados no hace nada. */
export async function pasada({ ahora = new Date(), prendidos = null } = {}) {
  if (corriendo || !(await activo())) return null;
  const v = prendidos || await (await import('./automaticos.js')).interruptores();
  if (!v.turnos && !v.turnos_prueba) return null;
  corriendo = true;
  try {
    await migrarTurnos();
    const j = await guardados();
    if (v.turnos_prueba) await vuelta('prueba', ahora, j);
    if (v.turnos) { await vuelta('real', ahora, j); await resumenDelDia(ahora, ajustesDe(j)); }
    return true;
  } finally { corriendo = false; }
}
async function vuelta(modo, ahora, j) {
  const a = ajustesDe(j, modo), por = new Map((await negocios(modo)).map((f) => [f.id, f]));
  await entrar(modo, ahora, por);
  await salir(modo, ahora, por);
  if (abierta(ahora, a)) await avisar(modo, ahora, a, por, (await quienes(j, modo)).listas);
}

/** Entran los que nadie tiene. Vuelven a entrar los que se terminaron de rehacer y los que la cuenta general liberó. */
async function entrar(modo, ahora, por) {
  for (const f of por.values()) {
    if (modo === 'real' && f.asignado_a) continue;
    const r = await uno(`INSERT INTO prospeccion.libres (negocio_id, modo, estado, desde) VALUES ($1,$2,'libre',$3) ON CONFLICT DO NOTHING RETURNING vez`, [f.id, modo, ahora])
      // Ya había pasado por aquí. Se lee otra vez con su renglón bloqueado: pudo tomarlo alguien mientras corría esta pasada.
      || (modo === 'real' && await enTransaccion(async (q) => {
        const x = await q(`SELECT estado FROM prospeccion.libres WHERE negocio_id=$1 AND modo='real' FOR UPDATE`, [f.id]);
        if (!['fuera', 'tomado'].includes(x?.estado) || (await q('SELECT asignado_a FROM prospeccion.negocios WHERE id=$1', [f.id])).asignado_a) return null;
        return q(`UPDATE prospeccion.libres SET estado='libre', vez=vez+1, desde=$2, persona=NULL, cuenta=NULL, cerrado_en=NULL, salio_en=NULL, sin=NULL WHERE negocio_id=$1 RETURNING vez`, [f.id, ahora]);
      }));
    if (r) console.log(`[turnos] libre ${f.folio} ${f.nombre}${r.vez > 1 ? `, vez ${r.vez}` : ''}`);
  }
}

/** Salen los que alguien tomó desde Negocios y los que se están rehaciendo o ya se mandaron. */
async function salir(modo, ahora, por) {
  for (const r of await filas(`SELECT r.*, n.folio, n.nombre, n.asignado_a FROM prospeccion.libres r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE r.modo=$1 AND r.estado='libre'`, [modo])) {
    const suyo = modo === 'real' ? r.asignado_a : null;
    // El que acaba de entrar pudo terminarse después de leer la lista (otro servidor encendido): se ve en la siguiente.
    if (!suyo && (por.has(r.negocio_id) || +new Date(r.desde) > +ahora - MIN)) continue;
    if (await uno(`UPDATE prospeccion.libres SET estado=$2, cuenta=$3, cerrado_en=$4 WHERE negocio_id=$1 AND estado='libre' RETURNING negocio_id`, [r.negocio_id, suyo ? 'tomado' : 'fuera', suyo, ahora])) console.log(`[turnos] sale ${r.folio} ${r.nombre}: ${suyo ? `lo tiene ${suyo}` : 'se está rehaciendo o ya se mandó'}`);
  }
}

/**
 * El que se ofrece ahora: el primero de la fila. Al empezar a ofrecerse se anota a quién no le llega: a quien tomó el anterior, si este ya
 * estaba esperando. por = los terminados (id → ficha). → { f, vez, sin } o null
 */
async function ofrecido(ahora, por) {
  for (const r of await filas(`SELECT * FROM prospeccion.libres WHERE modo='real' AND estado='libre' ORDER BY desde, negocio_id`)) {
    const f = por.get(r.negocio_id);
    if (!f || f.asignado_a) continue;
    const x = r.salio_en ? r : await uno(`UPDATE prospeccion.libres l SET salio_en=$2, sin=(SELECT t.cuenta FROM prospeccion.libres t WHERE t.modo='real' AND t.estado='tomado' AND t.cerrado_en > l.desde ORDER BY t.cerrado_en DESC, t.negocio_id DESC LIMIT 1)
      WHERE l.negocio_id=$1 AND l.estado='libre' AND l.salio_en IS NULL RETURNING *`, [r.negocio_id, ahora]) || await uno(`SELECT * FROM prospeccion.libres WHERE negocio_id=$1 AND estado='libre'`, [r.negocio_id]);
    if (x) return { f, vez: x.vez, sin: x.sin };
  }
  return null;
}
const leToca = (o, p) => !o.sin || o.sin !== p.cuenta;

/** A cada persona, el negocio que se ofrece, si no le ha llegado. Lo que Telegram no confirmó se intenta otra vez cada cinco minutos. */
async function avisar(modo, ahora, a, por, listas) {
  let lista;
  if (modo === 'real') { const o = await ofrecido(ahora, por); lista = o ? [o] : []; }
  else lista = (await filas(`SELECT * FROM prospeccion.libres WHERE modo=$1 AND estado='libre' ORDER BY desde, negocio_id`, [modo])).map((r) => ({ f: por.get(r.negocio_id), vez: r.vez })).filter((o) => o.f);
  for (const o of lista) {
    const { f, vez } = o;
    for (const p of listas.filter((x) => leToca(o, x))) {
      const k = [f.id, vez, p.clave];
      // Se aparta antes de mandar, y solo si sigue libre.
      if (!(await uno(`INSERT INTO prospeccion.libres_avisos AS v (negocio_id, vez, persona, estado, intento_en) SELECT negocio_id, vez, $3, 'mandando', $4 FROM prospeccion.libres WHERE negocio_id=$1 AND vez=$2 AND estado='libre'
        ON CONFLICT (negocio_id, vez, persona) DO UPDATE SET intento_en=$4, intentos=v.intentos+1 WHERE v.estado='mandando' AND v.intento_en <= $5 AND v.intentos < ${MAX_INTENTOS} RETURNING persona`, [...k, ahora, new Date(+ahora - REINTENTO)]))) continue;
      const queda = (estado) => pdb.q(`UPDATE prospeccion.libres_avisos SET estado=$4 WHERE negocio_id=$1 AND vez=$2 AND persona=$3`, [...k, estado]);
      try {
        await (a.prueba ? mandarEjemplo(p.chat, f, a) : mandarLibre(p.chat, f, vez, a));
        await queda('enviado');
        console.log(`[turnos] ${f.folio} ${f.nombre} → ${p.nombre}`);
      } catch (e) {
        console.error(`[turnos] ${f.folio} → ${p.nombre}`, e.message);
        if (bloqueado(e)) await queda('no_llego');
      }
    }
  }
}

/* ---------------- Los botones ---------------- */

async function enTransaccion(hacer) {
  const c = await pdb.cliente();
  try { await c.query('BEGIN'); const r = await hacer(async (s, p = []) => (await c.query(s, p)).rows[0] || null); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

/** "Lo tomo yo". El renglón queda bloqueado mientras se decide: si dos lo tocan a la vez, solo uno se lo queda. → ahora | mio | otro | fuera */
const tomar = (id, p, sigue, ahora) => enTransaccion(async (q) => {
  const r = await q(`SELECT * FROM prospeccion.libres WHERE negocio_id=$1 FOR UPDATE`, [id]);
  if (!r) return 'fuera';
  if (r.estado === 'tomado') return r.persona === p.clave || (!r.persona && r.cuenta === p.cuenta) ? 'mio' : 'otro';
  if (r.estado !== 'libre' || !sigue) return 'fuera';
  const real = r.modo === 'real', de = real ? (await q(`SELECT asignado_a FROM prospeccion.negocios WHERE id=$1 FOR UPDATE`, [id])).asignado_a : null, otro = de && de !== p.cuenta;
  if (real && !de) await q(`UPDATE prospeccion.negocios SET asignado_a=$2, asignado_en=$3 WHERE id=$1`, [id, p.cuenta, ahora]);
  await q(`UPDATE prospeccion.libres SET estado='tomado', persona=$2, cuenta=$3, cerrado_en=$4 WHERE negocio_id=$1`, [id, otro ? null : p.clave, otro ? de : p.cuenta, ahora]);
  return otro ? 'otro' : 'ahora';
});
/** El que se le puede dar a esa persona después de ese. En la prueba, el siguiente de la lista. ya: le llegó antes. → { f, vez, ya } o null */
async function siguiente(modo, id, p, ahora) {
  const por = new Map((await negocios(modo)).map((f) => [f.id, f]));
  if (modo === 'real') {
    await salir(modo, ahora, por); // si el que se ofrecía lo tomaron desde Negocios, este ya es el siguiente
    const o = await ofrecido(ahora, por);
    if (!o || !leToca(o, p)) return null;
    return { ...o, ya: Boolean(await uno(`SELECT 1 FROM prospeccion.libres_avisos WHERE negocio_id=$1 AND vez=$2 AND persona=$3 AND estado='enviado'`, [o.f.id, o.vez, p.clave])) };
  }
  const l = await filas(`SELECT negocio_id, vez FROM prospeccion.libres WHERE modo=$1 AND estado='libre' ORDER BY (desde, negocio_id) <= (SELECT desde, negocio_id FROM prospeccion.libres WHERE negocio_id=$2), desde, negocio_id`, [modo, id]);
  const r = l.find((x) => por.has(x.negocio_id));
  return r ? { f: por.get(r.negocio_id), vez: r.vez } : null;
}

const yaLeLlego = (s) => `Sigue libre ${s.f.nombre}: ya te llegó en otro mensaje, con su botón "Lo tomo yo".`;
const conMes = async (id) => { const n = await pdb.porId(id); return n && { ...n, mes_pub: await (await import('../mes/venta.js')).mesDe(n) }; };
/** Botón de estos mensajes, desde el webhook del bot (que ya comprobó el secreto). Solo cuenta en el chat privado de alguien del equipo. */
export async function atenderBotonTurno(cq, { ahora = new Date() } = {}) {
  const chat = Number(cq.message?.chat?.id), m = /^tur:(?:t:(\d+):(\d+)|([oe]):(\d+))$/.exec(String(cq.data || ''));
  if (!chat || Number(cq.from?.id) !== chat) return null;
  await migrarTurnos();
  const p = (await quienes(await guardados())).listas.find((x) => x.chat === chat), aqui = cq.message.message_id;
  if (!p) return null;
  if (!m) { await sinBoton(chat, aqui); return decir(chat, 'Ese botón es de un mensaje viejo y ya no se usa.'); }
  const id = Number(m[1] || m[4]), r = await uno(`SELECT * FROM prospeccion.libres WHERE negocio_id=$1`, [id]);
  if (!r || (r.modo === 'prueba' && p.clave !== 'sebastian')) return null;
  const a = ajustesDe({}, r.modo), otroBoton = [boton('Ver otro negocio', `o:${id}`)];
  // Si el siguiente ya le llegó, se le dice cuál es y no se le repite.
  const noFue = async (texto) => { await sinBoton(chat, aqui); const s = r.modo === 'real' ? await siguiente(r.modo, id, p, ahora) : null; return s?.ya ? decir(chat, `${texto}\n\n${yaLeLlego(s)}`) : decir(chat, `${cabeza(a)}${texto}`, otroBoton); };
  const yaTomado = (nombre) => noFue(`${nombre} ya lo tomó otra persona.`);
  if (m[3] === 'e') return r.modo === 'prueba' ? yaTomado(EJEMPLO) : null;
  if (m[3] === 'o') {
    const s = await siguiente(r.modo, id, p, ahora);
    if (!s) return decir(chat, `${cabeza(a)}No hay otro negocio libre por ahora. El próximo te llega aquí.`); // el botón se queda: sirve para volver a ver
    await sinBoton(chat, aqui);
    // Se aparta como su aviso: si ya le llegó o le está llegando en este momento, no sale otra vez.
    const k = [s.f.id, s.vez, p.clave];
    if (r.modo === 'real' && (s.ya || !(await uno(`INSERT INTO prospeccion.libres_avisos AS v (negocio_id, vez, persona, estado, intento_en) VALUES ($1,$2,$3,'mandando',$4)
      ON CONFLICT (negocio_id, vez, persona) DO UPDATE SET estado='mandando', intento_en=$4 WHERE v.estado='no_llego' OR (v.estado='mandando' AND v.intento_en <= $5) RETURNING persona`, [...k, ahora, new Date(+ahora - MIN)])))) return decir(chat, yaLeLlego(s));
    const x = await mandarLibre(chat, s.f, s.vez, a);
    await pdb.q(`UPDATE prospeccion.libres_avisos SET estado='enviado' WHERE negocio_id=$1 AND vez=$2 AND persona=$3`, k);
    console.log(`[turnos] ${p.nombre} pidió otro: ${s.f.folio} ${s.f.nombre}`);
    return x;
  }
  const como = await tomar(id, p, (await negocios(r.modo)).some((x) => x.id === id), ahora), f = await conMes(id);
  if (como === 'otro') return yaTomado(f.nombre);
  if (como === 'fuera') return noFue(`${f.nombre} ya no está disponible.`);
  if (como === 'mio') { await sinBoton(chat, aqui); return decir(chat, `${cabeza(a)}${f.nombre} ya es tuyo.`); }
  await sinBoton(chat, aqui);
  console.log(`[turnos] ${p.nombre} tomó ${f.folio} ${f.nombre}`);
  return decir(chat, await textoTomado(f, p.cuenta, a));
}

/* ---------------- El resumen del día ---------------- */

/** Quién tomó cuáles y cuáles siguen libres, o null si no hay nada que decir. */
export async function textoResumen(desde, hasta) {
  const l = await filas(`SELECT r.persona, r.cuenta, n.nombre FROM prospeccion.libres r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE r.modo='real' AND r.estado='tomado' AND r.cerrado_en >= $1 AND r.cerrado_en < $2 ORDER BY r.cerrado_en, n.id`, [desde, hasta]);
  const libres = await filas(`SELECT n.nombre FROM prospeccion.libres r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE r.modo='real' AND r.estado='libre' ORDER BY r.desde, n.id`);
  if (!l.length && !libres.length) return null;
  const nombres = new Map((await personas(await guardados())).map((p) => [p.clave, p.nombre])), quien = new Map();
  for (const x of l) { const k = nombres.get(x.persona) || x.persona || `${x.cuenta} (desde Negocios)`; quien.set(k, [...(quien.get(k) || []), x.nombre]); }
  return ['Negocios de hoy', l.length ? `Los tomaron:\n${[...quien].map(([k, v]) => `- ${k[0].toUpperCase()}${k.slice(1)}: ${v.join(', ')}`).join('\n')}` : 'Nadie tomó ninguno.',
    libres.length ? `Siguen libres (${libres.length}): ${libres.map((x) => x.nombre).join(', ')}.` : 'No queda ninguno libre.'].join('\n\n').slice(0, 3900);
}
/** Al cerrar el horario, a Sebastián. Una vez por día hábil. */
async function resumenDelDia(ahora, a) {
  if (!habil(ahora, a) || local(ahora).getUTCHours() < a.hasta) return;
  const dia = local(ahora).toISOString().slice(0, 10), inicio = new Date(Date.parse(`${dia}T00:00:00Z`) + MERIDA_MS), chat = await chatSebastian();
  if (!chat || await uno('SELECT 1 FROM prospeccion.config WHERE clave=$1', [`turnos_resumen_${dia}`])) return;
  // Lo que se tomó anoche, después del resumen de ayer, cuenta hoy.
  const previo = await uno(`SELECT valor FROM prospeccion.config WHERE clave='turnos_resumen'`), desde = previo ? new Date(previo.valor) : inicio;
  if (!(await uno(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [`turnos_resumen_${dia}`, ahora.toISOString()]))) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_resumen',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [ahora.toISOString()]);
  const texto = await textoResumen(desde, ahora);
  if (texto) await decir(chat, texto).catch((e) => console.error('[turnos] resumen', e.message));
}

/* ---------------- Solo ---------------- */

/** Cómo va, en el registro. Solo lee. */
export async function bitacoraTurnos(decirlo = console.log) {
  await migrarTurnos();
  const j = await guardados(), a = ajustesDe(j), q = await quienes(j), l = await filas(`SELECT r.*, n.folio FROM prospeccion.libres r JOIN prospeccion.negocios n ON n.id=r.negocio_id ORDER BY r.desde, r.negocio_id`);
  decirlo(`[turnos] les llega a: ${q.listas.map((p) => p.nombre).join(', ') || 'nadie'}; faltan: ${q.faltan.map((x) => `${x.nombre} (${x.falta})`).join(', ') || 'ninguno'}; de ${a.desde} a ${a.hasta} h de Mérida, días ${a.dias.join(',')}`);
  decirlo(`[turnos] sin nadie ahora: ${(await negocios()).filter((f) => !f.asignado_a).map((f) => f.folio).join(', ') || 'ninguno'}; ${l.map((r) => `${r.modo === 'prueba' ? 'prueba ' : ''}${r.folio} ${r.estado}${r.estado === 'libre' ? (r.salio_en ? ' (ofrecido)' : ' (en espera)') : ''}${r.persona || r.cuenta ? ` (${r.persona || r.cuenta})` : ''}`).join(', ') || 'ninguno repartido'}`);
}
/**
 * Encendido para el equipo (26-dic-2026, Sebastián por voz: "Enciéndelo para..." Yesica, Giancarlo y Blanca). Una sola vez, con la marca
 * 'turnos_inicio': si luego se apaga a mano, un reinicio no lo prende. Apaga la prueba y borra lo que dejó. No le manda nada a nadie.
 */
export async function encenderTurnosUnaVez() {
  await migrarTurnos();
  const A = await import('./automaticos.js'); await A.interruptores({ fresco: true });
  if (!(await uno(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]))) return A.interruptores({ fresco: true });
  await A.cambiar('turnos_prueba', false);
  await pdb.q(`DELETE FROM prospeccion.libres_avisos v USING prospeccion.libres r WHERE r.negocio_id=v.negocio_id AND r.modo='prueba'`);
  await pdb.q(`DELETE FROM prospeccion.libres WHERE modo='prueba'`);
  console.log('[turnos] encendido para el equipo; la prueba queda apagada');
  return A.cambiar('turnos', true);
}
export function iniciarTurnos() {
  if (!pdb.activo()) return;
  const avisa = (e) => console.error('[turnos]', e.message);
  setTimeout(() => encenderTurnosUnaVez().then(() => bitacoraTurnos()).catch(avisa), 55000).unref?.();
  setInterval(() => pasada().catch(avisa), 60000).unref?.();
}
