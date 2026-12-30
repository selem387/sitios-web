// Materiales del cliente → listos para diseño: clasificación con visión, recorte de capturas de pantalla,
// extracción del logo, del menú (con precios) y de fotos de producto, colores del logo y lista de faltantes.
// Lo usan las opciones de diseño (B5/B6) y el generador. El análisis se guarda en assets.analisis.
import { piezas2d, cajaPrincipal } from './logo_piezas.js';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import * as db from '../entrevista/db.js';
import { oklch } from './tipo_color.js';
import { tipoColocado } from './fotos_por_seccion.js';
import { instrucciones } from './reglas_activas.js';
import { anotarIA } from '../medidor.js';
import { esBelleza } from './giros/belleza.js';

const DIR = path.join(config.dataDir, 'chat'); // se sirve en /chat/archivos/
const urlPublica = (nombre) => `${config.publicUrl}/chat/archivos/${nombre}`;
const MIN_HERO = 900;   // ancho mínimo para foto de portada
const MIN_FOTO = 420;   // ancho mínimo para galería
const MIN_LOGO = 160;

export const VERSION = 5;
const PROMPT = (negocio, reglas = instrucciones('nombres')) => `Analiza esta imagen que el dueño de "${negocio || 'un negocio'}" mandó para su página web. Responde SOLO con JSON:
{
 "tipo": "logo" | "foto_trabajo" | "foto_producto" | "foto_local" | "foto_equipo" | "foto_fundador" | "captura_resena" | "menu" | "catalogo" | "promocion" | "flyer" | "documento" | "otro",
   // foto_trabajo = muestra de su trabajo/servicio ya hecho (sesión de fotos, corte de pelo, obra, tratamiento, evento, platillo servido con gente, antes/después, propiedad)
   // promocion = anuncio de una promoción, oferta, descuento, combo, paquete especial o evento (2x1, "martes de…", "-20%", precio especial con fecha), aunque traiga fotos de producto; un menú o lista de precios completa NO es promoción
   // foto_producto = un objeto que vende (bebida, platillo, artículo) SIN personas como tema principal
   // foto_fundador = el dueño o la dueña; foto_equipo = su equipo; captura_resena = captura de una reseña, comentario o agradecimiento de un cliente
   // catalogo = lista de paquetes, servicios o precios que NO es menú de comida
 "es_captura_pantalla": boolean,           // captura de celular/computadora (barras de estado, navegador, botones de app)
 "contenido": {"x":0,"y":0,"w":1,"h":1},    // caja del contenido útil SIN barras del sistema/navegador/app ni márgenes vacíos, en fracciones 0-1 de ancho y alto
 "logo": {"x":..,"y":..,"w":..,"h":..} | null, // caja ajustada SOLO del logotipo DE ESTE NEGOCIO (símbolo + nombre "${negocio || ''}"); null si no aparece. Fotos de perfil, avatares o logos de otras personas o empresas NO cuentan
 "personas": boolean,                      // hay personas como tema de la imagen
 "productos": [{"nombre":"", "x":..,"y":..,"w":..,"h":..}], // SOLO en menús/flyers: fotos de producto individuales (máx 6). Producto COMPLETO a lo ancho con margen; en vasos solo se corta por abajo. Nombre como aparece en el menú
 "menu": [{"seccion":"", "items":[{"nombre":"", "descripcion":"", "precio":""}]}] | null, // si es menú, catálogo o lista de precios: transcribe TODO tal cual, precios con $
 "resena": {"nombre":"", "texto":""} | null, // si es captura de reseña: quién la escribió y el texto tal cual
 "colores": ["#RRGGBB"],                    // 3-5 colores dominantes del diseño de la marca
 "calidad": "buena" | "regular" | "mala",
 "nombre": "",                              // si es foto de producto o trabajo: cómo lo llamaría un cliente, 2 a 5 palabras (p. ej. "Blusa bordada de flores")
 "descripcion": ""                          // una frase en español
}${reglas ? `${reglas}\nEstas reglas son para "nombre".` : ''}`;
/** Lo que se le pide a la IA al leer una foto nueva (lo usa la prueba de reglas, con y sin la regla). */
export const promptFoto = PROMPT;

async function visionJSON(buf, mime, negocio, prompt = PROMPT(negocio)) {
  const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.generadorModel || config.anthropicModel, max_tokens: 4000,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data: buf.toString('base64') } },
        { type: 'text', text: prompt },
      ] }],
    }),
    signal: AbortSignal.timeout(120000),
  });
  const j = await res.json();
  anotarIA(j, config.anthropicModel);
  if (!res.ok) throw new Error(`Claude visión: ${j?.error?.message || res.status}`);
  const t = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const i = t.indexOf('{'), k = t.lastIndexOf('}');
  return JSON.parse(t.slice(i, k + 1));
}

/**
 * Nombre corto de cada foto de producto/trabajo (10-nov-2026): lo usa "+ info" para pedir informes por WhatsApp
 * llamando al producto por su nombre. Las fotos analizadas antes de existir el campo se nombran en una sola llamada de
 * texto (con los nombres de productos del cliente como referencia) y se guarda en el análisis para no repetirlo.
 */
/** Artículo de respaldo por la primera palabra (si la IA no lo dio). */
export function articuloDe(nombre = '') {
  const w = String(nombre).trim().split(/\s+/)[0].toLowerCase();
  if (/^(miel|sal|piel|flor|leche|carne|crema|mano)$/.test(w)) return 'la';
  if (/as$/.test(w)) return 'las';
  if (/(os|es)$/.test(w)) return 'los';
  if (/(a|ión|dad|tud)$/.test(w) && !/^(día|mapa|sofá|problema|tema|sistema|programa)$/.test(w)) return 'la';
  return 'el';
}
async function nombrarFotos(analisis, brief = {}) {
  const faltan = analisis.filter(({ r }) => (!r.nombre || !r.articulo) && r.descripcion && /^foto/.test(r.tipo || ''));
  if (!faltan.length) return;
  const productos = (brief.oferta?.items || []).map((x) => x?.nombre).filter(Boolean).slice(0, 30);
  const lista = faltan.map(({ r }, i) => `${i + 1}. ${r.descripcion}`).join('\n');
  const res = await fetch(`${config.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': config.anthropicApiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.anthropicModel, max_tokens: 1500,
      messages: [{ role: 'user', content: `Da a cada foto un nombre corto de producto (2 a 5 palabras, en español, como lo pediría un cliente; sin "modelo", "mujer" ni "foto"). El nombre SIEMPRE empieza con el tipo de producto o servicio (p. ej. "Blusa blanca con flores", "Vestido bordado de venado", "Hamaca de algodón"), nunca con un color o adjetivo suelto. Cada nombre debe distinguir esa foto de las demás de la lista (color, detalle del bordado, tela, figura): no repitas el mismo nombre en dos fotos. Si coincide con uno de estos productos del negocio, usa ese término: ${productos.join(', ') || '(sin lista)'}.\n\nFotos:\n${lista}\n\nPara cada nombre da también su artículo definido en español ("el", "la", "los" o "las") según el género y número del producto. Responde solo JSON: {"nombres":["...", ...], "articulos":["la", ...]} en el mismo orden.${instrucciones('nombres')}` }],
    }),
    signal: AbortSignal.timeout(60000),
  });
  const j = await res.json();
  anotarIA(j, config.anthropicModel);
  if (!res.ok) throw new Error(j?.error?.message || res.status);
  const t = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const resp = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
  const nombres = resp.nombres || [], articulos = resp.articulos || [];
  for (let i = 0; i < faltan.length; i++) {
    let n = String(nombres[i] || '').trim().slice(0, 60);
    // Respaldo: un nombre que empieza con color o adjetivo ("blanca con flores") se completa con el producto de la descripción.
    if (/^(blanc|negr|roj|azul|verd|amarill|morad|rosa|gris|caf|dorad|plat|grande|pequeñ|chic|bonit|nuev|tradicional|artesanal|bordad)/i.test(n)) {
      const prod = (faltan[i].r.descripcion.match(/\b(blusa|vestido|guayabera|hamaca|huipil|terno|falda|camisa|bolsa|sombrero|miel|rebozo|pantal[oó]n|filipina|jarr[oó]n|plato|collar|aretes?)\b/i) || [])[1];
      if (prod) n = `${prod} ${n.toLowerCase()}`;
    }
    n = n.charAt(0).toUpperCase() + n.slice(1);
    if (!n) continue;
    const art = /^(el|la|los|las)$/i.test(String(articulos[i] || '').trim()) ? String(articulos[i]).trim().toLowerCase() : articuloDe(n);
    faltan[i].r.nombre = n; faltan[i].r.articulo = art;
    await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('nombre', $2::text, 'articulo', $3::text) WHERE id=$1`, [faltan[i].a.id, n, art]).catch(() => {});
  }
}

