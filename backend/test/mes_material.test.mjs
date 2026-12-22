import test from 'node:test';
import assert from 'node:assert/strict';
import { fotosUtiles, publicacionesDe, materialDe, reciente } from '../src/mes/material.js';

const a = (id, x = {}) => ({ id, url: `https://x.mx/${id}.jpg`, tipo: 'foto_local', usar: true, analisis: { tipo: 'foto_producto', descripcion: `foto ${id}`, huella: `h${id}|1|2|3` }, ...x });

test('solo quedan fotos útiles: sin logos, capturas, volantes, malas, repetidas ni las que la operadora quitó', () => {
  const f = fotosUtiles([a(1), a(2, { usar: false }), a(3, { tipo: 'logo' }), a(4, { analisis: { tipo: 'promocion' } }), a(5, { analisis: { tipo: 'foto_local', es_captura: true } }),
    a(6, { analisis: { tipo: 'foto_local', huella: 'h1|9' } }), a(7, { mime: 'video/mp4' }), a(8, { analisis: { tipo: 'foto_local', calidad: 'baja' } }), a(9)]);
  assert.deepEqual(f.map((x) => x.id), ['1', '9']);
});

test('las publicaciones de sus redes llevan fecha y no se repiten', () => {
  const p = publicacionesDe({ redes: { instagram: { ultimas: [{ caption: 'Dos por uno en hamburguesas los martes', timestamp: '2026-12-10T10:00:00Z' }, { texto: 'corto' }] } },
    redes_datos: { blog: [{ texto: 'Dos por uno en hamburguesas los martes', publicada: '2026-01-01' }, { texto: 'Noche de música en vivo con amigos', publicada: '2026-02-01' }] } });
  assert.equal(p.length, 2);
  assert.equal(p[0].fecha, '2026-12-10');
  assert.equal(reciente(p[0], new Date('2026-12-22')), true);
  assert.equal(reciente(p[1], new Date('2026-12-22')), false);
});

test('sin entrevista ni redes no truena y no inventa nada', async () => {
  const m = await materialDe({ folio: 'abcdef', nombre: 'Fonda', redes: null });
  assert.deepEqual([m.productos, m.fotos, m.publicaciones, m.resenas, m.logo], [[], [], [], [], null]);
});
