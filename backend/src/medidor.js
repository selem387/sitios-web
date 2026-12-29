// Cuánto cuesta un trabajo de principio a fin (27-dic-2026, embudo del anuncio): suma lo que se le pide a la IA y lo que se paga a otros
// servicios mientras corre `fn`, sin pasar un contador de función en función. Fuera de medirTodo() no hace nada.
import { AsyncLocalStorage } from 'node:async_hooks';

const dentro = new AsyncLocalStorage();
/** g: { ia: { modelo: { veces, entra, sale } }, otros: dólares }. Se llena aunque fn falle: lo gastado, gastado está. */
export const medirTodo = (g, fn) => { g.ia ||= {}; g.otros ||= 0; return dentro.run(g, fn); };
/** json: la respuesta de la IA. La pasarela dice en _gateway qué modelo contestó. */
export function anotarIA(json, modelo = '?') {
  const g = dentro.getStore(), u = json?.usage;
  if (!g || !u) return;
  const x = g.ia[json._gateway?.modelo || json.model || modelo] ||= { veces: 0, entra: 0, sale: 0 };
  x.veces += 1;
  x.entra += (u.input_tokens || u.prompt_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
  x.sale += u.output_tokens || u.completion_tokens || 0;
}
export function anotarPago(usd) { const g = dentro.getStore(); if (g) g.otros += Number(usd) || 0; }
