// El chat de Ari hace de chat del publicador (20-dic-2026, Sebastián por voz): "llevar la conversación a la del
// publicador... poniendo como interfaz el chat" y "prefiero que siempre se les pida permiso". Con Postgres real
// (PRUEBAS_PG_URL); el publicador es falso pero manda los mismos eventos firmados que el de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const CHAT = '-8000000000000007';
const SECRETO = 'b'.repeat(64);

function publicadorFalso() {
  const p = { llamadas: [], espera: null };
  p.fetchFn = async (url, o) => {
    const u = new URL(url);
    const b = o?.body ? JSON.parse(o.body) : null;
    p.llamadas.push({ ruta: u.pathname, b, query: u.search });
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.pathname === '/v1/servicio/conexiones/meta/liga') return ok({ cliente_id: 'cli-9', url: 'https://pub.test/meta/1', modo: 'oauth' });
    if (u.pathname === '/v1/servicio/conexiones/tiktok/liga') return ok({ url: 'https://pub.test/tiktok/1' });
    if (u.pathname === '/v1/servicio/planes/meses') return ok({ cliente_id: 'cli-9', plan: { plan: 'diario', vigente_hasta: '2027-01-20T00:00:00Z' } });
    if (u.pathname === '/v1/servicio/chat/abrir') return ok({ chat_id: CHAT, secreto: SECRETO, nuevo: true });
    if (u.pathname === '/v1/servicio/chat/estado') return ok({ espera: p.espera });
    if (u.pathname === '/v1/servicio/chat/mensaje' || u.pathname === '/v1/servicio/chat/boton') return ok({ ok: true });
    return { ok: false, status: 404, json: async () => ({ error: 'ruta' }) };
  };
  return p;
}
const firmar = (cuerpo, s = SECRETO) => crypto.createHmac('sha256', s).update(cuerpo).digest('hex');

