// Página "Negocios" (22-dic-2026, Sebastián: "necesitamos organizar un poco toda esta funcionalidad"). Reemplaza a
// /arranque: una sola lista en websites.timewins.ai/negocios con cada negocio en la solapa de su etapa.
//   Por revisar → Por enviar → Enviados → Por llamar → Interesados → Clientes, y aparte En preparación y Bajas.
// Reglas de Sebastián:
// - "al listado de por enviar solamente están los que pasaron por el botón aprobar propuestas" (propuestas_aprobadas_en).
//   Aprobar propuestas NO aprueba el envío ni manda nada. OJO: no es aprobado_en, que sí dispara el correo al negocio.
// - Los negocios no se descartan; lo que se descarta son las propuestas. Si no queda ninguna, lo que sigue es generar más.
// - "Atrasado" solo sale en el listado y dice con qué criterio (LIMITE, en días).
// - Por llamar (30-dic-2026, Sebastián por voz: "poner el operador por llamada cuando el envío en frío no funciona", "después de, no sé, 48 horas de
//   que no responde, lo pasamos a la cola [...] de llamada"): los de Enviados que llevan 48 horas sin contestar. Se calcula al leer: no hay
//   nada que correr ni se le manda nada a nadie. En cuanto contesta, sale solo. Cada operador ve en su cola solo los que tiene asignados.
// La etapa la calcula el sistema con lo que ya hay en la base. Esta página no manda ningún mensaje por su cuenta: "Enviar
// Propuestas", "Enviar seguimiento" y "Enviar respuesta" abren WhatsApp con el texto escrito, igual que hacía /arranque.
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { aprobadasPorEquipo } from './rutas.js';
import { conLigaUnica, codigoFijo, ponerCodigo } from './ligas.js';
import { SQL_MES, paraFicha } from '../mes/venta.js';
import { NOMBRE_RED, redUnica } from './oferta.js';
import { migrarRecorrido, pedir, cancelar, enRecorrido } from './recorrido.js';
import { registrarPrueba } from '../mes/prueba.js';
import { registrarMuestra } from './carrusel_publicaciones.js';
import { registrarEstudio } from '../mes/estudio/pagina.js';
import { mismosTelefonos, registrarOfertas, telefonoDe } from '../mes/ofertas_confirmar.js';
import { hechosDe, paraLaFicha } from './que_vio.js';
import { COLUMNAS, AJENO, NO_LIBERA, ajeno, cartel, liberar, puedeLiberar, suyo, tomar } from './asignacion.js';

const R = () => import('./rutas.js');
/** Por dónde se le puede escribir a mano cuando su número no tiene WhatsApp (23-dic-2026, pedido de Yesica). Es el canal del envío. */
export const MEDIOS = { instagram: 'Instagram', messenger: 'Messenger', correo: 'correo', otro: 'otro medio' };
const SQL_MEDIOS = Object.keys(MEDIOS).map((k) => `'${k}'`).join(',');
/** "correo", "Instagram y Messenger". */
const porDonde = (f) => { const v = Object.keys(MEDIOS).filter((k) => (f.medios || []).includes(k)).map((k) => MEDIOS[k]); return v.length > 1 ? `${v.slice(0, -1).join(', ')} y ${v.at(-1)}` : v[0] || 'correo'; };
const DIA = 86400e3;

export const LIMITE = { revisar: 2, listos: 1, enviados: 3, interesados: 1 };
const SIN = { revisar: 'sin revisar', listos: 'sin enviar', enviados: 'sin respuesta', interesados: 'sin seguimiento' };
export const MINIMO = 4; // cada negocio recibe por lo menos 4 propuestas
/** Desde que salió el primer mensaje, sin respuesta, hasta que pasa a Por llamar. Un seguimiento no reinicia la cuenta. */
export const LLAMAR_MS = 48 * 3600e3;
/** Un despliegue corta la generación: pasado este tiempo ya no se dice que está en curso. */
export const GENERANDO_MS = 60 * 60e3;

let listo = false;
export async function migrarNegocios({ q = pdb.q } = {}) {
  if (listo && q === pdb.q) return;
  if (q === pdb.q) {
    await (await import('./arranque.js')).migrarArranque();
    await (await import('./whatsapp.js')).migrarWhatsapp();
    await (await import('./suscripcion_prospecto.js')).migrarSuscripcion();
    await (await import('./calentamiento.js')).migrarCalentamiento();
    await (await import('./revision_auto.js')).migrarAuto();
    await (await import('../mes/venta.js')).migrarVenta();
  }
  await migrarRecorrido({ q });
  for (const col of ['propuestas_aprobadas_en timestamptz', 'propuestas_aprobadas_por text', 'generando_desde timestamptz', ...COLUMNAS]) await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  if (q === pdb.q) listo = true;
}

/* ---------------- Etapa ---------------- */

const fecha = (x) => (x ? new Date(x) : null);
const max = (...xs) => { const v = xs.map(fecha).filter(Boolean); return v.length ? new Date(Math.max(...v.map((d) => d.getTime()))) : null; };
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const hora = (x) => new Date(x).toLocaleString('es-MX', { timeZone: 'America/Merida', weekday: 'long', hour: 'numeric', minute: '2-digit' });
const cuando = (x) => `el ${dia(x)}, ${new Date(x).toLocaleTimeString('es-MX', { timeZone: 'America/Merida', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')}`;
const dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long' });

/** Cuándo salió de verdad su primer mensaje: el que esperó en la fila se anotó antes. Una fecha que no se entiende no cuenta. */
export const salioEl = (f) => { const t = (f.salidas || []).map((x) => { const e = Date.parse(x.en || ''); return Number.isNaN(e) ? Date.parse(x.creado) : e; }).filter((x) => !Number.isNaN(x)); return t.length ? new Date(Math.min(...t)) : null; };

/** ¿Aprobaron sus propuestas con el botón, y son las de ahora? Si se rehicieron después, hay que volver a verlas. */
export const aprobadas = (n) => aprobadasPorEquipo(n);
/** ¿Entró a la liga que se le mandó? abrio y veces son de su liga con código; abrio_sin y veces_sin, de un envío de antes, sin código. */
export const textoAbrio = (f) => (f.abrio ? (f.veces > 1 ? `Abrió su liga ${f.veces} veces, la primera ${cuando(f.abrio)}` : `Abrió su liga ${cuando(f.abrio)}`)
  : f.abrio_sin ? `Se abrió su liga${f.veces_sin > 1 ? ` ${f.veces_sin} veces` : ''}, pero pudo ser alguien del equipo` : 'No ha abierto la liga');
