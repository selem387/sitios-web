// Prueba de plantillas antes de quedar disponibles (13-dic-2026, pedido de Sebastián).
//
// Ninguna plantilla (opción de diseño de generador/opciones/) queda lista para que Sebastián la apruebe hasta pasar la
// misma revisión visual que las propuestas a prospectos (revision_visual.js: capturas en celular y computadora, fallas
// medidas con código y una IA directora de arte). Se hace con el MISMO generador general (renderPropuestas), en modo de
// prueba, no con un generador por plantilla: lo que se corrige aquí es exactamente lo que después usan los clientes.
//
// Por cada plantilla:
//   1. Datos realistas de un negocio de su giro (el giro sale de opcion.prueba, de su propia prueba *.test.mjs o de las
//      listas de giros). Los inventa una IA una sola vez por giro y se guardan (tabla prueba_plantillas_datos).
//   2. Fotos reales del giro (Pixabay, sin marca: hacen de fotos del negocio) y un logo con las letras del nombre.
//   3. Arma la página con el generador general y la deja en /p/pruebaplantillas/<LETRA> (noindex).
//   4. La revisa (revisarOpciones). Si no pasa: prueba la corrección que ya tenía la plantilla y luego rondas de
//      corrección automática (corregirUna) con nueva revisión. Una corrección que la deja pasar se guarda como
//      CORRECCIÓN DE LA PLANTILLA (correccion_plantilla.js): sale en todas sus páginas, no solo en la de prueba.
//   5. Guarda el resultado (tabla prueba_plantillas): pasa / falla / error, con motivos, capturas y liga.
//
// Corre sola al arrancar el servicio: prueba toda plantilla nueva o cambiada (huella de los archivos de su carpeta) y
// las que nunca se probaron. Así cada plantilla que se agregue pasa por aquí sin hacer nada más.
// Interruptor: PRUEBA_PLANTILLAS=no la apaga. Resultados: GET /plantillas/prueba (página) y /plantillas/prueba.json.
// Nada de esto envía mensajes a nadie ni aprueba plantillas: aprobarlas sigue siendo de Sebastián.
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { OPCIONES, porNombre, porLetra } from './opciones/registro.js';
import { conCorreccionPlantilla, sinCorreccionPlantilla, fijarCorrecciones } from './correccion_plantilla.js';
import { esqueletoDe, masParecida, esNueva, UMBRAL, VERSION_ESQUELETO } from './esqueleto.js';

// Súbela cuando cambie algo compartido (generador general, kit, revisión) y haya que volver a probar todas.
// Las que no pasaron antes de esta fecha se vuelven a probar al arrancar (sin repetir las que pasaron): se mueve
// cuando cambia algo del material o de la revisión que pudo haberlas hecho fallar sin culpa de la plantilla.
export const REPROBAR_FALLAS_DESDE = '2026-12-13T09:11:00Z';
export const VERSION = 2; // 2: fotos de prueba sin franjas negras (13-dic-2026)
export const TOKEN = 'pruebaplantillas';
const DIR_OPC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'opciones');
// La S arma la página de referencia que manda cada cliente: sin esa página no hay nada que probar.
export const SIN_PRUEBA = new Set(['referencia']);
export const activa = () => process.env.PRUEBA_PLANTILLAS !== 'no' && process.env.NODE_ENV !== 'test';

/* ------------------------------ Qué se prueba ------------------------------ */

/** Huella de una plantilla: los archivos de su carpeta (sin sus pruebas) + VERSION. Si cambia, se vuelve a probar. */
/** Huella con la que se guarda el esqueleto: la plantilla y la versión de la medición (esqueleto.js). */
export const huellaEsqueleto = (nombre, dir = DIR_OPC) => `${huella(nombre, dir)}:e${VERSION_ESQUELETO}`;

export function huella(nombre, dir = DIR_OPC) {
  const h = crypto.createHash('sha256').update(`v${VERSION}`);
  const carpeta = path.join(dir, nombre);
  const archivos = (fsSync.existsSync(carpeta) ? fsSync.readdirSync(carpeta, { recursive: true }) : []).map(String)
    .filter((f) => !/\.test\.m?js$/.test(f) && fsSync.statSync(path.join(carpeta, f)).isFile()).sort();
  for (const f of archivos) h.update(f).update(fsSync.readFileSync(path.join(carpeta, f)));
  return h.digest('hex').slice(0, 16);
}

const ARQUETIPOS = ['servicios', 'clinica', 'inmobiliaria', 'tienda', 'oficios', 'educacion', 'turismo', 'restaurante', 'generico'];

