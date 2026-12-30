import crypto from 'node:crypto';
// Sitios en vivo (plataforma "app"): la página se arma en cada visita desde la base `web_builder`
// con la propuesta que eligió el cliente (misma composición, tipografía y paleta) y el contenido que él edita en su panel.
// El HTML se guarda en memoria por versión: editar sube la versión y la siguiente visita ya ve el cambio.
import * as db from '../entrevista/db.js';
import { mergeProfundo } from '../entrevista/agente.js';
import { procesarMateriales } from '../generador/materiales.js';
import { renderPropuestas } from '../generador/propuestas_html.js';
import { giroCorto } from '../generador/propuestas_general.js';
import { parPorNombres } from '../generador/fuentes.js';
import { REDES, normalizarRedes } from '../entrevista/redes.js';
import { config } from '../config.js';
import { indiceDeLetra } from '../generador/opciones/registro.js';
import { sembrarPromociones, conPromocionesPanel, limpiarPromociones, conservarFotosPromociones } from './promociones.js';
import { sembrarMenu, esMenuV2, menuEscrito, destacadosDeMenu, conservarFotosMenu, conInfoFotos, aplicarTextos, SECCION_SOLO_DESTACADOS } from './contenido_extra.js';

const q = db.q;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SCHEMA_PANEL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS sitios_vivos (
  id             serial PRIMARY KEY,
  entrevista_id  uuid NOT NULL UNIQUE REFERENCES entrevistas(id),
  slug           text UNIQUE NOT NULL,
  dominio        text UNIQUE,
  admin_email    text NOT NULL,
  contenido      jsonb NOT NULL DEFAULT '{}',
  version        int NOT NULL DEFAULT 1,
  estado         text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','pausado')),
  acceso_entregado timestamptz,
  creado         timestamptz NOT NULL DEFAULT now(),
  actualizado    timestamptz NOT NULL DEFAULT now()
);
-- Enlace mágico permanente al panel (Ari lo manda por el chat; solo el dueño lo tiene).
ALTER TABLE sitios_vivos ADD COLUMN IF NOT EXISTS llave text UNIQUE;
ALTER TABLE sitios_vivos ADD COLUMN IF NOT EXISTS url_publica text;
ALTER TABLE sitios_vivos ADD COLUMN IF NOT EXISTS medicion jsonb;
UPDATE sitios_vivos SET llave = replace(replace(encode(gen_random_bytes(24),'base64'),'/','_'),'+','-') WHERE llave IS NULL;
CREATE TABLE IF NOT EXISTS codigos_panel (
  id           serial PRIMARY KEY,
  sitio_id     int NOT NULL REFERENCES sitios_vivos(id) ON DELETE CASCADE,
  email        text NOT NULL,
  codigo_hash  text NOT NULL,
  intentos     int NOT NULL DEFAULT 0,
  usado        timestamptz,
  expira       timestamptz NOT NULL,
  creado       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS codigos_panel_sitio_idx ON codigos_panel (sitio_id, id DESC);
CREATE TABLE IF NOT EXISTS panel_tokens_usados (jti text PRIMARY KEY, expira timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS panel_cambios (
  id         serial PRIMARY KEY,
  sitio_id   int NOT NULL REFERENCES sitios_vivos(id) ON DELETE CASCADE,
  seccion    text NOT NULL,
  antes      jsonb,
  despues    jsonb,
  creado     timestamptz NOT NULL DEFAULT now()
);
`;

let migrado = false;
export async function migrarPanel() {
  if (migrado) return;
  await q(SCHEMA_PANEL);
  migrado = true;
}

export const porId = async (id) => (await q(`SELECT * FROM sitios_vivos WHERE id=$1`, [Number(id)])).rows[0] || null;
export const porSlug = async (slug) => (await q(`SELECT * FROM sitios_vivos WHERE slug=$1`, [String(slug)])).rows[0] || null;
export const porEntrevista = async (id) => (await q(`SELECT * FROM sitios_vivos WHERE entrevista_id=$1`, [id])).rows[0] || null;

/* ---------------- Contenido editable ---------------- */
// Secciones que el dueño administra. Cada una se guarda completa en sitios_vivos.contenido.<seccion>.
export const SECCIONES = ['portada', 'oferta', 'menu', 'promocion', 'promociones', 'contacto', 'redes', 'faq', 'testimonios', 'historia', 'titulos', 'pies', 'negocio', 'textos', 'fotos_info'];
// Títulos de sección que el cliente puede cambiar (por id de la sección en la página).
export const TITULOS_SECCION = ['trabajo', 'servicios', 'sobre', 'resenas', 'faq', 'contacto', 'galeria'];
/** URL de una imagen sin parámetros (?w=…), para ubicarla aunque cambie el tamaño servido. */
export const urlBase = (u) => String(u || '').trim().split(/[?#]/)[0];

const txt = (v, max = 400) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim().slice(0, max));
const largo = (v, max = 2000) => (v === null || v === undefined ? '' : String(v).replace(/\r/g, '').trim().slice(0, max));
const lista = (v, max = 60) => (Array.isArray(v) ? v.slice(0, max) : []);

/** Valida y limpia lo que manda el panel para una sección. Lanza Error con mensaje para el usuario. */
export function limpiarSeccion(seccion, d = {}) {
  switch (seccion) {
    case 'portada': return { titular: txt(d.titular, 160), subtitulo: largo(d.subtitulo, 600), cta: txt(d.cta, 30) };
    case 'oferta': return {
      mostrar_precios: d.mostrar_precios !== false,
      // La descripción conserva renglones y viñetas tal cual (el cliente las escribe así); grupo = categoría opcional.
      items: lista(d.items).map((x) => ({ grupo: txt(x.grupo, 90), nombre: txt(x.nombre, 120), descripcion_corta: largo(x.descripcion_corta, 1500), precio_o_rango: txt(x.precio_o_rango, 60), destacado: !!x.destacado })).filter((x) => x.nombre),
    };
    // Menú administrable (9-dic-2026): cada platillo con su foto (opcional) y "Destacar"; la sección solo_destacados no sale en
    // el menú escrito (son platillos de "Lo más pedido" que no están en la carta). foto/destacado ausentes = se conservan.
    case 'menu': return {
      v: 2,
      secciones: lista(d.secciones, 31).map((s) => ({ seccion: txt(s.seccion, 60) || (s.solo_destacados ? SECCION_SOLO_DESTACADOS : ''), ...(s.solo_destacados ? { solo_destacados: true } : {}), items: lista(s.items, 80).map((i) => ({
        nombre: txt(i.nombre, 90), precio: txt(i.precio, 40), descripcion: txt(i.descripcion, 200),
        ...(i.foto === undefined ? {} : { foto: limpiarFoto(i.foto) }),
        ...(i.destacado === undefined ? {} : { destacado: !!i.destacado }),
        ...(Number.isFinite(Number(i.orden)) && i.orden !== null && i.orden !== '' ? { orden: Number(i.orden) } : {}),
      })).filter((i) => i.nombre) })).filter((s) => s.seccion && s.items.length),
    };
    case 'negocio': {
      const nombre = txt(d.nombre, 120);
      if (!nombre) throw new Error('Escribe el nombre de tu negocio');
      return { nombre };
    }
    // Textos fijos de la página (botones, etiquetas, títulos de la plantilla): {de: texto como lo arma la plantilla, a: cómo debe verse}.
    case 'textos': return { items: lista(d.items, 300).map((x) => ({ de: largo(x.de, 600), a: largo(x.a, 600) })).filter((x) => x.de && x.a !== x.de) };
    // Nombre y visibilidad de fotos que no son archivos sueltos (recortes del menú o de un flyer), por URL.
    case 'fotos_info': return { items: lista(d.items, 200).map((x) => ({ url: urlBase(x.url), nombre: txt(x.nombre, 90), oculta: !!x.oculta })).filter((x) => /^https?:\/\//.test(x.url) && (x.nombre || x.oculta)) };
    case 'promocion': return { texto: txt(d.texto, 200) };
    // Promociones con foto, título, precio y descripción (19-dic-2026): la sección "Promociones" de la página.
    case 'promociones': return limpiarPromociones(d, { txt, largo, limpiarFoto });
    case 'contacto': {
      const tel = (v) => String(v || '').replace(/[^\d+]/g, '').slice(0, 16);
      const email = txt(d.email, 120).toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw new Error('El correo no es válido');
      const maps = txt(d.google_maps_url, 500);
      if (maps && !/^https:\/\//i.test(maps)) throw new Error('La liga de Google Maps debe empezar con https://');
      return { whatsapp: tel(d.whatsapp), telefono: tel(d.telefono), email, direccion: txt(d.direccion, 240), google_maps_url: maps, horarios: largo(d.horarios, 300), mensaje_whatsapp_inicial: txt(d.mensaje_whatsapp_inicial, 200) };
    }
    case 'redes': return normalizarRedes(Object.fromEntries(REDES.map((r) => [r, txt(d[r], 200)])));
    case 'faq': return { items: lista(d.items, 30).map((x) => ({ pregunta: txt(x.pregunta, 200), respuesta: largo(x.respuesta, 800) })).filter((x) => x.pregunta && x.respuesta) };
    case 'testimonios': return { items: lista(d.items, 30).map((x) => ({ nombre: txt(x.nombre, 80), texto: largo(x.texto, 600), fuente: txt(x.fuente, 60) })).filter((x) => x.texto) };
    case 'historia': return { texto: largo(d.texto, 1200) };
    case 'titulos': {
      const o = {};
      for (const [k, v] of Object.entries(d || {})) {
        if (!TITULOS_SECCION.includes(k)) throw new Error(`No hay título "${k}" (válidos: ${TITULOS_SECCION.join(', ')})`);
        const t = txt(v, 80);
        if (t) o[k] = t;
      }
      return o;
    }
    case 'pies': return { items: lista(d.items, 40).map((x) => ({ imagen: urlBase(x.imagen), texto: largo(x.texto, 400) })).filter((x) => /^https?:\/\//.test(x.imagen) && x.texto) };
    default: throw new Error('Sección desconocida');
  }
}

/** Foto de un platillo: {url, img (versión sin fondo), ancho, alto, recortado} o null. */
function limpiarFoto(f) {
  if (!f || typeof f !== 'object') return null;
  const url = urlBase(f.url), img = urlBase(f.img || f.url);
  if (!/^https?:\/\//.test(url) || !/^https?:\/\//.test(img)) return null;
  const n = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);
  return { url, img, ancho: n(f.ancho), alto: n(f.alto), recortado: !!f.recortado, ...(f.recorte ? { recorte: true } : {}) };
}

const direccionTexto = (d) => (d && typeof d === 'object' ? [d.calle, d.colonia, d.ciudad, d.estado].filter(Boolean).join(', ') : d || '');

/** Lo que el panel muestra en cada sección: lo editado, o lo que salió de la entrevista si aún no se toca. */
export function contenidoActual(entrevista, sv, mat = null) {
  const b = entrevista.brief || {};
  const k = sv.contenido || {};
  const prop = b.marca?.propuestas || {};
  const i = indiceDeLetra(prop.elegido || 'A');
  const v = prop.textos?.variantes?.[i] || prop.textos?.variantes?.[0] || {};
  const c = b.contacto || {};
  return {
    portada: k.portada || { titular: v.titular || '', subtitulo: v.subtitulo || '', cta: v.cta || '' },
    oferta: k.oferta || { mostrar_precios: b.oferta?.mostrar_precios !== false, items: (b.oferta?.items || []).map((x) => ({ grupo: x.grupo || '', nombre: x.nombre || '', descripcion_corta: x.descripcion_corta || x.descripcion || '', precio_o_rango: x.precio_o_rango || x.precio || '', destacado: !!x.destacado })) },
    menu: esMenuV2(k.menu) ? k.menu : k.menu ? { v: 2, secciones: k.menu.secciones || [] } : sembrarMenu(mat),
    promocion: k.promocion || { texto: b.oferta?.promocion_actual || '' },
    promociones: k.promociones || sembrarPromociones(mat),
    contacto: k.contacto || { whatsapp: c.whatsapp || '', telefono: c.telefono || '', email: c.email || '', direccion: direccionTexto(c.direccion), google_maps_url: c.google_maps_url || '', horarios: typeof c.horarios === 'string' ? c.horarios : '', mensaje_whatsapp_inicial: c.mensaje_whatsapp_inicial || '' },
    redes: k.redes || normalizarRedes(c.redes || {}),
    faq: k.faq || { items: (b.faq || []).map((x) => ({ pregunta: x.pregunta || '', respuesta: x.respuesta || '' })) },
    testimonios: k.testimonios || { items: (b.confianza?.testimonios || []).map((x) => ({ nombre: x.nombre || '', texto: x.texto || '', fuente: x.fuente || '' })) },
    historia: k.historia || { texto: prop.textos?.sobre || b.confianza?.historia_corta || '' },
    titulos: k.titulos || {},
    pies: k.pies || { items: [] },
    negocio: k.negocio || { nombre: b.negocio?.nombre || '' },
    textos: k.textos || { items: [] },
    fotos_info: k.fotos_info || { items: [] },
    es_menu: b.negocio?.arquetipo === 'restaurante',
    es_inmobiliaria: b.negocio?.arquetipo === 'inmobiliaria',
  };
}

/** Brief + textos que usa el render, con lo editado encima del brief de la entrevista. */
export function aplicarContenido(entrevista, sv) {
  const b = entrevista.brief || {};
  const k = sv.contenido || {};
  const parche = {};
  if (k.oferta) parche.oferta = { items: k.oferta.items, mostrar_precios: k.oferta.mostrar_precios };
  if (k.promocion) parche.oferta = { ...(parche.oferta || {}), promocion_actual: k.promocion.texto || null };
  if (k.contacto) parche.contacto = { ...k.contacto, direccion: k.contacto.direccion || null, email: k.contacto.email || null };
  if (k.redes) parche.contacto = { ...(parche.contacto || {}), redes: k.redes };
  if (k.faq) parche.faq = k.faq.items;
  if (k.testimonios) parche.confianza = { testimonios: k.testimonios.items };
  if (k.historia) parche.confianza = { ...(parche.confianza || {}), historia_corta: k.historia.texto || null };
  if (k.negocio?.nombre) parche.negocio = { nombre: k.negocio.nombre };
  if (k.fotos?.portada_asset_id) parche.fotos = { vertical_hero_asset_id: k.fotos.portada_asset_id, portada_manual: true };
  // mergeProfundo reemplaza los arreglos completos (items, faq, testimonios), que es lo que el panel manda.
  const brief = mergeProfundo(b, parche);
  const prop = b.marca?.propuestas || {};
  const i = indiceDeLetra(prop.elegido || 'A');
  const variantes = [...(prop.textos?.variantes || [])];
  if (k.portada) variantes[i] = { ...(variantes[i] || {}), ...Object.fromEntries(Object.entries(k.portada).filter(([, x]) => x)) };
  const textos = { ...(prop.textos || {}), variantes, ...(k.historia ? { sobre: k.historia.texto } : {}), ...(k.titulos && Object.keys(k.titulos).length ? { secciones: { ...(prop.textos?.secciones || {}), ...k.titulos } } : {}) };
  return { brief, textos };
}

/** Diseño congelado de la propuesta elegida: letra, tipografía y paleta (o la paleta de la opción que pidió mezclar). */
export function disenoElegido(brief) {
  const prop = brief?.marca?.propuestas;
  if (!prop?.elegido) return null;
  const op = (prop.opciones || []).find((o) => (o.etiqueta || o.letra) === prop.elegido);
  if (!op) return null;
  const deColores = prop.colores_de ? (prop.opciones || []).find((o) => (o.etiqueta || o.letra) === prop.colores_de) : null;
  return {
    letra: op.letra || op.etiqueta,
    fuentes: parPorNombres({ ...(op.tipografia || {}), estilo: op.estilo }),
    paleta: (deColores || op).paleta,
    ronda: prop.ronda || 0,
  };
}

// Convierte la propuesta en sitio: indexable, sin etiqueta "Propuesta X" y con título real.
export function comoSitio(html, brief, { letra, dominio } = {}) {
  const n = brief.negocio || {};
  const giro = giroCorto(n.giro_texto);
  const titulo = [n.nombre, giro && n.ciudad ? `${giro} en ${n.ciudad}` : giro].filter(Boolean).join(' · ');
  return html
    .replace('<meta name="robots" content="noindex">', dominio ? `<link rel="canonical" href="https://${esc(dominio)}/">` : '<meta name="robots" content="noindex">')
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(titulo || n.nombre || '')}</title>`)
    .replace(/<span class="etq">[^<]*<\/span>/, '')
    .replace(new RegExp(` · Propuesta ${letra}: [^<]*</footer>`), '</footer>');
}

