// "Contésteme el hola" de punta a punta con Postgres (PRUEBAS_PG_URL). Los eventos entran por la misma ruta y con la misma forma que los manda
// n8n; YCloud es falso, así que no sale nada. Al final se abre la liga del mensaje como la abriría el negocio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('La operadora saluda, el negocio contesta y le llegan sus publicaciones', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('hola');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'hola-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, YCLOUD_API_KEY: 'k', YCLOUD_API_URL: 'https://yc.test', PROSPECCION_WEBHOOK_CLAVE: 'clave' });
  delete process.env.TELEGRAM_REVISION_TOKEN;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const H = await import('../src/prospectos/hola.js'), N = await import('../src/prospectos/negocios.js'), A = await import('../src/prospectos/automaticos.js'), C = await import('../src/calendario/index.js'), V = await import('../src/mes/venta.js');
  await H.migrarHola();

  // YCloud de mentira.
  const original = globalThis.fetch, enviados = []; let falla = null;
  globalThis.fetch = async (u, o = {}) => {
    u = String(u?.url || u);
    if (!u.endsWith('/whatsapp/messages/sendDirectly')) throw new Error('sin internet en la prueba');
    if (falla) { const f = falla; falla = null; return f(); }
    enviados.push(JSON.parse(o.body));
    return new Response(JSON.stringify({ id: `yc-${enviados.length}` }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const { Hono } = await import('hono'), app = new Hono(), wrap = (h) => async (c) => { const r = await h(c); return r instanceof Response ? r : c.json(r); };
  (await import('../src/prospectos/rutas.js')).registerProspectosRoutes(app);
  C.registerCalendarioRoutes(app, wrap);
  let k = 0;
  const llega = async (ev) => { const r = await app.request('/prospectos/v1/whatsapp/entrante', { method: 'POST', headers: { 'content-type': 'application/json', 'x-clave': 'clave' }, body: JSON.stringify(ev) }); assert.equal(r.status, 200); return r.json(); };
  const saluda = (cel, texto = 'Hola', wamid = `s${++k}`) => llega({ id: `evt_${wamid}`, type: 'whatsapp.smb.message.echoes', apiVersion: 'v2', whatsappMessage: { id: `yc_${wamid}`, wamid, from: '+525535753914', to: `+52${cel}`, type: 'text', text: { body: texto }, status: 'sent' } });
  const contesta = (cel, texto = 'Hola', wamid = `e${++k}`) => llega({ id: `evt_${wamid}`, type: 'whatsapp.inbound_message.received', whatsappInboundMessage: { id: `yc_${wamid}`, wamid, from: `+521${cel}`, to: '+525535753914', type: 'text', text: { body: texto } } });
  const avisos = async (id) => (await q('SELECT texto FROM prospeccion.avisos_operadora WHERE negocio_id=$1 ORDER BY id', [id]).catch(() => [])).map((x) => x.texto);
  const hasta = async (f, que) => { for (let i = 0; i < 100; i++) { const x = await f(); if (x) return x; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail(`no pasó: ${que}`); };
  const aviso = (id, re) => hasta(async () => (await avisos(id)).find((x) => re.test(x)), `aviso ${re}`);
  const quieto = () => new Promise((ok) => setTimeout(ok, 300));
  const hola = async (id) => (await q('SELECT * FROM prospeccion.holas WHERE negocio_id=$1', [id]))[0];
  const neg = async (id) => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0];

  const ops = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })));
  const pubs = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `Texto ${i + 1}`, estado: 'lista' }));
  /** Sin nada en `sin`, tiene las tres aprobaciones. */
  const alta = async (folio, nombre, cel, { sin = [], columna = 'celular', x = {} } = {}) => {
    const { id } = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, ${columna}, estado, token, opciones, propuestas_aprobadas_en) VALUES ($1,$2,'restaurante','Mérida',$3,$4,'construido',$5,$6,$7) RETURNING id`,
      [`g-${folio}`, folio, nombre, cel, `tok-${folio}`, ops, sin.includes('paginas') ? null : new Date()]))[0];
    if (!sin.includes('mes')) {
      const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: nombre, mes: '2027-01', publicaciones: pubs, flotante: true });
      await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, flotante, revisado_en) VALUES ($1,'2027-01','listo',$2,$3,now(),true,$4)`, [id, JSON.stringify(pubs), token, sin.includes('publicaciones') ? null : new Date()]);
    }
    if (!sin.includes('dueno')) await q(`INSERT INTO prospeccion.revision_dueno (negocio_id, estado, decidido_en) VALUES ($1,'aprobado',now())`, [id]);
    for (const [c, v] of Object.entries(x)) await q(`UPDATE prospeccion.negocios SET ${c}=$2 WHERE id=$1`, [id, v]);
    return id;
  };

  await t.test('apagado: todo como antes, no se reconoce ni se manda nada', async () => {
    const id = await alta('aaaa11', 'Café Apagado', '9991110001');
    assert.deepEqual(await saluda('9991110001'), { atiende: false, operador: true });
    assert.deepEqual(await contesta('9991110001'), { atiende: false });
    await quieto(); assert.equal(enviados.length, 0); assert.equal(await hola(id), undefined);
  });
  await A.cambiar('hola_publicaciones', true);

  await t.test('saluda, contesta y le llega su calendario, una sola vez; la liga abre sus 30 publicaciones', async () => {
    const id = await alta('bbbb11', 'Café Luna', '999 222 0002', { columna: 'telefono' }); // el número viene con espacios y en el teléfono de Google
    assert.deepEqual(await saluda('9992220002', 'Hola, buenas tardes', 'h1'), { atiende: true, operador: true, hola: true });
    assert.equal((await saluda('9992220002', 'Hola, buenas tardes', 'h1')).repetido, true, 'YCloud repite avisos');
    await quieto(); assert.equal(enviados.length, 0, 'el hola no manda nada'); assert.deepEqual(await avisos(id), []);
    // Contesta dos mensajes seguidos y uno llega repetido.
    await Promise.all([contesta('9992220002', 'Hola', 'r1'), contesta('9992220002', 'Hola', 'r1'), contesta('9992220002', 'Buenas', 'r2')]);
    await aviso(id, /ya le llegaron sus 30 publicaciones/); await quieto();
    assert.equal(enviados.length, 1);
    const m = enviados[0]; assert.equal(m.to, '+529992220002'); assert.equal(m.from, '+525535753914'); assert.equal(m.type, 'text');
    assert.match(m.text.body, /^¡Gracias por contestar! Estas son las 30 publicaciones gratuitas que hicimos para \*Café Luna\*/);
    const ruta = new URL(m.text.body.match(/https?:\/\/\S+/)[0]).pathname, r = await app.request(ruta), html = await r.text();
    assert.equal(r.status, 200); assert.match(html, /Café Luna/); assert.match(html, /Texto 30/); assert.doesNotMatch(html, /están casi listas/);
    // Queda en Interesados, con sus publicaciones como enviadas, y la conversación es de la operadora.
    const f = await N.unNegocio('bbbb11'); assert.equal(N.etapaDe(f, 6).e, 'interesados'); assert.ok(f.mes_pub.enviado_en); assert.equal(f.wa_humano, true); assert.equal(f.wa0.estado, 'enviado');
    assert.equal((await hola(id)).estado, 'enviado');
    await contesta('9992220002', '¿Y cuánto cuesta?'); await aviso(id, /cuánto cuesta/); await saluda('9992220002'); await contesta('9992220002', 'Hola otra vez'); await aviso(id, /otra vez/);
    await quieto(); assert.equal(enviados.length, 1, 'ni Ari contesta ni se le mandan otra vez');
  });

  await t.test('sin cada una de las aprobaciones no sale nada, y la operadora lo sabe desde que saluda', async () => {
    let n = 0; const antes = enviados.length;
    for (const [sin, re] of [['paginas', /apruebes sus páginas/], ['publicaciones', /apruebes sus 30 publicaciones/], ['dueno', /aprobación de Sebastián/], ['mes', /todavía no tiene publicaciones/]]) {
      const cel = `999333000${++n}`, id = await alta(`cccc1${n}`, `Falta ${sin}`, cel, { sin: [sin] });
      await saluda(cel); assert.match(await aviso(id, /aunque conteste tu hola/), re, sin);
      await contesta(cel, 'Hola, buenas'); assert.match(await aviso(id, /No se le mandaron/), re, sin);
      assert.equal((await hola(id)).estado, 'espera');
    }
    await quieto(); assert.equal(enviados.length, antes);
    // Sebastián lo aprueba después: en cuanto el negocio vuelve a escribir, le llegan.
    const id = (await q(`SELECT id FROM prospeccion.negocios WHERE folio='cccc13'`))[0].id;
    await q(`INSERT INTO prospeccion.revision_dueno (negocio_id, estado) VALUES ($1,'aprobado')`, [id]);
    await contesta('9993330003', '¿Sí me las manda?'); await aviso(id, /ya le llegaron/); assert.equal(enviados.length, antes + 1);
  });

  await t.test('respuesta automática, "no me interesa" y BAJA', async () => {
    const antes = enviados.length, a = await alta('dddd11', 'Automático', '9994440001'), b = await alta('dddd12', 'No Quiere', '9994440002'), c = await alta('dddd13', 'Baja', '9994440003');
    await saluda('9994440001'); await contesta('9994440001', 'Gracias por comunicarte con Automático. ¿Cómo podemos ayudarte?'); await aviso(a, /respuesta automática/);
    assert.equal(enviados.length, antes); await contesta('9994440001', 'Hola'); await aviso(a, /ya le llegaron/); assert.equal(enviados.length, antes + 1, 'cuando ya contesta una persona, sí');
    await saluda('9994440002'); await contesta('9994440002', 'No nos interesa, gracias'); await aviso(b, /No se le mandaron/);
    await saluda('9994440003'); await contesta('9994440003', 'BAJA'); await aviso(c, /pidió la baja/); assert.equal((await neg(c)).baja, true);
    await quieto(); assert.equal(enviados.length, antes + 1); assert.equal((await hola(b)).estado, 'no_quiere');
  });

  await t.test('si YCloud lo rechaza se intenta con su siguiente mensaje; si no contesta, no se repite', async () => {
    const antes = enviados.length, a = await alta('eeee11', 'Rechazado', '9995550001'), b = await alta('eeee12', 'Sin Respuesta', '9995550002');
    falla = () => new Response('{"error":{"message":"mal"}}', { status: 400 });
    await saluda('9995550001'); await contesta('9995550001'); await aviso(a, /no aceptó el mensaje/); assert.equal((await hola(a)).estado, 'espera');
    await contesta('9995550001', '¿Bueno?'); await aviso(a, /ya le llegaron/); assert.equal(enviados.length, antes + 1);
    falla = () => { throw new Error('se acabó el tiempo'); };
    await saluda('9995550002'); await contesta('9995550002'); await aviso(b, /No se sabe si le llegaron/); await contesta('9995550002', '¿Bueno?');
    await quieto(); assert.equal(enviados.length, antes + 1); assert.equal((await hola(b)).estado, 'error');
  });

  await t.test('a quien no le toca: otro mensaje, un cliente, TimeWins, número repetido, desconocido o un hola viejo', async () => {
    const antes = enviados.length;
    await alta('ffff11', 'Otro Mensaje', '9996660001'); assert.deepEqual(await saluda('9996660001', 'Hola, ya quedó su lona'), { atiende: false, operador: true }); assert.deepEqual(await contesta('9996660001', 'Gracias'), { atiende: false });
    await alta('ffff12', 'Cliente', '9996660002', { x: { pago_estado: 'pagado' } }); assert.equal((await saluda('9996660002')).hola, undefined); await contesta('9996660002');
    const tw = await alta('ffff13', 'De Blanca', '9996660003', { x: { operadora: 'blanca.banderasrogel95@gmail.com' } }); await saluda('9996660003'); await aviso(tw, /TimeWins/); await contesta('9996660003');
    const s1 = await alta('ffff14', 'Sucursal Uno', '9996660004'); await alta('ffff15', 'Sucursal Dos', '9996660004'); await saluda('9996660004'); await aviso(s1, /es de 2 negocios/); await contesta('9996660004');
    assert.deepEqual(await saluda('5550001111'), { atiende: false, operador: true }); assert.deepEqual(await contesta('5550001111'), { atiende: false });
    const v = await alta('ffff16', 'Viejo', '9996660006'); await saluda('9996660006'); await q(`UPDATE prospeccion.holas SET hola_en=now() - interval '8 days' WHERE negocio_id=$1`, [v]); assert.deepEqual(await contesta('9996660006'), { atiende: false });
    const mano = await alta('ffff17', 'A Mano', '9996660007'); await saluda('9996660007'); await saluda('9996660007', `Aquí están: ${V.urlDe('abcdefghijklmnopqrstuv')}`); assert.equal((await hola(mano)).estado, 'a_mano'); await contesta('9996660007');
    await quieto(); assert.equal(enviados.length, antes);
    // Con dos sucursales, si solo una está aprobada, es esa.
    const u = await alta('ffff18', 'Norte', '9996660008', { sin: ['dueno'] }), d = await alta('ffff19', 'Sur', '9996660008'); await saluda('9996660008'); await contesta('9996660008'); await aviso(d, /ya le llegaron/);
    assert.match(enviados.at(-1).text.body, /\*Sur\*/); assert.equal(await hola(u), undefined);
  });

  await t.test('a quien ya se le habían mandado sus propuestas también, sin tocar aquel envío', async () => {
    const id = await alta('gggg11', 'Ya Enviado', '9997770001');
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle) VALUES ($1,'whatsapp',0,'529997770001','manual','{"texto":"propuestas","codigo":"bcd2345"}')`, [id]);
    await saluda('9997770001'); assert.equal((await neg(id)).wa_humano, false); await contesta('9997770001'); await aviso(id, /ya le llegaron/);
    const e = (await q(`SELECT estado, detalle FROM prospeccion.envios WHERE negocio_id=$1`, [id])); assert.equal(e.length, 1); assert.equal(e[0].estado, 'manual'); assert.equal(e[0].detalle.texto, 'propuestas'); assert.equal(e[0].detalle.hola, true);
  });

  await t.test('la prueba solo contesta al celular de Sebastián, con su negocio de prueba, y se puede repetir', async () => {
    const { SEBASTIAN } = await import('../src/prospectos/reporte_diario.js'), P = await import('../src/mes/prueba.js'), { prepararPruebaHola } = await import('../src/mes/prueba_hola.js');
    // El que prepara el arranque: copia de Mare Que Burger, con el celular de Sebastián y sus 30 publicaciones.
    await alta(P.ORIGEN, 'Mare Que Burger', '9998880000', { sin: ['dueno'] });
    await fs.mkdir(path.join(datos, 'propuestas', `tok-${P.ORIGEN}`), { recursive: true });
    await A.cambiar('hola_publicaciones', false);
    const r = await prepararPruebaHola(); assert.deepEqual(r.falta, []); const v0 = await A.interruptores({ fresco: true }); assert.equal(v0.hola_prueba, true); assert.equal(v0.hola_publicaciones, false, 'el de los negocios no se toca'); assert.equal(await prepararPruebaHola(), null, 'una sola vez');
    const mio = (await q('SELECT * FROM prospeccion.negocios WHERE asignado_a=$1', [H.CUENTA_PRUEBA]))[0]; assert.equal(mio.celular, SEBASTIAN); assert.equal(mio.prueba, true); assert.equal(mio.token, null);
    const antes = enviados.length;
    // Con su mismo número: el negocio de prueba de la ronda y uno de verdad. Y el de prueba de otra operadora.
    const ronda = await alta('prhh11', 'Prueba Ronda', SEBASTIAN, { x: { prueba: true, asignado_a: 'selem387@gmail.com' } }), real = await alta('hhhh13', 'Real Con Su Numero', SEBASTIAN);
    const otra = await alta('prhh12', 'Prueba Yesica', '9998880001', { x: { prueba: true, asignado_a: 'intiviso.lab@gmail.com' } });
    await A.cambiar('hola_publicaciones', false); await A.cambiar('hola_prueba', false);
    await saluda(SEBASTIAN); await contesta(SEBASTIAN); await quieto(); assert.equal(enviados.length, antes, 'apagada no manda nada');
    await A.cambiar('hola_prueba', true);
    await alta('hhhh12', 'Real', '9998880002');
    for (const cel of ['9998880001', '9998880002']) { assert.equal((await saluda(cel)).hola, undefined); assert.deepEqual(await contesta(cel), { atiende: false }); }
    // Aunque el negocio de esta prueba tuviera otro número, a ese no se le contesta.
    await q('UPDATE prospeccion.negocios SET celular=$2 WHERE id=$1', [mio.id, '9998880003']); await saluda('9998880003'); await contesta('9998880003'); await q('UPDATE prospeccion.negocios SET celular=$2 WHERE id=$1', [mio.id, SEBASTIAN]);
    await quieto(); assert.equal(enviados.length, antes, 'a nadie más');
    for (let i = 1; i <= 2; i++) { assert.equal((await saluda(SEBASTIAN)).hola, true); await contesta(SEBASTIAN); await hasta(() => enviados.length === antes + i, 'mensaje de prueba'); await hasta(async () => (await hola(mio.id)).estado === 'enviado', 'anotado'); await quieto(); }
    assert.deepEqual(enviados.slice(antes).map((m) => m.to), [`+52${SEBASTIAN}`, `+52${SEBASTIAN}`]);
    assert.match(enviados.at(-1).text.body, /30 publicaciones gratuitas que hicimos para \*Prueba Mare Que Burger\*/);
    const v = await app.request(new URL(enviados.at(-1).text.body.match(/https?:\/\/\S+/)[0]).pathname); assert.equal(v.status, 200); assert.match(await v.text(), /Texto 30/);
    for (const id of [ronda, real, otra]) assert.equal(await hola(id), undefined);
    assert.deepEqual(await avisos(mio.id), [], 'a la operadora no le llega nada de la prueba');
  });
});
