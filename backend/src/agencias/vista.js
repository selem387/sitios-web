// Lo que la agencia revisa antes de mandarlo: las páginas que verá su cliente, en el mismo orden y con el mismo número, y sus publicaciones.
import * as pdb from '../prospectos/db.js';
import { DOMINIOS } from '../prospectos/correos.js';

/** Al aprobarlas, el cliente ve todas las que no están ocultas: son estas. */
const visibles = async (n) => { const R = await import('../prospectos/rutas.js'); return R.visibles(await R.conRevision(n)); };
export const numeroVisto = async (n, i) => (await visibles(n)).findIndex((o) => o.i === Number(i)) + 1 || Number(i);
/** → [{ numero, nombre, url }]. Con ?eq=1 no cuenta como visita del cliente. */
export const paginas = async (n) => (n?.token ? (await visibles(n)).map((o, k) => ({ numero: k + 1, nombre: o.nombre || '', url: `https://${DOMINIOS()[0]}/p/${n.folio}/${o.i}?eq=1`, cambiar: `https://${DOMINIOS()[0]}/p/${n.folio}/${o.i}/editar?eq=1` })) : []);
/** → [{ dia, imagen, video, texto }] de su mes, o [] si todavía no están */
export async function publicaciones(n) {
  const m = (await pdb.q(`SELECT calendario, estado FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1`, [n.id])).rows[0];
  if (!m?.calendario) return [];
  const C = await import('../calendario/index.js'), cal = await C.leer(m.calendario);
  if (!cal) return [];
  const RV = await import('../mes/revision.js'), van = new Set(await RV.haciendo(cal)), notas = await RV.notas(cal);
  return C.conCambios(cal).filter((p) => !p.adelanto).map((p) => ({ dia: p.dia, imagen: p.imagen, video: p.video, texto: p.texto, haciendo: van.has(p.dia), fallo: /no salió el video nuevo/.test(notas[p.dia] || '') }));
}
/** Las que se rehicieron con fotos que mandó el cliente y todavía no se le enseñan. → { id, dias } o null */
export async function conSusFotos(n) {
  const m = (await pdb.q(`SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND estado='listo' ORDER BY mes DESC LIMIT 1`, [n.id])).rows[0], dias = m ? (await import('../mes/fotos_dueno.js')).enEspera(m) : [];
  return dias.length ? { id: m.id, dias } : null;
}
/** Cuántas van hechas. */
export const avance = async (n) => (await pdb.q(`SELECT (SELECT count(*)::int FROM jsonb_array_elements(publicaciones) p WHERE p->>'estado'='lista') AS hechas, jsonb_array_length(publicaciones) AS total FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1`, [n.id])).rows[0] || { hechas: 0, total: 0 };
