// El revisor de las publicaciones (28-dic-2026, Sebastián: "Todos los contenidos de todas las publicaciones, claro, tienen que tener un
// revisor"). Es otro que el que escribe: otro modelo, otras instrucciones y criterios escritos aquí. Revisa dos veces, el guion antes de
// hacer su video y la pieza terminada, contra el objetivo de esa publicación, y puede rechazarla. Lo que no aprueba se arregla en la parte que
// falló, con la misma idea (arreglo.js, 31-dic-2026), hasta un límite; si no llega a pasar, no sale. Lo que no se pudo revisar tampoco se da por bueno: espera.
// Los datos inventados los ve antes guion.js (revisar, inventos) y la foto contra las palabras pantallas.js; después de este sigue la
// revisión de la operadora, igual que siempre.
import fs from 'node:fs/promises';
import { pedirJSON } from '../entrevista/claude.js';
import { listaDe } from './guion.js';
import { escenaDe, fallasDe, parteDe, principal } from './arreglo.js';
import { conFotoDe, leeEn } from './plantillas.js';

/** Con cuántos rechazos se deja de intentar: del guion (el primero y los que se escriben después) y de la pieza terminada. */
export const TOPE_GUION = 3, TOPE_PIEZA = 3;
/** Así empieza el error de un mes que espera al revisor (index.js lo retoma a los 10 minutos, sin gastarle intentos). */
export const SIN_REVISOR = 'revisor sin respuesta';

const DUDA = 'Que quien tiene esta duda la vea contestada y se anime a ir o a escribir', IR = 'Que quien la vea sepa por qué le conviene ir o escribir, y cuándo o para quién es', LUGAR = 'Que quien la vea se imagine ahí y quiera conocer el lugar', ELIGE = 'Que quien la vea escoja un lado y lo diga, o se le antoje probar los dos';
const ANTOJO = (s) => (s ? 'Que quien la vea quiera hacerse algo así con ellos' : 'Que a quien la vea se le antoje lo que ofrece este negocio y quiera ir, pedirlo o preguntar');
const CONTESTA = 'Que quien la vea se reconozca o le dé risa, y conteste, etiquete a alguien o se la mande';
/** Qué debe lograr cada ángulo de guion.js en quien la ve. */
const OBJETIVOS = {
  producto: ANTOJO, antojo: ANTOJO, detalle: ANTOJO, lista: ANTOJO, comparacion: ELIGE,
  promocion: IR, precio: IR, evento: IR, ocasion: IR, para_quien: IR, diferenciador: IR,
  resena: 'Que quien no conoce el negocio confíe en él por lo que dijo un cliente', confianza: 'Que quien no conoce el negocio confíe en él por todos los que ya fueron',
  pregunta_frecuente: DUDA, guia: DUDA, servicio: DUDA, horario: DUDA, ubicacion: DUDA, etiqueta: CONTESTA, pregunta: CONTESTA, reto: CONTESTA, ambiente: LUGAR, historia: 'Que quien la vea conozca a quienes están detrás y les tome cariño',
  fecha_local: 'Que quien va a vivir esa fecha piense en este negocio',
};
/** El objetivo de una publicación, escrito: qué debe lograr en quien la ve. Contra él se revisa. */
export const objetivoDe = (p, m = {}) => { const o = OBJETIVOS[p.angulo] || ANTOJO; return `${typeof o === 'function' ? o(m.belleza) : o}. Tema: ${p.tema}`; };

