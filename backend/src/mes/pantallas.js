// Lo que dice la pantalla va con la foto que se ve (23-dic-2026, Korean Grill: "Rapokki con queso" sobre un bibimbap y "¿Botanas
// coreanas?" sobre un postre). Se revisa con el texto, antes de hacer el video: cambiar una frase aquí no cuesta casi nada y
// hacer el video otra vez tarda minutos. La voz sí puede nombrar lo que no sale en la foto.
import { pedirJSON } from '../entrevista/claude.js';
import { FRASE, PANTALLA, paraSalon } from './belleza.js';
import { inventos, listaDe, redactando, revisar, sinGuion } from './guion.js';

const SISTEMA = `Revisas los videos de un negocio antes de hacerlos. Cada escena tiene una foto (te la describo) y unas palabras en pantalla encima de ella.
Regresa un renglón por CADA escena, en orden y sin saltarte ninguna:
- nombra: el platillo, bebida o producto que se vende y que nombran sus palabras en pantalla ("Rapokki con queso" nombra "rapokki"; "Panes y refrescos" nombra "panes, refrescos"; "¿Botanas coreanas?" nombra "botanas"). Vacío en todo lo demás: ingredientes ("nopal", "miltomate"), lugares ("librería", "patio"), acciones ("¿Comer o leer?", "Ella pidió probar"), animales, personas, horarios, números, bromas y palabras generales ("postre", "comida", "menú", "antojo", "plato", "tazón").
- foto: el número de otra foto cuya descripción diga eso mismo, si la descripción de SU foto no lo dice y esa otra no la usa otra escena de la publicación. Si ninguna lo dice, vacío. Una foto parecida no sirve.`;
const ESQ = { type: 'object', required: ['escenas'], properties: { escenas: { type: 'array', items: { type: 'object', required: ['publicacion', 'escena', 'nombra'], properties: {
  publicacion: { type: 'number' }, escena: { type: 'number' }, nombra: { type: 'string' }, foto: { type: 'string' } } } } } };
// Las frases las escribe el mismo modelo que escribe las publicaciones: el que revisa copiaba los ejemplos ("¿Lo dices *coreanas*?", 23-dic-2026).
const FRASES = `Corriges las palabras que salen en pantalla en los videos de un negocio de México. En cada caso la frase parece nombrar algo que su foto no muestra.
- va_bien: true si la foto SÍ muestra eso, aunque su descripción lo diga con otras palabras ("fideos" y "japchae"); si es un ingrediente del platillo que se ve; o si es un lugar, una acción o una broma y nadie esperaría verlo en la foto. Ante la duda, true: la frase original suele ser mejor. Entonces deja frase vacía. Es false solo cuando el dueño diría "ese no es ese platillo".
- frase: si no lo muestra, escribe la que va en su lugar: de 2 a 5 palabras, máximo 36 letras, con la palabra clave entre *asteriscos*. Debe entenderse sola, sonar natural y acompañar lo que la voz dice en ese momento, sin nombrar el platillo o producto que no se ve ni otro que tampoco se vea, y sin afirmar nada nuevo del negocio. Si la original cuenta ("Dos: …"), la nueva también. No repitas las frases de las otras escenas.`;
const ESQ_FRASES = { type: 'object', required: ['casos'], properties: { casos: { type: 'array', items: { type: 'object', required: ['caso', 'va_bien', 'frase'], properties: { caso: { type: 'number' }, va_bien: { type: 'boolean' }, frase: { type: 'string' } } } } } };
/** Con otra versión, lo que todavía no tiene su video se revisa de nuevo. */
export const PANTALLAS_V = 4;
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const raices = (t) => plano(t).split(' ').filter((w) => w.length > 3).map((w) => w.replace(/e?s$/, ''));
// La IA dio por buena la foto de un bibimbap para "rapokki con queso" (23-dic-2026): se comprueba con las palabras. De cada cosa cuenta
// la primera ("rapokki", no "queso"): "panes, refrescos" son dos.
const cosas = (t) => String(t || '').split(/[,;/]|\s(?:y|e|o)\s/).map((x) => raices(x)[0]).filter(Boolean);
const dice = (texto, nombra) => { const t = new Set(raices(texto)); return cosas(nombra).some((w) => t.has(w)); };
const muestra = (texto, nombra) => { const t = new Set(raices(texto)); return cosas(nombra).every((w) => t.has(w)); };

