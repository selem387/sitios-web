import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fotosPerdidas, permisoFotos, candadoFotos, restaurarFotos } from '../src/prospectos/fotos_perdidas.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';

const U = 'https://a.mx/chat/archivos/';
const img = (id, alt = '') => `<img alt="${alt}" loading="lazy" src="${U}${id}.jpg" srcset="${U}${id}.jpg?w=480 480w, ${U}${id}.jpg?w=800 800w">`;
// Como la plantilla Bistró de Biggy Burguer: tira de platillos, menú y panel de fotos.
const PAG = `<html><head><style>p{}</style></head><body><div class="bi-caja bi-tira"><figure>${img('perro', 'Hot dog con tocino')}<figcaption>Hot dog con tocino</figcaption></figure><figure>${img('alitas', 'Alitas con salsa y vegetales')}<figcaption>Alitas</figcaption></figure></div><ul><li>Hamburguesas</li><li>Hot dog con tocino</li></ul><aside class="bi-der"><div class="bi-fotos"><figure class="bi-f on">${img('fachada', 'Vista exterior')}</figure><figure class="bi-f">${img('noche', 'Vista nocturna')}</figure><p class="bi-abierto">lunes</p></div></aside></body></html>`;
// Lo que quedó: nombre nuevo, panel vacío y un platillo sin su foto.
const ROTA = PAG.replace(img('fachada', 'Vista exterior'), '').replace(img('noche', 'Vista nocturna'), '').replace(img('perro', 'Hot dog con tocino'), '').replaceAll('Hot dog con tocino', 'Hot Dogs').replace('Hamburguesas', 'Burguers');

test('cuenta las fotos que se fueron, también si la misma sale en otra parte', () => {
  assert.deepEqual(fotosPerdidas(PAG, ROTA), { urls: ['perro', 'fachada', 'noche'].map((x) => `${U}${x}.jpg`), menos: 3 });
  assert.deepEqual(fotosPerdidas(PAG, PAG.replaceAll('Alitas', 'Boneless')), { urls: [], menos: 0 });
  assert.equal(fotosPerdidas(img('a') + img('a'), img('a')).menos, 1);
});

test('permiso para quitar fotos: los pedidos reales de texto no lo dan', () => {
  for (const p of [
    "Cambia 'Hot dog con tocino' por 'Hot Dogs', 'Pasta con pollo empanizado y queso' por 'Pastas', y 'Hamburguesas' por 'Burguers'",
    "Agrega 'Alitas' al menú, en la misma sección donde están las hamburguesas y los combos, con un formato consistente (mismo estilo de tipografía, viñeta o separador que el resto del menú).",
    "elimina la frase 'con salsa y vegetales' en todos los lugares donde aparezca: menú, atributos alt de imágenes y textos descriptivos",
    "quitar la palabra 'bowl' de todo el texto y de los atributos alt de las imágenes",
    "cambia 'Barbacoa deshebrada en plato de madera' por 'Barbacoa' en el texto visible y en el atributo alt de la imagen correspondiente",
    'quita el título "Foto del día"', 'elimina el teléfono de abajo',
  ]) assert.equal(permisoFotos(p), 'no', p);
  for (const p of ['quita Sopa rojiza con carne en taza rayada', 'elimina la sección de galería', 'borra esa foto', 'quita la primera imagen del panel', 'elimínala: saca el platillo de alitas']) assert.equal(permisoFotos(p), 'si', p);
  for (const p of ['cambia las fotos del slider para que llenen', 'pon este logo en el encabezado', 'quita el texto que está sobre la foto']) assert.equal(permisoFotos(p), 'tal_vez', p);
});

test('candado: deja cambiar una foto por otra si se habló de fotos, y no deja perderlas con un cambio de texto', () => {
  assert.match(candadoFotos(PAG, ROTA, "cambia 'Hamburguesas' por 'Burguers'"), /fotos que no se pidió quitar.*3 fotos/);
  assert.equal(candadoFotos(PAG, PAG.replace('Hamburguesas', 'Burguers'), 'x'), null);
  const otra = PAG.replaceAll(`${U}noche`, `${U}nueva`);
  assert.equal(candadoFotos(PAG, otra, 'cambia la foto de noche por esta'), null);
  assert.match(candadoFotos(PAG, otra, "cambia 'Alitas' por 'Boneless'"), /no se pidió quitar/, 'una dirección cambiada sin pedirlo tampoco pasa');
  assert.match(candadoFotos(PAG, ROTA, 'acomoda las fotos en dos columnas'), /quita_fotos/);
  assert.equal(candadoFotos(PAG, ROTA, 'deja solo dos fotos', { declarado: true }), null);
  assert.match(candadoFotos(PAG, ROTA, "cambia 'Hamburguesas' por 'Burguers'", { declarado: true }), /no se pidió/, 'la IA no se da permiso sola');
  assert.equal(candadoFotos(PAG, ROTA, 'quita la sección de fotos'), null);
});

