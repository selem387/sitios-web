// Revisión automática de las propuestas de un prospecto antes de escribirle (12-dic-2026, pedido de Sebastián).
// Una IA mira capturas de cada propuesta visible (celular y computadora, bajando por la página) y la juzga con reglas
// de diseño profesional. Además, con código: fallas técnicas medidas (fotos rotas o deformadas, desbordes, botones
// cortados…) y texto de relleno visible ("undefined", "lorem ipsum", "{{…}}").
//
// REGLA DURA de Sebastián: los datos que faltan NO hacen fallar una propuesta ("no vamos a tener la información completa
// en todos los casos"). Sin horario, dirección, reseñas o mapa no pasa nada; solo falla lo que la página SÍ muestra y se
// ve mal, roto o incorrecto (un bloque vacío, un relleno visible, una imagen rota).
//
// Veredicto por prospecto: "aprobada" si pasan al menos PROSPECCION_AUTO_MIN_OPCIONES propuestas (3; o todas si tiene
// menos); las que no pasan se ocultan al aprobarse. Si no, "dudosa": va a la operadora con los motivos en su correo.
//
// Interruptor: PROSPECCION_AUTO_APROBAR=1. Apagado (por omisión), todas las propuestas siguen llegando a la operadora
// como hoy, con el resultado de la IA en su correo. Encendido, las aprobadas salen solas por WhatsApp (plantilla
// aprobada, firmada por la operadora) hasta PROSPECCION_AUTO_TOPE_DIA al día (30), y solo las dudosas llegan a ella.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { pedirJSON } from '../entrevista/claude.js';
import { DIR_PROPUESTAS } from '../generador/propuestas_html.js';
import { CSS_REVISION, objetivas, FALLAS_TECNICAS } from '../generador/revision_visual.js';
import * as pdb from './db.js';
import { letraDe, ocultas } from './rutas.js';

export const autoActiva = () => process.env.PROSPECCION_AUTO_APROBAR === '1';
export const minimoOpciones = () => Math.max(1, Number(process.env.PROSPECCION_AUTO_MIN_OPCIONES || 3));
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
  ['celular', 'Celular: se ve bien en pantalla chica (es donde la abrirá el prospecto): nada cortado, encimado o diminuto.'],
  ['confianza', 'Confianza: los datos de contacto o confianza que SÍ aparecen (dirección, horario, teléfono, mapa, reseñas) se ven completos y bien.'],
  ['coherencia', 'Coherencia: mismos colores, botones y estilo en todas las secciones.'],
];

