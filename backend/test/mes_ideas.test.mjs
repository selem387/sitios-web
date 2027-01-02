// Calificar las ideas antes de escribirlas (mes/ideas.js). La IA está simulada: aquí se prueba qué se escoge, que se respeten las cuotas y
// las reseñas, y que un mes nunca salga más corto que sin esto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANGULOS, escribir, textosDe } from '../src/mes/guion.js';
import { AJUSTES, TIPOS } from '../src/mes/ideas_ajustes.js';
import { ajustesDe, calificar, cuotasPara, elegir, escribirConIdeas, fotosDe, noSirve, proponer, resenasEn, serviciosDe, tipoDe } from '../src/mes/ideas.js';

const PLATILLOS = ['Molletes', 'Chilaquiles', 'Waffles', 'Bagel', 'Granola', 'Quiche', 'Panini', 'Crepas', 'Churros', 'Brownie', 'Cheesecake', 'Matcha', 'Capuchino', 'Espresso', 'Limonada', 'Ensalada', 'Lasagna', 'Focaccia', 'Galletas', 'Muffin'];
const m = { nombre: 'Nube Azul', giro: 'Cafetería', giro_clave: 'restaurante', bio: '', diferenciador: '', historia: 'Abrimos con la receta de la tía Meche', calificacion: 4.6, total_resenas: 830, redes: {}, contacto: '', logo: null,
  productos: PLATILLOS.map((nombre) => ({ nombre })), horarios: 'lunes: 8:00–22:00', direccion: { calle: 'Calle 60 455', colonia: 'Centro', ciudad: 'Mérida' },
  resenas: [{ nombre: 'Laura', texto: 'Los molletes me recuerdan a los desayunos con mi abuela en Valladolid' }, { nombre: 'Tomás', texto: 'Llegamos seis sin avisar y nos juntaron las mesas con una sonrisa' }],
  preguntas: [{ pregunta: '¿Tienen terraza?', respuesta: 'Sí, tenemos mesas al aire libre' }, { pregunta: '¿Aceptan mascotas?', respuesta: 'Sí, los perritos son bienvenidos en la terraza' }, { pregunta: '¿Hay para llevar?', respuesta: 'Sí, preparamos pedidos para llevar' }],
  publicaciones: [], fotos: [...PLATILLOS.slice(0, 10).map((nombre, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre, que: `${nombre} en un plato` })), { id: '11', url: 'https://x.mx/11.jpg', nombre: 'terraza con mesas', que: 'mesas al aire libre' }] };
const idea = (x) => ({ angulo: 'producto', tema: 'molletes', idea: 'los molletes que piden los que dijeron que no tenían hambre', concreto: 'molletes', cita: 'Molletes; Chilaquiles; Waffles', fotos: ['1'], ...x });

test('los ajustes de cada giro están completos y son fáciles de cambiar', () => {
  const enTipos = Object.values(TIPOS).flatMap((t) => t.angulos);
  assert.equal(new Set(enTipos).size, enTipos.length, 'ningún ángulo en dos tipos');
  for (const a of Object.keys(ANGULOS)) assert.ok(enTipos.includes(a), `${a} no tiene tipo`);
  for (const giro of Object.keys(AJUSTES)) {
    const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0), x = ajustesDe({ giro: 'x', nombre: 'x' }, { general: { ...AJUSTES.general, ...(giro === 'general' ? {} : AJUSTES[giro]) } });
    if (AJUSTES[giro].puntos) assert.equal(suma(x.puntos), 100, giro);
    if (AJUSTES[giro].cuotas) assert.equal(suma(x.cuotas), 30, giro);
    for (const [a, v] of Object.entries(AJUSTES[giro].angulos || {})) assert.ok(enTipos.includes(a) && v >= 0 && v <= 1, `${giro}.${a}`);
  }
  assert.equal(ajustesDe(m).giro, 'cafeteria'); assert.equal(ajustesDe(m).cuotas.producto, 10, 'lo hereda de restaurante'); assert.equal(ajustesDe(m).puntos.datos, 30, 'y de general');
  assert.equal(ajustesDe({ giro: 'Consultorio dental', nombre: 'Sonría' }).giro, 'clinica'); assert.equal(ajustesDe({ giro: 'Funeraria', nombre: 'Paz' }).giro, 'general');
  const otro = ajustesDe({ giro: 'Funeraria', nombre: 'Paz' }, { ...AJUSTES, general: { ...AJUSTES.general, por_resena: 1 } }); assert.equal(otro.por_resena, 1);
  for (const n of [28, 30, 31, 7, 1]) assert.equal(Object.values(cuotasPara(AJUSTES.restaurante.cuotas, n)).reduce((a, b) => a + b, 0), n);
});

