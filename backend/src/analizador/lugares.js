// Qué negocio es el del cliente (27-dic-2026, analizador de TimeWins). En una sola casilla pega su enlace (Google Maps, Facebook, Instagram o su
// página) o escribe su nombre y su ciudad; aquí se entiende qué mandó y se buscan los que podrían ser. Siempre confirma él cuál es.
// Primero se busca entre los negocios que ya tenemos, que no cuesta; Google se paga por búsqueda y solo se usa si hace falta.
import * as pdb from '../prospectos/db.js';
import { COSTO_BUSQUEDA } from '../prospectos/anuncio_lugares.js';
import { urlFacebook, urlInstagram } from '../prospectos/redes_enriquecer.js';
import { norm } from '../mes/estudio/giros.js';

const KEY = () => process.env.GOOGLE_PLACES_KEY || '';
export const MAX_OPCIONES = 6;
const CAMPOS = ['id', 'displayName', 'formattedAddress', 'primaryType', 'primaryTypeDisplayName', 'rating', 'userRatingCount', 'googleMapsUri', 'websiteUri', 'businessStatus'].map((c) => `places.${c}`).join(',');

/* ---------------- Entender lo que pegó ---------------- */
const CORTAS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google)$/i;
const GOOGLE = /^((www|maps|consent)\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/i;
const esMaps = (u) => CORTAS.test(u.hostname) || (GOOGLE.test(u.hostname) && (/^\/maps/.test(u.pathname) || /^maps\./i.test(u.hostname) || u.searchParams.has('q')));
const url = (t) => { try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return /^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) ? u : null; } catch { return null; } };
/** El usuario de una liga de Instagram o Facebook. */
const cuenta = (liga) => String(/(?:instagram|facebook|fb)\.com\/(?:profile\.php\?id=)?([\w.]+)/i.exec(String(liga || ''))?.[1] || '').toLowerCase();
const limpio = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 160);

/** → { tipo: 'maps'|'facebook'|'instagram'|'web'|'nombre'|'vacio', url?, texto? }. El celular a veces comparte el nombre y el enlace juntos. */
export function leerEntrada(crudo) {
  const t = limpio(String(crudo || '').slice(0, 1200).replace(/[\u0000-\u001f]+/g, ' ')), todo = String(crudo || '').slice(0, 1200);
  const pega = /https?:\/\/\S+/i.exec(todo)?.[0].replace(/[)\].,;]+$/, '') || (/^\S+\.\S+$/.test(t) && !/@/.test(t) ? t : '');
  const u = pega && url(pega);
  if (u) {
    const texto = limpio(todo.replace(pega, ' '));
    if (esMaps(u)) return { tipo: 'maps', url: u.href, texto };
    if (/(^|\.)instagram\.com$/i.test(u.hostname)) { const x = urlInstagram(u.href); return x ? { tipo: 'instagram', url: x, texto } : { tipo: 'vacio' }; }
    if (/(^|\.)(facebook|fb)\.com$/i.test(u.hostname)) { const x = urlFacebook(u.href); return x ? { tipo: 'facebook', url: x, texto } : { tipo: 'vacio' }; }
    return { tipo: 'web', url: `https://${u.hostname.toLowerCase()}/`, texto };
  }
  if (/^@[a-z0-9._]{2,30}$/i.test(t)) return { tipo: 'instagram', url: urlInstagram(t), texto: '' };
  return norm(t).length >= 3 ? { tipo: 'nombre', texto: t } : { tipo: 'vacio' };
}

/** De un enlace largo de Google Maps → { texto, cerca: { latitude, longitude } | null } */
export function deMaps(href) {
  let u = url(href); if (!u) return { texto: '', cerca: null };
  if (/^consent\./i.test(u.hostname)) u = url(u.searchParams.get('continue')) || u;
  const lugar = /\/maps\/(?:place|search)\/([^/@?]+)/.exec(u.pathname)?.[1] || u.searchParams.get('q') || u.searchParams.get('query') || '';
  let texto = lugar; try { texto = decodeURIComponent(lugar.replace(/\+/g, ' ')); } catch { /* se queda como vino */ }
  // El punto exacto del lugar (!3d…!4d…) antes que el centro del mapa (@…).
  const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u.href) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(u.href), solo = /^\s*-?\d+\.\d+\s*,\s*-?\d+\.\d+\s*$/.test(texto);
  return { texto: solo ? '' : limpio(texto), cerca: m ? { latitude: Number(m[1]), longitude: Number(m[2]) } : null };
}
/** Sigue un enlace corto de Google sin salir nunca de Google: solo lee a dónde manda, no abre ninguna página. → enlace largo */
export async function abrirCorta(href, { pedir = fetch } = {}) {
  let u = url(href);
  for (let i = 0; i < 5 && u; i++) {
    if (!CORTAS.test(u.hostname)) return GOOGLE.test(u.hostname) ? u.href : null;
    const r = await pedir(`https://${u.host}${u.pathname}${u.search}`, { redirect: 'manual', signal: AbortSignal.timeout(8000) }), a = r.headers.get('location');
    if (!a) return null;
    try { u = new URL(a, u); } catch { return null; }
  }
  return null;
}

