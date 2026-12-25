// Promociones y precios en las publicaciones del mes: qué se encuentra en lo que ya anuncian (textos reales de su Facebook, 23-dic-2026),
// qué se le quita a quien escribe mientras nadie lo confirme, y qué se le exige a lo que sí se confirmó.
import test from 'node:test';
import assert from 'node:assert/strict';
import { alcanza, anunciosDe, candidatas, diasDe, horasDe, limpiarMaterial, porEscribir, preciosDe, revisarTexto, sinOferta, vigente } from '../src/mes/ofertas.js';
import { escribir, revisar, textoMaterial } from '../src/mes/guion.js';
import { escribirOferta, escribirOfertas, cuerpo } from '../src/mes/ofertas_confirmar.js';

const fb = (texto, x = {}) => ({ red: 'facebook', fecha: null, texto, ...x });
const CAFE = '¿Vamos por un cafecito? 👀☕ 🥐El plan incluye café + pan 👉🏻Café + pan por $80 *Promoción válida martes, miércoles y jueves de 7:30 AM a 3:00 PM. 📍 Te esperamos en Márago Montejo *Consulta bebidas y panes participantes.';
const CROI = 'Tu break perfecto está aquí 😎 Croissandwich + Americano o Latte Frío De lunes a viernes | 12 PM – 5 PM ✨Todo por solo $115 ✨ *Promoción válida en Suc. Montejo. ¡No lo dejes pasar!';
const una = (t) => candidatas({ publicaciones: [fb(t)] })[0];

test('encuentra la promoción con sus condiciones, sin lo demás del anuncio', () => {
  assert.equal(una(CAFE).texto, 'Café + pan por $80. Promoción válida martes, miércoles y jueves de 7:30 AM a 3:00 PM. Consulta bebidas y panes participantes.', 'con su letra chica, aunque vaya hasta abajo');
  assert.equal(una(CROI).texto, 'Croissandwich + Americano o Latte Frío De lunes a viernes. 12 PM – 5 PM. Todo por solo $115. Promoción válida en Suc. Montejo.');
  assert.equal(una('Los Burritos están ¡2×$220! 🧡 y cervezas 🍺 a ¡2×$40! Abierto de 6 p.m. hasta la 1:00 a.m.🕕 🏄🏻‍♂️Pedido vía Whatsapp al 📲 https://wa.me/529990000000').texto, 'Los Burritos están 2×$220 y cervezas a 2×$40.');
  assert.match(una('El plan se arma aquí: entradas al 2x1 y cervezas a solo $25. ¿Con quién vienes? Etiqueta a tu partner. 🔥 Aplican restricciones. #Burgers').texto, /Aplican restricciones\.$/);
  for (const t of [CAFE, CROI]) assert.equal(una(t).pasada, null);
  assert.ok(!revisarTexto(una(CAFE).texto).mal, 'la propuesta se puede confirmar tal cual');
});

test('lo que era de una fecha queda aparte y no se da por vigente', () => {
  for (const t of ['¡Festeja a tus hij@s en su día!🥳 Hamburguesas a solo $50 únicamente válido hoy 30 de abril🍔', 'PRECIO DE PREVENTA $465 📅 Promoción válida del 13 al 17 de noviembre.', '¡HOY DOMINGO! Las Burgers están ¡2×$150!', 'Esta semana disfruta 2 capuchinos con un tiramisú por $150',
    'Una última noche del año para brindar. Cover: $300 adultos', 'SUPERBOWL Este domingo 1 kg de picaña por $819', 'Tres paquetes especiales para posadas desde $255', 'Las promos continúan hasta el Domingo 🔥 PAQUETE ESPECIAL POR SOLO $199']) assert.ok(una(t)?.pasada, t);
  const c = candidatas({ publicaciones: [fb('Hoy cervezas 2x1'), fb(CAFE)] });
  assert.deepEqual(c.map((x) => Boolean(x.pasada)), [false, true], 'primero las que parecen seguir');
});

test('no pregunta por lo que no es una oferta', () => {
  for (const t of ['Café, pan, comida, promociones, Baristas expertos.... Siempre hay una razón', 'Perdonar es de sabios, pero perdonar gratis… jamás. 💅', 'Somos un lugar 100% vegano y rico', 'Para reservar se requiere un anticipo del 50%.', 'El Dr. Pérez mide 1.80 y tiene 3 hijos', 'Pumpkin Spice y algo dulce, ¿con quién vendrías por este combo?']) assert.equal(una(t), undefined, t);
});

