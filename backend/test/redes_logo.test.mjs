// Logo en el encabezado de las propuestas y redes de cada prospecto (13-dic-2026): sin base, sin red y sin modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ponerLogoEnHtml } from '../src/generador/logo_barra.js';
import { logoEnArchivo, urlFacebook, urlInstagram, ligasEnHtml, candidatosDe, validar, entradasDeRedes, enriquecer, parecido } from '../src/prospectos/redes_enriquecer.js';

const LOGO = 'https://x.test/logo.png';
const pagina = (barra) => `<!doctype html><html><head><title>t</title></head><body>${barra}<main>Café La Habana</main></body></html>`;

test('logo: va en la marca de la barra, no en la liga "Inicio" del menú', () => {
  const html = pagina('<header class="barra"><div class="in"><a class="bz-logo" href="#inicio"><span class="bz-marca"><b>Café La Habana &amp; Bar</b></span></a><nav><a href="#inicio">Inicio</a><a href="#menu">Menú</a></nav></div></header>');
  const r = ponerLogoEnHtml(html, { url: LOGO, nombre: 'Café La Habana' });
  assert.equal(r.ok, true);
  assert.equal(r.como, 'puesto');
  assert.equal((r.html.match(/logo-cliente" src/g) || []).length, 1);
  assert.match(r.html, /<nav><a href="#inicio">Inicio<\/a>/);
  assert.match(r.html, /<style id="logo-cliente">/);
  assert.ok(r.html.includes('<main>Café La Habana</main>'));
});

test('logo: sin marca en la barra se inserta al inicio; con imagen se respeta o se cambia', () => {
  const sin = ponerLogoEnHtml(pagina('<header class="barra"><details><summary>Menú</summary><nav><a href="#inicio">Inicio</a></nav></details></header>'), { url: LOGO, nombre: 'X' });
  assert.equal(sin.como, 'insertado');
  const con = pagina('<header><span class="nombre"><img class="logo" src="https://x.test/viejo.png" alt=""></span></header>');
  assert.equal(ponerLogoEnHtml(con, { url: LOGO }).como, 'ya_tenia');
  const cambio = ponerLogoEnHtml(con, { url: LOGO, reemplazar: true });
  assert.equal(cambio.como, 'cambiado');
  assert.ok(!cambio.html.includes('viejo.png'));
  assert.equal(ponerLogoEnHtml(con, { url: 'http://x.test/a.png' }).ok, false);
});

test('logo: el archivo de la propuesta se cambia y queda copia .orig', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'logo-'));
  const f = path.join(dir, 'A.html');
  const html = pagina('<header><a class="logo" href="#inicio">Café</a></header>');
  await fs.writeFile(f, html);
  const r = await logoEnArchivo(f, { url: LOGO, nombre: 'Café' });
  assert.equal((await logoEnArchivo(f, { url: 'https://x.test/otro.png', nombre: 'Café' })).como, 'ya_tenia');
  assert.equal(r.ok, true);
  assert.equal(await fs.readFile(`${f}.orig`, 'utf8'), html);
  assert.match(await fs.readFile(f, 'utf8'), /logo-cliente/);
});

test('redes: ligas normalizadas y las que enlaza su propia página', () => {
  assert.equal(urlFacebook('https://m.facebook.com/CafeLaHabanaMid/?ref=x'), 'https://www.facebook.com/CafeLaHabanaMid');
  assert.equal(urlFacebook('https://www.facebook.com/sharer/sharer.php?u=x'), null);
  assert.equal(urlFacebook('https://facebook.com/profile.php?id=123&sk=about'), 'https://www.facebook.com/profile.php?id=123');
  assert.equal(urlInstagram('@cafe.habana'), 'https://www.instagram.com/cafe.habana/');
  assert.equal(urlInstagram('https://instagram.com/p/abc'), null);
  const l = ligasEnHtml('<a href="https://www.facebook.com/plugins/like">x</a><a href="https://facebook.com/cafehabana">f</a><a href=\'https://www.instagram.com/cafehabana/?hl=es\'>i</a>');
  assert.deepEqual(l, { facebook: 'https://www.facebook.com/cafehabana', instagram: 'https://www.instagram.com/cafehabana/' });
  const c = candidatosDe({ web: 'https://www.facebook.com/cafehabana', redes: { instagram: { usuario: 'cafehabana' } } });
  assert.deepEqual(c, { facebook: 'https://www.facebook.com/cafehabana', instagram: 'https://www.instagram.com/cafehabana/', fuente: { facebook: 'google', instagram: 'prospeccion' } });
});

