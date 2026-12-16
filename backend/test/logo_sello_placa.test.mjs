import { test } from 'node:test';
import assert from 'node:assert/strict';
import { logoHTML } from '../src/generador/kit/utiles.js';
import { paginaAntojo } from '../src/generador/opciones/antojo/antojo.js';

// 16-dic-2026 (Mare Que Burger): sello negro con letras caladas; en el pie oscuro de Cantina y Antojo no se veía.
const sello = { url: 'https://x/logo.png', tono: 'oscuro', mono: true, ancho: 400, alto: 400, opaco: 96 * 96 * 0.8 };

test('logo sello oscuro sobre fondo oscuro: va en placa clara redonda, sin pintarlo', () => {
  const h = logoHTML(sello, '#151311', '#FFFFFF', { alt: 'Mare' });
  assert.match(h, /class="logo-placa sello"/);
  assert.match(h, /background:#FFFFFF/);
  assert.match(h, /border-radius:50%/);
  assert.doesNotMatch(h, /filter:/);
  assert.match(h, /src="https:\/\/x\/logo\.png"/);
});

test('logo sello oscuro sobre fondo claro: tal cual', () => {
  const h = logoHTML(sello, '#FFFFFF', '#111111', { alt: 'Mare' });
  assert.equal(h, '<img class="logo" src="https://x/logo.png" alt="Mare">');
});

test('logo sello claro sobre fondo claro: placa oscura', () => {
  const h = logoHTML({ ...sello, tono: 'claro', ancho: 600, alto: 300, opaco: 96 * 48 * 0.9 }, '#FFFFFF', '#111111');
  assert.match(h, /background:#1C1714/);
  assert.match(h, /border-radius:14px/);
});

test('antojo: portada y pie (carbón) usan el logo pensado para fondo oscuro; la barra blanca el normal', () => {
  const html = paginaAntojo({ letra: 'AK', nombre: 'Mare', brief: { negocio: { nombre: 'Mare' } }, mat: { fotos: [] },
    logoBarra: '<img class="logo" src="https://x/logo.png" alt="Mare">',
    logoOscuro: '<span class="logo-placa sello"><img class="logo" src="https://x/logo.png" alt="Mare"></span>' });
  const pie = html.match(/<footer class="an-pie">[\s\S]*?<\/footer>/)[0];
  assert.match(pie, /logo-placa sello/);
  const portada = html.match(/<section class="an-portada"[\s\S]*?<\/section>/)[0];
  assert.match(portada, /logo-placa sello/);
  const barra = html.match(/<header class="an-barra">[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(barra, /logo-placa sello/);
});

test('cantina: barra y pie (fondo negro) usan el logo pensado para fondo oscuro', async () => {
  const { datosCantina } = await import('../src/generador/opciones/cantina/cantina.js');
  const D = datosCantina({ letra: 'AJ', nombre: 'Mare', brief: { negocio: { nombre: 'Mare' } }, mat: { fotos: [] },
    logoBarra: '<img class="logo" src="https://x/logo.png" alt="Mare">',
    logoOscuro: '<span class="logo-placa sello"><img class="logo" src="https://x/logo.png" alt="Mare"></span>' });
  assert.match(D.logo, /logo-placa sello/);
});

test('restaurantes: la plantilla le pasa a la opción el logo para fondo oscuro (camino de restaurantes, no solo el general)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/generador/restaurante/plantilla.js', import.meta.url), 'utf8');
  const llamada = src.slice(src.indexOf('opG.paginaRestaurante('), src.indexOf('paginaFicha({'));
  assert.match(llamada, /logoOscuro: mat\.logo\?\.url \? logoHTML\(mat\.logo, '#151311', '#FFFFFF'/);
  // Y con ese fondo, un sello negro sale en placa clara.
  assert.match(logoHTML(sello, '#151311', '#FFFFFF'), /background:#FFFFFF/);
});

test('cantina: "Visítanos" no repite el subtítulo de la portada (16-dic-2026, Mare Que Burger)', async () => {
  const { paginaCantina } = await import('../src/generador/opciones/cantina/cantina.js');
  const sub = 'Preparamos tu orden rápido para que la disfrutes al momento, sin perder sabor.';
  const html = paginaCantina({ letra: 'AJ', nombre: 'Mare', brief: { negocio: { nombre: 'Mare' } }, mat: { fotos: [] }, textos: { titular: 'Hola', subtitulo: sub } });
  assert.equal(html.split(sub).length - 1 <= 1, true);
  assert.match(html, /Te esperamos en Mare/);
});

test('logo negro de un color sobre fondo oscuro: queda blanco (brightness(100) dejaba el negro puro en negro)', () => {
  const h = logoHTML({ url: 'https://x/l.png', tono: 'oscuro', mono: true, ancho: 400, alto: 400, opaco: 96 * 96 * 0.3 }, '#151311', '#FFFFFF');
  assert.match(h, /filter:brightness\(0\) invert\(1\)/);
  assert.doesNotMatch(h, /brightness\(100\)/);
});

test('logo sin medidas (sin tono ni opaco) sobre fondo oscuro: también queda blanco', () => {
  assert.match(logoHTML({ url: 'https://x/l.png' }, '#151311', '#FFFFFF'), /invert\(1\)/);
});
