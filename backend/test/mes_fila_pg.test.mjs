// La fila de los que están por revisar, cuándo cuenta su día 1 y cuándo sale la primera, con Postgres (PRUEBAS_PG_URL).
import test from 'node:test';
import assert from 'node:assert/strict';

const fechaDe = (c, d) => new Date(Date.parse(`${c.inicio}T00:00:00Z`) + (d - 1) * 864e5).toISOString().slice(0, 10);
const pubs = (k = 30) => Array.from({ length: k }, (_, i) => ({ dia: i + 1, imagen: `https://x.mx/${i}.jpg`, video: `https://x.mx/${i}.mp4`, texto: `T${i + 1}`, redes: ['facebook', 'instagram'], decision: null }));
const PG = process.env.PRUEBAS_PG_URL;
test('Fila por revisar', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('fila');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; process.env.URL_CLIENTES = 'https://websites.timewins.ai';
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, opcion_elegida int, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js'); await edb.migrar();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora(); await (await import('../src/prospectos/redes_enriquecer.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const V = await import('../src/mes/venta.js'), I = await import('../src/mes/index.js'), G = await import('../src/mes/generar.js'), F = await import('../src/mes/fechas.js'), Pub = await import('../src/mes/publicar.js'), C = await import('../src/calendario/index.js'), pdb = await import('../src/prospectos/db.js');
  await V.migrarVenta(); await (await import('../src/prospectos/bienvenida.js')).migrarBienvenida(); await (await import('../src/prospectos/suscripcion_prospecto.js')).migrarSuscripcion();
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  const ops = JSON.stringify(['P', 'Z', 'H', 'K', 'I', 'V'].map((l) => ({ letra: l, nombre: l, url: `https://x.example/${l}` })));
  for (const [f, place, extra] of [['aaa111', 'g1', ''], ['bbb222', 'g2', ''], ['ccc333', 'g3', `, propuestas_aprobadas_en=now()`], ['ddd444', 'chat:9', ''], ['eee555', 'g5', ', baja=true'], ['fff666', 'g6', ', prueba=true']]) {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, celular, estado, token, opciones) VALUES ($1,$2,'restaurante','Mérida',$2,'9991112233','construido',$2,$3)`, [place, f, ops]);
    if (extra) await q(`UPDATE prospeccion.negocios SET ${extra.slice(2)} WHERE folio=$1`, [f]);
  }
  const neg = async (f) => pdb.porFolio(f), mes = async (f) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE folio=$1 ORDER BY mes DESC', [f])).rows;
  const si = async () => true, no = async () => false;

  await t.test('apagada no entra nadie; con muestra, solo ese; encendida, los que están por revisar y una sola vez', async () => {
    assert.deepEqual(await I.encargarPorRevisar({ prendido: no, muestra: [] }), []);
    assert.deepEqual(await I.encargarPorRevisar({ prendido: no, muestra: ['bbb222'] }), ['bbb222']);
    assert.deepEqual(await I.encargarPorRevisar({ prendido: si }), ['aaa111'], 'ni aprobados, ni del chat, ni bajas, ni el de prueba');
    assert.deepEqual(await I.encargarPorRevisar({ prendido: si }), []);
    const [m] = await mes('aaa111'); assert.ok(m.flotante && m.por_revisar && !m.inicio);
  });
  await t.test('los 29: entran una sola vez, sin encender el interruptor; pasado el tope no sigue ninguno', async () => {
    const L = await import('../src/mes/lote.js'), A = await import('../src/prospectos/automaticos.js');
    await q(`DELETE FROM prospeccion.meses WHERE negocio_id IN (SELECT id FROM prospeccion.negocios WHERE folio='aaa111')`);
    assert.equal(await L.estado(), null); assert.deepEqual(await L.frenados(), []);
    assert.deepEqual(await L.soltarUnaVez({ encargar: I.encargarPorRevisar, muestra: ['bbb222'] }), ['aaa111']);
    assert.equal(await L.soltarUnaVez({ encargar: I.encargarPorRevisar, muestra: ['bbb222'] }), null); assert.equal(await A.encendido('fila_mes', { fresco: true }), false);
    const [m] = await mes('aaa111'), otro = await I.siguiente({ enEspera: ['bbb222'] }); assert.equal(otro.id, m.id);
    await q('UPDATE prospeccion.meses SET gasto=$2 WHERE id=$1', [m.id, JSON.stringify({ letras: 1e6 })]);
    assert.deepEqual(await L.frenados(), ['aaa111']); assert.equal(await I.siguiente({ enEspera: ['bbb222'] }), null); assert.match(JSON.stringify(await L.decir()), /"listos":0,"de":1/);
    await q(`UPDATE prospeccion.meses SET gasto='{}' WHERE id=$1`, [m.id]);
    await q(`UPDATE prospeccion.meses SET publicaciones='[{"n":1}]', estado='videos' WHERE id=$1`, [m.id]);
    assert.equal(await L.repetirUnaVez({ folio: 'aaa111', clave: 'k' }), 1); assert.deepEqual((await mes('aaa111'))[0].publicaciones, []); assert.equal((await mes('aaa111'))[0].estado, 'pendiente');
    assert.equal(await L.repetirUnaVez({ folio: 'aaa111', clave: 'k' }), 0);
  });
  await t.test('detenida: no sigue nadie que esté por revisar, ni a medias ni sus textos, tampoco al reiniciar; los aprobados y "Modificar video" sí', async () => {
    const L = await import('../src/mes/lote.js'), [m] = await mes('aaa111'), pon = (x) => q(`UPDATE prospeccion.meses SET ${x} WHERE id=$1`, [m.id]), sigue = async (x = {}) => (await I.siguiente({ enEspera: ['bbb222'], ...x }))?.id ?? null;
    await pon(`publicaciones='[{"n":1,"estado":"lista","video":"v"},{"n":2,"estado":"pendiente"}]', estado='videos', error=NULL`);
    assert.equal(await sigue(), m.id, 'suelta, sigue donde iba');
    assert.equal(await L.detenerUnaVez(), true); assert.equal(await L.detenerUnaVez(), false, 'otro arranque no cambia nada'); assert.ok(await L.detenida());
    assert.equal(await sigue(), null, 'tampoco el que iba a medias'); assert.deepEqual(await I.pasada(), { nada: true });
    assert.equal((await mes('aaa111'))[0].publicaciones.length, 2, 'lo hecho se queda');
    assert.ok((await L.decir()).detenida);
    await pon(`publicaciones='[]', estado='pendiente'`);
    assert.equal(await sigue(), null); assert.equal(await sigue({ sinGuiones: true }), null); assert.deepEqual(await I.pasadaGuiones(), { nada: true });
    await pon('por_revisar=false'); assert.equal(await sigue(), m.id, 'aprobado: ya no es de esta fila');
    await pon(`por_revisar=true, listo_en=now(), estado='videos'`); assert.equal(await sigue(), m.id, 'terminado y con un video por rehacer');
    await pon(`listo_en=NULL, estado='pendiente'`); assert.equal(await sigue(), null);
    await L.seguir(); assert.equal(await L.detenida(), null); assert.equal(await sigue(), m.id); assert.equal(await L.detenerUnaVez(), false, 'soltarla no se deshace al reiniciar');
  });
  await t.test('si cambian las reglas de los textos, el carril de guiones retoma al que aún no se revisa, y a nadie más', async () => {
    const [m] = await mes('aaa111'), con = JSON.stringify([{ n: 1, estado: 'pendiente' }]); await q(`UPDATE prospeccion.meses SET estado='listo' WHERE id<>$1`, [m.id]);
    const cual = async (v, rev = null) => { await q('UPDATE prospeccion.meses SET publicaciones=$2, guion_v=$3, revisado_en=$4 WHERE id=$1', [m.id, con, v, rev]); return (await I.siguiente({ sinGuiones: true, enEspera: [] }))?.id; };
    assert.equal(await cual(G.versionDe([]) - 1), m.id); assert.equal(await cual(G.versionDe([])), undefined); assert.equal(await cual(1, new Date()), undefined);
    // El aviso "el material dio para 29 de 30" de la vuelta anterior no lo deja fuera; un error de verdad sí (Crush, 23-dic-2026).
    const conError = async (e) => { await q('UPDATE prospeccion.meses SET error=$2, revisado_en=NULL WHERE id=$1', [m.id, e]); return cual(1); };
    assert.equal(await conError('el material dio para 29 de 30 publicaciones'), m.id); assert.equal(await conError('solo tiene 2 fotos que sirvan'), undefined);
    await q(`UPDATE prospeccion.meses SET publicaciones='[]', guion_v=1, revisado_en=NULL, estado='pendiente', error=NULL`);
  });
  await t.test('un mes terminado cuyos videos no se oyeron vuelve solo para oírlos; si ya se revisó o se oyeron todos, no', async () => {
    const [m] = await mes('aaa111'), pon = async (oido, rev) => { await q(`UPDATE prospeccion.meses SET estado='listo', publicaciones=$2, revisado_en=$3 WHERE id=$1`, [m.id, JSON.stringify([{ n: 1, dia: 1, estado: 'lista', video: 'v', oido }]), rev]); return G.reabrirSinOir(); };
    assert.deepEqual(await pon(null, null), ['aaa111']); assert.equal((await mes('aaa111'))[0].estado, 'videos'); assert.deepEqual(await pon('hola', null), []); assert.deepEqual(await pon(null, new Date()), []);
    // La voz leyó "doce y media del día de la noche" (23-dic-2026): vuelve solo si ya se rehízo, y a lo más tres veces.
    const mal = 'Seguimos hasta las 12:30 del día de la noche.'; assert.deepEqual(await pon(mal, null), []); await q(`UPDATE prospeccion.meses SET mejoras='{"con":["giro"]}' WHERE id=$1`, [m.id]);
    assert.deepEqual(await pon('Abrimos todo el día, hasta la noche', null), []); assert.deepEqual(await pon(mal, null), ['aaa111']); assert.deepEqual(await pon(mal, new Date()), []); await q(`UPDATE prospeccion.meses SET mejoras=NULL WHERE id=$1`, [m.id]);
    await q(`UPDATE prospeccion.meses SET publicaciones='[]', revisado_en=NULL, estado='pendiente' WHERE id=$1`, [m.id]);
  });
  await t.test('los aprobados van antes que los que esperan; al aprobarlo pasa adelante con el mismo bloque', async () => {
    await G.encargarPrimero(await neg('ccc333'));
    assert.equal((await I.siguiente({ enEspera: [] })).negocio_id, (await neg('ccc333')).id);
    await G.encargarPrimero(await neg('aaa111')); const l = await mes('aaa111'); assert.equal(l.length, 1); assert.equal(l[0].por_revisar, false);
    await q(`DELETE FROM prospeccion.meses WHERE negocio_id=$1`, [(await neg('ccc333')).id]);
  });
  const lista = async (f) => { const [m] = await mes(f), c = await C.guardar({ referencia: `prospecto:${f}:${m.mes}`, negocio: f, mes: m.mes, flotante: m.flotante, inicio: m.inicio, publicaciones: pubs().map(({ decision, ...p }) => p) });
    await q(`UPDATE prospeccion.meses SET estado='listo', calendario=$2, revisado_en=now(), publicaciones=$3 WHERE id=$1`, [m.id, c.token, JSON.stringify(pubs().map((p) => ({ ...p, estado: 'lista' })))]); return c.token; };
  await t.test('elige el 23 de diciembre: su día 1 es ese; si cambia de página antes de contratar, se vuelve a contar; al contratar queda fijo', async () => {
    const tk = await lista('aaa111'), n = await neg('aaa111');
    assert.equal(await F.alAceptar(n, { ahora: new Date('2026-12-24T02:00:00Z') }), '2026-12-23', 'fecha de Mérida'); assert.equal((await C.leer(tk)).inicio, '2026-12-23');
    await F.alAceptar(n, { ahora: new Date('2026-12-25T18:00:00Z') }); assert.equal((await mes('aaa111'))[0].inicio, '2026-12-25');
    await q(`UPDATE prospeccion.negocios SET pago_estado='pagado' WHERE folio='aaa111'`); await q(`UPDATE prospeccion.meses SET pagado_en='2026-12-28T18:00:00Z' WHERE calendario=$1`, [tk]);
    assert.equal(await F.alAceptar(await neg('aaa111'), { ahora: new Date('2026-12-30T18:00:00Z') }), null); assert.equal(await F.alContratar(await neg('aaa111')), '2026-12-25');
  });
  await t.test('los cinco de enero también cuentan desde que eligen, sin tocar sus videos', async () => {
    const n = await neg('ccc333'); await G.encargar(n.id, { mes: '2027-01' }); const tk = await lista('ccc333'), antes = (await mes('ccc333'))[0].publicaciones;
    assert.equal(await F.alAceptar(n, { ahora: new Date('2026-12-26T18:00:00Z') }), '2026-12-26');
    const c = await C.leer(tk), [m] = await mes('ccc333'); assert.ok(c.flotante && m.flotante); assert.equal(c.inicio, '2026-12-26'); assert.deepEqual(m.publicaciones, antes);
  });
  await t.test('la primera sale al tener las dos cosas, a cualquier hora y una vez; luego una por día a las 11', async () => {
    const n = await neg('aaa111'), [m] = await mes('aaa111'), pedidos = [], pedir = async (r, b) => { pedidos.push([r, b]); return r.endsWith('listar') ? { conexiones: [{ id: 'fb', red: 'facebook', estado: 'activa' }] } : { publicaciones: [{ id: 'p' }] }; };
    const noche = new Date('2026-12-29T03:00:00Z'), primera = (x = {}) => Pub.publicarPrimera(n, { ahora: noche, prendido: si, pedir, avisar: async () => {}, ...x });
    assert.deepEqual(await primera({ prendido: no }), { apagado: true });
    await C.decidir(m.calendario, { dia: 'todas', que: 'aprobar' });
    assert.deepEqual(await primera(), { nada: true }, 'aprobó pero no ha conectado'); assert.equal(pedidos.length, 0);
    await q(`UPDATE prospeccion.negocios SET publicador_cliente_id='c1', redes_conectadas_en=now() WHERE id=$1`, [n.id]);
    const pon = (s) => q(`UPDATE prospeccion.negocios SET ${s} WHERE id=$1`, [n.id]), nada = async (s, por) => { await pon(s); assert.deepEqual(await primera(), { nada: true }, por); assert.deepEqual(await Pub.pasadaPublicar({ ahora: new Date('2026-12-28T18:00:00Z'), prendido: si, pedir }), [], por); };
    await nada(`plan_clave=NULL, plan_hasta=NULL`, 'pagó, pero no un plan'); await nada(`plan_clave='anio'`, 'plan sin fecha guardada'); await nada(`plan_clave='trimestre', plan_hasta='2026-12-01'`, 'plan terminado');
    await nada(`plan_clave='mes', plan_hasta=NULL, suscripcion_estado='pago_fallido'`, 'no pasó su cobro'); await nada(`suscripcion_estado='activa', pago_estado='liga_enviada'`, 'no ha pagado'); await nada(`pago_estado='baja'`, 'canceló');
    assert.equal(pedidos.length, 0); await pon(`pago_estado='pagado'`);
    assert.equal((await primera()).dia, 4, 'la de ese día (28 dic), aunque sean las 9 de la noche'); assert.deepEqual(await primera(), { nada: true });
    const alas = async (d) => (await Pub.pasadaPublicar({ ahora: new Date(d), prendido: si, pedir, avisar: async () => {} }))[0]?.dia;
    assert.equal(await alas('2026-12-28T18:00:00Z'), undefined); assert.equal(await alas('2026-12-29T18:00:00Z'), 5); assert.equal(await alas('2026-12-30T16:00:00Z'), undefined, 'antes de las 11 no'); assert.equal(await alas('2026-12-30T18:00:00Z'), 6);
  });
  await t.test('si el equipo cambia el texto de una aprobada, no sale hasta que el cliente la apruebe otra vez', async () => {
    const [m] = await mes('aaa111'), tk = m.calendario, est = async (d) => (await C.leer(tk)).decisiones[d]?.estado, igual = (await C.leer(tk)).publicaciones.find((p) => p.dia === 8).texto;
    await C.decidir(tk, { dia: 8, que: 'texto', texto: igual }, { por: 'equipo' }); assert.equal(await est(8), 'aprobada', 'mismo texto: sigue aprobada');
    await C.decidir(tk, { dia: 8, que: 'texto', texto: 'Lo cambió el cliente' }); assert.equal(await est(8), 'aprobada', 'lo cambió él mismo');
    await C.decidir(tk, { dia: 8, que: 'texto', texto: 'Lo cambió el equipo' }, { por: 'equipo' }); assert.equal(await est(8), null);
    const c = await C.leer(tk), solo = { ...c, decisiones: { 8: c.decisiones[8] } }; assert.equal(Pub.laDeHoy([solo], new Date('2027-01-05T18:00:00Z')), null);
    await C.decidir(tk, { dia: 8, que: 'aprobar' }); assert.equal(await est(8), 'aprobada');
  });
  await t.test('encenderla: con algo aprobado que saldría solo se queda apagada; sin eso se enciende una vez y no se vuelve a prender', async () => {
    const A = await import('../src/prospectos/automaticos.js'), van = async () => (await A.interruptores({ fresco: true })).publicar_mes, callado = () => {};
    const r = await Pub.encenderPublicarUnaVez({ log: callado }); assert.equal(r.encendida, false); assert.deepEqual(r.saldrian, ['aaa111']); assert.equal(await van(), false);
    await q(`UPDATE prospeccion.negocios SET redes_conectadas_en=NULL WHERE folio='aaa111'`);
    assert.equal((await Pub.encenderPublicarUnaVez({ log: callado })).encendida, true); assert.equal(await van(), true);
    await A.cambiar('publicar_mes', false); assert.equal(await Pub.encenderPublicarUnaVez({ log: callado }), null); assert.equal(await van(), false, 'apagada a mano se queda apagada');
    await q(`UPDATE prospeccion.negocios SET redes_conectadas_en=now() WHERE folio='aaa111'`);
  });
  await t.test('las 30 que siguen empiezan el día de su primer cobro, y los días que se le pasaron salen antes', async () => {
    assert.equal(V.finRegalo(null, new Date('2026-12-28T18:00:00Z')).toISOString(), '2027-01-27T18:00:00.000Z');
    assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-16T18:00:00Z') }), []);
    assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-17T18:00:00Z') }), ['aaa111']); assert.deepEqual(await Pub.encargarSiguientes({ ahora: new Date('2027-01-18T18:00:00Z') }), []);
    const l = await mes('aaa111'); assert.equal(l.length, 2); assert.equal(l[0].inicio, '2027-01-27'); assert.ok(l[0].flotante);
    const c = await C.leer(l[1].calendario), dec = Object.fromEntries(pubs().map((p) => [p.dia, { estado: 'aprobada', ...(p.dia > 3 ? { publicada_en: `${fechaDe(c, p.dia)}T17:00:00Z` } : {}) }]));
    assert.equal(Pub.laDeHoy([{ ...c, decisiones: dec }], new Date('2027-01-24T18:00:00Z')).p.dia, 1, 'el hueco lo llena la que se quedó atrás');
  });
});
