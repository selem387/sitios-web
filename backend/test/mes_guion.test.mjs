import test from 'node:test';
import assert from 'node:assert/strict';
import { revisar, escribir, sinVago, fotoClara, ordenar, ANGULOS, textoMaterial } from '../src/mes/guion.js';
import { FORMATOS, repartir, pegarSignos, armarPieza, coloresVideo, contraste, porClave } from '../src/mes/plantillas.js';

const m = { nombre: 'Burger Sol', giro: 'hamburguesas', ciudad: 'Mérida', bio: '', diferenciador: 'El pan hecho en casa', historia: '', calificacion: 4.6, total_resenas: 1230,
  productos: [{ nombre: 'Hamburguesa clásica' }, { nombre: 'Papas gajo' }], resenas: [{ texto: 'La carne está jugosa y el pan es una delicia', nombre: 'Laura' }], preguntas: [{ pregunta: '¿Tienen terraza?', respuesta: 'Sí, tenemos mesas al aire libre' }],
  horarios: 'lunes: 13:00–22:30', direccion: { calle: 'Calle 60 455', colonia: 'Centro', ciudad: 'Mérida' }, contacto: '@burgersol', logo: 'https://x.mx/logo.png',
  publicaciones: [{ red: 'instagram', fecha: '2026-12-10', texto: 'Todos los martes 2x1 en hamburguesas clásicas' }, { red: 'instagram', fecha: '2026-12-15', texto: 'Este sábado música en vivo con DJ Tavo' }, { red: 'facebook', fecha: '2026-03-01', texto: 'Todos los jueves de alitas con descuento' }],
  fotos: [1, 2, 3, 4, 5, 6].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, que: `foto ${i}` })) };
const AHORA = new Date('2026-12-22T18:00:00Z');
const p = (x = {}) => ({ angulo: 'producto', tema: 'pan de la casa', fuente: { cita: 'El pan hecho en casa' }, escenas: [{ foto: '1', pantalla: 'El pan *importa*', voz: 'El pan de la casa se nota desde la primera mordida.' }, { foto: '2', pantalla: 'Hecho en casa', voz: 'Lo hacemos nosotros mismos, sin prisas.' }],
  cta: { titulo: 'Ven a probarla', accion: 'Escríbenos', voz: 'Escríbenos y te esperamos.' }, texto: 'Hay hamburguesas que se recuerdan por la carne.\n\nLa nuestra también se recuerda por el pan, porque lo hacemos en casa. #hamburguesas #merida', ...x });
const r = (x, o = {}) => revisar(p(x), m, { ahora: AHORA, ...o }).join(' | ');

test('una publicación con respaldo pasa', () => assert.equal(r({}), ''));
test('nada inventado: cita, números, precios, superlativos y fechas', () => {
  assert.match(r({ fuente: { cita: 'Pan horneado en leña' } }), /no está escrita/);
  assert.match(r({ texto: `${p().texto} Llevamos 25 años` }), /número 25/);
  assert.match(r({ texto: `${p().texto} Solo $90` }), /precios/);
  assert.match(r({ texto: `${p().texto} Somos la mejor hamburguesa de Mérida` }), /presume/);
  assert.match(r({ texto: `${p().texto} Te esperamos este sábado` }), /fecha/);
  assert.match(r({ texto: `${p().texto} Con 20% de descuento` }), /promoción/);
  assert.equal(r({ angulo: 'confianza', tema: 'calificación', fuente: { cita: '4.6 estrellas' }, texto: 'Tenemos 4.6 estrellas y 1,230 reseñas en Google. Gracias a cada persona que se tomó el tiempo de escribir. #gracias #merida' }), '');
});
test('promociones y eventos: solo los recientes que dicen que se repiten', () => {
  const promo = { angulo: 'promocion', tema: '2x1', texto: 'Los martes tenemos 2x1 en hamburguesas clásicas. Tráete a quien siempre te roba las papas y se arregla el asunto. #martes #merida' };
  assert.equal(r({ ...promo, fuente: { cita: 'Todos los martes 2x1 en hamburguesas clásicas' } }), '');
  assert.match(r({ ...promo, fuente: { cita: 'Este sábado música en vivo' } }), /no dice que se repita/);
  assert.match(r({ ...promo, fuente: { cita: 'jueves de alitas con descuento' } }), /no es reciente/);
});
test('fotos reales y distintas, textos de su tamaño y sin repetir ángulo con tema', () => {
  assert.match(r({ escenas: [{ ...p().escenas[0], foto: '99' }, p().escenas[1]] }), /no existe/);
  assert.match(r({ escenas: [p().escenas[0], { ...p().escenas[1], foto: '1' }] }), /repite una foto/);
  assert.match(r({ escenas: [{ ...p().escenas[0], pantalla: 'x'.repeat(50) }, p().escenas[1]] }), /44 letras/);
  assert.match(r({}, { previas: [p()] }), /igual que otra/);
  assert.match(r({ escenas: [{ ...p().escenas[0], pantalla: 'Otro gancho' }, p().escenas[1]], texto: `Otro inicio. ${p().texto}` }, { previas: [p()] }), /mismo ángulo/);
  assert.match(r({ angulo: 'resena', fuente: { cita: 'El pan hecho en casa' } }), /no es de una reseña/);
});

test('lo que no pasa se vuelve a pedir y solo se quedan las buenas', async () => {
  let k = 0; const pedidos = [];
  const pedir = async (o) => { pedidos.push(o.contenido); k++;
    return { data: { publicaciones: [p({ tema: `tema ${k}`, fuente: { cita: 'pan hecho en' }, cta: { ...p().cta, voz: `Te esperamos, ${'abcd'[k - 1]}.` }, escenas: [{ ...p().escenas[0], pantalla: `Gancho *${['uno', 'dos', 'tres', 'cuatro'][k - 1]}*`, voz: `Voz ${'abcd'[k - 1]}` }, { ...p().escenas[1], voz: `Otra ${'abcd'[k - 1]}` }], texto: `Inicio ${['uno', 'dos', 'tres', 'cuatro'][k - 1]}. ${p().texto}` }), p({ fuente: { cita: 'inventada por la IA' } })] } }; };
  const x = await escribir(m, { cuantas: 3, pedir, ahora: AHORA, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }) });
  assert.equal(x.publicaciones.length, 3);
  assert.equal(pedidos.length, 3);
  assert.match(pedidos[1], /ERRORES DE LA TANDA ANTERIOR/);
  assert.match(pedidos[1], /tema 1/, 'le dice cuáles ya están');
});

