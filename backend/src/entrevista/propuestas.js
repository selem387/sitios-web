// Paso de propuestas visuales dentro de la entrevista (entre B6 fotos y B7 confianza):
// 1) revisar materiales (logo, fotos, menú); si no alcanzan para una propuesta digna, decirlo y pedir mejores,
//    con la opción "no las tengo" → se trabaja con lo que mandó (nunca se omiten sus imágenes);
// 2) mandar 3 opciones A/B/C con su logo, colores y fotos; 3) registrar la elegida (o mezclas / ninguna).
// Estado en brief.marca.propuestas = {estado, pedidos, opciones[], elegido, colores_de, rechazos[], comentario}.
import { procesarMateriales } from '../generador/materiales.js';
import { interpretarEleccion } from '../generador/opciones.js';
import { crearPropuestasHTML, textosPropuestas } from '../generador/propuestas_html.js';
import { resolverMapa, esLegado } from '../generador/giros/index.js';
import { ilustrativasActivas } from '../generador/ilustrativas.js';
import { reconstruirReferencia } from '../generador/reconstruir.js';
import { guardarCandidata } from '../generador/plantillas_ref.js';
import { revisarYCorregir } from '../generador/revision_visual.js';
import { coloresDePalabras, pideLogoSinHuecos, logoSinHuecos, sinPedidoLogo } from '../generador/materiales.js';
import * as db from './db.js';
import { pedirJSON } from './claude.js';
import { estudiarReferencias } from './referencias.js';
import { atenderMostradas, clasificarImagenesPedido } from './propuestas_cambios.js';
import { construirDireccion, PRESETS, LISTA_PRESETS } from '../generador/estilo_ref.js';
import { reLigaPropuesta } from '../generador/opciones/letras.js';
import { instrucciones } from '../generador/reglas_activas.js';
import { cuidarSalon } from '../generador/giros/belleza_textos.js';

const RE_LIGA_PROPUESTA = reLigaPropuesta();

const NO_TENGO = /no (las |los )?tengo|no tengo (m[aá]s|otras|mejores)|son (todas|las [uú]nicas)|con esas|as[ií] est[aá] bien|usa(lo)? (esas|lo que hay)|no hay (m[aá]s|otras)/i;
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export const propuestasPendientes = (brief) => ['pendiente_material', 'mostradas', 'rechazadas'].includes(brief?.marca?.propuestas?.estado);
// Opción ya elegida y la entrevista sigue: los cambios que pida van a su página al momento (10-nov-2026: antes Ari decía
// "ya actualicé" sin que nada cambiara, porque después de elegir nadie aplicaba los cambios).
export const ajusteElegida = (e) => e?.brief?.marca?.propuestas?.estado === 'elegida' && ['en_curso', 'pausada'].includes(e?.estado);

/** Última pregunta pendiente de Ari (para retomarla después de aplicar un cambio). */
/** Dirección (dominio) que el cliente ya dio: se guarda como en B12.3a para que Ari no la vuelva a preguntar. */
function conDireccion(brief, dominio) {
  return { ...brief, tecnico: { ...(brief.tecnico || {}), tiene_dominio: true, dominio } };
}

async function ultimaPregunta(entrevistaId) {
  const ms = await db.ultimosMensajes(entrevistaId, 30).catch(() => []);
  // Preguntas del editor de cambios (12-dic-2026, caso Tacuara): son de un pedido ya atendido, no de la entrevista.
  // "Mientras, seguimos 👇" las volvía a mandar y Ari repetía mensajes.
  const delEditor = (await db.q(`SELECT plan->>'pregunta' AS p FROM cambios_sitio WHERE entrevista_id=$1 AND plan->>'pregunta' IS NOT NULL ORDER BY id DESC LIMIT 30`, [entrevistaId]).catch(() => ({ rows: [] }))).rows
    .map((r) => String(r.p || '').trim().slice(0, 60)).filter((x) => x.length > 15);
  const yaRepetidas = ms.filter((x) => x.rol === 'agente' && /^Mientras, seguimos/.test(x.contenido || '')).map((x) => x.contenido);
  const m = [...ms].reverse().find((x) => x.rol === 'agente' && !delEditor.some((d) => String(x.contenido || '').includes(d)) && x.tipo !== 'imagen' && x.contenido?.includes('?') && !/^(Listo ✅|Seguimos 👇|Mientras, seguimos)/.test(x.contenido)
    // Confirmaciones de cambios a la página ("Ya quedó…¿algo más?", "No pude…") no son la pregunta de la entrevista.
    && !/Ya quedó|No pude|Recarga|Cuando decidas|me quedo con|Ahora estamos trabajando|Vamos con la opción|Ya estamos con la|Anoté \*/.test(x.contenido)
    // Elegir paleta, letra u opción ("¿Cuál te gusta más? Respóndeme con la letra…") no es pregunta de la entrevista:
    // repetirla después de que ya contestó la letra hacía que Ari preguntara lo mismo una y otra vez (10-dic-2026).
    && !/Respóndeme con la letra|escribe \*más\*/.test(x.contenido));
  if (!m) return null;
  const parrafos = m.contenido.split(/\n\s*\n/).filter((x) => x.includes('?'));
  const q = parrafos.at(-1)?.trim() || null;
  // Una pregunta se retoma una sola vez; si ya se repitió, no se vuelve a mandar.
  return q && !yaRepetidas.some((r) => r.includes(q.slice(0, 60))) ? q : null;
}
// Se disparan al cruzar B6 hacia adelante, aunque Ari se haya saltado B6 (antes, saltar de B5 a B7 nunca mandaba propuestas).
export const tocaPropuestas = (brief, bloqueAnterior, bloqueNuevo) =>
  !brief?.marca?.propuestas && BLOQUES_ORDEN.indexOf(bloqueNuevo) > BLOQUES_ORDEN.indexOf('B6') && bloqueAnterior !== bloqueNuevo;
const BLOQUES_ORDEN = ['B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12'];

function mensajeFaltan(mat) {
  const capturas = mat.menus.length + mat.otras.length;
  const partes = ['Revisé con calma las imágenes que me mandaste 👀'];
  if (capturas) partes.push(`Las ${capturas} que son capturas de tu menú o diseños sí las voy a usar en tu página (las recorto para que se vean limpias), pero para que la portada luzca profesional me falta:`);
  else partes.push('Para que tu página luzca profesional me falta:');
  partes.push(mat.faltan.map((f) => `• ${f.pedir}`).join('\n'));
  partes.push('Mándamelas cuando puedas. Si no las tienes, escríbeme *no las tengo* y armo las propuestas con lo que ya me mandaste.');
  return partes.join('\n\n');
}

function queIncluye(brief, mat) {
  const partes = [];
  if (mat?.logo) partes.push('tu logo');
  if (mat?.fundador) partes.push('tu foto');
  if ((mat?.trabajos?.length || 0) + (mat?.local?.length || 0)) partes.push(brief.negocio?.arquetipo === 'servicios' ? 'las fotos de tu trabajo' : 'tus fotos');
  if (brief.negocio?.arquetipo === 'restaurante') partes.push('tus productos', 'tu menú');
  else if (brief.oferta?.items?.length) partes.push(brief.negocio?.arquetipo === 'servicios' ? 'tus paquetes' : 'tus servicios');
  if (brief.confianza?.testimonios?.length || mat?.resenas?.length) partes.push('lo que dicen tus clientes');
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0] || 'tu información';
}

