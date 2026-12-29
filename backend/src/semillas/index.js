// Sitios sembrados desde el repo (14-dic-2026): migra al creador la página de un cliente que ya existía en otro lado
// (p. ej. Lovable), sin entrevista por chat. Cada carpeta de src/semillas/ trae semilla.json (brief, fotos y estilos a
// elegir) y sus fotos. Corre al arrancar, en segundo plano y una sola vez por carpeta: si su sitio en vivo ya existe, no
// hace nada. No le manda nada a nadie (canal "semilla", sin callback ni correo).
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import * as db from '../entrevista/db.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** Letra a elegir: la primera opción cuyo estilo esté en la lista (en ese orden); si ninguna, la primera. */
export function letraPorEstilo(opciones = [], estilos = []) {
  for (const s of estilos) { const o = opciones.find((x) => x.estilo === s); if (o) return o.etiqueta || o.letra; }
  return opciones[0]?.etiqueta || opciones[0]?.letra || null;
}

export async function sembrar(carpeta) {
  const s = JSON.parse(await fs.readFile(path.join(DIR, carpeta, 'semilla.json'), 'utf8'));
  if (!s.usuario_id || !s.brief?.negocio?.nombre) throw new Error('semilla.json sin usuario_id o sin nombre');
  const { porEntrevista } = await import('../panel/sitios.js');
  const { traerOriginales, traerVideos } = await import('../panel/plantilla_propia.js');
  const fotos = s.plantilla_propia ? await traerOriginales(s.plantilla_propia) : 0;
  if (fotos) console.log('[semillas] imágenes originales', JSON.stringify({ carpeta, fotos }));
  const medios = async (sv) => { // videos y blog: después de que el sitio existe, porque tardan más
    const blog = await ponerBlog(sv, carpeta);
    const videos = s.plantilla_propia ? await traerVideos(s.plantilla_propia) : 0;
    if (videos || blog) (await import('../panel/sitios.js')).invalidar(sv.id);
    return { ...(videos ? { videos } : {}), ...(blog ? { blog } : {}) };
  };
  let e = await db.ultima(s.usuario_id);
  if (e) { // ya sembrada: solo se aplican la página propia y el dominio si cambiaron
    const ya = await porEntrevista(e.id);
    if (ya) {
      const pp = await aplicarPlantilla(ya, e, s.plantilla_propia);
      const dom = s.dominio ? await conectarDominio(ya, e, s.dominio) : null;
      const wa = await ponerWhatsapp(ya, e, s.whatsapp);
      const cb = await ponerClavesBot(ya, s.claves_bot);
      const md = await medios(ya);
      return pp || dom || wa || cb || Object.keys(md).length ? { ...md, ...(pp ? { plantilla: pp } : {}), ...(dom ? { dominio: dom } : {}), ...(wa ? { whatsapp: wa } : {}), ...(cb ? { claves_bot: cb } : {}) } : null;
    }
  }
  if (!e) {
    const id = crypto.randomUUID();
    await db.crear({ id, usuario_id: s.usuario_id, canal: 'semilla', metadata: { origen: 'semilla', carpeta } });
    await db.guardar(id, { brief: s.brief, estado: 'completada', nombre: s.brief.negocio.nombre, arquetipo_slug: s.brief.negocio.arquetipo || null });
    e = await db.obtener(id);
    await db.evento(id, 'semilla_creada', { carpeta });
  }
  // Fotos: se copian a las mismas rutas públicas que las del chat y quedan como material del cliente.
  const ya = new Set((await db.assetsDe(e.id)).map((a) => a.clave));
  const dirPub = path.join(config.dataDir, 'chat');
  await fs.mkdir(dirPub, { recursive: true });
  for (const [i, f] of (s.fotos || []).entries()) {
    const clave = `semilla${i + 1}`;
    if (ya.has(clave)) continue;
    const ext = path.extname(f.archivo).slice(1).toLowerCase();
    if (!MIME[ext]) continue;
    const nombre = `${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.${ext === 'jpeg' ? 'jpg' : ext}`;
    await fs.copyFile(path.join(DIR, carpeta, f.archivo), path.join(dirPub, nombre));
    await db.insertarAsset(e.id, { clave, tipo: f.tipo || 'foto_otro', url: `${config.publicUrl}/chat/archivos/${nombre}`, mime: MIME[ext], nota: 'sembrada desde el repo', descripcion_ia: f.descripcion || null, calidad: 'buena', usar: true, origen: 'semilla' });
  }
  if (s.directa) {
    const r = await sembrarDirecta(carpeta, s, e);
    return { ...r, ...await medios({ id: r.sitio_vivo_id, contenido: {} }) };
  }
  // Propuestas (sin mandarlas a nadie), elección por estilo y sitio en vivo.
  const { rehacerComoApp, elegirYCrear } = await import('../panel/rehacer.js');
  e = await db.obtener(e.id);
  if (!e.brief?.marca?.propuestas?.opciones?.length) await rehacerComoApp(e.id, { enviar: false, reinterpretar: false });
  e = await db.obtener(e.id);
  const letra = letraPorEstilo(e.brief?.marca?.propuestas?.opciones, s.elegir || []);
  if (!letra) throw new Error('no se generaron propuestas');
  const r = await elegirYCrear(e.id, { elegido: letra });
  const { q } = db;
  if (s.slug) await q(`UPDATE sitios_vivos SET slug=$2 WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM sitios_vivos WHERE slug=$2)`, [r.sitio_vivo_id, s.slug]).catch(() => {});
  // Publicación automática encendida desde el inicio (solo actúa cuando el sitio quede ligado al publicador).
  const AP = await import('../panel/auto_publicar.js');
  const sv = (await q(`SELECT * FROM sitios_vivos WHERE id=$1`, [r.sitio_vivo_id])).rows[0];
  await AP.ponerAuto(sv, true).catch((x) => console.error('[semillas] auto', x.message));
  await db.evento(e.id, 'semilla_sitio_vivo', { carpeta, letra, sitio_vivo_id: sv.id, slug: sv.slug });
  await aplicarPlantilla(sv, e, s.plantilla_propia);
  await ponerWhatsapp(sv, e, s.whatsapp);
  const dom = s.dominio ? await conectarDominio(sv, e, s.dominio) : null;
  return { carpeta, letra, sitio_vivo_id: sv.id, slug: sv.slug, ...(dom ? { dominio: dom } : {}) };
}

