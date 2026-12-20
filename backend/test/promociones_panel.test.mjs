// Promociones administrables desde el panel (19-dic-2026, caso La Trankera): la sección "Promociones" de la página
// salía sola de las fotos clasificadas como promoción y el dueño no podía cambiarla. Ahora es una sección del panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sembrarPromociones, seccionPromocionesPanel, conPromocionesPanel, conservarFotosPromociones } from '../src/panel/promociones.js';
import { limpiarSeccion, contenidoActual, SECCIONES } from '../src/panel/sitios.js';
import { completarMaterial } from '../src/generador/validar_material.js';
import { paginaBistro } from '../src/generador/opciones/bistro/bistro.js';
import { paginaPanel } from '../src/panel/pagina.js';
import { panelDe } from '../src/ari2/agente.js';
import { EDITABLES } from '../src/panel/estructura.js';
import { textoPromocion, limpiarTextoPromo, PROMO_TEXTO_V } from '../src/generador/materiales.js';

const A28 = 'https://api.x/chat/archivos/a28.jpg';
const A30 = 'https://api.x/chat/archivos/a30.jpg';
const mat = { promociones: [{ url: A28, ancho: 1080, alto: 1350, tipo: 'promocion' }, { url: A30, tipo: 'promocion' }, { url: 'https://api.x/v.mp4', tipo: 'promocion' }, { url: A28, tipo: 'promocion' }] };

// Página Bistró (la que eligió La Trankera) con la sección automática de promociones, como sale hoy.
function paginaTrankera() {
  const brief = { negocio: { nombre: 'La Trankera' }, contacto: { email: 'hola@latrankera.mx' }, oferta: { items: [{ nombre: 'Empanada', grupo: 'Empanadas', precio_o_rango: '50' }] } };
  const html = paginaBistro({ brief, mat: {}, nombre: 'La Trankera', letra: 'AI', pal: {}, t: { titular: 'Tu antojo argentino', sobre: 'Desde 2010' } });
  const usables = [{ clave: 'a28', tipo: 'promocion', urls: [A28] }, { clave: 'a30', tipo: 'promocion', urls: [A30] }];
  return completarMaterial(html, { usables, fotos: [] }).html;
}

test('la sección Promociones existe en el panel y en lo que el editor por chat puede cambiar', () => {
  assert.ok(SECCIONES.includes('promociones'));
  assert.ok(EDITABLES.includes('promociones'), 'el editor por chat no la reescribe a mano');
});

test('se siembra con las fotos que hoy salen en Promociones (sin videos ni repetidas), sin textos', () => {
  assert.deepEqual(sembrarPromociones(mat).items, [
    { titulo: '', precio: '', descripcion: '', foto: { url: A28, img: A28, ancho: 1080, alto: 1350, recortado: false } },
    { titulo: '', precio: '', descripcion: '', foto: { url: A30, img: A30, ancho: null, alto: null, recortado: false } },
  ]);
  assert.deepEqual(sembrarPromociones(null), { items: [] });
  const c = contenidoActual({ brief: { negocio: { arquetipo: 'restaurante' } } }, { contenido: {} }, { ...mat, fotos: [], menu_texto: [] });
  assert.equal(c.promociones.items.length, 2, 'el panel muestra las promociones de hoy');
  const guardado = { items: [{ titulo: 'X', precio: '', descripcion: '', foto: null }] };
  assert.deepEqual(contenidoActual({ brief: {} }, { contenido: { promociones: guardado } }, { ...mat, fotos: [], menu_texto: [] }).promociones, guardado, 'lo guardado manda');
});

