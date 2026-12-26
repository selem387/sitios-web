import test from 'node:test';
import assert from 'node:assert/strict';
import { origenDe, lugaresDe, cruzar, conteo } from '../src/prospectos/auditoria_fotos.js';

const html = `<header><img class="logo" src="https://x.mx/chat/archivos/logo.png"></header><main>
<section class="tb-crema" id="la-casa"><figure class="tb-vert"><img src="https://x.mx/chat/archivos/a.jpg?w=800" alt="Ensalada"></figure></section>
<section id="menu"><article class="pz-plato"><figure><img src="https://x.mx/chat/archivos/b.jpg" alt=""></figure><h3>Tacos &amp; más</h3></article></section></main>`;

test('origen: Google por la nota, redes por origen o nota, y lo demás del cliente', () => {
  assert.equal(origenDe({ nota: 'Foto de su ficha de Google Maps' }), 'google');
  assert.equal(origenDe({ clave: 'redes_x_1' }), 'redes');
  assert.equal(origenDe({ nota: 'Publicación de su Instagram' }), 'redes');
  assert.equal(origenDe({ clave: 'a1' }), 'cliente');
});

test('lugares: sección, casilla y nombre con que se presenta cada foto; el logo de la barra no cuenta', () => {
  const l = lugaresDe(html);
  assert.equal(l.length, 2);
  assert.deepEqual([l[0].seccion, l[0].casilla, l[0].nombre, l[0].alt], ['la-casa', 'tb-vert', '', 'Ensalada']);
  assert.deepEqual([l[1].seccion, l[1].nombre], ['menu', 'Tacos más']);
});

test('cruzar encuentra la foto por su original o por su recorte, sin importar el tamaño pedido', () => {
  const as = [{ id: 1, url: 'https://x.mx/chat/archivos/a.jpg' }, { id: 2, url: 'https://x.mx/o.jpg', analisis: { contenido: { url: 'https://x.mx/chat/archivos/b.jpg' } } }];
  assert.deepEqual(cruzar(lugaresDe(html), as).map((x) => x.asset?.id), [1, 2]);
});

test('conteo separa por origen y no cuenta como sin análisis las fotos apagadas', () => {
  const r = conteo([{ nota: 'Foto de su ficha de Google Maps', analisis: { version: 5, tipo: 'foto_local', calidad: 'buena', descripcion: 'abc', nombre: 'x' } },
    { origen: 'redes' }, { origen: 'redes', usar: false, nota: 'Promoción en su facebook' }]);
  assert.equal(r.google.con_nombre, 1);
  assert.deepEqual([r.redes.fotos, r.redes.sin_analisis, r.redes.apagadas, r.redes.apagadas_nota], [2, 1, 1, 1]);
});
