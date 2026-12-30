// Por llamar (30-dic-2026, Sebastián por voz: "Después de, no sé, 48 horas de que no responde, lo pasamos a la cola [...] de llamada"), con las
// rutas y la base reales (PRUEBAS_PG_URL). El paso de las 48 horas se recorre moviendo el reloj de la lista, no los datos. Que nada salga a
// internet se comprueba al final: la cola no le escribe a nadie.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const PG = process.env.PRUEBAS_PG_URL, H = 3600e3;
test('Por llamar: a las 48 horas sin respuesta, cada operador con los suyos', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('llamar');
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista` });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/cuentas/index.js')).migrarCuentas();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), W = await import('../src/prospectos/whatsapp.js');
  await N.migrarNegocios(); await W.migrarWhatsapp();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  const T0 = new Date(Math.floor(Date.now() / 1000) * 1000), en = (h) => new Date(+T0 + h * H);
  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}`, url: `https://x.example/${i}` })));
  let k = 0;
  /** Un negocio al que se le escribió en T0. envios: [canal, estado, detalle]. */
  const alta = async (folio, nombre, asignado, { x = {}, envios = [['whatsapp', 'manual', {}]], creado = T0 } = {}) => {
    const cel = `99900000${String(++k).padStart(2, '0')}`, { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, telefono, estado, token, opciones, asignado_a, propuestas_aprobadas_en) VALUES ($1,$2,'restaurante','Mérida',$3,$4,$5,'contactado',$6,$7,$8,$9) RETURNING id`,
      [`g-${folio}`, folio, nombre, cel, x.telefono === undefined ? `999 111 00${String(k).padStart(2, '0')}` : x.telefono, `tok-${folio}`, ops, asignado, en(-1)]))[0];
    for (const [c, v] of Object.entries(x)) if (c !== 'telefono') await q(`UPDATE prospeccion.negocios SET ${c}=$2 WHERE id=$1`, [id, v]);
    for (const [canal, estado, d] of envios) await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, destino, detalle, creado) VALUES ($1,$2,0,$3,$4,$5,$6)`, [id, canal, estado, canal === 'whatsapp' ? `52${cel}` : null, JSON.stringify({ manual: true, codigo: 'bcd2345', ...d }), creado]);
    return { id, folio, cel };
  };
  const ANA = 'ana@x.mx', BEA = 'bea@x.mx';
  const a = await alta('anaaa1', 'Café de Ana', ANA), b = await alta('beaaa1', 'Café de Bea', BEA), libre = await alta('libre1', 'Café Libre', null);

  const { Hono } = await import('hono');
  const app = new Hono(), cta = (email, operador) => { const id = crypto.randomUUID(); return { email, operador, id, ids: [id] }; };
  const CUENTAS = { ana: cta('Ana@x.mx', 'asignado'), bea: cta(BEA, 'asignado'), general: cta('g@x.mx', 'general') };
  let reloj = T0;
  N.registrarNegocios(app, async (c) => ({ cuenta: CUENTAS[c.req.header('x-quien')] }), { leer: (o) => N.leerNegocios({ ...o, ahora: reloj, chat: async () => [] }) });
  const h = (quien) => ({ host: 'websites.timewins.ai', origin: 'https://websites.timewins.ai', 'x-quien': quien });
  const lista = async (quien, horas) => { reloj = en(horas); return (await (await app.request('/negocios/datos', { headers: h(quien) })).json()).items; };
  const cola = async (quien, horas) => (await lista(quien, horas)).filter((x) => x.e === 'llamar').map((x) => x.f).sort();
  const etapa = async (folio, horas, quien = 'general') => (await lista(quien, horas)).find((x) => x.f === folio)?.e;
  const post = async (quien, ruta) => { const r = await app.request(ruta, { method: 'POST', headers: h(quien) }); return r.json(); };
  let w = 0;
  const contesta = async (x, texto) => { const c = []; await W.entrante({ whatsappInboundMessage: { from: `+521${x.cel}`, wamid: `w${++w}`, type: 'text', text: { body: texto } } }, { atender: async () => ({ respuestas: [] }), avisar: async () => {}, clasificar: async () => ({ tema: 'pagina' }), segundoPlano: (f) => c.push(f()) }); await Promise.all(c); };

  await t.test('con 47 horas y 59 minutos sigue en Enviados; con 48 pasa solo a Por llamar', async () => {
    assert.equal(N.LLAMAR_MS, 48 * H);
    for (const x of [0, 24, 48 - 1 / 60]) { assert.deepEqual(await cola('general', x), [], `${x} horas`); assert.equal(await etapa('anaaa1', x), 'enviados'); }
    assert.deepEqual(await cola('general', 48), ['anaaa1', 'beaaa1', 'libre1']);
    assert.equal((await lista('general', 48)).filter((x) => x.f === 'anaaa1').length, 1, 'en una sola solapa');
  });
  await t.test('cada operador ve en su cola solo los suyos; el que nadie tiene no se pierde', async () => {
    assert.deepEqual(await cola('ana', 50), ['anaaa1']); assert.deepEqual(await cola('bea', 50), ['beaaa1']);
    assert.equal(await etapa('beaaa1', 50, 'ana'), undefined, 'ni en su cola ni en otra solapa');
    assert.equal(await etapa('libre1', 50, 'ana'), 'enviados', 'sin asignar: a los operadores les sigue saliendo en Enviados');
    const html = await (await app.request('/negocios', { headers: h('ana') })).text(); assert.ok(html.includes('Café de Ana')); assert.ok(!html.includes('Café de Bea'), 'tampoco viene escondido en la página');
  });
  await t.test('trae el teléfono de su ficha de Google, cuándo se le escribió y con qué criterio está ahí', async () => {
    const x = (await lista('ana', 50)).find((y) => y.f === 'anaaa1');
    assert.deepEqual([x.tel.n, x.tel.l, x.tel.duda], ['+52 999 111 0001', '+529991110001', '']);
    assert.match(x.cuando, /^el \d+ de [a-z]+, \d+:\d\d [ap]\.m\.$/); assert.equal(x.s, 'No ha abierto la liga'); assert.equal(x.tarde, null);
    assert.equal((await lista('ana', 24 * 4 + 1)).find((y) => y.f === 'anaaa1').tarde, 'Atrasado: 4 días sin respuesta, el límite es 3', 'el atraso sigue con su criterio de siempre');
    await alta('nofon1', 'Sin Google', ANA, { x: { telefono: null } });
    assert.match((await lista('ana', 50)).find((y) => y.f === 'nofon1').tel.duda, /no viene de su ficha de Google/);
    await alta('nada11', 'Sin Teléfono', ANA, { x: { telefono: null, celular: null } });
    const s = (await lista('ana', 50)).find((y) => y.f === 'nada11'); assert.deepEqual([s.e, s.tel.n, s.tel.l], ['llamar', '', ''], 'no desaparece: se dice que falta'); assert.match(s.tel.duda, /No tenemos su teléfono/);
  });
  await t.test('el mismo teléfono en dos negocios: a cada quien se le dice sin nombrarle el ajeno', async () => {
    await alta('mismo1', 'Dos de Ana', ANA, { x: { telefono: '999 555 0001' } }); await alta('mismo2', 'Secreto de Bea', BEA, { x: { telefono: '+52 1 999 555 0001' } });
    const duda = async (quien, f) => (await lista(quien, 50)).find((y) => y.f === f).tel.duda;
    assert.equal(await duda('ana', 'mismo1'), 'Este número también aparece en otro negocio. Al contestar, comprueba que hablas con Dos de Ana.');
    assert.equal(await duda('general', 'mismo1'), 'Este número también aparece en Secreto de Bea. Al contestar, comprueba que hablas con Dos de Ana.');
    reloj = en(50); assert.ok(!(await (await app.request('/negocios', { headers: h('ana') })).text()).includes('Secreto de Bea'));
  });
  await t.test('en la página del guion: tampoco nombra lo ajeno, y no manda a aprobar ni a enviar propuestas', async () => {
    const I = await import('../src/prospectos/automaticos.js'); await I.interruptores({ fresco: true }); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('auto_ofertas','si') ON CONFLICT (clave) DO UPDATE SET valor='si'`); await I.interruptores({ fresco: true });
    const ver = async (quien, f) => { const r = await app.request(`/negocios/${f}/promociones`, { headers: h(quien) }); return [r.status, await r.text()]; };
    const [s, html] = await ver('ana', 'mismo1'); assert.equal(s, 200); assert.ok(!html.includes('Secreto de Bea')); assert.match(html, /también aparece en otro negocio/); assert.ok((await ver('general', 'mismo1'))[1].includes('Secreto de Bea'));
    assert.match(html, /ya se le mandó su liga/); assert.doesNotMatch(html, /toca (?:&quot;|")Enviar Propuestas/); assert.equal((await ver('bea', 'mismo1'))[0], 409);
    await alta('guionc', 'Por correo guion', ANA, { envios: [['whatsapp', 'sin_whatsapp', {}], ['correo', 'enviado', {}]] }); assert.match((await ver('ana', 'guionc'))[1], /no tiene WhatsApp y ya se le mandó su liga por otro lado/);
    await alta('guionn', 'Nada enviado', ANA, { envios: [] }); assert.match((await ver('ana', 'guionn'))[1], /Enviar Propuestas/);
  });
  await t.test('una fecha rara en un envío no tumba la lista', async () => {
    let i = 0;
    for (const enviado of ['2026-13-45T10:00:00Z', '2026-01-10T25:00:00Z', '2026-01-00T10:00:00Z', '2026-01-10Tbasura', '', true]) { const f = `raro${++i}x`; await alta(f, 'Fecha rara', ANA, { envios: [['whatsapp', 'enviado', { enviado }]] }); assert.equal(await etapa(f, 47), 'enviados', String(enviado)); assert.equal(await etapa(f, 50), 'llamar', 'se cuenta desde que se anotó'); }
    await alta('raro9x', 'Día que no existe', ANA, { envios: [['whatsapp', 'enviado', { enviado: '2026-02-30T10:00:00Z' }]] }); assert.ok((await lista('ana', 50)).length > 5, 'la lista sigue saliendo');
  });
  await t.test('abrir la liga o mandarle un seguimiento no es contestar', async () => {
    const x = await alta('abrio1', 'Abrió', ANA); await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo, creado) VALUES ($1,'ver','bcd2345',$2),($1,'seguimiento_manual',NULL,$3)`, [x.id, en(3), en(30)]);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, creado) VALUES ($1,'whatsapp',1,'enviado',$2)`, [x.id, en(30)]);
    assert.equal(await etapa('abrio1', 47), 'enviados'); const y = (await lista('ana', 48)).find((z) => z.f === 'abrio1'); assert.equal(y.e, 'llamar'); assert.match(y.s, /^Abrió su liga el/);
  });
  await t.test('si contesta antes, no entra; si contesta estando en la cola, sale solo', async () => {
    const antes = await alta('antes1', 'Contestó antes', ANA); await contesta(antes, 'Hola, me interesa');
    assert.equal(await etapa('antes1', 24), 'interesados'); assert.equal(await etapa('antes1', 72), 'interesados');
    assert.ok((await cola('ana', 72)).includes('anaaa1')); await contesta(a, 'Ya lo vimos');
    const x = (await lista('ana', 72)).find((y) => y.f === 'anaaa1'); assert.deepEqual([x.e, x.m], ['interesados', 'Ya lo vimos']);
  });
  await t.test('elegir en su liga, dar "Ya me contestó" o pedir la baja también lo sacan', async () => {
    const e = await alta('elige1', 'Eligió', ANA), m = await alta('manoo1', 'Contestó por otro lado', ANA), z = await alta('bajaa1', 'No le interesa', ANA);
    for (const f of ['elige1', 'manoo1', 'bajaa1']) assert.equal(await etapa(f, 60), 'llamar', f);
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion, creado) VALUES ($1,'elige',2,$2)`, [e.id, en(61)]);
    assert.equal((await post('bea', '/negocios/manoo1/contesto')).ok, false, 'otra operadora no puede'); assert.equal(await etapa('manoo1', 62), 'llamar');
    assert.equal((await post('ana', '/negocios/manoo1/contesto')).ok, true); void m;
    await q('UPDATE prospeccion.negocios SET baja=true WHERE id=$1', [z.id]);
    assert.deepEqual([await etapa('elige1', 62), await etapa('manoo1', 62), await etapa('bajaa1', 62)], ['interesados', 'interesados', 'bajas']);
    const y = await alta('bajab1', 'Dijo que no antes', ANA, { x: { baja: true } }); void y; assert.equal(await etapa('bajab1', 100), 'bajas');
    await q(`UPDATE prospeccion.negocios SET pago_estado='pagado', suscripcion_estado='activa' WHERE folio='libre1'`); assert.equal(await etapa('libre1', 100), 'clientes');
  });
  await t.test('las 48 horas cuentan desde que el mensaje salió, no desde que quedó en la fila', async () => {
    await alta('filaa1', 'Esperó en la fila', ANA, { envios: [['whatsapp', 'enviado', { manual: undefined, enviado: en(12).toISOString() }]] });
    assert.equal(await etapa('filaa1', 48), 'enviados'); assert.equal(await etapa('filaa1', 60), 'llamar');
    await alta('pende1', 'Todavía no sale', ANA, { envios: [['whatsapp', 'pendiente', {}]] }); assert.equal(await etapa('pende1', 100), 'listos', 'sin mensaje no hay llamada');
    await alta('error1', 'No salió', ANA, { envios: [['whatsapp', 'error', {}]] }); assert.equal(await etapa('error1', 100), 'listos');
  });
  await t.test('sin WhatsApp: cuenta el mensaje que sí se le mandó por otro lado', async () => {
    await alta('correo', 'Por correo', ANA, { envios: [['whatsapp', 'sin_whatsapp', {}], ['correo', 'enviado', { enviado: en(5).toISOString() }]] });
    assert.equal(await etapa('correo', 48), 'enviados'); const x = (await lista('ana', 53)).find((y) => y.f === 'correo'); assert.deepEqual([x.e, x.sinWa, x.s], ['llamar', 1, 'No tiene WhatsApp: se le escribió por correo']);
  });
  await t.test('los que llegaron por el anuncio y los de una agencia no entran: van por otro camino', async () => {
    await alta('anunc1', 'Del anuncio', null, { x: { anuncio_en: T0 } }); await alta('agenc1', 'De agencia', null, { x: { agencia: JSON.stringify({ id: 1, nombre: 'Agencia X' }) } });
    assert.deepEqual([await etapa('anunc1', 100), await etapa('agenc1', 100)], ['enviados', 'enviados']);
  });
  await t.test('"No lo mandé" lo regresa a Por enviar desde la cola', async () => {
    assert.equal(await etapa('beaaa1', 60, 'bea'), 'llamar'); assert.equal((await post('bea', '/negocios/beaaa1/deshacer')).ok, true); assert.equal(await etapa('beaaa1', 60, 'bea'), 'listos'); void b;
  });
  await t.test('el registro de arranque dice cuántos hay por llamar, y nada le escribió a nadie', async () => {
    const dijo = []; reloj = en(60); await N.bitacoraNegocios({ leer: () => N.leerNegocios({ ahora: en(60), chat: async () => [] }), decir: (x) => dijo.push(x) });
    assert.match(dijo[0], /"llamar":\d+/); assert.ok(dijo.some((x) => x.startsWith('[negocios] llamar: ')));
    assert.deepEqual(salio.filter((x) => !/gohighlevel|leadconnector/.test(x)), []); 
  });
});