test('limpiarSeccion valida título, precio, descripción y foto', () => {
  const r = limpiarSeccion('promociones', { items: [
    { titulo: '  Arrachera para 2  ', precio: '$450', descripcion: 'Con café\ny postre', foto: { url: `${A28}?w=400`, img: A28, ancho: '1080', alto: 1350 } },
    { titulo: '', precio: '$1', foto: null }, // sin foto ni nombre: se quita
    { titulo: 'Solo texto', foto: { url: 'javascript:alert(1)' } },
    { titulo: 'Sin tocar la foto' },
  ] });
  assert.deepEqual(r.items[0], { titulo: 'Arrachera para 2', precio: '$450', descripcion: 'Con café\ny postre', foto: { url: A28, img: A28, ancho: 1080, alto: 1350, recortado: false } });
  assert.equal(r.items.length, 3);
  assert.equal(r.items[1].foto, null, 'una liga que no es https no se guarda');
  assert.equal(r.items[2].foto, undefined);
  assert.equal(limpiarSeccion('promociones', { items: Array.from({ length: 40 }, (_, i) => ({ titulo: `P${i}` })) }).items.length, 24);
  assert.deepEqual(limpiarSeccion('promociones', {}), { items: [] });
});

test('un cambio por chat que solo trae textos conserva la foto de cada promoción', () => {
  const antes = { items: [{ titulo: 'A', foto: { url: A28 } }, { titulo: 'B', foto: { url: A30 } }] };
  const limpio = limpiarSeccion('promociones', { items: [{ titulo: 'A2', precio: '$1' }, { titulo: 'B2', foto: null }] });
  conservarFotosPromociones(limpio, antes);
  assert.equal(limpio.items[0].foto.url, A28);
  assert.equal(limpio.items[1].foto, null, 'null explícito sí quita la foto');
});

test('lo guardado en el panel reemplaza a la sección automática en el mismo lugar, con nombre, precio y descripción', () => {
  const html = paginaTrankera();
  assert.match(html, /<section class="sec promos-fotos" id="promociones">/, 'hoy sale la sección automática');
  const antesDe = html.indexOf('id="promociones"') < html.indexOf('id="contacto"');
  const out = conPromocionesPanel(html, [
    { titulo: 'Arrachera para 2', precio: '$450', descripcion: 'Con café y postre', foto: { url: A28, img: A28, ancho: 1080, alto: 1350 } },
    { titulo: 'Martes de empanadas', precio: '2x1', descripcion: '', foto: null },
  ]);
  const sec = out.match(/<section\b[^>]*id="promociones"[^>]*>[\s\S]*?<\/section>/)[0];
  assert.equal((out.match(/id="promociones"/g) || []).length, 1, 'una sola sección');
  assert.equal(out.indexOf('id="promociones"') < out.indexOf('id="contacto"'), antesDe, 'queda donde estaba');
  assert.match(sec, /<h2>Promociones<\/h2>/);
  assert.match(sec, /Arrachera para 2/);
  assert.match(sec, /\$450/);
  assert.match(sec, /Con café y postre/);
  assert.match(sec, /Martes de empanadas[\s\S]*2x1/);
  assert.match(sec, new RegExp(`src="${A28}"[^>]*alt="Arrachera para 2"`));
  assert.ok(!sec.includes(A30), 'la foto que quitó ya no sale');
  assert.ok(!out.includes(A30), 'ni en otra parte de la página');
});

test('sin promociones la sección (y su liga del menú) desaparece; sin sección previa se agrega donde va', () => {
  const html = paginaTrankera().replace('</nav>', '<a href="#promociones">Promociones</a></nav>');
  const vacia = conPromocionesPanel(html, []);
  assert.ok(!/id="promociones"/.test(vacia));
  assert.ok(!vacia.includes('href="#promociones"'));
  const sinAuto = vacia;
  const nueva = conPromocionesPanel(sinAuto, [{ titulo: 'Combo', precio: '$199', foto: { url: A30 } }]);
  assert.match(nueva, /id="promociones"[\s\S]*Combo[\s\S]*id="contacto"/, 'se agrega antes de Contacto');
  assert.ok(!nueva.includes('__promos__'));
  assert.equal(seccionPromocionesPanel([{ titulo: '', foto: null }]), '');
});

