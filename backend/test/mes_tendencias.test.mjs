// Las cuatro de tendencia (mes/tendencias.js): qué formatos se aceptan, en qué orden, y que se escriban con datos reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONOCIDOS, comoFormato, enOrden, escribirTendencias, letrero, pideFormato, siguio, unaPorSemana, utiles } from '../src/mes/tendencias.js';
import { escribir, revisar } from '../src/mes/guion.js';
import { marago, GUIONES } from './ayuda/marago.mjs';

const AHORA = new Date('2026-12-23T18:00:00Z');
const viral = (x = {}) => ({ id: 'v1', nombre: 'Lo que pides y lo que llega', gancho: '"Lo que pides" contra "lo que llega"', pasos: ['Lo que pides', 'Lo que llega', '[su platillo] de cerca'], ritmo: 'rápido', angulos: ['antojo'], tipo: 'semana', ...x });

test('del estudio solo se usan las virales de la semana, completas y que salen con fotos y voz', () => {
  const l = utiles([viral(), viral({ id: 'v2' }), viral({ id: 'v2' }), viral({ id: 'baile', con_fotos: false }), viral({ id: 'anuncio', tipo: 'mes' }), viral({ id: 'corta', pasos: ['x'] }), viral({ id: 'larga', pasos: ['a', 'b', 'c', 'd', 'e'] }), viral({ id: 'sinpasos', pasos: undefined }), null]);
  assert.deepEqual(l.map((t) => t.id), ['v1', 'v2']); assert.ok(l.every((t) => t.origen === 'estudio'));
  assert.deepEqual(utiles(null), []); assert.deepEqual(utiles({ virales: [] }), []);
  const [t] = utiles([viral({ gancho: 'Mira https://mal.mx/x de @cuenta <b>ya</b> #moda' })]);
  assert.ok(!/https?:|@|#|</.test(comoFormato(t)));
});

test('primero las del estudio, luego los conocidos; la menos usada va antes y no a todos les toca lo mismo', () => {
  const m = marago(), est = utiles([viral(), viral({ id: 'v2' })]);
  assert.deepEqual(enOrden(est, m).slice(0, 2).map((t) => t.id), ['v1', 'v2']);
  assert.deepEqual(enOrden(est, m, { uso: { v1: 3 } }).map((t) => t.id).filter((x) => /^v/.test(x)), ['v2'], 'otra cafetería ya usó v1');
  const cuatro = (semilla, uso) => enOrden([], m, { semilla, uso }).slice(0, 4).map((t) => t.id);
  assert.notDeepEqual(cuatro(1), cuatro(2)); assert.equal(new Set(cuatro(7)).size, 4);
  assert.ok(!cuatro(1, Object.fromEntries(cuatro(1).map((x) => [x, 100]))).some((x) => cuatro(1).includes(x)), 'el mes que sigue no repite los suyos');
  assert.ok(!enOrden([], { ...m, fotos: [], productos: [], preguntas: [], resenas: [] }).some((t) => ['tres_cosas', 'esto_o_aquello', 'solo_venia', 'dime_que_pides'].includes(t.id)), 'sin material no se ofrece el que no podría llenar');
});

test('cada formato conocido se reconoce y uno no pasa por otro', async () => {
  const s = (...x) => ({ escenas: x.map(([pantalla, voz = 'uno dos tres']) => ({ pantalla, voz })) });
  const ej = { tres_cosas: GUIONES.tres_cosas, punto_de_vista: GUIONES.punto_de_vista, dime_sin_decirme: GUIONES.dime_sin_decirme, esto_o_aquello: s(['¿*Dulce*…'], ['…o *salado*?'], ['Tú dirás']), solo_venia: s(['Solo venía por *un café*'], ['Y luego…'], ['Ups']),
    tiene_sentido: s(['Cosas que tienen *todo el sentido*', 'Cosas que tienen todo el sentido en una cafetería.'], ['a'], ['b']), dime_que_pides: s(['Dime *qué pides*', 'Dime qué pides y te digo quién eres.'], ['a'], ['b']), primera_vez: s(['¿Tu *primera vez* aquí?'], ['a'], ['b']) };
  assert.deepEqual(Object.keys(ej).sort(), CONOCIDOS.map((c) => c.id).sort(), 'todos tienen ejemplo');
  for (const c of CONOCIDOS) { assert.equal(await siguio(ej[c.id], c), true, c.id); assert.equal(await siguio(s(['Ven a *visitarnos*'], ['Te esperamos'], ['Ya']), c), false, `${c.id} acepta cualquiera`); }
  assert.equal(await siguio(ej.tres_cosas, utiles([viral()])[0], { pedir: async () => ({ data: { sigue: true } }) }), true);
  assert.equal(await siguio(ej.tres_cosas, utiles([viral()])[0], { pedir: async () => ({ data: {} }) }), false, 'lo que el revisor no contestó no se da por bueno');
});

test('los guiones de muestra de Márago pasan las reglas de siempre, y con un dato que no es suyo no', () => {
  const m = marago();
  for (const [k, p] of Object.entries(GUIONES)) assert.deepEqual(revisar(p, m, { ahora: AHORA }), [], k);
  const con = (voz) => { const p = structuredClone(GUIONES.tres_cosas); p.escenas[1].voz = voz; return revisar(p, m, { ahora: AHORA }).join('; '); };
  assert.match(con('Uno. El pan sale del horno a las 8.'), /promete algo que el negocio no dice/);
  assert.match(con('Tres. Juntos te cuestan 80 pesos.'), /el número 80 no está/);
});

/** Una IA de mentira que lee el pedido de verdad: escribe el guion del formato que le piden y respalda cada frase. */
const iaDe = (dichos, { malas = 0 } = {}) => { let k = 0; return async (o) => {
  if (/Revisas publicaciones/.test(o.system)) return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] } };
  dichos.push(o.contenido);
  const t = CONOCIDOS.find((c) => o.contenido.includes(`Nombre: ${c.nombre}\nGancho`));
  return { data: { publicaciones: [++k <= malas ? { ...GUIONES.punto_de_vista, escenas: [{ foto: '145', pantalla: 'Un *café* rico', voz: 'Se antoja un café rico.' }, ...GUIONES.punto_de_vista.escenas.slice(1).map((e, i) => ({ ...e, foto: ['144', '716'][i] }))] } : GUIONES[t?.id] || {}] } };
}; };

