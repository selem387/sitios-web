// Página "Negocios" (22-dic-2026): etapa, atraso y pantallas, sin base de datos. De punta a punta: negocios_pg.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { etapaDe, atraso, giroDe, conMas, paraPagina, LIMITE } from '../src/prospectos/negocios.js';
import { paginaNegocios, paginaAviso } from '../src/prospectos/negocios_pagina.js';
import { filaChat, esPrueba, folioNuevo } from '../src/prospectos/negocios_chat.js';
import { paginaEditor } from '../src/prospectos/editor.js';
import { selectorProspecto, volverA } from '../src/prospectos/rutas.js';
import { paginaChat } from '../src/chat/pagina.js';

const ahora = new Date('2026-12-22T18:00:00Z');
const hace = (d) => new Date(ahora - d * 86400e3 - 60e3);
const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: 'ABCDEF'[i], nombre: `Diseño ${i + 1}`, url: '' }));
const n = (x = {}) => ({ id: 1, folio: 'aaaa11', nombre: 'Café Tres Relojes', giro: 'restaurante', token: 't0ken', opciones: ops(6), ocultas: [], celular: '9991234567', ...x });
const et = (x, v = 6) => etapaDe(n(x), v, { ahora });

test('etapa: a Por enviar solo llegan los que pasaron por "Aprobar propuestas"', () => {
  assert.equal(et({ revision_estado: 'aprobada', revision_auto: 'aprobada' }).e, 'revisar', 'la revisión automática no basta');
  assert.equal(et({ propuestas_aprobadas_en: hace(1) }).e, 'listos');
  assert.equal(et({ propuestas_aprobadas_en: hace(1) }, 3).e, 'revisar', 'con menos de 4 hay que volver a verlas');
  assert.equal(et({ propuestas_aprobadas_en: hace(3), regenerado_en: hace(1) }).e, 'revisar', 'se rehicieron después de aprobarlas');
});
test('etapa: enviados, interesados, clientes, preparación y bajas', () => {
  assert.equal(et({ eligio: { opcion: 2, creado: hace(1) } }).e, 'revisar', 'sin haberle escrito, ese clic fue del equipo');
  const env = { enviado_en: hace(4), wa0: { estado: 'manual' } };
  assert.deepEqual([et(env).e, et(env).estado], ['enviados', 'No ha abierto la liga']);
  const v = new Date('2026-12-19T22:15:00Z');
  assert.equal(et({ ...env, abrio: v, veces: 1 }).estado, 'Abrió su liga el 19 de diciembre, 4:15 p.m.');
  assert.equal(et({ ...env, abrio: v, veces: 2 }).estado, 'Abrió su liga 2 veces, la primera el 19 de diciembre, 4:15 p.m.');
  // Envío de antes del 22-dic-2026, sin código: no se sabe quién la abrió.
  assert.equal(et({ ...env, abrio: null, abrio_sin: v, veces_sin: 2 }).estado, 'Se abrió su liga 2 veces, pero pudo ser alguien del equipo');
  assert.equal(et({ enviado_en: hace(4), wa0: { estado: 'sin_whatsapp' }, abrio: v, veces: 1 }).estado, 'No tiene WhatsApp: se le escribió por correo. Abrió su liga el 19 de diciembre, 4:15 p.m.');
  assert.equal(et({ enviado_en: hace(1), wa0: { estado: 'sin_whatsapp' }, medios: ['messenger', 'instagram'] }).estado, 'No tiene WhatsApp: se le escribió por Instagram y Messenger');
  assert.equal(et({ enviado_en: hace(1), wa0: null, medios: ['otro'] }).estado, 'No tiene WhatsApp: se le escribió por otro medio');
  assert.deepEqual([et({ ...env, eligio: { opcion: 2, creado: hace(1) } }).e, et({ ...env, eligio: { opcion: 2, creado: hace(1) } }).estado], ['interesados', 'Eligió la propuesta 2']);
  assert.equal(et({ ...env, respondio: hace(1) }).estado, 'Contestó');
  assert.equal(et({ pago_estado: 'liga_enviada' }).e, 'interesados');
  assert.equal(et({ pago_estado: 'pagado', suscripcion_estado: 'activa' }).estado, 'Suscripción activa');
  assert.equal(et({ pago_estado: 'pagado', suscripcion_estado: 'pago_fallido' }).mal, 'falló el cobro de este mes');
  assert.equal(et({ baja: true, ...env }).e, 'bajas');
  assert.deepEqual([et({}, 0).e, et({}, 0).fase], ['preparacion', 'nada']);
  assert.deepEqual([et({ token: null, estado: 'construyendo' }, 0).e, et({ token: null, estado: 'construyendo' }, 0).fase], ['preparacion', 'armando']);
  assert.equal(et({ generando_desde: new Date(ahora - 5 * 60e3) }).fase, 'armando');
  assert.equal(et({ generando_desde: hace(1) }).e, 'revisar', 'si un despliegue cortó la generación no se queda ahí para siempre');
});
test('el WhatsApp que ya va a salir solo se dice en la lista', () => {
  const x = et({ calentamiento: { estado: 'comentado', programado: '2026-12-22T17:10:00Z' } });
  assert.equal(x.e, 'revisar'); assert.match(x.estado, /^6 sitios\. Su WhatsApp sale solo el martes/);
  assert.match(et({ propuestas_aprobadas_en: hace(0), wa0: { estado: 'pendiente' } }).estado, /en la fila de salida/);
});
test('atraso: con su criterio a la vista y sin inventar fechas', () => {
  assert.deepEqual(LIMITE, { revisar: 2, listos: 1, enviados: 3, interesados: 1 });
  const a = (e, d, x = {}) => atraso({ e, desde: d === null ? null : hace(d), ...x }, { ahora }).tarde;
  assert.equal(a('revisar', 2), null, 'en el límite todavía no');
  assert.equal(a('revisar', 3), 'Atrasado: 3 días sin revisar, el límite es 2');
  assert.equal(a('listos', 2), 'Atrasado: 2 días sin enviar, el límite es 1');
  assert.equal(a('enviados', 4), 'Atrasado: 4 días sin respuesta, el límite es 3');
  assert.equal(a('interesados', 2), 'Atrasado: 2 días sin seguimiento, el límite es 1');
  assert.equal(a('revisar', null), null);
  assert.equal(a('preparacion', 30), null);
  assert.equal(a('clientes', 30, { mal: 'falló el cobro de este mes' }), 'Atrasado: falló el cobro de este mes');
});
test('cuándo salió su primer mensaje: el más viejo de sus canales, y si la fecha anotada no se entiende, cuando se guardó', async () => {
  const { salioEl } = await import('../src/prospectos/negocios.js'), s = (...salidas) => salioEl({ salidas })?.toISOString() || null, D = (d) => `2026-12-${d}T10:00:00.000Z`;
  assert.equal(s({ en: D(24), creado: D(24) }, { en: D(22), creado: D(25) }, { en: D(28), creado: D(20) }), D(22)); assert.equal(s({ en: null, creado: D(21) }), D(21)); assert.equal(s({ en: 'ayer', creado: D(23) }), D(23)); assert.equal(s(), null);
});
test('giro y teléfono', () => {
  assert.deepEqual(['restaurante', 'inmobiliaria', 'arquitectura', 'electricista', 'florería'].map((giro) => giroDe({ giro })), ['R', 'I', 'A', 'O', 'X']);
  assert.equal(conMas('529991234567'), '+52 999 123 4567'); assert.equal(conMas('525535753914'), '+52 55 3575 3914');
});
test('a la página no llegan correos, tokens ni datos de cobro', async () => {
  const x = await paraPagina(n({ correo: 'dueno@cafe.example', propuestas_aprobadas_en: hace(1), suscripcion_id: 'sub_1' }), { ahora });
  assert.doesNotMatch(JSON.stringify(x), /dueno@|t0ken|sub_1/);
  assert.equal(x.props.length, 6);
});
test('la página: solapas con nombre, siempre en claro, y un nombre raro no rompe nada', () => {
  const h = paginaNegocios({ items: [{ f: 'aaaa11', n: '</script><img src=x onerror=alert(1)>', g: 'R', e: 'revisar', d: 0, o: '', s: '6 sitios', tarde: null, p1: 1 }], cuenta: { email: 'equipo@ejemplo.com' } });
  assert.doesNotMatch(h, /<\/script><img/);
  for (const t of ['Por revisar', 'Por enviar', 'Enviados', 'Interesados', 'Clientes', 'Negocios con propuestas generadas', 'Editar sitios', 'Editar publicaciones', 'Sin publicaciones todavía', 'Enviar Propuestas', 'Info del negocio']) assert.ok(h.includes(t), t);
  assert.match(h, /href="\/chat\?nuevo=1"[^>]*>Nuevo negocio/);
  assert.doesNotMatch(h, /prefers-color-scheme|Mis páginas/);
  const js = [...h.matchAll(/<script(?![^>]*json)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  for (const s of js) assert.doesNotThrow(() => new Function(s));
  // "Info del negocio" (23-dic-2026; antes "Vista del negocio") va arriba de "Enviar Propuestas" (Sebastián, 05:32 UTC), en la fila y en la ficha.
  const c = js.join('\n');
  assert.match(c, /b\.e === 'listos' \? `<a class="b2" href="\$\{info\(b\)\}"[^`]*Info del negocio<\/a>` : ''\}\$\{accion\(b\)\}/);
  assert.ok(c.indexOf(`<a class="b2" href="\${info(b)}">Info del negocio</a>`) < c.indexOf(`waForm(b, 'enviar', 'Enviar Propuestas')`));
  assert.doesNotMatch(h, /Vista del negocio/);
  // Por revisar (23-dic-2026): dos columnas, sin el texto "Atrasado" en la fila; en las demás solapas sigue.
  assert.doesNotMatch(h, /Editar propuestas/);
  const rev = c.slice(c.indexOf('const filaRevisar'), c.indexOf('const fila = ')); assert.ok(rev.length > 100); assert.doesNotMatch(rev, /tarde/);
  assert.ok(rev.indexOf('accion(b)') < rev.indexOf('editaPub(b)'));
  assert.match(c.slice(c.indexOf('const fila = ')), /b\.tarde \?/);
  assert.match(paginaAviso('Ya <b>'), /Ya &lt;b&gt;/);
});
test('editor del equipo: aprobar, quitar, vista del negocio y volver a la lista; el del negocio no los trae', () => {
  const h = paginaEditor(n(), 1, { chat: [], etapa: 'revisar' });
  assert.match(h, /data-lista="aprobar">Aprobar propuestas/); assert.match(h, /data-a="quitar">Quitar propuesta/);
  assert.match(h, /\/p\/aaaa11\/1\?eq=1"[^>]*>Vista del negocio/); assert.match(h, /href="\/negocios">Volver a la lista/);
  assert.match(paginaEditor(n({ ocultas: [2, 3, 4] }), 2, { chat: [], etapa: 'revisar' }), /data-a="mostrar">Volver a mostrar[\s\S]*Quedan 3\. Cada negocio recibe por lo menos 4\.[\s\S]*data-lista="generar">Generar más propuestas/);
  assert.doesNotMatch(paginaEditor(n(), 1, { chat: [], etapa: 'enviados' }), /data-lista="aprobar">/);
  assert.doesNotMatch(paginaEditor(n(), 1, { negocio: true }), /Aprobar propuestas<|Quitar propuesta<|Volver a la lista/);
});
test('vista del negocio: la misma página, sin que sus botones hagan nada, y regresa a Por enviar', () => {
  const x = n({ propuestas_aprobadas_en: hace(1) });
  const h = selectorProspecto(x, '', { equipo: true, desdeLista: true });
  assert.match(h, /\/negocios#por-enviar">Volver a Por enviar/);
  assert.doesNotMatch(h, /href="\/w\/|href="\/baja\//);
  for (const m of h.matchAll(/href="\/p\/aaaa11\/[^"]*"/g)) assert.match(m[0], /eq=1/);
  const real = selectorProspecto(x, '');
  assert.match(real, /href="\/w\/aaaa11/); assert.doesNotMatch(real, /Vista del negocio|data-solo|eq=1/);
  for (let i = 1; i <= 6; i++) assert.ok(real.includes(`/p/aaaa11/${i}`), `aprobadas por el equipo: se ve la ${i}`);
});
test('los del chat: solapa, pruebas fuera y pláticas viejas fuera', () => {
  const urlSitio = (s) => `https://${s.dominio || s.slug + '.example'}/`;
  const f = (x) => filaChat({ id: 'x', usuario_id: 'web-abcdef123456', nombre: 'Galería', giro_texto: 'galería', actualizado: hace(1), ...x }, { ahora, giroDe, atraso, urlSitio });
  assert.equal(f({ propuestas: { opciones: ops(6) } }).e, 'revisar');
  assert.equal(f({ vivo: { dominio: 'g.example' } }).e, 'clientes');
  assert.equal(f({}).chat, '/chat?c=web-abcdef123456'); assert.equal(f({ usuario_id: 'tg-5' }).chat, '');
  assert.equal(f({ actualizado: hace(31) }), null); assert.equal(f({ nombre: null }), null);
  assert.ok(esPrueba({ usuario_id: 'web-prueba-1' })); assert.ok(esPrueba({ nombre: 'Inmobiliaria Demo' })); assert.ok(!esPrueba({ usuario_id: 'web-9f', nombre: 'La Demócrata' }));
  assert.match(folioNuevo(), /^[a-z0-9]{6}$/);
});
test('"Nuevo negocio" abre el chat con una conversación nueva y de ahí se vuelve a la lista', () => {
  const h = paginaChat();
  assert.match(h, /get\('nuevo'\) === '1'/); assert.match(h, /id="volverLista" href="\/negocios" hidden>Volver a la lista/);
});
test('después de entrar se regresa a Negocios', () => {
  const c = (path, method = 'GET') => ({ req: { path, method } });
  assert.equal(volverA(c('/negocios')), '/negocios'); assert.equal(volverA(c('/editor/aaaa11/2')), '/editor/aaaa11/2');
  assert.equal(volverA(c('/negocios/aaaa11/enviar', 'POST')), '/arranque');
});

test('la ficha dice de qué WhatsApp sale: el de Intiviso, el propio de la operadora o el que tenga abierto', async () => {
  const { saleDesde } = await import('../src/prospectos/negocios_pagina.js');
  assert.equal(saleDesde('525535753914', '+52 55 3575 3914'), 'WhatsApp de Intiviso (+52 55 3575 3914)');
  assert.equal(saleDesde('529991112233', '+52 55 3575 3914'), 'Tu WhatsApp (+52 99 9111 2233)');
  assert.equal(saleDesde(null, '+52 55 3575 3914'), 'El WhatsApp que tengas abierto');
});
