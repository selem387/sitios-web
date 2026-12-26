// 26-dic-2026 (Sebastián: que las fotos se usen "coherentemente en la sección correspondiente y la ubicación acorde a la
// descripción de la imagen"). Tres negocios con descripciones tomadas de sus propuestas (La Barrita, Café & Canela) o parecidas
// (Coyote Maya). La primera columna está puesta a mano, no por el programa: C comida o bebida, L el lugar, G gente, T adorno
// de temporada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
delete process.env.RESTAURANTE_AF;
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../src/generador/propuestas_html.js');
const { temaFoto, deTemporada, portadasPorTitular, repartidor } = await import('../src/generador/kit/acomodo_fotos.js');

const CASOS = {
  barrita: [
    ['L', 'foto_local', "Interior acogedor de 'La Barrita' con mostrador de mármol, lámparas de bambú, guirnaldas decorativas y una mesa pequeña junto a la pared.", 'Interior con mostrador'],
    ['L', 'foto_local', 'Vista exterior nocturna del local La Barrita Deli y Café con sus clientes.', 'Local de noche'],
    ['L', 'foto_local', "Interior acogedor de 'La Barrita' con mesas de madera, sillas blancas, papel tapiz floral y letrero neón rosa que dice 'it's a good day to be happy'", 'Interior con neón'],
    ['C', 'foto_producto', 'Bebida fría con crema batida y canela, sostenida por una persona con uñas decoradas.', 'Bebida fría con crema y canela'],
    ['C', 'foto_producto', 'Platillo servido: waffle con frutas, helado y chocolate, acompañado de milkshake con chispas, con cliente en mesa.', 'Waffle con frutas'],
    ['C', 'foto_producto', 'Delicioso pan francés servido con fresas frescas, crema batida y un toque de azúcar glass.', 'Pan francés con fresas y crema'],
    ['C', 'foto_local', 'Platillo servido en mesa con cliente, mostrando sándwich tostado y papas fritas en plato verde claro.', 'Sándwich tostado con papas'],
  ],
  canela: [
    ['C', 'foto_producto', 'Una hamburguesa servida sobre tabla de madera con una canastilla de papas fritas y una bebida refrescante.', 'Hamburguesa con papas'],
    ['C', 'foto_producto', 'Platillo de nachos con aguacate, cebolla morada encurtida, germinados y crema, acompañado de un batido de chocolate con nata y chocolate derretido.', 'Nacho bowl'],
    ['C', 'foto_producto', 'Batido de chocolate con nata, salsa de chocolate y pajita, servido en vaso alto sobre mesa de madera.', 'Batido de chocolate'],
    ['C', 'foto_producto', 'Batido de chocolate servido en vaso alto con crema.', 'Batido de chocolate'],
    ['C', 'foto_producto', "Sándwich grillado con marcas de parrilla y papas fritas servidos sobre tabla de madera con marca 'Café & Canela' grabada.", 'Sándwich grillado con papas fritas'],
    ['C', 'foto_producto', 'Café con arte latte de telaraña', 'Café con arte latte'],
    ['L', 'foto_local', 'Vista exterior de la fachada de la cafetería Café & Canela con señalización clara y entrada de cristal.', 'Fachada'],
  ],
  coyote: [
    ['L', 'foto_local', 'Interior del restaurante con letrero de neón y mesas de madera.', 'Interior con neón'],
    ['L', 'foto_local', 'Vista exterior del restaurante con mesas al aire libre.', 'Exterior con mesas'],
    ['L', 'foto_local', 'Plaza nocturna iluminada con mesas de comensales.', 'Plaza de noche'],
    ['T', 'foto_local', 'Árbol de Navidad decorado con esferas dentro del local.', 'Árbol navideño'],
    ['T', 'foto_trabajo', 'Altar de Día de Muertos con flores de cempasúchil y velas.', 'Altar de muertos'],
    ['G', 'foto_equipo', 'Meseros sonriendo junto a la barra.', 'Equipo del restaurante'],
    ['G', 'foto_trabajo', 'Tres amigas sonríen en su mesa con hamburguesas al frente.', 'Amigas en la mesa'],
    ['C', 'foto_producto', 'Coctel rosado con sal en el borde y limón.', 'Coctel rosado'],
    ['C', 'foto_producto', 'Chilaquiles rojos con crema, queso y frijoles.', 'Chilaquiles rojos'],
    ['C', 'foto_producto', 'Tacos de cochinita con cebolla morada en plato de barro.', 'Tacos de cochinita'],
    ['C', 'foto_producto', 'Tostadas con pollo, lechuga y aguacate.', 'Tostadas con pollo'],
    ['C', 'foto_producto', 'Huevos con salsa de tomate, chícharos y plátano frito.', 'Huevos con salsa'],
    ['C', 'foto_producto', 'Sopa de lima servida en tazón con tiras de tortilla.', 'Sopa de lima'],
    ['C', 'foto_producto', 'Enchiladas de mole con ajonjolí.', 'Enchiladas de mole'],
  ],
};
const material = (caso) => {
  const fotos = CASOS[caso].map(([que, tipo, alt, nombre], i) => ({ url: `https://x.test/${caso}-${i}.jpg`, ancho: 1200, alto: 900 + i, alt, nombre, tipo, clave: `a${i}`, que, sin_fondo: null, calidad: 'buena' }));
  const de = (...t) => fotos.filter((f) => t.includes(f.tipo));
  return { logo: null, logos_extra: [], colores: ['#7A3E2B'], hero: de('foto_local')[0], fundador: null, fotos, local: de('foto_local'), trabajos: de('foto_trabajo', 'foto_producto'), equipo: de('foto_equipo'),
    resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [], usables: fotos.map((f) => ({ id: f.clave, clave: f.clave, tipo: f.tipo, urls: [f.url] })),
    menu_texto: [{ seccion: 'Carta', items: [{ nombre: 'Tacos de cochinita', precio: '$90' }, { nombre: 'Sopa de lima', precio: '$80' }, { nombre: 'Batido de chocolate', precio: '$70' }] }] };
};
const brief = { negocio: { nombre: 'Casa Prueba', arquetipo: 'restaurante', ciudad: 'Mérida' }, contacto: { whatsapp: '5219990000000', horarios: 'lunes: 8:00–22:00', direccion: { calle: 'Calle 20', colonia: 'Leandro Valle', ciudad: 'Mérida' } }, marca: { estilo: 'calido' },
  oferta: { items: [] }, confianza: { testimonios: [{ nombre: 'Pame', texto: 'Excelente lugar, muy acogedor y la atención es maravillosa.' }, { nombre: 'Ana', texto: 'La comida es muy rica y las bebidas también.' }] } };