/* ---------------- Varias versiones de diseño (24-nov-2026) ----------------
 * Después de elegir, el cliente puede modificar otras de sus propuestas para comparar y quedarse con una:
 * - contenido (textos, servicios, fotos, datos) es del sitio y lo comparten todas las versiones;
 * - diseño (paleta, letra, acomodo/estructura, CSS) es de cada versión: la activa vive en contenido.diseno y las demás
 *   se guardan en contenido.disenos[letra] tal como las dejó;
 * - los cambios de diseño van a la versión activa (la última que eligió o mencionó);
 * - al decidir ("me quedo con la N") queda contenido.diseno_final = {letra, en}; las demás se guardan 30 días.
 */
const DIAS_VERSIONES = 30;
/** Letra de la versión activa del sitio. */
export const letraActiva = (sv, brief) => sv?.contenido?.diseno?.propuesta || brief?.marca?.propuestas?.elegido || null;
/** Letras con versión de trabajo: la activa y las guardadas. */
export function versionesDe(sv, brief) {
  const act = letraActiva(sv, brief);
  return [...new Set([act, ...Object.keys(sv?.contenido?.disenos || {})].filter(Boolean))];
}
/** Liga de una versión concreta (no cambia aunque cambie la activa). */
export const urlVersion = (sv, letra) => `${config.urlClientes}/s/${sv.slug}/v/${letra}`;

