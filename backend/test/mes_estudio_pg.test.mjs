// El estudio por giro con Postgres (PRUEBAS_PG_URL): nace apagado, no paga dos veces, respeta el tope y nunca da la misma fórmula a dos
// negocios en la misma semana. ScrapeCreators y la IA están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Estudio por giro', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('estudio');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`; delete process.env.SCRAPECREATORS_KEY; delete process.env.ESTUDIO_TOPE_MES;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL, tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric,
    resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS redes_estado text, ADD COLUMN IF NOT EXISTS redes_datos jsonb');
  const G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), E = await import('../src/mes/estudio/index.js'), A = await import('../src/prospectos/automaticos.js'), S = await import('../src/mes/estudio/consultas.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  for (let i = 1; i <= 6; i++) await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, tipo, resenas, token, redes_estado, redes) VALUES ($1,$2,'restaurante','z',$3,'Cafetería',$4,$5,'listo',$6)`, [`p${i}`, `fol${i}`, `Café ${i}`, i, `t${i}`, JSON.stringify({ instagram: { usuario: `cafe_${i}`, seguidores: i * 100 } })]);
  for (let i = 1; i <= 6; i++) await G.encargar(i, { mes: '2027-01' });

  const ahora = new Date(), hace = (d) => Math.floor((ahora - d * 86400e3) / 1000), pedidas = [];
  let credito = true, ia = 0, iaCae = false;
  const falso = ({ quedan = 99, anotar = async () => {} } = {}) => ({ saldo: () => 500 - pedidas.length, verSaldo: async () => 500 - pedidas.length, async pedir(ruta, p) {
    if (!credito) throw new S.SinCredito('Out of credits');
    if (quedan-- <= 0) throw new S.SinPresupuesto('tope');
    pedidas.push([ruta, p]); await anotar(1);
    if (/adLibrary/.test(ruta)) return { searchResults: [1, 2, 3].map((i) => ({ ad_archive_id: `${i}${i}`, page_name: `Coffee ${i}`, start_date: hace(40 + i), is_active: true, collation_count: 1, snapshot: { body: { text: `Tu café número ${'abc'[i - 1]} en Mérida, desde temprano` } } })) };
    if (/user\/posts/.test(ruta)) return { items: [90, 10, 11, 9, 10, 10, 10].map((n, i) => ({ code: `${p.handle}${i}`, taken_at: hace(i + 3), like_count: n, comment_count: 0, caption: { text: `Publicación ${i} de la casa con café` } })) };
    if (/reels/.test(ruta)) return { reels: [] };
    if (/tiktok\/search/.test(ruta)) return { search_item_list: [1, 2, 3, 4].map((i) => ({ aweme_info: { aweme_id: `${i}`, create_time: hace(1), desc: 'latte de cafeteria', author: { unique_id: `u${i}` }, statistics: { digg_count: 1000 * i } } })) };
    return { transcript: 'WEBVTT\n\n00:00:00.1 --> 00:00:02.0\nHola que tal' };
  } });
  const pedir = async (o) => { ia++; if (iaCae) throw new Error('IA caída'); const n = /hasta (\d+)/.exec(o.contenido)[1] - 2; return { model: 'claude-opus-5-6', usage: { input_tokens: 5000, output_tokens: 1000 }, data: { formulas: Array.from({ length: n }, (_, i) => ({ nombre: `Forma ${'abcdefghij'[i]}`, gancho: 'Abre con [una duda de sus clientes]', pasos: ['Responde con [su platillo]', 'Invita a venir'], ritmo: 'medio', angulos: ['pregunta'], con_fotos: true, evidencias: ['h1', 'h2'], por_que: 'x' })) } }; };
  const deps = { cliente: falso, pedir }, pasada = (o = {}) => E.pasada({ deps, clave: () => true, prendido: async () => true, log: () => {}, ahora, ...o }), n = async (id) => (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id])).rows[0];

  await t.test('nace apagado: ni busca ni entra en los textos', async () => {
    const x = await A.interruptores(true); assert.equal(x.estudio_giro, false); assert.equal(x.estudio_textos, false);
    assert.deepEqual(await E.pasada({ deps, clave: () => true, ahora }), { apagado: true });
    assert.deepEqual(await E.formulasPara(await n(1), '2027-01'), []);
    assert.deepEqual(await E.pasada({ deps, prendido: async () => true, ahora }), { sin_clave: true });
    assert.equal(pedidas.length, 0);
  });
  await t.test('sin crédito descansa un día y no lo vuelve a intentar', async () => {
    credito = false; assert.match((await pasada()).motivo, /credits/); credito = true;
    assert.ok((await pasada()).pausa); assert.equal(pedidas.length, 0);
    await q(`DELETE FROM prospeccion.config WHERE clave='estudio_pausa'`);
  });
  await t.test('si falla la IA no se vuelven a pagar las consultas', async () => {
    iaCae = true; assert.deepEqual([(await pasada()).tipo, pedidas.length], ['mes', 9], 'dos de anuncios, seis cuentas y lo que se busca'); iaCae = false;
    assert.deepEqual(pedidas.slice(2, 8).map((x) => x[1].handle), ['cafe_6', 'cafe_5', 'cafe_4', 'cafe_3', 'cafe_2', 'cafe_1'], 'las de más seguidores primero');
    await q(`UPDATE prospeccion.estudios SET latido = now() - interval '7 hours'`);
    assert.equal((await pasada()).estado, 'listo'); assert.equal(pedidas.length, 9);
    const f = (await q(`SELECT * FROM prospeccion.estudios WHERE tipo='mes'`)).rows[0];
    assert.equal(f.consultas, 9); assert.equal(f.formulas.length, 8); assert.ok(f.hallazgos.every((h) => /^https:/.test(h.url) && h.fecha && h.id)); assert.equal(f.gasto.ia['claude-opus-5-6'].veces, 1);
  });
  await t.test('lo viral va aparte, y una vez hechos los dos no gasta más', async () => {
    const r = await pasada(); assert.deepEqual([r.tipo, r.estado], ['semana', 'listo']); assert.equal(pedidas.length, 15, 'tres búsquedas y tres transcripciones');
    assert.equal((await q(`SELECT hallazgos FROM prospeccion.estudios WHERE tipo='semana'`)).rows[0].hallazgos[0].dice, 'Hola que tal');
    assert.deepEqual(await pasada(), { nada: true }); assert.equal((await E.estudiar('cafeteria', 'mes', { ahora, deps, log: () => {} })).estado, 'listo'); assert.equal(pedidas.length, 15);
  });
  await t.test('a la semana siguiente solo se renueva lo viral, y al otro mes las dos cosas', async () => {
    const hoy = new Date('2027-01-06T18:00:00Z'), sem = new Date('2027-01-13T18:00:00Z'), giros = async () => [{ clave: 'pizzeria', negocios: 1 }], marca = (tipo, periodo) => q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado) VALUES ('pizzeria','Mérida',$1,$2,'listo')`, [tipo, periodo]);
    assert.equal((await E.siguiente({ ahora: hoy, giros })).tipo, 'mes'); await marca('mes', '2027-01'); assert.equal((await E.siguiente({ ahora: hoy, giros })).tipo, 'semana'); await marca('semana', '2027-W01');
    assert.equal(await E.siguiente({ ahora: hoy, giros }), null); assert.equal((await E.siguiente({ ahora: sem, giros })).tipo, 'semana');
    assert.equal((await E.siguiente({ ahora: new Date('2027-02-03T18:00:00Z'), giros })).tipo, 'mes');
    await q(`DELETE FROM prospeccion.estudios WHERE giro='pizzeria'`);
  });
  await t.test('uno hecho hace poco no se paga otra vez al cambiar el mes o la semana', async () => {
    const giros = async () => [{ clave: 'pizzeria', negocios: 1 }], en = (d) => E.siguiente({ ahora: new Date(d), giros }).then((x) => x?.tipo || null);
    for (const [tipo, periodo] of [['mes', '2026-12'], ['semana', '2026-W52']]) await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, listo_en) VALUES ('pizzeria','Mérida',$1,$2,'listo','2026-12-26T18:00:00Z')`, [tipo, periodo]);
    assert.equal(await en('2026-12-29T18:00:00Z'), null, 'el lunes siguiente todavía no'); assert.equal(await en('2027-01-01T18:00:00Z'), 'semana', 'el mes nuevo todavía no'); assert.equal(await en('2027-01-16T18:00:00Z'), 'mes');
    await q(`DELETE FROM prospeccion.estudios WHERE giro='pizzeria'`);
  });
  await t.test('dos negocios nunca reciben la misma fórmula en la misma semana, ni pidiéndolas a la vez', async () => {
    const pide = async (id, mes = '2027-01', a = ahora) => E.formulasPara(await n(id), mes, { ahora: a, prendido: async () => true });
    const l = await Promise.all([1, 2, 3, 4, 5].map((id) => pide(id))), ids = l.flat().map((f) => f.id);
    assert.equal(ids.length, 12, 'ocho del mes y cuatro de la semana'); assert.equal(new Set(ids).size, 12);
    assert.deepEqual((await pide(1)).map((f) => f.id).sort(), l[0].map((f) => f.id).sort(), 'si las vuelve a pedir son las mismas');
    assert.deepEqual(await pide(6), [], 'cuando se acaban, el siguiente escribe como siempre');
    const luego = await pide(1, '2027-02', new Date(+ahora + 7 * 86400e3)); assert.ok(luego.length && luego.every((f) => !l[0].some((x) => x.id === f.id)), 'a él no se le repite ninguna');
    assert.deepEqual(await pide(6, '2027-04', new Date(+ahora + 90 * 86400e3)), [], 'un estudio viejo ya no cuenta');
  });
  await t.test('las de fecha especial no llegan a ningún negocio, ni las que ya estaban guardadas', async () => {
    const H = [{ id: 'h1', texto: 'Aniversario con 50% de descuento en toda la cuenta' }, { id: 'h2', texto: 'El latte de siempre en la mesa de la ventana' }], fo = (i, ev) => ({ id: `tacos-${i}`, nombre: `T${i}`, gancho: 'Abre con una duda', pasos: ['Responde', 'Invita'], angulos: ['pregunta'], evidencias: [ev], con_fotos: true });
    await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, hallazgos, formulas, listo_en) VALUES ('taqueria','Mérida','mes','x','listo',$1,$2,now())`, [JSON.stringify(H), JSON.stringify([fo(1, 'h1'), fo(2, 'h2'), fo(3, 'h1')])]);
    assert.deepEqual((await E.vigentes('taqueria')).map((f) => f.id), ['tacos-2']); assert.equal((await E.vigentes('taqueria', { especiales: true })).filter((f) => f.especial).length, 2);
    const neg = { ...(await n(1)), id: 900, tipo: 'Taquería', nombre: 'Tacos X' }; assert.deepEqual((await E.formulasPara(neg, '2027-01', { prendido: async () => true })).map((f) => f.id), ['tacos-2']);
    const dicho = [], r = await E.decirEspeciales((x) => dicho.push(x)); assert.equal(r.especiales, 2); assert.match(dicho[0], /^2 de \d+ ideas son solo para fechas especiales/); assert.match(dicho.at(-1), /apartadas para negocios: 0; ya en publicaciones: 0/);
    await q(`UPDATE prospeccion.estudios SET estado='error', intentos=3 WHERE giro='taqueria'`); await q(`UPDATE prospeccion.estudios SET hallazgos = hallazgos || hallazgos WHERE giro='taqueria'`); assert.equal(await E.reabrirVacios(), 1); await q(`UPDATE prospeccion.estudios SET estado='error', intentos=3 WHERE giro='taqueria'`); assert.equal(await E.reabrirVacios(), 0, 'una sola vez');
    await q(`DELETE FROM prospeccion.estudios WHERE giro='taqueria'`); await q(`DELETE FROM prospeccion.estudio_usos WHERE negocio_id=900`);
  });
  await t.test('las especiales entran en su fecha, una por negocio y semana; las de descuento solo con una promoción confirmada', async () => {
    const M = await import('../src/mes/fechas_mes.js'), si = { prendido: async () => true }, antes = pedidas.length;
    const fo = (id, x) => ({ id, nombre: `T ${id}`, gancho: 'Abre con una duda', pasos: ['Responde', 'Invita'], angulos: ['pregunta'], evidencias: ['h1'], con_fotos: true, ...x });
    const H = [{ id: 'h1', texto: 'Aniversario con 50% de descuento', fecha: '2026-12-03' }, { id: 'h2', texto: 'Feliz navidad 🎄', fecha: '2026-12-20' }, { id: 'h3', texto: 'Tacos de siempre' }], ideas = [fo('nav', { evidencias: ['h2'] }), fo('hueco', { evidencias: ['h2'], gancho: 'Abre diciendo que [una festividad] se vive aquí' }), fo('aniv', {}), fo('promo', { evidencias: ['h3'], gancho: 'Abre anunciando una promoción' }), fo('diario', { evidencias: ['h3'] })];
    // Un estudio de hace más de 45 días ya no es vigente, pero sus ideas de fecha siguen guardadas.
    await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, hallazgos, formulas, listo_en) VALUES ('taqueria','Mérida','mes','x','listo',$1,$2, now() - interval '300 days')`, [JSON.stringify(H), JSON.stringify(ideas)]);
    const neg = async (id) => ({ ...(await n(1)), id, tipo: 'Taquería', nombre: 'Tacos X' }), NAV = { clave: 'navidad-2027', nombre: 'Navidad', ocasion: 'navidad', desde: '2027-12-25', sale: '2027-12-21' }, AMOR = { clave: 'amor-2027', nombre: 'Amor', ocasion: 'amor', desde: '2027-02-14', sale: '2027-02-11' };
    const de = async (id, x) => (await E.ideaParaFecha(await neg(id), x, si))?.id || null;
    assert.deepEqual(await E.vigentes('taqueria'), []); assert.equal(await E.ideaParaFecha(await neg(901), NAV, { prendido: async () => false }), null);
    assert.equal(await de(901, NAV), 'nav'); assert.equal(await de(901, NAV), 'nav', 'pedirla otra vez da la misma'); assert.equal(await de(902, NAV), 'hueco', 'la de Navidad ya la tiene otro esa semana'); assert.equal(await de(903, NAV), null);
    assert.equal(await de(901, AMOR), 'hueco'); assert.equal(await de(901, { ...AMOR, clave: 'reyes-2028', ocasion: 'reyes', sale: '2028-01-04' }), null, 'a él no se le repite'); assert.equal(await de(904, { ...AMOR, clave: 'fest', ocasion: undefined }), null, 'en un evento de la ciudad, ninguna');
    const of = async (id, texto, tipo = 'promocion') => (await E.ideaParaOferta(await neg(id), { id: 7, tipo, texto }, si))?.id || null;
    assert.equal(await of(905, '10% de descuento en tacos'), null); assert.equal(await of(905, 'Taco a $20', 'precio'), null); assert.equal(await of(905, '2x1 en tacos los martes'), 'promo');
    // Un mes con fechas: la publicación sale con su idea; si con ella no pasa la revisión, sale sin ella.
    const f = { flotante: true, inicio: '2027-12-10', publicaciones: [] }, pide = [], buena = (m) => ({ publicaciones: [{ texto: 'x', escenas: [], cta: {}, ...(m.fecha_local.idea ? { formula: m.fecha_local.idea.id } : {}) }] });
    const l = await M.escribirLocales(f, await neg(910), { giro: '' }, { ...si, idea: async (a, x) => ({ ...x, idea: (await E.ideaParaFecha(a, x, si)) || undefined }), escribir: async (m) => { pide.push([m.fecha_local.clave, m.fecha_local.idea?.id || null]); return m.fecha_local.idea?.id === 'nav' ? { publicaciones: [] } : buena(m); } });
    assert.deepEqual(l.map((p) => p.fecha_local.clave), ['posadas-2027', 'navidad-2027']); assert.ok(l.every((p) => p.fecha && p.vence));
    assert.deepEqual(pide.map((x) => x[0]).slice(0, 1), ['posadas-2027']); assert.ok(!l.some((p) => ['aniv', 'promo', 'diario', 'nav'].includes(p.formula)));
    await q(`INSERT INTO prospeccion.estudios (giro, ciudad, tipo, periodo, estado, hallazgos, formulas, listo_en) VALUES ('taqueria','Mérida','semana','y','listo',$1,$2, now())`, [JSON.stringify(H), JSON.stringify([fo('nueva', { evidencias: ['h3'] })])]);
    assert.deepEqual((await E.formulasPara(await neg(910), '2027-12', si)).map((x) => x.id), ['nueva'], 'tener una de fecha no le quita las de diario');
    const dicho = []; assert.equal((await E.decirEspeciales((x) => dicho.push(x), { ahora: new Date('2026-12-27T18:00:00Z') })).todas >= 0, true);
    assert.equal(pedidas.length, antes, 'sin búsquedas');
    await q(`DELETE FROM prospeccion.estudios WHERE giro='taqueria'`); await q(`DELETE FROM prospeccion.estudio_usos WHERE negocio_id >= 900`);
  });
  await t.test('el tope del mes detiene la búsqueda antes de gastar', async () => {
    process.env.ESTUDIO_TOPE_MES = '15'; const antes = pedidas.length;
    await assert.rejects(E.estudiar('pizzeria', 'mes', { ahora, deps, log: () => {} }), S.SinPresupuesto); assert.equal(pedidas.length, antes); delete process.env.ESTUDIO_TOPE_MES;
  });
  await t.test('se enciende una sola vez, se pone al día sin pasar del tope y nada más se prende', async () => {
    const cfg = await A.interruptores({ fresco: true }), antes = pedidas.length, dicho = [], log = (x) => dicho.push(x), giros = async () => ['pizzeria', 'taqueria', 'sushi', 'mariscos'].map((clave) => ({ clave, negocios: 1 }));
    process.env.ESTUDIO_TOPE_MES = '30';
    await E.arrancar({ deps: { ...deps, giros }, clave: () => true, ahora, log });
    const x = await A.interruptores({ fresco: true }); assert.deepEqual(Object.keys(x).filter((k) => x[k] !== cfg[k]).sort(), ['estudio_giro', 'estudio_textos']);
    const van = Number((await q('SELECT sum(consultas) n FROM prospeccion.estudio_consultas')).rows[0].n); assert.ok(pedidas.length > antes); assert.ok(van <= 30, `van ${van}`);
    assert.ok(dicho.some((l) => /^encendido: estudio_giro true, estudio_textos true/.test(l))); assert.ok(dicho.some((l) => /EN PAUSA/.test(l)), 'al llegar al tope descansa'); assert.ok(dicho.some((l) => /estudios hechos/.test(l)));
    await A.cambiar('estudio_giro', false); await A.cambiar('estudio_textos', false); assert.equal(await E.encenderUnaVez(), false); assert.equal((await A.interruptores({ fresco: true })).estudio_giro, false, 'apagado a mano se queda apagado');
    delete process.env.ESTUDIO_TOPE_MES; assert.equal(E.topeMes(), 434);
    await q(`DELETE FROM prospeccion.estudios WHERE giro <> 'cafeteria'`); await q('UPDATE prospeccion.estudio_consultas SET consultas = 14');
  });
  await t.test('los guiones del mes reciben las fórmulas, y si el estudio falla se escriben igual', async () => {
    await q('DELETE FROM prospeccion.meses'); let vio = null;
    const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' }));
    const d = { materialDe: async (x) => ({ folio: x.folio, nombre: x.nombre, giro: 'cafetería', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, fotos, productos: [], resenas: [], preguntas: [], publicaciones: [] }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], pieza: async () => { throw Object.assign(new Error('publicador 404'), { status: 404 }); },
      escribir: async (m, { cuantas, previas }) => { vio = m.formulas; return { publicaciones: Array.from({ length: cuantas }, (_, i) => { const k = previas.length + i; return { angulo: 'producto', tema: `t${k}`, fuente: { cita: 'x' }, texto: `Texto ${k}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((k + j) % 8) + 1), pantalla: `P${k}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' }, ...(k === 0 ? { formula: 'f' } : {}) }; }) }; } };
    const prep = async (id, x) => { vio = null; const e = await G.encargar(id, { mes: '2027-03' }); await G.preparar(e.id, { deps: { ...d, ...x }, log: () => {} }).catch(() => {}); return (await q('SELECT publicaciones FROM prospeccion.meses WHERE id=$1', [e.id])).rows[0].publicaciones; };
    assert.equal((await prep(1, {})).length, 30); assert.deepEqual(vio, [], 'apagado: vacío');
    const p = await prep(2, { formulas: async () => [{ id: 'f' }] }); assert.deepEqual(vio, [{ id: 'f' }]); assert.equal(p.filter((x) => x.formula === 'f').length, 1, 'queda anotado cuál usó');
    assert.equal((await prep(3, { formulas: async () => { throw new Error('caído'); } })).length, 30);
  });
  await t.test('el resumen dice cuánto gastaría al mes', async () => {
    await G.encargar(1, { mes: '2027-01' }); const r = await E.resumen({ deps }); assert.deepEqual(r.giros.map((g) => g.clave), ['cafeteria']); assert.equal(r.consultas_al_mes_como_maximo, 41); assert.equal(r.gastadas_este_mes, 14); assert.equal(r.estudios.length >= 2, true);
  });
});
