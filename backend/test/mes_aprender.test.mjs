// Las cuentas de aprender de los resultados (mejora 10). Todos los números son inventados: resultados_ejemplo.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustarGiro, ajustarNegocio, angulosConPeso, cuotas, FAMILIAS, familiaDe, juntar, MAX, MIN, PASO, pesoAngulo, pesoIdea, puntuar, rasgosDe, resumen } from '../src/mes/aprender.js';
import { publicacionesEjemplo, simular } from '../src/mes/resultados_ejemplo.js';
import { ANGULOS, escribir } from '../src/mes/guion.js';
import { FORMATOS, repartir } from '../src/mes/plantillas.js';

const fila = (i, x = {}, red = 'instagram') => ({ pieza: `p${i}`, red, rasgos: { familia: 'platillo' }, metricas: { me_gusta: 20, comentarios: 2, envios: 3, alcance: 400, ...x } });
const veinte = (tam = 1) => Array.from({ length: 20 }, (_, i) => fila(i, { me_gusta: 20 * tam, comentarios: 2 * tam, envios: 3 * tam, alcance: 400 * tam }));

test('todos los ángulos tienen tema', () => { for (const a of Object.keys(ANGULOS)) assert.ok(FAMILIAS[familiaDe(a)], a); });
test('las características salen con la hora de Mérida', () => {
  assert.deepEqual(rasgosDe({ angulo: 'resena', formato: 'cine' }, '2027-01-05T02:30:00Z'), { angulo: 'resena', familia: 'resenas', formato: 'cine', dia_semana: 'lunes', franja: 'noche' });
  assert.equal(rasgosDe({}, '2027-01-05T17:00:00Z').angulo, null);
});
test('cada negocio se compara con su propia mediana, no con el tamaño de otro', () => {
  const chico = puntuar([...veinte(1), fila('x', { me_gusta: 60, comentarios: 6, envios: 9, alcance: 1200 })]).at(-1).puntos, grande = puntuar([...veinte(50), fila('x', { me_gusta: 1000, comentarios: 100, envios: 150, alcance: 20000 })]).at(-1).puntos;
  assert.ok(chico > 0.8, `${chico}`); assert.ok(Math.abs(grande) < 0.01, `${grande}`);
});
test('lo que Meta no dio no cuenta como cero, y Facebook e Instagram son un solo caso', () => {
  const sin = veinte().map((f) => ({ ...f, metricas: { ...f.metricas, alcance: null } }));
  assert.ok(puntuar(sin).every((p) => Math.abs(p.puntos) < 0.01));
  assert.equal(puntuar([...veinte(), ...veinte().map((f) => ({ ...f, red: 'facebook' }))]).length, 20);
  assert.deepEqual(puntuar(veinte().map((f) => ({ ...f, metricas: { me_gusta: null, comentarios: null, envios: null, alcance: null } }))), []);
});
test('una que se hizo viral no vale más de cuatro veces lo normal', () => assert.equal(puntuar([...veinte(), fila('v', { me_gusta: 1e6, comentarios: 1e6, envios: 1e6, alcance: 1e8 })]).at(-1).puntos, 2));

