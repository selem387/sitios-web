// La IA lee primero (30-dic-2026, Sebastián sobre Tacuara: "la IA no esta interpretando el texto antes de tomar accion, debe
// interpretar el texto y utilizar los servicios para realizar las acciones segun lo que interpreto del chat").
// Con la página ya hecha, cada mensaje se interpreta aquí con la conversación, lo que está abierto y lo que la página tiene
// de verdad, y sale convertido en llamadas a servicios con sus datos. Las reglas de palabras ya no deciden qué quiso decir;
// solo cuidan que lo que se ejecute exista (validarPlan). Quién ejecuta cada servicio: entrevista/servicios.js.
import * as db from './db.js';
import { pedirJSON, MODELO_ARI } from './claude.js';

export const PARTES_LETRA = { toda: 'toda la página', menu: 'el menú', titulos: 'los títulos', textos: 'los textos', botones: 'los botones' };
export const GUSTOS = ['minimalista', 'fresco', 'calido', 'elegante', 'tecnologico', 'tradicional', 'lujo', 'divertido'];

export const SERVICIOS = {
  elegir_de_lista: 'Contesta la LISTA ABIERTA: "opcion" con la letra que eligió, o "mas" si quiere ver otras, o "disenador" si pide que decidas tú. Vale aunque lo diga con otras palabras ("la segunda", "la de Lora", "esa que recomiendas" = la recomendada).',
  mostrar_letras: 'Quiere otro tipo de letra pero NO dijo cuál: se le enseñan opciones para escoger. "parte" es a qué se la quiere cambiar (toda, menu, titulos, textos, botones) y "gusto" cómo la quiere, si lo dijo.',
  poner_letra: 'Dijo el nombre de la letra que quiere ("ponle Montserrat a los títulos"). "parte" y "letra_nombre".',
  mostrar_colores: 'Quiere otros colores para TODA la página y no dijo cuáles: se le enseñan combinaciones para escoger.',
  editar_pagina: 'Cualquier otro cambio a su página que sí dijo cuál es: textos, un color concreto, tamaños, fotos, secciones, menú, botones, datos, quitar o mover algo, regresar a como estaba antes. "pedido" con sus palabras exactas (solo la parte de su mensaje que habla de ese cambio) y "parte" con el lugar de la página.',
  completar_pedido: 'Contesta la PREGUNTA ABIERTA DEL EDITOR. "pedido" con su respuesta tal cual.',
  revisar_ultimo_cambio: 'Se queja de que un cambio que ya pidió no se hizo, no se nota, quedó a medias o sigue igual, sin pedir algo nuevo y distinto. Es sobre el ÚLTIMO CAMBIO.',
  direccion: 'Todo lo de su dirección de internet o dominio: montar o publicar su página ahí, qué le falta, avisar que ya hizo el cambio en su proveedor, comprar una, y cualquier respuesta al TRÁMITE DE SU DIRECCIÓN (qué dirección escogió, a nombre de quién, "acepto"). "dominio" solo si la escribió en este mensaje; "comprar": true si todavía no tiene y quiere una.',
  pago: 'Habla de un pago: dice que ya pagó, pide la liga para pagar o pregunta cuánto debe.',
  elegir_diseno: 'Quiere otro de SUS DISEÑOS (la letra de una de sus opciones de diseño, no de la lista abierta). "opcion" con la letra y "final": true solo si dice que con esa se queda para publicar, o si contesta la PREGUNTA DE CON CUÁL SE QUEDA.',
  ver_disenos: 'Quiere volver a ver sus opciones de diseño o cambiar de diseño sin decir cuál.',
  disenos_nuevos: 'Ningún diseño le gusta y quiere que le hagas otros distintos, o contesta la PREGUNTA SOBRE QUÉ NO LE GUSTÓ DE SUS DISEÑOS.',
  ver_pagina: 'Pide la liga de su página o verla otra vez.',
  seguir_entrevista: 'Contesta la ÚLTIMA PREGUNTA DE LA ENTREVISTA o da datos de su negocio que se le pidieron, sin pedir cambios.',
  contestar: 'Pregunta algo, saluda o da las gracias: "respuesta" corta y verdadera con lo que sabes de aquí. Nunca digas que hiciste algo.',
  fuera_de_alcance: 'Pide algo que no es de su página ni de su dirección (anuncios, correo, app, llamadas): "respuesta" dice claro que eso no se hace aquí y qué sí.',
};