/** WhatsApp que ya va a salir solo (lo pidieron en el chat de revisión): se dice en la lista. */
const porSalir = (f) => (f.calentamiento?.estado === 'comentado' && f.calentamiento.programado ? `Su WhatsApp sale solo el ${hora(f.calentamiento.programado)}`
  : f.wa0 && ['pendiente', 'enviando'].includes(f.wa0.estado) ? 'Su WhatsApp está en la fila de salida' : null);

/**
 * Etapa de un negocio. f = fila de prospeccion.negocios con lo que agrega leer(): wa0 (primer WhatsApp), correo0, seguido
 * (último seguimiento), ultimo_de_ellos {texto, creado}, ultimo_nuestro, respondio, eligio {opcion, creado}, abrio, veces.
 * salidas = sus primeros mensajes (enviado_en es cuándo se anotó el primero). nv = cuántas propuestas tiene a la vista.
 * → { e, desde, estado, llamar? } llamar: cuándo se le escribió, si ya le toca llamada (sigue siendo de Enviados, con otra solapa). (desde: null si no hay una fecha real; no se inventa).
 */
export function etapaDe(f, nv, { ahora = new Date() } = {}) {
  if (f.baja) return { e: 'bajas', desde: null, estado: 'Pidió la baja' };
  if (f.pago_estado === 'pagado' || f.pago_estado === 'baja') {
    const s = f.suscripcion_estado;
    const mal = f.pausada ? 'su página está en pausa' : s === 'pago_fallido' ? 'falló el cobro de este mes' : s === 'cancelara' ? 'canceló y termina este mes' : f.pago_estado === 'baja' || s === 'baja' ? `dejó de pagar${f.pausa_en ? `, su página se pausa el ${dia(f.pausa_en)}` : ''}` : null;
    const gratis = f.mes_gratis_hasta && new Date(f.mes_gratis_hasta) > ahora ? Math.ceil((new Date(f.mes_gratis_hasta) - ahora) / DIA) : 0;
    return { e: 'clientes', desde: null, mal, estado: mal ? 'Suscripción con problema' : f.plan_hasta ? `Plan de ${f.plan_clave === 'anio' ? '1 año' : '3 meses'}, llega hasta el ${dia(new Date(new Date(f.plan_hasta) - DIA))} de ${new Date(new Date(f.plan_hasta) - DIA).getUTCFullYear()}` : gratis ? `Mes gratis, le quedan ${plural(gratis, 'día', 'días')}` : 'Suscripción activa' };
  }
  const enviado = fecha(f.enviado_en);
  // Solo cuenta como interés lo que pasó después de escribirle: antes, quien tocó "Me gusta esta" fue alguien del equipo.
  const interes = (enviado && (f.respondio || f.eligio)) || f.pago_estado === 'liga_enviada';
  if (interes) {
    const ellos = f.ultimo_de_ellos;
    const estado = f.pago_estado === 'liga_enviada' ? 'Tiene liga de pago, sin activar' : f.eligio ? `Eligió la propuesta ${f.eligio.opcion || ''}`.trim() : 'Contestó';
    return { e: 'interesados', desde: max(f.respondio, f.eligio?.creado, ellos?.creado, f.ultimo_nuestro, f.seguido), estado };
  }
  if (enviado) {
    // Los del anuncio y los de una agencia van por otro camino: escribieron ellos o los atiende su agencia.
    const primero = salioEl(f) || enviado, llamar = !f.anuncio_en && !f.agencia && ahora - primero >= LLAMAR_MS ? { llamar: primero } : {};
    if (!f.wa0 || !['manual', 'enviado'].includes(f.wa0.estado)) return { e: 'enviados', ...llamar, desde: max(enviado, f.seguido), sinWa: true, estado: `No tiene WhatsApp: se le escribió por ${porDonde(f)}${f.abrio || f.abrio_sin ? `. ${textoAbrio(f)}` : ''}` };
    return { e: 'enviados', ...llamar, desde: max(enviado, f.seguido), estado: textoAbrio(f) };
  }
  const generando = f.generando_desde && ahora - new Date(f.generando_desde) < GENERANDO_MS;
  if (generando) return { e: 'preparacion', desde: null, estado: 'Armando propuestas nuevas', fase: 'armando' };
  if (!f.token || !nv) {
    if (f.token || ['fallo', 'descartado'].includes(f.revision_estado) || f.estado === 'error') return { e: 'preparacion', desde: null, estado: f.token ? 'Se quedó sin propuestas' : 'No se pudieron armar sus propuestas', fase: 'nada' };
    return { e: 'preparacion', desde: null, estado: 'Armando sus propuestas', fase: 'armando' };
  }
  if (aprobadas(f) && nv >= MINIMO) {
    const c = f.calentamiento?.estado;
    const estado = porSalir(f) || (f.wa0?.estado === 'error' ? 'WhatsApp no lo aceptó'
      : c === 'por_comentar' ? `Falta comentar en su ${f.calentamiento.red === 'facebook' ? 'Facebook' : 'Instagram'}`
        : plural(nv, 'propuesta aprobada', 'propuestas aprobadas'));
    return { e: 'listos', desde: fecha(f.propuestas_aprobadas_en), estado };
  }
  // Desde cuándo están sus propuestas de ahora: cuando se rehicieron o, si no se guardó, la primera revisión de ese juego.
  return { e: 'revisar', desde: max(f.regenerado_en, f.primera_revision), estado: `${plural(nv, 'sitio', 'sitios')}${porSalir(f) ? `. ${porSalir(f)}` : nv < MINIMO ? `, ${MINIMO - nv === 1 ? 'falta' : 'faltan'} ${MINIMO - nv} para el mínimo` : ''}` };
}

/** Atraso con su criterio a la vista. → { dias, tarde: texto | null } */
export function atraso({ e, desde, mal }, { ahora = new Date() } = {}) {
  if (e === 'clientes') return { dias: null, tarde: mal ? `Atrasado: ${mal}` : null };
  if (!desde || !LIMITE[e]) return { dias: null, tarde: null };
  const dias = Math.max(0, Math.floor((ahora - new Date(desde)) / DIA));
  return { dias, tarde: dias > LIMITE[e] ? `Atrasado: ${plural(dias, 'día', 'días')} ${SIN[e]}, el límite es ${LIMITE[e]}` : null };
}

