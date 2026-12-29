// "Al generador" de punta a punta (27-dic-2026) con Postgres real y una IA, un navegador y un Telegram de mentira:
// el toque escribe la regla, la prueba en copias, la activa o no, avisa, y se puede quitar. Las páginas hechas no cambian.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const VACIO = { clase: 'regla', regla: '', explicacion: 'Las páginas nuevas cambian.', igual_a: 0, contradice: 0, contradice_fija: '', textos: [], instruccion: '', donde: [], estilos: '', revision: '' };

test('del botón a la regla activa', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('reglasgen');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'regla-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: datos, PUBLIC_URL: 'https://ejemplo.test',
    TELEGRAM_BOT_TOKEN: 'bot', TELEGRAM_CHAT_ID: '123', TELEGRAM_WEBHOOK_SECRET: 'sec' });
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 3 }), q = (s, p = []) => pool.query(s, p);
  const chat = [], fetchAntes = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    const m = String(url).match(/^https:\/\/api\.telegram\.org\/.*\/(\w+)$/);
    if (!m) return fetchAntes(url, o);
    chat.push({ metodo: m[1], ...JSON.parse(o.body) });
    return { ok: true, status: 200, json: async () => ({ ok: true, result: { message_id: 900 + chat.length } }) };
  };
  t.after(async () => { globalThis.fetch = fetchAntes; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); });

  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, nombre text, giro text, token text, entrevista_id uuid, baja boolean DEFAULT false)`);
  const P = await import('../src/prospectos/pedidos.js'), G = await import('../src/prospectos/reglas_generador.js'), A = await import('../src/generador/reglas_activas.js');
  const { atenderTelegram } = await import('../src/generador/plantillas_ref.js');
  await P.migrarPedidos({ q });
  const DIR = path.join(datos, 'propuestas');
  const pag = (cuerpo) => `<html><head><style>.slide img{object-fit:contain}</style></head><body><h1>Burger Uno</h1>${cuerpo}</body></html>`;
  const ORIGINAL = pag('<p>Hamburguesa con bacon</p><div class="slide"><img src="/a.jpg"></div>'), ACTUAL = pag('<p>Hamburguesa con tocino</p><div class="slide"><img src="/a.jpg"></div>');
  await fs.mkdir(path.join(DIR, 'tokenreal1'), { recursive: true });
  await fs.writeFile(path.join(DIR, 'tokenreal1', 'AG.html'), ACTUAL); await fs.writeFile(path.join(DIR, 'tokenreal1', 'AG.html.orig'), ORIGINAL);
  await q(`INSERT INTO prospeccion.negocios (folio, nombre, giro, token) VALUES ('uno111','Burger Uno','hamburguesas','tokenreal1')`);
  const pedido = async (texto) => (await q(`INSERT INTO prospeccion.pedidos_operadora (canal, folio, negocio, giro, numero, letra, pedido, resultado) VALUES ('editor','uno111','Burger Uno','hamburguesas',1,'AG',$1,'aplicado') RETURNING id`, [texto])).rows[0].id;

  // Lo que el servicio de capturas y las plantillas darían; `mundo` cambia lo que pasa en cada caso.
  const mundo = { guion: [], css: '.slide img{object-fit:cover}', ver: ['no_cumple', 'cumple'], peor: false, rompe: null, pares: () => ({ cumple: true, dana: false }), falso: () => false };
  const leer = (u) => fs.readFile(path.join(DIR, ...u.split('/p/')[1].split('/')) + '.html', 'utf8');
  const usadas = [];
  const h = { DIR, base: 'https://ejemplo.test', porLetra: (l) => (['AG', 'AI', 'AJ', 'CD', 'O'].includes(l) ? { letra: l } : null), edb: {}, promptFoto: (n, x) => `foto de ${n}${x}`,
    armarPrueba: async (letra, _, { nueva, leer } = {}) => {
      const f = nueva && leer ? await leer('https://fotos.test/m.jpg', 'Casa de prueba') : null, html = pag(`<p>Muestra ${letra}</p>${f ? `<h3>${f.nombre}</h3>` : ''}`);
      return { html: nueva ? A.conReglas(html, letra, A.paraPropuesta()) : html, datos: { nombre: 'Casa de prueba', testimonios: [] } };
    },
    leerFoto: async () => ({ nombre: /nombres raros|en inglés|cortos/.test(A.instrucciones('nombres')) ? 'Iced coffee' : 'Café frío en vaso alto' }),
    objetivas: async (u) => ({ problemas: mundo.rompe && mundo.rompe.test(await leer(u)) ? ['celular: desborde horizontal'] : [] }),
    captura: async (u, { ancho }) => { usadas.push(u); return [`https://capturas.test/${u.includes('despues') ? 'd' : 'a'}-${ancho}.png`]; },
    revisarOpciones: async (ops, { revs }) => Promise.all(ops.map(async (o) => ({ letra: o.letra, reglas_incumplidas: /bacon/.test(await fs.readFile(o.archivo, 'utf8')) ? revs.map((r) => r.texto) : [] }))),
    assetsDe: async () => ['a', 'b', 'c', 'd', 'e'].map((x) => ({ url: `https://fotos.test/${x}.jpg`, analisis: { tipo: 'foto_producto', nombre: `Bebida ${x} en vaso alto sobre mesa`, descripcion: 'una bebida' } })) };
  const pedir = async (o) => {
    const p = o.schema.properties, r = (data) => ({ data, model: 'qwen4-max', usage: { input_tokens: 1000, output_tokens: 1000 } });
    if (p.clase) { const s = mundo.guion.shift(); assert.ok(s, 'se pidió una regla de más'); return r({ ...VACIO, ...(typeof s === 'function' ? s(o.contenido) : s) }); }
    if (p.regla) return r({ regla: 'Solo lo que quedó en Burger Uno', explicacion: 'Lo que quedó.' });
    if (p.css) return r({ css: mundo.css });
    const vistas = JSON.stringify(o.contenido);
    if (p.estado) { assert.ok(!/ANTES|DESPU/i.test(vistas), 'quien mira no sabe cuál es cuál'); return r({ estado: mundo.ver[/\/d-/.test(vistas) ? 1 : 0], donde: 'siguen las franjas' }); }
    if (p.peor) return r({ detalle: 'se corta el título', peor: mundo.peor ? (vistas.indexOf('/d-') < vistas.indexOf('/a-') ? 'A' : 'B') : 'ninguna' });
    if (p.filas) return r({ filas: Array.from({ length: 30 }, (_, k) => ({ n: k + 1, ...mundo.pares(k) })) });
    if (p.despues_falso) return r({ antes_falso: false, despues_falso: mundo.falso(), por_que: 'no se ve' });
    return r({ nombre: 'Limonada', descripcion: '' });
  };
  const correr = () => G.trabajar({ q, h, pedir, espera: 1 });
  const regla = async (id) => (await q(`SELECT * FROM prospeccion.reglas_candidatas WHERE clave=$1`, [`pedido-${id}`])).rows[0];
  const reglas = async () => ({ ...G, encolarPedido: (g, o) => G.encolarPedido(g, { ...o, empezar: false }) });
  const toca = (data, de = 123) => atenderTelegram({ callback_query: { id: 'c', data, from: { id: de }, message: { chat: { id: 123 }, message_id: 700 } } }, 'sec');
  const ultimo = () => chat.filter((m) => m.metodo === 'sendMessage').pop();

  let bacon;
  await t.test('una palabra: se prueba en copias, entra y avisa', async () => {
    bacon = await pedido("cambia 'bacon' por 'tocino'");
    assert.equal(await P.atenderBotonPedido(`ped:gen:${bacon}`, { q, reglas }), `Guardado: el pedido #${bacon} va al generador (hamburguesas). Escribo la regla, la pruebo en sitios de muestra y te aviso aquí.`);
    assert.match(await P.atenderBotonPedido(`ped:gen:${bacon}`, { q, reglas }), /ya está en camino/, 'dos toques no la prueban dos veces');
    mundo.guion = [{ regla: 'Decir tocino en Burger Uno', textos: [{ de: 'bacon', a: 'tocino' }, { de: 'BACON', a: 'TOCINO' }], revision: 'No se lee la palabra bacon' }];
    await correr();
    const r = await regla(bacon);
    assert.equal(r.estado, 'aplicada');
    assert.equal(r.regla, 'Se escribe "tocino" en lugar de "bacon".');
    assert.deepEqual(r.efecto, { textos: [{ de: 'bacon', a: 'tocino' }] }, 'lo de palabras no se le pide a la revisión, que solo corrige estilos');
    assert.equal(r.prueba.muestras.length, 5);
    assert.ok(Number(r.usd) > 0);
    assert.deepEqual(A.reglasActivas().map((x) => x.id), [r.id]);
    assert.equal(await fs.readFile(path.join(DIR, 'tokenreal1', 'AG.html'), 'utf8'), ACTUAL, 'la página del negocio no se tocó');
    assert.deepEqual((await fs.readdir(DIR)).sort(), [`reglanueva${r.id}`, 'tokenreal1'], 'solo queda la página nueva de muestra');
    assert.deepEqual(A.reglasDe(await fs.readFile(path.join(DIR, `reglanueva${r.id}`, 'AG.html'), 'utf8')), [r.id], 'una página nueva sale con la regla');
    assert.ok(usadas.every((u) => !u.includes('tokenreal1')));
    const m = ultimo();
    assert.equal(String(m.chat_id), '123');
    assert.match(m.text, new RegExp(`^Regla ${r.id} activa para las páginas nuevas`));
    assert.ok(m.text.includes(`https://ejemplo.test/p/reglanueva${r.id}/AG`));
    assert.deepEqual(m.reply_markup.inline_keyboard, [[{ text: 'Quitar esta regla', callback_data: `reg:quitar:${r.id}` }]]);
  });

  await t.test('se quita y se vuelve a poner con el botón, y solo él puede', async () => {
    const { id } = await regla(bacon);
    assert.equal((await toca(`reg:quitar:${id}`, 555)).ok, false);
    assert.equal(A.reglasActivas().length, 1);
    assert.match((await toca(`reg:quitar:${id}`)).regla, /^Quité la regla/);
    assert.equal(A.reglasActivas().length, 0);
    assert.match((await toca(`reg:poner:${id}`)).regla, /activa otra vez/);
    assert.equal(A.reglasActivas().length, 1);
    await G.cargar({ q });
    assert.equal(A.reglasActivas().length, 1, 'sigue activa después de reiniciar');
  });

  await t.test('una regla que contradice a otra activa no entra sola: le pregunta', async () => {
    const { id: vieja } = await regla(bacon), p = await pedido("cambia 'tocino' por 'bacon'");
    await q(`UPDATE prospeccion.pedidos_operadora SET letra='AG' WHERE id=$1`, [p]);
    await G.encolarPedido(p, { q, empezar: false });
    mundo.guion = [{ regla: 'Nombres en inglés', contradice: vieja, instruccion: 'Usa el nombre en inglés.', donde: ['nombres'] }];
    await q(`UPDATE prospeccion.negocios SET entrevista_id='11111111-1111-1111-1111-111111111111'`);
    await correr();
    const r = await regla(p);
    assert.equal(r.estado, 'pregunta');
    assert.deepEqual(A.reglasActivas().map((x) => x.id), [vieja], 'mientras no conteste sigue la de antes');
    assert.match(ultimo().text, /¿Con cuál me quedo\?/);
    assert.match((await toca(`reg:nueva:${r.id}`)).regla, /en lugar de la/);
    assert.deepEqual(A.reglasActivas().map((x) => x.id), [r.id]);
    await toca(`reg:quitar:${r.id}`); await toca(`reg:poner:${vieja}`);
    assert.deepEqual(A.reglasActivas().map((x) => x.id), [vieja]);
  });

  await t.test('estilos que se ven peor no entran, ni a la tercera; con unos buenos, sí', async () => {
    const p = await pedido('que las fotos del slider llenen el ancho');
    await G.encolarPedido(p, { q, empezar: false });
    const s = { regla: 'Las fotos del slider llenan el ancho', estilos: 'object-fit cover' };
    mundo.guion = [s, (c) => { assert.match(c, /NO PASÓ LA PRUEBA/); return s; }, s];
    mundo.rompe = /data-reglas/;
    await correr();
    let r = await regla(p);
    assert.equal(r.estado, 'no_paso'); assert.match(r.nota, /desborde/);
    assert.equal(A.reglasActivas().length, 1);
    assert.match(ultimo().text, /no entró al generador; las páginas nuevas siguen igual/);
    assert.ok(!r.efecto.css);
    // Que se arregle en una página pero no en otra de la misma plantilla tampoco basta.
    mundo.rompe = null; mundo.ver = ['no_cumple', 'no_cumple']; mundo.guion = [s, s, s];
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE id=$1`, [r.id]);
    await correr();
    r = await regla(p);
    assert.equal(r.estado, 'no_paso'); assert.match(r.nota, /sigue sin cumplirse/);
    // Ni que se vea bien después, si antes ya se veía bien: ahí no se comprobó nada (pasó en el ensayo en vivo).
    mundo.ver = ['cumple', 'cumple']; mundo.guion = [s, s, s];
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE id=$1`, [r.id]);
    await correr();
    assert.match((await regla(p)).nota, /no se puede comprobar/);
    // Ni que arregle lo suyo si rompe otra cosa.
    mundo.ver = ['no_cumple', 'cumple']; mundo.peor = true; mundo.guion = [s, s, s];
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE id=$1`, [r.id]);
    await correr();
    assert.match((await regla(p)).nota, /se ve peor: se corta el título/);
    mundo.peor = false; mundo.guion = [{ ...s, instruccion: 'Otra cosa.', donde: ['nombres'] }]; mundo.falso = () => true;
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE id=$1`, [r.id]);
    await correr();
    r = await regla(p);
    assert.equal(r.estado, 'aplicada');
    assert.equal(r.regla, 'Solo lo que quedó en el negocio', 'dice lo que quedó, sin nombres de negocios');
    assert.deepEqual(r.efecto, { css: [{ letra: 'AG', css: '.slide img{object-fit:cover}' }] });
    await toca(`reg:quitar:${r.id}`);
    // Lo que se ve también lo comprueba la revisión en cada página nueva.
    mundo.falso = () => false; mundo.guion = [{ ...s, revision: 'Las fotos del slider llenan el ancho' }];
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE id=$1`, [r.id]);
    await correr();
    r = await regla(p);
    assert.equal(r.efecto.revision, 'Las fotos del slider llenan el ancho'); assert.equal(r.regla, s.regla);
    assert.match(ultimo().text, /vale para la plantilla AG; en las demás, la revisión automática/);
    await toca(`reg:quitar:${r.id}`);
  });

  await t.test('lo que solo le sirve a ese negocio, lo que ya existe y lo que daña los nombres no entran', async () => {
    const { id: vieja } = await regla(bacon);
    for (const [guion, nota] of [[[{ clase: 'solo_de_ese_negocio', regla: 'x' }], /solo le sirve a ese negocio/], [[{ igual_a: vieja, regla: 'x' }], /ya lo cumple/], [[{ contradice_fija: 'Máximo dos familias de letra.', regla: 'x' }], /regla fija/],
      [[{ regla: 'x', textos: [{ de: 'Burger', a: 'Hamburguesa' }] }, { regla: 'x', textos: [{ de: 'ensalada', a: 'verduras' }] }, { regla: 'x', textos: [{ de: 'ensalada', a: 'verduras' }] }], /no sale en la página/]]) {
      const p = await pedido(`caso ${nota}`);
      await G.encolarPedido(p, { q, empezar: false }); mundo.guion = guion; await correr();
      const r = await regla(p);
      assert.equal(r.estado, 'no_paso'); assert.match(r.nota, nota);
    }
    const p = await pedido('pon nombres raros');
    await G.encolarPedido(p, { q, empezar: false });
    mundo.pares = (k) => ({ cumple: true, dana: k < 3 });
    mundo.guion = [1, 2, 3].map(() => ({ regla: 'x', instruccion: 'Pon nombres raros.', donde: ['nombres'] }));
    await correr();
    assert.equal((await regla(p)).estado, 'no_paso');
    assert.match(ultimo().text, /probé 5 nombres de platillos y 3 salieron mal, por ejemplo "Bebida a en vaso alto sobre mesa" quedó "Limonada"/);
    mundo.pares = () => ({ cumple: true, dana: false });
    // Que cumpla la regla no basta: si quien ve la foto dice que el nombre es falso, tampoco entra.
    mundo.falso = () => true;
    mundo.guion = [1, 2, 3].map(() => ({ regla: 'x', instruccion: 'Pon nombres falsos.', donde: ['nombres'] }));
    await q(`UPDATE prospeccion.reglas_candidatas SET estado='en_fila', intentos=0 WHERE clave=$1`, [`pedido-${p}`]);
    await correr();
    assert.equal((await regla(p)).estado, 'no_paso'); assert.match(ultimo().text, /5 salieron mal/);
    mundo.falso = () => false;
    assert.deepEqual(A.reglasActivas().map((x) => x.id), [vieja]);
  });

  await t.test('si algo se cae se intenta tres veces y se avisa; cambiar a "Solo este sitio" quita la regla', async () => {
    const p = await pedido('otra cosa');
    await G.encolarPedido(p, { q, empezar: false });
    mundo.guion = [1, 2, 3].map(() => () => { throw new Error('la IA no contestó'); }).flatMap((x) => [x, x]);
    await correr();
    const r = await regla(p);
    assert.equal(r.estado, 'no_paso'); assert.equal(r.intentos, 3); assert.match(r.nota, /no se pudo probar/);
    assert.match(await P.atenderBotonPedido(`ped:sitio:${bacon}`, { q, reglas }), /Quité del generador la regla/);
    assert.equal(A.reglasActivas().length, 0);
  });

  await t.test('un ensayo corre una vez, no se activa ni avisa; los marcados antes entran solos', async () => {
    const p = await pedido("cambia 'bacon' por 'tocino'"), n = chat.length;
    mundo.guion = [{ regla: 'Decir tocino', textos: [{ de: 'bacon', a: 'tocino' }] }];
    await G.encolarPedido(p, { q, empezar: false, ensayo: true }); await correr();
    assert.equal((await q(`SELECT estado FROM prospeccion.reglas_candidatas WHERE clave=$1`, [`ensayo-${p}`])).rows[0].estado, 'ensayo_paso');
    assert.equal((await G.encolarPedido(p, { q, empezar: false, ensayo: true })).nueva, false);
    assert.equal(chat.length, n); assert.equal(A.reglasActivas().length, 0);
    await q(`UPDATE prospeccion.pedidos_operadora SET decision='generador' WHERE id=$1`, [p]);
    assert.deepEqual(await G.encolarMarcados({ q }), [p]);
    assert.deepEqual(await G.encolarMarcados({ q }), []);
    assert.ok(!(await G.listar({ q })).some((x) => x.clave.startsWith('ensayo')) && (await G.listar({ q, ensayos: true })).some((x) => x.clave === `ensayo-${p}`), 'los ensayos no salen en la página');
    assert.ok(G.pagina(await G.listar({ q })).includes('Reglas del generador'));
    mundo.guion = [{ regla: 'Decir tocino', textos: [{ de: 'bacon', a: 'tocino' }] }]; await correr();
    await toca(`reg:quitar:${(await regla(p)).id}`);
  });

  await t.test('lo que aprobó por voz entra una sola vez y nunca pisa lo que ya decidió', async () => {
    const p = await pedido('nombres cortos'), otro = await pedido('otro nombre corto'), nunca = 999999;
    await q(`UPDATE prospeccion.pedidos_operadora SET decision='sitio' WHERE id=$1`, [otro]);
    assert.deepEqual(await G.marcarPorVoz([p, otro, nunca], { q }), [p]);
    assert.deepEqual(await G.encolarMarcados({ q }), [p]);
    mundo.guion = [{ regla: 'Nombres cortos', instruccion: 'Pon nombres cortos, como en un menú.', donde: ['nombres'] }];
    // Si Telegram falla, la regla sigue activa y no se vuelve a probar.
    let fallas = 0;
    await G.trabajar({ q, h, pedir, espera: 1, avisar: async (r, o) => { if (!fallas++) throw new Error('Telegram no contestó'); return G.avisarRegla(r, o); } });
    const r = await regla(p);
    assert.equal(r.estado, 'aplicada'); assert.equal(fallas, 2); assert.equal(r.intentos, 1);
    assert.deepEqual(r.prueba.nueva.fotos, [{ url: 'https://fotos.test/m.jpg', nombre: 'Iced coffee', sale: true }], 'la foto se lee con la regla y el nombre sale en la página');
    assert.match(G.pagina(await G.listar({ q })), /Las fotos quedaron: Iced coffee/);
    await toca(`reg:quitar:${r.id}`);
    assert.deepEqual(await G.marcarPorVoz([p], { q }), []); assert.deepEqual(await G.encolarMarcados({ q }), [], 'si la quita, un reinicio no la regresa');
    assert.equal((await q(`SELECT decision FROM prospeccion.pedidos_operadora WHERE id=$1`, [otro])).rows[0].decision, 'sitio');
  });
});
