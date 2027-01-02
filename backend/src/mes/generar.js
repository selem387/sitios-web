// Publicaciones del mes de un negocio, de punta a punta (22-dic-2026): material real → guiones → videos (publicador →
// video.timewins.ai) → revisión de cada video → calendario. Nada de aquí le escribe al negocio ni publica en sus redes.
// Cada paso queda guardado en prospeccion.meses: un despliegue a medias sigue donde iba, sin repetir lo que ya está.
import { nombreMal, puedeRepetirNombre, trabada } from './voz.js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from '../config.js';
import * as pdb from '../prospectos/db.js';
import { materialDe, fotosUtiles } from './material.js';
import { corregir, escribir, juntar, ordenar, catalogar, retocar, revisar, textoMaterial, fotoClara, norm } from './guion.js';
import { paraSalon, VIDEO, VIDEO_2 } from './belleza.js';
import { acomodarPantallas, esSubtitulo, fotoDeCadaFrase, PANTALLAS_V } from './pantallas.js';
import { anotacion, deGuion, objetivoDe, rechazar, revisarGuion, revisarPieza, SIN_REVISOR } from './revisor.js';
import { apartar, escenaDe, fallasDe, malOidas, noSalio, otraFoto, parteDe, principal, racha, repetirToma } from './arreglo.js';
import { delAnuncio, DISTANCIA, escogerRuta, espaciar, hablaDe, notaFoto, ponerDetalle, POR_NUEVA, repartirFotos, VACIA, CON_ALGO, vertical } from './ruta.js';
import * as Vista from './vista.js';
import { recortarTodas, paraVideo, respetarSujeto, ALTA } from './recorte.js';
import { estorba, porId, verCaras, medirFoto } from './caras.js';
import { armarPieza, conFotoDe, leeEn, letrerosFuera, repartir, vozDe, porClave, pegarSignos, FORMATOS, FOTO_GRANDE } from './plantillas.js';
import { ponerOfertas, escribirOferta, escribirOfertas, una as laOferta } from './ofertas_confirmar.js';
import { alcanza, TOPE_MES, vigente } from './ofertas.js';
import { agendaPara, fechaDe, fechaLocal } from './fechas.js';
import { conFecha } from './fechas_locales.js';
import { escribirLocales, estrenar } from './fechas_mes.js';
import { conLoQueVa, letrasDe, medir, nuevoGasto, sumarGasto, textoGasto } from './gasto.js';
import { poner as ponerResenas } from './resenas.js';
import { encendido } from '../prospectos/automaticos.js';
import { tonoGuardado, tonoParaRegistro } from './tono.js';
import { escribirConIdeas } from './ideas.js';
import { CUANTAS, escribirTendencias, pideFormato, siguio, unaPorSemana } from './tendencias.js';
import { pesosPara } from './resultados.js';
import { resumen } from './aprender.js';

const correr = promisify(execFile);
export const EXTERNO = 'intiviso-prospectos';
/** Sube cuando cambian las reglas de los guiones: los meses que aún no tienen ningún video se vuelven a escribir. */
export const GUION_V = 5;
const RETIRADOS = FORMATOS.filter((f) => f.retirado).map((f) => f.clave);
export const POR_MES = 30, A_LA_VEZ = 3, INTENTOS = 3;
/** Cuántos guiones ve el revisor a la vez. */
const REVISA_A_LA_VEZ = 4;
/** Cuántas vueltas (cada una, unos diez minutos) se espera a quien mira los videos cuando no contesta sobre ninguno. */
const MUDO = 30;
const MERIDA_MS = 6 * 3600e3;

/** El mes que se prepara: el que sigue (hoy es diciembre → enero). */
export function mesSiguiente(ahora = new Date()) {
  const l = new Date(ahora.getTime() - MERIDA_MS);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 1)).toISOString().slice(0, 7);
}
export const diasDe = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).getUTCDate(); };

let listo = null;
export function migrar() {
  listo ||= pdb.q(`CREATE TABLE IF NOT EXISTS prospeccion.meses (
      id            serial PRIMARY KEY,
      negocio_id    int NOT NULL,
      mes           text NOT NULL,                       -- AAAA-MM
      estado        text NOT NULL DEFAULT 'pendiente',   -- pendiente | guiones | videos | listo | error
      publicaciones jsonb NOT NULL DEFAULT '[]',
      fotos         jsonb,                               -- las que sirven, ya miradas
      calendario    text,                                -- token de la página del calendario
      error         text,
      intentos      int NOT NULL DEFAULT 0,
      pedido_en     timestamptz NOT NULL DEFAULT now(),
      latido        timestamptz,
      listo_en      timestamptz,
      enviado_en    timestamptz,                         -- cuándo se le mandaron sus publicaciones
      planes_en     timestamptz,                         -- cuándo se le mandaron los planes
      UNIQUE (negocio_id, mes));
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS guion_v int NOT NULL DEFAULT 1;
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS flotante boolean NOT NULL DEFAULT false; -- las fechas salen de inicio (fechas.js)
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS inicio text;                             -- AAAA-MM-DD: el día que aceptó su página
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS por_revisar boolean NOT NULL DEFAULT false; -- entró solo, antes de aprobar sus propuestas
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS revisado_en timestamptz;                 -- la operadora aprobó las 30: ya las puede ver el negocio
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS revisado_por text;
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS logo text;                               -- con qué logo se hicieron sus videos
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS gasto jsonb NOT NULL DEFAULT '{}';
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS mejoras jsonb;                           -- con qué se escribió: { en, con: [..], van: { ideas: 21, … } } (regenerar.js)
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS ideas jsonb;
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS adelanto jsonb;                          -- primero solo unas pocas, para enseñárselas: { cuantas, listo_en, suelto_en, vueltas }
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS cambios jsonb NOT NULL DEFAULT '[]';     -- lo que pidió el dueño al verlas: [{ dijo, pide, escribe, voz?, colores?, sin?, en }]
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS ruta jsonb;                              -- negocios del anuncio: por dónde se fue según sus fotos (ruta.js): { cual: 'fotos' | 'graficos', buenas, de, minimo, fase, en }
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS detenido jsonb;                          -- tres seguidas se apartaron por lo mismo (arreglo.js, racha): { causa, detalle, dias: [n, n, n], en }. Nada más de ese mes se hace hasta reanudar()
    ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS fotos_dueno jsonb NOT NULL DEFAULT '{}' -- lo que se le pidió y lo que mandó (fotos_dueno.js)`).catch((e) => { listo = null; throw e; });
  return listo;
}

/** Deja encargado el mes de un negocio (no hace nada si ya estaba). → fila */
export async function encargar(negocioId, { mes = mesSiguiente(), flotante = false, inicio = null, porRevisar = false } = {}) {
  await migrar();
  return (await pdb.q(`INSERT INTO prospeccion.meses (negocio_id, mes, flotante, inicio, por_revisar) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (negocio_id, mes) DO UPDATE SET mes=EXCLUDED.mes RETURNING *`, [negocioId, mes, flotante, inicio, porRevisar])).rows[0];
}
/** Sus primeras 30, con fechas desde que acepte. Un negocio que todavía no es cliente tiene un solo bloque, aunque cambie el mes. → fila */
export async function encargarPrimero(n, { porRevisar = false, adelanto = 0 } = {}) {
  await migrar();
  const ya = (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id])).rows[0];
  if (!ya) {
    const f = await encargar(n.id, { flotante: true, porRevisar });
    // Las primeras se hacen aparte y las demás esperan (soltar). Solo si todavía no se escribe ninguna.
    return adelanto ? (await pdb.q(`UPDATE prospeccion.meses SET adelanto=$2 WHERE id=$1 AND publicaciones='[]' AND adelanto IS NULL RETURNING *`, [f.id, JSON.stringify({ cuantas: adelanto })])).rows[0] || f : f;
  }
  // Aprobaron sus propuestas: deja de ir con los que esperan y pasa adelante.
  if (ya.por_revisar && !porRevisar) await pdb.q('UPDATE prospeccion.meses SET por_revisar=false WHERE id=$1', [ya.id]);
  return ya;
}
// En orden: se escriben y se graban varias a la vez, y una guardada vieja que llegara tarde borraría lo nuevo.
const guardando = new Map();
const guardar = (f, { adelanto = null } = {}) => {
  const va = (guardando.get(f.id) || Promise.resolve()).catch(() => {}).then(() => pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado=${adelanto ? "CASE WHEN adelanto->>'suelto_en' IS NOT NULL THEN 'guiones' ELSE $3 END" : '$3'}, error=$4, latido=now(), gasto=$5${adelanto ? ", adelanto=adelanto || $6::jsonb" : ''} WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones), f.estado, f.error || null, JSON.stringify(f.gasto || {}), ...(adelanto ? [JSON.stringify(adelanto)] : [])]));
  guardando.set(f.id, va); va.catch(() => {}).finally(() => { if (guardando.get(f.id) === va) guardando.delete(f.id); });
  return va;
};

/* ---------------- Publicador ---------------- */
async function publicador(metodo, ruta, cuerpo) {
  const clave = process.env.PUBLICADOR_SERVICIO_CLAVE || '';
  if (!clave) throw new Error('falta PUBLICADOR_SERVICIO_CLAVE');
  const r = await fetch(`${config.publicadorUrl}${ruta}`, { method: metodo, headers: { 'x-servicio': clave, 'content-type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(40000) }).catch((e) => { throw e.name === 'TimeoutError' ? Object.assign(new Error('publicador 504: no contestó en 40 segundos'), { status: 504 }) : e; }); // sin esto se contaba como falla del video, se cambiaba de estilo y se pagaba otro
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`publicador ${r.status}: ${String(j.error || j.message || '').slice(0, 200)}`), { status: r.status });
  return j;
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Pide una pieza y espera a que esté. Pedir la misma ref dos veces regresa la misma. */
export async function pieza(n, ref, p, { pedir = publicador, cada = 8000, tope = 70 * 60000 } = {}) {
  const encargo = () => pedir('POST', '/v1/servicio/piezas', { externo: { sistema: EXTERNO, id: String(n.id) }, nombre: n.nombre, ref, ...p });
  // Las tres primeras de un negocio llegan juntas y el publicador intenta darlo de alta tres veces: la que choca se pide otra vez.
  let r = await encargo().catch(async (e) => { if (!/clientes_externo/.test(e.message)) throw e; await espera(Math.min(cada, 1500)); return encargo(); });
  const fin = Date.now() + tope;
  while (r.estado === 'haciendo') {
    if (Date.now() > fin) throw new Error('la pieza tardó demasiado');
    await espera(cada);
    r = await pedir('GET', `/v1/servicio/piezas/${r.id}`).catch((e) => { if (e.status === 404) throw e; return r; });
  }
  if (r.estado !== 'lista' || !r.url) throw new Error(r.error || 'la pieza no salió');
  return r;
}

/* ---------------- Revisión de cada video ---------------- */
/** Revisa el archivo: que se pueda ver, tenga sonido, dure lo normal y no tenga tramos en negro o congelados. → { ok, motivos, cuadros: [rutas] } */
export async function revisarVideo(archivo, dir, { ejecutar = correr } = {}) {
  const motivos = [];
  const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', archivo]);
  const j = JSON.parse(stdout), dur = Number(j.format?.duration) || 0, v = j.streams?.find((s) => s.codec_type === 'video');
  if (!v) return { ok: false, motivos: ['no tiene imagen'], cuadros: [], duracion: dur };
  if (!j.streams.some((s) => s.codec_type === 'audio')) motivos.push('no tiene sonido');
  if (dur < 6 || dur > 60) motivos.push(`dura ${dur.toFixed(1)} segundos`);
  if (Math.min(v.width, v.height) < 720) motivos.push(`mide ${v.width}x${v.height}`);
  const { stderr } = await ejecutar('ffmpeg', ['-hide_banner', '-i', archivo, '-vf', 'scale=270:-2,blackdetect=d=1.2:pix_th=0.06', '-af', 'volumedetect', '-f', 'null', '-'], { maxBuffer: 20e6 });
  if (/black_start/.test(stderr)) motivos.push('tiene un tramo en negro');
  const vol = /mean_volume: (-?[\d.]+) dB/.exec(stderr);
  if (vol && Number(vol[1]) < -45) motivos.push('casi no se oye');
  const cuadros = [];
  for (const [i, x] of CUADROS.entries()) {
    const s = path.join(dir, `c${i}.jpg`);
    await ejecutar('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0.5, Math.min(dur - 0.4, dur * x))), '-i', archivo, '-frames:v', '1', '-vf', 'scale=720:-2', '-q:v', '3', s]).then(() => cuadros.push(s)).catch(() => {});
  }
  return { ok: !motivos.length, motivos, cuadros, duracion: dur };
}

/** La IA mira cuatro cuadros: que se lea, que nada esté cortado y que las fotos vayan con lo que dice. */
// "una" no está: es como queda "uña" sin su tilde.
const VACIAS = new Set('de del la el los las un unos con en y o a al para por tu tus su sus mi que se lo'.split(' ')), raiz = (w) => (w.length > 3 ? w.replace(/e?s?$/, '') : w);
export async function mirar(p, cuadros, m, { pedir } = {}) {
  pedir ||= (await import('../entrevista/claude.js')).pedirJSON;
  const imgs = await Promise.all(cuadros.map(async (c) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await fs.readFile(c)).toString('base64') } })));
  const r = await pedir({
    system: (m.belleza ? (t) => paraSalon(t, VIDEO) : String)(`Revisas un video corto antes de enseñárselo al dueño del negocio. Ves cuatro cuadros en orden (el último es el cierre). Marca SOLO fallas que el dueño notaría:
- letras cortadas por la orilla, encimadas o que no se leen por el color;
- una foto rota, en blanco, muy borrosa o deformada; logo de otro negocio;
- el texto en pantalla nombra un platillo o producto concreto y la foto que lo acompaña muestra claramente otro (dice "tacos" y se ve una pizza). Las preguntas, invitaciones, bromas, bandos ("equipo croqueta"), horarios, momentos del día ("temprano", "a media mañana"), direcciones y "escríbenos" no se comparan con la foto;${m.vegano ? '\n  el negocio es vegano: lo que parece carne, queso o huevo es vegetal, no lo marques;' : ''}
- faltas de ortografía en pantalla.
Un cuadro a media transición, una palabra a medio aparecer, los bordes propios de un estilo (marco, polaroid, franjas de cine) o los subtítulos NO son fallas: abajo salen de dos o tres palabras a la vez, así que una frase incompleta ("hojas grandes de") es normal, y las letras blancas con borde negro sobre la foto, o sobre el borde de un marco o polaroid, sí se leen y no están cortadas. "Cortada" es solo la letra a la que le falta un pedazo. Si todo está bien, ok es true.`),
    contenido: [...imgs, { type: 'text', text: `Negocio: ${m.nombre} (${m.giro}). Formato: ${porClave.get(p.formato)?.nombre}. Textos en pantalla: ${p.escenas.map(leeEn).join(' | ')}. Voz: ${p.escenas.map((e) => e.voz).join(' ')} Cierre: ${p.cta.titulo}. ${p.cta.accion}` }],
    schema: { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' }, fallas: { type: 'array', items: { type: 'object', required: ['falla', 'tipo'], properties: { falla: { type: 'string' }, tipo: { type: 'string', enum: ['foto_no_corresponde', 'hora_del_dia', 'forma'], description: 'foto_no_corresponde: nombra algo que la foto claramente no es o no tiene; hora_del_dia: lo que se ve no parece de esa hora, pero el texto no nombra otra cosa; forma: letras, colores, recortes' } } } } } }, max_tokens: 700, timeoutMs: 90000,
  });
  const marcadas = Array.isArray(r.data?.fallas) ? r.data.fallas : [r.data?.fallas].filter(Boolean);
  // "El texto 'aparece el de' está incompleto" (Korean Grill, 23-dic-2026): era el subtítulo a la mitad de la frase.
  let l = marcadas.filter((x) => !esSubtitulo(x?.falla || x, p)).slice(0, 4);
  if (r.data?.ok !== false || (marcadas.length && !l.length)) return { ok: true, motivos: [], falso: false };
  // El revisor a veces ve letras cortadas que están completas (23-dic-2026, "Directo sobre la cebolla"): cada falla se mira otra vez
  // y solo cuenta si se confirma. Hacer el video de nuevo tarda minutos; volver a mirar, segundos.
  if (l.length) {
    const c = await pedir({ system: (m.belleza ? (t) => paraSalon(t, VIDEO_2) : String)(`Otro revisor marcó fallas en un video y suele equivocarse. Mira los cuadros con calma, una falla a la vez.
- lee: lo que de verdad se lee en ese lugar del cuadro, letra por letra.
- nombra: el producto o servicio concreto que dice el texto de ese cuadro, copiado tal cual; vacío si no nombra ninguno (una dirección, una hora, una pregunta o una invitación no nombran ninguno).
- cierta: true solo si la falla se ve sin ninguna duda. Si las letras están completas, aunque queden cerca de una orilla, sobre una franja o sobre la foto, es false. Los subtítulos que salen de dos o tres palabras no son falla.
- Que el texto nombre algo que la foto no muestra es cierta solo si nombra un platillo o producto concreto y ese cuadro muestra claramente otro. Una pregunta, una invitación, una broma, un horario o un momento del día no tienen que verse en la foto, y que lo que se ve no sea típico de esa hora no es falla.${m.vegano ? ' El negocio es vegano: lo que parece carne es vegetal.' : ''}`),
      contenido: [...imgs, { type: 'text', text: `Fallas marcadas:\n${l.map((x, i) => `${i + 1}. ${x?.falla || x}`).join('\n')}` }],
      schema: { type: 'object', required: ['revision'], properties: { revision: { type: 'array', items: { type: 'object', required: ['numero', 'lee', 'cierta'], properties: { numero: { type: 'number' }, lee: { type: 'string' }, nombra: { type: 'string' }, cierta: { type: 'boolean' } } } } } }, max_tokens: 900, timeoutMs: 90000 }).catch(() => null);
    const v = Array.isArray(c?.data?.revision) ? c.data.revision : null;
    // "La calle 37" sobre un platillo no es mentira: si no nombra nada que se pueda comparar con la foto (o lo que dice que nombra no está escrito), se anota y sale (Kiiwik, 30-dic-2026).
    const escrito = norm(p.escenas.flatMap((e) => [e.pantalla, e.voz]).join(' ')), dichas = new Set(escrito.split(' ').map(raiz)), nada = (x) => typeof x?.nombra === 'string' && !norm(x.nombra).split(' ').some((w) => w && !VACIAS.has(w) && dichas.has(raiz(w)));
    if (v) l = l.map((x, i) => ({ x, y: v.find((y) => Number(y.numero) === i + 1) })).filter(({ y }) => y?.cierta !== false).map(({ x, y }) => (x?.tipo === 'foto_no_corresponde' && nada(y) ? { ...x, tipo: 'forma' } : y?.nombra && typeof x === 'object' ? { ...x, nombra: y.nombra } : x));
    if (!l.length) return { ok: true, motivos: [], falso: false };
  }
  // Solo se rechaza lo que sería mentira: nombrar algo que la foto no es. Lo de forma queda anotado para el equipo: los textos y los
  // estilos los pone el código, y este revisor "vio" letras cortadas, una foto rota y "enormees" en cuatro videos que estaban bien.
  // "No es típico de desayuno (…) podría generar confusión" (Kiiwik, 30-dic-2026) es una opinión, no algo que la foto desmienta: va en hora_del_dia.
  const graves = l.filter((x) => x?.tipo === 'foto_no_corresponde'), forma = l.filter((x) => x?.tipo !== 'foto_no_corresponde').map((x) => String(x?.falla || x)).join('; ');
  return { ok: !graves.length, motivos: graves.map((x) => String(x?.falla || x)), falso: graves.length > 0, ...(graves.length ? { fallas: graves.map((x) => ({ detalle: String(x?.falla || x), nombra: x?.nombra || '' })) } : {}), ...(forma ? { aviso: `por revisar: ${forma}`.slice(0, 300) } : {}) };
}

