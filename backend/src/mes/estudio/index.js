// Estudio por giro (23-dic-2026, Sebastián: "Sí, y creo que hay que repetirla (…) una vez por mes" y lo viral "cada semana"): qué le
// funciona a la competencia, qué anuncios llevan más tiempo activos y qué se hizo viral en cada giro. Se hace una vez y sirve para todos
// sus negocios. Competencia y anuncios se renuevan cada mes; lo viral, cada semana.
// ENCENDIDO el 26-dic-2026 con el sí de Sebastián, con un tope de 434 búsquedas al mes. Dos interruptores (prospectos/automaticos.js): 'estudio_giro' busca y renueva (gasta consultas) y 'estudio_textos'
// deja que las publicaciones nuevas usen las fórmulas. No le escribe a nadie ni toca los calendarios ya escritos.
import * as pdb from '../../prospectos/db.js';
import { cambiar, encendido } from '../../prospectos/automaticos.js';
import { medir, nuevoGasto, textoGasto } from '../gasto.js';
import { AJENAS } from '../material.js';
import { giroDe, giroPorClave } from './giros.js';
import { competenciaDe, publicacionesDe, anunciosDe, viralesDe, cuando, mesDe, semanaDe, periodoDe } from './reglas.js';
import { cliente, hayClave, cargarClave, SinCredito, SinPresupuesto } from './consultas.js';
import { sacarFormulas, VERSION } from './formulas.js';
import { conMarca, leQueda, ofertaGrande } from './especial.js';

export const CIUDAD = 'Mérida', CUENTAS = 8, TRANSCRITOS = 3, INTENTOS = 3;
/** Fórmulas que recibe un negocio para su mes, y cuánto vale un estudio si el siguiente no sale. */
export const POR_NEGOCIO = 3, VIGENCIA = { mes: 45, semana: 10 };
/** Lo más que gasta un estudio y el tope del mes para todos los giros juntos (ESTUDIO_TOPE_MES). */
export const CUESTA = { mes: 2 + CUENTAS, semana: 3 + TRANSCRITOS };
export const topeMes = () => { const n = Number(process.env.ESTUDIO_TOPE_MES); return Number.isFinite(n) && n >= 0 && process.env.ESTUDIO_TOPE_MES ? n : 434; };
/** Días que se deja descansar un estudio: uno hecho a fin de mes o de semana no se paga otra vez al cambiar el calendario. */
export const DESCANSO = { mes: 20, semana: 5 };
const HORA = 3600e3;

