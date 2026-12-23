// Arranque de ventas de páginas (12-dic-2026, Sebastián: "configura el sistema para que cumpla todo eso").
// 1) websites.timewins.ai/arranque (solo operadores con cuenta): los 30 prospectos más prometedores con su mensaje de
//    WhatsApp listo. El botón registra el envío (manual) y abre WhatsApp con el mensaje precargado: solo tocan enviar.
//    Nada se manda solo desde aquí.
// 2) Embudo: enviada → abrió (visita a /p/<folio>, sin robots de vista previa) → respondió → eligió → pagó.
// 3) Envíos por tandas de la plantilla de Meta: apagados hasta que Sebastián los encienda en esta misma página.
import * as pdb from './db.js';
import { DOMINIOS } from './correos.js';
import { ocultas } from './rutas.js';
import { PRECIO_PUBLICACION } from './oferta.js';
import { botonSalir } from '../cuentas/salir.js';
import { conLigaUnica, SQL_ES_DEL_NEGOCIO } from './ligas.js';
import { marcaDe } from './marca.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = (x) => `$${Number(x).toLocaleString('es-MX')}`;
const MERIDA_MS = 6 * 3600e3;

/** Agentes que abren ligas solos (vista previa de WhatsApp, Telegram, Facebook, curl…): no cuentan como "abrió". */
export const ES_ROBOT = /bot\b|meta-external|bot\/|crawl|spider|preview|facebookexternalhit|facebookcatalog|whatsapp|telegram|slack|twitter|discord|skype|curl\/|wget|python|go-http|node-fetch|undici|axios|headless|lighthouse|okhttp/i;
export const esRobot = (agente) => !agente || ES_ROBOT.test(String(agente));

