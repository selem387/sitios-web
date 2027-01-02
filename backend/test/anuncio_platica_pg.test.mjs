// La plática del anuncio con Postgres (PRUEBAS_PG_URL): sus redes con botones, su primera publicación en cuanto está, lo que pide cambiar en las
// 30, y las otras 29 que se hacen sin esperar lo que conteste (31-dic-2026; antes eran tres y se le preguntaba por cada una). WhatsApp, Telegram, la IA y los videos son de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('La plática del anuncio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('platica'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'platica-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, TELEGRAM_REVISION_TOKEN: 'tg', TELEGRAM_API_URL: 'https://tg.test' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const A = await import('../src/prospectos/anuncio.js'), P = await import('../src/prospectos/anuncio_produccion.js'), PL = await import('../src/prospectos/anuncio_platica.js'), I = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/reporte_diario.js'), G = await import('../src/mes/generar.js'), M = await import('../src/mes/index.js');
  await A.migrarAnuncio(); await (await import('../src/prospectos/telegram_revision.js')).migrar(); await G.migrar(); await (await import('../src/mes/venta.js')).migrarVenta(); await R.ligar(500, R.SEBASTIAN, 'Sebastián');
  const original = globalThis.fetch, tg = [];
  globalThis.fetch = async (u, o = {}) => { if (!String(u).startsWith('https://tg.test/')) throw new Error('sin internet en la prueba'); tg.push({ metodo: String(u).split('/').at(-1), ...JSON.parse(o.body || '{}') }); return new Response(JSON.stringify({ ok: true, result: { message_id: tg.length } }), { headers: { 'content-type': 'application/json' } }); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  await I.cambiar('anuncio', true); await I.cambiar('anuncio_solo', true); await q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1)`, [JSON.stringify({ textos: ['Lo quiero'], maximo_dia: 50 })]);

  // La IA y los videos, de mentira. Lo que pidió el dueño le llega a quien escribe en m.cambios.
  const escribio = []; let k = 0;
  const mes = { materialDe: async (n) => ({ nombre: n.nombre, giro: 'Cafetería', redes: {}, logo: null, direccion: {}, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: '', que: 'foto' })) }),
    catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async (ps) => { for (const p of ps) p.pantallas = (await import('../src/mes/pantallas.js')).PANTALLAS_V; }, prendido: async () => false,
    escribir: async (m, { cuantas, previas = [], alGuardar }) => { escribio.push({ cuantas, cambios: (m.cambios || []).map((c) => c.pide) }); const l = Array.from({ length: cuantas }, () => { const n = ++k; return { angulo: 'producto', tema: `t${n}`, fuente: { cita: 'x' }, texto: `Texto ${n}${m.cambios?.length ? ' corto' : ''}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((n + j) % 8) + 1), pantalla: `P${n}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos' } }; }); await alGuardar?.(l); return { publicaciones: l }; },
    pieza: async (n, ref, p) => { voces.push(p?.voz ?? null); return { url: `https://pub.mx/${ref}.mp4`, duracion: 14 }; }, bajar: async () => {}, oir: async () => null, mirar: async () => ({ ok: true, motivos: [] }), revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), guardarImagen: async () => 'https://x.mx/portada.jpg', escritos: async () => [] };
  const voces = [], log = () => {};

  const sabeRed = {}, preguntadas = [], sinSalir = { quedan: 0 }, wa = [], lugares = {}, cambio = { que: 'cambio', escribe: true, pide: 'Textos más cortos y sin hashtags' }; let candidatas = async () => ({});
  const mandar = async (destino, x, o) => { if (sinSalir.quedan && (sinSalir.todo || x.interactivo?.header?.video)) { sinSalir.quedan--; throw new Error(sinSalir.dice || '503'); } wa.push({ para: destino, texto: typeof x === 'string' ? x : x.texto, botones: x.botones || [], video: x.interactivo?.header?.video?.link || null, ids: x.interactivo ? (x.interactivo.action.buttons || []).map((b) => b.reply).concat((x.interactivo.action.sections || []).flatMap((s) => s.rows)) : [], de: o?.desde }); return { id: `w${wa.length}` }; };
  let c = 0;
  const llega = async (cel, texto, payload = null) => { const van = []; await A.alLlegar({ de: cel, a: '5219990007636', texto, id: `m${++c}`, nombre: null, payload }, { mandar, segundoPlano: (f) => van.push(f()), buscar: async (n) => lugares[n] || [], pedir: async (o) => { if (o.schema.properties.que && !o.schema.properties.escribe) { if (sabeRed.que) return { data: sabeRed }; throw new Error('sin IA'); } if (o.schema.properties.escribe) { preguntadas.push(o.contenido); return { data: cambio }; } throw new Error('sin IA'); }, redes: { ligasWeb: async () => ({}), candidatas: (...x) => candidatas(...x) } }); await Promise.all(van); };
  const suyos = (cel) => wa.filter((m) => m.para === `52${cel}`), ult = (cel, j = 1) => suyos(cel).at(-j);
  const toca = (cel, titulo) => { const b = suyos(cel).findLast((m) => m.ids.length)?.ids.find((x) => x.title === titulo); assert.ok(b, `no hay "${titulo}" en ${JSON.stringify(suyos(cel).at(-1))}`); return llega(cel, titulo, b.id); };
  const fila = async (cel) => (await q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 ORDER BY id DESC LIMIT 1', [cel]))[0], suMes = async (cel) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.anuncios a ON a.negocio_id=m.negocio_id WHERE a.cel=$1', [cel]))[0];
  const vuelta = (x = {}) => P.pasadaMuestra({ deps: { mandar }, ...x }), hacer = async () => { let r = null; for (let i = 0; i < 20; i++) { const x = await M.pasadaAdelanto({ deps: mes }); if (x.nada) return r || x; r = x; } return r; };
  /** Hasta que se le está armando y sus primeras ya están encargadas. */
  const alta = async (cel, nombre) => { lugares[nombre] = [{ place_id: `g-${cel}`, nombre, direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }]; await llega(cel, 'Lo quiero'); await llega(cel, nombre); await toca(cel, 'Sí'); };
  const encarga = async (cel, adelanto = PL.PRIMERAS) => G.encargarPrimero((await q('SELECT n.* FROM prospeccion.negocios n JOIN prospeccion.anuncios a ON a.negocio_id=n.id WHERE a.cel=$1', [cel]))[0], { adelanto });
  const hastaArmando = async (cel, nombre, cuantas) => { await alta(cel, nombre); await toca(cel, 'No tengo'); await toca(cel, 'No tengo'); assert.equal(ult(cel).texto, PL.TEXTOS.armando); await encarga(cel, cuantas); };
  /** Las otras 29. */
  const resto = async (cel, mas = {}) => G.preparar((await suMes(cel)).id, { deps: { ...mes, ...mas }, log });

  const U = '9990000101';
  await t.test('sus redes: si hay varias escoge, si hay una dice sí o no, y si no es ninguna la escribe', async () => {
    candidatas = async (n, faltan) => { assert.deepEqual(faltan, ['instagram', 'facebook']); return { instagram: ['https://www.instagram.com/cafeuno/', 'https://www.instagram.com/cafeuno.mid/'], facebook: ['https://www.facebook.com/cafeuno'] }; };
    await alta(U, 'Café Uno');
    assert.deepEqual(suyos(U).map((m) => m.texto.split('\n')[0]).slice(0, 3), [A.textosDe('cafeteria').nombre, '*Café Uno*', '¿Cuál de estos es tu Instagram?'], 'se buscaron mientras contestaba: no espera');
    assert.match(ult(U).texto, /^¿Cuál de estos es tu Instagram\?\n1\. https:\/\/www\.instagram\.com\/cafeuno\/\n2\. /); assert.deepEqual(ult(U).ids.map((x) => x.title), ['@cafeuno', '@cafeuno.mid', 'Ninguno de estos']);
    await toca(U, '@cafeuno.mid'); assert.match(ult(U).texto, /^¿Es esta tu página de Facebook\?\nhttps:\/\/www\.facebook\.com\/cafeuno$/); assert.deepEqual(ult(U).botones, ['Sí', 'No']);
    await toca(U, 'No'); assert.equal(ult(U).texto, PL.TEXTOS.escribe.facebook);
    await llega(U, 'https://facebook.com/cafeunomerida'); assert.equal(ult(U).texto, PL.TEXTOS.armando);
    const f = await fila(U), n = (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [f.negocio_id]))[0]; assert.deepEqual(f.redes, { instagram: 'https://www.instagram.com/cafeuno.mid/', facebook: 'https://www.facebook.com/cafeunomerida' });
    assert.equal(n.redes.instagram.usuario, 'cafeuno.mid'); assert.ok(n.redes.instagram.del_dueno && n.redes.facebook.del_dueno);
    for (const m of suyos(U)) { assert.equal(m.de, '5219990007636', 'contesta desde el número al que escribió'); assert.ok((m.texto.match(/\?/g) || []).length <= 1, m.texto); }
    // Un botón viejo no reabre nada.
    const antes = wa.length; await llega(U, '@cafeuno', `anu:${f.id}:instagram:0`); assert.equal(wa.length, antes); assert.equal((await fila(U)).redes.instagram, 'https://www.instagram.com/cafeuno.mid/');
  });

  await t.test('primero solo una: las otras 29 esperan a que pase, y nadie más de la fila las toma', async () => {
    await encarga(U); assert.deepEqual((await suMes(U)).adelanto, { cuantas: 1 }); assert.equal(await M.siguiente(), null);
    assert.equal((await hacer()).estado, 'adelanto'); const m = await suMes(U); assert.equal(m.publicaciones.length, 1); assert.ok(m.publicaciones.every((p) => p.primera && p.estado === 'lista')); assert.equal(m.calendario, null); assert.equal(m.listo_en, null);
    assert.equal(await M.siguiente(), null); assert.deepEqual(await hacer(), { nada: true });
  });

  await t.test('le llega con su video, y en esa misma vuelta siguen las otras 29 sin esperar lo que conteste', async () => {
    await vuelta(); assert.equal(ult(U, 2).texto, 'Te mando la primera, a ver si te gusta.'); assert.match(ult(U).video, /^https:\/\/pub\.mx\//); assert.match(ult(U).texto, /^Texto \d+\n\n¿Te gusta\?$/); assert.deepEqual(ult(U).botones, ['Sí', 'No']);
    assert.ok((await suMes(U)).adelanto.suelto_en); assert.equal((await M.siguiente()).id, (await suMes(U)).id);
    const n = wa.length; await vuelta(); await vuelta(); assert.equal(wa.length, n, 'no se le repite ni se le manda otra');
    assert.match((await fila(U)).platica.muestra.vistas[0].externo, /^w\d+$/, 'con qué mensaje salió, para saber si la leyó');
  });

  await t.test('no le gusta: se le pregunta qué le cambiaría y el cambio vale para todas, también las que faltan', async () => {
    await toca(U, 'No'); assert.equal(ult(U).texto, '¿Qué le cambiarías?');
    await llega(U, 'que el texto sea más corto y sin hashtags'); assert.equal(ult(U).texto, PL.TEXTOS.cambiado);
    let m = await suMes(U); assert.deepEqual(m.cambios.map((x) => x.pide), [cambio.pide]); assert.deepEqual(m.publicaciones.map((p) => p.estado), ['reescribir']);
    const antes = wa.length; await vuelta(); assert.equal(wa.length, antes, 'todavía no está');
    assert.equal((await resto(U)).estado, 'listo'); m = await suMes(U); assert.equal(m.publicaciones.length, 30); assert.ok(m.publicaciones.every((p) => /corto$/.test(p.texto))); assert.ok(m.publicaciones.every((p, i) => p.n === i + 1)); assert.ok(m.calendario);
    await vuelta(); assert.equal(ult(U, 2).texto, 'Así quedó con lo que me pediste.'); assert.match(ult(U).texto, /corto/); assert.equal((await fila(U)).platica.muestra.de, 1);
    await toca(U, 'Sí'); assert.equal(ult(U).texto, PL.TEXTOS.enSeguida, 'ya están todas: no se le piden fotos'); assert.equal((await suMes(U)).publicaciones[0].gusta, true);
    const n = wa.length; await vuelta(); assert.equal(wa.length, n, 'ya no se le manda ninguna suelta');
  });

  await t.test('pide ver otra: le llega una de las que ya pasaron, y ninguna más hasta que la pida', async () => {
    await llega(U, 'mándame otra'); assert.equal(ult(U, 2).texto, 'Aquí va otra.'); assert.ok(ult(U).video); assert.equal((await fila(U)).platica.muestra.de, 2); const n = wa.length; await vuelta(); assert.equal(wa.length, n);
    await llega(U, 'me gusta, ¿me mandas otra?'); assert.equal((await fila(U)).platica.muestra.de, 3); assert.equal((await suMes(U)).publicaciones[1].gusta, true); await toca(U, 'Sí');
    await llega(U, 'mejor de una en una'); assert.equal((await fila(U)).platica.muestra.de, 4); await toca(U, 'Sí'); assert.equal((await fila(U)).platica.muestra.de, 5, 'de una en una: sigue con cada sí');
    await llega(U, 'mándame todas de una vez'); assert.equal(ult(U).texto, PL.TEXTOS.esperar); const k2 = wa.length; await vuelta(); assert.equal(wa.length, k2);
  });

  await t.test('con el visto bueno de Sebastián: a él primero, con el video, y al negocio solo cuando dice que sí', async () => {
    await I.cambiar('anuncio_solo', false); candidatas = async () => ({}); const D = '9990000102'; await hastaArmando(D, 'Café Dos'); await hacer(); const antes = wa.length; tg.length = 0;
    await vuelta(); await vuelta(); assert.equal(wa.length, antes); const pide = tg.filter((x) => /Café Dos/.test(x.text)); assert.equal(pide.length, 1, 'una sola vez'); assert.equal((pide[0].text.match(/https:\/\/pub\.mx/g) || []).length, 1); assert.ok((await suMes(D)).adelanto.suelto_en, 'las demás no esperan su visto bueno');
    { const m0 = await suMes(D), una = m0.publicaciones[0], pon = (l) => q(`UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1`, [m0.id, JSON.stringify(l)]); await pon(Array.from({ length: 6 }, (_, i) => ({ ...una, n: i + 1, dia: i + 1, primera: i === 0, video: i ? `v${i}` : una.video }))); await vuelta(); assert.ok(!wa.slice(antes).some((x) => /^Ya tienes/.test(x.texto)), 'no se le cuenta lo que lleva antes de ver la primera'); await pon(m0.publicaciones); }
    const [si, no] = pide[0].reply_markup.inline_keyboard[0]; const boton = (d, chat = 500) => P.atenderBotonAnuncio({ data: d, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } });
    // Mientras no contesta, no se le pide por cada una de las que van quedando.
    await resto(D); await vuelta(); assert.equal(tg.filter((x) => /Café Dos/.test(x.text)).length, 1);
    assert.equal(await boton(si.callback_data, 777), null); await vuelta(); assert.equal(wa.length, antes, 'solo cuenta su chat');
    await boton(si.callback_data); await vuelta(); assert.equal(ult(D, 2).texto, PL.TEXTOS.primera);
    // Otro negocio, y dice que no: espera las 30.
    const T3 = '9990000103'; await hastaArmando(T3, 'Café Tres'); await hacer(); await vuelta(); const b = tg.findLast((x) => /Café Tres/.test(x.text)).reply_markup.inline_keyboard[0][1]; await boton(b.callback_data); const n = suyos(T3).length; await vuelta();
    assert.equal(suyos(T3).length, n); assert.ok((await suMes(T3)).adelanto.suelto_en, 'siguen las demás'); assert.ok(no.callback_data.startsWith('anu:q:')); await I.cambiar('anuncio_solo', true);
  });

  await t.test('no contesta: las demás ya siguieron, y si vuelve su respuesta cuenta', async () => {
    const C4 = '9990000104'; await hastaArmando(C4, 'Café Cuatro'); await hacer(); await vuelta(); assert.equal((await fila(C4)).platica.muestra.espera, 'gusta'); assert.ok((await suMes(C4)).adelanto.suelto_en);
    await llega(C4, 'No me gusta la voz que tiene'); assert.equal(ult(C4).texto, PL.TEXTOS.cambiado, 'ya dijo qué cambiaría: no se le pregunta otra vez');
  });

  await t.test('la primera no pasa: no se detiene nada por ella, y le llega la primera de las siguientes que sí', async () => {
    const P1 = '9990000154'; await hastaArmando(P1, 'Café Falló'); mes.revisarVideo = async () => ({ ok: false, motivos: ['tiene un tramo en negro'], cuadros: [], duracion: 14 }); await hacer(); mes.revisarVideo = async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 });
    let m = await suMes(P1); assert.ok(['fallo', 'apartada'].includes(m.publicaciones[0].estado), m.publicaciones[0].estado); const antes = suyos(P1).length; await vuelta(); assert.equal(suyos(P1).length, antes); assert.ok((await suMes(P1)).adelanto.suelto_en, 'siguen las otras 29');
    let ya = false; await resto(P1, { pieza: async (...x) => { if (!ya && (await suMes(P1)).publicaciones.filter((p) => p.estado === 'lista').length >= 1) { ya = true; await vuelta(); } return mes.pieza(...x); } });
    assert.ok(ya); assert.equal(suyos(P1)[antes].texto, PL.TEXTOS.primera, 'a medio hacer las demás'); m = await suMes(P1); assert.notEqual((await fila(P1)).platica.muestra.de, 1); assert.equal(suyos(P1).filter((x) => x.video).length, 1);
  });

  await t.test('pide otra voz: no se escribe nada otra vez, solo se hace de nuevo el video', async () => {
    const C5 = '9990000105'; await hastaArmando(C5, 'Café Cinco'); await hacer(); await vuelta(); await toca(C5, 'No');
    const textos = (await suMes(C5)).publicaciones.map((p) => p.texto); Object.assign(cambio, { escribe: false, pide: 'Voz de mujer', voz: 'mujer' }); voces.length = 0;
    await llega(C5, 'que hable una mujer'); assert.deepEqual((await suMes(C5)).publicaciones.map((p) => p.estado), ['pendiente']); await resto(C5);
    const m = await suMes(C5); assert.deepEqual(m.publicaciones.slice(0, 1).map((p) => p.texto), textos); assert.equal(m.publicaciones[0].version, 1); assert.equal(voces.length, 30, 'las otras 29 salen una sola vez');
    await vuelta(); assert.equal(ult(C5, 2).texto, 'Así quedó con lo que me pediste.');
    // Lo que no se puede hacer solo le llega a Sebastián, y se sigue con las demás.
    delete cambio.voz; Object.assign(cambio, { escribe: false, pide: 'Cambiar el logo', persona: 'cambiar el logo' }); await toca(C5, 'No'); tg.length = 0; await llega(C5, 'ese ya no es nuestro logo'); assert.equal(ult(C5).texto, PL.TEXTOS.conEquipo); assert.ok(tg.some((x) => /cambiar el logo/.test(x.text)));
    delete cambio.persona; Object.assign(cambio, { escribe: true, pide: 'Otra cosa' });
  });

  await t.test('al cuarto cambio ya no gasta: lo ve una persona y lo suyo sigue', async () => {
    const C6 = '9990000106'; await hastaArmando(C6, 'Café Seis'); await hacer(); tg.length = 0;
    for (let i = 0; i <= PL.MAX_CAMBIOS; i++) { await q(`UPDATE prospeccion.meses SET gasto='{}' WHERE id=$1`, [(await suMes(C6)).id]); await vuelta(); assert.ok(ult(C6).video, `vuelta ${i}`); await toca(C6, 'No'); await llega(C6, 'mejor más serio'); await resto(C6); }
    assert.ok(tg.some((x) => /otro cambio/.test(x.text))); assert.equal((await fila(C6)).estado, 'preparando'); assert.equal((await suMes(C6)).cambios.length, PL.MAX_CAMBIOS); assert.equal(ult(C6).texto, PL.TEXTOS.conEquipo);
  });

  await t.test('lo que escribe de su publicación no se confunde: ni con otro negocio, ni con un cambio que no pidió', async () => {
    const X = '9990000120'; await hastaArmando(X, 'Café Veinte'); await hacer(); await vuelta(); const estados = async () => (await suMes(X)).publicaciones.map((p) => p.estado).join();
    Object.assign(cambio, { que: 'otra_cosa' }); await llega(X, 'no sé, tú qué opinas'); assert.match(ult(X).texto, /¿Te gusta\?$/); await toca(X, 'No');
    for (const x of ['ahorita te digo', 'gracias', 'déjame verlo con mi socio']) { await llega(X, x); assert.equal(ult(X).texto, PL.TEXTOS.cuandoMeDigas, x); } assert.equal(await estados(), 'lista'); assert.equal((await suMes(X)).cambios.length, 0);
    Object.assign(cambio, { que: 'cambio' }); await llega(X, 'ese no es nuestro logo'); assert.equal((await fila(X)).estado, 'preparando'); assert.equal(ult(X).texto, PL.TEXTOS.cambiado); assert.match(preguntadas.at(-1), /«ese no es nuestro logo»/);
    // Lo que le faltó decir entra en el mismo cambio.
    await llega(X, 'y sin hashtags'); assert.equal(ult(X).texto, PL.TEXTOS.tambien); let m = await suMes(X); assert.equal(m.cambios.length, 2); assert.equal((await fila(X)).platica.muestra.cambios, 1);
    await resto(X); await vuelta(); assert.equal(ult(X, 2).texto, PL.TEXTOS.corregida); m = await suMes(X); assert.ok(m.publicaciones.every((p) => p.cambios === 2));
    Object.assign(cambio, { que: 'gusta' }); await llega(X, 'Me gusta más que la que teníamos'); assert.equal(ult(X).texto, PL.TEXTOS.enSeguida); assert.equal((await suMes(X)).cambios.length, 2);
    // Se arrepiente de un sí: esa también cambia.
    Object.assign(cambio, { que: 'cambio' }); const v = suyos(X).findLast((y) => y.video); await llega(X, 'No', v.ids[1].id); assert.equal(ult(X).texto, PL.TEXTOS.cambiarias); await llega(X, 'mejor otra foto de portada'); assert.equal((await suMes(X)).publicaciones[0].estado, 'reescribir');
    Object.assign(cambio, { que: 'nada' });
  });

  await t.test('su Instagram escrito a mano: nunca se guarda sin preguntarle', async () => {
    Object.assign(cambio, { que: 'cambio' }); const Y = '9990000121', red = async () => (await fila(Y)).redes?.instagram; candidatas = async () => ({}); await alta(Y, 'Café Luna Azul');
    for (const x of ['Hola', 'espera']) { await llega(Y, x); if ((await fila(Y)).platica.instagram.que !== 'escribe') break; assert.equal(ult(Y).texto, PL.TEXTOS.escribe.instagram); if (x === 'Hola') continue; }
    const Z = '9990000122'; await alta(Z, 'Café Luna Verde'); await llega(Z, 'cafelunaverde'); assert.equal((await fila(Z)).redes, null); assert.match(ult(Z).texto, /^¿Es este tu Instagram\?\nhttps:\/\/www\.instagram\.com\/cafelunaverde\/$/);
    await llega(Z, 'creo'); assert.match(ult(Z).texto, /^¿Es este tu Instagram/); await llega(Z, 'No es ese, es lunaverde.mid'); assert.match(ult(Z).texto, /lunaverde\.mid/); await llega(Z, 'Sí, ese es mi Instagram'); assert.equal((await fila(Z)).redes.instagram, 'https://www.instagram.com/lunaverde.mid/'); assert.equal(ult(Z).texto, PL.TEXTOS.escribe.facebook);
    await llega(Z, '¿Para qué lo quieres?'); assert.equal(ult(Z, 2).texto, PL.TEXTOS.paraQue); await llega(Z, '@lunaverdemid'); assert.match(ult(Z).texto, /^¿Es esta tu página de Facebook\?\nhttps:\/\/www\.facebook\.com\/lunaverdemid$/); await toca(Z, 'Sí'); assert.equal(ult(Z).texto, PL.TEXTOS.armando); assert.equal(await red(), undefined);
  });

  await t.test('sus primeras llegan antes de que conteste de sus redes: se le dice que se está armando y su respuesta tardía cuenta', async () => {
    const W = '9990000123'; candidatas = async () => ({ instagram: ['https://www.instagram.com/cafetarde/'], facebook: ['https://www.facebook.com/cafetarde'] }); await alta(W, 'Café Tarde'); candidatas = async () => ({}); const b = ult(W).ids[0]; await encarga(W); await hacer(); await vuelta();
    assert.deepEqual(suyos(W).slice(-3).map((m) => m.texto).slice(0, 2), [PL.TEXTOS.yaArmando, PL.TEXTOS.primera]);
    await llega(W, 'Sí', b.id); assert.equal(ult(W).texto, PL.TEXTOS.guardada); assert.equal((await fila(W)).redes.instagram, 'https://www.instagram.com/cafetarde/');
    await llega(W, 'https://facebook.com/cafetarde.mid'); assert.equal((await fila(W)).redes.facebook, 'https://www.facebook.com/cafetarde.mid'); assert.equal((await fila(W)).platica.muestra.espera, 'gusta');
  });

  await t.test('WhatsApp falla: el video se intenta otra vez, sin repetir la frase, y a la tercera va su liga', async () => {
    const V = '9990000124'; await hastaArmando(V, 'Café Falla'); await hacer(); sinSalir.quedan = 2; await vuelta(); assert.equal(ult(V).texto, PL.TEXTOS.primera); assert.equal((await fila(V)).platica.muestra.vistas.length, 0);
    await vuelta(); assert.equal(ult(V).texto, PL.TEXTOS.primera); await vuelta(); assert.equal(ult(V, 2).texto, PL.TEXTOS.primera); assert.equal(suyos(V).filter((m) => m.texto === PL.TEXTOS.primera).length, 1); assert.match(ult(V).texto, /https:\/\/pub\.mx\/[\s\S]*¿Te gusta\?$/); assert.equal((await fila(V)).platica.muestra.vistas.length, 1); sinSalir.quedan = 0;
    // Se cortó justo después de confirmar su negocio: la vuelta retoma la pregunta.
    const S = '9990000125'; await alta(S, 'Café Corte'); await q(`UPDATE prospeccion.anuncios SET platica='{}' WHERE cel=$1`, [S]); await P.pasadaMuestra({ deps: { mandar, pedirRedes: { ligasWeb: async () => ({}), candidatas: async () => ({}) } } }); assert.equal(ult(S).texto, PL.TEXTOS.escribe.instagram); const n = suyos(S).length; await vuelta(); assert.equal(suyos(S).length, n);
  });

  await t.test('pide un cambio justo cuando se terminan de hacer: no se queda sin él', async () => {
    const Q = '9990000126'; await hastaArmando(Q, 'Café Justo'); await hacer(); await vuelta(); await llega(Q, 'me gusta, y mándamelas de una en una'); await vuelta();
    const id = (await suMes(Q)).id; let ya = false;
    const r = await G.preparar(id, { deps: { ...mes, oir: async () => { if (!ya && (await suMes(Q)).publicaciones.filter((p) => p.estado === 'lista').length === 30) { ya = true; await G.pedirCambio(id, { dijo: 'x', pide: 'más serio', escribe: true, en: new Date().toISOString() }, { gustan: [1, 2, 3] }); } return null; } }, log });
    assert.ok(ya); assert.equal(r.estado, 'videos'); assert.equal((await suMes(Q)).publicaciones.filter((p) => p.estado === 'reescribir').length, 27);
    assert.equal((await G.preparar(id, { deps: mes, log })).estado, 'listo'); assert.ok((await suMes(Q)).publicaciones.slice(3).every((p) => /corto$/.test(p.texto)));
    // Con las 30 hechas y poco presupuesto, el cambio entra en las que alcanzan y nada se detiene.
    await q(`UPDATE prospeccion.meses SET gasto='{"otros":1.55}' WHERE id=$1`, [id]); await q(`UPDATE prospeccion.anuncios SET estado='aprobado' WHERE cel=$1`, [Q]); await vuelta(); tg.length = 0; assert.ok(ult(Q).video); await toca(Q, 'No'); await P.pasada({ deps: { mandar } }).catch(() => {}); assert.equal((await fila(Q)).estado, 'aprobado', 'no se le mandan las 30 mientras está diciendo qué le cambiaría');
    await llega(Q, 'mejor más alegre'); assert.equal(ult(Q).texto, PL.TEXTOS.cambiadoParte); assert.equal((await suMes(Q)).publicaciones.filter((p) => p.estado === 'reescribir').length, 3); assert.ok(tg.some((x) => /alcanza para ponerlo en 3/.test(x.text))); assert.equal((await fila(Q)).estado, 'preparando');
  });

  await t.test('le contesta alguien del equipo: el sistema se calla, sus publicaciones siguen y esperan el visto bueno', async () => {
    const H = '9990000127'; await hastaArmando(H, 'Café Humano'); await hacer(); await vuelta(); await A.alIntervenir({ a: H, texto: 'Hola, soy Yesica', ids: ['h1'] }); const f = await fila(H); assert.equal(f.estado, 'preparando'); assert.ok(f.platica.humano); assert.ok((await suMes(H)).adelanto.suelto_en);
    const n = suyos(H).length; tg.length = 0; await llega(H, 'gracias Yesica'); assert.equal((await fila(H)).estado, 'preparando'); await vuelta(); assert.equal(suyos(H).length, n); assert.ok(tg.some((x) => /gracias Yesica/.test(x.text)));
  });

  await t.test('un 👍 es un sí, y lo que no se entiende se le vuelve a preguntar', async () => {
    const E1 = '9990000130'; candidatas = async () => ({ instagram: ['https://www.instagram.com/cafeemoji/'] }); await alta(E1, 'Café Emoji'); candidatas = async () => ({}); await llega(E1, '👍'); assert.equal((await fila(E1)).redes.instagram, 'https://www.instagram.com/cafeemoji/'); await toca(E1, 'No tengo'); await encarga(E1); await hacer(); await vuelta();
    await llega(E1, '(mandó un mensaje de tipo sticker)'); assert.equal(ult(E1).texto, '¿Te gusta?'); await llega(E1, '❤️'); assert.equal(ult(E1).texto, PL.TEXTOS.tresFotos);
    // Ya había dicho que le gustaba y, con las demás haciéndose, pide algo: entra como cambio y le toca a esa también.
    Object.assign(cambio, { que: 'cambio' }); await llega(E1, 'sí, pero hazla más corta'); assert.equal(ult(E1).texto, PL.TEXTOS.cambiado); assert.equal((await suMes(E1)).publicaciones[0].estado, 'reescribir'); await resto(E1); await vuelta(); assert.equal(ult(E1, 2).texto, PL.TEXTOS.corregida);
    await llega(E1, 'ya no quiero que diga eso'); assert.equal((await fila(E1)).estado, 'preparando', 'no es que ya no quiera nada'); await q(`UPDATE prospeccion.meses SET gasto='{}' WHERE id=$1`, [(await suMes(E1)).id]); await resto(E1); await vuelta();
    Object.assign(cambio, { que: 'pregunta' }); await llega(E1, 'Una pregunta, ¿cuánto cuesta?'); assert.equal(ult(E1).texto, PL.TEXTOS.gratis); assert.equal((await fila(E1)).platica.muestra.modo, null); Object.assign(cambio, { que: 'cambio' });
    await llega(E1, 'mándame todas de una vez'); assert.equal(ult(E1).texto, PL.TEXTOS.esperar); await llega(E1, 'mejor de una en una'); assert.equal((await fila(E1)).platica.muestra.modo, 'una'); assert.ok(ult(E1).video);
  });

  await t.test('una frase no es una cuenta: no se busca ni se da por cerrada', async () => {
    const F1 = '9990000131'; let buscas = 0; await alta(F1, 'Café Frase'); candidatas = async () => { buscas++; return {}; };
    await llega(F1, 'ahorita te digo'); assert.equal(ult(F1).texto, PL.TEXTOS.escribe.instagram); assert.equal(buscas, 0); await llega(F1, '@cafefrase.mid'); assert.equal((await fila(F1)).redes.instagram, 'https://www.instagram.com/cafefrase.mid/');
    Object.assign(sabeRed, { que: 'nombre', nombre: 'Café Frase Mérida' }); await llega(F1, 'se llama Café Frase Mérida'); assert.equal(buscas, 1); delete sabeRed.que; candidatas = async () => ({}); assert.equal(ult(F1).texto, PL.TEXTOS.armando);
    // Tocó "No" en su negocio después de haber dicho que sí.
    const id = suyos(F1).find((x) => /¿Ese es tu negocio/.test(x.texto)).ids[1].id; await llega(F1, 'No', id); assert.equal((await fila(F1)).estado, 'persona');
  });

  await t.test('WhatsApp rechaza una pregunta: se intenta otra vez; si rechaza todo, se deja de insistir y Sebastián lo sabe', async () => {
    const G1 = '9990000132'; await hastaArmando(G1, 'Café Rechazo'); await hacer(); await vuelta(); Object.assign(sinSalir, { quedan: 1, todo: true }); await toca(G1, 'Sí'); assert.match(ult(G1).texto, /¿Te gusta\?$/); await vuelta(); assert.equal(ult(G1).texto, PL.TEXTOS.tresFotos); await resto(G1);
    // Seis minutos caído: al volver sigue donde iba.
    sinSalir.quedan = 18; await llega(G1, 'otra'); tg.length = 0; for (let i = 0; i < 19; i++) await vuelta(); assert.equal(sinSalir.quedan, 0); await vuelta(); assert.match(ult(G1).texto, /¿Te gusta\?$/); assert.equal(tg.filter((x) => /rechaza/.test(x.text)).length, 0);
    Object.assign(sinSalir, { quedan: 1e6, dice: 'YCloud 400: no' }); await toca(G1, 'No'); for (let i = 0; i < 60; i++) await vuelta(); const faltan = sinSalir.quedan; for (let i = 0; i < 10; i++) await vuelta(); assert.equal(sinSalir.quedan, faltan, 'ya no insiste'); assert.ok(tg.some((x) => /WhatsApp los rechaza/.test(x.text))); Object.assign(sinSalir, { quedan: 0, todo: false, dice: null }); assert.ok((await suMes(G1)).adelanto.suelto_en);
  });

  await t.test('pide un cambio mientras se hacen las otras 29: no se hacen dos veces ni le llega una vieja', async () => {
    const K1 = '9990000133'; await hastaArmando(K1, 'Café Medio'); await hacer(); await vuelta(); await llega(K1, 'me gusta, y mándamelas de una en una'); await vuelta(); const id = (await suMes(K1)).id; let piezas = 0, ya = false;
    await G.preparar(id, { deps: { ...mes, pieza: async (...x) => { await new Promise((ok) => setTimeout(ok, 60)); if (++piezas === 8 && !ya) { ya = true; await vuelta(); assert.ok(ult(K1).video); await toca(K1, 'No'); await llega(K1, 'mejor más serio'); const n = suyos(K1).length; await vuelta(); assert.equal(suyos(K1).length, n, 'espera a la corregida'); } return mes.pieza(...x); } }, log });
    const m = await suMes(K1); assert.ok(ya); assert.equal(m.estado, 'listo'); assert.ok(piezas <= 29 + 16, `${piezas} videos`); assert.ok(m.publicaciones.slice(1).every((p) => p.cambios === 1)); await vuelta(); assert.equal(ult(K1, 2).texto, PL.TEXTOS.corregida);
  });

  await t.test('con las 30 listas, si el cambio no alcanza se queda con las de antes y sigue', async () => {
    const J1 = '9990000134'; await hastaArmando(J1, 'Café Tope'); await hacer(); await vuelta(); await llega(J1, 'me gusta, y mándamelas de una en una'); await vuelta(); const id = (await suMes(J1)).id; await G.preparar(id, { deps: mes, log }); await vuelta(); await toca(J1, 'No'); await llega(J1, 'mejor más serio');
    let m = await suMes(J1); assert.equal(m.publicaciones.filter((p) => p.anterior?.video).length, 29, 'todas menos la que le gustó'); await q(`UPDATE prospeccion.meses SET gasto='{"otros":1.7}' WHERE id=$1`, [id]); await q(`UPDATE prospeccion.anuncios SET estado='preparando', paso='calendario', revision='{"paginas":{"buenas":5,"total":6}}' WHERE cel=$1`, [J1]);
    await P.pasada({ deps: { mandar } }); m = await suMes(J1); assert.equal(m.estado, 'listo'); assert.equal(m.publicaciones.filter((p) => p.estado === 'lista' && p.video).length, 30); assert.equal((await fila(J1)).estado, 'preparando'); await P.pasada({ deps: { mandar } }); assert.notEqual((await fila(J1)).estado, 'persona');
  });

  await t.test('se suelta justo cuando terminan las primeras: el mes no se queda parado', async () => {
    const L1 = '9990000135'; await hastaArmando(L1, 'Café Carrera'); await M.pasadaAdelanto({ deps: { ...mes, guardarImagen: async () => { await G.soltar((await suMes(L1)).id); return 'https://x.mx/p.jpg'; } } }); const m = await suMes(L1); assert.ok(m.adelanto.suelto_en); assert.equal(m.estado, 'guiones');
  });

  await t.test('pide el texto más corto: le llega la misma publicación, con su mismo video, y las que faltan ya salen así', async () => {
    const X1 = '9990000143', pedidos = []; await hastaArmando(X1, 'Café Retoque', 3); await hacer(); await q(`UPDATE prospeccion.anuncios SET platica=platica || '{"solo_primeras":true}' WHERE cel=$1`, [X1]); await vuelta(); const antes = (await suMes(X1)).publicaciones, k1 = voces.length;
    Object.assign(cambio, { que: 'cambio', escribe: false, solo_texto: true, pide: 'El texto más corto' }); await toca(X1, 'No'); await llega(X1, 'el texto más corto'); assert.equal(ult(X1).texto, PL.TEXTOS.cambiado);
    mes.retocar = async (ps, m, pide, o) => { pedidos.push({ n: ps.length, pide, solo: o.solo }); return ps.map((p) => ({ ...p, texto: 'Corto', mismoVideo: true })); }; await hacer(); delete mes.retocar;
    const m = await suMes(X1); assert.deepEqual(pedidos, [{ n: 3, pide: ['El texto más corto'], solo: true }]); assert.equal(voces.length, k1, 'no se hace otro video'); assert.ok(m.publicaciones.every((p, i) => p.estado === 'lista' && p.texto === 'Corto' && p.video === antes[i].video && p.tema === antes[i].tema && !p.retoca && !p.en_lote && !p.nota)); assert.ok(m.adelanto.listo_en);
    await vuelta(); assert.equal(ult(X1, 2).texto, PL.TEXTOS.corregida); assert.match(ult(X1).texto, /^Corto/); delete cambio.solo_texto; cambio.escribe = true;
    // Ahora algo que sí toca el video: es la misma, con otro video.
    await toca(X1, 'No'); await llega(X1, 'mejor más serio'); mes.retocar = async (ps) => ps.map((p) => ({ ...p, escenas: p.escenas.map((e) => ({ ...e, voz: 'uno dos seis' })), mismoVideo: false })); await hacer(); delete mes.retocar;
    const m2 = await suMes(X1); assert.equal(voces.length, k1 + 3); assert.ok(m2.publicaciones.every((p, i) => p.estado === 'lista' && p.tema === antes[i].tema && p.escenas[0].voz === 'uno dos seis' && p.video !== antes[i].video));
  });

  await t.test('las primeras salen con sus fotos verticales, y la que nombra algo que su foto no muestra se escribe otra vez', async () => {
    const Y1 = '9990000147'; await hastaArmando(Y1, 'Café Vertical', 3); let vio = 0; const usadas = [];
    Object.assign(mes, { medirFoto: async (u) => (/[1-4]\.jpg/.test(u) ? { ancho: 900, alto: 1200 } : { ancho: 1200, alto: 900 }), mirar: async () => (vio++ ? { ok: true, motivos: [] } : { ok: false, falso: true, motivos: ['dice palitos y se ve otro plato'] }) });
    const de = mes.escribir; mes.escribir = async (m, o) => { usadas.push(m.fotos.length); return de(m, o); }; const antes = escribio.length;
    await hacer(); delete mes.medirFoto; mes.mirar = async () => ({ ok: true, motivos: [] }); mes.escribir = de;
    const m = await suMes(Y1); assert.ok(usadas.every((x) => x === 6), String(usadas)); assert.ok(escribio.length > antes + 1, 'se escribió otra'); assert.ok(m.publicaciones.every((p) => p.estado === 'lista')); assert.ok(m.adelanto.listo_en);
  });

  await t.test('un pasillo vacío no sale en las primeras si hay otras; con pocas fotos se queda', async () => {
    const { materialDe: deM, escribir: deE } = mes, corre = async (cel, nombre, cuantas) => { await hastaArmando(cel, nombre, 3); let vio; Object.assign(mes, { materialDe: async (n) => { const m = await deM(n); m.fotos = m.fotos.slice(0, cuantas); m.fotos[1].nombre = 'pasillo con piso de mosaico'; return m; }, escribir: async (m, o) => { vio = m.fotos.map((x) => x.id); const r = await deE(m, o); for (const p of r.publicaciones) p.escenas = p.escenas.slice(0, 2).map((e, j) => ({ ...e, foto: vio[j] })); return r; } }); await hacer(); Object.assign(mes, { materialDe: deM, escribir: deE }); return vio.join(); };
    assert.equal(await corre('9990000151', 'Café Pasillo', 5), '1,3,4,5'); assert.equal(await corre('9990000152', 'Café Poquitas', 3), '1,2,3');
    mes.medirFoto = async (u) => (/[1-4]\.jpg/.test(u) ? { ancho: 900, alto: 1600 } : { ancho: 1200, alto: 900 }); const v = await corre('9990000153', 'Café Cuatro', 8); delete mes.medirFoto; assert.ok(v.startsWith('1,2,3,4'), `sin ella quedarían menos de cuatro que llenan la pantalla: ${v}`);
  });

  await t.test('sus fotos se recortan antes de describirlas, y se guardan recortadas; la que no se puede se queda como estaba', async () => {
    const R1 = '9990000148'; await hastaArmando(R1, 'Café Recorte'); const de = mes.catalogar; let vistas;
    Object.assign(mes, { recortar: async (x) => { if (/2\.jpg/.test(x.url)) throw new Error('no abre'); return { url: `${x.url}?v`, entera: { url: x.url, ancho: 900, alto: 1200 }, ancho: 1080, alto: 1920 }; }, catalogar: async (m) => { vistas = m.fotos.map((x) => x.url); return de(m); } });
    await hacer(); delete mes.recortar; mes.catalogar = de;
    const m = await suMes(R1); assert.ok(vistas.filter((u) => u.endsWith('?v')).length >= vistas.length - 2, vistas.join()); assert.ok(vistas.some((u) => /2\.jpg$/.test(u)));
    assert.ok(m.fotos.some((x) => x.entera && x.ancho === 1080)); assert.ok(m.adelanto.listo_en);
  });

  await t.test('cada frase va sobre su foto al escribirse; si después solo pide otra voz, a lo que ya vio no se le mueve ninguna', async () => {
    const F1 = '9990000150'; await hastaArmando(F1, 'Café Fotos', 3); const { materialDe: deM, escribir: deE } = mes, bien = (m) => m.publicaciones.map((p) => p.escenas.some((e) => e.foto === '8'));
    Object.assign(mes, { materialDe: async (n) => { const m = await deM(n); m.fotos[7].que = 'barras de proteína y frutos secos'; return m; }, escribir: async (m, o) => { const r = await deE(m, o); r.publicaciones.forEach((p, i) => p.escenas.forEach((e, j) => { e.foto = String((i * 2 + j) % 6 + 1); if (j === 1) e.voz = 'Hay barras de proteína y frutos secos.'; })); return r; } });
    await hacer(); const m = await suMes(F1); assert.deepEqual(bien(m), [true, true, true]); assert.ok(m.publicaciones.every((p) => p.escenas[1].foto === '8' && p.escenas[0].foto !== '8'));
    // Como si se hubieran hecho antes de esta regla: ya las vio con otra foto y así se quedan.
    const vistas = m.publicaciones.map((p) => ({ ...p, escenas: p.escenas.map((e, j) => (j === 1 ? { ...e, foto: '7' } : e)) })); await q('UPDATE prospeccion.meses SET publicaciones=$2 WHERE id=$1', [m.id, JSON.stringify(vistas)]);
    await q(`UPDATE prospeccion.anuncios SET platica=platica || '{"solo_primeras":true}' WHERE cel=$1`, [F1]); await vuelta(); await toca(F1, 'No'); const antes = { ...cambio }; Object.assign(cambio, { que: 'cambio', escribe: false, voz: 'hombre', pide: 'voz de hombre' }); const k0 = voces.length; await llega(F1, 'mejor con voz de hombre'); await hacer();
    delete cambio.voz; Object.assign(cambio, antes); Object.assign(mes, { materialDe: deM, escribir: deE }); const v = await suMes(F1); assert.ok(voces.length > k0, 'se hizo otra vez el video'); assert.ok(v.publicaciones.every((p) => p.escenas[1].foto === '7' && p.estado === 'lista'));
  });

  await t.test('se detuvo justo al terminar de escribir: al retomar cada una lleva su número y un estilo distinto', async () => {
    const N1 = '9990000149'; await hastaArmando(N1, 'Café Sin Número', 3); await hacer(); const m = await suMes(N1);
    await q(`UPDATE prospeccion.meses SET estado='pendiente', adelanto=adelanto - 'listo_en', publicaciones=$2 WHERE id=$1`, [m.id, JSON.stringify(m.publicaciones.map(({ angulo, tema, fuente, escenas, cta, texto }) => ({ estado: 'pendiente', angulo, tema, fuente, escenas, cta, texto })))]);
    await hacer(); const v = await suMes(N1);
    assert.deepEqual(v.publicaciones.map((p) => p.n), [1, 2, 3]); assert.equal(new Set(v.publicaciones.map((p) => p.formato)).size, 3); assert.ok(v.publicaciones.every((p) => p.primera && p.estado === 'lista'));
  });

  await t.test('la que pidió corregir se quedó como estaba: no le llega igual como si fuera nueva, y Sebastián lo sabe', async () => {
    const V1 = '9990000145'; await hastaArmando(V1, 'Café Igual'); await hacer(); await vuelta(); await toca(V1, 'No'); Object.assign(cambio, { que: 'cambio', escribe: false, solo_texto: true, pide: 'sin emojis' }); await llega(V1, 'sin emojis'); delete cambio.solo_texto; cambio.escribe = true; const n = suyos(V1).length, id = (await suMes(V1)).id;
    await q(`UPDATE prospeccion.meses SET cambios=jsonb_set(cambios,'{0,rehacer}','0') WHERE id=$1`, [id]); mes.retocar = async (ps) => ps.map((p) => ({ ...p, mismoVideo: true, igual: true })); await resto(V1); delete mes.retocar; tg.length = 0; await vuelta();
    assert.deepEqual(suyos(V1).slice(n).map((x) => x.texto), [PL.TEXTOS.conEquipo]); assert.ok(tg.some((x) => /no se pudo hacer solo/.test(x.text))); await vuelta(); assert.equal(suyos(V1).length, n + 1, 'no se le manda otra que no pidió');
  });

  await t.test('pide otra voz y, mientras se rehacen, algo del texto: si se acaba el presupuesto conserva las 30 de antes', async () => {
    const W1 = '9990000146'; await hastaArmando(W1, 'Café Conserva'); await hacer(); await vuelta(); await llega(W1, 'me gusta, y mándamelas de una en una'); await vuelta(); const id = (await suMes(W1)).id; await G.preparar(id, { deps: mes, log });
    await G.pedirCambio(id, { voz: 'hombre', pide: 'voz de hombre' }, { gustan: [1, 2, 3] }); await G.pedirCambio(id, { escribe: true, solo_texto: true, pide: 'sin emojis' }, { gustan: [1, 2, 3] });
    let k2 = 0; await G.preparar(id, { deps: { ...mes, retocar: async (ps) => ps.map((p) => ({ ...p, texto: 'Otro', mismoVideo: true })) }, frenar: () => (k2++ > 12 ? 'pasó de su tope' : null), log }); const f = await suMes(W1);
    assert.equal(f.publicaciones.filter((p) => (p.estado === 'lista' && p.video) || p.anterior?.video).length, 30);
  });

  await t.test('con las 30 hechas pide "sin emojis" y enseguida otra cosa: las que no tenían se quedan, y nada se aplica dos veces', async () => {
    const Z1 = '9990000144', van = []; await hastaArmando(Z1, 'Café Treinta'); await hacer(); await vuelta(); await llega(Z1, 'me gusta, y mándamelas de una en una'); await vuelta(); const id = (await suMes(Z1)).id; await G.preparar(id, { deps: mes, log }); const antes = (await suMes(Z1)).publicaciones, k1 = voces.length;
    await G.pedirCambio(id, { escribe: true, solo_texto: true, pide: 'sin emojis' }, { gustan: [1, 2, 3] }); let ya = false;
    await G.preparar(id, { deps: { ...mes, retocar: async (ps, m, pide) => { van.push(...ps.map((p) => `${p.tema}|${pide.join('+')}`)); if (!ya) { ya = true; await G.pedirCambio(id, { escribe: true, solo_texto: true, pide: 'sin hashtags' }, { gustan: [1, 2, 3] }); } return ps.map((p, i) => (i % 2 ? { ...p, mismoVideo: true, igual: true } : { ...p, texto: `${p.texto} ${pide.join('+')}`, mismoVideo: true })); } }, log });
    const m = await suMes(Z1); assert.equal(voces.length, k1); assert.equal(m.estado, 'listo'); assert.equal(new Set(van).size, van.length, 'ninguna dos veces con lo mismo'); assert.ok(m.publicaciones.every((p, i) => p.estado === 'lista' && p.video === antes[i].video && p.tema === antes[i].tema)); assert.ok(m.publicaciones.slice(3).every((p) => p.cambios === 2));
  });

  await t.test('"no quiero" o "me equivoqué" con una pregunta abierta la contestan: no lo dan de baja', async () => {
    const M1 = '9990000140'; await hastaArmando(M1, 'Café Baja'); await hacer(); await vuelta(); await toca(M1, 'No'); Object.assign(cambio, { que: 'gusta' }); await llega(M1, 'me equivoqué'); assert.equal((await fila(M1)).estado, 'preparando'); assert.equal(ult(M1).texto, PL.TEXTOS.tresFotos); await llega(M1, 'no quiero'); assert.equal((await fila(M1)).estado, 'preparando', 'no quiere mandar fotos, no es que ya no quiera nada'); Object.assign(cambio, { que: 'cambio' });
  });

  await t.test('quiere otras fotos: se le piden, y la producción no se detiene', async () => {
    const O1 = '9990000141'; await hastaArmando(O1, 'Café Fotos'); await hacer(); await vuelta(); await toca(O1, 'No'); Object.assign(cambio, { que: 'cambio', escribe: false, fotos: true, pide: 'Otras fotos' }); await llega(O1, 'quiero otras fotos'); assert.equal(ult(O1).texto, PL.TEXTOS.mandaFotos); delete cambio.fotos; cambio.escribe = true;
    assert.ok((await suMes(O1)).adelanto.suelto_en); assert.ok((await fila(O1)).platica.muestra.tres_fotos, 'ya se le pidieron: no se le piden otra vez');
  });

  await t.test('las demás ya se están haciendo y pide corregir la primera a medio hacer una: le llega corregida', async () => {
    const R1 = '9990000142'; await hastaArmando(R1, 'Café Tercera'); await hacer(); await vuelta(); const id = (await suMes(R1)).id; let ya = false;
    await G.preparar(id, { deps: { ...mes, pieza: async (...x) => { if (!ya) { ya = true; await toca(R1, 'No'); await llega(R1, 'mejor más serio'); const n = suyos(R1).length; await vuelta(); assert.equal(suyos(R1).length, n); } return mes.pieza(...x); } }, log }); await vuelta(); assert.equal(ult(R1, 2).texto, PL.TEXTOS.corregida);
  });

  await t.test('el ensayo termina aunque no salga ninguna', async () => {
    await q(`INSERT INTO prospeccion.anuncios (cel, estado, paso, ensayo, giro, negocio_id, platica, empezo_en) SELECT '0000000016','preparando','calendario',true,'cafeteria',negocio_id,'{"solo_primeras":true,"armando_en":"x","instagram":{"que":"no"},"facebook":{"que":"no"}}',now() - interval '2 hours' FROM prospeccion.anuncios WHERE cel=$1`, [U]); await vuelta(); assert.equal((await fila('0000000016')).estado, 'ensayado');
  });

  await t.test('"ese no es mi negocio" y "ya no me interesa" valen en cualquier momento', async () => {
    const C7 = '9990000107', C8 = '9990000108'; await alta(C7, 'Café Siete'); await llega(C7, 'Oigan, ese no es mi negocio'); assert.equal((await fila(C7)).estado, 'persona');
    await hastaArmando(C8, 'Café Ocho'); await hacer(); await vuelta(); await llega(C8, 'Ya no me interesa'); assert.equal((await fila(C8)).estado, 'no_quiere'); const n = suyos(C8).length; await vuelta(); assert.equal(suyos(C8).length, n);
  });

  await t.test('una pregunta suya no se pierde y no cambia nada de sus publicaciones', async () => {
    const C9 = '9990000109'; await hastaArmando(C9, 'Café Nueve'); await hacer(); await vuelta(); tg.length = 0;
    Object.assign(cambio, { que: 'pregunta' }); await llega(C9, '¿Cuánto cuesta?'); assert.equal(ult(C9).texto, PL.TEXTOS.gratis); await llega(C9, '¿Hacen menús?'); assert.equal(ult(C9).texto, PL.TEXTOS.conEquipo); assert.ok(tg.some((x) => /Hacen menús/.test(x.text))); Object.assign(cambio, { que: 'cambio' }); assert.equal((await suMes(C9)).cambios.length, 0); await toca(C9, 'Sí'); assert.equal(ult(C9).texto, PL.TEXTOS.tresFotos);
  });

  await t.test('el ensayo recorre la plática solo, sin mandar nada, y no hace las otras 29', async () => {
    const E = await import('../src/prospectos/anuncio_ensayo.js'), antes = wa.length, tg0 = tg.length, dicho = [];
    lugares['Café Ensayo'] = [{ place_id: 'g-ens', nombre: 'Café Ensayo', direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 90 }];
    const r = await E.ensayar({ plan: { paso: 'p', platicas: [{ cel: '0000000015', giro: 'cafeteria', que: 'x', dice: ['Lo quiero', 'Café Ensayo', { texto: 'Sí', si: /¿Ese es tu negocio\?/ }, 'No tengo', 'No tengo'], platica: { tope: 0.6, solo_primeras: true, respuestas: ['No', 'más corto', 'Sí'] } }] }, deps: { buscar: async (n) => lugares[n] || [], redes: { candidatas: async () => ({}), ligasWeb: async () => ({}) }, pedir: async () => ({ data: cambio }) }, log: (x) => dicho.push(x) });
    assert.equal(r[0].estado, 'preparando', dicho.join('\n')); await encarga('0000000015'); await hacer(); for (let i = 0; i < 20 && (await fila('0000000015')).estado !== 'ensayado'; i++) { await vuelta(); await hacer(); }
    const f = await fila('0000000015'); assert.equal(f.estado, 'ensayado'); assert.equal(f.platica.muestra.vistas.length, 2, 'una y su corregida'); assert.equal((await suMes('0000000015')).adelanto.suelto_en, undefined); assert.equal(await M.siguiente().then((x) => x?.negocio_id === f.negocio_id), false);
    assert.equal(wa.length, antes); assert.equal(tg.length, tg0);
  });

  await t.test('el ensayo completo llega a las 30 con un solo Sí, su tope descuenta escoger el café, y si ese café escribe de verdad va con los demás', async () => {
    const E = await import('../src/prospectos/anuncio_ensayo.js'), N = await import('../src/prospectos/negocios.js'), antes = wa.length, tg0 = tg.length, dicho = [], cel = '0000000077';
    lugares['Café Completo'] = [{ place_id: 'g-comp', nombre: 'Café Completo', direccion: 'C. 1, Centro, 97000 Mérida, Yuc., México', tipo: 'Cafetería', resenas: 90 }];
    const pdb = await import('../src/prospectos/db.js'), ficha = async () => { await pdb.gasto('google_places', 'ficha', 0.025); return { photos: Array(10).fill({}) }; };
    const r = await E.ensayar({ plan: { paso: 'completo', platicas: [{ cel, giro: 'cafeteria', que: 'x', varios: true, ciudad: 'Mérida', candidatos: ['Café Completo'], dice: ['Lo quiero', { nombre: true }, { texto: 'Sí', si: /¿Ese es tu negocio\?/ }, 'No tengo', 'No tengo'], platica: { tope: 1.85, respuestas: ['Sí'] } }] }, deps: { ficha, buscar: async (n) => lugares[n] || [], redes: { candidatas: async () => ({}), ligasWeb: async () => ({}) }, pedir: async () => ({ data: cambio }) }, log: (x) => dicho.push(x) });
    assert.equal(r[0].estado, 'preparando', dicho.join('\n')); assert.equal((await fila(cel)).platica.tope, 1.825);
    await encarga(cel); for (let i = 0; i < 20 && !(await suMes(cel)).adelanto.suelto_en; i++) { await hacer(); await vuelta(); } await vuelta(); await resto(cel);
    const f = await fila(cel), n = (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [f.negocio_id]))[0]; assert.deepEqual(f.platica.respuestas, []); assert.equal((await suMes(cel)).publicaciones.filter((p) => p.estado === 'lista').length, 30); assert.equal((await suMes(cel)).cambios.length, 0);
    assert.equal(wa.length, antes); assert.equal(tg.length, tg0);
    const enLista = async () => (await N.leerNegocios({ chat: async () => [] })).some((x) => x.f === n.folio);
    await q(`UPDATE prospeccion.negocios SET revision_estado='fallo' WHERE id=$1`, [n.id]); assert.equal(n.zona, 'ensayo'); assert.equal(await enLista(), false);
    const P = await import('../src/prospectos/anuncio_produccion.js'); await q(`INSERT INTO prospeccion.anuncios (cel, giro, estado) VALUES ('9990000777','cafeteria','nombre')`);
    await P.darDeAlta((await q(`SELECT * FROM prospeccion.anuncios WHERE cel='9990000777'`))[0], lugares['Café Completo'][0]); assert.equal(await enLista(), true);
  });
});
