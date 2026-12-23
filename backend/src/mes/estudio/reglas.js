// Qué cuenta como "lo que funciona" en el estudio por giro (23-dic-2026). Todo se mide aquí, sin IA: cada hallazgo lleva su liga, su
// fecha y sus números tal como los dio la red, y sin eso no entra. La IA después solo saca la forma (formulas.js).
import { norm } from './giros.js';

const DIA = 86400e3, MERIDA_MS = 6 * 3600e3;
const num = (...xs) => { for (const x of xs) { if (x == null || x === '') continue; const n = Number(x); if (Number.isFinite(n) && n >= 0) return n; } return 0; };
const fecha = (x) => { if (!x) return null; const d = new Date(typeof x === 'number' || /^\d+$/.test(x) ? Number(x) * (Number(x) < 1e12 ? 1000 : 1) : x); return Number.isNaN(+d) ? null : d; };
const texto = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 700);
export const mediana = (l) => { const x = [...l].sort((a, b) => a - b), k = x.length >> 1; return x.length ? (x.length % 2 ? x[k] : (x[k - 1] + x[k]) / 2) : 0; };
/** Solo ligas de la red de donde salió: si no la trae, el hallazgo no se puede comprobar y no entra. */
const LIGAS = { instagram: /^https:\/\/www\.instagram\.com\/([\w.]+\/)?(p|reel|reels)\/[\w-]+\/?/, tiktok: /^https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/\d+/, meta_ads: /^https:\/\/www\.facebook\.com\/ads\/library\/\?id=\d+$/ };
export const ligaBuena = (red, url) => Boolean(LIGAS[red]?.test(String(url || '')));

/* ---------------- Competencia: contra la mediana de su propia cuenta ---------------- */
export const COMPETENCIA = { minimo: 6, veces: 1.5, madura: 2 * DIA, ventana: 120 * DIA, porCuenta: 2, tope: 12 };
/** Los comentarios cuestan más que un me gusta. Las vistas no entran: Instagram a veces no las da o no cuadran. */
const interaccion = (p) => p.me_gusta + 3 * p.comentarios;
/** Publicaciones de una cuenta (respuesta de /v2/instagram/user/posts) → [{ url, fecha, texto, me_gusta, comentarios, … }] */
export function publicacionesDe(items, autor) {
  return (Array.isArray(items) ? items : []).map((x) => {
    const f = fecha(x?.taken_at ?? x?.created_at), code = x?.code || x?.shortcode;
    return { red: 'instagram', autor, url: code ? `https://www.instagram.com/p/${code}/` : x?.url || '', fecha: f, texto: texto(x?.caption?.text ?? x?.caption), me_gusta: num(x?.like_count), comentarios: num(x?.comment_count),
      duracion: num(x?.video_duration) || null, formato: num(x?.media_type) === 8 ? 'carrusel' : num(x?.media_type) === 2 || x?.video_duration ? 'video' : 'foto', pagada: x?.is_paid_partnership === true };
  }).filter((p) => p.fecha && ligaBuena('instagram', p.url));
}
/**
 * Las que superan la mediana de su propia cuenta, para que una cuenta grande no gane solo por tamaño. Las de menos de dos días todavía
 * están juntando interacción y no cuentan. → { mejores: [hallazgo], medidas: [{ fecha, veces }] }
 */
