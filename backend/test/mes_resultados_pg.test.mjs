// Aprender de los resultados, de punta a punta con Postgres (PRUEBAS_PG_URL): se publica un mes → una semana después se leen sus
// números → se ajustan los pesos → el mes que sigue se escribe con ellos. El publicador está simulado y los números son DE EJEMPLO
// (resultados_ejemplo.js): ningún negocio es real y nada sale a internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Aprender de los resultados', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('resultados');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; delete process.env.PUBLICADOR_SERVICIO_CLAVE;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const R = await import('../src/mes/resultados.js'), G = await import('../src/mes/generar.js'), Pub = await import('../src/mes/publicar.js'), C = await import('../src/calendario/index.js'), A = await import('../src/prospectos/automaticos.js');
  const { azar, metricasEjemplo } = await import('../src/mes/resultados_ejemplo.js'), { ANGULOS, escribir } = await import('../src/mes/guion.js'), { familiaDe } = await import('../src/mes/aprender.js');
  await G.migrar(); await (await import('../src/mes/venta.js')).migrarVenta(); await (await import('../src/prospectos/bienvenida.js')).migrarBienvenida();
  const original = globalThis.fetch, salio = [];
  globalThis.fetch = async (u) => { salio.push(String(u?.url || u)); throw new Error('sin internet en la prueba'); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); setTimeout(() => process.exit(), 300).unref(); });

  const angulos = Object.keys(ANGULOS).filter((a) => !['promocion', 'evento'].includes(a)), folios = ['ejem01', 'ejem02', 'ejem03', 'ejem04'];
  const guion = (d, k) => ({ n: d, dia: d, angulo: angulos[(d * 7 + k) % angulos.length], tema: `tema ${d}`, formato: ['cine', 'album', 'marco'][d % 3], fuente: { cita: 'x' }, texto: `Texto ${d}`, estado: 'lista', duracion: 14, portada: 1, video: `https://x.mx/${d}.mp4`, imagen: `https://x.mx/${d}.jpg`, oido: 'x',
    escenas: [0, 1, 2].map((j) => ({ foto: String(j + 1), pantalla: `P${d}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Ya.' } });
  for (const [k, folio] of folios.entries()) {
    const id = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, publicador_cliente_id) VALUES ($1,$1,'restaurante','z',$2,'Cafetería',$3) RETURNING id`, [folio, `Cafetería de ejemplo ${k + 1}`, `cli-${folio}`])).rows[0].id;
    const pubs = Array.from({ length: 30 }, (_, i) => guion(i + 1, k));
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones) VALUES ($1,'2027-01','listo',$2)`, [id, JSON.stringify(pubs)]);
    const { token } = await C.guardar({ referencia: `prospecto:${folio}:2027-01`, negocio: folio, mes: '2027-01', publicaciones: pubs.map((p) => ({ dia: p.dia, imagen: p.imagen, video: p.video, texto: p.texto })) });
    await C.decidir(token, { dia: 'todas', que: 'aprobar' });
  }
  const negocio = async (f) => (await q('SELECT * FROM prospeccion.negocios WHERE folio=$1', [f])).rows[0], cuantos = async (s, p) => (await q(`SELECT count(*)::int c FROM prospeccion.${s}`, p)).rows[0].c;

  // El publicador de mentiras: publica en las dos redes y después da números en los que a su gente le gustan más los platillos.
  const hechas = new Map(), r = azar(7);
  const publicador = async (ruta, b) => {
    if (ruta.endsWith('listar')) return { conexiones: [{ id: 'fb', red: 'facebook', estado: 'activa' }, { id: 'ig', red: 'instagram', estado: 'activa' }] };
    return { publicaciones: ['facebook', 'instagram'].map((red) => { const id = `${b.cliente_id}-${b.metadata.dia}-${red}`; hechas.set(id, { red, dia: b.metadata.dia, folio: b.cliente_id.slice(4) }); return { id, red }; }) };
  };
  let permiso = false, sinAcceso = null;
  const numeros = async (n, ids) => { if (n.folio === sinAcceso) throw new Error('publicador 502: no contestó'); return ids.map((id) => { const x = hechas.get(id), k = folios.indexOf(x.folio); return { id, red: x.red, post_id: `post-${id}`, publicada: `2027-01-${String(x.dia).padStart(2, '0')}T18:00:30Z`, metricas: metricasEjemplo(r, { angulo: guion(x.dia, k).angulo, red: x.red, tamano: 300 * 3 ** k, gusta: { platillo: 2 }, sinPermiso: !permiso }), falta: permiso ? [] : ['permiso instagram_manage_insights'] }; }); };
  const lunes = (f) => new Date(`${f}T14:00:00Z`), callado = { log: () => {} };

  await t.test('al publicar queda anotado qué salió, en qué red y con qué características', async () => {
    for (let d = 1; d <= 30; d++) for (const f of folios) assert.equal((await Pub.publicarUna(await negocio(f), { ahora: new Date(`2027-01-${String(d).padStart(2, '0')}T18:00:00Z`), pedir: publicador })).dia, d);
    assert.equal(await cuantos('resultados'), 240);
    const x = (await q(`SELECT * FROM prospeccion.resultados WHERE id='cli-ejem01-5-instagram'`)).rows[0], g = guion(5, 0);
    assert.deepEqual(x.rasgos, { angulo: g.angulo, familia: familiaDe(g.angulo), formato: g.formato, dia_semana: 'martes', franja: 'mediodia' });
    assert.deepEqual(x.ficha, { tema: 'tema 5', fotos: ['1', '2', '3'], portada: 1, duracion: 14, corregida: false });
    assert.equal(x.giro, 'cafeteria_panaderia'); assert.equal(x.pieza, 'ejem01:2027-01:5'); assert.equal(x.metricas, null); assert.equal(x.fuente, 'meta');
  });
  await t.test('si anotar falla, la publicación salió igual y no se marca con error', async () => {
    await q('ALTER TABLE prospeccion.resultados RENAME TO resultados_x');
    const n = await negocio('ejem01'), cal = await C.porReferencia('prospecto:ejem01:2027-01'), d = cal.decisiones[30]; delete d.publicada_en;
    await (await import('../src/entrevista/db.js')).q('UPDATE calendarios SET decisiones=$2 WHERE token=$1', [cal.token, JSON.stringify({ ...cal.decisiones, 30: d })]);
    const e = console.error; console.error = () => {};
    const x = await Pub.publicarUna(n, { ahora: new Date('2027-01-30T18:00:00Z'), pedir: publicador }); console.error = e;
    assert.equal(x.error, undefined); assert.equal(x.dia, 30);
    await q('ALTER TABLE prospeccion.resultados_x RENAME TO resultados');
  });
  await t.test('apagado no lee nada', async () => {
    assert.deepEqual((({ resultados, resultados_pesan }) => ({ resultados, resultados_pesan }))(await A.interruptores({ fresco: true })), { resultados: false, resultados_pesan: false });
    assert.equal(await R.pasadaResultados({ ahora: lunes('2027-01-18'), pedir: async () => assert.fail('no debe leer'), ...callado }), null);
  });
  await t.test('encendido: una vez por semana, y solo lo que ya cumplió siete días', async () => {
    await A.cambiar('resultados', true);
    assert.equal(await R.pasadaResultados({ ahora: new Date('2027-01-18T09:00:00Z'), pedir: numeros, ...callado }), null, 'el lunes antes de las 6 no');
    const a = await R.pasadaResultados({ ahora: lunes('2027-01-18'), pedir: numeros, ...callado });
    assert.equal(a.medidas, 4 * 2 * 10, 'del 1 al 10'); assert.equal(await cuantos('resultados WHERE medida_en IS NULL'), 160);
    assert.equal(await R.pasadaResultados({ ahora: lunes('2027-01-19'), pedir: async () => assert.fail('ya se hizo'), ...callado }), null);
    const x = (await q(`SELECT * FROM prospeccion.resultados WHERE id='cli-ejem01-5-instagram'`)).rows[0];
    assert.equal(x.post_id, 'post-cli-ejem01-5-instagram'); assert.equal(new Date(x.publicada_en).toISOString(), '2027-01-05T18:00:30.000Z'); assert.equal(x.metricas.alcance, null); assert.match(x.falta, /instagram_manage_insights/); assert.equal(typeof x.metricas.me_gusta, 'number');
  });
  await t.test('si un negocio falla, los demás siguen y el suyo se lee la semana siguiente; si falla todo, el lunes se espera', async () => {
    const todo = async () => { throw new Error('publicador 503'); };
    assert.equal(await R.pasadaResultados({ ahora: lunes('2027-01-25'), pedir: todo, ...callado }), null);
    assert.equal(await R.pasadaResultados({ ahora: new Date('2027-01-25T14:30:00Z'), pedir: async () => assert.fail('espera una hora'), ...callado }), null);
    sinAcceso = 'ejem02'; permiso = true;
    const b = await R.pasadaResultados({ ahora: new Date('2027-01-25T15:10:00Z'), pedir: numeros, ...callado });
    assert.equal(b.medidas, 3 * 2 * 7); assert.match(b.sin.join(), /ejem02: publicador 502/);
    sinAcceso = null;
    for (const f of ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01']) await R.pasadaResultados({ ahora: lunes(f), pedir: numeros, ...callado });
    assert.equal(await cuantos('resultados WHERE medida_en IS NULL'), 0, 'ninguna se quedó sin medir');
  });
  await t.test('aprendió que gustan los platillos, despacio y sin salirse de los topes', async () => {
    const p = Object.fromEntries((await q(`SELECT ambito, clave, pesos, medidas FROM prospeccion.pesos`)).rows.map((x) => [`${x.ambito}:${x.clave}`, x])), g = p['giro:cafeteria_panaderia'];
    assert.equal(g.medidas, 120); assert.ok(g.pesos.familia.platillo.peso >= 1.2 && g.pesos.familia.platillo.peso <= 1.6, JSON.stringify(g.pesos.familia));
    for (const x of Object.values(p)) for (const y of Object.values(x.pesos)) for (const z of Object.values(y)) assert.ok(z.peso >= 0.6 && z.peso <= 1.6);
    const antes = JSON.stringify(g.pesos); assert.deepEqual(await R.ajustar({ ahora: lunes('2027-03-02') }), [], 'repetir en la misma semana no mueve nada');
    assert.equal(JSON.stringify((await q(`SELECT pesos FROM prospeccion.pesos WHERE ambito='giro'`)).rows[0].pesos), antes);
  });
  await t.test('lo de ejemplo nunca se mezcla con lo de verdad', async () => {
    const n = await negocio('ejem01'), antes = await cuantos('pesos');
    await R.anotarPublicada(n, { mes: '2027-01', p: { dia: 1 }, publicaciones: [{ id: 'falsa', red: 'instagram' }], ahora: new Date('2027-02-20T18:00:00Z'), fuente: 'ejemplo' });
    assert.equal((await R.leer({ ahora: lunes('2027-03-08'), pedir: async () => assert.fail('no es de verdad') })).medidas, 0);
    assert.equal((await R.leer({ ahora: lunes('2027-03-08'), fuente: 'ejemplo', pedir: async (_, ids) => ids.map((id) => ({ id, metricas: { me_gusta: 9e6 } })) })).medidas, 1);
    await R.ajustar({ ahora: lunes('2027-03-08'), fuente: 'ejemplo' });
    assert.ok(await cuantos('pesos') > antes); assert.equal(await cuantos(`pesos WHERE fuente='meta'`), antes);
  });

  // El mes que sigue, con el generador de verdad; la IA solo contesta lo que se le pide.
  const nuevo = async (folio, mes, giro = null) => {
    const n = await negocio(folio), vistos = [], fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' })); if (giro) n.giro = giro;
    const f = await G.encargar(n.id, { mes });
    const deps = { materialDe: async () => ({ folio, nombre: n.nombre, giro: 'cafetería', direccion: {}, redes: {}, logo: null, fotos: [...fotos], productos: [], resenas: [{ texto: 'rico', nombre: 'L' }], preguntas: [], publicaciones: [], horarios: 'lunes' }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => [],
      escribir: async (m, o) => { await escribir(m, { ...o, pedir: async (x) => { vistos.push(x.contenido); return { data: { publicaciones: [] } }; } }).catch(() => {}); return { publicaciones: Array.from({ length: o.cuantas }, (_, i) => guion(i + 1, 0)).map(({ n: _n, dia: _d, formato: _f, estado: _e, video: _v, imagen: _i, ...p }) => p) }; } };
    await G.preparar(f.id, { deps, solo: 'guiones', log: (x) => vistos.push(`registro ${x}`) });
    return vistos;
  };
  await t.test('apagado, el mes se escribe como siempre; encendido, con más de lo que funcionó', async () => {
    const antes = await nuevo('ejem01', '2027-04');
    assert.ok(antes.some((x) => /cuántas llevamos; prefiere los que llevan menos/.test(x))); assert.ok(!antes.some((x) => /conviene|según sus resultados/.test(x)));
    await A.cambiar('resultados_pesan', true);
    const v = await nuevo('ejem01', '2027-05');
    assert.ok(v.some((x) => /según sus resultados: más de platillos/.test(x)), v.filter((x) => /^registro/.test(x)).slice(0, 4).join('\n'));
    const cuotasDe = (l) => { const o = {}; for (const x of l) for (const y of x.matchAll(/^([a-z_]+) \(\d+ de (\d+)\)/gm)) o[y[1]] = Number(y[2]); return o; }, c = cuotasDe(v);
    assert.ok(Object.keys(c).length >= 18); assert.ok(Object.values(c).every((x) => x >= 1), 'ningún tipo desaparece');
    const de = (f) => { const l = Object.entries(c).filter(([a]) => familiaDe(a) === f).map(([, x]) => x); return l.reduce((a, b) => a + b, 0) / l.length; }; assert.ok(de('platillo') > de('dudas'), JSON.stringify(c));
  });
  await t.test('un negocio nuevo empieza con lo de su giro; uno de un giro sin datos, como siempre', async () => {
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo) VALUES ('nuevo1','nuevo1','restaurante','z','Cafetería nueva de ejemplo','Coffee shop'), ('nuevo2','nuevo2','inmobiliaria','z','Inmobiliaria de ejemplo','Inmobiliaria')`);
    assert.ok((await R.pesosPara(await negocio('nuevo1'))).familia.platillo > 1.1); assert.equal(await R.pesosPara(await negocio('nuevo2')), null);
  });
  await t.test('los calendarios que ya existían no cambiaron y nada salió a internet', async () => {
    const m = (await q(`SELECT publicaciones, guion_v FROM prospeccion.meses WHERE mes='2027-01' ORDER BY id`)).rows; m.forEach((x, k) => assert.deepEqual(x.publicaciones, Array.from({ length: 30 }, (_, i) => guion(i + 1, k))));
    assert.deepEqual(salio.filter((u) => !/x\.mx/.test(u)), []);
  });
});
