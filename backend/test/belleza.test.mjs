// Un salón de belleza no habla de comida (28-dic-2026, Sebastián: "Sí, salones"): cómo se reconoce, sus páginas y sus publicaciones. Los
// restaurantes y las cafeterías siguen con sus textos de siempre. Nada de aquí llama a una IA de verdad.
process.env.RENDER_URL = ''; process.env.PUBLIC_URL ||= 'https://ejemplo.test';
import test from 'node:test';
import assert from 'node:assert/strict';
import { esBelleza } from '../src/generador/giros/belleza.js';
import * as B from '../src/mes/belleza.js';

const COMIDA = /platill|comida|antoj|restauran|cafeter|\bcaf[eé]|men[uú] |men[uú]\b(?! de)|cocina|taco|pizza|hamburgues|sabor|\bmordida|ingrediente|\bqueso|\bmesas?\b|desayun|pancake|enchilada|hambre|mesero|\bplato\b|\btazas?\b|para llevar/i;
const sinComida = (t, que) => { const h = COMIDA.exec(t); assert.equal(h && t.slice(Math.max(0, h.index - 60), h.index + 60), null, que); };
const CAFE = { nombre: 'Café Sol', giro: 'Cafetería', bio: '', diferenciador: 'El pan hecho en casa', historia: '', calificacion: 4.6, total_resenas: 230, productos: [{ nombre: 'Latte' }, { nombre: 'Pan dulce' }], resenas: [{ texto: 'El pan es una delicia y el lugar es muy tranquilo', nombre: 'Laura' }], preguntas: [],
  horarios: 'lunes: 13:00–22:30', direccion: { calle: 'Calle 60 455', colonia: 'Centro' }, publicaciones: [], fotos: [1, 2, 3, 4].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, nombre: `cosa ${i}`, que: `foto ${i}` })) };
const SALON = { ...CAFE, nombre: 'Luna Studio', giro: 'Salón de belleza', giro_clave: 'belleza', belleza: true, diferenciador: 'La paciencia con el color', productos: [{ nombre: 'Corte de cabello' }, { nombre: 'Uñas con diseño' }], resenas: [{ texto: 'Karla me tuvo mucha paciencia y me encantó mi corte', nombre: 'Laura' }] };

test('reconoce un salón por lo que dice Google, y no lo confunde con otros salones ni con una estética de mascotas', () => {
  for (const t of ['Salón de belleza', 'Peluquería', 'Barbería', 'Estética', 'Estética unisex', 'Salón de manicura y pedicura', 'Salón de uñas', 'Nail salon', 'Beauty salon', 'Hair salon', 'barber_shop', 'Maquillista', 'Servicio de depilación', 'Estilista']) assert.equal(esBelleza(t), true, t);
  for (const t of ['Salón de eventos', 'Salón de fiestas', 'Restaurante', 'Cafetería', 'Restaurante de barbacoa', 'Bar', 'Estética canina', 'Peluquería canina', 'Clínica de medicina estética', 'Estética dental', 'Escuela de belleza', 'Salón de clases', 'Gimnasio', '', null]) assert.equal(esBelleza(t), false, String(t));
});

test('sus páginas: el mapa, los colores, los ejemplos y los datos de un salón; una cafetería sigue igual', async () => {
  const { varianteDe, mapaNuevo } = await import('../src/generador/giros/index.js'), { paletasPara } = await import('../src/generador/paletas_giro.js'), I = await import('../src/generador/ilustrativas.js'), { tipoPorSubtipo } = await import('../src/generador/datos_ia.js'), F = await import('../src/generador/fotos_por_seccion.js');
  const negocio = { nombre: 'Luna', arquetipo: 'servicios', subtipo: 'belleza', giro_texto: 'Salón de belleza' }, brief = { negocio };
  assert.equal(varianteDe(negocio).variante, 'belleza');
  assert.equal(varianteDe({ arquetipo: 'servicios', subtipo: 'contador_consultor', giro_texto: 'Barbería' }).variante, 'belleza', 'aunque traiga el subtipo de omisión');
  assert.equal(varianteDe({ arquetipo: 'servicios', subtipo: 'contador_consultor', giro_texto: 'Despacho contable' }).variante, 'profesionales');
  assert.equal(mapaNuevo(brief).nombres.contacto, 'Visítanos');
  assert.equal(paletasPara({ arquetipo: 'servicios', subtipo: 'belleza' }).subtipo, 'estetica_spa');
  assert.ok(I.terminosBusqueda(brief).includes('corte de cabello')); assert.equal(I.terminosBusqueda(brief).includes('oficina'), false);
  assert.match(I.ejemplosDe(brief, { servicios: 1 })[0].nombre, /^Corte de cabello/);
  assert.equal(tipoPorSubtipo(brief), 'BeautySalon'); assert.equal(tipoPorSubtipo({ negocio: { ...negocio, giro_texto: 'Barbería' } }), 'BarberShop'); assert.equal(tipoPorSubtipo({ negocio: { arquetipo: 'restaurante', subtipo: 'cafeteria_panaderia' } }), 'CafeOrCoffeeShop');
  assert.match(F.seccionesFotosDe(brief)[0].pide, /tus trabajos/);
});

