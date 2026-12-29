// Pedirle fotos al dueño cuando su negocio tiene pocas (23-dic-2026, mejora 7). De 29 negocios, 17 tenían menos de 12 fotos que
// sirvieran, y con 6 se hicieron 30 videos.
//
// Sebastián, 23-dic-2026, por voz: "vas a generar las primeras 30 con lo que tengas (…) cuando se lo muestres, dile con cuántas fotos se
// hicieron y por qué las va a ver repetidas, para que él antes de verlas repetidas sepa por qué (…) y que le vas a pedir más fotos para
// rehacerlas con más variedad."
//
// 1. En su calendario, al abrir una publicación que repite fotos: con cuántas se hicieron y el botón para agregar más ahí mismo
//    (textoVentana). Sebastián, 23-dic-2026: "poner el texto en la ventana emergente que muestra cada publicación".
// 2. Cuando ya lo vio: la operadora le manda a mano, con el botón "Pedir fotos" de Negocios, el texto con la liga (textoPeticion).
// 3. Sube sus fotos en /calendario/<token>/fotos, o las manda por WhatsApp. Se guardan en su entrevista con origen 'dueno'.
// 4. Unos minutos después de la última: se miran, y con las que sirven se hacen otra vez las publicaciones que más repiten (hasta
//    TOPE_REHACER). Nunca las que ya decidió o corrigió.
// 5. La operadora revisa las rehechas. Hasta que las aprueba, el dueño sigue viendo las de antes (previas).
//
// Dos interruptores (automaticos.js). 'pedir_fotos': el aviso, la página para subirlas y el botón de la operadora; no le escribe a nadie.
// 'pedir_fotos_wa': que el sistema mande solo el WhatsApp y las gracias. Sebastián, 23-dic-2026, por voz: "prepara la plantilla para la
// revisión de Meta, déjalo listo, pero todavía que no envíe ningún mensaje. Eso lo tiene que hacer a mano la operadora por ahora, hasta que
// revise cómo está todo." Las fotos que ya se recibieron se usan aunque se apague después.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as pdb from '../prospectos/db.js';
import { config } from '../config.js';
import { encendido } from '../prospectos/automaticos.js';
import { esSalon } from './belleza.js';
import { PAUSA_MIN, HORA_MANANA, HORA_FIN, TOPE_DIA, urlDe, contexto, migrarVenta } from './venta.js';

/** Con menos de MIN_FOTOS se avisa y se piden más. */
export const MIN_FOTOS = 12, PIDE = 10, MAX_FOTOS = 40, MAX_MB = 16, LADO_MIN = 500, TOPE_REHACER = 15;
/** Minutos sin que llegue otra foto para dar por terminado el envío. */
export const CALMA_MIN = 5;
/** Horas sin que le haya salido otro mensaje nuestro: así no recibe dos seguidos. */
export const HORAS_ENTRE = 2;
const MERIDA_MS = 6 * 3600e3, DIA = 86400e3;
const uuidOk = (n) => Boolean(n?.entrevista_id);
const plural = (k, uno, varios) => (k === 1 ? uno : varios);

/* ---------------- Cuántas tiene ---------------- */
/** m: fila de prospeccion.meses. → { hay: fotos que sirven, usadas: las que salen en sus publicaciones } | null si aún no se sabe */
export function cuenta(m) {
  if (!Array.isArray(m?.fotos)) return null;
  const s = new Set((m.publicaciones || []).filter((p) => p.estado === 'lista' || p.anterior).flatMap((p) => ((p.estado !== 'lista' && p.anterior) || p).escenas || []).map((e) => String(e.foto)));
  return { hay: m.fotos.length, usadas: s.size || m.fotos.length };
}
/** Días que llevan alguna foto que también sale en otra publicación. */
export function repiten(pubs) {
  const de = (pubs || []).map((p) => [p.dia, [...new Set((((p.estado !== 'lista' && p.anterior) || p).escenas || []).map((e) => String(e.foto)))]]), uso = new Map();
  for (const [, l] of de) for (const f of l) uso.set(f, (uso.get(f) || 0) + 1);
  return de.filter(([, l]) => l.some((f) => uso.get(f) > 1)).map(([d]) => d);
}
/** Lo que conviene fotografiar, dicho para su giro. tu: de tú (la página) o de ustedes (WhatsApp). */
export function queFotos(n, { tu = false } = {}) {
  const comida = /restaur|caf[eé]|comida|cocina|taq|tac[oa]|pizz|burg|hambur|panad|pastel|repost|bar\b|cantina|marisc|sushi|helad|postre|asad|parrill|pollo|desayun|antoj|food/i.test(`${n?.giro || ''} ${n?.tipo || ''}`), su = tu ? 'tu' : 'su';
  if (esSalon({ giro: n?.giro, tipo: n?.tipo })) return `${su}s trabajos, ${su} salón y ${su} equipo`;
  return `${su}s ${comida ? 'platillos' : 'productos o trabajos'}, ${su} local y ${su} equipo`;
}

