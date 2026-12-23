// El día y la hora de cada publicación y las fechas de Mérida (23-dic-2026). Sin base de datos ni IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { agendar, diaSemana, esHora, familiaDe, FAMILIAS, horaDicha, horaPara, semanaDe, DIAS_ANGULO } from '../src/mes/horarios.js';
import { fechasPara, lineaLocal, lista, marca, revisarFecha, revisarLocal, taparFecha, vieja } from '../src/mes/fechas_locales.js';
import { cualDia, fechaDe, horaDe, sumarDias } from '../src/mes/fechas.js';
import { esSuHora, laDeHoy } from '../src/mes/publicar.js';
import { ANGULOS, escribir, revisar, textoMaterial } from '../src/mes/guion.js';
import { paginaCalendario } from '../src/calendario/pagina.js';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const toda = (h) => DIAS.map((d) => `${d}: ${h}`).join('; ');
const NOCHE = `lunes: Cerrado; ${DIAS.slice(1).map((d) => `${d}: 6:00–11:30 p.m.`).join('; ')}`;
const m = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

test('el giro sale de Google; si solo dice "Restaurante", de su nombre', () => {
  for (const [x, f] of [[{ nombre: 'Biggy Burguer Kukulkán', tipo: 'Restaurante' }, 'hamburguesas'], [{ nombre: 'Márago Coffee', tipo: 'Cafetería', giro_texto: 'Márago Coffee' }, 'cafeteria'], [{ nombre: 'Due Torri', giro_texto: 'Due Torri', tipo: 'Restaurante italiano' }, 'comida'],
    [{ nombre: 'Korean Grill', giro_texto: 'Restaurante coreano con tienda', tipo: 'Restaurante' }, 'sushi'], [{ nombre: 'Dental Sol', tipo: 'Dentista' }, 'salud'], [{ nombre: 'Taco Dental', tipo: 'Dentista' }, 'salud'], [{ nombre: 'Pan de Vida', tipo: 'Iglesia' }, 'general'], [{}, 'general']]) assert.equal(familiaDe(x), f, JSON.stringify(x));
  for (const [f, , h] of FAMILIAS) assert.ok(h.length && h.every(esHora), f);
});
test('Biggy Burguer abre a las 18:00: nada sale a las 11 ni a mediodía', () => {
  const a = agendar(Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, angulo: 'producto', texto: 'x' })), '2026-12-28', { familia: 'hamburguesas', horarios: NOCHE });
  assert.ok(Object.values(a).every((x) => m(x.h) >= 17 * 60 && m(x.h) <= 21 * 60), JSON.stringify(a[1]));
  assert.match(horaPara('hamburguesas', { dia: 1, semana: semanaDe(NOCHE) }).por, /una hora antes de abrir \(18:00\); ese día no abre/);
});
test('la hora queda dentro de lo que abre, para cualquier giro y horario', () => {
  const horarios = ['7:00 a.m.–1:00 p.m.', '6:00 p.m.–2:00 a.m.', '1:00–6:00 p.m.', 'Abierto las 24 horas', '8:00–11:00 a.m., 6:00–10:00 p.m.', '5:00–6:00 a.m.'];
  for (const h of horarios) for (const [f] of [...FAMILIAS, ['general']]) for (let turno = 0; turno < 2; turno++) for (const dice of ['', '¿Ya desayunaste?', 'Cena con amigos']) {
    const s = semanaDe(toda(h)), x = horaPara(f, { dia: 3, semana: s, turno, dice }), k = m(x.h); assert.ok(esHora(x.h) && k >= 420 && k <= 1260, `${f} ${h}`);
    if (h !== '5:00–6:00 a.m.') assert.ok(k >= s[3].abre - 60 && k <= s[3].cierra - 60, `${f} ${h} ${x.h}`);
  }
  assert.equal(semanaDe('no se sabe'), null); assert.equal(horaPara('cafeteria', {}).h, '08:00');
});
test('lo que dice el texto manda: el desayuno en la mañana, la cena en la tarde', () => {
  const s = semanaDe(toda('8:00 a.m.–10:00 p.m.'));
  assert.equal(horaPara('hamburguesas', { semana: s, turno: 1, dice: '¿Se te hizo tarde y no has desayunado?' }).h, '08:00');
  assert.ok(m(horaPara('hamburguesas', { semana: s, turno: 0, dice: 'La cena de hoy' }).h) >= 18 * 60);
  assert.equal(horaPara('salud', { semana: s, dice: 'Después de cenar, cepíllate' }).h, '12:00', 'fuera de la comida no aplica');
});
test('los momentos se ajustan sin tocar el código, y lo mal escrito no cuenta', () => {
  assert.equal(horaPara('salud', { ajustes: { salud: ['13:15'] } }).h, '13:15'); assert.equal(horaPara('salud', { ajustes: { salud: ['25:00', 'x'] } }).h, '12:00'); assert.equal(horaPara('salud', { ajustes: { salud: 'x' } }).h, '12:00');
});
test('hora como la dice la gente', () => { assert.deepEqual(['17:30', '13:00', '12:00', '08:00', '19:05'].map(horaDicha), ['a las 5:30 de la tarde', 'a la 1 de la tarde', 'a las 12 del mediodía', 'a las 8 de la mañana', 'a las 7:05 de la noche']); });

