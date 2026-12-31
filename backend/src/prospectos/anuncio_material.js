// Lo que manda el negocio que llega por el anuncio: su Instagram y sus fotos (28-dic-2026). Sebastián, por voz: "dame la liga de tu red social,
// el nombre de tu cuenta de Instagram, algo así, ¿no?". Se le pide UNA vez, cuando ya se sabe cuál es su negocio, y sin obligarlo: si no manda
// nada se sigue con lo de Google. Cómo se le pregunta está en anuncio_platica.js.
// - Las fotos se bajan al llegar (la liga de WhatsApp caduca) y quedan en su fila. Al hacerle sus páginas pasan a su material, con origen
//   'anuncio': entran en sus páginas y en sus publicaciones.
// - Las que llegan cuando ya se están haciendo sus publicaciones, o después de mandarle su liga, también se guardan (origen 'dueno', como las que
//   sube en su calendario). Después de su liga se le pregunta si se rehacen publicaciones con ellas: solo con el
//   interruptor 'anuncio_rehacer', que nace apagado (mes/fotos_anuncio.js).
// - Se empieza en cuanto confirma cuál es su negocio (30-dic-2026). Si antes de eso ya estaba mandando fotos se le espera: CALMA_MIN después de la
//   última, y nunca más de ESPERA_MAX.
// - Su Instagram se usa como si estuviera en su ficha de Google. Leerlo necesita saldo en Apify; mientras no haya, queda guardado.
import * as pdb from './db.js';
import { medirTodo } from '../medidor.js';
import { urlFacebook, urlInstagram } from './redes_enriquecer.js';
import { parecido } from './anuncio_lugares.js';

export const CALMA_MIN = 5, ESPERA_MAX = 45;
const MIN = 60000;
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------------- Su página de Facebook ---------------- */