/* ---------------- Textos ---------------- */
/** En la ventana de la publicación, debajo del video. */
export const textoVentana = ({ usadas }) => `La hicimos con ${plural(usadas, 'la única foto que encontramos', `las ${usadas} fotos que encontramos`)} de su negocio, y por eso ${plural(usadas, 'se repite', 'algunas se repiten')}. ¿Nos comparten unas ${PIDE} más? Con ellas rehacemos algunas publicaciones.`;
/** El WhatsApp, cuando terminó de verlas. */
export const textoPeticion = (n, { usadas, liga }) => `Hola, equipo de ${n.nombre}. Hicimos sus publicaciones gratuitas con ${plural(usadas, 'la única foto que encontramos', `las ${usadas} fotos que encontramos`)} de su negocio, y por eso algunas se repiten.\n\n¿Nos mandan unas ${PIDE} fotos más? Sirven las del celular: ${queFotos(n)}. Las pueden subir todas juntas aquí:\n${liga}\n\nCon ellas vamos a rehacer algunas de sus publicaciones gratuitas, para que tengan más variedad.`;
/** Solo si las mandó por WhatsApp: que sepa que llegaron. */
export const textoRecibidas = ({ k, rehechas, liga }) => (rehechas
  ? `¡Gracias! Ya tenemos ${plural(k, 'su foto', `sus ${k} fotos`)}. Vamos a rehacer algunas de sus publicaciones gratuitas con ${plural(k, 'ella', 'ellas')}. En cuanto estén, las ven en su calendario:\n${liga}`
  : `¡Gracias! Ya tenemos ${plural(k, 'su foto', `sus ${k} fotos`)}. ${plural(k, 'La', 'Las')} vamos a usar en sus próximas publicaciones.`);

// Fuera de las 24 horas WhatsApp solo deja mandar una plantilla aprobada por Meta. Esta dice lo mismo que textoPeticion. Se manda a revisión
// al arrancar (ycloud_config.js); que Meta la apruebe no enciende nada. Para cambiarle el texto se le pone otro nombre (…_v2): la que ya está
// en Meta no se edita, y como nadie la usa mientras 'pedir_fotos_wa' esté apagado, se puede cambiar cuando sea.
const cuerpoPet = `Hola, equipo de {{1}}. Hicimos sus publicaciones gratuitas con las {{2}} fotos que encontramos de su negocio, y por eso algunas se repiten. ¿Nos mandan unas ${PIDE} fotos más? Sirven las del celular: {{3}}. Las pueden subir todas juntas aquí: {{4}} Con ellas vamos a rehacer algunas de sus publicaciones gratuitas, para que tengan más variedad.`;
export const PLANTILLA_FOTOS = { nombre: 'pedir_fotos_publicaciones', categoria: 'MARKETING', cuerpo: cuerpoPet, componentes: [
  { type: 'BODY', text: cuerpoPet, example: { body_text: [['Café Luna', '6', 'sus platillos, su local y su equipo', 'https://websites.timewins.ai/calendario/ejemplo/fotos']] } },
  { type: 'FOOTER', text: 'Si no le interesa, responda BAJA.' }] };