let listo = null;
export function migrar() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.config (clave text PRIMARY KEY, valor text NOT NULL, actualizado timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS prospeccion.estudios (
      id         serial PRIMARY KEY,
      giro       text NOT NULL,                      -- clave de giros.js
      ciudad     text NOT NULL,
      tipo       text NOT NULL,                      -- mes (competencia y anuncios) | semana (virales)
      periodo    text NOT NULL,                      -- 2027-01 | 2026-W52
      estado     text NOT NULL DEFAULT 'buscando',   -- buscando | hallazgos | listo | vacio | error
      hallazgos  jsonb NOT NULL DEFAULT '[]',        -- con su liga, su fecha y sus números
      formulas   jsonb NOT NULL DEFAULT '[]',
      cuando     jsonb,                              -- día y hora en que les va mejor
      avisos     jsonb NOT NULL DEFAULT '[]',
      consultas  int NOT NULL DEFAULT 0,
      gasto      jsonb NOT NULL DEFAULT '{}',
      intentos   int NOT NULL DEFAULT 0,
      creado     timestamptz NOT NULL DEFAULT now(),
      latido     timestamptz NOT NULL DEFAULT now(),
      listo_en   timestamptz,
      UNIQUE (giro, ciudad, tipo, periodo));
    CREATE TABLE IF NOT EXISTS prospeccion.estudio_usos (  -- a qué negocio se le dio cada fórmula: nunca a dos en la misma semana
      giro       text NOT NULL,
      formula    text NOT NULL,
      semana     text NOT NULL,
      negocio_id int NOT NULL,
      mes        text NOT NULL,
      creado     timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (giro, formula, semana));
    CREATE INDEX IF NOT EXISTS estudio_usos_negocio ON prospeccion.estudio_usos (negocio_id, mes);
    CREATE TABLE IF NOT EXISTS prospeccion.estudio_consultas (mes text PRIMARY KEY, consultas int NOT NULL DEFAULT 0, saldo int)`).catch((e) => { listo = null; throw e; });
  return listo;
}

const gastadas = async (ahora) => Number((await pdb.q('SELECT consultas FROM prospeccion.estudio_consultas WHERE mes=$1', [mesDe(ahora)])).rows[0]?.consultas || 0);

/** Las cuentas de Instagram comprobadas de los negocios de ese giro que ya están en la base: son la competencia de verdad, en la misma ciudad. */
export async function cuentasDe(giro, { cuantas = CUENTAS } = {}) {
  const filas = (await pdb.q(`SELECT folio, nombre, tipo, giro, redes, to_jsonb(n)->'redes_datos'->'ligas'->>'instagram' AS liga, resenas FROM prospeccion.negocios n
    WHERE to_jsonb(n)->>'redes_estado' = 'listo' AND NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false)`)).rows, vistas = new Set();
  return filas.filter((n) => !AJENAS.has(n.folio) && giroDe(n)?.clave === giro.clave).map((n) => {
    const ig = n.redes?.instagram, u = String((typeof ig === 'object' && ig?.usuario) || /instagram\.com\/([\w.]+)/i.exec(n.liga || '')?.[1] || '').replace(/^@/, '').toLowerCase();
    return { usuario: u, nombre: n.nombre, folio: n.folio, tamano: Number(ig?.seguidores) || 0, resenas: Number(n.resenas) || 0 };
  }).filter((c) => /^[a-z0-9._]{2,30}$/.test(c.usuario) && !vistas.has(c.usuario) && vistas.add(c.usuario)).sort((a, b) => b.tamano - a.tamano || b.resenas - a.resenas).slice(0, cuantas);
}

/** Sigue con lo demás si una búsqueda falla; sin crédito o sin presupuesto se detiene. */
async function intentar(avisos, que, hacer) {
  try { return await hacer(); } catch (e) { if (e instanceof SinCredito || e instanceof SinPresupuesto) throw e; avisos.push(`${que}: ${e.message}`.slice(0, 200)); return null; }
}
const ciudadTexto = (c) => c.toLowerCase();
async function buscarMes(giro, { sc, ciudad, ahora, avisos, cuentas }) {
  const ads = [];
  for (const b of giro.busca.slice(0, 2)) ads.push(...((await intentar(avisos, `anuncios "${b}"`, () => sc.pedir('/v1/facebook/adLibrary/search/ads', { query: `${b} ${ciudadTexto(ciudad)}`, country: 'MX', status: 'ACTIVE' })))?.searchResults || []));
  const l = await cuentas(giro), pubs = [];
  for (const c of l) { const j = await intentar(avisos, `@${c.usuario}`, () => sc.pedir('/v2/instagram/user/posts', { handle: c.usuario, trim: 'true' })); if (j) pubs.push(publicacionesDe(j.items, c.usuario)); }
  if (!l.length) avisos.push('ningún negocio de este giro tiene Instagram comprobado en la base');
  const c = competenciaDe(pubs, { ahora });
  return { hallazgos: [...c.mejores, ...anunciosDe(ads, { giro, ciudad, ahora })], cuando: cuando(c.medidas) };
}
const sinTiempos = (t) => String(t || '').replace(/^WEBVTT.*$/m, '').replace(/^.*-->.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 700);
async function buscarSemana(giro, { sc, ahora, avisos }) {
  const b = giro.busca, tiktoks = [];
  const reels = (await intentar(avisos, `reels "${b[0]}"`, () => sc.pedir('/v2/instagram/reels/search', { query: b[0], region: 'MX', language: 'es', date_posted: 'last-week' })))?.reels || [];
  for (const x of b.slice(0, 2)) tiktoks.push(...((await intentar(avisos, `tiktok "${x}"`, () => sc.pedir('/v1/tiktok/search/keyword', { query: x, region: 'MX', date_posted: 'this-week', sort_by: 'relevance' })))?.search_item_list || []));
  const h = viralesDe({ reels, tiktoks }, { giro, ahora });
  // El texto no dice cómo abre el video; lo que dice la voz, sí.
  for (const v of h.filter((x) => x.red === 'tiktok').slice(0, TRANSCRITOS)) { const j = await intentar(avisos, 'transcripción', () => sc.pedir('/v1/tiktok/video/transcript', { url: v.url, language: 'es' })); const t = sinTiempos(j?.transcript); if (t) v.dice = t; }
  return { hallazgos: h, cuando: null };
}

const enMarcha = new Set();
/**
 * Hace el estudio de un giro para el periodo de hoy. Si ya está, no gasta nada. Las consultas se pagan una vez: si falla la IA, la próxima
 * vuelta sigue desde los hallazgos guardados. → fila
 */
export async function estudiar(clave, tipo, { ciudad = CIUDAD, ahora = new Date(), deps = {}, log = (t) => console.log(`[estudio] ${t}`) } = {}) {
  if (!['mes', 'semana'].includes(tipo)) throw new Error(`tipo desconocido: ${tipo}`);
  await migrar();
  if (!deps.cliente) await cargarClave();
  const giro = giroPorClave(clave), periodo = periodoDe(tipo, ahora), llave = `${clave} ${tipo} ${periodo}`, L = (t) => log(`${llave} ${t}`);
  if (!giro) throw new Error(`giro desconocido: ${clave}`);
  if (enMarcha.has(llave)) return null;
  enMarcha.add(llave);
  try {
    const f = (await pdb.q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo) VALUES ($1,$2,$3,$4) ON CONFLICT (giro, ciudad, tipo, periodo) DO UPDATE SET latido=now() RETURNING *`, [clave, ciudad, tipo, periodo])).rows[0];
    if (['listo', 'vacio'].includes(f.estado)) return f;
    const guardar = async () => { await pdb.q(`UPDATE prospeccion.estudios SET estado=$2, hallazgos=$3, formulas=$4, cuando=$5, avisos=$6, consultas=$7, gasto=$8, intentos=$9, latido=now(), listo_en=CASE WHEN $2 IN ('listo','vacio') THEN coalesce(listo_en, now()) END WHERE id=$1`,
      [f.id, f.estado, JSON.stringify(f.hallazgos), JSON.stringify(f.formulas), f.cuando ? JSON.stringify(f.cuando) : null, JSON.stringify(f.avisos), f.consultas, JSON.stringify(f.gasto), f.intentos]); return f; };
    try {
      if (!f.hallazgos.length) {
        const quedan = topeMes() - await gastadas(ahora);
        if (quedan < CUESTA[tipo]) throw new SinPresupuesto(`quedan ${Math.max(0, quedan)} consultas del tope de ${topeMes()} de este mes y este estudio puede usar ${CUESTA[tipo]}`);
        const sc = (deps.cliente || cliente)({ quedan: CUESTA[tipo], anotar: async (n) => { f.consultas += n; await pdb.q(`INSERT INTO prospeccion.estudio_consultas (mes, consultas) VALUES ($1,$2) ON CONFLICT (mes) DO UPDATE SET consultas = prospeccion.estudio_consultas.consultas + $2`, [mesDe(ahora), n]); } });
        f.avisos = [];
        let r;
        try { r = await (tipo === 'mes' ? buscarMes : buscarSemana)(giro, { sc, ciudad, ahora, avisos: f.avisos, cuentas: deps.cuentas || cuentasDe }); }
        finally { if (sc.saldo?.() != null) await pdb.q('UPDATE prospeccion.estudio_consultas SET saldo=$2 WHERE mes=$1', [mesDe(ahora), sc.saldo()]); }
        const visto = new Date(ahora).toISOString().slice(0, 10);
        f.hallazgos = r.hallazgos.map((h, i) => ({ id: `h${i + 1}`, ...h, visto })); f.cuando = r.cuando;
        L(`${f.hallazgos.length} hallazgos con ${f.consultas} consultas${sc.saldo?.() != null ? `, quedan ${sc.saldo()} de crédito` : ''}${f.avisos.length ? `; ${f.avisos.join('; ')}` : ''}`);
        // Si todo lo que se pidió falló, no es que no haya: se intenta otra vez.
        if (!f.hallazgos.length && f.avisos.length && !f.consultas) throw new Error(f.avisos.join('; '));
        // Con menos de tres no hay de dónde sacar una forma que se repita: se queda el estudio anterior.
        if (f.hallazgos.length < 3) { f.estado = 'vacio'; f.avisos.push(`solo ${f.hallazgos.length} hallazgos con respaldo: sigue el estudio anterior`); return await guardar(); }
        f.estado = 'hallazgos'; await guardar();
      }
      f.gasto = { ...nuevoGasto(), ...f.gasto };
      const x = await sacarFormulas(f.hallazgos, { giro, tipo, prefijo: `${clave}-${periodo}`, pedir: medir(f.gasto, deps.pedir), log: L });
      if (!x.formulas.length) throw new Error(`ninguna fórmula pasó la revisión${x.rechazos.length ? `: ${x.rechazos.slice(0, 3).join(' | ')}` : ''}`);
      Object.assign(f, { formulas: x.formulas, estado: 'listo' }); f.gasto.version = VERSION;
      L(`${f.formulas.length} fórmulas, ${textoGasto(f.gasto)}`);
      return await guardar();
    } catch (e) {
      if (e instanceof SinCredito || e instanceof SinPresupuesto) { f.avisos.push(e.message); await guardar(); throw e; }
      f.intentos += 1; f.avisos.push(String(e.message).slice(0, 300));
      if (!f.hallazgos.length || f.intentos >= INTENTOS) f.estado = 'error';
      L(`falló: ${e.message}`);
      return await guardar();
    }
  } finally { enMarcha.delete(llave); }
}

