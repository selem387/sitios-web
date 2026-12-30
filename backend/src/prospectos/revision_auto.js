// Revisión automática de las propuestas de un prospecto antes de escribirle (12-dic-2026, pedido de Sebastián).
// Una IA mira capturas de cada propuesta visible (celular y computadora, bajando por la página) y la juzga con reglas
// de diseño profesional. Además, con código: fallas técnicas medidas (fotos rotas o deformadas, desbordes, botones
// cortados…) y texto de relleno visible ("undefined", "lorem ipsum", "{{…}}").
//
// REGLA DURA de Sebastián: los datos que faltan NO hacen fallar una propuesta ("no vamos a tener la información completa
// en todos los casos"). Sin horario, dirección, reseñas o mapa no pasa nada; solo falla lo que la página SÍ muestra y se
// ve mal, roto o incorrecto (un bloque vacío, un relleno visible, una imagen rota).
//
// Veredicto por prospecto: "aprobada" si pasan al menos PROSPECCION_AUTO_MIN_OPCIONES propuestas (4: regla de Sebastián,
// 13-dic-2026, "cada negocio debe recibir por lo menos cuatro"); con menos de 4 propuestas no se aprueba. Las que no
// pasan se ocultan al aprobarse. Si no, "dudosa": va a la operadora con los motivos en su correo.
//
// Interruptor: PROSPECCION_AUTO_APROBAR=1. Apagado (por omisión), todas las propuestas siguen llegando a la operadora
// como hoy, con el resultado de la IA en su correo. Encendido, las aprobadas salen solas por WhatsApp (plantilla
// aprobada, firmada por la operadora) hasta PROSPECCION_AUTO_TOPE_DIA al día (30), y solo las dudosas llegan a ella.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pedirJSON } from '../entrevista/claude.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { conRedesEnLinea } from '../generador/iconos_redes.js';
import { conLetraLegible } from '../generador/legibilidad.js';
import { conSelloQueCierra } from '../generador/opciones/estrellas/estrellas.js';
import { CSS_REVISION, objetivas, FALLAS_TECNICAS, textoVisible, buscarRelleno, corregirUna } from '../generador/revision_visual.js';
import * as pdb from './db.js';
import { letraDe, ocultas } from './rutas.js';
import { fotosDelNegocio } from './logo_propuestas.js';
import { revisarRepetidas } from '../generador/imagenes_repetidas.js';
import { revisionesDe, textoRevisiones, ESQUEMA_REVISIONES, motivosDe } from '../generador/reglas_activas.js';

export const autoActiva = () => process.env.PROSPECCION_AUTO_APROBAR === '1';
export const minimoOpciones = () => Math.max(1, Number(process.env.PROSPECCION_AUTO_MIN_OPCIONES || 4));
export const topeDia = () => Math.max(0, Number(process.env.PROSPECCION_AUTO_TOPE_DIA || 30));

// Para las capturas: sin animaciones y sin la etiqueta de vista previa, pero CON el botón flotante de WhatsApp (.wa):
// cuenta como botón de contacto de la primera pantalla.
const CSS_CAPTURA = CSS_REVISION.replace('.etq,.wa,.credito-ilus{display:none!important}', '.etq,.credito-ilus{display:none!important}');

export const REGLAS = [
  ['primera_pantalla', 'Primera pantalla: sin bajar se ve el nombre del negocio, a qué se dedica y una forma clara de contactar (botón, WhatsApp flotante o teléfono).'],
  ['jerarquia', 'Jerarquía: un titular principal claro, subtítulos más chicos y textos cortos; nada de muros de texto.'],
  ['tipografia', 'Tipografía: máximo dos familias de letra, legibles, con buen contraste contra el fondo.'],
  ['espacios', 'Espacios: márgenes parejos, nada amontonado ni pegado a los bordes de la pantalla.'],
  ['imagenes', 'Imágenes: nítidas, sin deformar, que correspondan al giro del negocio, sin texto de relleno encima.'],
  ['celular', 'Celular: se ve bien en pantalla chica (es donde la abrirá el prospecto): nada cortado (teléfono, botones, títulos), encimado o diminuto; la foto de portada llena el ancho y bien acomodada, sin espacios vacíos grandes a un lado o abajo.'],
  ['confianza', 'Confianza: los datos de contacto o confianza que SÍ aparecen (dirección, horario, teléfono, mapa, reseñas) se ven completos y bien.'],
  ['coherencia', 'Coherencia: mismos colores, botones y estilo en todas las secciones.'],
];

