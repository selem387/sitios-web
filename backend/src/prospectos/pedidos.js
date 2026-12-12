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

/** Guarda la fila. Devuelve el id o null; nunca lanza (el registro no debe frenar a la operadora). */
export async function registrarPedido(fila, { q = pdb.q } = {}) {
  try {
    if (q === pdb.q && !pdb.activo()) return null;
    await migrarPedidos({ q });
    const vals = COLUMNAS.map((k) => (k === 'ediciones' && fila[k] != null ? JSON.stringify(fila[k]) : fila[k] ?? null));
    const r = await q(`INSERT INTO prospeccion.pedidos_operadora (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map((_, k) => `$${k + 1}`).join(', ')}) RETURNING id`, vals);
    return r.rows?.[0]?.id ?? null;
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
    await c.query('ROLLBACK');
    const g = r.rows[0] || {};
    return { ok: g.folio === 'prueba1' && g.letra === 'AG' && g.giro === 'restaurante', guardaria: { folio: g.folio, letra: g.letra, giro: g.giro, plantilla_modelo: Boolean(g.plantilla_modelo) } };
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
