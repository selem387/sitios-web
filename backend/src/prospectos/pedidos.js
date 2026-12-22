// Registro de los pedidos de la operadora (12-dic-2026, decisión de Sebastián; Claude Doc "Circuito de mejora: pedidos
// de Jessica → generador y revisión"). Cada cambio que la operadora (hoy Jessica, de Intiviso) pide sobre una propuesta
// queda en prospeccion.pedidos_operadora con el sitio (folio), la plantilla (letra) y el giro, para después separar
// lo que es un detalle de ese negocio de lo que hay que arreglar en el generador y en la revisión automática.
// Entra por dos canales: el chat de websites.timewins.ai (herramienta editar_propuesta) y el bot de Telegram de
// revisión (mensajes que no contestan un aviso). Registrar nunca tumba el flujo: si falla, solo se anota en el log.
import * as pdb from './db.js';
import { porLetra } from '../generador/opciones/registro.js';

const corto = (s, n) => (s == null ? null : String(s).slice(0, n));

let listo = false;
export async function migrarPedidos({ q = pdb.q } = {}) {
  if (listo) return;
  await q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.pedidos_operadora (
    id serial PRIMARY KEY,
    creado timestamptz NOT NULL DEFAULT now(),
    operadora text,
    canal text NOT NULL,
    negocio_id int,
    folio text,
    negocio text,
    giro text,
    tipo_google text,
    arquetipo text,
    subtipo text,
    numero int,
    letra text,
    plantilla text,
    plantilla_modelo text,
    liga text,
    pedido text NOT NULL,
    resultado text NOT NULL,
    resumen text,
    ediciones jsonb,
    categoria text,
    clasificacion text,
    estado text NOT NULL DEFAULT 'nuevo',
    arreglo text,
    regla text,
    nota text)`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_letra ON prospeccion.pedidos_operadora (letra)`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_folio ON prospeccion.pedidos_operadora (folio)`);
  // 17-dic-2026: cada pedido le llega a Sebastián con una sugerencia y él decide si va al generador o se queda en el sitio.
  await q(`ALTER TABLE prospeccion.pedidos_operadora ADD COLUMN IF NOT EXISTS sugerencia text, ADD COLUMN IF NOT EXISTS motivo_sugerencia text,
    ADD COLUMN IF NOT EXISTS decision text, ADD COLUMN IF NOT EXISTS decidido timestamptz, ADD COLUMN IF NOT EXISTS avisado timestamptz`);
  await q(`CREATE INDEX IF NOT EXISTS pedidos_operadora_giro ON prospeccion.pedidos_operadora (giro, creado)`);
  listo = true;
}

/**
 * Fila de un pedido. `n` es el negocio (prospeccion.negocios), `brief` el de su entrevista (arquetipo y subtipo con
 * que se generó), `numero` la propuesta (1…) y `r` lo que devolvió la edición ({ok, resumen, cambios} o {ok:false, motivo}).
 */
export function filaPedido({ canal, operadora = null, n = null, brief = null, numero = null, pedido, r = null, dominio = null }) {
  const i = Number(numero) >= 1 ? Number(numero) : null;
  const op = i && n?.opciones?.[i - 1] ? n.opciones[i - 1] : null;
  const letra = op?.letra || null;
  const resultado = !r ? 'sin_editar' : r.ok ? 'aplicado' : 'no_aplicado';
  return {
    operadora: corto(operadora, 200),
    canal,
    negocio_id: n?.id ?? null,
    folio: n?.folio ?? null,
    negocio: corto(n?.nombre, 300),
    giro: corto(n?.giro, 100),
    tipo_google: corto(n?.tipo, 200),
    arquetipo: corto(brief?.negocio?.arquetipo, 100),
    subtipo: corto(brief?.negocio?.subtipo_resuelto || brief?.negocio?.subtipo, 100),
    numero: i,
    letra,
    plantilla: corto(op?.nombre, 200),
    plantilla_modelo: letra ? corto(porLetra(letra)?.modelo, 300) : null,
    liga: n?.folio && i && dominio ? `https://${dominio}/p/${n.folio}/${i}` : null,
    pedido: corto(pedido, 4000) || '',
    resultado,
    resumen: corto(r?.ok ? r.resumen : r?.motivo, 1000),
    ediciones: r?.ok && Array.isArray(r.cambios) ? r.cambios.map((e) => ({ buscar: corto(e.buscar, 4000), reemplazar: corto(e.reemplazar, 4000) })) : null,
  };
}

