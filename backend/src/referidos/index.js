// Plan de referidos (15-dic-2026, decisiones de Sebastián):
// - Al pagar su página, el cliente recibe UN MES de publicación DIARIA gratis en sus redes (publicador.timewins.ai).
// - Justo después del pago recibe su liga de referido para compartir por WhatsApp.
// - Cuando un negocio paga su página por su recomendación, los dos ganan: el nuevo su mes (por pagar) y quien lo
//   recomendó otro mes más. Se acumulan SIN LÍMITE.
// - La recomendación cuenta por la liga (websites.timewins.ai/r/<código> o t.me/<bot>?start=ref_<código>) o porque al
//   inicio Ari le pregunta "¿alguien te recomendó?" y da el celular de un cliente que ya pagó.
// - Planes después del mes gratis: diario $890, 3 por semana $650, 2 por semana $590 al mes.
// Cambio del 20-dic-2026 (Sebastián, por voz): la página ya no se cobra ni el primer mes de publicación. Cuando el
// cliente queda conforme, su página se publica sin costo (pago_pagina.fuente = 'arranque_gratis'), recibe su mes de
// publicación gratis y la liga para conectar Facebook e Instagram (obligatorio: se le recuerda todos los días hasta que
// conecte), la de TikTok si se puede, y se le pregunta si le interesan YouTube y X. Después del mes: $10 por publicación
// (diario $600, 3 por semana $260, 2 por semana $180 al mes, oferta.js). Quien lo recomendó gana su mes cuando el
// recomendado contrata sus publicaciones (suscripcion.js), ya no al arrancar gratis.
// Los meses se suman en el publicador (POST /v1/servicio/planes/meses, idempotente por referencia); si el publicador
// no responde, el barrido los reintenta.
import crypto from 'node:crypto';
import * as db from '../entrevista/db.js';
import { config } from '../config.js';
import { FRECUENCIAS } from '../prospectos/oferta.js';

export const SISTEMA = 'websites';
export const PLAN_GRATIS = 'diario';
// Precios desde el 20-dic-2026: los de oferta.js ($10 por publicación en Facebook e Instagram). Las claves son las del publicador.
export const PLANES = { diario: { nombre: 'diario', precio: FRECUENCIAS.diario.mensual }, tres_semana: { nombre: '3 veces por semana', precio: FRECUENCIAS.tres.mensual }, dos_semana: { nombre: '2 veces por semana', precio: FRECUENCIAS.dos.mensual } };
export const ARRANQUE = 'arranque_gratis';
export const esArranqueGratis = (brief) => brief?.pago_pagina?.fuente === ARRANQUE;
const BASE = () => (process.env.LIGAS_BASE || 'https://websites.timewins.ai').replace(/\/$/, '');
const BOT = () => process.env.TELEGRAM_ARI_USUARIO || 'Creador_websites_bot';
const CLAVE = () => process.env.PUBLICADOR_SERVICIO_CLAVE || '';
const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';

