// Diagnóstico de una vez (14-dic-2026, Sebastián: Café Montejo salió con propuestas de la A a la G, que estaban
// suspendidas). Solo bitácora: por negocio con propuestas, qué letra tiene cada opción, cuáles se ven y cuáles son A–G.
// Después vuelve a revisar con capturas a todos (pendiente de la vuelta sin Spectral, que un despliegue cortó). No avisa a nadie.
import * as pdb from './db.js';

const A_G = /^[A-G]$/;

export async function plantillasUsadasUnaVez({ clave = 'plantillas_usadas_14dic' } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const { letraDe, ocultas } = await import('./rutas.js');
  const lista = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE NOT baja AND token IS NOT NULL AND jsonb_array_length(coalesce(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  let conAG = 0, opcionesAG = 0;
  for (const n of lista) {
    const oc = ocultas(n);
    const ops = (n.opciones || []).map((o, k) => ({ num: k + 1, letra: o.letra || letraDe(n, k + 1), visible: !oc.has(k + 1) }));
    const ag = ops.filter((o) => A_G.test(o.letra || ''));
    if (ag.length) { conAG++; opcionesAG += ag.length; }
    console.log(`[plantillas usadas] ${n.folio} ${n.nombre} | ${ops.map((o) => `${o.num}=${o.letra}${o.visible ? '' : '(oculta)'}`).join(' ')} | A-G: ${ag.length} (visibles ${ag.filter((o) => o.visible).length}) | otras visibles: ${ops.filter((o) => o.visible && !A_G.test(o.letra || '')).length}`);
  }
  console.log(`[plantillas usadas] resumen: ${lista.length} negocios, ${conAG} con A-G, ${opcionesAG} opciones A-G`);
}

export async function revisarTodosUnaVez({ clave = 'revisar_todos_sin_spectral_14dic', tope = 45 } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const RA = await import('./revision_auto.js');
  const { buenasVisibles } = await import('./mas_propuestas.js');
  const lista = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE NOT baja AND token IS NOT NULL AND jsonb_array_length(coalesce(opciones, '[]'::jsonb)) > 0 ORDER BY id`)).rows;
  for (const n of lista.slice(0, tope)) {
    const rev = await RA.revisarProspecto(n, { reusar: false }).catch((err) => { console.error('[revisar todos] ', n.folio, err.message); return null; });
    if (rev) console.log(`[revisar todos] ${n.folio} ${n.nombre}: buenas visibles ${buenasVisibles(n, rev).map((o) => o.numero).join(',') || 'ninguna'}`);
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  console.log('[revisar todos] listo');
}
