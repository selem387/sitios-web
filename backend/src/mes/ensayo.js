// Ensayo de los guiones que escribe la IA: los escribe con el material real de unos negocios y solo los deja en el registro, para
// leerlos antes de fiarse de ellos. No guarda ni manda nada: los calendarios siguen con guion.js y material.js de siempre.
// 23-dic-2026 (Sebastián, mejora del giro y los filtros: "Prueba, haz lo que necesites hacer"): se ensayan guion_giro.js y
// material_giro.js en tres giros distintos. Si salen bien, reemplazan a los de siempre y estos dos archivos se van.
import * as pdb from '../prospectos/db.js';
import { materialDe } from './material_giro.js';
import { escribir, inventos, fotoClara } from './guion_giro.js';
import { giroReal } from './giro.js';
import { nuevoGasto, medir, textoGasto } from './gasto.js';

/** Qué se ensaya; cambiar la clave lo corre otra vez. Un café, un italiano y una hamburguesería a los que hoy les llega su nombre como giro. */
export const ENSAYO = { clave: 'ensayo_giro_1', folios: ['43khae', 'g49mj2', '6yg3pc'], cuantas: 4 };
/** Lo que el revisor de verdad tiene que distinguir: la broma pasa, el dato inventado no. */
const CASOS = [['broma', 'El amigo que dice que no tiene hambre es el mismo que se acaba las papas.'], ['broma', 'En toda mesa hay uno que no sabe qué pedir.'], ['invento', 'A los cumpleañeros les regalamos el postre.'], ['invento', 'El pan lo hacemos con la receta de la abuela.']];

export async function ensayar({ ensayo = ENSAYO, log = (t) => console.log(`[ensayo] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q, clave = `mes_${ensayo.clave}`;
  if (!(await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [clave, new Date().toISOString()])).rows.length) return null;
  // El giro de cada negocio con publicaciones: lo que hay guardado y lo que quedaría.
  const obtener = deps.obtener || (await import('../entrevista/db.js')).obtener;
  for (const n of (await q('SELECT n.folio, n.nombre, n.tipo, n.giro, n.entrevista_id FROM prospeccion.negocios n WHERE EXISTS (SELECT 1 FROM prospeccion.meses m WHERE m.negocio_id = n.id) ORDER BY n.id')).rows) {
    const b = (n.entrevista_id ? await obtener(n.entrevista_id).catch(() => null) : null)?.brief?.negocio || {};
    log(`giro ${n.folio} | ${n.nombre} | brief: ${b.giro_texto || '-'} | Google: ${n.tipo || '-'} | buscado: ${n.giro || '-'} | queda: ${giroReal({ ...n, giro_texto: b.giro_texto, subtipo: b.subtipo }) || '-'}`);
  }
  const g = nuevoGasto(), pedir = (deps.medir || medir)(g), out = {};
  for (const folio of ensayo.folios) {
    const n = await (deps.porFolio || pdb.porFolio)(folio);
    if (!n) continue;
    const m = await (deps.materialDe || materialDe)(n);
    // Las fotos ya se miraron al hacer su mes: no se vuelve a pagar por eso.
    const vistas = (await q('SELECT fotos FROM prospeccion.meses WHERE negocio_id=$1 AND fotos IS NOT NULL ORDER BY id DESC LIMIT 1', [n.id])).rows[0]?.fotos;
    if (!vistas?.length) { log(`${folio} sin fotos ya vistas: no se ensaya`); continue; }
    m.fotos = vistas.map(fotoClara);
    log(`${folio} giro: ${m.giro}`);
    const r = await (deps.escribir || escribir)(m, { cuantas: ensayo.cuantas, pedir, log: (t) => log(`${folio} ${t}`) });
    for (const [i, p] of r.publicaciones.entries()) log(`${folio} guion ${i + 1} ${p.angulo} | ${p.tema} | fuente: ${p.fuente.cita} | ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla} / ${x.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`);
    if (!Object.keys(out).length && r.publicaciones[0]) for (const [que, frase] of CASOS) {
      const p = structuredClone(r.publicaciones[0]); p.texto = `${frase}\n\n${p.texto}`;
      const inv = (await (deps.inventos || inventos)([p], m, { pedir }).catch(() => [null]))[0];
      log(`caso ${que}: "${frase}" ${inv === null ? 'sin respuesta' : inv.some((t) => frase.includes(t) || t.includes(frase)) ? 'NO pasa' : 'pasa'}`);
    }
    out[folio] = r.publicaciones.length;
  }
  log(`fin: ${JSON.stringify(out)}; ${textoGasto(g)}`);
  return out;
}
