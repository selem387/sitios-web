// Acomodo de las fotos por lo que muestran (26-dic-2026, revisión pedida por Sebastián: "clasificarse y utilizarse
// coherentemente en la sección correspondiente y la ubicación acorde a la descripción de la imagen").
// Antes, en restaurantes, los platillos con buena foto iban revueltos con las fotos del local y cada plantilla tomaba la
// que seguía en la lista: el interior con neón salía en el menú, el árbol de Navidad en "Visítanos" y los clientes en
// "Recién salido de la cocina". Aquí cada foto tiene un tema (por su descripción y su tipo) y cada lugar pide el suyo.
// Solo entra con textos.acomodo (propuestas nuevas): los sitios y propuestas ya hechos se vuelven a armar igual que antes.
const k0 = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

const LOCAL = /\b(interior(es)?|exterior(es)?|fachada|local|terraza|patio|jardin|barra|mostrador|salon|comedor|letrero|neon|edificio|calle|plaza|ambiente|decoracion|mural|espacio|rincon|estacionamiento|vitrina|cocina abierta|vista (panoramica|nocturna|de la calle|del lugar)|entrada (del?|al|principal|con)|mesas)\b/;
const GENTE = /\b(personas?|clientes?|comensales|mujer(es)?|hombres?|amig[oa]s|familias?|nin[oa]s?|parejas?|grupo de|jovenes|joven|chefs?|meser[oa]s?|cociner[oa]s?|barista|equipo|personal|musicos?|banda)\b/;
const COMIDA = new RegExp(`\\b(${[
  'platos?', 'platillos?', 'platones?', 'comida', 'postres?', 'pasteles?', 'pastel', 'pays?', 'pan(es)?', 'galletas?', 'donas?', 'helados?', 'waffles?', 'hot ?cakes?', 'crepas?', 'brownies?', 'cheesecakes?', 'flan', 'conchas?',
  'tacos?', 'tortas?', 'tostadas?', 'quesadillas?', 'burritos?', 'enchiladas?', 'chilaquiles', 'salbutes?', 'panuchos?', 'sopes?', 'tamal(es)?', 'pozole', 'cochinita', 'birria', 'barbacoa', 'carnitas', 'mole', 'gorditas?', 'guacamole', 'nachos', 'elotes?',
  'hamburguesas?', 'burgers?', 'hot ?dogs?', 'papas', 'alitas', 'costillas?', 'pollo', 'carnes?', 'cortes?', 'filetes?', 'arrachera', 'bistec', 'chorizo', 'sandwich(es)?', 'paninis?', 'baguettes?', 'bagels?', 'croissants?', 'wraps?',
  'pizzas?', 'pastas?', 'espagueti', 'spaghetti', 'penne', 'fettuccine', 'lasagna', 'lasana', 'ravioles', 'gnocchi', 'risotto', 'berenjenas?', 'bruschettas?', 'carpaccio', 'ensaladas?', 'sopas?', 'cremas? de', 'caldos?', 'arroz', 'huevos?', 'omelettes?',
  'sushi', 'rollos?', 'ramen', 'mariscos', 'camarones?', 'camaron', 'pescados?', 'ceviches?', 'aguachiles?', 'pulpo', 'ostiones', 'salmon', 'atun', 'tiradito', 'salchichas?', 'quesos?', 'botanas?', 'bowls?', 'tapas', 'croquetas',
  'cafes?', 'lattes?', 'capuchinos?', 'cappuccinos?', 'espressos?', 'frappes?', 'matcha', 'smoothies?', 'malteadas?', 'milkshakes?', 'batidos?', 'licuados?', 'jugos?', 'limonadas?', 'refrescos?', 'cervezas?', 'micheladas?', 'margaritas?', 'mojitos?', 'cocteles?', 'coctel', 'cocktails?', 'vinos?', 'bebidas?', 'tragos?', 'mezcal', 'tequila',
].join('|')})\\b`);
const TEMPORADA = /\b(navid(ad|en[oa]s?)|arbol de navidad|santa claus|nochebuena|nacimiento navideno|halloween|telaranas?|dia de (los )?muertos|ofrenda|altar|cempasuchil|san valentin|fiestas patrias|reyes magos|rosca de reyes|posadas?)\b/;
const lugar = (re, t) => { const m = re.exec(t); return m ? m.index : Infinity; };
const palabrasAntes = (t, i) => (i === Infinity ? Infinity : t.slice(0, i).split(' ').filter(Boolean).length);

/** Tema de una foto: 'comida' | 'local' | 'gente' | 'otra'. Manda lo primero que nombra la descripción ("Bebida fría
 *  sostenida por una persona" es comida; "Interior con mesas de comida", el local); el tipo desempata. */