test('todas las letras de su lista se arman sin una palabra de comida ni de consultorio', async () => {
  const { renderPropuestas } = await import('../src/generador/propuestas_html.js'), { mapaNuevo } = await import('../src/generador/giros/index.js');
  const foto = (n, x = {}) => ({ url: `https://x.test/${n}.jpg`, ancho: 1200, alto: 900, alt: `Trabajo ${n}`, tipo: 'foto_trabajo', clave: `a${n}`, ...x });
  const brief = { negocio: { nombre: 'Luna Studio', giro_texto: 'Salón de belleza', arquetipo: 'servicios', subtipo: 'belleza', ciudad: 'Mérida', estado: 'Yucatán', tamano: 'equipo_pequeno' }, oferta: { items: ['Corte de cabello', 'Color', 'Peinado', 'Manicure'].map((nombre) => ({ nombre, descripcion_corta: 'Con cita' })), diferenciador: 'La paciencia con el color' },
    confianza: { testimonios: [{ texto: 'Me encantó mi corte', nombre: 'Ana' }], cifras: ['320 reseñas en Google con 4.8 estrellas'] }, faq: [{ pregunta: '¿Hay estacionamiento?', respuesta: 'Sí, en la calle.' }], contacto: { whatsapp: '9990000000', horarios: 'lunes: 10:00–19:00', direccion: { calle: 'Calle 1 2', colonia: 'Centro', ciudad: 'Mérida', estado: 'Yucatán' }, redes: {} }, marca: { estilo: 'elegante' } };
  const mat = () => ({ logo: null, logos_extra: [], colores: ['#5B2A45'], hero: foto(1, { tipo: 'foto_local' }), fundador: null, fotos: [], trabajos: [2, 3, 4, 5, 6, 7].map((n) => foto(n)), equipo: [], local: [foto(8, { tipo: 'foto_local' })], resenas: [], catalogos: [], menus: [], otras: [], documentos: [], videos: [], menu_texto: [] });
  const textos = { variantes: Array.from({ length: 70 }, (_, k) => ({ titular: `Tu color con calma ${k}`, subtitulo: 'En el Centro de Mérida', cta: 'Agenda tu cita' })), sobre: 'Un salón de barrio.' }, armadas = [];
  for (const l of mapaNuevo(brief).lista) {
    const { paginas } = await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo', solo: [l] }); assert.equal(paginas.length, 1, l);
    const t = paginas[0].html.replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    sinComida(t.replace(/Men[uú]/g, ''), l); // "Menú" es el botón de navegación en el celular
    assert.doesNotMatch(t, /paciente|consultorio|m[eé]dic|en cada consulta|undefined|cotiza|proyecto terminado/i, l); assert.match(t, /Corte de cabello/, l); assert.match(t, /cita/i, l); armadas.push(l);
  }
  assert.ok(armadas.length >= 12); assert.equal(armadas.includes('BL'), false, 'abre con una ciudad');
  const seis = (await renderPropuestas(brief, mat(), textos, { mapa: 'nuevo' })).paginas; assert.equal(seis.length, 6); assert.equal(seis[0].letra, 'BU'); assert.ok(!/Proyecto destacado/.test(seis.map((p) => p.html).join('')), 'un salón no tiene proyectos');
});

