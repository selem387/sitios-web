// WhatsApp de Intiviso por YCloud para los prospectos que revisó la operadora (11-dic-2026, etapa 2).
// - Primer mensaje: plantilla aprobada por Meta (YCLOUD_PLANTILLA_PRIMER_MENSAJE, variables 1=negocio 2=operadora 3=liga).
// - Lo que contesta el prospecto llega por el workflow de n8n (proyecto timewins), que antes de pasarlo a su Ari pregunta
//   aquí: POST /prospectos/v1/whatsapp/entrante (cabecera x-clave = PROSPECCION_WEBHOOK_CLAVE) → {atiende: true|false}.
//   Con true, el workflow solo guarda el mensaje; esta parte contesta (vendedora.js) y avisa a la operadora por Telegram.
// - 12-dic-2026 (Sebastián): el número es de Intiviso, así que Ari solo atiende lo que es de la página web. Cada mensaje de un
//   prospecto pasa antes por un clasificador (IA): si no es de su página (o pide a una persona), Ari le dice que lo comunica
//   con la persona del equipo de Intiviso, se apaga en esa conversación y avisa a la operadora por Telegram.
// - Toma de control: si alguien del equipo le escribe desde la app WhatsApp Business (coexistencia; YCloud manda
//   whatsapp.smb.message.echoes / .created), Ari se apaga en esa conversación. Para que retome: /ari en Telegram.
// - "Escribe ver" (28-dic-2026, escribe_ver.js): el negocio escribe "ver" en la llamada y le llegan las portadas de sus páginas.
// Variables: YCLOUD_API_KEY, YCLOUD_FROM (+525535753914), YCLOUD_PLANTILLA_PRIMER_MENSAJE, YCLOUD_IDIOMA (es_MX).
import crypto from 'node:crypto';
import cron from 'node-cron';
import * as pdb from './db.js';
import { conLigaUnica } from './ligas.js';
import { plantillaAprobada, refrescarPlantilla, PLANTILLA_NOMBRE, PLANTILLA_NUEVA_NOMBRE, plantillaExtraAprobada, refrescarPlantillaExtra, PLANTILLA_PUBS_NOMBRE, esTextoPubs } from './ycloud_config.js';

const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const KEY = () => process.env.YCLOUD_API_KEY || '';
const FROM = () => `+${String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '')}`;
// Sin la variable, usa la plantilla que el servidor creó en YCloud (ycloud_config.js), solo cuando Meta ya la aprobó.
// Con la plantilla nueva (texto de Sebastián, 14-dic-2026) aprobada, el primer mensaje sale con ella; si no, con la vieja.
const nuevaLista = () => !process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE && plantillaExtraAprobada(PLANTILLA_NUEVA_NOMBRE);
const PLANTILLA = () => process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE || (nuevaLista() ? PLANTILLA_NUEVA_NOMBRE : plantillaAprobada() ? PLANTILLA_NOMBRE : '');
/** La plantilla con la que sale un mensaje de la fila. El texto con publicaciones solo lo lleva quien ya las tiene (operadora.js), así que manda el texto guardado. */
export const plantillaDe = (texto) => (!process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE && esTextoPubs(texto) && plantillaExtraAprobada(PLANTILLA_PUBS_NOMBRE) ? PLANTILLA_PUBS_NOMBRE : PLANTILLA());
export const whatsappActivo = () => Boolean(KEY() && PLANTILLA());

/** Últimos 10 dígitos (México; WhatsApp a veces manda 521…). */
export const diez = (t) => String(t || '').replace(/\D/g, '').slice(-10);

