// Reporte diario de propuestas enviadas (pedido de Sebastián, 15-dic-2026): de lunes a viernes a las 7 pm (hora de Ciudad
// de México) el bot de revisión (@revision_websites_bot) manda por Telegram cuántos mensajes con la oferta de sitios se
// mandaron desde el reporte anterior, y un renglón por negocio: hora, nombre, cuántas propuestas y por qué canales. Sin
// ligas a las propuestas. Llega aunque no se haya mandado nada. El del lunes cubre del viernes 7 pm al lunes 7 pm, con el
// sábado y el domingo aparte.
//
// Canales: WhatsApp y correo los registra el sistema (prospeccion.envios, paso 0 = la oferta); Instagram y Messenger los
// confirma la operadora con los botones del aviso de "sin WhatsApp" (canal instagram / messenger en la misma tabla).
//
// Destinatarios (Telegram no deja escribirle a un número): cada quien abre el bot y comparte su número una vez; el chat queda
// ligado en prospeccion.reporte_tg (o ya lo estaba como operadora en prospeccion.operadoras_tg con ese número).
//  - PROSPECCION_REPORTE_CEL: "celular:Nombre" separados por coma (últimos 10 dígitos). Quiénes pueden ligarse.
//  - PROSPECCION_REPORTE_ACTIVOS: celulares que reciben el reporte diario. De inicio solo Sebastián; Jessica y Giancarlo
//    entran cuando él dé el sí a la prueba.
import cron from 'node-cron';
import * as pdb from './db.js';

export const ZONA = 'America/Mexico_City';
const OFFSET_MS = 6 * 3600e3; // México sin horario de verano desde 2022: UTC-6 todo el año.
export const HORA = 19;

export const DESTINOS = () => String(process.env.PROSPECCION_REPORTE_CEL || '5527069296:Sebastián,5544422461:Yesica,5513304596:Giancarlo')
  .split(',').map((x) => { const [cel, ...nom] = x.split(':'); const nombre = nom.join(':').trim() || null; return { cel: String(cel).replace(/\D/g, '').slice(-10), nombre: /^jessica$/i.test(nombre || '') ? 'Yesica' : nombre }; })
  .filter((d) => d.cel.length === 10);
export const ACTIVOS = () => String(process.env.PROSPECCION_REPORTE_ACTIVOS || '5527069296').split(',').map((x) => x.replace(/\D/g, '').slice(-10)).filter(Boolean);
export const SEBASTIAN = '5527069296';
const ultimos10 = (x) => String(x || '').replace(/\D/g, '').slice(-10);

/** Destinatario por celular, o null si ese número no está en la lista. */
export const destinoDe = (cel) => DESTINOS().find((d) => d.cel === ultimos10(cel)) || null;

