// Reporte de cada mañana (30-dic-2026, Sebastián por voz: "prefiero que el mensaje se envíe con reporte, con seguimiento, de si lo vio, de si le
// dio clic a algún enlace, de si vio alguna página, todo, cuántas páginas vio, si vio publicaciones, cuántas publicaciones vio, cada cliente [...]
// a la mañana"). Le llega solo a él, todos los días a las 7 de la mañana de Ciudad de México, por el bot @revision_websites_bot, sin ligas.
//
// Qué trae: los negocios a los que se les mandó el primer mensaje en los últimos 30 días, y los de antes solo si hicieron algo desde el reporte
// anterior. Primero los que tienen novedad. Qué cuenta y qué no se puede saber: que_vio.js. No trae los de prueba ni los de otras agencias.
// El de las 7 de la noche (reporte_diario.js) es otro: dice qué se mandó ese día.
import cron from 'node-cron';
import * as pdb from './db.js';
import { SEBASTIAN, ZONA, chatsDe, fechaLocal, migrarReporte, nombreDia } from './reporte_diario.js';
import { desdeCuando, hechosDe, loQueVe, pasadaLecturas, queVio, renglones } from './que_vio.js';

export const HORA = 7;
export const DIAS = 30;
const DIA = 86400e3, TOPE = 3900; // Telegram corta en 4,096
const dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long' });
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const N = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Los negocios del reporte con lo que hicieron. desde: el reporte anterior; lo que pasó después es novedad. En el primero, todo lo de esos 30 días. */
export async function datos({ ahora = new Date(), desde = new Date(+ahora - DIAS * DIA), q = pdb.q } = {}) {
  const { SQL_NEGOCIOS, etapaDe, migrarNegocios, salioEl } = await import('./negocios.js'), { visibles } = await import('./rutas.js');
  await migrarNegocios({ q });
  const filas = (await q(SQL_NEGOCIOS)).rows.filter((f) => f.enviado_en && !f.prueba && !f.agencia), hechos = await hechosDe(filas.map((f) => f.id), { q }), d0 = await desdeCuando({ q });
  const out = [];
  for (const f of filas) {
    const v = queVio(f, hechos.get(f.id), { orden: await loQueVe(f), desde: d0 }), en = salioEl(f) || new Date(f.enviado_en), nuevo = Boolean(v.ultimo && v.ultimo > desde);
    if (ahora - en > DIAS * DIA && !nuevo) continue;
    const et = etapaDe(f, visibles(f).length, { ahora });
    out.push({ folio: f.folio, nombre: f.nombre, en, v, nuevo, llamar: Boolean(et.llamar), cliente: et.e === 'clientes' });
  }
  return out.sort((a, b) => b.nuevo - a.nuevo || b.en - a.en || a.nombre.localeCompare(b.nombre, 'es'));
}

const ficha = (x) => `${x.nombre} (mensaje del ${dia(x.en)}${x.cliente ? ', ya es cliente' : x.llamar ? ', por llamar' : ''})\n${renglones(x.v).map(([a, b]) => `${a}: ${b}`).join('\n')}`;

/** Con muchos negocios, los que no han hecho nada van solo por su nombre, para que el reporte se pueda leer. */
export const MUCHOS = 25;
function fichas(resto) {
  const nada = resto.length > MUCHOS ? resto.filter((x) => !x.v.ultimo && x.v.leyo.v === 'no_se' && x.v.abrio.v === 'no' && x.v.dijo.v !== 'si') : [], out = resto.filter((x) => !nada.includes(x)).map(ficha);
  for (let i = 0; i < nada.length; i += 40) out.push(`${i ? 'Siguen los que no la han abierto' : `No consta que hayan leído el mensaje, abierto la liga ni contestado (${nada.length})`}:\n${nada.slice(i, i + 40).map((x) => x.nombre.slice(0, 80)).join(', ')}`);
  return out;
}