test('los titulares de un salón: se piden 12, sin prometer resultados, y cada página lleva el suyo', async () => {
  const P = await import('../src/generador/propuestas_html.js'), { mapaNuevo } = await import('../src/generador/giros/index.js'), { porLetra } = await import('../src/generador/opciones/registro.js');
  const antes = globalThis.fetch, pidio = []; const contesta = (n) => ({ variantes: Array.from({ length: n }, (_, i) => ({ titular: `Titular ${i}`, subtitulo: 'x', cta: 'Agenda tu cita', foto: '' })), info: [] });
  globalThis.fetch = async (_, o) => { pidio.push(JSON.parse(o.body).messages[0].content); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(contesta(12)) }] })); };
  try {
    const mat = { trabajos: [], local: [], menu_texto: [] }, negocio = { nombre: 'Luna', arquetipo: 'servicios', subtipo: 'belleza', giro_texto: 'Salón de belleza', ciudad: 'Mérida' };
    const t = await P.textosPropuestas({ negocio, oferta: { items: [] } }, mat, { mapa: 'nuevo' }), lista = mapaNuevo({ negocio }).lista;
    assert.match(pidio[0], /^Escribe los textos de 12 propuestas/); assert.match(pidio[0], /nunca un resultado en el cabello/);
    assert.deepEqual(lista.slice(0, 6).map((l) => t.variantes[porLetra(l).indice].titular), [0, 1, 2, 3, 4, 5].map((i) => `Titular ${i}`)); assert.ok(t.variantes.every((v) => v?.titular));
    await P.textosPropuestas({ negocio: { nombre: 'Sol', arquetipo: 'restaurante', giro_texto: 'Cafetería' }, oferta: { items: [] } }, mat, { mapa: 'nuevo' });
    assert.match(pidio[1], /^Escribe los textos de 6 propuestas/); assert.match(pidio[1], /producto, antojo, pedir para llevar/); assert.doesNotMatch(pidio[1], /cabello/);
  } finally { globalThis.fetch = antes; }
});

test('el brief de un salón pide servicios y el botón agenda una cita; el de una cafetería sigue pidiendo platillos', async () => {
  const C = await import('../src/prospectos/construir.js'), g = { servesCoffee: true, delivery: true, takeout: true, reservable: true }, pidio = [], pedir = async (o) => { pidio.push(o); return { data: { giro_texto: 'x', items: [{ nombre: 'y' }] } }; };
  const salon = { nombre: 'Luna', giro: 'belleza', tipo: 'Salón de belleza', celular: '9990000000' }, cafe = { nombre: 'Sol', giro: 'cafeteria', tipo: 'Cafetería', celular: '9990000000' };
  await C.briefConIA(salon, g, { pedir }); await C.briefConIA(cafe, g, { pedir });
  sinComida(`${pidio[0].system} ${pidio[0].contenido} ${JSON.stringify(pidio[0].schema)}`, 'brief'); assert.equal(pidio[0].schema.properties.servicio, undefined);
  assert.match(pidio[1].system, /restaurante o cafetería[\s\S]*platillos/); assert.ok(pidio[1].schema.required.includes('subtipo')); assert.match(pidio[1].contenido, /para_llevar/);
  const s = C.armarBrief(salon, g, {}), c = C.armarBrief(cafe, g, {});
  assert.deepEqual([s.negocio.arquetipo, s.negocio.subtipo, s.modulos], ['servicios', 'belleza', {}]); assert.equal(s.contacto.mensaje_whatsapp_inicial, 'Hola, vi su página y quiero agendar una cita en Luna');
  assert.deepEqual([c.negocio.arquetipo, c.negocio.subtipo, c.modulos.servicio, c.modulos.restaurante], ['restaurante', 'cafeteria_panaderia', 'mixto', { reservaciones: true, entregas_domicilio: true }]); assert.equal(c.contacto.mensaje_whatsapp_inicial, 'Hola, vi su página y quiero hacer un pedido en Sol');
  assert.equal(C.esSalon({ giro: 'cafeterias-restaurantes', tipo: 'Restaurante' }), false);
});

