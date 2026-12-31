// Por dónde se va el mes de un negocio que llegó por el anuncio, según sus fotos (31-dic-2026). De 22 videos de cafés, 16 no pasaron por la imagen: 9
// porque la foto no enseñaba lo que se decía y 7 por cómo quedó acomodada. Con buenas fotos suficientes cada escena se escribe a partir de una foto; con
// pocas, el video es de texto animado y la foto es un detalle: una sola escena, bien usada, de la que no se habla.
// Solo para esos negocios (delAnuncio). Los demás calendarios siguen como siempre: sin m.ruta ni p.ruta nada de aquí se usa.

/** Los que escribieron desde el anuncio. Los clientes de una agencia también llevan anuncio_en, para que nadie les llame, y no cuentan. */
export const delAnuncio = (n) => Boolean(n?.anuncio_en) && !n?.agencia;

/**
 * Con cuántas fotos buenas alcanza para escribir a partir de ellas. Un video lleva tres: con 12 ninguna se repite en cuatro videos seguidos y cada una sale unas
 * ocho veces en el mes; con menos, el dueño ve la misma cada dos o tres días. Es el mismo número con el que ya se le piden más fotos (fotos_dueno.js, MIN_FOTOS).
 */
export const MIN_BUENAS = 12;
/** En la ruta de pocas fotos, cada cuántas publicaciones puede volver a salir la misma, por lo menos. Con una o dos fotos, las demás van sin ninguna. */
export const DISTANCIA = 4;
/** En cuántas publicaciones entra cada foto que llega cuando ya se están haciendo. */
export const POR_NUEVA = 3;
/** Alto que debe tener la foto original: abajo de esto, a pantalla completa se ve borrosa (se estira más del doble). */
const ALTO_MIN = 900;

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
/** Un pasillo o un piso vacío no le dice nada a nadie, salvo que se vea algo más (Pan & Koffee, 30-dic-2026). */
export const VACIA = /^(pasillos?|pisos?|escaleras|estacionamiento)\b/, CON_ALGO = /\b(mesas?|gente|personas?|clientes?|clientas?|barista|cocinero|comida|platos?|tazas?|cafe|pan|panes|tacos?|bebidas?|sillon|sillones)\b/;
const DE_LUGAR = /\b(interior|terraza|fachada|barra|mesas?|patio|salon|entrada|exterior|jardin|letrero|local|recepcion|mostrador|estantes?|pasillos?|pisos?|sillas?)\b/;
/** Llena la pantalla del video sin fondo borroso (caras.js, enPantalla). */
export const vertical = (f) => Boolean(f?.ancho && f?.alto) && f.ancho / f.alto <= 0.75;
const vacia = (f) => VACIA.test(plano(f.nombre)) && !CON_ALGO.test(plano(`${f.nombre} ${f.que}`));

/** ¿Aguanta la pantalla completa y enseña algo que se pueda aprovechar? La que no se pudo medir cuenta si se sabe qué tiene. */
export function buena(f) {
  if (!plano(`${f?.nombre} ${f?.que}`) || vacia(f)) return false;
  if (!(f.ancho && f.alto)) return true;
  return vertical(f) && !f.corta && (f.entera?.alto || f.alto) >= ALTO_MIN;
}
/** Qué tanto conviene para abrir: primero lo que vende, a pantalla completa y con buen tamaño. */
export const notaFoto = (f) => (buena(f) ? 4 : 0) + (f.nombre && !DE_LUGAR.test(plano(f.nombre)) ? 3 : 0) + ((f.entera?.alto || f.alto || 0) >= 1600 ? 1 : 0) + (['dueno', 'anuncio'].includes(f.origen) ? 1 : 0) - (f.cara?.varias ? 2 : 0) - (vacia(f) ? 6 : 0);
export const lasMejores = (fotos) => [...fotos].sort((a, b) => notaFoto(b) - notaFoto(a));

/** → { cual: 'fotos' | 'graficos', buenas, de, minimo }. Queda guardado en prospeccion.meses.ruta. */
export function escogerRuta(fotos) {
  const buenas = fotos.filter(buena).length;
  return { cual: buenas >= MIN_BUENAS ? 'fotos' : 'graficos', buenas, de: fotos.length, minimo: MIN_BUENAS };
}

const raices = (f) => new Set(plano(`${f.nombre} ${f.que}`).split(' ').filter((w) => w.length > 4).map((w) => w.replace(/e?s$/, '')));
/**
 * Con qué fotos se escribe cada publicación, en la ruta de fotos: la que abre es la menos usada, y las otras dos, de las menos usadas, las que mejor la
 * acompañan (algo en común; una sola del lugar). `ya`: las publicaciones que ya van, en su orden. → [[id, id, id], …]
 */
