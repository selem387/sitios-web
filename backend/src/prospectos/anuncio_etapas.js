// En qué paso del embudo del anuncio va cada negocio (31-dic-2026, Sebastián: saber en qué paso se queda cada uno y cuántos de los que escriben terminan
// pagando). Aquí solo se lee lo que ya guardan los demás; no se le escribe a nadie y no se cambia nada.
//   Escribió → Confirmó su negocio → Dio sus redes (se la puede saltar) → Está viendo sus publicaciones → Vio su página web → Vio los planes → Pagó
// - Nunca retrocede: es lo más lejos que llegó. Quien pagó cuenta como que pasó por todas, menos "Dio sus redes", que solo cuenta si las dio.
// - De dónde sale cada una:
//     Escribió       anuncios.creado
//     Confirmó       anuncios.pedido_en (dijo que sí a "¿Ese es tu negocio?") o que ya tenga negocio
//     Dio sus redes  se le preguntó por una y quedó guardada, o la escribió él. Las que salieron de su ficha de Google sin preguntarle no cuentan
//     Está viendo    abrió su calendario, o vio una por WhatsApp
//     Su página web  abrió una propuesta, eligió una, o abrió la lista de páginas después de pedirla (esa liga va sin código; por eso se pide lo segundo)
//     Los planes     meses.planes_vistos_en, calendarios.planes_vistos o negocios.planes_desde
//     Pagó           meses.pagado_en
// - Cuántas publicaciones vio no es una etapa: es un número, de publicaciones distintas. Una mandada por WhatsApp cuenta si consta que la leyó o si él
//   contestó después de recibirla. La misma en el calendario no se cuenta otra vez, y corregida sigue siendo la misma.
// - No cuentan los ensayos, el negocio de prueba ni los clientes de una agencia. Lo que abre el equipo no llega hasta aquí: no se guarda, o se guarda aparte.
import * as pdb from './db.js';
import { redesEn } from './anuncio_material.js';
import { clicsDe, migrarClics } from './anuncio_clics.js';

export const ETAPAS = [['escribio', 'Escribió'], ['confirmo', 'Confirmó su negocio'], ['redes', 'Dio sus redes'], ['viendo', 'Está viendo sus publicaciones'], ['pagina', 'Vio su página web'], ['planes', 'Vio los planes'], ['pago', 'Pagó']].map(([clave, nombre], indice) => ({ clave, nombre, indice, ...(clave === 'redes' ? { opcional: true } : {}) }));
export const indiceDe = (clave) => ETAPAS.findIndex((e) => e.clave === clave);
export const MAXIMO = 30;
/** 7 vistas → 6. De tres en tres, hasta 30. */
export const grupoDe = (vio) => Math.min(MAXIMO, Math.floor(Math.max(0, Number(vio) || 0) / 3) * 3);

const fecha = (x) => { const d = x && x !== true ? new Date(x) : null; return d && !Number.isNaN(+d) ? d : null; };
const primera = (l) => { const v = l.map(fecha).filter(Boolean); return v.length ? new Date(Math.min(...v)) : null; };

/**
 * El número (n) de la publicación que está en ese día del calendario. n y día empiezan iguales, pero al armar el calendario los días se ponen seguidos: si
 * la 2 no salió, el día 2 es la 3, y la 2 se queda con su día viejo. Por eso gana la que de verdad está en el calendario. Repartir las fechas
 * (mes/horarios.js) cambia cuándo sale cada una, no su día. Uno que no se encuentra cuenta por su día.
 */
export function numeroDe(dia, publicaciones = []) {
  const l = publicaciones.filter((p) => Number(p.dia) === Number(dia)), p = l.find((x) => x.estado === 'lista' || x.anterior) || l.find((x) => !['fallo', 'apartada'].includes(x.estado));
  return p ? Number(p.n) : `dia ${dia}`;
}

