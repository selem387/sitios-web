// 23-dic-2026 (Sebastián, por voz: "Sí" a "¿Se los asigno a Yesica?"). Bem Brasileiro, Cafetería Impala y Café La Habana ya
// decían Yesica (se le mandó su revisión), pero no estaban asignados y las demás operadoras también los veían.
// Una vez por negocio: si después se libera, no se le vuelve a asignar. El que ya tenga otra persona se queda como está.
// No le escribe a nadie.
import * as pdb from './db.js';

export const YESICA = 'intiviso.lab@gmail.com';
export const FOLIOS = ['3h32t7', 'nprsx9', 'wykczb'];

/** → { folio: 'asignado' | 'ya era suyo' | 'lo tiene otra persona' | 'no existe' }, solo de los que tocaban esta vez. */
export async function asignarYesicaUnaVez({ q = pdb.q, folios = FOLIOS, decir = console.log } = {}) {
  const N = await import('./negocios.js');
  await N.migrarNegocios({ q });
  const r = {}, clave = (f) => `asignar_yesica_23dic_${f}`;
  for (const f of folios) {
    // La marca y la asignación van juntas: si dos copias del servicio arrancan a la vez, solo una lo hace.
    if (!(await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING clave`, [clave(f), new Date().toISOString()])).rows.length) continue;
    try {
      const puesto = (await q(`UPDATE prospeccion.negocios SET asignado_a = $2, asignado_en = now() WHERE folio = $1 AND asignado_a IS NULL RETURNING id`, [f, YESICA])).rows.length;
      const n = (await q(`SELECT asignado_a FROM prospeccion.negocios WHERE folio = $1`, [f])).rows[0];
      r[f] = puesto ? 'asignado' : !n ? 'no existe' : n.asignado_a === YESICA ? 'ya era suyo' : 'lo tiene otra persona';
    } catch (e) { await q(`DELETE FROM prospeccion.config WHERE clave = $1`, [clave(f)]).catch(() => {}); throw e; }
  }
  if (!Object.keys(r).length) return r;
  decir(`[negocios] asignar a Yesica: ${JSON.stringify(r)}`);
  // Quién los ve ahora, con la misma lista que pinta la página.
  const { ALTAS_OPERADORAS: [blanca] } = await import('../cuentas/operadores.js');
  for (const [quien, cuenta] of [['Yesica', { operador: 'asignado', email: YESICA }], ['Blanca', { operador: 'asignado', email: blanca }], ['general', { operador: 'general' }]]) {
    const l = (await N.leerNegocios({ q, cuenta, chat: async () => [] })).map((x) => x.f);
    decir(`[negocios] ${quien} ve ${l.length} y de esos tres: ${folios.filter((f) => l.includes(f)).join(', ') || 'ninguno'}`);
  }
  return r;
}
