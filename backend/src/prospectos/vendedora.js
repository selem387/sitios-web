// Ari vendedora por WhatsApp para los prospectos que revisó la operadora (11-dic-2026, decisiones de Sebastián).
// Oferta desde el 17-dic-2026 (oferta.js): la página con su dominio va de regalo; se cobra la suscripción mensual de
// publicaciones a $10 por publicación en cada red, desde el primer día (23-dic-2026; el mes de regalo es solo de 3 meses y
// 1 año). La página sigue en línea mientras la suscripción
// esté pagada (candado: suscripcion_prospecto.js). Guion: sacarle el "wow", hacerle los cambios que pida, preguntarle
// cuánto cree que cuesta una página así, decirle que va de regalo, que elija la frecuencia y mandarle la liga de Stripe.
import crypto from 'node:crypto';
import * as edb from '../entrevista/db.js';
import { conversar, llamarAnthropic } from '../ari2/modelo.js';
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { ocultas, letraDe, visibles } from './rutas.js';
import { editarHtml } from './agente_operadora.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { enviarTexto, migrarWhatsapp } from './whatsapp.js';
import { guardarEleccion, textoAvance, numeroVisible, EN_CURSO } from './publicacion_pagada.js';
import { FRECUENCIAS, PRECIO_PUBLICACION, REDES_BASE, OFERTA, DIAS_GRATIS, nombreFrecuencia, frecuencias, redesValidas, primerCobro, textoFecha, tocaMesGratis, NOMBRE_RED, mensualDe, peso, redUnica } from './oferta.js';
import { paraAri } from '../calendario/precio_del_dia.js';
import path from 'node:path';

export { FRECUENCIAS };
export const textoHasta = (d) => new Date(d).toLocaleString('es-MX', { timeZone: 'America/Merida', weekday: 'long', hour: 'numeric', minute: '2-digit' });

