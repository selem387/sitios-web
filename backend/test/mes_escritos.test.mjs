import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { revisar, sinGuion } from '../src/mes/guion.js';
import { PRIMEROS, EN_ESPERA, sinEscribir } from '../src/mes/index.js';
import { escritosDe } from '../src/mes/generar.js';

const DIR = new URL('../src/mes/escritos/', import.meta.url);
const archivos = fs.readdirSync(DIR).filter((x) => x.endsWith('.json'));
for (const a of archivos) test(`guiones a mano de ${a}: pasan las mismas reglas que los de la IA`, () => {
  const l = JSON.parse(fs.readFileSync(new URL(a, DIR), 'utf8'));
  assert.ok(l.length >= 28 && l.length <= 31, `${l.length} publicaciones`);
  // En Mare Que Burger los horarios de Google y de sus redes no coinciden: ahí no se mencionan.
  // El material real no se guarda aquí: que cada cita, foto y número exista se comprueba al hacer el mes (generar.js).
  const fotos = [...new Set(l.flatMap((p) => p.escenas.map((e) => e.foto)))].map((id) => ({ id, nombre: '', que: 'x' }));
  const m = { nombre: 'x', giro: 'x', horarios: a.startsWith('rka7xa') ? '' : 'sí', productos: [], preguntas: [], direccion: {}, publicaciones: [], fotos, resenas: l.map((p) => ({ nombre: 'x', texto: p.fuente.cita })) };
  l.forEach((p, i) => {
    const mal = revisar(p, m, { previas: l.slice(0, i) }).filter((x) => !/^el número|^promete/.test(x));
    assert.deepEqual(mal, [], p.tema);
    for (const e of p.escenas) assert.doesNotMatch(e.voz, /\d/, `${p.tema}: las cifras de la voz van con letra`);
    assert.equal(sinGuion(p.texto), p.texto);
  });
});
test('los cinco primeros esperan a que alguien escriba sus guiones, y solo sirven para su mes', async () => {
  assert.deepEqual(await sinEscribir(async (f) => (f === PRIMEROS[0] ? [1] : [])), PRIMEROS.slice(1));
  assert.equal((await escritosDe('rka7xa')).length >= 28, true); assert.deepEqual(await escritosDe('rka7xa', '2027-02'), []);
});
test('los cinco primeros ya tienen sus guiones escritos y ninguno repite un tema', async () => {
  assert.deepEqual(await sinEscribir(escritosDe), []);
  for (const f of PRIMEROS) { const l = await escritosDe(f); assert.equal(new Set(l.map((p) => `${p.angulo}|${p.tema}`)).size, l.length, f); }
});
test('la foto de cada día en el calendario no se repite con la del día anterior y varía en el mes', async () => {
  const { ponerPortadas, cuadroDe } = await import('../src/mes/generar.js');
  for (const f of PRIMEROS) {
    const l = ponerPortadas((await escritosDe(f)).map((p, i) => ({ ...p, dia: i + 1 }))), fotos = l.map((p) => p.escenas[p.portada].foto), veces = Object.values(fotos.reduce((o, x) => ({ ...o, [x]: (o[x] || 0) + 1 }), {}));
    assert.ok(fotos.every((x, i) => !i || x !== fotos[i - 1]), `${f}: dos días seguidos con la misma foto`);
    const distintas = new Set(l.flatMap((p) => p.escenas.map((e) => e.foto))).size;
    assert.ok(Math.max(...veces) <= Math.ceil(30 / distintas) + 3, `${f}: ${veces}`);
    assert.ok(l.every((p) => [0, 1, 2].includes(cuadroDe(p))));
  }
  const con = [{ dia: 1, video: 'v', portada: 2, escenas: [{ foto: 1 }, { foto: 2 }, { foto: 3 }] }];
  assert.equal(ponerPortadas(con)[0].portada, 2, 'la que ya tiene su video no cambia');
});
test('Mare Que Burger va primero; quien espera es uno de los otros cuatro', () => {
  assert.equal(PRIMEROS[0], 'rka7xa'); assert.ok(!EN_ESPERA.includes('rka7xa')); assert.ok(EN_ESPERA.every((f) => PRIMEROS.includes(f)));
});
test('se oye cada video: que la voz diga lo escrito, sin comerse frases ni agregar', async () => {
  const { compararVoz } = await import('../src/mes/generar.js');
  const [p] = await escritosDe('rka7xa'), todo = [...p.escenas.map((e) => e.voz), p.cta.voz].join(' ');
  assert.deepEqual(compararVoz(p, todo.toUpperCase()), []);
  assert.match(compararVoz(p, p.escenas[0].voz.split(' ').slice(0, 3).join(' ')).join(), /% de lo escrito/);
  const parte = todo.split(' ').slice(0, Math.ceil(todo.split(' ').length * 0.62)).join(' ');
  assert.equal(compararVoz({ ...p, formato: 'recap' }, parte).length, 0, 'un montaje puede acortar'); assert.match(compararVoz({ ...p, formato: 'cine' }, parte).join(), /% de lo escrito/);
  assert.match(compararVoz(p, `${todo} Además tenemos promociones increíbles todos los martes con descuentos especiales para familias completas y clientes nuevos que lleguen temprano`).join(), /no están en el guion/);
});

