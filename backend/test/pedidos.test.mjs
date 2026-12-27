// Registro de pedidos de la operadora (12-dic-2026): la fila lleva sitio, plantilla y giro; nada de esto toca la base real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { filaPedido, registrarPedido, registrarPedidoTelegram, referenciasDe, sugerir, textoAviso, avisarPedido, atenderBotonPedido, mismaInstruccion, anteriorIgual } from '../src/prospectos/pedidos.js';
import { editarHtml } from '../src/prospectos/agente_operadora.js';
import { porLetra } from '../src/generador/opciones/registro.js';

const n = { id: 7, folio: 'ab12cd', nombre: 'La Trankera', giro: 'restaurante', tipo: 'Restaurante mexicano', revision_estado: 'en_revision',
  opciones: [{ letra: 'A', nombre: 'Uno' }, { letra: 'P', nombre: 'Dos' }, { letra: 'AG', nombre: 'Estrellas' }] };
const brief = { negocio: { arquetipo: 'restaurante', subtipo: 'taqueria' } };

// q falsa: guarda cada consulta y contesta lo que diga `filas`.
const falsa = (filas = () => []) => {
  const llamadas = [];
  const q = async (sql, params) => { llamadas.push({ sql, params }); return { rows: /^\s*INSERT/i.test(sql) ? [{ id: 41 }] : filas(sql, params) }; };
  return { q, llamadas, insert: () => llamadas.find((l) => /INSERT INTO prospeccion\.pedidos_operadora/.test(l.sql)) };
};

test('pedido aplicado en el chat: sitio, plantilla, modelo, giro, liga y los cambios exactos', () => {
  const f = filaPedido({ canal: 'chat', operadora: 'op@x.mx', n, brief, numero: 3, pedido: 'logo más grande', r: { ok: true, resumen: 'Agrandé el logo.', cambios: [{ buscar: 'h:40px', reemplazar: 'h:80px' }] }, dominio: 'timewins.site' });
  assert.equal(f.canal, 'chat');
  assert.equal(f.folio, 'ab12cd');
  assert.equal(f.negocio_id, 7);
  assert.equal(f.numero, 3);
  assert.equal(f.letra, 'AG');
  assert.equal(f.plantilla, 'Estrellas');
  assert.equal(f.plantilla_modelo, porLetra('AG')?.modelo || null);
  assert.equal(f.giro, 'restaurante');
  assert.equal(f.tipo_google, 'Restaurante mexicano');
  assert.equal(f.arquetipo, 'restaurante');
  assert.equal(f.subtipo, 'taqueria');
  assert.equal(f.liga, 'https://timewins.site/p/ab12cd/3');
  assert.equal(f.resultado, 'aplicado');
  assert.equal(f.resumen, 'Agrandé el logo.');
  assert.deepEqual(f.ediciones, [{ buscar: 'h:40px', reemplazar: 'h:80px' }]);
});

test('pedido que no se pudo aplicar también queda, con el motivo y sin ediciones', () => {
  const f = filaPedido({ canal: 'chat', n, numero: 1, pedido: 'pon un video', r: { ok: false, motivo: 'Eso no está en la página.' } });
  assert.equal(f.resultado, 'no_aplicado');
  assert.equal(f.resumen, 'Eso no está en la página.');
  assert.equal(f.ediciones, null);
  assert.equal(f.letra, 'A');
});

test('registrarPedido inserta la fila (con la tabla creada antes) y nunca tumba el flujo', async () => {
  const b = falsa();
  const id = await registrarPedido(filaPedido({ canal: 'chat', n, numero: 2, pedido: 'otro color', r: { ok: true, resumen: 'ok', cambios: [] } }), { q: b.q });
  assert.equal(id, 41);
  assert.ok(b.llamadas.some((l) => /CREATE TABLE IF NOT EXISTS prospeccion\.pedidos_operadora/.test(l.sql)));
  const ins = b.insert();
  assert.ok(ins.params.includes('ab12cd') && ins.params.includes('P') && ins.params.includes('restaurante') && ins.params.includes('otro color'));
  const roto = await registrarPedido({ canal: 'chat', pedido: 'x', resultado: 'sin_editar' }, { q: async () => { throw new Error('caída'); } });
  assert.equal(roto, null);
});

