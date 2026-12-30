// El tono propio de cada negocio (23-dic-2026): cómo escribe, qué le gustó más a su gente y qué pasa cuando no se sabe. Sin red ni IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tonoDe, tonoEnTexto, revisarTono, sinFirma, muestrasDe, tocaFavorita, tonoGuardado, cuotaDe } from '../src/mes/tono.js';
import { escribir, comprobar } from '../src/mes/guion.js';
import { destacadasDeLectura, destacadasGuardadas, enriquecer } from '../src/prospectos/redes_enriquecer.js';

// Escritas como las reales: una hamburguesería bromista que habla de tú y una barbacoa que habla de usted.
const BROMA = ['Máre… se te olvidó tu dosis de felicidad. 🍔👀 Sí, tu hamburguesa. Aquí sigue, preguntando por ti.', 'Se llama UAY. Y sí, viene a hacer su escándalo. 🍔🔥 ¿Le entras o nomás viniste a ver? 👀', 'Máre, 500 años preguntándose por qué sonreía y resulta que fue nuestra hamburguesa 🍔🙌',
  'Estas bolsas: felices. Tú: hambriento. Tus amigos: confundidos. 😭🔥', '¿Un jocho así? Claro que te lo mereces. Aros de cebolla y BBQ cayendo. 🌭🔥', 'Si te portaste mal todo el año, pide tu burger de Navidad 🎄🍔'];
const FORMAL = ['Estimada clientela, tenemos galletas de piloncillo y dulces de frutas cristalizadas', 'Gracias por su visita y un gusto poder llevar un pedacito de Tulancingo a Mérida', 'Buenos días apreciable clientela, ya están listos los consomés', 'Les recordamos que usted puede hacer sus encargos por teléfono', 'Nada como el maíz mexicano, debemos apoyar a nuestros productores', 'Este viernes estará cerrado, les agradecemos su comprensión'];
const negocio = (textos, x = {}, red = 'instagram') => ({ id: 7, folio: 'abc123', redes_estado: 'listo', redes: { [red]: { ultimas: textos.map((texto) => ({ texto })) } }, ...x });
const con = (textos, likes, fuente = 'instagram') => textos.map((texto, i) => ({ fuente, liga: `https://x.mx/${i}`, texto, me_gusta: likes[i], comentarios: 0 }));

test('mide cómo escribe cada quien: el trato, los emojis y el largo', () => {
  const a = tonoDe(negocio(BROMA)), b = tonoDe(negocio(FORMAL, {}, 'facebook'));
  assert.deepEqual([a.trato, b.trato], ['tu', 'usted']);
  assert.ok(a.emojis.por_publicacion >= 2 && a.emojis.suyos.includes('🍔')); assert.equal(b.emojis.por_publicacion, 0);
  assert.equal(b.publicaciones, 5, 'el aviso de que cierra no es su tono');
  const ta = tonoEnTexto(a), tb = tonoEnTexto(b);
  assert.match(ta, /de tú/); assert.match(ta, /Máre… se te olvidó/); assert.doesNotMatch(ta, /Navidad/, 'las de temporada no van de ejemplo si hay otras');
  assert.match(tb, /de usted/); assert.match(tb, /no pongas/); assert.match(tb, /Estimada clientela/);
});

test('sin redes comprobadas, de otro negocio o con muy pocas publicaciones no hay tono', () => {
  for (const n of [negocio(BROMA, { redes_estado: 'sin_datos' }), negocio(BROMA, { redes_estado: 'no_coincide' }), negocio(BROMA, { folio: 'zewrfc' }), negocio(BROMA.slice(0, 3)), { folio: 'x', redes_estado: 'listo', redes: null }]) {
    assert.equal(tonoDe(n), null); assert.equal(tonoEnTexto(tonoDe(n)), '');
  }
  assert.deepEqual(revisarTono({ texto: 'usted y tú' }, null), []); assert.equal(tocaFavorita(null, [], 30), '');
});

test('Google es apoyo: solo entra si las de sus redes no alcanzan', () => {
  const google = FORMAL.map((texto) => ({ texto }));
  assert.equal(tonoDe(negocio(BROMA), { google }).fuente, 'redes');
  assert.deepEqual((({ fuente, trato }) => ({ fuente, trato }))(tonoDe(negocio(BROMA, { redes_estado: 'sin_redes' }), { google })), { fuente: 'Google', trato: 'usted' });
});