/** El negocio de prueba de una plantilla: opcion.prueba, o el primero de su propia prueba, o su primer giro en las listas. */
export async function perfilDe(op, dir = DIR_OPC) {
  if (op.prueba?.arquetipo) return { arquetipo: op.prueba.arquetipo, subtipo: op.prueba.subtipo || null, giro_texto: op.prueba.giro_texto || null, origen: 'opcion.prueba' };
  const carpeta = path.join(dir, op.nombre);
  const pruebas = fsSync.existsSync(carpeta) ? fsSync.readdirSync(carpeta).filter((f) => /\.test\.m?js$/.test(f)) : [];
  for (const f of pruebas) {
    const s = fsSync.readFileSync(path.join(carpeta, f), 'utf8');
    // El primer "negocio: {…}" de la prueba (o el primer arquetipo que aparezca).
    const bloque = (s.match(/negocio:\s*\{[^{}]*arquetipo:\s*'[a-z_]+'[^{}]*\}/) || s.match(/arquetipo:\s*'[a-z_]+'[^\n]*/) || [])[0];
    if (!bloque) continue;
    const arq = (bloque.match(/arquetipo:\s*'([a-z_]+)'/) || [])[1];
    if (!ARQUETIPOS.includes(arq)) continue;
    return { arquetipo: arq, subtipo: (bloque.match(/subtipo:\s*'([a-z_]+)'/) || [])[1] || null, giro_texto: (bloque.match(/giro_texto:\s*'([^']+)'/) || [])[1] || null, origen: f };
  }
  const { GIROS } = await import('./giros/index.js');
  for (const g of Object.values(GIROS)) for (const [, v] of Object.entries(g.variantes)) {
    if ((v.lista || []).includes(op.letra)) return { arquetipo: g.id, subtipo: (v.subtipos || [])[0] || null, giro_texto: null, origen: `lista ${g.id}` };
  }
  return { arquetipo: 'generico', subtipo: null, giro_texto: null, origen: 'sin giro' };
}

const GIRO_TEXTO = {
  servicios: 'Despacho contable', clinica: 'Clínica dental', inmobiliaria: 'Agencia inmobiliaria', tienda: 'Tienda de regalos',
  oficios: 'Remodelación y acabados', educacion: 'Escuela de idiomas', turismo: 'Hotel boutique', restaurante: 'Cafetería y panadería', generico: 'Estudio de diseño',
};
export const clavePerfil = (p) => [p.arquetipo, p.subtipo || '', p.giro_texto || GIRO_TEXTO[p.arquetipo] || ''].join('|');

/* ------------------------------ Datos de prueba ------------------------------ */

const ESQUEMA_DATOS = {
  type: 'object',
  properties: {
    nombre: { type: 'string', description: 'Nombre comercial verosímil (inventado), corto.' },
    lema: { type: 'string' },
    colonia: { type: 'string' }, calle: { type: 'string' },
    horario: { type: 'string', description: 'Ej. "Lun a Vie 9:00 a 19:00, Sáb 9:00 a 14:00"' },
    historia_corta: { type: 'string', description: 'Dos frases.' },
    sobre: { type: 'string', description: 'Un párrafo de 3 a 4 frases, en primera persona del plural.' },
    diferenciador: { type: 'string' },
    cifras: { type: 'array', items: { type: 'string' }, description: '3 cifras cortas: "12 años", "800 clientes"…' },
    color_marca: { type: 'string', description: 'Hex #RRGGBB de un color de marca realista para el giro.' },
    servicios: { type: 'array', items: { type: 'object', properties: { grupo: { type: 'string' }, nombre: { type: 'string' }, precio: { type: 'string' }, descripcion: { type: 'string' } }, required: ['grupo', 'nombre', 'precio', 'descripcion'] }, description: '6 servicios o productos en 2 o 3 grupos, con precio en pesos ("$450", "Desde $1,200").' },
    menu: { type: 'array', items: { type: 'object', properties: { seccion: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { nombre: { type: 'string' }, precio: { type: 'string' }, descripcion: { type: 'string' } }, required: ['nombre', 'precio'] } } }, required: ['seccion', 'items'] }, description: 'Solo restaurantes y cafeterías: 3 secciones con 4 platillos cada una. Si no, vacío.' },
    testimonios: { type: 'array', items: { type: 'object', properties: { nombre: { type: 'string' }, texto: { type: 'string' } }, required: ['nombre', 'texto'] }, description: '3 reseñas cortas, como de Google.' },
    proceso: { type: 'array', items: { type: 'string' }, description: '4 pasos de cómo trabajan, 2 a 5 palabras cada uno.' },
    faq: { type: 'array', items: { type: 'object', properties: { pregunta: { type: 'string' }, respuesta: { type: 'string' } }, required: ['pregunta', 'respuesta'] }, description: '3 preguntas frecuentes.' },
    titulares: { type: 'array', items: { type: 'object', properties: { titular: { type: 'string' }, subtitulo: { type: 'string' }, cta: { type: 'string' } }, required: ['titular', 'subtitulo', 'cta'] }, description: '6 variantes de portada: titular de 4 a 8 palabras, subtítulo de una frase, botón de 2 o 3 palabras.' },
    busqueda_fotos: { type: 'array', items: { type: 'string' }, description: '4 búsquedas en inglés para fotos de stock de este giro (ej. "dental clinic", "dentist patient").' },
  },
  required: ['nombre', 'horario', 'historia_corta', 'sobre', 'servicios', 'testimonios', 'proceso', 'faq', 'titulares', 'busqueda_fotos', 'color_marca'],
};

/** Datos de respaldo (sin IA): bastan para armar la página. */
export function datosRespaldo(perfil) {
  const giro = perfil.giro_texto || GIRO_TEXTO[perfil.arquetipo] || 'Negocio local';
  const rest = perfil.arquetipo === 'restaurante';
  return {
    nombre: rest ? 'Café Santa Lucía' : 'Grupo Ceiba', lema: 'Hecho en Mérida', colonia: 'García Ginerés', calle: 'Calle 25 #182 x 20 y 22',
    horario: 'Lun a Vie 9:00 a 19:00, Sáb 9:00 a 14:00', historia_corta: `Abrimos en 2014 en Mérida. Hoy atendemos a familias y empresas de toda la ciudad.`,
    sobre: `Somos un equipo local de ${giro.toLowerCase()} con más de diez años de experiencia. Cuidamos cada detalle y te explicamos todo con claridad.`,
    diferenciador: 'Atención personal y precios claros desde el primer día.', cifras: ['10 años', '1,200 clientes', '4.8 en Google'], color_marca: '#1F5C4A',
    servicios: [['Principal', 'Asesoría inicial', '$450'], ['Principal', 'Servicio completo', 'Desde $1,800'], ['Principal', 'Paquete mensual', '$2,900'], ['Especial', 'Atención a domicilio', '$650'], ['Especial', 'Revisión de seguimiento', '$350'], ['Especial', 'Proyecto a la medida', 'Cotización']]
      .map(([grupo, nombre, precio]) => ({ grupo, nombre, precio, descripcion: `${nombre} con la calidad de siempre.` })),
    menu: rest ? [{ seccion: 'Café', items: [['Americano', '$40'], ['Capuchino', '$55'], ['Latte de vainilla', '$62'], ['Frappé de moka', '$75']].map(([nombre, precio]) => ({ nombre, precio })) }, { seccion: 'Pan dulce', items: [['Concha', '$22'], ['Croissant', '$38'], ['Rol de canela', '$45'], ['Pan de elote', '$40']].map(([nombre, precio]) => ({ nombre, precio })) }, { seccion: 'Desayunos', items: [['Huevos motuleños', '$110'], ['Chilaquiles verdes', '$105'], ['Molletes', '$85'], ['Fruta con granola', '$80']].map(([nombre, precio]) => ({ nombre, precio })) }] : [],
    testimonios: [{ nombre: 'Laura Méndez', texto: 'Muy buena atención, puntuales y claros con el precio.' }, { nombre: 'Jorge Canul', texto: 'Los recomiendo, resolvieron todo en una sola visita.' }, { nombre: 'Ana Pech', texto: 'Excelente trato y resultado.' }],
    proceso: ['Nos escribes', 'Revisamos tu caso', 'Te damos precio', 'Lo resolvemos'],
    faq: [{ pregunta: '¿Cuánto cuesta?', respuesta: 'Depende de lo que necesites; te damos precio antes de empezar.' }, { pregunta: '¿Atienden a domicilio?', respuesta: 'Sí, en toda Mérida.' }, { pregunta: '¿Cómo agendo?', respuesta: 'Escríbenos por WhatsApp.' }],
    titulares: Array.from({ length: 6 }, () => ({ titular: `${giro} en Mérida con atención cercana`, subtitulo: 'Te atendemos rápido y con precios claros.', cta: 'Escríbenos' })),
    busqueda_fotos: [],
  };
}

