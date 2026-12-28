// El tono propio de punta a punta con Postgres (PRUEBAS_PG_URL) y un extractor de mentiras por HTTP: el mes de un negocio con redes
// comprobadas se escribe con su tono; el de uno sin comprobar, como siempre; y un mes ya hecho no se toca. Los guiones pasan por el
// código de verdad (escribir, revisar, comprobar); solo la IA, el publicador y los videos están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import http from 'node:http';

const PG = process.env.PRUEBAS_PG_URL;
test('Tono propio en el mes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('tono');
  const DEST = ['Máre… se te olvidó tu dosis de felicidad. Sí, tu hamburguesa 🍔👀', 'Se llama UAY. Y sí, viene a hacer su escándalo 🍔🔥', 'Estas bolsas: felices. Tú: hambriento 😭', '¿Un jocho así? Claro que te lo mereces 🌭', 'Tus amigos te van a pedir papas. No les des 🍟']
    .map((texto, i) => ({ fuente: 'instagram', liga: `https://x.mx/${i}`, texto, me_gusta: [400, 50, 40, 60, 45][i], comentarios: 1 }));
  const pedidos = [], ext = http.createServer((q, r) => { pedidos.push([q.url, q.headers['x-api-key']]); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ estado: 'lista', resultado: { destacadas: DEST } })); });
  await new Promise((ok) => ext.listen(0, '127.0.0.1', ok));
  Object.assign(process.env, { DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, EXTRACTOR_URL: `http://127.0.0.1:${ext.address().port}`, EXTRACTOR_API_KEY: 'k' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const G = await import('../src/mes/generar.js'), { escribir, ANGULOS } = await import('../src/mes/guion.js'), { materialDe } = await import('../src/mes/material.js');
  t.after(async () => { ext.close(); await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, redes_estado, redes_datos) VALUES
    ('p1','aaaa11','restaurante','z','Burger Sol','tok1','listo','{"extraccion":"e-1","blog":[]}'), ('p2','bbbb11','restaurante','z','Fonda Luz','tok2','no_coincide','{"extraccion":"e-2"}'), ('p3','cccc11','restaurante','z','Burger Mar','tok3','listo','{"extraccion":"e-3"}')`);

  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' })), num = (k) => String(k).replace(/\d/g, (d) => 'abcdefghij'[d]);
  const sistemas = []; let k = 0;
  const pedir = async (o) => {
    if (o.schema.properties.revision) return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] }, usage: {} };
    sistemas.push(o.system);
    return { usage: {}, data: { publicaciones: Array.from({ length: 4 }, (_, i) => { const j = k++, a = Object.keys(ANGULOS).filter((x) => !['promocion', 'evento', 'resena'].includes(x)); return { angulo: a[j % a.length], tema: `tema ${num(j)}`, inspirada: i ? '' : 'G1', fuente: { cita: 'Burger clásica de la casa' },
      escenas: [0, 1, 2].map((x) => ({ foto: String(((j + x) % 8) + 1), pantalla: `Gancho ${num(j)} ${num(x)}`, voz: `Voz ${num(j)} ${num(x)}` })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos.' },
      texto: `${num(j)} arranca. Una hamburguesa a tiempo arregla casi cualquier martes de oficina, y hasta el tráfico de regreso. #hamburguesas #merida` }; }) } };
  };
  const registro = [], deps = {
    materialDe: async (n) => ({ ...await materialDe(n), fotos: [...fotos], productos: [{ nombre: 'Burger clásica de la casa' }] }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async () => [],
    escribir: (m, o) => escribir(m, { ...o, pedir }), pieza: async (n, ref) => ({ url: `https://pub.mx/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, oir: async () => null, mirar: async () => ({ ok: true, motivos: [] }),
    revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), guardarImagen: async () => 'https://x.mx/portada.jpg',
  };
  const correr = async (id) => { sistemas.length = 0; registro.length = 0; const f = await G.encargar(id, { mes: '2027-02' }); return G.preparar(f.id, { deps, solo: 'guiones', log: (x) => registro.push(x) }); };

  await t.test('viene apagado: no pide la lectura y escribe como siempre', async () => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, redes_estado, redes_datos) VALUES ('p4','dddd11','restaurante','z','Burger Luna','tok4','listo','{"extraccion":"e-1","blog":[]}')`);
    const f = await correr(4);
    assert.equal(f.publicaciones.length, 28); assert.deepEqual(pedidos, []); assert.ok(sistemas.every((s) => !/CÓMO ESCRIBE ESTE NEGOCIO/.test(s))); assert.doesNotMatch(registro.join('\n'), /tono \|/);
    await (await import('../src/prospectos/automaticos.js')).cambiar('tono_propio', true);
  });
  await t.test('con redes comprobadas: pide la lectura guardada, escribe con su tono y parte de ellas sale de lo que más gustó', async () => {
    const f = await correr(1);
    assert.equal(f.publicaciones.length, 28);
    assert.deepEqual(pedidos, [['/v1/extracciones/e-1', 'k']]);
    assert.ok(sistemas.length && sistemas.every((s) => /CÓMO ESCRIBE ESTE NEGOCIO/.test(s) && /G1\. Máre… se te olvidó/.test(s)));
    assert.ok(f.publicaciones.some((p) => p.inspirada === 'G1'));
    assert.match(registro.join('\n'), /tono \| 5 publicaciones de redes; trato tu/); assert.match(registro.join('\n'), /inspiradas en lo que más gusta/);
    assert.equal((await q('SELECT redes_datos FROM prospeccion.negocios WHERE id=1')).rows[0].redes_datos.destacadas.length, 5, 'queda guardada');
  });
  await t.test('con redes que no son suyas: no se pide nada y se escribe como siempre', async () => {
    const f = await correr(2);
    assert.equal(f.publicaciones.length, 28); assert.equal(pedidos.length, 1);
    assert.ok(sistemas.every((s) => !/CÓMO ESCRIBE ESTE NEGOCIO/.test(s))); assert.match(registro.join('\n'), /tono de siempre/);
  });
  await t.test('un mes que ya tiene sus guiones no se reescribe ni se le pide tono', async () => {
    const antes = (await q('SELECT publicaciones FROM prospeccion.meses WHERE negocio_id=1')).rows[0].publicaciones;
    const f = await correr(1);
    assert.equal(sistemas.length, 0); assert.equal(pedidos.length, 1); assert.deepEqual(f.publicaciones.map((p) => p.texto), antes.map((p) => p.texto));
  });
  await t.test('con el extractor caído el mes sale igual', async () => {
    await new Promise((ok) => { ext.close(ok); ext.closeAllConnections(); });
    const f = await correr(3);
    assert.equal(f.publicaciones.length, 28); assert.match(registro.join('\n'), /tono de siempre/);
  });
});