/** Lo que se le manda a la IA en cada paso de las publicaciones de un negocio. */
async function instrucciones(m) {
  const G = await import('../src/mes/guion.js'), I = await import('../src/mes/ideas.js'), T = await import('../src/mes/tendencias.js'), S = await import('../src/mes/pantallas.js'), R = await import('../src/mes/resenas.js'), V = await import('../src/mes/generar.js');
  const out = {}, oye = (k, data = {}) => async (o) => { (out[k] ||= []).push(`${o.system}\n${typeof o.contenido === 'string' ? o.contenido : o.contenido.filter((x) => x.type === 'text').map((x) => x.text).join('\n')}`); return { data }; };
  const pub = { tema: 'corte', texto: 'x', angulo: 'producto', fuente: { cita: 'x' }, escenas: [{ foto: '1', pantalla: 'Trenzas nuevas', voz: 'Mira esto con calma' }], cta: { titulo: 'a', accion: 'b', voz: 'c' } };
  await G.escribir(m, { cuantas: 1, vueltas: 1, pedir: oye('guion') }); await I.proponer(m, { cuantas: 6, pedir: oye('ideas') });
  await G.catalogar(m, { pedir: oye('fotos', { fotos: m.fotos.map((f) => ({ id: f.id, nombre: 'a', que: 'b', sirve: true, temporada: false })) }) }); await G.inventos([pub], m, { pedir: oye('revisor') });
  await S.acomodarPantallas([structuredClone(pub)], m, { pedir: oye('pantallas', { escenas: [{ publicacion: 1, escena: 1, nombra: 'trenzas' }] }) });
  await R.clasificar([{ texto: 'bien', estrellas: 5 }], m, { pedir: oye('resenas') }).catch(() => {});
  await V.mirar({ ...pub, formato: 'x' }, [], m, { pedir: oye('video', { ok: false, fallas: [{ falla: 'nombra otra cosa', tipo: 'foto_no_corresponde' }] }) });
  out.formatos = T.enOrden([], m).map(T.comoFormato);
  return out;
}
test('a la IA que hace las 30 publicaciones de un salón no se le dice nada de comida; a la de una cafetería, lo de siempre', async () => {
  const s = await instrucciones(SALON), c = await instrucciones(CAFE);
  assert.deepEqual(Object.keys(s).sort(), ['fotos', 'formatos', 'guion', 'ideas', 'pantallas', 'resenas', 'revisor', 'video'].sort());
  for (const [k, l] of Object.entries(s)) { assert.equal(l.length, c[k].length, k); for (const t of l) sinComida(t, k); }
  for (const k of ['guion', 'ideas', 'fotos', 'revisor', 'pantallas', 'resenas', 'video']) assert.match(c[k].join('\n'), COMIDA, `${k} de comida`);
  for (const l of Object.values(c)) for (const t of l) assert.doesNotMatch(t, /cabello|uñas|salón de belleza/i);
  assert.match(s.guion[0], /No prometas resultados/); assert.match(s.guion[0], /agenda tu cita/); assert.match(s.ideas[0], /No prometas resultados/); assert.match(s.formatos.join('\n'), /Dime qué te haces/);
  // Cada cambio encontró su frase: si alguien corrige la instrucción de comida, aquí se ve que falta la del salón.
  const de = (k, i = 0) => c[k][i], todos = { GUION: de('guion'), IDEAS: de('ideas'), FOTO: c.fotos[0], DUDAS: c.fotos[1], REVISOR: de('revisor'), PANTALLA: c.pantallas[0], FRASE: c.pantallas[1], RESENAS: de('resenas'), VIDEO: c.video[0], VIDEO_2: c.video[1] };
  for (const [k, t] of Object.entries(todos)) assert.deepEqual(B.sinEncontrar(t, B[k]), [], k);
});

test('los tres ejemplos de un salón pasan las mismas revisiones que una publicación', async () => {
  const { revisar } = await import('../src/mes/guion.js'), l = B.EJEMPLOS.split('\n'); assert.equal(l.length, 3);
  for (const x of l) {
    const [, tema, esc, texto] = /^\d\. ([^|]+) \| (.+) \| texto: (.+)$/.exec(x), escenas = esc.split(' · ').map((e, i) => { const [, pantalla, voz] = /^"(.+)" \/ (.+)$/.exec(e); return { foto: String(i + 1), pantalla, voz }; });
    assert.equal(escenas.length, 3);
    assert.deepEqual(revisar({ angulo: 'pregunta', tema, fuente: { cita: 'La paciencia con el color' }, escenas, cta: { titulo: 'Agenda tu cita', accion: 'Agenda tu cita', voz: 'Escríbenos y agenda tu cita.' }, texto }, SALON), [], x);
  }
});

test('un salón no promete resultados ni habla de salud, salvo que sus datos lo digan', async () => {
  const { revisar } = await import('../src/mes/guion.js'), p = (texto) => ({ angulo: 'producto', tema: 'corte', fuente: { cita: 'La paciencia con el color' }, escenas: [{ foto: '1', pantalla: 'Un *cambio*', voz: 'Hay cambios que se piensan por meses.' }, { foto: '2', pantalla: 'Con calma', voz: 'Trae tus fotos y lo platicamos.' }], cta: { titulo: 'Agenda tu cita', accion: 'Escríbenos', voz: 'Agenda tu cita.' }, texto: `Hay cambios que se piensan por meses y se hacen en una tarde. ${texto} Trae tus fotos y lo platicamos. #merida #cabello` });
  assert.deepEqual(revisar(p('Agenda tu cita.'), SALON), []);
  for (const t of ['Tu cabello más sano desde el primer día.', 'Te verás más joven.', 'Elimina las manchas.', 'Color sin maltratar.', 'Tus uñas duran semanas y duran más.', 'Adiós a la caspa.', 'Resultados que se notan.', 'Te atendemos sin cita.']) assert.match(revisar(p(t), SALON).join(' | '), /promete algo que el negocio no dice/, t);
  assert.deepEqual(revisar(p('Te atendemos sin cita.'), { ...SALON, bio: 'Atendemos sin cita' }), []);
  assert.deepEqual(revisar(p('Resultados que se notan.'), CAFE).filter((x) => !/cita/.test(x)), [], 'esa regla es solo de los salones');
});

