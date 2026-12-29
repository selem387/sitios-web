// De punta a punta con Postgres (PRUEBAS_PG_URL): encargar → 4 de tendencia + 26 → videos → calendario → operadora → negocio.
// La IA, el publicador y ffmpeg son simulados: no se gasta ni se publica nada. Los datos son los de Márago Coffee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import { marago, GUIONES } from './ayuda/marago.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Cuatro de tendencia dentro de las 30', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('tend');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), R = await import('../src/mes/revision.js'), C = await import('../src/calendario/index.js'), T = await import('../src/mes/tendencias.js'), A = await import('../src/prospectos/automaticos.js'), P = await import('../src/calendario/pagina.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) SELECT 'p'||i, 'cafe0'||i, 'cafeteria', 'z', 'Café '||i, 'tok'||i FROM generate_series(1,6) i`);

  const pedidos = [];
  const deps = {
    materialDe: async (n) => ({ ...marago(), folio: n.folio, nombre: n.nombre }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async (ps) => { for (const p of ps) p.pantallas = (await import('../src/mes/pantallas.js')).PANTALLAS_V; return []; },
    escribir: async (m, o) => { pedidos.push(o); const de = T.CONOCIDOS.find((c) => o.formato?.includes(c.nombre)); return { publicaciones: Array.from({ length: o.cuantas }, (_, i) => { const k = o.previas.length + i; return { ...structuredClone(GUIONES[de?.id] || GUIONES.punto_de_vista), angulo: ['producto', 'antojo', 'pregunta'][k % 3], tema: `${de ? de.id : 'normal'} ${k}`, texto: `Texto ${k + 1}`, escenas: [0, 1, 2].map((j) => ({ foto: m.fotos[(k + j) % 8].id, pantalla: `P${k}${j}`, voz: 'uno dos tres' })) }; }) }; },
    pieza: async (n, ref) => ({ url: `https://pub.mx/media/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg'], duracion: 14 }), mirar: async () => ({ ok: true, motivos: [] }), oir: async () => null, guardarImagen: async () => 'https://x.mx/portada.jpg',
  };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0], hacer = async (n, d = {}) => { const f = await G.encargar(n, { mes: '2027-01', flotante: true, porRevisar: true }); await G.preparar(f.id, { deps: { ...deps, ...d }, log: () => {} }); return fila(f.id); };
  const son = (f) => f.publicaciones.filter((p) => p.tendencia);

  await t.test('apagado, el mes sale igual que hoy', async () => {
    assert.equal(await A.encendido('tendencias_mes', { fresco: true }), false, 'nace apagado');
    const f = await hacer(1); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); assert.equal(son(f).length, 0); assert.equal(pedidos.length, 1); assert.equal(pedidos[0].cuantas, 30);
  });
  let f;
  await t.test('encendido, 4 de las 30 son de tendencia, una por semana, y ningún día queda vacío', async () => {
    await A.cambiar('tendencias_mes', true); pedidos.length = 0;
    f = await hacer(2); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); assert.equal(son(f).length, 4);
    assert.deepEqual(pedidos.map((o) => o.cuantas), [1, 1, 1, 1, 26]); assert.deepEqual(son(f).map((p) => Math.ceil(p.dia / 7)), [1, 2, 3, 4]); assert.ok(son(f).every((p) => p.tendencia.origen === 'conocido'), 'sin estudio, formatos conocidos');
    const c = await C.leer(f.calendario); assert.deepEqual(c.publicaciones.map((p) => p.dia), Array.from({ length: 30 }, (_, i) => i + 1)); assert.ok(c.publicaciones.every((p) => p.video && p.texto));
    assert.equal(f.enviado_en, null); assert.equal(f.revisado_en, null, 'pasa por la operadora como todas');
  });
  await t.test('la operadora ve cuáles son y con qué formato; el negocio no, y él aprueba cada una', async () => {
    const c = await C.leer(f.calendario), l = await R.tendencias(c); assert.equal(Object.keys(l).length, 4); assert.ok(Object.values(l).every((x) => /formato conocido, no es de esta semana/.test(x)));
    assert.equal((await R.porRevisar(c)).length, 30); await assert.rejects(() => R.aprobar(c), /Faltan 30/);
    const cal = { ...c, publicaciones: C.conCambios(c) }; assert.match(P.paginaCalendario(cal, C.PLANES, { equipo: true, operador: true, tendencias: l }), /Formato de tendencia: /); assert.doesNotMatch(P.paginaCalendario(cal, C.PLANES, { cliente: true }), /Formato de tendencia: /);
    assert.ok(!JSON.stringify(c.publicaciones).includes('tendencia'), 'lo que se le enseña al negocio no lo dice');
    const Pu = await import('../src/mes/publicar.js'); assert.equal(Pu.laDeHoy([{ ...c, inicio: '2026-12-01', flotante: true }], new Date('2026-12-28T18:00:00Z')), null, 'sin su sí no sale ninguna');
  });
  await t.test('otra cafetería no recibe los mismos formatos mientras haya otros', async () => {
    const g = await hacer(3), a = son(f).map((p) => p.tendencia.id), b = son(g).map((p) => p.tendencia.id); assert.equal(b.length, 4); assert.ok(!b.some((x) => a.includes(x)), `${a} / ${b}`);
  });
  await t.test('si el estudio trae tendencias, esas van primero y queda dicho', async () => {
    const v = (id, mas = {}) => ({ id, nombre: `Viral ${id}`, gancho: 'g', pasos: ['a', 'b'], tipo: 'semana', ...mas });
    const g = await hacer(4, { estudio: async (n, m) => { assert.deepEqual([n.id, m.giro], [4, 'Cafetería']); return [v('x1'), v('x2'), v('baile', { con_fotos: false })]; } });
    assert.deepEqual(son(g).map((p) => p.tendencia.origen).sort(), ['conocido', 'conocido', 'estudio', 'estudio']); assert.ok(!son(g).some((p) => p.tendencia.id === 'baile'));
  });
  await t.test('con el estudio de verdad (mes/estudio), toma lo viral de la semana que nadie apartó', async (st) => {
    const E = await import('../src/mes/estudio/index.js').catch(() => null); if (!E) return st.skip('el estudio por giro todavía no está en esta rama');
    await E.migrar(); const f1 = (id) => ({ id, nombre: `Viral ${id}`, gancho: 'Abre con [su platillo]', pasos: ['a', 'b'], ritmo: 'medio', angulos: ['antojo'] });
    await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, formulas, listo_en) VALUES ('cafeteria','Mérida','semana','p','listo',$1,now()), ('cafeteria','Mérida','mes','p','listo',$2,now())`, [JSON.stringify([f1('s1'), f1('s2')]), JSON.stringify([f1('m1')])]);
    await q(`INSERT INTO prospeccion.estudio_usos (giro, formula, semana, negocio_id, mes) VALUES ('cafeteria','s2','2026-W52',99,'2027-01')`);
    await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, tipo) VALUES ('p77','cafe77','cafeteria','z','Café 77','tok77','Cafetería')`);
    const g = await hacer((await q(`SELECT id FROM prospeccion.negocios WHERE folio='cafe77'`)).rows[0].id), del = son(g).filter((p) => p.tendencia.origen === 'estudio').map((p) => p.tendencia.id);
    assert.deepEqual(del, ['s1'], 'ni la apartada ni la del mes'); assert.equal(son(g).length, 4); assert.equal(g.publicaciones.length, 30);
  });
  await t.test('si no salen, el lugar lo ocupa una normal; un corte a la mitad no las repite', async () => {
    const g = await hacer(5, { escribir: async (m, o) => (o.formato ? { publicaciones: [] } : deps.escribir(m, o)) }); assert.equal(g.publicaciones.length, 30); assert.equal(son(g).length, 0);
    let k = 0; const e = await G.encargar(6, { mes: '2027-01', flotante: true });
    await assert.rejects(G.preparar(e.id, { log: () => {}, deps: { ...deps, escribir: async (m, o) => { if (!o.formato) throw new Error('se cayó'); k++; return deps.escribir(m, o); } } }), /se cayó/);
    assert.equal(son(await fila(e.id)).length, 4, 'ya estaban guardadas'); await G.preparar(e.id, { deps: { ...deps, escribir: async (m, o) => { if (o.formato) k++; return deps.escribir(m, o); } }, log: () => {} });
    const h = await fila(e.id); assert.equal(k, 4); assert.equal(son(h).length, 4); assert.equal(h.publicaciones.length, 30); assert.equal(h.estado, 'listo');
  });
  await t.test('modificar su video conserva el formato; si ya no cabe, sale como una normal', async () => {
    const [a, b] = son(f), c = () => C.leer(f.calendario); pedidos.length = 0;
    await G.rehacer(await c(), a.dia, 'otra foto'); await G.preparar(f.id, { deps, log: () => {} });
    let h = await fila(f.id); assert.match(pedidos[0].formato, new RegExp(a.tendencia.nombre.slice(0, 8).replace(/[¿?]/g, '.'))); assert.equal(pedidos[0].nota, 'otra foto'); assert.equal(h.publicaciones.find((p) => p.dia === a.dia).tendencia.id, a.tendencia.id);
    await G.rehacer(await c(), b.dia, 'sin ese formato'); await G.preparar(f.id, { deps: { ...deps, escribir: async (m, o) => (o.formato ? { publicaciones: [] } : deps.escribir(m, o)) }, log: () => {} });
    h = await fila(f.id); const p = h.publicaciones.find((x) => x.dia === b.dia); assert.equal(p.estado, 'lista'); assert.equal(p.tendencia, undefined); assert.equal(h.publicaciones.length, 30); assert.equal(son(h).length, 3); assert.equal(Object.keys(await R.tendencias(await c())).length, 3);
  });
});