export const CRITERIOS_GUION = {
  obvia: 'Le dice algo a quien ya sabe qué tipo de negocio es. Una situación en la que se reconoce, una broma, una pregunta que divide opiniones, lo que dijo un cliente o un consejo que sirve pasan, aunque el producto sea común. No pasa si lo central es algo que se da por hecho en cualquier negocio como ese (que vende lo que vende, que se puede pedir y llevar, que se puede quedar ahí, que el vaso trae tapa, cuántas reseñas tiene, dónde está), si solo lee la lista de lo que vende, o si promete algo que no sabías y lo que da es eso.',
  objetivo: 'Cumple su OBJETIVO. No pasa si al terminar la persona se queda con otra cosa: promete contestar una duda y no la contesta (mandar a escribir para saberlo no es contestarla), o habla de algo que no tiene que ver con su tema.',
  gancho: 'La primera pantalla da un motivo para seguir viendo. Una pregunta, una situación conocida, una broma, un dato, un número, una opinión o algo a medio decir ya son un motivo. No pasa si es un saludo ("Bienvenidos a…"), solo el nombre del negocio o un lema que serviría para cualquiera ("Calidad y servicio").',
  una_idea: 'Las escenas van juntas. Una lista, una comparación, un recorrido por varios platillos o una historia con varios momentos SÍ son una sola idea. No pasa si una escena es de otro asunto (una vacante de trabajo a media publicación de comida) o contradice a otra.',
  se_entiende: 'Se entiende, en español de México como habla la gente ("pal postre", "cáele", "tantito" están bien). No pasa si una frase está cortada, no tiene sentido, tiene faltas de ortografía, está mal concordada o armada como nadie la diría ("¿Cuánto me tarda?") o es de folleto ("experiencia única donde la calidad y el servicio se fusionan").',
  concreta: 'Vista completa (pantallas, voz y texto), dice al menos una cosa de este negocio o de su giro. No pasa si no hay ninguna, ni si presume algo sin saber qué es y solo describe la foto ("una bola blanca con polvo claro", "tiras doradas"): el dueño sabe cómo se llama lo que vende. Tampoco pasa si lo único que cuenta es cómo son los muebles, el piso o las paredes.',
  cierre: 'El cierre invita a algo que se puede hacer: ir, escribir, pedir, preguntar, comentar, contestar, etiquetar o compartir. No pasa si no invita a nada, si invita a algo que no tiene nada que ver, o si su título, leído solo, se entiende como otra cosa ("Ven con tu mesa"). Tampoco si el título pide hacer una cosa y la voz otra que no tiene que ver (uno que etiqueten a alguien y otra que vayan el sábado). Una pregunta con una invitación sí van juntas.',
  cuida: 'No hace quedar mal al negocio: no insulta ni humilla a sus clientes, no asusta, no habla mal de nadie y no promete resultados. Las bromas de amigos (el que quita la cebolla, el que toma fotos) están bien.',
};
/** Se pregunta aparte, sin enseñar la pantalla ni el texto: quien los ve completa solo lo que falta (30-dic-2026: 11 de 30 daban por leído lo que estaba en pantalla). */
export const CRITERIO_VOZ = { voz_sola: 'La voz sola se entiende. Quien la oye sabe de quién o de qué se habla desde la primera frase y ninguna frase depende de algo que solo se ve. No pasa si contesta una pregunta que no se oyó ("Sí, y son seis servicios"), si dice "ella", "ese día", "esa que tienes" o "la mandas" sin haber dicho quién, qué día o qué cosa, si una frase es un pedazo suelto ("De la tarde. Es el día que cerramos más temprano") o si cuenta algo sin decir qué ("Los nombres se parecen"). No importa si es corta, si es una broma o si deja con ganas de saber más.' };
/** Solo si ya hay otras escritas en el mes. */
export const CRITERIO_DISTINTA = { distinta: 'No es la misma idea que otra de las OTRAS PUBLICACIONES DEL MES. No pasa si quien ya vio una de ellas sentiría que esta es la misma dicha con otras palabras: el mismo dato, el mismo servicio, la misma situación, lo mismo que dijo el mismo cliente o la misma invitación como centro. Hablar del mismo producto u horario para contar otra cosa sí pasa.' };
/** Solo en los negocios del anuncio (ruta.js): de cada 22 videos, 9 fallaban porque la foto no enseñaba lo que se decía, y se notaba hasta verlo hecho. */
export const CRITERIO_FOTO = { foto_escena: 'Lo que cada escena nombra es lo que enseña SU foto. No pasa si una escena nombra, en pantalla o en la voz, un platillo, bebida, producto o servicio concreto y la foto de esa escena es de otro, o si dice que se ve algo (mucha luz, lleno de gente) y su foto enseña lo contrario. Las preguntas, invitaciones, bromas, horarios, ingredientes de lo que se ve y las escenas que dicen "solo texto" no cuentan.' };
/** Solo si el dueño ya vio alguna y pidió algo. */
export const CRITERIO_PEDIDO = { pedido: 'Respeta LO QUE PIDIÓ EL DUEÑO. No pasa si hace justo lo que pidió quitar o cambiar. Lo que no se puede ver en un guion (la voz, la música, los colores) o no viene al caso en esta publicación, no cuenta.' };
export const CRITERIOS_PIEZA = {
  objetivo: 'Es el video de esta publicación: las palabras grandes que se leen en los cuadros son las de PALABRAS GRANDES EN PANTALLA y lo que se oye es su GUION DE LA VOZ. No pasa si son de otra publicación. Sus frases ya se aprobaron: no las juzgues.',
  gancho: 'El primer cuadro llama la atención y se entiende sin sonido.',
  foto: 'Lo que se ve va con lo que se dice: ningún cuadro nombra un platillo, producto o servicio concreto mientras muestra claramente otro. Las preguntas, invitaciones, bromas y horarios no tienen que verse en la foto.',
  legible: 'Las palabras grandes de la pantalla se leen completas: no están cortadas por la orilla, encimadas ni del color del fondo.',
  imagen: 'Las fotos se ven bien: ninguna rota, en blanco, tapada por un recuadro negro, deformada o tan borrosa que no se sepa qué es, ni con el logo o el nombre de otro negocio al centro.',
  voz: 'Lo que se oye dice lo mismo que el guion, completo y sin frases a medias. Que cambie un signo, un número escrito con letra o un nombre propio mal transcrito no es falla.',
  cara: 'Ni las palabras grandes ni el nombre o el logo del negocio tapan los ojos, la nariz o la boca de una persona. Si caen sobre el pelo, la ropa o el fondo, pasa. Los subtítulos de abajo no cuentan.',
  cierre: 'El último cuadro muestra las palabras del cierre. No juzgues cuáles son.',
  publicable: 'No se ve nada que haga quedar mal al negocio: algo sucio o desagradable, otra marca, una persona en una situación penosa.',
};
/** Lo que falla de las palabras o de la foto y no de cómo se armó el video: en un guion que escribió una persona, de eso solo se avisa. */
const DE_GUION = new Set(['objetivo', 'gancho', 'foto', 'cierre', 'publicable']);
export const deGuion = (f) => DE_GUION.has(f.criterio);