test('el texto del dueño se escapa', () => {
  const sec = seccionPromocionesPanel([{ titulo: '<img src=x onerror=alert(1)>', precio: '"$1"', descripcion: '<script>', foto: { url: A28 } }]);
  assert.ok(!/<img src=x|<script>/.test(sec));
  assert.match(sec, /&lt;img src=x/);
});

test('el panel trae la sección Promociones con agregar/quitar y su script es JavaScript válido', () => {
  const html = paginaPanel({ negocio: 'La Trankera' });
  const js = html.match(/<script>([\s\S]*?)<\/script>/g).map((s) => s.replace(/^<script>|<\/script>$/g, '')).join('\n');
  assert.doesNotThrow(() => new Function(js));
  assert.match(js, /seccion\('promociones','Promociones'/);
  assert.match(js, /tipo:'promocion'/, 'la foto nueva se sube como promoción');
  assert.match(js, /'promoción'\)/, 'botón "+ Agregar promoción"');
  assert.match(js, /promocion:'Promoción'/);
});

test('Ari ya no dice que Promociones no se puede administrar', () => {
  const p = panelDe({ negocio: { arquetipo: 'restaurante' } });
  assert.ok(!/no hay una sección "Promociones"/.test(p.no_existe));
  assert.ok(p.secciones.some((s) => /^Promociones: .*foto, nombre, precio y descripción.*agregar, quitar/.test(s)));
});

// 20-dic-2026: el panel llegaba con las 2 promociones de La Trankera sin nombre ni precio. Ahora se leen del anuncio.
test('las promociones sembradas traen el nombre, precio y descripción leídos del anuncio', () => {
  const m = { promociones: [
    { url: A28, tipo: 'promocion', texto: { v: 1, titulo: 'Empanadas argentinas, orden de 3', precio: '$135', descripcion: 'Caseras y hechas a mano.' } },
    { url: A30, tipo: 'promocion', texto: { v: 1, titulo: 'Parrillada para 2 personas', precio: '$550', descripcion: 'Con rib eye, arrachera y chorizo argentino.' } },
  ] };
  const items = sembrarPromociones(m).items;
  assert.deepEqual(items.map((p) => [p.titulo, p.precio]), [['Empanadas argentinas, orden de 3', '$135'], ['Parrillada para 2 personas', '$550']]);
  assert.equal(items[0].descripcion, 'Caseras y hechas a mano.');
  assert.equal(items[1].foto.url, A30);
  assert.deepEqual(sembrarPromociones({ promociones: [{ url: A28, texto: null }] }).items[0].titulo, '', 'si no se pudo leer, queda vacío');
});

test('el texto de una promoción se lee una vez y se reutiliza; si falla no rompe la página', async () => {
  let lecturas = 0;
  const leer = async () => { lecturas++; return { titulo: '  Parrillada   para 2 ', precio: '$550', descripcion: 'Con papas o ensalada' }; };
  const t = await textoPromocion({ clave: 'a30' }, { contenido: { url: A30 } }, { leer });
  assert.deepEqual(t, { v: PROMO_TEXTO_V, titulo: 'Parrillada para 2', precio: '$550', descripcion: 'Con papas o ensalada' });
  assert.equal(lecturas, 1);
  const otra = await textoPromocion({ clave: 'a30', analisis: { promo_texto: t } }, {}, { leer });
  assert.deepEqual(otra, t);
  assert.equal(lecturas, 1, 'ya guardado: no se vuelve a leer');
  assert.equal(await textoPromocion({ clave: 'x' }, {}, { leer: async () => { throw new Error('sin red'); } }), null);
  assert.equal(limpiarTextoPromo({ titulo: 'X', precio: 'consulta' }).precio, '', 'un precio sin números no se inventa');
});