test('la voz no lleva nombres que se deletrean ("Óom" se oyó "o con acento agudo, om")', async () => {
  for (const f of PRIMEROS) for (const p of await escritosDe(f)) for (const v of [...p.escenas.map((e) => e.voz), p.cta.voz]) assert.doesNotMatch(v, /\b[ÁÉÍÓÚ][aeiou]/u, `${f} ${p.tema}: ${v}`);
});
test('la hora se le manda con letra a la voz, y si la leyó mal el video se hace otra vez', async () => {
  const { horasDichas, armarPieza } = await import('../src/mes/plantillas.js'), { compararVoz } = await import('../src/mes/generar.js');
  for (const [t, va] of [['En Pan & Koffee pide uno.', 'En Pan y Koffee pide uno.'], ['Té&Café', 'Té y Café'], ['Café & Impulso', 'Café e Impulso'], ['Pan &amp; vino', 'Pan y vino'], ['Gómez & Hijos', 'Gómez e Hijos'], ['Café & Hielo', 'Café y Hielo'], ['Hola', 'Hola']]) assert.equal(horasDichas(t), va);
  for (const [t, va] of [['Y seguimos hasta las 12:30 de la noche, lunes a domingo.', 'Y seguimos hasta las doce y media de la noche, lunes a domingo.'], ['Cierra a las 10:45 p.m. Ven.', 'Cierra a las diez cuarenta y cinco de la noche. Ven.'], ['De 6:00 PM a 12:30 AM.', 'De seis de la tarde a doce y media de la noche.'], ['Desde la 1:00 de la tarde', 'Desde la una de la tarde'], ['a las 23:30', 'a las once y media de la noche'], ['Todos los días a las 7:15.', 'Todos los días a las siete y cuarto.'], ['A las 9:20 ya hay pan', 'A las nueve y veinte ya hay pan'], ['4.6 estrellas y 972 reseñas en Google', '4.6 estrellas y 972 reseñas en Google']]) assert.equal(horasDichas(t), va);
  const p = { formato: 'cine', escenas: [1, 2, 3].map((x) => ({ foto: x, pantalla: `Hasta las *12:30* ${x}`, voz: 'Seguimos hasta las 12:30 de la noche.' })), cta: { titulo: 'Ven', accion: 'Ven', voz: 'Abrimos a las 6:00 de la tarde.' } };
  const m = { nombre: 'X', giro: 'taquería', fotos: [1, 2, 3].map((id) => ({ id, url: `https://x.mx/${id}.jpg` })) };
  for (const f of ['cine', 'motion_elegante']) { const c = armarPieza(p, f, m, {}).cuerpo; assert.equal(c.escenas[0].locucion, 'Seguimos hasta las doce y media de la noche.'); assert.equal(c.escenas.at(-1).locucion, 'Abrimos a las seis de la tarde.'); assert.match(JSON.stringify(c), /12:30/, 'en pantalla sigue con números'); }
  assert.equal(p.escenas[0].voz, 'Seguimos hasta las 12:30 de la noche.', 'el guion guardado no cambia');
  assert.match(compararVoz(p, 'Seguimos hasta las 12:30 del día de la noche. '.repeat(3) + 'Abrimos a las 6 de la tarde').join(), /mal la hora/);
  assert.deepEqual(compararVoz(p, 'Seguimos hasta las doce y media de la noche. '.repeat(3) + 'Abrimos a las 6 de la tarde'), []);
});
