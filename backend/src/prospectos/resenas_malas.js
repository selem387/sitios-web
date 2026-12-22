// 22-dic-2026: al abrir las propuestas corregidas, la de Taquería La Espiga mostraba quejas de clientes ("Muy muy mal!")
// como testimonios. Las nuevas ya solo reciben reseñas de 4 y 5 estrellas (construir.js); las guardadas no traen
// estrellas, así que aquí se separan las quejas por lo que dicen.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';

const QUEJA = /\b(muy mal[oa]?|p[eé]sim[oa]|horrible|asco|terrible|decepci[oó]n|no (lo |la |los )?recomiendo|no regres|no vuelvo|fr[ií]as?\b.*mal)/i;

/** Testimonios sin las quejas. Una reseña con reclamos no va en la página del negocio aunque también traiga elogios. */
export async function soloBuenas(tes = [], { pedir = null } = {}) {
  if (!tes.length) return tes;
  const limpias = tes.filter((x) => !QUEJA.test(String(x?.texto || '')));
  if (!limpias.length) return [];
  try {
    const f = pedir || (await import('../entrevista/claude.js')).pedirJSON;
    const r = await f({
      system: 'Decides qué reseñas de clientes puede poner un negocio en su propia página web como testimonio.',
      contenido: `Reseñas:\n${limpias.map((x, k) => `${k + 1}. ${x.texto}`).join('\n')}\n\nDi los números de las que traen una queja, un reclamo o algo que deja mal al negocio, aunque también tengan elogios. Un detalle neutro (dónde está, que hay fila) no es queja.`,
      schema: { type: 'object', properties: { con_queja: { type: 'array', items: { type: 'integer' } } }, required: ['con_queja'] },
      max_tokens: 200, timeoutMs: 60000,
    });
    const malas = new Set((r?.data || r)?.con_queja || []);
    return limpias.filter((_, k) => !malas.has(k + 1));
  } catch (err) { console.error('[reseñas malas]', err.message); return limpias; }
}

const plano = (t) => String(t || '').replace(/&[a-z#0-9]+;|[^\p{L}\p{N}]+/giu, '').toLowerCase();
/** ¿El HTML muestra esa reseña? Se busca su principio, sin signos. */
export const muestra = (html, texto) => { const p = plano(texto).slice(0, 40); return p.length >= 12 && plano(String(html).replace(/<[^>]+>/g, ' ')).includes(p); };

/** Solo cuenta y lo deja en la bitácora: qué propuestas ya hechas muestran una queja. No cambia nada ni le escribe a nadie. */
export async function contarResenasMalas({ clave = 'resenas_malas_22dic', edb = null, pedir = null } = {}) {
  if (!pdb.activo()) return;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  const E = edb || await import('../entrevista/db.js');
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { visibles } = await import('./rutas.js');
  const lista = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE AND entrevista_id IS NOT NULL ORDER BY folio`)).rows;
  const resumen = [];
  for (const n of lista) {
    const tes = (await E.obtener(n.entrevista_id).catch(() => null))?.brief?.confianza?.testimonios || [];
    const buenas = await soloBuenas(tes, { pedir });
    const malas = tes.filter((x) => !buenas.includes(x));
    if (!malas.length) continue;
    const donde = [];
    for (const o of visibles(n)) {
      const html = await fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`), 'utf8').catch(() => '');
      if (malas.some((x) => muestra(html, x.texto))) donde.push(o.i);
    }
    resumen.push({ folio: n.folio, donde });
    console.log(`[reseñas malas] ${n.folio} ${n.nombre}: ${malas.length} de ${tes.length}; se ven en ${donde.join(', ') || 'ninguna'} · ${malas.map((x) => String(x.texto).slice(0, 90)).join(' | ')}`);
  }
  console.log(`[reseñas malas] listo: ${resumen.filter((x) => x.donde.length).length} de ${lista.length} negocios muestran una queja`);
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, JSON.stringify(resumen)]);
}