let listo = false;
export async function migrarReporte({ q = pdb.q } = {}) {
  if (listo) return;
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.reporte_tg (chat_id bigint PRIMARY KEY, celular text NOT NULL, nombre text, creado timestamptz NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  listo = true;
}

/* ---------------- Fechas (hora de Ciudad de México) ---------------- */

const local = (d) => new Date(new Date(d).getTime() - OFFSET_MS); // sus campos UTC son la hora local
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaLocal = (d) => local(d).toISOString().slice(0, 10);
/** Las 7 pm (hora local) del día local de `d`, como instante. */
const sieteDe = (d) => { const l = local(d); return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate(), HORA) + OFFSET_MS); };
const diaDe = (d) => local(d).getUTCDay();
export function hora(d) {
  const l = local(d); const h = l.getUTCHours(); const m = String(l.getUTCMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}
export const nombreDia = (d) => { const l = local(d); return `${DIAS[l.getUTCDay()]} ${l.getUTCDate()} de ${MESES[l.getUTCMonth()]}`; };
/** "7 pm" o "8:15 pm" */
export const horaCorta = (d) => hora(d).replace(':00 ', ' ');
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Periodo que cubre el reporte que se manda en `ahora`: del día hábil anterior a las 7 pm hasta las 7 pm de hoy (o hasta
 * `ahora` si es antes, como en la prueba). El lunes empieza el viernes a las 7 pm.
 */
export function periodo(ahora = new Date(), { hastaAhora = false } = {}) {
  const hoy7 = sieteDe(ahora);
  const fin = hastaAhora || ahora < hoy7 ? new Date(ahora) : hoy7;
  const atras = diaDe(ahora) === 1 ? 3 : diaDe(ahora) === 0 ? 2 : 1;
  const inicio = new Date(hoy7.getTime() - atras * 86400e3);
  return { inicio, fin, lunes: diaDe(ahora) === 1 };
}

/* ---------------- Datos ---------------- */

const NOMBRE_CANAL = { whatsapp: 'WhatsApp', whatsapp_fallido: 'WhatsApp (no le llegó)', correo: 'correo', instagram: 'Instagram', messenger: 'Messenger' };
const ORDEN = ['whatsapp', 'whatsapp_fallido', 'correo', 'instagram', 'messenger'];

/** Propuestas que el negocio puede ver con su liga (las ocultas no cuentan). */
export function propuestasVisibles(n) {
  const total = Array.isArray(n.opciones) ? n.opciones.length : 0;
  const oc = new Set((Array.isArray(n.ocultas) ? n.ocultas : []).map(Number));
  let v = 0;
  for (let i = 1; i <= total; i++) if (!oc.has(i)) v++;
  return v;
}

/** Cuándo salió de verdad un envío v: el que estuvo en la fila se anotó antes. */
export const EN = `coalesce(CASE WHEN v.detalle->>'enviado' ~ '^20\\d\\d-(0[1-9]|1[0-2])-([0-2]\\d|3[01])T' THEN (v.detalle->>'enviado')::timestamptz END, v.creado)`;
/** Envíos de la oferta (paso 0) entre inicio y fin: WhatsApp, correo, Instagram y Messenger. */
export async function enviosEntre(inicio, fin, { q = pdb.q } = {}) {
  const r = await q(`SELECT v.negocio_id, v.canal, v.estado, ${EN} AS en, n.nombre, n.opciones, n.ocultas
    FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id = v.negocio_id
    WHERE to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true' AND v.paso = 0 AND ((v.canal = 'whatsapp' AND v.estado IN ('enviado','manual','sin_whatsapp'))
      OR (v.canal IN ('correo','instagram','messenger') AND v.estado = 'enviado'))
      AND ${EN} >= $1 AND ${EN} < $2
    ORDER BY ${EN}`, [inicio, fin]);
  return r.rows;
}

/** Un renglón por negocio: la primera hora del periodo, sus propuestas visibles y los canales. */
export function agrupar(filas) {
  const por = new Map();
  for (const f of filas) {
    const canal = f.canal === 'whatsapp' && f.estado === 'sin_whatsapp' ? 'whatsapp_fallido' : f.canal;
    const g = por.get(f.negocio_id) || { negocio_id: f.negocio_id, nombre: f.nombre, en: new Date(f.en), propuestas: propuestasVisibles(f), canales: new Set() };
    if (new Date(f.en) < g.en) g.en = new Date(f.en);
    g.canales.add(canal);
    por.set(f.negocio_id, g);
  }
  return [...por.values()].sort((a, b) => a.en - b.en).map((g) => ({ ...g, canales: ORDEN.filter((c) => g.canales.has(c)) }));
}

/** "WhatsApp, correo e Instagram" */
export function lista(xs) {
  if (xs.length <= 1) return xs.join('');
  const ult = xs[xs.length - 1];
  return `${xs.slice(0, -1).join(', ')} ${/^(i|hi)/i.test(ult) ? 'e' : 'y'} ${ult}`;
}

const renglon = (g, { prefijo = '' } = {}) => `${prefijo}${hora(g.en)} · ${g.nombre} · ${g.propuestas} ${g.propuestas === 1 ? 'propuesta' : 'propuestas'} · ${lista(g.canales.map((c) => NOMBRE_CANAL[c]))}`;

/** Texto del reporte (sin formato, para que ningún nombre de negocio lo rompa). */
export function textoReporte(filas, { inicio, fin, lunes = false, prueba = false } = {}) {
  const grupos = agrupar(filas);
  const cuenta = (canal) => filas.filter((f) => (canal === 'whatsapp_fallido' ? f.canal === 'whatsapp' && f.estado === 'sin_whatsapp' : f.canal === canal && !(canal === 'whatsapp' && f.estado === 'sin_whatsapp'))).length;
  const wa = cuenta('whatsapp');
  const otros = [['whatsapp_fallido', 'WhatsApp que no le llegaron (número sin WhatsApp)'], ['correo', 'Correos'], ['instagram', 'Instagram'], ['messenger', 'Messenger']]
    .map(([c, t]) => [t, cuenta(c)]).filter(([, k]) => k > 0).map(([t, k]) => `${t}: ${k}`);
  const hoyF = fechaLocal(new Date(fin.getTime() - 1));
  const l = [
    `${prueba ? 'PRUEBA · ' : ''}Propuestas de página web enviadas`,
    `${mayus(nombreDia(new Date(fin.getTime() - 1)))}. Del ${nombreDia(inicio)} a las 7 pm al ${nombreDia(new Date(fin.getTime() - 1))} a las ${horaCorta(fin)}.`,
    `Mensajes de WhatsApp con la oferta: ${wa}${otros.length ? `\n${otros.join('\n')}` : ''}\nNegocios contactados: ${grupos.length}`,
  ];
  if (lunes) {
    // Viernes después de las 7 pm, sábado, domingo y lunes, cada uno aparte (aunque no tenga envíos).
    for (let k = 0; k < 4; k++) {
      const dia = new Date(inicio.getTime() + k * 86400e3);
      const f = fechaLocal(dia);
      const gs = grupos.filter((g) => fechaLocal(g.en) === f);
      const titulo = k === 0 ? `${mayus(nombreDia(dia))}, después de las 7 pm` : k === 3 ? `${mayus(nombreDia(dia))}, hasta las ${horaCorta(fin)}` : mayus(nombreDia(dia));
      l.push(`${titulo}\n${gs.length ? gs.map((g) => renglon(g)).join('\n') : 'Sin envíos.'}`);
    }
  } else if (grupos.length) {
    l.push(grupos.map((g) => renglon(g, { prefijo: fechaLocal(g.en) === hoyF ? '' : 'Ayer ' })).join('\n'));
  } else {
    l.push('No se envió ninguna propuesta en este periodo.');
  }
  if (grupos.length) l.push('Propuestas = las que el negocio puede ver con su liga.');
  return l.join('\n\n').slice(0, 4000);
}

/* ---------------- Destinatarios ---------------- */

/** Liga un chat al reporte (cuando comparte su número). */
export async function ligar(chat, cel, nombre, { q = pdb.q } = {}) {
  await migrarReporte({ q });
  await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular, nombre) VALUES ($1,$2,$3) ON CONFLICT (chat_id) DO UPDATE SET celular=EXCLUDED.celular, nombre=EXCLUDED.nombre`, [chat, ultimos10(cel), nombre]);
}

/** Chats ligados a un celular: los del reporte y, si ya era operadora con ese número, el suyo. */
export async function chatsDe(cel, { q = pdb.q } = {}) {
  await migrarReporte({ q });
  const r = await q(`SELECT chat_id FROM prospeccion.reporte_tg WHERE celular=$1 UNION SELECT chat_id FROM prospeccion.operadoras_tg WHERE right(regexp_replace(celular, '\\D', '', 'g'), 10)=$1`, [ultimos10(cel)]);
  return r.rows.map((x) => x.chat_id);
}

/** ¿Este chat recibe el reporte? */
export async function chatEnReporte(chat, { q = pdb.q } = {}) {
  await migrarReporte({ q });
  const cels = DESTINOS().map((d) => d.cel);
  const r = await q(`SELECT 1 FROM prospeccion.reporte_tg WHERE chat_id=$1 UNION SELECT 1 FROM prospeccion.operadoras_tg WHERE chat_id=$1 AND right(regexp_replace(celular, '\\D', '', 'g'), 10) = ANY($2)`, [chat, cels]);
  return r.rows.length > 0;
}

/** Quién está ligado y quién recibe el diario (sin números completos). */
export async function estadoDestinos({ q = pdb.q } = {}) {
  const act = ACTIVOS();
  const out = [];
  for (const d of DESTINOS()) out.push({ nombre: d.nombre, termina: d.cel.slice(-4), ligado: (await chatsDe(d.cel, { q })).length > 0, diario: act.includes(d.cel) });
  return out;
}

/* ---------------- Envío ---------------- */

async function mandar(cels, texto, { enviar, q = pdb.q } = {}) {
  enviar ||= (await import('./telegram_revision.js')).enviarTexto;
  const res = [];
  for (const cel of cels) {
    const d = destinoDe(cel);
    const chats = await chatsDe(cel, { q });
    let ok = 0;
    for (const chat of chats) { try { await enviar(chat, texto); ok++; } catch (err) { console.error('[reporte] telegram', d?.nombre || cel.slice(-4), err.message); } }
    res.push({ nombre: d?.nombre || null, termina: cel.slice(-4), chats: chats.length, enviados: ok });
  }
  return res;
}

/** Reporte del día. Una sola vez por fecha (la marca en prospeccion.config evita repetirlo si hay dos contenedores). */
export async function reporteDelDia({ ahora = new Date(), q = pdb.q, enviar } = {}) {
  if (!pdb.activo() && q === pdb.q) return { apagado: 'sin base' };
  await migrarReporte({ q });
  const fecha = fechaLocal(ahora);
  const marca = await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave`, [`reporte_diario_${fecha}`, new Date().toISOString()]);
  if (!marca.rows.length) return { ya: fecha };
  const per = periodo(ahora);
  const filas = await enviosEntre(per.inicio, per.fin, { q });
  const texto = textoReporte(filas, per);
  const res = await mandar(ACTIVOS(), texto, { enviar, q });
  console.log(`[reporte] ${fecha}: ${agrupar(filas).length} negocios, ${filas.length} envíos → ${res.map((r) => `${r.nombre || r.termina} ${r.enviados}/${r.chats}`).join(', ')}`);
  return { fecha, negocios: agrupar(filas).length, envios: filas.length, res };
}

