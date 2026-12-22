// Al entrar a websites.timewins.ai (22-dic-2026, Sebastián: "seria inmediatamente despues de loginearte?" → "si"): el equipo cae en
// Negocios y los clientes en el chat de su página. Corre con el middleware y las rutas reales; solo cuentas y la base son falsas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import * as db from '../src/entrevista/db.js';
import { poolFor } from '../src/db.js';
import { middlewareDominios } from '../src/generador/dominios.js';
import { registrarNegocios } from '../src/prospectos/negocios.js';
import { cuentaDe } from '../src/cuentas/index.js';

const HOST = 'websites.timewins.ai';
const CUENTAS = { general: { id: '1', operador: 'general', email: 'g@x.mx' }, operadora: { id: '2', operador: 'asignado', email: 'o@x.mx' }, cliente: { id: '3', operador: null, email: 'c@x.mx' } };
const fetchReal = globalThis.fetch;
let app;
before(() => {
  poolFor(db.DB).query = async (sql) => ({ rows: /FROM dominios_cliente/.test(String(sql)) ? [{ dominio: HOST, modo: 'chat', datos: {} }, { dominio: 'weber.lemoss.co', modo: 'chat', datos: {} }] : [] });
  globalThis.fetch = async (url, o) => {
    assert.match(String(url), /\/v1\/yo$/);
    const u = CUENTAS[String(o.headers.cookie).split('=')[1]];
    return new Response(JSON.stringify(u || {}), { status: u ? 200 : 401, headers: { 'content-type': 'application/json' } });
  };
  app = new Hono();
  app.use('*', middlewareDominios());
  registrarNegocios(app, async (c) => { const cuenta = await cuentaDe(c); return cuenta?.operador ? { cuenta } : { res: c.text('Solo para el equipo', 403) }; }, { leer: async () => [] });
});
after(() => { globalThis.fetch = fetchReal; });
const pide = (ruta, quien, host = HOST) => app.request(ruta, { headers: { host, ...(quien ? { cookie: `tw_sesion=${quien}` } : {}) } });
const esChat = async (r) => { assert.equal(r.status, 200); assert.match(await r.text(), /id="volverLista"/); };

for (const quien of ['general', 'operadora']) {
  test(`equipo (${quien}): de la raíz a Negocios, y Negocios abre`, async () => {
    const r = await pide('/', quien);
    assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/negocios');
    const n = await pide('/negocios', quien);
    assert.equal(n.status, 200); assert.match(await n.text(), /Negocios con propuestas generadas/);
  });
  test(`equipo (${quien}): el chat sigue abriendo con "Nuevo negocio", con su liga y al recargar`, async () => {
    for (const ruta of ['/chat?nuevo=1', '/chat?c=web-abcdef123456', '/chat', '/?c=web-abcdef123456']) await esChat(await pide(ruta, quien));
  });
}
test('cliente con cuenta: llega al chat de su página y no ve la lista', async () => {
  await esChat(await pide('/', 'cliente'));
  await esChat(await pide('/chat', 'cliente'));
  assert.equal((await pide('/negocios', 'cliente')).status, 403);
});
test('sin sesión: manda a entrar y regresa a la raíz, o a la conversación que pidió', async () => {
  const destino = async (ruta) => { const r = await pide(ruta); assert.equal(r.status, 302); const u = new URL(r.headers.get('location')); assert.equal(u.hostname, 'cuentas.timewins.ai'); return u.searchParams.get('destino'); };
  assert.equal(await destino('/'), `https://${HOST}/`);
  assert.equal(await destino('/chat'), `https://${HOST}/`);
  assert.equal(await destino('/chat?c=web-abcdef123456'), `https://${HOST}/chat?c=web-abcdef123456`);
  assert.equal(await destino('/chat?c=https://otro.mx/'), `https://${HOST}/`);
});
test('un dominio que no pide cuenta sigue abriendo el chat en la raíz', async () => { await esChat(await pide('/', null, 'weber.lemoss.co')); });
