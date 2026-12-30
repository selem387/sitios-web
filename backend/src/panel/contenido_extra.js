// Contenido administrable completo de un sitio en vivo (9-dic-2026, caso La Trankera).
// Decisiones de Sebastián:
// - Cada platillo del menú lleva su foto (opcional) y la casilla "Destacar"; "Lo más pedido" muestra los marcados con foto.
// - Todos los textos visibles de la página (botones, etiquetas, títulos de la plantilla) se editan en el panel.
// - Lo que el cliente pide cambiar por chat de contenido va a la base; el HTML se edita a mano solo para diseño.
// - Los sitios que ya existen se pasan a este formato sin que cambie nada de lo que se ve.
import { productos } from '../generador/restaurante/plantilla.js';

/* ---------------- Menú con foto y destacado por platillo ---------------- */

/** Nombre de la sección donde quedan los destacados que no coinciden con ningún platillo del menú escrito. */
export const SECCION_SOLO_DESTACADOS = 'Solo en "Lo más pedido"';

const fotoDe = (p) => ({ url: p.url || p.img, img: p.img || p.url, ancho: p.ancho || null, alto: p.alto || null, recortado: !!p.recortado, ...(p.recorte ? { recorte: true } : {}) });
const igual = (a, b) => String(a ?? '') === String(b ?? '');
// Nombre comparable: sin mayúsculas, acentos ni espacios de más (el recorte de la foto y el menú leído a veces difieren en eso).
const clave = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();

// Palabras que no distinguen un platillo de otro (artículos, unidades, porciones).
const VACIAS = new Set('de del la las el los y e con sin para por al a en o u un una orden porcion personas persona pza pzas gs gr grs g kg ml oz'.split(' '));
const palabras = (s) => clave(s).split(' ').filter((w) => w && !VACIAS.has(w) && !/^\d+[a-z]*$/.test(w));
const precioN = (s) => { const m = String(s || '').match(/\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : 0; };

/**
 * Platillo libre (sin foto) que más se parece al nombre de la foto: todas las palabras de uno deben estar en el otro, y
 * además coincidir la primera palabra o al menos dos. Gana el que más palabras comparte (la primera vale doble); si empatan,
 * el de mayor precio (una foto de "para 2 personas" es el corte, no el taco).
 */
export function masParecido(secciones, nombre) {
  const pf = palabras(nombre);
  if (!pf.length) return null;
  let mejor = null, pts = -1, precio = -1;
  for (const s of secciones) for (const i of s.items || []) {
    if (i.foto) continue;
    // Lo que va entre paréntesis es aclaración ("(tamaño de 1 bolillo)"), no el nombre del platillo.
    const pi = palabras(String(i.nombre || '').replace(/\([^)]*\)/g, ' ')).length ? palabras(String(i.nombre || '').replace(/\([^)]*\)/g, ' ')) : palabras(i.nombre);
    if (!pi.length) continue;
    const comunes = pi.filter((w) => pf.includes(w)).length;
    if (comunes !== pi.length && comunes !== pf.length) continue;
    const primera = pi[0] === pf[0];
    if (!primera && comunes < 2) continue;
    const p = comunes + (primera ? 2 : 0), pr = precioN(i.precio);
    if (p > pts || (p === pts && pr > precio)) { mejor = i; pts = p; precio = pr; }
  }
  return mejor;
}

/**
 * Menú en formato administrable (v: 2) a partir de lo que hoy arma la IA: cada foto de "Lo más pedido" se pega al platillo
 * del menú que tiene exactamente su nombre, precio y descripción; las demás quedan en una sección que no sale en el menú
 * escrito. Así la página se ve idéntica antes y después.
 */
