// Precios de los planes de publicación (30-dic-2026, Sebastián por voz, "Sí, súbelo."): 1 año y 3 meses tienen descuento solo el día en que el
// negocio ve los planes por primera vez, hasta las 11:59 PM; al otro día cuestan lo normal. "El límite es de verdad: volver a abrir la liga no
// lo reinicia", y Stripe cobra lo mismo que muestra la página.
//   ese día:  1 año $4,320 (40% menos) · 3 meses $1,350 (25% menos)      después: 1 año $7,200 · 3 meses $1,800
//   siempre:  mes a mes $600 · una sola red $300
// - Cuándo empezó su día: prospeccion.negocios.planes_desde (uno por negocio, aunque tenga otro mes u otro calendario); en un calendario que no es
//   de un prospecto, calendarios.planes_vistos. Lo pone el negocio al ver los planes, nunca el equipo (calendario/index.js, anotar).
// - Las 11:59 PM son de Mérida (UTC−6, sin horario de verano).
// - Las ligas de Stripe con descuento se cierran a la medianoche: mes/ligas_del_dia.js.
// Precio base: $10 por publicación por red, 30 al mes en 2 redes = $600. 3 meses y 1 año traen además el primer mes de regalo (4 y 13 meses).
import { NOMBRE_RED, PRECIO_PUBLICACION, REDES_BASE, mensualDe, peso } from '../prospectos/oferta.js';

/** Al centavo si la división da exacta (1,350 / 4 = 337.50); si no, al peso (4,320 / 13 = 332). */
const cadaUno = (total, n) => { const c = (total * 100) / n; return Number.isInteger(c) ? c / 100 : Math.round(total / n); };
function plan(clave, nombre, meses, descuento, redes = REDES_BASE) {
  const mes = mensualDe('diario', redes);
  const normal = mes * meses;
  const total = Math.round(normal * (1 - descuento));
  // con_regalo: lo que recibe de verdad contando el mes de regalo, y lo que ahorra contra pagar esos mismos meses uno por uno.
  const n = meses + (meses > 1 ? 1 : 0);
  return { clave, nombre, meses, descuento, total, normal, al_mes: cadaUno(total, meses), ahorro: normal - total, por_publicacion: cadaUno(total * PRECIO_PUBLICACION, normal),
    con_regalo: { meses: n, al_mes: cadaUno(total, n), ahorro: mes * n - total } };
}
/** El que sale más barato por mes. Con el precio normal 1 año ya no es ese, así que ahí no se dice. */
const conviene = (l) => l.map((p) => (p.clave === 'anio' && l.every((o) => o === p || o.con_regalo.al_mes > p.con_regalo.al_mes) ? { ...p, conviene: true } : p));
/** Con el descuento de su primer día. `normal` es lo que cuesta después. */
export const PLANES = conviene([plan('mes', 'Mes a mes', 1, 0), plan('trimestre', '3 meses', 3, 0.25), plan('anio', '1 año', 12, 0.4)]);
/** Desde el día siguiente. */
export const PLANES_NORMALES = conviene([plan('mes', 'Mes a mes', 1, 0), plan('trimestre', '3 meses', 3, 0), plan('anio', '1 año', 12, 0)]);
/** La segunda opción (28-dic-2026): mes a mes en una sola red, $300. Va aparte para que nadie la enseñe junto a los tres planes. */
export const UNA_RED = Object.keys(NOMBRE_RED).map((red) => ({ ...plan(`una_${red}`, `Una sola red, ${NOMBRE_RED[red]}`, 1, 0, 1), red }));
/** Qué plan es (nombre, meses, red). El precio depende del día: para cobrar o enseñar un monto, oferta().planDe(). */
export const planDe = (clave) => [...PLANES, ...UNA_RED].find((p) => p.clave === clave) || null;

const MERIDA_MS = 6 * 3600e3, DIA = 86400e3;
/** La medianoche con la que termina ese día en Mérida. Antes de ella son, a más tardar, las 11:59 PM. */
export const finDelDia = (desde) => new Date((Math.floor((new Date(desde).getTime() - MERIDA_MS) / DIA) + 1) * DIA + MERIDA_MS);
/** "30 de diciembre", en Mérida. */
export const diaDicho = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long' });

