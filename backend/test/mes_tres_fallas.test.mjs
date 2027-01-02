// Las tres fallas que más se repitieron en las 27 publicaciones de prueba de Gertrudis Caffè (2-ene-2027): videos sin foto o con la de otra cosa, ideas obvias o repetidas, y su
// nombre leído en inglés. Sebastián: "cuando se trata de fallas, hay que corregir". Los casos son como los de esas publicaciones; quienes reseñan aquí son inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/mes/ruta.js';
import * as V from '../src/mes/voz.js';
import { armarPieza } from '../src/mes/plantillas.js';
import { corregir, escribir } from '../src/mes/guion.js';
import { elegir, fila, marcarObvias, noSirve, proponer, resenasEn } from '../src/mes/ideas.js';
import { BASICAS, deQueServicio, mismaPersona, obvia, reglas, SERVICIOS } from '../src/mes/reglas.js';
import { racha } from '../src/mes/arreglo.js';
import { anotacion, CRITERIOS_GUION, rechazar, revisarGuion, revisarPieza } from '../src/mes/revisor.js';

const f = (id, nombre, que, x = {}) => ({ id, nombre, que, url: `https://x.mx/${id}.jpg`, ancho: 1080, alto: 1920, ...x });
const FOTOS = [f('1', 'canasta de papas fritas', 'papas fritas y un croissant'), f('2', 'matcha con hielo', 'vaso verde con hielo'), f('3', 'vaso de café con capa blanca', 'café frío con espuma blanca arriba'), f('4', 'galleta con malvavisco', 'galleta abierta', { ancho: 1200, alto: 900 }),
  f('5', 'matcha con leche', 'una mano sostiene el vaso'), f('6', 'interior del café', 'mesas de madera con poca luz')];
