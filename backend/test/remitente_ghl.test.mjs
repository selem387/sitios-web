// Correo de las operadoras por la subcuenta de Intiviso en GoHighLevel (16-dic-2026, Sebastián eligió GHL).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/prospectos/remitente.js';
import { almacenMemoria } from './remitente.test.mjs';

const JESSICA = 'intiviso.lab@gmail.com';
const msj = { para: 'contacto@tacos.mx', asunto: 'Propuestas', html: '<p>hola</p>' };

function conEnv(vars, fn) {
  const antes = {};
  for (const k of Object.keys(vars)) { antes[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  return Promise.resolve().then(fn).finally(() => { for (const k of Object.keys(antes)) { if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; } });
}

test('GHL de Intiviso: subcuenta 0tvX7sNL9S6q7maOmp6K por omisión, solo manda desde intiviso.com', () => conEnv({ GHL_PIT_INTIVISO: 'pit-prueba', GHL_LOCATION_ID_INTIVISO: undefined, GHL_DOMINIO_INTIVISO: undefined, RESEND_API_KEY: undefined }, async () => {
  assert.equal(R.locationIntiviso(), '0tvX7sNL9S6q7maOmp6K');
  assert.deepEqual(await R.estadoDominio('intiviso.com'), { proveedor: 'ghl', listo: true, estado: 'verified', dominios: ['intiviso.com'] });
  const otro = await R.estadoDominio('jessica-moreno.com');
  assert.equal(otro.listo, false); assert.equal(otro.estado, 'otro_dominio');
  assert.match(R.textoPendiente('dominio', { datos: otro }), /@intiviso\.com/);
}));

test('sin token de GHL no hay proveedor (y nunca cae a la subcuenta de timewins.ai)', () => conEnv({ GHL_PIT_INTIVISO: undefined, RESEND_API_KEY: undefined, GHL_PIT_PROSPECTOS: 'pit-timewins', GHL_LOCATION_ID_PROSPECTOS: 'loc-timewins' }, async () => {
  assert.deepEqual(await R.estadoDominio('intiviso.com'), { proveedor: null, listo: false, estado: 'sin_proveedor' });
}));

test('de punta a punta: el correo al negocio sale por la subcuenta de Intiviso, desde el correo de la operadora', () => conEnv({ GHL_PIT_INTIVISO: 'pit-prueba', GHL_LOCATION_ID_INTIVISO: undefined, GHL_DOMINIO_INTIVISO: undefined }, async () => {
  const almacen = almacenMemoria();
  await almacen.guardar(JESSICA, { correo: 'jessica@intiviso.com', correo_validado: new Date(), nombre: 'Jessica' });
  const llamadas = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, op) => {
    llamadas.push({ url, metodo: op.method, version: op.headers.Version, auth: op.headers.Authorization, body: JSON.parse(op.body) });
    if (url.endsWith('/contacts/upsert')) return { ok: true, json: async () => ({ contact: { id: 'c_1' } }) };
    if (url.endsWith('/conversations/messages')) return { ok: true, json: async () => ({ messageId: 'm_1', emailMessageId: 'e_1' }) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  try {
    const r = await R.enviarComoOperadora(JESSICA, msj, { almacen });
    assert.deepEqual(r, { via: 'ghl', id: 'm_1', desde: 'jessica@intiviso.com' });
  } finally { globalThis.fetch = original; }
  assert.equal(llamadas.length, 2);
  const [c, m] = llamadas;
  assert.equal(c.url, 'https://services.leadconnectorhq.com/contacts/upsert');
  assert.equal(c.auth, 'Bearer pit-prueba');
  assert.equal(c.body.locationId, '0tvX7sNL9S6q7maOmp6K');
  assert.equal(c.body.email, 'contacto@tacos.mx');
  assert.equal(c.body.tags, undefined, 'sin etiquetas: ningún workflow lo toma');
  assert.equal(m.url, 'https://services.leadconnectorhq.com/conversations/messages');
  assert.equal(m.version, '2021-04-15');
  assert.deepEqual(m.body, { type: 'Email', contactId: 'c_1', emailFrom: 'Jessica · Intiviso <jessica@intiviso.com>', emailTo: 'contacto@tacos.mx', subject: 'Propuestas', html: '<p>hola</p>' });
  assert.ok(!JSON.stringify(llamadas).includes('timewins'));
}));

test('operadora con correo de otro dominio: no sale nada y se le explica', () => conEnv({ GHL_PIT_INTIVISO: 'pit-prueba' }, async () => {
  const almacen = almacenMemoria();
  await almacen.guardar(JESSICA, { correo: 'jessica@otrodominio.mx', correo_validado: new Date(), nombre: 'Jessica' });
  const original = globalThis.fetch;
  globalThis.fetch = async () => assert.fail('no debe llamar a GHL');
  try { await assert.rejects(R.enviarComoOperadora(JESSICA, msj, { almacen }), (e) => e.pendiente === 'dominio' && e.datos.estado === 'otro_dominio'); }
  finally { globalThis.fetch = original; }
}));

test('si GHL rechaza, el error sube (el plan B lo reporta y no lo marca como enviado)', () => conEnv({ GHL_PIT_INTIVISO: 'pit-prueba' }, async () => {
  await assert.rejects(R.enviarPorGhl({ from: 'a <a@intiviso.com>', to: ['b@c.mx'], subject: 's', html: 'h' }, { llamar: async () => ({ ok: false, status: 401, json: async () => ({ message: 'scope' }) }) }), /GHL \/contacts\/upsert 401/);
}));

test('Jessica queda con yesica@intiviso.com sin código, y no se pisa si ya validó otro', async () => {
  const datos = new Map();
  const almacen = { leer: async (k) => datos.get(k) || null, guardar: async (k, v) => datos.set(k, { ...(datos.get(k) || {}), ...v }), todos: async () => [...datos.entries()].map(([cuenta, v]) => ({ cuenta, ...v })) };
  const hechos = await R.sembrarRemitentes({ almacen });
  assert.deepEqual(hechos, ['intiviso.lab@gmail.com → yesica@intiviso.com', 'intiviso.lab@gmail.com firma "Yesica"']);
  const r = await R.remitenteDe('intiviso.lab@gmail.com', { almacen });
  assert.equal(r.correo, 'yesica@intiviso.com');
  assert.equal(r.validado, true);
  assert.equal(r.nombre, 'Yesica');
  assert.deepEqual(await R.sembrarRemitentes({ almacen }), []);
  datos.set('intiviso.lab@gmail.com', { correo: 'otra@intiviso.com', correo_validado: new Date() });
  await R.sembrarRemitentes({ almacen });
  assert.equal((await R.remitenteDe('intiviso.lab@gmail.com', { almacen })).correo, 'otra@intiviso.com');
});

test('el correo a negocios queda pendiente mientras Sebastián no lo abra', async () => {
  const S = await import('../src/prospectos/sin_whatsapp.js');
  let llamadas = 0;
  const viejo = globalThis.fetch; globalThis.fetch = async () => { llamadas++; throw new Error('no debía llamar'); };
  try {
    await assert.rejects(S.correoComoOperadora({ nombre: 'X', correo: 'x@negocio.mx', folio: 'f1' }, 'https://l', 'restaurante', 'intiviso.lab@gmail.com', { abierto: async () => false }),
      (e) => e.pendiente === 'espera_sebastian');
    assert.equal(llamadas, 0);
    assert.match(R.textoPendiente('espera_sebastian'), /Sebastián/);
  } finally { globalThis.fetch = viejo; }
});

test('/mi-envio/prueba: solo Sebastián, y el correo de prueba llega a su propio login desde el remitente de Jessica por GHL', async () => {
  const { Hono } = await import('hono');
  const { registrarMiEnvio } = await import('../src/prospectos/mi_envio.js');
  const almacen = almacenMemoria();
  await R.sembrarRemitentes({ almacen });
  const op = async (c) => {
    const k = c.req.header('x-prueba');
    if (!k) return { res: c.text('no', 403) };
    return { cuenta: { email: k, operador: k === 'selem387@gmail.com' ? 'general' : 'operadora' } };
  };
  const mandados = [];
  const app = new Hono();
  registrarMiEnvio(app, op, { almacen, enviarCorreo: async (m) => { mandados.push(m); return { id: 'm_9' }; },
    dominio: async (d) => ({ proveedor: 'ghl', listo: d === 'intiviso.com', estado: 'verified', dominios: ['intiviso.com'] }) });
  const form = (quien) => ({ method: 'POST', headers: { 'x-prueba': quien, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ cuenta: 'intiviso.lab@gmail.com' }).toString() });
  // Otra operadora no puede probar el remitente de Jessica.
  let res = await app.request('/mi-envio/prueba', form('blanca@timewins.site'));
  assert.match(decodeURIComponent(res.headers.get('location')), /Solo puedes mandar la prueba de tu propio correo/);
  assert.equal(mandados.length, 0);
  // Jessica sí puede probar el suyo, y le llega a Sebastián, no a ella.
  const suya = await (await app.request('/mi-envio', { headers: { 'x-prueba': 'intiviso.lab@gmail.com' } })).text();
  assert.match(suya, /Mandar una prueba a selem387@gmail\.com/);
  res = await app.request('/mi-envio/prueba', form('intiviso.lab@gmail.com'));
  assert.match(decodeURIComponent(res.headers.get('location')), /Te mandé la prueba a selem387@gmail\.com desde yesica@intiviso\.com/);
  assert.equal(mandados.length, 1);
  assert.deepEqual(mandados[0].to, ['selem387@gmail.com']);
  mandados.length = 0;
  const html = await (await app.request('/mi-envio', { headers: { 'x-prueba': 'selem387@gmail.com' } })).text();
  assert.match(html, /yesica@intiviso\.com/);
  assert.match(html, /Mandarme una prueba/);
  res = await app.request('/mi-envio/prueba', form('selem387@gmail.com'));
  assert.match(decodeURIComponent(res.headers.get('location')), /Te mandé la prueba a selem387@gmail\.com desde yesica@intiviso\.com por GoHighLevel/);
  assert.equal(mandados.length, 1);
  assert.deepEqual(mandados[0].to, ['selem387@gmail.com']);
  assert.match(mandados[0].from, /<yesica@intiviso\.com>$/);
});

test('el remitente de Jessica se lee "Yesica · Intiviso" aunque antes tuviera "Jessica", y respeta otro nombre que ella ponga', async () => {
  const almacen = almacenMemoria();
  await almacen.guardar('intiviso.lab@gmail.com', { correo: 'yesica@intiviso.com', correo_validado: new Date(), nombre: 'Jessica' });
  await R.sembrarRemitentes({ almacen });
  const mandados = [];
  const r = await R.enviarComoOperadora('intiviso.lab@gmail.com', { para: 'selem387@gmail.com', asunto: 'x', html: '<p>x</p>' },
    { almacen, dominio: async () => ({ proveedor: 'ghl', listo: true, estado: 'verified' }), enviar: async (m) => { mandados.push(m); return { id: 'm' }; } });
  assert.equal(mandados[0].from, 'Yesica · Intiviso <yesica@intiviso.com>');
  assert.equal(r.desde, 'yesica@intiviso.com');
  await R.guardarNombre('intiviso.lab@gmail.com', 'Yesi M.', { almacen });
  await R.sembrarRemitentes({ almacen });
  assert.equal((await R.remitenteDe('intiviso.lab@gmail.com', { almacen })).nombre, 'Yesi M.');
});
