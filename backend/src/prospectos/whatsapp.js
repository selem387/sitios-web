// WhatsApp de Intiviso por YCloud para los prospectos que revisó la operadora (11-dic-2026, etapa 2).
// - Primer mensaje: plantilla aprobada por Meta (YCLOUD_PLANTILLA_PRIMER_MENSAJE, variables 1=negocio 2=operadora 3=liga).
// - Lo que contesta el prospecto llega por el workflow de n8n (proyecto timewins), que antes de pasarlo a su Ari pregunta
//   aquí: POST /prospectos/v1/whatsapp/entrante (cabecera x-clave = PROSPECCION_WEBHOOK_CLAVE) → {atiende: true|false}.
//   Con true, el workflow solo guarda el mensaje; esta parte contesta (vendedora.js) y avisa a la operadora por Telegram.
// Variables: YCLOUD_API_KEY, YCLOUD_FROM (+525535753914), YCLOUD_PLANTILLA_PRIMER_MENSAJE, YCLOUD_IDIOMA (es_MX).
import crypto from 'node:crypto';
import cron from 'node-cron';
import * as pdb from './db.js';

const API = () => (process.env.YCLOUD_API_URL || 'https://api.ycloud.com/v2').replace(/\/$/, '');
const KEY = () => process.env.YCLOUD_API_KEY || '';
const FROM = () => `+${String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '')}`;
const PLANTILLA = () => process.env.YCLOUD_PLANTILLA_PRIMER_MENSAJE || '';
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
  for (const col of ['wa_humano boolean NOT NULL DEFAULT false', 'oferta_hasta timestamptz', 'dominio_elegido text', 'frecuencia text', 'pago_estado text', 'pago_sesion text', 'ultimo_entrante timestamptz']) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  listo = true;
}

