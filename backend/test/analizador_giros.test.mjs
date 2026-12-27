// Giro y ciudad configurables y lo que se calcula de lo ya leído (27-dic-2026): src/mes/estudio/{giros,lugar,medidas,dudas,temporadas}.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { giroDe, giroPorClave, registrarGiro, claveDe } from '../src/mes/estudio/giros.js';
import { zonaDe, mismaCiudad, local, sello, estadoDe } from '../src/mes/estudio/lugar.js';
import { publicacionesDe, competenciaDe, medidasDe, anunciosDe, viralesDe, candidatosDe, cuando } from '../src/mes/estudio/reglas.js';
import { arranqueDe, porRasgo, RASGOS, queFunciona, ritmoDe, oportunidades, deAnuncios, etiquetasDe, senalesDe, queSube } from '../src/mes/estudio/medidas.js';
import { dudasDe, contarDudas, juntarDudas } from '../src/mes/estudio/dudas.js';
import { temporadasDe, TEMPORADAS } from '../src/mes/estudio/temporadas.js';

const AHORA = new Date('2026-12-27T18:00:00Z'), DIA = 86400e3, hace = (d) => Math.floor((AHORA - d * DIA) / 1000), eventos = giroPorClave('eventos'), cafe = giroPorClave('cafeteria');
const { norm } = await import('../src/mes/estudio/giros.js');

test('un salón de eventos es un salón; quien solo habla de bodas, no', () => {
  const de = (tipo, nombre = '', giro = '') => giroDe({ tipo, nombre, giro })?.clave;
  for (const t of ['Salón de eventos', 'Salón de fiestas', 'Jardín de eventos', 'event_venue', 'Wedding venue', 'banquet_hall', 'Salón para banquetes']) assert.equal(de(t), 'eventos', t);
  assert.equal(de('', 'Jardín de eventos Las Rosas'), 'eventos'); assert.equal(de('Restaurante', 'La Fuente, salón de eventos'), 'restaurante', 'Google manda');
  assert.equal(de('Tienda de novias'), 'tienda_de_novias'); assert.notEqual(de('Salón de belleza'), 'eventos'); assert.equal(de('Bar'), 'bar');
});
test('un giro nuevo se escribe con sus palabras y no puede pisar los de siempre', () => {
  assert.equal(claveDe('Clínicas dentales'), 'clinicas_dentales');
  assert.ok(registrarGiro({ clave: 'clinicas_dentales', nombre: 'Clínicas dentales', busca: ['dentista'], reconoce: ['ortodoncia', 'brackets (c++) .*'], excluye: ['vacante'] }));
  const g = giroPorClave('clinicas_dentales'); assert.deepEqual(g.busca, ['dentista']); assert.ok(g.es.test(norm('Tu ortodoncia en pagos'))); assert.ok(g.es.test(norm('Los mejores DENTISTAS'))); assert.ok(!g.es.test(norm('Café de olla'))); assert.ok(g.no_es.test(norm('Vacante para recepción')));
  assert.equal(giroDe({ tipo: 'Clínicas dentales' }).clave, 'clinicas_dentales');
  assert.equal(registrarGiro({ clave: 'cafeteria', nombre: 'Otra cosa', reconoce: ['x'] }), false); assert.equal(giroPorClave('cafeteria').nombre, 'Cafeterías');
});
test('la ciudad: su nombre o su estado, su hora, y Mérida como siempre', () => {
  const u = zonaDe('Uruapan', 'Michoacán'); for (const t of ['Salón en Uruapan', 'Eventos en todo Michoacán']) assert.ok(u.test(norm(t)), t); assert.ok(!u.test(norm('Jardín en Morelia centro')));
  assert.ok(!zonaDe('Cuernavaca', 'Morelos').test(norm('Calle Morelos 20, Oaxaca')), 'Morelos también es una calle'); assert.ok(zonaDe('Mérida').test(norm('Norte de Yucatán')));
  assert.ok(mismaCiudad('Uruapan del Progreso', 'uruapan')); assert.ok(!mismaCiudad('Mérida', 'Morelia')); assert.ok(!mismaCiudad('', ''));
  assert.deepEqual([local('2026-12-19T03:00:00Z').hora, local('2026-12-19T03:00:00Z', 'Q.R.').hora, local('2026-12-19T03:00:00Z', 'Sonora').hora], [21, 22, 20]); assert.equal(estadoDe('Mich.').nombre, 'Michoacán');
  assert.equal(sello('Mérida'), ''); assert.equal(sello('San Luis Potosí'), '-san_luis_potosi');
});

