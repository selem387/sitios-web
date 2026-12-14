import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificar } from '../src/prospectos/fotos_excluir.js';

const a = (id, descripcion, extra = {}) => ({ id, clave: `a${id}`, tipo: 'foto_local', usar: true, analisis: { tipo: 'foto', descripcion }, ...extra });

test('quita contenedores e ilustraciones y deja el resto', () => {
  const r = clasificar([
    a(1, 'Logo', { tipo: 'logo' }), a(2, 'Espagueti verde en contenedores de plástico'), a(3, 'Ilustración de una familia sonriente'),
    a(4, 'Interior con columnas'), a(5, 'Patio con plantas'), a(6, 'Enchiladas en plato blanco'), a(7, 'Terraza con sombrillas'),
  ]);
  assert.deepEqual(r.quitar.map((x) => x.id), [3, 2]);
  assert.equal(r.quedan, 4);
});

test('si quedarían menos de 4 fotos, solo quita ilustraciones', () => {
  const r = clasificar([a(1, 'Pizza en charola de aluminio'), a(2, 'Pasta en recipiente desechable'), a(3, 'Dibujo animado'), a(4, 'Interior'), a(5, 'Terraza')]);
  assert.deepEqual(r.quitar.map((x) => x.id), [3]);
  assert.equal(r.conservadas.length, 2);
});
