// El negocio con el que Sebastián prueba en su celular "Escribe ver" (prospectos/escribe_ver.js, 28-dic-2026). Se prepara una sola vez, cuando se
// enciende 'ver_prueba': hasta entonces no aparece en ningún lado. Es aparte del negocio de prueba que él usa en Telegram. No manda nada.
import * as pdb from '../prospectos/db.js';
import { encendido, interruptores } from '../prospectos/automaticos.js';
import { candidatos, CUENTA_PRUEBA, falta, revisarAtorados, revisarEntregas, revisarPublicaciones } from '../prospectos/escribe_ver.js';
import { portadasDe, portadasGuardadas } from '../prospectos/carrusel.js';
import { SEBASTIAN } from '../prospectos/reporte_diario.js';

const CLAVE = 'prueba_ver_28dic';
export async function prepararPruebaVer() {
  if (!pdb.activo() || !(await encendido('ver_prueba'))) return null;
  if ((await pdb.q('SELECT 1 FROM prospeccion.config WHERE clave=$1', [CLAVE])).rows.length) return null;
  const P = await import('./prueba.js');
  const n = await P.empezar({ email: CUENTA_PRUEBA }, SEBASTIAN), calendario = await P.ponerMes(n);
  // Es una copia: se da por aprobado aquí, igual que lo aprobaría la operadora.
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: new Date(), propuestas_aprobadas_por: CUENTA_PRUEBA });
  await pdb.q(`UPDATE prospeccion.meses SET revisado_en=now(), revisado_por=$2 WHERE negocio_id=$1`, [n.id, CUENTA_PRUEBA]);
  const f = (await candidatos(SEBASTIAN)).find((x) => x.id === n.id), que = f ? falta(f) : 'no se encuentra por su número';
  await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT DO NOTHING', [CLAVE, calendario]);
  // Sus portadas quedan tomadas desde ahora: al escribir "ver" le llegan sin esperar. Si alguna falla, se toma cuando lo pida.
  const portadas = f && !que ? (await portadasGuardadas(f, portadasDe(f)).catch(() => [])).filter(Boolean).length : 0;
  console.log(`[prueba ver] ${n.folio} ${que ? `falta: ${que}` : `listo, con ${portadas} portadas de ${portadasDe(f).length}`} /calendario/${calendario}`);
  return { id: n.id, calendario, falta: que, portadas };
}

/** Cada minuto (mes/index.js). Con los dos interruptores apagados no toca nada. */
export async function pasadaVer({ avisar = null } = {}) {
  if (!pdb.activo()) return null;
  const v = await interruptores();
  if (!v.ver_carrusel && !v.ver_prueba) return null;
  await prepararPruebaVer().catch((e) => console.error('[prueba ver]', e.message));
  avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
  await revisarEntregas({ avisar });
  await revisarPublicaciones({ avisar }).catch((e) => console.error('[ver] publicaciones', e.message));
  return revisarAtorados({ avisar });
}
