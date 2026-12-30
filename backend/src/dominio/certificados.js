// Regla dura de Sebastián (30-dic-2026): cuando se asigna un dominio a un sitio, su certificado siempre queda bien.
// Aquí entra TODO dominio que se le ponga a un sitio (chat, compra, panel, semillas, scripts). El dominio se anota y el
// servicio `dominios` pide y comprueba el certificado; sitios_vivos.dominio, que es lo que usan las ligas y los avisos, se
// llena hasta que el dominio y su www tienen certificado y la página abre. Mientras, el sitio sigue en su liga de siempre.
import * as db from '../entrevista/db.js';
import { asignarDominio } from '../generador/dominios.js';
import { avisarEquipo } from '../entrevista/avisos.js';
import { conexionConfigurada, certificados, alertasVistas } from './conexion.js';

/** Pone un dominio en un sitio en vivo. No lo anuncia: eso pasa cuando confirmarDominio() lo da por listo. */
export async function ponerDominioEnSitio({ sv, entrevista, dominio }) {
  const d = String(dominio || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  // Nadie le quita su dirección a otro sitio.
  const otro = (await db.q('SELECT id FROM sitios_vivos WHERE dominio=$1 AND id<>$2', [d, sv.id])).rows[0];
  if (otro) throw Object.assign(new Error(`${d} ya es de otro sitio (${otro.id})`), { status: 409 });
  await asignarDominio({ dominio: d, entrevista_id: entrevista.id, modo: 'vivo', datos: { nombre: entrevista.brief?.negocio?.nombre || entrevista.nombre, sitio_vivo_id: sv.id, por_confirmar: true } });
  // El que estaba pendiente antes ya no se le pone: manda el último que se eligió.
  await db.q(`UPDATE dominios_cliente SET datos=datos-'por_confirmar' WHERE modo='vivo' AND datos->>'sitio_vivo_id'=$1 AND dominio<>$2`, [String(sv.id), d]);
  if (conexionConfigurada()) certificados([d], { ya: true }).catch((err) => console.error('[certificado]', d, err.message));
  return d;
}

/** ¿Este sitio ya tiene anotado ese dominio (aunque su certificado siga pendiente)? */
export async function yaPuesto(svId, dominio) {
  return (await db.q(`SELECT 1 FROM dominios_cliente WHERE dominio=$1 AND modo='vivo' AND datos->>'sitio_vivo_id'=$2`, [dominio, String(svId)]).catch(() => ({ rowCount: 0 }))).rowCount > 0;
}

/** Ya pasó la revisión: desde aquí las ligas del sitio usan su dominio. Se puede llamar las veces que sea. */
export async function confirmarDominio(dominio) {
  // Solo lo recién puesto: si un sitio tuvo antes otro dominio que también abre, no se le regresa.
  const reg = (await db.q(`SELECT * FROM dominios_cliente WHERE dominio=$1 AND modo='vivo' AND datos->>'por_confirmar'='true'`, [dominio]).catch(() => ({ rows: [] }))).rows[0];
  if (!reg) return null;
  const sv = (await db.q('SELECT id, dominio FROM sitios_vivos WHERE id::text=$1', [String(reg.datos.sitio_vivo_id)])).rows[0];
  if (!sv) return null;
  const otro = (await db.q('SELECT id FROM sitios_vivos WHERE dominio=$1 AND id<>$2', [dominio, sv.id])).rows[0];
  if (otro) { console.error(`[certificado] ${dominio} ya es de otro sitio (${otro.id}); no se le pone a ${sv.id}`); return null; }
  if (sv.dominio !== dominio) {
    await db.q('UPDATE sitios_vivos SET dominio=$2, actualizado=now() WHERE id=$1', [sv.id, dominio]);
    (await import('../panel/sitios.js')).invalidar(sv.id);
    await db.evento(reg.entrevista_id, 'dominio_con_certificado', { dominio, sitio_vivo_id: sv.id }).catch(() => {});
    console.log(`[certificado] ${dominio} listo: el sitio ${sv.id} ya usa su dominio`);
  }
  await db.q(`UPDATE dominios_cliente SET datos=datos-'por_confirmar' WHERE dominio=$1`, [dominio]);
  return sv.id;
}

/** Confirma el dominio y dice si es el que el sitio de esta entrevista tiene puesto (sin sitio en vivo no hay con qué comparar). */
export async function dominioDelSitio(entrevistaId, dominio) {
  await confirmarDominio(dominio);
  const sv = (await db.q('SELECT dominio FROM sitios_vivos WHERE entrevista_id=$1', [entrevistaId]).catch(() => ({ rows: [] }))).rows[0];
  return !sv || sv.dominio === dominio;
}

/** Dominios que hoy tiene un sitio (o que se le acaban de poner), y los del chat. */
const LISTA = `SELECT d.dominio FROM dominios_cliente d LEFT JOIN sitios_vivos s ON s.id::text = d.datos->>'sitio_vivo_id' OR s.dominio = d.dominio
  WHERE d.modo='chat' OR (d.modo='vivo' AND s.estado='activo' AND (s.dominio=d.dominio OR d.datos->>'por_confirmar'='true'))
  UNION SELECT dominio FROM sitios_vivos WHERE dominio IS NOT NULL AND estado='activo' ORDER BY 1`;

const DICE = { sin_certificado: 'no tiene certificado', pedido: 'no se ha logrado su certificado', sin_dns: 'no apunta a nuestro servidor', sin_conexion: 'no contesta', pagina_falla: 'tiene certificado pero la página no abre' };

/** Cron: manda la lista completa de dominios asignados, confirma los que ya quedaron y avisa al equipo de los que no. */
export async function cronCertificados({ pedir = certificados, configurada = conexionConfigurada, avisar = avisarEquipo, vistas = alertasVistas } = {}) {
  if (!configurada()) return null;
  const lista = (await db.q(LISTA).catch((err) => { console.error('[certificado] lista', err.message); return { rows: [] }; })).rows.map((x) => x.dominio);
  if (!lista.length) return null;
  const r = await pedir(lista);
  for (const d of (r.dominios || []).filter((x) => x.listo)) await confirmarDominio(d.dominio).catch((err) => console.error('[certificado] confirmar', d.dominio, err.message));
  const mal = (r.dominios || []).filter((x) => !x.listo);
  if (mal.length) console.log(`[certificado] pendientes: ${mal.map((d) => `${d.dominio} (${(d.hosts || []).filter((h) => h.estado !== 'listo').map((h) => `${h.host} ${h.estado}`).join(', ') || 'sin revisar'})`).join(' · ')}`);
  if (r.alertas?.length) {
    await avisar('Dominios sin certificado o que no abren', r.alertas.map((a) => `${a.host}: ${DICE[a.estado] || a.estado}${a.intentos ? `; se pidió ${a.intentos} veces y se sigue intentando` : ''}. ${a.error || ''}`.trim()).join('\n'));
    await vistas(r.alertas.map((a) => a.host));
  }
  return r;
}
