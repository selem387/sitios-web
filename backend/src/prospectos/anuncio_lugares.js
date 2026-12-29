// Encontrar en Google Maps el negocio que dijo llamarse así (27-dic-2026). Lo peligroso no es no encontrarlo, es hacerle su página a otro: solo se
// sigue sin preguntar cuando el nombre es el mismo y es el único, o cuando el número desde el que escribe es el de su ficha.
import * as pdb from './db.js';

const KEY = () => process.env.GOOGLE_PLACES_KEY || '';
/** Búsqueda de texto con teléfono y calificación (Places API, categoría Enterprise). */
export const COSTO_BUSQUEDA = 0.035;
const CAMPOS = ['id', 'displayName', 'formattedAddress', 'primaryType', 'primaryTypeDisplayName', 'types', 'rating', 'userRatingCount', 'nationalPhoneNumber', 'internationalPhoneNumber', 'googleMapsUri', 'websiteUri', 'businessStatus'].map((c) => `places.${c}`).join(',');
/** Mérida y alrededores: el generador solo hace páginas de negocios de aquí (construir.js). */
const MERIDA = { latitude: 20.9674, longitude: -89.5926 }, RADIO = 30000;
export const enZona = (direccion) => /\bYuc(?:\.|at[aá]n)/i.test(String(direccion || ''));

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' y ').replace(/['’`´]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
const COMUNES = new Set('cafe cafes cafeteria coffee coffe caffe caffee shop restaurante restaurant bar bistro el la los las lo de del y the and of en mi a merida yucatan mexico mid sucursal plaza'.split(' '));
/** Lo que se busca y lo que se acepta de Google para cada giro del anuncio. Uno que no está aquí se busca como restaurante. */
const DE_BELLEZA = /beauty|hair|nail|barber|(?:^|_)spa$|skin_care|makeup|foot_care|eyebrow|lash|tanning/;
const ES_SALON = /sal[oó]n|est[eé]tica|belleza|peluquer|barber|\bspa\b|\bnails?\b|u[ñn]as|beauty|hair/i;
const COMUNES_BELLEZA = new Set([...COMUNES, ...'salon salones sala belleza estetica esteticas peluqueria barberia barber barbershop beauty hair nail nails unas studio estudio spa unisex'.split(' ')]);
/** Las palabras que distinguen a un negocio de otro. "Café de la Casa" sin nada más que lo distinga se queda con todas. */
export function suyas(nombre, giro = '') { const t = plano(nombre).split(' ').filter(Boolean), c = giro === 'belleza' ? COMUNES_BELLEZA : COMUNES, s = t.filter((x) => !c.has(x)); return s.length ? s : t; }
/** Cuántas letras cambian entre dos palabras. */
function distancia(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const act = [i]; for (let j = 1; j <= b.length; j++) act[j] = Math.min(ant[j] + 1, act[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = act; }
  return ant[b.length];
}
const casi = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && distancia(a, b) <= (Math.min(a.length, b.length) >= 9 ? 2 : 1));
/** → 'igual' (las mismas palabras) | 'contiene' (trae todas las que dijo y algo más) | 'parte' (al menos la mitad) | null */
export function parecido(dicho, google, giro = '') {
  const a = suyas(dicho, giro), b = suyas(google, giro);
  if (!a.length || !b.length) return null;
  if (casi(a.join(''), b.join(''))) return 'igual';
  const estan = a.filter((x) => b.some((y) => casi(x, y))).length, sobran = b.filter((y) => !a.some((x) => casi(x, y))).length;
  if (estan === a.length) return sobran ? 'contiene' : 'igual';
  return estan / a.length >= 0.5 ? 'parte' : null;
}

const DE_COMER = /cafe|coffee|restaurant|bakery|bar\b|food|breakfast|brunch|dessert|ice_cream|tea_house|meal|diner|bistro|pastry|confectionery|chocolate|juice/;
const deTipo = (re) => (p) => [p.primaryType, ...(p.types || [])].some((t) => re.test(String(t || '')));
const COMIDA = { es: deTipo(DE_COMER), no: 'no es de comida' };
const GIROS = { cafeteria: { ...COMIDA, dice: 'cafetería', ya: /caf|coffee/i }, restaurante: { ...COMIDA, dice: 'restaurante', ya: /restaurant/i }, belleza: { es: deTipo(DE_BELLEZA), no: 'no es un salón', dice: 'salón de belleza', ya: ES_SALON } };
export const diez = (t) => String(t || '').replace(/\D/g, '').slice(-10);
const deGoogle = (p) => ({ place_id: p.id, nombre: p.displayName?.text || '', direccion: p.formattedAddress || '', tipo: p.primaryTypeDisplayName?.text || null, rating: p.rating || null, resenas: p.userRatingCount || 0,
  telefono: p.nationalPhoneNumber || p.internationalPhoneNumber || null, maps_url: p.googleMapsUri || null, web: p.websiteUri || null });

/** Le pregunta a Google. → lugares abiertos, de ese giro y de la zona, en su orden */
export async function buscarEnGoogle(nombre, { zona = '', giro = 'cafeteria', pedir = fetch } = {}) {
  if (!KEY()) throw new Error('falta GOOGLE_PLACES_KEY');
  const g = GIROS[giro] || GIROS.restaurante, texto = [nombre, g.ya.test(nombre) ? '' : g.dice, zona, 'Mérida, Yucatán'].filter(Boolean).join(' ');
  const r = await pedir('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': CAMPOS },
    body: JSON.stringify({ textQuery: texto.slice(0, 200), languageCode: 'es', regionCode: 'MX', pageSize: 10, locationBias: { circle: { center: MERIDA, radius: RADIO } } }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Places: ${j?.error?.message || r.status}`);
  await pdb.gasto('google_places', 'búsqueda por nombre (anuncio)', COSTO_BUSQUEDA);
  const porque = (p) => (!p.id ? 'sin ficha' : (p.businessStatus || 'OPERATIONAL') !== 'OPERATIONAL' ? 'cerrado' : !enZona(p.formattedAddress) ? 'fuera de Yucatán' : !g.es(p) ? g.no : null), van = (j.places || []).filter((p) => !porque(p));
  if (!van.length && j.places?.length) console.log(`[anuncio] Google dio ${j.places.length} para "${texto}", ninguno sirve: ${j.places.slice(0, 4).map((p) => `${p.displayName?.text} (${porque(p)})`).join(', ')}`);
  return van.map(deGoogle);
}

export const MAX_OPCIONES = 5;
/**
 * Cuál es. lugares: lo de Google; cel: el número desde el que escribe.
 * → { es: 'uno', lugar, seguro } | { es: 'varios', lugares } | { es: 'ninguno' }. seguro false: hay que preguntarle si es ese.
 */
export function elegir(dicho, lugares, { cel = '', giro = '' } = {}) {
  const l = lugares.map((x) => ({ ...x, p: parecido(dicho, x.nombre, giro) })), limpio = ({ p, ...x }) => x;
  const suyo = l.filter((x) => x.p && x.telefono && diez(x.telefono) === diez(cel) && diez(cel));
  if (suyo.length === 1) return { es: 'uno', lugar: limpio(suyo[0]), seguro: true };
  const iguales = l.filter((x) => x.p === 'igual'), otras = l.filter((x) => x.p === 'contiene'), parte = l.filter((x) => x.p === 'parte');
  // "Café Luna" y "Café Luna Norte": pueden ser dos sucursales. "Media Luna" no empieza igual y no estorba.
  const sucursales = otras.filter((x) => iguales.length && suyas(x.nombre, giro).join(' ').startsWith(suyas(iguales[0].nombre, giro).join(' ')));
  if (iguales.length === 1 && !sucursales.length) return { es: 'uno', lugar: limpio(iguales[0]), seguro: true };
  const van = (iguales.length ? [...iguales, ...sucursales] : otras.length ? otras : parte).slice(0, MAX_OPCIONES).map(limpio);
  if (!van.length) return { es: 'ninguno' };
  return van.length === 1 ? { es: 'uno', lugar: van[0], seguro: false } : { es: 'varios', lugares: van };
}

/** "C. 60 491, Centro": lo que hace falta para reconocer cuál es, sin código postal, ciudad ni país. */
export function donde(direccion) {
  const p = String(direccion || '').split(',').map((x) => x.trim()).filter(Boolean).filter((x, i, l) => !/^\d{5}\b|^Yuc/i.test(x) && !(i === l.length - 1 && /^M[eé]xico$/i.test(x))); // la colonia México sí cuenta
  return p.slice(0, 2).join(', ') || String(direccion || '').slice(0, 80);
}