const enLista = (c) => Object.entries(c).map(([k, t]) => `- ${k}: ${t}`).join('\n');
const PAPEL = 'Eres el revisor de las publicaciones de un negocio. Tú no las escribiste. Decides si cada una sale o se hace otra vez, y nadie más la corrige después de ti.';
const COMO = `Contesta un renglón por CADA criterio, con su clave:
- cumple: true o false. Casi todas las publicaciones que te llegan están bien. Es false solo si el dueño, al verla, diría "así no la publiques". Que podría ser mejor, que tú la harías distinta o que le falta algo no es una falla: ahí es true.
- cita: si no cumple, las palabras exactas que fallan, copiadas de la publicación.
- falla: si no cumple, qué está mal y qué haría falta, en una frase corta.`;
const esquema = (c, cuadros = 0) => ({ type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['criterio', 'cumple'], properties: { criterio: { type: 'string', enum: Object.keys(c) }, cumple: { type: 'boolean' }, cita: { type: 'string' }, falla: { type: 'string' }, ...(cuadros ? { cuadro: { type: 'number', description: `Si no cumple y se ve en un cuadro: cuál, de 1 a ${cuadros}` } } : {}) } } } } });
const SEGUNDA = 'Otro revisor encontró estas fallas en una publicación y suele exagerar: marca bromas, listas y frases coloquiales que están bien. Tú decides. Lee la publicación completa, como la vería un cliente, y revisa cada falla contra lo que de verdad dice y muestra.\n- cierta: true solo si la falla está ahí y es tan clara que el dueño diría "así no la publiques". false si no está, si es cuestión de gustos, si solo podría ser mejor o si dudas. La falla "obvia" no es cuestión de gustos: es cierta si lo central es algo que cualquiera da por hecho de un negocio así.\n- lee: lo que de verdad dice o se ve en ese lugar, copiado letra por letra.';
const NO_SON = 'Los subtítulos salen de dos o tres palabras a la vez, así que una frase incompleta abajo es normal. Un cuadro a media transición, una palabra a medio aparecer y los bordes propios de un estilo (marco, polaroid, franjas de cine) tampoco son fallas.';
/** La segunda lectura del guion la hace un modelo que razona más; es la que decide. Si no está, sigue el de siempre. */
const DECIDE = () => process.env.MES_MODELO_REVISA || 'qwen4-max';
const ESQ_SEGUNDA = { type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['numero', 'lee', 'cierta'], properties: { numero: { type: 'number' }, lee: { type: 'string' }, cierta: { type: 'boolean' } } } } } };

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const no = (x) => x === false || x === 'false', si = (x) => x === true || x === 'true';

