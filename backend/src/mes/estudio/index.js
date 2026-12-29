// Estudio por giro (23-dic-2026, Sebastián: "Sí, y creo que hay que repetirla (…) una vez por mes" y lo viral "cada semana"): qué le
// funciona a la competencia, qué anuncios llevan más tiempo activos y qué se hizo viral en cada giro. Se hace una vez y sirve para todos
// sus negocios. Competencia y anuncios se renuevan cada mes; lo viral, cada semana.
// ENCENDIDO el 26-dic-2026 con el sí de Sebastián, con un tope de 434 búsquedas al mes. Dos interruptores (prospectos/automaticos.js): 'estudio_giro' busca y renueva (gasta consultas) y 'estudio_textos'
// deja que las publicaciones nuevas usen las fórmulas. No le escribe a nadie ni toca los calendarios ya escritos.
import * as pdb from '../../prospectos/db.js';
import { cambiar, encendido } from '../../prospectos/automaticos.js';
import { medir, nuevoGasto, textoGasto } from '../gasto.js';
import { AJENAS } from '../material.js';
import { giroDe, giroPorClave, norm } from './giros.js';
import { competenciaDe, publicacionesDe, anunciosDe, viralesDe, candidatosDe, cuando, medidasDe, mesDe, semanaDe, periodoDe } from './reglas.js';
import { CIUDAD, mismaCiudad, sello } from './lugar.js';
import { buscarCuentas, hecho, migrarObjetivos, objetivoDe, objetivos, retomarUruapan, sembrar } from './objetivos.js';
import { contarDudas, deResenas } from './dudas.js';
import { VERSION_ANALISIS, deAnuncios, loQueBuscan, oportunidades, queFunciona, queSube, ritmoDe, senalesDe } from './medidas.js';
import { empeora, noCabe, topeMes } from './frenos.js';
import { calidadDe } from './calidad.js';
import { cliente, hayClave, cargarClave, SinCredito, SinPresupuesto } from './consultas.js';
import { sacarFormulas, VERSION } from './formulas.js';
import { conMarca, leQueda, ofertaGrande } from './especial.js';