test('también busca en sus preguntas, sus anuncios en imagen y los precios de su menú', () => {
  const anuncios = anunciosDe([{ url: 'https://x.mx/1.jpg', analisis: { tipo: 'promocion', promo_texto: { v: 1, titulo: 'Empanadas argentinas, orden de 3', precio: '$135', descripcion: 'Caseras.' } } },
    { url: 'https://x.mx/2.jpg', analisis: { tipo: 'menu', menu: [{ seccion: 'Tacos', items: [{ nombre: 'Taco de asada', precio: '32' }, { nombre: 'Agua', precio: '' }] }] } }, { url: 'https://x.mx/3.jpg', usar: false, nota: 'Promoción en su facebook: Martes de 2x1 en alitas' }, { url: 'https://x.mx/4.jpg', analisis: { tipo: 'foto_producto' } }]);
  const c = candidatas({ publicaciones: [], anuncios, preguntas: [{ pregunta: '¿Tienen promociones?', respuesta: 'Sí, los miércoles tienen promoción de pastas y entradas.' }], precios: [{ nombre: 'Corte de pelo', precio: '$180' }] });
  assert.deepEqual(c.map((x) => [x.tipo, x.texto]), [['promocion', 'Martes de 2x1 en alitas.'], ['promocion', 'Sí, los miércoles tienen promoción de pastas y entradas.'], ['precio', 'Empanadas argentinas, orden de 3: $135.'], ['precio', 'Corte de pelo: $180.'], ['precio', 'Taco de asada: $32.']]);
});

const material = () => ({ nombre: 'Márago Coffee', giro: 'Cafetería', productos: [{ nombre: 'Café', detalle: '' }], diferenciador: '', historia: '', bio: '', calificacion: 4.6, total_resenas: 1976, horarios: '', direccion: {}, contacto: '',
  resenas: [{ nombre: 'Ana', texto: 'El pan estaba riquísimo. Pagué $95 por dos cafés.' }], preguntas: [{ pregunta: '¿Tienen promociones?', respuesta: 'Sí, los miércoles tienen promoción de pastas.' }],
  publicaciones: [fb(CAFE), fb(CROI), fb('Hay tardes que piden café y una silla cómoda junto a la ventana.')], fotos: [{ id: '1', nombre: 'café con pan', que: 'taza de café junto a un pan dulce' }, { id: '2', nombre: 'barra', que: 'barra de madera con luz cálida' }, { id: '3', nombre: 'mesa', que: 'mesa junto a la ventana' }] });
const OF = { id: 7, tipo: 'promocion', texto: 'Café + pan por $80. Promoción válida martes, miércoles y jueves de 7:30 AM a 3:00 PM.', estado: 'vigente', hasta: null, respondida_en: new Date() };

test('mientras nadie confirme, quien escribe no ve ni el precio, ni la promoción, ni el combo', () => {
  const m = limpiarMaterial(material()), t = textoMaterial(m);
  assert.doesNotMatch(t, /80|115|95|promoci|Croissandwich/i);
  assert.match(t, /silla cómoda/); assert.match(t, /El pan estaba riquísimo/); assert.match(t, /Márago Montejo/);
  assert.equal(sinOferta('Un texto sin nada que vender.'), 'Un texto sin nada que vender.');
});

const pub = (x = {}) => ({ angulo: 'promocion', tema: 'café con pan', fuente: { cita: 'Café + pan por $80' },
  escenas: [{ foto: '1', pantalla: 'Café + pan: *$80*', voz: 'Café y pan por 80 pesos, así de fácil.' }, { foto: '2', pantalla: 'De *martes a jueves*', voz: 'Martes, miércoles y jueves, hasta las 3 de la tarde.' }], cta: { titulo: 'Tu café te espera', accion: 'Ven por el tuyo', voz: 'Ven entre semana.' },
  texto: 'Hay antojos que se resuelven con 80 pesos.\n\nCafé + pan por $80, de martes a jueves, de 7:30 a. m. a 3:00 p. m.\n\n¿Con quién vienes?\n#Mérida #Café', ...x });
const con = () => ({ ...limpiarMaterial(material()), ofertas: [OF] });

test('una promoción confirmada pasa con su precio, sus días y su hora, aunque no se conozca el horario del negocio', () => assert.deepEqual(revisar(pub(), con()), []));

