// Pláticas difíciles del anuncio con Postgres (31-dic-2026, PRUEBAS_PG_URL): lo que encontró la revisión independiente. Dos celulares del mismo negocio, quien pregunta cuánto cuesta o ya no
// quiere a media generación, el botón "Que sigan", Telegram caído. El arnés es el de anuncio_ritmo_pg.test.mjs. Nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Pláticas difíciles del anuncio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('dificiles'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'dificiles-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, TELEGRAM_REVISION_TOKEN: 'tg', TELEGRAM_API_URL: 'https://tg.test' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js'); await edb.migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const A = await import('../src/prospectos/anuncio.js'), P = await import('../src/prospectos/anuncio_produccion.js'), PL = await import('../src/prospectos/anuncio_platica.js'), I = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/reporte_diario.js'), G = await import('../src/mes/generar.js'), M = await import('../src/mes/index.js'), W = await import('../src/prospectos/whatsapp.js');
  await A.migrarAnuncio(); await (await import('../src/prospectos/telegram_revision.js')).migrar(); await G.migrar(); await (await import('../src/mes/venta.js')).migrarVenta(); await (await import('../src/calendario/index.js')).migrar(); await W.migrarWhatsapp(); await R.ligar(500, R.SEBASTIAN, 'Sebastián');
  await q('ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS detenido jsonb'); // contrato 2
  const original = globalThis.fetch, tg = []; let tgCae = false;
  globalThis.fetch = async (u, o = {}) => { if (!String(u).startsWith('https://tg.test/')) throw new Error('sin internet en la prueba'); if (tgCae) throw new Error('telegram caído'); tg.push({ metodo: String(u).split('/').at(-1), ...JSON.parse(o.body || '{}') }); return new Response(JSON.stringify({ ok: true, result: { message_id: tg.length } }), { headers: { 'content-type': 'application/json' } }); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  const ajustes = (x = {}) => q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor`, [JSON.stringify({ textos: ['Lo quiero'], avisar_desde: 500, ...x })]);
  await I.cambiar('anuncio', true); await I.cambiar('anuncio_solo', true); await ajustes();

  let conIA = false; let k = 0; const escribio = [];
  const mes = { materialDe: async (n) => ({ nombre: n.nombre, giro: 'Cafetería', redes: {}, logo: null, direccion: {}, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: '', que: 'foto' })) }),
    catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async (ps) => { for (const p of ps) p.pantallas = (await import('../src/mes/pantallas.js')).PANTALLAS_V; }, prendido: async () => false,
    escribir: async (m, { cuantas, alGuardar }) => { escribio.push(cuantas); const l = Array.from({ length: cuantas }, () => { const n = ++k; return { angulo: 'producto', tema: `t${n}`, fuente: { cita: 'x' }, texto: `Texto ${n}${m.cambios?.length ? ' corto' : ''}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((n + j) % 8) + 1), pantalla: `P${n}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos' } }; }); await alGuardar?.(l); return { publicaciones: l }; },
    pieza: async (n, ref) => ({ url: `https://pub.mx/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, oir: async () => 'uno dos tres uno dos tres uno dos tres aquí estamos', mirar: async () => ({ ok: true, motivos: [] }), revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), guardarImagen: async () => 'https://x.mx/portada.jpg', escritos: async () => [] }, log = () => {};
  const paginas = { redes: async () => ({ estado: 'espera_apify' }), pideRegenerar: () => false,
    regenerar: async (id) => { await q(`UPDATE prospeccion.negocios SET token=$2, opciones=$3 WHERE id=$1`, [id, `tok-${id}`, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })))]); return (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0]; },
    revisar: async () => { const x = { veredicto: 'aprobada', buenas: 6, total: 6, ocultar: [], motivos: [] }; return { inicial: x, final: x, metodo: 'ninguno' }; } };

  const wa = [], lugares = {}, cambio = { que: 'cambio', escribe: true, pide: 'Textos más cortos' }, red = { candidatas: async () => ({}), ligasWeb: async () => ({}) }; let caida = null, c = 0;
  const mandar = async (destino, x, o) => { if (caida) throw new Error(caida); wa.push({ para: destino, texto: typeof x === 'string' ? x : x.texto, video: x.interactivo?.header?.video?.link || null, ids: x.interactivo ? (x.interactivo.action.buttons || []).map((b) => b.reply) : [], de: o?.desde }); return { id: `w${wa.length}` }; };
  const deps = (van, mas = {}) => ({ mandar, segundoPlano: (f) => van.push(f()), buscar: async (n) => lugares[n] || [], pedir: async (o) => { if (o.schema.properties.escribe && conIA) return { data: cambio }; throw new Error('sin IA'); }, redes: { ligasWeb: (...x) => red.ligasWeb(...x), candidatas: (...x) => red.candidatas(...x), seguir: async () => { throw new Error('sin internet'); } }, ...mas });
  const llega = async (cel, texto, payload = null, mas = {}, dep = {}) => { const van = []; const r = await A.alLlegar({ de: cel, a: '5219990001111', texto, id: `m${++c}`, nombre: null, payload, ...mas }, deps(van, dep)); await Promise.all(van); return r; };
  const suyos = (cel) => wa.filter((m) => m.para === `52${cel}`), ult = (cel, j = 1) => suyos(cel).at(-j), textos = (cel, re) => suyos(cel).map((m) => m.texto).filter((x) => re.test(x));
  const toca = (cel, titulo) => { const b = suyos(cel).findLast((m) => m.ids.length)?.ids.find((x) => x.title === titulo); assert.ok(b, `no hay "${titulo}" en ${JSON.stringify(ult(cel))}`); return llega(cel, titulo, b.id); };
  const fila = async (cel) => (await q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 ORDER BY id DESC LIMIT 1', [cel]))[0], suMes = async (cel) => (await q('SELECT m.* FROM prospeccion.meses m WHERE negocio_id=$1', [(await fila(cel)).negocio_id]))[0];
  const vuelta = (x = {}) => P.pasadaMuestra({ deps: { mandar, ...paginas }, ...x }), minuto = (x = {}) => P.pasada({ deps: { mandar, ...paginas }, ...x });
  const pregunta = async (cel, nombre) => { lugares[nombre] = [{ place_id: `g-${cel}`, nombre, direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }]; await llega(cel, 'Lo quiero'); await llega(cel, nombre); assert.match(ult(cel).texto, /¿Ese es tu negocio\?$/); };
  const armando = async (cel, nombre) => { await pregunta(cel, nombre); await toca(cel, 'Sí'); await toca(cel, 'No tengo'); await toca(cel, 'No tengo'); assert.equal(ult(cel).texto, PL.TEXTOS.armando); };
  /** Sus páginas y la primera, cuando le toca su turno: los que llegaron antes van primero. */
  const hecha = async (cel) => { for (let i = 0; i < 60 && (await fila(cel)).paso !== 'calendario'; i++) await minuto(); assert.equal((await fila(cel)).paso, 'calendario'); for (let i = 0; i < 20 && !(await suMes(cel)).adelanto.listo_en; i++) await M.pasadaAdelanto({ deps: mes }); assert.equal((await suMes(cel)).estado, 'adelanto'); };
  /** Hasta que le llega la primera. */
  const primera = async (cel, nombre) => { await armando(cel, nombre); await hecha(cel); await vuelta(); assert.ok(ult(cel).video, JSON.stringify(ult(cel))); };
  /** Las otras 29, con la vuelta de cada 20 segundos corriendo después de cada video. en: { 10: f } corre f cuando van 10 videos nuevos. */
  const resto = async (cel, en = {}, mas = {}) => { let van = 0, fila1 = Promise.resolve(); return G.preparar((await suMes(cel)).id, { deps: { ...mes, pieza: async (...x) => { const i = ++van; await (fila1 = fila1.then(async () => { if (en[i]) await en[i](); await vuelta(); })); return mes.pieza(...x); }, ...mas }, log }); };
  /** El día siguiente a mediodía de Mérida no importa a qué hora corra la prueba: el envío es de día. */
  // El próximo mediodía de Mérida: si ya pasó el de hoy, los mensajes de la prueba quedarían en su futuro y fallaba por la tarde.
  const mediodia = () => { const l = new Date(Date.now() - 6 * 3600e3); if (l.getUTCHours() >= 12) l.setUTCDate(l.getUTCDate() + 1); l.setUTCHours(12, 0, 0, 0); return new Date(+l + 6 * 3600e3); };
  const final = async (cel) => { const dia = mediodia(); await q('UPDATE prospeccion.anuncios SET ultimo_entrante=$2 WHERE cel=$1', [cel, new Date(+dia - 3 * 3600e3)]); for (let i = 0; i < 3; i++) await minuto({ ahora: dia }); assert.equal((await fila(cel)).estado, 'enviado', JSON.stringify(await fila(cel))); };
  const VAN = /^Ya tienes \d+ de 30/, num = (x) => Number(x.match(/\d+/)[0]);
  /** Nunca más de una pregunta por mensaje, ni un número menor o igual a otro dicho con las mismas palabras. */
  const seriedad = (cel) => { for (const m of suyos(cel)) { assert.ok((m.texto.match(/\?/g) || []).length <= 1, m.texto); assert.doesNotMatch(m.texto, /—|–|undefined|null|NaN/, m.texto); assert.equal(m.de, '5219990001111', 'por el número al que escribió'); } const por = {}; for (const x of textos(cel, VAN)) { const g = x.replace(/\d+ de/, 'N de'); assert.ok(num(x) > (por[g] || 0), `${x} después de ${por[g]}`); assert.equal(num(x) % 3, 0); por[g] = num(x); } };


  const entra = async (cel, texto) => { const van = [], ari = [], r = await W.entrante({ whatsappInboundMessage: { id: `y${++c}`, wamid: `z${c}`, from: `+521${cel}`, to: '+5219990001111', type: 'text', text: { body: texto } } }, { ...deps(van), atender: async (n, x) => { ari.push(x); return { respuestas: [] }; }, avisar: async () => {}, clasificar: async () => ({ tema: 'pagina' }) }); await Promise.all(van); return { ...r, ari }; };

  await t.test('dos celulares del mismo negocio: al segundo lo ve una persona, y al primero nadie le quita su plática', async () => {
    const X = '9990000401', Y = '9990000402'; await armando(X, 'Café Doble'); tg.length = 0;
    await llega(Y, 'Lo quiero'); lugares['Café Doble'] = [{ place_id: `g-${X}`, nombre: 'Café Doble', direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }]; await llega(Y, 'Café Doble'); await toca(Y, 'Sí');
    assert.equal((await fila(Y)).estado, 'persona'); assert.equal(ult(Y).texto, A.textosDe('cafeteria').persona); assert.ok(tg.some((x) => /ya se le están haciendo desde otro celular/.test(x.text)), JSON.stringify(tg));
    assert.equal((await q('SELECT celular FROM prospeccion.negocios WHERE place_id=$1', [`g-${X}`]))[0].celular, X); const n = suyos(Y).length;
    await hecha(X); await vuelta(); await resto(X); await final(X); assert.equal(suyos(Y).length, n, 'al segundo no le llega nada del sistema');
    assert.deepEqual((await entra(X, '¿y ahora qué hago?')).ari, ['¿y ahora qué hago?'], 'al primero se le sigue contestando');
  });

  await t.test('pregunta cuánto cuesta, o manda una nota de voz, cuando se le preguntó si ese es su negocio: se le contesta y no se le pasa a una persona', async () => {
    const X = '9990000403'; await pregunta(X, 'Café Precio'); for (const p of ['¿cuánto cuesta?', 'y tiene costo?', 'cuanto cuesta']) { await llega(X, p); assert.equal(ult(X, 2).texto, PL.TEXTOS.gratis, p); assert.match(ult(X).texto, /¿Ese es tu negocio\?$/); assert.equal((await fila(X)).estado, 'elegir'); }
    await llega(X, '(mandó una nota de voz)'); assert.equal(ult(X).texto, PL.TEXTOS.escribelo); await llega(X, 'sí'); assert.equal((await fila(X)).estado, 'preparando'); seriedad(X);
  });

  await t.test('pega un video de fb.watch en vez de su página: se le dice, no se guarda como su Facebook', async () => {
    const X = '9990000405'; await pregunta(X, 'Café Reloj'); await toca(X, 'Sí'); await toca(X, 'No tengo'); await llega(X, 'https://fb.watch/abc123_/'); assert.equal(ult(X).texto, PL.TEXTOS.noEsPagina); assert.equal((await fila(X)).redes?.facebook || null, null); seriedad(X);
  });

  await t.test('pide que ya no le escriban, con otras palabras y en cualquier momento: no le sale nada más', async () => {
    for (const x of ['ya no me escriban', 'Por favor no me manden más mensajes', 'Quítenme de su lista', 'no me vuelvan a escribir', 'no me molesten']) assert.ok(A.noQuiere(x), x);
    for (const x of ['no me gusta', 'no me mandes esa foto', 'no me escribieron bien el nombre', 'no me mandaron la segunda', 'ya no vendo eso']) assert.ok(!A.noQuiere(x), x);
    const X = '9990000414'; await armando(X, 'Café Adiós'); await llega(X, 'ya no me escriban'); assert.equal((await fila(X)).estado, 'no_quiere'); const n = suyos(X).length; await hecha(X).catch(() => {}); await vuelta(); assert.equal(suyos(X).length, n);
    const Y = '9990000415'; await pregunta(Y, 'Café Tampoco'); await llega(Y, 'mejor ahí déjenlo', null, {}, { pedir: async () => ({ data: { tipo: 'no_quiere' } }) }); assert.equal((await fila(Y)).estado, 'no_quiere'); assert.equal(ult(Y).texto, A.textosDe('cafeteria').adios);
  });

  await t.test('ya no quiere a media generación: no se sigue gastando en sus publicaciones; si regresa, siguen', async () => {
    const X = '9990000410'; await primera(X, 'Café Baja'); const m = await suMes(X), freno = async () => (await import('../src/prospectos/anuncio_gasto.js')).frenoAnuncio(m); let van = 0;
    await G.preparar(m.id, { log, frenar: await freno(), deps: { ...mes, pieza: async (...x) => { if (++van === 6) await llega(X, 'ya no me interesa'); return mes.pieza(...x); } } });
    assert.equal((await fila(X)).estado, 'no_quiere'); const k = (await suMes(X)).publicaciones.filter((p) => p.video).length; assert.ok(k < 12, `se hicieron ${k}`); assert.notEqual((await suMes(X)).estado, 'listo');
    const n = suyos(X).length; await vuelta(); await minuto(); assert.equal(suyos(X).length, n);
    await pregunta(X, 'Café Baja'); await toca(X, 'Sí'); assert.equal((await fila(X)).estado, 'preparando'); assert.equal((await freno())({}), null);
  });

  await t.test('"Que sigan": solo Sebastián, una vez, y las tres que lo detuvieron se hacen otra vez', async () => {
    const X = '9990000411'; await primera(X, 'Café Alto'); let arreglado = false; const malo = { revisarPieza: async (p) => (p.n > 3 && !arreglado ? { aprobada: false, guion: false, motivos: ['tapa la cara'], fallas: [{ causa: 'cara', detalle: 'tapa la cara' }] } : { aprobada: true, fallas: [], motivos: [], guion: false }) };
    const r = await resto(X, {}, malo); assert.equal(r.detenido.dias.length, 3); assert.notEqual(r.estado, 'listo'); await vuelta(); const d = tg.findLast((x) => /se detuvieron/.test(x.text)).reply_markup.inline_keyboard[0][0].callback_data;
    const cq = (chat) => ({ data: d, from: { id: chat }, message: { message_id: 9, chat: { id: chat } } }), n = suyos(X).length;
    assert.equal(await P.atenderBotonAnuncio(cq(501), { mandar }), null); assert.ok((await suMes(X)).detenido, 'otro chat no puede');
    await P.atenderBotonAnuncio(cq(500), { mandar }); assert.equal((await suMes(X)).detenido, null); assert.match(tg.at(-1).text, /^Va\. Siguen las publicaciones de Café Alto/); await P.atenderBotonAnuncio(cq(500), { mandar }); assert.match(tg.at(-1).text, /ya no están detenidas/); assert.equal(suyos(X).length, n, 'al negocio no se le dice nada');
    arreglado = true; const r2 = await resto(X, {}, malo); assert.equal(r2.estado, 'listo'); assert.ok(r.detenido.dias.every((n) => r2.publicaciones.find((p) => p.n === n).estado === 'lista'));
    // Van tres a la vez: puede haber quedado apartada una cuarta que iba en camino. A esa le toca su segunda oportunidad al revisar las 30.
    if (r2.publicaciones.some((p) => p.estado === 'apartada')) { await minuto(); await resto(X, {}, malo); } assert.equal((await suMes(X)).publicaciones.filter((p) => p.estado === 'lista').length, 30); seriedad(X);
  });

  await t.test('le gustó una y después pide un cambio: esa se queda como está, y no se le dice que va en todas', async () => {
    conIA = true; let dijo = ''; const X = '9990000412'; await primera(X, 'Café Gustos'); await toca(X, 'Sí'); await resto(X, { 8: async () => { await llega(X, 'mándame otra'); await toca(X, 'Sí'); }, 12: async () => { await llega(X, 'más corto'); dijo = ult(X).texto; } }); conIA = false; assert.equal(dijo, PL.TEXTOS.cambiadoParte);
    const m = await suMes(X), sin = m.publicaciones.filter((p) => !/corto$/.test(p.texto)).map((p) => p.n); assert.deepEqual(sin, [1]); seriedad(X);
  });

  await t.test('pide un cambio con las 30 hechas y no sale: no pierde las que ya tenía', async () => {
    conIA = true; const X = '9990000413'; await primera(X, 'Café Conserva'); await resto(X); const antes = new Map((await suMes(X)).publicaciones.map((p) => [p.n, p.video])); await toca(X, 'No'); await llega(X, 'más corto'); conIA = false; assert.equal(ult(X).texto, PL.TEXTOS.cambiado);
    const malo = { revisarPieza: async (p) => (p.n === 7 ? { aprobada: false, guion: false, motivos: ['mal'], fallas: [{ causa: 'cierre', detalle: 'mal' }] } : { aprobada: true, fallas: [], motivos: [], guion: false }) }; await resto(X, {}, malo); const de = async () => (await suMes(X)).publicaciones.find((p) => p.n === 7);
    assert.match((await de()).aviso, /quedó el de antes/); tg.length = 0; await minuto(); assert.equal((await de()).estado, 'reescribir'); assert.equal((await de()).anterior?.video, antes.get(7));
    await q(`UPDATE prospeccion.meses SET gasto='{"otros":1.7}' WHERE id=$1`, [(await suMes(X)).id]); await minuto(); assert.equal((await de()).estado, 'lista'); assert.equal((await de()).video, antes.get(7)); assert.ok(tg.some((x) => /no alcanzó a entrar en todas/.test(x.text))); await vuelta(); await final(X); assert.match(ult(X).texto, /^Ya están tus 30/); seriedad(X);
  });

  await t.test('pasan de 20 y Telegram está caído: el aviso no se pierde; quien escribió dos veces cuenta una', async () => {
    const hoy = (await q('SELECT count(DISTINCT cel)::int AS n FROM prospeccion.anuncios WHERE NOT ensayo'))[0].n; await ajustes({ avisar_desde: hoy - 1 }); await q(`DELETE FROM prospeccion.config WHERE clave LIKE 'anuncio_muchos_%'`); tg.length = 0; const ahora = new Date(); await q('UPDATE prospeccion.anuncios SET creado=$1', [new Date(+ahora - 1000)]);
    tgCae = true; await P.decirMuchos(ahora); tgCae = false; await P.decirMuchos(ahora); await P.decirMuchos(ahora); assert.equal(tg.length, 1); assert.match(tg[0].text, new RegExp(`hoy van ${hoy} negocios`)); await ajustes();
  });

  await t.test('ya pagó: las del mes que sigue se hacen, aunque haya llegado por el anuncio', async () => {
    const X = '9990000401', n = (await q('SELECT * FROM prospeccion.negocios WHERE celular=$1', [X]))[0], F = await import('../src/prospectos/anuncio_gasto.js'); await G.encargar(n.id, { mes: '2027-03' });
    assert.ok((await F.frenadosAnuncio()).includes(n.folio), 'sin pagar no'); await q(`UPDATE prospeccion.negocios SET pago_estado='pagado' WHERE id=$1`, [n.id]); assert.ok(!(await F.frenadosAnuncio()).includes(n.folio));
  });
});
