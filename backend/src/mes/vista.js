// La imagen fija de cada escena, antes de pedir el video (31-dic-2026). De 22 videos de cafés, 7 no pasaron por el acomodo (platos cortados, letras sobre una cara, la foto chica) y eso
// se notaba hasta tener el video hecho y pagado. Aquí se calcula dónde va a quedar cada cosa, con las medidas de quien hace el video (creador_video: render/ass.mjs, pipeline.mjs, fotos.mjs),
// y se acomoda antes: otro estilo, otra letra, otro encuadre de la foto u otra foto que muestre lo mismo. Después la IA mira una sola vez la hoja con todas las escenas.
// video.timewins.ai no da una vista previa ("tarjeta" es otro diseño): la imagen se arma aquí.
// Qué tan fiel es: en los estilos a pantalla completa la foto queda igual (las nuestras ya miden 1080x1920) y la caja de las letras se comparó con cuadros hechos con el mismo libass (test/mes_vista.test.mjs).
// Lo que no puede prever: el acercamiento de la cámara (hasta 8%; 18% en el primer cuarto de segundo de "dinamico" y 32% al abrir los de texto animado), si quien hace el video encuentra una cara
// que aquí no se vio y mueve el letrero, las transiciones, el color, la voz y las escenas sin foto.
// Nunca detiene nada: si algo falla se anota y el video se pide como estaba. MES_IMAGEN_FIJA=no la apaga; MES_IMAGEN_FIJA=sin_ia deja solo el cálculo.
import { pedirJSON } from '../entrevista/claude.js';
import { comoSale, conEncuadre, porId, tapa } from './caras.js';
import { muestra, otraFoto } from './arreglo.js';
import { listaDe } from './guion.js';
import { conFotoDe, FOTO_GRANDE, GRAFICOS, letraDe, letrerosFuera, OTRAS_LETRAS, porClave } from './plantillas.js';
import { SE_PERMITE, ventana } from './recorte.js';

const ANCHO = 1080, ALTO = 1920;
export const modo = () => String(process.env.MES_IMAGEN_FIJA || 'si').toLowerCase();

