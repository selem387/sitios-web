// Qué hizo cada negocio con el mensaje que se le mandó (30-dic-2026, Sebastián por voz: "que el mensaje se envíe con reporte, con seguimiento,
// de si lo vio, de si le dio clic a algún enlace, de si vio alguna página, todo, cuántas páginas vio, si vio publicaciones, cuántas publicaciones
// vio, cada cliente"). Lo usan el reporte de cada mañana (reporte_manana.js) y la ficha de Por llamar, para que digan lo mismo.
//
// Lo que no se puede saber se dice así, no se cuenta como que no lo vio:
//  - Leído: lo dice WhatsApp, y solo si el negocio tiene encendido ese aviso. De un mensaje mandado a mano desde el WhatsApp de Intiviso se
//    pregunta igual; si no contesta, no se sabe. Quien abrió su liga lo leyó. Correo, Instagram y Messenger no avisan.
//  - Páginas abiertas: se guardan desde DESDE (la primera vez que esto corrió en el sitio). De lo de antes no hay dato.
//  - Lo que se abrió sin la liga de su mensaje pudo ser alguien del equipo.
// Aquí nada le escribe a un negocio: solo se lee la base y se le pregunta a YCloud por mensajes que ya salieron.
import * as pdb from './db.js';
import { marcaDe, MARCAS } from './marca.js';
import { primeroDe } from './que_primero.js';
import { visible } from '../mes/revision.js';
import { planDe } from '../calendario/precio_del_dia.js';

const ZONA = 'America/Merida';
const valida = (x) => { const d = x ? new Date(x) : null; return d && !Number.isNaN(+d) ? d : null; };
const dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long' });
const cuando = (x) => `el ${dia(x)}, ${new Date(x).toLocaleTimeString('es-MX', { timeZone: ZONA, hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')}`;
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : String(xs[0] ?? ''));
const las = (xs) => lista(xs.map((x) => `la ${x}`));
const punto = (t) => (/[.»?!]$/.test(t) ? t : `${t}.`);