// Elementos ilustrativos (etapa 2, parte 3; decisiones 2, 4 y 5 del 18-nov-2026): al mostrar las opciones, Ari dice qué
// puso de ejemplo y ofrece cambiarlo por lo del cliente.
export function avisoIlustrativas(relleno, mat, brief = {}) {
  const fotos = !!(relleno?.hero || relleno?.fotos?.length || relleno?.fotosProducto?.length);
  const items = !!relleno?.items?.length;
  const sinLogo = !mat?.logo && brief.marca?.tiene_logo !== false && ilustrativasActivas(brief);
  if (!fotos && !items && !sinLogo) return null;
  const que = ({ tienda: 'productos', restaurante: 'platillos' })[brief.negocio?.arquetipo] || 'servicios';
  const restaurante = brief.negocio?.arquetipo === 'restaurante';
  const puse = [fotos && 'fotos de ejemplo donde me faltaron las tuyas (llevan la marca *Imagen ilustrativa*)', items && `algunos ${que} de ejemplo, sin precio (marcados *Ejemplo ilustrativo*)`].filter(Boolean);
  const pide = [fotos && (restaurante ? 'fotos de tus platillos y de tu local' : 'tus fotos'), items && (restaurante ? 'tu menú (foto o PDF)' : `tus ${que} con una descripción corta`), sinLogo && 'tu logo'].filter(Boolean);
  const y = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);
  return [puse.length ? `Para que veas cada diseño completo puse ${y(puse)}.` : '', sinLogo ? 'Como no tengo tu logo, va el nombre de tu negocio en letra.' : '', `Si me mandas ${y(pide)}, los cambio por los tuyos.`].filter(Boolean).join(' ');
}

// Decisión 9 (18-nov-2026): si la página de referencia no se pudo reconstruir, Ari lo dice y siguen las opciones normales.
export function avisoReferencia(r) {
  if (!r) return null;
  if (r.sale) return 'La *S* está hecha a partir de la página que me mandaste: tomé su estructura y su estilo, con tus textos y tus fotos.';
  // Se reconstruyó pero no pasó la revisión visual (24-nov-2026, Intiviso Lab: decía "no pude reproducirla" y sí se había hecho).
  if (r.plano_ref) return 'Armé una versión a partir de la página que me mandaste, pero al revisarla no quedó como debe y no te la quise mandar a medias. Si quieres, mándame otra página que te guste y lo intento con esa.';
  if (r.fallo) return 'No pude leer la página que me mandaste, así que te preparé otras opciones. Si quieres, mándame otra página que te guste y lo intento con esa.';
  return null;
}

function mensajeOpciones(op, brief, mat, ronda = 0) {
  const lista = op.opciones.map((o) => `*${o.letra}* · ${o.nombre}\n${o.url}`).join('\n\n');
  // Asesor de color: si sus colores no siguen las mejores prácticas, se avisa una vez con la razón y la F muestra el ajuste.
  const h = !brief.marca?.colores_aviso_aceptado && op.asesor?.hallazgos?.[0];
  const conF = op.opciones.find((o) => o.letra === 'F')?.paleta?.origen === 'sugerencia';
  const nota = h ? `Una nota sobre tus colores: ${h.mensaje_cliente}${conF ? ' La *F* ya trae ese ajuste para que compares; las demás usan tus colores tal cual.' : ''}` : null;
  return {
    textos: [
      `${ronda ? `Aquí van ${op.opciones.length} propuestas nuevas, con ${brief?.marca?.paleta_elegida?.colores || brief?.marca?.tipografia_elegida?.titulos ? 'otro acomodo (con los colores y la letra que elegiste)' : 'otros colores, letras y acomodo'}` : `Te preparé ${op.opciones.length} propuestas de tu página`}, con ${queIncluye(brief, mat)}. Ábrelas en tu celular y recórrelas completas 👇`,
      lista,
      ...(nota ? [nota] : []),
      ...(avisoIlustrativas(op.relleno, mat, brief) ? [avisoIlustrativas(op.relleno, mat, brief)] : []),
      ...(avisoReferencia(op.referencia) ? [avisoReferencia(op.referencia)] : []),
      `¿Cuál te gusta más? Respóndeme con la letra (${op.opciones.map((o) => `*${o.letra}*`).join(', ')}). ${op.opciones.length >= 2 ? `También puedes pedir mezclas, por ejemplo _la ${op.opciones[0].letra} con ${brief?.marca?.paleta_elegida?.colores ? 'la portada' : 'los colores'} de la ${op.opciones[1].letra}_. ` : ''}Si ninguna te convence, dime *ninguna* y qué te gustaría distinto.`,
    ],
    media: [],
  };
}

// Comentario del cliente al rechazar → ajustes concretos de estilo y colores para la siguiente ronda.
const ESTILOS_PALABRAS = [[/alegre|divertid|colorid|juguet|infantil/i, 'divertido'], [/elegante|fin[oa]|sofisticad/i, 'elegante'], [/minimal|sencill|limpi|simple/i, 'minimalista'],
  [/c[aá]lid|acogedor|hogare/i, 'calido'], [/modern|fresc|juvenil/i, 'fresco'], [/lujo|premium|exclusiv/i, 'lujo'], [/cl[aá]sic|tradicional/i, 'tradicional'], [/tecnol/i, 'tecnologico']];
export function ajustesDeComentario(texto, brief) {
  const marca = { ...(brief.marca || {}) };
  const est = ESTILOS_PALABRAS.find(([re]) => re.test(texto));
  if (est) marca.estilo = est[1];
  const cols = coloresDePalabras(texto.split(/[,.;\n]| y | con /i).map((x) => x.trim()).filter((x) => x && coloresDePalabras([x]).length));
  if (cols.length) marca.colores = texto.split(/[,.;\n]| y | con /i).map((x) => x.trim()).filter((x) => coloresDePalabras([x]).length);
  const ligas = texto.match(/https?:\/\/\S+/g);
  if (ligas) marca.referencias_sitios = [...new Set([...(marca.referencias_sitios || []), ...ligas])];
  return { ...brief, marca };
}
const VAGO = /^(no s[eé]|nada|ninguna|no me gust[oó]|no|igual|lo que sea)\W*$/i;

const ESTILOS = ['minimalista', 'fresco', 'calido', 'elegante', 'tecnologico', 'tradicional', 'lujo', 'divertido'];
export const PREGUNTA_RECHAZO = 'Va, te preparo otras 6 😊 Para atinarle, cuéntame qué fue exactamente lo que no te gustó: ¿los colores, el tipo de letra, cómo se acomodan tus fotos y secciones, o el ambiente en general (muy serio, muy sencillo, muy cargado…)? Si alguna se acercó, dime cuál y qué le cambiarías. Si tienes una página que te guste, mándame la liga.';

/**
 * Entiende con IA qué no le gustó de sus 6 opciones y lo convierte en cambios concretos.
 * → {claro, pregunta, resumen, estilo?, colores?, evitar?, preset?, notas?} | null si falla la IA.
 */
