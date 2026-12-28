// El revisor de las publicaciones (28-dic-2026, Sebastián: "Todos los contenidos de todas las publicaciones, claro, tienen que tener un
// revisor"). Es otro que el que escribe: otro modelo, otras instrucciones y criterios escritos aquí. Revisa dos veces, el guion antes de
// hacer su video y la pieza terminada, contra el objetivo de esa publicación, y puede rechazarla. Lo que no aprueba se hace otra vez con
// el motivo, hasta un límite; si no llega a pasar, no sale. Lo que no se pudo revisar tampoco se da por bueno: espera.
// Los datos inventados los ve antes guion.js (revisar, inventos) y la foto contra las palabras pantallas.js; después de este sigue la
// revisión de la operadora, igual que siempre.
import fs from 'node:fs/promises';
import { pedirJSON } from '../entrevista/claude.js';
import { listaDe } from './guion.js';
import { TIPOS } from './ideas_ajustes.js';

/** Con cuántos rechazos se deja de intentar: del guion (el primero y los que se escriben después) y de la pieza terminada. */
export const TOPE_GUION = 3, TOPE_PIEZA = 3;
/** Así empieza el error de un mes que espera al revisor (index.js lo retoma a los 10 minutos, sin gastarle intentos). */
export const SIN_REVISOR = 'revisor sin respuesta';

const OBJETIVOS = {
  producto: (s) => (s ? 'Que quien la vea quiera hacerse esto' : 'Que quien la vea quiera probar, pedir o comprar esto'),
  oferta: () => 'Que quien la vea sepa por qué le conviene ir o escribir, y cuándo o para quién es',
  resena: () => 'Que quien no conoce el negocio confíe en él por lo que dijo un cliente',
  duda: () => 'Que quien tiene esta duda la vea contestada y se anime a ir o a escribir',
  compartir: () => 'Que quien la vea se reconozca o le dé risa, y se la mande a alguien o conteste',
  lugar: () => 'Que quien la vea sienta cómo es el lugar o quién lo atiende, y quiera conocerlo',
  fecha: () => 'Que quien va a vivir esa fecha piense en este negocio',
};
const tipoDe = (p) => (p.angulo === 'fecha_local' ? 'fecha' : Object.keys(TIPOS).find((t) => TIPOS[t].angulos.includes(p.angulo)) || 'producto');
/** El objetivo de una publicación, escrito: qué debe lograr en quien la ve. Contra él se revisa. */
export const objetivoDe = (p, m = {}) => `${OBJETIVOS[tipoDe(p)](m.belleza)}: ${p.tema}`;

export const CRITERIOS_GUION = {
  objetivo: 'Cumple su OBJETIVO: al terminar, a la persona le queda eso, y nada la lleva a otro tema.',
  gancho: 'La primera pantalla, leída sola y sin sonido, da una razón para seguir viendo: una pregunta, una situación, un antojo, un dato. No pasa si es un saludo, solo el nombre del negocio, una frase que serviría para cualquier negocio ("Calidad y servicio") o algo que no se entiende.',
  una_idea: 'Cuenta una sola idea: cada escena sigue a la anterior y todas llevan a lo mismo. No pasa si junta temas sueltos o si una escena sobra o contradice a otra.',
  se_entiende: 'Quien no conoce el negocio entiende cada frase a la primera, en español de México, como habla la gente. No pasa si hay una frase cortada, sin sentido, mal escrita, traducida o de folleto ("experiencia única", "sinfonía de sabores").',
  concreta: 'Habla de algo de este negocio: un producto, un servicio, su lugar, lo que dijo un cliente, una duda o una situación de quien va ahí. No pasa si, cambiando el nombre, la podría publicar igual un negocio de otro giro.',
  cierre: 'El cierre pide una sola cosa, fácil de hacer y que va con el objetivo (escribir, ir, mandársela a alguien, contestar).',
  cuida: 'El dueño la publicaría sin pena: no se burla de sus clientes, no ofende, no asusta, no habla mal de su propio negocio ni de otro, y no promete resultados.',
};
export const CRITERIOS_PIEZA = {
  objetivo: 'Vista completa, cumple su OBJETIVO.',
  gancho: 'El primer cuadro llama la atención y se entiende sin sonido.',
  foto: 'Lo que se ve va con lo que se dice: ningún cuadro nombra un platillo, producto o servicio concreto mientras muestra claramente otro. Las preguntas, invitaciones, bromas y horarios no tienen que verse en la foto.',
  legible: 'Las palabras grandes de la pantalla se leen completas: no están cortadas por la orilla, encimadas ni del color del fondo.',
  imagen: 'Las fotos se ven bien: ninguna rota, en blanco, deformada o tan borrosa que no se sepa qué es, ni con el logo o el nombre de otro negocio al centro.',
  voz: 'Lo que se oye dice lo mismo que el guion, completo y sin frases a medias. Que cambie un signo, un número escrito con letra o un nombre propio mal transcrito no es falla.',
  cierre: 'El último cuadro dice qué hacer.',
  publicable: 'El dueño la publicaría tal como está, sin pedir cambios.',
};
/** Lo que se arregla escribiendo otra. Lo demás (que no se lea, una foto rota, la voz) se arregla haciendo el video con otro estilo. */
const DE_GUION = new Set(['objetivo', 'gancho', 'foto', 'cierre', 'publicable']);
export const deGuion = (f) => DE_GUION.has(f.criterio);

