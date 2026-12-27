// Revisión visual automática de propuestas antes de mandarlas al cliente (7-nov-2026).
// Toma capturas de cada opción (computadora arriba, celular arriba, galería en computadora) y de la página de
// referencia, y una IA las revisa contra las reglas de calidad de Sebastián. Solo pasan las que cumplen.

import { config } from '../config.js';
import { pedirJSON } from '../entrevista/claude.js';
import { OPCIONES, porLetra } from './opciones/registro.js';
import { reLigaPropuesta } from './opciones/letras.js';
import { revisionesDe, textoRevisiones, ESQUEMA_REVISIONES, motivosDe } from './reglas_activas.js';

// Para medir y capturar: sin la etiqueta ni el botón flotante, y con las animaciones de entrada ya terminadas
// (12-nov-2026: se medía a media animación y salían falsos "título desalineado" y "desborde horizontal", y capturas en blanco).
// El crédito de las imágenes ilustrativas (12px, al pie) no se mide: hacía que TODAS las opciones salieran con
// "texto chico" y se retuvieran (24-nov-2026, Intiviso Lab).
export const CSS_REVISION = '.etq,.wa,.credito-ilus{display:none!important}*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important}'
  // Lo que aparece al bajar (IntersectionObserver) se muestra ya: en la captura de una sección más alta que la pantalla las
  // tarjetas de abajo salían en blanco y la IA las marcaba como "bloque vacío" (13-dic-2026, prueba de plantillas C).
  + '.rv .ri{opacity:1!important;translate:none!important}.ln>span{transform:none!important}html.tit .sec h2{opacity:1!important;transform:none!important}.fx-foco .rvf{opacity:1!important;transform:none!important}'
  // Cada opción declara en su carpeta (opcion.js, cssRevision) cómo se mide quieta y completa.
  + OPCIONES.map((o) => o.cssRevision || '').join('');

/* Texto de relleno o datos vacíos visibles (12-dic-2026, revisión automática de propuestas). Es algo roto, no una regla de
 * gusto: cuenta para todas las opciones, plantillas incluidas. */
export function textoVisible(html) {
  return String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}
const RELLENOS = [
  [/lorem ipsum|dolor sit amet/i, 'texto "lorem ipsum" de relleno'],
  [/\bundefined\b/, 'la palabra "undefined" (dato vacío)'],
  [/\bnull\b/, 'la palabra "null" (dato vacío)'],
  [/\bNaN\b/, '"NaN" (número vacío)'],
  [/\[object Object\]/, '"[object Object]" (dato mal armado)'],
  [/\{\{|\}\}|\$\{/, 'una variable de plantilla sin llenar ({{…}})'],
  [/\bXXX+\b|\bxxx+\b/, '"XXX" de relleno'],
  [/nombre del negocio|tu negocio aquí|texto de ejemplo|placeholder|aquí va (el|la|tu)/i, 'texto de ejemplo de la plantilla'],
];
// "Ejemplo ilustrativo: aquí va la descripción…" (ilustrativas.js) es el ejemplo honesto que el generador pone a propósito
// cuando falta el dato: no es relleno roto (regla de Sebastián: los datos que faltan no hacen fallar).
export function buscarRelleno(html) {
  const t = textoVisible(html).replace(/Ejemplo ilustrativo:[^.]*\.?/gi, ' ').replace(/Aquí va una foto de tu [a-záéíóúñ]+( terminado)?/gi, ' ');
  const motivos = RELLENOS.filter(([re]) => re.test(t)).map(([, m]) => `se ve ${m}`);
  if (/<img\b[^>]*\ssrc=(""|''|"#"|"undefined"|"null")/i.test(String(html || ''))) motivos.push('hay una imagen sin archivo');
  return motivos;
}

// Con `tramos`, la página completa partida en ese número de capturas: regresa la lista de ligas.
export async function captura(url, { ancho = 1366, selector = null, css = '', tramos = null } = {}) {
  if (!config.renderUrl || !url) return null;
  const r = await fetch(`${config.renderUrl}/v1/captura`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url, ancho, css: CSS_REVISION + (css || ''), ...(selector ? { selector } : {}), ...(tramos ? { tramos } : {}) }), signal: AbortSignal.timeout(tramos ? 120000 : 90000),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json().catch(() => ({}));
  return tramos ? (j.urls || (j.url ? [j.url] : [])) : j.url;
}

