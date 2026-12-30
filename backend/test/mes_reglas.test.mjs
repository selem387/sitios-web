// Las reglas que salieron de la revisión de las 30 de un salón (mes/reglas.js) y las de los letreros sobre caras (mes/caras.js), 30-dic-2026.
// Los casos son los guiones que de verdad fallaron y los que pasaron: si una regla deja de verlos, o empieza a rechazar los buenos, aquí se ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as R from '../src/mes/reglas.js';
import * as C from '../src/mes/caras.js';
import { escribir, instruccionesDe, noPasa } from '../src/mes/guion.js';
import { noSirve } from '../src/mes/ideas.js';
import { armarPieza, FORMATOS, letrerosFuera, repartir } from '../src/mes/plantillas.js';

const SALON = { belleza: true, resenas: [{ nombre: 'Lidia Pech' }, { nombre: 'Tania' }, { nombre: 'Anna' }] };
const pub = (voces, x = {}) => { const [cierre] = voces.splice(-1); return { angulo: 'producto', tema: 'x', fuente: { cita: 'Corte de cabello' }, escenas: voces.map((voz, i) => ({ foto: String(i + 1), pantalla: 'Un *título*', voz })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: cierre }, texto: 'x', ...x }; };
const FALLARON = [
  ['los', ['Lidia fue por keratina espejo y corte de dama.', 'Lo escribió ella, tal cual, después de su visita.', 'Cuéntanoslos por mensaje y te explicamos antes de agendar.', 'Agenda tu cita.']],
  ['empieza', ['Y te digo quién eres. Va con cariño, eh.', 'Eres de las que traen la captura del tono que quieren.', 'Agenda tu cita.']],
  ['empieza', ['Así se va acomodando el color, mientras tú estás sentada viendo el espejo.', 'Agenda tu cita.']],
  ['ella', ['Corte, nanoplastia y tratamiento. Se pueden pedir juntos.', 'Ella llevaba siete años sin cortarse el cabello, por miedo.', 'Agenda tu cita.']],
  ['empieza', ['Ese día cerramos a las 10 de la noche.', 'Agenda tu cita.']],
  ['pedazo', ['Abrimos a las 11:30 de la mañana, no antes.', 'De la tarde. Es el día que cerramos más temprano.', 'Agenda tu cita.']],
  ['pedazo', ['El sábado cerramos a las diez.', 'O para un día cualquiera, como tú quieras.', 'Agenda tu cita.']],
  ['empieza', ['Haz esto y llegas con todo listo.', 'Agenda tu cita.']],
  ['pedazo', ['Tres cosas para tu primera visita.', 'Del corte o del tono que traes guardado en el celular.', 'Agenda tu cita.']],
  ['empieza', ['Sí, y son seis servicios, todos para el cabello.', 'Agenda tu cita.']],
  ['empieza', ['Esa que tienes guardada en el celular: mándanosla por mensaje antes de venir.', 'Agenda tu cita.']],
  ['"la"', ['Otra vez viendo tonos en el celular y todavía no me decido.', 'El rojo me encanta, nada más que me da un poco de miedo.', 'Nos la mandas y aquí platicamos tu color antes de empezar.', 'Agenda tu cita.']],
  ['cuáles dos', ['El tono es igual en los dos. Lo que cambia es el corte.', 'Agenda tu cita.']],
  ['pedazo', ['Anna escribió una reseña.', 'Su silla de lavado te hace masaje mientras te lavan el cabello.', 'Y del color. Pero el sillón se ganó su propio renglón.', 'Agenda tu cita.']],
];
const PASARON = [
  ['Tú ves el espejo. Nosotros estamos trabajando justo detrás de ti.', 'Antes de empezar nos dices cómo lo quieres, o nos mandas una foto.', 'Aunque no lo estés viendo, seguimos con lo tuyo.', 'Manda tu foto y lo platicamos.'],
  ['Aquí también peinamos para un día cualquiera, sin fiesta de por medio.', 'Un día normal también cuenta para llegar peinada.', 'Y todo empieza aquí, en los sillones de lavado.', 'Cuéntanos qué traes en mente y agendamos.'],
  ['Tania nos contó que le daba muchísimo miedo que se lo dejaran mal.', 'Se hizo corte, nanoplastia y tratamiento, y así lo contó ella.', 'Sus palabras: qué buena decisión tomé. Nosotros solo las guardamos.', 'Cuéntanos qué te da miedo y lo hablamos antes de empezar.'],
  ['Te sientas en la silla y no sabes cómo pedir el corte que traes en la cabeza.', 'Con tus palabras basta: el largo, el fleco, lo que no quieres que pase.', 'Y si una imagen lo dice mejor, mándala antes de tu cita y la vemos contigo.', 'Con eso nos entendemos.'],
  ['Cambiar de salón da desconfianza, y por eso abres Google antes de escribir.', 'Tenemos 4.9 estrellas con 157 reseñas de gente que ya se sentó aquí.', 'Esas palabras no las escribimos nosotros: cada quien contó cómo le fue.', 'Y decides tú, con calma.'],
  ['Entre semana cerramos a las nueve de la noche, así que sí alcanzas.', 'Agenda en la tarde y vienes saliendo de la oficina.', 'Estamos en Plaza Benedetta 31, local 15, en Caucel, Mérida.', 'Dinos a qué hora sales y vemos tu cita.'],
  ['¿Y si la cena viniera con vista al parque?', 'Hay alguien que siempre dice: solo un café.', 'Regresa por él antes de que se enfríe.', 'Te esperamos.'],
];
test('la voz se entiende con los ojos cerrados: las que daban por leída la pantalla no pasan; las buenas, sí', () => {
  for (const [que, v] of FALLARON) assert.match(R.vozSola(pub([...v]), SALON).join(' | '), new RegExp(que), v[0]);
  for (const v of PASARON) assert.deepEqual(R.vozSola(pub([...v]), SALON), [], v[0]);
});
test('una idea que ya salió no se cuenta otra vez con otras palabras, ni sale siempre de la misma frase, ni pide siempre lo mismo', () => {
  const doce = pub(['Son seis servicios, todos para el cabello.', 'Corte de cabello y diseño de color, esos dos se ven aquí.', 'Nanoplastia, keratina espejo, tratamiento capilar y peinado.', 'Escríbenos.'], { tema: 'los seis servicios' });
  const trece = pub(['El corte es uno de seis servicios de cabello que hacemos.', 'Nanoplastia, keratina espejo, tratamiento capilar y peinado también.', 'Ven.'], { tema: 'solo cortan' });
  assert.match(R.repetida(trece, [doce]).join(), /repite la idea de otra \("los seis servicios"\)/); assert.deepEqual(R.repetida(pub([...PASARON[4]]), [doce, trece]), []);
  const tono = (k, angulo = 'producto') => pub([`Frase número ${'abcdef'[k]} que no se parece.`, `Cierra ${'abcdef'[k]}.`], { angulo, fuente: { cita: 'Manda una foto del tono que buscas' } });
  assert.match(R.repetida(tono(2), [tono(0), tono(1)]).join(), /ya hay 2 que salen de/); assert.deepEqual(R.repetida(tono(2), [tono(0)]), []); assert.deepEqual(R.repetida(tono(2, 'etiqueta'), [tono(0), tono(1)]), [], 'una etiqueta no trata de su cita');
  const foto = (k) => pub([`Algo distinto ${'abcdef'[k]}.`, ['Manda tu foto y lo platicamos.', 'Mándanos la foto que guardaste.', 'Trae tus fotos.', 'Mándanos una captura del tono.', 'Envíanos la foto y agendamos.'][k]], { fuente: { cita: `cita ${k}` } });
  const cuatro = [0, 1, 2, 3].map(foto); assert.match(R.repetida(foto(4), cuatro).join(), /ya hay 4 que piden mandar una foto/); assert.deepEqual(R.repetida(foto(3), cuatro.slice(0, 3)), []);
  const cierra = (k) => pub([`Otra cosa ${'abc'[k]}.`, 'Escríbenos y agenda tu cita.'], { fuente: { cita: `c${k}` } }); assert.match(R.repetida(cierra(2), [cierra(0), cierra(1)]).join(), /cierran con esa misma frase/);
});
test('lo que salió en los 19 textos siguientes: cuentas con horarios, tres amigas etiquetadas, faltas y un servicio del que solo se sabe el nombre', () => {
  const de = (v, mas = {}) => R.reglas(pub(v, mas), { resenas: [] }, { previas: mas.previas || [] }).join(' | ');
  assert.match(de(['El sábado cerramos a las diez de la noche, dos horas después que entre semana.', 'Agenda.']), /hace la cuenta/); assert.doesNotMatch(de(['Llega dos horas antes de tu fiesta y te peinamos.', 'Agenda.']), /cuenta/);
  assert.match(de(['Etiqueta a quien aconseja.', 'Etiquétala y escríbennos para agendar.']), /escríbennos/); assert.match(de(['Ven a vernos y conócenos el salón.', 'Agenda.']), /conócenos el/); assert.doesNotMatch(de(['Escríbenos, conócenos y pregúntanos.', 'Dinos.']), /mal escrito/);
  const et = (k) => pub([`Una amiga ${k}.`, 'Agenda.'], { angulo: 'etiqueta', tema: `amiga ${k}`, fuente: { cita: k } }); assert.match(R.repetida(et('c'), [et('a'), et('b')]).join(), /ya hay 2 que piden etiquetar/); assert.deepEqual(R.repetida(et('c'), [et('a')]), []);
  const nano = (angulo) => R.sinRespuesta(pub(['La nanoplastia se hace aquí en el salón.', 'Escríbenos.'], { angulo, fuente: { cita: 'nanoplastia y tratamiento' }, texto: 'Si te da curiosidad, escríbenos y te explicamos en qué consiste.' })).join(); assert.match(nano('servicio'), /solo se sabe el nombre/); assert.equal(nano('resena'), '');
});
test('una lista nombra tres cosas y otra puede contar una de ellas a fondo; dos listas iguales, no', () => {
  const lista = pub(['Tres cosas de George Márquez Salón que quizá no sabías.', 'Para el diseño de color, mándanos la foto del tono que buscas.', 'El sábado cerramos a las diez de la noche.', 'Los sillones de lavado tienen masaje integrado mientras te lavan el cabello.', 'Cuéntanos cuál te sorprendió y agendamos tu cita.'], { angulo: 'lista', tema: 'Tres cosas del salón' });
  const masaje = pub(['En George Márquez Salón los sillones de lavado tienen masaje integrado.', 'Te recuestas y mientras te lavan el cabello el sillón trabaja la espalda.', 'Agenda tu cita por mensaje.'], { tema: 'El sillón de lavado' });
  const de = { de: 'George Márquez Salón' }; assert.deepEqual(R.repetida(masaje, [lista], de), []); assert.match(R.repetida(masaje, [{ ...lista, angulo: 'producto' }], de).join(), /repite la idea/); assert.match(R.repetida({ ...lista, tema: 'otra' }, [lista]).join(), /repite la idea/);
});
test('lo que no pasó se le dice al que escribe, para que no lo proponga otra vez', async () => {
  const m = { ...SALON, nombre: 'Luna', giro: 'Salón de belleza', productos: [], publicaciones: [], preguntas: [], resenas: [], fotos: [{ id: '1', nombre: 'a', que: 'b' }], direccion: {}, horarios: null }, vio = [];
  const pedir = async (o) => { vio.push(o.contenido); return { data: { publicaciones: [{ angulo: 'producto', tema: `El masaje ${vio.length % 2}`, fuente: { cita: 'x' }, texto: 'x', escenas: [{ foto: '9', pantalla: 'x', voz: 'x' }], cta: { titulo: 'x', accion: 'x', voz: 'x' } }] } }; };
  const r = await escribir(m, { cuantas: 1, pedir, vueltas: 4, rechazadas: ['El horario del domingo: repite la idea de otra'], comprueba: async (l) => ({ buenas: l, rechazos: [] }) });
  assert.equal(r.publicaciones.length, 0); assert.match(vio[0], /NO PASARON[^\n]*\n- El horario del domingo: repite/); assert.doesNotMatch(vio[0], /El masaje/); assert.equal(vio[3].match(/^- El masaje/gm).length, 2, 'cada idea una sola vez'); assert.ok(r.rechazos.every((x) => !/domingo/.test(x)));
  let k = 0; vio.length = 0; await escribir(m, { cuantas: 1, pedir, vueltas: 6, parar: () => (++k > 2 ? 'pasó de su tope' : null), comprueba: async (l) => ({ buenas: l, rechazos: [] }) }); assert.equal(vio.length, 2, 'el tope se mira en cada vuelta');
});
test('las dos de una misma promoción dicen sus mismos datos; fuera de ellos, tampoco se copian', () => {
  const o = 'Café + pan por $80, martes, miércoles y jueves de 7:30 AM a 3:00 PM.', una = (...v) => pub(v, { angulo: 'promocion', fuente: { cita: 'Café + pan' } }), m = { resenas: [], ofertas: [{ texto: o }] };
  const uno = una('Café con pan por ochenta pesos, martes, miércoles y jueves.', 'Desde las siete y media hasta las tres. Tráete un libro.'), dos = una('Martes, miércoles y jueves: café con pan por ochenta pesos.', 'La mesa del balcón te queda perfecta.');
  assert.deepEqual(R.reglas(dos, m, { previas: [uno] }).filter((x) => /repite/.test(x)), []);
  const larga = ['Sofía llega temprano, pide bolillo recién horneado y conversa largo rato junto a la ventana.', 'Luego camina despacio hacia su oficina.']; assert.match(R.reglas(una(...larga), m, { previas: [una(...larga)] }).join(), /repite la idea/);
});
test('una reseña se cita, no se deduce; tampoco se compara con otros ni se asegura que dos fotos sean lo mismo', () => {
  for (const t of ['Se hizo las tres cosas en la misma visita', 'Todo en la misma cita', 'Anna escribió, y no era sobre el corte', 'Para ella las dos partes importaron igual', 'Somos los que cerramos más tarde', 'Cerramos más tarde que los demás', 'El tono es el mismo en los dos', 'El mismo rojo en cortito']) assert.match(R.deduce({}, t).join(), /nadie dijo/, t);
  for (const t of ['Tania se hizo corte y tratamiento', 'El sábado cerramos a las diez', 'Lidia escribió dos cosas', 'La misma silla de siempre']) assert.deepEqual(R.deduce({}, t), [], t);
  assert.deepEqual(R.deduce({}, 'Todo en la misma cita', 'Hacemos corte y color en la misma cita'), [], 'si los datos lo dicen, sí');
});
test('una pregunta que solo se contesta escribiendo no es una publicación', () => {
  const p = pub(['Oíste la palabra nanoplastia y te quedaste igual que antes.', 'Escríbenos y te explicamos en qué consiste.', 'Puedes preguntar con calma y sin pena.', 'Te lo explicamos por mensaje.']);
  assert.match(R.sinRespuesta(p).join(), /no contesta nada/); assert.deepEqual(R.sinRespuesta(pub([...PASARON[0]])), []);
  for (const c of ['Escríbenos y te explicamos en qué consiste', 'Pregúntanos cómo se hace y cuánto tarda.', 'Cuéntanos cómo está tu cabello y te decimos cuál']) assert.ok(R.soloManda(c), c);
  for (const c of ['Dinos cómo lo quieres o manda una foto', 'Los sillones de lavado tienen masaje integrado', 'Escribió que quedó encantada']) assert.ok(!R.soloManda(c), c);
  const m = { ...SALON, nombre: 'Luna', giro: 'Salón de belleza', productos: [], publicaciones: [], preguntas: [{ pregunta: '¿Qué es la nanoplastia?', respuesta: 'Escríbenos y te explicamos en qué consiste' }], resenas: [], fotos: [{ id: '1', nombre: 'a', que: 'b' }, { id: '2', nombre: 'c', que: 'd' }], direccion: {} };
  assert.match(noSirve({ angulo: 'pregunta_frecuente', tema: 'nanoplastia', idea: 'qué es', concreto: 'nanoplastia', cita: 'te explicamos en qué consiste', fotos: [] }, m).join() + noSirve({ angulo: 'pregunta_frecuente', tema: 'nanoplastia', idea: 'qué es', concreto: 'nanoplastia', cita: 'Escríbenos y te explicamos en qué consiste', fotos: [] }, m).join(), /no da ningún dato/);
});
test('los hashtags llevan sus acentos y su ñ, y no anuncian un servicio que no tienen', () => {
  assert.equal(R.conAcentos('Hola #Merida #DisenoDeColor #corte #MERIDA', 'Diseño de color y corte en Mérida'), 'Hola #Mérida #DiseñoDeColor #corte #MÉRIDA'); assert.equal(R.conAcentos('Vamos a Merida #merida', 'Mérida'), 'Vamos a Merida #mérida');
  const p = pub([...PASARON[0]], { texto: 'Hola #Mechas #Mérida' }); assert.match(R.reglas(p, SALON, { datos: 'corte de cabello' }).join(), /#mechas/); assert.deepEqual(R.reglas(p, SALON, { datos: 'corte y mechas' }), []); assert.deepEqual(R.reglas(p, { resenas: [] }, { datos: '' }), []);
});
test('los guiones aprobados a mano, que son los buenos, casi todos pasan: las reglas no rechazan por rechazar', async () => {
  let mal = 0, total = 0; const dir = new URL('../src/mes/escritos/', import.meta.url);
  for (const f of await fs.readdir(dir)) { const l = JSON.parse(await fs.readFile(new URL(f, dir), 'utf8')); l.forEach((p, i) => { total++; if (R.reglas(p, { resenas: [] }, { previas: l.slice(0, i) }).length) mal++; }); }
  assert.equal(total, 150); assert.ok(mal <= 12, `rechaza ${mal} de ${total}`);
});
test('valen para todas las publicaciones nuevas, de comida o de belleza: se le dicen a quien escribe y se comprueban en cada una', async () => {
  for (const m of [{}, { belleza: true }]) for (const re of [/se entiende sola, con los ojos cerrados/, /no se interpreta/, /No te compares con otros negocios/, /no es una respuesta/, /no repite la idea de otra/, /llevan sus acentos/]) assert.match(instruccionesDe(m), re);
  const m = { nombre: 'Burger Sol', giro: 'hamburguesas', bio: '', diferenciador: 'El pan hecho en casa', historia: '', productos: [{ nombre: 'Papas gajo' }], resenas: [], preguntas: [], horarios: '', direccion: { ciudad: 'Mérida' }, publicaciones: [], fotos: [1, 2, 3].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, que: '' })) };
  const una = (voz, k) => ({ angulo: 'producto', tema: `pan ${k}`, fuente: { cita: 'El pan hecho en casa' }, escenas: [{ foto: '1', pantalla: `El pan ${k}`, voz }, { foto: '2', pantalla: 'De la casa', voz: 'Las papas gajo lo acompañan bien.' }], cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Te esperamos.' }, texto: `${k} Hay hamburguesas que se recuerdan por la carne y la nuestra también se recuerda por el pan, que es de casa. #merida` });
  assert.match(noPasa(una('Sí, y es de la casa.', 'uno'), m).join(), /no se entiende sin ver la pantalla/);
  const pedidos = [], r = await escribir(m, { cuantas: 1, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { pedidos.push(o.contenido); return { data: { publicaciones: [una(pedidos.length === 1 ? 'Sí, y es de la casa.' : 'El pan de la casa se nota al partirlo.', 'uno')] } }; } });
  assert.equal(pedidos.length, 2); assert.match(pedidos[1], /ERRORES DE LA TANDA ANTERIOR[\s\S]*no se entiende sin ver la pantalla/); assert.match(r.publicaciones[0].texto, /#mérida/);
});

/* ---------------- Letreros sobre caras ---------------- */
const CERCA = { id: '1', url: 'https://x.mx/1.jpg', cara: { arriba: 0.12, abajo: 0.6 }, ancho: 900, alto: 1200 }, LEJOS = { id: '2', url: 'https://x.mx/2.jpg', cara: { arriba: 0.1, abajo: 0.28 }, ancho: 900, alto: 1200 }, SIN = { id: '3', url: 'https://x.mx/3.jpg', cara: null, ancho: 900, alto: 1200 };
const con = (ids, t = '¿Aquí solo cortan?') => ({ escenas: ids.map((foto) => ({ foto, pantalla: t, voz: 'Una frase cualquiera.' })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Te esperamos.' } });
test('se pregunta una vez dónde queda la cara en cada foto; lo que no se contesta se pregunta después', async () => {
  const fotos = [{ id: '1', url: 'a' }, { id: '2', url: 'b' }, { id: '3', url: 'c' }, { ...SIN, id: '4' }], pidio = [];
  const pedir = async (o) => { pidio.push(o); return { data: { fotos: [{ id: '1', hay: true, arriba: 10, abajo: 45 }, { id: '2', hay: false, arriba: 0, abajo: 0 }] } }; };
  assert.equal(await C.verCaras(fotos, { pedir, medir: async () => ({ ancho: 800, alto: 1000 }) }), 3); assert.deepEqual([fotos[0].cara, fotos[0].alto, fotos[1].cara, fotos[2].cara], [{ arriba: 0.1, abajo: 0.45 }, 1000, null, undefined]);
  assert.equal(await C.verCaras(fotos, { pedir }), 1); assert.equal(pidio[1].contenido.filter((x) => x.type === 'image').length, 1);
  assert.deepEqual(C.franja({ hay: true, arriba: 120, abajo: 480 }), { arriba: 0.12, abajo: 0.48 }); assert.deepEqual(C.franja({ hay: true, arriba: 0.5, abajo: 0.2 }), { arriba: 0.2, abajo: 0.5 }); assert.equal(C.franja({ hay: true, arriba: 'x', abajo: 3 }), null);
});
test('dónde está la cara se entiende aunque la lista llegue como texto o numerada a su manera; si no se entiende, se dice y no se pregunta sin fin', async () => {
  const l = [{ id: 'x', hay: true, arriba: 10, abajo: 45 }, { id: 'y', hay: false, arriba: 0, abajo: 0 }], ve = async (data, veces = 1) => { const fotos = [{ id: '990', url: 'a' }, { id: '991', url: 'b' }], dice = []; let k = 0; for (let i = 0; i < veces; i++) await C.verCaras(fotos, { pedir: async () => { k++; return { data }; }, medir: async () => ({ ancho: 8, alto: 9 }), log: (t) => dice.push(t) }); return { caras: fotos.map((f) => f.cara), k, dice }; };
  const con = (a, b) => [{ ...l[0], id: a }, { ...l[1], id: b }], bien = [{ arriba: 0.1, abajo: 0.45 }, null];
  for (const d of [{ fotos: con('990', '991') }, { fotos: JSON.stringify(con('Foto 990', 'Foto 991')) }, con('990', '991'), { fotos: con('1', '2') }]) assert.deepEqual((await ve(d)).caras, bien, JSON.stringify(d));
  const nada = await ve({ otra: 'cosa' }, 5); assert.deepEqual([nada.caras, nada.k], [[undefined, undefined], 3]); assert.match(nada.dice[0], /no se entendió/);
});
test('ningún estilo que se escoge pone el letrero sobre una cara si hay otro que no; sin caras, el reparto es el de siempre', () => {
  const caras = C.porId([CERCA, LEJOS, SIN]);
  for (const ids of [['1', '3', '2'], ['2', '3', '1'], ['1', '2', '3', '2'], ['3', '1', '2']]) for (let desde = 0; desde < 24; desde++) {
    const [f] = repartir([con(ids)], { fotos: 7, desde, caras }), menos = Math.min(...FORMATOS.filter((x) => !x.retirado && x.min <= ids.length).map((x) => C.estorba(x.clave, con(ids), caras)));
    assert.equal(C.estorba(f, con(ids), caras), menos, `${ids} ${f}`); assert.doesNotMatch(f, /^motion|^tira/, 'el logo de los animados va arriba, sobre la cara');
  }
  const treinta = Array.from({ length: 30 }, () => con(['3', '3', '3', '3'])); assert.deepEqual(repartir(treinta, { fotos: 9, desde: 4, caras }), repartir(treinta, { fotos: 9, desde: 4 })); assert.ok(new Set(repartir(treinta, { fotos: 9, caras })).size >= 20);
});
test('los casos que se vieron: cine, marco, rollo y los animados sobre un retrato de cerca', () => {
  const caras = C.porId([CERCA, LEJOS]);
  for (const f of ['cine', 'bn_color', 'marco', 'tira', 'motion_elegante', 'motion_elegante_45', 'motion_moderna_v']) assert.ok(C.tapa(f, con(['1']), 0, caras), f);
  assert.ok(!C.tapa('mesa', con(['1']), 0, caras)); assert.ok(!C.tapa('cine', con(['2']), 0, caras), 'cabe debajo de la cara'); assert.ok(!C.tapa('cine', con(['3']), 0, caras));
});
test('si no cabe en ningún lado, esa escena sale sin letrero y la voz la cuenta', () => {
  const m = { nombre: 'Luna', giro: 'Salón', fotos: [CERCA, LEJOS, SIN] }, p = con(['1', '3', '2']);
  assert.deepEqual(letrerosFuera(p, 'cine', m), [0]); const e = armarPieza(p, 'cine', m, { colores: [], voz: 'v' }).cuerpo.escenas;
  assert.equal('texto_pantalla' in e[0], false); assert.equal(e[1].texto_pantalla, '¿Aquí solo cortan?'); assert.equal(e[0].locucion, 'Una frase cualquiera.');
  assert.deepEqual(letrerosFuera(p, 'cine', { ...m, fotos: m.fotos.map(({ cara: _, ...f }) => f) }), [], 'sin saber dónde están las caras, como siempre');
});
test('el acercamiento no le corta la cara a nadie, con dos personas no va un título encima y, sin logo, el cierre animado dice de quién es', async () => {
  const uno = { id: '1', url: 'https://x.mx/1.jpg', ancho: 1200, alto: 1920, cara: { arriba: 0.3, abajo: 0.5 } }, dos = { ...uno, id: '2', cara: { arriba: 0.08, abajo: 0.5, varias: true } }, nadie = { ...uno, id: '3', cara: null };
  const m = (l, mas = {}) => ({ nombre: 'Salón Sol', giro: 'Salón', contacto: '999', fotos: l, ...mas }), p = (id) => ({ n: 1, escenas: [{ foto: id, pantalla: 'Mándanos *esa*', voz: 'uno' }, { foto: '3', pantalla: 'Hola', voz: 'dos' }], cta: { titulo: 'Ven', accion: 'Comenta', voz: 'tres' } }), todas = [uno, dos, nadie];
  assert.deepEqual(armarPieza(p('1'), 'cine', m(todas), {}).cuerpo.cortes, { encuadre: false }); assert.equal(armarPieza(p('3'), 'cine', m(todas), {}).cuerpo.cortes, undefined);
  assert.deepEqual(letrerosFuera(p('1'), 'cine', m(todas)), []); assert.deepEqual(letrerosFuera(p('2'), 'cine', m(todas)), [0]);
  const fin = (mas) => armarPieza(p('3'), 'motion_elegante_45', m(todas, mas), {}).cuerpo.escenas.at(-1).apoyo; assert.equal(fin(), 'Salón Sol · 999'); assert.equal(fin({ logo: 'https://x.mx/l.png' }), undefined);
  // En el álbum el título no se mueve: tampoco va sobre la frente (foto 993 del salón).
  const f993 = { id: '4', url: 'https://x.mx/4.jpg', ancho: 1520, alto: 1814, cara: { arriba: 0.25, abajo: 0.6 } }, larga = { ...p('4'), escenas: [{ foto: '4', pantalla: '¿Semanas, meses o *años*?', voz: 'uno' }] };
  assert.deepEqual(letrerosFuera(larga, 'album', m([f993])), [0]); assert.deepEqual(letrerosFuera(larga, 'elegante', m([f993])), []);
  assert.deepEqual(C.franja({ hay: true, arriba: 8, abajo: 50, varias: true }), { arriba: 0.08, abajo: 0.5, varias: true });
  const f = [{ id: '998', url: 'a' }]; await C.verCaras(f, { pedir: async () => ({ data: { id: '998', hay: false, arriba: 0, abajo: 0 } }) }); assert.equal(f[0].cara, null, 'una sola foto contestada sin lista');
});
test('los 23 textos del salón corregidos a mano: uno por lugar, sin repetir tema y sin tocar las siete que ya pasaron', async () => {
  const l = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/prospectos/ensayo_textos.json', import.meta.url), 'utf8'));
  const { REHACER } = await import('../src/prospectos/anuncio_ensayo.js'); assert.deepEqual(l.map((p) => p.n), REHACER.van); assert.equal(new Set(l.map((p) => p.tema)).size, 23);
  for (const p of l) { assert.ok(p.escenas.length >= 3 && p.fuente.cita && p.cta.titulo && p.cta.accion && p.cta.voz && p.texto, `${p.n}`); assert.match([...p.escenas.map((e) => e.voz), p.cta.voz].join(' '), /George Márquez Salón/, `${p.n}: la voz dice de quién es`); assert.ok(!/[—–]/.test(JSON.stringify([p.escenas, p.cta, p.texto])), `${p.n}`); }
  const { ponerAMano } = await import('../src/mes/generar.js'), pubs = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, dia: i + 1, estado: REHACER.van.includes(i + 1) ? 'fallo' : 'lista', video: 'v', texto: 'x', escenas: [], revisor: { agotada: true } })), antes = structuredClone(pubs);
  assert.equal(ponerAMano(pubs, l).length, 23); for (const p of pubs) { if (REHACER.van.includes(p.n)) assert.ok(p.estado === 'pendiente' && p.dia === p.n && !p.revisor.agotada && p.revisor.guion === p.a_mano); else assert.deepEqual(p, antes[p.n - 1]); }
  // La segunda tanda: los mismos textos de las 14 que no pasaron ya hechas, con otras fotos y su estilo escogido.
  const l2 = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/prospectos/ensayo_textos_2.json', import.meta.url), 'utf8')), sin = (p) => [p.n, p.texto, p.cta, p.escenas.map((e) => [e.pantalla, e.voz])];
  const l3 = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/prospectos/ensayo_textos_3.json', import.meta.url), 'utf8')); assert.deepEqual(l3.map((p) => p.n), [3, 16, 30]);
  assert.equal(l2.length, 14); for (const p of [...l2, ...l3]) { assert.deepEqual(sin(p), sin(l.find((x) => x.n === p.n))); assert.ok(FORMATOS.some((f) => f.clave === p.formato && f.tipo === 'video_spec' && !f.retirado && f.min <= 3), p.formato); }
});

test('el nombre del negocio no va en cada frase de la voz', async () => {
  const { suNombre } = await import('../src/mes/reglas.js'), con = (...voces) => ({ escenas: voces.slice(0, -1).map((voz) => ({ voz })), cta: { voz: voces.at(-1) } });
  assert.match(suNombre(con('En SOCO el café llega con una hoja.', 'En la vitrina de SOCO hay panes.', 'En SOCO te esperamos.'), 'SOCO Mérida')[0], /SOCO" 3 veces/);
  assert.deepEqual(suNombre(con('En SOCO el café llega con una hoja.', 'Y hay panes para acompañarlo.', 'En Soco te esperamos.'), 'SOCO Mérida'), []);
  assert.deepEqual(suNombre(con('Café con pan.', 'Café con leche.', 'Café y ya.'), 'Café'), []);
});