test('lo que más gustó se compara con lo normal de su propia red, y no cuenta lo de temporada ni lo regalado', () => {
  const ig = con([...BROMA, 'Sorteo: gana una hamburguesa gratis para ti y un amigo'], [300, 100, 90, 110, 95, 900, 2000]);
  const fb = con(['Nuestro parrillero lleva veinte años con el mismo delantal', 'Hoy hay papas gajo con todo', 'La plaza se ve bonita de noche', 'Gracias a todos por venir ayer', 'Tenemos mesas junto a la ventana'], [40, 9, 10, 8, 11], 'facebook');
  const t = tonoDe(negocio([], {}), { destacadas: [...ig, ...fb] });
  assert.deepEqual(t.gustan.map((g) => [g.id, g.red, g.me_gusta]), [['G1', 'facebook', 40], ['G2', 'instagram', 300]]);
  assert.match(tonoEnTexto(t), /LO QUE MÁS LE GUSTA A SU GENTE[\s\S]*G1\. Nuestro parrillero/);
  assert.deepEqual(tonoDe(negocio([]), { destacadas: con(BROMA.slice(0, 4), [300, 1, 1, 1]) }).gustan, [], 'con cuatro no se sabe qué es lo normal');
  assert.deepEqual(tonoDe(negocio([]), { destacadas: con(BROMA, [0, 0, 0, 0, 0, 0]) }).gustan, []);
});

test('la firma que pega en todas no es su tono, y la misma publicación no cuenta dos veces', () => {
  const firma = 'Crush Fast Food Fun Store 📲9991032349 📍 Calle 60 entre 49 y 51 abierto de martes a domingo';
  const l = sinFirma(['El crunch perfecto sí existe', 'Hay límites', 'Hora de un antojo', 'Mezcla de sabores'].map((x) => `${x} ${firma}`));
  assert.deepEqual(l, ['El crunch perfecto sí existe', 'Hay límites', 'Hora de un antojo', 'Mezcla de sabores']);
  const n = negocio(BROMA, { redes_datos: { destacadas: con(BROMA, [5, 5, 5, 5, 5, 5]), estrella: con(BROMA, [5])[0] } });
  assert.equal(muestrasDe(n).length, 6); assert.ok(muestrasDe(n).every((p) => p.me_gusta === 5));
});

const cta = { titulo: 'Ven por la tuya', accion: 'Escríbenos', voz: 'Aquí te esperamos.' };
test('no pasa si cambia el trato o si copia una publicación suya; lo que dice un cliente entre comillas sí puede', () => {
  const tu = tonoDe(negocio(BROMA)), usted = tonoDe(negocio(FORMAL)), e = [{ pantalla: 'Buen provecho', voz: 'Aquí lo esperamos con gusto.' }], formal = { titulo: 'Lo esperamos', accion: 'Escríbanos', voz: 'Lo esperamos.' };
  assert.match(revisarTono({ texto: 'Ven por tu consomé', escenas: e, cta: formal }, usted).join(), /habla de usted/);
  assert.match(revisarTono({ texto: 'Venga por su consomé', escenas: e, cta }, usted).join(), /Escríbenos/);
  assert.deepEqual(revisarTono({ texto: 'Venga por su consomé. "Te atienden muy bien", escribió Ana.', escenas: e, cta: formal }, usted), []);
  assert.match(revisarTono({ texto: '¿Usted ya la probó?', escenas: [], cta }, tu).join(), /habla de tú/);
  assert.match(revisarTono({ texto: 'Ya sabes: se te olvidó tu dosis de felicidad. Sí, tu hamburguesa. Aquí sigue, preguntando por ti.', escenas: [], cta }, tu).join(), /copia una publicación suya/);
  // Decir dónde está con las mismas palabras no es copiar (Mare Que Burger, ensayo del 23-dic-2026).
  const lugar = tonoDe(negocio([...BROMA, '¿Un jocho? Te lo mereces. 📍 Plaza Banderas a un costado de la Rochavi de Altabrisa https://wa.me/529990000000']));
  assert.deepEqual(revisarTono({ texto: 'Estamos en Plaza Banderas, a un costado de la Rochavi de Altabrisa.', escenas: [], cta }, lugar), []);
  assert.deepEqual(revisarTono({ texto: 'Máre, tu lunes necesita una hamburguesa y no lo sabe.', escenas: [], cta }, tu), []);
});

const m = { nombre: 'Burger Sol', giro: 'hamburguesas', bio: '', diferenciador: 'El pan hecho en casa', historia: '', calificacion: 4.6, total_resenas: 1230, productos: [{ nombre: 'Hamburguesa clásica' }, { nombre: 'Papas gajo' }], resenas: [], preguntas: [], horarios: 'lunes: 13:00–22:30', direccion: { calle: 'Calle 60', colonia: 'Centro', ciudad: 'Mérida' }, publicaciones: [],
  fotos: [1, 2, 3, 4, 5, 6].map((i) => ({ id: String(i), url: `https://x.mx/${i}.jpg`, que: `foto ${i}` })) };
const N = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
const pub = (k, x = {}) => ({ angulo: 'producto', tema: `tema ${N[k]}`, fuente: { cita: 'pan hecho en' }, escenas: [{ foto: '1', pantalla: `Gancho *${N[k]}*`, voz: `Voz ${N[k]}` }, { foto: '2', pantalla: 'Hecho en casa', voz: `Otra ${N[k]}` }], cta: { ...cta, voz: `${cta.voz} ${N[k]}` },
  texto: `Inicio ${N[k]}. Hay hamburguesas que se recuerdan por la carne y la nuestra también se recuerda por el pan, porque es de casa. #hamburguesas #merida`, ...x });

