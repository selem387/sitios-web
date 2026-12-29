// Construcción automática de las 6 opciones de un prospecto de Google Maps (sin entrevista previa).
// 1) Ficha de Google (fotos, horarios, reseñas) + redes (Instagram/Facebook) ya enriquecidas en la base de prospección.
// 2) Brief con IA SOLO con datos reales (nada inventado). 3) Fotos y logo como assets de una entrevista nueva.
// 4) Mismo generador de propuestas que Ari (procesarMateriales + mostrar). La entrevista queda en B7 con las
//    6 opciones "mostradas": cuando el prospecto elige una (clic en el correo) o Blanca continúa por el chat,
//    Ari sigue desde ahí pidiendo lo que falta.
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import * as edb from '../entrevista/db.js';
import { pedirJSON } from '../entrevista/claude.js';
import { procesarMateriales, analizarAsset } from '../generador/materiales.js';
import { mostrar } from '../entrevista/propuestas.js';
import * as pdb from './db.js';
import { enNuestraVoz, sinEmojis } from '../generador/kit/voz.js';
import { instrucciones } from '../generador/reglas_activas.js';
import { esBelleza } from '../generador/giros/belleza.js';
import { cuidarSalon } from '../generador/giros/belleza_textos.js';
import { parsearJSONTextos, crearPropuestasHTML } from '../generador/propuestas_html.js';
import { resolverMapa } from '../generador/giros/index.js';

const KEY = () => process.env.GOOGLE_PLACES_KEY || '';
const DIR = path.join(config.dataDir, 'chat');
const TOPE_USD = () => Number(process.env.PROSPECCION_TOPE_USD || 20);
export const usuarioDe = (folio) => `web-prospecto-${folio}`;