let listo = false;
export async function migrarArranque() {
  if (listo) return;
  await pdb.migrar();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.ajustes (clave text PRIMARY KEY, valor jsonb NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  for (const col of ['oferta_hasta timestamptz', 'pago_estado text', 'operadora text', 'wa_texto text', 'revision_estado text', 'revision_auto text', 'ocultas jsonb', 'revision_correo timestamptz', 'regenerado_en timestamptz', 'propuestas_aprobadas_en timestamptz', 'propuestas_aprobadas_por text']) {
    await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS ${col}`);
  }
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.wa_mensajes (id serial PRIMARY KEY, negocio_id int NOT NULL, de text NOT NULL, texto text,
    externo text, creado timestamptz NOT NULL DEFAULT now())`);
  listo = true;
}

export async function ajuste(clave, def = null) {
  await migrarArranque();
  const r = (await pdb.q(`SELECT valor FROM prospeccion.ajustes WHERE clave=$1`, [clave])).rows[0];
  return r ? r.valor : def;
}
export async function ponerAjuste(clave, valor) {
  await migrarArranque();
  await pdb.q(`INSERT INTO prospeccion.ajustes (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=$2, actualizado=now()`, [clave, JSON.stringify(valor)]);
}

/* ---------------- Quiénes primero ---------------- */

/**
 * Puntaje para elegir a quién escribirle primero (más alto = antes):
 * - revisión automática aprobada (+3) o revisada por la operadora (+3): la propuesta se ve bien;
 * - celular sacado de sus redes (+2): es más probable que sea WhatsApp que el teléfono fijo de Google;
 * - calificación en Google (4.5+ = +2, 4.2+ = +1): negocio cuidado, le importa su imagen;
 * - reseñas (log10: 10 → 1, 100 → 2, 1000 → 3, tope 3.5): clientela y movimiento, puede pagar;
 * - Instagram o Facebook activos (+1): ya invierte en verse en internet;
 * - al menos 4 propuestas visibles (+0.5).
 */
export function puntaje(n) {
  let p = 0;
  if (n.revision_auto === 'aprobada') p += 3;
  if (n.aprobado_en || ['whatsapp_pendiente', 'aprobado'].includes(n.revision_estado)) p += 3;
  if (String(n.celular || '').replace(/\D/g, '').length >= 10) p += 2;
  const r = Number(n.rating || 0);
  if (r >= 4.5) p += 2; else if (r >= 4.2) p += 1;
  p += Math.min(3.5, Math.log10(Number(n.resenas || 0) + 1));
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object', fb = n.redes?.facebook && typeof n.redes.facebook === 'object';
  if (ig || fb) p += 1;
  if ((n.opciones || []).length - ocultas(n).size >= 4) p += 0.5;
  return Math.round(p * 10) / 10;
}

/** Celular a 52 + 10 dígitos (México); prefiere el de sus redes. */
export function celular(n) {
  for (const t of [n.celular, n.telefono]) {
    const d = String(t || '').replace(/\D/g, '').replace(/^521?(?=\d{10}$)/, '');
    if (d.length === 10) return `52${d}`;
  }
  return null;
}

/**
 * Prospectos listos para escribirles: con propuestas, celular, sin baja, sin descartar, sin WhatsApp ya mandado o en fila
 * y que no hayan elegido nada. Solo los que tienen una revisión automática vigente aprobada (13-dic-2026): la del juego de
 * propuestas actual (mismo token), posterior a su última regeneración y a REVISION_VALIDA_DESDE. Los que no se han
 * revisado o salieron dudosos no aparecen, ni en la lista a mano ni en las tandas.
 */
/** Regla de Sebastián (13-dic-2026): cada negocio recibe por lo menos 4 opciones de página que pasaron la revisión. */
export const MINIMO_OPCIONES = 4;

export const SQL_REVISION_APROBADA = `EXISTS (SELECT 1 FROM (SELECT r.veredicto, r.buenas, r.creado FROM prospeccion.revision_auto r
        WHERE r.negocio_id = n.id AND r.token = n.token AND NOT r.prueba ORDER BY r.creado DESC LIMIT 1) u
      WHERE u.veredicto = 'aprobada' AND coalesce(u.buenas, 0) >= ${MINIMO_OPCIONES} AND u.creado >= $1
        AND (n.regenerado_en IS NULL OR u.creado >= n.regenerado_en))`;

/** soloAprobadas (22-dic-2026, Sebastián): "al listado de por enviar solamente están los que pasaron por el botón aprobar propuestas". */
export async function mejores(limite = 30, { soloAprobadas = false } = {}) {
  await migrarArranque();
  const { REVISION_VALIDA_DESDE, migrarAuto } = await import('./revision_auto.js');
  await migrarAuto();
  const filas = (await pdb.q(`SELECT n.* FROM prospeccion.negocios n
    WHERE NOT n.baja AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones,'[]'::jsonb)) > 0
      AND coalesce(n.revision_estado,'') NOT IN ('descartado','fallo','en_revision')
      AND ${SQL_REVISION_APROBADA}
      AND coalesce(nullif(n.celular,''), nullif(n.telefono,'')) IS NOT NULL
      AND coalesce(n.pago_estado,'') = ''
      ${soloAprobadas ? "AND n.propuestas_aprobadas_en IS NOT NULL AND (n.regenerado_en IS NULL OR n.propuestas_aprobadas_en >= n.regenerado_en)" : ''}
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp')
      AND NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige','elige_cambios','whatsapp','baja'))
    ORDER BY n.resenas DESC NULLS LAST LIMIT 1500`, [REVISION_VALIDA_DESDE])).rows;
  return filas.filter((n) => celular(n) && (n.opciones || []).length - ocultas(n).size >= MINIMO_OPCIONES)
    .map((n) => ({ ...n, puntaje: puntaje(n) }))
    .sort((a, b) => b.puntaje - a.puntaje || (b.resenas || 0) - (a.resenas || 0)).slice(0, limite);
}

/* ---------------- Mensaje ---------------- */

/** Número de WhatsApp de Intiviso (YCloud, coexistencia con la app WhatsApp Business), como +52 55 3575 3914. */
export function numeroIntiviso() {
  const d = String(process.env.YCLOUD_FROM || '525535753914').replace(/\D/g, '');
  return d.length === 12 ? `+${d.slice(0, 2)} ${d.slice(2, 4)} ${d.slice(4, 8)} ${d.slice(8)}` : `+${d}`;
}

export const ligaDe = (n) => `https://${DOMINIOS()[0]}/p/${n.folio}`;

// Oferta del 17-dic-2026: la página va de regalo; solo se pagan las publicaciones (oferta.js). Sin fecha límite.
export function mensajeManual(n, { quien = 'Yesica', marca = null } = {}) {
  const m = marca || marcaDe(n);
  const r = Number(n.rating || 0), res = Number(n.resenas || 0);
  const elogio = r >= 4.3 && res >= 20 ? ` (${r} ⭐ con ${res.toLocaleString('es-MX')} reseñas, ¡felicidades!)` : '';
  return `Hola, ¿qué tal? Soy ${quien}, de ${m.nombre} 👋\n`
    + `Vi ${n.nombre} en Google Maps${elogio} y les armamos unas propuestas de página web con sus propias fotos, sin compromiso:\n${ligaDe(n)}\n\n`
    + `Si alguna les gusta, se la regalamos publicada con su propio dominio; solo pagarían sus publicaciones en redes, a ${peso(PRECIO_PUBLICACION)} cada una.\n`
    + '¿Cuál les gusta más?';
}

export const waMe = (cel, texto) => `https://wa.me/${cel}?text=${encodeURIComponent(texto)}`;

/* ---------------- Envío manual ---------------- */

/**
 * Antes de mandar la liga: oculta las propuestas que no pasaron la revisión vigente, para que el negocio solo vea las que
 * pasaron (al menos 4). Devuelve la lista nueva de ocultas, o null si no hay revisión vigente o no cambia nada.
 */
export async function ocultasConRevision(n, { vigente } = {}) {
  const rev = await (vigente || (async (x) => (await import('./revision_auto.js')).revisionVigente(x)))(n).catch(() => null);
  if (!rev?.ocultar?.length) return null;
  const antes = ocultas(n);
  const todas = [...new Set([...antes, ...rev.ocultar.map(Number)])].sort((a, b) => a - b);
  return todas.length === antes.size ? null : todas;
}

/** Registra que se le escribió a mano (no manda nada). Arranca el plazo del precio de hoy, igual que Ari. */
export async function marcarEnviado(n, { quien, correo, ahora = new Date(), texto: textoDado = null, comoEstan = false }) {
  await migrarArranque();
  const cel = celular(n);
  if (!cel) throw new Error('sin celular');
  const { texto, codigo } = await conLigaUnica(n, { texto: textoDado || mensajeManual(n, { quien, ahora }) }, { canal: 'whatsapp' });
  const r = await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'manual',$3)
    ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`, [n.id, cel, JSON.stringify({ texto, codigo, manual: true, por: correo || null, firma: quien })]);
  if (!r.rows.length) return { nuevo: false, texto, cel };
  const { CORREO_OPERADORA } = await import('./operadora.js');
  // comoEstan: el equipo ya las aprobó una por una (página Negocios); se quedan a la vista las que dejó.
  const oc = comoEstan ? null : await ocultasConRevision(n);
  await pdb.actualizar(n.id, {
    ...(oc ? { ocultas: oc } : {}),
    ...(n.operadora ? {} : { operadora: CORREO_OPERADORA() }),
    wa_texto: texto, revision_estado: 'whatsapp_manual', estado: 'contactado',
  });
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
  return { nuevo: true, texto, cel };
}

/** Deshace un "enviado" marcado por error, solo si el prospecto no ha contestado. */
export async function deshacer(n) {
  await migrarArranque();
  const hay = (await pdb.q(`SELECT 1 FROM prospeccion.wa_mensajes WHERE negocio_id=$1 AND de='prospecto' LIMIT 1`, [n.id])).rows[0];
  if (hay) return { ok: false, motivo: 'ya contestó' };
  const r = await pdb.q(`DELETE FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0 AND estado='manual' RETURNING id`, [n.id]);
  if (r.rows.length && n.recorrido?.pedido_en) await pdb.q(`UPDATE prospeccion.meses SET enviado_en=NULL, enviado_por=NULL WHERE negocio_id=$1`, [n.id]);
  if (r.rows.length) await pdb.actualizar(n.id, { revision_estado: null, oferta_hasta: null, estado: 'construido' });
  return { ok: r.rows.length > 0 };
}

export async function marcarRespondio(n) {
  await pdb.q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'respondio_manual')`, [n.id]);
  import('./ghl_embudo.js').then((g) => g.sincronizarUno(n.id)).catch(() => {});
}