/** Datos realistas de un negocio de ese giro: una sola vez por giro (IA) y guardados; sin IA, los de respaldo. */
export async function datosDe(perfil, { db, pedirJSON = null } = {}) {
  const clave = clavePerfil(perfil);
  const guardado = db ? (await db.q(`SELECT datos FROM prueba_plantillas_datos WHERE clave=$1`, [clave]).catch(() => ({ rows: [] }))).rows[0]?.datos : null;
  if (guardado) return guardado;
  let datos = null;
  if (pedirJSON) {
    const giro = perfil.giro_texto || GIRO_TEXTO[perfil.arquetipo];
    try {
      const r = await pedirJSON({
        system: 'Inventas los datos de un negocio mexicano verosímil para probar plantillas de páginas web. Todo en español de México, con precios en pesos, nombres y reseñas realistas. Sin teléfonos, correos ni ligas.',
        contenido: `Giro: ${giro} (tipo de negocio: ${perfil.arquetipo}${perfil.subtipo ? `, subtipo ${perfil.subtipo}` : ''}). Ciudad: Mérida, Yucatán.${perfil.arquetipo === 'restaurante' ? ' Es un restaurante o cafetería: llena el menú.' : ' No es restaurante: deja el menú vacío.'}`,
        schema: ESQUEMA_DATOS, model: config.anthropicModel, max_tokens: 3000, timeoutMs: 120000,
      });
      datos = { ...datosRespaldo(perfil), ...r.data };
    } catch (err) { console.warn('[prueba plantillas] datos con IA:', err.message); }
  }
  datos = datos || datosRespaldo(perfil);
  if (!/^#[0-9a-f]{6}$/i.test(datos.color_marca || '')) datos.color_marca = '#1F5C4A';
  if (db) await db.q(`INSERT INTO prueba_plantillas_datos (clave, datos) VALUES ($1,$2) ON CONFLICT (clave) DO NOTHING`, [clave, datos]).catch(() => {});
  return datos;
}

/** Brief y textos de prueba a partir de los datos. */
export function briefDePrueba(perfil, d) {
  const giro = perfil.giro_texto || GIRO_TEXTO[perfil.arquetipo];
  const brief = {
    negocio: { nombre: d.nombre, arquetipo: perfil.arquetipo, ...(perfil.subtipo ? { subtipo: perfil.subtipo } : {}), giro_texto: giro, ciudad: 'Mérida', colonia: d.colonia, lema: d.lema },
    contacto: { whatsapp: '5219990000000', email: 'hola@ejemplo.mx', horarios: d.horario, direccion: { calle: d.calle, colonia: d.colonia, ciudad: 'Mérida' }, redes: { instagram: 'negocio.merida', facebook: 'negocio.merida' } },
    marca: { estilo: 'moderno' },
    confianza: { historia_corta: d.historia_corta, cifras: d.cifras || [], testimonios: d.testimonios || [] },
    oferta: { items: (d.servicios || []).map((s) => ({ grupo: s.grupo, nombre: s.nombre, precio_o_rango: s.precio, descripcion_corta: s.descripcion })), proceso_pasos: d.proceso || [], diferenciador: d.diferenciador, mostrar_precios: true },
    faq: d.faq || [],
  };
  const v = (d.titulares || []).length ? d.titulares : datosRespaldo(perfil).titulares;
  const textos = { variantes: Array.from({ length: 18 }, (_, k) => v[k % v.length]), info: [d.horario, `${d.calle}, ${d.colonia}`].filter(Boolean), sobre: d.sobre, proceso: d.proceso };
  return { brief, textos };
}

/** Material de prueba: fotos del giro (sin marca, como si fueran del negocio) y logo con las letras del nombre.
 *  fotos: [{url, ancho, alto}] ya guardadas; logo: {url, ancho, alto} | null. */
export function matDePrueba(perfil, d, { fotos = [], logo = null } = {}) {
  const alt = (k) => `${d.nombre} · foto ${k + 1}`;
  const f = fotos.map((x, k) => ({ ...x, alt: alt(k), clave: `prueba-${k}` }));
  const verticales = f.filter((x) => x.alto > x.ancho), horizontales = f.filter((x) => x.alto <= x.ancho);
  const base = { logo: logo ? { ...logo, alt: d.nombre, mono: false } : null, logos_extra: [], colores: [d.color_marca], hero: null, fundador: null, fotos: [], trabajos: [], equipo: [], local: [], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [] };
  if (perfil.arquetipo === 'restaurante') {
    const platillos = (d.menu || []).flatMap((s) => s.items || []);
    const [hero, ...resto] = horizontales;
    return {
      ...base, hero: hero ? { ...hero, tipo: 'foto_local' } : null,
      fotos: resto.slice(0, 4).map((x, k) => ({ ...x, tipo: 'foto_producto', nombre: platillos[k]?.nombre || '' })),
      local: [...resto.slice(4), ...verticales].slice(0, 4).map((x) => ({ ...x, tipo: 'foto_local' })),
      menu_texto: (d.menu || []).map((s) => ({ seccion: s.seccion, items: (s.items || []).map((i) => ({ nombre: i.nombre, precio: i.precio, ...(i.descripcion ? { descripcion: i.descripcion } : {}) })) })),
    };
  }
  const [hero, ...resto] = horizontales;
  return {
    ...base, hero: hero ? { ...hero, tipo: 'foto_local' } : null,
    fundador: verticales[0] ? { ...verticales[0], tipo: 'foto_fundador', nombre: '' } : null,
    trabajos: [...resto, ...verticales.slice(1)].slice(0, 8).map((x) => ({ ...x, tipo: 'foto_trabajo', nombre: '' })),
  };
}

/* ------------------------------ Fotos y logo ------------------------------ */

const DIR_PRUEBA = () => path.join(config.dataDir, 'prueba_plantillas');

/** Fotos reales del giro (Pixabay), guardadas una sola vez por giro. Sin llave de Pixabay: ninguna. */
/** ¿La foto (RGBA crudo) tiene franjas negras arriba y abajo o a los lados? Mismo criterio que render/src/revisar.js (7). */
export function conFranjas(data, w, h) {
  const lisa = (x0, y0, bw, bh) => {
    let s = 0, s2 = 0, n = 0;
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) {
      const k = (y * w + x) * 4; if (data[k + 3] < 200) continue;
      const v = (data[k] + data[k + 1] + data[k + 2]) / 3; s += v; s2 += v * v; n++;
    }
    if (n < (bw * bh) / 8) return false;
    const m = s / n; return m < 45 && Math.sqrt(Math.max(0, s2 / n - m * m)) < 8; // más estricto que el render: el reescalado de sharp y el del navegador no dan lo mismo
  };
  const b = Math.max(2, Math.round(h * 0.03)), bw = Math.max(2, Math.round(w * 0.03));
  return (lisa(0, 0, w, b) && lisa(0, h - b, w, b)) || (lisa(0, 0, bw, h) && lisa(w - bw, 0, bw, h));
}