/**
 * Las fórmulas vigentes que se escribieron con reglas anteriores se escriben otra vez desde los hallazgos guardados: no busca nada, solo pide
 * texto. No toca las de un giro que ya se le dio a algún negocio. Si la nueva no sale, se queda la que había. → cuántas rehízo
 */
export async function rehacerFormulas({ ciudad = CIUDAD, ahora = new Date(), deps = {}, log = (t) => console.log(`[estudio] ${t}`) } = {}) {
  await migrar();
  const filas = (await pdb.q(`SELECT * FROM prospeccion.estudios e WHERE ciudad=$1 AND estado='listo' AND jsonb_array_length(hallazgos) >= 3 AND ((tipo='mes' AND periodo=$2) OR (tipo='semana' AND periodo=$3))
    AND coalesce((gasto->>'version')::int, 1) < $4 AND coalesce((gasto->>'intento_version')::int, 0) < $4
    AND NOT EXISTS (SELECT 1 FROM prospeccion.estudio_usos u WHERE u.giro = e.giro) ORDER BY id LIMIT 4`, [ciudad, mesDe(ahora), semanaDe(ahora), VERSION])).rows;
  let hechas = 0;
  for (const f of filas) {
    const llave = `${f.giro} ${f.tipo} ${f.periodo}`, L = (t) => log(`${llave} ${t}`), giro = giroPorClave(f.giro);
    if (!giro || enMarcha.has(llave)) continue;
    enMarcha.add(llave);
    const g = { ...nuevoGasto(), ...f.gasto, intento_version: VERSION };
    try {
      const x = await sacarFormulas(f.hallazgos, { giro, tipo: f.tipo, prefijo: `${f.giro}-${f.periodo}`, pedir: medir(g, deps.pedir), log: L });
      if (x.formulas.length) { f.formulas = x.formulas; g.version = VERSION; hechas++; }
      L(`rehecho sin búsquedas: ${x.formulas.length} fórmulas, ${textoGasto(g)}`);
      for (const y of x.formulas) L(`fórmula ${y.id}: ${y.nombre} · ${y.gancho} · ${y.pasos.join(' / ')} · de ${y.evidencias.join(', ')} · ${y.por_que}`);
    } catch (e) { L(`no se rehízo: ${e.message}`); } finally {
      await pdb.q('UPDATE prospeccion.estudios SET formulas=$2, gasto=$3 WHERE id=$1', [f.id, JSON.stringify(f.formulas), JSON.stringify(g)]).catch((e) => L(e.message));
      enMarcha.delete(llave);
    }
  }
  return hechas;
}