const COLUMNAS = ['operadora', 'canal', 'negocio_id', 'folio', 'negocio', 'giro', 'tipo_google', 'arquetipo', 'subtipo', 'numero', 'letra', 'plantilla', 'plantilla_modelo', 'liga', 'pedido', 'resultado', 'resumen', 'ediciones'];

// ---------------- sugerencia: ¿generador o solo este sitio? ----------------
// Regla (17-dic-2026; Sebastián la aprobó y decide él cada caso): si la operadora pidió lo mismo en otro sitio del mismo
// giro, va al generador porque les sirve a todos; si es de un solo cliente (un color, una foto), se queda en ese sitio.
const VACIAS = new Set(('a al algo como con de del el en es esa ese eso esta este esto la las le les lo los mas más me mi muy no o otra otro para pero ' +
  'pon poner por que qué quita quitar se sea si sin solo su sus te todo todos un una uno unos y ya hay favor porfa porfavor cambia cambiar cambiale ' +
  'hazlo haz hacer mejor propuesta opcion pagina sitio').split(' '));
const sinAcentos = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** Palabras con contenido de un pedido (sin acentos ni palabras vacías; plural y singular cuentan igual). */
export function palabrasDe(texto) {
  return new Set(sinAcentos(texto).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !VACIAS.has(w) && !/^\d+$/.test(w)).map((w) => w.replace(/s$/, '').replace(/e$/, '')));
}
const parecido = (a, b) => {
  const A = palabrasDe(a), B = palabrasDe(b);
  const comunes = [...A].filter((w) => B.has(w)).length;
  return comunes >= 2 ? comunes / Math.min(A.size, B.size) : 0;
};

/** Pedidos previos del mismo giro, en OTROS sitios, que piden lo mismo. `previos` trae {folio, negocio, giro, pedido}. */
export function parecidosEn(fila, previos = []) {
  if (!fila?.giro) return [];
  return previos.filter((p) => p.giro === fila.giro && p.folio && p.folio !== fila.folio && parecido(fila.pedido, p.pedido) >= 0.5);
}

/** → {sugerencia: 'generador'|'sitio', motivo} */
export function sugerir(fila, previos = []) {
  const sitios = [...new Map(parecidosEn(fila, previos).map((p) => [p.folio, p.negocio || p.folio])).values()];
  if (sitios.length) {
    return { sugerencia: 'generador', motivo: `ya lo pidió en ${sitios.length === 1 ? 'otro sitio' : `${sitios.length} sitios más`} de ${fila.giro} (${sitios.slice(0, 3).join(', ')}${sitios.length > 3 ? '…' : ''}) y les serviría a todos` };
  }
  return { sugerencia: 'sitio', motivo: fila?.giro ? `es el primer pedido así en ${fila.giro} y parece un ajuste de este cliente` : 'no sé de qué negocio es y parece un ajuste de un solo sitio' };
}

const RESULTADO = { aplicado: 'ya quedó aplicado en ese sitio', no_aplicado: 'no se pudo aplicar', sin_editar: 'llegó por Telegram, sin editar' };
const DECISION = { generador: 'Al generador', sitio: 'Solo este sitio' };
const nombreDe = (operadora) => {
  const o = String(operadora || '');
  if (o.startsWith('telegram:')) return o.slice(9);
  let mapa = { 'intiviso.lab@gmail.com': 'Yesica' };
  try { mapa = { ...mapa, ...JSON.parse(process.env.PROSPECCION_OPERADORAS || '{}') }; } catch {}
  const n = mapa[o.toLowerCase()] || 'la operadora';
  return /^jessica$/i.test(n) ? 'Yesica' : n;
};

/** Texto del aviso a Sebastián (su Telegram interno, @websites_timewins_bot). */
export function textoAviso(fila, id, { sugerencia, motivo }) {
  const plantilla = fila.letra ? `${fila.plantilla || 'sin nombre'} (${fila.letra})${fila.numero ? `, propuesta ${fila.numero}` : ''}` : 'no se sabe';
  return [
    `Pedido #${id} de ${nombreDe(fila.operadora)}`,
    `Sitio: ${fila.negocio || 'no se sabe cuál'}${fila.folio ? ` (${fila.folio})` : ''}`,
    `Giro: ${fila.giro || 'no se sabe'}`,
    `Plantilla: ${plantilla}`,
    `Pidió: "${String(fila.pedido || '').slice(0, 600)}"`,
    `Resultado: ${RESULTADO[fila.resultado] || fila.resultado}${fila.resultado === 'no_aplicado' && fila.resumen ? ` (${String(fila.resumen).slice(0, 200)})` : ''}`,
    fila.liga ? `Liga: ${fila.liga}` : null,
    '',
    `Sugiero: ${DECISION[sugerencia]}, porque ${motivo}.`,
  ].filter((x) => x !== null).join('\n');
}

