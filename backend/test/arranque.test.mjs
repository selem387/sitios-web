// Arranque de ventas de páginas (12-dic-2026): quiénes primero, mensaje a mano, robots, etapas del embudo y GHL.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const A = await import('../src/prospectos/arranque.js');
const G = await import('../src/prospectos/ghl_embudo.js');
const { entrante } = await import('../src/prospectos/whatsapp.js');

const base = { id: 1, folio: 'abc123', nombre: 'Tacos Don Pepe', giro: 'restaurante', opciones: [{}, {}, {}, {}], redes: {} };

test('puntaje: aprobada, celular de redes, buena calificación y reseñas van primero', () => {
  const bueno = A.puntaje({ ...base, revision_auto: 'aprobada', celular: '999 123 4567', rating: 4.7, resenas: 800, redes: { instagram: { usuario: 'x' } } });
  const flojo = A.puntaje({ ...base, telefono: '9991234567', rating: 3.9, resenas: 12 });
  assert.ok(bueno > flojo + 5, `${bueno} vs ${flojo}`);
});

test('celular: prefiere el de redes y normaliza a 52 + 10 dígitos', () => {
  assert.equal(A.celular({ celular: '+52 1 999 123 4567', telefono: '999 000 0000' }), '529991234567');
  assert.equal(A.celular({ telefono: '(999) 000-0000' }), '529990000000');
  assert.equal(A.celular({ telefono: '123' }), null);
});

test('mensaje a mano: liga, precio de hoy y de después, y el plazo correcto', () => {
  const tarde = new Date('2026-12-12T23:00:00Z'); // 5 pm en Mérida
  const t = A.mensajeManual({ ...base, rating: 4.6, resenas: 320 }, { quien: 'Jessica', ahora: tarde });
  assert.match(t, /Soy Jessica, de Intiviso/);
  assert.match(t, /\/p\/abc123/);
  assert.match(t, /\$1,290/);
  assert.match(t, /\$2,190/);
  assert.match(t, /hoy a las 11 de la noche/);
  assert.match(t, /4\.6 ⭐ con 320 reseñas/);
  const noche = new Date('2026-12-13T03:00:00Z'); // 9 pm en Mérida: el plazo pasa a mañana
  assert.match(A.mensajeManual(base, { ahora: noche }), /mañana a las 11 de la noche/);
  assert.match(A.waMe('529991234567', 'hola y adiós'), /^https:\/\/wa\.me\/529991234567\?text=hola%20y%20adi%C3%B3s$/);
});

