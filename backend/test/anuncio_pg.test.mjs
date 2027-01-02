// El embudo del anuncio de punta a punta con Postgres (PRUEBAS_PG_URL): los mensajes entran por la misma ruta que usa n8n, y WhatsApp, Telegram,
// Google y el generador son de mentira. Al final se abre la liga como la abriría el café.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Del anuncio a su liga', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('anuncio');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'anuncio-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: 'https://yc.test', PROSPECCION_WEBHOOK_CLAVE: 'clave',
    GOOGLE_PLACES_KEY: 'k', TELEGRAM_REVISION_TOKEN: 'tg', TELEGRAM_API_URL: 'https://tg.test' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE prospeccion.gastos (id serial PRIMARY KEY, proveedor text, concepto text, usd numeric, creado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const A = await import('../src/prospectos/anuncio.js'), P = await import('../src/prospectos/anuncio_produccion.js'), I = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), N = await import('../src/prospectos/negocios.js'), R = await import('../src/prospectos/reporte_diario.js');
  await A.migrarAnuncio(); await (await import('../src/prospectos/telegram_revision.js')).migrar();
  await R.ligar(500, R.SEBASTIAN, 'Sebastián');
  const G = await import('../src/mes/generar.js'); await G.migrar();

  // Todo lo de afuera, de mentira.
  const lugar = (id, nombre, direccion, x = {}) => ({ id, displayName: { text: nombre }, formattedAddress: `${direccion}, 97000 Mérida, Yuc., México`, types: ['cafe'], primaryTypeDisplayName: { text: 'Cafetería' }, rating: 4.7, userRatingCount: 120, businessStatus: 'OPERATIONAL', ...x });
  const GOOGLE = [lugar('g-tinoc', 'Tinoc Café', 'C. 60 491, Centro'), lugar('g-man1', 'Manifiesto', 'C. 59 508, Centro'), lugar('g-man2', 'Manifiesto', 'C. 18 99, México'), lugar('g-viejo', 'Café Conocido', 'C. 1, Centro'), lugar('g-malo', 'Café Borroso', 'C. 2, Centro'), lugar('g-flojo', 'Café Flojo', 'C. 3, Centro'), lugar('g-solo', 'Café Solito', 'C. 4, Centro')];
  const original = globalThis.fetch, wa = [], tg = []; let rechaza = null;
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (u, o = {}) => {
    u = String(u?.url || u);
    if (u.endsWith('/whatsapp/messages/sendDirectly')) { if (rechaza) { rechaza = null; return json({ error: 'no' }, 400); } wa.push(JSON.parse(o.body)); return json({ id: `yc-${wa.length}` }); }
    if (u.startsWith('https://tg.test/')) { const metodo = u.split('/').at(-1), c = JSON.parse(o.body || '{}'); tg.push({ metodo, ...c }); return json({ ok: true, result: { message_id: tg.length } }); }
    if (u.endsWith('places:searchText')) { const palabra = JSON.parse(o.body).textQuery.toLowerCase(); return json({ places: GOOGLE.filter((p) => p.displayName.text.toLowerCase().split(' ').some((w) => w.length > 4 && palabra.includes(w))) }); }
    throw new Error('sin internet en la prueba'); // la IA tampoco contesta: el nombre se entiende a mano
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const { Hono } = await import('hono'), app = new Hono(), wrap = (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); };
  (await import('../src/prospectos/rutas.js')).registerProspectosRoutes(app);
  C.registerCalendarioRoutes(app, wrap);
  const { atender } = await import('../src/prospectos/rutas.js'), tw = new Hono(); tw.all('*', (c) => atender(c, new URL(c.req.url).pathname, '', 'timewins.site')); // así la abre timewins.site
  let k = 0;
  const AD = '120210000000000001';
  const llega = async (ev) => { const r = await app.request('/prospectos/v1/whatsapp/entrante', { method: 'POST', headers: { 'content-type': 'application/json', 'x-clave': 'clave' }, body: JSON.stringify(ev) }); assert.equal(r.status, 200); return r.json(); };
  const escribe = (cel, texto, { ad = null, wamid = `e${++k}` } = {}) => llega({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc_${wamid}`, wamid, from: `+521${cel}`, to: '+525535753914', type: 'text', text: { body: texto }, ...(ad ? { referral: { source_type: 'ad', source_id: ad } } : {}) } });
  const equipo = (cel, texto, wamid = `s${++k}`) => llega({ type: 'whatsapp.smb.message.echoes', whatsappMessage: { id: `yc_${wamid}`, wamid, from: '+525535753914', to: `+52${cel}`, type: 'text', text: { body: texto }, status: 'sent' } });
  const hasta = async (f, que) => { for (let i = 0; i < 100; i++) { const x = await f(); if (x) return x; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail(`no pasó: ${que}`); };
  const dice = (m) => m.text?.body ?? m.interactive.body.text; // con botones, su texto va en otro lado
  const leDijo = (cel, re) => hasta(async () => { const m = wa.find((x) => x.to === `+52${cel}` && re.test(dice(x))); return m && dice(m); }, `a ${cel}: ${re}`);
  const ultimo = (cel) => wa.findLast((m) => m.to === `+52${cel}`), nBotones = (m) => (m.interactive?.action.buttons || []).map((b) => b.reply);
  /** Toca un botón, o un renglón de la lista, del último mensaje que le llegó con ese título. */
  const toca = async (cel, titulo) => { await quieto(); const x = wa.findLast((m) => m.to === `+52${cel}` && m.interactive), b = [...nBotones(x), ...(x.interactive.action.sections || []).flatMap((y) => y.rows)].find((y) => y.title.startsWith(titulo)); assert.ok(b, `no hay botón ${titulo}: ${JSON.stringify(x.interactive.action)}`); const lista = !x.interactive.action.buttons, wamid = `b${++k}`;
    return llega({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc_${wamid}`, wamid, from: `+521${cel}`, to: '+525535753914', type: 'interactive', interactive: { type: lista ? 'list_reply' : 'button_reply', [lista ? 'list_reply' : 'button_reply']: { id: b.id, title: b.title } } } }); };
  /** Dice que sí es su negocio y que no tiene redes, hasta que se le está armando. */
  const confirma = async (cel) => { await leDijo(cel, /¿Ese es tu negocio\?/); await toca(cel, 'Sí'); await leDijo(cel, /cuenta de Instagram\?/); await toca(cel, 'No tengo'); await leDijo(cel, /tu página de Facebook\?/); await toca(cel, 'No tengo'); return leDijo(cel, /te estoy armando tus 30/); };
  const aSebastian = (re) => hasta(async () => tg.find((m) => m.metodo === 'sendMessage' && m.chat_id === 500 && re.test(m.text)), `a Sebastián: ${re}`);
  const quieto = () => new Promise((ok) => setTimeout(ok, 300));
  const fila = async (cel) => (await q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 ORDER BY id DESC LIMIT 1', [cel]))[0];
  const neg = async (id) => (await q('SELECT * FROM prospeccion.negocios WHERE place_id=$1', [id]))[0];

  // El generador, de mentira: 6 páginas; el calendario lo termina la prueba.
  const hechas = [], veredicto = { buenas: 5, ocultar: [2] };
  const deps = { redes: async () => ({ estado: 'espera_apify' }), pideRegenerar: () => false,
    regenerar: async (id) => { hechas.push(id); await q(`UPDATE prospeccion.negocios SET token=$2, opciones=$3, regenerado_en=now(), ocultas=NULL WHERE id=$1`, [id, `tok-${id}`, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })))]); return (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0]; },
    revisar: async () => { const x = { veredicto: veredicto.buenas >= 4 ? 'aprobada' : 'dudosa', buenas: veredicto.buenas, total: 6, ocultar: veredicto.ocultar, motivos: ['Propuesta 2: el título se corta'] }; return { inicial: x, final: x, metodo: 'ninguno' }; } };
  const vuelta = (mas = {}) => P.pasada({ deps: { ...deps, ...mas } });
  const pubs = (cambia = () => ({})) => Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `Texto ${i + 1}`, estado: 'lista', oido: 'algo', ...cambia(i) }));
  const terminaMes = async (n, l = pubs()) => { const { token } = await C.guardar({ referencia: `prospecto:${n.folio}:2027-01`, negocio: n.nombre, mes: '2027-01', publicaciones: l, flotante: true });
    await q(`UPDATE prospeccion.meses SET estado='listo', publicaciones=$2, calendario=$3, listo_en=coalesce(listo_en, now()), gasto='{"letras":10000}', fotos='[{"id":1},{"id":2},{"id":3}]' WHERE negocio_id=$1`, [n.id, JSON.stringify(l), token]); };
  /** De "lo quiero" hasta que su calendario queda encargado. */
  const hastaCalendario = async (cel, nombre, id) => { await escribe(cel, 'Lo quiero', { ad: AD }); await leDijo(cel, /Cómo se llama tu negocio/); await escribe(cel, nombre); await confirma(cel); await hasta(async () => (await fila(cel)).negocio_id, 'alta'); for (let i = 0; i < 4; i++) await vuelta(); assert.equal((await fila(cel)).paso, 'calendario'); return neg(id); };

  await t.test('apagado: el sistema no le contesta a nadie', async () => {
    assert.deepEqual(await escribe('9990000001', 'Lo quiero', { ad: AD }), { atiende: false });
    await quieto(); assert.equal(wa.length, 0); assert.equal(await fila('9990000001'), undefined);
  });
  await I.cambiar('anuncio', true);
  await t.test('encendido, pero ese anuncio no está dado de alta: sigue lo de siempre', async () => {
    assert.deepEqual(await escribe('9990000001', 'Lo quiero', { ad: AD }), { atiende: false }); await quieto(); assert.equal(wa.length, 0);
  });
  await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1)`, [JSON.stringify({ anuncios: { [AD]: 'cafeteria' }, maximo_dia: 50 })]);

  await t.test('pregunta el nombre, lo encuentra, lo da de alta y solo lo ve la cuenta general', async () => {
    assert.deepEqual(await escribe('9991110001', '¡Hola! Lo quiero para mi café', { ad: AD, wamid: 'rep' }), { atiende: true, anuncio: true });
    assert.equal((await escribe('9991110001', '¡Hola! Lo quiero para mi café', { ad: AD, wamid: 'rep' })).repetido, true, 'YCloud repite avisos');
    await leDijo('9991110001', /Cómo se llama tu negocio/); await quieto(); assert.equal(wa.length, 1);
    await escribe('9991110001', 'Se llama tinoc');
    assert.equal(await leDijo('9991110001', /Tinoc Café/), '*Tinoc Café*\nC. 60 491, Centro\n\n¿Ese es tu negocio?'); assert.deepEqual(nBotones(ultimo('9991110001')).map((b) => b.title), ['Sí', 'No']);
    assert.equal(await neg('g-tinoc'), undefined, 'nada empieza hasta que diga que sí');
    assert.equal(await confirma('9991110001'), 'Perfecto, te estoy armando tus 30 publicaciones, gratis, y al final te regalamos tu página web. Te aviso por aquí conforme vayan quedando.');
    const n = await hasta(() => neg('g-tinoc'), 'alta');
    assert.equal(n.celular, '9991110001'); assert.ok(n.anuncio_en);
    // Una sola pregunta por mensaje, y todos salen del número al que escribió.
    for (const x of wa) { assert.ok((dice(x).match(/\?/g) || []).length <= 1, dice(x)); assert.equal(x.from, '+525535753914'); }
    assert.equal(wa.length, 5, 'sus redes se buscaron mientras contestaba: no se le dice que espere');
  });
  await t.test('se le hacen sus páginas, se esconden las que no pasan, y nada sale hasta que Sebastián diga', async () => {
    for (let i = 0; i < 4; i++) await vuelta();
    const n = await neg('g-tinoc');
    assert.deepEqual(hechas, [n.id]); assert.deepEqual(n.ocultas, [2]); assert.equal(n.propuestas_aprobadas_en, null);
    assert.equal((await q('SELECT por_revisar FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0].por_revisar, false, 'no entra a la fila en pausa');
    const suyo = (l) => l.some((x) => x.f === n.folio);
    assert.equal(suyo(await N.leerNegocios({ cuenta: { email: 'op@x.mx', operador: 'limitado' }, chat: async () => [] })), false, 'ningún operador lo llama en frío');
    assert.equal(suyo(await N.leerNegocios({ cuenta: { email: 'g@x.mx', operador: 'general' }, chat: async () => [] })), true);
    assert.equal(await (await import('../src/prospectos/asignacion.js')).tomar(n, { email: 'op@x.mx', operador: 'limitado' }), false);
    // Dos publicaciones no pasaron: se escriben otra vez, solo esas.
    await terminaMes(n, pubs((i) => (i === 4 ? { aviso: 'fíjate: dice tacos y se ve una pizza' } : i === 9 ? { estado: 'fallo', video: null, motivo: 'tramo en negro' } : {})));
    await vuelta();
    const m = (await q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0];
    assert.equal(m.estado, 'videos'); assert.deepEqual(m.publicaciones.filter((p) => p.estado === 'reescribir').map((p) => p.n), [5, 10]); assert.match(m.publicaciones[4].nota, /se ve una pizza/); assert.equal(m.publicaciones[0].video, 'https://x.mx/0.mp4');
    await terminaMes(n); await vuelta();
    const aviso = await aSebastian(/Listo para mandar, del anuncio: Tinoc Café/);
    assert.match(aviso.text, /5 de sus 6 páginas y las 30/); assert.match(aviso.text, /costó 0\.\d\d dólares/); assert.equal(aviso.reply_markup.inline_keyboard[0].length, 2);
    // El café pregunta: se le contesta una sola vez, y le llega a Sebastián.
    await escribe('9991110001', '¿Ya está?'); await leDijo('9991110001', /Seguimos preparando las publicaciones de tu café\. En cuanto estén te llegan por aquí, y al final tu página web\./); await escribe('9991110001', '¿hola?'); await aSebastian(/¿hola\?/); await quieto();
    assert.equal(wa.filter((x) => /Seguimos/.test(dice(x))).length, 1);
    assert.equal(wa.some((x) => /Ya están tus 30/.test(dice(x))), false); assert.equal((await fila('9991110001')).estado, 'revisar');
    // Negocios libres: aunque ya está terminado, no se le ofrece al equipo.
    assert.deepEqual((await (await import('../src/prospectos/terminados.js')).terminados({ tanda: async () => null, escritos: async () => [1] })).map((x) => x.folio), []);
  });
  const boton = (dato, chat = 500) => P.atenderBotonAnuncio({ data: dato, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } });
  await t.test('toca "Mandárselo": le llega una sola vez, su liga abre sus páginas y lo que conteste lo atiende el embudo de siempre', async () => {
    const a = await fila('9991110001');
    assert.equal(await boton(`anu:m:${a.id}`, 777), null, 'solo cuenta el chat de Sebastián'); assert.equal((await fila('9991110001')).estado, 'revisar');
    // La hora de la prueba no importa: si es de noche espera a la mañana, y la vuelta lo manda de día.
    await Promise.all([boton(`anu:m:${a.id}`), boton(`anu:m:${a.id}`)]);
    const l = new Date(Date.now() - 6 * 3600e3); l.setUTCHours(12, 0, 0, 0); const dia = new Date(+l + 6 * 3600e3);
    await q('UPDATE prospeccion.anuncios SET ultimo_entrante=$2 WHERE id=$1', [a.id, new Date(+dia - 3600e3)]);
    await P.pasada({ deps, ahora: dia }); await P.pasada({ deps, ahora: dia });
    const t1 = await leDijo('9991110001', /Ya están tus 30 publicaciones/), n = await neg('g-tinoc'); await quieto();
    assert.equal(wa.filter((x) => /Ya están tus 30/.test(dice(x))).length, 1);
    assert.match(t1, /Aquí las ves todas:\nhttps:\/\/\S+\n\nLas hicimos con solo 3 fotos tuyas\. Si nos mandas más[\s\S]*toca el botón y te enseño tu página web\.$/);
    const liga = new URL(t1.match(/https?:\/\/\S+/)[0]); assert.match(liga.pathname, new RegExp(`^/p/${n.folio}/[a-z0-9]{7}$`));
    const r = await tw.request(liga.pathname); assert.equal(r.status, 200); const html = await r.text(); assert.match(html, /Tinoc Café/); assert.doesNotMatch(html, /¿Qué prefieres ver primero\?/, 'sus publicaciones primero, sin preguntarle');
    const pags = await (await tw.request(`/p/${liga.pathname.split('/')[2]}?elegir=1`)).text(); assert.match(pags, /\/elegir\/1/); assert.doesNotMatch(pags, /\/elegir\/2"/);
    const f = await N.unNegocio(n.folio); assert.equal(f.wa0.estado, 'enviado'); assert.ok(f.mes_pub.revisado_en); assert.ok(f.mes_pub.enviado_en); assert.equal(f.wa_humano, false); assert.ok(f.recorrido.pedido_en);
    assert.equal((await fila('9991110001')).estado, 'enviado');
    assert.equal((await (await import('../src/prospectos/whatsapp.js')).prospectoPorCelular('9991110001')).id, n.id);
    // Su página web sale cuando toca el botón, después de sus publicaciones.
    assert.equal(wa.some((x) => /esta es tu página web/.test(dice(x))), false); await toca('9991110001', 'Ver mi página web');
    assert.match(await leDijo('9991110001', /esta es tu página web/), new RegExp(`https://\\S+/p/${n.folio}\\S*elegir=1$`)); await aSebastian(/Tinoc Café[\s\S]*Ver mi página web/);
    await boton(`anu:m:${a.id}`); await aSebastian(/ya se le mandó/);
  });
  await t.test('hay varios con ese nombre: pregunta cuál', async () => {
    await escribe('9991110002', 'Lo quiero', { ad: AD }); await leDijo('9991110002', /Cómo se llama/); await escribe('9991110002', 'Manifiesto');
    assert.match(await leDijo('9991110002', /varios/), /1\. \*Manifiesto\*, C\. 59 508, Centro\n2\. \*Manifiesto\*, C\. 18 99, México$/);
    assert.deepEqual(ultimo('9991110002').interactive.action.sections[0].rows.map((x) => x.title), ['Manifiesto', 'Manifiesto', 'Ninguno de estos']);
    await escribe('9991110002', 'el de la calle 18'); await hasta(() => neg('g-man2'), 'alta'); await leDijo('9991110002', /cuenta de Instagram/); assert.equal(await neg('g-man1'), undefined);
    // "No es ese": se detiene y lo ve una persona.
    await escribe('9991110002', 'No, ese no es mi negocio'); await aSebastian(/necesita a una persona: Manifiesto[\s\S]*no es el negocio/); await leDijo('9991110002', /una persona del equipo/);
    assert.equal((await fila('9991110002')).estado, 'persona');
  });
  await t.test('no aparece: se le pide otra vez y a la segunda lo ve una persona. Una pregunta no gasta intentos', async () => {
    await escribe('9991110003', 'Lo quiero', { ad: AD }); await leDijo('9991110003', /Cómo se llama/);
    await escribe('9991110003', '¿Cuánto cuesta?'); await leDijo('9991110003', /sin pagar nada/);
    await escribe('9991110003', 'Zuhuy'); await leDijo('9991110003', /No encontré "Zuhuy"/); await escribe('9991110003', 'Zuhuy Naj'); await leDijo('9991110003', /una persona del equipo/);
    await aSebastian(/necesita a una persona: Zuhuy Naj[\s\S]*no aparece en Google Maps[\s\S]*\+52 999 111 0003/);
  });
  await t.test('ya lo teníamos con un operador: no se le hace nada dos veces', async () => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, asignado_a) VALUES ('g-viejo','viejo1','cafeteria','x','Café Conocido','op@x.mx')`);
    const antes = hechas.length;
    await escribe('9991110004', 'Lo quiero', { ad: AD }); await leDijo('9991110004', /Cómo se llama/); await escribe('9991110004', 'Café Conocido'); await leDijo('9991110004', /¿Ese es tu negocio/); await escribe('9991110004', 'Sí'); await aSebastian(/Café Conocido[\s\S]*asignado op@x\.mx/); await vuelta(); assert.equal(hechas.length, antes);
  });
  await t.test('pasan pocas páginas: sus publicaciones siguen y Sebastián lo sabe; sin ninguna buena, no sale nada', async () => {
    Object.assign(veredicto, { buenas: 0, ocultar: [1, 2, 3, 4, 5, 6] });
    const n = await hastaCalendario('9991110005', 'Café Borroso', 'g-malo'); await aSebastian(/Café Borroso: pasaron 0 de sus 6 páginas/);
    assert.equal((await q('SELECT adelanto FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0].adelanto.cuantas, 1);
    await terminaMes(n); await vuelta(); await aSebastian(/Café Borroso[\s\S]*ninguna de sus páginas pasó/); assert.equal((await fila('9991110005')).estado, 'persona');
    assert.equal(wa.some((x) => x.to === '+529991110005' && /Ya están/.test(dice(x))), false);
    Object.assign(veredicto, { buenas: 5, ocultar: [2] });
  });
  await t.test('sus publicaciones siguen sin pasar después de rehacerlas, o cuestan de más: lo ve una persona', async () => {
    const n = await hastaCalendario('9991110006', 'Café Flojo', 'g-flojo'), mal = () => pubs((i) => (i === 0 ? { aviso: 'fíjate: no casa' } : {}));
    for (let i = 0; i <= P.REPASOS; i++) { await terminaMes(n, mal()); await vuelta(); }
    await aSebastian(/Café Flojo[\s\S]*29 de sus 30 publicaciones/); assert.equal((await fila('9991110006')).estado, 'persona');
    const F = await import('../src/prospectos/anuncio_gasto.js'), freno = await F.frenoAnuncio({ negocio_id: n.id });
    assert.equal(freno({ letras: 1000 }), null); assert.match(freno({ letras: 60000 }), /1\.75/); assert.equal(await F.frenoAnuncio({ negocio_id: 99999 }), null);
    await q(`UPDATE prospeccion.meses SET listo_en=NULL WHERE negocio_id=$1`, [n.id]); assert.deepEqual(await F.frenadosAnuncio(), [n.folio]);
  });
  await t.test('con "anuncio_solo" sale sin esperar a Sebastián; si WhatsApp no lo acepta, le llega el mensaje para mandarlo a mano, y mandarlo sigue el embudo', async () => {
    await I.cambiar('anuncio_solo', true);
    const n = await hastaCalendario('9991110007', 'Café Solito', 'g-solo'); await terminaMes(n); await vuelta();
    assert.equal((await fila('9991110007')).decidio, 'solo');
    const l = new Date(Date.now() - 6 * 3600e3); l.setUTCHours(12, 0, 0, 0); const dia = new Date(+l + 6 * 3600e3);
    if ((await fila('9991110007')).estado === 'aprobado') { await q(`UPDATE prospeccion.anuncios SET ultimo_entrante=$1 WHERE cel='9991110007'`, [new Date(+dia - 3600e3)]); rechaza = true; await P.pasada({ deps, ahora: dia }); }
    await aSebastian(/Café Solito[\s\S]*no aceptó el mensaje[\s\S]*\/p\//); assert.equal((await fila('9991110007')).estado, 'persona');
    assert.deepEqual(await equipo('9991110007', `¡Ya está! https://timewins.site/p/${n.folio}/abcdefg`), { atiende: true, operador: true, primero: true });
    assert.equal((await fila('9991110007')).estado, 'enviado'); assert.equal((await N.unNegocio(n.folio)).wa0.estado, 'manual');
  });
  await t.test('si alguien del equipo le escribe, el sistema se calla', async () => {
    await escribe('9991110008', 'Lo quiero', { ad: AD }); await leDijo('9991110008', /Cómo se llama/);
    assert.deepEqual(await equipo('9991110008', 'Hola, soy Yesica'), { atiende: true, operador: true });
    const antes = wa.length; await escribe('9991110008', 'Café Montejo'); await aSebastian(/9991110008|999 111 0008[\s\S]*Café Montejo/); await quieto(); assert.equal(wa.length, antes);
  });
  await t.test('un restaurante: confirma, da su Instagram y sus fotos, y si está mandando fotos se le espera', async () => {
    const sharp = (await import('sharp')).default, F = await import('../src/mes/fotos_dueno.js'), edb = await import('../src/entrevista/db.js'), M = await import('../src/prospectos/anuncio_material.js'), AR = '120210000000000002', cel = '9991110010';
    await I.cambiar('anuncio_solo', false);
    const aj = (x) => q(`UPDATE prospeccion.config SET valor=$1 WHERE clave='anuncio_ajustes'`, [JSON.stringify({ anuncios: { [AD]: 'cafeteria', [AR]: 'restaurante' }, maximo_dia: 50, ...x })]);
    await aj({}); // la espera de siempre
    GOOGLE.push(lugar('g-apo', 'Apoala Cocina', 'C. 60 471, Centro', { types: ['restaurant'], primaryTypeDisplayName: { text: 'Restaurante' } }));
    // Las fotos se bajan de YCloud, con su llave.
    const color = {}, foto = async (k) => { color[k] ||= await sharp({ create: { width: 900, height: 700, channels: 3, background: { r: (20 * k) % 256, g: 90 + (k > 9 ? 6 * k : 0), b: Math.max(0, 200 - 20 * k) } } }).jpeg().toBuffer(); return color[k]; };
    const antes = globalThis.fetch; globalThis.fetch = async (u, o = {}) => { const m = /^https:\/\/api\.ycloud\.com\/foto\/(\d+)$/.exec(String(u)); if (!m) return antes(u, o); assert.equal(o.headers['X-API-Key'], 'k'); return m[1] === '99' ? new Response('no', { status: 500 }) : new Response(await foto(Number(m[1]))); };
    const manda = (k, extra = {}) => { const wamid = `f${k}-${Math.random()}`; return llega({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc_${wamid}`, wamid, from: `+521${cel}`, to: '+525535753914', type: 'image', image: { link: `https://api.ycloud.com/foto/${k}`, ...extra } } }); };
    const tantas = (n) => hasta(async () => (await fila(cel)).fotos.length === n, `${n} fotos`), dichos = (re) => wa.filter((m) => m.to === `+52${cel}` && re.test(dice(m))).length;

    await escribe(cel, '¡Hola! Lo quiero', { ad: AR }); await leDijo(cel, /Cómo se llama tu negocio\?/); assert.equal((await fila(cel)).giro, 'restaurante');
    await escribe(cel, 'Mi insta es @apoala.mx'); await leDijo(cel, /Ya lo guardé\. ¿Cómo se llama tu negocio\?/); assert.equal((await fila(cel)).fallos, 0, 'no cuenta como mensaje sin nombre');
    await escribe(cel, 'Apoala'); await leDijo(cel, /Apoala Cocina[\s\S]*¿Ese es tu negocio\?/);
    // Una foto antes de confirmar tampoco se pierde, y no gasta intentos.
    await manda(1); await tantas(1); assert.equal((await fila(cel)).estado, 'elegir');
    await escribe(cel, 'Sí'); const n = await hasta(() => neg('g-apo'), 'alta'); assert.equal(n.giro, 'restaurante'); const hechas0 = hechas.length;
    // Su Instagram ya lo dio antes: solo se le pregunta por su Facebook, y puede pegar el enlace.
    await leDijo(cel, /tu página de Facebook\?/); assert.equal(dichos(/Instagram\?/), 0);
    assert.deepEqual((await neg('g-apo')).redes.instagram, { usuario: 'apoala.mx', url: 'https://www.instagram.com/apoala.mx/', del_dueno: true });
    await escribe(cel, 'https://facebook.com/apoalamid'); await leDijo(cel, /te estoy armando tus 30/); assert.equal((await fila(cel)).redes.facebook, 'https://www.facebook.com/apoalamid');
    for (const k of [2, 3, 3]) await manda(k); await tantas(3); await leDijo(cel, /Gracias por tus fotos/); await quieto();
    assert.equal(dichos(/Gracias por tus fotos/), 1, 'un solo gracias'); assert.equal((await fila(cel)).fotos.length, 3, 'la repetida cuenta una vez');
    const a = await fila(cel), faltan = (new Date(a.espera_hasta) - Date.now()) / 60000; assert.ok(faltan > 3 && faltan <= M.CALMA_MIN, `espera ${faltan}`);
    await manda(99); await aSebastian(/Apoala[\s\S]*no se pudo guardar/);
    // "No tengo más" no es "ya no lo quiero": se empieza en ese momento.
    await escribe(cel, 'No, gracias'); await leDijo(cel, /Seguimos preparando las publicaciones de tu restaurante/); await quieto(); assert.equal((await fila(cel)).estado, 'preparando');

    // Sus páginas se hacen con las tres; la que llega mientras tanto las rehace una vez, y la que llega en la revisión entra en sus publicaciones.
    const ent = '22222222-2222-4222-8222-222222222222'; await edb.crear({ id: ent, usuario_id: 'apo', canal: 'x' }); await q('UPDATE prospeccion.negocios SET entrevista_id=$2 WHERE id=$1', [n.id, ent]);
    const suyas = async () => (await edb.assetsDe(ent)).map((x) => x.origen), con = [], regenerar = async (id) => { await M.pasarFotos(await neg('g-apo')); con.push((await suyas()).length); return deps.regenerar(id); };
    await vuelta({ regenerar }); assert.deepEqual(con, [3]); await manda(4); await tantas(4);
    await vuelta({ regenerar }); assert.deepEqual(con, [3, 4]); await manda(5); await tantas(5);
    await vuelta({ regenerar }); await vuelta({ regenerar }); assert.equal((await fila(cel)).paso, 'calendario'); assert.deepEqual(con, [3, 4], 'no se rehacen más'); assert.deepEqual(await suyas(), Array(5).fill('anuncio'));
    // Mientras ve las primeras, la que manda entra en las que faltan: al soltarlas se miran sus fotos de nuevo.
    const suMes = async () => (await q('SELECT id, adelanto, fotos FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0]; assert.equal((await suMes()).adelanto.fotos, true);
    await q(`UPDATE prospeccion.meses SET fotos='[]' WHERE negocio_id=$1`, [n.id]); assert.equal(await G.soltar((await suMes()).id), true); assert.equal((await suMes()).fotos, null); assert.equal(await G.soltar((await suMes()).id), false, 'una sola vez');
    // Cuando ya se están haciendo todas se guarda, y nada se rehace.
    await manda(6); await hasta(async () => (await suyas()).at(-1) === 'dueno', 'guardada'); assert.equal((await fila(cel)).fotos.length, 5);

    const ids = (await edb.assetsDe(ent)).map((x) => String(x.id)); await terminaMes(n, pubs((i) => ({ escenas: [{ foto: ids[i % 2] }] }))); await q(`UPDATE prospeccion.meses SET fotos=$2 WHERE negocio_id=$1`, [n.id, JSON.stringify(ids.slice(0, 4).map((id) => ({ id })))]);
    await vuelta(); assert.match((await aSebastian(/Listo para mandar, del anuncio: Apoala/)).text, /Mandó 6 fotos: sirvieron 4 y salen en 30 de sus publicaciones/);

    // Después de recibir su liga: se guarda, se le agradece una vez y no se rehace nada mientras 'anuncio_rehacer' esté apagado.
    await P.yaSalio(await fila(cel), await neg('g-apo'), { texto: 'su liga' }); const W = await import('../src/prospectos/whatsapp.js');
    await manda(7); await leDijo(cel, /Ya nos llegaron tus fotos/); await manda(8); await hasta(async () => (await suyas()).filter((x) => x === 'dueno').length === 3, 'las dos guardadas'); await quieto();
    assert.equal(dichos(/Ya nos llegaron tus fotos/), 1); assert.equal(W.TEXTO_FOTOS_DESPUES.includes('rehacer'), false);
    const mes = async () => (await q('SELECT fotos_dueno, estado FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0]; assert.equal((await mes()).fotos_dueno?.ultima_en, undefined); assert.equal((await mes()).estado, 'listo');
    assert.deepEqual((await F.pasadaFotos({ ahora: new Date(Date.now() + 6 * 60e3) })).preguntadas, [], 'apagado no se pregunta nada');

    // Encendido: una pregunta por tanda, cuando deja de mandar, y solo con su sí se rehacen; nunca la que ya aprobó.
    await I.cambiar('anuncio_rehacer', true); const FA = await import('../src/mes/fotos_anuncio.js'), preguntas = () => wa.filter((x) => x.to === `+52${cel}` && dice(x) === FA.PREGUNTA).length, min = (k) => new Date(Date.now() + k * 60e3);
    const cuantasDueno = async () => (await suyas()).filter((x) => x === 'dueno').length, liga = (await q('SELECT calendario FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0].calendario;
    await C.decidir(liga, { dia: 3, que: 'aprobar' });
    await manda(9); await manda(10); await hasta(async () => await cuantasDueno() === 5, 'guardadas'); await manda(9); await quieto(); assert.equal(await cuantasDueno(), 5, 'la repetida no se guarda otra vez');
    assert.equal(preguntas(), 0, 'no se pregunta con cada foto'); assert.equal((await mes()).fotos_dueno.ultima_en, undefined, 'nada entra a rehacerse sin su sí');
    assert.deepEqual((await F.pasadaFotos({ ahora: min(2) })).preguntadas, [], 'todavía puede seguir mandando');
    assert.deepEqual((await F.pasadaFotos({ ahora: min(6) })).preguntadas, [n.folio]); assert.equal(preguntas(), 1);
    await manda(11); await hasta(async () => await cuantasDueno() === 6, 'otra más'); assert.deepEqual((await F.pasadaFotos({ ahora: min(12) })).preguntadas, []); assert.equal(preguntas(), 1, 'una sola vez por tanda');
    // No contestó: nada se rehace.
    assert.equal((await F.pasadaFotos({ ahora: min(60) })).usadas.length, 0); assert.equal((await mes()).estado, 'listo');
    await escribe(cel, 'No, gracias'); await leDijo(cel, /tus publicaciones se quedan como están/); await quieto(); assert.equal((await mes()).fotos_dueno.respuesta, 'no');
    assert.equal((await F.pasadaFotos({ ahora: min(60) })).usadas.length, 0); assert.equal((await mes()).estado, 'listo'); await manda(12); await hasta(async () => await cuantasDueno() === 7, 'la de después'); assert.deepEqual((await F.pasadaFotos({ ahora: min(12) })).preguntadas, [], 'ya dijo que no');

    // Un día después manda más: es otra tanda. Dice que sí.
    const ayer = new Date(Date.now() - 25 * 3600e3).toISOString(); await q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $2::jsonb WHERE negocio_id=$1`, [n.id, JSON.stringify({ tanda_en: ayer, preguntada_en: ayer, respondida_en: ayer })]);
    await manda(13); await hasta(async () => await cuantasDueno() === 8, 'la de hoy'); assert.deepEqual((await F.pasadaFotos({ ahora: min(6) })).preguntadas, [n.folio]); assert.equal(preguntas(), 2);
    await escribe(cel, 'Sí, por favor'); await leDijo(cel, /Vamos a rehacer hasta 15 de tus publicaciones/); await aSebastian(/Apoala[\s\S]*Sí, por favor/); assert.equal((await mes()).fotos_dueno.respuesta, 'si');
    // Una más antes de empezar entra sola, sin otra pregunta.
    await manda(14); await hasta(async () => await cuantasDueno() === 9, 'la última'); await quieto(); assert.equal((await mes()).fotos_dueno.respuesta, 'si');
    const ver = { analizar: async (x) => { const an = { version: 1, tipo: 'foto_producto', calidad: 'buena', huella: `h${x.id}` }; await edb.q('UPDATE assets SET analisis=$2 WHERE id=$1', [x.id, JSON.stringify(an)]); return an; }, misma: (x, y) => x === y, catalogar: async (x) => x.fotos,
      materialDe: async (x) => ({ folio: x.folio, nombre: x.nombre, giro: 'restaurante', direccion: {}, redes: {}, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: (await import('../src/mes/material.js')).fotosUtiles((await edb.assetsDe(ent)).map((y) => ({ ...y, url: y.url.replace(/^http:/, 'https:') }))) }) };
    const r = (await F.pasadaFotos({ ahora: min(8), deps: ver })).usadas; assert.equal(r.length, 1); assert.ok(r[0].dias.length >= 1 && r[0].dias.length <= 15, `${r[0].dias.length}`); assert.ok(!r[0].dias.includes(3), 'la aprobada no se toca');
    const fin = (await q('SELECT estado, publicaciones FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0]; assert.equal(fin.estado, 'videos'); assert.equal(fin.publicaciones.find((p) => p.dia === 3).estado, 'lista'); assert.equal(preguntas(), 2);
    // Un "sí" que contesta otra cosa no vuelve a rehacer nada.
    assert.equal(await FA.alResponder(await neg('g-apo'), 'Sí'), null); await I.cambiar('anuncio_rehacer', false);
    globalThis.fetch = antes; await aj({});
  });
  await t.test('un salón de belleza: lo reconoce por su anuncio, no lo confunde con el café del mismo nombre y todo le habla a un salón', async () => {
    const AB = '120210000000000003', cel = '9991110012', bel = (x = {}) => q(`UPDATE prospeccion.config SET valor=$1 WHERE clave='anuncio_ajustes'`, [JSON.stringify({ anuncios: { [AD]: 'cafeteria', [AB]: 'belleza' }, textos: [{ texto: '¡Hola! Lo quiero para mi salón', giro: 'belleza' }], maximo_dia: 50, ...x })]);
    await bel(); await I.cambiar('anuncio_solo', false);
    GOOGLE.push(lugar('g-cafeluna', 'Café Lunares', 'C. 11, Centro'), lugar('g-luna', 'Lunares Hair Studio', 'C. 60 480, Centro', { types: ['hair_salon', 'beauty_salon'], primaryTypeDisplayName: { text: 'Salón de belleza' } }), lugar('g-eventos', 'Salón Lunares', 'C. 12, Centro', { types: ['event_venue'], primaryTypeDisplayName: { text: 'Salón de eventos' } }));
    const suyos = () => wa.filter((m) => m.to === `+52${cel}`).map(dice);
    await escribe(cel, '¡Hola! Lo quiero para mi salón', { ad: AB }); await leDijo(cel, /Cómo se llama tu negocio\?/); assert.equal((await fila(cel)).giro, 'belleza');
    await escribe(cel, 'Mi salón se llama Lunares'); await leDijo(cel, /^\*Lunares Hair Studio\*/); await confirma(cel);
    const n = await hasta(() => neg('g-luna'), 'alta'); assert.equal(n.giro, 'belleza'); assert.equal(await neg('g-cafeluna'), undefined);
    for (let i = 0; i < 4; i++) await vuelta(); assert.equal((await fila(cel)).paso, 'calendario'); assert.equal(hechas.at(-1), n.id);
    assert.equal((await (await import('../src/mes/material.js')).materialDe(await neg('g-luna'))).belleza, true, 'sus publicaciones se escriben para un salón');
    await terminaMes(n); await vuelta(); await aSebastian(/Listo para mandar, del anuncio: Lunares Hair Studio/);
    await escribe(cel, '¿ya está?'); await leDijo(cel, /Seguimos preparando las publicaciones de tu salón/); await quieto();
    for (const x of suyos()) assert.doesNotMatch(x, /caf[eé]|restaurante|comida|platillo|men[uú]/i, x);
    await q(`UPDATE prospeccion.anuncios SET estado='no_quiere' WHERE cel=$1`, [cel]); await q(`UPDATE prospeccion.config SET valor=$1 WHERE clave='anuncio_ajustes'`, [JSON.stringify({ anuncios: { [AD]: 'cafeteria' }, maximo_dia: 50 })]);
  });
  await t.test('la muestra de un salón se arma una sola vez, sin IA y sin decirle nada a nadie', async () => {
    const E = await import('../src/prospectos/anuncio_ensayo.js'), wa0 = wa.length, tg0 = tg.length, dicho = [], m = { clave: 'muestra' };
    const r = await E.muestraSalon(m, { log: (x) => dicho.push(x) }); assert.equal(r.opciones.length, 6); assert.match(dicho[0], /muestra de un salón: 6 páginas · BU Rizo http/);
    for (const o of r.opciones) { const h = await fs.readFile(`${datos}/propuestas/${r.token}/${o.letra}.html`, 'utf8').catch(() => null); if (h) { assert.match(h, /Corte de cabello/); assert.doesNotMatch(h.replace(/<(style|script)[\s\S]*?<\/\1>/g, ''), /platillo|tu comida|consultorio/i, o.letra); } }
    assert.equal(await E.muestraSalon(m, { log: () => {} }), null); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
  });
  await t.test('el ensayo recorre todo sin mandar nada', async () => {
    const E = await import('../src/prospectos/anuncio_ensayo.js'), wa0 = wa.length, tg0 = tg.length, registro = []; await I.cambiar('anuncio', false);
    GOOGLE.push(lugar('g-ens', 'Café Ensayado', 'C. 9, Centro'));
    const r = await E.ensayar({ plan: { paso: 'x', platicas: [{ cel: '0000000009', que: 'todo', dice: ['Lo quiero', 'Café Ensayado', 'Sí', 'No tengo', 'No tengo', '¿ya?'] }] }, log: (x) => registro.push(x) });
    assert.equal(r[0].estado, 'preparando'); assert.equal(r[0].dijo.length, 6); assert.equal(await E.ensayar({ plan: { paso: 'x', platicas: [] } }), null, 'una sola vez');
    for (let i = 0; i < 4; i++) await vuelta(); const n = await neg('g-ens'); assert.equal(n.celular, null);
    // Nadie escribió: no va en la lista de Negocios con los de verdad, pero se abre con su liga.
    const N = await import('../src/prospectos/negocios.js'), lista = (await N.leerNegocios({ chat: async () => [] })).map((x) => x.f); assert.ok(!lista.includes(n.folio)); assert.ok(lista.length); assert.equal((await N.unNegocio(n.folio)).id, n.id); await terminaMes(n); await vuelta(); await vuelta();
    assert.equal((await fila('0000000009')).estado, 'ensayado'); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0); assert.equal((await q('SELECT 1 FROM prospeccion.envios WHERE negocio_id=$1', [n.id])).length, 0);
    const otra = { clave: 'otra', cel: '0000000009' }, dicho = [], hacer = { regenerar: deps.regenerar, revisar: deps.revisar, log: (x) => dicho.push(x) };
    assert.equal((await E.otraVezPaginas(otra, hacer)).buenas, 5); assert.match(dicho[0], /pasan 5 de 6/); assert.equal(await E.otraVezPaginas(otra, hacer), null, 'una sola vez');
    const msj = { clave: 'msj', cel: '0000000009' }; assert.match(await E.otraVezMensaje(msj, hacer), /^Ya están tus 30 publicaciones[\s\S]*con solo 3 fotos tuyas/);
    assert.equal(await E.otraVezMensaje(msj, hacer), null, 'una sola vez'); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
    // Uno que se detuvo sigue desde sus páginas, hechas otra vez, sin volver a platicar ni mandar nada.
    const seguir = { clave: 'seguir', cel: '0000000009' }, armadas = []; hacer.rearmar = async (id) => { armadas.push(id); }; assert.equal(await E.seguirEnsayo(seguir, hacer), null, 'solo si se detuvo');
    await q(`UPDATE prospeccion.anuncios SET estado='persona', motivo='solo 1 de sus 6 páginas' WHERE cel='0000000009'`); assert.equal(await E.seguirEnsayo(seguir, { ...hacer, rearmar: async () => { throw new Error('se cayó'); } }), null); assert.match(dicho.at(-1), /se cayó/); assert.ok(await E.seguirEnsayo(seguir, hacer)); assert.match(dicho.at(-1), /sigue desde sus páginas; lleva 0\.\d+ USD/);
    let f = await fila('0000000009'); assert.deepEqual([f.estado, f.paso, f.motivo], ['preparando', 'revision', null]); assert.deepEqual(armadas, [n.id]);
    for (let i = 0; i < 5; i++) await vuelta(); f = await fila('0000000009'); assert.equal(f.estado, 'ensayado'); assert.equal(await E.seguirEnsayo(seguir, hacer), null, 'una sola vez'); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
    assert.match((await (await import('../src/prospectos/anuncio_gasto.js')).frenoAnuncio({ negocio_id: n.id }))({ letras: 200000 }), /3\.\d+ USD/);
    // Ya terminado, sus páginas se arman otra vez sin gastar: siguen ocultas las que no pasaron y sus publicaciones no se tocan.
    await q("UPDATE prospeccion.negocios SET ocultas='[2]' WHERE id=$1", [n.id]); const mesesAntes = (await q('SELECT count(*)::int c FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0].c, gastoAntes = JSON.stringify((await fila('0000000009')).gasto);
    const armar = { clave: 'armar', cel: '0000000009' }, solo = []; assert.equal(await E.armarOtraVez(armar, { rearmar: async (id) => { solo.push(id); await q('UPDATE prospeccion.negocios SET ocultas=NULL WHERE id=$1', [id]); }, log: () => {} }), n.id);
    assert.deepEqual(solo, [n.id]); assert.deepEqual((await q('SELECT ocultas FROM prospeccion.negocios WHERE id=$1', [n.id]))[0].ocultas, [2]); assert.equal(await E.armarOtraVez(armar, { log: () => {} }), null, 'una sola vez');
    assert.equal((await fila('0000000009')).estado, 'ensayado'); assert.equal(JSON.stringify((await fila('0000000009')).gasto), gastoAntes); assert.equal((await q('SELECT count(*)::int c FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0].c, mesesAntes); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
    // Las publicaciones que otra revisión no aprobó se mandan escribir otra vez; las demás quedan igual y no se le avisa a nadie.
    const mesDe = async () => (await q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1 ORDER BY mes DESC LIMIT 1', [n.id]))[0], de30 = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: 'lista', video: `v${i + 1}`, oido: 'x', revisor: { guion: 'h' }, tema: `t${i + 1}`, escenas: [{ foto: '1', pantalla: 'x', voz: i === 4 ? 'Esta sí pasó.' : 'No pasó.' }], cta: {}, texto: 'x' }));
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='listo' WHERE id=$1`, [(await mesDe()).id, JSON.stringify(de30)]);
    const reh = { clave: 'rehacer', cel: '0000000009', van: [2, 3], quedan: { 5: 'Esta sí' } }, oye = []; assert.equal(await E.rehacerPublicaciones({ ...reh, quedan: { 5: 'Otra' } }, { log: (x) => oye.push(x) }), null, 'si el orden cambió no toca nada'); assert.match(oye[0], /ya no son las mismas \(5\)/); assert.equal((await mesDe()).estado, 'listo');
    assert.ok(await E.rehacerPublicaciones(reh, { log: (x) => oye.push(x) })); assert.match(oye[1], /se rehacen 2 publicaciones y se quedan 1; llevan [\d.]+ USD de 3\.\d+/); assert.equal(await E.rehacerPublicaciones(reh, {}), null, 'una sola vez');
    const m2 = await mesDe(); assert.equal(m2.estado, 'videos'); for (const p of m2.publicaciones) { if ([2, 3].includes(p.n)) assert.deepEqual([p.estado, p.video, p.revisor, p.en_lote], ['reescribir', undefined, undefined, true]); else assert.deepEqual(p, de30[p.n - 1]); }
    // Un calendario ya entregado que pasó de su tope sale de la fila: estaba siempre primero, sin avanzar, y nadie más pasaba.
    const F2 = await import('../src/prospectos/anuncio_gasto.js'), gastoDe = (g) => q('UPDATE prospeccion.meses SET gasto=$2, listo_en=now() WHERE id=$1', [m2.id, JSON.stringify(g)]);
    await gastoDe({ otros: 1 }); assert.ok(!(await F2.frenadosAnuncio()).includes(n.folio)); await gastoDe({ otros: 3.5 }); assert.ok((await F2.frenadosAnuncio()).includes(n.folio)); await gastoDe(m2.gasto);
    // Los textos que esperan su video se pueden leer sin gastar, una sola vez.
    const lee = [], mos = { clave: 'textos', cel: '0000000009' }; assert.equal(await E.mostrarTextos(mos, { log: (x) => lee.push(x) }), 2); assert.equal(lee.length, 3); assert.match(lee[0], /\] 2 reescribir .*\[1\] x \/ No pasó\./); assert.match(lee[2], /2 sin video; .*gasto [\d.]+ USD/); assert.equal(await E.mostrarTextos(mos), null); assert.deepEqual((await mesDe()).publicaciones, m2.publicaciones);
    // Los corregidos a mano se ponen solo mientras el mes no puede gastar, sin tocar los demás y una sola vez.
    const am = { clave: 'a_mano', cel: '0000000009', textos: [2, 3].map((x) => ({ n: x, tema: `nuevo ${x}`, texto: `Texto ${x}`, escenas: [{ foto: '1', pantalla: 'a', voz: 'b' }], cta: { titulo: 'c', accion: 'd', voz: 'e' } })) }, pone = [];
    assert.equal(await E.ponerTextos(am), null, 'todavía puede gastar'); assert.deepEqual((await mesDe()).publicaciones, m2.publicaciones); await gastoDe({ otros: 3.5 });
    assert.equal(await E.ponerTextos({ ...am, textos: [{ ...am.textos[0], n: 7 }] }, { log: (x) => pone.push(x) }), null); assert.match(pone[0], /7 ya tienen su video/);
    assert.deepEqual(await E.ponerTextos(am, { log: (x) => pone.push(x) }), [2, 3]); assert.equal(await E.ponerTextos(am), null, 'una sola vez'); const m3 = await mesDe(); assert.equal(m3.estado, 'videos'); assert.deepEqual(m3.gasto, { otros: 3.5 });
    for (const p of m3.publicaciones) { if ([2, 3].includes(p.n)) assert.deepEqual([p.estado, p.texto, p.nota, p.en_lote], ['pendiente', `Texto ${p.n}`, undefined, undefined]); else assert.deepEqual(p, m2.publicaciones[p.n - 1]); }
    // Ya terminado, unas se hacen otra vez con otras fotos: conservan su video mientras sale el nuevo.
    const of = { ...am, clave: 'a_mano_2', rehacer: true, textos: [{ ...am.textos[0], n: 7, formato: 'album' }] }; assert.equal(await E.ponerTextos(of), null, 'todavía se está haciendo');
    await q("UPDATE prospeccion.meses SET estado='listo' WHERE id=$1", [m2.id]); assert.deepEqual(await E.ponerTextos(of, { log: (x) => pone.push(x) }), [7]); assert.equal(await E.ponerTextos(of), null, 'una sola vez');
    const m4 = await mesDe(), p7 = m4.publicaciones[6]; assert.deepEqual([m4.estado, p7.estado, p7.formato, p7.video, p7.anterior.video], ['videos', 'pendiente', 'album', undefined, 'v7']); assert.deepEqual(m4.publicaciones[7], m2.publicaciones[7]);
    await gastoDe(m2.gasto);
    assert.equal((await fila('0000000009')).estado, 'ensayado'); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
    // Con poco presupuesto no empieza las publicaciones: se detiene antes de pagarlas a medias.
    await q(`UPDATE prospeccion.anuncios SET estado='persona', gasto='{"otros":2.8}' WHERE cel='0000000009'`); await E.seguirEnsayo({ clave: 'seguir2', cel: '0000000009' }, hacer);
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=$1', [n.id]); await vuelta(); await vuelta();
    f = await fila('0000000009'); assert.equal(f.estado, 'persona'); assert.match(f.motivo, /quedan 0\.\d+ USD/); assert.equal(wa.length, wa0); assert.equal(tg.length, tg0);
  });
});
