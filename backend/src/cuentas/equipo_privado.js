// Datos del equipo que no van en el repositorio, que es público (26-dic-2026: el correo de Giancarlo). Viven en un archivo que Easypanel
// monta en el servicio: { "giancarlo": { "cuenta": "correo" } }, con las mismas claves que las personas de prospectos/turnos.js.
// Sin el archivo, o si no se entiende, no hay ninguno: nadie pierde lo que ya tenía.
import fs from 'node:fs/promises';

const RUTA = () => process.env.EQUIPO_PRIVADO || '/app/privado/equipo.json';
/** → { clave: correo en minúsculas } */
export async function cuentasPrivadas() {
  let j;
  try { j = JSON.parse(await fs.readFile(RUTA(), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('[equipo] el archivo privado no se pudo leer:', e.name); return {}; }
  return Object.fromEntries(Object.entries(j && typeof j === 'object' ? j : {}).map(([k, v]) => [k, String(v?.cuenta || '').trim().toLowerCase()]).filter(([, v]) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)));
}
