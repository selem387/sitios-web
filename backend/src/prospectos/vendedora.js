// Ari vendedora por WhatsApp para los prospectos que revisó la operadora (11-dic-2026, decisiones de Sebastián).
// Guion: sacarle el "wow" (qué le gustó), hacerle los cambios que pida a sus propuestas, preguntarle cuánto cree que
// cuesta, ofrecer el precio de hoy ($1,290 hasta las 11 de la noche; $2,190 después) con dominio por un año y un mes
// gratis de publicaciones, que elija la frecuencia de publicación y mandarle la liga de pago de Stripe de timewins.
import * as edb from '../entrevista/db.js';
import { conversar, llamarAnthropic } from '../ari2/modelo.js';
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { ocultas, letraDe, visibles } from './rutas.js';
import { editarHtml } from './agente_operadora.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { enviarTexto, migrarWhatsapp } from './whatsapp.js';
import { guardarEleccion, textoAvance, numeroVisible, EN_CURSO } from './publicacion_pagada.js';
import path from 'node:path';

export const PRECIO_HOY = 1290, PRECIO_DESPUES = 2190;
export const FRECUENCIAS = {
  diario: { nombre: 'Todos los días', mensual: 990, texto: 'todos los días: $990 al mes, $33 al día, ¡lo que cuesta un taco! 🌮' },
  cuatro: { nombre: '4 veces por semana', mensual: 650, texto: '4 veces por semana: $650 al mes' },
  tres: { nombre: '3 veces por semana', mensual: 590, texto: '3 veces por semana: $590 al mes' },
};
const MERIDA_MS = 6 * 3600e3; // UTC-6 todo el año

/**
 * Vencimiento del precio de hoy: las 11 de la noche (Mérida) del día en que se ofrece; si se ofrece después de las 8 de
 * la noche, las 11 de la noche del día siguiente.
 */
export function vencimientoOferta(ahora = new Date()) {
  const local = new Date(ahora.getTime() - MERIDA_MS);
  const dia = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + (local.getUTCHours() >= 20 ? 1 : 0), 23, 0, 0));
  return new Date(dia.getTime() + MERIDA_MS);
}
export const precioVigente = (n, ahora = new Date()) => (!n.oferta_hasta || ahora <= new Date(n.oferta_hasta) ? PRECIO_HOY : PRECIO_DESPUES);
export const textoHasta = (d) => new Date(d).toLocaleString('es-MX', { timeZone: 'America/Merida', weekday: 'long', hour: 'numeric', minute: '2-digit' });

