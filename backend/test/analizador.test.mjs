// Analizador de TimeWins (src/analizador): qué se entiende de lo que pega el cliente, qué frase pasa y qué dice la pantalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEntrada, deMaps, abrirCorta, ciudadDe, donde, buscar, redesDe } from '../src/analizador/lugares.js';
import { revisarFrase, BIEN } from '../src/analizador/frases.js';
import { usuarioIg, esSuya, leerCuentas } from '../src/analizador/datos.js';
import { dia, paginaAnalisis, nombreGiro, paginaCompetencia, paginaCual, paginaEntrada } from '../src/analizador/pagina.js';
import { NOMBRES } from '../src/prospectos/automaticos.js';

test('una sola casilla: enlace de Google Maps, redes, página o nombre', () => {
  const tipo = (t) => leerEntrada(t).tipo;
  for (const t of ['https://maps.app.goo.gl/AbC123', 'https://www.google.com/maps/place/Caf%C3%A9+Luna/@20.97,-89.62,17z', 'https://www.google.com.mx/maps?q=cafe+luna', 'https://goo.gl/maps/xyz', 'https://share.google/abc', 'maps.google.com/?q=Cafe+Luna']) assert.equal(tipo(t), 'maps', t);
  assert.deepEqual(leerEntrada('Café Luna\nC. 60 491, Centro\nhttps://maps.app.goo.gl/AbC123'), { tipo: 'maps', url: 'https://maps.app.goo.gl/AbC123', texto: 'Café Luna C. 60 491, Centro' }, 'el celular comparte todo junto');
  assert.deepEqual(leerEntrada('https://www.instagram.com/Cafe.Luna/?hl=es'), { tipo: 'instagram', url: 'https://www.instagram.com/cafe.luna/', texto: '' });
  assert.equal(leerEntrada('@cafe.luna').url, 'https://www.instagram.com/cafe.luna/'); assert.equal(leerEntrada('facebook.com/cafelunamid').url, 'https://www.facebook.com/cafelunamid');
  assert.equal(leerEntrada('www.cafeluna.mx').url, 'https://www.cafeluna.mx/'); assert.equal(leerEntrada('https://cafeluna.mx/menu?x=1').url, 'https://cafeluna.mx/');
  assert.deepEqual(leerEntrada('  Café Luna,  Mérida '), { tipo: 'nombre', texto: 'Café Luna, Mérida' });
  for (const t of ['', '  ', 'a', 'javascript:alert(1)', 'https://www.instagram.com/p/Dabc/', null]) assert.ok(['vacio', 'nombre'].includes(tipo(t)), String(t));
  assert.equal(tipo('https://www.instagram.com/p/Dabc/'), 'vacio', 'una publicación no dice de quién es');
  assert.deepEqual([redesDe('@Cafe.Luna'), redesDe('facebook.com/cafelunamid'), redesDe('Café Luna, Mérida')], [{ instagram: 'cafe.luna' }, { facebook: 'https://www.facebook.com/cafelunamid' }, {}]);
});
test('del enlace largo salen el nombre y el punto exacto', () => {
  assert.deepEqual(deMaps('https://www.google.com/maps/place/Caf%C3%A9+Luna/@20.1,-89.1,17z/data=!4m6!3m5!1s0x0:0x1!8m2!3d20.967!4d-89.623'), { texto: 'Café Luna', cerca: { latitude: 20.967, longitude: -89.623 } });
  assert.deepEqual(deMaps('https://www.google.com/maps?q=20.96,-89.62'), { texto: '', cerca: null });
  assert.equal(deMaps('https://consent.google.com/m?continue=https://www.google.com/maps/place/Luna/@20.1,-89.1,17z').texto, 'Luna');
  assert.equal(deMaps('https://www.google.com/maps/place/100%/@1.0,2.0,3z').texto, '100%', 'mal escrito no truena');
});
test('el enlace corto se sigue sin salir de Google', async () => {
  const va = (pasos) => { const vistas = []; return { vistas, pedir: async (u, o) => { vistas.push(u); assert.equal(o.redirect, 'manual'); return { headers: new Headers(pasos[u] ? { location: pasos[u] } : {}) }; } }; };
  const bien = va({ 'https://maps.app.goo.gl/a': 'https://goo.gl/maps/b', 'https://goo.gl/maps/b': 'https://www.google.com/maps/place/Luna/@1.0,2.0,3z' });
  assert.match(await abrirCorta('https://maps.app.goo.gl/a', bien), /place\/Luna/); assert.equal(bien.vistas.length, 2, 'la página de Google no se abre');
  for (const mala of ['http://169.254.169.254/latest', 'https://google.com.malo.mx/maps', 'http://localhost:3000/']) { const x = va({ 'https://goo.gl/x': mala }); assert.equal(await abrirCorta('https://goo.gl/x', x), null); assert.deepEqual(x.vistas, ['https://goo.gl/x'], mala); }
  assert.equal(await abrirCorta('https://goo.gl/nada', va({})), null);
});
test('ciudad y dirección corta', () => {
  assert.deepEqual(ciudadDe('C. 60 491, Centro, 97000 Mérida, Yuc., México'), { ciudad: 'Mérida', estado: 'Yuc.' });
  assert.deepEqual(ciudadDe('Av. Reforma 1, Juárez, 06600 Ciudad de México, CDMX, México'), { ciudad: 'Ciudad de México', estado: 'CDMX' });
  assert.equal(ciudadDe('Calle 5, Progreso, Yucatán').ciudad, 'Progreso'); assert.equal(ciudadDe('').ciudad, '');
  assert.equal(donde('C. 60 491, Centro, 97000 Mérida, Yuc., México'), 'C. 60 491, Centro, Mérida');
});