test('redes: solo se usan si es el mismo negocio', () => {
  const n = { nombre: 'Café La Habana', telefono: '(999) 928 6502', direccion: 'Calle 59 500, Centro, 97000 Mérida, Yuc.', web: null };
  const mismoTel = { negocio: { nombre: 'Otro nombre' }, contacto: { telefono: '+52 999 928 6502' } };
  assert.equal(validar(n, mismoTel).ok, true);
  const nombreYZona = { negocio: { nombre: 'Café La Habana Mérida', ciudad: 'Mérida, Yucatán' }, contacto: {} };
  assert.equal(validar(n, nombreYZona).ok, true);
  const soloNombre = { negocio: { nombre: 'Café La Habana', ciudad: 'Ciudad de México' }, contacto: {} };
  assert.equal(validar(n, soloNombre).ok, false);
  assert.equal(validar(n, soloNombre, { confiable: true }).ok, true);
  const otro = { negocio: { nombre: 'Tacos El Güero' }, contacto: { telefono: '5555555555' } };
  assert.equal(validar(n, otro, { confiable: true }).ok, false);
  assert.ok(parecido('Café La Habana', 'cafelahabana') >= 0.6);
});

test('blog: publicaciones con sustancia, sin repetir la misma en Facebook e Instagram', () => {
  const largo = 'Este fin de semana estrenamos nuestro desayuno yucateco con huevos motuleños, café de olla y pan dulce recién horneado. ¡Los esperamos!\n\n#merida #desayunos';
  const res = { publicaciones: [
    { fuente: 'instagram', id: 'i1', texto: largo, fecha: '2026-12-01T10:00:00.000Z', liga: 'https://www.instagram.com/p/i1/', fotos: ['https://x.test/1.jpg'] },
    { fuente: 'facebook', id: 'f1', texto: largo, fecha: '2026-12-01T11:00:00.000Z', liga: 'https://facebook.com/x/posts/1', fotos: [] },
    { fuente: 'facebook', id: 'f2', texto: 'Hoy abrimos 🎉', fecha: null, fotos: [] },
  ] };
  const e = entradasDeRedes(res);
  assert.equal(e.length, 1);
  assert.equal(e[0].origen, 'redes');
  assert.equal(e[0].origen_id, 'instagram:i1');
  assert.ok(!e[0].texto.includes('#merida'));
  assert.deepEqual(e[0].imagenes, ['https://x.test/1.jpg']);
  assert.match(e[0].titulo, /^Este fin de semana estrenamos/);
});

test('enriquecer: sin ligas busca en internet; si no coincide no usa nada', async () => {
  const n = { folio: 'zz2', nombre: 'Café La Habana', telefono: '9999286502', direccion: 'Centro, Mérida', opciones: [], entrevista_id: null };
  let pedidas = null;
  const deps = { ligasWeb: async () => ({}), buscar: async () => ({ facebook: 'https://www.facebook.com/otro' }),
    extraerFn: async (l) => { pedidas = l; return { id: 'x', resultado: { negocio: { nombre: 'Tacos El Güero' }, contacto: {}, publicaciones: [] } }; }, revisarLogo: async () => true };
  const r = await enriquecer(n, deps);
  assert.deepEqual(pedidas, { facebook: 'https://www.facebook.com/otro', instagram: null });
  assert.equal(r.estado, 'no_coincide');
  const nada = await enriquecer(n, { ...deps, buscar: async () => ({}) });
  assert.equal(nada.estado, 'sin_redes');
  const bien = await enriquecer(n, { ...deps, extraerFn: async () => ({ id: 'y', resultado: { negocio: { nombre: 'Café La Habana' }, contacto: { whatsapp: '529999286502' }, logo: { url: LOGO }, publicaciones: [] } }) });
  assert.equal(bien.estado, 'listo');
  assert.equal(bien.logo, LOGO);
  assert.deepEqual(bien.validado_por.includes('teléfono'), true);
});