test('chat del publicador dentro del chat de Ari: se abre al arrancar, sus propuestas llegan con botones y el cliente decide ahí', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('chatpub');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chatpub-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba', PUBLICADOR_SERVICIO_CLAVE: 'clave-prueba', LIGAS_BASE: 'https://websites.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const R = await import('../src/referidos/index.js');
  const C = await import('../src/referidos/chat_publicador.js');
  const A = await import('../src/entrevista/avisos.js');
  const { Hono } = await import('hono');
  const pub = publicadorFalso();
  try {
    await edb.migrar(); await R.migrar(); await C.migrar();
    // 1) Al arrancar sus publicaciones gratis se abre su chat en el publicador (solo chat web).
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'web-trankera', canal: 'web' });
    await edb.guardar(id, { estado: 'completada', brief: { negocio: { nombre: 'La Trankera' }, contacto: { nombre: 'Luis' }, pago_pagina: { estado: 'pagado', fuente: 'arranque_gratis', monto_centavos: 0 } } });
    await R.alPagar(id, { fetchFn: pub.fetchFn });
    const abrir = pub.llamadas.find((l) => l.ruta === '/v1/servicio/chat/abrir');
    assert.deepEqual(abrir.b, { cliente_id: 'cli-9', externo_id: `websites:${id}`, url: 'https://api.prueba/publicador/chat', nombre: 'Luis' });
    assert.equal(await C.abrirPendientes({ fetchFn: pub.fetchFn }), 0, 'no se abre dos veces');
    const tg = crypto.randomUUID();
    await edb.crear({ id: tg, usuario_id: 'tg-1', canal: 'telegram' });
    assert.equal(await C.abrirChat(await edb.obtener(tg), 'cli-9', { fetchFn: pub.fetchFn }), null, 'Telegram y WhatsApp siguen como estaban');

    // 2) Lo que manda el publicador llega firmado a /publicador/chat; sin firma correcta no entra nada.
    const app = new Hono(); C.rutasChatPublicador(app);
    const mandar = (evento, firma) => { const cuerpo = JSON.stringify({ chat_id: CHAT, cliente_id: 'cli-9', evento }); return app.request('/publicador/chat', { method: 'POST', body: cuerpo, headers: { 'x-publicador-firma': firma ?? firmar(cuerpo) } }); };
    assert.equal((await mandar({ tipo: 'texto', mensaje_id: 1, texto: 'hackeo', botones: [] }, firmar('otro'))).status, 401);
    assert.equal((await mandar({ tipo: 'texto', mensaje_id: 1, texto: 'hackeo', botones: [] }, 'x'.repeat(64))).status, 401);
    assert.equal((await mandar({ tipo: 'imagen', mensaje_id: 2, url: 'https://pub.test/medios/parrillada.jpg', texto: '' })).status, 200);
    const propuesta = { tipo: 'texto', mensaje_id: 3, texto: '📍 Cuenta destino: Facebook La Trankera\n\nParrillada para 4 a 550 🔥', botones: [[{ texto: '✅ Publicar en Facebook La Trankera', datos: 'ap:11111111-2222-3333-4444-555555555555' }], [{ texto: '✏️ Cambiar texto', datos: 'ed:11111111-2222-3333-4444-555555555555' }, { texto: '❌ Rechazar', datos: 're:11111111-2222-3333-4444-555555555555' }]] };
    assert.equal((await mandar(propuesta)).status, 200);
    const lista = await A.desdeChat('web-trankera', 0, await A.ultimoAviso('web-trankera'));
    const foto = lista.find((a) => a.media);
    assert.deepEqual(foto.media, [{ tipo: 'imagen', url: 'https://pub.test/medios/parrillada.jpg' }]);
    const p = lista.find((a) => a.mensaje_pub === 3);
    assert.match(p.texto, /Parrillada para 4/);
    assert.deepEqual(p.botones.map((b) => b.texto), ['✅ Publicar en Facebook La Trankera', '✏️ Cambiar texto', '❌ Rechazar']);
    assert.ok(p.botones.every((b) => /^[0-9a-f]{24}$/.test(b.id) && !('datos' in b)), 'el navegador nunca ve los datos del botón');
    assert.ok(!lista.some((a) => /hackeo/.test(a.texto)));

    // 3) Tocar "Publicar" lo manda al publicador tal cual; otra conversación no puede usar ese botón.
    const ap = p.botones[0].id;
    assert.deepEqual(await C.atenderChat({ usuario_id: 'web-otro', boton: ap }, { fetchFn: pub.fetchFn }), null);
    pub.llamadas.length = 0;
    const r = await C.atenderChat({ usuario_id: 'web-trankera', boton: ap }, { fetchFn: pub.fetchFn });
    assert.equal(r.publicador, true);
    assert.deepEqual(pub.llamadas.find((l) => l.ruta === '/v1/servicio/chat/boton').b, { chat_id: CHAT, datos: 'ap:11111111-2222-3333-4444-555555555555', mensaje_id: 3 });
    // El publicador marca la propuesta como aprobada: el aviso dice a qué mensaje le cambian los botones.
    await mandar({ tipo: 'botones', mensaje_id: 3, botones: [[{ texto: '✅ Aprobada: se publica en unos minutos' }]] });
    await mandar({ tipo: 'aviso', texto: 'Aprobada: sale en unos minutos' });
    const ult = await A.ultimoAviso('web-trankera');
    const nuevos = await A.desdeChat('web-trankera', p.id, ult);
    assert.deepEqual(nuevos.map((a) => a.evento), ['publicador_botones', 'publicador_aviso']);
    assert.deepEqual(nuevos[0].botones, [{ texto: '✅ Aprobada: se publica en unos minutos' }]);
    assert.equal(nuevos[0].mensaje_pub, 3);

    // Abierto en otro celular o después: el historial del servidor trae la propuesta con su marca de aprobada.
    const items = [{ de: 'ari', texto: 'Hola' }, { de: 'ari', texto: propuesta.texto }];
    await C.botonesEnHistorial('web-trankera', items);
    assert.equal(items[1].mpub, 3);
    assert.deepEqual(items[1].botones, [{ texto: '✅ Aprobada: se publica en unos minutos' }]);
    assert.ok(!items[0].botones);

    // 4) Lo que escribe: si el publicador espera su respuesta, va al publicador sin preguntarle a la IA.
    pub.espera = 'publicacion'; pub.llamadas.length = 0;
    let clasificadas = 0;
    const clasificar = async (t) => { clasificadas++; return /publica/i.test(t) ? 'publicador' : 'ari'; };
    const r2 = await C.atenderChat({ usuario_id: 'web-trankera', texto: 'agrega el hashtag LaTrankera' }, { fetchFn: pub.fetchFn, clasificar });
    assert.equal(r2.publicador, true); assert.equal(clasificadas, 0);
    assert.deepEqual(pub.llamadas.find((l) => l.ruta === '/v1/servicio/chat/mensaje').b, { chat_id: CHAT, texto: 'agrega el hashtag LaTrankera', media: [] });
    // Si no espera nada: lo de sus publicaciones va al publicador y lo de su página sigue con Ari.
    pub.espera = null; pub.llamadas.length = 0;
    assert.equal((await C.atenderChat({ usuario_id: 'web-trankera', texto: '¿Cuándo sale mi próxima publicación?', media: [{ tipo: 'imagen', url: 'https://api.prueba/chat/archivos/a.jpg' }] }, { fetchFn: pub.fetchFn, clasificar })).publicador, true);
    assert.deepEqual(pub.llamadas.find((l) => l.ruta === '/v1/servicio/chat/mensaje').b.media, [{ url: 'https://api.prueba/chat/archivos/a.jpg', tipo: 'imagen' }]);
    pub.llamadas.length = 0;
    assert.equal(await C.atenderChat({ usuario_id: 'web-trankera', texto: 'cambia el color del menú de mi página' }, { fetchFn: pub.fetchFn, clasificar }), null);
    assert.ok(!pub.llamadas.some((l) => l.ruta === '/v1/servicio/chat/mensaje'), 'lo de su página no se le manda al publicador');
    // Una conversación sin chat del publicador sigue igual que siempre.
    assert.equal(await C.atenderChat({ usuario_id: 'web-sin-publicador', texto: 'hola' }, { fetchFn: pub.fetchFn, clasificar }), null);
    // Lo que se habló con el publicador queda en el historial de la conversación.
    const hist = (await edb.q(`SELECT rol, contenido FROM mensajes WHERE entrevista_id=$1 ORDER BY id`, [id])).rows.map((m) => `${m.rol}:${m.contenido}`).join('\n');
    assert.match(hist, /agente:📍 Cuenta destino/); assert.match(hist, /cliente:✅ Publicar en Facebook La Trankera/); assert.match(hist, /cliente:agrega el hashtag/);
  } finally {
    await edb.cerrar?.().catch?.(() => {});
  }
});