/**
 * Semilla directa (28-dic-2026, "directa": true): el sitio ES la página propia, así que no se generan propuestas con IA
 * ni se enciende la publicación automática. Se anota una propuesta mínima porque el sitio en vivo la necesita para existir.
 */
async function sembrarDirecta(carpeta, s, e) {
  if (!s.plantilla_propia) throw new Error('una semilla directa necesita plantilla_propia');
  const m = e.brief?.marca || {};
  const op = { letra: 'A', etiqueta: 'A', nombre: 'Su página de antes', estilo: m.estilo || 'elegante', paleta: m.paleta_elegida?.colores || {}, tipografia: m.tipografia_elegida || {} };
  const brief = { ...e.brief, marca: { ...m, propuestas: { estado: 'elegida', elegido: 'A', ronda: 0, opciones: [op], comentario: '(página propia, sin propuestas)' } } };
  await db.guardar(e.id, { brief });
  e = await db.obtener(e.id);
  const { crearSitioVivo } = await import('../panel/sitios.js');
  const sv = await crearSitioVivo(e, { slug: s.slug || null });
  await db.evento(e.id, 'semilla_sitio_vivo', { carpeta, letra: 'A', sitio_vivo_id: sv.id, slug: sv.slug, directa: true });
  await aplicarPlantilla(sv, e, s.plantilla_propia);
  const dom = s.dominio ? await conectarDominio(sv, e, s.dominio) : null;
  return { carpeta, letra: 'A', sitio_vivo_id: sv.id, slug: sv.slug, ...(dom ? { dominio: dom } : {}) };
}

/**
 * Página propia (14-dic-2026): el sitio en vivo muestra la página exacta que el cliente ya tenía (src/plantillas/<nombre>/)
 * con las propiedades del panel. Una sola vez por cambio; devuelve el nombre aplicado o null si ya estaba igual.
 */
export async function aplicarPlantilla(sv, e, nombre) {
  const actual = sv.contenido?.plantilla_propia || null;
  const nuevo = nombre || null;
  if (actual === nuevo) return null;
  const { q } = db;
  await q(`UPDATE sitios_vivos SET contenido = CASE WHEN $2::text IS NULL THEN contenido - 'plantilla_propia' ELSE contenido || jsonb_build_object('plantilla_propia', $2::text) END, version=version+1, actualizado=now() WHERE id=$1`, [sv.id, nuevo]);
  const { invalidar } = await import('../panel/sitios.js');
  invalidar(sv.id);
  await db.evento(e.id, 'semilla_plantilla', { sitio_vivo_id: sv.id, plantilla: nuevo });
  return nuevo || 'ninguna';
}

/**
 * Entradas del blog escritas en el repo (blog.json de la carpeta: { id, slug, titulo, texto, imagenes, videos, publicada }).
 * Se guardan cuando el archivo cambia; lo que se oculte en el panel sigue oculto. {{ORIGEN}} es la dirección pública.
 */
