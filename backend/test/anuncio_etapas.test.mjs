// En qué paso va cada negocio del anuncio, cuántas publicaciones distintas vio y los porcentajes (31-dic-2026). Sin base.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ETAPAS, dioRedes, etapaDe, grupoDe, juntar, numeroDe, resumen, resumenes, vistasDe } from '../src/prospectos/anuncio_etapas.js';
import { cuerpo } from '../src/prospectos/anuncio_etapas_pagina.js';

const t = (min) => new Date(Date.UTC(2027, 0, 5, 16, min)), iso = (min) => t(min).toISOString();
const fila = (x = {}) => ({ id: 1, cel: '1', creado: t(0), negocio_id: null, pedido_en: null, redes: null, platica: {}, ...x });
const suya = (x = {}) => fila({ negocio_id: 7, pedido_en: t(2), ...x });
const dice = (min, texto = 'hola', de = 'cafe') => ({ id: min, anuncio_id: 1, de, texto, creado: t(min) });
const PUBS = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: 'lista' })), mes = (x = {}) => ({ publicaciones: PUBS, ...x });
const vista = (n, min, x = {}) => ({ n, clave: `${n}.0`, en: iso(min), salio: true, ...x });

test('las siete etapas, en su orden y con sus nombres', () => {
  assert.deepEqual(ETAPAS.map((e) => e.nombre), ['Escribió', 'Confirmó su negocio', 'Dio sus redes', 'Está viendo sus publicaciones', 'Vio su página web', 'Vio los planes', 'Pagó']);
  assert.deepEqual(ETAPAS.filter((e) => e.opcional).map((e) => e.clave), ['redes']);
});
test('cada etapa, con su fecha', () => {
  const de = (x) => { const r = etapaDe(x); return [r.etapa, r.fechas[r.etapa]?.toISOString()]; };
  assert.deepEqual(de({ filas: [fila()] }), ['escribio', iso(0)]);
  assert.deepEqual(de({ filas: [suya()] }), ['confirmo', iso(2)]);
  const redes = { filas: [suya({ redes: { instagram: 'https://www.instagram.com/cafe/' } })], mensajes: [dice(3, '¿Es este tu Instagram?\nhttps://…', 'nosotros'), dice(4, 'Sí')] };
  assert.deepEqual(de(redes), ['redes', iso(4)]);
  assert.deepEqual(de({ ...redes, mes: mes(), cal: { abierto: t(10), dias_vistos: [] } }), ['viendo', iso(10)]);
  const n = { recorrido: {}, pagos: [] };
  assert.deepEqual(de({ filas: [suya()], n: { ...n, recorrido: { eligio_en: iso(12) } } }), ['pagina', iso(12)]);
  assert.deepEqual(de({ filas: [suya()], n, clics: [{ tipo: 'ver_pagina', opcion: 2, codigo: 'x', creado: t(11) }] }), ['pagina', iso(11)]);
  assert.deepEqual(de({ filas: [suya()], n: { ...n, planes_desde: t(15) } }), ['planes', iso(15)]);
  assert.deepEqual(de({ filas: [suya()], n: { ...n, pagos: [t(20)], pago_estado: 'pagado' } }), ['pago', iso(20)]);
});
test('sus redes se pueden saltar: no cuenta que las dio, y lo demás sí', () => {
  const r = etapaDe({ filas: [suya()], mes: mes(), cal: { abierto: t(10), dias_vistos: [1] } });
  assert.equal(r.etapa, 'viendo'); assert.ok(!r.llego.redes); assert.equal(r.fechas.redes, null); assert.ok(r.llego.confirmo);
});
test('las redes que salieron de su ficha de Google no cuentan; las que confirmó o escribió, sí; "No tengo", no', () => {
  const a = suya({ redes: { instagram: 'https://www.instagram.com/cafe/', facebook: null } });
  assert.equal(dioRedes([a], [dice(4, 'Sí')]), null, 'nunca se le preguntó');
  assert.equal(dioRedes([a], [dice(3, '¿Cómo se llama tu página de Facebook?', 'nosotros'), dice(4, 'No tengo')]), null);
  assert.equal(+dioRedes([a], [dice(3, 'mi insta es @cafe.mid')]), +t(3));
  assert.equal(+dioRedes([a], [dice(3, '¿Es este tu Instagram?', 'nosotros'), dice(4, 'No'), dice(5, '¿Cómo se llama tu cuenta de Instagram?', 'nosotros'), dice(6, 'cafe.mid')]), +t(6));
  assert.equal(dioRedes([suya()], [dice(3, '¿Es este tu Instagram?', 'nosotros'), dice(4, 'No tengo')]), null);
});
test('nunca retrocede: quien pagó pasó por todas aunque falte el dato, y no se inventan sus fechas', () => {
  const r = etapaDe({ filas: [suya({ estado: 'persona' })], n: { pagos: [t(20)], recorrido: {} } });
  assert.equal(r.etapa, 'pago'); assert.deepEqual(Object.keys(r.llego).sort(), ['confirmo', 'escribio', 'pagina', 'pago', 'planes', 'viendo']); assert.equal(r.fechas.planes, null);
  // Se dio de baja después: sigue siendo de los que pagaron.
  assert.equal(etapaDe({ filas: [suya()], n: { pagos: [t(20)], pago_estado: 'baja', recorrido: {} } }).etapa, 'pago');
});
test('lo de antes de escribir por el anuncio no cuenta, ni quien ya era cliente', () => {
  const antes = new Date(+t(0) - 864e5);
  const r = etapaDe({ filas: [suya({ motivo: 'ya es cliente' })], n: { pagos: [antes], pago_estado: 'pagado', planes_desde: antes, recorrido: { eligio_en: antes.toISOString() } }, mes: mes({ abierto_en: antes }), cal: { abierto: antes, dias_vistos: [1, 2] }, clics: [{ tipo: 'ver_pagina', codigo: 'x', creado: antes }] });
  assert.equal(r.etapa, 'confirmo'); assert.equal(r.vio, 0);
  assert.equal(etapaDe({ filas: [suya({ motivo: 'ya es cliente' })], n: { pagos: [], pago_estado: 'pagado' } }).etapa, 'confirmo');
});
test('la lista de sus páginas, que se abre sin código, solo cuenta si él la pidió antes', () => {
  const ver = { tipo: 'ver', codigo: null, creado: t(12) }, x = { filas: [suya()], n: { recorrido: {}, pagos: [] }, clics: [ver] };
  assert.equal(etapaDe(x).etapa, 'confirmo');
  assert.equal(etapaDe({ ...x, wa: [{ de: 'ari', creado: t(11), pide_pagina: true }] }).etapa, 'pagina');
  assert.equal(etapaDe({ ...x, n: { recorrido: { pubs_en: iso(11) }, pagos: [] } }).etapa, 'pagina');
  assert.equal(etapaDe({ ...x, wa: [{ de: 'ari', creado: t(13), pide_pagina: true }] }).etapa, 'confirmo', 'la abrió alguien antes de que la pidiera');
  // Su primera liga, la de sus 30 publicaciones, lleva código y no es su página.
  assert.equal(etapaDe({ ...x, clics: [{ ...ver, codigo: 'abc' }], wa: [{ de: 'ari', creado: t(11), pide_pagina: true }] }).etapa, 'confirmo');
});

