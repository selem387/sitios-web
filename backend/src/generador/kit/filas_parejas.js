// Cuadrículas sin huecos (16-dic-2026, regla de Sebastián: ninguna sección con cuadrícula incompleta).
// Toma solo fotos completas (sin recortes sin fondo) y en un número que llena todas las filas con las columnas de
// computadora (4, 3 o 2) y con las 2 de celular. Las que sobran no se muestran.
export function fotosParejas(fotos, { sinRecortes = true } = {}) {
  const f = (fotos || []).filter((x) => x?.url && !(sinRecortes && (x.recortado || x.recorte || x.sin_fondo)));
  const n = f.length >= 12 ? 12 : f.length >= 8 ? 8 : f.length >= 6 ? 6 : f.length >= 4 ? 4 : f.length >= 2 ? 2 : f.length;
  return f.slice(0, n);
}
// Columnas en computadora para esa cantidad: 12 y 8 → 4, 6 → 3, 4 y 2 → 2, 1 → 1.
export const columnasParejas = (n) => (n >= 8 ? 4 : n === 6 ? 3 : n >= 2 ? 2 : n);
