// Giro y filtros de las publicaciones (23-dic-2026, Sebastián: "me queda clara y vamos a hacerla"). Los casos salen del registro de ese día.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giroReal, esSuNombre } from '../src/mes/giro.js';
import { materialDe } from '../src/mes/material.js';
import { revisar, inventos, textoMaterial, horasDichas, cosaDeLaGente } from '../src/mes/guion.js';

const m = { nombre: 'Márago Coffee', giro: 'Cafetería', resenas: [{ texto: 'El personal muy atento', nombre: 'Leyslie' }], productos: [{ nombre: 'Café de especialidad' }], preguntas: [], publicaciones: [], direccion: {},
  horarios: 'lunes: 8:00–22:00; domingo: 8:00–21:30', fotos: ['1', '2'].map((id) => ({ id, que: 'x' })) };
const p = (texto, x = {}) => ({ angulo: 'producto', tema: 'café', fuente: { cita: 'Café de especialidad' }, escenas: [{ foto: '1', pantalla: 'Un *café*', voz: 'Tu café te está esperando.' }, { foto: '2', pantalla: 'Con calma', voz: 'Siéntate y pide el que quieras.' }],
  cta: { titulo: 'Ven por tu café', accion: 'Ven', voz: 'Aquí te esperamos.' }, texto: `${texto} Café de especialidad para acompañar la plática, el trabajo o el rato que tengas libre. #Mérida #Café`, ...x });
const mal = (texto, mm = m, x) => revisar(p(texto, x), mm, { ahora: new Date('2026-12-23T18:00:00Z') }).join(' | ');

test('el nombre del negocio no es su giro', () => {
  for (const [g, n] of [['Márago Coffee - Paseo de Montejo'], ['Santa Albahaca'], ['Café Montejo Mérida'], ['Barbacoa Tulancingo'], ['SUSHI BaRa GRILL'], ['Mare Que Burger'], ['El Hoyo Casa de Té'], ['Surf and Turf Taco'], ['Osteria Piccoli'], ['La Barrita'], ['Due Torri'], ["Burger's 66 Mérida"], ['Coyote Maya'], ['El Apapacho "Comida Nada Gourmet y Arte"'], ['Restaurante La Vallizoletana', 'La Vallizoletana'], ['Meriland restaurante', 'Meriland']]) assert.equal(esSuNombre(g, n || g), true, g);
  for (const [g, n] of [['Hamburguesería', 'Biggy Burguer Kukulkán'], ['Taquería especializada en tacos árabes', 'El Sirio Tacos Árabes'], ['Restaurante coreano con tienda de productos asiáticos', 'Korean Grill'], ['Restaurante italiano', 'Villa Italia Ristorante'], ['Restaurante mexicano', 'Restaurante Mexicano Lupita'], ['Cafetería', 'Cafetería Central']]) assert.equal(esSuNombre(g, n), false, g);
});
test('el giro sale del brief si es bueno; si trae el nombre, de la categoría de Google', () => {
  assert.equal(giroReal({ nombre: 'Due Torri', giro_texto: 'Due Torri', tipo: 'Restaurante italiano', giro: 'restaurantes' }), 'Restaurante italiano');
  assert.equal(giroReal({ nombre: 'Korean Grill', giro_texto: 'Restaurante coreano con tienda', tipo: 'Restaurante' }), 'Restaurante coreano con tienda');
  assert.equal(giroReal({ nombre: 'Kii', giro_texto: 'Restaurante', tipo: 'Restaurante mexicano' }), 'Restaurante mexicano', 'el que dice más');
  assert.equal(giroReal({ nombre: 'Márago Coffee', giro_texto: 'Márago Coffee', tipo: 'Coffee shop' }), 'Cafetería');
  assert.equal(giroReal({ nombre: 'Márago Coffee', giro_texto: 'Márago Coffee', giro: 'restaurante', subtipo: 'cafeteria_panaderia' }), 'Cafetería', 'sin categoría de Google');
  assert.equal(giroReal({ nombre: 'Due Torri', giro_texto: 'Due Torri', giro: 'restaurante' }), 'Restaurante');
  assert.equal(giroReal({ nombre: 'Due Torri', giro_texto: 'Due Torri' }), ''); assert.equal(giroReal(), '');
});
test('lo que se buscó en el mapa no le gana a Google (ensayo del 23-dic: 5 de 36 quedaban como "Cafeterias-restaurantes")', () => {
  const giro = 'cafeterias-restaurantes';
  assert.equal(giroReal({ nombre: 'Bem Brasileiro', giro_texto: 'Restaurante', tipo: 'Restaurante', giro }), 'Restaurante');
  assert.equal(giroReal({ nombre: 'Santa Albahaca', giro_texto: 'Santa Albahaca', tipo: 'Restaurante', giro }), 'Restaurante');
  assert.equal(giroReal({ nombre: 'Café Montejo Mérida', giro_texto: 'Café Montejo Mérida', tipo: 'Restaurante', giro, subtipo: 'cafeteria_panaderia' }), 'Restaurante', 'manda Google');
  assert.equal(giroReal({ nombre: 'Due Torri', giro_texto: 'Due Torri', giro }), 'Restaurante o cafetería');
});
test('quien escribe recibe el giro y no el nombre dos veces; sin giro, no se le dice ninguno', async () => {
  const de = (n, brief) => materialDe({ folio: 'x', entrevista_id: 1, ...n }, { obtener: async () => ({ id: 1, brief }), assetsDe: async () => [] });
  const a = await de({ nombre: 'Due Torri', tipo: 'Restaurante italiano' }, { negocio: { giro_texto: 'Due Torri' } });
  assert.equal(a.giro, 'Restaurante italiano'); assert.match(textoMaterial(a), /^Giro: Restaurante italiano$/m);
  assert.doesNotMatch(textoMaterial(await de({ nombre: 'Due Torri' }, { negocio: { giro_texto: 'Due Torri' } })), /Giro:/);
});