export function sembrarMenu(mat) {
  const secciones = (mat?.menu_texto || []).map((s) => ({ seccion: s.seccion || '', items: (s.items || []).map((i) => ({ nombre: i.nombre || '', precio: i.precio || '', descripcion: i.descripcion || '', foto: null, destacado: false })) }));
  const solo = { seccion: SECCION_SOLO_DESTACADOS, solo_destacados: true, items: [] };
  const prods = mat ? productos({ ...mat, productos_vivos: undefined }, mat.menu_texto) : [];
  prods.forEach((p, orden) => {
    let lugar = null;
    for (const s of secciones) { lugar = s.items.find((i) => !i.foto && igual(i.nombre, p.nombre) && igual(i.precio, p.precio) && igual(i.descripcion, p.descripcion)); if (lugar) break; }
    // Si no hay uno idéntico, el platillo con el mismo nombre (sin importar mayúsculas ni acentos): la foto es de ese platillo.
    if (!lugar && clave(p.nombre)) for (const s of secciones) { lugar = s.items.find((i) => !i.foto && clave(i.nombre) === clave(p.nombre)); if (lugar) break; }
    // Si tampoco, el platillo que más se parece (11-dic-2026, caso La Trankera: "Bife de Chorizo 330gs" → "BIFE DE CHORIZO
    // (RIB EYE)"). El dueño corrige en su panel lo que no quede bien.
    if (!lugar) lugar = masParecido(secciones, p.nombre);
    if (lugar) Object.assign(lugar, { foto: fotoDe(p), destacado: true, orden });
    else solo.items.push({ nombre: p.nombre || '', precio: p.precio || '', descripcion: p.descripcion || '', foto: fotoDe(p), destacado: true, orden });
  });
  return { v: 2, secciones: solo.items.length ? [...secciones, solo] : secciones };
}

export const esMenuV2 = (m) => m?.v === 2 && Array.isArray(m.secciones);

/**
 * Secciones que salen en el menú escrito (sin la de solo destacados), con los campos de siempre. Los platillos con foto
 * que no están destacados la llevan en el menú (img); los destacados ya la muestran en "Lo más pedido" y no se repite.
 */
export function menuEscrito(m) {
  const conFoto = (i) => (i.foto?.url && !i.destacado ? { img: i.foto.img || i.foto.url, url: i.foto.url, recortado: !!i.foto.recortado, ...(i.foto.recorte ? { recorte: true } : {}), ...(i.foto.ancho && i.foto.alto ? { ancho: i.foto.ancho, alto: i.foto.alto } : {}) } : {});
  return (m?.secciones || []).filter((s) => !s.solo_destacados).map((s) => ({ seccion: s.seccion, items: (s.items || []).map((i) => ({ nombre: i.nombre, precio: i.precio || '', descripcion: i.descripcion || '', ...conFoto(i) })) }));
}

/** "Lo más pedido": platillos marcados con foto, en el orden en que se destacaron. Mismo formato que productos(). */
export function destacadosDeMenu(m) {
  const lista = [];
  for (const s of m?.secciones || []) for (const i of s.items || []) if (i.destacado && i.foto?.url && i.nombre) lista.push(i);
  return lista.map((i, k) => ({ i, k })).sort((a, b) => (a.i.orden ?? 1e9) - (b.i.orden ?? 1e9) || a.k - b.k)
    .map(({ i }) => ({ nombre: i.nombre, precio: i.precio || '', descripcion: i.descripcion || '', img: i.foto.img || i.foto.url, url: i.foto.url, recortado: !!i.foto.recortado, ...(i.foto.recorte ? { recorte: true } : {}), alto: i.foto.alto || undefined, ancho: i.foto.ancho || undefined }));
}

/**
 * Cuando un cambio por chat manda el menú sin los datos de foto (el modelo solo reescribe textos), cada platillo conserva
 * la foto y el destacado que tenía el de su mismo nombre. Los que se destacan por primera vez van al final de "Lo más pedido".
 */
