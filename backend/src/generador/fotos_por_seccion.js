// Fotos por sección (12-dic-2026, pedido de Sebastián): qué secciones con fotos lleva el sitio de cada giro, con qué
// palabras se le piden al cliente y qué tipo de foto es cada una. Es el único lugar con esta estructura: el chat del
// creador (Ari de guion y Ari 2) la usa para preguntar qué fotos tiene y pedirlas una sección a la vez, y el generador
// (materiales.js) la usa para poner cada foto donde el cliente la mandó.
//
// Cómo se guarda en el brief:
//   fotos.tiene     = { promociones: true, platillos: false, … }  lo que el cliente dijo que tiene
//   fotos.pidiendo  = { seccion: 'promociones', desde: ISO }      la sección que Ari le acaba de pedir
//   fotos.secciones = { a3: 'promociones', a4: 'promociones', … }  en qué sección mandó cada foto (lo lleva el sistema)
// Lo que dijo el cliente manda sobre la clasificación con IA: una foto mandada como "promoción" va a promociones aunque
// la IA la vea como foto de producto. Las fotos sin sección (de sus redes, de Google o mandadas sin que se le pidieran)
// las coloca la clasificación con IA (materiales.js → analizarAsset).
import { GIROS } from './giros/index.js';

/** Tipo de foto (el mismo de assets.tipo y del análisis con IA) que corresponde a cada sección. */
export const TIPO_POR_SECCION = Object.freeze({
  promociones: 'promocion',
  platillos: 'foto_producto',
  productos: 'foto_producto',
  menu: 'menu',
  local: 'foto_local',
  trabajos: 'foto_trabajo',
  equipo: 'foto_equipo',
});