const conArchivo = async (fn) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fp-')), f = path.join(dir, 'AI.html');
  await fs.writeFile(f, PAG);
  try { return await fn(f); } finally { await fs.rm(dir, { recursive: true, force: true }); }
};
// "en la sección del menú" lo manda a la IA; el cambio de texto a secas ya se hace sin ella (texto_literal.js, 26-dic-2026).
const PEDIDO = "Cambia 'Hot dog con tocino' por 'Hot Dogs' y 'Hamburguesas' por 'Burguers' en la sección del menú";
const MALA = { ediciones: [{ buscar: PAG.slice(PAG.indexOf('<aside'), PAG.indexOf('<p class="bi-abierto">')), reemplazar: '<aside class="bi-der"><div class="bi-fotos"><figure class="bi-f on"></figure><figure class="bi-f"></figure>' }, { buscar: '<li>Hamburguesas</li>', reemplazar: '<li>Burguers</li>' }], resumen: 'Cambié los nombres.', quita_fotos: true };

test('editor: si el cambio de texto se lleva fotos, se le regresa a la IA y se guarda el bueno', () => conArchivo(async (f) => {
  const vistos = [];
  const r = await editarHtml(f, PEDIDO, { pedir: async ({ contenido }) => { vistos.push(contenido); return { data: vistos.length === 1 ? MALA : { ediciones: [MALA.ediciones[1]], resumen: 'Cambié el nombre.' } }; } });
  assert.equal(r.ok, true, r.motivo);
  assert.match(vistos[1], /TU INTENTO ANTERIOR FALLÓ[\s\S]*fachada\.jpg/);
  const h = await fs.readFile(f, 'utf8');
  assert.match(h, /Burguers/);
  assert.deepEqual(fotosPerdidas(PAG, h).urls, []);
}));

test('editor: si la IA insiste, la página se queda como estaba y se dice por qué', () => conArchivo(async (f) => {
  let k = 0;
  const r = await editarHtml(f, PEDIDO, { pedir: async () => { k++; return { data: MALA }; } });
  assert.equal(r.ok, false);
  assert.equal(k, 3);
  assert.match(r.motivo, /fotos de la página que no pediste quitar/);
  assert.equal(await fs.readFile(f, 'utf8'), PAG);
  await assert.rejects(fs.access(`${f}.orig`));
}));

test('editor: el mismo cambio de texto a secas no pasa por la IA y no toca ninguna foto', () => conArchivo(async (f) => {
  const r = await editarHtml(f, "Cambia 'Hot dog con tocino' por 'Hot Dogs' y 'Hamburguesas' por 'Burguers'", { pedir: async () => assert.fail('no debe llamar a la IA') });
  assert.equal(r.ok, true, r.motivo);
  const h = await fs.readFile(f, 'utf8');
  assert.doesNotMatch(h, /Hot dog con tocino|Hamburguesas/);
  assert.deepEqual(fotosPerdidas(PAG, h), { urls: [], menos: 0 });
}));

test('editor: pedir que se quite una foto sigue funcionando', () => conArchivo(async (f) => {
  const fig = `<figure class="bi-f">${img('noche', 'Vista nocturna')}</figure>`;
  const r = await editarHtml(f, 'quita la foto de noche', { pedir: async () => ({ data: { ediciones: [{ buscar: fig, reemplazar: '' }] } }) });
  assert.equal(r.ok, true, r.motivo);
  assert.doesNotMatch(await fs.readFile(f, 'utf8'), /noche\.jpg/);
}));

test('regresa las fotos a su lugar y conserva los textos que cambió la operadora', () => {
  const r = restaurarFotos(PAG, ROTA, { sinFrase: ' con salsa y vegetales' });
  assert.equal(r.puestas, 3);
  assert.deepEqual(r.faltan, []);
  assert.match(r.html, /<figure class="bi-f on"><img alt="Vista exterior"[^>]*fachada\.jpg/);
  assert.match(r.html, /<figure><img alt="Hot Dogs"[^>]*perro\.jpg[^>]*><figcaption>Hot Dogs<\/figcaption>/);
  assert.match(r.html, /<li>Burguers<\/li><li>Hot Dogs<\/li>/);
  assert.doesNotMatch(r.html, /Hot dog con tocino/);
  assert.equal(restaurarFotos(PAG, r.html).html, r.html, 'otra vez no cambia nada');
  // Quitaron una tarjeta: no se adivina.
  assert.equal(restaurarFotos(PAG, PAG.replace(/<figure class="bi-f">[\s\S]*?<\/figure>/, '')).puestas, 0);
});