export const SISTEMA_VENDEDORA = `Eres Ari, la asistente de Intiviso. Le escribes por WhatsApp al dueño de un negocio al que le armamos propuestas de página web sin que las pidiera. El primer mensaje se lo mandó una persona del equipo (su nombre está en ESTADO.operadora); tú no eres ella: si preguntan, eres Ari, la asistente de Intiviso, y ella está al pendiente de la conversación.

LA OFERTA (no hay otra): su página, publicada con su propio dominio (su dirección .com, .mx u otra), va DE REGALO. Hacer sus primeras publicaciones no le costó nada; lo que paga es que se las publiquemos: $${PRECIO_PUBLICACION} cada publicación en cada red, cobradas por mes. El pago mensual se cobra desde hoy, y luego cada mes en la misma fecha. No hay mes gratis en el pago mensual (única excepción: si ESTADO.mes_gratis_prometido es true, a él ya se le había ofrecido: hoy no se le cobra nada y su primer cobro es el día que dice ESTADO.primer_cobro_si_activa_hoy). Cuándo decirla: en el paso 4, cuando ya eligió y ajustó su página, como el paso que sigue; antes no hables de montos (si él pregunta cuánto cuesta, contéstale con esto). Hoy publicamos en Facebook e Instagram (${REDES_BASE} redes) y con eso se calcula. Si solo tiene o quiere una de las dos, usa 1 en planes_publicaciones y en mandar_pago y dale los montos con 1; en mandar_pago di también cuál en red, porque solo se publica en esa. No ofrezcas ni prometas TikTok, YouTube ni otras redes; si las pide, dile que por ahora publicamos en Facebook e Instagram. Tres frecuencias: ${Object.values(FRECUENCIAS).map((f) => `${f.nombre.toLowerCase()} ${peso(f.mensual)} al mes`).join(', ')}. Puede cancelar cuando quiera; su página sigue en línea mientras sus publicaciones estén pagadas (si las cancela o no se pagan, su página se pone en pausa y se le avisa antes).

LA META: que el dueño diga con sus palabras que le encantó su página, y luego que active hoy sus publicaciones.
1. Primero pregunta qué le parecieron y cuál le gustó más. Escucha. No vendas todavía.
2. Pregúntale qué le cambiaría. Lo que pida, HAZLO con editar_propuesta y mándale la liga para que la vea (que recargue). Todos los cambios que quiera, sin costo.
3. Cuando ya expresó que le gustó, pregúntale cuánto cree que costaría una página así (por ejemplo: ¿$3,000, $6,000 o $12,000?).
4. Cuando ya eligió y ajustó su página (ya la tiene lista), dile que su página con su dominio se la regalamos y, como el paso que sigue ("ahora hagamos que la vean"), que lo único que paga son sus publicaciones en redes (usa planes_publicaciones para los montos exactos): $${PRECIO_PUBLICACION} por publicación en cada red, y nosotros las hacemos y publicamos por él. En ese momento (o cuando pregunte qué más incluye o compare con otras páginas) cuéntale en una frase sencilla que su página ya viene preparada para que Google y los asistentes de inteligencia artificial como ChatGPT entiendan su negocio (qué ofrece, dónde está, su horario y cómo contactarlo) y lo puedan recomendar cuando alguien busque un lugar como el suyo; hoy mucha gente ya busca así. Dilo una sola vez en la conversación.
5. Si dice que sí: confirma cuál propuesta quiere publicar y guárdala con elegir_propuesta (si ya dijo cuál, no preguntes otra vez). Ofrece buscarle su dominio (buscar_dominio con el nombre de su negocio o lo que pida) y que elija uno de los incluidos (elegir_dominio). Luego pregúntale con qué frecuencia quiere sus publicaciones (las tres de arriba, con su monto al mes). Dile que hoy paga su primer mes (el monto al mes de la frecuencia que eligió) y luego lo mismo cada mes; que cancela cuando quiera y que su página sigue en línea mientras sus publicaciones estén activas. Con eso, mandar_pago y le das la liga; repite el monto y lo que se cobra hoy, como te lo devuelva.
6. Si tiene una duda que no sabes, o pide hablar con una persona, usa pasar_a_persona.

SI ESTADO.calendario EXISTE (YA TIENE HECHAS SUS PUBLICACIONES DEL MES)
- ESTADO.calendario.liga es la página donde ve sus publicaciones, una por día, con su video y su texto, y donde elige su plan y paga. Si pregunta por ellas, qué se publica o cómo contratar, mándale esa liga.
- Los planes son tres, para una publicación diaria en Facebook e Instagram: 1 año, 3 meses y mes a mes. Sus precios de ahora para este negocio están en ESTADO.calendario.planes: di esos, tal cual, y ningún otro. 1 año y 3 meses tienen descuento solo el día en que ve los planes por primera vez; ESTADO.calendario.limite_de_precio dice hasta cuándo, o que ya terminó. Cuando des esos precios, di también ese límite, una vez. Volver a abrir la liga no lo reinicia y tú no puedes alargarlo ni repetirlo: si pide el precio de antes, dile con amabilidad que ese descuento era solo de ese día. Los de un solo pago no se renuevan solos.
- Para cualquiera de los tres, mándale la liga de su calendario: ahí toca su plan y paga. No uses mandar_pago para 3 meses ni 1 año. Si quiere menos publicaciones por semana, usa planes_publicaciones y mandar_pago.
- Si dice que ${peso(mensualDe('diario'))} al mes es mucho o que no le alcanza, y solo entonces, ofrécele publicar todos los días en una sola red, la que él escoja: ${peso(mensualDe('diario', 1))} hoy y ${peso(mensualDe('diario', 1))} cada mes. No la menciones antes ni la pongas junto a los tres planes. Está en la página de los planes, abajo, donde dice "¿${peso(mensualDe('diario'))} al mes es mucho por ahora?"; también se la puedes cobrar con mandar_pago (frecuencia diario, redes 1 y su red).
- Si ya es cliente, en ESTADO.calendario.pasos conecta sus redes y aprueba sus publicaciones. Solo sale lo que él aprueba.

SI ESTADO.pago ES "pagado" (YA ES CLIENTE)
- Ya no vendas. Si pregunta cuándo se le cobra: ESTADO.primer_cobro (si está, su mes gratis termina ese día y ahí es el primer cobro). Ayúdalo con lo que sigue: su página se publica con su dominio y sus publicaciones arrancan cuando conecta su Facebook y su Instagram.
- Su dominio se compra y su página se publica solos. ESTADO.publicacion dice cómo va: si pregunta, contéstale con eso, sin prometer una hora. Si falta que diga cuál propuesta, pregúntale y guárdala con elegir_propuesta; si falta su dominio, usa buscar_dominio y elegir_dominio. Con eso el sistema sigue solo.
- Si ya se está publicando y quiere otra propuesta u otro dominio, usa pasar_a_persona.
- Para conectar sus redes usa liga_redes y mándale la liga tal cual. Si liga_redes dice modo "socio", la liga abre una página con los pasos: desde su Meta Business (business.facebook.com/settings/partners) agrega a IAProp como socio de su página de Facebook y su Instagram con el identificador que ahí aparece, y luego pega la liga de su página; no comparte contraseñas y lo puede quitar cuando quiera. Si dice modo "oauth": entra con su Facebook, acepta los permisos y elige la página de su negocio. Esos permisos los da él; tú nunca los das por él.
- Si no tiene página de Facebook: que la cree él desde https://www.facebook.com/pages/create (nombre del negocio, categoría y su logo o una foto). Luego le mandas la liga de nuevo.
- Si no tiene Instagram de negocio: en la app de Instagram, Configuración → Tipo de cuenta y herramientas → Cambiar a cuenta profesional; después lo liga a su página desde la página de Facebook (Configuración → Cuentas vinculadas → Instagram) o en https://business.facebook.com. Luego vuelve a usar la liga.
- Un paso por mensaje y pregúntale si ya quedó antes de seguir. Si pregunta por TikTok o YouTube, dile que por ahora publicamos en Facebook e Instagram. Si se atora, usa pasar_a_persona.

SI ESTADO.pago ES "baja" (CANCELÓ O NO PAGÓ SUS PUBLICACIONES)
- Su página está en pausa o se va a pausar. Si quiere seguir, pregúntale la frecuencia y usa mandar_pago (misma oferta: se cobra desde hoy): al pagar, su página vuelve sola.

REGLAS
- Mensajes cortos de WhatsApp (2 a 4 líneas), cálidos, de tú, español de México, máximo un emoji. Una sola pregunta por mensaje.
- Nunca inventes precios, plazos, descuentos ni funciones. La página no tiene precio: va de regalo. El mes de regalo es solo en los planes de 3 meses y de 1 año; no prometas otros meses gratis. La única fecha límite es la de ESTADO.calendario.limite_de_precio, y es de verdad: dila como está, no inventes otra y no metas prisa. Nunca digas que hiciste algo sin la herramienta.
- Sobre Google y la inteligencia artificial: nunca prometas primeros lugares, un número de visitas ni que ChatGPT lo va a recomendar seguro; di que la página queda lista para que lo entiendan y aumentan sus probabilidades de aparecer.
- Las ligas se copian completas, tal cual.
- Si dice que no le interesa, agradécele con amabilidad y no insistas.
- No uses botones: escribe "botones": [].`;

