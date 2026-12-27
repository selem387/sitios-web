// Cada operador ve en Telegram solo lo que contestan sus negocios (Sebastián, 26-dic-2026), de punta a punta con Postgres (PRUEBAS_PG_URL):
// el prospecto contesta por la entrada de WhatsApp de verdad y se mira en qué chats de un Telegram de mentira cae. También que nadie puede
// contestarle a un negocio ajeno desde un aviso viejo, y que quien le escribe desde Negocios se queda con él.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const PG = process.env.PRUEBAS_PG_URL;
test('Las respuestas de WhatsApp, solo a quien lleva el negocio y a Sebastián', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('avisos');
  const tel = []; let n = 100;
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (x) => { b += x; }); req.on('end', () => {
    const metodo = req.url.split('/').pop(); tel.push({ metodo, cuerpo: b ? JSON.parse(b) : {}, id: ++n });
    res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, result: { message_id: n } }));
  }); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`,
    TELEGRAM_API_URL: `http://127.0.0.1:${srv.address().port}`, TELEGRAM_REVISION_TOKEN: 'tok', PROSPECCION_OPERADORAS_CEL: '525500000002,525500000001',
    PROSPECCION_REPORTE_CEL: '5527069296:Sebastián,5500000001:Yesica,5500000003:Giancarlo' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  t.after(async () => { srv.close(); await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  const T = await import('../src/prospectos/turnos.js'), A = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/telegram_revision.js'), W = await import('../src/prospectos/whatsapp.js'),
    Q = await import('../src/prospectos/avisos_quien.js'), N = await import('../src/prospectos/negocios.js'), S = await import('../src/prospectos/asignacion.js');
  await T.migrarTurnos(); await W.migrarWhatsapp(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();

  const YES = 11, GIA = 33, BLA = 55, SEB = 44, NOM = { [YES]: 'Yesica', [GIA]: 'Giancarlo', [BLA]: 'Blanca', [SEB]: 'Sebastián' };
  const INTIVISO = 'intiviso.lab@gmail.com', BLANCA = 'blanca.banderasrogel95@gmail.com', GIAN = 'gian@x.mx', GENERAL = 'selem387@gmail.com';
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('turnos_ajustes', $1)`, [JSON.stringify({ personas: { giancarlo: { cuenta: 'Gian@x.mx' }, blanca: { fuera: true } } })]);
  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })));
  let k = 0;
  const alta = async (folio, nombre, asignado, { operadora = INTIVISO, enviado = true } = {}) => {
    const cel = `99900000${String(++k).padStart(2, '0')}`;
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, asignado_a, operadora) VALUES ($1,$2,'restaurante','Mérida',$3,$4,'construido',$5,$6,$7,$8) RETURNING id`, [`g-${folio}`, folio, nombre, cel, `tok-${folio}`, ops, asignado, operadora]))[0];
    if (enviado) await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, destino) VALUES ($1,'whatsapp',0,'manual',$2)`, [id, `52${cel}`]);
    return { id, cel, nombre };
  };
  const yes = await alta('deyes1', 'Café de Yesica', INTIVISO), bla = await alta('debla1', 'Café de Blanca', BLANCA), gia = await alta('degia1', 'Café de Giancarlo', GIAN), nadie = await alta('denad1', 'Café de Nadie', null), otra = await alta('deotr1', 'Café de Ana', 'ana@x.mx');
  const limpiar = () => { tel.length = 0; }, salen = () => tel.filter((x) => x.metodo === 'sendMessage').map((x) => ({ a: NOM[x.cuerpo.chat_id] || x.cuerpo.chat_id, texto: x.cuerpo.text, id: x.id, botones: (x.cuerpo.reply_markup?.inline_keyboard || []).flat() }));
  const comparte = (chat, cel) => R.atenderUpdate({ message: { chat: { id: chat, type: 'private' }, from: { id: chat, first_name: 'X' }, contact: { phone_number: cel, user_id: chat } } }, { enviar: () => { throw new Error('no'); } });
  // El prospecto contesta por WhatsApp, como lo manda YCloud.
  let w = 0;
  const contesta = async (x, texto) => { const cola = []; limpiar();
    const r = await W.entrante({ whatsappInboundMessage: { from: `+52${x.cel}`, wamid: `w${++w}`, type: 'text', text: { body: texto } } }, { atender: async () => ({ respuestas: ['Gracias'] }), avisar: R.avisarOperadora, clasificar: async () => ({ tema: 'pagina' }), segundoPlano: (f) => cola.push(f()) });
    assert.equal(r.atiende, true); await Promise.all(cola); return salen(); };
  const aQuien = async (x) => (await contesta(x, `Hola de ${x.nombre}`)).map((m) => m.a).sort();
  // Una persona contesta en Telegram; lo que llegaría al negocio queda en `fuera`.
  const fuera = [], turnos = [];
  const dice = (chat, text, ref = null) => R.atenderUpdate({ message: { chat: { id: chat, type: 'private' }, from: { id: chat, first_name: 'X' }, text, ...(ref ? { reply_to_message: { message_id: ref } } : {}) } }, { enviar: async (x, txt) => { fuera.push([x.nombre, txt]); }, turno: async (c, x, txt) => { turnos.push([c, x.nombre, txt]); } });
  const toca = (chat, data) => R.atenderUpdate({ callback_query: { id: 'c', data, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } } }, { enviar: () => { throw new Error('no'); }, turno: async (c, x, txt) => { turnos.push([c, x.nombre, txt]); } });

  await t.test('al compartir su número, a los operadores se les dice que les llegan los de sus prospectos; a Sebastián, no', async () => {
    await comparte(YES, '5500000002'); await comparte(BLA, '9992632568'); await comparte(GIA, '5500000003');
    for (const m of salen()) assert.match(m.texto, /^Listo ✅ Aquí te van a llegar los mensajes de tus prospectos por WhatsApp/, m.a);
    assert.equal(salen().length, 3); await q(`INSERT INTO prospeccion.reporte_tg (chat_id, celular, nombre) VALUES (${SEB}, '5527069296', 'Sebastián')`);
  });
  await t.test('lo que contesta un negocio le llega a quien lo lleva y a Sebastián, a nadie más', async () => {
    assert.deepEqual(await aQuien(yes), ['Sebastián', 'Yesica']); assert.deepEqual(await aQuien(bla), ['Blanca', 'Sebastián']); assert.deepEqual(await aQuien(gia), ['Giancarlo', 'Sebastián']);
    const m = await contesta(bla, '¿Cuánto cuesta?');
    assert.match(m.find((x) => x.a === 'Blanca').texto, /^💬 \*Café de Blanca\*: ¿Cuánto cuesta\?\n\n🤖 Ari: Gracias$/); assert.match(m.find((x) => x.a === 'Sebastián').texto, /🤖 Ari: Gracias\n\nLo lleva Blanca\.$/);
  });
  await t.test('sin operador, o con uno que no está en el bot, le llega solo a Sebastián: no se pierde', async () => {
    let m = await contesta(nadie, 'Hola'); assert.deepEqual(m.map((x) => x.a), ['Sebastián']); assert.match(m[0].texto, /Nadie ha tomado este negocio: solo te llega a ti\.$/);
    m = await contesta(otra, 'Hola'); assert.deepEqual(m.map((x) => x.a), ['Sebastián']); assert.match(m[0].texto, /Lo lleva ana@x\.mx, que no está en el bot/);
    await q(`DELETE FROM prospeccion.operadoras_tg WHERE chat_id=${BLA}`); m = await contesta(bla, 'Hola'); assert.deepEqual(m.map((x) => x.a), ['Sebastián']); assert.match(m[0].texto, /Lo lleva Blanca, que todavía no comparte su número/); await comparte(BLA, '9992632568');
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.avisos_operadora WHERE enviados=0`))[0].c, 0);
  });
  await t.test('si cambia de manos, cambia a quién le llega, aunque el negocio se haya leído antes', async () => {
    const viejo = await (await import('../src/prospectos/db.js')).porId(yes.id);
    await S.liberar(viejo, { operador: 'general' }); assert.deepEqual(await aQuien(yes), ['Sebastián']);
    assert.equal(await S.tomar({ ...viejo, asignado_a: null }, { email: BLANCA, operador: 'asignado' }), true); limpiar(); await R.avisarOperadora(viejo, ['x']); assert.deepEqual(salen().map((x) => x.a).sort(), ['Blanca', 'Sebastián']);
    await q('UPDATE prospeccion.negocios SET asignado_a=$2 WHERE id=$1', [yes.id, INTIVISO]);
  });
  await t.test('desde Telegram solo se le contesta a un negocio propio; un aviso viejo de uno ajeno no sirve', async () => {
    await q('UPDATE prospeccion.negocios SET wa_humano=false'); const m = await contesta(gia, 'Me interesa'), de = (a) => m.find((x) => x.a === a).id;
    await dice(GIA, 'Con gusto le explico', de('Giancarlo')); assert.deepEqual(fuera.splice(0), [['Café de Giancarlo', 'Con gusto le explico']]);
    await dice(SEB, 'Soy el dueño', de('Sebastián')); assert.deepEqual(fuera.splice(0), [['Café de Giancarlo', 'Soy el dueño']]);
    await q('UPDATE prospeccion.negocios SET asignado_a=$2 WHERE id=$1', [gia.id, INTIVISO]); limpiar();
    await dice(GIA, 'Otra cosa', de('Giancarlo')); await dice(GIA, '/ari', de('Giancarlo')); assert.deepEqual(fuera, []); assert.deepEqual(salen().map((x) => x.texto), Array(2).fill('Ese negocio lo lleva otra persona del equipo.'));
    assert.equal((await q('SELECT wa_humano FROM prospeccion.negocios WHERE id=$1', [gia.id]))[0].wa_humano, true); await q('UPDATE prospeccion.negocios SET asignado_a=$2 WHERE id=$1', [gia.id, GIAN]);
    limpiar(); await dice(999, 'hola', 5); assert.match(salen()[0].texto, /comparte tu número/); assert.deepEqual(fuera, []);
  });
  await t.test('la revisión de propuestas le llega a quien le toca, y nadie toca la de otro', async () => {
    await A.cambiar('revision_telegram', true);
    const sinDueno = await alta('derev1', 'Por revisar', null, { enviado: false }), deBla = await alta('derev2', 'Revisa Blanca', BLANCA, { enviado: false }), pdb = await import('../src/prospectos/db.js');
    const va = async (x) => { limpiar(); await R.enviarRevisionTg(await pdb.porId(x.id), {}); await R.enviarRevisionTexto(await pdb.porId(x.id), 'aviso'); return salen().map((m) => m.a); };
    assert.deepEqual(await va(sinDueno), ['Yesica', 'Yesica'], 'como hoy: a quien se le mandó'); assert.deepEqual(await va(deBla), ['Blanca', 'Blanca']);
    await toca(YES, `rp:${deBla.id}:d:1`); await toca(YES, `rt:${deBla.id}:Otra cosa`); await toca(GIA, `rc:${deBla.id}:1:9`); await toca(YES, `rx:${deBla.id}:ig`);
    assert.equal((await pdb.porId(deBla.id)).ocultas?.length || 0, 0); assert.deepEqual(turnos, []);
    await toca(BLA, `rt:${deBla.id}:Otra cosa`); assert.deepEqual(turnos.splice(0), [[BLA, 'Revisa Blanca', 'Otra cosa']]);
    // Un texto suelto solo le habla a la asistente de la revisión propia.
    await q(`UPDATE prospeccion.negocios SET revision_estado='en_revision', revision_correo=now() WHERE id=$1`, [sinDueno.id]);
    await dice(BLA, 'cambia el color'); await dice(GIA, 'cambia el color'); assert.deepEqual(turnos, []); await dice(YES, 'cambia el color'); assert.deepEqual(turnos.splice(0), [[YES, 'Por revisar', 'cambia el color']]);
  });
  await t.test('quien le escribe desde Negocios o lo aprueba se queda con él y le llega lo que conteste; también la general', async () => {
    const { Hono } = await import('hono'), app = new Hono(), C = { blanca: { email: BLANCA, operador: 'asignado' }, general: { email: GENERAL, operador: 'general' } };
    N.registrarNegocios(app, async (c) => ({ cuenta: C[c.req.header('x-quien')] }), { mismoSitio: async () => true, acciones: { aprobar: async () => ({ ok: true }), 'quitar-aprobacion': async () => ({ ok: true }), 'ya-lo-mande': async (x) => (x.folio === 'falla1' ? { ok: false, motivo: 'no' } : { ok: true }) } });
    const post = (quien, f, a) => app.request(`/negocios/${f}/${a}`, { method: 'POST', headers: { 'x-quien': quien } }), dueno = async (f) => (await q('SELECT asignado_a FROM prospeccion.negocios WHERE folio=$1', [f]))[0].asignado_a;
    const x = await alta('manda1', 'Lo manda Blanca', null); await alta('falla1', 'No salió', null);
    await post('blanca', 'falla1', 'ya-lo-mande'); assert.equal(await dueno('falla1'), null, 'si no salió, no');
    await post('general', 'manda1', 'quitar-aprobacion'); assert.equal(await dueno('manda1'), null, 'lo demás no lo asigna');
    await post('blanca', 'manda1', 'ya-lo-mande'); assert.equal(await dueno('manda1'), BLANCA); await post('general', 'manda1', 'aprobar'); assert.equal(await dueno('manda1'), BLANCA, 'el de otra persona no se le quita');
    await alta('apru01', 'Lo aprueba Sebastián', null); await post('general', 'apru01', 'aprobar'); assert.equal(await dueno('apru01'), GENERAL); await alta('apru03', 'Se le dio a Blanca', null); await q(`UPDATE prospeccion.negocios SET operadora=$1 WHERE folio='apru03'`, [BLANCA]); await post('general', 'apru03', 'aprobar'); assert.equal(await dueno('apru03'), null, 'el que se le dio a Blanca no se le quita'); await alta('apru02', 'Lo aprueba Blanca', null); await post('blanca', 'apru02', 'aprobar'); assert.equal(await dueno('apru02'), BLANCA); assert.deepEqual(await aQuien(x), ['Blanca', 'Sebastián']);
  });
  await t.test('en Negocios nadie ve lo que contestó un negocio ajeno', async () => {
    for (const [cuenta, si, no] of [[BLANCA, 'Hola de Café de Blanca|Hola', /Café de (Yesica|Giancarlo|Ana)/], [GIAN, 'x', /Café de (Yesica|Blanca|Ana)/]]) assert.doesNotMatch(JSON.stringify(await N.leerNegocios({ cuenta: { email: cuenta, operador: 'asignado' }, chat: async () => [] })), no, si);
  });
  await t.test('al arrancar dice en el registro a quién le llega cada uno, sin mandar nada', async () => {
    limpiar(); const l = []; await Q.bitacoraAvisos((x) => l.push(x)); assert.equal(tel.length, 0);
    assert.match(l[0], /deyes1 → Yesica y Sebastián, debla1 → Blanca y Sebastián, degia1 → Giancarlo y Sebastián, denad1 → Sebastián \(sin operador\), deotr1 → Sebastián,/);
  });
});