/** Las redes que dijo ser suyas al pegar el enlace. → { instagram?, facebook? } */
export function redesDe(crudo) { const e = leerEntrada(crudo); return e.tipo === 'instagram' ? { instagram: cuenta(e.url) } : e.tipo === 'facebook' ? { facebook: e.url } : {}; }

/* ---------------- Ciudad ---------------- */
const ESTADO = /^(ags|b\.? ?c\.?( ?s\.?)?|baja california( sur)?|camp|chis|chih|coah|col|cdmx|ciudad de mexico|dgo|gto|gro|hgo|jal|mex|mich|mor|nay|n\.? ?l|oax|pue|qro|q\.? ?r|s\.? ?l\.? ?p|sin|son|tab|tamps|tlax|ver|yuc|zac)\.?$/i;
/** "C. 60 491, Centro, 97000 Mérida, Yuc., México" → { ciudad: 'Mérida', estado: 'Yuc.' } */
export function ciudadDe(direccion) {
  const p = String(direccion || '').split(',').map((x) => x.trim()).filter(Boolean), sinCp = (x) => x.replace(/^\d{4,5}\s+/, '');
  const cp = p.findIndex((x) => /^\d{5}\s+\S/.test(x));
  if (cp >= 0) return { ciudad: sinCp(p[cp]), estado: p[cp + 1] && !/^m[eé]xico$/i.test(p[cp + 1]) ? p[cp + 1] : '' };
  const e = p.findIndex((x, i) => i > 0 && (ESTADO.test(x) || /^yucat[aá]n$/i.test(x)));
  return e > 0 ? { ciudad: sinCp(p[e - 1]), estado: p[e] } : { ciudad: '', estado: '' };
}
/** "Calle 60 #491, Centro": lo que hace falta para reconocer cuál es. */
export const donde = (direccion) => { const { ciudad } = ciudadDe(direccion), p = String(direccion || '').split(',').map((x) => x.trim()).filter((x) => x && !/^\d{5}\b/.test(x) && !/^m[eé]xico$/i.test(x) && !ESTADO.test(x) && x !== ciudad); return [...p.slice(0, 2), ciudad].filter(Boolean).join(', '); };