test('su giro, su hora de publicar, sus ideas y lo que se le pide fotografiar son de un salón', async () => {
  const { giroReal } = await import('../src/mes/giro.js'), { familiaDe } = await import('../src/mes/horarios.js'), { giroDe } = await import('../src/mes/estudio/giros.js'), { queFotos } = await import('../src/mes/fotos_dueno.js'), { ajustesDe } = await import('../src/mes/ideas.js'), { materialDe } = await import('../src/mes/material.js');
  assert.equal(giroReal({ nombre: 'Salón de Belleza Karla', giro_texto: 'Salón de Belleza Karla', tipo: 'Salón de belleza' }), 'Salón de belleza'); assert.equal(giroReal({ nombre: 'Luna', giro: 'belleza' }), 'Salón de belleza'); assert.equal(giroReal({ nombre: 'Luna', tipo: 'nail_salon' }), 'Salón de uñas');
  for (const n of [{ tipo: 'Salón de belleza', nombre: 'Barba y Bar' }, { tipo: 'Salón de manicura', nombre: 'Nail Bar' }, { giro: 'belleza', nombre: 'Luna' }]) assert.equal(familiaDe(n), 'belleza', n.nombre);
  assert.equal(giroDe({ tipo: 'Salón de manicura', nombre: 'Nail Bar' }).comida, undefined); assert.equal(giroDe({ tipo: 'Bar', nombre: 'La Negrita' }).clave, 'bar'); assert.equal(giroDe({ tipo: 'Salón de eventos' }).clave, 'eventos');
  assert.equal(queFotos({ giro: 'belleza', tipo: 'Salón de belleza' }, { tu: true }), 'tus trabajos, tu salón y tu equipo'); assert.equal(queFotos({ tipo: 'Cafetería' }), 'sus platillos, su local y su equipo');
  const a = ajustesDe(SALON); assert.equal(a.giro, 'belleza'); assert.equal(a.angulos.antojo, 0); assert.equal(ajustesDe(CAFE).giro, 'cafeteria');
  const mat = (n) => materialDe({ folio: 'x', nombre: 'Luna', redes: {}, ...n }, { obtener: async () => null, assetsDe: async () => [] });
  assert.equal((await mat({ giro: 'belleza', tipo: null })).belleza, true); assert.equal((await mat({ giro: 'otro', tipo: 'Peluquería' })).belleza, true); assert.equal('belleza' in (await mat({ giro: 'cafeteria', tipo: 'Cafetería' })), false);
});

test('el brief de un salón no sale sin servicios: se vuelve a pedir, y acepta lo que viene envuelto o en listas de texto (George Márquez Salón, 28-dic-2026)', async () => {
  const C = await import('../src/prospectos/construir.js'), salon = { nombre: 'Luna', giro: 'belleza', tipo: 'Centro de estética' }, dice = (...r) => { let i = 0; return async () => { salon.veces = ++i; return { data: r[Math.min(i, r.length) - 1] }; }; };
  const b = await C.briefConIA(salon, {}, { pedir: dice({}, { giro_texto: 'Salón', items: [] }, { brief: { giro_texto: 'Salón de belleza', items: ['Corte de cabello', { nombre: 'Color' }, {}], testimonios: ['Me encantó', { texto: 'Muy amables', nombre: 'Ana' }], faq: ['¿Abren?', { pregunta: '¿Hacen color?', respuesta: 'Sí.' }] } }) });
  assert.equal(salon.veces, 3); assert.deepEqual(b.items.map((x) => x.nombre), ['Corte de cabello', 'Color']); assert.equal(b.giro_texto, 'Salón de belleza');
  assert.deepEqual(b.testimonios.map((x) => x.texto), ['Me encantó', 'Muy amables']); assert.equal(b.faq.length, 1);
  await assert.rejects(C.briefConIA(salon, {}, { pedir: dice({}) }), /servicios/);
  assert.deepEqual(await C.briefConIA({ nombre: 'Sol', giro: 'cafeteria', tipo: 'Cafetería' }, {}, { pedir: dice({}) }), {}, 'una cafetería sigue igual');
});

