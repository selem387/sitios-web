// Más propuestas sin tocar las que ya hay (14-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const { copiarDiseno, bandaSinRepetir, buenasVisibles } = await import('../src/prospectos/mas_propuestas.js');
const { contorno } = await import('../src/generador/opciones/estrellas/estrellas.js');

test('copiarDiseno lleva el diseño al token del negocio, cambia el token y nunca sobreescribe', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mp-'));
  await fs.mkdir(path.join(dir, 'NUEVO')); await fs.mkdir(path.join(dir, 'VIEJO'));
  await fs.writeFile(path.join(dir, 'NUEVO', 'AJ.html'), '<a href="/p/NUEVO/AJ">x</a>');
  await fs.writeFile(path.join(dir, 'NUEVO', 'AG.html'), 'nuevo');
  await fs.writeFile(path.join(dir, 'VIEJO', 'AG.html'), 'editado por la operadora');
  assert.deepEqual(await copiarDiseno(dir, 'NUEVO', 'VIEJO', 'AJ'), ['AJ.html']);
  assert.equal(await fs.readFile(path.join(dir, 'VIEJO', 'AJ.html'), 'utf8'), '<a href="/p/VIEJO/AJ">x</a>');
  assert.deepEqual(await copiarDiseno(dir, 'NUEVO', 'VIEJO', 'AG'), []);
  assert.equal(await fs.readFile(path.join(dir, 'VIEJO', 'AG.html'), 'utf8'), 'editado por la operadora');
});

test('la banda de Estrellas no repite el texto del botón como título', () => {
  const rep = `<div class="eg-banda-txt"><h2 class="eg-tit">${contorno('Ordena ahora')}</h2><a class="eg-pill" href="#">Ordena ahora →</a></div>`;
  const r = bandaSinRepetir(rep, contorno);
  assert.ok(!/<h2 class="eg-tit">[^]*Ordena[^]*<\/h2>/.test(r));
  assert.match(r, /antojó/);
  const promo = `<div class="eg-banda-txt"><h2 class="eg-tit">${contorno('2x1 los martes')}</h2><a class="eg-pill" href="#">Ordena ahora →</a></div>`;
  assert.equal(bandaSinRepetir(promo, contorno), promo);
});

test('buenasVisibles cuenta solo las buenas que no están ocultas', () => {
  const n = { ocultas: [1, 2] };
  const rev = { opciones: [{ numero: 1, ok: true }, { numero: 3, ok: true }, { numero: 4, ok: false }, { numero: 5, ok: true }] };
  assert.deepEqual(buenasVisibles(n, rev).map((o) => o.numero), [3, 5]);
});

test('sinLugaresEnMenu quita el renglón del lugar y deja los platillos', async () => {
  const { sinLugaresEnMenu } = await import('../src/prospectos/mas_propuestas.js');
  const h = '<ul><li class="i"><span>Restaurante La Burg al aire libre</span></li><li class="i"><span>Hamburguesa doble</span></li></ul><figure><img alt="Restaurante La Burg al aire libre"></figure>';
  const r = sinLugaresEnMenu(h, ['Restaurante La Burg al aire libre']);
  assert.equal(r.quitados, 1);
  assert.match(r.html, /Hamburguesa doble/);
  assert.match(r.html, /<img alt="Restaurante La Burg al aire libre">/);
});

import { soloEjemploAProposito } from '../src/prospectos/revision_auto.js';
test('el ejemplo a propósito no cuenta como roto, salvo que además se corte o se tape', () => {
  assert.equal(soloEjemploAProposito("Sección MENÚ con texto 'Ejemplo ilustrativo: aquí va la descripción…' visible en móvil"), true);
  assert.equal(soloEjemploAProposito('Aquí va una foto de tu platillo'), true);
  assert.equal(soloEjemploAProposito('BEBIDA DE TEMPORADA - EJEMPLO ILUSTRATIVO (sobreimpreso en negro, parcialmente visible)'), false);
  assert.equal(soloEjemploAProposito("Logo deformado en todas las vistas"), false);
});