/* ---------------- Lectura ---------------- */

export const SQL_NEGOCIOS = `SELECT n.*,
    (SELECT json_build_object('estado', v.estado, 'destino', v.destino, 'creado', v.creado, 'enviado', v.detalle->>'enviado', 'manual', v.detalle->>'manual')
      FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp' AND v.paso = 0) AS wa0,
    (SELECT json_build_object('estado', v.estado, 'creado', v.creado) FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'correo' AND v.paso = 0) AS correo0,
    (SELECT json_agg(v.canal) FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal IN (${SQL_MEDIOS}) AND v.paso = 0 AND v.estado = 'enviado') AS medios,
    EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.paso = 0 AND v.detalle->>'otro_medio' = 'true') AS otro_medio,
    greatest((SELECT max(v.creado) FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp' AND v.paso > 0 AND v.estado IN ('manual','enviado')),
      (SELECT greatest(max(m.enviado_en), max(m.planes_en)) FROM prospeccion.meses m WHERE m.negocio_id = n.id),
      (SELECT max(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('seguimiento_manual','respuesta_manual'))) AS seguido,
    (SELECT json_build_object('texto', m.texto, 'creado', m.creado) FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id AND m.de = 'prospecto' ORDER BY m.creado DESC, m.id DESC LIMIT 1) AS ultimo_de_ellos,
    (SELECT max(m.creado) FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id AND m.de <> 'prospecto') AS ultimo_nuestro,
    env.enviado_en, env.salidas,
    ${SQL_MES},
    (SELECT min(r.creado) FROM prospeccion.revision_auto r WHERE r.negocio_id = n.id AND r.token = n.token AND NOT r.prueba) AS primera_revision,
    least((SELECT min(m.creado) FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id AND m.de = 'prospecto'),
      (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('respondio_manual','whatsapp') AND k.creado >= env.enviado_en)) AS respondio,
    (SELECT json_build_object('opcion', k.opcion, 'creado', k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige','elige_cambios') AND k.creado >= env.enviado_en ORDER BY k.creado DESC, k.id DESC LIMIT 1) AS eligio,
    (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo = 'ver' AND k.codigo IS NOT NULL AND k.creado >= env.enviado_en) AS abrio,
    (SELECT count(*)::int FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo = 'ver' AND k.codigo IS NOT NULL AND k.creado >= env.enviado_en) AS veces,
    (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo = 'ver' AND k.codigo IS NULL AND env.sin_codigo AND k.creado >= env.enviado_en) AS abrio_sin,
    (SELECT count(*)::int FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo = 'ver' AND k.codigo IS NULL AND env.sin_codigo AND k.creado >= env.enviado_en) AS veces_sin
  FROM prospeccion.negocios n
  LEFT JOIN LATERAL (SELECT min(v.creado) AS enviado_en, json_agg(json_build_object('en', v.detalle->>'enviado', 'creado', v.creado)) AS salidas, bool_and(v.detalle->>'codigo' IS NULL) AS sin_codigo FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.paso = 0
    AND ((v.canal = 'whatsapp' AND v.estado IN ('manual','enviado')) OR (v.canal IN (${SQL_MEDIOS}) AND v.estado = 'enviado'))) env ON true
  WHERE (n.token IS NOT NULL OR n.generando_desde IS NOT NULL OR n.estado IN ('autorizado','construyendo') OR n.revision_estado = 'fallo')`;