const campoDe = (t, campo) => (t.match(new RegExp(`"${campo}"\\s*:\\s*"([\\s\\S]*?)"?\\s*(?:,\\s*"(?:criterio|cumple|cita|falla|cuadro|numero|lee|cierta)"\\s*:|\\}|$)`)) || [])[1]?.replace(/\\?"/g, '"').trim();
/**
 * Su respuesta llegó como texto que no se puede leer entero (unas comillas dentro de la cita, o cortada al final): se rescata renglón por renglón. Solo cuenta el que trae su clave y,
 * pegado, un solo valor; si algo está en otro orden o se contradice, no se adivina: se le pregunta otra vez.
 */
function rescatar(t, claves) {
  const [antes, ...trozos] = String(t).split(/(?="criterio"\s*:)/), por = new Map();
  if (/"cumple"/.test(antes) || !/^\s*[{[]/.test(antes)) return [];
  for (const x of trozos) {
    const k = x.match(/^"criterio"\s*:\s*"([^"]*)/)?.[1], repetido = por.has(k); if (repetido) por.set(k, null);
    const v = x.match(/^"criterio"\s*:\s*"([^"]*)"\s*,\s*"cumple"\s*:\s*(?:"(true|false)"|(true|false))\s*[,}]/), cuadro = x.match(/"cuadro"\s*:\s*(\d+)/);
    if (repetido || !v || !claves.includes(k)) continue;
    if (x.split('"cumple"').length > 2) { por.set(k, null); continue; }
    por.set(k, { criterio: k, cumple: (v[2] || v[3]) === 'true', cita: campoDe(x, 'cita') || '', falla: campoDe(x, 'falla') || '', ...(cuadro ? { cuadro: Number(cuadro[1]) } : {}) });
  }
  return [...por.values()].filter(Boolean);
}
const conClave = (x) => x && typeof x === 'object' && (si(x.cumple) || no(x.cumple));
/**
 * Los renglones que contestó. Cuando se le pregunta un solo criterio, el modelo a veces manda el renglón suelto, sin su lista, o solo la clave con su valor:
 * eso también es una respuesta (2-ene-2027: con un café se tomó por silencio y todo esperó diez minutos, dos veces). → [{ criterio, cumple, … }]
 */
