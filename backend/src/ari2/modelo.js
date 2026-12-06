// Ciclo del agente: el modelo pide acciones o contesta; las acciones se ejecutan y se le regresa el resultado, hasta que contesta.
// `llamar` (la petición al modelo) se puede sustituir en las pruebas.
//
// Protocolo (6-dic-2026): las acciones viajan como un objeto JSON en el texto, no como herramientas nativas de la API.
// Motivo, visto en la primera prueba real: el servicio por el que sale el modelo (ANTHROPIC_BASE_URL) no entregaba las
// herramientas nativas, y el modelo, sin poder actuar, decía que guardaba datos y preparaba opciones sin hacerlo.
// El JSON en texto funciona igual con la API directa y con cualquier pasarela, y es lo que el código puede verificar.
import { config } from '../config.js';

export async function llamarAnthropic({ system, messages, model = config.entrevistaModel, max_tokens = 1500, timeoutMs = 120000 }) {
  if (!config.anthropicApiKey) throw new Error('Falta ANTHROPIC_API_KEY');
  const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens, system, messages }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude: ${json?.error?.message || res.status}`);
  return json;
}

export const protocolo = (tools) => `

CÓMO RESPONDES (obligatorio)
Tu respuesta es SIEMPRE un solo objeto JSON, sin texto antes ni después y sin \`\`\`:
{"acciones":[{"herramienta":"nombre","entrada":{}}],"mensaje":"","botones":[]}
- Para HACER algo (guardar, leer redes, preparar opciones, elegir, cambiar) pon las acciones y deja "mensaje" vacío. El sistema las ejecuta y te devuelve RESULTADOS; entonces respondes otra vez.
- Cuando ya no necesites acciones: "acciones" vacío y en "mensaje" lo que va a leer el cliente.
- "botones": opcional, hasta 4 respuestas rápidas de 1 a 4 palabras (hasta 6 si son letras de opción), solo cuando la respuesta esperada sea corta (sí/no, una letra de opción, "no tengo"). Van únicamente junto con "mensaje".
- Lo único que pasó de verdad es lo que dice ESTADO y lo que te devolvieron los RESULTADOS de este turno. Decir que guardaste, que ya preparas algo o que mandaste algo sin haber pedido esa acción es mentirle al cliente: no lo hagas nunca.

HERRAMIENTAS (acciones disponibles)
${tools.map((t) => `- ${t.name}: ${t.description}\n  entrada: ${JSON.stringify(t.input_schema)}`).join('\n')}`;

const textoDe = (content = []) => (Array.isArray(content) ? content.filter((b) => b.type === 'text').map((b) => b.text).join('\n') : String(content || '')).trim();

