// Contenido administrable completo (9-dic-2026, caso La Trankera): platillos con foto y destacado, textos fijos,
// nombres de fotos recortadas y ediciones libres que ya no tocan textos. Sin base ni red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sembrarMenu, menuEscrito, destacadosDeMenu, conservarFotosMenu, conInfoFotos, textosEditables, aplicarTextos, editaContenido, textosVisibles, SECCION_SOLO_DESTACADOS } from '../src/panel/contenido_extra.js';
import { productos } from '../src/generador/restaurante/plantilla.js';
import { limpiarSeccion } from '../src/panel/sitios.js';

const mat = () => ({
  menu_texto: [
    { seccion: 'Hamburguesas', origen: 'menu', items: [{ nombre: 'BURGUER TRANKERA', precio: '180', descripcion: 'Queso, chistorra' }, { nombre: 'BURGUER ESPECIAL', precio: '145', descripcion: '' }] },
    { seccion: 'Cortes', items: [{ nombre: 'Arrachera para 2 personas', precio: '$390', descripcion: '' }] },
  ],
  fotos: [
    { url: 'https://x/a.jpg', alt: 'Arrachera para 2 personas', tipo: 'foto_producto', sin_fondo: 'https://x/a.png', recorte: true, ancho: 400, alto: 600 },
    { url: 'https://x/b.jpg', alt: 'Tortas', tipo: 'foto_producto', sin_fondo: 'https://x/b.png', recorte: true, ancho: 300, alto: 300 },
    { url: 'https://x/c.jpg', alt: 'Plato servido', nombre: 'Hamburguesa con queso', tipo: 'foto_producto', ancho: 800, alto: 800 },
    { url: 'https://x/local.jpg', alt: 'Local', tipo: 'foto_local' },
  ],
});

test('sembrar el menú deja "Lo más pedido" y el menú escrito idénticos a los que arma la IA', () => {
  const m = mat();
  const antes = productos(m, m.menu_texto);
  const menu = sembrarMenu(m);
  assert.equal(menu.v, 2);
  assert.deepEqual(destacadosDeMenu(menu), antes);
  assert.deepEqual(menuEscrito(menu), m.menu_texto.map((s) => ({ seccion: s.seccion, items: s.items })));
  // La foto que coincide con un platillo queda pegada a él; las demás, en la sección que solo sale en destacados.
  const arr = menu.secciones[1].items[0];
  assert.equal(arr.destacado, true);
  assert.equal(arr.foto.img, 'https://x/a.png');
  const solo = menu.secciones.at(-1);
  assert.equal(solo.solo_destacados, true);
  assert.equal(solo.seccion, SECCION_SOLO_DESTACADOS);
  assert.deepEqual(solo.items.map((i) => i.nombre), ['Tortas', 'Hamburguesa con queso']);
});

test('productos() usa los destacados del dueño cuando el menú es administrable', () => {
  const m = mat();
  const menu = sembrarMenu(m);
  menu.secciones[0].items[0].destacado = true;
  menu.secciones[0].items[0].foto = { url: 'https://x/n.jpg', img: 'https://x/n.jpg' };
  menu.secciones[0].items[0].orden = 99;
  menu.secciones.at(-1).items[0].destacado = false;
  const lista = productos({ ...m, productos_vivos: destacadosDeMenu(menu) }, []);
  assert.deepEqual(lista.map((p) => p.nombre), ['Arrachera para 2 personas', 'Hamburguesa con queso', 'BURGUER TRANKERA']);
  assert.equal(lista[2].precio, '180');
  // Sin destacados: lista vacía (no regresa a las fotos de la IA).
  assert.deepEqual(productos({ ...m, productos_vivos: [] }, m.menu_texto), []);
});

test('limpiarSeccion del menú guarda foto, destacado y orden, y la sección de solo destacados', () => {
  const l = limpiarSeccion('menu', { secciones: [{ seccion: 'Postres', items: [{ nombre: 'Flan', precio: '$60', foto: { url: 'https://x/f.jpg', ancho: '500' }, destacado: true, orden: 3 }, { nombre: 'Pay', foto: { url: 'javascript:x' } }] }, { solo_destacados: true, seccion: '', items: [{ nombre: 'Combo', foto: null, destacado: true }] }] });
  assert.equal(l.v, 2);
  assert.deepEqual(l.secciones[0].items[0], { nombre: 'Flan', precio: '$60', descripcion: '', foto: { url: 'https://x/f.jpg', img: 'https://x/f.jpg', ancho: 500, alto: null, recortado: false }, destacado: true, orden: 3 });
  assert.equal(l.secciones[0].items[1].foto, null);
  assert.equal(l.secciones[1].seccion, SECCION_SOLO_DESTACADOS);
  assert.equal(l.secciones[1].solo_destacados, true);
  // Sin datos de foto (cambio por chat que solo reescribe textos): no trae las claves, para conservarlas.
  const t = limpiarSeccion('menu', { secciones: [{ seccion: 'Cortes', items: [{ nombre: 'Arrachera para 2 personas', precio: '$420' }] }] });
  assert.equal('foto' in t.secciones[0].items[0], false);
});

