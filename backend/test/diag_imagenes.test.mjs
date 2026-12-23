import test from 'node:test';
import assert from 'node:assert/strict';
import { perdidas, sinDireccion, falla } from '../src/prospectos/diag_imagenes.js';

const h = (...us) => `<body>${us.map((u) => `<figure><img src="${u}" alt=""></figure>`).join('')}</body>`;
test('dice qué fotos se perdieron con un cambio, sin contar el tamaño pedido', () => {
  assert.deepEqual(perdidas(h('https://a.mx/1.jpg?w=800', 'https://a.mx/2.jpg'), h('https://a.mx/1.jpg?w=400')), ['https://a.mx/2.jpg']);
  assert.deepEqual(perdidas(h('https://a.mx/1.jpg'), h('https://a.mx/1.jpg')), []);
});
test('encuentra las <img> sin dirección que sirva y deja en paz las buenas y las de un script', () => {
  assert.equal(sinDireccion('<img alt="x"><img src="" ><img src="…"><img src="https://a.mx/1.jpg" alt="a > b"><img src="/x.png"><script>"<img>"</script>').length, 3);
});
test('una foto carga, contesta error o no contesta', async () => {
  const local = () => null, r = (ok, status) => async () => ({ ok, status, body: null });
  assert.equal(await falla('https://a.mx/1.jpg', { local, pedir: r(true, 206) }), null);
  assert.equal(await falla('https://a.mx/1.jpg', { local, pedir: r(false, 404) }), 'contesta 404');
  assert.match(await falla('https://a.mx/1.jpg', { local, pedir: async () => { throw new TypeError('x'); } }), /no contesta/);
  assert.equal(await falla('https://a.mx/1.jpg', { local: () => '/no/existe.jpg' }), 'no está en el disco');
});