export function renglones(data, claves) {
  if (typeof data?._texto === 'string') { let j = null; try { j = JSON.parse(data._texto); } catch { return rescatar(data._texto.slice(0, 20000), claves); } return j && typeof j === 'object' && !('_texto' in j) ? renglones(j, claves) : []; }
  const todos = listaDe(data, 'revision'), l = todos.filter(conClave), d = [].concat(data?.revision ?? data ?? [])[0], unica = claves.length === 1 ? claves[0] : null;
  const van = l.length ? l : conClave(d) ? [d] : d && typeof d === 'object' ? claves.filter((k) => conClave(d[k]) || si(d[k]) || no(d[k])).map((k) => (conClave(d[k]) ? { ...d[k], criterio: k } : { criterio: k, cumple: d[k] })) : [];
  return unica && van.length === 1 && todos.length < 2 ? [{ ...van[0], criterio: unica }] : van;
}
/** Pregunta criterio por criterio. Un criterio sin contestar es una revisión a medias: se pide otra vez lo que falte, y si a la tercera sigue así no hay veredicto. → [{ criterio, cita, falla }] | null */
async function juzgar(criterios, o, { pedir, log, cuadros = 0 }) {
  const por = new Map();
  for (let i = 0; i < 3; i++) {
    const r = await pedir({ ...o, schema: esquema(criterios, cuadros) }).catch((e) => { log(`revisor: ${e.message}`); return null; });
    for (const x of renglones(r?.data, Object.keys(criterios))) { const k = String(x?.criterio || '').trim(); if (!por.has(k) && (si(x?.cumple) || no(x?.cumple))) por.set(k, x); }
    const faltan = Object.keys(criterios).filter((k) => !por.has(k));
    if (r && faltan.length) log(`revisor: no contestó ${faltan.join(', ')}: ${JSON.stringify(r.data ?? null).slice(0, 200)}`);
    if (!faltan.length)
      return Object.keys(criterios).filter((k) => no(por.get(k).cumple)).map((k) => ({ criterio: k, cita: String(por.get(k).cita || '').trim().slice(0, 200), falla: String(por.get(k).falla || criterios[k]).trim().slice(0, 240), ...(cuadros && Number(por.get(k).cuadro) >= 1 ? { cuadro: Number(por.get(k).cuadro) } : {}) }));
  }
  return null;
}
/** Una segunda lectura quita lo que el revisor vio de más. Si no contesta, las fallas se quedan. */
async function confirmar(fallas, contenido, { pedir, log, sirve = () => true, criterios = CRITERIOS_GUION, papel = '' }) {
  if (!fallas.length) return fallas;
  const lista = `FALLAS ENCONTRADAS\n${fallas.map((f, i) => `${i + 1}. ${f.criterio}: ${f.falla}${f.cita ? ` ("${f.cita}")` : ''}`).join('\n')}`;
  const texto = typeof contenido === 'string', o = { system: texto ? `${papel ? `${papel}\n` : ''}${SEGUNDA}\n\nLos criterios completos:\n${enLista(criterios)}` : `${SEGUNDA}\n${NO_SON}`, schema: ESQ_SEGUNDA, max_tokens: 1200, timeoutMs: 120000, contenido: texto ? `${contenido}\n\n${lista}` : [...contenido, { type: 'text', text: lista }] };
  const otra = () => pedir(o).catch((e) => { log(`revisor, segunda lectura: ${e.message}`); return null; });
  const r = texto ? await pedir({ ...o, chat: DECIDE(), max_tokens: 9000, timeoutMs: 200000 }).catch((e) => { log(`revisor, ${DECIDE()}: ${e.message}`); return otra(); }) : await otra();
  const l = listaDe(r?.data, 'revision');
  return fallas.filter((f, i) => { const x = l.find((y) => Number(y?.numero) === i + 1); return !x || (!no(x.cierta) && sirve(f, x)); });
}
const veredicto = (fallas) => ({ aprobada: !fallas.length, fallas, motivos: fallas.map((f) => `${f.criterio}: ${f.falla}${f.cita && !f.falla.includes(f.cita) ? ` ("${f.cita}")` : ''}`) });

const ficha = (p, m) => [`NEGOCIO: ${m.nombre} (${m.giro})${m.vegano ? '. Es vegano: lo que parece carne, queso o huevo es vegetal' : ''}`, `OBJETIVO DE ESTA PUBLICACIÓN: ${p.objetivo || objetivoDe(p, m)}`,
  p.tendencia ? `Usa a propósito un formato que la gente ya reconoce: ${p.tendencia.nombre}` : '', p.oferta ? 'Su promoción o precio ya lo confirmó el negocio' : '', p.fuente?.cita ? `De dónde sale: ${p.fuente.cita}` : ''].filter(Boolean).join('\n');
