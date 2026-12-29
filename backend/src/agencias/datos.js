// Agencias: quién entra, qué clientes son suyos y cómo van (29-dic-2026, Sebastián por voz: "un acceso para agencias").
// Regla que no se rompe: todo lo que se lee o se cambia de un cliente lleva el número de su agencia en la consulta (suCliente, cambiar). No hay
// ninguna función que busque un cliente solo por su clave. Si es de otra agencia, es como si no existiera.
import crypto from 'node:crypto';
import * as pdb from '../prospectos/db.js';

export const ESTADOS = ['buscando', 'elegir', 'completando', 'revisar', 'preparando', 'detenido', 'listo', 'aprobado', 'enviado'];
/** Búsquedas de cliente nuevo por agencia en un día: cada una cuesta unos centavos. */
export const ALTAS_DIA = 40, MAX_FOTOS = 20;
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const claveNueva = (n = 12) => Array.from(crypto.randomBytes(n), (b) => LETRAS[b % LETRAS.length]).join('');
export const correoOk = (t) => { const x = String(t || '').trim().toLowerCase(); return x.length <= 160 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/.test(x) ? x : ''; };
const q = async (s, p = []) => (await pdb.q(s, p)).rows, uno = async (s, p) => (await q(s, p))[0] || null;

let listo = null;
export function migrar() {
  listo ||= (async () => {
    await pdb.migrar();
    await q(`CREATE TABLE IF NOT EXISTS prospeccion.agencias (id serial PRIMARY KEY, clave text UNIQUE NOT NULL, nombre text NOT NULL,
      wa text, sitio text, maximo_dia int NOT NULL DEFAULT 5, altas int NOT NULL DEFAULT 0, altas_dia date, pedidos int NOT NULL DEFAULT 0, pedidos_dia date, activa boolean NOT NULL DEFAULT true, prueba boolean NOT NULL DEFAULT false, creado timestamptz NOT NULL DEFAULT now())`);
    await q(`CREATE TABLE IF NOT EXISTS prospeccion.agencia_personas (agencia_id int NOT NULL REFERENCES prospeccion.agencias(id), correo text NOT NULL, por text,
      creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (agencia_id, correo))`);
    await q(`CREATE TABLE IF NOT EXISTS prospeccion.agencia_clientes (id serial PRIMARY KEY, clave text UNIQUE NOT NULL, agencia_id int NOT NULL REFERENCES prospeccion.agencias(id),
      entrada text NOT NULL, tipo text, texto text, ciudad text, opciones jsonb NOT NULL DEFAULT '[]', lugar jsonb, datos jsonb NOT NULL DEFAULT '{}', fotos jsonb NOT NULL DEFAULT '[]',
      estado text NOT NULL DEFAULT 'buscando' CHECK (estado IN (${ESTADOS.map((x) => `'${x}'`).join(',')})), paso text, falta text, motivo text, avisos jsonb NOT NULL DEFAULT '[]',
      fallos int NOT NULL DEFAULT 0, repasos int NOT NULL DEFAULT 0, revision jsonb NOT NULL DEFAULT '{}', gasto jsonb NOT NULL DEFAULT '{}', negocio_id int UNIQUE,
      codigo text, creado_por text, pedido_en timestamptz, listo_en timestamptz, aprobado_en timestamptz, aprobado_por text, enviado_en timestamptz, enviado_por text, archivado_en timestamptz, tomado_por text, tomado_hasta timestamptz,
      creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
    await q('CREATE INDEX IF NOT EXISTS agencia_clientes_agencia ON prospeccion.agencia_clientes (agencia_id, creado DESC)');
    // La primera agencia, sin nadie adentro: quién entra lo decide Sebastián en /agencias. La de prueba es para ensayar sin tocar la real.
    await q(`INSERT INTO prospeccion.agencias (clave, nombre, sitio, prueba) VALUES ('intiviso','Intiviso','https://intiviso.com',false), ('prueba','Agencia de prueba','https://timewins.ai',true) ON CONFLICT (clave) DO NOTHING`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}

/* ---------------- Quién entra ---------------- */
export const esGeneral = (cuenta) => cuenta?.operador === 'general';
/** Las agencias a las que puede entrar esta cuenta. La general, a todas. */
export async function misAgencias(cuenta) {
  await migrar();
  if (esGeneral(cuenta)) return q('SELECT * FROM prospeccion.agencias WHERE activa ORDER BY prueba, nombre');
  const correo = correoOk(cuenta?.email);
  return correo ? q('SELECT a.* FROM prospeccion.agencias a JOIN prospeccion.agencia_personas p ON p.agencia_id=a.id WHERE a.activa AND p.correo=$1 ORDER BY a.nombre', [correo]) : [];
}
/** Esa agencia, solo si puede entrar. */
export const miAgencia = async (cuenta, clave) => (await misAgencias(cuenta)).find((a) => a.clave === clave) || null;

export const todas = async () => { await migrar(); return q(`SELECT a.*, coalesce((SELECT json_agg(p.correo ORDER BY p.creado, p.correo) FROM prospeccion.agencia_personas p WHERE p.agencia_id=a.id), '[]'::json) AS personas,
  (SELECT count(*)::int FROM prospeccion.agencia_clientes c WHERE c.agencia_id=a.id AND c.archivado_en IS NULL) AS clientes FROM prospeccion.agencias a WHERE a.activa ORDER BY a.prueba, a.nombre`); };
export async function crearAgencia({ nombre, wa, sitio }) {
  await migrar();
  const base = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'agencia';
  for (let i = 0; i < 20; i++) { const a = await uno('INSERT INTO prospeccion.agencias (clave, nombre, wa, sitio) VALUES ($1,$2,$3,$4) ON CONFLICT (clave) DO NOTHING RETURNING *', [i ? `${base}-${i + 1}` : base, nombre, wa || null, sitio || null]); if (a) return a; }
  throw new Error('no se pudo crear la agencia');
}
export async function guardarAgencia(clave, { nombre, wa, sitio, maximo_dia }) {
  const a = await uno('UPDATE prospeccion.agencias SET nombre=$2, wa=$3, sitio=$4, maximo_dia=$5 WHERE clave=$1 RETURNING *', [clave, nombre, wa || null, sitio || null, maximo_dia]);
  // Los clientes que ya tienen páginas llevan el nombre y el WhatsApp de su agencia: cambian con ella.
  if (a) await q(`UPDATE prospeccion.negocios SET agencia = agencia || $2::jsonb WHERE agencia->>'id' = $1::text`, [String(a.id), JSON.stringify({ nombre: a.nombre, wa: a.wa, sitio: a.sitio })]);
  return a;
}
export const ponerPersona = (clave, correo, por) => uno('INSERT INTO prospeccion.agencia_personas (agencia_id, correo, por) SELECT id, $2, $3 FROM prospeccion.agencias WHERE clave=$1 ON CONFLICT DO NOTHING RETURNING correo', [clave, correo, por]);
export const quitarPersona = (clave, correo) => uno('DELETE FROM prospeccion.agencia_personas p USING prospeccion.agencias a WHERE a.id=p.agencia_id AND a.clave=$1 AND p.correo=$2 RETURNING p.correo', [clave, correo]);

/* ---------------- Clientes ---------------- */
export const clientesDe = (a) => q(`SELECT c.id, c.clave, c.estado, c.paso, c.falta, c.texto, c.entrada, c.datos->>'nombre' AS nombre, c.datos->>'ciudad' AS ciudad, c.creado, c.listo_en, c.enviado_en, n.recorrido, n.opcion_elegida, n.pago_estado,
    (SELECT min(k.creado) FROM prospeccion.clics k WHERE k.negocio_id=c.negocio_id AND k.tipo='ver' AND k.codigo=c.codigo) AS abrio
  FROM prospeccion.agencia_clientes c LEFT JOIN (SELECT id, to_jsonb(x)->'recorrido' AS recorrido, to_jsonb(x)->>'opcion_elegida' AS opcion_elegida, to_jsonb(x)->>'pago_estado' AS pago_estado FROM prospeccion.negocios x WHERE x.agencia->>'id' = $1::text) n ON n.id=c.negocio_id
  WHERE c.agencia_id=$1::int AND c.archivado_en IS NULL ORDER BY c.creado DESC, c.id DESC LIMIT 500`, [String(a.id)]);
export const suCliente = async (a, clave) => (/^[a-z0-9]{12}$/.test(String(clave || '')) ? uno('SELECT * FROM prospeccion.agencia_clientes WHERE agencia_id=$1 AND clave=$2 AND archivado_en IS NULL', [a.id, clave]) : null);
const HOY = `(now() AT TIME ZONE 'America/Merida')::date`;
// Se cuenta y se aparta en la misma orden: mil toques a la vez no pasan del máximo.
const apartar = (que) => async (a, tope) => Boolean(await uno(`UPDATE prospeccion.agencias SET ${que} = CASE WHEN ${que}_dia = ${HOY} THEN ${que} + 1 ELSE 1 END, ${que}_dia = ${HOY} WHERE id=$1 AND $2 > CASE WHEN ${que}_dia = ${HOY} THEN ${que} ELSE 0 END RETURNING id`, [a.id, tope]));
/** ¿Cabe otro hoy? Si cabe, ya quedó contado. */
export const apartarAlta = apartar('altas'), apartarPedido = apartar('pedidos');
export const devolverPedido = (a) => q(`UPDATE prospeccion.agencias SET pedidos = greatest(0, pedidos - 1) WHERE id=$1 AND pedidos_dia = ${HOY}`, [a.id]);
/** Un paso lo hace un solo servidor a la vez: al desplegar hay dos encendidos. Si el que lo tenía se apagó, se suelta solo. → la fila, o null */
export const tomar = (id, quien) => uno(`UPDATE prospeccion.agencia_clientes SET tomado_por=$2, tomado_hasta=now() + interval '3 minutes' WHERE id=$1 AND archivado_en IS NULL AND (tomado_hasta IS NULL OR tomado_hasta < now()) RETURNING *`, [id, quien]);
export const latir = (id, quien) => q(`UPDATE prospeccion.agencia_clientes SET tomado_hasta=now() + interval '3 minutes' WHERE id=$1 AND tomado_por=$2`, [id, quien]);
export const soltar = (id, quien) => q(`UPDATE prospeccion.agencia_clientes SET tomado_por=NULL, tomado_hasta=NULL WHERE id=$1 AND tomado_por=$2`, [id, quien]);
/** Se detuvo por su tope mientras salía la última, y al final sí terminó: sigue solo. */
export const retomar = async () => (await q(`UPDATE prospeccion.agencia_clientes c SET estado='preparando', falta=NULL, motivo=NULL, actualizado=now() FROM prospeccion.meses m WHERE m.negocio_id=c.negocio_id AND c.archivado_en IS NULL AND c.estado='detenido' AND c.falta='tope' AND c.paso='calendario' AND m.estado='listo' RETURNING c.id`)).length;
/** Aprobados que cambiaron antes de mandarse: la agencia los vuelve a revisar. → cuántos */
export const otraVez = async () => (await q(`UPDATE prospeccion.agencia_clientes c SET estado='listo', avisos='["Ya terminaron los cambios de sus publicaciones. Revísalas y aprueba otra vez."]', actualizado=now() FROM prospeccion.meses m
  WHERE m.negocio_id=c.negocio_id AND c.estado='aprobado' AND m.estado='listo' AND m.revisado_en IS NULL AND m.enviado_en IS NULL RETURNING c.id`)).length;
/** ¿Ese negocio también está en la lista de siempre? Ahí se le escribe aparte. Solo se le dice a la cuenta general. → { folio, nombre } o null */
export const enNuestraLista = (c) => { const d = c.datos || {}, t = [d.whatsapp, d.telefono].filter((x) => /^\d{10}$/.test(x || '')); return d.place_id || t.length ? uno(`SELECT folio, nombre FROM prospeccion.negocios n WHERE ${pdb.SIN_AGENCIA('n')} AND NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false) AND (place_id=$1 OR right(regexp_replace(coalesce(celular,''),'\\D','','g'),10) = ANY($2) OR right(regexp_replace(coalesce(telefono,''),'\\D','','g'),10) = ANY($2)) ORDER BY id LIMIT 1`, [d.place_id || '', t]) : null; };
export async function crearCliente(a, { entrada, ciudad, por }) {
  return uno('INSERT INTO prospeccion.agencia_clientes (clave, agencia_id, entrada, ciudad, creado_por) VALUES ($1,$2,$3,$4,$5) RETURNING *', [claveNueva(), a.id, entrada, ciudad || null, por || null]);
}
/** Cambia un cliente de esa agencia. desde: solo si sigue en uno de esos estados (dos toques al mismo botón no hacen dos cosas). → la fila, o null */
export async function cambiar(agenciaId, id, x, { desde = null } = {}) {
  const k = Object.keys(x), v = k.map((c) => (x[c] && typeof x[c] === 'object' && !(x[c] instanceof Date) ? JSON.stringify(x[c]) : x[c]));
  if (k.some((c) => !/^[a-z_]+$/.test(c))) throw new Error('columna no válida');
  return uno(`UPDATE prospeccion.agencia_clientes SET ${k.map((c, i) => `${c}=$${i + 4}`).join(', ')}, actualizado=now() WHERE id=$1 AND agencia_id=$2 AND ($3::text[] IS NULL OR estado = ANY($3)) RETURNING *`, [id, agenciaId, desde && [].concat(desde), ...v]);
}
/** Suma una foto sin pisar otra que llegó al mismo tiempo. → la fila, o null si ya estaba o ya son muchas */
export const sumarFoto = (a, id, foto) => uno(`UPDATE prospeccion.agencia_clientes SET fotos = fotos || jsonb_build_array($3::jsonb), actualizado=now() WHERE id=$1 AND agencia_id=$2 AND jsonb_array_length(fotos) < ${MAX_FOTOS} AND NOT fotos @> jsonb_build_array(jsonb_build_object('clave', $4::text)) RETURNING *`, [id, a.id, JSON.stringify(foto), foto.clave]);
export const quitarFoto = (a, id, clave) => uno(`UPDATE prospeccion.agencia_clientes SET fotos = (SELECT coalesce(jsonb_agg(f), '[]'::jsonb) FROM jsonb_array_elements(fotos) f WHERE f->>'clave' <> $3), actualizado=now() WHERE id=$1 AND agencia_id=$2 AND estado='revisar' RETURNING *`, [id, a.id, clave]);

/** Para la vuelta de fondo: es la única que mira a todas las agencias, y no le enseña nada a nadie. */
export const pendientes = () => q(`SELECT c.*, a.nombre AS agencia_nombre, a.wa AS agencia_wa, a.sitio AS agencia_sitio FROM prospeccion.agencia_clientes c JOIN prospeccion.agencias a ON a.id=c.agencia_id
  WHERE c.archivado_en IS NULL AND a.activa AND (c.estado='preparando' OR (c.estado IN ('buscando','completando') AND c.actualizado < now() - interval '3 minutes')) ORDER BY c.pedido_en NULLS FIRST, c.id`);