export async function entenderRechazo(brief, p, comentarios) {
  const opciones = (p.opciones || []).map((o) => ({ letra: o.letra, nombre: o.nombre, estilo: o.estilo, letras: o.tipografia, colores: o.paleta && { marca: o.paleta.primary || o.paleta.p, fondo: o.paleta.bg, texto: o.paleta.fg } }));
  try {
    const r = await pedirJSON({
      system: `Eres directora de arte de páginas web para negocios pequeños en México. Al cliente no le gustó ninguna de sus 6 opciones de diseño. Con lo que dijo, decide qué cambiar en las 6 nuevas.
- "claro": true si ya se sabe al menos UN cambio concreto (colores, tipo de letra, acomodo o tamaño de fotos, ambiente o estilo) o mandó una página de referencia. false si solo dijo que no le gustó o algo muy vago.
- "pregunta": si claro=false, UNA sola pregunta corta, en español de México, cálida, sin palabras técnicas (nada de layout, hero, tipografía, paleta), sobre lo que más falta saber. Si mencionó una letra, úsala ("¿Qué le cambiarías a la B?").
- "resumen": si claro=true, 1 o 2 frases en segunda persona de lo que entendiste ("Entendí que quieres colores más claros y letras más sencillas, con tus fotos más grandes").
- "estilo": uno de ${ESTILOS.join(', ')}, el que mejor refleje lo que pidió (si no hay pista, el actual).
- "colores": 2 a 4 colores en palabras sencillas si pidió colores; vacío si no habló de colores.
- "evitar": lo que pidió no repetir, en frases cortas (p. ej. "letras elaboradas", "fondos oscuros", "rojo"). Si dijo que quiere letra sencilla, incluye "letra sencilla".
- "preset": el estilo base más parecido a la página de referencia que mandó (y que no contradiga lo que pidió); si no mandó página, vacío:
${LISTA_PRESETS}
- "notas": 1 a 3 frases de lo que se debe notar en las nuevas (fotos grandes, más aire, más color…).
Nunca inventes cosas que el cliente no dijo.`,
      contenido: `NEGOCIO: ${brief.negocio?.nombre || ''} · ${brief.negocio?.giro_texto || ''}\nESTILO ACTUAL: ${brief.marca?.estilo || '-'} · COLORES DEL CLIENTE: ${JSON.stringify(brief.marca?.colores || [])}\nOPCIONES QUE VIO: ${JSON.stringify(opciones).slice(0, 3000)}\nLO QUE DIJO EL CLIENTE (en orden): ${comentarios.map((x, i) => `${i + 1}) ${x}`).join('\n')}`,
      schema: { type: 'object', properties: { claro: { type: 'boolean' }, pregunta: { type: 'string' }, resumen: { type: 'string' }, estilo: { type: 'string', enum: ESTILOS }, colores: { type: 'array', items: { type: 'string' } }, evitar: { type: 'array', items: { type: 'string' } }, preset: { type: 'string' }, notas: { type: 'string' } }, required: ['claro'] },
      max_tokens: 700,
    });
    return r.data;
  } catch (err) {
    console.error('[propuestas] entenderRechazo', err.message);
    return null;
  }
}

/** Aplica al brief los cambios entendidos (estilo, colores, qué evitar, página de referencia o estilo base). */
async function aplicarRechazo(brief, d, comentarios) {
  const marca = { ...(brief.marca || {}) };
  if (d?.estilo) marca.estilo = d.estilo;
  if (d?.colores?.length && coloresDePalabras(d.colores).length) marca.colores = d.colores;
  if (d?.evitar?.length) marca.evitar = [...new Set([marca.evitar, ...d.evitar].filter(Boolean).join(', ').split(/,\s*/))].join(', ');
  const ligas = [...new Set(comentarios.join(' ').match(/https?:\/\/[^\s)>\]]+/g) || [])].filter((u) => !RE_LIGA_PROPUESTA.test(u)).slice(0, 3);
  if (ligas.length) marca.referencias_sitios = [...new Set([...(marca.referencias_sitios || []), ...ligas])];
  const estudio = ligas.length ? await estudiarReferencias({ marca: { referencias_sitios: ligas } }).catch(() => []) : [];
  const ref = estudio.find((x) => x && !x.error) || null;
  // Estilo base solo con página de referencia: sin ella, la IA a veces elige uno que contradice lo pedido
  // (p. ej. 'editorial suave', de letra cursiva, cuando pidió letras más sencillas).
  const sencilla = /sencill|rebuscad|elaborad|cursiv/i.test(String(marca.evitar || ''));
  const preset = PRESETS[d?.preset] && !(sencilla && PRESETS[d.preset].cursiva) ? d.preset : (sencilla ? 'moderno_limpio' : 'editorial_suave');
  if (ref || ligas.length) marca.direccion_ref = construirDireccion(preset, ref);
  marca.referencias_que_gusta = [marca.referencias_que_gusta, ...comentarios, d?.notas].filter(Boolean).join(' · ').slice(0, 2000);
  return { ...brief, marca };
}

