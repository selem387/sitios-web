// Fotos inventadas para las pruebas de fondo_original.js.
/** Foto con textura (bloques de color distintos) para que solo haya un lugar donde quepa el recorte. */
export async function escena(sharp, w, h, semilla) {
  const d = Buffer.alloc(w * h * 3); let s = semilla;
  const azar = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const g = 9, cols = Math.ceil(w / g), colores = Array.from({ length: cols * Math.ceil(h / g) }, () => [azar() * 255, azar() * 255, azar() * 255]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = colores[Math.floor(y / g) * cols + Math.floor(x / g)]; for (let k = 0; k < 3; k++) d[(y * w + x) * 3 + k] = c[k]; }
  return sharp(d, { raw: { width: w, height: h, channels: 3 } }).blur(1.2).jpeg({ quality: 88 }).toBuffer();
}
/** Lo que hacía rembg: transparente fuera de un óvalo y recortado a lo que queda. */
export async function recorte(sharp, jpg, { x, y, w, h }) {
  const { data } = await sharp(jpg).extract({ left: x, top: y, width: w, height: h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i - w / 2) / (w / 2)) ** 2 + ((j - h / 2) / (h / 2)) ** 2 > 1) data[(j * w + i) * 4 + 3] = 0;
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

