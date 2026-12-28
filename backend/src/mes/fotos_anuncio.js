// Un negocio que llegó por el anuncio manda fotos después de recibir su liga (28-dic-2026). A "¿rehacemos con ellas hasta 15 de sus
// publicaciones?", Sebastián contestó por voz: "Pues preguntémoselo al usuario y si él está de acuerdo, sí. Se rehace."
// 1. Cada foto se guarda y se le agradece una vez (whatsapp.js).
// 2. Cuando deja de mandar (CALMA_MIN) se le pregunta UNA vez por tanda, no una por foto. Si ya decidió todas no hay nada que rehacer y no se pregunta.
// 3. Solo si dice que sí se rehacen, hasta TOPE_REHACER y nunca una que ya aprobó o corrigió (fotos_dueno.js, usar). Si dice que no, o no
//    contesta, las fotos se quedan guardadas y nada cambia.
// Interruptor 'anuncio_rehacer' (automaticos.js), APAGADO: las fotos se guardan y no se pregunta nada. Cada tanda rehecha cuesta unos 0.45 dólares.
// Lo que se sabe de la tanda va en meses.fotos_dueno: tanda_en (su última foto), preguntada_en, respuesta ('si' | 'no') y respondida_en.
import * as pdb from '../prospectos/db.js';
import { encendido } from '../prospectos/automaticos.js';
import { CALMA_MIN, TOPE_REHACER, elegirRehacer, recibir } from './fotos_dueno.js';

export const PREGUNTA = `¿Quieres que rehagamos algunas de tus publicaciones con las fotos que nos mandaste? Serían hasta ${TOPE_REHACER}, sin costo para ti. Las que ya aprobaste se quedan como están.\n\nContéstame sí o no.`;
export const DIJO_SI = `¡Perfecto! Vamos a rehacer hasta ${TOPE_REHACER} de tus publicaciones con tus fotos. Las que ya aprobaste se quedan como están. En cuanto estén, las ves en la misma liga.`;
export const DIJO_NO = 'Entendido, tus publicaciones se quedan como están. Tus fotos quedan guardadas, ¡gracias!';

const HORA = 3600e3;
/** Horas en que otras fotos siguen siendo de la misma tanda: ya se le preguntó y no se le pregunta otra vez. */
export const MISMA_TANDA_H = 24;
/** WhatsApp deja escribirle libre 24 horas desde su último mensaje. */
const LIBRE_H = 23;
/** Su sí vale una semana. Después se le vuelve a preguntar cuando mande más. */
export const VALE_DIAS = 7;

const anotar = (id, x) => pdb.q('UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1', [id, JSON.stringify(x)]);
const dijoSiYNoSeHanUsado = (f) => f.respuesta === 'si' && Boolean(f.ultima_en) && !(f.usadas_en && f.usadas_en >= f.ultima_en);

/** Guarda una foto suya. m: su mes. → lo de recibir() y { delAnuncio, pregunta: se le va a preguntar, rehace: entra en lo que ya dijo que sí } */
export async function fotoDespues(n, m, buf, { deps = {}, ahora = new Date(), prendido = encendido } = {}) {
  const si = Boolean(m) && await prendido('anuncio_rehacer').catch(() => false), f = m?.fotos_dueno || {}, entra = si && dijoSiYNoSeHanUsado(f);
  const r = await recibir(n, entra ? m.id : null, buf, { via: 'whatsapp', deps: { ...deps, ahora } });
  const primera = !r.ya && !(r.antes && ahora - new Date(r.antes) < HORA), sale = { ...r, k: r.recibidas, delAnuncio: true, rehace: entra, pregunta: false, primera };
  if (!si || entra || r.ya) return sale;
  // Tanda nueva: la primera, la que llega cuando las anteriores ya se usaron, o la que llega un día después.
  const ultima = Math.max(...[f.tanda_en, f.preguntada_en, f.respondida_en].map((x) => (x ? +new Date(x) : 0)));
  const nueva = !ultima || f.respuesta === 'si' || ahora - ultima > MISMA_TANDA_H * HORA;
  await anotar(m.id, { tanda_en: ahora.toISOString(), ...(nueva ? { preguntada_en: null, respuesta: null, respondida_en: null } : {}) });
  return { ...sale, pregunta: nueva || !f.preguntada_en };
}

/** ¿Queda alguna que se pueda rehacer? */
const queda = (m, decisiones) => elegirRehacer(m.publicaciones || [], { fotos: (m.fotos || []).length + 1, nuevas: 1, decisiones }).length > 0;