export function temaFoto(x) {
  const t = k0(x?.alt || x?.descripcion || x?.nombre).replace(/\bcafe (&|y|de|del|la|el) \S+/g, ' ');
  const pos = [['comida', lugar(COMIDA, t)], ['local', lugar(LOCAL, t)], ['gente', lugar(GENTE, t)]].sort((a, b) => a[1] - b[1]);
  const [tema, i] = pos[0];
  const tipo = x?.tipo || '';
  // El tipo que dio la IA solo cede si la descripción abre con otra cosa.
  if (tipo === 'foto_local') return tema !== 'local' && palabrasAntes(t, i) <= 2 ? tema : 'local';
  if (tipo === 'foto_producto') return tema !== 'comida' && palabrasAntes(t, i) <= 2 ? tema : 'comida';
  if (tipo === 'foto_equipo' || tipo === 'foto_fundador') return 'gente';
  return i === Infinity ? 'otra' : tema;
}
/** ¿Muestra adornos de una fecha (Navidad, muertos, Halloween)? Va al final: la página se ve todo el año. */
export const deTemporada = (x) => TEMPORADA.test(k0(`${x?.alt || ''} ${x?.nombre || ''}`));

/** Las fotos del negocio sin los platillos que ya van con su nombre. De dos fotos con el mismo nombre de platillo, solo la
 *  primera es "el platillo"; la otra se queda aquí, sin nombre, para los lugares de comida. */
export function sinPlatillos(d, reales) {
  if (!d?.acomodo) return reales;
  const vistos = new Set(), propios = new Set();
  for (const p of d.menu?.productos || []) {
    if (!p.img || (k0(p.nombre) && vistos.has(k0(p.nombre)))) continue;
    vistos.add(k0(p.nombre)); propios.add(p.img); propios.add(p.url);
  }
  return reales.filter((x) => !(propios.has(x.url) && temaFoto(x) === 'comida')).map((x) => (temaFoto(x) === 'comida' ? { ...x, nombre: '' } : x));
}

/** Nombre de un platillo sin lo que no está en el plato (29-dic-2026, Coyote Maya: "Comida yucateca con salsa verde y
 *  jaguar", por el mural de atrás; "Chilaquiles… en molcajete", cuando en el molcajete iba la salsa). Compara el nombre con
 *  la descripción de la misma foto; si no hay de qué dudar, lo deja igual. */
export function nombreSinFondo(nombre, alt) {
  let n = String(nombre || '').trim();
  const a = k0(alt);
  if (!n || !a || k0(n) === a) return n;
  const corte = a.search(/\b(frente a|al fondo|de fondo|detras|con vista a)\b/);
  if (corte > 0) {
    const delante = new Set(a.slice(0, corte).match(/[a-z0-9]{4,}/g) || []), atras = new Set(a.slice(corte).match(/[a-z0-9]{4,}/g) || []);
    const [primera, ...resto] = n.split(/(?=\s+(?:con|y|e)\s+|,\s)/i);
    n = primera + resto.filter((x) => { const w = k0(x).match(/[a-z0-9]{4,}/g) || []; return !w.length || !w.every((y) => atras.has(y) && !delante.has(y)); }).join('');
  }
  const m = n.match(/^(.+?)\s+en\s+(molcajete|cazuela|olla|sart[eé]n|comal|taz[oó]n|taza|vaso|copa)$/i);
  if (m) {
    const antes = [...a.matchAll(new RegExp(`([a-z0-9]+) (?:servid[oa]s? )?en (?:una? )?${k0(m[2])}\\b`, 'g'))].map((x) => x[1]);
    if (antes.length && antes.every((w) => w.length > 2 && !k0(m[1]).split(' ').includes(w))) n = m[1];
  }
  return n.trim();
}

const DE_LUGAR = /\b(calle|avenida|colonia|centro|esquina|local|lugar|ambiente|terraza|patio|rincon|ubicad[oa]s?|visitanos|ven a|te esperamos|corazon de|en pleno|aqui)\b/;
const BEBIDA = /\b(cocktails?|cocteles?|coctel|bebidas?|cervezas?|vinos?|cafes?|lattes?|batidos?|jugos?|frappes?|malteadas?|milkshakes?|limonadas?|margaritas?|tragos?)\b/;
/** De varias fotos del mismo tema, la que comparte más palabras con el titular; una bebida, solo si el titular habla de eso. */
const parecida = (t, fotos) => {
  const w = t.split(/[^a-z0-9]+/).filter((x) => x.length >= 5).map((x) => x.replace(/(es|s)$/, ''));
  const puntos = (x) => { const d = k0(`${x.nombre || ''} ${x.alt || ''}`); return w.filter((y) => d.includes(y)).length * 2 - (BEBIDA.test(k0(x.nombre || x.alt)) && !BEBIDA.test(t) ? 1 : 0); };
  return [...fotos].sort((p, q) => puntos(q) - puntos(p))[0] || null;
};
/** Foto de portada de cada propuesta: la que eligió la IA para ese titular; si no, una del tema del titular; y ninguna se
 *  repite entre propuestas mientras alcancen. n: cuántas propuestas hay en la lista. */