const fila = (x) => ({ place_id: 'p1', nombre: 'Café Luna', tipo: 'Cafetería', giro: 'cafe', direccion: 'C. 60 491, Centro, 97000 Mérida, Yuc., México', resenas: 10, web: 'https://cafeluna.mx', maps_url: null, redes: null, ligas: { instagram: 'https://www.instagram.com/cafe.luna/' }, ...x });
const lugar = (id, x = {}) => ({ id, displayName: { text: `Luna ${id}` }, formattedAddress: 'Calle 1, 77500 Cancún, Q.R., México', primaryTypeDisplayName: { text: 'Cafetería' }, ...x });
test('primero lo que ya tenemos, que no cuesta; Google solo si hace falta y con permiso', async () => {
  process.env.GOOGLE_PLACES_KEY = 'x';
  const gastos = [], pedidos = []; let nuestros = [fila()], places = [lugar('1'), lugar('2', { businessStatus: 'CLOSED_PERMANENTLY' })];
  const o = { q: async () => ({ rows: nuestros }), gasto: async (...x) => gastos.push(x), pedir: async (u, p) => { pedidos.push(JSON.parse(p.body)); return { ok: true, json: async () => ({ places }) }; } };
  let r = await buscar('Café Luna, Mérida', o); assert.equal(r.de, 'base'); assert.equal(r.opciones[0].instagram, 'cafe.luna'); assert.equal(gastos.length, 0);
  r = await buscar('Café Luna, Mérida', { ...o, google: true }); assert.deepEqual([r.de, r.opciones.map((x) => x.place_id)], ['google', ['1']], 'los cerrados no'); assert.equal(gastos.length, 1);
  nuestros = []; r = await buscar('https://www.google.com/maps/place/Luna/@20.1,-89.1,17z', o); assert.equal(pedidos.at(-1).textQuery, 'Luna'); assert.equal(pedidos.at(-1).locationBias.circle.center.latitude, 20.1);
  await buscar('@cafe.luna_mid', o); assert.equal(pedidos.at(-1).textQuery, 'cafe luna mid');
  places = [lugar('1', { websiteUri: 'https://otra.mx' }), lugar('3', { websiteUri: 'http://www.cafeluna.mx/menu' })]; assert.deepEqual((await buscar('cafeluna.mx', o)).opciones.map((x) => x.place_id), ['3'], 'el de esa página');
  const n = pedidos.length; assert.equal((await buscar('Otro café, Cancún', { ...o, permiso: async () => false })).falta, 'limite'); assert.equal((await buscar(' ', o)).falta, 'entrada'); assert.equal((await buscar('facebook.com/profile.php?id=1000123', o)).falta, 'nombre'); assert.equal(pedidos.length, n);
  places = []; r = await buscar('Nada de nada', o); assert.deepEqual([r.de, r.falta], ['google', 'nombre'], 'se cobró: cuenta para el tope');
});

