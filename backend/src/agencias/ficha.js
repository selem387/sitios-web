// Qué se sabe de un cliente a partir de lo que pegó su agencia (29-dic-2026). Dos momentos:
//   investigar() → quién podría ser: los negocios de Google que coinciden, o lo que dice su enlace si no está en Google.
//   completar()  → ya elegido, junta el resto: ficha de Google, su página y sus redes. Nada se inventa, y la agencia lo revisa antes de generar.
import * as pdb from '../prospectos/db.js';
import { buscar as buscarNegocio, ciudadDe } from '../analizador/lugares.js';
import { abrir } from './red_segura.js';
import { leerEntrada, ligaDeRed, PRESTADA, REDES, urlTiktok, urlX, urlYoutube, usuarioDicho } from './entrada.js';
import { urlFacebook, urlInstagram } from '../prospectos/redes_enriquecer.js';
import { invokeClaude } from '../llm.js';

const KEY = () => process.env.GOOGLE_PLACES_KEY || '';
export const limpio = (s, max = 200) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', uuml: 'ü', iexcl: '¡', iquest: '¿', copy: '©', reg: '®', ndash: '-', mdash: '-', bull: '·' };
export const sinEntidades = (t) => String(t || '').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, x) => { if (x[0] !== '#') return ENT[x] ?? m; const n = /^#x/i.test(x) ? parseInt(x.slice(2), 16) : Number(x.slice(1)); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' '; });
/** Diez dígitos de México, o '' si no lo son. */
export const diez = (t) => { const d = String(t || '').replace(/\D/g, '').replace(/^(?:00)?521?(?=\d{10}$)/, ''); return d.length === 10 ? d : ''; };

const atributos = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), sinEntidades(m[2] ?? m[3] ?? m[4])]));
function deJsonLd(html) {
  const out = [];
  const junta = (x) => { if (Array.isArray(x)) x.forEach(junta); else if (x && typeof x === 'object') { out.push(x); junta(x['@graph']); } };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { junta(JSON.parse(m[1])); } catch { /* mal escrito */ } }
  const esNegocio = (x) => /Business|Organization|Restaurant|Cafe|Store|Dentist|Physician|Clinic|Salon|Hotel|Lodging|Agent|Service|School|Bakery|Bar\b/i.test([].concat(x['@type'] || []).join(' '));
  return out.find((x) => esNegocio(x) && x.name && (x.address || x.telephone)) || out.find((x) => esNegocio(x) && x.name) || null;
}
/** Lo que dice de sí mismo un sitio o un perfil público. → { nombre, descripcion, telefono, direccion, redes, fotos, texto } */
export function leerPagina(html, base) {
  const h = String(html || '').slice(0, 2_000_000), meta = {};
  for (const m of h.matchAll(/<meta\b[^>]*>/gi)) { const a = atributos(m[0]), k = (a.property || a.name || '').toLowerCase(); if (k && a.content && !meta[k]) meta[k] = limpio(a.content, 600); }
  const ld = deJsonLd(h), titulo = limpio(sinEntidades(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h)?.[1]), 200), url = (u) => { try { const x = new URL(sinEntidades(u), base); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
  const redes = {}, tels = [], visible = h.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const m of visible.matchAll(/<a\b[^>]*>/gi)) {
    const u = atributos(m[0]).href || '';
    if (/^tel:/i.test(u)) { const d = diez(u); if (d) tels.push({ d, wa: false }); continue; }
    const wa = /(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?[^"']*?phone=|whatsapp:\/\/send\?phone=)\+?(\d{10,15})/i.exec(u);
    if (wa) { const d = diez(wa[1]); if (d) tels.push({ d, wa: true }); continue; }
    if (!/^https?:/i.test(u)) continue;
    for (const [red, f] of [['instagram', (x) => (/instagram\.com/i.test(x) ? urlInstagram(x) : null)], ['facebook', urlFacebook], ['tiktok', urlTiktok], ['x', urlX], ['youtube', urlYoutube]]) if (!redes[red]) { const l = f(u); if (l) redes[red] = l; }
  }
  const dir = typeof ld?.address === 'object' && ld.address ? [ld.address.streetAddress, ld.address.addressLocality, ld.address.addressRegion].filter((x) => typeof x === 'string') : typeof ld?.address === 'string' ? [ld.address] : [];
  const fotos = [], vistas = new Set();
  const foto = (u, a = {}) => { const x = u && url(u); if (!x || /\.(svg|gif|ico)(\?|$)|sprite|pixel|logo|icon|avatar|placeholder|1x1|badge/i.test(x) || Number(a.width || 999) < 300 || Number(a.height || 999) < 200) return; const k = x.split('?')[0]; if (!vistas.has(k)) { vistas.add(k); fotos.push(x); } };
  foto(meta['og:image']);
  for (const m of visible.matchAll(/<img\b[^>]*>/gi)) { const a = atributos(m[0]), mejor = (a.srcset || a['data-srcset'] || '').split(',').map((x) => x.trim().split(/\s+/)).sort((x, y) => parseInt(y[1] || 0) - parseInt(x[1] || 0))[0]?.[0]; foto(mejor || a['data-src'] || a.src, a); if (fotos.length >= 14) break; }
  const texto = limpio(sinEntidades(h.replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')), 6000);
  return { nombre: limpio(typeof ld?.name === 'string' ? ld.name : meta['og:site_name'] || '', 120) || null, titulo: meta['og:title'] || titulo || null, descripcion: meta['og:description'] || meta.description || null,
    telefono: (tels.find((x) => x.wa) || tels[0])?.d || diez(typeof ld?.telephone === 'string' ? ld.telephone : '') || null, whatsapp: tels.find((x) => x.wa)?.d || null, direccion: limpio(dir.join(', '), 240) || null, redes, fotos, imagen: meta['og:image'] ? url(meta['og:image']) : null, texto };
}
/** "Café Luna (@cafeluna) • Fotos y videos de Instagram", "Café Luna - YouTube", "Café Luna | TikTok" → "Café Luna" */
export function nombreDeTitulo(t) {
  let x = limpio(t, 200).replace(/\s*[([]?@[\w.]+[)\]]?.*$/, '').replace(/\s*(?:[|•·–—-]|\bon\b|\ben\b)\s*(?:instagram|facebook|youtube|tiktok|x|twitter)\b.*$/i, '').replace(/\s+[|•·–—-]\s+.*$/, '').trim();
  if (/^(instagram|facebook|youtube|tiktok|x|twitter|log ?in|inicia(r)? sesi[oó]n|home|inicio|error.*|page not found|just a moment.*|attention required.*|access denied|403.*|404.*)$/i.test(x)) x = '';
  return x.length >= 2 ? x : '';
}

async function pagina(url, D) {
  try { const r = await D.abrir(url); return r.status < 400 && /html/.test(r.tipo) ? { ...leerPagina(r.cuerpo.toString('utf8'), r.url), final: r.url } : null; }
  catch (e) { D.log(`no se pudo abrir ${new URL(url).hostname}: ${e.message}`); return null; }
}
/** Lo que gastan las agencias va en su propia cuenta. */
export const gastoAgencias = (proveedor, concepto, usd) => pdb.gasto('agencias', `${proveedor}: ${concepto}`, usd);
const deps = (d = {}) => ({ abrir, buscar: buscarNegocio, pedir: fetch, invocar: invokeClaude, gasto: gastoAgencias, permiso: async () => true, log: (t) => console.log(`[agencias] ${t}`), ...d });

/**
 * Primer momento. → { tipo, texto, opciones: [lugar de Google], datos: { nombre, web, redes, … }, falta? }
 * falta: 'entrada' (no se entendió), 'perfil' (la liga es de una publicación, no de la cuenta), 'nombre' (hace falta decir cómo se llama), 'limite'.
 */
export async function investigar(crudo, { ciudad = '', ...d } = {}) {
  const D = deps(d);
  let e = leerEntrada(crudo);
  const pega = /https?:\/\/\S+/i.exec(String(crudo || ''))?.[0];
  // Lo que comparte el celular desde TikTok o desde la ficha de Google es un enlace corto: se mira a dónde manda.
  if ((e.falta === 'perfil' && e.red === 'tiktok' && pega) || (e.tipo === 'google' && /(^|\.)g\.page$/.test(new URL(e.url).hostname))) {
    const r = await D.abrir(pega || e.url).catch(() => null), x = r && leerEntrada(r.url);
    if (x && x.tipo !== 'vacio' && x.tipo !== 'web') e = { ...x, texto: x.texto || e.texto };
  }
  const datos = { nombre: '', web: null, redes: {}, ciudad: limpio(ciudad, 80) };
  // El enlace corto no llevó a su ficha: de ahí no sale cómo se llama, y buscar "g.page" trae negocios que no son.
  if (e.tipo === 'google' && !e.texto && /(^|\.)g\.page$|^business\.google\.com$/.test(new URL(e.url).hostname)) return { tipo: 'google', texto: '', opciones: [], datos, falta: 'nombre' };
  if (e.tipo === 'vacio') return { tipo: 'vacio', texto: '', opciones: [], datos, falta: e.falta || 'entrada', red: e.red };
  let texto = e.texto;
  if (e.tipo === 'web' || ['tiktok', 'x', 'youtube'].includes(e.tipo)) {
    const p = await pagina(e.url, D), prestada = e.tipo === 'web' && PRESTADA.test(new URL(e.url).hostname);
    if (e.tipo === 'web') Object.assign(datos, { web: prestada ? null : e.url, telefono: p?.telefono || null, whatsapp: p?.whatsapp || null, direccion: p?.direccion || null, redes: p?.redes || {}, fotos: p?.fotos || [], descripcion: p?.descripcion || null, texto: p?.texto?.slice(0, 4000) || null });
    else Object.assign(datos, { redes: { [e.tipo]: e.url }, descripcion: p?.descripcion || null });
    datos.nombre = texto || p?.nombre && e.tipo === 'web' && !prestada && p.nombre || nombreDeTitulo(p?.titulo) || (e.tipo === 'web' && !prestada ? '' : usuarioDicho(e.url));
    texto ||= datos.nombre || (e.tipo === 'web' && new URL(e.url).hostname.replace(/^www\./, '').replace(/\.[a-z.]+$/, '').replace(/-/g, ' ')) || '';
  } else if (REDES.includes(e.tipo)) { datos.redes = { [e.tipo]: e.url }; datos.nombre = texto || usuarioDicho(e.url); texto = datos.nombre; } else if (e.tipo === 'nombre') datos.nombre = limpio(texto.split(',')[0], 120);
  // En Google, con su ciudad: "Café Luna" hay en todas partes. Los nuestros no se miran: son de otros y la agencia no tiene por qué verlos.
  const conCiudad = (t) => limpio([t, ciudad && !t.toLowerCase().includes(String(ciudad).toLowerCase()) ? ciudad : ''].filter(Boolean).join(', '), 200);
  if (e.tipo !== 'google' && !texto) return { tipo: e.tipo, texto, opciones: [], datos, falta: 'nombre' };
  if (!await D.permiso()) return { tipo: e.tipo, texto, opciones: [], datos, falta: 'limite' };
  let r;
  try { r = await D.buscar(e.tipo === 'google' ? crudoGoogle(e) : conCiudad(texto), { google: true, pedir: D.pedir, gasto: D.gasto }); }
  catch (x) { D.log(`Google: ${x.message}`); r = { opciones: [], falta: 'google' }; }
  let opciones = r.opciones || [];
  if (e.tipo === 'web' && datos.web) { const h = (x) => { try { return new URL(x).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } }, suyos = opciones.filter((x) => h(x.web) === h(e.url)); if (suyos.length) opciones = suyos; }
  if (e.tipo === 'google') datos.nombre = r.texto || '';
  return { tipo: e.tipo, texto: r.texto || texto, opciones, datos, ...(opciones.length || datos.nombre ? {} : { falta: 'nombre' }) };
}
const crudoGoogle = (e) => `${e.texto ? `${e.texto} ` : ''}${e.url}`;

/* ---------------- Segundo momento ---------------- */
const CAMPOS = 'id,displayName,photos,regularOpeningHours,reviews,editorialSummary,primaryTypeDisplayName,primaryType,types,servesBreakfast,servesCoffee,servesVegetarianFood,delivery,takeout,dineIn,outdoorSeating,reservable,addressComponents,formattedAddress,nationalPhoneNumber,internationalPhoneNumber,websiteUri,googleMapsUri,rating,userRatingCount';
export const COSTO_FICHA = 0.025;
/** Su ficha de Google, con teléfono y página. */
export async function fichaDeGoogle(placeId, { pedir = fetch, gasto = gastoAgencias } = {}) {
  if (!KEY()) throw new Error('falta GOOGLE_PLACES_KEY');
  if (!/^[\w-]{10,200}$/.test(String(placeId))) throw new Error('ficha de Google no válida');
  const r = await pedir(`https://places.googleapis.com/v1/places/${placeId}?languageCode=es`, { headers: { 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': CAMPOS }, signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Places: ${j?.error?.message || r.status}`);
  await gasto('google_places', 'ficha del cliente de una agencia', COSTO_FICHA);
  return j;
}
const ESQUEMA_REDES = { type: 'object', properties: { web: { type: 'string' }, instagram: { type: 'string' }, facebook: { type: 'string' }, tiktok: { type: 'string' }, x: { type: 'string' }, youtube: { type: 'string' }, a_que_se_dedica: { type: 'string' }, certeza: { type: 'string', enum: ['alta', 'media', 'baja'] } }, required: ['certeza'] };
/** Lo que falte de sus redes y su página, buscado en internet. Solo cuenta si está seguro de que es el mismo negocio. */
async function enInternet(c, D) {
  let reloj;
  const tarde = new Promise((_, no) => { reloj = setTimeout(() => no(new Error('tardó demasiado')), 90000); reloj.unref?.(); });
  const r = await Promise.race([tarde, D.invocar(null, { add_context_from_internet: true, response_json_schema: ESQUEMA_REDES, prompt: `Busca en internet la página web y las cuentas oficiales (Instagram, Facebook, TikTok, X y YouTube) de este negocio de México. Solo cuentan si son claramente de ESTE negocio: mismo nombre y misma ciudad, y de preferencia mismo teléfono, dirección o enlaces entre sí. Deja vacío lo que no encuentres o no sepas con seguridad. No inventes ligas.
"a_que_se_dedica": en 2 a 6 palabras, solo si lo viste en alguna de esas páginas.
Negocio: ${c.nombre}
Ciudad: ${c.ciudad || 'sin dato'}
Dirección: ${c.direccion || 'sin dato'}
Teléfono: ${c.telefono || 'sin dato'}
Lo que ya tenemos: ${[c.web, ...Object.values(c.redes || {})].filter(Boolean).join(' ') || 'nada'}` })]).finally(() => clearTimeout(reloj));
  if (r?.certeza !== 'alta') return null;
  return r;
}
const comp = (g, t) => g?.addressComponents?.find((x) => x.types?.includes(t))?.longText || '';

/** Le suma lo que dice su página. Lo que ya se sabía manda. */
async function conSuPagina(c, D) {
  const p = await pagina(c.web, D);
  if (p) { c.descripcion ||= p.descripcion; c.texto = p.texto.slice(0, 4000); c.fotos = p.fotos; c.telefono ||= p.telefono; c.whatsapp ||= p.whatsapp; c.direccion ||= p.direccion; for (const [red, l] of Object.entries(p.redes)) if (!c.redes[red]) { c.redes[red] = l; c.de[red] = 'web'; } }
  return c;
}
/** La agencia corrigió cuál es su página: se lee la nueva. Sus redes no se tocan, porque la agencia ya las revisó. */
export async function releer(datos, d = {}) {
  const c = await conSuPagina({ ...datos, redes: { ...(datos.redes || {}) }, de: { ...(datos.de || {}) } }, deps(d));
  return { ...c, redes: datos.redes || {}, de: datos.de || {}, whatsapp: datos.whatsapp || null, texto: c.texto || ' ' };
}

/** Junta todo. datos: lo de investigar(); lugar: el de Google que eligió, o null. → datos completos para que la agencia los revise */
export async function completar(datos, lugar, d = {}) {
  const D = deps(d), c = { ...datos, redes: { ...(datos.redes || {}) }, de: { ...(datos.de || {}) } };
  for (const red of Object.keys(c.redes)) c.de[red] ||= 'agencia';
  if (lugar) {
    const g = await fichaDeGoogle(lugar.place_id, D).catch((e) => { D.log(`ficha: ${e.message}`); return null; });
    c.google = g; c.place_id = lugar.place_id;
    c.nombre = limpio(g?.displayName?.text || lugar.nombre, 120);
    c.direccion = limpio(g?.formattedAddress || lugar.direccion, 240);
    c.ciudad = comp(g, 'locality') || ciudadDe(c.direccion).ciudad || c.ciudad || ''; c.estado = comp(g, 'administrative_area_level_1') || '';
    c.giro = limpio(g?.primaryTypeDisplayName?.text || lugar.tipo, 80); c.telefono ||= diez(g?.nationalPhoneNumber || g?.internationalPhoneNumber) || null;
    c.maps_url = g?.googleMapsUri || lugar.maps_url || null; c.rating = g?.rating || null; c.resenas = g?.userRatingCount || lugar.resenas || 0;
    const w = g?.websiteUri || lugar.web || '';
    // Muchos ponen su Instagram o su Facebook como página.
    let esRed = false;
    for (const red of REDES) { const l = w && /^https?:/i.test(w) ? ligaDeRed(red, w) : null; if (l) { esRed = true; if (!c.redes[red]) { c.redes[red] = l; c.de[red] = 'google'; } } }
    if (w && !esRed && !c.web) { c.web = w; c.de.web = 'google'; }
  }
  if (c.web && !c.texto) await conSuPagina(c, D);
  if (c.nombre && (!c.web || !c.redes.instagram || !c.redes.facebook || !c.giro) && await D.permiso()) {
    const r = await enInternet(c, D).catch((e) => { D.log(`búsqueda en internet: ${e.message}`); return null; });
    if (r) {
      for (const red of REDES) { const l = !c.redes[red] && r[red] ? ligaDeRed(red, r[red]) : null; if (l) { c.redes[red] = l; c.de[red] = 'internet'; } }
      if (!c.web && /^https?:\/\/[^\s"<>]+\.[a-z]{2,}/i.test(r.web || '') && !REDES.some((red) => ligaDeRed(red, r.web))) { c.web = r.web.slice(0, 300); c.de.web = 'internet'; }
      c.giro ||= limpio(r.a_que_se_dedica, 80);
    }
  }
  c.ciudad = limpio(c.ciudad, 80); c.whatsapp ||= null; c.giro = limpio(c.giro, 80);
  return c;
}
