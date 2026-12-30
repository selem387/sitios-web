// Material real de un negocio para sus publicaciones del mes (22-dic-2026, Sebastián: "variante según ángulos de comunicación,
// según diferentes productos, diferentes promociones o eventos que encuentres en Google Maps o el Instagram o el Facebook").
// Junta lo que ya está guardado (ficha de Google, reseñas, redes y fotos) sin salir a buscar nada. Nada se inventa.
import * as edb from '../entrevista/db.js';
import { anunciosDe } from './ofertas.js';
import { esVegano, sinOpciones, hablaDeCarne } from '../generador/kit/promesas.js';
import { esSalon } from './belleza.js';
import { giroReal } from './giro.js';
import { fechaLocal } from './fechas.js';

const limpio = (s, max = 600) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const DIA = 86400e3;
/** Negocios cuyas redes guardadas son de otro. */
export const AJENAS = new Set(['zewrfc', '62zsfr']); // Sushi BaRa; La Espiga: su Facebook es de un restaurante de otro país

/** Sus redes solo cuentan si se comprobó que son suyas (redes_enriquecer: 'listo'). Sushi BaRa (22-dic-2026): la página que se le encontró es de otro restaurante, con otra dirección y otro logo. */
export const redesPropias = (n) => n?.redes_estado === 'listo' && !AJENAS.has(n.folio);

/** Fotos que sirven: las que el negocio usa en su página, sin logos, capturas, volantes ni repetidas. */
export function fotosUtiles(assets) {
  const out = [], huellas = new Set();
  for (const a of assets || []) {
    const r = a.analisis || {};
    if (a.usar === false || !/^https:\/\//.test(a.url || '') || /video/i.test(a.mime || '') || a.tipo === 'video') continue;
    if (a.tipo === 'logo' || r.tipo === 'logo' || r.es_captura || (r.tipo && !/^foto/.test(r.tipo))) continue;
    if (['mala', 'baja'].includes(String(r.calidad || a.calidad || '').toLowerCase())) continue;
    const h = String(r.huella || '').split('|')[0];
    if (h && huellas.has(h)) continue;
    if (h) huellas.add(h);
    const c = r.contenido || {};
    out.push({ id: String(a.id), url: c.url || a.url, original: a.url, que: limpio(r.descripcion || a.descripcion_ia || a.nota, 300), nombre: limpio(r.nombre, 80), tipo: r.tipo || a.tipo,
      origen: a.origen || 'google', ancho: c.ancho || null, alto: c.alto || null });
  }
  return out;
}

const SIN_ACENTO = { cafe: 'café', cafes: 'cafés', estacion: 'estación', cafeteria: 'cafetería', panaderia: 'panadería', reposteria: 'repostería', pasteleria: 'pastelería', pizzeria: 'pizzería', taqueria: 'taquería', antojeria: 'antojería', loncheria: 'lonchería', jardin: 'jardín', rincon: 'rincón', corazon: 'corazón', fogon: 'fogón', sazon: 'sazón', salon: 'salón', estetica: 'estética', barberia: 'barbería', merida: 'Mérida', yucatan: 'Yucatán' };
/** En inglés no llevan acento: Hard Rock Cafe, Nail Salon. */
const EN_INGLES = /\b(the|hair|nails?|beauty|studios?|rock|internet|cyber|coffee|by|and|of|house|shop|store|lounge|garden|bakery|food|grill|club|kitchen|street|art|new|my|your|bros|company|co|love|lash|brows?|skin|barber|cat|book|books|sport|sports|music|night|sunset|tattoo|pet|pets|day|black|white|blue|red|green|little|good|best)\b/i;
const EN_ESPANOL = /(?<!\p{L})(el|la|los|las|de|del|y|mi|tu|su|don|doña|casa|con|para|al)(?!\p{L})/iu;
/** "ESTACION CAFE" → "ESTACIÓN CAFÉ". En Google mucha gente escribe el nombre con mayúsculas y sin acentos, y así salía en el cierre de sus videos. Solo toca los que van todo en mayúsculas. */
export const conSusAcentos = (nombre) => { const n = String(nombre || ''); return n !== n.toUpperCase() || !/\p{Lu}{3}/u.test(n) || EN_INGLES.test(n) ? n : n.replace(/\p{L}+/gu, (w) => {
  const k = w.toLowerCase();
  // "Cafe" y "Salon" también son inglés (Sunset Cafe): llevan acento solo si algo más del nombre está en español.
  if (/^(cafes?|salon)$/.test(k) && !EN_ESPANOL.test(n) && !(n.toLowerCase().match(/\p{L}+/gu) || []).some((x) => SIN_ACENTO[x] && !/^(cafes?|salon|merida|yucatan)$/.test(x))) return w;
  return SIN_ACENTO[k]?.toUpperCase() || w;
}); };

/**
 * Publicaciones de sus redes, con fecha: de ahí salen promociones y eventos (y se sabe si ya pasaron). Facebook casi nunca
 * trae la fecha y entonces quedó guardada la del día en que se leyó: esa no cuenta como fecha (22-dic-2026: "Mañana Día del
 * padre" salía fechado en diciembre).
 */
export function publicacionesDe(n) {
  const out = [], vistos = new Set(), leido = [n?.redes_en, n?.redes_datos?.en].filter(Boolean).map((x) => +new Date(x));
  const dudosa = (f) => leido.some((x) => Math.abs(x - f) < 1.5 * DIA);
  // sabida: la red dijo la fecha, así que no puede ser la del día en que se leyó.
  const poner = (texto, fecha, liga, red, sabida = false) => {
    const t = limpio(texto, 900), k = t.toLowerCase().replace(/[^a-z0-9ñáéíóú]/g, '').slice(0, 70);
    if (t.length < 15 || vistos.has(k)) return;
    vistos.add(k);
    const f = fecha ? new Date(typeof fecha === 'number' && fecha < 1e12 ? fecha * 1000 : fecha) : null;
    out.push({ texto: t, fecha: f && !Number.isNaN(+f) && (sabida || !dudosa(+f)) ? (/^\d{4}-\d\d-\d\d$/.test(fecha) ? fecha : fechaLocal(f)) : null, liga: liga || null, red });
  };
  for (const red of ['instagram', 'facebook']) {
    const r = n?.redes?.[red];
    if (!r || typeof r !== 'object') continue;
    for (const p of r.ultimas || r.publicaciones || []) poner(p.texto || p.caption || p.text, p.fecha || p.timestamp || p.time, p.liga || p.url, red);
  }
  for (const p of n?.redes_datos?.blog || []) poner(p.texto, p.publicada, p.redes?.[0]?.url, p.redes?.[0]?.red || 'redes', p.fecha_real === true);
  for (const p of n?.blog_pendiente || []) poner(p.texto, p.publicada, p.permalink, p.fuente || 'redes');
  if (n?.redes_datos?.estrella?.texto) poner(n.redes_datos.estrella.texto, n.redes_datos.estrella.fecha, n.redes_datos.estrella.liga, n.redes_datos.estrella.fuente || 'redes');
  return out.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 40);
}
export const reciente = (p, ahora = new Date(), dias = 45) => Boolean(p.fecha) && ahora - new Date(p.fecha) < dias * DIA;