// "Copiar enlace" (31-dic-2026) no da el nombre de la página: da facebook.com/share/XXXX/?mibextid=…, y según el teléfono m.facebook.com, fb.me o
// profile.php?id=…. El de share se resuelve siguiendo su redirección. /share/p/, /share/r/ y /share/v/ son una publicación, un reel y un video.
const DE_FACEBOOK = /^(?:[a-z0-9-]+\.)*(?:facebook\.com|fb\.com|fb\.me|fb\.watch)$/i, LIGAS = /(?<![\w.@-])(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:instagram\.com|facebook\.com|fb\.com|fb\.me|fb\.watch)\/[^\s<>"']+/gi;
const PUBLICACION = /^(?:posts?|photos?|photo\.php|videos?|reels?|watch|stories|story\.php|permalink\.php|media|groups?|events?|e|p|r|v|g|marketplace|hashtag)$/i;
const NADA = /^(?:login|login\.php|checkpoint|help|policies|privacy|business|ads|plugins|tr|dialog|sharer|sharer\.php|l\.php|home\.php|search|recover|unsupportedbrowser)$/i;
/** Qué es una liga de Facebook. → { pagina } con su liga limpia, { otra: true } si es una publicación, foto, reel o grupo, o {} si no dice nada */
export function esDeFacebook(u) {
  let l; try { l = new URL(/^https?:\/\//i.test(u) ? u : `https://${u}`); } catch { return {}; }
  if (!DE_FACEBOOK.test(l.hostname)) return {};
  const corto = /(?:^|\.)fb\.me$/i.test(l.hostname), p = l.pathname.split('/').filter(Boolean), id = l.searchParams.get('id');
  if (!p.length) return {};
  if (/(?:^|\.)fb\.watch$/i.test(l.hostname)) return { otra: true }; // siempre es un video
  if (/^share$/i.test(p[0])) return !p[1] ? {} : /^[a-z]$/i.test(p[1]) ? { otra: true } : { pagina: `https://www.facebook.com/share/${p[1]}/` };
  if (corto) return PUBLICACION.test(p[0]) ? { otra: true } : { pagina: `https://fb.me/${p[0]}` };
  if (/^profile\.php$/i.test(p[0])) return /^\d+$/.test(id || '') ? { pagina: `https://www.facebook.com/profile.php?id=${id}` } : {};
  if (/^p$/i.test(p[0]) && /-(\d{6,})$/.test(p[1] || '')) return { pagina: `https://www.facebook.com/profile.php?id=${p[1].match(/-(\d{6,})$/)[1]}` }; // facebook.com/p/Cafe-Luna-61550000000000
  if (/^people$/i.test(p[0])) return /^\d+$/.test(p[2] || '') ? { pagina: `https://www.facebook.com/profile.php?id=${p[2]}` } : {};
  if (/^pages$/i.test(p[0])) { const x = urlFacebook(l.href); return x ? { pagina: x } : {}; }
  if (PUBLICACION.test(p[0]) || (p[2] && PUBLICACION.test(p[1]))) return { otra: true }; // facebook.com/cafeluna/posts/123 es una publicación; /cafeluna/photos es su página
  return NADA.test(p[0]) || !/^[\w.%-]{2,}$/.test(p[0]) ? {} : { pagina: `https://www.facebook.com/${p[0]}` };
}
const porResolver = (liga) => /^https:\/\/(?:www\.facebook\.com\/share\/|fb\.me\/)/i.test(String(liga || ''));
/**
 * A dónde lleva un enlace de share o de fb.me. Solo https, solo dominios de Facebook, pocas vueltas y poco tiempo, sin leer ninguna página. No se guardan los
 * parámetros de rastreo. → { pagina } | { otra: true }. Si no se puede saber, el enlace tal cual: no se le vuelve a pedir
 */
export async function resolverFacebook(liga, { seguir = fetch, vueltas = 4, ms = 6000 } = {}) {
  if (!porResolver(liga)) return { pagina: liga };
  const signal = AbortSignal.timeout(ms); let u = liga;
  try {
    for (let i = 0; i < vueltas; i++) {
      const r = await seguir(u, { redirect: 'manual', signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; TimeWinsBot/1.0)' } }), a = r.headers.get('location'); await r.body?.cancel?.().catch(() => {});
      if (!a) break;
      let l = new URL(a, u);
      // Sin sesión, Facebook manda a entrar y deja en next a dónde iba.
      if (/^\/login/i.test(l.pathname) && l.searchParams.get('next')) l = new URL(l.searchParams.get('next'), u);
      if (l.protocol !== 'https:' || l.port || l.username || !DE_FACEBOOK.test(l.hostname)) break;
      const x = esDeFacebook(l.href);
      if (x.otra || (x.pagina && !porResolver(x.pagina))) return x;
      u = l.href;
    }
  } catch (e) { console.error('[anuncio] su enlace de Facebook', e.message); }
  return { pagina: liga };
}

/* ---------------- Su Instagram ---------------- */

/**
 * La cuenta que escribió: una liga, "@tinoccafe", "mi insta es tinoccafe" o solo "tinoccafe" si se parece a su nombre.
 * nombre: el de su negocio, si ya se sabe. → { instagram, facebook } con sus ligas (null la que no dijo) o null si no dijo ninguna
 */
export function redesEn(texto, nombre = '') {
  const t = String(texto || ''), ligas = t.match(LIGAS) || [];
  let instagram = null, facebook = null;
  for (const l of ligas) { const u = l.replace(/[.,;:!)\]]+$/, ''); if (/instagram\.com/i.test(u)) instagram ||= urlInstagram(u); else facebook ||= esDeFacebook(u).pagina || null; }
  const suelto = t.replace(/\S*(?:(?:instagram|facebook|fb)\.com|fb\.(?:me|watch))\/\S*/gi, ' '), cuenta = (x) => urlInstagram(String(x).replace(/[._]+$/, ''));
  if (!instagram) {
    const arroba = suelto.match(/(?:^|[^\w.@])@([a-z0-9._]{2,30})(?![\w@])/i), dicho = plano(suelto).match(/\b(?:instagram|insta|ig)\b[\s:]*(?:es|se llama|esta como|como|de mi \w+ es)?[\s:]+([a-z0-9._]{3,30})\b/);
    if (arroba) instagram = cuenta(arroba[1]);
    // "mi insta es tinoccafe": con punto, guion o número, o parecida a su nombre; "mi insta no tiene fotos" no es una cuenta.
    else if (dicho && (/[._\d]/.test(dicho[1]) || seParece(dicho[1], nombre))) instagram = cuenta(dicho[1]);
    else if (/^\s*[a-z0-9._]{4,30}\s*$/i.test(suelto) && (/[a-z][._][a-z0-9]|[a-z]\d/i.test(suelto) || seParece(suelto.trim(), nombre)) && nombre) instagram = cuenta(suelto.trim());
  }
  return instagram || facebook ? { instagram, facebook } : null;
}
/** Lo mismo, ya con su enlace de Facebook resuelto. → { instagram, facebook, otra } o null. otra: el enlace que mandó es de una publicación, no de su página */
export async function redesDe(texto, nombre = '', deps = {}) {
  const l = redesEn(texto, nombre), otra = (String(texto || '').match(LIGAS) || []).some((u) => esDeFacebook(u.replace(/[.,;:!)\]]+$/, '')).otra);
  if (!l?.facebook) return l || otra ? { instagram: null, facebook: null, ...l, ...(otra ? { otra: true } : {}) } : null;
  const x = await resolverFacebook(l.facebook, deps);
  return x.pagina ? { ...l, facebook: x.pagina } : { ...l, facebook: null, otra: true };
}
/** "tinoccafe" y "Tinoc Café" */
function seParece(cuenta, nombre) {
  const c = plano(cuenta).replace(/[^a-z0-9]/g, ''), n = plano(nombre).replace(/[^a-z0-9]/g, '');
  if (c.length < 4 || !n) return false;
  return c.includes(n) || (n.includes(c) && c.length >= 5) || parecido(cuenta, nombre) === 'igual';
}
/** El mensaje sin su cuenta: de "Tinoc Café, @tinoccafe" queda "Tinoc Café". */
export const quitarRedes = (texto) => { const t = String(texto || '').replace(LIGAS, ' ').replace(/(^|[^\w.@])@[a-z0-9._]{2,30}(?![\w@])/gi, '$1 ').replace(/\b(?:(?:y )?mi |en |el )?(?:instagram|insta|ig|facebook|face)\b(?: es)?\s*:?\s*$/i, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, '').trim();
  return /^(?:(?:hola)?,? ?(?:es|este es|esta es|ese es|estamos como|aqu[ií] est[aá]|y|en)?)$/i.test(t) ? '' : t; };
