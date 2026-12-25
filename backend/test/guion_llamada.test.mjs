// El guion de quien llama, con las promociones de ese negocio, y de cuándo es cada una. Los anuncios son reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidatas } from '../src/mes/ofertas.js';
import { conFecha, cuando, dicha, guion, haceCuanto, pregunta, vieja, VISTAS } from '../src/mes/guion_llamada.js';
import { publicacionesDe } from '../src/mes/material.js';
import { entradasDeRedes } from '../src/prospectos/redes_enriquecer.js';

const HOY = '2026-12-25', fb = (texto, x = {}) => ({ texto, red: 'facebook', fecha: null, liga: 'https://www.facebook.com/x/posts/1', ...x });
const de = (folio, ...t) => conFecha(folio, candidatas({ publicaciones: t.map((x) => fb(x)) }));
const CAFE = '¿Vamos por un cafecito? 👀☕ 🥐El plan incluye café + pan 👉🏻Café + pan por $80 *Promoción válida martes, miércoles y jueves de 7:30 AM a 3:00 PM. 📍 Te esperamos en Márago Montejo *Consulta bebidas y panes participantes.';
const CROI = 'Tu break perfecto está aquí 😎 Croissandwich + Americano o Latte Frío De lunes a viernes | 12 PM – 5 PM ✨Todo por solo $115 ✨ *Promoción válida en Suc. Montejo. ¡No lo dejes pasar!';
const SURF = 'Los Burritos están ¡2×$220! 🧡 y cervezas 🍺 a ¡2×$40! Abierto de 6 p.m. hasta la 1:00 a.m.🕕 Combinaciones Participantes: Ray Lewis, Bro, Aloha, Green flamingo, Yeah Yeah, Texan, Chicharrín y Mosh.';

test('hace cuánto, más o menos', () => {
  for (const [f, d] of [['2026-12-25', 'hoy'], ['2026-12-24', 'ayer'], ['2026-12-15', 'hace 10 días'], ['2026-12-04', 'hace 3 semanas'], ['2026-10-20', 'hace 2 meses'], ['2025-02-07', 'hace 23 meses'], ['2022-04-30', 'hace más de 4 años'], ['2024-12-25', 'hace más de 1 año'], ['2024-12-20', 'hace más de 2 años'], ['2026-12-26', null], ['ayer', null], [null, null]]) assert.equal(haceCuanto(f, HOY), d, String(f));
});

test('cada promoción dice de cuándo es: exacta, anterior a otra, o que se abra la publicación', () => {
  const biggy = de('dz35xs', '😋 ¡Prepárate para una explosión de sabor! 💥 Te presentamos la NUEVA Hamburguesa YUMMY de Biggy Burger. Y por si fuera poco, te incluimos Papas y un Aderezo Especial para completar la experiencia por solo $149.')[0];
  assert.equal(cuando(biggy, HOY), 'La publicó hace 2 meses (20 de octubre).');
  assert.equal(cuando(de('43khae', CAFE)[0], HOY), 'La publicó antes del 14 de noviembre: hace más de 6 semanas.');
  assert.match(cuando(de('qvz8uv', SURF)[0], HOY), /antes del 7 de marzo de 2022: hace más de 4 años/);
  assert.equal(cuando({ fuente: 'su Facebook', liga: 'https://facebook.com/x' }, HOY), 'Abre la publicación para ver de cuándo es.');
  assert.equal(cuando({ fuente: 'su Facebook' }, HOY), 'No tenemos de cuándo es.');
  assert.equal(cuando({ fuente: 'su menú' }, HOY), '', 'un menú no se publicó un día');
  assert.equal(cuando({ fecha: '2026-12-24', fuente: 'su Instagram' }, HOY, { dueno: true }), 'La publicaste ayer (24 de diciembre).');
  // La que ya trae fecha se queda con la suya, y no se le pone a otro negocio.
  assert.equal(conFecha('43khae', [{ original: CAFE, fecha: '2026-12-01' }])[0].fecha, '2026-12-01'); assert.equal(de('zzzzzz', CAFE)[0].antes, undefined);
  for (const v of Object.values(VISTAS).flat()) assert.ok(/^20\d\d-\d\d-\d\d$/.test(v.fecha || v.antes) && v.dice.length > 12);
});

