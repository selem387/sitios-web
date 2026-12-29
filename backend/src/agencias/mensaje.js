// El WhatsApp para el cliente de una agencia (29-dic-2026). Lleva una sola liga y le pregunta qué quiere ver primero, como lo pidió Sebastián por
// voz: "¿qué prefieres ver primero, las publicaciones o el sitio?". Lo manda la agencia desde su propio WhatsApp: el servidor no manda nada.
import * as pdb from '../prospectos/db.js';
import { DOMINIOS } from '../prospectos/correos.js';
import { anotar, mesDelNegocio, pasoDe } from '../prospectos/recorrido.js';
import * as D from './datos.js';
import { PUBLICACIONES } from './produccion.js';

export const texto = (a, d, liga) => `Hola, equipo de *${d.nombre}*. Les escribo de ${a.nombre}.\nLes preparamos dos cosas con sus propias fotos: su página web y ${PUBLICACIONES} publicaciones con video para sus redes.\n\n¿Qué prefieren ver primero, las publicaciones o la página? Aquí lo eligen:\n${liga}\n\nVéanlas con calma, escojan la que más les guste y díganme qué le cambiamos.`;

/** La agencia ya las vio y dijo que sí: desde aquí el cliente las puede ver en su liga. Todavía no se le manda nada. */
export async function aprobar(a, c, por) {
  const n = await pdb.porId(c.negocio_id), L = await import('../prospectos/ligas.js');
  if (!n?.token) throw new Error('todavía no tiene páginas');
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  const codigo = c.codigo || await L.crearCodigo(n, { canal: 'agencia', paso: 0 });
  const x = await D.cambiar(a.id, c.id, { estado: 'aprobado', aprobado_en: new Date(), aprobado_por: por, codigo }, { desde: 'listo' });
  if (!x) return null;
  if (!n.recorrido?.pedido_en) await anotar(n, { pedido_en: new Date().toISOString(), pedido_por: 'agencia' });
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: new Date() });
  await pdb.q(`UPDATE prospeccion.meses SET revisado_en=coalesce(revisado_en, now()), revisado_por=coalesce(revisado_por, $2) WHERE negocio_id=$1 AND estado='listo'`, [n.id, por || 'agencia']);
  return x;
}
export const ligaDe = (n, codigo) => `https://${DOMINIOS()[0]}/p/${n.folio}/${codigo}`;
/** → { texto, liga, wa: https://wa.me/… o null si no tiene celular } */
export function para(a, c, n) {
  const liga = ligaDe(n, c.codigo), t = texto(a, c.datos, liga), cel = c.datos.whatsapp;
  return { texto: t, liga, wa: cel ? `https://wa.me/52${cel}?text=${encodeURIComponent(t)}` : null };
}
/** Qué ha hecho el cliente con su liga, en palabras. → [texto] */
export async function loQueHizo(c, n) {
  const k = (await pdb.q(`SELECT min(creado) AS primera, count(*)::int AS veces FROM prospeccion.clics WHERE negocio_id=$1 AND tipo='ver' AND codigo=$2`, [n.id, c.codigo])).rows[0], out = [];
  out.push(k?.veces ? `Abrió su liga ${k.veces === 1 ? 'una vez' : `${k.veces} veces`}.` : 'Todavía no abre su liga.');
  const p = pasoDe(n);
  if (n.opcion_elegida) {
    const { numeroVisto } = await import('./vista.js');
    out.push(`Eligió la página ${await numeroVisto(n, n.opcion_elegida)}.`);
  }
  if (p === 'plan') out.push('Está por elegir su plan.');
  if (p === 'cliente') out.push('Ya contrató.');
  return out;
}
export { mesDelNegocio };
