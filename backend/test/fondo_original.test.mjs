// Fotos de productos con su fondo (30-dic-2026): el generador no quita fondos y de cada PNG viejo se encuentra su foto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { escena, recorte } from './ayuda/fotos.mjs';

process.env.NODE_ENV = 'test';
const leer = (f) => fs.readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('el generador ya no pide quitar fondos ni pregunta qué foto se puede recortar', async () => {
  const src = (await leer('generador/materiales.js')).replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  assert.doesNotMatch(src, /v1\/sin-fondo|sinFondo\(|"aislable"/);
  assert.match(src, /aislable: false/);
  const { promptFoto } = await import('../src/generador/materiales.js');
  assert.doesNotMatch(promptFoto('Café X', ''), /aislable|sin fondo/i);
});

test('un producto sacado del menú va como foto completa, no como recorte flotando', async () => {
  const { productos } = await import('../src/generador/restaurante/plantilla.js');
  const p = productos({ fotos: [{ url: 'https://x/prod-1.jpg', alt: 'Latte', tipo: 'foto_producto', sin_fondo: null, recorte: true, ancho: 300, alto: 400 }] }, []);
  assert.equal(p[0].img, 'https://x/prod-1.jpg');
  assert.equal(p[0].recortado, false); assert.equal(p[0].recorte, true);
  const { fotosParejas } = await import('../src/generador/kit/filas_parejas.js');
  assert.equal(fotosParejas([{ url: 'a', recorte: true }, { url: 'b' }, { url: 'c' }]).length, 2, 'la galería sigue sin los recortes del menú');
});

test('encuentra de qué foto salió cada PNG: por su análisis, entre los recortes guardados o en el menú', async (t) => {
  const sharp = (await import('sharp')).default;
  const { mapaDeFotos, dondeCabe } = await import('../src/prospectos/fondo_original.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fo-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const foto = await escena(sharp, 900, 1200, 7), p1 = await escena(sharp, 320, 420, 11), p2 = await escena(sharp, 330, 400, 23), menu = await escena(sharp, 1000, 1400, 31), otra = await escena(sharp, 900, 1200, 99);
  await Promise.all([['foto1.jpg', foto], ['prod-a.jpg', p1], ['prod-b.jpg', p2], ['menu1.jpg', menu], ['otra1.jpg', otra],
    ['sinfondo-f1.png', await recorte(sharp, foto, { x: 211, y: 337, w: 460, h: 611 })], ['sinfondo-p1.png', await recorte(sharp, p1, { x: 31, y: 12, w: 250, h: 380 })],
    ['sinfondo-m1.png', await recorte(sharp, menu, { x: 603, y: 901, w: 210, h: 260 })], ['sinfondo-x1.png', await recorte(sharp, await escena(sharp, 500, 500, 5), { x: 20, y: 20, w: 400, h: 400 })]].map(([n, b]) => fs.writeFile(path.join(dir, n), b)));
  const r = await dondeCabe(await fs.readFile(path.join(dir, 'sinfondo-f1.png')), foto);
  assert.deepEqual([r.x, r.y], [211, 337]); assert.ok(r.dif < 1);
  const u = (n) => `https://a.mx/chat/archivos/${n}`;
  const assets = [
    { id: 1, entrevista_id: 'e1', url: u('foto1.jpg'), analisis: { tipo: 'foto_producto', contenido: { url: u('foto1.jpg') }, sin_fondo: { url: u('sinfondo-f1.png') } } },
    { id: 2, entrevista_id: 'e1', url: u('menu1.jpg'), analisis: { tipo: 'menu', contenido: { url: u('menu1.jpg') }, productos: [{ nombre: 'Latte', url: u('sinfondo-p1.png'), sin_fondo: true }, { nombre: 'Moka', url: u('sinfondo-m1.png'), sin_fondo: true }] } },
    { id: 3, entrevista_id: 'e2', url: u('otra1.jpg'), analisis: { tipo: 'foto_local', contenido: { url: u('otra1.jpg') } } },
  ];
  const cortes = [];
  const m = await mapaDeFotos(['sinfondo-f1.png', 'sinfondo-p1.png', 'sinfondo-m1.png', 'sinfondo-x1.png', 'sinfondo-borrado.png'], assets, { dir, guardar: async (img) => { const i = await img.jpeg().toBuffer({ resolveWithObject: true }); cortes.push(i.info); return { url: u('prod-nuevo.jpg'), ancho: i.info.width, alto: i.info.height }; } });
  assert.match(m.get('sinfondo-f1.png').url, /foto1\.jpg$/); assert.equal(m.get('sinfondo-f1.png').como, 'foto'); assert.equal(m.get('sinfondo-f1.png').ancho, 900);
  assert.match(m.get('sinfondo-p1.png').url, /prod-a\.jpg$/); assert.equal(m.get('sinfondo-p1.png').como, 'recorte');
  assert.match(m.get('sinfondo-m1.png').url, /prod-nuevo\.jpg$/); assert.ok(cortes[0].width > 210 && cortes[0].height > 260);
  assert.ok(m.get('sinfondo-x1.png').falta && !m.get('sinfondo-x1.png').url, 'si no está, no inventa otra');
  assert.ok(m.get('sinfondo-borrado.png').falta);
  // Solo sirve lo de su negocio: un recorte parecido guardado otro día, o la foto de otro negocio, no se toma.
  await fs.utimes(path.join(dir, 'prod-a.jpg'), 1.7e9, 1.7e9);
  await fs.writeFile(path.join(dir, 'sinfondo-o1.png'), await recorte(sharp, otra, { x: 100, y: 100, w: 400, h: 400 }));
  const m2 = await mapaDeFotos(['sinfondo-p1.png', 'sinfondo-o1.png'], assets, { dir });
  assert.ok(m2.get('sinfondo-p1.png').falta); assert.ok(m2.get('sinfondo-o1.png').falta, 'es de otro negocio');
  const m3 = await mapaDeFotos(['sinfondo-o1.png'], assets, { dir, deQuienes: () => ['e2'] });
  assert.match(m3.get('sinfondo-o1.png').url, /otra1\.jpg$/); assert.equal(m3.get('sinfondo-o1.png').como, 'foto');
  // Un vaso blanco liso cabe en cualquier foto blanca: no prueba nada.
  const blanco = await sharp({ create: { width: 500, height: 600, channels: 3, background: '#f4f2ee' } }).jpeg().toBuffer();
  await fs.writeFile(path.join(dir, 'blanco.jpg'), await sharp(blanco).linear(1, 3).jpeg().toBuffer()); await fs.writeFile(path.join(dir, 'sinfondo-liso.png'), await recorte(sharp, blanco, { x: 50, y: 50, w: 300, h: 400 }));
  const m4 = await mapaDeFotos(['sinfondo-liso.png'], [{ id: 9, entrevista_id: 'e9', url: u('blanco.jpg'), analisis: { tipo: 'foto_local' } }], { dir, deQuienes: () => ['e9'] });
  assert.ok(m4.get('sinfondo-liso.png').falta);
  await fs.writeFile(path.join(dir, 'prod-ajeno.jpg'), blanco); // el recorte blanco de otro negocio, guardado en el mismo minuto
  assert.ok((await mapaDeFotos(['sinfondo-liso.png'], [], { dir })).get('sinfondo-liso.png').falta);
  // Dos vasos iguales con distinto letrero: en promedio se parecen, pero no es la misma foto. Si falta la suya, no se pone la del otro.
  const latte = await escena(sharp, 600, 800, 41), moka = await sharp(latte).composite([{ input: await escena(sharp, 70, 70, 55), left: 270, top: 360 }]).jpeg({ quality: 95 }).toBuffer();
  await fs.writeFile(path.join(dir, 'moka.jpg'), moka); await fs.writeFile(path.join(dir, 'sinfondo-latte.png'), await recorte(sharp, latte, { x: 50, y: 60, w: 500, h: 680 }));
  const parecida = await dondeCabe(await fs.readFile(path.join(dir, 'sinfondo-latte.png')), moka); assert.ok(parecida.dif < 6 && parecida.peor > 12, `${parecida.dif} ${parecida.peor}`);
  const suyo = [{ id: 10, entrevista_id: 'e9', url: u('moka.jpg'), analisis: { tipo: 'foto_producto' } }];
  // Aunque la parecida vaya primero en la lista, gana la suya; también con el letrero repartido entre zonas.
  await fs.writeFile(path.join(dir, 'latte.jpg'), latte); await fs.writeFile(path.join(dir, 'moka2.jpg'), await sharp(latte).composite([{ input: await escena(sharp, 70, 70, 56), left: 215, top: 297 }]).jpeg({ quality: 95 }).toBuffer());
  const varias = ['moka2.jpg', 'moka.jpg', 'latte.jpg'].map((n, k) => ({ id: 20 + k, entrevista_id: 'e8', url: u(n), analisis: { tipo: 'foto_producto' } }));
  assert.match((await mapaDeFotos(['sinfondo-latte.png'], varias, { dir, deQuienes: () => ['e8'] })).get('sinfondo-latte.png').url, /latte\.jpg$/);
  // A medio borrar: casi todo translúcido, con el color tal cual o guardado oscurecido. Se encuentra igual.
  for (const oscuro of [false, true]) {
    const { data, info } = await sharp(await recorte(sharp, latte, { x: 50, y: 60, w: 500, h: 680 })).raw().toBuffer({ resolveWithObject: true });
    for (let k = 0; k < data.length; k += 4) if (data[k + 3]) { const al = 120 + ((k >> 2) % 60); data[k + 3] = al; if (oscuro) for (let c = 0; c < 3; c++) data[k + c] = Math.round((data[k + c] * al) / 255); }
    await fs.writeFile(path.join(dir, 'sinfondo-medio.png'), await sharp(data, { raw: info }).png().toBuffer());
    assert.match((await mapaDeFotos(['sinfondo-medio.png'], varias, { dir, deQuienes: () => ['e8'] })).get('sinfondo-medio.png').url || '', /latte\.jpg$/, `oscuro ${oscuro}`);
  }
  // La misma foto guardada otra vez con el color un poco distinto.
  await fs.writeFile(path.join(dir, 'latte3.jpg'), await sharp(latte).linear(0.93, 4).jpeg({ quality: 80 }).toBuffer());
  const m6 = (await mapaDeFotos(['sinfondo-latte.png'], [{ id: 30, entrevista_id: 'e7', url: u('latte3.jpg'), analisis: { tipo: 'foto_producto' } }, assets[2]], { dir, deQuienes: () => ['e7', 'e2'] })).get('sinfondo-latte.png');
  assert.match(m6.url || JSON.stringify(m6), /latte3\.jpg$/); assert.ok(m6.dif > 3);
  // De qué parte de la foto salió, y el encuadre abierto.
  const { ubicar, abrir, conEleccion } = await import('../src/prospectos/fondo_original.js');
  await sharp(latte).extract({ left: 200, top: 300, width: 180, height: 200 }).jpeg({ quality: 90 }).toFile(path.join(dir, 'prod-u.jpg'));
  const mu = new Map([['sinfondo-u.png', { url: u('prod-u.jpg'), ancho: 180, alto: 200 }], ['sinfondo-e.png', { url: u('moka.jpg'), ancho: 600, alto: 800 }]]);
  await ubicar(mu, varias, { dir, deQuienes: () => ['e8'] });
  const { de } = mu.get('sinfondo-u.png'); assert.equal(de.f, 'latte.jpg'); assert.ok(Math.abs(de.x * 600 - 200) < 2 && Math.abs(de.y * 800 - 300) < 2);
  assert.deepEqual([mu.get('sinfondo-e.png').de.w, mu.get('sinfondo-e.png').de.id], [1, 21]);
  const am = await abrir(mu.get('sinfondo-u.png'), { dir, guardar: async (img) => { const i = await img.jpeg().toBuffer({ resolveWithObject: true }); return { url: u('prod-am.jpg'), ancho: i.info.width, alto: i.info.height }; } });
  assert.deepEqual([am.ancho, am.alto], [306, 340]); assert.ok(am.de.x < de.x && am.de.y < de.y);
  await fs.writeFile(path.join(dir, 'sinfondo-u.png'), await recorte(sharp, latte, { x: 210, y: 310, w: 80, h: 180 })); mu.get('sinfondo-u.png').centro = undefined;
  await ubicar(mu, varias, { dir, deQuienes: () => ['e8'] });
  const [cx, cy] = mu.get('sinfondo-u.png').centro; assert.ok(Math.abs(cx - 50 / 180) < 0.02 && Math.abs(cy - 0.5) < 0.02, `${cx} ${cy}`);
  const { cortar } = await import('../src/prospectos/fondo_original.js');
  const co = await cortar(mu.get('sinfondo-u.png'), [0.5, 0, 0.5, 0.5], { dir, guardar: async (img) => { const i = await img.jpeg().toBuffer({ resolveWithObject: true }); return { url: u('prod-co.jpg'), ancho: i.info.width, alto: i.info.height }; } });
  assert.deepEqual([co.ancho, co.alto], [90, 100]); assert.ok(co.de.x > de.x);
  assert.match(conEleccion({ ...mu.get('sinfondo-u.png'), amplia: am }, 'amplia').url, /prod-am/); assert.equal(conEleccion(mu.get('sinfondo-u.png'), 'relleno').relleno, true);
  // Un PNG cortado no detiene a los demás.
  await fs.writeFile(path.join(dir, 'sinfondo-roto.png'), (await fs.readFile(path.join(dir, 'sinfondo-latte.png'))).subarray(0, 900));
  const m5 = await mapaDeFotos(['sinfondo-roto.png', 'sinfondo-latte.png', 'sinfondo-f1.png'], [...suyo, assets[0]], { dir, deQuienes: () => ['e9'] });
  assert.ok(m5.get('sinfondo-roto.png').falta); assert.ok(m5.get('sinfondo-latte.png').falta); assert.match(m5.get('sinfondo-f1.png').url, /foto1/);
});

test('cambia el PNG por su foto en la página: mismo lugar y textos, sin el estilo de recorte flotando', async () => {
  const { conFondoOriginal } = await import('../src/prospectos/fondo_original.js');
  const u = (n) => `https://w.mx/chat/archivos/${n}`;
  const h = `<head><link rel="preload" as="image" href="${u('sinfondo-a.png')}?w=800"><script type="application/ld+json">{"image":"https:\\/\\/w.mx\\/chat\\/archivos\\/sinfondo-a.png"}</script></head><body><h1>Textos de Yesica</h1><figure class="fp-pf recorte"><img class="fp-pimg ca-rec" src="${u('sinfondo-a.png')}?w=1200" srcset="${u('sinfondo-a.png')}?w=480 480w, ${u('sinfondo-a.png')}?w=800 800w" alt="Latte" width="100" height="200"></figure><div class="ph"><img src="${u('sinfondo-b.png')}" alt="B"></div><img src="${u('foto-b.jpg')}" alt="x"><img src="${u('logo-1.png')}"><img src="${u('sinfondo-z.png')}"></body>`;
  const mapa = new Map([['sinfondo-a.png', { url: u('foto-a.jpg'), ancho: 900, alto: 1200 }], ['sinfondo-b.png', { url: u('foto-b.jpg'), ancho: 5, alto: 6 }], ['sinfondo-z.png', { falta: 'no' }]]);
  const r = conFondoOriginal(h, mapa);
  assert.doesNotMatch(r.html, /sinfondo-[ab]\.png|ca-rec|fp-pf recorte/);
  assert.match(r.html, /<h1>Textos de Yesica<\/h1>/); assert.match(r.html, /logo-1\.png/);
  assert.match(r.html, /foto-a\.jpg\?w=1200" srcset="https:\/\/w\.mx\/chat\/archivos\/foto-a\.jpg\?w=480 480w, https:\/\/w\.mx\/chat\/archivos\/foto-a\.jpg\?w=800 800w" alt="Latte" width="900" height="1200"/);
  assert.match(r.html, /"image":"https:\\\/\\\/w\.mx\\\/chat\\\/archivos\\\/foto-a\.jpg"/);
  assert.match(r.html, /<div class="ph foto">/);
  assert.deepEqual([r.repetidas, r.faltan], [['sinfondo-b.png'], ['sinfondo-z.png']]);
  assert.match(r.html, /sinfondo-z\.png/, 'sin original no se adivina');
});

test('ninguna foto se repite y el platillo con nombre se queda con la suya', async () => {
  const { conFondoOriginal, comparten, casiIgual } = await import('../src/prospectos/fondo_original.js');
  const u = (n) => `https://w.mx/chat/archivos/${n}`;
  const mapa = new Map([['sinfondo-a.png', { url: u('foto-a.jpg'), ancho: 900, alto: 1200 }], ['sinfondo-b.png', { url: u('foto-b.jpg'), ancho: 5, alto: 6 }]]);
  const h = `<head></head><body><section id="portada"><img src="${u('foto-a.jpg')}" width="9" height="9"></section><section id="menu"><ul><li><img src="${u('sinfondo-a.png')}" alt="Latte"><h3>Latte</h3></li><li><img src="${u('sinfondo-b.png')}" alt="Moka $1 y $&"><h3>Moka</h3><p>$45</p></li></ul></section></body>`;
  const r = conFondoOriginal(h, mapa);
  assert.match(r.html, /id="portada"><img src="https:\/\/w\.mx\/chat\/archivos\/foto-a\.jpg" width="9" height="9"><\/section>/, 'la portada no se toca');
  assert.match(r.html, /<li><span class="foto-pendiente"[\s\S]*<h3>Latte/, 'la que ya salía: relleno');
  assert.match(r.html, /<li><img src="https:\/\/w\.mx\/chat\/archivos\/foto-b\.jpg" alt="Moka \$1 y \$&" data-con-fondo="1"><h3>Moka<\/h3><p>\$45<\/p><\/li>/);
  // Dos recortes de casi el mismo pedazo de una foto en dos platillos: el primero se la queda; al otro no se le pone la de otro platillo.
  const dos = conFondoOriginal(h.replace(/<section id="portada">.*?<\/section>/, ''), mapa, { misma: (a, b) => a === b || /foto-[ab]/.test(a + b) });
  assert.match(dos.html, /foto-a\.jpg" alt="Latte/); assert.match(dos.html, /<li><span class="foto-pendiente"[\s\S]*<h3>Moka/); assert.deepEqual(dos.repetidas, ['sinfondo-b.png']);
  // El encuadre abierto de un platillo se parece a otro que ya sale: vuelve al suyo antes que quedarse sin foto.
  const abierta = new Map([['sinfondo-a.png', mapa.get('sinfondo-a.png')], ['sinfondo-b.png', { url: u('foto-a2.jpg'), centro: [0.2, 0.5], sinAbrir: { url: u('foto-b.jpg'), centro: [0.9, 0.5] } }]]);
  const vuelve = conFondoOriginal(h.replace(/<section id="portada">.*?<\/section>/, ''), abierta, { misma: (a, b) => a === b || /foto-a2?\.jpg.*foto-a2?\.jpg/.test(a + b) });
  assert.match(vuelve.html, /foto-b\.jpg" alt="Moka[^>]*style="object-position:100% 50%"/); assert.deepEqual(vuelve.repetidas, []);
  const [mesa, uno, otro] = [[0, 0, 1, 1], [0.1, 0.1, 0.7, 0.7], [0.15, 0.1, 0.7, 0.7]].map(([x, y, w, h]) => ({ id: 1, x, y, w, h }));
  assert.equal(casiIgual(mesa, uno), false, 'un acercamiento a la mesa'); assert.equal(casiIgual(uno, otro), true, 'dos recortes del mismo platillo'); assert.equal(casiIgual(mesa, mesa), true);
  // En un lugar de adorno (portada sin el nombre del platillo) entra otra foto del negocio que no salga; donde dice el nombre, no.
  const libres = [{ url: u('foto-a.jpg') }, { url: u('foto-l.jpg'), ancho: 700, alto: 500, alt: 'El "patio"' }];
  const ado = conFondoOriginal(`<head></head><section><img src="${u('sinfondo-a.png')}" alt="Latte"><h1>Ven a comer</h1></section><section><img src="${u('foto-a.jpg')}"><img src="${u('sinfondo-b.png')}" alt="Moka"></section>`, mapa, { libres });
  assert.match(ado.html, /<section><img src="[^"]*foto-l\.jpg" alt="El &quot;patio&quot;"[^>]*><h1>/); assert.deepEqual(ado.repetidas, []); assert.doesNotMatch(ado.html, /foto-pendiente/);
  const oso = conFondoOriginal(`<head></head><section><img src="${u('sinfondo-a.png')}" alt="Latte"><h1>Ven a comer</h1></section><section><img src="${u('foto-a.jpg')}"><img src="${u('foto-o.jpg')}" alt="Bebida fría con donut de oso"></section>`, mapa,
    { libres: [{ url: u('foto-oso.jpg'), alt: 'Bebida fría con crema batida, cacao y un donut en forma de oso' }, { url: u('foto-l.jpg'), alt: 'Patio con plantas' }] });
  assert.match(oso.html, /<section><img src="[^"]*foto-l\.jpg"/); assert.doesNotMatch(oso.html, /foto-oso/); // otra toma de lo que ya sale no entra
  const nom = conFondoOriginal(`<head></head><section><img src="${u('sinfondo-a.png')}" alt="Latte"><div><b>Pide tu latte</b></div></section><img src="${u('foto-a.jpg')}">`, mapa, { libres });
  assert.doesNotMatch(nom.html, /foto-l/); assert.match(nom.html, /foto-pendiente/);
  // Sin fotos libres, la portada toma una de la galería (la de forma más parecida) y el relleno queda en la galería.
  const gal = Array.from({ length: 8 }, (_, i) => `<figure><img src="${u(`foto-g${i}.jpg`)}?w=640" alt="${i === 3 ? 'Letrero &#39;Uno&#39;' : `Plato ${i}`}" width="${i === 3 ? 600 : 800}" height="${i === 3 ? 800 : 600}"></figure>`).join('');
  const pre = conFondoOriginal(`<head></head><section><img src="${u('sinfondo-a.png')}?w=900" alt="Latte" width="300" height="420"><h1>Ven</h1></section><section><img src="${u('foto-a.jpg')}"></section><section><div>${gal}</div></section>`, mapa, {});
  assert.match(pre.html, /<section><img src="[^"]*foto-g3\.jpg\?w=900" alt="Letrero 'Uno'"[^>]*><h1>/);
  assert.equal((pre.html.match(/data-relleno-foto role="img"/g) || []).length, 1); assert.match(pre.html, /<figure><span class="foto-pendiente"[^>]*><img src="[^"]*foto-g3\.jpg/); assert.deepEqual(pre.repetidas, []);
  // A se parece a B y B a C, pero A no a C: nunca quedan a la vista dos que se parecen, ni se pierde una distinta.
  const tres = new Map(['a', 'b', 'c'].map((x) => [`sinfondo-${x}.png`, { url: u(`foto-${x}.jpg`) }])), parecen = (a, b) => a === b || Math.abs(a.charCodeAt(5) - b.charCodeAt(5)) === 1;
  const suelta = (x) => `<section><img src="${u(`sinfondo-${x}.png`)}"></section>`, conNom = (x) => `<li><img src="${u(`sinfondo-${x}.png`)}"><h3>${x}</h3></li>`;
  assert.deepEqual(conFondoOriginal(suelta('a') + conNom('b') + conNom('c'), tres, { misma: parecen }).repetidas, ['sinfondo-c.png', 'sinfondo-a.png']);
  assert.deepEqual(conFondoOriginal(suelta('b') + conNom('a') + conNom('c'), tres, { misma: parecen }).repetidas, ['sinfondo-b.png']);
  const sinEncuadre = conFondoOriginal(h, new Map([['sinfondo-b.png', { ...mapa.get('sinfondo-b.png'), relleno: true }], ['sinfondo-a.png', mapa.get('sinfondo-a.png')]])).html;
  assert.match(sinEncuadre, /<li><span class="foto-pendiente"[\s\S]*<h3>Moka/);
  assert.equal(comparten({ id: 1, x: 0, y: 0, w: 1, h: 1 }, { id: 2, x: 0, y: 0, w: 1, h: 1 }), 0); assert.equal(comparten({ id: 1, x: 0, y: 0, w: 0.5, h: 1 }, { id: 1, x: 0, y: 0, w: 1, h: 1 }), 0.5);
  // La misma foto recortada en dos lugares ya se repetía: no la rehace este cambio. Y otra pasada no mueve nada.
  assert.equal(conFondoOriginal(r.html, mapa).html, r.html);
});

test('un archivo que falla no detiene a los demás, y se puede deshacer', async (t) => {
  const { cambiarPaginas, restaurar } = await import('../src/prospectos/fondo_original.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fo2-')), respaldo = path.join(dir, 'resp'), props = path.join(dir, 'p');
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const pag = '<body><img src="https://w.mx/chat/archivos/sinfondo-a.png"></body>', mapa = new Map([['sinfondo-a.png', { url: 'https://w.mx/chat/archivos/foto-a.jpg' }]]);
  for (const k of ['uno', 'dos', 'tres']) { await fs.mkdir(path.join(props, k), { recursive: true }); await fs.writeFile(path.join(props, k, 'AG.html'), pag); }
  const r = await cambiarPaginas(props, mapa, { respaldo, opciones: async (x) => { if (x === 'dos') throw new Error('disco'); return {}; } });
  assert.equal(r.cambiadas, 2); assert.equal(r.errores.length, 1); assert.match(r.errores[0], /^dos\/AG\.html: disco/);
  assert.match(await fs.readFile(path.join(props, 'tres', 'AG.html'), 'utf8'), /foto-a/); assert.deepEqual(await fs.readdir(path.join(props, 'dos')), ['AG.html']);
  assert.equal(await restaurar(props, { respaldo }), 2); assert.equal(await fs.readFile(path.join(props, 'uno', 'AG.html'), 'utf8'), pag);
});

test('dos fotos que a la vista son la misma: se queda una y en la otra va el relleno, solo donde salen las dos', async () => {
  const { sinParecidas } = await import('../src/prospectos/fondo_original.js');
  const x = { alt: 'Bebida con donut', queda: 'Bebida fría' }, img = (a) => `<figure><img src="https://w.mx/chat/archivos/${a.length}.jpg" alt="${a}" data-con-fondo="1"></figure>`;
  const h = sinParecidas(`<head></head><section>${img('Bebida con donut')}${img('Bebida fría')}${img('Bebida con donut de oso')}</section>`, x);
  assert.equal((h.match(/data-relleno-foto role="img"/g) || []).length, 2); assert.match(h, /alt="Bebida fría" data-con-fondo/); assert.match(h, /foto-pendiente-css/);
  assert.equal(sinParecidas(h, x), h); // otra vez no cambia nada
  const sola = `<head></head>${img('Bebida con donut')}`; assert.equal(sinParecidas(sola, x), sola);
});