const SISTEMA = `Eres directora de arte. Revisas la propuesta de página web que le vamos a mandar a un negocio que NO la pidió, para decidir si se ve profesional y puede salir sin revisión humana. Juzgas SOLO lo que se ve en las capturas; no inventes problemas.

REGLA MÁS IMPORTANTE: los datos que faltan NO son falla. Muchas veces no tenemos horario, dirección, mapa, reseñas, menú o redes del negocio. Si un dato o una sección no aparece, esa regla es "no_aplica" o "cumple", nunca "falla". Solo es falla lo que la página SÍ muestra y se ve mal, roto o incorrecto: un bloque o tarjeta vacía, un hueco donde debía ir algo, texto de relleno o de ejemplo visible ("lorem ipsum", "undefined", "null", "{{…}}", "Nombre del negocio", "XXX"), una imagen rota o en blanco, un mapa vacío, un horario o teléfono a medias.

Lo marcado "Ejemplo ilustrativo" (por ejemplo "Ejemplo ilustrativo: aquí va la descripción de tu platillo") o "Imagen ilustrativa" lo pone el generador a propósito porque falta ese dato: NO es relleno ni falla. Lo mismo un espacio con una foto del negocio desenfocada y en espejo con el texto "Aquí va una foto de tu …" encima (negocio, platillo, producto, servicio, promoción, destacado, propiedad, proyecto, trabajo terminado…): es a propósito porque faltan fotos, NO es falla ni foto borrosa ni espacio vacío (en miniaturas muy chicas lleva solo un ícono de cámara). También son a propósito las tarjetas de ejemplo que completan una cuadrícula: foto así, "Nombre de tu …" y "Aquí va la descripción de uno de tus …": NO son falla. En cambio, una cuadrícula de tarjetas cuya última fila deja un espacio en blanco grande donde cabría otra tarjeta SÍ es falla (hueco).

Cada captura es UNA pantalla de la página (no la página completa): lo que queda cortado por el borde de ARRIBA o de ABAJO de la captura es solo el límite de la captura y sigue en la siguiente pantalla; NO es falla. Sí es falla algo cortado por el borde IZQUIERDO o DERECHO, o cortado dentro de la página (texto encimado, botón tapado por otro bloque).

El mapa es el de Google Maps: su recuadro muestra nombres de negocios vecinos y su propia tarjeta corta los nombres largos. Nada de eso es falla; sí lo es un mapa vacío o que se sale de la pantalla.

Para cada regla di "cumple", "falla" o "no_aplica" y, si falla, el motivo concreto y dónde se ve (celular o computadora, qué sección). Marca "falla" solo por algo claro que un cliente notaría; un detalle de gusto no es falla.`;

const ESQUEMA = {
  type: 'object',
  properties: {
    reglas: {
      type: 'object',
      properties: Object.fromEntries(REGLAS.map(([k]) => [k, { type: 'object', properties: { estado: { type: 'string', enum: ['cumple', 'falla', 'no_aplica'] }, motivo: { type: 'string' } }, required: ['estado'] }])),
      required: REGLAS.map(([k]) => k),
    },
    roto: { type: 'array', items: { type: 'string' }, description: 'Cosas que se ven rotas o de relleno (bloque vacío, imagen rota, texto de ejemplo). Vacío si no hay.' },
    resumen: { type: 'string', description: 'Una frase: cómo se ve en general.' },
  },
  required: ['reglas', 'roto'],
};

/* ---------------- Comprobaciones con código ---------------- */

// El texto de relleno se busca igual al generar (revision_visual.js) y aquí.
export { textoVisible, buscarRelleno };

/* La IA a veces marca como roto el ejemplo o el relleno que el generador pone a propósito cuando falta el dato, aunque el
   prompt dice que no es falla (reglas de Sebastián: los datos que faltan no hacen fallar; mejor un relleno que quitar la
   sección). Esas observaciones no cuentan, salvo que además digan que algo se corta, se tapa o no se lee. */
const EJEMPLO_A_PROPOSITO = /ejemplo ilustrativo|imagen ilustrativa|aqu[íi] va (la|una) (foto|descripci[óo]n)/i;
const ADEMAS_ROTO = /cortad|recortad|parcialmente|se tapa|tapad|encima de|encimad|ilegible|no se lee|desborda|se sale|deformad|pixel/i;
export function soloEjemploAProposito(texto) {
  const t = String(texto || '');
  return EJEMPLO_A_PROPOSITO.test(t) && !ADEMAS_ROTO.test(t);
}

/* El mapa es un recuadro de Google y enseña los nombres de los vecinos y los corta con su propia tarjeta. La IA lo sigue marcando aunque el prompt diga que no
   es falla (28-dic-2026, George Márquez Salón). Solo eso se perdona, y solo si el motivo no dice nada más: un mapa vacío, tapado o que se sale sigue contando. */
