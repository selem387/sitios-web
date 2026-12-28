// Promociones confirmadas de punta a punta con Postgres (PRUEBAS_PG_URL): lo guardado de su Facebook → la página donde se confirma → el mes →
// el calendario → publicar. La IA, los videos y el publicador están simulados, y cualquier salida a internet hace fallar la prueba.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';
import { anunciosDe, candidatas } from '../src/mes/ofertas.js';
import { Hono } from 'hono';

const PG = process.env.PRUEBAS_PG_URL;
const CAFE = '¿Vamos por un cafecito? 👀☕ Café + pan por $80 *Promoción válida martes, miércoles y jueves de 7:30 AM a 3:00 PM. 📍 Te esperamos en Montejo';
const CROI = 'Tu break perfecto está aquí 😎 Croissandwich + Americano De lunes a viernes | 12 PM – 5 PM ✨Todo por solo $115 ✨';
const AYER = 'Solo hoy, frappés 2x1 en barra. Te esperamos';
test('Promociones confirmadas', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('ofertas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  const salidas = []; globalThis.fetch = async (u) => { salidas.push(String(u)); throw new Error(`salió a ${u}`); };
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  const N = await import('../src/prospectos/negocios.js'); await N.migrarNegocios();
  await q('ALTER TABLE prospeccion.negocios ADD COLUMN IF NOT EXISTS redes_estado text, ADD COLUMN IF NOT EXISTS entrevista_id uuid');
  const C = await import('../src/calendario/index.js'), G = await import('../src/mes/generar.js'), I = await import('../src/mes/index.js'), O = await import('../src/mes/ofertas_confirmar.js'), P = await import('../src/mes/publicar.js'), A = await import('../src/prospectos/automaticos.js');
  const { materialDe } = await import('../src/mes/material.js'), { escribir, textoMaterial } = await import('../src/mes/guion.js'), pdb = await import('../src/prospectos/db.js'), edb = await import('../src/entrevista/db.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  const redes = JSON.stringify({ facebook: { url: 'https://facebook.com/luna', ultimas: [CAFE, CROI, AYER, 'Hay tardes que piden café y una silla cómoda junto a la ventana.'].map((texto) => ({ texto })) } });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token, celular, redes, redes_estado) VALUES ('p1','aaaa11','cafeteria','z','Café Luna','tok1','9991234567',$1,'listo'), ('p2','bbbb11','cafeteria','z','Café Sol','tok2',NULL,$1,'listo')`, [redes]);
  const negocio = (f) => pdb.porFolio(f), filaDe = async (f) => (await q('SELECT m.* FROM prospeccion.meses m JOIN prospeccion.negocios n ON n.id=m.negocio_id WHERE n.folio=$1 ORDER BY m.mes DESC LIMIT 1', [f])).rows[0];

  let cuenta = { id: 1, email: 'equipo@x.mx', operador: true, admin: true }, sitio = true;
  const app = new Hono();
  N.registrarNegocios(app, async (c) => (cuenta ? { cuenta } : { res: c.text('no', 403) }), { mismoSitio: () => sitio });
  C.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira: async () => ({ equipo: Boolean(cuenta), operador: Boolean(cuenta) }), mismoSitio: () => sitio });
  const ver = async (u) => { const r = await app.request(u); return { s: r.status, h: await r.text(), r }; };
  const mandar = async (u, d) => { const r = await app.request(u, { method: 'POST', body: new URLSearchParams(d) }); return { s: r.status, a: r.headers.get('location'), h: await r.text() }; };
  const EQ = '/negocios/aaaa11/promociones', claveEn = (h, texto) => h.split('<li id="o-').slice(1).find((x) => x.includes(texto))?.match(/name="clave" value="([^"]+)"/)?.[1];

  // La que escribe las de una promoción pasa por la revisión de verdad; las demás solo anotan lo que vieron.
  const vistos = [], pedidas = [], PAL = ['Pausa', 'Antojo', 'Respiro', 'Recreo', 'Descanso', 'Plan', 'Gusto', 'Ratito', 'Alto', 'Media']; let k = 0;
  const una = (o) => { const p = /por \$?(\d+)/.exec(o)?.[1], n = ++k;
    return { angulo: 'promocion', tema: `promoción ${n}`, fuente: { cita: /\S+ \+ \S+/.exec(o)[0] }, escenas: [{ foto: '1', pantalla: `Va *$${p}* ${PAL[n % 10]}`, voz: `El plan sale en ${p} pesos.` }, { foto: '2', pantalla: 'Entre *semana*', voz: 'De martes a jueves, hasta las 3 de la tarde.' }], cta: { titulo: 'Tu café te espera', accion: 'Ven por el tuyo', voz: 'Ven entre semana.' },
      texto: `${PAL[n % 10]} con nombre y apellido.\n\nCafé + pan por $${p}, de martes a jueves, de 7:30 a. m. a 3:00 p. m.\n\n¿Con quién vienes?\n#Mérida #Café` }; };
  const pedir = async (o) => { if (/Revisas publicaciones/.test(o.system)) return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] } }; const of = /confirmó el negocio: (.*)/.exec(o.contenido)[1]; pedidas.push(o.contenido); return { data: { publicaciones: [una(of)] } }; };
  const fotos = Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, que: `mesa de madera ${'abcdefgh'[i]}`, nombre: '' })), piezas = [];
  const deps = {
    materialDe: async (n) => ({ ...(await materialDe(n)), fotos: [...fotos] }), catalogar: async (m) => m.fotos, ...APRUEBA, colores: async () => ['#1b2452', '#ffcc33'], acomodar: async () => {},
    escribir: async (m, o) => { if (o.angulos) return escribir(m, { ...o, pedir }); vistos.push({ ofertas: m.ofertas, texto: textoMaterial(m) });
      return { publicaciones: Array.from({ length: o.cuantas }, (_, i) => { const j = o.previas.length + i; return { angulo: ['producto', 'antojo', 'producto', 'pregunta'][j % 4], tema: `t${j}`, fuente: { cita: 'x' }, texto: `Texto normal ${++k}`, escenas: [0, 1, 2].map((x) => ({ foto: String(((j + x) % 8) + 1), pantalla: `P${j}${x}`, voz: 'uno dos tres' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Escríbenos ya.' } }; }) }; },
    pieza: async (n, ref) => { piezas.push(ref); return { url: `https://pub.mx/media/${ref}.mp4`, duracion: 14 }; }, bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/tmp/a.jpg', '/tmp/b.jpg'], duracion: 14.2 }), mirar: async () => ({ ok: true, motivos: [] }), guardarImagen: async () => 'https://x.mx/portada.jpg',
  };
  const correr = async () => { for (let i = 0; i < 4; i++) { const r = await I.pasada({ deps }); if (r.nada) return; assert.ok(!r.error, r.error); } };
  const publicadas = async (f) => (await C.leer((await filaDe(f)).calendario)).publicaciones;

  await t.test('apagado: no hay página, no hay aviso y el mes se escribe como siempre', async () => {
    assert.equal((await ver(EQ)).s, 404); assert.equal((await mandar(EQ, { clave: 'nueva', estado: 'vigente', texto: '2x1 en café' })).s, 404); assert.equal((await ver('/calendario/promociones/AAAAAAAAAAAAAAAAAAAAAA')).s, 404);
    await G.encargar(1, { mes: '2027-01', flotante: true }); await correr();
    const f = await filaDe('aaaa11'); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); assert.ok(f.publicaciones.every((p) => !p.oferta));
    assert.equal(vistos[0].ofertas, undefined); assert.match(vistos[0].texto, /\$80/, 'el material no cambia'); assert.equal(pedidas.length, 0);
    assert.doesNotMatch((await ver(`/calendario/${f.calendario}`)).h, /por confirmar|\/promociones/);
  });
  const deAntes = await publicadas('aaaa11'), pilaAntes = piezas.length;

  await t.test('se enciende solo una vez, y nunca la pregunta al dueño; si se apaga a mano, se queda apagado', async () => {
    let r = await A.encenderOfertasUnaVez(); assert.equal(r.ofertas, true); assert.equal(r.ofertas_dueno, false); assert.equal(Object.values(r).filter(Boolean).length, 1);
    await A.cambiar('ofertas', false); r = await A.encenderOfertasUnaVez(); assert.equal(r.ofertas, false);
  });

  await t.test('encendido: el equipo ve lo que anuncia, avisado en el calendario, y encenderlo no cambia ninguna publicación', async () => {
    await A.cambiar('ofertas', true);
    const { s, h } = await ver(EQ); assert.equal(s, 200);
    assert.match(h, /Por confirmar \(2\)/); assert.match(h, /Café \+ pan por \$80/); assert.match(h, /\$115/); assert.match(h, /Parecen de otra fecha \(1\)/); assert.doesNotMatch(h, /Preguntarle al dueño/);
    assert.match((await ver(`/calendario/${(await filaDe('aaaa11')).calendario}`)).h, /Tiene 2 promociones o precios por confirmar/);
    await correr(); assert.deepEqual(await publicadas('aaaa11'), deAntes); assert.equal(piezas.length, pilaAntes);
    const guarda = cuenta; cuenta = null; assert.equal((await ver(EQ)).s, 403); assert.doesNotMatch((await ver(`/calendario/${(await filaDe('aaaa11')).calendario}`)).h, /\/promociones/, 'el negocio no lo ve'); cuenta = guarda;
  });

  await t.test('sin confirmar no sale: quien escribe no se entera de que existe', async () => {
    await G.encargar(2, { mes: '2027-01', flotante: true }); vistos.length = 0; await correr();
    assert.equal(vistos.length, 1); assert.deepEqual(vistos[0].ofertas, []); assert.doesNotMatch(vistos[0].texto, /80|115|2x1|Croissandwich|promoci/i); assert.match(vistos[0].texto, /silla cómoda/); assert.equal(pedidas.length, 0);
    await q('DELETE FROM prospeccion.meses WHERE negocio_id=2');
  });

  await t.test('confirmar: rechaza lo que no se puede decir, guarda lo demás y no hace nada más por su cuenta', async () => {
    const { h } = await ver(EQ), clave = claveEn(h, 'Café + pan por $80');
    sitio = false; assert.equal((await mandar(EQ, { clave, estado: 'vigente', texto: 'x' })).s, 403); sitio = true;
    const mal = await mandar(EQ, { clave, estado: 'vigente', texto: 'Café + pan por $80, pide al 999 123 4567' }); assert.equal(mal.s, 400); assert.match(mal.h, /teléfono/); assert.match(mal.h, /999 123 4567/, 'no pierde lo que escribió');
    assert.equal((await mandar(EQ, { clave, estado: 'vigente', texto: 'Café + pan por $80', hasta: '2020-01-01' })).s, 400);
    assert.equal((await mandar(EQ, { clave: 'inventada', estado: 'vigente', texto: 'Café + pan por $80' })).s, 400); assert.equal((await O.respuestas(1)).length, 0);
    const bien = await mandar(EQ, { clave, estado: 'vigente', texto: 'Café + pan por $80, martes, miércoles y jueves de 7:30 AM a 3:00 PM.' }); assert.equal(bien.s, 303);
    const [o] = await O.respuestas(1); assert.deepEqual([o.estado, o.respondio, o.por, o.tipo], ['vigente', 'equipo', 'equipo@x.mx', 'promocion']);
    const d = await ver(bien.a); assert.match(d.h, /quedó confirmada/); assert.match(d.h, /Vigentes \(1\)/); assert.match(d.h, /Todavía no tiene publicación/); assert.match(d.h, /Hacer su publicación/);
    await correr(); assert.deepEqual(await publicadas('aaaa11'), deAntes, 'confirmar no toca el calendario');
  });

  let dia;
  await t.test('"Hacer su publicación" cambia una sola, que nadie ha aprobado; mientras se hace se ve la de antes', async () => {
    const cal = (await filaDe('aaaa11')).calendario, [o] = await O.respuestas(1);
    for (const d of [1, 3, 5]) await C.decidir(cal, { dia: d, que: 'aprobar' });
    assert.equal((await mandar(EQ, { id: String(o.id), estado: 'hacer' })).s, 303); assert.deepEqual(await publicadas('aaaa11'), deAntes);
    assert.match((await mandar(EQ, { id: String(o.id), estado: 'hacer' })).h, /ya tiene su publicación/);
    const n = piezas.length; await correr(); assert.equal(piezas.length, n + 1, 'un solo video');
    const p = await publicadas('aaaa11'), van = p.filter((x, i) => JSON.stringify(x) !== JSON.stringify(deAntes[i]));
    assert.equal(p.length, 30); assert.equal(van.length, 1); dia = van[0].dia; assert.ok(![1, 3, 5].includes(dia)); assert.match(van[0].texto, /\$80, de martes a jueves, de 7:30 a\. m\. a 3:00 p\. m\./);
    assert.equal(pedidas.length, 1); assert.doesNotMatch(pedidas[0], /115|Croissandwich/);
    assert.match((await ver(EQ)).h, new RegExp(`Sale en la publicación ${dia}\\.`));
  });

  await t.test('un mes nuevo trae dos de cada promoción confirmada y ninguna otra; si se corta a medias no se repiten', async () => {
    const h = (await ver('/negocios/bbbb11/promociones')).h;
    await mandar('/negocios/bbbb11/promociones', { clave: claveEn(h, 'Café + pan por $80'), estado: 'vigente', texto: 'Café + pan por $80, martes, miércoles y jueves de 7:30 AM a 3:00 PM.' });
    await mandar('/negocios/bbbb11/promociones', { clave: claveEn(h, '$115'), estado: 'no' });
    const { id } = await G.encargar(2, { mes: '2027-01', flotante: true }), antes = pedidas.length; vistos.length = 0;
    await assert.rejects(() => G.preparar(id, { deps: { ...deps, escribir: async (m, o) => { if (o.angulos) return deps.escribir(m, o); throw new Error('se reinició'); } }, solo: 'guiones' }), /se reinició/);
    assert.equal((await filaDe('bbbb11')).publicaciones.length, 2); await q(`UPDATE prospeccion.meses SET latido=now() - interval '11 minutes' WHERE id=$1`, [id]); await correr();
    const f = await filaDe('bbbb11'), con = f.publicaciones.filter((p) => p.oferta); assert.equal(f.estado, 'listo'); assert.equal(f.publicaciones.length, 30); assert.equal(con.length, 2); assert.equal(pedidas.length - antes, 2);
    const p = await publicadas('bbbb11'); assert.equal(p.filter((x) => /\$80/.test(x.texto)).length, 2); assert.ok(p.every((x) => !/115|2x1/.test(JSON.stringify(x)))); assert.deepEqual(vistos.at(-1).ofertas, []); assert.doesNotMatch(vistos.at(-1).texto, /\$80|\$115/);
    assert.ok(Math.abs(con[0].dia - con[1].dia) > 1, 'no van en días seguidos');
  });

  await t.test('por teléfono: enseña el número del local, qué preguntar, y guarda qué dijeron, quién lo anotó y cuándo', async () => {
    await q(`UPDATE prospeccion.negocios SET telefono='+52 999 123 4567', maps_url='https://maps.google.com/?cid=1' WHERE id=2`);
    const E2 = '/negocios/bbbb11/promociones'; let h = (await ver(E2)).h;
    assert.match(h, /href="tel:\+529991234567">999 123 4567</); assert.match(h, /También|también aparece en Café Luna/, 'el otro negocio tiene el mismo'); assert.match(h, /maps\.google\.com/); assert.match(h, /Qué decir/); assert.doesNotMatch(h, /Todavía no llames/); assert.match(h, /La liga no les llega sola/); assert.match(h, /Una consulta: ¿/);
    await q(`UPDATE prospeccion.negocios SET telefono='9997654321' WHERE id=2`); h = (await ver(E2)).h; assert.match(h, /999 765 4321/); assert.doesNotMatch(h, /comprueba que hablas/);
    await q(`UPDATE prospeccion.negocios SET telefono=NULL, celular='9990000001' WHERE id=2`); assert.match((await ver(E2)).h, /no viene de su ficha de Google/);
    await q(`UPDATE prospeccion.negocios SET celular=NULL WHERE id=2`); h = (await ver(E2)).h; assert.match(h, /No tenemos su teléfono/); assert.doesNotMatch(h, /href="tel:/);
    h = (await ver(EQ)).h; assert.match(h, /no viene de su ficha de Google/); assert.match(h, /Pregunta:<\/b> ¿Todavía tienen esto\?: Croissandwich \+ Americano/);
    // La de una imagen que solo está descrita: no se confirma con la descripción, ni se guarda si ya no está.
    const mi = { anuncios: anunciosDe([{ url: 'https://x.mx/f.jpg', nota: "Promoción en su facebook: Flyer con oferta '2x1'; no sirve para página web" }]) }, img = candidatas(mi)[0], n2 = await negocio('bbbb11');
    assert.equal((await O.contestar(n2, { clave: img.clave, estado: 'vigente' }, { m: mi })).ok, false); assert.equal((await O.contestar(n2, { clave: img.clave, estado: 'vigente', texto: '' }, { m: mi })).ok, false);
    const ya = await O.contestar(n2, { clave: img.clave, estado: 'no', texto: '' }, { m: mi }); assert.ok(ya.ok); assert.doesNotMatch(ya.oferta.texto, /página web/); assert.equal((await O.situacion(n2, { m: mi })).no.find((x) => x.clave === img.clave).descrita, true);
    assert.equal((await O.contestar(n2, { id: ya.oferta.id, estado: 'vigente', texto: '2x1 en hamburguesas.' }, { m: mi })).oferta.texto, '2x1 en hamburguesas.'); await q('DELETE FROM prospeccion.ofertas WHERE id=$1', [ya.oferta.id]);
    // Una que solo le dijeron por teléfono: no toca lo ya hecho y no hay que buscarla en su Facebook.
    const antes = await publicadas('bbbb11'), r = await mandar(E2, { clave: 'nueva', estado: 'vigente', texto: '2x1 en frappés los martes.', nota: 'Contestó la caja: todos los martes, <b>solo</b> en barra' }); assert.equal(r.s, 303);
    const o = (await O.respuestas(2)).find((x) => /frappés/.test(x.texto)); assert.equal(o.por, 'equipo@x.mx'); assert.match(o.nota, /Contestó la caja/); assert.ok(o.respondida_en);
    h = (await ver(E2)).h; assert.match(h, /La confirmó el equipo \(equipo@x\.mx\) el \d+ de /); assert.match(h, /Les dijeron: Contestó la caja: todos los martes, &lt;b&gt;solo/); assert.deepEqual(await publicadas('bbbb11'), antes);
    const m = await deps.materialDe(await negocio('bbbb11')), of = await O.ponerOfertas(m, { id: 2 }); assert.ok(of.some((x) => /frappés/.test(x.texto))); assert.doesNotMatch(textoMaterial({ ...m, ofertas: of }), /Contestó la caja/, 'lo anotado no llega a quien escribe');
    assert.match((await ver('/negocios')).h, /"promos":true/);
  });

  await t.test('el guion lleva las promociones de ese negocio y el nombre de quien entró; al encender el envío pide que escriban "ver"', async () => {
    let h = (await ver('/negocios/aaaa11/promociones')).h; assert.match(h, /Una consulta: ¿todavía tienen esto\?: Croissandwich \+ Americano[^<]*\$115/); assert.match(h, /Soy \(tu nombre\), de Intiviso/); assert.doesNotMatch(h, /Todavía no llames/); assert.match(h, /La liga no les llega sola/); assert.match(h, /Abre la publicación para ver de cuándo es|No tenemos de cuándo es/);
    cuenta = { ...cuenta, nombre: 'Yesica Moreno' }; assert.match(h, /mándales un &quot;hola&quot;|mándales un "hola"/); await A.cambiar('ver_carrusel', true); h = (await ver('/negocios/aaaa11/promociones')).h; assert.match(h, /Soy Yesica, de Intiviso/); assert.doesNotMatch(h, /La liga no les llega sola/); assert.match(h, /Todavía no llames: falta aprobar sus páginas\./); assert.match(h, /la palabra &quot;ver&quot; por WhatsApp al 55 3575 3914/); await A.cambiar('ver_carrusel', false); delete cuenta.nombre;
  });

  await t.test('el ensayo con la IA lee anuncios reales sin confirmarlos ni guardar nada, y corre una sola vez', async () => {
    const X = await import('../src/mes/ofertas_ensayo.js'), dichos = [], antes = [(await O.respuestas(1)).length, JSON.stringify(await publicadas('aaaa11'))];
    const ensayo = { clave: 'prueba_x', casos: [{ folio: 'aaaa11', trae: /\$80/, texto: 'Café + pan por $80, martes, miércoles y jueves de 7:30 AM a 3:00 PM.' }, { folio: 'aaaa11', trae: /no existe/ }], normales: 2 };
    const r = await X.ensayar({ ensayo, deps: { materialDe: deps.materialDe, catalogar: deps.catalogar, escribir: deps.escribir }, log: (x) => dichos.push(x) });
    assert.deepEqual(r, { salieron: 1, de: 1, sinPrecio: true }); assert.ok(dichos.some((x) => /no encontré/.test(x))); assert.equal(await X.ensayar({ ensayo }), null);
    assert.deepEqual([(await O.respuestas(1)).length, JSON.stringify(await publicadas('aaaa11'))], antes);
  });

  await t.test('si cambia el precio se escribe otra vez; si ya terminó, esa publicación sale sin promoción', async () => {
    const [o] = await O.respuestas(1);
    await mandar(EQ, { id: String(o.id), estado: 'vigente', texto: 'Café + pan por $90, martes, miércoles y jueves de 7:30 AM a 3:00 PM.' }); await correr();
    let p = (await publicadas('aaaa11')).find((x) => x.dia === dia); assert.match(p.texto, /\$90/); assert.doesNotMatch(p.texto, /\$80/);
    await C.decidir((await filaDe('aaaa11')).calendario, { dia, que: 'aprobar' });
    await mandar(EQ, { id: String(o.id), estado: 'no' }); assert.equal((await C.leer((await filaDe('aaaa11')).calendario)).decisiones[dia]?.estado, undefined, 'su aprobación era de la otra'); await correr();
    p = await publicadas('aaaa11'); assert.equal(p.length, 30); assert.match(p.find((x) => x.dia === dia).texto, /^Texto normal/); assert.ok(p.every((x) => !/\$/.test(x.texto)));
    assert.match((await ver(EQ)).h, /Ya no están \(1\)/);
  });

  await t.test('al publicar se comprueba otra vez: una promoción vencida no sale, aunque el dueño la haya aprobado', async () => {
    const f = await filaDe('bbbb11'), con = f.publicaciones.filter((p) => p.oferta).map((p) => p.dia).sort((a, b) => a - b), normal = f.publicaciones.find((p) => !p.oferta && p.dia > con[0]).dia;
    await edb.q(`UPDATE calendarios SET inicio='2027-01-01' WHERE token=$1`, [f.calendario]); for (const d of [con[0], normal]) await C.decidir(f.calendario, { dia: d, que: 'aprobar' });
    await q(`UPDATE prospeccion.ofertas SET hasta='2026-12-01' WHERE negocio_id=2 AND estado='vigente'`);
    const salio = [], pide = async (u, d) => { if (/listar/.test(u)) return { conexiones: [{ id: 1, estado: 'activa', red: 'facebook' }] }; salio.push(d.texto); return { publicaciones: [{ id: 9 }] }; };
    const cuando = new Date(Date.UTC(2027, 0, con[0], 18)), r = await P.publicarUna({ ...(await negocio('bbbb11')), publicador_cliente_id: 'x' }, { ahora: cuando, pedir: pide, avisar: async () => {} });
    const d = (await C.leer(f.calendario)).decisiones; assert.equal(d[con[0]].estado, 'no'); assert.match(d[con[0]].nota, /ya no está confirmada/); assert.equal(d[con[0]].publicada_en, undefined);
    assert.ok(salio.every((x) => !/\$80/.test(x))); assert.ok(r.nada || r.dia === normal);
    assert.match((await ver('/negocios/bbbb11/promociones')).h, /Se confirmaron hace tiempo o ya terminaron/);
  });

  await t.test('el dueño: con su propio interruptor, su liga y sus palabras; el servidor no le manda nada', async () => {
    assert.equal((await mandar(EQ, { estado: 'dueno' })).s, 409, 'apagado para el dueño');
    const n = await negocio('aaaa11'), tk = await O.tokenDe(n), L = `/calendario/promociones/${tk}`; assert.equal((await ver(L)).s, 404); await A.cambiar('ofertas_dueno', true);
    assert.match((await ver(EQ)).h, /Preguntarle al dueño por WhatsApp/);
    const r = await mandar(EQ, { estado: 'dueno' }); assert.equal(r.s, 303); assert.match(r.a, /^https:\/\/wa\.me\/52\d*9991234567\?text=/); assert.ok(decodeURIComponent(r.a).includes(tk)); assert.equal(await O.tokenDe(n), tk, 'la liga no cambia');
    cuenta = null; const v = await ver(L); assert.equal(v.s, 200); assert.match(v.h, /¿Cuáles de tus promociones siguen vigentes\?/); assert.match(v.h, /\$115/); assert.doesNotMatch(v.h, /equipo@x\.mx|Hacer su publicación|\/negocios\/|Pregunta por teléfono|Qué decir|Intiviso|5 pesos|Qué te dijeron|tel:/); assert.equal(v.r.headers.get('referrer-policy'), 'same-origin'); assert.match(v.r.headers.get('x-robots-tag'), /noindex/);
    sitio = false; assert.equal((await mandar(L, { clave: 'nueva', estado: 'vigente', texto: '2x1 en café' })).s, 403); sitio = true;
    const b = await mandar(L, { clave: claveEn(v.h, '$115'), estado: 'vigente', texto: 'Croissandwich + Americano por $115, de lunes a viernes de 12 PM a 5 PM.', hasta: '2099-01-31' }); assert.equal(b.s, 303);
    const o = (await O.respuestas(1)).find((x) => x.texto.includes('115')); assert.deepEqual([o.respondio, o.estado, o.hasta], ['dueño', 'vigente', '2099-01-31']);
    assert.equal((await ver(`${L.slice(0, -1)}${L.at(-1) === 'A' ? 'B' : 'A'}`)).s, 404, 'otra liga no abre nada');
    await q('UPDATE prospeccion.negocios SET baja=true WHERE id=1').catch(() => {}); assert.equal((await ver(L)).s, 404, 'dado de baja'); await q('UPDATE prospeccion.negocios SET baja=false WHERE id=1').catch(() => {});
    cuenta = { id: 1, email: 'equipo@x.mx', operador: true, admin: true };
  });

  await t.test('apagarlo regresa todo a como estaba y nada salió a internet', async () => {
    await A.cambiar('ofertas', false); assert.equal((await ver(EQ)).s, 404); assert.equal(await O.ponerOfertas({}, { id: 1 }), null);
    assert.deepEqual(salidas, []); assert.equal((await q('SELECT count(*)::int c FROM prospeccion.meses WHERE enviado_en IS NOT NULL')).rows[0].c, 0);
  });
});