export const usuarioDe = (liga) => String(liga || '').match(/instagram\.com\/([^/?#]+)/i)?.[1] || null;

/** Lo que dijo pasa a su negocio: manda sobre lo que se haya encontrado buscando. → true si cambió algo */
export async function ponerRedes(negocioId, redes) {
  if (!negocioId || !redes) return false;
  const n = await pdb.porId(negocioId), r = { ...(n?.redes && typeof n.redes === 'object' && !Array.isArray(n.redes) ? n.redes : {}) };
  let cambio = false;
  const u = usuarioDe(redes.instagram), ya = typeof r.instagram === 'object' ? r.instagram : r.instagram ? { usuario: usuarioDe(urlInstagram(r.instagram)) } : null;
  if (u) { cambio ||= String(ya?.usuario || '').toLowerCase() !== u; r.instagram = String(ya?.usuario || '').toLowerCase() === u ? { ...ya, del_dueno: true } : { usuario: u, url: redes.instagram, del_dueno: true }; }
  if (redes.facebook) { const f = typeof r.facebook === 'object' && r.facebook ? r.facebook : { url: r.facebook || null }; const era = esDeFacebook(f.url || '').pagina || null; cambio ||= era !== redes.facebook; r.facebook = era === redes.facebook ? { ...f, del_dueno: true } : { url: redes.facebook, del_dueno: true }; }
  // Si cambió, lo que ya se había leído era de otra cuenta: se vuelve a buscar cuando se pueda.
  await pdb.q(`UPDATE prospeccion.negocios SET redes=$2${cambio ? ', redes_estado=NULL' : ''} WHERE id=$1`, [negocioId, JSON.stringify(r)]);
  return cambio;
}

/* ---------------- Sus fotos ---------------- */

/** "Ya son todas", "no tengo Instagram", "no gracias": no va a mandar más, se empieza ya. Distinto de "ya no me interesa". */
export const yaEsTodo = (texto) => !/[?¿]/.test(String(texto || '')) && /^(?:no|nop|no gracias|no por ahora|por ahora no|ahorita no|(?:asi|asi como) esta bien|asi|con eso|con esas?|es todo|eso es todo|seria todo|son todas|ya son todas|(?:ya |ahorita |por ahora )?no tengo(?: mas| fotos?| instagram| insta| redes| nada)*(?: (?:ni|y|o) (?:fotos?|instagram|insta|redes))*|no uso (?:instagram|redes)|listo|nada mas|luego(?: te)?(?: las?)?(?: mando| paso)?|despues(?: te)?(?: las?)?(?: mando| paso)?)$/.test(plano(texto).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim());

/** ¿Todavía se le pueden meter a sus páginas? Después, solo se guardan. */
export const aTiempo = (a) => ['nombre', 'elegir'].includes(a.estado) || (a.estado === 'preparando' && !['calendario', 'listo'].includes(a.paso));

/**
 * Guarda una foto que mandó por WhatsApp. → { ok, primera, k } ; { ya: true } si ya la había mandado ; lanza { amable } con algo que se le puede decir.
 * primera: la primera, o la primera después de una hora. deps.bajar y deps.normalizar se sustituyen en las pruebas.
 */
export async function guardarFoto(a, imagen, { deps = {}, ahora = new Date() } = {}) {
  const F = await import('../mes/fotos_dueno.js'), buf = await (deps.bajar || F.bajarDeWhatsapp)(imagen), n = a.negocio_id ? await pdb.porId(a.negocio_id) : null;
  // Mientras se hace la primera las otras 29 no se han escrito: esa foto todavía entra en ellas (mes/generar.js, soltar).
  const entra = Boolean(n) && (await pdb.q(`UPDATE prospeccion.meses SET adelanto = adelanto || '{"fotos":true}' WHERE negocio_id=$1 AND adelanto IS NOT NULL AND adelanto->>'suelto_en' IS NULL RETURNING id`, [n.id]).catch((e) => { if (e.code === '42P01' || e.code === '42703') return { rows: [] }; throw e; })).rows.length > 0;
  const suMes = n && !entra && (await pdb.q('SELECT 1 FROM prospeccion.meses WHERE negocio_id=$1', [n.id]).catch(() => ({ rows: [] }))).rows.length, sirve = entra || (aTiempo(a) && !suMes);
  if (!sirve && n?.entrevista_id) {
    // Ya se están haciendo todas (31-dic-2026): se guarda, y entra en las que todavía no están hechas. Las hechas no se tocan.
    // Mirarlas tarda: va por detrás, para no detener su plática ni la de los demás.
    const g = await F.guardarDelAnuncio(n, buf, { deps, ahora }), faltan = !g.ya && g.url && (deps.conFotosNuevas || (await import('../mes/generar.js')).conFotosNuevas) && (await pdb.q(`SELECT 1 FROM prospeccion.meses WHERE negocio_id=$1 AND estado <> 'listo'`, [n.id])).rows.length > 0;
    if (faltan) enLasQueFaltan(n.id, g.url, deps);
    return { ...g, ...(faltan ? { entra: true, tarde: true } : {}) };
  }
  const fila = (await pdb.q('SELECT fotos FROM prospeccion.anuncios WHERE id=$1', [a.id])).rows[0]?.fotos || [], foto = await F.revisarFoto(buf, { deps });
  if (fila.some((f) => f.clave === foto.clave)) return { ok: true, ya: true, k: fila.length };
  if (fila.length >= F.MAX_FOTOS) return { ok: true, ya: true, k: fila.length };
  const url = await F.escribirFoto(foto), ultima = fila.at(-1)?.en;
  await pdb.q('UPDATE prospeccion.anuncios SET fotos = fotos || $2::jsonb, actualizado=now() WHERE id=$1', [a.id, JSON.stringify([{ clave: foto.clave, url, en: ahora.toISOString() }])]);
  // Mandó fotos: se le da un momento más por si vienen otras, sin pasar del máximo.
  await pdb.q(`UPDATE prospeccion.anuncios SET espera_hasta = least($2::timestamptz, pedido_en + $3::int * interval '1 minute') WHERE id=$1 AND espera_hasta IS NOT NULL AND empezo_en IS NULL`, [a.id, new Date(+ahora + CALMA_MIN * MIN), ESPERA_MAX]);
  if (entra) await pasarFotos(n);
  return { ok: true, primera: !ultima || ahora - new Date(ultima) > 3600e3, k: fila.length + 1, entra: sirve };
}

/** Las que faltan se hacen con sus fotos (mes/generar.js, conFotosNuevas). Una tanda a la vez por negocio: las que llegan mientras se miran unas van juntas en la que sigue.
 * Si no se puede, se quedan guardadas y nada más. Lo que cuesta mirarlas ya queda en el gasto de su mes, así que no se suma al de la plática. */
const porMeter = new Map();
function enLasQueFaltan(negocioId, url, deps = {}) {
  const x = porMeter.get(negocioId) || { urls: [], va: null }; porMeter.set(negocioId, x); x.urls.push(url);
  return x.va ||= medirTodo({}, async () => {
    while (x.urls.length) {
      const urls = x.urls.splice(0);
      try { const r = await (deps.conFotosNuevas || (await import('../mes/generar.js')).conFotosNuevas)(negocioId, urls, { deps: deps.mes }); console.log(`[anuncio] ${urls.length} de sus fotos: ${r?.dias?.length ? `entran en las publicaciones ${r.dias.join(', ')}` : 'se quedan guardadas'}`); }
      catch (e) { console.error('[anuncio] sus fotos en las que faltan', negocioId, e.message); }
    }
  }).finally(() => { porMeter.delete(negocioId); });
}

/** ¿Ya mandó alguna, antes o después de que se empezaran a hacer? */
export async function yaMandoFotos(a) {
  const f = (await pdb.q('SELECT a.fotos, n.entrevista_id FROM prospeccion.anuncios a LEFT JOIN prospeccion.negocios n ON n.id=a.negocio_id WHERE a.id=$1', [a.id])).rows[0];
  return Boolean(f?.fotos?.length || (f?.entrevista_id && (await (await import('../entrevista/db.js')).assetsDe(f.entrevista_id)).some((x) => ['anuncio', 'dueno'].includes(x.origen))));
}

/** De las que mandó: cuántas, cuántas sirvieron y en cuántas de sus publicaciones salen. m: su mes. → null si no mandó */
export async function suyasEn(n, m) {
  if (!n?.entrevista_id) return null;
  const ids = new Set((await (await import('../entrevista/db.js')).assetsDe(n.entrevista_id)).filter((x) => ['anuncio', 'dueno'].includes(x.origen)).map((x) => String(x.id)));
  if (!ids.size) return null;
  return { mando: ids.size, sirven: (m?.fotos || []).filter((f) => ids.has(String(f.id))).length, salen: (m?.publicaciones || []).filter((p) => (p.escenas || []).some((e) => ids.has(String(e.foto)))).length };
}
/** Pasa las fotos de su fila al material de su negocio. n: el negocio, ya con su entrevista. → cuántas entraron ahora */
export async function pasarFotos(n, entrevistaId = n.entrevista_id) {
  if (!n?.anuncio_en || !entrevistaId) return 0;
  const l = (await pdb.q('SELECT fotos FROM prospeccion.anuncios WHERE negocio_id=$1 ORDER BY id', [n.id]).catch((e) => { if (e.code === '42P01' || e.code === '42703') return { rows: [] }; throw e; })).rows.flatMap((x) => x.fotos || []);
  if (!l.length) return 0;
  const edb = await import('../entrevista/db.js'), ya = new Set((await edb.assetsDe(entrevistaId)).map((x) => x.clave));
  let k = 0;
  for (const f of l) {
    if (ya.has(f.clave)) continue;
    await edb.insertarAsset(entrevistaId, { clave: f.clave, tipo: 'foto_otro', url: f.url, mime: 'image/jpeg', nota: 'La mandó el negocio por WhatsApp', origen: 'anuncio' });
    ya.add(f.clave); k++;
  }
  return k;
}
