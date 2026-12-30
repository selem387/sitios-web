// El guion de quien llama, con las promociones de ese negocio, y de cuándo es cada una. Los anuncios son reales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anunciosDe, candidatas, revisarTexto } from '../src/mes/ofertas.js';
import { conFecha, cuando, dicha, guion, haceCuanto, LEIDAS, pregunta, vieja, VISTAS } from '../src/mes/guion_llamada.js';
import { cuerpo } from '../src/mes/ofertas_confirmar.js';
import { publicacionesDe } from '../src/mes/material.js';
import { entradasDeRedes } from '../src/prospectos/redes_enriquecer.js';

const HOY = '2026-12-25', VER = { falta: null, numero: '55 3575 3914' }, fb = (texto, x = {}) => ({ texto, red: 'facebook', fecha: null, liga: 'https://www.facebook.com/x/posts/1', ...x });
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
  const g = guion({ faltan: de('43khae', CAFE, CROI), quien: 'Yesica', ver: VER, hoy: HOY });
  assert.equal(g.alto, ''); assert.equal(g.pasos.length, 4);
  assert.deepEqual(g.pasos[0].dice, ['Hola, ¿qué tal? Una consulta: ¿todavía tienen el café con pan por $80, los martes, miércoles y jueves?', '¿Y el croissandwich con americano o latte frío por $115, de lunes a viernes de 12 a 5?', '¿Qué otras promociones tienen esta semana?']);
  assert.match(g.pasos[1].dice[0], /Soy Yesica, de Intiviso\./); assert.match(g.pasos[2].dice[0], /solo 6 pesos por publicación en cada red en el plan anual, si lo contratan el mismo día que ven los planes, y hasta 10 pesos en el plan mensual/);
  assert.match(g.pasos[3].dice[0], /Escríbanos la palabra "ver" por WhatsApp al 55 3575 3914/); assert.doesNotMatch(JSON.stringify(g), /[Oo]iga|hola"/);
  assert.match(guion({ ver: VER, suNumero: '999 111 2222', hoy: HOY }).pasos[3].nota, /el WhatsApp de su ficha \(999 111 2222\)/);
  assert.equal(guion({ ver: { ...VER, falta: 'falta aprobar sus páginas' }, hoy: HOY }).alto, 'Todavía no llames: falta aprobar sus páginas.'); assert.match(guion({ ver: { ...VER, ya: true }, hoy: HOY }).alto, /ya le llegaron sus páginas/);
  // Apagado, el guion se queda como estaba.
  assert.match(guion({ hoy: HOY }).pasos[3].dice[0], /Contéstemelo y le enviamos las publicaciones gratuitas/); assert.doesNotMatch(JSON.stringify(guion({ hoy: HOY })), /la palabra/);
});
test('las que su texto no dice claro se preguntan con todo y su nombre', () => {
  const abre = (f, t) => guion({ faltan: de(f, t), ver: VER, hoy: HOY }).pasos[0].dice[0];
  assert.match(abre('9x8juq', '¿Un 2x1 y cervezas a $25? 👀🍔 El plan se arma en La Burg: entradas al 2x1, boneless y pastas al 2x1, y cervezas a solo $25. ¿Con quién vienes? Etiqueta a tu partner de antojos y caiganle a La Burg. 🔥 Aplican restricciones.'), /¿todavía tienen las entradas, los boneless y las pastas al 2x1, y las cervezas a \$25\?$/);
  assert.match(abre('dz35xs', '😋 ¡Prepárate para una explosión de sabor! 💥 Te presentamos la NUEVA Hamburguesa YUMMY de Biggy Burger. Y por si fuera poco, te incluimos Papas y un Aderezo Especial para completar la experiencia por solo $149.'), /¿todavía tienen la hamburguesa Yummy con papas y aderezo por \$149\?$/);
});
test('sin promociones, o con unas de hace años, abre como cualquier cliente', () => {
  const s = guion({ quien: 'Giancarlo', ver: VER, hoy: HOY }); assert.deepEqual(s.pasos[0].dice, ['Hola, ¿qué tal? Una consulta: ¿qué promociones tienen esta semana?']); assert.match(s.pasos[1].dice[0], /Soy Giancarlo/);
  const f = de('qvz8uv', SURF); assert.ok(vieja(f[0], HOY)); const g = guion({ faltan: f, ver: VER, hoy: HOY }); assert.equal(g.pasos[0].dice.length, 1); assert.match(g.pasos[0].nota, /Abajo hay otra por preguntar/); assert.match(g.pasos[1].dice[0], /\(tu nombre\)/);
});
test('de otro negocio, sin nada escrito a mano, se dice su propio texto con el precio', () => {
  assert.deepEqual(guion({ faltan: de('zzzzzz', CROI), ver: VER, hoy: HOY }).pasos[0].dice[0], 'Hola, ¿qué tal? Una consulta: ¿todavía tienen esto?: Croissandwich + Americano o Latte Frío De lunes a viernes. 12 PM – 5 PM. Todo por solo $115.');
  assert.match(pregunta(de('43khae', CAFE)[0]), /^¿Todavía tienen el café con pan por \$80, los martes, miércoles y jueves\? ¿Qué días/);
});
// Lo que se guardó de esas imágenes, tal cual se vio en el sitio el 25-dic: habla de la foto, no de la promoción.
const FOTOS = { dz35xs: ['Promoción de smoothies con texto grande y diseño gráfico; no sirve para página web', 'Promoción de jueves con oferta de papas gratis; texto grande e informativo, no apto para página web'], qvz8uv: ["Promoción con texto grande: '2×$150', logo y gráficos decorativos; no sirve para página web como foto.", "Flyer promocional con oferta '2x1', horario y dirección; no sirve para página web por texto grande y promocional."] };
const deImagen = (folio, notas, base = 'https://x.mx/files/') => conFecha(folio, candidatas({ anuncios: anunciosDe(notas.map((t, i) => ({ url: `${base}${LEIDAS[folio]?.[i].imagen || `${i}.jpg`}`, nota: `Promoción en su facebook: ${t}` }))) }));
const DESCRIBE = /p[aá]gina web|texto grande|diseño|flyer|gráfico/i;
test('de un anuncio en imagen se pregunta lo que anuncia, nunca cómo se ve la foto', () => {
  for (const f of Object.keys(FOTOS)) {
    const l = deImagen(f, FOTOS[f]), g = guion({ faltan: l, ver: VER, hoy: HOY }); assert.equal(l.length, 2, f);
    assert.equal(g.pasos[0].dice.length, 3); assert.doesNotMatch(JSON.stringify(g) + l.map(pregunta).join(), DESCRIBE);
    for (const x of l) { assert.equal(cuando(x, HOY), 'No tenemos de cuándo es.'); if (!x.descrita) assert.ok(!revisarTexto(x.texto).mal, `${x.texto}: ${revisarTexto(x.texto).mal}`); }
    assert.doesNotMatch(cuerpo({ nombre: 'N' }, { faltan: l, otraFecha: [], vigentes: [], vencidas: [], no: [] }, { accion: '/x', tel: { llamar: '+5299', numero: '99' }, llamada: g, hoy: HOY }), DESCRIBE);
  }
  assert.deepEqual(guion({ faltan: deImagen('dz35xs', FOTOS.dz35xs), ver: VER, hoy: HOY }).pasos[0].dice.slice(0, 2), ['Hola, ¿qué tal? Una consulta: ¿todavía tienen los smoothies de mango y de tamarindo?', '¿Y los jueves de papas gratis en la compra de 24 alitas?']);
});
test('la de otro negocio que nadie ha leído manda a ver la imagen y deja el texto en blanco', () => {
  for (const dueno of [false, true]) {
    const l = deImagen('zzzzzz', FOTOS.qvz8uv), h = cuerpo({ nombre: 'N' }, { faltan: l, otraFecha: [], vigentes: [], vencidas: [], no: [] }, { accion: '/x', dueno, tel: dueno ? null : { llamar: '+5299', numero: '99' }, hoy: HOY });
    assert.equal(l.length, 2); assert.doesNotMatch(h, DESCRIBE); assert.match(h, /Escribe abajo lo que anuncia la imagen/); assert.match(h, /Ver la imagen/); assert.match(h, /name="texto"[^>]*required><\/textarea>/);
    if (!dueno) assert.match(h, /Mira la imagen y pregunta si todavía tienen eso/);
  }
  assert.deepEqual(guion({ faltan: deImagen('zzzzzz', FOTOS.qvz8uv), hoy: HOY }).pasos[0].dice, ['Hola, ¿qué tal? Una consulta: ¿qué promociones tienen esta semana?']);
  assert.ok(!deImagen('zzzzzz', ['Martes de 2x1 en alitas'])[0].descrita, 'la que sí dice la promoción se queda como está');
});
test('con el envío apagado se llama igual y dice cómo mandar la liga a mano, también a los de TimeWins', () => {
  for (const marca of ['Intiviso', 'TimeWins']) { const g = guion({ marca, hoy: HOY }); assert.equal(g.alto, ''); assert.match(g.pasos[3].nota, /"Enviar Propuestas".*"Enviar publicaciones"/); }
  const g = guion({ ver: VER, hoy: HOY }); assert.equal(g.alto, ''); assert.doesNotMatch(g.pasos[3].nota, /Enviar Propuestas/);
  assert.deepEqual(guion({ marca: 'TimeWins', ver: VER, hoy: HOY }), guion({ marca: 'TimeWins', hoy: HOY }), 'los de TimeWins siguen a mano: ese WhatsApp es el de Intiviso'); assert.match(guion({ marca: 'TimeWins', hoy: HOY }).pasos[1].dice[0], /de TimeWins\./);
});
test('la que no se entiende sola se pregunta sin leerla', () => { assert.match(pregunta({ texto: 'y'.repeat(200) + ' $80' }), /todavía la tienen/); });