const tgActivo = () => Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
async function tgEnviar(cuerpo) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, ...cuerpo }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram: ${j.description || r.status}`);
  return j.result;
}
export const avisoActivo = tgActivo;
/** Manda el aviso con los dos botones. Devuelve true si salió. */
export async function avisarPedido(fila, id, sug, { enviar = tgEnviar, activo = tgActivo } = {}) {
  if (!activo()) return false;
  await enviar({ text: textoAviso(fila, id, sug).slice(0, 4000), link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: 'Al generador', callback_data: `ped:gen:${id}` }, { text: 'Solo este sitio', callback_data: `ped:sitio:${id}` }]] } });
  return true;
}

/** Guarda la decisión de Sebastián (puede cambiarla después). → {id, decision, negocio, giro} o null. */
export async function decidirPedido(id, decision, { q = pdb.q } = {}) {
  if (!['generador', 'sitio'].includes(decision)) return null;
  await migrarPedidos({ q });
  const r = await q(`UPDATE prospeccion.pedidos_operadora SET decision=$2, decidido=now() WHERE id=$1 RETURNING id, decision, negocio, giro`, [Number(id), decision]);
  return r.rows?.[0] || null;
}

/** Botón del aviso ("ped:gen:12" / "ped:sitio:12") → texto de confirmación, o null si el botón no es de pedidos. */
export async function atenderBotonPedido(data, { q = pdb.q } = {}) {
  const m = /^ped:(gen|sitio):(\d+)$/.exec(String(data || ''));
  if (!m) return null;
  const r = await decidirPedido(Number(m[2]), m[1] === 'gen' ? 'generador' : 'sitio', { q });
  if (!r) return `No encontré el pedido #${m[2]}.`;
  return r.decision === 'generador' ? `Guardado: el pedido #${r.id} va al generador${r.giro ? ` (${r.giro})` : ''}.` : `Guardado: el pedido #${r.id} se queda solo en ${r.negocio || 'ese sitio'}.`;
}

/** Guarda la fila y la sugerencia, y avisa a Sebastián. Devuelve el id o null; nunca lanza (no debe frenar a la operadora). */
export async function registrarPedido(fila, { q = pdb.q, avisar = avisarPedido } = {}) {
  try {
    if (q === pdb.q && !pdb.activo()) return null;
    await migrarPedidos({ q });
    const vals = COLUMNAS.map((k) => (k === 'ediciones' && fila[k] != null ? JSON.stringify(fila[k]) : fila[k] ?? null));
    const r = await q(`INSERT INTO prospeccion.pedidos_operadora (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, k) => `$${k + 1}`).join(', ')}) RETURNING id`, vals);
    const id = r.rows?.[0]?.id ?? null;
    if (id == null) return null;
    const previos = fila.giro
      ? (await q(`SELECT folio, negocio, giro, pedido FROM prospeccion.pedidos_operadora WHERE giro=$1 AND id<>$2 AND canal<>'prueba' AND creado > now() - interval '120 days' ORDER BY creado DESC LIMIT 500`, [fila.giro, id])).rows || []
      : [];
    const sug = sugerir(fila, previos);
    await q(`UPDATE prospeccion.pedidos_operadora SET sugerencia=$2, motivo_sugerencia=$3 WHERE id=$1`, [id, sug.sugerencia, sug.motivo]);
    // El aviso no se espera: Telegram puede tardar y la operadora no debe notarlo.
    Promise.resolve().then(() => avisar(fila, id, sug))
      .then((ok) => (ok ? q(`UPDATE prospeccion.pedidos_operadora SET avisado=now() WHERE id=$1`, [id]) : null))
      .catch((err) => console.error('[pedidos] aviso', err.message));
    return id;
  } catch (err) {
    console.error('[pedidos] registrar', err.message);
    return null;
  }
}

