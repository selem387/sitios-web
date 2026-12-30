// Sitio en vivo + panel del dueño.
// En el dominio del cliente (dominios_cliente.modo = 'vivo'):
//   GET  /                          sitio armado desde la base (caché por versión)
//   GET  /admin                     panel (pantalla de acceso o de edición)
//   *    /admin/api/...             API del panel (sesión por cookie)
//   GET  /admin/google, /admin/sso  entrar con Google (ida y regreso por ACCESO_URL)
// En el host de la API: /s/<slug> (vista previa, noindex) y /s/<slug>/admin (mismo panel, para el equipo y pruebas).
//   GET  /acceso/google/callback    regreso de Google (dominio neutro)
//   POST /entrevista/v1/sesiones/:id/sitio-vivo  {dominio?}   alta del sitio en vivo (X-API-Key)
//   GET  /entrevista/v1/sitios-vivos/:id                      estado (X-API-Key)
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { HttpError } from '../util.js';
import * as db from '../entrevista/db.js';
import { analizarAsset, VERSION as VERSION_ANALISIS } from '../generador/materiales.js';
import { registrarModo } from '../generador/dominios.js';
import { ponerDominioEnSitio } from '../dominio/certificados.js';
import { procesarMateriales } from '../generador/materiales.js';
import * as S from './sitios.js';
import * as A from './sesion.js';
import { paginaPanel } from './pagina.js';
import { enviarCodigo } from '../correo_codigos.js';
import { entregarAcceso, generarQrMesa } from '../entrevista/entrega.js';
import * as P from './propiedades.js';
import * as PUB from './publicador.js';
import * as IA from './iaprop.js';
import * as AP from './auto_publicar.js';
import * as PP from './plantilla_propia.js';
import { textosEditables } from './contenido_extra.js';
import * as MI from './menu_imagen.js';

const q = db.q;
const DIR_SUBIDAS = path.join(config.dataDir, 'chat'); // mismas rutas públicas que el chat: /chat/archivos/<nombre>
const TIPOS_IMG = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const TIPOS_FOTO = ['logo', 'foto_local', 'foto_trabajo', 'foto_producto', 'foto_equipo', 'foto_fundador', 'menu', 'catalogo', 'promocion'];
const igual = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return y.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y); };

// Límite por IP para pedir y validar códigos.
const golpes = new Map();
function limitar(c, n = 12) {
  const ip = c.req.header('x-forwarded-for')?.split(',')[0].trim() || 'x';
  const ahora = Date.now();
  const l = (golpes.get(ip) || []).filter((t) => ahora - t < 10 * 60000);
  if (l.length >= n) throw new HttpError(429, 'Demasiados intentos. Espera unos minutos.');
  l.push(ahora); golpes.set(ip, l);
}

const json = (c, data, status = 200) => c.json(data, status, { 'cache-control': 'no-store' });
const err = (c, e) => { const s = e.status || (e instanceof HttpError ? e.status : 400); if (s >= 500) console.error('[panel]', e); return json(c, { error: e.message || 'Error' }, s); };

/** Fotos que puede llevar un platillo o producto: las del negocio y los recortes de su menú o flyers (sin repetir). */
export function fotosElegibles(mat) {
  const vistas = new Set(), out = [];
  const add = (f, recorte = false) => {
    if (!f?.url || vistas.has(f.url) || f.captura || f.tipo === 'logo') return;
    vistas.add(f.url);
    const sf = typeof f.sin_fondo === 'string' ? f.sin_fondo : f.sin_fondo?.url || null;
    out.push({ url: f.url, img: sf || f.url, ancho: f.ancho || null, alto: f.alto || null, recortado: !!sf, recorte: !!(recorte || f.recorte), nombre: f.nombre || (f.recorte ? f.alt : '') || '' });
  };
  for (const f of mat?.fotos || []) add(f, !!f.recorte);
  for (const f of [mat?.hero, ...(mat?.local || []), ...(mat?.trabajos || [])]) add(f);
  // Fotos de promociones (19-dic-2026): se pueden volver a elegir para una promoción del panel. Videos y documentos no.
  for (const f of mat?.promociones || []) if (!/\.(mp4|mov|webm|m4v|pdf|docx?|xlsx?)(\?|$)/i.test(f?.url || '')) add(f);
  return out;
}

