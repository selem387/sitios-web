// El descuento de los planes dura solo el día en que el negocio los ve (30-dic-2026), de punta a punta con Postgres (PRUEBAS_PG_URL) y un Stripe
// falso que cumple las reglas del de verdad: no deja vencer una sesión antes de 30 minutos ni cobrar una vencida. Nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Precios del día', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('preciosdia'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'dia-'));
  process.env.DATA_DIR = datos; process.env.URL_CLIENTES = 'https://websites.timewins.ai'; process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  process.env.PROSPECCION_GHL_EMBUDO = '0'; delete process.env.YCLOUD_API_KEY; delete process.env.STRIPE_SECRET_KEY;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/panel/sitios.js')).migrarPanel();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'), V = await import('../src/mes/venta.js'), C = await import('../src/calendario/index.js'), L = await import('../src/mes/ligas_del_dia.js'), S = await import('../src/prospectos/vendedora.js'), A = await import('../src/prospectos/automaticos.js'), E = await import('../src/mes/encender_cobro.js');
  await N.migrarNegocios(); await V.migrarVenta(); await (await import('../src/prospectos/whatsapp.js')).migrarWhatsapp(); await (await import('../src/prospectos/recorrido.js')).migrarRecorrido();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });

  const pubs = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, imagen: `https://x.example/${i}.jpg`, texto: `Texto ${i}` }));
  const nace = async (folio, extra = {}) => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, propuestas_aprobadas_en) VALUES ($1,$1,'cafeteria','Mérida',$2,'9994445566','construido',$1,now())`, [folio, `Café ${folio}`]);
    for (const [k, v] of Object.entries(extra)) await q(`UPDATE prospeccion.negocios SET ${k}=$2 WHERE folio=$1`, [folio, v]);
    const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: `Café ${folio}`, mes: '2027-01', publicaciones: pubs });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en) SELECT id, '2027-01', 'listo', $2, $3, now(), now() FROM prospeccion.negocios WHERE folio=$1`, [folio, JSON.stringify(pubs.map((p) => ({ ...p, estado: 'lista' }))), token]);
    return token;
  };
  const fila = async (f) => (await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f])).rows[0], desde = async (f) => { const d = (await fila(f)).planes_desde; return d && new Date(d).toISOString(); };
  const ponDesde = (f, d) => q('UPDATE prospeccion.negocios SET planes_desde=$2 WHERE folio=$1', [f, d]);
  const { Hono } = await import('hono'), app = new Hono();
  let mira = { operador: false, equipo: false };
  C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } },
    { cuentaDe: async () => null, mira: async (c) => (c.req.query('eq') === '1' ? { operador: false, equipo: true } : mira), mismoSitio: () => true });
  const ve = async (r) => (await app.request(r)).text(), manda = async (tk, b) => (await app.request(`/calendario/${tk}/evento`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json();
  const precios = (h) => Object.fromEntries([...h.matchAll(/data-plan="(\w+)" data-total="(\d+)"/g)].map((x) => [x[1], Number(x[2])]));

  /** Stripe, con su reloj. */
  const stripe = { reloj: null, sesiones: new Map(), llaves: new Map(), caido: false,
    async crearSesion(c, k) {
      const s = this.reloj.getTime() / 1000;
      if (this.llaves.has(k)) { const [x, r] = this.llaves.get(k); assert.deepEqual(x, c, 'misma llave, mismo contenido'); return r; }
      assert.ok(c.expires_at - s >= 1800, `Stripe pide al menos 30 minutos y van ${(c.expires_at - s) / 60}`); assert.ok(c.expires_at - s <= 86400);
      const r = { id: `cs_${this.sesiones.size + 1}`, url: `https://checkout.stripe.com/c/${this.sesiones.size + 1}` }; this.sesiones.set(r.id, { c, estado: 'open' }); this.llaves.set(k, [c, r]); return r;
    },
    estado(id) { const x = this.sesiones.get(id); if (x.estado === 'open' && this.reloj.getTime() / 1000 >= x.c.expires_at) x.estado = 'expired'; return x.estado; },
    async vencerSesion(id) { if (this.caido) throw new Error('Stripe no contesta'); if (this.estado(id) !== 'open') throw new Error('Only Checkout Sessions with a status in ["open"] can be expired.'); this.sesiones.get(id).estado = 'expired'; return {}; },
    async obtenerCheckout(id) { if (this.caido) throw new Error('Stripe no contesta'); const x = this.sesiones.get(id); return { status: this.estado(id), livemode: true, currency: 'mxn', amount_total: x.c.line_items[0].price_data.unit_amount }; } };
  const paga = async (tk, plan, cuando, visto) => { stripe.reloj = new Date(cuando); const r = await V.pagar(await C.leer(tk), plan, { crear: (...x) => stripe.crearSesion(...x), ahora: stripe.reloj, visto }); return { ...r, id: r.url?.startsWith('https://checkout') ? `cs_${r.url.split('/').at(-1)}` : null }; };
  const monto = (id) => stripe.sesiones.get(id).c.line_items[0].price_data.unit_amount / 100;
  const cierra = async (cuando) => { stripe.reloj = new Date(cuando); return L.cerrarVencidas({ ahora: stripe.reloj, stripe, espera: async (ms) => { stripe.reloj = new Date(+stripe.reloj + ms); } }); };
  await A.cambiar('cobro_planes', true);

  await t.test('su día empieza al ver los planes, no antes; el equipo no lo arranca y volver a verlos no lo mueve', async () => {
    const tk = await nace('dia111');
    assert.deepEqual(precios(await ve(`/calendario/${tk}`)), { anio: 4320, trimestre: 1350, mes: 600 });
    await manda(tk, { tipo: 'abierto' }); await manda(tk, { tipo: 'dia', dia: 1 }); assert.equal(await desde('dia111'), null, 'abrir la liga y ver publicaciones no lo arranca');
    mira = { operador: true, equipo: true }; await manda(tk, { tipo: 'planes' }); await manda(tk, { tipo: 'plan', plan: 'anio', total: 4320 }); await ve(`/calendario/${tk}/pagar/anio?t=4320`);
    mira = { operador: false, equipo: false }; await ve(`/calendario/${tk}?eq=1`); await ve(`/calendario/${tk}/pagar/anio?t=4320&eq=1`);
    assert.equal(await desde('dia111'), null, 'el equipo no lo arranca'); assert.equal((await C.leer(tk)).planes_vistos, null); assert.equal((await C.leer(tk)).plan, null);
    const antes = Date.now(); await manda(tk, { tipo: 'planes' }); const d = await desde('dia111'); assert.ok(Date.parse(d) >= antes - 1000 && Date.parse(d) <= Date.now() + 1000);
    await ponDesde('dia111', '2026-12-30T17:00:00Z'); await manda(tk, { tipo: 'planes' }); await manda(tk, { tipo: 'abierto' }); assert.equal(await desde('dia111'), '2026-12-30T17:00:00.000Z', 'volver a verlos no lo reinicia');
    // Otro mes, con otro calendario, del mismo negocio: tampoco.
    const { token: otro } = await C.guardar({ referencia: 'prospecto:dia111:2027-02', negocio: 'Café', mes: '2027-02', publicaciones: pubs.slice(0, 28) });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, revisado_en) SELECT id, '2027-02', 'listo', '[]', $1, now(), now() FROM prospeccion.negocios WHERE folio='dia111'`, [otro]);
    await ponDesde('dia111', new Date(Date.now() - 86400e3)); await manda(otro, { tipo: 'planes' });
    for (const k of [tk, otro]) { const h = await ve(`/calendario/${k}`); assert.deepEqual(precios(h), { anio: 7200, trimestre: 1800, mes: 600 }); assert.match(h, /fue solo por el día en que viste los planes/); assert.doesNotMatch(h, /Precio de hoy|Mañana cuesta|4,320|1,350|más conviene/); }
  });

  await t.test('la página y Stripe piden lo mismo, segundo a segundo alrededor de la medianoche', async () => {
    const tk = await nace('med111'), vio = '2026-12-30T17:00:00Z'; await ponDesde('med111', vio);
    for (const [cuando, anio, tri] of [['2026-12-30T17:00:05Z', 4320, 1350], ['2026-12-31T05:59:59Z', 4320, 1350], ['2026-12-31T06:00:00Z', 7200, 1800], ['2027-01-15T18:00:00Z', 7200, 1800]]) {
      const o = V.ofertaDe(await fila('med111'), { ahora: new Date(cuando) }), h = (await import('../src/calendario/pagina.js')).paginaPlan(await C.leer(tk), o.planes, { oferta: o }), p = precios(h);
      assert.deepEqual([p.anio, p.trimestre, p.mes], [anio, tri, 600], cuando);
      for (const k of ['anio', 'trimestre', 'mes']) { const r = await paga(tk, k, cuando, p[k]); assert.equal(monto(r.id), p[k], `${cuando} ${k}: Stripe pide lo que dice la página`); }
      const [a, b] = [await paga(tk, 'anio', cuando, anio), await paga(tk, 'anio', cuando, anio)]; assert.equal(a.id, b.id, 'tocar dos veces abre el mismo pago');
    }
    // Página abierta desde antes de la medianoche (o de antes de este cambio, $3,600 o sin decir cuánto): no se abre un pago distinto del que ve.
    const abiertas = stripe.sesiones.size, eligio = (await fila('med111')).pago_sesion;
    for (const visto of [4320, 3600, null, 'x']) { const r = await paga(tk, 'anio', '2026-12-31T06:00:01Z', visto); assert.match(r.url, new RegExp(`^/calendario/${tk}\\?v=\\d+#planes$`), String(visto)); }
    const r = await paga(tk, 'anio', '2026-12-30T18:00:00Z', 3600); assert.match(r.url, /#planes$/, 'el primer día tampoco se cobra otra cosa que la vista');
    assert.equal(stripe.sesiones.size, abiertas); assert.equal((await fila('med111')).pago_sesion, eligio);
    // Por la página: el evento con el precio de ayer regresa a los planes y no cuenta como elegido; con el de hoy, abre el pago.
    await ponDesde('med111', new Date(Date.now() - 86400e3)); await q(`UPDATE calendarios SET plan=NULL WHERE token=$1`, [tk]).catch(() => {});
    assert.match((await manda(tk, { tipo: 'plan', plan: 'anio', total: 4320 })).pago, /\?v=\d+#planes$/); assert.equal((await C.leer(tk)).plan, null);
    assert.equal((await manda(tk, { tipo: 'plan', plan: 'anio', total: 7200 })).pago, `/calendario/${tk}/pagar/anio?t=7200`); assert.equal((await C.leer(tk)).plan, 'anio');
    assert.equal((await app.request(`/calendario/${tk}/pagar/anio?t=4320`)).status, 303);
  });

  await t.test('las ligas con descuento se acaban a la medianoche: unas las vence Stripe y las de la última media hora el servidor', async () => {
    const tk = await nace('lig111'), fin = Date.parse('2026-12-31T06:00:00Z') / 1000; await ponDesde('lig111', '2026-12-30T17:00:00Z');
    const vence = (r) => stripe.sesiones.get(r.id).c.expires_at;
    const tarde = await paga(tk, 'anio', '2026-12-30T23:10:00Z', 4320); assert.equal(vence(tarde), fin, 'a media tarde: Stripe la vence a la medianoche');
    const justo = await paga(tk, 'trimestre', '2026-12-31T05:29:00Z', 1350); assert.equal(vence(justo), fin);
    const ultima = await paga(tk, 'anio', '2026-12-31T05:29:01Z', 4320); assert.equal(vence(ultima), fin + 31 * 60, 'Stripe no la deja vencer antes de 30 minutos');
    const pagada = await paga(tk, 'trimestre', '2026-12-31T05:59:30Z', 1350), mes = await paga(tk, 'mes', '2026-12-31T05:59:40Z'); assert.notEqual(pagada.id, justo.id);
    stripe.sesiones.get(pagada.id).estado = 'complete';
    assert.deepEqual(await cierra('2026-12-31T05:59:45Z'), [], 'antes de la medianoche no se cierra ninguna'); assert.equal(stripe.estado(ultima.id), 'open');
    // Stripe no contesta justo a la medianoche: se intenta otra vez, sin darla por cerrada.
    stripe.caido = true; assert.deepEqual(await cierra('2026-12-31T06:00:01Z'), []); stripe.caido = false; assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.ligas_del_dia l JOIN prospeccion.negocios n ON n.id=l.negocio_id WHERE n.folio='lig111' AND cerrada_en IS NULL`)).rows[0].c, 4);
    const r = await cierra('2026-12-31T06:00:10Z'), como = Object.fromEntries(r.map((x) => [x.sesion, x.como]));
    assert.equal(como[ultima.id], 'cerrada'); assert.equal(como[pagada.id], 'pagada', 'la que ya pagó no se toca'); assert.equal(como[tarde.id], 'vencida'); assert.equal(como[justo.id], 'vencida');
    for (const x of [tarde, justo, ultima]) assert.equal(stripe.estado(x.id), 'expired'); assert.equal(stripe.estado(mes.id), 'open', 'el mensual no cambia de precio: sigue abierta');
    assert.deepEqual(await cierra('2026-12-31T06:00:20Z'), [], 'una sola vez');
    // La que falta por segundos se espera, para no cerrarla ni antes ni una vuelta después.
    await ponDesde('lig111', '2027-01-05T17:00:00Z'); const z = await paga(tk, 'anio', '2027-01-06T05:50:00Z', 4320); assert.deepEqual(await cierra('2027-01-06T05:59:53Z'), [{ sesion: z.id, como: 'cerrada' }]); assert.equal(stripe.reloj.toISOString(), '2027-01-06T06:00:00.000Z');
    // Al otro día la liga nueva es a precio normal, dura lo de siempre y no se cierra a la medianoche.
    const n = await paga(tk, 'anio', '2027-01-06T18:00:00Z', 7200); assert.equal(monto(n.id), 7200); assert.equal(vence(n), Date.parse('2027-01-07T17:00:00Z') / 1000); assert.deepEqual(await cierra('2027-01-07T06:00:10Z'), []);
  });

  await t.test('si no se puede apuntar la liga para cerrarla, no se entrega', async () => {
    const tk = await nace('apu111'); await ponDesde('apu111', '2026-12-30T17:00:00Z'); await q('ALTER TABLE prospeccion.ligas_del_dia RENAME TO x_ligas');
    await assert.rejects(paga(tk, 'anio', '2026-12-30T18:00:00Z', 4320)); assert.equal((await fila('apu111')).pago_estado, null); await q('ALTER TABLE prospeccion.x_ligas RENAME TO ligas_del_dia');
    const otra = (await paga(tk, 'anio', '2026-12-30T18:05:00Z', 4320)).id; assert.equal(monto(otra), 4320); assert.equal(stripe.estado(otra), 'open', 'al tocar otra vez, la liga sirve');
    // Solo tarjeta con el precio del día; con el normal, lo que tenga la cuenta.
    assert.deepEqual(stripe.sesiones.get(otra).c.payment_method_types, ['card']); assert.equal(stripe.sesiones.get((await paga(tk, 'anio', '2027-01-02T18:00:00Z', 7200)).id).c.payment_method_types, undefined);
    // El servidor las revisa solo, cada pocos segundos.
    assert.match(await fs.readFile(new URL('../src/mes/index.js', import.meta.url), 'utf8'), /setInterval\(\(\) => \{ L\.cerrarVencidas\(\)[^\n]+L\.VUELTA\)/); assert.ok(L.VUELTA <= 30000);
  });

  await t.test('mensaje de planes y Ari: el precio y el límite que le tocan a cada quien', async () => {
    const tk = await nace('txt111'), m = { calendario: tk, mes: '2027-01', flotante: true }, de = async (d, ahora) => { await ponDesde('txt111', d); return V.textoPlanes(await fila('txt111'), m, { ahora: new Date(ahora) }); };
    const sin = await de(null, '2026-12-30T18:00:00Z'); for (const s of ['*1 año, el que más conviene:* $4,320 en un solo pago', '*3 meses:* $1,350', 'son solo por el día en que abran los planes, hasta las 11:59 PM (hora de Mérida). Después cuestan $7,200 y $1,800.']) assert.ok(sin.includes(s), s);
    assert.match(await de('2026-12-30T17:00:00Z', '2026-12-30T18:00:00Z'), /son solo por hoy, 30 de diciembre, hasta las 11:59 PM/);
    const luego = await de('2026-12-30T17:00:00Z', '2026-12-31T06:00:00Z'); assert.match(luego, /\*1 año:\* \$7,200 .*\$554.*ahorran \$600/); assert.match(luego, /\*3 meses:\* \$1,800/); assert.doesNotMatch(luego, /4,320|1,350|hoy,|11:59|conviene|undefined/);
    // Lo que recibe Ari de verdad en su turno.
    await q(`UPDATE prospeccion.meses SET enviado_en=now() WHERE calendario=$1`, [tk]); let visto = '';
    const turno = async (ahora) => { await S.atenderProspecto(await fila('txt111'), '¿Cuánto cuesta el año?', { ahora: new Date(ahora), enviar: async () => {}, llamar: async (x) => { visto = JSON.stringify(x.messages); return { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"mensajes":["ok"]}' }] }; } }); return visto; };
    assert.match(await turno('2026-12-30T18:00:00Z'), /1 año: \$4,320.*solo por hoy, 30 de diciembre/); const v2 = await turno('2026-12-31T06:00:00Z'); assert.match(v2, /1 año: \$7,200.*Ya terminó/); assert.doesNotMatch(v2, /4,320/);
    // A quien se le prometió el mes gratis se le respeta: Ari no le dice que hoy paga $600.
    await q(`UPDATE prospeccion.negocios SET mes_gratis_prometido=true WHERE folio='txt111'`); const v3 = await turno('2026-12-30T18:00:00Z'); assert.match(v3, /Mes a mes: hoy no paga nada; su primer cobro es el .{8,40} y desde ahí \$600 cada mes/); assert.doesNotMatch(v3, /\$600 hoy/);
  });

  await t.test('el negocio de prueba puede ver cómo queda mañana y volver; uno de verdad no', async () => {
    const tk = await nace('pru111', { prueba: true, recorrido: JSON.stringify({ pedido_en: '2026-12-30T17:00:00Z', eligio_en: '2026-12-30T17:00:00Z', pubs_en: '2026-12-30T17:00:00Z', dominio_en: '2026-12-30T17:00:00Z' }), opcion_elegida: 1 });
    const mueve = (k, a) => app.request(`/calendario/${k}/dia`, { method: 'POST', body: new URLSearchParams({ a }) }), plan = () => ve(`/calendario/${tk}/plan`);
    mira = { operador: true, equipo: true }; // lo recorre alguien del equipo con su sesión: ahí hace de negocio
    let h = await plan(); assert.deepEqual(precios(h), { anio: 4320, trimestre: 1350, mes: 600 }); assert.match(h, /Ver cómo quedan los precios mañana/);
    await manda(tk, { tipo: 'planes' }); assert.ok(await desde('pru111'));
    const pago = await app.request((await manda(tk, { tipo: 'plan', plan: 'anio', total: 4320 })).pago), liga = pago.headers.get('location'); assert.equal(liga, `/calendario/${tk}/pago-prueba/anio?t=4320`); assert.match(await ve(liga), /<h1>1 año: \$4,320/);
    const r = await mueve(tk, 'manana'); assert.equal(r.status, 303); assert.match(r.headers.get('location'), new RegExp(`^/calendario/${tk}/plan\\?v=`));
    h = await plan(); assert.deepEqual(precios(h), { anio: 7200, trimestre: 1800, mes: 600 }); assert.match(h, /Volver a los precios de hoy/);
    // La liga de pago que dejó abierta ya no cobra, ni al recargarla ni al darle a pagar.
    assert.match((await app.request(liga)).headers.get('location'), /\/plan\?v=/); const tarde = await app.request(liga, { method: 'POST' }); assert.match(tarde.headers.get('location'), /\/plan\?v=/); assert.notEqual((await fila('pru111')).pago_estado, 'pagado');
    await mueve(tk, 'hoy'); assert.equal(precios(await plan()).anio, 4320);
    mira = { operador: false, equipo: false }; const real = await nace('rea111'); await manda(real, { tipo: 'planes' }); const d = await desde('rea111');
    assert.equal((await mueve(real, 'hoy')).status, 404); assert.equal(await desde('rea111'), d); assert.doesNotMatch(await ve(`/calendario/${real}`), /Ver cómo quedan los precios/);
  });

  await t.test('al arrancar se comprueba en Stripe lo del día y lo de después, y se cierran sin tocar al negocio', async () => {
    const tk = await nace('com111'), antes = JSON.stringify(await fila('com111')), dicho = [], n = stripe.sesiones.size; stripe.reloj = new Date('2026-12-30T18:00:00Z');
    const s = { crearSesion: (...x) => stripe.crearSesion(...x), obtenerCheckout: (x) => stripe.obtenerCheckout(x), vencerSesion: (x) => stripe.vencerSesion(x) };
    const r = await E.comprobarPreciosDelDiaUnaVez('com111', '2027-01', { ahora: stripe.reloj, abiertaMs: 0, log: (...x) => dicho.push(x.join(' ')), buscar: () => C.leer(tk), stripe: s, vieron: () => E.yaVieronPlanes({ stripe: s }) });
    assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(r.planes.map((x) => x.hoy), [1350, 4320, 1800, 7200]); assert.match(dicho.at(-1), /el día trimestre 1350, anio 4320; después trimestre 1800, anio 7200/);
    const suyas = [...stripe.sesiones.values()].slice(n); assert.equal(suyas.length, 4); for (const x of suyas) { assert.equal(x.estado, 'expired'); assert.ok(!JSON.stringify(x.c).includes('negocio_id')); }
    assert.equal(JSON.stringify(await fila('com111')), antes, 'el negocio queda igual, y su día no empieza');
    assert.match(dicho[0], /"folio":"med111"/); assert.doesNotMatch(dicho[0], /pru111|com111/, 'sin los de prueba ni quien no los ha visto');
  });
  assert.deepEqual(salio.filter((u) => !/anthropic/.test(u)), [], 'nada salió a internet');
});
