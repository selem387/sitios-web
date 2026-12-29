// La ciudad de un estudio (27-dic-2026): antes era Mérida para todo. De aquí salen las palabras con que se reconoce que un anuncio es de ahí y
// la hora local con que se dice en qué día y a qué hora le va mejor a la competencia.
import { norm } from './giros.js';

export const CIUDAD = 'Mérida';
// [nombre, cómo lo abrevia Google, zona horaria]. Sin zona es la del centro.
const ESTADOS = [['Aguascalientes', 'ags'], ['Baja California', 'b c', 'America/Tijuana'], ['Baja California Sur', 'b c s', 'America/Mazatlan'], ['Campeche', 'camp'], ['Chiapas', 'chis'], ['Chihuahua', 'chih'], ['Ciudad de México', 'cdmx'], ['Coahuila', 'coah'], ['Colima', 'col'], ['Durango', 'dgo'], ['Estado de México', 'mex'], ['Guanajuato', 'gto'], ['Guerrero', 'gro'], ['Hidalgo', 'hgo'], ['Jalisco', 'jal'], ['Michoacán', 'mich'], ['Morelos', 'mor'], ['Nayarit', 'nay', 'America/Mazatlan'], ['Nuevo León', 'n l'], ['Oaxaca', 'oax'], ['Puebla', 'pue'], ['Querétaro', 'qro'], ['Quintana Roo', 'q r', 'America/Cancun'], ['San Luis Potosí', 's l p'], ['Sinaloa', 'sin', 'America/Mazatlan'], ['Sonora', 'son', 'America/Hermosillo'], ['Tabasco', 'tab'], ['Tamaulipas', 'tamps'], ['Tlaxcala', 'tlax'], ['Veracruz', 'ver'], ['Yucatán', 'yuc'], ['Zacatecas', 'zac']]
  .map(([nombre, corto, zona]) => ({ nombre, corto, zona: zona || 'America/Mexico_City' }));
export const NOMBRES_ESTADOS = ESTADOS.map((e) => e.nombre);
export const estadoDe = (t) => { const x = norm(t); return x ? ESTADOS.find((e) => norm(e.nombre) === x || e.corto === x) || null : null; };

const ZONA = { merida: { es: /merida|yucatan|yucatec|\bpaseo de montejo\b|\b999 \d{3}/, fuera: /\b(venezuela|espana|extremadura|badajoz|bolivares)\b/ } };
const junta = (s) => norm(s).replace(/ /g, '\\s+');
/** Cómo se reconoce la ciudad en un texto ya pasado por norm(): su nombre o el de su estado. */
export function zonaDe(ciudad, estado = '') {
  const fija = ZONA[norm(ciudad)]?.es; if (fija) return fija;
  // "Morelos" o "Hidalgo" también son calles y colonias en todo el país: el estado solo ayuda si no se confunde.
  const e = estadoDe(estado), sirve = e && !/^(morelos|hidalgo|guerrero|puebla|mexico|durango|colima)$/.test(norm(e.nombre).replace(/^estado de /, ''));
  return new RegExp(`\\b(${[junta(ciudad), sirve && junta(e.nombre)].filter(Boolean).join('|')})\\b`);
}
export const fueraDe = (ciudad) => ZONA[norm(ciudad)]?.fuera || null;
/** "Uruapan" y "Uruapan del Progreso" son la misma. */
export const mismaCiudad = (a, b) => { const x = norm(a), y = norm(b); return Boolean(x && y) && (x === y || x.startsWith(`${y} de`) || y.startsWith(`${x} de`)); };

const formatos = new Map();
/** Día de la semana (0 = domingo) y hora, en la hora de ese estado. */
export function local(fecha, estado = '') {
  const zona = estadoDe(estado)?.zona || 'America/Mexico_City';
  if (!formatos.has(zona)) formatos.set(zona, new Intl.DateTimeFormat('en-US', { timeZone: zona, weekday: 'short', hour: 'numeric', hourCycle: 'h23' }));
  const p = Object.fromEntries(formatos.get(zona).formatToParts(new Date(fecha)).map((x) => [x.type, x.value]));
  return { dia: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), hora: Number(p.hour) };
}
/** Para la clave de lo que se guarda: "merida" no se escribe, así las de siempre no cambian. */
export const sello = (ciudad) => (norm(ciudad) === norm(CIUDAD) ? '' : `-${norm(ciudad).replace(/ /g, '_')}`);
