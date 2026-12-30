// Venta de los planes de publicación (22-dic-2026, Sebastián por voz): "las publicaciones del mes enviadas (...) al otro día a la
// mañana, después de terminar de editar todas las propuestas por parte de la operadora. Y el envío de los diferentes planes
// cuando la persona termina de ver sus publicaciones en la página de calendario."
//
// 1. El mes queda listo (generar.js) → la operadora revisa el calendario en Negocios.
// 2. Al otro día en la mañana: mensaje con la liga de su calendario.
// 3. Cuando terminó de verlo: mensaje con los tres planes.
// 4. Paga desde el calendario → pago confirmado → conecta sus redes y aprueba sus publicaciones (mes/publicar.js).
//
// A mano: los botones de Negocios abren WhatsApp con el texto escrito. Solos: interruptores 'mes', 'planes' y 'cobro_planes'
// (automaticos.js), los tres APAGADOS hasta que Sebastián diga que sí. Con 'cobro_planes' apagado, elegir plan solo lo anota.
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';
import { config } from '../config.js';
import { encendido } from '../prospectos/automaticos.js';
import { migrar as migrarMeses } from './generar.js';
import { visible } from './revision.js';
import { paraOperadora } from './fotos_dueno.js';
import { PLANES, coincide, limiteEnMensaje, oferta, planDe } from '../calendario/precio_del_dia.js';
import { recarga } from '../calendario/index.js';
import { apuntar, venceEn } from './ligas_del_dia.js';
import { alContratar, avisoConectar, cualDia, mesFijo } from './fechas.js';
import { enRecorrido, pasoDe } from '../prospectos/recorrido.js';
import { primeroDe } from '../prospectos/que_primero.js';
import { NOMBRE_RED, mensualDe, peso, redUnica, tocaMesGratis } from '../prospectos/oferta.js';

const MERIDA_MS = 6 * 3600e3, DIA = 86400e3;
export const DIAS_REGALO = 30;
/** Minutos sin moverse en el calendario para darlo por visto. */
export const PAUSA_MIN = 15;
export const HORA_MANANA = 9, HORA_FIN = 19, TOPE_DIA = 20;
const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (mes) => NOMBRES_MES[Number(String(mes).slice(5, 7)) - 1] || '';
/** "enero", o "su primer mes" si sus fechas salen del día que acepta (fechas.js). Va después de "publicaciones de". */
export const cualMes = (m) => (m.flotante ? (m.inicio && m.pagado_en ? 'este mes' : 'su primer mes') : nombreMes(m.mes));
export const urlDe = (token) => `${config.urlClientes}/calendario/${token}`;
export { planDe };
/** Los precios que le tocan ahora a un negocio. El día cuenta desde la primera vez que vio los planes: planes_desde se pone una vez y no se mueve. */
export const ofertaDe = (n, { ahora = new Date() } = {}) => oferta({ desde: n.planes_desde || null, ahora });
const empezarDia = async (n, ahora) => { n.planes_desde = (await pdb.q('UPDATE prospeccion.negocios SET planes_desde=coalesce(planes_desde, $2) WHERE id=$1 RETURNING planes_desde', [n.id, ahora])).rows[0]?.planes_desde || ahora; };
/** El plan dicho a media frase: "1 año", "mes a mes", "una sola red, Instagram". */
const dicePlan = (clave) => { const p = planDe(clave); return p?.red ? `una sola red, ${NOMBRE_RED[p.red]}` : p?.nombre.toLowerCase() || clave; };
/** Lo que se guarda en el negocio según su plan. El de una sola red es el mes a mes con su red aparte: se cobra, falla y se da de baja igual. */
const guardaPlan = (plan) => ({ frecuencia: 'diario', redes_pago: plan.red ? 1 : 2, red_pago: plan.red || null, plan_clave: plan.red ? 'mes' : plan.clave });

