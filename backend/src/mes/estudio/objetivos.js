// Qué giro se estudia en qué ciudad (27-dic-2026, Sebastián: "hay que configurable el giro que se tiene que tocar"). Los giros de los negocios
// de Mérida con publicaciones encargadas se estudian solos, como siempre; aquí van los demás, que se piden desde /negocios/estudio.
// Pedir uno lo hace una vez. Solo se renueva cada mes y cada semana si se marca `renovar`, y siempre después de los de Mérida.
import * as pdb from '../../prospectos/db.js';
import { claveDe, giroPorClave, norm, registrarGiro } from './giros.js';
import { CIUDAD, estadoDe, zonaDe } from './lugar.js';

export const MAX_CUENTAS = 8;
let listo = null;
export function migrarObjetivos() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.estudio_giros (  -- giros escritos en la pantalla, con sus palabras
      clave     text PRIMARY KEY,
      nombre    text NOT NULL,
      busca     jsonb NOT NULL DEFAULT '[]',     -- con qué se busca
      reconoce  jsonb NOT NULL DEFAULT '[]',     -- qué palabras dicen que algo es del giro
      excluye   jsonb NOT NULL DEFAULT '[]',     -- cuáles dicen que no
      creado    timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS prospeccion.estudio_objetivos (
      id        serial PRIMARY KEY,
      giro      text NOT NULL,
      ciudad    text NOT NULL,
      estado    text NOT NULL DEFAULT '',
      cuentas   jsonb NOT NULL DEFAULT '[]',     -- [{ usuario, nombre }]: la competencia, en Instagram
      propia    text,                            -- la cuenta del negocio para el que se pide: se mide, y no cuenta como competencia
      renovar   boolean NOT NULL DEFAULT false,
      pedido    timestamptz,                     -- se pidió y falta hacerlo
      buscadas  timestamptz,                     -- cuándo se buscaron cuentas por no tener ninguna
      creado    timestamptz NOT NULL DEFAULT now(),
      UNIQUE (giro, ciudad))`).then(cargarGiros).catch((e) => { listo = null; throw e; });
  return listo;
}
async function cargarGiros() { for (const g of (await pdb.q('SELECT * FROM prospeccion.estudio_giros')).rows) registrarGiro(g); }

const lista = (t) => [...new Set((Array.isArray(t) ? t : String(t || '').split(/[,\n;]+/)).map((x) => String(x).replace(/\s+/g, ' ').trim().slice(0, 60)).filter((x) => norm(x).length > 2))].slice(0, 12);
/** Un giro nuevo o las palabras de uno ya escrito. Los que vienen en el código no se cambian aquí. → clave | null */
export async function ponerGiro({ nombre, busca, reconoce, excluye }) {
  await migrarObjetivos();
  const n = String(nombre || '').replace(/\s+/g, ' ').trim().slice(0, 60), clave = claveDe(n);
  if (!clave) return null;
  const g = { clave, nombre: n, busca: lista(busca), reconoce: lista(reconoce), excluye: lista(excluye) };
  if (!registrarGiro(g)) return clave;
  await pdb.q(`INSERT INTO prospeccion.estudio_giros (clave, nombre, busca, reconoce, excluye) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO UPDATE SET nombre=EXCLUDED.nombre, busca=EXCLUDED.busca, reconoce=EXCLUDED.reconoce, excluye=EXCLUDED.excluye`, [clave, n, ...['busca', 'reconoce', 'excluye'].map((k) => JSON.stringify(g[k]))]);
  return clave;
}

export const usuarioDe = (t) => { const s = String(t || '').trim(), u = (/instagram\.com\/([\w.]{2,30})/i.exec(s)?.[1] || (/^@?[\w.]{2,30}$/.test(s) ? s.replace(/^@/, '') : '')).toLowerCase(); return /^(p|reel|reels|explore|stories|accounts)$/.test(u) ? '' : u; };
const cuentasDeTexto = (l) => { const v = new Set(); return (Array.isArray(l) ? l : String(l || '').split(/[\s,;]+/)).map((x) => (typeof x === 'object' ? { usuario: usuarioDe(x.usuario), nombre: String(x.nombre || '').slice(0, 120) } : { usuario: usuarioDe(x), nombre: '' })).filter((x) => x.usuario && !v.has(x.usuario) && v.add(x.usuario)).slice(0, MAX_CUENTAS); };
const ciudadBuena = (c) => String(c || '').replace(/\s+/g, ' ').trim().slice(0, 60);

export const objetivos = async () => { await migrarObjetivos(); return (await pdb.q('SELECT * FROM prospeccion.estudio_objetivos ORDER BY pedido NULLS LAST, id')).rows; };
export async function objetivoDe(giro, ciudad) { await migrarObjetivos(); return (await pdb.q('SELECT * FROM prospeccion.estudio_objetivos WHERE giro=$1 AND lower(ciudad)=lower($2)', [giro, ciudad])).rows[0] || null; }
/** Guarda qué estudiar. Lo que no se manda se queda como estaba. pedir: que se haga ya. → fila */
export async function ponerObjetivo({ giro, ciudad, estado, cuentas, propia, renovar, pedir = true }) {
  await migrarObjetivos();
  const c = ciudadBuena(ciudad), g = giroPorClave(giro);
  if (!g) throw new Error('no se reconoce el giro'); if (norm(c).length < 3) throw new Error('falta la ciudad');
  const ya = await objetivoDe(g.clave, c), v = (x, y, d) => (x === undefined ? (y ?? d) : x);
  return (await pdb.q(`INSERT INTO prospeccion.estudio_objetivos (giro, ciudad, estado, cuentas, propia, renovar, pedido) VALUES ($1,$2,$3,$4,$5,$6, CASE WHEN $7 THEN now() END)
    ON CONFLICT (giro, ciudad) DO UPDATE SET estado=EXCLUDED.estado, cuentas=EXCLUDED.cuentas, propia=EXCLUDED.propia, renovar=EXCLUDED.renovar, pedido=coalesce(EXCLUDED.pedido, prospeccion.estudio_objetivos.pedido) RETURNING *`,
  [g.clave, ya?.ciudad || c, estado === undefined ? ya?.estado || '' : estadoDe(estado)?.nombre || '', JSON.stringify(cuentas === undefined ? ya?.cuentas || [] : cuentasDeTexto(cuentas)), v(propia === undefined ? undefined : usuarioDe(propia) || null, ya?.propia, null), v(renovar === undefined ? undefined : Boolean(renovar), ya?.renovar, false), Boolean(pedir)])).rows[0];
}
export const hecho = (id) => pdb.q('UPDATE prospeccion.estudio_objetivos SET pedido=NULL WHERE id=$1', [id]);

/**
 * Cuando nadie dijo cuál es la competencia, se busca en Instagram (una búsqueda, y se guarda para no pagarla otra vez). Solo entran las que
 * dicen ser del giro y de esa ciudad o su estado; las que no dicen de dónde son van después. → [{ usuario, nombre }]
 */
export async function buscarCuentas(o, { giro, sc }) {
  const j = await sc.pedir('/v1/instagram/search/profiles', { query: `${giro.cuentas || giro.busca[0]} ${o.ciudad}` }), zona = zonaDe(o.ciudad, o.estado), l = [];
  for (const p of j?.profiles || []) {
    const u = usuarioDe(p.username), t = norm([p.username, p.full_name, p.biography, p.category_name].filter(Boolean).join(' '));
    if (!u || p.is_private || u === o.propia || !(giro.tipo?.test(t) || giro.es.test(t))) continue;
    l.push({ usuario: u, nombre: String(p.full_name || '').slice(0, 120), aqui: zona.test(t) });
  }
  const cuentas = l.sort((a, b) => b.aqui - a.aqui).slice(0, MAX_CUENTAS).map(({ usuario, nombre }) => ({ usuario, nombre }));
  await pdb.q('UPDATE prospeccion.estudio_objetivos SET cuentas=$2, buscadas=now() WHERE id=$1', [o.id, JSON.stringify(cuentas)]);
  return cuentas;
}

/**
 * Lo que pidió Sebastián el 27-dic-2026: salones de eventos en Uruapan, para Cheranguerán. Una sola vez: si luego se cambia en la pantalla, un
 * reinicio no lo regresa. Las cuentas son salones y jardines de Uruapan y del resto de Michoacán que existen y publican (vistas ese día).
 */
export const URUAPAN = { giro: 'eventos', ciudad: 'Uruapan', estado: 'Michoacán', propia: 'cherangueraneventos', cuentas: ['lostelaresuruapan', 'salonlacandelaria', 'villacantera', 'jardinlasadelfasbodas', 'egojardin', 'jardinsantasofia', 'hacienda_camelinas_mrl', 'jardin_aranza_eventos'] };
export async function sembrar() {
  await migrarObjetivos();
  if (!(await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('estudio_eventos_uruapan', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()])).rows.length) return false;
  await ponerObjetivo({ ...URUAPAN, pedir: true });
  return true;
}
/** Con la primera lectura no salió nada de Uruapan (cuentas que publican poco y una búsqueda de anuncios demasiado larga). Una sola vez: se retoma con lo ya leído y solo se pide lo que faltó. */
export async function retomarUruapan() {
  await migrarObjetivos();
  if (!(await pdb.q(`UPDATE prospeccion.estudios SET estado='buscando', intentos=0, listo_en=NULL, avisos='[]' WHERE giro='eventos' AND ciudad='Uruapan' AND tipo='mes' AND estado='vacio' AND version=1 AND crudo IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM prospeccion.config WHERE clave='estudio_eventos_uruapan_retomado') RETURNING id`)).rows.length) return false;
  await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('estudio_eventos_uruapan_retomado', $1) ON CONFLICT DO NOTHING`, [new Date().toISOString()]);
  await pdb.q(`UPDATE prospeccion.estudio_objetivos SET pedido=now() WHERE giro='eventos' AND ciudad='Uruapan'`);
  return true;
}
export { CIUDAD };