test('por WhatsApp cuenta la que leyó o a la que contestó después; la que no salió, no', () => {
  const con = (vistas, contesto = []) => [...vistasDe({ filas: [suya({ platica: { muestra: { vistas } } })], contesto }).keys()];
  assert.deepEqual(con([vista(1, 5)]), []);
  assert.deepEqual(con([vista(1, 5)], [t(4)]), [], 'contestó antes de recibirla');
  assert.deepEqual(con([vista(1, 5)], [t(6)]), [1]);
  assert.deepEqual(con([vista(1, 5), vista(2, 7)], [t(6)]), [1]);
  assert.deepEqual(con([vista(1, 5, { leido: iso(9) })]), [1]);
  assert.deepEqual(con([vista(1, 5, { salio: undefined })], [t(6)]), []);
  // salio puede venir con la hora en que de verdad salió.
  assert.deepEqual(con([vista(1, 5, { salio: iso(8) })], [t(6)]), []);
  assert.equal(etapaDe({ filas: [suya({ platica: { muestra: { vistas: [vista(1, 5, { leido: iso(9) })] } } })] }).fechas.viendo.toISOString(), iso(9));
});
test('publicaciones distintas: la misma en WhatsApp y en el calendario, o corregida, es una', () => {
  const filas = [suya({ platica: { muestra: { vistas: [vista(1, 5), vista(2, 7), vista(2, 9, { clave: '2.1' }), vista(3, 11)] } } })], x = { filas, mensajes: [dice(12)], mes: mes(), cal: { abierto: t(20), dias_vistos: [1, 2, 3, 4, 5, 9, 10] } };
  const r = etapaDe(x); assert.equal(r.vio, 7); assert.equal(r.grupo, 6);
  assert.equal(etapaDe({ ...x, clics: [{ tipo: 'ver_publicacion', opcion: 4, creado: t(21) }, { tipo: 'ver_publicacion', opcion: 11, creado: t(21) }] }).vio, 8);
  assert.equal(etapaDe({ ...x, cal: { abierto: t(20), dias_vistos: PUBS.map((p) => p.dia) } }).vio, 30);
});
test('n y día no siempre son iguales: si la 2 no salió, el día 2 es la 3', async () => {
  // Así quedan al armar el calendario (mes/generar.js): los días seguidos entre las que salieron; la que falló se queda con su día viejo.
  const pubs = [{ n: 1, dia: 1, estado: 'lista' }, { n: 2, dia: 2, estado: 'fallo' }, { n: 3, dia: 2, estado: 'lista' }, { n: 4, dia: 3, estado: 'lista' }];
  assert.deepEqual([1, 2, 3].map((d) => numeroDe(d, pubs)), [1, 3, 4]);
  const filas = [suya({ platica: { muestra: { vistas: [vista(1, 5), vista(3, 7)] } } })];
  assert.equal(etapaDe({ filas, mensajes: [dice(9)], mes: { publicaciones: pubs }, cal: { abierto: t(20), dias_vistos: [1, 2, 3] } }).vio, 3, 'la 1, la 3 y la 4');
  // La 2 sale después y entra en el primer día libre; las demás no se mueven.
  const { ponerDiaLibre } = await import('../src/mes/generar.js'), luego = ponerDiaLibre([pubs[0], { n: 2, dia: null, estado: 'lista' }, pubs[2], pubs[3]]);
  assert.deepEqual([1, 2, 3, 4].map((d) => numeroDe(d, luego)), [1, 3, 4, 2]);
  // Una apartada no está en el calendario; una que se rehace enseña la de antes.
  assert.equal(numeroDe(5, [{ n: 5, dia: 5, estado: 'apartada' }, { n: 6, dia: 5, estado: 'pendiente', anterior: true }]), 6);
  assert.equal(numeroDe(8, pubs), 'dia 8');
});
test('repartir las fechas no cambia el número: lo visto sigue siendo lo mismo', async () => {
  const { agendar } = await import('../src/mes/horarios.js'), pubs = PUBS.map((p) => ({ ...p, angulo: ['ocasion', 'pregunta', 'resena'][p.n % 3], texto: p.n % 4 ? 'x' : 'este viernes y sábado', escenas: [{ foto: p.n % 5 }] }));
  const a = agendar(pubs, '2027-01-05'), orden = Object.entries(a).sort((x, y) => x[1].f.localeCompare(y[1].f)).map(([d]) => Number(d));
  assert.notDeepEqual(orden, PUBS.map((p) => p.dia), 'sí movió fechas'); assert.deepEqual(Object.keys(a).map(Number), PUBS.map((p) => p.dia));
  assert.deepEqual(orden.map((d) => numeroDe(d, pubs)).sort((x, y) => x - y), PUBS.map((p) => p.n));
});
test('grupos de tres', () => { assert.deepEqual([0, 1, 2, 3, 5, 6, 7, 8, 9, 29, 30, 31].map(grupoDe), [0, 0, 0, 3, 3, 6, 6, 6, 9, 27, 30, 30]); });

