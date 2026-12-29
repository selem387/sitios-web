// Qué quiere ver primero el negocio, las publicaciones o el sitio (Sebastián, 29-dic-2026). El recorrido entero, por los dos caminos,
// está en mes_venta_pg.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
const { porPreguntar, primeroDe, pasosEnOrden, paginaPrimero } = await import('../src/prospectos/que_primero.js');
const n = { token: 't', folio: 'ab12cd', nombre: 'Café <Luna>', recorrido: { pedido_en: '2026-12-29T00:00:00Z' } };
const mes = { total: 30, fotos: ['https://x.mx/1.jpg?a=1&b=2', 'https://x.mx/2.jpg', 'https://x.mx/3.jpg', 'https://x.mx/4.jpg'] };

test('a quién se le pregunta', () => {
  assert.equal(porPreguntar(n), true); assert.equal(porPreguntar({ ...n, recorrido: null }), true, 'también al que tiene la liga de antes');
  assert.equal(porPreguntar({ ...n, wa_humano: true }), true, 'el que pidió verlas por WhatsApp va en la liga única');
  for (const x of [{ token: null }, { baja: true }, { pago_estado: 'pagado' }, { pago_estado: 'baja' }, { recorrido: { ...n.recorrido, eligio_en: 'x' } }, { recorrido: { ...n.recorrido, primero: 'pagina' } }, { recorrido: null, opcion_elegida: 2 }, { recorrido: null, wa_humano: true }]) assert.equal(porPreguntar({ ...n, ...x }), false, JSON.stringify(x));
  assert.equal(porPreguntar(null), false); assert.equal(primeroDe({ recorrido: { primero: 'otra' } }), null);
});
test('los pasos van en el orden que eligió', () => {
  const o = (p) => pasosEnOrden(p).map(([c]) => c).join(' ');
  assert.equal(o('publicaciones'), 'publicaciones pagina dominio plan');
  for (const p of ['pagina', null, undefined, 'otra']) assert.equal(o(p), 'pagina publicaciones dominio plan');
});
test('la pregunta: una pantalla, dos botones, sin decir cuántas páginas son', () => {
  const h = paginaPrimero((t, c, css) => `${css}${c}`, n, '', { mes, ops: [{ i: 3 }, { i: 1 }] });
  assert.match(h, /<h1>¿Qué prefieres ver primero\?<\/h1>/); assert.match(h, /Café &lt;Luna&gt;/); assert.ok(!/<Luna>/.test(h));
  assert.deepEqual([...h.matchAll(/name="que" value="(\w+)"/g)].map((x) => x[1]), ['publicaciones', 'pagina']); assert.equal((h.match(/action="\/r\/ab12cd\/primero"/g) || []).length, 2);
  assert.equal((h.match(/<img /g) || []).length, 3); assert.match(h, /1\.jpg\?a=1&amp;b=2/); assert.match(h, /\/p\/ab12cd\/3\?vista=1/, 'se asoma la primera que verá'); assert.match(h, /Varios diseños/);
  assert.match(paginaPrimero((t, c) => c, n, '', { mes, ops: [{ i: 1 }] }), /Un diseño hecho con tus fotos\./);
  assert.match(h, /background:#fff/); assert.match(h, /#385E94/); assert.ok(!/—|–/.test(h.replace(/<style.*?<\/style>/s, '')));
});
