// La pantalla no nombra lo que la foto no muestra (Korean Grill, 23-dic-2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { acomodarPantallas, esSubtitulo, PANTALLAS_V } from '../src/mes/pantallas.js';

const m = { nombre: 'Korean Grill', giro: 'restaurante', productos: [{ nombre: 'Rapokki con queso' }], resenas: [], preguntas: [], publicaciones: [], fotos: [
  { id: '133', nombre: 'postre con fresas', que: 'hielo picado con fresas y helado' }, { id: '136', nombre: 'fideos y bibimbap', que: 'plato de fideos y bibimbap en tazón' },
  { id: '137', nombre: 'fachada', que: 'fachada blanca con letrero' }, { id: '138', nombre: 'bibimbap', que: 'tazón con carne, huevo y verduras' }] };
const p = (n, escenas) => ({ n, angulo: 'reto', tema: `tema ${n}`, fuente: { cita: 'Rapokki con queso' }, texto: `Texto ${n} de la publicación que explica con calma lo que se ofrece en el restaurante y termina invitando a venir. #KoreanGrill`,
  escenas: escenas.map(([foto, pantalla, voz]) => ({ foto, pantalla, voz })), cta: { titulo: 'Ven a probarlo', accion: 'Escríbenos', voz: 'Aquí te esperamos.' } });
// La primera petición dice qué nombra cada escena; la segunda escribe las frases, en el orden de los casos.
const con = (l) => async (o) => (/escena por escena|por CADA escena/.test(o.system) ? { data: { escenas: l.map((x) => ({ foto: '', ...x })) } } : { data: { casos: l.filter((x) => !x.sola).map((x, i) => ({ caso: i + 1, va_bien: Boolean(x.bien), frase: x.pantalla || '' })) } });
const comprueba = async () => [[]];

