// Quedarse con una publicación (31-dic-2026): traer el archivo del día, los botones de la página y lo que hacen en cada celular.
// La ruta con su acceso va en calendario_descargar_pg.test.mjs.
process.env.NODE_ENV = 'test';
import test from 'node:test';
import assert from 'node:assert/strict';

const { config } = await import('../src/config.js');
Object.assign(config, { publicadorUrl: 'http://publicador_api:3000', publicUrl: 'https://api.prueba', urlClientes: 'https://websites.prueba' });
const { TIEMPOS, delAnuncio, nombreArchivo, permitida, traer } = await import('../src/calendario/descargar.js');
const { accionesDelDia } = await import('../src/calendario/guardar.js');
const { paginaCalendario } = await import('../src/calendario/pagina.js');
const { PLANES } = await import('../src/calendario/precio_del_dia.js');

const VIDEO = 'https://publicador.timewins.ai/media/3.mp4', FOTO = 'https://api.prueba/chat/archivos/a-1.jpg';
const video = { dia: 3, video: VIDEO, imagen: FOTO, texto: 'x' }, foto = { dia: 4, video: null, imagen: FOTO, texto: 'x' };
const contesta = (cuerpo, status = 200, h = {}) => { const van = []; return { van, bajar: async (u, o) => { van.push({ u: String(u), ...o }); return new Response(cuerpo, { status, headers: h }); } }; };
const junta = async (c) => Buffer.from(await new Response(c).arrayBuffer()).toString();

/* ---------------- El archivo ---------------- */
test('solo https y solo nuestros dominios; la dirección interna del publicador no cuenta', () => {
  for (const u of [VIDEO, FOTO, 'https://websites.prueba/chat/archivos/a.jpg']) assert.ok(permitida(u), u);
  for (const u of ['http://publicador.timewins.ai/media/3.mp4', 'http://publicador_api:3000/media/3.mp4', 'https://publicador.timewins.ai.malo.mx/3.mp4', 'https://publicador.timewins.ai:8443/3.mp4', 'https://a:b@publicador.timewins.ai/3.mp4', 'https://127.0.0.1/x', 'file:///etc/passwd', 'x', null]) assert.equal(permitida(u), null, String(u));
});

test('nombre del archivo: el negocio y el día, sin acentos ni signos', () => {
  assert.equal(nombreArchivo('Café Ñandú & Co. "La 5"', 3, 'video/mp4'), 'cafe-nandu-co-la-5-dia-3.mp4');
  assert.equal(nombreArchivo('../../\r\nx: y', 12, 'image/jpeg'), 'x-y-dia-12.jpg');
  assert.equal(nombreArchivo('☕', 1, 'image/webp'), 'publicacion-dia-1.webp');
  assert.equal(nombreArchivo('a'.repeat(59) + ' bcd', 1, 'image/png'), `${'a'.repeat(59)}-dia-1.png`);
});

test('llegó por el anuncio; el cliente de una agencia, que también lleva la marca, no', () => {
  assert.equal(delAnuncio({ anuncio_en: new Date() }), true);
  for (const n of [{ anuncio_en: null }, {}, null, undefined, { anuncio_en: new Date(), agencia: { id: 1 } }]) assert.equal(delAnuncio(n), false);
});

test('entrega el video con su nombre, tipo y tamaño, y sin seguir saltos', async () => {
  const f = contesta('contenido', 200, { 'content-type': 'video/mp4', 'content-length': '9' }), r = await traer(video, { negocio: 'Café Sol', bajar: f.bajar });
  assert.equal(f.van[0].u, VIDEO, 'el video, no su imagen'); assert.equal(f.van[0].redirect, 'error'); assert.equal(f.van[0].headers['accept-encoding'], 'identity'); assert.ok(f.van[0].signal);
  assert.deepEqual(r.cabeceras, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff', 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="cafe-sol-dia-3.mp4"', 'content-length': '9' });
  assert.equal(r.status, 200); assert.equal(await junta(r.cuerpo), 'contenido');
});