test('con pocas publicaciones no concluye nada', () => {
  const nueve = Array.from({ length: 9 }, (_, i) => ({ pieza: `${i}`, rasgos: { familia: i < 4 ? 'platillo' : 'dudas' }, puntos: i < 4 ? 2 : -2 }));
  assert.deepEqual(ajustarNegocio(nueve).familia, {});
  const dos = [...Array.from({ length: 12 }, (_, i) => ({ pieza: `${i}`, rasgos: { familia: 'dudas' }, puntos: i % 2 ? 0.1 : -0.1 })), ...['a', 'b'].map((x) => ({ pieza: x, rasgos: { familia: 'platillo' }, puntos: 2 }))];
  assert.equal(ajustarNegocio(dos).familia.platillo, undefined, 'dos casos buenos pueden ser suerte');
  assert.deepEqual(ajustarGiro([nueve.concat(nueve), nueve.concat(nueve)]).familia, {}, 'dos negocios no son un giro');
});
test('los pesos se mueven poco a poco, no se salen de sus topes y regresan si deja de haber datos', () => {
  const l = Array.from({ length: 40 }, (_, i) => ({ pieza: `${i}`, rasgos: { familia: i % 2 ? 'platillo' : 'dudas' }, puntos: (i % 2 ? 2 : -2) + (i % 3) / 10 }));
  let p = {}; const vistos = [1];
  for (let s = 0; s < 12; s++) { const a = ajustarNegocio(l, p); for (const [k, x] of Object.entries(a.familia)) assert.ok(Math.abs(x.peso - (p.familia?.[k]?.peso ?? 1)) <= PASO + 1e-9); p = a; vistos.push(p.familia.platillo.peso); }
  assert.deepEqual(vistos.slice(0, 4), [1, 1.1, 1.2, 1.3]); assert.equal(p.familia.platillo.peso, MAX); assert.equal(p.familia.dudas.peso, MIN);
  for (let s = 0; s < 8; s++) p = ajustarNegocio([], p);
  assert.deepEqual(p.familia, {}, 'vuelve a como empezó');
});
test('un negocio enorme no decide por todo su giro', () => {
  const g = (n, bueno) => Array.from({ length: n }, (_, i) => ({ pieza: `${i}`, rasgos: { familia: i % 2 ? 'platillo' : 'dudas' }, puntos: (i % 2 ? (bueno ? 1.5 : 0) : 0) + (i % 5) / 50 }));
  const x = ajustarGiro([g(400, true), g(20, false), g(20, false), g(20, false)]).familia;
  assert.equal(x.platillo.peso, 1);
  assert.equal(ajustarGiro([g(20, true), g(20, true), g(20, true)]).familia.platillo.peso, 1.1);
});
test('lo propio manda más mientras más se ha medido; un negocio nuevo usa lo de su giro', () => {
  const giro = { familia: { platillo: { peso: 1.4, n: 80 } } }, suyo = (n) => ({ familia: { platillo: { peso: 0.8, n } } });
  assert.equal(pesoAngulo(juntar(null, giro), 'antojo'), 1.4);
  assert.ok(pesoAngulo(juntar(suyo(3), giro), 'antojo') > pesoAngulo(juntar(suyo(60), giro), 'antojo')); assert.ok(pesoAngulo(juntar(suyo(60), giro), 'antojo') < 0.9);
  assert.equal(juntar(null, null), null); assert.equal(juntar({ familia: { platillo: { peso: 1, n: 9 } } }, null), null);
  assert.equal(pesoAngulo({ familia: { platillo: 1.4 }, angulo: { detalle: 0.7 } }, 'detalle'), 0.7, 'si ya se sabe del ángulo, manda el ángulo');
  assert.equal(pesoIdea({ familia: { platillo: 1.4 }, dia_semana: { martes: 1.4 } }, { angulo: 'antojo', dia_semana: 'martes' }), MAX); assert.equal(pesoIdea(null, { angulo: 'antojo' }), 1);
});
test('las cuotas suman el mes y ningún tipo desaparece', () => {
  const l = Object.keys(ANGULOS);
  for (const pesos of [null, { familia: { platillo: 1.6, dudas: 0.6, lugar: 0.6 } }, { angulo: { reto: 0.6, producto: 1.6 } }]) { const c = cuotas(pesos, l, 30); assert.equal([...c.values()].reduce((a, b) => a + b, 0), 30); assert.ok([...c.values()].every((n) => n >= 1)); }
  const de = (p) => FAMILIAS.platillo.reduce((t, a) => t + cuotas(p, l, 30).get(a), 0);
  assert.ok(de({ familia: { platillo: 1.6 } }) > de(null));
  assert.equal([...cuotas(null, l, 4).values()].reduce((a, b) => a + b, 0), 4);
  assert.match(angulosConPeso({ familia: { platillo: 1.6 } }, ['reto', 'producto'], [{ angulo: 'reto' }], 4, ANGULOS), /^producto \(0 de [23]\).*\nreto \(1 de [12]\)/);
});

