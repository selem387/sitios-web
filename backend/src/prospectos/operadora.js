// Revisión de prospectos por una operadora (11-dic-2026, decisiones de Sebastián; doc claude/revision-operadora-intiviso-2026-12-11.md).
// Sin cola de correos: la operadora (hoy Jessica, de Intiviso: intiviso.lab@gmail.com) recibe UN correo con UN prospecto
// (todos sus datos + liga a su sesión de chat, asignada a su cuenta de operadora). En el chat le pide a su asistente
// cambios al HTML de cualquier propuesta, oculta las que no le gusten, genera el WhatsApp para el prospecto (último
// mensaje de la sesión) y pide "Revisar otro prospecto" o descarta el negocio; ahí sale el correo del siguiente.
// Cada prospecto se regenera con las plantillas vigentes; la del siguiente arranca al mandar el correo del anterior.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as edb from '../entrevista/db.js';
import * as pdb from './db.js';
import { construir, usuarioDe } from './construir.js';
import { DOMINIOS, ETIQUETA, ghl, ghlTags } from './correos.js';
import { textoResumen, ligaEquipo } from './revision_flujo.js';
import { visibles, PAQUETE, TEXTO_VER_MAS } from './rutas.js';
import { migrarCuentas } from '../cuentas/index.js';
import { marcaDe, MARCAS } from './marca.js';
import { cuerpoPubs, plantillaExtraAprobada, PLANTILLA_PUBS_NOMBRE } from './ycloud_config.js';
import { enRecorrido } from './recorrido.js';

export const MOTOR_OPERADORA = 'operadora';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CORREO_OPERADORA = () => String(process.env.PROSPECCION_OPERADORA_CORREO || 'intiviso.lab@gmail.com').trim().toLowerCase();
const CHAT_URL = () => String(process.env.PROSPECCION_CHAT_URL || 'https://websites.timewins.ai/chat').replace(/\/$/, '');
/** Nombre con el que firma cada operadora el WhatsApp ({{operadora}} de la plantilla). */
// 22-dic-2026 (Sebastián): "Jessica se escribe con Y y con una sola S". Lo que la gente lee dice Yesica, aunque una
// variable vieja todavía traiga "Jessica". Las claves internas (su cuenta intiviso.lab@gmail.com) no cambian.
export const conY = (n) => (/^jessica$/i.test(String(n || '').trim()) ? 'Yesica' : n);
export function nombreOperadora(correo) {
  let mapa = { 'intiviso.lab@gmail.com': 'Yesica' };
  try { mapa = { ...mapa, ...JSON.parse(process.env.PROSPECCION_OPERADORAS || '{}') }; } catch {}
  return conY(mapa[String(correo || '').toLowerCase()] || 'el equipo');
}
export const ligaPropuestas = (n) => `https://${DOMINIOS()[0]}/p/${n.folio}`;
/** Liga del editor del negocio (chat a la izquierda, lista de propuestas arriba, sitio a la derecha), abierto en la
 *  primera propuesta que ve el negocio (`primera` = su número). Pedido de Sebastián, 14-dic-2026. */
export const ligaEditorNegocio = (n, primera = 1) => `https://${DOMINIOS()[0]}/p/${n.folio}/${primera}/editar`;
/** La única liga del WhatsApp al negocio (Sebastián, 17-dic-2026, a pedido de Jessica): primero su página de propuestas,
 *  con las miniaturas de su paquete de 4 y el botón para ver las demás; desde cada miniatura, "Pedir cambios" abre su
 *  editor (/p/<folio>/<n>/editar) como segundo paso. Antes la liga abría directo el editor. */
