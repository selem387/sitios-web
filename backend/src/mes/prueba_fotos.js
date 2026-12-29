// Una sola vez (27-dic-2026): deja listo un negocio de prueba para ver "Agregar fotos" de punta a punta en el sitio (fotos_dueno.js).
// Es aparte de los de Sebastián y las operadoras, que están en uso: esos no se tocan. Queda sin token de propuestas, así que no sale en
// ningún listado, y con un celular inventado. Aquí no se manda nada a nadie.
import * as pdb from '../prospectos/db.js';
import { fechaLocal } from './fechas.js';
import { migrarVenta } from './venta.js';

const CLAVE = 'prueba_fotos_27dic', CUENTA = 'prueba-fotos@timewins.ai';
export async function prepararPruebaFotos({ log = console.log } = {}) {
  if (!pdb.activo()) return null;
  await migrarVenta();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  if ((await pdb.q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows.length) return null;
  const P = await import('./prueba.js'), R = await import('../prospectos/recorrido.js'), ahora = new Date().toISOString();
  const n = await P.empezar({ email: CUENTA }, '9990000000');
  await R.anotar(n, { pedido_en: ahora, eligio_en: ahora });
  await pdb.q('UPDATE prospeccion.negocios SET token=NULL WHERE id=$1 AND prueba', [n.id]);
  const calendario = await P.ponerMes(await pdb.porId(n.id));
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, calendario]);
  log(`[prueba fotos] ${n.folio} listo desde ${fechaLocal(ahora)} /calendario/${calendario}`);
  return { id: n.id, calendario };
}