export { CIUDAD, topeMes };
export const CUENTAS = 8, TRANSCRITOS = 3, INTENTOS = 3, COMENTADAS = 3;
/** Fórmulas que recibe un negocio para su mes, y cuánto vale un estudio si el siguiente no sale. */
export const POR_NEGOCIO = 3, VIGENCIA = { mes: 45, semana: 10 };
/** Lo más que gasta un estudio y el tope del mes para todos los giros juntos (ESTUDIO_TOPE_MES). */
/** Mes: dos de anuncios, las cuentas, los comentarios de tres publicaciones y lo que la gente busca. Con cuenta propia o sin competencia dicha, una más por cada cosa. */
export const CUESTA = { mes: 2 + CUENTAS + COMENTADAS + 1, semana: 3 + TRANSCRITOS };
export const cuestaDe = (tipo, o = null) => CUESTA[tipo] + (tipo === 'mes' && o ? (o.propia ? 1 : 0) + (o.cuentas?.length || o.buscadas ? 0 : 1) : 0);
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
    CREATE TABLE IF NOT EXISTS prospeccion.estudio_consultas (mes text PRIMARY KEY, consultas int NOT NULL DEFAULT 0, saldo int);
    ALTER TABLE prospeccion.estudios ADD COLUMN IF NOT EXISTS crudo jsonb,      -- lo leído, corto y sin quién comentó: para volver a analizar sin gastar
      ADD COLUMN IF NOT EXISTS analisis jsonb,                                 -- lo que se calculó con eso (medidas.js, dudas.js)
      ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 0`).then(migrarObjetivos).catch((e) => { listo = null; throw e; });
  return listo;
}

const gastadas = async (ahora) => Number((await pdb.q('SELECT consultas FROM prospeccion.estudio_consultas WHERE mes=$1', [mesDe(ahora)])).rows[0]?.consultas || 0);

const negociosDe = async (clave) => (await pdb.q(`SELECT id, tipo, giro, nombre FROM prospeccion.negocios n WHERE NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false)`)).rows.filter((n) => giroDe(n)?.clave === clave).map((n) => n.id);
/** Las cuentas de Instagram comprobadas de los negocios de ese giro que ya están en la base: son la competencia de verdad, en la misma ciudad. */
export async function cuentasDe(giro, { cuantas = CUENTAS } = {}) {
  const filas = (await pdb.q(`SELECT folio, nombre, tipo, giro, redes, to_jsonb(n)->'redes_datos'->'ligas'->>'instagram' AS liga, resenas FROM prospeccion.negocios n
    WHERE to_jsonb(n)->>'redes_estado' = 'listo' AND ${pdb.SIN_AGENCIA('n')} AND NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false)`)).rows, vistas = new Set();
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
/** Lo que se guarda de cada publicación y de cada video: corto, sin fotos ni datos de quien comenta. */
const cortaPub = ({ autor, url, fecha, texto, me_gusta, comentarios, vistas, audio, duracion, formato, pagada, red }) => ({ red, autor, url, fecha, texto: texto.slice(0, 400), me_gusta, comentarios, vistas, audio, duracion, formato, ...(pagada ? { pagada } : {}) });
/** Un anuncio como lo da la biblioteca de Meta, corto: con esto se puede volver a escoger si cambian las reglas. De la liga solo queda a qué sitio va. */
const sitioDe = (u) => { try { const x = new URL(u); return `https://${x.hostname}`; } catch { return ''; } };
const cortoAd = (a) => { const s = a?.snapshot || {}, b = (t) => String(t || '').slice(0, 400); return { ad_archive_id: String(a?.ad_archive_id || ''), page_name: String(a?.page_name || '').slice(0, 80), start_date: a?.start_date, is_active: a?.is_active, collation_count: a?.collation_count, snapshot: { title: b(s.title), body: { text: b(s.body?.text) }, caption: b(s.caption), cta_text: s.cta_text || null, link_url: sitioDe(s.link_url), videos: s.videos?.length ? [1] : [], cards: (s.cards || []).slice(0, 2).map((c) => ({ title: b(c?.title), body: b(c?.body) })) } }; };
const deGuardada = (p) => ({ ...p, fecha: new Date(p.fecha) });
/** previo: lo que ya se leyó y se pagó en un intento que quedó corto; solo se pide lo que faltó. */
async function buscarMes(giro, { sc, ciudad, ahora, avisos, cuentas, objetivo, previo }) {
  const ads = [...(previo?.anuncios || [])], estado = objetivo?.estado || '';
  if (!ads.length) for (const b of (giro.anuncios || giro.busca).slice(0, 2)) ads.push(...((await intentar(avisos, `anuncios "${b}"`, () => sc.pedir('/v1/facebook/adLibrary/search/ads', { query: `${b} ${ciudadTexto(ciudad)}`, country: 'MX', status: 'ACTIVE' })))?.searchResults || []));
  let l = previo?.pubs?.length ? [] : await cuentas(giro);
  if (!l.length && !previo?.pubs?.length && objetivo && !objetivo.buscadas) l = (await intentar(avisos, 'buscar su competencia', () => buscarCuentas(objetivo, { giro, sc }))) || [];
  const leer = async (u) => { const j = await intentar(avisos, `@${u}`, () => sc.pedir('/v2/instagram/user/posts', { handle: u, trim: 'true' })); return j ? publicacionesDe(j.items, u) : null; }, pubs = (previo?.pubs || []).map((x) => x.map(deGuardada));
  for (const c of l) { const x = await leer(c.usuario); if (x) pubs.push(x); }
  if (!pubs.length && !l.length) avisos.push('ningún negocio de este giro tiene Instagram comprobado en la base');
  const suyas = previo?.propias?.map(deGuardada) || (objetivo?.propia ? await leer(objetivo.propia) : null);
  // Qué pregunta la gente: los comentarios de las más comentadas de la competencia. Se cuentan aquí mismo y no se guardan.
  const c = competenciaDe(pubs, { ahora }), comentarios = [];
  const conversadas = c.medidas.filter((p) => p.comentarios >= 3).sort((a, b) => b.comentarios - a.comentarios), porCuenta = new Set(), elegidas = [...conversadas.filter((p) => !porCuenta.has(p.autor) && porCuenta.add(p.autor)), ...conversadas].filter((p, i, x) => x.indexOf(p) === i).slice(0, COMENTADAS);
  for (const p of elegidas) for (const x of (await intentar(avisos, 'comentarios', () => sc.pedir('/v2/instagram/post/comments', { url: p.url })))?.comments || []) comentarios.push({ texto: x?.text, quien: x?.user?.username, de: p.url, dueno: p.autor });
  const sug = previo?.sugerencias?.map((text) => ({ text })) || (await intentar(avisos, 'lo que se busca', () => sc.pedir('/v1/tiktok/search/suggestions', { query: giro.busca[0], region: 'MX' })))?.suggestions || [];
  const crudo = { pubs: pubs.map((x) => x.map(cortaPub)), propias: suyas?.map(cortaPub) || null, sugerencias: sug.map((x) => String(x?.text || '').slice(0, 80)).filter(Boolean).slice(0, 12), dudas: contarDudas(comentarios, giro), comentadas: elegidas.length, anuncios: ads.slice(0, 80).map(cortoAd) };
  return { hallazgos: [...c.mejores, ...anunciosDe(ads, { giro, ciudad, estado, ahora, propia: objetivo?.propia })], cuando: cuando(c.medidas, { estado }), crudo };
}
/** Todo lo que se calcula con lo ya leído. No gasta: se puede repetir cuando cambian las reglas. antes: los estudios anteriores del mismo tipo, del más nuevo al más viejo. */
export function analizar(f, { giro, estado = '', antes = [], ahora = new Date(f.listo_en || Date.now()) }) {
  const c = f.crudo;
  if (!c) return null;
  if (f.tipo === 'semana') { const s = senalesDe(c.videos || [], { giro }); return { ...s, ...queSube(s, antes.map((x) => x.analisis).filter(Boolean)), dudas: c.dudas || null }; }
  const cuentas = (c.pubs || []).map((l) => l.map(deGuardada)), medidas = cuentas.flatMap((l) => medidasDe(l, { ahora })), funciona = queFunciona(medidas, { giro, estado }), propias = (c.propias || []).map(deGuardada), mias = medidasDe(propias, { ahora });
  const buscan = loQueBuscan(c.sugerencias, { giro, ciudad: f.ciudad }), nuevas = antes[0]?.crudo?.sugerencias ? buscan.filter((x) => !antes[0].crudo.sugerencias.some((y) => norm(y) === norm(x))) : [];
  return { publicaciones: medidas.length, cuentas: new Set(medidas.map((p) => p.autor)).size, con_vistas: medidas.filter((p) => p.vistas > 0).length, funciona, ritmo: ritmoDe(cuentas), oportunidades: oportunidades(medidas, { giro, tema: funciona.tema, sugerencias: buscan }),
    anuncios: deAnuncios(f.hallazgos.filter((h) => h.tipo === 'anuncio'), antes[0]?.hallazgos?.filter((h) => h.tipo === 'anuncio') || null), dudas: c.dudas || null, comentadas: c.comentadas || 0, sugerencias: buscan, sugerencias_nuevas: nuevas, resenas: c.resenas || null,
    propia: mias.length ? { autor: mias[0].autor, publicaciones: mias.length, ritmo: ritmoDe([propias])[0] || null, funciona: queFunciona(mias, { giro, estado, minimo: { publicaciones: 4, cuentas: 1 } }), mejores: competenciaDe([propias], { ahora, r: { minimo: 6, veces: 1.5, vistas: 2, minimo_vistas: 5, madura: 2 * 86400e3, ventana: 120 * 86400e3, porCuenta: 4, tope: 4 } }).mejores } : null };
}
const anteriores = async (f) => (await pdb.q(`SELECT hallazgos, analisis, crudo->'sugerencias' AS sugerencias FROM prospeccion.estudios WHERE giro=$1 AND ciudad=$2 AND tipo=$3 AND id<>$4 AND listo_en IS NOT NULL AND ($5::timestamptz IS NULL OR listo_en < $5) ORDER BY listo_en DESC LIMIT 4`, [f.giro, f.ciudad, f.tipo, f.id, f.listo_en || null])).rows.map((x) => ({ ...x, crudo: { sugerencias: x.sugerencias } }));
const sinTiempos = (t) => String(t || '').replace(/^WEBVTT.*$/m, '').replace(/^.*-->.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 700);
async function buscarSemana(giro, { sc, ahora, avisos }) {
  const b = giro.viral || giro.busca, tiktoks = [];
  const reels = (await intentar(avisos, `reels "${b[0]}"`, () => sc.pedir('/v2/instagram/reels/search', { query: b[0], region: 'MX', language: 'es', date_posted: 'last-week' })))?.reels || [];
  for (const x of b.slice(0, 2)) tiktoks.push(...((await intentar(avisos, `tiktok "${x}"`, () => sc.pedir('/v1/tiktok/search/keyword', { query: x, region: 'MX', date_posted: 'this-week', sort_by: 'relevance' })))?.search_item_list || []));
  const h = viralesDe({ reels, tiktoks }, { giro, ahora }), videos = candidatosDe({ reels, tiktoks }, { giro, ahora });
  // La búsqueda de Reels trae algunos comentarios de cada uno, sin costo.
  const dudas = contarDudas(reels.flatMap((x) => (x?.comments || []).map((y) => ({ texto: y?.text, quien: y?.owner?.username || y?.owner?.id, de: x.shortcode, dueno: x?.owner?.username }))), giro);
  // El texto no dice cómo abre el video; lo que dice la voz, sí.
  for (const v of h.filter((x) => x.red === 'tiktok').slice(0, TRANSCRITOS)) { const j = await intentar(avisos, 'transcripción', () => sc.pedir('/v1/tiktok/video/transcript', { url: v.url, language: 'es' })); const t = sinTiempos(j?.transcript); if (t) v.dice = t; }
  return { hallazgos: h, cuando: null, crudo: { videos: videos.map(({ red, autor, url, fecha, texto, me_gusta, comentarios, compartidos, guardados, vistas, audio, seguidores, duracion }) => ({ red, autor, url, fecha, texto: texto.slice(0, 400), me_gusta, comentarios, compartidos, guardados, vistas, audio, seguidores, duracion })), dudas } };
}

