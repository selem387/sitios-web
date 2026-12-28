// Pedirle fotos al dueño, de punta a punta con Postgres (PRUEBAS_PG_URL): el texto en cada publicación → pedirlas → subirlas →
// rehacer las que más repiten. La IA, los videos, WhatsApp y Telegram están simulados; si algo intenta salir a internet, la prueba lo ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const PG = process.env.PRUEBAS_PG_URL;
/** Un PNG liso de verdad, para probar la subida como la hace un navegador. */
function png(lado, [r, g, b]) {
  const trozo = (t, d) => { const x = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(x)); return Buffer.concat([l, x, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(lado, 0); cab.writeUInt32BE(lado, 4); cab.set([8, 2, 0, 0, 0], 8);
  const fila = Buffer.concat([Buffer.from([0]), Buffer.alloc(lado * 3, Buffer.from([r, g, b]))]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', zlib.deflateSync(Buffer.concat(Array(lado).fill(fila)))), trozo('IEND', Buffer.alloc(0))]);
}

test('Fotos del dueño', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('fotos');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'fotos-'));
  Object.assign(process.env, { DATA_DIR: datos, PUBLIC_URL: 'https://api.prueba', URL_CLIENTES: 'https://websites.timewins.ai', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PROSPECCION_GHL_EMBUDO: '0' });
  for (const k of ['PUBLICADOR_SERVICIO_CLAVE', 'YCLOUD_API_KEY']) delete process.env[k];
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  await edb.migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  await (await import('../src/prospectos/recorrido.js')).migrarRecorrido();
  const W = await import('../src/prospectos/whatsapp.js'), A = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), F = await import('../src/mes/fotos_dueno.js'), G = await import('../src/mes/generar.js'), V = await import('../src/mes/venta.js'), R = await import('../src/prospectos/recorrido.js');
  await W.migrarWhatsapp(); await V.migrarVenta();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  // Dos negocios con sus 30 hechas y revisadas: uno con 6 fotos y otro con 14.
  const poner = async (folio, nombre, nFotos, k) => {
    const ent = `11111111-1111-4111-8111-11111111111${k}`;
    await edb.crear({ id: ent, usuario_id: folio, canal: 'x' });
    const fotos = [];
    for (let i = 0; i < nFotos; i++) { const a = await edb.insertarAsset(ent, { clave: `g${i}`, tipo: 'foto_producto', url: `https://x.mx/${folio}/${i}.jpg`, origen: 'google' }); await edb.q('UPDATE assets SET analisis=$2 WHERE id=$1', [a.id, JSON.stringify({ version: 1, tipo: 'foto_producto', huella: `vieja${folio}${i}` })]); fotos.push({ id: String(a.id), url: a.url, original: a.url, que: `foto ${i}`, nombre: '', origen: 'google' }); }
    const id = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, entrevista_id, recorrido) VALUES ($1,$2,'cafeteria','Mérida',$3,'9991112233','construido',$4,$5,$6) RETURNING id`, [`g${folio}`, folio, nombre, `tok${folio}`, ent, JSON.stringify({ pedido_en: new Date().toISOString(), eligio_en: new Date().toISOString() })])).rows[0].id;
    await q('UPDATE prospeccion.negocios SET opcion_elegida=1 WHERE id=$1', [id]);
    // La primera foto sale en todas; las demás se reparten: las que llevan la 0 y la 1 son las que más repiten.
    const pubs = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: 'lista', formato: 'motion_a', angulo: 'producto', tema: `t${i}`, texto: `Texto ${i + 1}`, video: `https://v.mx/${folio}/${i + 1}.mp4`, imagen: `https://v.mx/${folio}/${i + 1}.jpg`, oido: 'x', duracion: 14,
      escenas: [0, 1, 2].map((j) => ({ foto: fotos[(i + j) % nFotos].id, pantalla: `P${i}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' }, fuente: { cita: 'x' } }));
    const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: nombre, mes: '2027-01', publicaciones: pubs, flotante: true, inicio: '2026-12-23' });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, fotos, calendario, listo_en, revisado_en, flotante, inicio, guion_v) VALUES ($1,'2027-01','listo',$2,$3,$4,now(),now(),true,'2026-12-23',$5)`, [id, JSON.stringify(pubs), JSON.stringify(fotos), token, G.versionDe([])]);
    return { id, token, ent, fotos };
  };
  const luna = await poner('luna11', 'Café Luna', 6, 1), sol = await poner('sool11', 'Café Sol', 14, 2);
  const mes = async (x = luna) => (await q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1', [x.id])).rows[0], fila = async (x = luna) => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [x.id])).rows[0];
  const { Hono } = await import('hono');
  const app = new Hono();
  C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira: async (c) => ({ operador: false, equipo: c.req.query('eq') === '1' }), mismoSitio: () => true });
  const opera = new Hono();
  C.registerCalendarioRoutes(opera, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira: async () => ({ operador: true, equipo: true }), mismoSitio: () => true });
  const ver = async (u) => { const r = await app.request(u); return { s: r.status, h: await r.text() }; };
  const subir = async (buf, tk = luna.token, nombre = 'a.png', tipo = 'image/png') => { const b = new FormData(); b.append('foto', new Blob([buf], { type: tipo }), nombre); const r = await app.request(`/calendario/${tk}/fotos`, { method: 'POST', headers: { accept: 'application/json' }, body: b }); return { s: r.status, j: await r.json() }; };
  const envio = () => { const x = { wa: [], tpl: [], op: [] }; return { x, texto: async (n, m) => { x.wa.push([n.folio, m]); }, plantilla: async (...a) => { x.tpl.push(a); }, avisar: async (n, l) => { x.op.push([n.folio, l.join('\n\n')]); }, aprobada: async () => false }; };
  const prendido = async () => true, MEDIODIA = new Date('2026-12-23T18:00:00Z');

  await t.test('apagado: su calendario sale igual que siempre, no recibe fotos y no se le pide nada', async () => {
    assert.equal((await A.interruptores({ fresco: true })).pedir_fotos, false, 'nace apagado');
    const { s, h } = await ver(`/calendario/${luna.token}`);
    assert.equal(s, 200); assert.ok(!/id="pidef"|class="mas"|Agregar fotos/.test(h));
    assert.equal((await ver(`/calendario/${luna.token}/fotos`)).s, 404);
    assert.equal((await subir(png(600, [1, 2, 3]))).s, 404);
    await q(`UPDATE prospeccion.meses SET abierto_en=$1, visto_en=$1`, [new Date(MEDIODIA - 20 * 60e3)]);
    const e = envio(), r = await F.pasadaFotos({ ahora: MEDIODIA, ...e });
    assert.deepEqual(r, { usadas: [], pedidas: [], preguntadas: [] }); assert.deepEqual(e.x, { wa: [], tpl: [], op: [] });
  });

  await t.test('encendido: en la ventana de cada publicación lee con cuántas fotos se hizo y agrega más ahí; el que tiene bastantes, no', async () => {
    const v = await A.encenderFotosUnaVez(); assert.equal(v.pedir_fotos, true); assert.equal(v.pedir_fotos_wa, false, 'el envío solo sigue apagado');
    await A.cambiar('pedir_fotos', false); assert.equal((await A.encenderFotosUnaVez()).pedir_fotos, false, 'si se apaga, un arranque no lo vuelve a encender');
    await A.cambiar('pedir_fotos', true);
    const { h } = await ver(`/calendario/${luna.token}`);
    const ven = h.slice(h.indexOf('<dialog id="ver"'), h.indexOf('</dialog>', h.indexOf('<dialog id="ver"')));
    assert.match(ven, /La hicimos con las 6 fotos que encontramos de su negocio, y por eso algunas se repiten\. ¿Nos comparten unas 10 más\? Con ellas rehacemos algunas publicaciones\./, 'va en la ventana de cada publicación');
    assert.match(ven, /Agregar fotos<\/label><input id="fotos" type="file"/); assert.ok(ven.indexOf('id="pieza"') < ven.indexOf('id="pidef"') && ven.indexOf('id="pidef"') < ven.indexOf('id="copy"'), 'debajo del video');
    assert.equal((h.match(/"repite":true/g) || []).length, 30, 'con 6 fotos, las 30 repiten alguna'); assert.ok(h.includes(`subeFotos($('#pidef'),"/calendario/${luna.token}/fotos"`)); assert.ok(!/antes de ver/i.test(h), 'ya no hay aviso previo');
    for (const u of [`/calendario/${luna.token}`, `/calendario/${luna.token}/fotos`, `/calendario/${sol.token}`, '/calendario/ejemplo?ver=fotos', '/calendario/ejemplo/fotos']) for (const [, js] of (await ver(u)).h.matchAll(/<script>([^]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(js), u);
    assert.ok(!/id="pidef"|class="mas"/.test((await ver(`/calendario/${sol.token}`)).h), '14 fotos: no hay nada que avisar');
    assert.ok(!/id="pidef"/.test((await ver(`/calendario/${luna.token}?eq=1`)).h), 'al equipo no le sale');
    assert.match((await ver('/calendario/ejemplo?ver=fotos')).h, /id="pidef"/);
    assert.ok(h.includes("$$('.elegir[data-plan]')"), 'tocar "Agregar fotos" no elige un plan');
  });

  await t.test('la operadora se las pide a mano: Negocios abre su WhatsApp con el texto y el sistema no manda nada', async () => {
    await q('UPDATE prospeccion.meses SET visto_en=$1', [new Date(MEDIODIA - 20 * 60e3)]); await q('UPDATE prospeccion.negocios SET ultimo_entrante=$1 WHERE id=$2', [new Date(MEDIODIA - 3600e3), luna.id]);
    const e = envio(); e.aprobada = async () => true;
    assert.deepEqual((await F.pasadaFotos({ ahora: MEDIODIA, ...e })).pedidas, [], 'ni con la plantilla aprobada ni dentro de las 24 horas'); assert.deepEqual(e.x, { wa: [], tpl: [], op: [] });
    const conMes = async (x) => { const f = await fila(x); return { ...f, mes_pub: await V.mesDe(f) }; }, b = V.paraFicha(await conMes(luna), { fotos: true });
    assert.equal(b.puede, 'fotos'); assert.match(b.estado, /Se hicieron con 6 fotos\. Toca pedirle más/); assert.equal(b.texto, F.textoPeticion({ nombre: 'Café Luna', giro: 'cafeteria' }, { usadas: 6, liga: F.ligaFotos(luna.token) }));
    assert.equal(V.paraFicha(await conMes(luna)).puede, null, 'con el interruptor apagado no sale el botón'); assert.equal(V.paraFicha(await conMes(sol), { fotos: true }).puede, null, 'tiene bastantes');
    assert.equal((await V.abrirFotos(await fila(sol))).ok, false); assert.equal((await V.abrirFotos(await fila(), { prendido: async () => false })).ok, false);
    const r = await V.abrirFotos(await fila(), { correo: 'op@x.mx' });
    assert.equal(r.ok, true); assert.ok(new URL(r.liga).searchParams.get('text').includes('¿Nos mandan unas 10 fotos más?')); assert.equal((await mes()).fotos_dueno.pedidas_por, 'op@x.mx');
    const d = V.paraFicha(await conMes(luna), { fotos: true }); assert.equal(d.puede, null); assert.match(d.estado, /Se le pidieron más fotos el/);
    await q(`UPDATE prospeccion.meses SET fotos_dueno='{}'`);
    // Sin WhatsApp: copia el texto, lo manda por donde le escribió y aquí solo se anota.
    const c = await V.abrirFotos({ ...(await fila()), celular: null, telefono: null }, { correo: 'op@x.mx', copiado: true });
    assert.deepEqual(c, { ok: true, mensaje: 'Anotado: ya le pediste más fotos.' }); assert.equal((await mes()).fotos_dueno.pedidas_por, 'op@x.mx');
    await q(`UPDATE prospeccion.meses SET fotos_dueno='{}'`); await q('UPDATE prospeccion.negocios SET ultimo_entrante=NULL');
  });

  // Lo que sigue es el envío solo, que se queda apagado hasta que Sebastián diga ('pedir_fotos_wa').
  await t.test('se le piden una sola vez, cuando terminó de verlo, en horario y sin encimarse con otro mensaje', async () => {
    const e = envio(), pasa = (ahora) => F.pasadaFotos({ ahora, prendido, ...e }).then((r) => r.pedidas);
    await q('UPDATE prospeccion.meses SET visto_en=$1', [new Date(MEDIODIA - 5 * 60e3)]);
    assert.deepEqual(await pasa(MEDIODIA), [], 'todavía lo está viendo');
    await q('UPDATE prospeccion.meses SET visto_en=$1', [new Date(MEDIODIA - 20 * 60e3)]);
    assert.deepEqual(await pasa(new Date('2026-12-24T03:30:00Z')), [], '9:30 de la noche');
    await q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto, creado) VALUES ($1,'plantilla','los planes',$2)`, [luna.id, new Date(MEDIODIA - 30 * 60e3)]);
    assert.deepEqual(await pasa(MEDIODIA), [], 'hace media hora le llegó otro mensaje nuestro');
    await q(`UPDATE prospeccion.wa_mensajes SET creado=$1`, [new Date(MEDIODIA - 3 * 3600e3)]);
    // Nunca nos ha escrito y la plantilla no está aprobada: el mensaje le llega a la operadora para que lo mande ella.
    assert.deepEqual(await pasa(MEDIODIA), [{ folio: 'luna11', por: 'operadora' }], 'Café Sol tiene bastantes fotos');
    assert.equal(e.x.wa.length + e.x.tpl.length, 0);
    assert.match(e.x.op[0][1], /Hola, equipo de Café Luna\. Hicimos sus publicaciones gratuitas con las 6 fotos que encontramos/);
    assert.ok(e.x.op[0][1].includes(`https://websites.timewins.ai/calendario/${luna.token}/fotos\n`)); assert.match(e.x.op[0][1], /sus platillos, su local y su equipo/);
    assert.deepEqual(await pasa(new Date(+MEDIODIA + 3600e3)), [], 'una sola vez');
  });

  await t.test('si nos escribió hoy va por WhatsApp; si no, con la plantilla solo si Meta ya la aprobó', async () => {
    const otra = () => q(`UPDATE prospeccion.meses SET fotos_dueno='{}'`);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado) VALUES ($1,'whatsapp',0,'5219991112233','manual')`, [luna.id]);
    await otra(); await q('UPDATE prospeccion.negocios SET ultimo_entrante=$1 WHERE id=$2', [new Date(MEDIODIA - 3600e3), luna.id]);
    let e = envio();
    assert.equal((await F.pasadaFotos({ ahora: MEDIODIA, prendido, ...e })).pedidas[0].por, 'whatsapp'); assert.equal(e.x.wa.length, 1);
    await otra(); await q('UPDATE prospeccion.negocios SET ultimo_entrante=NULL WHERE id=$1', [luna.id]);
    e = { ...envio(), aprobada: async (n) => n === 'pedir_fotos_publicaciones' };
    assert.equal((await F.pasadaFotos({ ahora: MEDIODIA, prendido, ...e })).pedidas[0].por, 'plantilla');
    assert.deepEqual(e.x.tpl[0].slice(3, 4)[0], ['Café Luna', '6', 'sus platillos, su local y su equipo', F.ligaFotos(luna.token)]);
    // Si alguien del equipo lleva la conversación, no se mete.
    await otra(); await q('UPDATE prospeccion.negocios SET wa_humano=true, ultimo_entrante=$2 WHERE id=$1', [luna.id, MEDIODIA]);
    e = envio(); assert.equal((await F.pasadaFotos({ ahora: MEDIODIA, prendido, ...e })).pedidas[0].por, 'operadora'); assert.equal(e.x.wa.length, 0);
    await q('UPDATE prospeccion.negocios SET wa_humano=false WHERE id=$1', [luna.id]);
    // La plantilla dice lo mismo que el mensaje libre, y nada la manda a revisión de Meta.
    const llena = F.PLANTILLA_FOTOS.cuerpo.replace('{{1}}', 'X').replace('{{2}}', '6').replace('{{3}}', F.queFotos({ giro: 'cafeteria' })).replace('{{4}}', 'L');
    assert.equal(llena, F.textoPeticion({ nombre: 'X', giro: 'cafeteria' }, { usadas: 6, liga: 'L' }).replace(/\s+/g, ' '));
    // Al arrancar se manda a revisión de Meta una vez; si ya existe no se toca.
    const Y = await import('../src/prospectos/ycloud_config.js'), pide = []; process.env.YCLOUD_API_KEY = 'x';
    let hay = false; const meta = async (u, o = {}) => { pide.push([o.method, u, o.body && JSON.parse(o.body)]); const j = /phoneNumbers/.test(u) ? { items: [{ phoneNumber: '+525535753914', wabaId: 'w1' }] } : o.method === 'POST' ? { status: 'PENDING' } : { status: 'PENDING' }; const ok = o.method === 'POST' || /phoneNumbers/.test(u) || hay; return { ok, status: ok ? 200 : 404, json: async () => j }; };
    const c1 = await Y.configurarPlantillaExtra(F.PLANTILLA_FOTOS, { fetchFn: meta }); assert.equal(c1.creada, true); assert.equal(c1.estado, 'PENDING');
    const p = pide.find((x) => x[0] === 'POST'); assert.equal(p[2].name, 'pedir_fotos_publicaciones'); assert.equal(p[2].components[0].text.match(/{{\d}}/g).length, p[2].components[0].example.body_text[0].length);
    hay = true; pide.length = 0; assert.equal((await Y.configurarPlantillaExtra(F.PLANTILLA_FOTOS, { fetchFn: meta })).ya, true); assert.ok(!pide.some((x) => x[0] === 'POST'));
    delete process.env.YCLOUD_API_KEY;
    assert.match(await fs.readFile(new URL('../src/prospectos/ycloud_config.js', import.meta.url), 'utf8'), /V\.PLANTILLA_PLANES, PLANTILLA_FOTOS\]/);
  });

  await t.test('sube sus fotos: se guardan, la misma no cuenta dos veces y lo que no sirve se le dice', async () => {
    const p = await ver(`/calendario/${luna.token}/fotos`);
    assert.equal(p.s, 200); assert.match(p.h, /con las 6 fotos que encontramos/); assert.match(p.h, /tus platillos, tu local y tu equipo/);
    const colores = [[200, 30, 30], [30, 200, 30], [30, 30, 200], [200, 200, 30]];
    for (const [i, c] of colores.entries()) { const r = await subir(png(900, c)); assert.equal(r.s, 200, r.j.error); assert.equal(r.j.recibidas, i + 1); }
    assert.equal((await subir(png(900, colores[0]))).j.recibidas, 4, 'la misma foto otra vez');
    const chica = await subir(png(200, [9, 9, 9])); assert.equal(chica.s, 422); assert.match(chica.j.error, /muy chica/);
    const texto = await subir(Buffer.from('<svg onload=alert(1)>'), luna.token, 'a.jpg', 'image/jpeg'); assert.equal(texto.s, 415); assert.match(texto.j.error, /No pudimos abrir ese archivo/);
    const a = (await edb.assetsDe(luna.ent)).filter((x) => x.origen === 'dueno');
    assert.equal(a.length, 4); assert.ok(a.every((x) => /^https:\/\/api\.prueba\/chat\/archivos\/dueno-[\w-]+\.jpg$/.test(x.url)));
    const guardada = await fs.readFile(path.join(datos, 'chat', a[0].url.split('/').at(-1))); assert.deepEqual([...guardada.subarray(0, 2)], [0xff, 0xd8], 'queda como JPG');
    const h = (await ver(`/calendario/${luna.token}`)).h; assert.ok(!/id="pidef"/.test(h)); assert.match(h, /Ya tenemos tus fotos/);
  });

  const nuevasDe = async () => (await edb.assetsDe(luna.ent)).filter((x) => x.origen === 'dueno').map((x) => String(x.id));
  const deps = {
    analizar: async (a) => { const an = { version: 1, tipo: 'foto_producto', calidad: 'buena', huella: `nueva${a.clave}` }; await edb.q('UPDATE assets SET analisis=$2 WHERE id=$1', [a.id, JSON.stringify(an)]); return an; }, misma: (a, b) => a === b,
    materialDe: async (n) => { const M = await import('../src/mes/material.js'); return { folio: n.folio, nombre: n.nombre, giro: 'cafetería', direccion: {}, whatsapp: '9991112233', redes: {}, logo: null, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: M.fotosUtiles(await edb.assetsDe(n.entrevista_id)) }; },
    catalogar: async (m) => m.fotos.slice(0, 3), ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async () => [],
    escribir: async (m, { cuantas, previas }) => { deps.pidio.push({ cuantas, fotos: m.fotos.map((f) => f.id), previas: previas.length }); return { publicaciones: Array.from({ length: cuantas }, (_, i) => ({ angulo: 'antojo', tema: `nuevo${i}`, fuente: { cita: 'x' }, texto: `Texto nuevo ${i}`, escenas: [0, 1, 2].map((j) => ({ foto: m.fotos[(i + j) % 3].id, pantalla: `N${i}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } })) }; },
    pieza: async (n, ref) => { await deps.durante?.(); return { url: `https://nuevo.mx/${ref}.mp4`, duracion: 14 }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg'], duracion: 14 }), mirar: async () => ({ ok: true, motivos: [] }), avisar: async (n, l) => { deps.op.push(l.join(' ')); }, op: [], oir: async () => 'uno dos tres uno dos tres uno dos tres escríbenos ya', guardarImagen: async () => 'https://nuevo.mx/p.jpg', pidio: [],
  };
  let van;
  await t.test('espera a que termine de mandar y pone a rehacer las que más repiten, nunca las que ya decidió', async () => {
    await q(`UPDATE calendarios SET decisiones=$2 WHERE token=$1`, [luna.token, JSON.stringify({ 1: { estado: 'aprobada' }, 2: { texto: 'lo corregí yo' } })]).catch(() => edb.q(`UPDATE calendarios SET decisiones=$2 WHERE token=$1`, [luna.token, JSON.stringify({ 1: { estado: 'aprobada' }, 2: { texto: 'lo corregí yo' } })]));
    const e = envio(), ultima = new Date((await mes()).fotos_dueno.ultima_en);
    assert.equal((await F.pasadaFotos({ ahora: new Date(+ultima + 60e3), prendido: async () => false, deps, ...e })).usadas.length, 0, 'puede seguir mandando');
    // Se usan aunque el interruptor se haya apagado: ya las mandó.
    const r = await F.pasadaFotos({ ahora: new Date(+ultima + 6 * 60e3), prendido: async () => false, deps, ...e });
    assert.equal(r.usadas[0].sirven, 3); van = r.usadas[0].dias;
    assert.ok(van.length >= 8 && van.length <= F.TOPE_REHACER, `${van.length}`); assert.ok(!van.includes(1) && !van.includes(2));
    const m = await mes(); assert.equal(m.estado, 'videos'); assert.equal(m.fotos.length, 9);
    assert.match(e.x.op[0][1], /mandó 4 fotos y sirven 3/); assert.equal(e.x.wa.length, 0, 'las subió en la página: ahí mismo se le dieron las gracias');
    assert.equal((await F.pasadaFotos({ ahora: new Date(+ultima + 20 * 60e3), prendido: async () => false, deps, ...e })).usadas.length, 0, 'no se repite');
  });

  let cambio;
  await t.test('mientras se rehacen y hasta que la operadora las aprueba, el dueño sigue viendo las de antes', async () => {
    const liga = async () => (await R.mesDelNegocio(await fila()))?.liga;
    assert.equal(await liga(), V.urlDe(luna.token), 'su liga lo sigue llevando a sus publicaciones');
    let h = (await ver(`/calendario/${luna.token}`)).h; assert.match(h, /Estamos rehaciendo algunas/); assert.ok(h.includes('https://v.mx/luna11/5.mp4') && !h.includes('nuevo.mx'));
    // Mientras tanto aprueba una de las que se están haciendo: se queda la que él aprobó.
    let ya = false; const aprobada = van[3];
    deps.durante = async () => { if (ya) return; ya = true; await C.decidir(luna.token, { dia: aprobada, que: 'aprobar' }); };
    const f = await G.preparar((await mes()).id, { deps, log: () => {} });
    assert.equal(f.estado, 'listo');
    const n = await nuevasDe(), pide = deps.pidio[0]; assert.equal(deps.pidio.length, 1, 'se escriben juntas, en un solo encargo'); assert.equal(pide.cuantas, van.length); assert.equal(pide.previas, 30 - van.length);
    assert.ok(n.slice(0, 3).every((x) => pide.fotos.slice(0, 3).includes(x)), 'primero las fotos nuevas');
    const cal = await C.leer(luna.token); cambio = cal.publicaciones.filter((p) => /nuevo\.mx/.test(p.video)).map((p) => p.dia);
    assert.deepEqual(cambio, van.filter((d) => d !== aprobada)); assert.equal(cal.publicaciones.length, 30);
    assert.equal(cal.publicaciones.find((p) => p.dia === aprobada).video, `https://v.mx/luna11/${aprobada}.mp4`);
    assert.equal(cal.decisiones[aprobada].estado, 'aprobada'); assert.equal(cal.decisiones[2].texto, 'lo corregí yo');
    const m = await mes(); assert.ok(m.revisado_en, 'lo sigue viendo'); assert.deepEqual(m.fotos_dueno.dias, cambio); assert.ok(m.publicaciones.every((p) => p.estado === 'lista' && !p.por_fotos && !p.respaldo && !p.anterior));
    assert.deepEqual(F.enEspera(m), cambio); assert.equal(deps.op.length, 1); assert.match(deps.op[0], /El negocio sigue viendo las de antes hasta que las apruebes/);
    h = (await ver(`/calendario/${luna.token}`)).h; assert.ok(!h.includes('nuevo.mx'), 'el dueño todavía no ve ninguna nueva'); assert.match(h, /Estamos rehaciendo algunas/); assert.ok(!/id="pidef"/.test(h));
    assert.ok((await R.mesDelNegocio(await fila())).fotos.every((u) => !/nuevo\.mx/.test(u)), 'tampoco en las miniaturas de su liga');
    assert.match(V.paraFicha({ ...await fila(), mes_pub: await V.mesDe(await fila()) }, { fotos: true }).estado, /rehechas con sus fotos\. Falta que las revises/);
  });

  await t.test('la operadora las revisa: hasta que aprueba todas y termina, el dueño no ve las nuevas', async () => {
    const eq = async () => (await opera.request(`/calendario/${luna.token}?eq=1`)).text(), manda = async (d) => { const r = await opera.request(`/calendario/${luna.token}/decidir?eq=1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }); return { s: r.status, j: await r.json() }; };
    let h = await eq(); assert.match(h, new RegExp(`Revisa las ${cambio.length} que se rehicieron`)); assert.match(h, /El negocio todavía ve las de antes/); assert.ok(h.includes('nuevo.mx') && h.includes('id="revisadas"'));
    assert.equal((h.match(/marca aprobada">Aprobada/g) || []).length, 30 - cambio.length, 'solo le tocan las que cambiaron');
    assert.equal((await manda({ que: 'revisadas' })).s, 409);
    for (const dia of cambio) assert.equal((await manda({ que: 'bien', dia })).s, 200);
    assert.ok(!(await ver(`/calendario/${luna.token}`)).h.includes('nuevo.mx'), 'falta que termine');
    assert.equal((await manda({ que: 'revisadas' })).s, 200);
    h = (await ver(`/calendario/${luna.token}`)).h; assert.match(h, new RegExp(`Rehicimos ${cambio.length} publicaciones con tus fotos`)); assert.equal((h.match(/marca cambio">Nueva/g) || []).length, cambio.length); assert.ok(h.includes('nuevo.mx'));
    assert.ok(!(await eq()).includes('id="revisadas"'), 'ya no hay nada que revisar');
  });

  await t.test('si el dueño decide sobre una que espera a la operadora, vale la que él estaba viendo', async () => {
    const antes = await mes(), cal0 = await C.leer(luna.token), d = cambio[0], vieja = { ...antes.publicaciones.find((p) => p.dia === d), video: 'https://v.mx/luna11/vieja.mp4' };
    await q(`UPDATE prospeccion.meses SET fotos_dueno = fotos_dueno || $1::jsonb WHERE id=$2`, [JSON.stringify({ previas: { [d]: vieja }, revisadas_en: null }), antes.id]);
    await F.quedarse(cal0, await mes(), [d]);
    assert.equal((await C.leer(luna.token)).publicaciones.find((p) => p.dia === d).video, vieja.video); const m = await mes(); assert.equal(m.publicaciones.find((p) => p.dia === d).video, vieja.video); assert.deepEqual(F.enEspera(m), []);
    await assert.rejects(F.quedarse(cal0, { ...antes, estado: 'videos', fotos_dueno: { previas: { [d]: vieja } } }, [d]), /Vuelve a intentarlo/);
    await q('UPDATE prospeccion.meses SET fotos_dueno=$1, publicaciones=$2 WHERE id=$3', [JSON.stringify(antes.fotos_dueno), JSON.stringify(antes.publicaciones), antes.id]);
    await edb.q('UPDATE calendarios SET publicaciones=$2 WHERE token=$1', [luna.token, JSON.stringify(cal0.publicaciones)]);
  });

  await t.test('si no sale el video nuevo, se queda el de antes', async () => {
    assert.equal((await subir(png(900, [5, 120, 200]))).s, 200);
    const e = envio(), ultima = new Date((await mes()).fotos_dueno.ultima_en), r = await F.pasadaFotos({ ahora: new Date(+ultima + 6 * 60e3), prendido: async () => false, deps, ...e });
    assert.ok(r.usadas[0].dias.length >= 1); const antes = await C.leer(luna.token);
    const f = await G.preparar((await mes()).id, { deps: { ...deps, revisarVideo: async () => ({ ok: false, motivos: ['no tiene sonido'], cuadros: [] }) }, log: () => {} });
    assert.equal(f.estado, 'listo'); assert.deepEqual((await C.leer(luna.token)).publicaciones.map((p) => p.video), antes.publicaciones.map((p) => p.video));
    const m = await mes(); assert.deepEqual(m.fotos_dueno.dias, []); assert.ok(m.revisado_en);
    const p = await ver(`/calendario/${luna.token}`); assert.equal(p.s, 200); assert.match(p.h, /Las vamos a usar en tus próximas publicaciones/); assert.ok(!p.h.includes('Rehicimos'));
  });

  await t.test('las manda por WhatsApp: se guardan sin que Ari conteste cada una y el sistema no le contesta nada', async () => {
    // Las fotos de antes llegaron con la hora de verdad: estas llegan al día siguiente.
    const MANANA = new Date(new Date(Date.now() + 864e5).setUTCHours(18, 0, 0, 0));
    const yc = (wamid, extra = {}) => ({ type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: wamid, wamid, from: '+5219991112233', type: 'image', image: { link: `https://api.ycloud.com/v2/whatsapp/media/download/${wamid}?sig=x`, mime_type: 'image/jpeg', ...extra } } });
    const op = [], ari = [], trabajos = [], colores = { w1: [90, 10, 90], w2: [10, 90, 90] };
    const d = { avisar: async (n, l) => { op.push(l.join('\n')); }, atender: async (n, x) => { ari.push(x); return { respuestas: [] }; }, clasificar: async () => ({ tema: 'pagina' }), operadora: async () => '', segundoPlano: (f) => trabajos.push(f()),
      foto: (n, im) => F.porWhatsapp(n, im, { deps: { bajar: async (i) => png(800, colores[/download\/(\w+)/.exec(i.link)[1]] || [1, 1, 1]) }, ahora: MANANA }) };
    for (const w of ['w1', 'w2']) { assert.deepEqual(await W.entrante(yc(w), d), { atiende: true }); await Promise.all(trabajos); }
    assert.deepEqual(ari, []); assert.equal(op.length, 1, 'a la operadora se le avisa una vez');
    await W.entrante(yc('w3', { caption: '¿cuánto cuesta el plan?' }), d); await Promise.all(trabajos);
    assert.deepEqual(ari, ['(mandó una imagen) ¿cuánto cuesta el plan?'], 'si pregunta algo, Ari le contesta');
    const e = envio(), r = await F.pasadaFotos({ ahora: new Date(+MANANA + 30 * 60e3), prendido: async (k) => k === 'pedir_fotos', deps: { ...deps, catalogar: async (m) => m.fotos }, ...e });
    assert.equal(r.usadas.length, 1);
        assert.deepEqual(e.x.wa, [], 'las gracias tampoco salen solas');
    // De otro negocio al que no se le pidieron, sigue como siempre.
    assert.equal(await F.porWhatsapp(await fila(sol), { link: 'https://api.ycloud.com/x' }), null);
    // La llave de YCloud no se le manda a nadie más.
    for (const link of ['http://api.ycloud.com/x', 'https://api.ycloud.com.malo.mx/x', 'https://127.0.0.1/x']) await assert.rejects(F.bajarDeWhatsapp({ link }, { fetchFn: async () => assert.fail('no debe salir') }), /no viene de YCloud/);
  });

  await t.test('el negocio de prueba para verlo en el sitio: se prepara una vez, enseña el botón y recibe fotos', async () => {
    const P = await import('../src/mes/prueba.js'), { prepararPruebaFotos } = await import('../src/mes/prueba_fotos.js');
    await poner(P.ORIGEN, 'Mare Que Burger', 6, 3);
    await fs.mkdir(path.join(datos, 'propuestas', `tok${P.ORIGEN}`), { recursive: true });
    const r = await prepararPruebaFotos({ log: () => {} }); assert.equal(await prepararPruebaFotos(), null, 'una sola vez');
    const n = (await q('SELECT token, prueba, asignado_a, celular FROM prospeccion.negocios WHERE id=$1', [r.id])).rows[0]; assert.deepEqual([n.token, n.prueba, n.celular], [null, true, '9990000000'], 'no sale en listados y su celular es inventado');
    const { s, h } = await ver(`/calendario/${r.calendario}`); assert.equal(s, 200); assert.match(h, /id="pidef"/); assert.match(h, /La hicimos con las 6 fotos/);
    assert.equal((await subir(png(640, [9, 90, 9]), r.calendario)).s, 200);
  });

  await t.test('las fotos del dueño no cambian su página web', async () => {
    const src = await fs.readFile(new URL('../src/generador/materiales.js', import.meta.url), 'utf8');
    assert.match(src, /a\.usar && a\.origen !== 'dueno'/);
    assert.match(await fs.readFile(new URL('../src/panel/propuesta_fija.js', import.meta.url), 'utf8'), /a\.usar && a\.origen !== 'dueno'/, 'tampoco la que ya se publicó');
  });
  await t.test('nada salió a internet', () => assert.deepEqual(salio, []));
});

