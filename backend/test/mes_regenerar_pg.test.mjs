// Rehacer los calendarios con las mejoras, con Postgres (PRUEBAS_PG_URL): se guarda lo anterior, no se toca lo que alguien decidió, queda
// dicho con qué se hizo cada uno y hay freno de gasto. La IA y los videos están simulados; nada sale del servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Rehacer los calendarios con las mejoras', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('rehacer');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), R = await import('../src/mes/regenerar.js'), M = await import('../src/mes/index.js'), C = await import('../src/calendario/index.js'), A = await import('../src/prospectos/automaticos.js');
  await (await import('../src/mes/venta.js')).migrarVenta();
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) SELECT 'p'||i, 'rest0'||i, 'restaurante', 'z', 'Resto '||i, 'tok'||i FROM generate_series(1,7) i`);

  let vuelta = 'viejo';
  const deps = {
    materialDe: async (n) => ({ nombre: n.nombre, giro: 'Restaurante', redes: {}, logo: null, direccion: {}, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: Array.from({ length: 6 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: '', que: 'foto' })) }),
    catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async (ps) => { for (const p of ps) p.pantallas = (await import('../src/mes/pantallas.js')).PANTALLAS_V; },
    escribir: async (m, { cuantas, previas }) => ({ publicaciones: Array.from({ length: cuantas }, (_, i) => { const k = previas.length + i; return { angulo: 'producto', tema: `t${k}`, fuente: { cita: 'x' }, texto: `Texto ${vuelta} ${k}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((k + j) % 6) + 1), pantalla: `P${k}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos' } }; }) }),
    pieza: async (n, ref) => ({ url: `https://pub.mx/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, oir: async () => null, mirar: async () => ({ ok: true, motivos: [] }), revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), guardarImagen: async () => 'https://x.mx/portada.jpg', escritos: async (f) => (f === 'rest07' ? [{}] : []),
  };
  const escritos = deps.escritos, logs = [], log = (x) => logs.push(x);
  const hacer = async (i) => { const f = await G.encargar(i, { mes: '2027-01', flotante: true, porRevisar: true }); return G.preparar(f.id, { deps: { ...deps, escritos: async () => [] }, log }); };
  const fila = async (folio) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1', [folio])).rows[0];
  for (let i = 1; i <= 7; i++) assert.equal((await hacer(i)).estado, 'listo');
  const antes = await fila('rest01'), cal = async (x) => C.porReferencia(`prospecto:${x}:2027-01`);
  assert.deepEqual(antes.mejoras.con, ['giro']); assert.deepEqual(antes.mejoras.van, { ideas: 0, tendencias: 0, ofertas: 0, inspiradas: 0 });
  // 2: el equipo corrigió un texto; 3: ya se le envió; 4: mandaron cambiar un video; 5: la operadora aprobó las 30; 7: escrito a mano.
  await C.decidir((await cal('rest02')).token, { dia: 3, que: 'texto', texto: 'Un texto corregido a mano por la operadora, distinto.' }, { por: 'equipo' });
  await q(`UPDATE prospeccion.meses SET enviado_en=now() WHERE negocio_id=3`); await q(`UPDATE prospeccion.meses SET publicaciones=jsonb_set(publicaciones,'{0,rehecha}','true') WHERE negocio_id=4`); await q(`UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=5`);

  // La fila de los 29 está detenida: rehacer no la suelta, y solo avanzan los que se están rehaciendo. El 6 tenía sus textos escritos sin videos.
  const L = await import('../src/mes/lote.js'); await L.detenerUnaVez();
  await q(`UPDATE prospeccion.meses SET listo_en=NULL, estado='videos', publicaciones=(SELECT jsonb_agg(p - 'video' || '{"estado":"pendiente"}'::jsonb) FROM jsonb_array_elements(publicaciones) p) WHERE negocio_id=6`);

  await t.test('sin plan no pasa nada', async () => { assert.equal(await M.siguiente(), null, 'la fila detenida no sigue'); assert.equal(await R.correrPlan({ plan: null }), null); assert.equal(await R.estadoTanda(), null); });
  await t.test('primero uno: guarda lo anterior con su calendario, lo hace de nuevo y dice con qué', async () => {
    const plan = { paso: 'prueba', encender: ['tendencias_mes'], folios: ['rest02', 'rest01', 'rest06'], cuantos: 1 };
    assert.deepEqual((await R.correrPlan({ plan, escritos, log })).entran, ['rest01']); assert.equal(await R.correrPlan({ plan, escritos, log }), null, 'un reinicio no lo repite');
    assert.equal((await A.interruptores({ fresco: true })).tendencias_mes, true);
    const g = (await q('SELECT * FROM prospeccion.meses_respaldo')).rows; assert.equal(g.length, 1); assert.deepEqual(g[0].fila.publicaciones, antes.publicaciones); assert.equal(g[0].calendario.token, antes.calendario); assert.equal(g[0].calendario.publicaciones.length, 30);
    const f = await fila('rest01'); assert.equal(f.publicaciones.length, 0); assert.equal(f.estado, 'pendiente'); assert.equal(f.listo_en, null);
    assert.equal((await M.siguiente()).id, f.id); await A.cambiar('tendencias_mes', false); vuelta = 'nuevo';
    const h = await G.preparar(f.id, { deps, log }); assert.equal(h.estado, 'listo'); assert.equal(h.publicaciones.length, 30); assert.ok(h.publicaciones.every((p) => p.texto.startsWith('Texto nuevo')));
    // Dos salieron con la hora mal dicha: al reiniciar vuelven solos, se hace solo su video y el texto queda igual.
    const mal = structuredClone(h.publicaciones); for (const k of [3, 9]) mal[k].oido = 'Cerramos a las 12:30 del día de la noche.'; for (const [k, p] of mal.entries()) if (k !== 3 && k !== 9) p.oido = 'bien';
    await q(`UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1`, [f.id, JSON.stringify(mal)]);
    const otros = (await q(`SELECT id FROM prospeccion.meses WHERE estado='listo' AND id<>$1`, [f.id])).rows.map((x) => x.id);
    await G.reabrirSinOir(); assert.equal((await q('SELECT estado FROM prospeccion.meses WHERE id=$1', [f.id])).rows[0].estado, 'videos'); await q(`UPDATE prospeccion.meses SET estado='listo' WHERE id = ANY($1)`, [otros]);
    const r = await G.preparar(f.id, { deps, log }); assert.equal(r.estado, 'listo');
    assert.deepEqual(r.publicaciones.filter((p, k) => p.video !== mal[k].video).map((p) => p.n), [mal[3].n, mal[9].n]); assert.deepEqual(r.publicaciones.map((p) => p.texto), mal.map((p) => p.texto));
    assert.equal(h.calendario, antes.calendario, 'la misma liga'); assert.notEqual(h.publicaciones[0].video, antes.publicaciones[0].video, 'video nuevo'); assert.ok((await cal('rest01')).publicaciones.every((p) => p.texto.startsWith('Texto nuevo')));
  });
  await t.test('luego todos los que se puede; los demás se quedan y dice por qué', async () => {
    const r = await R.correrPlan({ plan: { paso: 'todos' }, escritos, log }), no = Object.fromEntries(r.quedan.map((x) => [x.folio, x.no.join(' ')]));
    assert.deepEqual(r.entran, ['rest06']); assert.ok(await L.detenida(), 'la fila sigue detenida'); assert.deepEqual((await fila('rest06')).publicaciones, [], 'sus textos viejos no se usan: se escriben otra vez antes de los videos');
    assert.match(no.rest02, /corregidos a mano/); assert.match(no.rest03, /envió/); assert.match(no.rest04, /mandó cambiar/); assert.match(no.rest05, /aprobó las 30/); assert.match(no.rest07, /a mano/);
    for (const x of ['rest02', 'rest03', 'rest04', 'rest05', 'rest07']) { const f = await fila(x); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); }
    assert.equal((await q(`SELECT count(*)::int n FROM prospeccion.meses_respaldo WHERE folio='rest01'`)).rows[0].n, 1, 'el ya hecho no se hace dos veces');
    assert.match(logs.join('\n'), /se queda como está rest02 Resto 2: tiene textos corregidos a mano/);
  });
  await t.test('el negocio que pasa de su tope se detiene solo él; los demás siguen, y con el total pasado se detienen todos', async () => {
    const gasta = (id, letras) => q(`UPDATE prospeccion.meses SET gasto=$2 WHERE negocio_id=$1`, [id, JSON.stringify({ ia: {}, letras, minutos_oidos: 0 })]);
    assert.equal((await M.siguiente()).negocio_id, 6);
    // Uno ya entregado que salió caro no detiene a nadie.
    await gasta(1, 60000); let e = await R.estadoTanda(); assert.equal(e.frenada, false); assert.deepEqual(e.detenidos, []); assert.equal((await M.siguiente()).negocio_id, 6);
    // El que se está haciendo y pasa de 1.75 se detiene y deja su lugar.
    await gasta(6, 60000); e = await R.estadoTanda(); assert.deepEqual(e.detenidos.map((x) => [x.folio, x.usd.toFixed(2)]), [['rest06', '1.80']]); assert.equal(e.haciendo, 0); assert.equal(await M.siguiente(), null);
    await R.decirTanda(log); assert.match(logs.at(-1), /TERMINADA; detenidos por su tope de 1\.75: rest06 \(1\.80\)/);
    await gasta(1, 20000); await gasta(6, 0); assert.equal((await M.siguiente()).negocio_id, 6);
    assert.equal((await R.estadoTanda({ tope_total: 0.5 })).frenada, true); assert.deepEqual(R.frenadosTanda(await R.estadoTanda({ tope_total: 0.5 })), ['rest06']);
  });
  await t.test('en pausa no empieza ni sigue ninguno, no se borra nada, y al reanudar sigue donde iba', async () => {
    const antes = await fila('rest06'); assert.deepEqual(await R.correrPlan({ plan: { paso: 'pausa-x', pausar: 'espera algo' }, log }), { pausa: 'espera algo' });
    assert.equal(await M.siguiente(), null); assert.equal(await M.siguiente({ sinGuiones: true }), null); assert.deepEqual(await R.avanzar({ escritos, log }), []); assert.match((await R.frenoDe(antes))({}), /detenida: espera algo/);
    assert.match(logs.at(-1), /DETENIDA: espera algo; a medias o sin empezar: rest06/); assert.deepEqual((await fila('rest06')).publicaciones, antes.publicaciones);
    assert.equal(await R.correrPlan({ plan: { paso: 'pausa-x', pausar: 'espera algo' }, log }), null, 'una sola vez');
    await R.correrPlan({ plan: { paso: 'sigue-x', seguir: true }, log }); assert.equal((await M.siguiente()).negocio_id, 6); assert.equal((await R.estadoTanda()).frenada, false);
  });
  await t.test('a media hechura: los textos y los videos que ya llevaba se quedan, y no se pide ni uno más', async () => {
    const f = await fila('rest06'), freno = await R.frenoDe(f); assert.equal(freno({ letras: 1000 }), null); assert.match(freno({ letras: 60000 }), /pasó de su tope de 1\.75/);
    assert.equal(await R.frenoDe({ ...f, listo_en: new Date() }), null, 'el ya entregado no se detiene'); assert.equal(await R.frenoDe(await fila('rest02')), null, 'ni el que no es de la tanda');
    let hechos = 0; const r = await G.preparar(f.id, { deps: { ...deps, pieza: async (n, ref) => { hechos += 1; return { url: `https://pub.mx/${ref}.mp4`, duracion: 14 }; } }, log, frenar: () => (hechos >= 6 ? 'pasó de su tope' : null) });
    assert.equal(r.estado, 'videos'); assert.equal(r.error, 'pasó de su tope'); assert.equal(r.publicaciones.length, 30); assert.ok(hechos >= 6 && hechos < 12, `hizo ${hechos}`); assert.equal(r.publicaciones.filter((p) => p.video).length, hechos);
    let van = 0; await q(`UPDATE prospeccion.meses SET publicaciones='[]', ideas=NULL, estado='pendiente', error=NULL WHERE id=$1`, [f.id]);
    await assert.rejects(G.preparar(f.id, { deps: { ...deps, escribir: async (m, o) => { const x = await deps.escribir(m, o); await o.alGuardar?.(x.publicaciones); return x; } }, log, solo: 'guiones', frenar: () => (++van ? 'pasó de su tope' : null) }), /pasó de su tope/); assert.ok((await fila('rest06')).publicaciones.length > 0, 'lo escrito queda guardado');
    await q(`UPDATE prospeccion.meses SET publicaciones='[]', ideas=NULL, estado='pendiente', error=NULL, calendario=NULL WHERE id=$1`, [f.id]);
  });
  await t.test('si la operadora lo aprueba mientras, no se vacía', async () => {
    await q(`UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=6`); assert.deepEqual((await R.rehacerMes('rest06', { escritos })).no, ['la operadora ya aprobó las 30']);
  });
  await t.test('de a dos: el calendario de los demás se sigue viendo hasta su turno, y si la tanda se frena se quedan con el suyo', async () => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) SELECT 'p'||i, 'rest'||i, 'restaurante', 'z', 'Resto '||i, 'tok'||i FROM generate_series(11,15) i`);
    const ids = (await q(`SELECT id FROM prospeccion.negocios WHERE folio LIKE 'rest1_' ORDER BY id`)).rows.map((x) => x.id);
    await L.seguir(); vuelta = 'viejo'; for (const i of ids) assert.equal((await hacer(i)).estado, 'listo');
    await q(`UPDATE prospeccion.config SET valor=now()::text WHERE clave='fila_detenida'`); await q(`UPDATE prospeccion.meses SET revisado_en=NULL, listo_en=now(), estado='listo' WHERE negocio_id=6`);
    await q(`UPDATE prospeccion.meses SET listo_en=NULL WHERE negocio_id=$1`, [ids[4]]);
    const vacio = async (x) => !(await fila(x)).publicaciones.length, r = await R.correrPlan({ plan: { paso: 'otros' }, escritos, log });
    assert.deepEqual(r.entran, ['rest15', 'rest11', 'rest12', 'rest13', 'rest14'], 'primero el que no tenía calendario completo');
    assert.deepEqual([await vacio('rest15'), await vacio('rest11'), await vacio('rest12'), await vacio('rest14')], [true, true, false, false]);
    assert.deepEqual(await R.avanzar({ escritos, log }), [], 'con dos en marcha no empieza otro');
    const listo = async (folio, letras) => q(`UPDATE prospeccion.meses SET listo_en=now(), estado='listo', gasto=$2 WHERE negocio_id=(SELECT id FROM prospeccion.negocios WHERE folio=$1)`, [folio, JSON.stringify({ ia: {}, letras, minutos_oidos: 0 })]);
    await listo('rest15', 30000); assert.deepEqual(await R.avanzar({ escritos, log }), ['rest12']);
    // Mientras esperaba, la operadora aprobó el 13: se queda con el suyo y sigue el 14.
    await q(`UPDATE prospeccion.meses SET revisado_en=now() WHERE negocio_id=$1`, [ids[2]]); await listo('rest11', 30000);
    assert.deepEqual(await R.avanzar({ escritos, log }), ['rest14']); assert.equal(await vacio('rest13'), false); assert.match(logs.join('\n'), /se queda como está rest13: la operadora ya aprobó las 30/);
    await q(`UPDATE prospeccion.meses SET intentos=6, estado='error' WHERE negocio_id=$1`, [ids[1]]);
    const e = await R.estadoTanda(); assert.equal(e.haciendo, 1); assert.deepEqual(e.atorados, ['rest12']); assert.equal(e.cola.length, 0);
  });
  await t.test('frenada por el total, nadie más pierde su calendario', async () => {
    await q(`UPDATE prospeccion.config SET valor=(valor::jsonb || '{"cola":["rest13"]}'::jsonb)::text WHERE clave='regenera'`); await q(`UPDATE prospeccion.meses SET revisado_en=NULL WHERE negocio_id=(SELECT id FROM prospeccion.negocios WHERE folio='rest13')`);
    await q(`UPDATE prospeccion.meses SET gasto='{"ia":{},"letras":900000,"minutos_oidos":0}' WHERE listo_en IS NOT NULL`);
    assert.ok((await R.estadoTanda()).frenada); assert.deepEqual(await R.avanzar({ escritos, log }), []); assert.equal((await fila('rest13')).publicaciones.length, 30);
  });
});
