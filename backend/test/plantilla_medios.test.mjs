// Pedazos de video y videos faltantes en las plantillas propias (28-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pedazo, conVideos, seccionBlog } from '../src/panel/plantilla_propia.js';

test('Range: pedazos de un archivo', () => {
  assert.deepEqual(pedazo('bytes=0-1', 100), { desde: 0, hasta: 1 });
  assert.deepEqual(pedazo('bytes=50-', 100), { desde: 50, hasta: 99 });
  assert.deepEqual(pedazo('bytes=-10', 100), { desde: 90, hasta: 99 });
  assert.deepEqual(pedazo('bytes=90-500', 100), { desde: 90, hasta: 99 });
  assert.equal(pedazo('bytes=100-', 100), false);
  for (const x of [null, '', 'bytes=-', 'bytes=0-1,5-6', 'items=0-1']) assert.equal(pedazo(x, 100), null);
});

test('Un video que no está de nuestro lado no deja un reproductor vacío', () => {
  assert.equal(conVideos('<p>a</p><figure class="video ancho" data-video="no-existe"><video></video></figure><p>b</p>', 'alesisfleitas'), '<p>a</p><p>b</p>');
});

test('La portada enseña tres entradas del blog, con texto escapado', () => {
  const h = seccionBlog([1, 2, 3, 4].map((n) => ({ slug: `n${n}`, titulo: `<b>${n}`, texto: 'x '.repeat(200), imagenes: [] })), '/s/x');
  assert.equal([...h.matchAll(/<article/g)].length, 3);
  assert.ok(h.includes('&lt;b&gt;1') && h.includes('href="/s/x/blog/n1"') && !h.includes('<img'));
});