test('puntos: gana lo concreto, con respaldo y con foto', () => {
  const con = calificar(idea(), m), sinFoto = calificar(idea({ tema: 'lasagna', concreto: 'lasagna', cita: 'Ensalada; Lasagna; Focaccia' }), m), vaga = calificar(idea({ angulo: 'ambiente', tema: 'un lugar para ti', concreto: '', idea: 'ven a conocernos y pasa un buen rato', cita: 'Nube Azul' }), m);
  assert.ok(con.base > sinFoto.base && sinFoto.base > vaga.base, JSON.stringify([con, sinFoto, vaga]));
  assert.equal(con.partes.foto, 15); assert.equal(sinFoto.partes.foto, 0, 'un platillo sin su foto'); assert.ok(vaga.partes.datos < 10, 'citar el nombre del negocio no es respaldo');
  assert.ok(calificar(idea({ angulo: 'antojo' }), m).partes.giro > calificar(idea({ angulo: 'antojo' }), { ...m, giro: 'Consultorio dental', giro_clave: 'dentista', nombre: 'Sonría' }).partes.giro, 'el mismo ángulo vale distinto en otro giro');
});
test('fotos: la palabra del giro no cuenta como que se ve el platillo', () => {
  const k = { ...m, giro: 'Restaurante coreano', nombre: 'Seúl', fotos: [{ id: '1', nombre: 'fideos coreanos', que: 'plato de fideos coreanos' }, { id: '2', nombre: 'boneles', que: 'boneles con salsa' }] };
  const f = fotosDe(idea({ tema: 'boneles en el coreano', concreto: 'boneles', fotos: ['1'] }), k);
  assert.equal(f[0].id, '2'); assert.equal(f[1].va, 0);
});
test('una idea que después no pasaría las revisiones no se propone', () => {
  assert.deepEqual(noSirve(idea(), m), []);
  assert.match(noSirve(idea({ cita: 'pan horneado en leña' }), m).join(), /no está escrita/);
  assert.match(noSirve(idea({ concreto: 'molletes a $80' }), m).join(), /precios|número 80/);
  assert.match(noSirve(idea({ angulo: 'promocion' }), m).join(), /no es reciente/);
  assert.match(noSirve(idea({ idea: 'los molletes de este viernes' }), m).join(), /fecha/);
  assert.match(noSirve(idea({ angulo: 'resena' }), m).join(), /no es de una reseña/);
});
test('se sabe qué reseña usa un texto, aunque solo la mencione', () => {
  assert.deepEqual(resenasEn('', 'Laura lo dijo mejor que nosotros', m), [0]);
  assert.deepEqual(resenasEn('nos juntaron las mesas con una sonrisa', '', m), [1]);
  assert.deepEqual(resenasEn('', 'llegaron y nos juntaron las mesas con gusto', m), [1]);
  assert.deepEqual(resenasEn('Molletes; Chilaquiles', 'unos molletes', m), []);
  assert.deepEqual(resenasEn('', 'Laura lo dijo mejor', { ...m, resenas: [...m.resenas, { nombre: 'Laura Pech', texto: 'Todo muy rico' }] }), [], 'dos Lauras: no se sabe cuál');
});

