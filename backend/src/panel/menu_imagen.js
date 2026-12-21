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
export async function generarMenuImagen(e, sv, { imagen, huella } = {}) {
  const S = await import('./sitios.js');
  const { procesarMateriales } = await import('../generador/materiales.js');
  const { crearMenuImpreso } = await import('../generador/restaurante/menu_impreso.js');
  const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
  const k = S.contenidoActual(e, sv, mat);
  const menu = k.menu;
  const previa = !sv.dominio && !sv.url_publica;
  const sitioHtml = await S.renderSitio(sv, { previa });
  const base = baseSitio(sv);
  const nombre = sv.contenido?.negocio?.nombre || e.brief?.negocio?.nombre || '';
  const r = await crearMenuImpreso({ menu, promociones: k.promociones?.items || [], nombre, logo: mat?.logo?.url || null, sitioHtml, baseUrl: `${base}/`, urlMenu: `${base}/menu` }, imagen ? { imagen } : {});
  const paginas = [];
  for (const [i, png] of r.paginas.entries()) paginas.push(await guardar(png, `menu-${i + 1}`, 'png'));
  const rec = { paginas, pdf: await guardar(r.pdf, 'menu', 'pdf'), creado: new Date().toISOString(), huella: huella || (await huellasSitio(e, sv)).menu, formato: FORMATO_MENU };
  await patchBrief(e.id, ['marca', 'menu_imagen'], rec);
  return ligasMenuImagen(rec, base);
}

/* ---------- Entrega automática en el chat (20-dic-2026, pedido de Sebastián) ----------
 * "en el chat de websites para restaurantes todos estos elementos se generen automáticamente y se entreguen en el chat
 * siempre para restaurantes". Cuándo:
 *  1. Al publicar (entregarAcceso → entregarQrMesa): página del menú, QR, tarjetas de mesa e imagen del menú, juntos.
 *  2. Cuando cambia lo que sale en la imagen (platillos, precios, logo, colores, letra o nombre): cronMenus lo nota por su
 *     huella, espera 5 minutos sin cambios (para no mandar un aviso por cada platillo editado) y manda la imagen nueva
 *     (y QR y tarjetas nuevos si cambió el logo, los colores o el nombre).
 * Los sitios publicados antes de esto solo guardan su huella la primera vez (no se les manda nada de golpe).
 * Las ligas van completas y visibles (pedido de Sebastián, 20-dic-2026). */
const sha = (x) => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 16);
export const ESPERA_CAMBIO_MIN = 5;

/** Lo que cambia la imagen del menú y lo que cambia el QR/tarjetas de un sitio. → {menu, qr} (huellas) */
export async function huellasSitio(e, sv) {
  const { seccionesMenu } = await import('../generador/restaurante/menu_impreso.js');
  const logo = (await db.q(`SELECT id, url FROM assets WHERE entrevista_id=$1 AND usar AND (tipo='logo' OR analisis->>'tipo'='logo') ORDER BY id DESC LIMIT 1`, [e.id]).catch(() => ({ rows: [] }))).rows[0] || null;
  const k = sv.contenido || {};
  const nombre = k.negocio?.nombre || e.brief?.negocio?.nombre || '';
  const diseno = { paleta: k.diseno?.paleta || null, fuentes: k.diseno?.fuentes || null, css: k.diseno?.css || null, propuesta: k.diseno?.propuesta || e.brief?.marca?.propuestas?.elegido || null };
  return {
    menu: sha({ m: k.menu ? seccionesMenu(k.menu, { promociones: k.promociones?.items || [] }) : 'semilla', logo: logo?.id || null, diseno, nombre, dominio: sv.dominio || sv.slug }),
    qr: sha({ logo: logo?.id || null, paleta: diseno.paleta, propuesta: diseno.propuesta, nombre, dominio: sv.dominio || sv.slug }),
  };
}

/** Mensajes de Ari con las ligas completas en el dominio del sitio. paginas: número de hojas de la imagen del menú. */
export function textosEntregaMenu(base, { paginas = 1, qr = true, primera = true, menu = true } = {}) {
  const hojas = paginas > 1 ? Array.from({ length: paginas }, (_, i) => `Hoja ${i + 1}: ${base}/menu${i ? `-${i + 1}` : ''}.png`).join('\n') : `${base}/menu.png`;
  const t = [];
  if (primera) {
    t.push(`Para tus mesas: esta es la página de tu menú 👉 ${base}/menu\nCuando tus clientes escaneen el código QR, les abre directo el menú.`);
    t.push(`Tu código QR (con tu logo) en buena resolución: ${base}/qr-menu.png`);
    t.push(`Tus tarjetas de mesa listas para imprimir en hoja carta y recortar (4 por hoja): ${base}/tarjetas-de-mesa.pdf`);
    if (menu) t.push(`Y la imagen de tu menú con el estilo de tu página, para compartir por WhatsApp o redes:\n${hojas}\nPara imprimir (PDF): ${base}/menu.pdf`);
  } else {
    t.push(`Actualicé la imagen de tu menú con tus últimos cambios ✅\nPara compartir:\n${hojas}\nPara imprimir (PDF): ${base}/menu.pdf`);
    if (qr) t.push(`También actualicé tu código QR y tus tarjetas de mesa:\n${base}/qr-menu.png\n${base}/tarjetas-de-mesa.pdf`);
  }
  return t;
}

