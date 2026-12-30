// Tacuara (30-dic-2026): menú con la letra elegida, Espacios con sus 18 fotos y su texto, y tacuara.space sin avisarle al cliente.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const U = 'https://sitios-web-api.x6jqxs.easypanel.host/chat/archivos/';
test('Tacuara: Espacios, menú y dominio, sin pisar lo demás ni mandar nada', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('tacsitio');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tac-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const T = await import('../src/panel/tacuara_sitio.js');
  const E = await import('../src/entrevista/entrega.js');
  try {
    await edb.migrar(); await E.cronEntregas(); await (await import('../src/entrevista/cambios.js')).cronCambios();
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: 'web-1', canal: 'web', metadata: {} });
    await edb.guardar(id, { brief: { negocio: { nombre: 'Tacuara Arte Urbano', arquetipo: 'servicios' }, administracion: { email: 'x@x.mx' }, tecnico: { dominio: 'tacuara.space', tiene_dominio: true }, marca: { propuestas: { elegido: 'I', estado: 'elegida', opciones: [{ etiqueta: 'I', letra: 'I', paleta: { bg: '#FAF7F1', fg: '#1E3820', primary: '#1E3820', secondary: '#334455', muted: '#EEEEEE', accent: '#AA3300' }, fuentes: { heading: 'Familjen Grotesk', body: 'Newsreader' } }] } } } });
    const sv = await S.crearSitioVivo(await edb.obtener(id), {});
    const viejo = { ...sv.contenido, titulos: { servicios: 'Servicios' },
      diseno: { ...(sv.contenido?.diseno || {}), propuesta: 'I', css: 'h1{letter-spacing:-.02em}', fuentes: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' }, estructura: { ocultas: [], orden: [], extras: [{ id: 'extra-otra', html: '<p>otra</p>' }, { id: 'extra-espacios', despues_de: null, html: `<h2>Espacios</h2><div class="sv-galeria"><figure class="sv-foto"><img src="${U}0-OcwGx-Yp-01Ec3.png" alt="(calidad buena)"></figure></div>` }], reemplazos: {}, menu: null } },
      pies: { items: [{ imagen: `${U}U7-lgyqDIg0zsSm-.png`, texto: 'Zona Juárez' }, { imagen: `${U}suya.png`, texto: 'Este se queda' }] },
      fotos_info: { items: [{ url: `${U}mgWa08e-O0cBwcOt.png`, nombre: 'Condesa', oculta: false }, { url: `${U}suya.png`, nombre: 'Queda', oculta: false }] } };
    await edb.q(`UPDATE sitios_vivos SET slug='tacuara-arte-urbano', contenido=$2::jsonb WHERE id=$1`, [sv.id, JSON.stringify(viejo)]);
    await edb.q(`INSERT INTO assets (entrevista_id, clave, tipo, url, mime, descripcion_ia) VALUES ($1,'a21','foto_trabajo',$2,'image/png','Mural de Vans')`, [id, `${U}U7-lgyqDIg0zsSm-.png`]);
    await edb.q(`INSERT INTO cambios_sitio (entrevista_id, estado, pedidos) VALUES ($1,'preguntar','[{"texto":"no cambio sigue igual"}]')`, [id]);
    const llamadas = []; let estado = null;
    const deps = { estadoConexion: async () => estado, conectar: async (o) => { llamadas.push(o); estado = { estado: 'listo', pasos: [{ paso: 'dns' }, { paso: 'listo' }], resultado: {} }; } };
    await T.tacuaraUnaVez({ deps, espera: 1 });

    const s2 = (await edb.q('SELECT * FROM sitios_vivos')).rows[0], c = s2.contenido;
    const html = await S.renderSitio(s2, { previa: true });
    const sec = html.match(/<section[^>]*id="extra-espacios"[\s\S]*?<\/section>/)[0];
    assert.equal((sec.match(/<figure/g) || []).length, 18);
    assert.equal(new Set([...sec.matchAll(/\ssrc="([^"?]+)/g)].map((m) => m[1])).size, 18, 'ninguna repetida');
    for (const [, t] of T.ESPACIOS) { assert.ok(sec.includes(`<figcaption>${t}</figcaption>`), t); assert.ok(sec.includes(`alt="${t}"`), t); assert.match(t, /^ZONA /); }
    assert.doesNotMatch(sec, /calidad buena|sv-foto/);
    assert.match(html, /\.sv-ligas a[^{]*\{font-family:'Familjen Grotesk'/);
    assert.match(html, /\.tc-espacios img\{animation:none!important;scale:none!important/, 'las fichas van completas');
    await T.fichasCompletas(); assert.equal((await edb.q('SELECT version FROM sitios_vivos')).rows[0].version, s2.version, 'no se repite');
    assert.match(c.diseno.css, /^h1\{letter-spacing/, 'el CSS que ya tenía se queda');
    assert.deepEqual(c.diseno.fuentes, { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' });
    assert.equal(c.diseno.estructura.extras.length, 2);
    assert.deepEqual(c.pies.items.map((x) => x.texto), ['Este se queda']);
    assert.equal(c.fotos_info.items.find((x) => x.url.endsWith('mgWa08e-O0cBwcOt.png')).nombre, 'ZONA 1 CONDESA MURO C');
    assert.ok(c.fotos_info.items.some((x) => x.nombre === 'Queda'));
    assert.equal(c.titulos.servicios, 'Servicios');
    assert.equal((await edb.q('SELECT descripcion_ia FROM assets')).rows[0].descripcion_ia, 'ZONA JUÁREZ MURO D. Mural de Vans');
    const cam = (await edb.q(`SELECT * FROM cambios_sitio WHERE estado='aplicado'`)).rows;
    assert.equal((await edb.q(`SELECT count(*)::int n FROM cambios_sitio WHERE estado='preguntar'`)).rows[0].n, 0);
    assert.equal(cam.length, 1); assert.deepEqual(cam[0].respaldo.vivo.diseno, viejo.diseno, 'con "deshaz" vuelve a como estaba');

    assert.deepEqual(llamadas, [{ dominio: 'tacuara.space', sesionId: id }]);
    const b = (await edb.obtener(id)).brief;
    assert.equal(b.tecnico.dominio_flujo.estado, 'lista'); assert.equal(b.tecnico.dominio, 'tacuara.space');
    // Aunque el dominio ya esté puesto, la entrega automática no le escribe.
    await edb.q(`UPDATE sitios_vivos SET dominio='tacuara.space'`);
    assert.match((await E.entregarAcceso(id, { dominio: 'tacuara.space', panel: 'panel_propio', sitio_vivo_id: sv.id })).motivo, /en pausa/);
    await E.cronEntregas();
    // Ni el cron del dominio propio, aunque ya hubiera un trámite abierto; y la marca aguanta que se cierre la entrevista.
    const { avisar } = await import('../src/entrevista/avisos.js');
    await edb.guardar(id, { brief: { ...b, administracion: { email: 'x@x.mx' } } });
    assert.match((await E.entregarAcceso(id, { dominio: 'tacuara.space', panel: 'panel_propio', sitio_vivo_id: sv.id })).motivo, /en pausa/);
    for (const evento of ['dominio_listo', 'dominio_apuntado', 'acceso_entregado']) await avisar(id, 'Tu página ya se ve 🎉', { evento });
    assert.equal((await edb.q('SELECT count(*)::int n FROM avisos')).rows[0].n, 0);
    assert.equal((await edb.q('SELECT count(*)::int n FROM mensajes')).rows[0].n, 0);
    // Cuando contrata en el chat, la liga de su panel sí le llega.
    await edb.guardar(id, { brief: { ...b, pago_pagina: { estado: 'pagado' } } });
    await avisar(id, 'Aquí está tu panel', { evento: 'acceso_entregado' });
    assert.equal((await edb.q('SELECT count(*)::int n FROM avisos')).rows[0].n, 1);
    // Otra vez no hace nada.
    const v = (await edb.q('SELECT version FROM sitios_vivos')).rows[0].version;
    await T.tacuaraUnaVez({ deps, espera: 1 });
    assert.equal((await edb.q('SELECT version FROM sitios_vivos')).rows[0].version, v); assert.equal(llamadas.length, 1);
    await fs.writeFile('/tmp/tacuara.html', html).catch(() => {});
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