export const ligaWhatsApp = (n) => ligaPropuestas(n);
/** Celular a 52 + 10 dígitos (México). null si no hay. */
export function celularDe(n) {
  const d = String(n.celular || n.telefono || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
  return d.length === 10 ? `52${d}` : null;
}

/** Texto del WhatsApp para el negocio, en palabras de Sebastián (14-dic-2026), firmado con el sitio de Intiviso.
 *  `operadora` se queda por compatibilidad; el texto ya no la nombra. */
export const FIRMA_INTIVISO = 'https://intiviso.com';
/** Trae su mes de publicaciones, que decide qué texto le toca. Sin "Generar propuestas" no hace falta: su liga no las enseña. */
export const conMes = async (n) => (n && enRecorrido(n) && n.mes_pub === undefined ? { ...n, mes_pub: await (await import('../mes/venta.js')).mesDe(n) } : n);
/** ¿Su liga le va a enseñar sus 30 publicaciones? Hechas, revisadas por la operadora y con el recorrido de una sola liga (recorrido.js). */
export function tieneSus30(n) {
  const m = n?.mes_pub;
  return Boolean(enRecorrido(n) && m?.estado === 'listo' && Number(m.listas) >= 30 && (n.prueba || m.revisado_en || m.enviado_en));
}
/** "Soy Yesica, de Intiviso." o, en los negocios de Blanca, "Soy Blanca, de TimeWins." */
export function presenta(n) {
  const m = marcaDe(n);
  if (m === MARCAS.intiviso) return 'Soy Yesica, de Intiviso.';
  const correo = String(n.asignado_a || n.operadora || '').trim().toLowerCase(), q = nombreOperadora(correo);
  const quien = q !== 'el equipo' ? q : /^blanca\./.test(correo) ? 'Blanca' : '';
  return quien ? `Soy ${quien}, de ${m.nombre}.` : `Somos ${m.nombre}.`;
}
/** porPlantilla: sale solo por YCloud. Ahí el texto con publicaciones es el que aprobó Meta, firmado por Yesica: los de TimeWins siguen con el de antes. */
export function textoWhatsApp(n, operadora, liga = ligaWhatsApp(n), { porPlantilla = false } = {}) {
  // 23-dic-2026: páginas y publicaciones en un solo mensaje, cuando Meta lo apruebe y solo a quien ya las puede ver en su liga.
  if (plantillaExtraAprobada(PLANTILLA_PUBS_NOMBRE) && tieneSus30(n) && !(porPlantilla && marcaDe(n) !== MARCAS.intiviso)) return cuerpoPubs(n.nombre, liga, presenta(n));
  // 23-dic-2026: la firma es la de la marca de la operadora del negocio (Blanca: TimeWins; las demás: Intiviso).
  const m = marcaDe(n);
  return `Hola, equipo de *${n.nombre}*,\nVimos que no tienen página web, donde los pueda encontrar la IA y Google. Hicimos propuestas de página web para su negocio, con sus fotos de Google y sus redes, y nos encantaría saber su opinión.\n${liga}\n\n${m.nombre}\n${m.sitio}`;
}

let listo = false;
export async function migrarOperadora() {
  if (listo) return;
  await pdb.migrar();
  for (const col of ['revision_estado text', 'revision_correo timestamptz', 'regenerado_en timestamptz', 'ocultas jsonb', 'descarte_motivo text', 'wa_texto text', 'operadora text', 'puntajes jsonb']) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  listo = true;
}

/** Prospectos que faltan por revisar, de más a menos reseñas. Los de prueba no: a la operadora no le toca revisarlos. */
export async function candidatos(limite = 2, { sinDudosas = false } = {}) {
  return (await pdb.q(`SELECT n.* FROM prospeccion.negocios n
    WHERE NOT n.baja AND to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true' AND n.anuncio_en IS NULL AND n.revision_correo IS NULL AND coalesce(n.revision_estado, '') NOT IN ('descartado', 'fallo')
      AND coalesce(nullif(n.celular, ''), nullif(n.telefono, '')) IS NOT NULL AND n.place_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp')
      AND NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige', 'elige_cambios', 'whatsapp', 'baja'))
      ${sinDudosas ? "AND coalesce(n.revision_auto, '') <> 'dudosa'" : ''}
    ORDER BY (n.regenerado_en IS NOT NULL) DESC, n.resenas DESC NULLS LAST LIMIT $1`, [limite])).rows.filter((n) => celularDe(n));
}

/** Primer mensaje de la sesión de revisión: lo que verá el negocio con sus números fijos, una sola liga para verlas todas
 *  y qué puede hacer la operadora (15-dic-2026: antes iba una liga por propuesta). */
export function mensajeRevision(n, opciones, dom) {
  const m = { ...n, opciones: opciones || n.opciones || [] };
  return `Propuestas para *${n.nombre}* (folio ${n.folio}), hechas con sus fotos de Google Maps y sus redes.\n\n${textoResumen(m, { dom, canal: 'chat' })}\n\nEl negocio verá primero las ${PAQUETE} mejor calificadas y un botón *${TEXTO_VER_MAS}* para las demás. Cuando todo esté bien, toca *Generar WhatsApp del negocio*.`;
}

const corriendo = new Map(); // id → promesa de regeneración en este proceso
/** Regenera las propuestas de un prospecto con las plantillas vigentes (una sola vez a la vez por prospecto). */
export function regenerar(id) {
  if (corriendo.has(id)) return corriendo.get(id);
  const p = (async () => {
    await migrarOperadora();
    await pdb.actualizar(id, { ocultas: null });
    // La revisión automática anterior ya no vale para las propuestas nuevas.
    await auto().then((a) => a.migrarAuto()).then(() => pdb.actualizar(id, { revision_auto: null })).catch(() => {});
    const n = await construir(id, { mensaje: mensajeRevision });
    await pdb.actualizar(id, { regenerado_en: new Date() });
    return pdb.porId(id) || n;
  })().finally(() => corriendo.delete(id));
  corriendo.set(id, p);
  return p;
}

// Revisión automática con IA (12-dic-2026): revision_auto.js. Import diferido (ese módulo usa funciones de este).
const auto = () => import('./revision_auto.js');
/** Revisión automática de un prospecto ya regenerado; null si no se pudo (no detiene el flujo de la operadora). */
export async function revisarAuto(n) {
  try { return await (await auto()).revisarProspecto(n); } catch (err) { console.error('[operadora] revisión automática', n.folio, err.message); return null; }
}

/** Arranca en segundo plano la regeneración (y la revisión automática) del siguiente de la cola, para que su correo salga sin espera. */
/** Hay que rehacer sus propuestas: nunca se regeneraron, o sus redes trajeron fotos después de la última vez. */
export const pideRegenerar = (n) => !n?.regenerado_en || !n?.token
  || (n.redes_estado === 'listo' && n.redes_en && new Date(n.redes_en) > new Date(n.regenerado_en) && Number(n.redes_datos?.fotos || 0) > 0);

// Siguiente prospecto elegido a mano (13-dic-2026, Sebastián: "espera a que ella termine la cafetería Habana y después
// le mandas la de Impala"). prospeccion.config 'revision_siguiente' = {"folio": "...", "al_terminar": true}. Ese va
// antes que la fila, sin aprobación automática, y con al_terminar le llega solo en cuanto la operadora cierra el que
// tiene abierto (WhatsApp enviado o descartado). Se borra al mandarlo.
export const CLAVE_SIGUIENTE = 'revision_siguiente';
export async function siguienteElegido() {
  const v = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave = $1`, [CLAVE_SIGUIENTE]).catch(() => ({ rows: [] }))).rows[0]?.valor;
  let d = v;
  if (typeof v === 'string') { try { d = JSON.parse(v); } catch { d = { folio: v }; } }
  if (!d?.folio) return null;
  const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = $1 AND NOT baja AND revision_correo IS NULL
    AND coalesce(revision_estado, '') NOT IN ('descartado', 'fallo')`, [d.folio])).rows[0];
  if (!n) { await pdb.q(`DELETE FROM prospeccion.config WHERE clave = $1`, [CLAVE_SIGUIENTE]).catch(() => {}); return null; }
  return { n, al_terminar: Boolean(d.al_terminar) };
}
/** Lo que la operadora tiene pendiente aunque no esté marcado en_revision (p. ej. Café La Habana, mandada por Telegram y
 *  correo aparte): correo mandado y sin terminar (sin WhatsApp generado ni descarte). El siguiente elegido "al terminar"
 *  espera a que esto quede vacío. */
