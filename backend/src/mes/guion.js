// Guiones de las publicaciones del mes (22-dic-2026, Sebastián: "que cada publicación sea una variante según ángulos de
// comunicación, según diferentes productos, diferentes promociones o eventos que encuentres").
// La IA escribe; el código revisa que cada dato salga del material del negocio. Lo que no pasa se pide otra vez, y lo que
// sigue sin pasar no se publica: es preferible una publicación menos que una inventada.
import { conFormulas, anotarFormulas, textoIdea } from './estudio/texto.js';
import { hablaDeCarne } from '../generador/kit/promesas.js';
import { pedirJSON } from '../entrevista/claude.js';
import { ANGULOS_OFERTA, DISFRAZADA, lineaDe, reglaPara, revisarOferta, soloSuHorario, horasDe } from './ofertas.js';
import { tonoEnTexto, tocaFavorita, revisarTono } from './tono.js';
import { angulosConPeso } from './aprender.js';
import { ANGULOS_SALON, DUDAS, EJEMPLOS, FOTO, GUION, paraSalon, PROMESAS_SALON, REVISOR } from './belleza.js';
import { lineaLocal, revisarLocal, taparFecha } from './fechas_locales.js';
import { POR_ETIQUETA, conAcentos, reglas, soloManda } from './reglas.js';
import { lasMejores, queEnsenan, repartirFotos, repartirUna, unaSola } from './ruta.js';