test('ponerLogo del chat: si la plantilla no trae el nombre igual, usa la marca de la barra antes de editar con IA', async () => {
  const { ponerLogo, MARCA_LOGO } = await import('../src/prospectos/logo_propuestas.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'logo2-'));
  await fs.mkdir(path.join(dir, 'tk'));
  await fs.writeFile(path.join(dir, 'tk', 'A.html'), pagina('<header class="barra"><div class="in"><a class="cn-logo" href="#inicio"><span class="cn-marca">C. La Habana</span></a><nav><a href="#inicio">Inicio</a></nav></div></header>'));
  let editada = false;
  const r = await ponerLogo({ id: 1, folio: 'f', nombre: 'Café La Habana Restaurante & Bar', token: 'tk', opciones: [{ letra: 'A' }] }, LOGO, { dir, revisar: false, editar: async () => { editada = true; return { ok: false }; } });
  assert.equal(r.resultados[0].ok, true);
  assert.equal(editada, false);
  const html = await fs.readFile(path.join(dir, 'tk', 'A.html'), 'utf8');
  assert.ok(html.includes(`${MARCA_LOGO}="1"`));
  assert.match(html, /<nav><a href="#inicio">Inicio<\/a>/);
});

test('sin acceso a Apify no se da por revisado', async () => {
  const { apifySinAcceso } = await import('../src/prospectos/redes_enriquecer.js');
  assert.equal(apifySinAcceso({ avisos: ['Apify apify~facebook-pages-scraper 401: User was not found or authentication token is not valid'] }), true);
  assert.equal(apifySinAcceso({ avisos: ['logo: imagen muy chica'] }), false);
  const n = { folio: 'zz3', nombre: 'Pizza', opciones: [], entrevista_id: null, web: 'https://www.facebook.com/pizza' };
  const r = await enriquecer(n, { ligasWeb: async () => ({}), extraerFn: async () => ({ id: 'z', resultado: { negocio: { nombre: 'Pizza' }, contacto: {}, avisos: ['Apify x 401: authentication token is not valid'] } }) });
  assert.equal(r.estado, 'espera_apify');
});

test('sin saldo en Apify (402) el negocio espera en vez de quedar "sin datos", y se dice el motivo de verdad', async () => {
  // Korean Grill, 21-dic-2026: el 402 lo dejó en sin_datos y ya no se volvió a leer. El motivo decía "token" y la clave servía.
  const error = "Apify apify~facebook-pages-scraper 402: Your remaining usage of $0.00 this billing cycle isn't enough for this run. · Apify apify~facebook-posts-scraper 402: igual";
  const n = { folio: 'zz4', nombre: 'Pizza', opciones: [], entrevista_id: null, web: 'https://www.facebook.com/pizza' };
  const r = await enriquecer(n, { ligasWeb: async () => ({}), extraerFn: async () => ({ id: 'z', resultado: null, error }) });
  assert.equal(r.estado, 'espera_apify');
  assert.equal(r.motivo, "Apify apify~facebook-pages-scraper 402: Your remaining usage of $0.00 this billing cycle isn't enough for this run.");
});

test('pasarBlogs: lleva al sitio lo de redes y lo pendiente del chat, una vez', async () => {
  const { pasarBlogs, entradasPendientes } = await import('../src/prospectos/redes_enriquecer.js');
  const pend = [{ titulo: 'Nuevo pastel', texto: 'Ya tenemos pastel de tres leches.', imagen: 'https://x/a.jpg', permalink: 'https://instagram.com/p/1', fuente: 'instagram' }, { titulo: '', texto: 'nada' }];
  assert.equal(entradasPendientes(pend).length, 1);
  const sql = [];
  const q = async (s, a) => { sql.push([s, a]); return /SELECT id, folio/.test(s) ? { rows: [{ id: 7, folio: 'abc', redes_datos: { blog: [{ origen: 'redes', origen_id: 'facebook:1', titulo: 'T', texto: 'x' }] }, blog_pendiente: pend }] } : { rows: [] }; };
  let guardadas;
  const n = await pasarBlogs({ q, sitioDe: async () => 55, guardar: async (sitio, e) => { guardadas = [sitio, e]; return e.length; } });
  assert.equal(n, 2);
  assert.equal(guardadas[0], 55);
  assert.equal(guardadas[1][1].redes[0].url, 'https://instagram.com/p/1');
  assert.ok(sql.some(([s, a]) => /blog_sitio/.test(s) && a?.[1] === 55));
});

test('despertarApify: con la clave buena regresa a la fila los que esperaban; sin ella, no', async () => {
  const { despertarApify } = await import('../src/prospectos/redes_enriquecer.js');
  const hechas = [];
  const q = async (s) => { hechas.push(s); return /count/.test(s) ? { rows: [{ n: 4 }] } : { rows: [] }; };
  assert.equal(await despertarApify({ q, gasto: async () => ({ apify_leido: true }) }), 4);
  assert.ok(hechas.some((s) => /UPDATE/.test(s)));
  hechas.length = 0;
  assert.equal(await despertarApify({ q, gasto: async () => ({ apify_leido: false }) }), 0);
  assert.ok(!hechas.some((s) => /UPDATE/.test(s)));
});
