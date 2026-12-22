// 22-dic-2026: propuestas 1, 3 y 4 de Cafetería Impala rehechas con sus fotos, sin huecos, sin logo recortado y con nombres de carta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { renderPropuestas } from '../src/generador/propuestas_html.js';
import { filasLlenas, completarMaterial } from '../src/generador/validar_material.js';
import { palabra } from '../src/generador/opciones/antojo/antojo.js';
import { fraseCarta } from '../src/generador/opciones/cantina/cantina.js';
import { fotosPorClave, paraLetra, textosDe, pendientes, publicar, REPARTO, CARTA, FOTOS, ENSAYO } from '../src/prospectos/corregir_impala.js';

// Las descripciones que guardó la IA para las fotos de Impala, tal como salen en sus páginas.
export const ALTS = {
  fachada: "Fachada iluminada con letrero neón 'Impala' y auto clásico rojo de 1958 montado sobre el techo, en noche.",
  huevos: 'Platillo tradicional mexicano servido en tazón con tortilla frita, huevo estrellado, frijoles refritos, cebolla morada, crema y queso cotija.',
  sopa: 'Taza blanca con rayas azules y doradas, servida con sopa rojiza y trozos de carne sobre platillo coordinado, iluminada por luz natural cálida.',
  espiral: 'Sándwich tostado con patrón espiral y relleno visible, acompañado de papas fritas crujientes, servido en plato ovalado con borde azul y dorado.',
  malteada: 'Milkshake de chocolate en vaso alto, con crema batida, virutas de chocolate, cereza y galleta Oreo, servido con popote azul.',
  club: 'Sándwich tostado de múltiples capas con jamón, bacon, pollo, huevo frito, tomate y cebolla, servido con papas fritas y una aceituna en palillo, junto a una bebida fría.',
  mole: 'Platillo de enchiladas bañadas en mole oscuro, adornadas con crema, cebolla morada, rajas y totopos, servido en plato oscuro con pan de fondo.',
  amarilla: 'Mujer disfrutando una bebida amarilla con espuma y un platillo tradicional en la terraza de la cafetería.',
  chilaquiles: 'Platillo mexicano servido en tazón con chilaquiles, salsa roja, crema, cebolla morada, rábanos y cilantro, acompañado de bebida verde y pan.',
  cafe: 'Mujer sonriente bebiendo café en taza blanca dentro de la cafetería, mostrando experiencia positiva del servicio.',
  dosWaffles: 'Dos platos de waffles con polvo de azúcar y acompañamientos, junto a una cesta de panes artesanales, presentados en mesa con manos de personas interactuando.',
  waffleChocolate: 'Waffle cortado en cuartos, cubierto con trozos de chocolate y azúcar glass, servido en plato oscuro con manos de cliente sosteniéndolo.',
  waffles: 'Waffles cuadrados cortados en cuartos, espolvoreados con azúcar glass y acompañados de una porción de crema, servidos en plato oscuro.',
  fria: 'Bebida fría en jarra de vidrio con hielo y espuma, acompañada de waffles polvorientos y otros platillos en mesa iluminada cálidamente.',
  rojas: 'Platillo de enchiladas bañadas en salsa roja, adornadas con crema, cebolla morada, lechuga y cebollín, acompañadas de totopos.',
  pan: 'Mano tomando un croissant dorado junto a un muffin, un pan redondo y una bebida verde en frasco de vidrio sobre mesa de madera.',
  pollo: 'Sándwich cortado por la mitad, relleno de pollo frito crujiente, queso cheddar derretido, tocino crocante, tomate y lechuga, servido con papas rizadas en plato oscuro.',
  naranjada: 'Bebida naranja congelada con cereza',
  equipo: 'Tres personas posan frente al local con un auto rojo.',
};
export function materialImpala(url = (k) => `https://x.test/${k}.jpg`) {
  const f = Object.entries(ALTS).map(([k, alt]) => ({ url: url(k), ancho: 1200, alto: 900, alt, nombre: '', clave: k, tipo: k === 'fachada' || k === 'equipo' ? 'foto_local' : 'foto_producto', sin_fondo: /naranjada/.test(k) ? url(`${k}-sf`) : null }));
  const logo = { url: url('letrero'), ancho: 900, alto: 200, tono: 'oscuro', mono: false };
  return {
    logo, logos_extra: [], hero: f[0], fundador: null, fotos: f, trabajos: f.filter((x) => x.tipo === 'foto_producto' && !x.sin_fondo), equipo: [], local: f.filter((x) => x.tipo === 'foto_local'),
    resenas: [], catalogos: [], menus: [], promociones: [], otras: [], documentos: [], videos: [], menu_texto: [], colores: [], faltan: [], avisos: [],
    usables: f.map((x) => ({ clave: x.clave, tipo: x.tipo, urls: [x.url, ...(x.clave === 'fachada' ? [logo.url] : [])] })),
  };
}
export const BRIEF = {
  negocio: { nombre: 'Cafetería Impala', arquetipo: 'restaurante', giro_texto: 'Cafetería' }, marca: { estilo: 'calido' },
  oferta: { items: [{ nombre: 'Sopa rojiza con carne en taza rayada' }] },
  contacto: { whatsapp: '9999039659', direccion: { calle: 'C. 56-A 497', colonia: 'Centro, 97000', ciudad: 'Mérida, Yucatán' }, horarios: 'lunes: 8:30–1:00; martes: 8:30–1:00; miércoles: 8:30–1:00; jueves: 8:30–1:00; viernes: 8:30–2:00; sábado: 8:30–2:00; domingo: 8:30–1:00' },
};
export async function armar(letra, mat = materialImpala()) {
  const x = paraLetra(letra, BRIEF, mat);
  assert.deepEqual(x.faltan, []);
  const r = await renderPropuestas(x.brief, x.mat, textosDe(letra), { solo: [letra] });
  assert.deepEqual(r.paginas.map((p) => p.letra), [letra]);
  return r.paginas[0].html;
}
const fotosEn = (html) => [...html.matchAll(/<img\b[^>]*\bsrc="[^"]*x\.test(?:\/|%2F)([\w-]+)\.jpg/g)].map((m) => m[1]);

