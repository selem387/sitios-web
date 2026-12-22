// Arranque gratis y conexión de redes (20-dic-2026, Sebastián por voz): cuando el cliente queda conforme, su página se
// publica sin costo, arranca su mes de publicaciones gratis y recibe la liga para conectar Facebook e Instagram (sin
// contraseñas), la de TikTok si se puede y la pregunta por YouTube y X. Se le recuerda TODOS LOS DÍAS hasta que conecte
// Meta. Quien lo recomendó gana su mes cuando el recomendado contrata. Con Postgres real (PRUEBAS_PG_URL); el
// publicador es falso (fetch) y no se le escribe a nadie real.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;

/** Publicador falso: guarda las llamadas y responde como el de verdad. */
function publicadorFalso() {
  const p = { llamadas: [], conectado: false, sinTiktok: false };
  p.fetchFn = async (url, o) => {
    const ruta = new URL(url).pathname;
    const b = o?.body ? JSON.parse(o.body) : null;
    p.llamadas.push({ ruta, b });
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (ruta === '/v1/servicio/conexiones/meta/liga') return ok({ cliente_id: 'cli-1', url: `https://pub.test/meta/${p.llamadas.length}`, modo: 'oauth' });
    if (ruta === '/v1/servicio/conexiones/tiktok/liga') return p.sinTiktok ? { ok: false, status: 409, json: async () => ({ error: 'tiktok no configurado' }) } : ok({ url: 'https://pub.test/tiktok/1' });
    if (ruta === '/v1/servicio/planes/meses') return ok({ cliente_id: 'cli-1', plan: { plan: 'diario', vigente_hasta: '2027-01-20T00:00:00Z' } });
    if (ruta === '/v1/servicio/conexiones/listar') return ok({ conexiones: p.conectado ? [{ red: 'facebook', estado: 'activa' }, { red: 'instagram', estado: 'activa' }] : [{ red: 'facebook', estado: 'inactiva' }] });
    if (ruta === '/v1/servicio/planes/suscripcion') return ok({ cliente_id: 'cli-1', plan: { plan: b.plan } });
    return { ok: false, status: 404, json: async () => ({ error: 'ruta' }) };
  };
  return p;
}

