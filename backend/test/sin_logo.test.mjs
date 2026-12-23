import test from 'node:test';
import assert from 'node:assert/strict';
import { elegir } from '../src/prospectos/sin_logo.js';
import { sirveDeLogo, NO_LOGO } from '../src/generador/materiales.js';

const assets = [
  { id: 1, tipo: 'foto_local', usar: true, analisis: { logo: { url: 'x' }, descripcion: 'Letrero amarillo de Crush' } },
  { id: 2, tipo: 'foto_equipo', usar: true, descripcion_ia: "Dos empleados frente al local 'Canul Jr. Alta Costura en Mérida'" },
  { id: 3, tipo: 'foto_producto', usar: true, analisis: { descripcion: 'Hamburguesa vegana' } },
  { id: 4, tipo: 'logo', usar: true, analisis: { tipo: 'logo', logo: { url: 'y' } } },
  { id: 5, tipo: 'foto_local', usar: false, analisis: { logo: { url: 'z' } } },
];

test('Crush: la foto del letrero se queda sin su recorte de logo, el archivo de logo se deja de usar', () => {
  const e = elegir(assets, /canul/i);
  assert.deepEqual(e.logos, [1]);
  assert.deepEqual(e.archivos, [4]);
  assert.deepEqual(e.fotos, [2]);
});

test('Crush: sin texto que buscar no se quita ninguna foto', () => {
  assert.deepEqual(elegir(assets).fotos, []);
});

test('materiales salta el logo de un asset marcado a mano', () => {
  assert.equal(sirveDeLogo({ nota: `de Google · ${NO_LOGO}` }), false);
  assert.equal(sirveDeLogo({ nota: 'de Google' }), true);
  assert.equal(sirveDeLogo({}), true);
});

test('la página usa el nombre corto de la marca si lo tiene; si no, el registrado', async () => {
  const { nombreVisible } = await import('../src/generador/datos_brief.js');
  assert.equal(nombreVisible({ negocio: { nombre: 'Crush Restaurante Mérida', nombre_marca: 'Crush' } }), 'Crush');
  assert.equal(nombreVisible({ negocio: { nombre: 'Café Montejo' } }), 'Café Montejo');
  assert.equal(nombreVisible({}), '');
});

test('el logo que puso la operadora nunca se quita', () => {
  const e = elegir([{ id: 9, tipo: 'logo', usar: true, origen: 'operadora', analisis: { tipo: 'logo' } }, { id: 10, tipo: 'foto_local', usar: true, analisis: { logo: { url: 'z' } } }]);
  assert.deepEqual(e.archivos, []);
  assert.deepEqual(e.logos, [10]);
});