/* ---------------- Las letras ---------------- */
// Ancho de cada letra, en milésimas del tamaño que se le pide a libass (que mide de lo más alto a lo más bajo de la fuente, no la letra). Sacado de los archivos de cada una.
const DE_A_Z = Array.from({ length: 26 }, (_, i) => String.fromCharCode(97 + i)).join('');
const ABC = ` !"#$%&'()*+,-./0123456789:;?@${DE_A_Z.toUpperCase()}${DE_A_Z}¡¿ÁÉÍÑÓÚÜáéíñóúü“”…·`;
const ANCHOS = Object.fromEntries(Object.entries({
  montserrat: '192 201 313 474 421 587 497 163 244 244 303 397 195 250 195 282 443 268 389 393 456 396 423 413 434 423 195 195 388 664 516 495 472 529 431 412 492 515 224 367 490 395 611 515 543 476 543 477 421 419 502 503 772 488 455 440 409 448 394 451 418 273 455 449 209 214 449 209 666 449 434 448 448 292 362 294 447 412 625 413 412 365 201 388 516 431 224 515 543 502 502 409 418 209 449 434 447 447 380 380 590 220',
  dmserif: '159 243 310 406 388 635 526 163 268 268 316 395 219 242 219 249 366 255 388 388 392 388 387 357 366 388 219 219 369 640 474 436 440 473 405 392 478 504 220 311 477 394 577 476 489 412 489 458 380 457 473 461 672 448 430 408 378 424 360 419 370 250 387 423 204 205 425 209 635 422 398 422 412 322 318 263 414 387 570 414 391 339 243 369 474 405 220 476 489 473 473 378 370 204 422 398 414 414 311 311 656 219',
  righteous: '225 221 330 452 369 552 391 192 283 283 475 391 213 426 212 395 517 256 460 473 508 472 495 416 498 496 223 223 486 507 543 536 516 527 466 453 536 556 217 336 503 453 660 556 626 517 626 525 492 466 543 485 660 490 499 473 490 481 420 489 423 319 490 453 190 192 434 190 614 453 466 490 490 333 422 353 453 429 610 426 453 388 221 485 543 466 217 556 626 543 543 490 423 190 453 466 453 453 359 358 635 210',
  poppins: '108 240 256 522 375 513 462 138 267 267 311 334 178 328 171 242 373 220 323 346 392 372 360 297 371 344 171 208 305 627 428 381 430 417 311 318 430 422 175 331 412 279 531 434 447 361 447 375 352 343 404 424 611 419 398 348 386 386 344 386 350 212 386 389 175 174 367 175 606 389 361 386 386 254 322 239 389 368 502 356 372 288 240 305 428 311 175 434 447 404 404 386 350 197 389 361 389 389 338 338 463 184',
}).map(([k, v]) => [k, new Map(v.split(' ').map((n, i) => [ABC[i], Number(n)]))]));
/** Cuánto mide la letra de verdad dentro de ese tamaño: para los que se miden al revés (el cierre lo dibuja un navegador). */
const DE_VERDAD = { montserrat: 0.64, dmserif: 0.729, righteous: 0.805, poppins: 0.568 };
const TAM = 87, TAM_CAJA = 84, BORDE = 7, AIRE_CAJA = 22, DESDE = 300;
export const mide = (t, letra, tam = TAM) => { const a = ANCHOS[letra] || ANCHOS.poppins; return [...String(t)].reduce((n, c) => n + ((a.get(c) ?? 480) * tam) / 1000 + 1, 0); };
/** Los renglones, partidos igual que quien hace el video: hasta 16 letras. */
export function renglones(t, n = 16) {
  const l = []; let a = '';
  for (const w of String(t || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 60).split(' ')) if (`${a} ${w}`.trim().length > n && a) { l.push(a); a = w; } else a = `${a} ${w}`.trim();
  return a ? [...l, a] : l;
}
/** Dónde sube o baja el letrero para no tapar la cara: la misma cuenta que hace quien arma el video (margenTitulo). cara: [y0, y1] en pantalla */
function alturaDe(t, cara) {
  if (!cara) return DESDE;
  const h = cara[1] - cara[0], arriba = cara[0] - h * 0.35 - 50, abajo = cara[1] + h * 0.15 + 50, alto = Math.max(1, Math.ceil(t.length / 16)) * 105 + 20;
  if (DESDE + alto <= arriba || DESDE >= abajo) return DESDE;
  return arriba - 20 - alto >= 190 ? Math.round(arriba - 20 - alto) : abajo + 30 + alto <= 1300 ? Math.round(abajo + 30) : DESDE;
}

/* ---------------- Dónde queda todo ---------------- */
/**
 * La escena i tal como va a salir. → { foto: { url, x, y, w, h, llena }, principal: { x0, y0, x1, y1 } | null, fuera: qué fracción de lo principal se corta, cara: [y0, y1] | null,
 * letras: { x0, y0, x1, y1, lineas, tam, alto } | null } o null si ese estilo o esa foto no se saben calcular (o la escena no lleva foto)
 */
