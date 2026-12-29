// Agencias (29-dic-2026): lo que se entiende de lo que pegan, lo que se lee de una página y que nadie se asome a la red de adentro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEntrada, ligaDeRed, usuarioDicho } from '../src/agencias/entrada.js';
import { completar, diez, investigar, leerPagina, nombreDeTitulo } from '../src/agencias/ficha.js';
import { abrir, esPublica } from '../src/agencias/red_segura.js';
import { leerDatos } from '../src/agencias/index.js';
import { armar, giroGuardado } from '../src/agencias/brief.js';

test('Con uno solo basta: cada enlace se entiende por lo que es', () => {
  for (const [t, tipo, url] of [
    ['https://maps.app.goo.gl/AbC', 'google'], ['https://www.google.com/maps/place/Cafe+Luna/@28.6,-106.0,17z', 'google'], ['https://g.page/cafeluna', 'google'],
    ['cafeluna.mx', 'web', 'https://cafeluna.mx/'], ['https://www.cafeluna.mx/menu?x=1', 'web', 'https://www.cafeluna.mx/'],
    ['https://www.instagram.com/CafeLuna/?hl=es', 'instagram', 'https://www.instagram.com/cafeluna/'], ['@cafeluna', 'instagram', 'https://www.instagram.com/cafeluna/'], ['https://m.facebook.com/cafeluna/', 'facebook', 'https://www.facebook.com/cafeluna'],
    ['https://www.tiktok.com/@cafe.luna?_r=1', 'tiktok', 'https://www.tiktok.com/@cafe.luna'], ['https://twitter.com/CafeLuna', 'x', 'https://x.com/CafeLuna'], ['x.com/CafeLuna', 'x', 'https://x.com/CafeLuna'],
    ['https://www.youtube.com/@CafeLuna/videos', 'youtube', 'https://www.youtube.com/@CafeLuna'], ['https://youtube.com/channel/UC1234', 'youtube', 'https://www.youtube.com/channel/UC1234'], ['Café Luna', 'nombre'], ['Café Luna, Chihuahua', 'nombre']]) {
    const e = leerEntrada(t); assert.equal(e.tipo, tipo, t); if (url) assert.equal(e.url, url, t);
  }
});
test('Lo que no es de un perfil se dice, y no se toma como si fuera el negocio', () => {
  for (const [t, red] of [['https://www.tiktok.com/foryou', 'tiktok'], ['https://youtu.be/abc123', 'youtube'], ['https://x.com/home', 'x'], ['https://www.instagram.com/p/AbC/', 'instagram'], ['https://www.facebook.com/watch', 'facebook']]) assert.deepEqual([leerEntrada(t).tipo, leerEntrada(t).falta, leerEntrada(t).red], ['vacio', 'perfil', red], t);
  for (const t of ['', '  ', 'ab']) assert.equal(leerEntrada(t).tipo, 'vacio');
  assert.equal(ligaDeRed('instagram', ''), ''); assert.equal(ligaDeRed('instagram', 'https://www.tiktok.com/@x'), null); assert.equal(ligaDeRed('tiktok', '@cafe.luna'), 'https://www.tiktok.com/@cafe.luna'); assert.equal(ligaDeRed('youtube', 'CafeLuna'), 'https://www.youtube.com/@CafeLuna');
  assert.equal(usuarioDicho('https://x.com/CafeLunaMx'), 'Cafe Luna Mx'); assert.equal(usuarioDicho('https://www.youtube.com/channel/UC12'), '');
});

