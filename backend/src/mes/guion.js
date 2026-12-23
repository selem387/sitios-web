// Guiones de las publicaciones del mes (22-dic-2026, Sebastián: "que cada publicación sea una variante según ángulos de
// comunicación, según diferentes productos, diferentes promociones o eventos que encuentres").
// La IA escribe; el código revisa que cada dato salga del material del negocio. Lo que no pasa se pide otra vez, y lo que
// sigue sin pasar no se publica: es preferible una publicación menos que una inventada.
import { pedirJSON } from '../entrevista/claude.js';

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
  resena: 'una reseña real de un cliente, con sus palabras', confianza: 'su calificación y cuántas reseñas tiene en Google', ambiente: 'cómo es el lugar', ubicacion: 'dónde está y cómo ubicarlo',
  horario: 'cuándo abre', para_quien: 'para quién es (familia, amigos, pareja)', ocasion: 'para qué ocasión sirve', diferenciador: 'lo que lo hace distinto', historia: 'su historia o quién está detrás',
  pregunta_frecuente: 'responde una duda de sus clientes', guia: 'guía para quien va por primera vez', lista: 'tres razones o tres cosas', etiqueta: 'etiqueta a alguien', detalle: 'un detalle de una foto que casi nadie nota',
  promocion: 'una promoción que el negocio publicó y sigue vigente', evento: 'un evento que el negocio publicó y sigue vigente', servicio: 'para llevar, a domicilio, reservar (solo si está en los datos)', reto: 'reto o juego para la gente',
};
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();

/** Todo lo que se sabe del negocio, en texto. Lo que no esté aquí no se puede afirmar. */
export function textoMaterial(m) {
  const d = m.direccion || {};
  return [`Nombre: ${m.nombre}`, `Giro: ${m.giro}`, m.bio && `Cómo se describe: ${m.bio}`, m.diferenciador && `Lo que más elogian: ${m.diferenciador}`, m.historia && `Historia: ${m.historia}`,
    m.productos.length && `Productos: ${m.productos.map((p) => `${p.nombre}${p.detalle ? ` (${p.detalle})` : ''}`).join('; ')}`,
    m.calificacion && `Google: ${m.calificacion} estrellas con ${m.total_resenas.toLocaleString('es-MX')} reseñas (${m.total_resenas})`,
    ...m.resenas.map((r) => `Reseña de ${r.nombre || 'un cliente'}: "${r.texto}"`), ...m.preguntas.map((p) => `Pregunta: ${p.pregunta} Respuesta: ${p.respuesta}`),
    m.horarios && `Horario: ${m.horarios}`, (d.calle || d.colonia) && `Dirección: ${[d.calle, d.colonia, d.ciudad].filter(Boolean).join(', ')}`,
    ...m.fotos.filter((f) => f.que).map((f) => `Foto ${f.id}: ${f.nombre ? `${f.nombre}. ` : ''}${f.que}`),
    ...m.publicaciones.map((p) => `Publicación suya en ${p.red} del ${p.fecha || 'fecha desconocida'}: ${p.texto}`)].filter(Boolean).join('\n');
}

/** Los guiones largos se quitan solos (casi siempre venían en textos buenos): coma, o guion corto entre números. */
export const sinGuion = (t) => String(t || '').replace(/(\d)\s*[—–]\s*(\d)/g, '$1-$2').replace(/^[ \t]*[—–][ \t]*/gm, '').replace(/[ \t]*[—–][ \t]*(?=[.,;:!?…\n]|$)/g, '').replace(/([.,;:!?…])[ \t]*[—–][ \t]*/g, '$1 ').replace(/[ \t]*[—–][ \t]*/g, ', ');
// "¿Qué se te antoja hoy?" y "por la mañana" sirven cualquier día; "solo hoy" o "mañana abrimos", no.
const CADUCA = /\b(solo (por )?hoy|hoy (es|abrimos|tenemos|hay|estrenamos|celebramos|cerramos)|(?<!\b(la|cada|una|esa|toda la) )mañana|ayer|esta semana|este (lunes|martes|miercoles|miércoles|jueves|viernes|sabado|sábado|domingo|fin de semana|mes)|navidad|nochebuena|año nuevo|reyes|san valentin|san valentín|carnaval|semana santa|dia de (las madres|muertos)|día de (las madres|muertos)|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;
const PROMO = /\b(promo(cion|ción|ciones)?|descuento|gratis|cortes[ií]a|oferta|2 ?x ?1|dos por uno|3 ?x ?2|rebaja|cup[oó]n)\b|%/i;
const EXAGERA = /\b(el|la|los|las) (mejor|mejores|mas ricos?|más ric[oa]s?|número uno|numero uno)\b|\bmejor(es)? (de|en) (mérida|merida|la ciudad|yucat[aá]n|m[eé]xico)\b|garantizad/i;
const DIGITOS = (t) => String(t).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:[.:]\d+)?/g) || [];