export async function pendienteOperadora(excepto = null) {
  return (await pdb.q(`SELECT folio, nombre FROM prospeccion.negocios WHERE NOT baja AND revision_correo IS NOT NULL
    AND coalesce(revision_estado, '') IN ('', 'en_revision') AND ($1::text IS NULL OR folio <> $1) ORDER BY revision_correo DESC LIMIT 1`, [excepto])).rows[0] || null;
}
export async function elegirSiguiente(folio, { alTerminar = true } = {}) {
  await migrarOperadora();
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor`, [CLAVE_SIGUIENTE, JSON.stringify({ folio, al_terminar: alTerminar })]);
}

/** Cada 3 minutos: si hay un siguiente elegido para mandarse al terminar y la operadora ya no tiene uno abierto, se lo manda. */
export function vigilarSiguiente() {
  const vuelta = async () => {
    try {
      const s = await siguienteElegido();
      if (!s?.al_terminar || (await enRevision()) || (await pendienteOperadora(s.n.folio))) return;
      const r = await mandarSiguiente();
      console.log(`[operadora] siguiente elegido ${s.n.folio} (${s.n.nombre}): ${r.ok ? `mandado (${r.folio})` : r.motivo}`);
    } catch (err) { console.error('[operadora] siguiente elegido', err.message); }
  };
  setInterval(vuelta, 3 * 60000).unref?.();
  setTimeout(vuelta, 90000).unref?.();
}

export async function adelantarSiguiente() {
  const el = await siguienteElegido().catch(() => null);
  const [sig] = el ? [el.n] : await candidatos(1).catch(() => []);
  if (sig && (pideRegenerar(sig) || !sig.revision_auto)) (!pideRegenerar(sig) ? Promise.resolve(sig) : regenerar(sig.id)).then((n) => revisarAuto(n)).catch(async (err) => {
    console.error('[operadora] regenerar adelantado', sig.folio, err.message);
    await pdb.actualizar(sig.id, { revision_estado: 'fallo', error: String(err.message || err).slice(0, 500) }).catch(() => {});
  });
  return sig?.folio || null;
}

export function correoRevision(n, { operadora, liga, revision = null, bloque = null, nota = '' }) {
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
  const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
  const fila = (k, v) => (v ? `<tr><td style="padding:7px 12px 7px 0;color:#666;vertical-align:top;width:34%">${esc(k)}</td><td style="padding:7px 0">${v}</td></tr>` : '');
  const a = (u, t) => (u ? `<a href="${esc(u)}" style="color:#1a56db">${esc(t || u)}</a>` : '');
  const tel = n.telefono ? `<a href="tel:${esc(String(n.telefono).replace(/\s/g, ''))}" style="color:#1a56db">${esc(n.telefono)}</a>` : '';
  const ops = (n.opciones || []).length;
  const asunto = `Revisar propuestas: ${n.nombre}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:600px">
<p>Hola, ${esc(operadora)}:</p>
${nota ? `<p style="background:#FFF7E0;border-radius:8px;padding:10px 12px">${esc(nota)}</p>` : ''}<p>Ya están listas las <b>${ops} propuestas</b> de página web para <b>${esc(n.nombre)}</b>. Revísalas en el chat: ahí puedes pedir cambios, ocultar las que no te gusten y calificar cada una del 1 al 10 (por ejemplo "1: 8, 2: 5, 3: 9"), y al final generar el WhatsApp para el negocio.</p>
<p>El negocio verá primero las <b>${PAQUETE} mejor calificadas</b> y un botón <b>"${TEXTO_VER_MAS}"</b> para las demás.</p>
${bloque ? bloque(revision) : ''}
<p style="margin:22px 0"><a href="${esc(liga)}" style="background:#1F5E4B;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Abrir las propuestas de ${esc(n.nombre)}</a></p>
<table style="width:100%;border-collapse:collapse;border-top:1px solid #eee">
${fila('Negocio', `<b>${esc(n.nombre)}</b>`)}${fila('Giro', esc(n.giro || n.tipo))}${fila('Tipo en Google', esc(n.tipo))}
${fila('Reseñas en Google', n.resenas ? `${Number(n.resenas).toLocaleString('es-MX')}${n.rating ? ` · ${n.rating} ★` : ''}` : '')}
${fila('Celular', esc(n.celular))}${fila('Teléfono', tel)}${fila('Correo', esc(n.correo))}${fila('Dirección', esc(n.direccion))}
${fila('Google Maps', a(n.maps_url, 'Abrir ficha'))}${fila('Página que tiene', a(n.web))}
${fila('Instagram', ig?.usuario ? `${a(`https://www.instagram.com/${ig.usuario}/`, '@' + ig.usuario)}${ig.seguidores ? ` · ${Number(ig.seguidores).toLocaleString('es-MX')} seguidores` : ''}` : '')}
${fila('Facebook', fb?.url ? `${a(fb.url, fb.nombre || 'Página')}${fb.seguidores ? ` · ${Number(fb.seguidores).toLocaleString('es-MX')} seguidores` : ''}` : '')}
${fila('Bio', esc(ig?.bio || fb?.intro || ''))}${fila('Folio', esc(n.folio))}
</table>
<p style="color:#888;font-size:13px;margin-top:22px">Entra con tu correo ${esc(CORREO_OPERADORA())}. El siguiente prospecto te llega cuando termines este o lo descartes.</p></div>`;
  return { asunto, html };
}

/** Correo por el workflow de GHL de timewins.site (nunca timewins.ai). */
async function mandarCorreo(destino, asunto, html) {
  const d = DOMINIOS()[0];
  if (!process.env.GHL_PIT_PROSPECTOS || !process.env.GHL_LOCATION_ID_PROSPECTOS) throw new Error('faltan GHL_PIT_PROSPECTOS / GHL_LOCATION_ID_PROSPECTOS');
  const c = await ghl('/contacts/upsert', { locationId: process.env.GHL_LOCATION_ID_PROSPECTOS, email: destino, name: 'Revisión prospectos', tags: ['equipo-revision'],
    customFields: [{ key: 'asunto_prospeccion', field_value: asunto }, { key: 'cuerpo_prospeccion', field_value: html }] });
  const contactId = c.contact?.id || c.id;
  await ghlTags(contactId, 'DELETE', [ETIQUETA[d]]).catch(() => {});
  await ghlTags(contactId, 'POST', [ETIQUETA[d]]);
  return contactId;
}

/** El prospecto que la operadora tiene abierto (a lo más uno). */
export async function enRevision(correo = CORREO_OPERADORA()) {
  await migrarOperadora();
  return (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE operadora = $1 AND revision_estado = 'en_revision' ORDER BY revision_correo DESC LIMIT 1`, [correo])).rows[0] || null;
}