/**
 * Genera la imagen del menú (y el QR y las tarjetas si hace falta) y la entrega en el chat del restaurante.
 * primera: al publicar (manda todo). opts.imagen: render alterno (pruebas).
 */
export async function entregarMenuRestaurante(e, sv, { primera = false, imagen } = {}) {
  const { avisar } = await import('../entrevista/avisos.js');
  const { generarQrMesa } = await import('../entrevista/entrega.js');
  const base = baseSitio(sv);
  const h = await huellasSitio(e, sv);
  const qrCambio = primera || !e.brief?.marca?.qr_menu?.qr || e.brief?.marca?.qr_menu?.huella !== h.qr;
  if (qrCambio) await generarQrMesa(e, base, { forzar: true, sv, huella: h.qr });
  const fresca = await db.obtener(e.id);
  let ligas = null;
  try { ligas = await generarMenuImagen(fresca, sv, { imagen, huella: h.menu }); } catch (x) {
    // Sin la imagen (p. ej. el servicio de imágenes no respondió): se entrega lo demás y el cron la reintenta.
    console.error('[menú imagen] entrega', sv.id, x.message);
    await patchBrief(e.id, ['marca', 'menu_imagen'], { ...(fresca.brief?.marca?.menu_imagen || {}), pendiente: true, huella: null, error: String(x.message).slice(0, 200) });
    if (!primera) throw x;
  }
  const rec = (await db.obtener(e.id)).brief?.marca?.menu_imagen || {};
  const qrRec = (await db.obtener(e.id)).brief?.marca?.qr_menu || {};
  const media = [
    ...(primera || qrCambio ? [{ url: qrRec.qr, tipo: 'imagen', nombre: 'qr-menu.png' }, { url: qrRec.tarjetas, tipo: 'documento', nombre: 'tarjetas-de-mesa.pdf' }] : []),
    ...(rec.paginas || []).map((n, i) => ({ url: urlArchivo(n), tipo: 'imagen', nombre: `menu${i ? `-${i + 1}` : ''}.png` })),
    ...(rec.pdf ? [{ url: urlArchivo(rec.pdf), tipo: 'documento', nombre: 'menu.pdf' }] : []),
  ].filter((m) => m.url);
  const conMenu = !!ligas;
  const mediaFinal = conMenu ? media : media.filter((m) => !/^menu/.test(m.nombre));
  await avisar(e.id, textosEntregaMenu(base, { paginas: rec.paginas?.length || 1, qr: qrCambio, primera, menu: conMenu }), { evento: primera ? 'qr_menu' : 'menu_imagen', datos: { url_menu: `${base}/menu`, ...(ligas || {}), media: mediaFinal } });
  return ligas;
}

/**
 * Revisa los restaurantes publicados (con dominio y acceso entregado): si cambió lo que sale en la imagen del menú y ya
 * pasaron ESPERA_CAMBIO_MIN minutos sin cambios, la vuelve a armar y la entrega. La primera vez solo guarda la huella.
 */
// Versión del formato de la imagen del menú. Al subirla, el cron rehace en silencio las imágenes de formato anterior
// (sin mandarle mensaje al dueño: él no cambió nada). 2 = 20-dic-2026: fotos, promociones y precios sin "$".
export const FORMATO_MENU = 3; // 3 = 21-dic-2026: si no caben todas las fotos, quedan las de las promociones.

export async function cronMenus({ entregar = entregarMenuRestaurante, regenerar = generarMenuImagen } = {}) {
  const r = await db.q(`SELECT sv.* FROM sitios_vivos sv JOIN entrevistas e ON e.id = sv.entrevista_id
    WHERE sv.estado='activo' AND sv.dominio IS NOT NULL AND sv.acceso_entregado IS NOT NULL AND e.brief#>>'{negocio,arquetipo}'='restaurante'
      AND sv.actualizado < now() - make_interval(mins => $1)`, [ESPERA_CAMBIO_MIN]).catch((err) => { console.error('[cron menús]', err.message); return { rows: [] }; });
  const hechos = [];
  for (const sv of r.rows) {
    try {
      const e = await db.obtener(sv.entrevista_id);
      const h = await huellasSitio(e, sv);
      const rec = e.brief?.marca?.menu_imagen;
      if (rec?.pendiente) { await entregar(e, sv, { primera: false }); hechos.push({ id: sv.id, accion: 'entregado' }); continue; }
      if (!rec?.huella) { await patchBrief(e.id, ['marca', 'menu_imagen'], { ...(rec || {}), huella: h.menu }); hechos.push({ id: sv.id, accion: 'base' }); continue; }
      if ((rec.formato || 1) < FORMATO_MENU && rec.paginas?.length) { await regenerar(e, sv, { huella: h.menu }); hechos.push({ id: sv.id, accion: 'reformateado' }); continue; }
      if (rec.huella === h.menu) continue;
      await entregar(e, sv, { primera: false });
      hechos.push({ id: sv.id, accion: 'entregado' });
    } catch (x) { console.error('[cron menús]', sv.id, x.message); hechos.push({ id: sv.id, accion: 'error', error: x.message }); }
  }
  return hechos;
}

export { urlArchivo };