/**
 * Los precios que le tocan ahora. desde: cuándo vio los planes por primera vez; null si todavía no (su día empezaría hoy).
 * → { dia: ¿tiene descuento?, desde, hasta: cuándo se acaba, resta: ms que faltan, planes, planDe(clave) }
 */
export function oferta({ desde = null, ahora = new Date() } = {}) {
  const hasta = finDelDia(desde || ahora), resta = Math.max(0, hasta - new Date(ahora)), dia = resta > 0, planes = dia ? PLANES : PLANES_NORMALES;
  return { dia, desde: desde ? new Date(desde) : null, hasta, resta, planes, planDe: (clave) => [...planes, ...UNA_RED].find((p) => p.clave === clave) || null };
}
/** ¿Lo que vio en la página es lo que se le cobraría? El mensual no cambia de un día a otro; de los demás, sin saber qué vio (una página de antes), no. */
export const coincide = (p, visto) => p.meses === 1 || Number(visto) === p.total;

/* ---------------- Cómo se dice ---------------- */
const normales = () => { const [, tri, anio] = PLANES; return { anio: peso(anio.normal), tri: peso(tri.normal) }; };
/** En la página, de tú: { fuerte, resto }. */
export function limiteEnPagina(o) {
  const n = normales();
  return o.dia ? { fuerte: 'Precio de hoy, hasta las 11:59 PM', resto: ` (hora de Mérida). Mañana, 1 año cuesta ${n.anio} y 3 meses ${n.tri}.` }
    : { fuerte: '', resto: `El descuento de 1 año y 3 meses fue solo por el día en que viste los planes${o.desde ? `, el ${diaDicho(o.desde)}` : ''}. Estos son sus precios normales.` };
}
/** En un mensaje de WhatsApp al negocio, de ustedes. Se lee cuando se lee: por eso lleva la fecha. '' si ya no hay descuento. */
export function limiteEnMensaje(o) {
  if (!o.dia) return '';
  const n = normales();
  return `${o.desde ? `Los precios de 1 año y 3 meses son solo por hoy, ${diaDicho(o.desde)}, hasta las 11:59 PM (hora de Mérida)` : 'Los precios de 1 año y 3 meses son solo por el día en que abran los planes, hasta las 11:59 PM (hora de Mérida)'}. Después cuestan ${n.anio} y ${n.tri}.`;
}
/** Para el ESTADO de Ari (prospectos/vendedora.js). gratisHasta: a quien se le prometió el mes gratis, la fecha de su primer cobro si activa mes a mes hoy. */
export function paraAri(o, { gratisHasta = '' } = {}) {
  const n = normales();
  return {
    planes: [...o.planes].reverse().map((p) => (p.meses === 1 && gratisHasta ? `${p.nombre}: hoy no paga nada; su primer cobro es el ${gratisHasta} y desde ahí ${peso(p.total)} cada mes`
      : p.meses === 1 ? `${p.nombre}: ${peso(p.total)} hoy por publicar su primer mes y ${peso(p.total)} cada mes, sin mes de regalo`
      : `${p.nombre}: ${peso(p.total)} en un solo pago hoy, con el primer mes de regalo (son ${p.con_regalo.meses} meses a ${peso(p.con_regalo.al_mes)} cada uno y ahorra ${peso(p.con_regalo.ahorro)} contra pagar mes a mes)${p.conviene ? '. Es el que más conviene' : ''}`)),
    limite_de_precio: !o.dia ? `Ya terminó: el descuento de 1 año y 3 meses fue solo por el día en que vio los planes (${diaDicho(o.desde)}). Estos son los precios normales.`
      : `Los precios de 1 año y 3 meses son solo ${o.desde ? `por hoy, ${diaDicho(o.desde)}` : 'por el día en que abra los planes en su calendario'}, hasta las 11:59 PM hora de Mérida. Después cuestan ${n.anio} y ${n.tri}.`,
  };
}