async function fotosDe(e, sv) {
  const portada = sv.contenido?.fotos?.portada_asset_id || e.brief?.fotos?.vertical_hero_asset_id || null;
  return (await db.assetsDe(e.id))
    .filter((a) => a.tipo !== 'referencia' && (/^image\//.test(a.mime || '') || /\.(jpe?g|png|webp|heic)(\?|$)/i.test(a.url)))
    .map((a) => ({ id: a.id, url: a.analisis?.contenido?.url || a.url, tipo: a.analisis?.tipo || a.tipo, usar: a.usar, portada: String(portada) === String(a.id) || portada === a.clave, descripcion: a.descripcion_ia || '' }));
}

/** Atiende /admin y /admin/api/* para un sitio. base = '' en su dominio o '/s/<slug>' en el host de la API. */
async function atenderPanel(c, sv, base, ruta) {
  const cookiePath = base || '/';
  const negocio = async () => sv.contenido?.negocio?.nombre || (await db.obtener(sv.entrevista_id))?.brief?.negocio?.nombre || '';
  try {
    if (ruta === '/admin' && c.req.method === 'GET') return c.html(paginaPanel({ base, negocio: await negocio(), google: A.googleActivo() }), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
    if (ruta === '/admin/google' && c.req.method === 'GET') {
      if (!A.googleActivo()) return c.redirect(`${base}/admin`, 302);
      return c.redirect(await A.urlGoogle(sv), 302);
    }
    // Enlace mágico permanente que Ari le manda al dueño por el chat.
    const ml = ruta.match(/^\/admin\/llave\/([A-Za-z0-9_-]{20,64})$/);
    if (ml && c.req.method === 'GET') {
      await S.migrarPanel();
      const fresco = await S.porId(sv.id);
      if (!fresco?.llave || !igual(ml[1], fresco.llave)) return c.redirect(`${base}/admin?error=llave`, 302);
      await A.emitirSesion(c, fresco, 'enlace', cookiePath);
      return c.redirect(`${base}/admin`, 302);
    }
    if (ruta === '/admin/sso' && c.req.method === 'GET') {
      if (!(await A.canjearPase(sv, c.req.query('pase')))) return c.redirect(`${base}/admin?error=google`, 302);
      await A.emitirSesion(c, sv, 'google', cookiePath);
      return c.redirect(`${base}/admin`, 302);
    }
    if (!ruta.startsWith('/admin/api/')) return null;
    const api = ruta.slice('/admin/api'.length);
    // Peticiones que cambian algo: solo desde el propio panel (cabecera propia; un formulario de otro sitio no puede ponerla).
    if (c.req.method !== 'GET' && c.req.header('x-panel') !== '1') return json(c, { error: 'Petición no permitida' }, 403);

    if (api === '/yo' && c.req.method === 'GET') {
      const s = await A.sesionDe(c, sv);
      const [u = '', d = ''] = String(sv.admin_email || '').split('@');
      const pista = u && d ? `${u.slice(0, 2)}${'•'.repeat(Math.max(1, u.length - 2))}@${d}` : '';
      return json(c, { sesion: !!s, google: A.googleActivo(), negocio: await negocio(), pista, email: s ? sv.admin_email : null });
    }
    if (api === '/codigo' && c.req.method === 'POST') {
      limitar(c, 8);
      const b = await c.req.json().catch(() => ({}));
      const r = await A.pedirCodigo(sv, b.email, await negocio());
      return json(c, r.ok ? { ok: true } : { error: r.error }, r.ok ? 200 : 503);
    }
    if (api === '/entrar' && c.req.method === 'POST') {
      limitar(c, 20);
      const b = await c.req.json().catch(() => ({}));
      if (!(await A.validarCodigo(sv, b.email, b.codigo))) return json(c, { error: 'El código no es correcto o ya venció. Pide uno nuevo.' }, 401);
      await A.emitirSesion(c, sv, 'codigo_correo', cookiePath);
      return json(c, { ok: true });
    }
    if (api === '/salir' && c.req.method === 'POST') { A.cerrarSesion(c, sv, cookiePath); return json(c, { ok: true }); }

    // De aquí en adelante, solo con sesión del dueño.
    if (!(await A.sesionDe(c, sv))) return json(c, { error: 'Tu sesión terminó. Vuelve a entrar.' }, 401);
    const e = await db.obtener(sv.entrevista_id);

    if (api === '/contenido' && c.req.method === 'GET') {
      const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
      const contenido = S.contenidoActual(e, sv, mat);
      // Textos fijos de la página tal como los arma la plantilla (sin los cambios del dueño), para editarlos uno por uno.
      let textos = [];
      try { textos = textosEditables(await S.renderSitio(sv, { previa: true, sinTextos: true }), contenido, contenido.textos.items); } catch (x) { console.error('[panel] textos', x.message); }
      const info = new Map((contenido.fotos_info?.items || []).map((x) => [x.url, x]));
      const recortes = fotosElegibles(mat).filter((f) => f.recorte).map((f) => ({ ...f, nombre: info.get(f.url)?.nombre || f.nombre, oculta: !!info.get(f.url)?.oculta }));
      return json(c, { version: sv.version, sitio: sv.dominio ? `https://${sv.dominio}/` : `${config.publicUrl}/s/${sv.slug}`, contenido, fotos: await fotosDe(e, sv), textos, fotos_platillo: fotosElegibles(mat), recortes });
    }
    const m = api.match(/^\/contenido\/([a-z]+)$/);
    if (m && c.req.method === 'PUT') {
      if (!S.SECCIONES.includes(m[1])) return json(c, { error: 'Sección desconocida' }, 404);
      const b = await c.req.json().catch(() => ({}));
      const nuevo = await S.guardarSeccion(sv, m[1], b);
      return json(c, { ok: true, version: nuevo.version, contenido: nuevo.contenido[m[1]] });
    }
    if (api === '/fotos' && c.req.method === 'POST') {
      const form = await c.req.parseBody();
      const f = form.archivo;
      const tipo = TIPOS_FOTO.includes(String(form.tipo)) ? String(form.tipo) : null;
      if (!f || typeof f === 'string') return json(c, { error: 'Falta la foto' }, 400);
      const mime = String(f.type || '').split(';')[0];
      if (!TIPOS_IMG[mime]) return json(c, { error: 'Sube la foto en JPG, PNG o WEBP' }, 415);
      if (f.size > 16 * 1024 * 1024) return json(c, { error: 'La foto pesa más de 16 MB' }, 413);
      await fs.mkdir(DIR_SUBIDAS, { recursive: true });
      const nombre = `${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.${TIPOS_IMG[mime]}`;
      await fs.writeFile(path.join(DIR_SUBIDAS, nombre), Buffer.from(await f.arrayBuffer()));
      const url = `${config.publicUrl}/chat/archivos/${nombre}`;
      const n = (await db.assetsDe(e.id)).length;
      const a = await db.insertarAsset(e.id, { clave: `panel${n + 1}`, tipo: tipo || 'foto_otro', url, mime, nota: 'subida desde el panel', calidad: 'buena', usar: true });
      let analisis = await analizarAsset(a, { negocio: e.brief?.negocio?.nombre || '' }).catch((x) => { console.error('[panel] análisis', x.message); return null; });
      // Lo que el dueño dice que es la foto manda sobre lo que detecta la visión.
      if (tipo) {
        analisis = analisis || { version: VERSION_ANALISIS, tipo, calidad: 'buena', descripcion: '', colores: [], contenido: { url, ancho: 1200, alto: 1200 }, productos: [] };
        analisis.tipo = tipo;
        if (tipo === 'logo' && !analisis.logo) analisis.logo = { url: analisis.contenido.url, ancho: analisis.contenido.ancho, alto: analisis.contenido.alto, colores: analisis.colores || [], propio: true, mono: false };
        if (tipo === 'logo') analisis.logo.propio = true;
        await q(`UPDATE assets SET analisis=$2, tipo=$3 WHERE id=$1`, [a.id, JSON.stringify(analisis), tipo]);
      }
      // Logo nuevo: el anterior deja de usarse.
      if (tipo === 'logo') await q(`UPDATE assets SET usar=false WHERE entrevista_id=$1 AND id<>$2 AND (tipo='logo' OR analisis->>'tipo'='logo')`, [e.id, a.id]);
      const nuevo = await S.subirVersion(sv);
      // La foto lista para ponerla a un platillo (versión sin fondo si la visión la pudo aislar).
      const cont = analisis?.contenido || {};
      const sf = typeof analisis?.sin_fondo === 'string' ? analisis.sin_fondo : analisis?.sin_fondo?.url || null;
      const foto = { url: cont.url || url, img: sf || cont.url || url, ancho: cont.ancho || null, alto: cont.alto || null, recortado: !!sf };
      return json(c, { ok: true, version: nuevo.version, fotos: await fotosDe(e, nuevo), foto });
    }
    const mf = api.match(/^\/fotos\/(\d+)$/);
    if (mf && c.req.method === 'PATCH') {
      const b = await c.req.json().catch(() => ({}));
      const a = (await db.assetsDe(e.id)).find((x) => x.id === Number(mf[1]));
      if (!a) return json(c, { error: 'Foto no encontrada' }, 404);
      if (typeof b.usar === 'boolean') await q(`UPDATE assets SET usar=$2 WHERE id=$1`, [a.id, b.usar]);
      const parche = b.portada === true ? { fotos: { ...(sv.contenido?.fotos || {}), portada_asset_id: a.id } } : null;
      if (b.portada === true && !a.usar) await q(`UPDATE assets SET usar=true WHERE id=$1`, [a.id]);
      const nuevo = await S.subirVersion(sv, parche);
      return json(c, { ok: true, version: nuevo.version, fotos: await fotosDe(e, nuevo) });
    }
    /* ---------- QR de mesa (restaurantes) ---------- */
    if (api === '/qr-menu' && (c.req.method === 'GET' || c.req.method === 'POST')) {
      if (e.brief?.negocio?.arquetipo !== 'restaurante') return json(c, { error: 'Solo para restaurantes' }, 404);
      const urlBase = sv.dominio ? `https://${sv.dominio}` : `${config.publicUrl}/s/${sv.slug}`;
      const r = MI.ligasQr(await generarQrMesa(e, urlBase, { forzar: c.req.method === 'POST', sv }), urlBase);
      return json(c, { url_menu: r.url_menu, qr: r.qr, tarjetas: r.tarjetas, creado: r.creado || null });
    }
    /* ---------- Imagen del menú para imprimir o compartir (restaurantes, 19-dic-2026) ---------- */
    if (api === '/menu-imagen' && (c.req.method === 'GET' || c.req.method === 'POST')) {
      if (e.brief?.negocio?.arquetipo !== 'restaurante') return json(c, { error: 'Solo para restaurantes' }, 404);
      if (c.req.method === 'GET') return json(c, { imagen: MI.ligasMenuImagen(e.brief?.marca?.menu_imagen, MI.baseSitio(sv)) });
      try { return json(c, { imagen: await MI.generarMenuImagen(e, sv) }); } catch (x) { console.error('[menu imagen]', sv.id, x); return json(c, { error: x.message || 'No se pudo armar la imagen' }, 502); }
    }
    /* ---------- Propiedades (inmobiliarias) ---------- */
    if (api.startsWith('/propiedades') || api.startsWith('/redes')) {
      await IA.migrarIaprop();
      const svp = await S.porId(sv.id); // con la columna publicador
      const viaIaprop = Boolean(IA.vinculo(svp)); // sitio vinculado al publicador de IAprop (05-dic-2026)
      const urlBase = svp.dominio ? `https://${svp.dominio}` : `${config.publicUrl}/s/${svp.slug}`;
      const vista = (p) => ({ id: p.id, slug: p.slug, datos: p.datos, imagenes: p.imagenes, vistas: p.vistas, url: `${urlBase}/propiedad/${p.slug}`, publicaciones: (p.publicaciones || []).slice(-10) });
      const refrescar = () => S.subirVersion(svp);
      await AP.migrarAuto();
      if (api === '/propiedades' && c.req.method === 'GET') {
        if (viaIaprop) return json(c, { propiedades: (await P.listar(svp.id)).map(vista), redes: { activo: true, iaprop: true, auto: Boolean(AP.autoDe(svp)), cuentas: [{ red: 'Facebook, Instagram y Marketplace', estado: 'activa' }] } });
        let cuentas = [], errorRedes = null;
        try { cuentas = await PUB.cuentas(svp); } catch (x) { errorRedes = x.message; }
        return json(c, { propiedades: (await P.listar(svp.id)).map(vista), redes: { activo: PUB.publicadorActivo(), cuentas, error: errorRedes } });
      }
      if (api === '/propiedades' && c.req.method === 'POST') {
        let p = await P.crear(svp.id, await c.req.json().catch(() => ({})));
        p = (await q(`UPDATE propiedades SET origen='panel' WHERE id=$1 RETURNING *`, [p.id])).rows[0] || p; // la publicación automática solo toma las del panel
        await refrescar();
        IA.avisarPropiedad(svp, 'propiedad.creada', p);
        return json(c, { ok: true, propiedad: vista(p) });
      }
      if (api === '/propiedades/orden' && c.req.method === 'POST') {
        const b = await c.req.json().catch(() => ({}));
        await P.ordenar(svp.id, b.ids); await refrescar();
        return json(c, { ok: true });
      }
      const mp = api.match(/^\/propiedades\/(\d+)(\/fotos|\/publicar|\/publicaciones)?$/);
      if (mp) {
        const p = await P.obtener(svp.id, mp[1]);
        if (!p) return json(c, { error: 'Propiedad no encontrada' }, 404);
        if (!mp[2] && c.req.method === 'PUT') { const n = await P.actualizar(svp.id, p.id, await c.req.json().catch(() => ({}))); await refrescar(); IA.avisarPropiedad(svp, 'propiedad.actualizada', n); return json(c, { ok: true, propiedad: vista(n) }); }
        if (!mp[2] && c.req.method === 'DELETE') { await P.borrar(svp.id, p.id); await refrescar(); IA.avisarPropiedad(svp, 'propiedad.borrada', p); return json(c, { ok: true }); }
        if (mp[2] === '/fotos' && c.req.method === 'POST') {
          const form = await c.req.parseBody({ all: true });
          const archivos = [].concat(form.archivo || []).filter((f) => f && typeof f !== 'string');
          if (!archivos.length) return json(c, { error: 'Falta la foto' }, 400);
          const nuevas = [];
          await fs.mkdir(DIR_SUBIDAS, { recursive: true });
          for (const f of archivos.slice(0, 20)) {
            const mime = String(f.type || '').split(';')[0];
            if (!TIPOS_IMG[mime]) return json(c, { error: 'Sube las fotos en JPG, PNG o WEBP' }, 415);
            if (f.size > 16 * 1024 * 1024) return json(c, { error: 'Una foto pesa más de 16 MB' }, 413);
            const nombre = `${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.${TIPOS_IMG[mime]}`;
            await fs.writeFile(path.join(DIR_SUBIDAS, nombre), Buffer.from(await f.arrayBuffer()));
            nuevas.push(`${config.publicUrl}/chat/archivos/${nombre}`);
          }
          const n = await P.ponerImagenes(svp.id, p.id, [...(p.imagenes || []), ...nuevas]);
          await refrescar();
          IA.avisarPropiedad(svp, 'propiedad.actualizada', n);
          return json(c, { ok: true, propiedad: vista(n) });
        }
        if (mp[2] === '/fotos' && c.req.method === 'PUT') {
          // Reordenar o quitar: el panel manda la lista completa (solo de las que ya tiene).
          const b = await c.req.json().catch(() => ({}));
          const n = await P.ponerImagenes(svp.id, p.id, (b.imagenes || []).filter((u) => (p.imagenes || []).includes(u)));
          await refrescar();
          IA.avisarPropiedad(svp, 'propiedad.actualizada', n);
          return json(c, { ok: true, propiedad: vista(n) });
        }
        if (mp[2] === '/publicar' && c.req.method === 'POST') {
          const b = await c.req.json().catch(() => ({}));
          if (viaIaprop) {
            const r = await IA.publicarViaIaprop(svp, p);
            await P.registrarPublicacion(svp.id, p.id, { fecha: new Date().toISOString(), ids: [], via: 'iaprop', redes: r.redes });
            await db.evento(e.id, 'propiedad_publicada', { propiedad_id: p.id, via: 'iaprop' });
            return json(c, { ok: true, publicaciones: r.redes.map((red) => ({ red })), mensaje: r.mensaje });
          }
          const pubs = await PUB.publicarPropiedad(svp, e, p, { conexion_ids: b.conexion_ids, url: `${urlBase}/propiedad/${p.slug}` });
          await P.registrarPublicacion(svp.id, p.id, { fecha: new Date().toISOString(), ids: pubs.map((x) => x.id), redes: pubs.map((x) => x.red) });
          await db.evento(e.id, 'propiedad_publicada', { propiedad_id: p.id, publicaciones: pubs.length });
          return json(c, { ok: true, publicaciones: pubs });
        }
        if (mp[2] === '/publicaciones' && c.req.method === 'GET') {
          const ids = (p.publicaciones || []).flatMap((x) => x.ids || []).slice(-20);
          return json(c, { publicaciones: ids.length ? await PUB.estadoPublicaciones(ids) : [] });
        }
      }
      if (api === '/redes/auto' && c.req.method === 'PUT') {
        if (!viaIaprop) return json(c, { error: 'La publicación automática es para sitios conectados a IAprop.' }, 409);
        const b = await c.req.json().catch(() => ({}));
        const v = await AP.ponerAuto(svp, b.activo === true);
        return json(c, { ok: true, auto: Boolean(v.activo) });
      }
      if (api === '/redes/conectar' && c.req.method === 'POST') {
        if (viaIaprop) return json(c, { error: 'Tus redes ya están conectadas por IAprop.' }, 409);
        const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
        const paleta = S.disenoElegido(e.brief)?.paleta || {};
        const url = await PUB.ligaConexion(svp, e, { logo: mat?.logo?.url || null, colores: [paleta.p || paleta.primary, paleta.fg, paleta.bg].filter(Boolean) });
        return json(c, { url });
      }
    }
    return json(c, { error: 'No encontrado' }, 404);
  } catch (e) { return err(c, e); }
}

/** Ficha pública de una propiedad (/propiedad/<slug>), con el diseño del sitio. */
async function servirPropiedad(c, sv, slug, { previa }) {
  try {
    const p = await P.porSlug(sv.id, slug);
    if (!p || !P.VISIBLES.includes(p.datos.estado)) return c.redirect(previa ? `/s/${sv.slug}` : '/', 302);
    const e = await db.obtener(sv.entrevista_id);
    const base = S.rutaBase(sv, { previa });
    const url = `${S.urlPublica(sv, { previa })}propiedad/${p.slug}`;
    const html = await S.renderSitio(sv, { previa });
    // El número es el de Contacto en el panel de cada asesor; si no hay, la ficha sale sin botón.
    const wa = P.numeroWhatsapp(sv.contenido?.contacto?.whatsapp || e?.brief?.contacto?.whatsapp);
    P.contarVista(p.id);
    const { conImagenesOptimizadas } = await import('../imagenes.js');
    let ficha = P.paginaPropiedad(html, p, { base, url, negocio: e?.brief?.negocio?.nombre || '', wa });
    if (PP.plantillaDe(sv)) ficha = PP.anclasAPortada(ficha, base);
    return c.html(await conImagenesOptimizadas(ficha), 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
  } catch (x) {
    console.error('[propiedad]', sv.id, slug, x);
    return c.redirect(previa ? `/s/${sv.slug}` : '/', 302);
  }
}

/**
 * Página aparte del menú (restaurantes): la que abre el QR de las mesas. Desde el 20-dic-2026 es una página propia,
 * formal, solo de menú, con la foto de cada platillo y las promociones (menu_formal.js). Si el sitio no tiene menú en su
 * panel, queda la página de antes (armada desde la página principal).
 */
async function servirMenu(c, sv, { previa }) {
  try {
    const e = await db.obtener(sv.entrevista_id);
    const html = await S.renderSitio(sv, { previa });
    const formal = await menuFormal(e, sv, html, { previa }).catch((x) => { console.error('[menu formal]', sv.id, x); return null; });
    if (formal) return c.html(formal, 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
    const { paginaMenu } = await import('../generador/restaurante/pagina_menu.js');
    const out = paginaMenu(html, { nombre: e?.brief?.negocio?.nombre || '', inicio: S.rutaBase(sv, { previa }) || '/', url: `${S.urlPublica(sv, { previa })}menu` });
    if (!out) return c.redirect(S.rutaBase(sv, { previa }) || '/', 302);
    return c.html(out, 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
  } catch (x) {
    console.error('[menu]', sv.id, x);
    return c.redirect(S.rutaBase(sv, { previa }) || '/', 302);
  }
}

/** HTML de la página formal del menú, o null si el sitio no tiene platillos ni promociones en su panel. */
export async function menuFormal(e, sv, html, { previa = false, fotoDe = null, url = null, robots = null } = {}) {
  const F = await import('../generador/restaurante/menu_formal.js');
  const { letrasDelSitio } = await import('../generador/restaurante/menu_impreso.js');
  const { contraste } = await import('../entrevista/tema.js');
  const { procesarMateriales } = await import('../generador/materiales.js');
  const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
  const k = S.contenidoActual(e, sv, mat);
  if (!k.es_menu) return null;
  const hay = (k.menu?.secciones || []).some((s) => (s.items || []).length) || (k.promociones?.items || []).some((p) => p.titulo || p.foto);
  if (!hay) return null;
  const dis = S.disenoElegido(e.brief) || {};
  const look = F.lookDelSitio(html);
  const letras = letrasDelSitio(html);
  const wa0 = String(sv.contenido?.contacto?.whatsapp || e?.brief?.contacto?.whatsapp || '').replace(/\D/g, '');
  const wa = wa0 ? `https://wa.me/${wa0.length === 10 ? `52${wa0}` : wa0}?text=${encodeURIComponent('Hola, quiero hacer un pedido')}` : null;
  const out = F.htmlMenuFormal({
    nombre: sv.contenido?.negocio?.nombre || e?.brief?.negocio?.nombre || '', logo: mat?.logo?.url || null,
    menu: k.menu, promociones: k.promociones?.items || [],
    paleta: { ...(dis.paleta || {}), ...(sv.contenido?.diseno?.paleta || {}), ...look.paleta },
    fuentes: { ...(dis.fuentes || {}), ...look.fuentes }, ligasFuentes: letras.links, carasFuentes: letras.caras,
    inicio: S.rutaBase(sv, { previa }) || '/', wa, url: url || `${S.urlPublica(sv, { previa })}menu`, contraste,
    ...(fotoDe ? { fotoDe } : {}), ...(previa || robots ? { robots: robots || 'noindex' } : {}),
  });
  const { conImagenesOptimizadas } = await import('../imagenes.js');
  return conImagenesOptimizadas(out);
}

/** /menu-mejorado: la misma página del menú con las fotos retocadas (para comparar; no se indexa). */
async function servirMenuMejorado(c, sv, { previa, base = '' }) {
  try {
    const e = await db.obtener(sv.entrevista_id);
    const FM = await import('./fotos_mejoradas.js');
    const html = await S.renderSitio(sv, { previa });
    const fotoDe = (u) => `${base}/menu-foto/${FM.huellaFoto(u)}.jpg`;
    const out = await menuFormal(e, sv, html, { previa, robots: 'noindex', fotoDe, url: `${S.urlPublica(sv, { previa })}menu` });
    if (!out) return c.redirect(`${base}/menu`, 302);
    return c.html(out, 200, { 'cache-control': 'no-cache', 'x-robots-tag': 'noindex' });
  } catch (x) {
    console.error('[menu mejorado]', sv.id, x);
    return c.redirect(`${base}/menu`, 302);
  }
}

/** /menu-foto/<huella>.jpg: foto del menú retocada (se arma la primera vez y se guarda). */
async function servirFotoMejorada(c, sv, huella) {
  try {
    const e = await db.obtener(sv.entrevista_id);
    const FM = await import('./fotos_mejoradas.js');
    // Mismo contenido que arma la página (con los materiales: el menú y las promociones sembrados vienen de ahí).
    const { procesarMateriales } = await import('../generador/materiales.js');
    const mat = await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null);
    const k = S.contenidoActual(e, sv, mat);
    const buf = await FM.fotoMejorada(huella, FM.fotosDelMenu(k.menu, k.promociones?.items));
    if (!buf) return c.text('No encontrada', 404);
    return c.body(buf, 200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' });
  } catch (x) {
    console.error('[foto mejorada]', sv.id, huella, x.message);
    return c.text('No disponible', 502);
  }
}

async function servirSitio(c, sv, { previa, letra = null }) {
  try {
    const html = await S.renderSitio(sv, { previa, letra });
    return c.html(html, 200, { 'cache-control': 'no-cache', ...(previa || letra ? { 'x-robots-tag': 'noindex' } : {}) });
  } catch (e) {
    console.error('[sitio vivo]', sv.id, e);
    return c.html('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>En mantenimiento</title><p style="font:18px system-ui;padding:40px;text-align:center">Estamos actualizando esta página. Vuelve en unos minutos.</p>', 503);
  }
}

/** Página interna de una plantilla propia (/contacto → contacto.html). null si el sitio no la tiene. */
async function servirPaginaPropia(c, sv, ruta, { previa }) {
  const pagina = ruta.slice(1);
  if (!PP.tienePagina(PP.plantillaDe(sv), pagina)) return null;
  return c.html(await S.renderSitio(sv, { previa, pagina }), 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
}

/** Aviso de privacidad con el encabezado y pie del sitio. */
async function servirAviso(c, sv, { previa }) {
  try {
    const e = await db.obtener(sv.entrevista_id);
    const { paginaAviso } = await import('./aviso.js');
    const html = await S.renderSitio(sv, { previa });
    const url = `${S.urlPublica(sv, { previa })}aviso-de-privacidad`;
    let pag = paginaAviso(html, e?.brief || {}, { base: S.rutaBase(sv, { previa }), url, medicion: previa ? null : sv.medicion });
    if (PP.plantillaDe(sv)) pag = PP.anclasAPortada(pag, S.rutaBase(sv, { previa }));
    return c.html(pag, 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
  } catch (x) {
    console.error('[aviso]', sv.id, x);
    return c.redirect(S.rutaBase(sv, { previa }) || '/', 302);
  }
}

/** Términos, cookies y mapa del sitio (26-nov-2026): mismas reglas que el aviso, con el encabezado y pie del sitio. */
async function servirLegal(c, sv, pagina, { previa }) {
  try {
    const e = await db.obtener(sv.entrevista_id);
    const brief = e?.brief || {};
    const L = await import('./legales.js');
    const html = await S.renderSitio(sv, { previa });
    const base = S.rutaBase(sv, { previa });
    const url = `${S.urlPublica(sv, { previa })}${pagina}`;
    const nombre = brief.negocio?.nombre || '';
    let cuerpo, titulo, descripcion;
    if (pagina === 'terminos-y-condiciones') { titulo = 'Términos y condiciones'; descripcion = `Términos y condiciones de uso de la página de ${nombre}.`; cuerpo = L.terminos(brief, { base }); }
    else if (pagina === 'politica-de-cookies') { titulo = 'Política de cookies'; descripcion = `Qué cookies usa la página de ${nombre} y cómo decidir.`; cuerpo = L.politicaCookies(brief, { medicion: previa ? null : sv.medicion, base }); }
    else {
      titulo = 'Mapa del sitio'; descripcion = `Todas las secciones y páginas de ${nombre}.`;
      const propiedades = brief.negocio?.arquetipo === 'inmobiliaria' ? await P.listar(sv.id, { publicas: true }).catch(() => []) : [];
      const blog = await import('./blog.js').then((B) => B.listarEntradas(sv.id)).catch(() => []);
      cuerpo = L.mapaDelSitio(brief, { html, base, propiedades, blog });
    }
    let pag = L.paginaLegal(html, brief, { titulo, descripcion, cuerpo, base, url });
    if (PP.plantillaDe(sv)) pag = PP.anclasAPortada(pag, base);
    return c.html(pag, 200, { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) });
  } catch (x) {
    console.error('[legal]', sv.id, pagina, x);
    return c.redirect(S.rutaBase(sv, { previa }) || '/', 302);
  }
}
const RUTAS_LEGALES = ['terminos-y-condiciones', 'politica-de-cookies', 'mapa-del-sitio'];

/** Blog del sitio (13-dic-2026): /blog y /blog/<slug>. Sin entradas, regresa al inicio (nunca una página vacía). */
async function servirBlog(c, sv, slug, { previa }) {
  const inicio = S.rutaBase(sv, { previa }) || '/';
  try {
    const B = await import('./blog.js');
    const e = await db.obtener(sv.entrevista_id);
    const brief = e?.brief || {};
    const base = S.rutaBase(sv, { previa });
    const urlRaiz = S.urlPublica(sv, { previa });
    const cab = { 'cache-control': 'no-cache', ...(previa ? { 'x-robots-tag': 'noindex' } : {}) };
    if (slug) {
      const en = await B.entradaPorSlug(sv.id, slug);
      if (!en) return c.redirect(`${base}/blog`, 302);
      return c.html(B.paginaEntrada(await S.renderSitio(sv, { previa }), brief, en, { base, urlRaiz }), 200, cab);
    }
    const lista = await B.listarEntradas(sv.id);
    if (!lista.length) return c.redirect(inicio, 302);
    return c.html(B.paginaListaBlog(await S.renderSitio(sv, { previa }), brief, lista, { base, urlRaiz }), 200, cab);
  } catch (x) {
    console.error('[blog]', sv.id, slug, x);
    return c.redirect(inicio, 302);
  }
}

/** Modo "vivo" del middleware de dominios. */
export async function modoVivo(c, reg, next, host) {
  await S.migrarPanel();
  let sv = (await q(`SELECT * FROM sitios_vivos WHERE dominio=$1`, [host])).rows[0];
  // Dominio recién puesto: su certificado se comprueba abriendo la página, así que ya la enseña aunque sus ligas todavía no lo usen.
  if (!sv && reg?.entrevista_id) sv = (await q(`SELECT * FROM sitios_vivos WHERE entrevista_id=$1`, [reg.entrevista_id])).rows[0];
  if (sv?.estado === 'pausado') return c.html('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sitio en pausa</title></head><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;color:#333;text-align:center;padding:24px"><div><h1 style="font-size:22px">Este sitio está en pausa por el momento</h1><p style="font-size:16px">Vuelve pronto.</p></div></body></html>', 503, { 'retry-after': '86400' });
  if (!sv || sv.estado !== 'activo') return c.text('Sitio no disponible', 404);
  const ruta = c.req.path.replace(/\/+$/, '') || '/';
  if (ruta === '/') return servirSitio(c, sv, { previa: false });
  if (ruta === '/admin' || ruta.startsWith('/admin/')) return (await atenderPanel(c, sv, '', ruta)) || c.text('No encontrado', 404);
  const mprop = ruta.match(/^\/propiedad\/([a-z0-9-]{1,80})$/);
  if (mprop) return servirPropiedad(c, sv, mprop[1], { previa: false });
  if (ruta === '/aviso-de-privacidad') return servirAviso(c, sv, { previa: false });
  if (RUTAS_LEGALES.includes(ruta.slice(1))) return servirLegal(c, sv, ruta.slice(1), { previa: false });
  if (ruta === '/menu') return servirMenu(c, sv, { previa: false });
  if (ruta === '/menu-mejorado') return servirMenuMejorado(c, sv, { previa: false });
  const mfoto = ruta.match(/^\/menu-foto\/([0-9a-f]{20})\.jpg$/);
  if (mfoto) return servirFotoMejorada(c, sv, mfoto[1]);
  if (MI.RUTAS_ARCHIVOS.test(ruta)) return MI.servirArchivoSitio(c, sv, ruta); // QR, tarjetas e imagen del menú en su dominio
  if (ruta === '/blog') return servirBlog(c, sv, null, { previa: false });
  const mblog = ruta.match(/^\/blog\/([a-z0-9-]{1,90})$/);
  if (mblog) return servirBlog(c, sv, mblog[1], { previa: false });
  if (ruta === '/robots.txt') return c.text(`User-agent: *\nDisallow: /admin\nAllow: /\n\n# Motores de IA bienvenidos\nUser-agent: GPTBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\n\nSitemap: https://${host}/sitemap.xml\n`);
  if (ruta === '/llms.txt') {
    const e = await db.obtener(sv.entrevista_id);
    const { contenidoSeo } = await import('./seo.js');
    const { llmsTxt } = await import('../generador/index.js');
    const B = await import('./blog.js');
    const blog = await B.listarEntradas(sv.id).catch(() => []);
    return c.text(llmsTxt(e?.brief || {}, contenidoSeo(e?.brief || {}), `https://${host}/`) + B.seccionLlms(blog, `https://${host}/`), 200, { 'content-type': 'text/plain; charset=utf-8' });
  }
  if (ruta === '/sitemap.xml') {
    const props = await P.listar(sv.id, { publicas: true }).catch(() => []);
    const urls = [`<url><loc>https://${host}/</loc><lastmod>${new Date(sv.actualizado).toISOString().slice(0, 10)}</lastmod></url>`, ...['aviso-de-privacidad', ...RUTAS_LEGALES].map((r) => `<url><loc>https://${host}/${r}</loc></url>`), ...props.map((p) => `<url><loc>https://${host}/propiedad/${p.slug}</loc><lastmod>${new Date(p.actualizado).toISOString().slice(0, 10)}</lastmod></url>`),
      ...(await import('./blog.js').then((B) => B.listarEntradas(sv.id).then((l) => B.urlsSitemap(l, `https://${host}/`))).catch(() => []))];
    return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`, 200, { 'content-type': 'application/xml' });
  }
  if (ruta.startsWith('/chat/archivos/') || ruta.startsWith('/files/') || ruta.startsWith('/pp/')) return next();
  { const pag = await servirPaginaPropia(c, sv, ruta, { previa: false }); if (pag) return pag; }
  return c.redirect('/', 302);
}

export function registerPanelRoutes(app, wrap) {
  registrarModo('vivo', modoVivo);
  // Fotos de las plantillas propias (src/plantillas/<nombre>/), en la API y en el dominio del cliente.
  app.get('/pp/:nombre/:archivo', async (c) => {
    const a = await PP.archivoAncho(c.req.param('nombre'), c.req.param('archivo'), c.req.query('w'));
    if (!a) return c.text('No encontrado', 404);
    const cab = { 'content-type': a.tipo, 'cache-control': 'public, max-age=86400' };
    if (a.tipo !== 'video/mp4') return c.body(a.cuerpo, 200, cab);
    const total = a.cuerpo.length, r = PP.pedazo(c.req.header('range'), total);
    if (r === false) return c.body(null, 416, { 'content-range': `bytes */${total}` });
    if (!r) return c.body(a.cuerpo, 200, { ...cab, 'accept-ranges': 'bytes' });
    return c.body(a.cuerpo.subarray(r.desde, r.hasta + 1), 206, { ...cab, 'accept-ranges': 'bytes', 'content-range': `bytes ${r.desde}-${r.hasta}/${total}` });
  });
  const auth = (c) => { if (!igual(c.req.header('x-api-key'), config.entrevistaApiKey)) throw new HttpError(401, 'X-API-Key inválida'); };

  // Vista previa y panel en el host de la API.
  app.all('/s/:slug/*', async (c) => {
    await S.migrarPanel();
    const sv = await S.porSlug(c.req.param('slug'));
    if (!sv) return c.text('No encontrado', 404);
    const base = `/s/${sv.slug}`;
    const ruta = c.req.path.slice(base.length).replace(/\/+$/, '') || '/';
    // La liga que ya se le había dado lleva a su dirección cuando esta ya quedó.
    if (ruta === '/' && sv.dominio && sv.url_publica && !c.req.query('v')) return c.redirect(`https://${sv.dominio}/`, 301);
    if (ruta === '/') return servirSitio(c, sv, { previa: !sv.url_publica });
    const mver = ruta.match(/^\/v\/([A-Za-z])$/); // versión de trabajo para comparar (24-nov-2026)
    if (mver) return servirSitio(c, sv, { previa: true, letra: mver[1].toUpperCase() });
    const mprop = ruta.match(/^\/propiedad\/([a-z0-9-]{1,80})$/);
    if (mprop) return servirPropiedad(c, sv, mprop[1], { previa: !sv.url_publica });
    if (ruta === '/aviso-de-privacidad') return servirAviso(c, sv, { previa: !sv.url_publica });
    if (RUTAS_LEGALES.includes(ruta.slice(1))) return servirLegal(c, sv, ruta.slice(1), { previa: !sv.url_publica });
    if (ruta === '/menu') return servirMenu(c, sv, { previa: !sv.url_publica });
    if (ruta === '/menu-mejorado') return servirMenuMejorado(c, sv, { previa: !sv.url_publica, base });
    const mfoto = ruta.match(/^\/menu-foto\/([0-9a-f]{20})\.jpg$/);
    if (mfoto) return servirFotoMejorada(c, sv, mfoto[1]);
    if (MI.RUTAS_ARCHIVOS.test(ruta)) return MI.servirArchivoSitio(c, sv, ruta, { base: `${config.publicUrl}${base}` });
    if (ruta === '/blog') return servirBlog(c, sv, null, { previa: !sv.url_publica });
    const mblog = ruta.match(/^\/blog\/([a-z0-9-]{1,90})$/);
    if (mblog) return servirBlog(c, sv, mblog[1], { previa: !sv.url_publica });
    return (await atenderPanel(c, sv, base, ruta)) || (await servirPaginaPropia(c, sv, ruta, { previa: !sv.url_publica })) || c.text('No encontrado', 404);
  });
  app.get('/s/:slug', async (c) => {
    await S.migrarPanel();
    const sv = await S.porSlug(c.req.param('slug'));
    if (sv?.dominio && sv.url_publica) return c.redirect(`https://${sv.dominio}/`, 301);
    return sv ? servirSitio(c, sv, { previa: !sv.url_publica }) : c.text('No encontrado', 404);
  });

  // Regreso de Google (dominio neutro): valida la cuenta y manda al panel del cliente con un pase de un solo uso.
  app.get('/acceso/google/callback', async (c) => {
    await S.migrarPanel();
    const r = await A.callbackGoogle({ code: c.req.query('code'), state: c.req.query('state') }, S.porId);
    if (r.wp) {
      if (r.wp.pase) return c.redirect(`${r.wp.url}?pase=${encodeURIComponent(r.wp.pase)}`, 302);
      return c.redirect(`${r.wp.url}?error=${encodeURIComponent(r.error || 'No se pudo entrar con Google')}`, 302);
    }
    const destino = r.sv ? (r.sv.dominio ? `https://${r.sv.dominio}` : `${config.publicUrl}/s/${r.sv.slug}`) : null;
    if (r.pase) return c.redirect(`${destino}/admin/sso?pase=${encodeURIComponent(r.pase)}`, 302);
    const volver = destino ? `<p><a href="${destino}/admin">Volver a intentarlo</a></p>` : '';
    return c.html(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>No se pudo entrar</title><div style="font:17px/1.5 system-ui;max-width:440px;margin:60px auto;padding:0 20px"><h1 style="font-size:22px">No se pudo entrar</h1><p>${String(r.error || '').replace(/[<>&]/g, '')}</p>${volver}</div>`, 400);
  });

  // WordPress (mu-plugin iaprop-acceso): el sitio genera el código y aquí solo se manda por el servicio de correo.
  const authWp = (c) => { if (!config.wpGenKey || config.wpGenKey.length < 24 || !igual(c.req.header('x-iaprop-key'), config.wpGenKey)) throw new HttpError(401, 'X-IAprop-Key inválida'); };
  const porCorreo = new Map();
  app.post('/acceso/v1/enviar-codigo', wrap(async (c) => {
    authWp(c);
    const b = await c.req.json().catch(() => ({}));
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) || !/^\d{6}$/.test(String(b.codigo || ''))) throw new HttpError(400, 'datos inválidos');
    const ahora = Date.now(); const l = (porCorreo.get(email) || []).filter((t) => ahora - t < 3600000);
    if (l.length >= 8) throw new HttpError(429, 'demasiados códigos');
    l.push(ahora); porCorreo.set(email, l);
    const r = await enviarCodigo(email, String(b.codigo), { negocio: String(b.negocio || '').slice(0, 80), motivo: 'acceso' });
    if (!r.entregado) throw new HttpError(503, 'no se pudo enviar');
    return { ok: true };
  }));
  app.get('/acceso/google/wp', async (c) => {
    const u = A.googleActivo() ? await A.urlGoogleWp(c.req.query('d'), c.req.query('s')) : null;
    if (u) return c.redirect(u, 302);
    return c.text('La liga para entrar ya venció. Vuelve a intentarlo desde tu página.', 400);
  });

  app.post('/entrevista/v1/sesiones/:id/sitio-vivo', wrap(async (c) => {
    auth(c);
    const e = await db.obtener(c.req.param('id'));
    if (!e) throw new HttpError(404, 'no existe');
    const b = await c.req.json().catch(() => ({}));
    const dominio = b.dominio ? String(b.dominio).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') : null;
    if (dominio && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) throw new HttpError(400, 'dominio inválido');
    const sv = await S.crearSitioVivo(e, { slug: b.slug }).catch((x) => { throw new HttpError(x.status || 500, x.message); });
    // El dominio queda anotado; sus ligas y el acceso del dueño salen cuando su certificado ya pasó la revisión (cron).
    if (dominio && sv.dominio !== dominio) await ponerDominioEnSitio({ sv, entrevista: e, dominio });
    return { sitio_vivo_id: sv.id, slug: sv.slug, previa: `${config.publicUrl}/s/${sv.slug}`, panel_previa: `${config.publicUrl}/s/${sv.slug}/admin`, dominio: sv.dominio, url: sv.dominio ? `https://${sv.dominio}/` : null, admin: sv.dominio ? `https://${sv.dominio}/admin` : null, admin_email: sv.admin_email };
  }));

  // Rehacer como sitio en vivo una entrevista hecha en WordPress: {enviar?, reinterpretar?} (reinterpreta todo el historial).
  app.post('/entrevista/v1/sesiones/:id/rehacer-app', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    const { rehacerComoApp } = await import('./rehacer.js');
    return rehacerComoApp(c.req.param('id'), { enviar: b.enviar === true, reinterpretar: b.reinterpretar !== false }).catch((x) => { throw new HttpError(x.status || 500, x.message); });
  }));
  // Elegir la propuesta por fuera del chat (p. ej. pilotos sin cliente) y crear el sitio en vivo: {elegido:"A", colores_de?}.
  app.post('/entrevista/v1/sesiones/:id/rehacer-app/elegir', wrap(async (c) => {
    auth(c);
    const b = await c.req.json().catch(() => ({}));
    const { elegirYCrear } = await import('./rehacer.js');
    return elegirYCrear(c.req.param('id'), { elegido: String(b.elegido || '').toUpperCase(), colores_de: b.colores_de || null }).catch((x) => { throw new HttpError(x.status || 500, x.message); });
  }));

  // Preparar 6 opciones de diseño nuevas y mandárselas por el chat (sin tocar su página): {comentario?, referencias?: [url]}.
  // Sin comentario, toma lo que pidió en sus últimos mensajes (estilo y ligas de referencia).
  app.post('/entrevista/v1/sesiones/:id/opciones-nuevas', wrap(async (c) => {
    auth(c);
    const id = c.req.param('id');
    const b = await c.req.json().catch(() => ({}));
    const { prepararOpcionesNuevas, ligasReferencia } = await import('./rediseno.js');
    let comentario = String(b.comentario || '');
    if (!comentario) comentario = (await db.ultimosMensajes(id, 30)).filter((m) => m.rol === 'cliente').map((m) => m.transcripcion || m.contenido || '').join('\n').slice(-3000);
    const referencias = [...new Set([...(Array.isArray(b.referencias) ? b.referencias : []), ...ligasReferencia(comentario)])];
    prepararOpcionesNuevas(id, { comentario, referencias, enviar: b.enviar !== false }).catch((err) => console.error('rediseno', err));
    return { ok: true, en_proceso: true, referencias };
  }));
  // Mandar por el chat las opciones nuevas ya preparadas (cuando se generaron con enviar:false para revisarlas antes).
  app.post('/entrevista/v1/sesiones/:id/opciones-nuevas/enviar', wrap(async (c) => {
    auth(c);
    const { enviarOpcionesNuevas } = await import('./rediseno.js');
    return enviarOpcionesNuevas(c.req.param('id')).catch((x) => { throw new HttpError(409, x.message); });
  }));

  // Medición (GA4 / Meta Pixel): la pone el equipo. {ga4?, pixel?}; vacío = quitar.
  app.put('/entrevista/v1/sitios-vivos/:id/medicion', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const sv = await S.porId(c.req.param('id'));
    if (!sv) throw new HttpError(404, 'no existe');
    const { limpiarMedicion } = await import('./medicion.js');
    let m;
    try { m = limpiarMedicion(await c.req.json().catch(() => ({}))); } catch (x) { throw new HttpError(400, x.message); }
    await q(`UPDATE sitios_vivos SET medicion=$2, version=version+1, actualizado=now() WHERE id=$1`, [sv.id, Object.keys(m).length ? m : null]);
    S.invalidar(sv.id);
    await db.evento(sv.entrevista_id, 'medicion_sitio', m).catch(() => {});
    return { ok: true, sitio_vivo_id: sv.id, medicion: m };
  }));

  app.get('/entrevista/v1/sitios-vivos/:id', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const sv = await S.porId(c.req.param('id'));
    if (!sv) throw new HttpError(404, 'no existe');
    const cambios = (await q(`SELECT seccion, creado FROM panel_cambios WHERE sitio_id=$1 ORDER BY id DESC LIMIT 20`, [sv.id])).rows;
    return { ...sv, cambios };
  }));

  // Blog (13-dic-2026): entradas mandadas por otro sistema, lista y ocultar una. La fuente normal es el publicador.
  app.post('/entrevista/v1/sitios-vivos/:id/blog', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const sv = await S.porId(c.req.param('id'));
    if (!sv) throw new HttpError(404, 'no existe');
    const B = await import('./blog.js');
    let en;
    try { en = B.entradaManual(await c.req.json().catch(() => ({}))); } catch (x) { throw new HttpError(x.status || 400, x.message); }
    const nuevas = await B.guardarEntradas(sv.id, [en]);
    S.invalidar(sv.id);
    return { ok: true, nueva: nuevas > 0, slug: (await q(`SELECT slug FROM blog_entradas WHERE sitio_id=$1 AND origen=$2 AND origen_id=$3`, [sv.id, en.origen, en.origen_id])).rows[0]?.slug };
  }));
  app.get('/entrevista/v1/sitios-vivos/:id/blog', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const sv = await S.porId(c.req.param('id'));
    if (!sv) throw new HttpError(404, 'no existe');
    const B = await import('./blog.js');
    return { entradas: (await B.listarEntradas(sv.id)).map((e) => ({ id: e.id, slug: e.slug, titulo: e.titulo, publicada: e.publicada })) };
  }));
  app.delete('/entrevista/v1/sitios-vivos/:id/blog/:entrada', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const sv = await S.porId(c.req.param('id'));
    if (!sv) throw new HttpError(404, 'no existe');
    const B = await import('./blog.js');
    const r = await B.ocultarEntrada(sv.id, c.req.param('entrada'));
    if (!r) throw new HttpError(404, 'no existe');
    S.invalidar(sv.id);
    return { ok: true };
  }));
  app.post('/entrevista/v1/blog/sincronizar', wrap(async (c) => {
    auth(c);
    await S.migrarPanel();
    const B = await import('./blog.js');
    return B.sincronizarConPublicador({ invalidar: S.invalidar });
  }));
  // Publicaciones de un sitio con su propia cuenta en el publicador → su blog (firma HMAC por sitio).
  app.post('/blog/v1/publicador/webhook/:id', async (c) => {
    const crudo = await c.req.text();
    try {
      await S.migrarPanel();
      const B = await import('./blog.js');
      const r = await B.avisoDeSitio(c.req.param('id'), crudo, c.req.header('x-publicador-firma'), { invalidar: S.invalidar });
      return c.json(r.cuerpo, r.status);
    } catch (x) { console.error('[blog] aviso del publicador', x.message); return c.json({ error: true }, 500); }
  });
  import('./blog.js').then((B) => B.iniciarSincronizacion({ invalidar: S.invalidar })).catch((e) => console.error('[blog] inicio', e.message));
}