/* ---------------- Lo que enseña su calendario ---------------- */
export const ligaFotos = (token) => `${urlDe(token)}/fotos`;
const anotar = async (id, x) => (await pdb.q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1 RETURNING fotos_dueno`, [id, JSON.stringify(x)])).rows[0]?.fotos_dueno || null;
/** El negocio de prueba es una copia sin fotos: se cuenta con las del original, para poder ver el aviso. */
const delOriginal = async () => (await pdb.q('SELECT m.fotos, m.publicaciones FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 AND m.fotos IS NOT NULL ORDER BY m.mes DESC LIMIT 1', [(await import('./prueba.js')).ORIGEN])).rows[0] || null;
const cuentaDe = async (n, m) => cuenta(m) || (n?.prueba ? cuenta(await delOriginal()) : null);
/**
 * x: venta.contexto(cal). → null (no hay nada que decir) o { estado, usadas, total, recibidas, dias, liga }.
 * estado: 'pedir' (tiene pocas), 'recibidas' (ya mandó y se están usando) o 'listas' (dias: las que ya llevan sus fotos).
 */
export async function paraCalendario(cal, x, { prendido = encendido } = {}) {
  if (!x?.m || !uuidOk(x.n)) return null;
  const f = x.m.fotos_dueno || {}, base = { liga: `/calendario/${cal.token}/fotos`, total: cal.publicaciones.length };
  if (f.ultima_en) {
    const enUso = f.usadas_en && f.usadas_en >= f.ultima_en, haciendo = (x.m.publicaciones || []).some((p) => p.por_fotos) || enEspera(x.m).length > 0;
    return { ...base, estado: enUso && !haciendo ? 'listas' : 'recibidas', recibidas: Number(f.recibidas) || 0, sirven: enUso ? Number(f.sirven) || 0 : null, dias: enUso && !haciendo ? f.dias || [] : [] };
  }
  if (!x.prueba && !(await prendido('pedir_fotos').catch(() => false))) return null;
  const c = await cuentaDe(x.n, x.m);
  return c && c.usadas && (c.hay < MIN_FOTOS || x.prueba) ? { ...base, estado: 'pedir', usadas: c.usadas, texto: textoVentana(c), repiten: repiten(cuenta(x.m) ? x.m.publicaciones : (await delOriginal())?.publicaciones) } : null;
}
/* ---------------- La operadora revisa las rehechas antes que el dueño ---------------- */
/** Días rehechos que la operadora todavía no aprueba. m: fila de prospeccion.meses (o su resumen, con fotos_dueno). */
export const enEspera = (m) => (m?.fotos_dueno?.revisadas_en ? [] : Object.keys(m?.fotos_dueno?.previas || {}).map(Number).sort((a, b) => a - b));
/** El calendario como lo ve el dueño: mientras no estén revisadas, en esos días sale la de antes. */
export function comoLoVe(cal, m) {
  const van = new Set(enEspera(m)), antes = m?.fotos_dueno?.previas;
  return van.size ? { ...cal, publicaciones: cal.publicaciones.map((p) => (van.has(p.dia) ? { ...p, video: antes[p.dia].video, imagen: antes[p.dia].imagen, texto: antes[p.dia].texto } : p)) } : cal;
}
/** La operadora terminó de revisarlas: el dueño ya ve las nuevas. No le manda nada. */
export const mostrar = async (id) => anotar(id, { revisadas_en: new Date().toISOString() });
/** El dueño decidió sobre una que está en espera: lo que decidió es la que ve, así que esa se queda. */
export async function quedarse(cal, m, dias) {
  const van = enEspera(m).filter((d) => dias.includes(d));
  if (!van.length) return cal;
  if (m.estado !== 'listo') throw Object.assign(new Error('Estamos trabajando en esa publicación. Vuelve a intentarlo en unos minutos.'), { status: 409 });
  const previas = { ...m.fotos_dueno.previas }, vista = comoLoVe(cal, m), pubs = m.publicaciones.map((p) => (van.includes(p.dia) ? { ...previas[p.dia], dia: p.dia, version: p.version } : p));
  for (const d of van) delete previas[d];
  const publicaciones = cal.publicaciones.map((p) => (van.includes(p.dia) ? vista.publicaciones.find((v) => v.dia === p.dia) : p));
  await (await import('../entrevista/db.js')).q('UPDATE calendarios SET publicaciones=$2, actualizado=now() WHERE token=$1', [cal.token, JSON.stringify(publicaciones)]);
  await pdb.q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(pubs)]);
  await anotar(m.id, { previas, dias: (m.fotos_dueno.dias || []).filter((d) => !van.includes(d)) });
  return { ...cal, publicaciones };
}

/** ¿Puede subir fotos en esta liga? Se le pidieron, o su calendario se las está pidiendo. */
export async function puedeSubir(cal, x, deps) {
  if (!x?.m || !uuidOk(x.n) || x.n.baja) return false;
  return Boolean(x.m.fotos_dueno?.pedidas_en || x.m.fotos_dueno?.ultima_en) || Boolean(await paraCalendario(cal, x, deps));
}

/* ---------------- Recibir ---------------- */
const amable = (m, status = 400) => Object.assign(new Error(m), { status, amable: true });
/** Endereza, achica y vuelve a guardar la foto como JPG: así tampoco se guarda dónde ni cuándo se tomó. */
export async function normalizar(buf) {
  const sharp = (await import('sharp')).default;
  const { data, info } = await sharp(buf, { failOn: 'error' }).rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 88, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  return { data, ancho: info.width, alto: info.height };
}
/** La foto lista para guardarse. → { data, clave } ; lanza con un mensaje que se le puede enseñar */
export async function revisarFoto(buf, { deps = {} } = {}) {
  if (!buf?.length) throw amable('Esa foto llegó vacía. Vuelve a intentarlo.');
  if (buf.length > MAX_MB * 1024 * 1024) throw amable(`Esa foto pesa más de ${MAX_MB} MB. Prueba con otra.`, 413);
  const foto = await (deps.normalizar || normalizar)(buf).catch(() => { throw amable('No pudimos abrir ese archivo. Manda la foto en JPG o PNG.', 415); });
  if (Math.min(foto.ancho, foto.alto) < LADO_MIN) throw amable('Esa foto es muy chica y se vería borrosa. Manda la original de tu celular.', 422);
  return { data: foto.data, clave: `dueno_${crypto.createHash('sha1').update(foto.data).digest('hex').slice(0, 16)}` };
}
export async function escribirFoto({ data }) {
  const dir = path.join(config.dataDir, 'chat'), nombre = `dueno-${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.jpg`;
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, nombre), data);
  return `${config.publicUrl}/chat/archivos/${nombre}`;
}
/** Guarda una foto del dueño. La misma dos veces cuenta una. mesId: null la guarda sin que se rehaga nada. → { ok, url, recibidas, ya } ; lanza con un mensaje que se le puede enseñar. */
export async function recibir(n, mesId, buf, { via = 'pagina', deps = {} } = {}) {
  const edb = deps.edb || await import('../entrevista/db.js');
  if (!buf?.length) throw amable('Esa foto llegó vacía. Vuelve a intentarlo.');
  if (buf.length > MAX_MB * 1024 * 1024) throw amable(`Esa foto pesa más de ${MAX_MB} MB. Prueba con otra.`, 413);
  const todas = await edb.assetsDe(n.entrevista_id), tiene = todas.filter((a) => a.origen === 'dueno');
  if (tiene.length >= MAX_FOTOS) throw amable(`Ya tenemos ${MAX_FOTOS} fotos tuyas. Con esas alcanza, gracias.`, 409);
  const foto = await revisarFoto(buf, { deps }), ya = todas.find((a) => a.clave === foto.clave);
  if (ya) return { ok: true, ya: true, url: ya.url, recibidas: tiene.length };
  const url = await escribirFoto(foto);
  await edb.insertarAsset(n.entrevista_id, { clave: foto.clave, tipo: 'foto_otro', url, mime: 'image/jpeg', nota: 'La mandó el dueño para sus publicaciones', origen: 'dueno' });
  if (mesId) await anotar(mesId, { ultima_en: (deps.ahora || new Date()).toISOString(), recibidas: tiene.length + 1, via });
  return { ok: true, url, recibidas: tiene.length + 1, antes: tiene.at(-1)?.creado || null };
}
/**
 * Una foto por WhatsApp de un negocio que llegó por el anuncio, cuando sus publicaciones se están haciendo y todavía no recibe su liga: se guarda
 * y nada más. Después de su liga se le pregunta si se rehacen algunas con ellas (fotos_anuncio.js). → { ok, primera, k }
 */
export async function guardarDelAnuncio(n, buf, { deps = {}, ahora = new Date() } = {}) {
  const r = await recibir(n, null, buf, { via: 'whatsapp', deps: { ...deps, ahora } });
  return { ...r, k: r.recibidas, primera: !r.ya && !(r.antes && ahora - new Date(r.antes) < 3600e3) };
}

const mesActual = async (n) => { await migrarVenta(); return (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND calendario IS NOT NULL ORDER BY mes DESC LIMIT 1', [n.id])).rows[0] || null; };
/** Baja una imagen de WhatsApp. Solo de YCloud: la llave no se le manda a nadie más. */
export async function bajarDeWhatsapp(imagen, { fetchFn = fetch } = {}) {
  const u = new URL(String(imagen?.link || ''));
  if (u.protocol !== 'https:' || u.host !== 'api.ycloud.com') throw new Error('la imagen no viene de YCloud');
  const r = await fetchFn(u.href, { headers: { 'X-API-Key': process.env.YCLOUD_API_KEY || '' }, redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`imagen ${r.status}`);
  if (Number(r.headers.get('content-length')) > MAX_MB * 1024 * 1024) throw new Error('imagen demasiado grande');
  return Buffer.from(await r.arrayBuffer());
}
/** Mandó una foto por WhatsApp y se le habían pedido: se guarda. → { primera } o null si no le toca a esto (sigue como siempre). */
export async function porWhatsapp(n, imagen, { deps = {}, ahora = new Date(), prendido = encendido } = {}) {
  const m = await mesActual(n);
  if (!m || !uuidOk(n)) return null;
  // Al que llegó por el anuncio se le dijo "si nos mandas más": las suyas se guardan aunque nadie se las haya pedido con el botón, y se le pregunta
  // si se rehacen algunas con ellas.
  if (n.anuncio_en && !m.fotos_dueno?.pedidas_en) return (await import('./fotos_anuncio.js')).fotoDespues(n, m, await (deps.bajar || bajarDeWhatsapp)(imagen), { deps, ahora, prendido });
  if (!(m.fotos_dueno?.pedidas_en || m.fotos_dueno?.ultima_en)) return null;
  const r = await recibir(n, m.id, await (deps.bajar || bajarDeWhatsapp)(imagen), { via: 'whatsapp', deps: { ...deps, ahora } });
  return { ...r, primera: !(m.fotos_dueno.ultima_en && ahora - new Date(m.fotos_dueno.ultima_en) < 3600e3) };
}

/* ---------------- Usarlas ---------------- */
/**
 * Cuáles se hacen otra vez: las que más repiten fotos, tantas como para que las nuevas salgan lo mismo que las demás. Nunca una que el
 * negocio ya decidió, que tiene texto corregido o que se está rehaciendo; tampoco
 * las de promoción, tendencia o fecha especial, que perderían lo suyo. fotos: cuántas tendrá ya con las nuevas. → [publicación]
 */
export function elegirRehacer(pubs, { fotos, nuevas, decisiones = {}, tope = TOPE_REHACER }) {
  if (!nuevas) return [];
  const de = (p) => (p.escenas || []).map((e) => String(e.foto)), uso = new Map(), vivas = pubs.filter((p) => p.estado === 'lista' || p.anterior);
  for (const f of vivas.flatMap(de)) uso.set(f, (uso.get(f) || 0) + 1);
  const total = [...uso.values()].reduce((a, b) => a + b, 0), porVideo = Math.max(1, total / Math.max(1, vivas.length));
  const cuantas = Math.min(tope, Math.max(1, Math.round((nuevas * (total / Math.max(1, fotos) || porVideo)) / porVideo)));
  const libres = vivas.filter((p) => p.estado === 'lista' && p.dia && !p.oferta && !p.tendencia && !p.fecha && !p.fecha_local && !(decisiones[p.dia] && Object.keys(decisiones[p.dia]).length)), van = [];
  const nota = (p) => { const l = de(p); return l.length ? l.reduce((a, f) => a + uso.get(f), 0) / l.length : 0; };
  while (van.length < cuantas && libres.length) {
    libres.sort((a, b) => nota(b) - nota(a) || a.dia - b.dia);
    const p = libres.shift();
    van.push(p);
    for (const f of de(p)) uso.set(f, uso.get(f) - 1);
  }
  return van.sort((a, b) => a.dia - b.dia);
}

/** Mira las fotos nuevas de un negocio y pone a rehacer publicaciones con ellas. Su mes debe estar terminado. → { sirven, dias, recibidas } | null si todavía no se puede */
export async function usar(n, m, { deps = {}, ahora = new Date(), log = (t) => console.log(`[fotos dueño] ${n.folio} ${t}`) } = {}) {
  if (m.estado !== 'listo' || !Array.isArray(m.fotos) && !n.prueba) return null;
  const G = await import('./generar.js'), edb = deps.edb || await import('../entrevista/db.js'), C = await import('../calendario/index.js'), g = await import('./gasto.js');
  // Se miran igual que las demás: calidad, si es captura o volante y su huella, para no contar otra vez una que ya teníamos.
  const analizar = deps.analizar || (async (a) => (await import('../generador/materiales.js')).analizarAsset(a, { negocio: n.nombre }));
  const todas = await edb.assetsDe(n.entrevista_id), pend = todas.filter((a) => a.origen === 'dueno' && a.usar !== false && !a.analisis);
  for (let i = 0; i < pend.length; i += 3) await Promise.all(pend.slice(i, i + 3).map(async (a) => { a.analisis = await analizar(a); }));
  const misma = deps.misma || (await import('../generador/materiales.js')).mismaFoto, repetidas = [];
  for (const a of pend) {
    const h = a.analisis?.huella;
    if (h && todas.some((b) => b.id !== a.id && b.usar !== false && b.analisis?.huella && !repetidas.includes(b.id) && (b.origen !== 'dueno' || b.id < a.id) && misma(h, b.analisis.huella))) repetidas.push(a.id);
  }
  if (repetidas.length) await edb.q('UPDATE assets SET usar=false WHERE id = ANY($1::int[])', [repetidas]);
  const { m: mat } = await G.materialDelMes(n, deps), base = (Array.isArray(m.fotos) ? m.fotos : n.prueba && (await delOriginal())?.fotos) || [], hay = new Set(base.map((f) => String(f.id)));
  const nuevas = mat.fotos.filter((f) => f.origen === 'dueno' && !hay.has(String(f.id)));
  const gasto = { ...g.nuevoGasto(), ...m.gasto };
  const sirven = nuevas.length ? await (deps.catalogar || (async (x) => (await import('./guion.js')).catalogar(x, { pedir: g.medir(gasto) })))({ ...mat, fotos: nuevas }) : [];
  const cal = await C.leer(m.calendario), van = new Set(elegirRehacer(m.publicaciones, { fotos: base.length + sirven.length, nuevas: sirven.length, decisiones: cal?.decisiones || {} }).map((p) => p.n));
  const pubs = m.publicaciones.map((p) => (van.has(p.n) ? { ...p, anterior: { ...p }, respaldo: { ...p }, por_fotos: true, estado: 'reescribir', nota: 'Repetía fotos que salen en muchas otras. El negocio mandó fotos nuevas: úsalas, sobre todo en la primera escena.', version: (p.version || 0) + 1, intentos: 0, sin: [p.formato].filter(Boolean), motivo: null, aviso: null } : p));
  const dias = pubs.filter((p) => p.por_fotos).map((p) => p.dia), recibidas = todas.filter((a) => a.origen === 'dueno').length;
  // Solo si nadie lo movió entre tanto; si no, se intenta en la próxima pasada (las fotos ya miradas no se vuelven a mirar).
  const r = (await pdb.q(`UPDATE prospeccion.meses SET fotos=$2, publicaciones=$3, gasto=$4, fotos_dueno = fotos_dueno || $5::jsonb, estado=$6, intentos=0, error=CASE WHEN $6='videos' THEN NULL ELSE error END WHERE id=$1 AND estado='listo' RETURNING id`,
    [m.id, JSON.stringify([...base, ...sirven]), JSON.stringify(pubs), JSON.stringify(gasto), JSON.stringify({ recibidas, usadas_en: m.fotos_dueno.ultima_en, usadas_a: ahora.toISOString(), sirven: sirven.length, rehace: dias, listas_en: null }), dias.length ? 'videos' : 'listo'])).rows[0];
  if (!r) return null;
  log(`mandó ${recibidas}; sirven ${sirven.length} de ${nuevas.length}${repetidas.length ? `, ${repetidas.length} ya las teníamos` : ''}; se hacen otra vez los días ${dias.join(', ') || '-'}`);
  return { sirven: sirven.length, dias, recibidas };
}
/** Mientras se rehacían pudo aprobar o corregir alguna: se queda la que él vio. Lo llama generar.preparar al terminar. Cambia pubs. → { nuevas: [días], quedan: [días], previas: { día: la de antes } } */
export function respetar(pubs, decisiones) {
  const nuevas = [], quedan = [], previas = {};
  for (const [i, p] of pubs.entries()) {
    if (!p.por_fotos) continue;
    const d = decisiones?.[p.dia], suya = Boolean(p.respaldo && d && Object.keys(d).length), antes = p.respaldo;
    if (suya) pubs[i] = { ...p.respaldo, version: p.version };
    delete pubs[i].por_fotos; delete pubs[i].respaldo;
    if (suya || pubs[i].estado !== 'lista') quedan.push(p.dia); else { nuevas.push(p.dia); if (antes) previas[p.dia] = antes; }
  }
  return { nuevas, quedan, previas };
}
/** Al terminar de rehacerlas: qué queda esperando a la operadora. Si había otras sin revisar, el dueño sigue viendo la que veía. n: su negocio. */
export async function alTerminar(n, f, r) {
  const ahora = new Date().toISOString(), previas = { ...r.previas, ...(f.fotos_dueno.revisadas_en ? {} : f.fotos_dueno.previas) }, k = Object.keys(previas).length;
  // El de prueba no espera revisión (revision.visible): ahí se recorre lo que ve el negocio.
  f.fotos_dueno = await anotar(f.id, { dias: Object.keys(previas).map(Number).sort((a, b) => a - b), previas, listas_en: ahora, revisadas_en: k && !n.prueba ? null : ahora });
}
/** Ya están en su calendario: que la operadora las revise. */
export async function avisarListas(n, f, { avisar } = {}) {
  const van = enEspera(f);
  if (!van.length || n.prueba) return;
  avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
  await avisar(n, [`📷 Ya ${plural(van.length, 'está la publicación que se rehizo', `están las ${van.length} publicaciones que se rehicieron`)} con las fotos de *${n.nombre}*. El negocio sigue viendo ${plural(van.length, 'la de antes', 'las de antes')} hasta que ${plural(van.length, 'la apruebes', 'las apruebes')}: ${urlDe(f.calendario)}?eq=1`]).catch((e) => console.error('[fotos dueño] listas', n.folio, e.message));
}

/* ---------------- Pedirlas ---------------- */
/** Para Negocios: si a la operadora le toca pedírselas. m: resumen del mes (venta.SQL_MES). → { puede, texto, estado } | null */
export function paraOperadora(n, m) {
  const f = m?.fotos_dueno || {}, dia = (x) => new Date(x).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long' });
  if (!m?.calendario || !uuidOk(n)) return null;
  if (enEspera(m).length) return { estado: `${enEspera(m).length} rehechas con sus fotos. Falta que las revises`, revisar: 1 };
  if (f.ultima_en) return { estado: `Mandó ${f.recibidas} ${plural(f.recibidas, 'foto', 'fotos')}` };
  if (f.pedidas_en) return { estado: `Se le pidieron más fotos el ${dia(f.pedidas_en)}` };
  if (n.prueba || !m.abierto_en || !m.n_fotos || m.n_fotos >= MIN_FOTOS) return null;
  return { estado: `Se hicieron con ${m.usa_fotos || m.n_fotos} ${plural(m.usa_fotos || m.n_fotos, 'foto', 'fotos')}. Toca pedirle más`, puede: 'fotos', texto: textoPeticion(n, { usadas: m.usa_fotos || m.n_fotos, liga: ligaFotos(m.calendario) }) };
}
/** A quién le toca: terminó de ver su calendario, tiene pocas fotos, no se le han pedido y no le acaba de llegar otro mensaje nuestro. */
export async function tocaPedir({ ahora = new Date(), limite = TOPE_DIA } = {}) {
  await migrarVenta();
  await (await import('../prospectos/negocios.js')).migrarNegocios();
  await (await import('../prospectos/whatsapp.js')).migrarWhatsapp();
  return (await pdb.q(`SELECT n.*, m.id AS mes_id, m.calendario, m.publicaciones, m.fotos AS fotos_mes, v.destino FROM prospeccion.negocios n
    JOIN LATERAL (SELECT x.* FROM prospeccion.meses x WHERE x.negocio_id=n.id AND x.calendario IS NOT NULL ORDER BY x.mes DESC LIMIT 1) m ON true
    LEFT JOIN prospeccion.envios v ON v.negocio_id=n.id AND v.canal='whatsapp' AND v.paso=0 AND v.estado IN ('manual','enviado')
    WHERE NOT n.baja AND NOT n.prueba AND ${pdb.SIN_AGENCIA('n')} AND n.entrevista_id IS NOT NULL AND coalesce(n.pago_estado,'') <> 'baja' AND m.estado IN ('listo','videos')
      AND (m.revisado_en IS NOT NULL OR m.enviado_en IS NOT NULL OR m.pagado_en IS NOT NULL)
      AND m.abierto_en IS NOT NULL AND m.visto_en < $1 AND m.visto_en > $2 AND jsonb_typeof(m.fotos)='array' AND jsonb_array_length(m.fotos) BETWEEN 1 AND $3
      AND m.fotos_dueno->>'pedidas_en' IS NULL AND m.fotos_dueno->>'ultima_en' IS NULL
      AND NOT EXISTS (SELECT 1 FROM prospeccion.wa_mensajes w WHERE w.negocio_id=n.id AND w.de <> 'prospecto' AND w.creado > $4)
    ORDER BY m.visto_en LIMIT $5`, [new Date(ahora - PAUSA_MIN * 60e3), new Date(ahora - 3 * DIA), MIN_FOTOS - 1, new Date(ahora - HORAS_ENTRE * 3600e3), limite])).rows;
}

/** Se las pide: por WhatsApp si se le puede escribir; si no, la operadora recibe el mensaje para mandarlo ella. → 'whatsapp' | 'plantilla' | 'operadora' | 'error' | null */
export async function pedir(f, { ahora = new Date(), texto, plantilla, aprobada, avisar } = {}) {
  const W = await import('../prospectos/whatsapp.js'), Y = await import('../prospectos/ycloud_config.js');
  texto ||= W.enviarTexto; plantilla ||= W.enviarPlantilla; avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora;
  // Consultar si está aprobada no la crea ni la manda a revisión.
  aprobada ||= async (nombre) => { await Y.refrescarPlantillaExtra(nombre).catch(() => {}); return Y.plantillaExtraAprobada(nombre); };
  const c = cuenta({ fotos: f.fotos_mes, publicaciones: f.publicaciones }), liga = ligaFotos(f.calendario), t = textoPeticion(f, { usadas: c.usadas, liga });
  // Se aparta antes de mandar: dos pasadas a la vez no mandan dos.
  if (!(await pdb.q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE id=$1 AND fotos_dueno->>'pedidas_en' IS NULL RETURNING id`, [f.mes_id, JSON.stringify({ pedidas_en: ahora.toISOString() })])).rows[0]) return null;
  const libre = f.destino && !f.wa_humano && f.ultimo_entrante && ahora - new Date(f.ultimo_entrante) < 23 * 3600e3;
  let por = 'operadora';
  try {
    if (libre) { por = 'whatsapp'; await texto(f, t); }
    else if (f.destino && !f.wa_humano && c.usadas > 1 && await aprobada(PLANTILLA_FOTOS.nombre)) { por = 'plantilla'; await plantilla(f.id, f.destino, PLANTILLA_FOTOS.nombre, [f.nombre, String(c.usadas), queFotos(f), liga], t); }
    else await avisar(f, [`📷 *${f.nombre}* ya vio sus publicaciones y tiene pocas fotos (${c.hay}). Mándale este mensaje por WhatsApp para pedirle más:`, t]);
  } catch (e) {
    // Pudo haber salido: no se reintenta solo.
    console.error('[fotos dueño] pedir', f.folio, por, e.message);
    if (por !== 'operadora') await avisar(f, [`⚠️ No sé si le llegó a *${f.nombre}* el mensaje para pedirle fotos. Revisa su conversación; si no está, es este:`, t]).catch(() => {});
    por = 'error';
  }
  await anotar(f.mes_id, { pedidas_por: por });
  console.log(`[fotos dueño] ${f.folio} pedidas (${por}); tiene ${c.hay}`);
  return por;
}