const DE_GOOGLE = /\bvecin\w*|\botros (?:negocios|lugares|locales|comercios)\b|\bnegocios (?:cercanos|ajenos)\b|\btarjeta (?:de google|del mapa|de google maps)\b/i;
const OTRA_FALLA = /tapa\w*|cubre\w*|encima|se sale|desbord\w*|vac[ií]\w*|no carg\w*|en blanco|gris|borde|bot[oó]n|t[ií]tulo|tel[eé]fono|horario|foto|men[uú]|servicio|whatsapp|rese[ñn]a|encabezado|pie de p[aá]gina|logo/i;
export function soloMapaDeGoogle(texto) {
  const t = String(texto || '');
  return /\bmapa\b|google maps/i.test(t) && DE_GOOGLE.test(t) && !OTRA_FALLA.test(t);
}
/* Cada captura es un tramo: lo que corta su borde de arriba o de abajo sigue en la otra. La IA lo marca aunque el prompt lo diga. Solo se perdona si el motivo no dice nada más. */
const BORDE_DE_CAPTURA = /cortad\w* (?:por|en) (?:el )?(?:borde|l[ií]mite) (?:superior|inferior|de (?:arriba|abajo))/i;
const MAS_QUE_EL_BORDE = /derech|izquierd|lateral|encim|tapa|cubre|contraste|ileg|vac[ií]|hueco|rot[ao]\b|deform|desbord|se sale|repetid|peque[ñn]|diminut|bot[oó]n|mapa|foto|imagen/i;
export const soloBordeDeCaptura = (texto) => { const t = String(texto || ''); return /tramo|captura/i.test(t) && BORDE_DE_CAPTURA.test(t) && !MAS_QUE_EL_BORDE.test(t); };
const noCuenta = (t) => soloEjemploAProposito(t) || soloMapaDeGoogle(t) || soloBordeDeCaptura(t);

/** Veredicto de una propuesta a partir de lo medido y de la IA. */
export function veredictoOpcion({ tecnicas = [], relleno = [], ia = null }) {
  const reglas = ia?.reglas || {};
  const fallas = REGLAS.filter(([k]) => reglas[k]?.estado === 'falla' && !noCuenta(reglas[k].motivo)).map(([k]) => `${k.replace('_', ' ')}: ${reglas[k].motivo || 'no cumple'}`);
  const motivos = [...tecnicas, ...relleno, ...[].concat(ia?.roto || []).filter(Boolean).filter((x) => !noCuenta(x)).map((x) => `roto: ${x}`), ...fallas];
  return { ok: Boolean(ia) && !motivos.length, motivos: ia ? motivos : [...motivos, 'no se pudo revisar con IA'] };
}

/** Veredicto del prospecto: aprobada si pasan al menos el mínimo de propuestas (4); con menos, dudosa. */
export function veredictoProspecto(opciones, { minimo = minimoOpciones() } = {}) {
  const buenas = opciones.filter((o) => o.ok);
  const aprobada = opciones.length > 0 && buenas.length >= minimo;
  return {
    veredicto: aprobada ? 'aprobada' : 'dudosa',
    ocultar: aprobada ? opciones.filter((o) => !o.ok).map((o) => o.numero) : [],
    buenas: buenas.length, total: opciones.length,
    motivos: opciones.filter((o) => !o.ok).map((o) => `Propuesta ${o.numero}: ${o.motivos.slice(0, 3).join('; ')}`),
  };
}

/**
 * Fotos del negocio en la propuesta (14-dic-2026, caso Café La Habana: al poner el logo, todas sus fotos se cambiaron
 * por el logo y la revisión no lo notó). `fotos` = URLs de las fotos del negocio (assets, recortes, sin fondo). Si el
 * negocio tiene fotos y la propuesta no muestra ninguna, o muestra muy pocas, falla; también si una misma imagen ocupa
 * casi todos los lugares de foto. Sin fotos del negocio no se exige nada (regla: lo que falta no hace fallar).
 */
export function revisarFotos(html, { fotos = [], logo = null } = {}) {
  const archivo = (u) => String(u || '').split('?')[0].split('#')[0].split('/').pop();
  const disponibles = new Set(fotos.filter(Boolean).map(archivo));
  const srcs = [...String(html || '').matchAll(/<img\b[^>]*?\bsrc="([^"]+)"|url\(\s*["']?([^"')]+\.(?:jpe?g|png|webp|avif)[^"')]*)["']?\s*\)/gi)].map((m) => archivo(m[1] || m[2])).filter(Boolean);
  const motivos = [];
  if (disponibles.size) {
    const usadas = new Set(srcs.filter((f) => disponibles.has(f)));
    // Un recorte y su original son la misma foto para el negocio, pero aquí basta con contar archivos distintos.
    const minimo = Math.min(2, disponibles.size);
    if (!usadas.size) motivos.push(`sin fotos del negocio: tiene ${disponibles.size} y esta propuesta no muestra ninguna`);
    else if (usadas.size < minimo) motivos.push(`casi sin fotos del negocio: tiene ${disponibles.size} y esta propuesta muestra ${usadas.size}`);
  }
  const imgs = [...String(html || '').matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)].map((m) => archivo(m[1]));
  const cuenta = new Map();
  for (const f of imgs) cuenta.set(f, (cuenta.get(f) || 0) + 1);
  const [masRepetida, veces] = [...cuenta].sort((a, b) => b[1] - a[1])[0] || [];
  if (veces >= 4 && veces / imgs.length >= 0.5) motivos.push(`${masRepetida === archivo(logo) ? 'el logo' : 'una misma imagen'} se repite ${veces} veces en lugar de fotos distintas`);
  return motivos;
}

