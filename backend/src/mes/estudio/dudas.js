// Qué pregunta la gente en los comentarios (27-dic-2026). Solo se guarda el tema y cuántas personas lo preguntaron: ni quién, ni lo que escribió.
// Los comentarios pasan por la memoria mientras se cuentan y ahí se quedan.
import * as pdb from '../../prospectos/db.js';
import { norm } from './giros.js';

const COMUNES = [
  ['Cuánto cuesta', /\b(precios?|costos?|cuanto (cuesta|vale|sale|es|cobran|esta|seria)|en cuanto|presupuesto|cotizacion|tarifas?|a como)\b/],
  ['Dónde está', /\b(donde (es|esta|estan|queda|quedan|se ubican?)|ubicacion|direccion|en que (ciudad|parte|zona)|como llego|de donde son)\b/],
  ['Qué días y horarios hay', /\b(horarios?|a que hora|que dias|abren|cierran|abierto)\b/],
  ['Si hay lugar o fechas', /\b(disponib\w*|fechas?|hay lugar|tienen (libre|lugar|fecha)|para (el|que) (dia|mes|fecha)|reservacion(es)?|como (reservo|aparto|agendo))\b/],
  ['Cómo pedir informes', /\b(informes|info|informacion|mas informacion|whats\w*|telefono|numero|contacto|mandan? (dm|mensaje))\b/],
  ['Cómo se paga', /\b(aceptan (tarjeta|transferencia)|meses sin intereses|anticipo|a pagos|formas? de pago|factura\w*)\b/],
  ['Si hacen envíos', /\b(envios?|a domicilio|mandan a|llegan a|entregan)\b/],
];
/** Una sola palabra ("Precio", "Info") también es una pregunta; una frase larga solo cuenta si pregunta de verdad. */
const pregunta = (t, x) => /[¿?]/.test(t) || x.split(' ').length <= 6 || /\b(me (das|dan|pasas|pasan|podrian?|interesa)|quisiera|quiero (saber|info)|podrian?|cuanto|cuantas|cuantos|donde)\b/.test(x);
/** Qué se pregunta en un comentario. → [duda] */
export function dudasDe(texto, giro) {
  const x = norm(texto);
  if (!x || !pregunta(String(texto), x)) return [];
  return [...(giro?.dudas || []), ...COMUNES].filter(([, es]) => es.test(x)).map(([d]) => d);
}
/**
 * comentarios: [{ texto, quien, de, dueno }] de una o varias publicaciones. Cada persona cuenta una vez por duda y publicación; lo que contesta el
 * dueño no cuenta. → { leidos, dudas: [{ duda, personas, publicaciones }] }
 */
export function contarDudas(comentarios, giro) {
  const g = new Map(); let leidos = 0;
  for (const c of comentarios) {
    if (!c?.texto || (c.quien && c.dueno && norm(c.quien) === norm(c.dueno))) continue;
    leidos++;
    for (const d of dudasDe(c.texto, giro)) { const x = g.get(d) || { p: new Set(), de: new Set() }; x.p.add(`${c.de}|${c.quien || leidos}`); x.de.add(c.de); g.set(d, x); }
  }
  return { leidos, dudas: [...g].map(([duda, x]) => ({ duda, personas: x.p.size, publicaciones: x.de.size })).sort((a, b) => b.personas - a.personas) };
}
/** Suma dos conteos: el del mes y los que trae gratis la búsqueda de cada semana. */
export function juntarDudas(...l) {
  const g = new Map(); let leidos = 0;
  for (const c of l.filter(Boolean)) { leidos += c.leidos || 0; for (const d of c.dudas || []) { const x = g.get(d.duda) || { duda: d.duda, personas: 0, publicaciones: 0 }; x.personas += d.personas; x.publicaciones += d.publicaciones; g.set(d.duda, x); } }
  return { leidos, dudas: [...g.values()].sort((a, b) => b.personas - a.personas) };
}

/** Lo que dicen las reseñas de Google de los negocios del giro que ya se leyeron (mes/resenas.js). No lee ninguna nueva: cada lectura se paga. → { negocios, elogios, dudas } */
export async function deResenas(ids) {
  if (!ids.length || !(await pdb.q(`SELECT to_regclass('prospeccion.resenas_google') AS t`)).rows[0].t) return { negocios: 0, elogios: [], dudas: [] };
  const filas = (await pdb.q('SELECT resumen FROM prospeccion.resenas_google WHERE negocio_id = ANY($1) AND resumen IS NOT NULL', [ids])).rows, e = new Map(), d = new Map();
  const suma = (m, k, n) => { const c = norm(k); if (!c) return; const x = m.get(c) || { que: String(k).slice(0, 80), negocios: 0, veces: 0 }; x.negocios++; x.veces += Number(n) || 1; m.set(c, x); };
  for (const { resumen: r } of filas) { for (const x of r.elogios || []) suma(e, x.tema, x.cuantas); for (const x of [...(r.dudas || []), ...(r.sinRespuesta || [])]) suma(d, x.duda, x.cuantas); }
  const orden = (m) => [...m.values()].sort((a, b) => b.negocios - a.negocios || b.veces - a.veces).slice(0, 6);
  return { negocios: filas.length, elogios: orden(e), dudas: orden(d) };
}
