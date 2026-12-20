// Versión del menú con fotos mejoradas (20-dic-2026, Sebastián: "otra versión con todas las fotos mejoradas ... más
// profesionales, más apetitosas ... en base a la foto original"). Vive en <sitio>/menu-mejorado (sin indexar) para
// compararla con /menu; el QR no cambia sin su sí.
// El retoque es el de un fotógrafo de comida y NO cambia el platillo (no inventa ingredientes): encuadre cuadrado
// centrado en lo importante, niveles para que no se vea apagada, luz un poco más cálida, color más vivo sin exagerar y
// nitidez. Cada foto se procesa una vez y se guarda (DATA_DIR/fotos_mejoradas/<huella>.jpg).
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from '../config.js';
import { rutaLocal } from '../imagenes.js';

export const LADO = 1200;
export const huellaFoto = (url) => crypto.createHash('sha1').update(String(url)).digest('hex').slice(0, 20);
const dir = () => path.join(config.dataDir, 'fotos_mejoradas');

/** Retoque de foto de comida. buf → JPEG cuadrado de LADO px. */
export async function mejorarFoto(buf, { lado = LADO } = {}) {
  return sharp(buf, { failOn: 'none' })
    .rotate()
    .resize(lado, lado, { fit: 'cover', position: sharp.strategy.attention })
    .normalise({ lower: 1, upper: 99 })
    // Luz cálida: un poco más de rojo y menos azul (como luz de tarde), sin cambiar los colores del platillo.
    .recomb([[1.05, 0.02, 0], [0, 1.01, 0], [0, 0.02, 0.93]])
    .modulate({ brightness: 1.04, saturation: 1.16 })
    .sharpen({ sigma: 0.9, m1: 0.6, m2: 2.2 })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

/** Todas las fotos del menú y de las promociones (las ligas que usa la página). */
export function fotosDelMenu(menu, promociones) {
  const u = (f) => (f && typeof f === 'object' ? f.img || f.url : null);
  return [...(menu?.secciones || []).flatMap((s) => (s.items || []).map((i) => u(i.foto))), ...(promociones || []).map((p) => u(p.foto))]
    .filter((x) => x && /^https?:\/\//.test(x));
}

/** Foto mejorada por su huella, si es una de las fotos del menú del sitio. Se guarda para no repetir el trabajo. */
export async function fotoMejorada(huella, urls, { fetchFn = fetch } = {}) {
  if (!/^[0-9a-f]{20}$/.test(huella)) return null;
  const archivo = path.join(dir(), `${huella}.jpg`);
  try { return await fs.readFile(archivo); } catch {}
  const url = urls.find((x) => huellaFoto(x) === huella);
  if (!url) return null;
  // Las fotos que guardamos nosotros se leen del disco (pedirlas por internet al mismo servidor puede fallar).
  const local = rutaLocal(url);
  let buf = local ? await fs.readFile(local).catch(() => null) : null;
  if (!buf) {
    const r = await fetchFn(url, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`foto ${r.status}`);
    buf = Buffer.from(await r.arrayBuffer());
  }
  const out = await mejorarFoto(buf);
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(archivo, out);
  return out;
}