/** Las publicaciones distintas que vio. contesto: cuándo escribió él. → Map n → cuándo (null si no se sabe) */
export function vistasDe({ filas = [], contesto = [], mes = null, cal = null, clics = [], desde = new Date(0) }) {
  const m = new Map(), pon = (n, en) => { const a = m.get(n), b = fecha(en); m.set(n, a && b ? primera([a, b]) : a || b); };
  for (const v of filas.flatMap((a) => a.platica?.muestra?.vistas || [])) {
    if (!v.salio && !v.leido) continue; // se apartó y no salió
    const llego = fecha(v.salio) || fecha(v.en), resp = llego && primera(contesto.filter((c) => +c > +llego));
    if (v.leido || resp || v.gusta) pon(Number(v.n), primera([v.leido, resp]) || llego);
  }
  const pubs = mes?.publicaciones || [];
  if (!cal?.abierto || fecha(cal.abierto) >= desde) for (const d of cal?.dias_vistos || []) pon(numeroDe(d, pubs), null);
  for (const k of clics) if (k.tipo === 'ver_publicacion' && fecha(k.creado) >= desde) pon(numeroDe(k.opcion, pubs), k.creado);
  return m;
}

const PREGUNTA = { instagram: /¿[^?]*instagram[^?]*\?/i, facebook: /¿[^?]*facebook[^?]*\?/i };
/** Cuándo dio la primera de sus redes, o null. Una que ya se sabía por Google no la dio él: nunca se le preguntó. */
export function dioRedes(filas, mensajes) {
  const van = [];
  for (const a of filas) {
    if (!Object.values(a.redes || {}).some(Boolean)) continue;
    const l = mensajes.filter((x) => x.anuncio_id === a.id).sort((x, y) => new Date(x.creado) - new Date(y.creado) || x.id - y.id);
    for (const [red, es] of Object.entries(PREGUNTA)) {
      if (!a.redes[red]) continue;
      const i = l.findLastIndex((x) => x.de === 'nosotros' && es.test(x.texto || '')), r = i >= 0 && l.slice(i + 1).find((x) => x.de === 'cafe');
      if (r) van.push(r.creado);
    }
    const suelta = l.find((x) => x.de === 'cafe' && redesEn(x.texto || '', '')); if (suelta) van.push(suelta.creado);
  }
  return primera(van);
}

/**
 * Un negocio. filas: sus renglones de prospeccion.anuncios (puede haber escrito más de una vez); mensajes: los de anuncios_mensajes; wa: los de wa_mensajes
 * (después de su liga); clics; n: su negocio; mes: su primer mes; cal: su calendario. → { etapa, indice, llego: { etapa: true }, fechas: { etapa: Date | null }, vio, grupo }
 */
export function etapaDe({ filas, mensajes = [], wa = [], clics = [], n = null, mes = null, cal = null }) {
  const desde = primera(filas.map((a) => a.creado)) || new Date(0), des = (...l) => primera(l.flat().map(fecha).filter((x) => x && x >= desde)), f = {}, llego = {}, si = (k, en) => { llego[k] = true; f[k] = en || null; };
  const contesto = [...mensajes.filter((x) => x.de === 'cafe'), ...wa.filter((x) => x.de === 'prospecto')].map((x) => fecha(x.creado)).filter(Boolean);
  si('escribio', desde);
  const con = filas.filter((a) => a.negocio_id || a.pedido_en); if (con.length) si('confirmo', primera(con.map((a) => a.pedido_en || a.empezo_en || a.creado)));
  const redes = dioRedes(filas, mensajes); if (redes) si('redes', redes);
  const v = vistasDe({ filas, contesto, mes, cal, clics, desde }), abrio = des(cal?.abierto, mes?.abierto_en), r = n?.recorrido || {};
  if (v.size || abrio) si('viendo', primera([abrio, ...v.values()]) || des(mes?.visto_en));
  // La lista de sus páginas (/p/<folio>?elegir=1) se abre sin código: solo cuenta después de que él la pidió, con el botón de WhatsApp o desde su calendario.
  const pidio = des(wa.filter((x) => x.pide_pagina).map((x) => x.creado), r.pubs_en, r.sin_redes_en), lista = pidio && des(clics.filter((k) => k.tipo === 'ver' && !k.codigo && fecha(k.creado) >= pidio).map((k) => k.creado));
  const pagina = des(clics.filter((k) => ['ver_pagina', 'elige', 'elige_cambios', 'no_gusta'].includes(k.tipo)).map((k) => k.creado), r.eligio_en, lista); if (pagina) si('pagina', pagina);
  const planes = des(mes?.planes_vistos_en, cal?.planes_vistos, n?.planes_desde); if (planes) si('planes', planes);
  // Uno que ya era cliente y escribió por el anuncio no pagó por el anuncio.
  const pago = des(n?.pagos || []); if (pago) si('pago', pago); else if (n?.pago_estado === 'pagado' && !n.pagos?.length && !filas.some((a) => /^ya es cliente/.test(a.motivo || ''))) si('pago', null);
  const indice = Math.max(...Object.keys(llego).map(indiceDe));
  for (const e of ETAPAS) if (e.indice < indice && !e.opcional && !llego[e.clave]) si(e.clave, null);
  const vio = Math.min(MAXIMO, v.size);
  return { etapa: ETAPAS[indice].clave, indice, llego, fechas: Object.fromEntries(ETAPAS.map((e) => [e.clave, f[e.clave] || null])), vio, grupo: grupoDe(vio) };
}

