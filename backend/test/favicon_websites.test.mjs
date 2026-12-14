import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
const { ponerFavicon, middlewareFavicon, LINK_ICONO } = await import('../src/chat/favicon_websites.js');

test('ponerFavicon agrega el ícono solo si la página no trae uno', () => {
  assert.equal(ponerFavicon('<html><head><title>x</title></head></html>'), `<html><head>${LINK_ICONO}<title>x</title></head></html>`);
  const propio = '<html><head><link rel="icon" href="/logo.png"></head></html>';
  assert.equal(ponerFavicon(propio), propio);
});

test('el middleware lo pone en websites.timewins.ai y no en rutas de negocio ni en otros dominios', async () => {
  const app = new Hono();
  app.use('*', middlewareFavicon());
  app.get('*', (c) => c.html('<html><head></head><body>hola</body></html>'));
  const pide = (host, ruta) => app.request(ruta, { headers: { host } }).then((r) => r.text());
  assert.match(await pide('websites.timewins.ai', '/arranque'), /rel="icon"/);
  assert.match(await pide('websites.timewins.ai', '/editor/abc/1'), /rel="icon"/);
  assert.doesNotMatch(await pide('websites.timewins.ai', '/p/abc/1'), /rel="icon"/);
  assert.doesNotMatch(await pide('timewins.site', '/p/abc/1/editar'), /rel="icon"/);
});
