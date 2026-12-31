// El mes completo con el revisor de por medio (PRUEBAS_PG_URL): lo que rechaza se hace otra vez con su motivo, y lo que no aprueba nunca
// llega al calendario. El revisor es el de verdad (revisor.js); la IA que le contesta, el publicador y ffmpeg están simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
test('Mes con revisor', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('revisor');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), C = await import('../src/calendario/index.js'), R = await import('../src/mes/revision.js'), V = await import('../src/mes/revisor.js'), { PANTALLAS_V } = await import('../src/mes/pantallas.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'revpg-')), cuadro = path.join(dir, 'c.jpg'); await fs.writeFile(cuadro, 'x');
  t.after(async () => { await pool.end(); await fs.rm(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ('p1','aaaa11','restaurante','z','Burger Sol','tok1'), ('p2','bbbb11','restaurante','z','Fonda','tok2'), ('p3','cccc11','restaurante','z','Pizza','tok3')`);
  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `foto ${i + 1}`, nombre: '' }));
  const tema = (k) => String.fromCharCode(97 + (k % 26)) + String.fromCharCode(97 + Math.floor(k / 26));
  let k = 0, notas = [], corregidas = [], piezas = [], juicio = () => ({}), muda = false, sinSentido = '';
  /** La IA del revisor: contesta cada criterio según `juicio(texto, cuál)`. */
  const ia = async (o) => {
    if (muda) throw new Error('la pasarela no contesta');
    const claves = o.schema.properties.revision.items.properties.criterio?.enum, texto = typeof o.contenido === 'string' ? o.contenido : o.contenido.at(-1).text;
    if (!claves) return { data: { revision: [1, 2, 3].map((numero) => ({ numero, lee: 'x', cierta: true })) } };
    // A la voz se le pregunta aparte, sin enseñarle la pantalla.
    if (claves.includes('voz_sola')) return { data: { revision: [sinSentido && texto.includes(sinSentido) ? { criterio: 'voz_sola', cumple: false, cita: '', falla: 'no se sabe quién es ella' } : { criterio: 'voz_sola', cumple: true }] } };
    const mal = juicio(texto.split('\n\nOTRAS PUBLICACIONES DEL MES')[0], claves.includes('foto') ? 'pieza' : 'guion');
    return { data: { revision: claves.map((c) => (mal[c] ? { criterio: c, cumple: false, cita: '', falla: mal[c] } : { criterio: c, cumple: true })) } };
  };
  const deps = {
    materialDe: async (n) => ({ folio: n.folio, nombre: n.nombre, giro: 'hamburguesas', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, fotos: [...fotos], productos: [], resenas: [], preguntas: [], publicaciones: [] }),
    catalogar: async (m) => m.fotos, colores: async () => ['#1b2452', '#ffcc33'], escritos: async () => [], acomodar: async (ps) => { for (const p of ps) p.pantallas = PANTALLAS_V; return []; },
    escribir: async (m, { cuantas, nota, texto }) => { if (nota) notas.push(nota); return { publicaciones: Array.from({ length: cuantas }, () => { const x = `tema-${tema(k++)}`; return { angulo: ['producto', 'antojo', 'pregunta'][k % 3], tema: x, fuente: { cita: 'x' }, texto: texto || `Texto de ${x}`,
      escenas: [0, 1, 2, 3].map((j) => ({ foto: String(((k + j) % 8) + 1), pantalla: `${x} ${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
    // La corrección de verdad (guion.js, corregir) se prueba en mes_arreglo.test.mjs. Aquí se cuenta y se marca solo lo que se le dejó tocar.
    corregir: async (p, m, o) => { corregidas.push({ tema: p.tema, ...o }); const mas = ` corregida ${corregidas.length}`; return { ...p, escenas: p.escenas.map((e, i) => (o.toca.todo || o.toca.escenas.includes(i) ? { ...e, pantalla: e.pantalla.replace(/ corregida \d+/, '') + mas } : e)), cta: o.toca.todo || o.toca.cta ? { ...p.cta, titulo: 'Ven ya' } : p.cta }; },
    pieza: async (n, ref, p) => { piezas.push({ ref, p: JSON.stringify(p) }); return { url: `https://pub.mx/${ref}.mp4`, duracion: 14 }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: [cuadro, cuadro], duracion: 14 }),
    mirar: async () => ({ ok: true, motivos: [] }), oir: async () => 'uno dos tres uno dos tres uno dos tres uno dos tres Escríbenos ya.', guardarImagen: async () => 'https://x.mx/portada.jpg',
    revisarGuion: (p, m, o) => V.revisarGuion(p, m, { ...o, pedir: ia, log: () => {} }), revisarPieza: (p, c, m, o) => V.revisarPieza(p, c, m, { ...o, pedir: ia, log: () => {} }),
  };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0];
  const vencer = (id) => q(`UPDATE prospeccion.meses SET latido=now() - interval '11 minutes' WHERE id=$1`, [id]);
  await C.migrar();
  let id, malos;

  await t.test('si el revisor no contesta, nada pasa: ni videos ni adelanto; el mes espera y no gasta intentos', async () => {
    id = (await G.encargar(1, { mes: '2027-02', flotante: true })).id; muda = true;
    assert.match((await I.pasada({ deps })).pausa, /revisor sin respuesta/);
    const f = await fila(id); assert.equal(f.publicaciones.length, 30); assert.equal(piezas.length, 0); assert.deepEqual([f.estado, f.intentos, f.calendario], ['videos', 0, null]);
    assert.equal((await (await import('../src/entrevista/db.js')).q(`SELECT count(*)::int AS n FROM calendarios WHERE referencia LIKE 'prospecto:aaaa11:%'`)).rows[0].n, 0, 'nadie ve guiones que él no aprobó');
    assert.equal(await I.siguiente(), null, 'espera 10 minutos'); muda = false; await vencer(id);
  });
  // Hasta el 31-dic-2026 las rechazadas se escribían otra vez, con otro tema. El dueño del producto lo objetó: se corrige la misma, solo en lo que falló.
  await t.test('rechaza dos guiones y una pieza: se corrige lo que falló, con la misma idea, y el calendario solo lleva lo aprobado', async () => {
    const f0 = await fila(id), t0 = f0.publicaciones.map((p) => p.tema); malos = [t0[2], t0[9]]; const pieza = t0[20]; let revisadas = 0;
    juicio = (x, cual) => { revisadas++; return cual === 'guion' && malos.some((y) => x.includes(`${y}\n`)) && !/corregida/.test(x) ? { gancho: 'serviría para cualquier negocio' } : cual === 'pieza' && x.includes(`Texto de ${pieza}`) && !/corregida/.test(x) ? { foto: `nombra "${pieza} 1" y se ve una pizza` } : {}; };
    const r = await I.pasada({ deps }); assert.equal(r.estado, 'listo');
    const f = await fila(id), c = await C.leer(f.calendario), textos = c.publicaciones.map((p) => p.texto);
    assert.equal(c.publicaciones.length, 30); assert.deepEqual(f.publicaciones.map((p) => p.tema), t0, 'ninguna cambió de idea'); for (const y of [...malos, pieza]) assert.ok(textos.includes(`Texto de ${y}`), `${y} sigue`);
    assert.ok(!piezas.some((x) => malos.some((y) => x.p.includes(y)) && !/corregida/.test(x.p)), 'un guion rechazado no llega a hacerse video');
    const de = (y) => f.publicaciones.find((p) => p.tema === y).escenas.map((e) => /corregida/.test(e.pantalla));
    for (const y of malos) assert.deepEqual(de(y), [true, false, false, false], 'falló el gancho: solo cambia la primera escena'); assert.deepEqual(de(pieza), [false, true, false, false], 'falló la foto de la segunda: solo esa frase');
    assert.equal(piezas.length, 31); assert.equal(notas.length, 0, 'no se escribió ninguna otra'); assert.equal(corregidas.length, 3); assert.ok(corregidas.some((x) => /gancho: serviría/.test(x.motivos.join()))); assert.ok(corregidas.some((x) => /foto: nombra/.test(x.motivos.join())));
    assert.ok(f.publicaciones.every((p) => p.objetivo && p.revisor.guion && p.revisor.pieza && p.estado === 'lista' && !p.corrige)); assert.equal(revisadas, 30 + 3 + 31, 'cada guion y cada pieza, una vez');
    // La revisión de la operadora sigue igual, después de esta.
    assert.equal(f.revisado_en, null); assert.equal(R.visible({ prueba: false }, f), false); assert.equal(f.enviado_en, null);
  });
  await t.test('un mes ya terminado no se vuelve a revisar ni se toca', async () => {
    const antes = JSON.stringify((await fila(id)).publicaciones); piezas = []; juicio = () => ({ cuida: 'todo mal' });
    assert.deepEqual(await I.pasada({ deps }), { nada: true }); assert.equal(JSON.stringify((await fila(id)).publicaciones), antes); assert.equal(piezas.length, 0);
  });
  await t.test('"Modificar video": si el revisor no aprueba el nuevo, se queda el de antes con su aviso; si lo aprueba, el texto no cambia', async () => {
    const token = (await fila(id)).calendario, antes = (await C.leer(token)).publicaciones; notas = []; corregidas = []; juicio = (x, cual) => (cual === 'guion' ? { cierre: 'no pide nada' } : {});
    await G.rehacer(await C.leer(token), 5, 'que salga la terraza'); assert.equal((await I.pasada({ deps })).estado, 'listo');
    assert.deepEqual((await C.leer(token)).publicaciones, antes); assert.match((await R.notas(await C.leer(token)))[5], /no salió el video nuevo/);
    assert.equal(notas.length, 1, 'el pedido'); assert.match(notas[0], /que salga la terraza/); assert.equal(corregidas.length, 2, 'y dos correcciones de esa misma'); assert.ok(corregidas.every((x) => /que salga la terraza/.test(x.pedido)), 'no se olvida lo que pidió la operadora'); assert.match(corregidas[1].motivos.join(), /cierre: no pide nada/); assert.deepEqual(corregidas[1].toca, { escenas: [], cta: true, todo: false }, 'solo el cierre');
    juicio = () => ({}); let una = true; juicio = (x, cual) => (cual === 'guion' && una ? (una = false, { cierre: 'no pide nada' }) : {});
    await G.rehacer(await C.leer(token), 5); assert.equal((await I.pasada({ deps })).estado, 'listo');
    const c = (await C.leer(token)).publicaciones, a = antes.find((p) => p.dia === 5), b = c.find((p) => p.dia === 5);
    assert.notEqual(b.video, a.video); assert.equal(b.texto, a.texto); assert.deepEqual(c.filter((p) => p.dia !== 5), antes.filter((p) => p.dia !== 5));
  });
  await t.test('varias que se mandan escribir otra vez juntas: un solo pedido, sin contar las viejas como hechas, y las demás no se tocan', async () => {
    const token = (await fila(id)).calendario, f0 = await fila(id), antes = f0.publicaciones, van = [3, 8, 15], pedidos = [], voz = new Set(); piezas = []; notas = []; juicio = () => ({});
    const nuevas = antes.map((p) => (van.includes(p.n) ? { ...Object.fromEntries(Object.entries(p).filter(([c]) => !['video', 'imagen', 'oido', 'revisor', 'pantallas', 'portada', 'anterior'].includes(c))), estado: 'reescribir', en_lote: true, nota: 'otra idea', intentos: 0, sin: [], version: 9 } : p));
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos' WHERE id=$1`, [id, JSON.stringify(nuevas)]);
    const viejos = van.map((n) => antes.find((p) => p.n === n).tema);
    assert.equal((await I.pasada({ deps: { ...deps, escribir: async (m, o) => { pedidos.push({ cuantas: o.cuantas, previas: o.previas.map((p) => p.tema), nota: o.nota }); const r = await deps.escribir(m, o); await o.alGuardar?.(r.publicaciones.slice(0, 2)); return r; } } })).estado, 'listo');
    assert.equal(pedidos.length, 1); assert.deepEqual([pedidos[0].cuantas, pedidos[0].previas.length, pedidos[0].nota], [3, 27, 'otra idea']); assert.ok(!pedidos[0].previas.some((x) => viejos.includes(x)), 'las que se van no estorban a las nuevas');
    const f = await fila(id), c = await C.leer(f.calendario); assert.equal(f.calendario, token); assert.equal(c.publicaciones.length, 30); assert.equal(piezas.length, 3);
    for (const p of f.publicaciones) { const a = antes.find((x) => x.n === p.n); if (!van.includes(p.n)) { assert.equal(p.video, a.video); assert.equal(p.texto, a.texto); continue; } assert.notEqual(p.tema, a.tema); assert.deepEqual([p.estado, p.dia, p.en_lote], ['lista', a.dia, undefined]); assert.ok(p.formato && p.revisor.guion && p.revisor.pieza); voz.add(p.tema); }
    assert.equal(voz.size, 3, 'cada una con la suya');
  });
  await t.test('con el tope encima no se escribe ninguna más, y el mes espera sin dar vueltas', async () => {
    const antes = (await fila(id)).publicaciones, pedidos = []; await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos' WHERE id=$1`, [id, JSON.stringify(antes.map((p) => (p.n === 4 ? { ...p, estado: 'reescribir', video: undefined, revisor: undefined } : p)))]);
    const r = await G.preparar(id, { deps: { ...deps, escribir: async () => { pedidos.push(1); return { publicaciones: [] }; } }, frenar: () => 'pasó de su tope de 1 USD', log: () => {} });
    assert.equal(pedidos.length, 0); assert.match(r.error, /pasó de su tope/); assert.equal(r.publicaciones.find((p) => p.n === 4).estado, 'reescribir');
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='listo', error=NULL WHERE id=$1`, [id, JSON.stringify(antes)]);
  });
  await t.test('la que no pasa en ningún intento no sale; si no pasa casi ninguna, el mes no se da por listo', async () => {
    const otro = (await G.encargar(2, { mes: '2027-02', flotante: true })).id; notas = []; let terca = null; piezas = [];
    corregidas = []; juicio = (x, cual) => { terca ||= /(tema-\S+)/.exec(x)?.[1]; return cual === 'guion' && x.includes(terca) ? { objetivo: 'no lo cumple' } : {}; };
    const r = await I.pasada({ deps }); assert.equal(r.estado, 'listo');
    const f = await fila(otro), mala = f.publicaciones.filter((p) => p.estado === 'apartada'); assert.equal(mala.length, 1); assert.deepEqual([mala[0].tema, mala[0].apartada.causa, notas.length, corregidas.length], [terca, 'objetivo', 0, 2], 'tres intentos con la misma idea, y se aparta con su causa'); assert.match(mala[0].apartada.detalle, /no lo cumple/); assert.ok(mala[0].apartada.en); assert.equal(mala[0].video, undefined); assert.match(mala[0].motivo, /revisor no la aprobó \(guion, 3 de 3\)/);
    assert.equal((await C.leer(f.calendario)).publicaciones.length, 29); assert.match(f.error, /29 de 30/);
    juicio = (x, cual) => (cual === 'guion' ? { cuida: 'se burla del cliente' } : {}); piezas = [];
    const peor = (await G.encargar(3, { mes: '2027-02', flotante: true })).id; assert.equal((await I.pasada({ deps })).estado, 'error');
    const g = await fila(peor); assert.equal(piezas.length, 0); assert.equal(g.calendario, null); assert.match(g.error, /solo salieron 0/);
    // Al retomarlo se corrigen con lo que falló, sin cambiar de idea.
    assert.ok(g.publicaciones.every((p) => p.estado === 'apartada' && p.apartada.causa === 'guion')); assert.equal(g.detenido, null, 'el freno es solo de los que llegan por el anuncio');
    const viejos = g.publicaciones.map((p) => p.tema); juicio = () => ({}); corregidas = []; await vencer(peor);
    assert.equal((await I.pasada({ deps })).estado, 'listo'); const h = (await fila(peor)).publicaciones; assert.deepEqual(h.map((p) => p.tema), viejos); assert.ok(h.every((p) => p.estado === 'lista' && !p.apartada)); assert.equal(corregidas.length, 30); assert.match(corregidas[0].motivos.join(), /se burla/);
  });
  await t.test('un mes a medias con videos de antes del revisor pasa por él, sin pagarlos otra vez si están bien', async () => {
    const x = (await fila(id)).publicaciones, viejas = x.map((p, i) => { const { revisor: _, objetivo: __, ...r } = p; return i < 16 ? r : { ...r, estado: 'pendiente', video: undefined, imagen: undefined, intentos: 0 }; });
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=1'); const nuevo = (await G.encargar(1, { mes: '2027-03', flotante: true })).id;
    await q(`UPDATE prospeccion.meses SET publicaciones=$2, estado='videos', guion_v=$3, fotos=$4, logo='' WHERE id=$1`, [nuevo, JSON.stringify(viejas), G.versionDe([]), JSON.stringify(fotos)]);
    piezas = []; corregidas = []; const mala = viejas[3].texto; let una = true; juicio = (y, cual) => (cual === 'pieza' && una && y.includes(mala) ? (una = false, { publicable: 'nadie la publicaría' }) : {});
    assert.equal((await I.pasada({ deps })).estado, 'listo'); const f = await fila(nuevo), c = await C.leer(f.calendario);
    assert.equal(c.publicaciones.length, 30); assert.ok(c.publicaciones.some((p) => p.texto === mala), 'no se cambia de idea: no se sabe qué fue, así que primero cambia el acomodo'); assert.equal(corregidas.length, 0); assert.notEqual(f.publicaciones[3].formato, viejas[3].formato); assert.ok(f.publicaciones.every((p) => p.revisor?.pieza)); assert.equal(piezas.length, 31);
  });
  /** Un mes terminado y aprobado por el revisor, listo para reabrirse. */
  const terminado = async (negocio, mes, mas = {}) => { juicio = () => ({}); muda = false; const x = (await G.encargar(negocio, { mes, flotante: true })).id; assert.equal((await I.pasada({ deps: { ...deps, ...mas } })).estado, 'listo'); piezas = []; notas = []; corregidas = []; return x; };
  await t.test('"Modificar video" sin poder oírlo: si al final la voz no dice su texto y ya no sale, se queda el de antes', async () => {
    const x = await terminado(1, '2027-04'), token = (await fila(x)).calendario, antes = (await C.leer(token)).publicaciones; let veces = 0;
    await G.rehacer(await C.leer(token), 8);
    assert.equal((await I.pasada({ deps: { ...deps, oir: async () => (veces++ % 2 ? 'otra cosa que nadie escribió para nada' : null) } })).estado, 'listo');
    assert.deepEqual((await C.leer(token)).publicaciones, antes); assert.ok((await fila(x)).publicaciones.every((p) => p.estado === 'lista' && !p.anterior));
    // Si nunca se puede oír, se queda la nueva y se le dice a la operadora.
    await G.rehacer(await C.leer(token), 8); assert.equal((await I.pasada({ deps: { ...deps, oir: async () => null } })).estado, 'listo');
    const c = await C.leer(token), p8 = (l) => l.find((p) => p.dia === 8); assert.notEqual(p8(c.publicaciones).video, p8(antes).video); assert.equal(p8(c.publicaciones).texto, p8(antes).texto);
    assert.match((await R.notas(c))[8], /no se pudo oír/); assert.ok(!(await fila(x)).publicaciones.some((p) => p.anterior || p.fijo));
  });
  await t.test('un mes terminado que cambia de logo hace otra vez sus videos con los mismos textos, aunque hoy el revisor los rechazaría', async () => {
    const x = await terminado(1, '2027-05'), f = await fila(x), token = f.calendario, textos = (await C.leer(token)).publicaciones.map((p) => p.texto);
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=1 AND id<>$1', [x]);
    const nueva = { ...deps, materialDe: async (n) => ({ ...await deps.materialDe(n), logo: 'https://x.mx/logo.png' }) }; juicio = (y, cual) => (cual === 'guion' ? { gancho: 'genérico' } : {});
    assert.equal(await G.reabrirSiCambio({ id: 1, folio: 'aaaa11' }, { deps: nueva }), 30); assert.equal((await I.pasada({ deps: nueva })).estado, 'listo');
    assert.deepEqual((await C.leer(token)).publicaciones.map((p) => p.texto), textos); assert.equal(notas.length, 0); assert.equal(piezas.length, 30);
    // Si lo que falla es la pieza, cambia el video y no el texto.
    assert.equal(await G.reabrirSiCambio({ id: 1, folio: 'aaaa11' }, { deps }), 30); let una = true; juicio = (y, cual) => (cual === 'pieza' && una ? (una = false, { foto: 'no va' }) : {});
    assert.equal((await I.pasada({ deps })).estado, 'listo'); assert.deepEqual([notas.length, corregidas.length], [0, 1]); assert.deepEqual((await C.leer(token)).publicaciones.map((p) => p.texto), textos);
  });
  await t.test('los guiones escritos a mano no los reescribe la IA, diga lo que diga el revisor', async () => {
    const abc = 'abcdefghijklmnopqrstuvwxyz', mano = Array.from({ length: 4 }, (_, i) => ({ angulo: 'producto', tema: `mano ${i}`, fuente: { cita: 'foto 1' }, texto: `${['Pan', 'Sol', 'Mar', 'Luz'][i]} y sal. Número distinto ${abc[i]} de las que hay. Una frase más para llegar al largo que pide la revisión, sin decir nada que no sepamos.`,
      escenas: [{ foto: '1', pantalla: `Gancho ${abc[i]}`, voz: 'uno dos tres' }, { foto: '2', pantalla: 'Otra', voz: 'uno dos tres' }], cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }));
    await q('DELETE FROM prospeccion.meses'); const x = (await G.encargar(2, { mes: '2027-06' })).id, k0 = k, suyos = { ...deps, escritos: async () => mano, oir: async () => null }; piezas = [];
    juicio = (y, cual) => (cual === 'guion' ? { gancho: 'no' } : { imagen: 'rota' });
    for (let i = 0; i < 2; i++) { await G.preparar(x, { deps: suyos, log: () => {} }); await q(`UPDATE prospeccion.meses SET estado='videos', publicaciones=(SELECT jsonb_agg(p || '{"estado":"pendiente","intentos":0,"sin":[]}'::jsonb) FROM jsonb_array_elements(publicaciones) p) WHERE id=$1`, [x]); }
    juicio = (y, cual) => (cual === 'pieza' ? { gancho: 'podría ser mejor' } : {}); await G.preparar(x, { deps: suyos, log: () => {} });
    const l = (await fila(x)).publicaciones; assert.equal(k, k0, 'la IA no escribió'); assert.deepEqual(l.map((p) => p.texto).sort(), mano.map((p) => p.texto).sort()); assert.ok(l.every((p) => p.estado === 'lista'), 'lo que solo se arregla escribiendo se anota');
    await q('DELETE FROM prospeccion.meses');
  });
  await t.test('las que una persona escribe en un mes ya terminado van directo a su video; las demás no se tocan', async () => {
    juicio = () => ({}); const x = (await G.encargar(2, { mes: '2027-06', flotante: true })).id; let r; for (let i = 0; i < 8 && r?.estado !== 'listo'; i++) { r = await I.pasada({ deps }); await vencer(x); }
    const antes = (await fila(x)).publicaciones, k0 = k, van = [2, 5], textos = van.map((n) => ({ n, angulo: 'producto', tema: `a mano ${n}`, fuente: { cita: 'foto 1' }, texto: `Lo escribió una persona, ${n === 2 ? 'uno' : 'otro'}.`, escenas: [{ foto: '1', pantalla: 'Hola *ya*', voz: 'uno dos tres' }, { foto: '2', pantalla: 'Otra', voz: 'uno dos tres' }], cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }));
    const pubs = structuredClone(antes); pubs[1].estado = 'fallo'; pubs[4].estado = 'reescribir'; assert.deepEqual(G.ponerAMano(pubs, textos), van); assert.ok(van.every((n) => pubs[n - 1].estado === 'pendiente' && !pubs[n - 1].video));
    await q(`UPDATE prospeccion.meses SET estado='videos', publicaciones=$2 WHERE id=$1`, [x, JSON.stringify(pubs)]); piezas = [];
    juicio = (y, cual) => (cual === 'guion' ? { gancho: 'no' } : y.includes('Lo escribió una persona') ? { gancho: 'podría ser mejor' } : {}); await G.preparar(x, { deps: { ...deps, oir: async () => null }, log: () => {} });
    const l = (await fila(x)).publicaciones; assert.equal(k, k0, 'la IA no escribió'); assert.equal(piezas.length, 2, 'solo esos dos videos');
    for (const p of l) { if (van.includes(p.n)) { assert.equal(p.estado, 'lista'); assert.ok(p.formato && p.video); assert.equal(p.texto, textos.find((y) => y.n === p.n).texto); } else assert.deepEqual([p.estado, p.video, p.texto], [antes[p.n - 1].estado, antes[p.n - 1].video, antes[p.n - 1].texto]); }
    juicio = () => ({}); await q('DELETE FROM prospeccion.meses');
  });
  await t.test('una sola que el revisor nunca contesta no detiene el mes, ni se paga dos veces lo que ya se oyó', async () => {
    juicio = () => ({}); const x = (await G.encargar(3, { mes: '2027-07', flotante: true })).id; let mala = null, oidas = 0;
    const calla = { ...deps, oir: async (u) => { oidas++; return deps.oir(u); }, revisarPieza: async (p, ...a) => { mala ||= p.tema; return p.tema === mala ? null : deps.revisarPieza(p, ...a); } };
    let r; for (let i = 0; i < 8 && r?.estado !== 'listo'; i++) { r = await I.pasada({ deps: calla }); await vencer(x); }
    assert.equal(r.estado, 'listo'); const f = await fila(x), c = await C.leer(f.calendario); assert.equal(c.publicaciones.length, 29); assert.equal(f.publicaciones.find((p) => p.tema === mala).motivo, 'el revisor no pudo revisarla'); assert.ok(oidas <= 31, `se oyó ${oidas} veces`);
    // Si no contesta nada, no se rinde: sigue esperando.
    await q('DELETE FROM prospeccion.meses'); const y = (await G.encargar(3, { mes: '2027-08', flotante: true })).id; muda = true;
    for (let i = 0; i < 6; i++) { assert.match((await I.pasada({ deps })).pausa, /revisor/); await vencer(y); }
    assert.ok((await fila(y)).publicaciones.every((p) => p.estado === 'pendiente')); assert.equal((await fila(y)).intentos, 0); muda = false; assert.equal((await I.pasada({ deps })).estado, 'listo');
  });
  await t.test('si el sitio se reinicia a medias, los rechazos ya contados no empiezan de cero', async () => {
    await q('DELETE FROM prospeccion.meses'); const x = (await G.encargar(3, { mes: '2027-09', flotante: true })).id; juicio = (y, cual) => (cual === 'guion' ? { gancho: 'no' } : {}); let n = 0;
    await assert.rejects(G.preparar(x, { deps: { ...deps, corregir: async (...a) => { if (++n === 3) throw new Error('se reinició'); return deps.corregir(...a); } }, log: () => {} }), /se reinició/);
    const l = (await fila(x)).publicaciones; assert.ok(l.every((p) => p.revisor.guion_no === 1)); assert.equal(l.filter((p) => p.estado === 'reescribir').length, 28); assert.ok(l.filter((p) => p.estado === 'reescribir').every((p) => p.revisor.sigue && /gancho/.test(p.nota) && p.corrige.causa === 'gancho'));
    await G.preparar(x, { deps, log: () => {} }); assert.ok((await fila(x)).publicaciones.every((p) => p.estado === 'apartada' && p.apartada.causa === 'gancho' && p.revisor.guion_no === 3));
  });
});
