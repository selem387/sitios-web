// Llamadas a Anthropic para la entrevista: JSON forzado vía tool_use, con usage para el log.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../config.js';
import { anotarIA } from '../medidor.js';

export const MODELO_ARI = config.entrevistaModel;
export const MODELO_MEMORIA = config.entrevistaMemoriaModel;

/** Dentro de las comillas, los saltos de línea y tabuladores quedan escapados; fuera de ellas no se toca nada. */
const escaparControles = (t) => { let dentro = false, sale = ''; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '\\' && dentro) { sale += c + (t[++i] ?? ''); continue; } if (c === '"') dentro = !dentro; sale += dentro && c < ' ' ? ({ '\n': '\\n', '\r': '\\r', '\t': '\\t' }[c] || ' ') : c; } return sale; };
/** JSON.parse que corrige el error típico del modelo: una llave o corchete de cierre de más (cierra el objeto antes de tiempo). */
export function parsearReparando(t) {
  let txt = String(t || ''), controles = 0;
  for (let i = 0; i < 6; i++) {
    try { return JSON.parse(txt); } catch (err) {
      const pos = Number((String(err.message).match(/position (\d+)/) || [])[1]);
      if (!Number.isFinite(pos)) return null;
      // Un salto de línea o un tabulador sin escapar dentro de un texto (28-dic-2026: una reseña copiada tal cual dejó a un salón sin sus servicios).
      if (/control character/i.test(err.message)) { txt = escaparControles(txt); if (++controles > 1) return null; continue; }
      // Quita el último } o ] antes de la posición del error (el cierre sobrante) y reintenta.
      const j = Math.max(txt.lastIndexOf('}', pos - 1), txt.lastIndexOf(']', pos - 1));
      if (j < 0) return null;
      txt = txt.slice(0, j) + txt.slice(j + 1);
    }
  }
  return null;
}

// Si el modelo no devuelve JSON, se reintenta una vez (23-nov-2026, Intiviso Lab: el turno de Ari se cayó y el cliente
// tuvo que escribir "¿qué pasó?").
export async function pedirJSON(opciones) {
  try { return await pedirJSONUnaVez(opciones); } catch (err) {
    if (!/no devolvió JSON/.test(String(err?.message))) throw err;
    console.error('[pedirJSON] sin JSON, reintento');
    return pedirJSONUnaVez(opciones);
  }
}

/**
 * Pide a un modelo por su nombre. La pasarela contesta con qwen-plus cualquier petición con formato de Claude, sin importar cuál se
 * pida; con formato de chat sí respeta el nombre, y corta a los 150 segundos. Si contesta otro modelo (su respaldo), lanza.
 */