test('no pasa si cambia, calla o agrega algo', () => {
  const mal = (x, re) => assert.match(revisar(pub(x), con()).join(' | '), re);
  const t = pub().texto;
  mal({ texto: t.replace('$80', '$70') }, /el precio 70 no es/);
  mal({ texto: t.replace(/80 pesos/, 'poco').replace('por $80', 'juntos') }, /tiene que decir el precio/);
  mal({ texto: t.replace(', de martes a jueves', '') }, /todos sus días: martes, miercoles, jueves/);
  mal({ texto: t.replace('de martes a jueves', 'de martes a viernes') }, /un día que no es/);
  mal({ texto: t.replace(', de 7:30 a. m. a 3:00 p. m.', '') }, /decir su horario/);
  mal({ texto: `${t} Y el segundo café va gratis.` }, /algo gratis/);
  mal({ texto: `${t} Con 20% de descuento.` }, /un descuento/);
  mal({ texto: `${t} Solo por tiempo limitado.` }, /se acaba pronto/);
  mal({ texto: `${t} Ahorras bastante.` }, /un ahorro/);
  mal({ escenas: [{ foto: '1', pantalla: 'Café + pan', voz: 'Café y pan por $80 en Montejo.' }, pub().escenas[1]] }, /en la voz el precio va así/);
  mal({ escenas: [{ foto: '1', pantalla: 'Café + pan', voz: 'Café y pan por ochenta pesos.' }, pub().escenas[1]] }, /va con número/);
  mal({ fuente: { cita: 'silla cómoda junto a la ventana' } }, /tiene que salir de la promoción confirmada/);
});

test('las condiciones no se callan, y un precio normal no se vende como promoción', () => {
  const s = { ...OF, texto: 'Croissandwich + café por $115, de lunes a viernes de 12 PM a 5 PM. Solo en sucursal Montejo, en bebidas participantes.' };
  const p = pub({ fuente: { cita: 'Croissandwich + café por $115' }, escenas: [{ foto: '1', pantalla: 'Croissandwich + café', voz: 'Croissandwich y café por 115 pesos.' }, { foto: '2', pantalla: 'De *lunes a viernes*', voz: 'De lunes a viernes, de 12 a 5 de la tarde.' }], texto: 'La pausa de la tarde ya tiene plan.\n\nCroissandwich + café por $115, de lunes a viernes, de 12:00 p. m. a 5:00 p. m.\n#Mérida #Café' });
  const mal = revisar(p, { ...con(), ofertas: [s] }).join(' | ');
  assert.match(mal, /participantes/); assert.match(mal, /la sucursal/);
  assert.deepEqual(revisar({ ...p, texto: p.texto.replace('\n#', '\nEn la sucursal Montejo, con bebidas participantes.\n#') }, { ...con(), ofertas: [s] }), []);
  const y = { ...OF, tipo: 'precio', texto: 'Hamburguesa Yummy con papas: $149.' };
  const q = pub({ angulo: 'precio', fuente: { cita: 'Hamburguesa Yummy con papas' }, escenas: [{ foto: '1', pantalla: 'Yummy con papas: *$149*', voz: 'La Yummy con papas cuesta 149 pesos.' }, { foto: '2', pantalla: 'Ya con *papas*', voz: 'Las papas ya vienen en la cuenta.' }], texto: 'Hay noches de hamburguesa y no hay más que discutir.\n\nLa Yummy viene con papas y cuesta $149. Tú trae el hambre.\n#Mérida #Burger' });
  assert.deepEqual(revisar(q, { ...con(), ofertas: [y] }), []);
  assert.match(revisar({ ...q, texto: `${q.texto} Aprovecha la promoción.` }, { ...con(), ofertas: [y] }).join(), /no una promoción/);
});

test('las demás publicaciones no pueden decir precios ni promociones, tampoco escritos de otra forma', () => {
  const m = limpiarMaterial(material()), base = { angulo: 'producto', fuente: { cita: 'Café' } };
  for (const f of ['El café está a $80.', 'El café cuesta 80 pesos.', 'Los martes hay 2x1.', 'Pregunta por la promoción de la semana.', 'El postre va de regalo.', 'Una cortesía de la casa.']) assert.match(revisar(pub({ ...base, texto: `Hay tardes que piden café y una silla junto a la ventana, sin prisa y sin reloj. ${f}` }), m).join(' | '), /aquí no va ninguna/, f);
});