test('arranque gratis de punta a punta: página sin costo, mes gratis, ligas de redes y recordatorio diario hasta que conecta', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('arranquegratis');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'arranque-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba', PUBLICADOR_SERVICIO_CLAVE: 'clave-prueba', LIGAS_BASE: 'https://websites.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const R = await import('../src/referidos/index.js');
  const P = await import('../src/entrevista/pago_pagina.js');
  const pub = publicadorFalso();
  const avisos = async (id) => (await edb.q(`SELECT texto, evento FROM avisos WHERE entrevista_id=$1 ORDER BY id`, [id])).rows;
  const vig = async (id) => (await edb.q(`SELECT * FROM publicacion_vigencia WHERE entrevista_id=$1`, [id])).rows[0];
  const alPagar = (id) => R.alPagar(id, { fetchFn: pub.fetchFn });
  try {
    await edb.migrar();
    await R.migrar();
    // Quien lo recomendó: un cliente que ya pagó su página antes.
    const ref = crypto.randomUUID();
    await edb.crear({ id: ref, usuario_id: 'u-ref', canal: 'web' });
    await edb.guardar(ref, { brief: { negocio: { nombre: 'Tacos Pepe' }, pago_pagina: { estado: 'pagado', fuente: 'stripe' } } });
    const codigoRef = await R.codigoDe(await edb.obtener(ref));
    // El cliente nuevo, recomendado por esa liga.
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'u-nuevo', canal: 'web' });
    await edb.guardar(id, { brief: { negocio: { nombre: 'Café Prueba', giro_texto: 'cafetería' }, contacto: { whatsapp: '529991112233' }, tecnico: { quiere_dominio: true, tiene_dominio: false, dominio_deseado: 'cafeprueba' } } });
    await R.anotarLiga('u-nuevo', codigoRef);

    // 1. Arranca gratis: sin cobro, la página se publica en nuestra dirección, la dirección nueva queda para después.
    const publicadas = [];
    const r = await P.arrancarGratis(id, { publicar: async (x) => { publicadas.push(x); return { publicado: true }; }, alPagar });
    assert.equal(r.ok, true);
    let e = await edb.obtener(id);
    assert.equal(e.brief.pago_pagina.estado, 'pagado');
    assert.equal(e.brief.pago_pagina.fuente, 'arranque_gratis');
    assert.equal(e.brief.pago_pagina.monto_centavos, 0);
    assert.deepEqual(publicadas, [id]);
    let a = await avisos(id);
    const todo = a.map((x) => x.texto).join('\n');
    assert.match(todo, /sin costo/);
    assert.match(todo, /dirección propia te la regalamos en cuanto sigas con tus publicaciones/);
    assert.match(todo, /primer mes es gratis/);
    assert.match(todo, /\$10 cada una/);
    assert.match(todo, /https:\/\/pub\.test\/meta\/\d+/, 'liga de Meta completa');
    assert.match(todo, /No me compartes ninguna contraseña/);
    assert.match(todo, /https:\/\/pub\.test\/tiktok\/1/, 'liga de TikTok');
    assert.match(todo, /YouTube o en X/);
    assert.match(todo, /contrate sus publicaciones con tu recomendación/);
    assert.doesNotMatch(todo, /pago|\/pg\/|1,350|\$890/i);
    // Su mes gratis en el publicador, con el motivo nuevo; el de quien lo recomendó todavía no (gana al contratar).
    const meses = (await edb.q(`SELECT entrevista_id, motivo FROM meses_publicacion ORDER BY id`)).rows;
    assert.deepEqual(meses.map((m) => [m.entrevista_id, m.motivo]), [[id, 'arranque_gratis']]);
    assert.equal((await avisos(ref)).length, 0, 'quien lo recomendó no gana nada solo porque arrancó gratis');
    let v = await vig(id);
    assert.ok(v.redes_desde, 'empieza a contar para el recordatorio');
    assert.equal(v.publicador_cliente_id, 'cli-1');

    // 2. Idempotente: arrancar otra vez no repite nada.
    assert.equal((await P.arrancarGratis(id, { publicar: async () => {}, alPagar })).repetido, true);
    assert.equal((await avisos(id)).length, a.length);

    // 3. Recordatorio diario: no antes de ~20 horas, no de noche, y sí al día siguiente en horario.
    const T0 = new Date(v.redes_desde);
    const enMx = (d, hora) => { const x = new Date(d); x.setUTCHours(hora + 6, 0, 0, 0); return x; }; // hora de Ciudad de México
<<<<<<< HEAD
    const dia1 = new Date(T0.getTime() + 44 * 3600e3); // más de 20 horas después a las 11, corra a la hora que corra la prueba
=======
    // Si la prueba corre después de las 3 p.m. de México, a las 11 del día siguiente aún no pasan las 20 horas: se usa el otro día.
    const dia1 = new Date(T0.getTime() + (T0.getUTCHours() >= 21 ? 48 : 24) * 3600e3);