/** Cada pocos minutos (fotos_dueno.pasadaFotos): le pregunta a quien ya terminó de mandar. → [folio] */
export async function preguntar({ ahora = new Date(), prendido = encendido, texto = null, avisar = null } = {}) {
  if (!(await prendido('anuncio_rehacer'))) return [];
  await (await import('../prospectos/negocios.js')).migrarNegocios(); await (await import('../prospectos/whatsapp.js')).migrarWhatsapp();
  const l = (await pdb.q(`SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id
    WHERE m.estado='listo' AND m.calendario IS NOT NULL AND n.anuncio_en IS NOT NULL AND NOT n.baja AND NOT n.wa_humano AND coalesce(n.pago_estado,'') <> 'baja' AND n.ultimo_entrante > $2
      AND m.fotos_dueno->>'preguntada_en' IS NULL AND (m.fotos_dueno->>'tanda_en')::timestamptz BETWEEN $2 AND $1 ORDER BY m.id LIMIT 5`, [new Date(ahora - CALMA_MIN * 60e3), new Date(ahora - LIBRE_H * HORA)])).rows, van = [];
  if (!l.length) return van;
  avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora; texto ||= (await import('../prospectos/whatsapp.js')).enviarTexto;
  for (const m of l) {
    const n = await pdb.porId(m.negocio_id);
    // Se aparta antes de mandar: dos vueltas a la vez no preguntan dos veces.
    if (!(await pdb.q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1 AND fotos_dueno->>'preguntada_en' IS NULL RETURNING id`, [m.id, JSON.stringify({ preguntada_en: ahora.toISOString() })])).rows[0]) continue;
    if (!queda(m, (await (await import('../calendario/index.js')).leer(m.calendario))?.decisiones || {})) {
      await anotar(m.id, { respuesta: 'no', respondida_en: ahora.toISOString() });
      await avisar(n, [`📷 *${n.nombre}* mandó fotos y ya decidió todas sus publicaciones: no se rehace ninguna. Sus fotos quedan guardadas.`]).catch(() => {});
      continue;
    }
    try { await texto(n, PREGUNTA, { de: 'ari' }); van.push(n.folio); console.log(`[fotos anuncio] ${n.folio} se le preguntó si se rehacen con sus fotos`); }
    catch (e) { // pudo haber salido: no se manda otra vez
      console.error('[fotos anuncio] pregunta', n.folio, e.message);
      await avisar(n, [`⚠️ No sé si le llegó a *${n.nombre}* la pregunta de sus fotos. Revisa su conversación; si no está, es esta:`, PREGUNTA]).catch(() => {});
    }
  }
  return van;
}

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const LO_DEMAS = '(?: (?:por favor|porfa(?:vor)?|gracias|muchas|me|nos|gusta(?:ria)?|encanta(?:ria)?|rehagan?(?:las|los)?|haganlas|haganlo|cambien(?:las)?|usen(?:las)?|las|mis|esas|algunas|de|con|publicaciones|fotos|nuevas|adelante|claro|perfecto|esta|bien|quiero|que|si))*';
const SI = new RegExp(`^(?:si+|sip|claro|va|dale|ok|okay|okey|sale|adelante|perfecto|de acuerdo|esta bien|me parece(?: bien)?|por favor|porfa|me gustaria|quiero|rehaganlas|rehagan|haganlo|haganlas|usenlas)${LO_DEMAS}$`);
const NO = /^(?:no+|nop|no (?:muchas )?gracias|(?:mejor|por ahora|ahorita) no(?: gracias)?|no (?:por ahora|ahorita|quiero|hace falta|es necesario)(?: gracias)?|(?:no )?(?:asi|como estan) (?:esta[n]? bien|dejenlas|dejalas|me gustan?)(?: gracias)?|esta[n]? bien asi|dejen?las asi|dejenlas como estan|me gustan (?:asi|como estan))$/;
const DE_ESO = /\b(?:rehag\w*|rehac\w*|usen(?:las)?|mis fotos|esas fotos)\b/;
/** ¿Contestó la pregunta? Un "sí" suelto solo cuenta si lo último que se le dijo fue la pregunta. Con otra pregunta o algo más, no: lo ve Ari. → 'si' | 'no' | null */
export function respuestaDe(texto, { recien = true } = {}) {
  if (/[?¿]/.test(String(texto || ''))) return null;
  const t = plano(texto) || (/^\s*(?:👍[\u{1F3FB}-\u{1F3FF}]?|✅)+\s*$/u.test(String(texto || '')) ? 'si' : '');
  if (!t || (!recien && !DE_ESO.test(t))) return null;
  return NO.test(t) ? 'no' : SI.test(t) ? 'si' : null;
}

/** Un mensaje suyo: si contesta la pregunta, se le responde y queda dicho. → { respuesta, decirle } , { pendiente: true } si sigue sin contestar, o null si no hay pregunta */
export async function alResponder(n, texto, { ahora = new Date(), prendido = encendido } = {}) {
  if (!n?.anuncio_en || !pdb.activo() || !(await prendido('anuncio_rehacer'))) return null;
  const m = (await pdb.q(`SELECT id FROM prospeccion.meses WHERE negocio_id=$1 AND fotos_dueno->>'preguntada_en' IS NOT NULL AND fotos_dueno->>'respuesta' IS NULL AND (fotos_dueno->>'preguntada_en')::timestamptz > $2 ORDER BY mes DESC LIMIT 1`, [n.id, new Date(ahora - VALE_DIAS * 24 * HORA)])).rows[0];
  if (!m) return null;
  const ultimo = (await pdb.q(`SELECT texto FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND de <> 'prospecto' ORDER BY id DESC LIMIT 1`, [n.id])).rows[0]?.texto, r = respuestaDe(texto, { recien: ultimo === PREGUNTA });
  if (!r) return { pendiente: true };
  const en = ahora.toISOString(), mio = (await pdb.q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1 AND fotos_dueno->>'respuesta' IS NULL RETURNING id`,
    [m.id, JSON.stringify({ respuesta: r, respondida_en: en, ...(r === 'si' ? { ultima_en: en, via: 'whatsapp' } : {}) })])).rows[0]; // con ultima_en, pasadaFotos las usa en unos minutos
  if (!mio) return null;
  console.log(`[fotos anuncio] ${n.folio} contestó que ${r === 'si' ? 'sí: se rehacen' : 'no: se quedan como están'}`);
  return { respuesta: r, decirle: r === 'si' ? DIJO_SI : DIJO_NO };
}
