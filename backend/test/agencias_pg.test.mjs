// Agencias de punta a punta con Postgres (PRUEBAS_PG_URL): entrar, crear un cliente, generarle, revisarlo y preparar su mensaje. Google, la IA y el
// generador son de mentira. Lo que más importa: una agencia no ve ni toca nada de otra, y nada le escribe a nadie.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Agencias', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('agencias'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'agencias-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, GOOGLE_PLACES_KEY: 'k', PROSPECCION_DOMINIOS: 'timewins.site' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await q('CREATE TABLE prospeccion.gastos (id serial PRIMARY KEY, proveedor text, concepto text, usd numeric, creado timestamptz NOT NULL DEFAULT now())');
  const edb = await import('../src/entrevista/db.js'); await edb.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora(); await (await import('../src/prospectos/redes_enriquecer.js')).migrar(); await (await import('../src/prospectos/whatsapp.js')).migrarWhatsapp();
  const N = await import('../src/prospectos/negocios.js'), G = await import('../src/mes/generar.js'), C = await import('../src/calendario/index.js'), A = await import('../src/agencias/index.js'), D = await import('../src/agencias/datos.js'), P = await import('../src/agencias/produccion.js');
  await N.migrarNegocios(); await G.migrar(); await (await import('../src/mes/venta.js')).migrarVenta(); await (await import('../src/prospectos/revision_auto.js')).migrarAuto(); await D.migrar();
  const antes = globalThis.fetch, afuera = [];
  globalThis.fetch = async (u) => { afuera.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = antes; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  /* Lo de afuera, de mentira */
  const lugar = (id, nombre, dir, tipo = 'Dentista') => ({ place_id: id, nombre, direccion: dir, tipo, web: null, maps_url: 'https://maps.google.com/?cid=1' });
  const GOOGLE = { sol: [lugar('ChIJ_clinica_sol', 'Clínica Sol', 'Av. Uno 5, 31000 Chihuahua, Chih., México'), lugar('ChIJ_clinica_sol2', 'Clínica Sol Norte', 'Av. Dos 6, 31000 Chihuahua, Chih., México')], nada: [] };
  const ficha = { buscar: async (x) => ({ opciones: /sol/i.test(x) ? GOOGLE.sol : [], texto: x }), abrir: async () => { throw new Error('bloqueado'); }, invocar: async () => ({ certeza: 'baja' }), log: () => {},
    pedir: async (u) => new Response(JSON.stringify({ displayName: { text: 'Clínica Sol' }, formattedAddress: 'Av. Uno 5, 31000 Chihuahua, Chih., México', primaryTypeDisplayName: { text: 'Dentista' }, nationalPhoneNumber: '614 555 0001', rating: 4.8, userRatingCount: 90, photos: Array.from({ length: 5 }, (_, i) => ({ name: `f${i}`, widthPx: 1000 + i, heightPx: 800 })), addressComponents: [{ types: ['locality'], longText: 'Chihuahua' }, { types: ['administrative_area_level_1'], longText: 'Chihuahua' }] })) };
  const buena = (i) => ({ tipo: 'foto_local', calidad: 'buena', huella: `h${i}${Math.random()}`, contenido: { url: `https://f.test/${i}.jpg`, ancho: 1200, alto: 900 } });
  let sirven = true, hechas = 0, k = 0; const veredicto = { buenas: 5, total: 6, ocultar: [2] };
  const produccion = { fotoGoogle: async (n) => ({ url: `https://f.test/${n}.jpg`, mime: 'image/jpeg' }), fotoWeb: async () => { throw new Error('no'); }, analizar: async (a) => { await edb.q('UPDATE assets SET analisis=$2 WHERE id=$1', [a.id, JSON.stringify(sirven || a.nota === 'La subió su agencia' ? buena(++k) : { tipo: 'otro' })]); },
    pedir: async () => ({ data: { giro_texto: 'Clínica dental', tipo: 'clinica', subtipo: 'dental', estilo: 'fresco', items: [{ nombre: 'Limpieza dental' }, { nombre: 'Brackets' }], testimonios: [], faq: [] } }), reglas: async () => '', soloBuenas: async (l) => l, redes: async () => ({ estado: 'espera_apify' }), materiales: async () => ({}),
    mostrar: async (e, b) => { hechas++; assert.equal(b.negocio.ciudad, 'Chihuahua'); return { propuestas: { token: `tok${hechas}${'x'.repeat(16)}`, opciones: ['K', 'N', 'J', 'M', 'I', 'R'].map((l) => ({ letra: l, nombre: `Opción ${l}`, url: `https://x.test/${l}` })), textos: {} } }; }, revisar: async () => ({ final: { ...veredicto }, metodo: 'ninguno' }) };

  /* La app, con quien diga la prueba */
  let yo = null;
  const app = A.crear({ cuentaDe: async () => yo, ficha, produccion, fotos: { revisarFoto: async (b) => { if (String(b).startsWith('mala')) throw Object.assign(new Error('Esa foto es muy chica.'), { status: 422 }); return { data: b, clave: `dueno_${b.length}` }; }, escribirFoto: async () => `https://f.test/s${++k}.jpg` } });
  const H = { host: A.HOST() }, pide = async (cuenta, ruta, cuerpo = null, x = {}) => { yo = cuenta; const r = await app.request(`https://${A.HOST()}${ruta}`, cuerpo ? { method: 'POST', headers: { ...H, origin: `https://${A.HOST()}`, ...(cuerpo instanceof FormData ? {} : { 'content-type': 'application/x-www-form-urlencoded' }), ...x }, body: cuerpo instanceof FormData ? cuerpo : new URLSearchParams(cuerpo) } : { headers: { ...H, ...x } }); await app.esperar(); return { s: r.status, a: r.headers.get('location'), t: await r.text(), r }; };
  const general = { id: '00000000-0000-0000-0000-000000000001', email: 'general@prueba.mx', operador: 'general' }, ana = { id: '00000000-0000-0000-0000-000000000002', email: 'Ana@Agencia.mx', operador: null }, beto = { id: '00000000-0000-0000-0000-000000000003', email: 'beto@otra.mx', operador: 'asignado' }, sinNada = { id: '00000000-0000-0000-0000-000000000004', email: 'nadie@x.mx', operador: 'asignado' };
  const fila = async (clave) => (await q('SELECT * FROM prospeccion.agencia_clientes WHERE clave=$1', [clave]))[0], claveDe = (r) => r.a.split('/').at(-1);
  const vuelta = () => P.pasada({ deps: { ...produccion, ficha } });

  await t.test('Intiviso ya está, sin nadie adentro: solo la ve la cuenta general', async () => {
    const l = await D.todas(); assert.deepEqual(l.map((a) => [a.clave, a.personas.length]), [['intiviso', 0], ['prueba', 0]]);
    assert.equal((await pide(null, '/')).a, 'https://cuentas.timewins.ai/?destino=https%3A%2F%2Fplataforma.timewins.ai%2F');
    const s = await pide({ ...sinNada, email: 'operadora@prueba.mx' }, '/'); assert.equal(s.s, 403); assert.match(s.t, /todavía no tiene una agencia/);
    assert.equal((await pide(sinNada, '/a/intiviso')).s, 404); assert.equal((await pide({ ...sinNada, email: null, telefono: '6145550000' }, '/')).s, 403);
    const g = await pide(general, '/'); assert.match(g.t, /Intiviso/); assert.match(g.t, /Agencias y accesos/);
  });

  await t.test('Los accesos los da solo la cuenta general', async () => {
    assert.equal((await pide(general, '/agencias/nueva', { nombre: 'Agencia Ana', wa: '614 555 9999', sitio: 'agencia.mx' })).s, 200);
    await pide(general, '/agencias/nueva', { nombre: 'Otra', wa: '6145558888' });
    assert.equal((await pide(general, '/agencias/nueva', { nombre: 'X', wa: '12' })).s, 422);
    assert.match((await pide(general, '/agencias/agencia-ana/persona', { correo: 'ana@agencia.mx' })).t, /ya puede entrar/); await pide(general, '/agencias/otra/persona', { correo: 'BETO@otra.mx' });
    assert.equal((await pide(general, '/agencias/otra/persona', { correo: 'no-es' })).s, 422);
    for (const [r, b] of [['/agencias', null], ['/agencias/nueva', { nombre: 'Mía' }], ['/agencias/otra/persona', { correo: 'ana@agencia.mx' }], ['/agencias/otra/quitar', { correo: 'beto@otra.mx' }], ['/agencias/otra/guardar', { nombre: 'Robada', maximo_dia: '5' }]]) assert.equal((await pide(ana, r, b)).s, 404, r);
    assert.deepEqual((await D.todas()).find((a) => a.clave === 'otra').personas, ['beto@otra.mx']);
    const u = await pide(ana, '/'); assert.equal(u.a, '/a/agencia-ana', 'con una sola agencia entra directo'); assert.doesNotMatch((await pide(ana, u.a)).t, /Agencias y accesos|Cambiar de agencia/);
  });

  let sol, taller;
  await t.test('Crear con el nombre: elige cuál es y revisa lo que se encontró', async () => {
    assert.equal((await pide(ana, '/a/agencia-ana/nuevo', { entrada: 'https://youtu.be/abc' })).s, 422);
    const r = await pide(ana, '/a/agencia-ana/nuevo', { entrada: 'Clínica Sol', ciudad: 'Chihuahua' }); assert.equal(r.s, 303); sol = claveDe(r);
    const c = await pide(ana, r.a); assert.match(c.t, /¿Cuál es tu cliente\?/); assert.match(c.t, /Clínica Sol Norte/);
    await pide(ana, `${r.a}/elegir`, { i: '0' }); const f = await fila(sol); assert.equal(f.estado, 'revisar'); assert.equal(f.datos.telefono, '6145550001'); assert.equal(f.datos.google.photos.length, 5);
    const v = await pide(ana, r.a); assert.match(v.t, /value="Clínica Sol"/); assert.match(v.t, /614 555 0001/);
    assert.equal(f.negocio_id, null, 'todavía no se genera nada'); assert.equal(hechas, 0);
  });
  await t.test('Con una red que no está en Google también se puede', async () => {
    const r = await pide(beto, '/a/otra/nuevo', { entrada: 'https://www.tiktok.com/@taller.paco', ciudad: 'Parral' }); taller = claveDe(r);
    const f = await fila(taller); assert.equal(f.estado, 'revisar'); assert.equal(f.datos.nombre, 'taller paco'); assert.equal(f.datos.redes.tiktok, 'https://www.tiktok.com/@taller.paco');
    assert.match((await pide(beto, r.a)).t, /value="https:\/\/www\.tiktok\.com\/@taller\.paco"/);
  });

  await t.test('Una agencia no ve ni toca nada de otra, por ninguna dirección', async () => {
    const foto = () => { const f = new FormData(); f.append('fotos', new File(['robada'], 'a.jpg', { type: 'image/jpeg' })); return f; };
    const rutas = [['', null], ['/estado', null], ['/elegir', { i: '0' }], ['/datos', { nombre: 'Robado', giro: 'Robado', ciudad: 'Robado', que: 'generar' }], ['/fotos', foto()], ['/quitar-foto', { foto: 'x' }], ['/continuar', { x: '1' }], ['/aprobar', { x: '1' }], ['/numero', { whatsapp: '6140000000' }], ['/enviado', { x: '1' }], ['/archivar', { x: '1' }]];
    // Que no falte ninguna: las rutas de un cliente que tiene la app son estas.
    const tiene = [...new Set(app.routes.filter((r) => r.path.startsWith('/a/:ag/c/:cl')).map((r) => r.path.slice('/a/:ag/c/:cl'.length)))].sort(); assert.deepEqual(rutas.map((r) => r[0]).sort(), tiene);
    const a1 = JSON.stringify(await fila(sol)), b1 = JSON.stringify(await fila(taller));
    for (const [r, b] of rutas) {
      for (const [quien, donde] of [[beto, `/a/agencia-ana/c/${sol}`], [beto, `/a/otra/c/${sol}`], [ana, `/a/otra/c/${taller}`], [ana, `/a/agencia-ana/c/${taller}`], [sinNada, `/a/agencia-ana/c/${sol}`]]) {
        const x = await pide(quien, donde + r, b); assert.equal(x.s, 404, `${quien.email} ${donde}${r}`); assert.doesNotMatch(x.t, /Clínica Sol|taller paco/i);
      }
      assert.ok([302, 401].includes((await pide(null, `/a/agencia-ana/c/${sol}${r}`, b)).s), `sin sesión ${r}`);
    }
    assert.equal(JSON.stringify(await fila(sol)), a1); assert.equal(JSON.stringify(await fila(taller)), b1);
    for (const r of ['/a/otra', '/a/otra/nuevo', '/a/intiviso']) assert.equal((await pide(ana, r)).s, 404); assert.equal((await pide(ana, '/a/otra/nuevo', { entrada: 'x mío' })).s, 404);
    assert.doesNotMatch((await pide(ana, '/a/agencia-ana')).t, /taller/i); assert.match((await pide(general, '/a/otra')).t, /taller paco/, 'la cuenta general sí');
    // Al quitarle el acceso deja de entrar en la siguiente petición.
    await pide(general, '/agencias/otra/quitar', { correo: 'beto@otra.mx' }); assert.equal((await pide(beto, `/a/otra/c/${taller}`)).s, 404); await pide(general, '/agencias/otra/persona', { correo: 'beto@otra.mx' });
  });
  await t.test('Un formulario de otro sitio no hace nada, y la página no se puede leer desde otra', async () => {
    for (const origin of ['https://malo.mx', 'https://websites.timewins.ai', 'null', '']) assert.equal((await pide(ana, `/a/agencia-ana/c/${sol}/archivar`, { x: '1' }, { origin })).s, 403, origin);
    const r = (await pide(ana, '/a/agencia-ana', null, { origin: 'https://malo.mx' })).r; assert.equal(r.headers.get('access-control-allow-origin'), null); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); assert.equal(r.headers.get('cache-control'), 'no-store');
  });
  await t.test('Lo que escribe una persona no se vuelve código en la página', async () => {
    const f = await D.cambiar(1, 0, { texto: 'x' }); assert.equal(f, null);
    const r = await pide(ana, '/a/agencia-ana/nuevo', { entrada: '"><img src=x onerror=alert(1)>', ciudad: 'Uno' }), x = await pide(ana, r.a); assert.doesNotMatch(x.t, /<img src=x/); assert.match(x.t, /&lt;img/);
    await pide(ana, `${r.a}/archivar`, { x: '1' }); assert.equal((await pide(ana, r.a)).s, 404);
  });

  const LLENO = { nombre: 'Clínica Sol', giro: 'Dentista', ciudad: 'Chihuahua', direccion: 'Av. Uno 5, 31000 Chihuahua, Chih., México', whatsapp: '614 555 0003', instagram: '@clinicasol' };
  await t.test('Sin fotos se detiene antes de gastar, y sigue cuando las suben', async () => {
    sirven = false;
    const ruta = `/a/agencia-ana/c/${sol}`; assert.equal((await pide(ana, `${ruta}/datos`, { ...LLENO, whatsapp: '12', que: 'generar' })).s, 422); assert.equal((await fila(sol)).estado, 'revisar');
    await pide(ana, `${ruta}/datos`, { ...LLENO, que: 'generar' }); for (let i = 0; i < 4; i++) await vuelta();
    let f = await fila(sol); assert.equal(f.estado, 'detenido', JSON.stringify(f.motivo)); assert.equal(f.falta, 'fotos'); assert.equal(hechas, 0); assert.match((await pide(ana, ruta)).t, /Faltan fotos/);
    const fd = new FormData(); for (const x of ['uno', 'dos.', 'tres..', 'mala', 'uno']) fd.append('fotos', new File([x], `${x}.jpg`, { type: 'image/jpeg' }));
    const s = await pide(ana, `${ruta}/fotos`, fd); assert.match(s.t, /Subimos 3 fotos/); assert.match(s.t, /Una no se pudo usar: Esa foto es muy chica/); assert.equal((await fila(sol)).fotos.length, 3);
    await pide(ana, `${ruta}/continuar`, { x: '1' }); for (let i = 0; i < 4; i++) await vuelta();
    f = await fila(sol); assert.equal(f.paso, 'calendario', `${f.estado} ${f.motivo}`); assert.equal(hechas, 1); assert.match((await pide(ana, ruta)).t, /Ver la página 1/); assert.match(f.avisos[0], /No pudimos leer sus redes/);
  });

  let n;
  await t.test('Su negocio no sale en la lista de nadie ni en ningún envío', async () => {
    n = (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [(await fila(sol)).negocio_id]))[0];
    assert.equal(n.agencia.nombre, 'Agencia Ana'); assert.equal(n.agencia.wa, '6145559999'); assert.equal(n.agencia.yucatan, false); assert.equal(n.giro, 'clinica'); assert.ok(n.anuncio_en); assert.match(n.place_id, /^agencia:/);
    const { ajeno } = await import('../src/prospectos/asignacion.js'); assert.equal(ajeno(n, { email: 'operadora@prueba.mx', operador: 'asignado' }), true);
    const R = await import('../src/prospectos/rutas.js'), { marcaDe } = await import('../src/prospectos/marca.js'); assert.equal(R.numeroWa(n), '526145559999', 'le contesta a su agencia'); assert.equal(marcaDe(n).nombre, 'Agencia Ana');
    assert.equal(R.numeroWa({ operadora: null }), R.numeroWa({ operadora: '' }), 'los demás, igual que siempre');
    const { escribirLocales } = await import('../src/mes/fechas_mes.js'); assert.deepEqual(await escribirLocales({ flotante: true, inicio: '2027-01-01', publicaciones: [] }, n, {}, { prendido: async () => true, escribir: async () => assert.fail('una fecha de Mérida para Chihuahua') }), []);
  });

  const mes = async () => (await q('SELECT * FROM prospeccion.meses WHERE negocio_id=$1', [n.id]))[0];
  await t.test('Las que no pasan se rehacen; con las 30 buenas queda listo para revisarse', async () => {
    await vuelta(); let m = await mes(); assert.equal(m.flotante, true);
    const pubs = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: 'lista', video: `https://v.test/${i}.mp4`, imagen: `https://v.test/${i}.jpg`, texto: `Publicación ${i + 1}`, oido: 'x', escenas: [], ...(i === 4 ? { aviso: 'fíjate: la foto no va con el texto' } : {}) }));
    const cal = await C.guardar({ negocio: n.nombre, referencia: `prospecto:${n.folio}:${m.mes}`, mes: m.mes, flotante: true, publicaciones: pubs.map(({ dia, video, imagen, texto }) => ({ dia, video, imagen, texto })) });
    const pon = (l) => q(`UPDATE prospeccion.meses SET estado='listo', listo_en=now(), calendario=$2, publicaciones=$3 WHERE id=$1`, [m.id, cal.token, JSON.stringify(l)]);
    await pon(pubs); await vuelta(); m = await mes(); assert.equal(m.estado, 'videos'); assert.equal(m.publicaciones[4].estado, 'reescribir'); assert.equal((await fila(sol)).repasos, 1);
    await pon(pubs.map(({ aviso, ...p }) => p)); await vuelta(); assert.equal((await fila(sol)).estado, 'listo');
    const v = await pide(ana, `/a/agencia-ana/c/${sol}`); assert.match(v.t, /estas 5 páginas y estas 30 publicaciones/, 'la que no pasó no se enseña'); assert.match(v.t, /Publicación 30/); assert.doesNotMatch(v.t, /wa\.me/, 'antes de aprobar no hay mensaje');
  });
  await t.test('Aprobar da el mensaje con su liga; el cliente la abre y la agencia lo ve', async () => {
    const ruta = `/a/agencia-ana/c/${sol}`, { mesDelNegocio } = await import('../src/prospectos/recorrido.js'), leer = async () => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [n.id]))[0];
    assert.equal(await mesDelNegocio(await leer()), null, 'antes de aprobar el cliente no ve sus publicaciones');
    await pide(ana, `${ruta}/aprobar`, { x: '1' }); const f = await fila(sol); assert.equal(f.estado, 'aprobado'); assert.ok(f.codigo); assert.ok(await mesDelNegocio(await leer()));
    const v = await pide(ana, ruta); assert.match(v.t, /https:\/\/wa\.me\/526145550003\?text=/); assert.match(v.t, new RegExp(`https://timewins\\.site/p/${n.folio}/${f.codigo}`)); assert.match(v.t, /las publicaciones o la página/);
    await pide(ana, `${ruta}/numero`, { whatsapp: '614 555 0004' }); assert.match((await pide(ana, ruta)).t, /wa\.me\/526145550004/);
    await pide(ana, `${ruta}/enviado`, { x: '1' }); assert.match((await pide(ana, ruta)).t, /Todavía no abre su liga/);
    const { Hono } = await import('hono'), R = await import('../src/prospectos/rutas.js'), tw = new Hono(); tw.all('*', (c) => R.atender(c, new URL(c.req.url).pathname, '', 'timewins.site'));
    const p = await tw.request(`https://timewins.site/p/${n.folio}/${f.codigo}`); assert.equal(p.status, 200); await tw.request(`https://timewins.site/p/${n.folio}/${f.codigo}/abierta`, { method: 'POST', headers: { 'user-agent': 'Mozilla/5.0 (iPhone)' } });
    assert.match((await pide(ana, ruta)).t, /Abrió su liga una vez/); assert.match((await pide(ana, '/a/agencia-ana')).t, /Ya abrió su liga/);
  });
  await t.test('Nada le escribió a nadie, y ningún envío automático lo toma', async () => {
    assert.equal((await q('SELECT count(*)::int AS n FROM prospeccion.envios'))[0].n, 0); assert.equal((await q('SELECT count(*)::int AS n FROM prospeccion.wa_mensajes'))[0].n, 0);
    assert.deepEqual(afuera.filter((u) => !/leadconnector|googleapis/.test(u)), []);
    const S = await import('../src/prospectos/seguimiento.js'), Vt = await import('../src/mes/venta.js'), Ar = await import('../src/prospectos/arranque.js');
    assert.equal((await S.candidatosAbrio()).length, 0); assert.equal((await Vt.tocaPublicaciones({ ahora: new Date(Date.now() + 3 * 864e5) })).length, 0); assert.equal((await Vt.tocaPlanes({ ahora: new Date(Date.now() + 864e5) })).length, 0); assert.equal((await q(Ar.SQL_ETAPAS)).length, 0, 'ni al embudo de ventas');
  });
  await t.test('El máximo por día se respeta y el cambio de WhatsApp de la agencia llega a sus clientes', async () => {
    await pide(general, '/agencias/agencia-ana/guardar', { nombre: 'Agencia Ana', wa: '6145557777', sitio: '', maximo_dia: '1' });
    assert.equal((await q('SELECT agencia FROM prospeccion.negocios WHERE id=$1', [n.id]))[0].agencia.wa, '6145557777');
    const r = await pide(ana, '/a/agencia-ana/nuevo', { entrada: 'Otro negocio', ciudad: 'Chihuahua' }), x = await pide(ana, `${r.a}/datos`, { ...LLENO, nombre: 'Otro negocio', que: 'generar' });
    assert.match(x.t, /el máximo por día/); assert.equal((await fila(claveDe(r))).estado, 'revisar'); assert.equal((await fila(claveDe(r))).datos.whatsapp, '6145550003', 'lo que escribió no se pierde');
  });
  await t.test('Lo que falla tres veces se detiene y lo dice; lo archivado deja de gastar', async () => {
    const m = produccion.mostrar; produccion.mostrar = async () => { throw new Error('se cayó'); }; await q(`UPDATE prospeccion.agencias SET maximo_dia=5`);
    sirven = true; const r = await pide(beto, '/a/otra/nuevo', { entrada: 'Consultorio Luna', ciudad: 'Chihuahua' }), clave = claveDe(r); await q(`UPDATE prospeccion.agencia_clientes SET datos = datos || '{"google":{"photos":[{"name":"a","widthPx":9,"heightPx":9},{"name":"b","widthPx":9,"heightPx":9},{"name":"c","widthPx":9,"heightPx":9}]}}' WHERE clave=$1`, [clave]);
    await pide(beto, `${r.a}/datos`, { ...LLENO, instagram: '', nombre: 'Consultorio Luna', que: 'generar' }); for (let i = 0; i < 7; i++) await vuelta();
    const f = await fila(clave); assert.equal(f.estado, 'detenido'); assert.equal(f.falta, 'error'); assert.match((await pide(beto, r.a)).t, /No pudimos hacer sus páginas/); assert.doesNotMatch((await pide(beto, r.a)).t, /se cayó/);
    produccion.mostrar = m; await pide(beto, `${r.a}/continuar`, { x: '1' }); for (let i = 0; i < 5; i++) await vuelta(); assert.equal((await fila(clave)).paso, 'calendario');
    const folio = (await q('SELECT folio FROM prospeccion.negocios WHERE id=$1', [f.negocio_id]))[0].folio; assert.ok(!(await P.frenadosAgencia()).includes(folio)); await pide(beto, `${r.a}/archivar`, { x: '1' }); assert.ok((await P.frenadosAgencia()).includes(folio));
  });
  await t.test('En ese dominio solo existe esto, y en los demás no existe', async () => {
    const { Hono } = await import('hono'), todo = new Hono(); todo.use('*', A.middlewarePlataforma({ cuentaDe: async () => ana })); todo.all('*', (c) => c.text('websites'));
    const va = async (host, r) => (await todo.request(`https://${host}${r}`, { headers: { host } })).text();
    assert.equal(await va('websites.timewins.ai', '/a/agencia-ana'), 'websites'); assert.equal(await va('timewins.site', '/'), 'websites'); assert.equal(await va(A.HOST(), '/salir'), 'websites'); assert.match(await va(A.HOST(), '/negocios'), /Esta página no existe/); assert.match(await va(A.HOST(), '/a/agencia-ana'), /Clínica Sol/);
  });
});
