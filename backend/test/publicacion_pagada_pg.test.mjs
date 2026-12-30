// De punta a punta con Postgres real (PRUEBAS_PG_URL; en CI hay uno): pago confirmado → compra del dominio → sitio en vivo
// con la propuesta elegida y sus cambios → avisos. GoDaddy, YCloud, el microservicio de dominios y el tipo de cambio son falsos.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('al confirmarse el pago se compra el dominio y se publica la propuesta elegida', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('pagada');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pagada-'));
  Object.assign(process.env, { DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, GODADDY_PAT: 'x', DOMINIOS_API_KEY: 'x', DOMINIOS_URL: 'http://dominios.falso',
    YCLOUD_API_KEY: 'x', YCLOUD_API_URL: 'http://ycloud.falso', PROSPECCION_DOMINIOS: 'x.test' });
  for (const k of ['DOMINIO_INCLUIDO_MAX_MXN', 'DOMINIO_SUGERIDO_MAX_MXN', 'PUBLICADOR_SERVICIO_CLAVE', 'PUBLICADOR_API_KEY', 'TELEGRAM_REVISION_TOKEN', 'AVISOS_EQUIPO_EMAIL']) delete process.env[k];
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);

  // --- Mundo falso ---
  const registros = [], whats = [], conectados = new Set(), enCuenta = new Set();
  let caido = false, precioRegistro = null;
  const usd = (d) => (d.endsWith('.com') ? 11.99 : 1.99);
  const original = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => {
    const url = new URL(String(u)); const b = o.body ? JSON.parse(o.body) : null;
    const out = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
    const precio = (d) => ({ currencyCode: 'USD', value: Math.round((precioRegistro ?? usd(d)) * 100) });
    if (url.hostname === 'open.er-api.com') return out({ rates: { MXN: 18.2 } });
    if (url.hostname === 'ycloud.falso') { if (url.pathname.endsWith('sendDirectly')) whats.push({ a: b.to, texto: b.text?.body }); return out({ id: `yc${crypto.randomUUID()}` }); }
    if (url.hostname === 'api.godaddy.com') {
      if (caido) return out({ message: 'caído' }, 503);
      if (url.pathname.endsWith('/registration-quotes')) return out({ domain: b.domain, available: b.domain !== 'ocupado.online', quoteToken: 'q', price: precio(b.domain), fees: [], requiredAgreements: [{ agreementType: 'DNRA', title: 'x' }] });
      if (url.pathname.endsWith('/registrations') && o.method === 'POST') { registros.push(b.domain); enCuenta.add(b.domain); return out({ registrationId: 'r', status: 'COMPLETED' }); }
      if (url.pathname.includes('/domain-names/')) { const d = url.pathname.split('/domain-names/')[1].split('/')[0]; return enCuenta.has(d) ? out({ domain: d }) : out({ name: 'NOT_FOUND' }, 404); }
      return out({});
    }
    if (url.hostname === 'dominios.falso') {
      if (o.method === 'POST') { const sv = await S.crearSitioVivo(await edb.obtener(b.sesion_id), {}); await edb.q('UPDATE sitios_vivos SET dominio=$2 WHERE id=$1', [sv.id, b.dominio]); conectados.add(b.dominio); return out({ trabajo_id: sv.id }, 202); }
      const d = url.pathname.split('/').pop(); return conectados.has(d) ? out({ estado: 'listo', resultado: { url: `https://${d}/` } }) : out({}, 404);
    }
    throw new Error(`salida no prevista: ${url}`);
  };

  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, token text, nombre text, giro text, tipo text, celular text, telefono text, correo text, estado text, baja boolean NOT NULL DEFAULT false,
    redes jsonb, opciones jsonb, opcion_elegida int, entrevista_id uuid, creado timestamptz DEFAULT now(), actualizado timestamptz DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const V = await import('../src/prospectos/vendedora.js');
  const P = await import('../src/prospectos/publicacion_pagada.js');
  const C = await import('../src/dominio/compra.js');
  const A = await import('../src/prospectos/automaticos.js');
  const W = await import('../src/prospectos/whatsapp.js');
  const pdb = await import('../src/prospectos/db.js');
  const espera = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail('no llegó al estado esperado'); };

  try {
    await edb.migrar();
    await (await import('../src/prospectos/operadora.js')).migrarOperadora();
    await W.migrarWhatsapp();
    await (await import('../src/prospectos/telegram_revision.js')).migrar();
    const OPS = ['AG', 'AJ'].map((letra) => ({ letra, etiqueta: letra, nombre: `P ${letra}`, estilo: 'calido', tipografia: { titulos: 'Archivo', cuerpo: 'Inter' }, paleta: { bg: '#F6FCFA', fg: '#144534', primary: '#144534', onPrimary: '#FFFFFF' } }));
    let k = 0;
    const alta = async ({ dominio = 'cafe.online', elegida = null, opciones = OPS } = {}) => {
      const folio = `pag${++k}`, token = `tokenPrueba${k}`, id = crypto.randomUUID();
      const n = (await q(`INSERT INTO prospeccion.negocios (folio, token, nombre, giro, celular, estado, opciones, opcion_elegida, dominio_elegido, frecuencia, entrevista_id) VALUES ($1,$2,$3,'cafetería',$4,'interesado',$5,$6,$7,'cuatro',$8) RETURNING id`,
        [folio, token, `Café ${k}`, `999000000${k}`, JSON.stringify(opciones.map(({ letra, nombre }) => ({ letra, nombre }))), elegida, dominio, id])).rows[0];
      await q(`INSERT INTO prospeccion.envios (negocio_id, canal, paso, destino, estado) VALUES ($1,'whatsapp',0,$2,'enviado')`, [n.id, `52999000000${k}`]);
      await edb.crear({ id, usuario_id: `u${k}`, canal: 'web', metadata: { prospecto: { folio, negocio_id: n.id } } });
      await edb.guardar(id, { brief: { negocio: { nombre: `Café ${k}`, arquetipo: 'restaurante' }, marca: { propuestas: { estado: 'mostradas', token, opciones } } } });
      await fs.mkdir(path.join(dir, 'propuestas', token), { recursive: true });
      for (const o of opciones) await fs.writeFile(path.join(dir, 'propuestas', token, `${o.letra}.html`), `<html><body><h1>Título que cambió ${o.letra}</h1></body></html>`);
      return pdb.porId(n.id);
    };
    const pago = (n, extra = {}, ev = {}) => V.procesarPagoProspecto({ type: 'checkout.session.completed', ...ev, data: { object: { client_reference_id: `pro_${n.id}`, payment_status: 'paid', currency: 'mxn', amount_total: 129000, ...extra } } }, { avisar: async (x, l) => avisos.push([x.id, l.join('\n')]) });
    const avisos = [];
    const estado = async (n) => (await pdb.porId(n.id)).publicar_estado;
    const compras = async (n) => (await edb.q('SELECT * FROM dominios_compras WHERE entrevista_id=$1 ORDER BY creado', [n.entrevista_id])).rows;
    const aOperadora = async (n) => (await q('SELECT texto FROM prospeccion.avisos_operadora WHERE negocio_id=$1 ORDER BY id', [n.id])).rows.map((r) => r.texto).join('\n---\n');
    // El estado se guarda un instante antes que el aviso: se espera al aviso, no solo al estado (falló así en el PR 573).
    const leLlega = async (n, re) => { await espera(async () => re.test(await aOperadora(n))); assert.match(await aOperadora(n), re); };
    const tool = (n, ctx = {}) => V.crearEjecutorVendedora({ n, ...ctx });

    await t.test('compra una vez, publica la propuesta con sus cambios y avisa a la operadora', async () => {
      const n = await alta({ dominio: 'uno.online', elegida: 2 });
      await pago(n);
      assert.equal((await pago(n)).repetido, true, 'Stripe repite el aviso');
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
      await P.avanzar(n.id); await P.avanzar(n.id);
      await C.cronCompras();
      assert.equal(await estado(n), 'publicada');
      assert.deepEqual(registros.filter((d) => d === 'uno.online'), ['uno.online']);
      const c = await compras(n); assert.equal(c.length, 1); assert.ok(c[0].precio.neto_mxn < 50); assert.equal(c[0].titularidad, 'iaprop');
      const sv = await S.porEntrevista(n.entrevista_id); assert.equal(sv.dominio, 'uno.online');
      const f = await (await import('../src/panel/propuesta_fija.js')).propuestaFija(sv.id, 'AJ');
      assert.match(f.html, /Título que cambió AJ/);
      assert.equal((await edb.obtener(n.entrevista_id)).brief.marca.propuestas.elegido, 'AJ');
      assert.match(avisos.find(([id]) => id === n.id)[1], /Estoy comprando uno\.online y publicando su Opción 2/);
      assert.match(await aOperadora(n), /Ya compré uno\.online[\s\S]*ya está publicada/);
      assert.ok(!whats.some((w) => /ya está registrado|ya se ve/.test(w.texto || '')), 'con "entrega" apagado no le escribe solo al cliente');
      // Página de regalo: el aviso del dominio no choca con "tu página sigue en línea mientras pagues".
      assert.equal(c[0].precio.oferta, 'pagina_gratis');
      const reg = (await edb.q(`SELECT texto FROM avisos WHERE entrevista_id=$1 AND evento='dominio_registrado'`, [n.entrevista_id])).rows.map((r) => r.texto).join('\n');
      assert.match(reg, /uno\.online\* ya está registrado/);
      assert.match(reg, /mientras sigan tus publicaciones/);
      assert.match(reg, /lo renovamos/);
      assert.doesNotMatch(reg, /no se renueva solo|Vale por un año/);
      // 30 días antes de vencer: aviso al equipo para renovarlo; al cliente no se le dice que vence.
      await edb.q(`UPDATE dominios_compras SET vence = now() + interval '10 days' WHERE id=$1`, [c[0].id]);
      await C.cronCompras();
      assert.ok((await compras(n))[0].aviso_vencimiento, 'avisó al equipo una vez');
      assert.equal((await edb.q(`SELECT count(*)::int AS k FROM avisos WHERE entrevista_id=$1 AND evento='dominio_por_vencer'`, [n.entrevista_id])).rows[0].k, 0);
      // Las compras de Ari 2 (sin la marca) siguen con su aviso de siempre.
      assert.equal(C.deRegalo({ precio: { incluido: true } }), false);
      assert.equal(C.deRegalo(c[0]), true);
    });

    await t.test('candado: la página sigue en línea mientras paguen; si se dan de baja, aviso, pausa a los 3 días y al volver a pagar se reactiva', async () => {
      const K = await import('../src/prospectos/suscripcion_prospecto.js');
      const { modoVivo } = await import('../src/panel/index.js');
      const n = await alta({ dominio: 'candado.online', elegida: 1 });
      await pago(n, { subscription: 'sub_1' });
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
      await P.avanzar(n.id); await P.avanzar(n.id); await C.cronCompras();
      assert.equal(await estado(n), 'publicada');
      const c = { req: { path: '/' }, html: (h, s = 200) => ({ s, h }), text: (h, s = 200) => ({ s, h }), redirect: () => ({ s: 302 }) };
      const vivo = async () => (await S.porEntrevista(n.entrevista_id)).estado;
      assert.equal(await vivo(), 'activo');
      assert.equal((await pdb.porId(n.id)).suscripcion_id, 'sub_1');
      const ev = (type, o) => ({ type, data: { object: { metadata: { oferta: 'pagina_gratis', negocio_id: String(n.id) }, ...o } } });
      const dichos = [], equipo = [];
      const deps = { enviar: async (x, t) => dichos.push(t), avisarEquipo: async (x, l) => equipo.push(l.join('\n')), encendida: true };
      // Una suscripción de otra oferta (clientes de antes) no se toca.
      assert.equal(K.esEventoProspecto({ type: 'customer.subscription.deleted', data: { object: { metadata: { negocio_id: String(n.id) } } } }), false);
      assert.equal(K.esEventoProspecto(ev('customer.subscription.deleted', {})), true);
      // Falla un cobro: aviso una sola vez, la página sigue.
      const fallo = { type: 'invoice.payment_failed', data: { object: { object: 'invoice', parent: { subscription_details: { metadata: { oferta: 'pagina_gratis', negocio_id: String(n.id) } } } } } };
      assert.equal(K.esEventoProspecto(fallo), true);
      assert.equal((await K.procesarEventoProspecto(fallo, deps)).aviso, 'pago_fallido');
      assert.equal((await K.procesarEventoProspecto(fallo, deps)).repetido, true);
      assert.match(dichos.at(-1), /No pasó el cobro/);
      assert.equal(await vivo(), 'activo');
      // Cancela: se programa la pausa en 3 días y se le avisa la fecha.
      const r = await K.procesarEventoProspecto(ev('customer.subscription.deleted', { status: 'canceled' }), deps);
      assert.ok(r.pausa_en);
      assert.ok(Math.abs(new Date(r.pausa_en) - Date.now() - 3 * 86400e3) < 60e3);
      assert.match(dichos.at(-1), /se pone en pausa/);
      assert.equal((await pdb.porId(n.id)).pago_estado, 'baja');
      assert.deepEqual(await K.cronPausas(deps), [], 'antes de los 3 días no se pausa');
      assert.equal(await vivo(), 'activo');
      // Pasan los 3 días: el cron la pone en pausa y el dominio muestra "en pausa".
      await q(`UPDATE prospeccion.negocios SET pausa_en = now() - interval '1 minute' WHERE id=$1`, [n.id]);
      assert.deepEqual(await K.cronPausas(deps), [n.folio]);
      assert.equal(await vivo(), 'pausado');
      const pag = await modoVivo(c, null, async () => {}, 'candado.online');
      assert.equal(pag.s, 503); assert.match(pag.h, /en pausa/);
      assert.match(dichos.at(-1), /quedó en pausa/);
      assert.deepEqual(await K.cronPausas(deps), [], 'no se pausa dos veces');
      // Vuelve a pagar con la liga de Ari: se reactiva y la página regresa.
      const re = await pago(await pdb.porId(n.id), { subscription: 'sub_2' });
      assert.equal(re.reactivado, true);
      assert.equal(await vivo(), 'activo');
      const n2 = await pdb.porId(n.id);
      assert.equal(n2.pago_estado, 'pagado'); assert.equal(n2.pausa_en, null); assert.equal(n2.suscripcion_id, 'sub_2');
      assert.equal(registros.filter((d) => d === 'candado.online').length, 1, 'no vuelve a comprar el dominio');
      const otra = await modoVivo(c, null, async () => {}, 'candado.online');
      assert.doesNotMatch(String(otra.h), /en pausa/, 'ya no muestra la página de pausa (aquí el render da "mantenimiento" porque la prueba no tiene plantillas)');
    });

    await t.test('dos avisos a la vez no compran dos veces', async () => {
      const n = await alta({ dominio: 'doble.online', elegida: 1 });
      await pdb.actualizar(n.id, { pago_estado: 'pagado', publicar_estado: 'pendiente', publicar_en: new Date() });
      await Promise.all([P.avanzar(n.id), P.avanzar(n.id), P.avanzar(n.id)]);
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
      assert.equal(registros.filter((d) => d === 'doble.online').length, 1); assert.equal((await compras(n)).length, 1);
    });

    await t.test('con "entrega" encendido el cliente recibe los avisos por WhatsApp, salvo si lo lleva una persona', async () => {
      await A.cambiar('entrega', true);
      const n = await alta({ dominio: 'tres.online', elegida: 1 }); await pago(n);
      await espera(async () => (await compras(n))[0]?.estado === 'conectando'); await C.cronCompras();
      assert.ok(whats.some((w) => /https:\/\/tres\.online\//.test(w.texto || '')));
      const h = await alta({ dominio: 'humano.online', elegida: 1 }); await pdb.actualizar(h.id, { wa_humano: true }); await pago(h);
      await espera(async () => (await compras(h))[0]?.estado === 'conectando'); await C.cronCompras();
      assert.ok(!whats.some((w) => /humano\.online\*? ya está|https:\/\/humano/.test(w.texto || '')));
      assert.match(await aOperadora(h), /La conversación la llevas tú/);
      await A.cambiar('entrega', false);
    });

    await t.test('si no ha dicho cuál propuesta, espera; cuando lo dice, compra y publica', async () => {
      const n = await alta({ dominio: 'cuatro.online' }); await pago(n);
      await espera(async () => (await estado(n)) === 'falta_opcion');
      assert.equal(registros.includes('cuatro.online'), false);
      assert.equal((await tool(n)('elegir_propuesta', { numero: 9 })).ok, false);
      assert.equal((await tool(n)('elegir_propuesta', { numero: 2 })).ok, true);
      await P.avanzar(n.id);
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
      assert.equal((await tool(n)('elegir_propuesta', { numero: 1 })).ok, false, 'ya se está publicando');
      assert.equal((await tool(n)('elegir_dominio', { dominio: 'otro.online' })).ok, false);
    });

    await t.test('un dominio ocupado o que pasa del tope no se compra y se pide otro', async () => {
      for (const [d, motivo] of [['ocupado.online', /ya no está libre/], ['caro.com', /cuesta \$\d+ MXN/]]) {
        const n = await alta({ dominio: d, elegida: 1 }); await pago(n);
        await espera(async () => (await estado(n)) === 'falta_dominio');
        assert.equal((await pdb.porId(n.id)).dominio_elegido, null); assert.equal(registros.includes(d), false);
        await leLlega(n, motivo);
      }
    });

    await t.test('si el precio sube entre la cotización y el registro, no se compra por encima del tope', async () => {
      const n = await alta({ dominio: 'sube.online', elegida: 1 });
      const { cotizacion, precio } = await C.cotizarParaCliente('sube.online');
      await pdb.actualizar(n.id, { pago_estado: 'pagado', publicar_estado: 'publicando', publicar_en: new Date() });
      const id = await C.crearCompra(await edb.obtener(n.entrevista_id), { dominio: 'sube.online', titularidad: 'iaprop', cotizacion: { ...cotizacion, precio: { ...cotizacion.precio, monto: 2.5 } }, precio: { ...precio, incluido: true } });
      precioRegistro = 2.9; await C.registrarIncluida(id);
      await espera(async () => (await estado(n)) === 'revision'); precioRegistro = null;
      await leLlega(n, /tope/); assert.equal(registros.includes('sube.online'), false);
    });

    await t.test('GoDaddy caído: queda pendiente y el cron lo retoma', async () => {
      const n = await alta({ dominio: 'caido.online', elegida: 1 }); caido = true; await pago(n);
      await espera(async () => (await pdb.porId(n.id)).publicar_intentos === 1); caido = false;
      await q(`UPDATE prospeccion.negocios SET publicar_en=now()-interval '3 minutes' WHERE id=$1`, [n.id]);
      await P.cronPublicacion();
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
    });

    await t.test('pago de prueba, sin cobro o cliente anterior: no compra', async () => {
      const a = await alta({ dominio: 'prueba.online', elegida: 1 }); await pago(a, {}, { livemode: false }); assert.equal(await estado(a), 'prueba');
      const b = await alta({ dominio: 'gratis.online', elegida: 1 }); await pago(b, { payment_status: 'no_payment_required', amount_total: 0 }); assert.equal(await estado(b), 'revision');
      const c = await alta({ dominio: 'viejo.online', elegida: 1 }); await pdb.actualizar(c.id, { pago_estado: 'pagado' });
      await P.cronPublicacion(); await P.avanzar(c.id); await new Promise((r) => setTimeout(r, 200));
      for (const d of ['prueba.online', 'gratis.online', 'viejo.online']) assert.equal(registros.includes(d), false, d);
    });

    await t.test('mes a mes desde el primer día (23-dic-2026): Ari dice lo que paga hoy y la liga cobra hoy', async () => {
      const n = await alta({ dominio: 'desdehoy.online', elegida: 1 }); let sesion;
      const crearSesion = async (c) => { sesion = c; return { id: 'cs_hoy', url: 'https://checkout.stripe.test/hoy' }; };
      assert.match((await tool(n)('planes_publicaciones', {})).cobro, /^hoy paga su primer mes y luego lo mismo cada mes/);
      const r = await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'diario' });
      assert.equal(r.hoy, '$600'); assert.equal(r.al_mes, '$600'); assert.doesNotMatch(r.nota, /gratis/); assert.equal(sesion.subscription_data.trial_period_days, undefined); assert.equal(sesion.metadata.mes_gratis, '0');
    });

    await t.test('una sola red (28-dic-2026): Ari pregunta cuál, cobra $300 y queda guardada; con las dos, se borra', async () => {
      const n = await alta({ dominio: 'unared.online', elegida: 1 }); let sesion;
      const crearSesion = async (c) => { sesion = c; return { id: 'cs_una', url: 'https://checkout.stripe.test/una' }; };
      const sin = await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'diario', redes: 1 }); assert.equal(sin.ok, false); assert.match(sin.motivo, /Facebook o Instagram/); assert.equal(sesion, undefined);
      const r = await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'diario', redes: 1, red: 'facebook' });
      assert.equal(r.hoy, '$300'); assert.equal(r.al_mes, '$300'); assert.equal(sesion.metadata.red, 'facebook'); assert.equal((await pdb.porId(n.id)).red_pago, 'facebook');
      await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'diario' }); const x = await pdb.porId(n.id); assert.equal(x.red_pago, null); assert.equal(x.redes_pago, 2);
    });

    await t.test('mes gratis prometido antes del cambio, como lo vive el prospecto: Ari manda la liga con hoy $0 y la fecha del primer cobro, deja su tarjeta, se compra su dominio, se publica y la bienvenida dice cuándo se le cobra', async () => {
      let n = await alta({ dominio: 'mesgratis.online', elegida: 2 });
      // La marca se pone una sola vez, al crear la columna, y solo a quien ya tenía su liga o su plan mensual sin pagar.
      await (await import('../src/mes/venta.js')).migrarVenta(); assert.equal((await pdb.porId(n.id)).mes_gratis_prometido, false);
      await q('UPDATE prospeccion.negocios SET mes_gratis_prometido=true WHERE id=$1', [n.id]); n = await pdb.porId(n.id);
      let sesion;
      const crearSesion = async (c) => { sesion = c; return { id: 'cs_mg', url: 'https://checkout.stripe.test/mg' }; };
      // Lo que Ari ve y dice antes de mandar la liga.
      const planes = await tool(n)('planes_publicaciones', {});
      assert.match(planes.cobro, /^el primer mes es gratis; si activa hoy, el primer cobro es el /);
      const r = await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'diario' });
      assert.equal(r.ok, true); assert.equal(r.hoy, '$0'); assert.equal(r.al_mes, '$600');
      assert.match(r.nota, /hoy no se le cobra nada\. El primer cobro \(\$600\) es el /);
      assert.equal(sesion.subscription_data.trial_period_days, 30);
      assert.equal(sesion.metadata.mes_gratis, '1');
      // Stripe: con prueba, la sesión termina sin cobro (no_payment_required, $0) y con la marca del mes gratis.
      await pago(n, { payment_status: 'no_payment_required', amount_total: 0, subscription: 'sub_mg', metadata: sesion.metadata });
      await espera(async () => (await compras(n))[0]?.estado === 'conectando');
      await P.avanzar(n.id); await P.avanzar(n.id); await C.cronCompras();
      assert.equal(await estado(n), 'publicada');
      assert.deepEqual(registros.filter((d) => d === 'mesgratis.online'), ['mesgratis.online']);
      const ya = await pdb.porId(n.id);
      assert.equal(ya.pago_estado, 'pagado'); assert.equal(ya.suscripcion_id, 'sub_mg');
      assert.equal(Math.round((new Date(ya.mes_gratis_hasta) - Date.now()) / 86400e3), 30);
      const aviso = avisos.find(([id]) => id === n.id)[1];
      assert.match(aviso, /ACTIVÓ SU MES GRATIS \(dejó su tarjeta; hoy \$0, primer cobro de \$600 el /);
      assert.doesNotMatch(aviso, /PAGÓ: \$0/);
      // Bienvenida (interruptor encendido en esta base) o gracias: nunca "Recibimos tu pago".
      const dicho = whats.filter((w) => w.a === '+52999000000' + String(n.folio).replace('pag', '')).map((w) => w.texto).join('\n');
      assert.doesNotMatch(dicho, /Recibimos tu pago/);
      assert.match(dicho, /quedó activado tu mes gratis[\s\S]*Hoy no se te cobró nada; tu primer cobro \(\$600\) es el /);
      // Ari ya cliente: sabe la fecha del primer cobro; y al volver tras una baja ya no hay mes gratis.
      await pdb.actualizar(n.id, { pago_estado: 'baja' });
      const otra = await tool(await pdb.porId(n.id), { crearSesion })('mandar_pago', { frecuencia: 'tres' });
      assert.equal(otra.ok, true); assert.equal(sesion.subscription_data.trial_period_days, undefined);
      assert.match(otra.nota, /Hoy se le cobra su primer mes/);
    });

    await t.test('Ari: sin propuesta elegida no manda la liga de pago, y un dominio sin buscar se revisa antes de guardarlo', async () => {
      const n = await alta({ dominio: null });
      const crearSesion = async () => ({ id: 'cs', url: 'https://pago' });
      assert.match((await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'tres' })).motivo, /cuál propuesta/);
      await tool(n)('elegir_propuesta', { numero: 1 });
      assert.equal((await tool(n, { crearSesion })('mandar_pago', { frecuencia: 'tres' })).ok, true);
      assert.match((await tool(n)('elegir_dominio', { dominio: 'caro.com' })).motivo, /no entra/);
      assert.match((await tool(n)('elegir_dominio', { dominio: 'ocupado.online' })).motivo, /ocupado/);
      assert.equal((await pdb.porId(n.id)).dominio_elegido, null);
      assert.equal((await tool(n)('elegir_dominio', { dominio: 'libre.online' })).ok, true);
    });
  } finally {
    globalThis.fetch = original;
    await pool.end(); // la base se queda, como en remitente_chat_pg: borrarla a la fuerza rompe los pools de la app
    await fs.rm(dir, { recursive: true, force: true });
  }
});
