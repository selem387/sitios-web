// Calentamiento antes del primer WhatsApp (16-dic-2026, Sebastián): cuando la operadora toca enviar, en vez de mandar el
// WhatsApp al momento, el sistema le da la liga a la publicación estrella del prospecto (Instagram o Facebook, la de más
// interacción) con un comentario sugerido. Ella lo deja a mano desde la cuenta de Intiviso (Instagram y Facebook no dejan
// comentar por API en cuentas ajenas), toca "Ya comenté" y el WhatsApp sale al día siguiente entre 10 y 12, mencionando
// ese comentario (plantilla propuesta_carrusel_comentario, cuando Meta la apruebe; antes, con la de siempre).
// - Sin redes, o si no vale la pena (valeLaPena: pocas reseñas y poca interacción) → el WhatsApp sale como antes.
// - "Enviar sin comentar" → sale al momento, como antes.
// - Interruptor 'calentamiento' (automaticos.js). Apagado → todo como antes.
// Estado en prospeccion.negocios.calentamiento: {estado: por_comentar|comentado|enviado|omitido|error, red, liga, comentario,
//   referencia, envio: {tipo: carrusel|plantilla, ...}, creado, comentado_en, programado, enviado_en, error}
import cron from 'node-cron';
import * as pdb from './db.js';

export const BOTON_YA_COMENTE = 'Ya comenté';
export const BOTON_SIN_COMENTAR = 'Enviar sin comentar';
const ZONA_MS = -6 * 3600000; // Mérida, UTC-6 sin horario de verano
const RED = { instagram: 'Instagram', facebook: 'Facebook' };

let listo = false;
export async function migrarCalentamiento({ q = pdb.q } = {}) {
  if (listo && q === pdb.q) return;
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS calentamiento jsonb`);
  if (q === pdb.q) listo = true;
}

/** ¿Se calienta? Interruptor encendido. */
export async function calentamientoEncendido() {
  try { return await (await import('./automaticos.js')).encendido('calentamiento'); } catch { return false; }
}

/**
 * Publicación a comentar. → {red, liga, texto, me_gusta, comentarios, perfil: bool} | null
 * 1) la estrella que guardó redes_enriquecer; 2) la entrada de blog más reciente con liga; 3) su perfil (comenta la última).
 */
export function publicacionDe(n) {
  const d = n?.redes_datos || {};
  const e = d.estrella;
  if (e?.liga && /^https:\/\//.test(e.liga)) return { red: e.fuente === 'facebook' ? 'facebook' : 'instagram', liga: e.liga, texto: e.texto || '', me_gusta: e.me_gusta || 0, comentarios: e.comentarios || 0, perfil: false };
  for (const b of d.blog || []) {
    const r = (b.redes || []).find((x) => /^https:\/\//.test(String(x?.url || '')));
    if (r) return { red: r.red === 'facebook' ? 'facebook' : 'instagram', liga: r.url, texto: b.texto || '', perfil: false };
  }
  const l = d.ligas || {};
  if (l.instagram) return { red: 'instagram', liga: /^https?:/.test(l.instagram) ? l.instagram : `https://www.instagram.com/${String(l.instagram).replace(/^@/, '')}/`, texto: '', perfil: true };
  if (l.facebook) return { red: 'facebook', liga: l.facebook, texto: '', perfil: true };
  return null;
}

/**
 * Solo los que valen la pena (16-dic-2026, Sebastián: el comentario a mano es cuello de botella; "esta estrategia se aplica
 * a los que valen la pena"). Los demás salen directo, a todo volumen. Umbrales por variable de entorno:
 * PROSPECCION_CALENTAR_RESENAS (100 reseñas en Google) o PROSPECCION_CALENTAR_INTERACCION (50 = me gusta + 3 por comentario
 * en su publicación estrella).
 */
export function valeLaPena(n, p, { resenas = Number(process.env.PROSPECCION_CALENTAR_RESENAS || 100), interaccion = Number(process.env.PROSPECCION_CALENTAR_INTERACCION || 50) } = {}) {
  if (Number(n?.resenas || 0) >= resenas) return true;
  return !p?.perfil && Number(p?.me_gusta || 0) + 3 * Number(p?.comentarios || 0) >= interaccion;
}

/** Mañana entre 10:00 y 11:59 de Mérida, al minuto al azar. */
export function horaManana(ahora = new Date(), azar = Math.random()) {
  const local = new Date(ahora.getTime() + ZONA_MS);
  const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1, 10, 0) - ZONA_MS;
  return new Date(base + Math.floor(azar * 120) * 60000);
}