test('cuáles se rehacen', async () => {
  const { elegirRehacer, cuenta, textoVentana, textoPeticion, repiten } = await import('../src/mes/fotos_dueno.js');
  const pub = (dia, ...f) => ({ n: dia, dia, estado: 'lista', escenas: f.map((foto) => ({ foto })) });
  const pubs = [pub(1, 1, 2), pub(2, 1, 2), pub(3, 1, 2), pub(4, 3, 4), pub(5, 5, 6)];
  assert.deepEqual(elegirRehacer(pubs, { fotos: 6, nuevas: 0 }), []);
  assert.deepEqual(elegirRehacer(pubs, { fotos: 7, nuevas: 1 }).map((p) => p.dia), [1]);
  assert.deepEqual(elegirRehacer(pubs, { fotos: 9, nuevas: 3, decisiones: { 1: { estado: 'aprobada' } } }).map((p) => p.dia), [2, 3]);
  assert.equal(elegirRehacer(Array.from({ length: 30 }, (_, i) => pub(i + 1, 1, 2, 3)), { fotos: 40, nuevas: 37 }).length, 15, 'cuando mucho, la mitad');
  assert.deepEqual(cuenta({ fotos: [1, 2, 3], publicaciones: pubs.slice(0, 1) }), { hay: 3, usadas: 2 }); assert.equal(cuenta({ fotos: null }), null);
  assert.match(textoVentana({ usadas: 1 }), /con la única foto que encontramos de su negocio, y por eso se repite\./);
  assert.deepEqual(repiten(pubs), [1, 2, 3]);
  assert.match(textoPeticion({ nombre: 'Taller Sosa', giro: 'taller mecánico' }, { usadas: 4, liga: 'L' }), /sus productos o trabajos, su local y su equipo/);
  assert.ok(!/[—–]/.test(textoPeticion({ nombre: 'x' }, { usadas: 4, liga: 'L' }) + textoVentana({ usadas: 4 })));
});