/** Todo el texto que la gente ve u oye. */
export const textosDe = (p) => [p.texto, ...p.escenas.flatMap((e) => [e.pantalla, e.voz]), p.cta.titulo, p.cta.accion, p.cta.voz].map((x) => String(x || ''));

/** Motivos por los que una publicación no sirve; vacío = pasa. `previas`: las que ya pasaron. */
export function revisar(p, m, { previas = [], ahora = new Date() } = {}) {
  const mal = [], fotos = new Set(m.fotos.map((f) => f.id)), mat = textoMaterial(m), nm = norm(mat);
  if (!p || !Array.isArray(p.escenas) || !p.cta) return ['incompleta'];
  if (!ANGULOS[p.angulo]) mal.push(`ángulo desconocido: ${p.angulo}`);
  if (p.escenas.length < 2 || p.escenas.length > 4) mal.push('debe tener de 2 a 4 escenas');
  for (const [i, e] of p.escenas.entries()) {
    if (!fotos.has(String(e.foto))) mal.push(`escena ${i + 1}: la foto ${e.foto} no existe`);
    if (!e.pantalla || String(e.pantalla).replace(/\*/g, '').length > 44) mal.push(`escena ${i + 1}: el texto en pantalla debe tener de 1 a 44 letras`);
    const w = String(e.voz || '').split(/\s+/).filter(Boolean).length;
    if (w < 2 || w > 22) mal.push(`escena ${i + 1}: la voz debe tener de 3 a 20 palabras`);
  }
  if (new Set(p.escenas.map((e) => e.foto)).size < Math.min(p.escenas.length, m.fotos.length)) mal.push('repite una foto dentro del mismo video');
  if (!p.cta.titulo || p.cta.titulo.length > 38 || !p.cta.accion || p.cta.accion.length > 24 || !p.cta.voz) mal.push('el cierre necesita titulo (38 letras), accion (24) y voz');
  const texto = String(p.texto || '');
  if (texto.length < 90 || texto.length > 900) mal.push('el texto de la publicación debe tener de 90 a 900 letras');
  const todo = textosDe(p).join('\n');
  // De dónde sale: la cita tiene que estar en el material, palabra por palabra.
  const cita = norm(p.fuente?.cita);
  if (cita.length < 4 || !nm.includes(cita)) mal.push('fuente.cita no está escrita así en los datos del negocio');
  const nums = new Set(DIGITOS(mat).flatMap((x) => [x, String(Number(x)), ...x.split(/[.:]/)]));
  for (const n of DIGITOS(todo)) if (!nums.has(n) && !(Number(n) <= 4 && /^\d$/.test(n))) mal.push(`el número ${n} no está en los datos`);
  if (/\$/.test(todo)) mal.push('no pongas precios');
  if (p.angulo === 'promocion' || p.angulo === 'evento') {
    const pub = m.publicaciones.find((x) => norm(x.texto).includes(cita));
    if (!pub?.fecha || ahora - new Date(pub.fecha) > 90 * 86400e3) mal.push('esa promoción o evento no es reciente: no se sabe si sigue');
    else if (!/\b(todos los|cada|siempre|de (lunes|martes|miercoles|jueves|viernes|sabado|domingo) a|(lunes|martes|miercoles|jueves|viernes|sabados?|domingos?) de)\b/.test(norm(pub.texto))) mal.push('esa promoción o evento no dice que se repita: pudo haber terminado');
  } else if (PROMO.test(todo) && !PROMO.test(p.fuente?.cita || '')) mal.push('habla de una promoción y su fuente no es una promoción vigente');
  if (CADUCA.test(todo)) mal.push(`menciona una fecha o temporada ("${CADUCA.exec(todo)[0]}"); debe servir cualquier día`);
  if (EXAGERA.test(todo.replace(p.fuente?.cita || '\u0000', '')) && p.angulo !== 'resena') mal.push('presume algo que no se puede comprobar');
  if (/[—–]/.test(todo)) mal.push('no uses guiones largos');
  if (p.angulo === 'resena' && !m.resenas.some((r) => norm(r.texto).includes(cita))) mal.push('la cita no es de una reseña');
  const g = norm(p.escenas[0]?.pantalla), t0 = norm(texto).slice(0, 45);
  for (const x of previas) {
    if (norm(x.escenas[0].pantalla) === g || norm(x.texto).slice(0, 45) === t0) { mal.push('empieza igual que otra publicación'); break; }
    if (x.angulo === p.angulo && norm(x.tema) === norm(p.tema)) { mal.push(`mismo ángulo y tema que otra: ${p.tema}`); break; }
  }
  return mal;
}