// Secciones de cada giro, en el orden en que se preguntan. pide = cómo se le nombran al cliente ("fotos de …").
// titulo = cómo se llama esa sección en su página (para los giros del kit sale de los nombres de su mapa).
const RESTAURANTE = [
  { id: 'promociones', pide: 'tus promociones', titulo: 'Promociones' },
  { id: 'platillos', pide: 'tus platillos y bebidas', titulo: 'Lo más pedido' },
  { id: 'menu', pide: 'tu menú', titulo: 'Menú' },
  { id: 'local', pide: 'tu local', titulo: 'Portada' },
];
const POR_GIRO = {
  restaurante: { base: RESTAURANTE },
  tienda: { base: [{ id: 'promociones', pide: 'tus promociones' }, { id: 'productos', pide: 'tus productos' }, { id: 'local', pide: 'tu tienda o local' }] },
  servicios: {
    profesionales: [{ id: 'trabajos', pide: 'tu oficina o despacho' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
    creativos: [{ id: 'trabajos', pide: 'tus proyectos' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
    visual: [{ id: 'trabajos', pide: 'tu portafolio' }, { id: 'equipo', pide: 'ti' }, { id: 'promociones', pide: 'tus paquetes o promociones' }],
    belleza: [{ id: 'trabajos', pide: 'tus trabajos (con permiso de la clienta)' }, { id: 'local', pide: 'tu salón' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
    proyectos: [{ id: 'trabajos', pide: 'tus proyectos terminados' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
  },
  clinica: {
    resultados: [{ id: 'trabajos', pide: 'resultados (antes y después, con permiso del paciente)' }, { id: 'local', pide: 'tu consultorio' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
    espacio: [{ id: 'trabajos', pide: 'tu consultorio o clínica' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }],
  },
  inmobiliaria: { base: [{ id: 'trabajos', pide: 'las propiedades que ofreces' }, { id: 'equipo', pide: 'ti y tus asesores' }, { id: 'local', pide: 'tu oficina' }] },
  oficios: { base: [{ id: 'trabajos', pide: 'trabajos que ya terminaste' }, { id: 'equipo', pide: 'ti y tu equipo trabajando' }, { id: 'promociones', pide: 'tus promociones' }] },
  educacion: { base: [{ id: 'trabajos', pide: 'tus clases' }, { id: 'equipo', pide: 'los maestros' }, { id: 'local', pide: 'tus instalaciones' }, { id: 'promociones', pide: 'tus promociones o inscripciones' }] },
  turismo: {
    hotel: [{ id: 'trabajos', pide: 'el lugar (habitaciones, alberca, áreas comunes)' }, { id: 'promociones', pide: 'tus promociones' }],
    tours: [{ id: 'trabajos', pide: 'tus experiencias o tours' }, { id: 'equipo', pide: 'tus guías' }, { id: 'promociones', pide: 'tus promociones' }],
  },
  generico: { base: [{ id: 'trabajos', pide: 'tu trabajo o lo que vendes' }, { id: 'local', pide: 'tu local' }, { id: 'equipo', pide: 'ti y tu equipo' }, { id: 'promociones', pide: 'tus promociones' }] },
};
// Sección del kit (giros/*.js → nombres) donde aparece cada sección de fotos en los giros que no son restaurante.
const EN_KIT = { trabajos: 'trabajo', equipo: 'equipo', productos: 'trabajo' };
const TITULO_FIJO = { promociones: 'Promociones', local: 'Portada y "Quiénes somos"', productos: 'Productos', menu: 'Menú' };

// Giro probable cuando todavía no se asigna (Ari 2 lo asigna hasta preparar las opciones).
const PISTAS = [
  ['restaurante', /restaur|caf[eé]|cafeter|panad|pasteler|bar\b|cantina|parrill|taquer|tacos|comida|cocina|fonda|loncher|marisc|pizz|hamburgues|antojit|torter|cevich|helad|neveri|reposter/i],
  ['clinica', /cl[ií]nica|consultorio|dental|dentist|m[eé]dic|doctor|est[eé]tica|spa\b|veterinar|fisioterap|nutri[oó]log|psic[oó]log|odont/i],
  ['inmobiliaria', /inmobiliari|bienes ra[ií]ces|asesor inmobiliario|propiedades|casas en venta|rentas? de casas/i],
  ['turismo', /hotel|hostal|posada|tour|turism|viajes|caba[nñ]as|glamping|airbnb/i],
  ['educacion', /escuela|colegio|academia|clases|curso|tutor|guarder[ií]a|kinder|idiomas|regulariza/i],
  ['tienda', /tienda|boutique|ropa|zapat|accesorios|joyer|abarrote|papeler[ií]a|ferreter|venta de|vendo|cat[aá]logo/i],
  ['oficios', /plomer|electricist|carpinter|herrer|alba[nñ]il|pintor|jardiner|mec[aá]nic|taller|cerrajer|limpieza|fumiga|instalaci/i],
  ['servicios', /abogad|despacho|contador|contable|consultor|agencia|marketing|fot[oó]graf|arquitect|construc|dise[nñ]o/i],
];
export function giroProbable(negocio = {}) {
  if (negocio.arquetipo && POR_GIRO[negocio.arquetipo]) return negocio.arquetipo;
  const t = `${negocio.giro_texto || ''} ${negocio.giro || ''} ${negocio.descripcion_redes || ''} ${negocio.nombre || ''}`;
  return PISTAS.find(([, re]) => re.test(t))?.[0] || 'generico';
}

/** Variante del giro (para los nombres de sus secciones). */
function varianteDe(giro, negocio = {}) {
  const g = GIROS[giro];
  const vs = POR_GIRO[giro] || {};
  if (!g) return Object.keys(vs)[0] || 'base';
  const sub = negocio.subtipo_resuelto || negocio.subtipo;
  const texto = `${negocio.giro_texto || ''} ${negocio.descripcion_redes || ''}`;
  const id = Object.entries(g.variantes).find(([, x]) => x.manda && (x.subtipos.includes(sub) || x.detectar.test(texto)))?.[0]
    || Object.entries(g.variantes).find(([, x]) => x.subtipos.includes(sub))?.[0]
    || (!sub && Object.entries(g.variantes).find(([, x]) => x.detectar?.test(texto))?.[0])
    || g.porOmision;
  return vs[id] ? id : Object.keys(vs)[0];
}

/**
 * Secciones con fotos del sitio de este negocio, en el orden en que se le preguntan.
 * → [{id, tipo, pide, titulo}]
 */
export function seccionesFotosDe(brief = {}) {
  const negocio = brief.negocio || {};
  const giro = giroProbable(negocio);
  const variante = varianteDe(giro, negocio);
  const lista = POR_GIRO[giro]?.[variante] || POR_GIRO.generico.base;
  const nombres = giro === 'restaurante' ? {} : GIROS[giro]?.variantes?.[variante]?.nombres || {};
  return lista.map((s) => ({
    id: s.id,
    tipo: TIPO_POR_SECCION[s.id],
    pide: s.pide,
    titulo: s.titulo || nombres[EN_KIT[s.id]] || TITULO_FIJO[s.id] || s.id,
  }));
}

export const tipoDeSeccion = (id) => TIPO_POR_SECCION[id] || null;
export const seccionValida = (brief, id) => seccionesFotosDe(brief).some((s) => s.id === id);

/** Sección que Ari pidió y sigue vigente (3 horas; con la página ya elegida, los cambios van por su propio camino). */
export const VIGENCIA_MS = 3 * 60 * 60 * 1000;
export function pidiendoVigente(brief = {}, ahora = Date.now()) {
  const p = brief.fotos?.pidiendo;
  if (!p) return null;
  const seccion = typeof p === 'string' ? p : p.seccion;
  if (!seccion || !seccionValida(brief, seccion)) return null;
  if (brief.marca?.propuestas?.estado === 'elegida') return null;
  if (typeof p === 'object' && p.desde && ahora - Date.parse(p.desde) > VIGENCIA_MS) return null;
  return seccion;
}

/** Marca la sección que Ari pide ahora (null para dejar de pedir). → brief nuevo */
export function marcarPidiendo(brief = {}, seccion, ahora = new Date()) {
  const fotos = { ...(brief.fotos || {}) };
  if (!seccion) delete fotos.pidiendo;
  else fotos.pidiendo = { seccion, desde: ahora.toISOString() };
  return { ...brief, fotos };
}

/** Las fotos nuevas (claves) quedan en la sección que se le estaba pidiendo. → brief nuevo (el mismo si no aplica) */
export function etiquetarFotos(brief = {}, claves = [], ahora = Date.now()) {
  const seccion = pidiendoVigente(brief, ahora);
  if (!seccion || !claves.length) return brief;
  const secciones = { ...(brief.fotos?.secciones || {}) };
  for (const k of claves) secciones[k] = seccion;
  const tiene = { ...(brief.fotos?.tiene || {}), [seccion]: true };
  return { ...brief, fotos: { ...(brief.fotos || {}), secciones, tiene } };
}

/**
 * Tipo con el que se coloca una foto: el de la sección donde el cliente la mandó; si no la mandó en una sección, el
 * que le dio la IA. Un logo sigue siendo logo (se usa como logo, no como foto).
 */
export function tipoColocado(clave, tipoIA, brief = {}) {
  const s = brief.fotos?.secciones?.[clave];
  if (!s || tipoIA === 'logo') return tipoIA;
  return tipoDeSeccion(s) || tipoIA;
}

/** Lo que ve el chat: cada sección, si dijo que la tiene y cuántas fotos llegaron en ella. */
export function estadoFotosPorSeccion(brief = {}, ahora = Date.now()) {
  const tiene = brief.fotos?.tiene || {};
  const sec = brief.fotos?.secciones || {};
  return {
    secciones: seccionesFotosDe(brief).map((s) => ({
      id: s.id, pide: `fotos de ${s.pide}`, en_su_pagina: s.titulo,
      tiene: typeof tiene[s.id] === 'boolean' ? tiene[s.id] : 'sin preguntar',
      recibidas: Object.values(sec).filter((x) => x === s.id).length,
    })),
    pidiendo: pidiendoVigente(brief, ahora),
  };
}

/** Línea para el prompt de la Ari de guion (bloque B6). */
export function guiaFotosPorSeccion(brief = {}, ahora = Date.now()) {
  const st = estadoFotosPorSeccion(brief, ahora);
  const lineas = st.secciones.map((s) => `- ${s.id}: "fotos de ${s.pide.replace(/^fotos de /, '')}" (en su página: ${s.en_su_pagina}) · tiene: ${s.tiene} · recibidas: ${s.recibidas}`);
  return `FOTOS POR SECCIÓN DE SU GIRO (en este orden):\n${lineas.join('\n')}\nPIDIENDO AHORA: ${st.pidiendo || '(ninguna)'}`;
}
