// Las 100 reseñas (mes/resenas.js): qué se puede citar, qué se comprueba de lo que dice la IA y qué cambia al escribir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicar, citable, clasificar, contestar, escoger, leer, queLoDicen, recortar, resumir, tocaLeer } from '../src/mes/resenas.js';
import { escribir, guiaResenas, revisar, textoMaterial } from '../src/mes/guion.js';
import { cien, ia, material } from './ayuda/resenas.mjs';

const AHORA = new Date('2026-12-23T18:00:00Z');
const r = (texto, x = {}) => ({ texto, estrellas: 5, fecha: '2026-10-01', nombre: 'Ana', ...x });

test('no se cita una queja, un precio, un horario, una promoción, algo viejo ni una de 3 estrellas', () => {
  const ok = 'El pan de la casa sabe a recién salido del horno y el patio es precioso.';
  assert.equal(citable(r(ok), AHORA), ok);
  for (const [t, x] of [['El pan llegó frío y no regreso nunca más a este lugar.'], ['El desayuno cuesta 120 pesos y vale cada peso, de verdad.'], ['Pagamos $300 por dos y salimos felices de ahí.'], ['Los martes hay 2x1 en cafés y se pone buenísimo.'],
    ['Abren de lunes a viernes y siempre hay lugar en la terraza.'], ['Llegamos a las 9 am y ya había fila para sentarse.'], ['Me dieron el postre gratis por mi cumpleaños, qué lindos.'], [ok, { estrellas: 3 }], [ok, { fecha: '2021-05-01' }], [ok, { estrellas: null }], ['Muy bueno todo']]) assert.equal(citable(r(t, x), AHORA), '', t);
});

test('se recorta al final de una frase, sin cambiar palabras', () => {
  const t = `${'El café es muy bueno y la gente amable. '.repeat(9)}`.trim(), c = recortar(t);
  assert.ok(c.length <= 260 && c.endsWith('.') && t.startsWith(c));
  assert.equal(recortar('palabra '.repeat(60)), '', 'sin una frase completa no se cita a medias');
});

test('un tema solo cuenta las reseñas que de verdad lo mencionan', () => {
  const x = [r('El pan está buenísimo'), r('Los panes de dulce, qué cosa'), r('El patio es fresco'), r('Me encantó el panorama')];
  assert.deepEqual(queLoDicen({ palabras: ['pan', 'panes'], resenas: [1, 2, 3, 4, 99, '2'] }, x), [1, 2]);
  assert.deepEqual(queLoDicen({ palabras: ['bueno', 'lugar'], resenas: [1, 2] }, x), [], 'palabras que no dicen nada no cuentan');
  assert.deepEqual(queLoDicen({ palabras: 'pan', resenas: null }, x), []);
});

test('clasificar: ordena por cuántas lo dicen, tira lo que no está y falla si la IA contesta a medias', async () => {
  const c = await clasificar(cien(), material(), { ahora: AHORA, pedir: ia().pedir });
  assert.deepEqual(c.elogios.map((x) => x.tema), ['el pan de la casa', 'el patio con árboles', 'los hotcakes de plátano']);
  assert.ok(c.elogios[0].nums.length >= c.elogios[1].nums.length);
  assert.deepEqual(c.dudas.map((x) => x.duda), ['¿Hay dónde estacionarse?', '¿Se puede ir con niños?', '¿Hay que esperar mucho?']);
  await assert.rejects(clasificar(cien(), material(), { pedir: async () => ({ data: { elogios: [] } }) }), /incompleta/);
});

test('las citables se turnan los temas y dejan fuera las marcadas, las repetidas y las que no tienen nombre', () => {
  const x = cien(), noCitar = new Set([1, 2]), e = escoger(x, { elogios: [{ tema: 'a', nums: [1, 3, 5, 8] }, { tema: 'b', nums: [2, 4, 6] }], noCitar }, { max: 4, ya: [{ texto: x[2].texto }], ahora: AHORA });
  assert.deepEqual(e.map((y) => y.n), [5, 4, 8, 6]);
  assert.deepEqual(e.map((y) => y.tema), ['a', 'b', 'a', 'b']);
  assert.deepEqual(escoger([r('El patio con árboles es una maravilla de verdad', { nombre: '' })], {}, { ahora: AHORA }), []);
});