test('quien escribió dos veces es uno, y dos celulares del mismo negocio también', () => {
  const g = juntar([fila({ id: 1, cel: 'a' }), suya({ id: 4, cel: 'a', negocio_id: 7 }), suya({ id: 5, cel: 'b', negocio_id: 7 }), fila({ id: 6, cel: 'c' }), fila({ id: 9, cel: 'c' })]);
  assert.deepEqual(g.map((x) => [x.id, x.filas.map((f) => f.id)]), [[1, [1, 4, 5]], [6, [6, 9]]]);
});

const uno = (indice, x = {}) => { const e = ETAPAS[indice]; return { id: x.id || 1, nombre: 'Café', giro: 'cafeteria', anuncio: null, escribio: t(0), etapa: e.clave, indice, llego: Object.fromEntries(ETAPAS.filter((y) => y.indice <= indice && (!y.opcional || x.redes)).map((y) => [y.clave, true])), fechas: {}, vio: 0, grupo: 0, ...x }; };
test('porcentajes: cuántos pasan a la siguiente y cuántos de los que escribieron pagan', () => {
  const l = [uno(0), uno(0), uno(1), uno(1), uno(2, { redes: true }), uno(3), uno(3, { redes: true, vio: 7, grupo: 6 }), uno(4), uno(5), uno(6, { vio: 30, grupo: 30 })], r = resumen(l), de = (k) => r.etapas.find((e) => e.clave === k);
  assert.equal(r.escribieron, 10); assert.equal(r.pagaron, 1); assert.equal(r.pagaron_pct, 10);
  assert.deepEqual(r.etapas.map((e) => e.estan), [2, 2, 1, 2, 1, 1, 1]); assert.deepEqual(r.etapas.map((e) => e.llegaron), [10, 8, 2, 5, 3, 2, 1]);
  assert.equal(de('confirmo').pct_de_la_anterior, 80); assert.equal(de('redes').pct_de_la_anterior, 25);
  assert.equal(de('viendo').pct_de_la_anterior, 62.5, 'contra los que confirmaron, no contra los que dieron sus redes'); assert.equal(de('pago').pct_de_la_anterior, 50); assert.equal(de('escribio').pct_de_la_anterior, null);
  assert.deepEqual(r.vieron, { 0: 8, 6: 1, 30: 1 });
  const vacio = resumen([]); assert.equal(vacio.pagaron_pct, null); assert.ok(vacio.etapas.every((e) => e.llegaron === 0));
});
test('por fechas (el día de Mérida en que escribió), por anuncio y por giro', () => {
  const noche = new Date('2027-01-06T05:30:00Z'); // todavía es el 5 en Mérida
  const l = [uno(6, { escribio: noche, anuncio: '111' }), uno(0, { escribio: new Date('2027-01-06T06:30:00Z'), anuncio: '111', giro: 'belleza' }), uno(1, { escribio: new Date('2027-01-08T18:00:00Z') })];
  assert.equal(resumen(l, { hasta: '2027-01-05' }).escribieron, 1); assert.equal(resumen(l, { desde: '2027-01-06', hasta: '2027-01-08' }).escribieron, 2);
  const r = resumenes(l, { hasta: '2027-01-07' }); assert.equal(r.todos.escribieron, 2); assert.deepEqual(Object.keys(r.por_anuncio), ['111']); assert.equal(r.por_anuncio[111].pagaron_pct, 50);
  assert.deepEqual(Object.keys(resumenes(l).por_anuncio), ['111', 'sin']); assert.deepEqual(Object.keys(resumenes(l).por_giro), ['belleza', 'cafeteria']);
});
test('la página dice los números, sin teléfonos y sin dejar pasar código en un nombre', () => {
  const l = [uno(6, { nombre: 'Café <script>x</script>', fechas: { pago: t(9) } }), uno(0, { nombre: null, id: 2 })], h = cuerpo(resumenes(l), l);
  assert.match(h, /Escribieron 2 y pagó 1: 50%\./); assert.match(h, /Dio sus redes <small>\(se la puede saltar\)/); assert.match(h, /Café &lt;script&gt;/); assert.match(h, /Todavía no dice su nombre/); assert.doesNotMatch(h, /<script/);
  assert.match(cuerpo(resumenes([]), []), /Nadie ha escrito en estas fechas\./);
});