const cafe = (x = {}) => ({ nombre: 'Gertrudis Caffè', giro: 'Cafetería', fotos: FOTOS, productos: [{ nombre: 'Matcha latte' }, { nombre: 'Papas fritas' }], resenas: [{ nombre: 'Lucrecia R', texto: 'Un lugar lindo para trabajar con buena luz' }, { nombre: 'Beltrán', texto: 'El matcha es mi favorito de la zona' }], preguntas: [], publicaciones: [], redes: {}, direccion: {}, ruta: 'graficos', ...x });
const pub = (x = {}) => ({ n: 1, angulo: 'producto', tema: 'x', fuente: { cita: 'Matcha latte' }, ruta: 'graficos', escenas: [{ foto: '1', pantalla: 'Uno', voz: 'Una frase.' }, { foto: '1', pantalla: 'Dos', voz: 'Otra frase.' }], cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Aquí te esperamos.' }, texto: 'Texto', ...x });
const dice = (...voces) => pub({ escenas: voces.map((voz) => ({ foto: '1', pantalla: 'Hoy', voz })) });

/* ---------------- 1. Fotos ---------------- */
test('ninguna se queda sin foto, y cada una lleva la de lo que dice aunque no sea de las mejores', () => {
  const ps = [dice('Esa capa blanca de arriba es lo primero que se acaba.', 'Va.'), dice('La galleta no llega entera a la mesa.', 'Va.'), dice('Hay quien solo viene por las papas.', 'Va.'), dice('Hoy no quieres ver a nadie.', 'Va.'), dice('El matcha divide familias.', 'Va.'), ...Array.from({ length: 25 }, () => dice('Hoy es hoy.', 'Va.'))];
  R.ponerDetalle(ps, FOTOS);
  assert.ok(ps.every((p) => p.detalle)); assert.deepEqual([0, 1, 2].map((i) => ps[i].escenas[0].foto), ['3', '4', '1']); assert.ok(['2', '5'].includes(ps[4].escenas[0].foto));
  for (let i = 1; i < 30; i++) assert.notEqual(ps[i].escenas[0].foto, ps[i - 1].escenas[0].foto);
});
test('la foto se escoge antes de escribir: quien escribe sabe cuál es y la publicación se queda con esa', () => {
  const idea = (n, tema, concreto = tema) => ({ n, angulo: 'producto', tipo: 'producto', tema, idea: 'x', concreto, cita: 'Matcha latte', fotos: [], puntos: 80 }), l = [idea(1, 'la galleta que se comparte'), idea(2, 'café con capa blanca'), idea(3, 'la junta que pudo ser mensaje')], q = fila({ elegidas: l, reservas: [] }, cafe()), t = q.tomar(3), pide = q.encargo(t).split('\n').filter((x) => /^Idea/.test(x));
  const de = (n) => /su foto: (\d+) \(([^)]+)\)/.exec(pide.find((x) => x.startsWith(`Idea ${n}.`)));
  assert.equal(de(1)[2], 'galleta con malvavisco'); assert.equal(de(2)[2], 'vaso de café con capa blanca'); assert.ok(de(3)); assert.match(pide.find((x) => /^Idea 3/.test(x)), /en esas dos no lo nombres, empieza por la situación/); assert.doesNotMatch(pide.find((x) => /^Idea 1/.test(x)), /no lo nombres/);
  assert.equal(new Set([1, 2, 3].map((n) => de(n)[1])).size, 3);
  for (const n of [1, 2, 3]) { const p = q.ligar(pub(), n, t); assert.equal(p.detalle, true); assert.ok(p.escenas.every((e) => e.foto === de(n)[1])); }
  q.cerrar(t, [{ idea: { n: 2 } }, { idea: { n: 3 } }], [], []); assert.equal(/su foto: (\d+)/.exec(q.encargo(q.tomar(1)))[1], de(1)[1], 'al intentarla otra vez sigue siendo la misma');
});
test('con una sola foto todas se escriben para ella y, ya con su orden, va en una sí y una no', () => {
  const m = cafe({ fotos: [FOTOS[1]] }), l = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, angulo: 'pregunta', tipo: 'compartir', tema: `tema ${'abcdef'[i]}`, idea: 'x', concreto: '', cita: 'x', fotos: [], puntos: 1 })), q = fila({ elegidas: l, reservas: [] }, m), t = q.tomar(6, 6);
  assert.equal([...q.encargo(t).matchAll(/su foto: 2 /g)].length, 6); const ps = t.map((x) => q.ligar(pub({ escenas: pub().escenas.map((e) => ({ ...e, foto: '2' })) }), x.n, t)); assert.ok(ps.every((p) => p.detalle === undefined)); R.ponerDetalle(ps, m.fotos); assert.deepEqual(ps.map((p) => p.detalle), [true, false, true, false, true, false]);
  assert.deepEqual(noSirve({ angulo: 'producto', tema: 'matcha contra café', idea: 'dos en la misma mesa', concreto: 'matcha', cita: 'Matcha latte' }, m), [], 'con una foto sus ideas también se califican');
});
test('con una buena y otras no tanto se usan todas; las que se escriben otra vez no llevan la de al lado, y una promoción lleva la de lo suyo', () => {
  const l = [FOTOS[1], ...[FOTOS[0], FOTOS[2], FOTOS[3], FOTOS[4]].map((x) => ({ ...x, ancho: 1200, alto: 800 }))], van = R.repartirUna(l, 30).flat(); for (let i = 1; i < 30; i++) assert.notEqual(van[i], van[i - 1]); assert.equal(new Set(van).size, 5);
  for (const [a, b] of [['1', '2'], ['3', '5'], ['4', '1']]) assert.ok(![a, b].includes(R.repartirUna(l, 1, { cerca: [{ id: a, pegada: true }, { id: b, pegada: true }] })[0][0]));
  assert.equal(R.repartirUna(l, 1, { van: R.queEnsenan(l, 'De una promoción: galleta al dos por uno') })[0][0], '4');
});
test('al ordenar el mes no quedan juntas dos con la misma foto, tampoco al final', () => {
  for (let k = 0; k < 40; k++) { let x = 7 + k * 31; const r = () => (x = (x * 16807) % 2147483647) / 2147483647, ids = [...Array(9).fill('1'), ...Array(7).fill('2'), ...Array(6).fill('3'), ...Array(5).fill('5'), ...Array(3).fill('6')].sort(() => r() - 0.5), o = R.espaciar(ids.map((foto, i) => pub({ n: i, angulo: ['producto', 'pregunta', 'resena'][i % 3], detalle: true, escenas: pub().escenas.map((e) => ({ ...e, foto })) })));
    assert.equal(o.length, 30); assert.equal(new Set(o.map((p) => p.n)).size, 30); for (let i = 1; i < 30; i++) assert.notEqual(o[i].escenas[0].foto, o[i - 1].escenas[0].foto, `${k}: ${i}`); }
});
test('sin ideas de por medio (una que se escribe otra vez) también se le dice su foto y se queda con ella', async () => {
  let vio; const r = await escribir(cafe(), { cuantas: 1, vueltas: 1, previas: [], comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { vio = o; return { data: { publicaciones: [{ angulo: 'producto', tema: 'matcha contra café', fuente: { cita: 'Matcha latte' }, escenas: [{ foto: '99', pantalla: '¿De qué *lado* estás?', voz: 'En cada mesa hay alguien que defiende el matcha.' }, { foto: '', pantalla: 'El otro *ni lo huele*', voz: 'Y enfrente, alguien que no suelta su café.' }], cta: { titulo: 'Trae a tu rival', accion: 'Ven hoy', voz: 'Aquí caben los dos.' }, texto: 'Hay amistades que sobreviven a todo menos a pedir la bebida equivocada. Nosotros no tomamos partido: servimos las dos cosas y vemos qué pasa en la mesa.\n\n¿Tú de qué lado estás?\n\n#matcha #cafe' }] } }; } });
  const suya = /Publicación 1: foto (\d+)/.exec(vio.contenido)[1]; assert.equal(r.publicaciones.length, 1); assert.equal(r.publicaciones[0].detalle, true); assert.ok(r.publicaciones[0].escenas.every((e) => e.foto === suya));
});
test('al corregir la frase se le enseña qué se ve en su foto', async () => {
  let vio = ''; await corregir(pub({ detalle: true, escenas: pub().escenas.map((e) => ({ ...e, foto: '3' })) }), cafe(), { motivos: ['foto_escena: dice galleta'], toca: { escenas: [0] }, pedir: async (o) => { vio ||= o.contenido; return { data: { publicaciones: [] } }; } });
  assert.match(vio, /SU FOTO, detrás de la escena 1 o de la 2[^\n]*\nvaso de café con capa blanca/);
});