const pub = (code, dias, me_gusta, x = {}) => ({ code, taken_at: hace(dias), like_count: me_gusta, comment_count: 0, media_type: 2, caption: { text: `Texto de la publicación ${code} del salón` }, ...x });
test('las vistas cuentan cuando la red las da; un dato que falta no es un cero', () => {
  const con = publicacionesDe([pub('a', 5, 10, { play_count: 9000 }), ...[1, 2, 3, 4, 5, 6].map((i) => pub(`b${i}`, 5 + i, 10, { play_count: 1000 }))], 'x'), r = competenciaDe([con], { ahora: AHORA });
  assert.deepEqual(r.mejores.map((h) => [h.url.split('/')[4], h.metricas.veces, h.metricas.veces_vistas, h.metricas.vistas]), [['a', 1, 9, 9000]], 'misma interacción, nueve veces sus vistas');
  const sin = publicacionesDe([pub('a', 5, 90), ...[1, 2, 3, 4, 5, 6].map((i) => pub(`b${i}`, 5 + i, 10))], 'x'), s = competenciaDe([sin], { ahora: AHORA });
  assert.equal(s.mejores[0].metricas.vistas, null); assert.equal(s.mejores[0].metricas.veces_vistas, null); assert.equal(s.mejores[0].metricas.veces, 9);
  assert.equal(medidasDe(publicacionesDe([pub('a', 5, 10, { play_count: 5000 }), pub('b', 6, 10, { play_count: 10 }), ...[1, 2, 3, 4].map((i) => pub(`c${i}`, 7 + i, 10))], 'x'), { ahora: AHORA })[0].veces_vistas, null, 'con dos videos con vistas no se sabe qué es normal');
});
const ad = (id, texto, x = {}) => ({ ad_archive_id: id, page_name: `Página ${id}`, start_date: hace(90), is_active: true, collation_count: 1, snapshot: { body: { text: texto }, link_url: 'https://wa.me/521', cta_text: 'Enviar mensaje' }, ...x });
test('anuncios de otro giro en otra ciudad: "renta" y "cotiza" son normales en un salón', () => {
  const l = [ad('1', 'Renta de salón para bodas en Uruapan, cotiza tu fecha'), ad('2', 'Vestidos de novia en Uruapan, visítanos'), ad('3', 'Salón de eventos en Guadalajara, cotiza'), ad('4', 'Taller mecánico en Uruapan'), ad('5', 'Jardín para XV años en Michoacán')];
  const r = anunciosDe(l, { giro: eventos, ciudad: 'Uruapan', estado: 'Michoacán', ahora: AHORA }); assert.deepEqual(r.map((x) => x.url.split('=')[1]).sort(), ['1', '5']); assert.equal(r[0].metricas.lleva_a, 'WhatsApp');
  assert.equal(anunciosDe([ad('9', 'Café y local en renta en Mérida')], { giro: cafe, ahora: AHORA }).length, 0, 'en comida sigue fuera');
});
const tt = (id, dias, digg, desc, x = {}) => ({ aweme_info: { aweme_id: id, create_time: hace(dias), desc, author: { unique_id: `u${id}`, follower_count: 1000 }, statistics: { digg_count: digg, comment_count: 1, share_count: 40, collect_count: 70, play_count: 20000 }, music: { title: 'Vals', is_original_sound: false }, video: { duration: 20000 }, ...x } });
test('virales: guardados, compartidos y hasta dónde llegó; Instagram no da compartidos y se dice', () => {
  const [v] = viralesDe({ tiktoks: [tt('1', 1, 900, 'Salón para tus XV años #xv')] }, { giro: eventos, ahora: AHORA }); assert.deepEqual([v.metricas.guardados, v.metricas.compartidos, v.metricas.por_seguidor, v.metricas.compartidos_por_mil, v.metricas.audio], [70, 40, 20, 2, 'Vals']);
  const [i] = viralesDe({ reels: [{ shortcode: 'r1', url: 'https://www.instagram.com/reel/r1/', caption: 'boda', taken_at: hace(2), like_count: 900, comment_count: 3, owner: { username: 'a' } }] }, { giro: eventos, ahora: AHORA }); assert.deepEqual([i.metricas.compartidos, i.metricas.guardados, i.metricas.vistas], [null, null, null]);
  assert.equal(candidatosDe({ tiktoks: [tt('1', 1, 5, 'boda chica'), tt('1', 1, 5, 'boda chica'), tt('2', 1, 5, 'vestido de novia')] }, { giro: eventos, ahora: AHORA }).length, 1, 'también los que no son virales, una vez y sin vestidos');
});

