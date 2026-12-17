import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parecido, parecidoSecuencia, masParecida, esNueva, EXISTENTES, UMBRAL, esqueletoDe } from '../src/generador/esqueleto.js';
import { OPCIONES } from '../src/generador/opciones/registro.js';

const base = { portada: 'foto_completa_texto_encima', navegacion: 'barra_arriba_logo_y_menu', bloques: ['tarjetas_en_rejilla', 'zigzag_foto_y_texto', 'testimonios_en_tarjetas', 'mapa_y_contacto', 'pie'] };

test('las 73 plantillas de antes del 13-dic cuentan como existentes; una nueva no', () => {
  assert.equal(EXISTENTES.size, 73);
  const nombres = new Set(OPCIONES.map((o) => o.nombre));
  for (const n of EXISTENTES) assert.ok(nombres.has(n), `${n} está en EXISTENTES y no es una opción`);
  // Las 73 de antes tienen índice 0–72; las hechas después (desde la 73, CD Pizarra) son nuevas y se les mide el esqueleto.
  for (const o of OPCIONES) assert.equal(EXISTENTES.has(o.nombre), o.indice < 73, `${o.nombre} (${o.letra}, índice ${o.indice})`);
  assert.equal(esNueva('una-plantilla-nueva'), true);
});

test('mismo esqueleto con otros colores repite la estructura', () => {
  assert.equal(parecido(base, { ...base }), 1);
  assert.ok(parecido(base, { ...base, bloques: [...base.bloques.slice(0, 4), 'formulario', 'pie'] }) >= UMBRAL);
});

test('otra portada y otro orden de secciones ya no repite', () => {
  const otra = { portada: 'texto_grande_sin_foto', navegacion: 'menu_lateral_fijo', bloques: ['linea_de_tiempo', 'galeria_mosaico', 'pasos_numerados', 'acordeon_preguntas', 'pie'] };
  assert.ok(parecido(base, otra) < UMBRAL);
  assert.ok(parecido(base, { ...base, portada: 'collage_de_fotos', bloques: [...base.bloques].reverse() }) < UMBRAL);
});

test('parecidoSecuencia y masParecida', () => {
  assert.equal(parecidoSecuencia([], []), 1);
  assert.equal(parecidoSecuencia(['a', 'b'], ['c']), 0);
  const m = masParecida(base, [{ nombre: 'x', esqueleto: { ...base, portada: 'otra' } }, { nombre: 'y', esqueleto: base }, { nombre: 'z', esqueleto: null }]);
  assert.deepEqual(m, { nombre: 'y', parecido: 1 });
  assert.equal(masParecida(base, []), null);
});

test('sin capturas no hay esqueleto', async () => {
  assert.equal(await esqueletoDe('http://x', { capturar: async () => [], pedirJSON: async () => base }), null);
});
