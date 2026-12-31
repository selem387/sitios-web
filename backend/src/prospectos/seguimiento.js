// Seguimiento automático a prospectos de Intiviso (12-dic-2026, pedido de Sebastián: "que nadie se pierda entre abrir
// la propuesta y pagar"). Dos toques, cada uno una sola vez por negocio, y los dos detrás del interruptor 'seguimiento'
// (automaticos.js), que nace APAGADO. Apagado, la pasada solo cuenta a quién le escribiría (vista previa) y no manda nada.
//
// 1. Abrió y no contestó (envíos paso 1): recibió el primer mensaje, abrió sus propuestas (clic real, no la vista previa
//    de WhatsApp ni un robot) hace más de 2 horas y menos de 3 días, y nunca escribió. Como nunca escribió, la ventana de
//    24 horas de WhatsApp está cerrada: va con la plantilla 'seguimiento_propuesta', que Meta tiene que aprobar.
//    Sale de 10:00 a 19:59 (Mérida).
// 2. (APAGADO desde el 17-dic-2026) Recordatorio de precio antes de las 11 de la noche. Con la oferta nueva la página
//    va de regalo y no hay fecha límite, así que ya no hay urgencia que recordar (RECORDATORIO_PRECIO_ACTIVO = false).
import cron from 'node-cron';
import * as pdb from './db.js';
import { encendido } from './automaticos.js';
import { conLigaUnica, SQL_ES_DEL_NEGOCIO } from './ligas.js';

