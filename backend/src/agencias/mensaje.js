// El WhatsApp para el cliente de una agencia (29-dic-2026). Lleva una sola liga. Sebastián pidió por voz que ahí el cliente elija qué ver primero,
// las publicaciones o el sitio: ese paso es de prospectos/recorrido.js, y el mensaje solo lo pregunta cuando ya existe (ELIGE). Lo manda la agencia desde su propio WhatsApp: el servidor no manda nada.
import * as pdb from '../prospectos/db.js';
import { DOMINIOS } from '../prospectos/correos.js';
import { anotar, mesDelNegocio, pasoDe } from '../prospectos/recorrido.js';
import * as D from './datos.js';
import { PUBLICACIONES } from './produccion.js';

/** ¿La liga ya abre preguntando qué quiere ver primero? Se prende al subir ese cambio del recorrido; mientras, el mensaje no lo promete. */
export const ELIGE = false;
export const texto = (a, d, liga) => `Hola, equipo de *${d.nombre}*. Les escribo de ${a.nombre}.\nLes preparamos dos cosas con sus propias fotos: su página web y ${PUBLICACIONES} publicaciones con video para sus redes.\n\n${ELIGE ? '¿Qué prefieren ver primero, las publicaciones o la página? Aquí lo eligen:' : 'Aquí las ven:'}\n${liga}\n\nVéanlas con calma, escojan la que más les guste y díganme qué le cambiamos.`;

/** La agencia ya las vio y dijo que sí: desde aquí el cliente las puede ver en su liga. Todavía no se le manda nada. */
export async function aprobar(a, c, por) {
  const n = await pdb.porId(c.negocio_id), L = await import('../prospectos/ligas.js');
  if (!n?.token) throw new Error('todavía no tiene páginas');
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  if (await haciendo(n)) return null; // se está haciendo otro video: se aprueba cuando esté
  const codigo = c.codigo || await L.crearCodigo(n, { canal: 'agencia', paso: 0 });
  if (!c.codigo) await D.cambiar(a.id, c.id, { codigo });
  // Lo que ve su cliente es lo que se aprobó: "Regresar a la original" vuelve a esto y no a lo de antes de los cambios de la agencia.
  await olvidarOriginales(n).catch((e) => console.error('[agencias] originales', n.folio, e.message));
  if (!n.recorrido?.pedido_en) await anotar(n, { pedido_en: new Date().toISOString(), pedido_por: 'agencia' });
  await pdb.actualizar(n.id, { propuestas_aprobadas_en: new Date() });
  await pdb.q(`UPDATE prospeccion.meses SET revisado_en=coalesce(revisado_en, now()), revisado_por=coalesce(revisado_por, $2) WHERE negocio_id=$1 AND estado='listo'`, [n.id, por || 'agencia']);
  // Al final: si algo de arriba falla, sigue en "listo" y se puede tocar otra vez.
  return D.cambiar(a.id, c.id, { estado: 'aprobado', aprobado_en: new Date(), aprobado_por: por, avisos: [] }, { desde: 'listo' });
}
/** ¿Se está haciendo otro video de alguna de sus publicaciones? */
export const haciendo = async (n) => (await pdb.q(`SELECT 1 FROM prospeccion.meses WHERE negocio_id=$1 AND listo_en IS NOT NULL AND estado <> 'listo'`, [n.id])).rows.length > 0;
async function olvidarOriginales(n) {
  const fs = (await import('node:fs/promises')).default, path = (await import('node:path')).default, { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js'), dir = path.join(DIR_PROPUESTAS, path.basename(n.token));
  for (const f of await fs.readdir(dir).catch(() => [])) if (/\.(negocio|prev)$/.test(f)) await fs.unlink(path.join(dir, f));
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
  const { numeroVisto } = await import('./vista.js');
  for (const x of await pedidos(n)) out.push(`Pidió un cambio en la página ${await numeroVisto(n, x.numero)}: «${x.pedido}». ${x.resultado === 'aplicado' ? 'Ya se hizo.' : 'No se pudo hacer solo: hazlo tú desde Cambiar.'}`);
  if (n.baja) out.push('Pidió que no le escriban más.');
  const p = pasoDe(n);
  if (n.opcion_elegida) {
    out.push(`Eligió la página ${await numeroVisto(n, n.opcion_elegida)}.`);
  }
  if (p === 'plan') out.push('Está por elegir su plan.');
  if (p === 'cliente') out.push('Ya contrató.');
  return out;
}
const pedidos = async (n) => (await pdb.q(`SELECT numero, left(pedido, 300) AS pedido, resultado FROM prospeccion.pedidos_operadora WHERE negocio_id=$1 AND canal='negocio' ORDER BY id DESC LIMIT 6`, [n.id]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows.reverse();
export { mesDelNegocio };