test('30 publicaciones: usa los 21 formatos en uso antes de repetir y nunca dos seguidas iguales', () => {
  const treinta = Array.from({ length: 30 }, () => ({ escenas: [{}, {}, {}, {}] }));
  const f = repartir(treinta, { fotos: 12, desde: 5 });
  assert.equal(new Set(f.slice(0, 21)).size, 21);
  assert.ok(!f.includes('recap') && !f.includes('vidrio'), 'los montajes sin texto están retirados');
  for (let i = 1; i < 30; i++) assert.notEqual(f[i], f[i - 1]);
  const pocas = repartir(treinta.map(() => ({ escenas: [{}, {}] })), { fotos: 4 });
  assert.ok(pocas.every((c) => porClave.get(c).min <= 2), 'con pocas fotos no escoge montajes que piden más');
  assert.ok(!repartir([{ escenas: [{}, {}, {}, {}], sin: ['revelacion'] }], { fotos: 12 }).includes('revelacion'));
  // Una de las primeras que cambia de estilo no toma el de otra que se ve junto a ella.
  const una = { primera: true, escenas: [{}, {}, {}], sin: ['enfoque'] };
  for (let d = 0; d < 24; d++) assert.ok(!['bn_color', 'elegante'].includes(repartir([una], { fotos: 6, desde: d, junto: ['bn_color', 'elegante'] })[0]));
});

test('una cuenta larga no se corta en el cierre: va el nombre (Escargot, 30-dic-2026)', () => {
  const de = (x) => armarPieza(p(), 'bn_color', { ...m, ...x }).cuerpo, larga = de({ nombre: 'Escargot Panadería Artesanal', contacto: '@escargotpanaderiaartesanal' });
  assert.equal(larga.escenas.at(-1).visual.datos.dato, 'Escargot Panadería Artesanal'); assert.equal(larga.cta.dato, 'Escargot Panadería Artesanal');
  for (const c of ['@burgersol', '@la_trattoria_di_lili', '@taqueria.el.tio.luis', '@cafeorganicomerida', 'Calle 53 504, Centro', '999 123 4567', '']) assert.equal(de({ contacto: c }).escenas.at(-1).visual.datos.dato, c);
  assert.equal(de({ contacto: '@MAREQUEBURGERMERIDA', whatsapp: '9991234567' }).cta.dato, '999 123 4567'); assert.equal(de({ contacto: '@escargotpanaderiaartesanal', nombre: 'EscargotPanaderiaArtesanal' }).cta.dato, '');
  const sinLogo = armarPieza(p(), 'motion_moderna', { ...m, logo: null, nombre: 'Escargot Panadería Artesanal', contacto: '@escargotpanaderiaartesanal' }); assert.equal(sinLogo.cuerpo.escenas.at(-1).apoyo, 'Escargot Panadería Artesanal');
});

test('cada formato arma un pedido completo con las fotos y los colores del negocio, sin imágenes de IA', () => {
  const q = p({ escenas: [1, 2, 3, 4].map((i) => ({ foto: String(i), pantalla: `Texto *${i}*`, voz: `Voz de la escena ${i} aquí.` })) });
  for (const f of FORMATOS) {
    const x = armarPieza(q, f.clave, m, { colores: ['#1b2452', '#ffcc33'], voz: 'es-US-Chirp3-HD-Aoede' }), s = JSON.stringify(x);
    assert.equal(x.tipo, f.tipo, f.clave);
    assert.ok(s.includes('https://x.mx/1.jpg'), f.clave);
    assert.ok(!/generado|prompt/.test(s), f.clave);
    assert.ok(s.includes('Voz de la escena 1'), f.clave);
    if (f.tipo === 'video_spec') { assert.equal(x.cuerpo.escenas.at(-1).rol, 'cta'); assert.equal(x.cuerpo.escenas[0].texto_pantalla, 'Texto 1'); assert.equal(x.cuerpo.marca.primario, '#ffcc33'); }
    if (f.tipo === 'motion') assert.equal(x.cuerpo.escenas.at(-1).tipo, 'cta');
    if (f.tipo === 'plantilla') assert.ok(x.cuerpo.fotos.length >= f.min);
  }
});
test('los colores del video siempre se leen', () => {
  for (const c of [[], ['#ffffff', '#fefefe'], ['#000000'], ['#c0392b', '#ffee00'], null]) { const x = coloresVideo(c); assert.ok(contraste(x.acento, x.fondo) >= 3); assert.ok(contraste('#ffffff', x.fondo) >= 7); }
});
test('ordena para que no queden dos del mismo ángulo juntas', () => {
  const o = ordenar(['a', 'a', 'b', 'b', 'c'].map((angulo, i) => ({ angulo, escenas: [{ foto: String(i) }] }))).map((x) => x.angulo);
  for (let i = 1; i < o.length; i++) assert.notEqual(o[i], o[i - 1]);
  assert.ok(Object.keys(ANGULOS).length >= 20);
  assert.match(textoMaterial(m), /1230/);
});

test('la lista se lee aunque el modelo la mande como texto o envuelta', async () => {
  const { listaDe } = await import('../src/mes/guion.js');
  const l = [{ id: '1' }, { id: '2' }];
  for (const d of [{ fotos: l }, l, { fotos: JSON.stringify(l) }, { fotos: `Aquí va: ${JSON.stringify(l)}` }, { fotos: { fotos: l } }, { fotos: { a: l[0], b: l[1] } }, { fotos: JSON.stringify({ fotos: l }) }]) assert.deepEqual(listaDe(d, 'fotos'), l, JSON.stringify(d));
  for (const d of [null, {}, { fotos: 'nada' }, { fotos: 3 }, { fotos: null }]) assert.deepEqual(listaDe(d, 'fotos'), []);
});