const ESQ = { type: 'object', required: ['publicaciones'], properties: { publicaciones: { type: 'array', items: { type: 'object', required: ['angulo', 'tema', 'fuente', 'escenas', 'cta', 'texto'], properties: {
  angulo: { type: 'string', enum: Object.keys(ANGULOS) }, tema: { type: 'string', description: 'De qué trata, en 2 a 6 palabras (el producto, la duda, la ocasión)' },
  fuente: { type: 'object', required: ['cita'], properties: { cita: { type: 'string', description: 'Fragmento COPIADO tal cual de los datos del negocio que respalda esta publicación' } } },
  escenas: { type: 'array', items: { type: 'object', required: ['foto', 'pantalla', 'voz'], properties: { foto: { type: 'string', description: 'Número de la foto' }, pantalla: { type: 'string', description: 'Texto en pantalla, máximo 44 letras; la palabra clave entre *asteriscos*' }, voz: { type: 'string', description: 'Lo que dice la voz, 3 a 20 palabras, distinto del texto en pantalla' } } } },
  cta: { type: 'object', required: ['titulo', 'accion', 'voz'], properties: { titulo: { type: 'string' }, accion: { type: 'string' }, voz: { type: 'string' } } },
  texto: { type: 'string', description: 'Texto de la publicación en Facebook e Instagram, 90 a 900 letras, con 2 a 5 hashtags al final' } } } } } };

const SISTEMA = `Eres el equipo de contenido de un negocio de México. Escribes publicaciones para su Facebook e Instagram: cada una es un video corto hecho con SUS fotos, más el texto que la acompaña. Hablas como el negocio (nosotros), en español de México, claro, cálido y con gracia, sin sonar a anuncio.

REGLA DURA: solo puedes afirmar lo que está en los datos. No inventes ingredientes, formas de preparar, tamaños, precios, promociones, eventos, premios, años, entregas a domicilio ni horarios. En fuente.cita copia tal cual el fragmento de los datos que respalda la publicación.
- Si dos datos se contradicen (dirección, horario, días), no uses ninguno. La dirección que el negocio escribe en sus publicaciones manda sobre la otra.
- Una foto solo respalda lo que su descripción dice. Si nombras un producto, usa una foto donde se vea ese producto; si no hay, usa fotos del lugar y habla del producto sin decir "como este".
- Cada publicación es distinta de las demás: otro ángulo, otro producto o tema y otro gancho. No empieces dos igual.
- Tiene que servir cualquier día: nada de "solo hoy" ni "mañana", días de la semana como fecha, meses, temporadas ni fiestas. (El horario sí puede decir los días que abre, tal como está en los datos.)
- Promociones y eventos: solo si el negocio los publicó hace poco Y su publicación dice que se repiten. Si no, no los uses.
- Las reseñas van con las palabras del cliente y su nombre de pila. Nada de "el mejor de la ciudad" ni superlativos que nadie pueda comprobar.
- El gancho (primera escena) detiene el dedo: una pregunta, una imagen fuerte o algo inesperado, 3 a 6 palabras.
- La voz cuenta; la pantalla resalta. No digas lo mismo en las dos.
- 3 o 4 escenas casi siempre, cada una con una foto distinta.
- cta: titulo (hasta 38 letras, invita según el tema), accion (hasta 24 letras: "Escríbenos", "Ven a probarla", "Pide la tuya"…) y voz (una frase corta). Varía el cierre.
- texto: abre con una línea que haga seguir leyendo, luego 2 a 5 frases útiles con aire (saltos de línea), una invitación y de 2 a 5 hashtags. Como máximo dos emojis. Sin guiones largos.`;

/**
 * Mira las fotos una por una: qué se ve de verdad y cuáles no sirven (borrosas, con letreros encima, de temporada, de otra
 * marca). Las descripciones guardadas a veces traen datos que no se ven.
 */