test('reconoce cada una de sus fotos y no confunde una con otra', () => {
  const { por, otras } = fotosPorClave(materialImpala());
  for (const k of Object.keys(ALTS)) assert.equal(por[k]?.clave, k, k);
  assert.deepEqual(otras, []);
  assert.equal(FOTOS.length + 1, Object.keys(ALTS).length);
});

for (const letra of Object.keys(REPARTO)) {
  test(`${letra}: sin huecos, sin logo recortado, sin fotos repetidas y en el orden pensado`, async () => {
    const html = await armar(letra);
    assert.deepEqual(pendientes(html), []);
    const fs_ = fotosEn(html);
    assert.equal(new Set(fs_).size, fs_.length);
    assert.ok(!fs_.some((x) => /-sf|letrero/.test(x)), 'ni el recorte sin fondo ni el letrero');
    assert.equal(fs_[0], REPARTO[letra].reales[0], 'la portada es la primera');
    assert.deepEqual([...fs_].sort(), [...REPARTO[letra].reales, ...REPARTO[letra].carta].sort(), 'salen todas las repartidas');
    const mas = html.split('id="mas"')[1]?.split('</section>')[0] || '';
    assert.equal((mas.match(/<figure/g) || []).length, letra === 'AJ' ? 2 : 0, 'solo en la AJ sobran dos, que llenan su fila');
    for (const [g, ks] of CARTA) { assert.ok(html.includes(g), g); assert.equal(ks.length, 4); }
    assert.match(html, /Lunes a jueves:/);
  });
}
test('AK: los platillos salen con su nombre junto a su foto', async () => {
  const html = await armar('AK');
  for (const [k, n] of [['chilaquiles', 'Chilaquiles'], ['mole', 'Enchiladas de Mole'], ['pan', 'Pan dulce']]) assert.match(html, new RegExp(`${k}\\.jpg[^>]*>\\s*</figure><h3>${n}</h3>`), n);
  assert.match(html, /an-recorte"><img[^>]*pollo\.jpg/, 'la foto junto a la presentación');
  assert.match(html, /an-gig" aria-hidden="true">IMPALA</);
});

test('AG: la foto que queda para "Mira lo que preparamos" va en grande junto al título', async () => {
  const html = await armar('AG');
  assert.match(html, /eg-gal pocas"/);
  assert.match(html.split('eg-gal pocas"')[1], /fria\.jpg/);
  assert.match(html, /\.eg-gal\.pocas\{display:grid;grid-template-columns:max-content minmax\(0,1fr\)/, 'la foto nunca tapa el título: su columna mide lo que mide el título');
});
test('AJ: el menú corto lleva una foto a un lado y la del cierre es apaisada', async () => {
  const html = await armar('AJ');
  assert.match(html, /ca-menu con-foto"[\s\S]*?<figure class="ca-mf"><img[^>]*malteada\.jpg/);
  assert.match(html, /<figure class="ca-i1"><img[^>]*sopa\.jpg/);
  assert.match(html, /En la carta hay <b>desayunos<\/b>, <b>sopas y sándwiches<\/b>, además de <b>pan dulce y bebidas<\/b>:/);
});

test('la palabra gigante nunca es una partícula ni una palabra cortada', () => {
  assert.equal(palabra('Lo que ofrecemos', 'Cafetería Impala'), 'IMPALA');
  assert.equal(palabra('Lo más pedido'), 'PEDIDO');
  assert.equal(palabra('La Trankera'), 'TRANKERA');
  assert.equal(palabra('Hamburguesería 66'), '');
});
test('la frase de la carta nombra categorías o platillos', () => {
  const g = (n, ...i) => ({ nombre: n, items: i.map((nombre) => ({ nombre })) });
  assert.equal(fraseCarta([g('Lo que ofrecemos', 'Tacos', 'Tortas')]), 'En la carta hay <b>tacos</b> y <b>tortas</b>: para compartir en la mesa o pedir para llevar.');
  assert.match(fraseCarta([g('A1'), g('B'), g('C'), g('D'), g('E')]), /<b>d<\/b> y más:/);
  assert.equal(fraseCarta([]), '');
});
test('"Más de nosotros" no deja filas a medias con ninguna cantidad', () => {
  for (let n = 2; n <= 20; n++) {
    const css = filasLlenas(n);
    const pc = css.split('@media(max-width')[0];
    const m = pc.match(/nth-last-child\(-n\+(\d)\)/);
    if (m) assert.equal(((n - m[1]) * 2 + m[1] * 3) % 6, 0, `computadora ${n}`);
    else assert.equal(n % (n === 4 ? 2 : Math.min(n, 3)), 0, `computadora ${n}`);
    const impar = /first-child\{grid-column:span 2/.test(css);
    assert.equal((n + (impar ? 1 : 0)) % 2, 0, `celular ${n}`);
  }
  const r = completarMaterial('<main><section id="contacto"></section></main>', { usables: [1, 2, 3, 4, 5].map((k) => ({ clave: `a${k}`, tipo: 'foto_local', urls: [`https://x.test/${k}.jpg`] })) });
  assert.ok(r.html.includes(filasLlenas(5)));
});

test('publicar: guarda la anterior y respeta los cambios que ya le pidieron', async () => {
  const DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'impala-'));
  const n = { folio: 'nprsx9', token: 'tokendelnegocio', opciones: [{ letra: 'AG' }] };
  await fs.mkdir(path.join(DIR, ENSAYO)); await fs.mkdir(path.join(DIR, n.token));
  const vivo = path.join(DIR, n.token, 'AG.html');
  await fs.writeFile(vivo, 'vieja'); await fs.writeFile(path.join(DIR, ENSAYO, 'AG.html'), `<p>nueva ${ENSAYO}</p>`);
  const q = (rows) => async () => ({ rows });
  assert.equal((await publicar(n, 'AG', { d: { DIR }, q: q([{}]) })).ok, false);
  assert.equal(await fs.readFile(vivo, 'utf8'), 'vieja');
  assert.equal((await publicar(n, 'AJ', { d: { DIR }, q: q([]) })).ok, false);
  assert.deepEqual(await publicar(n, 'AG', { d: { DIR }, q: q([]) }), { ok: true });
  assert.equal(await fs.readFile(vivo, 'utf8'), '<p>nueva tokendelnegocio</p>');
  assert.equal(await fs.readFile(`${vivo}.antes-22dic`, 'utf8'), 'vieja');
  await fs.writeFile(path.join(DIR, ENSAYO, 'AG.html'), '<p>Aquí va una foto de tu platillo</p>');
  assert.equal((await publicar(n, 'AG', { d: { DIR }, q: q([]) })).ok, false, 'nunca publica una con huecos');
  await fs.rm(DIR, { recursive: true });
});
test('no le escribe a nadie ni toca el envío', async () => {
  const src = (await fs.readFile(new URL('../src/prospectos/corregir_impala.js', import.meta.url), 'utf8')).replace(/^\s*(\/\/|\/\*).*$/gm, '');
  assert.doesNotMatch(src, /aprobad[oa]s?_en|telegram|whatsapp\.js|calentamiento|UPDATE|actualizar\(/);
});