test('sin video baja la imagen, y si no dice cuánto pesa se le pone', async () => {
  const f = contesta(new Blob(['foto!']).stream(), 200, { 'content-type': 'image/jpeg' }), r = await traer(foto, { negocio: 'Sol', bajar: f.bajar });
  assert.equal(f.van[0].u, FOTO); assert.equal(r.cabeceras['content-length'], '5'); assert.equal(r.cabeceras['content-disposition'], 'attachment; filename="sol-dia-4.jpg"'); assert.equal(await junta(r.cuerpo), 'foto!');
});

test('por partes: pasa el Range y contesta 206 o 416 como el original; uno raro no pasa', async () => {
  const f = contesta('ido', 206, { 'content-type': 'video/mp4', 'content-length': '3', 'content-range': 'bytes 6-8/9' }), r = await traer(video, { negocio: 'Sol', rango: 'bytes=6-8', bajar: f.bajar });
  assert.equal(f.van[0].headers.range, 'bytes=6-8'); assert.equal(r.status, 206); assert.equal(r.cabeceras['content-range'], 'bytes 6-8/9'); assert.equal(r.cabeceras['accept-ranges'], 'bytes'); assert.equal(await junta(r.cuerpo), 'ido');
  const g = contesta(null, 416, { 'content-range': 'bytes */9' }), s = await traer(video, { negocio: 'Sol', rango: 'bytes=99-', bajar: g.bajar });
  assert.deepEqual([s.status, s.cabeceras['content-range'], s.cuerpo], [416, 'bytes */9', null]);
  const h = contesta('x', 200, { 'content-type': 'video/mp4' }); await traer(video, { negocio: 'Sol', rango: 'bytes=0-1, 5-6', bajar: h.bajar }); assert.equal(h.van[0].headers.range, undefined);
});

test('archivo que ya no está, caído, que no es lo que dice ser o de otro dominio', async () => {
  const no = (p, f, status) => assert.rejects(traer(p, { negocio: 'Sol', bajar: f.bajar || f }), (e) => e.status === status, String(status));
  await no(video, contesta('no', 404), 404); await no(video, contesta('no', 410), 404); await no(video, contesta('no', 500), 502);
  await no(video, async () => { throw new TypeError('fetch failed'); }, 502);
  await no(video, contesta('<h1>Error</h1>', 200, { 'content-type': 'text/html' }), 502);
  await no(foto, contesta('x', 200, { 'content-type': 'video/mp4' }), 502);
  await no({ ...video, video: 'https://otro.mx/3.mp4' }, () => assert.fail('no debe salir'), 502);
  assert.equal((await traer(video, { negocio: 'Sol', bajar: contesta('x', 200, { 'content-type': 'application/octet-stream' }).bajar })).cabeceras['content-type'], 'video/mp4', 'sin tipo útil, por su terminación');
});

test('no se queda esperando: ni a que conteste, ni a que siga mandando', async () => {
  const alCorte = (s) => new Promise((_, no) => s.addEventListener('abort', () => no(new DOMException('cortado', 'AbortError'))));
  await assert.rejects(traer(video, { negocio: 'Sol', tiempos: { ...TIEMPOS, contesta: 20 }, bajar: (u, o) => alCorte(o.signal) }), /tardó demasiado/);
  let k = 0;
  const r = await traer(video, { negocio: 'Sol', tiempos: { ...TIEMPOS, pedazo: 20 }, bajar: async (u, o) => new Response(new ReadableStream({ pull(c) { if (!k++) return c.enqueue(Buffer.from('a')); return alCorte(o.signal); } }), { headers: { 'content-type': 'video/mp4', 'content-length': '9' } }) });
  await assert.rejects(junta(r.cuerpo));
});