test('referencias en texto libre: folio y número de propuesta', () => {
  assert.deepEqual(referenciasDe('En ab12cd la propuesta 2 quita el mapa'), { folios: ['ab12cd'], numero: 2 });
  assert.deepEqual(referenciasDe('cambia el color del botón'), { folios: [], numero: null });
});

test('Telegram: liga el negocio por folio y, si no lo dice, al único en revisión', async () => {
  const conFolio = falsa((sql) => (/folio = ANY/.test(sql) ? [n] : []));
  await registrarPedidoTelegram({ texto: 'ab12cd propuesta 3: logo más grande', operadora: 'telegram:Jessica', dominio: 'timewins.site' }, { q: conFolio.q });
  let p = conFolio.insert().params;
  assert.ok(p.includes('telegram') && p.includes('ab12cd') && p.includes('AG') && p.includes('restaurante') && p.includes('sin_editar'));

  const unico = falsa((sql) => (/revision_estado = 'en_revision'/.test(sql) ? [n] : []));
  await registrarPedidoTelegram({ texto: 'el logo se ve chico' }, { q: unico.q });
  p = unico.insert().params;
  assert.ok(p.includes('ab12cd') && p.includes('el logo se ve chico'));

  const varios = falsa((sql) => (/revision_estado = 'en_revision'/.test(sql) ? [n, { ...n, id: 8, folio: 'zz99yy' }] : []));
  await registrarPedidoTelegram({ texto: 'el logo se ve chico' }, { q: varios.q });
  assert.equal(varios.insert().params[3], null); // sin negocio: se guarda el texto igual, sin adivinar
});

test('editarHtml devuelve los cambios exactos que aplicó (para el registro)', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ped-'));
  const archivo = path.join(dir, 'A.html');
  await fs.writeFile(archivo, '<html><body><h1 class="t">Hola mundo grande</h1></body></html>');
  const r = await editarHtml(archivo, 'cambia el título', { pedir: async () => ({ data: { ediciones: [{ buscar: '<h1 class="t">Hola mundo grande</h1>', reemplazar: '<h1 class="t">Bienvenidos</h1>' }], resumen: 'Cambié el título.' } }) });
  assert.equal(r.ok, true);
  assert.equal(r.ediciones, 1);
  assert.deepEqual(r.cambios, [{ buscar: '<h1 class="t">Hola mundo grande</h1>', reemplazar: '<h1 class="t">Bienvenidos</h1>' }]);
});

// ---------------- 17-dic-2026: cada pedido le llega a Sebastián y él decide ----------------
const previo = (folio, pedido, giro = 'restaurante') => ({ folio, negocio: `Negocio ${folio}`, giro, pedido });

test('sugerencia: lo mismo en otro sitio del mismo giro va al generador; lo de un solo cliente se queda', () => {
  const f = { giro: 'restaurante', folio: 'ab12cd', pedido: 'Los logos del encabezado más grandes' };
  const g = sugerir(f, [previo('zz99yy', 'el logo del encabezado se ve chico, más grande')]);
  assert.equal(g.sugerencia, 'generador');
  assert.match(g.motivo, /otro sitio de restaurante \(Negocio zz99yy\)/);
  assert.equal(sugerir(f, [previo('ab12cd', 'logo del encabezado más grande')]).sugerencia, 'sitio'); // mismo sitio no cuenta
  assert.equal(sugerir(f, [previo('zz99yy', 'logo del encabezado más grande', 'dentista')]).sugerencia, 'sitio'); // otro giro no cuenta
  assert.equal(sugerir({ ...f, pedido: 'pon el botón en rojo' }, [previo('zz99yy', 'logo del encabezado más grande')]).sugerencia, 'sitio');
  const dos = sugerir(f, [previo('zz99yy', 'logo encabezado grande'), previo('xx11ww', 'encabezado: el logo más grande'), previo('zz99yy', 'logo encabezado grande otra vez')]);
  assert.match(dos.motivo, /2 sitios más de restaurante/);
});