test('los guiones largos se corrigen solos y "hoy" no estorba si sirve cualquier día', async () => {
  const { sinGuion } = await import('../src/mes/guion.js');
  assert.equal(sinGuion('Papas — crujientes'), 'Papas, crujientes'); assert.equal(sinGuion('Abrimos 13:00 – 22:00'), 'Abrimos 13:00-22:00');
  assert.equal(sinGuion('Ven. — Te esperamos'), 'Ven. Te esperamos'); assert.equal(sinGuion('— Hola\nque tal —'), 'Hola\nque tal'); assert.ok(!/[—–]/.test(sinGuion('a—b–c')));
});
test('lo que caduca no pasa; "hoy" y "por la mañana" sueltos sí', () => {
  const con = (t) => r({ texto: `${t} El pan hecho en casa se nota desde la primera mordida y va con cualquiera de nuestras hamburguesas. #BurgerSol` });
  for (const t of ['¿Qué se te antoja hoy?', 'Un café por la mañana cae bien.', 'Cada mañana amasamos.']) assert.ok(!/fecha o temporada/.test(con(t)), t);
  for (const t of ['Solo hoy.', 'Mañana abrimos.', 'Esta Navidad ven.', 'Hoy tenemos algo.', 'Ven este viernes.']) assert.match(con(t), /fecha o temporada/, t);
});

test('los hechos se revisan aparte: lo inventado se corrige una vez y, si sigue, no sale', async () => {
  const { comprobar } = await import('../src/mes/guion.js');
  const buena = p(), mala = p({ tema: 'papas', texto: `Papas con ajo de la casa. ${p().texto}`, escenas: [{ ...p().escenas[0], pantalla: 'Papas' }, p().escenas[1]] }), terca = p({ tema: 'necia', texto: `Carne de búfalo. ${p().texto}`, escenas: [{ foto: '1', pantalla: 'Búfalo', voz: 'La hamburguesa que nadie se esperaba encontrar aquí.' }, { foto: '2', pantalla: 'Pruébala', voz: 'Tráete a quien presume que ya probó todas.' }] });
  const llamadas = [];
  const pedir = async (o) => { llamadas.push(o.contenido);
    const ok = (publicacion) => ({ publicacion, afirmaciones: [{ frase: 'El pan de la casa', respaldo: 'El pan hecho en casa', inventada: false }, { frase: 'pan casero', respaldo: 'pan hecho en casa', inventada: true }] });
    const mal = (publicacion, frase) => ({ publicacion, afirmaciones: [{ frase, respaldo: '', inventada: true }] });
    if (/INVENTADO/.test(o.contenido)) return { data: { publicaciones: [p({ tema: 'papas', texto: `Unas papas al lado. ${p().texto}`, escenas: [{ foto: '1', pantalla: 'Papas', voz: 'Las papas gajo se acaban antes que la plática.' }, { foto: '2', pantalla: 'Pide dos', voz: 'Por eso siempre conviene pedir otra orden.' }] }), terca] } };
    return { data: { revision: [/ajo de la casa/.test(o.contenido) ? mal(1, 'con ajo de la casa') : /búfalo/.test(o.contenido) ? mal(1, 'Carne de búfalo') : ok(1)] } }; };
  const x = await comprobar([buena, mala, terca], m, { pedir, ahora: AHORA });
  assert.deepEqual(x.buenas.map((y) => y.tema), ['pan de la casa', 'papas']); assert.match(x.buenas[1].texto, /Unas papas/); assert.match(x.rechazos.join(), /necia: inventa "Carne de búfalo"/);
  assert.match(llamadas.find((t) => /INVENTADO/.test(t)), /INVENTADO: "con ajo de la casa"/);
  assert.equal(llamadas.filter((t) => !/INVENTADO/.test(t)).length, 5, 'cada publicación se revisa sola: tres y luego las dos corregidas');
  const mudo = await comprobar([buena], m, { pedir: async () => ({ data: {} }), ahora: AHORA });
  assert.equal(mudo.buenas.length, 0, 'si el revisor no contesta, no se da por buena');
});
test('sin horario confirmado no se habla de días ni horas, y las promesas que el negocio no hace no pasan', () => {
  const con = (t, mm = m) => revisar(p({ texto: `${t} ${p().texto}` }), mm, { ahora: AHORA }).join(' | '), sin = { ...m, horarios: '' };
  for (const t of ['Abrimos de 2 a 10 PM.', 'Martes a domingo.', 'De jueves a martes.', 'Hasta las 10 p. m.', 'Todos los días.']) assert.match(con(t, sin), /días ni horas/, t);
  for (const t of ['Listo en minutos.', 'Llega rápido.', 'Sin esperas.', 'Una barra hecha a mano.', 'Pan recién horneado.', 'Reserva tu mesa.']) assert.match(con(t), /promete algo/, t);
  assert.match(con('Así como en la foto 237.'), /menciona la foto/);
  assert.match(con('No es solo comida.'), /frase gastada/); assert.match(con('No es un hot dog cualquiera.'), /frase gastada/);
});
test('un respaldo que no está en los datos no sirve, y lo marcado como inventado no se perdona por parecerse', async () => {
  const { inventos } = await import('../src/mes/guion.js');
  const con = async (afirmaciones) => (await inventos([p()], m, { pedir: async () => ({ data: { revision: [{ publicacion: 1, afirmaciones }] } }) }))[0];
  assert.deepEqual(await con([{ frase: 'carne de Sonora', respaldo: 'carne traída de Sonora cada semana', inventada: false }]), ['carne de Sonora'], 'se inventó el respaldo');
  assert.deepEqual(await con([{ frase: 'pan de masa madre', respaldo: 'pan casa hecho madre', inventada: true }]), ['pan de masa madre']);
  assert.deepEqual(await con([{ frase: 'el pan hecho en casa', respaldo: 'El pan hecho en casa', inventada: false }]), []);
});
test('cada descripción de foto se comprueba antes de usarla: lo dudoso se quita y la que nadie confirma no respalda nada', async () => {
  const { catalogar } = await import('../src/mes/guion.js'), pasos = [];
  const pedir = async (o) => { pasos.push(o.system);
    if (pasos.length === 1) return { data: { fotos: ['1', '2', '3'].map((id) => ({ id, nombre: 'pizza con huevo', que: 'pizza con jamón y huevo poché', sirve: true, temporada: false })) } };
    return { data: { fotos: [{ id: '1', dudas: ['huevo'], nombre: 'pizza con jamón', que: 'pizza con jamón y hojas verdes', igual: false }, { id: '2', dudas: [], nombre: 'pizza con huevo', que: 'pizza con jamón y huevo poché', igual: true }] } }; };
  const f = await catalogar({ ...m, fotos: m.fotos.slice(0, 3) }, { pedir });
  assert.equal(pasos.length, 2); assert.match(pasos[1], /huevo, burrata o queso/);
  assert.deepEqual(f.map((x) => x.que), ['pizza con jamón y hojas verdes', 'pizza con jamón y huevo poché', '']);
  assert.ok(!textoMaterial({ ...m, fotos: [f[0], f[2]] }).includes('huevo'));
});
test('los signos van pegados a la palabra resaltada', () => {
  assert.deepEqual(['¿Le *entras*?', '¿*Sushi con carne*?', 'Mira cómo *cae*', '"*Muy fresco*"', 'Uno: *la viste*'].map(pegarSignos), ['¿Le *entras?*', '*¿Sushi con carne?*', 'Mira cómo *cae*', '*"Muy fresco"*', 'Uno: *la viste*']);
});
test('lo que quedó en duda en una foto no se queda en su nombre ni en su descripción', async () => {
  const { sinDudas } = await import('../src/mes/guion.js');
  const f = sinDudas({ id: '238', nombre: 'pizza con huevo poché y jamón', que: 'pizza con salsa roja, hojas verdes, jamón, queso rallado y un huevo cocido entero en el centro', dudas: ['huevo poché: parece huevo cocido entero'] });
  assert.equal(f.nombre, ''); assert.doesNotMatch(f.que, /huevo/); assert.match(f.que, /jamón/);
  const b = { id: '1', nombre: 'terraza', que: 'mesas', dudas: [] }; assert.equal(sinDudas(b), b);
});

