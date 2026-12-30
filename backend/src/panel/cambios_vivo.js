// Editor de cambios del chatbot para sitios en vivo.
// Cambios que pide el cliente por chat sobre su sitio en vivo (plataforma "app"): se aplican solos sobre el
// contenido estructurado (sitios_vivos.contenido), sin aviso al equipo. Gemelo de entrevista/cambios.js (WordPress).
//   1) Claude recibe el contenido actual por sección + el pedido + la conversación y devuelve secciones completas nuevas.
//   2) Se valida: forma (limpiarSeccion), texto del cliente letra por letra y nada inventado.
//   3) Se respalda lo que se toca, se aplica, se verifica que la página se arme; si falla se restaura.
//   4) Ari avisa con la liga. Si no se puede, se lo dice al cliente y le pide explicarlo de otra forma.
import * as db from '../entrevista/db.js';
import { pedirJSON } from '../entrevista/claude.js';
import { avisar, avisarEquipo } from '../entrevista/avisos.js';
import { ANCHOS, tamanoSinCambio, problemasHuerfanas, textoMedidas, problemasParaCliente, mensajeConfirmacion, selectoresDelCambio, idsDePagina, diferenciasDePagina, comprobarLetra } from './verificacion.js';
import { procesarMateriales } from '../generador/materiales.js';
import { config } from '../config.js';
import { SECCIONES, urlBase, limpiarSeccion, contenidoActual, disenoElegido, parDelDiseno, renderSitio, invalidar, porId, conDisenoActivo, letraActiva, versionesDe, urlVersion, urlPublica, modificarContenido, aplicarMarcaVersion } from './sitios.js';
import { mezclar, igual } from './mezcla.js';
import { separarPrecio } from './reinterpretar.js';
import { validarEdiciones } from './ediciones.js';
import { conservarFotosMenu, editaContenido, textosVisibles, normal, esMenuV2 } from './contenido_extra.js';
import { validarEstructura, textoDe } from './estructura.js';
import { opcionesNuevasPendientes, adoptarOpcionNueva, restaurarBrief } from './rediseno.js';
import { instruccionCambio, NOMBRE_PARTE } from '../entrevista/reseleccion.js';
import { CLASE_MINUS, CLASE_MAYUS } from '../generador/opciones/letras.js';

const RE_ELIGE_LETRA = new RegExp(`^(?:quiero\\s+|me\\s+gusta\\s+|elijo\\s+|prefiero\\s+)?(?:la\\s+)?(?:opci[oó]n\\s+)?(${CLASE_MINUS})\\s*[.!]*$`, 'i');
const RE_LIGA_LETRA = new RegExp(`\\/p\\/[A-Za-z0-9]+\\/(${CLASE_MAYUS})\\b`);

const q = db.q;
const NO_PUDE = 'No pude aplicar ese cambio a tu página 😔 ¿Me lo explicas de otra forma? Por ejemplo, dime en qué parte de la página está y cómo quieres que quede.';

const propNuevaFinal = (plan, act) => !!plan?.propuesta && plan.propuesta === act && !plan.css && !plan.estructura && !Object.keys(plan.paleta || {}).length && !plan.fuentes && !Object.keys(plan.secciones || {}).length;
export const urlSitio = (sv) => (sv.dominio ? `https://${sv.dominio}/` : `${config.urlClientes}/s/${sv.slug}`);

const COLORES = ['bg', 'fg', 'p', 'primary', 'accent', 'mut', 'card', 'bor', 'soft', 'banda', 'on'];
// Se arma al usarse: sitios.js y este módulo se importan en ciclo (vía agente.js).
const esquema = () => ({
  type: 'object',
  properties: {
    accion: { type: 'string', enum: ['editar', 'preguntar', 'revertir', 'no_se_puede'] },
    pregunta: { type: 'string', description: 'Si accion=preguntar: una sola pregunta clara, sin tecnicismos.' },
    secciones: { type: 'object', description: `Solo las secciones que cambian, cada una COMPLETA como debe quedar. Claves posibles: ${SECCIONES.join(', ')}.` },
    paleta: { type: 'object', description: 'Solo si pide cambiar colores: claves de la paleta actual que cambian, con su hex nuevo.' },
    portada_foto: { type: 'string', description: 'Clave de la foto que debe abrir la página, si lo pide.' },
    fotos_quitar: { type: 'array', items: { type: 'string' }, description: 'Claves de fotos que pide quitar de la página.' },
    fotos_poner: { type: 'array', items: { type: 'string' }, description: 'Claves de fotos (quitadas antes o recién mandadas) que pide poner.' },
    estructura: {
      type: 'object',
      description: 'Estructura COMPLETA propia del sitio como debe quedar (incluye lo vigente de ESTRUCTURA ACTUAL). Omítela si no cambia.',
      properties: {
        ocultas: { type: 'array', items: { type: 'string' }, description: 'ids de secciones que no se muestran' },
        orden: { type: 'array', items: { type: 'string' }, description: 'ids de secciones en el orden deseado después de la portada' },
        extras: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, despues_de: { type: 'string' }, html: { type: 'string' } }, required: ['id', 'html'] }, description: 'Secciones nuevas: HTML interior con las clases del tema (h2, p, .paqs/.paq, .quotes, .galeria, .btn…)' },
        reemplazos: { type: 'object', description: 'HTML nuevo para "portada", "encabezado", "pie" o una sección extra-…' },
        menu: { type: 'array', items: { type: 'object', properties: { texto: { type: 'string' }, href: { type: 'string' } }, required: ['texto', 'href'] }, description: 'Menú completo nuevo, si cambia' },
      },
    },
    propuesta: { type: 'string', description: 'Letra de otra de sus 6 propuestas (PROPUESTAS) si pide cambiar todo el diseño por otra.' },
    fuentes: { type: 'object', properties: { titulos: { type: 'string' }, cuerpo: { type: 'string' } }, description: 'Familias de Google Fonts si pide cambiar la letra.' },
    ediciones_html: {
      type: 'array',
      description: 'EDICIÓN LIBRE: cambios directos al HTML de la página, en orden. "buscar" es un pedazo EXACTO (copiado tal cual) de HTML ACTUAL; "reemplazar" es cómo debe quedar. Se reemplazan todas sus apariciones. Solo las NUEVAS; las de antes ya están aplicadas en HTML ACTUAL.',
      items: { type: 'object', properties: { buscar: { type: 'string' }, reemplazar: { type: 'string' } }, required: ['buscar', 'reemplazar'] },
    },
    css: { type: 'string', description: 'Ajustes de diseño: la hoja COMPLETA de reglas CSS propias del sitio como debe quedar (incluye las de CSS PROPIO ACTUAL que sigan vigentes). Vacío si no cambia el diseño.' },
    verificar: { type: 'array', items: { type: 'string' }, description: 'Selectores CSS de las secciones que cambian visualmente (p. ej. "#servicios", "#resenas") para revisarlas con capturas.' },
    no_pude: { type: 'array', items: { type: 'string' }, description: 'Partes del pedido que no se pueden hacer, dichas al cliente en palabras sencillas (sin ids ni términos técnicos), p. ej. "mover las preguntas frecuentes: tu página todavía no tiene esa sección".' },
    aceptado_por_cliente: { type: 'array', items: { type: 'string' }, description: 'Reglas de diseño que el cliente eligió romper después de que le advertiste (p. ej. "letras amarillo claro sobre fondo blanco").' },
    resumen_cliente: { type: 'string', description: 'Qué cambiaste, 1–2 frases simples en primera persona ("Cambié…").' },
  },
  required: ['accion', 'resumen_cliente'],
});