export function escena(p, i, m, clave = p.formato) {
  const e = p.escenas[i], f0 = m.fotos.find((x) => String(x.id) === String(e.foto)), f = comoSale(conEncuadre(f0, e), clave, i), grafico = porClave.get(clave)?.tipo === 'grafico';
  if (!(f?.ancho && f?.alto) || !(FOTO_GRANDE.includes(clave) || (grafico && i === conFotoDe(p, clave)))) return null;
  const llena = grafico || f.ancho / f.alto <= 0.75, k = llena ? Math.max(ANCHO / f.ancho, ALTO / f.alto) : Math.min(1020 / f.ancho, ALTO / f.alto), w = f.ancho * k, h = f.alto * k, foto = { url: f.url, x: (ANCHO - w) / 2, y: (ALTO - h) / 2, w, h, llena };
  // Lo principal se ubicó en la foto entera: se pasa a la parte que quedó.
  const c = f.corte ? { arriba: 0, abajo: 1, ...f.corte } : f.entera && f.url !== f.entera.url ? null : { izq: 0, der: 1, arriba: 0, abajo: 1 }, s = c && f.sujeto;
  const X = (v) => foto.x + ((v - c.izq) / (c.der - c.izq)) * w, Y = (v) => foto.y + ((v - c.arriba) / (c.abajo - c.arriba)) * h, caja = s ? { x0: X(s.izq), y0: Y(s.arriba), x1: X(s.der), y1: Y(s.abajo) } : null;
  const principal = caja ? { x0: Math.max(0, caja.x0), y0: Math.max(0, caja.y0), x1: Math.min(ANCHO, caja.x1), y1: Math.min(ALTO, caja.y1) } : null;
  const seCorta = caja ? 1 - Math.max(0, principal.x1 - principal.x0) / (caja.x1 - caja.x0) : f.corta ? 0.3 : 0, cara = f.cara ? [foto.y + f.cara.arriba * h, foto.y + f.cara.abajo * h] : null, t = String(e.pantalla || '').replace(/\*/g, '').trim();
  let letras = null;
  if (t && grafico) {
    const letra = porClave.get(clave).letra, [mas, factor] = { rustica: [1, 0.62], elegante: [1.12, 0.52], moderna: [0.94, 0.68] }[letra], larga = Math.max(...t.split(/\s+/).map((x) => x.length));
    const tam = Math.floor(Math.max(40, Math.min(168 * mas, 920 / (larga * factor), (920 * 4 * 0.86) / (t.length * factor)))), lineas = renglones(t, Math.max(1, Math.floor(920 / (tam * factor)))), alto = tam * 1.12;
    letras = { x0: 80, x1: Math.min(1000, 80 + Math.max(...lineas.map((l) => l.length * tam * factor))), y0: ALTO - 440 - lineas.length * alto, y1: ALTO - 440, lineas, tam, alto };
  } else if (t && !letrerosFuera(p, clave, m).includes(i)) {
    const letra = letraDe(p, clave), tam = p.caja ? TAM_CAJA : TAM, lineas = renglones(t), ancho = Math.max(...lineas.map((l) => mide(l, letra, tam))) + 2 * (p.caja ? AIRE_CAJA : BORDE), y0 = alturaDe(t, cara);
    letras = { x0: (ANCHO - ancho) / 2, x1: (ANCHO + ancho) / 2, y0: y0 + (p.caja ? -AIRE_CAJA : 6), y1: y0 + lineas.length * tam + (p.caja ? AIRE_CAJA : 0), lineas, tam, alto: tam };
  }
  return { foto, principal, fuera: Math.max(0, seCorta), cara, letras };
}
const comparten = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const area = (a) => Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
/** Lo que el cálculo ve mal en una publicación con ese estilo. peso: qué tanto se notaría. → [{ escena, que, peso }] */
export function problemas(p, m, clave = p.formato) {
  const out = [], pon = (escena_, que, peso) => out.push({ escena: escena_, que, peso }), grafico = porClave.get(clave)?.tipo === 'grafico', caras = porId(m.fotos);
  for (const [i, e] of p.escenas.entries()) {
    const v = escena(p, i, m, clave);
    if (!v) continue;
    if (!v.foto.llena) pon(i, 'la foto no llena la pantalla', 5);
    if (v.fuera > SE_PERMITE) pon(i, 'se corta lo principal de la foto', 6);
    if (grafico && tapa(clave, p, i, caras)) pon(i, 'las letras o el logo caen sobre una cara', 9);
    if (!grafico && e.pantalla && !v.letras) pon(i, 'sin letrero, para no tapar una cara', i === 0 ? 6 : 2);
    if (!v.letras) continue;
    if (v.letras.x1 - v.letras.x0 > 1040) pon(i, 'el letrero no cabe a lo ancho', 8);
    if (v.principal && comparten(v.letras, v.principal) / area(v.principal) > 0.35) pon(i, 'las letras tapan lo principal de la foto', 4);
  }
  // El cierre lo dibuja un navegador: letra de hasta 112 en 900 de ancho. Una palabra más larga se sale por las dos orillas.
  if (!grafico && FOTO_GRANDE.includes(clave)) { const letra = letraDe(p, clave), t = String(p.cta?.titulo || ''), tam = Math.max(96, Math.min(112, t.length <= 36 ? 112 : 92)); if (t.split(/\s+/).some((w) => mide(w, letra, tam / DE_VERDAD[letra]) - w.length > 1000)) pon('cta', 'el título del cierre no cabe a lo ancho', 7); }
  return out;
}
const peso = (l) => l.reduce((t, x) => t + x.peso, 0);

