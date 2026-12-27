// Carrusel de portadas (24-dic-2026): plantillas, envío, candados, portada y cuentas. Sin red. De punta a punta: carrusel_pg.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/prospectos/carrusel.js';
import { resumen, paginaMedicion } from '../src/prospectos/carrusel_medicion.js';

const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: String.fromCharCode(65 + i), nombre: `P${i + 1}` }));
const AYER = '2026-12-23T10:00:00Z', HOY = '2026-12-24T10:00:00Z';
const negocio = (x = {}) => ({ id: 1, folio: 'ab12cd', nombre: 'Café Luna', opciones: ops(6), propuestas_aprobadas_en: HOY, ...x });
const mes = (x = {}) => ({ estado: 'listo', listas: 30, total: 30, revisado_en: HOY, ...x });

test('una plantilla por cantidad de portadas (4, 5 y 6), dentro de los límites de Meta', () => {
  assert.deepEqual(C.TAMANOS, [4, 5, 6]);
  for (const k of C.TAMANOS) {
    const d = C.defPortadas(k, 'https://r.test/x.png', { dominio: 'timewins.site' }), [cuerpo, car] = d.componentes;
    assert.equal(d.nombre, `propuesta_portadas_${k}`); assert.equal(d.categoria, 'MARKETING');
    assert.equal(car.cards.length, k);
    assert.ok(cuerpo.text.length <= 1024);
    for (const t of [cuerpo.text, car.cards[0].components[1].text]) { assert.doesNotMatch(t, /^\{\{/); assert.doesNotMatch(t, /\}\}[.!?\s]*$/, 'Meta rechaza lo que termina en un dato'); }
    for (const t of car.cards) {
      assert.deepEqual(t.components.map((c) => c.type), ['HEADER', 'BODY', 'BUTTONS'], 'todas las tarjetas iguales');
      const [b, ...mas] = t.components[2].buttons; assert.equal(mas.length, 0); assert.ok(b.text.length <= 20);
      assert.equal(b.url, 'https://timewins.site/p/{{1}}');
    }
  }
  assert.match(C.cuerpo('Café Luna'), /^Hola, equipo de Café Luna\. Soy Yesica, de Intiviso\. .*respondan BAJA\.$/);
});

test('el envío lleva la plantilla de su cantidad, el nombre del negocio en cada tarjeta y la liga de cada página', () => {
  const tarjetas = [3, 1, 2, 6, 5].map((i, k) => ({ numero: k + 1, ruta: `ab12cd/bcd2345/${i}`, imagen: `https://r.test/${i}.png` }));
  const c = C.cuerpoPortadas('529991234567', { negocio: 'Café\n Luna', tarjetas }), [cuerpo, car] = c.template.components;
  assert.equal(c.to, '+529991234567'); assert.equal(c.template.name, 'propuesta_portadas_5');
  assert.deepEqual(cuerpo.parameters.map((p) => p.text), ['Café Luna'], 'sin saltos de línea');
  assert.deepEqual(car.cards.map((t) => t.components[2].parameters[0].text), tarjetas.map((t) => t.ruta));
  assert.deepEqual(car.cards[1].components[1].parameters.map((p) => p.text), ['2', 'Café Luna']);
  assert.equal(car.cards[0].components[0].parameters[0].image.link, 'https://r.test/3.png');
  const largo = C.cuerpoPortadas('529991234567', { negocio: 'x'.repeat(300), tarjetas }).template.components[1].cards[0].components[1].parameters[1].text;
  assert.ok(C.cuerpoTarjeta(6, largo).length <= 160, 'el texto de la tarjeta cabe en 160');
});

test('van las que están a la vista, en el orden del negocio, y nunca más de 6', () => {
  const n = negocio({ opciones: ops(9), ocultas: [2], puntajes: { 9: 10, 4: 8 } });
  assert.deepEqual(C.portadasDe(n).map((o) => o.i), [9, 4, 1, 3, 5, 6]);
});

test('CANDADO: solo pasa con las páginas Y las 30 publicaciones aprobadas por la operadora', () => {
  assert.equal(C.candado(negocio(), mes()), null);
  const no = (n, m, motivo) => assert.match(String(C.candado(negocio(n), m)), motivo);
  no({ propuestas_aprobadas_en: null }, mes(), /falta aprobar sus páginas/);
  no({ propuestas_aprobadas_en: AYER, regenerado_en: HOY }, mes(), /falta aprobar sus páginas/); // se rehicieron después
  no({}, null, /0 de 30/);
  no({}, mes({ listas: 29 }), /29 de 30/);
  no({}, mes({ estado: 'videos' }), /de 30/);
  no({}, mes({ revisado_en: null }), /falta aprobar sus 30 publicaciones/);
  no({}, mes({ revisado_en: null, enviado_en: HOY }), /falta aprobar/); // haberlas enviado no cuenta como aprobarlas
  no({ prueba: true }, mes({ revisado_en: null }), /falta aprobar/);
  no({ ocultas: [1, 2, 3] }, mes(), /tiene 3 páginas/);
  no({ baja: true }, mes(), /no recibir/);
  no({ asignado_a: 'blanca.banderasrogel95@gmail.com' }, mes(), /TimeWins/);
});