const SISTEMA = `Eres el editor de la página web del cliente de Ari. La página se arma sola a partir de SECCIONES (datos estructurados) con un diseño ya elegido.
Aplicas EXACTAMENTE lo que el cliente pide cambiando esas secciones. Todo lo demás queda idéntico.

REGLA NÚMERO UNO: EL TEXTO DEL CLIENTE NO SE TOCA
- Todo lo que el cliente escribió para su página va EXACTAMENTE como lo escribió, letra por letra: títulos, descripciones, viñetas, precios, emojis, signos, mayúsculas, orden. No corriges, no resumes, no reordenas, no agregas emojis.
- Paquetes/servicios (sección "oferta"): cada elemento {grupo, nombre, descripcion_corta, precio_o_rango, destacado}. Un "## Título" del chat es la categoría (grupo, sin "## "). "*Paquete #1 — $1,200 MXN*" → nombre "Paquete #1", precio "$1,200 MXN". La descripción y sus viñetas van en descripcion_corta, un renglón cada una, conservando el "- " de las viñetas.
- Si manda una lista nueva completa, reemplaza la anterior con TODOS sus elementos en su orden. Si agrega o corrige uno, conserva los demás tal cual.
- Si una frase no viene del cliente, se queda como ya estaba. No redactes textos nuevos ni inventes precios, horarios, teléfonos o cifras.
- Cuando el cliente pide cambiar, quitar o reemplazar palabras de SU texto (p. ej. "donde dice X deja solo Y", "quita Z"), hazlo exactamente: esa es su instrucción y SÍ se puede. Busca el texto en CONTENIDO ACTUAL (títulos de categoría de paquetes = oferta.items[].grupo; nombres = .nombre) y cámbialo en TODOS los elementos donde aparezca, sin tocar nada más.

QUÉ PUEDES HACER
- Cambiar cualquier sección (devuélvela completa con el mismo formato que tiene en CONTENIDO ACTUAL). Las claves de "secciones" NO son los ids de la página: #resenas → testimonios, #servicios → oferta, #sobre → historia, #faq → faq, #contacto → contacto. Usa solo las claves que aparecen en CONTENIDO ACTUAL.
- TÍTULOS DE SECCIÓN (el <h2>: "Reseñas de clientes", "Paquetes", "Sobre mí"…): se cambian SOLO con secciones.titulos = {<id de la sección>: "título nuevo"} (ids válidos: trabajo, servicios, sobre, resenas, faq, contacto, galeria). Devuelve titulos completo (los que ya tiene en CONTENIDO ACTUAL más el nuevo). Nunca toques testimonios/oferta/historia para cambiar un título.
- TEXTO DEBAJO (O AL PIE) DE UNA IMAGEN: secciones.pies = {items:[{imagen:"URL de la imagen tal como está en HTML ACTUAL, sin ?w=", texto:"texto del cliente letra por letra"}]} (completa: los pies que ya hay más el nuevo). Si dice "debajo de la imagen" y en esa sección hay una sola imagen, es esa.
- Colores: "paleta" con las claves de PALETA ACTUAL que cambian (hex). Cuida que el texto se lea (claro sobre oscuro o al revés).
- Fotos: portada_foto, fotos_quitar, fotos_poner, usando SOLO claves de FOTOS. Las fotos que manda el cliente se usan; ninguna se repite ni se deforma (el diseño ya lo cuida).
- Si pide dejarlo como estaba antes del último cambio: accion=revertir.
- Si no se entiende qué o dónde: accion=preguntar con UNA pregunta concreta.
- Cómo está armado el HTML del tema: cada sección es <section class="sec …" id="ID"><div class="wrap">…</div></section>; su título es un <h2> DENTRO de la sección. Selector correcto del título: "#ID h2" (nunca "h2#ID"). Tarjetas: .paq, .prop, blockquote, figure; rejillas: .paqs, .rejilla, .quotes, .galeria. Sube la especificidad con el id de la sección (#ID …) para ganarle a los estilos del tema.
- Acomodo y diseño (poner cosas en una fila, usar todo el ancho, columnas, tamaños, espacios, separadores, alinear, cambiar cómo se ven tarjetas o secciones, letra más grande, etc.): escribe reglas en "css" usando las clases e ids reales de HTML ACTUAL (sección por id: #servicios, #resenas, #sobre, #trabajo, #faq, #contacto…). "css" es la hoja completa propia del sitio: conserva las reglas de CSS PROPIO ACTUAL que sigan vigentes. Usa las variables del tema (var(--p), var(--fg), var(--bor), var(--card), var(--soft)…) para no salirte de la paleta. Piensa en celular primero: lo de pantallas anchas va en @media (min-width:900px). Nunca deformes fotos (si cambias tamaño de imágenes usa object-fit:cover o height:auto) ni ocultes material del cliente que no pidió quitar. Pon en "verificar" los selectores de las secciones que cambias.
- Estructura ("estructura", completa como debe quedar): para QUITAR una sección usa siempre estructura.ocultas (quita también su liga del menú; nunca con CSS). Ocultar secciones, reordenarlas, agregar secciones nuevas (extras, con su HTML interior usando las clases del tema), rehacer la portada, el encabezado o el pie (reemplazos) y cambiar el menú. Las secciones que el dueño edita en su panel (servicios, menu, faq, resenas, sobre, contacto, propiedades, trabajo, promocion, promociones) no se reescriben a mano: su contenido se cambia en "secciones" y su aspecto con CSS. En HTML nuevo usa solo imágenes de FOTOS (su URL) o que ya estén en la página, y solo textos que escribió el cliente o que ya están en la página; nada de scripts ni formularios. Para mapas o videos usa <iframe> de Google Maps o YouTube.
- Cambiar todo el diseño por otra de sus propuestas: "propuesta" con la letra. Si elige una opción (por letra, por nombre o mandando un enlace que termina en /A … /F), es esto: pon solo "propuesta" y NO intentes imitarla con CSS ni preguntes; si el enlace es de otra prueba, usa su letra final. Cambiar la letra: "fuentes" con familias de Google Fonts poco comunes y acordes a su estilo (nunca Arial, Roboto, Open Sans, Montserrat, Poppins, Lato ni Inter).
- TODO EL CONTENIDO VA EN "secciones" (9-dic-2026): cualquier texto, nombre, precio, descripción o foto que se ve en la página se guarda en la base para que el dueño lo vea y lo cambie en su panel. Nunca cambies ni quites un texto existente con ediciones_html (se rechaza).
  - Nombre del negocio: secciones.negocio = {nombre}.
  - Menú del restaurante (secciones.menu, completo): cada platillo {nombre, precio, descripcion, foto, destacado, orden}. "Lo más pedido" muestra los platillos con destacado=true y foto. Para poner, cambiar o quitar la foto de un platillo usa foto = {url, img, ancho, alto, recortado} copiada de otro platillo de CONTENIDO ACTUAL o {url} de una foto de FOTOS, o null. Conserva foto, destacado y orden de los platillos que no cambian. La sección con solo_destacados=true no sale en el menú escrito: son platillos que solo aparecen en "Lo más pedido".
  - Sección "Promociones" (#promociones): secciones.promociones = {items:[{titulo, precio, descripcion, foto}]} (completa, en el orden en que se ven). Para la foto usa {url} de FOTOS o la de otra promoción de CONTENIDO ACTUAL, o null; si no la cambias, conserva la que tiene. Lista vacía = la sección deja de salir.
  - Nombre que se muestra de una foto recortada (de un menú o flyer): secciones.fotos_info = {items:[{url, nombre, oculta}]} (completa).
  - Textos fijos de la plantilla (botones, etiquetas, frases y títulos que no están en otra sección): secciones.textos = {items:[{de, a}]} (completa: los que ya tiene más el nuevo). "de" es el texto EXACTO como lo arma la plantilla: si ya se había cambiado antes, usa el mismo "de" que aparece en CONTENIDO ACTUAL y cambia solo "a". "a" vacío = ese texto deja de aparecer.
- EDICIÓN LIBRE DEL HTML ("ediciones_html", 4-dic-2026): SOLO para diseño y acomodo: mover o reacomodar fotos y bloques, envolver elementos, clases, estilos en línea, ligas del menú. Los textos que ya están en la página deben quedar iguales (puedes agregar elementos nuevos con texto que escribió el cliente). Copia "buscar" EXACTO de HTML ACTUAL (incluye suficiente para que sea único; no incluyas <svg>, que viene abreviado) y escribe en "reemplazar" cómo debe quedar. Nada de <script>, formularios ni atributos on…=.
- Nunca contestes que no se puede algo que se resuelve con secciones, CSS, ediciones_html o estructura.
- Elige la herramienta más simple que cumpla exactamente lo pedido: secciones (contenido) → CSS (aspecto) → ediciones_html (acomodo) → estructura.
- Si de verdad no hay forma (p. ej. cobrar en línea, una página aparte con su propia dirección, una sección que no existe): esa parte va en no_pude.
- SIEMPRE haz todo lo que sí se pueda del pedido (accion=editar) y deja en no_pude solo lo que no. accion=no_se_puede únicamente si NADA de lo pedido es posible.
- resumen_cliente: simple y cálido, sin tecnicismos. Nunca digas que revisaste, comprobaste o viste el resultado (eso lo dice el sistema solo cuando de verdad lo revisa con capturas).
- "verificar": SIEMPRE pon los selectores REALES (copiados de HTML ACTUAL) de lo que cambia, de diseño o de contenido: la sección (#promociones) o el elemento mismo si es algo puntual (p. ej. "header .logo" si cambia el logo). Después de aplicar el cambio se miden y se capturan en computadora y celular, y se compara antes y después contra lo que pidió el cliente.
- Antes de escribir un selector en "css", ubica el elemento en HTML ACTUAL y copia su cadena real de padres: una regla cuyo selector no le aplica a ningún elemento se rechaza (p. ej. "#inicio .bi-cab" no existe si la cabecera no está dentro de #inicio).

REGLAS DE DISEÑO DEL SITIO (11-nov-2026)
- Reglas: el texto siempre se lee sobre su fondo (buen contraste), ningún texto queda más chico que el mínimo actual del tema, las fotos nunca se deforman ni se repiten, la letra siempre es una fuente para web, y nada queda encimado o cortado en celular.
- Si lo que pide el cliente rompe alguna de esas reglas (p. ej. letras amarillo claro sobre fondo blanco, texto más chico que el mínimo, estirar una foto): NO lo apliques todavía. accion=preguntar; en "pregunta" explícale en palabras sencillas por qué no se va a ver bien, proponle una alternativa concreta y cercana a lo que pidió (p. ej. "un amarillo más oscuro") y pregúntale si lo quiere como lo pidió o con tu sugerencia.
- Si en la CONVERSACIÓN ya le hiciste esa pregunta y contestó, haz exactamente lo que eligió (aunque rompa la regla, si eligió su versión). En ese caso pon en "aceptado_por_cliente" qué regla aceptó romper.

AJUSTE AUTOMÁTICO DE SECCIONES NUEVAS
- Si el pedido empieza con "(ajuste automático)", no lo pidió el cliente: solo ajusta con CSS el aspecto de las secciones que se indican para que combinen con los cambios visuales que el cliente ya pidió para el resto (CSS PROPIO ACTUAL). No toques contenido, ni otras secciones, ni preguntes: si no hace falta nada, devuelve el mismo CSS.`;

const normP = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** ¿La pregunta nueva es (casi) la misma que Ari ya hizo en este pedido? Los pedidos arrastran "(Ari preguntó: …)". */
export function preguntaRepetida(pregunta, pedidos = []) {
  const n = normP(pregunta);
  if (!n) return false;
  const pal = new Set(n.split(' ').filter((w) => w.length > 3));
  return pedidos.some((p) => {
    const m = String(p.texto || '').match(/^\(Ari preguntó: ([\s\S]*)\)$/);
    if (!m) return false;
    const prev = normP(m[1]);
    if (prev === n) return true;
    const pp = new Set(prev.split(' ').filter((w) => w.length > 3));
    const comunes = [...pal].filter((w) => pp.has(w)).length;
    return pal.size && comunes / Math.max(pal.size, pp.size) >= 0.6;
  });
}