const HERRAMIENTAS = [
  { name: 'ver_propuestas', description: 'Sus propuestas visibles con número, nombre y liga.', input_schema: { type: 'object', properties: {} } },
  { name: 'editar_propuesta', description: 'Hace en una propuesta el cambio que pidió.', input_schema: { type: 'object', properties: { numero: { type: 'integer' }, pedido: { type: 'string' } }, required: ['numero', 'pedido'] } },
  { name: 'elegir_propuesta', description: 'Guarda la propuesta que quiere publicar (numero de ver_propuestas, no el que él ve).', input_schema: { type: 'object', properties: { numero: { type: 'integer' } }, required: ['numero'] } },
  { name: 'planes_publicaciones', description: 'Montos al mes de las tres frecuencias de publicaciones (la página va de regalo). redes: 2 (Facebook e Instagram, lo normal) o 1 si solo quiere una de las dos; si no lo sabes, no lo pongas.', input_schema: { type: 'object', properties: { redes: { type: 'integer', minimum: 1, maximum: 2 } } } },
  { name: 'buscar_dominio', description: 'Busca dominios libres incluidos de regalo con su página.', input_schema: { type: 'object', properties: { idea: { type: 'string' } }, required: ['idea'] } },
  { name: 'elegir_dominio', description: 'Guarda el dominio que eligió (de los que devolvió buscar_dominio).', input_schema: { type: 'object', properties: { dominio: { type: 'string' } }, required: ['dominio'] } },
  { name: 'mandar_pago', description: 'Crea su liga de pago de Stripe con la frecuencia de publicaciones que eligió. redes: 2 (Facebook e Instagram) o 1.', input_schema: { type: 'object', properties: { frecuencia: { type: 'string', enum: Object.keys(FRECUENCIAS) }, redes: { type: 'integer', minimum: 1, maximum: 2 }, red: { type: 'string', enum: Object.keys(NOMBRE_RED), description: 'Obligatoria con redes 1: en cuál quiere publicar. Solo se publica en esa.' } }, required: ['frecuencia'] } },
  { name: 'liga_redes', description: 'Solo si ya pagó: liga para conectar su Facebook e Instagram al servicio de publicaciones.', input_schema: { type: 'object', properties: {} } },
  { name: 'pasar_a_persona', description: 'Avisa a la persona del equipo para que conteste ella.', input_schema: { type: 'object', properties: { motivo: { type: 'string' } }, required: ['motivo'] } },
];

