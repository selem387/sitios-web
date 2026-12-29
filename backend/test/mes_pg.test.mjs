// El mes de un negocio de punta a punta con Postgres (PRUEBAS_PG_URL): encargar → guiones → videos → revisión → calendario.
// La IA, el publicador y ffmpeg están simulados; aquí se prueba que nada se repita, que lo que falla cambie de formato y que
// un corte a medias siga donde iba.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Mes de publicaciones', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('mes');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const R = await import('../src/mes/revision.js'), G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), C = await import('../src/calendario/index.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ('p1','aaaa11','restaurante','z','Burger Sol','tok1'), ('p2','bbbb11','restaurante','z','Fonda','tok2')`);

  const llamadas = { escribir: 0, catalogar: 0, piezas: [] };
  let caido = false, falla = () => false;
  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' }));
  const deps = {
    materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'hamburguesas', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, fotos: [...fotos], productos: [], resenas: [], preguntas: [], publicaciones: [] }),
    catalogar: async (m) => { llamadas.catalogar++; return m.fotos; }, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'],
    escribir: async (m, { cuantas, previas }) => { llamadas.escribir++; return { publicaciones: Array.from({ length: cuantas }, (_, i) => { const k = previas.length + i; return { angulo: ['producto', 'antojo', 'pregunta'][k % 3], tema: `t${k}`, fuente: { cita: 'x' }, texto: `Texto de la publicación ${k + 1}`,
      escenas: [0, 1, 2, 3].map((j) => ({ foto: String(((k + j) % 8) + 1), pantalla: `P${k}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
    pieza: async (n, ref, p) => { if (caido) throw Object.assign(new Error('publicador 404: no existe'), { status: 404 }); llamadas.piezas.push(ref); return { url: `https://pub.mx/media/${ref}.mp4`, duracion: 14 }; },
    bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }),
    mirar: async (p) => (falla(p) ? { ok: false, motivos: ['letras cortadas'] } : { ok: true, motivos: [] }), guardarImagen: async () => 'https://x.mx/portada.jpg',
  };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0];
  let id, adelanto;

  await t.test('encargar dos veces es el mismo encargo', async () => {
    const a = await G.encargar(1, { mes: '2027-01' }), b = await G.encargar(1, { mes: '2027-01' });
    assert.equal(a.id, b.id); id = a.id; assert.equal(a.estado, 'pendiente');
  });
  await t.test('con el publicador caído escribe los guiones, se queda en pausa y no gasta intentos', async () => {
    caido = true;
    const r = await I.pasada({ deps });
    assert.match(r.pausa, /404/);
    const f = await fila(id);
    assert.equal(f.publicaciones.length, 30); assert.equal(f.estado, 'videos'); assert.equal(f.intentos, 0); assert.equal(f.calendario, null);
    assert.ok(f.publicaciones.every((p) => p.estado === 'pendiente' && !p.intentos && !(p.sin || []).length));
    // El equipo ya puede ver el calendario con foto, texto y lo que dirá cada video; el mes sigue sin calendario, así que no se envía.
    adelanto = (await (await import('../src/entrevista/db.js')).q(`SELECT * FROM calendarios WHERE referencia LIKE 'prospecto:%:2027-01'`)).rows[0];
    assert.equal(adelanto.publicaciones.length, 30); assert.ok(C.enAdelanto(adelanto)); assert.ok(adelanto.publicaciones.every((p) => p.imagen && !p.video && p.adelanto.escenas.length));
  });
  await t.test('al volver sigue donde iba: no reescribe, cambia de formato lo que no pasa y arma el calendario', async () => {
    caido = false; falla = (p) => p.n === 3 && p.intentos === 1;
    assert.equal(await I.siguiente(), null, 'espera 10 minutos antes de volver a tocar la puerta');
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes) VALUES (2, '2027-02')`);
    assert.equal((await I.siguiente()).negocio_id, 2, 'mientras, otro negocio puede escribir sus guiones');
    await q(`DELETE FROM prospeccion.meses WHERE negocio_id=2`);
    await q(`UPDATE prospeccion.meses SET latido = now() - interval '11 minutes'`);
    const r = await I.pasada({ deps });
    assert.equal(r.estado, 'listo');
    assert.deepEqual([llamadas.escribir, llamadas.catalogar], [1, 1]);
    const f = await fila(id), tres = f.publicaciones[2];
    assert.equal(tres.intentos, 2); assert.equal(tres.estado, 'lista'); assert.ok(!tres.sin.includes(tres.formato), 'salió con otro formato');
    assert.equal(llamadas.piezas.length, 31); assert.equal(new Set(llamadas.piezas).size, 31, 'ninguna pieza se pidió dos veces');
    const c = await C.leer(f.calendario);
    assert.equal(f.calendario, adelanto.token, 'la liga del adelanto es la misma'); assert.equal(C.enAdelanto(c), false);
    assert.equal(c.publicaciones.length, 30); assert.equal(c.mes, '2027-01'); assert.equal(c.negocio, 'Burger Sol'); assert.ok(c.publicaciones.every((p) => p.video && p.imagen && p.texto));
    assert.equal(c.abierto, null, 'nadie lo ha abierto'); assert.equal(f.enviado_en, null, 'no se le mandó a nadie');
  });
  await t.test('las que salieron con una foto que no va se hacen otra vez una sola vez, con el calendario completo mientras tanto', async () => {
    const L = await import('../src/mes/lote.js'), { PANTALLAS_V } = await import('../src/mes/pantallas.js'), antes = await fila(id), vistas = [];
    const que = { aaaa11: [...[11, 24, 30].map((d) => [antes.publicaciones.find((p) => p.dia === d).escenas[1].pantalla, 'De antes']), ['no la dice', 'x']] };
    // Una que se quedó a medias vuelve a su video de antes.
    const cinco = antes.publicaciones.find((p) => p.dia === 5); await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [id, JSON.stringify(antes.publicaciones.map((p) => (p === cinco ? { ...p, video: undefined, estado: 'pendiente', escenas: p.escenas.map((e) => ({ ...e, pantalla: 'Floja' })), version: 7, anterior: p } : p)))]);
    assert.equal(await L.corregirUnaVez({ que, clave: 'prueba_fotos' }), 3);
    assert.equal(await L.corregirUnaVez({ que, clave: 'prueba_fotos' }), 0, 'una sola vez');
    const r = await I.pasada({ deps: { ...deps, acomodar: async (ps) => { if (ps.length === 27) { ps[0].escenas[0].pantalla = 'Repasada'; return [ps[0].n]; } for (const p of ps) { if (p.dia === 1) continue; vistas.push(p.dia); assert.equal(p.escenas[1].pantalla, 'De antes'); p.escenas[1].pantalla = 'Otra'; p.pantallas = PANTALLAS_V; } }, pieza: async (n, ref, p) => { assert.equal((await C.leer(antes.calendario)).publicaciones.length, 30); return deps.pieza(n, ref, p); } } });
    assert.equal(r.estado, 'listo'); assert.deepEqual(vistas, [11, 24, 30], 'se comparan con su foto antes de hacer el video');
    const d = await fila(id); assert.equal(d.calendario, antes.calendario);
    for (const p of d.publicaciones) { const x = antes.publicaciones.find((y) => y.n === p.n), toca = [1, 11, 24, 30].includes(p.dia); assert.equal(p.repasar, undefined); if (p.dia === 1) assert.equal(p.escenas[0].pantalla, 'Repasada'); assert.equal(p.dia, x.dia); assert.equal(p.texto, x.texto); assert.equal(p.video !== x.video, toca); assert.equal(p.anterior, undefined); assert.equal(p.estado, 'lista'); }
  });
  await t.test('ya listo no se vuelve a hacer; sin fotos suficientes lo dice y no inventa', async () => {
    assert.deepEqual(await I.pasada({ deps }), { nada: true });
    const b = await G.encargar(2, { mes: '2027-01' });
    const r = await I.pasada({ deps: { ...deps, catalogar: async (m) => m.fotos.slice(0, 2) } });
    assert.equal(r.estado, 'error'); assert.match((await fila(b.id)).error, /2 fotos/);
    assert.deepEqual(await I.pasada({ deps }), { nada: true }, 'no insiste enseguida');
  });
  await t.test('rehacer una: guion y formato nuevos con el mismo texto (el que ya corrigieron), los demás días no se mueven y lo decidido de ese día se olvida', async () => {
    let f = await fila(id); const token = f.calendario, antes = (await C.leer(token)).publicaciones;
    await C.decidir(token, { dia: 7, que: 'texto', texto: 'mío' }); await C.decidir(token, { dia: 8, que: 'aprobar' });
    assert.match((await G.rehacer(await C.leer(token), 7, 'sale otra marca')).mensaje, /El video se está regenerando/);
    assert.deepEqual(await R.haciendo(await C.leer(token)), [7]);
    assert.match((await G.rehacer(await C.leer(token), 7)).mensaje, /ya se está regenerando/);
    await assert.rejects(async () => G.rehacer(await C.leer(token), 31), /No encontré/);
    assert.deepEqual((await C.leer(token)).publicaciones, antes, 'mientras, se queda la de antes');
    let nota = null, texto = null;
    const r = await I.pasada({ deps: { ...deps, escribir: async (m, o) => { nota = o.nota; texto = o.texto; assert.equal(o.cuantas, 1); assert.equal(o.previas.length, 29); return { publicaciones: [{ angulo: 'pregunta', tema: 'nuevo', fuente: { cita: 'x' }, texto: 'Texto rehecho', escenas: [1, 2, 3].map((j) => ({ foto: String(j), pantalla: 'P', voz: 'v' })), cta: { titulo: 'a', accion: 'b', voz: 'c' } }] }; } } });
    assert.equal(r.estado, 'listo'); assert.equal(nota, 'sale otra marca'); assert.equal(texto, 'mío', 'el video se escribe sabiendo qué dice el texto');
    const c = await C.leer(token);
    assert.equal(c.publicaciones.find((p) => p.dia === 7).texto, 'mío', 'el texto corregido se queda'); assert.deepEqual(c.decisiones[7], { texto: 'mío' }); assert.notEqual(c.publicaciones.find((p) => p.dia === 7).video, antes.find((p) => p.dia === 7).video); assert.equal(c.decisiones[8].estado, 'aprobada');
    assert.deepEqual(c.publicaciones.filter((p) => p.dia !== 7), antes.filter((p) => p.dia !== 7));
    // Si no sale, se queda la de antes.
    await G.rehacer(c, 9); falla = (p) => p.dia === 9;
    await I.pasada({ deps: { ...deps, revisarVideo: async () => ({ ok: false, motivos: ['negro'], cuadros: [], duracion: 1 }), escribir: async () => ({ publicaciones: [] }) } });
    f = await fila(id); assert.equal(f.estado, 'listo'); assert.equal((await C.leer(token)).publicaciones.length, 30);
    assert.deepEqual(await R.haciendo(await C.leer(token)), []); assert.match((await R.notas(await C.leer(token)))[9], /no salió el video nuevo/);
  });
  await t.test('modificar varios seguidos: el que se pide mientras se hace otro no se pierde, y ninguno sale del calendario', async () => {
    falla = () => false; const token = (await fila(id)).calendario, antes = (await C.leer(token)).publicaciones;
    await R.marcar(await C.leer(token), 12); await G.rehacer(await C.leer(token), 11);
    let k = 0;
    const r = await I.pasada({ deps: { ...deps, escribir: async (m, o) => { const x = await deps.escribir(m, o); x.publicaciones[0].texto = `Nuevo ${++k}`; return x; },
      pieza: async (n, ref, p) => { if (k === 1) await G.rehacer(await C.leer(token), 12); return deps.pieza(n, ref, p); } } });
    assert.equal(r.estado, 'listo'); const c = await C.leer(token);
    assert.deepEqual([11, 12].map((d) => c.publicaciones.find((p) => p.dia === d).texto), [11, 12].map((d) => antes.find((p) => p.dia === d).texto), 'sin corregir, el que tenían'); assert.equal(k, 2);
    assert.deepEqual(c.publicaciones.filter((p) => ![11, 12].includes(p.dia)), antes.filter((p) => ![11, 12].includes(p.dia)));
    assert.equal(c.revision[12], undefined, 'se revisa otra vez'); assert.deepEqual(await I.pasada({ deps }), { nada: true });
  });
  await t.test('si el freno salta con el último cambio, termina; y si salta a la mitad, entran los que sí salieron y los demás se quedan como estaban', async () => {
    const token = (await fila(id)).calendario; let hechos = 0;
    const con = { ...deps, pieza: async (...a) => { hechos++; return deps.pieza(...a); } }, frenar = () => (hechos ? 'pasó de su tope de 1 USD' : null);
    await G.rehacer(await C.leer(token), 13); let r = await G.preparar(id, { deps: con, frenar, log: () => {} }); assert.equal(r.estado, 'listo', r.error);
    hechos = 0; const antes = (await C.leer(token)).publicaciones, dias = [14, 15, 16, 17, 18]; for (const d of dias) await G.rehacer(await C.leer(token), d);
    r = await G.preparar(id, { deps: con, frenar, log: () => {} }); assert.equal(r.estado, 'videos'); assert.match(r.error, /pasó de su tope/); const salieron = hechos; assert.ok(salieron > 0 && salieron < 5, String(salieron));
    assert.equal(await G.cerrarConLoQueHay(await fila(id)), true); assert.equal((await I.pasada({ deps: con })).estado, 'listo'); assert.equal(hechos, salieron, 'cerrar no hace videos nuevos');
    const c = await C.leer(token), nuevos = dias.filter((d) => c.publicaciones.find((p) => p.dia === d).video !== antes.find((p) => p.dia === d).video); assert.equal(nuevos.length, salieron); assert.equal(c.publicaciones.length, 30);
    const notas = await R.notas(c); for (const d of dias) assert.equal(/no salió el video nuevo/.test(notas[d] || ''), !nuevos.includes(d), `día ${d}`); assert.deepEqual(await R.haciendo(c), []);
  });
  await t.test('el negocio de prueba también regenera un video, y nada más', async () => {
    const f = await fila(id), nid = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, prueba) VALUES ('p9','prab12','restaurante','z','Prueba','tok9',true) RETURNING id`)).rows[0].id;
    const pub = (await C.leer(f.calendario)).publicaciones, { token } = await C.guardar({ referencia: 'prospecto:prab12:2027-01', negocio: 'Prueba', mes: '2027-01', publicaciones: pub, flotante: true });
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, calendario, listo_en, flotante) VALUES ($1,'2027-01','listo',$2,$3,now(),true)`, [nid, JSON.stringify(pub.map((p, i) => ({ ...p, n: i + 1, estado: 'lista' }))), token]);
    assert.deepEqual(await I.pasada({ deps }), { nada: true });
    await G.rehacer(await C.leer(token), 5, 'otra foto'); assert.equal((await I.pasada({ deps })).estado, 'listo');
    const c = await C.leer(token); assert.notEqual(c.publicaciones[4].video, pub[4].video); assert.deepEqual(c.publicaciones.filter((p) => p.dia !== 5), pub.filter((p) => p.dia !== 5));
    // Su copia no tiene fotos: usa el material y las fotos ya vistas del original.
    const oid = (await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ('p10','rka7xa','restaurante','z','Mare','tok10') RETURNING id`)).rows[0].id;
    await q(`INSERT INTO prospeccion.meses (negocio_id, mes, estado, publicaciones, fotos, listo_en) VALUES ($1,'2027-01','listo','[]',$2,now())`, [oid, JSON.stringify(fotos)]);
    await q(`UPDATE prospeccion.meses SET fotos='[]', logo='otro', guion_v=0 WHERE negocio_id=$1`, [nid]); const del6 = (await C.leer(token)).publicaciones;
    const vistas = llamadas.catalogar, van = []; await G.rehacer(await C.leer(token), 6);
    const solo = (n) => { van.push(n.folio); return n.prueba ? deps.materialDe(n).then((m) => ({ ...m, fotos: [] })) : deps.materialDe(n); };
    assert.equal((await I.pasada({ deps: { ...deps, materialDe: solo } })).estado, 'listo'); assert.deepEqual(van, ['rka7xa']); assert.equal(llamadas.catalogar, vistas, 'no se miran otra vez');
    assert.deepEqual((await C.leer(token)).publicaciones.filter((p) => p.dia !== 6), del6.filter((p) => p.dia !== 6), 'aunque su logo no sea el mismo, solo se hace el que se pidió');
    // Sin fotos con qué hacerlo, o si se acaban los intentos, se queda el de antes y deja de decir que se está regenerando.
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=$1', [oid]); await q('DELETE FROM prospeccion.negocios WHERE id=$1', [oid]);
    const era = (await C.leer(token)).publicaciones; await q(`UPDATE prospeccion.meses SET fotos=NULL WHERE negocio_id=$1`, [nid]); await G.rehacer(await C.leer(token), 7);
    assert.equal((await I.pasada({ deps: { ...deps, materialDe: solo, catalogar: async () => [] } })).estado, 'listo'); assert.deepEqual(await R.haciendo(await C.leer(token)), []);
    await q(`UPDATE prospeccion.meses SET fotos=NULL WHERE negocio_id=$1`, [nid]); await G.rehacer(await C.leer(token), 8);
    for (let i = 0; i < 6; i++) { assert.equal((await I.pasada({ deps: { ...deps, materialDe: async () => { throw new Error('se cayó'); } } })).error, 'se cayó'); await q(`UPDATE prospeccion.meses SET latido=now() - interval '11 minutes' WHERE negocio_id=$1`, [nid]); }
    assert.deepEqual(await R.haciendo(await C.leer(token)), []); assert.match((await R.notas(await C.leer(token)))[8], /no salió el video nuevo/); assert.deepEqual((await C.leer(token)).publicaciones, era);
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=$1', [nid]);
  });
  await t.test('si hay guiones escritos a mano se usan esos, con las mismas reglas, y la IA no escribe', async () => {
    falla = () => false; caido = true;
    const { id: otro } = await G.encargar(2, { mes: '2027-03' }), antes = llamadas.escribir;
    const g = (i, x = {}) => ({ angulo: 'producto', tema: `tema ${i}`, fuente: { cita: 'foto 1' }, texto: `Número distinto ${'abcdefghijklmn'[i]} de las que hay. Una frase más para llegar al largo que pide la revisión, sin decir nada que no sepamos.`,
      escenas: [{ foto: '1', pantalla: `Gancho ${'abcdefghijklmn'[i]}`, voz: 'uno dos tres' }, { foto: '2', pantalla: 'Otra', voz: 'uno dos tres' }], cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' }, ...x });
    const abre = ['Pan', 'Sol', 'Mar', 'Luz'];
    const mano = abre.map((w, i) => { const x = g(i); return { ...x, texto: `${w} y sal. ${x.texto}` }; });
    const r = await G.preparar(otro, { deps: { ...deps, escritos: async () => [...mano, g(9, { fuente: { cita: 'no existe' } })] } });
    assert.equal(r.publicaciones.length, 4, 'la que no pasa no entra'); assert.equal(llamadas.escribir, antes); assert.ok((await fila(otro)).guion_v % 1e6 > 0, 'los escritos a mano cambian la versión');
    assert.deepEqual(await G.escritosDe('../x'), []); assert.deepEqual(await G.escritosDe('noexiste'), []);
    // Ya con videos, corregir un guion rehace solo ese día y con otra referencia (si no, el publicador devolvería el video viejo).
    caido = false; llamadas.piezas.length = 0;
    const f = await fila(otro); f.publicaciones.forEach((p) => Object.assign(p, { estado: 'lista', video: `v${p.n}`, imagen: 'i' })); f.publicaciones[3].rehecha = true; f.publicaciones[3].texto = 'La que pidió el equipo';
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='listo' WHERE id=$1`, [otro, JSON.stringify(f.publicaciones)]);
    const cambio = f.publicaciones[1], corregidos = mano.map((x) => (x.tema === cambio.tema ? { ...x, escenas: [{ ...x.escenas[0], voz: 'uno dos cuatro' }, x.escenas[1]] } : x)), leer = async () => corregidos;
    assert.deepEqual(await G.reabrirCorregidos(['noexiste'], { mes: '2027-03', leer }), []);
    const folio = (await q('SELECT folio FROM prospeccion.negocios WHERE id=2')).rows[0].folio;
    assert.deepEqual(await G.reabrirCorregidos([folio], { mes: '2027-03', leer }), [folio]);
    let oidas = 0;
    await G.preparar(otro, { deps: { ...deps, escritos: leer, oir: async (u) => { if (!/^v\d$/.test(u)) return null; oidas += 1; return 'uno dos tres uno dos tres Escríbenos ya.'; } } });
    assert.equal(oidas, 3, 'las que ya estaban se oyen una vez');
    const d = (await fila(otro)).publicaciones;
    assert.equal(llamadas.piezas.length, 1, 'solo se hizo el corregido'); assert.equal(d[1].escenas[0].voz, 'uno dos cuatro'); assert.equal(d[1].dia, cambio.dia); assert.equal(d[1].estado, 'lista');
    assert.deepEqual([d[0].video, d[2].video, d[3].video, d[3].texto], ['v1', 'v3', 'v4', 'La que pidió el equipo']);
    // La que había fallado vuelve con guion corregido: sale con un estilo vigente.
    Object.assign(d[1], { estado: 'fallo', formato: 'y2k', video: null });
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='listo' WHERE id=$1`, [otro, JSON.stringify(d)]);
    const otraVez = corregidos.map((x) => (x.tema === cambio.tema ? { ...x, escenas: [{ ...x.escenas[0], voz: 'uno dos cinco' }, x.escenas[1]] } : x)), lee2 = async () => otraVez;
    assert.deepEqual(await G.reabrirCorregidos([folio], { mes: '2027-03', leer: lee2 }), [folio]);
    await G.preparar(otro, { deps: { ...deps, escritos: lee2, oir: async () => null } });
    const e = (await fila(otro)).publicaciones;
    assert.ok(e.every((x) => x.estado === 'lista')); assert.equal(e[1].escenas[0].voz, 'uno dos cinco'); assert.notEqual(e[1].formato, 'y2k');
    await q('DELETE FROM prospeccion.meses WHERE id=$1', [otro]);
  });
  await t.test('los guiones se guardan conforme salen: si el sitio se reinicia no se pagan dos veces, y se completan las 30', async () => {
    const id3 = (await G.encargar(2, { mes: '2027-06', flotante: true })).id, van = [];
    const corta = async (m, o) => { const r = await deps.escribir(m, { ...o, cuantas: 12 }); await o.alGuardar(r.publicaciones); throw new Error('se reinició'); };
    await assert.rejects(() => G.preparar(id3, { deps: { ...deps, escribir: corta }, solo: 'guiones' }), /se reinició/);
    let f = await fila(id3); assert.equal(f.estado, 'guiones'); assert.equal(f.publicaciones.length, 12);
    assert.equal((await I.siguiente({ sinGuiones: true })).id, id3, 'el carril de guiones lo retoma');
    await I.pasadaGuiones({ deps: { ...deps, escribir: async (m, o) => { van.push([o.previas.length, o.cuantas]); return deps.escribir(m, { ...o, cuantas: Math.min(10, o.cuantas) }); } } });
    f = await fila(id3); assert.deepEqual(van, [[12, 18], [22, 8]], 'pide solo las que faltan, y otra vez si no salieron todas');
    assert.equal(f.publicaciones.length, 30); assert.equal(f.estado, 'pendiente'); assert.deepEqual(f.publicaciones.map((x) => x.dia), Array.from({ length: 30 }, (_, i) => i + 1)); assert.ok(f.publicaciones.every((x) => x.formato));
    await q('DELETE FROM prospeccion.meses WHERE id=$1', [id3]);
  });
  await t.test('el mes que se prepara es el que sigue, con hora de Mérida', () => {
    assert.equal(G.mesSiguiente(new Date('2026-12-22T18:00:00Z')), '2027-01');
    assert.equal(G.mesSiguiente(new Date('2027-01-31T23:00:00Z')), '2027-02');
    assert.equal(G.mesSiguiente(new Date('2027-02-01T03:00:00Z')), '2027-02', 'en Mérida todavía es 31 de enero');
    assert.equal(G.diasDe('2027-02'), 28);
  });
});

test('el negocio para probar "Modificar video" se prepara una vez y no sale en listados', async () => {
  const { prepararPruebaVideo } = await import('../src/mes/prueba_video.js'), van = []; let ya = false;
  const q = async (s, v) => { van.push([s, v]); if (/^INSERT/.test(s)) ya = true; return { rows: /^SELECT/.test(s) && ya ? [1] : [] }; };
  const P = { empezar: async () => ({ id: 5, folio: 'prx' }), ponerMes: async (n) => (assert.equal(n.id, 5), 'tok') };
  assert.equal(await prepararPruebaVideo({ q, P }), 'tok'); assert.ok(van.some(([s, v]) => /token=NULL WHERE id=\$1 AND prueba/.test(s) && v[0] === 5));
  assert.equal(await prepararPruebaVideo({ q, P }), null);
});