export async function guardarImagen(url, { headers = {} } = {}) {
  const r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`imagen ${r.status}`);
  const mime = (r.headers.get('content-type') || '').split(';')[0];
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime];
  if (!ext) throw new Error(`tipo ${mime}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 8000) throw new Error('imagen muy chica');
  await fs.mkdir(DIR, { recursive: true });
  const nombre = `${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.${ext}`;
  await fs.writeFile(path.join(DIR, nombre), buf);
  return { url: `${config.publicUrl}/chat/archivos/${nombre}`, mime };
}

export async function fichaGoogle(placeId) {
  const campos = 'displayName,photos,regularOpeningHours,reviews,editorialSummary,priceLevel,primaryTypeDisplayName,servesBreakfast,servesCoffee,servesVegetarianFood,delivery,takeout,dineIn,outdoorSeating,reservable,addressComponents,formattedAddress';
  const r = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=es`, { headers: { 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': campos } });
  const j = await r.json();
  if (!r.ok) throw new Error(`Places: ${j?.error?.message || r.status}`);
  await pdb.gasto('google_places', 'ficha (details pro)', 0.025);
  return j;
}

export async function fotoGoogle(nombre, { gasto = pdb.gasto } = {}) {
  const r = await fetch(`https://places.googleapis.com/v1/${nombre}/media?maxWidthPx=1600&skipHttpRedirect=true`, { headers: { 'X-Goog-Api-Key': KEY() } });
  const j = await r.json();
  await gasto('google_places', 'foto', 0.007);
  if (!j.photoUri) throw new Error('sin photoUri');
  return guardarImagen(j.photoUri);
}

const ESTILOS = ['minimalista', 'fresco', 'calido', 'elegante', 'tecnologico', 'tradicional', 'lujo', 'divertido'];
const ESQUEMA = {
  type: 'object',
  properties: {
    giro_texto: { type: 'string' },
    subtipo: { type: 'string', enum: ['restaurante', 'cafeteria_panaderia'] },
    estilo: { type: 'string', enum: ESTILOS },
    personalidad: { type: 'array', items: { type: 'string' } },
    items: { type: 'array', items: { type: 'object', properties: { nombre: { type: 'string' }, destacado: { type: 'boolean' }, descripcion_corta: { type: 'string' } }, required: ['nombre'] } },
    diferenciador: { type: 'string' },
    historia_corta: { type: 'string' },
    testimonios: { type: 'array', items: { type: 'object', properties: { texto: { type: 'string' }, nombre: { type: 'string' } }, required: ['texto'] } },
    faq: { type: 'array', items: { type: 'object', properties: { pregunta: { type: 'string' }, respuesta: { type: 'string' } }, required: ['pregunta', 'respuesta'] } },
    servicio: { type: 'string', enum: ['comer_aqui', 'pickup', 'domicilio', 'mixto'] },
  },
  required: ['giro_texto', 'subtipo', 'estilo', 'items'],
};

/** Salones de belleza, uñas y barberías (28-dic-2026, Sebastián: "Sí, salones"). Lo demás se sigue haciendo como restaurante o cafetería. */
export const esSalon = (n) => n.giro === 'belleza' || esBelleza(n.tipo);
const { subtipo: _s, servicio: _v, ...SUYO } = ESQUEMA.properties;
const ESQUEMA_SALON = { type: 'object', properties: SUYO, required: ['giro_texto', 'estilo', 'items'] };
const PIDE_SALON = `Armas el brief de la página web de un salón de belleza de Mérida (o una estética, barbería o estudio de uñas) a partir de su ficha pública de Google Maps y sus redes.
REGLA DURA: solo datos que aparecen abajo. Nada inventado (ni años, ni premios, ni certificaciones, ni técnicas, ni marcas, ni precios, ni promociones). No prometas resultados ni hables de problemas de piel, uñas, cabello o salud.
- "giro_texto": qué es, en 2 a 5 palabras ("Salón de belleza", "Estudio de uñas", "Barbería").
- "items": 4 a 9 servicios que se mencionan en reseñas, resumen o bio (marca 3 o 4 como destacado). En "descripcion_corta" di qué es, no qué logra: nada de "repara", "fortalece", "sin formol", "duradero" ni "salud". Si casi no hay datos, usa los servicios evidentes por el tipo de negocio, sin técnicas inventadas (p. ej. "Corte de cabello", "Peinado", "Manicure").
- "diferenciador": lo que más elogian en las reseñas, en una frase (vacío si no hay).
- "historia_corta": solo si la bio o la intro la cuenta; si no, vacío.
- "testimonios": hasta 3 reseñas reales de 4 o 5 estrellas, recortadas a lo esencial SIN cambiar sus palabras, con el nombre de pila del autor. Ninguna que hable de la salud, la edad o el cuerpo de alguien.
- "faq": 2 a 4 preguntas cuya respuesta esté en los datos (horarios no, eso va aparte).
- "estilo" y "personalidad" (3 palabras) según lo que transmite el lugar en reseñas y redes.
Español de México, sin emojis.`;

/** Lo que entendió la IA, con su forma (28-dic-2026, George Márquez Salón: contestó sin servicios, sin decir por qué, y sus seis páginas salieron sin
 * servicios, sin reseñas y sin preguntas). A veces viene envuelto en otro objeto o con listas de puro texto. → el brief, o null si no trae servicios */
export function briefEntendido(data) {
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x), lista = (x, k) => (Array.isArray(x) ? x : []).map((i) => (typeof i === 'string' ? { [k]: i } : i)).filter((i) => obj(i) && String(i[k] || '').trim());
  if (!obj(data)) return null;
  // La pasarela a veces manda el JSON entero como texto y no se pudo leer: casi siempre son comillas sin escapar en una reseña.
  if (typeof data._texto === 'string' && !data.items) { try { return briefEntendido(parsearJSONTextos(data._texto)); } catch { return null; } }
  const d = data.items ? data : Object.values(data).find((v) => obj(v) && v.items) || data, items = lista(d.items, 'nombre');
  if (!items.length) return null;
  return { ...d, items, testimonios: lista(d.testimonios, 'texto'), faq: lista(d.faq, 'pregunta').filter((x) => x.respuesta), personalidad: [].concat(d.personalidad || []).filter((x) => typeof x === 'string') };
}

/** Reseñas de 4 o 5 estrellas (22-dic-2026: la IA puso quejas de clientes como testimonios en la página del negocio). */
export const soloDe4 = (reviews) => (reviews || []).filter((x) => x?.rating == null || x.rating >= 4);

export async function briefConIA(n, g, { pedir = pedirJSON } = {}) {
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
  const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
  const datos = {
    nombre: n.nombre, tipo_google: n.tipo, direccion: n.direccion, calificacion: n.rating, resenas: n.resenas, precio: n.precio,
    resumen_google: g.editorialSummary?.text || null,
    atributos: { desayunos: g.servesBreakfast, cafe: g.servesCoffee, vegetariano: g.servesVegetarianFood, domicilio: g.delivery, para_llevar: g.takeout, comer_ahi: g.dineIn, terraza: g.outdoorSeating, reservaciones: g.reservable },
    resenas_google: soloDe4(g.reviews).slice(0, 5).map((x) => ({ autor: x.authorAttribution?.displayName, estrellas: x.rating, texto: x.originalText?.text || x.text?.text })),
    instagram: ig && { bio: ig.bio, categoria: ig.categoria, ultimas_publicaciones: (ig.ultimas || []).length },
    facebook: fb && { intro: fb.intro, categorias: fb.categorias },
  };
  if (esSalon(n)) {
    const { atributos, ...suyos } = datos; // desayunos, para llevar, terraza: no son de un salón
    let data;
    for (let i = 0; i < 3; i++) {
      data = (await pedir({ system: `${PIDE_SALON}${instrucciones('textos')}${i ? '\nIMPORTANTE: "items" no puede venir vacío ni dentro de otro objeto.' : ''}`, contenido: JSON.stringify(suyos), schema: ESQUEMA_SALON, max_tokens: 3000 })).data;
      const bien = briefEntendido(data);
      if (bien) return bien;
      console.error(`[prospectos] brief del salón ${n.nombre} sin servicios, intento ${i + 1}: ${JSON.stringify(data ?? null).slice(0, 200)} … ${JSON.stringify(data ?? null).slice(-200)}`);
    }
    throw new Error('la IA no dijo sus servicios');
  }
  const r = await pedir({
    system: `Armas el brief de la página web de un restaurante o cafetería de Mérida a partir de su ficha pública de Google Maps y sus redes.
REGLA DURA: solo datos que aparecen abajo. Nada inventado (ni años, ni premios, ni platillos, ni precios, ni promociones).
- "items": 4 a 9 productos o categorías que se mencionan en reseñas, resumen o bio (marca 3 o 4 como destacado). Si casi no hay datos, usa las categorías evidentes por el tipo de negocio sin nombres de platillos inventados (p. ej. "Desayunos", "Café").
- "diferenciador": lo que más elogian en las reseñas, en una frase (vacío si no hay).
- "historia_corta": solo si la bio o la intro la cuenta; si no, vacío.
- "testimonios": hasta 3 reseñas reales de 4 o 5 estrellas, recortadas a lo esencial SIN cambiar sus palabras, con el nombre de pila del autor.
- "faq": 2 a 4 preguntas cuya respuesta esté en los datos (horarios no, eso va aparte).
- "estilo" y "personalidad" (3 palabras) según lo que transmite el lugar en reseñas y redes.
Español de México, sin emojis.${instrucciones('textos')}`,
    contenido: JSON.stringify(datos),
    schema: ESQUEMA, max_tokens: 1800,
  });
  return r.data || {};
}

export function horarios(g) {
  const d = g.regularOpeningHours?.weekdayDescriptions;
  return Array.isArray(d) && d.length ? d.join('; ') : null;
}

/** Un salón en una plaza se encuentra por su número de local, y Google lo pone solo en la dirección escrita. */
export const conLocal = (calle, escrita) => { const x = /\bloc(?:al)?\.?\s*(?:no?\.?\s*|#\s*)?(\d+\s?-?\s?[a-z]?)\b/i.exec(String(escrita || '')); return x && calle && !/\bloc(?:al)?\b/i.test(calle) ? `${calle}, local ${x[1].trim().toUpperCase()}` : calle; };

function direccion(g, n) {
  const c = (t) => g.addressComponents?.find((x) => x.types?.includes(t))?.longText || '';
  return { calle: [c('route'), c('street_number')].filter(Boolean).join(' ') || n.direccion, colonia: c('sublocality_level_1') || c('neighborhood'), ciudad: c('locality') || 'Mérida', estado: c('administrative_area_level_1') || 'Yucatán', cp: c('postal_code') };
}

const soloDigitos = (t) => String(t || '').replace(/\D/g, '').replace(/^52/, '').slice(-10);

/** El brief con el que se hacen sus páginas: lo de Google y sus redes, y lo que entendió la IA. */
export function armarBrief(n, g, ia, { redes = {}, testimonios = [], logo = false } = {}) {
  const salon = esSalon(n), tel = soloDigitos(n.celular || n.telefono);
  return {
    negocio: { nombre: n.nombre, giro_texto: ia.giro_texto || n.tipo, ...(salon ? { arquetipo: 'servicios', subtipo: 'belleza' } : { arquetipo: 'restaurante', subtipo: ia.subtipo || (/caf/i.test(n.tipo || '') ? 'cafeteria_panaderia' : 'restaurante') }), subtipo_fuente: 'prospeccion', ciudad: 'Mérida', estado: 'Yucatán', modalidad: 'local', tamano: 'equipo_pequeno' },
    oferta: { items: (ia.items || []).slice(0, 9), diferenciador: ia.diferenciador || '', mostrar_precios: false },
    marca: { estilo: ia.estilo || 'calido', personalidad: (ia.personalidad || []).slice(0, 3), tono_textos: 'tu', tiene_logo: logo },
    confianza: { historia_corta: ia.historia_corta || '', testimonios, cifras: n.resenas ? [`${n.resenas.toLocaleString('es-MX')} reseñas en Google${n.rating ? ` con ${n.rating} estrellas` : ''}`] : [] },
    faq: (ia.faq || []).slice(0, 4).map((x) => ({ ...x, respuesta: enNuestraVoz(x.respuesta) })),
    contacto: { whatsapp: tel || null, horarios: horarios(g), direccion: direccion(g, n), redes, email: n.correo || null, mensaje_whatsapp_inicial: `Hola, vi su página y quiero ${salon ? 'agendar una cita' : 'hacer un pedido'} en ${n.nombre}` },
    modulos: salon ? {} : { servicio: ia.servicio || (g.delivery ? 'mixto' : 'comer_aqui'), restaurante: { reservaciones: Boolean(g.reservable), entregas_domicilio: Boolean(g.delivery) } },
    fotos: { acepta_lo_que_hay: true, origen: 'google_maps_y_redes' },
    prospeccion: { folio: n.folio, place_id: n.place_id, maps_url: n.maps_url, nota_para_ari: 'Al cliente sus opciones se le mostraron NUMERADAS (1, 2, 3…) en el orden de su lista, que no sigue las letras. Refiérete a ellas siempre por número, nunca por letra. Llegó por un correo con su página ya hecha; no le vuelvas a preguntar datos que ya están en el brief.' },
  };
}

/**
 * Construye (o reconstruye) las opciones de un prospecto. `mensaje(n, opciones, dom)` cambia el primer mensaje de la
 * sesión (la revisión de la operadora usa el suyo).
 */
export async function construir(id, { mensaje = null } = {}) {
  await pdb.migrar();
  const n = await pdb.porId(id);
  if (!n) throw new Error('prospecto no existe');
  if (!KEY()) throw new Error('falta GOOGLE_PLACES_KEY');
  if (await pdb.gastoMes() >= TOPE_USD()) throw new Error(`tope mensual de USD ${TOPE_USD()} alcanzado`);
  await pdb.actualizar(id, { estado: 'construyendo', error: null });
  try {
    const g = await fichaGoogle(n.place_id);
    const ia = await briefConIA(n, g).catch((err) => { console.error('[prospectos] brief IA', err.message); if (esSalon(n)) throw err; return {}; }); // un salón no sale sin sus servicios
    const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : null;
    const fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : null;
    const redes = {};
    if (ig?.usuario) redes.instagram = `https://www.instagram.com/${ig.usuario}/`;
    if (fb?.url) redes.facebook = fb.url;
    // 23-dic-2026 (Sebastián, La Espiga): ninguna propuesta nueva muestra quejas, aunque la reseña traiga 4 o 5 estrellas.
    const { soloBuenas } = await import('./resenas_malas.js');
    const testimonios = await soloBuenas((ia.testimonios || []).slice(0, 3).map((t) => ({ ...t, texto: sinEmojis(t.texto), fuente: 'Google' })));
    let brief = armarBrief(n, g, ia, { redes, testimonios, logo: Boolean(ig?.foto || fb?.foto) });
    if (esSalon(n)) brief = cuidarSalon(brief).brief;
    // Entrevista nueva (o la que ya tenía si se reconstruye).
    let e = n.entrevista_id ? await edb.obtener(n.entrevista_id) : null;
    if (!e) e = (await edb.q(`SELECT * FROM entrevistas WHERE usuario_id=$1 ORDER BY creado DESC LIMIT 1`, [usuarioDe(n.folio)])).rows[0] || null;
    if (e) await pdb.actualizar(id, { entrevista_id: e.id });
    if (!e) {
      e = await edb.crear({ id: crypto.randomUUID(), usuario_id: usuarioDe(n.folio), canal: 'web', metadata: { prospecto: { folio: n.folio, negocio_id: n.id } } });
      // Fotos: hasta 8 de Google (las de mayor tamaño primero) + 6 de Instagram; logo = foto de perfil de Instagram o Facebook.
      const fotos = (g.photos || []).sort((a, b) => (b.widthPx * b.heightPx) - (a.widthPx * a.heightPx)).slice(0, 7);
      let k = 0;
      const logo = ig?.foto || fb?.foto;
      if (logo) {
        const a = await guardarImagen(logo).catch(() => null);
        if (a) await edb.insertarAsset(e.id, { clave: `a${++k}`, tipo: 'logo', url: a.url, mime: a.mime, nota: 'Foto de perfil de sus redes (posible logo)' });
      }
      for (const f of fotos) {
        const a = await fotoGoogle(f.name).catch(() => null);
        if (a) await edb.insertarAsset(e.id, { clave: `a${++k}`, tipo: 'foto_local', url: a.url, mime: a.mime, nota: 'Foto de su ficha de Google Maps' });
      }
      for (const p of (ig?.ultimas || []).slice(0, 4)) {
        const a = await guardarImagen(p.img).catch(() => null);
        if (a) await edb.insertarAsset(e.id, { clave: `a${++k}`, tipo: 'foto_trabajo', url: a.url, mime: a.mime, nota: 'Publicación de su Instagram' });
      }
      // Las que mandó por WhatsApp el negocio que llegó por el anuncio (anuncio_material.js).
      if (n.anuncio_en) k += await (await import('./anuncio_material.js')).pasarFotos(n, e.id);
      if (!k) throw new Error('sin fotos utilizables');
    } else if (n.anuncio_en) await (await import('./anuncio_material.js')).pasarFotos(n, e.id);
    // Análisis de fotos de 4 en 4 (el de Ari va una por una al subirlas; aquí llegan todas juntas). Queda en caché por asset.
    const pend = (await edb.assetsDe(e.id)).filter((a) => !a.analisis);
    for (let i = 0; i < pend.length; i += 4) await Promise.all(pend.slice(i, i + 4).map((a) => analizarAsset(a, { negocio: n.nombre }).catch((err) => console.error('[prospectos] analisis', a.clave, err.message))));
    const mat = await procesarMateriales(e.id, brief, { aceptarLoQueHay: true });
    const m = await mostrar(e, brief, mat);
    const final = { ...brief, marca: { ...brief.marca, propuestas: m.propuestas } };
    await edb.guardar(e.id, { nombre: n.nombre, bloque_actual: 'B7', brief: final, metadata: { ...(e.metadata || {}), prospecto: { folio: n.folio, negocio_id: n.id } } });
    const dom = String(process.env.PROSPECCION_DOMINIOS || 'timewins.site').split(',')[0].trim();
    const textoInicial = mensaje ? mensaje(n, m.propuestas.opciones, dom) : null;
    await edb.insertarMensaje(e.id, { rol: 'agente', contenido: textoInicial || `Le preparamos a ${n.nombre} ${m.propuestas.opciones.length} opciones de página con sus fotos de Google Maps y sus redes:\n\n${m.propuestas.opciones.map((o, i) => `*Opción ${i + 1}* · ${o.nombre}\nhttps://${dom}/p/${n.folio}/${i + 1}`).join('\n\n')}\n\nRevísalas y dime qué quieres cambiar en cualquiera de ellas (colores, textos, fotos, orden). Cuando estén bien, autoriza el envío del correo al negocio.`, bloque: 'B7' });
    await edb.evento(e.id, 'prospecto_construido', { folio: n.folio, token: m.propuestas.token });
    const opciones = m.propuestas.opciones.map((o) => ({ letra: o.letra, nombre: o.nombre, url: o.url }));
    await pdb.actualizar(id, { estado: 'construido', entrevista_id: e.id, token: m.propuestas.token, opciones, error: null });
    return pdb.porId(id);
  } catch (err) {
    await pdb.actualizar(id, { estado: 'error', error: String(err.message || err).slice(0, 500) });
    throw err;
  }
}

/** Las mismas propuestas de un salón armadas otra vez con el generador de hoy, con el brief y los textos que ya tiene: sin IA y sin leer nada de nuevo. */
export async function rearmar(id, { crear = crearPropuestasHTML, materiales = procesarMateriales } = {}) {
  const n = await pdb.porId(id), e = n?.entrevista_id && await edb.obtener(n.entrevista_id), prev = e?.brief?.marca?.propuestas;
  if (!prev?.textos || !esSalon(n)) throw new Error('no tiene propuestas que armar otra vez');
  const { descripciones: _, ...escritos } = prev.textos, dir = e.brief.contacto?.direccion; // las descripciones que la IA escribió antes no se vuelven a usar
  const { brief, textos } = cuidarSalon(dir ? { ...e.brief, contacto: { ...e.brief.contacto, direccion: { ...dir, calle: conLocal(dir.calle, n.direccion) } } } : e.brief, escritos), mat = await materiales(e.id, brief, { aceptarLoQueHay: true });
  const r = await crear(brief, mat, textos, { mapa: resolverMapa(brief, 'nuevo'), desdeCero: true });
  const opciones = r.opciones.map((o) => ({ etiqueta: o.letra, letra: o.letra, layout: o.layout, nombre: o.nombre, url: o.url, estilo: o.fuentes?.estilo, tipografia: { titulos: o.fuentes?.titulos, cuerpo: o.fuentes?.cuerpo }, paleta: o.paleta }));
  await edb.guardar(e.id, { brief: { ...brief, marca: { ...brief.marca, propuestas: { ...prev, token: r.token, opciones, textos, mapa: r.mapa, relleno: r.relleno || null, reglas: r.reglas || [], usados: [...(prev.usados || []), r.token] } } } });
  await pdb.actualizar(id, { token: r.token, opciones: opciones.map(({ letra, nombre, url }) => ({ letra, nombre, url })), ocultas: null, revision_auto: null, regenerado_en: new Date() });
  return pdb.porId(id);
}

// Cola en serie: los autorizados se construyen de uno en uno, sin bloquear al servidor.
const cola = [];
let trabajando = false;
export function encolar(ids) {
  for (const id of ids) if (!cola.includes(id)) cola.push(id);
  if (!trabajando) correr();
}
async function correr() {
  trabajando = true;
  while (cola.length) {
    const id = cola.shift();
    try { await construir(id); } catch (err) { console.error('[prospectos] construir', id, err.message); }
  }
  trabajando = false;
}
export const enCola = () => cola.length + (trabajando ? 1 : 0);

// Los despliegues (frecuentes) reinician el proceso y vacían la cola en memoria: al arrancar y cada 5 minutos se
// retoman los autorizados y los que se quedaron "construyendo" (los assets ya analizados quedan en caché).
export function reanudar() {
  const tick = async () => {
    if (trabajando || cola.length) return;
    try {
      await pdb.migrar();
      const ids = (await pdb.q(`SELECT id FROM prospeccion.negocios WHERE anuncio_en IS NULL AND (estado='autorizado' OR (estado='construyendo' AND actualizado < now() - interval '15 minutes')) ORDER BY resenas DESC LIMIT 50`)).rows.map((r) => r.id);
      if (ids.length) encolar(ids);
    } catch (err) { console.error('[prospectos] reanudar', err.message); }
  };
  setTimeout(tick, 20000);
  setInterval(tick, 5 * 60000).unref();
}