const textos = (acomodo) => ({ variantes: ['Aquí, en Calle 20', 'Tu antojo servido con calma', 'Sabor de la casa', 'Desayunos hechos con calma', 'En pleno Leandro Valle', 'Pide hoy'].map((titular) => ({ titular, subtitulo: 'Recién hecho todos los días', cta: 'Pide por WhatsApp' })), info: ['Local en Mérida', 'Abierto diario'],
  sobre: 'Empezamos en casa.\nHoy servimos en nuestro local.', destacados: 'Lo más pedido', categorias: 'Menú', visita: 'Visítanos', ...(acomodo ? { acomodo: 1 } : {}) });

// Lugares que dicen con palabras qué debe verse, y qué fotos les quedan.
const LUG = 'LG', COM = 'C';
const LUGARES = {
  AG: [[/eg-mazo-sec[\s\S]*?<\/section>/, LUG], [/eg-items[\s\S]*?<\/section>/, COM], [/class="eg-banda[\s\S]*?<\/section>/, COM], [/class="eg-gal[\s\S]*?<\/section>/, COM]],
  AI: [[/bi-hist[\s\S]*?<\/section>/, LUG], [/class="bi-caja bi-tira"[\s\S]*?<\/div>/, COM]],
  AJ: [[/ca-sec ca-pinta[\s\S]*?<\/section>/, COM], [/ca-sec ca-menu[\s\S]*?<\/section>/, COM], [/ca-sec ca-somos[\s\S]*?<\/section>/, LUG], [/ca-sec ca-cocina[\s\S]*?<\/section>/, COM], [/ca-sec ca-inv[\s\S]*?<\/section>/, LUG]],
  AK: [[/an-sec an-intro[\s\S]*?<\/section>/, LUG], [/an-banda an-causa[\s\S]*?<\/section>/, LUG], [/an-sec an-dest[\s\S]*?<\/section>/, COM], [/an-sec an-carta[\s\S]*?<\/section>/, COM], [/an-sec an-salsas[\s\S]*?<\/section>/, COM], [/an-banda an-resenas[\s\S]*?<\/section>/, LUG], [/an-sec an-visita[\s\S]*?<\/section>/, LUG]],
  CD: [[/class="pz-banda[\s\S]*?<\/section>/, LUG], [/pz-dest[\s\S]*?<\/section>/, COM], [/pz-visita[\s\S]*?<\/section>/, LUG]],
  CE: [[/class="rc-casa[\s\S]*?<\/section>/, LUG], [/class="rc-todos[\s\S]*?<\/section>/, LUG], [/class="rc-vitrina[\s\S]*?<\/section>/, COM]],
  CF: [[/id="la-casa"[\s\S]*?<\/section>/, LUG], [/tb-cocina[\s\S]*?<\/section>/, COM], [/tb-platos-s[\s\S]*?<\/section>/, COM]],
  CG: [[/class="on-platos[\s\S]*?<\/section>/, COM], [/class="on-visita[\s\S]*?<\/section>/, LUG]],
};
const fotosDe = (html, mat) => [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => mat.fotos.find((f) => m[1].replace(/&amp;/g, '&').includes(encodeURIComponent(f.url)) || m[1].replace(/&amp;/g, '&').includes(f.url))).filter(Boolean);
async function medir(acomodo) {
  let bien = 0, mal = 0; const fallas = [], letras = new Set(), repetidas = [], sinFoto = [];
  for (const caso of Object.keys(CASOS)) for (const letra of Object.keys(LUGARES)) {
    const mat = material(caso);
    const r = await renderPropuestas(brief, mat, textos(acomodo), { mapa: 'nuevo', solo: letra });
    const html = r.paginas[0].html.replace(/<style[\s\S]*?<\/style>/g, ''); letras.add(r.paginas[0].letra);
    const todas = fotosDe(html, mat).map((f) => f.url);
    if (new Set(todas).size !== todas.length) repetidas.push(`${caso} ${letra}`);
    if (new Set(todas).size !== mat.fotos.length) sinFoto.push(`${caso} ${letra}: ${new Set(todas).size}/${mat.fotos.length}`);
    for (const [re, debe] of LUGARES[letra]) for (const f of fotosDe(html.match(re)?.[0] || '', mat)) { if (debe.includes(f.que)) bien++; else { mal++; fallas.push(`${caso} ${letra} ${String(re).slice(1, 24)} ← ${f.que} ${f.nombre}`); } }
  }
  return { bien, mal, fallas, letras, repetidas, sinFoto };
}

test('el tema de cada foto sale de su descripción (contra lo puesto a mano)', () => {
  for (const [caso, fotos] of Object.entries(CASOS)) for (const [que, tipo, alt, nombre] of fotos) {
    const x = { tipo, alt, nombre }, t = temaFoto(x);
    if (que === 'T') { assert.equal(deTemporada(x), true, `${caso}: ${nombre}`); assert.notEqual(t, 'comida'); } else assert.equal(t, { C: 'comida', L: 'local', G: 'gente' }[que], `${caso}: ${nombre}`);
  }
});

test('cada foto queda en la sección de lo que muestra, sin repetir ni perder ninguna', async () => {
  const antes = await medir(false), ahora = await medir(true);
  if (process.env.VER) console.log(JSON.stringify({ antes: [antes.bien, antes.mal, antes.sinFoto], ahora: [ahora.bien, ahora.mal, ahora.sinFoto], fallas: ahora.fallas }, null, 1));
  assert.equal(ahora.letras.size, 8);
  assert.deepEqual(ahora.repetidas, []);
  assert.deepEqual(ahora.sinFoto, []);
  // Solo se acepta un cruce: comida en un lugar del negocio cuando ya no queda ninguna foto del lugar.
  assert.deepEqual(ahora.fallas.filter((x) => !/^(canela|barrita) /.test(x) || !/ ← C /.test(x)), []);
  assert.ok(ahora.mal < antes.mal / 3, `antes ${antes.mal} mal, ahora ${ahora.mal}`);
});

test('la portada habla de lo que dice su titular, no es de temporada y no se repite entre propuestas', () => {
  const m = material('coyote');
  const reales = [...m.local, ...m.trabajos];
  const v = [{ titular: 'En pleno Leandro Valle', foto_url: m.fotos[9].url }, { titular: 'Tacos de cochinita como en casa' }, { titular: 'Pide hoy', foto_url: m.fotos[8].url }];
  const p = portadasPorTitular({ reales, variantes: v, n: 6, colonia: 'Leandro Valle' });
  assert.equal(p[0].que, 'L'); assert.equal(p[1].que, 'C'); assert.equal(p[2].url, m.fotos[8].url);
  assert.equal(new Set(p.map((x) => x.url)).size, 6); assert.ok(p.every((x) => x.que !== 'T'));
});

test('un lugar de comida nunca recibe una foto del local; el del local acepta comida solo si ya no hay otra', () => {
  const m = material('canela');
  const R = repartidor({ reales: m.local, platillos: m.trabajos.slice(0, 1) });
  assert.equal(R.local().que, 'L'); assert.equal(R.local().que, 'C'); assert.equal(R.comida(), null);
  assert.equal(repartidor({ reales: m.local }).comida(), null);
});

test('el sitio que sale de una propuesta nueva lleva las mismas fotos en el mismo orden', async () => {
  const t = textos(true), m = material('coyote'), orden = (h) => fotosDe(h.replace(/<style[\s\S]*?<\/style>/g, ''), m).map((f) => f.url);
  const todas = (await renderPropuestas(brief, material('coyote'), t, { mapa: 'nuevo' })).paginas.filter((p) => LUGARES[p.letra]);
  assert.ok(todas.length >= 4);
  for (const p of todas) {
    const sitio = (await renderPropuestas(brief, material('coyote'), t, { fijo: { letra: p.letra, paleta: p.paleta, fuentes: p.fuentes, ronda: 0 } })).paginas[0];
    assert.deepEqual(orden(sitio.html), orden(p.html), p.letra);
  }
});