/** Reporte de prueba, solo a Sebastián, una vez (cuando su chat ya está ligado). */
export async function pruebaUnaVez({ ahora = new Date(), q = pdb.q, enviar } = {}) {
  if (!pdb.activo() && q === pdb.q) return null;
  await migrarReporte({ q });
  if (!(await chatsDe(SEBASTIAN, { q })).length) { console.log('[reporte] prueba: Sebastián todavía no abre el bot'); return { espera: 'Sebastián sin ligar' }; }
  const marca = await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('reporte_prueba_15dic', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]);
  if (!marca.rows.length) return { ya: true };
  const per = periodo(ahora, { hastaAhora: true });
  const filas = await enviosEntre(per.inicio, per.fin, { q });
  const texto = `${textoReporte(filas, { ...per, prueba: true })}\n\nEsta es una prueba solo para ti. Así llegará de lunes a viernes a las 7 pm.`;
  const res = await mandar([SEBASTIAN], texto, { enviar, q });
  console.log(`[reporte] prueba a Sebastián: ${agrupar(filas).length} negocios, ${filas.length} envíos, enviados ${res[0]?.enviados}/${res[0]?.chats}`);
  return { res, negocios: agrupar(filas).length, envios: filas.length };
}

/** Confirmación de la operadora: le mandó el mensaje por Instagram o Messenger. */
export async function marcarRed(negocioId, red, { por = null, destino = null, q = pdb.q } = {}) {
  if (!['instagram', 'messenger'].includes(red)) throw new Error('red desconocida');
  const r = await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,$2,0,$3,'enviado',$4)
    ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING creado`, [negocioId, red, destino, JSON.stringify({ manual: true, por, enviado: new Date().toISOString() })]);
  if (r.rows.length) return { nuevo: true, en: r.rows[0].creado };
  const y = (await q(`SELECT ${EN.replace(/v\./g, '')} AS en FROM prospeccion.envios WHERE negocio_id=$1 AND canal=$2 AND paso=0`, [negocioId, red])).rows[0];
  return { nuevo: false, en: y?.en || null };
}

export function programarReporte() {
  if (process.env.NODE_ENV === 'test') return;
  cron.schedule(`0 ${HORA} * * 1-5`, () => reporteDelDia().catch((e) => console.error('[reporte] diario', e.message)), { timezone: ZONA });
  setTimeout(async () => {
    try {
      if (!pdb.activo()) return;
      await migrarReporte();
      const ds = await estadoDestinos();
      console.log(`[reporte] destinatarios: ${ds.map((d) => `${d.nombre} (…${d.termina}) ligado=${d.ligado ? 'sí' : 'no'} diario=${d.diario ? 'sí' : 'no'}`).join('; ')}`);
      // Si el contenedor arrancó después de las 7 pm de un día hábil sin haber mandado el de hoy, lo manda (no en el primer arranque).
      const primero = (await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('reporte_diario_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()])).rows.length > 0;
      const ahora = new Date();
      if (!primero && diaDe(ahora) >= 1 && diaDe(ahora) <= 5 && ahora >= sieteDe(ahora)) await reporteDelDia({ ahora });
      await pruebaUnaVez();
    } catch (e) { console.error('[reporte] inicio', e.message); }
  }, 90000).unref?.();
}