test('quien escribe recibe el tono y cuántas van de lo que más gusta; sin tono recibe lo mismo que hoy', async () => {
  const tono = tonoDe(negocio([]), { destacadas: con(BROMA, [300, 100, 90, 110, 95, 80]) });
  const correr = async (x) => { let k = 0; const p = []; const r = await escribir({ ...m, ...x }, { cuantas: 9, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), pedir: async (o) => { p.push(o); return { data: { publicaciones: Array.from({ length: 4 }, (_, i) => pub(k++ % 12, i ? {} : { inspirada: 'G1' })) } }; } }); return { p, r }; };
  const a = await correr({ tono }), b = await correr({ tono: null }), c = await correr({});
  assert.match(a.p[0].system, /CÓMO ESCRIBE ESTE NEGOCIO/); assert.ok(a.p[0].schema.properties.publicaciones.items.properties.inspirada);
  assert.match(a.p[0].contenido, /van 0 de 3 \(G1: 0\)\. En esta tanda, una sale de G1/); assert.match(a.p[1].contenido, /van 1 de 3/);
  assert.equal(a.r.publicaciones.length, 9); assert.equal(a.r.publicaciones.filter((x) => x.inspirada === 'G1').length, 3);
  assert.deepEqual(b.p, c.p); assert.doesNotMatch(JSON.stringify(b.p), /inspirada|INSPIRADAS|CÓMO ESCRIBE/);
  assert.equal(cuotaDe(30), 10); assert.match(tocaFavorita(tono, Array(10).fill({ inspirada: 'G1' }), 30), /Ya son suficientes/);
});

test('al corregir un dato inventado también se le da el tono, y no se pierde de cuál salió', async () => {
  const tono = tonoDe(negocio([]), { destacadas: con(BROMA, [300, 100, 90, 110, 95, 80]) }), pedidos = []; let vuelta = 0;
  const pedir = async (o) => { pedidos.push(o); if (o.schema.properties.revision) return { data: { revision: [{ publicacion: 1, afirmaciones: vuelta++ ? [] : [{ frase: 'Lo horneamos con leña de mezquite', respaldo: '', inventada: true }] }] } }; return { data: { publicaciones: [pub(1)] } }; };
  const r = await comprobar([{ ...pub(0), inspirada: 'G1' }], { ...m, tono }, { pedir });
  assert.equal(r.buenas[0].inspirada, 'G1'); assert.match(pedidos[1].system, /CÓMO ESCRIBE ESTE NEGOCIO/); assert.match(pedidos[1].contenido, /sigan sonando a este negocio/);
});

test('las de antes: se pide al extractor la lectura que ya hizo, se guarda y no se vuelve a leer; si no contesta, se sigue con lo que hay', async () => {
  const n = negocio(BROMA, { redes_datos: { extraccion: 'e-1' } }), guardado = [];
  const leer = async (id) => { assert.equal(id, 'e-1'); return { resultado: { destacadas: [...con(BROMA, [300, 100, 90, 110, 95, 80]), { texto: '' }] } }; };
  const t = await tonoGuardado(n, { leerDestacadas: (x) => destacadasGuardadas(x, { leer, q: async (s, v) => { guardado.push([s, v]); } }) });
  assert.equal(t.gustan[0].me_gusta, 300); assert.equal(guardado.length, 1); assert.deepEqual([guardado[0][1][0], JSON.parse(guardado[0][1][1]).length], [7, 6]);
  const sin = await tonoGuardado(n, { leerDestacadas: async () => { throw new Error('extractor 502'); } });
  assert.equal(sin.trato, 'tu'); assert.deepEqual(sin.gustan, []);
  let veces = 0; await tonoGuardado({ ...n, redes_datos: { ...n.redes_datos, destacadas: [] } }, { leerDestacadas: async () => { veces++; return []; } }); assert.equal(veces, 0, 'ya se había leído');
  assert.equal(await tonoGuardado({ ...n, redes_estado: 'no_coincide' }, { leerDestacadas: async () => { veces++; return []; } }), null); assert.equal(veces, 0);
});

test('las lecturas nuevas ya guardan sus publicaciones con likes', async () => {
  const res = { negocio: { nombre: 'Burger Sol' }, contacto: { telefono: '9991234567' }, destacadas: con(BROMA, [3, 2, 1, 1, 1, 1]) };
  const r = await enriquecer({ folio: 'abc123', nombre: 'Burger Sol', telefono: '9991234567', web: 'https://www.instagram.com/burgersol/' }, { ligasWeb: async () => ({}), extraerFn: async () => ({ id: 'e-2', resultado: res }), revisarLogo: async () => false });
  assert.equal(r.estado, 'listo'); assert.equal(r.destacadas.length, 6); assert.equal(r.destacadas[0].me_gusta, 3); assert.equal(destacadasDeLectura(null).length, 0);
});
