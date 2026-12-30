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
  const van = (x) => x.escenas.map((e) => e.foto).join(), gym = () => p(2, [['1032', 'Desayuno de *gym*', 'Hay quien sale del gym y desayuna una barra de proteína.'], ['1029', 'Algo para *picar*', 'En Café Orgánico tenemos barras de proteína y frutos secos en el mostrador.']]);
  let x = gym(); assert.equal(fotoDeCadaFrase(x, cafe, { abren: ['1030', '1029'] }), true); assert.equal(van(x), '1029,1032'); assert.equal(x.escenas[1].pantalla, 'Algo para *picar*');
  // El nombre del negocio no cuenta como lo que se dice: "En Café Orgánico" no pide la foto del café.
  x = p(1, [['1030', 'El domingo *descansamos*', 'Café Orgánico no abre los domingos.'], ['1032', 'Sábado', 'Abrimos a las ocho.']]); assert.equal(fotoDeCadaFrase(x, cafe), false); assert.equal(van(x), '1030,1032');
  x = p(1, [['1030', 'El domingo *descansamos*', 'El café de la semana se compra antes.'], ['1032', 'Sábado', 'Abrimos a las ocho.']]);
  assert.equal(fotoDeCadaFrase(structuredClone(x), cafe, { abren: ['1029'] }), false, 'por una palabra no abre con la misma que otra'); assert.equal(fotoDeCadaFrase(x, cafe), true); assert.equal(van(x), '1029,1032');
  // La que ya va bien se queda, "mostrador" y "mesa" no cambian nada, una vertical no se cambia por una que no llena, y una foto que ya no está no truena.
  x = p(3, [['1029', 'Café, té y *algo más*', 'Vende algo que nadie espera.'], ['1032', '*Suplementos*', 'Hay suplementos y barras de proteína.']]); assert.equal(fotoDeCadaFrase(x, cafe), false);
  x = p(3, [['1030', 'Pasa', 'Pregunta en el mostrador, junto a la mesa.']]); assert.equal(fotoDeCadaFrase(x, cafe), false);
  x = gym(); assert.equal(fotoDeCadaFrase(x, { ...cafe, llenan: new Set(['1032']) }), false); assert.equal(van(x), '1032,1029');
  assert.equal(fotoDeCadaFrase(p(4, [['7', 'a', 'barras de proteína']]), cafe), false); assert.equal(fotoDeCadaFrase({}, cafe), false);
});