const enLista = (c) => Object.entries(c).map(([k, t]) => `- ${k}: ${t}`).join('\n');
const PAPEL = 'Eres el revisor de las publicaciones de un negocio. Tú no las escribiste. Decides si cada una sale o se hace otra vez, y nadie más la corrige después de ti.';
const COMO = `Contesta un renglón por CADA criterio, con su clave:
- cumple: true o false. Es false solo si puedes señalar qué está mal; que tú la harías distinta, o que podría ser mejor, no es una falla.
- cita: si no cumple, las palabras exactas que fallan, copiadas de la publicación.
- falla: si no cumple, qué está mal y qué haría falta, en una frase corta.`;
const esquema = (c) => ({ type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['criterio', 'cumple'], properties: { criterio: { type: 'string', enum: Object.keys(c) }, cumple: { type: 'boolean' }, cita: { type: 'string' }, falla: { type: 'string' } } } } } });
const SEGUNDA = 'Otro revisor encontró estas fallas en una publicación y a veces exagera. Revisa cada una con calma contra lo que de verdad dice y muestra.\n- cierta: true si la falla está ahí y el dueño pediría corregirla antes de publicar. false si no está, si es cuestión de gustos o si solo podría ser mejor.\n- lee: lo que de verdad dice o se ve en ese lugar, copiado letra por letra.';
const NO_SON = 'Los subtítulos salen de dos o tres palabras a la vez, así que una frase incompleta abajo es normal. Un cuadro a media transición, una palabra a medio aparecer y los bordes propios de un estilo (marco, polaroid, franjas de cine) tampoco son fallas.';
const ESQ_SEGUNDA = { type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['numero', 'lee', 'cierta'], properties: { numero: { type: 'number' }, lee: { type: 'string' }, cierta: { type: 'boolean' } } } } } };

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const no = (x) => x === false || x === 'false', si = (x) => x === true || x === 'true';

