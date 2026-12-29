// A qué giro pertenece un negocio para el estudio por giro (23-dic-2026, Sebastián: cada giro se estudia una vez y sirve para todos los
// negocios de ese giro). La clave junta los nombres de Google que son lo mismo: "Cafetería", "Coffee shop" y "Casa de té" se estudian juntos.
import { esBelleza } from '../../generador/giros/belleza.js';
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();

// Van de lo más concreto a lo más general: "Restaurante de mariscos" es mariscos, no restaurante. `busca` son las palabras con que se busca
// (la primera también para lo viral, que no tiene que ser de la ciudad); `es` reconoce el giro en el nombre, el texto o la página de un anuncio.
export const GIROS = [
  ['cafeteria', 'Cafeterías', /\b(cafes?|cafeterias?|coffee|espresso|barista|casa de te|tea house|te matcha|matcha)\b/, ['cafetería', 'café de especialidad']],
  ['hamburgueseria', 'Hamburgueserías', /\b(hamburgues\w*|burgers?|burguer\w*|smash)\b/, ['hamburguesas', 'burger']],
  ['pizzeria', 'Pizzerías', /\bpizz\w*/, ['pizza', 'pizzería']],
  ['taqueria', 'Taquerías', /\b(taquer\w*|tacos?|birria|barbacoa|carnitas|al pastor)\b/, ['tacos', 'taquería']],
  ['mariscos', 'Mariscos', /\b(marisc\w*|ceviches?|aguachiles?|pescad\w*|seafood|camaron\w*)\b/, ['mariscos', 'aguachile']],
  ['asiatico', 'Comida asiática', /\b(sushi|corean\w*|korean|japones\w*|ramen|chin[oa]s?|asiatic\w*|thai|tailandes\w*|vietnam\w*|poke|dumplings?)\b/, ['sushi', 'comida asiática']],
  ['italiano', 'Restaurantes italianos', /\b(italian\w*|osteria|trattoria|pastas?|lasana)\b/, ['restaurante italiano', 'pasta']],
  ['panaderia', 'Panaderías y reposterías', /\b(panader\w*|pan dulce|pasteler\w*|reposter\w*|bakery|postres?|pasteles?|croissants?)\b/, ['panadería', 'postres']],
  ['heladeria', 'Heladerías', /\b(helad\w*|neveria\w*|paleter\w*|ice cream|gelato|nieves)\b/, ['helados', 'heladería']],
  ['parrilla', 'Parrillas y cortes', /\b(parrill\w*|asador\w*|cortes de carne|steak\w*|grill|carne asada|costillas|bbq)\b/, ['parrilla', 'cortes de carne']],
  ['vegano', 'Comida vegana y vegetariana', /\b(vegan\w*|vegetarian\w*)\b/, ['comida vegana', 'vegano']],
  ['bar', 'Bares y cantinas', /\b(bar|cantina\w*|cerveceria\w*|cocteler\w*|mezcaler\w*|pub)\b/, ['bar', 'cantina']],
  ['mexicano', 'Comida mexicana y yucateca', /\b(mexican\w*|yucatec\w*|antojitos|cochinita|panuchos?|salbutes?|fonda|cocina economica|loncher\w*|tortas?)\b/, ['comida mexicana', 'comida yucateca']],
  ['restaurante', 'Restaurantes', /\b(restauran\w*|comida|cocina|desayunos?|brunch|buffet|bistro\w*|gastro\w*|food)\b/, ['restaurante', 'desayunos']],
].map(([clave, nombre, es, busca]) => ({ clave, nombre, es, busca, comida: true }));

/**
 * Salones y jardines de eventos (27-dic-2026, Sebastián: "hay que configurable el giro"). Va aparte de los de comida porque sus palabras
 * ("bodas", "banquete") también salen en negocios que no son salones: aquí `tipo` reconoce al negocio y `es` a la publicación.
 */