/* ---------------- Lo guardado ---------------- */

/**
 * Los renglones de cada negocio, juntos: quien escribió otra vez una semana después sigue siendo uno, y dos personas del mismo negocio también. Quien no llegó a decir su
 * negocio va con lo demás de su celular. id: su primer renglón, que no cambia cuando confirma.
 */
export function juntar(filas) {
  const g = new Map(), porCel = new Map(), l = [...filas].sort((a, b) => a.id - b.id);
  for (const a of l) if (a.negocio_id && !porCel.has(a.cel)) porCel.set(a.cel, a.negocio_id);
  for (const a of l) { const n = a.negocio_id || porCel.get(a.cel), k = n ? `n${n}` : `c${a.cel}`; if (!g.has(k)) g.set(k, []); g.get(k).push(a); }
  return [...g.values()].map((x) => ({ id: x[0].id, filas: x }));
}

async function preparar() {
  await pdb.migrar(); await (await import('./anuncio.js')).migrarAnuncio(); await (await import('../mes/venta.js')).migrarVenta(); await (await import('./recorrido.js')).migrarRecorrido(); await (await import('./whatsapp.js')).migrarWhatsapp(); await migrarClics();
}
const agrupar = (l, k) => { const m = new Map(); for (const x of l) { if (!m.has(x[k])) m.set(x[k], []); m.get(x[k]).push(x); } return m; };
/**
 * Los anuncios que tocó, del primero al último: los de sus pláticas y los anotados aparte (anuncio_clics.js), sin repetir el mismo toque.
 */