let listo = null;
export function migrar({ q = db.q } = {}) {
  listo ||= q(`
    CREATE TABLE IF NOT EXISTS referidos_codigos (
      codigo        text PRIMARY KEY,
      entrevista_id uuid UNIQUE NOT NULL,
      usuario_id    text NOT NULL,
      creado        timestamptz NOT NULL DEFAULT now()
    );
    -- Quién recomendó a quién. Una fila por persona (usuario_id): la primera recomendación es la que cuenta.
    CREATE TABLE IF NOT EXISTS referidos (
      usuario_id              text PRIMARY KEY,
      codigo                  text,
      referidor_entrevista_id uuid,
      via                     text NOT NULL,           -- liga | celular
      celular_dicho           text,
      entrevista_id           uuid,                    -- la página que pagó (al acreditarse)
      acreditado              timestamptz,
      creado                  timestamptz NOT NULL DEFAULT now()
    );
    -- Celulares de cada persona (el de su cuenta y el del bot de Telegram), para reconocer a quien recomendó.
    CREATE TABLE IF NOT EXISTS usuario_telefonos (
      usuario_id text NOT NULL,
      telefono   text NOT NULL,                        -- últimos 10 dígitos
      creado     timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (usuario_id, telefono)
    );
    CREATE INDEX IF NOT EXISTS usuario_telefonos_tel_idx ON usuario_telefonos (telefono);
    -- Cada mes gratis ganado. referencia única: el mismo pago o el mismo referido nunca suma dos veces.
    CREATE TABLE IF NOT EXISTS meses_publicacion (
      id            serial PRIMARY KEY,
      entrevista_id uuid NOT NULL,
      motivo        text NOT NULL,                     -- pago_pagina | referido
      referencia    text NOT NULL UNIQUE,
      meses         int NOT NULL DEFAULT 1,
      plan          text NOT NULL DEFAULT 'diario',
      enviado       timestamptz,
      error         text,
      intentos      int NOT NULL DEFAULT 0,
      creado        timestamptz NOT NULL DEFAULT now()
    );
    -- Lo que el publicador dice del plan de cada página (para avisar antes de que se acabe).
    CREATE TABLE IF NOT EXISTS publicacion_vigencia (
      entrevista_id         uuid PRIMARY KEY,
      publicador_cliente_id text,
      plan                  text,
      vigente_hasta         timestamptz,
      aviso_previo          timestamptz,
      actualizado           timestamptz NOT NULL DEFAULT now()
    );
    -- Conexión de redes (20-dic-2026): desde cuándo se le pidió, cuándo conectó Meta y los recordatorios diarios.
    ALTER TABLE publicacion_vigencia ADD COLUMN IF NOT EXISTS redes_desde timestamptz;
    ALTER TABLE publicacion_vigencia ADD COLUMN IF NOT EXISTS meta_conectada timestamptz;
    ALTER TABLE publicacion_vigencia ADD COLUMN IF NOT EXISTS redes_recordado timestamptz;
    ALTER TABLE publicacion_vigencia ADD COLUMN IF NOT EXISTS redes_recordatorios int NOT NULL DEFAULT 0;`).catch((e) => { listo = null; throw e; });
  return listo;
}

