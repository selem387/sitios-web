// Lo que dice la pantalla va con la foto que se ve (23-dic-2026, Korean Grill: "Rapokki con queso" sobre un bibimbap y "¿Botanas
// coreanas?" sobre un postre). Se revisa con el texto, antes de hacer el video: cambiar una frase aquí no cuesta casi nada y
// hacer el video otra vez tarda minutos. La voz sí puede nombrar lo que no sale en la foto.
import { pedirJSON } from '../entrevista/claude.js';
import { inventos, listaDe, revisar, sinGuion } from './guion.js';

const SISTEMA = `Revisas los videos de un negocio antes de hacerlos. Cada escena tiene una foto (te la describo) y unas palabras en pantalla encima de ella.
Regresa un renglón por CADA escena, en orden y sin saltarte ninguna:
- nombra: el platillo, bebida, ingrediente, producto u objeto concreto que nombran sus palabras en pantalla ("Rapokki con queso" nombra "rapokki"; "Panes y refrescos" nombra "panes, refrescos"; "¿Botanas coreanas?" nombra "botanas"). Vacío si no nombra ninguno: preguntas, invitaciones, bromas, opiniones, horarios, direcciones, números y palabras generales ("postre", "comida", "menú", "antojo", "plato", "tazón").
- se_ve: true si la descripción de SU foto dice eso mismo. Si dice otro platillo, otro producto o solo el lugar, es false. No adivines: lo que la descripción no dice, no se ve.
Solo cuando nombra algo y se_ve es false, llena también:
- foto: el número de otra foto cuya descripción SÍ diga eso mismo y que no use otra escena de esa publicación. Si ninguna lo dice, vacío. Una foto parecida no sirve.
- pantalla: siempre, una frase de respaldo de 2 a 5 palabras, máximo 36 letras, con la palabra clave entre *asteriscos*, que siga el hilo de la voz SIN nombrar eso ni otro producto que no se vea en su foto. No afirmes nada nuevo del negocio. Ejemplos: "¿Lo dices *completo*?", "También se *lleva*", "Eso dijo *Mariana*".`;
const ESQ = { type: 'object', required: ['escenas'], properties: { escenas: { type: 'array', items: { type: 'object', required: ['publicacion', 'escena', 'nombra', 'se_ve'], properties: {
  publicacion: { type: 'number' }, escena: { type: 'number' }, nombra: { type: 'string' }, se_ve: { type: 'boolean' }, foto: { type: 'string' }, pantalla: { type: 'string' } } } } } };
/** Con otra versión, lo que todavía no tiene su video se revisa de nuevo. */
export const PANTALLAS_V = 2;
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const raices = (t) => plano(t).split(' ').filter((w) => w.length > 3).map((w) => w.replace(/e?s$/, ''));
// La IA dio por buena la foto de un bibimbap para "rapokki con queso" (23-dic-2026): se comprueba con las palabras. De cada cosa cuenta
// la primera ("rapokki", no "queso"): "panes, refrescos" son dos.
const cosas = (t) => String(t || '').split(/[,;/]|\s(?:y|e|o)\s/).map((x) => raices(x)[0]).filter(Boolean);
const dice = (texto, nombra) => { const t = new Set(raices(texto)); return cosas(nombra).some((w) => t.has(w)); };
const muestra = (texto, nombra) => { const t = new Set(raices(texto)); return cosas(nombra).every((w) => t.has(w)); };

/** Cambia la foto o la frase de las escenas que nombran algo que su foto no muestra. Modifica `ps` y las deja marcadas. → [n] cambiadas */
export async function acomodarPantallas(ps, m, { pedir = pedirJSON, log = () => {}, comprueba = inventos } = {}) {
  const de = new Map(m.fotos.map((f) => [String(f.id), f])), cambiadas = [];
  const ve = (id) => { const f = de.get(String(id)); return f && (f.nombre || f.que) ? `${f.nombre ? `${f.nombre}. ` : ''}${f.que || ''}` : 'sin descripción'; };
  for (let i = 0; i < ps.length; i += 5) {
    const lote = ps.slice(i, i + 5);
    try {
      const r = await pedir({ system: SISTEMA, schema: ESQ, max_tokens: 4000, timeoutMs: 120000,
        contenido: `FOTOS DEL NEGOCIO\n${m.fotos.map((f) => `Foto ${f.id}: ${ve(f.id)}`).join('\n')}\n\n${lote.map((p, k) => `PUBLICACIÓN ${k + 1} (${p.tema})\n${p.escenas.map((e, j) => `Escena ${j + 1}. Foto ${e.foto}: ${ve(e.foto)} | pantalla: ${e.pantalla} | voz: ${e.voz}`).join('\n')}`).join('\n\n')}` });
      for (const [k, p] of lote.entries()) {
        const x = structuredClone(p), notas = [];
        for (const c of listaDe(r.data, 'escenas').filter((y) => Number(y.publicacion) === k + 1 && y.se_ve === false && cosas(y.nombra).length)) {
          const e = x.escenas[Number(c.escena) - 1], otra = String(c.foto || '').replace(/\D/g, ''), frase = sinGuion(c.pantalla).trim();
          if (!e || !dice(e.pantalla.replace(/(?<=\p{L})-(?=\p{L})/gu, ''), c.nombra) || muestra(ve(e.foto), c.nombra)) continue;
          if (otra && de.has(otra) && muestra(ve(otra), c.nombra) && !x.escenas.some((y) => String(y.foto) === otra)) { notas.push(`"${e.pantalla}" pasa a la foto ${otra}`); e.foto = otra; }
          else if (frase && frase !== e.pantalla && !dice(frase, c.nombra)) { notas.push(`"${e.pantalla}" → "${frase}"`); e.pantalla = frase; }
        }
        if (!notas.length) continue;
        // Una frase nueva pasa por lo mismo que las demás; si trae un problema que la anterior no tenía, se queda la anterior y la operadora ve el aviso.
        const antes = new Set(revisar(p, m)), mal = revisar(x, m).filter((t) => !antes.has(t));
        const inv = mal.length ? [] : ((await comprueba([x], m, { pedir }))[0] || ['no se pudo comprobar']).filter((t) => x.escenas.some((e, j) => e.pantalla !== p.escenas[j].pantalla && e.pantalla.replace(/\*/g, '').includes(String(t).replace(/\*/g, ''))) || t === 'no se pudo comprobar');
        if (mal.length || inv.length) { log(`${p.n} pantalla sin cambiar: ${[...mal, ...inv].join('; ')}`); continue; }
        p.escenas = x.escenas; cambiadas.push(p.n);
        log(`${p.n} pantalla: ${notas.join('; ')}`);
      }
    } catch (e) { log(`pantallas sin revisar: ${e.message}`); }
    for (const p of lote) p.pantallas = PANTALLAS_V;
  }
  return cambiadas;
}

/** Lo que el revisor cita entre comillas es un pedazo de lo que dice la voz y no está en los textos de pantalla: son los subtítulos, que salen de dos o tres palabras. */
export function esSubtitulo(falla, p) {
  const citas = [...String(falla || '').matchAll(/(?<![\p{L}\d])['"“‘«]([^'"“”‘’«»]{3,}?)['"”’»]/gu)].map((x) => plano(x[1])).filter(Boolean);
  if (!citas.length) return false;
  const voz = plano([...p.escenas.map((e) => e.voz), p.cta?.voz].join(' ')), pantalla = plano([...p.escenas.map((e) => e.pantalla), p.cta?.titulo, p.cta?.accion].join(' '));
  return voz.includes(citas[0]) && !citas.some((c) => pantalla.includes(c));
}