/* ---------------- Embudo ---------------- */

/** Etapa de cada negocio al que ya se le escribió por WhatsApp (a mano o con la plantilla). */
export const SQL_ETAPAS = `
  SELECT n.id, n.folio, n.nombre, n.giro, n.rating, n.resenas, n.pago_estado, v.estado AS envio, v.destino, v.creado AS enviado,
    v.detalle->>'manual' = 'true' AS manual,
    (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo = 'ver' AND k.creado >= v.creado AND ${SQL_ES_DEL_NEGOCIO("v.detalle->>'codigo' IS NULL")}) AS abrio,
    least((SELECT min(m.creado) FROM prospeccion.wa_mensajes m WHERE m.negocio_id = n.id AND m.de = 'prospecto'),
      (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('respondio_manual','whatsapp') AND k.creado >= v.creado)) AS respondio,
    (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige','elige_cambios') AND k.creado >= v.creado) AS eligio
  FROM prospeccion.negocios n JOIN prospeccion.envios v ON v.negocio_id = n.id AND v.canal = 'whatsapp' AND v.paso = 0
  WHERE v.estado IN ('manual','enviado') AND to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true'`;

export function etapaDe(f) {
  if (f.pago_estado === 'pagado') return 'pago';
  if (f.respondio || f.eligio || f.pago_estado === 'liga_enviada') return 'respondio';
  if (f.abrio) return 'abrio';
  return 'enviada';
}