let mandando = null;
/**
 * Manda a la operadora el correo del siguiente prospecto (regenerándolo si no se adelantó) y deja corriendo la
 * regeneración del que sigue. Si ya tiene uno abierto, no manda otro (no se encolan correos).
 * Revisión automática (12-dic-2026): cada prospecto pasa antes por la IA. Con PROSPECCION_AUTO_APROBAR=1, los aprobados
 * salen solos por WhatsApp (hasta el tope del día) y solo los dudosos le llegan a la operadora. soloAuto: no le manda
 * correo a nadie; solo aprueba los que pasan y se detiene en el primero que necesita a la operadora.
 * → { ok, folio, nombre, liga, aprobados } | { ok:false, motivo, aprobados }
 */
export function mandarSiguiente(opts = {}) {
  if (mandando) return mandando;
  mandando = mandarSiguienteUna(opts).finally(() => { mandando = null; });
  return mandando;
}
const MAX_AUTO_POR_VUELTA = 10;
async function mandarSiguienteUna({ correo = CORREO_OPERADORA(), forzar = false, soloAuto = false, maxAuto = MAX_AUTO_POR_VUELTA } = {}) {
  await migrarOperadora();
  const A = await auto();
  const abierto = await enRevision(correo);
  if (abierto && !forzar && !soloAuto) return { ok: false, motivo: `Ya tiene abierto ${abierto.nombre} (folio ${abierto.folio}).`, folio: abierto.folio };
  if (soloAuto && (!A.autoActiva() || (await A.cupoHoy()) <= 0)) return { ok: false, motivo: 'Aprobación automática apagada o sin cupo hoy.', aprobados: [] };
  const aprobados = [];
  for (let fallos = 0; fallos < 4;) {
    if (aprobados.length >= maxAuto) return { ok: false, motivo: `Se aprobaron ${aprobados.length} prospectos solos en esta vuelta.`, aprobados };
    const elegido = soloAuto ? null : await siguienteElegido();
    const [n0] = elegido ? [elegido.n] : await candidatos(1, { sinDudosas: soloAuto });
    if (elegido?.al_terminar && !forzar) {
      const p = await pendienteOperadora(elegido.n.folio);
      if (p) return { ok: false, motivo: `${elegido.n.nombre} espera a que termine ${p.nombre} (folio ${p.folio}).`, aprobados };
    }
    if (!n0) return { ok: false, motivo: 'Ya no hay prospectos por revisar.', aprobados };
    let n;
    try { n = !pideRegenerar(n0) ? n0 : await regenerar(n0.id); } catch (err) {
      console.error('[operadora] regenerar', n0.folio, err.message);
      await pdb.actualizar(n0.id, { revision_estado: 'fallo', error: String(err.message || err).slice(0, 500) });
      fallos++; continue;
    }
    if (!n?.entrevista_id || !n.token) { await pdb.actualizar(n0.id, { revision_estado: 'fallo' }); fallos++; continue; }
    const rev = await revisarAuto(n);
    if (rev?.veredicto === 'aprobada' && A.autoActiva() && !elegido) {
      const r = await A.aprobarSolo(n, rev, { correo }).catch((err) => ({ ok: false, motivo: err.message }));
      if (r.ok) { aprobados.push(n.folio); continue; }
      console.log('[operadora] aprobado sin salir solo', n.folio, r.motivo);
    }
    // Necesita a la operadora. En soloAuto (o si ya tiene uno abierto) se queda en la fila para su turno.
    if (soloAuto || (abierto && !forzar)) return { ok: false, motivo: 'El siguiente necesita revisión de la operadora.', folio: n.folio, aprobados };
    const u = usuarioDe(n.folio);
    // La sesión pasa a la asistente de la operadora y queda asignada a su cuenta.
    const e = await edb.obtener(n.entrevista_id);
    await edb.guardar(e.id, { metadata: { ...(e.metadata || {}), motor: MOTOR_OPERADORA, operadora: correo, prospecto: { folio: n.folio, negocio_id: n.id } } });
    await migrarCuentas();
    await edb.q(`INSERT INTO operador_paginas (email, usuario_id) VALUES (lower($1), $2) ON CONFLICT DO NOTHING`, [correo, u]);
    const liga = `${CHAT_URL()}?c=${encodeURIComponent(u)}`;
    const { asunto, html } = correoRevision(n, { operadora: nombreOperadora(correo), liga: ligaEquipo(n), revision: rev, bloque: A.bloqueCorreo });
    await mandarCorreo(correo, asunto, html);
    // También a su Telegram (13-dic-2026), solo con el interruptor revision_telegram encendido. Nunca frena el correo.
    import('./telegram_revision.js').then((t) => t.enviarRevisionTg(n, { liga, rev })).catch((err) => console.error('[revision] telegram propuesta', err.message));
    await pdb.actualizar(n.id, { revision_estado: 'en_revision', revision_correo: new Date(), operadora: correo });
    if (elegido) await pdb.q(`DELETE FROM prospeccion.config WHERE clave = $1`, [CLAVE_SIGUIENTE]).catch(() => {});
    await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'revision',0,$2,'enviado',$3) ON CONFLICT (negocio_id, canal, paso) DO NOTHING`, [n.id, correo, JSON.stringify({ liga })]).catch(() => {});
    adelantarSiguiente().catch(() => {});
    return { ok: true, folio: n.folio, nombre: n.nombre, liga, aprobados };
  }
  return { ok: false, motivo: 'No se pudieron preparar los siguientes prospectos; revisa el registro.', aprobados };
}

/**
 * Con la aprobación automática encendida, cada 15 minutos (9:00–19:45, Mérida) aprueba solos los que pasan, aunque la
 * operadora tenga uno abierto. Apagada, no hace nada.
 */
export function programarAuto() {
  import('node-cron').then(({ default: cron }) => cron.schedule('3,18,33,48 9-19 * * *', async () => {
    try {
      if (!(await auto()).autoActiva()) return;
      const r = await mandarSiguiente({ soloAuto: true, maxAuto: 3 });
      if (r.aprobados?.length) console.log('[operadora] aprobados solos', r.aprobados.join(','));
    } catch (err) { console.error('[operadora] auto', err.message); }
  }, { timezone: 'America/Merida' })).catch((e) => console.error('[operadora] cron auto', e.message));
}

/**
 * Reenvío por correo con el flujo nuevo (13-dic-2026, Sebastián: "Le puedes volver a enviar la propuesta a Yesica con
 * las nuevas modificaciones en el flujo?" y "Y por correo?"). Una sola vez: manda otra vez a la operadora el correo de
 * Café La Habana (wykczb) con la nota de los cambios. Nada al negocio. La marca en prospeccion.config evita repetirlo.
 */
export const REENVIO_CORREO_FLUJO = { clave: 'revision_correo_reenvio_flujo_13dic', folio: 'wykczb',
  nota: 'Te lo mando otra vez con dos cambios: ahora puedes calificar cada diseño del 1 al 10, y el negocio verá primero los 4 mejor calificados, con un botón para ver más.' };
export async function reenviarCorreoFlujoUnaVez(correo = CORREO_OPERADORA()) {
  if (!pdb.activo()) return;
  await migrarOperadora();
  const R = REENVIO_CORREO_FLUJO;
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [R.clave])).rows.length) return;
  const n = await pdb.porFolio(R.folio);
  if (!n) { console.log(`[operadora] reenvío correo flujo: no encontré ${R.folio}`); return; }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [R.clave, new Date().toISOString()]);
  const A = await auto();
  const liga = `${CHAT_URL()}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
  const rev = (await pdb.q(`SELECT * FROM prospeccion.revision_auto WHERE negocio_id = $1 AND NOT prueba ORDER BY creado DESC LIMIT 1`, [n.id]).catch(() => ({ rows: [] }))).rows[0] || null;
  const { asunto, html } = correoRevision(n, { operadora: nombreOperadora(correo), liga: ligaEquipo(n), revision: rev, bloque: A.bloqueCorreo, nota: R.nota });
  await mandarCorreo(correo, asunto, html);
  console.log(`[operadora] reenvío correo flujo ${n.folio} (${n.nombre}) a ${correo}`);
}

