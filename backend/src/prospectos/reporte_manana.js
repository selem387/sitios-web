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
import { desdeCuando, hechosDe, pasadaLecturas, queVio, renglones } from './que_vio.js';

export const HORA = 7;
export const DIAS = 30;
const DIA = 86400e3, TOPE = 3900; // Telegram corta en 4,096
const dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long' });
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const N = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Los negocios del reporte con lo que hicieron. desde: el reporte anterior; lo que pasó después es novedad. En el primero, todo lo de esos 30 días. */
export async function datos({ ahora = new Date(), desde = new Date(+ahora - DIAS * DIA), q = pdb.q } = {}) {
  const { SQL_NEGOCIOS, etapaDe, migrarNegocios, salioEl } = await import('./negocios.js'), { paraNegocio, visibles } = await import('./rutas.js');
  await migrarNegocios({ q });
  const filas = (await q(SQL_NEGOCIOS)).rows.filter((f) => f.enviado_en && !f.prueba && !f.agencia), hechos = await hechosDe(filas.map((f) => f.id), { q }), d0 = await desdeCuando({ q });
  const out = [];
  for (const f of filas) {
    const v = queVio(f, hechos.get(f.id), { total: paraNegocio(f).length, desde: d0 }), en = salioEl(f) || new Date(f.enviado_en), nuevo = Boolean(v.ultimo && v.ultimo > desde);
    if (ahora - en > DIAS * DIA && !nuevo) continue;
    const et = etapaDe(f, visibles(f).length, { ahora });
    out.push({ folio: f.folio, nombre: f.nombre, en, v, nuevo, llamar: Boolean(et.llamar), cliente: et.e === 'clientes' });
  }
  return out.sort((a, b) => b.nuevo - a.nuevo || b.en - a.en || a.nombre.localeCompare(b.nombre, 'es'));
}

const ficha = (x) => `${x.nombre} (mensaje del ${dia(x.en)}${x.cliente ? ', ya es cliente' : x.llamar ? ', por llamar' : ''})\n${renglones(x.v).map(([a, b]) => `${a}: ${b}`).join('\n')}`;

/** El texto, partido en mensajes que Telegram acepta. Un negocio nunca queda partido en dos. */
export function textos(xs, { ahora = new Date(), primero = false } = {}) {
  const cab = `Reporte de la mañana\n${mayus(nombreDia(ahora))}`;
  if (!xs.length) return [`${cab}\n\nEn los últimos ${DIAS} días no se le mandó el mensaje a ningún negocio, y los de antes no hicieron nada nuevo.`];
  const cuenta = (que, texto) => { const si = xs.filter((x) => x.v[que].v === 'si').length, ns = xs.filter((x) => x.v[que].v === 'no_se').length; return `${texto}: ${si}${ns ? `, y de ${ns} no se sabe` : ''}`; };
  const no = xs.filter((x) => x.v.dijo.no), nuevos = xs.filter((x) => x.nuevo), resto = xs.filter((x) => !x.nuevo);
  const partes = [`${cab}\n\n${N(xs.length, 'negocio con el mensaje enviado', 'negocios con el mensaje enviado')}\n${[cuenta('leyo', 'Lo leyeron'), cuenta('abrio', 'Abrieron la liga'), cuenta('paginas', 'Abrieron alguna página'), cuenta('publicaciones', 'Vieron publicaciones'),
    `Contestaron: ${xs.filter((x) => x.v.dijo.v === 'si').length}`, `Dijeron que no: ${no.length}${no.length ? ` (${no.map((x) => x.nombre).join(', ')})` : ''}`, `Por llamar: ${xs.filter((x) => x.llamar).length}`].join('\n')}`];
  if (nuevos.length) partes.push(`${primero ? 'Ya hicieron algo' : 'Con novedad desde el reporte anterior'} (${nuevos.length})`, ...nuevos.map(ficha));
  if (resto.length) partes.push(nuevos.length ? `${primero ? 'Todavía no hacen nada' : 'Sin novedad'} (${resto.length})` : primero ? 'Todavía ninguno ha hecho algo que conste.' : 'Ninguno hizo algo nuevo desde el reporte anterior.', ...resto.map(ficha));
  const out = [''];
  for (const p of partes.map((x) => x.slice(0, TOPE))) { if (out.at(-1) && out.at(-1).length + p.length + 2 > TOPE) out.push(p); else out[out.length - 1] += `${out.at(-1) ? '\n\n' : ''}${p}`; }
  return out;
}