const reales = (f) => JSON.parse(fs.readFileSync(new URL(`../src/mes/escritos/${f}.json`, import.meta.url))).map((p, i) => ({ ...p, dia: i + 1 }));
test('con los cinco meses ya escritos: 30 fechas distintas, siempre igual, y mejor que en su orden', () => {
  for (const f of ['rka7xa', 'yw5ubh', 'w9dja9', '76e6s9', 'zewrfc']) for (const inicio of ['2026-12-28', '2027-02-14', '2027-03-04']) {
    const ps = reales(f), a = agendar(ps, inicio, { familia: 'comida', horarios: NOCHE }), fechas = Object.values(a).map((x) => x.f).sort();
    assert.equal(new Set(fechas).size, 30); assert.equal(fechas[0], inicio); assert.equal(fechas[29], sumarDias(inicio, 29)); assert.deepEqual(agendar(ps, inicio, { familia: 'comida', horarios: NOCHE }), a);
    const orden = [...ps].sort((x, y) => a[x.dia].f.localeCompare(a[y.dia].f)), seguidas = (l) => l.filter((p, i) => i && p.angulo === l[i - 1].angulo).length;
    assert.ok(seguidas(orden) <= seguidas(ps), `${f}: no junta el mismo ángulo`);
    const nota = (l) => l.reduce((t, p, i) => t + (DIAS_ANGULO[p.angulo]?.[diaSemana(sumarDias(inicio, i))] || 0), 0);
    assert.ok(nota(orden) > nota(ps), `${f} ${inicio}: ${nota(orden)} contra ${nota(ps)}`);
  }
});
test('si el texto nombra días, sale en uno de esos', () => {
  const ps = Array.from({ length: 30 }, (_, i) => ({ dia: i + 1, angulo: ['producto', 'antojo'][i % 2], texto: i === 4 ? 'De martes a jueves, café con pan' : i === 9 ? 'Domingo familiar' : i === 11 ? 'Tu fin de semana empieza aquí' : i === 20 ? 'De viernes a lunes hay música' : 'x' }));
  for (const inicio of ['2027-01-01', '2027-01-04', '2027-01-09']) { const a = agendar(ps, inicio), w = (d) => diaSemana(a[d].f); assert.ok([2, 3, 4].includes(w(5))); assert.equal(w(10), 0); assert.ok([0, 6].includes(w(12))); assert.ok([5, 6, 0, 1].includes(w(21))); }
});
test('faltan publicaciones: las que hay caben y los números libres también tienen día', () => {
  const a = agendar([{ dia: 3, angulo: 'producto', texto: 'x' }, { dia: 9, angulo: 'ocasion', texto: 'x', fecha: '2027-01-20' }], '2027-01-10'); assert.equal(Object.keys(a).length, 30); assert.equal(a[9].f, '2027-01-20');
  assert.equal(new Set(Object.values(a).map((x) => x.f)).size, 30);
});

