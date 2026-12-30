// Redes de cada prospecto, de fondo y de uno en uno (13-dic-2026, pedido de Sebastián).
// Para los negocios que ya tienen propuesta (y los nuevos conforme se construyen):
//   1) Busca su Facebook e Instagram: primero los de su ficha de Google (Google My Business) y los que enlaza su propia
//      página; si no hay, los que trajo la prospección; y si tampoco, una búsqueda en internet.
//   2) Lee esas páginas públicas con el servicio extractor-redes (solo lectura: no inicia sesión, no sigue ni escribe).
//   3) Valida que sea el mismo negocio (teléfono, página web, o nombre + dirección/ciudad). Con duda, no se usa nada.
//   4) Guarda el logo, fotos de productos y promociones como materiales del negocio, pone el logo en el encabezado de
//      sus propuestas que no tengan uno, y arma entradas de blog con sus publicaciones (pasan al blog del sitio cuando paga).
// Variables: PROSPECCION_REDES_AUTO=0 lo apaga; PROSPECCION_REDES_PAUSA_MIN (3) entre negocios;
// PROSPECCION_REDES_EXCLUIR (folios separados por coma; por defecto wykczb, Café La Habana, en espera de confirmación);
// PROSPECCION_REDES_RESERVA_USD (3): no gasta si al tope mensual compartido del extractor le queda menos que esto.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ponerLogoEnHtml } from '../generador/logo_barra.js';
import { config } from '../config.js';
import * as pdb from './db.js';
import * as edb from '../entrevista/db.js';
import { pedirJSON } from '../entrevista/claude.js';
import { invokeClaude } from '../llm.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { textoParaBlog, tituloDe, slugDe, guardarEntradas } from '../panel/blog.js';

const PAUSA = () => Math.max(1, Number(process.env.PROSPECCION_REDES_PAUSA_MIN || 3)) * 60000;
const EXCLUIR = () => String(process.env.PROSPECCION_REDES_EXCLUIR ?? 'wykczb').split(',').map((x) => x.trim()).filter(Boolean);
const RESERVA = () => Number(process.env.PROSPECCION_REDES_RESERVA_USD || 3);
const activo = () => process.env.PROSPECCION_REDES_AUTO !== '0' && Boolean(config.extractorUrl && config.extractorApiKey);

// ---------- Ligas a redes ----------

const NO_PAGINA_FB = /^(sharer|share|plugins|tr|dialog|login|help|policies|privacy|groups|events|watch|marketplace|hashtag|photo\.php|story\.php|permalink\.php|l\.php|business|ads|pages\/create)$/i;
const NO_CUENTA_IG = /^(p|reel|reels|explore|accounts|stories|tv|direct|about|developer|legal)$/i;

/** Liga normalizada a una página de Facebook, o null. */
export function urlFacebook(u) {
  const m = String(u || '').trim().match(/^(?:https?:\/\/)?(?:www\.|m\.|web\.|es-la\.|business\.)?(?:facebook|fb)\.com\/(.+)$/i);
  if (!m) return null;
  const resto = m[1].split(/[?#]/)[0].replace(/\/+$/, '');
  if (/^profile\.php/i.test(m[1])) { const id = m[1].match(/[?&]id=(\d+)/); return id ? `https://www.facebook.com/profile.php?id=${id[1]}` : null; }
  const partes = resto.split('/').filter(Boolean);
  if (!partes.length || NO_PAGINA_FB.test(partes[0])) return null;
  if (partes[0].toLowerCase() === 'pages' && partes.length >= 2) return `https://www.facebook.com/${partes.slice(0, 3).join('/')}`;
  if (partes[0].toLowerCase() === 'people') return null;
  return `https://www.facebook.com/${partes[0]}`;
}

/** Liga normalizada a una cuenta de Instagram (acepta @usuario), o null. */
export function urlInstagram(u) {
  const s = String(u || '').trim();
  const usuario = /^@?[a-z0-9._]{2,30}$/i.test(s) && !s.includes('.com') ? s.replace(/^@/, '')
    : (s.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-z0-9._]{2,30})/i) || [])[1];
  if (!usuario || NO_CUENTA_IG.test(usuario)) return null;
  return `https://www.instagram.com/${usuario.toLowerCase()}/`;
}