/** El texto, partido en mensajes que Telegram acepta. Un negocio nunca queda partido en dos. */
export function textos(xs, { ahora = new Date(), primero = false } = {}) {
  const cab = `Reporte de la mañana\n${mayus(nombreDia(ahora))}`;
  if (!xs.length) return [`${cab}\n\nEn los últimos ${DIAS} días no se le mandó el mensaje a ningún negocio, y los de antes no hicieron nada nuevo.`];
  const cuenta = (que, texto) => { const si = xs.filter((x) => x.v[que].v === 'si').length, ns = xs.filter((x) => x.v[que].v === 'no_se').length; return `${texto}: ${si}${ns ? `, y de ${ns} no se sabe` : ''}`; };
  const no = xs.filter((x) => x.v.dijo.no), redes = xs.filter((x) => x.v.sinRedes), nuevos = xs.filter((x) => x.nuevo), resto = xs.filter((x) => !x.nuevo);
  const partes = [`${cab}\n\n${N(xs.length, 'negocio con el mensaje enviado', 'negocios con el mensaje enviado')}\n${[cuenta('leyo', 'Lo leyeron'), cuenta('abrio', 'Abrieron la liga'), cuenta('paginas', 'Abrieron alguna página'), cuenta('publicaciones', 'Vieron publicaciones'),
    cuenta('dijo', 'Contestaron'), `Dijeron que no: ${no.length}${no.length ? ` (${no.map((x) => x.nombre).join(', ')})` : ''}`, ...(redes.length ? [`No les interesa publicar en redes: ${redes.length} (${redes.map((x) => x.nombre).join(', ')})`] : []), `Por llamar: ${xs.filter((x) => x.llamar).length}`].join('\n')}`];
  if (nuevos.length) partes.push(`${primero ? 'Ya hicieron algo' : 'Con novedad desde el reporte anterior'} (${nuevos.length})`, ...nuevos.map(ficha));
  if (resto.length) partes.push(nuevos.length ? `${primero ? 'Todavía no hacen nada' : 'Sin novedad'} (${resto.length})` : primero ? 'Todavía ninguno ha hecho algo que conste.' : 'Ninguno hizo algo nuevo desde el reporte anterior.', ...fichas(resto));
  const out = [''];
  for (const p of partes.map((x) => x.slice(0, TOPE))) { if (out.at(-1) && out.at(-1).length + p.length + 2 > TOPE) out.push(p); else out[out.length - 1] += `${out.at(-1) ? '\n\n' : ''}${p}`; }
  return out;
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** ¿Consta que no salió? Telegram contestó que no, o ni siquiera hubo conexión. Si se cortó esperando la respuesta, pudo haber llegado. */
export const noSalio = (e) => e?.respondio === true || ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT'].includes(e?.cause?.code || e?.code);
/** Un mensaje, con dos intentos más si consta que no salió. */
async function conInsistencia(enviar, chat, t, pausa) {
  for (let i = 1; ; i++) try { return await enviar(chat, t); } catch (e) { if (i === 3 || !noSalio(e)) throw e; await espera(pausa * i); }
}
/**
 * El de hoy, una sola vez por fecha aunque haya dos contenedores. Solo a Sebastián. Todo lo lento va antes de apartar la fecha: si el proceso se
 * corta ahí, el siguiente arranque lo hace. La fecha queda `empezado` y al final `completo`; si se cortó a la mitad del envío no se repite, se avisa en el registro.
 */
export async function reporteDeLaManana({ ahora = new Date(), q = pdb.q, enviar = null, preguntar = pasadaLecturas, pausa = 1200 } = {}) {
  if (!pdb.activo() && q === pdb.q) return { apagado: 'sin base' };
  await migrarReporte({ q });
  const clave = `reporte_manana_${fechaLocal(ahora)}`, chats = await chatsDe(SEBASTIAN, { q });
  if (!chats.length) { console.error('[reporte mañana] no salió: Sebastián no tiene ligado el bot'); return { espera: 'sin chat' }; }
  const ya = (await q(`SELECT valor FROM prospeccion.config WHERE clave=$1`, [clave])).rows[0];
  if (ya) { if (!ya.valor.endsWith('completo')) console.error(`[reporte mañana] ${clave} se cortó a la mitad: ${ya.valor}`); return { ya: clave }; }
  await preguntar({ q }).catch((e) => console.error('[reporte mañana] lecturas', e.message));
  const anterior = (await q(`SELECT max(split_part(valor, ' ', 1)) AS v FROM prospeccion.config WHERE clave LIKE 'reporte_manana_2%'`)).rows[0]?.v;
  const xs = await datos({ ahora, q, ...(anterior ? { desde: new Date(anterior) } : {}) }), ts = textos(xs, { ahora, primero: !anterior });
  enviar ||= (await import('./telegram_revision.js')).enviarTexto;
  if (!(await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [clave, `${ahora.toISOString()} empezado`])).rows.length) return { ya: clave };
  let llegaron = 0;
  try {
    for (const chat of chats) for (const t of ts) { if (llegaron) await espera(pausa); await conInsistencia(enviar, chat, t, pausa); llegaron++; }
  } catch (e) {
    // Si consta que no salió ninguno, se suelta la fecha y se intenta a la hora siguiente. Si ya salió alguno, o no se sabe, no se repite.
    if (!llegaron && noSalio(e)) await q(`DELETE FROM prospeccion.config WHERE clave=$1`, [clave]);
    throw new Error(`salieron ${llegaron} de ${ts.length * chats.length} mensajes: ${e.message}`);
  }
  await q(`UPDATE prospeccion.config SET valor=$2 WHERE clave=$1`, [clave, `${ahora.toISOString()} completo`]);
  console.log(`[reporte mañana] ${clave}: ${xs.length} negocios, ${xs.filter((x) => x.nuevo).length} con novedad, ${llegaron} mensajes a Sebastián`);
  return { fecha: fechaLocal(ahora), negocios: xs.length, mensajes: llegaron };
}

