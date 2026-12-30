import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { paraVideo } from '../src/mes/recorte.js';
import { FOTO_GRANDE, porClave, repartir } from '../src/mes/plantillas.js';

const real = typeof sharp.versions?.vips === 'string'; // fuera del repositorio se prueba sin la librería de imágenes
const foto = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: '#a06030' } }).jpeg().toBuffer();

test('las de celular y las de Instagram se recortan para llenar el video; las demás se quedan como están', { skip: !real && 'necesita sharp' }, async () => {
  let ruta, medida; const guardar = async (r) => { ruta = r; const m = await sharp(await fs.readFile(r)).metadata(); medida = [m.width, m.height]; return 'https://x/recortada.jpg'; };
  for (const [w, h] of [[1600, 2133], [1200, 1600], [1080, 1350]]) {
    assert.deepEqual(await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(w, h) }), { url: 'https://x/recortada.jpg', entera: 'https://x/a.jpg', ancho: 1080, alto: 1920 });
    assert.deepEqual(medida, [1080, 1920]);
  }
  await assert.rejects(fs.stat(ruta), 'no deja archivos regados');
  ruta = null;
  for (const [w, h] of [[1080, 1920], [1200, 1200], [1600, 900]]) assert.deepEqual(await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(w, h) }), { ancho: w, alto: h });
  assert.equal(ruta, null);
});

test('las primeras solo usan estilos con la foto a pantalla completa y subtítulos, uno distinto cada una', () => {
  for (const k of FOTO_GRANDE) assert.equal(porClave.get(k).tipo, 'video_spec', k);
  const e = (n) => Array.from({ length: n }, (_, i) => ({ foto: String(i + 1), pantalla: 'x', voz: 'x' }));
  for (const n of [2, 3]) { const l = repartir([1, 2, 3].map(() => ({ escenas: e(n), primera: true })), { fotos: 6, desde: 5 }); assert.equal(new Set(l).size, 3); assert.ok(l.every((k) => FOTO_GRANDE.includes(k))); }
});
