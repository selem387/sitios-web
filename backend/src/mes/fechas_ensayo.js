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

/**
 * Ensayo de las ideas especiales en su fecha (27-dic-2026), con el negocio de prueba y el material de dos negocios. Recorre lo mismo que un mes de
 * verdad (escribirLocales, escribirOferta), pero con un mes inventado: solo deja los textos en el registro, no guarda publicaciones, no toca
 * calendarios y suelta las ideas que apartó. No usa búsquedas. Unos centavos, una sola vez por clave.
 */
// La primera vuelta (ideas_fecha_1) escribió 7 de 7; en la de Navidad el café daba su horario del 25 sin saber si abre, y de ahí el aviso.
export const IDEAS = { clave: 'ideas_fecha_2', casos: [['prueba', '2027-12-18'], ['43khae', '2027-12-18'], ['g49mj2', '2027-12-18'], ['43khae', '2027-01-04']], oferta: null };
export async function ensayarIdeas({ ensayo = IDEAS, log = (t) => console.log(`[ensayo ideas] ${t}`), deps = {} } = {}) {
  const q = deps.q || pdb.q;
  if (!deps.q && !pdb.activo()) return null;
  if (!(await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING clave', [`mes_ensayo_${ensayo.clave}`, new Date().toISOString()])).rows.length) return null;
  const { escribirLocales } = await import('./fechas_mes.js'), { ideaParaOferta } = await import('./estudio/index.js'), { escribirOferta } = await import('./ofertas_confirmar.js'), { limpiarMaterial } = await import('./ofertas.js');
  const escribe = deps.escribir || escribir, dicha = (p) => `${p.formula ? `idea ${p.formula} | ` : 'sin idea | '}${p.escenas.map((e) => `[${e.foto}] ${e.pantalla} / ${e.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.accion} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`, van = { escritas: 0, con_idea: 0 };
  for (const [i, [folio, inicio]] of ensayo.casos.entries()) {
    const L = (t) => log(`${folio} ${inicio} ${t}`);
    let id = null;
    try {
      const n = folio === 'prueba' ? (await q('SELECT * FROM prospeccion.negocios WHERE prueba ORDER BY id LIMIT 1')).rows[0] : await (deps.porFolio || pdb.porFolio)(folio);
      if (!n) { L('no está ese negocio'); continue; }
      const de = n.prueba ? await (deps.porFolio || pdb.porFolio)((await import('./prueba.js')).ORIGEN) || n : n;
      const vistas = (await q('SELECT fotos FROM prospeccion.meses WHERE negocio_id=$1 AND jsonb_array_length(fotos) > 2 ORDER BY id DESC LIMIT 1', [de.id])).rows[0]?.fotos;
      if (!vistas?.length) { L('sin fotos vistas, no se ensaya'); continue; }
      const m = await (deps.materialDe || materialDe)(de); m.fotos = vistas.map(fotoClara); limpiarMaterial(m);
      id = -(n.id * 10 + i); // un número que no es de ningún negocio: lo que aparte no cuenta para el de verdad
      const como = { ...n, id, prueba: false, entrevista_id: de.entrevista_id };
      for (const p of await escribirLocales({ flotante: true, inicio, publicaciones: [] }, como, m, { escribir: escribe, prendido: async () => true, L })) { van.escritas++; if (p.formula) van.con_idea++; L(`${p.fecha_local.nombre}, sale ${p.fecha} → ${dicha(p)}`); }
      if (folio !== 'prueba' || !ensayo.oferta) continue;
      // Sin una promoción grande confirmada, las que viven de un descuento se quedan guardadas.
      for (const o of [{ id: 1, tipo: 'promocion', texto: '10% de descuento en malteadas' }, { id: 2, tipo: 'precio', texto: 'Hamburguesa clásica a $95' }]) L(`"${o.texto}": ${(await ideaParaOferta(como, o, { giro: m.giro }))?.nombre || 'ninguna idea de descuento, se quedan guardadas'}`);
      const o = { id: 3, tipo: 'promocion', texto: ensayo.oferta }, idea = await ideaParaOferta(como, o, { giro: m.giro }), p = idea && await escribirOferta(m, o, { escribir: escribe, log: L, idea });
      L(`como si hubiera confirmado "${o.texto}": ${idea ? `idea "${idea.nombre}" → ${p ? dicha(p) : 'no salió'}` : 'ninguna idea'}`);
    } catch (e) { L(`falló: ${e.message}`); } finally { if (id != null) await q('DELETE FROM prospeccion.estudio_usos WHERE negocio_id=$1', [id]).catch((e) => L(e.message)); }
  }
  log(`fin: ${van.escritas} escritas, ${van.con_idea} con una idea especial`);
  return van;
}
