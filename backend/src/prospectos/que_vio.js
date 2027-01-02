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
import { quiereBaja } from './carrusel.js';
import { planDe } from '../calendario/precio_del_dia.js';

const ZONA = 'America/Merida';
const valida = (x) => { const d = x ? new Date(x) : null; return d && !Number.isNaN(+d) ? d : null; };
const dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long' });
const cuando = (x) => `el ${dia(x)}, ${new Date(x).toLocaleTimeString('es-MX', { timeZone: ZONA, hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')}`;
const lista = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : String(xs[0] ?? ''));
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

// ¿Escribió que no quiere? Con el mismo criterio con el que el sistema le deja de escribir (quiereBaja, carrusel.js): 'baja' solo si el mensaje
// entero dice eso; 'duda' se enseña con sus palabras y lo decide una persona. Un mensaje largo no es un "no" a secas.
const LARGO = 300, GRACIAS = /^\W*(?:ok|okay|vale|gracias|muchas gracias|ok gracias|saludos|igualmente)?\W*$/i;
export const dijoNo = (t, primera = true) => { const x = String(t || ''); return x.length > LARGO ? null : quiereBaja(x, { primera }); };
/** Lo que hace el negocio en su liga y ya tiene su texto, y lo que toca el equipo. Lo que se agregue después sale con su nombre. */
const DEL_NEGOCIO = ['ver', 'ver_pagina', 'ver_publicacion', 'sin_redes', 'elige', 'elige_cambios', 'no_gusta', 'whatsapp', 'baja'], DEL_EQUIPO = ['aprobado', 'editor', 'respondio_manual', 'seguimiento_manual', 'respuesta_manual'], CONOCIDOS = new Set([...DEL_NEGOCIO, ...DEL_EQUIPO]);
const cita = (t) => { const s = String(t || '').replace(/https?:\/\/\S+/g, '(liga)').replace(/\s+/g, ' ').trim(); return s.length > 140 ? `${s.slice(0, 139).trim()}…` : s; };

/**
 * f: fila de SQL_NEGOCIOS; h: lo suyo de hechosDe; orden: los números internos de las páginas que ve, en el orden en que las ve (loQueVe); desde: desdeCuando().
 * → { leyo, abrio, paginas, publicaciones, dijo } cada uno { v: 'si' | 'no' | 'no_se', t }, con dijo.no si no quiere; hizo: [lo que tocó]; ultimo: Date | null
 */