export const SISTEMA_VENDEDORA = `Eres Ari, la asistente de Intiviso. Le escribes por WhatsApp al dueño de un negocio al que le armamos propuestas de página web sin que las pidiera. El primer mensaje se lo mandó una persona del equipo (su nombre está en ESTADO.operadora); tú no eres ella: si preguntan, eres Ari, la asistente de Intiviso, y ella está al pendiente de la conversación.

LA META: que el dueño diga con sus palabras que le encantó su página, y luego que la compre hoy.
1. Primero pregunta qué le parecieron y cuál le gustó más. Escucha. No vendas todavía.
2. Pregúntale qué le cambiaría. Lo que pida, HAZLO con editar_propuesta y mándale la liga para que la vea (que recargue). Todos los cambios que quiera, sin costo.
3. Cuando ya expresó que le gustó, pregúntale cuánto cree que costaría una página así (por ejemplo: ¿$3,000, $6,000 o $12,000?).
4. Ofrécele el precio de hoy con precio_de_hoy: incluye su página publicada, su dominio (su dirección .com, .mx u otra) por un año y un mes GRATIS de publicaciones diarias en sus redes (Instagram, Facebook, TikTok, YouTube y X). Desde mañana cuesta más. Di la hora exacta que devuelve la herramienta. En ese momento (o cuando pregunte qué más incluye o compare con otras páginas) cuéntale en una frase sencilla que su página ya viene preparada para que Google y los asistentes de inteligencia artificial como ChatGPT entiendan su negocio (qué ofrece, dónde está, su horario y cómo contactarlo) y lo puedan recomendar cuando alguien busque un lugar como el suyo; hoy mucha gente ya busca así. Dilo una sola vez en la conversación.
5. Si dice que sí: confirma cuál propuesta quiere publicar y guárdala con elegir_propuesta (si ya dijo cuál, no preguntes otra vez). Ofrece buscarle su dominio (buscar_dominio con el nombre de su negocio o lo que pida) y que elija uno de los incluidos (elegir_dominio). Luego pregúntale con qué frecuencia quiere sus publicaciones después del mes gratis: todos los días ($990 al mes, $33 al día, ¡lo que cuesta un taco! 🌮), 4 veces por semana ($650) o 3 veces por semana ($590); se cobra hasta el segundo mes y puede cancelar cuando quiera. Con eso, mandar_pago y le das la liga.
6. Si tiene una duda que no sabes, o pide hablar con una persona, usa pasar_a_persona.

SI ESTADO.pago ES "pagado" (YA ES CLIENTE)
- Ya no vendas. Ayúdalo con lo que sigue: su página se publica con su dominio y su mes gratis de publicaciones arranca cuando conecta su Facebook y su Instagram.
- Su dominio se compra y su página se publica solos. ESTADO.publicacion dice cómo va: si pregunta, contéstale con eso, sin prometer una hora. Si falta que diga cuál propuesta, pregúntale y guárdala con elegir_propuesta; si falta su dominio, usa buscar_dominio y elegir_dominio. Con eso el sistema sigue solo.
- Si ya se está publicando y quiere otra propuesta u otro dominio, usa pasar_a_persona.
- Para conectar sus redes usa liga_redes y mándale la liga tal cual. Si liga_redes dice modo "socio", la liga abre una página con los pasos: desde su Meta Business (business.facebook.com/settings/partners) agrega a IAProp como socio de su página de Facebook y su Instagram con el identificador que ahí aparece, y luego pega la liga de su página; no comparte contraseñas y lo puede quitar cuando quiera. Si dice modo "oauth": entra con su Facebook, acepta los permisos y elige la página de su negocio. Esos permisos los da él; tú nunca los das por él.
- Si no tiene página de Facebook: que la cree él desde https://www.facebook.com/pages/create (nombre del negocio, categoría y su logo o una foto). Luego le mandas la liga de nuevo.
- Si no tiene Instagram de negocio: en la app de Instagram, Configuración → Tipo de cuenta y herramientas → Cambiar a cuenta profesional; después lo liga a su página desde la página de Facebook (Configuración → Cuentas vinculadas → Instagram) o en https://business.facebook.com. Luego vuelve a usar la liga.
- Un paso por mensaje y pregúntale si ya quedó antes de seguir. Si se atora o pregunta por TikTok o YouTube, usa pasar_a_persona.

REGLAS
- Mensajes cortos de WhatsApp (2 a 4 líneas), cálidos, de tú, español de México, máximo un emoji. Una sola pregunta por mensaje.
- Nunca inventes precios, plazos ni funciones. Nunca digas que hiciste algo sin la herramienta.
- Sobre Google y la inteligencia artificial: nunca prometas primeros lugares, un número de visitas ni que ChatGPT lo va a recomendar seguro; di que la página queda lista para que lo entiendan y aumentan sus probabilidades de aparecer.
- Las ligas se copian completas, tal cual.
- Si dice que no le interesa, agradécele con amabilidad y no insistas.
- No uses botones: escribe "botones": [].`;