test('conservarFotosMenu mantiene foto y destacado por nombre y numera los nuevos destacados al final', () => {
  const antes = sembrarMenu(mat());
  const nuevo = limpiarSeccion('menu', { secciones: [{ seccion: 'Cortes', items: [{ nombre: 'Arrachera para 2 personas', precio: '$420' }, { nombre: 'Picana', precio: '460', destacado: true, foto: { url: 'https://x/p.jpg' } }] }] });
  conservarFotosMenu(nuevo, antes);
  const [arr, pic] = nuevo.secciones[0].items;
  assert.equal(arr.foto.img, 'https://x/a.png');
  assert.equal(arr.destacado, true);
  assert.equal(arr.orden, 0);
  assert.equal(pic.orden, 3);
  assert.deepEqual(destacadosDeMenu(nuevo).map((p) => [p.nombre, p.precio]), [['Arrachera para 2 personas', '$420'], ['Picana', '460']]);
});

test('nombres y ocultas de fotos recortadas se aplican a todo el material', () => {
  const m = conInfoFotos(mat(), { items: [{ url: 'https://x/b.jpg', nombre: 'Tortas de la casa' }, { url: 'https://x/c.jpg', oculta: true }] });
  assert.deepEqual(m.fotos.map((f) => f.nombre || f.alt), ['Arrachera para 2 personas', 'Tortas de la casa', 'Local']);
  assert.equal(conInfoFotos(mat(), { items: [] }).fotos.length, 4);
});

const pagina = `<html><head><title>La Trankera</title><style>.x{content:"Lo más pedido"}</style></head><body>
<nav><a href="#d">Lo más pedido</a> <a href="#m">Menú</a></nav>
<h1>La Trankera</h1><p>Sabor argentino en Mérida</p>
<section id="d"><h2>Lo más pedido</h2><figure><img alt="Tortas"><figcaption>BURGUER TRANKERA</figcaption></figure><span>$180</span></section>
<p class="etq">La Trankera <i>en fotos</i></p><a class="b">Encuéntranos &amp; visítanos</a>
<script>var t="Encuéntranos";</script><footer>© 2026 La Trankera. Todos los derechos reservados.</footer></body></html>`;
const cont = { negocio: { nombre: 'La Trankera' }, portada: { titular: 'Sabor argentino en Mérida' }, menu: { secciones: [{ seccion: 'Hamburguesas', items: [{ nombre: 'BURGUER TRANKERA', precio: '$180' }] }] } };

test('textos editables: solo los fijos de la plantilla, no los datos del negocio', () => {
  const t = textosEditables(pagina, cont, [{ de: 'Encuéntranos & visítanos', a: 'Visítanos' }]);
  assert.deepEqual(t.map((x) => x.de), ['Lo más pedido', 'Menú', 'en fotos', 'Encuéntranos & visítanos']);
  assert.equal(t[3].a, 'Visítanos');
});

test('aplicarTextos cambia todas las apariciones visibles, escapa y no toca scripts, estilos ni atributos', () => {
  const h = aplicarTextos(pagina, [{ de: 'Lo más pedido', a: 'Favoritos <de la casa>' }, { de: 'Encuéntranos & visítanos', a: 'Ven' }, { de: 'en fotos', a: '' }]);
  assert.equal((h.match(/Favoritos &lt;de la casa&gt;/g) || []).length, 2);
  assert.match(h, /content:"Lo más pedido"/);
  assert.match(h, /var t="Encuéntranos"/);
  assert.match(h, /<a class="b">Ven<\/a>/);
  assert.match(h, /<i><\/i>/);
  assert.equal(aplicarTextos(pagina, []), pagina);
  assert.ok(!textosVisibles(h).includes('Lo más pedido'));
});

test('una edición libre no puede cambiar ni quitar textos, pero sí acomodar o agregar', () => {
  assert.match(editaContenido('<h2>Lo más pedido</h2>', '<h2>Favoritos</h2>'), /secciones/);
  assert.match(editaContenido('<span>$180</span>', ''), /"\$180"/);
  assert.equal(editaContenido('<h2>Lo más pedido</h2>', '<h2 class="grande">Lo más pedido</h2>'), null);
  assert.equal(editaContenido('<p>A</p><p>B</p>', '<div><p>B</p><p>A</p><p>Nuevo del cliente</p></div>'), null);
});

test('negocio, textos y fotos_info se validan', () => {
  assert.throws(() => limpiarSeccion('negocio', { nombre: '  ' }), /nombre/);
  assert.deepEqual(limpiarSeccion('negocio', { nombre: 'La Trankera' }), { nombre: 'La Trankera' });
  assert.deepEqual(limpiarSeccion('textos', { items: [{ de: 'Menú', a: 'Carta' }, { de: 'X', a: 'X' }, { de: '', a: 'y' }] }), { items: [{ de: 'Menú', a: 'Carta' }] });
  assert.deepEqual(limpiarSeccion('fotos_info', { items: [{ url: 'https://x/b.jpg?w=3', nombre: 'Tortas' }, { url: 'ftp://x', oculta: true }, { url: 'https://x/z.jpg' }] }), { items: [{ url: 'https://x/b.jpg', nombre: 'Tortas', oculta: false }] });
});