async function ycloud(ruta, cuerpo) {
  if (!KEY()) throw new Error('Falta YCLOUD_API_KEY en el servicio api');
  const r = await fetch(`${API()}${ruta}`, { method: 'POST', headers: { 'X-API-Key': KEY(), 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YCloud ${ruta} ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

export function cuerpoPlantilla(destino, v) {
  return { from: FROM(), to: `+${destino}`, type: 'template', externalId: `pr-${crypto.randomUUID()}`,
    template: { name: PLANTILLA(), language: { code: process.env.YCLOUD_IDIOMA || 'es_MX' },
      components: [{ type: 'body', parameters: [v.negocio, v.operadora, v.liga].map((text) => ({ type: 'text', text: String(text) })) }] } };
}

/** Texto libre (solo dentro de las 24 horas desde el último mensaje del prospecto). */
export async function enviarTexto(negocio, texto, { de = 'ari' } = {}) {
  await migrarWhatsapp();
  const destino = (await pdb.q(`SELECT destino FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [negocio.id])).rows[0]?.destino;
  if (!destino) throw new Error('este negocio no tiene WhatsApp de prospección');
  const r = await ycloud('/whatsapp/messages/sendDirectly', { from: FROM(), to: `+${destino}`, type: 'text', text: { body: String(texto).slice(0, 4000) } });
  await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,$2,$3,$4)`, [negocio.id, de, texto, r.id || null]);
  return r;
}

/** Manda las plantillas pendientes (las que la operadora dejó en la fila). Una pasada. */
export async function pasadaWhatsapp({ max = 5 } = {}) {
  if (!whatsappActivo()) return { apagado: true };
  await migrarWhatsapp();
  const pend = (await pdb.q(`SELECT v.*, n.nombre FROM prospeccion.envios v JOIN prospeccion.negocios n ON n.id = v.negocio_id
    WHERE v.canal='whatsapp' AND v.paso=0 AND v.estado='pendiente' AND NOT n.baja ORDER BY v.creado LIMIT $1`, [max])).rows;
  const hechos = [];
  for (const v of pend) {
    try {
      const r = await ycloud('/whatsapp/messages/sendDirectly', cuerpoPlantilla(v.destino, v.detalle?.variables || {}));
      await pdb.q(`UPDATE prospeccion.envios SET estado='enviado', detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ ycloud_id: r.id || null, enviado: new Date().toISOString() })]);
      await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'plantilla',$2,$3)`, [v.negocio_id, v.detalle?.texto || '', r.id || null]);
      await pdb.actualizar(v.negocio_id, { revision_estado: 'whatsapp_enviado', estado: 'contactado' });
      hechos.push(v.negocio_id);
    } catch (err) {
      console.error('[whatsapp] plantilla', v.negocio_id, err.message);
      await pdb.q(`UPDATE prospeccion.envios SET estado='error', detalle = detalle || $2::jsonb WHERE id=$1`, [v.id, JSON.stringify({ error: err.message.slice(0, 300) })]);
    }
  }
  return { enviados: hechos.length };
}

/** Saca del cuerpo de YCloud (directo o reenviado por n8n) el mensaje entrante. → {de, texto, id, nombre} | null */
export function leerEntrante(b) {
  const x = b?.whatsappInboundMessage || b?.body?.whatsappInboundMessage || (Array.isArray(b) ? b[0]?.body?.whatsappInboundMessage || b[0]?.whatsappInboundMessage : null);
  if (!x?.from) return null;
  const tipo = x.type;
  const texto = tipo === 'text' ? x.text?.body
    : tipo === 'button' ? x.button?.text
    : tipo === 'interactive' ? (x.interactive?.button_reply?.title || x.interactive?.list_reply?.title)
    : tipo === 'audio' || tipo === 'voice' ? '(mandó una nota de voz)'
    : tipo === 'image' ? `(mandó una imagen)${x.image?.caption ? ` ${x.image.caption}` : ''}`
    : `(mandó un mensaje de tipo ${tipo})`;
  return { de: diez(x.from), texto: String(texto || '').trim(), id: x.wamid || x.id || null, nombre: x.customerProfile?.name || null };
}

/** ¿Es de un prospecto de esta campaña? → negocio o null */
export async function prospectoPorCelular(cel10) {
  await migrarWhatsapp();
  if (!/^\d{10}$/.test(cel10)) return null;
  return (await pdb.q(`SELECT n.* FROM prospeccion.negocios n JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal='whatsapp' AND v.paso=0
    WHERE right(v.destino, 10) = $1 ORDER BY v.creado DESC LIMIT 1`, [cel10])).rows[0] || null;
}

/**
 * Mensaje entrante (desde el workflow de n8n). Contesta rápido {atiende}; lo demás corre en segundo plano.
 * `atender(negocio, texto)` es el turno de la vendedora; `avisar(negocio, lineas)` el aviso a la operadora.
 */
export async function entrante(cuerpo, { atender, avisar }) {
  const m = leerEntrante(cuerpo);
  if (!m) return { atiende: false, motivo: 'sin mensaje' };
  const n = await prospectoPorCelular(m.de);
  if (!n) return { atiende: false };
  const ins = await pdb.q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, externo) VALUES ($1,'prospecto',$2,$3) ON CONFLICT DO NOTHING RETURNING id`, [n.id, m.texto, m.id]);
  if (!ins.rows.length) return { atiende: true, repetido: true };
  await pdb.actualizar(n.id, { ultimo_entrante: new Date() });
  (async () => {
    if (n.wa_humano) return avisar(n, [`💬 *${n.nombre}*: ${m.texto}`, '(La conversación la llevas tú: contesta a este mensaje.)']);
    const r = await atender(n, m.texto);
    return avisar(n, [`💬 *${n.nombre}*: ${m.texto}`, ...(r?.respuestas || []).map((x) => `🤖 Ari: ${x}`), ...(r?.avisoExtra ? [r.avisoExtra] : [])]);
  })().catch((err) => console.error('[whatsapp] entrante', n.folio, err.message));
  return { atiende: true };
}

export function programarWhatsapp() {
  // Solo de 9:00 a 20:59 (hora de Mérida): un primer mensaje de madrugada se reporta como spam.
  cron.schedule('* 9-20 * * *', () => pasadaWhatsapp().catch((e) => console.error('[whatsapp] pasada', e.message)), { timezone: 'America/Merida' });
}