/** 60 ideas buenas de mentira: 20 productos, y de lo demás lo que dan los datos. */
const banco = (() => {
  const l = [];
  PLATILLOS.forEach((p, i) => l.push(idea({ angulo: ['producto', 'antojo', 'comparacion', 'detalle'][i % 4], tema: p, concreto: p, idea: `${p} para el que dijo que solo venía por un café`, cita: p, fotos: [String(i + 1)] })));
  ['desayuno de domingo', 'tarde de lluvia', 'junta que pudo ser café', 'cumpleaños sorpresa', 'visita de los suegros', 'tarea en equipo', 'salida del cine', 'antes del trabajo', 'plática pendiente', 'reencuentro'].forEach((t, i) => l.push(idea({ angulo: i % 2 ? 'ocasion' : 'para_quien', tema: t, concreto: t, idea: `el plan para ${t}`, cita: 'Sí, tenemos mesas al aire libre', fotos: ['11'] })));
  for (let i = 0; i < 6; i++) l.push(idea({ angulo: 'resena', tema: `lo que escribió Laura ${'abcdef'[i]}${'abcdef'[i]}${'abcdef'[i]}${'abcdef'[i]}`, concreto: 'Laura', idea: 'una abuela y unos molletes', cita: i % 2 ? 'Los molletes me recuerdan a' : 'desayunos con mi abuela en Valladolid' }));
  for (let i = 0; i < 4; i++) l.push(idea({ angulo: 'resena', tema: ['seis sin avisar', 'juntar las mesas', 'una mesa larga', 'cuando llega el grupo'][i], concreto: 'Tomás', idea: 'llegaron seis y hubo lugar', cita: i % 2 ? 'Llegamos seis sin avisar' : 'nos juntaron las mesas con una sonrisa' }));
  [['pregunta_frecuente', 'perritos en la terraza', 'los perritos son bienvenidos en la terraza'], ['servicio', 'pedidos para llevar', 'preparamos pedidos para llevar'], ['ubicacion', 'cómo llegar al Centro', 'Calle 60 455, Centro'], ['horario', 'abierto temprano', 'lunes: 8:00–22:00'], ['guia', 'primera visita', 'Sí, tenemos mesas al aire libre'], ['pregunta_frecuente', 'mesas afuera', 'Sí, tenemos mesas al aire libre']].forEach(([angulo, tema, cita]) => l.push(idea({ angulo, tema, concreto: tema, idea: `la duda de siempre: ${tema}`, cita, fotos: ['11'] })));
  ['llega tarde', 'nunca decide', 'paga siempre', 'pide lo mismo', 'roba papas', 'toma fotos', 'cuenta chistes', 'trae prisa', 'invita la próxima', 'odia madrugar'].forEach((t, i) => l.push(idea({ angulo: ['etiqueta', 'pregunta', 'reto'][i % 3], tema: `quien ${t}`, concreto: t, idea: `etiqueta a quien ${t}`, cita: 'Sí, tenemos mesas al aire libre', fotos: ['11'] })));
  [['ambiente', 'la mesa de afuera', 'Sí, tenemos mesas al aire libre'], ['historia', 'la receta de Meche', 'la receta de la tía Meche'], ['ambiente', 'sombra y café', 'Sí, tenemos mesas al aire libre'], ['diferenciador', 'terraza con perritos', 'los perritos son bienvenidos en la terraza']].forEach(([angulo, tema, cita]) => l.push(idea({ angulo, tema, concreto: tema, idea: `lo que se siente en ${tema}`, cita, fotos: ['11'] })));
  return l;
})();
const cuentaTipos = (l) => l.reduce((o, x) => ({ ...o, [tipoDe(x.angulo)]: (o[tipoDe(x.angulo)] || 0) + 1 }), {});

