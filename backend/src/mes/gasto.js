// Cuánto gasta el mes de un negocio (23-dic-2026): lo que se le pide a la IA, las letras que dice la voz y los minutos que se
// transcriben. Se guarda en meses.gasto. Hacer el video no se cobra aparte: corre en el servidor propio.
// Dólares por millón de tokens [entrada, salida], al 10-dic-2026. Un modelo que no esté aquí se cuenta sin precio y se dice.
// La pasarela de IAprop contesta con Qwen: qwen-plus y qwen4-max según la página de precios de Alibaba (Singapur, 23-dic-2026); los de
// fotos y deepseek son aproximados.
const PRECIOS = [[/qwen4-max/, 1.5, 4.5], [/qwen-plus/, 0.4, 1.2], [/qwen3-vl/, 0.2, 1.6], [/deepseek|gemini/, 0.25, 1.5], [/opus-5-[56]/, 4, 20], [/opus/, 5, 25], [/sonnet-4/, 3, 15], [/sonnet/, 2, 10], [/haiku-4/, 1, 5], [/haiku/, 0.1, 0.5]];
/** Voz Chirp 3 HD: 30 dólares por millón de letras. Transcribir: 0.006 dólares por minuto. */
const VOZ = 30 / 1e6, OIR = 0.006;

export const nuevoGasto = () => ({ ia: {}, letras: 0, piezas: 0, minutos_oidos: 0, segundos: 0 });
export function usd(g) {
  const ia = Object.entries(g?.ia || {}).reduce((t, [m, x]) => { const p = PRECIOS.find(([r]) => r.test(m)); return t + (p ? (x.entra * p[1] + x.sale * p[2]) / 1e6 : 0); }, 0);
  return { ia, voz: (g?.letras || 0) * VOZ, oir: (g?.minutos_oidos || 0) * OIR };
}
const total = (g) => { const u = usd(g); return u.ia + u.voz + u.oir; };
export function textoGasto(g) {
  const u = usd(g), ms = Object.entries(g?.ia || {});
  const sin = ms.filter(([m]) => !PRECIOS.some(([r]) => r.test(m))).map(([m]) => m);
  return `gasto ${total(g).toFixed(3)} USD (ia ${u.ia.toFixed(3)}, voz ${u.voz.toFixed(3)}, oír ${u.oir.toFixed(3)}; ${ms.map(([m, x]) => `${m} ${x.veces} veces, ${x.entra} entran, ${x.sale} salen`).join('; ') || 'sin IA'}; ${g?.piezas || 0} videos${sin.length ? `; sin precio: ${sin.join(', ')}` : ''}; ${Math.round((g?.segundos || 0) / 60)} min de trabajo)`;
}
/** pedirJSON que además anota lo que gastó en `g`. */
export const medir = (g, pedir = null) => async (o) => {
  const r = await (pedir || (await import('../entrevista/claude.js')).pedirJSON)(o), u = r.usage || {}, x = g.ia[r.model || '?'] ||= { veces: 0, entra: 0, sale: 0 };
  x.veces += 1; x.entra += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); x.sale += u.output_tokens || 0;
  return r;
};
/** Letras que dice la voz en lo que se le pide al publicador. */
export const letrasDe = (p) => (JSON.stringify(p?.cuerpo || {}).match(/"locucion":"((?:[^"\\]|\\.)*)"/g) || []).reduce((t, x) => t + x.length - 13, 0) || (p?.cuerpo?.brief?.texto_usuario || '').length;
/** Lo que cuesta, más o menos, un video (su voz) y revisarlo (mirarlo, oírlo y el revisor). Sale de los meses de diciembre. */
const POR_VIDEO = 0.008, POR_REVISION = 0.013;
/** Corregir un guion y revisarlo, más o menos. Corregir puede llevar dos vueltas de quien redacta; un guion que no pasa, dos lecturas del modelo que decide (0.033). */
const POR_CORRECCION = 0.04, POR_GUION = 0.02;
/** El mismo contador con lo que va en camino y todavía no se anota: con esto se mira el tope antes de empezar otra cosa. */
export const conLoQueVa = (g, { videos = 0, revisiones = 0, correcciones = 0, guiones = 0 }) => ({ ...g, otros: (Number(g?.otros) || 0) + videos * POR_VIDEO + revisiones * POR_REVISION + correcciones * POR_CORRECCION + guiones * POR_GUION });
/** Suma a un contador lo que gastó otro. Cambia g. */
export function sumarGasto(g, x) {
  g.ia ||= {};
  for (const [m, y] of Object.entries(x.ia || {})) { const z = g.ia[m] ||= { veces: 0, entra: 0, sale: 0 }; for (const k of ['veces', 'entra', 'sale']) z[k] += y[k] || 0; }
  for (const k of ['letras', 'piezas', 'minutos_oidos']) g[k] = (g[k] || 0) + (x[k] || 0);
  return g;
}