export async function catalogar(m, { pedir = pedirJSON } = {}) {
  const out = [];
  for (let i = 0; i < m.fotos.length; i += 6) {
    const lote = m.fotos.slice(i, i + 6);
    const contenido = lote.flatMap((f) => [{ type: 'text', text: `Foto ${f.id}:` }, { type: 'image', source: { type: 'url', url: f.url } }]);
    contenido.push({ type: 'text', text: `Negocio: ${m.nombre} (${m.giro}). Describe estas ${lote.length} fotos.` });
    const l = await pedirLista(pedir, 'fotos', { system: `Miras las fotos de un negocio para hacer videos de sus redes.
- nombre: qué es, en 2 a 6 palabras, como lo diría la gente ("hamburguesa con doble queso", "terraza con mesas"). Solo lo que estás seguro de ver; no adivines ingredientes que no se distinguen.
- que: una línea con lo que se ve.
- sirve: false si está borrosa, muy oscura, es captura, menú o volante, tiene letras o precios encima, muestra la marca de otro negocio como protagonista, o no tiene que ver.
- temporada: true si se ve decoración o comida de Navidad u otra fiesta.`,
    contenido, schema: { type: 'object', required: ['fotos'], properties: { fotos: { type: 'array', items: { type: 'object', required: ['id', 'nombre', 'que', 'sirve', 'temporada'], properties: { id: { type: 'string' }, nombre: { type: 'string' }, que: { type: 'string' }, sirve: { type: 'boolean' }, temporada: { type: 'boolean' } } } } } }, max_tokens: 2500, timeoutMs: 180000 });
    const por = new Map(l.map((x) => [String(x.id).replace(/\D/g, ''), x]));
    for (const f of lote) { const x = por.get(f.id); if (x && x.sirve !== false && !x.temporada) out.push({ ...f, nombre: String(x.nombre).slice(0, 80), que: String(x.que).slice(0, 260) }); }
  }
  return out;
}

const fotosTexto = (m, uso) => m.fotos.map((f) => `Foto ${f.id}${f.nombre ? ` (${f.nombre})` : ''}: ${f.que || 'sin descripción'}. Usada ${uso.get(f.id) || 0} veces`).join('\n');

/** Pide `cuantas` publicaciones y se queda con las que pasan la revisión. Hasta `vueltas` tandas de 6 más de las necesarias. */
export async function escribir(m, { cuantas = 30, previas = [], pedir = pedirJSON, ahora = new Date(), log = () => {}, nota = '' } = {}) {
  const buenas = [], uso = new Map(), rechazos = [];
  const contar = (p) => p.escenas.forEach((e) => uso.set(String(e.foto), (uso.get(String(e.foto)) || 0) + 1));
  previas.forEach(contar);
  const mat = textoMaterial(m);
  for (let vuelta = 0; buenas.length < cuantas && vuelta < Math.ceil(cuantas / 5) + 8; vuelta++) {
    const n = Math.min(6, cuantas - buenas.length), ya = [...previas, ...buenas];
    const porAngulo = Object.keys(ANGULOS).map((a) => `${a} (${ya.filter((p) => p.angulo === a).length}): ${ANGULOS[a]}`).join('\n');
    const contenido = `DATOS DEL NEGOCIO\n${mat}\n\nFOTOS (prefiere las menos usadas, sobre todo en la primera escena)\n${fotosTexto(m, uso)}\n\nÁNGULOS (entre paréntesis, cuántas llevamos; prefiere los que llevan menos y que los datos respalden)\n${porAngulo}\n\n`
      + `YA ESCRITAS (no las repitas)\n${ya.map((p) => `- ${p.angulo} | ${p.tema} | ${p.escenas[0].pantalla}`).join('\n') || 'ninguna'}\n\n${nota ? `QUÉ ESTABA MAL EN LA ANTERIOR (lo dijo el equipo; corrígelo sin inventar datos)\n${nota}\n\n` : ''}${rechazos.length ? `ERRORES DE LA TANDA ANTERIOR, no los repitas\n${rechazos.slice(-8).join('\n')}\n\n` : ''}Escribe ${n} publicaciones nuevas.`;
    const l = await pedirLista(pedir, 'publicaciones', { system: SISTEMA, contenido, schema: ESQ, max_tokens: 9000, timeoutMs: 240000 });
    for (const x of l) {
      if (buenas.length >= cuantas) break;
      const p = { angulo: x.angulo, tema: String(x.tema || '').trim(), fuente: { cita: String(x.fuente?.cita || '').trim() }, escenas: listaDe(x, 'escenas').map((e) => ({ foto: String(e.foto ?? '').replace(/\D/g, ''), pantalla: sinGuion(e.pantalla).trim(), voz: sinGuion(e.voz).trim() })),
        cta: { titulo: sinGuion(x.cta?.titulo).replace(/\*/g, '').trim(), accion: sinGuion(x.cta?.accion).replace(/\*/g, '').trim(), voz: sinGuion(x.cta?.voz).trim() }, texto: sinGuion(x.texto).trim() };
      const mal = revisar(p, m, { previas: [...previas, ...buenas], ahora });
      if (mal.length) { rechazos.push(`${p.tema}: ${mal.join('; ')}`); log(`no pasa "${p.tema}": ${mal.join('; ')}`); continue; }
      buenas.push(p); contar(p);
    }
    log(`guiones ${buenas.length}/${cuantas}`);
  }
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