test('escoge 30 con las cuotas del giro, sin pasar ninguna reseña de dos y sin repetir la misma', () => {
  assert.equal(banco.length, 60); for (const x of banco) assert.deepEqual(noSirve(x, m), [], x.tema);
  const { elegidas, reservas } = elegir(banco.map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 30 });
  assert.equal(elegidas.length, 30);
  const c = cuentaTipos(elegidas);
  // Solo hay dos reseñas: cuatro publicaciones de reseña, y la quinta se va a otro tipo.
  assert.equal(c.resena, 4); assert.ok(c.producto >= 10 && c.producto <= 15 && c.oferta >= 5 && c.duda >= 3 && c.compartir >= 5 && c.lugar >= 2, JSON.stringify(c));
  for (const i of [0, 1]) assert.ok(elegidas.filter((x) => resenasEn(x.cita, `${x.tema} ${x.idea}`, m).includes(i)).length <= 2);
  assert.ok(elegidas.every((x) => x.puntos >= 0 && x.puntos <= 100 && 'novedad' in x.partes)); assert.ok(reservas.length > 5);
  const conFoto = elegidas.filter((x) => x.tipo === 'producto' && x.partes.foto > 0).length; assert.ok(conFoto >= 9, `los platillos que tienen foto van primero (${conFoto})`);
});
test('lo que ya está escrito cuenta para las cuotas y para no repetirse', () => {
  const previas = Array.from({ length: 8 }, (_, i) => ({ angulo: 'producto', tema: PLATILLOS[i], fuente: { cita: PLATILLOS[i] }, escenas: [{ foto: String(i + 1), pantalla: 'x', voz: 'x' }], cta: {}, texto: 'x' }));
  const { elegidas } = elegir(banco.map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 22, previas });
  assert.equal(elegidas.length, 22); assert.ok(cuentaTipos(elegidas).producto <= 5, JSON.stringify(cuentaTipos(elegidas)));
  assert.ok(!elegidas.some((x) => x.tipo === 'producto' && PLATILLOS.slice(0, 8).includes(x.tema)), 'no repite los platillos que ya salieron');
});
// Eran dos hasta el 2-ene-2027: que se pueda pedir para llevar se da por hecho, y con una basta (reglas.js, SERVICIOS).
test('el mismo servicio con otras palabras no se repite (Márago, 23-dic-2026: tres eran "para llevar")', async () => {
  const lleva = [['producto', 'Café para llevar'], ['ocasion', 'Café en el auto'], ['producto', 'Pedacito para llevar'], ['para_quien', 'El que va de paso']].map(([angulo, tema]) => idea({ angulo, tema, concreto: tema, idea: `${tema} y sigues tu día`, cita: 'Sí, preparamos pedidos para llevar', fotos: ['11'] }));
  assert.deepEqual(serviciosDe({ tema: 'Omelette', concreto: 'omelette', idea: 'también para llevar' }), [], 'mencionarlo de paso no cuenta');
  const todasLas = [...lleva, ...banco].map((x, i) => ({ n: i + 1, ...x })), { elegidas } = elegir(todasLas, m, { cuantas: 30 });
  for (const k of [0, 1, 2, 3, 4]) assert.ok(elegidas.filter((x) => serviciosDe(x).includes(k)).length <= 2, `servicio ${k}`);
  assert.equal(elegidas.length, 30); assert.equal(elegidas.filter((x) => serviciosDe(x).includes(0)).length, 1);
  const ya = lleva.slice(0, 1).map((x) => ({ angulo: x.angulo, tema: x.tema, fuente: { cita: x.cita }, escenas: [{ foto: '11', pantalla: 'x', voz: 'x' }], cta: {}, texto: 'x' }));
  assert.ok(!elegir(todasLas, m, { cuantas: 29, previas: ya }).elegidas.some((x) => serviciosDe(x).includes(0)), 'las ya escritas cuentan');
});
test('"etiqueta a tu amiga" va dos veces al mes a lo más', () => {
  const l = ['tarde', 'indecisa', 'prisa', 'papas', 'fotos'].map((t, i) => ({ n: i + 1, ...idea({ angulo: 'etiqueta', tema: `quien ${t}`, concreto: t, idea: `etiqueta a quien ${t}` }) }));
  assert.equal(elegir(l, m, { cuantas: 5 }).elegidas.length, 2);
});
test('un mismo tema con otro ángulo, o de la misma frase, no sale dos veces', () => {
  const pares = [['horario', 'antojo de medianoche', 'lunes: 8:00–22:00'], ['antojo', 'antojo de medianoche', 'Molletes; Chilaquiles'], ['reto', 'sin escatimar en salsa', 'Sí, preparamos pedidos para llevar'], ['para_quien', 'el que cuida la salsa', 'Sí, preparamos pedidos para llevar']]
    .map(([angulo, tema, cita]) => idea({ angulo, tema, concreto: tema, idea: tema, cita }));
  const { elegidas } = elegir([...pares, ...banco].map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 30 });
  assert.equal(elegidas.length, 30); assert.ok(elegidas.filter((x) => x.n <= 2).length <= 1); assert.ok(elegidas.filter((x) => x.n === 3 || x.n === 4).length <= 1);
  const { elegidas: pocas } = elegir(pares.map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 4 }); assert.equal(pocas.length, 2);
});
test('con pocas ideas las usa todas las que no se repiten, sin fallar', () => {
  assert.equal(elegir([], m).elegidas.length, 0);
  const pocas = elegir(banco.slice(0, 5).map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 30 }); assert.equal(pocas.elegidas.length, 5);
});