>>>>>>> origin/main
    const rec = (ahora) => R.recordarRedes({ fetchFn: pub.fetchFn, ahora });
    assert.equal((await rec(new Date(T0.getTime() + 3600e3))).recordados, 0, 'una hora después, nada');
    assert.equal((await rec(enMx(dia1, 23))).fuera_de_horario, true, 'de noche no se manda');
    const r1 = await rec(enMx(dia1, 11));
    assert.equal(r1.recordados, 1);
    a = await avisos(id);
    assert.equal(a.at(-1).evento, 'redes_recordatorio');
    assert.match(a.at(-1).texto, /conectes tu Facebook y tu Instagram/);
    assert.match(a.at(-1).texto, /https:\/\/pub\.test\/meta\/\d+/);
    assert.equal((await rec(enMx(dia1, 15))).recordados, 0, 'uno al día');
    const dia2 = new Date(dia1.getTime() + 24 * 3600e3);
    assert.equal((await rec(enMx(dia2, 11))).recordados, 1, 'al día siguiente otra vez');
    a = await avisos(id);
    assert.notEqual(a.at(-1).texto.split('\n')[0], a.at(-2).texto.split('\n')[0], 'el recordatorio no dice lo mismo cada día');
    v = await vig(id);
    assert.equal(v.redes_recordatorios, 2);

    // 4. Conecta: se le confirma una vez y ya no se le recuerda.
    pub.conectado = true;
    const dia3 = new Date(dia2.getTime() + 24 * 3600e3);
    const r3 = await rec(enMx(dia3, 11));
    assert.deepEqual([r3.conectadas, r3.recordados], [1, 0]);
    a = await avisos(id);
    assert.match(a.at(-1).texto, /Ya quedaron conectadas tus redes/);
    assert.ok((await vig(id)).meta_conectada);
    const n = a.length;
    assert.equal((await rec(enMx(new Date(dia3.getTime() + 3 * 24 * 3600e3), 11))).revisados, 0);
    assert.equal((await avisos(id)).length, n);

    // 5. Un cliente viejo (sin redes_desde) nunca recibe recordatorios.
    const viejo = crypto.randomUUID();
    await edb.crear({ id: viejo, usuario_id: 'u-viejo', canal: 'web' });
    await edb.guardar(viejo, { brief: { negocio: { nombre: 'Viejo' }, pago_pagina: { estado: 'pagado' } } });
    await edb.q(`INSERT INTO publicacion_vigencia (entrevista_id, publicador_cliente_id) VALUES ($1,'cli-viejo')`, [viejo]);
    pub.conectado = false;
    await rec(enMx(new Date(dia3.getTime() + 5 * 24 * 3600e3), 11));
    assert.equal((await avisos(viejo)).length, 0);

    // 6. Contrata sus publicaciones: quien lo recomendó gana su mes y arranca la búsqueda de su dirección nueva.
    const { procesarEventoSuscripcion, dominioAlContratar } = await import('../src/referidos/suscripcion.js');
    const iniciadas = [];
    const iniciarDominio = async (x, b) => { iniciadas.push(b.tecnico.dominio_deseado); return { textos: ['Estas direcciones están libres: cafeprueba.com'] }; };
    const res = await procesarEventoSuscripcion({ type: 'checkout.session.completed', data: { object: { client_reference_id: `sus_${id}`, subscription: 'sub_1', metadata: { plan: 'tres_semana' } } } }, { fetchFn: pub.fetchFn, iniciarDominio });
    assert.equal(res.ok, true);
    assert.equal(res.referidor?.nuevo, true);
    assert.match((await avisos(ref)).at(-1).texto, /Café Prueba contrató sus publicaciones con tu recomendación/);
    e = await edb.obtener(id);
    assert.equal(e.brief.suscripcion_publicacion.plan, 'tres_semana');
    assert.equal(res.dominio.iniciado, true);
    assert.deepEqual(iniciadas, ['cafeprueba'], 'la dirección nueva se busca al contratar, no antes');
    assert.match((await avisos(id)).at(-1).texto, /cafeprueba\.com/);
    // Sin dirección nueva pedida (o ya en curso), no se busca nada.
    assert.equal((await dominioAlContratar({ ...e, brief: { ...e.brief, tecnico: { quiere_dominio: false } } }, { avisar: async () => {}, iniciar: iniciarDominio })).iniciado, false);
  } finally {
    await (await import('../src/entrevista/db.js')).cerrar?.().catch?.(() => {});
  }
});

test('sin TikTok disponible, la bienvenida sale igual con Meta y la pregunta por YouTube y X', () => {
  return import('../src/referidos/index.js').then((R) => {
    const t = R.textosArranqueRedes({ meta: { url: 'https://pub.test/meta/9', modo: 'socio' }, tiktok: null }).join('\n');
    assert.match(t, /https:\/\/pub\.test\/meta\/9/);
    assert.match(t, /socio/);
    assert.match(t, /No compartes contraseñas/);
    assert.doesNotMatch(t, /TikTok/);
    assert.match(t, /YouTube o en X/);
    for (let i = 0; i < 3; i++) assert.match(R.textoRecordatorio(i, { url: 'https://x.test/l', modo: 'oauth' }), /https:\/\/x\.test\/l/);
  });
});

test('precios del plan después del mes gratis: $10 por publicación', async () => {
  const R = await import('../src/referidos/index.js');
  assert.deepEqual([R.PLANES.diario.precio, R.PLANES.tres_semana.precio, R.PLANES.dos_semana.precio], [600, 260, 180]);
});