test('el guion pregunta directo por las suyas, con el nombre de quien llama', () => {
  const g = guion({ faltan: de('43khae', CAFE, CROI), quien: 'Yesica', hola: true, hoy: HOY });
  assert.equal(g.alto, ''); assert.equal(g.pasos.length, 4);
  assert.deepEqual(g.pasos[0].dice, ['Hola, ¿qué tal? Una consulta: ¿todavía tienen el café con pan por $80, los martes, miércoles y jueves?', '¿Y el croissandwich con americano o latte frío por $115, de lunes a viernes de 12 a 5?', '¿Qué otras promociones tienen esta semana?']);
  assert.match(g.pasos[1].dice[0], /Soy Yesica, de Intiviso\./); assert.match(g.pasos[2].dice[0], /5 pesos por publicación en cada red en el plan anual, y hasta 10 pesos en el plan mensual/);
  assert.match(g.pasos[3].dice[0], /Contéstemelo y le enviamos las publicaciones gratuitas/); assert.doesNotMatch(JSON.stringify(g), /[Oo]iga/);
});
test('las que su texto no dice claro se preguntan con todo y su nombre', () => {
  const abre = (f, t) => guion({ faltan: de(f, t), hola: true, hoy: HOY }).pasos[0].dice[0];
  assert.match(abre('9x8juq', '¿Un 2x1 y cervezas a $25? 👀🍔 El plan se arma en La Burg: entradas al 2x1, boneless y pastas al 2x1, y cervezas a solo $25. ¿Con quién vienes? Etiqueta a tu partner de antojos y caiganle a La Burg. 🔥 Aplican restricciones.'), /¿todavía tienen las entradas, los boneless y las pastas al 2x1, y las cervezas a \$25\?$/);
  assert.match(abre('dz35xs', '😋 ¡Prepárate para una explosión de sabor! 💥 Te presentamos la NUEVA Hamburguesa YUMMY de Biggy Burger. Y por si fuera poco, te incluimos Papas y un Aderezo Especial para completar la experiencia por solo $149.'), /¿todavía tienen la hamburguesa Yummy con papas y aderezo por \$149\?$/);
});
test('sin promociones, o con unas de hace años, abre como cualquier cliente', () => {
  const s = guion({ quien: 'Giancarlo', hola: true, hoy: HOY }); assert.deepEqual(s.pasos[0].dice, ['Hola, ¿qué tal? Una consulta: ¿qué promociones tienen esta semana?']); assert.match(s.pasos[1].dice[0], /Soy Giancarlo/);
  const f = de('qvz8uv', SURF); assert.ok(vieja(f[0], HOY)); const g = guion({ faltan: f, hola: true, hoy: HOY }); assert.equal(g.pasos[0].dice.length, 1); assert.match(g.pasos[0].nota, /Abajo hay otra por preguntar/); assert.match(g.pasos[1].dice[0], /\(tu nombre\)/);
});
test('de otro negocio, sin nada escrito a mano, se dice su propio texto con el precio', () => {
  assert.deepEqual(guion({ faltan: de('zzzzzz', CROI), hola: true, hoy: HOY }).pasos[0].dice[0], 'Hola, ¿qué tal? Una consulta: ¿todavía tienen esto?: Croissandwich + Americano o Latte Frío De lunes a viernes. 12 PM – 5 PM. Todo por solo $115.');
  assert.match(pregunta(de('43khae', CAFE)[0]), /^¿Todavía tienen el café con pan por \$80, los martes, miércoles y jueves\? ¿Qué días/);
});
test('avisa si todavía no se debe llamar', () => {
  assert.match(guion({ hoy: HOY }).alto, /Todavía no llames/); assert.match(guion({ marca: 'TimeWins', hola: true, hoy: HOY }).alto, /solo sale del WhatsApp de Intiviso/); assert.match(guion({ marca: 'TimeWins', hoy: HOY }).pasos[1].dice[0], /de TimeWins\./);
});
test('la que no se entiende sola se pregunta sin leerla', () => { assert.match(pregunta({ texto: 'y'.repeat(200) + ' $80' }), /todavía la tienen/); });

test('la fecha que dio la red se guarda y se enseña, aunque sea del día en que se leyó', () => {
  const largo = 'Nuevo combo de hamburguesa con papas y refresco por solo $149, todos los días en nuestra sucursal de Kukulkán.', leido = '2026-12-21T01:00:00.000Z';
  const con = entradasDeRedes({ publicaciones: [{ fuente: 'facebook', id: '1', texto: largo, fecha: '2026-12-20T20:00:00.000Z', liga: 'https://www.facebook.com/x/posts/1' }] }), sin = entradasDeRedes({ publicaciones: [{ fuente: 'facebook', id: '1', texto: largo, fecha: null }] });
  assert.deepEqual([con[0].fecha_real, sin[0].fecha_real], [true, false]);
  assert.equal(publicacionesDe({ redes_en: leido, redes_datos: { blog: con } })[0].fecha, '2026-12-20');
  assert.equal(publicacionesDe({ redes_en: leido, redes_datos: { blog: [{ ...sin[0], publicada: leido }] } })[0].fecha, null, 'la del día en que se leyó no cuenta');
});
