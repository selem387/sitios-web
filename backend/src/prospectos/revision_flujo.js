// Flujo de revisión de la operadora, el mismo en Telegram y en el chat web (15-dic-2026, Sebastián: "la conversación de
// Telegram está muy confusa: me sugeriste una sola liga… y ahora das varias; pides que se especifique propuesta y luego
// das botones que afectan a todas").
// Reglas del flujo:
// - Cada propuesta tiene un número fijo (su lugar en n.opciones). Ese número se usa en todos los mensajes, botones,
//   la página del equipo y el editor; nunca se vuelven a numerar las visibles 1, 2, 3.
// - Una sola liga, siempre la misma (16-dic-2026, Sebastián: "que solo aparezca una liga y esa liga te lleve a la página
//   donde está el chat a la izquierda, con la lista desplegable de las propuestas arriba y la vista previa auto
//   actualizable a la derecha"): el editor del equipo, websites.timewins.ai/editor/<folio>/<n>, abierto en la primera
//   propuesta que verá el negocio. Ni el sistema ni la IA ponen otra liga a las propuestas.
// - La lista la arma el sistema (resumen), no la IA, y sale cuando algo cambia.
// - Botones: una fila por propuesta ("Cambiar la 6", "Calificar la 6", "Descartar la 6") y abajo los del negocio entero.
import { DOMINIOS } from './correos.js';
import { ocultas, visibles } from './rutas.js';
import { puntajesDe } from './puntajes.js';

export const BOTON_WHATSAPP = 'Generar WhatsApp del negocio';
export const BOTON_OTRO = 'Revisar otro prospecto';
export const BOTON_MOSTRAR = 'Volver a mostrar una oculta';
export const BOTON_MAS = 'Generar más propuestas';

/** Origen del sitio del equipo (donde viven el chat de revisión y el editor): https://websites.timewins.ai */
export const origenEquipo = () => { try { return new URL(String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat')).origin; } catch { return 'https://websites.timewins.ai'; } };
/** Primera propuesta que ve el negocio (si todas están ocultas, la 1). */
export const primeraPropuesta = (n) => visibles(n)[0]?.i || 1;
/** LA liga de la revisión: el editor del equipo con chat, lista desplegable y vista previa. */
export const ligaEquipo = (n, i = primeraPropuesta(n)) => `${origenEquipo()}/editor/${n.folio}/${i}`;
/** Quita del texto de la IA cualquier liga a propuestas o al editor (la única liga la pone el sistema). → {texto, quito} */
export function sinLigasPropuestas(texto) {
  const re = /https?:\/\/[^\s)>\]]*\/(?:p|editor|w)\/[a-z0-9]{4,12}[^\s)>\]]*/gi;
  let quito = false;
  const out = [];
  for (const l of String(texto || '').split('\n')) {
    if (!re.test(l)) { re.lastIndex = 0; out.push(l); continue; }
    re.lastIndex = 0; quito = true;
    const sin = l.replace(re, '').replace(/[ \t]+$/, '');
    const resto = sin.replace(/[\s*_:·\-()[\]<>]+/g, '');
    // Si la liga iba sola en su renglón, el renglón anterior que la presentaba ("El enlace es:") queda vacío: se va
    // también (17-dic-2026: a Jessica le salió "El enlace al revisor de propuestas es:" sin nada).
    if (resto.length <= 25) { while (out.length && !out.at(-1).trim()) out.pop(); if (out.length && /:\s*\**\s*$/.test(out.at(-1))) out.pop(); continue; }
    // Renglón con texto y la liga al final ("El enlace es: <liga>"): sin la liga queda presentando nada.
    if (/:\s*\**\s*$/.test(sin)) continue;
    out.push(sin);
  }
  // Sin sus ligas, los renglones sueltos "Propuesta 3 · Bistró" de una lista copiada también sobran.
  const final = quito ? out.filter((l) => !/^\s*[-•*]*\s*\*?Propuesta\s+\d+\*?\s*[·:-][^.!?]{0,60}$/i.test(l)) : out;
  return { texto: final.join('\n').replace(/\n{3,}/g, '\n\n').trim(), quito };
}