const EVENTOS = {
  clave: 'eventos', nombre: 'Salones y jardines de eventos', busca: ['salón de eventos', 'jardín para bodas'], viral: ['salón de eventos', 'xv años'], anuncios: ['salón', 'eventos'],
  // En un anuncio, "eventos" también lo dice quien vende taquizas o renta karaoke: tiene que nombrar el lugar.
  anuncio: /\b(salon(es)?|jardin(es)?|terrazas?|quintas?|haciendas?|villas?|recintos?|venue|invitados|fechas|paquetes? de (banquete|boda|xv|bautizo|graduacion)s?)\b/, cuentas: 'salon de eventos',
  tipo: /\b(sal(on|ones|a) (de|para) (eventos?|fiestas?|banquetes?|bodas?|recepciones)|jardin(es)? (de|para) (eventos?|fiestas?|bodas?)|(event|wedding|banquet|party) (venue|hall)|(banquet|event) hall|lugar para (eventos|bodas)|recinto para eventos|centro de (eventos|convenciones)|quinta para eventos)\b/,
  es: /\b(eventos?|bodas?|novi[ao]s?|xv|quince ?an\w*|quinceaner\w*|banquetes?|salon(es)?|jardin(es)?|bautizos?|graduacion(es)?|posadas?|fiestas?|baby ?shower|recepcion(es)?|wedding|venue)\b/,
  // Quien le vende a los eventos no es un salón: vestidos, renta de sillas, músicos, cursos y vacantes.
  no_es: /\b(vestidos?|vacantes?|contratando|solicitamos|curso|diplomado|terrenos?|departamentos?|franquicias?|inflables?|brincolines?|sillas y mesas|mesas y sillas|mobiliario|mariachi|grupo musical|karaoke|taquizas?|dj|invitaciones digitales|salon de belleza|unas|cabell\w*|estilistas?|shampoo|tintes?|esteticas?|peinados?|fotografos?|fotografia (y video )?para)\b/,
  temas: [['XV años', /\b(xv|quince ?an\w*|quinceaner\w*|mis quince)\b/], ['Bodas', /\b(bodas?|novi[ao]s?|casar\w*|casas|compromiso|wedding|matrimonios?)\b/], ['Bautizos y comuniones', /\b(bautizos?|(primera )?comunion(es)?|presentacion de)\b/], ['Cumpleaños', /\b(cumplean\w*|cumple|aniversarios?)\b/], ['Graduaciones', /\b(graduacion(es)?|graduad[ao]s?|generacion)\b/], ['Posadas y empresas', /\b(posadas?|fin de ano|empresa(rial|s)?|corporativ\w*|convivios?|congresos?)\b/], ['Bebés', /\b(baby ?shower|revelacion|gender)\b/], ['El lugar', /\b(conoce|instalaciones|capacidad|estacionamiento|vista|naturaleza|espacio)\b/]],
  dudas: [['Para cuántas personas es', /\b(cuant[ao]s? (personas|invitados|gente)|capacidad|para \d+ (personas|invitados)|cuantos caben)\b/], ['Qué incluye', /\b(que incluye|incluye|paquetes?|con (banquete|comida|mobiliario|mesas))\b/], ['Si se puede llevar comida, música o bebida', /\b(puedo llevar|se puede llevar|permiten|dejan (meter|llevar)|descorche|propio (banquete|dj))\b/]],
};
// Lo que se conoce de cada giro. Los que se agregan desde la pantalla viven en la base (objetivos.js) y se cargan aquí al arrancar.
const PORCLAVE = new Map([EVENTOS, ...GIROS].map((g) => [g.clave, g])), PROPIOS = new Map();
export const TODOS = () => [...PORCLAVE.values(), ...[...PROPIOS.values()].filter((g) => !PORCLAVE.has(g.clave))];

/**
 * El giro de un negocio. Manda la categoría de Google; si solo dice "Restaurante", se busca algo más concreto en el giro de su ficha y en su
 * nombre ("Burger's 66" con categoría "Restaurante" es hamburguesería). → { clave, nombre, es, busca } o null si no se sabe
 */
export function giroDe({ tipo = '', giro = '', nombre = '' } = {}) {
  const limpio = (t) => norm(String(t || '').replace(/_/g, ' ')), t = String(tipo || '').replace(/_/g, ' ').trim();
  if (EVENTOS.tipo.test(limpio(tipo)) || (!t && (EVENTOS.tipo.test(limpio(giro)) || EVENTOS.tipo.test(limpio(nombre))))) return EVENTOS;
  // "Barba y Bar" o "Nail Bar" no son bares: si Google dice que es un salón, no se busca comida en su nombre.
  const salon = esBelleza(t) && deTexto(t);
  if (salon) return PROPIOS.get(salon.clave) || salon;
  const ver = (x) => { const y = limpio(x); return y ? GIROS.find((g) => g.es.test(y)) : null; };
  const pistas = [ver(tipo), ver(giro), ver(nombre)].filter(Boolean), claro = pistas.find((g) => g.clave !== 'restaurante');
  if (claro || pistas[0]) return claro || pistas[0];
  // Un giro que no es de comida se estudia con su categoría de Google, tal cual, o con las palabras que alguien le puso en la pantalla.
  const d = t ? deTexto(t) : null;
  return (d && PROPIOS.get(d.clave)) || d;
}
const raiz = (w) => w.replace(/(es|s)$/, '');
function deTexto(t) {
  const x = norm(t), palabras = x.split(' ').filter((w) => w.length > 3);
  if (!palabras.length) return null;
  return { clave: x.replace(/ /g, '_').slice(0, 40), nombre: t, es: new RegExp(`\\b(${palabras.map(raiz).join('|')})\\w*`), busca: [t.toLowerCase()] };
}
export const claveDe = (t) => deTexto(String(t || '').trim())?.clave || null;
export const giroPorClave = (clave) => PORCLAVE.get(clave) || PROPIOS.get(clave) || deTexto(String(clave || '').replace(/_/g, ' '));

/** Una frase escrita por una persona, como expresión que la encuentra en un texto ya pasado por norm(). norm() quita todo lo que no sea letra o número. */
const frase = (p) => norm(p).split(' ').filter(Boolean).map((w) => (w.length > 4 ? `${raiz(w)}\\w*` : w)).join(' ');
const listaRe = (l) => { const x = (l || []).map(frase).filter(Boolean); return x.length ? new RegExp(`\\b(${x.join('|')})\\b`) : null; };
/** Un giro escrito en la pantalla: { clave, nombre, busca: [], reconoce: [], excluye: [] }. Con uno que ya existe en el código no se puede. */
export function registrarGiro({ clave, nombre, busca = [], reconoce = [], excluye = [] }) {
  if (!clave || PORCLAVE.has(clave)) return false;
  const base = deTexto(nombre) || deTexto(clave.replace(/_/g, ' '));
  if (!base) return false;
  PROPIOS.set(clave, { clave, nombre, busca: busca.length ? busca : base.busca, es: listaRe([...reconoce, ...busca, nombre]) || base.es, ...(excluye.length ? { no_es: listaRe(excluye) } : {}), propio: true });
  return true;
}