test('cambia la foto por una que sí lo muestra y, si no hay, la frase; lo demás no se toca', async () => {
  const a = p(1, [['137', '¿Te animas al *reto*?', 'Pide rapokki sin trabarte.'], ['138', 'Rapokki con *queso*', 'Está en el menú del restaurante.']]);
  const b = p(2, [['137', '¿Algo *dulce*?', 'Después de comer siempre cae.'], ['138', 'Hielo con *fresas*', 'Llega en copa de cristal.']]);
  const c = p(3, [['137', 'Los *martes* cerramos', 'Mejor avisarte antes.'], ['138', 'Ven *otro día*', 'Escoge el que quieras.']]), igual = structuredClone(c);
  const voz = a.escenas[1].voz, texto = a.texto;
  const r = await acomodarPantallas([a, b, c], m, { comprueba, pedir: con([{ publicacion: 1, escena: 2, nombra: 'rapokki', pantalla: 'Dilo *completo*' }, { publicacion: 2, escena: 2, nombra: 'fresas', foto: '133', pantalla: 'x' }]) });
  assert.deepEqual(r, [1, 2]);
  assert.deepEqual([a.escenas[1].pantalla, a.escenas[1].foto, a.escenas[1].voz, a.texto], ['Dilo *completo*', '138', voz, texto]);
  assert.deepEqual([b.escenas[1].foto, b.escenas[1].pantalla], ['133', 'Hielo con *fresas*']);
  assert.deepEqual(c, { ...igual, pantallas: PANTALLAS_V });
});
test('no se le cree a la IA la foto: "rapokki con queso" no pasa a la de un bibimbap (pasó en el sitio), y lo que sí se ve no se cambia', async () => {
  const a = p(11, [['133', 'Reto: *dilo* completo', 'Suena fácil hasta que lo intentas.'], ['137', 'Ra-pok-ki con *queso*', 'Está en el menú del restaurante.']]);
  assert.deepEqual(await acomodarPantallas([a], m, { comprueba, pedir: con([{ publicacion: 1, escena: 2, nombra: 'rapokki con queso', foto: '138', pantalla: '¿Lo dices *completo*?' }]) }), [11]);
  assert.deepEqual([a.escenas[1].foto, a.escenas[1].pantalla], ['137', '¿Lo dices *completo*?']);
  const b = p(30, [['133', '¿Botanas *coreanas*?', 'Tenemos un espacio chiquito.'], ['138', 'Panes y *refrescos*', 'Cosas que no salen en el menú.']]);
  assert.deepEqual(await acomodarPantallas([b], m, { comprueba, pedir: con([{ publicacion: 1, escena: 1, nombra: 'botanas', pantalla: '¿Ya viste la *tiendita*?' }, { publicacion: 1, escena: 2, nombra: 'panes, refrescos', pantalla: 'Más panes y *algo más*' }]) }), [30]);
  assert.deepEqual(b.escenas.map((e) => e.pantalla), ['¿Ya viste la *tiendita*?', 'Panes y *refrescos*'], 'la frase nueva no puede nombrar lo mismo');
  const d = p(8, [['133', '¿Lo *pruebas*?', 'Hoy decide tú con calma.'], ['136', '*Japchae* al centro', 'Llega en su plato, al centro.']]);
  assert.deepEqual(await acomodarPantallas([d], m, { comprueba, pedir: con([{ publicacion: 1, escena: 2, nombra: 'japchae', bien: true, pantalla: 'Otra *cosa*' }]) }), [], 'son los fideos de la foto, dicho con otra palabra');
  const c = p(7, [['136', '¿*Fideos* o qué?', 'Hoy decide tú con calma.'], ['138', 'El del *huevo* encima', 'Llega en su tazón.']]), igual = structuredClone(c.escenas);
  assert.deepEqual(await acomodarPantallas([c], m, { comprueba, pedir: con([{ publicacion: 1, escena: 1, nombra: 'fideos', pantalla: 'Otra *cosa*' }, { publicacion: 1, escena: 2, nombra: 'huevos', pantalla: 'Otra *más*' }]) }), []);
  assert.deepEqual(c.escenas, igual);
});
test('una frase nueva que no pasa la revisión no entra, y si la IA no contesta todo sigue igual', async () => {
  const a = p(1, [['137', '¿Te *animas*?', 'Pide rapokki sin trabarte.'], ['138', 'Rapokki con *queso*', 'Está en el menú del restaurante.']]), antes = structuredClone(a.escenas);
  const cambio = (pantalla, x = {}) => acomodarPantallas([a], m, { comprueba, pedir: con([{ publicacion: 1, escena: 2, nombra: 'rapokki', pantalla }]), ...x });
  assert.deepEqual(await cambio('Recién hecho y *gratis*'), []);
  assert.deepEqual(await cambio('El *favorito* de aquí', { comprueba: async () => [['El favorito de aquí']] }), []);
  assert.deepEqual(await cambio('Dilo ya', { comprueba: async () => [null] }), []);
  // Una foto que ya está en el mismo video tampoco.
  assert.deepEqual(await acomodarPantallas([a], m, { comprueba, pedir: con([{ publicacion: 1, escena: 2, nombra: 'rapokki', foto: '137' }]) }), []);
  assert.deepEqual(await acomodarPantallas([a], m, { pedir: async () => { throw new Error('caída'); } }), []);
  assert.deepEqual(a.escenas, antes); assert.equal(a.pantallas, PANTALLAS_V);
});
test('un pedazo de subtítulo no es una frase cortada', () => {
  const a = p(27, [['133', '¿O *fresas*?', 'La otra opción trae fresas. Aquí la mesa se divide.'], ['138', 'Llega el *comodín*', 'Y cuando nadie se decide, aparece el de Oreo y se acaba el debate.']]);
  assert.equal(esSubtitulo("En el tercer cuadro, el texto 'aparece el de' está incompleto y no nombra claramente el producto (debería ser 'Oreo' o similar)", a), true);
  assert.equal(esSubtitulo("el texto 'Llega el comodín' no se lee", a), false);
  assert.equal(esSubtitulo('la foto está borrosa', a), false);
  assert.equal(esSubtitulo("'aparece el de' tapa 'Llega el comodín'", a), false);
});
test('cada frase de las primeras, sobre la foto de lo que dice (Café Orgánico, 30-dic-2026)', async () => {
  const { fotoDeCadaFrase } = await import('../src/mes/pantallas.js');
  const cafe = { nombre: 'CAFÉ ORGÁNICO', fotos: [{ id: '1029', nombre: 'estantes con café y té', que: 'estantes con bolsas de café y cajas de té, más productos en mesa plegable y canasta' }, { id: '1030', nombre: '', que: 'estanterías de madera, frascos, botellas' },
    { id: '1032', nombre: 'mostrador con productos', que: 'mostrador con suplementos, barras de proteína, frutos secos y carteles de menú en pizarras' }] };
  const van = (x) => x.escenas.map((e) => e.foto).join(), va = (x, k = cafe, o) => [fotoDeCadaFrase(x, k, o), van(x)];
  const gym = (a = '1032', b = '1029') => p(2, [[a, 'Desayuno de *gym*', 'Hay quien sale del gym y desayuna una barra de proteína.'], [b, 'Algo para *picar*', 'En Café Orgánico tenemos barras de proteína y frutos secos en el mostrador.']]);
  let x = gym(); assert.deepEqual(va(x), [true, '1032,1032'], 'la foto de las barras se queda mientras se habla de ellas'); assert.equal(x.escenas[1].pantalla, 'Algo para *picar*'); assert.deepEqual(va(x), [false, '1032,1032'], 'otra pasada no cambia nada');
  assert.deepEqual(va(gym('1030', '1029'), cafe, { abren: ['1032'] }), [true, '1030,1032'], 'no abre con la misma que otra'); assert.deepEqual(va(gym('1032', '1029'), { ...cafe, llenan: new Set(['1029']) }), [false, '1032,1029'], 'una que llena no se cambia por una que no');
  // El nombre del negocio, una sola palabra, lo de siempre y lo que se niega no mueven nada; la que ya va bien se queda, y una foto que ya no está no truena.
  for (const l of [[['1030', 'Domingo *descansamos*', 'Café Orgánico no abre los domingos.']], [['1030', 'El café de la *semana*', 'Se compra antes.']], [['1030', 'Pasa', 'Pregunta en el mostrador, junto a la mesa.']], [['1030', 'Pura *calma*', 'Aquí no vendemos suplementos ni barras de proteína.']],
    [['1029', 'Café, té y *algo más*', 'Hay suplementos y barras de proteína.']], [['7', 'Pasa', 'Barras de proteína y frutos secos.']]]) assert.equal(fotoDeCadaFrase(p(3, l), cafe), false, l[0][1]);
  const lugar = { nombre: 'Marmalade Café Bistró', fotos: [{ id: '1', nombre: 'fachada', que: 'fachada con plantas y letrero' }, { id: '2', nombre: 'croissant', que: 'croissant con luz de la mañana y frasco de marmalade' }, { id: '3', nombre: 'hamburguesa con papas', que: 'hamburguesa con papas fritas' }, { id: '4', nombre: 'cliente leyendo', que: 'cliente leyendo un libro en su lugar de trabajo' }] };
  for (const v of ['Abrimos desde las ocho de la mañana.', 'En Marmalade te esperamos con un croissant.', 'Lo cuidamos hasta que el cliente la pide en su trabajo.', 'Sin culpa: aquí no hay papas ni hamburguesa.']) assert.equal(fotoDeCadaFrase(p(3, [['1', 'Ven *temprano*', v]]), lugar), false, v);
  assert.deepEqual(va(p(3, [['1', 'Con *papas*', 'La hamburguesa llega con papas.']]), lugar), [true, '3']); assert.equal(fotoDeCadaFrase({}, cafe), false);
  assert.equal(fotoDeCadaFrase(gym(), { ...cafe, belleza: true }), false, 'en un salón no');
  const dulce = { nombre: 'Uno', fotos: [{ id: '1', nombre: 'postres', que: 'postres en vitrina' }, { id: '2', nombre: 'café con leche', que: 'café con leche y canela' }] }; assert.equal(fotoDeCadaFrase(p(3, [['1', 'El *postre* primero', 'Va con café con leche y canela.']]), dulce), false);
});