/** Correo de revisión de un prospecto otra vez, con una nota arriba (cambios hechos en sus propuestas). */
/** Liga a la sesión de revisión del prospecto en el chat web. */
export const ligaRevision = (n) => `${CHAT_URL()}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
export async function reenviarCorreoRevision(n, nota, correo = CORREO_OPERADORA()) {
  await migrarOperadora();
  const A = await auto();
  const liga = `${CHAT_URL()}?c=${encodeURIComponent(usuarioDe(n.folio))}`;
  const rev = (await pdb.q(`SELECT * FROM prospeccion.revision_auto WHERE negocio_id = $1 AND NOT prueba ORDER BY creado DESC LIMIT 1`, [n.id]).catch(() => ({ rows: [] }))).rows[0] || null;
  const { asunto, html } = correoRevision(n, { operadora: nombreOperadora(correo), liga: ligaEquipo(n), revision: rev, bloque: A.bloqueCorreo, nota });
  await mandarCorreo(correo, asunto, html);
  return { correo };
}

// Cafetería Impala después de Café La Habana (13-dic-2026, Sebastián). Una sola vez: la deja como la siguiente de
// Jessica, al terminar la que tiene abierta, y rehace ya sus propuestas con lo que salió de sus redes para que estén
// listas cuando le toque. Al negocio nada.
export const IMPALA = { clave: 'revision_impala_siguiente_13dic_v2' };
export async function impalaSiguienteUnaVez() {
  if (!pdb.activo()) return;
  await migrarOperadora();
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [IMPALA.clave])).rows.length) return;
  const rs = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE nombre ILIKE '%impala%' AND NOT baja ORDER BY (redes_estado = 'listo') DESC NULLS LAST, resenas DESC NULLS LAST`)).rows;
  console.log(`[operadora] impala candidatos: ${rs.map((x) => `${x.folio} ${x.nombre} redes=${x.redes_estado} correo=${x.revision_correo ? 'sí' : 'no'} estado=${x.revision_estado || '-'}`).join(' | ') || 'ninguno'}`);
  let n = rs.find((x) => x.redes_estado === 'listo' && !x.revision_correo) || null;
  // Ya se le había mandado a la operadora antes de que llegaran sus redes. Si no ha trabajado en ella (sin cambios,
  // puntajes, ocultas ni mensajes suyos), vuelve a la fila para mandarse de nuevo, rehecha, al terminar Café La Habana.
  if (!n) {
    const x = rs.find((r) => r.redes_estado === 'listo' && r.revision_estado === 'en_revision');
    if (!x) return;
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const origs = await fs.readdir(path.join(DIR_PROPUESTAS, x.token || '-')).then((f) => f.filter((y) => y.endsWith('.orig')).length).catch(() => 0);
    const msgs = x.entrevista_id ? Number((await edb.q(`SELECT count(*) c FROM mensajes WHERE entrevista_id = $1 AND rol = 'cliente'`, [x.entrevista_id]).catch(() => ({ rows: [{ c: -1 }] }))).rows[0].c) : 0;
    const pts = Number((await pdb.q(`SELECT count(*) c FROM prospeccion.puntajes WHERE negocio_id = $1`, [x.id]).catch(() => ({ rows: [{ c: 0 }] }))).rows[0].c);
    const tocada = origs > 0 || msgs !== 0 || pts > 0 || (Array.isArray(x.ocultas) && x.ocultas.length > 0);
    const abierto0 = await enRevision();
    console.log(`[operadora] impala ${x.folio} ya en revisión desde ${x.revision_correo?.toISOString?.() || x.revision_correo}; cambios=${origs} mensajes=${msgs} puntajes=${pts} ocultas=${(x.ocultas || []).length}; abierto según la fila: ${abierto0?.folio}`);
    if (tocada) { console.log(`[operadora] impala ${x.folio}: la operadora ya trabajó en ella, no la rehago`); await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [IMPALA.clave, new Date().toISOString()]); return; }
    await pdb.actualizar(x.id, { revision_estado: null, revision_correo: null });
    n = { ...x, revision_estado: null, revision_correo: null };
  }
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [IMPALA.clave, new Date().toISOString()]);
  await elegirSiguiente(n.folio, { alTerminar: true });
  const abierto = await enRevision();
  console.log(`[operadora] impala ${n.folio} elegida como siguiente; abierto ahora: ${abierto ? `${abierto.folio} ${abierto.nombre}` : 'ninguno'}; redes fotos=${n.redes_datos?.fotos ?? '-'} promociones=${n.redes_datos?.promociones ?? '-'} blog=${(n.redes_datos?.blog || []).length}`);
  if (!pideRegenerar(n)) { console.log(`[operadora] impala ${n.folio}: sus propuestas ya traen lo de redes`); return; }
  try {
    const n2 = await regenerar(n.id);
    const rev = await revisarAuto(n2).catch(() => null);
    const e = await edb.obtener(n2.entrevista_id);
    const assets = (await edb.assetsDe(e.id)).filter((a) => a.origen === 'redes' && a.usar !== false);
    const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
    const htmls = await Promise.all((n2.opciones || []).map((o, k) => fs.readFile(path.join(DIR_PROPUESTAS, n2.token, `${o.letra || String.fromCharCode(65 + k)}.html`), 'utf8').catch(() => '')));
    const usadas = assets.filter((a) => htmls.some((h) => (a.url && h.includes(a.url)) || (a.analisis?.contenido?.url && h.includes(a.analisis.contenido.url)))).length;
    console.log(`[operadora] impala ${n.folio} regenerada: ${(n2.opciones || []).length} propuestas, revisión ${rev?.veredicto || '-'}, fotos de redes usadas ${usadas} de ${assets.length}`);
  } catch (err) { console.error('[operadora] impala regenerar', err.message); }
}

