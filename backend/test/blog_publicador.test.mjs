import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Contra Postgres real si hay PRUEBAS_PG_URL (en GitHub siempre); sin él se salta.
const PG = process.env.PRUEBAS_PG_URL;
const SECRETO = 'secreto-de-prueba';
const firmar = (t) => crypto.createHmac('sha256', SECRETO).update(t).digest('hex');
const aviso = (d) => JSON.stringify({ evento: 'publicacion.publicada', datos: { estado: 'publicada', grupo: 'g1', medios: [{ url: 'https://cdn.x/1.jpg', tipo: 'imagen' }], publicada: '2026-12-16T18:00:00Z', ...d } });

test('lo publicado en Facebook e Instagram entra como una sola entrada al blog del sitio, con su firma', { skip: !PG }, async () => {
  const { default: pg } = await import('pg');
  const cli = new pg.Client({ connectionString: PG });
  await cli.connect();
  try {
    await cli.query('DROP SCHEMA IF EXISTS prueba_blog CASCADE; CREATE SCHEMA prueba_blog; SET search_path TO prueba_blog');
    await cli.query(`CREATE TABLE sitios_vivos (id int PRIMARY KEY, estado text, publicador jsonb)`);
    await cli.query(`INSERT INTO sitios_vivos VALUES (14,'activo',$1),(15,'activo','{}')`, [{ blog_secreto: SECRETO }]);
    const B = await import('../src/panel/blog.js');
    const q = (s, p) => cli.query(s, p);
    const invalidados = [];
    const mandar = (id, t, f = firmar(t)) => B.avisoDeSitio(id, t, f, { q, invalidar: (x) => invalidados.push(x) });
    const fb = aviso({ id: 'a', red: 'facebook', texto: 'Hoy hay empanadas argentinas recién horneadas en Francisco de Montejo.', permalink: 'https://facebook.com/1' });
    const ig = aviso({ id: 'b', red: 'instagram', texto: 'Empanadas argentinas recién horneadas. #merida', permalink: 'https://instagram.com/p/1' });
    assert.equal((await mandar(14, fb, 'mala')).status, 401);
    assert.equal((await mandar(15, fb)).status, 401, 'un sitio sin secreto no acepta avisos');
    assert.equal((await mandar('x', fb)).status, 404);
    assert.deepEqual((await mandar(14, fb)).cuerpo, { sitio_id: 14, nuevas: 1 });
    assert.deepEqual((await mandar(14, ig)).cuerpo, { sitio_id: 14, nuevas: 0 });
    const filas = (await cli.query('SELECT texto, redes FROM blog_entradas')).rows;
    assert.equal(filas.length, 1);
    assert.match(filas[0].texto, /Francisco de Montejo/);
    assert.deepEqual(filas[0].redes.map((r) => r.red), ['facebook', 'instagram']);
    assert.deepEqual(invalidados, [14, 14]);
    const otro = JSON.stringify({ evento: 'publicacion.error', datos: {} });
    assert.equal((await mandar(14, otro)).cuerpo.ignorado, 'publicacion.error');
  } finally { await cli.query('DROP SCHEMA IF EXISTS prueba_blog CASCADE').catch(() => {}); await cli.end(); }
});
