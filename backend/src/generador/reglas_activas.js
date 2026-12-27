// Reglas del generador que salen de los pedidos de la operadora (27-dic-2026, Sebastián: tocar "Al generador" aplica la
// regla de verdad). Las escribe, prueba y enciende prospectos/reglas_generador.js; aquí solo se guardan en memoria y se
// aplican. Una regla puede hacer hasta cuatro cosas:
//   textos       cambia una palabra por otra en lo que se lee de la página ("bacon" → "tocino")
//   css          estilos para una plantilla (por su letra)
//   instruccion  indicación para la IA que pone nombre a las fotos ('nombres') o escribe los textos ('textos')
//   revision     algo que la revisión con IA comprueba en cada página nueva y manda corregir si no se cumple
// Las páginas ya hechas no cambian: cada propuesta guarda las reglas con que nació (brief.marca.propuestas.reglas) y la
// página lleva sus números en <meta name="tw-reglas">; la revisión solo le exige a cada página las suyas.
import { cambiarTextos } from '../prospectos/texto_literal.js';

let ACTIVAS = [];
/** Reemplaza las reglas en memoria: [{id, regla, efecto: {textos, css, instruccion, donde, revision}}]. */
export function fijarReglas(filas = []) { ACTIVAS = filas.filter((f) => f?.id && f.efecto && typeof f.efecto === 'object').map((f) => ({ id: Number(f.id), regla: String(f.regla || ''), efecto: f.efecto })); }
export const reglasActivas = () => ACTIVAS;

/** Lo que se guarda en la propuesta para volver a armar la página igual (sin lo que solo sirve al generarla). */
export const paraPropuesta = (reglas = ACTIVAS) => reglas.map(({ id, efecto: e }) => ({ id, ...(e.textos?.length ? { textos: e.textos } : {}), ...(e.css?.length ? { css: e.css } : {}) }));

/** Indicaciones vigentes para la IA de `donde` ('nombres' | 'textos'), listas para pegarse al final de su instrucción. */
export function instrucciones(donde, reglas = ACTIVAS) {
  const xs = reglas.filter((r) => r.efecto.instruccion && (r.efecto.donde || []).includes(donde)).map((r) => `- ${r.efecto.instruccion}`);
  return xs.length ? `\n\nREGLAS DEL DUEÑO DEL GENERADOR (mandan sobre lo anterior si chocan; nunca inventes datos para cumplirlas):\n${xs.join('\n')}` : '';
}

const RE_META = /<meta name="tw-reglas" content="([\d,]*)">/;
/** Números de las reglas con que nació una página. */
export const reglasDe = (html) => ((String(html || '').match(RE_META) || [])[1] || '').split(',').filter(Boolean).map(Number);
/** Lo que la revisión con IA debe comprobar en esta página: solo sus reglas y solo si siguen activas. */
export function revisionesDe(html, reglas = ACTIVAS) {
  const ids = new Set(reglasDe(html));
  return ids.size ? reglas.filter((r) => ids.has(r.id) && r.efecto.revision).map((r) => ({ id: r.id, texto: r.efecto.revision })) : [];
}
/** Texto para la IA que revisa, y lo que contestó → motivos. */
export const textoRevisiones = (revs) => (revs.length ? `\nREGLAS DEL DUEÑO (cada una con su número). En "reglas_incumplidas" pon solo los números de las que esta página CLARAMENTE no cumple en lo que se ve en las capturas; si no se alcanza a ver, no la pongas:\n${revs.map((r) => `${r.id}. ${r.texto}`).join('\n')}` : '');
export const ESQUEMA_REVISIONES = { type: 'array', items: { type: 'integer' }, description: 'Números de las REGLAS DEL DUEÑO que la página claramente no cumple. Vacío si cumple todas o no hay.' };
export function motivosDe(revs, incumplidas) {
  const n = new Set((Array.isArray(incumplidas) ? incumplidas : []).map(Number));
  return revs.filter((r) => n.has(r.id)).map((r) => `regla ${r.id} del dueño: ${r.texto}`);
}

/**
 * Página con sus reglas. `proteger`: textos que nunca se tocan (el nombre del negocio y lo que escribieron sus clientes).
 * Sin reglas regresa el mismo HTML.
 */
export function conReglas(html, letra, reglas = [], { proteger = [] } = {}) {
  if (!html || !reglas.length) return html;
  let h = String(html).replace(/<style data-reglas="[\d,]*">[\s\S]*?<\/style>\n?/g, '').replace(new RegExp(`${RE_META.source}\\n?`, 'g'), '');
  const pares = reglas.flatMap((r) => r.textos || []);
  if (pares.length) h = cambiarTextos(h, pares, { proteger });
  const css = reglas.flatMap((r) => (r.css || []).filter((c) => c.letra === letra).map((c) => ({ id: r.id, css: c.css })));
  const bloque = `<meta name="tw-reglas" content="${reglas.map((r) => r.id).join(',')}">\n${css.length ? `<style data-reglas="${css.map((c) => c.id).join(',')}">\n${css.map((c) => c.css).join('\n')}\n</style>\n` : ''}`;
  const i = h.indexOf('</head>');
  return i < 0 ? bloque + h : h.slice(0, i) + bloque + h.slice(i);
}

/** Lo que no se toca de un negocio. */
export const protegidosDe = (brief = {}) => [brief.negocio?.nombre, ...(brief.confianza?.testimonios || []).map((t) => t?.texto)].map((x) => String(x || '').trim()).filter((x) => x.length > 2);

/** CSS de una regla, sin nada peligroso: no trae archivos, no escribe texto, no esconde contenido ni toca la página entera. */
export function cssDeRegla(css) {
  let c = String(css || '').slice(0, 5000).replace(/<[^>]*>/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;?/gi, '').replace(/@charset[^;]*;?/gi, '');
  const MALA = /url\s*\(|expression\s*\(|javascript:|behavior\s*:|-moz-binding/i, ESCONDE = /display\s*:\s*none|visibility\s*:\s*(hidden|collapse)|opacity\s*:\s*0?(\.0+)?\s*(!important\s*)?$|font-size\s*:\s*0|content\s*:\s*(?!(""|''|none|normal)\s*(!important\s*)?$)/i;
  c = c.replace(/([^{}@;]+)\{([^{}]*)\}/g, (m, sel, decl) => {
    const s = sel.trim();
    // Cada selector necesita una clase, un id o un atributo: "img{…}" o "body{…}" cambiarían la página entera.
    if (!s || s.split(',').some((x) => !/[.#[]/.test(x.replace(/:[\w-]+(\([^)]*\))?/g, '')))) return '';
    const fondo = s.split(',').every((x) => /canvas|::(before|after)\s*$/.test(x));
    const keep = decl.split(';').map((d) => d.trim()).filter((d) => /^[\w-]+\s*:/.test(d) && !MALA.test(d) && (fondo ? !/^content\s*:/i.test(d) || /^content\s*:\s*(""|''|none)/i.test(d) : !ESCONDE.test(d)));
    return keep.length ? `${s}{${keep.join(';')}}` : '';
  });
  c = c.replace(/@media[^{]*\{\s*\}/g, '').trim();
  return (c.match(/\{/g) || []).length === (c.match(/\}/g) || []).length ? c : '';
}