/**
 * Contenido con el diseño activo cambiado: la versión que deja de estar activa se guarda con sus ajustes y, si el nuevo
 * diseño es solo "pásame a la N" ({propuesta:N}), se recupera la N como la dejó.
 */
export function conDisenoActivo(k, nuevoDz, { letraAntes } = {}) {
  const out = { ...(k || {}) };
  const antes = letraAntes || out.diseno?.propuesta || null;
  const despues = nuevoDz?.propuesta || antes;
  if (!nuevoDz || !despues || despues === antes) { if (nuevoDz) out.diseno = nuevoDz; return out; }
  const disenos = { ...(out.disenos || {}) };
  if (antes) disenos[antes] = { ...(out.diseno || {}), propuesta: antes, guardado: new Date().toISOString() };
  const soloLetra = Object.keys(nuevoDz).every((x) => ['propuesta', 'colores_de'].includes(x));
  const recuperada = soloLetra && disenos[despues] ? { ...disenos[despues], ...nuevoDz } : nuevoDz;
  delete recuperada.guardado;
  delete disenos[despues];
  out.diseno = recuperada;
  if (Object.keys(disenos).length) out.disenos = disenos; else delete out.disenos;
  return out;
}

/**
 * Cambia el contenido del sitio sobre lo que hay guardado EN ESE MOMENTO (no sobre una copia leída antes): quien llegue
 * al mismo tiempo espera su turno y nadie pisa lo del otro. f(contenido, fila) → contenido nuevo.
 */
