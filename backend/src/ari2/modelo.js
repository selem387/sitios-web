// Ciclo del agente: el modelo contesta o pide herramientas; se ejecutan y se le regresa el resultado, hasta que contesta.
// `llamar` (la petición a Anthropic) se puede sustituir en las pruebas.
import { config } from '../config.js';

/** Petición a la API de mensajes con herramientas reales y caché de las instrucciones fijas. */
export async function llamarAnthropic({ system, tools, messages, model = config.entrevistaModel, max_tokens = 1500, timeoutMs = 120000 }) {
  if (!config.anthropicApiKey) throw new Error('Falta ANTHROPIC_API_KEY');
  // Caché: las instrucciones y las herramientas no cambian entre turnos, así que se marcan para reutilizarse.
  const herramientas = tools.map((t, i) => (i === tools.length - 1 ? { ...t, cache_control: { type: 'ephemeral' } } : t));
  const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], tools: herramientas, messages }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude: ${json?.error?.message || res.status}`);
  return json;
}

const textoDe = (content = []) => content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();

/**
 * Corre el ciclo. `ejecutar(nombre, entrada)` → resultado (objeto) de cada herramienta; si lanza, el modelo recibe el error.
 * → { texto, llamadas: [{nombre, entrada, resultado, error}], uso: {entrada, salida, cache}, vueltas }
 */
export async function conversar({ system, tools, messages, ejecutar, llamar = llamarAnthropic, maxVueltas = 6 }) {
  const msgs = [...messages];
  const llamadas = [];
  const uso = { entrada: 0, salida: 0, cache: 0 };
  let texto = '';
  for (let vuelta = 1; vuelta <= maxVueltas; vuelta++) {
    const r = await llamar({ system, tools, messages: msgs });
    uso.entrada += r.usage?.input_tokens || 0; uso.salida += r.usage?.output_tokens || 0; uso.cache += r.usage?.cache_read_input_tokens || 0;
    const usos = (r.content || []).filter((b) => b.type === 'tool_use');
    texto = textoDe(r.content) || texto;
    if (!usos.length || r.stop_reason !== 'tool_use') return { texto, llamadas, uso, vueltas: vuelta };
    msgs.push({ role: 'assistant', content: r.content });
    const resultados = [];
    for (const u of usos) {
      const reg = { nombre: u.name, entrada: u.input || {} };
      try { reg.resultado = await ejecutar(u.name, u.input || {}); } catch (err) { reg.error = String(err?.message || err); }
      llamadas.push(reg);
      resultados.push({ type: 'tool_result', tool_use_id: u.id, is_error: !!reg.error, content: JSON.stringify(reg.error ? { error: reg.error } : (reg.resultado ?? {})) });
    }
    msgs.push({ role: 'user', content: resultados });
  }
  // Tope de vueltas: no se deja al cliente sin respuesta.
  return { texto: texto || 'Dame un momento, sigo trabajando en lo que me pediste 🙏', llamadas, uso, vueltas: maxVueltas, tope: true };
}