const PALABRAS = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-zñ]{3,}/g) || [];
/** "Doce y media del día de la noche": la voz leyó mal la hora. Desde plantillas.js (horasDichas) se le manda con letra. */
export const HORA_MAL = /\bdel? (?:medio)?d[ií]a (?:de|en) la (?:noche|madrugada|tarde|ma[ñn]ana)\b/i;
const HORA_VECES = 3;
/** Lo que se oyó contra lo que se escribió: que no falte ni sobre. Las cifras no cuentan (se dicen con letra y se transcriben con número). → [motivos] */
export function compararVoz(p, oido) {
  const guion = PALABRAS([...p.escenas.map((e) => e.voz), p.cta.voz].join(' ')), dicho = PALABRAS(oido), quedan = new Map();
  for (const x of dicho) quedan.set(x, (quedan.get(x) || 0) + 1);
  const estan = guion.filter((x) => { const n = quedan.get(x) || 0; if (n) quedan.set(x, n - 1); return n; }).length;
  const de = estan / Math.max(1, guion.length), sobran = dicho.length - estan;
  // En los montajes la voz la acorta video.timewins.ai para que quepa en las fotos: basta con que diga la mitad y no agregue nada.
  return [...(de < (porClave.get(p.formato)?.tipo === 'plantilla' ? 0.5 : 0.7) ? [`la voz dice ${Math.round(de * 100)}% de lo escrito`] : []), ...(sobran > Math.max(8, guion.length * 0.4) ? ['la voz dice cosas que no están en el guion'] : []), ...(HORA_MAL.test(oido || '') ? ['la voz dice mal la hora'] : []), ...(trabada(p, oido) ? [`la voz se traba en "${trabada(p, oido)}"`] : [])];
}
/** Escucha el video y devuelve lo que dice, o null si no hay con qué transcribir. */
const oir = async (url) => (await (await import('../entrevista/claude.js')).transcribirAudio(url))?.texto || null;

async function guardarImagen(ruta) {
  const dir = path.join(config.dataDir, 'chat'), nombre = `${crypto.randomBytes(12).toString('base64url').replace(/_/g, '-')}.jpg`;
  await fs.mkdir(dir, { recursive: true });
  await fs.copyFile(ruta, path.join(dir, nombre));
  return `${config.publicUrl}/chat/archivos/${nombre}`;
}

/**
 * Qué escena da la foto de cada día en el calendario: la menos usada y nunca la de los días de al lado, para que el mes no se
 * vea repetido. Respeta la que ya tenga su video. Deja `portada` (número de escena) en cada publicación.
 */
export function ponerPortadas(pubs) {
  const uso = new Map(), orden = pubs.filter((p) => p.escenas?.length).sort((a, b) => a.dia - b.dia), fotoDe = (p) => String(p.escenas[p.portada]?.foto);
  for (const [i, p] of orden.entries()) {
    if (p.ruta === 'graficos') { if (!(p.video && p.portada != null)) p.portada = Math.max(0, p.formato ? conFotoDe(p, p.formato) : 0); continue; } // solo una escena trae foto
    if (!(p.video && p.portada != null)) {
      const cerca = orden.slice(Math.max(0, i - 3), i).map(fotoDe);
      const nota = (k) => { const f = String(p.escenas[k].foto); return (uso.get(f) || 0) * 10 + (f === cerca.at(-1) ? 1000 : cerca.includes(f) ? 25 : 0) + (k === 1 ? 0 : k === 0 ? 2 : 1); };
      p.portada = p.escenas.map((_, k) => k).sort((a, b) => nota(a) - nota(b))[0];
    }
    uso.set(fotoDe(p), (uso.get(fotoDe(p)) || 0) + 1);
  }
  return pubs;
}
const CUADROS = [0.12, 0.4, 0.68, 0.95];
/** El cuadro del video donde sale esa escena (el último es el cierre y no sirve de portada). */
export const cuadroDe = (p) => { const t = ((p.portada ?? 1) + 0.5) / ((p.escenas?.length || 3) + 1); return CUADROS.slice(0, 3).reduce((m, x, i, l) => (Math.abs(x - t) < Math.abs(l[m] - t) ? i : m), 0); };

const huella = (p) => crypto.createHash('sha1').update(JSON.stringify([p.texto, (p.escenas || []).map((e) => [String(e.foto), e.pantalla, e.voz, ...(e.cifra ? [e.cifra] : []), ...(e.items?.length ? e.items : [])]), p.cta?.titulo, p.cta?.voz])).digest('hex');
/** Se escriben varias en una sola petición: las que se rehacen con lo que pidió el dueño o con sus fotos nuevas. */
const DE_JUNTAS = (p) => p.estado === 'reescribir' && Boolean(p.retoca || p.en_lote || p.por_fotos);
/** Le falta escribirse, corregirse o que la apruebe el revisor. */
const cruda = (p) => p.estado === 'reescribir' || (p.estado === 'pendiente' && p.escenas?.length > 0 && !pasoGuion(p));
/** video.timewins.ai hace uno a la vez: los negocios del anuncio que coincidan se turnan, aunque vayan por carriles distintos. */
let turno = Promise.resolve();
const enTurno = (hacer) => { const va = turno.then(hacer); turno = va.catch(() => {}); return va; };
/** ¿El revisor (revisor.js) aprobó este guion, tal como está ahora? */
const pasoGuion = (p) => Boolean(p.revisor?.de_antes || (p.revisor?.guion && p.revisor.guion === huella(p)));
/** Pone en sus lugares textos que escribió y aprobó una persona (textos: [{ n, angulo, tema, fuente, escenas, cta, texto, formato? }]): van directo a su video. Si ya tenían uno se queda por si el nuevo no sale. Las demás no se tocan. Cambia pubs. → los n que cambió */
export function ponerAMano(pubs, textos) {
  const por = new Map(textos.map(({ n, ...x }) => [n, x])), van = pubs.filter((p) => por.has(p.n));
  for (const p of van) {
    const { anterior: _, ...antes } = structuredClone(p), tenia = p.estado === 'lista' && p.video;
    for (const k of ['video', 'imagen', 'oido', 'aviso', 'anterior', 'portada', 'pantallas', 'revisor', 'fijo', 'espera', 'motivo', 'ultimo', 'nota', 'en_lote', 'queda', 'objetivo', 'oferta', 'tendencia', 'fecha_local']) delete p[k];
    Object.assign(p, structuredClone(por.get(p.n)), { estado: 'pendiente', formato: por.get(p.n).formato || null, intentos: 0, sin: [], version: (p.version || 0) + 1 }, tenia ? { anterior: antes } : {});
    p.a_mano = huella(p); anotacion(p).guion = p.a_mano;
  }
  return van.map((p) => p.n);
}
/** ¿Su texto, tal como está ahora, lo escribió una persona? */
const deUnaPersona = (p) => Boolean(p.a_mano) && p.a_mano === huella(p);
/** No salió: se queda la que ya tenía o, si no había, se aparta con su causa y se sigue con las demás. */
const noSale = (p, motivo = p.motivo, causa = p.revisor?.causa || 'otro') => (p.anterior ? volver(p) : apartar(Object.assign(p, { motivo }), causa, motivo));
const cerrar = (p) => { delete p.anterior; delete p.fijo; delete p.retocada; };
/** El publicador caído o sin la ruta no es culpa de la publicación: no le gasta intentos y se sigue después. */
const CAIDO = /publicador (404|5\d\d)|fetch failed|falta PUBLICADOR/;
const corta = (x) => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 4);
/** Lo que cambia el video sin cambiar el guion (otra toma, otra letra, otro encuadre): también va en la referencia. */
const acabado = (p) => { const l = [p.tomas, p.letra, p.caja, p.escenas.map((e) => e.encuadre?.url)]; return l[0] || l[1] || l[2] || l[3].some(Boolean) ? `-${corta(l)}` : ''; };
const conSuEstilo = (p, m, junto = []) => { p.formato = repartir([p], { fotos: m.fotos.length, desde: p.n + (p.intentos || 0), caras: porId(m.fotos), junto })[0]; };
/** Cambió su foto o su acomodo, no sus palabras: el guion que ya aprobó el revisor sigue aprobado. */
const sinTocarGuion = (p, cambio) => { const paso = pasoGuion(p), r = cambio(); if (paso && p.revisor.guion) p.revisor.guion = huella(p); return r; };

/**
 * En un video de texto animado: otra foto que sí muestre lo que dice la escena donde sale, no la que llevan las de al lado (pubs). Si no hay, primero se corrige la frase para que vaya
 * con la que tiene (2-ene-2027: antes se quedaba sin foto), una sola vez; si tampoco así, sale sin ninguna. Cambia p. → ¿quedó arreglado sin tocar las palabras?
 */
function otroDetalle(p, m, pubs, junto = [], { corregir: puede = true } = {}) {
  const cerca = new Set(pubs.filter((x) => x !== p && x.detalle && Math.abs(x.n - p.n) < DISTANCIA).map((x) => String(x.escenas?.[0]?.foto)));
  const i = Math.max(0, conFotoDe(p)), e = p.escenas[i], otra = otraFoto(p, i, { ...m, fotos: m.fotos.filter((x) => !cerca.has(String(x.id))) }, { cita: `${e.pantalla} ${e.voz}` });
  if (!otra && puede && !p.foto_no) { p.foto_no = true; return false; }
  for (const x of p.escenas) { x.no_va = [...new Set([...(x.no_va || []), String(e.foto)])]; if (otra) x.foto = String(otra.id); delete x.encuadre; }
  p.detalle = Boolean(otra); delete p.vista; delete p.portada; conSuEstilo(p, m, junto);
  return true;
}
/**
 * Arregla la parte que falló, y solo esa (arreglo.js): otra toma de la voz, otra foto en esa escena u otro acomodo. → las fallas que además piden cambiar palabras.
 * soloVideo: el guion lo escribió una persona y no se toca.
 */