export const PLANTILLA_SEGUIMIENTO = {
  nombre: 'seguimiento_propuesta',
  categoria: 'MARKETING',
  cuerpo: 'Hola, {{1}} 👋 ¿Pudo ver las propuestas de página web que le preparamos? Si alguna le gustó, contésteme por aquí y le cuento cómo dejarla publicada hoy con su propio dominio. Aquí están otra vez: {{2}} Con gusto le ayudo.',
  componentes: [
    { type: 'BODY', text: 'Hola, {{1}} 👋 ¿Pudo ver las propuestas de página web que le preparamos? Si alguna le gustó, contésteme por aquí y le cuento cómo dejarla publicada hoy con su propio dominio. Aquí están otra vez: {{2}} Con gusto le ayudo.',
      example: { body_text: [['Taquería Los Arcos', 'https://timewins.site/p/ABC123']] } },
    { type: 'FOOTER', text: 'Si no le interesa, responda BAJA.' },
    { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Sí, me gustó una' }, { type: 'QUICK_REPLY', text: 'No, gracias' }] },
  ],
};

// Agentes que abren ligas sin ser una persona (vista previa de WhatsApp/Facebook, robots, pruebas).
export const BOTS = 'bot|crawl|spider|facebookexternalhit|facebot|whatsapp|preview|curl|python|headless|wget|node-fetch|axios';
export const PASO_ABRIO = 1, PASO_PRECIO = 2;

export async function candidatosAbrio({ q = pdb.q, limite = 20 } = {}) {
  return (await q(`SELECT n.id, n.folio, n.nombre, v.destino, min(k.creado) AS primera_vista
    FROM prospeccion.negocios n
    JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal = 'whatsapp' AND v.paso = 0 AND v.estado IN ('enviado','manual')
    JOIN prospeccion.clics k ON k.negocio_id = n.id AND k.tipo IN ('ver','elige','elige_cambios','no_gusta','whatsapp')
      AND k.creado > coalesce((v.detalle->>'enviado')::timestamptz, v.creado) AND coalesce(k.agente, '') !~* $2
      AND (k.tipo <> 'ver' OR ${SQL_ES_DEL_NEGOCIO("v.detalle->>'codigo' IS NULL")})
    WHERE NOT n.baja AND to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true' AND NOT coalesce(n.wa_humano, false) AND coalesce(n.pago_estado, '') <> 'pagado'
      -- El que llegó por el anuncio (TimeWins) tiene su propio recordatorio (anuncio_produccion.js, recordar); esta plantilla sale del número de Intiviso.
      AND (to_jsonb(n)->>'anuncio_en' IS NULL OR to_jsonb(n)->>'agencia' IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id AND m.de = 'prospecto')
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios s WHERE s.negocio_id = n.id AND s.canal = 'whatsapp' AND s.paso = ${PASO_ABRIO})
    GROUP BY n.id, n.folio, n.nombre, v.destino
    HAVING min(k.creado) < now() - interval '2 hours' AND min(k.creado) > now() - interval '3 days'
    ORDER BY min(k.creado) LIMIT $1`, [limite, BOTS])).rows;
}

export async function candidatosPrecio({ q = pdb.q, limite = 20 } = {}) {
  return (await q(`SELECT n.*, v.destino
    FROM prospeccion.negocios n
    JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal = 'whatsapp' AND v.paso = 0
    WHERE NOT n.baja AND NOT coalesce(n.wa_humano, false) AND coalesce(n.pago_estado, '') <> 'pagado'
      AND n.oferta_hasta > now() + interval '75 minutes' AND n.oferta_hasta <= now() + interval '3 hours 30 minutes'
      AND n.ultimo_entrante > now() - interval '23 hours'
      AND (SELECT m.de FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id ORDER BY m.id DESC LIMIT 1) <> 'prospecto'
      AND (SELECT max(m.creado) FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id) < now() - interval '45 minutes'
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios s WHERE s.negocio_id = n.id AND s.canal = 'whatsapp' AND s.paso = ${PASO_PRECIO})
    ORDER BY n.oferta_hasta LIMIT $1`, [limite])).rows;
}

/**
 * Recordatorio del precio de hoy: APAGADO desde el 17-dic-2026 (la página va de regalo y ya no hay fecha límite ni
 * urgencia de las 11 de la noche). Se deja el texto sin precio por si se vuelve a usar.
 */
export const RECORDATORIO_PRECIO_ACTIVO = false;
export function textoRecordatorio(n) {
  return n.pago_estado === 'liga_enviada'
    ? 'Solo para recordarte: tu página con tu dominio va de regalo y tu liga para activar tus publicaciones está aquí arriba ☝️ ¿Te ayudo con algo para dejarla lista?'
    : 'Solo para recordarte: tu página con tu dominio va de regalo con tus publicaciones. Si quieres, te busco tu dominio y te mando la liga. ¿Seguimos?';
}

/** Aparta el envío (único por negocio y paso) antes de mandarlo, para que dos pasadas no lo manden doble. */
async function apartar(q, negocioId, paso, destino, detalle) {
  return (await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',$2,$3,'enviando',$4)
    ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`, [negocioId, paso, destino, JSON.stringify(detalle)])).rows[0]?.id || null;
}
const marcar = (q, id, estado, extra) => q(`UPDATE prospeccion.envios SET estado=$2, detalle = detalle || $3::jsonb WHERE id=$1`, [id, estado, JSON.stringify(extra || {})]);

/**
 * Una pasada. Con el interruptor apagado (o mandar=false) solo devuelve a quién le escribiría.
 * deps (para pruebas): q, plantillaLista(), enviarPlantilla(id, destino, nombre, vars, texto), enviarTexto(n, texto), dominio, ahora.
 */
export async function pasadaSeguimiento({ que = 'ambos', mandar = null, ...deps } = {}) {
  const q = deps.q || pdb.q;
  // Columnas que crea whatsapp.js (wa_humano, oferta_hasta, ultimo_entrante…): aseguradas antes de consultarlas.
  if (!deps.q) await (await import('./whatsapp.js')).migrarWhatsapp();
  const activo = mandar ?? (await encendido('seguimiento'));
  const out = { activo, abrio: [], precio: [] };
  const hora = Number(new Date(deps.ahora || Date.now()).toLocaleString('en-US', { timeZone: 'America/Merida', hour: 'numeric', hour12: false }));
  if (que !== 'precio') {
    const filas = await candidatosAbrio({ q });
    out.abrio = filas.map((f) => ({ folio: f.folio, primera_vista: f.primera_vista }));
    const plantillaLista = deps.plantillaLista || (async () => { const Y = await import('./ycloud_config.js'); await Y.refrescarPlantillaExtra(PLANTILLA_SEGUIMIENTO.nombre).catch(() => {}); return Y.plantillaExtraAprobada(PLANTILLA_SEGUIMIENTO.nombre); });
    out.plantilla_aprobada = await plantillaLista();
    if (activo && out.plantilla_aprobada && hora >= 10 && hora < 20) {
      const enviar = deps.enviarPlantilla || (await import('./whatsapp.js')).enviarPlantilla;
      const dom = deps.dominio || (await import('./correos.js')).DOMINIOS()[0];
      for (const f of filas.slice(0, 5)) {
        const id = await apartar(q, f.id, PASO_ABRIO, f.destino, { plantilla: PLANTILLA_SEGUIMIENTO.nombre });
        if (!id) continue;
        try {
          const { liga, codigo } = await conLigaUnica(f, { liga: `https://${dom}/p/${f.folio}` }, { canal: 'whatsapp', paso: PASO_ABRIO, q });
          const texto = PLANTILLA_SEGUIMIENTO.cuerpo.replace('{{1}}', f.nombre).replace('{{2}}', liga);
          const r = await enviar(f.id, f.destino, PLANTILLA_SEGUIMIENTO.nombre, [f.nombre, liga], texto);
          await marcar(q, id, 'enviado', { codigo, ycloud_id: r?.id || null, enviado: new Date().toISOString() });
          (out.mandados ||= []).push(f.folio);
        } catch (err) {
          console.error('[seguimiento] abrió', f.folio, err.message);
          await marcar(q, id, 'error', { error: String(err.message).slice(0, 300) });
        }
      }
    }
  }
  if (que !== 'abrio' && RECORDATORIO_PRECIO_ACTIVO) {
    const filas = await candidatosPrecio({ q });
    out.precio = filas.map((f) => ({ folio: f.folio, oferta_hasta: f.oferta_hasta }));
    if (activo && filas.length) {
      const enviar = deps.enviarTexto || (await import('./whatsapp.js')).enviarTexto;
      for (const n of filas.slice(0, 10)) {
        const texto = textoRecordatorio(n);
        const id = await apartar(q, n.id, PASO_PRECIO, n.destino, { tipo: 'recordatorio_precio' });
        if (!id) continue;
        try {
          await enviar(n, texto, { de: 'ari' });
          await marcar(q, id, 'enviado', { enviado: new Date().toISOString() });
          (out.mandados ||= []).push(n.folio);
          const { avisarOperadora } = await import('./telegram_revision.js');
          await avisarOperadora(n, [`⏰ *${n.nombre}* no ha pagado y el precio de hoy vence a las 11. Ari le recordó: ${texto}`]).catch(() => {});
        } catch (err) {
          console.error('[seguimiento] precio', n.folio, err.message);
          await marcar(q, id, 'error', { error: String(err.message).slice(0, 300) });
        }
      }
    }
  }
  return out;
}

export function programarSeguimiento() {
  const correr = (que) => () => pasadaSeguimiento({ que }).catch((e) => console.error('[seguimiento]', e.message));
  cron.schedule('*/15 10-19 * * *', correr('abrio'), { timezone: 'America/Merida' });
  cron.schedule('*/10 19-21 * * *', correr('precio'), { timezone: 'America/Merida' });
  // Recordatorio de precio apagado (RECORDATORIO_PRECIO_ACTIVO): la pasada no hace nada.
}
