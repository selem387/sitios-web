// A qué giro pertenece un negocio para el estudio por giro (23-dic-2026, Sebastián: cada giro se estudia una vez y sirve para todos los
// negocios de ese giro). La clave junta los nombres de Google que son lo mismo: "Cafetería", "Coffee shop" y "Casa de té" se estudian juntos.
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
].map(([clave, nombre, es, busca]) => ({ clave, nombre, es, busca }));
const PORCLAVE = new Map(GIROS.map((g) => [g.clave, g]));

/**
 * El giro de un negocio. Manda la categoría de Google; si solo dice "Restaurante", se busca algo más concreto en el giro de su ficha y en su
 * nombre ("Burger's 66" con categoría "Restaurante" es hamburguesería). → { clave, nombre, es, busca } o null si no se sabe
 */
export function giroDe({ tipo = '', giro = '', nombre = '' } = {}) {
  const ver = (t) => { const x = norm(String(t || '').replace(/_/g, ' ')); return x ? GIROS.find((g) => g.es.test(x)) : null; };
  const pistas = [ver(tipo), ver(giro), ver(nombre)].filter(Boolean), claro = pistas.find((g) => g.clave !== 'restaurante');
  if (claro || pistas[0]) return claro || pistas[0];
  // Un giro que no es de comida se estudia con su categoría de Google, tal cual.
  const t = String(tipo || '').replace(/_/g, ' ').trim();
  return t ? deTexto(t) : null;
}
function deTexto(t) {
  const x = norm(t), palabras = x.split(' ').filter((w) => w.length > 3);
  if (!palabras.length) return null;
  return { clave: x.replace(/ /g, '_').slice(0, 40), nombre: t, es: new RegExp(`\\b(${palabras.map((w) => w.replace(/(es|s)$/, '')).join('|')})\\w*`), busca: [t.toLowerCase()] };
}
export const giroPorClave = (clave) => PORCLAVE.get(clave) || deTexto(String(clave || '').replace(/_/g, ' '));