test('cada frase se queda con su foto, y ningún video sale con el estilo que pinta de morado', async () => {
  const { armarPieza, repartir, FORMATOS } = await import('../src/mes/plantillas.js');
  const m = { nombre: 'A', giro: 'hamburguesas', fotos: ['1', '2', '3'].map((id) => ({ id, url: `u${id}` })) };
  const p = { escenas: ['1', '2', '3'].map((foto) => ({ foto, pantalla: 'x', voz: 'y' })), cta: { titulo: 't', accion: 'a', voz: 'v' } };
  for (const c of ['album', 'mesa', 'tira', 'dinamico', 'carrusel']) assert.deepEqual(armarPieza(p, c, m).cuerpo.escenas.slice(0, 3).map((e) => [e.visual.media_url, e.visual.fotos]), [['u1', undefined], ['u2', undefined], ['u3', undefined]], c);
  assert.equal(armarPieza(p, 'mosaico', m).cuerpo.escenas[1].visual.fotos.length, 3, 'el mosaico sí las junta');
  const cien = repartir(Array.from({ length: 100 }, () => p)); assert.ok(!cien.includes('y2k')); assert.ok(FORMATOS.some((f) => f.clave === 'y2k'), 'los videos ya hechos se siguen entendiendo');
});
test('una publicación que sale tarde toma el día libre y no mueve a las demás', async () => {
  const { ponerDiaLibre } = await import('../src/mes/generar.js');
  assert.deepEqual(ponerDiaLibre([{ n: 1, dia: 1 }, { n: 2, dia: null }, { n: 3, dia: 2 }, { n: 4, dia: 3 }]).map((p) => p.dia), [1, 4, 2, 3]);
});

test('negocio vegano: nada de carne si no dice que es vegetal', () => {
  const t = (texto) => revisar(p({ texto: `${texto} ${"El pan lo hacemos en casa todos juntos. ".repeat(3)}` }), { ...m, vegano: true }, { ahora: AHORA }).join(' | ');
  assert.match(t('Una hamburguesa de carne jugosa.'), /habla de carne/); assert.ok(!/habla de carne/.test(t('Una hamburguesa de carne vegetal.')));
  assert.ok(!/número 100|promoción/.test(t('Tacos 100% veganos.'))); assert.match(t('Con 100% de descuento.'), /número 100.*promoción/);
});

test('lo que no se sabe qué es no se dice, ni se le pasa a quien escribe', () => {
  assert.equal(sinVago('Bowl con quinoa, algo rojo y espeso, frijoles negros y algo verde.'), 'Bowl con quinoa, frijoles negros');
  assert.deepEqual(fotoClara({ id: '1', nombre: 'bowl con algo rojo', que: 'Quinoa con frijoles.' }), { id: '1', nombre: '', que: 'Quinoa con frijoles.' });
  assert.match(r({ texto: `${p().texto} Lleva algo blanco picado.` }), /si no se sabe qué es/); assert.ok(!/no se sabe qué es/.test(r({ texto: `${p().texto} Con algo rico en la mano.` })));
});
test('escribe el modelo que mejor redacta; si no contesta, sigue el de siempre', async () => {
  const vistos = [], pedir = (falla) => async (o) => { vistos.push(o.chat || 'de siempre'); if (falla && o.chat) throw new Error('model: not found'); return { data: { publicaciones: [p()] }, usage: {} }; };
  const x = await escribir(m, { cuantas: 1, pedir: pedir(false), comprueba: async (l) => ({ buenas: l, rechazos: [] }) }); assert.equal(x.publicaciones.length, 1); assert.notEqual(vistos[0], 'de siempre');
  vistos.length = 0; assert.equal((await escribir(m, { cuantas: 1, pedir: pedir(true), comprueba: async (l) => ({ buenas: l, rechazos: [] }) })).publicaciones.length, 1); assert.equal(vistos[1], 'de siempre');
});

