// Entrega automática en el chat de los restaurantes (20-dic-2026, pedido de Sebastián): al publicar llegan la página del
// menú, el QR, las tarjetas de mesa y la imagen del menú; cuando cambia el menú (y pasan 5 minutos sin más cambios) llega
// la imagen nueva. Con Postgres real (PRUEBAS_PG_URL); el render de la imagen es falso.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const PG = process.env.PRUEBAS_PG_URL;
test('restaurante: todo llega al chat al publicar y la imagen nueva cuando cambia el menú', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('menuentrega');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'menuentrega-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const MI = await import('../src/panel/menu_imagen.js');
  const hoja = await sharp({ create: { width: 1700, height: 2200, channels: 3, background: '#fff' } }).png().toBuffer();
  let renders = 0;
  const imagen = async (html) => { renders++; assert.match(html, /Arrachera/); return hoja; };
  try {
    await edb.migrar();
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'u1', canal: 'web' });
    const opcion = { etiqueta: 'AI', letra: 'AI', paleta: { bg: '#FAF7F0', fg: '#1E3A8A', primary: '#1E3A8A' }, tipografia: { titulos: 'Instrument Serif', cuerpo: 'DM Sans' } };
    await edb.guardar(id, { brief: { negocio: { nombre: 'Tacos de Prueba', arquetipo: 'restaurante' }, marca: { propuestas: { elegido: 'AI', opciones: [opcion] } } } });
    const sv0 = (await S.crearSitioVivo(await edb.obtener(id), {}), (await edb.q(`UPDATE sitios_vivos SET dominio='tacosdeprueba.test' WHERE entrevista_id=$1 RETURNING *`, [id])).rows[0]);
    const menu = { v: 2, secciones: [{ seccion: 'TACOS', items: [{ nombre: 'Arrachera', precio: '145' }, { nombre: 'Sirloin', precio: '130' }] }] };
    const sv = await S.guardarSeccion(sv0, 'menu', menu);
    await edb.q(`UPDATE sitios_vivos SET acceso_entregado=now() WHERE id=$1`, [sv.id]);

    // 1. Al publicar: los 4 mensajes con las ligas completas en su dominio.
    await MI.entregarMenuRestaurante(await edb.obtener(id), sv, { primera: true, imagen });
    const avisos = async () => (await edb.q(`SELECT texto, evento FROM avisos WHERE entrevista_id=$1 ORDER BY id`, [id])).rows;
    let a = await avisos();
    assert.equal(a.length, 4);
    const todo = a.map((x) => x.texto).join('\n');
    for (const liga of ['https://tacosdeprueba.test/menu', 'https://tacosdeprueba.test/qr-menu.png', 'https://tacosdeprueba.test/tarjetas-de-mesa.pdf', 'https://tacosdeprueba.test/menu.png', 'https://tacosdeprueba.test/menu.pdf']) assert.ok(todo.includes(liga), liga);
    assert.ok(!/api\.prueba/.test(todo), 'ninguna liga a nuestra dirección de archivos');
    const ev = (await edb.q(`SELECT datos FROM eventos WHERE entrevista_id=$1 AND tipo='qr_menu' ORDER BY id DESC LIMIT 1`, [id]).catch(() => ({ rows: [] }))).rows[0];
    if (ev) assert.ok(ev.datos.media.length >= 4, 'QR, tarjetas, imagen y PDF adjuntos');
    let e = await edb.obtener(id);
    assert.ok(e.brief.marca.menu_imagen.huella && e.brief.marca.qr_menu.huella);
    assert.equal(renders, 1);

    // 2. Sin cambios: el cron no manda nada.
    const viejo = async () => edb.q(`UPDATE sitios_vivos SET actualizado = now() - interval '10 minutes' WHERE id=$1`, [sv.id]);
    await viejo();
    assert.deepEqual(await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }) }), []);

    // 3. Cambia un precio: mientras no pasan 5 minutos, nada; después, la imagen nueva (sin QR nuevo).
    const cambiado = await S.guardarSeccion(await S.porId(sv.id), 'menu', { v: 2, secciones: [{ seccion: 'TACOS', items: [{ nombre: 'Arrachera', precio: '150' }, { nombre: 'Sirloin', precio: '130' }] }] });
    assert.deepEqual(await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }) }), [], 'espera 5 minutos sin cambios');
    await viejo();
    const hechos = await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }) });
    assert.deepEqual(hechos.map((h) => h.accion), ['entregado']);
    a = await avisos();
    assert.equal(a.length, 5);
    assert.match(a[4].texto, /^Actualicé la imagen de tu menú/);
    assert.match(a[4].texto, /https:\/\/tacosdeprueba\.test\/menu\.png/);
    assert.ok(!/qr-menu/.test(a[4].texto), 'el QR no cambió');
    assert.equal(renders, 2);
    assert.ok(cambiado.version > sv.version);

    // 4. Ya entregado: no se repite.
    await viejo();
    assert.deepEqual(await MI.cronMenus({ entregar: () => assert.fail('no debía entregar') }), []);

    // 5. Un sitio publicado antes de esto (sin huella): la primera vez solo se guarda la huella, sin mensajes.
    await edb.q(`UPDATE entrevistas SET brief = brief #- '{marca,menu_imagen}' WHERE id=$1`, [id]);
    assert.deepEqual((await MI.cronMenus({ entregar: () => assert.fail('no debía entregar') })).map((h) => h.accion), ['base']);
    assert.equal((await avisos()).length, 5);
    e = await edb.obtener(id);
    assert.ok(e.brief.marca.menu_imagen.huella);

    // 6. Si la imagen no se pudo armar al publicar, llega lo demás y el cron la reintenta.
    await edb.q(`DELETE FROM avisos WHERE entrevista_id=$1`, [id]);
    await MI.entregarMenuRestaurante(await edb.obtener(id), await S.porId(sv.id), { primera: true, imagen: async () => { throw new Error('render caído'); } });
    a = await avisos();
    assert.equal(a.length, 3, 'menú, QR y tarjetas sin la imagen');
    assert.ok((await edb.obtener(id)).brief.marca.menu_imagen.pendiente);
    await viejo();
    assert.deepEqual((await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }) })).map((h) => h.accion), ['entregado']);
    assert.match((await avisos()).pop().texto, /^Actualicé la imagen de tu menú/);
    assert.ok(!(await edb.obtener(id)).brief.marca.menu_imagen.pendiente);

    // 5. Formato nuevo de la imagen (fotos y promociones): las de formato viejo se rehacen en silencio, sin mensaje.
    const antes = (await avisos()).length;
    e = await edb.obtener(id);
    await edb.guardar(id, { brief: { ...e.brief, marca: { ...e.brief.marca, menu_imagen: { ...e.brief.marca.menu_imagen, formato: 1 } } } });
    await edb.q(`UPDATE sitios_vivos SET actualizado = now() - interval '10 minutes' WHERE id=$1`, [sv.id]);
    const rehechos = await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }), regenerar: (x, y, o) => MI.generarMenuImagen(x, y, { ...o, imagen }) });
    assert.deepEqual(rehechos.map((h) => h.accion), ['reformateado']);
    assert.equal((await avisos()).length, antes, 'sin mensaje al dueño');
    assert.equal((await edb.obtener(id)).brief.marca.menu_imagen.formato, MI.FORMATO_MENU);
    assert.deepEqual(await MI.cronMenus({ entregar: (x, y, o) => MI.entregarMenuRestaurante(x, y, { ...o, imagen }) }), [], 'y ya no se repite');
  } finally {
    await fs.rm(dir, { recursive: true, force: true }); // la base se queda: borrarla a la fuerza rompe los pools de la app
  }
});
