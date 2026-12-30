// El diagnóstico de Tacuara (30-dic-2026) solo lee: deja en el registro la conversación, los cambios, la letra y el dominio.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('diagnóstico de Tacuara: lee letra, cambios y dominio, no escribe ni manda nada, una sola vez', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('diagtac');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'diagtac-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const D = await import('../src/panel/diag_tacuara.js');
  try {
    await edb.migrar();
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'web-1', canal: 'web', metadata: {} });
    await edb.guardar(id, { brief: { negocio: { nombre: 'Tacuara Arte Urbano', arquetipo: 'servicios' }, marca: { propuestas: { elegido: 'AI', opciones: [{ etiqueta: 'AI', letra: 'AI', paleta: { bg: '#FAF7F0', fg: '#111111', primary: '#1E3A8A', secondary: '#334455', muted: '#EEEEEE', accent: '#AA3300' }, fuentes: { heading: 'Lora', body: 'Inter' } }] } } } });
    await edb.q(`INSERT INTO mensajes (entrevista_id, rol, contenido) VALUES ($1,'cliente','no cambio sigue igual'), ($1,'agente','entra https://x.mx/admin/llave/abc123secreto y ya')`, [id]);
    const sv = await S.crearSitioVivo(await edb.obtener(id), {});
    await edb.q(`UPDATE sitios_vivos SET slug='tacuara-arte-urbano' WHERE id=$1`, [sv.id]);
    const foto = async () => JSON.stringify([(await edb.q('SELECT * FROM sitios_vivos')).rows, (await edb.q('SELECT count(*) FROM avisos')).rows, (await edb.q('SELECT count(*) FROM mensajes')).rows, (await edb.q('SELECT brief FROM entrevistas')).rows]);
    const antes = await foto(), lineas = [];
    const dominio = { registrador: { investigar: async (d) => ({ dominio: d, registrado: true }), revisarApuntado: async () => ({ listo: false }) }, godaddy: { dominioEnCuenta: async () => null }, dns: { registros: async () => { throw new Error('403'); } } };
    assert.equal(await D.diagnosticoTacuaraUnaVez({ dominio, L: (x) => lineas.push(x) }), true);
    const todo = lineas.join('\n');
    assert.match(todo, /msg .* cliente\/texto \| no cambio sigue igual/);
    assert.match(todo, /fuentes /);
    assert.doesNotMatch(todo, /abc123secreto/, 'sin la liga del panel');
    assert.match(todo, /dominio en_cuenta \{"en_cuenta":false\}/);
    assert.match(todo, /dominio registros error 403/);
    assert.equal(await foto(), antes, 'solo lee');
    assert.equal(await D.diagnosticoTacuaraUnaVez({ dominio, L: () => {} }), null, 'una sola vez');
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