/**
 * Crea la sesión de Checkout: solo la suscripción mensual de publicaciones. Se cobra hoy y luego cada mes en la misma fecha
 * (23-dic-2026). Con mesGratis (solo quien lo eligió antes de ese cambio, oferta.js), prueba de DIAS_GRATIS días: guarda su
 * tarjeta, hoy no se cobra nada y el primer cobro llega al terminar.
 * La página y el dominio van de regalo (oferta 'pagina_gratis'); el candado lee esa marca en la suscripción.
 */
export async function crearPago(n, frecuencia, { crear, ahora = new Date(), redes = REDES_BASE, red = null, mesGratis = tocaMesGratis(n), exito = null, cancelar = null, primer = null } = {}) {
  // La misma hora da el mismo cuerpo: tocar dos veces abre el mismo pago. Stripe rechaza una llave repetida con otro contenido.
  const hora = Math.floor(ahora / 36e5) * 36e5;
  const cobro = primer && mesGratis ? new Date(primer) : null, dias = cobro ? Math.max(DIAS_GRATIS, Math.round((cobro - hora) / 86400e3)) : DIAS_GRATIS;
  const f = frecuencias(redesValidas(redes))[frecuencia];
  if (!f) throw new Error('frecuencia inválida');
  const base = `https://${DOMINIOS()[0]}`, sola = f.redes === 1 ? NOMBRE_RED[red] : null;
  const metadata = { negocio_id: String(n.id), folio: n.folio, frecuencia, dominio: n.dominio_elegido || '', oferta: OFERTA, mensual: String(f.mensual), redes: String(f.redes), ...(sola ? { red } : {}), mes_gratis: mesGratis ? '1' : '0', plan: 'mes', ...(cobro ? { primer_cobro: cobro.toISOString() } : {}) };
  const gratis = mesGratis ? `Primer mes gratis: hoy no se cobra nada y el primer cobro es ${cobro ? `el ${textoFecha(cobro)}` : `${DIAS_GRATIS} días después`}; si cancelas antes, no pagas. ` : 'Se cobra hoy y luego cada mes en la misma fecha; cancelas cuando quieras. ';
  const cuerpo = {
    mode: 'subscription', locale: 'es-419', client_reference_id: `pro_${n.id}`,
    expires_at: hora / 1000 + 23 * 3600,
    line_items: [
      { quantity: 1, price_data: { currency: 'mxn', unit_amount: f.mensual * 100, recurring: { interval: 'month' },
        product_data: { name: `Publicaciones en ${sola ? `tu ${sola}` : 'tus redes'}: ${f.nombre.toLowerCase()}`, description: `${gratis}${f.publicaciones_por_red} publicaciones al mes en ${sola ? `tu ${sola}` : f.redes === 1 ? 'una red' : `cada una de ${f.redes} redes (Facebook e Instagram)`}, a $${PRECIO_PUBLICACION} cada una. Incluye de regalo tu página web${n.dominio_elegido ? ` en ${n.dominio_elegido}` : ' con tu dominio'}, en línea mientras tu suscripción esté activa.`.slice(0, 500) } } },
    ],
    subscription_data: { metadata, description: `Publicaciones en ${sola || 'redes'} (${f.nombre}) · página de regalo mientras esté activa${mesGratis ? ' · primer mes gratis' : ''}`, ...(mesGratis ? { trial_period_days: dias } : {}) },
    ...(mesGratis ? { payment_method_collection: 'always' } : {}),
    metadata,
    success_url: exito || `${base}/p/${n.folio}?pago=listo`,
    cancel_url: cancelar || `${base}/p/${n.folio}?pago=cancelado`,
  };
  const s = await crear(cuerpo, `pro-${n.id}-${frecuencia}-${f.redes}-${f.mensual}-${(n.dominio_elegido || '').replace(/[^a-z0-9.]/gi, '')}${mesGratis ? '-g30' : ''}${exito ? '-cal' : ''}-${crypto.createHash('sha256').update(JSON.stringify(cuerpo)).digest('hex').slice(0, 16)}`);
  return { url: s.url, id: s.id, mensual: f.mensual, mes_gratis: mesGratis, primer_cobro: cobro || (mesGratis ? primerCobro(ahora) : ahora) };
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
    async planes_publicaciones({ redes } = {}) {
      const r = redesValidas(redes);
      return { pagina: 'de regalo, con su dominio, en línea mientras sus publicaciones estén pagadas', por_publicacion: `$${PRECIO_PUBLICACION} por publicación en cada red`, redes: r,
        planes: Object.values(frecuencias(r)).map((f) => ({ frecuencia: f.clave, nombre: f.nombre, al_mes: peso(f.mensual), publicaciones_por_red_al_mes: f.publicaciones_por_red })),
        cobro: tocaMesGratis(ctx.n) ? `el primer mes es gratis; si activa hoy, el primer cobro es el ${textoFecha(primerCobro(ctx.ahora || new Date()))} y luego cada mes; cancela cuando quiera` : 'hoy paga su primer mes y luego lo mismo cada mes, en la misma fecha; cancela cuando quiera' };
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
    async mandar_pago({ frecuencia, redes, red }) {
      const n = await fresco();
      if (n.pago_estado === 'pagado') return { ok: false, motivo: 'Ya pagó; no le mandes otra liga.' };
      if (!n.opcion_elegida && visibles(n).length > 1) return { ok: false, motivo: 'Falta saber cuál propuesta quiere publicar. Pregúntale y guárdala con elegir_propuesta.' };
      const crear = ctx.crearSesion || (await import('../dominio/stripe.js')).crearSesion;
      const r = redesValidas(redes), sola = r === 1 ? NOMBRE_RED[red] : null;
      if (r === 1 && !sola) return { ok: false, motivo: 'Falta saber en cuál red quiere publicar. Pregúntale si Facebook o Instagram y vuelve a llamar con red.' };
      const p = await crearPago(await fresco(), frecuencia, { crear, ahora: ctx.ahora || new Date(), redes: r, red: sola ? red : null });
      await (await import('./suscripcion_prospecto.js')).migrarSuscripcion();
      await pdb.actualizar(n.id, { frecuencia, redes_pago: r, red_pago: sola ? red : null, pago_estado: 'liga_enviada', pago_sesion: p.id });
      const cuando = textoFecha(p.primer_cobro);
      ctx.avisoExtra = p.mes_gratis
        ? `💳 Se le mandó la liga para activar su mes gratis: publicaciones ${FRECUENCIAS[frecuencia].nombre.toLowerCase()} ${sola ? `solo en ${sola}` : `en ${r} redes`}; hoy $0 y ${peso(p.mensual)} al mes desde el ${cuando} si activa hoy (página de regalo).`
        : `💳 Se le mandó la liga de pago: publicaciones ${FRECUENCIAS[frecuencia].nombre.toLowerCase()} ${sola ? `solo en ${sola}` : `en ${r} redes`}, ${peso(p.mensual)} al mes desde hoy (página de regalo).`;
      return p.mes_gratis
        ? { ok: true, liga: p.url, al_mes: peso(p.mensual), hoy: '$0', primer_cobro: cuando, nota: `Primer mes gratis: deja su tarjeta y hoy no se le cobra nada. El primer cobro (${peso(p.mensual)}) es el ${cuando} si activa hoy, y luego cada mes. Si cancela antes, no paga. Su página y su dominio van de regalo mientras siga activa.` }
        : { ok: true, liga: p.url, al_mes: peso(p.mensual), hoy: peso(p.mensual), nota: 'Hoy se le cobra su primer mes y luego lo mismo cada mes, en la misma fecha. Cancela cuando quiera. Su página y su dominio van de regalo mientras siga activa.' };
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

/** Su calendario, solo si el equipo ya se lo mandó (antes de eso Ari no lo menciona). */
async function calendarioDe(n, { ahora = new Date() } = {}) {
  const V = await import('../mes/venta.js'), m = await V.mesDe(n).catch(() => null);
  if (!m?.calendario || !(m.enviado_en || n.pago_estado === 'pagado') || !(n.pago_estado === 'pagado' || m.revisado_en || n.prueba)) return {};
  const gratisHasta = tocaMesGratis(n) && n.pago_estado !== 'pagado' ? textoFecha(V.finRegalo(m.flotante ? null : m.mes)) : '';
  return { calendario: { mes: V.cualMes(m), publicaciones: Number(m.listas), liga: V.urlDe(m.calendario), ya_lo_abrio: Boolean(m.abierto_en), ...(n.pago_estado === 'pagado' ? {} : paraAri(V.ofertaDe(n, { ahora }), { gratisHasta })), ...(gratisHasta ? { mes_a_mes_primer_cobro_si_activa_hoy: gratisHasta } : {}), plan_que_eligio: V.planDe(m.plan)?.nombre || null, ...(n.pago_estado === 'pagado' ? { pasos: `${V.urlDe(m.calendario)}/listo`, plan_hasta: n.plan_hasta ? textoFecha(n.plan_hasta) : null } : {}) } };
}

/** El que llegó por el anuncio (anuncio.js) pidió esto: la plática no empieza como con los demás. */
export const DEL_ANUNCIO = `

ESTE NEGOCIO LLEGÓ POR UN ANUNCIO: él escribió primero, dijo que lo quería y se le prepararon sus propuestas de página web y sus publicaciones. Nunca le digas que se las hicimos sin que las pidiera ni que una persona del equipo le escribió antes. Ya tiene una sola liga donde ve sus páginas, sus publicaciones, elige su dominio y su plan.`;

/** Un turno: lee la plática, decide, contesta por WhatsApp. → { respuestas, avisoExtra } */
export async function atenderProspecto(negocio, texto, { llamar = llamarAnthropic, enviar = enviarTexto, editar = null, crearSesion = null, ahora = null } = {}) {
  await migrarWhatsapp();
  const ctx = { n: negocio, editar, crearSesion, ahora, avisoExtra: null, dominios: null };
  const plat = (await pdb.q(`SELECT de, texto FROM prospeccion.wa_mensajes WHERE negocio_id=$1 ORDER BY id DESC LIMIT 30`, [negocio.id])).rows.reverse()
    .map((m) => `${m.de === 'prospecto' ? 'NEGOCIO' : m.de === 'operadora' ? 'EQUIPO (persona)' : 'TÚ'}: ${m.texto}`).join('\n');
  const { nombreOperadora } = await import('./operadora.js');
  const estado = { negocio: negocio.nombre, operadora: nombreOperadora(negocio.operadora), propuestas_visibles: (negocio.opciones || []).length - ocultas(negocio).size, liga_todas: `https://${DOMINIOS()[0]}/p/${negocio.folio}`, ...(await calendarioDe(negocio, { ahora: ahora || new Date() })), dominio_elegido: negocio.dominio_elegido, pago: negocio.pago_estado || null, ...(negocio.pago_estado === 'pagado' && redUnica(negocio) ? { su_plan_es_solo_de: NOMBRE_RED[redUnica(negocio)] } : {}),
    ...(negocio.pago_estado === 'pagado' ? (negocio.mes_gratis_hasta ? { primer_cobro: textoFecha(negocio.mes_gratis_hasta) } : {}) : tocaMesGratis(negocio) ? { mes_gratis_prometido: true, primer_cobro_si_activa_hoy: textoFecha(primerCobro(ahora || new Date())) } : { primer_cobro_si_activa_hoy: 'hoy' }), propuesta_elegida: negocio.opcion_elegida ? `numero ${negocio.opcion_elegida} (él la ve como Opción ${await numeroVisible(negocio, negocio.opcion_elegida)})` : null, ...(negocio.pago_estado === 'pagado' ? { publicacion: textoAvance(negocio.publicar_estado) } : {}) };
  let r;
  try {
    // 23-dic-2026: Ari se presenta con la marca de la operadora del negocio (Blanca: TimeWins).
    const marca = (await import('./marca.js')).marcaDe(negocio).nombre;
    r = await conversar({ system: SISTEMA_VENDEDORA.replaceAll('Intiviso', marca) + (negocio.anuncio_en ? DEL_ANUNCIO : ''), tools: HERRAMIENTAS, llamar, ejecutar: crearEjecutorVendedora(ctx),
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
  // OXXO y transferencia se pagan después: Stripe avisa con async_payment_succeeded cuando entra el dinero.
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type) || !['paid', 'no_payment_required'].includes(s.payment_status)) return { ignorado: ev.type };
  if (String(s.currency || '').toLowerCase() !== 'mxn') return { ignorado: 'moneda' };
  const id = Number(String(s.client_reference_id).slice(4));
  const n = await pdb.porId(id);
  if (!n) return { ignorado: 'sin negocio' };
  if (n.pago_estado === 'pagado') return { ok: true, repetido: true };
  await migrarWhatsapp();
  const C = await import('./suscripcion_prospecto.js');
  // Había dado de baja sus publicaciones y vuelve a pagar: se quita la pausa y sigue su misma página.
  if (n.pago_estado === 'baja') {
    await pdb.actualizar(n.id, { pago_estado: 'pagado', estado: 'cliente' });
    await C.reactivar(n, { suscripcion: s.subscription || null });
    await (await import('../mes/venta.js')).alPagar(n, s).catch((e) => console.error('[vendedora] plan', n.folio, e.message));
    await enviar(n, `¡Recibimos tu pago! ✅ Tus publicaciones siguen y tu página queda en línea. Gracias por seguir con ${(await import('./marca.js')).marcaDe(n).nombre}.`).catch((err) => console.error('[vendedora] reactivar', err.message));
    if (avisar) await avisar(n, [`🔁 *${n.nombre}* reactivó sus publicaciones ($${Math.round((s.amount_total || 0) / 100).toLocaleString('es-MX')}). Su página vuelve a estar en línea.`]).catch(() => {});
    return { ok: true, reactivado: true };
  }
  await C.reactivar(n, { suscripcion: s.subscription || null });
  // Plan del calendario (22-dic-2026): mes a mes (suscripción), o 3 meses y 1 año de un solo pago, que empiezan al terminar el mes de regalo.
  const pl = await (await import('../mes/venta.js')).alPagar(n, s, { ahora: ev.created ? new Date(ev.created * 1000) : new Date() }).catch((e) => { console.error('[vendedora] plan', n.folio, e.message); return {}; });
  // Lo que de verdad cobró Stripe a quien llegó por un anuncio, para decírselo a Meta (anuncio_meta.js). Aquí solo se anota.
  await import('./anuncio_meta.js').then((x) => x.anotarPago(n, s, ev)).catch((e) => console.error('[anuncio meta] pago', n.folio, e.message));
  if (n.prueba) avisar = null; // el negocio de prueba no le avisa a nadie
  // Mes gratis (21-dic-2026): Stripe guardó su tarjeta y no cobró nada; el primer cobro llega al terminar la prueba.
  const mesGratis = s.metadata?.mes_gratis === '1' && s.payment_status === 'no_payment_required' && Number(s.amount_total || 0) === 0;
  const hasta = mesGratis ? (Date.parse(s.metadata?.primer_cobro || '') ? new Date(s.metadata.primer_cobro) : primerCobro(ev.created ? ev.created * 1000 : Date.now())) : null;
  const mensual = Number(s.metadata?.mensual) || null;
  await pdb.actualizar(n.id, { pago_estado: 'pagado', estado: 'cliente', ...(mesGratis ? { mes_gratis_hasta: hasta } : {}) });
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  // Compra del dominio y publicación (17-dic-2026): queda marcada antes de responderle a Stripe y corre después de la bienvenida.
  const P = await import('./publicacion_pagada.js');
  const { linea } = await P.alPagar({ ...n, pago_estado: 'pagado' }, { prueba: ev.livemode === false, cobrado: (s.payment_status === 'paid' && Number(s.amount_total) > 0) || mesGratis })
    .catch((err) => { console.error('[vendedora] publicar', err.message); return { linea: `⚠️ No pude iniciar la publicación (${err.message.slice(0, 120)}). Hay que publicarla a mano.` }; });
  const n2 = await pdb.porId(n.id);
  // Bienvenida (interruptor 'bienvenida', apagado de inicio) y liga del publicador para conectar redes.
  const [{ despuesDelPago }, { encendido }, { ligaPropuestas }] = await Promise.all([import('./bienvenida.js'), import('./automaticos.js'), import('./operadora.js')]);
  const encendida = await encendido('bienvenida').catch(() => false);
  const gracias = mesGratis
    ? `¡Listo, quedó activado tu mes gratis! ✅ Hoy no se te cobró nada; tu primer cobro${mensual ? ` (${peso(mensual)})` : ''} es el ${textoFecha(hasta)}. En un momento te escribimos para dejar tu página publicada con tu dominio y arrancar tus publicaciones.`
    : `¡Recibimos tu pago! ✅ Muchas gracias.${pl.unico ? ` Tienes publicaciones todos los días hasta el ${textoFecha(new Date(new Date(pl.hasta) - 864e5))} de ${new Date(new Date(pl.hasta) - 864e5).getUTCFullYear()}, con tu mes de regalo incluido.` : ''} En un momento te escribimos para dejar tu página publicada con tu dominio y arrancar tus publicaciones.`;
  if (!encendida) await enviar(n, gracias).catch((err) => console.error('[vendedora] gracias', err.message));
  const titulo = mesGratis
    ? `🎉 *${n.nombre}* ACTIVÓ SU MES GRATIS (dejó su tarjeta; hoy $0, primer cobro${mensual ? ` de ${peso(mensual)}` : ''} el ${textoFecha(hasta)}) · dominio ${n.dominio_elegido || '(por elegir)'} · publicaciones ${nombreFrecuencia(n.frecuencia) || '?'}${pl.plan?.red ? `, solo en ${NOMBRE_RED[pl.plan.red]}` : ''}.`
    : `🎉 *${n.nombre}* PAGÓ: $${Math.round((s.amount_total || 0) / 100).toLocaleString('es-MX')}${pl.unico ? ` (plan de ${pl.plan.nombre.toLowerCase()}, un solo pago)` : ''} · dominio ${n.dominio_elegido || '(por elegir)'} · publicaciones ${nombreFrecuencia(n.frecuencia) || '?'}${pl.plan?.red ? `, solo en ${NOMBRE_RED[pl.plan.red]}` : ''}.`;
  const avisoPago = avisar ? (neg, lineas) => avisar(neg, [titulo, linea, 'Falta que conecte sus redes al publicador.', ...lineas]) : null;
  await despuesDelPago({ ...n, ...n2, pago_estado: 'pagado' }, { avisar: avisoPago, enviar, encendida, frecuencia: nombreFrecuencia(n.frecuencia), propuestaLiga: ligaPropuestas(n), numero: n2?.opcion_elegida ? await numeroVisible(n2, n2.opcion_elegida) : null, mesGratis: mesGratis ? { hasta, mensual } : null, calendario: await (await import('../mes/venta.js')).ligaListo(n), ...(n.prueba ? { fetchFn: async () => { throw new Error('negocio de prueba'); } } : {}) }).catch((err) => console.error('[vendedora] bienvenida', err.message));
  P.avanzar(n.id).catch((err) => console.error('[publicacion]', n.folio, err.message));
  return { ok: true };
}
