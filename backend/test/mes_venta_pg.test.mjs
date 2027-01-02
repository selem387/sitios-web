// Venta de los planes, de punta a punta con Postgres (PRUEBAS_PG_URL): aprobar → enviar propuestas → enviar publicaciones →
// abrir el calendario → planes → pago (simulado y con un Stripe falso) → conectar redes → aprobar → publicar.
// Nada sale a internet: si algo lo intenta, la prueba lo ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Venta de planes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('venta');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'venta-'));
  process.env.DATA_DIR = datos; process.env.URL_CLIENTES = 'https://websites.timewins.ai'; process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  process.env.PROSPECCION_GHL_EMBUDO = '0'; delete process.env.PUBLICADOR_SERVICIO_CLAVE; delete process.env.YCLOUD_API_KEY;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  await edb.migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), V = await import('../src/mes/venta.js'), C = await import('../src/calendario/index.js'), P = await import('../src/mes/prueba.js'), F = await import('../src/mes/fechas.js'), Pub = await import('../src/mes/publicar.js');
  const pdb = await import('../src/prospectos/db.js'), W = await import('../src/prospectos/whatsapp.js'), S = await import('../src/prospectos/vendedora.js'), A = await import('../src/prospectos/automaticos.js');
  await N.migrarNegocios();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const ops = JSON.stringify(['AG', 'AI', 'AK', 'AJ', 'P', 'Z'].map((l, i) => ({ letra: l, nombre: `Diseño ${i + 1}`, url: `https://x.example/p/tokmare/${l}` })));
  await fs.mkdir(path.join(datos, 'propuestas', 'tokmare'), { recursive: true });
  for (const l of ['AG', 'AI', 'AK', 'AJ', 'P', 'Z']) await fs.writeFile(path.join(datos, 'propuestas', 'tokmare', `${l}.html`), `<a href="/p/rka7xa/1">x</a> tokmare`);
  const ent = '11111111-1111-4111-8111-111111111111';
  await edb.crear({ id: ent, usuario_id: 'mare', canal: 'x' });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, entrevista_id) VALUES ('g1','rka7xa','restaurante','Mérida','Mare Que Burger','9991112233','construido','tokmare',$1,$2), ('g2','real11','restaurante','Mérida','Café Real','9994445566','construido','tokreal',$1,null)`, [ops, ent]);
  const fila = async (f) => (await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f])).rows[0];
  const mes = async (f) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 ORDER BY mes DESC', [f])).rows[0];

  const { Hono } = await import('hono');
  const app = new Hono();
  let cuenta = { email: 'yesica@x.mx', operador: 'si', ids: [], id: 'y' }, mira = { operador: false, equipo: false };
  N.registrarNegocios(app, async () => ({ cuenta }), { mismoSitio: () => true });
  let yo = null; // la cuenta con la que se aprueba
  C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } },
    { cuentaDe: async () => yo, mira: async (c) => (c.req.query('eq') === '1' ? { operador: mira.operador, equipo: true } : mira), mismoSitio: () => true });
  const post = (r, b) => app.request(r, { method: 'POST', ...(b ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : {}) });
  const forma = (r, b) => app.request(r, { method: 'POST', body: new URLSearchParams(b) });
  const items = async () => (await (await app.request('/negocios/datos')).json()).items;

  let folio, token;
  await t.test('el negocio de prueba nace como copia propia, con el celular de quien prueba', async () => {
    assert.equal((await forma('/negocios/prueba', { celular: '123' })).status, 400);
    assert.equal((await forma('/negocios/prueba', { celular: '+52 1 999 777 8899' })).status, 303);
    folio = P.folioDe(cuenta);
    const n = await fila(folio);
    assert.equal(n.prueba, true); assert.equal(n.celular, '9997778899'); assert.notEqual(n.entrevista_id, ent); assert.equal(n.token, `prueba${folio}`);
    assert.ok(!JSON.stringify(n.opciones).includes('tokmare'));
    assert.match(await fs.readFile(path.join(datos, 'propuestas', n.token, 'AG.html'), 'utf8'), new RegExp(`/p/${folio}/1.*prueba${folio}`));
    const x = (await items()).find((i) => i.f === folio);
    assert.equal(x.e, 'revisar'); assert.equal(x.n, 'Prueba Mare Que Burger');
    const otra = { email: 'blanca@x.mx', operador: 'si', ids: [], id: 'b' };
    assert.ok(!(await N.leerNegocios({ cuenta: otra, chat: async () => [] })).some((i) => i.f === folio), 'otra operadora no la ve');
  });
  // Lo que ve el negocio en timewins.site: la misma puerta que en el sitio.
  const R = await import('../src/prospectos/rutas.js'), tw = new Hono(); tw.all('*', (c) => R.atender(c, new URL(c.req.url).pathname, '', 'timewins.site'));
  const sitio = (u, b) => tw.request(new URL(u, 'https://timewins.site').href, b ? { method: 'POST', body: new URLSearchParams(b) } : {});
  // 23-dic-2026: la lista de pasos no tenía nada que tocar. Se recorre solo con los botones de la página de prueba.
  const pagina = async () => (await app.request('/negocios/prueba')).text();
  const paso = (h) => h.match(/<li class="sigue" id="sigue">.*?<\/li>/s)?.[0] || '';
  const estado = async () => (await (await app.request('/negocios/prueba/estado')).json()).v;
  const tocar = async (li) => { // el botón principal del paso que sigue
    const f = li.match(/<form method="post" action="([^"]+)"( target="_blank")?>/), a = li.match(/<a class="b1" href="([^"]+)"/);
    return a ? { liga: a[1], r: a[1].startsWith('/calendario') ? await app.request(a[1].split('#')[0]) : null } : { liga: f[1], r: await forma(f[1], {}) };
  };
  // 29-dic-2026: el negocio escoge si ve primero el sitio o las publicaciones. El recorrido entero, por los dos caminos.
  for (const primero of ['pagina', 'publicaciones']) await t.test(`la página de prueba se recorre de principio a fin con sus propios botones, viendo primero ${primero === 'pagina' ? 'el sitio' : 'las publicaciones'}`, async () => {
    const antes = primero === 'publicaciones', PAG = antes ? 7 : 6, PUBS = antes ? 6 : 7;
    const otra = cuenta; cuenta = { email: 'nueva@x.mx', operador: 'si', ids: [], id: 'z' };
    let h = await pagina();
    assert.match(h, /Prueba todo el proceso con un negocio de mentira/);
    assert.match(paso(h), /Ingresa el número de celular del negocio \(puedes usar el tuyo para probar\)/);
    assert.equal((h.match(/<summary>/g) || []).length, 12); assert.equal((h.match(/Primero haz el paso 1\./g) || []).length, 11, 'los que faltan también se abren y dicen qué va antes');
    assert.equal(await estado(), '0'.repeat(12));
    const mala = await forma('/negocios/prueba', { celular: '12' }); assert.equal(mala.status, 400); assert.match(await mala.text(), /celular del negocio a 10 dígitos/);
    assert.equal((await forma('/negocios/prueba/aprobar', {})).status, 400, 'sin empezar no hay nada que aprobar');
    assert.equal((await forma('/negocios/prueba/pedir', {})).status, 400);
    assert.equal((await forma('/negocios/prueba', { celular: '999 777 8800' })).headers.get('location'), '/negocios/prueba');
    const f = P.folioDe(cuenta), va = [];
    for (let i = 2; i <= 12; i++) {
      h = await pagina(); const li = paso(h);
      assert.match(li, new RegExp(`aria-hidden="true">${i}</span>`), `sigue el ${i}`); assert.match(h, new RegExp(`Llevas ${i - 1} de 12. Sigue el paso ${i}.`));
      if (i === 4) {
        assert.match(li, /Ya está listo Prueba Mare Que Burger\. Mándale este mensaje por WhatsApp al \+52 999 777 8800/);
        assert.match(li, new RegExp(`timewins\\.site/p/${f}`)); assert.equal((li.match(/timewins\.site/g) || []).length, 1, 'una sola liga'); assert.ok(!/calendario/.test(li));
        assert.match(h, /Mañana a las 9 de la mañana te llega un Telegram/);
      }
      const { liga, r } = await tocar(li); va.push(liga);
      assert.ok(!r || [200, 303].includes(r.status), `${liga}: ${r?.status}`);
      const tk = (await mes(f))?.calendario;
      if (i === 4) { assert.match(r.headers.get('location'), /^https:\/\/wa\.me\/529997778800\?text=/); assert.match(await pagina(), /Abrir otra vez el mensaje/); assert.ok((await mes(f)).enviado_en, 'sus publicaciones van en el mismo mensaje'); }
      if (i === 5) {
        const p = await sitio(liga), t0 = await p.text(); assert.equal(p.status, 200);
        assert.match(t0, /<h1>¿Qué prefieres ver primero\?<\/h1>/); assert.match(t0, /Son 30, listas para tu Facebook y tu Instagram/); assert.match(t0, /Ver mis publicaciones<\/button>.*Ver mi sitio<\/button>/s);
        assert.ok(!/Me gusta esta|class="rec"/.test(t0), 'antes de las páginas va la pregunta'); assert.match(t0, new RegExp(`/abierta'`), 'su liga sigue contando que la abrió');
        assert.match(await (await sitio(`/p/${f}?eq=1`)).text(), /Me gusta esta/, 'el equipo sigue viendo las páginas');
        assert.equal((await sitio(`/r/${f}/primero`, { que: 'otra cosa' })).headers.get('location'), `/p/${f}`); assert.equal((await fila(f)).recorrido.primero, null, 'solo cuenta una de las dos');
        assert.equal((await sitio(`/r/${f}/primero`, { que: primero })).headers.get('location'), antes ? V.urlDe(tk) : `/p/${f}?elegir=1`);
        assert.equal((await fila(f)).recorrido.primero, primero); assert.match(await pagina(), antes ? /Quisiste ver primero las publicaciones/ : /Quisiste ver primero el sitio/);
        // Cambia de idea y regresa: vale lo último.
        await sitio(`/r/${f}/primero`, { que: antes ? 'pagina' : 'publicaciones' }); await sitio(`/r/${f}/primero`, { que: primero }); assert.equal((await fila(f)).recorrido.primero, primero);
        const y = await (await sitio(`/p/${f}`)).text(); assert.ok(!/Qué prefieres ver/.test(y), 'no se le pregunta dos veces');
        if (antes) { assert.match(y, /Tus publicaciones te esperan/); assert.match(y, new RegExp(`calendario/${tk}"`)); } else { assert.match(y, /Enseguida ves las 30 publicaciones/); assert.match(y, /Ver primero mis publicaciones<\/button>/); }
      }
      if (i === PUBS && antes) {
        const h6 = await (await app.request(`/calendario/${tk}`)).text();
        assert.match(h6, /<li class="aqui" aria-current="step">Tus publicaciones<\/li><li>Tu página<\/li>/); assert.match(h6, /Va una por día\. Las fechas empiezan a contar el día en que elijas tu página\./);
        assert.ok(!/Ya elegiste tu página|class="aviso conecta"|class="semana" aria/.test(h6), 'sin fechas ni avisos de hoy hasta que elige'); assert.match(h6, /"fecha":"día 1"/); assert.equal((h6.match(/class="dia" data-i/g) || []).length, 30);
        assert.match(h6, new RegExp(`class="cta" href="https://[^"]+/r/${f}/pagina">Elegir mi página`));
        await post(`/calendario/${tk}/evento`, { tipo: 'abierto' }); assert.equal((await C.leer(tk)).inicio, null, 'verlas no arranca sus fechas');
      }
      if (i === PAG) {
        if (antes) { // Si no abrió ninguna, no se dan por vistas: le salen al elegir su página.
          await q('UPDATE prospeccion.meses SET abierto_en=NULL WHERE calendario=$1', [tk]); await sitio(`/r/${f}/pagina`); let r = (await fila(f)).recorrido; assert.equal(r.primero, 'pagina'); assert.equal(r.pubs_en, null);
          await sitio(`/r/${f}/primero`, { que: 'publicaciones' }); await post(`/calendario/${tk}/evento`, { tipo: 'abierto' });
          assert.equal((await app.request(`/calendario/${tk}/plan`)).status, 303, 'sin página no hay plan'); }
        if (antes) { assert.equal((await sitio(`/r/${f}/pagina`)).headers.get('location'), `/p/${f}?elegir=1`); assert.ok((await fila(f)).recorrido.pubs_en); assert.match(await (await sitio(`/p/${f}`)).text(), /Me gusta esta/, 'al volver a abrir su liga ya le tocan las páginas'); await sitio(`/r/${f}/primero`, { que: 'pagina' }); assert.equal((await fila(f)).recorrido.primero, 'publicaciones', 'una pestaña vieja no cambia el orden'); }
        const p = await sitio(`/p/${f}?elegir=1`), t1 = await p.text(); assert.equal(p.status, 200);
        if (antes) { assert.match(t1, /Tus publicaciones ✓<\/li><li class="aqui" aria-current="step">Tu página/); assert.match(t1, /Después escoges tu dominio y tu plan\./); assert.match(t1, /Volver a ver mis publicaciones/); }
        assert.match(t1, /aria-current="step">Tu página/); assert.match(t1, /Me gusta esta<\/button>/); assert.ok(!/\/w\/[a-z0-9]+\/\d/.test(t1), 'elegir no salta a WhatsApp');
        const el = t1.match(/action="(\/r\/[a-z0-9]+\/elegir\/\d+)"/)[1], v = await sitio(el.replace('/r/', '/p/').replace('/elegir', '')); assert.match(await v.text(), /"elegir":\{"url":"\/r\//);
        assert.match(await (await sitio(el.replace('/r/', '/p/').replace('/elegir', '') + '/editar')).text(), /<form method="post" action="\/r\/[a-z0-9]+\/elegir\/\d+"[^>]*><button type="submit" class="b-quiero">Me gusta así, la quiero/);
        assert.equal((await sitio(`/r/${f}/dominio`)).headers.get('location'), `/p/${f}`, 'el dominio espera a la página');
        assert.equal((await C.leer(tk)).inicio, null, 'sin fechas hasta que elige');
        assert.equal((await sitio(el, {})).headers.get('location'), antes ? `/r/${f}/dominio` : V.urlDe(tk), antes ? 'ya las vio: sigue su dominio' : 'al elegir su página ve sus publicaciones');
        assert.equal((await C.leer(tk)).inicio, F.fechaLocal(new Date()), 'el día 1 es hoy');
      }
      if (i === PUBS && !antes) {
        const y = await (await sitio(`/p/${f}`)).text(); assert.match(y, /Ya elegiste tu página/, 'al volver a abrir su liga sigue donde iba'); assert.match(y, new RegExp(`calendario/${tk}"`)); assert.ok(!/Elegir mi plan/.test(y));
        const h6 = await (await app.request(`/calendario/${tk}`)).text();
        assert.match(h6, /aria-current="step">Tus publicaciones/); assert.match(h6, /¡Felicidades! Ya elegiste tu página/); assert.match(h6, /Aprovecha desde hoy tu primera publicación: conecta tu Instagram y tu Facebook hoy mismo\./);
        assert.match(h6, new RegExp(`class="cta" href="https://[^"]+/r/${f}/dominio">Elegir mi dominio`)); assert.ok(!/id="planes"|\$600/.test(h6), 'los planes van después del dominio');
        await post(`/calendario/${tk}/evento`, { tipo: 'abierto' });
      }
      if (i === 8) {
        const d7 = await (await sitio(`/r/${f}/dominio`)).text(); assert.match(d7, /aria-current="step">Tu dominio/); assert.equal(/¡Felicidades! Ya elegiste tu página\.<\/b><\/p><p>No te pierdas ninguna.*Aprovecha desde hoy tu primera publicación/.test(d7), antes, 'el aviso de conectar sale justo después de elegir');
        if (antes) { const h7 = await (await app.request(`/calendario/${tk}`)).text(); assert.match(h7, /Tu página ✓<\/li><li class="aqui" aria-current="step">Tu dominio/); assert.match(h7, new RegExp(`/r/${f}/dominio">Elegir mi dominio`)); assert.match(h7, /class="semana" aria/, 'ya con fechas'); } assert.match(d7, /Ver mis publicaciones/);
        await q(`UPDATE prospeccion.negocios SET recorrido = recorrido || $2::jsonb WHERE folio=$1`, [f, JSON.stringify({ dominios: { en: new Date().toISOString(), opciones: ['marequeburger.com', 'marequeburger.mx'] }, vistos: { 'marequeburger.com': Date.now(), 'marequeburger.mx': Date.now() } })]);
        const l = await (await sitio(`/r/${f}/dominios`)).text(); assert.match(l, /marequeburger\.com.*marequeburger\.mx/s);
        const mal = await sitio(`/r/${f}/dominio`, { dominio: 'no es dominio' }); assert.equal(mal.status, 409); assert.match(await mal.text(), /no es válido/);
        assert.equal((await sitio(`/r/${f}/dominio`, { dominio: 'marequeburger.com' })).headers.get('location'), `${V.urlDe(tk)}/plan`);
        assert.equal((await fila(f)).dominio_elegido, 'marequeburger.com');
        const y = await (await sitio(`/p/${f}`)).text(); assert.match(y, /Ya tienes tu página y tu dominio/); assert.match(y, /Tus publicaciones ya están hechas\. Elige tu plan y nosotros las publicamos/); assert.doesNotMatch(y, /regalo\.<\/p>/); assert.match(y, new RegExp(`calendario/${tk}/plan"`));
        assert.match(await (await sitio(`/p/${f}?elegir=1`)).text(), /Me gusta esta/);
      }
      if (i === 9) {
        const p8 = await (await app.request(`/calendario/${tk}/plan`)).text(); assert.match(p8, /aria-current="step">Tu plan/); assert.match(p8, /<h1>Tu primer mes ya está hecho\. Solo falta publicarlo\.<\/h1><p>Hicimos tus 30 publicaciones sin costo\./); assert.match(p8, /marequeburger\.com/);
        for (const s of ['<b>$600</b> hoy', '<b>$1,350</b> en un solo pago', '<b>$4,320</b> en un solo pago', 'Precio de hoy, hasta las 11:59 PM', 'Son 13 meses a $332 cada uno. Ahorras $3,480 contra pagar mes a mes.', 'Son 4 meses a $337.50 cada uno.', 'Por publicar tu primer mes', 'Después, $600 cada mes.']) assert.ok(p8.includes(s), s);
        assert.deepEqual([...p8.matchAll(/data-plan="(\w+)"/g)].map((x) => x[1]), ['anio', 'trimestre', 'mes', 'una_facebook', 'una_instagram'], 'el que más conviene va primero y una sola red al final');
        assert.doesNotMatch(p8, /enero|Hoy no pagas nada|ustedes|sus? publicaci/i, 'sus fechas cuentan desde hoy, no son un mes del año; y siempre de tú');
        assert.match(await (await app.request(`/calendario/${tk}/pago-prueba/mes`)).text(), /Mes a mes: hoy \$600.*Hoy paga \$600 y después \$600 cada mes/s);
        assert.match(await (await app.request(`/calendario/${tk}`)).text(), new RegExp(`href="/calendario/${tk}/plan">Elegir mi plan`));
        assert.match(await (await app.request(`/calendario/${tk}/pago-prueba/anio?t=4320`)).text(), new RegExp(`href="/calendario/${tk}/plan">Regresar`));
      const e = await (await post(`/calendario/${tk}/evento`, { tipo: 'plan', plan: 'anio', total: 4320 })).json(); await app.request(e.pago); assert.match(paso(await pagina()), />9<\/span>/, 'elegir sin pagar no lo da por hecho'); await post(`/calendario/${tk}/pago-prueba/anio?t=4320`); assert.match((await sitio(`/p/${f}`)).headers.get('location'), new RegExp(`calendario/${tk}/listo`)); }
      if (i === 11) { assert.match(await (await app.request(`/calendario/${tk}`)).text(), /Volver a los pasos de la prueba/); await post(`/calendario/${tk}/decidir`, { dia: 3, que: 'aprobar' }); }
      assert.equal(await estado(), '1'.repeat(i).padEnd(12, '0'), `al hacer el ${i} la página avanza`);
    }
    h = await pagina(); assert.equal(paso(h), ''); assert.match(h, /Terminaste\. Ya recorriste todo el proceso\./); assert.ok(!/Primero haz/.test(h));
    assert.ok(!JSON.stringify(va).includes('undefined'));
    assert.match(h, /action="\/negocios\/prueba\/otra"/); assert.equal((await forma('/negocios/prueba/otra', {})).status, 303);
    assert.equal(await estado(), '000000000000', 'otra vez desde el paso 1 de verdad'); h = await pagina(); assert.match(paso(h), /value="9997778800"/); assert.match(paso(h), /Empezar la prueba/);
    assert.equal((await forma('/negocios/prueba', { celular: '9997778800' })).status, 303); assert.equal(await estado(), '100000000000');
    await q(`DELETE FROM prospeccion.negocios WHERE folio=$1`, [f]).catch(() => {});
    cuenta = otra;
  });
  await t.test('el calendario de la prueba es el de Mare Que Burger aunque le falten videos', async () => {
    const o = await fila('rka7xa'), pubs = Array.from({ length: 24 }, (_, i) => ({ dia: i + 1, imagen: `https://x.example/f${i}.jpg`, texto: `Mare ${i}`, ...(i % 2 ? { video: `https://x.example/v${i}.mp4` } : { adelanto: { formato: 'x', escenas: [{ pantalla: 'a', voz: 'b' }], cierre: 'c' } }) }));
    const sigue = (await import('../src/mes/generar.js')).mesSiguiente(); // el mes que se prepara hoy: con uno escrito a mano, al cambiar el mes la prueba quedaba con dos
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones) VALUES ($1,$2,'videos','[]')`, [o.id, sigue]);
    await C.guardar({ referencia: `prospecto:rka7xa:${sigue}`, negocio: 'Mare', mes: sigue, publicaciones: pubs });
    const tk = await P.ponerMes(await fila(folio)), c = await C.leer(tk);
    assert.equal(c.publicaciones.length, 24); assert.equal(c.publicaciones[0].texto, 'Mare 0'); assert.equal(C.enAdelanto(c), false, 'el negocio de prueba sí lo abre');
    await q(`DELETE FROM prospeccion.meses WHERE negocio_id=$1`, [o.id]); await P.ponerMes(await fila(folio));
  });
  await t.test('aprobar deja su calendario listo; los botones salen en su momento', async () => {
    assert.equal((await (await post(`/negocios/${folio}/aprobar`)).json()).ok, true);
    const m = await mes(folio); token = m.calendario;
    assert.equal(m.estado, 'listo'); assert.equal(m.publicaciones.length, 30);
    assert.equal((await post(`/negocios/${folio}/publicaciones`)).status, 409, 'antes de enviar sus propuestas no se puede');
    const r = await post(`/negocios/${folio}/enviar`);
    assert.equal(r.status, 303); assert.match(r.headers.get('location'), /^https:\/\/wa\.me\/529997778899\?text=/);
    let x = (await items()).find((i) => i.f === folio);
    assert.equal(x.mes.puede, 'publicaciones'); assert.match(x.mes.estado, /mañana en la mañana/);
    assert.equal((await post(`/negocios/${folio}/planes`)).status, 409, 'los planes esperan a que abra su calendario');
    const p = await post(`/negocios/${folio}/publicaciones`), texto = decodeURIComponent(p.headers.get('location').split('text=')[1]);
    assert.match(texto, new RegExp(`Prueba Mare Que Burger.*calendario/${token}`, 's')); assert.ok(!/desde/.test(texto));
    x = (await items()).find((i) => i.f === folio);
    assert.equal(x.mes.puede, null); assert.match(x.mes.estado, /No ha abierto/);
  });
  // Quien prueba suele tener su sesión abierta en el mismo navegador: el negocio de prueba lo ve como negocio.
  mira = { operador: true, equipo: true };
  await t.test('la vista del equipo no cuenta; la del negocio sí, y entonces tocan los planes', async () => {
    const eq = await (await app.request(`/calendario/${token}?eq=1`)).text();
    assert.match(eq, /Vista del equipo/); assert.match(eq, /"equipo":true/);
    assert.ok(!/class="equipo"/.test(await (await app.request(`/calendario/${token}`)).text()));
    assert.equal((await mes(folio)).abierto_en, null);
    await post(`/calendario/${token}/evento`, { tipo: 'abierto' });
    await post(`/calendario/${token}/evento`, { tipo: 'dia', dia: 1 }); await post(`/calendario/${token}/evento`, { tipo: 'dia', dia: 2 }); await post(`/calendario/${token}/evento`, { tipo: 'dia', dia: 2 });
    await post(`/calendario/${token}/evento`, { tipo: 'planes' });
    const m = await mes(folio);
    assert.ok(m.abierto_en && m.planes_vistos_en); assert.equal(m.dias_vistos, 2);
    const x = (await items()).find((i) => i.f === folio);
    assert.equal(x.mes.puede, 'planes');
    const texto = decodeURIComponent((await post(`/negocios/${folio}/planes`)).headers.get('location').split('text=')[1]);
    for (const s of ['$600 hoy y $600 cada mes', '$1,350 en un solo pago, con el primer mes de regalo. Son 4 meses a $337.50 cada uno', '$4,320 en un solo pago, con el primer mes de regalo. Son 13 meses a $332', 'ahorran $3,480', 'son solo por hoy, ', 'hasta las 11:59 PM (hora de Mérida). Después cuestan $7,200 y $1,800.', 'Ustedes aprueban cada una', '#planes']) assert.ok(texto.includes(s), s);
  });
  await t.test('pago de prueba: elegir plan abre la página simulada; al pagar queda activo y con sus pasos', async () => {
    const r = await (await post(`/calendario/${token}/evento`, { tipo: 'plan', plan: 'trimestre', total: 1350 })).json();
    assert.equal(r.pago, `/calendario/${token}/pagar/trimestre?t=1350`);
    const ir = await app.request(r.pago); assert.equal(ir.status, 303); assert.equal(ir.headers.get('location'), `/calendario/${token}/pago-prueba/trimestre?t=1350`);
    assert.match(await (await app.request(ir.headers.get('location'))).text(), /no se cobra nada.*\$1,350/s);
    assert.match(await (await app.request(`/calendario/${token}/listo`)).text(), /confirmando tu pago/);
    assert.equal((await post(`/calendario/${token}/pago-prueba/trimestre?t=1350`)).status, 303);
    const n = await fila(folio);
    assert.equal(n.pago_estado, 'pagado'); assert.equal(n.plan_clave, 'trimestre'); assert.equal(n.publicar_estado, 'prueba', 'no compra dominio ni publica');
    assert.ok(new Date(n.plan_hasta) > new Date(Date.now() + 115 * 864e5), `mes de regalo + 3 meses: ${n.plan_hasta}`);
    const h = await (await app.request(`/calendario/${token}/listo`)).text();
    { const d = V.planHasta(V.planDe('trimestre'), new Date(n.plan_hasta) && new Date()); assert.ok(Math.abs(d - new Date(n.plan_hasta)) < 6e4, '30 días de regalo desde que paga y 3 meses'); assert.ok(h.includes(`hasta el ${new Date(d - 864e5).toLocaleDateString('es-MX', { timeZone: 'America/Merida', day: 'numeric', month: 'long', year: 'numeric' })}`), 'el último día, no el siguiente'); }
    assert.match(h, /Tu plan quedó activo/); assert.match(h, /Conecta tu Facebook y tu Instagram/); assert.match(h, /0 de 30 aprobadas/);
    assert.equal((await items()).find((i) => i.f === folio).e, 'clientes');
  });
  await t.test('conecta, aprueba, pide cambios y sale una por día', async () => {
    const d = (b) => post(`/calendario/${token}/decidir`, b);
    assert.match(await (await app.request(`/calendario/${token}`)).text(), /Aprueba tus publicaciones/);
    assert.equal((await app.request(`/calendario/${token}/redes`)).status, 303);
    assert.equal((await d({ dia: 1, que: 'aprobar' })).status, 200);
    assert.equal((await d({ dia: 2, que: 'no' })).status, 200);
    assert.equal((await d({ dia: 3, que: 'cambio' })).status, 400);
    assert.equal((await d({ dia: 3, que: 'cambio', nota: 'otra foto' })).status, 200);
    assert.equal((await d({ dia: 4, que: 'texto', texto: 'Mi texto' })).status, 200);
    assert.equal((await d({ dia: 99, que: 'aprobar' })).status, 400);
    assert.equal((await d({ dia: 'todas', que: 'aprobar' })).status, 200);
    const cal = await C.leer(token);
    assert.equal(Object.values(cal.decisiones).filter((x) => x.estado === 'aprobada').length, 28, 'aprobar todas no toca lo que ya decidió');
    assert.equal(cal.decisiones[2].estado, 'no'); assert.equal(cal.decisiones[3].nota, 'otra foto');
    assert.equal(C.conCambios(cal).find((p) => p.dia === 4).texto, 'Mi texto');
    assert.equal((await post(`/calendario/${token}/simular`)).status, 303);
    // Cuál sale depende del día de la semana en que corre la prueba: la agenda reparte las 30 según el giro. Sale una, y era de las aprobadas.
    const salio = Object.entries((await C.leer(token)).decisiones).filter(([, x]) => x.publicada_en); assert.equal(salio.length, 1); assert.equal(salio[0][1].estado, 'aprobada');
    assert.equal((await d({ dia: Number(salio[0][0]), que: 'no' })).status, 409, 'lo que ya salió no cambia');
  });
  await t.test('el equipo corrige textos pero no aprueba por el negocio', async () => {
    assert.equal((await post(`/calendario/${token}/decidir?eq=1`, { dia: 5, que: 'aprobar' })).status, 403);
    assert.equal((await post(`/calendario/${token}/decidir?eq=1`, { dia: 5, que: 'texto', texto: 'Corregido' })).status, 200);
    mira = { operador: false, equipo: false };
  });
  await t.test('mes a mes en la prueba: paga $600 el mismo día y no queda con mes gratis', async () => {
    const otra = cuenta; cuenta = { email: 'mensual@x.mx', operador: 'si', ids: [], id: 'm' };
    await forma('/negocios/prueba', { celular: '9997778811' }); await post('/negocios/prueba/aprobar'); await post('/negocios/prueba/pedir');
    const f = P.folioDe(cuenta), tk = (await mes(f)).calendario, antes = Date.now();
    assert.equal((await post(`/calendario/${tk}/pago-prueba/mes`)).status, 303);
    const x = await fila(f); assert.equal(x.pago_estado, 'pagado'); assert.equal(x.plan_clave, 'mes'); assert.equal(x.mes_gratis_hasta, null); assert.equal(x.plan_hasta, null);
    assert.equal(V.eventoPrueba(x, { token: tk }, V.planDe('mes')).data.object.amount_total, 60000); assert.ok(antes);
    const l = await (await app.request(`/calendario/${tk}/listo`)).text(); assert.match(l, /tu primer mes está pagado\. Después son \$600 cada mes, en la misma fecha/); assert.doesNotMatch(l, /no se te cobró nada/);
    cuenta = otra;
  });
  await t.test('una sola red en la prueba: $300, solo la que escogió, de elegirla a que sale', async () => {
    const otra = cuenta; cuenta = { email: 'unared@x.mx', operador: 'si', ids: [], id: 'u' };
    await forma('/negocios/prueba', { celular: '9997778822' }); await post('/negocios/prueba/aprobar'); await post('/negocios/prueba/pedir');
    const f = P.folioDe(cuenta), tk = (await mes(f)).calendario;
    assert.equal((await post(`/calendario/${tk}/evento`, { tipo: 'plan', plan: 'una_tiktok' })).status, 400);
    const e = await (await post(`/calendario/${tk}/evento`, { tipo: 'plan', plan: 'una_instagram' })).json(); assert.equal(e.pago, `/calendario/${tk}/pagar/una_instagram`);
    const ir = await app.request(e.pago); assert.equal(ir.headers.get('location'), `/calendario/${tk}/pago-prueba/una_instagram`);
    assert.match(await (await app.request(ir.headers.get('location'))).text(), /Una sola red, Instagram: hoy \$300.*Hoy paga \$300 y después \$300 cada mes/s);
    assert.equal((await post(ir.headers.get('location'))).headers.get('location'), `/calendario/${tk}/listo`);
    let x = await fila(f); assert.deepEqual([x.pago_estado, x.plan_clave, x.redes_pago, x.red_pago, x.plan_hasta], ['pagado', 'mes', 1, 'instagram', null]); assert.equal((await mes(f)).plan, 'una_instagram');
    let l = await (await app.request(`/calendario/${tk}/listo`)).text(); assert.match(l, /Después son \$300 cada mes, en la misma fecha\. Publicamos en tu Instagram\./); assert.match(l, /<h2>Conecta tu Instagram<\/h2>/); assert.match(l, /solo publicamos en tu Instagram/); assert.doesNotMatch(l, /tu Instagram y tu Facebook|Conecta tu Facebook/);
    assert.match(await (await app.request(`/calendario/${tk}`)).text(), /"redes":\["instagram"\]/); assert.doesNotMatch(await (await app.request(`/calendario/${tk}`)).text(), /"redes":\["facebook"/, 'cada publicación dice solo su red');
    await app.request(`/calendario/${tk}/redes`); l = await (await app.request(`/calendario/${tk}/listo`)).text(); assert.match(l, /Tu Instagram está conectado/); assert.match(l, /@cuenta_de_prueba/); assert.doesNotMatch(l, /página de prueba/);
    await q(`UPDATE prospeccion.negocios SET redes_conectadas='[{"red":"facebook","estado":"activa","nombre":"X"}]' WHERE folio=$1`, [f]); assert.match(await (await app.request(`/calendario/${tk}/listo`)).text(), /Ya conectaste tu Facebook, pero tu plan es de Instagram/);
    assert.match(String((await items()).find((i) => i.f === f).plan), /solo en Instagram/);
    await forma('/negocios/prueba', { celular: '9997778822' }); x = await fila(f); assert.deepEqual([x.redes_pago, x.red_pago], [null, null], 'empezar de cero también la borra');
    cuenta = otra;
  });
  await t.test('empezar de cero lo deja como nuevo y no toca al original', async () => {
    assert.equal((await forma('/negocios/prueba', { celular: '9997778899' })).status, 303);
    const n = await fila(folio);
    assert.equal(n.pago_estado, null); assert.equal(n.propuestas_aprobadas_en, null); assert.equal(n.redes_conectadas, null); assert.equal(await mes(folio), undefined);
    assert.equal((await items()).find((i) => i.f === folio).e, 'revisar');
    const o = await fila('rka7xa'); assert.equal(o.token, 'tokmare'); assert.equal(o.prueba, false);
    assert.equal((await (await import('../src/prospectos/reporte_diario.js')).enviosEntre(new Date(0), new Date(Date.now() + 1e9))).length, 0, 'no cuenta en el reporte');
  });

  await t.test('el mes de regalo es el del calendario, o 30 días si ya empezó', () => {
    const d = (x) => x.toISOString().slice(0, 10);
    assert.equal(d(V.finRegalo('2027-01', new Date('2026-12-23T18:00:00Z'))), '2027-02-01');
    assert.equal(d(V.finRegalo('2027-01', new Date('2027-01-10T18:00:00Z'))), '2027-02-09');
    assert.equal(d(V.planHasta(V.planDe('trimestre'), new Date('2026-12-23T18:00:00Z'), '2027-01')), '2027-05-01');
  });

  // ---- Un negocio real ----
  let cal, n;
  const avisos = [];
  await t.test('negocio real con el cobro apagado: elegir plan solo se anota y se avisa al equipo una vez', async () => {
    n = await fila('real11');
    const pub = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `T${i + 1}` }));
    mira = { operador: false, equipo: false };
    cal = await C.guardar({ referencia: 'prospecto:real11:2027-01', negocio: 'Café Real', mes: '2027-01', publicaciones: pub });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en) VALUES ($1,'2027-01','listo',$2,$3,'2026-12-22T20:00:00Z')`, [n.id, JSON.stringify(pub.map((p) => ({ ...p, estado: 'lista', ...(p.dia === 3 ? { aviso: 'fíjate: la foto es otra' } : p.dia === 5 ? { aviso: 'por revisar: letra cortada' } : {}) }))), cal.token]);
    const c = await C.leer(cal.token), avisar = async (_, l) => avisos.push(l.join(' '));
    // Mientras la operadora no las revise, el negocio no las ve ni cuenta nada.
    assert.match(await (await app.request(`/calendario/${cal.token}`)).text(), /Estamos terminando/); await V.alEvento(c, { tipo: 'plan', plan: 'anio' }, { avisar }); assert.equal(avisos.length, 0); assert.equal((await mes('real11')).plan, null);
    assert.equal((await app.request('/negocios/real11/publicaciones')).headers.get('location'), `${V.urlDe(cal.token)}?eq=1`);
    mira = { operador: true, equipo: true };
    const op = (b) => post(`/calendario/${cal.token}/decidir?eq=1`, b), rv = await (await app.request(`/calendario/${cal.token}?eq=1`)).text();
    assert.match(rv, /El negocio todavía no las ve/); assert.match(rv, /id="revisadas"/); assert.match(rv, /"revisa":true/); assert.equal((rv.match(/"fijate":"/g) || []).length, 1); assert.match(rv, /"fijate":"la foto es otra"/);
    assert.equal((await op({ que: 'revisadas' })).status, 409, 'faltan las 30');
    for (const p of pub) assert.equal((await op({ dia: p.dia, que: 'bien' })).status, 200);
    assert.equal((await op({ dia: 4, que: 'texto', texto: 'Texto corregido' })).status, 200);
    // Mientras se regenera un video se dice, y de esa no se puede tocar nada más.
    const avance = async () => (await (await app.request(`/calendario/${cal.token}/avance?eq=1`)).json()).publicaciones, guardadas = JSON.stringify((await mes('real11')).publicaciones);
    assert.match((await (await op({ dia: 6, que: 'rehacer', nota: 'x' })).json()).mensaje, /El video se está regenerando/); assert.deepEqual((await avance()).filter((p) => p.haciendo).map((p) => p.dia), [6]);
    assert.equal((await op({ dia: 6, que: 'bien' })).status, 409); assert.match(await (await app.request(`/calendario/${cal.token}?eq=1`)).text(), /"dia":6,[^}]*"haciendo":true/);
    mira = { operador: false, equipo: true }; assert.equal((await app.request(`/calendario/${cal.token}/avance?eq=1`)).status, 404); mira = { operador: true, equipo: true };
    await q(`UPDATE prospeccion.meses SET publicaciones=$1, estado='listo' WHERE calendario=$2`, [guardadas, cal.token]); assert.equal((await avance()).find((p) => p.dia === 6).bien, false); await op({ dia: 6, que: 'bien' });
    const falta = await op({ que: 'revisadas' }); assert.equal(falta.status, 409, 'la que cambió se vuelve a ver'); assert.match((await falta.json()).error, /día 4/);
    await op({ dia: 4, que: 'bien' }); const tenia = (await fila('real11')).asignado_a; await q(`UPDATE prospeccion.negocios SET asignado_a=NULL WHERE folio='real11'`);
    // Quien las aprueba se queda con el negocio, también Sebastián (27-dic-2026).
    yo = { email: 'selem387@gmail.com', operador: 'general' }; assert.equal((await op({ que: 'revisadas' })).status, 200); yo = null; assert.equal((await fila('real11')).asignado_a, 'selem387@gmail.com');
    await q(`UPDATE prospeccion.negocios SET asignado_a=$1 WHERE folio='real11'`, [tenia]);
    mira = { operador: false, equipo: false };
    assert.ok((await mes('real11')).revisado_en); assert.match(await (await app.request(`/calendario/${cal.token}`)).text(), /Tu enero ya está listo/);
    assert.deepEqual(await V.alEvento(c, { tipo: 'plan', plan: 'anio' }, { avisar }), {});
    await V.alEvento(c, { tipo: 'plan', plan: 'anio' }, { avisar });
    assert.equal(avisos.length, 1); assert.match(avisos[0], /1 año.*\$4,320/);
    assert.equal((await app.request(`/calendario/${cal.token}/pagar/anio`)).status, 409);
    assert.equal((await app.request(`/calendario/${cal.token}/pago-prueba/anio`)).status, 404, 'el pago simulado es solo del negocio de prueba');
    assert.equal((await post(`/calendario/${cal.token}/pago-prueba/anio`)).status, 404);
    assert.equal((await post(`/calendario/${cal.token}/decidir`, { dia: 1, que: 'aprobar' })).status, 403, 'sin plan no se aprueba');
    assert.equal((await post(`/calendario/${cal.token}/simular`)).status, 404);
    await q('UPDATE prospeccion.meses SET plan=NULL, plan_en=NULL, visto_en=NULL WHERE negocio_id=$1', [n.id]);
  });
  await t.test('mensajes solos: apagados no mandan; encendidos, la mañana siguiente y una vez; los planes al terminar de ver', async () => {
    await q(`UPDATE prospeccion.negocios SET propuestas_aprobadas_en='2026-12-22T18:00:00Z' WHERE folio='real11'`);
    await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado, detalle, creado) VALUES ($1,'whatsapp',0,'529994445566','manual','{}','2026-12-22T19:00:00Z')`, [n.id]);
    const mandados = [], deps = { texto: async (f, x) => mandados.push(['libre', f.folio, x]), plantillaDe: async (id, d, nombre, v) => mandados.push([nombre, d, v]), aprobada: () => true };
    const si = async () => true, no = async () => false;
    assert.deepEqual((await V.pasadaMensajes({ ...deps, prendido: no, ahora: new Date('2026-12-23T16:00:00Z') })).publicaciones, []);
    assert.equal((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-22T21:00:00Z') })).publicaciones.length, 0, 'el mismo día no');
    assert.equal((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T14:30:00Z') })).publicaciones.length, 0, '8:30 a. m. todavía no');
    assert.deepEqual((await V.pasadaMensajes({ ...deps, prendido: si, aprobada: () => false, ahora: new Date('2026-12-23T15:05:00Z') })).publicaciones, [], 'sin plantilla aprobada no sale');
    // Las plantillas que ya tiene Meta prometen el primer mes de regalo en los tres planes: aunque estén aprobadas, no salen.
    assert.deepEqual((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T15:05:00Z') })).publicaciones, []); assert.equal(mandados.length, 0);
    delete V.PLANTILLA_PUBLICACIONES.vieja;
    assert.deepEqual((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T15:05:00Z') })).publicaciones, ['real11']); V.PLANTILLA_PUBLICACIONES.vieja = true;
    assert.equal((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T15:15:00Z') })).publicaciones.length, 0);
    assert.deepEqual(mandados, [['publicaciones_del_mes', '529994445566', ['Café Real', 'enero', `${V.urlDe(cal.token)}`]]]);
    await q(`UPDATE prospeccion.meses SET abierto_en='2026-12-23T16:00:00Z', visto_en='2026-12-23T16:10:00Z' WHERE negocio_id=$1`, [n.id]);
    assert.equal((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T16:20:00Z') })).planes.length, 0, 'sigue viendo');
    await q(`UPDATE prospeccion.negocios SET ultimo_entrante='2026-12-23T16:05:00Z' WHERE id=$1`, [n.id]);
    assert.deepEqual((await V.pasadaMensajes({ ...deps, prendido: si, ahora: new Date('2026-12-23T16:26:00Z') })).planes, ['real11']);
    assert.equal(mandados.at(-1)[0], 'libre'); assert.match(mandados.at(-1)[2], /tres planes/); assert.doesNotMatch(mandados.at(-1)[2], /van de regalo/);
  });
  await t.test('"Generar propuestas" en un negocio real: con el aviso apagado se manda como hoy; encendido, deja el mensaje para las 9', async () => {
    const Rec = await import('../src/prospectos/recorrido.js'), f = 'gen111';
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, propuestas_aprobadas_en) VALUES ('g9',$1,'restaurante','Mérida','Café Nueve','9994440909','construido','toknueve',$2, now())`, [f, ops]);
    const uno = async () => (await items()).find((i) => i.f === f), r0 = await uno();
    assert.equal(r0.e, 'listos'); assert.ok(!r0.nuevo, 'apagado: sigue "Enviar Propuestas"');
    const no = await post(`/negocios/${f}/pedir`); assert.equal((await no.json()).ok, false); assert.equal((await fila(f)).recorrido, null);
    assert.equal(await A.encendido('aviso9'), false, 'nace apagado');
    await A.cambiar('aviso9', true);
    assert.equal((await uno()).nuevo, 1);
    const si = await (await post(`/negocios/${f}/pedir`)).json(); assert.equal(si.ok, true); assert.match(si.mensaje, /Mañana a las 9 de la mañana te llega un Telegram/);
    let x = await uno(); assert.equal(x.pedido, 'manana'); assert.ok(!x.nuevo); assert.equal(x.e, 'listos', 'pedirlo no lo manda');
    const n = await fila(f); assert.ok(await mes(f), 'se encargó su mes');
    await q(`UPDATE prospeccion.negocios SET recorrido = recorrido || '{"pedido_en":"2026-12-22T20:00:00Z"}' WHERE folio=$1`, [f]);
    const dichos = [], avisar = async (y, m) => dichos.push([y.folio, m]), a9 = new Date('2026-12-23T15:05:00Z'), escritos = async () => [];
    assert.deepEqual((await Rec.avisar9({ ahora: new Date('2026-12-23T14:55:00Z'), avisar, escritos })).faltan, [], 'antes de las 9 no');
    // Incompleto: a la operadora se le dice que todavía no, una vez al día.
    await Rec.avisar9({ ahora: a9, avisar, escritos }); await Rec.avisar9({ ahora: a9, avisar, escritos });
    assert.equal(dichos.length, 1); assert.match(dichos[0][1].join(' '), /Café Nueve todavía no se puede mandar: sus publicaciones van en 0 de 30/);
    // Completo pero sin que nadie lo haya leído: tampoco sale.
    await q(`UPDATE prospeccion.meses SET estado='listo', publicaciones=(SELECT jsonb_agg('{"estado":"lista"}'::jsonb) FROM generate_series(1,30)), calendario='calnueve11' WHERE negocio_id=$1`, [n.id]);
    const d2 = new Date('2026-12-24T15:05:00Z'); await Rec.avisar9({ ahora: d2, avisar, escritos });
    assert.match(dichos[1][1][0], /falta que revises sus publicaciones/);
    assert.equal((await post(`/negocios/${f}/leido`)).ok, false, 'leerlas ya no basta: se revisan en su calendario');
    await q('UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=$1', [n.id]);
    const d3 = new Date('2026-12-25T15:05:00Z'); await Rec.avisar9({ ahora: d3, avisar, escritos }); await Rec.avisar9({ ahora: d3, avisar, escritos });
    assert.equal(dichos.length, 3, 'listo, una sola vez'); assert.match(dichos[2][1][0], /\+52 999 444 0909/);
    assert.equal((dichos[2][1][1].match(/timewins\.site\/p\/gen111\/[a-z0-9]+/g) || []).length, 1); assert.ok(!/calendario/.test(dichos[2][1][1]));
    x = await uno(); assert.equal(x.pedido, 'avisado'); assert.equal(x.e, 'listos');
    // El texto con páginas y publicaciones: igual que antes mientras Meta no lo apruebe; después, el aprobado por Sebastián, en el Telegram y a mano.
    const Y = await import('../src/prospectos/ycloud_config.js'), llave = process.env.YCLOUD_API_KEY, meta = async (status) => { process.env.YCLOUD_API_KEY = 'x'; await Y.refrescarPlantillaExtra(Y.PLANTILLA_PUBS_NOMBRE, { forzar: true, fetchFn: async (u) => new Response(JSON.stringify(/phoneNumbers/.test(u) ? { items: [{ phoneNumber: '525535753914', wabaId: 'w' }] } : { status })) }); if (llave === undefined) delete process.env.YCLOUD_API_KEY; else process.env.YCLOUD_API_KEY = llave; };
    assert.match(dichos[2][1][1], /Vimos que no tienen página web/); await meta('PENDING'); assert.match((await Rec.telegramDe(await fila(f), { fijo: true }))[1], /Vimos que no tienen página web/);
    await meta('APPROVED');
    const nuevo = /^Hola, equipo de Café Nueve\. Soy Yesica, de Intiviso\. Les hicimos propuestas de página web y 30 publicaciones con video para su Facebook e Instagram, con su propio contenido\. Díganos si les gustan las páginas y qué les parecen las publicaciones\. Pueden verlas aquí: https:\/\/timewins\.site\/p\/gen111\/[a-z0-9]{7}\. Al elegir una página, ven enseguida sus 30 publicaciones\.$/;
    assert.match((await Rec.telegramDe(await fila(f), { fijo: true }))[1], nuevo); assert.match((await uno()).texto, /30 publicaciones con video/);
    assert.match((await Rec.telegramDe({ ...await fila(f), asignado_a: 'blanca.banderasrogel95@gmail.com' }, { fijo: true }))[1], /Soy Blanca, de TimeWins\. Les hicimos/);
    await q('UPDATE prospeccion.meses SET revisado_en=NULL WHERE negocio_id=$1', [n.id]); assert.match((await Rec.telegramDe(await fila(f), { fijo: true }))[1], /Vimos que no tienen página web/, 'sin revisar, el negocio todavía no las ve'); await q('UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=$1', [n.id]);
    await post(`/negocios/${f}/ya-lo-mande`); assert.match((await q(`SELECT detalle->>'texto' AS t FROM prospeccion.envios WHERE negocio_id=$1 AND canal='whatsapp'`, [n.id])).rows[0].t, nuevo); await meta('PENDING'); x = await uno(); assert.equal(x.e, 'enviados'); assert.equal(x.mes.puede, null, 'no hay otro mensaje que mandar'); assert.ok((await mes(f)).enviado_en);
    // El de prueba y los que ya se mandaron nunca salen en el aviso.
    await q(`UPDATE prospeccion.negocios SET recorrido='{"pedido_en":"2026-12-20T00:00:00Z"}' WHERE prueba`); await Rec.avisar9({ ahora: new Date('2026-12-26T15:05:00Z'), avisar, escritos }); assert.equal(dichos.length, 3);
    await A.cambiar('aviso9', false);
    // Con una persona atendiéndolo, la liga de antes sigue igual: elegir abre WhatsApp y no hay pasos.
    await q(`UPDATE prospeccion.negocios SET wa_humano=true WHERE folio='real11'`);
    const viejo = await (await sitio('/p/real11')).text(); assert.ok(!/class="rec"/.test(viejo)); assert.match(viejo, /href="\/w\/real11\/1"/);
    assert.equal((await sitio('/r/real11/dominio')).status, 404); assert.equal((await sitio('/r/real11/elegir/1', {})).status, 404); assert.equal((await fila('real11')).opcion_elegida, null);
    for (const r of ['primero', 'pagina']) assert.equal((await sitio(`/r/real11/${r}`, { que: 'pagina' })).headers.get('location'), '/p/real11', 'tenía la pregunta abierta y ya no le toca: no se queda en un error'); assert.equal((await fila('real11')).recorrido, null);
    await q(`UPDATE prospeccion.negocios SET wa_humano=false WHERE folio='real11'`);
    await q(`DELETE FROM prospeccion.negocios WHERE folio=$1`, [f]);
  });
  await t.test('un negocio del scraper con la liga de antes: la pregunta sale solo si ya puede ver sus publicaciones, y al contestar entra al paso a paso', async () => {
    const f = 'scra11', { nombreOperadora } = await import('../src/prospectos/operadora.js'); assert.ok(nombreOperadora);
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones, propuestas_aprobadas_en) VALUES ('g12',$1,'restaurante','Mérida','Café Doce','9994440912','construido','tokdoce',$2, now())`, [f, ops]);
    const n = await fila(f), ve = async (u = '', o = {}) => (await tw.request(`https://timewins.site/p/${f}${u}`, o)).text(), PREGUNTA = /¿Qué prefieres ver primero\?/;
    assert.doesNotMatch(await ve(), PREGUNTA, 'sin mes no se pregunta'); assert.match(await ve(), /href="\/w\/scra11\/1"/);
    // Su mes es de los que nacieron con fechas de enero.
    const pubs = Array.from({ length: 31 }, (_, i) => ({ dia: i + 1, estado: 'lista', imagen: `https://x.mx/${i}.jpg`, texto: `t${i}` })), { token: tk } = await C.guardar({ referencia: `prospecto:${f}:2027-01`, negocio: 'Café Doce', mes: '2027-01', publicaciones: pubs });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario) VALUES ($1,'2027-01','videos',$2,$3)`, [n.id, JSON.stringify(pubs), tk]); assert.doesNotMatch(await ve(), PREGUNTA, 'a medias tampoco');
    await q(`UPDATE prospeccion.meses SET estado='listo', listo_en=now() WHERE negocio_id=$1`, [n.id]); assert.doesNotMatch(await ve(), PREGUNTA, 'ni sin que la operadora las revise');
    assert.equal((await sitio(`/r/${f}/primero`, { que: 'publicaciones' })).headers.get('location'), `/p/${f}`); assert.equal((await fila(f)).recorrido, null, 'no se anota lo que no puede ver');
    await q(`UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=$1`, [n.id]); assert.match(await ve(), PREGUNTA); assert.match(await ve(), /Son 30, listas/);
    await q(`UPDATE prospeccion.meses SET publicaciones=(SELECT jsonb_agg(p) FROM jsonb_array_elements(publicaciones) p WHERE (p->>'dia')::int <= 29) WHERE negocio_id=$1`, [n.id]); assert.doesNotMatch(await ve(), PREGUNTA, 'con 29 no se le ofrecen sus 30'); assert.equal((await sitio(`/r/${f}/primero`, { que: 'publicaciones' })).headers.get('location'), `/p/${f}`);
    await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE negocio_id=$1', [n.id, JSON.stringify(pubs)]);
    for (const [que, valor] of [['opcion_elegida', 2], ['pago_estado', "'pagado'"], ['wa_humano', true], ['baja', true]]) { await q(`UPDATE prospeccion.negocios SET ${que}=${valor} WHERE folio=$1`, [f]); assert.doesNotMatch(await ve(), PREGUNTA, que); await q(`UPDATE prospeccion.negocios SET ${que}=${typeof valor === 'boolean' ? false : 'NULL'} WHERE folio=$1`, [f]); }
    // Alguien del equipo puede pasear por la liga sin contestar por el negocio.
    const eq = { headers: { cookie: 'tw_eq=1' } };
    assert.equal((await tw.request(`https://timewins.site/r/${f}/primero`, { ...eq, method: 'POST', body: new URLSearchParams({ que: 'publicaciones' }) })).headers.get('location'), `${V.urlDe(tk)}?eq=1`, 'y no cuenta como que el negocio las abrió'); assert.equal((await fila(f)).recorrido, null);
    const wa = await tw.request(`https://timewins.site/w/${f}/1`, eq); assert.match(wa.headers.get('location'), /wa\.me/); assert.equal((await fila(f)).opcion_elegida, null, 'el equipo tampoco elige con el botón de WhatsApp');
    assert.equal((await sitio(`/r/${f}/primero`, { que: 'publicaciones' })).headers.get('location'), V.urlDe(tk));
    const r = (await fila(f)).recorrido; assert.equal(r.primero, 'publicaciones'); assert.ok(r.pedido_en && r.avisado_en, 'a la operadora no se le vuelve a avisar'); assert.equal(r.eligio_en, undefined);
    const x = (await items()).find((i) => i.f === f); assert.equal(x.e, 'listos'); assert.ok(!x.pedido, 'Negocios no dice que ya le llegó un mensaje');
    // Ya en la liga única, el equipo sigue sin poder elegir por él.
    for (const [r, b] of [[`elegir/1`, {}], ['pagina', null], ['dominio', { despues: 1 }]]) { const y = await tw.request(`https://timewins.site/r/${f}/${r}`, { ...eq, ...(b ? { method: 'POST', body: new URLSearchParams(b) } : {}) }); if (r === 'elegir/1') assert.match(await y.text(), /Este botón es del negocio/); }
    assert.deepEqual((await fila(f)).recorrido, r, 'nada cambió'); assert.equal((await fila(f)).opcion_elegida, null); assert.equal((await C.leer(tk)).inicio, null);
    const h = await (await app.request(`/calendario/${tk}`)).text(); assert.ok(!/enero|id="planes"/i.test(h), 'por número y sin planes todavía'); assert.equal((h.match(/class="dia" data-i/g) || []).length, 30, 'son 30, no los 31 de enero');
    assert.match(await (await app.request(`/calendario/${tk}?eq=1`)).text(), /enero/, 'el equipo las ve como están guardadas');
    // Entra directo a una página desde otra liga y la elige sin pasar por el botón: sus publicaciones no se le esconden.
    assert.equal((await sitio(`/r/${f}/elegir/1`, {})).headers.get('location'), V.urlDe(tk)); assert.equal((await C.leer(tk)).inicio, F.fechaLocal(new Date())); assert.equal((await fila(f)).recorrido.primero, 'pagina');
    const eligio = (await fila(f)).recorrido.eligio_en; await sitio(`/r/${f}/primero`, { que: 'publicaciones' }); assert.equal((await fila(f)).recorrido.primero, 'pagina', 'con su página elegida ya no cambia'); assert.ok(eligio);
    await tw.request(`https://timewins.site/r/${f}/dominio`, { ...eq, method: 'POST', body: new URLSearchParams({ despues: 1 }) }); assert.ok(!(await fila(f)).recorrido.dominio_en && !(await fila(f)).recorrido.pubs_en, 'ni el dominio');
    await q(`UPDATE prospeccion.negocios SET recorrido = recorrido - 'eligio_en', opcion_elegida=NULL WHERE folio=$1`, [f]);
    // Con 29 ya no se le ofrece verlas antes; si se rehacen algunas con sus fotos, sí: ve las 30 de antes.
    const OFRECE = /Ver primero mis publicaciones<\/button>/; assert.match(await ve('?elegir=1'), OFRECE);
    await q(`UPDATE prospeccion.meses SET publicaciones=(SELECT jsonb_agg(p) FROM jsonb_array_elements(publicaciones) p WHERE (p->>'dia')::int <= 29) WHERE negocio_id=$1`, [n.id]); assert.doesNotMatch(await ve('?elegir=1'), OFRECE, 'un botón que no haría nada');
    await q(`UPDATE prospeccion.meses SET estado='videos', fotos_dueno='{"usadas_a":["1"]}' WHERE negocio_id=$1`, [n.id]); assert.match(await ve('?elegir=1'), OFRECE); assert.equal((await sitio(`/r/${f}/primero`, { que: 'publicaciones' })).headers.get('location'), V.urlDe(tk));
    // Las abrió y volvió a sus páginas con Atrás: ya las vio, sigue el dominio.
    await q('UPDATE prospeccion.meses SET abierto_en=now() WHERE negocio_id=$1', [n.id]); assert.match(await ve('?elegir=1'), /Después escoges tu dominio y tu plan/); assert.equal((await sitio(`/r/${f}/elegir/1`, {})).headers.get('location'), `/r/${f}/dominio`);
    // Con el aviso de las 9, la operadora lo puede pedir aunque el negocio ya haya contestado, y no se borra lo que eligió.
    const Rec = await import('../src/prospectos/recorrido.js'), antes = (await fila(f)).recorrido; await Rec.pedir(await fila(f), { por: 'y' }); const luego = (await fila(f)).recorrido; assert.equal(luego.avisado_en, null); assert.equal(luego.pedido_por, 'y'); assert.equal(luego.eligio_en, antes.eligio_en); assert.equal(luego.primero, 'publicaciones');
    await q(`UPDATE prospeccion.meses SET estado='listo', fotos_dueno='{}', abierto_en=NULL, publicaciones=$2 WHERE negocio_id=$1`, [n.id, JSON.stringify(pubs)]); await q(`UPDATE prospeccion.negocios SET recorrido = recorrido - 'eligio_en', opcion_elegida=NULL WHERE folio=$1`, [f]);
    // Si se le quitan las publicaciones mientras se corrigen, sigue con sus páginas.
    await q(`UPDATE prospeccion.meses SET revisado_en=NULL WHERE negocio_id=$1`, [n.id]); const sin = await ve(); assert.match(sin, /Me gusta esta<\/button>/); assert.match(sin, /Estamos terminando tus publicaciones y las vas a ver en esta misma liga\./);
    await q(`DELETE FROM prospeccion.negocios WHERE folio=$1`, [f]);
  });
  await t.test('dominios: guarda la búsqueda, revisa el que no salió en ella y no deja uno ocupado ni caro', async () => {
    const Rec = await import('../src/prospectos/recorrido.js'); let n = await fila('real11'), veces = 0;
    const buscar = async (que) => { veces++; return que === 'otro' ? { opciones: [{ dominio: 'otro.mx' }], pedidoNoLibre: ['otro.com'] } : { opciones: [{ dominio: 'cafereal.com' }] }; };
    assert.deepEqual((await Rec.opcionesDominio(n, { buscar })).opciones, ['cafereal.com']); n = await fila('real11');
    await Rec.opcionesDominio(n, { buscar }); assert.equal(veces, 1, 'no busca dos veces lo mismo');
    assert.deepEqual(await Rec.opcionesDominio(n, { idea: 'otro', buscar }), { opciones: ['otro.mx'], ocupados: ['otro.com'], aparte: [] });
    assert.match(Rec.listaDominios(n, '', { opciones: ['mare.online'], ocupados: [], aparte: ['mare.com'] }, { idea: 'mare.com' }), /mare\.com no entra en el regalo\. Estos sí\./);
    const cabe = (p) => p < 20;
    assert.match((await Rec.elegirDominio(n, 'x.com', { cotizar: async () => { throw Object.assign(new Error('x'), { codigo: 'no_disponible' }); }, cabe })).motivo, /ya está ocupado/);
    assert.equal((await Rec.elegirDominio(n, 'x.com', { cotizar: async () => ({ precio: 90 }), cabe })).ok, false);
    assert.equal((await fila('real11')).dominio_elegido, null);
    assert.equal((await Rec.elegirDominio(n, 'x.com', { cotizar: async () => ({ precio: 9 }), cabe })).ok, true); assert.equal((await fila('real11')).dominio_elegido, 'x.com');
    await q(`UPDATE prospeccion.negocios SET dominio_elegido=NULL, recorrido=NULL WHERE folio='real11'`);
  });
  await t.test('mandar la liga del calendario desde WhatsApp no apaga a Ari', async () => {
    const eco = (texto, id) => ({ type: 'whatsapp.smb.message.echoes', whatsappMessage: { wamid: id, from: '+525535753914', to: '+529994445566', type: 'text', text: { body: texto } } });
    const deps = { atender: async () => {}, avisar: async (_, l) => avisos.push(l.join(' ')), segundoPlano: (f) => f() };
    if (W.leerSaliente(eco('x', 'a'))) {
      assert.equal((await W.entrante(eco(`Vean ${V.urlDe(cal.token)}`, 'w1'), deps)).venta, true);
      assert.equal((await fila('real11')).wa_humano, false);
      await W.entrante(eco('Hola, soy Yesica', 'w2'), deps);
      assert.equal((await fila('real11')).wa_humano, true, 'un mensaje a mano sí la apaga');
    } else assert.fail('el eco de prueba ya no tiene la forma que lee leerSaliente');
  });
  await t.test('al cambiar la oferta, solo quien ya había elegido mes a mes conserva su mes gratis, y se marca una sola vez', async () => {
    const quienes = async () => (await q('SELECT folio FROM prospeccion.negocios WHERE mes_gratis_prometido ORDER BY folio')).rows.map((r) => r.folio), antes = (await mes('real11')).plan;
    await q('ALTER TABLE prospeccion.negocios DROP COLUMN mes_gratis_prometido'); await q(`UPDATE prospeccion.meses SET plan='mes' WHERE negocio_id=$1`, [n.id]);
    await (await import('../src/mes/venta.js?arranque=1')).migrarVenta(); assert.deepEqual(await quienes(), ['real11']);
    await q(`UPDATE prospeccion.negocios SET pago_estado='liga_enviada', plan_clave='mes' WHERE folio='gen111'`);
    await (await import('../src/mes/venta.js?arranque=2')).migrarVenta(); assert.deepEqual(await quienes(), ['real11'], 'el que elige después del cambio no entra');
    await q('UPDATE prospeccion.meses SET plan=$2 WHERE negocio_id=$1', [n.id, antes]); await q('UPDATE prospeccion.negocios SET mes_gratis_prometido=false'); await q(`UPDATE prospeccion.negocios SET pago_estado=NULL, plan_clave=NULL WHERE folio='gen111'`);
  });
  await t.test('cobro encendido: cada plan abre un pago con su monto y las ligas del calendario', async () => {
    const pedidos = [], crear = async (cuerpo, llave) => { pedidos.push([cuerpo, llave]); return { id: `cs_${pedidos.length}`, url: 'https://checkout.stripe.com/x' }; };
    await A.cambiar('cobro_planes', true);
    const c = await C.leer(cal.token);
    for (const [p, visto] of [['mes', 600], ['trimestre', 1350], ['anio', 4320]]) assert.equal((await V.pagar(c, p, { crear, visto })).url, 'https://checkout.stripe.com/x');
    const [m, tri, anio] = pedidos.map((x) => x[0]);
    assert.equal(m.mode, 'subscription'); assert.equal(m.line_items[0].price_data.unit_amount, 60000); assert.equal(m.subscription_data.trial_period_days, undefined, 'se cobra hoy'); assert.equal(m.metadata.mes_gratis, '0'); assert.deepEqual(m.line_items[0].price_data.recurring, { interval: 'month' }); assert.match(m.line_items[0].price_data.product_data.description, /^Se cobra hoy y luego cada mes en la misma fecha/);
    { // A quien ya había elegido mes a mes con el mes gratis se le respeta: la página se lo dice y Stripe no le cobra hoy.
      await q('UPDATE prospeccion.negocios SET mes_gratis_prometido=true WHERE id=$1', [n.id]); const g = []; await V.pagar(c, 'mes', { crear: async (x) => { g.push(x); return { id: 'cs_g', url: 'x' }; }, anotar: false });
      assert.ok(g[0].subscription_data.trial_period_days >= 30); assert.equal(g[0].metadata.mes_gratis, '1'); await q('UPDATE prospeccion.negocios SET mes_gratis_prometido=false WHERE id=$1', [n.id]);
    }
    assert.equal(tri.mode, 'payment'); assert.equal(tri.line_items[0].price_data.unit_amount, 135000); assert.equal(anio.line_items[0].price_data.unit_amount, 432000);
    for (const x of [m, tri, anio]) { assert.equal(x.client_reference_id, `pro_${n.id}`); assert.equal(x.success_url, `${V.urlDe(cal.token)}/listo`); }
    const antes = pedidos.length; await V.pagar(c, 'anio', { crear, ahora: new Date(), visto: 4320 }); assert.equal(pedidos[antes][1], pedidos[2][1], 'tocar dos veces es el mismo pago');
    mira = { operador: true, equipo: true };
    assert.match(await (await app.request(`/calendario/${cal.token}/pagar/anio`)).text(), /Vista del equipo/); assert.match(await (await app.request(`/calendario/${cal.token}`)).text(), /class="equipo"/, 'en un negocio real la sesión sí es del equipo'); mira = { operador: false, equipo: false };
    // La comprobación en un calendario real usa ese mismo camino, sin dejar rastro en el negocio, y cierra lo que abre.
    const antesN = JSON.stringify(await fila('real11')), sesiones = new Map(), cerradas = [], porLlave = new Map(), E = await import('../src/mes/encender_cobro.js');
    const stripe = { crearSesion: async (x, k) => { if (porLlave.has(k)) { assert.deepEqual(porLlave.get(k)[0], x, 'misma llave, mismo contenido'); return porLlave.get(k)[1]; } const s1 = { id: `cs_r${sesiones.size}`, url: 'https://checkout.stripe.com/c/x' }; sesiones.set(s1.id, x); porLlave.set(k, [x, s1]); return s1; },
      obtenerCheckout: async (i) => { const x = sesiones.get(i); return { livemode: true, amount_total: x.subscription_data?.trial_period_days ? 0 : x.line_items[0].price_data.unit_amount }; }, vencerSesion: async (i) => cerradas.push(i) };
    const res = await E.comprobarCalendario(c, { stripe, ahora: new Date('2026-12-23T18:20:00Z'), log: () => {} });
    assert.deepEqual(res.map((x) => [x.plan, x.ok, x.hoy]), [['mes', true, 600], ['trimestre', true, 1350], ['anio', true, 4320]]); assert.equal(cerradas.length, 3); assert.equal(sesiones.size, 3, 'el segundo toque no abre otro pago');
    for (const x of sesiones.values()) assert.ok(!JSON.stringify(x).includes(`pro_${n.id}`) && !JSON.stringify(x).includes('negocio_id'));
    assert.equal(JSON.stringify(await fila('real11')), antesN, 'el negocio queda igual');
    await A.cambiar('cobro_planes', false);
    assert.equal((await E.comprobarCalendario(c, { stripe, log: () => {} })).some((x) => x.ok), false, 'apagado, ninguno abre Stripe');
  });
  await t.test('pago confirmado de 1 año: hasta cuándo, qué se le dice, y dos veces el mismo aviso no repite', async () => {
    const textos = [], enviar = async (_, x) => textos.push(x), avisar = async (_, l) => avisos.push(l.join(' '));
    const ev = { type: 'checkout.session.completed', livemode: false, created: Date.parse('2026-12-23T18:00:00Z') / 1000, data: { object: { client_reference_id: `pro_${n.id}`, currency: 'mxn', amount_total: 432000, payment_status: 'paid', subscription: null, metadata: { plan: 'anio', meses: '12', mensual: '300' } } } };
    // Con OXXO primero llega "completado" sin pagar y días después el pago: activa hasta que entra el dinero.
    assert.ok((await S.procesarPagoProspecto({ ...ev, data: { object: { ...ev.data.object, payment_status: 'unpaid' } } }, { avisar, enviar })).ignorado);
    assert.equal((await S.procesarPagoProspecto({ ...ev, type: 'checkout.session.async_payment_succeeded' }, { avisar, enviar })).ok, true);
    assert.equal((await S.procesarPagoProspecto(ev, { avisar, enviar })).repetido, true);
    const x = await fila('real11');
    assert.equal(x.plan_clave, 'anio'); assert.equal(new Date(x.plan_hasta).toISOString().slice(0, 10), '2028-02-01', 'enero de regalo y luego 12 meses');
    assert.equal(textos.length, 1); assert.match(textos[0], /2028/); assert.match(avisos.at(-1), /1 año, un solo pago/);
  });
  await t.test('publicar: apagado no sale nada; encendido, la de hoy o la más vieja que falte, una por día', async () => {
    await q(`UPDATE prospeccion.negocios SET publicador_cliente_id='c1', redes_conectadas_en=now() WHERE id=$1`, [n.id]);
    const pedidos = [], pedir = async (ruta, b) => { pedidos.push([ruta, b]); return ruta.endsWith('listar') ? { conexiones: [{ id: 'fb', red: 'facebook', estado: 'activa' }, { id: 'ig', red: 'instagram', estado: 'inactiva' }] } : { publicaciones: [{ id: 'p1' }] }; };
    for (const d of [3, 5, 20]) await C.decidir(cal.token, { dia: d, que: 'aprobar' });
    const en = (f, prendido = async () => true) => Pub.pasadaPublicar({ ahora: new Date(f), prendido, pedir, avisar: async () => {} });
    assert.deepEqual(await en('2027-01-05T18:00:00Z', async () => false), []);
    assert.deepEqual(await en('2027-01-02T18:00:00Z'), [], 'nada de días que no han llegado');
    assert.deepEqual(await en('2027-01-05T15:00:00Z'), [], 'antes de las 11 no');
    assert.equal((await en('2027-01-05T18:00:00Z'))[0].dia, 5, 'la de hoy primero');
    assert.deepEqual(await en('2027-01-05T19:00:00Z'), [], 'una por día');
    assert.equal((await en('2027-01-06T18:00:00Z'))[0].dia, 3, 'luego la que se quedó atrás');
    const b = pedidos.find(([r]) => r.endsWith('publicaciones'))[1];
    assert.deepEqual(b.conexion_ids, ['fb']); assert.equal(b.medios[0].tipo, 'video'); assert.equal(b.directa, true); assert.equal(b.texto, 'T5');
  });
  await t.test('al cliente se le encarga el mes que sigue desde el día 20', async () => {
    assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-10T18:00:00Z') }), []);
    assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-21T18:00:00Z') }), ['real11']);
    assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-22T18:00:00Z') }), []);
  });
  await t.test('una sola red en un negocio real: manda lo que pagó, y solo sale en esa', async () => {
    const B = await import('../src/prospectos/bienvenida.js'), f = 'una111', pub = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `U${i + 1}` }));
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) VALUES ('g10',$1,'restaurante','Mérida','Café Uno','9994440910','construido','tokuno',$2)`, [f, ops]);
    const u = await fila(f), k = await C.guardar({ referencia: `prospecto:${f}:2027-01`, negocio: 'Café Uno', mes: '2027-01', publicaciones: pub });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en) VALUES ($1,'2027-01','listo',$2,$3,now(),now())`, [u.id, JSON.stringify(pub.map((p) => ({ ...p, estado: 'lista' }))), k.token]);
    const c = await C.leer(k.token), dichos = [], textos = [], avisar = async (_, l) => dichos.push(l.join(' ')), enviar = async (_, x) => textos.push(x);
    // Con el cobro apagado se le dice al equipo cuál red.
    await V.alEvento(c, { tipo: 'plan', plan: 'una_facebook' }, { avisar }); assert.match(dichos[0], /una sola red, Facebook \(\$300\)/);
    await A.cambiar('cobro_planes', true);
    const abiertos = [], crear = async (x, llave) => { abiertos.push([x, llave]); return { id: `cs_u${abiertos.length}`, url: 'https://checkout.stripe.com/u' }; };
    for (const p of ['una_facebook', 'una_instagram', 'mes']) assert.ok((await V.pagar(c, p, { crear })).url);
    const [fb, ig, dos] = abiertos.map((x) => x[0]);
    assert.deepEqual([fb, ig, dos].map((x) => [x.mode, x.line_items[0].price_data.unit_amount, x.metadata.redes, x.metadata.red]), [['subscription', 30000, '1', 'facebook'], ['subscription', 30000, '1', 'instagram'], ['subscription', 60000, '2', undefined]]);
    assert.deepEqual(ig.line_items[0].price_data.recurring, { interval: 'month' }); assert.equal(ig.subscription_data.trial_period_days, undefined, 'se cobra hoy, igual que el de $600'); assert.equal(new Set(abiertos.map((x) => x[1])).size, 3);
    let x = await fila(f); assert.deepEqual([x.redes_pago, x.red_pago, x.plan_clave], [2, null, 'mes'], 'lo último que tocó fue el de $600');
    await A.cambiar('cobro_planes', false);
    // Pero pagó el de $300 en Instagram, que había dejado abierto.
    const ev = { type: 'checkout.session.completed', livemode: false, created: Date.parse('2026-12-28T18:00:00Z') / 1000, data: { object: { client_reference_id: `pro_${u.id}`, currency: 'mxn', amount_total: 30000, payment_status: 'paid', subscription: 'sub_u', metadata: ig.metadata } } };
    assert.equal((await S.procesarPagoProspecto(ev, { avisar, enviar })).ok, true);
    x = await fila(f); assert.deepEqual([x.pago_estado, x.redes_pago, x.red_pago, x.plan_clave, x.suscripcion_id], ['pagado', 1, 'instagram', 'mes', 'sub_u']); assert.match(dichos.at(-1), /PAGÓ: \$300.*solo en Instagram/);
    // Conectó solo su Facebook: no sale nada ni se gasta la del día; al equipo se le dice qué falta.
    await q(`UPDATE prospeccion.negocios SET publicador_cliente_id='cu', publicar_estado='prueba' WHERE id=$1`, [u.id]); process.env.PROSPECCION_WEBHOOK_CLAVE = 'w';
    const crypto = await import('node:crypto'), llega = async (conexiones) => { const b = JSON.stringify({ evento: 'conexion.conectada', datos: { cliente_id: 'cu', nuevas: 'activa', conexiones } }); return B.webhookPublicador(b, crypto.createHmac('sha256', B.secretoWebhook(u.id)).update(b).digest('hex'), { avisar, enviar, encendida: false }); };
    let conexiones = [{ id: 'fb', red: 'facebook', nombre: 'Uno', estado: 'activa' }];
    assert.equal((await llega(conexiones)).status, 200); assert.match(dichos.at(-1), /Su plan es solo de Instagram y todavía no está conectado/);
    const pedidos = [], pedir = async (ruta, b) => { pedidos.push([ruta, b]); return ruta.endsWith('listar') ? { conexiones } : { publicaciones: [{ id: 'p1' }] }; }, en = (d) => Pub.publicarUna({ ...x, publicador_cliente_id: 'cu' }, { ahora: new Date(d), pedir, avisar });
    for (const d of [5, 6]) await C.decidir(k.token, { dia: d, que: 'aprobar' });
    assert.deepEqual(await en('2027-01-05T18:00:00Z'), { nada: true }); assert.ok(!pedidos.some(([r]) => r.endsWith('publicaciones'))); assert.equal((await C.leer(k.token)).decisiones[5].publicada_en, undefined);
    // Con las dos conectadas, sale solo en Instagram.
    conexiones = [...conexiones, { id: 'ig', red: 'instagram', usuario: '@uno', estado: 'activa' }]; await llega(conexiones); assert.match(dichos.at(-1), /solo se publica en su Instagram/);
    assert.equal((await en('2027-01-05T18:00:00Z')).dia, 5); assert.deepEqual(pedidos.find(([r]) => r.endsWith('publicaciones'))[1].conexion_ids, ['ig']);
    // Si luego pasa al de dos redes, sale en las dos.
    Object.assign(x, { redes_pago: 2, red_pago: null }); assert.equal((await en('2027-01-06T18:00:00Z')).dia, 6); assert.deepEqual(pedidos.filter(([r]) => r.endsWith('publicaciones'))[1][1].conexion_ids, ['fb', 'ig']);
    delete process.env.PROSPECCION_WEBHOOK_CLAVE; await q('DELETE FROM prospeccion.negocios WHERE folio=$1', [f]).catch(() => {});
  });
  await t.test('nada salió a internet hacia WhatsApp, Stripe ni redes', () => { assert.deepEqual(salio.filter((u) => /ycloud|stripe|publicador|telegram|leadconnector|graph\.facebook/.test(u)), []); });
});
