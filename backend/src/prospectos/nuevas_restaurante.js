// Plantillas nuevas de restaurante para Impala (17-dic-2026, Sebastián: "en vez de avisarme, de una vez habilítaselas a
// Impala para Jessica... Genera propuestas con esa plantilla para Impala de una vez").
// Al arrancar, espera a que la prueba de plantillas termine; cada letra nueva que pase la prueba se agrega a Impala
// (nprsx9) como una propuesta más, revisada con capturas, sin tocar las que ya tiene. Una letra que todavía no pasa se
// intenta en el siguiente arranque. No le escribe a nadie: ni a la operadora ni al negocio.
import * as pdb from './db.js';

export const NUEVAS_RESTAURANTE = ['CD', 'CE', 'CF', 'CG'];

/** Letras que ya se pueden agregar: pasan la prueba, el negocio no las tiene y no se intentaron antes. */
export function porAgregar({ resultados = [], tiene = [], hechas = [], letras = NUEVAS_RESTAURANTE } = {}) {
  const pasa = new Set(resultados.filter((r) => r.estado === 'pasa').map((r) => r.letra));
  return letras.filter((l) => pasa.has(l) && !tiene.includes(l) && !hechas.includes(l));
}

/** La prueba de plantillas ya dio su resultado para todas estas letras (nada pendiente, en fila o cambiado). */
export function pruebaTerminada({ resultados = [], cola = { corriendo: false, pendientes: [] }, letras = NUEVAS_RESTAURANTE } = {}) {
  if (cola.corriendo && letras.some((l) => (cola.pendientes || []).includes(l))) return false;
  return letras.every((l) => { const r = resultados.find((x) => x.letra === l); return r && !['pendiente', 'cambio', 'probando'].includes(r.estado); });
}

const clave = (folio, letra) => `nueva_${letra.toLowerCase()}_${folio}_17dic`;

export async function agregarNuevasUnaVez({ folio = 'nprsx9', esperaMs = 60000, intentos = 90, deps = {} } = {}) {
  if (!pdb.activo()) return null;
  const PP = deps.pp || await import('../generador/prueba_plantillas.js');
  let resultados = [];
  for (let k = 0; k < intentos; k++) {
    resultados = await PP.resultados();
    if (pruebaTerminada({ resultados, cola: PP.enCola() })) break;
    await new Promise((r) => setTimeout(r, esperaMs));
  }
  const n = await pdb.porFolio(folio);
  if (!n) { console.error(`[nuevas restaurante] ${folio} no existe`); return null; }
  const hechas = [];
  for (const l of NUEVAS_RESTAURANTE) if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave(folio, l)])).rows.length) hechas.push(l);
  const letras = porAgregar({ resultados, tiene: (n.opciones || []).map((o) => o.letra), hechas });
  const noPasan = NUEVAS_RESTAURANTE.filter((l) => resultados.find((r) => r.letra === l)?.estado !== 'pasa');
  console.log(`[nuevas restaurante] ${folio} ${n.nombre}: por agregar ${letras.join(',') || 'ninguna'}${noPasan.length ? ` · todavía no pasan la prueba ${noPasan.join(',')}` : ''}`);
  if (!letras.length) return { agregadas: [], noPasan };
  const RAp = deps.rap || await import('./rehacer_aprobadas.js');
  const r = await RAp.completarAprobadas(n, { letras, mantenerSinFallasTecnicas: true });
  for (const l of letras) await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave(folio, l), JSON.stringify({ agregada: r.agregadas.some((a) => a.letra === l), motivos: r.siguenFaltando.find((x) => x.letra === l)?.motivos || [] })]);
  const fresco = await pdb.porId(n.id);
  console.log(`[nuevas restaurante] ${folio} agregadas ${r.agregadas.map((a) => `${a.numero}=${a.letra}${a.mantenida ? ' (mantenida)' : ''}`).join(', ') || 'ninguna'}${r.siguenFaltando.length ? ` · no pasaron ${r.siguenFaltando.map((x) => `${x.letra} (${x.motivos.join('; ')})`).join(' | ')}` : ''} · lista ${(fresco.opciones || []).map((o, k) => `${k + 1}=${o.letra}`).join(', ')}`);
  if (r.agregadas.length) await (await import('./revision_auto.js')).revisarProspecto(fresco, { reusar: false }).catch((err) => console.error('[nuevas restaurante] revisar', err.message));
  return { agregadas: r.agregadas, noPasan, siguenFaltando: r.siguenFaltando };
}