export async function ponerBlog(sv, carpeta) {
  let crudo;
  try { crudo = await fs.readFile(path.join(DIR, carpeta, 'blog.json'), 'utf8'); } catch { return null; }
  const huella = crypto.createHash('sha256').update(crudo).digest('hex').slice(0, 16);
  if (sv.contenido?.blog_semilla === huella) return null;
  const B = await import('../panel/blog.js');
  const entradas = JSON.parse(crudo.replace(/\{\{ORIGEN\}\}/g, config.urlClientes || '')).map((x) => ({ ...B.entradaManual({ ...x, origen: 'semilla' }), slug: x.slug }));
  const nuevas = await B.guardarEntradas(sv.id, entradas);
  await db.q(`UPDATE sitios_vivos SET contenido = contenido || $2::jsonb, version=version+1, actualizado=now() WHERE id=$1`, [sv.id, JSON.stringify({ blog_semilla: huella })]);
  return { entradas: entradas.length, nuevas };
}

/**
 * WhatsApp del sitio (23-dic-2026): lo guarda en Contacto, igual que si se escribiera en su panel, para el botón de las
 * fichas de propiedad. Una sola vez por número: si después se cambia o se borra en el panel, manda lo del panel.
 */
export async function ponerWhatsapp(sv, e, numero) {
  const n = String(numero || '').replace(/\D/g, '');
  if (!n) return null;
  const { q } = db;
  const { porId, contenidoActual, invalidar } = await import('../panel/sitios.js');
  const actual = await porId(sv.id); // la fila puede haber cambiado en los pasos anteriores
  if (actual.contenido?.whatsapp_semilla === n) return null;
  const contacto = { ...contenidoActual(e, actual).contacto, whatsapp: n };
  await q(`UPDATE sitios_vivos SET contenido = contenido || $2::jsonb, version=version+1, actualizado=now() WHERE id=$1`, [sv.id, JSON.stringify({ contacto, whatsapp_semilla: n })]);
  invalidar(sv.id);
  await db.evento(e.id, 'semilla_whatsapp', { sitio_vivo_id: sv.id, whatsapp: n });
  return n;
}

/**
 * Claves del bot de WhatsApp para las propiedades que ya estaban en el sitio ({ id de IAprop: clave }). Solo llena las que
 * no tienen: lo que mande el publicador de IAprop manda. Devuelve cuántas puso, o null si ninguna.
 */
export async function ponerClavesBot(sv, claves) {
  const pares = Object.entries(claves || {});
  if (!pares.length) return null;
  const { ponerClaveBot } = await import('../panel/propiedades.js');
  const { migrarIaprop } = await import('../panel/iaprop.js');
  const { subirVersion } = await import('../panel/sitios.js');
  await migrarIaprop();
  const faltan = (await db.q(`SELECT id, externo FROM propiedades WHERE sitio_id=$1 AND externo = ANY($2) AND clave_bot IS NULL`, [sv.id, pares.map(([k]) => k)])).rows;
  let n = 0;
  for (const p of faltan) if (await ponerClaveBot(sv.id, p.id, claves[p.externo])) n++;
  if (n) await subirVersion(sv);
  return n || null;
}

export const normalizarDominio = (d) => String(d || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');

/**
 * Conecta el dominio propio del cliente al sitio en vivo (una sola vez): lo guarda en el sitio, lo registra para el
 * middleware de dominios (modo "vivo") y, si el dominio está en la cuenta de GoDaddy, apunta su DNS al servidor.
 * No entrega acceso ni manda avisos. Devuelve lo hecho para el log, o null si ya estaba conectado.
 */
export async function conectarDominio(sv, e, dominioCrudo) {
  const dominio = normalizarDominio(dominioCrudo);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominio)) throw new Error(`dominio inválido: ${dominioCrudo}`);
  if (sv.dominio === dominio) return null;
  const { q } = db;
  await q(`UPDATE sitios_vivos SET dominio=$2, actualizado=now() WHERE id=$1`, [sv.id, dominio]);
  const { asignarDominio } = await import('../generador/dominios.js');
  await asignarDominio({ dominio, entrevista_id: e.id, modo: 'vivo', datos: { nombre: e.brief?.negocio?.nombre || e.nombre, sitio_vivo_id: sv.id } });
  let dns;
  try { const { apuntarDominio } = await import('../generador/dns_godaddy.js'); dns = await apuntarDominio(dominio); }
  catch (x) { dns = { ok: false, error: x.message }; }
  await db.evento(e.id, 'semilla_dominio', { dominio, sitio_vivo_id: sv.id, dns });
  return { dominio, dns };
}

export async function sembrarTodo() {
  const carpetas = (await fs.readdir(DIR, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory()).map((d) => d.name);
  for (const c of carpetas) {
    try {
      const r = await sembrar(c);
      if (r) console.log(r.letra ? '[semillas] sitio en vivo' : '[semillas] actualizado', JSON.stringify(r));
    } catch (err) { console.error('[semillas]', c, err.message); }
  }
}

export function iniciarSemillas() { setTimeout(() => { sembrarTodo().catch((x) => console.error('[semillas]', x.message)); }, 90_000); }