/** La lista que se pidió, aunque el modelo la mande como texto JSON o dentro de un objeto (pasó en producción el 22-dic-2026). */
export function listaDe(data, campo) {
  let x = Array.isArray(data) ? data : data?.[campo];
  for (let i = 0; i < 3 && !Array.isArray(x); i++) {
    if (typeof x === 'string') { try { x = JSON.parse(x.slice(x.search(/[[{]/), Math.max(x.lastIndexOf(']'), x.lastIndexOf('}')) + 1)); } catch { return []; } }
    else if (x && typeof x === 'object') x = x[campo] ?? Object.values(x);
    else return [];
  }
  return Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : [];
}
/** Pide y, si la lista llega vacía o ilegible, vuelve a pedir una vez. */
async function pedirLista(pedir, campo, opciones) {
  for (let i = 0; i < 2; i++) { const l = listaDe((await pedir(opciones)).data, campo); if (l.length) return l; }
  return [];
}

export const ANGULOS = {
  producto: 'un producto concreto y por qué se antoja', antojo: 'el momento del antojo', comparacion: 'elige entre dos productos (¿cuál eliges?)', pregunta: 'pregunta para que la gente comente',
  resena: 'una reseña real de un cliente, con sus palabras', confianza: 'en qué se fijan quienes ya fueron, según sus reseñas; su calificación solo de paso', ambiente: 'qué se hace en el lugar: con quién, a qué hora, para qué', ubicacion: 'qué tienes cerca cuando vas o cómo no perderte, no solo la dirección',
  horario: 'cuándo abre', para_quien: 'para quién es (familia, amigos, pareja)', ocasion: 'para qué ocasión sirve', diferenciador: 'lo que lo hace distinto', historia: 'su historia o quién está detrás',
  pregunta_frecuente: 'responde una duda de sus clientes', guia: 'guía para quien va por primera vez: lo que solo sabe quien ya fue', lista: 'tres razones o tres cosas que no se dan por hecho', etiqueta: 'etiqueta a alguien', detalle: 'un detalle de una foto que casi nadie nota',
  promocion: 'una promoción que el negocio publicó y sigue vigente', evento: 'un evento que el negocio publicó y sigue vigente', servicio: 'para llevar, a domicilio, reservar (solo si está en los datos): en qué momento te salva, no que existe', reto: 'reto o juego para la gente',
  precio: 'un producto con su precio, confirmado por el negocio',
};
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** "22:00" también se escribe "10 de la noche": sin esto, cerca de 30 textos se rechazaron el 23-dic-2026 porque "el número 10 no está en los datos". */
export function horasDichas(horarios) {
  const h = [...new Set(String(horarios || '').match(/\b\d{1,2}:\d\d\b/g) || [])];
  const dicha = (x) => { const [a, min] = x.split(':'), n = Number(a) % 24; return `${n % 12 || 12}:${min} ${n < 1 ? 'de la noche' : n < 6 ? 'de la madrugada' : n < 12 ? 'de la mañana' : n < 13 ? 'del mediodía' : n < 19 ? 'de la tarde' : 'de la noche'}`; };
  return h.length ? `Esas horas, como se dicen: ${h.map((x) => `${x} = ${dicha(x)}`).join('; ')}` : '';
}

/** Todo lo que se sabe del negocio, en texto. Lo que no esté aquí no se puede afirmar. */
export function textoMaterial(m) {
  const d = m.direccion || {};
  return [`Nombre: ${m.nombre}`, m.giro && `Giro: ${m.giro}`, m.vegano && 'Es un negocio vegano o vegetariano: nunca digas carne, pollo, pescado ni jamón sin aclarar que es vegetal.', m.bio && `Cómo se describe: ${m.bio}`, m.diferenciador && `Lo que más elogian: ${m.diferenciador}`, m.historia && `Historia: ${m.historia}`,
    m.productos.length && `Productos: ${m.productos.map((p) => `${p.nombre}${p.detalle ? ` (${p.detalle})` : ''}`).join('; ')}`,
    m.fecha_local && lineaLocal(m.fecha_local),
    m.calificacion && `Google: ${m.calificacion} estrellas con ${m.total_resenas.toLocaleString('es-MX')} reseñas (${m.total_resenas})`,
    ...m.resenas.map((r) => `Reseña de ${r.nombre || 'un cliente'}: "${r.texto}"`), ...m.preguntas.map((p) => `Pregunta: ${p.pregunta} Respuesta: ${p.respuesta}`),
    m.horarios && `Horario: ${m.horarios}`, m.horarios && horasDichas(m.horarios), (d.calle || d.colonia) && `Dirección: ${[d.calle, d.colonia, d.ciudad].filter(Boolean).join(', ')}`,
    ...m.fotos.filter((f) => f.que).map((f) => `Foto ${f.id}: ${f.nombre ? `${f.nombre}. ` : ''}${f.que}`),
    ...m.publicaciones.map((p) => `Publicación suya en ${p.red} del ${p.fecha || 'fecha desconocida'}: ${p.texto}`), ...(m.ofertas || []).map(lineaDe)].filter(Boolean).join('\n');
}

/** Los guiones largos se quitan solos (casi siempre venían en textos buenos): coma, o guion corto entre números. */
export const sinGuion = (t) => String(t || '').replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2').replace(/^[ \t]*[—–][ \t]*/gm, '').replace(/[ \t]*[—–][ \t]*(?=[.,;:!?…\n]|$)/g, '').replace(/([.,;:!?…])[ \t]*[—–][ \t]*/g, '$1 ').replace(/[ \t]*[—–][ \t]*/g, ', ');
// "¿Qué se te antoja hoy?", "por la mañana", "a media mañana" y "hoy es buen día para un taco" sirven cualquier día; "solo hoy", "mañana abrimos" u "hoy es viernes", no.
const CADUCA = /\b(solo (por )?hoy|hoy (es(?! (un |una )?(buen|buena|gran) (d[ií]a|momento|tarde|noche)\b| (un[oa] )?de es[oa]s\b)|abrimos|tenemos|hay|estrenamos|celebramos|cerramos)|(?<!\b(la|cada|una|esa|toda la|media|otra|buena|plena|tu) )mañana(?!, (la )?tarde (o|y)\b| (o|y) (la |por la |en la )?(tarde|noche)\b)|ayer|esta semana|este (lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo|fin de semana|mes)|navidad|nochebuena|año nuevo|reyes|san valentin|san valentín|carnaval|semana santa|dia de (las madres|muertos)|día de (las madres|muertos)|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;
/** Quien dejó la reseña puede llamarse Abril o Julio: su nombre no es una fecha (Osteria Piccoli, 23-dic-2026: cinco textos rechazados). */
const sinNombres = (t, m) => (m.resenas || []).flatMap((r) => String(r.nombre || '').match(/\b(Abril|Julio|Agosto|Reyes)\b/g) || []).reduce((x, n) => x.replace(new RegExp(`(?<!\\b([Ee]n|[Ee]ste|[Tt]odo|[Dd]esde|[Hh]asta|[Pp]ara|[Mm]es de|[Ff]in(es)? de|[Dd][ií]a de|[Nn]oche de|[Rr]osca de|[Ll]os|\\d+ de) )\\b${n}\\b`, 'g'), ''), t);
// "Con cortesía" es amabilidad y "100% de res" es un ingrediente: ninguno es una promoción.
const PROMO = /\b(promo(cion|ción|ciones)?|descuento|gratis|(?<!\b(con|la|su|mucha|gran|tanta) )cortes[ií]a|cortes[ií]a de (la casa|nuestr[oa])|oferta|2 ?x ?1|dos por uno|3 ?x ?2|rebaja|cup[oó]n)\b|(?<!\b100 ?)%/i;
const EXAGERA = /\b(el|la|los|las) (mejor|mejores|mas ricos?|más ric[oa]s?|número uno|numero uno)\b|\bmejor(es)? (de|en) (mérida|merida|la ciudad|yucat[aá]n|m[eé]xico)\b|garantizad/i;
const DIGITOS = (t) => String(t).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:[.:]\d+)?/g) || [];

/** Horas o días de apertura. Sin un horario confirmado no se menciona ninguno: decir mal cuándo abre manda gente a un local cerrado. */
const D = '(lunes|lun|martes|mar|mi[eé]rcoles|mi[eé]|jueves|jue|viernes|vie|s[aá]bados?|s[aá]b|domingos?|dom)';
export const HORARIO = new RegExp(`\\b\\d{1,2}([:.]\\d\\d)?\\s*(a\\.? ?m\\b|p\\.? ?m\\b|hrs?\\b)|\\b${D}\\s*(a|al|-)\\s*${D}\\b|\\btodos los d[ií]as\\b|\\b(abrimos|cerramos) (los|el)\\b`, 'i');
/** Promesas de servicio que casi siempre son inventadas: solo valen si el negocio las dice. */
const PROMESAS = [/en minutos/i, /sin esper(a|as|ar)\b/i, /no hay (larga )?espera/i, /(llega|entrega|servicio|pedido)s? (muy )?r[aá]pid/i, /al instante|al momento/i, /hech[oa]s? a mano/i, /del horno|horneado aqu[ií]/i, /reci[eé]n (hech|hornead)/i, /d[ií]a a d[ií]a|cada d[ií]a|a diario/i, /sin reservaci[oó]n|reserva/i, /bien empa(cad|quetad)/i, /ingredientes? (locales|org[aá]nic|premium|de primera)/i, /receta (secreta|familiar|de la abuela)/i,
  /todas las noches|cada noche/i, /\btod[oa]s (coinciden|dicen|lo dicen|repiten|vuelven)/i, /\bincluye[n]?\b/i, /\bsegur[oa]s? para\b|[eé]xito seguro/i, /m[uú]sica en vivo/i, /\b(muy )?fresc[oa]s?\b/i, /\bartesanal(es)?\b/i, /tiene[n]? (sus )?(fans|seguidores)/i,
  /\bnos (lo |la )?(preguntan|piden) (seguido|siempre|a cada rato|a diario|todo el tiempo|todos los d[ií]as)\b|\b(lo|pregunta|duda) que m[aá]s nos (llega|preguntan|piden)\b|\bnos pasa seguido\b/i];
const GASTADA = /\bno es (solo|s[oó]lo|solamente|cualquier|magia|marketing|casualidad)\b|\bno es un[ao]? [^.?!\n]{0,40}\bcualquiera\b/i;

// La descripción de la foto copiada tal cual: "bowl con algo rojo y espeso" (Crush, 23-dic-2026). Quien no sabe qué es, no lo dice.
const VAGO = /\balgo (de color )?(m[aá]s )?(roj|blanc|verde|negr|oscur|marr[oó]n|caf[eé]|amarill|naranja|morad|rosa|dorad|espes|picad|cremos)/i;
/** Quita de lo que se ve en una foto los pedazos que no dicen qué es. */
export const sinVago = (t) => String(t || '').split(/(?<=[.;,])\s+|\s+(?=y algo\b)/).filter((x) => !VAGO.test(x)).join(' ').replace(/[,;]\s*$/, '.').trim();

/** Una pregunta sola o una invitación de pocas palabras. Con más palabras puede traer un dato: se comprueba. */
const SIN_AFIRMAR = /^¿(?![^?]*\b(sab[ií]as|tenemos|hay|hacemos|incluye|gratis|regal\w*|abr\w+|entreg\w+|lleva|son|es|est[aá]n?|recib\w+|acept\w+)\b)[^?]{1,60}\?$|^(ven|vengan|vente|vénganse|pasa|pasen|trae|escríbenos|etiqu[eé]tal[oa]|comenta|comparte|compártelo|gu[aá]rdala|cu[eé]ntanos|an[ií]mate)\b(\s+(a|y|con|al?|los|lo|el|la|por|tu|tuy[oa]s?|taza|calma|sin|prisas?|hambre|familia|elegir|probar|pasa|cuando|quieras|gustes|tus|amigos|sentarte|probarl[oa]s?|conocerl[oa]s?|conocernos|comprobarlo|platicar|visitarnos))*[.!]?$/i;
/**
 * "El amigo que dice que no tiene hambre es el mismo que se acaba las papas" no es un dato del negocio, y se rechazaba por inventado.
 * Se perdona solo si el revisor dijo que habla de la gente, la frase habla de gente y no dice nada del negocio, su comida ni su servicio.
 */
const DE_GENTE = /\b(amig[oa]s?|alguien|quien(es)?|personas?|gente|nadie|todos (tenemos|conocemos)|(una|cada|toda) mesa|el grupo|(el|la|un[oa]) que (dice|pide|nunca|siempre|llega|no|jura)|hay (d[ií]as|noches|tardes|antojos|un[oa]))\b/i;
const DEL_NEGOCIO = /\d|\b(aqu[ií]|nuestr[oa]s?|nosotros|nos|tenemos|hacemos|servimos|damos|abr\w+|cierr\w+|cerr\w+|llev(a|an)|trae[n]?|viene[n]? con|incluye[n]?|sabe[n]? a|hech[oa]s?|horn\w+|ahumad\w+|caser[oa]s?|fresc\w+|artesanal\w*|reci[eé]n|receta|ingredientes?|gratis|regal\w+|precios?|barat\w+|r[aá]pid\w+|minutos?|espera\w*|reserv\w+|estaciona\w+|mascotas?|favorit\w+|m[aá]s (pedid\w+|vendid\w+)|clientes?|calificaci[oó]n|estrellas?|reseñas?|segur[oa]s?|domicilio|mejor(es)?)(?!\p{L})/iu;
export const cosaDeLaGente = (a) => a?.de === 'gente' && DE_GENTE.test(a.frase) && !DEL_NEGOCIO.test(a.frase);
export const fotoClara = (f) => ({ ...f, nombre: VAGO.test(f.nombre) ? '' : f.nombre, que: sinVago(f.que) });

/** Con muchas reseñas, ninguna respalda más de dos publicaciones del mes (Márago, 23-dic-2026: 8 de 30 salían de las mismas 3). */
export const POR_RESENA = 2;
const deCual = (cita, m) => { const c = norm(cita); return c.length < 4 ? -1 : m.resenas.findIndex((r) => norm(r.texto).includes(c)); };
/** Lo que se sacó de leer sus reseñas (resenas.js): por dónde empezar, qué dudas resolver y cuáles ya se citaron bastante. */
export function guiaResenas(m, ya = []) {
  const van = m.resenas.map((_, i) => ya.filter((p) => deCual(p.fuente?.cita, m) === i).length), gastadas = m.resenas.some((r) => r.leida) ? m.resenas.filter((_, i) => van[i] >= POR_RESENA) : [];
  const dudas = (m.dudas || []).filter((x) => !soloManda(x.respuesta)); // "escríbenos y te decimos" no resuelve ninguna
  return [m.elogios?.length && `LO QUE MÁS ELOGIAN SUS CLIENTES, de más a menos (empieza por ahí; lo que afirmes tiene que estar en los datos)\n${m.elogios.map((x) => `- ${x}`).join('\n')}`,
    dudas.length && `DUDAS QUE FRENAN A LA GENTE (haz al menos una publicación que resuelva cada una, contestando solo con la respuesta de al lado; nunca digas que alguien se quejó)\n${dudas.map((x) => `- ${x.duda} Respuesta en los datos: "${x.respuesta}"`).join('\n')}`,
    gastadas.length && `RESEÑAS QUE YA NO PUEDES CITAR (ya salieron en ${POR_RESENA})\n${gastadas.map((r) => `- ${r.nombre || 'cliente'}: ${r.texto.slice(0, 50)}`).join('\n')}`].filter(Boolean).map((x) => `${x}\n\n`).join('');
}

/** Ángulos que avisan algo: no van en las primeras. */
export const DE_AVISO = new Set(['horario', 'promocion', 'precio', 'evento', 'fecha_local']);
/** Los videos de texto animado (ruta.js): qué cabe en sus escenas de cifra y de lista. → [motivos] */
const deGrafico = (p) => p.escenas.flatMap((e, i) => [
  ...(i === 0 && (e.cifra || e.items?.length) ? ['escena 1: el gancho es una frase, sin cifra ni lista'] : []), ...(e.cifra && e.items?.length ? [`escena ${i + 1}: lleva cifra o lista, no las dos`] : []),
  ...(e.cifra && (e.cifra.length > 8 || !/\d/.test(e.cifra)) ? [`escena ${i + 1}: la cifra es un número de hasta 8 letras`] : []),
  ...(e.items?.length && (e.items.length < 2 || e.items.length > 4 || e.items.some((x) => x.length > 32)) ? [`escena ${i + 1}: la lista lleva de 2 a 4 renglones de hasta 32 letras`] : [])]);
/** Todo el texto que la gente ve u oye. */
export const textosDe = (p) => [p.texto, ...p.escenas.flatMap((e) => [e.pantalla, e.voz, ...(e.cifra ? [e.cifra] : []), ...(e.items || [])]), p.cta.titulo, p.cta.accion, p.cta.voz].map((x) => String(x || ''));

/** Motivos por los que una publicación no sirve; vacío = pasa. `previas`: las que ya pasaron. */
export function revisar(p, m, { previas = [], ahora = new Date() } = {}) {
  if (m.fecha_local && !p?.tapada) return [...revisarLocal(m.fecha_local, p, p?.escenas && p.cta ? textosDe(p).join('\n') : '', textoMaterial(m)), ...revisar({ ...(p?.escenas && p.cta ? taparFecha(m.fecha_local, p) : p), tapada: true }, m, { previas, ahora })];
  if (p?.angulo === 'fecha_local' && !p.tapada && !p.fecha_local) return ['no hay ninguna fecha local en los datos'];
  const mal = [], fotos = new Set(m.fotos.map((f) => f.id)), mat = textoMaterial(m), nm = norm(mat);
  if (!p || !Array.isArray(p.escenas) || !p.cta) return ['incompleta'];
  if (!ANGULOS[p.angulo] || (p.angulo === 'precio' && !m.ofertas)) mal.push(`ángulo desconocido: ${p.angulo}`);
  if (p.escenas.length < 2 || p.escenas.length > 4) mal.push('debe tener de 2 a 4 escenas');
  for (const [i, e] of p.escenas.entries()) {
    if (!fotos.has(String(e.foto))) mal.push(`escena ${i + 1}: la foto ${e.foto} no existe`);
    if (!e.pantalla || String(e.pantalla).replace(/\*/g, '').length > 44) mal.push(`escena ${i + 1}: el texto en pantalla debe tener de 1 a 44 letras`);
    const w = String(e.voz || '').split(/\s+/).filter(Boolean).length;
    if (w < 2 || w > 22) mal.push(`escena ${i + 1}: la voz debe tener de 3 a 20 palabras`);
  }
  if (p.ruta === 'graficos') mal.push(...deGrafico(p)); else if (new Set(p.escenas.map((e) => e.foto)).size < Math.min(p.escenas.length, m.fotos.length)) mal.push('repite una foto dentro del mismo video');
  if (!p.cta.titulo || p.cta.titulo.length > 38 || !p.cta.accion || p.cta.accion.length > 24 || !p.cta.voz) mal.push('el cierre necesita titulo (38 letras), accion (24) y voz');
  const texto = String(p.texto || '');
  if (texto.length < 90 || texto.length > 900) mal.push('el texto de la publicación debe tener de 90 a 900 letras');
  // "100% vegano" no es un número inventado ni una promoción cuando el negocio lo es (Crush, 23-dic-2026: rechazaba casi la mitad).
  const todo = m.vegano ? textosDe(p).join('\n').replace(/\b(?:100|cien)\s*(?:%|por ciento)\s+(?=vegan|vegetarian|vegetal|a base de plantas|plant)/gi, '') : textosDe(p).join('\n');
  // De dónde sale: la cita tiene que estar en el material, palabra por palabra.
  const cita = norm(p.fuente?.cita);
  if (cita.length < 4 || !nm.includes(cita)) mal.push('fuente.cita no está escrita así en los datos del negocio');
  // Que un cliente lo haya escrito una vez ("llevo 10 años yendo", "todo recién hecho") no deja que el negocio lo prometa: de las
  // reseñas leídas solo cuenta lo que esta publicación cita.
  const propio = m.resenas.some((x) => x.leida) ? `${textoMaterial({ ...m, resenas: m.resenas.filter((x) => !x.leida) })}\n${p.fuente?.cita || ''}` : mat;
  const nums = new Set(DIGITOS(propio).flatMap((x) => [x, String(Number(x)), ...x.split(/[.:]/)]));
  // "De 12 PM a 5 PM" se puede escribir "12:00 p. m.".
  for (const h of (m.ofertas || []).flatMap((o) => horasDe(o.texto))) nums.add(`${h || 12}:00`);
  for (const n of DIGITOS(todo)) if (!nums.has(n) && !(Number(n) <= 4 && /^\d$/.test(n))) mal.push(`el número ${n} no está en los datos`);
  // Con las promociones confirmadas (ofertas.js) manda lo que confirmó el negocio. Sin ellas (m.ofertas no existe), la regla de antes.
  const conf = Array.isArray(m.ofertas), suya = conf && ANGULOS_OFERTA.includes(p.angulo);
  if (conf) mal.push(...revisarOferta(p, m, todo));
  else if (/\$/.test(todo)) mal.push('no pongas precios');
  if ((p.angulo === 'promocion' && !conf) || p.angulo === 'evento') {
    const pub = m.publicaciones.find((x) => norm(x.texto).includes(cita));
    if (!pub?.fecha || ahora - new Date(pub.fecha) > 90 * 86400e3) mal.push('esa promoción o evento no es reciente: no se sabe si sigue');
    else if (!/\b(todos los|cada|siempre|de (lunes|martes|miercoles|jueves|viernes|sabado|domingo) a|(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) de)\b/.test(norm(pub.texto))) mal.push('esa promoción o evento no dice que se repita: pudo haber terminado');
  } else if (!conf && (PROMO.test(todo) || DISFRAZADA.test(todo)) && !PROMO.test(p.fuente?.cita || '')) mal.push('habla de una promoción y su fuente no es una promoción vigente');
  const fecha = CADUCA.exec(sinNombres(todo, m));
  if (fecha) mal.push(`menciona una fecha o temporada ("${fecha[0]}"); debe servir cualquier día`);
  if (EXAGERA.test(todo.replace(p.fuente?.cita || '\u0000', '')) && p.angulo !== 'resena') mal.push('presume algo que no se puede comprobar');
  if (/[—–]/.test(todo)) mal.push('no uses guiones largos');
  // La primera que ve el dueño del anuncio decide si sigue: habla de lo que vende, no de cuándo abre ni de cuánto cuesta (31-dic-2026).
  if (m.primeras && (HORARIO.test(todo) || PROMO.test(todo) || /\$/.test(todo) || DE_AVISO.has(p.angulo))) mal.push('es de las primeras que ve el dueño: nada de horarios, días, precios ni promociones');
  if (m.vegano && textosDe(p).some(hablaDeCarne)) mal.push('habla de carne y el negocio es vegano');
  if (!m.horarios && HORARIO.test(todo) && !(suya && m.ofertas[0] && soloSuHorario(todo, m.ofertas[0]))) mal.push('no menciones días ni horas de apertura: sus datos no coinciden');
  for (const x of m.belleza ? [...PROMESAS, ...PROMESAS_SALON] : PROMESAS) { if (suya && x.source.includes('incluye')) continue; const h = x.exec(todo); if (h && !x.test(propio)) mal.push(`promete algo que el negocio no dice ("${h[0]}")`); }
  if (/\bfotos? \d/i.test(todo)) mal.push('menciona la foto; quien lo ve no sabe de números de foto');
  if (VAGO.test(todo)) mal.push(`dice "${VAGO.exec(todo)[0]}…": si no se sabe qué es, no se menciona`);
  // Leer en voz alta lo que se ve en la foto no es una publicación, y la misma frase en varias tampoco.
  const pal = (t) => new Set(norm(t).split(' ').filter((w) => w.length > 3)), comun = (a, b) => [...a].filter((w) => b.has(w)).length / Math.max(1, a.size);
  for (const [i, e] of p.escenas.entries()) {
    const v = pal(e.voz), f = m.fotos.find((x) => x.id === String(e.foto));
    if (v.size < 4) continue;
    if (f?.que && p.ruta !== 'graficos' && comun(v, pal(`${f.nombre} ${f.que}`)) >= 0.7) mal.push(`escena ${i + 1}: la voz solo describe la foto: no digas qué trae, di cuándo, con quién o por qué se antoja`);
    else if (previas.filter((x) => (x.escenas || []).some((y) => pal(y.voz).size >= 4 && comun(v, pal(y.voz)) >= 0.7)).length >= 2) mal.push(`escena ${i + 1}: la voz repite la de otras dos publicaciones`);
  }
  if (GASTADA.test(todo)) mal.push(`frase gastada ("${GASTADA.exec(todo)[0]}"): dilo directo`);
  const abre = norm(texto).split(' ').slice(0, 2).join(' ');
  if (previas.filter((x) => norm(x.texto).split(' ').slice(0, 2).join(' ') === abre).length >= 2) mal.push(`ya hay dos que empiezan con "${abre}"`);
  if (p.angulo === 'resena' && !m.resenas.some((r) => norm(r.texto).includes(cita))) mal.push('la cita no es de una reseña');
  const cual = m.resenas.some((x) => x.leida) ? deCual(p.fuente?.cita, m) : -1;
  if (cual >= 0 && previas.filter((x) => deCual(x.fuente?.cita, m) === cual).length >= POR_RESENA) mal.push(`ya hay ${POR_RESENA} que salen de la reseña de ${m.resenas[cual].nombre || 'ese cliente'}; usa otra`);
  // Dos publicaciones con la misma frase de Veronika en el mismo mes (Crush, 23-dic-2026).
  if (p.angulo === 'resena' && previas.some((x) => { const c = norm(x.fuente?.cita); return x.angulo === 'resena' && c && (c.includes(cita) || cita.includes(c)); })) mal.push('ya hay otra con esa misma frase de la reseña');
  const g = norm(p.escenas[0]?.pantalla), t0 = norm(texto).slice(0, 45);
  for (const x of previas) {
    if (norm(x.escenas[0].pantalla) === g || norm(x.texto).slice(0, 45) === t0) { mal.push('empieza igual que otra publicación'); break; }
    if (x.angulo === p.angulo && norm(x.tema) === norm(p.tema)) { mal.push(`mismo ángulo y tema que otra: ${p.tema}`); break; }
  }
  return mal;
}

// El ángulo de las fechas locales (fechas_locales.js) no se enumera: quien reparte ángulos con Object.keys(ANGULOS) no lo ve, y solo se usa cuando el material trae su fecha.
Object.defineProperty(ANGULOS, 'fecha_local', { value: 'la "Fecha local" de los datos y cómo se antoja vivirla con lo que ofrece este negocio. Es la única que SÍ puede nombrar esa fiesta y sus días, escritos igual que en los datos. No digas "hoy", "mañana" ni "este viernes", ni que el negocio participa en el evento; la cita sale de la línea "Fecha local"' });

const ESQ = { type: 'object', required: ['publicaciones'], properties: { publicaciones: { type: 'array', items: { type: 'object', required: ['angulo', 'tema', 'fuente', 'escenas', 'cta', 'texto'], properties: {
  angulo: { type: 'string', enum: [...Object.keys(ANGULOS).filter((a) => a !== 'precio'), 'fecha_local'] }, tema: { type: 'string', description: 'De qué trata, en 2 a 6 palabras (el producto, la duda, la ocasión)' },
  fuente: { type: 'object', required: ['cita'], properties: { cita: { type: 'string', description: 'Fragmento COPIADO tal cual de los datos del negocio que respalda esta publicación' } } },
  escenas: { type: 'array', items: { type: 'object', required: ['foto', 'pantalla', 'voz'], properties: { foto: { type: 'string', description: 'Número de la foto' }, pantalla: { type: 'string', description: 'Texto en pantalla, máximo 44 letras; la palabra clave entre *asteriscos*' }, voz: { type: 'string', description: 'Lo que dice la voz, 3 a 20 palabras. Frase completa que se entiende con los ojos cerrados: dice de quién o de qué habla. No repite, contesta ni completa el texto en pantalla' } } } },
  cta: { type: 'object', required: ['titulo', 'accion', 'voz'], properties: { titulo: { type: 'string' }, accion: { type: 'string' }, voz: { type: 'string' } } },
  texto: { type: 'string', description: 'Texto de la publicación en Facebook e Instagram, 90 a 900 letras, con 2 a 5 hashtags al final' } } } } } };

const SISTEMA = `Eres el equipo de contenido de un negocio de México. Escribes publicaciones para su Facebook e Instagram: cada una es un video corto hecho con SUS fotos, más el texto que la acompaña. Hablas como el negocio (nosotros), en español de México, claro, cálido y con gracia, sin sonar a anuncio.

REGLA DURA: solo puedes afirmar lo que está en los datos. No inventes ingredientes, formas de preparar, tamaños, precios, promociones, eventos, premios, años, entregas a domicilio ni horarios. En fuente.cita copia tal cual el fragmento de los datos que respalda la publicación.
- Nada de promesas de servicio que no estén en los datos: ni rapidez, ni "recién hecho", ni "hecho a mano", ni empaque, ni reservaciones.
- No le pongas al producto lo que no se sabe: "tres quesos" si los datos dicen "quesos", "del horno", "ahumado", "siempre".
- Si dos datos se contradicen (dirección, horario, días), no uses ninguno. La dirección que el negocio escribe en sus publicaciones manda sobre la otra.
- Una foto solo respalda lo que su descripción dice. Si nombras un producto, usa una foto donde se vea ese producto; si no hay, usa fotos del lugar y habla del producto sin decir "como este".
- Cada publicación es distinta de las demás: otro ángulo, otro producto o tema y otro gancho. No empieces dos igual.
- Tiene que servir cualquier día: nada de "solo hoy" ni "mañana", días de la semana como fecha, meses, temporadas ni fiestas. (El horario sí puede decir los días que abre, tal como está en los datos.)
- Promociones y eventos: solo si el negocio los publicó hace poco Y su publicación dice que se repiten. Si no, no los uses.
- Las reseñas van con las palabras del cliente y su nombre de pila. Nada de "el mejor de la ciudad" ni superlativos que nadie pueda comprobar.
- El gancho (primera escena) detiene el dedo: una pregunta, una imagen fuerte o algo inesperado, 3 a 6 palabras.
- La voz se entiende sola, con los ojos cerrados: mucha gente solo la oye. La primera frase ya dice de quién o de qué se habla, por su nombre. Nunca contestes, completes ni señales lo que está en pantalla o en la foto: ni "Sí, y son seis", ni "Ese día cerramos a las diez", ni "Ella llevaba años", ni "Esa que tienes guardada", ni "Así queda". Lee la voz de corrido, sin la pantalla: si falta un dato para entenderla, dilo.
- El nombre del negocio va una vez en la voz, dos cuando mucho. No empieces cada frase con "En…" y su nombre: nadie habla así. Tampoco repitas la misma palabra en dos frases seguidas.
- No inventes un problema que nadie tiene ni juntes dos cosas solo porque salen en las fotos. Parte de quién es el cliente, en qué momento está y qué quiere o qué duda tiene.
- El titulo del cierre se lee solo, sin el resto del video: que no se entienda otra cosa.
- Pide una sola cosa: el titulo, la accion y la voz del cierre, y la invitación del texto, piden lo mismo. Si piden etiquetar, todos piden etiquetar. "Esa persona" o "ese amigo" solo si ya se dijo quién.
- El lugar se cuenta por lo que la gente hace ahí, no por cómo es: nadie va por el color de las sillas, el piso, las paredes o los estantes. Tampoco digas en la voz de qué color o material son: en la foto puede verse otra cosa.
- La pantalla resalta en pocas palabras lo que la voz cuenta completo, con otras palabras. En pantalla no nombres un platillo o producto que no se vea en la foto de esa escena: si no hay foto, lo dice la voz.
- 3 o 4 escenas casi siempre, cada una con una foto distinta.
- cta: titulo (hasta 38 letras, invita según el tema), accion (hasta 24 letras: "Escríbenos", "Ven a probarla", "Pide la tuya"…) y voz (una frase corta). Varía el cierre.
- Escribe como habla la gente de ahí, con frases concretas sobre la comida o el lugar. Evita las fórmulas de anuncio: "No es solo…, es…", "una experiencia", "cada mordida", "sin complicaciones", "no es casualidad". Una idea por publicación.
- texto: abre con una línea que haga seguir leyendo, luego 2 a 5 frases útiles con aire (saltos de línea), una invitación y de 2 a 5 hashtags. Como máximo dos emojis. Sin guiones largos.
- No describas la foto: quien lo ve ya la está viendo. Nada de listas de ingredientes en cada escena. Cada publicación tiene UNA idea que se sigue de la primera escena al cierre: una situación que la gente reconoce, una duda, una confesión, un consejo.
- fuente.cita: un solo pedazo SEGUIDO de los datos, de 3 a 12 palabras, copiado letra por letra. No juntes dos pedazos ni la resumas. En el ángulo resena, el pedazo sale de una reseña.
- No escribas "no es solo", "no es casualidad" ni "reserva": se rechazan. Tampoco "nos lo preguntan seguido" ni "lo que más nos piden": nadie lo sabe.
- Una reseña se cita, no se interpreta: si alguien vio un gato, no digas que reciben gatos. Tampoco deduzcas qué le importó más, qué pasó "en la misma visita" ni de qué "no" habló.
- No te compares con otros negocios ("somos los que cerramos más tarde") ni digas que dos fotos muestran lo mismo: nadie lo sabe.
- No hagas una pregunta que los datos no contestan. "Escríbenos y te explicamos" no es una respuesta: cuenta algo que sí se sabe y deja la invitación para el cierre.
- Nada obvio. Quien la ve ya sabe qué es este negocio: no le avises que vende lo que vende, que se puede pedir y llevar o quedarse ahí, ni le leas la lista. Si prometes "lo que no sabías" o "tres cosas", que de verdad no las supiera. Si tu primera frase la podría decir igual cualquier otro negocio como este, busca otra.
- El titulo del cierre y su voz no dicen la misma frase: uno remata y la otra invita.
- Una publicación no repite la idea de otra con otras palabras. Si ya hay una que pide mandar una foto o que habla de un servicio, cuenta otra cosa.
- Español natural y bien concordado: "¿Cuánto tarda?", no "¿Cuánto me tarda?". Si le hablas a una persona, háblale de tú de principio a fin. Los hashtags llevan sus acentos y su ñ (#Mérida) y solo nombran lo que el negocio ofrece.

ASÍ SUENAN LAS BUENAS (son de otros negocios: copia el tono, nunca sus datos ni sus frases)
1. pregunta, ¿dulce o salado? | "¿*Dulce*…" / Son las nueve. ¿Desayuno dulce? · "…o *salado*?" / ¿O desayuno salado? · "Se vale *compartir*" / Consejo: vengan dos y pidan los dos. | texto: La humanidad se divide en dos: los que desayunan dulce y los que están equivocados. O al revés. De un lado, pancakes con maple. Del otro, enchiladas con crema. ¿Tú de qué lado estás?
2. tostada francesa | "Postre con *coartada*" / La tostada francesa es un postre que se hizo pasar por desayuno. · "Son las *nueve*" / A las nueve de la mañana nadie te va a decir nada. · "Pide *dos cucharas*" / Pide dos cucharas, que alguien va a querer probar. | texto: Técnicamente es pan. Técnicamente también es postre. Nosotros no hacemos preguntas: si la pides a las nueve de la mañana, es desayuno y punto. Eso sí, ve pensando con quién la compartes, porque "solo una probadita" nunca ha sido solo una.
3. etiqueta | "\"Un *cafecito* rápido\"" / Hay alguien que siempre dice: un cafecito rápido. · "Van *tres horas*" / Y ya van tres horas de plática. · "*Etiquétalo*" / Etiquétalo, que ya le toca invitar. | texto: "Nos vemos para un cafecito rápido." No existe tal cosa. Etiqueta a la persona con la que empiezas hablando del trabajo y terminas arreglando el mundo.`;
/** Para un salón de belleza, sin ejemplos ni reglas de comida (belleza.js). */
const LISTA_EJEMPLOS = SISTEMA.slice(SISTEMA.indexOf('1. pregunta, ¿dulce'));
const SISTEMA_SALON = paraSalon(SISTEMA, [...GUION, [LISTA_EJEMPLOS, EJEMPLOS]]);
export const angulosDe = (m) => (m.belleza ? SALON : ANGULOS);
// Sin "antojo": un salón no se antoja.
const { antojo: _antojo, ...DE_SALON } = ANGULOS;
const SALON = Object.defineProperty({ ...DE_SALON, ...ANGULOS_SALON }, 'fecha_local', { value: ANGULOS_SALON.fecha_local, enumerable: false });
export const instruccionesDe = (m) => (m.belleza ? SISTEMA_SALON : SISTEMA);

/** Las instrucciones, con la regla de promociones que toca (ofertas.js). */
const conOferta = (m) => { if (!Array.isArray(m.ofertas)) return ESQ; const e = structuredClone(ESQ), a = e.properties.publicaciones.items.properties.angulo; a.enum = m.ofertas.length ? ANGULOS_OFERTA : a.enum.filter((x) => !ANGULOS_OFERTA.includes(x)); return e; };
/**
 * Los textos los escribe un modelo que redacta mejor; mirar fotos y comprobar datos siguen con el de siempre. En este servidor la IA
 * pasa por la pasarela de IAprop, que da qwen-plus (Crush, 23-dic-2026: 29 textos que solo describían las fotos).
 */
const REDACTA = () => process.env.MES_MODELO_REDACTA || 'qwen4-max';
/** Si ese modelo no contesta, se sigue con el de siempre. */
export const redactando = (pedir, log = () => {}) => async (o) => {
  try { return await pedir({ ...o, chat: REDACTA(), max_tokens: 20000, timeoutMs: 400000 }); } catch (e) { log(`${REDACTA()}: ${e.message}; sigue el de siempre`); return pedir(o); }
};

/** Lo que pidió el dueño al ver las primeras (prospectos/anuncio_platica.js): vale para todas las que se escriban desde entonces. Sin nada pedido no cambia ni una letra. */
export const cambiosEnTexto = (l) => { const van = (l || []).filter((c) => c.escribe && c.pide); return van.length ? `\n\nLO QUE PIDIÓ EL DUEÑO AL VER LAS PRIMERAS. Cúmplelo en todas. Es su gusto, no un dato ni una regla nueva: si para cumplirlo haría falta algo que no está en los datos (un precio, una promoción, un horario), no lo inventes, y ninguna de las reglas de arriba deja de valer.\n${van.map((c) => `- «${String(c.pide).replace(/\s+/g, ' ').slice(0, 300)}»`).join('\n')}` : ''; };
/** Lo que cambia según sus fotos (ruta.js, 31-dic-2026). Sin ruta no cambia ni una letra. */
const DE_RUTA = {
  fotos: '\n\nESTE NEGOCIO TIENE BUENAS FOTOS: CADA ESCENA NACE DE UNA. Primero escoge la foto y después escribe la escena para ella: lo que nombran la pantalla y la voz es justo lo que se ve ahí. Si quieres hablar de algo que no está en ninguna foto, no lo nombres. No describas la foto: di para qué momento es, con quién o por qué se antoja lo que enseña.',
  graficos: `\n\nESTE NEGOCIO TIENE POCAS FOTOS: SUS VIDEOS SON DE TEXTO ANIMADO. Esto manda sobre lo que se dijo arriba de las fotos.
- Las letras llenan la pantalla y cuentan la historia. Cada publicación lleva UNA sola foto, a pantalla completa, detrás de la escena 1 o de la 2, y ya está escogida: se te dice cuál. En foto pon ese número en todas sus escenas.
- Las escenas 1 y 2 van con esa foto: si nombran algo que se vende, en pantalla o en la voz, es lo que ella enseña; si no, cuentan una situación, una duda o una broma que cabe delante de ella. No nombres ahí otra cosa ni digas que algo es luminoso, frío o está lleno si la foto no lo enseña. Mira su descripción en la lista.
- No describas la foto ni digas "este", "así" o "como el de la foto".
- De la escena 3 en adelante la pantalla sí puede nombrar un producto que no se ve.
- Varía cómo se ve cada escena después de la primera: casi todas son una frase; cuando los datos lo den, una lleva una cifra (cifra: el número solo, "4.8"; pantalla: qué es, "estrellas en Google") o una lista de 2 a 4 renglones cortos (items; pantalla: su título). Nunca las dos en la misma, y no en todas las publicaciones.
- La cifra y cada renglón de la lista están en los datos, igual que todo lo demás, y la voz los dice completos.`,
};
/** Con el tono del negocio si se sabe; si no, las instrucciones de siempre, tal cual. */
const sistemaDe = (m) => { const r = reglaPara(m); const s = instruccionesDe(m); return (r ? s.replace(/^- Promociones y eventos: .*$/m, () => r) : s) + (DE_RUTA[m.ruta] || '') + tonoEnTexto(m.tono) + cambiosEnTexto(m.cambios); };
const conRuta = (m) => { const q = conOferta(m); if (m.ruta !== 'graficos') return q; const e = structuredClone(q); Object.assign(e.properties.publicaciones.items.properties.escenas.items.properties, { cifra: { type: 'string', description: 'Solo si esta escena enseña un número grande: el número solo, hasta 8 letras' }, items: { type: 'array', items: { type: 'string' }, description: 'Solo si esta escena es una lista: de 2 a 4 renglones de hasta 32 letras' } }); return e; };
const esquemaDe = (m) => { if (!m.tono?.gustan.length) return conRuta(m); const e = structuredClone(conRuta(m)); e.properties.publicaciones.items.properties.inspirada = { type: 'string', enum: [...m.tono.gustan.map((g) => g.id), ''], description: 'Clave de la publicación suya de la que toma la idea; vacío si de ninguna' }; return e; };

const COMUN = new Set('foto plato grande grandes pequeno pequena blanco blanca negro negra rojo roja verde verdes amarillo oscura oscuro clara sobre algo parece podria mesa fondo entre color'.split(' '));
/**
 * El revisor pone en duda "huevo poché" y a veces deja "huevo poché" en el nombre (ensayo del 23-dic-2026). Lo que quedó en duda se
 * quita aquí: del nombre entero, y de la descripción solo el pedazo que lo dice.
 */
export function sinDudas(f) {
  const raiz = (w) => w.replace(/e?s$/, ''), malas = new Set((f.dudas || []).flatMap((d) => norm(String(d).split(/[:;(]/)[0]).split(' ')).filter((w) => w.length > 3 && !COMUN.has(w)).map(raiz));
  if (!malas.size) return f;
  const dice = (t) => norm(t).split(' ').some((w) => malas.has(raiz(w)));
  return { ...f, nombre: dice(f.nombre) ? '' : f.nombre, que: !dice(f.que) ? f.que : String(f.que || '').split(/(?:,|;| con | y | sobre | junto a )/).map((x) => x.trim()).filter((x) => x && !dice(x)).join(', ') };
}

/**
 * Mira las fotos una por una: qué se ve de verdad y cuáles no sirven (borrosas, con letreros encima, de temporada, de otra
 * marca). Las descripciones guardadas a veces traen datos que no se ven.
 */
export async function catalogar(m, { pedir = pedirJSON } = {}) {
  const out = [];
  // Una descripción equivocada se vuelve un dato falso en el guion (Santa Albahaca: una bola de queso fresco descrita como huevo).
  const confirmar = async (fotos) => {
    if (!fotos.length) return [];
    const l = await pedirLista(pedir, 'fotos', { system: (m.belleza ? (t) => paraSalon(t, DUDAS) : String)(`Compruebas las descripciones de las fotos de un negocio: con ellas se escriben sus publicaciones, y lo que digan de más sale publicado como mentira.
Mira cada foto con calma y compara cada cosa que dice su descripción.
- dudas: lo que la descripción afirma y no se distingue sin ninguna duda. Una bola blanca puede ser huevo, burrata o queso; una salsa oscura puede ser mole, barbacoa o soya; una carne puede ser res, puerco o pollo; una hoja verde puede ser albahaca, espinaca o arúgula.
- principal: mira primero la foto sin leer su descripción y di qué es lo que más espacio ocupa, en 2 a 6 palabras y como se ve. Si el nombre habla de lo que lo acompaña, del adorno o del fondo, está mal: el nombre corregido es este.
- nombre y que: la misma descripción corregida. Lo que está en dudas se quita o se dice por cómo se ve ("una bola blanca de queso o huevo" no sirve: quítalo, y tampoco escribas "algo blanco"). No agregues ingredientes nuevos.
- igual: true si la descripción estaba bien y no cambiaste nada.`),
    contenido: [...fotos.flatMap((f) => [{ type: 'text', text: `Foto ${f.id}. Descripción: ${f.nombre}. ${f.que}` }, { type: 'image', source: { type: 'url', url: f.url } }]), { type: 'text', text: `Comprueba las ${fotos.length} descripciones.` }],
    schema: { type: 'object', required: ['fotos'], properties: { fotos: { type: 'array', items: { type: 'object', required: ['id', 'principal', 'dudas', 'nombre', 'que', 'igual'], properties: { id: { type: 'string' }, principal: { type: 'string' }, dudas: { type: 'array', items: { type: 'string' } }, nombre: { type: 'string' }, que: { type: 'string' }, igual: { type: 'boolean' } } } } } }, max_tokens: 2500, timeoutMs: 180000 });
    const por = new Map(l.map((x) => [String(x.id).replace(/\D/g, ''), x]));
    // La que nadie confirmó se queda sin descripción: puede salir en un video, pero no respalda ningún dato.
    return fotos.map((f) => { const x = por.get(f.id); const y = !x ? null : x.igual === true && !x.dudas?.length ? f : sinDudas({ ...f, nombre: String(x.nombre || '').slice(0, 80), que: String(x.que || '').slice(0, 260), dudas: (x.dudas || []).map(String).slice(0, 5) }); return y ? fotoClara(y) : { ...f, nombre: '', que: '' }; });
  };
  for (let i = 0; i < m.fotos.length; i += 6) {
    const lote = m.fotos.slice(i, i + 6);
    const contenido = lote.flatMap((f) => [{ type: 'text', text: `Foto ${f.id}:` }, { type: 'image', source: { type: 'url', url: f.url } }]);
    contenido.push({ type: 'text', text: `Negocio: ${m.nombre} (${m.giro}). Describe estas ${lote.length} fotos.` });
    const l = await pedirLista(pedir, 'fotos', { system: (m.belleza ? (t) => paraSalon(t, FOTO) : String)(`Miras las fotos de un negocio para hacer videos de sus redes.
- nombre: lo principal de la foto, lo que más espacio ocupa y por lo que alguien la tomó, nunca lo que lo acompaña, el adorno ni el fondo. Di qué es, en 2 a 6 palabras, como lo diría la gente ("hamburguesa con doble queso", "terraza con mesas"). Solo lo que estás seguro de ver; no adivines ingredientes que no se distinguen.
- que: una línea con lo que se ve, empezando por eso mismo y luego lo que lo acompaña. No digas para cuántas personas es ni de qué tamaño si no se distingue.
- sirve: false si lo que está al centro o al frente es basura, un bote de basura o trastes sucios, si está borrosa, muy oscura, es captura, menú o volante, tiene letras o precios encima, muestra la marca de otro negocio como protagonista, o no tiene que ver.
- temporada: true si se ve decoración o comida de Navidad u otra fiesta.`),
    contenido, schema: { type: 'object', required: ['fotos'], properties: { fotos: { type: 'array', items: { type: 'object', required: ['id', 'nombre', 'que', 'sirve', 'temporada'], properties: { id: { type: 'string' }, nombre: { type: 'string' }, que: { type: 'string' }, sirve: { type: 'boolean' }, temporada: { type: 'boolean' } } } } } }, max_tokens: 2500, timeoutMs: 180000 });
    const por = new Map(l.map((x) => [String(x.id).replace(/\D/g, ''), x]));
    const sirven = lote.filter((f) => { const x = por.get(f.id); return x && x.sirve !== false && !x.temporada; }).map((f) => { const x = por.get(f.id); return { ...f, nombre: String(x.nombre).slice(0, 80), que: String(x.que).slice(0, 260) }; });
    out.push(...await confirmar(sirven));
  }
  return out;
}

// m.llenan (generar.js, las primeras del anuncio): las verticales; las demás salen chicas sobre un fondo borroso.
// m.primeras: cuántas ve juntas el dueño; con las mismas fotos en todas parecían un solo video (Manifesto Casa Tostadora, 30-dic-2026).
const escenasPara = (m) => Math.min(4, Math.max(2, Math.round(m.fotos.length / m.primeras)));
const abren = (ps) => new Set(ps.map((p) => String(p.escenas?.[0]?.foto || '')).filter(Boolean));
/** La primera de todas abre con una de sus tres mejores fotos. → [motivo] */
const conLaMejor = (p, previas, m) => { if (!m.primeras || m.ruta !== 'fotos' || previas.length) return []; const l = lasMejores(m.fotos).slice(0, 3).map((f) => String(f.id)); return l.includes(String(p?.escenas?.[0]?.foto)) ? [] : [`la primera que ve el dueño abre con una de sus mejores fotos: ${l.join(', ')}`]; };
/** Las primeras no abren dos con la misma foto, mientras haya otra. → [motivo] */
export const yaAbre = (p, previas, m) => { const x = String(p?.escenas?.[0]?.foto || ''), van = abren(previas); return m.primeras && van.has(x) && m.fotos.some((f) => !van.has(String(f.id))) ? [`la foto ${x} ya abre otra: empieza con una que no abra ninguna`] : []; };
// Pan & Koffee, 30-dic-2026: la voz decía que el platillo se acababa a la una y el texto, que a la una cerraban; y nombraba los panes sobre la foto de una ensalada.
const parejo = (m) => ` No nombres en una escena ${m.belleza ? 'un servicio o trabajo' : 'un platillo o producto'} que se ve en la foto de otra. Un dato se dice igual en la voz, la pantalla, el cierre y el texto${m.horarios ? ': si el negocio cierra a la una, di que cierra a la una, no que algo se acaba a esa hora; y si no es igual todos los días, di de cuáles hablas también en el cierre y el texto ("entre semana")' : ''}. Si la invitación es a ${m.belleza ? 'hacerse algo' : 'comer o tomar algo'}, una de sus fotos lo enseña, si la hay. El título y la acción del cierre invitan a lo mismo con otras palabras y concuerdan entre sí.`;
const fotosTexto = (m, uso, ya = [], mejor = m.primeras && m.ruta && !ya.length ? String(lasMejores(m.fotos)[0]?.id) : '') => `${m.primeras > 1 ? `Estas ${m.primeras} publicaciones se ven una tras otra: cada una abre con una foto distinta de las que abren las demás, repite las menos posibles y lleva ${escenasPara(m)} escenas.${parejo(m)}\n` : m.primeras ? `${parejo(m).trim()}\n` : ''}${m.llenan?.size ? 'Las que dicen VERTICAL se ven a pantalla completa y las demás salen chicas: usa una VERTICAL en la primera escena de cada publicación y en al menos dos en total, aunque ya se hayan usado.\n' : ''}${m.fotos.map((f) => `Foto ${f.id}${f.nombre ? ` (${f.nombre})` : ''}: ${f.que || 'sin descripción'}. ${m.llenan?.has(String(f.id)) ? 'VERTICAL. ' : ''}${m.primeras && abren(ya).has(String(f.id)) ? 'YA ABRE OTRA. ' : ''}${m.primeras && m.ruta && String(f.id) === mejor ? 'ES LA MEJOR: abre con ella la primera. ' : ''}Usada ${uso.get(f.id) || 0} veces`).join('\n')}`;

const limpiar = (x, m) => ({ angulo: x.angulo, tema: String(x.tema || '').trim(), fuente: { cita: String(x.fuente?.cita || '').trim() },
  escenas: listaDe(x, 'escenas').map((e) => { const foto = String(e.foto ?? '').replace(/\D/g, ''), base = { foto, pantalla: sinGuion(e.pantalla).trim(), voz: sinGuion(e.voz).replace(/\*/g, '').trim() }; if (m.ruta !== 'graficos') return base;
    const cifra = sinGuion(e.cifra).trim(), items = (Array.isArray(e.items) ? e.items : []).map((y) => sinGuion(y).replace(/\*/g, '').trim()).filter(Boolean);
    return { ...base, foto: m.fotos.some((f) => String(f.id) === foto) ? foto : String(m.fotos[0]?.id), ...(cifra ? { cifra } : {}), ...(items.length ? { items } : {}) }; }),
  cta: { titulo: sinGuion(x.cta?.titulo).replace(/\*/g, '').trim(), accion: sinGuion(x.cta?.accion).replace(/\*/g, '').trim(), voz: sinGuion(x.cta?.voz).trim() }, texto: conAcentos(sinGuion(x.texto).trim(), `${textoMaterial(m)} ${m.direccion?.ciudad || ''}`), ...(m.ruta ? { ruta: m.ruta } : {}), ...(m.ruta === 'graficos' && x.detalle === true ? { detalle: true } : {}), ...(/^G\d$/.test(x.inspirada) ? { inspirada: x.inspirada } : {}) });
const enTexto = (p, i) => `Publicación ${i + 1} (${p.angulo}: ${p.tema})\n${p.escenas.map((e) => `[foto ${e.foto}] pantalla: ${e.pantalla}${e.cifra ? ` | cifra: ${e.cifra}` : ''}${e.items?.length ? ` | items: ${e.items.join(' / ')}` : ''} | voz: ${e.voz}`).join('\n')}\ncierre: ${p.cta.titulo} | ${p.cta.accion} | ${p.cta.voz}\ntexto: ${p.texto}`;

/**
 * Una segunda lectura: qué afirma cada publicación que no esté en los datos. Se le pide el respaldo de cada afirmación, copiado de
 * los datos, porque preguntarle solo "¿qué es inventado?" hacía que marcara hasta lo que dicen las fotos. → [[frases], …] o null si no contestó
 */
export async function inventos(ps, m, { pedir = pedirJSON } = {}) {
  // De a una: con seis juntas el revisor dejaba pasar "eso incluye agua y cariño extra" (ensayo del 23-dic-2026).
  if (ps.length > 1) return (await Promise.all(ps.map((p) => inventos([p], m, { pedir }).catch(() => [null])))).map((x) => x[0]);
  const datos = textoMaterial(m), base = norm(datos), palabras = new Set(base.split(' '));
  const l = listaDe((await pedir({ system: (m.belleza ? (t) => paraSalon(t, REVISOR) : String)(`Revisas publicaciones de un negocio antes de que salgan, para que no prometan nada falso.
Para cada publicación haz la lista de sus afirmaciones concretas sobre el negocio, su comida, su lugar o su servicio. De cada una:
- frase: tal como está en la publicación.
- respaldo: el pedazo de los DATOS que la sostiene, copiado tal cual. Si no hay ninguno, déjalo vacío.
- inventada: true solo si los DATOS no la sostienen.
- de: "negocio" si dice algo del negocio, su comida, su lugar, su servicio o sus clientes; "gente" si es una broma o una situación de la vida que pasaría en cualquier lado. Si dudas, "negocio".
Todo lo que está en los DATOS es verdad, también las descripciones de las fotos: si una foto se describe como "pizza con jamón y albahaca", decir que hay pizza con jamón y albahaca es correcto. Decir lo mismo con otras palabras también es correcto.
SÍ es inventada: un ingrediente, cantidad, tamaño, forma de preparar, rapidez, empaque, horario o reservación que no está en los datos; algo que el cliente no escribió o que se deduce de su reseña (qué le importó más, que todo fue el mismo día); una comparación con otros negocios; que dos fotos muestran lo mismo; algo que se le regala o se incluye; que todos opinan lo mismo; que algo es seguro o cómodo para alguien; decir un producto junto a una foto que se describe como otra cosa; "hecho aquí", "siempre", "todos los días" si los datos no lo dicen.
No pongas en la lista las preguntas, las invitaciones, las bromas ni las opiniones ("se antoja", "qué rico").
Tampoco lo que habla de la gente o de situaciones de la vida y no del negocio: "hay dos tipos de personas: los que le ponen salsa hasta al último bocado", "a veces llegas con hambre de picar algo y ya", "todos tenemos un amigo que llega tarde" no son datos del negocio.`),
    contenido: `DATOS\n${datos}\n\n${ps.map(enTexto).join('\n\n')}`, max_tokens: 7000, timeoutMs: 240000,
    schema: { type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['publicacion', 'afirmaciones'], properties: { publicacion: { type: 'number' }, afirmaciones: { type: 'array', items: { type: 'object', required: ['frase', 'respaldo', 'inventada'], properties: { frase: { type: 'string' }, respaldo: { type: 'string' }, inventada: { type: 'boolean' }, de: { type: 'string', enum: ['negocio', 'gente'] } } } } } } } } } })).data, 'revision');
  const sostiene = (r) => { const t = norm(r); if (t.length < 4) return false; if (base.includes(t)) return true; const w = t.split(' ').filter((x) => x.length > 3); return w.length > 0 && w.filter((x) => palabras.has(x)).length / w.length >= 0.8; };
  const literal = (r) => { const t = norm(r); return t.length >= 8 && base.includes(t); };
  // Lo que marca como inventado solo se perdona si copió un pedazo que sí está, o si sus propias palabras están en los datos; lo que da por bueno, solo si el pedazo que copió existe.
  const enDatos = (f) => { const w = norm(f).split(' ').filter((x) => x.length > 4); return w.length > 0 && w.filter((x) => palabras.has(x) || palabras.has(`${x}s`) || palabras.has(x.replace(/s$/, ''))).length / w.length >= 0.85; };
  // "Ven a sentarte." o "¿Ya probaste algo vegano?" no afirman nada, y el revisor a veces los marca (Crush, 23-dic-2026).
  // Lo que el revisor no contestó no se da por bueno.
  return ps.map((_, i) => { const x = l.find((y) => Number(y.publicacion) === i + 1); if (!x || !Array.isArray(x.afirmaciones)) return null;
    return x.afirmaciones.filter((a) => a && String(a.frase || '').trim() && !SIN_AFIRMAR.test(String(a.frase).trim()) && !cosaDeLaGente(a) && (a.inventada === true || a.inventada === 'true' ? !enDatos(a.frase) && !literal(a.respaldo) : !sostiene(a.respaldo || ''))).map((a) => String(a.frase).trim()); });
}