/** Folio y número de propuesta mencionados en un texto libre ("ab12cd propuesta 3 …", "la 2 de ab12cd"). */
export function referenciasDe(texto) {
  const t = String(texto || '').toLowerCase();
  const folios = [...new Set(t.match(/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{5,8}\b/g) || [])];
  const num = t.match(/\b(?:propuesta|opci[oó]n|la|el|#)\s*(\d)\b/);
  return { folios, numero: num ? Number(num[1]) : null };
}

/**
 * Pedido que llega por Telegram (texto que no contesta un aviso). Liga el negocio por el folio que mencione; si no
 * menciona ninguno y solo hay un prospecto en revisión, ese. Se registra sin editar nada.
 */
export async function registrarPedidoTelegram({ texto, operadora = null, dominio = null }, { q = pdb.q } = {}) {
  try {
    if (q === pdb.q && !pdb.activo()) return null;
    const { folios, numero } = referenciasDe(texto);
    let n = null;
    if (folios.length) n = (await q(`SELECT * FROM prospeccion.negocios WHERE folio = ANY($1::text[]) LIMIT 1`, [folios])).rows[0] || null;
    if (!n) {
      const abiertos = (await q(`SELECT * FROM prospeccion.negocios WHERE revision_estado = 'en_revision' ORDER BY revision_correo DESC LIMIT 2`)).rows;
      if (abiertos.length === 1) n = abiertos[0];
    }
    return registrarPedido(filaPedido({ canal: 'telegram', operadora, n, numero, pedido: texto, dominio }), { q });
  } catch (err) {
    console.error('[pedidos] telegram', err.message);
    return null;
  }
}

/** Comprobación en vivo: inserta una fila de prueba dentro de una transacción y la deshace. No deja nada guardado. */
export async function comprobar() {
  if (!pdb.activo()) return { ok: false, motivo: 'sin base de prospección' };
  const c = await pdb.cliente();
  try {
    await migrarPedidos({ q: (s, p) => c.query(s, p) });
    await c.query('BEGIN');
    const fila = filaPedido({ canal: 'prueba', n: { id: null, folio: 'prueba1', nombre: 'Prueba', giro: 'restaurante', tipo: 'Restaurante', opciones: [{ letra: 'AG', nombre: 'Estrellas' }] }, brief: { negocio: { arquetipo: 'restaurante', subtipo: 'restaurante' } }, numero: 1, pedido: 'prueba de registro', r: { ok: true, resumen: 'prueba', cambios: [{ buscar: 'a', reemplazar: 'b' }] } });
    const r = await c.query(`INSERT INTO prospeccion.pedidos_operadora (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, k) => `$${k + 1}`).join(', ')}) RETURNING folio, letra, giro, plantilla_modelo`, COLUMNAS.map((k) => (k === 'ediciones' ? JSON.stringify(fila[k]) : fila[k] ?? null)));
    // Recorrido completo (17-dic-2026): dos pedidos iguales en sitios distintos del mismo giro → el segundo sugiere
    // generador; la decisión de Sebastián queda guardada. Sin aviso real (avisar falso) y todo se deshace al final.
    const qc = (s, p) => c.query(s, p);
    const sin = async () => false;
    const otro = { ...fila, canal: 'chat', folio: 'prueba2', negocio: 'Prueba 2', pedido: 'el logo del encabezado más grande' };
    await registrarPedido({ ...fila, canal: 'chat', pedido: 'logo del encabezado más grande, se ve chico' }, { q: qc, avisar: sin });
    const id2 = await registrarPedido(otro, { q: qc, avisar: sin });
    const decidido = await atenderBotonPedido(`ped:gen:${id2}`, { q: qc });
    const v = (await c.query(`SELECT sugerencia, decision FROM prospeccion.pedidos_operadora WHERE id=$1`, [id2])).rows[0] || {};
    const reales = (await c.query(`SELECT count(*)::int AS total, count(avisado)::int AS avisados, count(decision)::int AS decididos FROM prospeccion.pedidos_operadora WHERE canal<>'prueba' AND folio NOT LIKE 'prueba%'`)).rows[0];
    await c.query('ROLLBACK');
    const g = r.rows[0] || {};
    const okReg = g.folio === 'prueba1' && g.letra === 'AG' && g.giro === 'restaurante';
    const okDec = v.sugerencia === 'generador' && v.decision === 'generador' && /generador/.test(decidido || '');
    return { ok: okReg && okDec, guardaria: { folio: g.folio, letra: g.letra, giro: g.giro, plantilla_modelo: Boolean(g.plantilla_modelo) },
      decision: { sugerencia: v.sugerencia || null, decision: v.decision || null }, aviso_telegram: avisoActivo(), pedidos: reales };
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    console.error('[pedidos] comprobar', err.message);
    return { ok: false, motivo: 'falló la escritura de prueba' };
  } finally {
    c.release();
  }
}

/** Últimos pedidos, para la revisión semanal (más nuevos primero). */
export async function listarPedidos({ dias = 14, limite = 200 } = {}, { q = pdb.q } = {}) {
  await migrarPedidos({ q });
  const d = Math.min(Math.max(Number(dias) || 14, 1), 365);
  const l = Math.min(Math.max(Number(limite) || 200, 1), 1000);
  return (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE creado > now() - ($1 || ' days')::interval ORDER BY creado DESC LIMIT $2`, [String(d), l])).rows;
}