/** Propuestas con su número fijo, nombre, puntaje y si está oculta, en orden de número. */
export function propuestasDe(n) {
  const oc = ocultas(n), p = puntajesDe(n);
  return (n.opciones || []).map((o, k) => ({ i: k + 1, nombre: o?.nombre || `Propuesta ${k + 1}`, puntaje: p.get(k + 1) ?? null, oculta: oc.has(k + 1) }));
}

/** "1 a 5" o "1, 3 y 8". */
export function rangoNumeros(nums) {
  const xs = [...nums].sort((a, b) => a - b);
  if (!xs.length) return '';
  if (xs.length > 2 && xs[xs.length - 1] - xs[0] === xs.length - 1) return `${xs[0]} a ${xs[xs.length - 1]}`;
  return xs.length === 1 ? String(xs[0]) : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** Lista de lo que verá el negocio, con números fijos, puntajes, ocultas y la liga única. Texto sin formato. */
export function textoResumen(n, { dom = DOMINIOS()[0], canal = 'telegram' } = {}) {
  const todas = propuestasDe(n);
  const vis = todas.filter((o) => !o.oculta);
  const oc = todas.filter((o) => o.oculta).map((o) => o.i);
  const lineas = vis.map((o) => `${o.i}. ${o.nombre}${o.puntaje != null ? ` · ${o.puntaje}/10` : ''}`);
  const orden = visibles(n).map((o) => o.i);
  const calificadas = vis.some((o) => o.puntaje != null);
  const como = canal === 'telegram'
    ? 'Los botones de cada fila actúan solo sobre la propuesta de ese número. Los de abajo, sobre todo el negocio. También puedes contestar este mensaje, por ejemplo "la ' + (vis[0]?.i || 1) + ': cambia el título".'
    : 'Dime el número y lo que quieres, por ejemplo "la ' + (vis[0]?.i || 1) + ': cambia el título", "descarta la ' + (vis[0]?.i || 1) + '" o "' + (vis[0]?.i || 1) + ': 8" para calificarla del 1 al 10.';
  return [
    `Ábrelas aquí (chat a la izquierda, lista de propuestas arriba y la vista a la derecha): ${ligaEquipo(n)}`,
    `El negocio verá ${vis.length === 1 ? 'esta' : `estas ${vis.length}`}:\n${lineas.join('\n') || '(ninguna)'}${oc.length ? `\nOcultas (el negocio no las ve): ${rangoNumeros(oc)}.` : ''}${calificadas && orden.length > 1 ? `\nEl negocio las verá en este orden: ${orden.join(', ')}.` : ''}`,
    como,
  ].join('\n\n');
}

/** Botones del panel: [{texto, dato}] por fila. `dato` es la acción, el que lo manda le pone el prefijo del negocio. */
export function filasPanel(n) {
  const todas = propuestasDe(n);
  const filas = todas.filter((o) => !o.oculta).map((o) => [
    { texto: `Cambiar la ${o.i}`, accion: 'c', i: o.i },
    { texto: `Calificar la ${o.i}`, accion: 'k', i: o.i },
    { texto: `Descartar la ${o.i}`, accion: 'd', i: o.i },
  ]);
  if (todas.some((o) => o.oculta)) filas.push([{ texto: BOTON_MOSTRAR, accion: 'o', i: 0 }]);
  filas.push([{ texto: BOTON_WHATSAPP, accion: 't', i: 0 }]);
  filas.push([{ texto: BOTON_OTRO, accion: 't', i: 0 }]);
  return filas;
}

/** Botones genéricos que mezclan una propuesta con todas: no se muestran (la IA a veces los pone). */
export const BOTON_AMBIGUO = /^(descartar|calificar|ocultar|mostrar|cambiar|editar)\s+(las\s+)?propuestas?$/i;

/** Limpia los botones que propone la IA: fuera los ambiguos; "Generar WhatsApp" dice que es del negocio. */
export function botonesClaros(botones) {
  const out = [];
  for (const b of Array.isArray(botones) ? botones : []) {
    let x = String(b || '').trim();
    if (!x || BOTON_AMBIGUO.test(x)) continue;
    if (/^generar\s+(el\s+)?whatsapp$/i.test(x)) x = BOTON_WHATSAPP;
    if (!out.includes(x)) out.push(x);
  }
  return out;
}
