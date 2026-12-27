// La revisión de Sebastián, un negocio a la vez, de punta a punta con Postgres (PRUEBAS_PG_URL): los mensajes salen a un Telegram de
// mentira y él contesta por el webhook de verdad. Comprueba que nunca hay dos abiertos y que aprobar no toca nada de la operadora ni del negocio.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Revisión de Sebastián, uno por uno', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('dueno');
  // Telegram de mentira: guarda lo que se le manda y contesta como el de verdad.
  const tel = []; let caido = false, n = 100;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (x) => { b += x; }); req.on('end', () => {
    const metodo = req.url.split('/').pop(), cuerpo = b ? JSON.parse(b) : {};
    res.setHeader('content-type', 'application/json');
    if (caido && metodo === 'sendMessage') { res.statusCode = 500; return res.end('{"ok":false,"description":"caído"}'); }
    if (/nota\.oga$/.test(req.url)) return res.end('audio');
    tel.push({ metodo, cuerpo, ruta: req.url });
    res.end(JSON.stringify({ ok: true, result: metodo === 'sendMessage' ? { message_id: ++n } : metodo === 'getFile' ? { file_path: 'voice/nota.oga' } : true }));
  }); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'dueno-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: datos,
    TELEGRAM_API_URL: `http://127.0.0.1:${srv.address().port}`, TELEGRAM_BOT_TOKEN: 'tok', TELEGRAM_CHAT_ID: '123', TELEGRAM_WEBHOOK_SECRET: 'sec' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  t.after(async () => { srv.close(); await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), D = await import('../src/prospectos/revision_dueno.js'), C = await import('../src/calendario/index.js'), A = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/rutas.js');
  await N.migrarNegocios();
  await A.encendido('revision_dueno', { fresco: true });
  const { DIR_PROPUESTAS } = await import('../src/generador/propuestas_html.js');

  const pubs = (k = 30, que = 'Texto') => Array.from({ length: k }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `${que} ${i + 1}`, estado: 'lista' }));
  const alta = async (folio, nombre, { hace = 60, mejoras = true, estado = 'listo', opciones = 6 } = {}) => {
    const ops = Array.from({ length: opciones }, (_, i) => ({ letra: ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE'][i], nombre: `Diseño ${i + 1}` }));
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5) RETURNING id`, [`g-${folio}`, folio, nombre, `tok-${folio}`, JSON.stringify(ops)]))[0];
    await fs.mkdir(path.join(DIR_PROPUESTAS, `tok-${folio}`), { recursive: true });
    for (const o of ops) await fs.writeFile(path.join(DIR_PROPUESTAS, `tok-${folio}`, `${o.letra}.html`), `<!doctype html><html><head><title>${nombre}</title></head><body><h1>${nombre} ${o.letra}</h1></body></html>`);
    const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: nombre, mes: '2027-01', publicaciones: pubs(), flotante: true });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, mejoras, flotante, por_revisar) VALUES ($1,'2027-01',$2,$3,$4, now() - ($5::int * interval '1 minute'), $6, true, true)`, [id, estado, JSON.stringify(pubs()), token, hace, mejoras ? JSON.stringify({ con: ['giro', 'ideas', ...(mejoras === 'viejas' ? [] : ['resenas_100', 'estudio_textos'])] }) : null]);
    return { id, token };
  };
  const uno = await alta('uno111', 'Café Uno', { hace: 90 }), dos = await alta('dos222', 'Tacos Dos', { hace: 60 }), tres = await alta('tres33', 'Pizzas Tres', { hace: 30 });
  await alta('zewrfc', 'Sushi a mano', { hace: 500, mejoras: false }); // sus guiones están escritos a mano: también va, al final
  await alta('viejo1', 'Calendario viejo', { hace: 600, mejoras: false });
  await alta('sinmas', 'Hecho sin todas las mejoras', { hace: 650, mejoras: 'viejas' });
  await alta('hacen1', 'Haciéndose', { estado: 'videos' });
  await alta('pocas1', 'Tres páginas', { opciones: 3 });
  await alta('cola11', 'En la tanda', { hace: 700 });
  const enviado = await alta('envia1', 'Ya enviado', { hace: 800 });
  await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado) VALUES ($1,'whatsapp',0,'manual')`, [enviado.id]);
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('regenera', $1)`, [JSON.stringify({ pasos: ['x'], folios: [], cola: ['cola11'] })]);

  const { Hono } = await import('hono'), app = new Hono(), wrap = (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); };
  (await import('../src/generador/index.js')).registerGeneradorRoutes(app, wrap);
  C.registerCalendarioRoutes(app, wrap);
  const tw = new Hono(); tw.all('*', (c) => R.atender(c, new URL(c.req.url).pathname, '', 'timewins.site'));
  const hook = (u, sec = 'sec') => app.request('/telegram/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': sec }, body: JSON.stringify(u) });
  const enviados = () => tel.filter((x) => x.metodo === 'sendMessage').map((x) => x.cuerpo), ultimo = () => enviados().at(-1), limpiar = () => { tel.length = 0; };
  const botones = (m) => (m.reply_markup?.inline_keyboard || []).flat();
  const tocar = (data, { de = 123, chat = 123 } = {}) => hook({ callback_query: { id: 'c', data, from: { id: de }, message: { chat: { id: chat }, message_id: n } } });
  let mid = 5000;
  const escribir = (text, x = {}) => hook({ message: { message_id: ++mid, chat: { id: 123, type: 'private' }, from: { id: 123 }, text, ...x } });
  const fila = async (id) => (await q('SELECT * FROM prospeccion.revision_dueno WHERE negocio_id=$1', [id]))[0];
  const dia = new Date('2026-12-24T18:00:00Z'), noche = new Date('2026-12-24T09:00:00Z');

  await t.test('en la fila solo están los terminados, en su orden', async () => {
    assert.deepEqual((await D.candidatos()).map((x) => x.folio), ['uno111', 'dos222', 'tres33', 'zewrfc']);
  });
  await t.test('apagado o de noche no manda nada', async () => {
    await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 0);
    await A.cambiar('revision_dueno', true);
    await D.pasadaDueno({ ahora: noche }); assert.equal(enviados().length, 0);
  });
  await t.test('si Telegram falla no se pierde ni se repite: se intenta otra vez después', async () => {
    caido = true; await assert.rejects(D.pasadaDueno({ ahora: dia })); caido = false;
    await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 0, 'todavía no toca');
    await q(`UPDATE prospeccion.revision_dueno SET intento_en = now() - interval '6 minutes'`);
    // Dos servidores a la vez, como en un despliegue: sale uno solo.
    await Promise.all([D.mandarSiguiente(), D.mandarSiguiente(), D.mandarSiguiente()]);
    assert.equal(enviados().length, 1);
    await D.pasadaDueno({ ahora: dia }); await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 1, 'no insiste');
  });
  await t.test('el mensaje trae su nombre y sus dos ligas, que se abren sin cuenta y no cuentan como visita', async () => {
    const m = ultimo();
    assert.equal(String(m.chat_id), '123'); assert.match(m.text, /Café Uno/); assert.deepEqual(botones(m).map((b) => b.text), ['Aprobar']);
    const [pag, cal] = m.text.match(/https?:\/\/\S+/g);
    assert.equal(pag, 'https://timewins.site/p/uno111?eq=1'); assert.match(cal, new RegExp(`/calendario/${uno.token}\\?eq=1$`)); assert.match(m.text, /Sus páginas \(4\)|Sus páginas \(6\)/); assert.match(m.text, /Sus publicaciones \(30\)/); assert.doesNotMatch(m.text, /sin las reseñas/);
    const a = await tw.request(pag), b = await app.request(new URL(cal).pathname + '?eq=1');
    assert.equal(a.status, 200); assert.match(await a.text(), /Café Uno/); assert.equal(b.status, 200); const h = await b.text(); assert.match(h, /Texto 17/); assert.doesNotMatch(h, /Estamos terminando los videos/);
    assert.equal((await q('SELECT count(*)::int c FROM prospeccion.clics'))[0].c, 0); assert.equal((await q('SELECT abierto_en FROM prospeccion.meses WHERE negocio_id=$1', [uno.id]))[0].abierto_en, null);
  });
  await t.test('nadie más puede aprobar ni escribir', async () => {
    limpiar();
    assert.equal((await hook({ callback_query: { data: `rev:ok:${uno.id}` } }, 'otro')).status, 401);
    await tocar(`rev:ok:${uno.id}`, { chat: 999, de: 999 }); await tocar(`rev:ok:${uno.id}`, { de: 777 });
    await hook({ message: { message_id: 1, chat: { id: 999, type: 'private' }, from: { id: 999 }, text: 'aprobado' } });
    assert.equal((await fila(uno.id)).estado, 'enviado'); assert.equal(tel.length, 0);
  });
  await t.test('aprobar: queda solo en su tabla y llega el siguiente, aunque toque dos veces', async () => {
    const foto = async () => JSON.stringify([await q('SELECT * FROM prospeccion.negocios ORDER BY id'), await q('SELECT * FROM prospeccion.meses ORDER BY id'), await q('SELECT * FROM prospeccion.envios ORDER BY id')]), antes = await foto();
    await Promise.all([tocar(`rev:ok:${uno.id}`), tocar(`rev:ok:${uno.id}`)]);
    assert.equal((await fila(uno.id)).estado, 'aprobado');
    const l = enviados(); assert.equal(l.length, 2); assert.match(l[0].text, /Aprobado: Café Uno/); assert.match(l[1].text, /Tacos Dos/);
    assert.ok(tel.some((x) => x.metodo === 'editMessageReplyMarkup'), 'el de antes se queda sin botones');
    assert.equal(await foto(), antes, 'nada cambió para la operadora ni para el negocio');
  });
  await t.test('escribir es pedir un cambio: no aprueba, no trae otro y no se repite', async () => {
    limpiar(); await escribir('ok'); assert.match(ultimo().text, /¿Apruebo Tacos Dos\?/); assert.equal((await fila(dos.id)).estado, 'enviado');
    limpiar(); await escribir('En la opción 2 cambia el título'); const id = mid; await escribir('En la opción 2 cambia el título', { message_id: id });
    assert.equal(enviados().length, 1); assert.match(ultimo().text, /Anotado para Tacos Dos: "En la opción 2 cambia el título"/); assert.deepEqual(botones(ultimo()).map((b) => b.text), ['Aprobar así', 'Dejarlo pendiente y ver el siguiente']);
    const f = await fila(dos.id); assert.equal(f.estado, 'cambios'); assert.equal(f.cambios.length, 1); assert.deepEqual(f.cambios[0].orden, [1, 2, 3, 4]);
    limpiar(); await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 0);
  });
  await t.test('dejarlo pendiente trae el siguiente, y vuelve cuando ya cambió', async () => {
    await tocar(`rev:sig:${dos.id}`); assert.equal(enviados().length, 1); assert.match(ultimo().text, /Pizzas Tres/);
    await fs.appendFile(path.join(DIR_PROPUESTAS, 'tok-dos222', 'AI.html'), '<!-- otro título -->');
    limpiar(); await D.pasadaDueno({ ahora: dia }); assert.ok((await fila(dos.id)).visto); await q(`UPDATE prospeccion.revision_dueno SET visto_en = now() - interval '2 hours' WHERE negocio_id=$1`, [dos.id]);
    await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 0, 'espera a que termine con el que tiene abierto');
    await escribir('Aprobado'); assert.equal((await fila(tres.id)).estado, 'aprobado');
    assert.match(ultimo().text, /Tacos Dos cambió después de lo que pediste/); assert.match(ultimo().text, /- En la opción 2 cambia el título/);
    limpiar(); await tocar(`rev:ok:${dos.id}`); assert.match(ultimo().text, /Sushi a mano/); assert.match(ultimo().text, /Ojo: .*Má K Sushi/); assert.match(ultimo().text, /se hicieron sin las reseñas de Google ni el estudio de su giro/);
  });
  await t.test('nota de voz, y cambiar de opinión sobre uno ya aprobado', async () => {
    limpiar(); await D.atenderMensajeDueno({ message_id: ++mid, chat: { id: 123, type: 'private' }, voice: { file_id: 'v' } }, { transcribir: async (u) => { assert.match(u, /\/chat\/archivos\/[\w-]+\.ogg$/); return { texto: 'quita el logo' }; } });
    assert.match(ultimo().text, /Anotado para Sushi a mano: "quita el logo"/); assert.deepEqual(await fs.readdir(path.join(datos, 'chat')), [], 'el audio no se queda guardado');
    const m = Number((await fila(uno.id)).mensajes[0]); limpiar(); await escribir('mejor cambia la foto', { reply_to_message: { message_id: m } });
    assert.match(ultimo().text, /Anotado para Café Uno.*\n\nLe quité tu aprobación/s); assert.equal((await fila(uno.id)).estado, 'aparte');
    await tocar(`rev:ok:${uno.id}`); assert.equal((await fila(uno.id)).estado, 'aprobado');
  });
  await t.test('sin más terminados lo dice una vez, y el que se termina después llega solo', async () => {
    const z = (await q(`SELECT id FROM prospeccion.negocios WHERE folio='zewrfc'`))[0].id;
    limpiar(); await tocar(`rev:ok:${z}`); assert.match(ultimo().text, /no hay otro terminado/); const k = enviados().length;
    await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, k);
    await escribir('hola'); assert.match(ultimo().text, /no tienes ningún negocio por revisar/);
    await q(`UPDATE prospeccion.config SET valor=$1 WHERE clave='regenera'`, [JSON.stringify({ pasos: ['x'], folios: ['cola11'], cola: [] })]);
    limpiar(); await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 1); assert.match(ultimo().text, /En la tanda/);
    const l = []; await D.bitacoraDueno((x) => l.push(x)); assert.match(l[0], /aprobados 4/);
  });
  await t.test('se apaga una sola vez: no manda nada, no borra nada, y lo que toque o escriba después no aprueba', async () => {
    const id = (await q(`SELECT id FROM prospeccion.negocios WHERE folio='cola11'`))[0].id, antes = await q('SELECT * FROM prospeccion.revision_dueno ORDER BY negocio_id'), m = Number((await fila(id)).mensaje_id);
    limpiar(); assert.equal(await D.apagarDuenoUnaVez(), true); assert.equal(enviados().length, 0); assert.ok(tel.some((x) => x.metodo === 'editMessageReplyMarkup' && x.cuerpo.message_id === m), 'el abierto se queda sin botón');
    assert.deepEqual(await q('SELECT * FROM prospeccion.revision_dueno ORDER BY negocio_id'), antes); assert.equal(await A.encendido('revision_dueno', { fresco: true }), false);
    await alta('nuevo1', 'Terminado después'); await D.pasadaDueno({ ahora: dia }); assert.equal(enviados().length, 0);
    await tocar(`rev:ok:${id}`); assert.match(ultimo().text, /Ya no hace falta que los apruebes.*@revision_websites_bot.*Lo tomo yo/); assert.equal((await fila(id)).estado, 'enviado'); assert.equal(enviados().length, 1);
    limpiar(); await escribir('hola'); await escribir('aprobado', { reply_to_message: { message_id: m } }); assert.equal(enviados().length, 2); for (const x of enviados()) assert.match(x.text, /Ya no hace falta/);
    limpiar(); await escribir('cambia la portada', { reply_to_message: { message_id: m } }); assert.match(ultimo().text, /^Anotado para En la tanda: "cambia la portada"\n\nNo se cambia solo: queda guardado\.$/); assert.equal((await fila(id)).cambios.at(-1).texto, 'cambia la portada'); assert.equal((await fila(id)).estado, 'enviado');
    await A.cambiar('revision_dueno', true); assert.equal(await D.apagarDuenoUnaVez(), false); assert.equal(await A.encendido('revision_dueno', { fresco: true }), true, 'si se prende a mano, un reinicio no la apaga');
  });
});