export function portadasPorTitular({ reales = [], variantes = [], n = 0, colonia = '' }) {
  const buenas = reales.filter((x) => !deTemporada(x));
  const pool = buenas.length ? buenas : reales;
  const out = []; let usadas = new Set();
  for (let i = 0; i < n; i++) {
    if (!pool.length) { out.push(null); continue; }
    if (pool.every((x) => usadas.has(x.url))) usadas = new Set();
    const libres = pool.filter((x) => !usadas.has(x.url));
    const v = variantes[i % (variantes.length || 1)] || {};
    const t = k0(`${v.titular || ''}`);
    const tema = DE_LUGAR.test(t) || (k0(colonia).length > 3 && t.includes(k0(colonia))) ? 'local' : COMIDA.test(t) ? 'comida' : null;
    const elegida = libres.find((x) => x.url === v.foto_url);
    const f = (elegida && (tema !== 'local' || temaFoto(elegida) !== 'comida') ? elegida : null)
      || (tema && parecida(t, libres.filter((x) => temaFoto(x) === tema))) || elegida || libres.find((x) => temaFoto(x) === 'local') || libres[0];
    usadas.add(f.url); out.push(f);
  }
  return out;
}

const CON_LETRERO = /\b(fachadas?|exterior(es)?|letreros?|rotulos?|anuncios?|menus?|pizarron|neon)\b/;
/** Portada con el titular encima de la foto (AK): si la foto trae el letrero del negocio, los dos textos se enciman
 *  (29-dic-2026, Coyote Maya). Se cambia por otra del lugar sin letrero; si no hay, se queda la misma. */
export function portadaSinLetrero(portada, reales = []) {
  if (!portada || !CON_LETRERO.test(k0(`${portada.nombre || ''} ${portada.alt || ''}`))) return portada;
  const otras = reales.filter((x) => x.url && x.url !== portada.url && temaFoto(x) === 'local' && !deTemporada(x) && !CON_LETRERO.test(k0(`${x.nombre || ''} ${x.alt || ''}`)));
  return otras.find((x) => x.ancho > x.alto * 1.05) || otras[0] || portada;
}

/**
 * Reparte las fotos entre los lugares de una plantilla; cada una sale una sola vez.
 * local(): el lugar o su gente; si ya no hay, una de comida (mejor que un hueco). gente(): igual, primero las de personas.
 * ancha: true prefiere, del mismo tema, una foto acostada (marcos anchos: de una tomada de pie solo se vería la mitad).
 * comida(): un platillo; nunca una del local. sobran(): lo que quedó, el lugar primero.
 */
export function repartidor({ reales = [], platillos = [], portada = null } = {}) {
  const libre = (x) => x?.url && x.url !== portada?.url;
  const fotos = reales.filter(libre).map((x) => ({ x, tema: temaFoto(x), temp: deTemporada(x) }));
  const plats = platillos.filter(libre);
  const sacar = (cond) => { const i = fotos.findIndex(cond); return i < 0 ? null : fotos.splice(i, 1)[0].x; };
  const noEsComida = (f) => f.tema !== 'comida';
  const acostada = (x) => x.ancho > x.alto * 1.05;
  const delLugar = (orden, ancha) => {
    for (const t of orden) { const f = (ancha && sacar((y) => y.tema === t && !y.temp && acostada(y.x))) || sacar((y) => y.tema === t && !y.temp); if (f) return f; }
    return sacar(noEsComida);
  };
  const comida = () => sacar((f) => f.tema === 'comida' && !f.temp) || sacar((f) => f.tema === 'comida') || plats.pop() || null;
  return {
    plats, comida,
    local: ({ estricto = false, ancha = false } = {}) => delLugar(['local', 'gente', 'otra'], ancha) || (estricto ? null : comida()),
    gente: ({ estricto = false, ancha = false } = {}) => delLugar(['gente', 'local', 'otra'], ancha) || (estricto ? null : comida()),
    hayLocal: () => fotos.filter(noEsComida).length,
    hayComida: () => fotos.length - fotos.filter(noEsComida).length + plats.length,
    sobran: () => { const r = [...fotos.filter((f) => noEsComida(f) && !f.temp), ...fotos.filter((f) => !noEsComida(f)), ...fotos.filter((f) => noEsComida(f) && f.temp)].map((f) => f.x); fotos.length = 0; return [...r, ...plats.splice(0)]; },
  };
}
