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