const ES_DE_RENDER = /^https?:\/\/[^\s"'<>]*\/files\/[\w.-]+\.png$/i;
/** Copia a /data/chat un PNG que vive en el servicio render y devuelve {url, ancho, alto} permanentes. */
export async function rehospedar(sf) {
  if (!sf?.url || !ES_DE_RENDER.test(sf.url) || sf.url.startsWith(config.publicUrl)) return sf;
  const nombre = sf.url.split('/').pop();
  const interna = config.renderUrl ? `${config.renderUrl}/files/${nombre}` : sf.url;
  let r = await fetch(interna, { signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok) r = await fetch(sf.url, { signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok) return null;
  const g = await guardar(sharp(Buffer.from(await r.arrayBuffer())), 'sinfondo', 'png');
  return { ...sf, ...g };
}

/** Colores dominantes de una imagen por URL (logo del cliente). */
export async function coloresDeUrl(url) { return coloresDe(await descargar(url)); }

async function descargar(url) {
  // Archivos del chat: leer del disco (evita ida y vuelta por internet).
  const m = url.match(/\/chat\/archivos\/([\w-]+\.[a-z0-9]+)$/);
  if (m && url.startsWith(config.publicUrl)) return fs.readFile(path.join(DIR, m[1]));
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`descarga ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

const caja = (b, W, H, margen = 0) => {
  if (!b || !(b.w > 0) || !(b.h > 0)) return null;
  const x = Math.max(0, Math.floor((b.x - margen) * W)), y = Math.max(0, Math.floor((b.y - margen) * H));
  const w = Math.min(W - x, Math.ceil((b.w + 2 * margen) * W)), h = Math.min(H - y, Math.ceil((b.h + 2 * margen) * H));
  return w > 10 && h > 10 ? { left: x, top: y, width: w, height: h } : null;
};

export async function guardarImagen(img, prefijo, formato = 'jpg') { return guardar(img, prefijo, formato); }
async function guardar(img, prefijo, formato = 'jpg') {
  await fs.mkdir(DIR, { recursive: true });
  const nombre = `${prefijo}-${crypto.randomBytes(9).toString('base64url').replace(/_/g, '-')}.${formato}`;
  const out = formato === 'png' ? img.png() : img.jpeg({ quality: 86, mozjpeg: true });
  const info = await out.toFile(path.join(DIR, nombre));
  return { url: urlPublica(nombre), ancho: info.width, alto: info.height };
}

/** Logo: el fondo se vuelve transparente y se recorta al contenido.
 * 10-nov-2026 (caso El Rincón del Mayab: logo sobre negro con un filo de otro color en la esquina): el color de fondo es
 * el más común del borde (no solo el pixel de la esquina) y se borra solo lo conectado al borde (relleno por inundación),
 * así no se agujerean letras o detalles del mismo color dentro del logo. */
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** ¿Sin color? (menos del 2 % de los píxeles visibles con tono). */
export function esMonocromo(data) {
  let n = 0, color = 0;
  for (let k = 0; k < data.length; k += 4) {
    if (data[k + 3] < 128) continue;
    n++; if (Math.max(data[k], data[k + 1], data[k + 2]) - Math.min(data[k], data[k + 1], data[k + 2]) > 40) color++;
  }
  return n > 0 && color / n < 0.02;
}
/** Silueta por brillo respecto al fondo: tinta del tono contrario al fondo, opacidad según su distancia al fondo. */
export function siluetaPorBrillo(data, W, H, Lbg) {
  const claro = Lbg < 128, rango = claro ? 255 - Lbg : Lbg, tinta = claro ? 255 : 0;
  for (let k = 0; k < data.length; k += 4) {
    const d = Math.abs(lum(data[k], data[k + 1], data[k + 2]) - Lbg);
    const a = Math.max(0, Math.min(1, (d - 0.06 * rango) / (0.8 * rango)));
    data[k] = data[k + 1] = data[k + 2] = tinta;
    data[k + 3] = Math.round(data[k + 3] * a);
  }
  return sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim().png().toBuffer();
}

// huecos (3-dic-2026, caso Tacuara: "quita el blanco del círculo interior de la a"): además del fondo conectado al borde,
// se vuelven transparentes los huecos cerrados del color del fondo (el interior de la a, la o, etc.). Solo cuando el
// cliente lo pide: por omisión se respetan, porque a veces son detalles del dibujo.
export async function fondoTransparente(buf, { huecos = false } = {}) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const cuenta = new Map(); let mejor = null;
  const borde = [];
  for (let x = 0; x < W; x++) borde.push([x, 0], [x, H - 1]);
  for (let y = 0; y < H; y++) borde.push([0, y], [W - 1, y]);
  for (const [x, y] of borde) {
    const k = (y * W + x) * 4; if (data[k + 3] < 20) continue;
    const q = `${data[k] >> 4},${data[k + 1] >> 4},${data[k + 2] >> 4}`;
    const n = (cuenta.get(q) || 0) + 1; cuenta.set(q, n);
    if (!mejor || n > mejor.n) mejor = { n, k };
  }
  if (!mejor || mejor.n < borde.length * 0.3) return sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim().png().toBuffer();
  const [r0, g0, b0] = [data[mejor.k], data[mejor.k + 1], data[mejor.k + 2]];
  // Logo en blanco y negro (tinta clara sobre fondo oscuro o al revés): la tinta se separa por su brillo. Queda una
  // silueta limpia del tono de la tinta (blanca o negra) con transparencia suave, sin contornos ni huecos cerrados de
  // las letras. Después el sitio la tiñe o invierte según el fondo de la página (14-nov-2026, caso Blanca Banderas).
  if (esMonocromo(data)) return siluetaPorBrillo(data, W, H, lum(r0, g0, b0));
  const dist = (k) => Math.abs(data[k] - r0) + Math.abs(data[k + 1] - g0) + Math.abs(data[k + 2] - b0);
  // 14-nov-2026 (caso Blanca Banderas): los píxeles del borde del dibujo mezclan tinta y fondo; antes solo bajaba su
  // opacidad y conservaban el color del fondo, y quedaba un contorno blanco alrededor de cada letra. Ahora se separa el
  // color del fondo ("color a transparencia"): esos píxeles quedan con el color de la tinta y la opacidad que les toca.
  const bg = [r0, g0, b0];
  const alfaDe = (k) => { let a = 0; for (let c = 0; c < 3; c++) { const v = data[k + c], f = bg[c]; a = Math.max(a, v > f ? (v - f) / (255 - f || 1) : (f - v) / (f || 1)); } return Math.min(1, a); };
  const limpia = (k) => {
    const a = alfaDe(k);
    if (a < 0.04) { data[k + 3] = 0; return; }
    for (let c = 0; c < 3; c++) data[k + c] = Math.max(0, Math.min(255, Math.round((data[k + c] - bg[c] * (1 - a)) / a)));
    data[k + 3] = Math.min(data[k + 3], Math.round(255 * a));
  };
  const visto = new Uint8Array(W * H), pila = [];
  for (const [x, y] of borde) { const i = y * W + x; if (!visto[i] && dist(i * 4) < 60) { visto[i] = 1; pila.push(i); } }
  if (huecos) for (let i = 0; i < W * H; i++) if (!visto[i] && data[i * 4 + 3] > 0 && dist(i * 4) < 28) { visto[i] = 1; pila.push(i); }
  const orilla = [];
  while (pila.length) {
    const i = pila.pop(), k = i * 4, d = dist(k);
    if (d >= 28) { orilla.push(i); continue; } // borde del dibujo: no se sigue inundando hacia adentro
    data[k + 3] = 0;
    const x = i % W, y = (i / W) | 0;
    for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (n >= 0 && !visto[n] && dist(n * 4) < 60) { visto[n] = 1; pila.push(n); }
    }
  }
  // La orilla y dos píxeles hacia adentro (el suavizado de un JPEG ocupa 2-3 px) se limpian del color del fondo.
  // Solo píxeles más claros/parecidos al fondo que la tinta: la tinta ya opaca queda igual (alfa 1).
  let frente = orilla;
  for (let paso = 0; paso < 3 && frente.length; paso++) {
    const sig = [];
    for (const i of frente) {
      limpia(i * 4);
      const x = i % W, y = (i / W) | 0;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
        if (n >= 0 && !visto[n] && data[n * 4 + 3] > 0) { visto[n] = 1; sig.push(n); }
      }
    }
    frente = sig;
  }
  return sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim().png().toBuffer();
}

/** Colores dominantes por cuantización simple (sin fondo blanco/negro puro). */
/**
 * Colores del logo, del que más ocupa al que menos (hasta 6).
 * 3-dic-2026 (caso Tacuara: letras verdes grandes y hojas chicas azul, rojo y amarillo): antes se reducía a 48 px, se
 * quitaba la transparencia (los píxeles transparentes salían negros) y se tomaban los 4 cubos con más píxeles, así que
 * salían 4 tonos del mismo verde (bordes suavizados) y se perdían los colores chicos. Ahora:
 * - se ignoran los píxeles transparentes y el color de fondo (el más común del borde);
 * - los píxeles con color se agrupan por tono (familias de 15°) y cada familia que ocupe al menos 0.8 % del logo cuenta,
 *   aunque sea chica; los grises/negros/blancos que no son el fondo cuentan si ocupan al menos 8 % (los bordes suavizados entre color y fondo dan grises claros que no son del logo);
 * - el color de cada familia es el valor EXACTO de píxel más repetido dentro de ella (no un promedio), así sale el hex
 *   real del logo y los bordes suavizados no lo deslavan.
 */
export async function coloresDe(buf) {
  const { data, info } = await sharp(buf).resize(400, 400, { fit: 'inside', withoutEnlargement: true, kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const px = (x, y) => (y * W + x) * 4;
  // Fondo: el color más común del borde entre los píxeles opacos (null si el borde es transparente).
  const borde = new Map();
  const nota = (k) => { if (data[k + 3] < 200) return; const q = `${data[k] >> 4},${data[k + 1] >> 4},${data[k + 2] >> 4}`; const c = borde.get(q) || { n: 0, r: data[k], g: data[k + 1], b: data[k + 2] }; c.n++; borde.set(q, c); };
  for (let x = 0; x < W; x++) { nota(px(x, 0)); nota(px(x, H - 1)); }
  for (let y = 0; y < H; y++) { nota(px(0, y)); nota(px(W - 1, y)); }
  const fb = [...borde.values()].sort((a, b) => b.n - a.n)[0];
  const fondo = fb && fb.n >= (2 * (W + H)) * 0.25 ? [fb.r, fb.g, fb.b] : null;
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const fam = new Map(); // tono (o gris por luminosidad) → { n, finos: Map }
  let total = 0;
  for (let k = 0; k < data.length; k += 4) {
    if (data[k + 3] < 200) continue;
    const [r, g, b] = [data[k], data[k + 1], data[k + 2]];
    if (fondo && Math.abs(r - fondo[0]) + Math.abs(g - fondo[1]) + Math.abs(b - fondo[2]) < 60) continue;
    total++;
    const o = oklch(hex(r, g, b));
    const clave = o.c >= 0.06 ? `t${Math.floor(o.h / 15)}` : `g${Math.floor(o.l * 5)}`;
    const f = fam.get(clave) || { n: 0, cromatico: o.c >= 0.06, finos: new Map() };
    f.n++;
    const q = `${r >> 4},${g >> 4},${b >> 4}`;
    const fi = f.finos.get(q) || { n: 0, c: 0, exactos: new Map() };
    fi.n++; fi.c += o.c; const ex = (r << 16) | (g << 8) | b; fi.exactos.set(ex, (fi.exactos.get(ex) || 0) + 1); f.finos.set(q, fi);
    fam.set(clave, f);
  }
  if (!total) return [];
  // Familias de tono vecinas (p. ej. 120° y 135°) son el mismo color: se juntan con la que tiene más píxeles.
  const tonos = [...fam.entries()].filter(([k]) => k[0] === 't').sort((a, b) => b[1].n - a[1].n);
  const usadas = new Set();
  const grupos = [];
  for (const [k, f] of tonos) {
    if (usadas.has(k)) continue;
    const i = Number(k.slice(1)), g = { n: 0, cromatico: true, finos: new Map() };
    for (const d of [-1, 0, 1]) {
      const kk = `t${(i + d + 24) % 24}`; const ff = fam.get(kk);
      if (!ff || usadas.has(kk)) continue;
      usadas.add(kk); g.n += ff.n; for (const [q, v] of ff.finos) g.finos.set(q, v);
    }
    grupos.push(g);
  }
  for (const [k, f] of fam) if (k[0] === 'g') grupos.push(f);
  const rep = (g) => {
    // El tono más repetido, prefiriendo el más saturado entre los que casi empatan (los bordes son más deslavados).
    const fs = [...g.finos.values()].sort((a, b) => b.n - a.n);
    const top = fs.filter((x) => x.n >= fs[0].n * 0.6).sort((a, b) => b.c / b.n - a.c / a.n)[0];
    // Valor exacto de píxel más repetido (no un promedio): la paleta "Colores de tu logo" lleva los colores exactos del
    // logo (3-dic-2026). El reescalado es "nearest" para no inventar colores intermedios.
    const ex = [...top.exactos.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return hex((ex >> 16) & 255, (ex >> 8) & 255, ex & 255);
  };
  return grupos
    .filter((g) => g.n / total >= (g.cromatico ? 0.008 : 0.08))
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
    .map(rep);
}

/** Huella visual (dHash 16x16 = 256 bits). Dos fotos con < 32% de bits distintos son la misma foto (aunque cambie tamaño o recorte). */
async function huella(buf) {
  const { data } = await sharp(buf).rotate().greyscale().resize(17, 16, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  let bits = '';
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) bits += data[r * 17 + c] > data[r * 17 + c + 1] ? '1' : '0';
  // Color 3x3 y grises 16x16 (10-nov-2026): el dHash solo juntaba como "la misma foto" guayaberas distintas con la misma
  // pose y fondo (El Rincón del Mayab: de 9 fotos quedaban 3). Ahora una copia también debe coincidir en color y en detalle.
  const { data: rgb } = await sharp(buf).rotate().removeAlpha().resize(3, 3, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const { data: gris } = await sharp(buf).rotate().greyscale().resize(16, 16, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  const hex = (d) => [...d].map((v) => v.toString(16).padStart(2, '0')).join('');
  return `${bits}|${hex(rgb)}|${hex(gris)}|o`; // 'o': calculada sobre el original
}
const bytes = (h) => { const v = []; for (let i = 0; i < h.length; i += 2) v.push(parseInt(h.slice(i, i + 2), 16)); return v; };
const MISMO_COLOR = 25; // diferencia máxima por celda de color (0-255): arriba de esto ya son fotos distintas
const MISMO_DETALLE = 6; // diferencia media en grises 16x16: una copia real (aunque cambie tamaño) da ~0-2
export const distanciaHuella = (a, b) => {
  if (!a || !b) return 1;
  const [ba, ca, ga] = String(a).split('|'), [bb, cb, gb] = String(b).split('|');
  if (ba.length !== bb.length) return 1;
  if (ca && cb && ca.length === cb.length) {
    const x = bytes(ca), y = bytes(cb);
    for (let k = 0; k < x.length; k += 3) if ((Math.abs(x[k] - y[k]) + Math.abs(x[k + 1] - y[k + 1]) + Math.abs(x[k + 2] - y[k + 2])) / 3 > MISMO_COLOR) return 1;
  }
  if (ga && gb && ga.length === gb.length) {
    const x = bytes(ga), y = bytes(gb);
    let m = 0; for (let k = 0; k < x.length; k++) m += Math.abs(x[k] - y[k]);
    if (m / x.length > MISMO_DETALLE) return 1;
  }
  let d = 0; for (let i = 0; i < ba.length; i++) if (ba[i] !== bb[i]) d++;
  return d / ba.length;
};
const MISMA_FOTO = 0.32;
export const mismaFoto = (a, b) => distanciaHuella(a, b) < MISMA_FOTO;
/** Foto de comida servida: se usa entera, sin quitarle el fondo (12-nov-2026). En restaurantes y cafeterías toda foto de
 * producto es un platillo servido salvo que su nombre diga que es una bebida o algo envasado (vaso, botella, frasco…);
 * en los demás giros, solo si la descripción habla de plato, molcajete, tazón, etc. */
const BEBIDA_O_ENVASE = /\b(caf[eé]s?|frapp[eé]s?|lattes?|capuchinos?|cappuccinos?|espressos?|americanos?|mocas?|mochas?|chai|matcha|t[eé]|tisanas?|smoothies?|malteadas?|licuados?|jugos?|aguas?|refrescos?|sodas?|limonadas?|naranjadas?|cervezas?|micheladas?|bebidas?|vasos?|botellas?|frascos?|latas?|cajas?|bolsas?|paquetes?|empaques?)\b/i;
const PLATO = /\b(platos?|platillos?|platones?|molcajetes?|cazuelas?|sart[eé]n(es)?|taz[oó]n(es)?|bowls?|charolas?|guarnici[oó]n|servid[oa]s?)\b/i;
export const esPlatilloServido = (r, arquetipo = '') => {
  if (r?.tipo !== 'foto_producto') return false;
  if (arquetipo === 'restaurante') return !BEBIDA_O_ENVASE.test(String(r.nombre || r.descripcion || ''));
  return PLATO.test(String(r.descripcion || ''));
};
/** Dos archivos del mismo logotipo (uno bajado de sus redes, recomprimido, y el original): basta la forma; el color y el
 * detalle fino cambian con la compresión y el tamaño, así que no se exigen como en las fotos. */
export const mismoLogo = (a, b) => {
  const fa = String(a || '').split('|')[0], fb = String(b || '').split('|')[0];
  if (!fa || fa.length !== fb.length) return false;
  let d = 0; for (let i = 0; i < fa.length; i++) if (fa[i] !== fb[i]) d++;
  return d / fa.length < 0.2;
};

/** Tono del logo (pixeles visibles): claro/oscuro y si es de un solo color. Decide si necesita placa o inversión. */
async function tonoLogo(buf) {
  const { data } = await sharp(buf).ensureAlpha().resize(96, 96, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
  let n = 0, L = 0, S = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    n++; L += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; S += mx ? (mx - mn) / mx : 0;
  }
  if (!n) return { tono: 'oscuro', mono: true, opaco: 0 };
  return { tono: L / n > 0.6 ? 'claro' : 'oscuro', mono: S / n < 0.15, opaco: n };
}

/** ¿Pide quitar el blanco/fondo de adentro de las letras del logo? (3-dic-2026, caso Tacuara) */
export const pideLogoSinHuecos = (texto = '') => {
  const t = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // "quítale", "sácale"
  return /logo/i.test(t) && /blanc|fondo|relleno|hueco|interior|adentro|dentro|circulo|transparen/i.test(t) && /quit|elimin|borr|sin\s|transparen|saca/i.test(t);
};
/** Cada cosa que dice el mensaje, por separado ("quita el blanco del logo y pon mi teléfono" son dos). */
const UNE = /\s+(?:y|e|adem[aá]s|tambi[eé]n|pero|luego)\s+/i;
const cosas = (texto = '') => String(texto).split(new RegExp(`\\n|[.;!?]\\s+|,\\s*|${UNE.source}`, 'i')).map((x) => x.trim()).filter(Boolean);
/** Pide quitarle el blanco al logo: {pide, solo} (solo: no pide nada más). El blanco de otra parte no cuenta. */
export function pedidoDelLogo(texto = '') {
  const l = cosas(texto), suyas = l.filter(pideLogoSinHuecos), junto = !UNE.test(texto);
  if (suyas.length) return { pide: true, solo: junto && l.filter((x) => !suyas.includes(x)).every((x) => /^(por favor|porfa|porfis|gracias|hola|oye|ari|buenas( tardes| noches)?|buenos d[ií]as)$/i.test(x)) };
  // Dicho en dos frases ("al logo, quítale lo blanco"): solo si no une dos pedidos ni habla de otra parte.
  return { pide: junto && l.length > 1 && l.length <= 3 && pideLogoSinHuecos(texto) && !/portada|secci[oó]n|p[aá]gina|men[uú]|foto|bot[oó]n/i.test(texto), solo: true };
}

/** Quita del pedido las partes que hablan del logo (ya se arreglaron aparte; el editor de la página no puede tocar el logo). */
export const sinPedidoLogo = (texto = '') => String(texto).split(/\n|(?<=[.;!?])\s+|,\s*/).filter((x) => x.trim() && !/logo/i.test(x)).join(', ').trim();

/**
 * Rehace el logo del cliente con los huecos interiores transparentes y lo escribe EN EL MISMO ARCHIVO (misma URL), así
 * se actualiza al instante en sus propuestas y en su página. Deja una copia del anterior (.antes.png) para regresarlo.
 * → cuántos logos se actualizaron.
 */
export async function logoSinHuecos(entrevistaId) {
  const assets = await db.assetsDe(entrevistaId).catch(() => []);
  let n = 0;
  for (const a of assets) {
    const lg = a.analisis?.logo, cj = a.analisis?.logo_caja;
    const m = String(lg?.url || '').match(/\/chat\/archivos\/([\w-]+\.png)$/);
    if (!m || !cj || !a.url) continue;
    try {
      const original = await descargar(a.url);
      const meta = await sharp(original).rotate().metadata();
      const giro = (meta.orientation || 1) >= 5;
      const W = giro ? meta.height : meta.width, H = giro ? meta.width : meta.height;
      const area = caja(cj, W, H);
      if (!area) continue;
      const buf = await fondoTransparente(await recortar(original, area), { huecos: true });
      const destino = path.join(DIR, m[1]);
      const respaldo = destino.replace(/\.png$/, '.antes.png');
      await fs.access(respaldo).catch(() => fs.copyFile(destino, respaldo).catch(() => {}));
      await fs.writeFile(destino, buf);
      n++;
    } catch (err) { console.error('[materiales] logoSinHuecos', a.id, err.message); }
  }
  if (n) await db.evento(entrevistaId, 'logo_sin_huecos', { logos: n }).catch(() => {});
  return n;
}

/** Logo de un solo color pintado del color dado (conserva la transparencia). Se guarda una vez por color. */
export async function logoTenido(logo, hex) {
  if (!logo?.url || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const nombre = `logo-${crypto.createHash('md5').update(logo.url + hex).digest('hex').slice(0, 12)}.png`;
  const destino = path.join(DIR, nombre);
  try { await fs.access(destino); return urlPublica(nombre); } catch {}
  const buf = await descargar(logo.url);
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let i = 0; i < data.length; i += 4) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
  await fs.mkdir(DIR, { recursive: true });
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(destino);
  return urlPublica(nombre);
}

/** Recorta un área (extract y trim en pasos separados: encadenados en un mismo pipeline sharp falla con "bad extract area"). */
async function recortar(original, area, trim = true) {
  const e = await sharp(original).rotate().extract(area).png().toBuffer();
  if (!trim) return e;
  return sharp(e).trim({ threshold: 18 }).png().toBuffer().catch(() => e);
}

// Franjas lisas en los bordes (10-nov-2026, caso El Rincón del Mayab): fotos generadas con barras negras arriba/abajo
// (letterbox) se veían desalineadas en filas y galerías. Se detectan midiendo filas/columnas uniformes y se recortan.
/** Detecta bandas lisas (letterbox negro/blanco o de un color) pegadas a los bordes. Devuelve el área útil o null. */
async function areaSinBandas(buf, { tol = 14, maxFrac = 0.3 } = {}) {
  const img = sharp(buf).rotate();
  const { width: W0, height: H0 } = await img.metadata();
  const esc = Math.min(1, 600 / Math.max(W0, H0));
  const w = Math.max(1, Math.round(W0 * esc)), h = Math.max(1, Math.round(H0 * esc));
  const { data } = await img.clone().resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const linea = (get, n) => { let s = 0, s2 = 0, mn = 255, mx = 0; for (let i = 0; i < n; i++) { const v = get(i); s += v; s2 += v * v; if (v < mn) mn = v; if (v > mx) mx = v; } const m = s / n; return { m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)), rango: mx - mn }; };
  const fila = (y) => linea((i) => data[y * w + i], w), col = (x) => linea((i) => data[i * w + x], h);
  const lisa = (l, ref) => l.sd < 4 && l.rango < tol * 2 && Math.abs(l.m - ref.m) < tol;
  const contar = (n, get, lim) => { const ref = get(0); if (ref.sd >= 4 || ref.m > 40) return 0; /* solo franjas oscuras: un fondo claro de estudio es parte de la foto */ let k = 0; while (k < lim && lisa(get(k), ref)) k++; return k; };
  const top = contar(h, (k) => fila(k), Math.floor(h * maxFrac)), bot = contar(h, (k) => fila(h - 1 - k), Math.floor(h * maxFrac));
  const izq = contar(w, (k) => col(k), Math.floor(w * maxFrac)), der = contar(w, (k) => col(w - 1 - k), Math.floor(w * maxFrac));
  const min = 2; // ≥ 2 px a esta escala: una banda real, no un borde de 1 px
  const t = top >= min ? top + 1 : 0, b = bot >= min ? bot + 1 : 0, l = izq >= min ? izq + 1 : 0, r = der >= min ? der + 1 : 0;
  if (!t && !b && !l && !r) return null;
  const left = Math.round(l / esc), topPx = Math.round(t / esc);
  const width = W0 - left - Math.round(r / esc), height = H0 - topPx - Math.round(b / esc);
  if (width < W0 * 0.5 || height < H0 * 0.5) return null;
  return { left, top: topPx, width, height };
}

/** Si la foto trae franjas lisas en los bordes, guarda una versión sin ellas. Devuelve {url, ancho, alto} o null. */
async function sinBandas(buf) {
  const a = await areaSinBandas(buf).catch(() => null);
  if (!a) return null;
  return guardar(sharp(await sharp(buf).rotate().extract(a).jpeg({ quality: 92 }).toBuffer()), 'rec');
}

/** Amplía una caja (px) hasta cubrir todo el logo: avanza cada lado mientras haya dibujo, y cruza huecos de fondo
 * de hasta 10% del alto (5% del ancho) (el espacio entre el símbolo y el nombre o el lema) si después sigue habiendo dibujo.
 * 10-nov-2026: la versión anterior se detenía en el primer renglón de fondo y dejaba fuera el nombre del negocio. */
async function ampliarHastaFondo(original, a, W, H) {
  if (!a) return null;
  const esc = Math.min(1, 900 / Math.max(W, H));
  const w = Math.round(W * esc), h = Math.round(H * esc);
  const { data } = await sharp(original).rotate().resize(w, h, { fit: 'fill' }).flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = Math.floor(a.left * esc), y0 = Math.floor(a.top * esc), x1 = Math.min(w - 1, Math.ceil((a.left + a.width) * esc)), y1 = Math.min(h - 1, Math.ceil((a.top + a.height) * esc));
  const px = (x, y) => { const k = (y * w + x) * 3; return [data[k], data[k + 1], data[k + 2]]; };
  // Color de fondo = el más común de la imagen (cuantizado); la caja puede empezar sobre el dibujo.
  const cuenta = new Map(); let ref = px(0, 0), mejor = 0;
  for (let k = 0; k < data.length; k += 3 * 7) { const q = (data[k] >> 4) * 256 + (data[k + 1] >> 4) * 16 + (data[k + 2] >> 4); const n = (cuenta.get(q) || 0) + 1; cuenta.set(q, n); if (n > mejor) { mejor = n; ref = [data[k], data[k + 1], data[k + 2]]; } }
  const lisa = (pts) => { let ok = 0; for (const [x, y] of pts) { const c = px(x, y); if (Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) < 45) ok++; } return ok >= pts.length * 0.985; };
  const fila = (y) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
  const col = (x) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);
  // Línea de marco: casi toda dibujo de punta a punta (≥ 72% de píxeles distintos al fondo en el 88% central de la
  // imagen, para no contar los marcos laterales). Así son las grecas y filetes de un marco; el logo y su lema no.
  // Si aparece en el 10% exterior después de un hueco de fondo, ese lado se detiene ahí.
  const distinto = (c) => Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) >= 45;
  const cobertura = (pts) => pts.reduce((a, [x, y]) => a + (distinto(px(x, y)) ? 1 : 0), 0) / pts.length;
  const mx = Math.round(w * 0.06), my = Math.round(h * 0.06);
  const marcoFila = (y) => cobertura(Array.from({ length: w - 2 * mx }, (_, i) => [mx + i, y])) >= 0.72;
  const marcoCol = (x) => cobertura(Array.from({ length: h - 2 * my }, (_, i) => [x, my + i])) >= 0.72;
  // Avanza un lado: d = -1/+1; devuelve la última línea con dibujo (más un margen de 2 px).
  const lado = (ini, d, n, linea, hueco, max, marco) => {
    let ult = ini, vacias = 0;
    for (let v = ini + d, k = 0; v >= 0 && v <= n - 1 && k < max; v += d, k++) {
      // Marco: línea densa en el 10% exterior que aparece después de un hueco de fondo.
      if (vacias > 0 && (d > 0 ? n - 1 - v : v) < n * 0.1 && marco(v)) break;
      if (lisa(linea(v))) { if (++vacias > hueco) break; continue; }
      vacias = 0; ult = v;
    }
    return Math.max(0, Math.min(n - 1, ult + d * 2));
  };
  for (let vuelta = 0; vuelta < 2; vuelta++) { // dos vueltas: al crecer en alto pueden aparecer dibujos a los lados y al revés
    y0 = lado(y0, -1, h, fila, Math.round(h * 0.1), Math.round(h * 0.45), marcoFila);
    y1 = lado(y1, 1, h, fila, Math.round(h * 0.1), Math.round(h * 0.45), marcoFila);
    x0 = lado(x0, -1, w, col, Math.round(w * 0.05), Math.round(w * 0.45), marcoCol);
    x1 = lado(x1, 1, w, col, Math.round(w * 0.05), Math.round(w * 0.45), marcoCol);
  }
  const left = Math.max(0, Math.floor(x0 / esc)), top = Math.max(0, Math.floor(y0 / esc));
  return { left, top, width: Math.min(W - left, Math.ceil((x1 - x0 + 1) / esc)), height: Math.min(H - top, Math.ceil((y1 - y0 + 1) / esc)) };
}

export const LOGO_V = 9;
// Un asset marcado a mano para no sacar de él el logo (23-dic-2026, Sebastián sobre Crush: el logo era un recorte
// borroso de la foto de su letrero; pidió el nombre escrito en letras). Sin logo, las plantillas escriben el nombre.
export const NO_LOGO = 'no usar como logo';
export const sirveDeLogo = (a) => !String(a?.nota || '').toLowerCase().includes(NO_LOGO);
const PROMPT_LOGO = (negocio) => `Esta imagen es un recorte que se quiere poner como logo de "${negocio || 'un negocio'}" en el encabezado de su página web, chiquito y junto al menú. Responde SOLO con JSON: {"que_se_ve": "", "sirve": true}
sirve es true solo si el recorte es la marca del negocio (sus letras, su símbolo o su emblema), completa, legible y sola, como si fuera el archivo del logo.
sirve es false si se ve un pedazo de la foto del local, de la barra, de un vaso, de una pared, de personas o de comida; si el letrero sale cortado, chueco, borroso o tan chico que no se lee; o si es otra marca. Con duda, false: sin logo la página escribe su nombre en letras y se ve bien.`;
/** ¿El recorte de una foto sirve de logo? (27-dic-2026, Tinoc Café: su logo era una tira de la foto de su barra y la revisión con capturas la
 * dejó pasar en las seis páginas.) Se pregunta una vez por recorte y queda en su análisis. null = no se pudo saber. */
export async function recorteSirve(l, { negocio = '', leer = null } = {}) {
  if (typeof l.a?.analisis?.logo_sirve?.[l.url] === 'boolean') return l.a.analisis.logo_sirve[l.url];
  try {
    // Sobre gris: un logo blanco o negro sin fondo también se ve.
    const v = leer ? await leer(l) : await visionJSON(await sharp(await descargar(l.url)).flatten({ background: '#9a9a9a' }).resize(700, 700, { fit: 'inside' }).jpeg({ quality: 88 }).toBuffer(), 'image/jpeg', negocio, PROMPT_LOGO(negocio));
    if (typeof v?.sirve !== 'boolean') return null;
    console.log(`[materiales] logo de una foto de ${negocio || '?'}: ${v.sirve ? 'sirve' : 'no sirve, va su nombre en letras'} (${String(v.que_se_ve || '').slice(0, 160)})`);
    if (l.a?.analisis) l.a.analisis.logo_sirve = { ...l.a.analisis.logo_sirve, [l.url]: v.sirve };
    if (l.a?.id) await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('logo_sirve', $2::jsonb) WHERE id=$1`, [l.a.id, JSON.stringify({ [l.url]: v.sirve })]).catch(() => {});
    return v.sirve;
  } catch (e) { console.warn('[materiales] revisar logo:', e.message); return null; }
}
const esSalon = (brief) => brief.negocio?.subtipo === 'belleza' || (brief.negocio?.arquetipo !== 'restaurante' && esBelleza(brief.negocio?.giro_texto));
const PROMPT_PORTADA = (negocio) => `Esta foto se quiere poner como portada, a pantalla completa, de la página web de "${negocio || 'un salón de belleza'}". Responde SOLO con JSON: {"que_se_ve": "", "chueca": false, "oscura": false, "desordenada": false, "nota": 3}
- "chueca": true si la foto está girada o tan inclinada que las paredes, puertas o espejos salen de lado.
- "oscura": true si se ve apagada o con poca luz.
- "desordenada": true si llaman la atención cables, plásticos, cajas, basura o cosas a medio poner.
- "nota": de 1 a 5, qué tan bien abre la página de un salón: 5 = un trabajo terminado o el lugar, con buena luz, derecho y con aire alrededor; 1 = nadie la pondría de portada.`;
/** ¿La foto abre bien la página de un salón? (28-dic-2026, George Márquez Salón: abría con una foto chueca de su local habiendo buenas fotos de sus
 * trabajos.) Se pregunta una vez por foto y queda en su análisis. → de 0 a 5; 0 = no va en la portada; null = no se pudo saber */
export async function notaDePortada(f, a, { negocio = '', leer = null } = {}) {
  if (typeof a?.analisis?.portada_nota === 'number') return a.analisis.portada_nota;
  try {
    const v = leer ? await leer(f) : await visionJSON(await sharp(await descargar(f.url)).resize(900, 900, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer(), 'image/jpeg', negocio, PROMPT_PORTADA(negocio)), n = Number(v?.nota);
    if (!(n >= 1 && n <= 5)) return null;
    const nota = v.chueca || n < 2 ? 0 : Math.max(0, Math.round(n) - Boolean(v.oscura) - Boolean(v.desordenada));
    console.log(`[materiales] portada de ${negocio || '?'}: ${nota}${v.chueca ? ', chueca' : ''} (${String(v.que_se_ve || '').slice(0, 120)})`);
    if (a?.analisis) a.analisis.portada_nota = nota;
    if (a?.id) await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('portada_nota', $2::int) WHERE id=$1`, [a.id, nota]).catch(() => {});
    return nota;
  } catch (e) { console.warn('[materiales] nota de portada:', e.message); return null; }
}
/** Las fotos de un salón, de la que mejor abre su página a la que peor. Las que no van de portada quedan como "regular": ninguna plantilla abre con ellas. */
export async function ordenarPortadas(fotos, { negocio = '', leer = null, assetDe = () => null } = {}) {
  const notas = new Map(await Promise.all(fotos.slice(0, 12).map(async (f) => [f, await notaDePortada(f, assetDe(f), { negocio, leer })])));
  if (fotos.some((f) => notas.get(f) !== 0)) for (const [f, n] of notas) if (n === 0) f.calidad = 'regular';
  return [...fotos].sort((p, q) => (notas.get(q) ?? 2) - (notas.get(p) ?? 2)); // a igual nota, el orden que traían
}
/** El primero que sirva. El archivo de un logo entra sin preguntar; el recorte de una foto, solo si no se ve mal. */
export async function elegirLogo(logos, opciones = {}) {
  for (const l of logos) if (l.propio || (await recorteSirve(l, opciones)) !== false) return l;
  return null;
}
/** Caja ampliada del logo, o null si se desbordó: más de 3 veces el área que marcó el modelo, más de 45% de la imagen, o
 * creció de más hacia un lado (7-dic-2026, caso La Tranquera: el logo venía en una foto de su menú y la ampliación cruzó
 * por los renglones de texto hasta tragarse la foto de un postre; ese recorte salió como logo en la barra). El nombre o
 * el lema que el modelo dejó fuera caben en 1.5 veces el ancho y 2 veces el alto. */
export function logoAcotado(lb, modelo, W, H) {
  if (!lb || !modelo) return lb;
  const a = lb.width * lb.height, m = modelo.width * modelo.height;
  return a > m * 3 || a > W * H * 0.45 || lb.width > modelo.width * 1.5 || lb.height > modelo.height * 2 ? null : lb;
}
/** Logo recortado de otra imagen (menú, flyer, foto) con una versión anterior del recorte: hay que rehacerlo. */
export const logoDesbordado = (an = {}) => !!(an.logo && an.tipo !== 'logo' && an.logo_v !== LOGO_V && an.logo_caja);

/**
 * Del recorte de un logo que venía dentro de otra imagen (menú, flyer), deja solo la pieza del logo (8-dic-2026, caso
 * La Tranquera: el recorte traía el logo, renglones del menú y la foto de un postre; en la barra se veía diminuto y con
 * la foto al lado). Parte el recorte en piezas separadas por columnas casi vacías (los renglones de texto chico cuentan
 * como hueco) y se queda con la de más tinta que no sea una foto (una foto es un rectángulo casi lleno). Con una sola
 * pieza devuelve el recorte igual. Solo para logos recortados de otra imagen: en un archivo de logo, un ícono separado
 * de su nombre es parte del logo.
 */
export async function piezaPrincipal(buf) {
  // 8-dic-2026 (2ª vuelta): la versión por columnas no separaba una foto que quedaba abajo y a un lado del logo (sus
  // columnas se enciman); ahora son componentes 2D (logo_piezas.js).
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  if (W < 40 || H < 10) return buf;
  const c = cajaPrincipal(piezas2d(data, W, H));
  if (!c || !c.fuera) return buf;
  const m = Math.round(Math.max(W, H) * 0.01), left = Math.max(0, Math.floor(c.x0) - m), top = Math.max(0, Math.floor(c.y0) - m);
  const right = Math.min(W, Math.ceil(c.x1) + m), bottom = Math.min(H, Math.ceil(c.y1) + m);
  return sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left, top, width: right - left, height: bottom - top }).png().toBuffer();
}

/** Imagen que en realidad es el logo (con o sin lema, sobre cualquier fondo): sin personas y el logo cubre ≥ 35%. */
export function esVersionLogo(r = {}) {
  if (r.personas || !r.logo?.ancho || !r.contenido?.ancho) return false;
  return (r.logo.ancho * r.logo.alto) / (r.contenido.ancho * r.contenido.alto) >= 0.35;
}

// Texto de cada promoción (20-dic-2026, caso La Trankera): el panel de "Promociones" llega con nombre, precio y descripción
// leídos del anuncio, no vacíos. Se lee una sola vez por imagen y se guarda en analisis.promo_texto.
export const PROMO_TEXTO_V = 1;
const PROMPT_PROMO = (negocio) => `Esta imagen es un anuncio de una promoción de "${negocio || 'un negocio'}". Lee lo que dice y responde SOLO con JSON:
{"titulo": "", "precio": "", "descripcion": ""}
- titulo: el nombre de la promoción o del producto principal tal como lo dice el anuncio, en mayúsculas y minúsculas normales, 2 a 8 palabras (p. ej. "Empanadas argentinas, orden de 3").
- precio: el precio principal tal cual con $ (p. ej. "$135"); "" si no trae precio.
- descripcion: una frase corta con lo que incluye, solo con lo que dice el anuncio (p. ej. "Caseras y hechas a mano."); "" si no dice más.
No inventes nada que no esté escrito en la imagen.`;
const corto = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/** Limpia lo que devuelve el modelo para una promoción. */
export function limpiarTextoPromo(v = {}) {
  const precio = corto(v.precio, 40);
  return { v: PROMO_TEXTO_V, titulo: corto(v.titulo, 90), precio: precio && !/\d/.test(precio) ? '' : precio, descripcion: corto(v.descripcion, 300) };
}
/** Nombre, precio y descripción de una imagen de promoción (guardados o leídos una vez con visión). Nunca lanza. */
export async function textoPromocion(a, r, { negocio = '', leer = null } = {}) {
  const guardado = r?.promo_texto || a?.analisis?.promo_texto;
  if (guardado?.v === PROMO_TEXTO_V) return guardado;
  try {
    let v;
    if (leer) v = await leer(a, r);
    else {
      const original = await descargar(r?.contenido?.url || a.url);
      const vista = await sharp(original).rotate().resize(1568, 1568, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
      v = await visionJSON(vista, 'image/jpeg', negocio, PROMPT_PROMO(negocio));
    }
    const t = limpiarTextoPromo(v);
    if (a?.id) await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('promo_texto', $2::jsonb) WHERE id=$1`, [a.id, JSON.stringify(t)]).catch(() => {});
    return t;
  } catch (e) { console.warn('[materiales] texto de promoción', a?.clave, e.message); return null; }
}

/** ¿El texto de una promoción trae de verdad un precio o un descuento? Una tarjeta de lealtad no lo es. */
export const esOferta = (t, alt = '') => { const x = [t?.titulo, t?.precio, t?.descripcion].filter(Boolean).join(' '); return /[$%]|\b\d ?x ?\d\b|descuento/i.test(x) && !/lealtad|fideli[zd]|cliente frecuente|\btaza|\bsellos?\b/i.test(`${x} ${alt}`); };
/** ¿Es la tarjeta de lealtad del negocio? */
export const esLealtad = (t, alt = '') => /lealtad|fideli[zd]|cliente frecuente/i.test([t?.titulo, t?.descripcion, alt].filter(Boolean).join(' '));
/** ¿La foto la tomó el sistema de su ficha de Google o de sus redes (no la mandó el negocio)? */
export const laTomamos = (a) => /Google Maps|^De su |^Promoción en su |^Publicación de su |^Foto de perfil de sus redes/i.test(a?.nota || '') || a?.origen === 'redes';

/** Analiza (o reutiliza el análisis guardado de) un asset de imagen y genera sus recortes. */
// 12-dic-2026: el análisis distingue promociones ("promocion"). Las imágenes que antes salieron como flyer u "otro"
// (sin menú leído) se analizan una vez más para saber si son promociones; las demás conservan su análisis.
export const PROMO_V = 1;
export const sinRevisarPromo = (an = {}) => ['flyer', 'otro'].includes(an.tipo) && !an.menu?.length && an.promo_v !== PROMO_V;

const vistaDe = (buf) => sharp(buf).rotate().resize(1568, 1568, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
/** Lee una foto igual que las de un negocio nuevo (mismo modelo e instrucciones, con las reglas activas), sin guardar nada. */
export const leerFoto = async (url, negocio = '') => visionJSON(await vistaDe(await descargar(url)), 'image/jpeg', negocio);

export async function analizarAsset(a, { negocio = '' } = {}) {
  // Logos recortados con la caja justa del modelo (antes de 10-nov-2026) salían con las letras cortadas: esos análisis
  // se rehacen una vez (solo los que tienen logo) para recortarlo con margen.
  if (a.analisis?.version === VERSION && !(a.analisis.logo && !a.analisis.logo_v) && !logoDesbordado(a.analisis) && !sinRevisarPromo(a.analisis)) {
    if (!a.analisis.huella || String(a.analisis.huella).split('|').length < 4) { // huella vieja (sin color/detalle o del recorte): se recalcula
      a.analisis.huella = await descargar(a.url).then(huella).catch(() => null); // del original: dos recortes distintos de la misma foto deben coincidir
      if (a.analisis.huella) await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('huella', $2::text) WHERE id=$1`, [a.id, a.analisis.huella]).catch(() => {});
    }
    if (!a.analisis.bandas_ok && a.analisis.tipo !== 'logo' && a.analisis.contenido?.url) {
      const nueva = await descargar(a.analisis.contenido.url).then(sinBandas).catch(() => null);
      if (nueva) a.analisis.contenido = nueva;
      a.analisis.bandas_ok = true;
      await db.q(`UPDATE assets SET analisis = analisis || jsonb_build_object('contenido', $2::jsonb, 'bandas_ok', true) WHERE id=$1`, [a.id, JSON.stringify(a.analisis.contenido)]).catch(() => {});
    }
    return a.analisis;
  }
  const original = await descargar(a.url);
  const meta = await sharp(original).rotate().metadata();
  const giro = (meta.orientation || 1) >= 5;
  const W = giro ? meta.height : meta.width, H = giro ? meta.width : meta.height;
  // Para el modelo: lado largo ≤ 1568 px; las cajas vienen en fracciones, así que sirven para el original.
  const v = await visionJSON(await vistaDe(original), 'image/jpeg', negocio);
  const out = { version: VERSION, promo_v: PROMO_V, tipo: v.tipo, es_captura: !!v.es_captura_pantalla, personas: !!v.personas, aislable: false, calidad: v.calidad, descripcion: v.descripcion,
    colores: (v.colores || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)), menu: v.menu || null, resena: v.resena?.texto ? v.resena : null, ancho: W, alto: H };

  const cont = caja(v.contenido, W, H) || { left: 0, top: 0, width: W, height: H };
  if (v.es_captura_pantalla || cont.width < W * 0.97 || cont.height < H * 0.97) {
    out.contenido = await guardar(sharp(await recortar(original, cont, false)), 'rec');
  } else {
    out.contenido = { url: a.url, ancho: W, alto: H };
  }
  if (v.tipo !== 'logo') {
    const nueva = await (out.contenido.url === a.url ? Promise.resolve(original) : descargar(out.contenido.url)).then(sinBandas).catch(() => null);
    if (nueva) out.contenido = nueva;
    out.bandas_ok = true;
  }
  // Logo (10-nov-2026, caso El Rincón del Mayab: letras cortadas por abajo): un archivo que ES el logo se recorta completo;
  // un logo dentro de otra imagen se amplía lado por lado hasta topar con una franja de puro fondo (no se cortan letras
  // ni se mete medio lema o el marco decorativo).
  // Un archivo que ES el logo también pasa por la ampliación (10-nov-2026, caso El Rincón del Mayab: logo sobre un
  // rectángulo negro con marco decorativo): se parte del centro, se excluye el marco del borde y luego el fondo se
  // vuelve transparente. Si no hay marco, la ampliación termina cubriendo todo el dibujo igual que antes.
  const centro = { left: Math.round(W * 0.3), top: Math.round(H * 0.3), width: Math.round(W * 0.4), height: Math.round(H * 0.4) };
  let lb = v.tipo === 'logo'
    ? await ampliarHastaFondo(original, caja(v.logo, W, H, 0.005) || centro, W, H).catch(() => ({ left: 0, top: 0, width: W, height: H }))
    : await ampliarHastaFondo(original, caja(v.logo, W, H, 0.005), W, H).catch(() => caja(v.logo, W, H, 0.02));
  // Logo dentro de otra imagen muy cargada (14-nov-2026, caso Toolatte: el logo venía en una captura de su menú y la
  // ampliación no encontró fondo liso, así que tomó la captura completa como logo). Si la caja ampliada es mucho más grande
  // que la que marcó el modelo, se usa la del modelo con margen.
  if (lb && v.tipo !== 'logo') lb = logoAcotado(lb, caja(v.logo, W, H, 0.005), W, H) || caja(v.logo, W, H, 0.03);
  if (lb) { out.logo_caja = { x: lb.left / W, y: lb.top / H, w: lb.width / W, h: lb.height / H }; out.logo_v = LOGO_V; }
  if (lb) {
    try {
      let buf = await recortar(original, lb);
      buf = await fondoTransparente(buf).catch(() => buf);
      if (v.tipo !== 'logo') buf = await piezaPrincipal(buf).catch(() => buf);
      const g = await guardar(sharp(buf), 'logo', 'png');
      out.logo = { ...g, colores: await coloresDe(buf).catch(() => []), ...(await tonoLogo(buf).catch(() => ({}))), propio: v.tipo === 'logo' };
    } catch (err) { out.aviso_logo = `No pude recortar el logo: ${err.message}`; }
  }
  out.productos = [];
  for (const p of (v.productos || []).slice(0, 6)) {
    // Margen lateral extra para no cortar los lados del producto (el modelo tiende a ajustar de más).
    const b = caja({ x: p.x - 0.02, y: p.y - 0.01, w: p.w + 0.04, h: p.h + 0.01 }, W, H);
    if (!b || b.width < 120) continue;
    const g = await guardar(sharp(await recortar(original, b, false)), 'prod');
    out.productos.push({ nombre: p.nombre || '', ...g });
  }
  // Las fotos de productos van siempre con su fondo (30-dic-2026, Sebastián: "les estás quitando el fondo y se ve muy mal, ya no
  // lo hagas"). Antes el servicio render lo quitaba (rembg). Solo el logo lleva fondo transparente. Los análisis viejos los
  // regresa prospectos/fondo_original.js.
  out.huella = await huella(original).catch(() => null); // del original, no del recorte
  await db.q(`UPDATE assets SET analisis=$2, tipo=COALESCE(NULLIF($3,''), tipo), calidad=COALESCE($4, calidad), descripcion_ia=COALESCE(descripcion_ia,$5) WHERE id=$1`,
    [a.id, JSON.stringify(out), mapaTipo(v.tipo), ['buena', 'regular', 'mala'].includes(v.calidad) ? v.calidad : null, v.descripcion || null]).catch(() => {});
  return out;
}
const mapaTipo = (t) => (['logo', 'foto_trabajo', 'foto_producto', 'foto_local', 'foto_equipo', 'foto_fundador', 'captura_resena', 'catalogo', 'documento', 'menu', 'promocion'].includes(t) ? t : t === 'flyer' ? 'foto_otro' : '');

// Palabras de color que da el cliente en la entrevista → hex aproximado.
const COLORES = {
  cafe: '#6F4E37', 'café': '#6F4E37', marron: '#7B4B2A', 'marrón': '#7B4B2A', chocolate: '#4E2A1E', beige: '#E8DCC4', crema: '#F3E9D2', arena: '#D8C3A5',
  verde: '#2E7D4F', 'verde olivo': '#6B7A3A', menta: '#9ED9C0', azul: '#1E4E8C', marino: '#1B2A4A', celeste: '#7FB8E6', turquesa: '#1AA6A6',
  rojo: '#B23A3A', vino: '#6D1F2F', rosa: '#E58FA8', naranja: '#E07A2E', amarillo: '#E8B931', mostaza: '#C9A227', dorado: '#B8913A',
  negro: '#151515', gris: '#6B6B6B', blanco: '#FFFFFF', morado: '#5B3A8C', lila: '#B49BD6', terracota: '#C0603B',
};
// "pastel" solo → familia pastel; "rosa pastel" → rosa aclarado.
const PASTELES = ['#F2C4CE', '#CDE6D8', '#D8CDEE', '#F8DCC4', '#CFE2F3'];
const aclarar = (h, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
export function coloresDePalabras(lista = []) {
  return lista.flatMap((c) => {
    const s = String(c).toLowerCase().trim();
    if (/^#?[0-9a-f]{6}$/i.test(s)) return [s.startsWith('#') ? s.toUpperCase() : `#${s.toUpperCase()}`];
    const k = Object.keys(COLORES).sort((a, b) => b.length - a.length).find((w) => s.includes(w));
    if (/pastel/.test(s)) return k ? [aclarar(COLORES[k], 0.6)] : PASTELES;
    return k ? [COLORES[k]] : [];
  });
}
export const esPastel = (brief) => (brief?.marca?.colores || []).some((c) => /pastel/i.test(String(c)));

/**
 * Procesa todos los materiales de una entrevista.
 * @returns {{logo, hero, fotos[], menus[], menu_texto[], colores[], faltan[], avisos[]}}
 */
export async function procesarMateriales(entrevistaId, brief = {}, opts = {}) {
  const res = await procesarMaterialesBase(entrevistaId, brief, opts);
  return conVariacionesIA(res, brief);
}

/**
 * Slider de portada (6-nov-2026): si el cliente tiene menos de 3 fotos buenas, Ari le pide más una vez (B6.7).
 * Si dice que no tiene (fotos.no_tiene_mas), se agregan variaciones IA muy parecidas a su foto principal
 * (generador/clips.js), solo para completar el slider. Quedan marcadas ia:true y en caché; si no se puede, no pasa nada.
 */
async function conVariacionesIA(res, brief) {
  if (brief.fotos?.no_tiene_mas !== true || brief.fotos?.permiso_generar_ia === false || !res.hero) return res;
  const buenas = [...res.trabajos, ...res.local].filter((x) => !x.captura && x.calidad !== 'regular');
  const faltan = Math.min(2, 3 - buenas.length);
  if (faltan < 1) return res;
  const { variacionesFoto } = await import('./clips.js');
  const vars = await variacionesFoto(res.hero, faltan).catch(() => []);
  return vars.length ? { ...res, trabajos: [...res.trabajos, ...vars] } : res;
}

async function procesarMaterialesBase(entrevistaId, brief = {}, { aceptarLoQueHay = false, solo = null } = {}) {
  // solo = ids de las fotos en uso al publicar (propuesta_fija.js): arma la página como estaba ese día.
  const todos = (await db.assetsDe(entrevistaId)).filter((a) => (solo ? solo.includes(a.id) : a.usar && a.origen !== 'dueno')); // las que mandó para sus publicaciones no cambian su página (mes/fotos_dueno.js)
  const esImagen = (a) => /\.(jpe?g|png|webp|heic)(\?|$)/i.test(a.url) || /^image\//.test(a.mime || '');
  const assets = todos.filter(esImagen);
  const res = { logo: null, logos_extra: [], hero: null, fundador: null, fotos: [], trabajos: [], equipo: [], local: [], resenas: [], catalogos: [], menus: [], promociones: [], otras: [], documentos: [], videos: [],
    menu_texto: [], colores: [], faltan: [], avisos: [], usables: [], total_imagenes: assets.length };
  // Regla dura: TODO lo que mandó el cliente se usa. usables = cada asset con todas las URLs que lo representan (para el validador).
  for (const a of todos.filter((x) => !esImagen(x))) {
    const item = { url: a.url, alt: a.descripcion_ia || a.nota || a.clave, tipo: a.tipo, clave: a.clave };
    (/^video\//.test(a.mime || '') || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(a.url) ? res.videos : res.documentos).push(item);
    res.usables.push({ id: a.id, clave: a.clave, tipo: a.tipo, urls: [a.url] });
  }
  const analisis = [];
  const negocio = brief.negocio?.nombre || '';
  for (const a of assets.slice(0, 60)) {
    try { analisis.push({ a, r: await analizarAsset(a, { negocio }) }); }
    catch (e) { res.avisos.push(`No pude analizar ${a.clave}: ${e.message}`); res.otras.push({ url: a.url, alt: a.descripcion_ia || '', clave: a.clave }); res.usables.push({ id: a.id, clave: a.clave, tipo: a.tipo, urls: [a.url] }); }
  }
  // REGLA DURA: ninguna foto se repite. Si el cliente mandó la misma foto dos veces (aunque cambie tamaño o recorte),
  // se usa una sola vez: la de mayor resolución; las URLs de la copia cuentan como usadas para el validador.
  const copias = new Map(); // id copia → asset que se queda
  const porArea = [...analisis].filter((x) => x.r.tipo !== 'logo' && x.r.huella).sort((p, q) => (q.r.contenido.ancho * q.r.contenido.alto) - (p.r.contenido.ancho * p.r.contenido.alto));
  for (let i = 0; i < porArea.length; i++) {
    if (copias.has(porArea[i].a.id)) continue;
    for (let j = i + 1; j < porArea.length; j++) {
      if (!copias.has(porArea[j].a.id) && distanciaHuella(porArea[i].r.huella, porArea[j].r.huella) < MISMA_FOTO) copias.set(porArea[j].a.id, porArea[i]);
    }
  }
  res.duplicadas = [...copias].map(([id, k]) => ({ copia: analisis.find((x) => x.a.id === id)?.a.clave, se_queda: k.a.clave }));
  // Logo: primero los de un asset que ES el logo; los detectados dentro de otras imágenes solo si no hay, y nunca miniaturas.
  const logos = analisis.filter((x) => x.r.logo && sirveDeLogo(x.a)).map((x) => ({ ...x.r.logo, propio: x.r.tipo === 'logo' || x.r.logo.propio, a: x.a }))
    .filter((l, _, arr) => l.propio || (!arr.some((o) => o.propio) && l.ancho >= MIN_LOGO))
    .sort((p, q) => (q.propio - p.propio) || (q.ancho * q.alto - p.ancho * p.alto));
  const elegido = await elegirLogo(logos, { negocio });
  if (elegido) { const { a: _, ...l } = elegido; res.logo = l; }
  // Mismo logo mandado dos veces (12-nov-2026, caso La Fondita de Celestún: el de su Facebook y el que subió en el chat):
  // es una copia del logo elegido, no "otra versión". Cuenta como usado a través del logo y no se repite en el pie.
  // Sin esto, el validador lo daba por material sin usar y las 6 opciones tronaban.
  const origenLogo = res.logo ? analisis.find((x) => x.r.logo?.url === res.logo.url) : null;
  const copiaDelLogo = (a, r) => !!origenLogo && a.id !== origenLogo.a.id && r.tipo === 'logo' && mismoLogo(r.huella, origenLogo.r.huella);
  await nombrarFotos(analisis, brief).catch((e) => console.warn('[materiales] nombrar fotos:', e.message));
  const ficha = (a, r, extra = {}) => ({ url: r.contenido.url, ancho: r.contenido.ancho, alto: r.contenido.alto, alt: r.descripcion || '', nombre: r.nombre || '', articulo: r.articulo || '', tipo: r.tipo, clave: a.clave, ...extra });
  const urlsDe = (a, r) => [a.url, r.contenido?.url, r.sin_fondo?.url, r.logo?.url, ...(r.productos || []).map((p) => p.url)].filter(Boolean);
  for (const { a, r: rIA } of analisis) {
    // Sección donde el cliente mandó la foto (fotos_por_seccion.js): manda sobre lo que vio la IA.
    const tipoC = tipoColocado(a.clave, rIA.tipo, brief);
    const r0 = tipoC === rIA.tipo ? rIA : { ...rIA, tipo: tipoC, por_seccion: true };
    // Platillos servidos: nunca se les quita el fondo (12-nov-2026, decisión de Sebastián). El recorte queda solo para
    // bebidas y productos envasados (vasos, botellas, frascos, cajas), como en Toolatte.
    const r = esPlatilloServido(r0, brief.negocio?.arquetipo) ? { ...r0, aislable: false, sin_fondo: null } : r0;
    const original = copias.get(a.id);
    // Copia de otra foto: no se muestra; cuenta como usada a través de la foto que se queda.
    res.usables.push({ id: a.id, clave: a.clave, tipo: r.tipo, urls: original ? [...urlsDe(a, r), ...urlsDe(original.a, original.r)] : urlsDe(a, r), ...(original ? { copia_de: original.a.clave } : {}) });
    if (original) continue;
    if (esSalon(brief) && /^(?:sal[oó]n|sala|est[eé]tica|barber[ií]a|interior|local|espacio|fachada)/i.test(r.nombre || '')) { r.nombre = 'Trabajo del salón'; r.articulo = 'el'; } // decía "me interesa los salones de belleza"
    const f = ficha(a, r, { sin_fondo: r.sin_fondo?.url || null, personas: r.personas, captura: r.es_captura, calidad: r.calidad });
    // Otra versión del logo (10-nov-2026, caso El Rincón del Mayab: su logo sobre fondo negro salió como única foto de
    // una "Galería"). Un archivo que ES un logo distinto al elegido, o una imagen sin personas donde el logo ocupa casi
    // todo, no es una foto de trabajo: va como marca en el pie de página, nunca en galerías ni en el slider.
    // La foto de una taza o de una tarjeta con su nombre no es otra versión de su logo: ya se miró y no sirve de logo (28-dic-2026, George Márquez Salón:
    // salía recortada al pie de todas sus páginas).
    const noEsLogo = esSalon(brief) && Object.values(a.analisis?.logo_sirve || {}).includes(false);
    if (noEsLogo && r.tipo === 'logo') { res.local.push({ ...f, tipo: 'foto_local', calidad: 'regular' }); continue; }
    if (!noEsLogo && (r.tipo === 'logo' || esVersionLogo(r))) {
      if (copiaDelLogo(a, r)) { res.usables[res.usables.length - 1].urls.push(res.logo.url); res.duplicadas.push({ copia: a.clave, se_queda: origenLogo.a.clave }); continue; }
      if (f.url !== res.logo?.url && !res.logos_extra.some((x) => x.url === f.url)) res.logos_extra.push({ ...f, tipo: 'logo_extra' });
      continue;
    }
    const chica = r.calidad === 'mala' || r.contenido.ancho < MIN_FOTO;
    if (/^foto_/.test(r.tipo) && !chica) res.fotos.push(f);
    if (r.tipo === 'foto_fundador') { if (!res.fundador || f.ancho > res.fundador.ancho) { if (res.fundador) res.equipo.push(res.fundador); res.fundador = f; } else res.equipo.push(f); }
    else if (r.tipo === 'foto_equipo') res.equipo.push(f);
    else if (r.tipo === 'foto_local') res.local.push(f);
    else if (r.tipo === 'foto_trabajo' || (r.tipo === 'foto_producto' && !r.aislable)) res.trabajos.push(f);
    else if (r.tipo === 'captura_resena') res.resenas.push({ ...f, resena: r.resena });
    else if (r.tipo === 'catalogo') res.catalogos.push(f);
    else if (r.tipo === 'menu' || (r.tipo === 'flyer' && r.menu?.length)) res.menus.push({ ...f, alt: r.descripcion || 'Menú' }); // flyer con precios = menú
    else if (r.tipo === 'promocion') res.promociones.push({ ...f, alt: r.descripcion || 'Promoción', texto: await textoPromocion(a, r, { negocio }) });
    else if (r.tipo !== 'foto_producto') res.otras.push(f);
    if (r.menu?.length) res.menu_texto.push(...r.menu.map((s) => ({ ...s, origen: r.tipo })));
    // Recortes de producto (de menús/flyers): van a destacados aunque sean pequeños; nunca a la portada si < MIN_HERO.
    // De una foto que ya se muestra completa no se saca el recorte: sería la misma foto dos veces (22-dic-2026, Villa Italia:
    // el tiramisú recortado en la portada y la misma foto en la galería).
    // Una promoción mandada como tal se muestra completa: sus recortes de producto no van a destacados.
    for (const p of r.tipo === 'promocion' || (/^foto_/.test(r.tipo) && !chica) ? [] : r.productos || []) res.fotos.push({ url: p.url, ancho: p.ancho, alto: p.alto, alt: p.nombre, tipo: 'foto_producto', sin_fondo: p.sin_fondo ? p.url : null, recorte: true });
  }
  // REGLA DURA (8-dic-2026, Sebastián, caso La Trankera): la imagen de un menú (o de un flyer con precios) nunca se usa
  // achicada como foto: es ilegible. Si se pudo leer, el menú va en HTML (menu_texto) y sus platillos como recortes
  // (r.productos): la imagen ya no se muestra. Si no se pudo leer, solo se muestra a tamaño legible (sección Menú).
  if (res.menu_texto.some((sec) => (sec.items || []).length)) { res.menus_leidos = res.menus; res.menus = []; }
  else res.menus_leidos = [];
  const vertical = brief.fotos?.vertical_hero_asset_id;
  const elegida0 = vertical && analisis.find((x) => String(x.a.id) === String(vertical) || x.a.clave === vertical);
  const elegida = elegida0 && (copias.get(elegida0.a.id) || elegida0);
  const prioridad = (t) => ({ foto_local: 3, foto_trabajo: 2, foto_fundador: 1 }[t] || 0);
  let candidatas = res.fotos.filter((f) => f.ancho >= MIN_HERO && !f.recorte).sort((p, q) => prioridad(q.tipo) - prioridad(p.tipo) || q.ancho - p.ancho);
  if (esSalon(brief)) candidatas = await ordenarPortadas(candidatas, { negocio, assetDe: (f) => analisis.find((x) => x.a.clave === f.clave)?.a });
  // Una foto chueca, o la de una taza o una tarjeta con su nombre, que venía de Google no se pone si hay de sobra; las que mandó el negocio se usan todas.
  if (esSalon(brief)) {
    const chuecas = new Set(analisis.filter((x) => (x.a.analisis?.portada_nota === 0 || (Object.values(x.a.analisis?.logo_sirve || {}).includes(false) && ['logo', 'promocion'].includes(x.r?.tipo))) && /Google Maps/i.test(x.a.nota || '')).map((x) => x.a.clave));
    if (chuecas.size && res.fotos.filter((f) => !chuecas.has(f.clave)).length >= 6) for (const k of ['fotos', 'trabajos', 'local', 'promociones', 'logos_extra', 'usables']) res[k] = res[k].filter((f) => !chuecas.has(f.clave));
  }
  // Lo que tomamos de su Google o sus redes y parece promoción casi nunca lo es (la foto de su tarjeta de lealtad junto a una taza): solo si trae un precio o un descuento. Lo que mandó el negocio se queda.
  if (esSalon(brief)) {
    const tomadas = new Set(analisis.filter((x) => x.r.tipo === 'promocion' && laTomamos(x.a)).map((x) => x.a.clave));
    const fuera = new Set(res.promociones.filter((f) => tomadas.has(f.clave) && !esOferta(f.texto, f.alt)).map((f) => f.clave));
    for (const f of res.promociones) console.log(`[materiales] promoción de salón ${f.clave}: ${fuera.has(f.clave) ? 'no se pone' : 'se pone'} · ${String(analisis.find((x) => x.a.clave === f.clave)?.a.nota || 'sin nota').slice(0, 40)} · ${String(f.alt || '').slice(0, 90)}`);
    if (fuera.size) for (const k of ['promociones', 'usables']) res[k] = res[k].filter((f) => !fuera.has(f.clave));
    // La que mandó el negocio se usa, pero con su nombre: una tarjeta de lealtad no es una promoción.
    for (const f of res.promociones) if (esLealtad(f.texto, f.alt)) for (const u of res.usables) if (u.clave === f.clave) u.titulo = 'Tarjeta de lealtad';
  }
  if (esSalon(brief)) for (const k of ['trabajos', 'local']) res[k].sort((p, q) => (p.calidad === 'regular') - (q.calidad === 'regular'));
  res.hero = elegida && /^foto_/.test(elegida.r.tipo) && elegida.r.contenido.ancho >= MIN_HERO ? { url: elegida.r.contenido.url, alt: elegida.r.descripcion, tipo: elegida.r.tipo } : candidatas[0] || null;
  // Lo que dijo el cliente manda sobre los colores detectados en el logo.
  res.colores = [...new Set([...coloresDePalabras(brief.marca?.colores || []), ...(res.logo?.colores || [])])].slice(0, 6);

  // Si el cliente ya dijo que no tiene mejores, se trabaja con lo que mandó: la mejor imagen disponible va a la portada.
  if (!res.hero && aceptarLoQueHay) {
    // Primero un producto recortado sin fondo (se ve bien sobre el color de la portada); si no, la imagen más grande.
    const prod = res.fotos.filter((f) => f.sin_fondo).sort((p, q) => q.alto - p.alto)[0];
    // Un producto sacado de un menú es una foto chica: solo va de portada si no hay otra y da el tamaño (30-dic-2026).
    const resto = [...res.fotos, ...res.otras].filter((f) => !f.recorte || f.ancho >= 600).sort((p, q) => !!p.recorte - !!q.recorte || q.ancho * q.alto - p.ancho * p.alto);
    if (prod) res.hero = { url: prod.sin_fondo, alt: prod.alt, sin_fondo: true, provisional: true };
    else if (resto[0]) res.hero = { url: resto[0].url, alt: resto[0].alt, provisional: true };
  }
  res.material_suficiente = !!res.hero && (!!res.logo || brief.marca?.tiene_logo === false);
  if (aceptarLoQueHay) return res;
  // Lo mínimo para una primera propuesta digna.
  if (brief.marca?.tiene_logo !== false && !res.logo) res.faltan.push({ que: 'logo', pedir: 'tu logotipo en archivo (PNG o JPG, de preferencia con fondo blanco o transparente)' });
  else if (res.logo && res.logo.ancho < MIN_LOGO) res.faltan.push({ que: 'logo_resolucion', pedir: 'tu logotipo en mejor resolución (el que tengo se ve pequeño); el archivo original de Canva o de tu diseñador sirve' });
  if (!res.hero) res.faltan.push({ que: 'foto_portada', pedir: '2 o 3 fotos reales de tu negocio para la portada (tu local, tus productos o tu equipo), tomadas con el celular en vertical y con buena luz; no capturas de pantalla' });
  return res;
}