// Página de referencia (decisiones del 18-nov-2026, doc claude/pagina-referencia-plantilla.md): si el cliente mandó una
// liga (en la entrevista o al rechazar), se reconstruye su estructura y estilo como opción S, que va primero.
// Se intenta una vez por liga; si falla, Ari lo dice y siguen las opciones normales.
// Si mandó varias (24-nov-2026, Intiviso Lab mandó 5 y solo se probaba la última), se prueban de la más reciente a la
// más antigua, hasta 3 por vez, y se usa la primera que se deje reconstruir.
const ligasReferencia = (brief) => [...(brief.marca?.referencias_sitios || [])].reverse().filter((u) => /^https?:\/\//.test(u) && !/figma\.com/i.test(u));
export async function prepararReferencia(e, brief, mat, mapa, deps = {}) {
  const prev = brief.marca?.propuestas || {};
  const fallidas = new Set([...(prev.referencias_fallidas || []), prev.referencia_fallo?.url].filter(Boolean));
  const ligas = ligasReferencia(brief);
  const hecha = ligas.find((u) => prev.plano_ref?.origen === 'propia' && prev.plano_ref.url === u);
  if (hecha) return prepararUna(e, brief, mat, mapa, hecha, deps);
  let ultimo = { brief, plano_ref: null, fallo: null };
  for (const url of ligas.filter((u) => !fallidas.has(u)).slice(0, 3)) {
    ultimo = await prepararUna(e, brief, mat, mapa, url, deps);
    if (ultimo.plano_ref) return ultimo;
    if (ultimo.fallo) fallidas.add(url);
  }
  return { ...ultimo, fallidas: [...fallidas] };
}
async function prepararUna(e, brief, mat, mapa, url, { reconstruir = reconstruirReferencia } = {}) {
  const prev = brief.marca?.propuestas || {};
  if (prev.plano_ref?.origen === 'propia' && prev.plano_ref.url === url) return { brief: { ...brief, marca: { ...brief.marca, plano_ref: prev.plano_ref } }, plano_ref: prev.plano_ref, fallo: null };
  try {
    const r = await reconstruir(url, { brief, mat, titulos: mapa?.nombres || {} });
    const plano_ref = { plano: r.plano, url, origen: 'propia', parecido: r.parecido };
    if (e?.id) await db.evento(e.id, 'referencia_reconstruida', { url, parecido: r.parecido }).catch(() => {});
    return { brief: { ...brief, marca: { ...brief.marca, plano_ref } }, plano_ref, fallo: null };
  } catch (err) {
    console.warn('[propuestas] referencia', url, err.message);
    if (e?.id) await db.evento(e.id, 'referencia_fallida', { url, motivo: err.message, code: err.code || null }).catch(() => {});
    return { brief, plano_ref: null, fallo: { url, motivo: err.code || 'error' } };
  }
}

// solo (14-dic-2026, Café Montejo): letras que se piden aunque el negocio no tenga todo el material (p. ej. solo las
// plantillas aprobadas del giro); lo que falte lleva el ejemplo ilustrativo de siempre.
export async function mostrar(e, brief, mat, { ronda = 0, excluir = [], minimoLimpias = 2, solo = null } = {}) {
  // Etapa 2: propuestas desde cero con el mapa de su giro de hoy; se guarda en la propuesta y los cambios lo reutilizan.
  // excluir: letras que ya vio y rechazó ("ninguna"): las nuevas son otros diseños, no los mismos con otros colores.
  let mapa = resolverMapa(brief, 'nuevo');
  if (excluir.length && !esLegado(mapa) && mapa.lista.filter((l) => !excluir.includes(l)).length >= 4) mapa = { ...mapa, excluir: [...new Set(excluir)] };
  const ref = brief.negocio?.arquetipo === 'restaurante' ? { brief, plano_ref: null, fallo: null } : await prepararReferencia(e, brief, mat, mapa);
  brief = ref.brief;
  let textos = await textosPropuestas(brief, mat, { mapa, reglas: instrucciones('textos') });
  if (brief.negocio?.subtipo === 'belleza') textos = cuidarSalon(brief, textos, { dueno: true }).textos;
  const prev = brief.marca?.propuestas || {};
  // Agente de revisión visual y corrección (10-nov-2026): antes de mandarlas, cada opción se revisa (código + IA) y las
  // que fallan se corrigen y se vuelven a revisar. Solo se mandan las que pasan; con menos de 4, se intenta otra ronda.
  // Reglas de envío (12-nov-2026, decisión de Sebastián; antes, si pasaban menos de 2, se mandaban todas):
  //  1. Una opción con defectos medibles (contraste, texto chico, desborde, fotos con franjas, logo que no carga) nunca
  //     se envía: se corrige y se vuelve a revisar, hasta 3 intentos.
  //  2. El juicio de gusto de la IA ("genérica", "poco parecida a la referencia") no bloquea por sí solo: solo provoca
  //     otro intento de mejora.
  //  3. Si tras los 3 intentos quedan menos de 2 opciones sin defectos medibles, no se manda nada: queda el evento
  //     opciones_retenidas (sin aviso por correo mientras el chat no esté en producción) y Ari dice que las sigue afinando.
  const INTENTOS = 3;
  const aOpcion = (o) => ({ etiqueta: o.letra, letra: o.letra, layout: o.layout, nombre: o.nombre, url: o.url, estilo: o.fuentes.estilo, tipografia: { titulos: o.fuentes.titulos, cuerpo: o.fuentes.cuerpo }, paleta: o.paleta });
  let mejor = null;
  const defectuosas = new Set();
  // Tope de tiempo: el cliente está esperando en el chat. Pasado el tope no se empieza otro intento.
  const t0 = Date.now(), TOPE_MS = 9 * 60000;
  for (let intento = 0; intento < INTENTOS && (intento === 0 || Date.now() - t0 < TOPE_MS); intento++) {
    // Las que salieron con defectos medibles en el intento anterior se cambian por la siguiente de la lista del giro
    // (antes se mandaban menos de 6: a Intiviso Lab le llegaron 4 porque la R y la F no pasaron la revisión).
    const mapaIntento = defectuosas.size && !esLegado(mapa) ? { ...mapa, excluir: [...new Set([...(mapa.excluir || []), ...defectuosas])] } : mapa;
    const r = await crearPropuestasHTML(brief, mat, textos, { ronda: ronda + intento, mapa: mapaIntento, desdeCero: true, solo });
    const opciones = r.opciones.map(aOpcion);
    const rev = await revisarYCorregir(opciones, { referencia: (brief.marca?.referencias_sitios || [])[0] || null }).catch((err) => { console.error('[propuestas] revisión', err.message); return { pasan: opciones, revision: [] }; });
    const de = (l) => (rev.revision || []).find((x) => x.letra === l);
    // Sin defectos medibles: las que pasan todo y las que solo fallan por gusto.
    const limpias = opciones.filter((o) => { const v = de(o.letra); return !v || v.ok !== false || (!v.error && !(v.objetivas || []).length); });
    if (e?.id) await db.evento(e.id, 'revision_opciones', { intento, token: r.token, pasan: rev.pasan.map((o) => o.letra), sin_defectos: limpias.map((o) => o.letra), revision: (rev.revision || []).map(({ letra, ok, problemas, objetivas }) => ({ letra, ok, medibles: (objetivas || []).length, problemas })) }).catch(() => {});
    if (!mejor || limpias.length > mejor.limpias.length || (limpias.length === mejor.limpias.length && rev.pasan.length > mejor.pasan.length)) mejor = { r, pasan: rev.pasan, limpias, ronda: ronda + intento };
    for (const o of opciones) if (!limpias.includes(o)) defectuosas.add(o.letra);
    if (limpias.length >= Math.min(6, opciones.length) || (limpias.length >= 4 && intento >= 1 && Date.now() - t0 > 5 * 60000)) break;
  }
  const { r, limpias } = mejor;
  if (limpias.length < Math.max(1, minimoLimpias)) {
    if (e?.id) await db.evento(e.id, 'opciones_retenidas', { token: r.token, sin_defectos: limpias.map((o) => o.letra), intentos: INTENTOS }).catch(() => {});
    const err = new Error(`Opciones retenidas: solo ${limpias.length} sin defectos medibles tras ${INTENTOS} intentos`);
    err.code = 'OPCIONES_RETENIDAS';
    throw err;
  }
  const opciones = limpias;
  // Plantilla candidata para otros clientes del giro (decisión 5): se guarda y se avisa a Sebastián por Telegram.
  const s = opciones.find((o) => o.letra === 'S');
  if (s && ref.plano_ref && ref.plano_ref !== prev.plano_ref) guardarCandidata({ giro: brief.negocio?.arquetipo || 'generico', subtipo: brief.negocio?.subtipo_resuelto || brief.negocio?.subtipo || null, plano: ref.plano_ref.plano, urlOrigen: ref.plano_ref.url, urlMuestra: s.url, entrevistaId: e?.id, parecido: ref.plano_ref.parecido, negocio: brief.negocio?.nombre }).catch(() => {});
  // Rondas anteriores (3-dic-2026, caso Tacuara): se guardan para que el cliente pueda regresar a una opción que ya vio
  // ("me gustó la I") aunque después le hayamos mandado otras.
  const anteriores = [...(prev.anteriores || []), prev.token && prev.opciones?.length ? { token: prev.token, ronda: prev.ronda || 0, opciones: prev.opciones, textos: prev.textos || null, mapa: prev.mapa || null, relleno: prev.relleno || null, reglas: prev.reglas || [] } : null].filter(Boolean).slice(-5);
  return { propuestas: { ...prev, anteriores, estado: 'mostradas', token: r.token, opciones, textos, mapa: r.mapa, relleno: r.relleno || null, reglas: r.reglas || [], plano_ref: ref.plano_ref || r.plano_ref || null, referencia_fallo: ref.fallo || prev.referencia_fallo || null, referencias_fallidas: ref.fallidas || prev.referencias_fallidas || [], ronda: mejor.ronda, asesor_color: r.asesor?.hallazgos || [], usados: [...(prev.usados || []), r.token] }, salida: mensajeOpciones({ opciones, asesor: r.asesor, relleno: r.relleno, referencia: { ...ref, sale: opciones.some((o) => o.letra === 'S' && ref.plano_ref) } }, brief, mat, mejor.ronda) };
}

/**
 * Se llama ANTES del turno de Ari cuando hay propuestas pendientes. Devuelve
 * {responder:{textos, media}, brief, seguirConAri:boolean}.
 */
export async function atenderPropuestas(e, brief, args = {}) {
  // Logo sin el blanco de adentro de las letras (3-dic-2026, caso Tacuara: se pidió junto con elegir y se omitió).
  // Se hace aquí, antes de todo, porque ni las propuestas ni el editor de la página pueden tocar el archivo del logo.
  const est = brief?.marca?.propuestas?.estado;
  const ctx = { logo: false };
  if (e?.id && ['mostradas', 'rechazadas', 'elegida'].includes(est) && pideLogoSinHuecos(args.texto || '')) ctx.logo = (await logoSinHuecos(e.id).catch(() => 0)) > 0;
  const r = await atenderBase(e, brief, { ...args, ctx });
  if (!ctx.logo) return r;
  const aviso = 'Ya le quité el blanco de adentro de las letras a tu logo ✅ (si no lo ves, recarga la página).';
  return { ...r, responder: { ...(r.responder || {}), textos: [aviso, ...(r.responder?.textos || [])] } };
}

/**
 * Opción de una ronda anterior (3-dic-2026, caso Tacuara: eligió la I con cambios, le llegaron 4 nuevas y al volver a
 * pedir la I Ari dijo "ya no está disponible"). Busca en las rondas guardadas y, para propuestas de antes de guardarlas,
 * en las ligas que Ari mandó por el chat (solo tokens de este cliente).
 * → {token, ronda, opciones, textos?, mapa?, relleno?} | null
 */
async function rondaConOpcion(e, p, letra) {
  const tiene = (ops) => (ops || []).some((o) => (o.etiqueta || o.letra) === letra);
  const g = [...(p.anteriores || [])].reverse().find((x) => x.token !== p.token && tiene(x.opciones));
  if (g) return g;
  const usados = new Set((p.usados || []).filter((t) => t !== p.token));
  if (!usados.size || !e?.id) return null;
  const ms = await db.ultimosMensajes(e.id, 300).catch(() => []);
  for (const m of [...ms].reverse()) {
    if (m.rol !== 'agente' || !m.contenido) continue;
    const ops = [...m.contenido.matchAll(/\*([A-Z]{1,2})\* · ([^\n]+)\n(https?:\/\/\S+?\/p\/([A-Za-z0-9]{8,40})\/\1)\b/g)]
      .filter((x) => usados.has(x[4])).map((x) => ({ etiqueta: x[1], letra: x[1], nombre: x[2].trim(), url: x[3], token: x[4] }));
    const o = ops.find((x) => x.letra === letra);
    if (o) return { token: o.token, ronda: null, opciones: ops.filter((x) => x.token === o.token).map(({ token, ...x }) => x) };
  }
  return null;
}

async function atenderBase(e, brief, { texto = '', huboMedia = false, clavesNuevas = [], forzar = false, ctx = { logo: false } }) {
  let p = brief.marca?.propuestas || {};
  if (p.estado === 'pendiente_material') {
    // Con elementos ilustrativos ya no se espera material: lo que falte va de ejemplo (decisión 4 del 18-nov-2026).
    const aceptar = ilustrativasActivas(brief) || NO_TENGO.test(texto) || (p.pedidos || 0) >= 2;
    if (!aceptar && !huboMedia) return { responder: { textos: ['Cuando tengas las fotos mándamelas por aquí. Si no las tienes, escríbeme *no las tengo* y sigo con lo que ya me mandaste.'] }, brief, seguirConAri: false };
    const mat = await procesarMateriales(e.id, brief, { aceptarLoQueHay: aceptar });
    if (!mat.material_suficiente && !aceptar) {
      const nb = { ...brief, marca: { ...brief.marca, propuestas: { ...p, pedidos: (p.pedidos || 0) + 1 } } };
      return { responder: { textos: [mensajeFaltan(mat)] }, brief: nb, seguirConAri: false };
    }
    const fotos = { ...(brief.fotos || {}), acepta_lo_que_hay: aceptar };
    const m = await mostrar(e, { ...brief, fotos }, mat);
    return { responder: m.salida, brief: { ...brief, fotos, marca: { ...brief.marca, propuestas: m.propuestas } }, seguirConAri: false };
  }
  if (p.estado === 'rechazadas') {
    const comentarios = [...(p.comentarios_rechazo || []), texto].filter((x) => x && x.trim());
    const preguntas = p.preguntas_estilo || 0;
    let d = comentarios.length ? await entenderRechazo(brief, p, comentarios) : { claro: false };
    if (!d) d = { claro: !(!texto || VAGO.test(texto.trim())), resumen: '' }; // sin IA: lo de antes (palabras clave)
    // forzar: rehacerlas con lo que ya dijo, sin volver a preguntar (ruta de administración /propuestas/rehacer).
    if (!d.claro && preguntas < 2 && !forzar) {
      const pregunta = preguntas === 0 || !d.pregunta ? (d.pregunta || PREGUNTA_RECHAZO) : d.pregunta;
      return { responder: { textos: [pregunta] }, brief: { ...brief, marca: { ...brief.marca, propuestas: { ...p, comentarios_rechazo: comentarios, preguntas_estilo: preguntas + 1 } } }, seguirConAri: false };
    }
    const comentario = comentarios.join(' · ');
    const b2 = d.estilo || d.colores || d.evitar || d.preset ? await aplicarRechazo(brief, d, comentarios) : ajustesDeComentario(comentario, brief);
    const mat = await procesarMateriales(e.id, b2, { aceptarLoQueHay: true });
    const m = await mostrar(e, b2, mat, { ronda: (p.ronda || 0) + 1, excluir: [...(p.letras_rechazadas || []), ...(p.opciones || []).map((o) => o.letra)].filter((l) => l !== 'S') });
    const n = m.propuestas?.opciones?.length || 0;
    const cuantas = n === 1 ? 'una nueva' : `${n} nuevas`;
    const intro = d.resumen ? `${d.resumen.trim()} Con eso te preparé ${cuantas} 👇` : `Te preparé ${cuantas} con lo que me dijiste 👇`;
    const salida = { ...m.salida, textos: [intro, ...(m.salida?.textos || [])] };
    await db.evento(e.id, 'opciones_rehechas', { comentarios, entendido: d, ronda: (p.ronda || 0) + 1 }).catch(() => {});
    return { responder: salida, brief: { ...b2, marca: { ...b2.marca, propuestas: { ...m.propuestas, comentario, comentarios_rechazo: [], preguntas_estilo: 0, letras_rechazadas: [...new Set([...(p.letras_rechazadas || []), ...(p.opciones || []).map((o) => o.letra)])], rechazos_previos: [...(p.rechazos_previos || []), { ronda: p.ronda || 0, comentarios, entendido: d }] } } }, seguirConAri: false };
  }
  if (p.estado === 'mostradas') {
    const reenviar = () => ({ responder: { textos: ['Claro, aquí van otra vez 👇', p.opciones.map((o) => `*${o.letra}* · ${o.nombre}\n${o.url}`).join('\n\n'), `¿Cuál te gusta más? Respóndeme con la letra (${p.opciones.map((o) => `*${o.letra}*`).join(', ')}) o dime *ninguna* y qué cambiarías. Ya que elijas una, puedes pedirme cualquier ajuste.`] }, brief, seguirConAri: false });
    // Elección directa ("la B") solo sin fotos nuevas ni preguntas pendientes sobre fotos: con esas, un "a la galería"
    // se confundía con la opción A. Todo lo demás (agregar fotos, dónde ponerlas, cambios, preguntas) lo entiende la IA.
    const enEspera = (p.fotos_por_ubicar || []).length > 0 || p.esperando_fotos;
    let r = !clavesNuevas.length && !enEspera ? interpretarEleccion(texto) : null;
    // "En la A cambia el título por…", "me gusta la B pero agrega estas fotos": trae una letra pero pide un cambio.
    // Si nombra con gusto una letra (sin "no me gusta la …"), es elegir esa y aplicarle el cambio al elegirla (3-dic-2026,
    // caso Tacuara: "me gusta la I, destaca más… y quita el blanco del logo" se tomó como "ninguna" y le llegaron 4 nuevas).
    if (r?.elegido && /agreg|a[ñn]ad|cambi|\bpon(er|le|las|los|me)?\b|quit|muev|mover|foto|imagen|color|t[ií]tulo|texto|secci[oó]n|destac|resalt/i.test(texto)) {
      const conGusto = /me gust|me encant|me quedo|elijo|escojo|prefiero|vamos con|me late|quiero la/i.test(texto) && !/no me (gust|convenc|encant|late)/i.test(texto);
      r = conGusto ? { elegido: r.elegido, colores_de: r.colores_de || null, pendiente: { texto, claves: clavesNuevas } } : null;
    }
    if (!r && !clavesNuevas.length && !enEspera && /reenv|no (me )?llegaron|ligas|links|enlaces/i.test(texto) && !/agreg|foto|imagen|cambi|pon/i.test(texto)) return reenviar();
    if (!r) {
      const m = await atenderMostradas(e, brief, p, { texto, clavesNuevas });
      if (m?.responder) return { ...m, seguirConAri: false };
      if (m?.accion === 'reenviar') return reenviar();
      if (m?.accion === 'publicar') {
        const disp = (p.opciones || []).map((o) => o.etiqueta || o.letra);
        const nb = m.dominio ? conDireccion(brief, m.dominio) : brief;
        return { responder: { textos: [`¡Con gusto! 🙌${m.dominio ? ` Anoté *${m.dominio}* como la dirección de tu página.` : ''} Primero dime cuál opción quieres publicar: ${disp.map((l) => `*${l}*`).join(', ')}.`] }, brief: nb, seguirConAri: false };
      }
      if (m?.accion === 'elegir' && m.letra) r = { elegido: m.letra, colores_de: m.colores_de, pendiente: m.pendiente || null };
      else if (m?.accion === 'ninguna') r = { ninguna: true };
      else if (!m) r = interpretarEleccion(texto); // sin IA: como antes
    }
    if (!r) { const disp = (p.opciones || []).map((o) => o.etiqueta || o.letra); return { responder: { textos: [`No me quedó claro 🙏 Puedes elegir una opción con su letra (${disp.map((l) => `*${l}*`).join(', ')}), o decirme *ninguna* y qué te gustaría distinto. Ya que elijas una, puedes pedirme cualquier cambio: agregar fotos, cambiar textos, colores o dónde va cada cosa.`] }, brief, seguirConAri: false }; }
    if (r.ninguna) {
      const nb = { ...brief, marca: { ...brief.marca, propuestas: { ...p, estado: 'rechazadas', rechazos: [...(p.rechazos || []), texto], comentarios_rechazo: [], preguntas_estilo: 0 } } };
      // Si en el mismo mensaje ya dijo qué no le gustó, se entiende de una vez; si no, se le pregunta exactamente qué.
      if (huboMedia || texto.replace(/ningun[ao]?|no me gust\w*|no me convenc\w*|otras?|opciones|quiero|porfa(vor)?/gi, '').trim().split(/\s+/).filter((w) => w.length > 2).length >= 3) return atenderBase(e, nb, { texto, huboMedia, ctx });
      return { responder: { textos: [PREGUNTA_RECHAZO] }, brief: { ...nb, marca: { ...nb.marca, propuestas: { ...nb.marca.propuestas, preguntas_estilo: 1, comentarios_rechazo: [texto] } } }, seguirConAri: false };
    }
    let deLetra = (l) => (p.opciones || []).find((o) => (o.etiqueta || o.letra) === l) || null;
    let elegida = deLetra(r.elegido);
    // Letra de una ronda anterior: se regresa a esa ronda (sus ligas siguen vivas) y se elige; lo que pidió al rechazarla
    // (y lo que pida ahora) se le aplica como cambio.
    if (!elegida && r.elegido) {
      const g = await rondaConOpcion(e, p, r.elegido);
      if (g) {
        const rech = [...(p.rechazos_previos || [])].reverse().find((x) => g.ronda == null || x.ronda === g.ronda);
        const pedidoAntes = (rech?.comentarios || []).filter((x) => x && x.trim() && !/^\s*(ninguna?|no me gust\w*)\W*$/i.test(x));
        const ahora = r.pendiente?.texto || (/agreg|cambi|quit|destac|resalt|pon|muev/i.test(texto) ? texto : '');
        const pt = [...new Set([...pedidoAntes, ahora].filter(Boolean))].join('\n');
        const actual = p.token && p.opciones?.length ? [{ token: p.token, ronda: p.ronda || 0, opciones: p.opciones, textos: p.textos || null, mapa: p.mapa || null, relleno: p.relleno || null, reglas: p.reglas || [] }] : [];
        p = { ...p, token: g.token, opciones: g.opciones, textos: g.textos || p.textos, mapa: g.mapa || p.mapa, relleno: g.relleno ?? p.relleno, reglas: g.reglas || [], ronda: g.ronda ?? p.ronda,
          anteriores: [...(p.anteriores || []).filter((x) => x.token !== g.token), ...actual].slice(-5) };
        if (pt || r.pendiente?.claves?.length) r = { ...r, pendiente: { texto: pt, claves: r.pendiente?.claves || clavesNuevas || [] } };
        await db.evento(e.id, 'eleccion_ronda_anterior', { letra: r.elegido, token: g.token, pendiente: r.pendiente || null }).catch(() => {});
        deLetra = (l) => (p.opciones || []).find((o) => (o.etiqueta || o.letra) === l) || null;
        elegida = deLetra(r.elegido);
      }
    }
    // Letra que no está entre las opciones guardadas (p. ej. una que no pasó la revisión): no se truena ni se cicla;
    // se le dice cuáles tiene disponibles, con sus ligas.
    if (!elegida) {
      const disp = (p.opciones || []).map((o) => o.etiqueta || o.letra);
      await db.evento(e.id, 'eleccion_no_disponible', { elegido: r.elegido, disponibles: disp, token: p.token }).catch(() => {});
      return { responder: { textos: [`La opción *${r.elegido}* ya no está disponible. Estas son las que tienes para elegir 👇`, (p.opciones || []).map((o) => `*${o.etiqueta || o.letra}* · ${o.nombre}\n${o.url}`).join('\n\n'), `¿Cuál te gusta más? Respóndeme con la letra (${disp.map((l) => `*${l}*`).join(', ')}), o dime *ninguna* y qué cambiarías.`] }, brief, seguirConAri: false };
    }
    const colores = r.colores_de ? deLetra(r.colores_de) : null;
    const pendiente = r.pendiente || p.cambio_pendiente || null;
    const nb = { ...brief, marca: { ...brief.marca, estilo: elegida.estilo || brief.marca?.estilo, propuestas: { ...p, estado: 'elegida', elegido: r.elegido, colores_de: colores ? r.colores_de : null, comentario: texto, cambio_pendiente: null } } };
    // Desde que elige, su página se arma desde la base (datos) con el diseño de su opción, y lo visual lo ajusta la IA.
    const sv = await asegurarSitioVivo(e, nb);
    // El logo no lo puede tocar el editor de la página: se arregla aquí y se quita del pedido (3-dic-2026, caso Tacuara).
    if (pideLogoSinHuecos(pendiente?.texto || '') && !ctx.logo) ctx.logo = (await logoSinHuecos(e.id).catch(() => 0)) > 0;
    const ptxt = ctx.logo ? sinPedidoLogo(pendiente?.texto || '') : (pendiente?.texto || '');
    if (sv && (ptxt || pendiente?.claves?.length)) {
      // Lo que pidió antes de elegir se aplica ahora a la opción elegida.
      await clasificarImagenesPedido(e, pendiente.claves || [], { texto: ptxt, urlPagina: elegida.url });
      const { registrarPedido } = await import('./cambios.js');
      await registrarPedido(e.id, { texto: ptxt, media: pendiente.claves || [], sinLogo: ctx.logo });
      await db.evento(e.id, 'cambio_pendiente_encolado', { letra: r.elegido, pendiente }).catch(() => {});
      return { responder: { textos: [`¡Perfecto! Vamos con la opción *${r.elegido}*. Ya le estoy aplicando los cambios que me pediste; en 1 o 2 minutos te mando aquí la liga para que los veas 👍`] }, brief: nb, seguirConAri: true };
    }
    const conf = `¡Perfecto! Vamos con la opción *${r.elegido}*${colores ? ` con los colores de la *${r.colores_de}*` : ''}. Tomo en cuenta lo que me dijiste para la página completa.`;
    return { responder: { textos: [conf] }, brief: nb, seguirConAri: true };
  }
  if (p.estado === 'elegida' && e && ['en_curso', 'pausada'].includes(e.estado) && (texto || clavesNuevas.length)) {
    // Varias versiones (24-nov-2026): "me quedo con la N" fija la final; con la pregunta de antes de publicar abierta,
    // basta la letra. La versión activa (la que recibe los cambios de diseño) puede no ser la elegida al principio.
    const S = await import('../panel/sitios.js');
    const svV = await S.porEntrevista(e.id).catch(() => null);
    const activa = svV ? S.letraActiva(svV, brief) : p.elegido;
    const letras = (p.opciones || []).map((o) => o.etiqueta || o.letra);
    const fin = !clavesNuevas.length && leerFinal(texto, letras, { preguntando: !!p.preguntando_final });
    if (svV && fin) {
      const sv2 = await S.fijarFinal(svV, brief, fin);
      const otras = S.versionesDe(sv2, brief).filter((l) => l !== fin);
      const nb = { ...brief, marca: { ...brief.marca, propuestas: { ...p, elegido: fin, preguntando_final: false } } };
      await db.evento(e.id, 'version_final', { letra: fin, otras }).catch(() => {});
      return { responder: { textos: [`¡Listo! Tu página queda con la *${fin}* ✅ 👇\n${S.urlPublica(sv2, { previa: !sv2.url_publica && !sv2.dominio })}${otras.length ? `\n\nGuardo tus otras versiones (${otras.map((l) => `*${l}*`).join(', ')}) 30 días por si quieres regresar a alguna.` : ''}`] }, brief: nb, seguirConAri: true };
    }
    // Respuesta a una pregunta del editor de cambios (3-dic-2026, caso Tacuara): si lo último que dijo Ari fue esa
    // pregunta, el mensaje va al editor. Antes la IA lo tomaba como respuesta de la entrevista y Ari seguía preguntando.
    if (!fin) {
      const preg = (await db.q(`SELECT plan->>'pregunta' AS pregunta, pedidos FROM cambios_sitio WHERE entrevista_id=$1 AND estado='preguntar' AND actualizado > now() - interval '2 days' ORDER BY id DESC LIMIT 1`, [e.id]).catch(() => ({ rows: [] }))).rows[0];
      const ultAri = preg?.pregunta ? [...(await db.ultimosMensajes(e.id, 8).catch(() => []))].reverse().find((x) => x.rol === 'agente' && x.tipo !== 'imagen') : null;
      if (ultAri && String(ultAri.contenido || '').includes(preg.pregunta.trim().slice(0, 60))) {
        const todo = [...(preg.pedidos || []).map((x) => x.texto || ''), preg.pregunta, texto].join('\n');
        if (pideLogoSinHuecos(todo) && /logo|genera|actual|s[ií]|hazlo|quit/i.test(texto) && !ctx.logo) ctx.logo = (await logoSinHuecos(e.id).catch(() => 0)) > 0;
        const sv = await asegurarSitioVivo(e, brief);
        if (sv) {
          const { registrarPedido } = await import('./cambios.js');
          const o = (p.opciones || []).find((x) => (x.etiqueta || x.letra) === activa);
          if (clavesNuevas.length) await clasificarImagenesPedido(e, clavesNuevas, { texto, urlPagina: o?.url || '' });
          const rp = await registrarPedido(e.id, { texto: ctx.logo ? sinPedidoLogo(texto) || texto : texto, media: clavesNuevas, sinLogo: ctx.logo });
          await db.evento(e.id, 'respuesta_a_editor', { texto: texto.slice(0, 300), logo: ctx.logo }).catch(() => {});
          const aviso = rp.enCurso ? 'Estoy terminando el cambio anterior 👍 enseguida sigo con esto y te aviso aquí.' : 'Va 👍 Ya lo estoy haciendo; en 1 o 2 minutos te mando aquí la liga para que lo veas.';
          return { responder: { textos: [aviso] }, brief, seguirConAri: false };
        }
      }
    }
    const m = await atenderMostradas(e, brief, p, { texto, clavesNuevas, elegida: activa });
    if (m?.accion === 'elegir' && m.letra === activa && m.letra !== p.elegido) m.accion = 'seguir';
    // "Vamos con la H" cuando ya va con la H (26-nov-2026): antes pasaba a Ari, que preguntaba qué cambiarle.
    if (m?.accion === 'elegir' && m.letra === activa) {
      const o = (p.opciones || []).find((x) => (x.etiqueta || x.letra) === activa);
      const url = svV ? S.urlPublica(svV, { previa: !svV.url_publica && !svV.dominio }) : o?.url;
      const q = await ultimaPregunta(e.id);
      return { responder: { textos: [`¡Sí! Ya estamos con la *${activa}* ✅ Aquí está tu página 👇\n${url || ''}`, ...(q ? [`Seguimos 👇\n\n${q}`] : [])] }, brief, seguirConAri: false };
    }
    // Publicarla en su dirección: se anota la dirección y se sigue con las preguntas que faltan; al final van el pago y la conexión.
    if (m?.accion === 'publicar') {
      const nb = m.dominio ? conDireccion(brief, m.dominio) : brief;
      await db.evento(e.id, 'pidio_publicar', { dominio: m.dominio || null }).catch(() => {});
      const q = await ultimaPregunta(e.id);
      const anoto = m.dominio ? `Anoté *${m.dominio}* como la dirección de tu página.` : 'Al final te pregunto la dirección donde la quieres.';
      return { responder: { textos: [`¡Va! 🙌 ${anoto} Para publicarla me faltan unas preguntas cortas; al terminarlas te mando la liga de pago y la conecto. Los cambios a tu página me los puedes pedir cuando quieras, antes o después de publicarla.`, ...(q ? [`Seguimos 👇\n\n${q}`] : [])] }, brief: nb, seguirConAri: false };
    }
    if (!m || m.accion === 'seguir') return { responder: null, brief, seguirConAri: true };
    if (m.accion === 'encolar' || (m.accion === 'elegir' && m.letra !== activa)) {
      // Cambios con la opción ya elegida (11-nov-2026): datos → base, visual → IA sobre el sitio armado desde la base.
      const sv = await asegurarSitioVivo(e, brief);
      if (sv) {
        const { registrarPedido } = await import('./cambios.js');
        const o = (p.opciones || []).find((x) => (x.etiqueta || x.letra) === p.elegido);
        if (m.accion === 'encolar') await clasificarImagenesPedido(e, clavesNuevas, { texto, urlPagina: o?.url || '' });
        const rp = await registrarPedido(e.id, m.accion === 'encolar' ? { texto: ctx.logo ? sinPedidoLogo(texto) : texto, media: clavesNuevas, sinLogo: ctx.logo } : { texto: `la ${m.letra}`, media: [] });
        const aviso = rp.enCurso ? 'Estoy terminando el cambio anterior 👍 enseguida hago este y te aviso aquí.' : !rp.nuevo ? 'Lo sumo al cambio que estoy haciendo 👍' : 'Ya lo estoy haciendo 👍 En 1 o 2 minutos te mando aquí la liga para que lo veas.';
        const q = await ultimaPregunta(e.id);
        return { responder: { textos: q ? [aviso, `Mientras, seguimos 👇\n\n${q}`] : [aviso] }, brief, seguirConAri: false };
      }
    }
    if (m.accion === 'reenviar') {
      const o = (p.opciones || []).find((x) => (x.etiqueta || x.letra) === p.elegido);
      return { responder: { textos: [`Claro, aquí está tu página 👇\n${o?.url || ''}`] }, brief, seguirConAri: true };
    }
    if (m.accion === 'elegir' && m.letra !== activa) {
      const o = (p.opciones || []).find((x) => (x.etiqueta || x.letra) === m.letra);
      if (o) {
        const nb = { ...brief, marca: { ...brief.marca, estilo: o.estilo, propuestas: { ...p, elegido: m.letra, colores_de: m.colores_de || null } } };
        await db.evento(e.id, 'eleccion_cambiada', { antes: p.elegido, ahora: m.letra }).catch(() => {});
        return { responder: { textos: [`Listo ✅ Cambié tu página a la opción *${m.letra}* · ${o.nombre} 👇\n${o.url}`] }, brief: nb, seguirConAri: true };
      }
    }
    if (m.accion === 'ninguna') return { responder: null, brief, seguirConAri: true };
    if (m.responder) {
      const textos = [...(m.responder.textos || [])];
      if (m.retomar) { const q = await ultimaPregunta(e.id); if (q) textos.push(`Seguimos 👇\n\n${q}`); }
      return { responder: { textos }, brief: m.brief || brief, seguirConAri: false };
    }
    return { responder: null, brief, seguirConAri: true };
  }
  return { responder: null, brief, seguirConAri: true };
}

/**
 * "Me quedo con la N" / "la final es la N" / "decidí la N" → 'N'. Con la pregunta de antes de publicar abierta,
 * también "la N" o solo "N". null si no es una decisión final.
 */
export function leerFinal(texto, letras = [], { preguntando = false } = {}) {
  const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 90) return null;
  const ok = (l) => (l && letras.includes(l.toUpperCase()) ? l.toUpperCase() : null);
  const m = t.match(/\b(?:me quedo con|nos quedamos con|me decido por|nos decidimos por|decidi(?: por)?|decidimos(?: por)?|la final es|la definitiva es|elijo como final)\s+(?:la\s+)?(?:opcion\s+|version\s+)?([a-z])\b/)
    || t.match(/\b(?:la\s+)?(?:opcion\s+|version\s+)?([a-z])\s+(?:es\s+)?(?:la\s+)?(?:final|definitiva|buena|ganadora)\b/);
  if (m) return ok(m[1]);
  if (preguntando) { const b = t.match(/^(?:con\s+)?(?:la\s+)?(?:opcion\s+|version\s+)?([a-z])(?:\s+(?:porfa|por favor|gracias))?$/); if (b) return ok(b[1]); }
  return null;
}