/** Las revisiones de una publicación nueva: las de siempre y las que salieron de la revisión del 29-dic-2026 (reglas.js). Lo escrito a mano solo pasa por revisar(). fijo: su texto ya está aprobado y solo cambia el video, así que no se le busca parecido con otra. → [motivos] */
export const noPasa = (p, m, { previas = [], ahora = new Date(), fijo = false } = {}) => [...revisar(p, m, { previas, ahora }), ...reglas(p, m, { previas: fijo ? [] : previas, datos: textoMaterial(m) })];
/** Lo que ya se rechazó en esta misma tanda: sin decírselo, proponía seis veces el sillón con masaje que otra ya contaba (George Márquez Salón, 30-dic-2026). */
const NO_PASARON = 14;
const noPasaron = (l) => { const u = [...new Map(l.map((t) => [norm(t.split(':')[0]), t])).values()].slice(-NO_PASARON); return u.length ? `NO PASARON (si repite la idea de otra o su fuente no contesta nada, no la propongas otra vez ni con otro nombre: parte de otro dato, otra foto u otro ángulo; si fue por una frase, corrígela)\n${u.map((t) => `- ${t.slice(0, 220)}`).join('\n')}\n\n` : ''; };
/** Revisa los hechos y corrige una vez; lo que sigue con inventos se descarta. → { buenas, rechazos } */
export async function comprobar(ps, m, { pedir = pedirJSON, previas = [], ahora = new Date() } = {}) {
  if (!ps.length) return { buenas: [], rechazos: [] };
  const a = await inventos(ps, m, { pedir }), buenas = ps.filter((_, i) => a[i] && !a[i].length), malas = ps.map((p, i) => ({ p, inv: a[i] })).filter((x) => x.inv?.length), rechazos = ps.filter((_, i) => !a[i]).map((p) => `${p.tema}: no se pudo comprobar`);
  if (!malas.length) return { buenas, rechazos };
  const l = await pedirLista(redactando(pedir), 'publicaciones', { system: sistemaDe(m), schema: esquemaDe(m), max_tokens: 9000, timeoutMs: 240000,
    contenido: `DATOS DEL NEGOCIO\n${textoMaterial(m)}\n\nEstas publicaciones tienen datos inventados. Reescríbelas en el mismo orden, con el mismo ángulo, tema, fuente.cita y fotos, quitando o cambiando SOLO lo inventado por algo que sí esté en los datos. Que se lean naturales${m.tono ? ' y sigan sonando a este negocio' : ''}.\n\n${malas.map((x, i) => `${enTexto(x.p, i)}\nfuente.cita: ${x.p.fuente.cita}\nINVENTADO: ${x.inv.map((t) => `"${t}"`).join('; ')}`).join('\n\n')}` });
  const arregladas = l.slice(0, malas.length).map((x, i) => ({ ...limpiar(x, m), ...(malas[i].p.inspirada ? { inspirada: malas[i].p.inspirada } : {}) })).filter((p, i) => { const mal = [...noPasa(p, m, { previas: [...previas, ...buenas], ahora }), ...revisarTono(p, m.tono)]; if (mal.length) rechazos.push(`${malas[i].p.tema}: ${mal.join('; ')}`); return !mal.length; });
  const b = arregladas.length ? await inventos(arregladas, m, { pedir }) : [];
  arregladas.forEach((p, i) => (b[i] && !b[i].length ? buenas.push(p) : rechazos.push(`${p.tema}: inventa ${b[i]?.length ? b[i].map((t) => `"${t}"`).join(', ') : '(sin comprobar)'}`)));
  return { buenas, rechazos };
}