export async function materialDe(n, deps = {}) {
  const obtener = deps.obtener || edb.obtener, assetsDe = deps.assetsDe || edb.assetsDe;
  const e = n.entrevista_id ? await obtener(n.entrevista_id) : null;
  const b = e?.brief || {}, assets = e ? await assetsDe(e.id) : [];
  const ig = n.redes?.instagram && typeof n.redes.instagram === 'object' ? n.redes.instagram : {}, fb = n.redes?.facebook && typeof n.redes.facebook === 'object' ? n.redes.facebook : {};
  const confia = redesPropias(n);
  const logo = AJENAS.has(n.folio) ? null : n.logo_url || assets.find((a) => a.usar !== false && (confia || a.origen !== 'redes') && (a.tipo === 'logo' || a.analisis?.tipo === 'logo'))?.url || null;
  const bio = confia ? limpio([ig.bio, fb.intro].filter(Boolean).join(' · '), 500) : '';
  // Si su biografía dice otros días u horas que Google, no se sabe cuál es el bueno: no se habla del horario.
  const horarios = /\b\d{1,2}(:\d\d)?\s*(am|pm|a\.m|p\.m|hrs)/i.test(bio) ? '' : limpio(b.contacto?.horarios, 600);
  return {
    folio: n.folio, nombre: conSusAcentos(n.nombre), giro: giroReal({ nombre: n.nombre, giro_texto: b.negocio?.giro_texto, tipo: n.tipo, giro: n.giro, subtipo: b.negocio?.subtipo }), giro_clave: n.giro || '', ...(esSalon({ giro: n.giro, tipo: n.tipo, giro_texto: b.negocio?.giro_texto }) ? { belleza: true } : {}), vegano: /vegan|vegetarian/i.test(sinOpciones(`${n.tipo || ''} ${n.nombre}. ${bio}`)) || (esVegano(b) && !(confia && publicacionesDe(n).filter((p) => hablaDeCarne(p.texto)).length >= 2)),
    productos: (b.oferta?.items || []).map((x) => ({ nombre: limpio(x.nombre, 90), detalle: limpio(x.descripcion_corta || x.descripcion, 200) })).filter((x) => x.nombre),
    diferenciador: limpio(b.oferta?.diferenciador, 300), historia: limpio(b.confianza?.historia_corta, 500),
    resenas: (b.confianza?.testimonios || []).map((t) => ({ texto: limpio(t.texto, 400), nombre: limpio(t.nombre, 40) })).filter((t) => t.texto),
    calificacion: Number(n.rating) || null, total_resenas: Number(n.resenas) || 0,
    preguntas: (b.faq || []).map((f) => ({ pregunta: limpio(f.pregunta, 160), respuesta: limpio(f.respuesta, 300) })),
    horarios, direccion: b.contacto?.direccion || {}, whatsapp: b.contacto?.whatsapp || null,
    bio, colores: b.marca?.colores || b.marca?.paleta || null, logo,
    // La que confirmó el dueño es suya aunque todavía no se lea: va en el cierre de sus videos.
    redes: { instagram: confia || ig.del_dueno ? ig.usuario || null : null, facebook: confia ? fb.url || null : null, estado: n.redes_estado || null },
    publicaciones: confia ? publicacionesDe(n) : [], fotos: fotosUtiles(confia ? assets : assets.filter((a) => a.origen !== 'redes')), assets: assets.length,
    // Lo que anuncia en imágenes y listas: solo se usa si alguien lo confirma (ofertas.js).
    anuncios: anunciosDe(confia ? assets : assets.filter((a) => a.origen !== 'redes')), precios: (b.oferta?.items || []).filter((x) => x.nombre && /\d/.test(x.precio_o_rango || x.precio || '')).map((x) => ({ nombre: limpio(x.nombre, 90), precio: limpio(x.precio_o_rango || x.precio, 40).replace(/^(?=\d)/, '$') })),
  };
}
