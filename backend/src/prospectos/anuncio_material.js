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
import { urlFacebook, urlInstagram } from './redes_enriquecer.js';
import { parecido } from './anuncio_lugares.js';

export const CALMA_MIN = 5, ESPERA_MAX = 45;
const MIN = 60000;
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------------- Su Instagram ---------------- */

/**
 * La cuenta que escribió: una liga, "@tinoccafe", "mi insta es tinoccafe" o solo "tinoccafe" si se parece a su nombre.
 * nombre: el de su negocio, si ya se sabe. → { instagram, facebook } con sus ligas (null la que no dijo) o null si no dijo ninguna
 */
export function redesEn(texto, nombre = '') {
  const t = String(texto || ''), ligas = t.match(/(?:https?:\/\/)?(?:www\.|m\.|web\.)?(?:instagram|facebook|fb)\.com\/[^\s<>"']+/gi) || [];
  let instagram = null, facebook = null;
  for (const l of ligas) { const u = l.replace(/[.,;:!)\]]+$/, ''); if (/instagram\.com/i.test(u)) instagram ||= urlInstagram(u); else facebook ||= urlFacebook(u); }
  const suelto = t.replace(/\S*(?:instagram|facebook|fb)\.com\/\S*/gi, ' '), cuenta = (x) => urlInstagram(String(x).replace(/[._]+$/, ''));
  if (!instagram) {
    const arroba = suelto.match(/(?:^|[^\w.@])@([a-z0-9._]{2,30})(?![\w@])/i), dicho = plano(suelto).match(/\b(?:instagram|insta|ig)\b[\s:]*(?:es|se llama|esta como|como|de mi \w+ es)?[\s:]+([a-z0-9._]{3,30})\b/);
    if (arroba) instagram = cuenta(arroba[1]);
    // "mi insta es tinoccafe": con punto, guion o número, o parecida a su nombre; "mi insta no tiene fotos" no es una cuenta.
    else if (dicho && (/[._\d]/.test(dicho[1]) || seParece(dicho[1], nombre))) instagram = cuenta(dicho[1]);
    else if (/^\s*[a-z0-9._]{4,30}\s*$/i.test(suelto) && (/[a-z][._][a-z0-9]|[a-z]\d/i.test(suelto) || seParece(suelto.trim(), nombre)) && nombre) instagram = cuenta(suelto.trim());
  }
  return instagram || facebook ? { instagram, facebook } : null;
}
/** "tinoccafe" y "Tinoc Café" */
function seParece(cuenta, nombre) {
  const c = plano(cuenta).replace(/[^a-z0-9]/g, ''), n = plano(nombre).replace(/[^a-z0-9]/g, '');
  if (c.length < 4 || !n) return false;
  return c.includes(n) || (n.includes(c) && c.length >= 5) || parecido(cuenta, nombre) === 'igual';
}
/** El mensaje sin su cuenta: de "Tinoc Café, @tinoccafe" queda "Tinoc Café". */
export const quitarRedes = (texto) => { const t = String(texto || '').replace(/(?:https?:\/\/)?(?:www\.|m\.|web\.)?(?:instagram|facebook|fb)\.com\/\S+/gi, ' ').replace(/(^|[^\w.@])@[a-z0-9._]{2,30}(?![\w@])/gi, '$1 ').replace(/\b(?:(?:y )?mi |en |el )?(?:instagram|insta|ig|facebook|face)\b(?: es)?\s*:?\s*$/i, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, '').trim();
  return /^(?:(?:hola)?,? ?(?:es|este es|esta es|ese es|estamos como|aqu[ií] est[aá]|y|en)?)$/i.test(t) ? '' : t; };
export const usuarioDe = (liga) => String(liga || '').match(/instagram\.com\/([^/?#]+)/i)?.[1] || null;

/** Lo que dijo pasa a su negocio: manda sobre lo que se haya encontrado buscando. → true si cambió algo */
export async function ponerRedes(negocioId, redes) {
  if (!negocioId || !redes) return false;
  const n = await pdb.porId(negocioId), r = { ...(n?.redes && typeof n.redes === 'object' && !Array.isArray(n.redes) ? n.redes : {}) };
  let cambio = false;
  const u = usuarioDe(redes.instagram), ya = typeof r.instagram === 'object' ? r.instagram : r.instagram ? { usuario: usuarioDe(urlInstagram(r.instagram)) } : null;
  if (u) { cambio ||= String(ya?.usuario || '').toLowerCase() !== u; r.instagram = String(ya?.usuario || '').toLowerCase() === u ? { ...ya, del_dueno: true } : { usuario: u, url: redes.instagram, del_dueno: true }; }
  if (redes.facebook) { const f = typeof r.facebook === 'object' && r.facebook ? r.facebook : { url: r.facebook || null }; cambio ||= urlFacebook(f.url) !== redes.facebook; r.facebook = urlFacebook(f.url) === redes.facebook ? { ...f, del_dueno: true } : { url: redes.facebook, del_dueno: true }; }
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
  // Mientras ve sus primeras publicaciones las otras 27 no se han escrito: esa foto todavía entra en ellas (mes/generar.js, soltar).
  const entra = Boolean(n) && (await pdb.q(`UPDATE prospeccion.meses SET adelanto = adelanto || '{"fotos":true}' WHERE negocio_id=$1 AND adelanto IS NOT NULL AND adelanto->>'suelto_en' IS NULL RETURNING id`, [n.id]).catch((e) => { if (e.code === '42P01' || e.code === '42703') return { rows: [] }; throw e; })).rows.length > 0;
  const suMes = n && !entra && (await pdb.q('SELECT 1 FROM prospeccion.meses WHERE negocio_id=$1', [n.id]).catch(() => ({ rows: [] }))).rows.length, sirve = entra || (aTiempo(a) && !suMes);
  if (!sirve && n?.entrevista_id) return F.guardarDelAnuncio(n, buf, { deps, ahora });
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