let listo = false;
export async function migrarWhatsapp() {
  if (listo) return;
  await pdb.migrar();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.wa_mensajes (id serial PRIMARY KEY, negocio_id int NOT NULL, de text NOT NULL, texto text,
    externo text, creado timestamptz NOT NULL DEFAULT now())`);
  await pdb.q(`CREATE UNIQUE INDEX IF NOT EXISTS wa_mensajes_externo ON prospeccion.wa_mensajes (externo) WHERE externo IS NOT NULL`);
  for (const col of ['wa_humano boolean NOT NULL DEFAULT false', 'oferta_hasta timestamptz', 'dominio_elegido text', 'frecuencia text', 'pago_estado text', 'pago_sesion text', 'ultimo_entrante timestamptz', 'wa_humano_motivo text']) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  await (await import('./publicacion_pagada.js')).migrarPublicacion();
  listo = true;
}

async function ycloud(ruta, cuerpo) {
  if (!KEY()) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetch(`${API()}${ruta}`, { method: 'POST', headers: { 'X-API-Key': KEY(), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

export function cuerpoPlantilla(destino, v, texto = '') {
  const nombre = plantillaDe(texto);
  return { from: FROM(), to: `+${destino}`, type: 'template', externalId: `pr-${crypto.randomUUID()}`,
    template: { name: nombre, language: { code: process.env.YCLOUD_IDIOMA || 'es_MX' },
      components: [{ type: 'body', parameters: ([PLANTILLA_NUEVA_NOMBRE, PLANTILLA_PUBS_NOMBRE].includes(nombre) ? [v.negocio, v.liga] : [v.negocio, v.operadora, v.liga]).map((text) => ({ type: 'text', text: String(text) })) }] } };
}

/** Texto libre (solo dentro de las 24 horas desde el último mensaje del prospecto). */
export async function enviarTexto(negocio, texto, { de = 'ari' } = {}) {
  await migrarWhatsapp();
  const { destino, desde } = (await pdb.q(`SELECT destino, detalle->>'desde' AS desde FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [negocio.id])).rows[0] || {};
  if (!destino) throw new Error('este negocio no tiene WhatsApp de prospección');
  ({ texto } = await conLigaUnica(negocio, { texto }, { canal: 'respuesta' }));
  const r = await ycloud('/whatsapp/messages/sendDirectly', { from: desde ? `+${desde}` : FROM(), to: `+${destino}`, type: 'text', text: { body: String(texto).slice(0, 4000) } });
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4)`, [negocio.id, de, texto, r.id || null]);
  return r;
}

/** Texto libre a un número, sin buscar su envío (anuncio.js: a esos negocios no se les ha escrito antes). El que llama guarda el mensaje. desde: el número nuestro al que escribió, si no es el de siempre. */
export const mandarTexto = (destino, texto, { desde = null } = {}) => ycloud('/whatsapp/messages/sendDirectly', { from: desde ? `+${desde}` : FROM(), to: `+${String(destino).replace(/\D/g, '')}`,
  // Con botones, una lista o un video arriba (anuncio_platica.js): el cuerpo ya viene armado.
  ...(texto?.interactivo ? { type: 'interactive', interactive: texto.interactivo } : { type: 'text', text: { body: String(texto).slice(0, 4000) } }) });

/** Plantilla con nombre propio (seguimiento.js). Fuera de las 24 horas solo se puede escribir con plantilla aprobada. */
export async function enviarPlantilla(negocioId, destino, nombre, variables, texto) {
  await migrarWhatsapp();
  const r = await ycloud('/whatsapp/messages/sendDirectly', { from: FROM(), to: `+${String(destino).replace(/\D/g, '')}`, type: 'template', externalId: `sg-${crypto.randomUUID()}`,
    template: { name: nombre, language: { code: process.env.YCLOUD_IDIOMA || 'es_MX' },
      components: [{ type: 'body', parameters: variables.map((text) => ({ type: 'text', text: String(text) })) }] } });
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3)`, [negocioId, texto || '', r.id || null]);
  return r;
}