const genericos = (red, perfil) => ({
  comentario: '¡Qué buena pinta! Se nota el cariño que le ponen a lo que hacen. 👏',
  referencia: perfil ? `su última publicación en ${RED[red]}` : `su publicación de ${RED[red]}`,
});

/** Comentario sincero y corto + referencia para el WhatsApp ("su foto del pan de elote en Instagram"). */
export async function sugerir(n, p, { pedir } = {}) {
  const base = genericos(p.red, p.perfil);
  if (p.perfil || !String(p.texto || '').trim()) return base;
  try {
    const f = pedir || (await import('../entrevista/claude.js')).pedirJSON;
    const r = await f({
      system: 'Escribes comentarios para redes sociales en español de México, como una persona real de una agencia que admira el trabajo de un negocio local. Nada de vender, nada de mencionar páginas web, agencias ni servicios, sin hashtags ni ligas. Natural, cálido y específico a la publicación.',
      contenido: `Negocio: ${n.nombre} (${n.giro || n.tipo || 'negocio local'}). Publicación en ${RED[p.red]}:\n"""${String(p.texto).slice(0, 600)}"""\n\nDevuelve: comentario (máximo 140 caracteres, menciona algo concreto de la publicación, con a lo más un emoji) y referencia (cómo nombrar esa publicación dentro de la frase "Ayer le dejamos un comentario en ___", máximo 60 caracteres, por ejemplo "su foto del pan de elote en ${RED[p.red]}").`,
      schema: { type: 'object', properties: { comentario: { type: 'string' }, referencia: { type: 'string' } }, required: ['comentario', 'referencia'] },
      max_tokens: 300, timeoutMs: 30000,
    });
    const comentario = String(r?.comentario || '').trim().slice(0, 200);
    const referencia = String(r?.referencia || '').trim().replace(/[.\n]+$/g, '').slice(0, 70);
    return { comentario: comentario || base.comentario, referencia: referencia || base.referencia };
  } catch (err) {
    console.error('[calentamiento] sugerir', n.folio, err.message);
    return base;
  }
}

/** Texto para la operadora (Telegram o chat web). */
export function textoOperadora(n, c) {
  const datos = [c.me_gusta ? `${c.me_gusta} me gusta` : null, c.comentarios ? `${c.comentarios} comentarios` : null].filter(Boolean).join(', ');
  const donde = c.perfil ? `su ${RED[c.red]} (comenta su publicación más reciente)` : `su publicación con más interacción en ${RED[c.red]}${datos ? ` (${datos})` : ''}`;
  return `Antes del WhatsApp a ${n.nombre}: deja un comentario desde la cuenta de Intiviso en ${donde}:\n${c.liga}\n\nComentario sugerido (cópialo o ajústalo):\n${c.comentario}\n\nCuando lo dejes, toca "${BOTON_YA_COMENTE}" y el WhatsApp sale mañana entre 10 y 12, mencionando tu comentario. Si prefieres mandarlo ya, toca "${BOTON_SIN_COMENTAR}".`;
}

/**
 * La operadora tocó enviar. Si toca calentar, guarda el envío y le devuelve qué comentar; si no, {calentar: false}.
 * envio: {tipo: 'carrusel', correo} | {tipo: 'plantilla', destino, detalle, wa_texto}
 */
export async function preparar(n, envio, { deps = {} } = {}) {
  if (!(await (deps.encendido || calentamientoEncendido)())) return { calentar: false };
  const c0 = n.calentamiento;
  if (c0?.estado === 'omitido' || c0?.estado === 'enviado') return { calentar: false };
  if (c0?.estado === 'comentado') return { calentar: true, ya: true, texto: `Ya comentaste en las redes de ${n.nombre}: su WhatsApp sale ${cuando(c0.programado)}.` };
  const p = publicacionDe(n);
  if (!p || !valeLaPena(n, p)) return { calentar: false };
  await migrarCalentamiento();
  const s = c0?.estado === 'por_comentar' && c0.liga === p.liga ? { comentario: c0.comentario, referencia: c0.referencia } : await sugerir(n, p, deps);
  const c = { estado: 'por_comentar', red: p.red, liga: p.liga, perfil: p.perfil, me_gusta: p.me_gusta || 0, comentarios: p.comentarios || 0,
    comentario: s.comentario, referencia: s.referencia, envio, creado: c0?.creado || new Date().toISOString() };
  await pdb.actualizar(n.id, { calentamiento: c });
  return { calentar: true, texto: textoOperadora(n, c), botones: [BOTON_YA_COMENTE, BOTON_SIN_COMENTAR] };
}

