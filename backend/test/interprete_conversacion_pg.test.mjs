// La conversación real de Tacuara (30-dic-2026) de punta a punta: la IA interpreta primero, el servicio se usa en la parte que
// pidió, y "ya quedó" sale hasta que se ve en la página. El modelo va simulado (contesta lo que contestaría cada etapa); qué
// tan bien entiende el modelo de verdad se mide aparte (entrevista/evalua_interprete.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const PAL = { bg: '#FAF7F1', fg: '#1E3820', primary: '#1E3820', secondary: '#334455', muted: '#EEEEEE', accent: '#AA3300' };

test('Tacuara: pide la letra del navbar, elige, se queja y pide su dominio', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('interprete');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'interp-'));
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba', URL_CLIENTES: 'https://sitios.prueba', RENDER_URL: 'https://render.prueba', ANTHROPIC_BASE_URL: 'https://ia.prueba', ANTHROPIC_API_KEY: 'k' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const A = await import('../src/entrevista/agente.js');
  const C = await import('../src/entrevista/cambios.js');
  const deVerdad = globalThis.fetch;
  let guion = {}, caida = false, pedidosIA = [];
  const familia = (html, id, sel) => html.match(new RegExp(`<style id="${id}">([\\s\\S]*?)</style>`))?.[1].match(new RegExp(`${sel}[^{}]*\\{font-family:'([^']+)'`))?.[1];
  const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (u, o = {}) => {
    const url = String(u?.url || u);
    if (url.startsWith('https://ia.prueba')) {
      const b = JSON.parse(o.body), sis = String(b.system), contenido = b.messages[0].content.map((x) => x.text || '').join('\n');
      const etapa = /SOLO entender el mensaje/.test(sis) ? 'interprete' : /Decide qué quiere y conviértelo en acciones/.test(sis) ? 'entender' : 'otra';
      pedidosIA.push({ etapa, contenido });
      if (caida && etapa === 'interprete') return json({ error: { message: 'caída' } }, 500);
      const input = etapa === 'otra' ? { accion: 'editar', resumen_cliente: 'sin cambios', reply: 'ok', bloque_actual: 'B5', brief_patch: {}, ok: true, se_ve: true, problemas: [] } : guion[etapa] || { intencion: 'cambio' };
      return json({ content: [{ type: 'tool_use', name: 'responder', input }] });
    }
    if (url.includes('/v1/verificar')) {
      const slug = JSON.parse(o.body).url.match(/\/s\/([^?/]+)/)[1];
      const sv = (await edb.q('SELECT * FROM sitios_vivos WHERE slug=$1', [slug])).rows[0], html = await S.renderSitio(sv, { previa: true });
      const de = (l) => [{ letra: l, cargada: true, n: 5, ejemplo: 'x' }], cuerpo = familia(html, 'letra-elegida', 'body') || 'Newsreader';
      return json({ pantalla: 'https://render.prueba/a.png', secciones: [], cajas: {}, huerfanas: [], letras: { titulos: de(familia(html, 'letra-elegida', 'h1') || 'Familjen Grotesk'), textos: de(cuerpo), menu: de(familia(html, 'letra-partes', ':is\\(header') || cuerpo), botones: de(cuerpo) } });
    }
    if (url.startsWith('https://render.prueba')) return json({ url: 'https://render.prueba/letras.png', imagen: 'https://render.prueba/letras.png' });
    return json({ error: 'sin red en pruebas' }, 404);
  };
  t.after(async () => { globalThis.fetch = deVerdad; await fs.rm(dir, { recursive: true, force: true }); });

  await edb.migrar(); await C.cronCambios();
  const id = crypto.randomUUID();
  await edb.crear({ id, usuario_id: 'web-tac', canal: 'web', metadata: {} });
  await edb.guardar(id, { estado: 'en_curso', bloque_actual: 'B5', brief: { negocio: { nombre: 'Tacuara Arte Urbano', arquetipo: 'servicios', giro_texto: 'arte urbano' }, oferta: { items: [{ nombre: 'Mural', descripcion_corta: 'Pintamos tu muro.' }] }, marca: { estilo: 'minimalista', paleta_elegida: { nombre: 'verde', colores: { marca: '#1E3820', acento: '#AA3300', fondo: '#FAF7F1', texto: '#1E3820' } }, propuestas: { elegido: 'I', estado: 'elegida', opciones: [{ etiqueta: 'I', letra: 'I', nombre: 'Historia', url: 'https://x/p/tok12345/I', paleta: PAL, fuentes: { heading: 'Familjen Grotesk', body: 'Newsreader' }, tipografia: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' } }] } } } });
  let sv = await S.crearSitioVivo(await edb.obtener(id), {});
  await S.aplicarMarcaVersion(sv, (await edb.obtener(id)).brief, { tipo: 'letra', valor: { titulos: 'Familjen Grotesk', cuerpo: 'Newsreader' } });
  const di = async (texto) => { pedidosIA = []; const r = await A.procesarMensaje({ usuario_id: 'web-tac', canal: 'web', texto }); return { ...r, todo: (r.respuestas || []).join('\n') }; };
  const pagina = async () => S.renderSitio((await edb.q('SELECT * FROM sitios_vivos')).rows[0], { previa: true });
  const ultimoAviso = async () => (await edb.q('SELECT texto FROM avisos ORDER BY id DESC LIMIT 1')).rows[0]?.texto || '';
  const correr = async () => { await edb.q(`UPDATE cambios_sitio SET aplicar_en=now() WHERE estado='pendiente'`); await C.cronCambios(); };

  await t.test('la letra del navbar: enseña letras para el menú, sin la que ya tiene', async () => {
    // Lo que contestó de verdad la etapa de antes queda en "entender".
    guion = { interprete: { entendido: 'otra letra, más moderna, solo en el menú', acciones: [{ servicio: 'mostrar_letras', parte: 'menu', gusto: 'minimalista' }] }, entender: { intencion: 'cambio' } };
    const r = await di('cambiale el tipo de letra que se usa en el navbar en todo el sitio por algo mas moderno y');
    const sel = (await edb.obtener(id)).brief.marca.reseleccion;
    assert.equal(sel?.parte, 'menu', 'la lista es para el menú, no para toda la página');
    const letras = sel.fuentes.opciones.map((o) => o.titulos);
    assert.ok(letras.length >= 3 && !letras.includes('Newsreader'), `no ofrece la que ya tiene: ${letras}`);
    assert.match(r.todo, /menú/);
    assert.match(pedidosIA[0].contenido, /MENÚ DE ARRIBA: .+/); assert.match(pedidosIA[0].contenido, /menú Newsreader/);
  });
  let elegida;
  await t.test('"la B": va solo al menú y no dice "Listo" hasta verla', async () => {
    elegida = (await edb.obtener(id)).brief.marca.reseleccion.fuentes.opciones[1].titulos;
    guion = { interprete: { entendido: 'elige la B para el menú', acciones: [{ servicio: 'elegir_de_lista', opcion: 'B' }] } };
    const r = await di('la B');
    assert.doesNotMatch(r.todo, /Listo|Ya quedó/); assert.match(r.todo, new RegExp(`${elegida}.*menú`));
    await correr();
    assert.match(await ultimoAviso(), new RegExp(`^Ya quedó ✅ .*${elegida}.*menú`));
    const h = await pagina();
    assert.equal(familia(h, 'letra-partes', ':is\\(header'), elegida);
    assert.equal(familia(h, 'letra-elegida', 'body'), 'Newsreader', 'los textos se quedan igual');
    assert.equal((await edb.obtener(id)).brief.marca.reseleccion, undefined);
  });
  await t.test('"no cambio sigue igual": revisa ese cambio, no pide explicarlo otra vez', async () => {
    guion = { interprete: { entendido: 'el cambio de letra del menú no se ve', acciones: [{ servicio: 'revisar_ultimo_cambio' }] }, entender: { intencion: 'cambio', cambios: { estilo: 'moderno' } } };
    const r = await di('no cambio sigue igual');
    assert.match(pedidosIA[0].contenido, /ÚLTIMO CAMBIO A SU PÁGINA[^\n]*SOLO de el menú|ÚLTIMO CAMBIO A SU PÁGINA[^\n]*menú/);
    assert.match(r.todo, new RegExp(elegida)); assert.doesNotMatch(r.todo, /explicas/);
    await correr();
    assert.match(await ultimoAviso(), /^Volví a abrir tu página/);
  });
  await t.test('"montar el sitio en tacuara.space" con una pregunta abierta del editor: va a la dirección', async () => {
    await edb.q(`INSERT INTO cambios_sitio (entrevista_id, estado, pedidos, plan) VALUES ($1,'preguntar','[{"texto":"no cambio sigue igual","media":[]}]','{"pregunta":"¿Me lo explicas de otra forma?"}')`, [id]);
    await edb.insertarMensaje(id, { rol: 'agente', contenido: '¿Me lo explicas de otra forma?' });
    const antes = (await edb.q('SELECT count(*)::int n FROM cambios_sitio')).rows[0].n;
    guion = { interprete: { entendido: 'su página en su dominio', acciones: [{ servicio: 'direccion', dominio: 'tacuara.space' }] }, entender: { intencion: 'cambio' } };
    const r = await di('montar el sitio en tacuara.space');
    assert.match(r.todo, /tacuara\.space/); assert.match(r.todo, /registro \*A\*/); assert.doesNotMatch(r.todo, /1 o 2 minutos|No pude/);
    assert.equal((await edb.q('SELECT count(*)::int n FROM cambios_sitio')).rows[0].n, antes, 'nada al editor');
    assert.equal((await edb.obtener(id)).brief.tecnico.dominio_flujo.dominio, 'tacuara.space');
  });
  await t.test('dos cosas en un mensaje: hace las dos', async () => {
    guion = { interprete: { entendido: 'menú y teléfono', acciones: [{ servicio: 'poner_letra', parte: 'botones', letra_nombre: 'montserrat' }, { servicio: 'editar_pagina', parte: 'contacto', pedido: 'pon mi teléfono nuevo 55 1234 5678' }] } };
    const r = await di('ponle montserrat a los botones y pon mi teléfono nuevo 55 1234 5678');
    assert.match(r.todo, /Montserrat.*botones/); assert.match(r.todo, /haciendo|enseguida|Lo sumo/);
    const filas = (await edb.q(`SELECT pedidos FROM cambios_sitio WHERE estado='pendiente' ORDER BY id`)).rows.map((x) => x.pedidos);
    assert.equal(filas.length, 2); assert.equal(filas[0][0].marca.valor.familia, 'Montserrat'); assert.equal(filas[1].at(-1).texto, 'pon mi teléfono nuevo 55 1234 5678');
    await edb.q(`UPDATE cambios_sitio SET estado='contestada' WHERE estado IN ('pendiente','preguntar')`);
  });
  await t.test('de verdad ambiguo: una pregunta concreta y nada en marcha', async () => {
    guion = { interprete: { entendido: 'no se sabe si el logo o el título', acciones: [], pregunta: '¿Más grande el logo de arriba o el título de la portada?' } };
    const r = await di('hazlo más grande');
    assert.equal(r.todo, '¿Más grande el logo de arriba o el título de la portada?');
    assert.equal((await edb.q(`SELECT count(*)::int n FROM cambios_sitio WHERE estado='pendiente'`)).rows[0].n, 0);
  });
  await t.test('lo que no existe no se ejecuta, y si el intérprete falla se atiende como antes', async () => {
    guion = { interprete: { entendido: 'x', acciones: [{ servicio: 'elegir_de_lista', opcion: 'B' }, { servicio: 'inventado' }] }, entender: { intencion: 'pregunta', respuesta: 'Claro, dime.' } };
    await di('la B');
    assert.equal((await edb.q(`SELECT count(*)::int n FROM cambios_sitio WHERE estado='pendiente' AND pedidos->0->'marca' IS NOT NULL`)).rows[0].n, 0, 'no hay lista abierta: no se inventa una elección');
    caida = true;
    const r = await di('cambia el título por Murales vivos').finally(() => { caida = false; });
    assert.ok(r.todo.length > 0);
  });
  await t.test('con la entrevista cerrada también interpreta primero', async () => {
    await edb.guardar(id, { estado: 'completada' });
    guion = { interprete: { entendido: 'otra letra en el menú', acciones: [{ servicio: 'mostrar_letras', parte: 'menu' }] } };
    const r = await di('los botones de arriba se ven anticuados, ponles otra letra');
    assert.match(r.todo, /menú/); assert.equal((await edb.obtener(id)).brief.marca.reseleccion.parte, 'menu');
    const hoy = (await edb.obtener(id)).brief.marca.reseleccion.letra_actual.menu;
    assert.equal(hoy, elegida, 'parte de la letra que tiene hoy el menú');
  });
});