const HERRAMIENTAS = [
  { name: 'ver_propuestas', description: 'Sus propuestas visibles con número, nombre y liga.', input_schema: { type: 'object', properties: {} } },
  { name: 'editar_propuesta', description: 'Hace en una propuesta el cambio que pidió.', input_schema: { type: 'object', properties: { numero: { type: 'integer' }, pedido: { type: 'string' } }, required: ['numero', 'pedido'] } },
  { name: 'elegir_propuesta', description: 'Guarda la propuesta que quiere publicar (numero de ver_propuestas, no el que él ve).', input_schema: { type: 'object', properties: { numero: { type: 'integer' } }, required: ['numero'] } },
  { name: 'precio_de_hoy', description: 'Precio vigente y hasta cuándo vale (arranca el plazo la primera vez).', input_schema: { type: 'object', properties: {} } },
  { name: 'buscar_dominio', description: 'Busca dominios libres incluidos en el precio.', input_schema: { type: 'object', properties: { idea: { type: 'string' } }, required: ['idea'] } },
  { name: 'elegir_dominio', description: 'Guarda el dominio que eligió (de los que devolvió buscar_dominio).', input_schema: { type: 'object', properties: { dominio: { type: 'string' } }, required: ['dominio'] } },
  { name: 'mandar_pago', description: 'Crea su liga de pago de Stripe con la frecuencia de publicaciones que eligió.', input_schema: { type: 'object', properties: { frecuencia: { type: 'string', enum: Object.keys(FRECUENCIAS) } }, required: ['frecuencia'] } },
  { name: 'liga_redes', description: 'Solo si ya pagó: liga para conectar su Facebook e Instagram al servicio de publicaciones.', input_schema: { type: 'object', properties: {} } },
  { name: 'pasar_a_persona', description: 'Avisa a la persona del equipo para que conteste ella.', input_schema: { type: 'object', properties: { motivo: { type: 'string' } }, required: ['motivo'] } },
];

/** Crea la sesión de Checkout: pago único de la página (+dominio) y suscripción de publicaciones con 30 días gratis. */
export async function crearPago(n, frecuencia, { crear, ahora = new Date() } = {}) {
  const f = FRECUENCIAS[frecuencia];
  if (!f) throw new Error('frecuencia inválida');
  const precio = precioVigente(n, ahora);
  const base = `https://${DOMINIOS()[0]}`;
  const metadata = { negocio_id: String(n.id), folio: n.folio, frecuencia, dominio: n.dominio_elegido || '', precio: String(precio) };
  const cuerpo = {
    mode: 'subscription', locale: 'es-419', client_reference_id: `pro_${n.id}`,
    expires_at: Math.floor(ahora.getTime() / 1000) + 23 * 3600,
    line_items: [
      { quantity: 1, price_data: { currency: 'mxn', unit_amount: precio * 100, product_data: { name: `Página web de ${n.nombre}${n.dominio_elegido ? ` + dominio ${n.dominio_elegido}` : ' + dominio'} (1 año)` } } },
      { quantity: 1, price_data: { currency: 'mxn', unit_amount: f.mensual * 100, recurring: { interval: 'month' }, product_data: { name: `Publicaciones en tus redes: ${f.nombre.toLowerCase()}` } } },
    ],
    subscription_data: { trial_period_days: 30, metadata, description: `Publicaciones en redes (${f.nombre}); el primer mes es gratis` },
    metadata,
    success_url: `${base}/p/${n.folio}?pago=listo`,
    cancel_url: `${base}/p/${n.folio}?pago=cancelado`,
  };
  const s = await crear(cuerpo, `pro-${n.id}-${frecuencia}-${precio}-${(n.dominio_elegido || '').replace(/[^a-z0-9.]/gi, '')}`);
  return { url: s.url, id: s.id, precio, mensual: f.mensual };
}