test('escribir: el formato llega a quien redacta, lo que no lo sigue se pide otra vez y tiene tope', async () => {
  const m = marago(), t = CONOCIDOS.find((c) => c.id === 'tres_cosas'), dichos = [], pedir = iaDe(dichos, { malas: 1 });
  const r = await escribir(m, { cuantas: 1, pedir, ahora: AHORA, ...pideFormato(t) });
  assert.equal(r.publicaciones[0].tema, 'tres cosas de Márago'); assert.equal(dichos.length, 2);
  assert.match(dichos[0], /FORMATO DE ESTA PUBLICACIÓN[\s\S]*Tres cosas que no sabías[\s\S]*Escribe 1 publicaciones/); assert.match(dichos[1], /no sigue el formato "Tres cosas que no sabías"/);
  const siempre = []; assert.deepEqual((await escribir(m, { cuantas: 1, pedir: iaDe(siempre, { malas: 99 }), ahora: AHORA, ...pideFormato(t) })).publicaciones, []); assert.equal(siempre.length, 3, 'tres intentos y se rinde');
  const sin = []; await escribir(m, { cuantas: 1, pedir: async (o) => { sin.push(o.contenido || ''); return { data: { publicaciones: [GUIONES.tres_cosas], revision: [{ publicacion: 1, afirmaciones: [] }] } }; }, ahora: AHORA }); assert.ok(sin.every((x) => !/FORMATO DE ESTA/.test(x)), 'las demás se piden igual que antes');
});