test('una invitación o una pregunta suelta no cuentan como dato inventado; una pregunta que afirma sí', async () => {
  const { inventos } = await import('../src/mes/guion.js');
  const ve = async (frase) => (await inventos([p()], m, { pedir: async () => ({ data: { revision: [{ publicacion: 1, afirmaciones: [{ frase, respaldo: '', inventada: true }] }] } }) }))[0].length;
  for (const f of ['Ven a sentarte.', 'Ven a probarla.', '¿Ya probaste algo vegano?', 'Etiquétalo', 'Trae a los tuyos']) assert.equal(await ve(f), 0, f);
  for (const f of ['¿Sabías que reciben gatos?', '¿Tenemos estacionamiento gratis?', 'Ven a probar la salsa de habanero ahumado', 'Reciben a los felinos']) assert.equal(await ve(f), 1, f);
});

test('la pasarela: se pide el modelo por su nombre, y si contesta otro no se acepta; el gasto se anota con el que contestó', async () => {
  const { pedirJSON } = await import('../src/entrevista/claude.js'), { config } = await import('../src/config.js'), antes = globalThis.fetch, clave = config.anthropicApiKey; config.anthropicApiKey = 'x';
  const pone = (cuerpo, h = {}) => { globalThis.fetch = async (u, o) => { pone.url = u; pone.b = JSON.parse(o.body); return new Response(JSON.stringify(cuerpo), { headers: h }); }; };
  try {
    const chat = { choices: [{ message: { content: '```json\n{"publicaciones":[]}\n```' } }], usage: { prompt_tokens: 5, completion_tokens: 7 } };
    pone(chat, { 'x-ia-modelo': 'qwen4-max' }); const r = await pedirJSON({ system: 's', contenido: 'c', chat: 'qwen4-max' });
    assert.deepEqual([r.data, r.usage, r.model], [{ publicaciones: [] }, { input_tokens: 5, output_tokens: 7 }, 'qwen4-max']); assert.match(pone.url, /chat\/completions$/); assert.equal(pone.b.model, 'qwen4-max');
    pone(chat, { 'x-ia-modelo': 'deepseek/deepseek-v4.1-flash' }); await assert.rejects(pedirJSON({ system: 's', contenido: 'c', chat: 'qwen4-max' }), /contestó deepseek/);
    pone({ content: [{ type: 'tool_use', name: 'responder', input: { a: 1 } }], _gateway: { modelo: 'qwen-plus' } }); assert.equal((await pedirJSON({ system: 's', contenido: 'c' })).model, 'qwen-plus');
  } finally { globalThis.fetch = antes; config.anthropicApiKey = clave; }
});
test('una escena no puede ser la descripción de su foto ni repetir la voz de otra publicación', () => {
  const mm = { ...m, fotos: m.fotos.map((f, i) => (i ? f : { ...f, nombre: 'bowl', que: 'Lechuga, frijoles negros, trozos fritos, salsa verde y totopos dorados.' })) }, q = p(), con = (voz) => ({ ...q, escenas: [{ ...q.escenas[0], foto: mm.fotos[0].id, voz }, ...q.escenas.slice(1)] });
  assert.match(revisar(con('Frijoles negros, trozos fritos, salsa verde y totopos.'), mm).join(), /solo describe la foto/); assert.doesNotMatch(revisar(con('¿Y si hoy la ensalada es la que se antoja?'), mm).join(), /describe la foto/);
  assert.match(revisar(con('¿Y si hoy la ensalada es la que se antoja?'), mm, { previas: Array(2).fill(con('Hoy la ensalada sí se antoja, ¿y si pides?')) }).join(), /repite la de otras/);
});

test('un video hecho con un formato retirado se hace otra vez con otro, sin tocar los demás ni los que pidió el equipo', async () => {
  const { cambiarGuiones } = await import('../src/mes/generar.js');
  const g = (n) => ({ tema: `t${n}`, texto: `x${n}`, escenas: [1, 2, 3].map((i) => ({ foto: String(i), pantalla: `P${i}`, voz: `v${i}` })), cta: { titulo: 'T', voz: 'V', accion: 'A' } });
  const aMano = [1, 2, 3, 4].map(g), pubs = aMano.map((x, i) => ({ ...structuredClone(x), n: i + 1, dia: i + 1, estado: 'lista', video: `v${i}`, formato: ['cine', 'recap', 'vidrio', 'vidrio'][i], ...(i === 3 ? { rehecha: true } : {}) }));
  assert.deepEqual(cambiarGuiones(pubs, aMano, { fotos: Array.from({ length: 9 }, (_, i) => ({ id: String(i + 1) })) }), [2, 3]);
  assert.deepEqual(pubs.map((x) => x.estado), ['lista', 'pendiente', 'pendiente', 'lista']);
  assert.deepEqual(pubs.map((x) => x.dia), [1, 2, 3, 4]);
  for (const x of pubs.slice(1, 3)) { assert.ok(!x.video); assert.ok(!porClave.get(x.formato).retirado); assert.equal(x.version, 1); }
  assert.equal(pubs[1].texto, 'x2');
});