const DE_CORTO = new Set('que el la los las texto textos lo sea sean esten este mas muy corto cortos corta cortas cortito cortita cortitos cortitas breve breves y sin con tantos tantas tanto menos hashtags hashtag pocos menor hazlo hazlos haz ponle pon publicaciones publicacion todas en de un poco por favor algo'.split(' '));
/** ¿Pide que quede más corta? "Quedó muy corto" o "menos corto" es lo contrario. */
export const pideCorta = (t) => {
  const x = norm(t).replace(/\b(cabellos?|pelos?|cortes?|melenas?|mangas?|faldas?|vestidos?)( \S+)? (mas |muy )?cort(o|a|os|as|ito|ita|itos|itas)\b/g, ''); // el pelo corto no es un texto corto
  if (/\bmenos texto\b|\buna (sola )?(frase|linea)\b|\bmas (cort(o|a|os|as|ito|ita|itos|itas)|breves?)\b/.test(x)) return true;
  return /\b(cort(o|a|os|as|ito|ita|itos|itas)|breves?)\b/.test(x) && !/\b(menos|tan|demasiado|se) (cort|breve)|\b(esta|estan|quedo|quedaron|son) (muy |demasiado |un poco )?(cort|breve)/.test(x);
};
/** ¿Lo único que pidió es que sea más corto (y con menos hashtags)? "Menos corto" es lo contrario. */
export const soloMasCorto = (pide) => pide.length > 0 && pide.every((t) => norm(t).split(' ').every((w) => DE_CORTO.has(w)) && !/menos (cort|breve)/.test(norm(t))) && pide.some(pideCorta);
const SIN_HASHTAGS = /sin (los |ningun )?hashtags?/, ABREVIADA = /(^|[\s(])(av|avda|dr|dra|sr|sra|srta|lic|ing|arq|col|fracc|esq|sta|sto|no|num|núm|tel|ext|int|blvd|cda|prol|gral|nte|pte|ote|pza|mtro|mtra|edif|mz|lt|depto|ca|cía|cia|km|aprox|etc|ej|[ap]\. ?m|\p{L})\.$/iu;
const abierta = (x) => (x.match(/"/g) || []).length % 2 === 1 || (x.match(/[“«]/g) || []).length > (x.match(/[”»]/g) || []).length;
// "Hay desayunos que se olvidan. Este no.": sin la segunda, la primera dice lo contrario.
const SEGUIDA = /^(este|esta|estos|estas|ese|esa|esos|esas|no|o|y|e|ni|pero|sino|si no|aquí no|aquí sí|el nuestro|la nuestra|los nuestros|las nuestras|otros?|otras?|nosotros|también|tampoco|menos|excepto|salvo)(?![\p{L}])/iu;
// Sin su condición, una promoción promete de más.
const CONDICION = /(?<!\p{L})(s[oó]lo|solamente|[uú]nicamente|v[aá]lid[oa]s?|sucursal|presentando|presenta|excepto|salvo|no aplica|no incluye|hasta agotar|con tu compra|en la compra|previa|m[ií]nim[oa]|condici[oó]n(es)?|restricciones|requisito)(?!\p{L})/iu;
/** Las frases de un párrafo. No parte después de una abreviatura: "Estamos en Av." no es una frase. */
const frasesDe = (x) => x.split(/(?<=[.!?…])\s+(?=[\p{Lu}¿¡"“\d])/u).reduce((l, y) => (l.length && (ABREVIADA.test(l.at(-1)) || abierta(l.at(-1))) ? [...l.slice(0, -1), `${l.at(-1)} ${y}`] : [...l, y]), []);
/** El mismo texto con menos frases. Se quedan la primera, las que traen un dato (números o lo que cita) y, si cabe, la última. → null si así no queda más corto */
export function acortar(texto, { cita = '', hashtags = 2 } = {}) {
  // Solo se quitan los hashtags del final: a media frase son parte de ella.
  const t = String(texto || '').trim(), cola = /(?:\s*#[\p{L}\p{N}_]+)+\s*$/u.exec(t)?.[0] || '', cuerpo = t.slice(0, t.length - cola.length), todos = (cola.match(/#[\p{L}\p{N}_]+/gu) || []).slice(0, hashtags).join(' ');
  let k = 0; const l = cuerpo.split(/\n{2,}/).flatMap((b, n) => b.split('\n').map((x) => x.trim()).filter(Boolean).flatMap((x) => { k++; return frasesDe(x).map((y) => ({ y, k, b: n })); }));
  if (l.length < 2) return null;
  // Lo que acaba en dos puntos anuncia lo que sigue (una dirección, una lista): sin eso no se entiende, así que se queda completo.
  const anunciada = (i) => l.some((x, j) => j < i && /:$/.test(x.y) && (l[j + 1].b === x.b ? l[i].b === x.b : l[i].b === l[j + 1].b));
  const suyas = new Set(norm(cita).split(' ').filter((w) => w.length > 3)), toca = l.map((x) => norm(x.y).split(' ').filter((w) => suyas.has(w)).length), mas = Math.max(...toca);
  const fija = l.map((x, i) => i === 0 || /\d/.test(x.y) || CONDICION.test(x.y) || (mas > 0 && toca[i] === mas) || (i === 1 && /\?["”»]?$/.test(l[0].y)) || anunciada(i));
  // La que sigue el hilo de la anterior va con ella, y una cita abierta se queda hasta que cierra.
  const sigue = l.map((x, i) => i > 0 && (SEGUIDA.test(x.y) || abierta(l.slice(0, i).map((q) => q.y).join(' '))));
  const completa = (va) => { const w = [...va]; for (let i = l.length - 1; i > 0; i--) if (w[i] && sigue[i]) w[i - 1] = true; for (let i = 1; i < l.length; i++) if (w[i - 1] && sigue[i]) w[i] = true; return w; };
  const arma = (va, tags) => { const pars = new Map(); l.forEach((x, i) => { if (va[i]) pars.set(x.k, [...(pars.get(x.k) || []), x.y]); }); return [...[...pars.values()].map((x) => x.join(' ')), tags].filter(Boolean).join('\n\n'); };
  // Si todo lo que dice hace falta, aunque sea se va el resto de los hashtags: vale más que cambiársela por otra.
  for (const [tope, tags] of [[0.7, todos], [0.9, todos], [0.9, '']]) for (const va of [completa(fija.map((x, i) => x || i === l.length - 1)), completa(fija)]) { const x = arma(va, tags); if (x.length >= 40 && x.length <= t.length * tope) return x; }
  return null;
}
/**
 * El dueño vio estas publicaciones y pidió un cambio: se corrigen ellas, no se escriben otras de otro tema (en el ensayo del 30-dic-2026 pidió
 * "más corto" y le llegó una publicación distinta). solo: lo que pidió es del texto que va debajo del video; las frases y la voz no se tocan.
 * → una por cada una, en su orden: { ...publicación, mismoVideo, igual? } o null si no quedó
 */
export async function retocar(ps, m, pide, { pedir = pedirJSON, solo = false, ahora = new Date(), log = () => {}, rechazo = '' } = {}) {
  const l = listaDe((await redactando(pedir, log)({ system: sistemaDe(m), schema: esquemaDe(m), max_tokens: 9000, timeoutMs: 240000,
    contenido: `DATOS DEL NEGOCIO\n${textoMaterial(m)}\n\nEl dueño ya vio estas publicaciones y pidió un cambio. Regrésalas en el mismo orden, con el mismo ángulo, tema, fuente.cita, fotos y número de escenas, aplicando SOLO lo que pidió y dejando todo lo demás palabra por palabra. Es la misma publicación corregida, no otra. ${solo ? 'Lo que pidió es del texto que va debajo del video: copia igual las frases en pantalla, la voz y el cierre.' : 'Si lo que pidió no toca las frases en pantalla, la voz o el cierre, cópialos igual.'} No agregues datos. Si pide más corto, que se note: cerca de 100 letras.\n\nLO QUE PIDIÓ\n${pide.map((x) => `- ${x}`).join('\n')}${rechazo ? `\n\nEL INTENTO ANTERIOR NO PASÓ, no lo repitas: ${rechazo}` : ''}\n\n${ps.map((p, i) => `${enTexto(p, i)}\nfuente.cita: ${p.fuente?.cita || ''}`).join('\n\n')}` })).data, 'publicaciones');
  const fotos = (p) => listaDe(p, 'escenas').map((e) => String(e.foto ?? '').replace(/\D/g, '')).join(), igual = (a, b) => String(a || '').replace(/\*/g, '').trim() === String(b || '').replace(/\*/g, '').trim();
  // Por lo que es, no por su lugar en la lista: si se salta una, el texto de una quedaría con el video de otra. Cada respuesta es de una sola.
  const quedan = new Set(l), igualA = [(x, de) => norm(x?.tema) === norm(de.tema) && x?.angulo === de.angulo && fotos(x) === fotos(de), (x, de) => norm(x?.tema) === norm(de.tema) && ps.filter((q) => norm(q.tema) === norm(de.tema)).length === 1, (x, de, k) => l.length === ps.length && l[k] === x && fotos(x) === fotos(de)], suyas = ps.map(() => null);
  for (const es of igualA) ps.forEach((de, k) => { if (suyas[k]) return; const x = [...quedan].find((y) => y && es(y, de, k)); if (x) { suyas[k] = x; quedan.delete(x); } });
  // En las de texto animado, lo que pidió puede ser de su cifra o de su lista.
  const mismos = (a, b) => igual(a.cifra, b.cifra) && igual((a.items || []).join('|'), (b.items || []).join('|')), conLoSuyo = (de, e, y) => { if (de.ruta !== 'graficos') return { ...e, pantalla: y.pantalla, voz: y.voz }; const { cifra: _c, items: _i, ...b } = e; return { ...b, pantalla: y.pantalla, voz: y.voz, ...(y.cifra ? { cifra: y.cifra } : {}), ...(y.items?.length ? { items: y.items } : {}) }; };
  const nuevasFallas = (de, p, corta) => { const tenia = new Set(noPasa(de, m, { ahora, fijo: true })); return noPasa(p, m, { ahora, fijo: true }).filter((t) => !tenia.has(t) && !(corta && p.texto.length >= 25 && /debe tener de \d+ a \d+ letras/.test(t))); };
  // No pasó: se intenta una vez más diciéndole por qué; si solo la quería más corta, la acorta el código, que no inventa nada.
  const otra = async (de, motivo) => {
    log(`retoque de "${de.tema}": ${motivo}`);
    const g = rechazo ? null : (await retocar([de], m, pide, { pedir, solo, ahora, log, rechazo: motivo }).catch(() => [null]))[0];
    if (g || rechazo) return g;
    const texto = solo && soloMasCorto(pide) ? acortar(de.texto, { cita: de.fuente?.cita, hashtags: pide.some((t) => SIN_HASHTAGS.test(norm(t))) ? 0 : 2 }) : null;
    // Una promoción sin sus días o su horario no sale: se revisa igual que lo que escribe la IA.
    if (!texto || nuevasFallas(de, { ...de, texto }, true).length) return null;
    log(`retoque de "${de.tema}": se acortó quitando frases`);
    return { ...de, texto, mismoVideo: true };
  };
  return Promise.all(ps.map(async (de, i) => {
    const suyo = suyas[i];
    if (!suyo) return otra(de, 'no regresó esa publicación');
    const x = limpiar(suyo, de.ruta && m.ruta ? { ...m, ruta: de.ruta } : m);
    if (!solo && (de.ruta === 'graficos' ? x.escenas.length !== de.escenas.length : fotos(x) !== fotos(de))) { log(`retoque de "${de.tema}": cambió sus escenas`); return null; }
    const escenas = de.escenas.map((e, k) => (solo || (igual(e.pantalla, x.escenas[k].pantalla) && igual(e.voz, x.escenas[k].voz) && (de.ruta !== 'graficos' || mismos(e, x.escenas[k]))) ? e : conLoSuyo(de, e, x.escenas[k]))), cta = solo || ['titulo', 'accion', 'voz'].every((k) => igual(de.cta[k], x.cta[k])) ? de.cta : x.cta;
    const p = { ...de, escenas, cta, texto: igual(x.texto, limpiar(de, m).texto) ? de.texto : x.texto, mismoVideo: cta === de.cta && escenas.every((e, k) => e === de.escenas[k]) };
    // El dueño puede quererla más corta de lo que escribimos nosotros.
    const corta = pide.some(pideCorta);
    // No le tocaba (pidió "sin emojis" y esta no tiene): se queda como estaba. A "más corto" siempre le toca. Si es la que está viendo, generar.js la pide otra vez.
    if (textosDe(p).join() === textosDe(de).join()) { if (!corta) return { ...de, mismoVideo: true, igual: true }; return otra(de, 'no quedó más corta'); }
    const mal = nuevasFallas(de, p, corta);
    if (corta && pide.length === 1 && textosDe(p).join('').length >= textosDe(de).join('').length) mal.push('no quedó más corta');
    if (!mal.length) { const ver = () => inventos([p], m, { pedir }).catch(() => [null]), [inv] = [(await ver())[0] || (await ver())[0]], antes = norm(textosDe(de).join(' ')); if (!inv) mal.push('no se pudo comprobar'); else mal.push(...inv.filter((t) => !antes.includes(norm(t))).map((t) => `inventa "${t}"`)); }
    return mal.length ? otra(de, mal.join('; ')) : p;
  }));
}

/** La misma publicación con lo corregido, y nada más: el tema, el ángulo, su fuente y sus fotos no se mueven aunque la IA los cambie. toca: { escenas: [i], cta, todo } (revisor.js, queToca) */
export function juntar(de, x, toca = { todo: true }) {
  const nueva = (e, i) => { const y = x.escenas?.[i]; if (!y || !(toca.todo || toca.escenas?.includes(i))) return e; const { cifra: _c, items: _i, ...base } = e; return { ...base, pantalla: y.pantalla || e.pantalla, voz: y.voz || e.voz, ...(y.cifra ? { cifra: y.cifra } : {}), ...(y.items?.length ? { items: y.items } : {}) }; };
  return { ...de, escenas: de.escenas.map(nueva), cta: (toca.todo || toca.cta) && x.cta?.titulo ? x.cta : de.cta, texto: toca.todo && !de.fijo && !de.queda && x.texto ? x.texto : de.texto };
}
/**
 * No pasó una revisión: se corrige la misma publicación, diciéndole por qué, y solo en las partes que se dicen (31-dic-2026: "si falla la voz, el guion no estaba mal").
 * Lo nuevo pasa por las mismas revisiones que todo lo demás. pedido: lo que pidió el equipo, si lo pidió. → la publicación corregida, o null si no quedó
 */
export async function corregir(p, m, { motivos = [], toca = { todo: true }, pedido = '', pedir = pedirJSON, log = () => {}, ahora = new Date(), parar = null } = {}) {
  if (m.ruta && p.ruta && m.ruta !== p.ruta) m = { ...m, ruta: p.ruta }; // con sus fotos nuevas el mes cambió de ruta: esta sigue en la suya, con sus cifras y sus listas
  const partes = toca.todo ? ['lo que haga falta de las escenas, el cierre y el texto'] : [...(toca.escenas || []).map((i) => `la escena ${i + 1} (pantalla y voz)`), ...(toca.cta ? ['el cierre'] : [])], tenia = new Set(noPasa(p, m, { ahora, fijo: true })), antes = norm(textosDe(p).join(' '));
  const foto = (e) => { const f = m.fotos.find((x) => String(x.id) === String(e.foto)); return f && (f.nombre || f.que) ? `${f.nombre ? `${f.nombre}. ` : ''}${f.que || ''}` : 'sin descripción'; };
  let rechazo = '';
  for (let i = 0; i < 2; i++) {
    if (parar?.()) return null;
    const l = listaDe((await redactando(pedir, log)({ system: sistemaDe(m), schema: esquemaDe(m), max_tokens: 9000, timeoutMs: 240000,
      contenido: `DATOS DEL NEGOCIO\n${textoMaterial(m)}\n\nEsta publicación no pasó la revisión. Corrígela: es la MISMA idea, con el mismo ángulo, tema, fuente.cita, fotos y número de escenas. Cambia solo ${partes.join(' y ')}; todo lo demás cópialo palabra por palabra. No escribas otra publicación ni agregues datos.\n\nPOR QUÉ NO PASÓ\n${motivos.map((x) => `- ${x}`).join('\n')}${pedido ? `\n\nLO QUE HABÍA PEDIDO EL EQUIPO, se sigue respetando\n${pedido}` : ''}${rechazo ? `\n\nTU CORRECCIÓN ANTERIOR TAMPOCO PASÓ, no la repitas: ${rechazo}` : ''}\n\n${p.ruta === 'graficos' ? (p.detalle ? `SU FOTO, detrás de la escena 1 o de la 2. Lo que nombren esas dos es lo que ella enseña, o no nombran nada que se venda\n${foto(p.escenas[0])}\n\n` : '') : `QUÉ SE VE EN LA FOTO DE CADA ESCENA. Lo que nombres en una escena tiene que verse en la suya\n${p.escenas.map((e, k) => `Escena ${k + 1}: ${foto(e)}`).join('\n')}\n\n`}${enTexto(p, 0)}\nfuente.cita: ${p.fuente?.cita || ''}` })).data, 'publicaciones');
    const g = l[0] ? juntar(p, limpiar(l[0], m), toca) : null;
    if (!g) { rechazo = 'no la regresaste'; continue; }
    if (textosDe(g).join('|') === textosDe(p).join('|')) { rechazo = 'quedó igual que antes'; continue; }
    const mal = noPasa(g, m, { ahora, fijo: true }).filter((t) => !tenia.has(t));
    if (!mal.length) { const ver = () => inventos([g], m, { pedir }).catch(() => [null]), inv = (await ver())[0] || (await ver())[0]; if (!inv) mal.push('no se pudo comprobar'); else mal.push(...inv.filter((t) => !antes.includes(norm(t))).map((t) => `inventa "${t}"`)); }
    if (!mal.length) return g;
    rechazo = mal.join('; '); log(`corrección de "${p.tema}": ${rechazo}`);
  }
  return null;
}

/**
 * `ideas` (ideas.js): la fila de ideas ya calificadas; mientras haya, cada tanda escribe las que le tocan en lugar de escoger ángulo.
 * cerca: qué fotos llevan las de al lado, cuando se escribe otra vez una de en medio.
 * Pide `cuantas` publicaciones (con `pesos`, más de los ángulos que mejor le han funcionado: aprender.js) y se queda con las que pasan la revisión del código y la de los hechos. Dos tandas a la vez, con ángulos distintos.
 */
export async function escribir(m, { cuantas = 30, previas = [], pedir = pedirJSON, ahora = new Date(), log = () => {}, nota = '', texto = '', formato = '', vueltas: tope = 0, comprueba = comprobar, alGuardar = null, ideas = null, angulos: solo = null, encargo = '', pesos = null, rechazadas = [], parar = null, suyas = null, cerca = null } = {}) {
  const buenas = [], uso = new Map(), rechazos = [];
  const contar = (p) => p.escenas.forEach((e) => uso.set(String(e.foto), (uso.get(String(e.foto)) || 0) + 1));
  previas.forEach(contar);
  // Con el estudio de su giro (mes/estudio) se agregan sus fórmulas a lo que se pide. Sin él, se pide exactamente lo de siempre.
  // Una idea para fecha especial (o para una promoción confirmada) va sola: es la forma de esa única publicación.
  const idea = m.fecha_local ? m.fecha_local.idea : m.idea, formulas = idea ? [] : m.formulas || [];
  if (formulas.length && !solo) pedir = conFormulas(pedir, formulas, () => [...previas, ...buenas]);
  const mat = textoMaterial(m), claves = (m.fecha_local ? ['fecha_local'] : solo || Object.keys(angulosDe(m)).filter((a) => a !== 'precio' && !(a === 'promocion' && m.ofertas))).filter((a) => (solo || !m.primeras || !DE_AVISO.has(a)) && (m.horarios || a !== 'horario') && (m.resenas.length || a !== 'resena') && (solo || m.publicaciones.length || !['promocion', 'evento'].includes(a)));
  // Con buenas fotos, a cada publicación se le dan las suyas antes de escribirla (ruta.js); las que no salen se le dan a la siguiente. suyas: ya vienen repartidas (fotos que llegaron después).
  // Con pocas, una sola para cada una.
  const una = m.ruta === 'graficos', deQue = una && (encargo || m.fecha_local) ? queEnsenan(m.fotos, `${encargo} ${(m.ofertas || []).map((x) => x.texto).join(' ')}`) : [];
  const porDar = suyas ? suyas.map((x) => x.map(String).slice(0, una ? 1 : x.length)) : ideas || texto ? null : una ? (unaSola(m.fotos) ? null : repartirUna(m.fotos, cuantas, { ya: previas, cerca, van: deQue })) : m.ruta === 'fotos' ? repartirFotos(m.fotos, cuantas, { ya: previas, primera: Boolean(m.primeras) }) : null;
  const carriles = cuantas >= 12 ? [claves.filter((_, i) => i % 2 === 0), claves.filter((_, i) => i % 2)] : [claves];
  const vueltas = tope || Math.ceil(cuantas / 3 / carriles.length) + 6;
  const carril = async (angulos) => {
    for (let vuelta = 0; buenas.length < cuantas && vuelta < vueltas; vuelta++) {
      if (parar?.()) break; // el tope de gasto se mira en cada vuelta: una sola publicación llegó a pedir ocho y lo pasó por 13 centavos
      const toca = ideas?.tomar(cuantas - buenas.length);
      if (toca && !toca.length) break; // las que faltan las está escribiendo el otro carril
      const n = Math.min(4, cuantas - buenas.length), dadas = porDar && !toca ? porDar.splice(0, n) : [], ya = [...previas, ...buenas], antes = rechazos.length, salen = [], abiertos = angulos.filter((a) => solo || a !== 'etiqueta' || ya.filter((p) => p.angulo === 'etiqueta').length < POR_ETIQUETA);
      const porAngulo = pesos ? angulosConPeso(pesos, abiertos, ya, Math.round(((previas.length + cuantas) * angulos.length) / claves.length), angulosDe(m)) : abiertos.map((a) => `${a} (${ya.filter((p) => p.angulo === a).length}): ${angulosDe(m)[a]}`).join('\n');
      const contenido = `DATOS DEL NEGOCIO\n${mat}${m.horarios ? '' : '\nHorario: sus datos no coinciden, NO menciones días ni horas de apertura.'}\n\nFOTOS (prefiere las menos usadas, sobre todo en la primera escena)\n${fotosTexto(m, uso, ya)}\n\n${dadas.length && una ? `CUÁL ES LA FOTO DE CADA UNA, en ese orden\n${dadas.map((l, i) => `Publicación ${i + 1}: foto ${l[0]}`).join('\n')}\n\n` : dadas.length ? `CON QUÉ FOTOS VA CADA UNA. Escribe cada escena para su foto, en ese orden o en el que mejor cuente la idea\n${dadas.map((l, i) => `Publicación ${i + 1}: fotos ${l.join(', ')}`).join('\n')}\n\n` : ''}${toca ? '' : `ÁNGULOS (entre paréntesis, ${pesos ? 'cuántas llevamos de cuántas conviene, según lo que mejor le ha funcionado; empieza por los primeros, siempre que los datos los respalden' : 'cuántas llevamos; prefiere los que llevan menos y que los datos respalden'})\n${porAngulo}\n\n`}`
        + `${toca ? '' : guiaResenas(m, ya)}YA ESCRITAS (no las repitas)\n${ya.map((p) => `- ${p.angulo} | ${p.tema} | ${p.escenas[0].pantalla} | ${p.escenas[0].voz} | cierra: ${p.cta?.titulo || ''}`).join('\n') || 'ninguna'}\n\n${noPasaron([...rechazadas, ...rechazos])}${toca || encargo || solo || formato ? '' : tocaFavorita(m.tono, ya, previas.length + cuantas)}${encargo ? `DE QUÉ ES ESTA PUBLICACIÓN\n${encargo}\n\n` : ''}${m.fecha_local?.aviso ? `OJO CON ESTA FECHA\n${m.fecha_local.aviso}\n\n` : ''}${idea ? `${textoIdea(idea, { oferta: !m.fecha_local })}\n\n` : ''}${nota ? `QUÉ ESTABA MAL EN LA ANTERIOR (lo dijo el equipo; corrígelo sin inventar datos)\n${nota}\n\n` : ''}${texto ? `SOLO CAMBIA EL VIDEO. El texto de esta publicación se queda como está; las escenas, la voz y el cierre hablan de lo mismo que él, sin contradecirlo, con otras fotos u otro arranque\n${texto}\n\n` : ''}${formato ? `FORMATO DE ESTA PUBLICACIÓN. Es una forma de contar que la gente ya reconoce: respeta su gancho y el orden de sus escenas. De ahí sale solo la forma; todo lo que se afirme sale de los DATOS DEL NEGOCIO, y si un dato no alcanza se cambia por una situación o una pregunta. No digas que es una tendencia\n${formato}\n\n` : ''}${rechazos.length ? `ERRORES DE LA TANDA ANTERIOR, no los repitas\n${rechazos.slice(-8).join('\n')}\n\n` : ''}${toca ? ideas.encargo(toca) : `Escribe ${n} publicaciones nuevas.`}`;
      const l = await pedirLista(redactando(pedir, log), 'publicaciones', { system: sistemaDe(m), contenido, schema: toca ? ideas.esquema(esquemaDe(m)) : esquemaDe(m), max_tokens: 9000, timeoutMs: 240000 });
      const pasan = [];
      for (const [i, x] of l.slice(0, 8).entries()) {
        const suya = una && dadas.length ? dadas.flat().find((id) => id === String(x.escenas?.[0]?.foto ?? '').replace(/\D/g, '')) || dadas[i]?.[0] : null; if (suya) { x.escenas = listaDe(x, 'escenas').map((e) => ({ ...e, foto: suya })); x.detalle = true; }
        const p = toca ? ideas.ligar(limpiar(x, m), x.idea, toca) : limpiar(x, m), van = [...previas, ...buenas, ...pasan], mal = [...noPasa(p, m, { previas: van, ahora, fijo: Boolean(texto) }), ...(vuelta < 2 && !texto ? [...yaAbre(p, van, m), ...conLaMejor(p, van, m)] : []), ...revisarTono(p, m.tono), ...(ideas?.revisar(p, van) || [])];
        if (mal.length) { rechazos.push(`${p.tema}: ${mal.join('; ')}`); log(`no pasa "${p.tema}": ${mal.join('; ')}`); } else pasan.push(p);
      }
      if (formulas.length && !solo) anotarFormulas(pasan, l, formulas, [...previas, ...buenas]);
      const c = await comprueba(pasan, m, { pedir, previas: [...previas, ...buenas], ahora });
      for (const t of c.rechazos) { rechazos.push(t); log(`no pasa ${t}`); }
      // El otro carril pudo haber guardado algo parecido mientras tanto.
      for (const b of c.buenas) {
        const p = toca && !b.idea ? ideas.ligar(b, null, toca) : b, van = [...previas, ...buenas];
        if (buenas.length < cuantas && !noPasa(p, m, { previas: van, ahora, fijo: Boolean(texto) }).length && !ideas?.revisar(p, van).length) { buenas.push(p); salen.push(p); contar(p); }
      }
      // Las que no salieron: sus fotos se quedan para la siguiente vuelta.
      if (dadas.length) { const usadas = salen.map((p) => p.escenas.map((e) => String(e.foto))), van = [...dadas]; for (const u of usadas) { const i = van.reduce((b, l, k) => (l.filter((x) => u.includes(x)).length > (b < 0 ? 0 : van[b].filter((x) => u.includes(x)).length) ? k : b), -1); if (i >= 0) van.splice(i, 1); } porDar.unshift(...van.slice(0, Math.max(0, dadas.length - salen.length))); }
      if (toca) ideas.cerrar(toca, salen, rechazos.slice(antes), [...previas, ...buenas]);
      if (alGuardar && c.buenas.length) await alGuardar([...buenas]);
      log(`guiones ${buenas.length}/${cuantas} (de ${l.length} pasaron ${pasan.length} la revisión y ${c.buenas.length} los hechos)`);
    }
  };
  await Promise.all(carriles.map(carril));
  if (idea) for (const p of buenas) p.formula = idea.id;
  return { publicaciones: buenas, rechazos };
}

/** Orden del mes: nunca dos seguidas con el mismo ángulo si se puede, y la primera foto cambia. */
export function ordenar(ps) {
  const quedan = [...ps], out = [];
  while (quedan.length) {
    const u = out.at(-1), i = quedan.findIndex((p) => !u || (p.angulo !== u.angulo && p.escenas[0].foto !== u.escenas[0].foto));
    out.push(quedan.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return out;
}