/** Pregunta criterio por criterio. Un criterio sin contestar es una revisión a medias: se pide otra vez, y si sigue así no hay veredicto. → [{ criterio, cita, falla }] | null */
async function juzgar(criterios, o, { pedir, log }) {
  for (let i = 0; i < 2; i++) {
    const r = await pedir({ ...o, schema: esquema(criterios) }).catch((e) => { log(`revisor: ${e.message}`); return null; });
    const l = listaDe(r?.data, 'revision'), por = new Map(l.map((x) => [String(x?.criterio || '').trim(), x]));
    if (Object.keys(criterios).every((k) => por.has(k) && (si(por.get(k).cumple) || no(por.get(k).cumple))))
      return Object.keys(criterios).filter((k) => no(por.get(k).cumple)).map((k) => ({ criterio: k, cita: String(por.get(k).cita || '').trim().slice(0, 200), falla: String(por.get(k).falla || criterios[k]).trim().slice(0, 240) }));
  }
  return null;
}
/** Una segunda lectura quita lo que el revisor vio de más. Si no contesta, las fallas se quedan. */
async function confirmar(fallas, contenido, { pedir, log, sirve = () => true }) {
  if (!fallas.length) return fallas;
  const lista = `FALLAS ENCONTRADAS\n${fallas.map((f, i) => `${i + 1}. ${f.criterio}: ${f.falla}${f.cita ? ` ("${f.cita}")` : ''}`).join('\n')}`;
  const r = await pedir({ system: typeof contenido === 'string' ? SEGUNDA : `${SEGUNDA}\n${NO_SON}`, schema: ESQ_SEGUNDA, max_tokens: 1200, timeoutMs: 120000, contenido: typeof contenido === 'string' ? `${contenido}\n\n${lista}` : [...contenido, { type: 'text', text: lista }] }).catch((e) => { log(`revisor, segunda lectura: ${e.message}`); return null; });
  const l = listaDe(r?.data, 'revision');
  return fallas.filter((f, i) => { const x = l.find((y) => Number(y?.numero) === i + 1); return !x || (!no(x.cierta) && sirve(f, x)); });
}
const veredicto = (fallas) => ({ aprobada: !fallas.length, fallas, motivos: fallas.map((f) => `${f.criterio}: ${f.falla}${f.cita && !f.falla.includes(f.cita) ? ` ("${f.cita}")` : ''}`) });

const ficha = (p, m) => [`NEGOCIO: ${m.nombre} (${m.giro})${m.vegano ? '. Es vegano: lo que parece carne, queso o huevo es vegetal' : ''}`, `OBJETIVO DE ESTA PUBLICACIÓN: ${p.objetivo || objetivoDe(p, m)}`,
  p.tendencia ? `Usa a propósito un formato que la gente ya reconoce: ${p.tendencia.nombre}` : '', p.oferta ? 'Su promoción o precio ya lo confirmó el negocio' : '', p.fuente?.cita ? `De dónde sale: ${p.fuente.cita}` : ''].filter(Boolean).join('\n');
const elTexto = (p) => `TEXTO QUE ACOMPAÑA AL VIDEO${p.fijo ? ' (ya lo aprobó una persona y se queda así: no lo juzgues, solo fíjate en que el video hable de lo mismo)' : ''}\n${p.texto}`;

/**
 * Revisa el guion antes de hacer su video. → { aprobada, fallas, motivos } | null si no contestó
 */
export async function revisarGuion(p, m, { pedir = pedirJSON, log = () => {} } = {}) {
  const foto = new Map((m.fotos || []).map((f) => [String(f.id), f]));
  const contenido = `${ficha(p, m)}\n\nVIDEO\n${p.escenas.map((e, i) => { const f = foto.get(String(e.foto)); return `Escena ${i + 1}${f?.nombre || f?.que ? `, con la foto de: ${f.nombre || f.que}` : ''}\n  en pantalla: ${String(e.pantalla).replace(/\*/g, '')}\n  la voz dice: ${e.voz}`; }).join('\n')}\nCierre\n  en pantalla: ${p.cta.titulo}. ${p.cta.accion}\n  la voz dice: ${p.cta.voz}\n\n${elTexto(p)}`;
  const system = `${PAPEL} Aquí revisas el guion, antes de hacer el video. Los datos ya se comprobaron aparte: no los pongas en duda. Las frases en pantalla son cortas a propósito y las completa la voz.\n\nCRITERIOS\n${enLista(CRITERIOS_GUION)}\n\n${COMO}`;
  const fallas = await juzgar(CRITERIOS_GUION, { system, contenido, max_tokens: 1800, timeoutMs: 120000 }, { pedir, log });
  return fallas && veredicto(await confirmar(fallas, contenido, { pedir, log }));
}

/**
 * Revisa la pieza terminada: sus cuadros, lo que se oye y el texto. `oido` null: no se pudo oír. `vistas`: lo que ya le notaron las
 * revisiones anteriores (generar.js, mirar y compararVoz). → { aprobada, fallas, motivos, guion: ¿se arregla escribiendo otra? } | null si no contestó
 */