export async function embudo() {
  await migrarArranque();
  const filas = (await pdb.q(SQL_ETAPAS)).rows;
  const hoyIni = new Date(Date.UTC(...(() => { const l = new Date(Date.now() - MERIDA_MS); return [l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()]; })()) + MERIDA_MS);
  const cuenta = (fs) => ({
    enviadas: fs.length,
    abrieron: fs.filter((f) => f.abrio).length,
    respondieron: fs.filter((f) => f.respondio).length,
    eligieron: fs.filter((f) => f.eligio).length,
    liga_de_pago: fs.filter((f) => ['liga_enviada', 'pagado'].includes(f.pago_estado)).length,
    pagaron: fs.filter((f) => f.pago_estado === 'pagado').length,
  });
  return { total: cuenta(filas), a_mano: cuenta(filas.filter((f) => f.manual)), plantilla: cuenta(filas.filter((f) => !f.manual)),
    hoy: cuenta(filas.filter((f) => new Date(f.enviado) >= hoyIni)), filas };
}

/* ---------------- Tandas de la plantilla (apagadas) ---------------- */

export const TANDAS_DEF = { encendido: false, tamano: 10, cada_horas: 2, tope_dia: 30, ultima: null };

/**
 * Una pasada: si están encendidas, Meta ya aprobó la plantilla, no queda nada en la fila y ya pasó el intervalo, deja la
 * siguiente tanda (las mejores aprobadas por la IA) en la fila de salida; pasadaWhatsapp las manda de 9 a 21 h.
 */
