// Los negocios que ya tienen sus páginas y sus publicaciones terminadas, y a los que todavía no se les escribe. De aquí salen los que se
// reparten al equipo (turnos.js) y los de la revisión uno por uno de Sebastián (revision_dueno.js, apagada desde el 27-dic-2026).
import * as pdb from './db.js';

/** Con qué mejoras debe estar hecho un calendario para enseñarlo (23-dic-2026: los que se hicieron sin las reseñas y sin el estudio del giro se rehacen). */
export const MEJORAS_PEDIDAS = ['resenas_100', 'estudio_textos'];
/** Lo que quedó sin comprobar de un negocio: se dice en su mismo mensaje. Se quita de aquí cuando se resuelva. */
export const DUDAS = {
  zewrfc: 'una de sus páginas mostraba el logo de "Má K Sushi", y no se pudo comprobar que el Facebook y el correo guardados sean de este negocio.',
  '62zsfr': 'no se pudo comprobar que el correo y el Facebook guardados sean de este negocio.',
  bggac4: 'su calendario anterior prometía un postre de regalo que salió de una reseña. Se escribió otra vez: fíjate que ya no aparezca.',
  '2ww53h': 'una de sus páginas mostraba su propio subtítulo como si fuera la opinión de un cliente.',
};

/** En el orden en que se terminaron; al final, los de guiones escritos a mano. Los que ya tienen a alguien vienen con asignado_a. */
export async function terminados({ escritos = null, tanda = null } = {}) {
  const N = await import('./negocios.js'), { visibles } = await import('./rutas.js');
  await N.migrarNegocios();
  escritos ||= (await import('../mes/generar.js')).escritosDe;
  // Los que se están rehaciendo con las mejoras esperan a que les toque: su calendario de ahora es el de antes.
  const t = await (tanda || (await import('../mes/regenerar.js')).estadoTanda)(), esperan = new Set([...(t?.cola || []), ...(t?.faltan || [])]);
  const filas = (await pdb.q(`SELECT t.*, m.mejoras AS mes_mejoras FROM (${N.SQL_NEGOCIOS}) t JOIN prospeccion.meses m ON m.id = (t.mes_pub->>'id')::int
    WHERE NOT t.baja AND NOT t.prueba AND t.anuncio_en IS NULL AND t.place_id NOT LIKE 'chat:%' AND t.token IS NOT NULL AND m.estado='listo' AND m.listo_en IS NOT NULL AND m.calendario IS NOT NULL
      ORDER BY (m.mejoras IS NULL), m.listo_en, t.id`)).rows, out = [];
  for (const f of filas) {
    if (esperan.has(f.folio)) continue;
    if (f.mes_mejoras && !MEJORAS_PEDIDAS.every((k) => (f.mes_mejoras.con || []).includes(k))) continue;
    if (!f.mes_mejoras && !(await escritos(f.folio, f.mes_pub.mes)).length) continue;
    const nv = visibles(f).length;
    if (nv >= N.MINIMO && ['revisar', 'listos'].includes(N.etapaDe(f, nv).e)) out.push(f);
  }
  return out;
}