test('el botón "Agregar fotos" las manda sin salir de la ventana y dice cuáles no se pudieron', async () => {
  const { SUBE } = await import('../src/calendario/pagina.js');
  const el = () => ({ hijos: [], textContent: '', hidden: true, className: '', classList: { add() {}, remove() {} }, append(...x) { this.hijos.push(...x); } });
  const inp = { ...el(), files: [], value: 'x' }, va = el(), minis = el(), lab = el(), z = { querySelector: (s) => ({ 'input[type=file]': inp, '.va': va, '.minis': minis, label: lab })[s] }, van = [], fin = [];
  const doc = { createElement: el }, fetchFn = async (u, o) => { const f = o.body.get('foto'), chica = (await f.text()) === 'chica'; van.push(u); return { ok: !chica, json: async () => (chica ? { error: 'Esa foto es muy chica' } : { ok: true }) }; };
  new Function('document', 'fetch', 'Image', 'z', 'fin', `${SUBE}\nsubeFotos(z,'/calendario/T/fotos',{su:'su',alTerminar:(k)=>fin.push(k)})`)(doc, fetchFn, class { async decode() { throw new Error('sin imagen'); } }, z, fin);
  inp.files = [new Blob(['a']), new Blob(['b']), new Blob(['chica']), new Blob(['d'])]; await inp.onchange();
  assert.deepEqual(van, Array(4).fill('/calendario/T/fotos')); assert.deepEqual(fin, [3]); assert.equal(lab.textContent, 'Agregar más fotos'); assert.equal(va.hidden, false); assert.equal(inp.disabled, false);
  assert.equal(va.textContent, '¡Gracias! Recibimos 3 fotos. Vamos a rehacer algunas de sus publicaciones con ellas y las verán en su calendario. Una no se pudo; abajo dice por qué.');
  assert.deepEqual(minis.hijos.map((d) => d.className), ['ya', 'ya', 'mal', 'ya']); assert.equal(minis.hijos[2].hijos[1].textContent, 'Esa foto es muy chica');
});