/** Manda las plantillas pendientes (las que la operadora dejó en la fila). Una pasada. */
export async function pasadaWhatsapp({ max = 5 } = {}) {
  if (KEY() && !process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE && !plantillaAprobada()) await refrescarPlantilla().catch((e) => console.error('[whatsapp] plantilla', e.message));
  if (KEY() && !process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE && !nuevaLista()) await refrescarPlantillaExtra(PLANTILLA_NUEVA_NOMBRE).catch((e) => console.error('[whatsapp] plantilla nueva', e.message));
  // Esta no detiene la fila: mientras Meta no conteste, nadie lleva su texto.
  if (KEY() && !plantillaExtraAprobada(PLANTILLA_PUBS_NOMBRE)) await refrescarPlantillaExtra(PLANTILLA_PUBS_NOMBRE).catch((e) => console.error('[whatsapp] plantilla con publicaciones', e.message));
  if (!whatsappActivo()) return { apagado: true };
  await migrarWhatsapp();
  const pend = (await pdb.q(`SELECT v.*, n.nombre, n.folio FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id = v.negocio_id
    WHERE v.canal='whatsapp' AND v.paso=0 AND v.estado='pendiente' AND NOT n.baja ORDER BY v.creado LIMIT $1`, [max])).rows;
  const hechos = [];
  for (const v of pend) {
    try {
      // Su liga con código nace aquí, al salir: la que se vio antes en el chat o en Negocios no lo lleva.
      const vars = v.detalle?.variables || {};
      const u = await conLigaUnica({ id: v.negocio_id, folio: v.folio }, { texto: v.detalle?.texto || '', liga: vars.liga }, { canal: 'whatsapp' });
      v.detalle = { ...v.detalle, texto: u.texto, variables: { ...vars, liga: u.liga }, codigo: u.codigo };
      const r = await ycloud('/whatsapp/messages/sendDirectly', cuerpoPlantilla(v.destino, v.detalle.variables, v.detalle.texto));
      await pdb.q(`UPDATE prospeccion.envios SET estado='enviado', detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ ycloud_id: r.id || null, enviado: new Date().toISOString(), texto: u.texto, variables: v.detalle.variables, codigo: u.codigo })]);
      await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3)`, [v.negocio_id, u.texto, r.id || null]);
      await pdb.actualizar(v.negocio_id, { revision_estado: 'whatsapp_enviado', estado: 'contactado' });
      hechos.push(v.negocio_id);
      import('./ghl_embudo.js').then((g) => g.sincronizarUno(v.negocio_id)).catch(() => {});
    } catch (err) {
      console.error('[whatsapp] plantilla', v.negocio_id, err.message);
      // Rechazado de entrada porque el número no tiene WhatsApp → plan B (correo y aviso a la operadora).
      const S = await import('./sin_whatsapp.js');
      const codigo = S.codigoEnTexto(err.message);
      if (S.esSinWhatsapp(codigo)) { await S.alFallar(v, { codigo, error: err.message }).catch((e) => console.error('[sin whatsapp]', v.negocio_id, e.message)); continue; }
      await pdb.q(`UPDATE prospeccion.envios SET estado='error', detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ error: err.message.slice(0, 300) })]);
    }
  }
  return { enviados: hechos.length };
}

/** El evento de YCloud tal como llega: directo, en {body} (n8n) o en [{body}] (n8n en lista). */
function evento(b) {
  if (Array.isArray(b)) b = b[0];
  return b?.whatsappInboundMessage || b?.whatsappMessage || b?.type ? b : b?.body || null;
}

/** Saca del cuerpo de YCloud (directo o reenviado por n8n) el mensaje entrante. → {de, texto, id, nombre} | null */
export function leerEntrante(b) {
  const x = evento(b)?.whatsappInboundMessage;
  if (!x?.from) return null;
  return { de: diez(x.from), ...(x.to ? { a: String(x.to).replace(/\D/g, '') } : {}), texto: textoDe(x), id: x.wamid || x.id || null, nombre: x.customerProfile?.name || null,
    payload: x.button?.payload || x.interactive?.button_reply?.id || x.interactive?.list_reply?.id || null,
    // Llegó tocando un anuncio: WhatsApp dice cuál, solo en ese primer mensaje.
    ...(x.referral ? { anuncio: anuncioDe(x.referral) } : {}),
    ...(fotoDe(x)?.link ? { imagen: { link: fotoDe(x).link, pie: String(fotoDe(x).caption || '').trim() } } : {}) };
}
/** La foto que mandó, también si la mandó como archivo para que no perdiera calidad. */
const fotoDe = (x) => (x.type === 'image' ? x.image : x.type === 'document' && /^image\/(?:jpe?g|png|webp)$/i.test(x.document?.mime_type || x.document?.mimeType || '') ? x.document : null);

const anuncioDe = (r) => ({ tipo: r.source_type || r.sourceType || null, id: String(r.source_id || r.sourceId || '') || null, liga: r.source_url || r.sourceUrl || null, titulo: String(r.headline || '').slice(0, 200) || null, clic: r.ctwa_clid || r.ctwaClid || null });

function textoDe(x) {
  const tipo = x.type;
  const t = tipo === 'text' ? x.text?.body
    : tipo === 'button' ? x.button?.text
    : tipo === 'interactive' ? (x.interactive?.button_reply?.title || x.interactive?.list_reply?.title)
    : tipo === 'audio' || tipo === 'voice' ? '(mandó una nota de voz)'
    : tipo === 'image' || fotoDe(x) ? `(mandó una imagen)${fotoDe(x)?.caption ? ` ${fotoDe(x).caption}` : ''}`
    : `(mandó un mensaje de tipo ${tipo})`;
  return String(t || '').trim();
}

/**
 * Mensaje que alguien del equipo mandó desde la app WhatsApp Business (coexistencia de YCloud):
 * eventos whatsapp.smb.message.echoes y whatsapp.smb.message.created. → {a, texto, ids} | null
 * Lo que manda esta API llega como whatsapp.message.updated, así que no se confunde con un mensaje del bot.
 */
export function leerSaliente(b) {
  const ev = evento(b);
  if (!/^whatsapp\.smb\.message\.(echoes|created)$/.test(String(ev?.type || ''))) return null;
  const x = ev.whatsappMessage;
  if (!x?.to) return null;
  return { a: diez(x.to), texto: textoDe(x), ids: [x.wamid, x.id].filter(Boolean), id: x.id || null, en: x.sendTime || x.createTime || null };
}

/** ¿Es de un prospecto de esta campaña? → negocio o null */
export async function prospectoPorCelular(cel10) {
  await migrarWhatsapp();
  if (!/^\d{10}$/.test(cel10)) return null;
  return (await pdb.q(`SELECT n.* FROM prospeccion.negocios n JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal='whatsapp' AND v.paso=0
    WHERE right(v.destino, 10) = $1 ORDER BY v.creado DESC LIMIT 1`, [cel10])).rows[0] || null;
}

export const SISTEMA_TEMA = `Clasificas mensajes de WhatsApp que llegan al número de Intiviso. Intiviso tiene clientes y servicios propios; además, a algunos negocios les mandamos propuestas de página web que no pidieron, y Ari (una asistente automática) solo debe atender la plática sobre esas páginas.

Responde SOLO con un objeto JSON: {"tema": "pagina" | "otro", "no_escribir": true | false, "motivo": "<máximo 12 palabras>"}

"pagina": todo lo que tenga que ver con sus propuestas de página web o con la plática que lleva Ari: qué le parecieron, cambios, diseño, fotos, textos, precio, dominio, pago, publicaciones en redes, dudas sobre la oferta, quién es Ari, "no me interesa", y respuestas cortas que siguen esa plática (ok, gracias, sí, emojis).
"otro": cualquier otra cosa: pedidos o servicios de Intiviso que no son la página, facturas, soporte de otro producto, temas personales, un mensaje que claramente no es para esta plática, o si pide hablar con una persona.
Si no se puede saber (por ejemplo una nota de voz o una imagen sin texto), decide por la plática; en duda, "pagina".

"no_escribir" es true solo si el mensaje da a entender que ya no quiere que le escribamos, o que le molesta que le hayamos escrito (con cualquier palabra: "ya basta", "esto es spam", "no vuelvan a buscarme"). No lo es que algo no le guste, que pida un cambio o que conteste que no a una pregunta.`;

/** ¿El mensaje es de su página? → {tema: 'pagina'|'otro', motivo}. Si el modelo falla, 'pagina' (Ari sigue como antes). */
export async function clasificarTema({ plat, texto, llamar }) {
  try {
    const r = await llamar({ system: SISTEMA_TEMA, max_tokens: 120, timeoutMs: 30000,
      messages: [{ role: 'user', content: `PLÁTICA HASTA AHORA:\n${plat || '(nada)'}\n\nMENSAJE NUEVO DEL NEGOCIO: ${texto}` }] });
    const crudo = (r?.content || []).map((c) => c.text || '').join('');
    const j = JSON.parse(crudo.slice(crudo.indexOf('{'), crudo.lastIndexOf('}') + 1));
    return { tema: j.tema === 'otro' ? 'otro' : 'pagina', ...(j.no_escribir === true ? { no_escribir: true } : {}), motivo: String(j.motivo || '').slice(0, 120) };
  } catch (err) {
    console.error('[whatsapp] clasificar', err.message);
    return { tema: 'pagina', motivo: 'no se pudo clasificar' };
  }
}

export const textoPasoAEquipo = (operadora, marca = 'Intiviso') => `¡Gracias por escribirnos! 🙌 Eso lo ve directamente ${operadora ? `${operadora}, del equipo de ${marca}` : `el equipo de ${marca}`}. Ya le avisé y en un momento te escribe por aquí.`;

/** Al que llegó por el anuncio y manda más fotos después de recibir su liga. */
export const TEXTO_FOTOS_DESPUES = '¡Gracias! Ya nos llegaron tus fotos. Las vemos y te escribimos por aquí.';

/** Un "gracias" por tanda: ¿ya se le dio en la última hora? Las fotos llegan juntas, así que se aparta antes de mandarlo. */
const gracias = new Map();
async function yaAgradecido(id, ahora = Date.now()) {
  if (ahora - (gracias.get(id) || 0) < 3600e3) return true;
  gracias.set(id, ahora);
  if (!pdb.activo()) return false;
  return (await pdb.q(`SELECT 1 FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND texto=$2 AND creado > now() - interval '1 hour' LIMIT 1`, [id, TEXTO_FOTOS_DESPUES])).rows.length > 0;
}

const platica = async (id) => (await pdb.q(`SELECT de, texto FROM prospeccion.wa_mensajes WHERE negocio_id=$1 ORDER BY id DESC LIMIT 20`, [id])).rows.reverse()
  .map((m) => `${m.de === 'prospecto' ? 'NEGOCIO' : m.de === 'operadora' ? 'EQUIPO (persona)' : 'NOSOTROS'}: ${m.texto}`).join('\n');

/** Acceso a la base (se sustituye en las pruebas). */
export const BASE = {
  buscar: prospectoPorCelular,
  async guardar(negocioId, de, texto, externo) {
    const r = await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`, [negocioId, de, texto, externo]);
    return r.rows.length > 0;
  },
  async esPropio(ids) {
    if (!ids.length) return false;
    return (await pdb.q(`SELECT 1 FROM prospeccion.wa_mensajes WHERE externo = ANY($1) AND de <> 'operadora' LIMIT 1`, [ids])).rows.length > 0;
  },
  actualizar: (id, campos) => pdb.actualizar(id, campos),
  platica,
  /** Con qué número lo tiene YCloud y cuándo salió de verdad el mensaje mandado a mano: con eso se pregunta si lo leyó (que_vio.js). */
  salioAMano: (negocioId, { id, en }) => pdb.q(`UPDATE prospeccion.envios SET detalle = detalle || $2::jsonb WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND estado='manual' AND detalle->>'salio' IS NULL`,
    [negocioId, JSON.stringify({ salio: Number.isNaN(Date.parse(en || '')) ? new Date().toISOString() : new Date(en).toISOString(), ...(id ? { eco: id } : {}) })]),
  async hayPrimero(negocioId) {
    return (await pdb.q(`SELECT 1 FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND de IN ('plantilla','operadora','ari') LIMIT 1`, [negocioId])).rows.length > 0;
  },
};

/**
 * Evento de WhatsApp (desde el workflow de n8n). Contesta rápido {atiende}; lo demás corre en segundo plano.
 * - Mensaje del equipo desde WhatsApp Business a un prospecto → Ari se apaga ahí. {atiende: true, operador: true}
 * - Mensaje de alguien que no es prospecto → {atiende: false} (no es de Ari).
 * - Mensaje de un prospecto → {atiende: true}; si no es de su página, Ari lo pasa al equipo y se apaga ahí.
 * Dependencias: `atender(negocio, texto)` turno de la vendedora; `avisar(negocio, lineas)` aviso a la operadora por
 * Telegram; `clasificar({plat, texto})`; `enviar(negocio, texto, {de})` WhatsApp; `operadora(negocio)` su nombre.
 */
export async function entrante(cuerpo, deps) {
  const { atender, avisar, enviar = enviarTexto, db = BASE, segundoPlano = (f) => f().catch((err) => console.error('[whatsapp] entrante', err.message)) } = deps;
  const clasificar = deps.clasificar || (async (x) => clasificarTema({ ...x, llamar: (await import('../ari2/modelo.js')).llamarAnthropic }));
  const operadora = deps.operadora || (async (n) => (await import('./operadora.js')).nombreOperadora(n.operadora));

  // "Escribe ver" (escribe_ver.js): con su interruptor apagado no hace nada. Si algo le falla, sigue lo de siempre.
  const ver = deps.db ? deps.ver : await import('./escribe_ver.js').catch((err) => { console.error('[ver] cargar', err.message); return null; });
  const primero = async (f) => { try { return ver ? await f() : null; } catch (err) { console.error('[ver]', err.message); return null; } };

  const anuncio = deps.db ? deps.anuncio : await import('./anuncio.js');
  const delAnuncio = async (f) => { try { return anuncio ? await f(anuncio) : null; } catch (err) { console.error('[anuncio]', err.message); return null; } };

  const s = leerSaliente(cuerpo);
  if (s) {
    const n = await db.buscar(s.a);
    // Alguien del equipo le escribió a un café que llegó por el anuncio: el sistema se calla ahí (anuncio.js).
    if (!n) return (await delAnuncio((x) => x.alIntervenir(s))) || { atiende: false, operador: true };
    if (await db.esPropio(s.ids)) return { atiende: true, propio: true };
    // Primer mensaje mandado a mano desde WhatsApp Business (página /arranque): lleva la liga de sus propuestas y es el
    // primero de la plática. No es una toma de control: Ari sigue atendiendo lo que conteste.
    if (s.texto.includes(`/p/${n.folio}`) && db.hayPrimero && !(await db.hayPrimero(n.id))) {
      await db.guardar(n.id, 'plantilla', s.texto, s.ids[0] || null);
      await db.salioAMano?.(n.id, s).catch((e) => console.error('[whatsapp] salió a mano', n.folio, e.message));
      return { atiende: true, operador: true, primero: true };
    }
    // La liga de su calendario sale de los botones de Negocios (publicaciones y planes): es parte de la venta, no una toma de control.
    if (/\/calendario\/[\w-]{22}/.test(s.texto)) { await db.guardar(n.id, 'plantilla', s.texto, s.ids[0] || null); return { atiende: true, operador: true, venta: true }; }
    const nuevo = await db.guardar(n.id, 'operadora', s.texto, s.ids[0] || null);
    if (nuevo && !n.wa_humano) {
      await db.actualizar(n.id, { wa_humano: true, wa_humano_motivo: 'operador_app' });
      segundoPlano(() => avisar(n, [`✋ Alguien del equipo le escribió a *${n.nombre}* desde WhatsApp Business: ${s.texto}`, 'Ari ya no le contesta. Para que retome, contesta /ari a este aviso.']));
    }
    return { atiende: true, operador: true };
  }

  const m = leerEntrante(cuerpo);
  if (!m) return { atiende: false, motivo: 'sin mensaje' };
  // De qué anuncio vino, sea quien sea y esté encendido o no el embudo: WhatsApp no lo vuelve a decir (anuncio_clics.js).
  if (m.anuncio && !deps.db) await import('./anuncio_clics.js').then((x) => x.anotarClic(m)).catch((err) => console.error('[anuncio] de cuál vino', err.message));
  const pidio = await primero(() => ver.alEscribir(m, { avisar, segundoPlano }));
  if (pidio) return pidio;
  const n = await db.buscar(m.de);
  // El que llega por el anuncio (anuncio.js): con su interruptor apagado no hace nada. Un celular de prueba (anuncio_ajustes.pruebas) entra aunque su número ya sea el de
  // un negocio al que se le mandó algo; la lista nace vacía.
  if (!n || await delAnuncio((x) => x.deLaPrueba?.(m))) return (await delAnuncio((x) => x.alLlegar(m, { mandar: deps.mandar || mandarTexto, segundoPlano }))) || (await primero(() => ver.desconocido(m))) || { atiende: false };
  if (!(await db.guardar(n.id, 'prospecto', m.texto, m.id))) return { atiende: true, repetido: true };
  const primera = !n.ultimo_entrante; // lo primero que contesta
  await db.actualizar(n.id, { ultimo_entrante: new Date() });
  // Tocó un botón de la plática del anuncio después de recibir sus 30: "Ver mi página web". Los de videos de antes no son para Ari.
  if (/^anu:\d+:/.test(m.payload || '') && !n.wa_humano) { segundoPlano(() => delAnuncio((x) => x.alBoton(n, m, { mandar: deps.mandar || mandarTexto, guardar: (t, id) => db.guardar(n.id, 'ari', t, id), avisar }))); return { atiende: true, anuncio: true }; }
  if (!deps.db) import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  segundoPlano(async () => {
    // Carrusel de portadas (24-dic-2026): el mensaje dice "respondan BAJA". Con eso ya no le sale nada más, ni recordatorios ni correos.
    // La palabra sola vale en cualquier mensaje. A quien le llegaron tarjetas también se le entiende con sus palabras (el mensaje del 30-dic-2026 dice
    // "Si no les interesa, nos avisan y no les volvemos a escribir"); si no queda claro, Ari se calla y decide una persona.
    const K = await import('./carrusel.js'), no = K.pideBaja(m.texto) ? 'baja' : Array.isArray(n.wa_carrusel) && !m.imagen && n.pago_estado !== 'pagado' ? K.quiereBaja(m.texto, { primera }) : null;
    // Un cliente que escribe BAJA puede hablar de su plan: quitarle los mensajes detendría las publicaciones que ya pagó. Lo ve una persona.
    if (no === 'baja' && n.pago_estado === 'pagado') {
      await db.actualizar(n.id, { wa_humano: true, wa_humano_motivo: 'cliente_baja' });
      return avisar(n, [`⚠️ *${n.nombre}* es cliente y escribió: ${m.texto}`, 'No se le quitó ni se le contestó nada: pregúntale tú qué necesita.']);
    }
    if (no === 'baja') {
      await db.actualizar(n.id, { baja: true });
      return avisar(n, [`🚫 *${n.nombre}* pidió la baja: ${m.texto}`, 'Ya no le sale ningún mensaje; no le escribas otra vez.']);
    }
    const quiza = async () => {
      await db.actualizar(n.id, { wa_humano: true, wa_humano_motivo: 'quiza_baja' });
      return avisar(n, [`🤔 *${n.nombre}*: ${m.texto}`, 'Quizá no quiere que le escribamos. No se le contestó nada: decide tú. Para que Ari retome, contesta /ari a este aviso.']);
    };
    if (no === 'duda' && !n.wa_humano) return quiza();
    // Fotos que le pedimos para sus publicaciones (mes/fotos_dueno.js). Ari no contesta cada una; si trae un mensaje, sigue como siempre.
    if (m.imagen) {
      const r = await (deps.foto || (async (...a) => (await import('../mes/fotos_dueno.js')).porWhatsapp(...a)))(n, m.imagen).catch((err) => { console.error('[whatsapp] foto', n.folio, err.message); return null; });
      // El que llegó por el anuncio (28-dic-2026): se le agradece una vez y se guardan. Al terminar se le pregunta si se rehacen algunas con ellas
      // (mes/fotos_anuncio.js); si ya dijo que sí, las que siguen entran solas.
      if (r?.delAnuncio && !m.imagen.pie && !n.wa_humano) {
        if (r.rehace || r.ya || await yaAgradecido(n.id)) return null;
        await enviar(n, TEXTO_FOTOS_DESPUES, { de: 'ari' }).catch((err) => console.error('[whatsapp] gracias por las fotos', n.folio, err.message));
        return avisar(n, [`📷 *${n.nombre}* está mandando más fotos. ${r.pregunta ? 'Cuando termine le pregunto si quiere que rehagamos algunas publicaciones con ellas.' : 'Se guardan solas, pero sus páginas y publicaciones no se rehacen solas.'} Le contesté: ${TEXTO_FOTOS_DESPUES}`]);
      }
      if (r && !m.imagen.pie && !n.wa_humano) return r.primera ? avisar(n, [`📷 *${n.nombre}* está mandando fotos para sus publicaciones. Te aviso cuando termine.`]) : null;
    }
    if (n.wa_humano) return avisar(n, [`💬 *${n.nombre}*: ${m.texto}`, '(La conversación la llevas tú: contesta a este mensaje o escríbele desde WhatsApp Business.)']);
    // ¿Contesta si se rehacen publicaciones con las fotos que mandó? Si no se entiende, sigue como siempre y la pregunta queda abierta.
    const f = await (deps.fotos || (deps.db ? async () => null : async (...a) => (await import('../mes/fotos_anuncio.js')).alResponder(...a)))(n, m.texto).catch((err) => { console.error('[fotos anuncio] respuesta', n.folio, err.message); return null; });
    if (f?.respuesta) {
      await enviar(n, f.decirle, { de: 'ari' }).catch((err) => console.error('[fotos anuncio] contestarle', n.folio, err.message));
      return avisar(n, [`💬 *${n.nombre}*: ${m.texto}`, `🤖 ${f.decirle}`]);
    }
    const abierta = f?.pendiente ? ['Sigue sin contestar si rehacemos algunas publicaciones con sus fotos.'] : [];
    const c = await clasificar({ plat: await db.platica(n.id), texto: m.texto });
    if (c.no_escribir) return quiza();
    if (c.tema === 'otro') {
      await db.actualizar(n.id, { wa_humano: true, wa_humano_motivo: 'no_es_pagina' });
      const nom = await operadora(n).catch(() => '');
      const aviso = textoPasoAEquipo(nom === 'el equipo' ? '' : nom, (await import('./marca.js')).marcaDe(n).nombre);
      let enviado = true;
      try { await enviar(n, aviso, { de: 'ari' }); } catch (err) { enviado = false; console.error('[whatsapp] paso a equipo', err.message); }
      return avisar(n, [`📨 *${n.nombre}* escribió algo que no es de su página: ${m.texto}`,
        enviado ? `🤖 Ari le dijo: ${aviso}` : '⚠️ No se le pudo mandar el aviso de que lo comunicamos.',
        `Ari ya no le contesta (${c.motivo || 'no es de la página'}). Escríbele tú desde WhatsApp Business o contesta a este aviso. Para que Ari retome: /ari.`]);
    }
    const r = await atender(n, m.texto);
    return avisar(n, [`💬 *${n.nombre}*: ${m.texto}`, ...(r?.respuestas || []).map((x) => `🤖 Ari: ${x}`), ...(r?.avisoExtra ? [r.avisoExtra] : []), ...abierta]);
  });
  return { atiende: true };
}

export function programarWhatsapp() {
  // Solo de 9:00 a 20:59 (hora de Mérida): un primer mensaje de madrugada se reporta como spam.
  cron.schedule('* 9-20 * * *', () => pasadaWhatsapp().catch((e) => console.error('[whatsapp] pasada', e.message)), { timezone: 'America/Merida' });
}