test('la frase no inventa promociones ni cifras, ni copia', () => {
  const e = { nombre: "Burger's 66", ejemplos: ['Una historia que comenzó hace 68 años. Ha llegado la hora'] };
  for (const f of ['¿Ya probaste [tu platillo] en Burger\'s 66?', 'Hay tardes que piden [tu platillo] y nada más', 'Adivina qué pasa en la cocina antes de abrir']) assert.deepEqual(revisarFrase(f, e), [], f);
  const malas = { 'Hoy tenemos 2x1 en todo el menú': /cifra/, 'Ven por tu café gratis esta tarde': /promete/, 'El mejor de Mérida está aquí contigo': /promete/, 'Una historia que comenzó hace mucho tiempo': /copia/, 'Ven': /largo/, '¿Por qué venir aquí? Por el ambiente que abraza, por el café que reconforta y por la intención de hacerte sentir en casa': /largo/, '[Un momento del día] es para vivirlo sin prisa': /plantilla/, 'Rara vez coinciden X Y y Z en un solo lugar': /plantilla/, 'La mañana pide un [tu platillo] sin prisa': /huecos/, '[a] y [b] y [c] en un mismo lugar': /huecos/, 'Tu café por $40 en la mañana': /cifra/ };
  for (const [f, m] of Object.entries(malas)) assert.match(revisarFrase(f, e).join(), m, f);
  assert.deepEqual(revisarFrase('¿Ya conoces este rincón de [tu colonia]?'), []);
  // Los ejemplos de las instrucciones tampoco se copian, y no se afirma cómo es el lugar.
  for (const f of BIEN) assert.match(revisarFrase(f).join(), /copia/, f);
  assert.match(revisarFrase('Donde lo ancestral se mezcla con lo cotidiano sin perder el sabor').join(), /inventa/); assert.deepEqual(revisarFrase('Hoy se come en Sabor Maya con toda la familia', { nombre: 'Sabor Maya' }), [], 'su nombre no cuenta');
  assert.match(revisarFrase('Rara vez coinciden buen café buena comida y calma total').join(), /comas/); assert.deepEqual(revisarFrase('Aquí hay buen café, buena comida y calma'), []);
  for (const f of ['Un café y [tu pan más pedido], sin prisa', '[Frase de un cliente]: así empezó la semana', 'Con [@tu proveedor] armamos esta boda', 'Aquí hacemos equipo con @[usuario de tu proveedor]', '¿Adivinas [cuántas bodas llevas] este año?', '¿Ya sabes quién te va a cortar el pelo para la boda?', 'Helado artesanal para la tarde del domingo']) assert.deepEqual(revisarFrase(f), [], f);
  for (const f of ['Un ambiente acogedor te espera el domingo', 'Parece sacado de una película y lo es cada vez que entras', 'El domingo es para café, pan recién horneado y buena conversación', 'Un restaurante y un refugio tranquilo en el mismo espacio']) assert.match(revisarFrase(f).join(), /inventa/, f); assert.match(revisarFrase('La mejor cafetería de Mérida te espera hoy').join(), /promete/);
  for (const f of ['Aquí el café viene con [lo que te hace distinto]', 'Café y [tu otro concepto], para quien no se decide']) assert.match(revisarFrase(f).join(), /vago/, f);
  assert.deepEqual(revisarFrase('Mejor de día o mejor de noche, tú dime'), []); assert.deepEqual(revisarFrase('Hoy se cena en Buen Pan Buena Mesa', { nombre: 'Buen Pan Buena Mesa' }), []);
  assert.deepEqual([nombreGiro({ clave: 'cafeteria', nombre: 'Cafeterías' }, { tipo: 'Cafetería' }), nombreGiro({ clave: 'centro_de_estetica', nombre: 'centro de estetica' }, { tipo: 'Centro de estética' })], ['Cafeterías', 'Centro de estética']);
  assert.deepEqual(revisarFrase('Un domingo tranquilo en la Riviera Maya', { sabido: 'Spa Riviera Maya' }), []);
});
test('su competencia: cuentas bien escritas, y lo suyo no cuenta', () => {
  assert.deepEqual(leerCuentas('@uno @dos, instagram.com/tres; cuatro'), { cuentas: ['uno', 'dos', 'tres', 'cuatro'], malas: [] }); assert.deepEqual(leerCuentas('Café Impala, @uno'), { cuentas: ['uno'], malas: ['Café Impala'] }); assert.deepEqual(leerCuentas(' '), { cuentas: [], malas: [] });
  const c = paginaCompetencia({ n: { id: 1 }, intento: { marcadas: [], otras: 'Café <b>', mala: 'Café <b>' } }); assert.match(c, /"Café &lt;b&gt;" no es una cuenta/); assert.match(c, /id="mas" role="alert" hidden/); assert.ok(!c.includes('Café <b>')); assert.doesNotMatch(paginaCompetencia({ n: { id: 1 }, intento: { marcadas: [], otras: '', mala: '' } }), /id="mas" role="alert" hidden/);
  assert.deepEqual(['@Cafe.Luna', 'https://www.instagram.com/cafe.luna/?hl=es', 'cafe luna', 'https://www.instagram.com/p/abc', '<b>'].map(usuarioIg), ['cafe.luna', 'cafe.luna', '', '', '']);
  const n = { nombre: 'Kadus Café', redes: { instagram: 'kadus_mid' } };
  assert.ok(esSuya(n, 'kadus_mid')); assert.ok(esSuya(n, 'Kadus Café')); assert.ok(!esSuya(n, 'cafeteriaimpala')); assert.ok(!esSuya({ nombre: 'Café Luna', redes: {} }, 'lunares'));
});