const elTexto = (p) => `TEXTO QUE ACOMPAÑA AL VIDEO${p.fijo ? ' (ya lo aprobó una persona y se queda así: no lo juzgues, solo fíjate en que el video hable de lo mismo)' : ''}\n${p.texto}`;

const SOLO_OYE = 'Vas a leer lo que dice la voz de un video corto. Tú eres alguien que solo lo oye: trae el teléfono en la bolsa y no ve la pantalla. No sabes qué se ve ni qué está escrito. Di si se entiende sola.';
/** Oye la voz sin ver nada. Lo que marca lo confirma otro modelo, también a ciegas. → [fallas] | null si no contestó */
async function oirla(p, m, { pedir, log }) {
  const contenido = `NEGOCIO QUE LO PUBLICA: ${m.nombre} (${m.giro})\n\nLO QUE SE OYE, en orden\n${[...p.escenas.map((e) => e.voz), p.cta.voz].map((v, i) => `${i + 1}. ${v}`).join('\n')}`;
  const fallas = await juzgar(CRITERIO_VOZ, { system: `${SOLO_OYE}\n\nCRITERIOS\n${enLista(CRITERIO_VOZ)}\n\n${COMO}`, contenido, max_tokens: 500, timeoutMs: 90000 }, { pedir, log });
  return fallas && confirmar(fallas, contenido, { pedir, log, criterios: CRITERIO_VOZ, papel: SOLO_OYE });
}

/**
 * Una promoción confirmada, una fecha de su ciudad o lo que pidió el dueño no se juzga de obvio.
 * Revisa el guion antes de hacer su video. `otras`: las demás publicaciones del mes, para que no diga lo mismo. → { aprobada, fallas, motivos } | null si no contestó
 */
export async function revisarGuion(p, m, { pedir = pedirJSON, log = () => {}, otras = [] } = {}) {
  const foto = new Map((m.fotos || []).map((f) => [String(f.id), f])), pedido = (m.cambios || []).filter((c) => c.escribe && c.pide), { obvia, ...deSiempre } = CRITERIOS_GUION, criterios = { ...(p.oferta || p.fecha_local || p.fijo || p.retocada ? {} : { obvia }), ...deSiempre, ...(m.ruta ? CRITERIO_FOTO : {}), ...(otras.length ? CRITERIO_DISTINTA : {}), ...(pedido.length ? CRITERIO_PEDIDO : {}) };
  const contenido = `${ficha(p, m)}\n\nVIDEO\n${p.escenas.map((e, i) => { const f = foto.get(String(e.foto)); return `Escena ${i + 1}${p.ruta === 'graficos' && i !== conFotoDe(p) ? ', solo texto' : f?.nombre || f?.que ? `, con la foto de: ${f.nombre || f.que}` : ''}\n  en pantalla: ${leeEn(e).replace(/\*/g, '')}\n  la voz dice: ${e.voz}`; }).join('\n')}\nCierre\n  en pantalla: ${p.cta.titulo}\n  botón: ${p.cta.accion}\n  la voz dice: ${p.cta.voz}\n\n${elTexto(p)}${otras.length ? `\n\nOTRAS PUBLICACIONES DEL MES (solo para comparar)\n${otras.map((x) => `- ${x.tema}: ${x.escenas.map((e) => e.voz).join(' ')}`.slice(0, 320)).join('\n')}` : ''}${pedido.length ? `\n\nLO QUE PIDIÓ EL DUEÑO\n${pedido.map((c) => `- ${String(c.pide).slice(0, 300)}`).join('\n')}` : ''}`;
  const system = `${PAPEL} Aquí revisas el guion, antes de hacer el video. Los datos ya se comprobaron aparte: no los pongas en duda. Las frases en pantalla son cortas a propósito y las completa la voz. El tema es un título interno: no tiene que aparecer.\n\nCRITERIOS\n${enLista(criterios)}\n\n${COMO}`;
  const [fallas, voz] = await Promise.all([juzgar(criterios, { system, contenido, max_tokens: 1800, timeoutMs: 120000 }, { pedir, log }), oirla(p, m, { pedir, log })]);
  return fallas && voz && veredicto([...await confirmar(fallas, contenido, { pedir, log, criterios }), ...voz]);
}

