import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sinSpectral } from '../src/prospectos/sin_spectral.js';
import { validarPar } from '../src/generador/tipo_color.js';
import { paresTipograficos, parPorNombres, CATALOGO } from '../src/generador/fuentes.js';

test('los pares nuevos pasan la regla de contraste y legibilidad', () => {
  for (const [t, c] of [['Funnel Display', 'Funnel Sans'], ['Zalando Sans Expanded', 'Zalando Sans'], ['Ancizar Serif', 'Host Grotesk'], ['Parkinsans', 'Zalando Sans']]) {
    assert.equal(validarPar({ titulos: t, cuerpo: c }).ok, true, `${t} + ${c}`);
  }
});

test('el catálogo ya no ofrece Spectral', () => {
  assert.ok(!JSON.stringify(CATALOGO).includes('Spectral'));
  for (const estilo of Object.keys(CATALOGO)) for (const p of paresTipograficos({ estilo }) || []) assert.ok(!/spectral/i.test(`${p.titulos} ${p.cuerpo}`));
  assert.equal(parPorNombres({ titulos: 'Gabarito', cuerpo: 'Spectral' }).titulos, 'Parkinsans');
});

test('sinSpectral cambia nombre, letra de respaldo y liga de Google Fonts', () => {
  const html = `<link href="https://fonts.googleapis.com/css2?family=Gabarito:wght@400;700&family=Spectral:ital,wght@0,400;1,400&display=swap" rel="stylesheet"><style>:root{--ft:'Gabarito',sans-serif;--fc:'Spectral',serif}p{font-family:"Spectral", Georgia, serif}</style><p>Hola</p>`;
  const r = sinSpectral(html);
  assert.equal(r.cambio, true);
  assert.ok(!/Spectral|Gabarito/.test(r.html));
  assert.ok(r.html.includes("family=Parkinsans:wght@400;500;600;700&family=Zalando+Sans:wght@400;500;600;700&display=swap"));
  assert.ok(r.html.includes("--fc:'Zalando Sans',sans-serif"));
  assert.ok(r.html.includes('font-family:"Zalando Sans", Georgia, sans-serif'));
  assert.ok(r.html.includes('<p>Hola</p>'));
});

test('sinSpectral con Hanken pone Ancizar Serif con respaldo serif y deja igual lo que no tiene Spectral', () => {
  const r = sinSpectral(`<style>h1{font-family:'Spectral',serif}body{font-family:'Hanken Grotesk',sans-serif}</style>`);
  assert.ok(r.html.includes("h1{font-family:'Ancizar Serif',serif}"));
  assert.ok(r.html.includes("body{font-family:'Host Grotesk',sans-serif}"));
  const sin = '<style>body{font-family:"Hanken Grotesk",sans-serif}</style>';
  assert.deepEqual(sinSpectral(sin), { html: sin, cambio: false, mapa: null });
});
