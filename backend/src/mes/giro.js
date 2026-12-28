// El giro que se le dice a quien escribe las publicaciones (23-dic-2026, Sebastián: "corregir el giro y los filtros").
// En al menos 16 de los 25 negocios revisados ese día el brief traía el NOMBRE del negocio en giro_texto ("Giro: Due Torri"): la IA no sabía si escribía para una
// cafetería o para una pizzería. La categoría de Google (negocios.tipo) ya está guardada y dice lo que es.
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const VACIAS = new Set('de del la el los las y e en con a al and the of'.split(' '));
/** Palabras que dicen a qué se dedica un negocio: por sí solas no son el nombre de nadie. */
const DE_GIRO = /^(restauran\w*|caf|cafe|cafes|cafeteria\w*|coffee|bar|cantina\w*|cerveceria\w*|taquer\w*|tacos?|pizz\w*|hamburgues\w*|burgers?|sushi|marisc\w*|ceviche\w*|panader\w*|pasteler\w*|reposter\w*|postres?|helad\w*|neveria\w*|paleter\w*|parrill\w*|asador\w*|carnes?|carnitas|barbacoa|birria|torter\w*|tortas?|loncher\w*|cocina|comidas?|antojitos|desayunos|brunch|buffet|bistro\w*|grill|pastas?|alitas|pollos?|vegan\w*|vegetarian\w*|especialidad|tradicional|artesanal|familiar|casera?|rapida|belleza|esteticas?|peluquer\w*|barber\w*|barbershop|estilistas?|unas|nails?|beauty|hair|salon(es)?|spa|manicur\w*|pedicur\w*|cejas|pestanas|depilacion|maquilla\w*|local|negocio|tienda|servicio|mexican\w*|yucatec\w*|italian\w*|corean\w*|japones\w*|chin[oa]s?|arabes?|libanes\w*|argentin\w*|espanol\w*|frances\w*|american\w*|oriental\w*|asiatic\w*|peruan\w*|mediterrane\w*|internacional)$/;
const GENERICO = /^(restaurantes?|comida|negocio( local)?|tienda|establecimiento|punto de interes|bar restaurante)$/;
/** Google a veces contesta en inglés. */
const EN_ESPANOL = { 'cafeterias restaurantes': 'Restaurante o cafetería', restaurant: 'Restaurante', 'coffee shop': 'Cafetería', cafe: 'Cafetería', bakery: 'Panadería', 'hamburger restaurant': 'Hamburguesería', 'pizza restaurant': 'Pizzería', 'mexican restaurant': 'Restaurante mexicano', 'italian restaurant': 'Restaurante italiano', 'seafood restaurant': 'Restaurante de mariscos', 'sushi restaurant': 'Restaurante de sushi', 'ice cream shop': 'Heladería', 'taco restaurant': 'Taquería', 'breakfast restaurant': 'Restaurante de desayunos',
  belleza: 'Salón de belleza', 'beauty salon': 'Salón de belleza', 'hair salon': 'Salón de belleza', 'nail salon': 'Salón de uñas', 'barber shop': 'Barbería', hairdresser: 'Peluquería' };

/** ¿Ese giro es en realidad el nombre del negocio? Lo es si, quitando las palabras de giro, todo lo que queda está en su nombre. */
export function esSuNombre(giro, nombre) {
  const suyas = new Set(norm(nombre).split(' ')), queda = norm(giro).split(' ').filter((w) => w && !VACIAS.has(w) && !DE_GIRO.test(w));
  return queda.length > 0 && queda.every((w) => suyas.has(w));
}
/** El giro de verdad: el del brief si lo es; si no, la categoría de Google. Entre "Restaurante" y "Restaurante mexicano", el segundo.
 *  Lo que se buscó en el mapa ("cafeterias-restaurantes") es una canasta, no un giro: solo cuando no hay nada mejor. */
export function giroReal({ nombre = '', giro_texto = '', tipo = '', giro = '', subtipo = '' } = {}) {
  const limpio = (x) => { const t = String(x || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); return !t || esSuNombre(t, nombre) ? '' : EN_ESPANOL[norm(t)] || t; };
  const hay = [giro_texto, tipo].map(limpio).filter(Boolean);
  const x = hay.find((t) => !GENERICO.test(norm(t))) || hay[0] || (subtipo === 'cafeteria_panaderia' ? 'Cafetería' : limpio(giro));
  return x && x[0].toUpperCase() + x.slice(1);
}
