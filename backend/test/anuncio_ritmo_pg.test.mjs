// El ritmo nuevo del anuncio con Postgres (31-dic-2026, PRUEBAS_PG_URL): una en cuanto pasa, las demás sin esperar su respuesta, cuántas van, el cambio en todas, tres
// fotos, el recordatorio, lo que se detiene y los celulares de prueba. Las pláticas van completas, de "lo quiero" a los planes. WhatsApp, Telegram, la IA, las
// páginas y los videos son de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('El ritmo nuevo del anuncio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('ritmo'), datos = await fs.mkdtemp(path.join(os.tmpdir(), 'ritmo-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATA_DIR: datos, DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, TELEGRAM_REVISION_TOKEN: 'tg', TELEGRAM_API_URL: 'https://tg.test' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = async (s, p = []) => (await pool.query(s, p)).rows;
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, web text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js'); await edb.migrar(); await (await import('../src/panel/sitios.js')).migrarPanel(); await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const A = await import('../src/prospectos/anuncio.js'), P = await import('../src/prospectos/anuncio_produccion.js'), PL = await import('../src/prospectos/anuncio_platica.js'), I = await import('../src/prospectos/automaticos.js'), R = await import('../src/prospectos/reporte_diario.js'), G = await import('../src/mes/generar.js'), M = await import('../src/mes/index.js'), W = await import('../src/prospectos/whatsapp.js');
  await A.migrarAnuncio(); await (await import('../src/prospectos/telegram_revision.js')).migrar(); await G.migrar(); await (await import('../src/mes/venta.js')).migrarVenta(); await (await import('../src/calendario/index.js')).migrar(); await W.migrarWhatsapp(); await R.ligar(500, R.SEBASTIAN, 'Sebastián');
  await q('ALTER TABLE prospeccion.meses ADD COLUMN IF NOT EXISTS detenido jsonb'); // contrato 2
  const original = globalThis.fetch, tg = []; let tgCae = false;
  globalThis.fetch = async (u, o = {}) => { if (!String(u).startsWith('https://tg.test/')) throw new Error('sin internet en la prueba'); if (tgCae) throw new Error('telegram caído'); tg.push({ metodo: String(u).split('/').at(-1), ...JSON.parse(o.body || '{}') }); return new Response(JSON.stringify({ ok: true, result: { message_id: tg.length } }), { headers: { 'content-type': 'application/json' } }); };
  t.after(async () => { globalThis.fetch = original; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); setTimeout(() => process.exit(), 300).unref(); });
  const ajustes = (x = {}) => q(`INSERT INTO prospeccion.config (clave, valor) VALUES ('anuncio_ajustes',$1) ON CONFLICT (clave) DO UPDATE SET valor=EXCLUDED.valor`, [JSON.stringify({ textos: ['Lo quiero'], avisar_desde: 500, ...x })]);
  await I.cambiar('anuncio', true); await I.cambiar('anuncio_solo', true); await ajustes();

  let k = 0; const escribio = [];
  const mes = { materialDe: async (n) => ({ nombre: n.nombre, giro: 'Cafetería', redes: {}, logo: null, direccion: {}, productos: [], resenas: [], preguntas: [], publicaciones: [], fotos: Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: '', que: 'foto' })) }),
    catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async (ps) => { for (const p of ps) p.pantallas = (await import('../src/mes/pantallas.js')).PANTALLAS_V; }, prendido: async () => false,
    escribir: async (m, { cuantas, alGuardar }) => { escribio.push(cuantas); const l = Array.from({ length: cuantas }, () => { const n = ++k; return { angulo: 'producto', tema: `t${n}`, fuente: { cita: 'x' }, texto: `Texto ${n}${m.cambios?.length ? ' corto' : ''}`, escenas: [0, 1, 2].map((j) => ({ foto: String(((n + j) % 8) + 1), pantalla: `P${n}${j}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí estamos' } }; }); await alGuardar?.(l); return { publicaciones: l }; },
    pieza: async (n, ref) => ({ url: `https://pub.mx/${ref}.mp4`, duracion: 14 }), bajar: async () => {}, oir: async () => 'uno dos tres uno dos tres uno dos tres aquí estamos', mirar: async () => ({ ok: true, motivos: [] }), revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), guardarImagen: async () => 'https://x.mx/portada.jpg', escritos: async () => [] }, log = () => {};
  const paginas = { redes: async () => ({ estado: 'espera_apify' }), pideRegenerar: () => false,
    regenerar: async (id) => { await q(`UPDATE prospeccion.negocios SET token=$2, opciones=$3 WHERE id=$1`, [id, `tok-${id}`, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}` })))]); return (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [id]))[0]; },
    revisar: async () => { const x = { veredicto: 'aprobada', buenas: 6, total: 6, ocultar: [], motivos: [] }; return { inicial: x, final: x, metodo: 'ninguno' }; } };

  const wa = [], lugares = {}, cambio = { que: 'cambio', escribe: true, pide: 'Textos más cortos' }, red = { candidatas: async () => ({}), ligasWeb: async () => ({}) }; let caida = null, c = 0;
  const mandar = async (destino, x, o) => { if (caida) throw new Error(caida); wa.push({ para: destino, texto: typeof x === 'string' ? x : x.texto, video: x.interactivo?.header?.video?.link || null, ids: x.interactivo ? (x.interactivo.action.buttons || []).map((b) => b.reply) : [], de: o?.desde }); return { id: `w${wa.length}` }; };
  const deps = (van, mas = {}) => ({ mandar, segundoPlano: (f) => van.push(f()), buscar: async (n) => lugares[n] || [], pedir: async (o) => { if (o.schema.properties.escribe) return { data: cambio }; throw new Error('sin IA'); }, redes: { ligasWeb: (...x) => red.ligasWeb(...x), candidatas: (...x) => red.candidatas(...x), seguir: async () => { throw new Error('sin internet'); } }, ...mas });
  const llega = async (cel, texto, payload = null, mas = {}, dep = {}) => { const van = []; const r = await A.alLlegar({ de: cel, a: '5219990001111', texto, id: `m${++c}`, nombre: null, payload, ...mas }, deps(van, dep)); await Promise.all(van); return r; };
  const suyos = (cel) => wa.filter((m) => m.para === `52${cel}`), ult = (cel, j = 1) => suyos(cel).at(-j), textos = (cel, re) => suyos(cel).map((m) => m.texto).filter((x) => re.test(x));
  const toca = (cel, titulo) => { const b = suyos(cel).findLast((m) => m.ids.length)?.ids.find((x) => x.title === titulo); assert.ok(b, `no hay "${titulo}" en ${JSON.stringify(ult(cel))}`); return llega(cel, titulo, b.id); };
  const fila = async (cel) => (await q('SELECT * FROM prospeccion.anuncios WHERE cel=$1 ORDER BY id DESC LIMIT 1', [cel]))[0], suMes = async (cel) => (await q('SELECT m.* FROM prospeccion.meses m WHERE negocio_id=$1', [(await fila(cel)).negocio_id]))[0];
  const vuelta = (x = {}) => P.pasadaMuestra({ deps: { mandar, ...paginas }, ...x }), minuto = (x = {}) => P.pasada({ deps: { mandar, ...paginas }, ...x });
  const pregunta = async (cel, nombre) => { lugares[nombre] = [{ place_id: `g-${cel}`, nombre, direccion: 'C. 1, Centro', tipo: 'Cafetería', resenas: 50 }]; await llega(cel, 'Lo quiero'); await llega(cel, nombre); assert.match(ult(cel).texto, /¿Ese es tu negocio\?$/); };
  const armando = async (cel, nombre) => { await pregunta(cel, nombre); await toca(cel, 'Sí'); await toca(cel, 'No tengo'); await toca(cel, 'No tengo'); assert.equal(ult(cel).texto, PL.TEXTOS.armando); };
  /** Sus páginas y la primera, cuando le toca su turno: los que llegaron antes van primero. */
  const hecha = async (cel) => { for (let i = 0; i < 60 && (await fila(cel)).paso !== 'calendario'; i++) await minuto(); assert.equal((await fila(cel)).paso, 'calendario'); for (let i = 0; i < 20 && !(await suMes(cel)).adelanto.listo_en; i++) await M.pasadaAdelanto({ deps: mes }); assert.equal((await suMes(cel)).estado, 'adelanto'); };
  /** Hasta que le llega la primera. */
  const primera = async (cel, nombre) => { await armando(cel, nombre); await hecha(cel); await vuelta(); assert.ok(ult(cel).video, JSON.stringify(ult(cel))); };
  /** Las otras 29, con la vuelta de cada 20 segundos corriendo después de cada video. en: { 10: f } corre f cuando van 10 videos nuevos. */
  const resto = async (cel, en = {}, mas = {}) => { let van = 0, fila1 = Promise.resolve(); return G.preparar((await suMes(cel)).id, { deps: { ...mes, pieza: async (...x) => { const i = ++van; await (fila1 = fila1.then(async () => { if (en[i]) await en[i](); await vuelta(); })); return mes.pieza(...x); }, ...mas }, log }); };
  /** El día siguiente a mediodía de Mérida no importa a qué hora corra la prueba: el envío es de día. */
  // El próximo mediodía de Mérida: si ya pasó el de hoy, los mensajes de la prueba quedarían en su futuro y fallaba por la tarde.
  const mediodia = () => { const l = new Date(Date.now() - 6 * 3600e3); if (l.getUTCHours() >= 12) l.setUTCDate(l.getUTCDate() + 1); l.setUTCHours(12, 0, 0, 0); return new Date(+l + 6 * 3600e3); };
  const final = async (cel) => { const dia = mediodia(); await q('UPDATE prospeccion.anuncios SET ultimo_entrante=$2 WHERE cel=$1', [cel, new Date(+dia - 3 * 3600e3)]); for (let i = 0; i < 3; i++) await minuto({ ahora: dia }); assert.equal((await fila(cel)).estado, 'enviado', JSON.stringify(await fila(cel))); };
  const VAN = /^Ya tienes \d+ de 30/, num = (x) => Number(x.match(/\d+/)[0]);
  /** Nunca más de una pregunta por mensaje, ni un número menor o igual a otro dicho con las mismas palabras. */
  const seriedad = (cel) => { for (const m of suyos(cel)) { assert.ok((m.texto.match(/\?/g) || []).length <= 1, m.texto); assert.doesNotMatch(m.texto, /—|–|undefined|null|NaN/, m.texto); assert.equal(m.de, '5219990001111', 'por el número al que escribió'); } const por = {}; for (const x of textos(cel, VAN)) { const g = x.replace(/\d+ de/, 'N de'); assert.ok(num(x) > (por[g] || 0), `${x} después de ${por[g]}`); assert.equal(num(x) % 3, 0); por[g] = num(x); } };

  await t.test('la plática completa: escribe, confirma, redes, la primera, un cambio a medias, cuántas van, las 30, su página y los planes', async () => {
    const U = '9990000201', busco = []; red.candidatas = async (n, faltan) => { busco.push([n.nombre, faltan.join()]); return { instagram: ['https://www.instagram.com/caferitmo/'] }; };
    await pregunta(U, 'Café Ritmo'); assert.equal(suyos(U)[0].texto, '¡Hola! Te preparamos gratis 30 publicaciones para tus redes y al final te regalamos tu página web. ¿Cómo se llama tu negocio?');
    assert.deepEqual(busco, [['Café Ritmo', 'instagram,facebook']], 'se buscan antes de que confirme'); await toca(U, 'Sí'); assert.equal(busco.length, 1, 'una sola vez'); assert.equal(textos(U, /Estoy buscando/).length, 0);
    assert.match(ult(U).texto, /^¿Es este tu Instagram\?/); await toca(U, 'Sí'); assert.equal(ult(U).texto, PL.TEXTOS.escribe.facebook);
    await llega(U, 'https://www.facebook.com/cafe.ritmo/posts/123'); assert.equal(ult(U).texto, PL.TEXTOS.noEsPagina); await llega(U, 'https://www.facebook.com/share/1AbCdE9/?mibextid=wwXIfr'); assert.equal(ult(U).texto, PL.TEXTOS.armando);
    assert.deepEqual((await fila(U)).redes, { instagram: 'https://www.instagram.com/caferitmo/', facebook: 'https://www.facebook.com/share/1AbCdE9/' }, 'no se pudo resolver: se guarda tal cual y se sigue'); red.candidatas = async () => ({});

    for (let i = 0; i < 3; i++) await minuto(); assert.deepEqual((await suMes(U)).adelanto, { cuantas: 1 }); await M.pasadaAdelanto({ deps: mes }); await vuelta();
    assert.equal(ult(U, 2).texto, PL.TEXTOS.primera); assert.ok(ult(U).video); assert.ok((await suMes(U)).adelanto.suelto_en); const n0 = suyos(U).length;
    // Van 10 y dice qué le cambiaría: mientras lo dice no se le interrumpe, y lo que pide entra en las 30.
    let callado = 0;
    const r = await resto(U, { 10: async () => { assert.ok(textos(U, VAN).length >= 2); await toca(U, 'No'); assert.equal(ult(U).texto, PL.TEXTOS.cambiarias); }, 14: async () => { callado = suyos(U).length; assert.equal(ult(U).texto, PL.TEXTOS.cambiarias, 'no se le interrumpe'); await llega(U, 'más corto'); assert.equal(ult(U).texto, PL.TEXTOS.cambiado); } });
    assert.equal(r.estado, 'listo'); assert.ok(callado > n0); const m = await suMes(U); assert.equal(m.publicaciones.length, 30); assert.ok(m.publicaciones.every((p) => p.estado === 'lista' && p.cambios === 1 && /corto$/.test(p.texto)), 'en las 30, también las que ya estaban');
    const van = textos(U, VAN); assert.deepEqual(van.filter((x) => /con tu cambio/.test(x)).slice(0, 2), ['Ya tienes 3 de 30 con tu cambio, generadas y revisadas', 'Ya tienes 6 de 30 con tu cambio, generadas y revisadas']); assert.equal(van.filter((x) => /con tu cambio/.test(x)).at(-1), 'Ya tienes 27 de 30 con tu cambio, generadas y revisadas');
    const corregida = suyos(U).findIndex((x) => x.texto === PL.TEXTOS.corregida); assert.ok(corregida > 0 && corregida < suyos(U).findIndex((x) => /con tu cambio/.test(x.texto)), 'primero la corregida');
    assert.match(ult(U, 1).texto + suyos(U)[corregida + 1].texto, /¿Te gusta\?/); await toca(U, 'Sí');
    await final(U); assert.match(ult(U).texto, /^Ya están tus 30 publicaciones\. Aquí las ves todas:\nhttps:\/\/\S+/); assert.equal(ult(U).ids[0].title, 'Ver mi página web');
    // Ya le llegaron: su número es el de su negocio, y el botón le manda su página, con lo que cuesta el regalo.
    const n = await W.prospectoPorCelular(U); await A.alBoton(n, { de: U, payload: ult(U).ids[0].id }, { mandar, guardar: async () => {}, avisar: async () => {} });
    assert.match(ult(U).texto, /^Y esta es tu página web\. Elige la que más te guste\. Tu página y tu dominio van de regalo mientras siga tu plan de publicaciones, y ahí mismo ves los planes\.\nhttps:\/\/\S+elegir=1$/); seriedad(U);
  });

  await t.test('el callado: nunca contesta y nada lo espera; le llega todo y un solo recordatorio', async () => {
    const C = '9990000202'; await primera(C, 'Café Callado'); await resto(C); assert.equal((await suMes(C)).estado, 'listo');
    const nums = textos(C, VAN).map(num); assert.deepEqual(nums, [3, 6, 9, 12, 15, 18, 21, 24, 27]); assert.equal(textos(C, /tres fotos/).length, 0, 'todavía no pasan tres minutos'); assert.equal(textos(C, /¿Te gusta/).length, 1); await final(C); seriedad(C);
    await q('UPDATE prospeccion.anuncios SET creado=ultimo_entrante WHERE cel=$1', [C]); // si no, antes de las 3 de la tarde manda la hora en que corre la prueba
    const n1 = suyos(C).length, f = await fila(C), v = P.cuandoRecordar(f.ultimo_entrante); await vuelta({ ahora: new Date(v.desde - 60e3) }); assert.equal(suyos(C).length, n1, 'todavía no');
    // Lo que le llegó se guardó con la hora de la prueba: para la vuelta del día siguiente cuenta como viejo.
    await q(`UPDATE prospeccion.anuncios_mensajes SET creado=$2 WHERE anuncio_id=$1`, [f.id, new Date(v.desde - 8 * 3600e3)]);
    await Promise.all([vuelta({ ahora: new Date(v.desde + 60e3) }), P.recordar({ D: { mandar }, ahora: new Date(v.desde + 60e3) }), P.recordar({ D: { mandar }, ahora: new Date(v.desde + 60e3) })]); await vuelta({ ahora: new Date(v.desde + 120e3) });
    assert.deepEqual(suyos(C).slice(n1).map((m) => m.texto), ['¿Seguimos con tus publicaciones? Son gratis y sin compromiso. Contéstame y continúas donde te quedaste.']); assert.ok((await fila(C)).recordado_en);
    assert.equal((await q(`SELECT count(*)::int AS n FROM prospeccion.wa_mensajes WHERE texto=$1 AND negocio_id=$2`, [A.RECORDATORIO, f.negocio_id]))[0].n, 1, 'queda en su conversación, para quien le conteste');
  });

  await t.test('pasan de 3 a 9 de golpe: un solo aviso, con el más alto; de noche ninguno, y a la mañana el que toque', async () => {
    const S = '9990000203'; await primera(S, 'Café Salto'); const pon = async (cuantas) => { const m = await suMes(S), una = m.publicaciones[0]; await q(`UPDATE prospeccion.meses SET estado='videos', publicaciones=$2 WHERE id=$1`, [m.id, JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ ...una, n: i + 1, dia: i + 1, primera: i === 0, estado: i < cuantas ? 'lista' : 'pendiente', video: i < cuantas ? `v${i}` : null })))]); };
    await pon(3); await vuelta(); await vuelta(); assert.deepEqual(textos(S, VAN).map(num), [3]); await pon(9); await vuelta(); await vuelta(); assert.deepEqual(textos(S, VAN).map(num), [3, 9]); await pon(7); await vuelta(); assert.equal(textos(S, VAN).length, 2, 'nunca uno menor');
    const noche = new Date(+mediodia() + 11 * 3600e3), mañana = new Date(+mediodia() + 21 * 3600e3); await q('UPDATE prospeccion.anuncios SET ultimo_entrante=$2 WHERE cel=$1', [S, new Date(+mediodia() + 3600e3)]);
    await pon(15); await vuelta({ ahora: noche }); assert.equal(textos(S, VAN).length, 2, 'a las 11 de la noche no'); await pon(22); await vuelta({ ahora: mañana }); assert.equal(textos(S, /tres fotos/).length, 1, 'no contestó: se le piden una vez'); await vuelta({ ahora: mañana }); assert.equal(textos(S, /tres fotos/).length, 1); assert.deepEqual(textos(S, VAN).map(num), [3, 9, 21]);
    await pon(25); await vuelta({ ahora: new Date(+mediodia() + 26 * 3600e3) }); assert.equal(textos(S, VAN).length, 3, 'ya pasaron las 24 horas de WhatsApp');
    // Si se cae WhatsApp, ese se pierde: no se le dice después un número viejo.
    await q('UPDATE prospeccion.anuncios SET ultimo_entrante=now() WHERE cel=$1', [S]); caida = '503'; await vuelta(); caida = null; await vuelta(); assert.equal(textos(S, VAN).length, 3); await pon(28); await vuelta(); assert.deepEqual(textos(S, VAN).map(num), [3, 9, 21, 27]);
    // Lo atiende una persona: ya no se le dice nada.
    await pon(6); await A.alIntervenir({ a: S, texto: 'Hola, soy del equipo', ids: ['h9'] }); await q(`UPDATE prospeccion.anuncios SET avance='{}' WHERE cel=$1`, [S]); const n = suyos(S).length; await vuelta(); assert.equal(suyos(S).length, n);
  });

  await t.test('no contesta: se le piden sus tres fotos, y un "no" escrito es de las fotos, no de su publicación', async () => {
    const en4 = () => new Date(Date.now() + 4 * 60e3), pedidas = (cel) => textos(cel, /tres fotos/).length, s = async (cel) => (await fila(cel)).platica.muestra;
    for (const [i, dice] of ['No', 'no gracias', 'ahorita te las mando', 'sí claro', 'no tengo fotos'].entries()) {
      const F = `999000024${i}`; await primera(F, `Café Fotos ${i}`); await vuelta({ ahora: new Date(Date.now() + 60e3) }); assert.equal(pedidas(F), 0); await vuelta({ ahora: en4() }); await vuelta({ ahora: en4() }); assert.equal(pedidas(F), 1);
      await llega(F, dice); assert.equal(ult(F).texto, '¿Te gusta?', dice); assert.equal((await s(F)).vistas[0].gusta, undefined); await llega(F, 'No'); assert.equal(ult(F).texto, PL.TEXTOS.cambiarias, 'ya es de su publicación');
    }
    // Toca el botón: eso sí es de su publicación. Y si WhatsApp falla al pedirlas, se vuelve a intentar.
    const B = '9990000246'; await primera(B, 'Café Botón'); await vuelta({ ahora: en4() }); await toca(B, 'No'); assert.equal(ult(B).texto, PL.TEXTOS.cambiarias);
    const W5 = '9990000247'; await primera(W5, 'Café Reintento'); caida = '503'; await vuelta({ ahora: en4() }); caida = null; assert.equal(pedidas(W5), 0); await vuelta({ ahora: en4() }); assert.equal(pedidas(W5), 1); await vuelta({ ahora: en4() }); assert.equal(pedidas(W5), 1);
  });
  await t.test('manda sus tres fotos: se le piden una vez, cuando contesta que le gusta, y entran en las que faltan sin tocar las hechas', async () => {
    const F = '9990000204', sharp = (await import('sharp')).default, metidas = [], color = {}; await primera(F, 'Café Retrato');
    const ent = '33333333-3333-4333-8333-333333333333'; await edb.crear({ id: ent, usuario_id: 'f', canal: 'x' }); await q('UPDATE prospeccion.negocios SET entrevista_id=$2 WHERE id=$1', [(await fila(F)).negocio_id, ent]);
    const manda = (i, dep = {}) => llega(F, '(mandó una imagen)', null, { imagen: { link: `https://api.ycloud.com/${i}`, pie: '' } }, { bajar: async () => { color[i] ||= await sharp({ create: { width: 900, height: 700, channels: 3, background: { r: 20 * i, g: 90, b: 200 } } }).jpeg().toBuffer(); return color[i]; }, ...dep });
    await toca(F, 'Sí'); assert.equal(ult(F).texto, 'Mándanos tres fotos de lo que más vendes y las usamos en los que siguen'); assert.equal(textos(F, /tres fotos/).length, 1);
    const con = { conFotosNuevas: async (id, urls) => { metidas.push([id, ...urls]); return { ok: true, dias: [7, 12] }; } }; const listas = (n) => (async () => { for (let i = 0; i < 40 && metidas.length < n; i++) await new Promise((ok) => setTimeout(ok, 25)); assert.equal(metidas.length, n); })(); await manda(1, con); await listas(1); assert.equal(metidas[0][0], (await fila(F)).negocio_id); assert.match(metidas[0][1], /\/chat\/archivos\/dueno-/); assert.equal(ult(F).texto, '¡Gracias! Ya guardé tus fotos.');
    await manda(1, con); await listas(1); await manda(2, con); await listas(2); await manda(3, con); await listas(3); assert.equal(textos(F, /Ya guardé tus fotos/).length, 1);
    // Mirarlas tarda: no detiene su plática, y las que llegan mientras van juntas en la tanda que sigue.
    let sigue; const lento = { conFotosNuevas: async (id, urls) => { metidas.push([id, ...urls]); await new Promise((ok) => { sigue = ok; }); return { ok: true, dias: [] }; } }; await manda(6, lento); await manda(7, lento); await manda(8, lento); await listas(4); sigue(); await listas(5); assert.equal(metidas[4].length, 3, 'las dos que llegaron mientras'); sigue();
    // Sin esa función (vive en la otra copia), o si falla: se guardan, y nada se rompe.
    await manda(4, { conFotosNuevas: async () => { throw new Error('no se pudo'); } }); await manda(5); assert.equal((await edb.assetsDe(ent)).length, 8); assert.equal((await fila(F)).estado, 'preparando');
    // Las que llegaron con todo soltado también cuentan como que ya mandó.
    assert.equal(await (await import('../src/prospectos/anuncio_material.js')).yaMandoFotos(await fila(F)), true);
    await llega(F, 'gracias'); await vuelta(); await resto(F); assert.equal(textos(F, /Mándanos tres fotos/).length, 1, 'sin insistir'); seriedad(F);
    // Quien ya mandó fotos no las tiene que mandar otra vez.
    const F2 = '9990000205'; await primera(F2, 'Café Ya Mandó'); await q(`UPDATE prospeccion.anuncios SET fotos='[{"clave":"x","url":"y"}]' WHERE cel=$1`, [F2]); await toca(F2, 'Sí'); assert.equal(ult(F2).texto, PL.TEXTOS.sigo);
  });

  await t.test('el cambio llega con casi todas hechas: entra en las que alcanzan, Sebastián lo sabe, y no se dice que van "con tu cambio"', async () => {
    const T = '9990000206'; await primera(T, 'Café Tarde Ya'); tg.length = 0;
    await resto(T, { 27: async () => { await q(`UPDATE prospeccion.meses SET gasto='{"otros":1.0}' WHERE id=$1`, [(await suMes(T)).id]); } }, {});
    const m = await suMes(T); await q(`UPDATE prospeccion.meses SET gasto='{"otros":1.0}' WHERE id=$1`, [m.id]); await toca(T, 'No'); await llega(T, 'mejor más serio'); assert.equal(ult(T).texto, PL.TEXTOS.cambiadoParte);
    assert.ok(tg.some((x) => /su presupuesto alcanza para ponerlo en 16 de las 30/.test(x.text)), JSON.stringify(tg.map((x) => x.text))); assert.equal((await suMes(T)).publicaciones.filter((p) => p.estado === 'reescribir').length, 16); assert.equal((await fila(T)).platica.muestra.parcial, true);
    await vuelta(); assert.equal(textos(T, /con tu cambio/).length, 0); seriedad(T);
  });

  await t.test('pide el cambio con 28 hechas y otra a medias, y le alcanza: entra en las 30 y ninguna se queda sin él', async () => {
    const T2 = '9990000232'; await primera(T2, 'Café Al Final'); let hechas = 0; cambio.solo_texto = true; cambio.escribe = true;
    const r = await resto(T2, { 29: async () => { hechas = (await suMes(T2)).publicaciones.filter((p) => p.estado === 'lista').length; await toca(T2, 'No'); await llega(T2, 'el texto más corto'); } }, { retocar: async (ps) => ps.map((p) => ({ ...p, texto: 'Corto', mismoVideo: true })) }); delete cambio.solo_texto;
    assert.ok(hechas >= 26, `${hechas}`); const m = await suMes(T2); assert.equal(r.estado, 'listo'); assert.ok(m.publicaciones.every((p) => p.estado === 'lista' && p.cambios === 1), JSON.stringify(m.publicaciones.map((p) => [p.n, p.estado, p.cambios]))); assert.ok(m.publicaciones.filter((p) => p.texto === 'Corto').length >= 26); seriedad(T2);
  });

  await t.test('lo toma una persona antes de que esté la primera: las demás no se quedan esperando', async () => {
    const T3 = '9990000233'; await armando(T3, 'Café Persona'); await A.alIntervenir({ a: T3, texto: 'Hola', ids: ['h33'] }); await hecha(T3); await vuelta(); assert.equal((await suMes(T3)).adelanto.suelto_en, undefined); for (let i = 0; i < 2; i++) await minuto(); assert.ok((await suMes(T3)).adelanto.suelto_en); assert.equal(suyos(T3).filter((x) => x.video).length, 0);
  });

  await t.test('se detiene: Sebastián lo sabe una vez, con la causa y el botón; al negocio solo se le dice, si pregunta, que seguimos', async () => {
    const D = '9990000207'; await primera(D, 'Café Detenido'); tg.length = 0; const m = await suMes(D), en = new Date().toISOString();
    await q(`UPDATE prospeccion.meses SET detenido=$2, estado='videos', publicaciones=$3 WHERE id=$1`, [m.id, JSON.stringify({ causa: 'cara', detalle: 'el título cae sobre la clienta', dias: [4, 5, 6], en }), JSON.stringify([...m.publicaciones, { n: 2, estado: 'apartada', tema: 'El pan', apartada: { causa: 'voz', detalle: 'dice otra cosa', en } }])]);
    const n = suyos(D).length; tgCae = true; await vuelta(); tgCae = false; assert.equal(tg.length, 0); await vuelta(); await vuelta(); await minuto();
    const alto = tg.filter((x) => /se detuvieron sus publicaciones/.test(x.text)); assert.equal(alto.length, 1, 'una vez, aunque Telegram haya fallado la primera'); assert.match(alto[0].text, /Tres seguidas \(4, 5, 6\) fallaron por lo mismo: las letras tapan una cara: el título cae sobre la clienta/); assert.equal(alto[0].reply_markup.inline_keyboard[0][0].text, 'Que sigan');
    const ap = tg.filter((x) => /se apartó una publicación/.test(x.text)); assert.equal(ap.length, 1); assert.match(ap[0].text, /2\. El pan: la voz no dice bien su texto: dice otra cosa/);
    assert.equal(suyos(D).length, n, 'al negocio no se le escribe'); assert.equal((await fila(D)).estado, 'preparando', 'al reanudarla sigue donde iba'); await toca(D, 'Sí'); cambio.que = 'pregunta'; await llega(D, '¿ya están?'); cambio.que = 'cambio'; assert.match(ult(D).texto, /^Seguimos preparando las publicaciones de tu café/); assert.doesNotMatch(ult(D).texto, /hora|error|detuv|fall/i);
    // Lo mismo otra vez, después de reanudarla: es otro aviso.
    await q(`UPDATE prospeccion.meses SET detenido=detenido || '{"en":"2026-12-31T20:00:00Z"}' WHERE id=$1`, [m.id]); await vuelta(); assert.equal(tg.filter((x) => /se detuvieron/.test(x.text)).length, 2); await q(`UPDATE prospeccion.meses SET detenido=NULL WHERE id=$1`, [m.id]);
  });

  await t.test('dos se apartaron: se intentan una vez más y, si no salen, le llegan 28 y se le dicen 28', async () => {
    const X = '9990000208'; await primera(X, 'Café Veintiocho'); await resto(X); tg.length = 0; const aparta = async () => { const m = await suMes(X); for (const i of [4, 9]) Object.assign(m.publicaciones[i], { estado: 'apartada', apartada: { causa: 'foto', detalle: 'dice pastel y se ve café', en: 'x' } }); await q(`UPDATE prospeccion.meses SET estado='listo', publicaciones=$2 WHERE id=$1`, [m.id, JSON.stringify(m.publicaciones)]); };
    await aparta(); await minuto(); let m = await suMes(X); assert.deepEqual(m.publicaciones.filter((p) => p.estado === 'reescribir').map((p) => p.n), [5, 10]); assert.ok(m.publicaciones.every((p) => !p.apartada)); await aparta(); await final(X);
    assert.match(ult(X).texto, /^Ya están 28 de tus 30 publicaciones\. Las que faltan las ve una persona del equipo\. Aquí ves las que ya están:\nhttps/); const av = tg.filter((x) => /quedaron 28 de sus 30/.test(x.text)); assert.equal(av.length, 1); assert.match(av[0].text, /la 5 \(la foto no muestra lo que dice: dice pastel y se ve café\)/);
  });

  await t.test('el recordatorio a media plática: una vez, solo si falta su respuesta, y un "sí" no contesta por él lo de antes', async () => {
    const en = async (cel) => new Date(P.cuandoRecordar((await fila(cel)).ultimo_entrante).desde + 60e3), viejo = (cel) => q(`UPDATE prospeccion.anuncios_mensajes SET creado=creado - interval '5 hours' WHERE anuncio_id=(SELECT max(id) FROM prospeccion.anuncios WHERE cel=$1)`, [cel]), dichos = (cel) => textos(cel, /^¿Seguimos con/).length;
    const N = '9990000210'; await llega(N, 'Lo quiero'); await viejo(N); await vuelta({ ahora: await en(N) }); await vuelta({ ahora: await en(N) }); assert.equal(dichos(N), 1);
    await llega(N, 'ok'); assert.equal(ult(N).texto, '¿Cómo se llama tu negocio?'); assert.equal((await fila(N)).fallos, 0);
    const E = '9990000211'; await pregunta(E, 'Café Elige'); await viejo(E); await vuelta({ ahora: await en(E) }); assert.equal(dichos(E), 1); await llega(E, 'Sí'); assert.equal((await fila(E)).estado, 'elegir', 'no es la respuesta a "¿Ese es tu negocio?"'); assert.match(ult(E).texto, /¿Ese es tu negocio\?$/);
    await llega(E, 'Sí'); assert.equal((await fila(E)).estado, 'preparando'); assert.equal(ult(E).texto, PL.TEXTOS.escribe.instagram); // ahora sí
    await viejo(E); await vuelta({ ahora: await en(E) }); assert.equal(dichos(E), 1, 'uno por negocio');
    // Con la primera enviada y sin contestar: se le repite "¿Te gusta?", y si contesta otra cosa cuenta como siempre.
    const G1 = '9990000212'; await primera(G1, 'Café Gusta'); await viejo(G1); await vuelta({ ahora: await en(G1) }); assert.equal(dichos(G1), 1); await llega(G1, 'sí, seguimos'); assert.equal(ult(G1).texto, '¿Te gusta?'); assert.equal((await fila(G1)).platica.muestra.vistas[0].gusta, undefined); assert.equal(textos(G1, /tres fotos/).length, 1); await toca(G1, 'Sí'); assert.equal(ult(G1).texto, PL.TEXTOS.sigo, 'ya se le habían pedido');
    // Ya contestó y lo que falta es nuestro; dijo que no quiere; lo atiende una persona: nada.
    const calla = async (cel) => { await viejo(cel); await vuelta({ ahora: await en(cel) }); assert.equal(dichos(cel), 0, cel); };
    const O = '9990000213'; await primera(O, 'Café Nuestro'); await toca(O, 'Sí'); await calla(O);
    const B = '9990000214'; await pregunta(B, 'Café Baja'); await llega(B, 'ya no me interesa'); await calla(B); const H = '9990000215'; await pregunta(H, 'Café Humano'); await A.alIntervenir({ a: H, texto: 'Hola', ids: ['h7'] }); await calla(H);
    // "No" al recordatorio es que ya no.
    const Z = '9990000216'; await pregunta(Z, 'Café Zeta'); await viejo(Z); await vuelta({ ahora: await en(Z) }); await llega(Z, 'No, gracias'); assert.equal((await fila(Z)).estado, 'no_quiere'); assert.equal(ult(Z).texto, 'Entendido, no te escribimos más. ¡Gracias!');
    // WhatsApp lo rechazó: queda marcado y no se manda otra vez.
    const Q = '9990000217'; await pregunta(Q, 'Café Rechaza'); await viejo(Q); caida = 'YCloud 400'; await vuelta({ ahora: await en(Q) }); caida = null; await vuelta({ ahora: await en(Q) }); assert.equal(dichos(Q), 0); assert.ok((await fila(Q)).recordado_en);
    // Después de sus 30 sin elegir sí; si ya eligió su página, no.
    for (const [cel, eligio, cuantos] of [['9990000218', null, 1], ['9990000219', new Date().toISOString(), 0]]) { await pregunta(cel, `Café Fin ${cel}`); await toca(cel, 'Sí'); const a = await fila(cel), n = (await q('SELECT * FROM prospeccion.negocios WHERE id=$1', [a.negocio_id]))[0]; await P.yaSalio(a, n, { texto: 'su liga' }); await (await import('../src/prospectos/recorrido.js')).anotar(n, { pedido_en: 'x', eligio_en: eligio }); await viejo(cel); await vuelta({ ahora: await en(cel) }); assert.equal(dichos(cel), cuantos, cel); }
  });

  await t.test('mensajes que llegan mientras corre la vuelta, y reinicios a medias: ni dos veces lo mismo ni dos preguntas a la vez', async () => {
    const V = '9990000220'; await armando(V, 'Café Cruce'); await hecha(V);
    await Promise.all([vuelta(), llega(V, 'hola'), vuelta(), llega(V, '¿ya mero?')]); await vuelta(); assert.equal(suyos(V).filter((x) => x.video).length, 1);
    // Se reinició entre apartarla y mandarla: se manda otra vez, una sola.
    await q(`UPDATE prospeccion.anuncios SET platica=jsonb_set(platica,'{muestra,vistas,0}', (platica->'muestra'->'vistas'->0) - 'salio') WHERE cel=$1`, [V]); await vuelta(); await vuelta(); assert.equal(suyos(V).filter((x) => x.video).length, 2); assert.equal((await fila(V)).platica.muestra.vistas.length, 1);
    // Dos toques seguidos de "Sí": una sola respuesta.
    const si = suyos(V).findLast((m) => m.ids.length).ids[0].id, n = suyos(V).length; await Promise.all([llega(V, 'Sí', si), llega(V, 'Sí', si)]); assert.equal(suyos(V).length, n + 1); seriedad(V);
  });

  await t.test('sus redes al mismo tiempo: si no ha terminado se le dice y se espera; si falla o no es ese, no se rompe nada; el gasto, una vez', async () => {
    const { anotarPago } = await import('../src/medidor.js'), R1 = '9990000221'; let suelta, veces = 0; red.candidatas = async () => { veces++; await new Promise((ok) => { suelta = ok; }); anotarPago(0.02); return { facebook: ['https://www.facebook.com/lento'] }; };
    await pregunta(R1, 'Café Lento'); const va = toca(R1, 'Sí'); await new Promise((ok) => setTimeout(ok, 150)); assert.equal(ult(R1).texto, PL.TEXTOS.buscando); suelta(); await va; assert.equal(veces, 1); assert.equal(ult(R1).texto, PL.TEXTOS.escribe.instagram); await new Promise((ok) => setTimeout(ok, 100)); assert.equal((await fila(R1)).gasto.otros, 0.02);
    const R2 = '9990000222'; red.candidatas = async () => { anotarPago(0.03); throw new Error('se cayó'); }; await pregunta(R2, 'Café Cae'); await new Promise((ok) => setTimeout(ok, 50)); red.candidatas = async () => ({}); await toca(R2, 'Sí'); assert.equal((await fila(R2)).estado, 'preparando'); assert.equal(ult(R2).texto, PL.TEXTOS.escribe.instagram); assert.equal((await fila(R2)).gasto.otros, 0.03);
    // No es ese: lo que se encontró se tira, y del siguiente se busca lo suyo.
    const R3 = '9990000223', vio = []; red.candidatas = async (n) => { vio.push(n.nombre); return { instagram: [`https://www.instagram.com/${n.nombre === 'Café Primero' ? 'primero' : 'segundo'}/`] }; }; await pregunta(R3, 'Café Primero'); await toca(R3, 'No'); lugares['Café Segundo'] = [{ place_id: 'g-seg', nombre: 'Café Segundo', direccion: 'C. 2, Centro', tipo: 'Cafetería', resenas: 5 }]; await llega(R3, 'Café Segundo'); await toca(R3, 'Sí'); assert.match(ult(R3).texto, /instagram\.com\/segundo\/$/); assert.deepEqual(vio, ['Café Primero', 'Café Segundo']);
    red.candidatas = async () => ({});
  });

  await t.test('la leyó: por el aviso de WhatsApp, o porque contestó', async () => {
    const L = '9990000224'; await primera(L, 'Café Leído'); const v = async () => (await fila(L)).platica.muestra.vistas[0], x = (await v()).externo; assert.equal((await v()).leido, undefined);
    assert.equal((await q('SELECT n.anuncio_wa FROM prospeccion.negocios n JOIN prospeccion.anuncios a ON a.negocio_id=n.id WHERE a.cel=$1', [L]))[0]?.anuncio_wa, '5219990001111');
    assert.equal(await PL.alLeer({ ids: ['otro'], estado: 'read' }), null); assert.equal(await PL.alLeer({ ids: [x], estado: 'delivered' }), null);
    assert.deepEqual(await PL.alLeer(PL.leerEstado({ type: 'whatsapp.message.updated', whatsappMessage: { id: x, wamid: 'z', status: 'read', readTime: '2026-12-31T18:00:00Z' } })), { id: (await fila(L)).id, n: 1 }); assert.equal((await v()).leido, '2026-12-31T18:00:00.000Z');
    const L2 = '9990000225'; await primera(L2, 'Café Toca'); await toca(L2, 'Sí'); assert.ok((await fila(L2)).platica.muestra.vistas[0].leido);
  });

  await t.test('se atienden todos: al pasar de los que se dijo, un aviso con cuántos van y lo gastado, y otro cada tantos más', async () => {
    const hoy = (await q(`SELECT count(*)::int AS n FROM prospeccion.anuncios WHERE NOT ensayo`))[0].n; await ajustes({ avisar_desde: hoy - 1 }); tg.length = 0; const ahora = new Date(); await q('UPDATE prospeccion.anuncios SET creado=$1 WHERE NOT ensayo', [new Date(+ahora - 1000)]);
    await P.decirMuchos(ahora); await P.decirMuchos(ahora); const dijo = () => tg.filter((x) => /hoy van/.test(x.text)); assert.equal(dijo().length, 1); assert.match(dijo()[0].text, new RegExp(`hoy van ${hoy} negocios que escribieron y llevan gastados \\d+\\.\\d\\d dólares`));
    await ajustes({ avisar_desde: 1 }); await P.decirMuchos(ahora); assert.equal(dijo().length, 2); await P.decirMuchos(new Date(+ahora + 48 * 3600e3)); assert.equal(dijo().length, 2, 'otro día empieza de cero');
    await ajustes(); await armando('9990000226', 'Café Uno Más'); await hecha('9990000226'); assert.ok((await fila('9990000226')).empezo_en, 'se empieza aunque hoy ya vayan muchos');
  });

  await t.test('con un solo celular y el interruptor apagado: corre completo para ese número y para ningún otro', async () => {
    await I.cambiar('anuncio', false); const S = '9990000230', otro = '9990000231'; const n = wa.length; assert.equal(await llega(S, 'Lo quiero'), null); assert.equal(await llega(otro, 'Lo quiero'), null); assert.equal(wa.length, n, 'sin lista, nadie');
    await ajustes({ pruebas: [S, 'x', '+52 1'] }); assert.deepEqual((await A.ajustes()).pruebas, [S]); assert.equal(await llega(otro, 'Lo quiero'), null); assert.equal(await llega(S, 'Hola, ¿tienen lonas?'), null, 'tampoco se le contesta a cualquier cosa');
    for (const x of [otro.slice(1), `1${otro}`, '', null]) assert.equal(await A.leToca(x), false);
    await primera(S, 'Café Prueba'); await resto(S); assert.ok(textos(S, VAN).length >= 5); await final(S); const quien = await W.prospectoPorCelular(S); assert.ok(quien);
    // Empieza otra vez con otro negocio, aunque su número ya sea el del anterior. A otro que ya es de un negocio le sigue contestando el embudo de siempre.
    const entra = async (cel, texto) => { const van = [], r = await W.entrante({ whatsappInboundMessage: { id: `y${++c}`, wamid: `z${c}`, from: `+521${cel}`, to: '+5219990001111', type: 'text', text: { body: texto } } }, { ...deps(van), atender: async () => ({ respuestas: [] }), avisar: async () => {}, clasificar: async () => ({ tema: 'pagina' }) }); await Promise.all(van); return r; };
    assert.deepEqual(await entra(S, 'Lo quiero'), { atiende: true, anuncio: true }); assert.equal((await fila(S)).estado, 'nombre'); assert.equal(ult(S).texto, A.textosDe('cafeteria').nombre); await llega(S, 'Café Prueba Dos'); assert.match(ult(S).texto, /^No encontré/); assert.equal((await fila(S)).estado, 'nombre');
    const C = '9990000202', antes = (await q('SELECT count(*)::int AS n FROM prospeccion.anuncios WHERE cel=$1', [C]))[0].n; assert.deepEqual(await entra(C, 'Lo quiero'), { atiende: true }); assert.equal((await q('SELECT count(*)::int AS n FROM prospeccion.anuncios WHERE cel=$1', [C]))[0].n, antes);
    // Los demás a media plática no se mueven con el interruptor apagado.
    const w = wa.length; await q(`UPDATE prospeccion.anuncios SET estado='no_quiere' WHERE cel=$1`, [S]); await vuelta(); await minuto(); assert.equal(wa.length, w); await ajustes(); assert.equal(await A.leToca(S), false);
  });
});
