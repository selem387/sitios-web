// Memoria de señales: qué empresa ya se avisó, para no repetirla. Vive en la base de prospección (prospeccion.senales).
import * as pdb from '../prospectos/db.js';

let listo = false;
export async function migrar() {
  if (listo || !pdb.activo()) return;
  await pdb.q(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.senales (id serial PRIMARY KEY, tipo text NOT NULL, clave text NOT NULL, empresa text NOT NULL,
    datos jsonb NOT NULL DEFAULT '{}', ghl_contacto text, avisado timestamptz, creado timestamptz NOT NULL DEFAULT now(), UNIQUE (tipo, clave))`);
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now())`);
  listo = true;
}

/** De las claves dadas, las que ya están guardadas para ese tipo. */
export async function yaVistas(tipo, claves) {
  await migrar();
  if (!claves.length) return new Set();
  return new Set((await pdb.q(`SELECT clave FROM prospeccion.senales WHERE tipo=$1 AND clave = ANY($2)`, [tipo, claves])).rows.map((r) => r.clave));
}

export async function guardar(tipo, { clave, empresa, datos = {}, ghl_contacto = null, avisado = false }) {
  await migrar();
  await pdb.q(`INSERT INTO prospeccion.senales (tipo, clave, empresa, datos, ghl_contacto, avisado) VALUES ($1,$2,$3,$4,$5, CASE WHEN $6 THEN now() END)
    ON CONFLICT (tipo, clave) DO UPDATE SET datos=EXCLUDED.datos, ghl_contacto=coalesce(EXCLUDED.ghl_contacto, prospeccion.senales.ghl_contacto),
    avisado=coalesce(prospeccion.senales.avisado, EXCLUDED.avisado)`, [tipo, clave, empresa, JSON.stringify(datos), ghl_contacto, avisado]);
}

export async function leerAjuste(clave, defecto = null) {
  await migrar();
  const r = (await pdb.q(`SELECT valor FROM prospeccion.config WHERE clave=$1`, [clave])).rows[0];
  if (!r) return defecto;
  try { return JSON.parse(r.valor); } catch { return r.valor; }
}
export async function ponerAjuste(clave, valor) {
  await migrar();
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()`, [clave, JSON.stringify(valor)]);
}

export async function conteo(tipo) {
  await migrar();
  return (await pdb.q(`SELECT count(*)::int empresas, count(*) FILTER (WHERE avisado IS NOT NULL)::int avisadas, count(*) FILTER (WHERE ghl_contacto IS NOT NULL)::int en_ghl,
    max(creado) ultima FROM prospeccion.senales WHERE tipo=$1`, [tipo])).rows[0];
}
