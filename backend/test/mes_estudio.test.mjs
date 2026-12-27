// Estudio por giro (src/mes/estudio): qué entra como hallazgo, qué fórmula pasa y que sin estudio las publicaciones se pidan como siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giroDe, giroPorClave } from '../src/mes/estudio/giros.js';
import { competenciaDe, publicacionesDe, anunciosDe, viralesDe, semanaDe, mesDe, ligaBuena, cuando } from '../src/mes/estudio/reglas.js';
import { cliente, SinCredito, SinPresupuesto } from '../src/mes/estudio/consultas.js';
import { sacarFormulas } from '../src/mes/estudio/formulas.js';
import { picoDe, especialDe, conMarca } from '../src/mes/estudio/especial.js';
import { revisarOferta } from '../src/mes/ofertas.js';
import { textoFormulas } from '../src/mes/estudio/texto.js';
import { escribir } from '../src/mes/guion.js';

const AHORA = new Date('2026-12-23T18:00:00Z'), DIA = 86400e3, hace = (d) => Math.floor((AHORA - d * DIA) / 1000), cafe = giroPorClave('cafeteria');

test('cada negocio cae en su giro, aunque Google solo diga Restaurante', () => {
  const de = (tipo, nombre = '', giro = '') => giroDe({ tipo, nombre, giro })?.clave;
  assert.deepEqual(['Cafetería', 'coffee_shop', 'Hamburguesería', 'Restaurante de mariscos', 'Taquería', 'Pizzería', 'Restaurante de sushi', 'Restaurante yucateco', 'Panadería', 'Bar'].map((x) => de(x)), ['cafeteria', 'cafeteria', 'hamburgueseria', 'mariscos', 'taqueria', 'pizzeria', 'asiatico', 'mexicano', 'panaderia', 'bar']);
  assert.equal(de('Restaurante', "Burger's 66"), 'hamburgueseria');
  assert.equal(de('Restaurante', 'La Fuente', 'restaurante'), 'restaurante');
  assert.equal(de('Clínica dental', 'Sonrisas'), 'clinica_dental');
  assert.equal(giroPorClave('clinica_dental').clave, 'clinica_dental');
  assert.equal(de('', ''), undefined);
});
const pub = (code, dias, me_gusta, x = {}) => ({ code, taken_at: hace(dias), like_count: me_gusta, comment_count: 0, media_type: 2, caption: { text: `Texto de la publicación ${code}` }, ...x });
test('competencia: contra lo normal de su propia cuenta, con liga y fecha', () => {
  const chica = publicacionesDe([pub('a1', 5, 90), pub('a2', 9, 10), pub('a3', 12, 11), pub('a4', 15, 9), pub('a5', 20, 10), pub('a6', 25, 10), pub('nueva', 0.5, 900), pub('vieja', 200, 900), pub('pagada', 8, 900, { is_paid_partnership: true })], 'chica');
  const grande = publicacionesDe([1, 2, 3, 4, 5, 6, 7].map((i) => pub(`g${i}`, i + 3, 5000)), 'grande');
  const r = competenciaDe([chica, grande], { ahora: AHORA });
  assert.deepEqual(r.mejores.map((x) => x.url), ['https://www.instagram.com/p/a1/'], 'la grande, siempre igual, no gana por tamaño');
  assert.equal(r.mejores[0].metricas.veces, 9); assert.equal(r.mejores[0].fecha, '2026-12-18');
  assert.equal(competenciaDe([chica.slice(0, 4)], { ahora: AHORA }).mejores.length, 0, 'con pocas publicaciones no se sabe qué es normal');
  assert.equal(publicacionesDe([{ taken_at: hace(3), like_count: 9 }], 'x').length, 0, 'sin liga no entra');
  assert.deepEqual(cuando([{ fecha: new Date('2026-12-19T03:00:00Z'), veces: 2 }], { minimo: 1 }), { dias: [{ que: 'viernes', veces: 2, de: 1 }], horas: [{ que: 'noche', veces: 2, de: 1 }] }, 'hora de Mérida');
});
const ad = (id, dias, x = {}) => ({ ad_archive_id: id, page_name: `Página ${id}`, start_date: hace(dias), is_active: true, collation_count: 1, snapshot: { body: { text: 'El mejor café de Mérida te espera en la mañana' } }, ...x });
test('anuncios: los que más duran, del giro y de la ciudad', () => {
  const l = [ad('1', 30), ad('2', 100), ad('3', 40, { collation_count: 5 }), ad('4', 10), ad('5', 300, { snapshot: { body: { text: 'Café de olla en Monterrey todos los días' } } }), ad('6', 300, { snapshot: { body: { text: 'Taller mecánico en Mérida, afinación completa' } } }), ad('7', 300, { is_active: false }), ad('2', 100)];
  const r = anunciosDe(l, { giro: cafe, ahora: AHORA });
  assert.deepEqual(r.map((x) => [x.url.split('=')[1], x.metricas.dias_activo]), [['3', 40], ['2', 100], ['1', 30]]);
  assert.ok(r.every((x) => ligaBuena('meta_ads', x.url)));
  assert.equal(anunciosDe([ad('8', 50, { snapshot: { body: { text: 'Café en Mérida, Venezuela, con envío' } } })], { giro: cafe, ahora: AHORA }).length, 0, 'la otra Mérida no');
  const ajenos = ['Masaje y café para dos personas en Mérida', 'Locales comerciales para tu cafetería al norte de Mérida', 'Terrenos con casa club, gimnasio y cafetería en Mérida', 'Mobiliario para la terraza de tu cafetería en Mérida', 'Panadería por mayoreo para tu cafetería en Mérida'];
  assert.equal(anunciosDe(ajenos.map((t, i) => ad(`9${i}`, 90, { snapshot: { body: { text: t } } })), { giro: cafe, ahora: AHORA }).length, 0, 'nombrar una cafetería no es ser una');
});
const tt = (id, dias, digg, x = {}) => ({ aweme_info: { aweme_id: id, create_time: hace(dias), desc: 'así se hace el latte en la cafeteria', author: { unique_id: `u${id}` }, statistics: { digg_count: digg, comment_count: 1, share_count: 1, play_count: 1 }, ...x } });
test('virales: de esta semana, del giro, uno por cuenta y de las dos redes', () => {
  const reels = [{ shortcode: 'r1', url: 'https://www.instagram.com/reel/r1/', caption: 'café frío', taken_at: hace(2), like_count: 900, comment_count: 3, owner: { username: 'a' } }];
  const r = viralesDe({ reels, tiktoks: [tt('11', 1, 9000), tt('12', 2, 8000), tt('13', 20, 99999), tt('14', 1, 20), tt('15', 1, 9999, { desc: 'mi gato' }), tt('16', 1, 7000, { author: { unique_id: 'u11' } })] }, { giro: cafe, ahora: AHORA });
  assert.deepEqual(r.map((x) => x.url), ['https://www.tiktok.com/@u11/video/11', 'https://www.instagram.com/reel/r1/', 'https://www.tiktok.com/@u12/video/12']);
});
test('semana de lunes a domingo y mes, en hora de Mérida', () => {
  assert.equal(semanaDe(new Date('2026-12-28T05:00:00Z')), '2026-W52'); assert.equal(semanaDe(new Date('2026-12-28T07:00:00Z')), '2026-W53');
  assert.equal(semanaDe(new Date('2027-01-05T18:00:00Z')), '2027-W01'); assert.equal(mesDe(new Date('2027-01-01T05:00:00Z')), '2026-12');
});
test('consultas: cuenta lo cobrado, respeta el tope y sin crédito se detiene', async () => {
  const res = (status, j) => ({ ok: status < 400, status, json: async () => j }), notas = [], urls = [];
  let sig = res(200, { credits_remaining: 41, credits_charged: 1, items: [] });
  const sc = cliente({ clave: 'x', quedan: 2, anotar: async (n) => notas.push(n), fetchFn: async (u) => { urls.push(String(u)); return sig; } });
  await sc.pedir('/v2/instagram/user/posts', { handle: 'a' }); assert.equal(sc.saldo(), 41);
  sig = res(500, { message: 'x' }); await assert.rejects(sc.pedir('/v2/instagram/user/posts'), /500/); assert.deepEqual(notas, [1], 'lo que falla no se cobra');
  sig = res(402, { message: 'Out of credits' }); await assert.rejects(sc.pedir('/v2/instagram/user/posts'), SinCredito);
  sig = res(200, {}); await sc.pedir('/v2/instagram/user/posts'); await assert.rejects(sc.pedir('/v2/instagram/user/posts'), SinPresupuesto);
  assert.equal(urls.length, 4, 'al llegar al tope ya no pregunta'); assert.ok(!urls.some((u) => /x-api-key|clave/.test(u)));
});
const H = [{ id: 'h1', tipo: 'viral', red: 'tiktok', autor: 'cafe.luna', url: 'u', texto: 'tres errores que cometes cuando preparas tu café en casa', metricas: {} }, { id: 'h2', tipo: 'anuncio', red: 'meta_ads', autor: 'Tostador Maya', url: 'u', texto: 'Ven por tu latte', metricas: {} }];
const F = (x = {}) => ({ nombre: 'La duda resuelta', gancho: 'Abre con [una duda de sus clientes] en pantalla', pasos: ['Muestra [su platillo] y responde', 'Cierra con una invitación'], ritmo: 'medio', angulos: ['pregunta'], con_fotos: true, evidencias: ['h1', 'h2'], por_que: 'Las dos abren con una duda', ...x });
test('fórmulas: solo la forma, con hallazgos que existen y sin copiar', async () => {
  const pedir = async () => ({ data: { formulas: [F(), F({ nombre: 'Baile', con_fotos: false }), F({ nombre: 'Sin prueba', evidencias: ['h9'] }), F({ nombre: 'Copia', gancho: 'Di errores que cometes cuando preparas tu bebida' }), F({ nombre: 'Precio', pasos: ['Pon el combo de $99', 'Cierra'] }), F({ nombre: 'Como Tostador Maya' }), F()] } });
  const r = await sacarFormulas(H, { giro: cafe, tipo: 'semana', prefijo: 'cafeteria-2026-W52', pedir });
  assert.deepEqual(r.formulas.map((f) => [f.id, f.nombre, f.cuentas]), [['cafeteria-2026-W52-1', 'La duda resuelta', 2]]);
  for (const x of [/Baile: no sale con fotos/, /Sin prueba: no cita/, /Copia: copia "/, /Precio: trae un precio/, /Maya: nombra a/, /repetida/]) assert.ok(r.rechazos.some((y) => x.test(y)), `${x} en ${r.rechazos}`);
});

test('fórmulas: las que copian se escriben otra vez; ni con una palabra cambiada pasan', async () => {
  const HH = [{ ...H[0], texto: 'Tu próximo brunch empieza con una reserva' }, { ...H[1], texto: 'Vamos? Enviar. Un lugar que parece sacado de una película' }], pedidos = [];
  const malas = [F(), F({ nombre: 'Brunch', gancho: 'Tu próximo [ocasión] empieza con una reserva' }), F({ nombre: 'Película', pasos: ['Un sitio que parece sacado de una película', 'Cierra'] }), F({ nombre: 'Vamos', gancho: 'Vamos? 🎄✨🎄✨' }), F({ nombre: 'Baile', con_fotos: false })];
  const pedir = async (o) => { pedidos.push(o.contenido); return { data: { formulas: pedidos.length === 1 ? malas : [F({ nombre: 'Brunch', gancho: 'Abre invitando a apartar mesa' }), F({ nombre: 'Vamos', gancho: 'Abre con una invitación de una sola palabra' })] } }; };
  const r = await sacarFormulas(HH, { giro: cafe, tipo: 'semana', prefijo: 'x', pedir });
  assert.deepEqual(r.formulas.map((f) => f.nombre).sort(), ['Brunch', 'La duda resuelta', 'Vamos']);
  assert.equal(pedidos.length, 2, 'una sola vuelta más'); const extra = pedidos[1].split('NO PASARON')[1];
  for (const x of ['Brunch', 'Película', 'Vamos']) assert.ok(extra.includes(x)); assert.ok(!extra.includes('Baile'), 'la que no sale con fotos no se repite');
  let n = 0; const cae = await sacarFormulas(HH, { giro: cafe, tipo: 'semana', prefijo: 'x', pedir: async () => { if (n++) throw new Error('caída'); return { data: { formulas: malas } }; } });
  assert.deepEqual(cae.formulas.map((f) => f.nombre), ['La duda resuelta'], 'si la segunda vuelta falla quedan las buenas');
});

test('fechas especiales: lo que salió de un evento o un descuento grande no es de todos los días', () => {
  const h = (id, texto) => ({ id, texto }), impala = h('h1', 'Tu cuenta a la mitad ✨ Ven a celebrar el 68 aniversario de Impala con un 50% de descuento'), normal = h('h2', 'Los domingos se hicieron para vivirlos sin prisa'), navidad = h('h3', 'Mándaselo a quien le debes un café 🎄');
  const H3 = [impala, normal, navidad], marca = (x) => especialDe(F(x), H3)?.es || null;
  assert.equal(marca({ evidencias: ['h1'] }), 'evento y descuento'); assert.equal(marca({ evidencias: ['h3'] }), 'evento'); assert.equal(marca({ evidencias: ['h2'] }), null);
  assert.equal(marca({ evidencias: ['h1', 'h2'] }), null, 'también se vio en una cualquiera'); assert.equal(marca({ evidencias: ['h1', 'h3'] }), 'evento y descuento');
  assert.equal(marca({ evidencias: ['h2'], nombre: 'Invitación a celebrar', gancho: 'Abre anunciando un aniversario' }), 'evento', 'la forma lo pide'); assert.equal(marca({ evidencias: ['h2'], pasos: ['Di la promoción del día', 'Cierra'] }), 'descuento'); assert.equal(marca({ evidencias: ['h2'], ocasion: 'evento' }), 'evento');
  for (const t of ['Café 100% de Chiapas con envío gratis', '10% de descuento los martes', 'café #navidad #cdmx', 'A mitad de camino entre tu casa y la oficina', 'Cosas bonitas para regalar', 'Abrimos todos los días']) assert.equal(picoDe({ texto: t }), null, t);
  for (const t of ['2x1 en tacos', 'Hoy regalamos un postre', 'cincuenta y 50 por ciento menos', 'Gran apertura', 'feliz nochebuena', 'Día de las Madres con nosotros']) assert.ok(picoDe({ texto: t }), t);
  assert.equal(marca({ evidencias: ['h2'], nombre: 'Viernes social', pasos: ['Muestra una reunión y celebración', 'Cierra'] }), null, 'la palabra suelta en un paso no lo vuelve de evento');
  assert.equal(picoDe({ texto: 'Abrimos domingos y días festivos' }), null); assert.ok(picoDe({ texto: 'Receta festiva' })); assert.equal(picoDe({ tipo: 'anuncio', texto: 'Rollos a tu gusto 🎅 y agua gratis' }), null); assert.ok(picoDe({ tipo: 'anuncio', texto: '2x1 en rollos 🎅' })); assert.ok(picoDe({ tipo: 'anuncio', texto: 'Aparta tu posada' }));
  assert.deepEqual(conMarca([F({ evidencias: ['h1'] }), F({ evidencias: ['h2'] })], H3).map((f) => Boolean(f.especial)), [true, false]);
});
test('cada idea especial entra en su fecha; la que vive de un descuento o de un aniversario se queda guardada', async () => {
  const { fechaDeIdea, leQueda, ofertaGrande } = await import('../src/mes/estudio/especial.js');
  const h = (id, texto, fecha = '2026-12-10') => ({ id, texto, fecha }), HH = [h('h1', 'Tu cuenta a la mitad ✨ 68 aniversario de Impala'), h('h2', 'Mándaselo a quien le debes un café 🎄'), h('h3', 'Receta festiva para compartir'), h('h4', 'Receta festiva para compartir', '2026-06-10'), h('h5', 'Aparta tu posada')];
  const de = (x) => fechaDeIdea(F(x), HH);
  // Las formas reales que quedaron guardadas el 26-dic-2026.
  assert.equal(de({ nombre: 'Invitación a celebrar', gancho: 'Abre anunciando una celebración especial en [un momento del día]', pasos: ['Muestra el nombre del evento o aniversario', 'Explica el beneficio para quien asista'], evidencias: ['h1'] }), null);
  assert.equal(de({ nombre: 'Coffee date navideño', evidencias: ['h2'] }), 'navidad'); assert.equal(de({ evidencias: ['h2'] }), 'navidad'); assert.equal(de({ evidencias: ['h3'] }), 'navidad', 'festiva y de diciembre'); assert.equal(de({ evidencias: ['h4'] }), null); assert.equal(de({ evidencias: ['h2', 'h5'] }), null, 'dos fiestas distintas: no se adivina');
  assert.equal(de({ nombre: 'Posada sabrosa', gancho: 'Abre vinculando el servicio con una celebración tradicional', evidencias: ['h2'] }), 'posadas'); assert.equal(de({ nombre: 'Preparación para ocasión especial', pasos: ['Identifica la ocasión (posada, reunión decembrina)', 'Invita'], evidencias: ['h5'] }), 'posadas');
  for (const gancho of ['Abre nombrando una escapadita para [un momento del día] o [una ocasión]', 'Abre presentando una hamburguesa inspirada en [una ocasión especial]', 'Abre declarando que [una festividad] también se vive en el lugar', 'Abre anunciando que se acerca [una temporada tradicional]']) assert.equal(de({ gancho, evidencias: ['h2'] }), 'cualquiera', gancho);
  assert.equal(de({ gancho: 'Abre presentando un cóctel inspirado en [una celebración ancestral]', evidencias: ['h2'] }), 'muertos'); assert.equal(de({ nombre: 'Cumpleaños infantil interactivo', evidencias: ['h2'] }), null);
  const o = (texto, tipo = 'promocion') => ({ tipo, texto }), dosPorUno = F({ nombre: '2x1 por día', gancho: 'Abre anunciando una promoción 2x1 activa en un día específico de la semana' }), conBebida = F({ nombre: 'Promoción con acompañamiento', gancho: 'Abre asociando [su platillo] con una bebida' });
  assert.ok(ofertaGrande(o('2x1 en tacos los martes'))); assert.ok(ofertaGrande(o('30% de descuento en pizzas'))); for (const x of [o('10% de descuento en café'), o('Café a $40', 'precio'), null]) assert.ok(!ofertaGrande(x));
  assert.ok(leQueda(dosPorUno, o('2x1 en tacos los martes'))); assert.ok(!leQueda(dosPorUno, o('2x1 en tacos'))); assert.ok(!leQueda(dosPorUno, o('30% de descuento los martes'))); assert.ok(leQueda(conBebida, o('30% de descuento en pizzas'))); { const impala = { ...conBebida, especial: 'evento y descuento' }; assert.ok(!leQueda(impala, o('2x1 en tacos los martes'))); assert.ok(leQueda(impala, o('50% por nuestro aniversario'))); } assert.ok(!leQueda(F({ nombre: 'Oferta digital', gancho: 'Abre anunciando una oferta en una plataforma de delivery' }), o('2x1 en tacos')));
});
test('la publicación de la fecha recibe su idea, sola y sin poder inventar un especial ni un descuento', async () => {
  const { escribir, revisar } = await import('../src/mes/guion.js'), { lista, marca, proximas } = await import('../src/mes/fechas_locales.js'), x = lista().find((y) => y.clave === 'amor-2027');
  assert.deepEqual(proximas('2026-12-27').map((y) => y.clave), ['reyes-2027', 'candelaria-2027', 'amor-2027', 'muertos-2027', 'posadas-2027', 'navidad-2027'], 'sin eventos de la ciudad'); assert.equal(proximas('2027-02-03')[0].clave, 'amor-2027');
  const idea = { id: 'cafeteria-2026-W52-3', nombre: 'Escapada', gancho: 'Abre nombrando una escapadita para [una ocasión]', pasos: ['Muestra el lugar', 'Invita'] }, fl = marca({ ...x, sale: '2027-02-11', vence: x.hasta, idea });
  assert.deepEqual(fl.fecha_local.idea, idea);
  const m = { nombre: 'Sol', giro: 'Cafetería', resenas: [], productos: [{ nombre: 'Café de especialidad' }], preguntas: [], publicaciones: [], direccion: {}, horarios: 'lunes: 8:00–22:00', fotos: ['1', '2'].map((id) => ({ id, que: 'x' })), formulas: [F({ id: 'f1' })], fecha_local: fl.fecha_local }; let c = '';
  const P = (texto, y = {}) => ({ angulo: 'fecha_local', tema: 'Amor y amistad', fuente: { cita: 'Se celebra con la pareja y también con los amigos' }, escenas: [{ foto: '1', pantalla: 'Una *escapadita*', voz: 'Una escapadita con tus amigos.' }, { foto: '2', pantalla: 'Con *café*', voz: 'Con un café de especialidad.' }], cta: { titulo: 'Ven por tu café', accion: 'Ven', voz: 'Aquí te esperamos.' }, texto: `${texto} Café de especialidad para compartir con calma y buena plática. #Café`, ...y });
  const buena = P('El Día del Amor y la Amistad es el 14 de febrero.');
  assert.deepEqual(revisar(buena, m), []);
  for (const [t, re] of [['Día del Amor y la Amistad con 2x1.', /promoción/], ['Día del Amor y la Amistad: tu cuenta a la mitad.', /promoción/], ['Día del Amor y la Amistad con nuestro menú especial.', /no está en los datos/], ['Día del Amor y la Amistad, edición limitada.', /no está en los datos/]]) assert.match(revisar(P(t), m).join(' | '), re, t);
  // Navidad: muchos cierran, así que nada de horario; y la rosca de Reyes no es otra fecha.
  const nav = { ...m, fecha_local: marca({ ...lista().find((y) => y.clave === 'navidad-2027'), sale: '2027-12-21', vence: '2027-12-25' }).fecha_local }, N = (t) => revisar(P(t, { fuente: { cita: 'Es el día del recalentado en familia' } }), nav).join(' | ');
  assert.equal(N('Navidad es el 25 de diciembre. Date una pausa antes de la fiesta.'), ''); assert.equal(N('Navidad es el 25 de diciembre. Aparta tu mesa antes del 25 de diciembre.'), ''); for (const t of ['Navidad: abrimos todos los días.', 'Navidad: de 8:00 a 10:00.', 'Navidad: te esperamos cuando se acabe el recalentado.', 'Navidad: aparta la mesa del 25.', 'Navidad: la comida del 25 se alarga aquí.']) assert.match(N(t), /no sabemos si ese día abre/, t);
  const rey = { ...m, fecha_local: marca({ ...lista().find((y) => y.clave === 'reyes-2027'), sale: '2027-01-04', vence: '2027-01-06' }).fecha_local }; assert.deepEqual(revisar(P('El 6 de enero es Día de Reyes y hay rosca de Reyes en familia.', { fuente: { cita: 'En México se parte la rosca en familia' } }), rey), []);
  let cn = ''; await escribir(nav, { cuantas: 1, vueltas: 1, pedir: async (o) => { cn ||= o.contenido; return { data: { publicaciones: [] } }; } }); assert.match(cn, /OJO CON ESTA FECHA\nNo sabemos si el 25 de diciembre abre/);
  const r = await escribir(m, { cuantas: 1, comprueba: async (l) => ({ buenas: l, rechazos: [] }), pedir: async (o) => { c ||= o.contenido; return { data: { publicaciones: [structuredClone(buena)] } }; } });
  assert.match(c, /IDEA PARA ESTA PUBLICACIÓN[^]*escapadita[^]*No lleva precios, descuentos, regalos ni promociones/); assert.doesNotMatch(c, /FÓRMULAS QUE FUNCIONAN/); assert.equal(r.publicaciones[0].formula, idea.id);
});
test('fórmulas: si la IA contesta vacío se le pide una vez más, y las de diario van primero', async () => {
  let n = 0; const HH = [{ ...H[0], texto: 'Ven a nuestro aniversario con 50% de descuento' }, H[1]];
  const r = await sacarFormulas(HH, { giro: cafe, tipo: 'semana', prefijo: 'x', pedir: async (o) => { if (!n++) return { data: { formulas: [] } }; assert.match(o.contenido, /lista vacía/); return { data: { formulas: [F({ nombre: 'Del pico', evidencias: ['h1'] }), F({ nombre: 'De diario', evidencias: ['h2'] })] } }; } });
  assert.equal(n, 2); assert.deepEqual(r.formulas.map((f) => f.nombre), ['De diario', 'Del pico']);
});
test('nunca un descuento que el negocio no confirmó, tampoco dicho con palabras', () => {
  const p = (voz, x = {}) => ({ angulo: 'producto', texto: 'El pan de la casa.', escenas: [{ voz, pantalla: 'x' }], cta: { voz: 'Ven' }, fuente: { cita: 'x' }, ...x }), mal = (v, ofertas = []) => revisarOferta(p(v), { ofertas }, v);
  for (const t of ['Hoy tu cuenta a la mitad', 'Cincuenta por ciento menos', 'Llévatelo a mitad de precio', 'Con precio especial', 'Te ahorras la mitad', 'El segundo va por nuestra cuenta', 'Dos por uno en lattes', '50% en toda la cuenta', 'Te regalamos el postre', 'Celebra con descuento']) assert.ok(mal(t).length, t);
  for (const t of ['A mitad de la tarde se antoja', 'Cien por ciento artesanal', 'Una mesa para dos por la tarde', 'El café de siempre', 'La mitad de la mesa pide pan']) assert.deepEqual(mal(t), [], t);
  const o = [{ tipo: 'promocion', texto: '30% de descuento en pan los martes' }], de = (v) => revisarOferta(p(v, { angulo: 'promocion', fuente: { cita: '30% de descuento en pan' }, texto: v }), { ofertas: o }, v);
  assert.deepEqual(de('30% de descuento en pan los martes'), []); assert.deepEqual(de('treinta por ciento de descuento en pan los martes'), []); assert.ok(de('cincuenta por ciento de descuento en pan los martes').some((x) => /50%/.test(x)));
});

const m = { nombre: 'Café Sol', giro: 'cafetería', ciudad: 'Mérida', bio: '', diferenciador: 'El pan hecho en casa', historia: '', calificacion: 4.6, total_resenas: 100, productos: [{ nombre: 'Latte' }], resenas: [], preguntas: [], horarios: '', direccion: { calle: 'Calle 60', colonia: 'Centro', ciudad: 'Mérida' }, contacto: '@cafesol', publicaciones: [],
  fotos: [1, 2, 3, 4, 5, 6].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, que: `foto ${i}` })) };