export async function modificarContenido(id, f) {
  const fila = await db.enTransaccion(async (tq) => {
    const ahora = (await tq(`SELECT * FROM sitios_vivos WHERE id=$1 FOR UPDATE`, [id])).rows[0];
    if (!ahora) throw new Error(`no existe el sitio ${id}`);
    const previo = ahora.contenido || {};
    const k = await f({ ...previo }, ahora);
    const r = (await tq(`UPDATE sitios_vivos SET contenido=$2::jsonb, version=version+1, actualizado=now() WHERE id=$1 RETURNING *`, [id, JSON.stringify(k)])).rows[0];
    Object.defineProperty(r, 'previo', { value: previo }); // lo que había justo antes de este cambio, para poder deshacer solo esto
    return r;
  });
  invalidar(id);
  return fila;
}

/** CSS sin declaraciones de color (color, fondo, borde, relleno) con valores de color; quita reglas que queden vacías. */
export function sinColoresCss(css = '') {
  const COLOR = /(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|\b(white|black|orange|red|blue|green)\b)/i;
  const PROP = /^\s*(color|background|background-color|background-image|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|box-shadow|text-shadow|accent-color|caret-color|text-decoration-color)\s*:/i;
  let out = String(css).replace(/\{([^{}]*)\}/g, (m, cuerpo) => {
    const decl = cuerpo.split(';').filter((d) => d.trim() && !(PROP.test(d) && COLOR.test(d) && !/url\(/i.test(d)));
    return `{${decl.join(';')}${decl.length ? ';' : ''}}`;
  });
  out = out.replace(/(^|\})\s*[^{}@]+\{\s*\}/g, '$1').replace(/@media[^{]*\{\s*\}/g, '').replace(/\/\*[^*]*\*\/\s*(?=\/\*|$)/g, '');
  return out.trim();
}

/** CSS sin las reglas de tipo de letra (font-family): al elegir otra letra, las de antes no deben ganarle. */
export function sinLetraCss(css = '') {
  return String(css).replace(/\{([^{}]*)\}/g, (m, cuerpo) => {
    const decl = cuerpo.split(';').filter((d) => d.trim() && !/^\s*font-family\s*:/i.test(d))
      .map((d) => (/^\s*font\s*:/i.test(d) ? d.replace(/((?:\d*\.)?\d+(?:px|rem|em|vw|%)(?:\s*\/\s*[\w.%]+)?)\s+[^!;]+/i, '$1 inherit') : d));
    return `{${decl.join(';')}${decl.length ? ';' : ''}}`;
  }).replace(/(^|\})\s*[^{}@]+\{\s*\}/g, '$1').replace(/@media[^{]*\{\s*\}/g, '').trim();
}

/**
 * Paleta o letra elegida de nuevo con imágenes para la versión activa (24-nov-2026). Se aplica directo, sin el editor:
 * la paleta se calcula armando el diseño con los colores nuevos (así cada plantilla los reparte a su modo) y se guarda
 * completa en diseno.paleta; la letra va en diseno.fuentes. "Que lo decida el diseñador" quita el cambio.
 * @returns el sitio actualizado
 */
/** La pareja de letras con la que nació el diseño que trabaja. */
export function parDelDiseno(sv, brief) {
  const act = letraActiva(sv, brief);
  const f = disenoElegido({ ...brief, marca: { ...brief.marca, propuestas: { ...brief.marca?.propuestas, elegido: act } } })?.fuentes;
  return f?.titulos ? { titulos: f.titulos, cuerpo: f.cuerpo } : null;
}

export async function aplicarMarcaVersion(sv, brief, { tipo, valor }) {
  let paleta = null;
  if (tipo !== 'letra' && !valor.disenador) {
    const dz = sv.contenido?.diseno || {};
    const act = letraActiva(sv, brief);
    const b = { ...brief, marca: { ...brief.marca, paleta_elegida: valor, propuestas: { ...brief.marca.propuestas, elegido: act, colores_de: dz.colores_de ?? null } } };
    const fijo0 = disenoElegido(b);
    const fijo = { ...fijo0, paleta: undefined, ...(dz.fuentes?.titulos ? { fuentes: parPorNombres({ ...dz.fuentes, estilo: fijo0?.fuentes?.estilo }) } : {}) };
    const e = await db.obtener(sv.entrevista_id);
    const { brief: bc, textos } = aplicarContenido({ ...e, brief: b }, sv);
    const mat = await procesarMateriales(e.id, bc, { aceptarLoQueHay: true });
    const r = await renderPropuestas(bc, mat, textos, { ronda: fijo.ronda, fijo });
    const pal = r.paginas?.[0]?.paleta;
    if (!pal || typeof pal !== 'object') throw new Error('no se pudo calcular la paleta nueva');
    paleta = Object.fromEntries(Object.entries(pal).filter(([, v]) => /^#[0-9a-f]{6}$/i.test(String(v))));
  }
  return modificarContenido(sv.id, (k, fila) => {
    const dz = { ...(k.diseno || {}) };
    if (tipo === 'letra') {
      if (valor.parte) {
        // Solo una parte (menú, botones, títulos o textos): lleva su propia letra y lo demás ni se entera.
        const lp = { ...(dz.letras_partes || {}) };
        // La original: se quita lo elegido. Si antes cambió la letra de toda la página, esa parte regresa a la de su diseño.
        const orig = valor.disenador && dz.fuentes ? parDelDiseno(fila, brief)?.[valor.parte === 'titulos' ? 'titulos' : 'cuerpo'] : null;
        if (!valor.disenador) lp[valor.parte] = valor.familia; else if (orig) lp[valor.parte] = orig; else delete lp[valor.parte];
        if (Object.keys(lp).length) dz.letras_partes = lp; else delete dz.letras_partes;
      } else {
        delete dz.letras_partes; // "toda la página" incluye el menú y los botones
        if (valor.disenador) { delete dz.fuentes; delete dz.letra_firme; } else { dz.fuentes = { titulos: valor.titulos, cuerpo: valor.cuerpo }; dz.letra_firme = true; }
        if (dz.css) dz.css = sinLetraCss(dz.css);
      }
    } else if (valor.disenador) delete dz.paleta;
    else {
      dz.paleta = paleta;
      // Los colores que el cliente pidió antes a mano ("botones naranja") eran de la paleta anterior: se quitan del CSS
      // propio para que mande la nueva; lo demás del CSS (tamaños, acomodo) se queda.
      if (dz.css) dz.css = sinColoresCss(dz.css);
    }
    if (!dz.propuesta) dz.propuesta = letraActiva(fila, brief);
    return { ...k, diseno: dz };
  });
}

/** Fija la versión final: la activa pasa a ser esa letra y se anota la decisión. Devuelve el sitio actualizado. */
export async function fijarFinal(sv, brief, letra) {
  return modificarContenido(sv.id, (k0, fila) => {
    const act = letraActiva(fila, brief);
    const k = conDisenoActivo(k0, letra === act ? (k0.diseno || { propuesta: letra }) : { propuesta: letra }, { letraAntes: act });
    k.diseno = { ...(k.diseno || {}), propuesta: letra };
    k.diseno_final = { letra, en: new Date().toISOString() };
    return k;
  });
}

/** Borra las versiones no elegidas 30 días después de decidir (lo llama el cron de cambios). */
export async function limpiarVersiones() {
  await migrarPanel();
  const r = await q(`UPDATE sitios_vivos SET contenido = contenido - 'disenos'
    WHERE contenido ? 'disenos' AND (contenido->'diseno_final'->>'en')::timestamptz < now() - interval '${DIAS_VERSIONES} days' RETURNING id`);
  for (const x of r.rows) invalidar(x.id);
  return r.rows.length;
}

const cache = new Map(); // `${id}:${version}` → html
/** Dirección pública del sitio con / final: su dominio, nuestra dirección si pagó sin dominio, o la vista previa. */
export function urlPublica(sv, { previa = false } = {}) {
  if (!previa && sv.dominio) return `https://${sv.dominio}/`;
  if (!previa && sv.url_publica) return `${sv.url_publica.replace(/\/$/, '')}/`;
  return `${config.urlClientes}/s/${sv.slug}/`;
}

/** Prefijo de rutas internas: '' en su dominio propio; /s/<slug> en vista previa o publicado en nuestra dirección. */
export const rutaBase = (sv, { previa = false } = {}) => (!previa && sv.dominio ? '' : `/s/${sv.slug}`);

export function invalidar(id) { for (const k of cache.keys()) if (k.startsWith(`${id}:`)) cache.delete(k); }

/** HTML del sitio en vivo. */
export async function renderSitio(sv, { previa = false, letra = null, sinTextos = false, pagina = null } = {}) {
  const e0 = await db.obtener(sv.entrevista_id);
  if (!e0) throw new Error('entrevista no encontrada');
  // Otra versión de trabajo (/v/<letra>): su diseño guardado (o la propuesta tal cual) con el contenido de siempre.
  const otra = letra && letra !== letraActiva(sv, e0.brief) && (e0.brief?.marca?.propuestas?.opciones || []).some((o) => (o.etiqueta || o.letra) === letra) ? letra : null;
  if (otra) previa = true;
  const clave = `${sv.id}:${sv.version}:${previa ? 'p' : 's'}${otra ? `:${otra}` : ''}${sinTextos ? ':base' : ''}${pagina ? `:pp-${pagina}` : ''}`;
  if (cache.has(clave)) return cache.get(clave);
  // Página propia del cliente (14-dic-2026): su diseño exacto de antes + lo que administra el panel (propiedades).
  { const PP = await import('./plantilla_propia.js'); const pp = otra ? null : PP.plantillaDe(sv);
    if (pp) {
      const P = await import('./propiedades.js');
      const props = e0.brief?.negocio?.arquetipo === 'inmobiliaria' ? await P.listar(sv.id, { publicas: true }).catch(() => []) : [];
      const ciudad = [e0.brief?.negocio?.ciudad || e0.brief?.contacto?.direccion?.ciudad, e0.brief?.contacto?.direccion?.estado].filter(Boolean).join(', ');
      const blog = await import('./blog.js').then((B) => B.listarEntradas(sv.id, { limite: 3 })).catch(() => []);
      const html = await PP.renderPropia(pp, { blog, url: urlPublica(sv, { previa }), props, rejilla: P.rejillaPropiedades(props, { base: rutaBase(sv, { previa }) }), medicion: sv.medicion, previa, ciudad, base: rutaBase(sv, { previa }), pagina: pagina || 'index' });
      for (const k of cache.keys()) if (k.startsWith(`${sv.id}:`) && !k.startsWith(`${sv.id}:${sv.version}:`)) cache.delete(k);
      cache.set(clave, html);
      return html;
    } }
  const dz = otra ? { ...(sv.contenido?.disenos?.[otra] || {}), propuesta: otra } : (sv.contenido?.diseno || {});
  // Otra de sus 6 propuestas, si la pidió después por chat.
  const prop0 = e0.brief?.marca?.propuestas;
  let e = dz.propuesta && prop0?.opciones?.some((o) => (o.etiqueta || o.letra) === dz.propuesta)
    ? { ...e0, brief: { ...e0.brief, marca: { ...e0.brief.marca, propuestas: { ...prop0, elegido: dz.propuesta, colores_de: dz.colores_de ?? null } } } }
    : e0;
  // Letra de la versión (elegida de nuevo con imágenes o pedida al editor): también se aplica a las plantillas.
  if (dz.fuentes?.titulos && dz.fuentes?.cuerpo) e = { ...e, brief: { ...e.brief, marca: { ...e.brief.marca, tipografia_elegida: { titulos: dz.fuentes.titulos, cuerpo: dz.fuentes.cuerpo } } } };
  const fijo0 = disenoElegido(e.brief);
  if (!fijo0) throw new Error('el cliente aún no elige propuesta');
  // Colores y letra que el cliente cambió después (cambios automáticos): se enciman a los de su propuesta.
  const fijo = { ...fijo0, ...(dz.paleta ? { paleta: { ...fijo0.paleta, ...dz.paleta } } : {}), ...(dz.fuentes?.titulos && dz.fuentes?.cuerpo ? { fuentes: parPorNombres({ titulos: dz.fuentes.titulos, cuerpo: dz.fuentes.cuerpo, estilo: fijo0.fuentes?.estilo }) } : {}) };
  const { brief, textos } = aplicarContenido(e, sv);
  let mat = await procesarMateriales(e.id, brief, { aceptarLoQueHay: true });
  // Menú administrable: el escrito sin la sección de solo destacados, y "Lo más pedido" con los platillos marcados con foto.
  if (esMenuV2(sv.contenido?.menu)) { mat.menu_texto = menuEscrito(sv.contenido.menu); mat.productos_vivos = destacadosDeMenu(sv.contenido.menu); }
  else if (sv.contenido?.menu?.secciones) mat.menu_texto = sv.contenido.menu.secciones;
  if (sv.contenido?.fotos_info) mat = conInfoFotos(mat, sv.contenido.fotos_info);
  const r = await renderPropuestas(brief, mat, textos, { ronda: fijo.ronda, fijo });
  let pg = r.paginas[0];
  // Prospectos (17-dic-2026): la página que aprobó el negocio, con las ediciones de su propuesta (propuesta_fija.js).
  { const F = await import('./propuesta_fija.js');
    const aprobada = await F.propuestaFija(sv.id, fijo0.letra);
    if (aprobada && !pg) pg = { html: aprobada.html };
    else if (aprobada) {
      const b0 = { ...aprobada.brief, marca: { ...aprobada.brief.marca, propuestas: { ...aprobada.brief.marca.propuestas, elegido: fijo0.letra, colores_de: null } } };
      const f0 = disenoElegido(b0);
      const mat0 = await procesarMateriales(e.id, b0, { aceptarLoQueHay: true, solo: aprobada.assets });
      const base = (await renderPropuestas(b0, mat0, b0.marca.propuestas.textos, { ronda: f0.ronda, fijo: f0 })).paginas[0];
      const u = F.unir(base?.html || pg.html, aprobada.html, pg.html);
      if (!u.unida) console.warn('[sitio vivo]', sv.id, 'no se pudieron conservar las ediciones de la propuesta', fijo0.letra);
      pg = { ...pg, html: u.html };
    } }
  if (!pg) throw new Error('no se pudo armar la página');
  // Promociones del panel (19-dic-2026): en cuanto el dueño las guarda, reemplazan a la sección automática.
  if (sv.contenido?.promociones) pg = { ...pg, html: conPromocionesPanel(pg.html, sv.contenido.promociones.items) };
  if (r.faltan?.length) console.warn('[sitio vivo]', sv.id, 'material sin mostrar:', r.faltan.map((f) => f.clave).join(','));
  let html = comoSitio(pg.html, brief, { letra: fijo.letra, dominio: previa ? null : (sv.dominio || (sv.url_publica ? sv.url_publica.replace(/^https?:\/\//, '').replace(/\/$/, '') : null)) });
  { // Descripción, tarjeta al compartir, favicon, color y JSON-LD del negocio (también en la vista previa, que sigue noindex).
    const { conSeo } = await import('./seo.js');
    const { jsonLd } = await import('../generador/index.js');
    html = conSeo(html, { brief, mat, url: urlPublica(sv, { previa }), color: fijo.paleta?.primary || fijo.paleta?.p, jsonLd });
  }
  if (brief.negocio?.arquetipo === 'inmobiliaria') {
    const { listar, conPropiedades } = await import('./propiedades.js');
    html = conPropiedades(html, await listar(sv.id, { publicas: true }), { base: rutaBase(sv, { previa }) });
  }
  // Estructura y ajustes de diseño propios de este sitio (los escribe el editor de cambios a pedido del cliente).
  // Pie estándar con contacto completo, mapa y legales (26-nov-2026): reemplaza el pie de cada opción.
  // Liga al blog en el pie solo si ya tiene entradas (13-dic-2026).
  const conBlog = await import('./blog.js').then((B) => B.cuantasEntradas(sv.id)).then((n) => n > 0).catch(() => false);
  { const { conPieCompleto } = await import('./pie.js'); html = conPieCompleto(html, brief, { base: rutaBase(sv, { previa }), medicion: previa ? null : sv.medicion, blog: conBlog }); }
  { const { conPreguntas } = await import('./seo.js'); html = conPreguntas(html, brief); } // preguntas frecuentes visibles = las del JSON-LD (12-dic-2026)
  if (!previa && sv.medicion) { const { conMedicion } = await import('./medicion.js'); html = conMedicion(html, sv.medicion); }
  { const { conMenuFotos } = await import('../generador/kit/menu_foto.js'); html = conMenuFotos(html); } // foto de cada platillo en el menú (10-dic-2026)
  if (dz.estructura) { const { aplicarEstructura } = await import('./estructura.js'); html = aplicarEstructura(html, dz.estructura); }
  if (sv.contenido?.pies?.items?.length) html = conPies(html, sv.contenido.pies.items);
  { const { conMenuMovil, conContacto } = await import('../generador/movil.js'); html = conContacto(conMenuMovil(html), brief); } // menú en celular, teléfono y cómo llegar
  { const { conRedesEnLinea } = await import('../generador/iconos_redes.js'); html = conRedesEnLinea(html); } // iconos de redes en un solo renglón (13-dic-2026)
  { const { conLetraLegible } = await import('../generador/legibilidad.js'); html = conLetraLegible(html); } // letra nunca bajo el tamaño legible (13-dic-2026)
  { const { conImagenesOptimizadas } = await import('../imagenes.js'); html = await conImagenesOptimizadas(html); } // srcset WebP + tamaño real en todas las fotos
  { const { conFotosEnMovimiento } = await import('../generador/kit/fotos_movimiento.js'); html = conFotosEnMovimiento(html); } // fotos nunca estáticas (24-nov-2026)
  // Ediciones libres del HTML (4-dic-2026, caso Tacuara): la IA del editor busca y reemplaza cualquier parte de la página
  // armada. Se guardan en el diseño y se vuelven a aplicar en orden cada vez; los datos siguen saliendo de la base (panel).
  // Textos fijos que el dueño cambió en su panel (9-dic-2026): antes de las ediciones libres, que ya no tocan textos.
  if (!sinTextos) html = aplicarTextos(html, sv.contenido?.textos?.items);
  { const { aplicarEdiciones } = await import('./ediciones.js'); html = aplicarEdiciones(html, dz.ediciones); }
  // La letra que eligió después se ve en cualquier diseño, también en los que traen la suya escrita (30-dic-2026).
  // Solo en lo elegido desde entonces (letra_firme): las páginas de antes no cambian de aspecto solas.
  if (dz.letra_firme && dz.fuentes?.titulos && dz.fuentes?.cuerpo) { const { conLetraElegida } = await import('../generador/letra_elegida.js'); html = conLetraElegida(html, dz.fuentes); }
  const css = dz.css;
  if (css) html = html.replace('</head>', () => `<style id="ajustes">${String(css).replace(/<\/style/gi, '')}</style></head>`);
  // La letra de una sola parte (menú, botones) va al final: es lo último que eligió para ese lugar.
  if (dz.letras_partes) { const { conLetraPartes } = await import('../generador/letra_elegida.js'); html = conLetraPartes(html, dz.letras_partes); }
  for (const k of cache.keys()) if (k.startsWith(`${sv.id}:`) && !k.startsWith(`${sv.id}:${sv.version}:`)) cache.delete(k);
  cache.set(clave, html);
  if (otra || sinTextos) return html;
  // Secciones que aparecen después de los ajustes de diseño del cliente: la IA las ajusta sola (11-nov-2026).
  import('./cambios_vivo.js').then((m) => m.revisarSeccionesNuevas(sv, html)).catch(() => {});
  return html;
}

/** Texto debajo de una imagen: <figcaption> en la figura que la contiene (o figura nueva si la imagen va suelta). */
export function conPies(html, items) {
  let out = html;
  for (const { imagen, texto } of items || []) {
    const u = urlBase(imagen);
    if (!u || !texto) continue;
    const re = new RegExp(`(<figure\\b[^>]*>)((?:(?!</figure>)[\\s\\S])*?<img\\b[^>]*\\ssrc="${u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\?[^"]*)?"[^>]*>(?:(?!</figure>)[\\s\\S])*?)(</figure>)`);
    const cap = `<figcaption class="pie">${esc(texto).replace(/\n/g, '<br>')}</figcaption>`;
    if (re.test(out)) out = out.replace(re, (m, a, b, c) => `${a}${b.replace(/<figcaption class="pie">[\s\S]*?<\/figcaption>/, '')}${cap}${c}`);
  }
  if (out !== html && !out.includes('id="pies-css"')) out = out.replace('</head>', '<style id="pies-css">figcaption.pie{margin-top:.6rem;font-size:.95rem;line-height:1.45;color:var(--fg);text-align:center}</style></head>');
  return out;
}

/* ---------------- Alta ---------------- */
/** Enlace mágico permanente al panel: en su dominio si ya lo tiene, si no en el host de la API. */
export const enlacePanel = (sv) => (sv.dominio ? `https://${sv.dominio}/admin/llave/${sv.llave}` : `${config.urlClientes}/s/${sv.slug}/admin/llave/${sv.llave}`);
const slugify = (s) => String(s || 'sitio').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'sitio';

/** Sin dominio: se le pone con dominio/certificados.js, que lo activa cuando su certificado ya quedó. */
export async function crearSitioVivo(entrevista, { slug = null } = {}) {
  await migrarPanel();
  const ya = await porEntrevista(entrevista.id);
  if (ya) return ya;
  const b = entrevista.brief || {};
  if (!disenoElegido(b)) throw Object.assign(new Error('El cliente aún no elige una propuesta'), { status: 409 });
  const email = String(b.administracion?.email || b.contacto?.email || '').trim().toLowerCase();
  // El acceso al panel va por enlace mágico en el chat (decidido 5-nov-2026); el correo ya no es obligatorio.
  if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw Object.assign(new Error('El correo del administrador no es válido'), { status: 409 });
  let s = slugify(slug || b.negocio?.nombre || entrevista.id.slice(0, 8));
  for (let n = 2; await porSlug(s); n++) s = `${slugify(slug || b.negocio?.nombre)}-${n}`;
  const llave = crypto.randomBytes(24).toString('base64url');
  const r = await q(`INSERT INTO sitios_vivos (entrevista_id, slug, admin_email, llave) VALUES ($1,$2,$3,$4) RETURNING *`, [entrevista.id, s, email, llave]);
  // Prospectos: se guarda la página que aprobó, con sus ediciones. Si falla, el sitio sale generado como siempre.
  const fijas = await import('./propuesta_fija.js').then((F) => F.fijarPropuestas(r.rows[0], entrevista)).catch((err) => { console.error('[sitio vivo] fijar propuestas', err.message); return []; });
  await db.evento(entrevista.id, 'sitio_vivo_creado', { sitio_id: r.rows[0].id, slug: s, ...(fijas.length ? { propuestas_fijas: fijas } : {}) });
  return r.rows[0];
}

/** Guarda una sección editada, deja registro y sube la versión. */
export async function guardarSeccion(sv, seccion, datos) {
  const limpio = limpiarSeccion(seccion, datos);
  const antes = sv.contenido?.[seccion] ?? null;
  // Menú sin datos de foto (p. ej. un cambio por chat que solo reescribe textos): cada platillo conserva su foto y destacado.
  if (seccion === 'menu') {
    let base = esMenuV2(antes) ? antes : null;
    if (!base) { const e = await db.obtener(sv.entrevista_id); base = sembrarMenu(await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null)); }
    conservarFotosMenu(limpio, base);
  }
  if (seccion === 'promociones') {
    let base = antes;
    if (!base) { const e = await db.obtener(sv.entrevista_id); base = sembrarPromociones(await procesarMateriales(e.id, e.brief || {}, { aceptarLoQueHay: true }).catch(() => null)); }
    conservarFotosPromociones(limpio, base);
  }
  const r = await q(`UPDATE sitios_vivos SET contenido = contenido || jsonb_build_object($2::text, $3::jsonb), version=version+1, actualizado=now() WHERE id=$1 RETURNING *`,
    [sv.id, seccion, JSON.stringify(limpio)]);
  await q(`INSERT INTO panel_cambios (sitio_id, seccion, antes, despues) VALUES ($1,$2,$3,$4)`, [sv.id, seccion, JSON.stringify(antes), JSON.stringify(limpio)]);
  invalidar(sv.id);
  return r.rows[0];
}

export async function subirVersion(sv, parcheContenido = null) {
  const r = parcheContenido
    ? await q(`UPDATE sitios_vivos SET contenido = contenido || $2::jsonb, version=version+1, actualizado=now() WHERE id=$1 RETURNING *`, [sv.id, JSON.stringify(parcheContenido)])
    : await q(`UPDATE sitios_vivos SET version=version+1, actualizado=now() WHERE id=$1 RETURNING *`, [sv.id]);
  invalidar(sv.id);
  return r.rows[0];
}
