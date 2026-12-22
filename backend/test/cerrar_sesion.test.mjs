// Cerrar sesión en websites.timewins.ai (16-dic-2026). Corre antes de cada despliegue con npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
const { registrarSalir, middlewareSinCache, botonSalir, mismoSitio } = await import('../src/cuentas/salir.js');
const { cuentaDe, olvidarSesion, CUENTAS_URL } = await import('../src/cuentas/index.js');

const HOST = 'websites.timewins.ai';
function appSalir() {
  const llamadas = [];
  const fetcher = async (url, op) => { llamadas.push({ url, op }); return new Response('{}', { status: 200 }); };
  const app = new Hono();
  registrarSalir(app, { fetcher });
  return { app, llamadas };
}
const post = (app, headers) => app.request('/salir', { method: 'POST', headers: { host: HOST, ...headers } });

test('POST /salir desde el mismo sitio: revoca en cuentas, borra la cookie y manda a entrar', async () => {
  const { app, llamadas } = appSalir();
  const r = await post(app, { origin: `https://${HOST}`, cookie: 'tw_sesion=abc123' });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), `${CUENTAS_URL}/?destino=${encodeURIComponent(`https://${HOST}/`)}`);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('clear-site-data'), '"cache"');
  const cookies = r.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  for (const k of cookies) { assert.match(k, /^tw_sesion=;/); assert.match(k, /Max-Age=0/); assert.match(k, /Path=\//); assert.match(k, /HttpOnly/); assert.match(k, /Secure/); }
  assert.ok(cookies.some((k) => /Domain=\.timewins\.ai/.test(k)), 'borra la cookie de todo .timewins.ai');
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].url, `${CUENTAS_URL}/v1/salir`);
  assert.equal(llamadas[0].op.method, 'POST');
  assert.equal(llamadas[0].op.headers.cookie, 'tw_sesion=abc123');
});

test('POST /salir con Referer del mismo sitio también vale', async () => {
  const { app } = appSalir();
  const r = await post(app, { referer: `https://${HOST}/arranque`, cookie: 'tw_sesion=x' });
  assert.equal(r.status, 303);
});

test('POST /salir desde otro sitio o sin origen se rechaza (protección CSRF) y no toca la sesión', async () => {
  for (const h of [{ origin: 'https://malo.example' }, { origin: 'null' }, {}, { referer: 'https://websites.timewins.ai.malo.com/' }]) {
    const { app, llamadas } = appSalir();
    const r = await post(app, { ...h, cookie: 'tw_sesion=abc' });
    assert.equal(r.status, 403, JSON.stringify(h));
    assert.equal(r.headers.getSetCookie().length, 0);
    assert.equal(llamadas.length, 0);
  }
});

test('GET /salir no cierra sesión (una liga o imagen no puede sacar a nadie)', async () => {
  const { app, llamadas } = appSalir();
  const r = await app.request('/salir', { headers: { host: HOST, cookie: 'tw_sesion=abc' } });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/');
  assert.equal(r.headers.getSetCookie().length, 0);
  assert.equal(llamadas.length, 0);
});

test('/salir no existe en dominios de negocios', async () => {
  const { app } = appSalir();
  const r = await app.request('/salir', { method: 'POST', headers: { host: 'timewins.site', origin: 'https://timewins.site' } });
  assert.equal(r.status, 404);
});

test('mismoSitio compara el host exacto', () => {
  const c = (h) => ({ req: { header: (k) => h[k] } });
  assert.equal(mismoSitio(c({ host: HOST, origin: `https://${HOST}` })), true);
  assert.equal(mismoSitio(c({ host: HOST, origin: 'https://otro.timewins.ai' })), false);
});

