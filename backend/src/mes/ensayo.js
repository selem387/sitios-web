// Ensayo de los guiones que escribe la IA (23-dic-2026): los escribe con el material real de un negocio y solo los deja en el
// registro, para leerlos contra los datos antes de fiarse de ellos con el siguiente negocio aprobado. No guarda ni manda nada.
import * as pdb from '../prospectos/db.js';
import { materialDe } from './material.js';
import { catalogar, escribir, textoMaterial } from './guion.js';
import { tonoGuardado, tonoParaRegistro } from './tono.js';

/** Qué se ensaya; cambiar la clave lo corre otra vez. */
export const ENSAYO = { clave: 'ensayo_2', folios: ['yw5ubh', 'w9dja9'], cuantas: 10 };

export async function ensayar({ ensayo = ENSAYO, log = (t) => console.log(`[ensayo] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q, clave = `mes_${ensayo.clave}`;
  if ((await q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [clave])).rows.length) return null;
  await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [clave, new Date().toISOString()]);
  const out = {};
  for (const folio of ensayo.folios) {
    const n = await (deps.porFolio || pdb.porFolio)(folio);
    if (!n) continue;
    const m = await (deps.materialDe || materialDe)(n);
    m.fotos = await (deps.catalogar || catalogar)(m);
    for (const f of m.fotos) log(`${folio} foto ${f.id} | ${f.nombre} | ${f.que}${f.dudas?.length ? ` | quitado: ${f.dudas.join('; ')}` : ''}`);
    m.tono = await (deps.tonoDe || tonoGuardado)(n);
    for (const l of tonoParaRegistro(m.tono)) log(`${folio} ${l}`);
    const r = await (deps.escribir || escribir)(m, { cuantas: ensayo.cuantas, log: (t) => log(`${folio} ${t}`) });
    for (const [i, p] of r.publicaciones.entries()) log(`${folio} guion ${i + 1} ${p.angulo} | ${p.tema} | fuente: ${p.fuente.cita} | ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla} / ${x.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`);
    log(`${folio} fin: ${r.publicaciones.length} de ${ensayo.cuantas}; ${textoMaterial(m).length} letras de datos`);
    out[folio] = r.publicaciones.length;
  }
  return out;
}