test('la fecha que dio la red se guarda y se enseña, aunque sea del día en que se leyó', () => {
  const largo = 'Nuevo combo de hamburguesa con papas y refresco por solo $149, todos los días en nuestra sucursal de Kukulkán.', leido = '2026-12-21T01:00:00.000Z';
  const con = entradasDeRedes({ publicaciones: [{ fuente: 'facebook', id: '1', texto: largo, fecha: '2026-12-20T20:00:00.000Z', liga: 'https://www.facebook.com/x/posts/1' }] }), sin = entradasDeRedes({ publicaciones: [{ fuente: 'facebook', id: '1', texto: largo, fecha: null }] });
  assert.deepEqual([con[0].fecha_real, sin[0].fecha_real], [true, false]);
  assert.equal(publicacionesDe({ redes_en: leido, redes_datos: { blog: con } })[0].fecha, '2026-12-20');
  assert.equal(publicacionesDe({ redes_en: leido, redes_datos: { blog: [{ ...sin[0], publicada: leido }] } })[0].fecha, null, 'la del día en que se leyó no cuenta');
});

test('al que ya se le escribió y no contestó (Por llamar): se dice lo mismo, y no manda a aprobar ni a enviar propuestas', () => {
  const a = guion({ hoy: HOY }), b = guion({ escrito: true, hoy: HOY });
  assert.deepEqual(b.pasos.map((p) => p.dice), a.pasos.map((p) => p.dice), 'las palabras son las que aprobó Sebastián');
  assert.match(a.pasos[3].nota, /toca "Enviar Propuestas"/); assert.match(b.pasos[3].nota, /ya se le mandó su liga[^]*Por llamar/); assert.doesNotMatch(b.pasos[3].nota, /Enviar Propuestas/);
});