function arreglarVideo(p, m, fallas, { oido = p.oido, junto = [], soloVideo = false, todas = [] } = {}) {
  const texto = [], veces = Math.max(0, (p.intentos || 1) - 1); let acomodo = false;
  for (const f of fallas) {
    const parte = parteDe(f, { cual: 'pieza', veces });
    if (parte === 'voz') { repetirToma(p, f.cuales || malOidas(p, oido)); continue; }
    if (parte === 'foto' && p.ruta === 'graficos') { if (!sinTocarGuion(p, () => otroDetalle(p, m, todas, junto, { corregir: !soloVideo }))) texto.push(f); continue; }
    const i = parte === 'foto' ? escenaDe(p, f) : null, otra = typeof i === 'number' && !soloVideo && otraFoto(p, i, m, { nombra: f.nombra, cita: f.cita || '' });
    if (otra) { const e = p.escenas[i]; sinTocarGuion(p, () => { e.no_va = [...(e.no_va || []), String(e.foto)]; e.foto = String(otra.id); delete e.encuadre; }); } else if (parte === 'acomodo' || soloVideo) acomodo = true; else texto.push(f);
  }
  if (acomodo) { p.sin = [...new Set([...(p.sin || []), p.formato])]; delete p.letra; delete p.caja; for (const e of p.escenas) delete e.encuadre; conSuEstilo(p, m, junto); }
  return texto;
}
const D_VIDEO = { oir: (u) => oir(u), guardarImagen: (r) => guardarImagen(r), bajar: async (u, a) => { const r = await fetch(u, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(`video ${r.status}`); await fs.writeFile(a, Buffer.from(await r.arrayBuffer())); } };
/** Le falló quien hace el video (no la publicación, si está caído): se intenta con otro acomodo y a la tercera se aparta. */
function noSeHizo(p, m, e, junto) {
  p.motivo = String(e.message).slice(0, 400);
  if (CAIDO.test(p.motivo)) { p.intentos -= 1; delete p.va; p.estado = 'pendiente'; return p; }
  delete p.va;
  if (p.intentos >= INTENTOS) return noSale(p, p.motivo, 'otro');
  p.estado = 'pendiente'; p.sin = [...new Set([...(p.sin || []), p.formato])]; conSuEstilo(p, m, junto);
  return p;
}
/**
 * Pide el video y espera a que esté. Queda anotado (p.en_revision) para que un reinicio lo revise sin pedirlo ni pagarlo otra vez. Cambia `p`. → ¿ya hay qué revisar?
 */
export async function pedirVideo(n, mes, p, m, { colores, deps = {}, junto = [] } = {}) {
  // La huella del guion va en la referencia: el publicador devuelve el video que ya tiene de esa referencia, y con otro texto debe hacer otro.
  const ref = `${mes}-${String(p.n).padStart(2, '0')}-${p.formato}${p.version ? `-v${p.version}` : ''}-${huella(p).slice(0, 6)}${acabado(p)}`;
  if (p.va !== ref) p.intentos = (p.intentos || 0) + 1; // se reinició a medio video: es el mismo intento
  p.va = ref;
  try {
    const r = await (deps.pieza || pieza)(n, ref, armarPieza(p, p.formato, m, { colores, voz: vozDe(n.folio, pedido(m.cambios, 'voz')) }));
    p.ultimo = r.url; p.en_revision = { url: r.url, ref }; delete p.va;
    return true;
  } catch (e) { noSeHizo(p, m, e, junto); return false; }
}
/**
 * Revisa el video que ya está hecho. Si no pasa, se corrige solo la parte que falló, con la misma idea; a la tercera se aparta con su causa. Solo queda lista si la aprueba el revisor. Cambia `p`.
 * estricta: nadie la ve antes que el dueño (llegó por el anuncio); en los demás meses, al último intento la decide el revisor y queda anotada para la operadora.
 */
export async function revisarUna(n, p, m, { deps = {}, aMano = false, revisada = false, estricta = false, junto = [], todas = [] } = {}) {
  const D = { revisarVideo, mirar, revisarPieza, ...D_VIDEO, ...deps }, { url } = p.en_revision, dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mes-'));
  // Agotó sus intentos o se corrige. Las palabras las escribe preparar (reescribe) con lo que falló.
  const noPasa = (fallas, motivos, cual) => {
    delete p.en_revision; delete p.ultimo; const causa = principal(fallas);
    if (cual === 'pieza') { rechazar(p, motivos, 'pieza', { escribir: false }); if (p.revisor.agotada) return noSale(p, p.motivo, causa); } else p.motivo = motivos.join('; ').slice(0, 400) || 'no pasó la revisión';
    if (p.intentos >= INTENTOS) return noSale(p, p.motivo, causa);
    const texto = arreglarVideo(p, m, fallas, { junto, soloVideo: aMano, todas });
    p.estado = 'pendiente';
    if (texto.length) mandarCorregir(p, texto, motivos);
    return p;
  };
  try {
    const archivo = path.join(dir, 'v.mp4');
    await Promise.resolve(D.bajar(url, archivo)).catch((e) => { throw Object.assign(e, { sin_bajar: true }); });
    const t = await D.revisarVideo(archivo, dir);
    // Si solo esperaba al revisor, lo que ya se miró y se oyó de este mismo video no se paga otra vez.
    const ya = p.espera?.url === url ? p.espera : null; delete p.espera;
    // Las escenas que salieron sin letrero para no tapar una cara (caras.js) no se buscan en pantalla.
    const fuera = letrerosFuera(p, p.formato, m), visto = fuera.length ? { ...p, escenas: p.escenas.map((x, i) => (fuera.includes(i) ? { ...x, pantalla: '' } : x)) } : p;
    const v = ya ? ya.v : t.ok && t.cuadros.length ? await D.mirar(visto, t.cuadros, m).catch((e) => ({ ok: true, motivos: [], aviso: `no se pudo mirar: ${e.message}` })) : { ok: t.ok, motivos: [] };
    // Los guiones escritos a mano ya se compararon foto por foto: lo que marque el revisor se anota y no se hace el video otra vez.
    // (Rechazó "Tocino ahumado y quesos" porque la foto no probaba el plural.)
    // Si la operadora las revisa, que el texto y la foto no casen se le dice a ella.
    // Los que llegan por el anuncio salen sin ella: ahí esa escena se corrige (revisada: false).
    if ((aMano || (revisada && v.falso)) && !v.ok && v.motivos?.length) Object.assign(v, { ok: true, falso: false, aviso: `${aMano ? 'por revisar' : 'fíjate'}: ${v.motivos.join('; ')}`.slice(0, 300), motivos: [] });
    p.oido = ya ? ya.oido : t.ok ? await Promise.resolve(D.oir(url)).catch(() => null) : null;
    const voz = p.oido ? compararVoz(p, p.oido) : [];
    // Dijo mal su nombre (voz.js): esa frase se graba otra vez, diciéndole cómo leerlo, una sola vez y en pocas por negocio (puedeRepetirNombre). Si no, sale y queda anotado.
    const nombre = p.oido && !aMano ? nombreMal(p, m.nombre, p.oido) : null, malNombre = nombre && `la voz dice "${nombre.oyo}" en vez de "${nombre.nombre}"`, repite = nombre && !p.nombre_otra && p.intentos < INTENTOS && puedeRepetirNombre(todas.filter((x) => x !== p));
    if (p.nombre_otra && p.oido) p.nombre_otra = nombre ? 'mal' : 'bien';
    if (repite) { p.nombre_otra = 'va'; voz.push(malNombre); } // si ya no toca, sale y queda anotado al final; al revisor no se le dice, porque con eso rechazaba la pieza y se pagaba otra
    if (voz.length) v.ok = false;
    const motivos = [...t.motivos, ...v.motivos, ...voz];
    // Al último intento se queda con lo que salió si el archivo está bien, y queda anotado para que lo vea la operadora. Si lo que
    // dice no es lo que se ve en la foto, no: es preferible una publicación menos que una falsa. Si nadie la ve antes que el dueño, tampoco.
    if (!t.ok || (!v.ok && (p.intentos < INTENTOS || v.falso || estricta))) {
      const deFoto = v.fallas?.length ? v.fallas : v.motivos.map((detalle) => ({ detalle }));
      return noPasa([...t.motivos.map((detalle) => ({ causa: /sonido|se oye/.test(detalle) ? 'voz' : 'otro', detalle })), ...deFoto.map((x) => ({ causa: v.falso ? 'foto' : 'otro', ...x })), ...voz.map((detalle) => ({ causa: 'voz', detalle, ...(repite && detalle === malNombre ? { cuales: nombre.cuales } : {}) }))], motivos, 'mirada');
    }
    // El revisor ve la pieza completa, con lo que notaron las otras revisiones, y decide. Sin su respuesta la pieza espera, ya hecha.
    const q = await D.revisarPieza(visto, t.cuadros, m, { oido: p.oido, vistas: [v.aviso, v.ok ? '' : motivos.join('; ')].filter(Boolean) }).catch((e) => { console.error(`[mes] revisor: ${e.message}`); return null; });
    if (!q) { p.espera = { url, v, oido: p.oido }; p.motivo = SIN_REVISOR; p.estado = 'pendiente'; return p; }
    // Un guion escrito a mano ya lo aprobó una persona: de esos solo cuenta lo que falla del video; lo demás se anota.
    if (!q.aprobada && aMano && q.fallas?.length && q.fallas.every(deGuion)) { v.aviso ||= `por revisar: ${q.motivos.join('; ')}`.slice(0, 300); q.aprobada = true; }
    if (!q.aprobada) return noPasa(fallasDe(q), q.motivos, 'pieza');
    Object.assign(anotacion(p), { pieza: true }); delete p.revisor.mudo;
    Object.assign(p, { video: url, imagen: await D.guardarImagen(t.cuadros[cuadroDe(p)] || t.cuadros[0]), duracion: Math.round(t.duracion * 10) / 10, pegado: true, estado: 'lista', aviso: (v.ok ? v.aviso : motivos.join('; ')) || (nombre ? `por revisar: ${malNombre}` : null), motivo: null, hecha_en: new Date().toISOString() });
    for (const k of ['ultimo', 'en_revision', 'no_bajo']) delete p[k];
    // Sin haberla oído todavía puede volver a hacerse (preparar, al final): hasta entonces conserva la de antes y su texto.
    if (p.oido) cerrar(p);
  } catch (e) {
    // No se pudo bajar: el video ya está hecho. Se pide otra vez con su misma referencia, que regresa el mismo.
    const ref = p.en_revision?.ref; delete p.en_revision;
    if (e.sin_bajar && (p.no_bajo || 0) < INTENTOS) { p.no_bajo = (p.no_bajo || 0) + 1; if (ref) p.va = ref; p.estado = 'pendiente'; p.motivo = String(e.message).slice(0, 400); } else noSeHizo(p, m, e, junto);
  } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
  return p;
}
/** Deja anotado qué palabras se corrigen y por qué; las escribe preparar (reescribe). La idea, el tema y lo demás se quedan. */
function mandarCorregir(p, fallas, motivos, { cual = 'pieza', toca = null } = {}) {
  const de = anotacion(p), antes = { pieza_no: de.pieza_no, guion_no: de.guion_no, motivos: de.motivos }, motivo = p.motivo;
  Object.assign(de, { pieza_no: 0, guion_no: 0 });
  rechazar(p, motivos, cual === 'pieza' ? 'pieza' : 'guion', { fallas, ...(toca ? { toca } : {}) });
  // Ese intento ya se contó (o no cuenta: todavía no se hacía el video).
  Object.assign(de, antes); p.motivo = motivo;
}
/** Hace el video de una publicación y lo revisa. Cambia `p`. */
export async function hacerUna(n, mes, p, m, o = {}) {
  if (p.espera && !p.en_revision) p.en_revision = { url: p.espera.url };
  if (!p.en_revision && !await pedirVideo(n, mes, p, m, o)) return p;
  return revisarUna(n, p, m, o);
}

/* ---------------- Todo el mes ---------------- */
export async function coloresDelNegocio(m, e) {
  const b = e?.brief?.marca || {};
  const lista = [b.colores, b.paleta].flatMap((x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : [])).filter((x) => /^#[0-9a-f]{6}$/i.test(x));
  if (lista.length >= 2) return lista;
  if (!m.logo) return lista;
  const c = await (await import('../generador/materiales.js')).coloresDeUrl(m.logo).catch(() => []);
  return [...lista, ...(c || []).map((x) => (typeof x === 'string' ? x : x?.hex)).filter(Boolean)];
}
/**
 * video.timewins.ai tiene dos filas: una para los videos con estilo de fotos y otra para los animados y los montajes. El 23-dic la
 * primera se quedó trabada y detuvo todo; por eso uno de los tres solo toma de la segunda y sigue avanzando aunque la otra no se mueva.
 */
export function tomarDe(cola, soloAnimados) {
  const animado = (p) => porClave.get(p.formato)?.tipo !== 'video_spec', i = cola.findIndex((p) => animado(p) === soloAnimados);
  if (i >= 0) return cola.splice(i, 1)[0];
  return soloAnimados ? undefined : cola.shift();
}
/** Los pasos del mes, anotando lo que gasta cada uno. Lo que ya venga en deps (las pruebas) se respeta. */
export function conMedidor(deps, g) {
  const pedir = medir(g), hacer = deps.pieza || pieza, oye = deps.oir || oir;
  // Las pruebas que ponen sus propias fotos no preguntan dónde están las caras.
  const falso = Boolean(deps.escribir || deps.pieza), corrige = deps.escribir ? async (p, m, o) => { const r = await deps.escribir(m, { cuantas: 1, previas: [], nota: o.pedido || '', corrige: p, toca: o.toca, motivos: o.motivos, log: o.log }), g = r.publicaciones?.[0]; return g ? juntar(p, g, o.toca) : null; } : (p, m, o) => corregir(p, m, { ...o, pedir });
  return { corregir: corrige, previa: falso || Vista.modo() === 'no' ? null : (p, m, o) => Vista.previa(p, m, { ...o, pedir }), verCaras: deps.catalogar ? async () => 0 : (fotos, o) => verCaras(fotos, { ...o, pedir }), catalogar: (m) => catalogar(m, { pedir }), escribir: (m, o) => escribir(m, { ...o, pedir }), escribirIdeas: (m, o) => escribirConIdeas(m, { ...o, pedir }), medirFoto: deps.catalogar ? null : medirFoto, recortar: deps.catalogar ? null : paraVideo, retocar: deps.escribir ? async () => [] : (ps, m, pide, o) => retocar(ps, m, pide, { ...o, pedir }), mirar: (p, c, m) => mirar(p, c, m, { pedir }), seguir: (p, t) => siguio(p, t, { pedir }), acomodar: (ps, m, o) => acomodarPantallas(ps, m, { ...o, pedir }), resenas: (m, n, o) => ponerResenas(m, n, { ...o, pedir }), revisarGuion: (p, m, o) => revisarGuion(p, m, { ...o, pedir }), revisarPieza: (p, c, m, o) => revisarPieza(p, c, m, { ...o, pedir }), ...deps,
    pieza: async (n, ref, p) => { const r = await hacer(n, ref, p); g.piezas += 1; g.letras += letrasDe(p); return r; },
    oir: async (u) => { const t = await oye(u); if (t) g.minutos_oidos += 0.26; return t; } };
}
const enMarcha = new Set(), materiales = new WeakMap(), manos = new WeakMap(), vivos = new Map(); // vivos: la fila con la que trabaja preparar(), para que un pedido que llega a medias no se pierda al guardar
/** Los que se están haciendo en este momento. */
export const haciendose = () => [...enMarcha];
/** Guiones escritos y revisados a mano para enero de 2027 (mes/escritos/<folio>.json). Si los hay, la IA no escribe los suyos. */
export async function escritosDe(folio, mes = '2027-01') {
  if (!/^[a-z0-9]+$/.test(folio) || mes !== '2027-01') return [];
  return JSON.parse(await fs.readFile(new URL(`./escritos/${folio}.json`, import.meta.url), 'utf8').catch(() => '[]'));
}

/** Cambia si cambian los guiones escritos a mano o si se retira un formato (hay que hacer otra vez esos videos). */
export const versionDe = (aMano) => GUION_V * 1e6 + (aMano.length ? 1 + parseInt(crypto.createHash('sha1').update(JSON.stringify([aMano, RETIRADOS])).digest('hex').slice(0, 8), 16) % 999999 : 0);
/** Se corrigió un guion escrito a mano cuando ya había videos: solo esas publicaciones se hacen otra vez, en su mismo día. Las que el equipo mandó rehacer y las de una fecha local no se tocan. → [n] */
export function cambiarGuiones(pubs, aMano, m, L = () => {}) {
  const estan = new Set(pubs.map(huella)), valen = new Set(aMano.map(huella)), nuevos = aMano.filter((p) => !estan.has(huella(p))), n = [];
  for (const p of pubs.filter((x) => !valen.has(huella(x)) && !x.rehecha && !x.fecha_local)) {
    const i = Math.max(0, nuevos.findIndex((x) => x.tema === p.tema)), g = nuevos[i];
    if (!g) break;
    nuevos.splice(i, 1);
    const mal = revisar(g, m, { previas: pubs.filter((x) => x !== p) });
    if (mal.length) { L(`a mano no pasa "${g.tema}": ${mal.join('; ')}`); continue; }
    const base = { n: p.n, dia: noSalio(p) ? null : p.dia, formato: porClave.get(p.formato)?.retirado ? repartir([g], { fotos: m.fotos.length, desde: p.n })[0] : p.formato };
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, { estado: 'pendiente' }, structuredClone(g), base);
    n.push(p.n);
  }
  // Un video hecho con un formato que ya se retiró se hace otra vez con otro: mismo guion, mismo día.
  for (const p of pubs.filter((x) => x.estado === 'lista' && !x.rehecha && porClave.get(x.formato)?.retirado)) {
    p.formato = repartir([p], { fotos: m.fotos.length, desde: p.n })[0];
    quitarVideo(p, { estado: 'pendiente' });
    n.push(p.n);
  }
  return n;
}
/** Un mes ya terminado cuyos guiones se corrigieron vuelve a la cola, si todavía no se le envió al negocio. */
export async function reabrirCorregidos(folios, { mes = '2027-01', leer = escritosDe } = {}) {
  const out = [];
  for (const folio of folios) {
    const aMano = await leer(folio, mes);
    if (!aMano.length) continue;
    const r = await pdb.q(`UPDATE prospeccion.meses m SET estado='videos', intentos=0 FROM prospeccion.negocios n WHERE n.id=m.negocio_id AND n.folio=$1 AND m.mes=$2 AND m.estado='listo' AND m.enviado_en IS NULL AND m.guion_v IS DISTINCT FROM $3 RETURNING m.id`, [folio, mes, versionDe(aMano)]);
    if (r.rows.length) out.push(folio);
  }
  return out;
}

/** Un calendario entregado al que ya no se le pudo hacer el video nuevo se queda con el de antes: nadie se queda viendo "se está regenerando" para siempre. → ¿había algo que conservar? */
export async function conservar(f) {
  const van = f.calendario ? f.publicaciones.filter((p) => p.anterior && p.estado !== 'lista') : [];
  if (!van.length) return false;
  for (const p of van) volver(p);
  Object.assign(f, { estado: 'listo', error: null });
  await guardar(f);
  return true;
}
/** Lo frenaron a la mitad: los que no se alcanzaron a hacer se quedan con su video de antes, y vuelve a la cola solo para cerrar con los que sí salieron. → ¿se pudo? */
export async function cerrarConLoQueHay(f) {
  for (const p of f.publicaciones) if (p.anterior && p.estado !== 'lista') volver(p);
  if (f.publicaciones.some((p) => ['pendiente', 'reescribir'].includes(p.estado))) return false;
  Object.assign(f, { estado: 'videos', error: null });
  await guardar(f);
  return true;
}
const volver = (p) => { const v = p.version; for (const k of ['foto_no', 'nombre_otra', 'oferta', 'tendencia', 'fecha', 'vence', 'fecha_local', 'estrena', 'revisor', 'objetivo', 'retoca', 'en_lote', 'corrige', 'en_revision', 'va', 'tomas', 'letra', 'caja', 'ruta', 'detalle', 'vista', 'apartada']) if (!(k in p.anterior)) delete p[k]; Object.assign(p, p.anterior, { version: v, estado: 'lista', aviso: NO_SALIO }); for (const k of ['anterior', 'queda', 'por_fotos', 'respaldo', 'fijo', 'espera', 'retocada']) delete p[k]; return p; };
/** Las fotos se miran una sola vez; después se usa lo que quedó guardado. */
/** "Calle 59 #538 por 66 y 68" para el cierre. Si no trae el número del local, o no cabe completa, no dice dónde es: '' */
export const calleCorta = (t) => {
  const x = String(t || '').split(',')[0].trim();
  if (x.length > 34 || !/\p{L}/u.test(x) || /^[23456789CFGHJMPQRVWX]{4,8}\+/i.test(x) || /kil[oó]metro|\bkm\b/i.test(x)) return '';
  return /#\s?\d|\bn[uoú]m?(ero)?\b\.?\s*\d|\d+\S*\s+(por|x|entre)\s+\d|\d+\S*\s+\d/iu.test(x) || (/\p{L}{3,}\s+\d+\S*$/u.test(x) && !/^(calle|avenida)\s+\d+\S*$/i.test(x)) ? x : '';
};
const VERTICALES = 4, PARA_LAS_PRIMERAS = 6, PL_MINIMO = 3;
/** Con cuatro o más verticales, las primeras usan solo esas; si no llegan a seis se completa con las más altas, para que tres videos no repitan las mismas. Las que ya usa una publicación se quedan. */
function lasQueLlenan(todas, publicaciones) {
  // Un pasillo o un piso vacío no le dice nada a nadie: si quedan suficientes, en las primeras no sale (Pan & Koffee, 30-dic-2026).
  const usadas = new Set(publicaciones.flatMap((p) => [p, p.anterior, p.retoca]).flatMap((q) => (q?.escenas || []).map((e) => String(e.foto)))), conAlgo = todas.filter((x) => !VACIA.test(norm(x.nombre)) || CON_ALGO.test(norm(`${x.nombre} ${x.que}`)) || usadas.has(String(x.id))), llenan = (l) => l.filter(vertical).length;
  const fotos = conAlgo.length >= PL_MINIMO && (llenan(conAlgo) >= VERTICALES || llenan(todas) < VERTICALES) ? conAlgo : todas;
  const buenas = fotos.filter(vertical); if (buenas.length < VERTICALES) return fotos;
  const alto = (x) => (x.ancho && x.alto ? x.ancho / x.alto : 9), van = new Set([...fotos].sort((a, b) => alto(a) - alto(b) || notaFoto(b) - notaFoto(a)).slice(0, Math.max(buenas.length, PARA_LAS_PRIMERAS)).map((x) => String(x.id)));
  for (const p of publicaciones.filter((x) => x.estado !== 'reescribir' || x.retoca)) for (const q of [p, p.anterior, p.retoca]) for (const e of q?.escenas || []) van.add(String(e.foto));
  return fotos.filter((x) => van.has(String(x.id)));
}
async function verFotos(f, m, { deps = {}, L, anuncio = false }) {
  if (!f.fotos) {
    // Las de un negocio que llegó por el anuncio se recortan para que llenen el video (recorte.js). Antes de describirlas: se describe lo que se va a ver.
    if (f.adelanto && deps.recortar) { m.fotos = await recortarTodas(m.fotos, { recortar: deps.recortar, guardar: guardarImagen, log: L, ...(m.belleza ? { hasta: ALTA } : {}), ...(anuncio ? { conCorte: true } : {}) }); L(`fotos recortadas para el video: ${m.fotos.filter((x) => x.entera).length} de ${m.fotos.length}`); }
    f.fotos = await (deps.catalogar || catalogar)(m); await pdb.q('UPDATE prospeccion.meses SET fotos=$2, latido=now() WHERE id=$1', [f.id, JSON.stringify(f.fotos)]); L(`fotos que sirven: ${f.fotos.length} de ${m.fotos.length}`);
  }
  // Dónde queda la cara en cada foto, para no ponerle un letrero encima (caras.js). Se mira una vez; sin respuesta se sigue y lo ve el revisor.
  const vistas = deps.verCaras ? await deps.verCaras(f.fotos, { log: L, ...(anuncio ? { sujeto: true } : {}) }).catch((e) => { L(`caras: ${e.message}`); return 0; }) : 0;
  // Con lo principal ya ubicado, la que quedó mal recortada se recorta otra vez (recorte.js).
  const otras = anuncio && deps.recortar ? await respetarSujeto(f.fotos, { guardar: guardarImagen, log: L, anchas: !m.belleza, ...(deps.recortarEn ? { recortar: deps.recortarEn } : {}) }).catch((e) => { L(`recortes: ${e.message}`); return 0; }) : 0;
  if (vistas || otras) await pdb.q('UPDATE prospeccion.meses SET fotos=$2, latido=now() WHERE id=$1', [f.id, JSON.stringify(f.fotos)]);
  // La que no es vertical sale entera sobre un fondo borroso, y se ve chica: las primeras que ve el dueño salen con las verticales (preparar).
  if (((f.adelanto && !f.adelanto.suelto_en) || anuncio) && deps.medirFoto) {
    const sin = f.fotos.filter((x) => !(x.ancho && x.alto) && x.url && (x.sin_medida || 0) < 3);
    await Promise.all(sin.map(async (x) => Object.assign(x, await deps.medirFoto(x.url).catch(() => ({ sin_medida: (x.sin_medida || 0) + 1 })))));
    if (sin.length) { await pdb.q('UPDATE prospeccion.meses SET fotos=$2 WHERE id=$1', [f.id, JSON.stringify(f.fotos)]); L(`fotos verticales: ${f.fotos.filter(vertical).length} de ${f.fotos.length}`); }
  }
  // Las que se miraron antes de esta regla quedaron guardadas con "algo rojo".
  m.fotos = f.fotos.map(fotoClara);
}
function anotarMaterial(m, L) {
  for (const l of textoMaterial(m).split('\n')) L(`material | ${l.slice(0, 900)}`);
  if (!m.horarios) L('material | (horario: sus datos no coinciden o no hay)');
}
/** Solo deja en el registro lo que se sabe de un negocio, para escribir sus guiones a mano. */
export async function alistar(n, mes, { deps = {}, log = (t) => console.log(`[mes] ${t}`) } = {}) {
  const f = (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND mes=$2', [n.id, mes])).rows[0];
  if (!f) return null;
  const L = (t) => log(`${n.folio} ${mes} ${t}`), m = await (deps.materialDe || materialDe)(n);
  await verFotos(f, m, { deps, L });
  anotarMaterial(m, L);
  return m;
}

/**
 * La operadora quitó una foto o cambió el logo mientras revisaba las propuestas, después de escribirse las publicaciones: las que
 * usan esa foto se escriben otra vez y, si cambió el logo, sus videos se hacen con el de ahora. Cambia f. → cuántas
 */
export function ponerAlDia(f, m) {
  const hay = new Set(m.fotos.map((x) => String(x.id))), usadas = f.fotos.filter((x) => hay.has(String(x.id)));
  let n = 0;
  if (usadas.length !== f.fotos.length) {
    f.fotos = usadas;
    for (const p of f.publicaciones) if (p.escenas?.some((e) => !hay.has(String(e.foto))) && !noSalio(p)) { n++; quitarVideo(p, { estado: 'reescribir', nota: 'Usaba una foto que ya no está. Escribe otra con las fotos que hay.' }); }
  }
  // logo null: se hicieron antes de que se guardara con cuál; no se tocan.
  if (f.logo != null && f.logo !== (m.logo || '') && f.publicaciones.some((p) => p.video)) for (const p of f.publicaciones) if (p.video) { n++; quitarVideo(p, { estado: 'pendiente' }); }
  return n;
}
/** Al aprobar sus propuestas: si mientras las revisaban cambiaron sus fotos o su logo, sus publicaciones ya hechas se ponen al día. → cuántas */
export async function reabrirSiCambio(n, { deps = {} } = {}) {
  await migrar();
  const f = (await pdb.q(`SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND flotante AND fotos IS NOT NULL AND enviado_en IS NULL AND pagado_en IS NULL ORDER BY mes LIMIT 1`, [n.id])).rows[0];
  if (!f || enMarcha.has(f.id)) return 0;
  const k = ponerAlDia(f, await (deps.materialDe || materialDe)(n));
  if (k) { await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, fotos=$3, estado='videos', intentos=0, error=NULL WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones), JSON.stringify(f.fotos)]); console.log(`[mes] ${n.folio} cambiaron sus fotos o su logo: ${k} publicaciones se hacen otra vez`); }
  return k;
}
/** Meses terminados con videos que no se pudieron oír y que la operadora aún no revisa: vuelven a la fila solo para oírlos. También los ya rehechos donde la voz leyó mal una hora: ese video se hace otra vez. → folios */
export async function reabrirSinOir() {
  await migrar();
  return (await pdb.q(`UPDATE prospeccion.meses m SET estado='videos', intentos=0 FROM prospeccion.negocios n WHERE n.id=m.negocio_id AND m.por_revisar AND m.estado='listo' AND m.enviado_en IS NULL AND m.revisado_en IS NULL
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(m.publicaciones) p WHERE p->>'estado'='lista' AND p->>'video' IS NOT NULL AND (p->>'oido' IS NULL OR (m.mejoras IS NOT NULL AND coalesce((p->>'version')::int,0) < ${HORA_VECES} AND p->>'oido' ~* 'del? (medio)?d[ií]a (de|en) la (noche|madrugada|tarde|ma[ñn]ana)'))) RETURNING n.folio`)).rows.map((x) => x.folio);
}
const DEL_VIDEO = ['video', 'imagen', 'oido', 'aviso', 'anterior', 'portada', 'pantallas', 'revisor', 'fijo', 'espera', 'retoca', 'retocada', 'corrige', 'en_revision', 'va', 'no_bajo', 'tomas', 'letra', 'caja', 'vista', 'vista_no', 'apartada', 'hecha_en', 'foto_no', 'nombre_otra'];
const quitarVideo = (p, x) => { for (const k of DEL_VIDEO) delete p[k]; Object.assign(p, { intentos: 0, sin: [], version: (p.version || 0) + 1 }, x); };