/* ---------------- Acomodarla ---------------- */
/** El estilo, la letra y el recuadro con menos problemas; entre iguales, el que ya tenía y después los que menos llevan las de al lado (junto). → { formato, letra?, caja?, peso } */
export function mejorAcomodo(p, m, { junto = [], sin = p.sin || [] } = {}) {
  const usos = (c) => junto.filter((x) => x === c).length, grafico = p.ruta === 'graficos';
  const claves = grafico ? GRAFICOS.filter((f) => (f.foto_en === null) === !p.detalle && !(f.foto_en === 1 && (!p.escenas[1] || p.escenas[1].cifra || p.escenas[1].items?.length))).map((f) => f.clave) : FOTO_GRANDE, libres = claves.filter((c) => !sin.includes(c)), l = [];
  for (const formato of libres.length ? libres : claves) for (const letra of grafico ? [undefined] : [...new Set([formato === p.formato ? letraDe(p, formato) : OTRAS_LETRAS[formato][0], ...OTRAS_LETRAS[formato]])]) for (const caja of grafico ? [false] : [false, true]) {
    const q = { ...p, formato, letra, caja }, igual = formato === p.formato && (grafico || letra === letraDe(p, p.formato)) && caja === Boolean(p.caja);
    l.push({ formato, ...(letra ? { letra } : {}), ...(caja ? { caja } : {}), peso: peso(problemas(q, m, formato)), extra: igual ? -1 : usos(formato) + (caja ? 1.5 : 0) + (formato === p.formato ? 0 : 0.5) });
  }
  return l.sort((a, b) => a.peso - b.peso || a.extra - b.extra)[0] || { formato: p.formato, peso: 0 };
}
const ponerAcomodo = (p, a) => { p.formato = a.formato; if (a.letra) p.letra = a.letra; else delete p.letra; if (a.caja) p.caja = true; else delete p.caja; };
/** Cómo va: si no cambió nada de esto, no se vuelve a mirar. */
export const forma = (p) => JSON.stringify([p.formato, p.letra || '', p.caja ? 1 : 0, p.escenas.map((e) => [String(e.foto), e.encuadre?.url || '', e.pantalla])]);

/** Con el estilo ya escogido, lo que se arregla en la foto: otro encuadre u otra foto que muestre lo mismo. Cambia p. → [qué se hizo] */
async function arreglarFotos(p, m, { recortar, guardar, log }) {
  const hizo = [];
  for (const i of [...new Set(problemas(p, m).filter((x) => x.escena !== 'cta' && !/ancho/.test(x.que)).map((x) => x.escena))]) {
    const e = p.escenas[i], f = m.fotos.find((x) => String(x.id) === String(e.foto)), antes = peso(problemas(p, m)), con = (x) => { const q = structuredClone(p); Object.assign(q.escenas[i], x); if (x.foto) delete q.escenas[i].encuadre; return peso(problemas(q, m)); };
    let g = null;
    for (const cerca of [1, 0.88, 0.8]) {
      const v = f?.entera && !e.encuadre && ventana(f.entera, f.sujeto, { cerca });
      if (!v || con({ encuadre: { url: 'x', ...v } }) >= antes) continue;
      g = await recortar(f, v, { guardar }).catch((x) => { log(`encuadre de la foto ${f.id}: ${x.message}`); return null; });
      if (g) { e.encuadre = g; hizo.push(`escena ${i + 1}: otro encuadre de la foto ${f.id}`); }
      break;
    }
    if (g || p.ruta === 'graficos') continue;
    const otra = otraFoto(p, i, m, { cita: `${e.pantalla} ${e.voz}` });
    if (otra && con({ foto: String(otra.id) }) < antes) { hizo.push(`escena ${i + 1}: la foto ${e.foto} por la ${otra.id}, que muestra lo mismo`); e.foto = String(otra.id); delete e.encuadre; }
  }
  return hizo;
}