let corriendo = false;
/** Cada pocos minutos: usa las fotos que ya llegaron y, con los dos interruptores encendidos y en horario, pide las que tocan. */
export async function pasadaFotos({ ahora = new Date(), prendido = encendido, deps = {}, ...envio } = {}) {
  const r = { usadas: [], pedidas: [], preguntadas: [] };
  if (corriendo || !pdb.activo()) return r;
  corriendo = true;
  try {
    await migrarVenta();
    const llegaron = (await pdb.q(`SELECT * FROM prospeccion.meses m WHERE m.estado='listo' AND m.fotos_dueno->>'ultima_en' IS NOT NULL AND (m.fotos_dueno->>'usadas_en' IS NULL OR m.fotos_dueno->>'usadas_en' < m.fotos_dueno->>'ultima_en') AND (m.fotos_dueno->>'ultima_en')::timestamptz < $1 ORDER BY m.id LIMIT 5`, [new Date(ahora - CALMA_MIN * 60e3)])).rows;
    for (const m of llegaron) {
      const n = await pdb.porId(m.negocio_id);
      try {
        const x = n && !n.baja ? await usar(n, m, { deps, ahora }) : null;
        if (!x) continue;
        r.usadas.push({ folio: n.folio, ...x });
        await contar(n, m, x, { ahora, prendido, ...envio });
      } catch (e) { console.error('[fotos dueño] usar', n?.folio, e.message); }
    }
    r.preguntadas = await (await import('./fotos_anuncio.js')).preguntar({ ahora, prendido, ...envio }).catch((e) => { console.error('[fotos anuncio]', e.message); return []; });
    const h = new Date(ahora - MERIDA_MS).getUTCHours();
    if (h >= HORA_MANANA && h < HORA_FIN && await prendido('pedir_fotos') && await prendido('pedir_fotos_wa')) for (const f of await tocaPedir({ ahora })) { const por = await pedir(f, { ahora, ...envio }); if (por) r.pedidas.push({ folio: f.folio, por }); }
  } finally { corriendo = false; }
  return r;
}
/** Le dice a la operadora qué llegó y, si las mandó por WhatsApp, al dueño que las recibimos. */
async function contar(n, m, x, { ahora, prendido, texto, avisar } = {}) {
  if (n.prueba) return;
  avisar ||= (await import('../prospectos/telegram_revision.js')).avisarOperadora; texto ||= (await import('../prospectos/whatsapp.js')).enviarTexto;
  const f = m.fotos_dueno, k = x.recibidas;
  await avisar(n, [`📷 *${n.nombre}* mandó ${plural(k, 'una foto', `${k} fotos`)} y ${x.sirven ? plural(x.sirven, 'sirve 1', `sirven ${x.sirven}`) : 'ninguna sirve (borrosas, capturas, con letras o repetidas)'}.`,
    x.dias.length ? `Se están rehaciendo sus publicaciones ${x.dias.join(', ')}. Cuando estén te aviso para que las revises; mientras, el negocio ve las de antes.` : x.sirven ? 'No se rehace ninguna: ya decidió todas. Se usan en las que siguen.' : 'Escríbele tú si hace falta pedirle otras.']).catch((e) => console.error('[fotos dueño] aviso', n.folio, e.message));
  const abierta = n.ultimo_entrante && ahora - new Date(n.ultimo_entrante) < 23 * 3600e3;
  // Al del anuncio ya se le contestó cuando dijo que sí (fotos_anuncio.js).
  if (f.via === 'whatsapp' && x.sirven && abierta && !n.wa_humano && !f.respuesta && await prendido('pedir_fotos_wa')) await texto(n, textoRecibidas({ k, rehechas: x.dias.length, liga: urlDe(m.calendario) })).catch((e) => console.error('[fotos dueño] gracias', n.folio, e.message));
}

/** Para las rutas del calendario: quién es y si aquí se reciben fotos. → { x, info } | null */
export async function abrir(cal, deps) {
  const x = await contexto(cal);
  if (!x || !(await puedeSubir(cal, x, deps))) return null;
  return { x, info: await paraCalendario(cal, x, deps), usadas: (await cuentaDe(x.n, x.m))?.usadas || 0, que: queFotos(x.n, { tu: true }) };
}