test('una duda solo se usa si la respuesta está copiada de los datos; lo demás queda para el dueño', async () => {
  const x = cien(), m = material(), dudas = [{ duda: '¿Hay dónde estacionarse?', nums: [81, 82] }, { duda: '¿Aceptan tarjeta?', nums: [83, 84] }, { duda: '¿Se puede ir con niños?', nums: [85, 86] }];
  const c = await contestar(dudas, x, m, { pedir: async () => ({ data: { respuestas: [{ numero: 1, respuesta: 'Sí, tenemos estacionamiento propio' }, { numero: 2, respuesta: 'Aceptamos todas las tarjetas' }, { numero: 3, respuesta: '' }] } }) });
  assert.deepEqual(c.dudas, [{ duda: '¿Hay dónde estacionarse?', respuesta: 'Sí, tenemos estacionamiento propio', cuantas: 2 }]);
  assert.deepEqual(c.sinRespuesta.map((d) => d.duda), ['¿Aceptan tarjeta?', '¿Se puede ir con niños?']);
});

test('de 100 reseñas: más de donde citar, ninguna queja en los datos y las 3 de antes se quedan', async () => {
  const m = material(), antes = textoMaterial(m), res = await resumir(cien(), m, { pedir: ia().pedir, ahora: AHORA });
  aplicar(m, res);
  assert.equal(m.resenas.length, 3 + 18);
  assert.equal(m.resenas.filter((x) => x.leida).length, 18);
  const t = textoMaterial(m);
  assert.ok(antes.split('\n').every((l) => t.includes(l)), 'no se pierde nada de lo que ya sabía');
  assert.doesNotMatch(t, /tardaron|estacionar[ms]e fue|carísimo|\$|Rodrigo/i, 'ni quejas, ni precios, ni nombres de empleados');
  assert.doesNotMatch(t, /mencionan|reseñas lo dicen/, 'cuántas lo dicen no entra a los datos: nadie lo contó de verdad');
  assert.equal(aplicar(m, res).resenas.length, 21, 'aplicarlo dos veces no las repite');
});

const p = (x = {}) => ({ angulo: 'resena', tema: 'el pan', fuente: { cita: 'El pan de la casa' }, escenas: [{ foto: '1', pantalla: 'El *pan*', voz: 'Lo escribió alguien que vino por primera vez.' }, { foto: '2', pantalla: 'Sus palabras', voz: 'Nosotros nada más lo copiamos aquí abajo.' }],
  cta: { titulo: 'Ven por el tuyo', accion: 'Escríbenos', voz: 'Escríbenos y te esperamos.' }, texto: 'Hay quien viene por el café y se queda por lo que hay en la canasta. Esto nos lo escribió una clienta y nos alegró el día. #merida', ...x });

test('ninguna reseña respalda más de dos publicaciones; con pocas reseñas todo sigue igual', () => {
  const m = material(), cita = (n) => ({ fuente: { cita: m.resenas[0].texto.split(' ').slice(n, n + 4).join(' ') } });
  const previas = [p({ ...cita(0), angulo: 'detalle', tema: 'uno', escenas: [{ foto: '3', pantalla: 'Uno', voz: 'a b c' }] , texto: 'Uno '}), p({ ...cita(1), angulo: 'guia', tema: 'dos', escenas: [{ foto: '3', pantalla: 'Dos', voz: 'a b c' }], texto: 'Dos ' })];
  const x = p({ ...cita(2), angulo: 'pregunta', tema: 'tres' });
  assert.equal(revisar(x, m, { previas, ahora: AHORA }).join(' | '), '');
  const con = aplicar(material(), { resenas: [{ texto: 'El patio con árboles es para quedarse toda la tarde.', nombre: 'Beto' }] });
  assert.match(revisar(x, con, { previas, ahora: AHORA }).join(' | '), /ya hay 2 que salen de la reseña de Laura/);
  assert.match(guiaResenas(con, previas), /YA NO PUEDES CITAR[^]*Laura/);
  assert.equal(guiaResenas(m, previas), '', 'sin lectura, la petición a la IA es la misma de siempre');
});