// Un texto cortado a la mitad de un emoji deja medio carácter, y Postgres no acepta ese JSON: se perdía un estudio ya pagado (Uruapan, 27-dic-2026).
const aJson = (x) => JSON.stringify(x, (_, v) => (typeof v === 'string' ? v.toWellFormed().replace(/\0/g, '') : v));
const enMarcha = new Set();
/**
 * Hace el estudio de un giro para el periodo de hoy. Si ya está, no gasta nada. Las consultas se pagan una vez: si falla la IA, la próxima
 * vuelta sigue desde los hallazgos guardados. → fila
 */
export async function estudiar(clave, tipo, { ciudad = CIUDAD, ahora = new Date(), deps = {}, log = (t) => console.log(`[estudio] ${t}`) } = {}) {
  if (!['mes', 'semana'].includes(tipo)) throw new Error(`tipo desconocido: ${tipo}`);
  await migrar();
  if (!deps.cliente) await cargarClave();
  const giro = giroPorClave(clave), periodo = periodoDe(tipo, ahora), llave = `${clave}${sello(ciudad)} ${tipo} ${periodo}`, L = (t) => log(`${llave} ${t}`);
  if (!giro) throw new Error(`giro desconocido: ${clave}`);
  const objetivo = await objetivoDe(clave, ciudad), cuesta = cuestaDe(tipo, objetivo);
  // En Mérida, los negocios del giro que ya están comprobados; en otra ciudad, las cuentas que se dijeron. Las dichas van primero.
  const cuentas = deps.cuentas || (async (g) => { const v = new Set(), propia = objetivo?.propia; return [...(objetivo?.cuentas || []), ...(mismaCiudad(ciudad, CIUDAD) ? await cuentasDe(g) : [])].filter((c) => c.usuario !== propia && !v.has(c.usuario) && v.add(c.usuario)).slice(0, CUENTAS); });
  if (enMarcha.has(llave)) return null;
  enMarcha.add(llave);
  try {
    const f = (await pdb.q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo) VALUES ($1,$2,$3,$4) ON CONFLICT (giro, ciudad, tipo, periodo) DO UPDATE SET latido=now() RETURNING *`, [clave, ciudad, tipo, periodo])).rows[0];
    if (['listo', 'vacio'].includes(f.estado)) return f;
    const guardar = async () => { await pdb.q(`UPDATE prospeccion.estudios SET estado=$2, hallazgos=$3, formulas=$4, cuando=$5, avisos=$6, consultas=$7, gasto=$8, intentos=$9, latido=now(), crudo=$10, analisis=$11, version=$12, listo_en=CASE WHEN $2 IN ('listo','vacio') THEN coalesce(listo_en, now()) END WHERE id=$1`,
      [f.id, f.estado, aJson(f.hallazgos), aJson(f.formulas), f.cuando ? aJson(f.cuando) : null, aJson(f.avisos), f.consultas, aJson(f.gasto), f.intentos, f.crudo ? aJson(f.crudo) : null, f.analisis ? aJson(f.analisis) : null, f.version || 0]); return f; };
    try {
      if (!f.hallazgos.length) {
        const no = noCabe(tipo, cuesta, await gastadas(ahora));
        if (no) throw new SinPresupuesto(no);
        const sc = (deps.cliente || cliente)({ quedan: cuesta, anotar: async (n) => { f.consultas += n; await pdb.q(`INSERT INTO prospeccion.estudio_consultas (mes, consultas) VALUES ($1,$2) ON CONFLICT (mes) DO UPDATE SET consultas = prospeccion.estudio_consultas.consultas + $2`, [mesDe(ahora), n]); } });
        f.avisos = [];
        let r;
        try { r = await (tipo === 'mes' ? buscarMes : buscarSemana)(giro, { sc, ciudad, ahora, avisos: f.avisos, cuentas, objetivo, previo: f.crudo }); }
        finally { if (sc.saldo?.() != null) await pdb.q('UPDATE prospeccion.estudio_consultas SET saldo=$2 WHERE mes=$1', [mesDe(ahora), sc.saldo()]); }
        const visto = new Date(ahora).toISOString().slice(0, 10);
        f.hallazgos = r.hallazgos.map((h, i) => ({ id: `h${i + 1}`, ...h, visto })); f.cuando = r.cuando; f.crudo = r.crudo;
        if (tipo === 'mes' && mismaCiudad(ciudad, CIUDAD)) f.crudo.resenas = await deResenas(await negociosDe(clave)).catch((e) => { f.avisos.push(`reseñas: ${e.message}`.slice(0, 200)); return null; });
        // Lo calculado no puede tirar un estudio que ya se pagó: si algo truena, se guarda sin eso y se vuelve a calcular después.
        try { f.analisis = analizar(f, { giro, estado: objetivo?.estado, antes: await anteriores(f), ahora }); if (f.analisis) f.analisis.calidad = calidadDe(f, { giro, estado: objetivo?.estado, ahora }); f.version = VERSION_ANALISIS; } catch (e) { f.analisis = null; f.version = 0; f.avisos.push(`análisis: ${e.message}`.slice(0, 200)); }
        if (ciudad !== CIUDAD) decirAnalisis(f, log);
        L(`${f.hallazgos.length} hallazgos con ${f.consultas} consultas${sc.saldo?.() != null ? `, quedan ${sc.saldo()} de crédito` : ''}${f.avisos.length ? `; ${f.avisos.join('; ')}` : ''}`);
        // Si todo lo que se pidió falló, no es que no haya: se intenta otra vez.
        if (!f.hallazgos.length && f.avisos.length && !f.consultas) throw new Error(f.avisos.join('; '));
        // Con menos de tres no hay de dónde sacar una forma que se repita: se queda el estudio anterior.
        if (f.hallazgos.length < 3) { f.estado = 'vacio'; f.avisos.push(`solo ${f.hallazgos.length} hallazgos con respaldo: sigue el estudio anterior`); return await guardar(); }
        f.estado = 'hallazgos'; await guardar();
      }
      f.gasto = { ...nuevoGasto(), ...f.gasto };
      const x = await sacarFormulas(f.hallazgos, { giro, tipo, prefijo: `${clave}${sello(ciudad)}-${periodo}`, pedir: medir(f.gasto, deps.pedir), log: L });
      if (!x.formulas.length) throw new Error(`ninguna fórmula pasó la revisión${x.rechazos.length ? `: ${x.rechazos.slice(0, 3).join(' | ')}` : ''}`);
      Object.assign(f, { formulas: x.formulas, estado: 'listo' }); f.gasto.version = VERSION;
      L(`${f.formulas.length} fórmulas, ${textoGasto(f.gasto)}`);
      return await guardar();
    } catch (e) {
      if (e instanceof SinCredito || e instanceof SinPresupuesto) { f.avisos.push(e.message); await guardar(); throw e; }
      f.intentos += 1; f.avisos.push(String(e.message).slice(0, 300));
      if (!f.hallazgos.length || f.intentos >= INTENTOS) f.estado = 'error';
      L(`falló: ${e.message}`);
      // Si lo que falla es guardar, al menos se cuenta el intento: si no, se volvería a pagar lo mismo cada media hora.
      try { return await guardar(); } catch (g) { L(`no se pudo guardar: ${g.message}`); await pdb.q(`UPDATE prospeccion.estudios SET intentos=$2::int, consultas=$3, latido=now(), estado=CASE WHEN $2::int >= $4::int THEN 'error' ELSE estado END WHERE id=$1`, [f.id, f.intentos, f.consultas, INTENTOS]); return f; }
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
/** Cómo va cada giro en una ciudad hoy: 'toca', 'espera' (falló hace menos de seis horas) o 'hecho'. */
async function comoVa(ciudad, ahora) {
  const hechos = new Map((await pdb.q('SELECT giro, tipo, estado, intentos, latido FROM prospeccion.estudios WHERE ciudad=$1 AND ((tipo=$2 AND periodo=$3) OR (tipo=$4 AND periodo=$5))', [ciudad, 'mes', mesDe(ahora), 'semana', semanaDe(ahora)])).rows.map((x) => [`${x.giro} ${x.tipo}`, x]));
  // Lo viral es de todo México: en otra ciudad no se paga si ese giro ya lo tiene de esta semana en cualquiera.
  const otra = ciudad !== CIUDAD, recientes = new Set((await pdb.q(`SELECT giro, tipo FROM prospeccion.estudios WHERE (ciudad=$1 OR ($5 AND tipo='semana' AND estado='listo')) AND estado IN ('listo','vacio') AND listo_en <= $2::timestamptz
    AND listo_en > $2::timestamptz - (CASE tipo WHEN 'mes' THEN $3::int ELSE $4::int END) * interval '1 day'`, [ciudad, new Date(ahora).toISOString(), DESCANSO.mes, DESCANSO.semana, otra])).rows.map((x) => `${x.giro} ${x.tipo}`));
  return (clave, tipo) => {
    if (recientes.has(`${clave} ${tipo}`)) return 'hecho';
    const h = hechos.get(`${clave} ${tipo}`);
    if (h && (['listo', 'vacio'].includes(h.estado) || h.intentos >= INTENTOS)) return 'hecho';
    return !h || !h.intentos || ahora - new Date(h.latido) > 6 * HORA ? 'toca' : 'espera';
  };
}
/** El estudio que toca ahora, o null. Primero lo que alguien pidió, luego los giros de Mérida de siempre y al final los de otras ciudades que se renuevan. */
export async function siguiente({ ciudad = CIUDAD, ahora = new Date(), giros = girosActivos } = {}) {
  await migrar();
  const l = await objetivos(), TIPOS = ['mes', 'semana'], de = async (o) => { const va = await comoVa(o.ciudad, ahora), x = TIPOS.map((t) => va(o.giro, t)), i = x.indexOf('toca'); return { toca: i >= 0 ? { clave: o.giro, tipo: TIPOS[i], ciudad: o.ciudad } : null, hecho: x.every((y) => y === 'hecho') }; };
  for (const o of l.filter((x) => x.pedido)) { const x = await de(o); if (x.toca) return x.toca; if (x.hecho) await hecho(o.id); }
  const va = await comoVa(ciudad, ahora), activos = await giros();
  for (const tipo of TIPOS) for (const g of activos) if (va(g.clave, tipo) === 'toca') return { clave: g.clave, tipo, ciudad };
  for (const o of l.filter((x) => x.renovar)) { const x = await de(o); if (x.toca) return x.toca; }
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
    try { const f = await estudiar(s.clave, s.tipo, { ciudad: s.ciudad, ahora, deps, log }); return { ...s, estado: f?.estado }; } catch (e) {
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
/** Cómo va el analizador, en una línea por estudio y una de resumen: con esto la mejora semanal compara una versión con la anterior. */
export async function decirCalidad({ log = (t) => console.log(`[estudio] ${t}`) } = {}) {
  await migrar();
  const filas = (await pdb.q(`SELECT giro, ciudad, tipo, periodo, version, analisis->'calidad' AS c, analisis->'con_vistas' AS vistas FROM prospeccion.estudios WHERE analisis IS NOT NULL AND listo_en > now() - interval '45 days' ORDER BY listo_en`)).rows;
  for (const f of filas) log(`calidad ${f.giro}${sello(f.ciudad)} ${f.tipo} ${f.periodo} v${f.version}: ${JSON.stringify(f.c)}${f.vistas != null ? ` con vistas ${f.vistas}` : ''}`);
  const a = filas.map((f) => f.c?.acierto).filter(Number.isFinite).sort((x, y) => x - y);
  if (filas.length) log(`calidad en total, análisis ${VERSION_ANALISIS}: ${filas.length} estudios; acierto de en medio ${a.length ? a[Math.floor(a.length / 2)] : 'sin datos'} en ${a.length}; ${await gastadas(new Date())} de ${topeMes()} búsquedas del mes`);
  return filas.length;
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
/** Deja dicho en el registro lo que salió, con sus ligas, para poder revisarlo sin entrar a la base. No trae a nadie que comentó. */
export function decirAnalisis(f, log) {
  const k = `${f.giro}${sello(f.ciudad)} ${f.tipo} ${f.periodo}`, a = f.analisis;
  for (const h of f.hallazgos) log(`${k} ${h.id} ${h.tipo} ${h.autor} ${h.url} ${h.fecha} ${JSON.stringify(h.metricas)} ${String(h.texto).slice(0, 180)}`);
  for (const l of f.crudo?.pubs || []) if (l.length) log(`${k} leído @${l[0].autor}: ${l.map((p) => `${String(p.fecha instanceof Date ? p.fecha.toISOString() : p.fecha).slice(0, 10)} ${p.formato} ${p.me_gusta}g ${p.comentarios}c ${p.vistas ?? '-'}v`).join(' · ')}`);
  if (f.tipo === 'mes') log(`${k} anuncios leídos ${f.crudo?.anuncios?.length || 0}: ${(f.crudo?.anuncios || []).map((x) => x.page_name).join(', ').slice(0, 600)}`);
  for (const [x, v] of Object.entries(a || {})) log(`${k} análisis ${x}: ${JSON.stringify(v).slice(0, 2500)}`);
}
/**
 * Cuando cambia lo que se calcula (VERSION_ANALISIS), los estudios vigentes se vuelven a analizar desde lo guardado: no busca nada ni gasta. Si el
 * cálculo nuevo truena, se queda el que había. → cuántos
 */
/** Los hallazgos con las reglas de hoy, sacados de lo ya leído: los que siguen conservan su número, porque las ideas los citan; los nuevos van al final. */
export function depurar(f, { giro, objetivo, ahora = new Date(f.listo_en || Date.now()) }) {
  if (f.tipo !== 'mes' || !f.crudo?.pubs || !f.crudo.anuncios) return f.hallazgos;
  const hoy = [...competenciaDe(f.crudo.pubs.map((l) => l.map(deGuardada)), { ahora }).mejores, ...anunciosDe(f.crudo.anuncios, { giro, ciudad: f.ciudad, estado: objetivo?.estado, ahora, propia: objetivo?.propia })], van = new Set(hoy.map((h) => h.url)), habia = new Set(f.hallazgos.map((h) => h.url));
  let n = Math.max(0, ...f.hallazgos.map((h) => Number(String(h.id).slice(1)) || 0));
  return [...f.hallazgos.filter((h) => van.has(h.url)), ...hoy.filter((h) => !habia.has(h.url)).map((h) => ({ id: `h${++n}`, ...h, visto: new Date(ahora).toISOString().slice(0, 10) }))];
}
export async function reanalizar({ log = (t) => console.log(`[estudio] ${t}`), version = VERSION_ANALISIS, calcular = analizar, calificar = calidadDe } = {}) {
  await migrar();
  const filas = (await pdb.q(`SELECT * FROM prospeccion.estudios WHERE crudo IS NOT NULL AND version <> $1 AND listo_en > now() - interval '45 days' ORDER BY listo_en`, [version])).rows;
  let n = 0;
  for (const f of filas) {
    const llave = `${f.giro}${sello(f.ciudad)} ${f.tipo} ${f.periodo}`;
    try {
      const o = await objetivoDe(f.giro, f.ciudad), giro = giroPorClave(f.giro), limpio = depurar(f, { giro, objetivo: o }), a = calcular({ ...f, hallazgos: limpio }, { giro, estado: o?.estado, antes: await anteriores(f) }), antes = f.analisis?.calidad;
      if (a) a.calidad = calificar({ ...f, hallazgos: limpio, analisis: a }, { giro, estado: o?.estado });
      // Si con lo mismo que se leyó la versión nueva saca menos o predice peor, ese estudio se queda como estaba.
      // Al dar marcha atrás (la guardada es más nueva que el programa) no se compara: manda la versión que quedó.
      if (f.version < version && empeora(antes, a?.calidad)) { await pdb.q('UPDATE prospeccion.estudios SET version=$2 WHERE id=$1', [f.id, version]); log(`EMPEORA ${llave} con el análisis ${version}: antes ${JSON.stringify(antes)}, ahora ${JSON.stringify(a?.calidad)}. Se queda el anterior`); continue; }
      await pdb.q('UPDATE prospeccion.estudios SET analisis=$2, version=$3, hallazgos=$4 WHERE id=$1', [f.id, aJson(a), version, aJson(limpio)]); n++;
    } catch (e) { log(`${llave}: no se pudo volver a analizar, se queda el anterior (${e.message})`); }
  }
  if (filas.length) log(`análisis ${version}: ${n} de ${filas.length} estudios vueltos a calcular sin gastar búsquedas`);
  return n;
}
/** Al arrancar: enciende la primera vez, se pone al día y deja dicho en qué quedó. */
export async function arrancar(o = {}) {
  const log = o.log || ((t) => console.log(`[estudio] ${t}`)), nuevo = await encenderUnaVez(), di = async (que) => {
    const r = await resumen({ deps: o.deps }), l = r.estudios.filter((f) => [mesDe(o.ahora || new Date()), semanaDe(o.ahora || new Date())].includes(f.periodo));
    log(`${que}: estudio_giro ${await encendido('estudio_giro')}, estudio_textos ${await encendido('estudio_textos')}; ${r.giros.length} giros (${r.giros.map((g) => `${g.clave} ${g.negocios}`).join(', ')}), máximo calculado ${r.consultas_al_mes_como_maximo} al mes; van ${r.gastadas_este_mes} de ${r.tope_del_mes} este mes; quedan ${r.saldo}; ${l.map((f) => `${f.giro}${sello(f.ciudad)} ${f.tipo} ${f.estado} ${f.formulas.length}f/${f.consultas}c`).join(', ')}`);
  };
  await di(nuevo ? 'encendido' : 'al arrancar');
  if (o.sembrar !== false && await sembrar()) log('se pidió el estudio de salones de eventos en Uruapan');
  if (o.sembrar !== false && await retomarUruapan()) log('se retoma el estudio de eventos en Uruapan con lo ya leído');
  await reanalizar({ log }); await decirCalidad({ log });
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
  const giros = await girosActivos(), otros = (await objetivos()).filter((x) => x.renovar), semanas = 365.25 / 12 / 7, alMes = Math.ceil((giros.length + otros.length) * (CUESTA.mes + CUESTA.semana * semanas) + otros.filter((x) => x.propia).length), c = (await pdb.q('SELECT consultas, saldo FROM prospeccion.estudio_consultas WHERE mes=$1', [mesDe(ahora)])).rows[0];
  const saldo = hayClave() || deps.cliente ? await (deps.cliente || cliente)({}).verSaldo().catch((e) => e.message) : 'falta SCRAPECREATORS_KEY';
  const filas = (await pdb.q(`SELECT giro, ciudad, tipo, periodo, estado, hallazgos, formulas, cuando, avisos, consultas, gasto, intentos, listo_en, analisis FROM prospeccion.estudios WHERE $1::text IS NULL OR giro=$1 ORDER BY latido DESC LIMIT 40`, [clave])).rows;
  return { giros, consultas_al_mes_como_maximo: alMes, gastadas_este_mes: c?.consultas || 0, tope_del_mes: topeMes(), saldo, estudios: filas };
}
