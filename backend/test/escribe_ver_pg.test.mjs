// "Escribe ver" de punta a punta con Postgres (PRUEBAS_PG_URL). Los eventos entran por la misma ruta y con la misma forma que los manda n8n;
// YCloud y las capturas son falsos, así que no sale nada. Al final se abren las ligas del mensaje como las abriría el negocio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('El negocio escribe "ver" y le llegan las portadas de sus páginas', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('escribe_ver');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'ver-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: 'https://yc.test', PROSPECCION_WEBHOOK_CLAVE: 'clave', RENDER_URL: 'https://render.test' });
  delete process.env.TELEGRAM_REVISION_TOKEN;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const E = await import('../src/prospectos/escribe_ver.js'), N = await import('../src/prospectos/negocios.js'), A = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), V = await import('../src/mes/venta.js');
  await N.migrarNegocios(); await (await import('../src/prospectos/whatsapp.js')).migrarWhatsapp(); E.ESPERAS.splice(0, 2, 60, 120); Object.assign(E.TURNO, { cada: 10, veces: 4 }); Object.assign(E.TARDE, { cada: 60, veces: 2 });

  // YCloud y el servicio de capturas, de mentira.
  const original = globalThis.fetch, enviados = [], enlaces = [], botones = [], capturas = [], estados = {}; let falla = null, fallaEnlace = null, estadoEnlace = 'delivered', estado = 'delivered', estadoBoton = 'delivered', sinCaptura = false, vivas = true, demora = 0;
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (u, o = {}) => {
    u = String(u?.url || u);
    if (u === 'https://render.test/v1/captura') { const x = JSON.parse(o.body); capturas.push(x.url); if (demora) await new Promise((ok) => setTimeout(ok, demora)); return sinCaptura ? json({}, 500) : json({ url: `https://render.test/files/${capturas.length}.png` }); }
    if (u.startsWith('https://render.test/files/') && o.method === 'HEAD') return new Response(null, { status: vivas ? 200 : 404 });
    if (u.startsWith('https://yc.test/whatsapp/messages/yc-')) { const e = estados[u.split('/').pop()] || estado; return json(typeof e === 'string' ? { status: e } : e); }
    if (u.startsWith('https://yc.test/whatsapp/messages/boton-')) return json({ status: estadoBoton });
    if (u.startsWith('https://yc.test/whatsapp/messages/enlace-')) return json({ status: estados[u.split('/').pop()] || estadoEnlace });
    if (!u.endsWith('/whatsapp/messages/sendDirectly')) throw new Error('sin internet en la prueba');
    // El segundo mensaje, el del calendario, se cuenta aparte.
    if (JSON.parse(o.body).interactive?.type === 'cta_url') {
      if (JSON.parse(o.body).interactive.action.parameters.display_text === E.BOTON_PAGINAS) { botones.push(JSON.parse(o.body)); return json({ id: `boton-${botones.length}` }); }
      if (fallaEnlace) { const f = fallaEnlace; fallaEnlace = null; return f(); }
      enlaces.push({ ...JSON.parse(o.body), despues: enviados.length }); return json({ id: `enlace-${enlaces.length}` });
    }
    if (falla) { const f = falla; falla = null; return f(); }
    enviados.push(JSON.parse(o.body));
    return json({ id: `yc-${enviados.length}` });
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const { Hono } = await import('hono'), app = new Hono(), wrap = (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); };
  const R = await import('../src/prospectos/rutas.js'); for (const x of ['/p/*', '/r/*']) app.all(x, (c) => R.atender(c, c.req.path, '', null));
  R.registerProspectosRoutes(app);
  C.registerCalendarioRoutes(app, wrap);
  let k = 0;
  const llega = async (ev) => { const r = await app.request('/prospectos/v1/whatsapp/entrante', { method: 'POST', headers: { 'content-type': 'application/json', 'x-clave': 'clave' }, body: JSON.stringify(ev) }); assert.equal(r.status, 200); return r.json(); };
  const saluda = (cel, texto = 'Hola', wamid = `s${++k}`) => llega({ id: `evt_${wamid}`, type: 'whatsapp.smb.message.echoes', apiVersion: 'v2', whatsappMessage: { id: `yc_${wamid}`, wamid, from: '+525535753914', to: `+52${cel}`, type: 'text', text: { body: texto }, status: 'sent' } });
  const escribe = (cel, texto = 'Ver', wamid = `e${++k}`, mas = {}) => llega({ id: `evt_${wamid}`, type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc_${wamid}`, wamid, from: `+521${cel}`, to: '+525535753914', type: 'text', text: { body: texto }, ...mas } });
  const avisos = async (id) => (await q('SELECT texto FROM prospeccion.avisos_operadora WHERE negocio_id=$1 ORDER BY id', [id]).catch(() => [])).map((x) => x.texto);
  const hasta = async (f, que) => { for (let i = 0; i < 100; i++) { const x = await f(); if (x) return x; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail(`no pasó: ${que}`); };
  const aviso = (id, re) => hasta(async () => (await avisos(id)).find((x) => re.test(x)), `aviso ${re}`);
  const quieto = () => new Promise((ok) => setTimeout(ok, 300));
  const neg = async (id) => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0];

  const pubs = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `Texto ${i + 1}`, estado: 'lista' }));
  /** Sin nada en `sin`, tiene sus páginas y sus publicaciones aprobadas. */
  const alta = async (folio, nombre, cel, { sin = [], columna = 'celular', paginas = 6, x = {} } = {}) => {
    const ops = JSON.stringify(Array.from({ length: paginas }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` }))), dir = path.join(datos, 'propuestas', `tok-${folio}`);
    await fs.mkdir(dir, { recursive: true });
    for (const l of 'ABCDEF'.slice(0, paginas)) await fs.writeFile(path.join(dir, `${l}.html`), `<!doctype html><html><head></head><body><h1>${nombre} ${l}</h1></body></html>`);
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, ${columna}, estado, token, opciones, propuestas_aprobadas_en) VALUES ($1,$2,'restaurante','Mérida',$3,$4,'construido',$5,$6,$7) RETURNING id`,
      [`g-${folio}`, folio, nombre, cel, `tok-${folio}`, ops, sin.includes('paginas') ? null : new Date()]))[0];
    if (!sin.includes('mes')) {
      const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: nombre, mes: '2027-01', publicaciones: pubs, flotante: true });
      await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, flotante, revisado_en) VALUES ($1,'2027-01','listo',$2,$3,now(),true,$4)`, [id, JSON.stringify(pubs), token, sin.includes('publicaciones') ? null : new Date()]);
    }
    for (const [c, v] of Object.entries(x)) await q(`UPDATE prospeccion.negocios SET ${c}=$2 WHERE id=$1`, [id, v]);
    return id;
  };
  const tarjetas = (m) => m.interactive.action.cards, ligas = (m) => tarjetas(m).map((x) => x.action.parameters.url);

  await t.test('apagado: todo como antes, no se reconoce ni se manda nada, y el guion no cambia', async () => {
    const id = await alta('aaaa11', 'Café Apagado', '9991110001');
    assert.deepEqual(await escribe('9991110001'), { atiende: false }); assert.equal(await E.paraLlamar(id), null);
    await quieto(); assert.equal(enviados.length, 0); assert.equal(capturas.length, 0); assert.ok(!(await neg(id)).wa_carrusel);
  });
  await A.cambiar('ver_carrusel', true);

  await t.test('escribe primero, sin que nadie le haya mandado nada: le llegan sus portadas una sola vez, y al elegir una ve sus 30 publicaciones', async () => {
    const id = await alta('bbbb11', 'Café Luna', '999 222 0002', { columna: 'telefono' }); // el número viene con espacios y en el teléfono de Google
    // Tres mensajes juntos: dos con la palabra y uno repetido por YCloud.
    const r = await Promise.all([escribe('9992220002', 'Ver', 'r1'), escribe('9992220002', 'Ver', 'r1'), escribe('9992220002', 'ver por favor', 'r2')]);
    assert.ok(r.every((x) => x.atiende)); await aviso(id, /ya le salieron sus 6 páginas/); await quieto();
    assert.equal(enviados.length, 1);
    const m = enviados[0]; assert.equal(m.to, '+529992220002'); assert.equal(m.from, '+525535753914'); assert.equal(m.type, 'interactive'); assert.equal(m.template, undefined, 'no usa plantilla');
    assert.match(m.interactive.body.text, /^¡Gracias, equipo de \*Café Luna\*! Estas son las 6 páginas web/);
    assert.equal(tarjetas(m).length, 6); assert.ok(tarjetas(m).every((x) => /^https:\/\/render\.test\/files\//.test(x.header.image.link)));
    assert.equal(new Set(ligas(m)).size, 6);
    // Cada botón abre su página, y la portada que se fotografió existe.
    for (const [i, u] of ligas(m).entries()) { const p = await app.request(new URL(u).pathname, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari' } }); assert.equal(p.status, 200, u); assert.match(await p.text(), new RegExp(`Café Luna ${'ABCDEF'[i]}`)); }
    assert.equal((await app.request(new URL(capturas[0]).pathname)).status, 200);
    // La elige y ve su calendario.
    const e = await app.request('/r/bbbb11/elegir/2', { method: 'POST', headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari', origin: 'https://websites.timewins.ai', host: 'websites.timewins.ai' } }), cal = e.headers.get('location');
    assert.equal(e.status, 303); assert.match(cal, /\/calendario\/[\w-]{22}/); assert.match(await (await app.request(new URL(cal, 'https://x.mx').pathname)).text(), /Texto 30/);
    const f = await N.unNegocio('bbbb11'); assert.equal(N.etapaDe(f, 6).e, 'interesados'); assert.ok(f.mes_pub.enviado_en); assert.equal(f.wa_humano, true); assert.equal(f.wa0.estado, 'enviado');
    // Lo vuelve a escribir: ni otro carrusel ni Ari; le llega a quien lo lleva.
    await escribe('9992220002', 'ver'); await escribe('9992220002', '¿Y cuánto cuesta?'); await aviso(id, /cuánto cuesta/); await quieto(); assert.equal(enviados.length, 1);
    assert.equal((await avisos(id)).filter((x) => /no le llegaron|no le salió el enlace/.test(x)).length, 0);
    // Después de las portadas, un solo mensaje con el botón a SU calendario, en la vista del negocio.
    assert.equal(enlaces.length, 1); const x = enlaces[0]; assert.equal(x.to, m.to); assert.equal(x.from, m.from); assert.equal(x.despues, 1, 'sale después de las portadas');
    assert.equal(x.interactive.body.text, E.TEXTO_PUBLICACIONES); assert.equal(x.interactive.action.parameters.url, V.urlDe(f.mes_pub.calendario)); assert.doesNotMatch(x.interactive.action.parameters.url, /eq=/);
    assert.equal((await q(`SELECT detalle->>'publicaciones' AS p FROM prospeccion.envios WHERE negocio_id=$1`, [id]))[0].p, 'enviado');
    const M = await import('../src/prospectos/carrusel_medicion.js'); assert.ok((await M.filasMedicion()).some((x) => x.folio === 'bbbb11' && x.tarjetas === 6), 'se mide junto con el otro carrusel');
  });

  await t.test('la operadora le manda un hola y él contesta "ver"; con "hola" no sale nada y ella lo sabe', async () => {
    const id = await alta('bbbb12', 'Fonda Pérez', '9992220003'), antes = enviados.length;
    await saluda('9992220003'); assert.deepEqual(await escribe('9992220003', 'Hola, buenas tardes', 'h1'), { atiende: false }, 'sigue por donde siempre'); await aviso(id, /pídele que escriba "ver"/);
    await escribe('9992220003', 'Hola, buenas tardes', 'h1'); await quieto(); assert.equal((await avisos(id)).length, 1, 'repetido por YCloud: un aviso');
    await escribe('9992220003', 'a ver'); await escribe('9992220003', '¿A qué hora abren?'); await quieto(); assert.equal(enviados.length, antes);
    await escribe('9992220003', 'Ver'); await aviso(id, /ya le salieron/); assert.equal(enviados.length, antes + 1);
  });

  await t.test('lo que escriba mientras se toman sus portadas no se pierde ni le contesta nadie más', async () => {
    const id = await alta('bbbb14', 'Mientras Tanto', '9992220005'), antes = enviados.length; demora = 250;
    assert.equal((await escribe('9992220005')).ver, true); await hasta(async () => (await neg(id)).wa_carrusel, 'apartado');
    assert.equal((await escribe('9992220005', 'Gracias, espero')).saliendo, true); assert.equal((await escribe('9992220005', 'Ver')).saliendo, true); demora = 0;
    await aviso(id, /Gracias, espero/); await aviso(id, /ya le salieron/); await quieto(); assert.equal(enviados.length, antes + 1);
  });

  await t.test('las portadas se dejan tomadas al abrir el guion, y se toman otra vez si la página cambia o la imagen ya no abre', async () => {
    const id = await alta('bbbb13', 'Tacos Pepe', '9992220004', { paginas: 4 }); let c = capturas.length;
    assert.deepEqual(await E.paraLlamar(id), { falta: null, ya: false, numero: '55 3575 3914' }); await hasta(async () => (await q('SELECT count(*)::int c FROM prospeccion.portadas_wa WHERE negocio_id=$1', [id]))[0].c === 4, 'portadas guardadas');
    assert.equal(capturas.length, c + 4); await E.paraLlamar(id); await quieto(); assert.equal(capturas.length, c + 4, 'no se repiten');
    await new Promise((ok) => setTimeout(ok, 20)); await fs.writeFile(path.join(datos, 'propuestas', 'tok-bbbb13', 'B.html'), '<h1>cambiada</h1>');
    await E.paraLlamar(id); await quieto(); assert.equal(capturas.length, c + 5, 'solo la que cambió'); c = capturas.length;
    vivas = false; await E.paraLlamar(id); await quieto(); vivas = true; assert.equal(capturas.length, c + 4); c = capturas.length;
    await escribe('9992220004'); await aviso(id, /ya le salieron sus 4 páginas/); assert.equal(capturas.length, c); assert.equal(tarjetas(enviados.at(-1)).length, 4);
    await hasta(async () => (await E.paraLlamar(id))?.ya, 'confirmado: el guion dice que ya le llegaron');
  });

  await t.test('abre primero el enlace a sus publicaciones: las ve por número, pasa a elegir su página y no se las enseñan otra vez', async () => {
    const antes = enlaces.length, id = await alta('mmmm11', 'Café Sol', '9992220012'); await escribe('9992220012'); await hasta(() => enlaces.length === antes + 1, 'enlace');
    const nav = { 'user-agent': 'Mozilla/5.0 (iPhone) Safari', origin: 'https://websites.timewins.ai', host: 'websites.timewins.ai' }, cal = new URL(enlaces.at(-1).interactive.action.parameters.url).pathname;
    const p = await app.request(cal, { headers: nav }), html = await p.text(); assert.equal(p.status, 200); assert.match(html, /Texto 30/); assert.match(html, /Elegir mi página/); assert.doesNotMatch(html, /<b>Vista del equipo|Tu página ✓/);
    assert.equal((await neg(id)).recorrido.primero, undefined, 'abrir la liga sin verla no cuenta');
    const evento = async (x) => assert.equal((await app.request(`${cal}/evento`, { method: 'POST', headers: { ...nav, 'content-type': 'application/json' }, body: JSON.stringify(x) })).status, 200);
    await evento({ tipo: 'abierto' }); assert.equal((await neg(id)).recorrido.primero, undefined, 'solo abrir el enlace, como haría alguien del equipo, no le salta el paso');
    await evento({ tipo: 'dia', dia: 3 });
    assert.equal((await neg(id)).recorrido.primero, 'publicaciones');
    // Elige desde la portada del carrusel, sin pasar por el botón del calendario: sigue su dominio.
    const e = await app.request('/r/mmmm11/elegir/2', { method: 'POST', headers: nav }); assert.equal(e.status, 303); assert.match(e.headers.get('location'), /\/r\/mmmm11\/dominio$/);
    assert.equal((await neg(id)).recorrido.eligio_en !== undefined, true);
  });

  await t.test('el enlace a sus publicaciones: si falla se avisa y el carrusel no se repite; un reinicio lo retoma una vez; sin portadas entregadas, dejando de verse o con la baja, no sale', async () => {
    const antes = enviados.length; let e0 = enlaces.length; const salio = async (id) => (await q(`SELECT detalle->>'publicaciones' AS p FROM prospeccion.envios WHERE negocio_id=$1`, [id]))[0]?.p;
    const a = await alta('kkkk11', 'Enlace Rechazado', '9994440101'); fallaEnlace = () => json({ error: { message: 'mal' } }, 400); await escribe('9994440101'); await aviso(a, /no le salió el enlace a sus publicaciones/); await quieto();
    assert.equal(enviados.length, antes + 1); assert.equal(enlaces.length, e0); assert.equal(await salio(a), 'error'); assert.ok((await neg(a)).wa_carrusel, 'el carrusel sigue contando como mandado');
    const b = await alta('kkkk12', 'Enlace No Entregado', '9994440102'); estadoEnlace = 'failed'; await escribe('9994440102'); await aviso(b, /no le salió el enlace/); estadoEnlace = 'delivered'; e0 = enlaces.length;
    // YCloud lo acepta sin decir su número: no hay con qué seguirlo, y se avisa una sola vez.
    const s = await alta('kkkk15', 'Sin Número', '9994440105'); falla = () => json({}); await escribe('9994440105'); await aviso(s, /no le salió el enlace/); assert.equal(await salio(s), 'error'); assert.equal(enlaces.length, e0);
    // Las portadas no llegaron: no le llega el enlace solo.
    const c = await alta('kkkk13', 'Portadas Fallan', '9994440103'); estado = 'failed'; estadoBoton = 'failed'; await escribe('9994440103'); await aviso(c, /WhatsApp no las entregó/); await quieto(); estado = estadoBoton = 'delivered'; assert.equal(enlaces.length, e0);
    // WhatsApp no confirma las portadas: el enlace sale de todos modos, una vez.
    const d = await alta('kkkk14', 'Sin Confirmar Aún', '9994440104'); estado = 'sent'; await escribe('9994440104'); await hasta(() => enlaces.length === e0 + 1, 'enlace sin confirmar'); await quieto(); estado = 'delivered'; assert.equal(enlaces.length, e0 + 1); e0++;
    // Reinicio entre los dos mensajes.
    const l = [], avisar = async (n, x) => l.push(x.join(' ')), hace = (id, t, mas = '') => q(`UPDATE prospeccion.envios SET detalle=(detalle || jsonb_build_object('publicaciones', null, 'enviado', now() - $2::interval)) ${mas} WHERE negocio_id=$1`, [id, t]);
    await hace(d, '2 minutes'); await Promise.all([E.revisarPublicaciones({ avisar }), E.revisarPublicaciones({ avisar })]); await E.revisarPublicaciones({ avisar }); assert.equal(enlaces.length, e0 + 1, 'una sola vez'); e0++; assert.equal(await salio(d), 'enviado');
    await hace(d, '20 minutes'); assert.equal(await E.revisarPublicaciones({ avisar }), 0, 'ya pasó mucho'); await E.revisarPublicaciones({ avisar }); assert.equal(l.length, 1); assert.match(l[0], /no le salió el enlace/); assert.equal(await salio(d), 'error');
    // Se cortó justo al mandarlo: no se repite, y se avisa una vez que no se sabe.
    await hace(d, '20 minutes', `|| '{"publicaciones":"enviando"}'`); await E.revisarPublicaciones({ avisar }); await E.revisarPublicaciones({ avisar }); assert.equal(l.length, 2); assert.match(l[1], /No se sabe si/);
    fallaEnlace = () => { throw new Error('se acabó el tiempo'); }; await hace(d, '2 minutes'); await E.revisarPublicaciones({ avisar }); assert.equal(l.length, 3); assert.match(l[2], /No se sabe si/);
    // Si se apaga antes de que salga, ya no sale.
    await hace(d, '2 minutes'); await A.cambiar('ver_carrusel', false); await E.revisarPublicaciones({ avisar }); assert.equal(enlaces.length, e0); assert.equal(await salio(d), null); await A.cambiar('ver_carrusel', true);
    // El carrusel que salió antes de que existiera este mensaje no lo recibe.
    await hace(d, '2 minutes', "- 'publicaciones'"); assert.equal(await E.revisarPublicaciones({ avisar }), 0);
    await hace(d, '2 minutes'); await q('UPDATE prospeccion.meses SET revisado_en=NULL, enviado_en=NULL WHERE negocio_id=$1', [d]); l.length = 0; await E.revisarPublicaciones({ avisar }); assert.equal(enlaces.length, e0, 'sin aprobar no hay enlace vacío'); assert.ok(l.some((x) => /no le salió el enlace/.test(x)));
    await q('UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=$1', [d]); await hace(d, '2 minutes'); await q('UPDATE prospeccion.negocios SET baja=true WHERE id=$1', [d]); await E.revisarPublicaciones({ avisar }); assert.equal(enlaces.length, e0, 'con la baja no sale');
  });

  await t.test('sin aprobar o con menos de 4 páginas no recibe nada, y quien lo lleva sabe por qué; aprobado, lo pide otra vez', async () => {
    let n = 0; await quieto(); const antes = enviados.length, enl = enlaces.length;
    for (const [o, re] of [[{ sin: ['paginas'] }, /falta aprobar sus páginas/], [{ sin: ['publicaciones'] }, /falta aprobar sus 30 publicaciones/], [{ sin: ['mes'] }, /van en 0 de 30/], [{ paginas: 3 }, /tiene 3 páginas a la vista/], [{ x: { operadora: 'blanca.banderasrogel95@gmail.com' } }, /TimeWins/]]) {
      const cel = `999333000${++n}`, id = await alta(`cccc1${n}`, `Falta ${n}`, cel, o); assert.match((await E.paraLlamar(id)).falta, re);
      assert.equal((await escribe(cel)).ver, true); assert.match(await aviso(id, /No se le mandaron sus páginas/), re); assert.equal((await neg(id)).wa_carrusel, null);
    }
    await quieto(); assert.equal(enviados.length, antes); assert.equal(enlaces.length, enl);
    const id = (await q(`UPDATE prospeccion.negocios SET propuestas_aprobadas_en=now() WHERE folio='cccc11' RETURNING id`))[0].id;
    await escribe('9993330001'); await aviso(id, /ya le salieron/); assert.equal(enviados.length, antes + 1);
  });

  await t.test('lo que falla se avisa: rechazo, sin respuesta, sin portadas y no entregado', async () => {
    const antes = enviados.length, a = await alta('eeee11', 'Rechazado', '9995550001'), b = await alta('eeee12', 'Sin Respuesta', '9995550002'), c = await alta('eeee13', 'Sin Portada', '9995550003'), d = await alta('eeee14', 'No Entregado', '9995550004');
    falla = () => json({ error: { message: 'mal' } }, 400);
    await escribe('9995550001'); await aviso(a, /no aceptó el mensaje/); await escribe('9995550001'); await aviso(a, /ya le salieron/); assert.equal(enviados.length, antes + 1);
    falla = () => { throw new Error('se acabó el tiempo'); };
    await escribe('9995550002'); await aviso(b, /no se sabe si le llegaron/); await escribe('9995550002'); await quieto(); assert.equal(enviados.length, antes + 1, 'no se repite solo');
    sinCaptura = true; await escribe('9995550003'); await aviso(c, /no se pudieron tomar las portadas/); sinCaptura = false; assert.equal(enviados.length, antes + 1); assert.equal((await neg(c)).wa_carrusel, null);
    estado = estadoBoton = 'failed'; await escribe('9995550004'); await aviso(d, /WhatsApp no las entregó/); estado = estadoBoton = 'delivered'; assert.equal(enviados.length, antes + 3, 'el suyo, dos veces');
  });

  await t.test('se confirma o se avisa: si WhatsApp no dice que llegó, quien está en la llamada pregunta', async () => {
    const id = await alta('eeee15', 'Sin Confirmar', '9995550005'); estado = 'sent'; await escribe('9995550005'); await aviso(id, /todavía no confirma/); estado = 'delivered';
    const d = (await q(`SELECT detalle FROM prospeccion.envios e JOIN prospeccion.negocios n ON n.id=e.negocio_id WHERE n.folio='eeee14'`))[0].detalle; assert.equal(d.entrega, 'failed');
    assert.equal(await E.paraLlamar((await q(`SELECT id FROM prospeccion.negocios WHERE folio='eeee14'`))[0].id), null, 'no llegó: guion de siempre, con la liga a mano');
    // Un reinicio cortó la pregunta: la pasada de cada minuto la retoma y avisa una sola vez.
    assert.equal(await E.paraLlamar(id), null, 'sin confirmar, el guion no dice que ya le llegaron'); const l = [], av = async (n, x) => l.push(x.join(' '));
    await q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('enviado', now() - interval '5 minutes', 'sin_confirmar', null) WHERE negocio_id=$1`, [id]); estado = 'sent'; await E.revisarEntregas({ avisar: av }); await E.revisarEntregas({ avisar: av }); assert.equal(l.length, 1); assert.match(l[0], /todavía no confirma/);
    await q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('enviado', now() - interval '11 minutes') WHERE negocio_id=$1`, [id]); const salieron = enviados.length;
    estado = 'failed'; await E.revisarEntregas({ avisar: av }); await E.revisarEntregas({ avisar: av }); assert.equal(enviados.length, salieron, 'pasados 10 minutos no se repite solo'); assert.equal(l.length, 2); assert.match(l[1], /no las entregó/); estado = 'delivered';
    // El plan B de "no tiene WhatsApp" no toca a quien acaba de escribir por ahí.
    const S = await import('../src/prospectos/sin_whatsapp.js'); await S.migrarSinWhatsapp(); await q(`UPDATE prospeccion.envios SET detalle=detalle - 'entrega', estado='enviado' WHERE negocio_id=$1`, [id]);
    assert.equal((await S.pasadaEntregas({ estado: async () => ({ status: 'failed', errorCode: '131026' }) })).fallidos.length, 0);
  });

  await t.test('WhatsApp no entrega las portadas: salen otra vez solas, una vez; si tampoco, un botón a sus páginas; el calendario va después', async () => {
    const det = async (id) => (await q(`SELECT detalle FROM prospeccion.envios WHERE negocio_id=$1`, [id]))[0].detalle, falla131 = { status: 'failed', errorCode: '131000', errorMessage: 'Something went wrong', whatsappApiError: { code: '131000', error_data: { details: 'media' } } };
    // El 31-dic-2026: YCloud lo aceptó, WhatsApp lo dio por fallido. La segunda llega.
    let e = enviados.length, l = enlaces.length, b = botones.length; estados[`yc-${e + 1}`] = falla131;
    const a = await alta('nnnn11', 'Llega A La Segunda', '9994450001'); await escribe('9994450001'); await aviso(a, /🔁 WhatsApp no le entregó sus páginas/); await hasta(async () => (await det(a)).entrega === 'delivered' && (await det(a)).publicaciones === 'enviado', 'entregado'); await quieto();
    assert.equal(enviados.length, e + 2); assert.deepEqual(enviados[e + 1], enviados[e], 'el mismo mensaje, con sus ligas'); assert.equal(botones.length, b); assert.equal(enlaces.length, l + 1); assert.equal(enlaces.at(-1).despues, e + 2, 'el calendario, después'); assert.equal(enlaces.at(-1).interactive.body.text, E.TEXTO_PUBLICACIONES);
    const d = await det(a); assert.equal(d.reenvio, 'carrusel'); assert.equal(d.codigo_antes, '131000'); assert.match(d.motivo_antes, /Something went wrong.*media/); assert.notEqual(d.codigo, '131000'); assert.ok(!(await avisos(a)).some((x) => /Mándale tú/.test(x))); assert.equal((await E.paraLlamar(a)).ya, true);
    // Falla tarde, cuando el calendario ya salió con su saludo: las portadas salen otra vez y el calendario no se repite.
    e = enviados.length; l = enlaces.length; estados[`yc-${e + 1}`] = 'sent';
    const t = await alta('nnnn12', 'Falla Tarde', '9994450002'); await escribe('9994450002'); await hasta(() => enlaces.length === l + 1, 'calendario'); assert.equal(enlaces.at(-1).interactive.body.text, E.textoPublicacionesSolo({ nombre: 'Falla Tarde' })); assert.equal(enviados.length, e + 1);
    estados[`yc-${e + 1}`] = falla131; await aviso(t, /🔁/); await hasta(async () => (await det(t)).entrega === 'delivered', 'entregado'); await quieto(); assert.equal(enviados.length, e + 2); assert.equal(enlaces.length, l + 1);
    // Las dos fallan: el botón abre la página que las junta. Aunque WhatsApp no abra carruseles (131026), va directo.
    for (const [folio, cel, x, veces] of [['nnnn13', '9994450003', falla131, 2], ['nnnn14', '9994450004', { status: 'failed', errorCode: '131026' }, 1]]) {
      e = enviados.length; l = enlaces.length; b = botones.length; estados[`yc-${e + 1}`] = estados[`yc-${e + 2}`] = x;
      const id = await alta(folio, `Con Botón ${veces}`, cel); await escribe(cel); await aviso(id, /ahora con un botón/); await hasta(async () => (await det(id)).publicaciones === 'enviado', 'calendario'); await quieto();
      assert.equal(enviados.length, e + veces); assert.equal(botones.length, b + 1); assert.equal(enlaces.length, l + 1); delete estados[`yc-${e + 2}`];
      const m = botones.at(-1); assert.equal(m.to, `+52${cel}`); assert.equal(m.interactive.body.text, E.textoPaginas({ nombre: `Con Botón ${veces}` }, 6));
      const liga = new URL(m.interactive.action.parameters.url), p = await app.request(liga.pathname + liga.search, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari' } }); assert.equal(p.status, 200, m.interactive.action.parameters.url); assert.match(await p.text(), /<h1>Te hicimos varias opciones de página web/, 'abre la lista de sus páginas'); assert.doesNotMatch(m.interactive.action.parameters.url, /131\d{3}/);
    }
    // Meta lo frena, ya le mandaron su liga a mano, pidió la baja o se apagó: no se repite.
    e = enviados.length; b = botones.length; estados[`yc-${e + 1}`] = { status: 'failed', errorCode: '131049' }; const f = await alta('nnnn15', 'Frenado', '9994450005'); await escribe('9994450005'); await aviso(f, /Mándale tú su liga/); await quieto(); assert.equal(enviados.length, e + 1);
    const casos = [['nnnn16', (id) => q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto) VALUES ($1,'operadora','https://timewins.site/p/nnnn16')`, [id])], ['nnnn17', (id) => q('UPDATE prospeccion.negocios SET baja=true WHERE id=$1', [id])], ['nnnn18', () => A.cambiar('ver_carrusel', false)]];
    for (const [i, [folio, antes]] of casos.entries()) {
      e = enviados.length; estados[`yc-${e + 1}`] = 'sent'; const id = await alta(folio, `No Repite ${i}`, `999445001${i}`); await escribe(`999445001${i}`); await hasta(async () => (await det(id).catch(() => null))?.ycloud_id, 'salió'); await antes(id);
      estados[`yc-${e + 1}`] = falla131; await hasta(async () => (await det(id)).entrega === 'failed', 'falló'); await quieto(); assert.equal(enviados.length, e + 1, folio);
    }
    await A.cambiar('ver_carrusel', true); assert.equal(botones.length, b);
    // Un reinicio: la pasada de cada minuto la repite una vez; si se cortó justo al repetirla, no se sabe y se avisa una vez.
    e = enviados.length; estados[`yc-${e + 1}`] = 'sent'; const r = await alta('nnnn19', 'Reinicio', '9994450020'); await escribe('9994450020'); await aviso(r, /todavía no confirma/); await quieto(); await quieto(); const dicho = [], avisar = async (n, x) => dicho.push(x.join(' '));
    await q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('enviado', now() - interval '5 minutes') WHERE negocio_id=$1`, [r]); estados[`yc-${e + 1}`] = falla131; await Promise.all([E.revisarEntregas({ avisar }), E.revisarEntregas({ avisar })]); await E.revisarEntregas({ avisar }); assert.equal(enviados.length, e + 2); assert.equal(dicho.length, 1); assert.match(dicho[0], /🔁/); assert.equal((await det(r)).entrega, 'delivered');
    await q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('reenvio', 'enviando', 'reenvio_en', now() - interval '6 minutes') WHERE negocio_id=$1`, [r]); await E.revisarEntregas({ avisar }); await E.revisarEntregas({ avisar }); assert.equal(enviados.length, e + 2); assert.equal(dicho.length, 2); assert.match(dicho[1], /no se sabe si le llegaron/);
    // Se cayó entre anotar la falla y repetirlo: lo retoma la pasada. Si ya pasó el rato, solo avisa, una vez.
    dicho.length = 0; const cae = (id, hace) => q(`UPDATE prospeccion.envios SET detalle=detalle || jsonb_build_object('enviado', now() - $2::interval, 'entrega', 'failed', 'codigo', '131000', 'reenvio', null, 'sin_atender', now() - interval '3 minutes', 'medida', '{"estado":"failed"}'::jsonb, 'no_llego', 'x') WHERE negocio_id=$1`, [id, hace]);
    e = enviados.length; await cae(r, '4 minutes'); await Promise.all([E.revisarEntregas({ avisar }), E.revisarEntregas({ avisar })]); assert.equal(enviados.length, e + 1); assert.equal(dicho.length, 1); assert.match(dicho[0], /🔁/);
    { const x = await det(r); assert.equal(x.medida, null, 'lo que se supo del anterior no se le queda'); assert.equal(x.no_llego, null); }
    await cae(r, '20 minutes'); await E.revisarEntregas({ avisar }); await E.revisarEntregas({ avisar }); assert.equal(enviados.length, e + 1); assert.equal(dicho.length, 2); assert.match(dicho[1], /WhatsApp no las entregó/);
    // Pide la baja mientras se toman las portadas para repetirlo: ya no sale, ni se le dice a la operadora que salió.
    e = enviados.length; estados[`yc-${e + 1}`] = 'sent'; const y = await alta('nnnn21', 'Baja A Medio Reenvío', '9994450022'); await escribe('9994450022'); await hasta(async () => (await det(y).catch(() => null))?.ycloud_id, 'salió'); vivas = false; demora = 400; estados[`yc-${e + 1}`] = falla131;
    await hasta(async () => (await det(y)).reenvio === 'enviando', 'apartado'); await q('UPDATE prospeccion.negocios SET baja=true WHERE id=$1', [y]); await hasta(async () => (await det(y)).reenvio === 'error', 'ya no sale'); vivas = true; demora = 0; await quieto(); assert.equal(enviados.length, e + 1); assert.ok(!(await avisos(y)).some((x) => /🔁|Mándale tú su liga/.test(x)));
    // La segunda tampoco se confirma: quien está en la llamada lo sabe.
    e = enviados.length; estados[`yc-${e + 1}`] = falla131; estados[`yc-${e + 2}`] = 'sent'; const w = await alta('nnnn22', 'Sin Confirmar La Segunda', '9994450023'); await escribe('9994450023'); await aviso(w, /🔁/); await aviso(w, /todavía no confirma/); assert.equal(enviados.length, e + 2);
    // Un reinicio cortó la pregunta por el calendario y falló después: se avisa una vez.
    const ca = async (id, d) => q(`UPDATE prospeccion.envios SET detalle=detalle || $2::jsonb || jsonb_build_object('publicaciones_en', now() - interval '6 minutes') WHERE negocio_id=$1`, [id, JSON.stringify(d)]); dicho.length = 0;
    await ca(w, { publicaciones: 'enviado', publicaciones_id: 'enlace-900' }); estados['enlace-900'] = 'sent'; await E.revisarPublicaciones({ avisar }); assert.equal(dicho.length, 0); estados['enlace-900'] = 'failed'; await E.revisarPublicaciones({ avisar }); await E.revisarPublicaciones({ avisar }); assert.equal(dicho.length, 1); assert.match(dicho[0], /no le salió el enlace/); assert.equal((await det(w)).publicaciones, 'error');
    // El calendario tampoco se entrega a la primera: sale otra vez, una.
    l = enlaces.length; estados[`enlace-${l + 1}`] = 'failed'; const c2 = await alta('nnnn23', 'Calendario Otra Vez', '9994450024'); await escribe('9994450024'); await hasta(() => enlaces.length === l + 2, 'calendario otra vez'); await quieto(); await quieto(); assert.equal(enlaces.length, l + 2); assert.equal((await det(c2)).publicaciones, 'enviado'); assert.ok(!(await avisos(c2)).some((x) => /no le salió/.test(x)));
    // Al repetirlo, YCloud no contesta: no se repite más y se avisa que no se sabe.
    e = enviados.length; estados[`yc-${e + 1}`] = 'sent'; const z = await alta('nnnn20', 'Sin Respuesta Otra Vez', '9994450021'); await escribe('9994450021'); await hasta(async () => (await det(z).catch(() => null))?.ycloud_id, 'salió'); falla = () => { throw new Error('se acabó el tiempo'); }; estados[`yc-${e + 1}`] = falla131; await aviso(z, /no se sabe si le llegaron/); await quieto(); assert.equal(falla, null); assert.equal(enviados.length, e + 1);
  });

  await t.test('un reinicio a media entrega no lo deja atorado', async () => {
    const antes = enviados.length, P = await import('../src/mes/prueba_ver.js'), viejo = (id, mas = '') => q(`UPDATE prospeccion.negocios SET wa_carrusel='[1,2,3,4]', wa_ver=jsonb_build_object('en', now() - interval '10 minutes', 'destino', '52' || celular${mas}) WHERE id=$1`, [id]);
    const a = await alta('iiii11', 'A Medias', '9991230001'), b = await alta('iiii12', 'Quién Sabe', '9991230002'), c = await alta('iiii13', 'Otra Vez', '9991230003');
    await viejo(a); await viejo(b, ", 'enviando', true"); const lineas = [], avisar = async (n, l) => lineas.push(l.join(' '));
    assert.equal(await P.pasadaVer({ avisar }), 2); assert.equal(await P.pasadaVer({ avisar }), 0, 'una sola vez');
    assert.ok(lineas.some((x) => /A Medias.*No le llegó nada/.test(x))); assert.ok(lineas.some((x) => /Quién Sabe.*no se sabe si le llegaron/.test(x)));
    assert.equal((await neg(a)).wa_carrusel, null); assert.ok((await neg(b)).wa_carrusel); assert.equal(await E.paraLlamar(b), null);
    await escribe('9991230001'); await aviso(a, /ya le salieron/); await escribe('9991230002'); await escribe('9991230002', 'No me llegó nada'); await aviso(b, /No me llegó nada/); assert.equal(enviados.length, antes + 1, 'el dudoso no se repite solo, y lo que escriba sí llega');
    await viejo(c); await escribe('9991230003'); await aviso(c, /ya le salieron/); assert.equal(enviados.length, antes + 2, 'sin esperar a la pasada'); assert.equal((await neg(c)).wa_ver, null);
  });

  await t.test('si mientras se toman las portadas le mandan su liga a mano, no le llegan las dos cosas', async () => {
    const id = await alta('iiii14', 'Liga A Mano', '9991230004'), antes = enviados.length; demora = 300; await escribe('9991230004'); await hasta(async () => (await neg(id)).wa_ver, 'apartado');
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado) VALUES ($1,'whatsapp',0,'529991230004','manual')`, [id]); await aviso(id, /el carrusel no salió/); demora = 0;
    assert.equal(enviados.length, antes); assert.equal((await neg(id)).wa_carrusel, null);
  });

  await t.test('si pide la baja mientras salen sus portadas, no le sale nada', async () => {
    const id = await alta('iiii15', 'Pide Baja', '9991230005'), antes = enviados.length; demora = 300; await escribe('9991230005'); await hasta(async () => (await neg(id)).wa_ver, 'apartado');
    assert.equal((await escribe('9991230005', 'BAJA')).baja, true); demora = 0; await aviso(id, /pidió la baja/); await quieto(); await quieto(); assert.equal(enviados.length, antes); const n = await neg(id); assert.equal(n.baja, true); assert.equal(n.wa_ver, null);
  });

  await t.test('a quien no le toca: un cliente, uno del anuncio, dos con el mismo número, un desconocido y quien pidió la baja; al que ya platica sí le sale, una vez', async () => {
    const antes0 = enviados.length;
    const cl = await alta('ffff11', 'Cliente', '9996660001', { x: { pago_estado: 'pagado' } }); assert.equal((await escribe('9996660001')).cliente, true); await aviso(cl, /ya es cliente/); assert.equal(await E.paraLlamar(cl), null);
    // El caso de hoy: la liga se le mandó a mano, saludó y luego escribe "ver".
    const p = await alta('ffff12', 'Ya Platica', '9996660002', { x: { wa_humano: true } });
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado) VALUES ($1,'whatsapp',0,'529996660002','manual')`, [p]); await escribe('9996660002', 'Hola'); await aviso(p, /Hola/); assert.equal((await E.paraLlamar(p)).ya, false);
    assert.equal((await escribe('9996660002')).ver, true); await aviso(p, /ya le salieron/); await escribe('9996660002'); await quieto(); assert.equal(enviados.length, antes0 + 1);
    const antes = enviados.length;
    await alta('ffff13', 'Del Anuncio', '9996660003', { x: { anuncio_en: new Date() } }); assert.equal((await escribe('9996660003')).ver, undefined);
    await alta('ffff14', 'Vio El Anuncio', '9996660004'); assert.equal((await escribe('9996660004', 'Ver', 'an1', { referral: { source_id: '123', source_type: 'ad' } })).ver, undefined);
    const s1 = await alta('ffff15', 'Sucursal Uno', '9996660005'); await alta('ffff16', 'Sucursal Dos', '9996660005'); await escribe('9996660005', 'Hola'); await aviso(s1, /Escribieron: Hola[^]*ahí "ver" no manda nada/); assert.equal((await escribe('9996660005')).varios, true); await aviso(s1, /Escribieron "ver"[^]*ficha de 2 negocios/); assert.equal(await E.paraLlamar(s1), null, 'el guion no le pide "ver"');
    // Una ya las recibió, pidió la baja o es cliente, y la otra está lista: tampoco sale la de la otra.
    for (const [i, x] of [{ wa_carrusel: '[1,2,3,4]' }, { baja: true }, { pago_estado: 'pagado' }].entries()) { const cel = `999888111${i}`, a = await alta(`jjjj1${i}`, `Una ${i}`, cel, { x }), b = await alta(`jjjj2${i}`, `Otra ${i}`, cel, { x: { asignado_a: 'giancarlo@x.mx' } }); await escribe(cel); await aviso(a, /ficha de 2 negocios/); await aviso(b, /ficha de 2 negocios/); await quieto(); assert.equal((await avisos(a)).length + (await avisos(b)).length, 2); }
    assert.deepEqual(await escribe('5550001111'), { atiende: false }); const dicho = []; await E.desconocido({ de: '5550002222', texto: 'Ver' }, { decir: async (x) => dicho.push(x) }); await E.desconocido({ de: '5550002222', texto: 'Ver' }, { decir: async (x) => dicho.push(x) }); await E.desconocido({ de: '5550003333', texto: 'Quiero un anuncio' }, { decir: async (x) => dicho.push(x) });
    assert.equal(dicho.length, 1); assert.match(dicho[0], /5550002222, que no está en la ficha/);
    const j = await alta('ffff17', 'Baja', '9996660007', { x: { baja: true } }); await escribe('9996660007'); await aviso(j, /pidió no recibir mensajes/);
    // Con dos sucursales, aunque solo una esté aprobada.
    const no = await alta('ffff18', 'Norte', '9996660008', { sin: ['paginas'] }); await alta('ffff19', 'Sur', '9996660008'); await escribe('9996660008'); await aviso(no, /ficha de 2 negocios/);
    await quieto(); assert.equal(enviados.length, antes);
  });

  await t.test('a quien ya se le mandó su liga a mano y no ha contestado también le llega, sin borrar aquel envío', async () => {
    const id = await alta('gggg11', 'Ya Enviado', '9997770001');
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,'529997770001','manual','{"texto":"propuestas"}')`, [id]);
    await escribe('9997770001'); await aviso(id, /ya le salieron/); await quieto();
    const e = await q(`SELECT estado, detalle FROM prospeccion.envios WHERE negocio_id=$1`, [id]); assert.equal(e.length, 1); assert.equal(e[0].estado, 'manual'); assert.equal(e[0].detalle.texto, 'propuestas'); assert.equal(e[0].detalle.carrusel, 'ver');
  });

  await t.test('la prueba solo contesta al celular de Sebastián, con su negocio de prueba, y se puede repetir', async () => {
    const { SEBASTIAN } = await import('../src/prospectos/reporte_diario.js'), P = await import('../src/mes/prueba.js'), { prepararPruebaVer } = await import('../src/mes/prueba_ver.js');
    await alta(P.ORIGEN, 'Mare Que Burger', '9998880000');
    await A.cambiar('ver_carrusel', false); assert.equal(await prepararPruebaVer(), null, 'apagada no prepara nada');
    const v = await A.encenderVerPruebaUnaVez(); assert.equal(v.ver_prueba, true); assert.equal(v.ver_carrusel, false, 'el de los negocios no se toca');
    const r = await prepararPruebaVer(); assert.equal(r.falta, null); assert.equal(r.portadas, 6, 'sus portadas quedan listas'); assert.equal(await prepararPruebaVer(), null, 'una sola vez');
    const mio = (await q('SELECT * FROM prospeccion.negocios WHERE asignado_a=$1', [E.CUENTA_PRUEBA]))[0]; assert.equal(mio.celular, SEBASTIAN); assert.equal(mio.prueba, true);
    // Con su mismo número: su otro negocio de prueba y uno de verdad. Y el de prueba de otra operadora.
    const ronda = await alta('prhh11', 'Prueba Ronda', SEBASTIAN, { x: { prueba: true, asignado_a: 'selem387@gmail.com' } }), real = await alta('hhhh13', 'Real Con Su Numero', SEBASTIAN), antes = enviados.length, enl = enlaces.length; let antes2, enl2;
    await alta('prhh12', 'Prueba Yesica', '9998880001', { x: { prueba: true, asignado_a: 'intiviso.lab@gmail.com' } }); await alta('hhhh12', 'Real', '9998880002');
    for (const cel of ['9998880001', '9998880002', '5527069297', '5527069286']) assert.deepEqual(await escribe(cel), { atiende: false });
    await quieto(); assert.equal(enviados.length, antes, 'a nadie más');
    // WhatsApp entrega los celulares de México con 521 o con 52.
    const porRevisar = (await (await import('../src/prospectos/operadora.js')).candidatos(500)).map((n) => n.id);
    assert.ok(porRevisar.includes(real)); assert.ok(!porRevisar.includes(mio.id) && !porRevisar.includes(ronda), 'a la operadora no le sale el de prueba para revisarlo');
    for (let i = 1; i <= 2; i++) { assert.equal((await escribe(SEBASTIAN, 'Ver', `mio${i}`, i === 1 ? {} : { from: `+52${SEBASTIAN}` })).ver, true); await hasta(() => enviados.length === antes + i, 'mensaje de prueba'); await quieto(); }
    assert.deepEqual(enviados.slice(antes).map((m) => m.to), [`+52${SEBASTIAN}`, `+52${SEBASTIAN}`]); assert.deepEqual(enlaces.slice(enl).map((m) => m.to), [`+52${SEBASTIAN}`, `+52${SEBASTIAN}`], 'también el enlace, cada vez');
    assert.match(await (await app.request(new URL(enlaces.at(-1).interactive.action.parameters.url).pathname)).text(), /Elegir mi página/);
    assert.match(enviados.at(-1).interactive.body.text, /\*Prueba Mare Que Burger\*/);
    assert.equal((await app.request(new URL(ligas(enviados.at(-1))[0]).pathname)).status, 200);
    for (const id of [ronda, real]) assert.equal((await neg(id)).wa_carrusel, null); assert.deepEqual(await avisos(mio.id), [], 'a la operadora no le llega nada de la prueba');
    // Escribe "ver" otra vez cuando la anterior falló y se están tomando las portadas para repetirla: manda la nueva, y la vieja ya no saca nada.
    { const e = enviados.length, det = async () => (await q('SELECT detalle FROM prospeccion.envios WHERE negocio_id=$1', [mio.id]))[0].detalle; estados[`yc-${e + 1}`] = 'sent'; await escribe(SEBASTIAN, 'Ver', 'mio3'); await hasta(async () => (await det()).ycloud_id === `yc-${e + 1}`, 'salió la primera');
      vivas = false; demora = 400; estados[`yc-${e + 1}`] = 'failed'; await hasta(async () => (await det()).reenvio === 'enviando', 'repitiendo'); await escribe(SEBASTIAN, 'Ver', 'mio4'); await hasta(async () => (await det()).ycloud_id === `yc-${e + 2}`, 'salió la nueva'); await new Promise((ok) => setTimeout(ok, 900)); vivas = true; demora = 0;
      assert.equal(enviados.length, e + 2, 'dos "ver", dos carruseles'); assert.equal(botones.filter((m) => m.to === `+52${SEBASTIAN}`).length, 0); const d = await det(); assert.equal(d.ycloud_id, `yc-${e + 2}`); assert.equal(d.reenvio, null); assert.equal(d.entrega, 'delivered'); assert.equal((await neg(mio.id)).wa_ver, null); antes2 = enviados.length; enl2 = enlaces.length; }
    await A.cambiar('ver_prueba', false); assert.equal((await A.encenderVerPruebaUnaVez()).ver_prueba, false, 'un reinicio no la vuelve a prender');
    await escribe(SEBASTIAN); await quieto(); assert.equal(enviados.length, antes2, 'apagada no manda nada'); assert.equal(enlaces.length, enl2);
  });
});
