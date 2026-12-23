// Ensayo de las publicaciones de fechas de Mérida con la IA de producción (23-dic-2026), antes de encender 'fechas_locales'. Las escribe con el
// material real de tres negocios y solo las deja en el registro: no guarda, no toca calendarios y no manda nada. Unos centavos, una sola vez.
import * as pdb from '../prospectos/db.js';
import { materialDe } from './material.js';
import { escribir, fotoClara } from './guion.js';
import { lista } from './fechas_locales.js';

/** Qué se ensaya; cambiar la clave lo corre otra vez. Un café, una hamburguesería y un italiano. */
export const ENSAYO = { clave: 'fechas_1', casos: [['43khae', 'merida-fest-2027'], ['43khae', 'reyes-2027'], ['6yg3pc', 'merida-fest-2027'], ['g49mj2', 'amor-2027']] };

export async function ensayar({ ensayo = ENSAYO, log = (t) => console.log(`[ensayo fechas] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q; let salieron = 0;
  if (!deps.q && !pdb.activo()) return null;
  if (!(await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [`mes_ensayo_${ensayo.clave}`, new Date().toISOString()])).rows.length) return null;
  for (const [folio, clave] of ensayo.casos) {
    try {
      const n = await (deps.porFolio || pdb.porFolio)(folio), x = lista().find((y) => y.clave === clave && y.confirmada);
      // Las fotos ya se miraron al hacer su mes: no se vuelve a pagar por eso.
      const vistas = n && x && (await q('SELECT fotos FROM prospeccion.meses WHERE negocio_id=$1 AND fotos IS NOT NULL ORDER BY id DESC LIMIT 1', [n.id])).rows[0]?.fotos;
      if (!vistas?.length) { log(`${folio} ${clave}: sin fotos vistas o sin fecha, no se ensaya`); continue; }
      const m = await (deps.materialDe || materialDe)(n); m.fotos = vistas.map(fotoClara);
      const p = (await (deps.escribir || escribir)({ ...m, fecha_local: x }, { cuantas: 1, log: (t) => log(`${folio} ${t}`) })).publicaciones[0];
      if (p) salieron++;
      log(`${folio} ${clave} → ${p ? `${p.escenas.map((e) => `[${e.foto}] ${e.pantalla} / ${e.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}` : 'no salió'}`);
    } catch (e) { log(`${folio} ${clave} falló: ${e.message}`); }
  }
  log(`fin: ${salieron} de ${ensayo.casos.length}`);
  return salieron;
}