const HTML = `<html><head><title>Clínica Sol | Dentistas en Chihuahua</title><meta name="description" content="Dentistas &amp; ortodoncia"><meta property="og:image" content="/hero.jpg">
<script type="application/ld+json">{"@graph":[{"@type":"WebSite","name":"Otro"},{"@type":"Dentist","name":"Clínica Sol","telephone":"+52 614 555 0001","address":{"streetAddress":"Av. Uno 5","addressLocality":"Chihuahua"}}]}</script></head>
<body><script>var x="<a href='https://x.com/malo'>"</script><a href="tel:6145550002">Llámanos</a><a href="https://wa.me/5216145550003?text=hola">WhatsApp</a><a href="https://www.instagram.com/clinicasol/">IG</a><a href="https://www.facebook.com/sharer/sharer.php?u=x">Compartir</a><a href="https://www.youtube.com/@ClinicaSol">YT</a>
<img src="/logo.png"><img src="/foto1.jpg" width="1200" height="800"><img src="/chica.jpg" width="60"><img srcset="/a-300.jpg 300w, /a-1200.jpg 1200w" src="/a-300.jpg"><p>Limpieza dental y brackets.</p></body></html>`;
test('De su página salen su nombre, su WhatsApp, sus redes y sus fotos', () => {
  const p = leerPagina(HTML, 'https://clinicasol.mx/');
  assert.equal(p.nombre, 'Clínica Sol'); assert.equal(p.whatsapp, '6145550003'); assert.equal(p.telefono, '6145550003'); assert.equal(p.direccion, 'Av. Uno 5, Chihuahua'); assert.equal(p.descripcion, 'Dentistas & ortodoncia');
  assert.equal(p.redes.instagram, 'https://www.instagram.com/clinicasol/'); assert.equal(p.redes.facebook, undefined); assert.equal(p.redes.x, undefined, 'lo que está dentro de un script no es un enlace'); assert.equal(p.redes.youtube, 'https://www.youtube.com/@ClinicaSol');
  assert.deepEqual(p.fotos, ['https://clinicasol.mx/hero.jpg', 'https://clinicasol.mx/foto1.jpg', 'https://clinicasol.mx/a-1200.jpg']);
  assert.match(p.texto, /Limpieza dental y brackets/); assert.doesNotMatch(p.texto, /malo/);
  assert.equal(nombreDeTitulo('Café Luna (@cafeluna) • Fotos y videos de Instagram'), 'Café Luna'); assert.equal(nombreDeTitulo('Just a moment...'), ''); assert.equal(nombreDeTitulo('TikTok - Make Your Day'), '');
  assert.equal(diez('+52 1 614 555 0001'), '6145550001'); assert.equal(diez('12345'), '');
});

test('Una dirección de adentro no se abre, ni directo ni a medio camino', async (t) => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '172.17.0.2', '192.168.1.1', '169.254.169.254', '100.64.1.1', '0.0.0.0', '::1', 'fd12::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::a00:1']) assert.equal(esPublica(ip), false, ip);
  for (const ip of ['8.8.8.8', '72.62.1.1', '2606:4700::1111']) assert.equal(esPublica(ip), true, ip);
  for (const u of ['http://localhost/', 'http://127.0.0.1/', 'http://2130706433/', 'http://[::1]/', 'http://169.254.169.254/latest/', 'ftp://ejemplo.com/', 'https://ejemplo.com:8080/', 'https://a:b@ejemplo.com/', 'file:///etc/passwd']) await assert.rejects(abrir(u), /no es una página de internet/, u);
  // La página de afuera que manda hacia adentro: cada salto se revisa igual.
  const idas = [], pedir = async (u) => { idas.push(u.href); return u.hostname === 'uno.mx' ? { a: 'https://dos.mx/x' } : u.hostname === 'dos.mx' ? { a: 'http://169.254.169.254/' } : { status: 200, tipo: 'text/html', cuerpo: Buffer.from('hola') }; };
  await assert.rejects(abrir('https://uno.mx/', { pedir }), /no es una página de internet/); assert.deepEqual(idas, ['https://uno.mx/', 'https://dos.mx/x']);
  await assert.rejects(abrir('https://a.mx/', { pedir: async () => ({ a: '/otra' }) }), /de un lado a otro/);
  assert.equal((await abrir('https://bien.mx/', { pedir })).status, 200);
  // Un nombre que por dentro es de aquí tampoco pasa: se revisa al conectar.
  const { default: dns } = await import('node:dns'), antes = dns.lookup; t.after(() => { dns.lookup = antes; });
  dns.lookup = (h, o, cb) => cb(null, [{ address: '10.0.0.9', family: 4 }]);
  await assert.rejects(abrir('http://engaña.mx/'), /no es una página de internet/);
});