test('"mañana" como parte del día pasa; como fecha, no', () => {
  for (const t of ['La pausa de media mañana.', 'A media mañana cae bien.', 'Mañana, tarde o noche, aquí hay café.', 'Un café por la mañana.', 'Hoy es buen día para un café.', 'Hoy es de esos días.']) assert.doesNotMatch(mal(t), /fecha o temporada/, t);
  for (const t of ['Mañana abrimos.', 'Te esperamos mañana.', 'Mañana, tarde de tacos.', 'Hoy es viernes.', 'Hoy es nuestro aniversario.', 'Solo hoy.', 'Ven este viernes.', 'En abril hay más.']) assert.match(mal(t), /fecha o temporada/, t);
});
test('Abril puede ser quien dejó la reseña; el mes sigue sin pasar', () => {
  const con = { ...m, resenas: [{ texto: 'El servicio excelente', nombre: 'Abril' }] };
  for (const t of ['Abril vino a festejar.', 'Gracias, Abril.', 'La mesa de Abril.']) assert.doesNotMatch(mal(t, con), /fecha o temporada/, t);
  for (const t of ['En Abril hay más.', 'Desde Abril.', 'El 30 de Abril.', 'Este Abril ven.', 'Todo abril.']) assert.match(mal(t, con), /fecha o temporada/, t);
  assert.match(mal('Abril vino a festejar.'), /fecha o temporada/, 'nadie se llama así en sus reseñas');
});
test('la hora se puede decir como habla la gente, pero solo si es la suya', () => {
  assert.equal(horasDichas('lunes: 18:00–0:30; viernes: 13:00–24:00'), 'Esas horas, como se dicen: 18:00 = 6:00 de la tarde; 0:30 = 12:30 de la noche; 13:00 = 1:00 de la tarde; 24:00 = 12:00 de la noche'); assert.equal(horasDichas(''), '');
  for (const t of ['Cerramos a las 10 de la noche.', 'El domingo, hasta las 9:30.', 'De 8 a 22.']) assert.doesNotMatch(mal(t), /no está en los datos/, t);
  for (const t of ['Cerramos a las 11 de la noche.', 'Abrimos a las 7.']) assert.match(mal(t), /no está en los datos/, t);
  assert.match(mal('Cerramos a las 10 de la noche.', { ...m, horarios: '' }), /no está en los datos/, 'sin horario confirmado, no');
});
test('"100% de res" y "con cortesía" no son promociones; un descuento sí', () => {
  const res = { ...m, productos: [{ nombre: 'Café de especialidad' }, { nombre: 'Hamburguesas (100% de carne de res)' }] };
  assert.doesNotMatch(mal('Carne 100% de res.', res), /promoción|número/); assert.doesNotMatch(mal('Te atienden con cortesía.'), /promoción/);
  for (const t of ['Postre de cortesía.', 'Una cortesía de la casa.', 'Café gratis.', 'Con 20% menos.', 'Hoy 2x1.']) assert.match(mal(t, res), /promoción/, t);
});
test('"nos lo preguntan seguido" no sale si el negocio no lo dice', () => {
  for (const t of ['Nos lo preguntan seguido.', 'Es lo que más nos piden.', 'La pregunta que más nos llega.', 'Nos pasa seguido.']) assert.match(mal(t), /promete algo/, t);
  assert.doesNotMatch(mal('Nos preguntan seguido por el método.', { ...m, bio: 'Nos preguntan seguido por el método' }), /promete algo/);
  assert.doesNotMatch(mal('Nos preguntan mucho dónde estacionarse.'), /promete algo/, 'los guiones a mano lo usan');
});

const ve = async (frase, x = {}) => (await inventos([p('Hola.')], m, { pedir: async () => ({ data: { revision: [{ publicacion: 1, afirmaciones: [{ frase, respaldo: '', inventada: true, ...x }] }] } }) }))[0].length;
test('una broma sobre la gente no es un dato inventado', async () => {
  for (const f of ['El amigo que dice que no tiene hambre es el mismo que se acaba las papas.', 'Una mesa, dos antojos, cero discusiones.', 'En toda mesa hay uno que no sabe qué pedir.', 'Hay dos tipos de personas y un tercero que se hace el que no existe.', 'Hay noches en que nadie quiere cocinar y nadie quiere decidir.', 'Hay quien le dice desayuno y quien le dice brunch.']) {
    assert.equal(await ve(f, { de: 'gente' }), 0, f); assert.equal(await ve(f), 1, `${f} (el revisor no dijo de qué habla)`); assert.equal(await ve(f, { de: 'negocio' }), 1, f);
  }
  for (const f of ['Ven a probarlo con calma.', 'Ven por tu taza con calma.', 'Ven a elegir el tuyo.']) assert.equal(await ve(f), 0, f);
});
test('aunque el revisor diga que es una broma, un dato del negocio sigue sin pasar', async () => {
  for (const f of ['El dip blanco es el que más rápido se acaba.', 'Aquí hasta la tortilla se piensa.', 'Quien viene se lleva un postre gratis.', 'Todos los clientes vuelven.', 'La gente espera 5 minutos.', 'Nadie hace el pan como nosotros.', 'Carne traída de Sonora.', 'Cada mesa tiene su salsa hecha en casa.', 'Quien llega temprano alcanza estacionamiento.']) assert.equal(await ve(f, { de: 'gente' }), 1, f);
  assert.equal(cosaDeLaGente(null), false);
});
