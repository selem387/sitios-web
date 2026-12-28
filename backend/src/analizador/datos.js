// Lo que guarda y lo que enseña el analizador de TimeWins (27-dic-2026). Cada negocio es de una cuenta y nadie más lo ve; el operador general ve
// todos. El análisis sale de los estudios por giro que ya están guardados (mes/estudio): abrir la pantalla nunca gasta una búsqueda en redes.
import * as pdb from '../prospectos/db.js';
import { giroDe, giroPorClave, norm } from '../mes/estudio/giros.js';
import { VIGENCIA, migrar as migrarEstudios, cuentasDe } from '../mes/estudio/index.js';
import { conMarca } from '../mes/estudio/especial.js';
import { ligaBuena } from '../mes/estudio/reglas.js';
import { mismaCiudad } from '../mes/estudio/lugar.js';
import { juntarDudas } from '../mes/estudio/dudas.js';
import { temporadasDe } from '../mes/estudio/temporadas.js';
import { puntuar } from '../mes/aprender.js';
import { ciudadDe } from './lugares.js';

const DIA = 86400e3;
export const MAX_COMPETIDORES = 3;
/** Búsquedas pagadas en Google al día: por cuenta, por operador y entre todos (a 3.5 centavos cada una, dos dólares a lo más). */
export const TOPE = { cliente: 8, operador: 40, todos: 60 };

