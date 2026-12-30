import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { paraVideo, ALTA } from '../src/mes/recorte.js';
import { armarPieza, FOTO_GRANDE, porClave, repartir } from '../src/mes/plantillas.js';

const real = typeof sharp.versions?.vips === 'string'; // fuera del repositorio se prueba sin la librería de imágenes
const foto = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: '#a06030' } }).jpeg().toBuffer();

test('las de celular y las de Instagram se recortan para llenar el video; las anchas, a 4 por 5', { skip: !real && 'necesita sharp' }, async () => {
  let ruta, medida; const guardar = async (r) => { ruta = r; const m = await sharp(await fs.readFile(r)).metadata(); medida = [m.width, m.height]; return 'https://x/recortada.jpg'; };
  for (const [w, h] of [[1600, 2133], [1200, 1600], [1080, 1350], [1200, 1200], [1600, 1200]]) {
    assert.deepEqual(await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(w, h) }), { url: 'https://x/recortada.jpg', entera: { url: 'https://x/a.jpg', ancho: w, alto: h }, ancho: 1080, alto: 1920 });
    assert.deepEqual(medida, [1080, 1920]);
  }
  await assert.rejects(fs.stat(ruta), 'no deja archivos regados');
  ruta = null;
  assert.deepEqual(await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(1080, 1920) }), { ancho: 1080, alto: 1920 });
  for (const [w, h] of [[2400, 900], [640, 640]]) assert.deepEqual(await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(w, h) }), { ancho: w, alto: h }, 'panorámica o muy chica: entera');
  assert.equal(ruta, null);
  // A las muy anchas se les quitan los lados, sin llegar a llenar la pantalla: así ocupan el doble.
  for (const [w, h] of [[1500, 1000], [1600, 900], [1067, 850]]) { const x = await paraVideo({ url: 'https://x/a.jpg' }, { guardar, bajar: () => foto(w, h) }); assert.deepEqual([x.ancho, x.alto, x.entera.ancho], [1080, 1350, w]); assert.deepEqual(medida, [1080, 1350]); }
});

test('las primeras solo usan estilos con la foto a pantalla completa y subtítulos, uno distinto cada una', () => {
  for (const k of FOTO_GRANDE) assert.equal(porClave.get(k).tipo, 'video_spec', k);
  const e = (n) => Array.from({ length: n }, (_, i) => ({ foto: String(i + 1), pantalla: 'x', voz: 'x' }));
  for (const n of [2, 3]) { const l = repartir([1, 2, 3].map(() => ({ escenas: e(n), primera: true })), { fotos: 6, desde: 5 }); assert.equal(new Set(l).size, 3); assert.ok(l.every((k) => FOTO_GRANDE.includes(k))); }
});

test('los estilos que no llenan la pantalla usan la foto completa', () => {
  const m = { nombre: 'Café', giro: 'Cafetería', fotos: [1, 2, 3, 4].map((i) => ({ id: String(i), url: `https://x/v${i}.jpg`, ancho: 1080, alto: 1920, entera: { url: `https://x/${i}.jpg`, ancho: 1200, alto: 1500 } })) };
  const q = { escenas: [1, 2, 3, 4].map((i) => ({ foto: String(i), pantalla: 'Hola', voz: 'Hola a todos.' })), cta: { titulo: 'Ven', accion: 'Ven', voz: 'Ven.' } };
  const de = (k) => JSON.stringify(armarPieza(q, k, m, { colores: [], voz: 'x' }));
  for (const k of FOTO_GRANDE) { assert.match(de(k), /x\/v1\.jpg/, k); assert.doesNotMatch(de(k), /x\/1\.jpg/, k); }
  assert.match(de('tira'), /x\/v1\.jpg/); assert.match(de('motion_rustica'), /x\/v1\.jpg/); assert.match(de('motion_rustica'), /x\/2\.jpg/); assert.doesNotMatch(de('motion_rustica'), /x\/v2\.jpg/);
  for (const k of ['mesa', 'album', 'dividida', 'motion_moderna']) { assert.match(de(k), /x\/1\.jpg/, k); assert.doesNotMatch(de(k), /x\/v1\.jpg/, k); }
});

test('la calle del cierre: completa y con número, o nada', async () => {
  const { calleCorta } = await import('../src/mes/generar.js');
  assert.equal(calleCorta('Calle 59 #538 por 66 y 68, Barrio de Santiago'), 'Calle 59 #538 por 66 y 68'); assert.equal(calleCorta('Calle 47 #474, Centro'), 'Calle 47 #474');
  for (const x of ['Reforma 222', 'Calle 20 124A', 'Calle 60 No. 491', 'C. 60 491', 'C. 59 538 x 66 y 68', 'Av. Insurgentes Sur 1234']) assert.equal(calleCorta(x), x);
  for (const x of ['Calle 47', 'C. 47', '2927+XG Mérida', 'Avenida Andrés García Lavín Número', 'Carretera Mérida-Progreso Kilómetro 14', null]) assert.equal(calleCorta(x), '', String(x));
});

test('las primeras van sin la segunda toma de cerca', () => {
  const m = { nombre: 'Café', giro: 'Cafetería', fotos: [{ id: '1', url: 'https://x/1.jpg' }] }, q = { escenas: [{ foto: '1', pantalla: 'Hola', voz: 'Hola a todos.' }], cta: { titulo: 'Ven', accion: 'Ven', voz: 'Ven.' } };
  assert.equal(armarPieza({ ...q, primera: true }, 'enfoque', m, { colores: [] }).cuerpo.ritmo_visual, 'pausado'); assert.equal(armarPieza(q, 'enfoque', m, { colores: [] }).cuerpo.ritmo_visual, porClave.get('enfoque').ritmo);
});

test('en un salón solo se recortan a pantalla completa las que ya son altas', { skip: !real && 'necesita sharp' }, async () => {
  const de = async (w, h) => (await paraVideo({ url: 'https://x/a.jpg' }, { guardar: async () => 'u', bajar: () => foto(w, h), hasta: ALTA })).alto;
  assert.equal(await de(1200, 1600), 1920); assert.equal(await de(1200, 1200), 1350);
});
