// La plática del anuncio con Postgres (PRUEBAS_PG_URL): sus redes con botones, sus primeras tres publicaciones de una en una, lo que pide cambiar en las
// 30, y las otras 27 que esperan a que las vea. WhatsApp, Telegram, la IA y los videos son de mentira.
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

  const wa = [], lugares = {}, cambio = { escribe: true, pide: 'Textos más cortos y sin hashtags' }; let candidatas = async () => ({});
  const mandar = async (destino, x, o) => { wa.push({ para: destino, texto: typeof x === 'string' ? x : x.texto, botones: x.botones || [], video: x.interactivo?.header?.video?.link || null, ids: x.interactivo ? (x.interactivo.action.buttons || []).map((b) => b.reply).concat((x.interactivo.action.sections || []).flatMap((s) => s.rows)) : [], de: o?.desde }); return { id: `w${wa.length}` }; };
  let c = 0;
  const llega = async (cel, texto, payload = null) => { const van = []; await A.alLlegar({ de: cel, a: '5219990007636', texto, id: `m${++c}`, nombre: null, payload }, { mandar, segundoPlano: (f) => van.push(f()), buscar: async (n) => lugares[n] || [], pedir: async (o) => { if (o.schema.properties.escribe) return { data: cambio }; throw new Error('sin IA'); }, redes: { ligasWeb: async () => ({}), candidatas: (...x) => candidatas(...x) } }); await Promise.all(van); };
  const suyos = (cel) => wa.filter((m) => m.para === `52${cel}`), ult = (cel, j = 1) => suyos(cel).at(-j);
  const toca = (cel, titulo) => { const b = suyos(cel).findLast((m) => m.ids.length)?.ids.find((x) => x.title === titulo); assert.ok(b, `no hay "${titulo}" en ${JSON.stringify(suyos(cel).at(-1))}`); return llega(cel, titulo, b.id); };
  const fila = async (cel) => (await q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 ORDER BY id DESC LIMIT 1', [cel]))[0], suMes = async (cel) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.anuncios a ON a.negocio_id=m.negocio_id WHERE a.cel=$1', [cel]))[0];
  const vuelta = (x = {}) => P.pasadaMuestra({ deps: { mandar }, ...x }), hacer = (x = {}) => M.pasadaAdelanto({ deps: { ...mes, ...x } });
  /** Hasta que se le está armando y sus primeras ya están encargadas. */
  const alta = async (cel, nombre) => { lugares[nombre] = [{ place_id: `g-${cel}`, nombre, direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }]; await llega(cel, 'Lo quiero'); await llega(cel, nombre); await toca(cel, 'Sí'); };
  const encarga = async (cel) => G.encargarPrimero((await q('SELECT n.* FROM prospeccion.negocios n JOIN prospeccion.anuncios a ON a.negocio_id=n.id WHERE a.cel=$1', [cel]))[0], { adelanto: PL.PRIMERAS });
  const hastaArmando = async (cel, nombre) => { await alta(cel, nombre); await toca(cel, 'No tengo'); await toca(cel, 'No tengo'); assert.equal(ult(cel).texto, PL.TEXTOS.armando); await encarga(cel); };

  const U = '9990000101';
  await t.test('sus redes: si hay varias escoge, si hay una dice sí o no, y si no es ninguna la escribe', async () => {
    candidatas = async (n, faltan) => { assert.deepEqual(faltan, ['instagram', 'facebook']); return { instagram: ['https://www.instagram.com/cafeuno/', 'https://www.instagram.com/cafeuno.mid/'], facebook: ['https://www.facebook.com/cafeuno'] }; };
    await alta(U, 'Café Uno');
    assert.deepEqual(suyos(U).map((m) => m.texto).slice(0, 3), ['¡Hola! ¿Cómo se llama tu negocio?', '*Café Uno*\nC. 1, Centro\n\n¿Ese es tu negocio?', PL.TEXTOS.buscando]);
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

  await t.test('primero solo tres: las otras 27 esperan y nadie más de la fila las toma', async () => {
    await encarga(U); assert.deepEqual((await suMes(U)).adelanto, { cuantas: 3 }); assert.equal(await M.siguiente(), null);
    assert.equal((await hacer()).estado, 'adelanto'); const m = await suMes(U); assert.equal(m.publicaciones.length, 3); assert.ok(m.publicaciones.every((p) => p.primera && p.estado === 'lista')); assert.equal(m.calendario, null); assert.equal(m.listo_en, null);
    assert.equal(await M.siguiente(), null); assert.deepEqual(await hacer(), { nada: true });
  });

  await t.test('le llega la primera con su video, le gusta, y la segunda solo cuando dice que sí', async () => {
    await vuelta(); assert.equal(ult(U, 2).texto, 'Te mando la primera, a ver si te gusta.'); assert.match(ult(U).video, /^https:\/\/pub\.mx\//); assert.match(ult(U).texto, /^Texto \d+\n\n¿Te gusta\?$/); assert.deepEqual(ult(U).botones, ['Sí', 'No']);
    const n = wa.length; await vuelta(); await vuelta(); assert.equal(wa.length, n, 'no se le repite ni se le adelanta otra');
    await toca(U, 'Sí'); assert.equal(ult(U).texto, '¿Te mando la segunda?'); assert.equal((await suMes(U)).publicaciones[0].gusta, true);
    await llega(U, 'sí, mándamela'); assert.equal(ult(U, 2).texto, 'Aquí va la segunda.'); assert.ok(ult(U).video);
  });

  await t.test('una no le gusta: se le pregunta qué le cambiaría y el cambio vale para todas, menos la que ya le gustó', async () => {
    const primera = (await suMes(U)).publicaciones[0]; await toca(U, 'No'); assert.equal(ult(U).texto, '¿Qué le cambiarías?');
    await llega(U, 'que el texto sea más corto y sin hashtags'); assert.equal(ult(U).texto, PL.TEXTOS.cambiado);
    let m = await suMes(U); assert.deepEqual(m.cambios.map((x) => x.pide), [cambio.pide]); assert.deepEqual(m.publicaciones.map((p) => p.estado), ['lista', 'reescribir', 'reescribir']);
    const antes = wa.length; await vuelta(); assert.equal(wa.length, antes, 'todavía no está');
    assert.equal((await hacer()).estado, 'adelanto'); m = await suMes(U); assert.deepEqual(m.publicaciones[0].video, primera.video); assert.ok(m.publicaciones.slice(1).every((p) => /corto$/.test(p.texto) && p.version === 1)); assert.deepEqual(escribio.at(-1).cambios, [cambio.pide]);
    await vuelta(); assert.equal(ult(U, 2).texto, 'Así quedó con lo que me pediste.'); assert.match(ult(U).texto, /corto/); assert.equal((await fila(U)).platica.muestra.de, 2);
    await toca(U, 'Sí'); assert.equal(ult(U).texto, '¿Te mando la tercera?'); await toca(U, 'Sí'); assert.equal(ult(U, 2).texto, 'Aquí va la tercera.');
  });

  await t.test('en la tercera escoge; al esperar las 30 se escriben las otras 27 con lo que pidió y las que vio no cambian', async () => {
    await llega(U, 'me encanta'); assert.equal(ult(U).texto, PL.TEXTOS.comoSeguimos); assert.deepEqual(ult(U).botones, ['De una en una', 'Esperar las 30']);
    await toca(U, 'Esperar las 30'); assert.equal(ult(U).texto, PL.TEXTOS.esperar); assert.deepEqual((await vuelta()).hechos.length, 1); assert.ok((await suMes(U)).adelanto.suelto_en);
    const van = (await suMes(U)).publicaciones, sig = await M.siguiente(); assert.equal(sig.id, (await suMes(U)).id);
    const antes = wa.length; assert.equal((await G.preparar(sig.id, { deps: mes, log })).estado, 'listo'); const m = await suMes(U);
    assert.equal(m.publicaciones.length, 30); assert.deepEqual(m.publicaciones.slice(0, 3).map((p) => p.video), van.map((p) => p.video)); assert.ok(m.publicaciones.slice(1).every((p) => /corto$/.test(p.texto))); assert.ok(m.publicaciones.every((p, i) => p.n === i + 1)); assert.ok(m.calendario);
    await vuelta(); assert.equal(wa.length, antes, 'ya no se le manda ninguna suelta');
  });

  await t.test('con el visto bueno de Sebastián: a él primero, con el video, y al negocio solo cuando dice que sí', async () => {
    await I.cambiar('anuncio_solo', false); candidatas = async () => ({}); const D = '9990000102'; await hastaArmando(D, 'Café Dos'); await hacer(); const antes = wa.length; tg.length = 0;
    await vuelta(); await vuelta(); assert.equal(wa.length, antes); const pide = tg.filter((x) => /Café Dos/.test(x.text)); assert.equal(pide.length, 1, 'una sola vez, las tres juntas'); assert.equal((pide[0].text.match(/https:\/\/pub\.mx/g) || []).length, 3);
    const [si, no] = pide[0].reply_markup.inline_keyboard[0]; const boton = (d, chat = 500) => P.atenderBotonAnuncio({ data: d, from: { id: chat }, message: { chat: { id: chat }, message_id: 1 } });
    assert.equal(await boton(si.callback_data, 777), null); await vuelta(); assert.equal(wa.length, antes, 'solo cuenta su chat');
    await boton(si.callback_data); await vuelta(); assert.equal(ult(D, 2).texto, PL.TEXTOS.primera);
    // Otro negocio, y dice que no: espera las 30.
    const T3 = '9990000103'; await hastaArmando(T3, 'Café Tres'); await hacer(); await vuelta(); const b = tg.findLast((x) => /Café Tres/.test(x.text)).reply_markup.inline_keyboard[0][1]; await boton(b.callback_data); const n = suyos(T3).length; await vuelta();
    assert.equal(suyos(T3).length, n); assert.ok((await suMes(T3)).adelanto.suelto_en, 'siguen las demás'); assert.ok(no.callback_data.startsWith('anu:q:')); await I.cambiar('anuncio_solo', true);
  });

  await t.test('no contesta: a los veinte minutos siguen las demás, y si vuelve su respuesta cuenta', async () => {
    const C4 = '9990000104'; await hastaArmando(C4, 'Café Cuatro'); await hacer(); await vuelta(); assert.equal((await fila(C4)).platica.muestra.espera, 'gusta');
    const en = (min) => vuelta({ ahora: new Date(Date.now() + min * 60e3) }); await en(15); assert.equal((await suMes(C4)).adelanto.suelto_en, undefined); await en(21); assert.ok((await suMes(C4)).adelanto.suelto_en);
    await llega(C4, 'No me gusta la voz'); assert.equal(ult(C4).texto, PL.TEXTOS.cambiado, 'ya dijo qué cambiaría: no se le pregunta otra vez');
  });

  await t.test('pide otra voz: no se escribe nada otra vez, solo se hace de nuevo el video', async () => {
    const C5 = '9990000105'; await hastaArmando(C5, 'Café Cinco'); await hacer(); await vuelta(); await toca(C5, 'No');
    const textos = (await suMes(C5)).publicaciones.map((p) => p.texto), veces = escribio.length; Object.assign(cambio, { escribe: false, pide: 'Voz de mujer', voz: 'mujer' }); voces.length = 0;
    await llega(C5, 'que hable una mujer'); assert.deepEqual((await suMes(C5)).publicaciones.map((p) => p.estado), ['pendiente', 'pendiente', 'pendiente']); await hacer();
    const m = await suMes(C5); assert.deepEqual(m.publicaciones.map((p) => p.texto), textos); assert.equal(escribio.length, veces); assert.ok(m.publicaciones.every((p) => p.estado === 'lista' && p.version === 1)); assert.equal(voces.length, 3);
    await vuelta(); assert.equal(ult(C5, 2).texto, 'Así quedó con lo que me pediste.');
    // Lo que no se puede hacer solo le llega a Sebastián, y se sigue con las demás.
    delete cambio.voz; Object.assign(cambio, { pide: 'Cambiar el logo', persona: 'cambiar el logo' }); await toca(C5, 'No'); tg.length = 0; await llega(C5, 'ese ya no es nuestro logo'); assert.equal(ult(C5, 2).texto, PL.TEXTOS.conEquipo); assert.equal(ult(C5).texto, '¿Te mando la segunda?'); assert.ok(tg.some((x) => /cambiar el logo/.test(x.text)));
    delete cambio.persona; Object.assign(cambio, { escribe: true, pide: 'Otra cosa' });
  });

  await t.test('al cuarto cambio ya no gasta: lo ve una persona', async () => {
    const C6 = '9990000106'; await hastaArmando(C6, 'Café Seis'); await hacer();
    for (let i = 0; i <= PL.MAX_CAMBIOS; i++) { await vuelta(); assert.ok(ult(C6).video, `vuelta ${i}`); await toca(C6, 'No'); await llega(C6, 'mejor más serio'); await hacer(); }
    assert.equal((await fila(C6)).estado, 'persona'); assert.match((await fila(C6)).motivo, /otro cambio/); assert.equal((await suMes(C6)).cambios.length, PL.MAX_CAMBIOS);
  });

  await t.test('"ese no es mi negocio" y "ya no me interesa" valen en cualquier momento', async () => {
    const C7 = '9990000107', C8 = '9990000108'; await alta(C7, 'Café Siete'); await llega(C7, 'Oigan, ese no es mi negocio'); assert.equal((await fila(C7)).estado, 'persona');
    await hastaArmando(C8, 'Café Ocho'); await hacer(); await vuelta(); await llega(C8, 'Ya no me interesa'); assert.equal((await fila(C8)).estado, 'no_quiere'); const n = suyos(C8).length; await vuelta(); assert.equal(suyos(C8).length, n);
  });

  await t.test('una pregunta suya no se pierde y no cambia nada de sus publicaciones', async () => {
    const C9 = '9990000109'; await hastaArmando(C9, 'Café Nueve'); await hacer(); await vuelta(); tg.length = 0;
    await llega(C9, '¿Cuánto cuesta?'); assert.equal(ult(C9).texto, PL.TEXTOS.conEquipo); assert.ok(tg.some((x) => /Cuánto cuesta/.test(x.text))); assert.equal((await suMes(C9)).cambios.length, 0); await toca(C9, 'Sí'); assert.equal(ult(C9).texto, '¿Te mando la segunda?');
  });

  await t.test('el ensayo recorre la plática solo, sin mandar nada, y no hace las otras 27', async () => {
    const E = await import('../src/prospectos/anuncio_ensayo.js'), antes = wa.length, tg0 = tg.length, dicho = [];
    lugares['Café Ensayo'] = [{ place_id: 'g-ens', nombre: 'Café Ensayo', direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 90 }];
    const r = await E.ensayar({ plan: { paso: 'p', platicas: [{ cel: '0000000015', giro: 'cafeteria', que: 'x', dice: ['Lo quiero', 'Café Ensayo', { texto: 'Sí', si: /¿Ese es tu negocio\?/ }, 'No tengo', 'No tengo'], platica: { tope: 0.6, solo_primeras: true, respuestas: ['Sí', 'Sí', 'No', 'más corto', 'Sí', 'Sí', 'Sí', 'Esperar las 30'] } }] }, deps: { buscar: async (n) => lugares[n] || [], redes: { candidatas: async () => ({}), ligasWeb: async () => ({}) }, pedir: async () => ({ data: cambio }) }, log: (x) => dicho.push(x) });
    assert.equal(r[0].estado, 'preparando', dicho.join('\n')); await encarga('0000000015'); await hacer(); for (let i = 0; i < 20 && (await fila('0000000015')).estado !== 'ensayado'; i++) { await vuelta(); await hacer(); }
    const f = await fila('0000000015'); assert.equal(f.estado, 'ensayado'); assert.equal(f.platica.muestra.vistas.length, 4, 'tres y una corregida'); assert.equal((await suMes('0000000015')).adelanto.suelto_en, undefined); assert.equal(await M.siguiente().then((x) => x?.negocio_id === f.negocio_id), false);
    assert.equal(wa.length, antes); assert.equal(tg.length, tg0);
  });
});