/**
 * Revisa la pieza terminada: sus cuadros, lo que se oye y el texto. `oido` null: no se pudo oír. `vistas`: lo que ya le notaron las
 * revisiones anteriores (generar.js, mirar y compararVoz). → { aprobada, fallas, motivos, guion: ¿se arregla escribiendo otra? } | null si no contestó
 */
export async function revisarPieza(p, cuadros, m, { pedir = pedirJSON, log = () => {}, oido = null, vistas = [] } = {}) {
  const criterios = oido ? CRITERIOS_PIEZA : Object.fromEntries(Object.entries(CRITERIOS_PIEZA).filter(([k]) => k !== 'voz'));
  const enPantalla = [...p.escenas.map(leeEn), p.cta.titulo, p.cta.accion].map((t) => String(t || '').replace(/\*/g, '')).filter(Boolean);
  const imgs = await Promise.all(cuadros.map(async (c) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await fs.readFile(c)).toString('base64') } })));
  const contenido = [...imgs, { type: 'text', text: `${ficha(p, m)}\n\nPALABRAS GRANDES EN PANTALLA, en orden: ${enPantalla.join(' | ')}\nGUION DE LA VOZ: ${p.escenas.map((e) => e.voz).join(' ')} ${p.cta.voz}${oido ? `\nLO QUE SE OYE: ${oido}` : ''}\n\n${elTexto(p)}${vistas.length ? `\n\nOTRA REVISIÓN NOTÓ ESTO; di si de verdad es una falla\n${vistas.join('\n')}` : ''}` }];
  const system = `${PAPEL} Aquí revisas cómo quedó el video terminado; el guion y el texto ya se aprobaron. Ves ${cuadros.length} cuadros en orden (el último es el cierre), lo que dice la voz y el texto que lo acompaña.
${NO_SON}\n\nCRITERIOS\n${enLista(criterios)}\n\n${COMO}`;
  const fallas = await juzgar(criterios, { system, contenido, max_tokens: 1800, timeoutMs: 150000 }, { pedir, log, cuadros: cuadros.length });
  if (!fallas) return null;
  // El que mira a veces ve cortadas letras que están completas: si al leerlas otra vez salen las palabras enteras, no hay falla.
  const enteras = (x) => { const t = plano(x.lee); return t.length > 3 && enPantalla.some((y) => plano(y) && t.includes(plano(y))); };
  // Y a veces marca la voz por un número o un signo: si se oyen casi todas las palabras del guion, la voz está bien. Su nombre no cuenta aquí: de ese se encarga voz.js (nombreMal).
  const suyo = new Set(plano(m.nombre).split(' ')), oidas = new Set(plano(oido).split(' ')), guion = plano(`${p.escenas.map((e) => e.voz).join(' ')} ${p.cta.voz}`).split(' ').filter((w) => w.length > 3 && !suyo.has(w)), parte = guion.length ? guion.filter((w) => oidas.has(w)).length / guion.length : 1, dicha = parte >= 0.85;
  const ciertas = await confirmar(fallas.filter((f) => f.criterio !== 'voz' || !dicha || vistas.some((t) => /la voz/.test(t))), contenido, { pedir, log, sirve: (f, x) => f.criterio !== 'legible' || !/cort|complet|falta/i.test(f.falla) || !enteras(x) });
  // Que se oiga otra cosa lo dice la cuenta de palabras, no una opinión (28-dic-2026: dio por bueno el video de otra publicación). Los montajes acortan la voz: por eso basta con el 40%.
  if (oido && parte < 0.4 && !ciertas.some((f) => f.criterio === 'voz')) ciertas.push({ criterio: 'voz', cita: '', falla: `se oye otra cosa: solo el ${Math.round(parte * 100)}% de lo escrito` });
  return { ...veredicto(ciertas), guion: ciertas.some(deGuion) && !ciertas.some((f) => ['imagen', 'legible', 'cara'].includes(f.criterio)) };
}