/** Quita del material de prueba de un giro las fotos que la revisión marcó con franjas (culpa del material, no de la plantilla). */
async function descartarFotos(perfil, nombres) {
  const archivo = path.join(DIR_PRUEBA(), `${CACHE_FOTOS}-${crypto.createHash('sha1').update(clavePerfil(perfil)).digest('hex').slice(0, 12)}.json`);
  const ya = JSON.parse(await fs.readFile(archivo, 'utf8').catch(() => 'null'));
  if (!ya?.length) return 0;
  const quedan = ya.filter((f) => !nombres.some((n) => String(f.url || '').endsWith(n)));
  if (quedan.length !== ya.length) await fs.writeFile(archivo, JSON.stringify(quedan));
  return ya.length - quedan.length;
}
/** ¿Recorte sobre fondo blanco liso (los cuatro bordes casi blancos)? En una tarjeta de galería se ve como un bloque vacío. */
export function conFondoBlanco(data, w, h) {
  const blanca = (x0, y0, bw, bh) => {
    let s = 0, s2 = 0, n = 0;
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) {
      const k = (y * w + x) * 4; const v = (data[k] + data[k + 1] + data[k + 2]) / 3; s += v; s2 += v * v; n++;
    }
    const m = s / n; return m > 225 && Math.sqrt(Math.max(0, s2 / n - m * m)) < 14;
  };
  const b = Math.max(2, Math.round(h * 0.05)), bw = Math.max(2, Math.round(w * 0.05));
  return blanca(0, 0, w, b) && blanca(0, h - b, w, b) && blanca(0, 0, bw, h) && blanca(w - bw, 0, bw, h);
}
// fotos4 (13-dic-2026): sin recortes sobre fondo blanco.
// fotos5 (13-dic-2026): solo fotos que la IA aprueba como reales y del giro (fotosAptas).
const CACHE_FOTOS = 'fotos5';
const FRANJA = /franjas negras en los bordes: (prueba-[\w-]+\.\w+)/;

/** De las fotos descargadas (miniaturas en base64), las que sirven como fotos reales de un negocio del giro. La IA
 *  descarta ilustraciones, caricaturas, collages, fotos con letreros o texto y fotos de otro giro: en la prueba la
 *  revisión reprobaba la plantilla por ese material (13-dic-2026, A y B con "despacho contable"). Sin IA o si falla: todas. */
export async function fotosAptas(minis, giro, pedirJSON) {
  if (!pedirJSON || !minis.length) return minis.map((_, k) => k);
  const contenido = [{ type: 'text', text: `Fotos candidatas para la página web de prueba de un negocio de: ${giro}. Para cada foto (numeradas desde 0) di si sirve: debe ser una FOTOGRAFÍA realista y profesional que podría estar en la página de ese negocio (su local, su gente, su trabajo, sus productos o un ambiente afín). NO sirve: ilustración, caricatura, juguete o figura, collage, foto con letreros o texto legible, captura de pantalla, foto de otro giro o con un tema que choque (funeral, hospital, etc.).` }];
  minis.forEach((b, k) => contenido.push({ type: 'text', text: `Foto ${k}` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b } }));
  try {
    const r = await pedirJSON({ system: 'Eliges fotos de banco de imágenes para una página web de muestra.', contenido, schema: { type: 'object', properties: { sirven: { type: 'array', items: { type: 'integer' }, description: 'Números de las fotos que sirven.' } }, required: ['sirven'] }, max_tokens: 400, timeoutMs: 120000 });
    return [...new Set((r.data?.sirven || []).filter((k) => Number.isInteger(k) && k >= 0 && k < minis.length))].sort((a, b) => a - b);
  } catch (err) { console.warn('[prueba plantillas] fotos aptas:', err.message); return minis.map((_, k) => k); }
}

