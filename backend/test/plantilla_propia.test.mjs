import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PP from '../src/panel/plantilla_propia.js';

test('plantillaDe: solo nombres válidos que existen', () => {
  assert.equal(PP.plantillaDe({ contenido: { plantilla_propia: 'angelesalatorre' } }), 'angelesalatorre');
  assert.equal(PP.plantillaDe({ contenido: { plantilla_propia: '../etc' } }), null);
  assert.equal(PP.plantillaDe({ contenido: { plantilla_propia: 'no-existe' } }), null);
  assert.equal(PP.plantillaDe({ contenido: {} }), null);
});

test('archivoPlantilla: sirve fotos y nunca el index ni rutas raras', () => {
  const a = PP.archivoPlantilla('angelesalatorre', 'hero-bg.jpg');
  assert.equal(a.tipo, 'image/jpeg');
  assert.ok(a.cuerpo.length > 1000);
  assert.equal(PP.archivoPlantilla('angelesalatorre', 'index.html'), null);
  assert.equal(PP.archivoPlantilla('angelesalatorre', '../plantilla_propia.js'), null);
  assert.equal(PP.archivoPlantilla('..', 'hero-bg.jpg'), null);
});

test('renderPropia: sin propiedades queda la página original sin marcas', async () => {
  const html = await PP.renderPropia('angelesalatorre', { props: [], rejilla: '' });
  assert.ok(html.includes('Alatorre'));
  assert.ok(!html.includes('{{ANIO}}'));
  assert.ok(html.includes(String(new Date().getFullYear())));
  assert.ok(!html.includes('id="propiedades"'));
});

test('renderPropia: con propiedades agrega sección y ligas del menú', async () => {
  const html = await PP.renderPropia('angelesalatorre', { props: [{ slug: 'x' }], rejilla: '<div class="rejilla">R</div>', ciudad: 'Guadalajara', previa: true });
  assert.ok(html.includes('id="propiedades"'));
  assert.ok(html.includes('<div class="rejilla">R</div>'));
  assert.ok(html.includes('Guadalajara'));
  assert.equal((html.match(/href="#propiedades"/g) || []).length, 2);
  assert.ok(html.includes('noindex'));
});

test('anclasAPortada lleva las anclas a la portada', () => {
  assert.equal(PP.anclasAPortada('<a href="#inicio">', ''), '<a href="/#inicio">');
  assert.equal(PP.anclasAPortada('<a href="#inicio">', '/s/x'), '<a href="/s/x/#inicio">');
});