test('la portada de un salón: nunca una foto chueca si hay otra; a igual nota, el orden que traían', async () => {
  const { ordenarPortadas } = await import('../src/generador/materiales.js'), f = (u) => ({ url: u, calidad: 'buena' }), notas = { local: { nota: 4, chueca: true }, a: { nota: 3 }, b: { nota: 5, oscura: true }, c: { nota: 5 } };
  const leer = async (x) => { if (!notas[x.url]) throw new Error('sin IA'); return notas[x.url]; }, r = await ordenarPortadas(['local', 'a', 'b', 'c'].map(f), { leer });
  assert.deepEqual(r.map((x) => x.url), ['c', 'b', 'a', 'local']); assert.deepEqual(r.map((x) => x.calidad), ['buena', 'buena', 'buena', 'regular']);
  assert.equal((await ordenarPortadas([f('local')], { leer }))[0].calidad, 'buena', 'si es la única, se queda');
  assert.deepEqual((await ordenarPortadas(['x', 'y'].map(f), { leer })).map((x) => x.url), ['x', 'y'], 'si no se pudo mirar, queda como antes');
  const ya = f('z'); await ordenarPortadas([ya, f('c')], { leer: async (x) => (x === ya ? assert.fail('ya se había mirado') : notas.c), assetDe: (x) => (x === ya ? { analisis: { portada_nota: 0 } } : null) }); assert.equal(ya.calidad, 'regular');
});

test('el texto de "El salón" no cuenta un origen que nadie dio ni dice lo que no tiene', async () => {
  const { sinAusencias } = await import('../src/generador/propuestas_html.js');
  const t = 'Luna es un salón en Caucel. Nace con el propósito de atender sin prisa. No hay historia larga ni fundaciones remotas: es un espacio actual. Aquí te cortan y te pintan el cabello.';
  assert.equal(sinAusencias(t), 'Luna es un salón en Caucel. Aquí te cortan y te pintan el cabello.');
  assert.match(sinAusencias('Luna nació en 2015 con dos sillas. Hoy somos cinco.', 'Abrió en 2015'), /nació en 2015/);
});

test('la página de un salón no afirma lo que nadie dijo; lo que cuentan sus clientas sí vale (George Márquez Salón)', async () => {
  const { prometeDeMas, cuidarSalon, neutra } = await import('../src/generador/giros/belleza_textos.js');
  for (const t of ['Alisa y da forma, sin formol.', 'Para recuperar la salud y vitalidad del cabello', 'Tratamiento reparador', 'Color duradero', 'Te lo garantizamos', 'Uñas sin maltratar', 'Trabajamos con un equipo pequeño', '0% formol', 'No contiene formol', 'Reconstrucción capilar', 'Previene la caída', 'Con certificación internacional', 'Más de 20 años de experiencia', 'Hidrata a profundidad', 'Planchado suave con nanopartículas', 'Con keratina pura', 'Con técnicas precisas']) assert.ok(prometeDeMas(t), t);
  for (const t of ['Corte a tu medida con lavado', 'Rizado permanente', 'Peinado para fiestas y bodas', 'Color completo o retoque de raíz', 'Certificados de regalo', 'Reparación de uñas rotas', 'No atendemos sin cita', 'Salud y Belleza Mérida', 'Nuestro equipo de estilistas te recibe', 'Brillo intenso para labios', 'Limpieza facial profunda']) assert.ok(!prometeDeMas(t), t);
  assert.ok(!prometeDeMas('Alisado sin formol', 'Me encanta que es sin formol'));
  const brief = { negocio: { nombre: 'Luna Salón', giro_texto: 'Centro de estética', subtipo: 'belleza' }, contacto: { direccion: { calle: 'Plaza Luna 31' } }, oferta: { diferenciador: 'Trato amable. Reparan tu cabello.', items: [{ nombre: 'Keratina espejo', descripcion_corta: 'Alisa sin formol' }, { nombre: 'Corte', descripcion_corta: 'Corte con lavado' }, { nombre: 'Masaje' }] }, faq: [{ pregunta: '¿Daña?', respuesta: 'No, es sin químicos' }], confianza: {} };
  const textos = { sobre: 'Luna Salón es un centro de estética en Caucel. Cuidamos la salud de tu cabello.', info: ['Plaza Luna 31', 'Atención rápida'], variantes: [{ titular: 'Cabello sano siempre', subtitulo: 'Agenda tu cita.', cta: 'Llega sin perder tiempo' }, { titular: 'Tu próximo corte', subtitulo: 'Sin esperas innecesarias. Estamos en Caucel.', cta: 'Envíanos una foto' }, { titular: 'Plaza Luna 31, Caucel', cta: 'Revisa los servicios' }, { titular: 'La atención es increíble', cta: 'Reserva tu cita' }] };
  const antes = JSON.stringify([brief, textos]), c = cuidarSalon(brief, textos), t = c.textos.variantes.map((v) => v.titular);
  assert.deepEqual(c.brief.oferta.items.map((x) => x.descripcion_corta), [neutra('Keratina'), 'Corte con lavado', neutra('Masaje', 2)]); assert.ok(c.brief.oferta.items.every((x) => !prometeDeMas(x.descripcion_corta)));
  assert.equal(c.brief.oferta.diferenciador, 'Trato amable.'); assert.equal(c.brief.faq.length, 0); assert.equal(c.brief.negocio.giro_texto, 'Salón de belleza'); assert.equal(c.textos.sobre, 'Luna Salón es un salón de belleza en Caucel.');
  assert.equal(t[1], 'Tu próximo corte'); assert.equal(new Set(t).size, 4, 'cada página con el suyo'); assert.ok(t.every((x) => x && !/sano|Plaza|increíble/.test(x)));
  assert.deepEqual(c.textos.variantes.map((v) => v.cta), ['Agenda tu cita', 'Agenda tu cita', 'Agenda tu cita', 'Reserva tu cita'] /* el mensaje que abre es para agendar, no para mandar una foto */); assert.equal(c.textos.variantes[1].subtitulo, 'Estamos en Caucel.'); assert.deepEqual(c.textos.info, ['Plaza Luna 31']);
  assert.equal(JSON.stringify([brief, textos]), antes, 'no cambia los originales');
  // Lo que el dueño le contó a Ari de sus servicios no se borra; y nunca queda un titular vacío.
  const suyo = { negocio: { nombre: 'Luna' }, oferta: { items: [{ nombre: 'Color', descripcion_corta: 'Tintes sin amoniaco' }] }, confianza: {} }, uno = { variantes: [{ titular: 'Cabello sano' }], sobre: 'Usamos tintes sin amoniaco.', info: ['Sin amoniaco', 'Sin formol'] };
  assert.equal(cuidarSalon(suyo, uno, { dueno: true }).textos.sobre, 'Usamos tintes sin amoniaco.'); assert.deepEqual(cuidarSalon(suyo, uno, { dueno: true }).textos.info, ['Sin amoniaco']); assert.deepEqual(cuidarSalon(suyo, uno, { dueno: true }).brief, suyo);
  assert.equal(cuidarSalon(suyo, uno).textos.sobre, ''); assert.ok(cuidarSalon(suyo, uno).textos.variantes[0].titular);
});