export function queVio(f, h, { orden = [], desde: d0 }) {
  const env = valida(f.enviado_en) || new Date(0), d = valida(d0) || new Date();
  const clics = h.clics.filter((k) => new Date(k.creado) >= env), de = (...t) => clics.filter((k) => t.includes(k.tipo));
  const suyas = de('ver').filter((k) => k.codigo), sueltas = de('ver').filter((k) => !k.codigo).length;
  // Eligió o marcó algo en su liga, aunque no conste con cuál entró.
  const eligio = de('elige', 'elige_cambios', 'no_gusta').length > 0 || valida(f.recorrido?.primero_en) >= env && Boolean(f.recorrido?.primero_en), entro = suyas.length > 0 || eligio;
  const wa = h.envios.find((e) => e.canal === 'whatsapp'), porWa = wa && ['manual', 'enviado'].includes(wa.estado);
  const leido = h.envios.map((e) => e.leido).find(Boolean), leidoEn = valida(leido), veSuNumero = porWa && marcaDe(f).nombre === MARCAS.intiviso.nombre, dijeron = h.mensajes.filter((m) => new Date(m.creado) >= env);

  // Se mandó a mano y no se vio salir del WhatsApp de Intiviso: pudo no salir, o salir de otro número, y ahí tampoco se ve si contestó.
  const sinRastro = veSuNumero && wa.estado === 'manual' && !wa.salio && !f.ultimo_nuestro;
  const leyo = leido ? { v: 'si', t: leidoEn ? `Sí, ${cuando(leidoEn)}` : 'Sí' }
    : wa?.entrega === 'read' ? { v: 'si', t: 'Sí' }
      : entro ? { v: 'si', t: 'Sí, porque abrió su liga' }
        : dijeron.length ? { v: 'si', t: 'Sí, porque contestó' }
          : porWa && (wa.entrega === 'failed' || wa.no_llego) ? { v: 'no', t: 'No: WhatsApp no pudo entregarlo' }
          : !porWa ? { v: 'no_se', t: 'No se sabe: no fue por WhatsApp, y los otros medios no avisan' }
            : wa.entrega === 'delivered' || wa.recibido ? { v: 'no_se', t: 'No se sabe: le llegó, pero WhatsApp no avisa que lo haya leído. Puede no haberlo abierto o tener apagado ese aviso' }
              : sinRastro ? { v: 'no_se', t: 'No se sabe: ese mensaje no aparece en el WhatsApp de Intiviso. Puede que no se haya mandado, o que haya salido de otro número' }
                : wa.estado === 'manual' ? { v: 'no_se', t: 'No se sabe: se mandó a mano y WhatsApp no nos pasa ese dato' }
                  : { v: 'no_se', t: 'No se sabe: WhatsApp todavía no confirma que le haya llegado' };

  const abrio = suyas.length ? { v: 'si', t: `Sí${suyas.length > 1 ? `, ${suyas.length} veces. La última` : ','} ${cuando(suyas.at(-1).creado)}` }
    : eligio ? { v: 'si', t: 'Sí, porque eligió algo en ella' }
      : sueltas ? { v: 'no_se', t: `No se sabe: se abrió${sueltas > 1 ? ` ${sueltas} veces` : ''} sin que conste quién, y pudo ser alguien del equipo` }
        : { v: 'no', t: 'No la ha abierto' };

  // Se dicen con el número que el negocio ve en su página ("Opción 2"), que es el que va a decir en la llamada, no con el interno.
  const abiertas = [...new Set(de('ver_pagina').map((k) => Number(k.opcion)))].filter((n) => n > 0), pos = (i) => orden.indexOf(Number(i)) + 1;
  const nums = abiertas.map(pos).filter(Boolean).sort((a, b) => a - b), fuera = abiertas.length - nums.length;
  const cuales = [nums.length && `${nums.length > 1 ? 'opciones' : 'opción'} ${lista(nums)}`, fuera && `${fuera} que ya no se le ${fuera > 1 ? 'enseñan' : 'enseña'}`].filter(Boolean).join(' y ');
  // Entró antes de que se guardara: lo que haya abierto entonces no se sabe.
  const antes = clics.some((k) => new Date(k.creado) < d && (k.tipo === 'ver' ? k.codigo : DEL_NEGOCIO.includes(k.tipo)));
  const paginas = abiertas.length ? { v: 'si', n: abiertas.length, t: `${antes ? 'Por lo menos ' : ''}${abiertas.length} de ${orden.length + fuera} (${cuales})${antes ? `. Antes del ${dia(d)} esto no se guardaba` : ''}` }
    : antes ? { v: 'no_se', t: `No se sabe: entró antes del ${dia(d)}, cuando esto no se guardaba` }
      : suyas.length ? { v: 'no', t: 'Ninguna completa. A lo mucho, las miniaturas de la lista' }
        : eligio || sueltas ? { v: 'no_se', t: 'No se sabe: no consta con qué liga se entró' }
          : { v: 'no', t: 'Ninguna: no ha abierto la liga' };

  const m = f.mes_pub, son = Number(m?.total) || 0, vio = Math.min(Math.max(Number(m?.dias_vistos) || 0, new Set(de('ver_publicacion').map((k) => k.opcion)).size), son), tarjetas = de('ver_publicacion').filter((k) => k.codigo), abrioPubs = valida(m?.abierto_en) || valida(de('ver_publicacion')[0]?.creado), propias = new Set(tarjetas.map((k) => k.opcion)).size;
  // A sus publicaciones se llega desde su liga o por un mensaje aparte. Si no pasó ninguna de las dos, quien las abrió no se sabe.
  const dudoso = abrioPubs && (abrioPubs < env || (!entro && !(m.enviado_en && !f.recorrido?.pedido_en)));
  const publicaciones = !son || !visible(f, m) ? { v: 'no', nada: true, t: 'Todavía no tiene publicaciones que ver en su liga' }
    : !abrioPubs ? { v: 'no', t: `Ninguna de sus ${son}` }
      // De las que ya se habían abierto antes no se sabe quién fue; las que abrió con el código de su mensaje sí son suyas.
      : dudoso && propias ? { v: 'si', n: propias, t: `Por lo menos ${propias} de ${son}. Otras se habían abierto antes, y pudo ser alguien del equipo` }
      : dudoso ? { v: 'no_se', t: 'No se sabe: se abrieron, pero pudo ser alguien del equipo' }
        : { v: 'si', n: vio, t: vio ? `${vio} de ${son}` : `Entró a verlas y no abrió ninguna de las ${son}` };

  const hizo = [], sinRedes = Boolean(f.recorrido?.sin_redes_en), pr = sinRedes ? null : primeroDe(f), ult = (t) => [...new Set(de(...t).map((k) => k.opcion).filter(Boolean))];
  if (sinRedes) hizo.push('Dijo que no le interesa publicar en redes sociales. No es una baja');
  else if (de('sin_redes').length) hizo.push('Había dicho que no le interesa publicar en redes y después pidió ver sus publicaciones');
  if (pr) hizo.push(`Quiso ver primero ${pr === 'publicaciones' ? 'sus publicaciones' : 'su sitio web'}`);
  const una = (i) => (pos(i) ? `la opción ${pos(i)}` : 'una que ya no se le enseña');
  if (f.eligio?.opcion) hizo.push(`Eligió ${una(f.eligio.opcion)}`);
  if (ult(['elige_cambios']).length) hizo.push(`Quiere cambios en ${lista(ult(['elige_cambios']).map(una))}`);
  if (ult(['no_gusta']).length) hizo.push(`No le gustó ${lista(ult(['no_gusta']).map(una))}`);
  if (f.recorrido?.dominio_en) hizo.push('Eligió su dominio');
  if (de('whatsapp').length) hizo.push('Tocó el botón de WhatsApp de su página');
  if (publicaciones.v === 'si' && m.planes_vistos_en) hizo.push('Vio los planes');
  if (publicaciones.v === 'si' && m.plan) hizo.push(`Eligió el plan ${planDe(m.plan)?.nombre?.toLowerCase() || m.plan}`);
  // Lo que se agregue después a la página sale aquí con su nombre, sin tocar este archivo.
  for (const t of new Set(clics.filter((k) => !CONOCIDOS.has(k.tipo)).map((k) => k.tipo))) hizo.push(`En su liga tocó "${t.replace(/_/g, ' ')}"`);

  // Manda lo último que escribió. Un "gracias" después de un no no lo cambia; "perdón, sí me interesa" sí.
  const dichos = dijeron.filter((x, i) => i === 0 || String(x.texto || '').length > 60 || !GRACIAS.test(x.texto || '')).map((x) => ({ ...x, no: dijoNo(x.texto, x === h.mensajes[0]) }));
  const ultimoMsg = dichos.at(-1), no = dichos.filter((x) => x.no === 'baja').at(-1), aMano = de('respondio_manual').at(-1);
  const dijo = f.baja ? { v: 'si', no: true, t: `Pidió que no le escribamos más${no || ultimoMsg ? `: «${cita((no || ultimoMsg).texto)}»` : ''}` }
    : ultimoMsg?.no === 'baja' ? { v: 'si', no: true, t: `Dijo que no ${cuando(no.creado)}: «${cita(no.texto)}»` }
      : ultimoMsg ? { v: 'si', t: `${ultimoMsg.no === 'duda' ? 'Quizá no quiere que le escribamos. ' : ''}Contestó ${cuando(ultimoMsg.creado)}${cita(ultimoMsg.texto) ? `: «${cita(ultimoMsg.texto)}»` : ''}${no ? `. Antes había dicho que no: «${cita(no.texto)}»` : ''}` }
        : aMano ? { v: 'si', t: `Contestó por otro lado, anotado ${cuando(aMano.creado)}` }
          : sinRastro ? { v: 'no_se', t: 'No se sabe: al WhatsApp de Intiviso no ha contestado, pero ese mensaje no aparece ahí' }
            : veSuNumero ? { v: 'no', t: 'No ha contestado' }
              : { v: 'no_se', t: 'No se sabe: aquí solo llega lo que escriben al WhatsApp de Intiviso. Si contestó por otro lado, falta anotarlo con "Ya me contestó"' };

  const fechas = [leido, ...suyas.map((k) => k.creado), ...clics.filter((k) => k.tipo !== 'ver' && !DEL_EQUIPO.includes(k.tipo) && (k.tipo !== 'ver_publicacion' || k.codigo || publicaciones.v === 'si')).map((k) => k.creado), aMano?.creado, ...dijeron.map((x) => x.creado),
    publicaciones.v === 'si' ? m.visto_en : null, f.recorrido?.primero_en, f.recorrido?.eligio_en, f.recorrido?.dominio_en].map(valida).filter(Boolean);
  return { leyo, abrio, paginas, publicaciones, dijo, sinRedes, hizo, ultimo: fechas.length ? new Date(Math.max(...fechas)) : null };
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

/** Los números internos de las páginas que ve el negocio, en el orden en que las ve. */
export async function loQueVe(f) {
  const { aprobadasPorEquipo, conRevision, paraNegocio } = await import('./rutas.js');
  return paraNegocio(aprobadasPorEquipo(f) ? f : await conRevision(f)).map((o) => o.i);
}
/** Lo de un negocio, para su ficha. */
export async function paraLaFicha(f, { h = null, q = pdb.q } = {}) {
  return renglones(queVio(f, h || (await hechosDe([f.id], { q })).get(f.id), { orden: await loQueVe(f), desde: await desdeCuando({ q }) }));
}

/* ---------------- Preguntar si lo leyó ---------------- */

export const DIAS_LECTURA = 30;
/**
 * Pregunta a YCloud por los primeros WhatsApp de los últimos 30 días que no consta que se hayan leído. No toca `entrega` (de eso viven "sin
 * WhatsApp" y las portadas): anota aparte `leido`, `recibido` y `preguntado`. Si YCloud no conoce el mensaje, no se vuelve a preguntar. Se detiene
 * a los `tope` ms: con YCloud caído no puede retrasar el reporte, y sigue donde se quedó en la siguiente hora.
 */
export async function pasadaLecturas({ q = pdb.q, estado = null, limite = 200, tope = 60e3 } = {}) {
  if (!estado && !process.env.YCLOUD_API_KEY) return { apagado: true };
  estado ||= (await import('./sin_whatsapp.js')).estadoMensaje;
  const filas = (await q(`SELECT * FROM (SELECT v.id, v.detalle->>'preguntado' AS preguntado, coalesce(v.detalle->>'ycloud_id', v.detalle->>'eco', CASE WHEN v.estado = 'manual' THEN (SELECT m.externo FROM prospeccion.wa_mensajes m
        WHERE m.negocio_id = v.negocio_id AND m.de IN ('plantilla','operadora') AND m.externo IS NOT NULL AND m.creado >= v.creado - interval '5 minutes' ORDER BY m.creado, m.id LIMIT 1) END) AS mensaje
      FROM prospeccion.envios v WHERE v.canal = 'whatsapp' AND v.paso = 0 AND v.estado IN ('enviado','manual') AND v.detalle->>'leido' IS NULL AND v.detalle->>'sin_lectura' IS NULL AND v.detalle->>'no_llego' IS NULL
        AND v.creado > now() - ($1 || ' days')::interval) x WHERE mensaje IS NOT NULL ORDER BY preguntado NULLS FIRST, id LIMIT $2`, [String(DIAS_LECTURA), limite])).rows;
  const out = { preguntados: 0, leidos: 0, recibidos: 0, sin_dato: 0, fallas: 0 };
  // Si mientras se preguntaba salió otra vez (escribe_ver.js), lo que se supo es del mensaje anterior.
  const anota = (id, x, mensaje) => q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE id = $1 AND coalesce(detalle->>'ycloud_id', $3::text) = $3::text`, [id, JSON.stringify({ ...x, preguntado: new Date().toISOString() }), mensaje]);
  const hasta = Date.now() + tope;
  for (const f of filas) {
    if (Date.now() > hasta) { out.quedan = true; break; }
    out.preguntados++;
    let m;
    try { m = await estado(f.mensaje); } catch (err) {
      if (/YCloud mensaje 4(00|04|22)\b/.test(err.message)) { out.sin_dato++; await anota(f.id, { sin_lectura: true }, f.mensaje); } else { out.fallas++; console.error('[leído]', f.id, err.message); }
      continue;
    }
    const st = String(m?.status || '').toLowerCase(), de = (x) => valida(x)?.toISOString() || 'sin hora';
    if (st === 'read') { out.leidos++; await anota(f.id, { leido: de(m.readTime), recibido: de(m.deliverTime || m.readTime) }, f.mensaje); }
    else if (st === 'delivered') { out.recibidos++; await anota(f.id, { recibido: de(m.deliverTime) }, f.mensaje); }
    else if (st === 'failed') { out.no_llegaron = (out.no_llegaron || 0) + 1; await anota(f.id, { no_llego: true }, f.mensaje); }
    else await anota(f.id, {}, f.mensaje);
  }
  if (out.preguntados) console.log(`[leído] ${JSON.stringify(out)}`);
  return out;
}