/* ---------------- 2. Ideas ---------------- */
const idea = (n, tema, x = {}) => ({ n, angulo: 'servicio', tema, idea: tema, concreto: '', cita: 'Matcha latte', fotos: [], ...x });
test('"para llevar", "comer ahí", las reseñas que tiene y la dirección: una de cada cosa y tres entre todas', () => {
  const con = (tema, pantalla = 'x') => pub({ tema, escenas: [{ foto: '1', pantalla, voz: 'x' }] }), van = [con('café para llevar')];
  assert.match(obvia(con('vaso con tapa', 'Listo *para llevar*'), van)[0], /se puede pedir para llevar/); assert.deepEqual(obvia(con('consumo en el lugar'), van), []);
  van.push(con('comer ahí o en casa'), con('69 reseñas en Google')); assert.match(obvia(con('sentarse en el local'), van)[0], /comer ahí/); assert.match(obvia(con('dónde estamos'), van)[0], new RegExp(`ya hay ${BASICAS}`)); assert.deepEqual(obvia(con('matcha contra café'), van), []);
  assert.ok(reglas(pub({ tema: 'pedir para llevar' }), cafe(), { previas: van }).some((x) => /para llevar/.test(x))); assert.ok(!reglas(pub({ tema: 'dos por uno para llevar', angulo: 'promocion' }), cafe(), { previas: van }).some((x) => /se puede pedir/.test(x)), 'una promoción confirmada no es un aviso');
});
test('la misma persona no sale en tres, aunque la cuenten con otras palabras', () => {
  const d = (t) => pub({ texto: t }), van = [d('Lucrecia vino a trabajar.'), d('Lo que vio Lucrecia desde su mesa.')];
  assert.match(mismaPersona(d('La tarde de Lucrecia.'), cafe(), van)[0], /Lucrecia/); assert.deepEqual(mismaPersona(d('Beltrán y su matcha.'), cafe(), van), []); assert.deepEqual(mismaPersona(d('La tarde de Lucrecia.'), cafe({ resenas: [{ nombre: 'Lucrecia R', texto: 'a' }, { nombre: 'Lucrecia T', texto: 'b' }] }), van), [], 'son dos que se llaman igual');
});
test('el mismo asunto con otras palabras va dos veces; de un producto sí salen más', () => {
  const l = [...['luz para estudiar', 'oficina con luz', 'ventana y luz bonita'].map((t, i) => idea(i + 1, t, { angulo: ['ambiente', 'ocasion', 'para_quien'][i] })), ...['matcha contra café', 'matcha de mañana', 'primer matcha'].map((t, i) => idea(i + 4, t, { angulo: ['comparacion', 'producto', 'guia'][i] })), idea(7, 'suegra difícil', { angulo: 'etiqueta' }), idea(8, 'lunes eterno', { angulo: 'ocasion' })], van = elegir(l, cafe(), { cuantas: 7 }).elegidas.map((x) => x.n);
  assert.equal(van.filter((n) => n <= 3).length, 2, String(van)); assert.equal(van.length, 7);
});
test('las obvias se separan antes de escribirlas, se piden otras diciendo por qué, y solo entran si no alcanza', async () => {
  const l = [idea(1, 'tenemos café y también pan'), idea(2, 'el que solo venía por uno'), idea(3, 'tres cosas que no sabías')], pedir = async () => ({ data: { juicio: [{ numero: 1, nuevo: '', obvia: true, por: 'lee el menú' }, { numero: 2, nuevo: 'se reconoce', obvia: false }, { numero: 3, nuevo: '', obvia: 'true' }] } });
  await marcarObvias(l, cafe(), { pedir }); assert.deepEqual(l.map((x) => Boolean(x.obvia)), [true, false, true]); assert.equal(l[0].obvia, 'lee el menú');
  const buenas = ['perro guardián', 'junta larga', 'suegra difícil'].map((t, i) => idea(i + 4, t, { angulo: ['pregunta', 'ocasion', 'etiqueta'][i] }));
  assert.ok(!elegir([...l, ...buenas], cafe(), { cuantas: 4 }).elegidas.some((x) => x.obvia)); assert.equal(elegir([...l, ...buenas], cafe(), { cuantas: 6 }).elegidas.filter((x) => x.obvia).length, 2, 'si falta, entran al final');
  for (const mala of [async () => { throw new Error('caída'); }, async () => ({ data: null }), async () => ({ data: { _texto: '{"juicio": [' } }), async () => ({ data: { juicio: [null, 'x', { numero: 9, obvia: true }] } })]) { const x = [idea(1, 'a')]; await marcarObvias(x, cafe(), { pedir: mala }); assert.equal(x[0].obvia, undefined); }
  // De punta a punta: la segunda tanda llega sabiendo qué fue obvio.
  const pidio = []; let k = 0; const r = await proponer(cafe(), { cuantas: 8, pedir: async (o) => { if (o.schema.properties.juicio) return { data: { juicio: [...o.contenido.matchAll(/^(\d+)\. \w+ \| ([^|]+) \|/gm)].map(([, n, t]) => ({ numero: Number(n), nuevo: '', obvia: /menú/.test(t), por: 'lee el menú' })) } }; pidio.push(o.contenido); const ang = o.schema.properties.ideas.items.properties.angulo.enum; return { data: { ideas: ang.slice(0, 4).map((a) => ({ angulo: a, tema: `${pidio.length <= 2 ? 'menú' : 'otra'} ${'abcdefghijklmnop'[k++]}${'abcdefghijklmnop'[k]}x`, idea: 'una situación', concreto: 'Matcha latte', cita: 'Matcha latte', fotos: [] })) } }; } });
  assert.equal(pidio.length, 3); assert.match(pidio[2], /es obvia, lee el menú/); assert.ok(r.some((x) => x.obvia) && r.some((x) => !x.obvia));
});
test('si el revisor la ve obvia se escribe otra idea, no la misma corregida', () => {
  assert.ok(CRITERIOS_GUION.obvia); const p = pub({ objetivo: 'o' }); anotacion(p); assert.equal(rechazar(p, ['obvia: solo dice que se puede llevar'], 'guion'), true); assert.equal(p.estado, 'reescribir'); assert.equal(p.corrige, undefined); assert.match(p.nota, /Escribe otra que lo cumpla/);
});