export function competenciaDe(cuentas, { ahora = new Date(), r = COMPETENCIA } = {}) {
  const mejores = [], medidas = [];
  for (const pubs of cuentas) {
    const x = pubs.filter((p) => !p.pagada && ahora - p.fecha >= r.madura && ahora - p.fecha <= r.ventana);
    const m = mediana(x.map(interaccion));
    if (x.length < r.minimo || m <= 0) continue;
    const con = x.map((p) => ({ ...p, veces: interaccion(p) / m }));
    medidas.push(...con.map((p) => ({ fecha: p.fecha, veces: p.veces })));
    mejores.push(...con.filter((p) => p.veces >= r.veces && p.texto.length >= 15).sort((a, b) => b.veces - a.veces).slice(0, r.porCuenta).map((p) => ({ tipo: 'competencia', red: p.red, autor: p.autor, url: p.url, fecha: p.fecha.toISOString().slice(0, 10), texto: p.texto, puntaje: p.veces,
      metricas: { me_gusta: p.me_gusta, comentarios: p.comentarios, mediana_de_su_cuenta: m, publicaciones_medidas: x.length, veces: Math.round(p.veces * 10) / 10, formato: p.formato, duracion: p.duracion } })));
  }
  return { mejores: mejores.sort((a, b) => b.puntaje - a.puntaje).slice(0, r.tope), medidas };
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** En qué día y a qué hora de Mérida les va mejor, si hay con qué decirlo. Se guarda para la mejora de día y hora; hoy no cambia nada. */
export function cuando(medidas, { minimo = 6 } = {}) {
  const grupos = (de) => { const g = new Map(); for (const x of medidas) { const l = new Date(+x.fecha - MERIDA_MS), k = de(l); g.set(k, [...(g.get(k) || []), x.veces]); }
    return [...g].filter(([, v]) => v.length >= minimo).map(([que, v]) => ({ que, veces: Math.round(mediana(v) * 100) / 100, de: v.length })).sort((a, b) => b.veces - a.veces); };
  return { dias: grupos((l) => DIAS[l.getUTCDay()]), horas: grupos((l) => { const h = l.getUTCHours(); return h < 6 ? 'madrugada' : h < 12 ? 'mañana' : h < 19 ? 'tarde' : 'noche'; }) };
}

/* ---------------- Anuncios: días activos por versiones ---------------- */
export const ANUNCIOS = { dias: 21, porPagina: 2, tope: 10 };
const ZONA = { merida: /merida|yucatan|yucatec|\bpaseo de montejo\b|\b999 \d{3}/, fuera: /\b(venezuela|espana|extremadura|badajoz|bolivares)\b/ };
/** Anuncios que nombran el giro sin ser de un negocio del giro. Salieron en la búsqueda real de "cafetería mérida" (23-dic-2026): un spa que
 *  regala café, una panadería que vende por mayoreo, locales en renta "para tu cafetería", terrenos y muebles. */
const NO_ES = /\b(spa|masajes?|mayoreo|mayorista|proveedor\w*|terrenos?|locales comerciales|espacios comerciales|departamentos?|mobiliario|en renta|renta|franquicias?|vacantes?|contratando|solicitamos|cotiza\w*)\b/;
export const zonaDe = (ciudad) => ZONA[norm(ciudad)] || new RegExp(`\\b${norm(ciudad).replace(/ /g, '\\s+')}\\b`);
/**
 * Anuncios activos del mismo giro y de la ciudad (respuesta de /v1/facebook/adLibrary/search/ads). Días activos por versiones: dice que
 * alguien sigue pagando por él, no que venda. "Hamburguesas" en todo México da miles de anuncios ajenos: sin la ciudad y el giro escritos en
 * el anuncio o en el nombre de la página, no entra.
 */
export function anunciosDe(resultados, { giro, ciudad = 'Mérida', ahora = new Date(), r = ANUNCIOS } = {}) {
  const vistos = new Set(), textos = new Set(), porPagina = new Map(), zona = zonaDe(ciudad), out = [];
  for (const a of Array.isArray(resultados) ? resultados : []) {
    const id = String(a?.ad_archive_id || ''), s = a?.snapshot || {}, ini = fecha(a?.start_date);
    if (!id || vistos.has(id) || a.is_active === false || !ini) continue;
    vistos.add(id);
    const t = texto([s.title, s.body?.text || s.cards?.[0]?.body, s.cards?.[0]?.title, s.caption].filter((x) => x && !/\{\{/.test(x)).join('. ')), todo = norm(`${a.page_name} ${t}`);
    const dias = Math.floor((ahora - ini) / DIA), versiones = Math.max(1, num(a.collation_count));
    if (dias < r.dias || t.length < 15 || !zona.test(todo) || ZONA.fuera.test(todo) || NO_ES.test(todo) || !giro.es.test(todo)) continue;
    out.push({ tipo: 'anuncio', red: 'meta_ads', autor: String(a.page_name || '').trim(), url: `https://www.facebook.com/ads/library/?id=${id}`, fecha: ini.toISOString().slice(0, 10), texto: t, puntaje: dias * versiones,
      metricas: { dias_activo: dias, versiones, formato: s.videos?.length ? 'video' : s.cards?.length > 1 ? 'carrusel' : 'foto', boton: s.cta_text || null } });
  }
  return out.sort((a, b) => b.puntaje - a.puntaje).filter((a) => {
    const k = `${norm(a.autor)} ${norm(a.texto).slice(0, 80)}`, n = porPagina.get(norm(a.autor)) || 0;
    if (textos.has(k) || n >= r.porPagina) return false;
    textos.add(k); porPagina.set(norm(a.autor), n + 1); return true;
  }).slice(0, r.tope);
}

/* ---------------- Virales de la semana ---------------- */
export const VIRALES = { ventana: 8 * DIA, tope: 10, porCuenta: 1, me_gusta: 500 };
const deReel = (x) => ({ red: 'instagram', autor: x?.owner?.username, url: x?.url || (x?.shortcode ? `https://www.instagram.com/reel/${x.shortcode}/` : ''), fecha: fecha(x?.taken_at), texto: texto(x?.caption), me_gusta: num(x?.like_count), comentarios: num(x?.comment_count), compartidos: 0, vistas: num(x?.video_view_count, x?.video_play_count),
  seguidores: num(x?.owner?.follower_count), duracion: num(x?.video_duration) || null, anuncio: x?.is_ad === true || x?.is_paid_partnership === true });
const deTiktok = (y) => { const x = y?.aweme_info || y, s = x?.statistics || {}, d = num(x?.video?.duration); return { red: 'tiktok', autor: x?.author?.unique_id, url: `https://www.tiktok.com/@${x?.author?.unique_id}/video/${x?.aweme_id}`, fecha: fecha(x?.create_time), texto: texto(x?.desc), me_gusta: num(s.digg_count), comentarios: num(s.comment_count), compartidos: num(s.share_count), vistas: num(s.play_count),
  seguidores: num(x?.author?.follower_count), duracion: d > 1000 ? Math.round(d / 100) / 10 : d || null, anuncio: x?.is_ads === true }; };
/** Lo que más se movió en la semana. No tiene que ser de la ciudad: lo que se aprende es el formato. Compartir pesa más que un me gusta. */
export function viralesDe({ reels = [], tiktoks = [] }, { giro, ahora = new Date(), r = VIRALES } = {}) {
  const vistos = new Set(), porCuenta = new Map();
  const todos = [...(reels || []).map(deReel), ...(tiktoks || []).map(deTiktok)].filter((v) => v.autor && v.fecha && !v.anuncio && ligaBuena(v.red, v.url) && ahora - v.fecha <= r.ventana && ahora - v.fecha >= 0 && v.me_gusta >= r.me_gusta && giro.es.test(norm(v.texto)));
  // Cada red mide distinto (Instagram no da compartidos ni vistas aquí): se ordena dentro de cada una y se toman por turnos.
  const orden = ['tiktok', 'instagram'].map((red) => todos.filter((v) => v.red === red).map((v) => ({ ...v, puntaje: v.me_gusta + 3 * v.comentarios + 4 * v.compartidos })).sort((a, b) => b.puntaje - a.puntaje)
    .filter((v) => { const k = `${red} ${v.autor}`, n = porCuenta.get(k) || 0; if (vistos.has(v.url) || n >= r.porCuenta) return false; vistos.add(v.url); porCuenta.set(k, n + 1); return true; }));
  const out = [];
  for (let i = 0; out.length < r.tope && orden.some((l) => i < l.length); i++) for (const l of orden) if (l[i] && out.length < r.tope) out.push(l[i]);
  return out.map((v) => ({ tipo: 'viral', red: v.red, autor: v.autor, url: v.url, fecha: v.fecha.toISOString().slice(0, 10), texto: v.texto, puntaje: v.puntaje,
    metricas: { me_gusta: v.me_gusta, comentarios: v.comentarios, compartidos: v.compartidos || null, vistas: v.vistas || null, seguidores: v.seguidores || null, duracion: v.duracion } }));
}

/* ---------------- Cuándo toca ---------------- */
const local = (d) => new Date(+d - MERIDA_MS);
export const mesDe = (d = new Date()) => local(d).toISOString().slice(0, 7);
/** Semana de lunes a domingo: "2026-W52". */
export function semanaDe(d = new Date()) {
  const l = local(d), j = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()));
  j.setUTCDate(j.getUTCDate() + 4 - (j.getUTCDay() || 7));
  return `${j.getUTCFullYear()}-W${String(Math.ceil(((j - Date.UTC(j.getUTCFullYear(), 0, 1)) / DIA + 1) / 7)).padStart(2, '0')}`;
}
export const periodoDe = (tipo, d) => (tipo === 'semana' ? semanaDe(d) : mesDe(d));