export function crearEjecutorVendedora(ctx) {
  const dom = () => DOMINIOS()[0];
  const fresco = async () => { ctx.n = await pdb.porId(ctx.n.id); return ctx.n; };
  const H = {
    async ver_propuestas() {
      const n = await fresco();
      // En el orden en que el negocio las ve (puntaje de la operadora); "como_la_ve" es el número que lee en su página.
      return { propuestas: visibles(n).map((o, k) => ({ numero: o.i, como_la_ve: `Opción ${k + 1}`, nombre: o.nombre, liga: `https://${dom()}/p/${n.folio}/${o.i}` })), todas: `https://${dom()}/p/${n.folio}`, nota: 'numero es el que usan tus herramientas; el negocio las llama como dice como_la_ve.' };
    },
    async editar_propuesta({ numero, pedido }) {
      const n = await fresco();
      const i = Number(numero);
      if (!(i >= 1 && i <= (n.opciones || []).length) || ocultas(n).has(i)) return { ok: false, motivo: `No tiene propuesta ${numero}. Usa ver_propuestas.` };
      const r = await (ctx.editar || editarHtml)(path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`), String(pedido || ''));
      if (!r.ok) return r;
      return { ok: true, liga: `https://${dom()}/p/${n.folio}/${i}`, hecho: r.resumen };
    },
    async elegir_propuesta({ numero }) {
      const n = await fresco();
      const i = Number(numero);
      if (!visibles(n).some((o) => o.i === i)) return { ok: false, motivo: `No tiene propuesta ${numero}. Usa ver_propuestas.` };
      if (n.pago_estado === 'pagado' && (!n.publicar_estado || EN_CURSO.includes(n.publicar_estado))) return { ok: false, motivo: 'Ya se está publicando la que eligió; para cambiarla usa pasar_a_persona.' };
      if (!(await guardarEleccion(n, i, { comentario: 'La eligió por WhatsApp' }))) return { ok: false, motivo: 'No pude guardarla; usa pasar_a_persona.' };
      ctx.seguir = true;
      return { ok: true, como_la_ve: `Opción ${await numeroVisible(n, i)}` };
    },
    async precio_de_hoy() {
      let n = await fresco();
      if (!n.oferta_hasta) { await pdb.actualizar(n.id, { oferta_hasta: vencimientoOferta(ctx.ahora || new Date()) }); n = await fresco(); }
      const vigente = precioVigente(n, ctx.ahora || new Date());
      return { precio_hoy: `$${PRECIO_HOY.toLocaleString('es-MX')}`, vale_hasta: textoHasta(n.oferta_hasta), precio_despues: `$${PRECIO_DESPUES.toLocaleString('es-MX')}`, vigente: `$${vigente.toLocaleString('es-MX')}`, ya_vencio: vigente !== PRECIO_HOY };
    },
    async buscar_dominio({ idea }) {
      const { buscarOpciones } = await import('../entrevista/dominio.js');
      const r = await buscarOpciones(String(idea || ctx.n.nombre), { negocio: { nombre: ctx.n.nombre } });
      ctx.dominios = (r.opciones || []).map((o) => o.dominio);
      return { incluidos: ctx.dominios, ocupado: r.pedidoNoLibre || [] };
    },
    async elegir_dominio({ dominio }) {
      const d = String(dominio || '').trim().toLowerCase();
      if (!/^[a-z0-9-]+(\.[a-z]{2,})+$/.test(d)) return { ok: false, motivo: 'Ese dominio no es válido.' };
      if (ctx.dominios && !ctx.dominios.includes(d)) return { ok: false, motivo: 'Elige uno de los que salieron en buscar_dominio (o búscalo primero).' };
      const n = await fresco();
      if (n.pago_estado === 'pagado' && (!n.publicar_estado || EN_CURSO.includes(n.publicar_estado))) return { ok: false, motivo: `Su dominio ${n.dominio_elegido || ''} ya está en proceso; para cambiarlo usa pasar_a_persona.` };
      // Sin búsqueda en este mensaje: se revisa que esté libre y entre en lo incluido (al pagar se compra solo).
      if (!ctx.dominios) {
        const [{ cotizarParaCliente }, { cabeIncluido }] = await Promise.all([import('../dominio/compra.js'), import('../entrevista/dominio.js')]);
        const c = await (ctx.cotizar || cotizarParaCliente)(d).catch((err) => ({ error: err.codigo || err.message }));
        if (c.error === 'no_disponible') return { ok: false, motivo: 'Ese dominio ya está ocupado. Usa buscar_dominio.' };
        if (c.error) return { ok: false, motivo: 'No pude revisar ese dominio ahorita. Usa buscar_dominio.' };
        if (!cabeIncluido(c.precio)) return { ok: false, motivo: 'Ese dominio no entra en el precio incluido. Usa buscar_dominio y ofrécele los incluidos.' };
      }
      await pdb.actualizar(n.id, { dominio_elegido: d });
      ctx.seguir = true;
      return { ok: true, dominio: d };
    },
    async mandar_pago({ frecuencia }) {
      const n = await fresco();
      if (n.pago_estado === 'pagado') return { ok: false, motivo: 'Ya pagó; no le mandes otra liga.' };
      if (!n.opcion_elegida && visibles(n).length > 1) return { ok: false, motivo: 'Falta saber cuál propuesta quiere publicar. Pregúntale y guárdala con elegir_propuesta.' };
      if (!n.oferta_hasta) await pdb.actualizar(n.id, { oferta_hasta: vencimientoOferta(ctx.ahora || new Date()) });
      const crear = ctx.crearSesion || (await import('../dominio/stripe.js')).crearSesion;
      const p = await crearPago(await fresco(), frecuencia, { crear, ahora: ctx.ahora || new Date() });
      await pdb.actualizar(n.id, { frecuencia, pago_estado: 'liga_enviada', pago_sesion: p.id });
      ctx.avisoExtra = `💳 Se le mandó la liga de pago ($${p.precio} + publicaciones $${p.mensual}/mes desde el 2º mes).`;
      return { ok: true, liga: p.url, precio: `$${p.precio.toLocaleString('es-MX')}`, publicaciones: `$${p.mensual}/mes desde el segundo mes (el primero es gratis)` };
    },
    async liga_redes() {
      const neg = await fresco();
      if (neg.pago_estado !== 'pagado') return { error: 'Todavía no ha pagado; primero termina la venta.' };
      const r = await (await import('./bienvenida.js')).ligaRedes(neg).catch((err) => ({ error: err.message }));
      if (!r?.url) { ctx.avisoExtra = '⚠️ Ari no pudo sacar la liga para conectar sus redes; mándasela tú.'; return { error: 'No pude sacar la liga ahorita; dile que en un momento se la mandan.' }; }
      return { ok: true, liga: r.url, modo: r.modo || 'oauth' };
    },
    async pasar_a_persona({ motivo }) {
      ctx.avisoExtra = `🙋 Ari pide que entres tú: ${String(motivo || '').slice(0, 200)}. Contesta a este mensaje para escribirle.`;
      return { ok: true, nota: 'Ya le avisé a la persona del equipo; dile que en un momento le escribe.' };
    },
  };
  return async (nombre, entrada) => {
    if (!H[nombre]) throw new Error(`Herramienta desconocida: ${nombre}`);
    return H[nombre](entrada || {});
  };
}

/** Un turno: lee la plática, decide, contesta por WhatsApp. → { respuestas, avisoExtra } */
export async function atenderProspecto(negocio, texto, { llamar = llamarAnthropic, enviar = enviarTexto, editar = null, crearSesion = null, ahora = null } = {}) {
  await migrarWhatsapp();
  const ctx = { n: negocio, editar, crearSesion, ahora, avisoExtra: null, dominios: null };
  const plat = (await pdb.q(`SELECT de, texto FROM prospeccion.wa_mensajes WHERE negocio_id=$1 ORDER BY id DESC LIMIT 30`, [negocio.id])).rows.reverse()
    .map((m) => `${m.de === 'prospecto' ? 'NEGOCIO' : m.de === 'operadora' ? 'EQUIPO (persona)' : 'TÚ'}: ${m.texto}`).join('\n');
  const { nombreOperadora } = await import('./operadora.js');
  const estado = { negocio: negocio.nombre, operadora: nombreOperadora(negocio.operadora), propuestas_visibles: (negocio.opciones || []).length - ocultas(negocio).size, liga_todas: `https://${DOMINIOS()[0]}/p/${negocio.folio}`, dominio_elegido: negocio.dominio_elegido, pago: negocio.pago_estado || null, propuesta_elegida: negocio.opcion_elegida ? `numero ${negocio.opcion_elegida} (él la ve como Opción ${await numeroVisible(negocio, negocio.opcion_elegida)})` : null, ...(negocio.pago_estado === 'pagado' ? { publicacion: textoAvance(negocio.publicar_estado) } : {}), oferta_hasta: negocio.oferta_hasta ? textoHasta(negocio.oferta_hasta) : null };
  let r;
  try {
    r = await conversar({ system: SISTEMA_VENDEDORA, tools: HERRAMIENTAS, llamar, ejecutar: crearEjecutorVendedora(ctx),
      messages: [{ role: 'user', content: `ESTADO: ${JSON.stringify(estado)}\n\nPLÁTICA POR WHATSAPP:\n${plat}\n\nÚLTIMO MENSAJE DEL NEGOCIO: ${texto}` }] });
  } catch (err) {
    console.error('[vendedora]', negocio.folio, err.message);
    return { respuestas: [], avisoExtra: `⚠️ Ari no pudo contestar (${err.message.slice(0, 120)}). Contesta tú a este mensaje.` };
  }
  const respuestas = r.texto ? [r.texto] : [];
  for (const x of respuestas) await enviar(negocio, x);
  // Ya pagó y acaba de decir lo que faltaba: se compra y se publica.
  if (ctx.seguir && ctx.n.pago_estado === 'pagado') await (await import('./publicacion_pagada.js')).avanzar(negocio.id).catch((err) => console.error('[publicacion]', negocio.folio, err.message));
  if (negocio.entrevista_id) await edb.evento(negocio.entrevista_id, 'vendedora_turno', { texto: String(texto).slice(0, 300) }).catch(() => {});
  return { respuestas, avisoExtra: ctx.avisoExtra };
}

/** Pago de un prospecto (webhook de Stripe con client_reference_id pro_<id>). */
export const esReferenciaProspecto = (ref) => /^pro_\d+$/.test(String(ref || ''));
export async function procesarPagoProspecto(ev, { avisar, enviar = enviarTexto } = {}) {
  const s = ev?.data?.object || {};
  if (ev.type !== 'checkout.session.completed' || !['paid', 'no_payment_required'].includes(s.payment_status)) return { ignorado: ev.type };
  if (String(s.currency || '').toLowerCase() !== 'mxn') return { ignorado: 'moneda' };
  const id = Number(String(s.client_reference_id).slice(4));
  const n = await pdb.porId(id);
  if (!n) return { ignorado: 'sin negocio' };
  if (n.pago_estado === 'pagado') return { ok: true, repetido: true };
  await migrarWhatsapp();
  await pdb.actualizar(n.id, { pago_estado: 'pagado', estado: 'cliente' });
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  // Compra del dominio y publicación (17-dic-2026): queda marcada antes de responderle a Stripe y corre después de la bienvenida.
  const P = await import('./publicacion_pagada.js');
  const { linea } = await P.alPagar({ ...n, pago_estado: 'pagado' }, { prueba: ev.livemode === false, cobrado: s.payment_status === 'paid' && Number(s.amount_total) > 0 })
    .catch((err) => { console.error('[vendedora] publicar', err.message); return { linea: `⚠️ No pude iniciar la publicación (${err.message.slice(0, 120)}). Hay que publicarla a mano.` }; });
  const n2 = await pdb.porId(n.id);
  // Bienvenida (interruptor 'bienvenida', apagado de inicio) y liga del publicador para conectar redes.
  const [{ despuesDelPago }, { encendido }, { ligaPropuestas }] = await Promise.all([import('./bienvenida.js'), import('./automaticos.js'), import('./operadora.js')]);
  const encendida = await encendido('bienvenida').catch(() => false);
  if (!encendida) await enviar(n, '¡Recibimos tu pago! ✅ Muchas gracias. En un momento te escribimos para dejar tu página publicada con tu dominio y arrancar tus publicaciones.').catch((err) => console.error('[vendedora] gracias', err.message));
  const avisoPago = avisar ? (neg, lineas) => avisar(neg, [`🎉 *${n.nombre}* PAGÓ: $${Math.round((s.amount_total || 0) / 100).toLocaleString('es-MX')} · dominio ${n.dominio_elegido || '(por elegir)'} · publicaciones ${FRECUENCIAS[n.frecuencia]?.nombre || n.frecuencia || '?'}.`, linea, 'Falta que conecte sus redes al publicador.', ...lineas]) : null;
  await despuesDelPago({ ...n, ...n2, pago_estado: 'pagado' }, { avisar: avisoPago, enviar, encendida, frecuencia: FRECUENCIAS[n.frecuencia]?.nombre || null, propuestaLiga: ligaPropuestas(n), numero: n2?.opcion_elegida ? await numeroVisible(n2, n2.opcion_elegida) : null }).catch((err) => console.error('[vendedora] bienvenida', err.message));
  P.avanzar(n.id).catch((err) => console.error('[publicacion]', n.folio, err.message));
  return { ok: true };
}
