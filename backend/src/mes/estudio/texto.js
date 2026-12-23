// Las fórmulas del estudio, como las lee quien escribe las publicaciones. Va aparte porque guion.js lo usa y formulas.js usa guion.js.
export const USOS = 3;
/** Lo que lee quien escribe las publicaciones. Sin fórmulas no agrega nada. */
export function textoFormulas(formulas, usos = new Map(), { maximo = USOS } = {}) {
  const l = formulas.filter((f) => (usos.get(f.id) || 0) < maximo);
  return l.length ? `FÓRMULAS QUE FUNCIONAN EN SU GIRO (copia la forma, nunca el contenido: lo que va en los [huecos] sale de los DATOS DEL NEGOCIO, y si no lo tiene, no uses esa fórmula. Las reglas de siempre mandan: sin precios, fechas ni promociones que no estén permitidos. Usa una en cerca de la mitad de las que escribas y pon su clave en "formula"; las demás, libres)\n${l.map((f) => `${f.id} · ${f.nombre}. Abre: ${f.gancho} Luego: ${f.pasos.join(' → ')} Ritmo ${f.ritmo}. Va con: ${f.angulos.join(', ')}`).join('\n')}\n\n` : '';
}
