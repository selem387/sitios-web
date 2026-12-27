// Enlaces cortos de timewins.ai para que un cliente conecte sus redes (27-dic-2026). Publicador y cuentas falsos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { rutasConectarCorto, destinoValido, diagnostico, olvidar, URL_LISTO } from '../src/referidos/conectar_corto.js';
import { config } from '../src/config.js';

process.env.PUBLICADOR_SERVICIO_CLAVE ||= 'clave-prueba';
const FB = 'https://publicador.timewins.ai/conectar/AbCdEf123456GhIj';
const YT = 'https://cuentas.timewins.ai/youtube?estado=abc.def.ghi';

function montar({ fb = FB, yt = YT, falla = false } = {}) {
  olvidar();
  const llamadas = [];
  const fetchFn = async (url, o) => {
    const ruta = new URL(url).pathname, b = JSON.parse(o.body);
    llamadas.push({ ruta, b, clave: o.headers['x-servicio'] });
    if (falla) return { ok: false, status: 500, json: async () => ({ error: 'caído' }) };
    if (ruta.endsWith('/meta/liga')) return { ok: true, json: async () => ({ cliente_id: 'cli-9', url: 'https://www.facebook.com/x', url_compartible: fb }) };
    return { ok: true, json: async () => ({ url: yt }) };
  };
  const reloj = { t: 1000 };
  const app = new Hono();
  rutasConectarCorto(app, { fetchFn, agencia: async () => ['general@ejemplo.com'], ahora: () => reloj.t });
  return { app, llamadas, reloj };
}

test('facebook lleva a la página de conexión del publicador y da de alta la empresa una sola vez por su clave', async () => {
  const { app, llamadas } = montar();
  const r = await app.request('/redes/conectar/cherangueran/facebook');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), FB);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.deepEqual(llamadas.map((l) => l.ruta), ['/v1/servicio/conexiones/meta/liga']);
  assert.deepEqual(llamadas[0].b, { externo: { sistema: 'timewins-enlaces', id: 'cherangueran' }, nombre: 'Cheranguerán', agencia_emails: ['general@ejemplo.com'] });
});

test('funciona aunque el publicador se llame por su dirección interna, como en producción', async () => {
  const antes = config.publicadorUrl;
  config.publicadorUrl = 'http://publicador_api:3000';
  try {
    const { app } = montar();
    const r = await app.request('/redes/conectar/cherangueran/facebook');
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), FB);
  } finally { config.publicadorUrl = antes; }
});

test('youtube pide una liga nueva de Google para esa empresa y regresa a timewins.ai', async () => {
  const { app, llamadas } = montar();
  const r = await app.request('/redes/conectar/cherangueran/youtube');
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), YT);
  assert.deepEqual(llamadas[1], { ruta: '/v1/servicio/conexiones/youtube/liga', b: { cliente_id: 'cli-9', volver: URL_LISTO }, clave: process.env.PUBLICADOR_SERVICIO_CLAVE });
});

test('la liga de youtube se renueva antes de los 20 minutos en que vence', async () => {
  const { app, llamadas, reloj } = montar();
  await app.request('/redes/conectar/cherangueran/youtube');
  await app.request('/redes/conectar/cherangueran/youtube');
  assert.equal(llamadas.length, 2);
  reloj.t += 6 * 60000;
  await app.request('/redes/conectar/cherangueran/youtube');
  assert.equal(llamadas.length, 4);
});

test('dos entradas al mismo tiempo no dan de alta la empresa dos veces', async () => {
  const { app, llamadas } = montar();
  const r = await Promise.all(['facebook', 'youtube', 'facebook'].map((x) => app.request(`/redes/conectar/cherangueran/${x}`)));
  assert.deepEqual(r.map((x) => x.status), [302, 302, 302]);
  assert.equal(llamadas.filter((l) => l.ruta.endsWith('/meta/liga')).length, 1);
});

test('clientes o redes fuera de la lista no llaman al publicador', async () => {
  const { app, llamadas } = montar();
  for (const p of ['otro/facebook', 'cherangueran/x', 'cherangueran/tiktok', '__proto__/facebook', 'constructor/youtube']) assert.equal((await app.request(`/redes/conectar/${p}`)).status, 404, p);
  assert.equal(llamadas.length, 0);
});

test('solo redirige a los destinos permitidos', async () => {
  assert.equal(destinoValido('facebook', FB), true);
  assert.equal(destinoValido('youtube', YT), true);
  for (const u of ['https://malo.com/conectar/AbCdEf123456', 'https://publicador.timewins.ai.malo.com/conectar/AbCdEf123456', 'http://publicador.timewins.ai/conectar/AbCdEf123456', 'javascript:alert(1)', '', undefined]) assert.equal(destinoValido('facebook', u), false, String(u));
  const { app } = montar({ yt: 'https://malo.com/youtube?estado=1' });
  assert.equal((await app.request('/redes/conectar/cherangueran/youtube')).status, 503);
});

test('si el publicador falla, lo dice claro y la siguiente vez vuelve a intentar', async () => {
  const { app, llamadas } = montar({ falla: true });
  const r = await app.request('/redes/conectar/cherangueran/facebook');
  assert.equal(r.status, 503);
  assert.match(await r.text(), /Intenta otra vez en unos minutos/);
  await app.request('/redes/conectar/cherangueran/facebook');
  assert.equal(llamadas.length, 2);
});

test('el diagnóstico solo busca, no da de alta', async () => {
  const rutas = [], lineas = [];
  await diagnostico({ log: (l) => lineas.push(l), fetchFn: async (u, o) => { rutas.push([new URL(u).pathname, JSON.parse(o.body).nombre]); return { ok: true, json: async () => ({ empresas: [{ cliente_id: 'a', nombre: 'Cherangueran', conexiones: [{ red: 'facebook', nombre: 'P', estado: 'activa' }] }] }) }; } });
  assert.deepEqual(rutas, [['/v1/servicio/empresas/buscar', 'Cherangue']]);
  assert.match(lineas[0], /1 empresa\(s\).*facebook:P:activa/);
});