let listo = null;
export function migrarVenta() {
  listo ||= (async () => {
    await migrarMeses();
    for (const col of ['abierto_en timestamptz', 'visto_en timestamptz', 'planes_vistos_en timestamptz', 'dias_vistos int NOT NULL DEFAULT 0', 'plan text', 'plan_en timestamptz', 'pagado_en timestamptz', 'enviado_por text', 'planes_por text'])
      await pdb.q(`ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS ${col}`);
    for (const col of ['plan_clave text', 'plan_hasta timestamptz', 'prueba boolean NOT NULL DEFAULT false', 'pago_estado text', 'planes_desde timestamptz']) await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
    // 23-dic-2026: mes a mes se paga desde el primer día. A quien ya lo había elegido con el mes gratis se le respeta. Se marca una
    // sola vez, al crear la columna: nadie que elija después entra aquí.
    if (!(await pdb.q(`SELECT 1 FROM information_schema.columns WHERE table_schema='prospeccion' AND table_name='negocios' AND column_name='mes_gratis_prometido'`)).rows.length) {
      const r = await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS mes_gratis_prometido boolean NOT NULL DEFAULT false;
        UPDATE prospeccion.negocios n SET mes_gratis_prometido=true WHERE NOT n.prueba AND coalesce(n.pago_estado,'') NOT IN ('pagado','baja')
          AND ((n.pago_estado='liga_enviada' AND coalesce(n.plan_clave,'mes')='mes') OR EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id=n.id AND m.plan='mes' AND m.pagado_en IS NULL))`);
      console.log(`[mes] ya habían elegido mes a mes con el mes gratis: ${(Array.isArray(r) ? r.at(-1) : r).rowCount}`);
    }
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

/** Lo que Negocios necesita del mes más nuevo de cada negocio (columna mes_pub de SQL_NEGOCIOS). */
export const SQL_MES = `(SELECT json_build_object('id', m.id, 'mes', m.mes, 'estado', m.estado, 'error', m.error, 'calendario', m.calendario, 'total', jsonb_array_length(m.publicaciones),
      'listas', (SELECT count(*) FROM jsonb_array_elements(m.publicaciones) p WHERE p->>'estado' = 'lista'), 'listo_en', m.listo_en, 'enviado_en', m.enviado_en, 'flotante', m.flotante, 'inicio', m.inicio, 'revisado_en', m.revisado_en, 'abierto_en', m.abierto_en, 'visto_en', m.visto_en,
      'planes_vistos_en', m.planes_vistos_en, 'dias_vistos', m.dias_vistos, 'planes_en', m.planes_en, 'plan', m.plan, 'plan_en', m.plan_en, 'pagado_en', m.pagado_en, 'fotos_dueno', m.fotos_dueno,
      'n_fotos', CASE WHEN jsonb_typeof(m.fotos)='array' THEN jsonb_array_length(m.fotos) END, 'usa_fotos', (SELECT count(DISTINCT e->>'foto') FROM jsonb_array_elements(m.publicaciones) p CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(p->'escenas')='array' THEN p->'escenas' ELSE '[]' END) e WHERE p->>'estado'='lista'))
      FROM prospeccion.meses m WHERE m.negocio_id = n.id ORDER BY m.mes DESC LIMIT 1) AS mes_pub`;
export async function mesDe(n) {
  await migrarVenta();
  return (await pdb.q(`SELECT ${SQL_MES.replace(/ AS mes_pub$/, '')} AS m FROM prospeccion.negocios n WHERE n.id=$1`, [n.id])).rows[0]?.m || null;
}

/* ---------------- Textos ---------------- */
export function textoPublicaciones(n, m) {
  if (n.pago_estado === 'pagado') return `Hola, equipo de ${n.nombre}. Ya están listas sus publicaciones de ${cualMes(m)}. Entren a su calendario para verlas y aprobar las que salen:\n${urlDe(m.calendario)}`;
  return `Hola, equipo de ${n.nombre}. Además de su página, les preparamos sus publicaciones de ${cualMes(m)}. Son ${m.listas}, una por día, hechas con las fotos de su negocio y sin costo. Ya las pueden ver en su calendario:\n${urlDe(m.calendario)}\n\n¿Cuál les gusta más?`;
}
export function textoPlanes(n, m, { ahora = new Date() } = {}) {
  const o = ofertaDe(n, { ahora }), [mes, tri, anio] = o.planes, limite = limiteEnMensaje(o), largo = (p) => `${peso(p.total)} en un solo pago, con el primer mes de regalo. Son ${p.con_regalo.meses} meses a ${peso(p.con_regalo.al_mes)} cada uno`;
  return `Hola, equipo de ${n.nombre}. ¿Qué les parecieron sus publicaciones de ${cualMes(m)}? Ya están hechas, solo falta publicarlas en su Facebook e Instagram. Ustedes aprueban cada una antes de que salga. Hay tres planes:\n\n`
    + `*1 año${anio.conviene ? ', el que más conviene' : ''}:* ${largo(anio)}, y ahorran ${peso(anio.con_regalo.ahorro)} contra pagar mes a mes\n*3 meses:* ${largo(tri)}\n*Mes a mes:* ${tocaMesGratis(n) ? `hoy no pagan nada y después ${peso(mes.total)} cada mes` : `${peso(mes.total)} hoy y ${peso(mes.total)} cada mes`}\n\n${limite ? `${limite}\n\n` : ''}`
    + `Aquí eligen el suyo: ${urlDe(m.calendario)}#planes`;
}

/* ---------------- Cómo va, para la página Negocios ---------------- */
const cuando = (x) => `el ${new Date(x).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long' })}, ${new Date(x).toLocaleTimeString('es-MX', { timeZone: 'America/Merida', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s/g, ' ')}`;
const diaLocal = (x) => new Date(new Date(x).getTime() - MERIDA_MS).toISOString().slice(0, 10);
// medios: se le escribió a mano por Instagram, Messenger, correo u otro, porque su número no tiene WhatsApp (negocios.js).
const porWa = (f) => Boolean(f.wa0 && ['manual', 'enviado'].includes(f.wa0.estado)), enviadas = (f) => porWa(f) || Boolean(f.medios?.length);

/** f = fila de Negocios (con mes_pub y wa0). fotos: el interruptor 'pedir_fotos'. → { titulo, estado, puede: 'publicaciones'|'planes'|'fotos'|null, texto, liga } o null. */
export function paraFicha(f, { ahora = new Date(), fotos = false } = {}) {
  const x = fichaMes(f, { ahora }), m = f.mes_pub;
  // Lo de sus fotos va cuando no hay otro mensaje que mandarle: así no recibe dos seguidos.
  if (!x || x.puede || x.revisar || !['listo', 'videos'].includes(m.estado) || !visible(f, m)) return x;
  const y = paraOperadora(f, m);
  if (!y || (y.puede && !fotos)) return x;
  return { ...x, ...y, estado: `${x.estado}. ${y.estado}` };
}
function fichaMes(f, { ahora }) {
  const m = f.mes_pub;
  if (!m) return null;
  const x = { titulo: `Sus publicaciones de ${cualMes(m)}`, estado: '', puede: null, texto: '', liga: m.calendario ? `${urlDe(m.calendario)}?eq=1` : '' };
  if (m.estado === 'error') return { ...x, estado: `No se pudieron terminar: ${m.error || 'hay que revisarlas'}` };
  if (m.estado !== 'listo') return { ...x, estado: m.estado === 'videos' ? `Se están haciendo los videos: ${m.listas} de ${m.total}` : 'Se están escribiendo' };
  if (!visible(f, m)) return { ...x, estado: `Listas las ${m.listas}. Falta que las revises`, revisar: 1 };
  const cliente = f.pago_estado === 'pagado', rec = !cliente && f.recorrido?.pedido_en ? f.recorrido : null;
  // Una sola liga (recorrido.js): sus publicaciones y los planes van en la misma, no hay más mensajes que mandar.
  if (rec) {
    x.estado = rec.sin_redes_en ? `No le interesa publicar en redes. ${rec.dominio_en ? `Eligió su página${f.dominio_elegido ? ` y ${f.dominio_elegido}` : ' y dejó su dominio para después'}` : rec.eligio_en ? 'Eligió su página' : 'Está viendo sus páginas'}`
      : m.plan ? `Eligió ${dicePlan(m.plan)}. Falta su pago` : rec.dominio_en ? `Eligió su página${f.dominio_elegido ? ` y ${f.dominio_elegido}` : ' y dejó su dominio para después'}. No ha elegido plan`
      : rec.eligio_en ? (m.abierto_en ? `Eligió su página y abrió sus publicaciones ${cuando(m.abierto_en)}${m.dias_vistos ? `, vio ${m.dias_vistos}` : ''}. Le falta su dominio` : 'Eligió su página. No ha visto sus publicaciones')
        : rec.primero === 'publicaciones' ? `Quiso ver primero sus publicaciones${m.abierto_en ? `: las abrió ${cuando(m.abierto_en)}${m.dias_vistos ? `, vio ${m.dias_vistos}` : ''}` : ''}. No ha elegido página` : rec.primero ? 'Quiso ver primero su sitio. No ha elegido página' : `Listas las ${m.listas}. Van en la misma liga que sus propuestas`;
    return x;
  }
  const lleva = m.dias_vistos ? `, vio ${m.dias_vistos}` : '';
  if (cliente && (m.pagado_en || m.enviado_en)) x.estado = 'Las aprueba en su calendario';
  else if (!m.enviado_en) {
    x.puede = cliente || enviadas(f) ? 'publicaciones' : null;
    const van = porWa(f) ? f.wa0.creado : f.enviado_en, hoy = van && diaLocal(van) === diaLocal(ahora);
    x.estado = `Listas las ${m.listas}. ${!x.puede ? 'Se envían un día después de sus propuestas' : hoy ? 'Toca enviarlas mañana en la mañana' : 'Toca enviarlas'}`;
  } else if (m.plan) { x.estado = `Eligió ${dicePlan(m.plan)} ${cuando(m.plan_en)}${cliente ? '' : '. Falta su pago'}`; x.puede = cliente ? null : 'planes'; }
  else if (m.planes_en) x.estado = `Se le enviaron los planes ${cuando(m.planes_en)}. No ha elegido`;
  else if (m.abierto_en) { x.estado = `Abrió su calendario ${cuando(m.abierto_en)}${lleva}. Toca enviarle los planes`; x.puede = 'planes'; }
  else x.estado = `Enviadas ${cuando(m.enviado_en)}. No ha abierto su calendario`;
  if (x.puede) x.texto = x.puede === 'publicaciones' ? textoPublicaciones(f, m) : textoPlanes(f, m, { ahora });
  return x;
}

/* ---------------- Botones de Negocios: abren WhatsApp con el texto; el servidor no manda nada ---------------- */
// copiado: no tiene WhatsApp, lo copia y lo manda por donde se le escribió; aquí solo se anota.
async function abrir(n, que, { correo = null, copiado = false, prendido = encendido } = {}) {
  await migrarVenta();
  const f = n.mes_pub ? n : { ...n, mes_pub: await mesDe(n) }, x = paraFicha(f, { fotos: que === 'fotos' && await prendido('pedir_fotos') });
  if (!x || x.puede !== que) return { ok: false, motivo: que === 'fotos' ? 'A este negocio no le toca que le pidas fotos.' : que === 'planes' ? 'Los planes se envían cuando ya abrió su calendario.' : 'Sus publicaciones todavía no se pueden enviar.' };
  const A = await import('../prospectos/arranque.js'), cel = String(n.wa0?.destino || A.celular(n) || '').replace(/\D/g, '');
  if (!cel && !copiado) return { ok: false, motivo: 'Este negocio no tiene celular.' };
  if (que === 'fotos') await pdb.q('UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1', [f.mes_pub.id, JSON.stringify({ pedidas_en: new Date().toISOString(), pedidas_por: correo || 'a mano' })]);
  else await pdb.q(que === 'planes' ? `UPDATE prospeccion.meses SET planes_en=now(), planes_por=$2 WHERE id=$1` : `UPDATE prospeccion.meses SET enviado_en=now(), enviado_por=$2 WHERE id=$1`, [f.mes_pub.id, correo || 'a mano']);
  return copiado ? { ok: true, mensaje: que === 'fotos' ? 'Anotado: ya le pediste más fotos.' : que === 'planes' ? 'Anotado: ya tiene los planes.' : 'Anotado: ya tiene sus publicaciones.' } : { ok: true, liga: A.waMe(cel, x.texto) };
}
export const abrirPublicaciones = (n, o) => abrir(n, 'publicaciones', o);
export const abrirPlanes = (n, o) => abrir(n, 'planes', o);
export const abrirFotos = (n, o) => abrir(n, 'fotos', o);

/* ---------------- Lo que pasa en el calendario ---------------- */
export const deReferencia = (r) => { const m = /^prospecto:([a-z0-9]{4,12}):(20\d\d-\d\d)$/.exec(String(r || '')); return m ? { folio: m[1], mes: m[2] } : null; };

/** Quién es el negocio de un calendario y en qué va. null si el calendario no es de un prospecto. */
export async function contexto(cal) {
  const r = deReferencia(cal?.referencia);
  if (!r || !pdb.activo()) return null;
  await migrarVenta();
  const n = await pdb.porFolio(r.folio);
  if (!n) return null;
  const m = (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND mes=$2', [n.id, r.mes])).rows[0] || null;
  return { n, m, pagado: n.pago_estado === 'pagado', prueba: Boolean(n.prueba), cobra: n.prueba || await encendido('cobro_planes').catch(() => false) };
}

/** Anota en el negocio lo que hizo en su calendario. Devuelve la liga de pago si eligió plan y se puede cobrar. */
export async function alEvento(cal, ev, { avisar = null, ahora = new Date() } = {}) {
  const x = await contexto(cal);
  if (!x?.m || !visible(x.n, x.m)) return {};
  const s = { abierto: 'abierto_en=coalesce(abierto_en, now())', planes: 'planes_vistos_en=coalesce(planes_vistos_en, now())', dia: `dias_vistos=greatest(dias_vistos, ${Number(cal.dias_vistos?.length || 0) + (cal.dias_vistos?.includes(Number(ev.dia)) ? 0 : 1)})`, plan: 'plan_en=now()' }[ev.tipo];
  await pdb.q(`UPDATE prospeccion.meses SET ${s}, visto_en=now()${ev.tipo === 'plan' ? ', plan=$2' : ''} WHERE id=$1`, ev.tipo === 'plan' ? [x.m.id, ev.plan] : [x.m.id]);
  // Vio los planes: su día con descuento es hoy.
  if (['planes', 'plan'].includes(ev.tipo) && !x.pagado) await empezarDia(x.n, ahora);
  // Las vio desde su WhatsApp sin que se le preguntara qué ver primero (escribe_ver.js), o cambió de idea: su orden es publicaciones y luego página, y al
  // elegir su página no se le enseñan otra vez. Cuenta al abrir una: que alguien del equipo toque el enlace para revisarlo no le salta el paso al negocio.
  if (ev.tipo === 'dia' && !x.pagado && enRecorrido(x.n) && pasoDe(x.n) === 'pagina' && primeroDe(x.n) !== 'publicaciones') await (await import('../prospectos/recorrido.js')).anotar(x.n, { primero: 'publicaciones', primero_en: new Date().toISOString() });
  if (ev.tipo !== 'plan' || x.pagado) return {};
  const plan = ofertaDe(x.n, { ahora }).planDe(ev.plan);
  if (x.cobra) return { pago: `/calendario/${cal.token}/pagar/${ev.plan}${conPrecio(plan)}` };
  if (x.m.plan !== ev.plan) {
    avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
    await avisar(x.n, [`💳 *${x.n.nombre}* eligió su plan de publicaciones: ${dicePlan(ev.plan)} (${peso(plan.total)}). El cobro en línea está apagado: hay que escribirle para activarlo.`]).catch((e) => console.error('[mes] aviso de plan', e.message));
  }
  return {};
}

/* ---------------- La liga única (prospectos/recorrido.js): página y publicaciones, en el orden que eligió → dominio → plan → redes ---------------- */
const sitioDe = async () => `https://${(await import('../prospectos/correos.js')).DOMINIOS()[0]}`;
/** Lo que sigue desde su calendario, o null si no va en la liga única o ya contrató. */
export async function enLiga(cal, x) {
  if (!x?.n || x.pagado || !enRecorrido(x.n)) return null;
  const paso = pasoDe(x.n), sitio = await sitioDe();
  return { paso, primero: paso === 'pagina' ? 'publicaciones' : primeroDe(x.n), sigue: paso === 'plan' ? { url: `/calendario/${cal.token}/plan`, boton: 'Elegir mi plan' } : paso === 'pagina' ? { url: `${sitio}/r/${x.n.folio}/pagina`, boton: 'Elegir mi página' } : { url: `${sitio}/r/${x.n.folio}/dominio`, boton: 'Elegir mi dominio' } };
}
/** Lo que enseña el paso de los planes, o null si no va en la liga única. */
export async function pasoPlan(cal, x, { ahora = new Date() } = {}) {
  if (!enRecorrido(x.n)) return null;
  const sitio = await sitioDe(), n = x.n;
  return { oferta: ofertaDe(n, { ahora }), primero: primeroDe(n), dominio: n.dominio_elegido || '', gratisHasta: tocaMesGratis(n) ? fechaLarga(finRegalo(mesFijo(cal), ahora)) : '',
    enlaces: [[`/calendario/${cal.token}`, 'Ver mis publicaciones'], [`${sitio}/r/${n.folio}/dominio`, n.dominio_elegido ? 'Cambiar de dominio' : 'Elegir mi dominio'], [`${sitio}/p/${n.folio}?elegir=1`, 'Cambiar de página']] };
}
/** El precio que vio viaja en la liga de pago; el mensual no cambia de un día a otro. */
const conPrecio = (plan) => (plan.meses > 1 ? `?t=${plan.total}` : '');
/** A dónde regresa si no paga. */
export const volverDe = (n, cal) => `/calendario/${cal.token}${enRecorrido(n) ? '/plan' : '#planes'}`;

/* ---------------- Cobro ---------------- */
/** Plan de un solo pago (3 meses o 1 año): Stripe cobra hoy; su tiempo empieza al terminar el mes de regalo. */
export function cuerpoPago(n, cal, plan, { ahora = new Date(), vence = null } = {}) {
  const metadata = { negocio_id: String(n.id), folio: n.folio, plan: plan.red ? 'mes' : plan.clave, meses: String(plan.meses), calendario: cal.token, frecuencia: 'diario', redes: plan.red ? '1' : '2', ...(plan.red ? { red: plan.red } : {}), mensual: String(plan.al_mes), dominio: n.dominio_elegido || '' };
  return {
    mode: 'payment', locale: 'es-419', client_reference_id: `pro_${n.id}`, expires_at: Math.floor((vence || ahora.getTime() + 23 * 3600e3) / 1000),
    // El precio del día se paga ese día: una ficha de OXXO o una transferencia se pagan días después y Stripe ya no deja cerrarlas.
    ...(vence ? { payment_method_types: ['card'] } : {}),
    line_items: [{ quantity: 1, price_data: { currency: 'mxn', unit_amount: plan.total * 100, product_data: { name: `Publicaciones en tus redes: ${plan.nombre}`,
      description: `${n.nombre}: una publicación diaria en Facebook e Instagram durante ${plan.nombre.toLowerCase()}, después de tu mes de regalo. Un solo pago, no se renueva solo. Incluye tu página web mientras dure tu plan.`.slice(0, 500) } } }],
    metadata, payment_intent_data: { metadata, description: `Publicaciones ${plan.nombre} · ${n.nombre}`.slice(0, 300) },
    success_url: `${urlDe(cal.token)}/listo`, cancel_url: `${config.urlClientes}${volverDe(n, cal)}`,
  };
}
/**
 * Cuándo termina el mes de regalo. Si el mes de su calendario todavía no empieza (paga el 23 de diciembre su enero), termina
 * con ese mes: si no, se le cobraría antes de haber recibido el mes completo. Si ya empezó, 30 días desde que paga.
 */
export function finRegalo(mes, desde = new Date()) {
  const [a, m] = String(mes || '').split('-').map(Number), d = new Date(desde);
  return a && Date.UTC(a, m - 1, 1) + MERIDA_MS > d.getTime() ? new Date(Date.UTC(a, m, 1) + MERIDA_MS + 12 * 3600e3) : new Date(d.getTime() + DIAS_REGALO * DIA);
}
/** Hasta cuándo tiene publicaciones: el mes de regalo y luego los meses que pagó. */
export function planHasta(plan, desde = new Date(), mes = null) {
  const d = finRegalo(mes, desde);
  d.setUTCMonth(d.getUTCMonth() + plan.meses);
  return d;
}

/**
 * Abre el pago de un plan. → { url } | { aviso: [título, texto] }
 * visto: el precio que tenía en la página; si ya no es, regresa a los planes a ver el que es. desde: en vez del día del negocio (para comprobar, con anotar false).
 */
export async function pagar(cal, clave, { crear = null, ahora = new Date(), anotar = true, visto = null, desde = undefined } = {}) {
  const x = await contexto(cal);
  if (!x || !planDe(clave)) return null;
  if (x.pagado) return { url: `/calendario/${cal.token}/listo` };
  if (!x.cobra) return { aviso: ['Esta liga todavía no está disponible', 'No se hizo ningún cargo. Contéstanos por WhatsApp y te ayudamos.'] };
  if (anotar && !x.n.planes_desde) await empezarDia(x.n, ahora);
  const o = desde === undefined ? ofertaDe(x.n, { ahora }) : oferta({ desde, ahora }), plan = o.planDe(clave);
  if (anotar && !coincide(plan, visto)) return { url: recarga(volverDe(x.n, cal), ahora) };
  if (x.prueba) return { url: `/calendario/${cal.token}/pago-prueba/${plan.clave}${conPrecio(plan)}` };
  crear ||= (await import('../dominio/stripe.js')).crearSesion;
  const hora = new Date(Math.floor(ahora / 36e5) * 36e5); // la misma hora: tocar dos veces abre el mismo pago
  let s;
  if (plan.meses === 1) s = await (await import('../prospectos/vendedora.js')).crearPago(x.n, 'diario', { crear, ahora: hora, ...(plan.red ? { redes: 1, red: plan.red } : {}), primer: finRegalo(mesFijo(cal), hora), exito: `${urlDe(cal.token)}/listo`, cancelar: `${config.urlClientes}${volverDe(x.n, cal)}` });
  else {
    // Con descuento, la liga se acaba con el día (ligas_del_dia.js).
    const cuerpo = cuerpoPago(x.n, cal, plan, { ahora: hora, vence: o.dia ? venceEn(o.hasta, { hora, reloj: ahora }) : null });
    s = await crear(cuerpo, `mes-${crypto.createHash('sha256').update(JSON.stringify(cuerpo)).digest('hex').slice(0, 40)}`);
  }
  if (!anotar) return { url: s.url, sesion: s.id };
  // Si no se puede apuntar, no se entrega. No se cierra: al tocar otra vez Stripe da la misma liga, y tiene que servir.
  if (o.dia && plan.meses > 1) await apuntar(s.id, x.n.id, o.hasta);
  await (await import('../prospectos/suscripcion_prospecto.js')).migrarSuscripcion();
  await pdb.actualizar(x.n.id, { ...guardaPlan(plan), pago_estado: 'liga_enviada', pago_sesion: s.id });
  return { url: s.url };
}

/** Evento como el que manda Stripe, para el negocio de prueba. livemode false: no compra dominio ni publica. */
export function eventoPrueba(n, cal, plan, ahora = new Date()) {
  return { id: `evt_prueba_${crypto.randomBytes(6).toString('hex')}`, type: 'checkout.session.completed', livemode: false, created: Math.floor(ahora / 1000),
    data: { object: { id: `cs_prueba_${crypto.randomBytes(6).toString('hex')}`, object: 'checkout.session', client_reference_id: `pro_${n.id}`, currency: 'mxn', amount_total: plan.total * 100, payment_status: 'paid', subscription: null,
      metadata: { ...cuerpoPago(n, cal, plan).metadata, mes_gratis: '0' } } } };
}
export async function pagarPrueba(cal, clave, { ahora = new Date(), visto = null } = {}) {
  const x = await contexto(cal), plan = x && ofertaDe(x.n, { ahora }).planDe(clave);
  if (!x?.prueba || !plan) return null;
  // Como Stripe: la liga del día anterior ya no cobra.
  if (!x.pagado && !coincide(plan, visto)) return { url: recarga(volverDe(x.n, cal), ahora) };
  if (!x.pagado) {
    await pdb.actualizar(x.n.id, guardaPlan(plan));
    await (await import('../prospectos/vendedora.js')).procesarPagoProspecto(eventoPrueba(x.n, cal, plan, ahora), { avisar: null });
  }
  return { url: `/calendario/${cal.token}/listo` };
}

/** Solo en el negocio de prueba. a: 'manana' (como si ya hubiera pasado la medianoche) u 'hoy' (como si los viera por primera vez). */
export async function moverDia(cal, a, { ahora = new Date() } = {}) {
  const x = await contexto(cal);
  if (!x?.prueba) return null;
  if (!x.pagado) await pdb.actualizar(x.n.id, { planes_desde: a === 'manana' ? new Date(+ahora - DIA) : null });
  return { url: recarga(volverDe(x.n, cal), ahora) };
}

/** Pago confirmado (lo llama vendedora.procesarPagoProspecto): guarda el plan y hasta cuándo llega. */
export async function alPagar(n, ses = {}, { ahora = new Date() } = {}) {
  await migrarVenta();
  // Manda lo que dice el pago, no lo último que tocó: pudo abrir uno de $300, luego el de $600, y pagar el primero.
  const md = ses.metadata || {}, suya = md.redes === '1' ? planDe(`una_${md.red}`) : null;
  const plan = suya || planDe(md.plan) || PLANES[0], unico = plan.meses > 1;
  const m = await mesDe(n);
  const hasta = unico ? planHasta(plan, ahora, mesFijo(m)) : null;
  await pdb.actualizar(n.id, { plan_clave: unico ? plan.clave : 'mes', plan_hasta: hasta, ...(md.redes ? { redes_pago: Number(md.redes) || 2, red_pago: suya?.red || null } : {}) });
  await alContratar(n, { ahora }).catch((e) => console.error('[mes] fechas', n.folio, e.message));
  await pdb.q(`UPDATE prospeccion.meses SET pagado_en=coalesce(pagado_en, now()), plan=$2, plan_en=coalesce(plan_en, now()) WHERE id=(SELECT id FROM prospeccion.meses WHERE negocio_id=$1 AND calendario IS NOT NULL ORDER BY mes DESC LIMIT 1)`, [n.id, plan.clave]);
  await (await import('./fechas_mes.js')).sumarLocales({ ...n, pago_estado: 'pagado' }, { ahora }).catch((e) => console.error('[mes] fechas locales', n.folio, e.message));
  return { plan, unico, hasta };
}
export const ligaListo = async (n) => { const m = await mesDe(n).catch(() => null); return m?.calendario ? `${urlDe(m.calendario)}/listo` : null; };

/* ---------------- Mensajes solos (apagados) ---------------- */
// 23-dic-2026: estas dos plantillas ya están en Meta con la oferta anterior ("el primer mes va de regalo" en los tres planes). Hoy
// mes a mes se paga desde el primer día, y 3 meses y 1 año tienen otro precio (precio_del_dia.js), así que no se usan (vieja) hasta que haya otras con la
// oferta vigente, aprobadas por Meta. Su texto se queda como está en Meta: cambiarlo aquí no lo cambia allá.
const cuerpoPub = 'Hola, equipo de {{1}}. Además de su página, les preparamos sus publicaciones de {{2}}, una por día, hechas con las fotos de su negocio. Ya las pueden ver en su calendario: {{3}} El primer mes va de regalo. ¿Cuál les gusta más?';
const cuerpoPla = 'Hola, equipo de {{1}}. ¿Qué les parecieron sus publicaciones de {{2}}? El primer mes va de regalo. Para seguir publicando todos los días en Facebook e Instagram hay tres planes: mes a mes por $600, 3 meses por $1,440 y 1 año por $3,600, que son 5 pesos por publicación. Aquí eligen el suyo: {{3}} Con gusto resolvemos sus dudas.';
const ej = [['Café Luna', 'enero', 'https://websites.timewins.ai/calendario/ejemplo']];
const plantilla = (nombre, cuerpo) => ({ nombre, vieja: true, categoria: 'MARKETING', cuerpo, componentes: [{ type: 'BODY', text: cuerpo, example: { body_text: ej } }, { type: 'FOOTER', text: 'Si no le interesa, responda BAJA.' }] });
export const PLANTILLA_PUBLICACIONES = plantilla('publicaciones_del_mes', cuerpoPub);
export const PLANTILLA_PLANES = plantilla('planes_publicaciones', cuerpoPla);

const BASE_SQL = (prueba = false) => `SELECT n.*, m.id AS mes_id, m.mes, m.calendario, m.flotante, m.inicio, m.pagado_en, v.destino, (SELECT count(*) FROM jsonb_array_elements(m.publicaciones) p WHERE p->>'estado'='lista') AS listas
  FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id = m.negocio_id
  JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal='whatsapp' AND v.paso=0 AND v.estado IN ('manual','enviado')
  WHERE NOT n.baja AND ${prueba ? 'n.prueba' : 'NOT n.prueba AND NOT coalesce(n.wa_humano, false)'} AND coalesce(n.pago_estado,'') NOT IN ('pagado','baja') AND m.estado='listo' AND m.calendario IS NOT NULL AND (n.prueba OR m.revisado_en IS NOT NULL OR m.enviado_en IS NOT NULL)`;
/** Les toca su calendario: aprobaron sus propuestas y se las mandaron antes de hoy (hora de Mérida). */
export async function tocaPublicaciones({ ahora = new Date(), limite = TOPE_DIA } = {}) {
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  const hoy0 = new Date(Date.parse(`${diaLocal(ahora)}T00:00:00Z`) + MERIDA_MS);
  return (await pdb.q(`${BASE_SQL()} AND m.enviado_en IS NULL AND coalesce(m.enviado_por,'') <> 'error' AND n.propuestas_aprobadas_en < $1 AND v.creado < $1 AND m.listo_en < $2 ORDER BY v.creado LIMIT $3`, [hoy0, ahora, limite])).rows;
}
/** Les tocan los planes: abrieron su calendario, llevan PAUSA_MIN sin moverse y no han elegido. */
export async function tocaPlanes({ ahora = new Date(), limite = TOPE_DIA } = {}) {
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  return (await pdb.q(`${BASE_SQL()} AND m.enviado_en IS NOT NULL AND m.abierto_en IS NOT NULL AND m.planes_en IS NULL AND coalesce(m.planes_por,'') <> 'error' AND m.plan IS NULL AND m.visto_en < $1 AND m.visto_en > $2 ORDER BY m.visto_en LIMIT $3`,
    [new Date(ahora - PAUSA_MIN * 60e3), new Date(ahora - 3 * DIA), limite])).rows;
}
const horaLocal = (d) => new Date(new Date(d).getTime() - MERIDA_MS).getUTCHours();

/** Pasada de los mensajes solos. Con los interruptores apagados no hace nada. */
export async function pasadaMensajes({ ahora = new Date(), prendido = encendido, solo = null, texto = null, plantillaDe = null, aprobada = null } = {}) {
  const h = horaLocal(ahora), r = { publicaciones: [], planes: [] };
  if (!solo && (h < HORA_MANANA || h >= HORA_FIN)) return r;
  const W = await import('../prospectos/whatsapp.js'), Y = await import('../prospectos/ycloud_config.js');
  texto ||= W.enviarTexto; plantillaDe ||= W.enviarPlantilla; aprobada ||= Y.plantillaExtraAprobada;
  const mandar = async (que, fila, def, t) => {
    const campo = que === 'planes' ? 'planes' : 'enviado';
    const abierta = fila.ultimo_entrante && ahora - new Date(fila.ultimo_entrante) < 23 * 3600e3;
    if (!abierta && def.vieja) { r.motivo = 'El mensaje aprobado por Meta trae la oferta anterior. Ábrele WhatsApp con el botón y mándalo a mano.'; return console.log(`[mes] ${que} ${fila.folio}: la plantilla ${def.nombre} trae la oferta anterior`); }
    if (!abierta && !aprobada(def.nombre)) r.motivo = `Contéstale primero cualquier cosa al mensaje de las propuestas: WhatsApp solo deja escribir libre a quien escribió en las últimas 24 horas.`;
    if (!abierta && !aprobada(def.nombre)) return console.log(`[mes] ${que} ${fila.folio}: la plantilla ${def.nombre} no está aprobada por Meta`);
    // Se aparta antes de mandar: dos pasadas a la vez no mandan dos.
    const mio = (await pdb.q(`UPDATE prospeccion.meses SET ${campo}_en=now(), ${campo}_por='solo' WHERE id=$1 AND ${campo}_en IS NULL RETURNING id`, [fila.mes_id])).rows[0];
    if (!mio) return;
    try {
      if (abierta) await texto(fila, t);
      else await plantillaDe(fila.id, fila.destino, def.nombre, [fila.nombre, cualMes(fila), urlDe(fila.calendario)], t);
      r[que].push(fila.folio);
    } catch (e) {
      // No se reintenta solo (pudo haber salido): en Negocios se ve que falta y se manda a mano.
      console.error('[mes] mensaje', que, fila.folio, e.message);
      await pdb.q(`UPDATE prospeccion.meses SET ${campo}_en=NULL, ${campo}_por='error' WHERE id=$1`, [fila.mes_id]);
    }
  };
  if (solo) {
    const f = (await pdb.q(`${BASE_SQL(true)} AND n.id=$1 AND ${solo.que === 'planes' ? 'm.abierto_en IS NOT NULL AND m.planes_en IS NULL' : 'm.enviado_en IS NULL'} ORDER BY m.mes DESC LIMIT 1`, [solo.id])).rows[0];
    if (f) await (solo.que === 'planes' ? mandar('planes', f, PLANTILLA_PLANES, textoPlanes(f, f)) : mandar('publicaciones', f, PLANTILLA_PUBLICACIONES, textoPublicaciones(f, f)));
    return r;
  }
  if (await prendido('mes')) for (const f of await tocaPublicaciones({ ahora })) await mandar('publicaciones', f, PLANTILLA_PUBLICACIONES, textoPublicaciones(f, f));
  if (await prendido('planes')) for (const f of await tocaPlanes({ ahora })) await mandar('planes', f, PLANTILLA_PLANES, textoPlanes(f, f));
  return r;
}

/* ---------------- Después de pagar ---------------- */
export const fechaLarga = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long', year: 'numeric' });
const conectadas = (n) => (Array.isArray(n.redes_conectadas) ? n.redes_conectadas : []).filter((c) => c.estado === 'activa' && ['facebook', 'instagram'].includes(c.red));

/** plan_hasta es el instante en que termina; lo que se le dice es el último día con publicación. */
export const ultimoDia = (hasta) => new Date(new Date(hasta) - 864e5);

/** Lo que ve en /listo: su plan y los pasos que siguen, cada uno con su avance. */
export async function pasos(cal, x) {
  const { n } = x, plan = planDe(n.plan_clave), dec = Object.values(cal.decisiones || {}), total = cal.publicaciones.length;
  const ap = dec.filter((d) => d.estado === 'aprobada').length, salio = dec.filter((d) => d.publicada_en).length, faltan = total - dec.filter((d) => d.estado).length;
  const red = redUnica(n), X = NOMBRE_RED[red], todas = conectadas(n), redes = red ? todas.filter((c) => c.red === red) : todas, { DOMINIOS } = await import('../prospectos/correos.js');
  const nombres = redes.map((c) => `${c.red === 'instagram' ? 'Instagram' : 'Facebook'} ${c.usuario || c.nombre || ''}`.trim()).join(' y ').replace(' y Insta', ' e Insta');
  const falta = [!n.opcion_elegida && 'cuál de tus propuestas quieres', !n.dominio_elegido && 'cómo quieres que se llame tu dirección en internet'].filter(Boolean);
  return {
    pagado: x.pagado, prueba: x.prueba, simular: x.prueba && redes.length > 0 && ap > salio, titulo: 'Tu plan quedó activo', aviso: redes.length ? null : avisoConectar(cal, red ? { cuentas: `tu ${X}` } : {}),
    detalle: n.plan_hasta ? `${plan?.nombre || 'Tu plan'}: tienes publicaciones todos los días hasta el ${fechaLarga(ultimoDia(n.plan_hasta))}, con tu mes de regalo incluido.` : n.mes_gratis_hasta ? `Hoy no se te cobró nada. Tu primer cobro es el ${fechaLarga(n.mes_gratis_hasta)}.` : plan?.clave === 'mes' ? `Mes a mes: tu primer mes está pagado. Después son ${peso(mensualDe(n.frecuencia, n.redes_pago))} cada mes, en la misma fecha.${red ? ` Publicamos en tu ${X}.` : ''} Cancelas cuando quieras.` : 'Tus publicaciones están pagadas.',
    pasos: [
      { titulo: redes.length ? (red ? `Tu ${X} está conectado` : 'Tus redes están conectadas') : red ? `Conecta tu ${X}` : 'Conecta tu Facebook y tu Instagram', hecho: redes.length > 0, detalle: redes.length ? nombres : red && todas.length ? `Ya conectaste tu ${NOMBRE_RED[todas[0].red]}, pero tu plan es de ${X}. Vuelve a abrir la página de los pasos y agrega tu ${X}.` : red ? `Te abrimos una página con los pasos, uno por uno. Los haces desde tu Facebook y nunca nos das tu contraseña. Aunque ahí conectes las dos, solo publicamos en tu ${X}.` : 'Te abrimos una página con los pasos, uno por uno. Los haces desde tu Facebook y nunca nos das tu contraseña.', liga: redes.length ? '' : `/calendario/${cal.token}/redes`, boton: red ? `Conectar mi ${X}` : 'Conectar mis redes' },
      { titulo: 'Aprueba tus publicaciones', hecho: faltan === 0, detalle: `${ap} de ${total} aprobadas${salio ? `, ${salio} ya ${salio === 1 ? 'salió' : 'salieron'}` : ''}. Solo sale lo que tú apruebas, una por día.`, liga: `/calendario/${cal.token}`, boton: faltan ? 'Ver y aprobar' : 'Ver mi calendario' },
      { titulo: falta.length ? 'Tu página web' : 'Tu página web va en camino', hecho: !falta.length, detalle: falta.length ? `Contéstanos por WhatsApp ${falta.join(' y ')}.` : `Se publica en ${n.dominio_elegido}. Te avisamos por WhatsApp cuando esté en línea.`, liga: falta.length && !n.opcion_elegida ? `https://${DOMINIOS()[0]}/p/${n.folio}` : '', boton: 'Ver mis propuestas' },
    ],
  };
}

export async function ligaRedesDe(cal, { ligar = null } = {}) {
  const x = await contexto(cal);
  if (!x) return null;
  if (!x.pagado) return { aviso: ['Todavía no', 'Tus redes se conectan cuando tu plan esté activo.'] };
  if (x.prueba) {
    await (await import('../prospectos/bienvenida.js')).migrarBienvenida();
    await pdb.q(`UPDATE prospeccion.negocios SET redes_conectadas=$2, redes_conectadas_en=now() WHERE id=$1`, [x.n.id, JSON.stringify([{ red: 'facebook', nombre: 'página de prueba', estado: 'activa' }, { red: 'instagram', usuario: '@cuenta_de_prueba', estado: 'activa' }])]);
    return { url: `/calendario/${cal.token}/listo` };
  }
  const r = await (ligar || (await import('../prospectos/bienvenida.js')).ligaRedes)(x.n);
  return r?.url ? { url: r.url } : { aviso: ['No pudimos abrir la conexión', 'Contéstanos por WhatsApp y te ayudamos a conectar tus redes.'] };
}

/** El cliente pidió un cambio: se le avisa al equipo (el de prueba no avisa a nadie). */
export async function alPedirCambio(cal, x, d, { avisar = null } = {}) {
  if (!x?.n || x.prueba) return null;
  avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
  return avisar(x.n, [`✏️ *${x.n.nombre}* pidió un cambio en su publicación ${cualDia(cal, Number(d.dia))}: ${String(d.nota).slice(0, 600)}`, `Se corrige en su calendario: ${urlDe(cal.token)}`]);
}

/** Solo el negocio de prueba: hace como que hoy tocó publicar. */
export async function simularDia(cal, deps = {}) {
  const x = await contexto(cal);
  if (!x?.prueba) return null;
  await (await import('./publicar.js')).publicarUna(x.n, { ...deps, prueba: true });
  return { url: `/calendario/${cal.token}/listo` };
}
