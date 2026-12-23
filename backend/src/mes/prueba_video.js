// Una sola vez (23-dic-2026): deja un negocio de prueba propio, con sus 30 publicaciones copiadas de Mare Que Burger, para tocar
// "Modificar video" en el sitio de verdad. Queda sin token de propuestas: no sale en ningún listado, y no le escribe a nadie.
import * as pdb from '../prospectos/db.js';

const CLAVE = 'prueba_video_23dic_b';
export async function prepararPruebaVideo({ q = pdb.q, P = null } = {}) {
  if (q === pdb.q && !pdb.activo()) return null;
  if ((await q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows.length) return null;
  P ||= await import('./prueba.js');
  const n = await P.empezar('prueba.video', '5500000000');
  await q('UPDATE prospeccion.negocios SET token=NULL WHERE id=$1 AND prueba', [n.id]);
  const calendario = await P.ponerMes(n);
  await q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, calendario]);
  console.log(`[prueba video] listo: ${n.folio} /calendario/${calendario}?eq=1`);
  return calendario;
}