/** Un modelo de mentira: propone el banco y escribe cada idea que le toca. `falla(n, vez)` decide cuáles escribe mal. */
function modelo({ falla = () => false, sinIdeas = false } = {}) {
  const pedidos = { ideas: 0, escribe: 0, textos: [] }, veces = new Map(); let k = 0;
  const pedir = async (o) => {
    if (o.schema.properties.ideas) {
      pedidos.ideas++; if (sinIdeas) return { data: { ideas: [] } };
      const van = o.schema.properties.ideas.items.properties.angulo.enum;
      return { data: { ideas: banco.filter((x) => van.includes(x.angulo) && !o.contenido.includes(`| ${x.tema}\n`)) } };
    }
    pedidos.escribe++; pedidos.textos.push(o.contenido); await new Promise((ok) => setTimeout(ok, k % 3));
    const tocan = [...o.contenido.matchAll(/^Idea (\d+)\. ángulo (\w+) \| tema: ([^|]+) \| .*?fuente\.cita: ([^|]+) \| (?:fotos donde se ve: ([\d, ]+))?/gm)];
    const una = (angulo, tema, cita, fotos, n) => { const j = k++, w = `u${j}`; return { ...(n ? { idea: n } : {}), angulo, tema, fuente: { cita },
      escenas: [...new Set([...fotos, '1', '2', '3', '4'])].slice(0, 3).map((foto, i) => ({ foto, pantalla: `Gancho ${'abc'[i]} ${w.replace(/\d/g, (d) => 'qwertyuiop'[d])}`, voz: `Va ${i ? 'otra' : 'una'} ${w.replace(/\d/g, (d) => 'qwertyuiop'[d])}` })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Te esperamos.' },
      texto: `${w.replace(/\d/g, (d) => 'qwertyuiop'[d])} abre distinto para que ninguna empiece igual que otra, y sigue con una frase larga que completa el espacio. #cafe` }; };
    if (!tocan.length) return { data: { publicaciones: [una('producto', `suelta ${k}`, 'Molletes', []), una('pregunta', `suelta ${k}`, 'Waffles', [])] } };
    return { data: { publicaciones: tocan.map(([, n, a, t, c, f]) => { veces.set(n, (veces.get(n) || 0) + 1); const p = una(a, t.trim(), c.trim(), (f || '').split(', ').filter(Boolean), Number(n)); return falla(Number(n), veces.get(n)) ? { ...p, texto: `${p.texto} Solo $90` } : p; }) } };
  };
  return { pedir, pedidos, veces };
}
const todas = async (ps) => ({ buenas: ps, rechazos: [] });

test('de punta a punta: propone, escoge y escribe solo las elegidas', async () => {
  const M = modelo(), planes = [], lineas = [];
  const r = await escribirConIdeas(m, { cuantas: 30, pedir: M.pedir, comprueba: todas, alPlan: async (x) => planes.push(x), log: (t) => lineas.push(t) });
  assert.equal(r.publicaciones.length, 30); assert.ok(r.publicaciones.every((p) => p.idea?.n && p.idea.puntos), 'cada una sabe de qué idea salió');
  assert.equal(new Set(r.publicaciones.map((p) => p.idea.n)).size, 30); assert.equal(planes.length, 1); assert.equal(planes[0].elegidas.length, 30);
  assert.equal(M.pedidos.ideas, 2, 'dos pedidos de ideas'); assert.ok(M.pedidos.escribe <= 10, `no pide de más (${M.pedidos.escribe})`);
  assert.ok(!M.pedidos.textos[0].includes('ÁNGULOS (entre paréntesis'), 'no le pide escoger ángulo: ya se escogió');
  assert.ok(lineas.some((l) => /30 elegidas de 60/.test(l)), 'queda en el registro');
});
test('la que no sale se intenta otra vez y luego cede su lugar a una de reserva', async () => {
  let malas; const M = modelo({ falla: (n, vez) => malas.siempre === n || (malas.una === n && vez === 1) }), plan = {};
  malas = { siempre: -1, una: -1 };
  const r = await escribirConIdeas(m, { cuantas: 30, pedir: M.pedir, comprueba: todas, alPlan: async (x) => { Object.assign(plan, x); malas = { siempre: x.elegidas[3].n, una: x.elegidas[7].n }; } });
  assert.equal(r.publicaciones.length, 30); const van = r.publicaciones.map((p) => p.idea.n);
  assert.ok(!van.includes(malas.siempre)); assert.equal(M.veces.get(String(malas.siempre)), 2, 'dos intentos y ya'); assert.ok(van.includes(malas.una));
  assert.ok(M.pedidos.textos.some((t) => /YA SE INTENTÓ Y NO PASÓ: .*precios/.test(t)), 'le dice qué falló');
  const nueva = van.find((n) => !plan.elegidas.some((x) => x.n === n)); assert.ok(plan.reservas.some((x) => x.n === nueva));
});
test('si se corta a la mitad sigue con las ideas ya calificadas, sin proponer otra vez', async () => {
  const M = modelo(); let plan, van = [];
  await assert.rejects(() => escribirConIdeas(m, { cuantas: 30, pedir: M.pedir, comprueba: todas, alPlan: async (x) => { plan = JSON.parse(JSON.stringify(x)); }, alGuardar: async (l) => { van = JSON.parse(JSON.stringify(l)); if (l.length >= 12) throw new Error('se reinició'); } }), /se reinició/);
  await new Promise((ok) => setTimeout(ok, 60)); const antes = van.slice(0, 12), N = modelo();
  // Con otra numeración de textos para que no choquen con los de antes.
  const r = await escribirConIdeas(m, { cuantas: 18, previas: antes.map((p, i) => ({ ...p, texto: `antes ${'qwertyuiopas'[i]} ${p.texto}`, escenas: p.escenas.map((e, j) => ({ ...e, pantalla: `Antes ${'qwertyuiopas'[i]}${j}`, voz: 'Ya va' })) })), plan, pedir: N.pedir, comprueba: todas });
  assert.equal(N.pedidos.ideas, 0); assert.equal(r.publicaciones.length, 18);
  assert.equal(new Set([...antes, ...r.publicaciones].map((p) => p.idea.n)).size, 30, 'ninguna idea dos veces');
});
test('si las ideas no salen, o solo falta una publicación, se escribe como siempre', async () => {
  const M = modelo({ sinIdeas: true }), r = await escribirConIdeas(m, { cuantas: 10, pedir: M.pedir, comprueba: todas });
  assert.equal(r.publicaciones.length, 10); assert.ok(M.pedidos.textos[0].includes('ÁNGULOS (entre paréntesis')); assert.ok(r.publicaciones.every((p) => !p.idea));
  const N = modelo(), una = await escribirConIdeas(m, { cuantas: 1, pedir: N.pedir, comprueba: todas }); assert.equal(una.publicaciones.length, 1); assert.equal(N.pedidos.ideas, 0);
  const caido = async (o) => { if (o.schema.properties.ideas) throw new Error('sin servicio'); return N.pedir(o); }; assert.equal((await escribirConIdeas(m, { cuantas: 10, pedir: caido, comprueba: todas })).publicaciones.length, 10);
});
test('si se acaban las ideas buenas, el mes se completa como siempre', async () => {
  const M = modelo(), plan = { elegidas: elegir(banco.slice(0, 12).map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 12 }).elegidas, reservas: [] };
  const r = await escribirConIdeas(m, { cuantas: 16, plan, pedir: M.pedir, comprueba: todas });
  assert.equal(r.publicaciones.length, 16); assert.equal(r.publicaciones.filter((p) => p.idea).length, 12);
});
test('una reseña no sale en más de dos, ni de pasada en el texto de otra', async () => {
  const M = modelo(), pedir = async (o) => { const r = await M.pedir(o); if (r.data.publicaciones) r.data.publicaciones = r.data.publicaciones.map((p) => (p.idea % 5 === 0 ? { ...p, texto: `${p.texto} Laura también lo dijo.` } : p)); return r; };
  const r = await escribirConIdeas(m, { cuantas: 30, pedir, comprueba: todas });
  assert.ok(r.publicaciones.filter((p) => resenasEn(p.fuente.cita, textosDe(p).join(' '), m).includes(0)).length <= 2); assert.ok(r.publicaciones.length >= 28);
});
test('las que corrige el revisor de hechos no pierden su idea', async () => {
  const M = modelo(), r = await escribirConIdeas(m, { cuantas: 30, pedir: M.pedir, comprueba: async (ps) => ({ buenas: ps.map(({ idea: _, ...p }) => p), rechazos: [] }) });
  assert.equal(r.publicaciones.length, 30); assert.ok(r.publicaciones.every((p) => p.idea?.n));
});
test('sin ideas, escribir() pide lo mismo que siempre', async () => {
  const M = modelo(), r = await escribir(m, { cuantas: 4, pedir: M.pedir, comprueba: todas });
  assert.equal(r.publicaciones.length, 4); assert.match(M.pedidos.textos[0], /ÁNGULOS \(entre paréntesis[\s\S]*Escribe 4 publicaciones nuevas\.$/);
});
test('lo que más gustó en sus redes pesa más, pero no pasa de una de cada tres', async () => {
  const l = banco.map((x, i) => ({ n: i + 1, ...x, ...(i % 2 ? { inspirada: 'G1' } : {}) })), { elegidas } = elegir(l, m, { cuantas: 30 });
  assert.equal(elegidas.length, 30); assert.ok(elegidas.filter((x) => x.inspirada).length <= 10); assert.equal(calificar({ ...l[1], angulo: 'detalle' }, m).partes.giro, 25);
  let pidio = ''; assert.ok(ajustesDe({ ...m, formulas: [{ angulos: ['detalle'] }] }).angulos.detalle > ajustesDe(m).angulos.detalle, 'el estudio del giro sube sus ángulos'); assert.equal(AJUSTES.general.angulos.detalle, 0.6, 'sin tocar la tabla');
  await proponer({ ...m, formulas: [{ id: 'S1', nombre: 'El veredicto', gancho: '¿[A] o [B]?', angulos: ['comparacion'] }], elogios: ['la atención'], dudas: [{ duda: '¿Hay terraza?', respuesta: 'tenemos mesas al aire libre' }], tono: { gustan: [{ id: 'G1', texto: 'El que no madruga también desayuna' }] } }, { pedir: async (o) => { if (o.schema.properties.juicio) return { data: { juicio: [] } }; pidio = o.contenido; assert.ok(o.schema.properties.ideas.items.properties.inspirada); return { data: { ideas: banco } }; } }); assert.match(pidio, /El veredicto: ¿\[A\] o \[B\]\?[\s\S]*- la atención[\s\S]*¿Hay terraza\? Respuesta en los datos[\s\S]*G1\. El que no madruga/);
});
test('con las promociones confirmadas, que se escriben aparte, no se proponen más y cuentan en su cuota', async () => {
  const con = { ...m, publicaciones: [{ red: 'facebook', fecha: '2026-12-01', texto: 'Todos los martes hay música' }] }, pide = async (x) => { let l = []; await proponer(x, { pedir: async (o) => { if (o.schema.properties.juicio) return { data: { juicio: [] } }; l = l.concat(o.schema.properties.ideas.items.properties.angulo.enum); return { data: { ideas: banco } }; } }); return l; };
  assert.ok((await pide(con)).includes('promocion')); const l = await pide({ ...con, ofertas: [] }); assert.ok(!l.includes('promocion') && !l.includes('precio') && l.includes('evento'));
  const previas = [1, 2, 3].map((i) => ({ angulo: 'promocion', tema: `Oferta ${i}`, fuente: { cita: `oferta número ${i}` }, texto: 'x', escenas: [], cta: {} })), { elegidas } = elegir(banco.map((x, i) => ({ n: i + 1, ...x })), m, { cuantas: 27, previas });
  assert.ok(elegidas.filter((x) => x.tipo === 'oferta').length <= 3, 'con 3 ya escritas quedan pocas de oferta');
});
test('lo que mejor le ha funcionado (mejora 10) mueve los ángulos y las cuotas, sin quitar ningún tipo', async () => {
  const pesos = { familia: { platillo: 1.6, lugar: 0.6 }, angulo: { resena: 1.4 } }, a = ajustesDe(m), b = ajustesDe(m, AJUSTES, pesos), ca = cuotasPara(a.cuotas, 30), cb = cuotasPara(b.cuotas, 30);
  assert.ok(b.angulos.detalle > a.angulos.detalle && b.angulos.ambiente < a.angulos.ambiente); assert.ok(Object.values(b.angulos).every((x) => x <= 1));
  assert.ok(cb.producto > ca.producto && cb.lugar <= ca.lugar); assert.equal(Object.values(cb).reduce((x, y) => x + y, 0), 30); assert.ok(Object.values(cb).every((x) => x >= 1));
  assert.deepEqual(ajustesDe(m), a, 'la tabla queda igual'); const M = modelo(), r = await escribirConIdeas(m, { cuantas: 30, pesos, pedir: M.pedir, comprueba: todas }); assert.equal(r.publicaciones.length, 30);
});

test('las primeras tratan de cosas distintas: dos de tres hablaban de las mismas barras (Café Orgánico, 30-dic-2026)', async () => {
  const { fila } = await import('../src/mes/ideas.js');
  const l = [idea({ n: 1, tema: 'molletes', concreto: 'molletes con queso' }), idea({ n: 2, angulo: 'etiqueta', tema: 'el de los molletes', concreto: 'molletes' }), idea({ n: 3, tema: 'waffles', concreto: 'waffles' }), idea({ n: 4, tema: 'granola', concreto: 'granola' })];
  const toma = (x, previas = [], n = 3) => { const van = fila({ elegidas: l.map((y) => ({ ...y })), reservas: [] }, x, { previas }).tomar(n).map((y) => y.n); return van.sort().join(); };
  assert.equal(toma({ ...m, primeras: 3 }), '1,3,4'); assert.equal(toma({ ...m, primeras: 3 }, [], 4), '1,2,3,4', 'si no hay de otra cosa, va la que sigue');
  const previa = { angulo: 'antojo', tema: 'waffles de la casa', fuente: { cita: 'x' }, escenas: [{ foto: '3', pantalla: 'a', voz: 'b' }], cta: {}, texto: 'x' };
  assert.ok(!toma({ ...m, primeras: 3 }, [previa], 2).includes('3')); assert.equal(toma(m).length, 5, 'un mes normal sigue igual');
});
