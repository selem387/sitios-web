// Datos para armar la página "Negocios" (22-dic-2026): deja en la bitácora, una vez por arranque, cómo está cada negocio con
// propuestas y qué pláticas del chat ya tienen propuestas. Solo lee: no cambia nada ni le escribe a nadie.
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';
import { visibles, conRevision, paraNegocio } from './rutas.js';

const d = (x) => (x ? new Date(x).toISOString().slice(0, 16) : '-');

export async function diagNegocios({ decir = console.log } = {}) {
  if (!pdb.activo()) return;
  const cols = (await pdb.q(`SELECT column_name c, data_type t, is_nullable n, column_default f FROM information_schema.columns WHERE table_schema='prospeccion' AND table_name='negocios' ORDER BY ordinal_position`)).rows;
  decir(`[negocios diag] columnas: ${cols.map((x) => `${x.c}:${x.t}${x.n === 'NO' ? '!' : ''}${x.f ? '=' : ''}`).join(' ')}`);
  const res = (await pdb.q(`SELECT conname, pg_get_constraintdef(oid) d FROM pg_constraint WHERE conrelid = 'prospeccion.negocios'::regclass`)).rows;
  decir(`[negocios diag] restricciones: ${res.map((x) => `${x.conname} ${x.d}`).join(' | ')}`);
  const est = (await pdb.q(`SELECT coalesce(estado,'-') e, coalesce(revision_estado,'-') r, (token IS NOT NULL) t, baja, count(*)::int n FROM prospeccion.negocios GROUP BY 1,2,3,4 ORDER BY 5 DESC`)).rows;
  decir(`[negocios diag] estados: ${est.map((x) => `${x.e}/${x.r}/${x.t ? 'con' : 'sin'} propuestas${x.baja ? '/baja' : ''}: ${x.n}`).join(' · ')}`);
  const ns = (await pdb.q(`SELECT n.*, (SELECT json_agg(json_build_object('c',v.canal,'p',v.paso,'e',v.estado,'m',v.detalle->>'manual','f',v.creado) ORDER BY v.creado) FROM prospeccion.envios v WHERE v.negocio_id=n.id) env,
      (SELECT json_object_agg(x.tipo, x.k) FROM (SELECT tipo, count(*) k FROM prospeccion.clics WHERE negocio_id=n.id GROUP BY tipo) x) cl,
      (SELECT json_object_agg(x.de, x.k) FROM (SELECT de, count(*) k FROM prospeccion.wa_mensajes WHERE negocio_id=n.id GROUP BY de) x) wa
    FROM prospeccion.negocios n WHERE n.token IS NOT NULL ORDER BY n.folio`)).rows;
  for (const x of ns) {
    const n = await conRevision(x).catch(() => x);
    decir(`[negocios diag] ${n.folio} ${n.nombre} · ${n.giro || '-'}/${n.tipo || '-'} · ${n.estado}/${n.revision_estado || '-'}/${n.revision_auto || '-'} · regenerado ${d(n.regenerado_en)} correo_rev ${d(n.revision_correo)} act ${d(n.actualizado)} · op ${n.operadora ? 'sí' : 'no'} · ve ${paraNegocio(n).length} de ${visibles(n).length}/${(n.opciones || []).length} · cel ${n.celular || n.telefono ? 'sí' : 'no'} · pago ${n.pago_estado || '-'}/${n.suscripcion_estado || '-'} · cal ${n.calentamiento?.estado || '-'} · env ${(n.env || []).map((v) => `${v.c}${v.p}:${v.e}${v.m === 'true' ? '(mano)' : ''}@${d(v.f)}`).join(',') || '-'} · clics ${JSON.stringify(n.cl || {})} · wa ${JSON.stringify(n.wa || {})}`);
  }
  const es = (await edb.q(`SELECT DISTINCT ON (e.usuario_id) e.usuario_id u, e.canal, e.estado, e.metadata->>'motor' m, e.brief->'negocio'->>'nombre' nom, e.brief->'negocio'->>'giro_texto' giro, e.brief#>>'{marca,propuestas,estado}' pe,
      coalesce(jsonb_array_length(CASE WHEN jsonb_typeof(e.brief#>'{marca,propuestas,opciones}')='array' THEN e.brief#>'{marca,propuestas,opciones}' END),0) ops, e.brief#>>'{pago_pagina,estado}' pago, e.creado, e.actualizado,
      (SELECT string_agg(coalesce(s.dominio,'-')||':'||s.estado, ',') FROM sitios_vivos s WHERE s.entrevista_id=e.id) vivo
    FROM entrevistas e WHERE e.usuario_id NOT LIKE 'web-prospecto-%' AND e.estado <> 'cancelada' ORDER BY e.usuario_id, e.creado DESC`)).rows;
  decir(`[negocios diag] pláticas del chat: ${es.length}, con propuestas ${es.filter((x) => x.ops).length}, con sitio ${es.filter((x) => x.vivo).length}`);
  for (const x of es.filter((y) => y.ops || y.vivo)) decir(`[negocios diag] chat ${x.u.slice(0, 12)} ${x.canal}/${x.m || 'guion'} · ${x.nom || '-'} · ${x.giro || '-'} · ${x.estado} · propuestas ${x.pe || '-'} ${x.ops} · pago ${x.pago || '-'} · vivo ${x.vivo || '-'} · ${d(x.creado)} a ${d(x.actualizado)}`);
}