export function toquesDe(filas, anotados = []) {
  const l = [...anotados.map((c) => ({ id: c.anuncio, tipo: c.tipo, titulo: c.titulo, clic: c.clic, creado: new Date(c.creado) })), ...filas.filter((a) => a.anuncio).map((a) => ({ id: a.anuncio.id || null, tipo: a.anuncio.tipo || null, titulo: a.anuncio.titulo || null, clic: a.anuncio.clic || null, creado: new Date(a.creado) }))];
  const vistos = new Set();
  // El mismo toque está en los dos lados: se reconoce por su clave o, si WhatsApp no la dio, por el anuncio y el minuto.
  return l.sort((a, b) => a.creado - b.creado).filter((c) => { const k = c.clic || `${c.id} ${Math.round(+c.creado / 6e4)}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
}
/**
 * Todos los del anuncio, cada uno con su etapa. → [{ id, negocio_id, nombre, giro, anuncio, titulo, clics, de_prueba, ya_cliente, escribio, etapa, indice, llego, fechas, vio, grupo }]
 * anuncio y titulo: el que lo trajo al embudo; si empezó sin que WhatsApp dijera cuál, el primero que se le conozca. clics: todos. de_prueba: escribió desde un celular de anuncio_ajustes.pruebas.
 */
export async function losDelAnuncio({ q = pdb.q, cq = null, migrar = q === pdb.q } = {}) {
  if (migrar) await preparar();
  const filas = (await q(`SELECT a.id, a.cel, a.estado, a.motivo, a.giro, a.anuncio, a.dicho, a.opciones->0->>'nombre' AS opcion, a.creado, a.pedido_en, a.empezo_en, a.negocio_id, a.redes, a.platica
    FROM prospeccion.anuncios a LEFT JOIN prospeccion.negocios n ON n.id = a.negocio_id WHERE NOT a.ensayo AND ${pdb.SIN_AGENCIA('n')} AND to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true' ORDER BY a.id`)).rows;
  if (!filas.length) return [];
  const pruebas = new Set((await (await import('./anuncio.js')).ajustes()).pruebas), toques = await clicsDe([...new Set(filas.map((a) => a.cel))], { q });
  const ids = [...new Set(filas.map((a) => a.negocio_id).filter(Boolean))], de = (sql) => (ids.length ? q(sql, [ids]).then((r) => r.rows) : []);
  const [mensajes, negocios, meses, wa, clics] = await Promise.all([
    q(`SELECT id, anuncio_id, de, creado, left(texto, 400) AS texto FROM prospeccion.anuncios_mensajes WHERE anuncio_id = ANY($1) AND (de = 'cafe' OR (de = 'nosotros' AND texto ILIKE ANY(ARRAY['%instagram%','%facebook%']))) ORDER BY id`, [filas.map((a) => a.id)]).then((r) => r.rows),
    de(`SELECT n.id, n.nombre, n.giro, n.pago_estado, n.recorrido, n.planes_desde, (SELECT json_agg(m.pagado_en) FROM prospeccion.meses m WHERE m.negocio_id = n.id AND m.pagado_en IS NOT NULL) AS pagos FROM prospeccion.negocios n WHERE n.id = ANY($1)`),
    // El mes que se le hizo por el anuncio: el primero que se empezó con unas pocas. Los que se le hagan después de pagar no cuentan aquí.
    de(`SELECT DISTINCT ON (m.negocio_id) m.negocio_id, m.calendario, m.abierto_en, m.visto_en, m.planes_vistos_en,
        (SELECT jsonb_agg(jsonb_build_object('n', p->'n', 'dia', p->'dia', 'estado', p->'estado', 'anterior', jsonb_typeof(p->'anterior') = 'object')) FROM jsonb_array_elements(m.publicaciones) p) AS publicaciones
      FROM prospeccion.meses m WHERE m.negocio_id = ANY($1) ORDER BY m.negocio_id, (m.adelanto IS NOT NULL) DESC, CASE WHEN m.adelanto IS NOT NULL THEN m.mes END, m.mes DESC`),
    de(`SELECT negocio_id, de, creado, (de <> 'prospecto' AND texto LIKE '%?elegir=1%') AS pide_pagina FROM prospeccion.wa_mensajes WHERE negocio_id = ANY($1) AND (de = 'prospecto' OR texto LIKE '%?elegir=1%')`),
    // Lo del equipo se guarda con otro tipo (ver_equipo, ver_prueba) o no se guarda.
    de(`SELECT negocio_id, tipo, opcion, codigo, creado FROM prospeccion.clics WHERE negocio_id = ANY($1) AND tipo IN ('ver','ver_pagina','ver_publicacion','elige','elige_cambios','no_gusta')`),
  ]);
  const tokens = meses.map((m) => m.calendario).filter(Boolean); cq ||= (await import('../entrevista/db.js')).q;
  const cals = tokens.length ? (await cq('SELECT token, abierto, dias_vistos, planes_vistos FROM calendarios WHERE token = ANY($1)', [tokens]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows : [];
  const N = new Map(negocios.map((x) => [x.id, x])), M = new Map(meses.map((x) => [x.negocio_id, x])), C = new Map(cals.map((x) => [x.token, x])), W = agrupar(wa, 'negocio_id'), K = agrupar(clics, 'negocio_id'), T = agrupar(mensajes, 'anuncio_id');
  return juntar(filas).map(({ id, filas: suyas }) => {
    const nid = suyas.find((a) => a.negocio_id)?.negocio_id || null, n = N.get(nid) || null, mes = M.get(nid) || null, ult = suyas.at(-1), con = suyas.find((a) => a.negocio_id) || ult;
    const x = etapaDe({ filas: suyas, mensajes: suyas.flatMap((a) => T.get(a.id) || []), wa: W.get(nid) || [], clics: K.get(nid) || [], n, mes, cal: C.get(mes?.calendario) || null });
    const clics_ = toquesDe(suyas, [...new Set(suyas.map((a) => a.cel))].flatMap((c) => toques.get(c) || [])), trajo = suyas.find((a) => a.anuncio?.id)?.anuncio || clics_.find((c) => c.id);
    return { id, negocio_id: nid, nombre: n?.nombre || con.opcion || con.dicho || null, giro: suyas[0].giro || n?.giro || null, anuncio: trajo?.id || null, titulo: trajo?.titulo || null, clics: clics_, de_prueba: suyas.some((a) => pruebas.has(a.cel)), ya_cliente: suyas.some((a) => /^ya es cliente/.test(a.motivo || '')), escribio: x.fechas.escribio, ...x };
  });
}

/* ---------------- El resumen ---------------- */

export const cuenta = (x) => !x.de_prueba && !x.ya_cliente;
export const porciento = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const MERIDA_MS = 6 * 3600e3;
export const diaDe = (d) => new Date(new Date(d).getTime() - MERIDA_MS).toISOString().slice(0, 10);
/**
 * l: lo que da losDelAnuncio(). desde y hasta (AAAA-MM-DD, de Mérida, los dos entran) cuentan por el día en que escribió: así el porcentaje compara a los mismos
 * negocios de principio a fin. → { escribieron, pagaron, pagaron_pct, etapas: [{ clave, nombre, estan, llegaron, pct_de_la_anterior, pct_de_los_que_escribieron }], vieron: { 0: n, 3: n … } }
 * No cuentan los celulares de prueba ni quien ya era cliente: harían ver más barato cada anuncio.
 * "Dio sus redes" se compara con los que confirmaron, y "Está viendo", que sigue de ahí, también: saltarse las redes no es quedarse.
 */
export function resumen(l, { desde = null, hasta = null, anuncio = null, giro = null } = {}) {
  const van = l.filter((x) => cuenta(x) && (!desde || diaDe(x.escribio) >= desde) && (!hasta || diaDe(x.escribio) <= hasta) && (!anuncio || (x.anuncio || 'sin') === anuncio) && (!giro || x.giro === giro));
  const llegaron = Object.fromEntries(ETAPAS.map((e) => [e.clave, van.filter((x) => x.llego[e.clave]).length])), fijas = ETAPAS.filter((e) => !e.opcional);
  const etapas = ETAPAS.map((e) => { const antes = fijas.filter((y) => y.indice < e.indice).at(-1);
    return { clave: e.clave, nombre: e.nombre, ...(e.opcional ? { opcional: true } : {}), estan: van.filter((x) => x.etapa === e.clave).length, llegaron: llegaron[e.clave], pct_de_la_anterior: antes ? porciento(llegaron[e.clave], llegaron[antes.clave]) : null, pct_de_los_que_escribieron: porciento(llegaron[e.clave], van.length) }; });
  const vieron = {}; for (const x of van) vieron[x.grupo] = (vieron[x.grupo] || 0) + 1;
  return { escribieron: van.length, pagaron: llegaron.pago, pagaron_pct: porciento(llegaron.pago, van.length), etapas, vieron };
}
/** El de todos y uno por cada anuncio y cada giro que haya en esas fechas. */
export function resumenes(l, { desde = null, hasta = null } = {}) {
  const cada = (k, v) => Object.fromEntries([...new Set(l.map((x) => x[k] || (k === 'anuncio' ? 'sin' : null)).filter(Boolean))].sort().map((x) => [x, resumen(l, { desde, hasta, [v]: x })]).filter(([, r]) => r.escribieron));
  return { desde, hasta, todos: resumen(l, { desde, hasta }), por_anuncio: cada('anuncio', 'anuncio'), por_giro: cada('giro', 'giro') };
}