/* ---------------- Capturas e IA ---------------- */

async function capturas(url, ancho, tramos) {
  if (!config.renderUrl) return [];
  const r = await fetch(`${config.renderUrl}/v1/captura`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': config.renderApiKey },
    body: JSON.stringify({ url, ancho, tramos, css: CSS_CAPTURA }), signal: AbortSignal.timeout(120000),
  }).catch(() => null);
  if (!r?.ok) return [];
  const j = await r.json().catch(() => ({}));
  return j.urls || (j.url ? [j.url] : []);
}

async function juzgar(o, n, caps, { pedir = pedirJSON, revs = [] } = {}) {
  const contenido = [{ type: 'text', text: `Negocio: ${n.nombre} (${n.giro || n.tipo || 'negocio local'}, ${n.agencia ? n.direccion || 'México' : 'Mérida'}). Propuesta ${o.numero} de su página web.\n\nREGLAS:\n${REGLAS.map(([k, t]) => `- ${k}: ${t}`).join('\n')}${textoRevisiones(revs)}` }];
  for (const c of caps) {
    contenido.push({ type: 'text', text: c.vista });
    contenido.push({ type: 'image', source: { type: 'url', url: c.url } });
  }
  const r = await pedir({ system: SISTEMA, contenido, schema: revs.length ? { ...ESQUEMA, properties: { ...ESQUEMA.properties, reglas_incumplidas: ESQUEMA_REVISIONES } } : ESQUEMA, model: config.anthropicModel, max_tokens: 1500, timeoutMs: 180000 });
  return r.data;
}

/** Revisa una propuesta: {numero, letra, ok, motivos, reglas, resumen, capturas}. */
export async function revisarOpcion(n, o, deps = {}) {
  const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
  const html = await (deps.leer || ((f) => fs.readFile(f, 'utf8')))(archivo).catch(() => null);
  if (!html) return { numero: o.numero, letra: o.letra, ok: false, motivos: ['no se encontró el archivo de la propuesta'], capturas: [] };
  const relleno = buscarRelleno(html);
  const fotosNegocio = deps.fotos !== undefined ? deps.fotos : await fotosDelNegocio(n).catch(() => []);
  relleno.push(...revisarFotos(html, { fotos: fotosNegocio, logo: n.logo_url }));
  relleno.push(...await (deps.revisarRepetidas || revisarRepetidas)(html, { logos: [n.logo_url].filter(Boolean) }));
  const [cel, pc, obj] = await Promise.all([
    (deps.capturas || capturas)(o.url, 390, 3), (deps.capturas || capturas)(o.url, 1366, 2), (deps.objetivas || objetivas)(o.url),
  ]);
  const tecnicas = (obj?.problemas || []).filter((p) => FALLAS_TECNICAS.test(p));
  const caps = [...cel.map((url, k) => ({ vista: `CELULAR, tramo ${k + 1} de ${cel.length} (de arriba hacia abajo)`, url })), ...pc.map((url, k) => ({ vista: `COMPUTADORA, tramo ${k + 1} de ${pc.length}`, url }))];
  let ia = null, error = null;
  const revs = deps.revs || revisionesDe(html); // reglas con las que nació esta página (las hechas antes no traen)
  if (caps.length) {
    try { ia = await juzgar(o, n, caps, { ...deps, revs }); } catch (err) { error = err.message; }
  } else error = 'no se pudieron tomar capturas';
  const v = veredictoOpcion({ tecnicas, relleno, ia });
  const suyas = motivosDe(revs, ia?.reglas_incumplidas);
  if (suyas.length) { v.ok = false; v.motivos = [...suyas, ...v.motivos]; }
  return { numero: o.numero, letra: o.letra, ok: v.ok, motivos: v.motivos, reglas: ia?.reglas || null, resumen: ia?.resumen || null, error, capturas: caps.map((c) => c.url) };
}

let listo = false;
export async function migrarAuto() {
  if (listo) return;
  await pdb.migrar();
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.revision_auto (id serial PRIMARY KEY, negocio_id int NOT NULL, token text,
    veredicto text NOT NULL, buenas int, total int, ocultar jsonb, motivos jsonb, opciones jsonb NOT NULL DEFAULT '[]',
    prueba boolean NOT NULL DEFAULT false, ms int, creado timestamptz NOT NULL DEFAULT now())`);
  await pdb.q(`CREATE INDEX IF NOT EXISTS revision_auto_negocio ON prospeccion.revision_auto (negocio_id, creado DESC)`);
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS revision_auto text`);
  await pdb.q(`ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS revision_auto_en timestamptz`);
  listo = true;
}

// Revisiones anteriores a esta fecha no se reusan: marcaban como falla los PNG sin fondo y el "Ejemplo ilustrativo".
export const REVISION_VALIDA_DESDE = new Date('2026-12-13T00:25:00Z');