/** Ligas a Facebook e Instagram que aparecen en el HTML de una página (la del propio negocio). */
export function ligasEnHtml(html) {
  const out = { facebook: null, instagram: null };
  for (const m of String(html || '').matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    const u = m[1].replace(/&amp;/g, '&');
    if (!out.facebook) out.facebook = urlFacebook(u);
    if (!out.instagram) out.instagram = urlInstagram(/instagram\.com/i.test(u) ? u : '');
  }
  return out;
}

/** Ligas que ya tenemos del negocio. confiable = vienen de su ficha de Google (no hace falta que coincida el nombre exacto). */
export function candidatosDe(n) {
  const out = { facebook: null, instagram: null, fuente: {} };
  const poner = (red, url, fuente) => { if (url && !out[red]) { out[red] = url; out.fuente[red] = fuente; } };
  // Las que dio el propio negocio por WhatsApp van antes que cualquier otra (anuncio_material.js).
  if (n?.redes?.facebook?.del_dueno) poner('facebook', urlFacebook(n.redes.facebook.url), 'el negocio');
  if (n?.redes?.instagram?.del_dueno) poner('instagram', urlInstagram(n.redes.instagram.usuario), 'el negocio');
  const web = String(n?.web || '');
  poner('facebook', urlFacebook(web), 'google');
  poner('instagram', /instagram\.com/i.test(web) ? urlInstagram(web) : null, 'google');
  const r = n?.redes || {};
  const fb = typeof r.facebook === 'string' ? r.facebook : r.facebook?.url;
  const ig = typeof r.instagram === 'string' ? r.instagram : (r.instagram?.usuario || r.instagram?.url);
  poner('facebook', urlFacebook(fb), 'prospeccion');
  poner('instagram', urlInstagram(ig), 'prospeccion');
  return out;
}

const esRedSocial = (u) => /(facebook|fb|instagram|tiktok|wa\.me|whatsapp|linktr\.ee|google\.|goo\.gl)/i.test(String(u || ''));

export async function ligasDeSuPagina(web, { fetchFn = fetch } = {}) {
  if (!web || esRedSocial(web)) return { facebook: null, instagram: null };
  const url = /^https?:\/\//i.test(web) ? web : `https://${web}`;
  try {
    const r = await fetchFn(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; IntivisoBot/1.0)' }, signal: AbortSignal.timeout(12000) });
    if (!r.ok || !/html/i.test(r.headers.get('content-type') || '')) return { facebook: null, instagram: null };
    return ligasEnHtml((await r.text()).slice(0, 800000));
  } catch { return { facebook: null, instagram: null }; }
}

async function buscarEnInternet(n, { invocar = invokeClaude } = {}) {
  const r = await invocar(null, {
    add_context_from_internet: true,
    prompt: `Busca la página oficial de Facebook y la cuenta oficial de Instagram de este negocio de México. Solo cuentan si son claramente de ESTE negocio (mismo nombre y misma ciudad, y de preferencia mismo teléfono o dirección). Si no estás seguro, deja la liga vacía. No inventes ligas.
Negocio: ${n.nombre}
Giro: ${n.giro || 'sin dato'}
Dirección: ${n.direccion || 'sin dato'}
Teléfono: ${n.telefono || n.celular || 'sin dato'}
Página web: ${n.web || 'sin dato'}`,
    response_json_schema: { type: 'object', properties: { facebook: { type: 'string' }, instagram: { type: 'string' }, certeza: { type: 'string', enum: ['alta', 'media', 'baja'] }, motivo: { type: 'string' } }, required: ['certeza'] },
  });
  if (r?.certeza !== 'alta') return { facebook: null, instagram: null, motivo: r?.motivo || null };
  return { facebook: urlFacebook(r.facebook), instagram: urlInstagram(r.instagram), motivo: r.motivo || null };
}

// ---------- ¿Es el mismo negocio? ----------

