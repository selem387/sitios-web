// 26-dic-2026 (Sebastián: que las fotos se usen "coherentemente en la sección correspondiente y la ubicación acorde a la
// descripción de la imagen"). Descripciones tomadas de las propuestas de La Barrita, Café & Canela y Coyote Maya, y un caso
// inventado con gente. La primera columna está puesta a mano, no por el programa: C comida o bebida, L el lugar, G gente, T adorno
// de temporada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
delete process.env.RESTAURANTE_AF;
process.env.RENDER_URL = ''; process.env.PUBLIC_URL = 'https://ejemplo.test';
const { renderPropuestas } = await import('../src/generador/propuestas_html.js');
const { temaFoto, deTemporada, portadasPorTitular, portadaSinLetrero, repartidor } = await import('../src/generador/kit/acomodo_fotos.js');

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
    ['L', 'foto_local', "Patio interior del restaurante Coyote Maya con mesas negras, césped artificial verde, paredes de piedra, murales mayas y decoración colgante artesanal bajo techo translúcido.", 'Patio interior'],
    ['L', 'foto_local', 'Interior acogedor del restaurante Coyote Maya con paredes verdes, techo decorado con plantas y luces, mesas redondas de madera y sillas rojas.', 'Interior con plantas'],
    ['L', 'foto_local', 'Vista nocturna del exterior del restaurante Coyote Maya con iluminación cálida y menús laterales visibles.', 'Exterior de noche'],
    ['L', 'foto_local', 'Interior acogedor del restaurante Coyote Maya con pared decorada con botellas de vidrio, sillas tradicionales y cuadros artísticos.', 'Pared de botellas'],
    ['T', 'foto_local', 'Altar decorado con calavera artesanal y flores, en interior con pared de piedra y objetos tradicionales.', 'Altar con calavera'],
    ['L', 'foto_local', "Escena nocturna del restaurante 'Coyote Maya' en una plaza con iglesia colonial, mostrando mesas al aire libre y clientes disfrutando.", 'Plaza de noche'],
    ['L', 'foto_local', "Espacio interior del restaurante 'Coyote Maya' con pared de piedra, iluminación multicolor neon y vegetación, mostrando la atmósfera del local.", 'Interior con neón'],
    ['C', 'foto_producto', "Cocktail servido en vaso dorado con borde de sal y chile, frente al patio iluminado del restaurante 'Patio' con músico en vivo y comensales.", 'Cocktail con sal y chile'],
    ['T', 'foto_local', 'Árbol navideño ricamente adornado con cintas rojas y doradas, guirnaldas moradas brillantes, bolas coloridas y regalos envueltos bajo la base, en el interior del local Coyote Maya.', 'Árbol navideño'],
    ['L', 'foto_local', "Vista exterior del restaurante 'Coyote Maya' por la noche, con comensales en mesas al aire libre frente a fachadas coloniales iluminadas.", 'Exterior con mesas'],
    ['L', 'foto_local', 'Espacio interior con mesas cubiertas de mantel a cuadros, sillas grises, decoración de estrellas negras y una réplica blanca de pirámide maya sobre césped artificial, en paredes de piedra.', 'Interior con pirámide'],
    ['L', 'foto_local', 'Mesas con comida típica mexicana (enchiladas, frutas) en un patio con decoración maya, incluyendo una pirámide de escaleras y elementos artesanales colgantes bajo techo transparente.', 'Mesas en el patio'],
    ['C', 'foto_producto', 'Platillos servidos en mesa con mantel a cuadros, incluyendo carne asada con arroz, ensalada y salsa, junto con fajitas y bebidas; persona parcialmente visible al fondo.', 'Carne asada con arroz'],
    ['C', 'foto_producto', 'Platillo servido: tostadas y sopaipilla con pollo deshebrado, repollo, cebolla morada encurtida, aguacate y salsa roja.', 'Tostadas y sopaipilla con pollo'],
    ['C', 'foto_producto', 'Platillo servido: cuatro tacos de maíz con carne, cebolla y queso, acompañados de salsa amarilla y pico de gallo en recipientes negros sobre plato blanco.', 'Tacos de maíz con carne y salsa amarilla'],
    ['C', 'foto_producto', 'Platillo de chilaquiles verdes con carne deshebrada, crema, queso y salsa roja en molcajete, servido en mesa al aire libre.', 'Chilaquiles verdes con carne en molcajete'],
    ['C', 'foto_producto', 'Platillo tradicional mexicano servido en plato blanco con huevo frito, plátano maduro asado, chícharos, tomate y crema, acompañado de cerveza y bebida refrescante en un ambiente de restaurante con paredes de piedra y arte mural.', 'Huevo frito con plátano'],
    ['C', 'foto_producto', 'Mesa con platillos típicos mexicanos como pollo frito, carne asada, tortillas y salsas, acompañados de bebidas refrescantes en ambiente nocturno.', 'Pollo frito y carne asada'],
    ['C', 'foto_producto', 'Platillo tradicional mexicano servido en plato blanco con salsa verde, queso fresco, cebolla morada y cilantro, acompañado de jugo de naranja y salsa en molcajete, frente a mural de jaguar y selva.', 'Comida yucateca con salsa verde'],
  ],
  gente: [
    ['L', 'foto_local', 'Vista exterior del restaurante con mesas al aire libre.', 'Exterior con mesas'],
    ['L', 'foto_local', 'Interior del restaurante con mesas de madera.', 'Interior'],
    ['G', 'foto_equipo', 'Meseros sonriendo junto a la barra.', 'Equipo del restaurante'],
    ['G', 'foto_trabajo', 'Tres amigas sonríen en su mesa con hamburguesas al frente.', 'Amigas en la mesa'],
    ['G', 'foto_trabajo', 'Una familia posa con sus platos de tacos.', 'Familia en la mesa'],
    ['C', 'foto_producto', 'Tacos de cochinita con cebolla morada en plato de barro.', 'Tacos de cochinita'],
    ['C', 'foto_producto', 'Sopa de lima servida en tazón con tiras de tortilla.', 'Sopa de lima'],
    ['C', 'foto_producto', 'Enchiladas de mole con ajonjolí.', 'Enchiladas de mole'],
    ['C', 'foto_producto', 'Hamburguesa doble con queso y papas.', 'Hamburguesa doble'],
    ['C', 'foto_trabajo', 'Hot dog con tocino y papas a la francesa.', 'Hot dog con tocino'],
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
  const v = [{ titular: 'En pleno Leandro Valle', foto_url: m.fotos[14].url }, { titular: 'Chilaquiles como en casa' }, { titular: 'Pide hoy', foto_url: m.fotos[2].url }];
  const p = portadasPorTitular({ reales, variantes: v, n: 6, colonia: 'Leandro Valle' });
  assert.equal(p[0].que, 'L'); assert.equal(p[1].que, 'C'); assert.equal(p[2].url, m.fotos[2].url);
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

test('Estrellas con muchos platillos: "Mira lo que preparamos" lleva al menos 3, todos de comida', async () => {
  const m = material('coyote'), t = textos(true);
  const h = (await renderPropuestas(brief, m, t, { mapa: 'nuevo', solo: 'AG' })).paginas[0].html;
  const f = fotosDe(h.match(/class="eg-gal-fila[\s\S]*?<\/section>/)?.[0] || '', m);
  assert.ok(f.length >= 3, `${f.length}`); assert.ok(f.every((x) => x.que === 'C'));
});

// 29-dic-2026: lo que rechazó el revisor de la propuesta de prueba.
const { nombreSinFondo } = await import('../src/generador/kit/acomodo_fotos.js');
const TODAS = Object.keys(LUGARES);

test('el nombre del platillo no trae lo que hay detrás ni el recipiente de otra cosa', () => {
  const f = (n) => CASOS.coyote.find((x) => x[3].startsWith(n));
  const [, , altJ, nomJ] = f('Comida yucateca con salsa verde'), [, , altC, nomC] = f('Chilaquiles');
  assert.equal(nombreSinFondo(nomJ, altJ), 'Comida yucateca con salsa verde');
  assert.equal(nombreSinFondo(nomC, altC), 'Chilaquiles verdes con carne');
  assert.equal(nombreSinFondo('Molcajete de arrachera', 'Molcajete de arrachera con nopales, frente a la barra.'), 'Molcajete de arrachera');
  assert.equal(nombreSinFondo('Arrachera en molcajete', 'Arrachera servida en molcajete con queso.'), 'Arrachera en molcajete');
  assert.equal(nombreSinFondo('Tacos con guacamole y limón', 'Tacos con guacamole y limón frente a una pared azul.'), 'Tacos con guacamole y limón');
  assert.equal(nombreSinFondo('Sopa de lima', ''), 'Sopa de lima');
  // Los demás nombres de los casos quedan igual.
  for (const fotos of Object.values(CASOS)) for (const [, , alt, n] of fotos) if (n !== nomJ && n !== nomC) assert.equal(nombreSinFondo(n, alt), n);
});

test('la misma foto en dos archivos (Google y redes) sale una sola vez, también en "Más de nosotros"', async () => {
  for (const letra of TODAS) {
    const m = material('coyote'), plaza = m.fotos[5];
    // La copia va antes que la original en la lista, el caso difícil.
    m.usables.unshift({ id: 'copia', clave: 'copia', tipo: 'foto_local', urls: ['https://x.test/copia-plaza.jpg', plaza.url], copia_de: plaza.clave });
    const h = (await renderPropuestas(brief, m, textos(true), { mapa: 'nuevo', solo: letra })).paginas[0].html;
    assert.ok(!h.includes('copia-plaza'), `${letra}: sale la copia`);
    assert.ok(h.includes('coyote-5.jpg'), `${letra}: falta la plaza`);
  }
});

test('un marco ancho recibe una foto acostada si la hay del mismo tema', () => {
  const pie = { url: 'a', tipo: 'foto_local', alt: 'Interior con neón', ancho: 900, alto: 1600 }, acostada = { url: 'b', tipo: 'foto_local', alt: 'Patio interior', ancho: 1600, alto: 900 };
  assert.equal(repartidor({ reales: [pie, acostada] }).gente({ ancha: true }).url, 'b');
  assert.equal(repartidor({ reales: [pie, acostada] }).gente().url, 'a');
  assert.equal(repartidor({ reales: [pie] }).local({ ancha: true }).url, 'a');
});

test('los detalles de diseño solo entran en las propuestas nuevas', async () => {
  for (const letra of TODAS) for (const nuevo of [true, false]) {
    const h = (await renderPropuestas(brief, material('coyote'), textos(nuevo), { mapa: 'nuevo', solo: letra })).paginas[0].html;
    assert.equal(h.includes('id="acomodo-detalles"'), nuevo && letra !== 'AG', `${letra} ${nuevo}`);
  }
});

test('el correo lleva el tamaño que lo deja en un renglón (Bistró y Cantina)', async () => {
  const b = { ...brief, contacto: { ...brief.contacto, email: 'coyotemayarestaurante@hotmail.com' } };
  for (const [letra, em] of [['AI', 0.6], ['AJ', 0.66]]) {
    const h = (await renderPropuestas(b, material('coyote'), textos(true), { mapa: 'nuevo', solo: letra })).paginas[0].html;
    assert.ok(h.includes(`--letras:${(33 * em).toFixed(1)}`), letra);
  }
});

test('un correo largo se parte antes de la arroba, no a media palabra; lo ya hecho no cambia', async () => {
  const b = { ...brief, contacto: { ...brief.contacto, email: 'coyotemayarestaurante@hotmail.com' } };
  for (const letra of TODAS) for (const nuevo of [true, false]) {
    const h = (await renderPropuestas(b, material('coyote'), textos(nuevo), { mapa: 'nuevo', solo: letra })).paginas[0].html;
    assert.ok(h.includes('href="mailto:coyotemayarestaurante@hotmail.com"'), letra);
    assert.equal(h.includes('coyotemayarestaurante<wbr>@hotmail.com'), nuevo, `${letra} ${nuevo}`);
  }
});

test('la portada con el titular encima (AK) no usa una foto con el letrero del negocio, si hay otra del lugar', async () => {
  const fotos = material('coyote').fotos.concat(material('coyote').local || []).filter((x) => x.url);
  const letrero = fotos.find((x) => /menús laterales/.test(x.alt));
  assert.ok(letrero);
  const otra = portadaSinLetrero(letrero, fotos);
  assert.notEqual(otra.url, letrero.url);
  assert.equal(temaFoto(otra), 'local');
  assert.ok(!deTemporada(otra));
  assert.equal(portadaSinLetrero(letrero, [letrero]).url, letrero.url, 'sin otra foto se queda la misma');
  assert.equal(portadaSinLetrero(otra, fotos).url, otra.url, 'una portada sin letrero no cambia');
});

test('los íconos de redes sin liga miden lo mismo que los demás en AI, AJ y AK', async () => {
  for (const letra of ['AI', 'AJ', 'AK']) {
    const h = (await renderPropuestas({ ...brief, contacto: { ...brief.contacto, instagram: 'negocio' } }, material('coyote'), textos(true), { mapa: 'nuevo', solo: letra })).paginas[0].html;
    assert.match(h, /id="acomodo-detalles">[\s\S]*rs>\.red-pend\{display:inline-grid/, letra);
  }
});