export function conservarFotosMenu(nuevo, antes) {
  const previos = new Map();
  for (const s of antes?.secciones || []) for (const i of s.items || []) if (!previos.has(i.nombre)) previos.set(i.nombre, i);
  let max = -1;
  for (const s of antes?.secciones || []) for (const i of s.items || []) if (Number.isFinite(i.orden)) max = Math.max(max, i.orden);
  for (const s of nuevo.secciones) for (const i of s.items) {
    const p = previos.get(i.nombre);
    if (i.foto === undefined) i.foto = p?.foto || null;
    if (i.destacado === undefined) i.destacado = !!p?.destacado;
    if (!Number.isFinite(i.orden)) { if (Number.isFinite(p?.orden) && p.destacado) i.orden = p.orden; else if (i.destacado) i.orden = ++max; }
    else max = Math.max(max, i.orden);
  }
  return nuevo;
}

/* ---------------- Nombres y visibilidad de fotos recortadas ---------------- */

/** Aplica al material los nombres y ocultas que el dueño puso a sus fotos (por URL). Devuelve un material nuevo. */
export function conInfoFotos(mat, info) {
  const items = Array.isArray(info?.items) ? info.items : [];
  if (!items.length || !mat) return mat;
  const por = new Map(items.map((x) => [x.url, x]));
  const ocultas = new Set(items.filter((x) => x.oculta).map((x) => x.url));
  const ajusta = (f) => {
    if (!f || typeof f !== 'object') return f;
    const x = por.get(f.url) || (f.sin_fondo && por.get(f.sin_fondo));
    return x?.nombre ? { ...f, nombre: x.nombre } : f;
  };
  const visible = (f) => !(f && (ocultas.has(f.url) || (f.sin_fondo && ocultas.has(f.sin_fondo))));
  const out = { ...mat };
  for (const [k, v] of Object.entries(mat)) if (Array.isArray(v) && v.some((f) => f && typeof f === 'object' && 'url' in f)) out[k] = v.filter(visible).map(ajusta);
  if (out.hero && !visible(out.hero)) out.hero = null;
  return out;
}

/* ---------------- Textos de la página ---------------- */

const PROTEGIDOS = /<(script|style|svg|noscript|textarea|template)\b[\s\S]*?<\/\1>/gi;
const decode = (s) => String(s).replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const escT = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const normal = (s) => decode(s).replace(/\s+/g, ' ').trim();

/** Recorre los textos visibles del <body> (fuera de script, style, svg…). fn(textoNormalizado, crudo) → reemplazo crudo o undefined. */
function recorrerTextos(html, fn) {
  const s = String(html || '');
  const ib = s.search(/<body[\s>]/i);
  const ini = ib < 0 ? 0 : ib;
  const cuerpo = s.slice(ini);
  const partes = [];
  let ult = 0;
  for (const m of cuerpo.matchAll(PROTEGIDOS)) { partes.push([cuerpo.slice(ult, m.index), true], [m[0], false]); ult = m.index + m[0].length; }
  partes.push([cuerpo.slice(ult), true]);
  const nuevo = partes.map(([t, libre]) => (!libre ? t : t.replace(/>([^<>]+)</g, (todo, crudo) => {
    const n = normal(crudo);
    if (!n) return todo;
    const r = fn(n, crudo);
    if (r === undefined) return todo;
    const lead = crudo.match(/^\s*/)[0], trail = crudo.match(/\s*$/)[0];
    return `>${lead}${r}${trail}<`;
  }))).join('');
  return s.slice(0, ini) + nuevo;
}

/** Todos los textos visibles distintos de la página, en orden de aparición. */
export function textosVisibles(html) {
  const vistos = new Set(), lista = [];
  recorrerTextos(html, (n) => { if (!vistos.has(n)) { vistos.add(n); lista.push(n); } return undefined; });
  return lista;
}