let listo = null;
export function migrar() {
  listo ||= (async () => {
    await migrarEstudios();
    await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.analizador (
        id           serial PRIMARY KEY,
        cuenta_id    uuid,                              -- de quién es; sin cuenta solo el de muestra
        place_id     text NOT NULL,
        nombre       text NOT NULL,
        direccion    text NOT NULL DEFAULT '',
        ciudad       text NOT NULL DEFAULT '',
        tipo         text NOT NULL DEFAULT '',          -- la categoría de Google
        giro         text,                              -- clave de mes/estudio/giros.js
        maps_url     text,
        web          text,
        redes        jsonb NOT NULL DEFAULT '{}',
        competidores jsonb NOT NULL DEFAULT '[]',       -- [{ usuario, nombre }], hasta tres
        preguntado   timestamptz,                       -- cuándo contestó o saltó lo de su competencia
        frases       jsonb NOT NULL DEFAULT '{}',       -- { id de la idea: frase para abrir } (frases.js)
        intentos     jsonb NOT NULL DEFAULT '{}',
        activo       boolean NOT NULL DEFAULT true,
        creado       timestamptz NOT NULL DEFAULT now(),
        visto        timestamptz);
      CREATE UNIQUE INDEX IF NOT EXISTS analizador_uno ON prospeccion.analizador (cuenta_id, place_id);
      CREATE TABLE IF NOT EXISTS prospeccion.analizador_busquedas (
        id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        cuenta_id uuid NOT NULL,
        entrada   text NOT NULL,
        opciones  jsonb NOT NULL DEFAULT '[]',
        google    boolean NOT NULL DEFAULT false,       -- se le preguntó a Google (se paga)
        creado    timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS analizador_busquedas_dia ON prospeccion.analizador_busquedas (creado)`);
  })().catch((e) => { listo = null; throw e; });
  return listo;
}
const uno = async (sql, p) => (await pdb.q(sql, p)).rows[0] || null;
const ids = (cuenta) => (cuenta.ids?.length ? cuenta.ids : [cuenta.id]);
const esGeneral = (cuenta) => cuenta?.operador === 'general';

/* ---------------- Sus negocios ---------------- */
export const misNegocios = async (cuenta) => { await migrar(); return (await pdb.q('SELECT * FROM prospeccion.analizador WHERE activo AND cuenta_id = ANY($1::uuid[]) ORDER BY creado DESC LIMIT 30', [ids(cuenta)])).rows; };
/** El negocio, solo si es suyo (o si es el operador general). → fila | null */
export async function miNegocio(cuenta, id) {
  if (!/^\d{1,9}$/.test(String(id))) return null;
  await migrar();
  const f = await uno('SELECT * FROM prospeccion.analizador WHERE id=$1 AND activo', [Number(id)]);
  return f && (esGeneral(cuenta) || (f.cuenta_id && ids(cuenta).includes(f.cuenta_id))) ? f : null;
}

/** ¿Todavía puede preguntarle a Google hoy? Las cuentas van por día de Mérida, y hay un tope para todos juntos. */
export async function puedeBuscar(cuenta) {
  await migrar();
  const r = await uno(`SELECT count(*)::int AS todos, count(*) FILTER (WHERE cuenta_id = ANY($1::uuid[]))::int AS suyas FROM prospeccion.analizador_busquedas
    WHERE google AND creado >= date_trunc('day', now() AT TIME ZONE 'America/Merida') AT TIME ZONE 'America/Merida'`, [ids(cuenta)]);
  return r.todos < TOPE.todos && r.suyas < (cuenta.operador ? TOPE.operador : TOPE.cliente);
}
export async function guardarBusqueda(cuenta, entrada, r) {
  await migrar();
  return (await uno('INSERT INTO prospeccion.analizador_busquedas (cuenta_id, entrada, opciones, google) VALUES ($1,$2,$3,$4) RETURNING id', [cuenta.id, String(entrada).slice(0, 1200), JSON.stringify(r.opciones), r.de === 'google'])).id;
}
/** La búsqueda guardada, solo si la hizo él. Lo que elige sale de aquí y no del formulario: nadie puede inventar un negocio. */
export async function suBusqueda(cuenta, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
  await migrar();
  return uno('SELECT * FROM prospeccion.analizador_busquedas WHERE id=$1 AND cuenta_id = ANY($2::uuid[])', [id, ids(cuenta)]);
}
/** Confirma cuál es el suyo. Un cliente tiene un negocio a la vez; un operador, varios. → fila */
export async function elegir(cuenta, lugar, redes = {}) {
  await migrar();
  const giro = giroDe({ tipo: lugar.tipo, nombre: lugar.nombre }), suyas = Object.fromEntries(Object.entries({ instagram: lugar.instagram, facebook: lugar.facebook, ...redes }).filter(([, v]) => v));
  const antes = await uno('SELECT id FROM prospeccion.analizador WHERE place_id=$1 AND cuenta_id = ANY($2::uuid[]) ORDER BY creado LIMIT 1', [lugar.place_id, ids(cuenta)]);
  const datos = [lugar.nombre.slice(0, 160), lugar.direccion.slice(0, 300), ciudadDe(lugar.direccion).ciudad.slice(0, 80), String(lugar.tipo || '').slice(0, 80), giro?.clave || null, lugar.maps_url || null, lugar.web || null, JSON.stringify(suyas)];
  const f = antes ? await uno(`UPDATE prospeccion.analizador SET nombre=$2, direccion=$3, ciudad=$4, tipo=$5, giro=$6, maps_url=$7, web=$8, redes = redes || $9::jsonb, activo=true WHERE id=$1 RETURNING *`, [antes.id, ...datos])
    : await uno(`INSERT INTO prospeccion.analizador (cuenta_id, place_id, nombre, direccion, ciudad, tipo, giro, maps_url, web, redes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (cuenta_id, place_id) DO UPDATE SET activo=true RETURNING *`, [cuenta.id, lugar.place_id, ...datos]);
  if (!cuenta.operador) await pdb.q('UPDATE prospeccion.analizador SET activo=false WHERE cuenta_id = ANY($1::uuid[]) AND id <> $2', [ids(cuenta), f.id]);
  return f;
}

/* ---------------- Su competencia ---------------- */
export const usuarioIg = (t) => { const s = String(t || '').trim(), u = (/instagram\.com\/([\w.]{2,30})/i.exec(s)?.[1] || (/^@?[\w.]{2,30}$/.test(s) ? s.replace(/^@/, '') : '')).toLowerCase(); return /^(p|reel|reels|explore|stories|accounts)$/.test(u) ? '' : u; };
export const enMerida = (n) => norm(n?.ciudad) === 'merida';
/** Cuentas de su mismo giro que ya tenemos comprobadas, sin la suya. Hoy la base es de Mérida. → [{ usuario, nombre }] */
export async function sugeridos(n, { cuentas = cuentasDe } = {}) {
  const g = n.giro && giroPorClave(n.giro);
  if (!g || !enMerida(n)) return [];
  return (await cuentas(g, { cuantas: 9 })).filter((c) => !esSuya(n, c.usuario, c.nombre)).slice(0, 8).map((c) => ({ usuario: c.usuario, nombre: c.nombre }));
}
/** Lo que escribió a mano → { cuentas: ['usuario'], malas: ['lo que no es una cuenta'] }. "Café Impala" no es @impala: se dice y no se adivina. */
export function leerCuentas(texto) {
  const partes = String(texto || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).flatMap((x) => { const p = x.split(/\s+/); return p.every((y) => /^@|instagram\.com\//i.test(y)) ? p : [x]; });
  return { cuentas: [...new Set(partes.map(usuarioIg).filter(Boolean))], malas: partes.filter((x) => !usuarioIg(x)) };
}
export async function guardarCompetidores(id, lista) {
  const vistos = new Set(), l = lista.map((x) => ({ usuario: usuarioIg(x.usuario), nombre: String(x.nombre || '').slice(0, 120) })).filter((x) => x.usuario && !vistos.has(x.usuario) && vistos.add(x.usuario)).slice(0, MAX_COMPETIDORES);
  await pdb.q('UPDATE prospeccion.analizador SET competidores=$2, preguntado=now() WHERE id=$1', [id, JSON.stringify(l)]);
  return l;
}

/* ---------------- Su giro ---------------- */
/** Google a veces lo pone en otra categoría: aquí lo cambia él. Sus frases eran del giro anterior. → fila | null */
export async function cambiarGiro(id, clave) {
  const g = giroPorClave(clave);
  if (!g) return null;
  return uno(`UPDATE prospeccion.analizador SET giro=$2, frases=CASE WHEN giro=$2 THEN frases ELSE '{}' END, intentos=CASE WHEN giro=$2 THEN intentos ELSE '{}' END WHERE id=$1 RETURNING *`, [id, g.clave]);
}

/* ---------------- El análisis ---------------- */
/** ¿Esa cuenta o esa página es la del propio negocio? Lo suyo no es su competencia. */
export function esSuya(n, autor, nombre = '') {
  const a = norm(autor).replace(/ /g, ''), suyo = norm(n.nombre).replace(/ /g, ''), ig = norm(n.redes?.instagram).replace(/ /g, '');
  return Boolean((ig && a === ig) || (suyo.length > 3 && (a === suyo || norm(nombre).replace(/ /g, '') === suyo)));
}
const buena = (h) => h && ligaBuena(h.red, h.url);

/** Lo que ya salió en sus redes por medio de nosotros y ya se midió (mes/resultados.js). → { medidas, mejores: [{ url, red, metricas }] } | null */
async function misResultados(n) {
  if (!(await uno(`SELECT to_regclass('prospeccion.resultados') AS t`)).t) return null;
  const filas = (await pdb.q(`SELECT r.pieza, r.red, r.permalink, r.metricas, r.rasgos FROM prospeccion.resultados r JOIN prospeccion.negocios x ON x.id = r.negocio_id WHERE x.place_id=$1 AND r.fuente='meta' AND r.metricas IS NOT NULL ORDER BY r.publicada_en DESC LIMIT 200`, [n.place_id])).rows;
  if (!filas.length) return null;
  const puntos = new Map(puntuar(filas).map((x) => [x.pieza, x.puntos])), v = new Set();
  return { medidas: new Set(filas.map((f) => f.pieza)).size, mejores: filas.filter((f) => /^https:\/\/www\.(instagram|facebook)\.com\//.test(f.permalink || '') && puntos.get(f.pieza) > 0 && !v.has(f.pieza) && v.add(f.pieza)).sort((a, b) => puntos.get(b.pieza) - puntos.get(a.pieza)).slice(0, 3).map((f) => ({ url: f.permalink, red: f.red, metricas: f.metricas })) };
}
/** Lo que se calculó además de los hallazgos (mes/estudio/medidas.js, dudas.js, temporadas.js). Un estudio de antes no lo trae, y entonces no se enseña. */
async function loDemas(n, mes, semana, ahora, resultados) {
  const p = mes?.propia, suya = p && (n.place_id === 'ejemplo-eventos' || esSuya(n, p.autor)) ? p : null;
  return { base: mes ? { publicaciones: mes.publicaciones, cuentas: mes.cuentas } : null, funciona: mes?.funciona || null, oportunidades: mes?.oportunidades || [], ritmo: (mes?.ritmo || []).filter((x) => !esSuya(n, x.autor)), anuncios: mes?.anuncios || null,
    dudas: juntarDudas(mes?.dudas, semana?.dudas), buscan: mes?.sugerencias || [], resenas: mes?.resenas?.negocios ? mes.resenas : null, suben: semana?.suben || [], bajan: semana?.bajan || [], comparado_con: semana ? semana.comparado_con || 0 : null,
    temporadas: n.giro ? temporadasDe(n.giro, { ahora }) : [], propia: suya, resultados: !resultados ? null : await misResultados(n).catch((e) => { console.error('[analizador] resultados', e.message); return null; }) };
}

/**
 * Lo que se le enseña, solo con lo ya guardado. Competencia y anuncios son de su giro en su ciudad; lo viral es de su giro en todo México, así
 * que sirve en cualquier ciudad.
 * `resultados`: lo que Meta midió de lo que publicamos por ese negocio. Nadie comprueba que quien elige un negocio sea su dueño, así que solo se
 * pide para el operador general.
 * → { giro, competencia: [{ autor, elegida, posts }], anuncios, virales, ideas, visto: { mes, semana }, falta: [] }
 */
export async function analisis(n, { ahora = new Date(), resultados = false } = {}) {
  await migrar();
  const giro = n.giro ? giroPorClave(n.giro) : null, vacio = { giro, competencia: [], anuncios: [], virales: [], ideas: [], visto: {}, falta: ['mes', 'semana'], sin_datos: (n.competidores || []).map((c) => c.usuario) };
  if (!giro) return vacio;
  const filas = (await pdb.q(`SELECT DISTINCT ON (tipo, ciudad) tipo, ciudad, periodo, hallazgos, formulas, listo_en, analisis FROM prospeccion.estudios
    WHERE giro=$1 AND estado='listo' AND listo_en IS NOT NULL ORDER BY tipo, ciudad, listo_en DESC`, [n.giro])).rows.filter((f) => ahora - new Date(f.listo_en) < VIGENCIA[f.tipo] * DIA);
  const suya = (f) => mismaCiudad(f.ciudad, n.ciudad), mes = filas.find((f) => f.tipo === 'mes' && suya(f)), semana = filas.find((f) => f.tipo === 'semana' && suya(f)) || filas.filter((f) => f.tipo === 'semana').sort((a, b) => new Date(b.listo_en) - new Date(a.listo_en))[0];
  const elegidas = new Set((n.competidores || []).map((c) => c.usuario)), grupos = new Map();
  for (const h of (mes?.hallazgos || []).filter((x) => x.tipo === 'competencia' && buena(x) && !esSuya(n, x.autor))) grupos.set(h.autor, [...(grupos.get(h.autor) || []), h]);
  const competencia = [...grupos].map(([autor, posts]) => ({ autor, elegida: elegidas.has(String(autor).toLowerCase()), posts })).sort((a, b) => b.elegida - a.elegida);
  const ideas = [semana, mes].filter(Boolean).flatMap((f) => conMarca(f.formulas, f.hallazgos).filter((x) => !x.especial).map((x) => ({ id: x.id, nombre: x.nombre, gancho: x.gancho, pasos: x.pasos || [], por_que: x.por_que, de: f.tipo, vistas: (x.evidencias || []).map((e) => f.hallazgos.find((h) => h.id === e)).filter(buena) })))
    .filter((x) => x.vistas.length);
  const mas = { ...(await loDemas(n, mes?.analisis, semana?.analisis, ahora, resultados)) };
  return { giro, mas, competencia, anuncios: (mes?.hallazgos || []).filter((x) => x.tipo === 'anuncio' && buena(x) && !esSuya(n, x.autor)).sort((a, b) => (b.metricas?.dias_activo || 0) - (a.metricas?.dias_activo || 0)), virales: (semana?.hallazgos || []).filter((x) => x.tipo === 'viral' && buena(x)), ideas,
    visto: { mes: mes?.listo_en || null, semana: semana?.listo_en || null }, falta: [!mes && 'mes', !semana && 'semana'].filter(Boolean), sin_datos: [...elegidas].filter((u) => !competencia.some((c) => String(c.autor).toLowerCase() === u)) };
}

/** Para el operador general: qué giros y ciudades piden sus clientes y todavía no están estudiados. → [{ giro, ciudad, negocios }] */
export async function porEstudiar() {
  await migrar();
  return (await pdb.q(`SELECT coalesce(a.giro, a.tipo) AS giro, a.ciudad, count(*)::int AS negocios FROM prospeccion.analizador a WHERE a.activo AND a.cuenta_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM prospeccion.estudios e WHERE e.giro = a.giro AND e.tipo='mes' AND e.estado='listo' AND translate(lower(e.ciudad),'áéíóúü','aeiouu') = translate(lower(a.ciudad),'áéíóúü','aeiouu'))
    GROUP BY 1, 2 ORDER BY 3 DESC, 1 LIMIT 30`)).rows;
}