/** El de hoy, una sola vez por fecha aunque haya dos contenedores. Solo a Sebastián. */
export async function reporteDeLaManana({ ahora = new Date(), q = pdb.q, enviar = null, preguntar = pasadaLecturas } = {}) {
  if (!pdb.activo() && q === pdb.q) return { apagado: 'sin base' };
  await migrarReporte({ q });
  const fecha = fechaLocal(ahora), chats = await chatsDe(SEBASTIAN, { q });
  if (!chats.length) { console.log('[reporte mañana] Sebastián no tiene ligado el bot'); return { espera: 'sin chat' }; }
  const anterior = (await q(`SELECT max(valor) AS v FROM prospeccion.config WHERE clave LIKE 'reporte_manana_2%'`)).rows[0]?.v;
  if (!(await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [`reporte_manana_${fecha}`, ahora.toISOString()])).rows.length) return { ya: fecha };
  let xs, ts, llegaron = 0;
  try {
    await preguntar({ q }).catch((e) => console.error('[reporte mañana] lecturas', e.message));
    xs = await datos({ ahora, q, ...(anterior ? { desde: new Date(anterior) } : {}) }); ts = textos(xs, { ahora, primero: !anterior });
    enviar ||= (await import('./telegram_revision.js')).enviarTexto;
    for (const chat of chats) for (const t of ts) { await enviar(chat, t); llegaron++; }
  } catch (e) {
    // Si no salió nada, se quita la marca para que lo vuelva a intentar el siguiente arranque.
    if (!llegaron) await q(`DELETE FROM prospeccion.config WHERE clave=$1`, [`reporte_manana_${fecha}`]);
    throw e;
  }
  console.log(`[reporte mañana] ${fecha}: ${xs.length} negocios, ${xs.filter((x) => x.nuevo).length} con novedad, ${llegaron} mensajes a Sebastián`);
  return { fecha, negocios: xs.length, mensajes: llegaron };
}

/** La hora local (Ciudad de México, sin horario de verano). */
const horaDe = (d) => new Date(+d - 6 * 3600e3).getUTCHours();
/** ¿Al arrancar toca mandar el de hoy? Solo si el contenedor no estaba a las 7, y no después de mediodía. */
export const tocaAlArrancar = (ahora) => horaDe(ahora) >= HORA && horaDe(ahora) < 12;

export function programarReporteManana() {
  if (process.env.NODE_ENV === 'test') return;
  const ahoraSi = (de) => reporteDeLaManana().catch((e) => console.error(`[reporte mañana] ${de}`, e.message));
  cron.schedule(`0 ${HORA} * * *`, () => ahoraSi('diario'), { timezone: ZONA });
  // Si lo leyeron se pregunta cada hora, para que la ficha de Por llamar esté al día sin esperar al reporte.
  cron.schedule('25 * * * *', () => { if (pdb.activo()) pasadaLecturas().catch((e) => console.error('[leído]', e.message)); }, { timezone: ZONA });
  setTimeout(async () => {
    try {
      if (!pdb.activo()) return;
      await migrarReporte();
      const primero = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('reporte_manana_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()])).rows.length > 0;
      await pasadaLecturas();
      // Cómo saldría, para revisarlo en el registro. El primer arranque no manda nada.
      const xs = await datos(); console.log(`[reporte mañana] así va: ${JSON.stringify(xs.map((x) => [x.folio, x.nuevo ? 'novedad' : '', ...renglones(x.v).map((r) => r.join(': '))]))}`);
      if (!primero && tocaAlArrancar(new Date())) await ahoraSi('arranque');
    } catch (e) { console.error('[reporte mañana] inicio', e.message); }
  }, 100000).unref?.();
}