export function repartirFotos(fotos, cuantas, { ya = [], porUna = 3, primera = false } = {}) {
  const uso = new Map(), vez = new Map(), abrio = new Map(), out = [], sumar = (l, k) => { l.forEach((id) => { uso.set(id, (uso.get(id) || 0) + 1); vez.set(id, k); }); if (l[0]) abrio.set(l[0], (abrio.get(l[0]) || 0) + 1); };
  ya.forEach((p, k) => sumar((p.escenas || []).map((e) => String(e.foto)), k));
  const todas = lasMejores(fotos), buenas = todas.filter(buena), hay = buenas.length >= porUna ? buenas : todas, deLugar = (f) => DE_LUGAR.test(plano(f.nombre || f.que)), id = (f) => String(f.id);
  for (let k = ya.length; out.length < cuantas && hay.length; k++) {
    const hace = (f) => (vez.has(id(f)) ? k - vez.get(id(f)) : 99), lejos = (f) => (hace(f) < 2 ? 100 : hace(f) < DISTANCIA ? (DISTANCIA - hace(f)) * 1.5 : 0); // nunca en dos seguidas; antes de cuatro, solo si las demás ya salieron más
    // La primera que ve el dueño abre con la mejor; en las demás se reparte.
    const abre = [...hay].sort((a, b) => (primera && !out.length && !ya.length ? 0 : lejos(a) - lejos(b) || (abrio.get(id(a)) || 0) - (abrio.get(id(b)) || 0) || (uso.get(id(a)) || 0) - (uso.get(id(b)) || 0)))[0];
    const van = [abre], suyas = raices(abre);
    while (van.length < Math.min(porUna, hay.length)) {
      const costo = (f) => lejos(f) + (uso.get(id(f)) || 0) * 2 - Math.min(2, [...raices(f)].filter((w) => suyas.has(w)).length) + (deLugar(f) && van.some(deLugar) ? 3 : 0);
      van.push(hay.filter((f) => !van.includes(f)).sort((a, b) => costo(a) - costo(b))[0]);
    }
    out.push(van.map(id)); sumar(out.at(-1), k);
  }
  return out;
}

/** El orden del mes: entre las que quedan sigue la que menos fotos comparte con las tres anteriores, sin juntar dos del mismo ángulo. Las que ya tienen su lugar (`fijas`) no se mueven. */
export function espaciar(pubs, fijas = []) {
  const quedan = [...pubs], out = [...fijas], de = (p) => (p.escenas || []).map((e) => String(e.foto));
  while (quedan.length) {
    const u = out.slice(-3), costo = (p) => u.reduce((t, q, i) => t + de(p).filter((f) => de(q).includes(f)).length * (i === u.length - 1 ? 6 : 2), 0) + (p.angulo && p.angulo === out.at(-1)?.angulo ? 5 : 0);
    out.push(quedan.splice(quedan.reduce((m, p, i) => (costo(p) < costo(quedan[m]) ? i : m), 0), 1)[0]);
  }
  return out.slice(fijas.length);
}

/**
 * Ruta de pocas fotos: qué foto lleva cada publicación y cuáles van sin ninguna. Las fotos dan la vuelta en orden, cada una por lo menos DISTANCIA
 * publicaciones después de la vez anterior; con pocas también va una sin foto en cada vuelta, para que no se vean siempre las mismas. La que ya tiene la suya se
 * queda con ella. Todas las escenas llevan el número de esa foto (así se sabe cuál es la suya); solo una la enseña (plantillas.js, conFotoDe). Cambia pubs.
 */
export function ponerDetalle(pubs, fotos) {
  const orden = lasMejores(fotos), usables = orden.filter(buena), l = usables.length ? usables : orden.slice(0, 1), vuelta = Math.max(DISTANCIA, l.length < 8 ? l.length + 1 : l.length), sale = [];
  if (!l.length) return pubs;
  pubs.forEach((p, k) => { if (p.ruta === 'graficos' && p.detalle && p.escenas?.length) sale.push({ k, id: String(p.escenas[0].foto) }); });
  // Primero las que hablan de algo que sí se ve en una; las demás se acomodan en lo que quede.
  for (const conSuya of [true, false]) pubs.forEach((p, k) => {
    if (p.ruta !== 'graficos' || !p.escenas?.length || p.detalle !== undefined) return;
    // La que hace más que no sale y ya está lo bastante lejos, también de las que vienen; si ninguna lo está, esta va sin foto.
    const lejos = (x) => Math.min(Infinity, ...sale.filter((y) => y.id === String(x.id)).map((y) => Math.abs(k - y.k)));
    // Si alguna enseña de lo que habla (en las dos primeras escenas, donde puede salir), va esa: una foto de otra cosa detrás del título es la falla más repetida (31-dic-2026).
    const dice = raices({ nombre: p.escenas.slice(0, 2).map((e) => `${e.pantalla} ${e.voz}`).join(' '), que: '' }), va = (x) => [...raices(x)].filter((w) => dice.has(w)).length;
    const pueden = l.map((x) => ({ x, hace: lejos(x), va: va(x) })).filter((y) => y.hace >= (y.va ? DISTANCIA : vuelta));
    const f = pueden.sort((a, b) => b.va - a.va || b.hace - a.hace || l.indexOf(a.x) - l.indexOf(b.x))[0]?.x; if (conSuya && !(f && va(f))) return;
    const id = String((f || orden[k % orden.length]).id);
    p.detalle = Boolean(f);
    for (const e of p.escenas) e.foto = id;
    if (f) sale.push({ k, id });
  });
  return pubs;
}
