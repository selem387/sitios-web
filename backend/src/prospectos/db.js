// Base de prospección (proyecto Easypanel prospeccion-activa, servicio pg, esquema "prospeccion").
// Ahí viven los negocios encontrados en Google Maps, su enriquecimiento (redes, correo) y los gastos.
// Este módulo solo agrega lo que necesita el constructor: accesos, clics, envíos y la liga con la entrevista.
import pg from 'pg';
import { anotarPago } from '../medidor.js';

let pool = null;
export const activo = () => Boolean(process.env.PROSPECCION_DATABASE_URL);
const p = () => (pool ||= new pg.Pool({ connectionString: process.env.PROSPECCION_DATABASE_URL, max: 4 }));
export const q = (sql, params = []) => p().query(sql, params);
/** Conexión propia (para transacciones). Hay que liberarla con release(). */
export const cliente = () => p().connect();

let listo = false;
export async function migrar() {
  if (listo || !activo()) return;
  await q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS entrevista_id uuid`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS token text`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS opciones jsonb`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS error text`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS baja boolean NOT NULL DEFAULT false`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS dominio_envio text`);
  // Revisión de Blanca antes de escribirle al negocio: aviso por correo y aprobación.
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS revision_avisada timestamptz`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS aprobado_en timestamptz`);
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS aprobado_por text`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.accesos (id serial PRIMARY KEY, token_hash text UNIQUE NOT NULL, nombre text NOT NULL,
    rol text NOT NULL CHECK (rol IN ('admin','atencion')), activo boolean NOT NULL DEFAULT true, creado timestamptz NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.clics (id serial PRIMARY KEY, negocio_id int NOT NULL, tipo text NOT NULL, opcion int,
    ip text, agente text, creado timestamptz NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.envios (id serial PRIMARY KEY, negocio_id int NOT NULL, canal text NOT NULL, paso int NOT NULL,
    dominio text, destino text, estado text NOT NULL, detalle jsonb NOT NULL DEFAULT '{}', creado timestamptz NOT NULL DEFAULT now(),
    UNIQUE (negocio_id, canal, paso))`);
  // Liga única por envío (22-dic-2026, ligas.js): cada mensaje a un negocio lleva su código; el clic guarda con cuál entró.
  await q(`CREATE TABLE IF NOT EXISTS prospeccion.ligas (codigo text PRIMARY KEY, negocio_id int NOT NULL, canal text NOT NULL, paso int NOT NULL DEFAULT 0,
    creado timestamptz NOT NULL DEFAULT now())`);
  await q(`CREATE INDEX IF NOT EXISTS ligas_negocio ON prospeccion.ligas (negocio_id)`);
  await q(`ALTER TABLE prospeccion.clics ADD COLUMN IF NOT EXISTS codigo text`);
  // Escribió por el anuncio (anuncio.js): es una conversación que ya empezó. No entra a la lista de los operadores ni a los negocios
  // libres, para que nadie lo llame como si no nos conociera.
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS anuncio_en timestamptz`);
  // Cliente de una agencia (agencias/, 29-dic-2026): { id, nombre, wa, sitio, yucatan }. Lleva además anuncio_en, así que tampoco sale en la
  // lista de los operadores, ni entre los negocios libres, ni en ningún envío.
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS agencia jsonb`);
  listo = true;
}

export async function porFolio(folio) {
  if (!/^[a-z0-9]{4,12}$/.test(String(folio || ''))) return null;
  return (await q(`SELECT * FROM prospeccion.negocios WHERE folio=$1`, [folio])).rows[0] || null;
}
export async function porId(id) { return (await q(`SELECT * FROM prospeccion.negocios WHERE id=$1`, [id])).rows[0] || null; }
export async function actualizar(id, cambios) {
  const k = Object.keys(cambios);
  if (!k.length) return;
  const vals = k.map((x) => (cambios[x] && typeof cambios[x] === 'object' && !(cambios[x] instanceof Date) ? JSON.stringify(cambios[x]) : cambios[x]));
  await q(`UPDATE prospeccion.negocios SET ${k.map((x, i) => `${x}=$${i + 2}`).join(', ')}, actualizado=now() WHERE id=$1`, [id, ...vals]);
}
export const gasto = (proveedor, concepto, usd) => (anotarPago(usd), q(`INSERT INTO prospeccion.gastos (proveedor, concepto, usd) VALUES ($1,$2,$3)`, [proveedor, concepto, usd]).catch(() => {}));
/** Las agencias llevan su cuenta aparte (proveedor 'agencias'): lo suyo no le quita presupuesto a la búsqueda de negocios, ni al revés. */
export async function gastoMes({ agencias = false } = {}) {
  return Number((await q(`SELECT coalesce(sum(usd),0) s FROM prospeccion.gastos WHERE creado >= date_trunc('month', now()) AND (coalesce(proveedor,'') = 'agencias') = $1`, [agencias])).rows[0].s);
}
/** Condición SQL: no es cliente de una agencia (agencias/). t: el alias de prospeccion.negocios. */
export const SIN_AGENCIA = (t) => `coalesce(to_jsonb(${t})->>'agencia','') = ''`;