test('cómo abre una publicación', () => {
  const casos = { '¿Ya tienes fecha para tu boda? Escríbenos': 'pregunta', '50% de descuento en renta': 'oferta o precio', '5 errores al elegir salón': 'lista o número', 'Agenda tu cita y conócenos': 'invitación', 'Así se vivió la boda de Ana': 'historia o momento', 'El lugar para tu gran día': 'afirmación' };
  for (const [t, e] of Object.entries(casos)) assert.equal(arranqueDe(t), e, t); assert.equal(arranqueDe('✨✨'), null);
});
const medida = (autor, veces, x = {}) => ({ autor, veces, formato: 'video', duracion: 20, texto: 'El salón', fecha: new Date('2026-12-19T03:00:00Z'), comentarios: 0, ...x });
test('qué funciona: contra lo normal de cada cuenta, con mínimo de publicaciones y de cuentas', () => {
  const l = [...[3, 3, 2, 4, 3].map((v, i) => medida(`c${i % 3}`, v, { formato: 'carrusel' })), ...[1, 1, 1, 0.5, 1, 1].map((v, i) => medida(`c${i % 3}`, v)), ...[9, 9, 9, 9, 9].map((v) => medida('sola', v, { formato: 'foto' })), medida('c1', 50, { formato: 'otro' })], r = porRasgo(l, RASGOS.formato, eventos);
  assert.deepEqual(r.map((x) => [x.que, x.veces, x.de, x.cuentas]), [['carrusel', 3, 5, 3], ['video', 1, 6, 3]], 'ni una sola cuenta ni una sola publicación hacen regla'); assert.ok(r[0].ajustado < 3 && r[0].ajustado > 1.5, 'con pocas se dice con cuidado');
  const q = queFunciona(l, { giro: eventos }); assert.equal(q.dia[0].que, 'viernes'); assert.equal(q.hora[0].que, 'noche'); assert.equal(q.largo[0].que, 'de 15 a 30 segundos');
  assert.deepEqual(cuando([{ fecha: new Date('2026-12-19T05:30:00Z'), veces: 2 }], { minimo: 1, estado: 'Quintana Roo' }).dias[0].que, 'sábado', 'en Cancún ya es sábado');
});
test('cuánto publica cada quien', () => { const l = [0, 7, 14, 21].map((d) => ({ autor: 'a', formato: 'foto', fecha: new Date(+AHORA - d * DIA) })); assert.deepEqual(ritmoDe([l, []]), [{ autor: 'a', por_semana: 1, ultima: '2026-12-27', leidas: 4, formatos: { foto: 4 } }]); });
test('oportunidades: funciona o se busca, y casi nadie lo publica', () => {
  const l = [...Array(30)].map((_, i) => medida(`c${i % 4}`, 1, { texto: i < 27 ? 'Tu boda aquí' : 'Tu graduación aquí' }));
  const r = oportunidades(l, { giro: eventos, tema: [{ que: 'Graduaciones', veces: 2, ajustado: 1.4 }, { que: 'Bodas', veces: 2, ajustado: 1.8 }], sugerencias: ['salon para baby shower', 'salon de eventos bodas'] });
  assert.deepEqual(r.map((x) => [x.tema, x.publican, x.veces, x.buscan.length]), [['Graduaciones', 10, 2, 0], ['Bebés', 0, null, 1]]); assert.deepEqual(oportunidades(l.slice(0, 5), { giro: eventos }), [], 'con pocas no se opina');
});
test('anuncios: a dónde mandan y qué cambió', () => {
  const a = (id, x) => ({ url: `u${id}`, texto: '¿Buscas salón?', metricas: { formato: 'video', lleva_a: 'WhatsApp' }, ...x }), r = deAnuncios([a(1), a(2)], [a(2), a(3)]);
  assert.deepEqual([r.lleva_a, r.siguen, r.nuevos, r.se_fueron], [[{ que: 'WhatsApp', veces: 2 }], 1, ['u1'], 1]); assert.equal(deAnuncios([a(1)]).nuevos, undefined, 'sin estudio anterior no se dice que son nuevos');
});
test('qué sube: contra las semanas anteriores, con tres cuentas, y la primera no afirma nada', () => {
  assert.deepEqual(etiquetasDe('Boda #BodasMx #fyp #bodasmx #parati #DIY'), ['bodasmx']);
  const v = (i, texto, x = {}) => ({ autor: `c${i}`, texto, duracion: 20, ...x }), sem = (n, k, e) => senalesDe([...Array(n)].map((_, i) => v(i, i < k ? `Fiesta ${e}` : 'Fiesta #salon')), { giro: eventos });
  const hoy = sem(20, 8, '#robotled'), antes = sem(20, 2, '#robotled'), viejas = sem(20, 8, '#pastel');
  assert.deepEqual(queSube(hoy, []), { comparado_con: 0, suben: [], bajan: [] });
  const r = queSube(hoy, [antes, viejas]); assert.equal(r.comparado_con, 2); assert.deepEqual(r.suben.map((x) => [x.que, x.videos, x.nueva]), [['robotled', 8, false]]); assert.deepEqual(r.bajan.map((x) => x.que), ['pastel']);
  assert.equal(queSube(senalesDe([...Array(20)].map((_, i) => v(0, `Fiesta #solo${i}`)), {}), [antes]).suben.length, 0, 'una sola cuenta no es tendencia');
});