test('la dirección de un salón en una plaza lleva su número de local', async () => {
  const { conLocal } = await import('../src/prospectos/construir.js');
  assert.equal(conLocal('Plaza Luna 31', 'Calle 31, Plaza Luna 31-Local 15 por 20, Caucel'), 'Plaza Luna 31, local 15'); assert.equal(conLocal('Calle 60 455', 'Calle 60 455, Centro'), 'Calle 60 455');
  assert.equal(conLocal('Calle 5 local 3', 'Calle 5 Local 3'), 'Calle 5 local 3'); assert.equal(conLocal('', 'Local 3'), '');
});

test('el brief que llega entero como texto, con saltos de línea o comillas de una reseña, se entiende', async () => {
  const { briefEntendido } = await import('../src/prospectos/construir.js');
  assert.equal(briefEntendido({ _texto: '{"diferenciador":"dicen "buenísimo" todas","items":["Corte","Color"]}' })?.items.length, 2);
  assert.equal(briefEntendido({ _texto: '{"diferenciador":"cortado a la mit' }), null);
});

test('un nombre largo cabe entero al pie de Tablero y de Navaja', async () => {
  const { CSS_NAVAJA } = await import('../src/generador/opciones/navaja/navaja.js');
  assert.match(CSS_NAVAJA, /\.nq-pie-logo \.nq-marca b\{white-space:normal;overflow:visible/);
  const { telefono } = await import('../src/generador/opciones/navaja/navaja.js'); assert.equal(telefono('9991112233'), '999 111 2233'); assert.equal(telefono('5511112233'), '55 1111 2233');
});

test('los diseños de un salón: la firma no cruza el nombre, la foto no queda tapada y nadie inventa de dónde es una clienta', async () => {
  const { logotipo } = await import('../src/generador/opciones/rizo/rizo.js'), { CSS_BALANZA } = await import('../src/generador/opciones/balanza/balanza.js'), { resenasDivan } = await import('../src/generador/opciones/divan/divan.js');
  assert.match(logotipo('George Márquez Salón', 'lt-grande'), /lt-grande baja/); assert.doesNotMatch(logotipo('Luna Salón', 'lt-grande'), /baja/);
  assert.match(CSS_BALANZA, /\.bz-hero-foto\{position:relative;height:74vw\}/);
  assert.doesNotMatch(resenasDivan({ titulo: 'x', testimonios: [{ nombre: 'Ana', texto: 'Bien' }], capturas: [], img: () => '', ciudad: '' }), /<span><\/span>|Mérida/);
  const { esOferta } = await import('../src/generador/materiales.js');
  assert.ok(esOferta({ titulo: 'Corte y color', precio: '$350' })); assert.ok(esOferta({ titulo: '2x1 en manicure' })); assert.ok(!esOferta({ titulo: 'Tarjeta de lealtad', descripcion: 'Junta 10 y llévate 50% en un servicio' })); assert.ok(!esOferta({ titulo: 'George' }));
});

test('una taza con su tarjeta de lealtad no es promoción, y las frases de relleno no salen', async () => {
  const { esOferta, laTomamos } = await import('../src/generador/materiales.js'), { cuidarSalon } = await import('../src/generador/giros/belleza_textos.js');
  assert.ok(!esOferta({ titulo: 'Consigue un servicio', descripcion: '50% en tu visita 10' }, 'Tarjeta de lealtad junto a una taza con el logo'));
  for (const nota of ['Foto de su ficha de Google Maps', 'Publicación de su Instagram', 'Promoción en su facebook: x', 'De su instagram: x']) assert.ok(laTomamos({ nota }), nota);
  assert.ok(!laTomamos({ nota: 'La mandó el negocio por WhatsApp', origen: 'anuncio' })); assert.ok(!laTomamos({}));
  const t = cuidarSalon({ negocio: { nombre: 'Luna' }, oferta: { items: [] } }, { variantes: [{ titular: 'Tu corte de cabello, hecho con atención real', subtitulo: 'Cada corte empieza con escucha, no con tijeras. Escríbenos.', cta: 'Envíanos una foto' }] }).textos.variantes[0];
  assert.doesNotMatch(`${t.titular} ${t.subtitulo}`, /atención real|escucha/); assert.equal(t.cta, 'Agenda tu cita');
});

test('la tarjeta de lealtad que mandó el negocio va con su nombre, no como promoción', async () => {
  const { esLealtad } = await import('../src/generador/materiales.js'), { completarMaterial } = await import('../src/generador/validar_material.js');
  assert.ok(esLealtad(null, 'Tarjeta de fidelización con perforaciones numeradas y taza')); assert.ok(!esLealtad({ titulo: '2x1 en manicure' }, 'Anuncio'));
  const html = '<main><section id="servicios"></section></main>', u = (o) => ({ clave: 'a', tipo: 'promocion', urls: ['https://x.mx/a.jpg'], ...o });
  const una = completarMaterial(html, { usables: [u({ titulo: 'Tarjeta de lealtad' })] }).html; assert.match(una, /<h2>Tarjeta de lealtad<\/h2>/); assert.doesNotMatch(una, /Promoci/);
  assert.match(completarMaterial(html, { usables: [u({})] }).html, /<h2>Promociones<\/h2>/);
});

test('en un salón los recortes cuidan la cara, y su tarjeta de lealtad va antes de Contacto', async () => {
  const { conCaras, prometeDeMas: _, cuidarSalon } = await import('../src/generador/giros/belleza_textos.js'), { completarMaterial } = await import('../src/generador/validar_material.js');
  assert.match(conCaras('<head></head>', { negocio: { subtipo: 'belleza' } }), /main img\{object-position:50% 18%\}[\s\S]*bz-hero-foto\{left:54%\}[\s\S]*nq-banda[\s\S]*<\/style><\/head>/); assert.equal(conCaras('<head></head>', { negocio: { subtipo: 'cafeteria' } }), '<head></head>');
  const html = completarMaterial('<main><section id="servicios"></section><section id="contacto"></section></main>', { usables: [{ clave: 'a', tipo: 'promocion', urls: ['https://x.mx/a.jpg'], titulo: 'Tarjeta de lealtad' }] }).html;
  assert.ok(html.indexOf('id="servicios"') < html.indexOf('Tarjeta de lealtad') && html.indexOf('Tarjeta de lealtad') < html.indexOf('id="contacto"'));
  const v = cuidarSalon({ negocio: { nombre: 'Luna' }, oferta: { items: [] } }, { variantes: [{ titular: 'De corte a color, todo en un solo lugar.', subtitulo: 'Ofrecemos servicios completos', cta: 'Agenda tu cita' }] }).textos.variantes[0];
  assert.doesNotMatch(`${v.titular} ${v.subtitulo}`, /solo lugar|completos/);
});
