// La ronda de negocios por turnos, de punta a punta con Postgres (PRUEBAS_PG_URL): los mensajes salen a un Telegram de mentira y las
// cuatro personas contestan por el webhook de verdad. Comprueba que cada negocio está con una sola persona, que pasa al vencer, que
// dos no se lo quedan, que un reinicio no repite nada y que ningún negocio recibe ni se aprueba nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const PG = process.env.PRUEBAS_PG_URL;
const d = (s) => new Date(s);

test('Ronda de negocios por turnos', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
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

  const YES = 11, INT = 22, GIA = 33, SEB = 44, NOM = { [YES]: 'Yesica', [INT]: 'Intiviso', [GIA]: 'Giancarlo', [SEB]: 'Sebastián' };
  const INTIVISO = 'intiviso.lab@gmail.com', GENERAL = 'selem387@gmail.com';
  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })));
  let orden = 0;
  const alta = async (folio, nombre, { dueno = 'aprobado', asignado = null, prueba = false } = {}) => {
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, asignado_a, prueba) VALUES ($1,$2,'restaurante','Mérida',$3,'9991234567','construido',$4,$5,$6,$7) RETURNING id`, [`g-${folio}`, folio, nombre, `tok-${folio}`, ops, asignado, prueba]))[0];
    if (dueno) await q(`INSERT INTO prospeccion.revision_dueno (negocio_id, estado, decidido_en) VALUES ($1,$2, '2026-12-20T00:00:00Z'::timestamptz + $3::int * interval '1 minute')`, [id, dueno, ++orden]);
    return id;
  };
  const on = { turnos: true }, pasa = (x, prendidos = on) => T.pasada({ ahora: d(x), prendidos });
  const salen = () => tel.filter((x) => x.metodo === 'sendMessage').map((x) => ({ a: NOM[x.cuerpo.chat_id], texto: x.cuerpo.text, id: x.id, botones: (x.cuerpo.reply_markup?.inline_keyboard || []).flat() }));
  const limpiar = () => { tel.length = 0; }, ofertas = () => salen().filter((m) => /^Te toca un negocio/.test(m.texto)).map((m) => [m.a, m.texto.match(/negocio: (.*)/)[1]]);
  // Contesta por el webhook del bot, como Telegram.
  const { Hono } = await import('hono'), app = new Hono();
  app.post('/telegram/revision/webhook', async (c) => { if (c.req.header('x-telegram-bot-api-secret-token') !== R.SECRETO()) return c.json({}, 401); await R.atenderUpdate(await c.req.json(), { enviar: () => { throw new Error('a un negocio no se le manda nada'); } }); return c.json({ ok: true }); });
  const tocar = (chat, dato, { de = chat, id = 1, sec = R.SECRETO() } = {}) => app.request('/telegram/revision/webhook', { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': sec }, body: JSON.stringify({ callback_query: { id: 'c', data: dato, from: { id: de }, message: { chat: { id: chat }, message_id: id } } }) });
  const abiertos = async () => (await q(`SELECT t.*, n.folio FROM prospeccion.turnos t JOIN prospeccion.negocios n ON n.id=t.negocio_id WHERE t.estado='abierto' ORDER BY t.id`));
  const dato = async (folio) => `tur:t:${(await abiertos()).find((x) => x.folio === folio).id}`;
  const de = async (folio) => (await q('SELECT asignado_a FROM prospeccion.negocios WHERE folio=$1', [folio]))[0].asignado_a;
  const ronda = async (folio) => (await q('SELECT r.* FROM prospeccion.rondas r JOIN prospeccion.negocios n ON n.id=r.negocio_id WHERE n.folio=$1', [folio]))[0];

  await alta('uno111', 'Café Uno');
  await alta('nodue1', 'Sin aprobar', { dueno: null }); await alta('envdue', 'Lo está viendo', { dueno: 'enviado' }); await alta('cambio', 'Con cambios', { dueno: 'aparte' });
  await alta('deotra', 'Ya de alguien', { asignado: 'ana@x.mx' });
  const ya = await alta('yamand', 'Ya enviado'); await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado) VALUES ($1,'whatsapp',0,'manual')`, [ya]);
  await q(`INSERT INTO prospeccion.operadoras_tg (chat_id, celular) VALUES (${INT}, '5500000002')`);
  await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular, nombre) VALUES (${SEB}, '5527069296', 'Sebastián')`);
  const foto = async () => JSON.stringify([await q('SELECT id, propuestas_aprobadas_en, recorrido, revision_estado, estado FROM prospeccion.negocios ORDER BY id'), await q('SELECT * FROM prospeccion.envios'), await q('SELECT * FROM prospeccion.revision_dueno')]);

  await t.test('nace apagado, y de noche, en fin de semana o en día de descanso no sale nada', async () => {
    assert.equal(await A.encendido('turnos', { fresco: true }), false); assert.equal(await A.encendido('turnos_prueba'), false);
    assert.equal(await T.pasada({ ahora: d('2026-12-28T15:00:00Z') }), null);
    for (const x of ['2026-12-28T14:00:00Z', '2026-12-29T01:30:00Z', '2026-12-27T18:00:00Z', '2026-12-25T18:00:00Z']) await pasa(x);
    assert.equal(tel.length, 0); assert.equal((await q('SELECT 1 FROM prospeccion.rondas')).length, 0);
  });
  await t.test('quién puede recibir: sin Telegram o sin cuenta no entra, y se dice qué le falta', async () => {
    const x = await T.quienes();
    assert.deepEqual(x.listas.map((p) => p.clave), ['intiviso', 'sebastian']);
    assert.deepEqual(x.faltan, [{ nombre: 'Yesica', falta: 'no ha compartido su número con el bot' }, { nombre: 'Giancarlo', falta: 'no ha compartido su número con el bot y no tiene cuenta de operador' }]);
    const l = []; await T.bitacoraTurnos((y) => l.push(y)); assert.match(l[0], /en la ronda: el celular de Intiviso, Sebastián; faltan: Yesica/); assert.match(l[1], /entrarían ahora: uno111;/);
    // Yesica y Giancarlo comparten su número con el bot; a Giancarlo se le pone su cuenta en los ajustes.
    await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular, nombre) VALUES (${YES}, '5500000001', 'Yesica'), (${GIA}, '5500000003', 'Giancarlo')`);
    await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_ajustes', $1)`, [JSON.stringify({ personas: { giancarlo: { cuenta: 'Gian@x.mx' } } })]);
    assert.deepEqual((await T.personas()).map((p) => p.clave), ['yesica', 'intiviso', 'giancarlo', 'sebastian']);
  });
  const antes = await foto();
  await t.test('solo entra el que Sebastián aprobó y nadie tiene; le llega a una sola persona', async () => {
    limpiar(); await pasa('2026-12-28T15:00:00Z');
    assert.deepEqual(ofertas(), [['Yesica', 'Café Uno']]); assert.equal(salen().length, 1);
    const [m] = salen(); assert.deepEqual(m.botones.map((b) => b.text), ['Tomarlo']);
    assert.match(m.texto, /timewins\.site\/p\/uno111\?eq=1/); assert.match(m.texto, /hasta las 11:00 a\.m\./); assert.match(m.texto, /no le manda nada al negocio/);
    await pasa('2026-12-28T15:01:00Z'); await pasa('2026-12-28T15:59:00Z'); assert.equal(salen().length, 1, 'no insiste');
  });
  await t.test('a la mitad del plazo, un recordatorio y uno solo, también tras un reinicio con dos servidores', async () => {
    limpiar(); const T2 = await import('../src/prospectos/turnos.js?otro');
    await Promise.all([pasa('2026-12-28T16:00:00Z'), T2.pasada({ ahora: d('2026-12-28T16:00:00Z'), prendidos: on })]);
    await pasa('2026-12-28T16:30:00Z');
    assert.deepEqual(salen().map((m) => [m.a, m.texto.slice(0, 29), m.botones.length]), [['Yesica', 'Recordatorio: Café Uno sigue ', 1]]);
  });
  await t.test('al vencer pasa a la siguiente persona, y la anterior ya no puede tomarlo', async () => {
    const viejo = await dato('uno111'); limpiar();
    await pasa('2026-12-28T16:59:00Z'); assert.equal(tel.length, 0);
    await pasa('2026-12-28T17:00:00Z');
    assert.deepEqual(ofertas(), [['Intiviso', 'Café Uno']]);
    assert.ok(tel.some((x) => x.metodo === 'editMessageText' && x.cuerpo.chat_id === YES && /ya no es tu turno/.test(x.cuerpo.text) && !x.cuerpo.reply_markup), 'su mensaje lo dice y se queda sin botón');
    assert.ok(tel.some((x) => x.metodo === 'editMessageReplyMarkup' && x.cuerpo.chat_id === YES), 'el recordatorio también');
    limpiar(); await tocar(YES, viejo); assert.match(salen()[0].texto, /Ya no es tu turno/); assert.equal(await de('uno111'), null);
  });
  await t.test('nadie más puede tocar el botón de otro', async () => {
    limpiar(); const b = await dato('uno111');
    assert.equal((await tocar(INT, b, { sec: 'otro' })).status, 401); await tocar(GIA, b); await tocar(INT, b, { de: GIA }); await tocar(999, b);
    assert.equal(await de('uno111'), null); assert.equal(salen().length, 0);
  });
  await t.test('lo toma: queda asignado una vez, ve lo que sigue y no se aprueba ni se manda nada', async () => {
    limpiar(); const b = await dato('uno111');
    await Promise.all([tocar(INT, b), tocar(INT, b), pasa('2026-12-28T17:05:00Z')]);
    assert.equal(await de('uno111'), INTIVISO); assert.equal((await ronda('uno111')).tomado_por, 'intiviso');
    const m = salen(); assert.equal(m.filter((x) => /Café Uno es tuyo\. Ya no le llega a nadie más/.test(x.texto)).length, 1); assert.equal(m.filter((x) => /ya es tuyo\.$/.test(x.texto)).length, 1);
    const x = m.find((y) => /Lo que sigue/.test(y.texto)).texto; assert.match(x, /Entra con intiviso\.lab@gmail\.com/); assert.match(x, /1\. Revisa sus páginas y apruébalas:\nhttps:\/\/websites\.timewins\.ai\/editor\/uno111\/1/); assert.match(x, /Mándaselo desde Negocios/);
    assert.equal(await foto(), antes, 'ni aprobaciones, ni envíos, ni la revisión de Sebastián cambiaron');
    limpiar(); await pasa('2026-12-28T17:30:00Z'); await pasa('2026-12-28T20:00:00Z'); assert.equal(salen().length, 0, 'ya no vuelve');
  });
  await t.test('con varios, uno por persona a la vez y en orden; los demás esperan', async () => {
    for (let i = 1; i <= 6; i++) await alta(`var00${i}`, `Local ${i}`);
    limpiar(); await pasa('2026-12-29T15:00:00Z');
    // A Yesica y a Intiviso ya les tocó ayer: empiezan los que no han recibido.
    assert.deepEqual(ofertas(), [['Giancarlo', 'Local 1'], ['Sebastián', 'Local 2'], ['Yesica', 'Local 3'], ['Intiviso', 'Local 4']]);
    assert.match(salen().find((m) => m.a === 'Sebastián').texto, /hasta las 11:00 a\.m\. de Mérida \(2:00 p\.m\. para ti\)/);
    limpiar(); await tocar(GIA, await dato('var001')); assert.equal(await de('var001'), 'gian@x.mx');
    await tocar(SEB, await dato('var002')); assert.equal(await de('var002'), GENERAL);
    await pasa('2026-12-29T15:10:00Z'); assert.deepEqual(ofertas(), [['Giancarlo', 'Local 5'], ['Sebastián', 'Local 6']]);
  });
  await t.test('si lo abren desde Negocios se cierra el turno, de quien sea', async () => {
    limpiar(); const una = async (f, email) => S.tomar((await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f]))[0], { email, operador: 'asignado' });
    const b = await dato('var005');
    await una('var003', INTIVISO); await una('var005', 'blanca@x.mx');
    // Giancarlo lo toca antes de la siguiente pasada: ya no es posible.
    await tocar(GIA, b); assert.match(salen().at(-1).texto, /lo acaba de tomar otra persona/); assert.equal(await de('var005'), 'blanca@x.mx');
    await pasa('2026-12-29T15:20:00Z');
    assert.equal((await ronda('var003')).tomado_por, 'yesica'); assert.equal((await ronda('var005')).tomado_por, 'blanca@x.mx');
    assert.ok(tel.some((x) => x.metodo === 'editMessageText' && x.cuerpo.chat_id === YES && /Ya lo tomaste desde Negocios/.test(x.cuerpo.text)));
  });
  await t.test('si Sebastián le quita su aprobación sale de la ronda, y al aprobarlo entra otra vez', async () => {
    const id = (await ronda('var006')).negocio_id;
    await q(`UPDATE prospeccion.revision_dueno SET estado='aparte' WHERE negocio_id=$1`, [id]);
    limpiar(); await pasa('2026-12-29T15:30:00Z'); assert.equal((await ronda('var006')).estado, 'fuera'); assert.equal((await abiertos()).filter((x) => x.folio === 'var006').length, 0);
    await q(`UPDATE prospeccion.revision_dueno SET estado='aprobado' WHERE negocio_id=$1`, [id]);
    limpiar(); await pasa('2026-12-29T15:40:00Z'); assert.equal((await ronda('var006')).vuelta, 2); assert.deepEqual(ofertas(), [['Yesica', 'Local 6']]);
    await tocar(YES, await dato('var006')); await tocar(INT, await dato('var004'));
  });
  await t.test('vuelta completa: decide Sebastián, y puede darle otra', async () => {
    await alta('nadie1', 'Nadie Quiere'); const quien = [];
    for (const x of ['2026-12-30T15:00:00Z', '2026-12-30T17:00:00Z', '2026-12-30T19:00:00Z', '2026-12-30T21:00:00Z']) { limpiar(); await pasa(x); quien.push(...ofertas().map((o) => o[0])); }
    assert.equal(new Set(quien).size, 4, quien.join());
    limpiar(); await pasa('2026-12-30T23:00:00Z');
    let [m] = salen(); assert.equal(salen().length, 1); assert.equal(m.a, 'Sebastián'); assert.match(m.texto, /^Nadie tomó Nadie Quiere\. ¿Qué hacemos\?/); for (const p of ['Yesica', 'Intiviso', 'Giancarlo', 'Sebastián']) assert.match(m.texto, new RegExp(`dejaron pasar: .*${p}`));
    assert.deepEqual(m.botones.map((b) => b.text), ['Lo tomo yo', 'Darle otra vuelta', 'Sacarlo de la ronda']);
    limpiar(); await pasa('2026-12-30T23:30:00Z'); assert.equal(salen().length, 0, 'una vez al día');
    await tocar(YES, m.botones[1].callback_data); assert.equal((await ronda('nadie1')).estado, 'decide', 'solo él decide');
    limpiar(); await pasa('2026-12-31T15:00:00Z'); assert.match(salen()[0].texto, /Nadie tomó/); [m] = salen();
    limpiar(); await tocar(SEB, m.botones[1].callback_data); assert.match(salen()[0].texto, /empieza otra vuelta/);
    await pasa('2026-12-31T15:05:00Z'); assert.equal(ofertas().length, 1); await tocar(SEB, m.botones[0].callback_data); assert.match(salen().at(-1).texto, /ya se había resuelto/); assert.equal(await de('nadie1'), null);
    for (const x of ['2026-12-31T17:05:00Z', '2026-12-31T19:05:00Z', '2026-12-31T21:05:00Z']) await pasa(x);
    limpiar(); await pasa('2026-12-31T23:05:00Z'); [m] = salen(); assert.match(m.texto, /Nadie tomó/);
    await tocar(SEB, m.botones[0].callback_data); assert.equal(await de('nadie1'), GENERAL); assert.match(salen().at(-1).texto, /Nadie Quiere es tuyo/);
  });
  await t.test('sacarlo de la ronda: no vuelve solo', async () => {
    const id = await alta('fuera1', 'Se Queda Fuera'); await q(`INSERT INTO prospeccion.rondas (negocio_id, modo, estado, desde) VALUES ($1,'real','decide','2026-12-31T00:00:00Z')`, [id]);
    limpiar(); await pasa('2027-01-04T15:00:00Z'); await tocar(SEB, salen()[0].botones[2].callback_data); assert.match(salen().at(-1).texto, /salió de la ronda/);
    limpiar(); await pasa('2027-01-04T15:30:00Z'); assert.equal(ofertas().length, 0); assert.equal(await de('fuera1'), null);
  });
  await t.test('lo que la cuenta general libera entra otra vez', async () => {
    const l = (await q(`SELECT * FROM prospeccion.negocios WHERE folio='var004'`))[0]; await S.liberar(l, { operador: 'general', email: GENERAL });
    limpiar(); await pasa('2027-01-04T15:40:00Z'); assert.equal(ofertas()[0][1], 'Local 4'); const [a] = await abiertos(); await tocar(Number(a.chat_id), `tur:t:${a.id}`);
  });
  await t.test('Telegram rechaza: se intenta otra vez; bloqueó el bot: pasa a otra persona; no contesta: no se repite y el recordatorio trae el botón', async () => {
    await alta('rech01', 'Rechazado'); falla = (m) => (m === 'sendMessage' ? 500 : null);
    limpiar(); await pasa('2027-01-05T15:00:00Z'); assert.equal(salen().length, 0); falla = null;
    await pasa('2027-01-05T15:02:00Z'); assert.equal(salen().length, 0, 'espera cinco minutos'); await pasa('2027-01-05T15:05:00Z'); assert.equal(ofertas().length, 1);
    const [a] = await abiertos(); assert.equal(new Date(a.vence_en).toISOString(), '2027-01-05T17:05:00.000Z', 'su plazo cuenta desde que le llegó'); await tocar(Number(a.chat_id), `tur:t:${a.id}`);
    await alta('bloq01', 'Bloqueado'); let quien = null; falla = (m, c) => { if (m !== 'sendMessage' || (quien && quien !== c.chat_id)) return null; quien = c.chat_id; return 403; };
    limpiar(); await pasa('2027-01-05T15:30:00Z'); assert.equal(salen().length, 0); await pasa('2027-01-05T15:31:00Z'); assert.equal(ofertas().length, 1); assert.notEqual(ofertas()[0][0], NOM[quien]); falla = null;
    const [b] = await abiertos(); await tocar(Number(b.chat_id), `tur:t:${b.id}`);
    await alta('cort01', 'Cortado'); falla = (m) => (m === 'sendMessage' ? 'corta' : null);
    limpiar(); await pasa('2027-01-05T16:00:00Z'); falla = null; await pasa('2027-01-05T16:10:00Z'); assert.equal(ofertas().length, 1, 'el cortado pudo haber llegado');
    limpiar(); await pasa('2027-01-05T17:00:00Z'); assert.equal(salen().length, 1); await tocar(Number((await abiertos())[0].chat_id), salen()[0].botones[0].callback_data); assert.equal((await ronda('cort01')).estado, 'tomado');
  });
  await t.test('dos servidores a la vez: sale una sola oferta', async () => {
    await alta('dos001', 'Dos Servidores'); limpiar(); const T3 = await import('../src/prospectos/turnos.js?tres');
    await Promise.all([pasa('2027-01-06T15:00:00Z'), T3.pasada({ ahora: d('2027-01-06T15:00:00Z'), prendidos: on })]);
    assert.equal(ofertas().length, 1); assert.equal((await abiertos()).length, 1); const [a] = await abiertos(); await tocar(Number(a.chat_id), `tur:t:${a.id}`);
  });
  await t.test('al cerrar el día, a Sebastián le llega quién tomó y quién dejó pasar; una vez', async () => {
    await alta('res001', 'Uno Más'); await pasa('2027-01-06T15:30:00Z'); await pasa('2027-01-06T17:30:00Z');
    const [a] = await abiertos(), chat = Number(a.chat_id); await T.atenderBotonTurno({ data: `tur:t:${a.id}`, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } }, { ahora: d('2027-01-06T18:00:00Z') });
    limpiar(); await pasa('2027-01-07T01:00:00Z'); await pasa('2027-01-07T01:01:00Z');
    assert.equal(salen().length, 1); const [m] = salen(); assert.equal(m.a, 'Sebastián'); assert.match(m.texto, /^La ronda de hoy: /); assert.match(m.texto, /Tomaron:\n(- .*\n)*- .*Uno Más/); assert.match(m.texto, /Dejaron pasar:\n(- .*\n)*- .*Uno Más/);
    await pasa('2027-01-08T01:00:00Z'); assert.equal(salen().length, 1, 'sin movimiento no manda nada');
  });
  await t.test('la prueba es solo con Sebastián y su negocio de prueba, en minutos y sin asignar nada', async () => {
    const { folioDe } = await import('../src/mes/prueba.js'), folio = folioDe({ email: GENERAL });
    await alta(folio, 'Prueba Mare Que Burger', { dueno: null, asignado: GENERAL, prueba: true }); await alta('pr99999', 'Prueba de otra', { dueno: null, asignado: INTIVISO, prueba: true });
    await A.encenderTurnosPruebaUnaVez(); const v = await A.interruptores({ fresco: true }); assert.equal(v.turnos_prueba, true); assert.equal(v.turnos, false);
    await A.cambiar('turnos_prueba', false); await A.encenderTurnosPruebaUnaVez(); assert.equal(await A.encendido('turnos_prueba', { fresco: true }), false, 'si se apaga a mano, un reinicio no la prende'); await A.cambiar('turnos_prueba', true);
    await alta('real99', 'De Verdad');
    // Viernes de descanso: la ronda de verdad estaría cerrada.
    limpiar(); await T.pasada({ ahora: d('2026-12-25T18:00:00Z') }); assert.deepEqual(salen().map((m) => m.a), ['Sebastián']); assert.match(salen()[0].texto, /^PRUEBA\. .*\n\nTe toca un negocio: Prueba Mare Que Burger/);
    await T.pasada({ ahora: d('2026-12-25T18:05:00Z') }); assert.match(salen().at(-1).texto, /Recordatorio/);
    await T.pasada({ ahora: d('2026-12-25T18:10:00Z') }); assert.match(salen().at(-1).texto, /Nadie tomó Prueba Mare/);
    await tocar(SEB, salen().at(-1).botones[1].callback_data); await T.pasada({ ahora: d('2026-12-25T18:11:00Z') }); await tocar(SEB, salen().at(-1).botones[0].callback_data);
    assert.match(salen().at(-1).texto, /^PRUEBA\. .*Prueba Mare Que Burger es tuyo/s); assert.equal((await ronda(folio)).estado, 'tomado');
    const k = salen().length; await T.pasada({ ahora: d('2026-12-25T18:30:00Z') }); assert.equal(salen().length, k, 'ya terminó'); assert.ok(salen().every((m) => m.a === 'Sebastián')); assert.equal(await ronda('real99'), undefined);
  });
});
