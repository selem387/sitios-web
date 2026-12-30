// 21-dic-2026: Sebastián no recuerda de quién es el chat de Telegram de La Trankera y pidió el teléfono. El diagnóstico
// solo lee (base y getChat de Telegram) y deja en el registro lo que hay de ese usuario. Con Postgres real (PRUEBAS_PG_URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('diagnóstico del usuario de Telegram de La Trankera: lee todo, no manda nada y corre una sola vez', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('diagtg');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'diagtg-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const F = await import('../src/panel/fotos_platillos.js');
  const lineas = [];
  const log = console.log;
  console.log = (x, ...r) => { if (String(x).startsWith('[usuario trankera]')) lineas.push(String(x)); else log(x, ...r); };
  const llamadas = [];
  const tgFn = async (metodo, cuerpo) => { llamadas.push({ metodo, cuerpo }); return { first_name: 'Juan', last_name: 'Pérez', username: 'juanp' }; };
  try {
    await edb.migrar();
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'tg-8236955927', canal: 'telegram', metadata: { telegram: { usuario: 'juanp' } } });
    await edb.guardar(id, { brief: { negocio: { nombre: 'La Trankera', arquetipo: 'restaurante', whatsapp: '9991112233' }, marca: { propuestas: { elegido: 'AI', opciones: [{ etiqueta: 'AI', letra: 'AI', paleta: { bg: '#FAF7F0', fg: '#1E3A8A', primary: '#1E3A8A' }, tipografia: { titulos: 'Instrument Serif', cuerpo: 'DM Sans' } }] } } } });
    await edb.q(`INSERT INTO mensajes (entrevista_id, rol, contenido) VALUES ($1,'cliente','hola soy de la trankera'), ($1,'agente','¡Hola!'), ($1,'cliente','mi cel es 9995556677')`, [id]);
    (await S.crearSitioVivo(await edb.obtener(id), {}), (await edb.q(`UPDATE sitios_vivos SET dominio='latrankera.com.mx' WHERE entrevista_id=$1 RETURNING *`, [id])).rows[0]);
    assert.equal(await F.diagnosticoUsuarioTrankeraUnaVez({ tgFn }), true);
    const todo = lineas.join('\n');
    assert.match(todo, /usuario tg-8236955927/);
    assert.match(todo, /mensajes 3 \(cliente 2\) primero 20/);
    assert.match(todo, /primeros .* hola soy de la trankera/);
    assert.match(todo, /con_numero .* 9995556677/);
    assert.match(todo, /"whatsapp":"9991112233"/);
    assert.match(todo, /telegram \{"nombre":"Juan","apellido":"Pérez","usuario":"juanp"/);
    assert.deepEqual(llamadas, [{ metodo: 'getChat', cuerpo: { chat_id: 8236955927 } }], 'a Telegram solo se le pregunta, no se manda nada');
    assert.equal(await F.diagnosticoUsuarioTrankeraUnaVez({ tgFn }), null, 'una sola vez');
  } finally {
    console.log = log;
    await fs.rm(dir, { recursive: true, force: true }); // la base se queda: borrarla a la fuerza rompe los pools de la app
  }
});
