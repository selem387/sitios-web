// Las fórmulas del estudio, como las lee quien escribe las publicaciones. Va aparte porque guion.js lo usa y formulas.js usa guion.js.
// Se agregan por fuera de lo que arma guion.js: así no choca con los demás cambios de cómo se escriben las publicaciones.
export const USOS = 3;
/** Lo que lee quien escribe las publicaciones. Sin fórmulas no agrega nada. */
export function textoFormulas(formulas, usos = new Map(), { maximo = USOS } = {}) {
  const l = formulas.filter((f) => (usos.get(f.id) || 0) < maximo);
  return l.length ? `FÓRMULAS QUE FUNCIONAN EN SU GIRO (copia la forma, nunca el contenido: lo que va en los [huecos] sale de los DATOS DEL NEGOCIO, y si no lo tiene, no uses esa fórmula. Las reglas de siempre mandan: sin precios, fechas ni promociones que no estén permitidos, aunque la fórmula hable de una. Usa una en cerca de la mitad de las que escribas y pon su clave en "formula"; las demás, libres)\n${l.map((f) => `${f.id} · ${f.nombre}. Abre: ${f.gancho} Luego: ${f.pasos.join(' → ')} Ritmo ${f.ritmo}. Va con: ${f.angulos.join(', ')}`).join('\n')}\n\n` : '';
}

const contar = (l) => { const u = new Map(); for (const p of l) if (p.formula) u.set(p.formula, (u.get(p.formula) || 0) + 1); return u; };
/** pedirJSON que, al pedir publicaciones, agrega las fórmulas del giro y el campo donde se dice cuál se usó. Lo demás (la revisión) pasa igual. */
export const conFormulas = (pedir, formulas, ya) => async (o) => {
  const campos = o.schema?.properties?.publicaciones?.items?.properties, bloque = campos?.escenas ? textoFormulas(formulas, contar(ya())) : '';
  if (!bloque) return pedir(o);
  const schema = structuredClone(o.schema), i = o.contenido.indexOf('\n\nYA ESCRITAS (');
  schema.properties.publicaciones.items.properties.formula = { type: 'string', enum: ['', ...formulas.map((f) => f.id)], description: 'Clave de la fórmula del giro que usaste; vacío si ninguna' };
  return pedir({ ...o, schema, contenido: i < 0 ? `${bloque}${o.contenido}` : `${o.contenido.slice(0, i)}\n\n${bloque.trimEnd()}${o.contenido.slice(i)}` });
};
/** Anota en cada publicación la fórmula que dijo usar. Una clave inventada, o una que ya se usó tres veces, no cuenta. */
export function anotarFormulas(pasan, l, formulas, ya) {
  // Sin acentos: los de los hashtags se corrigen al limpiar (reglas.js).
  const u = contar(ya), ids = new Set(formulas.map((f) => f.id)), junto = (t) => String(t || '').normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '');
  for (const p of pasan) {
    const k = String(l.find((x) => junto(x.texto) === junto(p.texto))?.formula || '').trim();
    if (ids.has(k) && (u.get(k) || 0) < USOS) { p.formula = k; u.set(k, (u.get(k) || 0) + 1); }
  }
}

/** Una idea especial para la única publicación que se escribe: la de una fecha del calendario o la de una promoción confirmada. */
export const textoIdea = (f, { oferta = false } = {}) => `IDEA PARA ESTA PUBLICACIÓN (una forma que le funcionó a la competencia ${oferta ? 'con una promoción' : 'en una fecha como esta'}. Copia la forma, nunca el contenido: lo que va en los [huecos] sale de los DATOS DEL NEGOCIO)
Abre: ${f.gancho} Luego: ${(f.pasos || []).join(' → ')}
Si un paso pide algo que no está en los datos, sáltalo. No inventes un platillo, un sabor, un paquete, un evento ni una edición especial para la fecha. ${oferta ? 'La única promoción que existe es la confirmada, dicha con sus mismas condiciones.' : 'No lleva precios, descuentos, regalos ni promociones, aunque la idea hable de uno.'}`;