/* ---------------- Las primeras, y lo que pide el dueño al verlas (prospectos/anuncio_platica.js, 30-dic-2026) ---------------- */
/** Lo último que pidió de eso ('voz', 'colores'), o null. */
const esOtra = (c) => Boolean(c.otro_tema || c.otras_fotos); // con esto ya no es la misma publicación corregida
const pedido = (cambios, que) => (cambios || []).findLast((c) => c[que])?.[que] || null;
/**
 * Las que se escribieron o se hicieron antes de lo que pidió se hacen otra vez. La que ya dijo que le gusta (gusta) no se toca. Si lo que pidió
 * no toca el texto (la voz, los colores), solo se hace otra vez su video. Cambia f. → cuántas
 */
export function alDiaConCambios(f) {
  // Con poco presupuesto el cambio trae hasta cuántas (max) y por cuál empezar; las demás se quedan como estaban.
  const k = f.cambios?.length || 0, { max = Infinity, primero = 0 } = f.cambios?.at(-1) || {}; let van = 0;
  for (const p of k ? [...f.publicaciones].sort((x, y) => (y.n === primero) - (x.n === primero) || x.n - y.n) : []) {
    const tenia = p.cambios || 0, falta = f.cambios.slice(tenia);
    if (falta.length && van >= max && p.estado === 'lista') { p.cambios = k; continue; }
    if (!falta.length || p.gusta || !p.escenas?.length || !['lista', 'pendiente', 'reescribir'].includes(p.estado)) continue;
    p.cambios = k;
    const escribe = falta.filter((c) => c.escribe), { anterior: previa, ...antes } = structuredClone(p), sin = f.cambios.flatMap((c) => c.sin || []);
    // La que se estaba corrigiendo por una falla se rehace como las demás: corregirla solo de su cierre la dejaría sin lo que pidió.
    if (escribe.length) delete antes.corrige;
    if (p.estado === 'reescribir' && !(p.corrige && escribe.length)) { if (escribe.some(esOtra)) delete p.retoca; if (escribe.length) p.nota = [p.nota, ...escribe.map((c) => `El dueño pidió: ${c.pide}`)].filter(Boolean).join('\n'); } else if (escribe.length) quitarVideo(p, { estado: 'reescribir', en_lote: true, nota: `Al dueño no le gustó cómo iban. Pidió: ${escribe.map((c) => c.pide).join('; ')}. Escribe otras que lo cumplan.`, ...(escribe.some(esOtra) ? {} : { retoca: { ...antes, cambios: tenia } }) });
    else if (p.video || p.intentos) { const guion = p.revisor; quitarVideo(p, { estado: 'pendiente', motivo: null, retocada: true }); if (guion?.guion) p.revisor = { ...guion, pieza_no: 0, pieza: false }; } else continue;
    // Ya las tenía entregadas o por entregar: se queda con su video de antes hasta que esté el nuevo, y si no alcanza el presupuesto, con ese.
    if (f.listo_en && antes.estado === 'lista' && antes.video) p.anterior = { ...antes, cambios: k };
    else if (previa) p.anterior = { ...previa, cambios: k };
    p.sin = [...new Set([...(p.sin || []), ...sin])];
    if (p.sin.includes(p.formato)) p.formato = null;
    van++;
  }
  return van;
}
/** ¿Hay alguna que todavía no lleva lo último que pidió? */
const sinCambio = (f) => Boolean(f.cambios?.length) && f.publicaciones.some((p) => !p.gusta && p.escenas?.length && ['lista', 'pendiente', 'reescribir'].includes(p.estado) && (p.cambios || 0) < f.cambios.length);
/** Pidió un cambio: queda para todas las que falten y se ponen al día las que ya estaban. gustan: las n que ya dijo que sí le gustan. → { van, f } */
export async function pedirCambio(mesId, c, { gustan = [] } = {}) {
  await migrar();
  const guardada = (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [mesId])).rows[0], f = vivos.get(mesId) || guardada;
  if (!f) return { van: 0, f: null };
  (f.cambios ||= []).push(c);
  for (const p of f.publicaciones) p.gusta = gustan.includes(p.n);
  await pdb.q('UPDATE prospeccion.meses SET cambios=$2 WHERE id=$1', [f.id, JSON.stringify(f.cambios)]);
  // Si se está haciendo en este momento, preparar() lo toma en su siguiente vuelta (reescribe): tocar una a medio video la dejaría mal.
  if (vivos.has(mesId)) return { van: f.publicaciones.filter((p) => !p.gusta).length, f };
  const van = alDiaConCambios(f);
  if (van) await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', error=NULL, intentos=0, adelanto=CASE WHEN adelanto IS NULL THEN NULL ELSE adelanto - 'listo_en' END WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones)]);
  else await pdb.q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [f.id, JSON.stringify(f.publicaciones)]);
  return { van, f };
}
/** Pidió un cambio justo cuando se terminaban de hacer: las que se quedaron sin él se ponen al día. → cuántas */
export async function alCorriente(mesId, f = null) {
  f ||= vivos.has(mesId) ? null : (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [mesId])).rows[0];
  const van = f ? alDiaConCambios(f) : 0;
  if (van) await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', error=NULL, intentos=0, adelanto=CASE WHEN adelanto IS NULL THEN NULL ELSE adelanto - 'listo_en' END WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones)]);
  return van;
}
/** Le gustó: ya no se cambia aunque pida algo para las demás. gusta=false: se arrepintió. */
export async function leGusta(mesId, n, gusta = true) {
  const guardada = (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [mesId])).rows[0], f = vivos.get(mesId) || guardada, p = f?.publicaciones.find((x) => x.n === n);
  if (!p) return;
  p.gusta = gusta;
  await pdb.q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [f.id, JSON.stringify(f.publicaciones)]);
}
/** Ya vio las primeras (o no contestó): se hacen las demás. Si mientras mandó otras fotos (anuncio_material.js), se miran de nuevo. → ¿se soltó ahora? */
export async function soltar(mesId, { ahora = new Date() } = {}) {
  const vivo = vivos.get(mesId), r = (await pdb.q(`UPDATE prospeccion.meses SET adelanto=adelanto || $2::jsonb, estado=CASE WHEN estado IN ('adelanto','error') THEN 'guiones' ELSE estado END, error=NULL, intentos=0,
    fotos=CASE WHEN adelanto->>'fotos' IS NULL THEN fotos END
    WHERE id=$1 AND adelanto IS NOT NULL AND adelanto->>'suelto_en' IS NULL RETURNING id`, [mesId, JSON.stringify({ suelto_en: ahora.toISOString() })])).rows.length > 0;
  if (r && vivo?.adelanto) vivo.adelanto.suelto_en = ahora.toISOString();
  return r;
}

/* ---------------- Detenido, y fotos que llegan con la producción ya soltada (31-dic-2026) ---------------- */
/**
 * Ya se revisó qué pasaba: el mes detenido sigue. Las tres que lo detuvieron se intentan otra vez, con su misma idea; con otraVez=false se quedan apartadas. Las apartadas de antes ya no
 * cuentan para volver a detenerlo. → { ok, dias: [las que se intentan otra vez] }
 */
export async function reanudar(mesId, { otraVez = true } = {}) {
  await migrar();
  if (enMarcha.has(mesId)) throw new Error('todavía está terminando lo que tenía a medias; vuelve a intentarlo en unos minutos');
  enMarcha.add(mesId); // que nadie lo empiece mientras se guarda
  try {
    const f = (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [mesId])).rows[0];
    if (!f?.detenido) return { ok: false, dias: [] };
    const van = otraVez ? f.publicaciones.filter((p) => p.estado === 'apartada' && !p.repuesta && f.detenido.dias.includes(p.n)) : [];
    for (const p of van) quitarVideo(p, { estado: 'pendiente', motivo: null, nota: null });
    for (const p of f.publicaciones) if (p.estado === 'apartada') p.apartada.contada = true;
    await pdb.q(`UPDATE prospeccion.meses SET detenido=NULL, publicaciones=$2, estado='videos', error=NULL, intentos=0 WHERE id=$1`, [mesId, JSON.stringify(f.publicaciones)]);
    return { ok: true, dias: van.map((p) => p.n) };
  } finally { enMarcha.delete(mesId); }
}
/** ¿Todavía se le puede cambiar el guion? Sin video ni a medio hacer, y sin nada suyo que perder: la que ya le gustó, su promoción, una fecha o una tendencia. */
const sinEmpezar = (p, f) => ['pendiente', 'reescribir'].includes(p.estado) && p.escenas?.length > 0 && !(p.intentos > 0) && !manos.get(f)?.has(p) && !['video', 'en_revision', 'espera', 'va', 'gusta', 'oferta', 'tendencia', 'fecha_local', 'retoca', 'en_lote', 'anterior', 'primera', 'corrige', 'por_fotos', 'queda', 'a_mano'].some((k) => p[k]);
/** En cuáles entra cada foto: hasta tres por foto, repartidas y nunca cerca una de otra. ns: las publicaciones que se pueden cambiar, en orden. → [{ n, foto }] */
export function repartirNuevas(ns, ids, { tope = Infinity } = {}) {
  const vueltas = Array.from({ length: POR_NUEVA }, () => ids).flat().slice(0, Math.min(ns.length, tope)), ultima = new Map(), out = [];
  vueltas.forEach((foto, j) => {
    const n = ns[Math.floor(((j + 0.5) * ns.length) / vueltas.length)];
    if (ultima.has(foto) && n - ultima.get(foto) < DISTANCIA) return;
    ultima.set(foto, n); out.push({ n, foto });
  });
  return out;
}
/** Pone cada foto en su publicación. Con la ruta de fotos, su guion se escribe otra vez a partir de ella; en la de texto animado solo cambia la foto, salvo que sus palabras hablen de la que tenía: entonces también se escribe otra vez. Cambia f. → [n] */
function meterFotos(f, m, plan) {
  const dias = [];
  for (const { n, foto } of plan) {
    const p = f.publicaciones.filter((x) => sinEmpezar(x, f) && !dias.includes(x.n)).sort((a, b) => Math.abs(a.n - n) - Math.abs(b.n - n))[0];
    if (!p || Math.abs(p.n - n) > 2) continue;
    dias.push(p.n);
    const tenia = m.fotos.find((x) => String(x.id) === String(p.escenas?.[0]?.foto)), nueva = m.fotos.find((x) => String(x.id) === String(foto)), cabe = !(p.detalle && hablaDe(p, tenia) > hablaDe(p, nueva));
    if (p.ruta === 'graficos' && f.ruta?.cual === 'graficos' && cabe) { sinTocarGuion(p, () => { p.detalle = true; for (const e of p.escenas) { e.foto = String(foto); delete e.encuadre; } }); delete p.vista; delete p.letra; delete p.portada; conSuEstilo(p, m); } else Object.assign(p, { estado: 'reescribir', por_fotos: true, con_foto: String(foto), nota: 'El dueño mandó fotos nuevas. Escribe cada una a partir de lo que se ve en la suya.' });
  }
  return dias.sort((a, b) => a - b);
}
/** Más o menos lo que falta por gastar en cada publicación sin video, y lo que cuesta escribir otra vez su guion. */
const POR_HACER = 0.035, POR_ESCRIBIR = 0.015;
/**
 * El dueño mandó fotos cuando sus publicaciones ya se están haciendo: se miran igual que las demás y entran, hasta en tres cada una, en las que todavía no tienen video. Lo hecho no se
 * toca, y no se cambian más de las que alcanza el presupuesto. urls: donde quedaron guardadas. → { ok, dias: [en cuáles entran] }
 */
export async function conFotosNuevas(negocioId, urls, { deps = {}, log = (t) => console.log(`[mes] ${t}`) } = {}) {
  await migrar();
  const leer = async () => (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [negocioId])).rows[0], n = await pdb.porId(negocioId), no = { ok: false, dias: [] }, antes = n && await leer();
  if (!n?.entrevista_id || !delAnuncio(n) || !antes || antes.estado === 'listo' || !urls?.length) return no;
  const L = (t) => log(`${n.folio} ${antes.mes} ${t}`), edb = deps.edb || await import('../entrevista/db.js'), de = (l) => l.filter((a) => urls.includes(a.url));
  let todas = await edb.assetsDe(n.entrevista_id);
  for (const url of urls) if (!todas.some((a) => a.url === url)) await edb.insertarAsset(n.entrevista_id, { clave: `dueno_${crypto.createHash('sha1').update(url).digest('hex').slice(0, 16)}`, tipo: 'foto_otro', url, mime: 'image/jpeg', nota: 'La mandó el dueño para sus publicaciones', origen: 'dueno' });
  // Todavía no se miran las de su material: estas entran con ellas.
  if (!antes.fotos) return { ok: true, dias: [] };
  // Se miran igual que las demás (fotos_dueno.js, usar): calidad, si es captura o volante, y si ya la teníamos.
  const analizar = deps.analizar || (async (a) => (await import('../generador/materiales.js')).analizarAsset(a, { negocio: n.nombre })), misma = deps.misma || (await import('../generador/materiales.js')).mismaFoto;
  todas = await edb.assetsDe(n.entrevista_id);
  for (const a of de(todas).filter((x) => x.usar !== false && !x.analisis)) a.analisis = await analizar(a);
  const repetidas = de(todas).filter((a) => a.analisis?.huella && todas.some((b) => b.id !== a.id && b.usar !== false && b.analisis?.huella && (!urls.includes(b.url) || b.id < a.id) && misma(a.analisis.huella, b.analisis.huella))).map((a) => a.id);
  if (repetidas.length) await edb.q('UPDATE assets SET usar=false WHERE id = ANY($1::int[])', [repetidas]);
  const gasto = nuevoGasto(), D = conMedidor(deps, gasto), { m: mat } = await materialDelMes(n, deps), ids = new Set(de(todas).filter((a) => !repetidas.includes(a.id)).map((a) => String(a.id)));
  let nuevas = mat.fotos.filter((x) => ids.has(String(x.id)) && !(antes.fotos || []).some((y) => String(y.id) === String(x.id)));
  if (!nuevas.length) return { ok: true, dias: [] };
  if (D.recortar) nuevas = await recortarTodas(nuevas, { recortar: D.recortar, guardar: guardarImagen, log: L, conCorte: true, ...(mat.belleza ? { hasta: ALTA } : {}) });
  const sirven = await D.catalogar({ ...mat, fotos: nuevas });
  await D.verCaras(sirven, { log: L, sujeto: true }).catch((e) => L(`caras: ${e.message}`));
  if (D.recortar) await respetarSujeto(sirven, { guardar: guardarImagen, log: L, anchas: !mat.belleza }).catch((e) => L(`recortes: ${e.message}`));
  if (D.medirFoto) for (const x of sirven.filter((y) => !(y.ancho && y.alto))) Object.assign(x, await D.medirFoto(x.url).catch(() => ({})));
  // Desde aquí no se espera a nadie entre que se escoge y se cambia: si se está haciendo, sobre lo que preparar() trae en la mano; si no, nadie lo empieza mientras se guarda.
  const enVivo = vivos.has(antes.id) ? vivos.get(antes.id) : null, mio = !enVivo && !enMarcha.has(antes.id);
  if (!enVivo && !mio) return no;
  if (mio) enMarcha.add(antes.id);
  try {
    const f = enVivo || await leer();
    if (!f || f.estado === 'listo') return no;
    const frena = deps.frenar === undefined ? await (await import('../prospectos/anuncio_gasto.js')).frenoAnuncio(f) : deps.frenar, m = materiales.get(f) || { ...mat, fotos: (f.fotos || []).map(fotoClara) }, hay = new Set((f.fotos || []).map((x) => String(x.id))), entran = sirven.filter((x) => !hay.has(String(x.id)));
    f.fotos = [...(f.fotos || []), ...entran]; m.fotos.push(...entran.map(fotoClara)); sumarGasto(f.gasto, gasto);
    // Con las nuevas puede alcanzar para escribir a partir de las fotos: lo que falte de estas ya va por ahí.
    const r = escogerRuta(f.fotos.map(fotoClara)); if (f.ruta && r.cual === 'fotos' && f.ruta.cual !== 'fotos') { f.ruta = { ...f.ruta, ...r, cambio_en: new Date().toISOString() }; m.ruta = 'fotos'; }
    const escribiendo = Boolean(f.publicaciones.some((p) => !p.n)) || !f.publicaciones.some((p) => p.escenas?.length && !p.primera), sin = f.publicaciones.filter((p) => !noSalio(p) && p.estado !== 'lista').length || POR_MES;
    let tope = 0; while (tope < POR_NUEVA * entran.length && !frena?.({ ...f.gasto, otros: (Number(f.gasto?.otros) || 0) + sin * POR_HACER + (tope + 1) * POR_ESCRIBIR })) tope++;
    const primeras = f.publicaciones.filter((p) => p.primera).length, libres = escribiendo ? Array.from({ length: Math.max(0, POR_MES - primeras) }, (_, i) => primeras + i + 1) : f.publicaciones.filter((p) => sinEmpezar(p, f)).map((p) => p.n).sort((a, b) => a - b);
    const plan = repartirNuevas(libres, entran.map((x) => String(x.id)), { tope });
    // Si todavía se están escribiendo, entran en cuanto tengan su lugar (preparar, acomodar).
    let dias;
    if (escribiendo) { dias = plan.map((x) => x.n).sort((a, b) => a - b); (f.fotos_dueno ||= {}).por_meter = [...(f.fotos_dueno.por_meter || []), ...plan]; } else dias = meterFotos(f, m, plan);
    if (enVivo) await guardar(f); else await pdb.q('UPDATE prospeccion.meses SET publicaciones=$2, gasto=$3 WHERE id=$1', [f.id, JSON.stringify(f.publicaciones), JSON.stringify(f.gasto)]);
    await pdb.q(`UPDATE prospeccion.meses SET fotos=$2, ruta=$3, fotos_dueno = fotos_dueno || $4::jsonb WHERE id=$1`, [f.id, JSON.stringify(f.fotos), f.ruta ? JSON.stringify(f.ruta) : null, JSON.stringify(escribiendo ? { por_meter: f.fotos_dueno.por_meter } : {})]);
    L(`fotos nuevas: sirven ${entran.length} de ${nuevas.length}${repetidas.length ? `, ${repetidas.length} ya las teníamos` : ''}; entran en ${dias.join(', ') || 'ninguna'}`);
    return { ok: true, dias };
  } finally { if (mio) enMarcha.delete(antes.id); }
}