test('no lo carga entero en memoria, y si el celular cierra a la mitad deja de traerlo', async () => {
  let pedazos = 0, cerrado = false, signal;
  const r = await traer(video, { negocio: 'Sol', bajar: async (u, o) => { signal = o.signal; return new Response(new ReadableStream({ pull(c) { pedazos++; c.enqueue(new Uint8Array(1000)); }, cancel() { cerrado = true; } }), { headers: { 'content-type': 'video/mp4', 'content-length': '99999000' } }); } });
  const lee = r.cuerpo.getReader(); await lee.read(); await new Promise((s) => setTimeout(s, 20));
  assert.ok(pedazos < 6, `trajo ${pedazos}`); await lee.cancel(); assert.ok(cerrado && signal.aborted);
  const h = await traer(video, { negocio: 'Sol', solo: 'cabeceras', bajar: async (u, o) => { signal = o.signal; return new Response('contenido', { headers: { 'content-type': 'video/mp4', 'content-length': '9' } }); } });
  assert.deepEqual([h.cuerpo, h.cabeceras['content-length'], signal.aborted], [null, '9', true]);
});

/* ---------------- La página ---------------- */
const cal = (x = {}) => ({ token: 'T', negocio: 'Sol', mes: '2027-02', color: '#1b2452', logo: null, flotante: false, publicaciones: [video, foto], ...x });
const formas = { suelto: {}, liga: { rec: { paso: 'publicaciones', sigue: { url: '/x', boton: 'Elegir mi dominio' } } }, cliente: { cliente: true }, equipo: { equipo: true }, operadora: { equipo: true, operador: true, revisa: { faltan: [3] } } };
test('los botones salen solo cuando se le pide a la página, en todas sus formas', () => {
  for (const [k, o] of Object.entries(formas)) {
    const sin = paginaCalendario(cal(), PLANES, o), con = paginaCalendario(cal(), PLANES, { ...o, guarda: true });
    assert.doesNotMatch(sin, /descargar|Copiar texto|guarda\.|class="guarda/, k);
    assert.match(con, /<a class="elegir lleno baja"/, k); assert.match(con, /<button type="button" class="elegir copia">Copiar texto<\/button>/, k); assert.match(con, /class="dice" role="status" aria-live="polite"/, k);
    assert.ok(con.includes("'/calendario/'+D.token+'/descargar/'+p.dia+(D.equipo?'?eq=1':'')"), k);
    // Los de siempre siguen donde estaban, y después de los nuevos.
    const barra = (h) => h.match(/<div class="barra">.*?<\/div>/)?.[0]; assert.equal(barra(con), barra(sin), k);
    if (o.cliente || o.operador) assert.ok(con.indexOf('class="decide"') > con.indexOf('class="guarda"'), k);
    for (const h of [sin, con]) for (const [, js] of h.matchAll(/<script>([^]*?)<\/script>/g)) new Function(js);
  }
});

/* ---------------- En el celular ---------------- */
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1', ANDROID = 'Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile', COMPU = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130';
const error = (name) => Object.assign(new Error(name), { name });
/** Una ventana de mentira. share: lo que contesta el celular en cada intento (un error o nada); sin él, no se puede compartir. */
function ventana({ ua = IPHONE, share = null, tactil = true, puntos = 5, trae, escribe, copiaVieja = true } = {}) {
  const el = () => ({ textContent: '', hidden: false, href: '', a: {}, setAttribute(k, v) { this.a[k] = v; }, removeAttribute(k) { delete this.a[k]; }, focus() { v.foco = this; } });
  const x = { baja: el(), copia: el(), dice: el(), otra: el() }, campos = [], v = { ...x, compartidos: [], pedidas: [], copiados: [], campos, foco: null };
  const z = { querySelector: (s) => x[s.slice(1)], append: (c) => campos.push(c) };
  const doc = { createElement: () => ({ style: {}, focus() { v.foco = this; }, select() {}, setSelectionRange() {}, remove() { campos.splice(campos.indexOf(this), 1); } }), execCommand: () => { if (copiaVieja) v.copiados.push(campos[0].value); return copiaVieja; } };
  const nav = { userAgent: ua, maxTouchPoints: puntos, ...(share ? { canShare: (d) => d.files.every((f) => f instanceof File), share: async (d) => { v.compartidos.push(d); const r = share.shift(); if (r) throw r; } } : {}), ...(escribe ? { clipboard: { writeText: async (t) => { await escribe(t); v.copiados.push(t); } } } : {}) };
  const normal = async () => new Response('video', { headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="sol-dia-3.mp4"' } });
  // Como en la página: del texto de la función, sin nada de este archivo a la mano.
  v.g = new Function('z', 'o', `return (${accionesDelDia})(z,o)`)(z, { nav, doc, tactil, trae: async (u, o) => { v.pedidas.push(u); return (trae || normal)(u, o); } });
  v.toca = async (b) => { let paro = false; await b.onclick({ preventDefault() { paro = true; } }); return paro ? 'aqui' : 'liga'; };
  v.g.pinta(video, '/d/3');
  return v;
}

test('iPhone: abre el menú de compartir con el archivo, y nada se baja antes de tocar', async () => {
  const v = ventana({ share: [null] });
  assert.deepEqual([v.baja.textContent, v.baja.href, v.otra.textContent, v.otra.href, v.otra.hidden, v.pedidas.length], ['Guardar video', '/d/3', 'Descargar el archivo', '/d/3', false, 0]);
  const t = v.toca(v.baja); assert.equal(v.baja.textContent, 'Preparando el video'); assert.equal(v.baja.a['aria-busy'], 'true'); assert.match(v.dice.textContent, /elige "Guardar video"/);
  assert.equal(await t, 'aqui'); const [{ files: [f], ...mas }] = v.compartidos;
  assert.deepEqual([f.name, f.type, await f.text(), mas], ['sol-dia-3.mp4', 'video/mp4', 'video', {}], 'solo el archivo: con texto el iPhone quita "Guardar video"');
  assert.deepEqual([v.baja.textContent, v.baja.a['aria-busy'], v.dice.textContent], ['Guardar video', undefined, 'Listo.']);
  assert.equal(await v.toca(v.otra), 'liga', 'la descarga normal sigue siendo una liga'); assert.match(v.dice.textContent, /app Archivos.*Safari/);
  v.g.pinta(foto, '/d/4'); assert.equal(v.baja.textContent, 'Guardar imagen');
  assert.equal(ventana({ share: [], ua: 'Mozilla/5.0 (Macintosh) Safari', puntos: 5 }).otra.textContent, 'Descargar el archivo', 'el iPad dice que es una Mac');
});

test('iPhone: si el toque caducó mientras se bajaba, el segundo toque lo abre al instante y sin bajarlo otra vez', async () => {
  const v = ventana({ share: [error('NotAllowedError'), null] });
  await v.toca(v.baja); assert.equal(v.baja.textContent, 'Ya está, toca para guardarlo'); assert.match(v.dice.textContent, /Toca otra vez/);
  const t = v.toca(v.baja); assert.equal(v.compartidos.length, 2, 'se abre en el mismo toque, sin esperar nada'); await t;
  assert.equal(v.pedidas.length, 1); assert.equal(v.compartidos[1].files[0], v.compartidos[0].files[0]); assert.equal(v.baja.textContent, 'Guardar video'); assert.equal(v.dice.textContent, 'Listo.');
});

test('si el navegador nunca deja compartir, no se queda pidiendo otro toque: manda a la descarga', async () => {
  const v = ventana({ share: [error('NotAllowedError'), error('NotAllowedError')] });
  await v.toca(v.baja); await v.toca(v.baja);
  assert.deepEqual([v.baja.textContent, v.dice.textContent, v.otra.hidden], ['Guardar video', 'No se pudo. Toca "Descargar el archivo".', false]);
});

test('cerrar el menú no es un error, y volver a tocar no lo baja otra vez', async () => {
  const v = ventana({ share: [error('AbortError'), null] });
  await v.toca(v.baja); assert.deepEqual([v.baja.textContent, v.dice.textContent], ['Guardar video', '']);
  await v.toca(v.baja); assert.equal(v.pedidas.length, 1); assert.equal(v.dice.textContent, 'Listo.');
});

test('si no se pudo traer, lo dice y se puede volver a intentar', async () => {
  let n = 0; const v = ventana({ share: [null], trae: async () => (n++ ? new Response('v', { headers: { 'content-type': 'video/mp4' } }) : new Response('no', { status: 502 })) });
  await v.toca(v.baja); assert.deepEqual([v.baja.textContent, v.baja.a['aria-busy'], v.compartidos.length], ['Guardar video', undefined, 0]); assert.match(v.dice.textContent, /No se pudo/);
  await v.toca(v.baja); assert.equal(v.compartidos[0].files[0].name, 'publicacion-dia-3.mp4');
});

test('si cambia de día o cierra mientras se prepara, no se abre el menú con el anterior', async () => {
  let suelta, corte; const v = ventana({ share: [null], trae: (u, o) => new Promise((ok) => { corte = o.signal; suelta = () => ok(new Response('v', { headers: { 'content-type': 'video/mp4' } })); }) });
  const t = v.toca(v.baja); await v.toca(v.baja); assert.equal(v.pedidas.length, 1, 'dos toques seguidos no lo bajan dos veces');
  v.g.pinta(foto, '/d/4'); assert.ok(corte.aborted); suelta(); await t;
  assert.deepEqual([v.compartidos.length, v.baja.textContent, v.dice.textContent], [0, 'Guardar imagen', '']);
  const u = v.toca(v.baja); v.g.olvida(); suelta(); await u; assert.equal(v.compartidos.length, 0);
});

test('Android: guardar es descargar, que ahí sí llega a la galería; compartir va aparte', async () => {
  const v = ventana({ ua: ANDROID, share: [error('NotAllowedError'), null] });
  assert.deepEqual([v.baja.textContent, v.otra.textContent, v.otra.hidden], ['Guardar video', 'Compartir', false]);
  assert.equal(await v.toca(v.baja), 'liga'); assert.equal(v.pedidas.length, 0); assert.equal(v.dice.textContent, 'Se está descargando. Si no empieza, abre esta página en Chrome.');
  assert.equal(await v.toca(v.otra), 'aqui'); assert.deepEqual([v.baja.textContent, v.otra.textContent], ['Guardar video', 'Ya está, toca para compartirlo']);
  await v.toca(v.otra); assert.equal(v.compartidos.length, 2); assert.equal(v.otra.textContent, 'Compartir');
});

test('sin compartir archivos (dentro de algunas apps, o en computadora): descarga normal y nada más', async () => {
  for (const o of [{ ua: ANDROID }, { ua: IPHONE }, { ua: COMPU, share: [], tactil: false, puntos: 0 }]) {
    const v = ventana(o); assert.deepEqual([v.baja.textContent, v.baja.href, v.baja.hidden, v.otra.hidden], ['Guardar video', '/d/3', false, true], o.ua);
    assert.equal(await v.toca(v.baja), 'liga', o.ua); assert.equal(v.pedidas.length, 0);
  }
  const v = ventana({ share: [] }); v.g.pinta({ ...foto, adelanto: {} }, '/d/4'); assert.deepEqual([v.baja.hidden, v.otra.hidden, v.copia.hidden], [true, true, false], 'sin su video todavía no hay qué guardar');
});

test('copiar: el texto tal cual, con portapapeles o a la antigua, y lo confirma', async () => {
  const texto = '¡Hoy hay café!\n\nVen por el tuyo 😀\n#Mérida #Café', x = { ...video, texto };
  const bien = ventana({ escribe: async () => {} }), negado = ventana({ escribe: async () => { throw error('NotAllowedError'); } }), viejo = ventana({}), nada = ventana({ copiaVieja: false });
  for (const v of [bien, negado, viejo]) { v.g.pinta(x, '/d/3'); await v.copia.onclick(); assert.deepEqual(v.copiados, [texto]); assert.equal(v.dice.textContent, 'Texto copiado'); assert.equal(v.campos.length, 0, 'no deja el campo'); }
  assert.equal(viejo.foco, viejo.copia, 'el foco regresa al botón');
  await nada.copia.onclick(); assert.match(nada.dice.textContent, /No se pudo copiar/);
  x.texto = 'Corregido'; await bien.copia.onclick(); assert.equal(bien.copiados[1], 'Corregido', 'si lo corrigen con la ventana abierta, copia el que quedó');
});
