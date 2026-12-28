// Las 100 reseñas de punta a punta con Postgres (PRUEBAS_PG_URL): apagado no lee; encendido lee una sola vez, resume y escribe con
// ellas; si Apify no quiere, el mes sale con lo de siempre; y un mes que ya tiene guiones no se toca ni se paga.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import { cien, ia, material } from './ayuda/resenas.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Reseñas de Google en el mes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('resenas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), R = await import('../src/mes/resenas.js'), A = await import('../src/prospectos/automaticos.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  const id = (k) => `ChIJ0123456789abcdefghijk${k}m`;
  for (const k of ['a', 'b', 'c', 'd']) await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ($1,$2,'cafe','z','Café Sol',$3)`, [id(k), `${k.repeat(4)}11`, `tok${k}`]);

  const leidas = [], materiales = [];
  let error = null;
  const lectura = async (n) => { leidas.push(n.folio); if (error) throw new Error(error); return cien(); }, modelo = ia();
  const deps = {
    materialDe: async (n) => ({ ...material(), folio: n.folio }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], escritos: async () => [],
    resenas: (m, n, o) => R.poner(m, n, { ...o, lectura, pedir: modelo.pedir }),
    escribir: async (m, { cuantas, previas }) => { materiales.push(m); return { publicaciones: Array.from({ length: cuantas }, (_, i) => { const k = previas.length + i; return { angulo: 'producto', tema: `t${k}`, fuente: { cita: 'x' }, texto: `Texto ${k}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((k + j) % 6) + 1), pantalla: `P${k}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Ya.' } }; }) }; },
  };
  const log = [], hacer = async (negocio) => { const f = await G.encargar(negocio, { mes: '2027-01' }); return G.preparar(f.id, { deps, solo: 'guiones', log: (x) => log.push(x) }); };
  const guardada = async (n) => (await q('SELECT * FROM prospeccion.resenas_google WHERE negocio_id=$1', [n])).rows[0];

  await t.test('viene apagado: no lee, no paga y escribe con las 3 de siempre', async () => {
    assert.equal((await A.interruptores({ fresco: true })).resenas_100, false);
    const f = await hacer(1);
    assert.equal(f.publicaciones.length, 30); assert.deepEqual(leidas, []); assert.equal(modelo.vio.length, 0);
    assert.equal(materiales.at(-1).resenas.length, 3); assert.equal(materiales.at(-1).dudas, undefined);
  });
  await t.test('encendido: lee una vez, deja el resumen guardado y escribe con 21 reseñas', async () => {
    await A.cambiar('resenas_100', true);
    const f = await hacer(2), g = await guardada(2), m = materiales.at(-1);
    assert.equal(f.publicaciones.length, 30); assert.deepEqual(leidas, ['bbbb11']);
    assert.equal(g.resenas.length, 100); assert.equal(g.resumen.v, R.RESUMEN_V); assert.deepEqual(g.resumen.sinRespuesta.map((x) => x.duda), ['¿Hay que esperar mucho?']);
    assert.equal(m.resenas.length, 21); assert.equal(m.dudas.length, 2);
    assert.match(log.join('\n'), /reseñas leídas: 100[^]*por preguntarle al dueño: ¿Hay que esperar mucho\? \(6\)/);
    const veces = modelo.vio.length;
    await q(`UPDATE prospeccion.meses SET estado='pendiente', publicaciones='[]' WHERE negocio_id=2`); await hacer(2);
    assert.deepEqual(leidas, ['bbbb11'], 'volver a escribirlo no la lee ni la paga otra vez'); assert.equal(modelo.vio.length, veces, 'ni la resume otra vez');
    assert.equal(materiales.at(-1).resenas.length, 21);
  });
  await t.test('un mes que ya tiene guiones ni se lee ni se cambia', async () => {
    const antes = (await q('SELECT publicaciones FROM prospeccion.meses WHERE negocio_id=1')).rows[0].publicaciones;
    await hacer(1);
    assert.deepEqual(leidas, ['bbbb11']); assert.deepEqual((await q('SELECT publicaciones FROM prospeccion.meses WHERE negocio_id=1')).rows[0].publicaciones, antes);
  });
  await t.test('sin saldo en Apify el mes sale con lo de siempre, queda dicho por qué y espera 6 horas para intentar otra vez', async () => {
    error = 'a la cuenta de Apify se le acabó el uso del mes';
    const f = await hacer(3), g = await guardada(3);
    assert.equal(f.publicaciones.length, 30); assert.equal(f.estado, 'pendiente'); assert.equal(materiales.at(-1).resenas.length, 3);
    assert.equal(g.error, error); assert.equal(g.leido_en, null); assert.match(log.at(-1) + log.join('\n'), /no se pudieron leer \(a la cuenta de Apify/);
    const n = { id: 3, place_id: id('c'), folio: 'cccc11' }, veces = leidas.length;
    await R.poner(material(), n, { leer: true, lectura, pedir: modelo.pedir }); assert.equal(leidas.length, veces);
    error = null; await R.poner(material(), n, { leer: true, lectura, pedir: modelo.pedir, ahora: new Date(Date.now() + 7 * 3600e3) });
    assert.equal(leidas.length, veces + 1); assert.equal((await guardada(3)).error, null);
  });
  await t.test('si la IA falla al resumir no se pierde la lectura ni se detiene el mes', async () => {
    const n = { id: 4, place_id: id('d'), folio: 'dddd11' }, m = await R.poner(material(), n, { leer: true, lectura, pedir: async () => { throw new Error('IA caída'); } });
    assert.equal(m.resenas.length, 3); assert.equal((await guardada(4)).resenas.length, 100);
    const veces = leidas.length; assert.equal((await R.poner(material(), n, { lectura, pedir: modelo.pedir })).resenas.length, 21); assert.equal(leidas.length, veces);
  });
  await t.test('un negocio que no está en Google (del chat o de prueba) no se pide', async () => {
    const veces = leidas.length; await R.poner(material(), { id: 9, place_id: 'chat:abc', folio: 'x' }, { leer: true, lectura, pedir: modelo.pedir }); assert.equal(leidas.length, veces);
  });
});
