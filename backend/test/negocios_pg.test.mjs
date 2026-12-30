// Página "Negocios" de punta a punta con Postgres real (PRUEBAS_PG_URL; en CI hay uno): la recorre como la usa el equipo,
// de Por revisar a Interesados, y comprueba que el servidor no le manda nada a nadie. Imports dinámicos: la base se lee al importar.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const PG = process.env.PRUEBAS_PG_URL;
test('Negocios: revisar, aprobar, enviar, dar seguimiento e interesados', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('negocios');
  process.env.DATABASE_URL = base.url;
  process.env.PROSPECCION_DATABASE_URL = base.url;
  process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  // Como la crea el buscador de negocios: lo demás lo agregan las migraciones de este repo.
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  await edb.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js');
  const E = await import('../src/prospectos/editor.js');
  await N.migrarNegocios();
  // Nada sale a internet: si algo intenta mandar un mensaje, la prueba lo ve.
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); });

  const ops = (k) => JSON.stringify(Array.from({ length: k }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}`, url: `https://x.example/${i}` })));
  const alta = async (folio, nombre, k, x = {}) => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) VALUES ($1,$2,'restaurante','Mérida',$3,$4,'construido',$5,$6)`, [`g-${folio}`, folio, nombre, x.celular === undefined ? '9991234567' : x.celular, `tok-${folio}`, ops(k)]);
    const { id } = (await q(`SELECT id FROM prospeccion.negocios WHERE folio=$1`, [folio])).rows[0];
    if (x.dias) await q(`INSERT INTO prospeccion.revision_auto (negocio_id, token, veredicto, creado) VALUES ($1,$2,'aprobada', now() - ($3::int * interval '1 day'))`, [id, `tok-${folio}`, x.dias]);
    return id;
  };
  const idA = await alta('aaaa11', 'Café Tres Relojes', 6, { dias: 5 });
  await alta('bbbb11', 'Fonda Corta', 3, { dias: 1 });
  await alta('cccc11', 'Sin Fecha', 6);
  await alta('dddd11', 'Vacío', 4); await q(`UPDATE prospeccion.negocios SET ocultas='[1,2,3,4]' WHERE folio='dddd11'`);
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre) VALUES ('g-x','eeee11','restaurante','Mérida','Sin propuestas')`);
  // Alguien del equipo tocó "Me gusta esta" antes de escribirle: no es un interesado.
  await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, opcion) VALUES ($1,'elige',2),($1,'ver',null)`, [idA]);

  const { Hono } = await import('hono');
  const app = new Hono();
  let cuenta = { email: 'equipo@intiviso.com', operador: 'general', ids: [], id: 'x' };
  const operador = async (c) => (cuenta ? { cuenta } : { res: c.redirect('https://entrar.example', 302) });
  N.registrarNegocios(app, operador);
  E.registrarEditor(app, operador);
  const o = { host: 'websites.timewins.ai', origin: 'https://websites.timewins.ai' };
  const lista = async () => (await (await app.request('/negocios/datos', { headers: o })).json()).items;
  const uno = async (f) => (await lista()).find((x) => x.f === f);
  const post = (ruta, headers = o, body) => app.request(ruta, { method: 'POST', headers, body });

  await t.test('cada negocio en su solapa, con su atraso real', async () => {
    const l = await lista();
    assert.equal(l.length, 4, 'los que no tienen propuestas no salen');
    const a = l.find((x) => x.f === 'aaaa11');
    assert.deepEqual([a.e, a.s, a.tarde], ['revisar', '6 sitios', 'Atrasado: 5 días sin revisar, el límite es 2']);
    assert.equal(l[0].f, 'aaaa11', 'lo atrasado va primero');
    assert.deepEqual([(await uno('bbbb11')).s, (await uno('bbbb11')).tarde], ['3 sitios, falta 1 para el mínimo', null]);
    assert.equal((await uno('cccc11')).tarde, null, 'sin fecha real no se inventa el atraso');
    assert.deepEqual([(await uno('dddd11')).e, (await uno('dddd11')).fase], ['preparacion', 'nada']);
    assert.ok(!JSON.stringify(l).includes('tok-'), 'los tokens no salen a la página');
  });
  await t.test('sin sesión no se ve; desde otro sitio no se puede hacer nada', async () => {
    const c = cuenta; cuenta = null;
    for (const r of ['/negocios', '/negocios/datos', '/negocios/mini/aaaa11/1']) assert.equal((await app.request(r)).status, 302, r);
    assert.equal((await post('/negocios/aaaa11/aprobar')).status, 302);
    cuenta = c;
    for (const a of ['aprobar', 'enviar', 'generar', 'editar']) assert.equal((await post(`/negocios/aaaa11/${a}`, { ...o, origin: 'https://malo.example' })).status, 403, a);
    assert.equal((await post('/negocios/aaaa11/constructor')).status, 404);
    assert.equal((await uno('aaaa11')).e, 'revisar');
  });
  await t.test('sin aprobar no se envía, y con menos de 4 no se aprueba', async () => {
    const r = await post('/negocios/aaaa11/enviar');
    assert.equal(r.status, 409); assert.match(await r.text(), /Primero hay que aprobar sus propuestas/);
    assert.match((await (await post('/negocios/bbbb11/aprobar')).json()).motivo, /3 propuestas a la vista.*por lo menos 4/);
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.envios`)).rows[0].c, 0);
  });
  await t.test('en el editor: quitar una, volver a mostrarla y nunca quedarse sin ninguna', async () => {
    assert.equal((await (await post('/editor/aaaa11/2/quitar')).json()).ok, true);
    assert.equal((await uno('aaaa11')).s, '5 sitios');
    assert.equal((await (await post('/editor/aaaa11/2/mostrar')).json()).ok, true);
    assert.equal((await uno('aaaa11')).s, '6 sitios');
    for (const i of [1, 2]) assert.equal((await (await post(`/editor/bbbb11/${i}/quitar`)).json()).ok, true);
    assert.equal((await (await post('/editor/bbbb11/3/quitar')).json()).ok, false);
    assert.equal((await uno('bbbb11')).e, 'revisar');
  });
  await t.test('"Aprobar propuestas" pasa a Por enviar sin mandar nada ni aprobar el envío', async () => {
    assert.equal((await (await post('/negocios/aaaa11/aprobar')).json()).ok, true);
    const a = await uno('aaaa11');
    assert.equal(a.e, 'listos'); assert.equal(a.s, '6 propuestas aprobadas'); assert.equal(a.props.length, 6, 'el negocio las ve todas');
    assert.match(a.texto, /timewins\.site\/p\/aaaa11/);
    const n = (await q(`SELECT aprobado_en, propuestas_aprobadas_en, propuestas_aprobadas_por FROM prospeccion.negocios WHERE folio='aaaa11'`)).rows[0];
    assert.equal(n.aprobado_en, null, 'aprobado_en dispara el correo al negocio: no se toca');
    assert.ok(n.propuestas_aprobadas_en); assert.equal(n.propuestas_aprobadas_por, 'equipo@intiviso.com');
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.envios`)).rows[0].c, 0);
    assert.equal((await (await post('/negocios/aaaa11/quitar-aprobacion')).json()).ok, true);
    assert.equal((await uno('aaaa11')).e, 'revisar');
    await post('/negocios/aaaa11/aprobar');
    // Si después le quitan propuestas y quedan menos de 4, regresa a Por revisar.
    for (const i of [1, 2, 3]) await post(`/editor/aaaa11/${i}/quitar`);
    assert.equal((await uno('aaaa11')).e, 'revisar');
    for (const i of [1, 2, 3]) await post(`/editor/aaaa11/${i}/mostrar`);
    assert.equal((await uno('aaaa11')).e, 'listos');
  });
  await t.test('"Enviar Propuestas" abre WhatsApp con el texto y lo pasa a Enviados; se puede deshacer', async () => {
    const a = await uno('aaaa11'), r = await post('/negocios/aaaa11/enviar');
    assert.equal(r.status, 303);
    const l = new URL(r.headers.get('location'));
    assert.equal(l.hostname, 'wa.me'); assert.equal(l.pathname, '/529991234567'); 
    const texto = l.searchParams.get('text'), codigo = texto.match(/\/p\/aaaa11\/([a-z0-9]{7})\n/)?.[1];
    assert.ok(codigo, 'la liga que sale lleva su código');
    assert.equal(texto.replace(`/${codigo}`, ''), a.texto, 'lo demás es lo mismo que se vio, y ahí la liga va sin código');
    assert.deepEqual((await q(`SELECT canal, paso, estado FROM prospeccion.envios`)).rows, [{ canal: 'whatsapp', paso: 0, estado: 'manual' }], 'a mano: la fila automática no lo toma');
    assert.deepEqual([(await uno('aaaa11')).e, (await uno('aaaa11')).mano], ['enviados', 1]);
    assert.equal((await post('/negocios/aaaa11/enviar')).status, 409, 'dos veces no');
    assert.equal((await (await post('/negocios/aaaa11/deshacer')).json()).ok, true);
    assert.equal((await uno('aaaa11')).e, 'listos');
    await post('/negocios/aaaa11/enviar');
  });
  await t.test('Enviados: abrió la liga, atraso, seguimiento y contestó', async () => {
    await q(`UPDATE prospeccion.envios SET creado = now() - interval '6 days'`);
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo) VALUES ($1,'ver')`, [idA]);
    await q(`UPDATE prospeccion.clics SET creado = now() - interval '9 days' WHERE id <= 2`);
    assert.equal((await uno('aaaa11')).s, 'No ha abierto la liga', 'una visita a la liga sin código no es del negocio');
    const suya = (await q(`SELECT detalle->>'codigo' c FROM prospeccion.envios WHERE negocio_id=$1`, [idA])).rows[0].c;
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo, creado) VALUES ($1,'ver',$2, now() - interval '1 day')`, [idA, suya]);
    let a = await uno('aaaa11');
    assert.deepEqual([a.e, a.s, a.tarde], ['llamar', a.s, 'Atrasado: 6 días sin respuesta, el límite es 3'], 'a las 48 horas pasó a Por llamar'); assert.match(a.s, /^Abrió su liga el \d+ de [a-z]+, \d+:\d\d [ap]\.m\.$/);
    const r = await post('/negocios/aaaa11/seguir');
    assert.equal(r.status, 303); assert.match(new URL(r.headers.get('location')).searchParams.get('text'), /¿Pudieron ver las propuestas[^]*\/p\/aaaa11\/[a-z0-9]{7}$/);
    assert.ok(!r.headers.get('location').includes(suya), 'el seguimiento lleva otra liga');
    a = await uno('aaaa11'); assert.deepEqual([a.e, a.tarde], ['llamar', null], 'el seguimiento reinicia la cuenta del atraso, no lo saca de Por llamar');
    await q(`INSERT INTO prospeccion.wa_mensajes (negocio_id, de, texto) VALUES ($1,'prospecto','Nos gustó la 2')`, [idA]);
    a = await uno('aaaa11'); assert.deepEqual([a.e, a.m], ['interesados', 'Nos gustó la 2']);
    const f = new URLSearchParams({ texto: 'Qué gusto, ¿seguimos con la 2?' });
    const w = await post('/negocios/aaaa11/responder', { ...o, 'content-type': 'application/x-www-form-urlencoded' }, f.toString());
    assert.equal(new URL(w.headers.get('location')).searchParams.get('text'), 'Qué gusto, ¿seguimos con la 2?');
    await q(`UPDATE prospeccion.negocios SET pago_estado='pagado', suscripcion_estado='activa', dominio_elegido='tresrelojes.example', frecuencia='tres' WHERE id=$1`, [idA]);
    a = await uno('aaaa11'); assert.deepEqual([a.e, a.dom, a.plan], ['clientes', 'tresrelojes.example', '3 publicaciones por semana']);
  });
  await t.test('sin WhatsApp: se le escribió por correo y sale en Enviados', async () => {
    const id = await alta('ffff11', 'Café Sin Whats', 4);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado) VALUES ($1,'whatsapp',0,'sin_whatsapp'),($1,'correo',0,'enviado')`, [id]);
    const x = await uno('ffff11');
    assert.deepEqual([x.e, x.sinWa, x.s], ['enviados', 1, 'No tiene WhatsApp: se le escribió por correo']);
    assert.match(x.texto, /\/p\/ffff11\/[a-z0-9]{7}$/, 'este se copia y se pega: ya lleva su liga con código'); assert.equal((await uno('ffff11')).texto, x.texto, 'y es siempre la misma');
  });
  // 23-dic-2026, Yesica con Biggy Burguer: "mandé el WhatsApp pero no tiene, y no me dio opción de mandarlo por otro lado".
  await t.test('su número no tiene WhatsApp: se copia, se manda por otro lado, se anota y se puede deshacer', async () => {
    const id = await alta('gggg11', 'Burguer Sin Whats', 4);
    const j = async (a) => (await post(`/negocios/gggg11/${a}`)).json();
    const filas = async () => (await q(`SELECT canal, estado, destino FROM prospeccion.envios WHERE negocio_id=$1 AND paso=0 ORDER BY canal`, [id])).rows;
    assert.match((await j('otro-medio')).motivo, /Primero hay que aprobar/);
    assert.match((await j('por-instagram')).motivo, /Primero hay que aprobar/);
    await q(`UPDATE prospeccion.negocios SET correo='hola@burguer.example', redes_datos='{"ligas":{"facebook":"https://www.facebook.com/burguersinwhats"}}' WHERE id=$1`, [id]);
    await post('/negocios/gggg11/aprobar');
    assert.equal((await post('/negocios/gggg11/enviar')).status, 303, 'abre WhatsApp y queda en Enviados');
    assert.deepEqual([(await uno('gggg11')).e, (await uno('gggg11')).mano], ['enviados', 1]);
    const o = await j('otro-medio');
    assert.equal(o.ok, true); assert.match(o.texto, /\/p\/gggg11\/[a-z0-9]{7}\n/, 'lleva su liga con código'); assert.ok(!o.texto.includes('*'), 'sin los asteriscos de WhatsApp');
    assert.deepEqual(o.por.map(([k, , l]) => [k, l.slice(0, 35)]), [['messenger', 'https://m.me/burguersinwhats'], ['correo', 'mailto:hola@burguer.example?subject']]);
    assert.equal((await j('otro-medio')).texto, o.texto, 'siempre la misma liga');
    assert.deepEqual((await filas()).map((x) => x.estado), ['manual'], 'verlo no anota nada');
    assert.equal((await post('/negocios/gggg11/por-paloma')).status, 404);
    assert.match((await j('por-messenger')).mensaje, /por Messenger\. Está en Enviados/);
    assert.deepEqual(await filas(), [{ canal: 'messenger', estado: 'enviado', destino: null }, { canal: 'whatsapp', estado: 'sin_whatsapp', destino: '529991234567' }]);
    let x = await uno('gggg11');
    assert.deepEqual([x.e, x.sinWa, x.s, x.cel, x.otroMano], ['enviados', 1, 'No tiene WhatsApp: se le escribió por Messenger', '', 1]);
    assert.match((await j('por-correo')).motivo, /Ya quedó anotado/, 'dos veces no');
    assert.equal((await post('/negocios/gggg11/seguir')).status, 409, 'el seguimiento por WhatsApp ya no sale');
    // Si abre la liga que se le copió, se sabe que fue el negocio.
    const codigo = o.texto.match(/gggg11\/([a-z0-9]{7})/)[1];
    await q(`INSERT INTO prospeccion.clics (negocio_id, tipo, codigo) VALUES ($1,'ver',$2)`, [id, codigo]);
    assert.match((await uno('gggg11')).s, /por Messenger\. Abrió su liga el/);
    // Se deshace: vuelve a Por enviar como si nada.
    assert.match((await j('deshacer')).mensaje, /regresó a Por enviar/);
    assert.deepEqual([(await uno('gggg11')).e, (await filas()).length], ['listos', 0]);
    // Sin pasar por WhatsApp (por ejemplo, un negocio sin celular) también se puede, y con un correo pendiente no sale otro.
    await q(`UPDATE prospeccion.negocios SET celular=NULL WHERE id=$1`, [id]);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, estado, detalle) VALUES ($1,'correo',0,'pendiente','{"plan_b":true}')`, [id]);
    assert.equal((await post('/negocios/gggg11/enviar')).status, 409);
    assert.equal((await j('por-correo')).ok, true);
    assert.deepEqual(await filas(), [{ canal: 'correo', estado: 'enviado', destino: null }]);
    x = await uno('gggg11');
    assert.equal(x.s.split('.')[0], 'No tiene WhatsApp: se le escribió por correo');
    const g = (await q(`SELECT wa_invalido, wa_invalido_motivo, revision_estado, estado FROM prospeccion.negocios WHERE id=$1`, [id])).rows[0];
    assert.deepEqual(g, { wa_invalido: true, wa_invalido_motivo: 'sin celular', revision_estado: 'sin_whatsapp', estado: 'contactado' });
    // Ya contestó: no se deshace, y pasa a Interesados.
    await j('contesto');
    assert.equal((await uno('gggg11')).e, 'interesados');
    assert.match((await j('deshacer')).motivo, /ya contestó/);
    await q(`UPDATE prospeccion.negocios SET baja=true WHERE id=$1`, [id]);
  });
  await t.test('los que nacen en el chat: preparación, por revisar (con folio al editar) y clientes', async () => {
    const marca = { propuestas: { token: 'tokchat1234567890', opciones: JSON.parse(ops(6)) } };
    const nueva = async (u, brief, estado = 'en_curso') => { const id = crypto.randomUUID(); await edb.crear({ id, usuario_id: u, canal: 'web' }); await edb.guardar(id, { brief, estado }); return id; };
    const a = await nueva('web-aaaaaaaa1111', { negocio: { nombre: 'Estudio Arco Tibio', arquetipo: 'arquitectura' } });
    const b = await nueva('web-bbbbbbbb2222', { negocio: { nombre: 'Galería Paso Lento', giro_texto: 'galería' }, contacto: { whatsapp: '+52 1 999 765 4321' }, marca });
    const v = await nueva('web-cccccccc3333', { negocio: { nombre: 'Casa Tepezcohuite', arquetipo: 'inmobiliaria' }, marca }, 'publicada');
    await nueva('web-prueba-1', { negocio: { nombre: 'De prueba' }, marca });
    await nueva('web-dddddddd4444', { negocio: {} });
    await edb.q(`INSERT INTO sitios_vivos (entrevista_id, slug, dominio, admin_email) VALUES ($1,'tepez','casat.example','x@x.example')`, [v]);
    let l = (await lista()).filter((x) => x.f.startsWith('chat-'));
    assert.deepEqual(l.map((x) => [x.n, x.e]).sort(), [['Casa Tepezcohuite', 'clientes'], ['Estudio Arco Tibio', 'preparacion'], ['Galería Paso Lento', 'revisar']]);
    assert.equal(l.find((x) => x.n === 'Estudio Arco Tibio').chat, '/chat?c=web-aaaaaaaa1111');
    assert.equal((await post(`/negocios/chat-${a}/editar`)).status, 409, 'sin propuestas todavía');
    const r = await post(`/negocios/chat-${b}/editar`);
    assert.equal(r.status, 303);
    const folio = r.headers.get('location').split('/').pop();
    assert.match(folio, /^[a-z0-9]{6}$/);
    assert.equal((await post(`/negocios/chat-${b}/editar`)).headers.get('location'), `/editor/${folio}`, 'siempre el mismo folio');
    const x = await uno(folio);
    assert.deepEqual([x.e, x.n, x.s], ['revisar', 'Galería Paso Lento', '6 sitios']);
    assert.ok(!(await lista()).some((y) => y.f === `chat-${b}`), 'no sale dos veces');
    const e = await app.request(`/editor/${folio}/1`, { headers: o });
    assert.equal(e.status, 200); assert.match(await e.text(), /data-lista="aprobar"/);
    // La fila de revisión de la operadora no lo toma ni se atora con él.
    const O = await import('../src/prospectos/operadora.js');
    assert.notEqual((await O.pendienteOperadora())?.folio, folio);
    assert.equal((await edb.obtener(b)).usuario_id, 'web-bbbbbbbb2222', 'su plática del chat queda igual');
    await post(`/negocios/${folio}/aprobar`);
    assert.equal((await uno(folio)).cel, '+52 999 765 4321');
    // Una operadora solo ve los del chat que son suyos.
    const c = cuenta; cuenta = { email: 'otra@intiviso.com', operador: 'asignado', ids: [crypto.randomUUID()], id: 'y' };
    l = (await lista()).filter((y) => y.f.startsWith('chat-'));
    assert.equal(l.length, 0);
    assert.equal((await post(`/negocios/chat-${v}/editar`)).status, 409);
    cuenta = c;
  });
  await t.test('"Generar más propuestas" se ve en En preparación y termina en Por revisar', async () => {
    let soltar; const espera = new Promise((s) => { soltar = s; });
    const n = await N.unNegocio('dddd11');
    const r = N.generarMas(n, { esperar: true, hacer: () => espera });
    await new Promise((s) => setTimeout(s, 150));
    assert.deepEqual([(await uno('dddd11')).e, (await uno('dddd11')).s], ['preparacion', 'Armando propuestas nuevas']);
    await q(`UPDATE prospeccion.negocios SET ocultas='[]' WHERE folio='dddd11'`); soltar();
    assert.equal((await r).ok, true);
    assert.equal((await uno('dddd11')).e, 'revisar');
  });
  await t.test('la página carga completa y nada salió a internet', async () => {
    const h = await (await app.request('/negocios', { headers: o })).text();
    assert.match(h, /Negocios con propuestas generadas/); assert.match(h, /Nuevo negocio/);
    assert.deepEqual(salio, []);
    assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.envios WHERE estado IN ('pendiente','enviando')`)).rows[0].c, 0);
  });
});
