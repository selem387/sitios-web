// Negocios que nacen en el chat ("Nuevo negocio") dentro de la página "Negocios" (22-dic-2026, Sebastián: "aparecen en la
// lista de negocios"; "en cuanto termina el proceso de generación, pasan directamente a por revisar").
// - Sin propuestas todavía: En preparación, con la liga para seguir en su chat.
// - Con propuestas: Por revisar. Al tocar "Editar propuestas" se le da su folio (desdeChat) y desde ahí sigue el mismo camino
//   que los demás: editor, aprobar, vista del negocio y enviar. Hasta ese toque no se crea nada.
// - Con su página en línea: Clientes.
// Las propuestas son los mismos archivos: lo que se cambia en el editor es lo que se ve en el chat, y al revés.
import crypto from 'node:crypto';
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';

const DIA = 86400e3;
/** Pláticas a medias: solo las de los últimos 30 días y con nombre. */
export const DIAS_A_MEDIAS = 30;
/** Las de prueba y demostración no son negocios. */
export const esPrueba = (x) => /(^|-)(prueba|demo|test)(-|$)/i.test(String(x.usuario_id || '')) || /\b(prueba|demo)\b/i.test(String(x.nombre || ''));

export const SQL_CHAT = `SELECT DISTINCT ON (e.usuario_id) e.id, e.usuario_id, e.estado, e.brief->'negocio'->>'nombre' AS nombre, e.brief->'negocio'->>'giro_texto' AS giro_texto,
    e.brief->'negocio'->>'arquetipo' AS arquetipo, e.brief#>'{marca,propuestas}' AS propuestas, e.creado, e.actualizado,
    (SELECT json_build_object('id', s.id, 'dominio', s.dominio, 'slug', s.slug) FROM sitios_vivos s WHERE s.entrevista_id = e.id AND s.estado = 'activo') AS vivo
  FROM entrevistas e WHERE e.usuario_id NOT LIKE 'web-prospecto-%' AND e.estado <> 'cancelada' ORDER BY e.usuario_id, e.creado DESC`;

/** Fila para la página, o null si no va en la lista. */
export function filaChat(x, { ahora = new Date(), giroDe, atraso, urlSitio, minimo = 4 }) {
  if (!x.nombre || esPrueba(x)) return null;
  const ops = (Array.isArray(x.propuestas?.opciones) ? x.propuestas.opciones : []).filter((o) => o?.letra || o?.etiqueta);
  const base = { f: `chat-${x.id}`, n: x.nombre, g: giroDe({ giro: x.arquetipo, tipo: x.giro_texto }), o: '', d: null, tarde: null, p1: ops.length || x.vivo ? 1 : null,
    chat: /^web-[a-z0-9-]{8,60}$/.test(x.usuario_id) ? `/chat?c=${encodeURIComponent(x.usuario_id)}` : '' };
  if (x.vivo) return { ...base, e: 'clientes', s: 'Página en línea', dom: x.vivo.dominio || '', pag: urlSitio(x.vivo), plan: '', mal: '' };
  if (ops.length) {
    // Desde cuándo: el último movimiento de su plática (no se guarda la fecha en que salieron sus propuestas).
    const at = atraso({ e: 'revisar', desde: x.actualizado }, { ahora });
    return { ...base, e: 'revisar', s: `${ops.length} ${ops.length === 1 ? 'propuesta' : 'propuestas'}, hechas en el chat${ops.length < minimo ? `; faltan ${minimo - ops.length} para el mínimo` : ''}`, d: at.dias, tarde: at.tarde };
  }
  if (ahora - new Date(x.actualizado) > DIAS_A_MEDIAS * DIA) return null;
  return { ...base, e: 'preparacion', fase: 'chat', s: 'Su plática sigue abierta' };
}