const L = 'abcdefghij', pz = (k, x = {}) => ({ angulo: 'producto', tema: `pan ${L[k]}`, fuente: { cita: 'El pan hecho en casa' }, escenas: [{ foto: '1', pantalla: `El pan ${L[k]}`, voz: `El pan de la casa se nota ${L[k]}.` }, { foto: '2', pantalla: 'Hecho aquí', voz: `Lo hacemos cada mañana ${L[k]}.` }], cta: { titulo: 'Ven a probarlo', accion: 'Escríbenos', voz: 'Escríbenos y te esperamos.' },
  texto: `${L[k].repeat(6)} Hay cafés que se recuerdan por el pan que sirven con ellos.\n\nEl nuestro lo hacemos en casa y se nota desde la primera mordida. #cafe #merida`, ...x });
const correr = async (formulas) => {
  let k = 0; const pedidos = [];
  const x = await escribir({ ...m, ...(formulas ? { formulas } : {}) }, { cuantas: 5, ahora: AHORA, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { pedidos.push(o); return { data: { publicaciones: [pz(k++, { formula: k === 1 ? 'inventada' : 'f1' })] } }; } });
  return { x, pedidos };
};
test('en una fiesta, "el café lo ponemos nosotros" suena a regalo y no pasa; "ponemos la mesa", sí', async () => {
  const { lista, revisarLocal } = await import('../src/mes/fechas_locales.js'), x = lista().find((y) => y.clave === 'reyes-2027'), P = { angulo: 'fecha_local', escenas: [], cta: {} }, de = (t) => revisarLocal(x, P, `Día de Reyes. ${t}`).join(' | ');
  for (const t of ['El café lo ponemos nosotros', 'Nosotros ponemos el café y la mesa', 'nosotros te ponemos los tacos', 'Las papas las ponemos nosotros']) assert.match(de(t), /va gratis/, t);
  for (const t of ['Nosotros ponemos la mesa', 'Nosotros ponemos la otra parte del plan', 'La mesa la ponemos nosotros', 'Nosotros ponemos el lugar', 'Le ponemos queso a todo']) assert.equal(de(t), '', t);
});
test('sin estudio, las publicaciones se piden exactamente como siempre', async () => {
  const { pedidos } = await correr(null), vacias = (await correr([])).pedidos;
  assert.deepEqual(vacias.map((o) => o.contenido), pedidos.map((o) => o.contenido));
  assert.ok(pedidos.every((o) => !/FÓRMULAS/.test(o.contenido) && !o.schema.properties.publicaciones.items.properties.formula));
  assert.equal(textoFormulas([]), '');
});
test('con estudio, usa la fórmula del giro a lo más tres veces y no acepta claves inventadas', async () => {
  const f = { id: 'f1', ...F() }, { x, pedidos } = await correr([f]);
  assert.match(pedidos[0].contenido, /FÓRMULAS QUE FUNCIONAN EN SU GIRO[\s\S]*f1 · La duda resuelta/);
  assert.deepEqual(pedidos[0].schema.properties.publicaciones.items.properties.formula.enum, ['', 'f1']);
  assert.deepEqual(x.publicaciones.map((p) => p.formula), [undefined, 'f1', 'f1', 'f1', undefined]);
  assert.ok(!/f1 ·/.test(pedidos.at(-1).contenido), 'ya usada tres veces, no se ofrece más');
});