/** Cambia la foto o la frase de las escenas que nombran algo que su foto no muestra. Modifica `ps` y las deja marcadas. → [n] cambiadas */
export async function acomodarPantallas(ps, m, { pedir = pedirJSON, log = () => {}, comprueba = inventos } = {}) {
  const de = new Map(m.fotos.map((f) => [String(f.id), f])), cambiadas = [], casos = [];
  const ve = (id) => { const f = de.get(String(id)); return f && (f.nombre || f.que) ? `${f.nombre ? `${f.nombre}. ` : ''}${f.que || ''}` : 'sin descripción'; };
  const nuevas = new Map(ps.map((p) => [p, structuredClone(p)])), notas = new Map(ps.map((p) => [p, []]));
  // 1) Qué nombra cada escena. Si otra foto lo muestra, se cambia la foto; lo comprueba el código.
  for (let i = 0; i < ps.length; i += 5) {
    const lote = ps.slice(i, i + 5);
    const r = await pedir({ system: m.belleza ? paraSalon(SISTEMA, PANTALLA) : SISTEMA, schema: ESQ, max_tokens: 4000, timeoutMs: 120000,
      contenido: `FOTOS DEL NEGOCIO\n${m.fotos.map((f) => `Foto ${f.id}: ${ve(f.id)}`).join('\n')}\n\n${lote.map((p, k) => `PUBLICACIÓN ${k + 1} (${p.tema})\n${p.escenas.map((e, j) => `Escena ${j + 1}. Foto ${e.foto}: ${ve(e.foto)} | pantalla: ${e.pantalla} | voz: ${e.voz}`).join('\n')}`).join('\n\n')}` }).catch((e) => { log(`pantallas sin revisar: ${e.message}`); return null; });
    for (const c of listaDe(r?.data, 'escenas')) {
      const p = lote[Number(c.publicacion) - 1], x = nuevas.get(p), e = x?.escenas[Number(c.escena) - 1], otra = String(c.foto || '').replace(/\D/g, '');
      if (!e || !cosas(c.nombra).length || !dice(e.pantalla.replace(/(?<=\p{L})-(?=\p{L})/gu, ''), c.nombra) || muestra(ve(e.foto), c.nombra)) continue;
      if (otra && de.has(otra) && muestra(ve(otra), c.nombra) && !x.escenas.some((y) => String(y.foto) === otra)) { notas.get(p).push(`"${e.pantalla}" pasa a la foto ${otra}`); e.foto = otra; }
      else casos.push({ p, x, e, nombra: c.nombra });
    }
  }
  // 2) Las que se quedan sin foto llevan otra frase, todas en una sola petición.
  if (casos.length) {
    const r = await redactando(pedir, log)({ system: m.belleza ? paraSalon(FRASES, FRASE) : FRASES, schema: ESQ_FRASES,
      contenido: casos.map((c, i) => `CASO ${i + 1}\nTexto de la publicación: ${c.p.texto.slice(0, 500)}\nEscenas: ${c.x.escenas.map((e) => `${e === c.e ? '>> ' : ''}"${e.pantalla}" (voz: ${e.voz})`).join(' | ')}\nFrase por corregir: "${c.e.pantalla}". Nombra: ${c.nombra}. Su foto: ${ve(c.e.foto)}`).join('\n\n') }).catch((e) => { log(`frases sin escribir: ${e.message}`); return null; });
    for (const y of listaDe(r?.data, 'casos')) {
      const c = casos[Number(y.caso) - 1], frase = sinGuion(y.frase).trim();
      if (!c || y.va_bien === true || !frase || frase === c.e.pantalla || dice(frase, c.nombra)) continue;
      notas.get(c.p).push(`"${c.e.pantalla}" → "${frase}"`); c.e.pantalla = frase;
    }
  }
  // 3) Una frase nueva pasa por lo mismo que las demás; si trae un problema que la anterior no tenía, se queda la anterior y la operadora ve el aviso.
  for (const p of ps) {
    const x = nuevas.get(p);
    p.pantallas = PANTALLAS_V;
    if (!notas.get(p).length) continue;
    const { pantallas: _, ...previo } = p, antes = new Set(revisar(previo, m)), mal = revisar(x, m).filter((t) => !antes.has(t)), otras = x.escenas.filter((e, j) => e.pantalla !== p.escenas[j].pantalla).map((e) => e.pantalla.replace(/\*/g, ''));
    const inv = mal.length || !otras.length ? [] : ((await comprueba([x], m, { pedir }).catch(() => [null]))[0] || ['no se pudo comprobar']).filter((t) => t === 'no se pudo comprobar' || otras.some((o) => o.includes(String(t).replace(/\*/g, ''))));
    if (mal.length || inv.length) { log(`${p.n} pantalla sin cambiar: ${[...mal, ...inv].join('; ')}`); continue; }
    p.escenas = x.escenas; cambiadas.push(p.n);
    log(`${p.n} pantalla: ${notas.get(p).join('; ')}`);
  }
  return cambiadas;
}