test('si no se puede oír un video se intenta dos veces y queda dicho por qué', async () => {
  const { transcribirAudio } = await import('../src/entrevista/claude.js'), { config } = await import('../src/config.js'), antes = globalThis.fetch, era = [config.openaiApiKey, config.transcribirUrl], log = console.error; config.openaiApiKey = ''; config.transcribirUrl = 'https://t.mx';
  let n = 0; const dicho = []; console.error = (x) => dicho.push(x);
  globalThis.fetch = async () => (n++ ? new Response(JSON.stringify({ texto: 'hola' })) : new Response(JSON.stringify({ error: 'saturado' }), { status: 429 }));
  try { assert.equal((await transcribirAudio('u', { espera: 1 })).texto, 'hola'); assert.equal(n, 2); assert.match(dicho.join(), /servicio 429: saturado/); } finally { globalThis.fetch = antes; [config.openaiApiKey, config.transcribirUrl] = era; console.error = log; }
});
test('una misma frase de una reseña no sale en dos publicaciones', () => {
  const q = p({ angulo: 'resena', fuente: { cita: m.resenas[0].texto } });
  assert.match(revisar(q, m, { previas: [q] }).join(), /esa misma frase de la reseña/); assert.doesNotMatch(revisar(q, m).join(), /misma frase/);
});

test('si el servicio de siempre no oye, se oye por la pasarela; directo a Anthropic no se intenta', async () => {
  const { transcribirAudio } = await import('../src/entrevista/claude.js'), { config } = await import('../src/config.js'), antes = globalThis.fetch, era = { ...config }, log = console.error; console.error = () => {};
  Object.assign(config, { openaiApiKey: '', transcribirUrl: 'https://t.mx', anthropicApiKey: 'x', anthropicBaseUrl: 'http://pasarela' }); const van = [];
  globalThis.fetch = async (u, o) => { van.push(u); return u === 'https://t.mx' ? new Response('{"error":"404 modelo retirado"}', { status: 502 }) : (assert.equal(JSON.parse(o.body).messages[0].content[0].input_audio.data, 'https://v.mx/n.ogg'), new Response(JSON.stringify({ choices: [{ message: { content: 'hola' } }] }))); };
  try { assert.equal((await transcribirAudio('https://v.mx/n.ogg', { espera: 1 })).texto, 'hola'); assert.deepEqual(van, ['https://t.mx', 'http://pasarela/v1/chat/completions']);
    van.length = 0; config.anthropicBaseUrl = 'https://api.anthropic.com'; assert.equal(await transcribirAudio('https://v.mx/n.ogg', { espera: 1 }), null); assert.deepEqual(van, ['https://t.mx', 'https://t.mx']);
  } finally { globalThis.fetch = antes; Object.assign(config, era); console.error = log; }
});

