// 16-dic-2026 (Mare Que Burger): la AJ prometía "recoge en menos de 15 minutos" (dato que el negocio no dio) y ponía
// las bolsas de entrega en "Recién salido de la cocina".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sinPromesasInventadas, promesasInventadas } from '../src/generador/kit/promesas.js';
import { paginaCantina } from '../src/generador/opciones/cantina/cantina.js';

const sub = 'Ordena desde tu celular y recoge en menos de 15 minutos. Sin filas, sin espera, solo sabor al instante.';

test('promesa de tiempo que el negocio no dio: se quita la oración', () => {
  assert.equal(sinPromesasInventadas(sub, { negocio: { nombre: 'Mare' } }), 'Sin filas, sin espera, solo sabor al instante.');
});

test('promesa de tiempo que sí está en sus datos: se queda', () => {
  assert.equal(sinPromesasInventadas('Entrega en 30 min. Rico.', { nota: 'entregamos en 30 minutos' }), 'Entrega en 30 min. Rico.');
});

test('los horarios y otras cifras no cuentan como promesa de tiempo', () => {
  assert.deepEqual(promesasInventadas('Abrimos de 14:00 a 22:00, martes a domingo. 4 hamburguesas.', {}), []);
});

test('en un titular o botón se quita solo la frase', () => {
  assert.equal(sinPromesasInventadas('Tu orden lista en 10 minutos', {}, { modo: 'frase' }), 'Tu orden lista');
});

test('la generación de textos pasa por el filtro de promesas (titular, subtítulo, botón, diapositivas, info)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/generador/propuestas_html.js', import.meta.url), 'utf8');
  assert.match(src, /titular: sinProm\(v\.titular, 'frase'\), subtitulo: sinProm\(v\.subtitulo\), cta: sinProm\(v\.cta, 'frase'\)/);
  assert.match(src, /apoyo: sinProm\(x\?\.apoyo\)/);
  assert.doesNotMatch(src, /rapidez\/pickup/);
});

const f = (n, nombre, tipo = 'foto_producto') => ({ url: `https://x/${n}.jpg`, nombre, alt: nombre, tipo });
test('cantina: las bolsas de entrega no salen en "Recién salido de la cocina"', () => {
  const fotos = [f(1, 'Hamburguesa con papas'), f(2, 'Hot dog'), f(3, 'Bolsas de entrega Mare Que Burger'), f(4, 'Burger doble'),
    f(5, 'Hot dog con cebolla'), f(6, 'Papas especiadas'), f(7, 'Camarones'), f(8, 'Burger con tocino'), f(9, 'Malteada'), f(10, 'Nachos')];
  const html = paginaCantina({ letra: 'AJ', nombre: 'Mare', brief: { negocio: { nombre: 'Mare' }, confianza: { historia_corta: 'Abrimos en 2020.' } },
    mat: { hero: f(0, 'Interior del local', 'foto_local'), local: [], fotos }, textos: { titular: 'Hola', subtitulo: 'Rico' } });
  const seccion = (cls) => { const i = html.indexOf(`<section class="ca-sec ${cls}`); return i < 0 ? '' : html.slice(i, html.indexOf('</section>', i)); };
  assert.ok(seccion('ca-cocina').length > 20, 'hay mosaico');
  assert.doesNotMatch(seccion('ca-cocina'), /Bolsas de entrega/);
  assert.doesNotMatch(seccion('ca-pinta'), /Bolsas de entrega/);
  assert.match(seccion('ca-somos'), /x\/3\.jpg/, 'la foto se usa en Quiénes somos');
});

test('sin oficio inventado: "hecha a mano" o "ingredientes locales" solo si lo dicen sus datos (23-dic-2026, Osteria Piccoli)', async () => {
  const { sinPromesasInventadas, oficioInventado } = await import('../src/generador/kit/promesas.js');
  const fuente = { negocio: { nombre: 'Osteria Piccoli' }, confianza: { testimonios: [{ texto: 'Todo muy rico.' }] } };
  assert.equal(sinPromesasInventadas('Pasta hecha a mano, cada día', fuente, { modo: 'frase' }), '');
  assert.equal(sinPromesasInventadas('Espaguetis con salsas frescas y ingredientes locales. Todo preparado en Osteria Piccoli.', fuente), 'Todo preparado en Osteria Piccoli.');
  assert.deepEqual(oficioInventado('Pasta hecha a mano', { oferta: { texto: 'Nuestra pasta es hecha a mano' } }), []);
  assert.deepEqual(oficioInventado('Hamburguesas artesanales', { menu: [{ items: [{ nombre: 'Hamburguesa artesanal con queso' }] }] }), []);
  assert.equal(sinPromesasInventadas('Tu antojo italiano, servido ya', fuente, { modo: 'frase' }), 'Tu antojo italiano, servido ya');
});

test('una frase de una ronda anterior no cuenta como dato del negocio (23-dic-2026, Osteria Piccoli)', async () => {
  const fs = await import('node:fs/promises');
  const src = await fs.readFile(new URL('../src/generador/propuestas_html.js', import.meta.url), 'utf8');
  assert.match(src, /propuestas: undefined/);
});

test('los títulos de sección también pasan el filtro de oficio (23-dic-2026, Osteria Piccoli, Cantina)', async () => {
  const fs = await import('node:fs/promises');
  const src = await fs.readFile(new URL('../src/generador/propuestas_html.js', import.meta.url), 'utf8');
  assert.match(src, /for \(const k of \['destacados', 'categorias', 'visita'\]\)/);
  assert.match(src, /d\.secciones\[k\] = t/);
});

test('"postre casero" sin que sus datos lo digan se quita (23-dic-2026, Osteria Piccoli, Once)', async () => {
  const { sinPromesasInventadas, oficioInventado } = await import('../src/generador/kit/promesas.js');
  const fuente = { negocio: { nombre: 'Osteria Piccoli' }, oferta: { texto: 'Pasta, entradas y postres' } };
  assert.equal(sinPromesasInventadas('Empieza con una entrada y termina con un postre casero. Todo en un solo lugar.', fuente), 'Todo en un solo lugar.');
  assert.deepEqual(oficioInventado('Tortillas caseras', { menu: [{ items: [{ nombre: 'Tortillas caseras' }] }] }), []);
});
