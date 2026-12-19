// Mare Que Burger AG (19-dic-2026): logo invisible sobre la portada oscura, frase repetida 3 veces, 7 rellenos por fotos
// repetidas, horario de 7 días y la etiqueta "Propuesta X" que tapaba el botón de WhatsApp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paginaEstrellas } from '../src/generador/opciones/estrellas/estrellas.js';
import { paginaAntojo } from '../src/generador/opciones/antojo/antojo.js';
import { lineasHorario } from '../src/generador/kit/horas.js';
import { conBarraBorrador } from '../src/generador/barra_borrador.js';

const f = (n, alt, tipo = 'foto_producto') => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt, nombre: alt, tipo });
const HORAS = 'lunes: Cerrado; martes: 14:00–22:00; miércoles: 14:00–22:00; jueves: 14:00–22:00; viernes: 14:00–22:00; sábado: 14:00–22:00; domingo: 14:00–22:00';
const SUB = 'Y las papas, crujientes y riquísimas, nada de aceitosas.';
// Pocas fotos y las mismas en el local y en los productos, como Mare Que Burger.
const reales = [f(1, 'Interior', 'foto_local'), f(2, 'Interior 2', 'foto_local'), f(3, 'Burger papel'), f(4, 'Burger bandeja'), f(5, 'Hot dog papel'), f(6, 'Burger humo'), f(7, 'Hot dog lento')];
const productos = [{ nombre: 'Hamburguesa con queso', img: 'https://x.test/4.jpg' }, { nombre: 'Hot dog con queso', img: 'https://x.test/5.jpg' }, { nombre: 'Papas', img: 'https://x.test/3.jpg' }, { nombre: 'Camarones', img: 'https://x.test/8.jpg' }, { nombre: 'Doble carne', img: 'https://x.test/6.jpg' }];
const d = {
  letra: 'AG', nombre: 'Mare Que Burger', fotosSl: reales, horarios: HORAS, tel: '999 367 6076', wa: 'https://wa.me/5299', email: 'hola@mare.test',
  textos: { titular: 'Hamburguesas que saben mejor', subtitulo: SUB, cta: 'Escríbenos por WhatsApp' },
  menu: { categorias: [{ nombre: 'Lo que ofrecemos', items: [{ nombre: 'Hamburguesas' }, { nombre: 'Hot dogs' }, { nombre: 'Papas' }] }], productos },
  logoBarra: '<img class="logo" src="https://x.test/logo.png" alt="Mare">',
  logoOscuro: '<span class="logo-placa sello" style="background:#FFFFFF"><img class="logo" src="https://x.test/logo.png" alt="Mare"></span>',
};

const srcs = (html) => [...html.replace(/<header[\s\S]*?<\/header>/, '').matchAll(/<img[^>]*src="([^"]+)"/g)].map((m) => m[1]);

test('AG: ninguna foto se repite y la galería tiene tantas columnas como fotos', () => {
  const html = paginaEstrellas(d);
  const s = srcs(html);
  assert.deepEqual(s.filter((x, i) => s.indexOf(x) !== i), [], 'sin fotos repetidas');
  const m = html.match(/class="eg-gal-fila" style="--n:(\d+);--nc:(\d+)"/);
  if (m) assert.equal((html.split('class="eg-gal-fila"')[1].split('</section>')[0].match(/<figure>/g) || []).length, Number(m[1]));
  assert.match(html, /class="eg-banda/, 'la banda "¿Se te antojó?" sigue aunque no quede foto');
});

test('AG: el subtítulo sale una sola vez', () => {
  const html = paginaEstrellas(d);
  assert.equal(html.split(SUB).length - 1, 1);
});

test('AG: horario agrupado', () => {
  const html = paginaEstrellas(d);
  assert.match(html, /Martes a domingo: 14:00–22:00/);
  assert.doesNotMatch(html, /miércoles: 14/);
});

test('AG: sobre la portada oscura va el logo para fondo oscuro y con la barra clara el normal', () => {
  const html = paginaEstrellas(d);
  assert.match(html, /<span class="eg-lg eg-lg-osc"><span class="logo-placa sello"/);
  assert.match(html, /<span class="eg-lg eg-lg-cla"><img class="logo"/);
  assert.match(html, /header\.barra\.solida \.eg-lg-osc\{display:none\}/);
});

test('AK: horario agrupado en "Date una vuelta"', () => {
  const html = paginaAntojo({ ...d, letra: 'AK' });
  assert.match(html, /Martes a domingo: 14:00–22:00/);
  assert.doesNotMatch(html, /miércoles: 14/);
});

test('lineasHorario deja tal cual un horario ya agrupado', () => {
  assert.deepEqual(lineasHorario('Lunes a viernes: 8:00–18:00; Sábado: 9:00–14:00'), ['Lunes a viernes: 8:00–18:00', 'Sábado: 9:00–14:00']);
  assert.deepEqual(lineasHorario(HORAS), ['Lunes: Cerrado', 'Martes a domingo: 14:00–22:00']);
});

test('muestra con "Pedir cambios": la etiqueta "Propuesta X" no tapa los botones', () => {
  const html = conBarraBorrador('<html><head></head><body><main>x</main><span class="etq">Propuesta AG</span></body></html>', { acciones: { cambios: '/p/x/1/editar' } });
  assert.match(html, /body>\.etq\{display:none!important\}/);
});

test('AG: el botón del menú en celular se ve sobre la portada oscura', () => {
  assert.match(paginaEstrellas(d), /header\.barra:not\(\.solida\) \.menu-btn\{color:#FFFFFF/);
});