const sinAcentos = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'sa', 'cv', 'rl', 'the', 'and', 'mx', 'merida', 'mexico', 'yucatan', 'oficial', 'restaurante', 'cafe', 'bar', 'taller', 'clinica', 'consultorio', 'salon', 'estetica', 'tienda']);
const palabras = (s) => sinAcentos(s).replace(/[^a-z0-9ñ]+/g, ' ').split(' ').filter((w) => w.length > 1 && !VACIAS.has(w));
const ZONA_VACIA = new Set(['calle', 'centro', 'colonia', 'avenida', 'entre', 'numero', 'local', 'planta', 'baja', 'mexico', 'esquina', 'cruzamiento', 'fraccionamiento', 'privada']);
const diez = (s) => String(s || '').replace(/\D/g, '').slice(-10);
const dominio = (u) => { if (!String(u || '').trim()) return ''; try { return new URL(/^https?:/i.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

/** Qué tanto se parecen dos nombres (0 a 1): palabras importantes del nombre de Google que están en el otro. */
export function parecido(a, b) {
  const pa = palabras(a); const pb = palabras(b);
  if (!pa.length || !pb.length) return 0;
  const jb = pb.join(' ');
  const juntas = jb.replace(/ /g, '');
  const dentro = pa.filter((w) => pb.includes(w) || juntas.includes(w)).length;
  return dentro / pa.length;
}

/**
 * ¿Las redes leídas son del negocio? → { ok, por: [...], motivo }
 * confiable: las ligas salieron de su ficha de Google o de su propia página web.
 */
export function validar(n, res, { confiable = false } = {}) {
  const neg = res?.negocio || {}; const con = res?.contacto || {};
  const por = [];
  const tels = [n.telefono, n.celular].map(diez).filter((x) => x.length === 10);
  const suyos = [con.telefono, con.whatsapp].map(diez).filter((x) => x.length === 10);
  if (tels.some((t) => suyos.includes(t))) por.push('teléfono');
  const dw = dominio(n.web); const ds = dominio(con.sitio_web);
  if (dw && ds && !esRedSocial(n.web) && (dw === ds || dw.endsWith(`.${ds}`) || ds.endsWith(`.${dw}`))) por.push('página web');
  const nombreRedes = neg.nombre || '';
  const sim = Math.max(parecido(n.nombre, nombreRedes), parecido(nombreRedes, n.nombre));
  if (sim >= 0.6) por.push('nombre');
  const dir = sinAcentos(`${neg.direccion || ''} ${neg.ciudad || ''}`);
  const ciudad = sinAcentos(n.direccion).replace(/[^a-z0-9ñ]+/g, ' ').split(' ').filter((w) => w.length > 3 && !/^\d+$/.test(w) && !ZONA_VACIA.has(w));
  const lugar = ciudad.length && ciudad.some((w) => dir.includes(w));
  if (lugar) por.push('dirección');
  if (por.includes('teléfono') || por.includes('página web')) return { ok: true, por };
  if (confiable && (sim >= 0.3 || !nombreRedes)) return { ok: true, por: [...por, 'ficha de Google'] };
  if (sim >= 0.6 && lugar) return { ok: true, por };
  return { ok: false, por, motivo: `nombre ${Math.round(sim * 100)}% parecido${lugar ? ', misma zona' : ''}; sin teléfono ni web que coincidan` };
}

// ---------- Blog ----------

/** Publicaciones de sus redes → entradas de blog (las de texto con sustancia; con sus fotos ya rehospedadas). */
export function entradasDeRedes(res) {
  const out = [];
  const vistos = new Set();
  for (const p of res?.publicaciones || []) {
    const texto = textoParaBlog(p.texto || '');
    if (texto.replace(/\s+/g, ' ').length < 80) continue;
    const huella = sinAcentos(texto).replace(/[^a-z0-9]/g, '').slice(0, 80);
    if (vistos.has(huella)) continue; // la misma publicación en Facebook e Instagram va una vez
    vistos.add(huella);
    const origenId = `${p.fuente}:${p.id || p.clave}`;
    const publicada = p.fecha || new Date().toISOString();
    const titulo = tituloDe(texto, publicada);
    out.push({ origen: 'redes', origen_id: origenId, titulo, slug: slugDe(titulo, origenId), texto, publicada, fecha_real: Boolean(p.fecha),
      imagenes: (p.fotos || []).filter((u) => /^https:\/\//.test(u)).slice(0, 6), videos: [],
      redes: /^https:\/\//.test(p.liga || '') ? [{ red: p.fuente, url: p.liga }] : [] });
    if (out.length >= 12) break;
  }
  return out;
}

/**
 * Publicación estrella (16-dic-2026, calentamiento): la de más interacción pública (me gusta + 3 por comentario) entre las
 * de Instagram y Facebook; empate → la más reciente. → {fuente, liga, texto, fecha, me_gusta, comentarios} | null
 */
export function estrellaDeRedes(res) {
  const xs = (res?.destacadas || []).filter((p) => /^https:\/\//.test(String(p?.liga || '')));
  if (!xs.length) return null;
  const peso = (p) => Number(p.me_gusta || 0) + 3 * Number(p.comentarios || 0);
  return [...xs].sort((a, b) => peso(b) - peso(a) || String(b.fecha || '').localeCompare(String(a.fecha || '')))[0];
}

// ---------- Logo ----------

async function esLogo(url, nombre, { pedir = pedirJSON } = {}) {
  try {
    const r = await pedir({
      system: 'Revisas si una imagen sirve como logo de un negocio para ponerla en el encabezado de su página web.',
      contenido: [{ type: 'image', source: { type: 'url', url } }, { type: 'text', text: `Negocio: ${nombre}. ¿Esta imagen es su logo o marca (letras, símbolo o emblema del negocio)? Una foto de una persona, de comida, de un lugar o un paisaje NO es logo.` }],
      schema: { type: 'object', properties: { es_logo: { type: 'boolean' }, motivo: { type: 'string' } }, required: ['es_logo'] },
      max_tokens: 300, timeoutMs: 60000,
    });
    return Boolean(r?.es_logo);
  } catch (err) { console.error('[redes] revisar logo', err.message); return false; }
}

/** Pone el logo en un archivo de propuesta sin cambiar uno que ya tenga (guarda copia .orig la primera vez). */
export async function logoEnArchivo(archivo, { url, nombre, reemplazar = false }) {
  const html = await fs.readFile(archivo, 'utf8');
  const r = ponerLogoEnHtml(html, { url, nombre, reemplazar });
  if (!r.ok || r.html === html) return r;
  await fs.access(`${archivo}.orig`).catch(() => fs.writeFile(`${archivo}.orig`, html));
  await fs.writeFile(archivo, r.html);
  return r;
}

// ---------- Extractor ----------

async function api(ruta, opciones = {}) {
  const r = await fetch(`${config.extractorUrl}${ruta}`, { ...opciones, headers: { 'x-api-key': config.extractorApiKey, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => null);
  if (!r.ok && r.status !== 202) throw new Error(`extractor ${r.status}: ${j?.error || ''}`);
  return j;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function extraer(ligas, referencia) {
  const { id } = await api('/v1/extracciones', { method: 'POST', body: JSON.stringify({ facebook: ligas.facebook || undefined, instagram: ligas.instagram || undefined, referencia, max_fotos: 12, captura: false, forzar: true }) });
  for (let i = 0; i < 60; i++) { // hasta 15 minutos
    await espera(15000);
    const f = await api(`/v1/extracciones/${id}`);
    if (f?.estado === 'lista') return { id, resultado: f.resultado };
    if (f?.estado === 'sin_datos' || f?.estado === 'error') return { id, resultado: null, error: f.error || f.estado };
  }
  return { id, resultado: null, error: 'tardó más de 15 minutos' };
}

/** Hasta 40 publicaciones con sus likes y comentarios (23-dic-2026, para el tono de sus publicaciones del mes), de una lectura del extractor. */
export const destacadasDeLectura = (res) => (res?.destacadas || []).filter((p) => String(p?.texto || '').trim()).slice(0, 40).map((p) => ({ fuente: p.fuente, liga: p.liga || null, texto: String(p.texto).slice(0, 400), fecha: p.fecha || null, me_gusta: Number(p.me_gusta) || 0, comentarios: Number(p.comentarios) || 0 }));
/** Las de los negocios que se leyeron antes de guardarlas: el extractor conserva esa lectura (no vuelve a leer sus redes ni gasta). Se guardan. → [] si no hay */
export async function destacadasGuardadas(n, { leer = (id) => api(`/v1/extracciones/${id}`), q = pdb.q } = {}) {
  const l = destacadasDeLectura((await leer(n.redes_datos.extraccion))?.resultado);
  if (l.length) await q(`UPDATE prospeccion.negocios SET redes_datos = redes_datos || jsonb_build_object('destacadas', $2::jsonb) WHERE id=$1 AND redes_datos->>'extraccion' = $3`, [n.id, JSON.stringify(l), n.redes_datos.extraccion]);
  return l;
}

export const apifySinAcceso = (res, error) => /Apify[^·]*\b(401|402|403)\b|authentication token is not valid/i.test(`${(res?.avisos || []).join(' · ')} ${error || ''}`);

/** Lo que contestó Apify, para el registro: sin saldo (402) y clave mala (401) se arreglan distinto. */
export const motivoApify = (res, error) => (`${(res?.avisos || []).join(' · ')} ${error || ''}`.match(/Apify[^·]*\b40[123]\b[^·]*/)?.[0] || 'Apify sin acceso').trim().slice(0, 260);

// ---------- Base de datos ----------

let migrado = false;
export async function migrar() {
  if (migrado) return;
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS redes_estado text, ADD COLUMN IF NOT EXISTS redes_en timestamptz,
    ADD COLUMN IF NOT EXISTS redes_intentos int NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS redes_datos jsonb`);
  // 13-dic-2026: los primeros se leyeron con el token de Apify vencido (sin fotos ni publicaciones): se repiten.
  await pdb.q(`UPDATE prospeccion.negocios SET redes_estado='espera_apify' WHERE redes_en < '2026-12-13T20:30:00Z'
    AND (redes_datos->>'motivo' ILIKE '%apify%' OR (redes_estado='listo' AND (redes_datos->>'logo') IS NULL
      AND COALESCE((redes_datos->>'fotos')::int,0)=0 AND jsonb_array_length(COALESCE(redes_datos->'blog','[]'::jsonb))=0))`);
  migrado = true;
}
// Sin tocar "actualizado" (lo usan la cola de construcción y la de la operadora).
const marcar = (id, estado, datos) => pdb.q(`UPDATE prospeccion.negocios SET redes_estado=$2, redes_en=now(), redes_intentos=redes_intentos + CASE WHEN $2='error' THEN 1 ELSE 0 END,
  redes_datos=COALESCE($3::jsonb, redes_datos) WHERE id=$1`, [id, estado, datos ? JSON.stringify(datos) : null]);

/** Siguiente negocio: con propuesta, sin revisar (o con error reintentable); primero los aprobados y con más reseñas. */
async function siguiente() {
  return (await pdb.q(`SELECT * FROM prospeccion.negocios n
    WHERE ${pdb.SIN_AGENCIA('n')} AND opciones IS NOT NULL AND jsonb_array_length(opciones) > 0 AND token IS NOT NULL AND NOT (folio = ANY($1::text[]))
      AND (redes_estado IS NULL OR (redes_estado='espera_apify' AND redes_en < now() - interval '1 hour') OR (redes_estado='error' AND redes_intentos < 3 AND redes_en < now() - interval '6 hours'))
    ORDER BY (revision_estado='aprobada') DESC NULLS LAST, resenas DESC NULLS LAST, id LIMIT 1`, [EXCLUIR()])).rows[0] || null;
}

// ---------- Un negocio ----------

/** Busca, lee, valida y aprovecha las redes de un negocio. → { estado, ... } (y queda guardado en el negocio). */
export async function enriquecer(n, deps = {}) {
  const { ligasWeb = ligasDeSuPagina, buscar = buscarEnInternet, extraerFn = extraer, revisarLogo = esLogo } = deps;
  const c = candidatosDe(n);
  // La página de un cliente de agencia la escribe alguien de fuera: se abre con candado (agencias/red_segura.js).
  const web = await ligasWeb(n.web, n.agencia ? { fetchFn: (await import('../agencias/red_segura.js')).comoFetch } : {});
  if (web.facebook && !c.facebook) { c.facebook = web.facebook; c.fuente.facebook = 'su página web'; }
  if (web.instagram && !c.instagram) { c.instagram = web.instagram; c.fuente.instagram = 'su página web'; }
  if (!c.facebook && !c.instagram) {
    const b = await buscar(n).catch((err) => { console.error('[redes] búsqueda', n.folio, err.message); return {}; });
    if (b.facebook) { c.facebook = b.facebook; c.fuente.facebook = 'búsqueda'; }
    if (b.instagram) { c.instagram = b.instagram; c.fuente.instagram = 'búsqueda'; }
  }
  if (!c.facebook && !c.instagram) return { estado: 'sin_redes' };
  const ligas = { facebook: c.facebook, instagram: c.instagram };
  const { id: extraccion, resultado: res, error } = await extraerFn(ligas, `prospecto:${n.folio}`);
  // Sin acceso a Apify el extractor solo lee la portada pública (sin fotos ni publicaciones): se espera a que vuelva.
  if (apifySinAcceso(res, error)) return { estado: 'espera_apify', ligas, fuente: c.fuente, extraccion, motivo: motivoApify(res, error) };
  if (!res) return { estado: 'sin_datos', ligas, fuente: c.fuente, extraccion, error };
  // Confiable si todas las ligas que se leyeron vienen de Google, de su página web o de él mismo.
  const confiable = Object.entries(c.fuente).filter(([red]) => ligas[red]).every(([, f]) => ['google', 'su página web', 'el negocio'].includes(f));
  const v = validar(n, res, { confiable });
  if (!v.ok) return { estado: 'no_coincide', ligas, fuente: c.fuente, extraccion, motivo: v.motivo, nombre_redes: res.negocio?.nombre || null };

  const e = n.entrevista_id ? await edb.obtener(n.entrevista_id).catch(() => null) : null;
  const assets = e ? await edb.assetsDe(e.id) : [];
  const ya = new Set(assets.map((a) => a.url));
  let k = 0;
  const clave = () => `redes_${Date.now().toString(36)}_${++k}`;
  const datos = { ligas, fuente: c.fuente, extraccion, validado_por: v.por, nombre_redes: res.negocio?.nombre || null, logo: null, logo_en: [], fotos: 0, promociones: 0, blog: [] };

  // Logo: el de sus redes, si de verdad es un logo y la operadora no puso otro.
  const logo = res.logo?.url;
  // El que puso la operadora por el chat (prospeccion.negocios.logo_url) manda: no se toca.
  const logoOperadora = Boolean(n.logo_url) || assets.some((a) => a.tipo === 'logo' && a.origen === 'operadora' && a.usar !== false);
  if (logo && !logoOperadora && await revisarLogo(logo, n.nombre)) {
    datos.logo = logo;
    if (e && !ya.has(logo)) {
      const antes = assets.filter((a) => a.tipo === 'logo' && a.usar !== false);
      if (antes.length) await edb.actualizarAssets(e.id, antes.map((a) => ({ clave: a.clave, usar: false })));
      await edb.insertarAsset(e.id, { clave: clave(), tipo: 'logo', url: logo, mime: res.logo.mime || null, nota: 'Logo de sus redes', usar: true, origen: 'redes' });
    }
    // En el encabezado de sus propuestas que todavía no tienen imagen de logo.
    const { letraDe } = await import('./rutas.js');
    for (let i = 1; i <= (n.opciones || []).length; i++) {
      try {
        const r = await logoEnArchivo(path.join(DIR_PROPUESTAS, n.token, `${letraDe(n, i)}.html`), { url: logo, nombre: n.nombre, reemplazar: false });
        if (r.ok && r.como !== 'ya_tenia') datos.logo_en.push(i);
      } catch (err) { if (err.code !== 'ENOENT') console.error('[redes] logo en propuesta', n.folio, i, err.message); }
    }
  }
  // Fotos de productos/trabajos y promociones (quedan para cuando se regenere o se arme su sitio).
  if (e) {
    for (const f of (res.fotos || []).slice(0, 12)) {
      if (!f?.url || ya.has(f.url)) continue;
      const tipo = /producto|platillo|comida|bebida/i.test(`${f.tipo || ''} ${f.descripcion || ''}`) ? 'foto_producto' : 'foto_trabajo';
      await edb.insertarAsset(e.id, { clave: clave(), tipo, url: f.url, mime: f.mime || null, nota: `De su ${f.fuente || 'red social'}${f.descripcion ? `: ${String(f.descripcion).slice(0, 160)}` : ''}`, usar: true, origen: 'redes' });
      ya.add(f.url); datos.fotos++;
    }
    for (const p of (res.promociones || []).slice(0, 6)) {
      if (!p?.url || ya.has(p.url)) continue;
      await edb.insertarAsset(e.id, { clave: clave(), tipo: 'foto_otro', url: p.url, mime: p.mime || null, nota: `Promoción en su ${p.fuente || 'red social'}${p.descripcion ? `: ${String(p.descripcion).slice(0, 160)}` : ''}`, usar: false, origen: 'redes' });
      ya.add(p.url); datos.promociones++;
    }
  }
  datos.blog = entradasDeRedes(res);
  datos.estrella = estrellaDeRedes(res);
  datos.destacadas = destacadasDeLectura(res);
  return { estado: 'listo', ...datos };
}

/** Uno en particular, sin esperar su turno de la fila de fondo (anuncio_produccion.js). Con el mismo tope de gasto. → estado */
export async function enriquecerYa(n) {
  if (!activo()) return { estado: 'apagado' };
  await migrar();
  const p = await hayPresupuesto();
  if (!p.ok) return { estado: 'sin_presupuesto' };
  let r;
  try { r = await enriquecer(n); } catch (err) { r = { estado: 'error', error: String(err.message || err).slice(0, 300) }; }
  await marcar(n.id, r.estado, { ...r, estado: undefined, en: new Date().toISOString() });
  return r;
}

/** Las entradas de blog de redes pasan al blog del sitio cuando el negocio ya tiene sitio en vivo. → cuántas nuevas. */
/** Entradas que logo_propuestas.blogDeRedes dejó en negocios.blog_pendiente, al formato del blog del sitio. */
export function entradasPendientes(lista) {
  const out = [];
  for (const [k, e] of (Array.isArray(lista) ? lista : []).entries()) {
    const texto = String(e?.texto || '').trim();
    const titulo = String(e?.titulo || '').trim();
    if (!texto || !titulo) continue;
    const origenId = `pendiente:${e.permalink || k}`;
    out.push({ origen: 'redes', origen_id: origenId, titulo, slug: slugDe(titulo, origenId), texto, publicada: e.publicada || new Date().toISOString(),
      imagenes: /^https:\/\//.test(String(e.imagen || '')) ? [e.imagen] : [], videos: [],
      redes: /^https:\/\//.test(String(e.permalink || '')) ? [{ red: e.fuente || 'instagram', url: e.permalink }] : [] });
  }
  return out;
}

/**
 * Cuando el negocio ya tiene sitio en vivo (compró), pasa a su blog lo que se armó de sus redes: lo de este proceso
 * (redes_datos.blog) y lo que dejó el chat de revisión (blog_pendiente). Una sola vez por negocio.
 */
export async function pasarBlogs({ q = pdb.q, guardar = guardarEntradas, sitioDe = sitioVivoDe } = {}) {
  await q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS blog_pendiente jsonb`).catch(() => {});
  const rs = (await q(`SELECT id, folio, entrevista_id, dominio_elegido, redes_datos, blog_pendiente FROM prospeccion.negocios
    WHERE (jsonb_array_length(COALESCE(redes_datos->'blog','[]'::jsonb)) > 0 OR jsonb_array_length(COALESCE(blog_pendiente,'[]'::jsonb)) > 0)
      AND (redes_datos->>'blog_sitio') IS NULL LIMIT 50`)).rows;
  let nuevas = 0;
  for (const n of rs) {
    const sitio = await sitioDe(n).catch(() => null);
    if (!sitio) continue;
    const entradas = [...(n.redes_datos?.blog || []), ...entradasPendientes(n.blog_pendiente)];
    nuevas += await guardar(sitio, entradas);
    await q(`UPDATE prospeccion.negocios SET redes_datos = COALESCE(redes_datos,'{}'::jsonb) || jsonb_build_object('blog_sitio', $2::int) WHERE id=$1`, [n.id, sitio]);
    console.log(`[redes] blog ${n.folio} → sitio ${sitio} (${entradas.length} entradas)`);
  }
  return nuevas;
}

async function sitioVivoDe(n) {
  const r = await edb.q(`SELECT id FROM sitios_vivos WHERE estado='activo' AND (entrevista_id=$1 OR ($2::text IS NOT NULL AND dominio=lower($2))) ORDER BY id LIMIT 1`, [n.entrevista_id || null, n.dominio_elegido || null]);
  return r.rows[0]?.id || null;
}

// ---------- De fondo ----------

async function hayPresupuesto() {
  try {
    const g = await api('/v1/gasto');
    return { ok: g?.disponible_usd == null || Number(g.disponible_usd) >= RESERVA(), disponible: g?.disponible_usd };
  } catch (err) { return { ok: false, error: err.message }; }
}

/**
 * Si hay negocios esperando a Apify y el extractor ya lee el uso de Apify (la clave sirve), los vuelve a poner en fila
 * en ese momento, sin esperar la hora. → cuántos.
 */
export async function despertarApify({ q = pdb.q, gasto = () => api('/v1/gasto') } = {}) {
  const n = Number((await q(`SELECT count(*)::int AS n FROM prospeccion.negocios WHERE redes_estado='espera_apify'`)).rows[0]?.n || 0);
  if (!n) return 0;
  const g = await gasto().catch(() => null);
  if (g?.apify_leido !== true) return 0;
  await q(`UPDATE prospeccion.negocios SET redes_en = now() - interval '2 hours' WHERE redes_estado='espera_apify'`);
  console.log(`[redes] la clave de Apify responde: ${n} negocios vuelven a la fila`);
  return n;
}

let corriendo = false;
let ultimo = null;
/** Revisa un negocio (el siguiente). → resumen para el registro. */
export async function unPaso() {
  if (corriendo) return { ocupado: true };
  corriendo = true;
  try {
    await migrar();
    await pasarBlogs().catch((err) => console.error('[redes] blog', err.message));
    await despertarApify().catch((err) => console.error('[redes] apify', err.message));
    const n = await siguiente();
    if (!n) return { nada: true };
    const p = await hayPresupuesto();
    if (!p.ok) { console.log(`[redes] en pausa: al tope del extractor le quedan ${p.disponible ?? '?'} USD${p.error ? ` (${p.error})` : ''}`); return { sin_presupuesto: true }; }
    console.log(`[redes] folio ${n.folio} (${n.nombre}): buscando redes`);
    let r;
    try { r = await enriquecer(n); } catch (err) { r = { estado: 'error', error: String(err.message || err).slice(0, 300) }; }
    await marcar(n.id, r.estado, { ...r, estado: undefined, en: new Date().toISOString() });
    if (r.estado === 'espera_apify') { console.log(`[redes] en pausa: ${r.motivo}; se reintenta cada hora`); return { sin_presupuesto: true, apify: false }; }
    ultimo = { folio: n.folio, nombre: n.nombre, ...r, blog: r.blog?.length };
    console.log(`[redes] folio ${n.folio} (${n.nombre}): ${r.estado}`, JSON.stringify({ ligas: r.ligas, fuente: r.fuente, por: r.validado_por, motivo: r.motivo || r.error, logo: Boolean(r.logo), logo_en: r.logo_en, fotos: r.fotos, promociones: r.promociones, blog: r.blog?.length }));
    return ultimo;
  } finally { corriendo = false; }
}

let reloj = null;
export function iniciarRedes() {
  if (reloj || process.env.NODE_ENV === 'test') return;
  if (!activo()) { console.log('[redes] apagado (PROSPECCION_REDES_AUTO=0 o sin extractor)'); return; }
  const ciclo = async () => {
    let r = {};
    try { r = await unPaso(); } catch (err) { console.error('[redes] paso', err.message); }
    // Sin pendientes o sin presupuesto: vuelve a mirar en 30 minutos; si no, el siguiente negocio tras la pausa.
    reloj = setTimeout(ciclo, r.nada || r.sin_presupuesto ? 30 * 60000 : PAUSA());
    reloj.unref?.();
  };
  reloj = setTimeout(ciclo, 90000);
  reloj.unref?.();
  console.log(`[redes] de fondo: un negocio cada ${PAUSA() / 60000} min; fuera: ${EXCLUIR().join(', ') || 'ninguno'}`);
}

/** Para la página de estado: conteos y los últimos revisados. */
export async function estadoRedes() {
  await migrar();
  const conteos = (await pdb.q(`SELECT COALESCE(redes_estado,'pendiente') estado, count(*)::int n FROM prospeccion.negocios
    WHERE opciones IS NOT NULL AND jsonb_array_length(opciones) > 0 AND token IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`)).rows;
  const ultimos = (await pdb.q(`SELECT folio, nombre, redes_estado estado, redes_en en, redes_datos->'ligas' ligas, redes_datos->'validado_por' validado_por,
      redes_datos->>'motivo' motivo, (redes_datos->>'logo') IS NOT NULL logo, redes_datos->'logo_en' logo_en, redes_datos->'fotos' fotos,
      redes_datos->'promociones' promociones, jsonb_array_length(COALESCE(redes_datos->'blog','[]'::jsonb)) blog
    FROM prospeccion.negocios WHERE redes_estado IS NOT NULL ORDER BY redes_en DESC LIMIT 20`)).rows;
  return { activo: activo(), pausa_min: PAUSA() / 60000, excluidos: EXCLUIR(), conteos, ultimos, ultimo };
}