export const GIROS = { R: 'Restaurante', I: 'Inmobiliaria', A: 'Arquitectura', O: 'Oficios', X: 'Otro' };
export function giroDe(n) {
  const t = `${n.giro || ''} ${n.tipo || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/restaur|caf|comid|taquer|pizz|burger|hambur|sushi|marisc|bar\b|panader|cocina|food|grill|bistro|helad|poster|parrill|cantina|loncher/.test(t)) return 'R';
  if (/inmobil|bienes raices|real estate|realt/.test(t)) return 'I';
  if (/arquitect|architect|constructor|interior/.test(t)) return 'A';
  if (/plomer|electric|carpint|herrer|albanil|pintor|cerraj|jardin|fumig|taller|mecanic|oficio|plumb|repair|instalaci/.test(t)) return 'O';
  return 'X';
}

export const textoSeguimiento = (n) => `Hola, equipo de ${n.nombre}. ¿Pudieron ver las propuestas de página web que les preparamos? Si alguna les gustó, contesten por aquí y les contamos cómo dejarla publicada.\nhttps://${DOMINIOS()[0]}/p/${n.folio}`;
/** +52 999 123 4567; con lada de dos dígitos (55, 56, 33, 81), +52 55 1234 5678. */
export const conMas = (cel) => { const d = String(cel || '').replace(/\D/g, ''); if (d.length !== 12) return d ? `+${d}` : ''; const k = /^(55|56|33|81)/.test(d.slice(2)) ? 4 : 5; return `+${d.slice(0, 2)} ${d.slice(2, k)} ${d.slice(k, 8)} ${d.slice(8)}`; };
const FRECUENCIA = { diario: 'Una publicación diaria', tres: '3 publicaciones por semana', dos: '2 publicaciones por semana' };

const pideFotos = async () => (await import('./automaticos.js')).encendido('pedir_fotos').catch(() => false);
const aviso9 = async () => (await import('./automaticos.js')).encendido('aviso9').catch(() => false);
/** Lo que la página necesita de un negocio (nada más: sin correos, tokens ni datos de cobro). */
export async function paraPagina(f, { ahora = new Date(), operadora = null, libera = false, cuenta = null, mismos = null, hechos = null, q = pdb.q } = {}) {
  const { visibles, paraNegocio } = await R();
  const A = await import('./arranque.js');
  const O = await import('./operadora.js');
  const vis = visibles(f), et = etapaDe(f, vis.length, { ahora }), at = atraso(et, { ahora });
  // Quién lo trabaja: a quien quedó asignado; si nadie lo ha tomado, a quien se le mandó la revisión.
  const de = f.asignado_a || f.operadora, nom = operadora ? await operadora(de) : (de ? O.nombreOperadora(de) : '');
  const op = f.asignado_a && (!nom || nom === 'el equipo') ? f.asignado_a.replace(/^cuenta:.*/, '') : nom;
  const x = { f: f.folio, n: f.nombre, g: giroDe(f), e: et.e, d: at.dias, o: op === 'el equipo' ? '' : op || '', s: et.estado, tarde: at.tarde, p1: vis[0]?.i || null };
  const cel = f.wa0?.destino || A.celular(f);
  if (et.e === 'preparacion') x.fase = et.fase;
  // "N publicaciones" (23-dic-2026): las que ya están hechas y revisadas de su mes más nuevo.
  if (et.e === 'revisar') x.pub = Number(f.mes_pub?.listas) || 0;
  // Sus publicaciones del mes y qué toca mandarle (mes/venta.js).
  const mp = et.e === 'bajas' ? null : paraFicha(f, { ahora, fotos: await pideFotos() });
  if (mp) { x.mes = mp; if (mp.puede && !x.cel) x.cel = conMas(cel); }
  if (f.prueba) x.prueba = 1;
  if (f.agencia) x.s = `${x.s}. Cliente de ${f.agencia.nombre}`;
  else if (f.anuncio_en) x.s = `${x.s}. Escribió por el anuncio`; // solo lo ve la cuenta general (asignacion.js)
  if (libera && f.asignado_a) x.lib = 1; // "Liberar negocio": solo le llega a la cuenta general
  if (et.e === 'listos') {
    Object.assign(x, { cel: conMas(cel), texto: O.textoWhatsApp(f), props: paraNegocio(f).map((o) => [o.i, o.nombre || '']) });
    const c = f.calentamiento;
    if (['por_comentar', 'comentado'].includes(c?.estado)) x.com = { estado: c.estado, red: c.red === 'facebook' ? 'Facebook' : 'Instagram', liga: /^https:\/\//.test(c.liga || '') ? c.liga : '', texto: c.comentario || '' };
    if (porSalir(f)) x.fila = 1;
    // El WhatsApp con las portadas: solo llega a la página cuando ya aprobó sus páginas y sus 30 publicaciones (carrusel.js, candado).
    const C = await import('./carrusel.js');
    if (cel && !x.fila && (await C.estadoCarrusel(f).catch(() => ({}))).listo) x.carr = { texto: C.cuerpo(f.nombre), n: C.portadasDe(f).length };
    // "Generar propuestas" en lugar de enviar (23-dic-2026): con el aviso de las 9 encendido, y siempre en el negocio de prueba.
    // Si entró a la liga única por contestar en su liga (que_primero.js), aquí no se pidió ni llegó ningún mensaje.
    if (enRecorrido(f) && f.recorrido.pedido_por !== 'su liga') { x.pedido = f.recorrido.avisado_en ? 'avisado' : 'manana'; if (!f.recorrido.avisado_en) x.s = 'El mensaje te llega mañana a las 9'; else x.s = 'Ya te llegó su mensaje por Telegram'; }
    else if (f.prueba || await aviso9()) { x.nuevo = 1; if (x.mes?.estado) x.mes = { ...x.mes, estado: x.mes.estado.replace('Se envían un día después de sus propuestas', 'Van en la misma liga que sus propuestas') }; }
  }
  if (et.e === 'enviados') Object.assign(x, { cel: conMas(cel), texto: textoSeguimiento(f), mano: f.wa0?.manual === 'true' ? 1 : 0 });
  // Le toca llamada: otra solapa, con su teléfono. El que nadie tiene asignado sigue en Enviados para los operadores; en Por llamar solo lo ve la general.
  if (et.llamar && suyo(f, cuenta)) { const t = await telefonoDe(f, { q, cuenta, mismos }); Object.assign(x, { e: 'llamar', cuando: cuando(et.llamar), tel: { n: t.numero ? `+52 ${t.numero}` : '', l: t.llamar || '', duda: t.duda, mapa: t.mapa }, vio: await paraLaFicha(f, { h: hechos?.get(f.id), q }) }); }
  // Este se copia y se pega en sus redes: no hay un momento de envío, así que su liga con código ya va en el texto.
  if (et.sinWa) { x.texto = ponerCodigo(x.texto, f.folio, await codigoFijo(f, { canal: 'redes', paso: 1, q })); const r = await (await import('./sin_whatsapp.js')).redesDe(f).catch(() => ({})); Object.assign(x, { sinWa: 1, cel: '', otroMano: f.otro_medio ? 1 : 0, redes: [['Instagram', r.instagram && !/^https?:/.test(r.instagram) ? `https://www.instagram.com/${String(r.instagram).replace(/^@/, '')}/` : r.instagram], ['Messenger', r.messenger]].filter(([, l]) => /^https:\/\//.test(l || '')) }); }
  if (et.e === 'interesados') Object.assign(x, { cel: conMas(cel), m: f.ultimo_de_ellos?.texto ? String(f.ultimo_de_ellos.texto).slice(0, 1500) : '' });
  if (et.e === 'clientes') {
    Object.assign(x, { dom: f.dominio_elegido || '', plan: `${FRECUENCIA[f.frecuencia] || ''}${redUnica(f) ? `, solo en ${NOMBRE_RED[redUnica(f)]}` : ''}`, mal: et.mal ? et.mal[0].toUpperCase() + et.mal.slice(1) : '', cel: conMas(cel) });
    if (et.mal) x.texto = (await import('./suscripcion_prospecto.js')).textos.pagoFallido(f);
  }
  return x;
}

/** Los negocios con su etapa, lo más atrasado primero. Cada operador ve los suyos y los que nadie ha tomado; la cuenta general, todos. */
export async function leerNegocios({ q = pdb.q, ahora = new Date(), cuenta = null, chat = null } = {}) {
  await migrarNegocios({ q });
  const filas = (await q(SQL_NEGOCIOS)).rows.filter((f) => f.zona !== 'ensayo' && !ajeno(f, cuenta)); // un café de ensayo no escribió (anuncio_produccion.js)
  const nombres = new Map([['selem387@gmail.com', 'Sebastián']]); // también toma negocios (27-dic-2026)
  const operadora = async (correo) => {
    if (!correo) return '';
    if (!nombres.has(correo)) nombres.set(correo, await (await import('./remitente.js')).nombreDe(correo).catch(() => null) || (await import('./operadora.js')).nombreOperadora(correo));
    return nombres.get(correo);
  };
  const suyos = filas.filter((f) => f.enviado_en), mismos = await mismosTelefonos(suyos, { q }), hechos = await hechosDe(suyos.map((f) => f.id), { q }), out = [];
  for (const f of filas) out.push(await paraPagina(f, { ahora, operadora, q, libera: puedeLiberar(cuenta), cuenta, mismos, hechos }));
  // Los que nacen en el chat. Si esa base no contesta, la lista sale sin ellos.
  out.push(...await (chat || (async () => (await import('./negocios_chat.js')).leerChat({ cuenta, ahora })))().catch((e) => { console.error('[negocios] chat', e.message); return []; }));
  return out.sort((a, b) => (b.tarde ? 1 : 0) - (a.tarde ? 1 : 0) || (b.d ?? -1) - (a.d ?? -1) || a.n.localeCompare(b.n, 'es'));
}
/** Al arrancar: cuántos hay en cada etapa y cuáles, para revisar desde el registro que la lista está bien. Solo lee. */
export async function bitacoraNegocios({ leer = leerNegocios, decir = console.log } = {}) {
  const l = await leer(), por = {};
  for (const x of l) (por[x.e] ||= []).push(`${x.f.startsWith('chat-') ? 'chat' : x.f} ${x.n} (${x.s}${x.tarde ? '; ' + x.tarde : ''})`);
  decir(`[negocios] etapas ${JSON.stringify(Object.fromEntries(Object.entries(por).map(([e, v]) => [e, v.length])))}`);
  for (const [e, v] of Object.entries(por)) for (let i = 0; i < v.length; i += 6) decir(`[negocios] ${e}: ${v.slice(i, i + 6).join(' · ')}`);
}
export const unNegocio = async (folio, { q = pdb.q } = {}) => {
  if (!/^[a-z0-9]{4,12}$/.test(String(folio || ''))) return null;
  await migrarNegocios({ q });
  return (await q(`SELECT * FROM (${SQL_NEGOCIOS}) t WHERE folio = $1`, [folio])).rows[0] || null;
};

/* ---------------- Acciones ---------------- */

const nv = async (n) => (await R()).visibles(n).length;

/** "Aprobar propuestas": pasa a Por enviar. No aprueba el envío ni manda nada. */
export async function aprobarPropuestas(n, { por = null, ahora = new Date() } = {}) {
  const { e } = etapaDe(n, await nv(n), { ahora });
  if (e === 'listos') return { ok: true, ya: true };
  if (e !== 'revisar') return { ok: false, motivo: 'Este negocio ya no está en Por revisar.' };
  const k = await nv(n);
  if (k < MINIMO) return { ok: false, motivo: `Tiene ${plural(k, 'propuesta', 'propuestas')} a la vista y cada negocio recibe por lo menos ${MINIMO}.` };
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: ahora, propuestas_aprobadas_por: por });
  // Al aprobarlas se encargan sus publicaciones del mes (22-dic-2026). Se hacen de fondo; al negocio no se le manda nada.
  await (await import('../mes/index.js')).alAprobar(n);
  return { ok: true, mensaje: `${n.nombre} pasó a Por enviar.` };
}
export async function quitarAprobacion(n) {
  const { e } = etapaDe(n, await nv(n));
  if (e !== 'listos') return { ok: false, motivo: 'Este negocio ya no está en Por enviar.' };
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: null, propuestas_aprobadas_por: null });
  return { ok: true, mensaje: `${n.nombre} regresó a Por revisar.` };
}

/** Quita una propuesta o la vuelve a mostrar. Nunca se quedan todas quitadas (el negocio abriría una página vacía). */
export async function mostrarPropuesta(n, i, ver) {
  const { ocultas } = await R();
  const oc = ocultas(n);
  if (!(i >= 1 && i <= (n.opciones || []).length)) return { ok: false, motivo: 'No existe esa propuesta.' };
  if (ver) oc.delete(i); else oc.add(i);
  if (oc.size >= (n.opciones || []).length) return { ok: false, motivo: 'Es la última que queda. Genera más propuestas y luego quítala.' };
  await pdb.actualizar(n.id, { ocultas: [...oc].sort((a, b) => a - b) });
  return { ok: true, mensaje: ver ? `La propuesta ${i} se vuelve a mostrar.` : `Quité la propuesta ${i}.` };
}

const enCurso = new Set();
/** "Generar más propuestas": en segundo plano. Con alguna a la vista se agregan sin tocar las de ahora; si no queda ninguna, se rehacen. No le avisa a nadie. */
export async function generarMas(n, deps = {}) {
  if (enCurso.has(n.id)) return { ok: true, ya: true, mensaje: `Ya se están generando para ${n.nombre}.` };
  enCurso.add(n.id);
  await pdb.actualizar(n.id, { generando_desde: new Date() });
  const hacer = deps.hacer || (async () => {
    // Los del chat no tienen ficha de Google con qué rehacerse: siempre se agregan.
    if ((n.token && await nv(n)) || /^chat:/.test(n.place_id || '')) return (await import('./agente_operadora.js')).masSinReemplazar(n);
    await pdb.actualizar(n.id, { puntajes: null }).catch(() => {});
    return (await import('./operadora.js')).regenerar(n.id);
  });
  const fin = Promise.resolve().then(hacer).then(() => console.log(`[negocios] más propuestas ${n.folio}: listas`))
    .catch((e) => console.error('[negocios] más propuestas', n.folio, e.message))
    .finally(async () => { enCurso.delete(n.id); await pdb.actualizar(n.id, { generando_desde: null }).catch(() => {}); });
  if (deps.esperar) await fin;
  return { ok: true, mensaje: `Generando más para ${n.nombre}. Está en En preparación.` };
}

/** Anota que se le escribió a mano y devuelve la liga de WhatsApp con el texto. El servidor no manda nada. */
export async function abrirEnvio(n, { correo = null } = {}) {
  const A = await import('./arranque.js');
  const O = await import('./operadora.js');
  const { e } = etapaDe(n, await nv(n));
  if (e !== 'listos') return { ok: false, motivo: e === 'enviados' || e === 'interesados' ? 'A este negocio ya se le escribió.' : 'Primero hay que aprobar sus propuestas.' };
  if (porSalir(n)) return { ok: false, motivo: `${porSalir(n)}. No hace falta mandarlo a mano.` };
  if (!A.celular(n)) return { ok: false, motivo: 'Este negocio no tiene celular.' };
  // Con una sola liga, sus publicaciones se mandan en este mismo mensaje.
  if (enRecorrido(n)) await pdb.q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE negocio_id=$1 AND calendario IS NOT NULL AND (revisado_en IS NOT NULL OR $3)`, [n.id, correo || 'a mano', Boolean(n.prueba)]);
  const r = await A.marcarEnviado(n, { quien: O.nombreOperadora(correo), correo, texto: O.textoWhatsApp(await O.conMes(n)), comoEstan: true });
  return { ok: true, liga: A.waMe(r.cel, r.texto) };
}
const waDe = async (n, texto) => {
  const A = await import('./arranque.js');
  const cel = String(n.wa0?.destino || A.celular(n) || '').replace(/\D/g, '');
  return cel ? { ok: true, liga: A.waMe(cel, texto) } : { ok: false, motivo: 'Este negocio no tiene celular.' };
};
/**
 * "No tiene WhatsApp" (23-dic-2026, Yesica: "mandé el WhatsApp pero no tiene, y no me dio opción de mandarlo por otro lado").
 * Da el mensaje con su liga y por dónde se le puede escribir. No anota nada ni manda nada: lo anota mandadoPor.
 */
export async function otroMedio(n, { redes = null, q = pdb.q } = {}) {
  const { e, sinWa } = etapaDe(n, await nv(n));
  if (sinWa) return { ok: false, motivo: 'Ya quedó anotado que se le escribió por otro lado.' };
  if (e !== 'listos' && !(e === 'enviados' && n.wa0?.manual === 'true')) return { ok: false, motivo: e === 'enviados' ? 'Su WhatsApp salió solo: si no le llega, el sistema te avisa.' : 'Primero hay que aprobar sus propuestas.' };
  if (porSalir(n)) return { ok: false, motivo: `${porSalir(n)}. No hace falta mandarlo a mano.` };
  const O = await import('./operadora.js'), S = await import('./sin_whatsapp.js');
  const texto = ponerCodigo(O.textoWhatsApp(await O.conMes(n)).replace(/\*/g, ''), n.folio, await codigoFijo(n, { canal: 'redes', q }));
  const r = await (redes || S.redesDe)(n).catch(() => ({}));
  const web = (l, base) => { const u = !l ? '' : /^https?:/.test(l) ? l.replace(/^http:/, 'https:') : `${base}${String(l).replace(/^@/, '')}/`; return /^https:\/\//.test(u) ? u : ''; };
  const por = [['instagram', 'Abrir su Instagram', web(r.instagram, 'https://www.instagram.com/')],
    ['messenger', r.messenger ? 'Abrir su Messenger' : 'Abrir su Facebook', web(r.messenger || r.facebook, 'https://www.facebook.com/')],
    ['correo', 'Escribirle por correo', n.correo && !n.baja ? `mailto:${encodeURIComponent(n.correo).replace('%40', '@')}?subject=${encodeURIComponent(`Propuestas de página web para ${n.nombre}`)}&body=${encodeURIComponent(texto)}` : '']].filter(([, , l]) => l);
  return { ok: true, texto, por, correo: n.correo || '', tel: conMas((await import('./arranque.js')).celular(n)) };
}
/** Anota por dónde se lo mandó la operadora. El WhatsApp que se abrió y no servía queda como "sin WhatsApp", así nada le vuelve a escribir ahí. */
export async function mandadoPor(n, medio, { correo = null, q = pdb.q } = {}) {
  if (!Object.hasOwn(MEDIOS, String(medio))) return { ok: false, motivo: 'Dinos por dónde lo mandaste.' };
  const o = await otroMedio(n, { q });
  if (!o.ok) return o;
  const codigo = await codigoFijo(n, { canal: 'redes', q }), por = correo || null, en = new Date().toISOString();
  const wa = (await q(`UPDATE prospeccion.envios SET estado='sin_whatsapp', detalle = coalesce(detalle,'{}'::jsonb) || $2::jsonb WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND estado='manual' RETURNING id`, [n.id, JSON.stringify({ sin_whatsapp_por: por, sin_whatsapp_en: en })])).rows.length > 0;
  await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,$2,0,$3,'enviado',$4)
    ON CONFLICT (negocio_id, canal, paso) DO UPDATE SET estado='enviado', detalle = coalesce(prospeccion.envios.detalle,'{}'::jsonb) || EXCLUDED.detalle`, [n.id, medio, medio === 'correo' ? n.correo || null : null, JSON.stringify({ manual: true, otro_medio: true, por, enviado: en, texto: o.texto, codigo })]);
  if (enRecorrido(n)) await q(`UPDATE prospeccion.meses SET enviado_en=coalesce(enviado_en, now()), enviado_por=coalesce(enviado_por, $2) WHERE negocio_id=$1 AND calendario IS NOT NULL AND (revisado_en IS NOT NULL OR $3)`, [n.id, correo || 'a mano', Boolean(n.prueba)]);
  await (await import('./sin_whatsapp.js')).migrarSinWhatsapp({ q });
  await q(`UPDATE prospeccion.negocios SET wa_invalido=true, wa_invalido_en=coalesce(wa_invalido_en, now()), wa_invalido_motivo=coalesce(wa_invalido_motivo, $2), revision_estado='sin_whatsapp', estado='contactado', operadora=coalesce(operadora, $3), wa_texto=$4, actualizado=now() WHERE id=$1`, [n.id, wa || o.tel ? 'lo dijo la operadora' : 'sin celular', correo, o.texto]);
  return { ok: true, mensaje: `Anotado: se le escribió a ${n.nombre} por ${MEDIOS[medio]}. Está en Enviados.` };
}
/** Regresa a Por enviar lo que se anotó por error con mandadoPor. */
export async function deshacerOtroMedio(n, { q = pdb.q } = {}) {
  if (n.respondio || n.ultimo_de_ellos) return { ok: false, motivo: 'No se puede deshacer: ya contestó.' };
  const r = await q(`DELETE FROM prospeccion.envios WHERE negocio_id=$1 AND paso=0 AND detalle->>'otro_medio'='true' RETURNING id`, [n.id]);
  if (!r.rows.length) return { ok: false, motivo: 'No se puede deshacer: no se anotó a mano desde aquí.' };
  await q(`DELETE FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND estado='sin_whatsapp' AND detalle->>'manual'='true'`, [n.id]);
  if (enRecorrido(n)) await q(`UPDATE prospeccion.meses SET enviado_en=NULL, enviado_por=NULL WHERE negocio_id=$1`, [n.id]);
  await q(`UPDATE prospeccion.negocios SET wa_invalido=false, wa_invalido_en=NULL, wa_invalido_motivo=NULL, revision_estado=NULL, oferta_hasta=NULL, estado='construido', actualizado=now() WHERE id=$1`, [n.id]);
  return { ok: true, mensaje: `${n.nombre} regresó a Por enviar.` };
}
/** Seguimiento a mano: queda como el único seguimiento, así el automático no le escribe lo mismo. */
export async function abrirSeguimiento(n, { correo = null } = {}) {
  const et = etapaDe(n, await nv(n));
  if (et.e !== 'enviados') return { ok: false, motivo: 'Este negocio ya no está en Enviados.' };
  if (et.sinWa) return { ok: false, motivo: 'Este negocio no tiene WhatsApp. Copia el seguimiento y mándaselo por donde le escribiste.' };
  const { texto, codigo } = await conLigaUnica(n, { texto: textoSeguimiento(n) }, { canal: 'whatsapp', paso: 1 });
  const r = await waDe(n, texto);
  if (!r.ok) return r;
  await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',1,$2,'manual',$3) ON CONFLICT (negocio_id, canal, paso) DO NOTHING`, [n.id, n.wa0?.destino || null, JSON.stringify({ texto, codigo, manual: true, por: correo })]);
  await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'seguimiento_manual')`, [n.id]);
  return r;
}
export async function abrirRespuesta(n, texto) {
  const t = String(texto || '').trim().slice(0, 3000);
  if (!t) return { ok: false, motivo: 'Escribe tu respuesta.' };
  const r = await waDe(n, (await conLigaUnica(n, { t }, { canal: 'respuesta' })).t);
  if (r.ok) await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'respuesta_manual')`, [n.id]);
  return r;
}
export async function abrirCobro(n) { return waDe(n, (await import('./suscripcion_prospecto.js')).textos.pagoFallido(n)); }

