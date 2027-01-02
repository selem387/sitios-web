// Descargar una publicación (31-dic-2026): el anuncio promete "si te gustan, te las quedas". Los videos viven en el publicador y las imágenes en
// /chat/archivos, y el navegador no deja bajar con su nombre algo de otro dominio: por eso pasan por aquí. Solo se trae el archivo que el
// calendario tiene guardado para ese día, por https y de nuestros propios dominios. Pasa de largo, sin guardarse ni cargarse entero en memoria.
import { config } from '../config.js';

const TIPOS = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const EXT = { ...Object.fromEntries(Object.entries(TIPOS).map(([e, t]) => [t, e])), 'image/jpeg': 'jpg' };
/** Cuánto se espera a que conteste, a que mande el siguiente pedazo y, en total, a que el celular termine de bajarlo. */
export const TIEMPOS = { contesta: 15e3, pedazo: 30e3, total: 10 * 60e3 };
/** Una imagen que llega sin decir cuánto pesa se junta para poder decirlo; de aquí no pasa. */
const MAX_JUNTA = 30 * 1024 * 1024;

/** ¿Llegó por el anuncio? Los clientes de una agencia también llevan anuncio_en, pero para apartarlos de los operadores (agencias/produccion.js): no vieron el anuncio. */
export const delAnuncio = (n) => Boolean(n?.anuncio_en) && !n.agencia;

const origenes = () => new Set([config.publicadorPublico, config.publicadorUrl, config.publicUrl, config.urlClientes].filter((u) => /^https:/.test(u || '')).map((u) => new URL(u).origin));
/** La dirección, si es https y de los dominios de siempre; si no, null. */
export function permitida(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && origenes().has(u.origin) ? u : null; } catch { return null; }
}

/** "Café Ñandú & Co." y 3 → cafe-nandu-co-dia-3.mp4 */
export function nombreArchivo(negocio, dia, tipo) {
  const n = String(negocio || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');
  return `${n || 'publicacion'}-dia-${Number(dia)}.${EXT[tipo] || 'bin'}`;
}

const falla = (status, m) => Object.assign(new Error(m), { status });
/**
 * Trae el archivo de una publicación. → { status, cabeceras, cuerpo } para contestar tal cual.
 * Falla con status 404 si ya no está, o 502 si no se pudo traer. rango: la cabecera Range del navegador. solo: 'cabeceras' en un HEAD.
 */
export async function traer(p, { negocio, rango = null, solo = null, bajar = fetch, tiempos = TIEMPOS } = {}) {
  const u = permitida(p.video || p.imagen);
  if (!u) throw falla(502, 'el archivo no está en un dominio permitido');
  const corte = new AbortController(), total = setTimeout(() => corte.abort(), tiempos.total);
  total.unref?.(); // un celular que ya se fue no detiene el cierre del servicio
  let lee = null, reloj = setTimeout(() => corte.abort(), tiempos.contesta);
  const cierra = () => { clearTimeout(reloj); clearTimeout(total); };
  const suelta = () => { cierra(); corte.abort(); lee?.cancel().catch(() => {}); };
  try {
    // Sin seguir saltos: uno a otro dominio se brincaría la lista. Sin comprimir: si no, el tamaño que dice no es el que llega.
    const r = await bajar(u, { redirect: 'error', signal: corte.signal, headers: { 'accept-encoding': 'identity', ...(/^bytes=\d*-\d*$/.test(rango || '') ? { range: rango } : {}) } });
    clearTimeout(reloj);
    const de = (k) => r.headers.get(k), cabeceras = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff', ...(de('accept-ranges') === 'bytes' || r.status === 206 ? { 'accept-ranges': 'bytes' } : {}) };
    if (r.status === 416) { suelta(); return { status: 416, cabeceras: { ...cabeceras, ...(de('content-range') ? { 'content-range': de('content-range') } : {}) }, cuerpo: null }; }
    if (![200, 206].includes(r.status) || !r.body) throw falla([404, 410].includes(r.status) ? 404 : 502, `contestó ${r.status}`);
    // Una página de error con 200 no es el video.
    const dice = (de('content-type') || '').split(';')[0].trim().toLowerCase(), tipo = EXT[dice] ? dice : !dice || dice === 'application/octet-stream' ? TIPOS[u.pathname.split('.').pop().toLowerCase()] : null;
    if (!tipo || (p.video ? 'video/' : 'image/') !== tipo.slice(0, 6)) throw falla(502, `no es ${p.video ? 'un video' : 'una imagen'}: ${dice || 'sin tipo'}`);
    Object.assign(cabeceras, { 'content-type': tipo, 'content-disposition': `attachment; filename="${nombreArchivo(negocio, p.dia, tipo)}"`, ...(r.status === 206 && de('content-range') ? { 'content-range': de('content-range') } : {}) });
    lee = r.body.getReader();
    const largo = !de('content-encoding') && /^\d+$/.test(de('content-length') || '') ? de('content-length') : null;
    const siguiente = async () => { reloj = setTimeout(() => corte.abort(), tiempos.pedazo); try { return await lee.read(); } finally { clearTimeout(reloj); } };
    if (largo) cabeceras['content-length'] = largo;
    if (solo === 'cabeceras') { suelta(); return { status: r.status, cabeceras, cuerpo: null }; }
    if (!largo && !p.video) {
      const partes = []; let n = 0;
      for (let x; !(x = await siguiente()).done;) { partes.push(x.value); if ((n += x.value.length) > MAX_JUNTA) throw falla(502, 'pesa de más'); }
      cierra();
      return { status: r.status, cabeceras: { ...cabeceras, 'content-length': String(n) }, cuerpo: Buffer.concat(partes) };
    }
    // Se pide el siguiente pedazo cuando el celular ya recibió el anterior. Si cierra a la mitad, se deja de traer.
    return { status: r.status, cabeceras, cuerpo: new ReadableStream({
      async pull(c) { try { const x = await siguiente(); if (x.done) { cierra(); c.close(); } else c.enqueue(x.value); } catch (e) { suelta(); c.error(e); } },
      cancel: suelta,
    }, { highWaterMark: 1 }) };
  } catch (e) { suelta(); throw e.status ? e : falla(502, corte.signal.aborted && e.name === 'AbortError' ? 'tardó demasiado' : e.message); }
}