const SISTEMA = `Eres directora de arte. Revisas la propuesta de página web que le vamos a mandar a un negocio que NO la pidió, para decidir si se ve profesional y puede salir sin revisión humana. Juzgas SOLO lo que se ve en las capturas; no inventes problemas.

REGLA MÁS IMPORTANTE: los datos que faltan NO son falla. Muchas veces no tenemos horario, dirección, mapa, reseñas, menú o redes del negocio. Si un dato o una sección no aparece, esa regla es "no_aplica" o "cumple", nunca "falla". Solo es falla lo que la página SÍ muestra y se ve mal, roto o incorrecto: un bloque o tarjeta vacía, un hueco donde debía ir algo, texto de relleno o de ejemplo visible ("lorem ipsum", "undefined", "null", "{{…}}", "Nombre del negocio", "XXX"), una imagen rota o en blanco, un mapa vacío, un horario o teléfono a medias.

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

/** Texto visible de un HTML (sin scripts, estilos, svg ni comentarios). */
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

/** Relleno o datos vacíos visibles en el texto de la página → motivos. */
export function buscarRelleno(html) {
  const t = textoVisible(html);
  const motivos = RELLENOS.filter(([re]) => re.test(t)).map(([, m]) => `se ve ${m}`);
  if (/<img\b[^>]*\ssrc=(""|''|"#"|"undefined"|"null")/i.test(String(html || ''))) motivos.push('hay una imagen sin archivo');
  return motivos;
}

/** Veredicto de una propuesta a partir de lo medido y de la IA. */
export function veredictoOpcion({ tecnicas = [], relleno = [], ia = null }) {
  const reglas = ia?.reglas || {};
  const fallas = REGLAS.filter(([k]) => reglas[k]?.estado === 'falla').map(([k]) => `${k.replace('_', ' ')}: ${reglas[k].motivo || 'no cumple'}`);
  const motivos = [...tecnicas, ...relleno, ...(ia?.roto || []).map((x) => `roto: ${x}`), ...fallas];
  return { ok: Boolean(ia) && !motivos.length, motivos: ia ? motivos : [...motivos, 'no se pudo revisar con IA'] };
}

/** Veredicto del prospecto: aprobada si pasan al menos el mínimo de propuestas (o todas si tiene menos). */
export function veredictoProspecto(opciones, { minimo = minimoOpciones() } = {}) {
  const buenas = opciones.filter((o) => o.ok);
  const necesarias = Math.min(minimo, opciones.length);
  const aprobada = opciones.length > 0 && buenas.length >= necesarias;
  return {
    veredicto: aprobada ? 'aprobada' : 'dudosa',
    ocultar: aprobada ? opciones.filter((o) => !o.ok).map((o) => o.numero) : [],
    buenas: buenas.length, total: opciones.length,
    motivos: opciones.filter((o) => !o.ok).map((o) => `Propuesta ${o.numero}: ${o.motivos.slice(0, 3).join('; ')}`),
  };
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

async function juzgar(o, n, caps, { pedir = pedirJSON } = {}) {
  const contenido = [{ type: 'text', text: `Negocio: ${n.nombre} (${n.giro || n.tipo || 'negocio local'}, Mérida). Propuesta ${o.numero} de su página web.\n\nREGLAS:\n${REGLAS.map(([k, t]) => `- ${k}: ${t}`).join('\n')}` }];
  for (const c of caps) {
    contenido.push({ type: 'text', text: c.vista });
    contenido.push({ type: 'image', source: { type: 'url', url: c.url } });
  }
  const r = await pedir({ system: SISTEMA, contenido, schema: ESQUEMA, model: config.anthropicModel, max_tokens: 1500, timeoutMs: 180000 });
  return r.data;
}

/** Revisa una propuesta: {numero, letra, ok, motivos, reglas, resumen, capturas}. */
export async function revisarOpcion(n, o, deps = {}) {
  const archivo = path.join(DIR_PROPUESTAS, n.token, `${o.letra}.html`);
  const html = await (deps.leer || ((f) => fs.readFile(f, 'utf8')))(archivo).catch(() => null);
  if (!html) return { numero: o.numero, letra: o.letra, ok: false, motivos: ['no se encontró el archivo de la propuesta'], capturas: [] };
  const relleno = buscarRelleno(html);
  const [cel, pc, obj] = await Promise.all([
    (deps.capturas || capturas)(o.url, 390, 3), (deps.capturas || capturas)(o.url, 1366, 2), (deps.objetivas || objetivas)(o.url),
  ]);
  const tecnicas = (obj?.problemas || []).filter((p) => FALLAS_TECNICAS.test(p));
  const caps = [...cel.map((url, k) => ({ vista: `CELULAR, tramo ${k + 1} de ${cel.length} (de arriba hacia abajo)`, url })), ...pc.map((url, k) => ({ vista: `COMPUTADORA, tramo ${k + 1} de ${pc.length}`, url }))];
  let ia = null, error = null;
  if (caps.length) {
    try { ia = await juzgar(o, n, caps, deps); } catch (err) { error = err.message; }
  } else error = 'no se pudieron tomar capturas';
  const v = veredictoOpcion({ tecnicas, relleno, ia });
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

/** Última revisión vigente de un prospecto: mismo juego de propuestas y posterior a su última regeneración. */
export async function revisionVigente(n) {
  await migrarAuto();
  const r = (await pdb.q(`SELECT * FROM prospeccion.revision_auto WHERE negocio_id=$1 AND token=$2 AND NOT prueba ORDER BY creado DESC LIMIT 1`, [n.id, n.token])).rows[0];
  if (!r || (n.regenerado_en && new Date(r.creado) < new Date(n.regenerado_en))) return null;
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
  for (let i = 0; i < lista.length; i += 2) resultados.push(...await Promise.all(lista.slice(i, i + 2).map((o) => revisarOpcion(n, o, deps))));
  const v = veredictoProspecto(resultados);
  const fila = (await pdb.q(`INSERT INTO prospeccion.revision_auto (negocio_id, token, veredicto, buenas, total, ocultar, motivos, opciones, prueba, ms)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [n.id, n.token, v.veredicto, v.buenas, v.total, JSON.stringify(v.ocultar), JSON.stringify(v.motivos), JSON.stringify(resultados), prueba, Date.now() - t0])).rows[0];
  if (!prueba) await pdb.actualizar(n.id, { revision_auto: v.veredicto, revision_auto_en: new Date() });
  return fila;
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
  const { textoWhatsApp, nombreOperadora, celularDe, ligaPropuestas } = await import('./operadora.js');
  const cel = celularDe(n);
  if (!cel) return { ok: false, motivo: 'sin celular válido' };
  const ya = (await pdb.q(`SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp' AND paso=0`, [n.id])).rows[0];
  if (ya) return { ok: false, motivo: 'ya tenía WhatsApp en la fila' };
  const ocultar = [...new Set([...ocultas(n), ...(rev.ocultar || [])])].sort((a, b) => a - b);
  const operadora = nombreOperadora(correo);
  const texto = textoWhatsApp(n, operadora);
  await pdb.actualizar(n.id, { ocultas: ocultar, wa_texto: texto, operadora: correo, revision_estado: 'whatsapp_pendiente' });
  await pdb.q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,$2,'pendiente',$3)`,
    [n.id, cel, JSON.stringify({ texto, variables: { negocio: n.nombre, operadora, liga: ligaPropuestas(n) }, operadora: correo, auto: true, revision_auto: rev.id })]);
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
