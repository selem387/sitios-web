// El reporte de cada mañana, de punta a punta con las rutas y la base reales (PRUEBAS_PG_URL): se le escribe a un negocio, abre su liga como un
// navegador de verdad, entra a sus páginas y a sus publicaciones, contesta, y a la mañana siguiente le llega a Sebastián qué hizo cada uno.
// Ni YCloud ni Telegram se tocan: se imitan, y al final se comprueba que nada salió a internet y que a ningún negocio se le mandó nada.
import test from 'node:test';
import assert from 'node:assert/strict';

const PG = process.env.PRUEBAS_PG_URL, H = 3600e3, DIA = 24 * H;
test('reporte de la mañana: leyó, abrió, páginas, publicaciones y respuesta de cada negocio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('manana');
  const fs = await import('node:fs/promises'), path = await import('node:path'), datos = await fs.mkdtemp(path.join((await import('node:os')).tmpdir(), 'manana-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PROSPECCION_DOMINIOS: 'timewins.site' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p), uno = async (s, p) => (await q(s, p)).rows[0];
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/cuentas/index.js')).migrarCuentas();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora(); await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), R = await import('../src/prospectos/rutas.js'), W = await import('../src/prospectos/whatsapp.js'), A = await import('../src/prospectos/arranque.js'), Q = await import('../src/prospectos/que_vio.js'), M = await import('../src/prospectos/reporte_manana.js'), D = await import('../src/prospectos/reporte_diario.js'), C = await import('../src/calendario/index.js');
  await N.migrarNegocios(); await W.migrarWhatsapp(); await D.migrarReporte(); await (await import('../src/prospectos/telegram_revision.js')).migrar();
  const original = globalThis.fetch, salio = []; globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  let k = 0; const ANA = 'ana@x.mx', cel = (x) => x.celular;
  const alta = async (folio, nombre) => { const c = `99900000${String(++k).padStart(2, '0')}`; return uno(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, telefono, estado, token, opciones, asignado_a, propuestas_aprobadas_en) VALUES ($1,$2,'restaurante','Mérida',$3,$4,$4,'construido',$5,$6,$7,now()) RETURNING *`,
    [`g-${folio}`, folio, nombre, c, `tok-${folio}`, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` }))), ANA]); };
  // Las propuestas existen en disco, como en el sitio.
  const paginas = async (n) => { const d = path.join(datos, 'propuestas', n.token); await fs.mkdir(d, { recursive: true }); for (const l of 'ABCDEF') await fs.writeFile(path.join(d, `${l}.html`), `<!doctype html><html><body><h1>${l}</h1></body></html>`); };
  const publicaciones = async (n) => {
    const pub = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `T${i + 1}` })), cal = await C.guardar({ referencia: `prospecto:${n.folio}:2027-01`, negocio: n.nombre, mes: '2027-01', publicaciones: pub });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en) VALUES ($1,'2027-01','listo',$2,$3,now(),now())`, [n.id, JSON.stringify(pub.map((p) => ({ ...p, estado: 'lista' }))), cal.token]); return cal.token;
  };
  const { Hono } = await import('hono'), app = new Hono();
  let equipo = false; C.registerCalendarioRoutes(app, (f) => async (c) => { const r = await f(c); return r instanceof Response ? r : c.json(r); }, { mira: async () => ({ equipo, operador: equipo }) });
  app.all('*', async (c) => (await R.atender(c, c.req.path.replace(/\/+$/, '') || '/', '', 'timewins.site')) || c.text('No encontrado', 404));
  /** Un navegador: guarda sus cookies y, si la página trae avisos, los manda cuando está a la vista. */
  const navegador = ({ agente = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1', ip = '189.1.1.1', cookies = {} } = {}) => {
    const pide = async (ruta, o = {}) => {
      const r = await app.request(ruta, { ...o, headers: { 'user-agent': agente, 'x-forwarded-for': ip, cookie: Object.entries(cookies).map((x) => x.join('=')).join('; '), ...(o.headers || {}) } });
      for (const s of r.headers.getSetCookie()) { const [a, ...b] = s.split(';')[0].split('='); cookies[a] = b.join('='); } return r;
    };
    return { cookies, pide, abre: async (ruta) => { const r = await pide(ruta), html = await r.text(); for (const [, u] of html.matchAll(/fetch\('([^']+\/abierta)'/g)) assert.equal((await pide(u, { method: 'POST' })).status, 204); return { r, html }; },
      evento: (tk, ev) => pide(`/calendario/${tk}/evento`, { method: 'POST', body: JSON.stringify(ev), headers: { 'content-type': 'application/json' } }) };
  };
  const vio = async (folio) => { const f = await N.unNegocio(folio); return Q.queVio(f, (await Q.hechosDe([f.id])).get(f.id), { orden: await Q.loQueVe(f), desde: await Q.desdeCuando() }); };
  const codigoDe = async (n) => (await uno(`SELECT detalle->>'codigo' AS c FROM prospeccion.envios WHERE negocio_id=$1 AND paso=0`, [n.id])).c;
  const manda = async (n) => { await A.marcarEnviado(await N.unNegocio(n.folio), { quien: 'Ana', correo: ANA, comoEstan: true }); return codigoDe(n); };
  let w = 0;
  const eco = (n, texto, id = `yc${++w}`) => W.entrante({ type: 'whatsapp.smb.message.echoes', whatsappMessage: { id, wamid: `w-${id}`, to: `+521${cel(n)}`, type: 'text', text: { body: texto }, sendTime: new Date().toISOString() } }, { avisar: async () => {} });
  const contesta = (n, texto) => W.entrante({ whatsappInboundMessage: { from: `+521${cel(n)}`, wamid: `in${++w}`, type: 'text', text: { body: texto } } }, { atender: async () => ({ respuestas: [] }), avisar: async () => {}, clasificar: async () => ({ tema: 'pagina' }), segundoPlano: (f) => f() });

  await Q.desdeCuando();
  const a = await alta('aaaa11', 'Café Alfa'), b = await alta('bbbb11', 'Fonda Beta'), c = await alta('cccc11', 'Taquería Gama'), d = await alta('dddd11', 'Bar Delta'); await paginas(a); await paginas(b);
  const tkA = await publicaciones(a), tkB = await publicaciones(b), ca = await manda(a), cb = await manda(b); await manda(c); await manda(d);

  await t.test('recién mandado a mano: no se inventa que lo leyó ni que no', async () => {
    const x = await vio('aaaa11'); assert.deepEqual([x.leyo.v, x.abrio.v, x.paginas.v, x.publicaciones.v, x.dijo.v], ['no_se', 'no', 'no', 'no', 'no_se']); assert.match(x.leyo.t, /no aparece en el WhatsApp de Intiviso/);
    await eco(a, `Hola https://timewins.site/p/aaaa11/${ca}`, 'yc-a'); await eco(b, `Hola https://timewins.site/p/bbbb11/${cb}`, 'yc-b'); await eco(c, `Hola https://timewins.site/p/cccc11/${await codigoDe(c)}`, 'yc-c');
    const e = await uno(`SELECT detalle FROM prospeccion.envios WHERE negocio_id=$1`, [a.id]); assert.equal(e.detalle.eco, 'yc-a'); assert.ok(Date.parse(e.detalle.salio));
    assert.match((await vio('aaaa11')).leyo.t, /se mandó a mano/); assert.equal((await vio('aaaa11')).dijo.t, 'No ha contestado'); assert.match((await vio('dddd11')).leyo.t, /no aparece en el WhatsApp de Intiviso/);
  });
  await t.test('se le pregunta a YCloud por cada mensaje: leído, recibido, desconocido, y una falla no marca nada', async () => {
    const pedidos = [], estado = async (id) => { pedidos.push(id); if (id === 'yc-a') return { status: 'read', readTime: new Date().toISOString() }; if (id === 'yc-b') return { status: 'delivered' }; throw new Error('YCloud mensaje 404: {}'); };
    assert.deepEqual(await Q.pasadaLecturas({ estado }), { preguntados: 3, leidos: 1, recibidos: 1, sin_dato: 1, fallas: 0 }); assert.deepEqual(pedidos.sort(), ['yc-a', 'yc-b', 'yc-c']);
    assert.match((await vio('aaaa11')).leyo.t, /^Sí, el /); assert.match((await vio('bbbb11')).leyo.t, /le llegó, pero WhatsApp no avisa/); assert.match((await vio('cccc11')).leyo.t, /se mandó a mano y WhatsApp no nos pasa/);
    const viejo = await alta('viejo1', 'Hace veinte'); await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, detalle, creado) VALUES ($1,'whatsapp',0,'enviado','{"ycloud_id":"yc-20"}',now() - interval '20 days')`, [viejo.id]); const v20 = []; await Q.pasadaLecturas({ estado: async (id) => { v20.push(id); return { status: 'read' }; } }); assert.ok(v20.includes('yc-20')); assert.match((await vio('viejo1')).leyo.t, /^Sí$/, 'sin hora no se inventa'); await q(`UPDATE prospeccion.envios SET detalle = detalle - 'leido' || '{"recibido":"x"}' WHERE detalle->>'eco' = 'yc-b'`); await q('DELETE FROM prospeccion.envios WHERE negocio_id=$1', [viejo.id]);
    assert.equal((await Q.pasadaLecturas({ estado: async () => ({ status: 'sent' }), limite: 1 })).preguntados, 1, 'los que no tienen con qué preguntarse no ocupan lugar');
    assert.deepEqual([(await Q.pasadaLecturas({ estado: async () => assert.fail('no'), tope: -1 })).quedan], [true], 'se detiene al llegar al tope');
    const otra = []; assert.equal((await Q.pasadaLecturas({ estado: async (id) => { otra.push(id); throw new Error('YCloud mensaje 500: {}'); } })).fallas, 1); assert.deepEqual(otra, ['yc-b'], 'el leído y el desconocido ya no se preguntan'); assert.match((await vio('bbbb11')).leyo.t, /le llegó/);
    assert.equal((await uno(`SELECT detalle->>'entrega' AS e FROM prospeccion.envios WHERE negocio_id=$1`, [a.id])).e, null, 'no toca lo que usa "sin WhatsApp"');
  });
  const tel = navegador();
  await t.test('el negocio entra por su liga y abre páginas: se guarda cuáles, sin repetir', async () => {
    const { html } = await tel.abre(`/p/aaaa11/${ca}`); assert.doesNotMatch(html, /tw_lg/); assert.equal(tel.cookies.tw_lg, `aaaa11.${ca}`);
    assert.equal((await vio('aaaa11')).paginas.t, 'Ninguna completa. A lo mucho, las miniaturas de la lista');
    await tel.abre('/p/aaaa11/3'); await tel.abre('/p/aaaa11/1'); await tel.abre('/p/aaaa11/3'); await tel.abre('/p/aaaa11/2?vista=1');
    assert.equal((await vio('aaaa11')).paginas.t, '2 de 6 (opciones 1 y 3)'); assert.equal((await uno(`SELECT count(*)::int AS c FROM prospeccion.clics WHERE tipo='ver_pagina'`)).c, 2);
    assert.equal((await uno(`SELECT count(*)::int AS c FROM prospeccion.clics WHERE tipo='ver' AND negocio_id=$1`, [a.id])).c, 1, 'ver una página no suma otra visita');
    await navegador({ ip: '200.2.2.2' }).abre(`/p/aaaa11/${ca}/5`); const x = await vio('aaaa11'); assert.equal(x.paginas.n, 3, 'la liga directa a una propuesta (correo) también'); assert.match(x.abrio.t, /^Sí, 2 veces/);
  });
  await t.test('desde una tarjeta del WhatsApp: abre una publicación, pasa a sus páginas y todo queda a su nombre', async () => {
    const e = await alta('eeee11', 'Café Epsilon'); await paginas(e); await publicaciones(e); const ce = await manda(e); await eco(e, `Hola https://timewins.site/p/eeee11/${ce}`, 'yc-e'); const x = navegador({ ip: '201.3.3.3' });
    await x.pide(`/p/eeee11/${ce}/ver/3`); assert.equal((await x.pide(`/p/eeee11/${ce}/ver/3`, { method: 'POST' })).status, 204); assert.equal((await vio('eeee11')).publicaciones.t, '1 de 30');
    const r = await x.pide('/r/eeee11/primero', { method: 'POST', body: 'que=pagina', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), a = r.headers.get('location'); assert.match(a, /\/p\/eeee11/); await x.abre(a); await x.abre('/p/eeee11/2');
    const y = await vio('eeee11'); assert.equal(y.paginas.t, '1 de 6 (opción 2)'); assert.match(y.abrio.t, /^Sí, /); assert.deepEqual(y.hizo, ['Quiso ver primero su sitio web']);
    const eq = navegador({ cookies: { tw_eq: '1' } }); await eq.pide(`/p/eeee11/${ce}/ver/4`); await eq.pide(`/p/eeee11/${ce}/ver/4`, { method: 'POST' }); assert.equal(eq.cookies.tw_lg, undefined); assert.equal((await vio('eeee11')).publicaciones.t, '1 de 30');
    assert.equal((await x.pide(`/p/eeee11/${ce}/sin-redes`, { method: 'POST' })).status, 303); const z = await vio('eeee11'); assert.equal(z.sinRedes, true); assert.equal(z.dijo.v, 'no'); assert.equal((await uno(`SELECT baja FROM prospeccion.negocios WHERE folio='eeee11'`)).baja, false);
    await q(`DELETE FROM prospeccion.envios WHERE negocio_id=$1`, [e.id]); await q(`DELETE FROM prospeccion.clics WHERE negocio_id=$1`, [e.id]);
  });
  await t.test('no cuentan: el equipo, los robots, quien llega sin la liga del mensaje, ni un código o número que no es', async () => {
    const antes = (await uno(`SELECT count(*)::int AS c FROM prospeccion.clics WHERE tipo='ver_pagina'`)).c;
    const eq = navegador({ cookies: { tw_eq: '1' } }); await eq.abre(`/p/bbbb11/${cb}`); assert.equal(eq.cookies.tw_lg, undefined); await eq.abre(`/p/bbbb11/${cb}/2`); await eq.abre('/p/bbbb11/2');
    await navegador({ agente: 'WhatsApp/2.24.25.78 A' }).abre(`/p/bbbb11/${cb}/2`); await navegador().abre('/p/bbbb11/2'); await tel.abre('/p/bbbb11/2'); await navegador({ cookies: { tw_lg: `bbbb11.${cb}` } }).abre('/p/bbbb11/2?eq=1');
    const pone = (u) => navegador().pide(u, { method: 'POST' }); await pone(`/p/bbbb11/${ca}/2/abierta`); await pone(`/p/bbbb11/${cb}/9/abierta`); await navegador({ cookies: { tw_lg: 'bbbb11.bbbbbbb' } }).abre('/p/bbbb11/2');
    await q(`INSERT INTO prospeccion.ligas (codigo, negocio_id, canal) VALUES ('bbbbbbz',$1,'prueba')`, [b.id]); await navegador().abre('/p/bbbb11/bbbbbbz/2');
    assert.equal((await uno(`SELECT count(*)::int AS c FROM prospeccion.clics WHERE tipo='ver_pagina'`)).c, antes); assert.equal((await vio('bbbb11')).abrio.v, 'no');
  });
  await t.test('sus publicaciones: cuántas abrió; las del equipo no', async () => {
    equipo = true; await navegador().evento(tkA, { tipo: 'abierto' }); await navegador().evento(tkA, { tipo: 'dia', dia: 9 }); equipo = false; assert.equal((await vio('aaaa11')).publicaciones.t, 'Ninguna de sus 30');
    await tel.evento(tkA, { tipo: 'abierto' }); for (const dia of [1, 2, 2, 7]) await tel.evento(tkA, { tipo: 'dia', dia }); assert.equal((await vio('aaaa11')).publicaciones.t, '3 de 30');
    await navegador().evento(tkB, { tipo: 'abierto' }); await navegador().evento(tkB, { tipo: 'dia', dia: 1 }); assert.equal((await vio('bbbb11')).publicaciones.v, 'no_se', 'no entró por su liga: pudo ser cualquiera');
  });
  await t.test('en la ficha de Por llamar salen los mismos renglones', async () => {
    const l = await N.leerNegocios({ ahora: new Date(Date.now() + 49 * H), cuenta: { email: ANA, operador: 'asignado' }, chat: async () => [] }), x = l.find((y) => y.f === 'aaaa11'); assert.equal(x.e, 'llamar');
    assert.deepEqual(x.vio, Q.renglones(await vio('aaaa11'))); assert.equal(Object.fromEntries(x.vio)['Páginas que abrió'], '3 de 6 (opciones 1, 3 y 5).');
    assert.equal((await N.leerNegocios({ chat: async () => [] })).find((y) => y.f === 'aaaa11').vio, undefined, 'antes de las 48 horas no');
  });
  await contesta(c, 'BAJA'); await contesta(b, 'Hola, ¿cuánto cuesta?');
  const cha = 777, mandados = [], enviar = async (chat, texto) => { mandados.push([Number(chat), texto]); }, preguntar = async () => { throw new Error('YCloud caído'); }, pausa = 0, manana = new Date(`${D.fechaLocal(new Date(Date.now() + DIA))}T13:00:00Z`);
  await t.test('sin su Telegram ligado espera; ligado le llega una vez al día, y solo a él', async () => {
    assert.deepEqual(await M.reporteDeLaManana({ ahora: manana, enviar, preguntar, pausa }), { espera: 'sin chat' });
    await D.ligar(cha, D.SEBASTIAN, 'Sebastián'); await D.ligar(888, '5544422461', 'Yesica'); await D.ligar(999, '5513304596', 'Giancarlo');
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, prueba) VALUES ('gp','prueb1','restaurante','M','De Prueba','9990009999','construido','tp','[{}]',true)`); await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, detalle) SELECT id,'whatsapp',0,'manual','{}' FROM prospeccion.negocios WHERE folio='prueb1'`);
    await assert.rejects(M.reporteDeLaManana({ ahora: manana, enviar: async () => { throw Object.assign(new Error('Telegram caído'), { respondio: true }); }, preguntar, pausa })); assert.equal(mandados.length, 0);
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, agencia) VALUES ('ga','agenc1','restaurante','M','De Agencia','9990009998','construido','ta','[{}]','{"id":1,"nombre":"Otra"}')`); await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, detalle) SELECT id,'whatsapp',0,'manual','{}' FROM prospeccion.negocios WHERE folio='agenc1'`);
    const r = await M.reporteDeLaManana({ ahora: manana, enviar, preguntar, pausa }); assert.deepEqual([r.negocios, r.mensajes], [4, 1], 'lo que falló se vuelve a intentar'); assert.ok((await M.reporteDeLaManana({ ahora: manana, enviar, preguntar, pausa })).ya); assert.deepEqual(mandados.map((x) => x[0]), [cha]);
    const s = mandados[0][1]; if (process.env.FOTOS) await fs.writeFile(`${process.env.FOTOS}/reporte.txt`, s);
    assert.match(s, /4 negocios con el mensaje enviado\nLo leyeron: 3, y de 1 no se sabe\nAbrieron la liga: 1\nAbrieron alguna página: 1\nVieron publicaciones: 1, y de 1 no se sabe\nContestaron: 2, y de 1 no se sabe\nDijeron que no: 1 \(Taquería Gama\)/);
    assert.match(s, /Taquería Gama[^]*?Respuesta: Pidió que no le escribamos más: «BAJA»/); assert.match(s, /Ya hicieron algo \(3\)[^]*Café Alfa[^]*Páginas que abrió: 3 de 6[^]*Todavía no hacen nada \(1\)\n\nBar Delta/); assert.doesNotMatch(s, /De Prueba|De Agencia|https?:/);
  });
  await t.test('al otro día solo es novedad lo nuevo; pasados 30 días salen únicamente si hicieron algo', async () => {
    const en = (dias) => new Date(+manana + dias * DIA); await M.reporteDeLaManana({ ahora: en(1), enviar, preguntar, pausa }); assert.match(mandados.at(-1)[1], /Ninguno hizo algo nuevo/);
    await M.reporteDeLaManana({ ahora: en(40), enviar, preguntar, pausa }); assert.match(mandados.at(-1)[1], /no se le mandó el mensaje a ningún negocio/);
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo, creado) VALUES ($1,'ver',$2,$3)`, [d.id, await codigoDe(d), new Date(+en(41) - H)]); await M.reporteDeLaManana({ ahora: en(41), enviar, preguntar, pausa }); assert.match(mandados.at(-1)[1], /1 negocio con el mensaje enviado[^]*Bar Delta/);
  });
  await t.test('si no se sabe si llegó (se cortó esperando a Telegram), no se repite: ni en ese momento ni a la hora siguiente', async () => {
    const dia = new Date(+manana + 50 * DIA); let c = 0; const lento = async () => { c++; throw new DOMException('se acabó el tiempo', 'TimeoutError'); };
    await assert.rejects(M.reporteDeLaManana({ ahora: dia, enviar: lento, preguntar, pausa }), /salieron 0 de 1/); for (let h = 1; h < 5; h++) assert.ok((await M.reporteDeLaManana({ ahora: new Date(+dia + h * H), enviar: lento, preguntar, pausa })).ya); assert.equal(c, 1);
    const d2 = new Date(+manana + 51 * DIA); c = 0; await assert.rejects(M.reporteDeLaManana({ ahora: d2, enviar: async () => { c++; throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }); }, preguntar, pausa })); assert.equal(c, 3); assert.equal((await M.reporteDeLaManana({ ahora: new Date(+d2 + H), enviar, preguntar, pausa })).mensajes, 1);
  });
  await t.test('si Telegram se corta a la mitad no se repite lo que ya salió, queda en el registro y no se da por completo', async () => {
    const dia = new Date(+manana + 60 * DIA), n = 90; await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo, creado) SELECT $1,'ver',$2,$3::timestamptz`, [a.id, ca, new Date(+dia - H)]);
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) SELECT 'z'||i,'zz'||i||'zz','restaurante','M','Negocio Largo '||i,'999100'||(1000+i),'construido','tz'||i,'[{"letra":"A"}]' FROM generate_series(1,$1::int) i`, [n]);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, detalle, creado) SELECT id,'whatsapp',0,'enviado','{}',$1::timestamptz FROM prospeccion.negocios WHERE folio LIKE 'zz%'`, [new Date(+dia - 5 * DIA)]); await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo, creado) SELECT id,'ver','bcdfghj',$1::timestamptz FROM prospeccion.negocios WHERE folio LIKE 'zz%'`, [new Date(+dia - H)]);
    let c = 0; const corta = async () => { if (++c > 1) throw Object.assign(new Error('Telegram caído'), { respondio: true }); }; await assert.rejects(M.reporteDeLaManana({ ahora: dia, enviar: corta, preguntar, pausa }), /salieron 1 de \d+ mensajes/); assert.equal(c, 4, 'dos intentos más antes de rendirse');
    const dichos = [], err = console.error; console.error = (...x) => dichos.push(x.join(' ')); const otra = await M.reporteDeLaManana({ ahora: dia, enviar, preguntar, pausa }).finally(() => { console.error = err; }); assert.ok(otra.ya); assert.match(dichos.join(), /se cortó a la mitad/);
  });
  assert.deepEqual(salio, [], 'nada salió a internet: ni mensajes a negocios ni a operadores');
});