const H = { competencia: { id: 'h1', tipo: 'competencia', red: 'instagram', autor: 'impala<script>', url: 'https://www.instagram.com/p/Dg/', fecha: '2026-12-03', texto: 'Ven a <b>celebrar</b> . . . . con todos #cafe #merida', metricas: { me_gusta: 3040, comentarios: 1, veces: 22.6, formato: 'video' } },
  anuncio: { id: 'h2', tipo: 'anuncio', red: 'meta_ads', autor: 'Suomi', url: 'https://www.facebook.com/ads/library/?id=1', fecha: '2026-05-29', texto: 'Tu lugar', metricas: { dias_activo: 211, versiones: 2, formato: 'foto' } }, viral: { id: 'h3', tipo: 'viral', red: 'tiktok', autor: 'x', url: 'https://www.tiktok.com/@x/video/1', fecha: '2026-12-25', texto: 'hola', metricas: { me_gusta: 1110, vistas: 4572, compartidos: 3, comentarios: 3 } } };
const A = { giro: { nombre: 'Cafeterías' }, competencia: [{ autor: H.competencia.autor, elegida: true, posts: [H.competencia] }], anuncios: [H.anuncio], virales: [H.viral], ideas: [{ id: 'c-1', nombre: 'Guía', gancho: 'Abre preguntando si ya conocen [nombre de la cafetería]', pasos: ['Muestra', 'Invita'], por_que: 'h3 lo hace', vistas: [H.anuncio] }], visto: { mes: '2026-12-26T14:55:00Z', semana: '2026-12-26T14:55:00Z' }, falta: [], sin_datos: ['otra'] };
const N = { id: 7, nombre: 'Café <i>Luna</i>', ciudad: 'Mérida', tipo: 'Cafetería', frases: { 'c-1': '¿Ya conoces este rincón?' }, competidores: [{ usuario: 'otra' }] };
test('la pantalla: tres capas, ideas con su frase, ligas y nada sin escapar', () => {
  const x = paginaAnalisis(N, A);
  for (const t of ['¿Ya conoces este rincón?', 'si ya conocen Café &lt;i&gt;Luna', '22.6', '3,040 me gusta', '1 comentario<', '211', '2 versiones', '1,110', 'La elegiste tú', 'Visto el 26 de diciembre', '3 de diciembre', 'Todavía no tenemos publicaciones de @otra', 'https://www.tiktok.com/@x/video/1', 'id="competencia"', 'id="anuncios"', 'id="virales"']) assert.ok(x.includes(t), t);
  for (const t of ['<i>Luna', 'impala<script>', '<b>celebrar', 'h3 lo hace', '#merida', '. . .', 'undefined', 'null', 'NaN', '[object']) assert.ok(!x.includes(t), `sobra ${t}`);
  assert.ok(!/noopener/.test(x.replace(/target="_blank" rel="noopener noreferrer nofollow"/g, '')));
  assert.match(paginaAnalisis({ ...N, frases: { 'c-1': '¿Ya conoces este rincón' } }, A), /¿Ya conoces este rincón\?</, 'cierra la pregunta'); assert.ok(!paginaAnalisis(N, A).includes('rincón??'));
  const m = paginaAnalisis({ ...N, frases: {} }, A, { muestra: true, ruta: '/analizador/ejemplo/k/frases' }); assert.match(m, /negocio de muestra/); assert.ok(!m.includes('Cambiar competencia') && !m.includes('Cerrar sesión')); assert.match(m, /data-idea="c-1" hidden/);
  const v = paginaAnalisis(N, { ...A, competencia: [], anuncios: [], virales: [], ideas: [], sin_datos: [] }); assert.match(v, /Todavía no estudiamos tu giro en Mérida/); assert.ok(!v.includes('id="ideas"'));
});
const MAS = { base: { publicaciones: 80, cuentas: 7 }, funciona: { formato: [{ que: 'carrusel', veces: 1.8, ajustado: 1.6, de: 20, cuentas: 5 }, { que: 'foto', veces: 0.6, ajustado: 0.7, de: 30, cuentas: 6 }], dia: [{ que: 'lunes', veces: 1.05, ajustado: 1.03, de: 9, cuentas: 4 }, { que: 'martes', veces: 1, ajustado: 1, de: 9, cuentas: 4 }], hora: [] },
  oportunidades: [{ tema: 'Graduaciones', publican: 3, veces: 1.7, buscan: ['salon <graduacion>'] }], ritmo: [{ autor: 'x', por_semana: 0.4 }, { autor: 'y', por_semana: 3 }], anuncios: { total: 4, lleva_a: [{ que: 'WhatsApp', veces: 3 }], nuevos: ['a'], siguen: 3, se_fueron: 2 },
  dudas: { leidos: 90, dudas: [{ duda: 'Cuánto cuesta', personas: 12, publicaciones: 3 }, { duda: 'Dónde está', personas: 1, publicaciones: 1 }] }, buscan: ['salon <b>xv</b>'], resenas: null, suben: [{ tipo: 'etiqueta', que: 'robotled', videos: 8, cuentas: 6, parte: 0.4, antes: 0.1, nueva: false }], bajan: [], comparado_con: 2,
  temporadas: [{ que: 'Graduaciones de verano', ahora: true, publicar_hasta: new Date('2027-01-15T18:00:00Z'), publicar_desde: new Date('2026-10-15T18:00:00Z'), por_que: 'x', fuentes: ['https://www.inegi.org.mx/a'], criterio: null }], propia: null, resultados: null };