test('dudas: qué preguntan y cuántos, nunca quién ni qué escribió', () => {
  assert.deepEqual(dudasDe('Precio?', eventos), ['Cuánto cuesta']); assert.deepEqual(dudasDe('¿Para cuántas personas es?', eventos), ['Para cuántas personas es']); assert.deepEqual(dudasDe('Hermosa boda, felicidades a los novios por esa fecha tan especial', eventos), []); assert.deepEqual(dudasDe('donde queda y q incluye', cafe), ['Dónde está']);
  const c = (quien, texto, de = 'p1') => ({ quien, texto, de, dueno: 'salon' }), r = contarDudas([c('ana', 'precio'), c('ana', 'Cuánto cuesta?'), c('beto', 'Info y precio por favor'), c('salon', '¿Precio? Escríbenos'), c('caro', '😍')], eventos);
  assert.equal(r.leidos, 4); assert.deepEqual(r.dudas[0], { duda: 'Cuánto cuesta', personas: 2, publicaciones: 1 }); assert.ok(!/ana|beto|Escr|favor/.test(JSON.stringify(r)));
  assert.equal(juntarDudas(r, null, r).dudas[0].personas, 4);
});
test('temporadas: lo que toca hoy, con su fuente; lo que es criterio nuestro se dice', () => {
  const r = temporadasDe('eventos', { ahora: AHORA }), q = r.map((x) => x.que); assert.ok(q.includes('Graduaciones de verano') && q.includes('Bodas de fin de año')); assert.ok(!q.includes('Día de Reyes'), 'un salón no vende rosca'); assert.ok(!q.includes('Posadas y fiestas de empresa'), 'las de 2027 todavía no');
  assert.ok(temporadasDe('eventos', { ahora: new Date('2027-09-15T18:00:00Z') }).some((x) => x.que === 'Posadas y fiestas de empresa' && x.ahora));
  for (const t of TEMPORADAS.eventos) assert.ok(t.fuentes.length && t.fuentes.every((f) => /^https:/.test(f)), t.que); for (const x of temporadasDe('cafeteria', { ahora: AHORA })) assert.ok(x.fuentes.length || x.criterio, x.que);
});