const LUGAR = { place_id: 'ChIJ_clinica_sol_1', nombre: 'Clínica Sol', direccion: 'Av. Uno 5, Centro, 31000 Chihuahua, Chih., México', tipo: 'Dentista', web: 'https://clinicasol.mx/' };
const pagina = async () => ({ url: 'https://clinicasol.mx/', status: 200, tipo: 'text/html', cuerpo: Buffer.from(HTML) });
const nada = { gasto: async () => {}, log: () => {}, invocar: async () => ({ certeza: 'baja', instagram: 'https://www.instagram.com/otro/' }) };
test('Busca con lo que haya: el nombre lleva su ciudad y de su página sale con quién comparar', async () => {
  const pedidos = [], buscar = async (x) => { pedidos.push(x); return { opciones: [LUGAR, { ...LUGAR, place_id: 'otro', web: 'https://otro.mx/' }], texto: x }; };
  const n = await investigar('Clínica Sol', { ciudad: 'Chihuahua', buscar, ...nada });
  assert.equal(n.opciones.length, 2); assert.equal(pedidos[0], 'Clínica Sol, Chihuahua');
  const w = await investigar('clinicasol.mx', { buscar, abrir: pagina, ...nada });
  assert.equal(w.opciones.length, 1, 'solo el que tiene esa misma página'); assert.equal(w.datos.whatsapp, '6145550003');
  const y = await investigar('https://www.tiktok.com/@clinica.sol', { ciudad: 'Chihuahua', buscar, abrir: async () => { throw new Error('bloqueado'); }, ...nada });
  assert.equal(pedidos.at(-1), 'clinica sol, Chihuahua'); assert.equal(y.datos.redes.tiktok, 'https://www.tiktok.com/@clinica.sol');
  const corto = await investigar('https://vm.tiktok.com/ZM1/', { buscar, abrir: async (u) => (/vm\./.test(u) ? { url: 'https://www.tiktok.com/@clinica.sol?x=1', status: 200, tipo: 'text/html', cuerpo: Buffer.from('<title>Clínica Sol | TikTok</title>') } : pagina()), ...nada });
  assert.equal(corto.tipo, 'tiktok');
  const tope = await investigar('Clínica Sol', { buscar: async () => assert.fail('no debía gastar'), permiso: async () => false, ...nada });
  assert.equal(tope.falta, 'limite'); assert.equal(tope.datos.nombre, 'Clínica Sol');
});
test('Junta su ficha, su página y sus redes, y dice de dónde salió cada cosa', async () => {
  process.env.GOOGLE_PLACES_KEY = 'k';
  const g = { displayName: { text: 'Clínica Sol' }, formattedAddress: LUGAR.direccion, primaryTypeDisplayName: { text: 'Dentista' }, nationalPhoneNumber: '614 555 0001', websiteUri: 'https://clinicasol.mx/', rating: 4.8, userRatingCount: 90, addressComponents: [{ types: ['locality'], longText: 'Chihuahua' }, { types: ['administrative_area_level_1'], longText: 'Chihuahua' }] };
  const c = await completar({ redes: { tiktok: 'https://www.tiktok.com/@sol' }, ciudad: '' }, LUGAR, { ...nada, abrir: pagina, pedir: async () => new Response(JSON.stringify(g)) });
  assert.equal(c.ciudad, 'Chihuahua'); assert.equal(c.giro, 'Dentista'); assert.equal(c.telefono, '6145550001'); assert.equal(c.whatsapp, '6145550003');
  assert.deepEqual([c.de.tiktok, c.de.instagram, c.de.web], ['agencia', 'web', 'google']); assert.equal(c.redes.facebook, undefined, 'lo que internet no sabe con certeza no entra');
  const sola = await completar({ redes: {}, ciudad: '' }, { ...LUGAR, web: null }, { ...nada, abrir: pagina, pedir: async () => new Response(JSON.stringify({ ...g, websiteUri: 'https://www.instagram.com/clinicasol/' })) });
  assert.equal(sola.web, undefined, 'su Instagram no es su página'); assert.equal(sola.redes.instagram, 'https://www.instagram.com/clinicasol/');
  const sin = await completar({ nombre: 'Taller Paco', redes: {}, ciudad: 'Parral' }, null, { ...nada, invocar: async () => ({ certeza: 'alta', facebook: 'https://www.facebook.com/tallerpaco', web: 'https://www.facebook.com/tallerpaco', a_que_se_dedica: 'Taller mecánico' }) });
  assert.equal(sin.giro, 'Taller mecánico'); assert.equal(sin.de.facebook, 'internet'); assert.ok(!sin.web);
});

test('Lo que escribe la agencia manda, y lo mal escrito se le dice en su campo', () => {
  const antes = { nombre: 'A', giro: 'Dentista', ciudad: 'Chihuahua', direccion: 'Uno 5', web: 'https://a.mx/', texto: 'viejo', fotos: ['x'], redes: { instagram: 'https://www.instagram.com/a/' }, de: { instagram: 'internet' }, google: { addressComponents: [1], photos: [2] } };
  const bien = leerDatos({ nombre: ' Clínica  Sol ', giro: 'Dentista', ciudad: 'Parral', direccion: 'Dos 6', whatsapp: '+52 614 555 0001', web: 'b.mx', instagram: '@sol', notas: 'x' }, antes);
  assert.deepEqual(bien.mal, {}); assert.equal(bien.datos.nombre, 'Clínica Sol'); assert.equal(bien.datos.whatsapp, '6145550001'); assert.equal(bien.datos.web, 'https://b.mx'); assert.equal(bien.datos.texto, null); assert.deepEqual(bien.datos.fotos, []);
  assert.equal(bien.datos.google.addressComponents, undefined, 'la dirección de Google ya no manda'); assert.ok(bien.datos.google.photos); assert.equal(bien.datos.de.instagram, 'agencia');
  assert.deepEqual(Object.keys(leerDatos({ nombre: '', giro: '', ciudad: '', whatsapp: '123', web: 'hola', tiktok: 'https://facebook.com/a' }, antes).mal).sort(), ['ciudad', 'giro', 'nombre', 'tiktok', 'web', 'whatsapp']);
});