async function pedirPorChat({ system, contenido, schema, chat, max_tokens, timeoutMs }) {
  const t0 = Date.now(), res = await fetch(`${config.anthropicBaseUrl}/v1/chat/completions`, {
    method: 'POST', headers: { 'x-api-key': config.anthropicApiKey, authorization: `Bearer ${config.anthropicApiKey}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ model: chat, max_tokens, enable_thinking: true, thinking_budget: 2500, messages: [
      { role: 'system', content: `${system}\n\nResponde solo con un objeto JSON válido, sin texto antes ni después, con esta forma:\n${JSON.stringify(schema || { type: 'object' })}` }, { role: 'user', content: contenido }] }),
  });
  const json = await res.json(), fue = res.headers.get('x-ia-modelo') || json?.model || chat;
  anotarIA({ usage: json?.usage }, fue);
  if (!res.ok) throw new Error(`${chat}: ${json?.error?.message || res.status}`);
  if (!fue.startsWith(chat)) throw new Error(`${chat}: contestó ${fue}`);
  const m = String(json.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/), data = m && parsearReparando(m[0]);
  if (!data) throw new Error('Claude no devolvió JSON');
  return { data, usage: { input_tokens: json.usage?.prompt_tokens || 0, output_tokens: json.usage?.completion_tokens || 0 }, model: chat, duracion_ms: Date.now() - t0 };
}

async function pedirJSONUnaVez({ system, contenido, schema, model = MODELO_ARI, max_tokens = 2000, timeoutMs = 120000, chat = null }) {
  if (chat) return pedirPorChat({ system, contenido, schema, chat, max_tokens, timeoutMs });
  const apiKey = config.anthropicApiKey;
  if (!apiKey) throw new Error('Falta ANTHROPIC_API_KEY');
  const content = typeof contenido === 'string' ? [{ type: 'text', text: contenido }] : contenido;
  // Algunos modelos no aceptan tool_choice forzado: se pide por instrucción y se cae a JSON en texto si hace falta.
  const body = {
    model,
    max_tokens,
    system: `${system}\n\nRESPONDE SIEMPRE llamando a la herramienta "responder" con el JSON pedido. No escribas texto fuera de la herramienta.`,
    messages: [{ role: 'user', content }],
    tools: [{ name: 'responder', description: 'Entrega la respuesta en el formato pedido.', input_schema: schema || { type: 'object' } }],
    tool_choice: { type: 'auto' },
  };
  const t0 = Date.now();
  const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json();
  anotarIA(json, model);
  if (!res.ok) throw new Error(`Claude: ${json?.error?.message || res.status}`);
  const call = (json.content || []).find((b) => b.type === 'tool_use' && b.name === 'responder');
  let data = call?.input;
  if (!data) {
    const texto = (json.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    const m = texto.match(/\{[\s\S]*\}/);
    if (m) { try { data = JSON.parse(m[0]); } catch { data = parsearReparando(m[0]) || undefined; } }
  }
  // A veces la respuesta llega envuelta como texto ({ _texto: "{...}" } desde el gateway, o un solo campo string con el JSON): se desenvuelve.
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const llaves = Object.keys(data);
    const crudo = typeof data._texto === 'string' ? data._texto : (llaves.length === 1 && typeof data[llaves[0]] === 'string' ? data[llaves[0]] : null);
    if (crudo && /^\s*[{[]/.test(crudo)) {
      const m = crudo.match(/\{[\s\S]*\}/);
      if (m) { const d = parsearReparando(m[0]); if (d && typeof d === 'object') data = d; }
    }
  }
  if (!data) throw new Error('Claude no devolvió JSON');
  // La pasarela dice qué modelo contestó de verdad.
  return { data, usage: json.usage || {}, model: json._gateway?.modelo || model, duracion_ms: Date.now() - t0 };
}

// Describe una imagen (contenido, calidad, orientación) para `assets.descripcion_ia`.
export async function describirImagen(url) {
  try {
    const r = await pedirJSON({
      model: MODELO_MEMORIA,
      max_tokens: 300,
      system: 'Describes fotos que un emprendedor manda para su página web. Responde en español, breve y útil para un diseñador.',
      contenido: [
        { type: 'image', source: { type: 'url', url } },
        { type: 'text', text: 'Describe la imagen en una frase (qué se ve, si es local, producto, personas, logo), su calidad (buena/regular/mala: nitidez, luz, tamaño) y orientación.' },
      ],
      schema: {
        type: 'object',
        properties: {
          descripcion: { type: 'string' },
          tipo: { type: 'string', enum: ['logo', 'foto_local', 'foto_producto', 'foto_equipo', 'foto_fundador', 'foto_otro', 'documento'] },
          calidad: { type: 'string', enum: ['buena', 'regular', 'mala'] },
          orientacion: { type: 'string', enum: ['horizontal', 'vertical', 'cuadrada'] },
        },
        required: ['descripcion', 'tipo', 'calidad'],
      },
    });
    return r.data;
  } catch {
    return null;
  }
}

// Interpreta una imagen que llega cuando el cliente YA tiene su página (pedidos de cambio).
// Usa señales: la etapa (página generada), el texto del mismo mensaje, la conversación reciente y lo que se ve.
// uso: foto (material para poner en la página) · captura_pagina (pantallazo de SU página: señala qué cambiar)
//      · referencia_diseno (otra página o diseño que le gusta) · texto_nuevo (imagen con un texto que quiere en su página)
export async function interpretarImagenCambio(url, { texto = '', mismoMensaje = false, historial = '', urlPagina = '' } = {}) {
  try {
    const r = await pedirJSON({
      model: MODELO_ARI,
      max_tokens: 1500,
      system: `El cliente ya tiene su página web generada y está pidiendo cambios por chat. Te manda una imagen. Decide para qué la manda usando TODAS las señales:
- Etapa: la página ya existe, así que una captura de pantalla de una página web (barra del navegador, menú, botones, textos de la página, marcas o flechas encima) casi siempre es para SEÑALAR un cambio, no para publicarla.
- Texto del mismo mensaje: si dice "cambia esto", "aquí", "donde dice", "lo que encerré", "así no", "quiero que se vea como esta", es captura o referencia. Si dice "pon esta foto", "agrega esta", "usa esta en…", "cambia la foto por esta", es foto.
- Lo que se ve: una fotografía real (personas, lugar, producto) sin interfaz es foto; un pantallazo es captura_pagina si es su página (su nombre/logo/textos) o referencia_diseno si es otra; una nota, mensaje o documento con un texto que quiere en su página es texto_nuevo.
- Si el texto dice que esas imágenes van en la página ("donde deben ir estas imágenes", "crea una sección con estas fotos", "agrega estas", "pon estas en…"), son FOTOS PARA PUBLICAR (uso=foto), aunque traigan textos, logos, mapas o paneles encima: son material del cliente.
- Si de verdad no se puede saber, uso = duda.
Transcribe TODO el texto visible de la imagen, letra por letra (sin corregir), en el orden en que se lee.`,
      contenido: [
        { type: 'image', source: { type: 'url', url } },
        { type: 'text', text: `${urlPagina ? `PÁGINA DEL CLIENTE: ${urlPagina}\n` : ''}TEXTO QUE VINO ${mismoMensaje ? 'EN EL MISMO MENSAJE' : 'CERCA DE LA IMAGEN'}: ${texto || '(ninguno)'}\nCONVERSACIÓN RECIENTE:\n${historial || '(nada)'}` },
      ],
      schema: {
        type: 'object',
        properties: {
          uso: { type: 'string', enum: ['foto', 'captura_pagina', 'referencia_diseno', 'texto_nuevo', 'duda'] },
          razon: { type: 'string', description: 'Qué señales usaste, en una frase.' },
          descripcion: { type: 'string', description: 'Qué se ve, en una frase.' },
          transcripcion: { type: 'string', description: 'Todo el texto visible, tal cual.' },
          senala: { type: 'string', description: 'Si es captura o referencia: qué parte marca o muestra (sección, texto encerrado, flechas, tachones) y qué parece pedir. Vacío si es foto.' },
          tipo: { type: 'string', enum: ['logo', 'foto_local', 'foto_producto', 'foto_equipo', 'foto_fundador', 'foto_otro'], description: 'Solo si uso=foto.' },
          calidad: { type: 'string', enum: ['buena', 'regular', 'mala'] },
        },
        required: ['uso', 'descripcion'],
      },
    });
    return r.data;
  } catch (err) {
    console.error('interpretarImagenCambio', err.message);
    return null;
  }
}

// Transcribe audio: Whisper (OpenAI) si hay llave; si no, un servicio externo compatible con
// POST {url} → {texto, duracion} (por ejemplo el `render` de creador_video).
export async function transcribirAudio(url, { espera = 4000 } = {}) {
  if (!config.openaiApiKey && !config.transcribirUrl && !hayPasarela()) return null;
  for (let i = 0; i < 2; i++) {
    if (i) await new Promise((r) => setTimeout(r, espera));
    const t = await transcribirUnaVez(url) || await transcribirPorPasarela(url);
    if (t) return t;
  }
  return null;
}
// Lo que falla se dice en el registro: el 23-dic-2026 dejó de oír casi todos los videos y no quedó por qué.
const noOyo = (que, r, j) => { console.error(`[transcribir] ${que} ${r.status}: ${String(j?.error?.message || j?.error || 'sin texto').slice(0, 200)}`); return null; };
/** ¿La IA sale por la pasarela de IAprop y no directo a Anthropic? */
const hayPasarela = () => Boolean(config.anthropicApiKey) && !/api\.anthropic\.com/.test(config.anthropicBaseUrl);
const correr = promisify(execFile);
/** Lo que se oye de un video, en mp3 chico: enteros pesan de más y la pasarela los rechaza. → data URI, o null si no se pudo */
async function soloAudio(url) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'oir-'));
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) return null;
    await fs.writeFile(path.join(dir, 'v.mp4'), Buffer.from(await r.arrayBuffer()));
    await correr('ffmpeg', ['-v', 'error', '-i', path.join(dir, 'v.mp4'), '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', path.join(dir, 'a.mp3')], { timeout: 60000 });
    return `data:audio/mpeg;base64,${(await fs.readFile(path.join(dir, 'a.mp3'))).toString('base64')}`;
  } catch (e) { console.error(`[transcribir] sin separar el audio: ${String(e.message).slice(0, 160)}`); return null; }
  finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/**
 * Segundo camino para oír: el 23-dic-2026 Google retiró el modelo que usa el render de creador_video y ni los videos ni las notas de
 * voz de los clientes se podían pasar a texto.
 */
async function transcribirPorPasarela(url) {
  if (!hayPasarela()) return null;
  try {
    const audio = /\.mp4(\?|$)/i.test(url) ? await soloAudio(url) : null;
    const r = await fetch(`${config.anthropicBaseUrl}/v1/chat/completions`, {
      method: 'POST', headers: { 'x-api-key': config.anthropicApiKey, authorization: `Bearer ${config.anthropicApiKey}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(180000),
      body: JSON.stringify({ model: 'qwen3-asr-flash', messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: audio || url } }] }], asr_options: { language: 'es', enable_itn: false } }),
    });
    const j = await r.json().catch(() => ({})), texto = String(j.choices?.[0]?.message?.content || '').trim();
    return r.ok && texto && texto !== '-' ? { texto, duracion: null } : noOyo('pasarela', r, j);
  } catch (e) { console.error(`[transcribir] pasarela: ${e.message}`); return null; }
}
async function transcribirUnaVez(url) {
  try {
    if (config.openaiApiKey) {
      const src = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!src.ok) return null;
      const blob = await src.blob();
      const fd = new FormData();
      fd.append('file', blob, 'audio.ogg');
      fd.append('model', 'whisper-1');
      fd.append('language', 'es');
      const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST', headers: { authorization: `Bearer ${config.openaiApiKey}` }, body: fd, signal: AbortSignal.timeout(180000),
      });
      const j = await r.json().catch(() => ({}));
      return r.ok && j.text ? { texto: j.text, duracion: null } : noOyo('openai', r, j);
    }
    if (config.transcribirUrl) {
      const r = await fetch(config.transcribirUrl, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-key': config.transcribirKey }, body: JSON.stringify({ url }), signal: AbortSignal.timeout(180000),
      });
      const j = await r.json().catch(() => ({}));
      return r.ok && j.texto ? j : noOyo('servicio', r, j);
    }
  } catch (e) { console.error(`[transcribir] ${e.message}`); }
  return null;
}