async function guardar(id, cambios) {
  const cols = Object.keys(cambios);
  const vals = cols.map((k) => (cambios[k] !== null && typeof cambios[k] === 'object' ? JSON.stringify(cambios[k]) : cambios[k]));
  await q(`UPDATE cambios_sitio SET ${cols.map((k, i) => `${k}=$${i + 2}`).join(', ')}, actualizado=now() WHERE id=$1`, [id, ...vals]);
}
async function noPude(c, e, resultado, { silencioso = false } = {}) {
  // Si se sabe qué parte no se pudo, se le dice al cliente cuál; si no, el mensaje general. Siempre pide explicarlo de otra forma.
  const partes = (resultado?.no_pude || []).filter(Boolean);
  let texto = partes.length ? `No pude hacer esto en tu página 😔: ${partes.join('; ')}.\n¿Me lo explicas de otra forma o me dices qué prefieres?` : NO_PUDE;
  // Se conserva el plan que se intentó (para revisar después) y se agrega la pregunta.
  if (silencioso) { await q(`UPDATE cambios_sitio SET estado='auto_fallo', resultado=$2, actualizado=now() WHERE id=$1`, [c.id, JSON.stringify(resultado)]); return null; }
  // Pedirle dos veces lo mismo no ayuda (30-dic-2026, caso Tacuara: el mismo "No pude…" dos veces seguidas): la segunda
  // vez se le dice qué se intentó y lo toma el equipo.
  if (c.pedidos.length > 1 && await yaSeDijo(e.id, texto)) {
    const pedido = c.pedidos.filter((p) => !/^\(Ari pregunt[oó]:/.test(p.texto || '')).map((p) => p.texto || '').filter(Boolean).at(-1) || '';
    await avisarEquipo('Un cambio de página no salió en dos intentos', `${e.brief?.negocio?.nombre || e.id}\nPedido:\n${c.pedidos.map((p) => `- ${p.texto}`).join('\n')}\n\n${JSON.stringify(resultado || {}).slice(0, 1200)}`, e.id).catch(() => {});
    await guardar(c.id, { estado: 'equipo', resultado });
    return avisar(e.id, `Lo intenté otra vez y tampoco me salió${pedido ? `: «${pedido.slice(0, 160)}»` : ''}. No te hago repetirlo: ya se lo pasé al equipo con lo que me escribiste. Tu página sigue como estaba, y mientras puedes pedirme otra cosa.`, { evento: 'cambios_sitio', datos: { cambio_id: c.id, repetido: true } });
  }
  await q(`UPDATE cambios_sitio SET estado='preguntar', plan = COALESCE(plan,'{}'::jsonb) || $2::jsonb, resultado=$3, actualizado=now() WHERE id=$1`, [c.id, JSON.stringify({ pregunta: texto, no_pude_general: true }), JSON.stringify(resultado)]);
  return avisar(e.id, texto, { evento: 'cambios_sitio', datos: { cambio_id: c.id, no_pude: JSON.stringify(resultado || {}).slice(0, 1500) } });
}
/** ¿Ari ya le mandó este mismo texto hace poco (sus últimos mensajes de la última hora)? */
export async function yaSeDijo(entrevistaId, texto) {
  const r = await q(`SELECT contenido FROM (SELECT contenido, creado FROM mensajes WHERE entrevista_id=$1 AND rol='agente' AND tipo='texto' ORDER BY id DESC LIMIT 6) m WHERE creado > now() - interval '1 hour'`, [entrevistaId]);
  return r.rows.some((m) => normP(m.contenido) === normP(texto));
}

async function conversacion(e, sv) {
  const r = await q(`SELECT rol, contenido, transcripcion FROM mensajes WHERE entrevista_id=$1 AND creado > $2 AND rol IN ('cliente','agente') ORDER BY id DESC LIMIT 40`, [e.id, sv.creado]);
  const filas = r.rows.reverse();
  return {
    texto: filas.map((m) => `${m.rol === 'cliente' ? 'Cliente' : 'Ari'}: ${(m.transcripcion || m.contenido || '').slice(0, 12000)}`).join('\n'),
    cliente: filas.filter((m) => m.rol === 'cliente').map((m) => m.transcripcion || m.contenido || '').join('\n'),
  };
}

/** Lo que hoy tiene el sitio: secciones, paleta y fotos. */
async function estadoActual(e, sv) {
  const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
  const contenido = contenidoActual(e, sv, mat);
  delete contenido.es_menu;
  // Paleta de la versión activa (la que recibe los cambios), no la de la primera que eligió.
  const pa = sv.contenido?.diseno?.propuesta;
  const briefActivo = pa && e.brief?.marca?.propuestas ? { ...e.brief, marca: { ...e.brief.marca, propuestas: { ...e.brief.marca.propuestas, elegido: pa, colores_de: sv.contenido?.diseno?.colores_de ?? null } } } : e.brief;
  const paleta = { ...(disenoElegido(briefActivo)?.paleta || {}), ...(sv.contenido?.diseno?.paleta || {}) };
  const todos = await db.assetsDe(e.id);
  const fotos = todos.filter((a) => a.url && a.tipo !== 'referencia' && (/^foto_|logo|imagen/.test(a.tipo) || /^image\//.test(a.mime || '')));
  const referencias = todos.filter((a) => a.url && a.tipo === 'referencia');
  let html = '', htmlCompleto = '', htmlBase = '';
  try { html = await renderSitio(sv, { previa: true }); htmlCompleto = html; } catch { /* sin html */ }
  try { htmlBase = await renderSitio(sv, { previa: true, sinTextos: true }); } catch { /* sin html */ }
  html = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>').replace(/<style id="ajustes">[\s\S]*?<\/style>/, '').slice(0, 160000);
  const dz = sv.contenido?.diseno || {};
  // Si le mandamos opciones nuevas y aún no elige, la letra que diga es de esas (y ninguna es "la actual").
  const nuevas = opcionesNuevasPendientes(e.brief);
  const prop = nuevas || e.brief?.marca?.propuestas || {};
  const propuestas = (prop.opciones || []).map((o) => ({ letra: o.letra || o.etiqueta, nombre: o.nombre, tipografia: o.tipografia, url: o.url, nueva: !!nuevas }));
  const propuesta = nuevas ? null : (dz.propuesta || prop.elegido);
  const fuentes = dz.fuentes || propuestas.find((o) => o.letra === propuesta)?.tipografia || (e.brief?.marca?.propuestas?.opciones || []).find((o) => (o.letra || o.etiqueta) === (dz.propuesta || e.brief?.marca?.propuestas?.elegido))?.tipografia || null;
  return { ediciones: Array.isArray(dz.ediciones) ? dz.ediciones : [], contenido, paleta, fotos, referencias, css: dz.css || '', estructura: dz.estructura || null, propuestas, propuesta, fuentes, letrasPartes: dz.letras_partes || null, html, htmlCompleto: htmlCompleto || html, htmlBase };
}

/** CSS propio: sin importar nada externo ni scripts, tamaño acotado. Devuelve errores. */
export function revisarCss(css) {
  const e = [];
  const t = String(css || '');
  if (t.length > 12000) e.push('El CSS propio pasa de 12,000 caracteres; simplifícalo');
  if (/@import|expression\s*\(|javascript:|behavior\s*:|<\/?style|<script/i.test(t)) e.push('El CSS no puede importar nada ni llevar scripts');
  if (/url\s*\(\s*['"]?(?!data:image\/svg)/i.test(t)) e.push('El CSS no puede cargar archivos externos (url())');
  const abre = (t.match(/{/g) || []).length, cierra = (t.match(/}/g) || []).length;
  if (abre !== cierra) e.push('El CSS tiene llaves sin cerrar');
  if (/(^|[\s,}])(body|html|main|\.wrap|section)\s*{[^}]*display\s*:\s*none/i.test(t)) e.push('No ocultes la página completa ni secciones enteras que el cliente no pidió quitar');
  if (/(^|[\s,}])#[\w-]+\s*{[^}]*display\s*:\s*none/i.test(t)) e.push('Para quitar una sección usa estructura.ocultas (también quita su liga del menú), no CSS');
  return e;
}

async function planear(e, act, pedidos, conv, errores) {
  const partes = [
    `NEGOCIO: ${e.brief?.negocio?.nombre || ''}`,
    `PEDIDO DEL CLIENTE (en orden):\n${pedidos.map((p, i) => `${i + 1}. ${p.texto || '(sin texto)'}${p.media?.length ? ` [mandó foto(s): ${p.media.join(', ')}]` : ''}`).join('\n')}`,
    `CONVERSACIÓN DESDE QUE TIENE SU PÁGINA (aplica también lo que pidió antes y no esté ya en el contenido):\n${conv.texto || '(nada)'}`,
    `CONTENIDO ACTUAL (secciones):\n${JSON.stringify(soloSecciones(act.contenido), null, 1)}`,
    `PALETA ACTUAL: ${JSON.stringify(act.paleta)}`,
    `CSS PROPIO ACTUAL (ajustes de diseño ya aplicados a este sitio):\n${act.css || '(ninguno)'}`,
    `SECCIONES EN LA PÁGINA (ids, en orden): portada, ${[...(act.htmlCompleto || '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]).join(', ')}. Si el cliente menciona una sección que no está, dilo en no_pude (o pregunta).`,
    `ESTRUCTURA ACTUAL: ${JSON.stringify(act.estructura || {})}`,
    `PROPUESTAS (puede cambiar a otra)${act.propuestas[0]?.nueva ? ' — son las 6 NUEVAS que le mandé; si dice una letra es de estas' : ''}: ${act.propuestas.map((o) => `${o.letra}${o.letra === act.propuesta ? ' (la actual)' : ''}: ${o.nombre} · letras ${o.tipografia?.titulos}/${o.tipografia?.cuerpo}${o.url ? ` · ${o.url}` : ''}`).join(' | ') || '(no hay)'}`,
    `LETRA ACTUAL: ${JSON.stringify(act.fuentes || {})}${act.letrasPartes ? ` · el cliente eligió aparte la de: ${JSON.stringify(act.letrasPartes)}` : ''}`,
    `HTML ACTUAL DE LA PÁGINA (tal cual se ve, con las ediciones anteriores ya aplicadas; de aquí copias "buscar"):\n${act.html || '(no disponible)'}`,
    // URL incluida (10-dic-2026): sin ella el editor no podía armar secciones nuevas con fotos y le pedía al cliente
    // "subirlas" aunque ya estaban en el sistema.
    `FOTOS (clave · tipo · en la página · URL · descripción). Todas ya están subidas: nunca le pidas al cliente que las suba o mande de nuevo:\n${act.fotos.map((a) => `${a.clave} · ${a.tipo} · ${a.usar ? 'sí' : 'no'} · ${a.url} · ${(a.descripcion_ia || a.nota || '').slice(0, 120)}`).join('\n') || '(ninguna)'}`,
  ];
  if (errores.length) partes.push(`TU INTENTO ANTERIOR FALLÓ, corrige esto:\n- ${errores.join('\n- ')}`);
  // Imágenes de referencia de este pedido (capturas de su página, diseños, textos): el editor las VE.
  const delPedido = new Set(pedidos.flatMap((p) => p.media || []));
  const refs = (act.referencias || []).filter((a) => delPedido.has(a.clave)).slice(0, 4);
  const contenido = [{ type: 'text', text: partes.join('\n\n') }];
  if (refs.length) {
    contenido.push({ type: 'text', text: `IMÁGENES DE REFERENCIA QUE MANDÓ CON SU PEDIDO (no son fotos para publicar; nunca las pongas en la página):
- "captura_pagina": pantallazo de SU página. Su texto es el texto ACTUAL de la página: úsalo para ubicar qué sección o frase quiere cambiar (lo marcado, encerrado, tachado o con flechas). No lo copies como texto nuevo.
- "referencia_diseno": otra página o diseño que le gusta: imita acomodo, estilo o colores con CSS/estructura, sin copiar sus textos ni fotos.
- "texto_nuevo": un texto que quiere en su página: va letra por letra tal cual se lee.
- "duda": si con el mensaje no queda claro para qué la mandó, usa accion=preguntar.` });
    for (const a of refs) {
      contenido.push({ type: 'text', text: `${a.clave}: ${a.descripcion_ia || ''}` });
      contenido.push({ type: 'image', source: { type: 'url', url: a.url } });
    }
  }
  const r = await pedirJSON({ system: SISTEMA, contenido, schema: esquema(), model: config.anthropicModel, max_tokens: 16000, timeoutMs: 420000 });
  return r.data;
}

/** Valida el plan y devuelve {secciones limpias, paleta, errores}. */
// Ids de la página → clave de contenido (el modelo a veces usa el id del HTML).
const ALIAS = { resenas: 'testimonios', servicios: 'oferta', sobre: 'historia', preguntas: 'faq', titulo: 'titulos', pie: 'pies' };
const quiereQuitar = (fuentes) => /\b(quita|quitar|borra|borrar|elimina|eliminar|saca|sacar)\b/i.test(fuentes);
const elementos = (v) => (Array.isArray(v?.items) ? v.items.length : Array.isArray(v?.secciones) ? v.secciones.length : null);

/** Solo las secciones editables del contenido (sin marcas internas ni el diseño), para mostrárselas al modelo. */
export const soloSecciones = (c = {}) => Object.fromEntries(Object.entries(c || {}).filter(([k]) => SECCIONES.includes(k)));

/** Clave de una foto nombrada por su clave, su archivo o su liga; si no se reconoce, regresa lo que llegó. */
export function clavePorArchivo(k, fotos = []) {
  const v = String(k || '').trim();
  if (!v || fotos.some((a) => a.clave === v)) return v;
  const archivo = v.split(/[?#]/)[0].split('/').pop().toLowerCase();
  const base = archivo.replace(/\.[a-z0-9]+$/, '');
  const f = fotos.find((a) => { const n = String(a.url || '').split(/[?#]/)[0].split('/').pop().toLowerCase(); return n && (n === archivo || n.replace(/\.[a-z0-9]+$/, '') === base); });
  return f ? f.clave : v;
}

function validar(plan, act, fuentes, pedidoTexto = '') {
  const errores = [];
  const secciones = {};
  for (let [k0, v] of Object.entries(plan.secciones || {})) {
    const k = SECCIONES.includes(k0) ? k0 : ALIAS[k0];
    // Marcas internas del contenido (p. ej. es_inmobiliaria) que el modelo copió tal cual: no son secciones y no cambian nada
    // (26-nov-2026, Intiviso Lab: "Sección desconocida es_inmobiliaria" tiraba todo el cambio).
    if (!k && (v === null || typeof v !== 'object' || JSON.stringify(v) === JSON.stringify(act.contenido?.[k0]))) continue;
    if (!k) { errores.push(`Sección desconocida "${k0}". Claves válidas: ${SECCIONES.join(', ')} (un título se cambia en "titulos"; un texto bajo una imagen en "pies")`); continue; }
    if (k !== k0 && secciones[k]) continue;
    if (k === 'oferta' && Array.isArray(v?.items)) v = { ...v, items: v.items.map(separarPrecio) };
    let limpio;
    try { limpio = limpiarSeccion(k, v); } catch (err) { errores.push(`${k}: ${err.message}`); continue; }
    // Nada se pierde en silencio: elementos incompletos que la limpieza descartaría, o una sección que queda vacía sin que lo pidan.
    const crudos = elementos(v), quedan = elementos(limpio), habia = elementos(act.contenido?.[k]);
    if (crudos !== null && quedan !== null && quedan < crudos) errores.push(`${k}: ${crudos - quedan} elemento(s) vienen incompletos (p. ej. pregunta sin respuesta) y se perderían. No dejes campos vacíos ni inventes: si el cliente no dio ese dato, no agregues el elemento (va en no_pude).`);
    if (quedan === 0 && habia > 0 && !quiereQuitar(pedidoTexto)) errores.push(`${k}: quedaría vacía y desaparecería de la página, y el cliente no pidió quitarla`);
    if (k === 'pies') for (const it of limpio.items) if (!(act.htmlCompleto || '').includes(urlBase(it.imagen))) errores.push(`pies: la imagen ${it.imagen} no está en la página`);
    secciones[k] = limpio;
  }
  // Sin filtros de "texto inventado" (4-dic-2026): bloqueaban pedidos válidos; la regla de no tocar el texto del cliente
  // queda en las instrucciones del editor.
  const ediciones = [];
  if (Array.isArray(plan.ediciones_html) && plan.ediciones_html.length) {
    const r = validarEdiciones(plan.ediciones_html, act.htmlCompleto || '');
    errores.push(...r.errores);
    // Contenido en la base (9-dic-2026): una edición libre no puede cambiar ni quitar textos de la página.
    r.ediciones.forEach((ed, i) => { const m = editaContenido(ed.buscar, ed.reemplazar); if (m) errores.push(`ediciones_html[${i}]: ${m}`); });
    ediciones.push(...r.ediciones);
  }
  if (secciones.textos && act.htmlBase) {
    const hay = new Set(textosVisibles(act.htmlBase));
    for (const t of secciones.textos.items) if (!hay.has(normal(t.de))) errores.push(`textos: "${t.de.slice(0, 80)}" no está en la página tal como la arma la plantilla. Copia "de" exacto de HTML ACTUAL (o el "de" que ya está en CONTENIDO ACTUAL si ese texto ya se había cambiado).`);
  }
  // Menú sin datos de foto: cada platillo conserva su foto y destacado.
  if (secciones.menu) conservarFotosMenu(secciones.menu, esMenuV2(act.contenido?.menu) ? act.contenido.menu : null);
  const paleta = {};
  for (const [k, v] of Object.entries(plan.paleta || {})) {
    if (!(k in act.paleta) && !COLORES.includes(k)) errores.push(`Color "${k}" no existe en la paleta`);
    else if (!/^#[0-9a-f]{6}$/i.test(String(v))) errores.push(`Color "${k}" debe ser hex #RRGGBB`);
    else paleta[k] = v.toUpperCase();
  }
  if (typeof plan.css === 'string' && plan.css.trim() && plan.css.trim() !== (act.css || '').trim()) errores.push(...revisarCss(plan.css));
  let estructura = null;
  if (plan.estructura && typeof plan.estructura === 'object') {
    const r = validarEstructura(plan.estructura, { html: act.htmlCompleto, imagenes: act.fotos.map((a) => a.url) });
    errores.push(...r.errores);
    estructura = r.estructura;
  }
  if (plan.propuesta && !act.propuestas.some((o) => o.letra === plan.propuesta)) errores.push(`La propuesta "${plan.propuesta}" no existe`);
  const comunes = /^(arial|helvetica|roboto|open sans|montserrat|poppins|lato|inter|times new roman)$/i;
  if (plan.fuentes && (!plan.fuentes.titulos || !plan.fuentes.cuerpo)) errores.push('Para cambiar la letra indica titulos y cuerpo');
  if (plan.fuentes && [plan.fuentes.titulos, plan.fuentes.cuerpo].some((f) => comunes.test(String(f || '').trim()))) errores.push('Usa tipografías poco comunes, no Arial, Roboto, Open Sans, Montserrat, Poppins, Lato ni Inter');
  const claves = new Set(act.fotos.map((a) => a.clave));
  // El modelo a veces nombra la foto por su archivo o su liga ("rec-5wZ3SUmKAjkR.jpg") en vez de su clave (26-nov-2026,
  // Intiviso Lab: el cambio pendiente fallaba con "La foto … no existe"). Se traduce a la clave antes de validar.
  const aClave = (k) => clavePorArchivo(k, act.fotos);
  if (plan.portada_foto) plan.portada_foto = aClave(plan.portada_foto);
  if (Array.isArray(plan.fotos_quitar)) plan.fotos_quitar = plan.fotos_quitar.map(aClave);
  if (Array.isArray(plan.fotos_poner)) plan.fotos_poner = plan.fotos_poner.map(aClave);
  for (const k of [plan.portada_foto, ...(plan.fotos_quitar || []), ...(plan.fotos_poner || [])].filter(Boolean)) if (!claves.has(k)) errores.push(`La foto "${k}" no existe`);
  return { secciones, paleta, estructura, ediciones, errores };
}

/**
 * Escribe el contenido y las fotos; devuelve el sitio actualizado. Solo toca lo que cambió respecto a `base` (lo que había
 * cuando empezó el trabajo): lo que alguien haya guardado mientras tanto (otra letra, un precio en el panel) se conserva.
 * deshacer: regresa un intento; si alguien ya volvió a cambiar esa misma parte, se queda lo de ahora.
 */
const CHOQUE = 'otra persona guardó esa misma sección';
export async function escribir(sv, e, { secciones = {}, diseno, fotos, usar = {} }, { deshacer = false, base = sv.contenido || {}, siChoca = false } = {}) {
  const fila = await modificarContenido(sv.id, (k0, fila) => {
    // siChoca: si alguien guardó esa misma sección mientras se trabajaba, no se escribe nada y quien llama lo planea otra vez.
    if (siChoca && Object.keys(secciones).some((s) => !igual(k0[s], base[s]))) throw new Error(CHOQUE);
    let k = mezclar(Object.fromEntries(Object.keys(secciones).map((s) => [s, base[s]])), secciones, k0, { respetar: deshacer });
    if (diseno !== undefined) {
      // Varias versiones (24-nov-2026): cambiar de letra guarda la versión que deja de estar activa y recupera la nueva.
      const elegido = e.brief?.marca?.propuestas?.elegido;
      const nz = diseno === null ? (elegido ? { propuesta: elegido } : null) : diseno;
      const antes = letraActiva({ contenido: base }, e.brief), activa = letraActiva(fila, e.brief);
      if (nz?.propuesta && nz.propuesta !== antes) k = conDisenoActivo(k, nz, { letraAntes: activa });
      else if (antes && activa && activa !== antes) {
        // Mientras se trabajaba en una versión el cliente se pasó a otra: esto se guarda en la suya, no en la que ve ahora.
        const dz = mezclar(base.diseno, nz, k.disenos?.[antes] || base.diseno, { respetar: deshacer });
        k.disenos = { ...(k.disenos || {}), [antes]: { ...dz, propuesta: antes } };
      }
      else {
        const dz = mezclar(base.diseno, nz, k.diseno, { respetar: deshacer });
        if (Object.keys(dz).length) k.diseno = dz; else delete k.diseno;
      }
    }
    if (fotos !== undefined) k = mezclar({ fotos: base.fotos }, { fotos }, k, { respetar: deshacer });
    return k;
  });
  for (const [clave, u] of Object.entries(usar)) await db.actualizarAssets(e.id, [{ clave, usar: u }]);
  if (Object.keys(usar).length) invalidar(sv.id);
  return fila;
}

async function revertir(c, e, sv) {
  const ult = (await q(`SELECT * FROM cambios_sitio WHERE entrevista_id=$1 AND estado='aplicado' AND respaldo ? 'vivo' AND id<>$2 AND NOT (pedidos @> '[{"auto": true}]'::jsonb) ORDER BY id DESC LIMIT 1`, [e.id, c.id])).rows[0];
  if (!ult) {
    await guardar(c.id, { estado: 'aplicado', resultado: { revertir: 'sin cambios previos' } });
    return avisar(e.id, 'Todavía no he hecho cambios a tu página, así que sigue como la viste la primera vez. ¿Qué te gustaría ajustar?', { evento: 'cambios_sitio' });
  }
  const rs = ult.respaldo.vivo;
  // Con lo que ese cambio escribió se deshace solo ese cambio; los de antes de guardarlo (respaldo sin "escrito") regresan completos.
  const despues = await escribir(sv, e, { secciones: rs.secciones, diseno: rs.diseno, fotos: rs.fotos, usar: rs.usar }, rs.escrito ? { base: rs.escrito, deshacer: true } : {});
  if (igual(despues.previo, despues.contenido) && !Object.keys(rs.usar || {}).length) {
    // Esa parte se volvió a cambiar después y no se pisa: no se dice que se deshizo algo.
    await guardar(c.id, { estado: 'aplicado', resultado: { revertir: 'sin efecto', de: ult.id } });
    return avisar(e.id, 'Ese último cambio ya no está así en tu página, porque esa parte se modificó después, y no quise borrar lo más nuevo. ¿Qué parte quieres regresar y cómo estaba?', { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
  }
  await guardar(ult.id, { estado: 'revertido' });
  await guardar(c.id, { estado: 'aplicado', resultado: { revertido: ult.id } });
  return avisar(e.id, `Listo, dejé tu página como estaba antes del último cambio ✅: ${urlSitio(sv)}\nSi no lo ves, recarga la página. ¿Quieres ajustar algo más?`, { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
}

/* ---------------- Verificación del cambio (19-dic-2026) ---------------- */
// Etiqueta de vista previa, botón flotante y animaciones fuera de las capturas.
const CSS_CAPTURA = '.etq,.wa,.credito-ilus{display:none!important}*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important}';

/** Una carga de la página a un ancho: captura de la primera pantalla, de cada selector, medidas y reglas CSS que no aplican. */
async function verificarEn(sv, ancho, { selectores = [], reglas = '', reglasAntes = '', sinCapturas = false } = {}) {
  if (!config.renderUrl) return null;
  const url = `${config.urlClientes}/s/${sv.slug}?v=${Date.now()}`;
  const r = await fetch(`${config.renderUrl}/v1/verificar`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url, ancho, selectores, reglas, reglas_antes: reglasAntes, sin_capturas: sinCapturas, css: CSS_CAPTURA }), signal: AbortSignal.timeout(120000),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json().catch(() => null);
  if (!j || j.error) return null;
  return { pantalla: j.pantalla || null, secciones: Object.fromEntries((j.secciones || []).map((x) => [x.sel, x.url])), cajas: j.cajas || {}, huerfanas: j.huerfanas || [], letras: j.letras || null };
}
/** Con qué letra se pinta de verdad cada parte: {titulos, cuerpo, menu, botones} (las que se pudieron medir), o null. */
export async function letrasQueSeVen(sv) {
  const tope = new Promise((ok) => { setTimeout(() => ok(null), 12000).unref?.(); });
  const l = (await Promise.race([verificarEn(sv, ANCHOS[0], { sinCapturas: true }), tope]))?.letras;
  if (!l) return null;
  return Object.fromEntries([['titulos', l.titulos], ['cuerpo', l.textos], ['menu', l.menu], ['botones', l.botones]].filter(([, x]) => x?.[0]?.letra).map(([k, x]) => [k, x[0].letra]));
}
/** Computadora y celular a la vez. → {1366: {...}|null, 390: {...}|null} */
async function verificarAmbos(sv, opts) {
  const rs = await Promise.all(ANCHOS.map((a) => verificarEn(sv, a, opts)));
  return Object.fromEntries(ANCHOS.map((a, i) => [a, rs[i]]));
}
const cajasDe = (d) => Object.fromEntries(ANCHOS.map((a) => [a, d?.[a]?.cajas || {}]));
/** Problemas de la letra en computadora y celular, según lo que midió el navegador (vacío si está bien o no se pudo medir). */
const revisarLetra = (despues, par) => [...new Set(ANCHOS.flatMap((a) => comprobarLetra(despues?.[a]?.letras, par).problemas))];

/** Completa las capturas/medidas de ANTES con los selectores que todavía no tiene (el sitio está como estaba). */
async function completarAntes(sv, antes, selectores) {
  const base = antes || Object.fromEntries(ANCHOS.map((a) => [a, null]));
  const faltan = selectores.filter((sel) => ANCHOS.some((a) => !base[a] || !(sel in (base[a].cajas || {}))));
  if (base[ANCHOS[0]] && !faltan.length) return base;
  const r = await verificarAmbos(sv, { selectores: faltan });
  for (const a of ANCHOS) {
    if (!r[a]) continue;
    base[a] = base[a]
      ? { ...base[a], secciones: { ...base[a].secciones, ...r[a].secciones }, cajas: { ...base[a].cajas, ...r[a].cajas } }
      : r[a];
  }
  return base;
}

const ESQUEMA_VISTA = {
  type: 'object',
  properties: {
    se_ve: { type: 'boolean', description: 'true si en las capturas DESPUÉS o en la lista de lo que cambió se alcanza a ver la parte que el cliente pidió cambiar.' },
    ok: { type: 'boolean', description: 'true solo si el DESPUÉS cumple lo que pidió el cliente y se ve bien en computadora y en celular.' },
    problemas: { type: 'array', items: { type: 'string' }, description: 'Qué falta o qué se ve mal, en palabras sencillas para el cliente, sin selectores ni términos técnicos (p. ej. "el logo se ve del mismo tamaño", "en celular el texto se encima con la foto").' },
  },
  required: ['se_ve', 'ok'],
};

/** Compara capturas antes/después (primera pantalla y secciones, computadora y celular) y medidas contra el pedido. */
async function revisarVista(pedidos, antes, despues, medidas = '', noPudo = [], aceptado = [], diferencias = []) {
  const contenido = [{ type: 'text', text: `PEDIDO DEL CLIENTE:\n${pedidos.map((p) => `- ${p.texto}`).join('\n')}\n\nCompara ANTES y DESPUÉS (computadora 1366 px y celular 390 px): la primera pantalla y cada sección indicada. "No existe" significa que esa sección no está en la página (correcto si el cliente pidió quitarla).${medidas ? `\n\nMEDIDAS REALES (ancho×alto en px, medidas en el navegador; si pidió otro tamaño y la medida no cambió, NO cumple):\n${medidas}` : ''}${diferencias.length ? `\n\nLO QUE CAMBIÓ EN LA PÁGINA (textos, fotos y descripciones de fotos, leído de la página misma; úsalo para lo que no se nota en una captura):\n${diferencias.join('\n')}` : ''}` }];
  let imagenes = 0;
  const par = (titulo, a, d) => {
    if (imagenes >= 16) return;
    contenido.push({ type: 'text', text: `ANTES · ${titulo}${a ? '' : a === undefined ? ': sin captura (no es una falla)' : ': no existe'}` });
    if (a) { contenido.push({ type: 'image', source: { type: 'url', url: a } }); imagenes++; }
    contenido.push({ type: 'text', text: `DESPUÉS · ${titulo}${d ? '' : ': no existe'}` });
    if (d) { contenido.push({ type: 'image', source: { type: 'url', url: d } }); imagenes++; }
  };
  for (const ancho of ANCHOS) {
    const a = antes?.[ancho] || {}, d = despues?.[ancho] || {};
    const nombre = ancho <= 500 ? 'celular' : 'computadora';
    par(`primera pantalla · ${nombre}`, a.pantalla, d.pantalla);
    for (const sel of Object.keys(d.secciones || {})) par(`${sel} · ${nombre}`, a.secciones?.[sel], d.secciones[sel]);
  }
  if (aceptado.length) contenido.push({ type: 'text', text: `EL CLIENTE ELIGIÓ ESTO A PESAR DE LA ADVERTENCIA (no lo cuentes como falla): ${aceptado.join('; ')}` });
  if (noPudo.length) contenido.push({ type: 'text', text: `PARTES QUE NO SE PUEDEN HACER (se le avisará al cliente; no las cuentes como falla): ${noPudo.join('; ')}` });
  try {
    const r = await pedirJSON({
      system: 'Revisas cambios en la página web de un cliente. Dices si el DESPUÉS cumple exactamente lo que pidió y si se ve profesional: sin texto encimado ni cortado, sin desbordes horizontales, sin fotos deformadas, sin huecos raros, legible en celular. Sé estricto con lo pedido: si pidió algo más grande, más chico, en otro lugar o con otro color y en el DESPUÉS se ve igual que en el ANTES, NO cumple. Solo cuentan como falla los problemas NUEVOS o lo que no se hizo: si un problema ya se veía igual en el ANTES y no tiene que ver con el pedido, no lo pongas. Si ni en las capturas ni en LO QUE CAMBIÓ EN LA PÁGINA se alcanza a ver la parte que pidió cambiar, pon se_ve=false y no lo cuentes como falla. En "problemas" habla solo de su página, nunca de las capturas ni de cómo la revisaste.',
      contenido, schema: ESQUEMA_VISTA, model: config.anthropicModel, max_tokens: 800, timeoutMs: 180000,
    });
    return { ok: !!r.data.ok, se_ve: r.data.se_ve !== false, problemas: r.data.problemas || [] };
  } catch (err) { return { ok: true, se_ve: false, problemas: [], error: err.message }; }
}

/* ---------------- Paleta o letra elegida con las imágenes (30-dic-2026) ---------------- */
const enComillas = (x) => `*${x}*`;
/** "la letra *X* en títulos y *Y* en textos" / "la paleta *z*" / los originales. */
export const queEligio = ({ tipo, valor }) => (tipo === 'paleta'
  ? (valor.disenador ? 'los colores originales del diseño' : `la paleta ${enComillas(valor.nombre.replace(/^./, (x) => x.toLowerCase()))}`)
  : valor.parte ? (valor.disenador ? `la letra original del diseño en ${NOMBRE_PARTE[valor.parte]}` : `la letra ${enComillas(valor.familia)} en ${NOMBRE_PARTE[valor.parte]}`)
  : (valor.disenador ? 'la letra original del diseño' : `la letra ${enComillas(valor.titulos)} en títulos y ${enComillas(valor.cuerpo)} en textos`));

/** Letra con la que debe verse la página después de elegir (la elegida, o la de su diseño si pidió la original). */
function letraEsperada(sv, brief, valor) {
  // La original: cada diseño reparte sus letras a su modo; que ya no esté la elegida se comprueba en lo guardado, no contra una letra.
  if (valor.disenador) return null;
  return valor.parte ? { parte: valor.parte, familia: valor.familia } : { titulos: valor.titulos, cuerpo: valor.cuerpo };
}

const ligaDe = (sv, brief) => (versionesDe(sv, brief).length > 1 ? urlVersion(sv, letraActiva(sv, brief)) : urlPublica(sv, { previa: !sv.url_publica && !sv.dominio }));
/** La misma liga con la versión al final: obliga al navegador a pedir la página nueva. */
const ligaFresca = (sv, brief) => `${ligaDe(sv, brief)}?v=${sv.version}`;

/**
 * Aplica la paleta o la letra elegida y solo dice "Ya quedó" cuando la vio en la página, en computadora y en celular.
 * Con `queja` (el cliente dice que no cambió) primero vuelve a mirar: si está bien se lo dice con lo que vio; si no, la pone otra vez.
 */
// La página no tiene esa parte donde se busca (hay diseños sin menú de arriba): lo hace el editor, que ve el HTML.
const PASA_AL_EDITOR = Symbol('editor');
async function aplicarMarcaRevisada(c, e, sv) {
  const { marca: el, queja } = c.pedidos[0];
  const que = queEligio(el);
  const par = el.tipo === 'letra' ? letraEsperada(sv, e.brief, el.valor) : null;
  const antes = queja ? null : await verificarAmbos(sv, {}).catch(() => null);
  const mirar = async (sitio, { cambio = true } = {}) => {
    const d = await verificarAmbos(sitio, {});
    if (el.valor.disenador) return { medida: ANCHOS.every((a) => d[a]?.pantalla), problemas: [] };
    if (el.tipo === 'letra') {
      const rs = ANCHOS.map((a) => comprobarLetra(d[a]?.letras, par || {}));
      return { medida: !!par && rs.every((x) => x.medida), sinParte: !!par?.parte && ANCHOS.every((a) => d[a]?.letras?.textos?.length && !d[a].letras[par.parte]?.length), problemas: [...new Set(rs.flatMap((x) => x.problemas))] };
    }
    if (!ANCHOS.every((a) => d[a]?.pantalla)) return { medida: false, problemas: [] };
    // Si la paleta ya estaba puesta no hay un "antes" distinto con qué comparar.
    const ia = await revisarVista([{ texto: instruccionCambio(el) }], cambio ? antes : null, d, '', []);
    return { medida: !ia.error && ia.se_ve, problemas: ia.ok || !ia.se_ve ? [] : (ia.problemas.length ? ia.problemas : ['los colores no se ven como la paleta que elegiste']) };
  };
  const cierre = (sitio) => { const vers = versionesDe(sitio, e.brief); const l = letraActiva(sitio, e.brief); return vers.length > 1 ? ` (versión *${l}*)` : ''; };
  const guardado = (dz) => (el.tipo === 'letra' && el.valor.parte ? (el.valor.disenador ? null : dz?.letras_partes?.[el.valor.parte] === el.valor.familia) : el.tipo === 'letra' ? (el.valor.disenador ? !dz?.fuentes : dz?.fuentes?.titulos === el.valor.titulos && dz?.fuentes?.cuerpo === el.valor.cuerpo) : null);

  if (queja && guardado(sv.contenido?.diseno) !== false) {
    const r = await mirar(sv).catch(() => ({ medida: false, problemas: [] }));
    if (r.medida && !r.problemas.length) {
      await guardar(c.id, { estado: 'aplicado', resultado: { marca: el, vista: { ok: true, revisada: true }, queja: true } });
      return avisar(e.id, `Volví a abrir tu página en computadora y en celular y ya sale con ${que}. Si en tu pantalla sigue la de antes, ábrela con esta liga, que trae la versión nueva:\n${ligaFresca(sv, e.brief)}\n\nSi ya la ves pero no te convence, dime *otra ${el.tipo === 'letra' ? 'letra' : 'paleta'}* y te enseño más opciones.`, { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
    }
  }
  let nuevo = await aplicarMarcaVersion(sv, e.brief, el);
  const previo = nuevo.previo?.diseno ?? null, escrito = { diseno: nuevo.contenido?.diseno ?? null }, cambio = !igual(previo, escrito.diseno);
  if (cambio) await guardar(c.id, { respaldo: { vivo: { secciones: {}, diseno: previo, usar: {}, escrito } } });
  const quitar = () => escribir(nuevo, e, { diseno: previo }, { deshacer: true, base: escrito });
  let r;
  try {
    await renderSitio(nuevo, { previa: true });
    r = await mirar(nuevo, { cambio });
    if (r.medida && r.problemas.length) { invalidar(nuevo.id); r = await mirar(await porId(nuevo.id), { cambio }); } // una segunda mirada: la letra a veces tarda en bajar
  } catch (err) {
    nuevo = await quitar();
    console.error('[cambios vivo] marca restaurada', c.id, err);
    return noPude(c, e, { error: String(err.message || err).slice(0, 500), no_pude: [`poner ${que.replace(/\*/g, '')}`] });
  }
  if (r.sinParte) { await quitar(); return PASA_AL_EDITOR; }
  nuevo = (await porId(nuevo.id)) || nuevo;
  const vista = { ok: !r.problemas.length, revisada: r.medida, problemas: r.problemas };
  await guardar(c.id, { estado: 'aplicado', resultado: { marca: el, vista, ...(queja ? { queja: true } : {}) } });
  if (!vista.ok) {
    await avisarEquipo('La letra o los colores que eligió el cliente no se ven en su página', `${e.brief?.negocio?.nombre || e.id} · ${urlSitio(nuevo)}\nEligió: ${que}\n${r.problemas.join('\n')}`, e.id).catch(() => {});
    return avisar(e.id, `Puse ${que}, pero al revisar tu página${cierre(nuevo)} todavía no se ve completo: ${problemasParaCliente(vista).join('; ') || 'una parte sigue como antes'} 😔\nYa le avisé al equipo para terminarlo. Así se ve ahora:\n${ligaFresca(nuevo, e.brief)}`, { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
  }
  const cab = `Tu página${cierre(nuevo)} ya tiene ${que}.`;
  return avisar(e.id, r.medida
    ? `Ya quedó ✅ ${cab} Lo revisé en computadora y en celular. Recarga para verlo:\n${ligaDe(nuevo, e.brief)}\n¿Hay algo más que quieras ajustar?`
    : `Guardé ${que}, pero no pude abrir tu página para comprobarlo. Recárgala y dime si la ves:\n${ligaFresca(nuevo, e.brief)}`, { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
}

const PARTE_EN_CSS = { menu: /\bnav\b|menu|header|ligas/i, botones: /btn|boton|button|cta/i, titulos: /\bh[1-3]\b|titul/i, textos: /(^|[\s,>])(p|li|body)\b/i };
/** Letras por parte sin las que el editor acaba de cambiar con CSS (si no, la de antes le gana y el cambio no se ve). */
export function sinPartesDelCss(partes, css, cssAntes = '') {
  const nuevas = [...String(css || '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /font(-family)?\s*:/i.test(m[2]) && !String(cssAntes || '').includes(m[0].trim())).map((m) => m[1]);
  return Object.fromEntries(Object.entries(partes || {}).filter(([k]) => !nuevas.some((s) => PARTE_EN_CSS[k]?.test(s))));
}

/** Mira la primera pantalla y, si ahí no está lo que se pidió, el resto de la página por tramos. Sin "antes" con qué comparar. */
async function mirarComoEsta(sv, pedidos, html, primero = []) {
  const ids = [...new Set([...primero, ...idsDePagina(html).map((id) => `#${id}`)])].slice(0, 12);
  let ia = null;
  for (let i = 0; i < Math.max(1, ids.length); i += 4) {
    const d = await verificarAmbos(sv, { selectores: ids.slice(i, i + 4) });
    if (!ANCHOS.some((a) => d[a]?.pantalla)) return ia;
    ia = await revisarVista(pedidos, null, d, '', []);
    if (ia.se_ve || ia.error) return ia;
  }
  return ia;
}

/**
 * Dice que su cambio no se ve y al editor no le queda nada por hacer: se vuelve a mirar la página. Si está, se le da la liga
 * que obliga a su navegador a pedir la nueva; si no se ve o no se pudo comprobar, lo toma una persona. Nunca "explícamelo de otra forma".
 */
async function quejaYaAplicada(c, e, sv, act, plan) {
  const pedidos = c.pedidos.filter((p) => !/^\((El cliente dice|Ari pregunt)/.test(p.texto || ''));
  const ia = config.renderUrl ? await mirarComoEsta(sv, pedidos, act.htmlCompleto, selectoresDelCambio({ verificar: plan?.verificar, htmlAntes: act.htmlCompleto })).catch(() => null) : null;
  if (ia && !ia.error && ia.se_ve && ia.ok) {
    await guardar(c.id, { estado: 'aplicado', resultado: { queja: true, vista: { ok: true, revisada: true } } });
    return avisar(e.id, `Volví a abrir tu página en computadora y en celular y el cambio ya está. Si en tu pantalla sigue como antes, ábrela con esta liga, que trae la versión nueva:\n${ligaFresca(sv, e.brief)}\n\nSi lo ves pero no es lo que querías, dime qué le falta.`, { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
  }
  await guardar(c.id, { estado: 'equipo', resultado: { queja: true, vista: { ok: false, revisada: !!(ia && !ia.error && ia.se_ve), problemas: ia?.problemas || [] } } });
  await avisarEquipo('El cliente dice que su cambio no se ve y no hay nada más que editar', `${e.brief?.negocio?.nombre || e.id} · ${urlSitio(sv)}\n${c.pedidos.map((p) => `- ${p.texto}`).join('\n')}\n${(ia?.problemas || []).join('\n')}`, e.id).catch(() => {});
  return avisar(e.id, 'Lo revisé otra vez y no quedé seguro de que se vea como lo pediste, así que ya se lo pasé al equipo con lo que me escribiste. Si me mandas una captura de cómo lo ves tú, se los hago llegar.', { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
}

export async function aplicarCambioVivo(c, e, sv) {
  // Ajuste automático de secciones nuevas (11-nov-2026): no lo pidió el cliente, así que no se le escribe nada.
  const auto = (c.pedidos || []).length > 0 && c.pedidos.every((p) => p.auto);
  const decir = auto ? async () => null : avisar;
  const fallo = (cc, ee, res) => noPude(cc, ee, res, { silencioso: auto });
  await guardar(c.id, { sitio_id: sv.id });
  // Paleta o letra elegida con las imágenes: se aplica exacta y se revisa en la página, sin pasar por el planeador.
  if (c.pedidos?.[0]?.marca) {
    const r = await aplicarMarcaRevisada(c, e, sv);
    if (r !== PASA_AL_EDITOR) return r;
    c.pedidos = [{ ...c.pedidos[0], marca: undefined, texto: instruccionCambio(c.pedidos[0].marca) }];
    await guardar(c.id, { pedidos: c.pedidos });
    sv = (await porId(sv.id)) || sv;
  }
  let act = await estadoActual(e, sv);
  const conv = await conversacion(e, sv);
  const fuentes = `${c.pedidos.map((p) => p.texto).join('\n')}\n${conv.cliente}\n${JSON.stringify(act.contenido)}`.replace(/\\n/g, '\n');
  let k = sv.contenido || {};
  let errores = [], plan, v, nuevo = null, respaldo = null, vista = null, antes = null, briefAntes = null, choque = false, otraVersion = null;

  // Elegir una de sus opciones ("D", "la D", "opción D", o la liga …/p/<token>/D): no pasa por el planeador.
  const letraElegida = (() => {
    // Solo lo que escribió el cliente: se ignora el "(Ari preguntó: …)" que se agrega cuando contesta una pregunta.
    const t = c.pedidos.filter((p) => !/^\(Ari pregunt[oó]:/.test(p.texto || '')).map((p) => p.texto || '').join(' ').trim();
    if (c.pedidos.some((p) => p.media?.length) || t.length > 80) return null;
    const m = t.match(RE_ELIGE_LETRA) || t.match(RE_LIGA_LETRA);
    const L = m && m[1].toUpperCase();
    return L && act.propuestas.some((o) => o.letra === L) && L !== act.propuesta ? L : null;
  })();
  const soloPropuesta = (p) => p?.accion === 'editar' && p.propuesta && !p.css && !p.estructura && !Object.keys(p.paleta || {}).length && !p.fuentes && !Object.keys(p.secciones || {}).length;

  for (let ronda = 0; ronda < 3; ronda++) {
    // 1) Plan válido (hasta 3 intentos por ronda).
    if (letraElegida) { plan = { accion: 'editar', propuesta: letraElegida, resumen_cliente: `Cambié tu página al diseño ${letraElegida}.` }; v = validar(plan, act, fuentes, ''); errores = v.errores; }
    for (let i = 0; i < 3 && !letraElegida; i++) {
      plan = await planear(e, act, c.pedidos, conv, errores);
      if (plan.accion === 'no_se_puede' && i < 2) { errores = ['Dijiste no_se_puede, pero cambiar, quitar o agregar textos, datos, colores, fotos, acomodo o secciones SÍ se puede: busca dónde está ese texto en CONTENIDO ACTUAL (p. ej. oferta.items[].grupo o .nombre) o en HTML ACTUAL y edítalo con accion=editar (con ediciones_html puedes cambiar cualquier parte del HTML). Solo usa no_se_puede si de verdad nada de lo pedido es posible.']; v = undefined; continue; }
      if (plan.accion !== 'editar') break;
      v = validar(plan, act, fuentes, c.pedidos.map((p) => p.texto).join('\n'));
      errores = v.errores;
      if (!errores.length) break;
    }
    await guardar(c.id, { plan });
    // No repetir la misma pregunta que ya contestó (10-dic-2026): se le pide al editor hacer lo que dijo el cliente.
    if (plan.accion === 'preguntar' && !auto && ronda < 2 && preguntaRepetida(plan.pregunta, c.pedidos)) {
      errores = ['Ya le hiciste esa pregunta al cliente y ya contestó (está en el PEDIDO). No vuelvas a preguntar: haz exactamente lo que contestó con accion=editar. Las fotos de FOTOS ya están subidas; usa su URL.'];
      v = undefined; continue;
    }
    if (plan.accion === 'preguntar') {
      await guardar(c.id, { estado: 'preguntar' });
      if (auto) return fallo(c, e, { pregunta: plan.pregunta });
      return decir(e.id, plan.pregunta || '¿Me dices un poco más de lo que quieres cambiar?', { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
    }
    if (plan.accion === 'revertir') return auto ? fallo(c, e, { revertir: true }) : revertir(c, e, sv);
    if (plan.accion !== 'editar' || !v) return fallo(c, e, { errores, no_pude: plan.no_pude || [] });
    const cssNuevo = typeof plan.css === 'string' && plan.css.trim() !== (act.css || '').trim() ? plan.css.trim() : null;
    const estNueva = v.estructura && JSON.stringify(v.estructura) !== JSON.stringify(act.estructura || null) ? v.estructura : null;
    const propNueva = plan.propuesta && plan.propuesta !== act.propuesta ? plan.propuesta : null;
    const fuentesNuevas = plan.fuentes?.titulos && plan.fuentes?.cuerpo && JSON.stringify(plan.fuentes) !== JSON.stringify(act.fuentes || null) ? { titulos: plan.fuentes.titulos, cuerpo: plan.fuentes.cuerpo } : null;
    const edNuevas = v.ediciones?.length ? v.ediciones : null;
    const hay = plan.accion === 'editar' && (edNuevas || Object.keys(v.secciones).length || Object.keys(v.paleta).length || cssNuevo !== null || estNueva || propNueva || fuentesNuevas || plan.portada_foto || plan.fotos_quitar?.length || plan.fotos_poner?.length);
    if ((!hay || errores.length) && c.pedidos.some((p) => p.queja)) return quejaYaAplicada(c, e, sv, act, plan);
    if (!hay || errores.length) return fallo(c, e, { errores, no_pude: plan.no_pude || [] });

    // 2) Antes: medidas y capturas de lo que va a cambiar (computadora y celular), con el sitio como estaba.
    // La revisión se había apagado el 4-dic porque deshacía cambios válidos; ahora el último intento no se deshace (ver 5).
    const cambiaVista = !!edNuevas || cssNuevo !== null || estNueva || propNueva || fuentesNuevas || Object.keys(v.paleta).length;
    const tocaPagina = cambiaVista || !!plan.portada_foto || !!plan.fotos_quitar?.length || !!plan.fotos_poner?.length || Object.keys(v.secciones).length > 0;
    const revisar = !auto && tocaPagina && !!config.renderUrl;
    if (revisar) antes = await completarAntes(sv, antes, selectoresDelCambio({ verificar: plan.verificar, secciones: Object.keys(v.secciones), htmlAntes: act.htmlCompleto })).catch(() => antes);

    // 3) Respaldo exacto y escritura.
    const usar = {};
    for (const cl of plan.fotos_quitar || []) usar[cl] = false;
    for (const cl of plan.fotos_poner || []) usar[cl] = true;
    const tocaDiseno = !!cambiaVista;
    respaldo = {
      secciones: Object.fromEntries(Object.keys(v.secciones).map((s) => [s, k[s] ?? null])),
      diseno: tocaDiseno ? (k.diseno ?? null) : undefined,
      fotos: plan.portada_foto ? (k.fotos ?? null) : undefined,
      usar: Object.fromEntries(Object.keys(usar).map((cl) => [cl, act.fotos.find((a) => a.clave === cl)?.usar !== false])),
    };
    await guardar(c.id, { respaldo: { vivo: respaldo } });
    let diseno = tocaDiseno ? { ...(propNueva ? {} : (k.diseno || {})), ...(Object.keys(v.paleta).length ? { paleta: { ...(k.diseno?.paleta || {}), ...v.paleta } } : {}), ...(cssNuevo !== null ? { css: cssNuevo } : {}), ...(estNueva ? { estructura: estNueva } : {}), ...(propNueva ? { propuesta: propNueva } : {}), ...(fuentesNuevas ? { fuentes: fuentesNuevas, letra_firme: true } : {}), ...(edNuevas && !propNueva ? { ediciones: [...(k.diseno?.ediciones || []), ...edNuevas] } : {}) } : undefined;
    // La letra que eligió aparte para el menú, los botones… cede si ahora pide otra (para toda la página o para esa parte).
    if (diseno?.letras_partes && !propNueva) {
      const lp = fuentesNuevas ? {} : sinPartesDelCss(diseno.letras_partes, cssNuevo, act.css);
      diseno = { ...diseno, letras_partes: lp }; if (!Object.keys(lp).length) delete diseno.letras_partes;
    }
    // Opción de la ronda nueva: pasa a ser su propuesta (se deshace si la página no queda bien).
    if (propNueva && act.propuestas[0]?.nueva && !briefAntes) {
      briefAntes = await adoptarOpcionNueva(e, propNueva);
      if (briefAntes) diseno = {};
    }
    const fotosNuevas = plan.portada_foto ? { ...(k.fotos || {}), portada_asset_id: plan.portada_foto } : undefined;
    try { nuevo = await escribir(sv, e, { secciones: v.secciones, diseno, fotos: fotosNuevas, usar }, { siChoca: !choque }); } catch (err) {
      if (err.message !== CHOQUE) throw err;
      // El dueño guardó esa misma sección en su panel mientras se trabajaba: se planea otra vez sobre lo de ahora.
      await restaurarBrief(e, briefAntes); briefAntes = null;
      choque = true; sv = (await porId(sv.id)) || sv; k = sv.contenido || {}; act = await estadoActual(e, sv); antes = null; errores = []; ronda--; continue;
    }
    // El cliente se pasó a otra versión mientras se trabajaba en esta: lo que ve ahora es otra página, no se revisa contra ella.
    otraVersion = !propNueva && tocaDiseno && letraActiva(sv, e.brief) !== letraActiva(nuevo, e.brief) ? letraActiva(sv, e.brief) : null;
    // Lo que escribió este cambio: con eso se deshace solo esto, aunque después se haya cambiado otra cosa.
    // Es lo que quiso escribir, no lo que quedó guardado: ahí ya viene junto lo que otro haya guardado mientras tanto.
    const escrito = { ...v.secciones, ...(tocaDiseno ? { diseno } : {}), ...(fotosNuevas ? { fotos: fotosNuevas } : {}) };
    await guardar(c.id, { respaldo: { vivo: { ...respaldo, escrito } } });
    const deshacer = async () => { sv = await escribir(nuevo, e, respaldo, { deshacer: true, base: escrito }); k = sv.contenido || {}; await restaurarBrief(e, briefAntes); briefAntes = null; };
    let htmlNuevo = '';

    // 4) La página se arma con lo nuevo.
    try {
      htmlNuevo = await renderSitio(await porId(nuevo.id), { previa: true });
      if (!htmlNuevo || htmlNuevo.length < 500) throw new Error('página vacía');
    } catch (err) {
      await deshacer();
      console.error('[cambios vivo] restaurado', c.id, err);
      return fallo(c, e, { error: String(err.message || err).slice(0, 500) });
    }

    // 5) Comprobación del cambio: reglas CSS nuevas que no le aplican a nada, tamaño pedido que no cambió y revisión con
    //    capturas contra lo pedido. Si no cumple, se deshace y el editor lo vuelve a intentar con los problemas encontrados.
    //    En el último intento el cambio se queda (no se bloquean pedidos válidos) y Ari dice la verdad (ver mensaje abajo).
    vista = null;
    if (!otraVersion && (cssNuevo !== null || revisar)) {
      const huerf = { reglas: cssNuevo || '', reglasAntes: act.css || '' };
      // Se captura la parte que cambió, aunque el editor no la haya indicado o haya dado un selector que no existe.
      const selectores = selectoresDelCambio({ verificar: plan.verificar, secciones: Object.keys(v.secciones), htmlAntes: act.htmlCompleto, htmlDespues: htmlNuevo });
      const diferencias = diferenciasDePagina(act.htmlCompleto, htmlNuevo);
      let despues = await verificarAmbos(nuevo, { selectores, ...huerf, sinCapturas: !revisar });
      const noPudo = (plan.no_pude || []).filter(Boolean), aceptado = (plan.aceptado_por_cliente || []).filter(Boolean);
      const mirar = (d) => revisarVista(c.pedidos, antes, d, textoMedidas(cajasDe(antes), cajasDe(d)), noPudo, aceptado, diferencias);
      let ia = revisar && ANCHOS.some((a) => despues[a]?.pantalla) ? await mirar(despues) : null;
      // No alcanzó a ver lo que se pidió: se recorre el resto de la página antes de opinar.
      if (ia && !ia.error && !ia.se_ve) {
        const vistas = new Set(selectores);
        const resto = idsDePagina(htmlNuevo).map((id) => `#${id}`).filter((x) => !vistas.has(x)).slice(0, 8);
        for (let i = 0; i < resto.length && !ia.se_ve && !ia.error; i += 4) {
          const mas = await verificarAmbos(nuevo, { selectores: resto.slice(i, i + 4) });
          const j = await mirar(mas);
          if (j.se_ve || j.error) ia = j;
        }
      }
      // Lo que nadie alcanzó a ver no se da por malo ni por bueno.
      if (ia && !ia.se_ve) ia = { ...ia, ok: true, problemas: [] };
      const cajasA = cajasDe(antes), cajasD = cajasDe(despues);
      const huerfanas = cssNuevo !== null ? (ANCHOS.map((a) => despues[a]).find(Boolean)?.huerfanas || []) : [];
      const tamano = revisar && (cssNuevo !== null || edNuevas || estNueva) && !Object.keys(v.secciones).length ? tamanoSinCambio(c.pedidos.map((p) => p.texto).join('\n'), cajasA, cajasD) : [];
      const medidas = textoMedidas(cajasA, cajasD);
      // Letra pedida al editor: se comprueba con la letra con que de verdad se pinta la página.
      const letra = fuentesNuevas ? revisarLetra(despues, fuentesNuevas) : [];
      const objetivas = [...problemasHuerfanas(huerfanas), ...tamano, ...letra];
      vista = { ok: !objetivas.length && (ia ? ia.ok : true), revisada: !!(ia && !ia.error && ia.se_ve), problemas: [...letra, ...(ia?.problemas || [])], huerfanas, tamano, medidas, selectores, ronda, ...(ia?.error ? { error: ia.error } : {}), ...(revisar && !ia ? { sin_capturas: true } : {}) };
      if (!vista.ok && ronda < 2) {
        await deshacer();
        errores = [...objetivas, ...(ia && !ia.ok ? [`La revisión con capturas (antes y después, computadora y celular) encontró: ${ia.problemas.join('; ') || 'no cumple lo pedido'}.`] : []), 'Corrige el plan (CSS, estructura o secciones) para que el resultado cumpla. Lo que de verdad no se puede va en no_pude.'];
        nuevo = null;
        act = await estadoActual(e, sv); // lo que haya cambiado mientras tanto también cuenta para el siguiente intento
        continue;
      }
    }
    break;
  }
  if (!nuevo) return fallo(c, e, { errores, vista });

  const pendientes = (plan.no_pude || []).filter(Boolean);
  // Último intento que todavía no cumple: el cambio se queda, pero no se dice "Ya quedó" y se avisa al equipo.
  let pendientesVista = [];
  if (vista && !vista.ok) {
    pendientesVista = problemasParaCliente(vista);
    if (!pendientesVista.length) pendientesVista = ['el cambio no se ve como lo pediste'];
    if (!auto) await avisarEquipo('Cambio de página que no quedó como lo pidió el cliente', `${e.brief?.negocio?.nombre || e.id} · ${urlSitio(nuevo)}\nPedido:\n${c.pedidos.map((p) => `- ${p.texto}`).join('\n')}\n\nRevisión después de 3 intentos:\n${[...problemasHuerfanas(vista.huerfanas), ...(vista.tamano || []), ...(vista.problemas || [])].join('\n') || 'no cumple lo pedido'}${vista.medidas ? `\n\nMedidas:\n${vista.medidas}` : ''}`, e.id).catch(() => {});
  }
  await guardar(c.id, { estado: 'aplicado', resultado: { secciones: Object.keys(v.secciones), paleta: v.paleta, css: !!plan.css, vista, pendientes, pendientes_vista: pendientesVista } });
  const extra = pendientes.length ? `\n\nLo que no pude hacer: ${pendientes.join('; ')}. ¿Me lo explicas de otra forma o me dices qué prefieres?` : '';
  await registrarSeccionesVistas(nuevo).catch(() => {});
  // Varias versiones (24-nov-2026): con más de una, cada confirmación dice la letra y lleva la liga de esa versión.
  const vers = versionesDe(nuevo, e.brief);
  const activa = letraActiva(nuevo, e.brief);
  if (otraVersion) return decir(e.id, `Guardé tu cambio en la *${otraVersion}*, que es la que estábamos trabajando cuando lo pediste:\n${urlVersion(nuevo, otraVersion)}\n\nAhora estás viendo la *${activa}*. Si lo quieres también ahí, dímelo.`, { evento: 'cambios_sitio', datos: { cambio_id: c.id, version: otraVersion } });
  if (vers.length > 1 && activa) {
    const decidida = nuevo.contenido?.diseno_final?.letra;
    const otras = vers.filter((l) => l !== activa);
    const cierre = decidida ? '¿Hay algo más que quieras ajustar?' : `Cuando decidas, dime *me quedo con la ${activa}* (o con la que prefieras).`;
    if (propNuevaFinal(plan, activa)) {
      return decir(e.id, `Ahora estamos trabajando la *${activa}* 👇\n${urlVersion(nuevo, activa)}\n\n${otras.length === 1 ? `Tu versión de la *${otras[0]}* queda guardada con sus cambios` : 'Tus otras versiones quedan guardadas con sus cambios'}:\n${otras.map((l) => `*${l}* · ${urlVersion(nuevo, l)}`).join('\n')}\n\nLos cambios de diseño que me pidas ahora van a la *${activa}*; los de textos, fotos y datos se ven en todas.${extra}\n${cierre}`, { evento: 'cambios_sitio', datos: { cambio_id: c.id, version: activa } });
    }
    return decir(e.id, mensajeConfirmacion({ encabezado: `Cambio en la *${activa}*:`, resumen: plan.resumen_cliente, url: urlVersion(nuevo, activa), vista, pendientesVista, extra, cierre }), { evento: 'cambios_sitio', datos: { cambio_id: c.id, version: activa } });
  }
  return decir(e.id, mensajeConfirmacion({ resumen: plan.resumen_cliente, url: urlSitio(nuevo), vista, pendientesVista, extra }), { evento: 'cambios_sitio', datos: { cambio_id: c.id } });
}

/* ---------------- Secciones nuevas: la IA las ajusta para que combinen (11-nov-2026) ---------------- */
const idsSecciones = (html) => [...String(html || '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
const personalizado = (sv) => { const dz = sv?.contenido?.diseno || {}; return !!(String(dz.css || '').trim() || dz.estructura); };

/** Guarda qué secciones tenía la página cuando se hizo el último ajuste de diseño. */
const revisando = new Set();
export async function registrarSeccionesVistas(sv) {
  revisando.add(sv.id);
  try {
    const html = await renderSitio(await porId(sv.id), { previa: true });
    await q(`UPDATE sitios_vivos SET contenido = jsonb_set(contenido, '{_secciones_vistas}', $2::jsonb) WHERE id=$1`, [sv.id, JSON.stringify(idsSecciones(html))]);
  } finally { revisando.delete(sv.id); }
}

/**
 * Lo llama renderSitio. Si el diseño tiene ajustes del cliente y aparece una sección que no existía cuando se hicieron
 * (contenido nuevo desde el panel, la entrevista o el chat), se encola un ajuste automático y silencioso para esa sección.
 */
export async function revisarSeccionesNuevas(sv, html) {
  if (!sv?.id || revisando.has(sv.id) || !personalizado(sv)) return;
  revisando.add(sv.id);
  try {
    const ids = idsSecciones(html);
    const vistas = (await q(`SELECT contenido->'_secciones_vistas' AS v FROM sitios_vivos WHERE id=$1`, [sv.id])).rows[0]?.v;
    // Sitios con ajustes de antes de esta regla: se toma la foto actual como punto de partida.
    if (!Array.isArray(vistas)) { await q(`UPDATE sitios_vivos SET contenido = jsonb_set(contenido, '{_secciones_vistas}', $2::jsonb) WHERE id=$1`, [sv.id, JSON.stringify(ids)]); return; }
    const nuevas = ids.filter((x) => !vistas.includes(x));
    if (!nuevas.length) return;
    const ocupado = (await q(`SELECT 1 FROM cambios_sitio WHERE entrevista_id=$1 AND estado IN ('pendiente','aplicando') LIMIT 1`, [sv.entrevista_id])).rowCount;
    if (ocupado) return; // se revisa en el siguiente armado de la página
    await q(`UPDATE sitios_vivos SET contenido = jsonb_set(contenido, '{_secciones_vistas}', $2::jsonb) WHERE id=$1`, [sv.id, JSON.stringify([...new Set([...vistas, ...nuevas])])]);
    const texto = `(ajuste automático) Aparecieron secciones nuevas en la página: ${nuevas.map((x) => `#${x}`).join(', ')}. Ajusta solo su aspecto con CSS para que combinen con los cambios visuales que el cliente ya pidió en el resto del sitio.`;
    await q(`INSERT INTO cambios_sitio (entrevista_id, sitio_id, pedidos, aplicar_en) VALUES ($1, $2, $3::jsonb, now() + interval '5 seconds')`, [sv.entrevista_id, sv.id, JSON.stringify([{ texto, media: [], auto: true, t: new Date().toISOString() }])]);
    await db.evento(sv.entrevista_id, 'ajuste_automatico_encolado', { secciones: nuevas }).catch(() => {});
    const { cronCambios } = await import('../entrevista/cambios.js');
    setTimeout(() => cronCambios().catch((err) => console.error('ajuste automático', err)), 8000).unref?.();
  } catch (err) { console.error('[secciones nuevas]', sv.id, err.message); }
  finally { revisando.delete(sv.id); }
}