/** El negocio de prueba es una copia sin fotos propias: su material es el del original (con esto "Modificar video" también se puede probar), más las que se le hayan mandado a él. */
export async function materialDelMes(n, deps = {}) {
  const de = n.prueba ? await pdb.porFolio((await import('./prueba.js')).ORIGEN) || n : n, m = await (deps.materialDe || materialDe)(de);
  if (de !== n && n.entrevista_id) m.fotos.push(...fotosUtiles((await (await import('../entrevista/db.js')).assetsDe(n.entrevista_id)).filter((a) => a.origen === 'dueno')));
  return { de, m };
}

/**
 * Lleva un mes hasta el final. Se puede llamar las veces que haga falta. Con solo='guiones' llega hasta el adelanto del calendario y
 * deja los videos para después. `frenar(gasto)` dice por qué parar, si ya gastó de más: lo hecho se queda guardado. → fila
 */
export async function preparar(id, { log = (t) => console.log(`[mes] ${t}`), deps = {}, solo = null, frenar = null } = {}) {
  if (enMarcha.has(id)) return null;
  enMarcha.add(id);
  try {
    await migrar();
    const f = (await pdb.q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0], n = f && await pdb.porId(f.negocio_id);
    if (!f || !n || f.estado === 'listo') return f || null;
    // Tres seguidas fallaron por lo mismo: nada más se genera hasta que alguien lo revise (reanudar).
    if (f.detenido) { log(`${n.folio} ${f.mes} detenido: ${f.detenido.causa}, publicaciones ${f.detenido.dias.join(', ')}`); return f; }
    const anuncio = delAnuncio(n);
    vivos.set(id, f);
    f.cambios ||= [];
    const L = (t) => log(`${n.folio} ${f.mes} ${t}`);
    f.gasto = { ...nuevoGasto(), ...f.gasto };
    const desde = Date.now(), antes = f.gasto.segundos; Object.defineProperty(f.gasto, 'segundos', { enumerable: true, get: () => antes + Math.round((Date.now() - desde) / 1000) });
    deps = conMedidor(deps, f.gasto);
    // Con cuánto de lo que pidió el dueño se escribió cada una: así se sabe cuáles hay que poner al día (alDiaConCambios).
    for (const k of ['escribir', 'escribirIdeas']) { const de = deps[k]; deps[k] = async (mat, o = {}) => { const c = f.cambios.length, marca = (l) => (c ? l.map((p) => ({ ...p, cambios: c })) : l), r = await de(mat, o.alGuardar ? { ...o, alGuardar: (l) => o.alGuardar(marca(l)) } : o); return r && { ...r, publicaciones: marca(r.publicaciones || []) }; }; }
    const aire = { videos: 0, revisiones: 0, correcciones: 0, guiones: 0 }; // lo que va en camino y todavía no se anota en el gasto (porTurnos)
    // En los del anuncio se corrige y se revisa mientras se hace otro video: con el tope cerca, varias a la vez llegaron a 1.81 en la simulación (31-dic-2026).
    if (anuncio) for (const [k, que] of [['corregir', 'correcciones'], ['revisarGuion', 'guiones']]) { const de = deps[k]; deps[k] = async (...a) => { aire[que] += 1; try { return await de(...a); } finally { aire[que] -= 1; } }; }
    const parar = (mas = null) => frenar?.(mas || Object.values(aire).some(Boolean) ? conLoQueVa(f.gasto, mas ? Object.fromEntries(Object.entries(aire).map(([k, v]) => [k, v + (mas[k] || 0)])) : aire) : f.gasto) || null, seguimos = () => { const x = parar(); if (x) throw new Error(x); };
    // Escribir va en dos carriles y cada vuelta puede costar 14 centavos: se deja de escribir un poco antes del tope.
    const cercaDelTope = () => parar({ correcciones: 2 });
    const edb = await import('../entrevista/db.js');
    const e = n.entrevista_id ? await edb.obtener(n.entrevista_id).catch(() => null) : null;
    const { de, m } = await materialDelMes(n, deps);
    if (de !== n && !f.fotos?.length) f.fotos = (await pdb.q('SELECT fotos FROM prospeccion.meses WHERE negocio_id=$1 AND jsonb_array_length(fotos) > 0 ORDER BY mes DESC LIMIT 1', [de.id])).rows[0]?.fotos || null;
    // Unas 100 reseñas de Google en vez de 3. Cada lectura se paga: solo con su interruptor encendido y para un mes que todavía no tiene guiones.
    if (!n.prueba) await deps.resenas(m, n, { L, leer: !f.publicaciones.length && !f.listo_en && !(await (deps.escritos || escritosDe)(n.folio, f.mes)).length && await encendido('resenas_100') });
    const ofertas = await (deps.ofertas || ponerOfertas)(m, n, { inicio: f.inicio }), escribe = deps.escribir || escribir;
    m.ciudad = m.direccion?.ciudad || ''; m.contacto = m.redes.instagram ? `@${String(m.redes.instagram).replace(/^@/, '')}` : m.whatsapp ? String(m.whatsapp).replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3') : n.anuncio_en ? calleCorta(m.direccion?.calle) : '';
    if (f.fotos && f.flotante && !n.prueba) { const k = ponerAlDia(f, m); if (k) { await pdb.q('UPDATE prospeccion.meses SET fotos=$2 WHERE id=$1', [f.id, JSON.stringify(f.fotos)]); await guardar(f); L(`cambiaron sus fotos o su logo: ${k} se hacen otra vez`); } }
    if (f.logo !== (m.logo || '')) await pdb.q('UPDATE prospeccion.meses SET logo=$2 WHERE id=$1', [f.id, m.logo || '']);
    await verFotos(f, m, { deps, L, anuncio });
    // Con una o dos, los del anuncio van con texto animado (ruta.js).
    const minimas = anuncio ? 1 : 3;
    if (m.fotos.length < minimas && await conservar(f)) { L('sin fotos para otro video: se quedan los de antes'); return f; }
    if (m.fotos.length < minimas) { f.estado = 'error'; f.error = `solo tiene ${m.fotos.length} fotos que sirvan; hace${minimas > 1 ? 'n' : ''} falta ${minimas}`; await guardar(f); L(f.error); return f; }
    // Cómo escribe el negocio: solo hace falta al escribir. Si no se puede saber, se escribe como siempre.
    // Con el interruptor 'tono_propio' apagado no hay tono y se escribe como siempre.
    const conTono = async () => { if (m.tono === undefined) { if (!await encendido('tono_propio')) { m.tono = null; return; } m.tono = await (deps.tonoDe || tonoGuardado)(de).catch((x) => { L(`tono: ${x.message}`); return null; }) || null; for (const l of tonoParaRegistro(m.tono)) L(l); } };
    m.cambios = f.cambios; materiales.set(f, m);
    // Primero solo unas pocas, para que las vea el dueño; las demás se escriben cuando se sueltan (soltar).
    const adelanto = f.adelanto && !f.adelanto.suelto_en ? f.adelanto : null, delMes = f.flotante ? POR_MES : Math.min(POR_MES, diasDe(f.mes)), total = (f.publicaciones.forEach((p) => { if (p.repuesta && p.estado !== 'apartada') delete p.repuesta; }), adelanto ? Math.min(adelanto.cuantas, delMes) : delMes) + f.publicaciones.filter((p) => p.repuesta).length;
    // Por dónde se va, según sus fotos (ruta.js). Se decide una vez para las primeras y otra al soltar las demás, que ya pueden traer las que mandó el dueño.
    if (anuncio) {
      const fase = adelanto ? 'primeras' : 'todas';
      if (f.ruta?.fase !== fase) { f.ruta = { ...escogerRuta(m.fotos), fase, en: new Date().toISOString() }; await pdb.q('UPDATE prospeccion.meses SET ruta=$2 WHERE id=$1', [f.id, JSON.stringify(f.ruta)]); L(`ruta: ${f.ruta.cual === 'fotos' ? 'a partir de sus fotos' : 'texto animado, la foto como detalle'} (${f.ruta.buenas} buenas de ${f.ruta.de}; con ${f.ruta.minimo} alcanza)`); }
      m.ruta = f.ruta.cual;
    }
    if (adelanto) { m.primeras = adelanto.cuantas; m.fotos = lasQueLlenan(m.fotos, f.publicaciones); m.llenan = new Set(m.fotos.every(vertical) || m.fotos.filter(vertical).length < VERTICALES ? [] : m.fotos.filter(vertical).map((x) => String(x.id))); }
    // Las ideas del estudio que viven de un descuento solo entran con una promoción grande ya confirmada.
    const ideaPara = async (o) => { const i = await (await import('./estudio/index.js')).ideaParaOferta(n, o, { giro: m.giro }).catch((x) => { L(`sin idea para la promoción: ${x.message}`); return null; }); if (i) L(`promoción confirmada con la idea "${i.nombre}" (${i.id})`); return i; };
    // 1) Guiones
    const aMano = await (deps.escritos || escritosDe)(n.folio, f.mes), version = versionDe(aMano);
    if (f.guion_v !== version) {
      if (f.publicaciones.length && ((!f.listo_en && !f.publicaciones.some((p) => p.video)) || (!aMano.length && f.por_revisar && !f.revisado_en))) { L(`guiones de la versión ${f.guion_v}: se escriben otra vez`); f.publicaciones = []; f.ideas = null; }
      else if (f.publicaciones.length && aMano.length) { const c = cambiarGuiones(f.publicaciones, aMano, m, L); if (c.length) L(`guiones corregidos: ${c.join(', ')}; los demás videos se quedan`); }
      await pdb.q('UPDATE prospeccion.meses SET guion_v=$2, publicaciones=$3, ideas=$4 WHERE id=$1', [f.id, version, JSON.stringify(f.publicaciones), f.ideas ? JSON.stringify(f.ideas) : null]);
    }
    // Qué le ha funcionado a él y a su giro (resultados.js). Solo hace falta al escribir; null = como siempre.
    let pesos;
    const conPesos = async () => { if (pesos === undefined) { pesos = await (deps.pesosDe || pesosPara)(de).catch((x) => { L(`resultados: ${x.message}`); return null; }) || null; if (pesos) L(`según sus resultados: ${resumen(pesos)}`); } return pesos; };
    /** Una vez por guion: si después cambia el logo o se hace otra vez el video, sus fotos ya no se mueven. */
    const lasVoces = (p) => p.escenas.map((x) => x.voz).join(' | ').slice(0, 600);
    /** De las primeras, que el dueño ve una tras otra: el estilo o la foto con la que abre cada una de las otras. */
    const conEllas = (p, que) => (p.primera ? f.publicaciones.filter((x) => x !== p && x.primera && x.escenas?.length && x.estado !== 'reescribir' && !noSalio(x)).map((x) => (que === 'formato' ? x.formato : x.escenas[0].foto)).filter(Boolean) : []);
    // Su orden, su día y un estilo para cada una.
    const acomodar = async (nuevas = []) => {
      // Las que ya vio se quedan en su lugar, con su número y su día.
      const primeras = f.publicaciones.filter((p) => p.primera).sort((a, b) => a.n - b.n), resto = ordenar([...f.publicaciones.filter((p) => !p.primera), ...nuevas]), todas = [...primeras, ...unaPorSemana(anuncio && resto.some((p) => p.ruta) ? espaciar(resto, primeras) : resto)];
      ponerDetalle(todas, m.fotos);
      const sin = f.cambios.flatMap((c) => c.sin || []); if (sin.length) for (const p of todas) if (!p.video) p.sin = [...new Set([...(p.sin || []), ...sin])];
      const formatos = repartir(todas, { fotos: m.fotos.length, desde: n.id % 24, pesos: await conPesos(), caras: porId(m.fotos), ...(adelanto ? { solo: FOTO_GRANDE } : {}) });
      f.publicaciones = todas.map((p, i) => ({ estado: 'pendiente', ...p, n: i + 1, dia: i + 1, formato: p.formato || formatos[i], ...(adelanto ? { primera: true } : {}) }));
      for (const p of f.publicaciones) if (p.estado === 'pendiente') anotacion(p);
      if (f.fotos_dueno?.por_meter?.length) { const v = meterFotos(f, m, f.fotos_dueno.por_meter); f.fotos_dueno.por_meter = []; await pdb.q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno - 'por_meter' WHERE id=$1`, [f.id]); L(`sus fotos nuevas entran en: ${v.join(', ') || 'ninguna'}`); }
      if (f.publicaciones.length < total) f.error = `el material dio para ${f.publicaciones.length} de ${total} publicaciones`;
      await guardar(f);
    };
    if (f.publicaciones.length < total) {
      if (!f.publicaciones.length) { f.mejoras = await (await import('./regenerar.js')).conQue(); await pdb.q('UPDATE prospeccion.meses SET mejoras=$2 WHERE id=$1', [f.id, JSON.stringify(f.mejoras)]); L(`se escribe con: ${f.mejoras.con.join(', ')}`); }
      f.estado = 'guiones'; f.error = null; await guardar(f);
      anotarMaterial(m, L);
      let r;
      if (aMano.length) {
        r = { publicaciones: [] };
        for (const p of aMano) { const mal = revisar(p, m, { previas: [...f.publicaciones, ...r.publicaciones] }); if (mal.length) L(`a mano no pasa "${p.tema}": ${mal.join('; ')}`); else r.publicaciones.push(p); }
        r.publicaciones = r.publicaciones.slice(0, total - f.publicaciones.length);
      } else {
        await conTono();
        // Primero las de sus promociones y precios confirmados (ofertas.js); null: el interruptor está apagado.
        if (!adelanto && ofertas?.length) await escribirOfertas(m, ofertas, { ya: f.publicaciones, escribir: escribe, log: L, ideaPara, alGuardar: async (g) => { if (f.publicaciones.length < total) { f.publicaciones = [...f.publicaciones, { estado: 'pendiente', ...g }]; await guardar(f); } } });
        // Se va guardando: si el sitio se reinicia, sigue donde iba. Si no salieron todas, se piden otra vez las que faltan.
        const locales = adelanto ? [] : (await escribirLocales(f, n, m, { escribir: escribe, L })).map((p) => ({ estado: 'pendiente', ...p }));
        const antes = [...f.publicaciones, ...locales]; r = { publicaciones: [] };
        // Cuatro de las 30 van con formato de tendencia (tendencias.js). Se escriben primero; el resto llena lo que falte hasta 30.
        const faltan = adelanto ? 0 : Math.min(CUANTAS - antes.filter((p) => p.tendencia).length, total - antes.length);
        if (faltan > 0 && await (deps.prendido || encendido)('tendencias_mes')) r.publicaciones.push(...(await escribirTendencias(n, m, { cuantas: faltan, previas: antes, escribir: deps.escribir, seguir: deps.seguir, ...(deps.estudio ? { leer: deps.estudio } : {}), log: L,
          alGuardar: async (l) => { f.publicaciones = [...antes, ...l].map((p) => ({ estado: 'pendiente', ...p })); await guardar(f); } })).publicaciones);
        // Lo que funciona en su giro (mes/estudio). Con el interruptor apagado viene vacío, y si falla se escribe como siempre.
        m.formulas = await (deps.formulas || (await import('./estudio/index.js')).formulasPara)(n, f.mes, { giro: m.giro, log: L }).catch((e) => { L(`sin el estudio de su giro: ${e.message}`); return []; });
        // Con el interruptor 'ideas', primero se califican 60 y se escriben las mejores (ideas.js). Las calificadas se guardan: un reinicio no las propone otra vez.
        const conIdeas = await (deps.conIdeas || (async () => (await import('../prospectos/automaticos.js')).encendido('ideas')))();
        const redacta = (o) => (conIdeas ? deps.escribirIdeas(m, { ...o, ...(adelanto ? { deMes: delMes } : {}), plan: f.ideas, alPlan: async (x) => { f.ideas = x; await pdb.q('UPDATE prospeccion.meses SET ideas=$2 WHERE id=$1', [f.id, JSON.stringify(x)]); } }) : (deps.escribir || escribir)(m, o));
        for (let v = 0; v < 3 && antes.length + r.publicaciones.length < total; v++) {
          const van = [...antes, ...r.publicaciones], x = await redacta({ cuantas: total - van.length, previas: van, log: L, pesos: await conPesos(), ...(anuncio ? { parar: cercaDelTope } : {}),
            alGuardar: async (l) => { f.publicaciones = [...van, ...l].map((p) => ({ estado: 'pendiente', ...p })); await guardar(f); seguimos(); } });
          if (!x.publicaciones.length) break;
          r.publicaciones.push(...x.publicaciones);
        }
        f.publicaciones = antes;
      }
      await acomodar(r.publicaciones);
      for (const p of f.publicaciones) L(`guion ${p.n} ${p.formato}${p.tendencia ? ` (tendencia ${p.tendencia.origen}: ${p.tendencia.nombre})` : ''} | ${p.angulo} | ${p.tema} | fuente: ${p.fuente.cita} | ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla} / ${x.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.accion} / ${p.cta.voz} | ${p.texto.replace(/\n+/g, ' ⏎ ')}`);
      const van = { ideas: f.publicaciones.filter((p) => p.idea).length, tendencias: f.publicaciones.filter((p) => p.tendencia).length, ofertas: f.publicaciones.filter((p) => p.oferta).length, inspiradas: f.publicaciones.filter((p) => p.inspirada).length };
      if (f.mejoras) { f.mejoras = { ...f.mejoras, van }; await pdb.q('UPDATE prospeccion.meses SET mejoras=$2 WHERE id=$1', [f.id, JSON.stringify(f.mejoras)]); }
      L(`guiones listos: ${f.publicaciones.length} de ${total}; ${m.tono?.gustan.length ? `${f.publicaciones.filter((p) => p.inspirada).length} inspiradas en lo que más gusta; ` : ''}ángulos ${JSON.stringify(f.publicaciones.reduce((o, p) => ({ ...o, [p.angulo]: (o[p.angulo] || 0) + 1 }), {}))}`);
    } else if (f.publicaciones.some((p) => !p.n)) { await acomodar(); L('ya estaban escritas, faltaba acomodarlas'); } // se detuvo entre escribir la última y acomodarlas (Kiiwik, 30-dic-2026: tres videos con el mismo estilo y sin número)
    // Las que el equipo mandó rehacer llevan guion nuevo, con lo que dijo que estaba mal. Pueden llegar más mientras se hacen otras.
    // Las que se rehacen con fotos del dueño (fotos_dueno.js) se escriben juntas y solo con las fotos menos usadas, que son las nuevas.
    const soloNuevas = () => {
      const previas = f.publicaciones.filter((p) => !(p.por_fotos && p.estado === 'reescribir') && p.escenas), uso = (x) => previas.reduce((t, p) => t + p.escenas.filter((s) => String(s.foto) === String(x.id)).length, 0);
      return { ...m, fotos: [...m.fotos].sort((a, b) => uso(a) - uso(b)).slice(0, Math.max(6, m.fotos.filter((x) => x.origen === 'dueno').length)) };
    };
    // Una que todavía se va a escribir otra vez, o que no salió, no estorba a las nuevas.
    const sirveDePrevia = (p) => p.escenas && (p.anterior || !(p.estado === 'reescribir' || noSalio(p)));
    // Fotos que llegaron con la producción ya soltada (conFotosNuevas): cada una de estas se escribe a partir de la suya. La que no salga se queda con el guion que tenía.
    const aPartirDe = async (van) => {
      for (let i = 0; i < van.length; i += 4) {
        const l = van.slice(i, i + 4), previas = f.publicaciones.filter((p) => !van.includes(p) && sirveDePrevia(p)).concat(van.slice(0, i));
        const suyas = l.map((p) => { const con = m.fotos.find((x) => String(x.id) === String(p.con_foto)), otras = repartirFotos(m.fotos.filter((x) => x !== con), 1, { ya: previas, porUna: 2 })[0] || []; return [String(p.con_foto), ...otras]; });
        const r = parar() ? null : await escribe(m, { cuantas: l.length, previas, suyas, nota: l[0].nota, parar, log: L }).catch((e) => { L(`con sus fotos nuevas: ${e.message}`); return null; }), quedan = [...(r?.publicaciones || [])]; let k = 0;
        for (const p of l) {
          const j = quedan.findIndex((g) => g.escenas.some((e) => String(e.foto) === String(p.con_foto))), g = j >= 0 ? quedan.splice(j, 1)[0] : null;
          for (const x of ['con_foto', 'por_fotos']) delete p[x];
          p.estado = 'pendiente'; p.nota = null;
          if (!g) continue;
          for (const x of [...DEL_VIDEO, 'detalle', 'ruta']) delete p[x];
          Object.assign(p, g, { version: (p.version || 0) + 1, formato: null }); anotacion(p); conSuEstilo(p, m, conEllas(p, 'formato')); k++;
        }
        await guardar(f); L(`a partir de sus fotos nuevas: ${k} de ${l.length}`);
      }
    };
    const conSusFotos = async () => {
      const van = f.publicaciones.filter((p) => p.por_fotos && p.estado === 'reescribir' && !p.revisor?.sigue); // las que rechazó el revisor van de una en una, cada una con su motivo
      if (!van.length) return;
      await conTono();
      const conUna = van.filter((p) => p.con_foto); for (const p of conUna) van.splice(van.indexOf(p), 1);
      if (conUna.length) await aPartirDe(conUna);
      if (!van.length) return;
      const previas = f.publicaciones.filter((p) => !van.includes(p) && p.escenas);
      const r = await escribe(soloNuevas(), { cuantas: van.length, previas, nota: van[0].nota, log: L });
      for (const [i, p] of van.entries()) {
        const g = r.publicaciones[i];
        if (g) { for (const k of ['detalle', 'ruta', 'tomas', 'letra', 'caja', 'vista']) delete p[k]; Object.assign(p, g, { estado: 'pendiente', fijo: false }); anotacion(p); delete p.pantallas; delete p.portada; ponerDetalle(f.publicaciones, m.fotos); p.formato = repartir([p], { fotos: m.fotos.length, desde: p.n + (p.version || 0), junto: conEllas(p, 'formato') })[0]; }
        else volver(p);
      }
      await guardar(f);
      L(`con sus fotos nuevas: ${r.publicaciones.length} de ${van.length} guiones`);
    };
    // Cuando son varias (p.en_lote, prospectos/anuncio_ensayo.js) se escriben juntas, de a cuatro: cada una sabe de las demás y cuesta menos. Las que no salgan siguen de una en una.
    const enLote = async () => {
      const van = f.publicaciones.filter((p) => p.en_lote && p.estado === 'reescribir' && !p.revisor?.sigue && !p.tendencia && !p.oferta && !p.fecha_local && !p.queda);
      if (van.length < 2) return;
      await conTono();
      const previas = f.publicaciones.filter((p) => sirveDePrevia(p) && !van.includes(p)), poner = async (l) => {
        for (const [i, g] of l.entries()) if (van[i].en_lote) { const p = van[i]; for (const k of ['en_lote', 'pantallas', 'portada', 'retocada', 'detalle', 'ruta']) delete p[k]; Object.assign(p, g, { estado: 'pendiente', fijo: false, formato: null }); anotacion(p); }
        await guardar(f);
        const x = parar(); if (x) throw new Error(x);
      };
      const r = await escribe(m, { cuantas: van.length, previas, nota: van[0].nota, log: L, alGuardar: poner, parar: anuncio ? cercaDelTope : parar }).catch((e) => { L(`en lote: ${e.message}`); return null; });
      if (r) await poner(r.publicaciones);
      for (const p of van) delete p.en_lote;
      const nuevas = van.filter((p) => p.estado === 'pendiente'), junto = ponerDetalle(f.publicaciones, m.fotos) && nuevas.some((p) => p.primera) ? f.publicaciones.filter((p) => p.primera && p.formato && !nuevas.includes(p)).map((p) => p.formato) : [], formatos = repartir(nuevas, { fotos: m.fotos.length, desde: n.id % 24, caras: porId(m.fotos), junto });
      nuevas.forEach((p, i) => { p.formato = formatos[i]; });
      await guardar(f); L(`escritas juntas: ${nuevas.length} de ${van.length}`);
    };
    // Lo que pidió el dueño se corrige sobre la misma publicación. Si es solo del texto, se queda con su video. Las que no queden se escriben otra vez (enLote).
    const conRetoque = async () => {
      const vio = f.cambios.at(-1)?.vio, van = f.publicaciones.filter((p) => p.retoca && p.estado === 'reescribir' && !p.revisor?.sigue).sort((x, y) => (y.n === vio) - (x.n === vio)), clase = (p) => `${p.retoca.cambios || 0}-${p.cambios || 0}`;
      const tandas = Object.values(Object.groupBy(van, clase)).flatMap((l) => Array.from({ length: Math.ceil(l.length / 4) }, (_, i) => l.slice(i * 4, i * 4 + 4)));
      let quedan = f.cambios.at(-1)?.rehacer ?? Infinity; // a cuántas les alcanza para hacer otro video
      for (let t = 0; t < tandas.length; t++) {
        if (parar()) return;
        if (anuncio && tandas[t].length > 1 && parar({ correcciones: 3 })) tandas.splice(t, 1, ...tandas[t].map((p) => [p])); // cada una que no queda se pide otra vez: cerca del tope van de una en una
        const l = tandas[t];
        await conTono();
        // Lo que se pidió hasta que se marcaron; si pide algo más mientras tanto, entra en la siguiente vuelta.
        const pide = f.cambios.slice(l[0].retoca.cambios || 0, l[0].cambios || 0), textos = pide.filter((c) => c.escribe).map((c) => c.pide), o = { solo: pide.every((c) => c.solo_texto), log: L }, pedir = (ps) => deps.retocar(ps.map((p) => p.retoca), m, textos, o).catch((x) => { L(`retoque: ${x.message}`); return []; });
        const r = await pedir(l);
        for (const [i, p] of l.entries()) {
          let g = r[i];
          // La que él estaba viendo no puede volverle igual.
          if (g?.igual && pide.some((c) => c.vio === p.n)) { g = (await pedir([p]))[0]; if (g?.igual) g = null; }
          const { retoca, version, cambios } = p, hecha = retoca.estado === 'lista' && retoca.video, deVideo = pide.some((c) => c.voz || c.colores || c.sin), otroVideo = !g || !g.mismoVideo || deVideo; delete p.retoca;
          if (otroVideo && quedan < 1 && hecha) { delete p.anterior; delete p.nota; delete p.en_lote; Object.assign(p, retoca, { version: retoca.version || 0, cambios }); L(`${p.n} se queda como estaba: no alcanza para otro video`); continue; }
          if (otroVideo) quedan--;
          if (!g) continue;
          delete p.en_lote; delete p.nota;
          if (!otroVideo) { if (hecha) delete p.anterior; Object.assign(p, retoca, g.igual ? { version: retoca.version || 0, cambios } : { texto: g.texto, version, cambios }); L(`${p.n} ${g.igual ? 'no le tocaba, se queda igual' : `con lo que pidió, mismo video: ${p.texto.replace(/\n+/g, ' ⏎ ')}`}`); continue; }
          Object.assign(p, { angulo: g.angulo, tema: g.tema, fuente: g.fuente, escenas: g.escenas, cta: g.cta, texto: g.texto, estado: 'pendiente', fijo: false, retocada: true }); anotacion(p);
          p.formato ||= repartir([p], { fotos: m.fotos.length, desde: p.n + (p.version || 0), caras: porId(m.fotos), junto: conEllas(p, 'formato') })[0]; L(`${p.n} con lo que pidió, se hace su video otra vez`);
        }
        await guardar(f);
      }
    };
    /** Lo que falló, corregido sobre la misma publicación: su idea, su tema y sus fotos se quedan (arreglo.js). → false si hay que parar */
    const corrige = async (p) => {
      const { motivos, toca, causa } = p.corrige;
      const g = await deps.corregir(p, conFecha(m, p), { motivos, toca, pedido: p.revisor?.pedido || '', parar: () => parar(anuncio ? { correcciones: -1 } : null), log: L }); // si la IA no contesta, se sigue después: no es que no haya salido
      if (!g && parar()) return false; // se acabó el tope a media corrección: se queda esperando
      if (g) {
        Object.assign(p, g, { estado: 'pendiente' }, p.queda ? { texto: p.queda, fijo: true } : {}); for (const k of ['corrige', 'queda', 'pantallas']) delete p[k]; p.nota = null; delete anotacion(p).sigue;
        if (!p.formato || (p.ruta === 'graficos' && conFotoDe(p, p.formato) === 1 && (p.escenas[1]?.cifra || p.escenas[1]?.items?.length))) conSuEstilo(p, m, conEllas(p, 'formato'));
        L(`${p.n} corregida, misma idea (${causa}): ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla} / ${x.voz}`).join(' · ')} | ${p.cta.titulo} / ${p.cta.accion} / ${p.cta.voz}`);
      } else if (causa === 'foto' && p.ruta === 'graficos' && p.detalle) { // no salió una frase para su foto: va sin ella y sus palabras se revisan otra vez; no se pierde la publicación
        p.detalle = false; p.estado = 'pendiente'; p.nota = null; if (p.queda) Object.assign(p, { texto: p.queda, fijo: true }); for (const k of ['corrige', 'queda', 'pantallas', 'vista', 'portada']) delete p[k]; delete anotacion(p).sigue; conSuEstilo(p, m, conEllas(p, 'formato')); L(`${p.n} no salió una frase para su foto: va sin foto`);
      } else { noSale(p, `no se pudo corregir. ${p.motivo || motivos.join('; ')}`.slice(0, 400), causa); L(`${p.n} sin corregir: ${p.estado}`); }
      await guardar(f);
      return true;
    };
    /** suyas: solo esas (porTurnos). Sin ellas, todas, y antes se pone al día lo que haya pedido el dueño. */
    const reescribe = async (suyas = null) => {
      const estas = (p) => p.estado === 'reescribir' && (!suyas || suyas.includes(p));
      const nuevos = suyas ? 0 : alDiaConCambios(f); if (nuevos) { await guardar(f); L(`lo que pidió el dueño: ${nuevos} se ponen al día`); }
      // Lo que manda rehacer el equipo empieza de cero con el revisor; lo que rechazó él sigue contando sus intentos.
      for (const p of f.publicaciones.filter(estas)) { if (!p.revisor?.sigue && !p.con_foto) { delete p.revisor; delete p.corrige; } }
      if (!suyas || suyas.some(DE_JUNTAS)) { await conRetoque(); await enLote(); await conSusFotos(); } const rechazadas = []; for (const p of f.publicaciones.filter(estas)) {
      if (parar()) return; // con el tope encima no se escribe ninguna más
      if (p.corrige && !p.oferta) { await conTono(); if (!await corrige(p)) return void await guardar(f); continue; }
      await conTono();
      const otras = f.publicaciones.filter((x) => x !== p && sirveDePrevia(x)), o = p.oferta && await (deps.laOferta || laOferta)(n, p.oferta.id);
      // Su promoción sigue: se corrige la misma. Si ya venció, se escribe otra.
      if (p.corrige) { if (o && vigente(o) && o.texto === p.oferta.texto) { if (!await corrige(p)) return void await guardar(f); continue; } delete p.corrige; }
      let g = o && vigente(o) ? await escribirOferta(m, o, { escribir: escribe, previas: otras, nota: p.nota, texto: p.queda && o.texto === p.oferta.texto ? p.queda : '', log: L, idea: await ideaPara(o) }) : null;
      if (g && p.queda && o.texto !== p.oferta.texto) delete p.queda;
      // Sin promoción que decir, una de las otras; si ya tenía video se queda con el de antes.
      if (!g && p.oferta && !p.anterior) { delete p.oferta; delete p.queda; }
      const otra = async (mas = {}) => { const r = await escribe(mas.formato ? { ...m, formulas: [] } : conFecha(p.por_fotos ? soloNuevas() : m, p), { cuantas: 1, previas: otras, cerca: f.publicaciones.filter((x) => x !== p && x.detalle && Math.abs(x.n - p.n) < 3).map((x) => ({ id: String(x.escenas?.[0]?.foto), pegada: Math.abs(x.n - p.n) === 1 })), nota: p.nota, rechazadas: [...rechazadas], parar, ...(p.queda ? { texto: p.queda } : {}), log: L, ...mas }); rechazadas.push(...(r.rechazos || [])); return r.publicaciones[0]; };
      // La de tendencia conserva su formato; si con lo que pidieron ya no cabe, sale como una normal.
      if (!g && p.tendencia) g = await otra(pideFormato(p.tendencia, deps.seguir ? { seguir: deps.seguir } : {}));
      if (!g && !p.oferta) { g = await otra(); if (!g && p.fecha_local?.idea) { delete p.fecha_local.idea; g = await otra(); } if (g) delete p.tendencia; }
      if (g) { Object.assign(p, g, { estado: 'pendiente', fijo: Boolean(p.queda) }, p.queda ? { texto: p.queda } : {}); delete anotacion(p).sigue; for (const k of ['queda', 'pantallas', 'retocada', 'corrige', 'tomas', 'letra', 'caja', 'vista', 'vista_no', 'foto_no', 'nombre_otra', ...(g.detalle ? [] : ['detalle'])]) delete p[k]; if (!g.ruta) delete p.ruta; ponerDetalle(f.publicaciones, m.fotos); if (p.ruta) p.formato = null; p.formato ||= repartir([p], { fotos: m.fotos.length, desde: p.n + (p.version || 0), caras: porId(m.fotos), junto: conEllas(p, 'formato') })[0]; }
      else if (parar()) return void await guardar(f); // se acabó el tope a media escritura: se queda esperando, no es que no haya salido
      else noSale(p, 'no salió un texto nuevo', 'guion');
      await guardar(f);
    } };
    // Los intentos se acabaron en otra vuelta y el mes se retoma: ese guion no pasó, así que se corrige con lo que falló.
    for (const p of f.publicaciones.filter((x) => x.estado === 'pendiente' && x.revisor?.agotada)) { const { causa = 'guion' } = p.revisor; delete p.revisor; if (!deUnaPersona(p) && !aMano.some((x) => huella(x) === huella(p))) { Object.assign(p, { estado: 'reescribir', version: (p.version || 0) + 1, corrige: { cual: 'guion', causa, motivos: [String(p.motivo || 'no pasó la revisión')], toca: { escenas: [], cta: false, todo: true } } }); anotacion(p).sigue = true; } }
    if (!anuncio) await reescribe();
    // Los videos hechos antes de que se pudiera oír también se oyen; si la voz no dice su guion o lee mal la hora, se hacen otra vez.
    for (const p of f.publicaciones.filter((x) => x.estado === 'lista' && x.video && x.escenas && (x.oido === undefined || (HORA_MAL.test(x.oido || '') && (x.version || 0) < HORA_VECES)))) {
      p.oido ??= await Promise.resolve((deps.oir || oir)(p.video)).catch(() => null);
      const mal = p.oido ? compararVoz(p, p.oido) : [];
      if (mal.length) Object.assign(p, { estado: 'pendiente', intentos: 0, motivo: mal.join('; '), version: (p.version || 0) + 1 });
      L(`${p.n} oída: ${p.estado}${mal.length ? ` (${mal.join('; ')})` : ''} | voz: ${p.oido || '(sin oír)'} | ${p.video}`);
    }
    // Los animados con un signo pegado a la palabra resaltada salían "entras ?": se hacen otra vez.
    for (const p of f.publicaciones.filter((x) => x.estado === 'lista' && !x.pegado && /^motion/.test(x.formato) && x.escenas?.some((e) => pegarSignos(e.pantalla) !== e.pantalla))) Object.assign(p, { estado: 'pendiente', intentos: 0, version: (p.version || 0) + 1 });
    // Un mes que salió con otra versión de esta revisión se repasa entero: solo se hacen otra vez las que cambian, con su video puesto mientras.
    const repaso = f.publicaciones.filter((p) => p.repasar && p.estado === 'lista' && p.escenas?.length && !p.anterior);
    if (repaso.length) {
      const copias = repaso.map((p) => { const c = structuredClone(p); delete c.repasar; return c; }), van = new Set(await deps.acomodar(copias, m, { log: L }));
      for (const [i, p] of repaso.entries()) {
        delete p.repasar;
        if (!van.has(p.n)) { p.pantallas = copias[i].pantallas; continue; }
        const antes = structuredClone(p);
        quitarVideo(p, { estado: 'pendiente', motivo: null }); Object.assign(p, { escenas: copias[i].escenas, pantallas: copias[i].pantallas, anterior: antes });
      }
      await guardar(f); L(`repaso de pantallas: ${van.size} de ${repaso.length} se hacen otra vez`);
    }
    // 2) Videos, de a tres
    f.estado = 'videos'; if (/^(publicador|fetch failed|falta PUBLICADOR|revisor sin)/.test(f.error || '')) f.error = null; await guardar(f);
    for (const p of f.publicaciones.filter((x) => x.estado === 'pendiente' && porClave.get(x.formato)?.retirado)) p.formato = repartir([p], { fotos: m.fotos.length, desde: p.n, junto: conEllas(p, 'formato') })[0];
    const colores = await (deps.colores || coloresDelNegocio)(m, e);
    ponerPortadas(f.publicaciones);
    const escritas = new Set([...aMano, ...f.publicaciones.filter(deUnaPersona)].map(huella));
    // Un mes a medias con videos de antes del revisor: pasan por él antes de darse por buenos. Un mes ya terminado no se toca.
    if (!f.listo_en) for (const p of f.publicaciones.filter((x) => x.estado === 'lista' && x.video && x.escenas?.length && !x.revisor && !x.anterior)) { Object.assign(p, { estado: 'pendiente', intentos: 0 }); delete p.video; delete p.imagen; }
    const contesta = { revisarGuion: false, revisarPieza: false }; // ¿ya contestó algo el revisor en esta vuelta? El que lee guiones y el que mira videos son modelos distintos: puede caerse solo uno
    for (const k of ['revisarGuion', 'revisarPieza']) { const de = deps[k]; deps[k] = async (...a) => { const r = await de(...a); if (r) contesta[k] = true; return r; }; }
    const insistio = new WeakSet(); // a estas ya se les preguntó otra vez enseguida
    /** No contestó sobre esta. Si contesta sobre las demás, a la tercera se deja de insistir, para que una sola no detenga el mes; si no contesta nada, se espera. → ¿se dejó? */
    const rendirse = async (p) => {
      const a = anotacion(p), otra = f.publicaciones.find((x) => x !== p && x.escenas?.length && x.cta);
      a.mudo = (a.mudo || 0) + 1; if (a.mudo === 1) a.mudo_en = new Date().toISOString();
      if (a.mudo < 3) return false;
      // Su video ya está hecho y pagado: mientras quien mira los videos no conteste sobre ninguno, está caído y se espera (31-dic-2026: se apartaban tres y se detenía el negocio). Contesta si ya aprobó otra después de callarse sobre esta.
      if (p.espera) { if (!contesta.revisarPieza && !f.publicaciones.some((x) => x !== p && x.hecha_en > a.mudo_en) && a.mudo < MUDO) return false; } else {
        if (!contesta.revisarGuion && otra) await deps.revisarGuion(otra, m, { log: L }).catch(() => null);
        if (!contesta.revisarGuion) return false;
      }
      noSale(p, 'el revisor no pudo revisarla'); L(`${p.n} sin revisar tres veces: ${p.estado}`);
      return true;
    };
    /**
     * Deja los guiones como van a salir: escribe los que hacen falta, acomoda sus pantallas y los pasa por el revisor, las veces que haga
     * falta. Ningún video se hace con un guion que él no aprobó. → por qué hay que parar | null
     */
    const pulir = async (suyas = null) => {
      const estas = suyas ? f.publicaciones.filter((p) => suyas.includes(p)) : f.publicaciones, todas = () => (suyas ? estas : f.publicaciones);
      for (;;) {
        await reescribe(suyas);
        if (todas().some((p) => p.estado === 'reescribir') && parar()) return parar();
        const porVer = todas().filter((p) => p.estado === 'pendiente' && p.pantallas !== PANTALLAS_V && p.escenas?.length && !escritas.has(huella(p)));
        // Antes de revisar sus palabras, cada frase de las primeras va sobre la foto de lo que dice. A las que ya vio el dueño o ya aprobó el revisor no se les mueve nada.
        for (const p of porVer.filter((x) => adelanto && x.primera && !x.ruta && !x.retocada && !x.fijo && !x.anterior && !pasoGuion(x) && x.fotos_de !== lasVoces(x))) { p.fotos_de = lasVoces(p); if (fotoDeCadaFrase(p, m, { abren: conEllas(p, 'foto') })) L(`${p.n} cada frase con su foto: ${p.escenas.map((x) => `[${x.foto}] ${x.pantalla}`).join(' · ')}`); }
        // En las de texto animado la pantalla sí nombra productos que no se ven: ahí no se le quita el nombre a ninguna frase. La única con foto la compara el revisor.
        const conFotos = porVer.filter((p) => p.ruta !== 'graficos'); for (const p of porVer) if (p.ruta === 'graficos') p.pantallas = PANTALLAS_V;
        if (conFotos.length) await deps.acomodar(conFotos, m, { log: L });
        if (porVer.length) await guardar(f);
        // Un mes ya terminado que se reabre (cambió su logo, la voz dijo mal una hora) hace otra vez el video con el texto que ya le aprobaron.
        if (f.listo_en) for (const p of todas().filter((x) => x.estado === 'pendiente' && !x.revisor && !x.anterior && x.escenas?.length)) { anotacion(p).de_antes = true; p.fijo = true; }
        const van = todas().filter((p) => p.estado === 'pendiente' && p.escenas?.length && !pasoGuion(p));
        if (!van.length) return null;
        const alto = parar(), mudas = []; let sin = false;
        if (alto) return alto;
        // Con el tope cerca se leen de uno en uno, y antes de cada tanda se vuelve a mirar.
        for (let i = 0, k; i < van.length && !(i && anuncio && parar()); i += k) { k = anuncio && parar({ guiones: REVISA_A_LA_VEZ }) ? 1 : REVISA_A_LA_VEZ; await Promise.all(van.slice(i, i + k).map(async (p) => {
          p.objetivo = objetivoDe(p, m);
          if (p.anterior && p.anterior.texto === p.texto) p.fijo = true;
          // Los escritos a mano ya los revisó una persona.
          if (escritas.has(huella(p))) { anotacion(p).guion = huella(p); return; }
          const r = await deps.revisarGuion(p, m, { log: L, otras: p.fijo ? [] : f.publicaciones.filter((x) => x !== p && x.cta && sirveDePrevia(x) && (x.estado === 'lista' || pasoGuion(x) || x.n < p.n)) }).catch((x) => { L(`revisor: ${x.message}`); return null; });
          if (!r) { mudas.push(p); return; }
          delete anotacion(p).mudo;
          const fallas = r.aprobada ? [] : fallasDe(r); let quedan = p.ruta === 'graficos' ? fallas.filter((x) => x.causa !== 'foto') : fallas;
          // En un video de texto animado, si otra de sus fotos sí enseña lo que se dice, se cambia ella y el guion queda aprobado (31-dic-2026); si no hay otra, se corrige esa frase.
          if (quedan.length < fallas.length) { const ya = otroDetalle(p, m, f.publicaciones, conEllas(p, 'formato')); if (!ya) quedan = fallas; L(`${p.n} su foto era de otra cosa: ${!ya ? 'se corrige la frase para que vaya con ella' : p.detalle ? `va con la ${p.escenas[0].foto}` : 'va sin foto'}`); }
          if (r.aprobada || (fallas.length && !quedan.length)) anotacion(p).guion = huella(p);
          else if (!rechazar(p, quedan.length < fallas.length ? quedan.map((x) => `${x.criterio}: ${x.detalle}`) : r.motivos, 'guion', { fallas: quedan })) noSale(p);
          L(`${p.n} guion ${pasoGuion(p) ? 'aprobado' : `rechazado: ${r.motivos.join('; ')}`} por el revisor | ${p.objetivo || ''}${pasoGuion(p) ? '' : ` | ${p.estado}`}`);
        })); }
        // En las del anuncio el dueño está esperando: si de otras sí contestó, sobre esta se le pregunta otra vez enseguida, una sola vez, antes de parar todo (2-ene-2027).
        for (const p of mudas) { const otraVez = anuncio && contesta.revisarGuion && !insistio.has(p); insistio.add(p); if (!otraVez && !await rendirse(p)) sin = true; }
        await guardar(f);
        if (sin) return SIN_REVISOR;
      }
    };
    const enPausa = async (por) => { f.estado = 'videos'; f.error = por; await guardar(f); L(`en pausa: ${por}`); return f; };
    /** Tres seguidas apartadas por lo mismo (arreglo.js): se detiene este negocio y nada más de su mes se genera. */
    const frenado = async () => {
      if (!anuncio || f.detenido) return f.detenido || null;
      const r = racha(f.publicaciones);
      if (r) { f.detenido = r; await pdb.q('UPDATE prospeccion.meses SET detenido=$2 WHERE id=$1', [f.id, JSON.stringify(r)]); L(`detenido: las publicaciones ${r.dias.join(', ')} se apartaron seguidas por lo mismo (${r.causa}): ${r.detalle}`); }
      return f.detenido || null;
    };
    const seDetuvo = async () => { f.estado = 'videos'; f.error = null; await guardar(f); return f; };
    /** Los guiones de todas. En las del anuncio, de cuatro en cuatro: si algo del proceso está mal, el freno lo ve antes de gastar en las 30. */
    const pulirTodas = async () => {
      if (!anuncio) return pulir();
      if (alDiaConCambios(f)) await guardar(f);
      for (;;) {
        if (await frenado()) return null;
        const crudas = f.publicaciones.filter(cruda), juntas = crudas.filter(DE_JUNTAS);
        if (!crudas.length) return null;
        const alto = await pulir(juntas.length ? juntas : crudas.slice(0, REVISA_A_LA_VEZ));
        if (alto) return alto;
      }
    };
    const falta = anuncio && solo !== 'guiones' ? null : await pulirTodas();
    if (falta) return enPausa(falta);
    if (f.detenido) return seDetuvo();
    ponerPortadas(f.publicaciones);
    if (!f.calendario && !adelanto) await ponerAdelanto(f, n, m, { colores, L });
    if (solo === 'guiones') { f.estado = 'pendiente'; await guardar(f); L(`guiones listos, ${textoGasto(f.gasto)}; los videos van en su turno`); return f; }
    const queden = () => f.publicaciones.some((p) => ['pendiente', 'reescribir'].includes(p.estado));
    // De las primeras no sobra ninguna: la que se apartó se queda anotada con su causa y en su lugar se escribe otra, hasta dos vueltas. Si se hace de a una, una sola: el dueño está esperando y,
    // si tampoco sale, se sueltan las demás y ve la primera que pase (anuncio_platica.js).
    const otraVuelta = async () => {
      const malas = adelanto && !f.detenido && (adelanto.vueltas || 0) < (adelanto.cuantas > 1 ? 2 : 1) && !parar() ? f.publicaciones.filter((p) => noSalio(p) && !p.repuesta) : [];
      if (!malas.length) return false;
      adelanto.vueltas = (adelanto.vueltas || 0) + 1;
      for (const p of malas) {
        p.repuesta = true; const k = Math.max(...f.publicaciones.map((x) => x.n || 0)) + 1;
        f.publicaciones.push({ n: k, dia: k, primera: true, estado: 'reescribir', formato: null, intentos: 0, sin: [...new Set(f.cambios.flatMap((c) => c.sin || []))], cambios: f.cambios.length, nota: `La de "${p.tema || ''}" no salió: ${p.motivo || 'no pasó la revisión'}. Escribe otra, de otro tema.` });
      }
      await guardar(f);
      return true;
    };
    const conQue = (p) => ({ colores: pedido(f.cambios, 'colores') || colores, deps, aMano: escritas.has(huella(p)), revisada: f.flotante && !n.anuncio_en, estricta: Boolean(n.anuncio_en), junto: conEllas(p, 'formato'), todas: f.publicaciones });
    const comoQuedo = (p) => L(`${p.n} ${p.formato}: ${p.estado}${p.motivo ? ` (${p.motivo})${p.ultimo ? ` ${p.ultimo}` : ''}` : ''}${p.aviso ? ` aviso: ${p.aviso}` : ''}${p.estado === 'lista' ? ` | ${p.duracion}s | voz: ${p.oido || '(sin oír)'} | ${p.video}` : ''}`);
    /** ¿Se paró por algo que no es de esta publicación (el publicador caído, el revisor que no contesta)? Se sigue después, con el mismo video y sin gastarle intentos. */
    const seCayo = async (p) => p.estado === 'pendiente' && (CAIDO.test(p.motivo || '') || (p.motivo === SIN_REVISOR && !await rendirse(p)));
    /** Deja estas listas para pedir su video: el guion aprobado y la imagen fija de sus escenas vista y acomodada (vista.js). → por qué hay que parar | null */
    const alistadas = new Map(); // publicación → cómo iba cuando se alistó
    const alistada = (p) => pasoGuion(p) && alistadas.get(p) === Vista.forma(p);
    const alistar = async (ps) => {
      for (;;) {
        const por = await pulir(ps);
        if (por) return por;
        let otra = false;
        for (const p of ps.filter((x) => x.estado === 'pendiente' && x.escenas?.length)) {
          // Con el guion ya como va a salir: si su estilo le pone un letrero encima a la cara de alguien y hay otro que no, va con ese.
          const caras = porId(m.fotos), antes = p.formato, pierde = antes ? estorba(antes, p, caras) : 1;
          if (pierde) { conSuEstilo(p, m, conEllas(p, 'formato')); if (antes && estorba(p.formato, p, caras) >= pierde) p.formato = antes; }
          if (deps.previa && !escritas.has(huella(p)) && !parar()) {
            const paso = pasoGuion(p), junto = [...conEllas(p, 'formato'), ...f.publicaciones.filter((x) => x !== p && x.formato && Math.abs(x.n - p.n) <= 3).map((x) => x.formato)];
            const r = await deps.previa(p, m, { junto, guardar: guardarImagen, log: L }).catch((x) => { L(`${p.n} imagen fija: ${x.message}`); return null; });
            if (paso && p.revisor?.guion) p.revisor.guion = huella(p); // cambió una foto por otra que muestra lo mismo: sus palabras ya estaban aprobadas
            // Una sola vez: si después de corregir la frase todavía no convence, decide la revisión del video.
            if (r?.falla && !p.vista_no) {
              p.vista_no = true; otra = true; L(`${p.n} antes de hacer el video: ${r.falla.detalle}`);
              mandarCorregir(p, [{ causa: 'foto', detalle: r.falla.detalle, nombra: r.falla.nombra, cita: '' }], [`lo que dice no es lo que se ve en su foto: ${r.falla.detalle}`], { cual: 'guion', toca: { escenas: [r.falla.escena], cta: false, todo: false } });
              continue;
            }
          }
          alistadas.set(p, Vista.forma(p));
        }
        await guardar(f);
        if (!otra) return null;
      }
    };
    /**
     * Las del anuncio (31-dic-2026): los videos se piden de a uno y, mientras uno se revisa, ya se está haciendo el siguiente. Cada publicación está en un solo lugar a la vez (enAire): alistándose,
     * en su video o en revisión. Quien la revisa también la corrige, y hasta que termina nadie más la toca. Las corregidas pasan antes que las nuevas. Antes de pedir otro video se cuenta en el
     * tope lo que ya va en camino. → por qué hay que parar | null
     */
    const porTurnos = async () => {
      const enAire = new Map(); let alto = null, error = null; manos.set(f, enAire);
      const lanzar = (que, ps, hacer) => {
        if (que === 'revisar') aire.revisiones += 1;
        const va = hacer().catch((x) => { error ||= x; alto ||= x.message || 'error'; }).finally(() => { if (que === 'revisar') aire.revisiones -= 1; for (const p of ps) enAire.delete(p); });
        for (const p of ps) enAire.set(p, { que, va });
      };
      const alAire = () => [...enAire.values()].map((x) => x.va), sigue = () => !alto && !f.detenido && !sinCambio(f) && !parar();
      // Primero se espera y luego se anota: con `alto ||= await …`, lo que se anotó mientras tanto (se cayó el revisor) se borraba al terminar esta.
      const prepararlas = async (ps) => { const por = await alistar(ps); alto ||= por; await frenado(); };
      const revisarla = async (p) => {
        await revisarUna(n, p, m, conQue(p)); comoQuedo(p);
        if (await seCayo(p)) alto ||= p.motivo;
        await guardar(f); await frenado();
        if (p.video && !f.calendario && !adelanto) await ponerAdelanto(f, n, m, { colores });
        // La misma mano la corrige; mientras, las demás siguen.
        if (['pendiente', 'reescribir'].includes(p.estado) && !p.en_revision && sigue()) await prepararlas([p]);
      };
      if (alDiaConCambios(f)) await guardar(f);
      for (;;) {
        if (!sigue()) {
          if (enAire.size) { await Promise.all(alAire()); continue; } // lo que ya se pagó se termina
          if (error) throw error;
          if (alto || f.detenido) return alto;
          if (parar()) return parar();
          // Pidió algo a medio camino: ya no hay nada en el aire, se ponen al día y se sigue.
          if (!alDiaConCambios(f)) return null;
          await guardar(f); continue;
        }
        const libres = f.publicaciones.filter((p) => !enAire.has(p) && (p.estado === 'reescribir' || (p.estado === 'pendiente' && p.escenas?.length)));
        // Un reinicio a medias: la que ya tenía su video solo se revisa.
        for (const p of libres) if (p.estado === 'pendiente' && p.espera && !p.en_revision) p.en_revision = { url: p.espera.url };
        for (const p of libres.filter((x) => x.estado === 'pendiente' && x.en_revision)) if (aire.revisiones < A_LA_VEZ) lanzar('revisar', [p], () => revisarla(p));
        const faltan = libres.filter((p) => !p.en_revision), crudas = faltan.filter((p) => !alistada(p)), juntas = crudas.filter(DE_JUNTAS);
        const hechas = faltan.filter(alistada).sort((a, b) => ((b.intentos || 0) > 0) - ((a.intentos || 0) > 0) || a.n - b.n);
        // Las que se escriben juntas esperan a que no haya nada a medias.
        if (juntas.length) { if (!enAire.size) lanzar('alistar', juntas, () => prepararlas(juntas)); } else if (crudas.length && hechas.length < 2 && ![...enAire.values()].some((x) => x.que === 'alistar')) {
          const van = [...crudas].sort((a, b) => ((b.intentos || 0) > 0) - ((a.intentos || 0) > 0) || a.n - b.n).slice(0, REVISA_A_LA_VEZ); lanzar('alistar', van, () => prepararlas(van));
        }
        const p = hechas[0];
        if (p && aire.revisiones < A_LA_VEZ) {
          // Con algo en el aire, se cuenta también este video y su revisión; si no cabe, se espera a ver cuánto costó de verdad lo que va.
          aire.videos += 1; aire.revisiones += 1; const noCabe = enAire.size && parar(); aire.videos -= 1; aire.revisiones -= 1;
          if (!noCabe) {
            enAire.set(p, { que: 'video', va: null }); aire.videos += 1;
            const hecho = await enTurno(() => pedirVideo(n, f.mes, p, m, conQue(p))).finally(() => { aire.videos -= 1; enAire.delete(p); });
            if (hecho) lanzar('revisar', [p], () => revisarla(p)); // ya se pagó: se revisa aunque después no alcance para otra
            else { comoQuedo(p); if (await seCayo(p)) alto ||= p.motivo; await frenado(); }
            await guardar(f);
            continue;
          }
        }
        if (!enAire.size) {
          for (const p of f.publicaciones.filter((x) => x.estado === 'pendiente' && !x.escenas?.length)) noSale(p, 'se quedó sin guion', 'guion');
          return null;
        }
        await Promise.race(alAire());
      }
    };
    do {
    if (anuncio) { const alto = await porTurnos(); if (f.detenido) return seDetuvo(); if (alto) return enPausa(alto); } else for (;;) {
      const alto = await pulir();
      if (alto) return enPausa(alto);
      ponerPortadas(f.publicaciones);
      // Con el guion ya como va a salir: si su estilo le pone un letrero encima a la cara de alguien y hay otro que no, va con ese.
      const caras = porId(m.fotos);
      for (const p of f.publicaciones.filter((x) => x.estado === 'pendiente' && x.escenas?.length && !x.espera)) {
        const pierde = p.formato ? estorba(p.formato, p, caras) : 1, otro = pierde && repartir([p], { fotos: m.fotos.length, desde: p.n + (p.version || 0), caras, junto: conEllas(p, 'formato') })[0];
        if (otro && (!p.formato || estorba(otro, p, caras) < pierde)) p.formato = otro;
      }
      const cola = f.publicaciones.filter((p) => p.estado === 'pendiente');
      if (!cola.length) break;
      let caido = null;
      await Promise.all(Array.from({ length: A_LA_VEZ }, async (_, i) => {
        for (let p; cola.length && !sinCambio(f) && !(caido ||= parar()) && (p = tomarDe(cola, i === 0));) { // si pidió algo a medio camino, primero se pone en las que faltan: no se hacen dos veces
          // sin nada en la fila no hay por qué frenar
          await hacerUna(n, f.mes, p, m, conQue(p));
          comoQuedo(p);
          if (await seCayo(p)) caido = p.motivo;
          await guardar(f);
          if (p.video && !f.calendario && !adelanto) await ponerAdelanto(f, n, m, { colores });
        }
      }));
      if (!f.calendario && !adelanto) await ponerAdelanto(f, n, m, { colores, L });
      if (caido) return enPausa(caido);
    }
    // Los que no se pudieron oír se intentan otra vez al final; si la voz no dice su texto, se le avisa a la operadora.
    for (const p of f.publicaciones.filter((x) => x.estado === 'lista' && x.video && x.escenas && !x.oido)) {
      p.oido = await Promise.resolve((deps.oir || oir)(p.video)).catch(() => null);
      const mal = p.oido ? compararVoz(p, p.oido) : [];
      // El revisor la aprobó sin poder oírla: si la voz no dice su texto, no pasa. En un mes de antes se le avisa a la operadora, como siempre.
      if (mal.length && p.revisor?.pieza) {
        Object.assign(p, { estado: 'pendiente', motivo: mal.join('; '), version: (p.version || 0) + 1 }); repetirToma(p, malOidas(p, p.oido));
        if ((p.intentos || 0) >= INTENTOS) noSale(p, p.motivo, 'voz');
        continue;
      }
      if (mal.length) p.aviso = `fíjate: ${mal.join('; ')}`.slice(0, 300);
      else if (!p.oido && p.revisor?.pieza && f.flotante && !n.anuncio_en && !/no se pudo oír/.test(p.aviso || '')) p.aviso = `fíjate: no se pudo oír su voz; óyela antes de aprobarla${p.aviso ? `. ${p.aviso.replace(/^(fíjate|por revisar): /, '')}` : ''}`.slice(0, 300);
      cerrar(p);
    }
    } while (queden() || await otraVuelta());
    if (adelanto) {
      const suelto = Boolean(f.adelanto.suelto_en), ya = f.publicaciones.filter((p) => p.estado === 'lista').length;
      f.estado = suelto ? 'guiones' : 'adelanto'; f.error = null; f.adelanto.listo_en = new Date().toISOString();
      // Las dos cosas en una: con el estado solo, un reinicio en medio lo dejaría esperando para siempre.
      await guardar(f, { adelanto: { listo_en: f.adelanto.listo_en, vueltas: adelanto.vueltas || 0 } });
      L(`las primeras ${ya} de ${total} listas, ${textoGasto(f.gasto)}; las demás ${suelto ? 'ya siguen' : 'esperan a que las vea'}`);
      return f;
    }
    const conFotos = f.fotos_dueno?.rehace?.length && !f.fotos_dueno.listas_en ? await import('./fotos_dueno.js') : null;
    if (conFotos) {
      const C = await import('../calendario/index.js'), r = conFotos.respetar(f.publicaciones, (await C.leer(f.calendario))?.decisiones);
      await conFotos.alTerminar(n, f, r);
      L(`con sus fotos: días ${r.nuevas.join(', ') || '-'}${r.quedan.length ? `; ya las había decidido y se quedan como estaban: ${r.quedan.join(', ')}` : ''}`);
    }
    // 3) Calendario
    const buenas = f.publicaciones.filter((p) => p.estado === 'lista' || p.anterior);
    if (buenas.length < Math.min(delMes, 12)) { f.estado = 'error'; f.error = `solo salieron ${buenas.length} de ${delMes}`; await guardar(f); L(f.error); return f; }
    // El día se fija la primera vez: rehacer una no mueve las demás (lo que aprobó el cliente va por día).
    if (!f.calendario) buenas.forEach((p, i) => { p.dia = i + 1; });
    else ponerDiaLibre(buenas);
    await estrenar(f);
    f.calendario = await ponerCalendario(f, n, m, { colores });
    f.estado = queden() ? 'videos' : 'listo'; f.error = buenas.length < delMes ? `salieron ${buenas.length} de ${delMes}` : null;
    await guardar(f);
    await pdb.q('UPDATE prospeccion.meses SET calendario=$2, listo_en=coalesce(listo_en, now()) WHERE id=$1', [f.id, f.calendario]);
    await (await import('./revision.js')).quitarSiCambio(f.id);
    if (conFotos) await conFotos.avisarListas(n, f, { avisar: deps.avisar });
    L(`listo: ${buenas.length} publicaciones, calendario ${f.calendario}, ${textoGasto(f.gasto)}`);
    return f;
  } finally {
    const f = vivos.get(id); enMarcha.delete(id); vivos.delete(id);
    if (f?.cambios?.length && ['listo', 'adelanto', 'guiones'].includes(f.estado)) { const van = await alCorriente(id, f).catch((e) => { log(`lo que pidió el dueño: ${e.message}`); return 0; }); if (van) { f.estado = 'videos'; log(`${van} se ponen al día con lo que pidió el dueño al final`); } }
  }
}