test('un nombre que también es palabra, o el del negocio, no cuenta como la misma persona', () => {
  const d = (t) => pub({ texto: t }), m = cafe({ nombre: 'Gertrudis Caffè', resenas: [{ nombre: 'Gertrudis M', texto: 'a' }, { nombre: 'Dulce', texto: 'b' }, { nombre: 'Google user', texto: 'c' }] }), van = ['En Gertrudis Caffè hay algo dulce. Dulce final.', 'Gertrudis y su pan dulce.', 'Otra de Gertrudis Caffè con dulce de leche.'].map(d);
  assert.deepEqual(mismaPersona(d('Dulce o salado. En Gertrudis Caffè hay pan dulce.'), m, van), []); assert.match(mismaPersona(d('Lo que escribió Dulce.'), m, ['Lo dijo Dulce ayer.', 'Según Dulce, sí.'].map(d))[0], /Dulce/);
});
test('quien reseña y se llama como la ciudad o un producto no deja al negocio sin mes', () => {
  const m = cafe({ direccion: { ciudad: 'Mérida' }, resenas: [{ nombre: 'Mérida Foodie', texto: 'Un lugar lindo para venir con calma' }, { nombre: 'Matcha Lover', texto: 'Volvería mañana mismo sin dudarlo' }] }), van = ['Ven. #Mérida', 'Hoy hay Matcha en la barra. #Mérida', 'Pide Matcha. #Mérida'].map((t) => pub({ texto: t }));
  assert.deepEqual(mismaPersona(pub({ texto: 'El Matcha manda. #Mérida' }), m, van), []); assert.deepEqual(resenasEn('Matcha latte', 'Tu Matcha en Mérida', m), []); assert.deepEqual(resenasEn('x', 'lo que dijo Lucrecia', cafe()), [0]);
});
test('una promoción confirmada o lo que pidió el dueño no se juzga de obvio', async () => {
  const pide = async (x) => { let vio = ''; await revisarGuion(pub(x), cafe(), { pedir: async (o) => { if (!vio) vio = o.system; return { data: null }; } }); return /- obvia:/.test(vio); };
  assert.deepEqual([await pide({}), await pide({ oferta: { id: 1 } }), await pide({ retocada: true }), await pide({ fecha_local: {} })], [true, false, false, false]);
});
test('lo que se parece a un servicio pero no lo es no cuenta', () => {
  for (const t of ['dónde está el truco de la salsa', 'entregas el reporte y vienes', 'llega a tu casa con hambre', 'la dirección que toma tu día', 'matcha contra café', 'entregas a tiempo tu tesis', 'ubicación secreta']) assert.deepEqual(deQueServicio(t).filter((i) => SERVICIOS[i].basica), [], t);
  for (const t of ['llévatelo', 'pedir y llevar', 'vaso con tapa', 'quedarse a comer aquí', 'servicio a domicilio', 'entregas a domicilio', 'la dirección completa', 'cómo llegar']) assert.equal(deQueServicio(t).filter((i) => SERVICIOS[i].basica).length, 1, t);
});
test('tres ideas obvias seguidas no detienen al negocio; tres guiones con la misma falla sí', () => {
  const l = (que) => [1, 2, 3].map((n) => ({ n, estado: 'apartada', motivo: `el revisor no la aprobó (guion, 3 de 3): ${que}`, apartada: { causa: 'guion', detalle: 'x', en: `2027-01-02T00:0${n}:00Z` } })); assert.equal(racha(l('obvia: lee el menú')), null); assert.equal(racha(l('se_entiende: cortada')).causa, 'guion');
});