test('el aviso trae sitio, giro, plantilla, lo que pidió y la sugerencia, con los dos botones', async () => {
  const f = filaPedido({ canal: 'chat', operadora: 'intiviso.lab@gmail.com', n, numero: 3, pedido: 'logo más grande', r: { ok: true, resumen: 'ok', cambios: [] }, dominio: 'timewins.site' });
  const t = textoAviso(f, 12, { sugerencia: 'sitio', motivo: 'es el primer pedido así en restaurante y parece un ajuste de este cliente' });
  for (const x of ['Pedido #12 de Yesica', 'Sitio: La Trankera (ab12cd)', 'Giro: restaurante', 'Plantilla: Estrellas (AG), propuesta 3', 'Pidió: "logo más grande"', 'https://timewins.site/p/ab12cd/3', 'Sugiero: Solo este sitio, porque es el primer pedido']) assert.ok(t.includes(x), x);
  const enviados = [];
  assert.equal(await avisarPedido(f, 12, { sugerencia: 'generador', motivo: 'x' }, { activo: () => true, enviar: async (c) => enviados.push(c) }), true);
  assert.deepEqual(enviados[0].reply_markup.inline_keyboard[0].map((b) => [b.text, b.callback_data]), [['Al generador', 'ped:gen:12'], ['Solo este sitio', 'ped:sitio:12']]);
  assert.equal(await avisarPedido(f, 12, { sugerencia: 'sitio', motivo: 'x' }, { activo: () => false, enviar: async () => assert.fail('no debe mandar') }), false);
});

test('registrar guarda la sugerencia y avisa sin hacer esperar a la operadora; luego marca avisado', async () => {
  const b = falsa((sql) => (/SELECT folio, negocio, giro, pedido/.test(sql) ? [previo('zz99yy', 'logo del encabezado más grande')] : []));
  const avisos = [];
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  const id = await registrarPedido(filaPedido({ canal: 'chat', n, numero: 3, pedido: 'el logo del encabezado más grande', r: { ok: true, resumen: 'ok', cambios: [] } }),
    { q: b.q, avisar: async (fila, i, sug) => { avisos.push({ fila, i, sug }); await espera; return true; } });
  assert.equal(id, 41); // volvió aunque el aviso sigue "en camino"
  const upd = b.llamadas.find((l) => /SET sugerencia=/.test(l.sql));
  assert.deepEqual(upd.params.slice(0, 2), [41, 'generador']);
  await new Promise((r) => setImmediate(r));
  assert.equal(avisos[0].i, 41);
  assert.equal(avisos[0].sug.sugerencia, 'generador');
  soltar();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(b.llamadas.some((l) => /SET avisado=now\(\)/.test(l.sql)));
  // Si el aviso falla, el pedido igual queda.
  const c = falsa();
  assert.equal(await registrarPedido(filaPedido({ canal: 'chat', n, numero: 1, pedido: 'x y z' }), { q: c.q, avisar: async () => { throw new Error('telegram caído'); } }), 41);
});

test('el botón guarda la decisión de Sebastián y confirma qué pasó', async () => {
  const b = falsa((sql, p) => (/UPDATE prospeccion\.pedidos_operadora SET decision/.test(sql) ? [{ id: p[0], decision: p[1], negocio: 'La Trankera', giro: 'restaurante' }] : []));
  assert.equal(await atenderBotonPedido('ped:gen:12', { q: b.q }), 'Guardado: el pedido #12 va al generador (restaurante).');
  assert.equal(await atenderBotonPedido('ped:sitio:12', { q: b.q }), 'Guardado: el pedido #12 se queda solo en La Trankera.');
  const ups = b.llamadas.filter((l) => /SET decision/.test(l.sql)).map((l) => l.params);
  assert.deepEqual(ups, [[12, 'generador'], [12, 'sitio']]);
  assert.equal(await atenderBotonPedido('ref:aprobar:3', { q: b.q }), null); // los de plantillas siguen su camino
  assert.equal(await atenderBotonPedido('ped:gen:99', { q: falsa().q }), 'No encontré el pedido #99.');
});