const SISTEMA = `Eres Ari. Ayudas por chat a dueños de negocios en México con su página web, que YA está hecha. Tu trabajo ahora es SOLO entender el mensaje y decidir qué servicios usar; otro programa los ejecuta.

Cómo pensar, en este orden:
1. Lee la conversación. ¿De qué viene hablando? ¿El mensaje continúa algo (una lista que le enseñaste, una pregunta, un cambio que acaba de pedir) o empieza otra cosa? Lo que está abierto NO obliga: si habla de otra cosa, atiende esa otra cosa.
2. ¿A qué PARTE de la página se refiere? La gente no usa nombres técnicos: menú, navbar, barra de arriba, "los botones de arriba", "donde dice Inicio y Contacto" son el menú; "las letras grandes" los títulos; "el banner" la portada; "abajo del todo" el pie. Compáralo con LO QUE TIENE SU PÁGINA. Si dijo una parte, esa parte manda: nunca la cambies por toda la página.
3. ¿Qué quiere que pase ahí? Si dice exactamente qué, es un cambio. Si quiere otro tipo de letra o colores para toda la página y no dice cuáles, se le enseñan opciones.
4. Si de verdad hay dos lecturas que llevarían a hacer cosas distintas y la conversación no lo resuelve, no adivines ni ofrezcas otra cosa: deja "acciones" vacío y escribe en "pregunta" UNA pregunta concreta y corta, con las opciones que dudas. Si una lectura es claramente la más natural, hazla sin preguntar.

Servicios:
${Object.entries(SERVICIOS).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

Reglas:
- Un mensaje puede pedir varias cosas: pon una acción por cada una, en el orden en que las dijo, y no dejes ninguna fuera. Varios cambios de contenido a la página van juntos en un solo editar_pagina.
- "entendido": en una frase, qué quiere y en qué parte, con tus palabras. Escríbelo ANTES de decidir.
- "pedido" son sus palabras, sin corregirlas ni resumirlas. Si se refiere a algo dicho antes ("hazlo también en la otra"), agrega entre paréntesis a qué se refiere.
- Si dice que algo no cambió y además dice qué quiere ver distinto, es editar_pagina o mostrar_letras según lo que pida; si solo se queja, revisar_ultimo_cambio.
- Si no le gusta algo y no dice qué, o señala "eso", "ahí", "lo otro" sin que la conversación diga qué es, pregunta; no lo mandes a ver diseños ni a revisar el último cambio. Pedir que la página regrese a como estaba antes es editar_pagina.
- Mencionar una parte y cómo la quiere, aunque no traiga verbo ("el banner con la foto del jaguar", "botones redondos"), es un cambio.
- Si dice que la pregunta abierta la dejes así o la olvides, no uses completar_pedido.
- Nunca inventes datos, letras ni direcciones que no estén en el mensaje o en la conversación.
- "respuesta" y "pregunta": español de México, cálidas, cortas, sin palabras técnicas.`;

const ESQUEMA = {
  type: 'object', required: ['entendido', 'acciones'],
  properties: {
    entendido: { type: 'string' },
    acciones: { type: 'array', maxItems: 5, items: { type: 'object', required: ['servicio'], properties: {
      servicio: { type: 'string', enum: Object.keys(SERVICIOS) },
      parte: { type: 'string', description: 'toda, menu, titulos, textos, botones, portada, pie, o el id de una sección de su página' },
      opcion: { type: 'string' }, gusto: { type: 'string', enum: GUSTOS, description: 'cómo la quiere; "moderna", "actual" o "limpia" es minimalista' }, letra_nombre: { type: 'string' },
      pedido: { type: 'string' }, dominio: { type: 'string' }, final: { type: 'boolean' }, comprar: { type: 'boolean' }, respuesta: { type: 'string' },
    } } },
    pregunta: { type: 'string' },
  },
};