/** Una que había fallado y salió después entra en el primer día libre; las que ya tenían su día no se mueven. */
export function ponerDiaLibre(pubs) {
  const visto = new Set(), sobran = [];
  for (const p of pubs) { if (p.dia && !visto.has(p.dia)) visto.add(p.dia); else sobran.push(p); }
  for (const p of sobran) { let d = 1; while (visto.has(d)) d++; p.dia = d; visto.add(d); }
  return pubs;
}

/** Hacer un mes tarda horas y el negocio puede aceptar entre tanto: el inicio se lee al guardar y otra vez después. */
async function guardarCon(C, f, datos, n) {
  if (!f.flotante) return C.guardar(datos);
  await C.migrar(); const tenia = (await C.porReferencia(datos.referencia))?.inicio || null;
  const inicio = async () => (await pdb.q('SELECT inicio FROM prospeccion.meses WHERE id=$1', [f.id])).rows[0]?.inicio || null;
  const antes = await inicio(), r = await C.guardar({ ...datos, flotante: true, inicio: antes }), ahora = await inicio();
  if (ahora !== antes) await C.guardar({ ...datos, flotante: true, inicio: ahora });
  // El día y la hora se ponen mientras el calendario se arma o cuando empieza a tener fechas; uno terminado que ya las tenía no se mueve.
  if (ahora && (!f.calendario || tenia !== ahora)) await C.ponerAgenda(r.token, await agendaPara(n, f.publicaciones.filter((p) => p.dia), ahora));
  return r;
}