/** Comprobaciones objetivas con código (servicio render): fotos deformadas/rotas/repetidas, desbordes, encimados, letras. */
export async function objetivas(url) {
  if (!config.renderUrl || !url) return null;
  const r = await fetch(`${config.renderUrl}/v1/revisar`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url, css: CSS_REVISION }), signal: AbortSignal.timeout(120000),
  }).catch(() => null);
  if (!r?.ok) return null;
  const d = await r.json();
  const problemas = [...(d.computadora?.problemas || []).map((p) => `computadora: ${p}`), ...(d.celular?.problemas || []).map((p) => `celular: ${p}`)];
  if (d.computadora?.logo === false) problemas.push('el logo no cargó');
  return { problemas, fuentes: d.computadora?.fuentes || null };
}

async function capturasOpcion(o) {
  const [pc, cel, galeria] = await Promise.all([
    captura(o.url, { ancho: 1366 }),
    captura(o.url, { ancho: 390 }),
    captura(o.url, { ancho: 1366, selector: '#trabajo .galeria, #galeria .galeria, .galeria, #propiedades' }),
  ]);
  return [{ vista: 'celular (primera pantalla)', url: cel }, { vista: 'computadora (primera pantalla)', url: pc }, { vista: 'galería de trabajos en computadora', url: galeria }];
}