test('quien escribe recibe las cuotas solo cuando hay pesos; sin ellos, lo mismo que siempre', async () => {
  const m = { nombre: 'Burger Sol', giro: 'hamburguesas', productos: [], resenas: [{ texto: 'rica', nombre: 'L' }], preguntas: [], publicaciones: [{ red: 'instagram', texto: 'x' }], horarios: 'lunes', fotos: [] }, van = [];
  const pedir = async (o) => { van.push(o.contenido); return { data: { publicaciones: [] } }; };
  await escribir(m, { cuantas: 1, pedir }).catch(() => {}); const antes = van[0]; van.length = 0;
  await escribir(m, { cuantas: 1, pedir, pesos: { familia: { platillo: 1.6 } } }).catch(() => {});
  assert.match(antes, /cuántas llevamos; prefiere los que llevan menos y que los datos respalden\)\nproducto \(0\): /); assert.doesNotMatch(antes, /conviene/);
  assert.match(van[0], /cuántas llevamos de cuántas conviene/); assert.match(van[0], /producto \(0 de \d\): /);
});
test('los formatos: sin pesos el reparto es el de siempre; con pesos sale más el que funciona y los demás siguen', () => {
  const l = Array.from({ length: 60 }, () => ({ escenas: [{}, {}, {}, {}] })), cuenta = (o) => repartir(l, { fotos: 12, desde: 3, ...o }).reduce((t, f) => ({ ...t, [f]: (t[f] || 0) + 1 }), {});
  assert.deepEqual(cuenta({ pesos: null }), cuenta({})); assert.deepEqual(repartir(l, { fotos: 12, pesos: { formato: {} } }), repartir(l, { fotos: 12 }));
  const x = cuenta({ pesos: { formato: { cine: 1.6, album: 0.6 } } }); assert.ok(x.cine > x.album); assert.equal(Object.keys(x).length, FORMATOS.filter((f) => !f.retirado).length);
});

test('doce semanas de ejemplo: aprende lo que se puso y no se inventa lo que no', () => {
  const con = simular([1, 2, 3, 4].map((i) => publicacionesEjemplo({ dias: 90, semilla: i, tamano: 200 * 4 ** i, gusta: { platillo: 1.7 } }))), fin = con.at(-1);
  assert.ok(fin.giro.familia.platillo.peso >= 1.2, JSON.stringify(fin.giro.familia)); assert.deepEqual(con[0].giro.familia, {}, 'la primera semana no hay nada maduro');
  assert.match(resumen(fin.giro), /^más de platillos \(\+\d+%\)/); assert.equal(resumen({}), 'todavía sin conclusiones');
  // Sin ninguna preferencia de verdad, el azar casi no mueve nada: en promedio menos de 3 centésimas por peso.
  const d = []; for (let t = 0; t < 25; t++) { const h = simular([0, 1, 2].map((i) => publicacionesEjemplo({ dias: 90, semilla: 500 + t * 10 + i }))).at(-1); for (const p of [h.giro, ...h.pesos]) for (const r of Object.values(p)) for (const x of Object.values(r)) d.push(Math.abs(x.peso - 1)); }
  const medio = d.reduce((a, b) => a + b, 0) / d.length; assert.ok(medio < 0.03, `${medio}`);
  // Y sin el permiso de alcance también aprende.
  const sin = simular([1, 2, 3].map((i) => publicacionesEjemplo({ dias: 90, semilla: i, gusta: { platillo: 1.7 }, sinPermiso: true, tamano: 2000 }))).at(-1); assert.ok(sin.giro.familia.platillo.peso > 1.1);
});
