import test from 'node:test';
import assert from 'node:assert/strict';
import { urlFacebook, urlInstagram, deFacebook, fotosDePosts, deInstagram } from '../src/fuentes.js';

test('ligas', () => {
  assert.equal(urlInstagram('@toolattemid'), 'https://www.instagram.com/toolattemid/');
  assert.equal(urlInstagram('https://www.instagram.com/toolattemid?igsh=abc'), 'https://www.instagram.com/toolattemid/');
  assert.equal(urlInstagram('instagram.com/p/xyz'), null);
  assert.equal(urlFacebook('m.facebook.com/ToolatteMerida/?ref=x'), 'https://www.facebook.com/ToolatteMerida');
  assert.equal(urlFacebook('https://www.facebook.com/profile.php?id=1000&sk=about'), 'https://www.facebook.com/profile.php?id=1000');
  assert.equal(urlFacebook('https://facebook.com/'), null);
});
test('facebook y posts', () => {
  const f = deFacebook({ title: 'Toolatte', categories: ['Page', 'Cafetería'], phone: '+52 999 1', email: 'a@b.mx', websites: ['https://instagram.com/toolattemid', 'https://wa.me/5219991234567'], profilePictureUrl: 'https://scontent.x/a.jpg', ratingOverall: 95, ratingCount: 40 });
  assert.equal(f.redes.instagram, 'https://www.instagram.com/toolattemid/');
  assert.equal(f.whatsapp, '5219991234567');
  assert.deepEqual(f.categorias, ['Cafetería']);
  const fotos = fotosDePosts([{ text: 'hola', media: [{ thumbnail: 'https://scontent.x/1.jpg?a=1' }, { photo_image: { uri: 'https://scontent.x/1.jpg?a=2' } }] }, { displayUrl: 'https://cdninstagram.com/2.jpg', videoUrl: 'https://x/v.mp4' }], 'fb');
  assert.equal(fotos.length, 2);
  const ig = deInstagram({ username: 'x', biography: 'pedidos wa.me/5219990000000 hola@x.mx', latestPosts: [] });
  assert.equal(ig.email, 'hola@x.mx');
  assert.equal(ig.whatsapp, '5219990000000');
});

test('publicaciones para el blog: texto con sustancia, fecha y liga', async () => {
  const { publicacionesDe } = await import('../src/fuentes.js');
  const p = publicacionesDe([
    { caption: 'Nuevo menú de temporada con ingredientes locales, pásate a probarlo esta semana.', timestamp: '2026-12-01T10:00:00Z', url: 'https://www.instagram.com/p/abc/', id: '1' },
    { caption: 'Hola', id: '2' },
  ], 'instagram');
  assert.equal(p.length, 1);
  assert.equal(p[0].clave, 'instagram:0');
  assert.equal(p[0].fecha, '2026-12-01T10:00:00.000Z');
  assert.equal(p[0].liga, 'https://www.instagram.com/p/abc/');
});

test('la fecha de una publicación de Facebook: viene en ISO y en segundos', async () => {
  const { publicacionesDe, destacadasDe, fechaDePost } = await import('../src/fuentes.js');
  const fb = { time: '2026-10-20T15:11:02.000Z', timestamp: 1792509062, url: 'https://www.facebook.com/x/posts/pfbid0', postId: '9', text: 'Te presentamos la nueva hamburguesa Yummy por solo $149, con papas.' };
  assert.equal(publicacionesDe([fb], 'facebook')[0].fecha, fb.time);
  assert.equal(destacadasDe([fb], 'facebook')[0].fecha, fb.time);
  assert.equal(fechaDePost({ timestamp: 1792509062 }), '2026-10-20T15:11:02.000Z', 'solo el número');
  assert.equal(fechaDePost({ takenAtTimestamp: 1792509062 }), '2026-10-20T15:11:02.000Z');
  for (const p of [{}, null, { timestamp: 0 }, { time: 'hace 3 días' }, { timestamp: 5 }, { time: '2099-01-01T00:00:00Z' }]) assert.equal(fechaDePost(p), null);
});
