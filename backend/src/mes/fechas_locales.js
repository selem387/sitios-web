// Fechas de Mérida para las publicaciones (23-dic-2026, Sebastián: "un calendario de Mérida hecho una vez al mes para todos").
// Las 30 se escriben antes de saber cuándo empiezan y sirven cualquier día (guion.js, CADUCA). Aquí se les suman hasta dos que sí hablan
// de una fecha, cuando ya se sabe en qué días caen: al contratar (con al menos 4 días de margen) y desde el segundo bloque de 30.
//
// La lista vive en fechas_locales.json y se revisa una vez al mes. Solo se usa lo que tiene confirmada=true, que quiere decir que la
// fecha se comprobó en su fuente oficial, o que es la misma todos los años. Interruptor 'fechas_locales' (automaticos.js), APAGADO.
// Nunca se dice que el negocio participa en el evento: no lo sabemos.
import fs from 'node:fs';
import { DE_COMIDA } from './horarios.js';
import { esFecha, sumarDias } from './fechas.js';

export const POR_BLOQUE = 2, MARGEN = 4;
const LISTA = JSON.parse(fs.readFileSync(new URL('./fechas_locales.json', import.meta.url), 'utf8'));
export const lista = () => LISTA.fechas;
export const revisado = () => LISTA.revisado;
/** Las fiestas confirmadas que vienen, sin contar eventos de la ciudad: en ellas entran las ideas especiales del estudio (estudio/especial.js). */
export const proximas = (hoy, fechas = LISTA.fechas) => fechas.filter((x) => x.confirmada && x.ocasion && x.hasta >= hoy).sort((a, b) => a.desde.localeCompare(b.desde));
/** ¿Pasaron más de 35 días desde la última revisión? */
export const vieja = (hoy, r = LISTA.revisado) => (Date.parse(hoy) - Date.parse(r)) / 86400e3 > 35;

