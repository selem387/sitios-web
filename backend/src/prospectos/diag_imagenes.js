// Diagnóstico de una vez (23-dic-2026). Yesica, de Intiviso: en la propuesta 1 de Biggy Burguer no se ven las imágenes, el panel
// de fotos sale liso. Revisa las propuestas guardadas de todos los negocios y deja en el registro qué foto no carga y qué
// foto se perdió con un cambio pedido (contra .orig, la copia de antes del primer cambio). Solo lee: no cambia ningún archivo.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from './db.js';
import { imagenesEn, claveUrl } from '../generador/imagenes_repetidas.js';

const urlsDe = (html) => [...new Set(imagenesEn(html).map((o) => claveUrl(o.src)))];
/** Fotos que estaban en `antes` y ya no están en `ahora`. */
export const perdidas = (antes, ahora) => { const hay = new Set(urlsDe(ahora)); return urlsDe(antes).filter((u) => !hay.has(u)); };
/** Etiquetas <img> sin una dirección que cargue algo (vacía, "…" o sin src). */
export const sinDireccion = (html) => (String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').match(/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi) || [])
  .filter((t) => { const s = (t.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find((x) => x != null); return !s || !/^(https?:|data:|\/)/i.test(s.trim()); });

/** ¿Carga? → null si sí, o el motivo. */
export async function falla(url, { local, pedir = fetch } = {}) {
  const ruta = local(url);
  if (ruta) return (await fs.stat(ruta).catch(() => null))?.size ? null : 'no está en el disco';
  if (!/^https?:\/\//i.test(url)) return 'dirección incompleta';
  try {
    const r = await pedir(url, { signal: AbortSignal.timeout(15000), headers: { range: 'bytes=0-0' } });
    await r.body?.cancel?.().catch(() => {});
    return r.ok ? null : `contesta ${r.status}`;
  } catch (e) { return `no contesta (${e.name})`; }
}

export async function diagImagenesUnaVez({ clave = 'diag_imagenes_23dic', detalle = 'dz35xs', letraDetalle = 'AI' } = {}) {
  if (!pdb.activo()) return;
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING clave`, [clave, new Date().toISOString()])).rows.length) return;
  const L = (t) => console.log(`[diag imágenes] ${t}`);
  const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
  const { rutaLocal } = await import('../imagenes.js');
  const { visibles } = await import('./rutas.js');
  const leer = (f) => fs.readFile(f, 'utf8').catch(() => null);
  const ns = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE token IS NOT NULL AND baja IS NOT TRUE ORDER BY folio`)).rows;
  const vistas = new Map();
  const revisa = (u) => { if (!vistas.has(u)) vistas.set(u, falla(u, { local: rutaLocal })); return vistas.get(u); };
  let propuestas = 0, conFalla = 0;
  for (const n of ns) {
    const ver = new Set(visibles(n).map((o) => o.i));
    for (const [k, o] of (n.opciones || []).entries()) {
      const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
      const html = await leer(archivo);
      if (!html) { L(`${n.folio}/${k + 1} (${o.letra}) sin archivo`); continue; }
      propuestas++;
      const us = urlsDe(html), malas = [];
      for (let i = 0; i < us.length; i += 6) malas.push(...(await Promise.all(us.slice(i, i + 6).map(async (u) => [u, await revisa(u)]))).filter(([, m]) => m));
      const vacias = sinDireccion(html), orig = await leer(`${archivo}.orig`), idas = orig ? perdidas(orig, html) : [];
      if (malas.length || vacias.length || idas.length) {
        conFalla++;
        L(`${n.folio}/${k + 1} (${o.letra}) ${n.nombre} ${ver.has(k + 1) ? 'a la vista' : 'oculta'}: ${us.length} fotos · no cargan ${malas.length}${malas.length ? ` [${malas.slice(0, 6).map(([u, m]) => `${u.slice(-70)} ${m}`).join(' | ')}]` : ''} · sin dirección ${vacias.length}${vacias.length ? ` [${vacias.slice(0, 5).map((x) => x.slice(0, 160)).join(' | ')}]` : ''} · perdidas con un cambio ${idas.length}${idas.length ? ` [${idas.slice(0, 6).map((u) => u.slice(-60)).join(' | ')}]` : ''}`);
      }
      if (n.folio === detalle && o.letra === letraDetalle) {
        for (const [q, h] of [['ahora', html], ['.prev', await leer(`${archivo}.prev`)], ['.orig', orig]]) {
          const st = await fs.stat(q === 'ahora' ? archivo : `${archivo}${q}`).catch(() => null);
          L(`${detalle} ${q} ${st?.mtime?.toISOString() || 'no hay'} ${h?.length || 0} letras · panel: ${(h?.match(/<aside class="bi-der"[\s\S]*?<\/aside>/) || ['no está'])[0].slice(0, 2600)}`);
          L(`${detalle} ${q} estilos agregados: ${(h?.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []).slice(1).map((x) => x.slice(0, 700)).join(' ¦ ').slice(0, 4000)}`);
        }
      }
    }
  }
  L(`listo: ${ns.length} negocios, ${propuestas} propuestas, ${conFalla} con algo que ver`);
}