async function fotosDe(perfil, d, { pedirJSON = null } = {}) {
  const archivo = path.join(DIR_PRUEBA(), `${CACHE_FOTOS}-${crypto.createHash('sha1').update(clavePerfil(perfil)).digest('hex').slice(0, 12)}.json`);
  const ya = JSON.parse(await fs.readFile(archivo, 'utf8').catch(() => 'null'));
  if (ya?.length) return ya;
  if (!process.env.PIXABAY_API_KEY) return [];
  const { buscarPixabay, terminosBusqueda } = await import('./ilustrativas.js');
  const { guardarImagen } = await import('./materiales.js');
  const sharp = (await import('sharp')).default;
  const terminos = [...new Set([...(d.busqueda_fotos || []), ...terminosBusqueda({ negocio: { arquetipo: perfil.arquetipo, subtipo: perfil.subtipo } })])];
  const hits = [], vistos = new Set();
  for (const [q, orientacion] of [...terminos.map((q) => [q, 'horizontal']), [terminos[0], 'vertical'], [terminos[1] || terminos[0], 'vertical']]) {
    if (hits.length >= 22) break;
    try { for (const h of (await buscarPixabay(q, { orientacion })).slice(0, orientacion === 'vertical' ? 2 : 6)) if (!vistos.has(h.id)) { vistos.add(h.id); hits.push(h); } } catch (err) { console.warn('[prueba plantillas] pixabay', q, err.message); }
  }
  const bufs = [];
  for (const h of hits) {
    try {
      const r = await fetch(h.url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      // Una foto con franjas negras (letterbox) haría fallar a la plantilla por culpa del material de prueba: se descarta.
      const chica = await sharp(buf).rotate().resize({ width: 120 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      if (conFranjas(chica.data, chica.info.width, chica.info.height) || conFondoBlanco(chica.data, chica.info.width, chica.info.height)) continue;
      bufs.push({ buf, mini: (await sharp(buf).rotate().resize({ width: 384 }).jpeg({ quality: 70 }).toBuffer()).toString('base64') });
    } catch (err) { console.warn('[prueba plantillas] foto', err.message); }
  }
  const giro = perfil.giro_texto || GIRO_TEXTO[perfil.arquetipo] || [perfil.arquetipo, perfil.subtipo].filter(Boolean).join(' ');
  const aptas = await fotosAptas(bufs.map((b) => b.mini), giro, pedirJSON);
  const fotos = [];
  for (const k of aptas.slice(0, 13)) {
    try { fotos.push(await guardarImagen(sharp(bufs[k].buf).rotate().resize({ width: 1600, withoutEnlargement: true }), 'prueba')); } catch (err) { console.warn('[prueba plantillas] foto', err.message); }
  }
  if (fotos.length) { await fs.mkdir(DIR_PRUEBA(), { recursive: true }); await fs.writeFile(archivo, JSON.stringify(fotos)); }
  return fotos;
}

async function logoDe(d) {
  try {
    const { svgLogoLetras } = await import('./ilustrativas.js');
    const { guardarImagen } = await import('./materiales.js');
    const sharp = (await import('sharp')).default;
    return await guardarImagen(sharp(Buffer.from(svgLogoLetras(d.nombre, d.color_marca))), 'prueba-logo', 'png');
  } catch { return null; }
}

/* ------------------------------ Base de datos ------------------------------ */

let dbMod = null;
async function db() { if (!dbMod) dbMod = await import('../entrevista/db.js'); return dbMod; }

export async function migrar() {
  const d = await db();
  await d.q(`CREATE TABLE IF NOT EXISTS prueba_plantillas (nombre text PRIMARY KEY, letra text NOT NULL, huella text, estado text NOT NULL,
    perfil jsonb, problemas jsonb DEFAULT '[]', opinion jsonb DEFAULT '[]', capturas jsonb DEFAULT '[]', url text, correccion text,
    intentos int DEFAULT 0, rondas jsonb DEFAULT '[]', error text, ms int, probado timestamptz DEFAULT now())`);
  await d.q(`ALTER TABLE prueba_plantillas ADD COLUMN IF NOT EXISTS esqueleto jsonb, ADD COLUMN IF NOT EXISTS esqueleto_huella text, ADD COLUMN IF NOT EXISTS parecida jsonb`);
  await d.q(`CREATE TABLE IF NOT EXISTS prueba_plantillas_datos (clave text PRIMARY KEY, datos jsonb NOT NULL, creado timestamptz DEFAULT now())`);
}

export async function cargarCorrecciones() {
  const d = await db();
  const { rows } = await d.q(`SELECT nombre, correccion FROM prueba_plantillas WHERE correccion IS NOT NULL AND correccion <> ''`).catch(() => ({ rows: [] }));
  fijarCorrecciones(rows);
  return rows.length;
}

export async function resultados() {
  const d = await db();
  const { rows } = await d.q(`SELECT nombre, letra, huella, estado, perfil, problemas, opinion, capturas, url, (correccion IS NOT NULL AND correccion <> '') AS con_correccion, intentos, rondas, error, ms, probado, esqueleto, parecida FROM prueba_plantillas`).catch(() => ({ rows: [] }));
  const por = new Map(rows.map((r) => [r.nombre, r]));
  return OPCIONES.map((o) => {
    const r = por.get(o.nombre);
    const vigente = r && r.huella === huella(o.nombre);
    return { nombre: o.nombre, letra: o.letra, titulo: o.titulo, plantilla: !!o.modelo, estado: SIN_PRUEBA.has(o.nombre) ? 'no_aplica' : !r ? 'pendiente' : vigente ? r.estado : 'cambio', ...(r ? { problemas: r.problemas, opinion: r.opinion, capturas: r.capturas, url: r.url, con_correccion: r.con_correccion, intentos: r.intentos, rondas: r.rondas, error: r.error, perfil: r.perfil, probado: r.probado, esqueleto: r.esqueleto, parecida: r.parecida } : {}), nueva: esNueva(o.nombre) };
  });
}

/* ------------------------------ La prueba ------------------------------ */

const urlPrueba = (letra) => `${config.publicUrl}/p/${TOKEN}/${letra}`;

/**
 * Arma la página de prueba de una plantilla con el generador general. → {html, perfil, datos, fotos}
 * `nueva`: como una página recién generada, con las reglas activas. `leer(url, negocio)`: la IA vuelve a nombrar las fotos.
 */
export async function armarPrueba(op, { pedirJSON = null, fotos = null, logo = undefined, dbx = null, nueva = false, leer = null } = {}) {
  const perfil = await perfilDe(op);
  const datos = await datosDe(perfil, { db: dbx, pedirJSON });
  const { brief, textos } = briefDePrueba(perfil, datos);
  const mat = matDePrueba(perfil, datos, { fotos: fotos ?? await fotosDe(perfil, datos, { pedirJSON }), logo: logo === undefined ? await logoDe(datos) : logo });
  const { renderPropuestas } = await import('./propuestas_html.js');
  if (leer) await Promise.all(mat.fotos.map(async (f) => { f.nombre = (await leer(f.url, datos.nombre).catch(() => null))?.nombre || f.nombre; }));
  const r = await renderPropuestas(brief, mat, textos, { solo: op.letra, ...(nueva ? { desdeCero: true } : {}) });
  const pg = r.paginas.find((p) => p.letra === op.letra);
  if (!pg) throw new Error(`el generador no armó la ${op.letra} con un negocio de ${perfil.arquetipo}`);
  return { html: pg.html, perfil, datos, fotos: mat.fotos };
}

// La página de prueba lleva fotos de un banco de imágenes, un logo y textos inventados: la revisión con IA juzga el diseño
// de la plantilla, no ese material (13-dic-2026: A, B, C y D fallaban por una figura caricaturesca, un letrero
// ajeno al giro o un logo de iniciales en las fotos de prueba).
export const NOTA_PRUEBA = 'Esta es una página de PRUEBA de la plantilla, armada con material de prueba: las fotos salen de un banco de imágenes genérico, el logo es de prueba y los textos son inventados. NO juzgues el contenido de las fotos: qué muestran, si corresponden al giro, si parecen ilustración, collage, caricatura o tienen letreros o texto dibujado, ni si combinan entre sí; nada de eso es falla de la plantilla. Tampoco juzgues el diseño del logo ni la redacción. Juzga solo cómo la plantilla acomoda ese material: lo demás de la lista (jerarquía, aire, tamaños, uso del ancho en celular, bloques vacíos, tipografía, barra).';

const CSS_AGENTE = /<style data-correccion="agente">\n?([\s\S]*?)\n?<\/style>/;

/** Prueba una plantilla de principio a fin y guarda el resultado. */
export async function probar(op, { rondas = 3 } = {}) {
  const t0 = Date.now();
  const d = await db();
  const { DIR_PROPUESTAS } = await import('./propuestas_html.js');
  const { revisarOpciones, corregirUna } = await import('./revision_visual.js');
  const { pedirJSON } = await import('../entrevista/claude.js');
  const archivo = path.join(DIR_PROPUESTAS, TOKEN, `${op.letra}.html`);
  const url = urlPrueba(op.letra);
  const previa = (await d.q(`SELECT correccion, intentos FROM prueba_plantillas WHERE nombre=$1`, [op.nombre])).rows[0] || {};
  const guardar = (x) => d.q(`INSERT INTO prueba_plantillas (nombre, letra, huella, estado, perfil, problemas, opinion, capturas, url, correccion, intentos, rondas, error, ms, probado)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now())
      ON CONFLICT (nombre) DO UPDATE SET letra=$2, huella=$3, estado=$4, perfil=$5, problemas=$6, opinion=$7, capturas=$8, url=$9, correccion=$10, intentos=$11, rondas=$12, error=$13, ms=$14, probado=now()`,
  [op.nombre, op.letra, huella(op.nombre), x.estado, JSON.stringify(x.perfil || null), JSON.stringify(x.problemas || []), JSON.stringify(x.opinion || []), JSON.stringify(x.capturas || []), url, x.correccion ?? previa.correccion ?? null, (previa.intentos || 0) + 1, JSON.stringify(x.rondas || []), x.error || null, Date.now() - t0]);
  await d.q(`INSERT INTO prueba_plantillas (nombre, letra, estado) VALUES ($1,$2,'probando') ON CONFLICT (nombre) DO UPDATE SET estado='probando'`, [op.nombre, op.letra]);
  let armado;
  try { armado = await armarPrueba(op, { pedirJSON, dbx: d }); } catch (err) {
    await guardar({ estado: 'error', error: `no se pudo armar: ${err.message}`.slice(0, 600) });
    return { nombre: op.nombre, letra: op.letra, estado: 'error', error: err.message };
  }
  const { perfil } = armado;
  await fs.mkdir(path.dirname(archivo), { recursive: true });
  let crudo = sinCorreccionPlantilla(armado.html);
  const historial = [];
  const revisar = async (paso) => {
    const [v] = await revisarOpciones([{ letra: op.letra, nombre: op.nombre, url, archivo }], { nota: NOTA_PRUEBA });
    historial.push({ paso, ok: v.ok, problemas: v.problemas || [] });
    return v;
  };
  // 1) La plantilla tal cual. Si la revisión marca franjas en una foto de prueba, la foto se descarta y se vuelve a armar.
  await fs.writeFile(archivo, crudo);
  let v = await revisar('tal cual');
  for (let k = 0; k < 2 && !v.ok; k++) {
    const malas = [...new Set((v.problemas || []).map((p) => (FRANJA.exec(p) || [])[1]).filter(Boolean))];
    if (!malas.length || !(await descartarFotos(perfil, malas))) break;
    try { armado = await armarPrueba(op, { pedirJSON, dbx: d }); } catch { break; }
    crudo = sinCorreccionPlantilla(armado.html);
    await fs.writeFile(archivo, crudo);
    v = await revisar(`tal cual, sin la foto de prueba con franjas (${malas.join(', ')})`);
  }
  let correccion = null;
  // 2) Con la corrección que ya tenía (si sigue sirviendo, se queda).
  if (!v.ok && !v.error && previa.correccion) {
    await fs.writeFile(archivo, conCorreccionPlantilla(crudo, op.nombre, previa.correccion));
    const v2 = await revisar('con su corrección guardada');
    if (v2.ok) { v = v2; correccion = previa.correccion; }
  }
  // 3) Rondas de corrección automática sobre la página tal cual; cada ronda parte de la anterior si mejoró algo.
  for (let k = 0; !v.ok && !v.error && !v.sin_capturas && k < rondas; k++) {
    await fs.writeFile(archivo, crudo);
    const caps = (v.capturas || []).map((u, i) => ({ url: u, vista: ['celular', 'computadora', 'galería'][i] || 'captura' }));
    const r = await corregirUna({ letra: op.letra, nombre: op.nombre, url, archivo }, v.problemas || [], caps);
    if (!r) { historial.push({ paso: `corrección ${k + 1}`, ok: false, problemas: ['la corrección automática no propuso cambios'] }); break; }
    const v3 = await revisar(`corrección ${k + 1}`);
    if (v3.ok) { v = v3; correccion = (CSS_AGENTE.exec(await fs.readFile(archivo, 'utf8')) || [])[1] || null; break; }
    v = v3;
  }
  // La página de prueba queda como la verán los clientes: la plantilla con su corrección (si la necesitó).
  const finalHtml = conCorreccionPlantilla(crudo, op.nombre, v.ok ? correccion : (previa.correccion || ''));
  await fs.writeFile(archivo, finalHtml);
  let estado = v.error ? 'error' : v.sin_capturas ? 'sin_capturas' : v.ok ? 'pasa' : 'falla';
  // Estructura propia (Sebastián, 13-dic-2026): se mide el esqueleto de toda plantilla (sirve de referencia) y a las
  // NUEVAS se les exige no repetir el de otra (esqueleto.js). Una estructura no se arregla con estilos: se rehace en su carpeta.
  let parecida = null, esq = null;
  const h = huellaEsqueleto(op.nombre);
  if (estado === 'pasa' || estado === 'falla') {
    const ya = (await d.q(`SELECT esqueleto, esqueleto_huella FROM prueba_plantillas WHERE nombre=$1`, [op.nombre])).rows[0];
    esq = ya?.esqueleto && ya.esqueleto_huella === h ? ya.esqueleto : await esqueletoDe(url, { pedirJSON }).catch(() => null);
    if (esq) {
      const otras = (await d.q(`SELECT nombre, esqueleto FROM prueba_plantillas WHERE nombre <> $1 AND esqueleto IS NOT NULL`, [op.nombre])).rows;
      parecida = masParecida(esq, otras);
      if (parecida) parecida.letra = porNombre(parecida.nombre)?.letra || '';
      if (esNueva(op.nombre) && estado === 'pasa' && parecida && parecida.parecido >= UMBRAL) {
        estado = 'repite_estructura';
        v.problemas = [`repite la estructura de la ${parecida.letra} ${parecida.nombre} (${Math.round(parecida.parecido * 100)}% de parecido): cambia la portada, el orden de las secciones o la forma de acomodar el contenido`, ...(v.problemas || [])];
      }
    } else if (esNueva(op.nombre) && estado === 'pasa') {
      estado = 'sin_capturas';
      v.problemas = ['no se pudo medir su estructura (capturas por tramos)', ...(v.problemas || [])];
    }
  }
  // Si pasó tal cual, ya no necesita corrección; si pasó corregida, esa es su corrección; si no pasó, conserva la anterior.
  const nuevaCorreccion = v.ok ? (correccion || '') : (previa.correccion ?? null);
  await guardar({ estado, perfil: { ...perfil, negocio: armado.datos?.nombre }, problemas: v.problemas || [], opinion: v.opinion || [], capturas: v.capturas || [], correccion: nuevaCorreccion, rondas: historial, error: v.error ? (v.problemas || []).join('; ') : null });
  if (esq) await d.q(`UPDATE prueba_plantillas SET esqueleto=$2, esqueleto_huella=$3, parecida=$4 WHERE nombre=$1`, [op.nombre, JSON.stringify(esq), h, parecida ? JSON.stringify(parecida) : null]);
  await cargarCorrecciones();
  return { nombre: op.nombre, letra: op.letra, estado, problemas: v.problemas || [], corregida: !!correccion };
}

/* ------------------------------ Corrida automática ------------------------------ */

let corriendo = false;
const cola = [];
export const enCola = () => ({ corriendo, pendientes: cola.map((o) => o.letra) });

/** Plantillas que hay que probar: nuevas, cambiadas o nunca probadas. Primero las que aún no están en ninguna lista. */
export async function porProbar({ todas = false } = {}) {
  const d = await db();
  const { rows } = await d.q(`SELECT nombre, huella, estado, (esqueleto IS NULL) AS sin_esqueleto, ((estado IN ('falla','repite_estructura') AND probado < $1) OR (estado = 'repite_estructura' AND esqueleto_huella IS DISTINCT FROM huella || $2)) AS reprobar FROM prueba_plantillas`, [REPROBAR_FALLAS_DESDE, `:e${VERSION_ESQUELETO}`]).catch(() => ({ rows: [] }));
  const por = new Map(rows.map((r) => [r.nombre, r]));
  const { GIROS } = await import('./giros/index.js');
  const enLista = new Set(Object.values(GIROS).flatMap((g) => Object.values(g.variantes).flatMap((v) => v.lista || [])));
  const ops = OPCIONES.filter((o) => !SIN_PRUEBA.has(o.nombre) && (todas || por.get(o.nombre)?.huella !== huella(o.nombre) || ['probando', 'error', 'sin_capturas'].includes(por.get(o.nombre)?.estado) || (['pasa', 'falla'].includes(por.get(o.nombre)?.estado) && por.get(o.nombre)?.sin_esqueleto) || por.get(o.nombre)?.reprobar));
  return [...ops.filter((o) => !enLista.has(o.letra)), ...ops.filter((o) => enLista.has(o.letra))];
}

export function encolar(ops) {
  for (const o of ops) if (!cola.some((x) => x.nombre === o.nombre)) cola.push(o);
  if (!corriendo) correr().catch((err) => { corriendo = false; console.error('[prueba plantillas]', err); });
}

async function correr(paralelo = 2) {
  corriendo = true;
  const trabajador = async () => {
    for (let o = cola.shift(); o; o = cola.shift()) {
      try { const r = await probar(o); console.log(`[prueba plantillas] ${r.letra} ${r.nombre}: ${r.estado}${r.corregida ? ' (corregida)' : ''}${r.estado !== 'pasa' && r.problemas?.length ? ' — ' + r.problemas.slice(0, 6).join(' | ').slice(0, 900) : ''}${r.error ? ' — ' + String(r.error).slice(0, 300) : ''}`); } catch (err) { console.error('[prueba plantillas]', o.letra, err.message); }
    }
  };
  await Promise.all(Array.from({ length: paralelo }, trabajador));
  corriendo = false;
}

/** Al arrancar: carga las correcciones y prueba lo nuevo o cambiado. */
export async function iniciar() {
  await migrar();
  await cargarCorrecciones();
  if (!activa() || !config.renderUrl) { console.log('[prueba plantillas] apagada o sin servicio de capturas'); return; }
  const ops = await porProbar();
  if (ops.length) { console.log(`[prueba plantillas] por probar: ${ops.map((o) => o.letra).join(', ')}`); encolar(ops); }
}

/* ------------------------------ Página de resultados ------------------------------ */

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ETIQUETA = { pasa: ['Pasa · lista para aprobar', '#1B7F4B'], falla: ['No pasa', '#B3261E'], error: ['Error al armar', '#B3261E'], sin_capturas: ['Sin capturas', '#8A6D00'], probando: ['Probando…', '#3558A8'], pendiente: ['Por probar', '#666'], cambio: ['Cambió, por probar', '#666'], no_aplica: ['No aplica (página de referencia del cliente)', '#666'], repite_estructura: ['Repite la estructura de otra', '#B3261E'] };

export function paginaResultados(lista, cola) {
  const cuenta = (e) => lista.filter((x) => x.estado === e).length;
  const filas = lista.map((x) => {
    const [t, color] = ETIQUETA[x.estado] || [x.estado, '#666'];
    const motivos = (x.estado === 'pasa' ? [] : [...(x.problemas || []), ...(x.error ? [x.error] : [])]).slice(0, 6);
    return `<tr><td><b>${esc(x.letra)}</b></td><td>${esc(x.titulo)}${x.plantilla ? '' : ' <small>(propia)</small>'}<br><small>${esc(x.perfil?.negocio || '')} ${x.perfil?.arquetipo ? `· ${esc(x.perfil.arquetipo)}` : ''}</small></td>
<td><span style="color:${color};font-weight:600">${esc(t)}</span>${x.con_correccion ? '<br><small>con corrección de estilos</small>' : ''}${x.intentos ? `<br><small>${x.intentos} prueba(s)</small>` : ''}${x.parecida ? `<br><small>más parecida: ${esc(x.parecida.letra)} (${Math.round(x.parecida.parecido * 100)}%)${x.nueva ? '' : ', existía antes del 13-dic'}</small>` : ''}</td>
<td>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">Ver demo</a>` : ''}${(x.capturas || []).map((u, k) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">${['celular', 'computadora', 'galería'][k] || 'captura'}</a>`).join('')}</td>
<td><small>${motivos.map(esc).join('<br>')}</small></td></tr>`;
  }).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Prueba de plantillas</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:0;padding:20px;color:#1d1d1f}h1{font-size:22px;margin:0 0 6px}table{border-collapse:collapse;width:100%;margin-top:14px}td{border-top:1px solid #e3e3e3;padding:8px 6px;vertical-align:top}small{color:#666}a{color:#3558A8}.r{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px}</style></head><body>
<h1>Prueba de plantillas</h1><p>Cada plantilla se arma con datos de un negocio de su giro y pasa la misma revisión visual que las propuestas (celular y computadora). Solo las que pasan quedan listas para tu aprobación.</p>
<div class="r"><b>${cuenta('pasa')} pasan</b><span>${cuenta('falla') + cuenta('error') + cuenta('repite_estructura')} no pasan</span><span>${cuenta('probando') + cuenta('pendiente') + cuenta('cambio') + cuenta('sin_capturas')} por probar</span>${cola?.corriendo ? `<span>Probando ahora (${cola.pendientes.length} en fila)</span>` : ''}</div>
<table>${filas}</table></body></html>`;
}

/** Rutas: página y JSON de resultados (públicos, sin datos de nadie) y volver a probar (con la llave del servicio). */
export function rutas(app) {
  const llave = (c) => {
    const a = Buffer.from(String(c.req.header('x-api-key') || '')), b = Buffer.from(String(config.entrevistaApiKey || ''));
    return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  app.get('/plantillas/prueba', async (c) => c.html(paginaResultados(await resultados(), enCola()), 200, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }));
  app.get('/plantillas/prueba.json', async (c) => c.json({ ...enCola(), resultados: await resultados() }));
  // {letras:["BA","CC"]} o {todas:true}: vuelve a probar (por ejemplo, después de corregir una plantilla a mano).
  app.post('/plantillas/prueba', async (c) => {
    if (!llave(c)) return c.json({ error: 'no' }, 401);
    const b = await c.req.json().catch(() => ({}));
    const ops = b.todas ? await porProbar({ todas: true }) : (b.letras || []).map((l) => porLetra(l) || porNombre(String(l).toLowerCase())).filter((o) => o && !SIN_PRUEBA.has(o.nombre));
    if (!config.renderUrl) return c.json({ error: 'sin servicio de capturas' }, 503);
    encolar(ops);
    return c.json({ ok: true, ...enCola() });
  });
}
