import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarMaterial, completarMaterial } from '../src/generador/validar_material.js';

// Regla dura (8-dic-2026, caso La Trankera): un menú leído va en HTML; su imagen no se vuelve a meter en una galería.
test('el menú leído no cuenta como material sin usar ni se agrega a la galería', () => {
  const mat = { usables: [{ clave: 'm1', tipo: 'menu', urls: ['https://x/menu1.jpg'] }, { clave: 'f1', tipo: 'foto_local', urls: ['https://x/local.jpg'] }], menus_leidos: [{ url: 'https://x/menu1.jpg' }] };
  const html = '<html><body><main><section id="menu"><ul><li>Empanada $50</li></ul></section></main></body></html>';
  assert.deepEqual(validarMaterial(html, mat).map((f) => f.clave), ['f1']);
  assert.ok(!completarMaterial(html, mat).html.includes('menu1.jpg'));
});

test('un menú que no se pudo leer sigue contando como material que debe aparecer', () => {
  const mat = { usables: [{ clave: 'm1', tipo: 'menu', urls: ['https://x/menu1.jpg'] }], menus_leidos: [] };
  assert.deepEqual(validarMaterial('<main></main>', mat).map((f) => f.clave), ['m1']);
});