export async function leerChat({ cuenta = null, ahora = new Date(), deps = {} } = {}) {
  const { giroDe, atraso } = await import('./negocios.js');
  const urlSitio = deps.urlSitio || (await import('../panel/cambios_vivo.js')).urlSitio;
  const filas = deps.filas || (await edb.q(SQL_CHAT)).rows;
  // Los que ya tienen folio salen como cualquier negocio.
  const conFolio = new Set(deps.conFolio || (await pdb.q(`SELECT entrevista_id FROM prospeccion.negocios WHERE entrevista_id IS NOT NULL`)).rows.map((r) => String(r.entrevista_id)));
  // El operador general ve todas; a una operadora le tocan las suyas.
  const suyas = !cuenta || cuenta.operador === 'general' ? null : new Set(await (deps.paginasDe || (await import('../cuentas/index.js')).paginasDe)(cuenta));
  return filas.filter((x) => !conFolio.has(String(x.id)) && (!suyas || suyas.has(x.usuario_id))).map((x) => filaChat(x, { ahora, giroDe, atraso, urlSitio })).filter(Boolean);
}

const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const folioNuevo = () => Array.from(crypto.randomBytes(6), (b) => LETRAS[b % LETRAS.length]).join('');

/** Le da folio a un negocio del chat para seguir en la lista. Se puede repetir: siempre regresa el mismo. No le escribe a nadie. */
export async function desdeChat(id, { cuenta = null, ahora = new Date() } = {}) {
  if (!/^[0-9a-f-]{36}$/.test(String(id || ''))) return { ok: false, motivo: 'No encontré ese negocio.' };
  const e = await edb.obtener(id);
  if (!e || /^web-prospecto-/.test(e.usuario_id)) return { ok: false, motivo: 'No encontré ese negocio.' };
  if (cuenta && cuenta.operador !== 'general' && !(await (await import('../cuentas/index.js')).puedeVer(cuenta, e.usuario_id))) return { ok: false, motivo: 'Este negocio no es de tu cuenta.' };
  const p = e.brief?.marca?.propuestas, ops = (p?.opciones || []).filter((o) => o?.letra || o?.etiqueta);
  if (!p?.token || !ops.length) return { ok: false, motivo: 'Todavía no tiene propuestas.' };
  const { migrarNegocios } = await import('./negocios.js');
  await migrarNegocios();
  await (await import('./redes_enriquecer.js')).migrar();
  const lugar = `chat:${e.usuario_id}`;
  const ya = async () => (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE place_id=$1 OR entrevista_id=$2 ORDER BY id LIMIT 1`, [lugar, e.id])).rows[0];
  let n = await ya();
  if (!n) {
    const c = e.brief?.contacto || {}, neg = e.brief?.negocio || {};
    const tel = String(c.whatsapp || c.telefono || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
    const opciones = ops.map((o) => ({ letra: o.letra || o.etiqueta, nombre: o.nombre || '', url: o.url || '' }));
    for (let k = 0; k < 5 && !n; k++) {
      // revision_correo, revision_estado 'chat' y redes_estado puestos: así no entra a la fila de revisión de la operadora,
      // no le cuenta como pendiente ni se le buscan redes.
      await pdb.q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, celular, estado, token, opciones, entrevista_id, revision_correo, revision_estado, redes_estado, operadora)
        VALUES ($1,$2,$3,'chat',$4,$5,$6,'construido',$7,$8,$9,$10,'chat','listo',$11) ON CONFLICT DO NOTHING`,
      [lugar, folioNuevo(), neg.arquetipo || 'generico', neg.nombre || e.nombre || 'Negocio', String(neg.giro_texto || '').slice(0, 200) || null, tel.length === 10 ? tel : null, p.token, JSON.stringify(opciones), e.id, ahora, cuenta?.operador && cuenta.operador !== 'general' ? cuenta.email || null : null]);
      n = await ya();
    }
    if (!n) throw new Error('no se pudo dar de alta');
    console.log(`[negocios] ${n.folio} ${n.nombre}: alta desde el chat`);
  }
  // Plática del editor: aparte de la del chat, para que Ari y la asistente de revisión no se mezclen.
  const { usuarioDe } = await import('./construir.js');
  const u = usuarioDe(n.folio);
  if (!(await edb.q(`SELECT 1 FROM entrevistas WHERE usuario_id=$1 LIMIT 1`, [u])).rows.length) {
    const s = await edb.crear({ id: crypto.randomUUID(), usuario_id: u, canal: 'web', metadata: { motor: 'operadora', operadora: cuenta?.email || null, prospecto: { folio: n.folio, negocio_id: n.id }, desde_chat: e.usuario_id } });
    await edb.guardar(s.id, { nombre: n.nombre, bloque_actual: 'B7', brief: e.brief });
  }
  return { ok: true, folio: n.folio };
}
