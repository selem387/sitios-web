import test from 'node:test';
import assert from 'node:assert/strict';
import { periodo, textoReporte, agrupar, lista, hora, propuestasVisibles, destinoDe, reporteDelDia, marcarRed } from '../src/prospectos/reporte_diario.js';
import { botonesRed } from '../src/prospectos/telegram_revision.js';

// Hora de Ciudad de México = UTC-6.
const mx = (s) => new Date(`${s}-06:00`);

test('el periodo va de las 7 pm del día hábil anterior a las 7 pm de hoy; el lunes empieza el viernes', () => {
  const mar = periodo(mx('2026-12-15T19:00:00'));
  assert.equal(mar.inicio.toISOString(), mx('2026-12-14T19:00:00').toISOString());
  assert.equal(mar.fin.toISOString(), mx('2026-12-15T19:00:00').toISOString());
  assert.equal(mar.lunes, false);
  const lun = periodo(mx('2026-12-14T19:00:00'));
  assert.equal(lun.inicio.toISOString(), mx('2026-12-11T19:00:00').toISOString());
  assert.equal(lun.lunes, true);
  // La prueba llega hasta el momento en que se manda.
  const p = periodo(mx('2026-12-15T20:49:00'), { hastaAhora: true });
  assert.equal(p.fin.toISOString(), mx('2026-12-15T20:49:00').toISOString());
});

test('hora en formato de 12 horas y lista con "e" antes de Instagram', () => {
  assert.equal(hora(mx('2026-12-15T19:42:00')), '7:42 pm');
  assert.equal(hora(mx('2026-12-15T09:05:00')), '9:05 am');
  assert.equal(lista(['WhatsApp', 'Instagram']), 'WhatsApp e Instagram');
  assert.equal(lista(['WhatsApp', 'correo', 'Messenger']), 'WhatsApp, correo y Messenger');
});

test('propuestas visibles: las ocultas no cuentan', () => {
  assert.equal(propuestasVisibles({ opciones: [{}, {}, {}, {}, {}, {}], ocultas: [2, 5] }), 4);
  assert.equal(propuestasVisibles({ opciones: null }), 0);
});

const HAB = { negocio_id: 1, nombre: 'Café La Habana', opciones: [{}, {}, {}, {}, {}], ocultas: [5] };
const filas = [
  { ...HAB, canal: 'whatsapp', estado: 'enviado', en: mx('2026-12-15T19:42:00') },
  { ...HAB, canal: 'instagram', estado: 'enviado', en: mx('2026-12-15T20:10:00') },
  { negocio_id: 2, nombre: 'Tacos Prueba', opciones: [{}, {}, {}, {}], ocultas: [], canal: 'whatsapp', estado: 'sin_whatsapp', en: mx('2026-12-15T21:00:00') },
  { negocio_id: 2, nombre: 'Tacos Prueba', opciones: [{}, {}, {}, {}], ocultas: [], canal: 'correo', estado: 'enviado', en: mx('2026-12-15T21:20:00') },
];

test('un renglón por negocio con hora, nombre, propuestas y canales, sin ligas', () => {
  const g = agrupar(filas);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0].canales, ['whatsapp', 'instagram']);
  const t = textoReporte(filas, { inicio: mx('2026-12-15T19:00:00'), fin: mx('2026-12-16T19:00:00') });
  assert.match(t, /Ayer 7:42 pm · Café La Habana · 4 propuestas · WhatsApp e Instagram/);
  assert.match(t, /Tacos Prueba · 4 propuestas · WhatsApp \(no le llegó\) y correo/);
  assert.match(t, /Mensajes de WhatsApp con la oferta: 1/);
  assert.match(t, /Negocios contactados: 2/);
  assert.doesNotMatch(t, /https?:\/\//);
});

test('llega aunque no se haya enviado nada', () => {
  const t = textoReporte([], { inicio: mx('2026-12-15T19:00:00'), fin: mx('2026-12-16T19:00:00') });
  assert.match(t, /Mensajes de WhatsApp con la oferta: 0/);
  assert.match(t, /No se envió ninguna propuesta/);
});

test('el lunes trae viernes en la noche, sábado, domingo y lunes por separado', () => {
  const f = [{ ...HAB, canal: 'whatsapp', estado: 'manual', en: mx('2026-12-12T11:00:00') }];
  const t = textoReporte(f, { inicio: mx('2026-12-11T19:00:00'), fin: mx('2026-12-14T19:00:00'), lunes: true });
  assert.match(t, /Viernes 11 de diciembre, después de las 7 pm\nSin envíos\./);
  assert.match(t, /Sábado 12 de diciembre\n11:00 am · Café La Habana/);
  assert.match(t, /Domingo 13 de diciembre\nSin envíos\./);
  assert.match(t, /Lunes 14 de diciembre, hasta las 7 pm\nSin envíos\./);
});

test('destinatarios por número: Sebastián, Jessica y Giancarlo', () => {
  assert.equal(destinoDe('+52 1 55 1330 4596').nombre, 'Giancarlo');
  assert.equal(destinoDe('5215544422461').nombre, 'Jessica');
  assert.equal(destinoDe('525527069296').nombre, 'Sebastián');
  assert.equal(destinoDe('5512345678'), null);
});

test('el reporte del día sale una sola vez y solo a los activos', async () => {
  const marcas = new Set();
  const enviados = [];
  const q = async (sql, p = []) => {
    if (/INSERT INTO prospeccion\.config/.test(sql)) { if (marcas.has(p[0])) return { rows: [] }; marcas.add(p[0]); return { rows: [{ clave: p[0] }] }; }
    if (/FROM prospeccion\.envios v JOIN/.test(sql)) return { rows: filas };
    if (/reporte_tg WHERE celular/.test(sql)) return { rows: p[0] === '5527069296' ? [{ chat_id: 99 }] : [{ chat_id: 77 }] };
    return { rows: [] };
  };
  const enviar = async (chat, texto) => { enviados.push({ chat, texto }); };
  const r = await reporteDelDia({ ahora: mx('2026-12-16T19:00:00'), q, enviar });
  assert.equal(r.negocios, 2);
  assert.deepEqual(enviados.map((e) => e.chat), [99]);
  const otra = await reporteDelDia({ ahora: mx('2026-12-16T19:00:30'), q, enviar });
  assert.ok(otra.ya);
  assert.equal(enviados.length, 1);
});

test('botones de la operadora para confirmar Instagram y Messenger', () => {
  assert.deepEqual(botonesRed(7, { instagram: 'x', messenger: 'y' }).map((f) => f[0].dato), ['rx:7:ig', 'rx:7:ms']);
  assert.deepEqual(botonesRed(7, { facebook: 'z' }).map((f) => f[0].dato), ['rx:7:ms']);
  assert.deepEqual(botonesRed(7, {}), []);
});

test('confirmar una red la registra una vez', async () => {
  let ya = false;
  const q = async (sql) => {
    if (/INSERT INTO prospeccion\.envios/.test(sql)) { if (ya) return { rows: [] }; ya = true; return { rows: [{ creado: new Date() }] }; }
    return { rows: [{ en: new Date() }] };
  };
  assert.equal((await marcarRed(7, 'instagram', { q })).nuevo, true);
  assert.equal((await marcarRed(7, 'instagram', { q })).nuevo, false);
  await assert.rejects(() => marcarRed(7, 'tiktok', { q }));
});
