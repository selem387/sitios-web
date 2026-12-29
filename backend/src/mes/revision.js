// La operadora revisa las 30 antes de que el negocio las vea (23-dic-2026, Sebastián: "si la operadora las revisa"). En el
// calendario del equipo abre cada una y toca "Aprobar" o modifica su texto o su video; con las 30 vistas, las aprueba. Hasta
// entonces el negocio ve "Estamos terminando" y no se le puede enviar. La revisión automática corre antes que la de ella.
// calendarios.revision = { "<dia>": { ve, en, por } }: `ve` es la huella de lo que revisó, así que si esa publicación cambia después,
// vuelve a quedar sin revisar.
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';
import { deReferencia } from './venta.js';
import { letrero } from './tendencias.js';

const huella = (p) => crypto.createHash('sha1').update(JSON.stringify([p.video || p.imagen, p.texto])).digest('hex').slice(0, 12);
const cambios = async (cal) => (await import('../calendario/index.js')).conCambios(cal);
/** Días que faltan por revisar. */
export async function porRevisar(cal) { return (await cambios(cal)).filter((p) => cal.revision?.[p.dia]?.ve !== huella(p)).map((p) => p.dia); }
/** Las publicaciones como las lleva el mes (mes/generar.js), con su estado. */
async function delMes(cal) {
  const r = deReferencia(cal.referencia);
  return (r && (await pdb.q('SELECT m.publicaciones FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.mes=$2', [r.folio, r.mes])).rows[0]?.publicaciones) || [];
}
/** Días cuyo video se está regenerando; mientras, se ve el de antes. */
export const haciendo = async (cal) => (await delMes(cal)).filter((p) => p.anterior && p.estado !== 'lista').map((p) => p.dia);
/**
 * En qué debe fijarse la operadora: el texto nombra algo que la foto no muestra, o la voz no dice lo escrito. Lo de forma ("letras
 * cortadas") no se le enseña: casi siempre son los subtítulos, que salen por partes. → { dia: texto }
 */
export async function notas(cal) {
  return Object.fromEntries((await delMes(cal)).filter((p) => p.dia && /^fíjate: /.test(p.aviso || '')).map((p) => [p.dia, p.aviso.slice(8)]));
}

/** Las que van con formato de tendencia, para que la operadora sepa por qué suenan distinto. El negocio no lo ve. → { dia: texto } */
export async function tendencias(cal) {
  return Object.fromEntries((await delMes(cal)).filter((p) => p.dia && p.tendencia).map((p) => [p.dia, letrero(p.tendencia)]));
}

const mal = (status, m) => { throw Object.assign(new Error(m), { status }); };
const cq = async (s, p) => (await import('../entrevista/db.js')).q(s, p);
/** "Aprobar" en un día: es la marca de la operadora, aparte de lo que apruebe el negocio (calendarios.decisiones). → { faltan } */
export async function marcar(cal, dia, { por = null } = {}) {
  const p = (await cambios(cal)).find((x) => x.dia === Number(dia)) || mal(400, 'Ese día no existe.');
  const r = (await cq(`UPDATE calendarios SET revision = revision || $2::jsonb, actualizado=now() WHERE token=$1 RETURNING revision`, [cal.token, JSON.stringify({ [p.dia]: { ve: huella(p), en: new Date().toISOString(), por } })])).rows[0];
  return { faltan: await porRevisar({ ...cal, revision: r.revision }) };
}
/** "Terminar y mostrárselas al negocio": desde aquí el negocio las puede ver. No le manda nada. */
export async function aprobar(cal, { por = null } = {}) {
  const r = deReferencia(cal.referencia);
  if (!r) mal(404, 'Este calendario no es de un negocio.');
  const y = (await pdb.q('SELECT m.id, m.estado, m.fotos_dueno FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.mes=$2 AND m.revisado_en IS NOT NULL', [r.folio, r.mes])).rows[0];
  const F = await import('./fotos_dueno.js'), nuevas = F.enEspera(y), faltan = (await porRevisar(cal)).filter((d) => !nuevas.length || nuevas.includes(d));
  if (faltan.length) mal(409, faltan.length === 1 ? `Falta aprobar la del día ${faltan[0]}.` : `Faltan ${faltan.length} por aprobar.`);
  if (nuevas.length) {
    if (y.estado !== 'listo') mal(409, 'Todavía se está regenerando algún video. Vuelve en unos minutos.');
    await F.mostrar(y.id);
    console.log(`[mes] ${r.folio} ${r.mes} revisadas las que se rehicieron con sus fotos, por ${por || 'el equipo'}`);
    return { ok: true };
  }
  const x = (await pdb.q(`UPDATE prospeccion.meses m SET revisado_en=coalesce(m.revisado_en, now()), revisado_por=coalesce(m.revisado_por, $3) FROM prospeccion.negocios n WHERE n.id=m.negocio_id AND n.folio=$1 AND m.mes=$2 AND m.estado='listo' RETURNING m.id`, [r.folio, r.mes, por])).rows[0];
  if (!x) mal(409, 'Todavía se está regenerando algún video. Vuelve en unos minutos.');
  console.log(`[mes] ${r.folio} ${r.mes} revisadas por ${por || 'el equipo'}: ya las puede ver el negocio`);
  return { ok: true };
}
/** Terminó de hacerse o de rehacerse: si algo quedó distinto de lo que se revisó y el negocio todavía no lo recibe, se revisa otra vez. */
export async function quitarSiCambio(id) {
  const m = (await pdb.q('SELECT calendario, revisado_en, enviado_en, pagado_en, abierto_en, fotos_dueno FROM prospeccion.meses WHERE id=$1', [id])).rows[0];
  if (!m?.revisado_en || m.enviado_en || m.pagado_en) return false;
  // Su agencia ya se lo mandó y lo está viendo: no se le quita.
  if ((await pdb.q('SELECT 1 FROM prospeccion.agencia_clientes c JOIN prospeccion.meses m ON m.negocio_id=c.negocio_id WHERE m.id=$1 AND (c.enviado_en IS NOT NULL OR EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id=c.negocio_id AND k.codigo=c.codigo))', [id]).catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; })).rows.length) return false;
  // El dueño ya lo estaba viendo y mandó fotos: no se le quita el calendario. Ve las de antes hasta que la operadora aprueba las nuevas (fotos_dueno.comoLoVe).
  if (m.abierto_en && m.fotos_dueno?.usadas_a) return false;
  const cal = m.calendario && await (await import('../calendario/index.js')).leer(m.calendario);
  if (!cal || !(await porRevisar(cal)).length) return false;
  await pdb.q('UPDATE prospeccion.meses SET revisado_en=NULL, revisado_por=NULL WHERE id=$1', [id]);
  return true;
}
/** ¿El negocio ya las puede ver? n y m: sus filas. El de prueba no espera revisión: ahí se recorre lo que ve el negocio. */
export const visible = (n, m) => Boolean(n?.prueba || m?.revisado_en || m?.enviado_en || m?.pagado_en);