/** Lo que está mal en una fecha de la lista. → [motivos] */
export const OCASIONES = ['reyes', 'candelaria', 'amor', 'madres', 'padre', 'nino', 'patrias', 'halloween', 'muertos', 'posadas', 'navidad'];
export function revisarFecha(x) {
  const mal = [];
  if (!/^[a-z0-9-]+$/.test(x.clave || '')) mal.push('clave');
  if (!esFecha(x.desde) || !esFecha(x.hasta) || x.hasta < x.desde) mal.push('desde y hasta');
  if (!/^https:\/\/([a-z0-9-]+\.)*(gob\.mx|uady\.mx|filey\.org)\//.test(x.fuente || '')) mal.push('la fuente no es oficial');
  if (!x.nombre || !x.cuando || !x.que || !Array.isArray(x.para) || !x.para.length) mal.push('faltan datos');
  if (typeof x.confirmada !== 'boolean') mal.push('confirmada');
  if (x.tipo === 'evento' ? x.ocasion : x.tipo === 'fija' && !OCASIONES.includes(x.ocasion)) mal.push('ocasion');
  // Lo que se va a publicar tiene que decir los mismos días que desde y hasta.
  const n = (String(x.cuando).match(/\d+/g) || []).map(Number), van = [...new Set([x.desde, x.hasta].map((f) => Number(String(f).slice(8))))];
  if (n.join() !== van.join()) mal.push('cuando no dice esos días');
  return mal;
}
export const lineaLocal = (x) => `Fecha local: ${x.nombre}, ${x.cuando}. ${x.que}`;
const leToca = (x, familia) => x.para.includes(familia) || (x.para.includes('comida*') && DE_COMIDA.has(familia));

/**
 * Las que le sirven a un negocio entre dos días, con el día en que saldría cada una: un poco antes si dura un día; si dura varios, desde
 * que empieza y nunca en el último tercio. → [{ ...fecha, sale, vence }]
 */
export function fechasPara(familia, desde, hasta, { fechas = LISTA.fechas, maximo = POR_BLOQUE } = {}) {
  const out = [], dias = new Set();
  for (const x of fechas.filter((y) => y.confirmada && leToca(y, familia)).sort((a, b) => a.para.includes(familia) === b.para.includes(familia) ? a.desde.localeCompare(b.desde) : a.para.includes(familia) ? -1 : 1)) {
    const largo = Math.round((Date.parse(x.hasta) - Date.parse(x.desde)) / 86400e3), tope = largo ? sumarDias(x.desde, Math.floor(largo * 2 / 3)) : x.hasta;
    let sale = [sumarDias(x.desde, -(x.antes || 0)), desde].sort().at(-1);
    while (dias.has(sale)) sale = sumarDias(sale, 1);
    if (sale > tope || sale > hasta) continue;
    dias.add(sale); out.push({ ...x, sale, vence: x.hasta });
    if (out.length >= maximo) break;
  }
  return out.sort((a, b) => a.sale.localeCompare(b.sale));
}

/** Lo que se guarda en la publicación: en qué día va, hasta cuándo sirve y de qué habla (así se puede rehacer aunque la lista ya haya cambiado). */
export const marca = (x) => ({ fecha: x.sale, vence: x.vence, fecha_local: { clave: x.clave, nombre: x.nombre, cuando: x.cuando, que: x.que, ...(x.aviso ? { aviso: x.aviso } : {}), ...(x.idea ? { idea: x.idea } : {}) } });
/** El material de una publicación que habla de una fecha la lleva consigo (guion.js la lee de aquí). */
export const conFecha = (m, p) => (p?.fecha_local ? { ...m, fecha_local: p.fecha_local } : m);

/** El nombre sin "Día de": "la Candelaria" y "la rosca de Reyes" también la nombran. */
const corto = (x) => x.nombre.replace(/^Día (de la|del|de) /, '');
// La voz dice los números con letra: "el catorce de febrero".
const DIA_LETRA = ['', 'uno|primero', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'diecis[eé]is', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintid[oó]s', 'veintitr[eé]s', 'veinticuatro', 'veinticinco', 'veintis[eé]is', 'veintisiete', 'veintiocho', 'veintinueve', 'treinta', 'treinta y uno'];
const PARTICIPA = /\b(participa(mos|remos)|somos (la )?sede|sede oficial|patrocin\w+|nuestro (stand|puesto)|(estaremos|vamos a estar|nos vemos|encu[eé]ntranos|b[uú]scanos) en (el|la|los) (m[eé]rida|carnaval|filey|feria|festival|evento)|aliad[oa]s? del?)\b/i;
// Lo que se antoja inventar para una fiesta: solo se dice si está en los datos del negocio.
const INVENTA = /\b(edici[oó]n (especial|limitada)|men[uú] (especial|navide[ñn]o|de temporada)|(platillo|sabor|bebida|postre|paquete)s? (especial(es)?|de temporada|navide[ñn][oa]s?)|nuevos? sabor(es)?|(taco|hamburguesa|pizza|latte|caf[eé]|roll|postre|c[oó]ctel)s? (especial(es)? )?de (reyes|la candelaria|san valent[ií]n|navidad|(d[ií]a de )?muertos|(la )?posadas?|esa fiesta)|inspirad[ao]s? en|(cena|evento|noche) especial)\b/gi;
// En una fiesta, "el café lo ponemos nosotros" se entiende como que invita el negocio (ensayo del 27-dic-2026); "nosotros ponemos la mesa", no.
const REGALA = /\b(?:el|la|los|las) (?!mesa|lugar|terraza|ambiente|m[uú]sica|espacio|calma|parte|sombra|buen)[a-zñáéíóú]+ (?:lo|la|los|las) ponemos nosotros\b|\bnosotros (?:te |les |le )?ponemos (?:el|la|los|las) (?!mesas?\b|lugar|terraza|ambiente|m[uú]sica|espacio|calma|(?:otra |primera )?parte|sombra|buen)[a-zñáéíóú]+/i;
// En una fiesta en que muchos cierran no se dice horario (ensayo del 27-dic-2026: un café "de 8 a 10, todos los días" para el 25 de diciembre).
const ABRE = /\b(todos los d[ií]as|abrimos|abiertos?|horarios?|de (\d{1,2}(:\d\d)?|ocho|nueve|diez|once) (de la ma[ñn]ana )?a (\d{1,2}|la|las|ocho|nueve|diez|once)|\d{1,2}(:\d\d)? ?[ap]\.? ?m\b|(mesa|comida|cena|reserv\w+|apart\w+)( \S+){0,3} (?<!\bantes )(del|para el|el) (25|veinticinco)|ese d[ií]a (los|te|las) esperamos|(los|te|las) esperamos (ese d[ií]a|el 25|cuando se acabe|despu[eé]s del recalentado))/i;
/** Reglas de más para la que habla de una fecha. x: la fecha; p: la publicación; texto: todo lo que se ve y se oye; datos: el material del negocio. → [motivos] */
export function revisarLocal(x, p, texto, datos = '') {
  const mal = [], t = norm(texto), largo = (s) => String(s || '').replace(/\*/g, '').length;
  if (!p?.escenas || !p.cta) return mal; // incompleta: ya lo dice guion.js
  if (p.angulo !== 'fecha_local') mal.push('el ángulo debe ser fecha_local');
  if (p.escenas?.some((e) => largo(e.pantalla) > 44) || largo(p.cta?.titulo) > 38 || largo(p.cta?.accion) > 24) mal.push('un texto en pantalla o el cierre es demasiado largo');
  if (!t.includes(norm(corto(x)))) mal.push(`no nombra ${x.nombre}`);
  const inventa = (texto.match(INVENTA) || []).find((s) => !norm(datos).includes(norm(s)));
  if (inventa) mal.push(`ofrece algo para la fecha que no está en los datos ("${inventa}")`);
  if (REGALA.test(texto)) mal.push(`suena a que va gratis ("${REGALA.exec(texto)[0]}")`);
  if (x.aviso && ABRE.test(texto)) mal.push(`no sabemos si ese día abre: no digas horario ("${ABRE.exec(texto)[0]}")`);
  if (PARTICIPA.test(texto)) mal.push('dice que el negocio participa en el evento, y no lo sabemos');
  return mal;
}
/** La publicación con su fecha tapada ("el 6 de enero" → "ese día"), para revisar lo demás con las reglas de siempre: "mañana", "este viernes" u otro mes siguen sin pasar. */
export function taparFecha(x, p) {
  const dias = (x.cuando.match(/\d+/g) || []).map((n) => `${n}|${DIA_LETRA[Number(n)]}`), mes = /(\p{L}+)$/u.exec(x.cuando)?.[1] || '', re = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), junto = norm(x.nombre).replace(/[^a-z0-9]/g, '');
  // "Rosca de Reyes" es el pan, no otra fecha.
  const t = (s) => String(s ?? '').replace(re(x.cuando), 'ese día').replace(/D[ií]a de Reyes/i.test(x.nombre) ? /\brosca de reyes\b/gi : /$^/, 'rosca').replace(re(x.nombre), 'esa fiesta').replace(mes ? new RegExp(`(?<![\\p{L}\\d])(${dias.length === 2 ? `(${dias[0]}) al (${dias[1]})|` : ''}${dias.join('|')}) de ${mes}(?!\\p{L})`, 'giu') : /$^/, 'ese día').replace(/#[\p{L}\d]+/gu, (h) => (norm(h.slice(1)) === junto ? '#Fiesta' : h));
  return { ...p, texto: t(p.texto), escenas: p.escenas.map((e) => ({ ...e, pantalla: t(e.pantalla).replace(/\*/g, '') === String(e.pantalla).replace(/\*/g, '') ? e.pantalla : t(e.pantalla), voz: t(e.voz) })), cta: { ...p.cta, titulo: t(p.cta?.titulo), accion: t(p.cta?.accion), voz: t(p.cta?.voz) } };
}
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