/** Los giros que hacen falta: los de negocios con publicaciones encargadas en los últimos dos meses. El que tiene más negocios va primero. */
export async function girosActivos() {
  const filas = (await pdb.q(`SELECT DISTINCT n.id, n.tipo, n.giro, n.nombre FROM prospeccion.negocios n JOIN prospeccion.meses m ON m.negocio_id = n.id
    WHERE m.pedido_en > now() - interval '60 days' AND NOT coalesce((to_jsonb(n)->>'baja')::boolean, false) AND NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false)`)).rows, cuenta = new Map();
  for (const n of filas) { const g = giroDe(n); if (g) cuenta.set(g.clave, (cuenta.get(g.clave) || 0) + 1); }
  return [...cuenta].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([clave, negocios]) => ({ clave, negocios }));
}
/** El estudio que toca ahora, o null. Los de un giro que ya falló esperan seis horas entre intentos. */
export async function siguiente({ ciudad = CIUDAD, ahora = new Date(), giros = girosActivos } = {}) {
  await migrar();
  const hechos = new Map((await pdb.q('SELECT giro, tipo, estado, intentos, latido FROM prospeccion.estudios WHERE ciudad=$1 AND ((tipo=$2 AND periodo=$3) OR (tipo=$4 AND periodo=$5))', [ciudad, 'mes', mesDe(ahora), 'semana', semanaDe(ahora)])).rows.map((x) => [`${x.giro} ${x.tipo}`, x]));
  const recientes = new Set((await pdb.q(`SELECT giro, tipo FROM prospeccion.estudios WHERE ciudad=$1 AND estado IN ('listo','vacio') AND listo_en <= $2::timestamptz
    AND listo_en > $2::timestamptz - (CASE tipo WHEN 'mes' THEN $3::int ELSE $4::int END) * interval '1 day'`, [ciudad, new Date(ahora).toISOString(), DESCANSO.mes, DESCANSO.semana])).rows.map((x) => `${x.giro} ${x.tipo}`));
  for (const tipo of ['mes', 'semana']) for (const g of await giros()) {
    if (recientes.has(`${g.clave} ${tipo}`)) continue;
    const h = hechos.get(`${g.clave} ${tipo}`);
    if (!h || (!['listo', 'vacio'].includes(h.estado) && h.intentos < INTENTOS && (!h.intentos || ahora - new Date(h.latido) > 6 * HORA))) return { clave: g.clave, tipo };
  }
  return null;
}
const PAUSA = 'estudio_pausa';
let corriendo = false;
/** Una pasada: a lo más un estudio. No hace nada con el interruptor apagado o sin la clave. Sin crédito descansa un día y lo deja dicho. */
export async function pasada({ ahora = new Date(), prendido = encendido, deps = {}, clave = hayClave, log = (t) => console.log(`[estudio] ${t}`) } = {}) {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    if (!await prendido('estudio_giro')) return { apagado: true };
    await cargarClave();
    if (!clave()) return { sin_clave: true };
    await migrar();
    const hasta = (await pdb.q('SELECT valor FROM prospeccion.config WHERE clave=$1', [PAUSA])).rows[0]?.valor;
    if (hasta && new Date(hasta) > ahora) return { pausa: hasta };
    const s = await siguiente({ ahora, ...(deps.giros ? { giros: deps.giros } : {}) });
    if (!s) return { nada: true };
    try { const f = await estudiar(s.clave, s.tipo, { ahora, deps, log }); return { ...s, estado: f?.estado }; } catch (e) {
      if (!(e instanceof SinCredito || e instanceof SinPresupuesto)) throw e;
      const h = new Date(+ahora + 24 * HORA).toISOString();
      await pdb.q('INSERT INTO prospeccion.config (clave, valor) VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor, actualizado=now()', [PAUSA, h]);
      log(`EN PAUSA hasta ${h}: ${e.message}. Las publicaciones siguen con el estudio anterior`);
      return { ...s, pausa: h, motivo: e.message };
    }
  } finally { corriendo = false; }
}