/* ---------------- Lo que queda anotado en cada publicación ---------------- */
const nota = (p, motivos, otra) => [p.revisor.pedido, `El revisor la rechazó. Su objetivo es: ${p.objetivo}. Lo que falló:\n${motivos.map((t) => `- ${t}`).join('\n')}\n${otra ? 'Escribe otra que lo cumpla.' : 'Corrígela: es la misma idea, cambia solo eso.'}`].filter(Boolean).join('\n');
/** La anotación del revisor en una publicación; la crea si no la tiene. */
export const anotacion = (p) => (p.revisor ||= { guion_no: 0, pieza_no: 0, motivos: [] });
/** Lo que se corrige del guion por cada falla: esa escena, el cierre o todo el texto. → { escenas: [i], cta, todo } */
export function queToca(p, fallas, cual) {
  const toca = { escenas: [], cta: false, todo: false }, escena = (i) => { if (i === 'cta') toca.cta = true; else if (i === null || i === undefined) toca.escenas.push(...p.escenas.map((_, k) => k)); else toca.escenas.push(i); };
  for (const f of fallas) {
    const parte = parteDe(f, { cual, veces: 1 });
    if (parte === 'gancho') toca.escenas.push(0); else if (parte === 'cierre') toca.cta = true; else if (parte === 'foto') escena(escenaDe(p, f)); else if (parte === 'guion') toca.todo = true;
  }
  toca.escenas = [...new Set(toca.escenas)].sort((a, b) => a - b);
  return toca;
}
/**
 * Rechazada: se corrige lo que falló, con la misma idea (p.corrige: qué y por qué; lo escribe generar.js, reescribe) o, si ya llegó al límite, no sale. `cual`: 'guion' | 'pieza'. Solo si
 * repite la idea de otra ("distinta") o no le dice nada a nadie ("obvia") se escribe otra: ahí la idea sí es lo que falla. Con escribir=false solo se anota (se arregla sin tocar el guion).
 * toca: qué partes del guion se pueden cambiar; si no se dice, sale de los motivos. Cambia p. → ¿se vuelve a escribir algo?
 */
export function rechazar(p, motivos, cual, { escribir = true, fallas = fallasDe({ motivos }), toca = null } = {}) {
  const a = anotacion(p), tope = cual === 'guion' ? TOPE_GUION : TOPE_PIEZA, campo = `${cual}_no`;
  // Lo que pidió el equipo al mandarla rehacer se sigue tomando en cuenta en cada intento.
  if (a.pedido === undefined) a.pedido = p.nota || '';
  a[campo] += 1; a.motivos = [...a.motivos, `${cual}: ${motivos.join('; ')}`.slice(0, 600)].slice(-8); a.causa = principal(fallas);
  p.motivo = `el revisor no la aprobó (${cual}, ${a[campo]} de ${tope}): ${motivos.join('; ')}`.slice(0, 400);
  if (a[campo] >= tope) { a.agotada = true; return false; }
  if (!escribir) return false;
  const otra = fallas.some((f) => ['distinta', 'obvia'].includes(f.criterio)); // ahí la idea es lo que falla
  a.sigue = true; delete a.guion; delete a.de_antes; delete p.corrige;
  Object.assign(p, { estado: 'reescribir', nota: nota(p, motivos, otra), version: (p.version || 0) + 1, ...(otra ? { intentos: 0 } : { corrige: { cual, causa: a.causa, motivos, toca: toca || queToca(p, fallas, cual) } }), ...(p.fijo ? { queda: p.texto } : {}) });
  return true;
}