test('escribirTendencias: dice cuáles son del estudio y cuáles conocidas; si algo falla sigue con otra o sin ella', async () => {
  const m = { ...marago(), formulas: [viral({ id: 'otra' })] }, n = { id: 1, giro: 'cafeteria' }, hechas = [], notas = [], log = (t) => notas.push(t);
  const ok = async (x, o) => { assert.deepEqual(x.formulas, [], 'un solo formato a la vez'); hechas.push(o.formato); return { publicaciones: [{ ...GUIONES.tres_cosas, tema: `t${hechas.length}` }] }; };
  const con = (o) => escribirTendencias(n, m, { escribir: ok, uso: async () => ({}), leer: async () => [viral()], log, ...o });
  let r = await con();
  assert.equal(r.publicaciones.length, 4); assert.deepEqual([r.estudio, r.conocido], [1, 3]); assert.match(hechas[0], /Lo que pides y lo que llega/); assert.match(notas.at(-1), /4 de 4 \(1 del estudio de su giro, 3 de formatos conocidos\)/);
  assert.deepEqual(r.publicaciones.map((p) => p.tendencia.origen), ['estudio', 'conocido', 'conocido', 'conocido']); assert.equal(new Set(r.publicaciones.map((p) => p.tendencia.id)).size, 4);
  assert.match(letrero(r.publicaciones[0].tendencia), /viral de la semana en su giro/); assert.match(letrero(r.publicaciones[1].tendencia), /formato conocido, no es de esta semana/); assert.equal(letrero(null), null);
  r = await con({ leer: async () => { throw new Error('se cayó'); }, uso: async () => { throw new Error('sin base'); } }); assert.deepEqual([r.publicaciones.length, r.estudio], [4, 0], 'sin estudio van conocidos');
  r = await con({ leer: undefined }); assert.equal(r.publicaciones.length, 4, 'el estudio todavía no existe');
  let k = 0; r = await con({ escribir: async (x, o) => { if (++k === 1) throw new Error('IA'); return k === 2 ? { publicaciones: [] } : ok(x, o); } }); assert.equal(r.publicaciones.length, 4, 'dos fallas se cambian por otras dos');
  k = 0; r = await con({ escribir: async () => { k++; return { publicaciones: [] }; } }); assert.deepEqual([r.publicaciones.length, k], [0, 6], 'no prueba la lista entera');
  r = await con({ cuantas: 2, previas: [{ tendencia: { id: 'v1' }, escenas: [] }] }); assert.ok(!r.publicaciones.some((p) => p.tendencia.id === 'v1'), 'no repite una que ya está en el mes');
});

test('una por semana, sin juntar dos iguales y sin perder ninguna', () => {
  const p = (i, x = {}) => ({ n: i, angulo: ['a', 'b', 'c'][i % 3], escenas: [{ foto: String(i % 5) }], ...x });
  const van = Array.from({ length: 26 }, (_, i) => p(i)), t = Array.from({ length: 4 }, (_, i) => p(100 + i, { angulo: 'a', escenas: [{ foto: 'z' }], tendencia: { id: `t${i}` } }));
  const r = unaPorSemana([...t, ...van]), dias = r.map((x, i) => (x.tendencia ? i + 1 : 0)).filter(Boolean);
  assert.equal(r.length, 30); assert.equal(new Set(r).size, 30); assert.deepEqual(dias.map((d) => Math.ceil(d / 7)), [1, 2, 3, 4]);
  for (const d of dias) assert.ok(r[d - 2].angulo !== 'a' && r[d].angulo !== 'a', `día ${d} junto a otra igual`);
  assert.deepEqual(unaPorSemana(van), van); assert.equal(unaPorSemana([...t, ...van.slice(0, 3)]).length, 7);
});