/* ---------------- La hoja y la mirada ---------------- */
const T = [324, 576], E = T[0] / ANCHO, HUECO = 12;
const xml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bajarFoto = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`foto ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
/** Todas las escenas con foto, una junto a otra, con sus letras donde van a quedar (con otra tipografía, del mismo ancho). → { jpg, escenas: [i] } o null si no hay nada que enseñar */
export async function componer(p, m, { bajar = bajarFoto } = {}) {
  const l = p.escenas.map((_, i) => ({ i, v: escena(p, i, m) })).filter((x) => x.v);
  if (!l.length) return null;
  const sharp = (await import('sharp')).default, W = l.length * T[0] + (l.length - 1) * HUECO;
  const cuadros = await Promise.all(l.map(async ({ v }, k) => {
    const foto = await bajar(v.foto.url), fondo = sharp(foto).rotate().resize(T[0], T[1], { fit: 'cover' });
    const dentro = v.foto.llena ? null : await sharp(foto).rotate().resize(Math.round(v.foto.w * E), Math.round(v.foto.h * E), { fit: 'fill' }).toBuffer();
    const letra = v.letras?.lineas.map((t, j) => { const cx = ((v.letras.x0 + v.letras.x1) / 2) * E, tam = Math.min(v.letras.tam * 0.72, (v.letras.x1 - v.letras.x0) / Math.max(...v.letras.lineas.map((x) => x.length)) / 0.66) * E; return `<text x="${cx.toFixed(1)}" y="${((v.letras.y0 + (j + 0.78) * v.letras.alto) * E).toFixed(1)}" font-size="${tam.toFixed(1)}" text-anchor="middle">${xml(t)}</text>`; }).join('') || '';
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${T[0]}" height="${T[1]}"><g font-family="DejaVu Sans, sans-serif" font-weight="800" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${letra}</g></svg>`);
    const base = await (dentro ? fondo.blur(14) : fondo).toBuffer();
    return { input: await sharp(base).composite([...(dentro ? [{ input: dentro, left: Math.round(v.foto.x * E), top: Math.round(v.foto.y * E) }] : []), { input: svg, left: 0, top: 0 }]).jpeg({ quality: 82 }).toBuffer(), left: k * (T[0] + HUECO), top: 0 };
  }));
  return { jpg: await sharp({ create: { width: W, height: T[1], channels: 3, background: '#ffffff' } }).composite(cuadros).jpeg({ quality: 82 }).toBuffer(), escenas: l.map((x) => x.i) };
}
const MIRA = `Ves en una sola imagen los cuadros de un video que todavía no se hace. Van de izquierda a derecha. Cada uno es una foto con sus letras donde van a quedar; el tipo de letra no es el definitivo. Di de cada cuadro:
- nombra: el platillo, bebida, producto o servicio concreto que nombran sus letras o su voz, copiado tal cual; vacío si no nombra ninguno (una pregunta, una invitación, una broma, un horario, un ingrediente o un lugar no cuentan).
- se_ve: false solo si nombra algo y la foto enseña claramente otra cosa. Si nombra quedó vacío o dudas, true.
- cortado: true solo si lo principal de la foto quedó tan partido por la orilla que no se entiende qué es.
- tapado: true solo si las letras caen sobre la cara de alguien o esconden casi todo lo principal de la foto.`;
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
/** Una sola mirada a la hoja. Que la foto no enseñe lo que se nombra cuenta solo si de verdad está escrito y su descripción tampoco lo dice. → [{ escena, que: 'no_se_ve' | 'cortado' | 'tapado', nombra }] */
export async function mirarHoja(hoja, p, m, { pedir = pedirJSON } = {}) {
  const r = await pedir({ system: MIRA, max_tokens: 500, timeoutMs: 60000, schema: { type: 'object', required: ['cuadros'], properties: { cuadros: { type: 'array', items: { type: 'object', required: ['numero', 'nombra', 'se_ve', 'cortado', 'tapado'], properties: { numero: { type: 'number' }, nombra: { type: 'string' }, se_ve: { type: 'boolean' }, cortado: { type: 'boolean' }, tapado: { type: 'boolean' } } } } } },
    contenido: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: hoja.jpg.toString('base64') } }, { type: 'text', text: `Negocio: ${m.nombre} (${m.giro})${m.vegano ? '. Es vegano: lo que parece carne o queso es vegetal' : ''}.\n${hoja.escenas.map((i, k) => `Cuadro ${k + 1}. Letras: ${String(p.escenas[i].pantalla).replace(/\*/g, '')}. Voz: ${p.escenas[i].voz}`).join('\n')}` }] });
  const no = (x) => x === false || x === 'false', si = (x) => x === true || x === 'true';
  return listaDe(r?.data, 'cuadros').flatMap((c) => {
    const i = hoja.escenas[Number(c.numero) - 1], e = p.escenas[i];
    if (!e) return [];
    const f = m.fotos.find((x) => String(x.id) === String(e.foto)), n = plano(c.nombra), escrito = n && ` ${plano(`${e.pantalla} ${e.voz}`)} `.includes(` ${n} `);
    return [...(no(c.se_ve) && escrito && !muestra(f, c.nombra) && p.ruta !== 'graficos' ? [{ escena: i, que: 'no_se_ve', nombra: String(c.nombra).trim() }] : []), ...(si(c.cortado) ? [{ escena: i, que: 'cortado', nombra: '' }] : []), ...(si(c.tapado) ? [{ escena: i, que: 'tapado', nombra: '' }] : [])];
  });
}