/* ---------------- Buscar ---------------- */
const CAMPO = 'id, place_id, nombre, tipo, giro, direccion, resenas, to_jsonb(n)->>\'web\' AS web, to_jsonb(n)->>\'maps_url\' AS maps_url, redes, to_jsonb(n)->\'redes_datos\'->\'ligas\' AS ligas';
const LLANO = `translate(lower(nombre || ' ' || coalesce(direccion,'')), 'áéíóúüñ''’', 'aeiouun')`;
const SU_NOMBRE = `translate(lower(nombre), 'áéíóúüñ''’', 'aeiouun')`;
const PRUEBA = `NOT coalesce((to_jsonb(n)->>'prueba')::boolean, false) AND coalesce(to_jsonb(n)->>'agencia','') = ''`; // ni los de prueba ni los clientes de una agencia
export const instagramDe = (n) => cuenta(n?.ligas?.instagram) || String((typeof n?.redes?.instagram === 'object' ? n.redes.instagram?.usuario : n?.redes?.instagram) || '').replace(/^.*instagram\.com\//i, '').replace(/^@|\/.*$/g, '').toLowerCase();
const deBase = (n) => ({ place_id: n.place_id, nombre: n.nombre, direccion: n.direccion || '', tipo: n.tipo || n.giro || '', resenas: Number(n.resenas) || 0, maps_url: n.maps_url || null, web: n.web || null, instagram: instagramDe(n) || null, facebook: n.ligas?.facebook || null });
const SOBRAN = new Set('de del la el los las y en the mexico mx'.split(' '));

/** Los que ya tenemos y podrían ser. No cuesta nada. → [lugar] */
export async function entreLosNuestros(e, texto, { q = pdb.q } = {}) {
  const filas = async (donde_, p, antes = '') => (await q(`SELECT ${CAMPO} FROM prospeccion.negocios n WHERE ${PRUEBA} AND ${donde_} ORDER BY ${antes}resenas DESC NULLS LAST LIMIT ${MAX_OPCIONES}`, p)).rows.map(deBase);
  if (e.tipo === 'instagram' || e.tipo === 'facebook') {
    const c = cuenta(e.url), red = e.tipo;
    return c ? (await filas(`(lower(to_jsonb(n)->'redes_datos'->'ligas'->>'${red}') LIKE $1 OR lower(coalesce(redes->>'${red}','')) LIKE $1)`, [`%${c.replace(/[%_\\]/g, '\\$&')}%`])).filter((n) => cuenta(n[red]) === c || n[red] === c) : [];
  }
  if (e.tipo === 'web') { const h = new URL(e.url).hostname.replace(/^www\./, ''); return filas(`lower(coalesce(to_jsonb(n)->>'web','')) ~ $1`, [`^(https?://)?(www\\.)?${h.replace(/\./g, '\\.')}(/|$)`]); }
  const suyo = new Set(norm(texto.split(',')[0]).replace(/ñ/g, 'n').split(' ')), w = norm(texto).replace(/ñ/g, 'n').split(' ').filter((x) => x.length > 1 && !SOBRAN.has(x)).slice(0, 8);
  // Primero el que lleva en el nombre lo que escribió antes de la coma, porque después va la ciudad: con "Café Montejo" salía antes un café más famoso de la colonia Francisco de Montejo.
  return w.length ? filas(w.map((_, i) => `${LLANO} LIKE $${i + 1}`).join(' AND '), w.map((x) => `%${x}%`), `(0 + ${w.map((x, i) => (suyo.has(x) ? `(${SU_NOMBRE} LIKE $${i + 1})::int` : '0')).join(' + ')}) DESC, `) : [];
}

/** Le pregunta a Google. Se paga por búsqueda. → [lugar] */
export async function enGoogle(texto, { cerca = null, pedir = fetch, gasto = pdb.gasto } = {}) {
  if (!KEY()) throw new Error('falta GOOGLE_PLACES_KEY');
  const r = await pedir('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': CAMPOS },
    body: JSON.stringify({ textQuery: texto, languageCode: 'es', regionCode: 'MX', pageSize: MAX_OPCIONES, ...(cerca ? { locationBias: { circle: { center: cerca, radius: 500 } } } : {}) }), signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Places: ${j?.error?.message || r.status}`);
  await gasto('google_places', 'búsqueda del analizador', COSTO_BUSQUEDA);
  return (j.places || []).filter((p) => p.id && p.displayName?.text && (p.businessStatus || 'OPERATIONAL') === 'OPERATIONAL').map((p) => ({ place_id: p.id, nombre: p.displayName.text, direccion: p.formattedAddress || '', tipo: p.primaryTypeDisplayName?.text || p.primaryType || '', resenas: p.userRatingCount || 0,
    maps_url: p.googleMapsUri || null, web: p.websiteUri || null, instagram: null, facebook: null }));
}

/**
 * Lo que mandó → { opciones: [lugar], de: 'base'|'google'|null, texto, falta? }.
 * `falta` dice qué pedirle si no se entendió. `google: true` se salta lo nuestro ("ninguno es el mío"). `permiso()` dice si todavía puede gastar.
 */
export async function buscar(crudo, { google = false, permiso = async () => true, q = pdb.q, pedir = fetch, gasto = pdb.gasto } = {}) {
  const e = leerEntrada(crudo);
  if (e.tipo === 'vacio') return { opciones: [], de: null, falta: 'entrada' };
  let texto = e.texto || '', cerca = null;
  if (e.tipo === 'maps') {
    const larga = CORTAS.test(new URL(e.url).hostname) ? await abrirCorta(e.url, { pedir }).catch(() => null) : e.url, m = larga ? deMaps(larga) : { texto: '', cerca: null };
    texto = m.texto || texto; cerca = m.cerca;
    if (!texto) return { opciones: [], de: null, falta: 'enlace' };
  } else if (e.tipo === 'web') texto ||= new URL(e.url).hostname.replace(/^www\./, '');
  else if (e.tipo !== 'nombre') texto ||= /^\d+$/.test(cuenta(e.url)) ? '' : cuenta(e.url).replace(/[._]+/g, ' ').trim();
  if (!google) { const l = await entreLosNuestros(e, texto, { q }); if (l.length) return { opciones: l, de: 'base', texto }; }
  if (!texto) return { opciones: [], de: null, falta: 'nombre' };
  if (!await permiso()) return { opciones: [], de: null, falta: 'limite', texto };
  let l = await enGoogle(texto, { cerca, pedir, gasto });
  if (e.tipo === 'web') { const h = (x) => { try { return new URL(x).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } }, suyos = l.filter((x) => h(x.web) === h(e.url)); if (suyos.length) l = suyos; }
  return { opciones: l.slice(0, MAX_OPCIONES), de: 'google', texto, ...(l.length ? {} : { falta: 'nombre' }) };
}
