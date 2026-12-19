// Imagen del menú desde el panel y archivos del QR servidos en el dominio del restaurante (19-dic-2026, pedidos de
// Sebastián, caso La Trankera):
// 1. "que el administrador del sitio web de restaurantes tenga una opción de generar una imagen de menú con el look and
//    feel del sitio y todos los productos en una o dos páginas según la cantidad de productos".
// 2. "el código QR en imagen y el menú accesible por código QR estén en el dominio del sitio web".
// Los archivos se guardan como los demás (data/chat) y se sirven con nombres fijos en el dominio del cliente:
//   /qr-menu.png, /tarjetas-de-mesa.pdf, /menu.png, /menu-2.png (si tiene dos hojas), /menu.pdf
// En la vista previa (/s/<slug>/...) salen con las mismas rutas.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config.js';
import * as db from '../entrevista/db.js';

const DIR = path.join(config.dataDir, 'chat');
const urlArchivo = (nombre) => `${config.publicUrl}/chat/archivos/${nombre}`;
const NOMBRE = /^[\w-]+\.(png|pdf)$/;

/** Dirección base del sitio para sus archivos: su dominio o la vista previa en nuestra dirección. Sin "/" final. */
export const baseSitio = (sv) => (sv.dominio ? `https://${sv.dominio}` : `${config.publicUrl}/s/${sv.slug}`);

/** Ligas del QR y las tarjetas en el dominio del sitio (en vez de la dirección de nuestros archivos). */
export function ligasQr(r, base) {
  if (!r) return r;
  return { ...r, url_menu: r.url_menu, qr: `${base}/qr-menu.png`, tarjetas: `${base}/tarjetas-de-mesa.pdf`, qr_archivo: r.qr, tarjetas_archivo: r.tarjetas };
}

/** Ligas de la imagen del menú en el dominio del sitio. */
export function ligasMenuImagen(rec, base) {
  if (!rec?.paginas?.length) return null;
  const v = encodeURIComponent(rec.creado || '');
  return {
    paginas: rec.paginas.map((_, i) => `${base}/menu${i ? `-${i + 1}` : ''}.png?v=${v}`),
    pdf: `${base}/menu.pdf?v=${v}`,
    creado: rec.creado,
    letra: rec.letra || null,
  };
}

/** Ruta pública → archivo guardado (solo los de este sitio). → {nombre, tipo, descarga} o null */
export function archivoDeRuta(brief, ruta) {
  const base = (u) => String(u || '').split('/').pop();
  const qr = brief?.marca?.qr_menu, mi = brief?.marca?.menu_imagen;
  let nombre = null, descarga = null;
  if (ruta === '/qr-menu.png') { nombre = base(qr?.qr); descarga = 'qr-menu.png'; }
  else if (ruta === '/tarjetas-de-mesa.pdf') { nombre = base(qr?.tarjetas); descarga = 'tarjetas-de-mesa.pdf'; }
  else if (ruta === '/menu.pdf') { nombre = mi?.pdf || null; descarga = 'menu.pdf'; }
  else {
    const m = ruta.match(/^\/menu(?:-(\d))?\.png$/);
    if (m && m[1] !== '1' && m[1] !== '0') { const i = m[1] ? Number(m[1]) - 1 : 0; nombre = mi?.paginas?.[i] || null; descarga = `menu${i ? `-${i + 1}` : ''}.png`; }
  }
  if (!nombre || !NOMBRE.test(nombre)) return null;
  return { nombre, tipo: nombre.endsWith('.pdf') ? 'application/pdf' : 'image/png', descarga };
}

export const RUTAS_ARCHIVOS = /^\/(qr-menu\.png|tarjetas-de-mesa\.pdf|menu\.pdf|menu(-\d)?\.png)$/;

/**
 * Sirve /qr-menu.png, /tarjetas-de-mesa.pdf, /menu.png, /menu-2.png y /menu.pdf del sitio. Si el QR aún no existe, lo
 * genera (apunta a <dominio>/menu). Sin imagen del menú todavía, manda a la página del menú.
 */
export async function servirArchivoSitio(c, sv, ruta, { base = baseSitio(sv) } = {}) {
  let e = await db.obtener(sv.entrevista_id);
  if (e?.brief?.negocio?.arquetipo !== 'restaurante') return c.text('No encontrado', 404);
  let a = archivoDeRuta(e.brief, ruta);
  if (!a && (ruta === '/qr-menu.png' || ruta === '/tarjetas-de-mesa.pdf')) {
    const { generarQrMesa } = await import('../entrevista/entrega.js');
    await generarQrMesa(e, base, { sv }).catch((x) => console.error('[qr sitio]', sv.id, x.message));
    e = await db.obtener(sv.entrevista_id);
    a = archivoDeRuta(e.brief, ruta);
  }
  if (!a) return c.redirect(ruta.startsWith('/menu') ? `${base}/menu` : `${base}/`, 302);
  try {
    const buf = await fs.readFile(path.join(DIR, a.nombre));
    return c.body(buf, 200, { 'content-type': a.tipo, 'cache-control': 'no-cache', 'content-disposition': `inline; filename="${a.descarga}"` });
  } catch {
    return c.text('No encontrado', 404);
  }
}

async function guardar(buf, prefijo, ext) {
  await fs.mkdir(DIR, { recursive: true });
  const nombre = `${prefijo}-${crypto.randomBytes(9).toString('base64url').replace(/_/g, '-')}.${ext}`;
  await fs.writeFile(path.join(DIR, nombre), buf);
  return nombre;
}

async function patchBrief(id, ruta, valor) {
  await db.q(`UPDATE entrevistas SET brief = jsonb_set(COALESCE(brief,'{}'::jsonb), $2::text[], $3::jsonb, true), actualizado=now() WHERE id=$1`, [id, ruta, JSON.stringify(valor)]);
}

/**
 * Arma la imagen del menú con el menú actual del panel y el look de la página publicada, la guarda y regresa sus ligas
 * en el dominio del sitio. opts.imagen: render alterno (pruebas).
 */
export async function generarMenuImagen(e, sv, { imagen } = {}) {
  const S = await import('./sitios.js');
  const { procesarMateriales } = await import('../generador/materiales.js');
  const { crearMenuImpreso } = await import('../generador/restaurante/menu_impreso.js');
  const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
  const menu = S.contenidoActual(e, sv, mat).menu;
  const previa = !sv.dominio && !sv.url_publica;
  const sitioHtml = await S.renderSitio(sv, { previa });
  const base = baseSitio(sv);
  const nombre = sv.contenido?.negocio?.nombre || e.brief?.negocio?.nombre || '';
  const r = await crearMenuImpreso({ menu, nombre, logo: mat?.logo?.url || null, sitioHtml, baseUrl: `${base}/`, urlMenu: `${base}/menu` }, imagen ? { imagen } : {});
  const paginas = [];
  for (const [i, png] of r.paginas.entries()) paginas.push(await guardar(png, `menu-${i + 1}`, 'png'));
  const rec = { paginas, pdf: await guardar(r.pdf, 'menu', 'pdf'), creado: new Date().toISOString() };
  await patchBrief(e.id, ['marca', 'menu_imagen'], rec);
  return ligasMenuImagen(rec, base);
}

export { urlArchivo };
