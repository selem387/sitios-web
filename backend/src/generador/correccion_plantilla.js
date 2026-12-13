// Corrección de plantilla (13-dic-2026, Sebastián): cuando la prueba de una plantilla (prueba_plantillas.js) la deja
// pasar con una corrección de estilos, esa corrección se vuelve parte de la plantilla: sale en TODAS las páginas de esa
// opción (propuestas, prospectos y sitios en vivo), no solo en la página de prueba. Lo que se corrige en la prueba es
// exactamente lo que después usan los clientes.
// Se guarda en la tabla prueba_plantillas (columna correccion) y se carga en memoria al arrancar y tras cada prueba.

const POR_NOMBRE = new Map();
const MARCA = 'data-correccion="plantilla"';

/** Reemplaza las correcciones en memoria: [{nombre, correccion}]. */
export function fijarCorrecciones(filas = []) {
  POR_NOMBRE.clear();
  for (const f of filas) if (f?.nombre && String(f.correccion || '').trim()) POR_NOMBRE.set(f.nombre, String(f.correccion));
}

export const correccionDe = (nombre) => POR_NOMBRE.get(nombre) || '';

/** Quita la corrección de plantilla del HTML (la prueba mide primero la plantilla tal cual). */
export const sinCorreccionPlantilla = (html) => String(html || '').replace(new RegExp(`<style ${MARCA}>[\\s\\S]*?<\\/style>\\n?`), '');

/** Agrega (o reemplaza) la corrección de la plantilla `nombre` al final de <head>. Sin corrección, el HTML queda igual. */
export function conCorreccionPlantilla(html, nombre, css = correccionDe(nombre)) {
  const limpio = sinCorreccionPlantilla(html);
  if (!css) return limpio;
  const bloque = `<style ${MARCA}>\n${css}\n</style>\n`;
  return limpio.includes('</head>') ? limpio.replace('</head>', `${bloque}</head>`) : `${bloque}${limpio}`;
}