function cuando(iso) {
  if (!iso) return 'mañana entre 10 y 12';
  const d = new Date(new Date(iso).getTime() + ZONA_MS);
  return `mañana a las ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** "Ya comenté": programa el WhatsApp para mañana entre 10 y 12. */
export async function yaComente(n, { ahora = new Date() } = {}) {
  const c = n.calentamiento;
  if (!c || c.estado !== 'por_comentar') return { ok: false, motivo: c?.estado === 'comentado' ? `ya estaba programado: sale ${cuando(c.programado)}` : 'no hay comentario pendiente para este negocio' };
  const programado = horaManana(ahora).toISOString();
  await pdb.actualizar(n.id, { calentamiento: { ...c, estado: 'comentado', comentado_en: ahora.toISOString(), programado }, revision_estado: 'whatsapp_pendiente' });
  return { ok: true, programado, texto: `Listo: el WhatsApp a ${n.nombre} sale ${cuando(programado)}, mencionando tu comentario.` };
}

/** "Enviar sin comentar": lo manda ya, sin mencionar comentario. → {ok, enviados?, motivo?} */
export async function enviarYa(n, { deps = {} } = {}) {
  const c = n.calentamiento;
  if (!c?.envio || !['por_comentar', 'comentado', 'error'].includes(c.estado)) return { ok: false, motivo: 'no hay envío guardado para este negocio' };
  const r = await mandar({ ...n, calentamiento: { ...c, referencia: null } }, { deps });
  await pdb.actualizar(n.id, { calentamiento: { ...c, estado: r.ok ? 'omitido' : c.estado, omitido_en: new Date().toISOString(), ...(r.ok ? {} : { error: String(r.motivo || '').slice(0, 300) }) } });
  return r;
}

/** Manda uno programado. → {ok, motivo?} */
export async function mandar(n, { deps = {} } = {}) {
  const c = n.calentamiento;
  const e = c.envio || {};
  if (e.tipo === 'carrusel') {
    const enviar = deps.carrusel || (await import('./carrusel.js')).enviarCarrusel;
    return enviar(n, { correo: e.correo || null, referencia: c.referencia || null });
  }
  if (e.tipo === 'plantilla' && e.destino) {
    // Fila del primer WhatsApp con plantilla (whatsapp.js la manda en su siguiente pasada).
    const r = await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'pendiente',$3)
      ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`, [n.id, e.destino, JSON.stringify(e.detalle || {})]);
    if (!r.rows.length) return { ok: false, motivo: 'a este negocio ya se le escribió por WhatsApp' };
    await pdb.actualizar(n.id, { revision_estado: 'whatsapp_pendiente', ...(e.wa_texto ? { wa_texto: e.wa_texto } : {}) });
    return { ok: true };
  }
  return { ok: false, motivo: 'envío sin datos' };
}

/** Pasada: los comentados cuya hora ya llegó. */
export async function pasadaCalentamiento({ max = 10, deps = {} } = {}) {
  if (!pdb.activo()) return { apagado: true };
  await migrarCalentamiento();
  const rs = (await pdb.q(`SELECT * FROM prospeccion.negocios WHERE calentamiento->>'estado' = 'comentado'
    AND (calentamiento->>'programado')::timestamptz <= now() AND NOT baja ORDER BY (calentamiento->>'programado') LIMIT $1`, [max])).rows;
  const hechos = [];
  for (const n of rs) {
    const r = await mandar(n, { deps }).catch((err) => ({ ok: false, motivo: err.message }));
    const c = { ...n.calentamiento, ...(r.ok ? { estado: 'enviado', enviado_en: new Date().toISOString() } : { estado: 'error', error: String(r.motivo || '').slice(0, 300) }) };
    await pdb.actualizar(n.id, { calentamiento: c });
    if (!r.ok) {
      console.error('[calentamiento] envío', n.folio, r.motivo);
      import('./telegram_revision.js').then((T) => T.enviarRevisionTexto(n, `No salió el WhatsApp programado a ${n.nombre}: ${r.motivo}`, [])).catch(() => {});
    } else hechos.push(n.folio);
  }
  if (hechos.length) console.log('[calentamiento] enviados', hechos.join(', '));
  return { enviados: hechos.length };
}

export function programarCalentamiento() {
  // Cada 5 minutos de 10:00 a 12:55 de Mérida (los atrasados salen en la primera vuelta dentro de ese horario).
  cron.schedule('*/5 10-12 * * *', () => pasadaCalentamiento().catch((e) => console.error('[calentamiento] pasada', e.message)), { timezone: 'America/Merida' });
}
