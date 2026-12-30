// Qué hizo cada negocio con el mensaje (30-dic-2026): los textos, sin base. Lo que no se puede saber se dice así y no cuenta como que no lo vio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dijoNo, queVio, renglones } from '../src/prospectos/que_vio.js';
import { HORARIO, textos, tocaAlArrancar } from '../src/prospectos/reporte_manana.js';

const D0 = '2026-12-30T13:00:00Z', ENV = '2026-12-30T15:00:00Z', H = (h) => new Date(Date.parse(ENV) + h * 3600e3).toISOString();
const wa = (x = {}) => ({ canal: 'whatsapp', estado: 'enviado', creado: ENV, ...x }), k = (tipo, h, x = {}) => ({ tipo, creado: H(h), codigo: null, opcion: null, ...x }), ver = (h) => k('ver', h, { codigo: 'bcdfghj' }), pag = (n, h) => k('ver_pagina', h, { codigo: 'bcdfghj', opcion: n });
const mes = (x = {}) => ({ total: 30, revisado_en: ENV, abierto_en: null, dias_vistos: 0, ...x });
const v = ({ f = {}, envios = [wa()], clics = [], mensajes = [] } = {}) => queVio({ enviado_en: ENV, ultimo_nuestro: ENV, ...f }, { envios, clics, mensajes }, { orden: [1, 2, 3, 4, 5, 6], desde: D0 });
const R = (x) => Object.fromEntries(renglones(v(x)));

