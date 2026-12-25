// Una sola vez (25-dic-2026): deja listo el negocio con el que Sebastián prueba en su celular "Contésteme el hola" (prospectos/hola.js).
// Es aparte de su negocio de prueba, que está en uso en la ronda por turnos: aquel no se toca. Queda sin token de propuestas, así que no
// sale en ningún listado. No manda nada. Con todo listo enciende 'hola_prueba', que solo le contesta a su celular; 'hola_publicaciones', el de
// los negocios, no se toca. Como corre una sola vez, si luego se apaga a mano no se vuelve a prender.
import * as pdb from '../prospectos/db.js';
import { cambiar } from '../prospectos/automaticos.js';
import { CUENTA_PRUEBA, falta, candidatos, migrarHola } from '../prospectos/hola.js';
import { SEBASTIAN } from '../prospectos/reporte_diario.js';

const CLAVE = 'prueba_hola_25dic';
export async function prepararPruebaHola() {
  if (!pdb.activo()) return null;
  await migrarHola();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  if ((await pdb.q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows.length) return null;
  const P = await import('./prueba.js');
  const n = await P.empezar({ email: CUENTA_PRUEBA }, SEBASTIAN);
  await pdb.q('UPDATE prospeccion.negocios SET token=NULL WHERE id=$1 AND prueba', [n.id]);
  const calendario = await P.ponerMes(n), f = (await candidatos(SEBASTIAN)).find((x) => x.id === n.id), que = f ? await falta(f) : ['no se encuentra por su número'];
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, calendario]);
  console.log(`[prueba hola] ${n.folio} ${que.length ? `falta: ${que.join(', ')}` : `listo, con ${f.mes_pub.listas} publicaciones`} /calendario/${calendario}`);
  if (!que.length) console.log(`[prueba hola] encendida solo para su celular: ${(await cambiar('hola_prueba', true)).hola_prueba}`);
  return { id: n.id, calendario, falta: que };
}
