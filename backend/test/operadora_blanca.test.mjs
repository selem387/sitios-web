// Alta de Blanca (16-dic-2026): el bot @revision_websites_bot acepta su celular temporal sin quitar los que ya estaban.
import test from 'node:test';
import assert from 'node:assert/strict';
import { esCelularOperadora } from '../src/prospectos/telegram_revision.js';

test('el bot acepta el celular de Blanca y sigue aceptando los de antes', () => {
  const viejo = process.env.PROSPECCION_OPERADORAS_CEL;
  try {
    process.env.PROSPECCION_OPERADORAS_CEL = '525535753914,5544422461';
    for (const cel of ['+52 999 263 2568', '529992632568', '9992632568', '+5215535753914', '5544422461']) assert.equal(esCelularOperadora(cel), true, cel);
    assert.equal(esCelularOperadora('5512345678'), false);
    delete process.env.PROSPECCION_OPERADORAS_CEL;
    assert.equal(esCelularOperadora('9992632568'), true);
    assert.equal(esCelularOperadora('5535753914'), true);
  } finally { if (viejo === undefined) delete process.env.PROSPECCION_OPERADORAS_CEL; else process.env.PROSPECCION_OPERADORAS_CEL = viejo; }
});

const PG = process.env.PRUEBAS_PG_URL;
test('de punta a punta con Postgres: Blanca comparte su número con el bot y queda ligada como operadora', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('blanca');
  process.env.DATABASE_URL = base.url;
  process.env.PROSPECCION_DATABASE_URL = base.url;
  process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  process.env.TELEGRAM_REVISION_TOKEN = 'token-de-prueba';
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  await pool.query(`CREATE SCHEMA IF NOT EXISTS prospeccion`);
  await pool.query(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, nombre text, correo text, telefono text, giro text, estado text, creado timestamptz DEFAULT now())`);
  const T = await import('../src/prospectos/telegram_revision.js');
  const mandados = [];
  const viejo = globalThis.fetch;
  globalThis.fetch = async (url, op) => { mandados.push({ url: String(url), cuerpo: JSON.parse(op.body) }); return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } })); };
  try {
    const contacto = (cel, id = 777) => ({ message: { chat: { id, type: 'private' }, from: { id, first_name: 'Blanca' }, contact: { phone_number: cel, user_id: id } } });
    await T.atenderUpdate(contacto('+52 999 263 2568'), { enviar: async () => {} });
    assert.match(mandados.at(-1).cuerpo.text, /Aquí te van a llegar los mensajes de tus prospectos/);
    const fila = (await pool.query(`SELECT celular, nombre FROM prospeccion.operadoras_tg WHERE chat_id=777`)).rows[0];
    assert.deepEqual(fila, { celular: '9992632568', nombre: 'Blanca' });
    await T.atenderUpdate(contacto('+52 55 1234 5678', 888), { enviar: async () => {} });
    assert.equal(mandados.at(-1).cuerpo.text, 'Este número no está dado de alta.');
    assert.ok(mandados.every((m) => m.url.includes('/bottoken-de-prueba/')));
  } finally {
    globalThis.fetch = viejo;
    delete process.env.TELEGRAM_REVISION_TOKEN;
    await pool.end();
    await (await import('../src/prospectos/db.js')).cerrar?.().catch?.(() => {});
  }
});