/** A las 7; si Telegram o la base fallaron, otra vez cada hora hasta las 11. El que ya salió no se repite. */
export const HORARIO = `0 ${HORA}-11 * * *`;
/** La hora local (Ciudad de México, sin horario de verano). */
const horaDe = (d) => new Date(+d - 6 * 3600e3).getUTCHours();
/** ¿Al arrancar toca mandar el de hoy? Solo si el contenedor no estaba a las 7, y no después de mediodía. */
export const tocaAlArrancar = (ahora) => horaDe(ahora) >= HORA && horaDe(ahora) < 12;

export function programarReporteManana() {
  if (process.env.NODE_ENV === 'test') return;
  const ahoraSi = (de) => reporteDeLaManana().catch((e) => console.error(`[reporte mañana] ${de}`, e.message));
  cron.schedule(HORARIO, () => ahoraSi('diario'), { timezone: ZONA });
  // Si lo leyeron se pregunta cada hora, para que la ficha de Por llamar esté al día sin esperar al reporte.
  cron.schedule('25 * * * *', () => { if (pdb.activo()) pasadaLecturas().catch((e) => console.error('[leído]', e.message)); }, { timezone: ZONA });
  setTimeout(async () => {
    try {
      if (!pdb.activo()) return;
      await migrarReporte();
      const primero = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('reporte_manana_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()])).rows.length > 0;
      await pasadaLecturas();
      // Cómo saldría, para revisarlo en el registro. El primer arranque no manda nada por su cuenta: el primero sale a la siguiente hora en punto de HORARIO.
      const xs = await datos(); console.log(`[reporte mañana] así va: ${JSON.stringify(xs.map((x) => [x.folio, x.nuevo ? 'novedad' : '', ...renglones(x.v).map((r) => r.join(': '))]))}`);
      if (!primero && tocaAlArrancar(new Date())) await ahoraSi('arranque');
    } catch (e) { console.error('[reporte mañana] inicio', e.message); }
  }, 100000).unref?.();
}