/** Últimos 10 dígitos (México). Null si no parece celular. */
export function normalizarTel(t) {
  const d = String(t || '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}

export async function anotarTelefono(usuarioId, telefono, { q = db.q } = {}) {
  const t = normalizarTel(telefono);
  if (!usuarioId || !t) return false;
  await migrar({ q });
  await q(`INSERT INTO usuario_telefonos (usuario_id, telefono) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [String(usuarioId), t]);
  return true;
}

const pagada = (brief) => brief?.pago_pagina?.estado === 'pagado';
const nombreDe = (e) => String(e?.brief?.negocio?.nombre || e?.nombre || 'tu negocio').trim();

/** Código de referido de una página pagada (se crea la primera vez y ya no cambia). */
export async function codigoDe(e, { q = db.q } = {}) {
  await migrar({ q });
  const ya = (await q(`SELECT codigo FROM referidos_codigos WHERE entrevista_id=$1`, [e.id])).rows[0];
  if (ya) return ya.codigo;
  for (let i = 0; i < 6; i++) {
    const h = crypto.createHash('sha256').update(`${e.id}|${i}`).digest();
    let c = '';
    for (let k = 0; k < 6; k++) c += ABC[h[k] % ABC.length];
    const r = await q(`INSERT INTO referidos_codigos (codigo, entrevista_id, usuario_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING codigo`, [c, e.id, e.usuario_id]);
    if (r.rows[0]) return c;
    const de = (await q(`SELECT entrevista_id FROM referidos_codigos WHERE codigo=$1`, [c])).rows[0];
    if (de?.entrevista_id === e.id) return c;
  }
  throw new Error('no se pudo crear el código de referido');
}

export const ligaWeb = (codigo) => `${BASE()}/r/${codigo}`;
export const ligaTelegram = (codigo) => `https://t.me/${BOT()}?start=ref_${codigo}`;
export const codigoValido = (c) => /^[a-z0-9]{4,12}$/.test(String(c || ''));

/**
 * Llegó por una liga de referido. Cuenta la primera recomendación de cada persona, nunca la suya propia.
 * → { ok, motivo? }
 */
export async function anotarLiga(usuarioId, codigo, { q = db.q } = {}) {
  codigo = String(codigo || '').trim().toLowerCase();
  if (!usuarioId || !codigoValido(codigo)) return { ok: false, motivo: 'código inválido' };
  await migrar({ q });
  const c = (await q(`SELECT entrevista_id, usuario_id FROM referidos_codigos WHERE codigo=$1`, [codigo])).rows[0];
  if (!c) return { ok: false, motivo: 'código desconocido' };
  if (c.usuario_id === String(usuarioId)) return { ok: false, motivo: 'es su propia liga' };
  const r = await q(`INSERT INTO referidos (usuario_id, codigo, referidor_entrevista_id, via) VALUES ($1,$2,$3,'liga') ON CONFLICT (usuario_id) DO NOTHING RETURNING usuario_id`,
    [String(usuarioId), codigo, c.entrevista_id]);
  return { ok: true, nuevo: Boolean(r.rows[0]) };
}

/** Página pagada cuyo dueño tiene ese celular (el de su cuenta, su bot o el WhatsApp de su negocio). */
export async function clientePorCelular(celular, { q = db.q } = {}) {
  const t = normalizarTel(celular);
  if (!t) return null;
  await migrar({ q });
  const r = await q(`
    SELECT e.id, e.usuario_id, e.nombre, e.brief FROM entrevistas e
     WHERE e.brief#>>'{pago_pagina,estado}' = 'pagado'
       AND (e.usuario_id IN (SELECT usuario_id FROM usuario_telefonos WHERE telefono = $1)
            OR right(regexp_replace(coalesce(e.brief#>>'{contacto,whatsapp}',''), '\\D', '', 'g'), 10) = $1
            OR right(regexp_replace(coalesce(e.brief#>>'{contacto,telefono}',''), '\\D', '', 'g'), 10) = $1)
     ORDER BY e.actualizado DESC LIMIT 1`, [t]);
  return r.rows[0] || null;
}

/**
 * Ari preguntó "¿alguien te recomendó?" y le dieron un celular. Si es de un cliente que ya pagó, queda como su
 * recomendación (si no tenía otra). → { ok, negocio? , motivo? } para la herramienta de Ari.
 */
export async function registrarRecomendacion(usuarioId, celular, { q = db.q } = {}) {
  await migrar({ q });
  const ya = (await q(`SELECT referidor_entrevista_id FROM referidos WHERE usuario_id=$1`, [String(usuarioId)])).rows[0];
  const quien = await clientePorCelular(celular, { q });
  if (!quien) {
    if (!ya) await q(`INSERT INTO referidos (usuario_id, via, celular_dicho) VALUES ($1,'celular',$2) ON CONFLICT (usuario_id) DO NOTHING`, [String(usuarioId), String(celular || '').slice(0, 40)]);
    return { ok: false, motivo: 'Ese número no es de ningún cliente con página pagada. Pídele que lo revise; si está bien, sigue sin problema.' };
  }
  if (quien.usuario_id === String(usuarioId)) return { ok: false, motivo: 'Es su propio número.' };
  if (ya?.referidor_entrevista_id) return { ok: true, negocio: nombreDe(quien), nota: 'Ya tenía registrada una recomendación; se queda la primera.' };
  await q(`INSERT INTO referidos (usuario_id, referidor_entrevista_id, via, celular_dicho) VALUES ($1,$2,'celular',$3)
           ON CONFLICT (usuario_id) DO UPDATE SET referidor_entrevista_id = EXCLUDED.referidor_entrevista_id, via = 'celular', celular_dicho = EXCLUDED.celular_dicho
           WHERE referidos.referidor_entrevista_id IS NULL`, [String(usuarioId), quien.id, String(celular || '').slice(0, 40)]);
  return { ok: true, negocio: nombreDe(quien), nota: 'Quedó registrada su recomendación: cuando pague su página, los dos ganan un mes de publicación diaria.' };
}

/** ¿Ya se le preguntó o ya llegó recomendado? (para que Ari no repita la pregunta). */
export async function recomendacionDe(usuarioId, { q = db.q } = {}) {
  await migrar({ q });
  const r = (await q(`SELECT r.via, r.referidor_entrevista_id, e.brief, e.nombre FROM referidos r LEFT JOIN entrevistas e ON e.id = r.referidor_entrevista_id WHERE r.usuario_id=$1`, [String(usuarioId)])).rows[0];
  return r ? { via: r.via, de: r.referidor_entrevista_id ? nombreDe(r) : null } : null;
}

// ---------- Publicador ----------
async function publicador(metodo, ruta, cuerpo, { fetchFn = fetch } = {}) {
  if (!CLAVE()) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetchFn(`${config.publicadorUrl}${ruta}`, {
    method: metodo, headers: { 'x-servicio': CLAVE(), ...(cuerpo ? { 'content-type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`publicador ${ruta} ${r.status}: ${String(j.error || '').slice(0, 200)}`);
  return j;
}

const perfilDe = (e) => {
  const b = e.brief || {};
  return { giro: b.negocio?.giro_texto || b.negocio?.giro || '', ciudad: b.negocio?.ciudad || '', descripcion: b.objetivo?.principal || b.oferta?.diferenciador || '' };
};

/** Manda al publicador un mes ganado (idempotente) y guarda la vigencia que regresa. */
export async function enviarMes(fila, { q = db.q, fetchFn = fetch } = {}) {
  const e = await db.obtener(fila.entrevista_id).catch(() => null);
  if (!e) return { ok: false, error: 'no existe la página' };
  try {
    const r = await publicador('POST', '/v1/servicio/planes/meses', {
      externo: { sistema: SISTEMA, id: e.id }, nombre: nombreDe(e).slice(0, 120), meses: fila.meses, plan: fila.plan,
      motivo: fila.motivo, referencia: `${SISTEMA}:${fila.referencia}`, perfil: perfilDe(e),
    }, { fetchFn });
    await q(`UPDATE meses_publicacion SET enviado=now(), error=NULL, intentos=intentos+1 WHERE id=$1`, [fila.id]);
    await q(`INSERT INTO publicacion_vigencia (entrevista_id, publicador_cliente_id, plan, vigente_hasta) VALUES ($1,$2,$3,$4)
             ON CONFLICT (entrevista_id) DO UPDATE SET publicador_cliente_id=EXCLUDED.publicador_cliente_id, plan=EXCLUDED.plan,
               vigente_hasta=EXCLUDED.vigente_hasta, aviso_previo = CASE WHEN EXCLUDED.vigente_hasta > publicacion_vigencia.vigente_hasta THEN NULL ELSE publicacion_vigencia.aviso_previo END, actualizado=now()`,
      [e.id, r.cliente_id, r.plan?.plan || fila.plan, r.plan?.vigente_hasta || null]);
    return { ok: true, vigente_hasta: r.plan?.vigente_hasta || null, cliente_id: r.cliente_id };
  } catch (err) {
    await q(`UPDATE meses_publicacion SET error=$2, intentos=intentos+1 WHERE id=$1`, [fila.id, String(err.message).slice(0, 300)]).catch(() => {});
    return { ok: false, error: err.message };
  }
}

/** Gana un mes (una sola vez por referencia) y lo manda al publicador. → { nuevo, vigente_hasta? } */
export async function acreditar(entrevistaId, motivo, referencia, { q = db.q, fetchFn = fetch } = {}) {
  await migrar({ q });
  const r = (await q(`INSERT INTO meses_publicacion (entrevista_id, motivo, referencia, plan) VALUES ($1,$2,$3,$4) ON CONFLICT (referencia) DO NOTHING RETURNING *`,
    [entrevistaId, motivo, referencia, PLAN_GRATIS])).rows[0];
  if (!r) return { nuevo: false };
  const env = await enviarMes(r, { q, fetchFn });
  return { nuevo: true, ...env };
}

/** Liga para conectar Facebook e Instagram en el publicador (mismo cliente que recibe los meses). → url o null. */
export async function ligaRedes(e, opciones = {}) {
  return (await ligaMeta(e, opciones))?.url || null;
}

/**
 * Liga de Meta con lo que la acompaña: { url, cliente_id, modo: 'oauth'|'socio' }. Guarda el cliente del publicador
 * en publicacion_vigencia para revisar después si ya conectó.
 */
export async function ligaMeta(e, { fetchFn = fetch, q = db.q } = {}) {
  const b = e.brief || {};
  const fb = b.redes_extraccion?.ligas?.facebook || b.redes?.facebook || b.contacto?.redes?.facebook || null;
  const wa = String(b.contacto?.whatsapp || '').replace(/\D/g, '') || null;
  const r = await publicador('POST', '/v1/servicio/conexiones/meta/liga', {
    externo: { sistema: SISTEMA, id: e.id }, nombre: nombreDe(e).slice(0, 120),
    ...(wa ? { whatsapp: wa } : {}), ...(typeof fb === 'string' && /facebook\.com/.test(fb) ? { facebook: fb } : {}),
  }, { fetchFn });
  if (r.cliente_id) {
    await migrar({ q });
    await q(`INSERT INTO publicacion_vigencia (entrevista_id, publicador_cliente_id) VALUES ($1,$2)
             ON CONFLICT (entrevista_id) DO UPDATE SET publicador_cliente_id = COALESCE(publicacion_vigencia.publicador_cliente_id, EXCLUDED.publicador_cliente_id), actualizado=now()`, [e.id, String(r.cliente_id)]).catch(() => {});
  }
  // url_compartible (publicador, 21-dic-2026) dura días: es la que se manda por WhatsApp; url (la de Meta) vence en 20 minutos.
  const url = r.url_compartible || r.url;
  return url ? { url, cliente_id: r.cliente_id || null, modo: r.modo === 'socio' ? 'socio' : 'oauth' } : null;
}

/** Página a la que regresa TikTok al terminar (no hace nada: solo dice que ya puede volver al chat). */
export const URL_VOLVER_REDES = () => `${BASE()}/redes/listo`;

/** Liga para conectar TikTok (opcional). → url o null si el publicador no puede darla ahora. */
export async function ligaTiktok(clienteId, { fetchFn = fetch } = {}) {
  if (!clienteId) return null;
  try { return (await publicador('POST', '/v1/servicio/conexiones/tiktok/liga', { cliente_id: String(clienteId), volver: URL_VOLVER_REDES() }, { fetchFn })).url || null; }
  catch (err) { console.error('[redes] liga tiktok', err.message); return null; }
}

/** Qué redes tiene conectadas y activas en el publicador. → { meta, tiktok, redes: [...] } */
export async function conexionesDe(clienteId, { fetchFn = fetch } = {}) {
  const r = await publicador('POST', '/v1/servicio/conexiones/listar', { cliente_id: String(clienteId) }, { fetchFn });
  const activas = (Array.isArray(r.conexiones) ? r.conexiones : []).filter((c) => c.estado === 'activa');
  const redes = [...new Set(activas.map((c) => c.red))];
  return { meta: redes.includes('facebook') || redes.includes('instagram'), tiktok: redes.includes('tiktok'), redes };
}

/** Cómo se conecta, según el modo de la liga (sin contraseñas en ningún caso). */
export function pasoMeta(modo) {
  return modo === 'socio'
    ? 'La liga abre una página con los pasos: desde tu Meta Business nos agregas como socio de tu página y de tu Instagram. No compartes contraseñas y lo puedes quitar cuando quieras.'
    : 'Entras con tu Facebook, aceptas los permisos y eliges la página de tu negocio. No me compartes ninguna contraseña.';
}

/** Mensajes de arranque de redes para quien empieza gratis (sin el de referido). */
export function textosArranqueRedes({ meta = null, tiktok = null } = {}) {
  const t = [];
  t.push(meta
    ? `Tus publicaciones en redes también arrancan: el primer mes es gratis 🎁 y después cuestan solo $10 cada una. Para empezar, conecta tu Facebook y tu Instagram aquí:\n${meta.url}\n${pasoMeta(meta.modo)}`
    : 'Tus publicaciones en redes también arrancan: el primer mes es gratis 🎁 y después cuestan solo $10 cada una. En un momento te mando la liga para conectar tu Facebook y tu Instagram.');
  if (tiktok) t.push(`Si también tienes TikTok, conéctalo aquí y publicamos ahí tus videos:\n${tiktok}`);
  t.push('Y una pregunta: ¿te interesaría que también publiquemos en YouTube o en X?');
  return t;
}

const fecha = (d) => new Date(d).toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long' });

export function textoReferido(codigo) {
  return `Y algo más: por cada negocio que contrate sus publicaciones con tu recomendación, tú ganas otro mes de publicación diaria gratis, sin límite. Compártele esta liga por WhatsApp: ${ligaWeb(codigo)}`;
}

/**
 * Quien lo recomendó gana otro mes y recibe un aviso. Solo si esa página ya estaba activa y no es la suya.
 * Idempotente (referencia ref:<entrevista>). Lo llama alPagar (páginas pagadas) o la suscripción (arranque gratis).
 */
export async function acreditarReferidor(e, { avisar, q = db.q, fetchFn = fetch } = {}) {
  await migrar({ q });
  const ref = (await q(`SELECT * FROM referidos WHERE usuario_id=$1`, [e.usuario_id])).rows[0];
  if (!ref?.referidor_entrevista_id || ref.referidor_entrevista_id === e.id) return null;
  const quien = await db.obtener(ref.referidor_entrevista_id).catch(() => null);
  if (!quien || !pagada(quien.brief) || quien.usuario_id === e.usuario_id) return null;
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  const m = await acreditar(quien.id, 'referido', `ref:${e.id}`, { q, fetchFn });
  await q(`UPDATE referidos SET entrevista_id=$2, acreditado=COALESCE(acreditado, now()) WHERE usuario_id=$1`, [e.usuario_id, e.id]);
  if (m.nuevo) {
    const hasta = m.vigente_hasta ? ` Tu publicación diaria gratis ya va hasta el ${fecha(m.vigente_hasta)}.` : '';
    const que = esArranqueGratis(e.brief) ? 'contrató sus publicaciones' : 'pagó su página';
    await avisar(quien.id, [`¡Buenas noticias! 🎉 ${nombreDe(e)} ${que} con tu recomendación, así que ganaste otro mes de publicación diaria gratis.${hasta} Gracias por recomendarnos; sigue compartiendo tu liga: ${ligaWeb(await codigoDe(quien, { q }))}`],
      { evento: 'referido_acreditado', datos: { referido: e.id } }).catch((err) => console.error('[referidos] aviso', err.message));
  }
  return { entrevista_id: quien.id, ...m };
}

/**
 * Después de confirmar el pago de una página o su arranque gratis (pago_pagina). Idempotente:
 * 1) su mes de publicación diaria, 2) el mes de quien lo recomendó (solo si pagó su página; en el arranque gratis, al
 * contratar sus publicaciones), 3) sus mensajes: el mes gratis con la liga para conectar sus redes (y en el arranque
 * gratis, TikTok y la pregunta por YouTube y X), y su liga de referido. Desde aquí se le recuerda a diario conectar Meta.
 */
export async function alPagar(entrevistaId, { avisar, q = db.q, fetchFn = fetch } = {}) {
  await migrar({ q });
  const e = await db.obtener(entrevistaId);
  if (!e || !pagada(e.brief)) return { ok: false, motivo: 'sin pago' };
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  const gratis = esArranqueGratis(e.brief);
  if (e.brief?.contacto?.whatsapp) await anotarTelefono(e.usuario_id, e.brief.contacto.whatsapp, { q }).catch(() => {});
  const codigo = await codigoDe(e, { q });
  const propio = await acreditar(e.id, gratis ? ARRANQUE : 'pago_pagina', `pago:${e.id}`, { q, fetchFn });
  const res = { ok: true, codigo, propio };
  if (!gratis) res.referidor = await acreditarReferidor(e, { avisar, q, fetchFn }).catch((err) => { console.error('[referidos] referidor', err.message); return null; });

  // Sus mensajes, una sola vez.
  const ya = (await q(`SELECT 1 FROM eventos WHERE entrevista_id=$1 AND tipo='referidos_bienvenida' LIMIT 1`, [e.id]).catch(() => ({ rows: [] }))).rows[0];
  if (!ya) {
    let meta = null;
    try { meta = await ligaMeta(e, { fetchFn, q }); } catch (err) { console.error('[referidos] liga redes', err.message); }
    // Su chat con el publicador, en este mismo chat (chat_publicador.js): ahí le llegan sus publicaciones para aprobar.
    if (meta?.cliente_id) await (await import('./chat_publicador.js')).abrirChat(e, meta.cliente_id, { q, fetchFn }).catch((err) => console.error('[publicador-chat] abrir', err.message));
    let textos;
    if (gratis) {
      const tiktok = meta?.cliente_id ? await ligaTiktok(meta.cliente_id, { fetchFn }) : null;
      textos = [...textosArranqueRedes({ meta, tiktok }), textoReferido(codigo)];
    } else {
      const regalo = meta
        ? `Además, te regalamos un mes de publicación diaria en tus redes 🎁 Arranca en cuanto conectes tu Facebook y tu Instagram aquí: ${meta.url}`
        : 'Además, te regalamos un mes de publicación diaria en tus redes 🎁 En un momento te mando la liga para conectar tu Facebook y tu Instagram.';
      textos = [regalo, textoReferido(codigo)];
    }
    await avisar(e.id, textos, { evento: 'referidos_bienvenida', datos: { codigo, liga_redes: Boolean(meta), arranque_gratis: gratis } });
    // Desde ahora se le recuerda a diario conectar Facebook e Instagram (solo a quien recibió esta bienvenida).
    await q(`INSERT INTO publicacion_vigencia (entrevista_id, redes_desde) VALUES ($1, now())
             ON CONFLICT (entrevista_id) DO UPDATE SET redes_desde = COALESCE(publicacion_vigencia.redes_desde, now()), actualizado=now()`, [e.id]);
    res.mensajes = true;
  }
  return res;
}

// ---------- Recordatorio diario para conectar Facebook e Instagram (20-dic-2026) ----------
// Sebastián: "que se lo recuerde constantemente, todos los días, hasta que lo haga". Solo a quien recibió la bienvenida
// de redes desde este cambio (redes_desde), en horario de día en México, uno cada día, hasta que el publicador diga
// que ya tiene Facebook o Instagram activos. Cada recordatorio lleva una liga nueva.
export const HORAS_ENTRE_RECORDATORIOS = 20;
export const HORARIO_RECORDATORIO = { desde: 10, hasta: 20 }; // hora de Ciudad de México
const horaMx = (d) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Mexico_City', hour: 'numeric', hourCycle: 'h23' }).format(d));

const RECORDATORIOS = [
  (l, p) => `Hola 👋 Tu mes de publicaciones gratis está listo para arrancar; solo falta que conectes tu Facebook y tu Instagram:\n${l}\n${p}`,
  (l, p) => `Te lo recuerdo porque es lo único que falta: en cuanto conectes tu Facebook y tu Instagram empezamos a publicar por ti, gratis este mes.\n${l}\n${p}`,
  (l, p) => `¿Te ayudo a conectar tus redes? Es un solo paso y con eso arrancan tus publicaciones gratis:\n${l}\n${p}\nSi algo no te deja, cuéntame qué te aparece.`,
];
export const textoRecordatorio = (n, meta) => RECORDATORIOS[n % RECORDATORIOS.length](meta.url, pasoMeta(meta.modo));

export async function recordarRedes({ avisar, q = db.q, fetchFn = fetch, ahora = new Date() } = {}) {
  await migrar({ q });
  const hecho = { revisados: 0, conectadas: 0, recordados: 0 };
  const h = horaMx(ahora);
  if (h < HORARIO_RECORDATORIO.desde || h >= HORARIO_RECORDATORIO.hasta) return { ...hecho, fuera_de_horario: true };
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  const filas = (await q(`SELECT * FROM publicacion_vigencia WHERE redes_desde IS NOT NULL AND meta_conectada IS NULL
                            AND COALESCE(redes_recordado, redes_desde) <= $1::timestamptz - make_interval(hours => $2) ORDER BY redes_desde LIMIT 30`,
  [ahora, HORAS_ENTRE_RECORDATORIOS])).rows;
  for (const v of filas) {
    const e = await db.obtener(v.entrevista_id).catch(() => null);
    if (!e) continue;
    hecho.revisados++;
    try {
      if (v.publicador_cliente_id && (await conexionesDe(v.publicador_cliente_id, { fetchFn })).meta) {
        await q(`UPDATE publicacion_vigencia SET meta_conectada=now(), actualizado=now() WHERE entrevista_id=$1`, [e.id]);
        await avisar(e.id, ['¡Listo! Ya quedaron conectadas tus redes ✅ Tus publicaciones del mes gratis arrancan desde aquí.'], { evento: 'redes_conectadas' }).catch(() => {});
        hecho.conectadas++;
        continue;
      }
      const meta = await ligaMeta(e, { fetchFn, q });
      if (!meta) continue;
      await avisar(e.id, [textoRecordatorio(v.redes_recordatorios || 0, meta)], { evento: 'redes_recordatorio', datos: { n: (v.redes_recordatorios || 0) + 1 } });
      await q(`UPDATE publicacion_vigencia SET redes_recordado=$2, redes_recordatorios=redes_recordatorios+1, actualizado=now() WHERE entrevista_id=$1`, [e.id, ahora]);
      hecho.recordados++;
    } catch (err) { console.error('[redes] recordatorio', e.id, err.message); }
  }
  return hecho;
}

/**
 * Barrido (cada 15 minutos): reintenta los meses que no llegaron al publicador y, 3 días antes de que se acabe su
 * publicación gratis, le avisa con los planes para seguir. También el recordatorio diario de conectar sus redes.
 */
export async function barrer({ avisar, q = db.q, fetchFn = fetch, ahora = new Date() } = {}) {
  await migrar({ q });
  const hecho = { reenviados: 0, avisos: 0 };
  for (const f of (await q(`SELECT * FROM meses_publicacion WHERE enviado IS NULL AND intentos < 30 ORDER BY id LIMIT 20`)).rows) {
    if ((await enviarMes(f, { q, fetchFn })).ok) hecho.reenviados++;
  }
  avisar ||= (await import('../entrevista/avisos.js')).avisar;
  const vencen = (await q(`SELECT * FROM publicacion_vigencia WHERE aviso_previo IS NULL AND vigente_hasta IS NOT NULL
                             AND vigente_hasta > $1 AND vigente_hasta <= $1::timestamptz + interval '3 days' LIMIT 20`, [ahora])).rows;
  for (const v of vencen) {
    const e = await db.obtener(v.entrevista_id).catch(() => null);
    if (!e) continue;
    const codigo = await codigoDe(e, { q }).catch(() => null);
    const { textoPlanes } = await import('./suscripcion.js');
    await avisar(e.id, [
      `Te aviso que tu publicación diaria gratis termina el ${fecha(v.vigente_hasta)}. Para seguir, cada publicación cuesta solo $10.`,
      ...(codigo ? [textoPlanes(codigo), `O sigue gratis: cada negocio que contrate sus publicaciones con tu liga te da otro mes. ${ligaWeb(codigo)}`]
        : [`Para seguir publicando: diario $${PLANES.diario.precio}, 3 veces por semana $${PLANES.tres_semana.precio} o 2 veces por semana $${PLANES.dos_semana.precio} al mes.`]),
    ], { evento: 'publicacion_por_vencer', datos: { vigente_hasta: v.vigente_hasta } }).catch((err) => console.error('[referidos] aviso vence', err.message));
    await q(`UPDATE publicacion_vigencia SET aviso_previo=now() WHERE entrevista_id=$1`, [v.entrevista_id]);
    hecho.avisos++;
  }
  hecho.chats = await (await import('./chat_publicador.js')).abrirPendientes({ q, fetchFn }).catch((err) => { console.error('[publicador-chat] pendientes', err.message); return null; });
  hecho.redes = await recordarRedes({ avisar, q, fetchFn, ahora }).catch((err) => { console.error('[redes] recordar', err.message); return null; });
  return hecho;
}

export function iniciarBarrido() {
  const correr = () => barrer().catch((err) => console.error('[referidos] barrido', err.message));
  setTimeout(correr, 60000).unref?.();
  setInterval(correr, 15 * 60000).unref?.();
}

/** Rutas: GET /r/:codigo deja la recomendación en una cookie y manda al chat. */
export function rutasReferidos(app) {
  import('./chat_publicador.js').then((m) => m.rutasChatPublicador(app)).catch((err) => console.error('[publicador-chat] rutas', err.message));
  import('./suscripcion.js').then((m) => m.rutasSuscripcion(app)).catch((err) => console.error('[suscripcion] rutas', err.message));
  app.get('/redes/listo', (c) => c.html('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Redes conectadas</title><body style="font-family:system-ui;max-width:520px;margin:15vh auto;padding:0 16px;text-align:center"><h1>¡Gracias! ✅</h1><p>Ya puedes regresar a tu conversación con Ari.</p></body>'));
  app.get('/r/:codigo', async (c) => {
    const codigo = String(c.req.param('codigo') || '').toLowerCase();
    if (!codigoValido(codigo)) return c.redirect('/', 302);
    await migrar().catch(() => {});
    const ok = (await db.q(`SELECT 1 FROM referidos_codigos WHERE codigo=$1`, [codigo]).catch(() => ({ rows: [] }))).rows[0];
    if (ok) c.header('set-cookie', `tw_ref=${codigo}; Path=/; Max-Age=${60 * 24 * 3600}; SameSite=Lax; Secure; HttpOnly`);
    return c.redirect('/', 302);
  });
}

/** Código de referido que trae la cookie del navegador (si llegó por una liga). */
export function refDeCookie(c) {
  const m = /(?:^|;\s*)tw_ref=([a-z0-9]{4,12})/.exec(String(c.req.header('cookie') || ''));
  return m ? m[1] : null;
}
