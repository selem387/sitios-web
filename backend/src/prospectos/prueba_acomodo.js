// Propuesta de prueba del acomodo de fotos (26-dic-2026, "Sí, por favor" de Sebastián; otra vez el 29-dic con lo que corrigió el revisor): las 8 plantillas de restaurante con
// las fotos y los análisis ya guardados de Coyote Maya, en una página aparte. No está en la lista de ningún negocio, no
// cambia las propuestas de Coyote Maya y no le escribe a nadie. Gasta una llamada de textos. Una vez.
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';

export const FOLIO = 'vamgfr';
export const PAGINA = 'pruebaFotos29dicC';
export const CLAVE = 'prueba_acomodo_fotos_29dicC';
export const LETRAS = ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE', 'CF', 'CG'];

async function deps() {
  const g = await import('../generador/propuestas_html.js');
  return { crear: g.crearPropuestasHTML, textos: g.textosPropuestas, procesar: (await import('../generador/materiales.js')).procesarMateriales,
    mapa: (await import('../generador/giros/index.js')).resolverMapa, tema: (await import('../generador/kit/acomodo_fotos.js')).temaFoto };
}

export async function pruebaAcomodo(n, { d = null, obtener = edb.obtener, decir = (t) => console.log(`[prueba acomodo] ${t}`) } = {}) {
  const D = d || await deps();
  const e = await obtener(n.entrevista_id);
  if (!e?.brief) throw new Error('no se encontró su entrevista');
  const mat = await D.procesar(e.id, e.brief, { aceptarLoQueHay: true });
  for (const f of mat.fotos || []) decir(`foto ${f.tipo} → ${D.tema(f)} · ${f.nombre || '-'} · ${String(f.alt).slice(0, 90)}`);
  const mapa = D.mapa(e.brief, 'nuevo');
  const textos = await D.textos(e.brief, mat, { mapa });
  const r = await D.crear(e.brief, mat, textos, { token: PAGINA, mapa, desdeCero: true, solo: LETRAS });
  for (const o of r.opciones) decir(`${o.letra} ${o.nombre}: ${o.url}`);
  return r.opciones.map((o) => o.letra);
}

export async function pruebaAcomodoUnaVez() {
  if (!pdb.activo()) return;
  // Se marca antes de empezar: si algo la corta, no se vuelve a gastar sola.
  const r = await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING clave', [CLAVE, new Date().toISOString()]);
  if (!r.rows.length) return;
  const n = await pdb.porFolio(FOLIO);
  if (n) await pruebaAcomodo(n);
}
