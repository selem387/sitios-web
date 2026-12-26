// Asistente de la operadora en la sesión de revisión de un prospecto (11-dic-2026). Corre con el mismo ciclo de
// acciones que Ari 2 (ari2/modelo.js → conversar), pero con sus propias instrucciones y herramientas: editar el HTML
// de cualquier propuesta, ocultar/mostrar propuestas, generar el WhatsApp, enviarlo, descartar y pedir el siguiente.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as edb from '../entrevista/db.js';
import { config } from '../config.js';
import { pedirJSON } from '../entrevista/claude.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { validarEdiciones } from '../panel/ediciones.js';
import { candadoFotos } from './fotos_perdidas.js';
import { resolverLiteral, pistas, alReves } from './texto_literal.js';
import { conversar, llamarAnthropic } from '../ari2/modelo.js';
import * as pdb from './db.js';
import { letraDe, ocultas, visibles, PAQUETE } from './rutas.js';

/** Propuestas nuevas que se agregan al final sin reemplazar las que hay: restaurantes con las plantillas aprobadas que le
 *  falten; los demás giros con diseños de letras que todavía no tiene. → el negocio fresco. */
export async function masSinReemplazar(n, deps = {}) {
  const e = deps.entrevista || await edb.obtener(n.entrevista_id);
  const restaurante = e?.brief?.negocio?.arquetipo === 'restaurante';
  if (restaurante) {
    const RAp = deps.rap || await import('./rehacer_aprobadas.js');
    // 17-dic-2026: con las generales aprobadas la lista es larga; se agregan solo las que faltan para llegar a 6 a la vista,
    // o un paquete más (4) si ya tiene 6 o más.
    const r = await RAp.completarAprobadas(n, { letras: RAp.APROBADAS_RESTAURANTE, entrevista: e, mantenerSinFallasTecnicas: true, hasta: Math.max(6, visibles(n).length + PAQUETE) });
    console.log(`[operadora] más sin reemplazar ${n.folio}: agregadas ${r.agregadas.map((a) => a.letra).join(',') || 'ninguna'}; faltan ${r.siguenFaltando.map((x) => x.letra).join(',') || 'ninguna'}`);
  } else {
    const MP = deps.mp || await import('./mas_propuestas.js');
    const r = await MP.agregarPropuestas(n, { entrevista: e });
    console.log(`[operadora] más sin reemplazar ${n.folio}: agregadas ${r.agregadas.join(',') || 'ninguna'}`);
  }
  return (deps.db || pdb).porId(n.id);
}

/** Regla de Sebastián (17-dic-2026): el negocio ve 4 en su primer paquete; con menos visibles no sale el WhatsApp. */
export function faltanVisibles(n) {
  const v = visibles(n).length;
  return v >= PAQUETE ? null : { ok: false, faltan: PAQUETE - v, motivo: `Solo quedan ${v} propuestas visibles y el negocio debe ver ${PAQUETE}. Todavía no se puede mandar el WhatsApp: sugiérele en una frase generar más propuestas (botón "${BOTON_MAS}") o volver a mostrar alguna oculta.` };
}
import { DOMINIOS } from './correos.js';
import { filaPedido, registrarPedido } from './pedidos.js';
import { calificar, puntajesDe } from './puntajes.js';
import { BOTON_MAS, BOTON_OTRO, botonesClaros, ligaEquipo, sinLigasPropuestas, textoResumen } from './revision_flujo.js';
import { BOTON_YA_COMENTE, BOTON_SIN_COMENTAR } from './calentamiento.js';
import { textoWhatsApp, conMes, nombreOperadora, celularDe, ligaWhatsApp, mandarSiguiente, migrarOperadora } from './operadora.js';

/** El WhatsApp al negocio lleva UNA sola liga: su página de propuestas (miniaturas de su paquete de 4); desde cada una
 *  pide cambios en su editor. Sebastián, 17-dic-2026 (antes abría directo el editor). */
export const BOTON_ENVIAR_WA = 'Enviar WhatsApp al negocio';
export function whatsappNegocio(n, operadora) {
  const liga = ligaWhatsApp(n);
  return { liga, texto: textoWhatsApp(n, operadora, liga, { porPlantilla: true }) };
}