test('con el interruptor apagado (sin m.ofertas) las reglas son las de antes', () => {
  const m = material();
  assert.match(revisar(pub(), m).join(' | '), /no pongas precios/); assert.match(revisar(pub(), m).join(' | '), /no es reciente/);
  assert.match(revisar(pub({ angulo: 'precio' }), m).join(), /ángulo desconocido/);
  assert.ok(!textoMaterial(m).includes('confirmó'));
});

test('días, horas y precios se leen igual escritos de varias formas', () => {
  assert.deepEqual(diasDe('de martes a jueves'), diasDe('Martes, miércoles y jueves')); assert.deepEqual(diasDe('de viernes a lunes'), [0, 4, 5, 6]); assert.deepEqual(diasDe('los sábados'), [5]);
  assert.deepEqual(horasDe('de 7:30 AM a 3:00 PM'), horasDe('7:30 a. m. a 15:00')); assert.deepEqual(horasDe('hasta las 3 de la tarde'), [3]); assert.deepEqual(horasDe('2 cafés y 3 panes'), []);
  assert.deepEqual(preciosDe('$1,200, 80 pesos y 2×$40.'), ['1200', '80', '40']);
});

test('una confirmación vence: en su fecha, o a los 60 días si no la tiene', () => {
  const hoy = new Date('2026-12-23T18:00:00Z'), x = (o) => ({ estado: 'vigente', hasta: null, respondida_en: '2026-12-20T00:00:00Z', ...o });
  assert.equal(vigente(x(), hoy), true); assert.equal(vigente(x({ respondida_en: '2026-10-01T00:00:00Z' }), hoy), false);
  assert.equal(vigente(x({ hasta: '2026-12-23' }), hoy), true); assert.equal(vigente(x({ hasta: '2026-12-22' }), hoy), false); assert.equal(vigente(x({ estado: 'no' }), hoy), false); assert.equal(vigente(null, hoy), false);
  assert.equal(alcanza(x({ hasta: '2027-01-10' }), { ahora: hoy }), false, 'terminaría a la mitad del mes'); assert.equal(alcanza(x({ hasta: '2027-01-31' }), { ahora: hoy }), true); assert.equal(alcanza(x({ hasta: '2027-01-31' }), { ahora: hoy, inicio: '2027-01-15' }), false);
});

test('cuántas del mes: dos por promoción, cinco en total, y las promociones antes que los precios', () => {
  const o = (id, tipo = 'promocion') => ({ id, tipo });
  assert.deepEqual(porEscribir([o(1)]).map((x) => x.id), [1, 1]); assert.deepEqual(porEscribir([]).length, 0);
  assert.deepEqual(porEscribir([o(9, 'precio'), o(1), o(2)]).map((x) => x.id), [1, 2, 9, 1, 2]);
  assert.deepEqual(porEscribir([1, 2, 3, 4, 5, 6, 7].map((i) => o(i))).length, 5);
  assert.deepEqual(porEscribir([o(1), o(2)], [{ oferta: { id: 1 } }, { angulo: 'producto' }, { oferta: { id: 1 } }]).map((x) => x.id), [2, 2], 'si se cortó a medias, solo las que faltan');
});

test('lo que se confirma: sin ligas, teléfonos ni fechas sueltas, y con el precio o la oferta', () => {
  for (const [t, re] of [['corto', /completa/], ['Y por si fuera poco, te incluimos papas por solo $149', /Falta decir qué es/], ['Café + pan por $80 en wa.me/529991234567', /liga/], ['Café + pan por $80, 999 123 4567', /teléfono/], ['Café con pan todas las tardes', /Falta el precio/], ['Solo hoy café + pan por $80', /Quita "Solo hoy"/], ['x$8'.repeat(100), /larga/]]) assert.match(revisarTexto(t).mal, re, t);
  assert.deepEqual(revisarTexto('  2x1 en alitas\n los miércoles '), { texto: '2x1 en alitas los miércoles', tipo: 'promocion' });
});