/**
 * Antes de pedir el video. Cambia p (estilo, letra, encuadre o foto) si hace falta. → { hizo: [..], falla } ; falla: { escena, nombra, detalle } si una escena nombra algo que ninguna foto enseña: su frase
 * se corrige antes de gastar en el video. junto: los estilos de las que salen antes y después.
 */
export async function previa(p, m, { pedir = pedirJSON, recortar = null, guardar = null, bajar, junto = [], log = () => {}, como = modo() } = {}) {
  if (como === 'no' || p.vista?.de === forma(p) || !p.formato || !(p.ruta || p.primera)) return { hizo: [], falla: null };
  const hizo = [];
  try {
    recortar ||= (await import('./recorte.js')).recortarEn;
    const habia = problemas(p, m), acomodar = (o = {}) => { const a = mejorAcomodo(p, m, { junto, ...o }); if (a.formato !== p.formato || (a.letra && a.letra !== letraDe(p, p.formato)) || Boolean(a.caja) !== Boolean(p.caja)) { hizo.push(`estilo ${p.formato} por ${a.formato}${a.letra ? `, letra ${a.letra}` : ''}${a.caja ? ', con recuadro' : ''}`); ponerAcomodo(p, a); } };
    if (habia.length) { acomodar(); hizo.push(...await arreglarFotos(p, m, { recortar, guardar, log })); }
    let ve = [];
    if (como !== 'sin_ia') { const hoja = await componer(p, m, bajar ? { bajar } : {}); if (hoja) ve = await mirarHoja(hoja, p, m, { pedir }); }
    for (const x of ve) {
      const e = p.escenas[x.escena], otra = p.ruta === 'graficos' ? null : otraFoto(p, x.escena, m, x.nombra ? { nombra: x.nombra } : { cita: `${e.pantalla} ${e.voz}` });
      if (x.que === 'tapado') { acomodar({ sin: [...(p.sin || []), p.formato] }); continue; }
      if (otra) { hizo.push(`escena ${x.escena + 1}: la foto ${e.foto} por la ${otra.id}${x.nombra ? `, donde sí se ve ${x.nombra}` : ''}`); e.no_va = [...(e.no_va || []), String(e.foto)]; e.foto = String(otra.id); delete e.encuadre; } else if (x.que === 'no_se_ve') return { hizo, falla: { escena: x.escena, nombra: x.nombra, detalle: `la escena ${x.escena + 1} nombra "${x.nombra}" y su foto enseña otra cosa` } };
    }
    const quedan = problemas(p, m).map((x) => `${x.escena === 'cta' ? 'cierre' : `escena ${x.escena + 1}`}: ${x.que}`);
    p.vista = { de: forma(p), ...(quedan.length ? { quedan } : {}) };
    if (habia.length || hizo.length) log(`${p.n} imagen fija: ${habia.map((x) => `${x.escena === 'cta' ? 'cierre' : `escena ${x.escena + 1}`} ${x.que}`).join('; ') || 'el cálculo la vio bien'}${hizo.length ? ` → ${hizo.join('; ')}` : ''}${quedan.length ? ` | sigue: ${quedan.join('; ')}` : ''}`);
  } catch (x) { log(`${p.n} imagen fija: ${x.message}; el video se pide como estaba`); }
  return { hizo, falla: null };
}