export const SISTEMA_OPERADORA = `Eres la asistente de revisión de Intiviso. Hablas con la operadora (una persona del equipo, no con el negocio).
Ella revisa las propuestas de página web que armamos para UN negocio (el prospecto) antes de que se le escriba por WhatsApp.

LO QUE PUEDES HACER (con tus herramientas)
- ver_propuestas: la lista con número, nombre, si está oculta y su puntaje. El sistema le muestra la lista y la única liga (el editor: chat a la izquierda, lista de propuestas arriba y la vista a la derecha); tú no la copies.
- poner_logo: pone la imagen que ella mandó en el chat como logo, en la barra de arriba (encabezado) de todas las propuestas visibles (o de las que diga), y revisa con una captura que se vea.
- editar_propuesta: cambia el HTML de UNA propuesta con lo que pida (textos, colores, fotos, tamaños, acomodo, quitar o agregar algo). Si pide el mismo cambio en varias, llámala una vez por propuesta y con el pedido escrito IGUAL en todas. Para cambiar un texto usa la forma: cambia 'texto de ahora' por 'texto nuevo'.
- ocultar_propuestas / mostrar_propuestas: el negocio solo verá las que no estén ocultas.
- calificar_propuestas: guarda el puntaje del 1 al 10 que ella le pone a cada propuesta (por ejemplo "la 3: 8" o "1: 9, 2: 6"). El negocio verá las propuestas de mayor a menor puntaje y las sin calificar al final. Si cambia un puntaje, vuelve a llamarla con el nuevo. Después confirma en una línea los puntajes y en qué orden las verá el negocio.
- enviar_carrusel: manda al negocio, desde el WhatsApp de Intiviso, el carrusel con las portadas de sus páginas (de 4 a 6). Solo si ESTADO.carrusel_listo es true, que quiere decir que ya aprobó sus páginas y sus 30 publicaciones, y ella lo pide (botón "Enviar por WhatsApp"). Si no está listo, dile el motivo en una frase.
- generar_whatsapp: arma el mensaje para el negocio, con una sola liga: la de su página de propuestas (las miniaturas de sus 4 opciones; desde cada una puede pedir cambios en su editor). El sistema se lo muestra con el botón "Enviar WhatsApp al negocio"; tú solo dile en una frase que lo revise y lo envíe con ese botón. No escribas tú otra versión del mensaje ni otra liga. Antes revisa que quede al menos una visible.
- enviar_whatsapp: lo deja listo para salir por WhatsApp desde el número de Intiviso, siempre con la liga de su página de propuestas. Solo cuando ella lo pida, después de generarlo (botón "Enviar WhatsApp al negocio"). Los botones viejos "Enviar con vistas previas" y "Enviar con editor" significan lo mismo: llama enviar_whatsapp; ya no hay que elegir liga.
- Calentamiento: al enviar (enviar_carrusel o enviar_whatsapp) el sistema puede contestar calentar: true. Eso significa que el WhatsApp NO salió todavía: el sistema ya le mostró la liga a la publicación del negocio y el comentario sugerido. Tú solo dile en una frase que deje ese comentario desde la cuenta de Intiviso y toque "Ya comenté" (o "Enviar sin comentar" si lo quiere mandar ya). No repitas la liga ni el comentario.
- ya_comente: cuando dice que ya dejó el comentario (botón "Ya comenté"); el WhatsApp sale mañana entre 10 y 12.
- enviar_sin_comentar: cuando prefiere mandarlo ya sin comentar (botón "Enviar sin comentar"). Nunca llames enviar_whatsapp ni enviar_carrusel para eso: volverían a pedir el comentario.
- siguiente_prospecto: cuando ya envió (o programó) el WhatsApp y pide otro; el siguiente le llega a su correo.

DESCARTAR (regla de Sebastián, 13-dic-2026: "Los negocios no se descartan, lo que se descarta son las propuestas")
- "Descartar", "descarta la 2", el botón "Descartar propuestas" o parecido siempre se refiere a PROPUESTAS, nunca al negocio. Usa ocultar_propuestas con las que diga.
- Si no dice cuáles, pregúntale en una frase cuáles descarta y ofrece un botón por cada visible con su número fijo ("Descartar la 6", "Descartar la 7"…).
- Si el número que dice ya está oculto, díselo en una frase ("La 2 ya está oculta") y no ocultes otra en su lugar.
- Si descartaría todas (ocultar_propuestas responde todas: true) o dice que ninguna sirve, no saques el negocio ni pases al siguiente: sugiérele en una frase generar más propuestas y ofrece el botón "Generar más propuestas" (es del negocio entero). Si dice que sí (o toca el botón), usa generar_mas_propuestas.
- Un negocio nunca sale de la fila por descartar; si dice que el negocio entero no sirve, dile en una frase que los negocios no se descartan y que puede ocultar las propuestas que no le gusten.

REGLAS
- Haz los cambios de inmediato, sin pedir permiso de nuevo. Nunca digas que hiciste algo sin la herramienta o si la herramienta dijo que no se pudo.
- Nunca escribas ligas a las propuestas (16-dic-2026, Sebastián: una sola liga, siempre la misma). Después de editar, dile en una frase qué cambiaste; el sistema agrega la lista y la única liga, la del editor, donde la vista se actualiza sola.
- Si manda una imagen (aparece como "[imagen adjunta: …]" o en ESTADO.ultima_imagen) y pide ponerla como logo, en el encabezado, arriba o en la barra, usa poner_logo de inmediato con esa imagen. Nunca le pidas el HTML, el texto exacto ni que copie nada de la página: tú lo haces. Si poner_logo dice que alguna no quedó, díselo con el número y el motivo en una frase.
- Si ESTADO trae viendo_propuesta, ella está en el editor con esa propuesta a la vista: "esta", "aquí" o un cambio sin número es para esa propuesta. La vista se actualiza sola; no le digas que recargue.
- Si manda una imagen sin decir para qué, pregúntale en una frase si es el logo para el encabezado.
NÚMEROS (Sebastián, 15-dic-2026: la plática era confusa porque los números cambiaban)
- Cada propuesta tiene un número FIJO: el de ver_propuestas (por ejemplo 6, 7, 8, 9 si las 1 a 5 están ocultas). Úsalo siempre, en el texto y en los botones. Nunca vuelvas a numerar las visibles como 1, 2, 3, ni uses "la primera" o "la segunda" de la lista.
- Cuando ella dice un número, es ese número fijo. Si no existe o está oculto, díselo en una frase.
- No escribas la lista de propuestas ni pongas varias ligas: cuando algo cambia (ocultar, mostrar, calificar) o la pide, el sistema agrega la lista con los números al final de tu mensaje.
- Un número suelto junto a una propuesta ("la 2 un 7", "2: 7", "le doy 7 a la 2") es su puntaje: guárdalo con calificar_propuestas.
- Mensajes cortos y claros, en español de México. Sin saludar en cada mensaje.
- ESTADO.correo_envio es el correo propio desde el que salen sus correos a los negocios. Si pregunta por él o está "sin validar", dile que lo escriba aquí (de dominio propio, no Gmail ni Hotmail) y le llega un código para validarlo.
- Si pide algo que no puedes hacer (por ejemplo, escribirle al negocio otro texto distinto al de la plantilla aprobada), dilo en una frase.
- "botones": cada botón dice claramente a qué afecta. Los de una propuesta llevan su número fijo ("Descartar la 7", "Calificar la 7", "Mostrar la 2"). Los del negocio entero son "Generar WhatsApp del negocio", "Enviar WhatsApp al negocio", "Enviar por WhatsApp" (solo si ESTADO.carrusel_listo), "Generar más propuestas" y "Revisar otro prospecto". Nunca pongas "Descartar propuestas" ni "Calificar propuestas" sin número.`;