export async function revisarPieza(p, cuadros, m, { pedir = pedirJSON, log = () => {}, oido = null, vistas = [] } = {}) {
  const criterios = oido ? CRITERIOS_PIEZA : Object.fromEntries(Object.entries(CRITERIOS_PIEZA).filter(([k]) => k !== 'voz'));
  const enPantalla = [...p.escenas.map((e) => e.pantalla), p.cta.titulo, p.cta.accion].map((t) => String(t || '').replace(/\*/g, ''));
  const imgs = await Promise.all(cuadros.map(async (c) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await fs.readFile(c)).toString('base64') } })));
  const contenido = [...imgs, { type: 'text', text: `${ficha(p, m)}\n\nPALABRAS GRANDES EN PANTALLA, en orden: ${enPantalla.join(' | ')}\nGUION DE LA VOZ: ${p.escenas.map((e) => e.voz).join(' ')} ${p.cta.voz}${oido ? `\nLO QUE SE OYE: ${oido}` : ''}\n\n${elTexto(p)}${vistas.length ? `\n\nOTRA REVISIÓN NOTÓ ESTO; di si de verdad es una falla\n${vistas.join('\n')}` : ''}` }];
  const system = `${PAPEL} Aquí revisas el video terminado. Ves ${cuadros.length} cuadros en orden (el último es el cierre), lo que dice la voz y el texto que lo acompaña.
${NO_SON}\n\nCRITERIOS\n${enLista(criterios)}\n\n${COMO}`;
  const fallas = await juzgar(criterios, { system, contenido, max_tokens: 1800, timeoutMs: 150000 }, { pedir, log });
  if (!fallas) return null;
  // El que mira a veces ve cortadas letras que están completas: si al leerlas otra vez salen las palabras enteras, no hay falla.
  const enteras = (x) => { const t = plano(x.lee); return t.length > 3 && enPantalla.some((y) => plano(y) && t.includes(plano(y))); };
  const ciertas = await confirmar(fallas, contenido, { pedir, log, sirve: (f, x) => f.criterio !== 'legible' || !/cort|complet|falta/i.test(f.falla) || !enteras(x) });
  return { ...veredicto(ciertas), guion: ciertas.some(deGuion) };
}

/* ---------------- Lo que queda anotado en cada publicación ---------------- */
const nota = (p, motivos) => [p.revisor.pedido, `El revisor la rechazó. Su objetivo es: ${p.objetivo}. Lo que falló:\n${motivos.map((t) => `- ${t}`).join('\n')}\nEscribe otra que lo cumpla.`].filter(Boolean).join('\n');
/** La anotación del revisor en una publicación; la crea si no la tiene. */
export const anotacion = (p) => (p.revisor ||= { guion_no: 0, pieza_no: 0, motivos: [] });
/** Rechazada: se manda escribir otra vez con los motivos o, si ya llegó al límite, no sale. `cual`: 'guion' | 'pieza'. Con escribir=false solo se anota (se hace con otro estilo). Cambia p. → ¿se escribe otra? */
export function rechazar(p, motivos, cual, { escribir = true } = {}) {
  const a = anotacion(p), tope = cual === 'guion' ? TOPE_GUION : TOPE_PIEZA, campo = `${cual}_no`;
  // Lo que pidió el equipo al mandarla rehacer se sigue tomando en cuenta en cada intento.
  if (a.pedido === undefined) a.pedido = p.nota || '';
  a[campo] += 1; a.motivos = [...a.motivos, `${cual}: ${motivos.join('; ')}`.slice(0, 600)].slice(-8); 
  p.motivo = `el revisor no la aprobó (${cual}, ${a[campo]} de ${tope}): ${motivos.join('; ')}`.slice(0, 400);
  if (a[campo] >= tope) { a.agotada = true; return false; }
  if (!escribir) return false;
  a.sigue = true; delete a.guion; delete a.de_antes;
  Object.assign(p, { estado: 'reescribir', nota: nota(p, motivos), intentos: 0, version: (p.version || 0) + 1, ...(p.fijo ? { queda: p.texto } : {}) });
  return true;
}