test('de un video se manda solo su audio; si no se puede separar, se manda su dirección', async () => {
  const { transcribirAudio } = await import('../src/entrevista/claude.js'), { config } = await import('../src/config.js'), { execFileSync } = await import('node:child_process'), fs = await import('node:fs');
  const f = `/tmp/oir-${process.pid}.mp4`; let hay = true; try { execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=d=1', '-f', 'lavfi', '-i', 'color=s=64x64:d=1', '-shortest', f]); } catch { hay = false; }
  const antes = globalThis.fetch, era = { ...config }, log = console.error; console.error = () => {}; Object.assign(config, { openaiApiKey: '', transcribirUrl: '', anthropicApiKey: 'x', anthropicBaseUrl: 'http://pasarela' }); let mando;
  const con = async (video) => { globalThis.fetch = async (u, o) => { if (!o.body) return new Response(video); mando = JSON.parse(o.body).messages[0].content[0].input_audio.data; return new Response(JSON.stringify({ choices: [{ message: { content: 'hola' } }] })); }; return (await transcribirAudio('https://x.mx/v.mp4', { espera: 1 })).texto; };
  try { assert.equal(await con('no es un video'), 'hola'); assert.equal(mando, 'https://x.mx/v.mp4'); if (hay) { await con(fs.readFileSync(f)); assert.match(mando, /^data:audio\/mpeg;base64,/); } } finally { globalThis.fetch = antes; Object.assign(config, era); console.error = log; fs.rmSync(f, { force: true }); }
});

test('al cambiar solo el video, quien lo escribe recibe el texto que se queda', async () => {
  const van = []; const pedir = async (x) => { van.push(JSON.stringify(x)); return { publicaciones: [] }; };
  await escribir(m, { cuantas: 1, pedir, nota: 'más corto', texto: 'Ven por tu favorita', comprueba: async (l) => ({ buenas: l, rechazos: [] }) }).catch(() => {});
  assert.match(van[0], /SOLO CAMBIA EL VIDEO/); assert.match(van[0], /Ven por tu favorita/); van.length = 0;
  await escribir(m, { cuantas: 1, pedir, comprueba: async (l) => ({ buenas: l, rechazos: [] }) }).catch(() => {}); assert.doesNotMatch(van[0], /SOLO CAMBIA/);
});

test('retocar: corrige la misma publicación; si solo cambia el texto se queda con su video', async () => {
  const { retocar } = await import('../src/mes/guion.js'), de = p(), hechos = { revision: [{ publicacion: 1, afirmaciones: [] }] };
  const con = (x, rev = hechos) => async (o) => ({ data: o.schema.properties.revision ? rev : { publicaciones: [x] } });
  const corto = de.texto.replace(' #hamburguesas #merida', '');
  // Lo que pidió es del texto: aunque la IA mueva la voz, el video no cambia.
  let [r] = await retocar([de], m, ['El texto más corto'], { solo: true, ahora: AHORA, pedir: con({ ...de, texto: corto, escenas: de.escenas.map((e) => ({ ...e, voz: 'otra cosa' })) }) });
  assert.equal(r.texto, corto); assert.equal(r.mismoVideo, true); assert.deepEqual(r.escenas, de.escenas); assert.equal(r.tema, de.tema);
  // No quedó más corta, no cambió nada, o inventa: no se da por buena.
  for (const [x, rev] of [[{ ...de, texto: `${de.texto} Y ven con hambre.` }], [{ ...de, texto: corto }, { revision: [{ publicacion: 1, afirmaciones: [{ frase: 'Envío gratis en todo el país', respaldo: '', inventada: true }] }] }]]) assert.deepEqual(await retocar([de], m, ['más corta'], { ahora: AHORA, pedir: con(x, rev) }), [null]);
  // No le tocaba el cambio: se queda igual, no se escribe otra.
  assert.equal((await retocar([de], m, ['sin emojis'], { ahora: AHORA, pedir: con(de) }))[0].igual, true);
  // Si la IA se salta una, cada quien se queda con su texto.
  const otra = { ...de, tema: 'la terraza', texto: `${corto} En la terraza.` }, dos = async (o) => ({ data: o.schema.properties.revision ? hechos : { publicaciones: [{ ...otra, texto: corto }] } });
  const par = await retocar([de, otra], m, ['más corta'], { solo: true, ahora: AHORA, pedir: dos }); assert.ok(par[0].texto.length < de.texto.length && de.texto.startsWith(par[0].texto.slice(0, 30))); assert.equal(par[1].texto, corto);
  // Dos del mismo tema: cada una con la suya. Y "más corto" con el mismo texto no cuenta como hecho.
  const gem = { ...de, angulo: 'antojo', escenas: [...de.escenas].reverse(), texto: `${corto} Con hambre.` }, pg = await retocar([de, gem], m, ['sin hashtags'], { solo: true, ahora: AHORA, pedir: async (o) => ({ data: o.schema.properties.revision ? hechos : { publicaciones: [{ ...gem, texto: `${corto} Gemela.` }, { ...de, texto: corto }] } }) });
  assert.equal(pg[0].texto, corto); assert.match(pg[1].texto, /Gemela/);
  assert.ok((await retocar([de], m, ['más corto'], { solo: true, ahora: AHORA, pedir: con(de) }))[0].texto.length < de.texto.length); assert.deepEqual(await retocar([de], m, ['más corto y más serio'], { solo: true, ahora: AHORA, pedir: con(de) }), [null]);
  // Con otra cantidad de escenas ya es otra publicación.
  assert.deepEqual(await retocar([de], m, ['más seria'], { ahora: AHORA, pedir: con({ ...de, texto: corto, escenas: de.escenas.slice(1) }) }), [null]);
  [r] = await retocar([de], m, ['más seria'], { ahora: AHORA, pedir: con({ ...de, texto: corto, escenas: de.escenas.map((e, i) => (i ? e : { ...e, voz: de.escenas[1].voz })) }) });
  if (r) assert.equal(r.mismoVideo, false);
});

test('más corto: si la IA no puede, se acorta quitando frases, sin inventar', async () => {
  const { acortar, retocar, soloMasCorto } = await import('../src/mes/guion.js');
  const t = 'Hay lugares que se reconocen antes de entrar. El nuestro tiene plantas en la fachada.\n\nAdentro la cosa va sin prisa: algo de comer y mesa para rato.\n\nAbrimos todos los días, de 9 de la mañana a 11 de la noche.\n\nTe esperamos en Tekom.\n\n#EstaciónCafé #Tekom #Cafetería';
  const c = acortar(t); assert.ok(c.length < t.length * 0.7); assert.match(c, /^Hay lugares/); assert.match(c, /de 9 de la mañana a 11 de la noche/); assert.equal(c.match(/#/g).length, 2);
  assert.equal(soloMasCorto(['Que el texto sea más corto y sin tantos hashtags']), true); assert.equal(soloMasCorto(['más corto y más serio']), false); assert.equal(soloMasCorto(['sin emojis']), false);
  let n = 0; const de = p({ texto: t }), malo = async (o) => { if (o.schema.properties.revision) return { data: { revision: [{ publicacion: 1, afirmaciones: [{ frase: 'Aquí se regala el postre', respaldo: '', inventada: true }] }] } }; n++; return { data: { publicaciones: [{ ...de, texto: `${c} Aquí se regala el postre.` }] } }; };
  const [r2] = await retocar([de], m, ['Que el texto sea más corto y sin tantos hashtags'], { solo: true, ahora: AHORA, pedir: malo });
  assert.equal(r2.texto, c); assert.equal(r2.mismoVideo, true); assert.equal(n, 2, 'se intenta una vez más, no sin fin');
});

test('acortar no quita el dato, no parte frases a la mitad y respeta lo que pidió', async () => {
  const { acortar, soloMasCorto } = await import('../src/mes/guion.js');
  // La primera anuncia lo que sigue: su dirección se queda.
  const n = acortar('Para que nadie llegue tarde con el pretexto de que se perdió:\n\nCalle del parque, junto a la iglesia.\n\nGuarda esta publicación y mándasela a quien siempre llega tarde a todos lados.\n\n#Mérida');
  assert.match(n, /se perdió:\n\nCalle del parque, junto a la iglesia\./); assert.doesNotMatch(n, /Guarda/);
  const h = acortar('El domingo también abrimos. Hay quien viene por el desayuno y se queda a la sobremesa, y nos encanta que así sea.\n\nDe 8 a 2 de la tarde, sin reservar.\n\nLa mesa de la ventana es la primera que se ocupa, ya lo sabes.\n\nTe esperamos.\n\n#Uno #Dos #Tres');
  assert.match(h, /De 8 a 2 de la tarde/); assert.match(h, /#Uno #Dos$/); assert.doesNotMatch(h, /ventana/);
  const d = acortar('Estamos en Av. Colón, frente al parque. El Dr. Pérez viene cada mañana por su café y siempre pide el mismo, con doble carga y sin azúcar.\n\nLas mesas de afuera se llenan temprano, así que conviene llegar con tiempo.\n\nVen a conocernos.');
  assert.match(d, /^Estamos en Av\. Colón, frente al parque\./); assert.doesNotMatch(d, /El Dr\.(\s|$)(?!Pérez)/);
  const g = acortar('En #Mérida hace calor y en #EstaciónCafé hay frappé. Lo servimos en vaso grande, con mucho hielo y crema encima si la quieres.\n\nEs de lo que más nos piden cuando aprieta el sol de la tarde y nadie quiere cocinar.\n\nVen por el tuyo. #Uno', { hashtags: 0 });
  assert.match(g, /^En #Mérida hace calor y en #EstaciónCafé hay frappé\./); assert.doesNotMatch(g, /#Uno/);
  const c = acortar('¿Tienen lugar para comer con calma? Sí, hay patio con sombra.\n\nMucha gente nos lo pregunta por mensaje antes de venir, sobre todo los fines de semana, cuando vienen con niños y con los abuelos.\n\n¿Tienes otra duda?', { cita: 'patio con sombra' });
  assert.match(c, /hay patio con sombra/);
  assert.equal(soloMasCorto(['Que el texto sea menos corto']), false); assert.equal(soloMasCorto(['está muy corto']), false); assert.equal(soloMasCorto(['Texto más corto y sin hashtags']), true); assert.equal(soloMasCorto(['cortito']), true); assert.equal(soloMasCorto(['Que sea breve']), true); assert.equal(soloMasCorto(['Textos cortos']), true); assert.equal(soloMasCorto(['quedó muy corto']), false);
});

test('pideCorta entiende cómo lo piden, y el cabello corto no cuenta', async () => {
  const { pideCorta, acortar } = await import('../src/mes/guion.js');
  for (const t of ['Está muy largo, hazlo más corto', 'Que esta publicación sea más corta', 'Más corto, no tan largo', 'Que el texto sea más corto y no use tantos hashtags', 'Los textos son muy largos, que sean más cortos', 'Que sea muy corto', 'breve', 'menos texto']) assert.equal(pideCorta(t), true, t);
  for (const t of ['Quedó muy corto', 'Está corto', 'menos corto', 'Que hable también de cabello corto', 'Que salga el pelo más corto', 'El video se corta', 'más serio']) assert.equal(pideCorta(t), false, t);
  assert.match(acortar('Duda frecuente: "¿tienen lugar para comer o es solo para llevar?" Tenemos lugar.\n\nPuedes venir con la familia, escoger tu mesa y quedarte el rato que quieras, que para eso es la sobremesa.\n\nDéjala en los comentarios.'), /Tenemos lugar\./);
});

test('acortar no cambia el sentido ni quita la condición de una promoción', async () => {
  const { acortar } = await import('../src/mes/guion.js'), relleno = 'Nos gusta recibirte con calma, con la mesa puesta y sin que nadie te apure para nada.';
  assert.match(acortar(`Hay desayunos que se olvidan antes de mediodía. Este no. ${relleno}\n\n¿Con cuántos te despiertas tú?\n\n#Uno`), /mediodía\. Este no\./);
  assert.match(acortar(`Martes de descuento en toda la barra. Es solo en la sucursal Centro y presentando tu credencial de estudiante.\n\n${relleno} ${relleno}\n\nTe esperamos con gusto.`), /presentando tu credencial/);
  assert.match(acortar(`"Nos orientaron muy bien sobre qué pedir. Todo salió rápido. ¡Delicioso!"\n\n${relleno} ${relleno}\n\n¿Y tú qué pides?`), /¡Delicioso!"/);
  assert.match(acortar(`Tu cita con la Gral. Méndez empieza con un café. ${relleno}\n\nEscríbenos.`), /Gral\. Méndez empieza/);
  assert.doesNotMatch(acortar(`Nadie ha propuesto nada para el viernes. ${relleno}\n\nEtiqueta a quien siempre organiza y a quien siempre llega tarde a todo.\n\nO a quien le toca pagar.`) || '', /nada para el viernes\.\n\nO a quien/);
});

test('si al segundo intento regresa igual, no le tocaba: se queda y no se escribe otra', async () => {
  const { retocar } = await import('../src/mes/guion.js'); let n = 0; const de = p({});
  const pedir = async (o) => (o.schema.properties.revision ? { data: { revision: [{ publicacion: 1, afirmaciones: [{ frase: 'Aquí se regala el postre', respaldo: '', inventada: true }] }] } } : { data: { publicaciones: [n++ ? de : { ...de, texto: `${de.texto} Aquí se regala el postre.` }] } });
  const [r2] = await retocar([de], m, ['sin emojis'], { solo: true, ahora: AHORA, pedir }); assert.equal(r2.igual, true); assert.equal(r2.texto, de.texto); assert.equal(n, 2);
});

test('las que se ven juntas abren con fotos distintas mientras alcancen, y se le dice cuáles ya abren', async () => {
  const { yaAbre, escribir } = await import('../src/mes/guion.js'), j = { ...m, primeras: 3 };
  const otra = p({ tema: 'la terraza', escenas: [{ ...p().escenas[0], foto: '1' }, { ...p().escenas[1], foto: '2' }] });
  assert.match(yaAbre(p(), [otra], j).join(), /la foto 1 ya abre otra/); assert.deepEqual(yaAbre(p(), [otra], m), []);
  assert.deepEqual(yaAbre(p(), j.fotos.map((f) => p({ escenas: [{ foto: f.id }] })), j), [], 'si ya abren todas, no se pide lo imposible');
  let vio = '', n = 0; await escribir(j, { cuantas: 1, previas: [otra], ahora: AHORA, vueltas: 3, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { vio += String(o.contenido); n++; return { data: { publicaciones: [p()] } }; } });
  assert.match(vio, /Foto 1[^\n]*YA ABRE OTRA/); assert.ok(n <= 3, 'no gasta vueltas sin fin');
  const pide = async (x) => { let c = ''; await escribir(x, { cuantas: 1, ahora: AHORA, vueltas: 1, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { c += String(o.contenido).split('FOTOS (')[1].split('\nFoto ')[0]; return { data: { publicaciones: [p()] } }; } }); return c; };
  assert.match(vio, /Un dato se dice igual en la voz/); assert.match(await pide({ ...j, horarios: 'lunes: 8:00–13:00' }), /si el negocio cierra a la una/); assert.doesNotMatch(await pide({ ...j, horarios: null }), /cierra a la una/);
  assert.doesNotMatch(await pide({ ...j, belleza: true }), /platillo|café/i); assert.doesNotMatch(await pide(m), /Un dato se dice igual/, 'un mes normal sigue igual');
});
