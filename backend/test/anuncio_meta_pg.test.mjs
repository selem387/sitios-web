// De qué anuncio vino cada quien y lo que se le avisa a Meta, con Postgres (PRUEBAS_PG_URL) y un Meta de mentira. Nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL, LLAVE = 'EAAllaveDeMentira1234567890', UA = 'Mozilla/5.0 (Linux; Android 14) WhatsApp';
test('El anuncio del que vino y los avisos a Meta', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('meta');
  for (const k of ['META_CAPI_TOKEN', 'META_CAPI_DATASET', 'META_CAPI_WABA', 'META_ADS_CUENTA', 'META_GRAPH_VERSION', 'GHL_PIT_PROSPECTOS']) delete process.env[k];
  Object.assign(process.env, { NODE_ENV: 'test', PUBLIC_URL: 'https://api.prueba', URL_CLIENTES: 'https://websites.timewins.ai', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PROSPECCION_GHL_EMBUDO: '0', PROSPECCION_WEBHOOK_CLAVE: 'clave' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const { cuerpo } = await import('../src/prospectos/anuncio_etapas_pagina.js'), E = await import('../src/prospectos/anuncio_etapas.js'), K = await import('../src/prospectos/anuncio_clics.js'), M = await import('../src/prospectos/anuncio_meta.js'), I = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), W = await import('../src/prospectos/whatsapp.js'), S = await import('../src/prospectos/vendedora.js'), G = await import('../src/prospectos/anuncio_ghl.js');
  const original = globalThis.fetch, error = console.error, dichos = [], salio = []; globalThis.fetch = async (u) => { salio.push(String(u)); throw new Error('sin internet en la prueba'); };
  console.error = (...x) => dichos.push(x.join(' '));
  t.after(async () => { globalThis.fetch = original; console.error = error; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  await E.losDelAnuncio(); await M.migrarMeta(); await I.cambiar('anuncio_meta', false);
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1)`, [JSON.stringify({ anuncios: { '120210000000000001': 'cafeteria' }, pruebas: ['9990000999'] })]);
  const hace = (min) => new Date(Date.now() - min * 60e3); let k = 0;
  const evento = (cel, ref, wamid = `w${++k}`) => ({ body: { type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc${wamid}`, wamid, from: `+521${cel}`, to: '+5219990007636', type: 'text', text: { body: 'Lo quiero' }, ...(ref ? { referral: ref } : {}) } } });
  const ref = (id, clic, titulo = 'Cafés') => ({ source_url: 'https://fb.me/x', source_type: 'ad', source_id: id, headline: titulo, ctwa_clid: clic });
  const escribe = (...x) => W.entrante(evento(...x), { atender: async () => {}, avisar: async () => {}, mandar: async () => { throw new Error('no debía mandar'); } });
  const clics = () => q('SELECT cel, anuncio, titulo, clic, de_alta FROM prospeccion.anuncios_clics ORDER BY id');
  /** Un negocio que escribió por el anuncio hace 60 minutos y confirmó hace 50. */
  const alta = async (cel, clic, x = {}) => {
    const [n] = await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, anuncio_en, prueba, agencia, planes_desde) VALUES ($1,$1,'cafeteria','x',$2,$3,$4,$5,$6,$7) RETURNING *`, [`fo${1000 + ++k}`, `Café ${k}`, cel, hace(60), x.prueba || false, x.agencia || null, x.planes || null]);
    const [a] = await q(`INSERT INTO prospeccion.anuncios (cel, estado, negocio_id, anuncio, creado, pedido_en, motivo, ensayo) VALUES ($1,'armando',$2,$3,$4,$5,$6,$7) RETURNING id`, [cel, n.id, JSON.stringify({ tipo: 'ad', id: x.ad || '120210000000000001', titulo: 'Cafés', clic }), x.escribio || hace(60), x.confirmo || hace(50), x.motivo || null, x.ensayo || false]);
    return { ...n, a: a.id };
  };
  const de = async (n) => (await E.losDelAnuncio()).find((x) => x.negocio_id === n.id);

  await t.test('todo apagado: se anota de qué anuncio vino, sin contestar, también si no está dado de alta o el negocio ya estaba; una vez por mensaje', async () => {
    assert.equal(await I.encendido('anuncio', { fresco: true }), false); assert.equal(await I.encendido('anuncio_meta', { fresco: true }), false);
    await escribe('9990000301', ref('120210000000000001', 'clicA'), 'rep'); await escribe('9990000301', ref('120210000000000001', 'clicA'), 'rep');
    await escribe('9990000302', ref('777', 'clicB', 'Otro anuncio')); await escribe('9990000303', null);
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular) VALUES ('ya','ya','cafeteria','x','Ya Estaba','9990000304')`); await escribe('9990000304', ref('777', 'clicC', 'Otro anuncio'));
    assert.deepEqual(await clics(), [{ cel: '9990000301', anuncio: '120210000000000001', titulo: 'Cafés', clic: 'clicA', de_alta: true }, { cel: '9990000302', anuncio: '777', titulo: 'Otro anuncio', clic: 'clicB', de_alta: false }, { cel: '9990000304', anuncio: '777', titulo: 'Otro anuncio', clic: 'clicC', de_alta: false }]);
    assert.deepEqual(await K.fueraDelEmbudo(), [{ anuncio: '777', titulo: 'Otro anuncio', personas: 2, sin_alta: 2 }, { anuncio: '120210000000000001', titulo: 'Cafés', personas: 1, sin_alta: 0 }]);
    assert.deepEqual(salio, []);
  });

  await t.test('el que lo trajo no cambia si después toca otro; si WhatsApp no lo dijo al empezar, sirve el que se sepa después', async () => {
    const n = await alta('9990000310', 'c1'); await escribe('9990000310', ref('888', 'c2', 'Segundo'));
    let x = await de(n); assert.deepEqual([x.anuncio, x.titulo, x.clics.map((c) => c.clic)], ['120210000000000001', 'Cafés', ['c1', 'c2']]); assert.equal(G.anuncioDe(x), 'Cafés (120210000000000001)');
    const m = await alta('9990000311', null); await q('UPDATE prospeccion.anuncios SET anuncio=NULL WHERE id=$1', [m.a]); assert.equal((await de(m)).anuncio, null); assert.equal(G.anuncioDe(await de(m)), 'No se sabe');
    await escribe('9990000311', ref('888', 'c3', 'Segundo')); assert.equal((await de(m)).anuncio, '888');
    // El mismo toque en los dos lados es uno.
    assert.equal(E.toquesDe([{ anuncio: { id: '1', clic: 'z' }, creado: hace(5) }], [{ anuncio: '1', clic: 'z', creado: hace(5) }]).length, 1);
    await q('DELETE FROM prospeccion.anuncios'); await q('DELETE FROM prospeccion.anuncios_clics');
  });

  const pedidos = [], todos = []; let contesta = null;
  const pedir = async (u, o) => { pedidos.push({ u, m: o.method, h: o.headers, b: o.body ? JSON.parse(o.body) : null }); todos.push(pedidos.at(-1).b); const r = contesta?.(u, pedidos.at(-1)); if (r instanceof Error) throw r; return new Response(JSON.stringify(r?.j || { events_received: 1, fbtrace_id: 'x' }), { status: r?.s || 200 }); };
  const avisa = (x = {}) => M.avisar({ pedir, ...x }), estados = async (n) => Object.fromEntries((await q('SELECT aviso, estado FROM prospeccion.anuncio_meta WHERE negocio_id=$1', [n.id])).map((x) => [x.aviso, x.estado]));
  let uno;
  await t.test('apagado no lee ni manda; encendido sin sus llaves, tampoco', async () => {
    uno = await alta('9990000320', 'toque1');
    assert.deepEqual(await avisa({ leer: async () => { throw new Error('no debía leer'); } }), { apagado: true });
    await I.cambiar('anuncio_meta', true); assert.deepEqual(await avisa({ leer: async () => { throw new Error('no debía leer'); } }), { faltan: ['META_CAPI_TOKEN', 'META_CAPI_DATASET', 'META_CAPI_WABA'] });
    Object.assign(process.env, { META_CAPI_TOKEN: LLAVE, META_CAPI_DATASET: '111222333', META_CAPI_WABA: '444555666' }); assert.deepEqual(pedidos, []);
  });
  await t.test('confirmó su negocio: exactamente lo que Meta pide, y una sola vez', async () => {
    assert.deepEqual(await avisa(), { enviados: 1, rechazados: 0, pendientes: 0, sin_confirmar: 0 });
    assert.equal(pedidos[0].u, 'https://graph.facebook.com/v27.0/111222333/events'); assert.equal(pedidos[0].h.Authorization, `Bearer ${LLAVE}`); assert.ok(!pedidos[0].u.includes(LLAVE));
    const x = await de(uno); assert.deepEqual(pedidos[0].b, { data: [{ event_name: 'LeadSubmitted', event_time: Math.floor(+x.fechas.confirmo / 1000), event_id: `anuncio-${uno.id}-confirmo`, action_source: 'business_messaging', messaging_channel: 'whatsapp', user_data: { whatsapp_business_account_id: '444555666', ctwa_clid: 'toque1' } }] });
    assert.deepEqual(await avisa(), { enviados: 0, rechazados: 0, pendientes: 0, sin_confirmar: 0 }); assert.equal(pedidos.length, 1);
  });
  await t.test('vio los planes: en su calendario y con su navegador; si los abrió el equipo, no', async () => {
    const { token } = await C.guardar({ referencia: `prospecto:${uno.folio}:2027-02`, negocio: uno.nombre, mes: '2027-02', publicaciones: [{ dia: 1, texto: 'x', imagen: 'https://x.mx/1.jpg', video: 'https://x.mx/1.mp4' }], flotante: true });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en) VALUES ($1,'2027-02','listo','[]',$2,now(),now())`, [uno.id, token]);
    const { Hono } = await import('hono'), app = new Hono(); let equipo = true;
    C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira: async () => ({ equipo, operador: false }), mismoSitio: () => true });
    const ve = (tipo) => app.request(`/calendario/${token}/evento`, { method: 'POST', headers: { 'user-agent': UA }, body: JSON.stringify({ tipo }) }), nav = () => q('SELECT negocio_id, navegador FROM prospeccion.anuncio_navegador');
    await ve('planes'); assert.deepEqual(await nav(), []); equipo = false; await ve('abierto'); await ve('planes'); assert.deepEqual(await nav(), [{ negocio_id: uno.id, navegador: UA }]);
    pedidos.length = 0; assert.equal((await avisa()).enviados, 1); const [e] = pedidos[0].b.data;
    assert.deepEqual({ ...e, event_time: 0 }, { event_name: 'ViewContent', event_time: 0, event_id: `anuncio-${uno.id}-planes`, action_source: 'website', event_source_url: 'https://websites.timewins.ai/calendario', user_data: { ctwa_clid: 'toque1', client_user_agent: UA }, custom_data: { content_name: 'planes' } });
    assert.ok(!JSON.stringify(pedidos).includes(token));
  });
  await t.test('pagó: lo que cobró Stripe y su moneda; un cobro de prueba o en cero no cuenta', async () => {
    const s = { id: 'cs_1', client_reference_id: `pro_${uno.id}`, payment_status: 'paid', currency: 'mxn', amount_total: 30050, metadata: {} }, n = { ...uno, anuncio_en: hace(60) };
    assert.equal(await M.anotarPago(n, s, { livemode: false }), false); assert.equal(await M.anotarPago(n, s, {}), false); assert.equal(await M.anotarPago(n, { ...s, amount_total: 0 }, { livemode: true }), false); assert.equal(await M.anotarPago((await q(`SELECT * FROM prospeccion.negocios WHERE folio='ya'`))[0], s, { livemode: true }), false); assert.equal(await M.anotarPago({ ...n, prueba: true }, s, { livemode: true }), false); assert.equal(await M.anotarPago({ ...n, agencia: { id: 1 } }, s, { livemode: true }), false);
    // Su cobro de verdad, por donde avisa Stripe.
    const r = await S.procesarPagoProspecto({ type: 'checkout.session.completed', livemode: true, created: Math.floor(Date.now() / 1000), data: { object: s } }, { avisar: async () => {}, enviar: async () => {} }); assert.ok(r.ok, JSON.stringify(r));
    assert.deepEqual((await q('SELECT sesion, negocio_id, monto::float, moneda FROM prospeccion.anuncio_pagos')), [{ sesion: 'cs_1', negocio_id: uno.id, monto: 300.5, moneda: 'MXN' }]);
    pedidos.length = 0; assert.equal((await avisa()).enviados, 1); const [e] = pedidos[0].b.data;
    assert.deepEqual([e.event_name, e.action_source, e.custom_data, e.user_data], ['Purchase', 'website', { value: 300.5, currency: 'MXN' }, { ctwa_clid: 'toque1', client_user_agent: UA }]);
    assert.deepEqual(await estados(uno), { confirmo: 'enviado', planes: 'enviado', pago: 'enviado' }); assert.equal((await avisa()).enviados, 0);
  });
  await t.test('no salen los de prueba, los ensayos, el de una agencia, quien ya era cliente, quien no tocó un anuncio ni lo de hace más de 7 días', async () => {
    pedidos.length = 0;
    await alta('9990000999', 'x1'); await alta('9990000321', 'x2', { ensayo: true }); await alta('9990000322', 'x3', { agencia: { id: 1 } }); await alta('9990000323', 'x4', { prueba: true }); await alta('9990000324', 'x5', { motivo: 'ya es cliente' }); // el de prueba y este tampoco cuentan en los números
    { const l = await E.losDelAnuncio(); assert.equal(E.resumenes(l).todos.escribieron, l.length - 2); }
    await alta('9990000325', null);
    await alta('9990000326', 'x6', { escribio: hace(60 * 24 * 8), confirmo: hace(60 * 24 * 7) });
    // Tocó el anuncio después de confirmar: ese anuncio no lo trajo.
    await alta('9990000327', null); await escribe('9990000327', ref('120210000000000001', 'tarde'));
    // Los planes sin saber desde qué navegador: Meta lo rechazaría. Lo otro sí sale.
    const n = await alta('9990000328', 'x8', { planes: hace(10) });
    assert.deepEqual(await avisa(), { enviados: 1, rechazados: 0, pendientes: 0, sin_confirmar: 0 }); assert.equal(pedidos[0].b.data[0].event_id, `anuncio-${n.id}-confirmo`); assert.ok((await de(n)).fechas.planes);
    // Dos negocios con el mismo toque: uno.
    await alta('9990000329', 'x8'); assert.equal((await avisa()).enviados, 0);
  });
  await t.test('si no contestó o falló de su lado pudo llegar: no se repite; un "no" claro sí, más tarde', async () => {
    pedidos.length = 0; const a = await alta('9990000330', 'y1'); contesta = () => new Error('timeout'); assert.equal((await avisa()).sin_confirmar, 1); assert.deepEqual(await estados(a), { confirmo: 'sin_confirmar' });
    contesta = null; assert.equal((await avisa()).enviados, 0); assert.equal(pedidos.length, 1);
    const b = await alta('9990000331', 'y2'); contesta = () => ({ s: 500, j: { error: { code: 2, message: 'x' } } }); assert.equal((await avisa()).sin_confirmar, 1); contesta = null; assert.equal((await avisa()).enviados, 0); assert.deepEqual(await estados(b), { confirmo: 'sin_confirmar' });
    const c = await alta('9990000332', 'y3'), d = await alta('9990000333', 'y4'); pedidos.length = 0;
    contesta = (u, p) => (p.b.data[0].user_data.ctwa_clid === 'y3' ? { s: 400, j: { error: { code: 100, message: `Invalid parameter ${LLAVE}` } } } : null);
    const r = await avisa(); assert.deepEqual([r.enviados, r.rechazados], [1, 1], 'uno malo no detiene a los demás'); assert.deepEqual([await estados(c), await estados(d)], [{ confirmo: 'rechazado' }, { confirmo: 'enviado' }]);
    contesta = null; assert.equal((await avisa()).enviados, 0, 'espera'); await q(`UPDATE prospeccion.anuncio_meta SET espera=now() - interval '1 minute' WHERE estado='rechazado'`); assert.equal((await avisa()).enviados, 1); assert.deepEqual(await estados(c), { confirmo: 'enviado' });
    assert.ok(dichos.some((x) => /anuncio meta/.test(x))); assert.ok(!dichos.join('\n').includes(LLAVE) && !dichos.join('\n').includes('y3')); assert.ok(!JSON.stringify(await q('SELECT error FROM prospeccion.anuncio_meta')).includes(LLAVE));
  });
  await t.test('en mensajería, lo que ni salió de aquí se vuelve a intentar', async () => {
    const a = await alta('9990000334', 'y5'); contesta = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }); assert.equal((await avisa()).pendientes, 1); assert.deepEqual(await estados(a), { confirmo: 'pendiente' });
    contesta = null; assert.equal((await avisa()).enviados, 0, 'espera'); assert.equal((await avisa({ ahora: new Date(Date.now() + 11 * 60e3) })).enviados, 1); assert.deepEqual(await estados(a), { confirmo: 'enviado' });
  });
  await t.test('planes y pago: si pudo llegar se repite igual, porque Meta reconoce su número; pasados casi dos días, ya no', async () => {
    const a = await alta('9990000335', 'y6'); await M.anotarNavegador(a, UA); await avisa(); await q('UPDATE prospeccion.negocios SET planes_desde=now() WHERE id=$1', [a.id]);
    pedidos.length = 0; contesta = () => new Error('timeout'); assert.equal((await avisa()).pendientes, 1); contesta = null; assert.equal((await avisa({ ahora: new Date(Date.now() + 11 * 60e3) })).enviados, 1); assert.equal(pedidos.length, 2); assert.deepEqual(pedidos[0].b, pedidos[1].b);
    await q(`UPDATE prospeccion.anuncio_meta SET estado='pendiente', dudoso_desde=now() - interval '41 hours', espera=NULL WHERE negocio_id=$1 AND aviso='planes'`, [a.id]); pedidos.length = 0; await avisa(); assert.equal(pedidos.length, 0); assert.equal((await estados(a)).planes, 'sin_confirmar');
  });
  await t.test('Meta lo recibió y la base falló al anotarlo: no se toma por un rechazo ni sale otra vez', async () => {
    const a = await alta('9990000336', 'y7'); await q(`CREATE FUNCTION truena() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.estado='enviado' THEN RAISE EXCEPTION 'sin base'; END IF; RETURN NEW; END $f$`); await q('CREATE TRIGGER truena BEFORE UPDATE ON prospeccion.anuncio_meta FOR EACH ROW EXECUTE FUNCTION truena()');
    pedidos.length = 0; await assert.rejects(avisa(), /sin base/); await q('DROP TRIGGER truena ON prospeccion.anuncio_meta'); assert.equal(pedidos.length, 1); assert.deepEqual(await estados(a), { confirmo: 'enviando' });
    await q(`UPDATE prospeccion.anuncio_meta SET actualizado=now() - interval '20 minutes' WHERE negocio_id=$1`, [a.id]); await avisa({ ahora: new Date(Date.now() + 7 * 36e5) }); assert.equal(pedidos.length, 1); assert.deepEqual(await estados(a), { confirmo: 'sin_confirmar' });
  });
  await t.test('uno que ya estaba en la base y tocó el anuncio también: su pago se anota; sin haber abierto su calendario se dice que no se pudo avisar', async () => {
    const a = await alta('9990000337', 'y8'); await q('UPDATE prospeccion.negocios SET anuncio_en=NULL WHERE id=$1', [a.id]); const n = { ...a, anuncio_en: null };
    assert.equal(await M.anotarPago(n, { id: 'cs_9', currency: 'mxn', amount_total: 30000 }, { livemode: true }), true); assert.equal((await M.estadoMeta()).pagos_sin_navegador, 1); await avisa(); assert.equal((await estados(a)).pago, undefined);
    assert.equal(await M.anotarNavegador(n, UA), true); await q(`UPDATE prospeccion.negocios SET pago_estado='pagado' WHERE id=$1`, [a.id]); await avisa(); assert.equal((await estados(a)).pago, 'enviado'); assert.equal((await M.estadoMeta()).pagos_sin_navegador, 0);
  });
  await t.test('la llave vencida detiene la ronda; dos servidores a la vez mandan uno; un reinicio a la mitad queda sin confirmar', async () => {
    const a = await alta('9990000340', 'z1'), b = await alta('9990000341', 'z2'); pedidos.length = 0; contesta = () => ({ s: 400, j: { error: { code: 190, message: 'expired' } } });
    assert.match((await avisa()).parado, /190/); assert.equal(pedidos.length, 1); contesta = null; await q(`DELETE FROM prospeccion.anuncio_meta WHERE estado='rechazado'`);
    pedidos.length = 0; let entro, suelta; const dentro = new Promise((ok) => { entro = ok; }), espera = new Promise((ok) => { suelta = ok; }), uno_ = M.avisar({ pedir: async (...x) => { entro(); await espera; return pedir(...x); } });
    await dentro; assert.deepEqual(await avisa(), { ocupado: true }, 'el otro servidor ya va a la mitad'); suelta(); assert.equal((await uno_).enviados, 2); assert.equal(pedidos.length, 2); assert.deepEqual([await estados(a), await estados(b)], [{ confirmo: 'enviado' }, { confirmo: 'enviado' }]);
    await q(`UPDATE prospeccion.anuncio_meta SET estado='enviando', actualizado=now() - interval '20 minutes' WHERE negocio_id=$1`, [a.id]); pedidos.length = 0; await avisa(); assert.equal(pedidos.length, 0); assert.deepEqual(await estados(a), { confirmo: 'sin_confirmar' });
  });
  await t.test('nada de lo que salió lleva su nombre, su celular ni su folio', () => { const t_ = JSON.stringify(todos); assert.ok(todos.length > 8 && !/999000|Café|fo1\d{3}/.test(t_)); assert.deepEqual(salio.filter((u) => u.includes('facebook')), []); });

  await t.test('lo gastado: solo lee, solo los nuestros, y volver a leerlo no lo suma', async () => {
    delete process.env.META_ADS_CUENTA; assert.deepEqual(await M.traerCostos({ pedir }), { faltan: ['META_ADS_CUENTA'] }); await I.cambiar('anuncio_meta', false); assert.deepEqual(await M.traerCostos({ pedir }), { apagado: true }); await I.cambiar('anuncio_meta', true); process.env.META_ADS_CUENTA = 'act_999888777';
    const f = (ad_id, spend, date_start) => ({ ad_id, ad_name: 'Cafés video', spend, account_currency: 'MXN', date_start }); pedidos.length = 0;
    contesta = (u) => (u.includes('after=sig') ? { j: { data: [f('120210000000000001', '50.25', '2027-01-06')] } } : { j: { data: [f('120210000000000001', '100', '2027-01-05'), f('999', '70', '2027-01-05')], paging: { cursors: { after: 'sig' }, next: 'https://x' } } });
    const dias = () => { const r = JSON.parse(new URL(pedidos.at(-1).u).searchParams.get('time_range')); return (Date.parse(r.until) - Date.parse(r.since)) / 864e5; };
    await q(`DELETE FROM prospeccion.anuncios_clics WHERE anuncio <> '120210000000000001'`); { const bien = contesta; contesta = (u) => (u.includes('after=sig') ? new Error('timeout') : bien(u)); await assert.rejects(M.traerCostos({ pedir }), /no contestó/); contesta = bien; assert.deepEqual(await M.costos(), {}, 'a medias no se guarda'); }
    assert.deepEqual(await M.traerCostos({ pedir }), { anuncios: 1 }); assert.equal(dias(), 90, 'la primera vez, todo lo suyo'); await M.traerCostos({ pedir }); assert.ok(dias() <= 8, String(dias()));
    await M.traerCostos({ pedir, ahora: new Date(Date.now() + 20 * 864e5) }); assert.ok(dias() >= 27, 'estuvo caído: lo que faltó');
     assert.ok(pedidos.every((p) => p.m === 'GET' && p.u.startsWith('https://graph.facebook.com/v27.0/act_999888777/insights?') && !p.u.includes(LLAVE)));
    assert.deepEqual(await M.costos(), { '120210000000000001': { nombre: 'Cafés video', gasto: 150.25, moneda: 'MXN' } }); assert.equal((await M.costos({ desde: '2027-01-06', hasta: '2027-01-06' }))['120210000000000001'].gasto, 50.25); contesta = null;
  });
  await t.test('la página: cada anuncio con sus pasos y cuánto costó', async () => {
    const l = await E.losDelAnuncio(), r = E.resumenes(l), html = cuerpo(r, l, { costos: await M.costos(), titulos: {}, fuera: [{ anuncio: '777', titulo: '<b>', personas: 2, sin_alta: 2 }], meta: await M.estadoMeta() }), x = r.por_anuncio['120210000000000001'];
    assert.ok(html.includes(`<td>Cafés video <small>(120210000000000001)</small></td><td>${x.escribieron}</td>`)); assert.ok(html.includes('$150.25 MXN')); assert.ok(html.includes(`$${(150.25 / x.escribieron).toFixed(2)} MXN`)); assert.ok(html.includes('2 de &lt;b&gt; (777), que no está dado de alta')); assert.match(html, /Avisos a Meta<\/h2><p>Encendidos\. Recibidos \d+/);
    // Sin nadie todavía, el que ya gastó sale igual.
    const vacio = cuerpo(E.resumenes([]), [], { costos: await M.costos(), meta: { prendido: false, faltan: [], por: {} } }); assert.ok(vacio.includes('Cafés video') && vacio.includes('Apagados: no sale ninguno.'));
    assert.ok(cuerpo(E.resumenes([]), []).length > 0);
  });
});
