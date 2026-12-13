// Carrusel de WhatsApp (13-dic-2026): plantilla, cuerpos para YCloud, orden por puntaje y "Ver 3 diseños más". Sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defCarrusel, cuerpoCarrusel, cuerpoMas, cuerpoBotonMas, pideMas, siguientes, enviarCarrusel, CUERPO_CARRUSEL, BOTON_MAS } from '../src/prospectos/carrusel.js';

const ops = (k) => Array.from({ length: k }, (_, i) => ({ letra: String.fromCharCode(65 + i), nombre: `P${i + 1}` }));

test('plantilla para Meta: texto con 3 variables que no empieza ni termina en variable, 3 tarjetas iguales con imagen, liga y "Ver 3 diseños más"', () => {
  const d = defCarrusel('https://render.test/files/movil-x.png', { dominio: 'timewins.site' });
  assert.equal(d.categoria, 'MARKETING');
  const [cuerpo, car] = d.componentes;
  assert.match(cuerpo.text, /^Hola,/);
  assert.doesNotMatch(cuerpo.text.trim(), /\}\}$/);
  assert.equal(cuerpo.example.body_text[0].length, 3);
  assert.ok(cuerpo.text.length <= 1024);
  assert.equal(car.cards.length, 3);
  const b = car.cards[0].components.find((c) => c.type === 'BUTTONS').buttons;
  assert.deepEqual(b.map((x) => x.type), ['URL', 'QUICK_REPLY']);
  assert.equal(b[1].text, BOTON_MAS);
  assert.ok(BOTON_MAS.length <= 20);
  assert.equal(b[0].url, 'https://timewins.site/p/{{1}}');
});

test('el envío lleva negocio, operadora y liga, y en cada tarjeta su miniatura, su ruta y el botón de más', () => {
  const c = cuerpoCarrusel('529991234567', { negocio: 'La Trankera', operadora: 'Jessica', liga: 'https://timewins.site/p/ab12cd', folio: 'ab12cd',
    tarjetas: [5, 2, 1].map((i, k) => ({ numero: k + 1, ruta: `ab12cd/${i}`, imagen: `https://r.test/${i}.png` })) });
  assert.equal(c.type, 'template');
  assert.equal(c.to, '+529991234567');
  const [body, car] = c.template.components;
  assert.deepEqual(body.parameters.map((p) => p.text), ['La Trankera', 'Jessica', 'https://timewins.site/p/ab12cd']);
  assert.equal(car.cards[0].components[0].parameters[0].image.link, 'https://r.test/5.png');
  assert.equal(car.cards[0].components[2].parameters[0].text, 'ab12cd/5');
  assert.equal(car.cards[2].components[3].parameters[0].payload, 'mas:ab12cd');
  assert.ok(!CUERPO_CARRUSEL.includes('{{4}}'));
});

test('"Ver 3 diseños más": se reconoce por botón o texto y saca los siguientes según el puntaje', () => {
  assert.ok(pideMas({ payload: 'mas:ab12cd' }));
  assert.ok(pideMas({ texto: 'Ver 3 diseños más' }));
  assert.ok(pideMas({ texto: 'ver disenos mas' }));
  assert.ok(!pideMas({ texto: 'me gusta el 3' }));
  const n = { opciones: ops(8), puntajes: { 6: 10, 2: 9, 7: 8 }, ocultas: [8] };
  assert.deepEqual(siguientes(n, [6, 2, 7]).tanda.map((o) => o.i), [1, 3, 4]);
  assert.equal(siguientes(n, [6, 2, 7]).quedan, 1);
  assert.deepEqual(siguientes(n, [6, 2, 7, 1, 3, 4]).tanda.map((o) => o.i), [5]);
  assert.deepEqual(siguientes(n, [6, 2, 7, 1, 3, 4, 5]).tanda, []);
});

test('siguientes sin plantilla: carrusel de ligas (o una sola tarjeta) y botón aparte para pedir más', () => {
  const t = [{ numero: 4, url: 'https://timewins.site/p/ab12cd/1', imagen: 'https://r.test/1.png' }, { numero: 5, url: 'https://timewins.site/p/ab12cd/3', imagen: 'https://r.test/3.png' }];
  const c = cuerpoMas('529991234567', { texto: 'Aquí van 2 diseños más', tarjetas: t });
  assert.equal(c.interactive.type, 'carousel');
  assert.equal(c.interactive.action.cards[1].action.parameters.url, 'https://timewins.site/p/ab12cd/3');
  assert.equal(cuerpoMas('529991234567', { texto: 'x', tarjetas: t.slice(0, 1) }).interactive.type, 'cta_url');
  const b = cuerpoBotonMas('529991234567', { folio: 'ab12cd', quedan: 2 });
  assert.equal(b.interactive.action.buttons[0].reply.id, 'mas:ab12cd');
  assert.equal(b.interactive.action.buttons[0].reply.title, 'Ver 2 diseños más');
});

test('apagado o sin plantilla aprobada no manda nada', async () => {
  let enviados = 0;
  const r = await enviarCarrusel({ id: 1, folio: 'ab12cd', nombre: 'X', celular: '9991234567', opciones: ops(6) },
    { deps: { estado: async () => ({ listo: false, motivo: 'apagado' }), enviar: async () => { enviados++; } } });
  assert.deepEqual(r, { ok: false, motivo: 'apagado' });
  assert.equal(enviados, 0);
});

test('/arranque: sin carrusel listo deja "Abrir WhatsApp"; con carrusel listo el botón manda directo y muestra el aviso', async () => {
  const A = await import('../src/prospectos/arranque.js');
  const args = { lista: [{ folio: 'F1', nombre: 'Negocio 1', celular: '9991234567', resenas: 10, puntaje: 5 }], emb: { total: {}, a_mano: {}, hoy: {}, filas: [] }, quien: 'Jessica', general: false, tandas: {}, plantilla: '' };
  const apagado = A.paginaArranque(args);
  assert.match(apagado, /Abrir WhatsApp y marcar enviado/);
  assert.doesNotMatch(apagado, /arranque\/carrusel\//);
  const listo = A.paginaArranque({ ...args, carrusel: true, aviso: 'Listo: le llegó el carrusel a Negocio 1.' });
  assert.match(listo, /method="post" action="\/arranque\/carrusel\/F1\?firma=Jessica"/);
  assert.match(listo, />Enviar por WhatsApp</);
  assert.doesNotMatch(listo, /Abrir WhatsApp y marcar enviado/);
  assert.match(listo, /Listo: le llegó el carrusel a Negocio 1\./);
});
