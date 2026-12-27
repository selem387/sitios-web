// Recados del equipo por el bot de revisión: el texto sale igual, a un solo chat, una sola vez, y nunca a otra persona.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Recados por Telegram', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('recados');
  const tel = []; let modo = 'ok';
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (x) => { b += x; }); req.on('end', () => {
    tel.push({ metodo: req.url.split('/').pop(), ...JSON.parse(b || '{}') });
    if (modo === 'corta') return req.socket.destroy();
    res.setHeader('content-type', 'application/json');
    if (modo === 'rechaza') { res.statusCode = 403; return res.end(JSON.stringify({ ok: false, error_code: 403, description: 'bot was blocked' })); }
    res.end(JSON.stringify({ ok: true, result: { message_id: 77, date: 1798372800 } }));
  }); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const archivo = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'recados-')), 'recados.json');
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, TELEGRAM_API_URL: `http://127.0.0.1:${srv.address().port}`, TELEGRAM_REVISION_TOKEN: 'tok', RECADOS_PRIVADOS: archivo });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  t.after(async () => { srv.close(); await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, nombre text)`);
  const { mandarRecados } = await import('../src/prospectos/recados.js'), { migrar } = await import('../src/prospectos/telegram_revision.js');
  const { migrarReporte } = await import('../src/prospectos/reporte_diario.js');
  await migrar(); await migrarReporte();
  const YES = '5500000002', pon = (...l) => fs.writeFile(archivo, JSON.stringify(l)), va = () => mandarRecados({ decir: () => {} });
  const texto = 'Hola, "Yesica".\nToca "Volver a mostrar": listo ✅ & <ya>.';
  await q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular) VALUES (33,'5500000003')`);

  assert.deepEqual(await va(), [], 'sin archivo no manda nada');
  await pon({ id: 'uno-1', cel: YES, texto });
  assert.equal((await va())[0].estado, 'no salió', 'sin ligar no sale, ni a otra persona');
  assert.equal(tel.length, 0);

  await q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular) VALUES (11,'52${YES}')`);
  await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular) VALUES (11,'${YES}')`);
  const dos = await Promise.all([va(), va()]);
  assert.deepEqual(dos.flat().map((x) => x.estado).filter((x) => /aceptado/.test(x)).length, 1, 'dos copias a la vez: sale una');
  await va();
  assert.deepEqual(tel.map((x) => [x.metodo, x.chat_id, x.text]), [['sendMessage', 11, texto]], 'exacto, a un chat, una vez');

  tel.length = 0; modo = 'rechaza'; await pon({ id: 'dos-2', cel: YES, texto });
  assert.equal((await va())[0].estado, 'Telegram lo rechazó');
  modo = 'corta'; await pon({ id: 'tres-3', cel: YES, texto });
  assert.match((await va())[0].estado, /sin confirmar/);
  modo = 'ok'; await va();
  assert.equal(tel.length, 2, 'lo que quedó en duda no se repite solo');

  tel.length = 0; await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular) VALUES (12,'${YES}')`);
  await pon({ id: 'cuatro-4', cel: YES, texto }, { id: 'cinco-5', cel: '123', texto }, { id: 'seis-6', cel: YES, texto: 'x'.repeat(4097) });
  const r = await va();
  assert.deepEqual(r.map((x) => [x.id, x.estado]), [['cuatro-4', 'no salió']], 'dos chats con el mismo número: no adivina');
  await fs.writeFile(archivo, '{mal'); assert.deepEqual(await va(), []);
  assert.equal(tel.length, 0);
});