test('una sesión cerrada ya no vale aquí aunque cuentas tarde en enterarse', async () => {
  const original = globalThis.fetch;
  let preguntas = 0;
  globalThis.fetch = async () => { preguntas++; return new Response(JSON.stringify({ id: 7, email: 'x@y.z' }), { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const c = { req: { header: (k) => (k === 'cookie' ? 'tw_sesion=tok-cerrar-1' : undefined) } };
    assert.equal((await cuentaDe(c))?.id, 7);
    olvidarSesion('tok-cerrar-1');
    assert.equal(await cuentaDe(c), null);
    assert.equal(preguntas, 1, 'no vuelve a preguntar por una sesión cerrada');
  } finally { globalThis.fetch = original; }
});

test('páginas con sesión van sin caché; sin sesión o en otros dominios no se toca', async () => {
  const app = new Hono();
  app.use('*', middlewareSinCache());
  app.get('/html', (c) => c.html('<p>hola</p>'));
  app.get('/json', (c) => c.json({ ok: 1 }));
  app.get('/img', (c) => c.body('x', 200, { 'content-type': 'image/png', 'cache-control': 'max-age=60' }));
  const pide = (ruta, host, cookie) => app.request(ruta, { headers: { host, ...(cookie ? { cookie } : {}) } });
  assert.equal((await pide('/html', HOST, 'tw_sesion=a')).headers.get('cache-control'), 'no-store');
  assert.equal((await pide('/json', HOST, 'tw_sesion=a')).headers.get('cache-control'), 'no-store');
  assert.equal((await pide('/img', HOST, 'tw_sesion=a')).headers.get('cache-control'), 'max-age=60');
  assert.equal((await pide('/html', HOST)).headers.get('cache-control'), null);
  assert.equal((await pide('/html', 'timewins.site', 'tw_sesion=a')).headers.get('cache-control'), null);
});

test('el botón es un formulario POST a /salir y recarga si Atrás saca la página de memoria', () => {
  const h = botonSalir({ clase: 'salir' });
  assert.match(h, /<form method="post" action="\/salir"[^>]*data-salir/);
  assert.match(h, /<button type="submit">Cerrar sesión<\/button>/);
  assert.match(h, /pageshow/);
  assert.match(botonSalir({ oculto: true }), /data-salir hidden/);
});

test('cada pantalla con sesión trae el botón Cerrar sesión', async () => {
  const { paginaChat } = await import('../src/chat/pagina.js');
  const chat = paginaChat();
  assert.match(chat, /data-salir hidden/, 'chat: oculto hasta saber que hay sesión');
  assert.match(chat, /\$\('#salirF'\)\.hidden = false/);
  assert.match(chat, /form="salirF"[^>]*>Cerrar sesión/, 'también dentro de Mis páginas');
  assert.doesNotMatch(chat, /salirLiga'\)\.href/, 'ya no hay liga GET para salir');

  const { paginaNegocios } = await import('../src/prospectos/negocios_pagina.js');
  assert.match(paginaNegocios({ items: [], cuenta: {} }), /action="\/salir"[^>]*data-salir[\s\S]*Cerrar sesión/, 'Negocios');
  const { paginaArranque } = await import('../src/prospectos/arranque.js');
  const cero = { enviadas: 0, abrieron: 0, respondieron: 0, eligieron: 0, liga_de_pago: 0, pagaron: 0 };
  const emb = { total: cero, a_mano: cero, hoy: cero, filas: [] };
  const arr = paginaArranque({ lista: [], emb, quien: 'Sebastián', general: true, tandas: false, plantilla: 'x' });
  assert.match(arr, /action="\/salir"[^>]*data-salir/);

  const E = await import('../src/prospectos/editor.js');
  const n = { folio: 'abc123', nombre: 'Negocio', opciones: [{ n: 1 }] };
  const equipo = E.paginaEditor(n, 1, {});
  assert.match(equipo, /action="\/salir"/);
  assert.match(equipo, /form="salirF" class="b-salir[^"]*">Cerrar sesión/);
  const negocio = E.paginaEditor(n, 1, { negocio: true });
  assert.doesNotMatch(negocio, /Cerrar sesión|\/salir/, 'el editor del negocio no tiene sesión');
});

test('operadores trae el botón', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ id: 1, operador: 'general' }), { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const { paginaOperadores } = await import('../src/cuentas/operadores.js');
    const app = new Hono();
    app.get('/operadores', paginaOperadores);
    const r = await app.request('/operadores', { headers: { host: HOST, cookie: 'tw_sesion=tok-oper' } });
    assert.equal(r.status, 200);
    assert.match(await r.text(), /action="\/salir"[^>]*data-salir/);
  } finally { globalThis.fetch = original; }
});
