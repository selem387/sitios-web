// Formato común de una vacante, venga de donde venga.
export const limpiar = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export function vacante({ fuente, empresa, puesto, ubicacion = '', fecha = null, liga = '', descripcion = '' }) {
  return { fuente, empresa: limpiar(empresa), puesto: limpiar(puesto), ubicacion: limpiar(ubicacion), fecha: fecha ? new Date(fecha).toISOString() : null,
    liga: String(liga || ''), descripcion: limpiar(descripcion).slice(0, 600) };
}

export async function pedir(url, opciones = {}) {
  const r = await fetch(url, { ...opciones, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}: ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}