test('el botón llega por el bot de Sebastián: solo de su chat, y contesta en Telegram', async () => {
  const { atenderTelegram } = await import('../src/generador/plantillas_ref.js');
  const antes = { ...process.env };
  const fetchAntes = globalThis.fetch;
  const llamadas = [];
  globalThis.fetch = async (url, o) => { llamadas.push({ metodo: String(url).split('/').pop(), cuerpo: JSON.parse(o.body) }); return { status: 200, json: async () => ({ ok: true, result: {} }) }; };
  Object.assign(process.env, { TELEGRAM_WEBHOOK_SECRET: 'sec', TELEGRAM_CHAT_ID: '123', TELEGRAM_BOT_TOKEN: 'x', PGCONNECT_TIMEOUT: '1' });
  try {
    assert.equal((await atenderTelegram({ callback_query: { id: 'c1', data: 'ped:gen:5', message: { chat: { id: 999 }, message_id: 1 } } }, 'sec')).motivo, 'chat');
    const r = await atenderTelegram({ callback_query: { id: 'c2', data: 'ped:gen:5', message: { chat: { id: 123 }, message_id: 7 } } }, 'sec');
    assert.equal(r.ok, true);
    assert.ok(r.pedido); // pasó por pedidos (aquí sin base: avisa que no pudo guardar)
    assert.deepEqual(llamadas.map((l) => l.metodo), ['answerCallbackQuery', 'sendMessage']);
    assert.equal(llamadas[1].cuerpo.reply_to_message_id, 7);
  } finally {
    globalThis.fetch = fetchAntes;
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
  }
});

// ---------------- 26-dic-2026: la misma instrucción no se repite en pedidos distintos ----------------
test('misma instrucción: los pedidos reales de Yesica del 23-dic se juntan y los distintos no', () => {
  const f = (pedido, numero = 1, resultado = 'aplicado', turno = 't1') => ({ pedido, numero, resultado, turno });
  const M = (a, b) => mismaInstruccion(a, b);
  const barb = "cambia 'Barbacoa deshebrada en plato de madera' por 'Barbacoa'", bowl = "quitar la palabra 'bowl' de todo el texto y de los atributos alt de las imágenes";
  const ali1 = "Agrega 'Alitas' al menú, en la misma sección donde están las hamburguesas y los combos, con un formato consistente (mismo estilo de tipografía, viñeta o separador que el resto del menú).";
  const ali2 = "Agrega 'Alitas' al menú, en la sección de platillos, justo después de 'Hamburguesas', con el mismo formato de viñeta y tipografía que los demás ítems.";
  const ali3 = "Agrega 'Alitas' al menú, en la sección de platillos, justo después de 'Hamburguesas'. Usa el mismo formato que los demás ítems (viñeta o elemento de lista, con estilo coherente).";
  const tres = "Cambia 'Hot dog con tocino' por 'Hot Dogs', 'Pasta con pollo empanizado y queso' por 'Pastas', y 'Hamburguesas' por 'Burguers'";
  // Se juntan
  assert.ok(M(f(barb), f(barb, 2)));
  assert.ok(M(f(barb, 1, 'no_aplicado'), f(`${barb} en el texto visible y en el atributo alt de la imagen correspondiente`, 1)));
  assert.ok(M(f(bowl), f("Quita la palabra 'bowl'", 3, 'aplicado', 't2')));
  assert.ok(M(f(ali1, 3, 'no_aplicado'), f(ali2, 3)), 'reintento con otras palabras en el mismo mensaje');
  assert.ok(M(f(ali2, 3, 'no_aplicado'), f(ali3, 3, 'no_aplicado', 't2')), 'reintento en el siguiente mensaje');
  assert.ok(M(f(tres), f(`${tres} en la sección de menú titulada 'Nuestro Menú'`, 6, 'aplicado', 't9')));
  assert.ok(M(f('En la propuesta 3 el logo más grande'), f('el logo más grande', 2)));
  // No se juntan
  assert.ok(!M(f(barb), f(bowl)));
  assert.ok(!M(f(barb), f("cambia 'Barbacoa' por 'Barbacoa deshebrada en plato de madera'")), 'al revés es otro pedido');
  assert.ok(!M(f(barb), f("cambia 'Barbacoa deshebrada en plato de madera' por 'Birria'")));
  assert.ok(!M(f("quita 'Alitas' del menú"), f("agrega 'Alitas' al menú")));
  assert.ok(!M(f('pon el botón de reservar del encabezado en rojo'), f('pon el botón de reservar del encabezado en azul', 1, 'aplicado', 't2')));
  assert.ok(!M(f('logo más grande', 1, 'no_aplicado'), f('pon el mapa abajo', 1)));
  assert.ok(!M(f("agrega 'Alitas'", 1, 'no_aplicado'), f("agrega 'Combos'", 1)));
  assert.ok(!M(f('pon el logo de la propuesta 3 en la portada'), f('pon el logo de la propuesta 4 en la portada')));
  assert.ok(!M(f(''), f('')));
});