/** Crea o actualiza la página del calendario con lo que ya está. Los días quedan seguidos, sin huecos. → token */
export async function ponerCalendario(f, n, m, { colores = [] } = {}) {
  const C = await import('../calendario/index.js');
  const { coloresVideo } = await import('./plantillas.js');
  const c = coloresVideo(colores);
  const r = await guardarCon(C, f, { referencia: `prospecto:${n.folio}:${f.mes}`, negocio: n.nombre, mes: f.mes, color: c.fondo === '#17130f' ? (colores[0] || null) : c.fondo, logo: m.logo,
    publicaciones: f.publicaciones.map((p) => (p.estado === 'lista' ? p : p.anterior && { ...p.anterior, dia: p.dia })).filter(Boolean).map((p) => ({ dia: p.dia, imagen: p.imagen, video: p.video, texto: p.texto, vence: p.vence, redes: ['facebook', 'instagram'] })) }, n);
  return r.token;
}

/**
 * Adelanto para el equipo mientras se hacen los videos: el mismo calendario (y la misma liga) con la foto, el texto y lo que
 * dirá cada video. El negocio no lo ve ni se le puede enviar: el mes sigue sin calendario hasta que esté completo.
 */
export async function ponerAdelanto(f, n, m, { colores = [], L = () => {} } = {}) {
  try {
    ponerPortadas(f.publicaciones);
    const url = new Map(m.fotos.map((x) => [String(x.id), x.url]));
    const pubs = f.publicaciones.filter((p) => p.escenas?.length && (p.estado === 'lista' || (p.estado === 'pendiente' && pasoGuion(p)))).map((p) => (p.estado === 'lista' && p.video
      ? { dia: p.dia, imagen: p.imagen, video: p.video, texto: p.texto, vence: p.vence }
      : { dia: p.dia, imagen: url.get(String(p.escenas[p.portada].foto)), texto: p.texto, vence: p.vence, adelanto: { formato: porClave.get(p.formato)?.nombre || '', escenas: p.escenas.map((x) => ({ pantalla: x.pantalla, voz: x.voz })), cierre: `${p.cta.titulo}. ${p.cta.voz}` } })).filter((p) => p.imagen);
    if (!pubs.some((p) => p.adelanto)) return null;
    const { coloresVideo } = await import('./plantillas.js'), c = coloresVideo(colores), C = await import('../calendario/index.js');
    const r = await guardarCon(C, f, { referencia: `prospecto:${n.folio}:${f.mes}`, negocio: n.nombre, mes: f.mes, color: c.fondo === '#17130f' ? (colores[0] || null) : c.fondo, logo: m.logo, publicaciones: pubs }, n);
    L(`adelanto del calendario ${r.token}: ${pubs.filter((p) => p.video).length} de ${pubs.length} con video`);
    return r.token;
  } catch (e) { L(`adelanto del calendario: ${e.message}`); return null; }
}