/* ---------------- 3. La voz ---------------- */
test('a la voz le llega su nombre escrito en español y cómo leerlo; en pantalla y en el cierre va como es', () => {
  const p = pub({ detalle: true, escenas: [{ foto: '2', pantalla: 'En *Gertrudis Caffè*', voz: 'En Gertrudis Caffè el matcha divide familias.' }, { foto: '2', pantalla: 'Dos', voz: 'Nadie cede.' }, { foto: '2', pantalla: 'Tres', voz: 'Ni en la segunda ronda.' }] }), m = { ...cafe(), whatsapp: '9990000000' };
  for (const clave of ['graf_letrero', 'graf_ritmo', 'elegante', 'motion_rustica']) {
    const { cuerpo } = armarPieza({ ...p, detalle: clave !== 'graf_ritmo' }, clave, m, { voz: 'v' }), [a, b] = cuerpo.escenas; assert.equal(a.locucion, `En Gertrudis ${clave === 'elegante' ? 'Caffè' : 'Café'} el matcha divide familias.`, `${clave}: donde la voz se pinta de subtítulo, su nombre va como es`);
    assert.match(a.emocion, /español de México, también "Gertrudis Café"/); assert.ok(a.emocion.length <= 80); assert.equal(b.emocion, undefined); assert.match(a.texto || a.texto_pantalla, /Caffè/); assert.ok(JSON.stringify(cuerpo.marca).includes('Caffè') || cuerpo.negocio?.nombre === 'Gertrudis Caffè');
  }
  const tomas = [0, 1, 2].map((k) => armarPieza({ ...p, tomas: { 0: k } }, 'graf_letrero', m, { voz: 'v' }).cuerpo.escenas[0].emocion); assert.equal(new Set(tomas).size, 3, 'cada toma se graba de nuevo'); assert.ok(tomas.every((x) => x.length <= 80));
  const largo = armarPieza({ ...p, escenas: p.escenas.map((e) => ({ ...e, voz: 'En Trattoria La Nonna Giuseppina e Figli del Centro se come bien.' })) }, 'graf_letrero', { ...m, nombre: 'Trattoria La Nonna Giuseppina e Figli del Centro' }, { voz: 'v' }).cuerpo.escenas[0]; assert.ok(largo.emocion.length <= 80 && /nombres propios/.test(largo.emocion)); assert.match(largo.locucion, /^En Tratoria La Nonna/);
});
test('un nombre en español se manda igual que siempre, y uno en inglés no se cambia', () => {
  const e = (nombre, voz) => armarPieza(pub({ escenas: [{ foto: '2', pantalla: 'x', voz }, { foto: '2', pantalla: 'y', voz: 'Va.' }] }), 'graf_ritmo', { ...cafe(), nombre }, { voz: 'v' }).cuerpo.escenas[0];
  for (const [n, v] of [['La Trankera', 'En La Trankera hay lugar.'], ['Santa Albahaca', 'En Santa Albahaca hay lugar.']]) assert.equal(e(n, v).locucion, v);
  assert.equal(e('Santa Albahaca', 'En Santa Albahaca hay lugar.').emocion, undefined); assert.equal(e('Pan & Koffee', 'En Pan & Koffee hay lugar.').locucion, 'En Pan y Koffee hay lugar.'); assert.match(e('Pan & Koffee', 'En Pan & Koffee hay lugar.').emocion, /"Pan y Koffee"/);
  assert.deepEqual(['Caffè', 'Trattoria', 'Coffee', 'Waffle', 'Pizza', 'Bistrô', 'Calle', 'Perro', 'Café'].map(V.enEspanol), ['Café', 'Tratoria', 'Coffee', 'Waffle', 'Pizza', 'Bistró', 'Calle', 'Perro', 'Café']);
});
test('se nota cuando su nombre se oyó de otra forma, y no se confunde con cómo se escribe', () => {
  const p = pub({ escenas: [{ foto: '2', pantalla: 'x', voz: 'En Gertrudis Caffè hay lugar.' }, { foto: '2', pantalla: 'x', voz: 'Ven con calma.' }], cta: { titulo: 'x', accion: 'x', voz: 'Gertrudis te espera.' } }), n = 'Gertrudis Caffè';
  assert.deepEqual(V.nombreMal(p, n, "En Gertrude's Café hay lugar. Ven con calma. Gertrude's te espera."), { oyo: "Gertrude's", nombre: 'Gertrudis', cuales: [0, 'cta'] });
  for (const bien of ['En Gertrudis Cafe hay lugar. Ven con calma.', 'En Jertrudis Café hay lugar.', 'En gertrúdis hay lugar', 'hay lugar, ven con calma', '', null]) assert.equal(V.nombreMal(p, n, bien), null, String(bien));
  assert.equal(V.nombreMal(pub(), n, "Gertrude's"), null, 'si no lo nombra no hay nada que oír'); assert.equal(V.nombreMal(p, 'Café', 'x'), null); assert.equal(V.nombreMal(p, undefined, 'x'), null);
});
test('si la voz lo dijo mal se graba otra vez solo esa frase, una vez; si no se arregla, en ese negocio se paga cuando mucho otra, y queda anotado', async () => {
  const { revisarUna } = await import('../src/mes/generar.js'), m = cafe(), si = { aprobada: true, motivos: [], fallas: [], guion: false }, oyo = "En Gertrude's Café el matcha divide familias. Nadie cede. Aquí te esperamos.";
  const deps = { bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: ['/x'] }), mirar: async () => ({ ok: true, motivos: [] }), revisarPieza: async () => si, guardarImagen: async () => 'https://x.mx/p.jpg', oir: async () => oyo };
  const nueva = (n) => ({ ...pub({ n, formato: 'graf_letrero', detalle: true, intentos: 1, escenas: [{ foto: '2', pantalla: 'x', voz: 'En Gertrudis Caffè el matcha divide familias.' }, { foto: '2', pantalla: 'y', voz: 'Nadie cede.' }] }), en_revision: { url: 'https://p.mx/1.mp4' } }), todas = Array.from({ length: 8 }, (_, i) => nueva(i + 1)), ver = (p, d = deps) => revisarUna({ nombre: m.nombre }, p, m, { deps: d, estricta: true, todas }), [p, q, o] = todas;
  await ver(p); assert.equal(p.estado, 'pendiente'); assert.deepEqual(p.tomas, { 0: 1 }, 'solo la frase que lo dice'); assert.match(p.motivo, /Gertrude's.*Gertrudis/); assert.ok(!p.corrige, 'el guion no se toca');
  await ver(q); assert.equal(q.estado, 'pendiente'); await ver(o); assert.equal(o.estado, 'lista', 'las que se revisan antes de la segunda toma también cuentan'); assert.match(o.aviso, /por revisar: la voz dice "Gertrude's"/);
  Object.assign(p, { intentos: 2, en_revision: { url: 'https://p.mx/2.mp4' } }); await ver(p); assert.equal(p.estado, 'lista'); assert.equal(p.nombre_otra, 'mal'); await ver(todas[3]); assert.equal(todas[3].estado, 'lista');
  // Si la segunda toma sí lo dijo bien, vale la pena en otras; nunca en más de cuatro.
  Object.assign(q, { intentos: 2, en_revision: { url: 'https://p.mx/2.mp4' } }); await ver(q, { ...deps, oir: async () => oyo.replace("Gertrude's", 'Gertrudis') }); assert.deepEqual([q.estado, q.nombre_otra, q.aviso], ['lista', 'bien', null]);
  for (const x of todas.slice(4)) await ver(x); assert.deepEqual(todas.slice(4).map((x) => x.estado), ['pendiente', 'pendiente', 'lista', 'lista']);
});
test('el nombre mal oído se anota, pero no se le dice al revisor de la pieza: con eso rechazaba el video y se pagaba otro', async () => {
  const { revisarUna } = await import('../src/mes/generar.js'), vio = [], m = cafe(), p = { ...pub({ formato: 'graf_letrero', detalle: true, intentos: 1, nombre_otra: 'va', escenas: [{ foto: '2', pantalla: 'x', voz: 'En Gertrudis Caffè el matcha divide familias.' }, { foto: '2', pantalla: 'y', voz: 'Nadie cede en esta mesa.' }] }), en_revision: { url: 'https://p.mx/1.mp4' } };
  const pedir = async (o) => { vio.push(JSON.stringify(o.contenido)); const numero = o.schema.properties.revision.items.properties.numero; return { data: { revision: numero ? [{ numero: 1, lee: 'x', cierta: true }] : o.schema.properties.revision.items.properties.criterio.enum.map((criterio) => ({ criterio, cumple: criterio !== 'voz', falla: 'dice mal el nombre', cita: 'Gertrudis' })) } }; };
  const fs = await import('node:fs/promises'), cuadro = '/tmp/cuadro_tres_fallas.jpg'; await fs.writeFile(cuadro, 'x');
  await revisarUna({ nombre: m.nombre }, p, m, { estricta: true, todas: [p], deps: { bajar: async () => {}, revisarVideo: async () => ({ ok: true, motivos: [], cuadros: [cuadro] }), mirar: async () => ({ ok: true, motivos: [] }), guardarImagen: async () => 'https://x.mx/p.jpg', oir: async () => "En Gertrude's Café el matcha divide familias. Nadie cede en esta mesa. Aquí te esperamos.", revisarPieza: (a, b, c, o) => revisarPieza(a, b, c, { ...o, pedir }) } });
  assert.ok(vio.length); assert.ok(!vio.some((x) => /la voz dice/.test(x))); assert.equal(p.estado, 'lista'); assert.match(p.aviso, /por revisar: la voz dice/); assert.equal(p.nombre_otra, 'mal');
});