/* ---------------- Desde cuándo se guardan las páginas ---------------- */
let desde = null;
export async function desdeCuando({ q = pdb.q } = {}) {
  if (desde && q === pdb.q) return desde;
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('paginas_vistas_desde', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  const d = valida((await q(`SELECT valor FROM prospeccion.config WHERE clave='paginas_vistas_desde'`)).rows[0]?.valor) || new Date();
  if (q === pdb.q) desde = d;
  return d;
}

/* ---------------- Lo guardado ---------------- */

/** Lo que hay de cada negocio, además de lo que ya trae SQL_NEGOCIOS → Map id → { envios, clics, mensajes }. */
export async function hechosDe(ids, { q = pdb.q } = {}) {
  const por = new Map(ids.map((id) => [id, { envios: [], clics: [], mensajes: [] }]));
  if (!ids.length) return por;
  const [e, k, m] = await Promise.all([
    q(`SELECT negocio_id, canal, estado, creado, detalle->>'entrega' AS entrega, detalle->>'leido' AS leido, detalle->>'recibido' AS recibido, detalle->>'no_llego' AS no_llego, detalle->>'manual' AS manual, detalle->>'salio' AS salio
      FROM prospeccion.envios WHERE negocio_id = ANY($1) AND paso = 0`, [ids]),
    // Los ids son enteros; los clics viejos del equipo ya vienen con otro tipo (ver_equipo, ver_prueba).
    q(`SELECT negocio_id, tipo, opcion, codigo, creado FROM prospeccion.clics WHERE negocio_id = ANY($1) AND tipo NOT IN ('ver_equipo','ver_prueba') ORDER BY creado, id`, [ids]),
    q(`SELECT negocio_id, texto, creado FROM prospeccion.wa_mensajes WHERE negocio_id = ANY($1) AND de = 'prospecto' ORDER BY creado, id`, [ids]),
  ]);
  for (const [filas, a] of [[e, 'envios'], [k, 'clics'], [m, 'mensajes']]) for (const x of filas.rows) por.get(x.negocio_id)?.[a].push(x);
  return por;
}

/** ¿Escribió que no quiere? Solo lo inequívoco: lo dudoso se enseña tal cual y lo decide una persona. */
export const dijoNo = (t) => /^\W*baja\W*$/i.test(t || '') || /\bno (me|nos) (interesa|escriban|manden)|\bno (estoy|estamos) interesad|\bya no (me|nos) escriban|^\W*no,? (muchas )?gracias\W*$/i.test(t || '');
const NO_CUENTA = new Set(['ver', 'ver_pagina', 'editor', 'elige', 'elige_cambios', 'no_gusta', 'whatsapp', 'baja', 'respondio_manual', 'seguimiento_manual', 'respuesta_manual']);
const cita = (t) => { const s = String(t || '').replace(/https?:\/\/\S+/g, '(liga)').replace(/\s+/g, ' ').trim(); return s.length > 140 ? `${s.slice(0, 139).trim()}…` : s; };

/**
 * f: fila de SQL_NEGOCIOS; h: lo suyo de hechosDe; total: cuántas páginas ve el negocio; desde: desdeCuando().
 * → { leyo, abrio, paginas, publicaciones, dijo } cada uno { v: 'si' | 'no' | 'no_se', t }, con dijo.no si no quiere; hizo: [lo que tocó]; ultimo: Date | null
 */
export function queVio(f, h, { total = 0, desde: d0 }) {
  const env = valida(f.enviado_en) || new Date(0), d = valida(d0) || new Date();
  const clics = h.clics.filter((k) => new Date(k.creado) >= env), de = (...t) => clics.filter((k) => t.includes(k.tipo));
  const suyas = de('ver').filter((k) => k.codigo), sueltas = Number(f.veces_sin) || 0;
  const wa = h.envios.find((e) => e.canal === 'whatsapp'), porWa = wa && ['manual', 'enviado'].includes(wa.estado);
  const leido = h.envios.map((e) => valida(e.leido)).find(Boolean), dijeron = h.mensajes.filter((m) => new Date(m.creado) >= env);

  const leyo = leido ? { v: 'si', t: `Sí, ${cuando(leido)}` }
    : wa?.entrega === 'read' ? { v: 'si', t: 'Sí' }
      : suyas.length ? { v: 'si', t: 'Sí, porque abrió su liga' }
        : dijeron.length ? { v: 'si', t: 'Sí, porque contestó' }
          : wa?.entrega === 'failed' && porWa || wa?.no_llego ? { v: 'no', t: 'No: WhatsApp no pudo entregarlo' }
          : !porWa ? { v: 'no_se', t: 'No se sabe: no fue por WhatsApp, y los otros medios no avisan' }
            : wa.entrega === 'delivered' || wa.recibido ? { v: 'no_se', t: 'No se sabe: le llegó, pero WhatsApp no avisa que lo haya leído. Puede no haberlo abierto o tener apagado ese aviso' }
              : wa.estado === 'manual' && !wa.salio && !f.ultimo_nuestro && marcaDe(f).nombre === MARCAS.intiviso.nombre ? { v: 'no_se', t: 'No se sabe: ese mensaje no aparece en el WhatsApp de Intiviso. Puede que no se haya mandado, o que haya salido de otro número' }
                : wa.estado === 'manual' ? { v: 'no_se', t: 'No se sabe: se mandó a mano y WhatsApp no nos pasa ese dato' }
                  : { v: 'no_se', t: 'No se sabe: WhatsApp todavía no confirma que le haya llegado' };

  const abrio = suyas.length ? { v: 'si', t: `Sí${suyas.length > 1 ? `, ${suyas.length} veces. La última` : ','} ${cuando(suyas.at(-1).creado)}` }
    : sueltas ? { v: 'no_se', t: `No se sabe: se abrió${sueltas > 1 ? ` ${sueltas} veces` : ''}, pero pudo ser alguien del equipo` }
      : { v: 'no', t: 'No la ha abierto' };

  const nums = [...new Set(de('ver_pagina').map((k) => Number(k.opcion)))].filter((n) => n > 0).sort((a, b) => a - b);
  // Entró antes de que se guardara: lo que haya abierto entonces no se sabe.
  const antes = suyas.some((k) => new Date(k.creado) < d);
  const paginas = nums.length ? { v: 'si', n: nums.length, t: `${antes ? 'Por lo menos ' : ''}${nums.length} de ${Math.max(total, nums.length)} (${las(nums)})${antes ? `. Antes del ${dia(d)} esto no se guardaba` : ''}` }
    : antes ? { v: 'no_se', t: `No se sabe: entró antes del ${dia(d)}, cuando esto no se guardaba` }
      : suyas.length ? { v: 'no', t: 'Ninguna completa. A lo mucho, las miniaturas de la lista' }
        : sueltas ? { v: 'no_se', t: 'No se sabe: no consta quién abrió la liga' }
          : { v: 'no', t: 'Ninguna: no ha abierto la liga' };

  const m = f.mes_pub, son = Number(m?.total) || 0, vio = Math.min(Number(m?.dias_vistos) || 0, son), abrioPubs = valida(m?.abierto_en);
  // A sus publicaciones se llega desde su liga o por un mensaje aparte. Si no pasó ninguna de las dos, quien las abrió no se sabe.
  const dudoso = abrioPubs && (abrioPubs < env || (!suyas.length && !(m.enviado_en && !f.recorrido?.pedido_en)));
  const publicaciones = !son || !visible(f, m) ? { v: 'no', nada: true, t: 'Todavía no tiene publicaciones que ver en su liga' }
    : !abrioPubs ? { v: 'no', t: `Ninguna de sus ${son}` }
      : dudoso ? { v: 'no_se', t: 'No se sabe: se abrieron, pero pudo ser alguien del equipo' }
        : { v: 'si', n: vio, t: vio ? `${vio} de ${son}` : `Entró a verlas y no abrió ninguna de las ${son}` };

  const hizo = [], pr = primeroDe(f), ult = (t) => [...new Set(de(...t).map((k) => k.opcion).filter(Boolean))];
  if (pr) hizo.push(`Quiso ver primero ${pr === 'publicaciones' ? 'sus publicaciones' : 'su sitio web'}`);
  if (f.eligio?.opcion) hizo.push(`Eligió la página ${f.eligio.opcion}`);
  if (ult(['elige_cambios']).length) hizo.push(`Quiere cambios en ${las(ult(['elige_cambios']))}`);
  if (ult(['no_gusta']).length) hizo.push(`No le gustó ${las(ult(['no_gusta']))}`);
  if (f.recorrido?.dominio_en) hizo.push('Eligió su dominio');
  if (publicaciones.v === 'si' && m.planes_vistos_en) hizo.push('Vio los planes');
  if (publicaciones.v === 'si' && m.plan) hizo.push(`Eligió el plan ${planDe(m.plan)?.nombre?.toLowerCase() || m.plan}`);
  // Lo que se agregue después a la página (por ejemplo, "no me interesa publicar en redes") sale aquí con su nombre, sin tocar este archivo.
  for (const t of new Set(clics.filter((k) => !NO_CUENTA.has(k.tipo)).map((k) => k.tipo))) hizo.push(`En su liga tocó "${t.replace(/_/g, ' ')}"`);

  const ultimoMsg = dijeron.at(-1), no = dijeron.filter((x) => dijoNo(x.texto)).at(-1), aMano = de('respondio_manual').at(-1);
  const dijo = f.baja ? { v: 'si', no: true, t: `Pidió que no le escribamos más${no ? `: «${cita(no.texto)}»` : ''}` }
    : no ? { v: 'si', no: true, t: `Dijo que no ${cuando(no.creado)}: «${cita(no.texto)}»` }
      : ultimoMsg ? { v: 'si', t: `Contestó ${cuando(ultimoMsg.creado)}${cita(ultimoMsg.texto) ? `: «${cita(ultimoMsg.texto)}»` : ''}` }
        : aMano ? { v: 'si', t: `Contestó por otro lado, anotado ${cuando(aMano.creado)}` }
          : de('whatsapp').length ? { v: 'si', t: 'Tocó el botón de WhatsApp de su página y no llegó ningún mensaje' }
            : { v: 'no', t: 'No ha contestado' };

  const fechas = [leido, ...suyas.map((k) => k.creado), ...clics.filter((k) => !/^ver$|_manual$|^editor$/.test(k.tipo)).map((k) => k.creado), aMano?.creado, ...dijeron.map((x) => x.creado),
    publicaciones.v === 'si' ? m.visto_en : null, f.recorrido?.primero_en, f.recorrido?.eligio_en, f.recorrido?.dominio_en].map(valida).filter(Boolean);
  return { leyo, abrio, paginas, publicaciones, dijo, hizo, ultimo: fechas.length ? new Date(Math.max(...fechas)) : null };
}

/** Los renglones, iguales en el reporte y en la ficha: [[qué, respuesta], ...]. Quien no ha abierto nada no repite "ninguna" en cada uno. */
export function renglones(v) {
  const nada = v.abrio.v === 'no' && v.paginas.v === 'no' && v.publicaciones.v === 'no';
  const r = [['Leyó el mensaje', v.leyo.t], ['Abrió la liga', nada ? 'No, así que no ha visto páginas ni publicaciones' : v.abrio.t]];
  if (!nada) r.push(['Páginas que abrió', v.paginas.t], ['Publicaciones que vio', v.publicaciones.t]);
  if (v.hizo.length) r.push(['Qué tocó', v.hizo.join('. ')]);
  r.push(['Respuesta', v.dijo.t]);
  return r.map(([a, b]) => [a, punto(b)]);
}

/** Lo de un negocio, para su ficha. */
export async function paraLaFicha(f, { h = null, total = 0, q = pdb.q } = {}) {
  return renglones(queVio(f, h || (await hechosDe([f.id], { q })).get(f.id), { total, desde: await desdeCuando({ q }) }));
}

/* ---------------- Preguntar si lo leyó ---------------- */

export const DIAS_LECTURA = 30;
/**
 * Pregunta a YCloud por los primeros WhatsApp de los últimos 30 días que no consta que se hayan leído. No toca `entrega` (de eso viven "sin
 * WhatsApp" y las portadas): anota aparte `leido`, `recibido` y `preguntado`. Si YCloud no conoce el mensaje, no se vuelve a preguntar.
 */
export async function pasadaLecturas({ q = pdb.q, estado = null, limite = 200 } = {}) {
  if (!estado && !process.env.YCLOUD_API_KEY) return { apagado: true };
  estado ||= (await import('./sin_whatsapp.js')).estadoMensaje;
  const filas = (await q(`SELECT v.id, coalesce(v.detalle->>'ycloud_id', v.detalle->>'eco', CASE WHEN v.estado = 'manual' THEN (SELECT m.externo FROM prospeccion.wa_mensajes m
        WHERE m.negocio_id = v.negocio_id AND m.de IN ('plantilla','operadora') AND m.externo IS NOT NULL AND m.creado >= v.creado - interval '5 minutes' ORDER BY m.creado, m.id LIMIT 1) END) AS mensaje
      FROM prospeccion.envios v WHERE v.canal = 'whatsapp' AND v.paso = 0 AND v.estado IN ('enviado','manual') AND v.detalle->>'leido' IS NULL AND v.detalle->>'sin_lectura' IS NULL AND v.detalle->>'no_llego' IS NULL
        AND v.creado > now() - ($1 || ' days')::interval ORDER BY v.detalle->>'preguntado' NULLS FIRST, v.id LIMIT $2`, [String(DIAS_LECTURA), limite])).rows;
  const out = { preguntados: 0, leidos: 0, recibidos: 0, sin_dato: 0, sin_numero: 0, fallas: 0 };
  const anota = (id, x) => q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE id = $1`, [id, JSON.stringify({ ...x, preguntado: new Date().toISOString() })]);
  for (const f of filas) {
    if (!f.mensaje) { out.sin_numero++; continue; }
    out.preguntados++;
    let m;
    try { m = await estado(f.mensaje); } catch (err) {
      if (/YCloud mensaje 4(00|04|22)\b/.test(err.message)) { out.sin_dato++; await anota(f.id, { sin_lectura: true }); } else { out.fallas++; console.error('[leído]', f.id, err.message); }
      continue;
    }
    const st = String(m?.status || '').toLowerCase(), de = (x) => (valida(x) || new Date()).toISOString();
    if (st === 'read') { out.leidos++; await anota(f.id, { leido: de(m.readTime), recibido: de(m.deliverTime || m.readTime) }); }
    else if (st === 'delivered') { out.recibidos++; await anota(f.id, { recibido: de(m.deliverTime) }); }
    else if (st === 'failed') { out.no_llegaron = (out.no_llegaron || 0) + 1; await anota(f.id, { no_llego: true }); }
    else await anota(f.id, {});
  }
  if (out.preguntados) console.log(`[leído] ${JSON.stringify(out)}`);
  return out;
}
