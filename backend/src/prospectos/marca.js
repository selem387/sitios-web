// Marca con la que se le escribe al negocio, según la operadora (23-dic-2026, Sebastián: "Blanca no pertenece a
// Intiviso"; "deben escribirle el nombre de Time Winds"). Yesica y el equipo de siempre: Intiviso.
// El negocio es de quien lo tiene asignado (asignado_a, al abrir el editor) o, si no, de su columna operadora.
// Variable opcional PROSPECCION_MARCAS = {"correo": "timewins" | "intiviso"} para sumar operadoras sin desplegar.
export const MARCAS = {
  intiviso: { clave: 'intiviso', nombre: 'Intiviso', sitio: 'https://intiviso.com' },
  timewins: { clave: 'timewins', nombre: 'TimeWins', sitio: 'https://timewins.ai' },
};
export const MARCA_POR_OPERADORA = { 'blanca.banderasrogel95@gmail.com': 'timewins' };

function mapa() {
  let m = { ...MARCA_POR_OPERADORA };
  try { m = { ...m, ...JSON.parse(process.env.PROSPECCION_MARCAS || '{}') }; } catch {}
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [String(k).trim().toLowerCase(), String(v).trim().toLowerCase()]));
}

/** x: el correo de la operadora o el negocio ({asignado_a, operadora}). → {clave, nombre, sitio} */
export function marcaDe(x) {
  if (x?.agencia?.id && x.agencia.nombre !== MARCAS.intiviso.nombre) return { clave: 'agencia', nombre: x.agencia.nombre, sitio: x.agencia.sitio || '' };
  // El anuncio sale como TimeWins (30-dic-2026, Sebastián), mientras no lo lleve nadie del equipo.
  if (x?.anuncio_en && !x.asignado_a) return MARCAS.timewins;
  const quien = typeof x === 'string' ? x : (x?.asignado_a || x?.operadora || '');
  return MARCAS[mapa()[String(quien).trim().toLowerCase()]] || MARCAS.intiviso;
}