/** Textos de los datos del negocio (los que se editan en su propia sección): no se ofrecen como textos fijos. */
export function textosDeDatos(cont) {
  const t = [];
  const add = (v) => { const n = normal(v || ''); if (n) t.push(n); };
  const k = cont || {};
  add(k.negocio?.nombre);
  for (const x of ['titular', 'subtitulo', 'cta']) add(k.portada?.[x]);
  for (const i of k.oferta?.items || []) { add(i.grupo); add(i.nombre); add(i.precio_o_rango); for (const l of String(i.descripcion_corta || '').split('\n')) add(l.replace(/^\s*-\s*/, '')); }
  for (const s of k.menu?.secciones || []) { add(s.seccion); for (const i of s.items || []) { add(i.nombre); add(i.precio); add(i.descripcion); } }
  add(k.promocion?.texto);
  for (const x of Object.values(k.contacto || {})) add(x);
  for (const x of Object.values(k.redes || {})) add(x);
  for (const i of k.faq?.items || []) { add(i.pregunta); add(i.respuesta); }
  for (const i of k.testimonios?.items || []) { add(i.nombre); add(i.texto); add(i.fuente); }
  for (const p of String(k.historia?.texto || '').split(/\n+/)) add(p);
  for (const x of Object.values(k.titulos || {})) add(x);
  for (const i of k.pies?.items || []) add(i.texto);
  for (const i of k.fotos_info?.items || []) add(i.nombre);
  return t;
}

/** ¿Este texto es (o contiene, o es parte de) un dato del negocio? Precios y textos de 1–2 letras también se excluyen. */
function esDeDatos(n, datos) {
  if (n.length < 3 || /^[\d\s$.,:+\-–—/()%·|]+$/.test(n)) return true;
  const low = n.toLowerCase();
  // Igual a un dato; lo contiene (nombre del negocio dentro del pie, p. ej.: cambia solo con el dato); o es un pedazo
  // grande de un dato (un párrafo de la historia).
  return datos.some((d) => { const x = d.toLowerCase(); return x === low || (x.length >= 8 && low.includes(x)) || (low.length >= 12 && x.includes(low)) || (low.length >= 4 && x.includes(low) && low.length * 2 >= x.length); });
}

/** Textos fijos que el dueño puede cambiar: los visibles que no son datos del negocio. → [{de, a}] con lo que ya cambió. */
export function textosEditables(html, cont, cambios = []) {
  const datos = textosDeDatos(cont);
  const por = new Map((cambios || []).map((x) => [x.de, x.a]));
  return textosVisibles(html).filter((n) => !esDeDatos(n, datos)).map((de) => ({ de, a: por.has(de) ? por.get(de) : de }));
}

/** Cambia en la página cada texto visible que coincide exactamente con un "de" por su "a" (vacío = no se muestra). */
export function aplicarTextos(html, cambios) {
  const lista = (cambios || []).filter((x) => x && x.de && x.a !== undefined && x.a !== x.de);
  if (!lista.length) return html;
  const por = new Map(lista.map((x) => [normal(x.de), x.a]));
  return recorrerTextos(html, (n) => (por.has(n) ? escT(por.get(n)) : undefined));
}

/* ---------------- Ediciones de HTML por chat: solo diseño ---------------- */

/** Textos visibles de un pedazo de HTML (para saber si una edición libre cambia contenido). */
export function textosDe(fragmento) {
  return textosVisibles(`<body>${fragmento}</body>`);
}

/**
 * Una edición libre del HTML no puede cambiar ni quitar textos que ya están en la página: eso es contenido y va a la base
 * (secciones). Puede agregar textos nuevos (secciones o elementos nuevos) y mover, envolver o reacomodar los que hay.
 * → mensaje de error o null.
 */
export function editaContenido(buscar, reemplazar) {
  const nuevos = new Set(textosDe(reemplazar));
  const perdidos = textosDe(buscar).filter((t) => !nuevos.has(t));
  if (!perdidos.length) return null;
  return `cambia o quita textos de la página (${perdidos.slice(0, 3).map((t) => `"${t.slice(0, 60)}"`).join(', ')}). Los textos, nombres, precios y fotos son contenido: cámbialos en "secciones" (textos fijos en secciones.textos, platillos en menu, productos en oferta, nombre del negocio en negocio…), no con ediciones_html`;
}