const cal = (x = {}) => ({ token: 'x', negocio: 'Sol', mes: '2027-01', flotante: true, inicio: '2027-01-04', publicaciones: [1, 2, 3].map((d) => ({ dia: d, texto: `T${d}`, imagen: 'https://x.mx/a.jpg', redes: ['facebook'] })), decisiones: Object.fromEntries([1, 2, 3].map((d) => [d, { estado: 'aprobada' }])), ...x });
const AG = { 1: { f: '2027-01-06', h: '17:00', por: 'p' }, 2: { f: '2027-01-04', h: '08:00', por: 'p' }, 3: { f: '2027-01-05', h: '18:30', por: 'p' } };
test('fecha y hora salen de la agenda; sin ella, todo como antes', () => {
  const con = cal({ agenda: AG }), sin = cal();
  assert.deepEqual([1, 2, 3].map((d) => fechaDe(con, d)), ['2027-01-06', '2027-01-04', '2027-01-05']); assert.deepEqual([1, 2, 3].map((d) => horaDe(con, d)), ['17:00', '08:00', '18:30']);
  assert.deepEqual([1, 2, 3].map((d) => fechaDe(sin, d)), ['2027-01-04', '2027-01-05', '2027-01-06']); assert.equal(horaDe(sin, 1), '11:00'); assert.equal(fechaDe({ ...con, inicio: null }, 1), null); assert.equal(cualDia(con, 1), 'del 6 de enero'); assert.equal(cualDia({ mes: '2027-01' }, 1), 'del día 1');
  const a = (h) => new Date(`2027-01-05T${h}:00-06:00`);
  assert.equal(laDeHoy([con], a('19:00')).p.dia, 3); assert.equal(esSuHora([con], a('18:29')), false); assert.equal(esSuHora([con], a('18:30')), true); assert.equal(esSuHora([con], a('22:00')), false);
  assert.equal(esSuHora([sin], a('10:59')), false); assert.equal(esSuHora([sin], a('11:00')), true); assert.equal(esSuHora([sin], a('19:00')), false);
});
test('la de una fiesta que ya pasó no sale tarde', () => {
  const c = cal({ agenda: AG, publicaciones: cal().publicaciones.map((p) => (p.dia === 2 ? { ...p, vence: '2027-01-04' } : p)) });
  assert.equal(laDeHoy([c], new Date('2027-01-04T18:00:00Z')).p.dia, 2); assert.equal(laDeHoy([{ ...c, decisiones: { 2: { estado: 'aprobada' } } }], new Date('2027-01-05T18:00:00Z')), null);
});
test('el calendario las enseña en su fecha, dice la hora, y el motivo solo al equipo', () => {
  const h = paginaCalendario(cal({ agenda: AG }), []), d = JSON.parse(/const D=(\{.*?\}),\$=/s.exec(h)[1]);
  assert.deepEqual(d.pubs.map((p) => [p.dia, p.fecha, p.hora]), [[2, 'lunes 4 de enero', 'a las 8 de la mañana'], [3, 'martes 5 de enero', 'a las 6:30 de la noche'.replace('noche', 'tarde')], [1, 'miércoles 6 de enero', 'a las 5 de la tarde']]);
  assert.ok(d.pubs.every((p) => p.porque === undefined)); assert.match(paginaCalendario(cal({ agenda: AG }), [], { equipo: true }), /"porque":"p"/);
  const r = paginaCalendario(cal({ agenda: AG }), [], { equipo: true, operador: true, revisa: { faltan: [1] } }); assert.match(r, /data-i="2"[^>]*aria-label="miércoles 6 de enero[^]*?<\/button>/); assert.equal((r.match(/>Aprobada</g) || []).length, 2);
  assert.doesNotMatch(paginaCalendario(cal(), []), /"hora"/);
});

/* ---------------- Fechas de Mérida ---------------- */
test('la lista de fechas está bien escrita, con fuente oficial, y lo que no se comprobó no se usa', () => {
  for (const x of lista()) { assert.deepEqual(revisarFecha(x), [], x.clave); if (!x.confirmada) for (const f of ['comida', 'cafeteria', 'hamburguesas']) assert.ok(!fechasPara(f, '2026-12-23', '2027-12-31', { maximo: 99 }).some((y) => y.clave === x.clave), x.clave); }
  assert.equal(new Set(lista().map((x) => x.clave)).size, lista().length);
  assert.deepEqual(revisarFecha({ clave: 'a', nombre: 'A', desde: '2027-01-05', hasta: '2027-01-24', cuando: 'del 5 al 18 de enero', que: 'x', para: ['bar'], confirmada: true, fuente: 'https://gob.mx.malo.com/' }), ['la fuente no es oficial', 'cuando no dice esos días']);
  assert.equal(vieja('2027-01-20', '2026-12-23'), false); assert.equal(vieja('2027-02-20', '2026-12-23'), true);
});
const FEST = { clave: 'fest', nombre: 'Mérida Fest', desde: '2027-01-05', hasta: '2027-01-24', cuando: 'del 5 al 24 de enero', que: 'Es la fiesta por el aniversario de Mérida, con actividades de acceso libre en varias sedes de la ciudad.', antes: 0, para: ['comida*'], confirmada: true };
const REYES = { clave: 'reyes', nombre: 'Día de Reyes', desde: '2027-01-06', hasta: '2027-01-06', cuando: 'el 6 de enero', que: 'Se parte la rosca.', antes: 2, para: ['panaderia'], confirmada: true };
test('a cada giro las suyas, en un día que sirva, y nunca cuando ya casi termina', () => {
  const de = (f, a, b) => fechasPara(f, a, b, { fechas: [FEST, REYES] }).map((x) => [x.clave, x.sale]);
  assert.deepEqual(de('panaderia', '2026-12-28', '2027-01-26'), [['reyes', '2027-01-04'], ['fest', '2027-01-05']]); assert.deepEqual(de('hamburguesas', '2026-12-28', '2027-01-26'), [['fest', '2027-01-05']]);
  assert.deepEqual(de('panaderia', '2027-01-06', '2027-02-04'), [['reyes', '2027-01-06'], ['fest', '2027-01-07']]); assert.deepEqual(de('panaderia', '2027-01-18', '2027-02-16'), []); assert.deepEqual(de('salud', '2026-12-28', '2027-01-26'), []);
});
const mat = { nombre: 'Márago Coffee', giro: 'Cafetería', resenas: [], productos: [{ nombre: 'Café de especialidad' }], preguntas: [], publicaciones: [], direccion: {}, horarios: 'lunes: 8:00–22:00', fotos: ['1', '2'].map((id) => ({ id, que: 'x' })) };
const p = (texto, x = {}) => ({ angulo: 'fecha_local', tema: 'Mérida Fest', fuente: { cita: 'Es la fiesta por el aniversario de Mérida' }, escenas: [{ foto: '1', pantalla: 'Mérida *Fest*', voz: 'Mérida está de fiesta.' }, { foto: '2', pantalla: 'Primero, *café*', voz: 'Antes del paseo, pide tu café.' }],
  cta: { titulo: 'Ven por tu café', accion: 'Ven', voz: 'Aquí te esperamos.' }, texto: `${texto} Café de especialidad para antes o después del paseo, con calma y buena plática. #MéridaFest #Café`, ...x });
const mal = (q, mm = { ...mat, fecha_local: FEST }) => revisar(q, mm, { ahora: new Date('2026-12-23T18:00:00Z') }).join(' | ');
test('la que habla de una fecha puede decirla tal cual; lo demás se revisa como siempre', () => {
  assert.equal(mal(p('El Mérida Fest es del 5 al 24 de enero.')), '');
  for (const [t, re] of [['El Mérida Fest es del 5 al 18 de enero.', /número 18|fecha o temporada/], ['Mérida Fest: mañana empieza.', /fecha o temporada/], ['El Mérida Fest, este viernes.', /fecha o temporada/], ['Mérida Fest y luego el carnaval.', /fecha o temporada/], ['Mérida Fest. Café gratis.', /promoción/], ['Mérida Fest: café a $80.', /precios/],
    ['Participamos en el Mérida Fest.', /participa/], ['Estaremos en el Mérida Fest.', /participa/], ['Encuéntranos en el Mérida Fest.', /participa/]]) assert.match(mal(p(t)), re, t);
  assert.match(mal(p('Hay fiesta en la ciudad.', { escenas: p('').escenas.map((e) => ({ ...e, pantalla: 'Un *café*', voz: 'Antes del paseo, pide tu café.' })), tema: 'x' })), /no nombra Mérida Fest/);
  assert.match(mal(p('Mérida Fest.', { cta: { titulo: 'Ven al Mérida Fest con tu café en la mano ya', accion: 'Ven', voz: 'Ven ya.' } })), /demasiado largo/); assert.match(mal(p('Mérida Fest.', { angulo: 'producto' })), /ángulo debe ser/);
  assert.match(mal(null), /incompleta/); assert.match(mal(p('El Mérida Fest es del 5 al 24 de enero.'), mat), /ninguna fecha local/, 'sin la fecha en su material, no');
  assert.equal(taparFecha(FEST, p('Mérida Fest del 5 al 24 de enero.')).texto.includes('enero'), false); assert.deepEqual(revisarLocal(FEST, p('x'), 'merida fest'), []);
});
test('el ángulo de fecha solo se le ofrece a la IA con su fecha, y entonces es el único', async () => {
  const pide = async (mm) => { let c = ''; await escribir(mm, { cuantas: 1, pedir: async (o) => { c ||= o.contenido; return { data: { publicaciones: [] } }; } }); return c; };
  const sin = await pide(mat), con = await pide({ ...mat, ...marca({ ...FEST, sale: '2027-01-05', vence: FEST.hasta }) });
  assert.doesNotMatch(sin, /fecha_local|Fecha local/); assert.match(con, /fecha_local \(0\)/); assert.doesNotMatch(con, /producto \(0\)/); assert.match(con, /Fecha local: Mérida Fest, del 5 al 24 de enero\./); assert.equal(textoMaterial(mat).includes('Fecha local'), false); assert.ok(!Object.keys(ANGULOS).includes('fecha_local')); assert.match(revisar(p('x'), mat).join(), /ninguna fecha local/); assert.match(lineaLocal(FEST), /acceso libre/);
});

test('corregir un guion escrito a mano no pisa la publicación de una fecha local', async () => {
  const { cambiarGuiones } = await import('../src/mes/generar.js'), g = (tema) => ({ angulo: 'producto', tema, texto: tema, escenas: [{ foto: '1', pantalla: tema, voz: tema }], cta: { titulo: 'a', accion: 'b', voz: 'c' } });
  const local = { ...g('Mérida Fest'), angulo: 'fecha_local', fecha_local: { clave: 'merida-fest-2027' }, n: 1, dia: 1, estado: 'lista' }, pubs = [local];
  assert.deepEqual(cambiarGuiones(pubs, [g('Café')], { fotos: [{ id: '1' }] }), []); assert.equal(pubs[0].tema, 'Mérida Fest');
});

test('la fecha se puede decir con letra en la voz, y su nombre corto también la nombra', () => {
  const amor = { ...FEST, nombre: 'Día del Amor y la Amistad', cuando: 'el 14 de febrero' }, fiesta = taparFecha(FEST, p('Del cinco al veinticuatro de enero y el veinticuatro de enero.'));
  assert.doesNotMatch(fiesta.texto, /enero/); assert.doesNotMatch(taparFecha(amor, p('El catorce de febrero.')).texto, /febrero/);
  assert.match(taparFecha(amor, p('El quince de febrero.')).texto, /quince de febrero/); assert.match(taparFecha(FEST, p('El treinta y cinco de enero.')).texto, /./);
  const q = p('Lo mejor de la Candelaria empieza después.'); assert.deepEqual(revisarLocal({ ...FEST, nombre: 'Día de la Candelaria' }, q, q.texto), []);
  assert.match(revisarLocal({ ...FEST, nombre: 'Día de la Candelaria' }, q, 'Ven por tamales.').join(), /no nombra/);
});

test('el ensayo de fechas corre una sola vez, no guarda ni toca ningún mes', async () => {
  const { ensayar } = await import('../src/mes/fechas_ensayo.js'), hecho = [], dicho = []; let ya = false;
  const q = async (s) => { hecho.push(s); if (/^INSERT/.test(s)) { const r = ya ? [] : [{}]; ya = true; return { rows: r }; } return { rows: [{ fotos: [{ id: '1', nombre: 'café', que: 'café' }] }] }; };
  const o = { ensayo: { clave: 'x', casos: [['a', 'merida-fest-2027'], ['a', 'carnaval-2027']] }, log: (t) => dicho.push(t), deps: { q, porFolio: async () => ({ id: 1 }), materialDe: async () => ({}), escribir: async (m) => { assert.equal(m.fecha_local.clave, 'merida-fest-2027'); return { publicaciones: [p('Hola')] }; } } };
  assert.equal(await ensayar(o), 1); assert.equal(await ensayar(o), null); assert.ok(dicho.some((t) => /carnaval.*no se ensaya/.test(t)));
  assert.ok(hecho.every((s) => /^SELECT|^INSERT INTO prospeccion.config/.test(s)));
});

test('un texto del atardecer no sale en la mañana, y la muestra pública enseña fecha y hora', async () => {
  assert.equal(horaPara('cafeteria', { dice: 'Cuando baja el sol, el café sabe distinto.' }).h, '17:00'); assert.equal(horaPara('cafeteria', { dice: 'Un café y ya.' }).h, '08:00');
  const cal = await import('../src/calendario/index.js'), { Hono } = await import('hono'), app = new Hono(); cal.registerCalendarioRoutes(app, (h) => h);
  const pubs = async (v) => JSON.parse((await (await app.request(`/calendario/ejemplo?ver=${v}`)).text()).match(/const D=(\{.*\}),\$=/)[1]).pubs, a = await pubs('elegida');
  assert.equal(a.length, 30); assert.equal(new Set(a.map((x) => x.fecha)).size, 30); assert.ok(a.every((x) => /^a las? /.test(x.hora) && !x.porque)); assert.match(a.find((x) => /baja el sol/.test(x.texto)).hora, /tarde/);
  assert.ok((await pubs('revisar')).every((x) => !x.hora));
});
