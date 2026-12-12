// Datos para buscadores y asistentes de IA (12-dic-2026): JSON-LD, llms.txt y preguntas frecuentes solo con datos reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { horarioEstructurado, preguntasDeDatos, sinVacios, tipoPorSubtipo } from '../src/generador/datos_ia.js';
import { conPreguntas, contenidoSeo } from '../src/panel/seo.js';

const briefLleno = {
  negocio: { nombre: 'Café Ceiba', giro_texto: 'Cafetería', arquetipo: 'restaurante', subtipo: 'cafeteria_panaderia', ciudad: 'Mérida', estado: 'Yucatán' },
  marca: { tono_textos: 'tu' },
  faq: [{ pregunta: '¿Tienen opciones veganas?', respuesta: 'Sí, leche de avena y pan vegano.' }],
  contacto: {
    whatsapp: '9991234567',
    horarios: 'lunes: 8:00 a.m.–10:00 p.m.; martes: 8:00 a.m.–10:00 p.m.; miércoles: Cerrado; jueves: 8:00 a.m.–3:00 p.m., 6:00–11:00 p.m.; viernes: 8:00 a.m.–10:00 p.m.; sábado: Abierto las 24 horas; domingo: 9:00 a.m.–2:00 p.m.',
    direccion: { calle: 'Calle 60 491', colonia: 'Centro', ciudad: 'Mérida', estado: 'Yucatán', cp: '' },
  },
  modulos: { restaurante: { reservaciones: false, entregas_domicilio: true } },
  prospeccion: { maps_url: 'https://maps.google.com/?cid=1' },
};

test('horario de Google en español → openingHoursSpecification agrupado', () => {
  const h = horarioEstructurado(briefLleno.contacto.horarios);
  const de = (d) => h.filter((x) => x.dayOfWeek.includes(d)).map((x) => `${x.opens}-${x.closes}`).sort();
  assert.deepEqual(de('Monday'), ['08:00-22:00']);
  assert.deepEqual(de('Friday'), ['08:00-22:00']);
  assert.deepEqual(de('Wednesday'), []);
  assert.deepEqual(de('Thursday'), ['08:00-15:00', '18:00-23:00']);
  assert.deepEqual(de('Saturday'), ['00:00-23:59']);
  assert.deepEqual(de('Sunday'), ['09:00-14:00']);
  assert.equal(horarioEstructurado('lunes: 11:00–2:00 p.m.')[0].opens, '11:00');
  assert.equal(horarioEstructurado('lunes: 08:00–22:00')[0].closes, '22:00');
});

test('horario que no se entiende o vacío no inventa nada', () => {
  assert.equal(horarioEstructurado('de lunes a viernes en la tarde'), null);
  assert.equal(horarioEstructurado(''), null);
  assert.equal(horarioEstructurado(null), null);
  assert.equal(horarioEstructurado({ lunes: '9 a 5' }), null);
});

test('preguntas con datos: solo las que tienen respuesta real y sin repetir las del brief', () => {
  const p = preguntasDeDatos(briefLleno, briefLleno.faq).map((x) => x.pregunta);
  assert.ok(p.includes('¿Cuál es su horario?'));
  assert.ok(p.includes('¿Dónde se encuentran?'));
  assert.ok(p.includes('¿Hacen entregas a domicilio?'));
  assert.ok(!p.includes('¿Aceptan reservaciones?'));
  assert.ok(p.includes('¿Cómo los contacto?'));
  assert.deepEqual(preguntasDeDatos({ negocio: { nombre: 'X' } }), []);
  const ya = preguntasDeDatos(briefLleno, [{ pregunta: '¿A qué hora abren?' }]).map((x) => x.pregunta);
  assert.ok(!ya.includes('¿Cuál es su horario?'));
});

test('JSON-LD sin campos vacíos y con el tipo del subtipo', async () => {
  const { jsonLd } = await import('../src/generador/index.js');
  const doc = jsonLd(briefLleno, contenidoSeo(briefLleno), 'https://cafeceiba.mx/', 'restaurante');
  const n = doc['@graph'][0];
  assert.equal(n['@type'], 'CafeOrCoffeeShop');
  assert.ok(n.openingHoursSpecification.length >= 3);
  assert.equal(n.hasMap, 'https://maps.google.com/?cid=1');
  assert.equal(n.address.postalCode, undefined);
  assert.ok(!('acceptsReservations' in n));
  const faq = doc['@graph'].find((x) => x['@type'] === 'FAQPage');
  assert.ok(faq.mainEntity.length >= 4);
  assert.doesNotMatch(JSON.stringify(doc), /:""|:null|:\[\]/);
  const minimo = jsonLd({ negocio: { nombre: 'Solo nombre' } }, contenidoSeo({ negocio: { nombre: 'Solo nombre' } }), 'https://x.mx/', 'restaurante');
  assert.doesNotMatch(JSON.stringify(minimo), /:""|:null|:\[\]|FAQPage/);
});

test('llms.txt omite secciones sin datos', async () => {
  const { llmsTxt } = await import('../src/generador/index.js');
  const t = llmsTxt({ negocio: { nombre: 'Solo nombre' } }, { descripcion_meta: '' }, 'https://x.mx/');
  assert.doesNotMatch(t, /## Servicios|## Contacto|## Preguntas|## Ubicación/);
  const lleno = llmsTxt(briefLleno, contenidoSeo(briefLleno), 'https://cafeceiba.mx/');
  assert.match(lleno, /## Ubicación y horario/);
  assert.match(lleno, /- Horario: lunes/);
  assert.match(lleno, /## Preguntas frecuentes/);
});

test('sección visible de preguntas: antes del pie, una sola vez, nada si no hay datos', () => {
  const html = '<html lang="es"><head></head><body><main></main><footer class="pie-std">pie</footer></body></html>';
  const con = conPreguntas(html, briefLleno);
  assert.ok(con.indexOf('id="preguntas"') < con.indexOf('<footer class="pie-std"'));
  assert.match(con, /¿Tienen opciones veganas\?/);
  assert.equal(conPreguntas(con, briefLleno), con);
  assert.equal(conPreguntas('<body><section id="faq"></section></body>', briefLleno), '<body><section id="faq"></section></body>');
  assert.equal(conPreguntas(html, { negocio: { nombre: 'X' } }), html);
  assert.equal(conPreguntas(html, { negocio: { nombre: 'X' }, contacto: { whatsapp: '5544422461' } }), html); // una sola: no sale
});

test('utilidades', () => {
  assert.deepEqual(sinVacios({ a: '', b: [null, ''], c: { d: undefined }, e: 0, f: false }), { e: 0, f: false });
  assert.equal(tipoPorSubtipo({ negocio: { arquetipo: 'restaurante', giro_texto: 'Panadería artesanal' } }), 'Bakery');
  assert.equal(tipoPorSubtipo({ negocio: { arquetipo: 'clinica' } }), null);
});