// Lo objetivo (deformadas, repetidas, desbordes, encimados, letras que no cargan) ya lo revisa el código; la IA solo juzga lo visual.
// Lo objetivo (deformadas, repetidas, desbordes, encimados, letras, CONTRASTE medido en píxeles) ya lo revisa el código;
// la IA solo juzga lo que no se puede medir.
const REGLAS = `Ya se comprobó con código (midiendo píxeles) que no hay fotos deformadas, rotas, repetidas o con franjas negras, ni desbordes, ni textos encimados, ni bloques fuera de la columna, ni textos por debajo del 86% del cuerpo, y que el contraste del texto es suficiente: NO evalúes nada de eso ni lo menciones.
Juzga solo:
- Profesionalismo: se ve como una página de calidad, con jerarquía clara, aire y fotos protagonistas (no una presentación de puro texto).
- Que el recorte de la foto principal no corte una cara o una cabeza (un recorte normal de fondo está bien).
- Que la tipografía y los colores combinen entre sí (la paleta ya sale de los colores del logo por código: no la juzgues por su origen).
- NO es error que las fotos del slider de portada se repitan en la sección de trabajo (es una decisión del dueño); sí lo es que se repitan en otra parte.
- Que el logo no se vea cortado (letras o lema recortados) ni repetido en la misma pantalla.
- CELULAR PRIMERO: el celular es la pantalla donde casi todos los clientes van a ver la página; júzgala primero y con más peso que la de computadora. En la captura de celular es falla clara: texto o botones que usan solo una parte del ancho y dejan un hueco en blanco al lado, una foto chica arrinconada a un lado o empujada abajo del texto, botones pegados, encimados o en escalera, una portada donde el producto o la foto principal casi no se ve.
- Barra de navegación (arriba): solo lleva el logo y el menú. Si en la barra se ve una foto (un platillo, un producto, una persona, un local) o un recorte con varias cosas juntas (logo más foto más texto suelto), pon barra_con_foto=true.
- Letra legible: ningún texto se ve tan chico que cueste leerlo en celular (pies, etiquetas y aviso legal incluidos).
- Iconos de redes: van todos en un solo renglón; si en la captura se parten en dos renglones, es falla. Si el negocio no tiene redes, no es falla.
- Proporción: que el tamaño de los textos se vea proporcionado al ancho de la página (ni titulares diminutos en una pantalla ancha ni descripciones apenas legibles).
- Primera pantalla (sin bajar, en celular y en computadora): se ve el nombre del negocio y a qué se dedica. El botón flotante de WhatsApp está oculto a propósito en estas capturas: su ausencia no es falla.
- Tipografía: máximo dos familias de letra en toda la página.
- Bloques vacíos: una tarjeta, sección o recuadro que se ve vacío o con un hueco donde debía ir algo es falla clara. También una cuadrícula de tarjetas (platillos, servicios, propiedades) cuya última fila deja un espacio en blanco grande donde cabría otra tarjeta.
- Las tarjetas de ejemplo con foto en espejo y desenfocada, "Nombre de tu …" y "Aquí va la descripción de …" se ponen a propósito para completar una cuadrícula: no son falla.
- Lo marcado "Ejemplo ilustrativo" o "Imagen ilustrativa" es un ejemplo puesto a propósito porque falta el dato: no es falla.
- LOS DATOS QUE FALTAN NO SON FALLA: muchas veces no tenemos horario, dirección, mapa, reseñas, menú o redes del negocio. Que una sección o un dato no aparezca nunca es motivo para que no pase; solo cuenta lo que la página SÍ muestra y se ve mal.
Pon profesional=false solo por una falla clara y visible de esta lista. Califica aparte el parecido con la referencia.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    profesional: { type: 'boolean', description: 'false SOLO si hay una falla clara de calidad de la lista (se ve amateur, rota, sin jerarquía, foto principal que corta una cara). El gusto o el parecido con la referencia NO cuentan aquí.' },
    parecido: { type: 'integer', minimum: 0, maximum: 5, description: '0 si no hay referencia; 1–5 qué tanto se parece al ESTILO de la referencia (no a su contenido).' },
    problemas: { type: 'array', items: { type: 'string' }, description: 'Observaciones concretas y dónde.' },
    barra_con_foto: { type: 'boolean', description: 'true si en la barra de navegación aparece una foto o un recorte que no es solo el logo.' },
  },
  required: ['profesional', 'problemas'],
};

async function revisarUna(o, caps, { refCaptura, pedido, fuentes, nota, revs = [] }) {
  if (!caps.some((c) => c.url)) return { ok: true, problemas: [], sin_capturas: true };
  const contenido = [{ type: 'text', text: `Opción ${o.letra} (“${o.nombre}”) de la página web de un cliente.${fuentes?.titulos ? `\nLetras usadas (dato real, no lo adivines): títulos ${fuentes.titulos}, texto ${fuentes.cuerpo}.` : ''}${pedido ? `\nLO QUE PIDIÓ EL CLIENTE: ${pedido.slice(0, 800)}` : ''}\n${REGLAS}${textoRevisiones(revs)}${nota ? `\n${nota}` : ''}` }];
  if (refCaptura) contenido.push({ type: 'text', text: 'PÁGINA DE REFERENCIA que le gusta al cliente (compara el ESTILO: letra, colores, aire, protagonismo de fotos; no el contenido):' }, { type: 'image', source: { type: 'url', url: refCaptura } });
  for (const c of caps) {
    contenido.push({ type: 'text', text: `OPCIÓN ${o.letra} · ${c.vista}${c.url ? '' : ': no se pudo capturar'}` });
    if (c.url) contenido.push({ type: 'image', source: { type: 'url', url: c.url } });
  }
  try {
    const r = await pedirJSON({
      system: 'Eres directora de arte y revisas propuestas de páginas web antes de enseñárselas a un cliente. Eres estricta: si algo se ve mal, no pasa. No inventes problemas que no se ven en las capturas.',
      contenido, schema: revs.length ? { ...ESQUEMA, properties: { ...ESQUEMA.properties, reglas_incumplidas: ESQUEMA_REVISIONES } } : ESQUEMA, model: config.anthropicModel, max_tokens: 900, timeoutMs: 180000,
    });
    return { ok: r.data.profesional !== false, parecido: r.data.parecido ?? null, problemas: r.data.problemas || [], barra_con_foto: r.data.barra_con_foto === true, ...(revs.length ? { reglas_incumplidas: motivosDe(revs, r.data.reglas_incumplidas) } : {}) };
  } catch (err) {
    return { ok: false, problemas: [`no se pudo revisar: ${err.message}`], error: true };
  }
}

// Las opciones hechas a partir de un sitio modelo externo (opcion.modelo en su opcion.js) son plantillas: las reglas
// duras y de diseño no les aplican (decisión de Sebastián, 24-nov-2026); se respeta el diseño del modelo. Solo las
// detienen las fallas técnicas, que no son reglas sino algo roto: fotos que no cargan o deformadas, la página que se
// sale de la pantalla, botones cortados, fotos con franjas negras y letras que no cargan.
// 7-dic-2026 (caso La Tranquera): botones encimados, texto a media columna en celular y fotos en la barra de
// navegación también son fallas que ninguna opción puede llevar, plantillas incluidas (candado de calidad del 5-dic-2026).
export const FALLAS_TECNICAS = /^((computadora|celular): )?(foto rota|foto deformada|desborde horizontal|botón cortado|teléfono cortado|portada en celular|primera pantalla en celular con una franja vacía|foto con franjas negras|la letra .* no cargó|botones encimados|en celular el texto de la sección|la barra de navegación|texto cortado|título desproporcionado|el logo( de la barra)? (trae \d+ piezas|se ve diminuto)|iconos de redes en dos renglones|letra ilegible|cuadrícula incompleta|texto encimado sobre la foto de ejemplo)/;
export const BARRA_CON_FOTO = 'la barra de navegación muestra una foto o un recorte que no es solo el logo';
export const esPlantilla = (letra) => !!porLetra(letra)?.modelo;
export const fallasQueAplican = (letra, problemas) => (esPlantilla(letra) ? (problemas || []).filter((p) => FALLAS_TECNICAS.test(p)) : problemas);

/**
 * Revisa todas las opciones. Devuelve [{letra, ok, parecido, problemas, capturas}].
 * Con referencia, una opción con parecido < 3 no pasa.
 */
export async function revisarOpciones(opciones, { referencia = null, pedido = '', nota = '', revs = null } = {}) {
  const refCaptura = referencia ? await captura(referencia, { ancho: 1366 }) : null;
  const out = [];
  // De 2 en 2 para no saturar el servicio de capturas.
  for (let i = 0; i < opciones.length; i += 2) {
    const lote = await Promise.all(opciones.slice(i, i + 2).map(async (o) => {
      const [caps, obj0, html] = await Promise.all([capturasOpcion(o), objetivas(o.url), leerHTML(o)]);
      const plantilla = esPlantilla(o.letra);
      const obj = obj0 && { ...obj0, problemas: fallasQueAplican(o.letra, obj0.problemas), omitidas: plantilla ? (obj0.problemas || []).filter((p) => !FALLAS_TECNICAS.test(p)) : [] };
      const v = await revisarUna(o, caps, { refCaptura, pedido, nota, fuentes: obj?.fuentes, revs: revs || revisionesDe(html) });
      // Plantilla: la opinión de la IA (que revisa con las reglas del proyecto) no la detiene ni la manda a corregir.
      if (plantilla && v.ok === false && !v.error) { v.ok = true; v.opinion = v.problemas; v.problemas = []; }
      // Una regla que Sebastián mandó al generador cuenta para todas: se manda corregir (no es un defecto medible, así que por
      // sí sola no deja al negocio sin esa propuesta).
      if (v.reglas_incumplidas?.length) { v.ok = false; v.problemas = [...v.reglas_incumplidas, ...v.problemas]; }
      // La foto en la barra la ve la IA (no se puede medir) y cuenta para todas las opciones, plantillas incluidas.
      if (v.barra_con_foto) { v.ok = false; v.problemas = [BARRA_CON_FOTO, ...v.problemas]; }
      if (v.ok && refCaptura && v.parecido != null && v.parecido < 3) { v.ok = false; v.problemas = [...v.problemas, `poco parecida a la referencia (${v.parecido}/5)`]; }
      // Lo objetivo manda: cualquier falla medida con código hace que no pase (en plantillas, solo las técnicas).
      if (obj?.problemas?.length) { v.ok = false; v.problemas = [...obj.problemas, ...v.problemas]; }
      // Texto de relleno o datos vacíos visibles (12-dic-2026): algo roto, cuenta para todas las opciones.
      const relleno = buscarRelleno(html);
      if (relleno.length) { v.ok = false; v.problemas = [...relleno, ...v.problemas]; }
      return { letra: o.letra, ...v, objetivas: obj ? obj.problemas : null, omitidas: obj?.omitidas || [], plantilla, capturas: caps.map((c) => c.url).filter(Boolean) };
    }));
    out.push(...lote);
  }
  return out;
}

/* ======================= Agente de revisión y corrección (10-nov-2026) =======================
 * Antes de mandar las propuestas: revisa cada opción (código + IA), y a las que fallan les aplica una corrección de
 * estilos hecha por una IA "directora de arte" siguiendo las reglas de diseño vigentes del proyecto; vuelve a revisar.
 * Nunca toca textos del cliente ni quita o cambia fotos/logo (regla dura): solo CSS que se agrega al final de la página.
 * Solo se mandan las opciones que pasan. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { DIR_PROPUESTAS } from './propuestas_html.js';

const REGLAS_DISENO = `Reglas de diseño vigentes (bibliografía de tipografía y color 2026 del proyecto):
- Columna única alineada: logo, titulares, fotos y secciones empiezan en el mismo borde izquierdo de la columna (max 1140 px).
- Escala tipográfica fluida: titular de portada de exhibición (≈ 1/14 del ancho de la columna en computadora, 56–90 px); cuerpo 16–19 px; ningún texto de lectura por debajo del 90% del cuerpo; títulos de tarjeta un paso arriba del cuerpo.
- Aire: ningún texto ni botón pegado al borde de su sección (mínimo 40 px en computadora); ritmo vertical constante.
- Fotos enteras y proporcionadas (sin deformar ni recortar caras); filas de fotos a la misma altura llenando la columna, sin huecos grandes.
- Colores 60-30-10 tomados de la paleta del logo: neutro claro derivado del logo, color protagonista del logo, acento del logo; contraste AA.
- El logo se ve completo y una sola vez por pantalla.
- Primera pantalla: el nombre del negocio y a qué se dedica se ven sin bajar; máximo dos familias de letra en la página.
- Lo que falta (horario, dirección, mapa, reseñas) no se rellena ni se inventa: solo se corrige lo que se ve.`;

const ESQUEMA_CORRECCION = {
  type: 'object',
  properties: {
    css: { type: 'string', description: 'CSS que corrige los problemas. Solo estilos; sin @import, sin url() externas, sin ocultar fotos, logo ni textos del cliente.' },
    explicacion: { type: 'string' },
  },
  required: ['css'],
};

const RE_LIGA_PROPUESTA = reLigaPropuesta({ captura: true, token: '[A-Za-z0-9]{8,40}' });
const archivoDe = (url) => { const m = String(url || '').match(RE_LIGA_PROPUESTA); return m ? path.join(DIR_PROPUESTAS, m[1], `${m[2]}.html`) : null; };

// La corrección nunca escribe texto: un "content" con letras o attr() pinta texto que no está en la página
// (16-dic-2026, Bistró de Mare Que Burger: el correo salió dos veces porque la corrección lo agregó con ::after).
export const TEXTO_GENERADO = /^\s*content\s*:\s*(?!(?:""|''|none|normal)\s*(?:!important\s*)?$)/i;
export const sinTextoGenerado = (css) => String(css || '').replace(/([^{}]*)\{([^{}]*)\}/g, (m, sel, decl) => {
  if (!/content\s*:/i.test(decl)) return m;
  const keep = decl.split(';').map((d) => d.trim()).filter((d) => d && !TEXTO_GENERADO.test(d));
  return keep.length ? `${sel}{${keep.join(';')}}` : '';
}).replace(/@media[^{]*\{\s*\}/g, '');

// CSS seguro: fuera @import/url()/expression y cualquier regla que oculte imágenes, el logo o textos.
export function cssSeguro(css) {
  let c = String(css || '').slice(0, 6000).replace(/<\/?style[^>]*>/gi, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;?/gi, '').replace(/url\([^)]*\)/gi, 'none').replace(/expression\(/gi, '');
  c = c.replace(/[^{}]*\{[^{}]*(display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(\.0+)?\s*[;}!])[^{}]*\}/gi, '');
  // Nada global (10-nov-2026: una corrección puso max-width al body y cambió la paleta por colores inventados):
  // fuera reglas sobre html/body/:root/* solos y cualquier declaración de color, fondo, tipo de letra o variables.
  const PROHIBIDAS = /^\s*(--[\w-]+|color|background(-color|-image)?|font-family|font-weight|max-width|width|margin(-left|-right)?|padding(-left|-right)?|border-radius|filter|transform)\s*:/i;
  const global = (sel) => sel.split(',').some((x) => /^\s*(html|body|:root|\*|header|main|footer|section|div|p|a|img|figure)\s*$/i.test(x));
  c = c.replace(/([^{}@]+)\{([^{}]*)\}/g, (m, sel, decl) => {
    if (global(sel)) return '';
    const keep = decl.split(';').map((d) => d.trim()).filter((d) => d && !PROHIBIDAS.test(d) && !TEXTO_GENERADO.test(d));
    return keep.length ? `${sel.trim()}{${keep.join(';')}}` : '';
  });
  return c.replace(/@media[^{]*\{\s*\}/g, '').trim();
}

async function leerHTML(o) {
  const archivo = o.archivo || archivoDe(o.url);
  return archivo ? fs.readFile(archivo, 'utf8').catch(() => '') : '';
}

/** Corrige con CSS una opción (o.archivo o la liga o.url). → {archivo, original} | false. */
export async function corregirUna(o, problemas, caps) {
  const archivo = o.archivo || archivoDe(o.url);
  if (!archivo) return false;
  const html = await fs.readFile(archivo, 'utf8').catch(() => null);
  if (!html) return false;
  // Estructura (sin scripts ni estilos) para que la IA conozca clases y jerarquía.
  const estructura = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/\s(src|srcset|alt)="[^"]*"/g, '').replace(/>[^<]{60,}</g, (m) => `>${m.slice(1, 58)}…<`).slice(0, 14000);
  const estilos = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || []).join('\n').replace(/<\/?style[^>]*>/gi, '').slice(-9000);
  const contenido = [{ type: 'text', text: `${REGLAS_DISENO}\n\nOpción ${o.letra} ("${o.nombre}"). PROBLEMAS DETECTADOS (corrígelos todos):\n- ${problemas.join('\n- ')}\n\nESTRUCTURA HTML:\n${estructura}\n\nCSS ACTUAL (final):\n${estilos}` }];
  for (const c of caps || []) if (c.url) contenido.push({ type: 'text', text: c.vista }, { type: 'image', source: { type: 'url', url: c.url } });
  try {
    const r = await pedirJSON({
      system: 'Eres directora de arte y desarrolladora front-end. Corriges una página web SOLO con CSS que se agrega al final y SOLO para los problemas listados (no rediseñes ni "mejores" otra cosa). Prohibido: cambiar colores, fondos, tipos de letra o variables (la paleta sale del logo y ya es correcta), poner anchos o márgenes al body/html, cambiar textos, ocultar o quitar fotos, logo o contenido, deformar fotos. Si un problema no se arregla con un ajuste puntual, no lo toques. Un titular montado a propósito sobre una foto es parte del diseño: no lo separes moviéndolo (margin-top) ni dejes la foto sola con un hueco al lado o abajo; en celular la portada no debe quedar con espacios vacíos grandes ni con nada cortado por el borde. Usa selectores específicos (con body delante si hace falta ganar especificidad) y media queries para computadora (min-width:900px) y celular.',
      contenido, schema: ESQUEMA_CORRECCION, model: config.anthropicModel, max_tokens: 2500, timeoutMs: 180000,
    });
    const css = cssSeguro(r.data.css);
    if (!css) return false;
    const bloque = `<style data-correccion="agente">\n${css}\n</style>`;
    const nuevo = html.includes('data-correccion="agente"') ? html.replace(/<style data-correccion="agente">[\s\S]*?<\/style>/, bloque) : html.replace('</head>', `${bloque}\n</head>`);
    await fs.writeFile(archivo, nuevo, 'utf8');
    return { archivo, original: html };
  } catch (err) {
    console.error('[agente revisión] corrección', o.letra, err.message);
    return false;
  }
}

/**
 * Revisa y corrige las opciones antes de mandarlas. Devuelve {pasan:[opciones], revision:[...]}.
 * Sin servicio de capturas configurado no bloquea el envío (devuelve todas).
 */
export async function revisarYCorregir(opciones, { referencia = null, pedido = '', rondas = 2, presupuestoMs = 6 * 60000 } = {}) {
  if (!config.renderUrl) return { pasan: opciones, revision: [], sin_revision: true };
  const t0 = Date.now();
  let revision = await revisarOpciones(opciones, { referencia, pedido });
  for (let k = 0; k < rondas && Date.now() - t0 < presupuestoMs; k++) {
    const malas = revision.filter((x) => !x.ok && !x.error && !x.sin_capturas);
    if (!malas.length) break;
    const corregidas = [], respaldos = new Map();
    for (const m of malas) {
      const o = opciones.find((x) => x.letra === m.letra);
      const r = o && await corregirUna(o, m.problemas || [], (m.capturas || []).map((url, i) => ({ url, vista: ['celular', 'computadora', 'galería'][i] || 'captura' })));
      if (r) { corregidas.push(o); respaldos.set(o.letra, r); }
    }
    if (!corregidas.length) break;
    const nueva = await revisarOpciones(corregidas, { referencia, pedido });
    // Una corrección que no deja la opción aprobada se deshace: nunca se queda un cambio que no sirvió (o que empeoró).
    for (const n of nueva) if (!n.ok) { const b = respaldos.get(n.letra); if (b) await fs.writeFile(b.archivo, b.original, 'utf8').catch(() => {}); }
    revision = revision.map((x) => nueva.find((n) => n.letra === x.letra) || x);
  }
  const pasan = opciones.filter((o) => revision.find((x) => x.letra === o.letra)?.ok !== false);
  return { pasan, revision };
}

/** Quita el texto generado (content con letras) de las correcciones ya guardadas en las propuestas. → [archivos cambiados] */
export async function limpiarTextoGenerado(dir = DIR_PROPUESTAS) {
  const cambiados = [];
  const carpetas = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const c of carpetas) {
    if (!c.isDirectory()) continue;
    const archivos = await fs.readdir(path.join(dir, c.name)).catch(() => []);
    for (const a of archivos.filter((x) => x.endsWith('.html'))) {
      const ruta = path.join(dir, c.name, a);
      const html = await fs.readFile(ruta, 'utf8').catch(() => '');
      const m = html.match(/<style data-correccion="agente">([\s\S]*?)<\/style>/);
      if (!m || !/content\s*:/i.test(m[1])) continue;
      const limpio = sinTextoGenerado(m[1]);
      if (limpio === m[1]) continue;
      await fs.writeFile(ruta, html.replace(m[0], `<style data-correccion="agente">${limpio}</style>`), 'utf8');
      cambiados.push(`${c.name}/${a}`);
    }
  }
  return cambiados;
}