/** Última revisión vigente de un prospecto: mismo juego de propuestas y posterior a su última regeneración. */
export async function revisionVigente(n) {
  await migrarAuto();
  const r = (await pdb.q(`SELECT * FROM prospeccion.revision_auto WHERE negocio_id=$1 AND token=$2 AND NOT prueba ORDER BY creado DESC LIMIT 1`, [n.id, n.token])).rows[0];
  if (!r || (n.regenerado_en && new Date(r.creado) < new Date(n.regenerado_en)) || new Date(r.creado) < REVISION_VALIDA_DESDE) return null;
  return r;
}

/**
 * Revisa todas las propuestas visibles de un prospecto (de 2 en 2) y guarda el resultado.
 * prueba: solo guarda la fila (marcada como prueba), sin tocar al prospecto.
 */
export async function revisarProspecto(n, { prueba = false, reusar = true, ...deps } = {}) {
  await migrarAuto();
  if (!n?.token || !(n.opciones || []).length) throw new Error('el prospecto no tiene propuestas');
  if (reusar && !prueba) { const ya = await revisionVigente(n); if (ya) return ya; }
  const t0 = Date.now();
  const oc = ocultas(n);
  const lista = (n.opciones || []).map((o, k) => ({ numero: k + 1, letra: letraDe(n, k + 1), url: o.url })).filter((o) => !oc.has(o.numero) && o.url);
  const resultados = [];
  if (deps.fotos === undefined) deps = { ...deps, fotos: await fotosDelNegocio(n).catch(() => []) };
  for (let i = 0; i < lista.length; i += 2) resultados.push(...await Promise.all(lista.slice(i, i + 2).map((o) => revisarOpcion(n, o, deps))));
  return guardarRevision(n, resultados, { prueba, t0 });
}