// Diagnóstico de una sola vez (13-dic-2026): ¿las propuestas de Impala que le llegaron a Jessica traen las fotos de
// sus redes? y ¿en qué quedó Café La Habana? Solo lee y escribe en el log.
export async function diagImpalaUnaVez() {
  if (!pdb.activo()) return;
  const clave = 'diag_impala_fotos_13dic';
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  for (const folio of ['wykczb', 'nprsx9']) {
    const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = $1`, [folio])).rows[0];
    if (!n) continue;
    let usadas = '-', total = '-';
    try {
      const e = await edb.obtener(n.entrevista_id);
      const assets = (await edb.assetsDe(e.id)).filter((a) => a.origen === 'redes' && a.usar !== false);
      const { DIR_PROPUESTAS } = await import('../generador/propuestas_html.js');
      const htmls = await Promise.all((n.opciones || []).map((o, k) => fs.readFile(path.join(DIR_PROPUESTAS, n.token, `${o.letra || String.fromCharCode(65 + k)}.html`), 'utf8').catch(() => '')));
      const nombres = assets.map((a) => String(a.url || '').split('/').pop()).filter(Boolean);
      usadas = nombres.filter((x) => htmls.some((h) => h.includes(x))).length; total = assets.length;
    } catch (err) { usadas = `error ${err.message}`; }
    console.log(`[diag] ${folio} ${n.nombre}: estado=${n.revision_estado || '-'} correo=${n.revision_correo?.toISOString?.() || '-'} regenerado=${n.regenerado_en?.toISOString?.() || '-'} redes=${n.redes_en?.toISOString?.() || '-'} opciones=${(n.opciones || []).length} fotos de redes en propuestas ${usadas} de ${total}`);
  }
}

// Diagnóstico de una sola vez (13-dic-2026): cómo y por qué quedó descartada Café La Habana. Solo lee y escribe en el log.
export async function diagHabanaUnaVez() {
  if (!pdb.activo()) return;
  const clave = 'diag_habana_descarte_13dic';
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = 'wykczb'`)).rows[0];
  if (!n) return console.log('[diag habana] no está');
  console.log(`[diag habana] estado=${n.revision_estado} motivo=${JSON.stringify(n.descarte_motivo || null)} operadora=${n.operadora || '-'} correo=${n.revision_correo} actualizado=${n.actualizado || n.updated_at || '-'}`);
  const ev = (await edb.q(`SELECT tipo, datos, creado FROM eventos WHERE entrevista_id = $1 AND tipo LIKE 'operadora%' ORDER BY id DESC LIMIT 12`, [n.entrevista_id]).catch((e) => ({ rows: [{ tipo: 'error', datos: e.message }] }))).rows;
  for (const x of ev.reverse()) console.log(`[diag habana] evento ${x.creado?.toISOString?.() || x.creado} ${x.tipo} ${JSON.stringify(x.datos).slice(0, 300)}`);
  const ms = (await edb.q(`SELECT rol, contenido, creado FROM mensajes WHERE entrevista_id = $1 ORDER BY id DESC LIMIT 16`, [n.entrevista_id]).catch((e) => ({ rows: [{ rol: 'error', contenido: e.message }] }))).rows;
  for (const x of ms.reverse()) console.log(`[diag habana] mensaje ${x.creado?.toISOString?.() || x.creado || ''} ${x.rol}: ${String(x.contenido || '').replace(/\s+/g, ' ').slice(0, 400)}`);
}