test('al escribir una promoción solo se ve esa, con su regla; lo que no pasa se vuelve a pedir', async () => {
  const vio = [], otra = { ...OF, id: 8, texto: 'Croissandwich + café por $115, de lunes a viernes.' };
  const pedir = async (o) => { if (/Revisas publicaciones/.test(o.system)) return { data: { revision: [{ publicacion: 1, afirmaciones: [] }] } }; vio.push(o); return { data: { publicaciones: [vio.length === 1 ? pub({ texto: pub().texto.replace('$80', '$70') }) : pub()] } }; };
  const m = limpiarMaterial(material()), g = await escribirOferta(m, OF, { escribir: (a, b) => escribir(a, { ...b, pedir }) });
  assert.deepEqual(g.oferta, { id: 7, texto: OF.texto }); assert.equal(g.angulo, 'promocion');
  assert.equal(vio.length, 2); assert.match(vio[1].contenido, /el precio 70 no es/);
  assert.match(vio[0].system, /ESTA PUBLICACIÓN ES DE UNA PROMOCIÓN/); assert.match(vio[0].contenido, /Promoción vigente, lo confirmó el negocio: Café \+ pan por \$80/);
  assert.deepEqual(vio[0].schema.properties.publicaciones.items.properties.angulo.enum, ['promocion', 'precio']);
  assert.ok(!vio[0].contenido.includes('115'), 'no ve el precio de la otra'); assert.deepEqual(m.ofertas, [], 'el material de las demás sigue sin ofertas');
  // Las demás: sin el ángulo de promoción y con la regla de no decir ninguna.
  await escribir(m, { cuantas: 1, pedir: async (o) => { vio.push(o); throw new Error('basta'); } }).catch(() => {});
  assert.ok(!['promocion', 'precio'].some((x) => vio.at(-1).schema.properties.publicaciones.items.properties.angulo.enum.includes(x))); assert.doesNotMatch(vio[0].contenido, /QUÉ ESTABA MAL/); assert.match(vio[0].contenido, /DE QUÉ ES ESTA PUBLICACIÓN\nDe esta promoción: Café/);
  assert.doesNotMatch(vio.at(-1).contenido, /^(promocion|precio) \(/m); assert.match(vio.at(-1).system, /no va ninguno, ni la palabra promoción/);
  const l = []; const r = await escribirOfertas(m, [OF, otra], { escribir: async (a) => { l.push(a.ofertas[0].id); return { publicaciones: a.ofertas[0].id === 8 ? [] : [pub()] }; } });
  assert.deepEqual(l, [7, 8, 7, 8]); assert.equal(r.length, 2, 'la que no sale no detiene a las demás');
});

test('la página escapa lo que viene de fuera y al dueño le habla de tú', () => {
  const s = { faltan: [{ ...una(CAFE), texto: '<script>alert(1)</script> $80', original: '<img src=x onerror=1>', liga: 'https://facebook.com/x?a=1&b="2"' }], otraFecha: [], vigentes: [{ ...OF, respondio: 'dueño' }], vencidas: [], no: [] }, n = { nombre: 'Café <b>Luna</b>', folio: 'aaaa11' };
  const e = cuerpo(n, s, { accion: '/x', puede: true, usadas: { 7: [5, 9] } }), d = cuerpo(n, s, { accion: '/x', dueno: true });
  for (const h of [e, d]) { assert.doesNotMatch(h, /<script>|<img src=x|<b>Luna/); assert.match(h, /Lo que nadie confirme no sale|Solo publicamos lo que confirmes/); }
  assert.match(e, /Sale en las publicaciones 5 y 9/); assert.match(d, /tus promociones/); assert.match(d, /Lo anunciaste en tu Facebook\. <b>Abre la publicación para ver de cuándo es\./); assert.doesNotMatch(d, /Hacer su publicación|Sale en las publicaciones/);
});
test('lo que a un cliente le regalaron una vez no se vuelve promesa (Osteria Piccoli, un postre)', async () => {
  const O = await import('../src/mes/ofertas.js'), queda = (t) => { const m = { resenas: [{ nombre: 'Ana', texto: `Muy rica la pasta. ${t}` }] }; O.limpiarMaterial(m); return m.resenas[0].texto; };
  for (const t of ['Nos regalaron un postre por el cumpleaños.', 'Te regalan el postre si cumples años.', 'Nos obsequiaron un postre.', 'El mesero nos obsequió un limoncello.', 'Nos invitaron el postre.', 'Me invitó un café el dueño.', 'Un detalle de la casa: el postre.', 'El postre fue por cuenta de la casa.', 'Me dieron un postre de cortesía.']) assert.equal(queda(t), 'Muy rica la pasta.', t);
  for (const t of ['El mesero nos regaló una sonrisa.', 'Mis amigos me invitaron a cenar aquí.', 'La vista te regala una tarde bonita.', 'El pan de la casa es buenísimo.']) assert.match(queda(t), new RegExp(t.slice(0, 20)), t);
});