test('lo que se calcula: solo recomienda con diferencia clara, dice de cuántas salió y no enseña secciones vacías', () => {
  const x = paginaAnalisis(N, { ...A, mas: MAS });
  for (const t of ['Carrusel', '1.8 veces lo normal, en 20 publicaciones de 5 cuentas', 'Lo que menos: foto (0.6)', 'Sin diferencia clara: día', '80 publicaciones de 7 cuentas', 'Sale en 3 de cada 100', '@y: 3 por semana', '@x: menos de una por semana', '12 personas', 'De 90 comentarios', '#robotled', 'antes, en 10 de cada 100 y ahora en 40', 'Publícalo hasta el 15 de enero', 'www.inegi.org.mx/a', 'Mandan a WhatsApp (3)', '1 nuevo, 3 siguen y 2 ya no están', 'href="#dudas"', 'Cambiar giro']) assert.ok(x.includes(t), t);
  for (const t of ['<graduacion>', '<b>xv', 'Dónde está', '<b>Lunes', 'undefined', 'null', 'NaN', '[object', 'id="tuyo"', 'reseñas de Google']) assert.ok(!x.includes(t), `sobra ${t}`);
  const nada = paginaAnalisis(N, A); for (const t of ['id="funciona"', 'id="dudas"', 'id="temporadas"', 'href="#funciona"', 'undefined']) assert.ok(!nada.includes(t), `un estudio de antes: sobra ${t}`);
  assert.match(paginaAnalisis(N, { ...A, mas: { ...MAS, comparado_con: 0, suben: [] } }), /desde la segunda semana/); assert.match(paginaAnalisis(N, { ...A, mas: { ...MAS, suben: [] } }), /ningún tema subió/);
  const p = { ...H.competencia, autor: 'yo', metricas: { ...H.competencia.metricas, veces: 1.2, veces_vistas: 6.1, vistas: 9000 } }, t = paginaAnalisis(N, { ...A, mas: { ...MAS, propia: { autor: 'yo', mejores: [p], ritmo: { por_semana: 2 } }, resultados: { medidas: 12, mejores: [{ url: 'https://www.instagram.com/p/x/', red: 'instagram', metricas: { alcance: 300, me_gusta: 9, envios: null } }] } } });
  for (const y of ['Lo que te funciona a ti', '6.1</b> <span>veces sus vistas normales', '9,000 vistas', 'Publicas 2 veces por semana', '12 publicaciones medidas', '300 personas · 9 me gusta<']) assert.ok(t.includes(y), y);
});
test('buscar y confirmar: lo que escribió vuelve escapado', () => {
  assert.match(paginaEntrada({ falta: 'nombre', valor: '"><img src=x>' }), /value="&quot;&gt;&lt;img src=x&gt;"/);
  const p = paginaCual({ id: 'u', opciones: [{ nombre: 'A & B', direccion: 'C. 1, Centro, 97000 Mérida, Yuc., México', tipo: 'Bar' }], entrada: 'a', de: 'base' }); assert.match(p, /A &amp; B/); assert.match(p, /Ninguno es el mío/); assert.ok(!paginaCual({ id: 'u', opciones: [], entrada: 'a', de: 'google' }).includes('Ninguno es el mío'));
  assert.equal(dia('2026-12-26T03:00:00Z'), '25 de diciembre', 'hora de Mérida'); assert.match(dia('2024-01-05'), /5 de enero de 2024/); assert.ok(NOMBRES.includes('analizador_clientes'));
});