/** Antes de publicar: con 2 o más versiones y sin decidir, la pregunta de con cuál se queda (null si no hace falta). */
export async function preguntaVersionFinal(entrevistaId, brief) {
  const S = await import('../panel/sitios.js');
  const sv = await S.porEntrevista(entrevistaId).catch(() => null);
  if (!sv || sv.contenido?.diseno_final) return null;
  const vers = S.versionesDe(sv, brief);
  if (vers.length < 2) return null;
  const opc = brief?.marca?.propuestas?.opciones || [];
  const nombre = (l) => opc.find((o) => (o.etiqueta || o.letra) === l)?.nombre || '';
  return `Antes de publicar tu página: tienes ${vers.length} versiones trabajadas 👇\n\n${vers.map((l) => `*${l}*${nombre(l) ? ` · ${nombre(l)}` : ''}\n${S.urlVersion(sv, l)}`).join('\n\n')}\n\n¿Con cuál te quedas? Respóndeme con la letra.`;
}

/** Se llama DESPUÉS del turno de Ari cuando el cliente terminó las fotos (sale de B6). */
export async function iniciarPropuestas(e, brief) {
  const mat = await procesarMateriales(e.id, brief);
  // Etapa 2, parte 3: con elementos ilustrativos se genera de inmediato (sin pedir antes foto principal ni logo).
  if (!mat.material_suficiente && !ilustrativasActivas(brief)) {
    const nb = { ...brief, marca: { ...brief.marca, propuestas: { estado: 'pendiente_material', pedidos: 1, faltan: mat.faltan } } };
    return { responder: { textos: [mensajeFaltan(mat)] }, brief: nb };
  }
  // Sin foto principal: primero la mejor foto del propio cliente (aunque no sea perfecta); la ilustrativa solo si no hay
  // ninguna (las ilustrativas nunca desplazan material del cliente).
  const matFinal = mat.material_suficiente ? mat : await procesarMateriales(e.id, brief, { aceptarLoQueHay: true });
  const m = await mostrar(e, brief, matFinal);
  return { responder: m.salida, brief: { ...brief, marca: { ...brief.marca, propuestas: m.propuestas } } };
}

/** Sitio que se arma desde la base con el diseño elegido. Se crea al elegir; marcado para que el aviso de "tu página ya quedó" salga al terminar la entrevista. */
async function asegurarSitioVivo(e, brief) {
  try {
    const { crearSitioVivo } = await import('../panel/sitios.js');
    const sv = await crearSitioVivo({ ...e, brief });
    if (!sv.contenido?._previo_cierre && e.estado !== 'completada') {
      const r = await db.q(`UPDATE sitios_vivos SET contenido = contenido || '{"_previo_cierre": true}'::jsonb WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM eventos WHERE entrevista_id=$2 AND tipo='sitio_vivo_listo') RETURNING *`, [sv.id, e.id]);
      return r.rows[0] || sv;
    }
    return sv;
  } catch (err) { console.error('[propuestas] sitio vivo', e.id, err.message); return null; }
}