test('El brief sirve para cualquier giro y no pone a nadie en Mérida', () => {
  const ia = (x) => ({ giro_texto: 'Clínica dental', tipo: 'clinica', subtipo: 'dental', estilo: 'fresco', items: [{ nombre: 'Limpieza' }], faq: [], ...x }), d = { nombre: 'Clínica Sol', giro: 'Dentista', ciudad: 'Chihuahua', estado: 'Chihuahua', telefono: '6145550001', redes: { tiktok: 'https://www.tiktok.com/@sol' } };
  const b = armar(d, { folio: 'aaaa11' }, ia());
  assert.equal(b.negocio.arquetipo, 'clinica'); assert.equal(b.negocio.subtipo, 'dental'); assert.equal(b.negocio.ciudad, 'Chihuahua'); assert.doesNotMatch(JSON.stringify(b), /M[eé]rida|Yucat/); assert.equal(b.contacto.redes.tiktok, 'https://www.tiktok.com/@sol');
  assert.equal(armar(d, {}, ia({ tipo: 'tienda', subtipo: 'dental' })).negocio.subtipo, undefined, 'un subtipo de otro giro no pasa');
  for (const [x, giro, arq] of [[{ tipo: 'restaurante', subtipo: 'cafeteria_panaderia' }, 'cafeteria', 'restaurante'], [{ tipo: 'belleza', giro_texto: 'Barbería' }, 'belleza', 'servicios'], [{ tipo: 'oficios' }, 'oficios', 'oficios']]) { const y = ia(x), z = { ...d, giro: '' }; assert.equal(giroGuardado(y, z), giro); assert.equal(armar(z, {}, y).negocio.arquetipo, arq); }
});

test('Un enlace que no dice el nombre lo pide, y no busca otra cosa', async () => {
  const { investigar } = await import('../src/agencias/ficha.js'), buscados = [], d = { abrir: async () => { throw new Error('no'); }, buscar: async (x) => { buscados.push(x); return { opciones: [], texto: x }; }, log: () => {} };
  for (const u of ['https://www.facebook.com/profile.php?id=100', 'https://www.youtube.com/channel/UC1234567', 'https://g.page/algo', 'https://business.google.com/n/123']) { const r = await investigar(u, { ciudad: 'Chihuahua', ...d }); assert.equal(r.falta, 'nombre', u); assert.equal(r.datos.nombre, '', u); }
  assert.deepEqual(buscados, []);
  assert.equal((await investigar('https://www.facebook.com/pages/Cafe-Luna/123', { ciudad: 'Chihuahua', ...d })).datos.nombre, 'Cafe Luna'); assert.deepEqual(buscados, ['Cafe Luna, Chihuahua']);
});

test('Una página con ruta se conserva, y una prestada no le pone su nombre al negocio', async () => {
  const { investigar } = await import('../src/agencias/ficha.js'), d = { abrir: async (u) => ({ status: 200, tipo: 'text/html', url: u, cuerpo: Buffer.from('<title>Café Luna | Linktree</title><meta property="og:site_name" content="Linktree"><a href="https://instagram.com/cafeluna">ig</a>') }), buscar: async (x) => ({ opciones: [], texto: x }), log: () => {} };
  assert.equal(leerEntrada('https://sites.google.com/view/cafe-luna').url, 'https://sites.google.com/view/cafe-luna');
  const r = await investigar('https://linktr.ee/cafeluna', { ciudad: 'Chihuahua', ...d }); assert.equal(r.datos.nombre, 'Café Luna'); assert.equal(r.datos.web, null); assert.match(r.datos.redes.instagram, /cafeluna/);
  assert.equal((await investigar('https://linktr.ee/cafeluna', { ...d, abrir: async () => { throw new Error('no'); } })).datos.nombre, 'cafeluna');
  assert.equal(usuarioDicho('https://cafe-luna.wixsite.com/website'), 'cafe luna'); assert.equal(usuarioDicho('https://www.canva.com/design/DAF1/x'), ''); assert.equal(usuarioDicho('https://sites.google.com/view/cafe-luna'), 'cafe luna');
  assert.equal(leerEntrada('https://wa.me/526145550001').falta, 'whatsapp');
});