export async function guardarRevision(n, resultados, { prueba = false, t0 = Date.now() } = {}) {
  const v = veredictoProspecto(resultados);
  const fila = (await pdb.q(`INSERT INTO prospeccion.revision_auto (negocio_id, token, veredicto, buenas, total, ocultar, motivos, opciones, prueba, ms)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [n.id, n.token, v.veredicto, v.buenas, v.total, JSON.stringify(v.ocultar), JSON.stringify(v.motivos), JSON.stringify(resultados), prueba, Date.now() - t0])).rows[0];
  if (!prueba) await pdb.actualizar(n.id, { revision_auto: v.veredicto, revision_auto_en: new Date() });
  return fila;
}

/* ---------------- Arreglar las que no pasan (12-dic-2026, pedido de Sebastián) ----------------
 * 1) Corregir: a cada propuesta que falló, la directora de arte le agrega CSS para esos motivos (como al generar) y se
 *    vuelve a revisar; si no queda bien, se deshace. 2) Si el prospecto sigue dudoso, se regenera completo con el
 *    generador vigente (que ya trae estas reglas) y se revisa otra vez. Nada de esto le escribe a nadie. */
const motivosCorregibles = (motivos) => (motivos || []).filter((m) => !/no se pudo revisar|no se encontró el archivo|fotos del negocio|se repite \d+ veces|foto repetida/.test(m));

export async function corregirProspecto(n, rev, deps = {}) {
  const opciones = Array.isArray(rev.opciones) ? rev.opciones : [];
  const malas = opciones.filter((o) => !o.ok && motivosCorregibles(o.motivos).length);
  if (!malas.length) return null;
  const t0 = Date.now();
  const nuevas = new Map();
  for (const m of malas) {
    const archivo = path.join(DIR_PROPUESTAS, n.token, `${m.letra}.html`);
    const url = (n.opciones || [])[m.numero - 1]?.url;
    const caps = (m.capturas || []).slice(0, 1).map((u) => ({ url: u, vista: 'celular' })).concat((m.capturas || []).slice(-1).map((u) => ({ url: u, vista: 'computadora' })));
    const r = await (deps.corregir || corregirUna)({ letra: m.letra, nombre: `Propuesta ${m.numero}`, url, archivo }, motivosCorregibles(m.motivos), caps).catch(() => false);
    if (!r) continue;
    const otra = await revisarOpcion(n, { numero: m.numero, letra: m.letra, url }, deps);
    if (otra.ok) nuevas.set(m.numero, { ...otra, corregida: true });
    else await fs.writeFile(r.archivo, r.original, 'utf8').catch(() => {});
  }
  if (!nuevas.size) return null;
  return guardarRevision(n, opciones.map((o) => nuevas.get(o.numero) || o), { t0 });
}

/** Revisa un prospecto y, si sale dudoso, lo corrige y si hace falta lo regenera. → {inicial, final, metodo}. */
export async function revisarYArreglar(n, { regenerar = true, ...deps } = {}) {
  const inicial = await revisarProspecto(n, deps);
  if (inicial.veredicto === 'aprobada') return { inicial, final: inicial, metodo: 'ninguno' };
  const corregida = await corregirProspecto(n, inicial, deps).catch((err) => { console.error('[revision auto] corregir', n.folio, err.message); return null; });
  if (corregida?.veredicto === 'aprobada') return { inicial, final: corregida, metodo: 'corregida' };
  if (!regenerar) return { inicial, final: corregida || inicial, metodo: corregida ? 'corregida_parcial' : 'sin_arreglo' };
  // No se regenera uno que la operadora ya tiene o que ya salió.
  const fresco = await pdb.porId(n.id);
  if (fresco?.revision_correo || ['whatsapp_pendiente', 'descartado'].includes(fresco?.revision_estado)) return { inicial, final: corregida || inicial, metodo: 'ocupado' };
  const { regenerar: regen } = await import('./operadora.js');
  const nuevo = await (deps.regenerarFn || regen)(n.id);
  const final = await revisarProspecto(nuevo, { reusar: false, ...deps });
  return { inicial, final, metodo: 'regenerada' };
}

/* ---------------- Lote sobre la fila de prospectos (12-dic-2026) ----------------
 * Corre en segundo plano al arrancar, por nombre: lo hecho se guarda en prospeccion.revision_lote y, si el servicio
 * se reinicia, sigue donde se quedó. Primero una muestra de 50 para calibrar; el resto, cuando Sebastián lo apruebe
 * (cambiando LOTE_ACTUAL o PROSPECCION_LOTE_REVISION="nombre:limite"). Nunca le escribe a nadie. */
// 13-dic-2026: la muestra de 50 terminó (solo 36 propuestas hechas en la fila). Repaso de las que quedaron dudosas o
// con error en la muestra, con la regla del logo corregida (PR 248): revisión nueva y solo corrección de estilos.
// 13-dic-2026 (2): regla nueva de Sebastián, iconos de redes en un solo renglón. Se agrega el estilo a las propuestas ya
// hechas (redesEnLineaEnArchivos) y se vuelven a revisar todas con capturas nuevas, solo corrigiendo estilos.
// 13-dic-2026 (3): también letra nunca bajo el tamaño legible (legibilidad.js). Repaso nuevo con ambas reglas.
export const LOTE_ACTUAL = { nombre: 'repaso-redes-letra', limite: 40, regenerar: false, fresca: true };

/** Agrega a las propuestas ya guardadas el estilo de iconos de redes en un solo renglón. Devuelve cuántas cambió. */
export async function redesEnLineaEnArchivos(dir = DIR_PROPUESTAS) {
  let cambiadas = 0;
  const recorrer = async (d) => {
    for (const e of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) await recorrer(p);
      else if (e.name.endsWith('.html')) {
        const html = await fs.readFile(p, 'utf8');
        const nuevo = conSelloQueCierra(conLetraLegible(conRedesEnLinea(html)));
        if (nuevo !== html) { await fs.writeFile(p, nuevo); cambiadas++; }
      }
    }
  };
  await recorrer(dir);
  return cambiadas;
}
export function loteConfigurado() {
  const v = process.env.PROSPECCION_LOTE_REVISION;
  if (v === '0') return null;
  const m = String(v || '').match(/^([\w-]+):(\d+)$/);
  return m ? { nombre: m[1], limite: Number(m[2]) } : LOTE_ACTUAL;
}

export async function migrarLote() {
  await migrarAuto();
  // Se rehacen los del lote que fallaron por la falsa "franja negra" de los PNG sin fondo (12-dic-2026).
  const rehacer = async () => pdb.q(`DELETE FROM prospeccion.revision_lote WHERE creado < $1 AND coalesce(final, '') <> 'aprobada'`, [REVISION_VALIDA_DESDE]).catch(() => {});
  await pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.revision_lote (nombre text NOT NULL, negocio_id int NOT NULL, folio text,
    inicial text, inicial_buenas int, inicial_total int, motivos jsonb, reglas jsonb, metodo text, final text, final_buenas int,
    final_total int, error text, ms int, creado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (nombre, negocio_id))`);
  await rehacer();
}

/** Cuántas propuestas fallaron cada regla (y por fallas técnicas o relleno) en una revisión. */
export function conteoReglas(rev) {
  const c = {};
  for (const o of rev?.opciones || []) {
    if (o.ok) continue;
    for (const [k] of REGLAS) if (o.reglas?.[k]?.estado === 'falla') c[k] = (c[k] || 0) + 1;
    if ((o.motivos || []).some((m) => /^se ve |imagen sin archivo/.test(m))) c.relleno = (c.relleno || 0) + 1;
    if ((o.motivos || []).some((m) => FALLAS_TECNICAS.test(m))) c.tecnica = (c.tecnica || 0) + 1;
    if ((o.motivos || []).some((m) => /^roto: /.test(m))) c.roto = (c.roto || 0) + 1;
    if (o.error) c.sin_revisar = (c.sin_revisar || 0) + 1;
  }
  return c;
}

async function siguientesDelLote(nombre, cuantos, excluir, de = null) {
  return (await pdb.q(`SELECT n.* FROM prospeccion.negocios n
    WHERE NOT n.baja AND to_jsonb(n)->>'prueba' IS DISTINCT FROM 'true' AND n.anuncio_en IS NULL AND n.revision_correo IS NULL AND coalesce(n.revision_estado, '') NOT IN ('descartado', 'fallo', 'whatsapp_pendiente')
      AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0
      AND coalesce(nullif(n.celular, ''), nullif(n.telefono, '')) IS NOT NULL AND n.place_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM prospeccion.envios v WHERE v.negocio_id = n.id AND v.canal = 'whatsapp')
      AND NOT EXISTS (SELECT 1 FROM prospeccion.clics k WHERE k.negocio_id = n.id AND k.tipo IN ('elige', 'elige_cambios', 'whatsapp', 'baja'))
      AND NOT EXISTS (SELECT 1 FROM prospeccion.revision_lote l WHERE l.nombre = $1 AND l.negocio_id = n.id)
      AND NOT (n.id = ANY($3::int[]))
      AND ($4::text IS NULL OR EXISTS (SELECT 1 FROM prospeccion.revision_lote d WHERE d.nombre = $4 AND d.negocio_id = n.id
        AND (d.error IS NOT NULL OR coalesce(d.final, '') <> 'aprobada')))
    ORDER BY n.resenas DESC NULLS LAST, n.id LIMIT $2`, [nombre, cuantos, [...excluir], de])).rows;
}

/** Cuántos prospectos deja pasar cada filtro de la fila del lote (diagnóstico, solo lectura). */
export async function filtrosFila() {
  return (await pdb.q(`SELECT
    count(*) FILTER (WHERE NOT n.baja)::int AS sin_baja,
    count(*) FILTER (WHERE NOT n.baja AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0)::int AS con_propuestas,
    count(*) FILTER (WHERE NOT n.baja AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0 AND n.revision_correo IS NULL)::int AS sin_correo_a_operadora,
    count(*) FILTER (WHERE NOT n.baja AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0 AND n.revision_correo IS NULL
      AND coalesce(n.revision_estado, '') NOT IN ('descartado', 'fallo', 'whatsapp_pendiente'))::int AS estado_libre,
    count(*) FILTER (WHERE NOT n.baja AND n.token IS NOT NULL AND jsonb_array_length(coalesce(n.opciones, '[]'::jsonb)) > 0 AND n.revision_correo IS NULL
      AND coalesce(n.revision_estado, '') NOT IN ('descartado', 'fallo', 'whatsapp_pendiente')
      AND coalesce(nullif(n.celular, ''), nullif(n.telefono, '')) IS NOT NULL AND n.place_id IS NOT NULL)::int AS con_telefono_y_google,
    count(*) FILTER (WHERE n.revision_correo IS NOT NULL)::int AS correo_a_operadora,
    count(*) FILTER (WHERE n.revision_estado = 'whatsapp_pendiente')::int AS whatsapp_pendiente
    FROM prospeccion.negocios n`)).rows[0];
}

export async function resumenLote(nombre) {
  await migrarLote();
  const filas = (await pdb.q(`SELECT * FROM prospeccion.revision_lote WHERE nombre=$1 ORDER BY creado`, [nombre])).rows;
  const r = { nombre, hechos: filas.length, aprobadas_al_inicio: 0, aprobadas_al_final: 0, metodo: {}, reglas: {}, errores: 0 };
  for (const f of filas) {
    if (f.error) { r.errores++; continue; }
    if (f.inicial === 'aprobada') r.aprobadas_al_inicio++;
    if (f.final === 'aprobada') r.aprobadas_al_final++;
    r.metodo[f.metodo] = (r.metodo[f.metodo] || 0) + 1;
    for (const [k, v] of Object.entries(f.reglas || {})) r.reglas[k] = (r.reglas[k] || 0) + v;
  }
  return r;
}

let loteCorriendo = null;
/** Corre (o sigue) un lote: revisa, corrige y regenera 3 prospectos a la vez (PROSPECCION_LOTE_PARALELO). Registra cada uno en el log. */
export function correrLote({ nombre, limite, de = null, regenerar = true, fresca = false }, { paralelo = Math.max(1, Number(process.env.PROSPECCION_LOTE_PARALELO || 3)) } = {}) {
  if (loteCorriendo) return loteCorriendo;
  loteCorriendo = (async () => {
    await migrarLote();
    const excluir = new Set();
    const uno = async (n) => {
      const t0 = Date.now();
      try {
        const { inicial, final, metodo } = await revisarYArreglar(n, de || fresca ? { regenerar, reusar: false } : { regenerar });
        await pdb.q(`INSERT INTO prospeccion.revision_lote (nombre, negocio_id, folio, inicial, inicial_buenas, inicial_total, motivos, reglas, metodo, final, final_buenas, final_total, ms)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING`,
        [nombre, n.id, n.folio, inicial.veredicto, inicial.buenas, inicial.total, JSON.stringify(inicial.motivos || []), JSON.stringify(conteoReglas(inicial)), metodo, final.veredicto, final.buenas, final.total, Date.now() - t0]);
        console.log(`[revision lote] ${nombre} folio ${n.folio}: ${inicial.veredicto} ${inicial.buenas}/${inicial.total} → ${metodo} → ${final.veredicto} ${final.buenas}/${final.total} (${Math.round((Date.now() - t0) / 1000)} s)${inicial.veredicto === 'aprobada' ? '' : ` · ${JSON.stringify((inicial.motivos || []).slice(0, 3)).slice(0, 600)}`}`);
      } catch (err) {
        excluir.add(n.id);
        console.log(`[revision lote] ${nombre} folio ${n.folio}: error ${String(err.message || err).slice(0, 200)}`);
        await pdb.q(`INSERT INTO prospeccion.revision_lote (nombre, negocio_id, folio, error, ms) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [nombre, n.id, n.folio, String(err.message || err).slice(0, 500), Date.now() - t0]).catch(() => {});
      }
    };
    // Cada trabajador toma el siguiente en cuanto termina (una regeneración lenta no detiene a los demás).
    let enCurso = 0, turno = Promise.resolve();
    const trabajador = async () => {
      for (;;) {
        const hechos = (await pdb.q(`SELECT count(*)::int n FROM prospeccion.revision_lote WHERE nombre=$1`, [nombre])).rows[0].n;
        if (hechos + enCurso >= limite) return;
        // Tomar el siguiente de uno en uno: dos trabajadores no deben agarrar el mismo prospecto.
        const tomar = turno.then(() => siguientesDelLote(nombre, 1, excluir, de).then(([x]) => { if (x) excluir.add(x.id); return x; }));
        turno = tomar.catch(() => null);
        const n = await tomar;
        if (!n) return;
        enCurso++;
        try { await uno(n); } finally { enCurso--; }
      }
    };
    await Promise.all(Array.from({ length: paralelo }, trabajador));
    const r = await resumenLote(nombre);
    console.log(`[revision lote] ${nombre} terminado ${JSON.stringify(r)}`);
    return r;
  })().finally(() => { loteCorriendo = null; });
  return loteCorriendo;
}

/** Cuántos WhatsApp aprobados solos quedan hoy (hora de Mérida). */
export async function cupoHoy() {
  await migrarAuto();
  const hoy = (await pdb.q(`SELECT count(*)::int n FROM prospeccion.envios WHERE canal='whatsapp' AND detalle->>'auto'='true'
    AND creado >= date_trunc('day', now() AT TIME ZONE 'America/Merida') AT TIME ZONE 'America/Merida'`)).rows[0].n;
  return Math.max(0, topeDia() - hoy);
}

/**
 * Aprueba solo un prospecto revisado como "aprobada": oculta las propuestas que no pasaron y deja su WhatsApp en la
 * fila de salida (la misma que usa la operadora). Solo con el interruptor encendido.
 */
export async function aprobarSolo(n, rev, { correo }) {
  if (!autoActiva()) return { ok: false, motivo: 'aprobación automática apagada' };
  if (rev?.veredicto !== 'aprobada') return { ok: false, motivo: 'no fue aprobada' };
  if ((await cupoHoy()) <= 0) return { ok: false, motivo: 'tope del día alcanzado' };
  const { textoWhatsApp, nombreOperadora, celularDe, ligaWhatsApp, conMes } = await import('./operadora.js');
  const cel = celularDe(n);
  if (!cel) return { ok: false, motivo: 'sin celular válido' };
  const ya = (await pdb.q(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows[0];
  if (ya) return { ok: false, motivo: 'ya tenía WhatsApp en la fila' };
  const ocultar = [...new Set([...ocultas(n), ...(rev.ocultar || [])])].sort((a, b) => a - b);
  const operadora = nombreOperadora(correo);
  const texto = textoWhatsApp(await conMes({ ...n, ocultas: ocultar }), operadora, undefined, { porPlantilla: true });
  await pdb.actualizar(n.id, { ocultas: ocultar, wa_texto: texto, operadora: correo, revision_estado: 'whatsapp_pendiente' });
  await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'pendiente',$3)`,
    [n.id, cel, JSON.stringify({ texto, variables: { negocio: n.nombre, operadora, liga: ligaWhatsApp({ ...n, ocultas: ocultar }) }, operadora: correo, auto: true, revision_auto: rev.id })]);
  return { ok: true, ocultas: ocultar };
}

/** Bloque para el correo de la operadora con el resultado de la IA. */
export function bloqueCorreo(rev) {
  if (!rev) return '';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = rev.veredicto === 'aprobada';
  const motivos = Array.isArray(rev.motivos) ? rev.motivos : [];
  return `<div style="margin:18px 0;padding:12px 14px;border-radius:10px;background:${ok ? '#EAF5EE' : '#FFF4E5'}">
<b>Revisión automática:</b> ${ok ? 'se ven bien' : 'revisar con cuidado'} (${rev.buenas} de ${rev.total} propuestas pasaron).
${motivos.length ? `<ul style="margin:8px 0 0;padding-left:18px">${motivos.slice(0, 8).map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}</div>`;
}