test('robots de vista previa no cuentan como "abrió"', () => {
  assert.ok(A.esRobot('WhatsApp/2.23.20.0 A'));
  assert.ok(A.esRobot('facebookexternalhit/1.1'));
  assert.ok(A.esRobot('TelegramBot (like TwitterBot)'));
  assert.ok(A.esRobot('curl/8.0'));
  assert.ok(A.esRobot(''));
  assert.ok(!A.esRobot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'));
});

test('etapas del embudo', () => {
  assert.equal(A.etapaDe({}), 'enviada');
  assert.equal(A.etapaDe({ abrio: new Date() }), 'abrio');
  assert.equal(A.etapaDe({ abrio: new Date(), respondio: new Date() }), 'respondio');
  assert.equal(A.etapaDe({ eligio: new Date() }), 'respondio');
  assert.equal(A.etapaDe({ pago_estado: 'pagado' }), 'pago');
});

test('GHL: etapas del pipeline por nombre', () => {
  assert.equal(G.etapaPorNombre('Propuesta enviada'), 'enviada');
  assert.equal(G.etapaPorNombre('Abrió la propuesta'), 'abrio');
  assert.equal(G.etapaPorNombre('Respondió'), 'respondio');
  assert.equal(G.etapaPorNombre('Pagó'), 'pago');
  assert.equal(G.etapaPorNombre('Ganado'), 'pago');
});

// El primer mensaje mandado a mano desde WhatsApp Business no apaga a Ari; uno posterior sí.
function db(hayPrimero) {
  const r = { guardados: [], cambios: [] };
  const negocio = { id: 7, nombre: 'Tacos Don Pepe', folio: 'abc123', wa_humano: false };
  return { r, negocio, db: {
    buscar: async () => negocio, guardar: async (id, de, texto) => { r.guardados.push({ de, texto }); return true; }, esPropio: async () => false,
    actualizar: async (id, c) => r.cambios.push(c), platica: async () => '', hayPrimero: async () => hayPrimero,
  } };
}
const eco = (body) => ({ type: 'whatsapp.smb.message.echoes', whatsappMessage: { id: 'y', wamid: 'w1', from: '+525535753914', to: '+529991234567', type: 'text', text: { body } } });

test('eco del primer mensaje a mano: se guarda como primer mensaje y Ari sigue', async () => {
  const s = db(false);
  const r = await entrante(eco('Hola… https://timewins.site/p/abc123 …'), { db: s.db, atender: async () => ({}), avisar: async () => {}, segundoPlano: () => {} });
  assert.equal(r.primero, true);
  assert.equal(s.r.guardados[0].de, 'plantilla');
  assert.equal(s.r.cambios.length, 0);
});

test('mensaje posterior del equipo: es toma de control', async () => {
  const s = db(true);
  await entrante(eco('Te paso la liga otra vez https://timewins.site/p/abc123'), { db: s.db, atender: async () => ({}), avisar: async () => {}, segundoPlano: () => {} });
  assert.equal(s.r.guardados[0].de, 'operadora');
  assert.equal(s.r.cambios[0].wa_humano, true);
});

test('página de arranque se arma', () => {
  const html = A.paginaArranque({ lista: [{ ...base, celular: '9991234567', rating: 4.5, resenas: 100, puntaje: 9 }],
    emb: { total: { enviadas: 0, abrieron: 0, respondieron: 0, eligieron: 0, liga_de_pago: 0, pagaron: 0 }, a_mano: { enviadas: 0, abrieron: 0, respondieron: 0, pagaron: 0 }, hoy: { enviadas: 0 }, filas: [] },
    quien: 'Jessica', general: true, tandas: A.TANDAS_DEF, plantilla: 'PENDING' });
  assert.match(html, /\/arranque\/enviar\/abc123\?firma=Jessica/);
  assert.match(html, /Encender tandas/);
});

test('GHL: crea el pipeline con sus 4 etapas en orden (Version v3)', async () => {
  const { crearPipeline } = await import('../src/prospectos/ghl_embudo.js');
  const llamadas = [];
  const ok = await crearPipeline({ llamar: async (m, r, b, v) => { llamadas.push({ m, r, b, v }); return { pipeline: { id: 'p1' } }; } });
  assert.equal(ok, true);
  assert.equal(llamadas[0].m, 'POST');
  assert.equal(llamadas[0].r, '/opportunities/pipelines');
  assert.equal(llamadas[0].v, 'v3');
  assert.equal(llamadas[0].b.name, 'Venta de páginas web');
  assert.deepEqual(llamadas[0].b.stages.map((s) => [s.name, s.position]), [['Propuesta enviada', 1], ['Abrió la propuesta', 2], ['Respondió', 3], ['Pagó', 4]]);
  // Solo una vez por proceso.
  assert.equal(await crearPipeline({ llamar: async () => { throw new Error('no debía llamarse'); } }), false);
});


test('arranque: número de Intiviso, primera tanda de 10 y solo revisión vigente aprobada', async () => {
  const A = await import('../src/prospectos/arranque.js');
  assert.equal(A.numeroIntiviso(), '+52 55 3575 3914');
  assert.match(A.SQL_REVISION_APROBADA, /veredicto = 'aprobada'/);
  assert.match(A.SQL_REVISION_APROBADA, /r\.token = n\.token/);
  const n = (i) => ({ folio: `F${i}`, nombre: `Negocio ${i}`, celular: '9991234567', resenas: 10, puntaje: 5 });
  const html = A.paginaArranque({ lista: Array.from({ length: 12 }, (_, i) => n(i)), emb: { total: {}, a_mano: {}, hoy: {}, filas: [] }, quien: 'Jessica', general: false, tandas: {}, plantilla: '' });
  assert.match(html, /Primera tanda \(10\)/);
  assert.match(html, /Siguientes \(2\)/);
  assert.match(html, /\+52 55 3575 3914/);
});

test('arranque: mínimo 4 opciones y se ocultan las que no pasaron antes de mandar la liga', async () => {
  const A = await import('../src/prospectos/arranque.js');
  assert.equal(A.MINIMO_OPCIONES, 4);
  assert.match(A.SQL_REVISION_APROBADA, /u\.buenas, 0\) >= 4/);
  const n = { id: 1, ocultas: [6], opciones: [{}, {}, {}, {}, {}, {}] };
  assert.deepEqual(await A.ocultasConRevision(n, { vigente: async () => ({ ocultar: [2, 6] }) }), [2, 6]);
  assert.equal(await A.ocultasConRevision(n, { vigente: async () => ({ ocultar: [6] }) }), null);
  assert.equal(await A.ocultasConRevision(n, { vigente: async () => null }), null);
});

test('arranque: la subconsulta de la revisión trae las columnas que usa el filtro', async () => {
  const A = await import('../src/prospectos/arranque.js');
  const interna = A.SQL_REVISION_APROBADA.match(/SELECT r\.(.+?) FROM/)[1];
  for (const col of ['veredicto', 'buenas', 'creado']) assert.ok(interna.includes(col), col);
});