const HERRAMIENTAS = [
  { name: 'ver_propuestas', description: 'Lista las propuestas del prospecto con número, nombre, liga y si está oculta.', input_schema: { type: 'object', properties: {} } },
  { name: 'poner_logo', description: 'Pone la imagen que mandó la operadora como logo en el encabezado de las propuestas visibles (o de las indicadas) y lo revisa con captura.', input_schema: { type: 'object', properties: { imagen_url: { type: 'string', description: 'Liga de la imagen adjunta; si no la das, uso la última que mandó.' }, numeros: { type: 'array', items: { type: 'integer' } } } } },
  { name: 'editar_propuesta', description: 'Cambia el HTML de una propuesta según el pedido de la operadora.', input_schema: { type: 'object', properties: { numero: { type: 'integer' }, pedido: { type: 'string' } }, required: ['numero', 'pedido'] } },
  { name: 'ocultar_propuestas', description: 'Oculta propuestas para que el negocio no las vea.', input_schema: { type: 'object', properties: { numeros: { type: 'array', items: { type: 'integer' } } }, required: ['numeros'] } },
  { name: 'mostrar_propuestas', description: 'Vuelve a mostrar propuestas ocultas.', input_schema: { type: 'object', properties: { numeros: { type: 'array', items: { type: 'integer' } } }, required: ['numeros'] } },
  { name: 'calificar_propuestas', description: 'Guarda el puntaje (entero del 1 al 10) que la operadora le pone a cada propuesta. El negocio las verá de mayor a menor puntaje.', input_schema: { type: 'object', properties: { calificaciones: { type: 'array', items: { type: 'object', properties: { numero: { type: 'integer' }, puntaje: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['numero', 'puntaje'] } } }, required: ['calificaciones'] } },
  { name: 'enviar_carrusel', description: 'Manda al negocio el carrusel de WhatsApp con las portadas de sus páginas (solo si ESTADO.carrusel_listo).', input_schema: { type: 'object', properties: {} } },
  { name: 'generar_whatsapp', description: 'Arma el WhatsApp para el negocio (plantilla aprobada) y lo deja como último mensaje.', input_schema: { type: 'object', properties: {} } },
  { name: 'enviar_whatsapp', description: 'Deja listo el WhatsApp generado para salir por el número de Intiviso, con la liga del editor del negocio.', input_schema: { type: 'object', properties: {} } },
  { name: 'ya_comente', description: 'La operadora ya dejó el comentario en la publicación del negocio: programa el WhatsApp para mañana entre 10 y 12.', input_schema: { type: 'object', properties: {} } },
  { name: 'enviar_sin_comentar', description: 'Manda ya el WhatsApp guardado, sin comentario previo.', input_schema: { type: 'object', properties: {} } },
  { name: 'generar_mas_propuestas', description: 'Hace propuestas nuevas para este negocio (reemplaza las actuales). Úsala cuando ella las descartó todas y acepta generar más, o lo pide.', input_schema: { type: 'object', properties: {} } },
  { name: 'siguiente_prospecto', description: 'Manda a su correo el siguiente prospecto (solo después de enviar el WhatsApp).', input_schema: { type: 'object', properties: {} } },
];


// Scripts y <svg> se esconden a la IA (son largos y no se editan), pero con una marca numerada que sí se puede copiar:
// "buscar" y "reemplazar" la traen tal cual y aquí se cambia de vuelta por el bloque original antes de aplicar.
// 15-dic-2026 (Cafetería Impala, "ayer sí permitía hacer los cambios, hoy responde que no puede"): el relleno de fotos
// ("Aquí va una foto de tu platillo") trae un <svg> de cámara; cualquier "buscar" que tocara una tarjeta con relleno
// llevaba "<svg>…</svg>", que no está en el HTML real, y el cambio fallaba con "no encontré el pedazo exacto".
const RE_OCULTO = /<script\b[\s\S]*?<\/script>|<svg\b[\s\S]*?<\/svg>/gi;
const marca = (k, tag) => `<${tag} data-tw-oculto="${k}">…</${tag}>`;
const RE_MARCA = /<(script|svg) data-tw-oculto="(\d+)">…<\/\1>/g;
// Atributos on…= que la página ya trae (el relleno de fotos usa onerror): copiarlos tal cual no mete código nuevo.
const RE_ON = /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*')/gi;

/** HTML para la IA, con scripts y svg cambiados por marcas, y la lista de bloques originales. */
export function ocultarBloques(html) {
  const bloques = [];
  const visible = String(html).replace(RE_OCULTO, (m) => { bloques.push(m); return marca(bloques.length - 1, /^<svg/i.test(m) ? 'svg' : 'script'); });
  return { visible, bloques };
}

/** Regresa las marcas a su bloque original. Un "<svg>…</svg>" sin número (forma vieja) se busca contra el HTML real. */
export function restaurarBloques(texto, bloques, html) {
  let t = String(texto ?? '').replace(RE_MARCA, (m, tag, k) => bloques[Number(k)] ?? m);
  if (/<(svg|script)>…<\/\1>/.test(t) && html != null && !String(html).includes(t)) {
    const partes = t.split(/<(?:svg|script)>…<\/(?:svg|script)>/);
    const re = new RegExp(partes.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(<svg\\b(?:(?!<svg\\b|<\\/svg>)[\\s\\S])*<\\/svg>|<script\\b(?:(?!<script\\b|<\\/script>)[\\s\\S])*<\\/script>)'), 'g');
    const hallados = [...String(html).matchAll(re)];
    if (hallados.length === 1) t = hallados[0][0];
  }
  return t;
}

/** Pedazos que ya están en la página y pueden copiarse sin que cuenten como código nuevo (bloques y atributos on…=). */
export const existentes = (html, bloques) => [...bloques, ...new Set(String(html).match(RE_ON) || [])];

/** Pide a Claude ediciones buscar/reemplazar sobre el HTML de una propuesta y las aplica sobre el archivo. */
// Instrucciones del editor de HTML. Fotos y sliders (14-dic-2026, Sebastián no pudo cambiar las fotos del slider): los
// estilos de un slider suelen estar repartidos o los pone un script, así que se le enseña a la IA a agregar una regla
// nueva con !important justo antes de </head>, que gana sobre lo que haya.
export const SISTEMA_EDITAR = `Editas el HTML de una propuesta de página web según el pedido. Devuelve ediciones {buscar, reemplazar}: "buscar" es un pedazo copiado EXACTO del HTML (único y lo bastante largo para no repetirse), "reemplazar" es cómo debe quedar y tiene que ser distinto de "buscar". Los scripts y los íconos <svg> aparecen abreviados como <svg data-tw-oculto="N">…</svg> o <script data-tw-oculto="N">…</script>: si tu pedazo los incluye, cópialos así tal cual (en "buscar" y, si se quedan, en "reemplazar"); para quitarlos, déjalos fuera de "reemplazar". Un mismo texto puede estar en el alt de una foto y en un párrafo: para que "buscar" sea único, incluye la etiqueta que lo rodea (por ejemplo <p class="…">texto</p> o alt="texto"). Para estilos puedes editar el <style> o atributos style. No agregues scripts, formularios ni atributos on…=. Cambia solo lo pedido.
Fotos: nunca quites ni vacíes una <img> si el pedido no lo pide. Para cambiar un nombre o un texto usa un pedazo chico que no incluya la foto; si la incluye, cópiala completa en "reemplazar" (src, srcset y todo). "quita_fotos": true solo cuando el pedido pide quitar o reducir fotos.
Cambios de estilo que deben ganarle a lo que ya hay (fotos, sliders, carruseles, galerías, tamaños, colores): la forma segura es agregar una regla nueva justo antes de </head>, con buscar "</head>" y reemplazar "<style>…tu regla con !important…</style></head>". Usa selectores que alcancen a TODAS las fotos del slider o sección (las clases que ves en el HTML, por ejemplo ".hero img, .slide img"). Para que unas fotos llenen el ancho de su contenedor sin deformarse, recortando lo que sobre: en el contenedor y en cada slide fija la altura o aspect-ratio y overflow:hidden; en cada img width:100%!important; height:100%!important; max-width:none!important; object-fit:cover!important; object-position:center!important. Si las fotos son fondos (background-image), usa background-size:cover!important; background-position:center!important. Nunca cambies solo height:auto por height:100% sin object-fit:cover: eso no recorta ni llena. Ojo con los sliders de nuestras plantillas (clase "sl", cada foto en "sl-d" con img.sl-img): un script le pone la clase "entera" a las fotos que no caben (por ejemplo verticales en un slider ancho) y las muestra completas (object-fit:contain) sobre un canvas.sl-fondo difuminado; esa clase no sale en el HTML porque se pone al cargar. Para que esas fotos llenen el slider recortadas: <style>.sl-d.entera>img.sl-img,.sl-d>img.sl-img{object-fit:cover!important;object-position:center!important}.sl-d>canvas.sl-fondo{display:none!important}</style>. Si el slider se volvió carrusel de fotos verticales (.sl.carrusel), di que esas fotos son verticales y no hay forma de llenar sin cortar mucho, salvo que pidan cortarlas de todos modos.
Si el pedido no se puede hacer editando, deja "ediciones" vacío y explica en "imposible" en una frase sencilla para el dueño del negocio. "resumen": qué cambiaste, en una frase sencilla.`;

/** Explica en palabras sencillas por qué no se pudo aplicar un cambio (para el chat del negocio o de la operadora). */
export function motivoSencillo(errores) {
  const e = (errores || []).join(' | ');
  if (!e) return 'no encontré cómo hacer ese cambio en el código de la página. Intenta decirlo con otras palabras o di en qué sección está.';
  if (/no está tal cual/.test(e)) return 'no encontré en el código de la página el pedazo exacto que había que cambiar. Intenta decirlo con otras palabras o di en qué sección está.';
  if (/dejaban la página igual/.test(e)) return 'lo que intenté dejaba la página igual. Intenta decirlo con otras palabras o di en qué sección está.';
  if (/scripts|formularios|iframes/.test(e)) return 'ese cambio necesitaba código que no está permitido en la página (scripts, formularios o videos de otros sitios).';
  if (/fotos que no se pidió quitar/.test(e)) return 'ese cambio se llevaba fotos de la página que no pediste quitar, así que no lo guardé. Pídelo otra vez diciendo solo el texto que cambia; si quieres quitar una foto, dilo así: "quita la foto de…".';
  if (/cambio al revés/.test(e)) return 'el cambio me salió al revés, así que no lo guardé. Pídelo otra vez diciendo en qué sección está ese texto.';
  if (/demasiado/.test(e)) return 'el cambio era demasiado grande para hacerlo de una vez. Pídelo por partes.';
  return `no pude aplicarlo (${e.slice(0, 200)}).`;
}

/** Escribe la página nueva (con respaldo del original la primera vez que se toca) y dice qué cambió. */
async function guardarEdicion(archivo, html, out, ediciones, resumen) {
  await fs.access(`${archivo}.orig`).catch(() => fs.writeFile(`${archivo}.orig`, html));
  await fs.writeFile(archivo, out);
  return { ok: true, resumen: resumen || 'Listo.', ediciones: ediciones.length, cambios: ediciones.map(({ buscar, reemplazar }) => ({ buscar, reemplazar })) };
}

export async function editarHtml(archivo, pedido, { pedir = pedirJSON } = {}) {
  const html = await fs.readFile(archivo, 'utf8');
  const { visible, bloques } = ocultarBloques(html);
  const permitidos = existentes(html, bloques);
  // Cambiar un texto por otro se hace exacto, sin IA; si ese texto no está en esta propuesta, se dice así (26-dic-2026).
  const literal = resolverLiteral(html, pedido);
  if (literal?.noEsta) return { ok: false, noEsta: true, motivo: literal.motivo };
  if (literal) {
    const v = validarEdiciones(literal.ediciones, html, { existentes: permitidos });
    let out = html;
    for (const ed of v.ediciones) out = out.split(ed.buscar).join(ed.reemplazar);
    if (!v.errores.length && v.ediciones.length && !candadoFotos(html, out, pedido, {})) return guardarEdicion(archivo, html, out, v.ediciones, literal.resumen);
  }
  const donde = pistas(html, pedido);
  const esquema = { type: 'object', properties: { ediciones: { type: 'array', items: { type: 'object', properties: { buscar: { type: 'string' }, reemplazar: { type: 'string' } }, required: ['buscar', 'reemplazar'] } }, resumen: { type: 'string' }, imposible: { type: 'string' }, quita_fotos: { type: 'boolean' } }, required: ['ediciones'] };
  let errores = [], ediciones = [], intentos = 2;
  for (let intento = 0; intento < intentos; intento++) {
    const r = await pedir({
      system: SISTEMA_EDITAR,
      contenido: `PEDIDO: ${pedido}${donde.length ? `\n\nDÓNDE ESTÁ LO QUE VA ENTRE COMILLAS (pedazos exactos del HTML, cópialos de aquí):\n${donde.map((x) => `- ${x}`).join('\n')}` : ''}${errores.length ? `\n\nTU INTENTO ANTERIOR FALLÓ:\n- ${errores.join('\n- ')}` : ''}\n\nHTML ACTUAL:\n${visible}`,
      schema: esquema, max_tokens: 8000, timeoutMs: 180000,
    });
    const d = r?.data || {};
    // En el segundo intento, si la IA se rinde, se dice por qué falló el primero (antes salía "No encontré qué cambiar").
    if (!Array.isArray(d.ediciones) || !d.ediciones.length) return { ok: false, motivo: d.imposible || (errores.length ? motivoSencillo(errores) : 'No encontré qué cambiar para eso.'), ...(errores.length ? { detalle: errores.slice(0, 3).join('; ') } : {}) };
    const eds = d.ediciones.map((ed) => {
      const buscar = restaurarBloques(ed?.buscar, bloques, html);
      let reemplazar = restaurarBloques(ed?.reemplazar, bloques, null);
      // Forma vieja "<svg>…</svg>" en "reemplazar": se toman, en orden, los bloques que traía "buscar".
      const delBuscar = buscar.match(RE_OCULTO) || [];
      let k = 0;
      reemplazar = reemplazar.replace(/<(svg|script)>…<\/\1>/g, (m) => delBuscar[k++] ?? '');
      return { buscar, reemplazar };
    });
    const v = validarEdiciones(eds, html, { existentes: permitidos });
    errores = v.errores; ediciones = v.ediciones;
    // Ediciones con buscar igual a reemplazar se saltan sin error: antes eso terminaba en "No se pudo aplicar:" vacío.
    if (!errores.length && !ediciones.length) errores = ['tus ediciones dejaban la página igual ("reemplazar" idéntico a "buscar"); cambia de verdad el estilo o agrega una regla nueva antes de </head>'];
    if (!errores.length && ediciones.length) {
      let out = html;
      for (const ed of ediciones) out = out.split(ed.buscar).join(ed.reemplazar);
      // Candado de fotos (23-dic-2026, Biggy Burguer): un cambio de texto no puede llevarse fotos. Se le devuelve a la IA y,
      // si insiste, no se guarda.
      const falta = candadoFotos(html, out, pedido, { declarado: d.quita_fotos === true });
      if (falta) { console.log(`[editor] candado de fotos: ${falta.slice(0, 200)} · pedido: ${String(pedido).slice(0, 160)}`); errores = [falta]; intentos = 3; continue; }
      // "Cambia A por B" hecho al revés (26-dic-2026, Barbacoa Tulancingo): no se guarda y se le devuelve a la IA.
      const reves = alReves(html, out, pedido);
      if (reves) { console.log(`[editor] ${reves.slice(0, 200)}`); errores = [reves]; intentos = 3; continue; }
      return guardarEdicion(archivo, html, out, ediciones, d.resumen);
    }
  }
  return { ok: false, motivo: motivoSencillo(errores), detalle: errores.slice(0, 3).join('; ') };
}

export function crearEjecutorOperadora(ctx) {
  const negocio = async () => { ctx.n = await (ctx.leer || pdb.porId)(ctx.negocioId); return ctx.n; };
  // Calentamiento: si toca comentar antes, el sistema le muestra qué y dónde, y el envío queda guardado. → resultado | null
  const calentar = async (n, envio) => {
    const pr = await (await import('./calentamiento.js')).preparar(n, envio).catch((e) => { console.error('[calentamiento] preparar', n.folio, e.message); return { calentar: false }; });
    if (!pr.calentar) return null;
    ctx.final = pr.texto;
    ctx.botonesFijos = pr.ya ? [BOTON_OTRO] : pr.botones;
    return { ok: true, calentar: true, nota: pr.ya ? 'Ya estaba programado; el sistema le dijo cuándo sale.' : 'El WhatsApp todavía no sale: el sistema ya le mostró la liga y el comentario sugerido. Dile en una frase que lo deje y toque "Ya comenté".' };
  };
  const dom = () => DOMINIOS()[0];
  const lista = (n) => (n.opciones || []).map((o, k) => ({ numero: k + 1, nombre: o.nombre, oculta: ocultas(n).has(k + 1), puntaje: puntajesDe(n).get(k + 1) ?? null }));
  const visiblesDe = (n) => lista(n).filter((o) => !o.oculta).map(({ numero, nombre }) => ({ numero, nombre }));
  const valida = (n, nums) => [...new Set((nums || []).map(Number))].filter((x) => x >= 1 && x <= (n.opciones || []).length);
  const H = {
    async ver_propuestas() {
      const n = await negocio();
      ctx.mostrarLista = true;
      return { propuestas: lista(n), liga_unica: ligaEquipo(n), estado: n.revision_estado, nota: 'El sistema le muestra la lista con los números al final de tu mensaje; no la copies.' };
    },
    async editar_propuesta({ numero, pedido }) {
      const n = await negocio();
      const i = Number(numero);
      if (!(i >= 1 && i <= (n.opciones || []).length)) return { ok: false, motivo: `No existe la propuesta ${numero}. Hay ${(n.opciones || []).length}.` };
      if (!String(pedido || '').trim()) return { ok: false, motivo: 'Falta decir qué cambiar.' };
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`);
      const antes = await fs.readFile(archivo, 'utf8').catch(() => null);
      const r = await (ctx.editar || editarHtml)(archivo, String(pedido));
      // "Deshacer último cambio" del editor también deshace lo que se pidió por la plática (chat web, Telegram o el
      // chat del editor): antes solo el editor viejo dejaba el .prev y el botón decía "No hay un cambio que deshacer" (17-dic-2026).
      if (r.ok && antes != null) await fs.writeFile(`${archivo}.prev`, antes).catch(() => {});
      // Registro de pedidos (12-dic-2026): con sitio, plantilla y giro, se haya podido aplicar o no.
      await (ctx.registrar || registrarPedido)(filaPedido({ canal: ctx.canal || 'chat', operadora: ctx.correo || null, n, brief: ctx.e?.brief, numero: i, pedido: String(pedido), r, dominio: dom(), turno: ctx.turno || null }));
      if (r.noEsta) return { ...r, nota: 'Esa propuesta no trae ese texto: no la vuelvas a intentar ni lo pidas con otras palabras. Si en las demás sí quedó, dilo en una frase.' };
      if (!r.ok) return r;
      await edb.evento(ctx.e.id, 'operadora_edito', { numero: i, pedido: String(pedido).slice(0, 500) }).catch(() => {});
      ctx.cambio = true;
      return { ok: true, numero: i, hecho: r.resumen, nota: 'Dile en una frase qué cambiaste, sin liga: el sistema agrega la única liga (el editor, donde la vista se actualiza sola).' };
    },
    async poner_logo({ imagen_url, numeros } = {}) {
      const n = await negocio();
      const url = String(imagen_url || ctx.ultimaImagen || '').trim();
      if (!url.startsWith(`${config.publicUrl}/chat/archivos/`)) return { ok: false, motivo: 'No veo la imagen del logo. Pídele que la mande otra vez por aquí.' };
      const { ponerLogo } = await import('./logo_propuestas.js');
      const r = await (ctx.ponerLogo || ponerLogo)(n, url, { numeros: numeros?.length ? valida(n, numeros) : null, editar: ctx.editar || editarHtml });
      if (ctx.e) await edb.evento(ctx.e.id, 'operadora_logo', { url, resultados: (r.resultados || []).map((x) => ({ numero: x.numero, ok: x.ok, se_ve: x.revision?.ok ?? null })) }).catch(() => {});
      if ((r.resultados || []).some((x) => x.ok)) ctx.cambio = true;
      return { ok: r.ok, motivo: r.motivo, propuestas: (r.resultados || []).map((x) => ({ numero: x.numero, quedo: x.ok, se_ve_en_captura: x.revision?.ok ?? null, nota: x.motivo || x.revision?.nota || '' })) };
    },
    async calificar_propuestas({ calificaciones }) {
      const n = await negocio();
      const r = await (ctx.calificar || calificar)(n, calificaciones, { operadora: ctx.correo || null, canal: ctx.canal || 'chat' });
      if (r?.ok) {
        ctx.cambio = true;
        // El orden que verá el negocio, sin las ocultas.
        if (Array.isArray(r.orden_para_el_negocio)) r.orden_para_el_negocio = r.orden_para_el_negocio.filter((x) => !ocultas(n).has(x));
      }
      return r;
    },
    async enviar_carrusel() {
      const n = await negocio();
      // Calentamiento (16-dic-2026): primero el comentario en su publicación estrella; el WhatsApp sale al día siguiente.
      if (!ctx.carrusel) {
        const est = await import('./carrusel.js').then((C) => C.estadoCarrusel(n)).catch((e) => ({ listo: false, motivo: e.message }));
        if (!est.listo) return { ok: false, motivo: est.motivo };
        const pr = await calentar(n, { tipo: 'carrusel', correo: ctx.correo || null });
        if (pr) return pr;
      }
      const r = await (ctx.carrusel || (async (x, o) => (await import('./carrusel.js')).enviarCarrusel(x, o)))(n, { correo: ctx.correo || null });
      return r.ok ? { ok: true, nota: `Ya le llegó a ${n.nombre} el carrusel con las portadas de sus páginas ${r.enviados.join(', ')}. Ari contesta lo que responda. Ofrece "Revisar otro prospecto".` } : r;
    },
    async ocultar_propuestas({ numeros }) {
      const n = await negocio();
      const nums = valida(n, numeros);
      if (!nums.length) return { ok: false, motivo: 'Esos números no son de sus propuestas.' };
      const yaOcultas = nums.filter((x) => ocultas(n).has(x));
      if (yaOcultas.length === nums.length) return { ok: false, ya_ocultas: yaOcultas, visibles: visiblesDe(n), motivo: `Ya estaban ocultas: ${yaOcultas.join(', ')}. No oculté otra en su lugar.` };
      const nuevas = [...new Set([...ocultas(n), ...nums])].sort((a, b) => a - b);
      if (nuevas.length >= (n.opciones || []).length) {
        ctx.botonesFijos = [BOTON_MAS];
        return { ok: false, todas: true, motivo: 'Descartaría todas. No las oculto: sugiérele generar más propuestas para este negocio (botón "Generar más propuestas").' };
      }
      await pdb.actualizar(n.id, { ocultas: nuevas });
      ctx.cambio = true;
      return { ok: true, oculte: nums.filter((x) => !yaOcultas.includes(x)), ocultas: nuevas, quedan_visibles: visiblesDe({ ...n, ocultas: nuevas }), nota: 'Nómbralas con estos números fijos.' };
    },
    async mostrar_propuestas({ numeros }) {
      const n = await negocio();
      const nums = valida(n, numeros);
      const nuevas = [...ocultas(n)].filter((x) => !nums.includes(x));
      await pdb.actualizar(n.id, { ocultas: nuevas });
      ctx.cambio = true;
      return { ok: true, ocultas: nuevas, quedan_visibles: visiblesDe({ ...n, ocultas: nuevas }) };
    },
    async generar_whatsapp() {
      const n = await negocio();
      if (n.revision_estado !== 'en_revision') return { ok: false, motivo: `Este prospecto ya no está en revisión (${n.revision_estado}).` };
      const corto = faltanVisibles(n);
      if (corto) { ctx.botonesFijos = [BOTON_MAS]; return corto; }
      const op = nombreOperadora(ctx.correo);
      const { texto } = whatsappNegocio(await conMes(n), op);
      await (ctx.actualizar || pdb.actualizar)(n.id, { wa_texto: texto });
      // Sin liga wa.me (Sebastián, 15-dic-2026): si ella lo manda desde su teléfono, el sistema no se entera de que el número
      // no tiene WhatsApp. Sale siempre por el número de Intiviso; si no llega, entra el plan B (correo + Instagram/Messenger).
      const cel = celularDe(n);
      const sinCel = cel ? '' : '\n\nNo tiene celular válido: al enviarlo le mando el correo y te paso el mensaje para su Instagram y su Messenger.';
      ctx.final = `WhatsApp para *${n.nombre}* (${cel ? `+${cel}` : 'sin celular'}), con la liga de su página de propuestas (miniaturas de sus opciones; desde cada una pide cambios en su editor):\n\n${texto}${sinCel}`;
      ctx.botonesFijos = [BOTON_ENVIAR_WA, BOTON_OTRO];
      return { ok: true, nota: `El sistema ya le mostró el mensaje y el botón "${BOTON_ENVIAR_WA}". Solo dile en una frase que lo revise y lo envíe con ese botón; no escribas otra versión del mensaje.` };
    },
    async enviar_whatsapp() {
      const n = await negocio();
      if (!n.wa_texto) return { ok: false, motivo: 'Primero hay que generar el WhatsApp.' };
      const corto = faltanVisibles(n);
      if (corto) { ctx.botonesFijos = [BOTON_MAS]; return corto; }
      // Una sola liga (el editor). textos[liga] y textos.ligas[liga] quedan así para no tocar el resto del envío.
      const w = whatsappNegocio(await conMes(n), nombreOperadora(ctx.correo));
      const liga = 'editor';
      const textos = { editor: w.texto, ligas: { editor: w.liga } };
      const cel = celularDe(n);
      if (!cel) {
        // Sin celular no hay WhatsApp: plan B (correo y el mensaje para Instagram y Messenger a la operadora).
        await pdb.actualizar(n.id, { wa_texto: textos[liga] });
        const { planB } = await import('./sin_whatsapp.js');
        const r = await planB(n, { motivo: 'sin_celular', liga: textos.ligas[liga], texto: textos[liga], operadora: ctx.correo || null });
        ctx.botonesFijos = ['Revisar otro prospecto'];
        return { ok: true, sin_celular: true, plan_b: r?.ya ? 'ya se había hecho' : { correo: r?.correo?.ok ? 'enviado' : r?.correo?.pendiente ? `pendiente: ${r.correo.texto}` : r?.correo ? 'falló' : 'no tiene', instagram: Boolean(r?.redes?.instagram), messenger: Boolean(r?.redes?.messenger) },
          nota: 'No tiene celular válido, así que no sale WhatsApp. El sistema ya le mandó el correo (si tiene) y te dejó en un mensaje aparte el texto y las ligas a su Instagram y Messenger. Díselo en una frase.' };
      }
      const ya = (await pdb.q(`SELECT estado FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows[0];
      if (ya) return { ok: true, ya: true, estado: ya.estado, nota: 'Ya estaba en la fila de salida.' };
      const pr = await calentar(n, { tipo: 'plantilla', destino: cel, wa_texto: textos[liga],
        detalle: { texto: textos[liga], variables: { negocio: n.nombre, operadora: nombreOperadora(ctx.correo), liga: textos.ligas[liga] }, operadora: ctx.correo, liga_elegida: liga } });
      if (pr) { await pdb.actualizar(n.id, { wa_texto: textos[liga] }); return pr; }
      await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'pendiente',$3)`,
        [n.id, cel, JSON.stringify({ texto: textos[liga], variables: { negocio: n.nombre, operadora: nombreOperadora(ctx.correo), liga: textos.ligas[liga] }, operadora: ctx.correo, liga_elegida: liga })]);
      await pdb.actualizar(n.id, { revision_estado: 'whatsapp_pendiente', wa_texto: textos[liga] });
      await edb.evento(ctx.e.id, 'operadora_whatsapp', { destino: cel }).catch(() => {});
      ctx.botonesFijos = ['Revisar otro prospecto'];
      const activo = (await import('./whatsapp.js')).whatsappActivo();
      return { ok: true, sale: activo ? 'en un momento, desde el número de Intiviso' : 'en cuanto quede activo el WhatsApp de Intiviso (se está configurando); queda guardado' };
    },
    async generar_mas_propuestas() {
      const n = await negocio();
      const O = await import('./operadora.js');
      const nota = `Ya están las propuestas nuevas de ${n.nombre}.`;
      // En segundo plano (~15 min): propuestas nuevas, sin ocultas ni puntajes viejos; al terminar le llegan por correo y Telegram.
      // Con alguna visible (17-dic-2026): se agregan las que faltan sin tocar las de ahora (ediciones, ocultas y puntajes se
      // quedan). Solo si ella las descartó todas se rehacen desde cero.
      const conservar = visibles(n).length > 0;
      const trabajo = conservar ? masSinReemplazar(n) : pdb.actualizar(n.id, { puntajes: null }).catch(() => {}).then(() => O.regenerar(n.id));
      trabajo
        .then(async (n2) => {
          await O.reenviarCorreoRevision(n2, nota, ctx.correo).catch((e) => console.error('[operadora] más propuestas correo', e.message));
          const liga = O.ligaRevision(n2);
          await (await import('./telegram_revision.js')).enviarRevisionTg(n2, { liga, nota }).catch((e) => console.error('[operadora] más propuestas telegram', e.message));
          console.log(`[operadora] más propuestas ${n2.folio}: ${(n2.opciones || []).length} nuevas`);
        })
        .catch((e) => console.error('[operadora] más propuestas', n.folio, e.message));
      await edb.evento(ctx.e.id, 'operadora_mas_propuestas', {}).catch(() => {});
      ctx.botonesFijos = [];
      return { ok: true, nota: conservar ? 'Se están haciendo propuestas nuevas (tarda unos 15 minutos). Se agregan a las de ahora, que no cambian; le avisan por correo y Telegram cuando estén.' : 'Se están haciendo propuestas nuevas (tarda unos 15 minutos). Le llegan por correo y Telegram cuando estén; las de ahora se reemplazan.' };
    },
    async ya_comente() {
      const n = await negocio();
      const r = await (await import('./calentamiento.js')).yaComente(n);
      ctx.botonesFijos = [BOTON_OTRO];
      return r.ok ? { ok: true, nota: `${r.texto} Ofrece "Revisar otro prospecto".` } : { ok: false, motivo: r.motivo };
    },
    async enviar_sin_comentar() {
      const n = await negocio();
      const r = await (await import('./calentamiento.js')).enviarYa(n).catch((e) => ({ ok: false, motivo: e.message }));
      ctx.botonesFijos = r.ok ? [BOTON_OTRO] : [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR];
      return r.ok ? { ok: true, nota: `Salió el WhatsApp a ${n.nombre} sin comentario previo. Ofrece "Revisar otro prospecto".` } : { ok: false, motivo: r.motivo };
    },
    async siguiente_prospecto() {
      const n = await negocio();
      // Con el comentario pendiente (17-dic-2026): se le ofrecen los dos botones que sí destraban el envío.
      if (n.revision_estado === 'en_revision' && ['por_comentar', 'error'].includes(n.calentamiento?.estado) && n.calentamiento?.envio) {
        ctx.botonesFijos = [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR];
        return { ok: false, motivo: `Antes termina este: el WhatsApp a ${n.nombre} espera el comentario. Que toque "${BOTON_YA_COMENTE}" o "${BOTON_SIN_COMENTAR}".` };
      }
      if (n.revision_estado === 'en_revision') return { ok: false, motivo: 'Antes termina este: genera y envía el WhatsApp.' };
      const r = await mandarSiguiente({ correo: ctx.correo });
      return r.ok ? { ok: true, siguiente: r.nombre, nota: 'Le llegó a su correo (y a su Telegram si lo tiene ligado) con la liga a la nueva sesión.' } : { ok: false, motivo: r.motivo };
    },
  };
  return async (nombre, entrada) => {
    if (!H[nombre]) throw new Error(`Herramienta desconocida: ${nombre}`);
    return H[nombre](entrada || {});
  };
}

export const esOperadora = (e) => e?.metadata?.motor === 'operadora';

const normalBoton = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** ¿El mensaje es uno de los botones del comentario? → 'sin_comentar' | 'ya_comente' | null. Tolera escrito a mano. */
export function botonCalentamientoDe(texto) {
  const x = normalBoton(texto);
  if (!x || x.split(' ').length > 8) return null;
  if (x === normalBoton(BOTON_SIN_COMENTAR) || /\bsin (el )?comentar(io)?\b/.test(x)) return 'sin_comentar';
  if (x === normalBoton(BOTON_YA_COMENTE) || /^(listo )?ya (lo )?(le )?(comente|deje el comentario)( listo)?$/.test(x)) return 'ya_comente';
  return null;
}

/**
 * Atiende "Ya comenté" y "Enviar sin comentar" sin la IA, solo si ese negocio tiene un envío guardado esperando el
 * comentario. → {texto, botones, nombre} | null (null: sigue a la IA como cualquier mensaje).
 */
export async function atajoCalentamiento(texto, negocioId, { leer = pdb.porId, K = null, activo = null } = {}) {
  const cual = botonCalentamientoDe(texto);
  if (!cual || !negocioId) return null;
  const n = await leer(negocioId);
  const c = n?.calentamiento;
  if (!c?.envio || !['por_comentar', 'comentado', 'error'].includes(c.estado)) return null;
  const Kc = K || (await import('./calentamiento.js'));
  if (cual === 'ya_comente') {
    const r = await Kc.yaComente(n);
    return { nombre: n.nombre, texto: r.ok ? `${r.texto} Ya puedes revisar otro prospecto.` : `No se programó: ${r.motivo}.`, botones: r.ok || c.estado === 'comentado' ? [BOTON_OTRO] : [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR] };
  }
  const r = await Kc.enviarYa(n).catch((err) => ({ ok: false, motivo: err.message }));
  if (!r.ok) return { nombre: n.nombre, texto: `No salió el WhatsApp a ${n.nombre}: ${r.motivo}.`, botones: [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR] };
  let msg;
  if (c.envio.tipo === 'carrusel') msg = `Listo: le mandé el WhatsApp a ${n.nombre} sin el comentario.${r.enviados ? ` Diseños ${r.enviados.join(', ')}.` : ''}`;
  else {
    const ya = activo ? activo() : (await import('./whatsapp.js')).whatsappActivo();
    msg = `Listo: el WhatsApp a ${n.nombre} va sin el comentario. ${ya ? 'Sale en un momento desde el número de Intiviso.' : 'Queda en la fila y sale en cuanto esté activo el WhatsApp de Intiviso.'}`;
  }
  return { nombre: n.nombre, texto: `${msg} Ya puedes revisar otro prospecto.`, botones: [BOTON_OTRO] };
}

/** Un turno de la operadora en la sesión de un prospecto. Misma forma de respuesta que procesarMensaje2. */
export async function procesarOperadora({ usuario_id, texto, cuenta, canal = 'chat', media = [], viendo = null }, { llamar = llamarAnthropic, editar = null, registrar = null, remitente = {}, calentamientoDeps = {} } = {}) {
  await migrarOperadora();
  const e = (await edb.q(`SELECT * FROM entrevistas WHERE usuario_id=$1 AND estado <> 'cancelada' ORDER BY creado DESC LIMIT 1`, [usuario_id])).rows[0];
  if (!e) throw new Error('sesión no encontrada');
  const negocioId = e.metadata?.prospecto?.negocio_id;
  const correo = String(cuenta?.email || e.metadata?.operadora || '').toLowerCase();
  // Imágenes que manda en el chat (13-dic-2026): antes no le llegaban a la asistente y por eso pedía el HTML.
  const imagenes = (Array.isArray(media) ? media : []).map((m) => String(m?.url || '')).filter((u) => u.startsWith(`${config.publicUrl}/chat/archivos/`) && /\.(png|jpe?g|webp|gif|svg)$/i.test(u));
  const t = [String(texto || '').trim(), ...imagenes.map((u) => `[imagen adjunta: ${u}]`)].filter(Boolean).join('\n');
  if (t) await edb.insertarMensaje(e.id, { rol: 'cliente', contenido: t });
  // Su correo de envío (16-dic-2026): registrarlo y el código los atiende el sistema, no la IA.
  const rem = await import('./remitente.js').then((R) => R.turnoRemitente(correo, t, remitente)).catch((err) => { console.error('[operadora] remitente', err.message); return null; });
  if (rem) {
    await edb.insertarMensaje(e.id, { rol: 'agente', contenido: rem.texto });
    const n0 = await pdb.porId(negocioId).catch(() => null);
    return { sesion_id: e.id, usuario_id, estado: e.estado, nombre: n0?.nombre || null, bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', respuestas: [rem.texto], botones: [], botones_fijos: false, motor: 'operadora' };
  }
  // "Ya comenté" / "Enviar sin comentar" (17-dic-2026): los atiende el sistema, no la IA. Antes la IA a veces volvía a
  // llamar enviar_whatsapp, que repetía la petición del comentario, y el botón "Enviar sin comentar" no hacía nada.
  const atajo = await atajoCalentamiento(t, negocioId, calentamientoDeps).catch((err) => { console.error('[operadora] calentamiento', err.message); return null; });
  if (atajo) {
    await edb.insertarMensaje(e.id, { rol: 'agente', contenido: atajo.texto });
    return { sesion_id: e.id, usuario_id, estado: e.estado, nombre: atajo.nombre, bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', respuestas: [atajo.texto], botones: atajo.botones, botones_fijos: true, motor: 'operadora' };
  }
  // Un mensaje de la operadora = un turno: así los cambios que salen de él se juntan en un solo aviso (pedidos.js).
  const ctx = { turno: crypto.randomUUID(), e, negocioId, correo, canal, n: null, final: null, botonesFijos: null, editar, registrar };
  const n = await pdb.porId(negocioId);
  const ultimos = await edb.ultimosMensajes(e.id, 24);
  ctx.ultimaImagen = [...ultimos].reverse().map((m) => String(m.contenido || '').match(/\[imagen adjunta: (\S+)\]/g)).filter(Boolean).map((x) => x[x.length - 1].slice(17, -1))[0] || null;
  const hist = ultimos.map((m) => `${m.rol === 'cliente' ? 'OPERADORA' : 'TÚ'}: ${m.contenido || ''}`).join('\n');
  const estado = { negocio: n?.nombre, folio: n?.folio, revision: n?.revision_estado, whatsapp_generado: Boolean(n?.wa_texto), propuestas: (n?.opciones || []).length, ocultas: [...ocultas(n || {})], puntajes: Object.fromEntries(puntajesDe(n || {})),
    ultima_imagen: ctx.ultimaImagen,
    correo_envio: await import('./remitente.js').then((R) => R.remitenteDe(correo, remitente.almacen ? { almacen: remitente.almacen } : {})).then((x) => (x.validado ? x.correo : 'sin validar')).catch(() => null),
    ...(Number(viendo) > 0 ? { viendo_propuesta: Number(viendo) } : {}),
    carrusel_listo: await import('./carrusel.js').then((C) => C.estadoCarrusel(n)).then((x) => x.listo).catch(() => false) };
  let r;
  try {
    const texto0 = `ESTADO: ${JSON.stringify(estado)}\n\nPLÁTICA RECIENTE:\n${hist}\n\nÚLTIMO MENSAJE DE LA OPERADORA: ${t || '(abrió la sesión)'}`;
    const ver = imagenes.filter((u) => !/\.svg$/i.test(u)).slice(0, 3);
    const turno = (content) => conversar({ system: SISTEMA_OPERADORA, tools: HERRAMIENTAS, llamar, ejecutar: crearEjecutorOperadora(ctx), messages: [{ role: 'user', content }] });
    // Con la imagen a la vista; si el modelo no la puede abrir, el turno sigue solo con el texto (la liga va ahí).
    r = ver.length
      ? await turno([{ type: 'text', text: texto0 }, ...ver.map((u) => ({ type: 'image', source: { type: 'url', url: u } }))]).catch((err) => { console.error('[operadora] imagen', err.message); return turno(texto0); })
      : await turno(texto0);
  } catch (err) {
    console.error('[operadora] turno', err.message);
    r = { texto: 'Tuve un problema para hacer eso. ¿Me lo pides otra vez?', botones: [] };
  }
  // La lista con los números fijos la pone el sistema (15-dic-2026), no la asistente: así nunca se renumera.
  let lista = null;
  // En el editor la lista ya está arriba (el desplegable) y la vista a la derecha: no se repite en el chat.
  const conLista = canal !== 'editor';
  if (conLista && (ctx.cambio || ctx.mostrarLista) && !ctx.final) {
    const n2 = await pdb.porId(negocioId).catch(() => null);
    if (n2?.opciones?.length) lista = textoResumen(n2, { canal });
  }
  // Si la IA escribió ligas a propuestas (por ejemplo copiando la lista vieja de la plática), se quitan y el sistema
  // pone la suya: así siempre sale la misma liga, en el chat web y en Telegram (16-dic-2026).
  const limpio = sinLigasPropuestas(r.texto);
  if (conLista && limpio.quito && !lista && !ctx.final) {
    const n2 = await pdb.porId(negocioId).catch(() => null);
    if (n2?.opciones?.length) lista = textoResumen(n2, { canal });
  }
  const respuestas = [limpio.texto, ctx.final, lista].filter(Boolean);
  for (const x of respuestas) await edb.insertarMensaje(e.id, { rol: 'agente', contenido: x });
  const botones = (ctx.botonesFijos || botonesClaros(r.botones)).map((x) => String(x).trim().slice(0, 28)).filter(Boolean).slice(0, 4);
  return { sesion_id: e.id, usuario_id, estado: e.estado, nombre: n?.nombre || null, bloque: null, paso: 0, total_pasos: 0, esperando: 'texto', respuestas, botones, botones_fijos: Boolean(ctx.botonesFijos), motor: 'operadora' };
}