// Regla de Sebastián (13-dic-2026): "Los negocios no se descartan, lo que se descarta son las propuestas". Una sola vez:
// Café La Habana (descartada por error a las 12:21 pm mientras Jessica la trabajaba) vuelve a en_revision con sus
// propuestas 1, 2, 4 y 5 ocultas como ella pidió. Los demás negocios descartados solo se listan en el log, sin tocarlos.
export async function habanaRevisionUnaVez() {
  if (!pdb.activo()) return;
  const clave = 'habana_en_revision_13dic';
  if ((await pdb.q(`SELECT 1 FROM prospeccion.config WHERE clave = $1`, [clave])).rows.length) return;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clave, new Date().toISOString()]);
  const n = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE folio = 'wykczb'`)).rows[0];
  if (n && n.revision_estado === 'descartado') {
    const ocultas = [...new Set([...(Array.isArray(n.ocultas) ? n.ocultas : []), 1, 2, 4, 5])].filter((x) => x <= (n.opciones || []).length).sort((a, b) => a - b);
    await pdb.actualizar(n.id, { revision_estado: 'en_revision', descarte_motivo: null, ocultas });
    console.log(`[descartes] wykczb ${n.nombre}: de vuelta en revisión, ocultas ${ocultas.join(',')}`);
  } else console.log(`[descartes] wykczb: estado ${n?.revision_estado || 'no está'}, no la toco`);
  const otros = (await pdb.q(`SELECT folio, nombre, descarte_motivo, revision_correo FROM prospeccion.negocios WHERE revision_estado = 'descartado' ORDER BY revision_correo DESC NULLS LAST LIMIT 30`)).rows;
  console.log(`[descartes] otros negocios descartados: ${otros.map((x) => `${x.folio} ${x.nombre} (${x.descarte_motivo || 'sin motivo'})`).join(' | ') || 'ninguno'}`);
}