const plano = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
/** Lo que la página tiene de verdad: menú, secciones con su título y con qué letra va cada parte. */
export function hechosDePagina(html = '', { fuentes = null, partes = {}, dominio = null } = {}) {
  const cab = html.match(/<header\b[\s\S]*?<\/header>/)?.[0] || html.match(/<nav\b[\s\S]*?<\/nav>/)?.[0] || '';
  const menu = [...new Set([...cab.matchAll(/<a\b[^>]*href="[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => plano(m[1])).filter((t) => t && t.length < 40))].slice(0, 10);
  const secciones = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)].map((m) => ({ id: m[1].match(/\sid="([^"]+)"/)?.[1] || '', titulo: plano(m[2].match(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/)?.[1]).slice(0, 70) })).filter((s) => s.id).slice(0, 20);
  const f = (p, def) => partes?.[p] || def || 'la del diseño';
  return [`MENÚ DE ARRIBA: ${menu.join(' · ') || '(sin menú)'}`,
    `SECCIONES (id «título»): ${secciones.map((s) => `${s.id}${s.titulo ? ` «${s.titulo}»` : ''}`).join(', ') || '(ninguna)'}`,
    `LETRA DE HOY: títulos ${f('titulos', fuentes?.titulos)}, textos ${f('textos', fuentes?.cuerpo)}, menú ${f('menu', fuentes?.cuerpo)}, botones ${f('botones', fuentes?.cuerpo)}`,
    `DIRECCIÓN: ${dominio || '(todavía en nuestra liga)'}`].join('\n');
}

/** La lista de letras o colores que se le acaba de enseñar, como la vio. */
export function listaAbierta(brief = {}) {
  const r = brief.marca?.reseleccion;
  const l = r?.paso === 'paleta' ? r.paletas : r?.paso === 'fuente' ? r.fuentes : null;
  if (!l?.opciones?.length) return null;
  const parte = r.parte && r.parte !== 'toda' ? ` para ${PARTES_LETRA[r.parte]}` : ' para toda la página';
  return { letras: l.opciones.map((o) => o.letra), disenador: l.disenador, recomendada: l.recomendada,
    texto: `LISTA ABIERTA (${r.paso === 'paleta' ? 'colores' : 'tipos de letra'}${parte}): ${l.opciones.map((o) => `${o.letra} = ${r.paso === 'paleta' ? o.nombre : o.titulos === o.cuerpo ? o.titulos : `${o.titulos} en títulos y ${o.cuerpo} en textos`}`).join('; ')}; ${l.disenador} = que decida el diseñador. Recomendada: ${l.recomendada || '-'}` };
}

/** Los diseños entre los que escoge: los nuevos que se le mandaron y no ha contestado, o los suyos. */
export const disenosDe = (brief = {}) => (brief.marca?.propuestas_nuevas?.estado === 'mostradas' ? { ...brief.marca.propuestas_nuevas, nuevos: true } : brief.marca?.propuestas || {});
/** Se le preguntó qué no le gustó de sus diseños y todavía no contesta (vale 3 días). */
export const rechazoAbierto = (brief = {}) => { const r = brief.marca?.rediseno_pendiente; return !!r && Date.now() - new Date(r.desde).getTime() < 3 * 864e5; };
const TRAMITE = { buscar: 'buscando cuál comprar: espera que diga un nombre', opciones: 'se le enseñaron direcciones para comprar: espera que escoja', opciones_aparte: 'se le enseñaron direcciones para comprar: espera que escoja', titularidad: 'espera que diga a nombre de quién queda', traspaso_email: 'espera el correo para pasársela', cotizar: 'viendo el precio', acuerdos: 'espera que escriba "acepto" a las condiciones', pago_pendiente: 'espera su pago', pago_vencido: 'su liga de pago venció', esperando_cambios: 'espera que cambie el registro A en su proveedor', conectando: 'conectándose', lista: 'ya funciona', pospuesto: 'la dejó para después', abandonado: 'se quedó a medias', reembolsada: 'no se pudo registrar y se le regresó el dinero' };

/** Todo lo que la IA necesita ver, en texto. */
export function armarContexto({ brief = {}, historial = [], texto = '', fotos = 0, pagina = '', ultimo = '', preguntaEntrevista = '', activa = '' }) {
  const p = disenosDe(brief), lista = listaAbierta(brief), f = brief.tecnico?.dominio_flujo, pg = brief.pago_pagina;
  return [`NEGOCIO: ${brief.negocio?.nombre || ''} · ${brief.negocio?.giro_texto || ''}`,
    `LO QUE TIENE SU PÁGINA\n${pagina || '(no se pudo leer)'}`,
    `SUS DISEÑOS${p.nuevos ? ' (se los acabas de mandar, falta que escoja uno)' : ''}: ${(p.opciones || []).map((o) => `${o.etiqueta || o.letra} = ${o.nombre}`).join(', ') || '(ninguno)'}. ${p.nuevos ? 'Todavía no trabaja con ninguno de estos' : `Trabaja con: ${activa || p.elegido || '-'}`}`,
    brief.marca?.propuestas?.preguntando_final ? 'PREGUNTA DE CON CUÁL SE QUEDA: le preguntaste con cuál de sus diseños se queda para publicarlo; espera la letra.' : '',
    rechazoAbierto(brief) ? 'PREGUNTA SOBRE QUÉ NO LE GUSTÓ DE SUS DISEÑOS: abierta; con lo que conteste se le preparan otros.' : '',
    lista ? lista.texto : 'LISTA ABIERTA: (ninguna)',
    ultimo || 'ÚLTIMO CAMBIO A SU PÁGINA: (ninguno todavía)',
    f?.dominio || f?.estado ? `TRÁMITE DE SU DIRECCIÓN: ${f.dominio || ''} (${TRAMITE[f.estado] || f.estado})` : '',
    pg?.estado === 'pendiente' ? 'PAGO DE SU PÁGINA: pendiente' : '',
    preguntaEntrevista ? `ÚLTIMA PREGUNTA DE LA ENTREVISTA: ${preguntaEntrevista.slice(0, 500)}` : '',
    `CONVERSACIÓN (lo más nuevo al final)\n${historial.map((m) => `${m.rol === 'cliente' ? 'Cliente' : 'Ari'}: ${String(m.texto || '').slice(0, 700)}`).join('\n') || '(ninguna)'}`,
    `MENSAJE NUEVO DEL CLIENTE: ${texto || '(sin texto)'}${fotos ? ` [mandó ${fotos} foto(s) o archivo(s)]` : ''}`].filter(Boolean).join('\n\n');
}

const LIMPIO = (x) => String(x || '').trim();
/**
 * Cuida lo que se va a ejecutar; no reinterpreta. Quita lo que no existe (una opción que no está en la lista, un diseño que no
 * tiene), y si no queda nada devuelve null para que se atienda como antes.
 */
export function validarPlan(d, { brief = {}, texto = '', historial = [], hayPreguntaEditor = false } = {}) {
  if (!d || !Array.isArray(d.acciones)) return null;
  const lista = listaAbierta(brief), disenos = (disenosDe(brief).opciones || []).map((o) => String(o.etiqueta || o.letra).toUpperCase());
  const dicho = [texto, ...historial.map((m) => m.texto), brief.tecnico?.dominio_flujo?.dominio].join('\n').toLowerCase().replace(/\s+punto\s+/g, '.'); // dictado: "tacuara punto com"
  const acciones = [];
  for (const a0 of d.acciones) {
    const a = { ...a0, opcion: LIMPIO(a0.opcion), pedido: LIMPIO(a0.pedido), dominio: LIMPIO(a0.dominio).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''), letra_nombre: LIMPIO(a0.letra_nombre), respuesta: LIMPIO(a0.respuesta) };
    if (!SERVICIOS[a.servicio]) continue;
    if (a.servicio === 'elegir_de_lista') {
      const o = a.opcion.toUpperCase();
      if (!lista) continue;
      if (/^M[AÁ]S$/.test(o)) a.opcion = 'mas';
      else if (/^DISE/.test(o) || o === lista.disenador) a.opcion = 'disenador';
      else if (lista.letras.includes(o)) a.opcion = o; else continue;
    }
    if (a.servicio === 'elegir_diseno') { a.opcion = a.opcion.toUpperCase(); if (!disenos.includes(a.opcion)) a.servicio = 'ver_disenos'; }
    if (['mostrar_letras', 'poner_letra'].includes(a.servicio)) {
      if (!a.parte) a.parte = 'toda';
      // Una letra para algo que no es menú, títulos, textos, botones ni toda la página (una sección) la pone el editor.
      if (!PARTES_LETRA[a.parte] || (a.servicio === 'poner_letra' && !a.letra_nombre)) a.servicio = 'editar_pagina';
    }
    if (a.servicio === 'completar_pedido' && !hayPreguntaEditor) a.servicio = 'editar_pagina';
    if (['editar_pagina', 'completar_pedido'].includes(a.servicio) && !a.pedido) a.pedido = texto;
    // Una dirección que no escribió ni está en la conversación no se usa.
    if (a.servicio === 'direccion' && a.dominio && (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(a.dominio) || !dicho.includes(a.dominio))) a.dominio = '';
    if (['contestar', 'fuera_de_alcance'].includes(a.servicio) && !a.respuesta) continue;
    // Dos veces lo mismo no se ejecuta dos veces; dos ediciones van en una.
    const ya = acciones.find((x) => x.servicio === a.servicio);
    if (ya && a.servicio === 'editar_pagina') { if (!ya.pedido.includes(a.pedido)) ya.pedido = `${ya.pedido}\n${a.pedido}`; continue; }
    if (ya && !['mostrar_letras', 'poner_letra'].includes(a.servicio)) continue;
    acciones.push(a);
  }
  const pregunta = LIMPIO(d.pregunta);
  // Un solo cambio: al editor le llega el mensaje completo, tal cual lo escribió, para que no se pierda nada de lo que pidió.
  if (acciones.length === 1 && ['editar_pagina', 'completar_pedido'].includes(acciones[0].servicio) && LIMPIO(texto)) acciones[0].pedido = LIMPIO(texto) + (acciones[0].pedido.match(/\s*\([^()]*\)\s*$/)?.[0] && !LIMPIO(texto).includes(acciones[0].pedido.match(/\([^()]*\)\s*$/)[0]) ? ` ${acciones[0].pedido.match(/\([^()]*\)\s*$/)[0]}` : '');
  if (!acciones.length && !pregunta) return null;
  return { entendido: LIMPIO(d.entendido).slice(0, 400), acciones, pregunta: acciones.length ? '' : pregunta };
}

// Quien interpreta (30-dic-2026, 162 mensajes de prueba con el modelo de verdad): qwen4-max acertó 156 en 2.3 s; el que usa Ari
// en la entrevista, 137 en 1.3 s. Si el primero no contesta, se intenta con el de Ari.
const INTERPRETA = () => process.env.INTERPRETE_MODELO || 'qwen4-max';
/** Entiende un mensaje con el contexto ya armado. (chat: solo ese modelo, para comparar.) */
export async function interpretarContexto(contenido, { chat } = {}) {
  if (chat !== undefined) return pedirCon(contenido, chat);
  try { return await pedirCon(contenido, INTERPRETA()); } catch (err) { console.error('[interprete]', err.message, '· se intenta con el de Ari'); return pedirCon(contenido, null); }
}
async function pedirCon(contenido, chat) {
  const r = await pedirJSON({ system: SISTEMA, contenido, schema: ESQUEMA, model: MODELO_ARI, max_tokens: 2500, timeoutMs: 45000, ...(chat ? { chat, max_tokens: 5000, timeoutMs: 30000 } : {}) });
  return r.data;
}

/** Lee la conversación y la página de este cliente y decide. null si la IA no contestó o no hay nada claro que ejecutar. */
export async function interpretar(e, brief, { texto = '', fotos = 0, sv = null, activa = '', preguntaEntrevista = '' } = {}, deps = {}) {
  const pedir = deps.pedir || interpretarContexto;
  const [mensajes, ultimo] = await Promise.all([db.ultimosMensajes(e.id, 16).catch(() => []), import('./cambios.js').then((C) => C.contextoPagina(e.id)).catch(() => '')]);
  let pagina = '';
  if (sv) {
    try {
      const { renderSitio } = await import('../panel/sitios.js');
      const dz = sv.contenido?.diseno || {};
      const de = brief.marca?.propuestas?.opciones?.find((o) => (o.etiqueta || o.letra) === (activa || brief.marca?.propuestas?.elegido))?.tipografia;
      pagina = hechosDePagina(await renderSitio(sv, { previa: true }), { fuentes: dz.fuentes || de || null, partes: dz.letras_partes || {}, dominio: sv.dominio });
    } catch (err) { console.error('[interprete] página', err.message); }
  }
  const historial = mensajes.map((m) => ({ rol: m.rol, texto: m.transcripcion || m.contenido || '' }));
  // Lo que acaba de escribir ya está guardado: no se repite como conversación.
  if (historial.at(-1)?.rol === 'cliente' && historial.at(-1).texto.trim() === String(texto).trim()) historial.pop();
  try {
    const d = await pedir(armarContexto({ brief, historial, texto, fotos, pagina, ultimo, preguntaEntrevista, activa }));
    const plan = validarPlan(d, { brief, texto, historial, hayPreguntaEditor: /PREGUNTA ABIERTA DEL EDITOR/.test(ultimo) });
    await db.evento(e.id, 'mensaje_interpretado', { texto: String(texto).slice(0, 300), entendido: plan?.entendido || d?.entendido || null, acciones: plan?.acciones || [], pregunta: plan?.pregunta || null }).catch(() => {});
    return plan;
  } catch (err) {
    console.error('[interprete]', err.message);
    await db.evento(e.id, 'interprete_error', { error: String(err.message || err).slice(0, 300) }).catch(() => {});
    return null;
  }
}