/** Hace uno tras otro los que falten. Se detiene al terminar, en pausa, apagado o si algo revienta. → cuántos */
export async function ponerseAlDia(o = {}) {
  let hechos = 0;
  while (hechos < 60) { const r = await pasada(o); if (!r.estado) break; hechos++; }
  return hechos;
}
/**
 * Encendido (26-dic-2026, Sebastián por voz: "Sí" a encenderlo para todos los giros). Una sola vez, con la marca 'estudio_inicio': si luego
 * se apaga a mano, un reinicio no lo prende. Solo las publicaciones que se escriban desde entonces usan las fórmulas.
 */
export async function encenderUnaVez() {
  if (!pdb.activo()) return false;
  await migrar();
  const puesta = await pdb.q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('estudio_inicio', $1) ON CONFLICT DO NOTHING RETURNING clave`, [new Date().toISOString()]);
  if (!puesta.rows.length) return false;
  await cambiar('estudio_giro', true); await cambiar('estudio_textos', true);
  return true;
}
/** Los que se rindieron sin que la IA contestara una sola fórmula tienen sus hallazgos pagados: se intentan otra vez, una sola vez. */
export async function reabrirVacios() {
  return (await pdb.q(`UPDATE prospeccion.estudios SET estado='hallazgos', intentos=0, gasto = gasto || '{"reabierto": true}'::jsonb
    WHERE estado IN ('error','hallazgos') AND intentos > 0 AND jsonb_array_length(hallazgos) >= 3 AND gasto->>'reabierto' IS NULL RETURNING giro`)).rows.length;
}
/** Deja dicho cuáles de las vigentes son solo para fechas especiales y por qué, y si alguna publicación guardada salió de una de ellas. */
export async function decirEspeciales(log, { ahora = new Date() } = {}) {
  const claves = (await pdb.q(`SELECT DISTINCT giro FROM prospeccion.estudios WHERE estado='listo' ORDER BY giro`)).rows.map((x) => x.giro), todas = [];
  for (const c of claves) todas.push(...(await vigentes(c, { ahora, especiales: true })));
  const e = todas.filter((f) => f.especial);
  log(`${e.length} de ${todas.length} ideas son solo para fechas especiales`);
  for (const f of todas) log(`idea ${f.id} ${f.especial ? `ESPECIAL (${f.especial}: ${f.especial_por})` : 'de diario'}: ${f.nombre} · ${f.gancho} · ${f.pasos.join(' / ').slice(0, 220)}`);
  // En qué fecha del calendario entra cada una (fechas_locales.js), y cuáles esperan una promoción confirmada o no tienen fecha.
  const { proximas } = await import('../fechas_locales.js'), { fechaLocal } = await import('../fechas.js'), van = proximas(fechaLocal(ahora)), cual = (f) => (f.con_descuento ? null : van.filter((x) => f.fecha === 'cualquiera' || x.ocasion === f.fecha)), con = e.filter((f) => cual(f)?.length);
  log(`de las especiales: ${con.length} con fecha en el calendario, ${e.filter((f) => f.con_descuento).length} esperan una promoción confirmada, ${e.filter((f) => !f.con_descuento && !cual(f).length).length} sin fecha`);
  for (const f of e) log(`especial ${f.id} · ${f.nombre}: ${f.con_descuento ? 'espera una promoción grande confirmada' : cual(f).map((x) => `${x.nombre} ${x.desde}`).join(', ') || `sin fecha en el calendario (${f.fecha || 'depende del negocio'})`}`);
  const usadas = (await pdb.q(`SELECT count(*)::int AS n FROM prospeccion.estudio_usos WHERE formula = ANY($1)`, [e.map((f) => f.id)])).rows[0].n;
  const pubs = (await pdb.q(`SELECT count(*)::int AS n FROM prospeccion.meses m, jsonb_array_elements(m.publicaciones) p WHERE p->>'formula' = ANY($1) OR p->'tendencia'->>'id' = ANY($1)`, [e.map((f) => f.id)])).rows[0].n;
  log(`de las especiales, apartadas para negocios: ${usadas}; ya en publicaciones: ${pubs}`);
  return { todas: todas.length, especiales: e.length, con_fecha: con.length };
}
/** Al arrancar: enciende la primera vez, se pone al día y deja dicho en qué quedó. */
export async function arrancar(o = {}) {
  const log = o.log || ((t) => console.log(`[estudio] ${t}`)), nuevo = await encenderUnaVez(), di = async (que) => {
    const r = await resumen({ deps: o.deps }), l = r.estudios.filter((f) => [mesDe(o.ahora || new Date()), semanaDe(o.ahora || new Date())].includes(f.periodo));
    log(`${que}: estudio_giro ${await encendido('estudio_giro')}, estudio_textos ${await encendido('estudio_textos')}; ${r.giros.length} giros (${r.giros.map((g) => `${g.clave} ${g.negocios}`).join(', ')}), máximo calculado ${r.consultas_al_mes_como_maximo} al mes; van ${r.gastadas_este_mes} de ${r.tope_del_mes} este mes; quedan ${r.saldo}; ${l.map((f) => `${f.giro} ${f.tipo} ${f.estado} ${f.formulas.length}f/${f.consultas}c`).join(', ')}`);
  };
  await di(nuevo ? 'encendido' : 'al arrancar');
  await reabrirVacios();
  const n = await ponerseAlDia(o);
  await decirEspeciales(log, o);
  if (n) await di(`${n} estudios hechos`);
  return n;
}

/**
 * Las fórmulas vigentes de un giro: las del último estudio de cada tipo que sí salió. Las de la semana van primero. Las que son solo para
 * fechas especiales (especial.js) no salen, porque quien las pide escribe publicaciones de cualquier día; con especiales: true vienen todas.
 */
export async function vigentes(clave, { ciudad = CIUDAD, ahora = new Date(), especiales = false } = {}) {
  const filas = (await pdb.q(`SELECT DISTINCT ON (tipo) tipo, formulas, hallazgos, listo_en FROM prospeccion.estudios WHERE giro=$1 AND ciudad=$2 AND estado='listo' ORDER BY tipo, listo_en DESC`, [clave, ciudad])).rows;
  return ['semana', 'mes'].flatMap((t) => filas.filter((f) => f.tipo === t && ahora - new Date(f.listo_en) < VIGENCIA[t] * 24 * HORA).flatMap((f) => conMarca(f.formulas, f.hallazgos).filter((x) => especiales || !x.especial).map((x) => ({ ...x, tipo: t }))));
}
/**
 * Las fórmulas de un negocio para su mes. Quedan apartadas a su nombre: nadie más las recibe esa semana, y si se piden otra vez para el mismo
 * mes son las mismas. A él tampoco se le repite una que ya usó. Si ya no quedan libres, escribe como siempre. → [fórmula]
 */
export async function formulasPara(n, mes, { giro = '', ahora = new Date(), cuantas = POR_NEGOCIO, prendido = encendido, log = () => {} } = {}) {
  if (!await prendido('estudio_textos')) return [];
  const g = giroDe({ tipo: n.tipo, giro, nombre: n.nombre });
  if (!g) return [];
  await migrar();
  const suyas = (await pdb.q('SELECT formula, mes FROM prospeccion.estudio_usos WHERE negocio_id=$1', [n.id])).rows, todas = await vigentes(g.clave, { ahora }), semana = semanaDe(ahora);
  const ya = todas.filter((f) => suyas.some((x) => x.formula === f.id && x.mes === mes));
  if (suyas.some((x) => x.mes === mes)) return ya;
  const out = [], libres = todas.filter((f) => !suyas.some((x) => x.formula === f.id));
  // Una de la semana y las demás del mes; si faltan de unas, se completa con las otras.
  const orden = [...libres.filter((f) => f.tipo === 'semana').slice(0, 1), ...libres.filter((f) => f.tipo === 'mes'), ...libres.filter((f) => f.tipo === 'semana').slice(1)];
  for (const f of orden) {
    if (out.length >= cuantas) break;
    if ((await pdb.q('INSERT INTO prospeccion.estudio_usos (giro, formula, semana, negocio_id, mes) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING formula', [g.clave, f.id, semana, n.id, mes])).rows.length) out.push(f);
  }
  // La de la semana puede estar tomada y haber otra más adelante en la fila: por eso se recorre completa.
  log(out.length ? `fórmulas de ${g.clave}: ${out.map((f) => f.id).join(', ')}` : `sin fórmulas libres de ${g.clave} esta semana (${todas.length} vigentes)`);
  return out;
}

/** Cuánto se guarda una idea especial: hasta que su fecha vuelva a caer, aunque el estudio del que salió ya no esté vigente. */
export const GUARDA = 400;
/** Las ideas especiales de un giro, de todos sus estudios guardados. Las más nuevas primero. */
export async function especialesDe(clave, { ciudad = CIUDAD, ahora = new Date() } = {}) {
  const filas = (await pdb.q(`SELECT formulas, hallazgos FROM prospeccion.estudios WHERE giro=$1 AND ciudad=$2 AND estado='listo' AND listo_en > $3::timestamptz - $4::int * interval '1 day' ORDER BY listo_en DESC`, [clave, ciudad, new Date(ahora).toISOString(), GUARDA])).rows;
  return filas.flatMap((f) => conMarca(f.formulas, f.hallazgos)).filter((f) => f.especial);
}
const corta = (f) => f && { id: f.id, nombre: f.nombre, gancho: f.gancho, pasos: f.pasos };
/** Aparta para el negocio la primera libre; si ya tenía una para eso mismo, es la misma. A él no se le repite y a otro del giro no le toca esa semana. */
async function apartar(n, g, lista, para, cuando) {
  const suyas = (await pdb.q('SELECT formula, mes FROM prospeccion.estudio_usos WHERE negocio_id=$1', [n.id])).rows, ya = suyas.find((x) => x.mes === para);
  if (ya) return corta(lista.find((f) => f.id === ya.formula)) || null;
  for (const f of lista) {
    if (suyas.some((x) => x.formula === f.id)) continue;
    if ((await pdb.q('INSERT INTO prospeccion.estudio_usos (giro, formula, semana, negocio_id, mes) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING formula', [g.clave, f.id, semanaDe(cuando), n.id, para])).rows.length) return corta(f);
  }
  return null;
}
const giroDelNegocio = (n, giro) => giroDe({ tipo: n.tipo, giro, nombre: n.nombre });
/**
 * La idea especial para la publicación de una fecha del calendario (x: fechas_locales.js, con el día en que sale). Primero las que hablan de
 * esa fiesta y luego las que se adaptan a cualquiera. Las que viven de un descuento nunca van aquí. En un evento de la ciudad (sin `ocasion`)
 * no entra ninguna: parecería que el negocio participa. → { id, nombre, gancho, pasos } | null
 */
export async function ideaParaFecha(n, x, { giro = '', ahora = new Date(), prendido = encendido } = {}) {
  const g = x.ocasion && await prendido('estudio_textos') ? giroDelNegocio(n, giro) : null;
  if (!g) return null;
  await migrar();
  const l = (await especialesDe(g.clave, { ahora })).filter((f) => !f.con_descuento);
  return apartar(n, g, [...l.filter((f) => f.fecha === x.ocasion), ...l.filter((f) => f.fecha === 'cualquiera')], `fecha-${x.clave}`, new Date(`${x.sale || x.desde}T18:00:00Z`));
}
/** La idea que vive de un descuento, solo para una promoción grande que el negocio ya confirmó. Sin ella se queda guardada. → idea | null */
export async function ideaParaOferta(n, o, { giro = '', ahora = new Date(), prendido = encendido } = {}) {
  const g = ofertaGrande(o) && await prendido('estudio_textos') ? giroDelNegocio(n, giro) : null;
  if (!g) return null;
  await migrar();
  return apartar(n, g, (await especialesDe(g.clave, { ahora })).filter((f) => f.con_descuento && leQueda(f, o)), `oferta-${o.id}`, ahora);
}

/** Para revisarlo: los estudios guardados con sus ligas, lo gastado y lo que costaría renovar cada mes. */
export async function resumen({ clave = null, ahora = new Date(), deps = {} } = {}) {
  await migrar();
  if (!deps.cliente) await cargarClave();
  const giros = await girosActivos(), semanas = 365.25 / 12 / 7, alMes = Math.ceil(giros.length * (CUESTA.mes + CUESTA.semana * semanas)), c = (await pdb.q('SELECT consultas, saldo FROM prospeccion.estudio_consultas WHERE mes=$1', [mesDe(ahora)])).rows[0];
  const saldo = hayClave() || deps.cliente ? await (deps.cliente || cliente)({}).verSaldo().catch((e) => e.message) : 'falta SCRAPECREATORS_KEY';
  const filas = (await pdb.q(`SELECT giro, ciudad, tipo, periodo, estado, hallazgos, formulas, cuando, avisos, consultas, gasto, intentos, listo_en FROM prospeccion.estudios WHERE $1::text IS NULL OR giro=$1 ORDER BY latido DESC LIMIT 40`, [clave])).rows;
  return { giros, consultas_al_mes_como_maximo: alMes, gastadas_este_mes: c?.consultas || 0, tope_del_mes: topeMes(), saldo, estudios: filas };
}