export async function pasadaTandas({ ahora = new Date() } = {}) {
  const t = { ...TANDAS_DEF, ...(await ajuste('tandas', {})) };
  if (!t.encendido) return { apagado: true };
  const { whatsappActivo } = await import('./whatsapp.js');
  if (!whatsappActivo()) return { esperando: 'plantilla de Meta' };
  const hora = new Date(ahora.getTime() - MERIDA_MS).getUTCHours();
  if (hora < 10 || hora >= 18) return { esperando: 'horario (10 a 18 h)' };
  if (t.ultima && ahora - new Date(t.ultima) < Number(t.cada_horas) * 3600e3) return { esperando: 'intervalo' };
  const pend = (await pdb.q(`SELECT count(*)::int n FROM prospeccion.envios WHERE canal='whatsapp' AND estado='pendiente'`)).rows[0].n;
  if (pend) return { esperando: `${pend} en la fila` };
  const hoy = (await pdb.q(`SELECT count(*)::int n FROM prospeccion.envios WHERE canal='whatsapp' AND detalle->>'tanda' IS NOT NULL
    AND creado >= date_trunc('day', now() AT TIME ZONE 'America/Merida') AT TIME ZONE 'America/Merida'`)).rows[0].n;
  const cupo = Math.min(Number(t.tamano), Number(t.tope_dia) - hoy);
  if (cupo <= 0) return { esperando: 'tope del día' };
  const { textoWhatsApp, nombreOperadora, CORREO_OPERADORA, ligaWhatsApp, conMes } = await import('./operadora.js');
  const correo = CORREO_OPERADORA(), operadora = nombreOperadora(correo);
  const ns = await mejores(cupo, { soloAprobadas: true });
  const tanda = ahora.toISOString();
  for (const n of ns) {
    // Una sola liga al negocio: su editor, abierto en la primera que ve (Sebastián, 17-dic-2026).
    const oc = await ocultasConRevision(n);
    const nv = oc ? { ...n, ocultas: oc } : n;
    const liga = ligaWhatsApp(nv);
    const texto = textoWhatsApp(await conMes(nv), operadora, liga, { porPlantilla: true });
    const r = await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'pendiente',$3)
      ON CONFLICT (negocio_id, canal, paso) DO NOTHING RETURNING id`,
      [n.id, celular(n), JSON.stringify({ texto, variables: { negocio: n.nombre, operadora, liga }, operadora: correo, tanda })]);
    if (r.rows.length) {
      await pdb.actualizar(n.id, { ...(oc ? { ocultas: oc } : {}), wa_texto: texto, operadora: n.operadora || correo, revision_estado: 'whatsapp_pendiente' });
    }
  }
  await ponerAjuste('tandas', { ...t, ultima: tanda });
  return { en_fila: ns.length };
}

/* ---------------- Página ---------------- */

const CSS = `*{box-sizing:border-box;margin:0}body{background:#F6F1E8;color:#2A2420;font-family:system-ui,-apple-system,sans-serif;line-height:1.45}
.w{max-width:760px;margin:0 auto;padding:18px 14px 60px}.arriba{display:flex;justify-content:flex-end;margin-bottom:8px}.salir button{min-height:40px;padding:8px 16px;border-radius:999px;font:600 14px system-ui,-apple-system,sans-serif;background:#fff;color:#2A2420;border:1px solid #DDD2C2;cursor:pointer}.salir button:hover,.salir button:focus-visible{border-color:#9B2C2C;color:#9B2C2C}h1{font-size:26px;line-height:1.15}h2{font-size:19px;margin:26px 0 10px}.mut{color:#6B5E52;font-size:14px}
.card{background:#fff;border:1px solid #E5DACB;border-radius:16px;padding:14px;margin-top:12px}.top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border-radius:999px;font-weight:700;text-decoration:none;border:0;cursor:pointer;font-size:15px}
.wa{background:#1F7A4D;color:#fff}.sec{background:#fff;color:#2A2420;border:1px solid #DDD2C2}.acc{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.acc .btn{flex:1 1 150px}
pre{white-space:pre-wrap;font:inherit;font-size:14px;background:#FBF8F3;border-radius:12px;padding:10px;margin-top:10px;max-height:9.5em;overflow:auto}
.n{font-weight:800;color:#6B5E52;margin-right:6px}.chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.chip{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:#EFE7DA}.si{background:#1F7A4D;color:#fff}
.kpi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.kpi div{background:#fff;border:1px solid #E5DACB;border-radius:14px;padding:10px;text-align:center}.kpi b{display:block;font-size:24px}
.nota{background:#FFF4E5;border-radius:12px;padding:10px 12px;margin-top:12px;font-size:14px}input,select{font:inherit;padding:8px;border-radius:10px;border:1px solid #DDD2C2;max-width:120px}
form.in{display:inline}label{font-size:14px}`;

const hora = (d) => (d ? new Date(d).toLocaleString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export function paginaArranque({ lista, emb, quien, general, tandas, plantilla, base = '', carrusel = false, aviso = '' }) {
  const q = `?firma=${encodeURIComponent(quien)}`;
  const t = emb.total;
  const kpis = [['Enviadas', t.enviadas], ['Abrieron', t.abrieron], ['Respondieron', t.respondieron], ['Eligieron', t.eligieron], ['Liga de pago', t.liga_de_pago], ['Pagaron', t.pagaron]]
    .map(([k, v]) => `<div><b>${v}</b><span class="mut">${k}</span></div>`).join('');
  const tarjeta = (n, i) => {
    const texto = mensajeManual(n, { quien });
    return `<article class="card"><div class="top"><div><span class="n">${i + 1}</span><b>${esc(n.nombre)}</b><div class="mut">${esc(n.tipo || n.giro || '')} · ${n.rating ? `${n.rating} ⭐ · ` : ''}${Number(n.resenas || 0).toLocaleString('es-MX')} reseñas · +${celular(n)}</div></div><span class="chip">${n.puntaje}</span></div>
<pre>${esc(texto)}</pre><div class="acc">${carrusel
    // Con la plantilla de carrusel aprobada y el interruptor 'carrusel' encendido, el envío sale directo por YCloud (carrusel.js).
    ? `<form class="in" method="post" action="${base}/arranque/carrusel/${n.folio}${q}"><button class="btn wa">Enviar por WhatsApp</button></form>`
    : `<a class="btn wa" href="${base}/arranque/enviar/${n.folio}${q}">Abrir WhatsApp y marcar enviado</a>`}<a class="btn sec" href="${esc(ligaDe(n))}?eq=1" target="_blank" rel="noopener">Ver propuesta</a></div></article>`;
  };
  // Primera tanda (10) y las siguientes, para ir de 10 en 10.
  const tarjetas = lista.length ? `<h3 style="margin-top:14px">Primera tanda (${Math.min(10, lista.length)})</h3>${lista.slice(0, 10).map(tarjeta).join('')}`
    + (lista.length > 10 ? `<h3 style="margin-top:22px">Siguientes (${lista.length - 10})</h3>${lista.slice(10).map((n, i) => tarjeta(n, i + 10)).join('')}` : '') : '';
  const enviados = emb.filas.filter((f) => f.manual).sort((a, b) => new Date(b.enviado) - new Date(a.enviado)).map((f) => {
    const ch = (ok, txt) => `<span class="chip ${ok ? 'si' : ''}">${txt}${ok ? ' ✓' : ''}</span>`;
    return `<div class="card"><b>${esc(f.nombre)}</b><div class="mut">Enviado ${hora(f.enviado)} · +${esc(f.destino)}</div>
<div class="chips">${ch(f.abrio, 'Abrió')}${ch(f.respondio, 'Respondió')}${ch(f.eligio, 'Eligió')}${ch(['liga_enviada', 'pagado'].includes(f.pago_estado), 'Liga de pago')}${ch(f.pago_estado === 'pagado', 'Pagó')}</div>
<div class="acc">${f.respondio ? '' : `<form class="in" method="post" action="${base}/arranque/respondio/${f.folio}"><button class="btn sec">Contestó (a otro número)</button></form><form class="in" method="post" action="${base}/arranque/deshacer/${f.folio}"><button class="btn sec">No lo mandé, deshacer</button></form>`}</div></div>`;
  }).join('');
  const tandasHtml = general ? `<h2>Envíos por tandas con la plantilla de Meta</h2><div class="card">
<p class="mut">Plantilla: ${esc(plantilla || 'sin dato')}. ${tandas.encendido ? '<b>Encendidos.</b>' : '<b>Apagados.</b> No sale nada hasta que los enciendas.'} Mandan solo propuestas aprobadas por la revisión automática, de 10 a 18 h.${tandas.ultima ? ` Última tanda: ${hora(tandas.ultima)}.` : ''}</p>
<form method="post" action="${base}/arranque/tandas" style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;align-items:end">
<label>Por tanda<br><input name="tamano" type="number" min="1" max="50" value="${tandas.tamano}"></label><label>Cada (horas)<br><input name="cada_horas" type="number" min="1" max="24" value="${tandas.cada_horas}"></label><label>Máximo al día<br><input name="tope_dia" type="number" min="1" max="200" value="${tandas.tope_dia}"></label>
<button class="btn ${tandas.encendido ? 'sec' : 'wa'}" name="encendido" value="${tandas.encendido ? '0' : '1'}">${tandas.encendido ? 'Apagar tandas' : 'Encender tandas'}</button><button class="btn sec" name="encendido" value="${tandas.encendido ? '1' : '0'}">Guardar números</button></form></div>` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Arranque de ventas</title><style>${CSS}</style></head><body><div class="w">
<div class="arriba">${botonSalir({ clase: 'salir' })}</div><h1>Arranque de ventas de páginas</h1><p class="mut" style="margin-top:6px">Los ${lista.length} prospectos más prometedores, con su mensaje listo. ${carrusel ? 'Cada botón manda por WhatsApp, desde el número de Intiviso, el carrusel con los 3 diseños mejor calificados y el botón para ver 3 más.' : 'Cada botón abre WhatsApp con el mensaje escrito: solo toca enviar.'}</p>${aviso ? `<div class="nota">${esc(aviso)}</div>` : ''}
<div class="nota">Todas pasaron la revisión automática. Mándalos desde el WhatsApp Business de Intiviso (${numeroIntiviso()}): así Ari contesta y las respuestas se miden solas. Ve de 10 en 10 y espera a ver respuestas antes de seguir. La página va de regalo; Ari les cobra solo las publicaciones (${peso(PRECIO_PUBLICACION)} cada una por red).</div>
<form method="get" style="margin-top:12px" class="mut"><label>Firmar como <input name="firma" value="${esc(quien)}"></label> <button class="btn sec" style="min-height:36px;padding:6px 12px">Cambiar</button></form>
<h2>Embudo</h2><div class="kpi">${kpis}</div><p class="mut" style="margin-top:6px">A mano: ${emb.a_mano.enviadas} enviadas · ${emb.a_mano.abrieron} abrieron · ${emb.a_mano.respondieron} respondieron · ${emb.a_mano.pagaron} pagaron. Hoy: ${emb.hoy.enviadas} enviadas.</p>
<h2>Por escribirles</h2>${tarjetas || '<p class="mut">No hay prospectos listos.</p>'}
${enviados ? `<h2>Ya enviados a mano</h2>${enviados}` : ''}${tandasHtml}</div></body></html>`;
}

/**
 * Resumen de la primera tanda para revisarla a mano antes de mandar nada (Sebastián, 14-dic-2026): nombre, giro, cuántas
 * pasaron, qué números se esconderían al mandar y la liga que recibiría el negocio. No manda ni cambia nada.
 */
export async function resumenPrimeraTanda(tam = 10) {
  const { revisionVigente } = await import('./revision_auto.js');
  const lista = (await mejores(30)).slice(0, tam);
  const out = [];
  for (const [i, n] of lista.entries()) {
    const rev = await revisionVigente(n).catch(() => null);
    const esconder = new Set([...ocultas(n), ...((rev?.ocultar) || []).map(Number)]);
    const nums = (n.opciones || []).map((o, k) => Number(o?.numero ?? k + 1));
    out.push({ orden: i + 1, folio: n.folio, nombre: n.nombre, giro: n.tipo || n.giro || '', buenas: rev?.buenas ?? null,
      total: rev?.total ?? nums.length, se_ven: nums.filter((x) => !esconder.has(x)), se_esconden: nums.filter((x) => esconder.has(x)), liga: ligaDe(n) });
  }
  return out;
}
