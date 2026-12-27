// Una instrucción de Yesica = un solo aviso a Sebastián (26-dic-2026). De punta a punta con Postgres real
// (PRUEBAS_PG_URL): el chat del editor recibe UNA frase, la asistente la aplica en las 6 propuestas y reintenta la que
// falló; en la base quedan todas las filas y en Telegram sale un solo mensaje, que se va completando.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const DE = 'Barbacoa deshebrada en plato de madera';
const PEDIDO = `cambia '${DE}' por 'Barbacoa'`;
const reposo = (ms = 150) => new Promise((r) => setTimeout(r, ms));

test('una frase para las 6 propuestas llega en un solo aviso, con una sola decisión', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('pedidosunavez');
  const datos = await fs.mkdtemp(path.join(os.tmpdir(), 'ped1-'));
  Object.assign(process.env, { DATABASE_URL: base.url, PROSPECCION_DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: datos,
    TELEGRAM_BOT_TOKEN: 'bot', TELEGRAM_CHAT_ID: '123', TELEGRAM_WEBHOOK_SECRET: 'sec' });
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);
  // Telegram de mentira: guarda los mensajes como los vería Sebastián.
  const chat = new Map(), idas = [];
  let falla = null;
  const fetchAntes = globalThis.fetch;
  globalThis.fetch = async (url, o) => {
    const u = String(url);
    if (!u.startsWith('https://api.telegram.org/')) return fetchAntes(url, o);
    const metodo = u.split('/').pop(), c = JSON.parse(o.body);
    idas.push(metodo);
    const di = (j) => ({ status: 200, ok: true, json: async () => j });
    if (falla) { const f = falla(metodo, c); if (f) return di({ ok: false, description: f }); }
    if (metodo === 'sendMessage') { const id = 500 + chat.size; chat.set(id, c); return di({ ok: true, result: { message_id: id } }); }
    if (metodo === 'editMessageText') {
      if (!chat.has(c.message_id)) return di({ ok: false, description: 'Bad Request: message to edit not found' });
      if (chat.get(c.message_id).text === c.text) return di({ ok: false, description: 'Bad Request: message is not modified' });
      chat.set(c.message_id, { ...chat.get(c.message_id), ...c });
    }
    return di({ ok: true, result: {} });
  };
  const mensajes = () => [...chat.values()].filter((m) => m.reply_markup);
  t.after(async () => { globalThis.fetch = fetchAntes; await pool.end(); await fs.rm(datos, { recursive: true, force: true }); });

  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, nombre text, correo text, telefono text, giro text, tipo text, estado text, token text, opciones jsonb,
    entrevista_id uuid, revision_estado text, revision_correo timestamptz, wa_texto text, calentamiento jsonb, baja boolean DEFAULT false, creado timestamptz DEFAULT now(), actualizado timestamptz DEFAULT now())`);
  const P = await import('../src/prospectos/pedidos.js');
  const { DIR_PROPUESTAS } = await import('../src/generador/propuestas_html.js');
  const edb = await import('../src/entrevista/db.js');
  const { procesarOperadora } = await import('../src/prospectos/agente_operadora.js');
  const { atenderTelegram } = await import('../src/generador/plantillas_ref.js');

  // Pedidos de antes de este cambio (los #121 a #123 reales, más uno distinto): se juntan al migrar, sin avisar.
  await q(`CREATE TABLE prospeccion.pedidos_operadora (id serial PRIMARY KEY, creado timestamptz NOT NULL DEFAULT now(), operadora text, canal text NOT NULL, negocio_id int, folio text, negocio text, giro text,
    tipo_google text, arquetipo text, subtipo text, numero int, letra text, plantilla text, plantilla_modelo text, liga text, pedido text NOT NULL, resultado text NOT NULL, resumen text, ediciones jsonb,
    categoria text, clasificacion text, estado text NOT NULL DEFAULT 'nuevo', arreglo text, regla text, nota text)`);
  const viejo = (numero, pedido, seg) => q(`INSERT INTO prospeccion.pedidos_operadora (creado, operadora, canal, folio, negocio, giro, numero, letra, pedido, resultado) VALUES (now() - interval '2 days' + $1 * interval '1 second','intiviso.lab@gmail.com','editor','viejo1','Viejo','taqueria',$2,'AG',$3,'aplicado')`, [seg, numero, pedido]);
  await viejo(1, PEDIDO, 0); await viejo(2, PEDIDO, 7); await viejo(6, "quitar la palabra 'bowl' de todo el texto", 9); await viejo(1, `${PEDIDO} en el texto visible y en el atributo alt de la imagen correspondiente`, 40);
  await P.migrarPedidos();
  assert.deepEqual((await q(`SELECT grupo FROM prospeccion.pedidos_operadora ORDER BY id`)).rows.map((x) => x.grupo), [1, 1, 3, 1]);
  assert.equal(idas.length, 0);
  assert.match(await P.atenderBotonPedido('ped:sitio:2'), /el pedido #2 se queda solo en Viejo\. Vale para las 2 propuestas/);
  assert.deepEqual((await q(`SELECT decision FROM prospeccion.pedidos_operadora ORDER BY id`)).rows.map((x) => x.decision), ['sitio', 'sitio', null, 'sitio']);

  // El negocio con sus 6 propuestas; la 1 no trae el texto.
  await edb.migrar();
  await (await import('../src/prospectos/operadora.js')).migrarOperadora();
  const letras = ['AG', 'AI', 'AJ', 'AK', 'CD', 'CE'], token = `tok${crypto.randomBytes(4).toString('hex')}`;
  const dir = path.join(DIR_PROPUESTAS, token);
  await fs.mkdir(dir, { recursive: true });
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const l of letras) await fs.writeFile(path.join(dir, `${l}.html`), `<html><body><h1>Barbacoa Tulancingo</h1><p>${l === 'AG' ? 'Consomé' : DE}</p></body></html>`);
  const n = (await q(`INSERT INTO prospeccion.negocios (folio, nombre, giro, revision_estado, token, opciones) VALUES ('76e6s9','Barbacoa Tulancingo','cafeterias-restaurantes','en_revision',$1,$2) RETURNING *`,
    [token, JSON.stringify(letras.map((letra) => ({ letra, nombre: `Plantilla ${letra}` })))])).rows[0];
  const usuario = `prueba-op-${crypto.randomUUID().slice(0, 8)}`;
  await edb.q(`INSERT INTO entrevistas (id, usuario_id, canal, metadata, estado) VALUES ($1,$2,'chat',$3,'en_curso')`, [crypto.randomUUID(), usuario, JSON.stringify({ motor: 'operadora', prospecto: { negocio_id: n.id } })]);

  // La asistente como se portó el 23-dic: un cambio por propuesta y luego reintenta la 1 con otras palabras.
  const turno = (tandas) => { let k = 0; return { llamar: async () => ({ content: [{ type: 'text', text: JSON.stringify(k < tandas.length ? { acciones: tandas[k++], mensaje: '', botones: [] } : { acciones: [], mensaje: 'Listo.', botones: [] }) }] }) }; };
  const ed = (numero, pedido) => ({ herramienta: 'editar_propuesta', entrada: { numero, pedido } });
  const pide = async (texto, tandas) => { await procesarOperadora({ usuario_id: usuario, texto, cuenta: { email: 'intiviso.lab@gmail.com' }, canal: 'editor', viendo: 1 }, turno(tandas)); await reposo(); };
  await pide('cambia ese texto en todas', [[1, 2, 3, 4, 5, 6].map((i) => ed(i, PEDIDO)), [ed(1, `${PEDIDO} en el texto visible y en el atributo alt de la imagen correspondiente`)]]);

  let filas = (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE folio='76e6s9' ORDER BY id`)).rows;
  assert.equal(filas.length, 7, 'queda el registro de cada intento');
  assert.equal(new Set(filas.map((f) => f.grupo)).size, 1);
  assert.equal(filas[0].grupo, filas[0].id);
  assert.deepEqual(filas.map((f) => f.resultado), ['no_estaba', 'aplicado', 'aplicado', 'aplicado', 'aplicado', 'aplicado', 'no_estaba']);
  assert.ok(filas.every((f) => f.avisado));
  assert.equal(idas.filter((m) => m === 'sendMessage').length, 1, 'una sola notificación');
  assert.equal(mensajes().length, 1);
  const id = filas[0].id;
  assert.equal(mensajes()[0].text, [`Pedido #${id} de Yesica`, 'Sitio: Barbacoa Tulancingo (76e6s9)', 'Giro: cafeterias-restaurantes', `Pidió: "${PEDIDO}"`, 'Resultado en 6 propuestas:',
    'Propuesta 1, Plantilla AG (AG): no trae ese texto', ...[2, 3, 4, 5, 6].map((i) => `Propuesta ${i}, Plantilla ${letras[i - 1]} (${letras[i - 1]}): ya quedó`),
    mensajes()[0].text.split('\n').find((x) => x.startsWith('Liga: ')), '', 'Sugiero: Solo este sitio, porque es el primer pedido así en cafeterias-restaurantes y parece un ajuste de este cliente.'].join('\n'));
  assert.match(mensajes()[0].text, /Liga: https:\/\/[^\s]+\/p\/76e6s9\n/);
  assert.deepEqual(mensajes()[0].reply_markup.inline_keyboard[0].map((b) => b.callback_data), [`ped:gen:${id}`, `ped:sitio:${id}`]);
  for (const l of letras.slice(1)) assert.match(await fs.readFile(path.join(dir, `${l}.html`), 'utf8'), /<p>Barbacoa<\/p>/);

  // Un toque decide por las 6.
  const r = await atenderTelegram({ callback_query: { id: 'c', data: `ped:sitio:${id}`, message: { chat: { id: 123 }, message_id: 500 } } }, 'sec');
  assert.match(r.pedido, /se queda solo en Barbacoa Tulancingo\. Vale para las 6 propuestas/);
  assert.equal((await q(`SELECT count(*)::int c FROM prospeccion.pedidos_operadora WHERE folio='76e6s9' AND decision='sitio'`)).rows[0].c, 7);

  // Lo pide otra vez más tarde: mismo pedido, ya decidido, sin aviso nuevo.
  await pide('otra vez en la 2', [[ed(2, PEDIDO)]]);
  filas = (await q(`SELECT * FROM prospeccion.pedidos_operadora WHERE folio='76e6s9' ORDER BY id`)).rows;
  assert.deepEqual([filas[7].grupo, filas[7].decision, filas[7].resultado], [id, 'sitio', 'no_estaba']);
  assert.equal(mensajes().length, 1);
  assert.match(mensajes()[0].text, /Propuesta 2, [^\n]*: ya quedó/, 'ya se había cambiado: no dice que falta');

  // Dos instrucciones distintas en la misma frase: dos avisos. Y casi al mismo tiempo no se duplican.
  await pide('quita consomé y cambia el nombre', [[ed(1, "cambia 'Consomé' por 'Caldo'"), ed(1, "cambia 'Barbacoa Tulancingo' por 'Barbacoa Tula'")]]);
  assert.equal(mensajes().length, 3);
  const fila = (numero, pedido, extra = {}) => P.filaPedido({ canal: 'editor', operadora: 'intiviso.lab@gmail.com', n, numero, pedido, r: { ok: true, resumen: 'ok', cambios: [] }, dominio: 'timewins.site', ...extra });
  await Promise.all([1, 2, 3, 4].map((i) => P.registrarPedido(fila(i, 'pon el botón de reservar en verde'))));
  await reposo();
  assert.equal(mensajes().length, 4);
  assert.match(mensajes()[3].text, /Resultado en 4 propuestas:/);

  // Si borró el mensaje, sale uno nuevo; si Telegram falla una vez al completar, se reintenta.
  const ultimo = [...chat.keys()].pop();
  let cortes = 1;
  falla = (m) => (m === 'editMessageText' && cortes-- > 0 ? 'Too Many Requests: retry after 1' : null);
  await P.registrarPedido(fila(5, 'pon el botón de reservar en verde'), { avisar: (a, b, c, d) => P.avisarPedido(a, b, c, { ...d, espera: 5 }) });
  await reposo();
  assert.match(chat.get(ultimo).text, /Resultado en 5 propuestas:/);
  chat.delete(ultimo); falla = null;
  await P.registrarPedido(fila(6, 'pon el botón de reservar en verde'));
  await reposo();
  assert.match([...chat.values()].pop().text, /Resultado en 6 propuestas:/);

  // Lo que pide el negocio no se mezcla con lo de Yesica.
  await P.registrarPedido(fila(1, 'pon el botón de reservar en verde', { canal: 'negocio', operadora: null }));
  assert.equal((await q(`SELECT id = grupo AS solo FROM prospeccion.pedidos_operadora ORDER BY id DESC LIMIT 1`)).rows[0].solo, true);
});
