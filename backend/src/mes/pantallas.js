// Lo que dice la pantalla va con la foto que se ve (23-dic-2026, Korean Grill: "Rapokki con queso" sobre un bibimbap y "¿Botanas
// coreanas?" sobre un postre). Se revisa con el texto, antes de hacer el video: cambiar una frase aquí no cuesta casi nada y
// hacer el video otra vez tarda minutos. La voz sí puede nombrar lo que no sale en la foto.
import { pedirJSON } from '../entrevista/claude.js';
import { inventos, listaDe, revisar, sinGuion } from './guion.js';

const SISTEMA = `Revisas los videos de un negocio antes de hacerlos. Cada escena tiene una foto (te la describo) y unas palabras en pantalla encima de ella.
Marca SOLO las escenas donde las palabras en pantalla nombran un platillo, bebida, producto o ingrediente concreto que NO aparece en la descripción de su foto (dice "Rapokki con queso" y la foto es un bibimbap; dice "Panes y refrescos" y la foto es un helado o la fachada).
NO marques preguntas, invitaciones, bromas, opiniones, frases de una reseña que no nombran un platillo, horarios, direcciones, números ni palabras generales ("postre", "comida", "menú", "antojo"): esas van con cualquier foto.
De cada escena marcada:
- foto: el número de otra foto de la lista que SÍ muestre lo que dice la pantalla y que no use otra escena de esa publicación. Si no hay ninguna, déjalo vacío.
- pantalla: si no hay otra foto, la frase nueva: de 2 a 5 palabras, máximo 36 letras, con la palabra clave entre *asteriscos*, que siga el hilo de la voz y del texto SIN nombrar nada que no se vea en su foto. No afirmes nada nuevo del negocio.
Si todas van bien, regresa la lista vacía.`;
const ESQ = { type: 'object', required: ['cambios'], properties: { cambios: { type: 'array', items: { type: 'object', required: ['publicacion', 'escena', 'nombra'], properties: {
  publicacion: { type: 'number' }, escena: { type: 'number' }, nombra: { type: 'string', description: 'lo que nombra y no se ve' }, foto: { type: 'string' }, pantalla: { type: 'string' } } } } } };

/** Cambia la foto o la frase de las escenas que nombran algo que su foto no muestra. Modifica `ps` y las deja marcadas. → [n] cambiadas */
export async function acomodarPantallas(ps, m, { pedir = pedirJSON, log = () => {}, comprueba = inventos } = {}) {
  const de = new Map(m.fotos.map((f) => [String(f.id), f])), cambiadas = [];
  const ve = (id) => { const f = de.get(String(id)); return f && (f.nombre || f.que) ? `${f.nombre ? `${f.nombre}. ` : ''}${f.que || ''}` : 'sin descripción'; };
  for (let i = 0; i < ps.length; i += 5) {
    const lote = ps.slice(i, i + 5);
    try {
      const r = await pedir({ system: SISTEMA, schema: ESQ, max_tokens: 2500, timeoutMs: 120000,
        contenido: `FOTOS DEL NEGOCIO\n${m.fotos.map((f) => `Foto ${f.id}: ${ve(f.id)}`).join('\n')}\n\n${lote.map((p, k) => `PUBLICACIÓN ${k + 1} (${p.tema})\n${p.escenas.map((e, j) => `Escena ${j + 1}. Foto ${e.foto}: ${ve(e.foto)} | pantalla: ${e.pantalla} | voz: ${e.voz}`).join('\n')}`).join('\n\n')}` });
      for (const [k, p] of lote.entries()) {
        const x = structuredClone(p), notas = [];
        for (const c of listaDe(r.data, 'cambios').filter((y) => Number(y.publicacion) === k + 1)) {
          const e = x.escenas[Number(c.escena) - 1], otra = String(c.foto || '').replace(/\D/g, ''), frase = sinGuion(c.pantalla).trim();
          if (!e) continue;
          if (otra && de.has(otra) && ve(otra) !== 'sin descripción' && !x.escenas.some((y) => String(y.foto) === otra)) { notas.push(`"${e.pantalla}" pasa a la foto ${otra}`); e.foto = otra; }
          else if (frase && frase !== e.pantalla) { notas.push(`"${e.pantalla}" → "${frase}"`); e.pantalla = frase; }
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
    for (const p of lote) p.pantallas = true;
  }
  return cambiadas;
}

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
/** Lo que el revisor cita entre comillas es un pedazo de lo que dice la voz y no está en los textos de pantalla: son los subtítulos, que salen de dos o tres palabras. */
export function esSubtitulo(falla, p) {
  const citas = [...String(falla || '').matchAll(/(?<![\p{L}\d])['"“‘«]([^'"“”‘’«»]{3,}?)['"”’»]/gu)].map((x) => plano(x[1])).filter(Boolean);
  if (!citas.length) return false;
  const voz = plano([...p.escenas.map((e) => e.voz), p.cta?.voz].join(' ')), pantalla = plano([...p.escenas.map((e) => e.pantalla), p.cta?.titulo, p.cta?.accion].join(' '));
  return voz.includes(citas[0]) && !citas.some((c) => pantalla.includes(c));
}
