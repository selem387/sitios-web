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

test('la fecha del día en que se leyeron sus redes no cuenta como fecha de la publicación', () => {
  const p = publicacionesDe({ redes_datos: { en: '2026-12-21T10:00:00Z', blog: [{ texto: 'Mañana Día del padre inauguramos la terraza', publicada: '2026-12-21T09:59:00Z' }, { texto: 'Noche de tacos con todos ustedes', publicada: '2026-11-01' }] } });
  assert.deepEqual(p.map((x) => x.fecha), ['2026-11-01', null]);
});

test('redes sin comprobar o de otro negocio no aportan logo, biografía, fotos ni publicaciones; y si dos horarios chocan no se usa ninguno', async () => {
  const e = { obtener: async () => ({ id: 1, brief: { contacto: { horarios: 'lunes: 14:00–22:00' } } }), assetsDe: async () => [a(1), a(2, { origen: 'redes' }), { id: 3, tipo: 'logo', url: 'https://x.mx/l.png', origen: 'redes' }] };
  const n = { folio: 'zzzzzz', nombre: 'Sushi', entrevista_id: 1, redes: { instagram: { bio: 'Otra sucursal', usuario: 'otro', ultimas: [{ caption: 'Una publicación de alguien más' }] } } };
  const m = await materialDe({ ...n, redes_estado: 'sin_datos' }, e);
  assert.deepEqual([m.logo, m.bio, m.fotos.length, m.publicaciones.length, m.redes.instagram], [null, '', 1, 0, null]);
  assert.equal(m.horarios, 'lunes: 14:00–22:00');
  const s = await materialDe({ ...n, redes_estado: 'listo', redes: { instagram: { bio: 'De jueves a martes (2PM a 10PM)' } } }, e);
  assert.deepEqual([s.horarios, s.fotos.length, s.logo], ['', 2, 'https://x.mx/l.png']);
});

test('vegano solo si lo es: con opciones vegetarianas, o si sus propias publicaciones hablan de carne, no', async () => {
  const con = (brief, n = {}) => materialDe({ folio: 'x', nombre: 'El Lugar', entrevista_id: 1, ...n }, { obtener: async () => ({ id: 1, brief }), assetsDe: async () => [] }).then((m) => m.vegano);
  assert.equal(await con({ oferta: { items: [{ nombre: 'Opciones vegetarianas' }] }, confianza: { testimonios: [{ texto: 'muchas opciones ovo-lactovegetarianas' }] } }), false);
  const b = { oferta: { items: [{ nombre: 'Comida vegana' }] }, confianza: { testimonios: [{ texto: 'rica comida vegana' }] } };
  assert.equal(await con(b), true); assert.equal(await con({}, { tipo: 'Restaurante vegano' }), true);
  const redes = { facebook: { ultimas: [{ texto: 'Pozole rojo de cerdo este fin de semana.' }, { texto: 'Ceviche de la casa con filete de pescado fresco.' }] } };
  assert.equal(await con(b, { redes_estado: 'listo', redes }), false);
});

test('el nombre en mayúsculas y sin acentos de Google sale con ellos', async () => {
  const { conSusAcentos } = await import('../src/mes/material.js');
  assert.equal(conSusAcentos('ESTACION CAFE'), 'ESTACIÓN CAFÉ'); assert.equal(conSusAcentos('Cafe Montejo'), 'Cafe Montejo'); assert.equal(conSusAcentos('SOCO Mérida'), 'SOCO Mérida'); assert.equal(conSusAcentos('24/7'), '24/7'); assert.equal(conSusAcentos(null), ''); assert.equal(conSusAcentos('ESTETICA COLOR'), 'ESTÉTICA COLOR'); assert.equal(conSusAcentos('CAFE DE LA PLAZA'), 'CAFÉ DE LA PLAZA'); for (const x of ['HARD ROCK CAFE', 'THE HAIR SALON', 'NAIL SALON MERIDA', 'INTERNET CAFE', 'SUNSET CAFE', 'TATTOO SALON', 'PET SALON']) assert.equal(conSusAcentos(x), x);
});