/** "Modificar video" (el equipo, desde el calendario): se hace otro desde cero, con guion y formato nuevos; el de ahora se queda hasta que esté. El texto de la publicación no cambia, tampoco si ya lo corrigieron (23-dic-2026, Sebastián: tiene su propio botón). */
const NO_SALIO = 'fíjate: no salió el video nuevo y quedó el de antes';
export async function rehacer(cal, dia, nota = '') {
  const [, folio, mes] = /^prospecto:([a-z0-9]+):(\d{4}-\d\d)$/.exec(cal.referencia || '') || [];
  const n = folio && await pdb.porFolio(folio);
  const guardada = n && (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 AND mes=$2', [n.id, mes])).rows[0], f = vivos.get(guardada?.id) || guardada;
  const p = f?.publicaciones.find((x) => x.dia === dia && ['lista', 'pendiente', 'reescribir'].includes(x.estado));
  if (!p) throw Object.assign(new Error('No encontré esa publicación.'), { status: 404 });
  if (cal.decisiones?.[dia]?.publicada_en) throw Object.assign(new Error('Esa publicación ya salió.'), { status: 409 });
  if (p.estado !== 'lista') return { mensaje: 'Su video ya se está regenerando.' };
  const { anterior: _, ...antes } = p, corregido = cal.decisiones?.[dia]?.texto || null, queda = corregido || p.texto;
  Object.assign(p, { anterior: antes, rehecha: true, queda, estado: 'reescribir', nota: String(nota).trim().slice(0, 600), version: (p.version || 0) + 1, intentos: 0, sin: [p.formato].filter(Boolean), motivo: null, aviso: null });
  // Las del negocio de prueba son copias sin guion: su formato se escoge cuando ya lo tienen.
  p.formato = p.escenas?.length ? repartir([p], { fotos: f.fotos?.length || 3, desde: p.n + p.version })[0] : null;
  await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', intentos=0 WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones)]);
  f.estado = 'videos';
  await (await import('../calendario/index.js')).olvidar(cal.token, dia, { texto: corregido });
  return { mensaje: 'El video se está regenerando.' };
}

/* ---------------- Promociones confirmadas (ofertas_confirmar.js) ---------------- */
const mesNuevo = async (n) => { await migrar(); const f = (await pdb.q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id])).rows[0]; return vivos.get(f?.id) || f || null; };
/** Qué publicaciones de su mes hablan de cada oferta y si ya hay un mes escrito donde meter otra. → { usadas: { id: [días] }, puede } */
export async function mesParaOfertas(n) {
  const f = await mesNuevo(n), usadas = {};
  for (const p of f?.publicaciones || []) if (p.oferta && p.dia) (usadas[p.oferta.id] ||= []).push(p.dia);
  return { usadas, puede: Boolean(f?.publicaciones.some((p) => p.escenas)) };
}
const calendarioDe = async (n, f) => (await import('../calendario/index.js')).porReferencia(`prospecto:${n.folio}:${f.mes}`).catch(() => null);
/** La manda escribir otra vez: con esa oferta, o sin ninguna. Mientras, se ve la que tenía. */
async function mandarEscribir(f, cal, p, { oferta = null, nota = '' }) {
  const { anterior: _, ...antes } = p, tenia = p.estado === 'lista' && p.video;
  quitarVideo(p, { estado: 'reescribir', nota, rehecha: true, motivo: null });
  delete p.queda; delete p.oferta;
  Object.assign(p, tenia ? { anterior: antes } : {}, oferta ? { oferta: { id: oferta.id, texto: oferta.texto } } : {});
  p.formato = repartir([p], { fotos: f.fotos?.length || 3, desde: p.n + p.version })[0];
  // Solo un mes ya terminado vuelve a la fila; uno que se está haciendo sigue en su lugar.
  await pdb.q(`UPDATE prospeccion.meses SET publicaciones=$2, estado=CASE WHEN estado IN ('listo','error') THEN 'videos' ELSE estado END, intentos=0 WHERE id=$1`, [f.id, JSON.stringify(f.publicaciones)]);
  if (['listo', 'error'].includes(f.estado)) f.estado = 'videos';
  if (cal && p.dia) await (await import('../calendario/index.js')).olvidar(cal.token, p.dia);
}
/** "Hacer su publicación": la mete en un mes ya escrito, en lugar de una que nadie ha aprobado, del ángulo que más se repite. Solo cuando el equipo lo pide. */
export async function hacerDeOferta(n, id, { ahora = new Date() } = {}) {
  const no = (motivo) => ({ ok: false, motivo }), o = await laOferta(n, id), f = await mesNuevo(n);
  if (!vigente(o, ahora)) return no('Primero confirma que sigue vigente.');
  if (!f?.publicaciones.some((p) => p.escenas)) return no('Sus publicaciones todavía no se escriben. Esta va a entrar sola.');
  const de = f.publicaciones.filter((p) => p.oferta);
  if (de.some((p) => p.oferta.id === o.id)) return no('Esa promoción ya tiene su publicación.');
  if (de.length >= TOPE_MES) return no(`Su mes ya tiene ${TOPE_MES} publicaciones de promociones y precios.`);
  const cal = await calendarioDe(n, f), hoy = fechaLocal(ahora), cuantas = (a) => f.publicaciones.filter((p) => p.angulo === a).length;
  const aTiempo = (p) => { const d = f.flotante && !f.inicio ? null : fechaDe(f, p.dia); return d ? d > hoy && (!o.hasta || d <= o.hasta) : alcanza(o, { ahora }); };
  const libre = (p) => p.dia && p.escenas && !p.oferta && !p.rehecha && !p.anterior && ['lista', 'pendiente'].includes(p.estado) && !cal?.decisiones?.[p.dia]?.estado && !cal?.decisiones?.[p.dia]?.publicada_en;
  const l = f.publicaciones.filter(libre), t = l.filter(aTiempo);
  if (!t.length) return no(l.length ? 'Termina antes de que salgan sus publicaciones.' : 'No queda ninguna publicación sin aprobar que se pueda cambiar.');
  const p = t.sort((a, b) => Boolean(cal?.revision?.[a.dia]) - Boolean(cal?.revision?.[b.dia]) || cuantas(b.angulo) - cuantas(a.angulo) || b.dia - a.dia)[0];
  await mandarEscribir(f, cal, p, { oferta: o });
  console.log(`[ofertas] ${n.folio} día ${p.dia}: se escribe con "${o.texto}"`);
  return { ok: true, dia: p.dia };
}
/** Cambió o terminó una oferta: sus publicaciones que no han salido se escriben otra vez, con lo nuevo o sin ella. → cuántas */
export async function corregirOferta(n, o, { sigue }) {
  const f = await mesNuevo(n), van = (f?.publicaciones || []).filter((p) => p.oferta?.id === o.id && !(sigue && p.oferta.texto === o.texto));
  if (!van.length) return 0;
  const cal = await calendarioDe(n, f);
  let k = 0;
  for (const p of van) if (!cal?.decisiones?.[p.dia]?.publicada_en) { await mandarEscribir(f, cal, p, { oferta: sigue ? o : null, nota: sigue ? '' : 'La promoción que decía ya terminó. Escribe otra, sin precios ni promociones.' }); k++; }
  return k;
}
