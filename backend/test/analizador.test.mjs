// Analizador de TimeWins (src/analizador): qué se entiende de lo que pega el cliente, qué frase pasa y qué dice la pantalla.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEntrada, deMaps, abrirCorta, ciudadDe, donde, buscar, redesDe } from '../src/analizador/lugares.js';
import { revisarFrase } from '../src/analizador/frases.js';
import { usuarioIg, esSuya } from '../src/analizador/datos.js';
import { dia, paginaAnalisis, paginaCual, paginaEntrada } from '../src/analizador/pagina.js';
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
});
test('su competencia: cuentas bien escritas, y lo suyo no cuenta', () => {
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
test('buscar y confirmar: lo que escribió vuelve escapado', () => {
  assert.match(paginaEntrada({ falta: 'nombre', valor: '"><img src=x>' }), /value="&quot;&gt;&lt;img src=x&gt;"/);
  const p = paginaCual({ id: 'u', opciones: [{ nombre: 'A & B', direccion: 'C. 1, Centro, 97000 Mérida, Yuc., México', tipo: 'Bar' }], entrada: 'a', de: 'base' }); assert.match(p, /A &amp; B/); assert.match(p, /Ninguno es el mío/); assert.ok(!paginaCual({ id: 'u', opciones: [], entrada: 'a', de: 'google' }).includes('Ninguno es el mío'));
  assert.equal(dia('2026-12-26T03:00:00Z'), '25 de diciembre', 'hora de Mérida'); assert.match(dia('2024-01-05'), /5 de enero de 2024/); assert.ok(NOMBRES.includes('analizador_clientes'));
});