test('lo que un cliente dijo una vez no autoriza a prometerlo ni a usar sus números en otra publicación', () => {
  const m = aplicar(material(), { resenas: [{ texto: 'Llevo 12 años viniendo y siempre hay música en vivo los sábados.', nombre: 'Beto' }] }), datos = { angulo: 'producto', tema: 'pan', fuente: { cita: 'El pan hecho en casa' } };
  assert.match(revisar(p({ ...datos, texto: `${p().texto} Con música en vivo.` }), m, { ahora: AHORA }).join(' | '), /promete algo/);
  assert.match(revisar(p({ ...datos, texto: `${p().texto} Llevamos 12 abriendo la puerta.` }), m, { ahora: AHORA }).join(' | '), /el número 12/);
  assert.equal(revisar(p({ tema: 'Beto', fuente: { cita: 'Llevo 12 años viniendo' }, texto: `${p().texto} "Llevo 12 años viniendo", escribió Beto.` }), m, { ahora: AHORA }).join(' | '), '');
});

test('al escribir se le dice por dónde empezar y qué dudas resolver; nunca que alguien se quejó', async () => {
  const m = aplicar(material(), await resumir(cien(), material(), { pedir: ia().pedir, ahora: AHORA })); let pidio = '';
  await escribir(m, { cuantas: 1, ahora: AHORA, pedir: async (o) => { pidio ||= o.contenido; return { data: { publicaciones: [p()] } }; }, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }) });
  assert.match(pidio, /LO QUE MÁS ELOGIAN[^]*- el pan de la casa\n- el patio con árboles/);
  assert.match(pidio, /DUDAS QUE FRENAN[^]*¿Hay dónde estacionarse\? Respuesta en los datos: "Sí, tenemos estacionamiento propio"/);
  assert.doesNotMatch(pidio, /tardaron|esperar mucho/i, 'la duda sin respuesta no llega a quien escribe');
});

test('leer: espera a que esté y dice por qué no se pudo', async () => {
  const n = { place_id: 'ChIJ0123456789abcdefghijklm', folio: 'aaaa11' }, van = ['pendiente', 'procesando', 'lista'], rutas = [];
  const l = await leer(n, { cada: 1, pedirA: async (ruta, c) => { rutas.push(ruta); return c ? { id: 'x', estado: 'pendiente' } : { estado: van.shift(), resultado: { resenas: [r('hola')] } }; } });
  assert.equal(l.length, 1); assert.deepEqual(rutas, ['/v1/resenas', ...Array(3).fill('/v1/extracciones/x')]);
  await assert.rejects(leer(n, { cada: 1, pedirA: async (_, c) => (c ? { id: 'x' } : { estado: 'error', resultado: { causa: 'sin_saldo' }, error: 'Apify x 402' }) }), /se le acabó el uso del mes/);
  await assert.rejects(leer(n, { cada: 1, tope: 5, pedirA: async (_, c) => (c ? { id: 'x' } : { estado: 'procesando' }) }), /tardó demasiado/);
});

test('una lectura vigente no se repite, venga la fecha como texto (así la da la base) o como fecha', () => {
  const hace = (dias) => new Date(AHORA - dias * 86400e3);
  for (const como of [(d) => d.toISOString(), (d) => d]) {
    assert.equal(tocaLeer({ leido_en: como(hace(1)), intentado_en: como(hace(1)) }, AHORA), false, 'leída ayer');
    assert.equal(tocaLeer({ leido_en: como(hace(59)) }, AHORA), false);
    assert.equal(tocaLeer({ leido_en: como(hace(61)) }, AHORA), true, 'ya caducó');
    assert.equal(tocaLeer({ leido_en: null, error: 'sin saldo', intentado_en: como(hace(0.1)) }, AHORA), false, 'falló hace 2 horas');
    assert.equal(tocaLeer({ leido_en: null, error: 'sin saldo', intentado_en: como(hace(0.3)) }, AHORA), true, 'falló hace 7 horas');
  }
  assert.equal(tocaLeer(null, AHORA), true);
});