test('leyó: solo se afirma cuando consta', () => {
  assert.deepEqual([v({ envios: [wa({ leido: H(1) })] }).leyo.v, v({ envios: [wa({ entrega: 'read' })] }).leyo.v], ['si', 'si']);
  assert.match(v({ envios: [wa({ leido: H(1) })] }).leyo.t, /^Sí, el 30 de diciembre, 10:00 a\.m\.$/);
  for (const e of [wa(), wa({ entrega: 'delivered' }), wa({ recibido: H(0) }), wa({ estado: 'manual', manual: 'true' }), wa({ estado: 'manual', salio: ENV }), { canal: 'correo', estado: 'enviado', creado: ENV }]) { const x = v({ envios: [e] }).leyo; assert.equal(x.v, 'no_se', JSON.stringify(e)); assert.match(x.t, /^No se sabe: /); }
  assert.match(v({ envios: [wa({ entrega: 'delivered' })] }).leyo.t, /le llegó, pero WhatsApp no avisa/);
  assert.match(v({ envios: [wa({ estado: 'sin_whatsapp' }), { canal: 'correo', estado: 'enviado' }] }).leyo.t, /no fue por WhatsApp/);
  assert.equal(v({ envios: [wa({ no_llego: 'true' })] }).leyo.t, 'No: WhatsApp no pudo entregarlo');
  assert.equal(v({ clics: [ver(1)] }).leyo.t, 'Sí, porque abrió su liga'); assert.equal(v({ mensajes: [{ texto: 'Hola', creado: H(2) }] }).leyo.t, 'Sí, porque contestó');
  // A mano y sin rastro en el WhatsApp de Intiviso: se dice. A la de TimeWins no se le ve su número, así que no se le dice eso.
  const m = [wa({ estado: 'manual', manual: 'true' })];
  assert.match(v({ envios: m, f: { ultimo_nuestro: null } }).leyo.t, /no aparece en el WhatsApp de Intiviso/); assert.doesNotMatch(v({ envios: m, f: { ultimo_nuestro: null, asignado_a: 'blanca.banderasrogel95@gmail.com' } }).leyo.t, /Intiviso/); assert.match(v({ envios: m }).leyo.t, /se mandó a mano/);
});
test('leyó: sin hora no se inventa; lo que falló por WhatsApp no tapa lo que salió por correo', () => {
  assert.equal(v({ envios: [wa({ leido: 'sin hora' })] }).leyo.t, 'Sí'); assert.equal(v({ envios: [wa({ entrega: 'failed' })] }).leyo.v, 'no');
  assert.match(v({ envios: [wa({ estado: 'sin_whatsapp', entrega: 'failed', no_llego: 'true' }), { canal: 'correo', estado: 'enviado' }] }).leyo.t, /^No se sabe: no fue por WhatsApp/);
  assert.match(v({ envios: [wa({ estado: 'manual', salio: ENV })], f: { ultimo_nuestro: null } }).leyo.t, /se mandó a mano/, 'si se vio salir, no se dice que falta');
});
test('liga y páginas: lo de antes de guardarlo y lo que pudo ser del equipo no se cuenta', () => {
  assert.deepEqual([v().abrio.v, v().paginas.v], ['no', 'no']);
  assert.match(v({ clics: [ver(1), ver(3)] }).abrio.t, /^Sí, 2 veces\. La última el 30 de diciembre, 12:00 p\.m\.$/);
  const s = v({ clics: [k('ver', 1), k('ver', 2), k('ver', 3)] }); assert.deepEqual([s.abrio.v, s.paginas.v], ['no_se', 'no_se']); assert.match(s.abrio.t, /se abrió 3 veces sin que conste quién, y pudo ser alguien del equipo/);
  assert.equal(v({ clics: [ver(1), pag(4, 1), pag(2, 1), pag(4, 9)] }).paginas.t, '2 de 6 (opciones 2 y 4)'); assert.equal(v({ clics: [ver(1), pag(3, 1)] }).paginas.t, '1 de 6 (opción 3)');
  assert.match(v({ clics: [ver(1)] }).paginas.t, /^Ninguna completa/);
  const viejo = (clics) => queVio({ enviado_en: '2026-12-23T15:00:00Z' }, { envios: [wa()], clics, mensajes: [] }, { orden: [1, 2, 3, 4, 5, 6], desde: D0 }).paginas, antes = { tipo: 'ver', codigo: 'bcdfghj', creado: '2026-12-24T15:00:00Z' };
  assert.deepEqual([viejo([antes]).v, viejo([]).v], ['no_se', 'no']); assert.match(viejo([antes]).t, /entró antes del 30 de diciembre/); assert.match(viejo([antes, pag(1, 1)]).t, /^Por lo menos 1 de 6 \(opción 1\)\. Antes del 30 de diciembre esto no se guardaba$/);
  // El número es el que ve el negocio en su página, aunque por dentro sea otro.
  const ord = (clics, f = {}) => queVio({ enviado_en: ENV, ...f }, { envios: [wa()], clics, mensajes: [] }, { orden: [3, 1, 5, 6], desde: D0 }); assert.equal(ord([ver(1), pag(5, 1), pag(3, 1)]).paginas.t, '2 de 4 (opciones 1 y 3)'); assert.equal(ord([ver(1), pag(5, 1), pag(2, 1)]).paginas.t, '2 de 5 (opción 3 y 1 que ya no se le enseña)');
  assert.deepEqual(ord([ver(1)], { eligio: { opcion: 5 } }).hizo, ['Eligió la opción 3']);
  // Eligió sin que conste con qué liga entró: no se contradice.
  const el = v({ clics: [k('elige', 2, { opcion: 2 })], f: { eligio: { opcion: 2 } } }); assert.deepEqual([el.abrio.v, el.paginas.v, el.leyo.v], ['si', 'no_se', 'si']);
  assert.equal(v({ clics: [k('ver', -5, { codigo: 'bcdfghj' })] }).abrio.v, 'no', 'antes del mensaje no cuenta');
});
test('publicaciones: cuántas, y cuándo no se sabe quién fue', () => {
  const p = (m, clics = [ver(1)], f = {}) => v({ f: { mes_pub: m, ...f }, clics }).publicaciones;
  assert.equal(p(mes({ abierto_en: H(1), dias_vistos: 12 })).t, '12 de 30'); assert.equal(p(mes()).t, 'Ninguna de sus 30'); assert.match(p(mes({ abierto_en: H(1) })).t, /no abrió ninguna de las 30/);
  assert.match(p(null).t, /Todavía no tiene/); assert.match(p(mes({ revisado_en: null })).t, /Todavía no tiene/, 'sin revisar el negocio no las ve');
  assert.equal(p(mes({ abierto_en: H(-20), dias_vistos: 9 })).v, 'no_se', 'abiertas antes del mensaje'); assert.equal(p(mes({ abierto_en: H(1), dias_vistos: 9 }), []).v, 'no_se', 'sin haber entrado por su liga');
  assert.equal(p(mes({ abierto_en: H(1), dias_vistos: 9, enviado_en: H(0) }), []).v, 'si', 'se le mandaron en un mensaje aparte'); assert.equal(p(mes({ abierto_en: H(1), dias_vistos: 9, enviado_en: H(0) }), [], { recorrido: { pedido_en: ENV } }).v, 'no_se', 'van en la misma liga');
});
test('respuesta: quién dijo que no, y lo que se toque después sale con su nombre', () => {
  for (const t of ['BAJA', 'baja.', 'No me interesa', 'no nos interesa, gracias', 'No gracias', 'Ya no me escriban', 'No estamos interesados', 'Quiero darme de baja', 'Hola, buenas tardes. No me interesa, muchas gracias', 'No quiero más mensajes por favor']) assert.equal(dijoNo(t), 'baja', t);
  for (const t of ['Hola', '¿Cuánto cuesta?', 'No la puedo abrir', 'Dame de baja el precio', 'No sé', 'No se ve la liga', 'Gracias', 'Ahorita no puedo', 'No me interesan las redes, solo la página', 'No me manden correo, mejor por aquí. Sí quiero la página', 'No me escriban a este número, escriban al otro', 'No me interesa la primera, la segunda sí', '', null]) assert.notEqual(dijoNo(t), 'baja', String(t));
  const t0 = Date.now(); for (const s of [`${'ok '.repeat(60)}bueno`, `${'ok '.repeat(2000)}bueno`, `${'no '.repeat(66)}x`, `${'buenas gracias '.repeat(13)}x`, `${'muchas gracias '.repeat(12)}muchas`]) { dijoNo(s); v({ mensajes: [{ texto: 'Hola', creado: H(1) }, { texto: s, creado: H(2) }] }); } assert.ok(Date.now() - t0 < 300, 'ningún mensaje puede trabar el sitio');
  const m = (...ts) => v({ mensajes: ts.map((texto, i) => ({ texto, creado: H(i + 1) })) }).dijo;
  assert.deepEqual([m('No me interesa', 'ok').no, m('Me gusta').no, m().v], [true, undefined, 'no']); const d = m('No me interesa', 'Perdón, sí me interesa, ¿cuánto cuesta?'); assert.equal(d.no, undefined); assert.match(d.t, /«Perdón, sí me interesa, ¿cuánto cuesta\?». Antes había dicho que no: «No me interesa»$/);
  assert.match(m('Mira https://malo.example/x ya').t, /«Mira \(liga\) ya»$/); assert.match(m('a'.repeat(400)).t, /a…»$/);
  assert.equal(m('Hola, ¿qué es esto?', 'No').no, undefined, 'a media plática un "no" contesta otra cosa'); assert.equal(m('No').no, true);
  assert.equal(dijoNo('Ok, no me interesa'), 'duda'); assert.match(m('Ok, no me interesa').t, /^Quizá no quiere que le escribamos\. Contestó el /); assert.equal(m('Ok, no me interesa').no, undefined);
  assert.match(v({ f: { baja: true } }).dijo.t, /Pidió que no le escribamos más/); assert.equal(v({ clics: [k('respondio_manual', 3)] }).dijo.v, 'si');
  // Lo que se contesta por correo o al número de Blanca no se ve: no se dice que no contestó. Y tocar el botón no es contestar.
  for (const x of [{ f: { asignado_a: 'blanca.banderasrogel95@gmail.com' } }, { envios: [{ canal: 'correo', estado: 'enviado', creado: ENV }] }]) assert.equal(v(x).dijo.v, 'no_se'); const toco = v({ clics: [ver(1), k('whatsapp', 2)] }); assert.equal(toco.dijo.v, 'no'); assert.ok(toco.hizo.includes('Tocó el botón de WhatsApp de su página'));
  assert.deepEqual(v({ clics: [ver(1), k('aprobado', 2), k('editor', 3, { opcion: 1 })] }).hizo, [], 'lo del equipo no sale como suyo');
  assert.equal(R({ clics: [ver(1), k('algo_nuevo', 2)] })['Qué tocó'], 'En su liga tocó "algo nuevo".'); assert.equal(R({ clics: [ver(1), k('no_gusta', 2, { opcion: 3 })], f: { recorrido: { primero: 'publicaciones' }, eligio: { opcion: 2 } } })['Qué tocó'], 'Quiso ver primero sus publicaciones. Eligió la opción 2. No le gustó la opción 3.');
  assert.deepEqual(renglones(v()).map((x) => x[0]), ['Leyó el mensaje', 'Abrió la liga', 'Respuesta'], 'quien no hizo nada va corto');
});
test('las tarjetas del WhatsApp: la publicación que abre cuenta, y "no me interesa publicar en redes" se anota y no es baja', () => {
  const t = (dia, h) => k('ver_publicacion', h, { opcion: dia, codigo: 'bcdfghj' }), x = v({ f: { mes_pub: mes({ dias_vistos: 2 }) }, clics: [ver(1), t(3, 1), t(8, 2), t(3, 5)] }); assert.equal(x.publicaciones.t, '2 de 30'); assert.equal(+x.ultimo, Date.parse(H(5))); assert.deepEqual(x.hizo, []);
  const suelta = v({ f: { mes_pub: mes({ dias_vistos: 1 }) }, clics: [k('ver_publicacion', 1, { opcion: 3 })] }); assert.deepEqual([suelta.publicaciones.v, suelta.ultimo], ['no_se', null], 'sin el código de su mensaje pudo ser cualquiera');
  assert.match(v({ f: { mes_pub: mes({ abierto_en: H(-9), dias_vistos: 12 }) }, clics: [ver(1), t(3, 1), t(3, 9)] }).publicaciones.t, /^Por lo menos 1 de 30\. Otras se habían abierto antes/, 'lo que se abrió antes del mensaje no se le cuenta'); assert.equal(v({ f: { mes_pub: mes({ dias_vistos: 0 }) }, clics: [ver(1), t(3, 1), t(4, 1)] }).publicaciones.t, '2 de 30');
  const s = v({ f: { mes_pub: mes(), recorrido: { sin_redes_en: H(2), primero: 'pagina', primero_en: H(2) } }, clics: [ver(1), k('sin_redes', 2)] }); assert.deepEqual(s.hizo, ['Dijo que no le interesa publicar en redes sociales. No es una baja']); assert.deepEqual([s.sinRedes, s.dijo.no, s.dijo.v], [true, undefined, 'no']);
  assert.match(v({ f: { recorrido: { sin_redes_en: null, primero: 'publicaciones' } }, clics: [ver(1), k('sin_redes', 2)] }).hizo[0], /después pidió ver sus publicaciones/);
  assert.match(textos([{ folio: 'a', nombre: 'Café Uno', en: new Date(ENV), v: s, nuevo: true, llamar: false }], {})[0], /\nDijeron que no: 0\nNo les interesa publicar en redes: 1 \(Café Uno\)\nPor llamar: 0/);
});
test('novedad: cuenta lo del negocio, no lo del equipo', () => {
  assert.equal(v().ultimo, null); assert.equal(v({ clics: [k('seguimiento_manual', 5), k('ver', 6), k('aprobado', 7)] }).ultimo, null); assert.equal(+v({ clics: [ver(1), pag(2, 7)] }).ultimo, Date.parse(H(7)));
  assert.equal(+v({ f: { mes_pub: mes({ abierto_en: H(1), dias_vistos: 2, visto_en: H(9) }) }, clics: [ver(1)] }).ultimo, Date.parse(H(9)));
});
test('el texto: cuentas arriba, sin ligas, y partido sin cortar un negocio', () => {
  const x = (i, o = {}) => ({ folio: `f${i}`, nombre: `Café ${i}`, en: new Date(ENV), v: v(o.d), nuevo: Boolean(o.nuevo), llamar: Boolean(o.llamar) }), ahora = new Date('2026-12-31T13:00:00Z');
  const [t, ...mas] = textos([x(1, { nuevo: true, d: { clics: [ver(1), pag(2, 1)], mensajes: [{ texto: 'BAJA', creado: H(2) }] } }), x(2, { llamar: true }), x(3, { d: { clics: [k('ver', 1)] } })], { ahora });
  assert.equal(mas.length, 0); assert.match(t, /^Reporte de la mañana\nJueves 31 de diciembre\n\n3 negocios con el mensaje enviado\nLo leyeron: 1, y de 2 no se sabe\nAbrieron la liga: 1, y de 1 no se sabe\nAbrieron alguna página: 1, y de 1 no se sabe\nVieron publicaciones: 0\nContestaron: 1\nDijeron que no: 1 \(Café 1\)\nPor llamar: 1\n/);
  assert.match(t, /Con novedad desde el reporte anterior \(1\)\n\nCafé 1 \(mensaje del 30 de diciembre\)/); assert.match(t, /Sin novedad \(2\)\n\nCafé 2 \(mensaje del 30 de diciembre, por llamar\)/); assert.doesNotMatch(t, /https?:|—|–/);
  assert.match(textos([x(1, { nuevo: true }), x(2)], { ahora, primero: true })[0], /Ya hicieron algo \(1\)[^]*Todavía no hacen nada \(1\)/);
  assert.match(textos([], { ahora })[0], /no se le mandó el mensaje a ningún negocio/);
  const muchos = textos(Array.from({ length: 60 }, (_, i) => x(i, { nuevo: true })), { ahora }); assert.ok(muchos.length > 1); for (const m of muchos) assert.ok(m.length <= 3900); for (let i = 0; i < 60; i++) assert.equal(muchos.filter((m) => m.includes(`Café ${i} (`)).length, 1); assert.ok(muchos.every((m) => /Respuesta: No ha contestado\.$/.test(m)));
  const mil = textos(Array.from({ length: 300 }, (_, i) => x(i, i < 3 ? { d: { clics: [ver(1)] } } : {})), { ahora }), todo = mil.join('\n'); assert.ok(mil.length <= 4, `${mil.length} mensajes`); assert.match(todo, /ni contestado \(297\):\n/); for (let i = 0; i < 300; i++) assert.match(todo, new RegExp(`Café ${i}\\b`));
  const mixto = textos(Array.from({ length: 30 }, (_, i) => x(i, i < 2 ? { d: { envios: [wa(i ? { entrega: 'read' } : { entrega: 'failed' })] } } : {})), { ahora })[0]; assert.match(mixto, /ni contestado \(28\)/, 'a quien consta que lo leyó, o que no le llegó, no se le mete en esa lista'); assert.match(mixto, /WhatsApp no pudo entregarlo/);
  assert.equal(HORARIO, '0 7-11 * * *');
  assert.deepEqual(['12:59', '13:00', '17:59', '18:00'].map((h) => tocaAlArrancar(new Date(`2026-12-31T${h}:00Z`))), [false, true, true, false]);
});
