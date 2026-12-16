import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginaAntojo, datosAntojo } from '../src/generador/opciones/antojo/antojo.js';

// 16-dic-2026 (AK de Santa Albahaca): "(Casi) famosos" mostraba dos tarjetas iguales ("Bruschetta de salami y
// albahaca") y la galería dejaba huecos (6 fotos en 4 columnas) y metía recortes sin fondo.
const fotos = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ url: `https://x/f${i}.jpg`, alt: `f${i}`, tipo: 'foto', ...extra }));
const prods = (nombres) => nombres.map((nombre, i) => ({ img: `https://x/p${i}.png`, nombre, recortado: true }));
const base = (menuProds, n = 6) => ({ letra: 'AK', nombre: 'Santa Albahaca', ciudad: 'Mérida', brief: { negocio: { nombre: 'Santa Albahaca', giro: 'restaurante' } }, mat: { fotos: fotos(n) }, menu: { productos: menuProds } });

test('antojo: un platillo con el mismo nombre sale una sola vez', () => {
  const D = datosAntojo(base(prods(['Espagueti', 'Bruschetta de salami y albahaca', 'Panecillos', 'Bruschetta de Salami y  albahaca', 'Bebida rosa'])));
  const nombres = D.productosF.map((x) => x.nombre.toLowerCase().replace(/\s+/g, ' '));
  assert.equal(new Set(nombres).size, nombres.length);
  assert.equal(D.productosF.length, 4);
  const html = paginaAntojo(base(prods(['Espagueti', 'Bruschetta de salami y albahaca', 'Panecillos', 'Bruschetta de salami y albahaca', 'Bebida rosa', 'Agua', 'Café', 'Té', 'Pan'])));
  assert.equal((html.match(/<h3>Bruschetta de salami y albahaca<\/h3>/g) || []).length <= 1, true);
});

test('antojo: tarjetas y galería llenan todas sus filas en computadora y en celular', () => {
  for (let np = 0; np <= 12; np++) {
    for (let nf = 0; nf <= 14; nf += 1) {
      const html = paginaAntojo(base(prods(Array.from({ length: np }, (_, i) => `Platillo ${i}`)), nf));
      const t = html.match(/<div class="an-tarjetas n(\d)">([\s\S]*?)<\/div><\/section>/);
      if (t) {
        const k = (t[2].match(/<article/g) || []).length;
        assert.equal(Number(t[1]), k);
        const cols = k === 6 ? 3 : k;
        if (k > 1) { assert.equal(k % Math.min(cols, 3) === 0 || k % 2 === 0, true); assert.equal(k % 2, 0, `${np}/${nf}: ${k} tarjetas dejan hueco en celular`); }
      }
      const g = html.match(/<div class="an-gal n(\d)">([\s\S]*?)<\/div><\/section>/);
      if (g) {
        const k = (g[2].match(/<figure/g) || []).length;
        if (k > 1) {
          assert.equal(k % Number(g[1]), 0, `${np}/${nf}: ${k} fotos en ${g[1]} columnas dejan hueco en computadora`);
          assert.equal(k % 2, 0, `${np}/${nf}: ${k} fotos dejan hueco en celular`);
        }
        assert.doesNotMatch(g[2], /\/p\d+\.png/, 'la galería no usa recortes sin fondo');
      }
    }
  }
});

test('antojo: el CSS tiene columnas para 2 y 4 tarjetas y galería de 2 columnas en celular', () => {
  const html = paginaAntojo(base(prods(['A', 'B', 'C', 'D'])));
  assert.match(html, /\.an-tarjetas\.n2,\.an-tarjetas\.n4\{grid-template-columns:repeat\(2/);
  assert.match(html, /\.an-gal,\.an-gal\.n2,\.an-gal\.n3\{grid-template-columns:repeat\(2/);
});

// 16-dic-2026 (AK de Mare Que Burger): "Bolsas de entrega Mare Que Burger" salía como tarjeta de platillo.
test('antojo: lo que no es platillo no sale en las tarjetas; la foto pasa a las del negocio', () => {
  const nombres = ['Burger de carne con queso', 'Bolsas de entrega Mare Que Burger', 'Hot dog', 'Interior del local', 'Papas'];
  const D = datosAntojo({ ...base([]), mat: { fotos: [...fotos(2), ...nombres.map((nombre, i) => ({ url: `https://x/q${i}.jpg`, nombre, tipo: 'foto_producto' }))] }, menu: {} });
  assert.deepEqual(D.productosF.map((x) => x.nombre), ['Burger de carne con queso', 'Hot dog', 'Papas']);
  assert.ok(D.reales.some((x) => x.url === 'https://x/q1.jpg'));
  const html = paginaAntojo({ ...base([]), mat: { fotos: [...fotos(2), ...nombres.map((nombre, i) => ({ url: `https://x/q${i}.jpg`, nombre, tipo: 'foto_producto' }))] }, menu: {} });
  assert.doesNotMatch(html, /<h3>Bolsas de entrega/);
  assert.doesNotMatch(html, /<h3>Interior del local/);
});