test('las tres plantillas van a revisión de Meta (Sebastián dijo que sí el 23-dic); con crear: false solo se pregunta cómo van', async () => {
  assert.equal(C.PLANTILLAS_A_META, true);
  process.env.YCLOUD_API_KEY = 'k';
  const pedidos = [];
  const fetchFn = async (u, o = {}) => { pedidos.push([o.method || 'GET', String(u)]); const tel = /phoneNumbers/.test(u); return { ok: tel, status: tel ? 200 : 404, json: async () => (tel ? { items: [{ phoneNumber: '+525535753914', wabaId: 'w1' }] } : {}) }; };
  const r = await C.configurarPortadas({ fetchFn, crear: false });
  assert.deepEqual(Object.keys(r), ['propuesta_portadas_4', 'propuesta_portadas_5', 'propuesta_portadas_6']);
  assert.ok(pedidos.length >= 4 && pedidos.every(([m]) => m === 'GET'), JSON.stringify(pedidos));
  await C.configurarPortadas({ fetchFn, imagen: 'https://r.test/x.png' });
  assert.equal(pedidos.filter(([m, u]) => m === 'POST' && /whatsapp\/templates$/.test(u)).length, 3, 'con el sí, las tres');
  delete process.env.YCLOUD_API_KEY;
});

test('la portada lleva el nombre del negocio, sin su eslogan ni código suelto', () => {
  assert.equal(C.nombreCorto('Vida Mía Restaurante | Desayuno & Brunch Mérida'), 'Vida Mía Restaurante');
  assert.equal(C.nombreCorto('Carnitas - Oasis Mexicano'), 'Carnitas - Oasis Mexicano');
  const h = C.paginaPortada(negocio({ nombre: 'Tacos <b>"El Güero"</b>' }), 3, '', 'a>b{color:red}</style>');
  assert.match(h, /src="\/p\/ab12cd\/3\?vista=1"/);
  assert.ok(h.includes('Tacos &lt;b&gt;&quot;El Güero&quot;&lt;/b&gt;') && !h.includes('red}</style>'));
});

test('"BAJA" sola o con cortesía; dentro de otra frase no', () => {
  for (const t of ['BAJA', 'baja.', ' Baja ', 'Baja, por favor', 'por favor baja']) assert.ok(C.pideBaja(t), t);
  for (const t of ['', 'la planta baja', 'bájame el precio', 'baja california', 'me interesa']) assert.ok(!C.pideBaja(t), t);
});

test('las cuentas de la prueba: la baja no es respuesta y lo que Meta frenó va aparte', () => {
  const f = [
    { nombre: 'A', envio: 'enviado', medida: 'read', abrio: HOY, eligio: HOY, respuestas: ['Me gustó la 2'], tarjetas: 6 },
    { nombre: 'B', envio: 'enviado', medida: 'delivered', respuestas: ['BAJA'], baja: true, tarjetas: 4 },
    { nombre: 'C', envio: 'enviado', medida: 'failed', codigo: '131049', tarjetas: 5 },
    { nombre: 'D', envio: 'sin_whatsapp', medida: null, codigo: null, tarjetas: 6 },
    { nombre: 'E', envio: 'enviado', medida: null, tarjetas: 6 },
    { nombre: 'F', envio: 'error', medida: null, tarjetas: 6 },
  ];
  assert.deepEqual(resumen(f), { enviados: 5, entregados: 2, leidos: 1, abrieron: 1, respondieron: 1, eligieron: 1, bajas: 1, sin_whatsapp: 1, frenados_por_meta: 1, otros_fallos: 1 });
  const h = paginaMedicion(f, { numero: 'GREEN', plantillas: { propuesta_portadas_6: 'YELLOW' } }, 20);
  assert.match(h, /5 de 20 negocios/); assert.match(h, /Número: Verde/); assert.match(h, /Plantilla de 6 portadas: Amarilla/);
  assert.match(paginaMedicion([], null, 20), /Todavía no se le ha mandado a ningún negocio/);
});

test('/arranque/tandas ya no manda el carrusel: solo sale de uno en uno', async () => {
  const A = await import('../src/prospectos/arranque.js');
  const h = A.paginaArranque({ lista: [{ folio: 'F1', nombre: 'Negocio 1', celular: '9991234567', resenas: 10, puntaje: 5 }], emb: { total: {}, a_mano: {}, hoy: {}, filas: [] }, quien: 'Yesica', general: false, tandas: {}, plantilla: '', aviso: 'Un aviso' });
  assert.match(h, /Abrir WhatsApp y marcar enviado/); assert.match(h, /Un aviso/); assert.doesNotMatch(h, /arranque\/carrusel/);
});
