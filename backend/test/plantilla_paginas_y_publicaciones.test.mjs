// Primer mensaje con páginas y publicaciones (Sebastián, 23-dic-2026). Nada de aquí sale a internet: YCloud es de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.YCLOUD_API_KEY = 'prueba';
const Y = await import('../src/prospectos/ycloud_config.js');
const { textoWhatsApp, tieneSus30, presenta, conMes } = await import('../src/prospectos/operadora.js');
const { cuerpoPlantilla, plantillaDe } = await import('../src/prospectos/whatsapp.js');
const { ponerCodigo } = await import('../src/prospectos/ligas.js');

const LIGA = 'https://timewins.site/p/w9dja9';
const APROBADO = `Hola, equipo de Café Montejo. Soy Yesica, de Intiviso. Les hicimos propuestas de página web y 30 publicaciones con video para su Facebook e Instagram, con su propio contenido. Díganos si les gustan las páginas y qué les parecen las publicaciones. Pueden verlas aquí: ${LIGA}. Al elegir una página, ven enseguida sus 30 publicaciones.`;
const mes = { estado: 'listo', listas: 30, revisado_en: '2026-12-23T20:00:00Z' };
const n = { id: 1, folio: 'w9dja9', nombre: 'Café Montejo', operadora: 'intiviso.lab@gmail.com', recorrido: { pedido_en: '2026-12-23T20:00:00Z' }, mes_pub: mes };
const deBlanca = { ...n, asignado_a: 'blanca.banderasrogel95@gmail.com' };
const vars = { negocio: n.nombre, operadora: 'Yesica', liga: LIGA };

const llamadas = [];
let enMeta = null; // estado de la plantilla en Meta; null = no existe
const fetchFn = async (url, o) => {
  const ruta = url.replace(/^https:\/\/api\.ycloud\.com\/v2/, '');
  llamadas.push({ metodo: o.method, ruta, cuerpo: o.body ? JSON.parse(o.body) : null });
  if (ruta.startsWith('/whatsapp/phoneNumbers')) return new Response(JSON.stringify({ items: [{ phoneNumber: '+525535753914', wabaId: 'waba1' }] }));
  if (o.method === 'GET') return enMeta ? new Response(JSON.stringify({ status: enMeta })) : new Response('{}', { status: 404 });
  enMeta = 'PENDING';
  return new Response(JSON.stringify({ status: enMeta }));
};

test('se manda a Meta una sola vez, con el texto aprobado, sin tocar pie ni botones', async () => {
  assert.equal((await Y.configurarPlantillaExtra(Y.PLANTILLA_PUBS, { fetchFn })).creada, true);
  assert.equal((await Y.configurarPlantillaExtra(Y.PLANTILLA_PUBS, { fetchFn })).ya, true);
  const post = llamadas.filter((x) => x.metodo === 'POST');
  assert.equal(post.length, 1);
  assert.equal(post[0].ruta, '/whatsapp/templates');
  const [cuerpo, pie, botones] = post[0].cuerpo.components;
  assert.equal(cuerpo.text.replace('{{1}}', 'Café Montejo').replace('{{2}}', LIGA), APROBADO);
  assert.equal(cuerpo.example.body_text[0].length, 2);
  assert.equal(pie.text, 'Si no le interesa, responda BAJA.');
  assert.deepEqual(botones.buttons.map((b) => b.text), ['Me interesa', 'No, gracias']);
  assert.ok(!llamadas.some((x) => /messages/.test(x.ruta)));
});

// Meta la rechazó el 23-dic-2026 a las 21:43 UTC ("Variables can't be at the start or end of the template"): el punto final no cuenta.
test('ninguna plantilla empieza ni termina con una variable', () => {
  for (const p of [Y.PLANTILLA_PUBS, Y.PLANTILLA_NUEVA]) {
    const t = p.componentes.find((c) => c.type === 'BODY').text.replace(/[^\p{L}\p{N}{}]+$/u, '');
    assert.doesNotMatch(t, /^\{\{\d+\}\}|\{\{\d+\}\}$/, p.nombre);
  }
});

test('mientras Meta no conteste, sigue el texto de antes a mano y por la fila', () => {
  assert.match(textoWhatsApp(n), /Vimos que no tienen página web/);
  assert.notEqual(plantillaDe(APROBADO), Y.PLANTILLA_PUBS_NOMBRE);
});

test('cuando Meta contesta queda una línea en el registro', async (t) => {
  const dicho = []; t.mock.method(console, 'log', (x) => dicho.push(x));
  enMeta = 'APPROVED';
  await Y.refrescarPlantillaExtra(Y.PLANTILLA_PUBS_NOMBRE, { fetchFn, forzar: true });
  assert.ok(Y.plantillaExtraAprobada(Y.PLANTILLA_PUBS_NOMBRE));
  assert.deepEqual(dicho, ['[ycloud] plantilla propuesta_paginas_y_publicaciones: PENDING → APPROVED']);
});

test('aprobada: el texto exacto, y el mismo que manda la plantilla', () => {
  assert.equal(textoWhatsApp(n), APROBADO);
  const conCodigo = ponerCodigo(APROBADO, n.folio, 'bcd2345');
  assert.ok(conCodigo.endsWith('/p/w9dja9/bcd2345. Al elegir una página, ven enseguida sus 30 publicaciones.'));
  const c = cuerpoPlantilla('5299999999', vars, conCodigo);
  assert.equal(c.template.name, Y.PLANTILLA_PUBS_NOMBRE);
  assert.deepEqual(c.template.components[0].parameters.map((x) => x.text), ['Café Montejo', LIGA]);
});

test('quien no va a ver sus 30 en la liga recibe el texto de antes', () => {
  const sin = [{ mes_pub: null }, { mes_pub: undefined }, { mes_pub: { ...mes, listas: 29 } }, { mes_pub: { ...mes, estado: 'videos' } }, { mes_pub: { ...mes, revisado_en: null } }, { recorrido: null }];
  for (const x of sin) { assert.equal(tieneSus30({ ...n, ...x }), false, JSON.stringify(x)); assert.doesNotMatch(textoWhatsApp({ ...n, ...x }), /30 publicaciones/); }
  // Un mensaje viejo que ya estaba en la fila sale con la plantilla de antes.
  assert.notEqual(cuerpoPlantilla('5299999999', vars, textoWhatsApp({ ...n, recorrido: null })).template.name, Y.PLANTILLA_PUBS_NOMBRE);
});

test('los negocios de Blanca nunca dicen Yesica ni Intiviso', () => {
  const t = textoWhatsApp(deBlanca);
  assert.equal(t, APROBADO.replace('Soy Yesica, de Intiviso.', 'Soy Blanca, de TimeWins.'));
  assert.doesNotMatch(textoWhatsApp(deBlanca, '', LIGA, { porPlantilla: true }), /Yesica|Intiviso|30 publicaciones/);
  assert.notEqual(plantillaDe(t), Y.PLANTILLA_PUBS_NOMBRE);
  assert.equal(presenta(n), 'Soy Yesica, de Intiviso.');
});

test('sin recorrido no se consulta su mes', async () => {
  const x = { ...n, recorrido: null, mes_pub: undefined };
  assert.equal(await conMes(x), x);
  assert.equal(await conMes(n), n);
});