/** Saca el objeto JSON de la respuesta del modelo (tolera ``` y texto alrededor). → objeto o null */
export function leerRespuesta(texto) {
  const s = String(texto || '').replace(/```(?:json)?/gi, '').trim();
  const i = s.indexOf('{'), f = s.lastIndexOf('}');
  if (i < 0 || f <= i) return null;
  let o; try { o = JSON.parse(s.slice(i, f + 1)); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const acciones = (Array.isArray(o.acciones) ? o.acciones : []).filter((a) => a && typeof a.herramienta === 'string').map((a) => ({ herramienta: a.herramienta.trim(), entrada: a.entrada && typeof a.entrada === 'object' ? a.entrada : {} }));
  const mensaje = typeof o.mensaje === 'string' ? o.mensaje.trim() : '';
  if (!acciones.length && !mensaje) return null;
  return { acciones, mensaje, botones: Array.isArray(o.botones) ? o.botones : [] };
}

const fallo = (l) => !!l.error || l.resultado?.ok === false;

/**
 * Corre el ciclo. `ejecutar(nombre, entrada)` → resultado de cada acción; si lanza, el modelo recibe el error.
 * → { texto, botones, llamadas: [{nombre, entrada, resultado, error}], uso, vueltas }. Lanza si el modelo no entrega JSON.
 */
export async function conversar({ system, tools, messages, ejecutar, llamar = llamarAnthropic, maxVueltas = 8 }) {
  const sistema = system + protocolo(tools);
  const msgs = [...messages];
  const llamadas = [];
  const uso = { entrada: 0, salida: 0 };
  let sinJson = 0, revisado = false, rondas = 0;
  const hechas = new Set();
  for (let vuelta = 1; vuelta <= maxVueltas; vuelta++) {
    const r = await llamar({ system: sistema, messages: msgs });
    uso.entrada += r.usage?.input_tokens || 0; uso.salida += r.usage?.output_tokens || 0;
    const crudo = textoDe(r.content);
    const resp = leerRespuesta(crudo);
    if (!resp) {
      // Texto libre no se le manda al cliente: puede afirmar cosas que nadie ejecutó. Se pide de nuevo, una vez.
      if (++sinJson > 1) throw new Error('el modelo no devolvió JSON');
      msgs.push({ role: 'assistant', content: crudo || '(vacío)' }, { role: 'user', content: 'Tu respuesta no fue un objeto JSON válido. Responde otra vez SOLO con el objeto JSON del formato indicado.' });
      continue;
    }
    if (!resp.acciones.length) {
      // Visto en pruebas (6-dic-2026): con una acción fallida, el modelo llegó a decir "¡ya está lista!". Si en el turno
      // falló algo, su mensaje pasa una revisión antes de salir: se le recuerda qué NO se hizo y lo reescribe.
      const fallidas = llamadas.filter(fallo);
      if (fallidas.length && !revisado) {
        revisado = true;
        msgs.push({ role: 'assistant', content: crudo }, { role: 'user', content: `REVISIÓN ANTES DE ENVIAR. En este turno NO SE HIZO: ${fallidas.map((l) => `${l.nombre} (${l.error || l.resultado?.motivo || 'falló'})`).join('; ')}.\nSi tu mensaje dice o da a entender que eso se logró, reescríbelo con la verdad: qué no se pudo, en sencillo, y qué sigue. Si ya decía la verdad, repítelo igual. Responde con el objeto JSON, sin acciones.` });
        continue;
      }
      return { texto: resp.mensaje, botones: resp.botones, llamadas, uso, vueltas: vuelta };
    }
    if (revisado) return { texto: resp.mensaje || 'No pude hacer eso que me pediste. ¿Me lo dices de otra forma?', botones: [], llamadas, uso, vueltas: vuelta };
    // Visto en pruebas (6-dic-2026): el modelo repitió la misma acción 6 veces y el cliente se quedó sin respuesta.
    // Una acción idéntica a una ya hecha en el turno no se vuelve a ejecutar, y a la cuarta ronda ya solo puede contestar.
    const nuevas = resp.acciones.filter((a) => !hechas.has(JSON.stringify([a.herramienta, a.entrada])));
    if (!nuevas.length || rondas >= 3) {
      msgs.push({ role: 'assistant', content: crudo }, { role: 'user', content: 'Esas acciones ya se hicieron en este turno o ya no puedes pedir más. Responde AHORA con el objeto JSON final: "acciones" vacío y en "mensaje" tu respuesta al cliente.' });
      rondas++;
      continue;
    }
    rondas++;
    const resultados = [];
    for (const a of nuevas) {
      hechas.add(JSON.stringify([a.herramienta, a.entrada]));
      const reg = { nombre: a.herramienta, entrada: a.entrada };
      try { reg.resultado = await ejecutar(a.herramienta, a.entrada); } catch (err) { reg.error = String(err?.message || err); }
      llamadas.push(reg);
      resultados.push({ herramienta: a.herramienta, veredicto: fallo(reg) ? 'NO SE HIZO' : 'SE HIZO', ...(reg.error ? { error: reg.error } : { resultado: reg.resultado ?? {} }) });
    }
    msgs.push({ role: 'assistant', content: crudo }, { role: 'user', content: `RESULTADOS:\n${JSON.stringify(resultados)}\n\nResponde con el objeto JSON.` });
  }
  // Tope de vueltas: no se deja al cliente sin respuesta.
  return { texto: 'Perdón, me enredé con tu último mensaje. ¿Me lo dices otra vez con otras palabras? 🙏', botones: [], llamadas, uso, vueltas: maxVueltas, tope: true };
}