/** Dónde revisa el equipo las publicaciones de un negocio: su calendario en la vista del equipo (también en adelanto). null si no hay. */
export async function dondePublicaciones(n) {
  const V = await import('../mes/venta.js'), m = await V.mesDe(n);
  if (!Number(m?.listas)) return null;
  const token = m.calendario || (await (await import('../calendario/index.js')).porReferencia(`prospecto:${n.folio}:${m.mes}`).catch(() => null))?.token;
  return token ? `${V.urlDe(token)}?eq=1` : null;
}

/* ---------------- Rutas (websites.timewins.ai/negocios, solo operadores) ---------------- */

export function registrarNegocios(app, operador, deps = {}) {
  registrarPrueba(app, operador, deps);
  registrarMuestra(app, operador, deps);
  registrarEstudio(app, operador, deps);
  registrarOfertas(app, operador, deps);
  const sinCache = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  const leer = deps.leer || leerNegocios;
  const uno = deps.uno || unNegocio;
  app.get('/negocios', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    const { paginaNegocios } = await import('./negocios_pagina.js');
    const whatsapp = await import('./remitente.js').then((m) => m.whatsappDe(cuenta.email)).catch(() => null);
    // Con las promociones encendidas, cada negocio por revisar tiene la liga para confirmarlas por teléfono (mes/ofertas_confirmar.js).
    const promos = await (await import('./automaticos.js')).encendido('ofertas').catch(() => false);
    return c.html(paginaNegocios({ items: await leer({ cuenta }), cuenta, whatsapp, promos }), 200, sinCache);
  });
  app.get('/negocios/datos', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    return c.json({ items: await leer({ cuenta }) }, 200, sinCache);
  });
  // "Info del negocio": sus datos de Google Maps, sus redes y sus propuestas. La ve cualquier operador con su cuenta, y mirarla no lo asigna.
  app.get('/negocios/:folio/info', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    const n = await (deps.porFolio || pdb.porFolio)(c.req.param('folio'));
    if (!n) return c.text('No encontrado', 404);
    if (ajeno(n, cuenta)) return cartel(c, n);
    return c.html(await (await import('./rutas.js')).infoNegocio(n, cuenta, `https://${DOMINIOS()[0]}`), 200, sinCache);
  });
  // "Editar publicaciones" (23-dic-2026, Sebastián). Como "Editar sitios": quien lo abre se queda con el negocio, y si ya es de otro
  // sale el cartel. Dirección fija para el equipo; la página donde se revisan es la que diga dondePublicaciones.
  app.get('/negocios/:folio/publicaciones', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    const n = await (deps.porFolio || pdb.porFolio)(c.req.param('folio'));
    if (!n) return c.text('No encontrado', 404);
    if (ajeno(n, cuenta)) return cartel(c, n);
    const liga = await (deps.dondePublicaciones || dondePublicaciones)(n);
    if (!liga) return c.html((await import('./negocios_pagina.js')).paginaAviso(`${n.nombre} todavía no tiene publicaciones que se puedan abrir.`, 'Aún no hay publicaciones'), 404, sinCache);
    if (!(await tomar(n, cuenta))) return cartel(c, n);
    c.header('cache-control', 'no-store');
    return c.redirect(liga, 302);
  });
  // Miniatura de una propuesta (captura en chico, guardada). Si aún no está, se encarga y la página la vuelve a pedir.
  app.get('/negocios/mini/:folio/:n{[0-9]+}', async (c) => {
    const { res } = await operador(c);
    if (res) return res;
    const M = await import('./negocios_minis.js'), f = c.req.param('folio');
    const n = f.startsWith('chat-') ? null : await (deps.porFolio || pdb.porFolio)(f);
    const buf = f.startsWith('chat-') ? await M.miniChat(f.slice(5)) : n?.token ? await M.mini(n, Number(c.req.param('n'))) : null;
    if (!buf) return c.body(null, 404, { 'cache-control': 'no-store' });
    return c.body(buf, 200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=300' });
  });
  const mismo = deps.mismoSitio || (async (c) => (await import('../cuentas/salir.js')).mismoSitio(c));
  // Acciones que contestan en la misma página (JSON).
  const ACCION = {
    aprobar: (n, c, cuenta) => aprobarPropuestas(n, { por: cuenta.email || cuenta.telefono || null }),
    'quitar-aprobacion': (n) => quitarAprobacion(n),
    generar: (n) => generarMas(n),
    liberar: (n, c, cuenta) => liberar(n, cuenta),
    // "Generar propuestas" (recorrido.js): encarga su mes y deja el mensaje para el Telegram de mañana a las 9. No manda nada.
    pedir: async (n, c, cuenta) => { const { e } = etapaDe(n, await nv(n)); if (e !== 'listos') return { ok: false, motivo: 'Primero hay que aprobar sus propuestas.' }; if (!n.prueba && !(await aviso9())) return { ok: false, motivo: 'El aviso de las 9 todavía está apagado. Por ahora se manda a mano.' }; return pedir(n, { por: cuenta.email || cuenta.id || null }); },
    'no-pedir': (n) => cancelar(n),
    'ya-lo-mande': async (n, c, cuenta) => { const r = await abrirEnvio(n, { correo: cuenta.email || null }); return r.ok ? { ok: true, mensaje: `${n.nombre} pasó a Enviados.` } : r; },
    // El WhatsApp con las portadas de sus páginas (carrusel.js). Este sí lo manda el servidor: la página pregunta antes.
    carrusel: async (n, c, cuenta) => { const r = await (await import('./carrusel.js')).enviarCarrusel(n, { correo: cuenta.email || null }); return r.ok ? { ok: true, mensaje: `Se le mandó a ${n.nombre} el WhatsApp con ${r.enviados.length} portadas. Ya está en Enviados.` } : { ok: false, motivo: `No se mandó: ${r.motivo}.` }; },
    contesto: async (n) => { await (await import('./arranque.js')).marcarRespondio(n); return { ok: true, mensaje: `${n.nombre} pasó a Interesados.` }; },
    // Su número no tiene WhatsApp: el mensaje para copiar y por dónde mandarlo, y luego por dónde se lo mandó.
    'otro-medio': (n) => otroMedio(n),
    ...Object.fromEntries(Object.keys(MEDIOS).map((m) => [`por-${m}`, (n, c, cuenta) => mandadoPor(n, m, { correo: cuenta.email || null })])),
    // Sus publicaciones y los planes, cuando no tiene WhatsApp: se copian y se mandan por donde se le escribió.
    'mande-publicaciones': async (n, c, cuenta) => (await import('../mes/venta.js')).abrirPublicaciones(n, { correo: cuenta.email || null, copiado: true }),
    'mande-planes': async (n, c, cuenta) => (await import('../mes/venta.js')).abrirPlanes(n, { correo: cuenta.email || null, copiado: true }),
    'mande-fotos': async (n, c, cuenta) => (await import('../mes/venta.js')).abrirFotos(n, { correo: cuenta.email || null, copiado: true }),
    deshacer: async (n) => { if (n.otro_medio) return deshacerOtroMedio(n); const r = await (await import('./arranque.js')).deshacer(n); return r.ok ? { ok: true, mensaje: `${n.nombre} regresó a Por enviar.` } : { ok: false, motivo: r.motivo === 'ya contestó' ? 'No se puede deshacer: ya contestó.' : 'No se puede deshacer: no salió a mano desde aquí.' }; },
    'ya-comente': async (n) => { const r = await (await import('./calentamiento.js')).yaComente(n); return r.ok ? { ok: true, mensaje: r.texto } : { ok: false, motivo: r.motivo }; },
  };
  // Acciones que abren WhatsApp con el texto escrito (formulario en otra pestaña).
  const ABRE = {
    enviar: (n, c, cuenta) => abrirEnvio(n, { correo: cuenta.email || null }),
    seguir: (n, c, cuenta) => abrirSeguimiento(n, { correo: cuenta.email || null }),
    responder: async (n, c) => abrirRespuesta(n, (await c.req.parseBody()).texto),
    cobro: (n) => abrirCobro(n),
    publicaciones: async (n, c, cuenta) => (await import('../mes/venta.js')).abrirPublicaciones(n, { correo: cuenta.email || null }),
    planes: async (n, c, cuenta) => (await import('../mes/venta.js')).abrirPlanes(n, { correo: cuenta.email || null }),
    fotos: async (n, c, cuenta) => (await import('../mes/venta.js')).abrirFotos(n, { correo: cuenta.email || null }),
  };
  const SE_LO_QUEDA = new Set([...Object.keys(ABRE), 'aprobar', 'ya-lo-mande', 'pedir', 'carrusel', 'mande-publicaciones', 'mande-planes', 'mande-fotos', ...Object.keys(MEDIOS).map((m) => `por-${m}`)]);
  app.post('/negocios/:folio/:accion', async (c) => {
    const { res, cuenta } = await operador(c);
    if (res) return res;
    if (!(await mismo(c))) return c.text('Solicitud no válida.', 403);
    const a = c.req.param('accion'), abre = Object.hasOwn(ABRE, a);
    if (!abre && a !== 'editar' && !Object.hasOwn(ACCION, a)) return c.text('No encontrado', 404);
    if (a === 'liberar' && !puedeLiberar(cuenta)) return c.json({ ok: false, motivo: NO_LIBERA }, 403, sinCache);
    const folio = c.req.param('folio');
    if (a === 'editar') {
      const r = await (deps.desdeChat || (await import('./negocios_chat.js')).desdeChat)(folio.replace(/^chat-/, ''), { cuenta }).catch((e) => { console.error('[negocios] chat', folio, e.message); return { ok: false, motivo: 'No se pudo abrir. Intenta otra vez.' }; });
      if (r.ok) return c.redirect(`/editor/${r.folio}`, 303);
      return c.html((await import('./negocios_pagina.js')).paginaAviso(r.motivo, 'No se abrió el editor'), 409, sinCache);
    }
    const n = await uno(folio);
    if (!n) return abre ? c.text('No encontrado', 404) : c.json({ ok: false, motivo: 'No encontré ese negocio.' }, 404, sinCache);
    if (ajeno(n, cuenta)) return abre ? cartel(c, n) : c.json({ ok: false, motivo: AJENO }, 409, sinCache);
    const r = await (deps.acciones?.[a] || (abre ? ABRE : ACCION)[a])(n, c, cuenta).catch((e) => { console.error('[negocios]', a, n.folio, e.message); return { ok: false, motivo: 'No se pudo. Intenta otra vez.' }; });
    // Quien lo aprueba o le escribe se queda con él si nadie lo tenía (26 y 27-dic-2026), también Sebastián: lo que conteste le llega a su Telegram (avisos_quien.js).
    if (r.ok && SE_LO_QUEDA.has(a) && !n.prueba) await tomar(n, cuenta, { aprueba: true }).catch((e) => console.error('[negocios] asignar', n.folio, e.message));
    if (r.ok) console.log(`[negocios] ${a} ${n.folio} por ${cuenta.email || cuenta.id || '-'}`);
    if (!abre) return c.json(r, 200, sinCache);
    if (r.ok) return c.redirect(r.liga, 303);
    const { paginaAviso } = await import('./negocios_pagina.js');
    return c.html(paginaAviso(r.motivo), 409, sinCache);
  });
}