/** "postre" y "postres" son lo mismo: raices() deja uno en "postre" y el otro en "postr". */
const cortas = (t) => raices(t).map((w) => w.replace(/(?<=.{3})e$/, ''));
// Lo que casi cualquier foto tiene o casi cualquiera dice: que las dos digan "mesa" o "mañana" no hace que una frase vaya con esa foto.
const DE_FONDO = new Set(cortas(`mesa mostrador estante estantería plato platos taza vaso tazón madera interior local lugar fondo junto sobre varios varias grande pequeño blanco blanca negro negra color colores exterior persona personas
  mañana tarde noche semana casa cliente clientes clienta trabajo servicio desayuno comida cena menú puerta abierta abierto entrada mujer hombre salón espejo cabello silla sillas para como desde hasta cada todo toda algo menos nada tiene tienen están hacer`));
/**
 * Cada frase, sobre la foto de lo que dice. En Café Orgánico (30-dic-2026) la voz decía "barras de proteína y frutos secos" sobre los estantes de café, y la
 * foto de las barras salía en la otra escena. Solo cambia la escena cuya foto no muestra nada de lo que se oye, y solo por otra que muestre dos cosas o más;
 * si esa ya sale en la escena de al lado, se queda en pantalla. Lo que se niega ("aquí no hay papas") y el nombre del negocio no cuentan.
 * `abren`: con cuáles abren las que se ven junto a esta; no abre con ninguna de esas. → ¿cambió? (modifica p)
 */
export function fotoDeCadaFrase(p, m, { abren = [] } = {}) {
  if (m.belleza) return false; // en un salón casi todo se dice con otra palabra que la de la foto ("manicura" y "uñas"): ganaba la de unos pies con esmalte rojo
  const es = p?.escenas || [], deFoto = new Map(m.fotos.map((f) => [String(f.id), new Set(cortas(`${f.nombre || ''} ${f.que || ''}`).filter((w) => !DE_FONDO.has(w)))])), nombre = plano(m.nombre), suNombre = new Set(cortas(m.nombre)), ya = new Set(abren.map(String));
  let cambio = false;
  for (const [i, e] of es.entries()) {
    const suya = String(e.foto), oye = ` ${plano(`${e.pantalla} . ${e.voz}`.replace(/(?<!\p{L})(?:no|ni|sin|nunca|tampoco)(?!\p{L})[^.,;:?!]*/giu, ' '))} `.replaceAll(` ${nombre} `, ' ');
    const todas = new Set(cortas(oye).filter((w) => !DE_FONDO.has(w))), dichas = [...todas].filter((w) => !suNombre.has(w));
    const va = (id) => dichas.filter((w) => deFoto.get(id)?.has(w)).length;
    if (!deFoto.has(suya) || [...todas].some((w) => deFoto.get(suya).has(w))) continue; // la suya ya muestra algo de lo que dice
    // La que llena la pantalla no se cambia por una que no.
    const cabe = (id) => id !== suya && va(id) >= 2 && !(i === 0 && ya.has(id)) && (!m.llenan?.size || !m.llenan.has(suya) || m.llenan.has(id)) && es.every((x, k) => String(x.foto) !== id || Math.abs(k - i) === 1);
    const otra = [...deFoto.keys()].filter(cabe).sort((a, b) => va(b) - va(a) || es.some((x) => String(x.foto) === a) - es.some((x) => String(x.foto) === b))[0];
    if (otra) { e.foto = otra; cambio = true; }
  }
  return cambio;
}

/** Lo que el revisor cita entre comillas es un pedazo de lo que dice la voz y no está en los textos de pantalla: son los subtítulos, que salen de dos o tres palabras. */
export function esSubtitulo(falla, p) {
  const citas = [...String(falla || '').matchAll(/(?<![\p{L}\d])['"“‘«]([^'"“”‘’«»]{3,}?)['"”’»]/gu)].map((x) => plano(x[1])).filter(Boolean);
  if (!citas.length) return false;
  const voz = plano([...p.escenas.map((e) => e.voz), p.cta?.voz].join(' ')), pantalla = plano([...p.escenas.map((e) => e.pantalla), p.cta?.titulo, p.cta?.accion].join(' '));
  return voz.includes(citas[0]) && !citas.some((c) => pantalla.includes(c));
}