test('se suma al pedido de la misma persona y el mismo negocio, dentro de 7 días', () => {
  const p = { id: 5, grupo: 4, folio: 'ab12cd', canal: 'editor', operadora: 'intiviso.lab@gmail.com', numero: 1, pedido: 'logo más grande', resultado: 'aplicado', creado: new Date() };
  const f = { ...p, id: undefined, numero: 2, creado: undefined };
  assert.equal(anteriorIgual(f, [p])?.id, 5);
  assert.equal(anteriorIgual({ ...f, canal: 'telegram', operadora: 'telegram:Yesica' }, [p])?.id, 5, 'Yesica por Telegram es la misma Yesica');
  assert.equal(anteriorIgual({ ...f, folio: 'zz99yy' }, [p]), null);
  assert.equal(anteriorIgual({ ...f, folio: null }, [{ ...p, folio: null }]), null);
  assert.equal(anteriorIgual({ ...f, canal: 'negocio' }, [p]), null);
  assert.equal(anteriorIgual({ ...f, operadora: 'telegram:Blanca' }, [p]), null);
  assert.equal(anteriorIgual(f, [{ ...p, creado: new Date(Date.now() - 8 * 864e5) }]), null);
});

test('aviso junto: si en otro mensaje lo pidió con algo más, se lee en su renglón', () => {
  const base = { canal: 'editor', operadora: 'intiviso.lab@gmail.com', folio: 'ab12cd', negocio: 'X', giro: 'g', letra: 'AG', plantilla: 'Estrellas', resultado: 'aplicado', liga: 'https://timewins.site/p/ab12cd/1' };
  const t = textoAviso(base, 9, { sugerencia: 'sitio', motivo: 'm' }, [{ ...base, numero: 1, turno: 'a', pedido: "cambia 'A' por 'B'" }, { ...base, numero: 2, turno: 'b', pedido: "cambia 'A' por 'B' y agrega el mapa" }, { ...base, numero: 3, turno: 'a', resultado: 'no_aplicado', resumen: 'no pude', pedido: "cambia 'A' por 'B'" }]);
  assert.match(t, /Propuesta 1, Estrellas \(AG\): ya quedó\n/);
  assert.match(t, /Propuesta 2, Estrellas \(AG\): ya quedó · lo pidió así: "cambia 'A' por 'B' y agrega el mapa"/);
  assert.match(t, /Propuesta 3, Estrellas \(AG\): no se pudo \(no pude\)/);
  assert.match(t, /Liga: https:\/\/timewins\.site\/p\/ab12cd\n/);
});

test('logDecididos solo lee: una línea por instrucción', async () => {
  const { logDecididos } = await import('../src/prospectos/pedidos.js');
  const { q, llamadas } = falsa((sql) => (/string_agg/.test(sql) ? [{ grupo: 3, decision: 'generador', canal: 'editor', folio: 'ab12cd', pedido: 'quita bowl', resultados: 'aplicado' }] : []));
  assert.equal((await logDecididos({ q })).length, 1);
  assert.match(llamadas.at(-1).sql, /^SELECT/);
});
