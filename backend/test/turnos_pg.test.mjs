// Los negocios libres, de punta a punta con Postgres (PRUEBAS_PG_URL): los mensajes salen a un Telegram de mentira y las cuatro personas
// contestan por el webhook de verdad. Comprueba que a todos les llega, que se lo queda uno solo, que quien llega tarde puede ver otro,
// que un reinicio no repite nada y que ningún negocio recibe ni se aprueba nada.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const PG = process.env.PRUEBAS_PG_URL;
const d = (s) => new Date(s);

test('Negocios libres para todo el equipo', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('turnos');
  const tel = []; let falla = null, n = 100;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (x) => { b += x; }); req.on('end', () => {
    const metodo = req.url.split('/').pop(), cuerpo = b ? JSON.parse(b) : {}, f = falla?.(metodo, cuerpo);
    if (f === 'corta') { tel.push({ metodo, cuerpo, cortado: true }); return req.socket.destroy(); }
    res.setHeader('content-type', 'application/json');
    if (f) { res.statusCode = f; return res.end(JSON.stringify({ ok: false, error_code: f, description: 'no' })); }
    tel.push({ metodo, cuerpo, id: metodo === 'sendMessage' ? ++n : undefined });
    res.end(JSON.stringify({ ok: true, result: metodo === 'sendMessage' ? { message_id: n } : true }));
  }); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`,
    TELEGRAM_API_URL: `http://127.0.0.1:${srv.address().port}`, TELEGRAM_REVISION_TOKEN: 'tok', PROSPECCION_OPERADORAS_CEL: '525500000002',
    PROSPECCION_REPORTE_CEL: '5527069296:Sebastián,5500000001:Yesica,5500000003:Giancarlo' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  t.after(async () => { srv.close(); await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  const T = await import('../src/prospectos/turnos.js'), A = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/telegram_revision.js'), S = await import('../src/prospectos/asignacion.js');
  await T.migrarTurnos();

  const YES = 11, GIA = 33, BLA = 55, SEB = 44, NOM = { [YES]: 'Yesica', [GIA]: 'Giancarlo', [BLA]: 'Blanca', [SEB]: 'Sebastián' };
  const BLANCA = 'blanca.banderasrogel95@gmail.com', INTIVISO = 'intiviso.lab@gmail.com', GENERAL = 'selem387@gmail.com';
  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })));
  let orden = 0;
  const CON = ['resenas_100', 'estudio_textos'], pubs = JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, estado: 'lista' })));
  const alta = async (folio, nombre, { mes = 'listo', con = CON, opciones = ops, asignado = null, prueba = false } = {}) => {
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, asignado_a, prueba) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5,$6,$7) RETURNING id`, [`g-${folio}`, folio, nombre, `tok-${folio}`, opciones, asignado, prueba]))[0];
    if (mes) await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, mejoras) VALUES ($1,'2027-01',$2,$3,$4, '2026-12-20T00:00:00Z'::timestamptz + $5::int * interval '1 minute', $6)`, [id, mes, pubs, `cal-${folio}`, ++orden, con && JSON.stringify({ con })]);
    return id;
  };
  const on = { turnos: true }, pasa = (x, prendidos = on) => { mock.timers.setTime(+d(x)); return T.pasada({ ahora: d(x), prendidos }); };
  // Los botones usan la hora de verdad: aquí es la de la última pasada, para que quién tomó antes no dependa del día en que corre la prueba.
  mock.timers.enable({ apis: ['Date'], now: +d('2026-12-28T06:00:00Z') });
  const salen = () => tel.filter((x) => x.metodo === 'sendMessage').map((x) => ({ a: NOM[x.cuerpo.chat_id], texto: x.cuerpo.text, id: x.id, botones: (x.cuerpo.reply_markup?.inline_keyboard || []).flat() }));
  const limpiar = () => { tel.length = 0; }, ofertas = () => salen().filter((m) => /^Negocio libre: /.test(m.texto)).map((m) => [m.a, m.texto.match(/libre: (.*)/)[1]]);
  // Contesta por el webhook del bot, como Telegram.
  const { Hono } = await import('hono'), app = new Hono();
  app.post('/telegram/revision/webhook', async (c) => { if (c.req.header('x-telegram-bot-api-secret-token') !== R.SECRETO()) return c.json({}, 401); await R.atenderUpdate(await c.req.json(), { enviar: () => { throw new Error('a un negocio no se le manda nada'); } }); return c.json({ ok: true }); });
  const tocar = (chat, dato, { de = chat, id = 1, sec = R.SECRETO() } = {}) => mock.timers.setTime(Date.now() + 1000) || app.request('/telegram/revision/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': sec }, body: JSON.stringify({ callback_query: { id: 'c', data: dato, from: { id: de }, message: { chat: { id: chat }, message_id: id } } }) });
  const de = async (folio) => (await q('SELECT asignado_a FROM prospeccion.negocios WHERE folio=$1', [folio]))[0].asignado_a;
  const libre = async (folio) => (await q('SELECT r.* FROM prospeccion.libres r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE n.folio=$1', [folio]))[0];
  const dato = async (folio) => { const r = await libre(folio); return `tur:t:${r.negocio_id}:${r.vez}`; };
  const TODOS = ['Yesica', 'Giancarlo', 'Blanca', 'Sebastián'], quitados = () => tel.filter((x) => x.metodo === 'editMessageReplyMarkup' && !x.cuerpo.reply_markup.inline_keyboard.length).map((x) => [x.cuerpo.chat_id, x.cuerpo.message_id]);

  await alta('uno111', 'Café Uno');
  // Los que todavía no están terminados: sin publicaciones, haciéndose, hechos sin todas las mejoras, en la fila de los que se rehacen, con pocas páginas.
  await alta('sinpub', 'Sin publicaciones', { mes: null }); await alta('hacen1', 'Haciéndose', { mes: 'videos' }); await alta('viejo1', 'Hecho antes de las mejoras', { con: null }); await alta('sinmas', 'Sin reseñas', { con: ['giro', 'estudio_textos'] });
  await alta('cola11', 'Se va a rehacer'); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('regenera', $1)`, [JSON.stringify({ pasos: ['x'], folios: ['cola11'], cola: ['cola11'], pausa: 'espera las mejoras 3 y 5' })]);
  await alta('pocas1', 'Tres páginas', { opciones: JSON.stringify(JSON.parse(ops).slice(0, 3)) });
  await alta('deotra', 'Ya de alguien', { asignado: 'ana@x.mx' });
  const ya = await alta('yamand', 'Ya enviado'); await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado) VALUES ($1,'whatsapp',0,'manual')`, [ya]);
  await q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular) VALUES (${YES}, '5500000002')`);
  await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular, nombre) VALUES (${SEB}, '5527069296', 'Sebastián')`);
  const foto = async () => JSON.stringify([await q('SELECT id, propuestas_aprobadas_en, recorrido, revision_estado, estado FROM prospeccion.negocios ORDER BY id'), await q('SELECT * FROM prospeccion.envios'), await q('SELECT * FROM prospeccion.meses ORDER BY id')]);

  await t.test('nace apagado, y de noche, en fin de semana o en día de descanso no sale nada', async () => {
    assert.equal(await A.encendido('turnos', { fresco: true }), false); assert.equal(await A.encendido('turnos_prueba'), false);
    assert.equal(await T.pasada({ ahora: d('2026-12-28T15:00:00Z') }), null); assert.equal((await q('SELECT 1 FROM prospeccion.libres')).length, 0);
    for (const x of ['2026-12-25T18:00:00Z', '2026-12-27T18:00:00Z', '2026-12-28T14:00:00Z']) await pasa(x);
    assert.equal(tel.length, 0);
  });
  await t.test('quién puede recibir: sin Telegram o sin cuenta no le llega, y se dice qué le falta', async () => {
    const x = await T.quienes();
    assert.deepEqual(x.listas.map((p) => p.clave), ['intiviso', 'sebastian']); assert.deepEqual((await T.personas()).map((p) => p.nombre), ['Yesica', 'Giancarlo', 'Blanca', 'Sebastián']);
    assert.deepEqual(x.faltan, [{ nombre: 'Giancarlo', falta: 'no ha compartido su número con el bot y no tiene cuenta de operador' }, { nombre: 'Blanca', falta: 'no ha compartido su número con el bot' }]);
    const l = []; await T.bitacoraTurnos((y) => l.push(y)); assert.match(l[0], /les llega a: Yesica, Sebastián; faltan: Giancarlo/); assert.match(l[1], /sin nadie ahora: uno111;/);
  });
  const comparte = (chat, cel) => R.atenderUpdate({ message: { chat: { id: chat, type: 'private' }, from: { id: chat, first_name: 'X' }, contact: { phone_number: cel, user_id: chat } } }, { enviar: () => { throw new Error('no'); } });
  await t.test('se enciende una sola vez y sin mandar nada; al compartir su número, el bot le dice lo que le va a llegar', async () => {
    limpiar(); await A.cambiar('turnos_prueba', true); await T.encenderTurnosUnaVez(); let v = await A.interruptores({ fresco: true }); assert.equal(v.turnos, true); assert.equal(v.turnos_prueba, false); assert.equal(tel.length, 0);
    // Blanca comparte el suyo.
    await comparte(BLA, '+52 999 263 2568'); assert.equal(salen().length, 1); assert.match(salen()[0].texto, /mensajes de tus prospectos/); assert.match(salen()[0].texto, /Blanca, aquí te van a llegar los negocios libres, de lunes a viernes de 9 a 19 h de Mérida\.\n\nToca "Lo tomo yo"/); assert.doesNotMatch(salen()[0].texto, /reporte/);
    // El celular propio de Yesica queda registrado, pero no le llega doble. Un extraño no entra.
    limpiar(); await comparte(66, '5500000001'); assert.equal(salen()[0].texto, 'Listo ✅ Tu número quedó registrado.'); await comparte(67, '5599999999'); assert.match(salen()[1].texto, /no está dado de alta/);
    assert.deepEqual((await T.quienes()).listas.map((p) => p.nombre), ['Yesica', 'Blanca', 'Sebastián']);
    await A.cambiar('turnos', false); await T.encenderTurnosUnaVez(); assert.equal(await A.encendido('turnos', { fresco: true }), false, 'si se apaga a mano, un reinicio no lo prende');
  });
  const antes = await foto();
  await t.test('solo el terminado que nadie tiene, sin que Sebastián lo apruebe; les llega a todos con un solo botón y no se repite', async () => {
    limpiar(); await pasa('2026-12-28T15:00:00Z');
    assert.deepEqual(ofertas(), [['Yesica', 'Café Uno'], ['Blanca', 'Café Uno'], ['Sebastián', 'Café Uno']]);
    for (const m of salen()) { assert.deepEqual(m.botones.map((b) => b.text), ['Lo tomo yo']); assert.match(m.texto, /timewins\.site\/p\/uno111\?eq=1/); assert.match(m.texto, /Es de quien lo tome primero\. Tomarlo no le manda nada al negocio\./); }
    const T2 = await import('../src/prospectos/turnos.js?otro');
    await Promise.all([pasa('2026-12-28T15:10:00Z'), T2.pasada({ ahora: d('2026-12-28T15:10:00Z'), prendidos: on })]); await pasa('2026-12-29T15:00:00Z');
    assert.equal(salen().length, 3, 'ni recordatorios ni plazos');
    // Giancarlo comparte su número: falta su cuenta. Con ella le llega el que sigue libre, solo a él.
    limpiar(); await A.cambiar('turnos', true); await comparte(GIA, '5500000003'); assert.match(salen()[0].texto, /^Listo ✅ Giancarlo, tu número ya quedó\. Falta tu cuenta para entrar a Negocios; en cuanto esté, aquí te van a llegar/); await A.cambiar('turnos', false);
    limpiar(); await pasa('2026-12-29T15:00:30Z'); assert.equal(salen().length, 0); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_ajustes', $1)`, [JSON.stringify({ personas: { giancarlo: { cuenta: 'Gian@x.mx' } } })]);
    await pasa('2026-12-29T15:01:00Z'); assert.deepEqual(ofertas(), [['Giancarlo', 'Café Uno']]);
  });
  await t.test('nadie de fuera puede tocar el botón', async () => {
    limpiar(); const b = await dato('uno111');
    assert.equal((await tocar(BLA, b, { sec: 'otro' })).status, 401); await tocar(BLA, b, { de: GIA }); await tocar(999, b); await tocar(YES, 'tur:t:99999:1'); await tocar(999, 'tur:o:1');
    assert.equal(await de('uno111'), null); assert.equal(salen().length, 0);
  });
  await t.test('dos lo tocan a la vez: se lo queda uno solo; al otro se le dice, con "Ver otro negocio"', async () => {
    limpiar(); const b = await dato('uno111');
    await Promise.all([tocar(GIA, b, { id: 71 }), tocar(SEB, b, { id: 72 }), tocar(BLA, b, { id: 73 }), pasa('2026-12-29T15:05:00Z')]);
    const m = salen(), gano = m.filter((x) => /^Café Uno es tuyo\./.test(x.texto)), tarde = m.filter((x) => x.texto === 'Café Uno ya lo tomó otra persona.');
    assert.equal(gano.length, 1); assert.equal(tarde.length, 2); assert.equal(m.length, 3);
    for (const x of tarde) assert.deepEqual(x.botones.map((y) => y.text), ['Ver otro negocio']);
    assert.equal(await de('uno111'), { Giancarlo: 'gian@x.mx', Sebastián: GENERAL, Blanca: BLANCA }[gano[0].a]);
    assert.match(gano[0].texto, /Lo que sigue:\n\n1\. Revisa sus páginas y apruébalas:\nhttps:\/\/websites\.timewins\.ai\/editor\/uno111\/1/); assert.match(gano[0].texto, /Mándaselo desde Negocios/);
    assert.deepEqual(quitados().sort(), [[BLA, 73], [GIA, 71], [SEB, 72]].sort(), 'el mensaje tocado se queda sin botón');
    assert.equal(await foto(), antes, 'ni aprobaciones, ni envíos, ni sus publicaciones cambiaron');
    // El que ganó lo vuelve a tocar: sigue siendo suyo.
    const chat = Number(Object.keys(NOM).find((k) => NOM[k] === gano[0].a)); limpiar(); await tocar(chat, b); assert.equal(salen()[0].texto, 'Café Uno ya es tuyo.');
  });
  await t.test('si Yesica lo toma, queda en la cuenta de Intiviso', async () => {
    await alta('compa1', 'Compartido'); await pasa('2026-12-29T15:06:00Z'); const b = await dato('compa1');
    limpiar(); await tocar(YES, b); await tocar(BLA, b); assert.match(salen()[0].texto, /es tuyo/); assert.equal(salen()[1].texto, 'Compartido ya lo tomó otra persona.'); assert.equal(await de('compa1'), INTIVISO);
  });
  await t.test('Sebastián es uno más: si lo toma él queda a su nombre y a los demás se les dice', async () => {
    await alta('sebas1', 'De Sebastián'); await pasa('2026-12-29T15:07:00Z'); const b = await dato('sebas1');
    limpiar(); await tocar(SEB, b); await tocar(YES, b); assert.match(salen()[0].texto, /^De Sebastián es tuyo\.\n\nEntra con selem387@gmail\.com\./); assert.equal(salen()[1].texto, 'De Sebastián ya lo tomó otra persona.'); assert.equal(await de('sebas1'), GENERAL);
    const N = await import('../src/prospectos/negocios.js'), ve = async (email, operador) => (await N.leerNegocios({ cuenta: { email, operador }, chat: async () => [] })).find((x) => x.f === 'sebas1');
    assert.equal(await ve(INTIVISO, 'asignado'), undefined); assert.equal((await ve(GENERAL, 'general')).o, 'Sebastián');
    const Q = await import('../src/prospectos/avisos_quien.js'), x = await Q.destinosDe({ id: (await libre('sebas1')).negocio_id }); assert.deepEqual(x.destinos.map((y) => y.persona.nombre), ['Sebastián'], 'lo que conteste ese negocio, solo a él'); assert.equal(Q.deQuien(x), 'Es tuyo.');
  });
  await t.test('de a uno: el segundo sale solo al tomarse el primero, y a quien lo tomó no le llega', async () => {
    for (let i = 1; i <= 3; i++) await alta(`var00${i}`, `Local ${i}`);
    limpiar(); await pasa('2026-12-29T15:10:00Z'); assert.deepEqual(ofertas(), TODOS.map((n) => [n, 'Local 1']), 'el primero, a todos a la vez');
    limpiar(); await pasa('2026-12-29T15:11:00Z'); await pasa('2026-12-29T23:00:00Z'); assert.equal(salen().length, 0, 'si nadie lo toma, el segundo espera');
    // Lo toma Giancarlo. El segundo, a los demás y una sola vez.
    await tocar(GIA, await dato('var001')); assert.match(salen()[0].texto, /^Local 1 es tuyo/); assert.equal(salen().length, 1);
    limpiar(); await pasa('2026-12-29T23:01:00Z'); await pasa('2026-12-29T23:02:00Z'); await pasa('2026-12-30T15:00:00Z'); assert.deepEqual(ofertas(), ['Yesica', 'Blanca', 'Sebastián'].map((n) => [n, 'Local 2']));
    // Blanca llegó tarde al primero: el segundo ya lo tiene, así que no se le repite ni se le ofrece el botón.
    limpiar(); await tocar(BLA, await dato('var001'), { id: 80 }); assert.deepEqual(salen().map((m) => [m.texto, m.botones.length]), [['Local 1 ya lo tomó otra persona.\n\nSigue libre Local 2: ya te llegó en otro mensaje, con su botón "Lo tomo yo".', 0]]); assert.deepEqual(quitados(), [[BLA, 80]]);
    // Un "Ver otro negocio" de antes tampoco lo repite, y a Giancarlo no le llega por ahí.
    const otro = `tur:o:${(await libre('var001')).negocio_id}`;
    limpiar(); await tocar(BLA, otro); assert.deepEqual(salen().map((m) => m.texto), ['Sigue libre Local 2: ya te llegó en otro mensaje, con su botón "Lo tomo yo".']);
    limpiar(); await tocar(GIA, otro); assert.deepEqual(salen().map((m) => m.texto), ['No hay otro negocio libre por ahora. El próximo te llega aquí.']); assert.deepEqual(quitados(), [], 'el botón se queda para volver a ver');
    // Lo toma Yesica: el tercero le llega a Giancarlo, que ya puede otra vez, y no a Yesica.
    await tocar(YES, await dato('var002')); limpiar(); await pasa('2026-12-30T15:01:00Z'); assert.deepEqual(ofertas(), ['Giancarlo', 'Blanca', 'Sebastián'].map((n) => [n, 'Local 3']));
    await tocar(SEB, await dato('var003'));
    // Uno que se termina después les llega a todos, también a quien tomó el último.
    await alta('var004', 'Local 4'); limpiar(); await pasa('2026-12-30T15:03:00Z'); assert.deepEqual(ofertas(), TODOS.map((n) => [n, 'Local 4'])); await tocar(SEB, await dato('var004'));
  });
  await t.test('"Ver otro negocio" manda el que se ofrece antes de su aviso, y el aviso ya no lo repite', async () => {
    await alta('ver001', 'Ver Uno'); await alta('ver002', 'Ver Dos'); await pasa('2026-12-30T15:05:00Z'); const b = await dato('ver001');
    limpiar(); await tocar(YES, b); await tocar(BLA, b); let m = salen()[1]; assert.equal(m.texto, 'Ver Uno ya lo tomó otra persona.'); assert.deepEqual(m.botones.map((x) => x.text), ['Ver otro negocio']);
    // Lo toca dos veces seguidas: le llega una.
    limpiar(); await Promise.all([1, 2].map(() => tocar(BLA, m.botones[0].callback_data, { id: 81 }))); assert.deepEqual(ofertas(), [['Blanca', 'Ver Dos']]);
    limpiar(); await pasa('2026-12-30T15:06:00Z'); assert.deepEqual(ofertas(), [['Giancarlo', 'Ver Dos'], ['Sebastián', 'Ver Dos']]);
    await tocar(GIA, await dato('ver002')); limpiar(); await tocar(BLA, await dato('ver002')); [m] = salen(); limpiar(); await tocar(BLA, m.botones[0].callback_data); assert.equal(salen()[0].texto, 'No hay otro negocio libre por ahora. El próximo te llega aquí.');
    // Llega uno nuevo de noche: con el botón ya se puede ver, y en la mañana no se le repite.
    await alta('noche1', 'De Noche'); await pasa('2026-12-31T04:00:00Z'); limpiar(); await tocar(BLA, m.botones[0].callback_data); assert.deepEqual(ofertas(), [['Blanca', 'De Noche']]);
    limpiar(); await pasa('2026-12-31T15:00:00Z'); assert.deepEqual(ofertas().map((o) => o[0]), ['Yesica', 'Giancarlo', 'Sebastián']);
  });
  await t.test('el primero lo toman desde Negocios: el segundo sale igual, y no a quien lo tomó', async () => {
    const una = async (f, email) => mock.timers.setTime(Date.now() + 1000) || S.tomar((await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f]))[0], { email, operador: 'asignado' });
    await una('noche1', INTIVISO); await alta('web001', 'Web Uno'); await alta('web002', 'Web Dos'); await pasa('2026-12-31T15:05:00Z'); await una('web001', BLANCA);
    // Antes de la siguiente pasada: Giancarlo llega tarde y ve el segundo; Blanca no.
    limpiar(); await tocar(GIA, await dato('web001')); let [m] = salen(); assert.equal(m.texto, 'Web Uno ya lo tomó otra persona.'); limpiar(); await tocar(GIA, m.botones[0].callback_data); assert.deepEqual(ofertas(), [['Giancarlo', 'Web Dos']]);
    limpiar(); await pasa('2026-12-31T15:06:00Z'); assert.deepEqual(ofertas(), [['Yesica', 'Web Dos'], ['Sebastián', 'Web Dos']]); await tocar(YES, await dato('web002'));
    assert.deepEqual((await q(`SELECT persona, count(*)::int n FROM prospeccion.libres_avisos WHERE negocio_id IN ($1,$2) GROUP BY 1 ORDER BY 1`, [(await libre('web001')).negocio_id, (await libre('web002')).negocio_id])), [{ persona: 'blanca', n: 1 }, { persona: 'giancarlo', n: 2 }, { persona: 'intiviso', n: 2 }, { persona: 'sebastian', n: 2 }]);
  });
  await t.test('si lo abren desde Negocios ya no está libre', async () => {
    limpiar(); const una = async (f, email) => mock.timers.setTime(Date.now() + 1000) || S.tomar((await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f]))[0], { email, operador: 'asignado' });
    await alta('tarde1', 'De Tarde'); await pasa('2026-12-31T15:10:00Z'); limpiar(); await una('tarde1', 'blanca@x.mx');
    // Lo tocan antes de la siguiente pasada: ya no es posible.
    await tocar(GIA, await dato('tarde1')); assert.equal(salen()[0].texto, 'De Tarde ya lo tomó otra persona.'); assert.equal(await de('tarde1'), 'blanca@x.mx');
    await alta('negoc1', 'Desde Negocios'); await pasa('2026-12-31T15:20:00Z'); await una('negoc1', INTIVISO); await pasa('2026-12-31T15:21:00Z'); assert.equal((await libre('negoc1')).cuenta, INTIVISO);
    limpiar(); await tocar(YES, await dato('negoc1')); await tocar(SEB, await dato('negoc1')); assert.deepEqual(salen().map((m) => m.texto), ['Desde Negocios ya es tuyo.', 'Desde Negocios ya lo tomó otra persona.']);
  });
  await t.test('si se manda rehacer deja de estar libre, y al terminarse les llega otra vez', async () => {
    const id = await alta('quita1', 'Quitado'); await pasa('2026-12-31T15:30:00Z'); const viejo = await dato('quita1');
    await q(`UPDATE prospeccion.meses SET estado='videos' WHERE negocio_id=$1`, [id]);
    limpiar(); await tocar(YES, viejo); assert.equal(salen()[0].texto, 'Quitado ya no está disponible.'); assert.deepEqual(salen()[0].botones.map((b) => b.text), ['Ver otro negocio']); assert.equal(await de('quita1'), null);
    await pasa('2026-12-31T15:40:00Z'); assert.equal((await libre('quita1')).estado, 'fuera');
    await q(`UPDATE prospeccion.meses SET estado='listo' WHERE negocio_id=$1`, [id]);
    limpiar(); await pasa('2026-12-31T15:41:00Z'); assert.equal((await libre('quita1')).vez, 2); assert.deepEqual(ofertas(), TODOS.map((n) => [n, 'Quitado'])); await tocar(YES, await dato('quita1'));
  });
  await t.test('lo que la cuenta general libera les llega otra vez a todos', async () => {
    const l = (await q(`SELECT * FROM prospeccion.negocios WHERE folio='var004'`))[0]; await S.liberar(l, { operador: 'general', email: GENERAL });
    limpiar(); await pasa('2026-12-31T15:50:00Z'); assert.deepEqual(ofertas(), TODOS.map((n) => [n, 'Local 4'])); await tocar(YES, await dato('var004'));
  });
  await t.test('Telegram rechaza o no contesta: se manda otra vez a esa persona; bloqueó el bot: no se insiste', async () => {
    await alta('rech01', 'Rechazado'); falla = (m, c) => (m !== 'sendMessage' ? null : c.chat_id === YES ? 500 : c.chat_id === BLA ? 'corta' : c.chat_id === GIA ? 403 : null);
    limpiar(); await pasa('2027-01-05T15:00:00Z'); falla = null; assert.deepEqual(ofertas().filter((o) => o[0] !== 'Blanca'), [['Sebastián', 'Rechazado']]);
    limpiar(); await pasa('2027-01-05T15:02:00Z'); assert.equal(salen().length, 0, 'espera cinco minutos');
    await pasa('2027-01-05T15:05:00Z'); await pasa('2027-01-05T15:30:00Z'); assert.deepEqual(ofertas(), [['Yesica', 'Rechazado'], ['Blanca', 'Rechazado']]); await tocar(YES, await dato('rech01'));
  });
  await t.test('dos servidores a la vez: uno por persona', async () => {
    await alta('dos001', 'Dos Servidores'); limpiar(); const T3 = await import('../src/prospectos/turnos.js?tres');
    await Promise.all([pasa('2027-01-06T15:00:00Z'), T3.pasada({ ahora: d('2027-01-06T15:00:00Z'), prendidos: on })]);
    assert.deepEqual(ofertas().map((o) => o[0]).sort(), [...TODOS].sort());
  });
  await t.test('al cerrar el día, a Sebastián le llega quién los tomó y cuáles siguen libres; una vez', async () => {
    const p = (chat, data, ahora) => T.atenderBotonTurno({ data, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } }, { ahora: d(ahora) });
    await alta('res001', 'Uno Más'); await pasa('2027-01-06T15:30:00Z'); await p(GIA, await dato('res001'), '2027-01-06T18:00:00Z');
    limpiar(); await pasa('2027-01-07T01:00:00Z'); await pasa('2027-01-07T01:01:00Z');
    assert.equal(salen().length, 1); const [m] = salen(); assert.equal(m.a, 'Sebastián'); assert.match(m.texto, /^Negocios de hoy\n\nLos tomaron:\n(- .*\n)*- Giancarlo: Uno Más/); assert.match(m.texto, /Siguen libres \(1\): Dos Servidores\.$/);
    limpiar(); await pasa('2027-01-08T01:00:00Z'); assert.equal(salen()[0].texto, 'Negocios de hoy\n\nNadie tomó ninguno.\n\nSiguen libres (1): Dos Servidores.');
    await p(YES, await dato('dos001'), '2027-01-08T02:00:00Z'); limpiar(); await pasa('2027-01-09T01:00:00Z'); assert.match(salen()[0].texto, /- Yesica: Dos Servidores\n\nNo queda ninguno libre\.$/, 'lo que se tomó de noche cuenta al día siguiente');
    limpiar(); await pasa('2027-01-12T01:00:00Z'); assert.equal(salen().length, 0, 'sin nada que decir no manda nada');
  });
  await t.test('la prueba es solo con Sebastián: ve los dos caminos y no se asigna nada', async () => {
    const { folioDe } = await import('../src/mes/prueba.js'), folio = folioDe({ email: GENERAL });
    await alta(folio, 'Prueba Mare Que Burger', { asignado: GENERAL, prueba: true }); await alta('pr99999', 'Prueba de otra', { asignado: INTIVISO, prueba: true });
    await A.cambiar('turnos', false); await A.cambiar('turnos_prueba', true);
    await alta('real99', 'De Verdad');
    // Sábado a las 8:30 de Buenos Aires: para el equipo estaría cerrado.
    limpiar(); await T.pasada({ ahora: d('2026-12-26T11:30:00Z') }); await T.pasada({ ahora: d('2026-12-26T11:40:00Z') });
    let [m] = salen(); assert.equal(salen().length, 1); assert.equal(m.a, 'Sebastián'); assert.match(m.texto, /^PRUEBA\. Solo te llega a ti\.\n\nNegocio libre: Café de Ejemplo/); assert.deepEqual(m.botones.map((b) => b.text), ['Lo tomo yo']);
    const sigue = async (texto, botones) => { const b = m.botones[0].callback_data; limpiar(); await tocar(SEB, b); assert.equal(salen().length, 1); [m] = salen(); assert.match(m.texto, texto); assert.deepEqual(m.botones.map((x) => x.text), botones); return b; };
    const suplantar = m.botones[0].callback_data; await tocar(YES, suplantar); assert.equal(salen().filter((x) => x.a !== 'Sebastián').length, 0);
    const ejemplo = await sigue(/^PRUEBA\. .*Café de Ejemplo ya lo tomó otra persona\.$/s, ['Ver otro negocio']);
    await sigue(/^PRUEBA\. .*Negocio libre: Prueba Mare Que Burger/s, ['Lo tomo yo']);
    await sigue(/^PRUEBA\. .*Prueba Mare Que Burger es tuyo/s, []); assert.equal((await libre(folio)).estado, 'tomado');
    // Vuelve al primero: ya no queda otro.
    limpiar(); await tocar(SEB, ejemplo); [m] = salen(); await sigue(/No hay otro negocio libre por ahora/, []);
    limpiar(); await T.pasada({ ahora: d('2026-12-26T12:30:00Z') }); assert.equal(salen().length, 0); assert.equal(await libre('real99'), undefined);
    // Encenderlo para el equipo borra lo de la prueba.
    await q(`DELETE FROM prospeccion.config WHERE clave='turnos_inicio'`); await T.encenderTurnosUnaVez(); assert.equal((await q(`SELECT 1 FROM prospeccion.libres WHERE modo='prueba'`)).length, 0); assert.equal(await A.encendido('turnos_prueba', { fresco: true }), false); limpiar();
    // Los botones de la versión anterior.
    await tocar(SEB, 'tur:v:1:1'); assert.match(salen()[0].texto, /ya no se usa/);
  });
});
