// Revisión automática de propuestas (12-dic-2026): lo que se decide en código, sin base, sin red y sin modelo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarRelleno, textoVisible, veredictoOpcion, veredictoProspecto, revisarOpcion, REGLAS, bloqueCorreo } from '../src/prospectos/revision_auto.js';

const cumpleTodo = () => ({ reglas: Object.fromEntries(REGLAS.map(([k]) => [k, { estado: 'cumple' }])), roto: [], resumen: 'Se ve bien' });

test('el texto de relleno visible se detecta; el de scripts y estilos no', () => {
  assert.deepEqual(buscarRelleno('<h1>Tacos Don Pepe</h1><script>var x = undefined; // {{a}}</script><style>.a{}</style>'), []);
  assert.ok(buscarRelleno('<p>Horario: undefined</p>').some((m) => /undefined/.test(m)));
  assert.ok(buscarRelleno('<p>Lorem ipsum dolor sit amet</p>').some((m) => /lorem/.test(m)));
  assert.ok(buscarRelleno('<h2>{{nombre}}</h2>').some((m) => /variable/.test(m)));
  assert.ok(buscarRelleno('<img src="" alt="x">').some((m) => /imagen sin archivo/.test(m)));
  assert.equal(textoVisible('<p>Hola&nbsp;&amp; adiós</p>'), 'Hola & adiós');
});

test('datos que faltan no hacen fallar: no_aplica cuenta como bien', () => {
  const ia = cumpleTodo();
  ia.reglas.confianza = { estado: 'no_aplica', motivo: 'no hay horario ni dirección' };
  ia.reglas.imagenes = { estado: 'no_aplica' };
  assert.deepEqual(veredictoOpcion({ ia }), { ok: true, motivos: [] });
});

test('una regla que falla, algo roto, una falla técnica o sin IA → no pasa', () => {
  const ia = cumpleTodo();
  ia.reglas.celular = { estado: 'falla', motivo: 'el botón se sale de la pantalla' };
  const v = veredictoOpcion({ ia });
  assert.equal(v.ok, false);
  assert.match(v.motivos[0], /celular: el botón se sale/);
  assert.equal(veredictoOpcion({ ia: { ...cumpleTodo(), roto: ['tarjeta vacía en servicios'] } }).ok, false);
  assert.equal(veredictoOpcion({ ia: cumpleTodo(), tecnicas: ['celular: foto rota: a.jpg'] }).ok, false);
  assert.equal(veredictoOpcion({ ia: null }).ok, false);
});

test('prospecto: aprobado con al menos 3 que pasan; las demás se ocultan', () => {
  const ops = [1, 2, 3, 4, 5].map((numero) => ({ numero, ok: numero !== 2 && numero !== 5, motivos: numero === 2 || numero === 5 ? ['x'] : [] }));
  const v = veredictoProspecto(ops, { minimo: 3 });
  assert.equal(v.veredicto, 'aprobada');
  assert.deepEqual(v.ocultar, [2, 5]);
  const malo = veredictoProspecto(ops.map((o) => ({ ...o, ok: o.numero === 1 })), { minimo: 3 });
  assert.equal(malo.veredicto, 'dudosa');
  assert.deepEqual(malo.ocultar, []);
  assert.equal(malo.motivos.length, 4);
  // Con menos propuestas buenas que el mínimo no se aprueba, aunque pasen todas (Sebastián: por lo menos 4).
  assert.equal(veredictoProspecto([{ numero: 1, ok: true, motivos: [] }, { numero: 2, ok: true, motivos: [] }], { minimo: 3 }).veredicto, 'dudosa');
  const cuatro = [1, 2, 3, 4, 5, 6].map((numero) => ({ numero, ok: numero <= 4, motivos: numero <= 4 ? [] : ['x'] }));
  assert.equal(veredictoProspecto(cuatro).veredicto, 'aprobada');
  assert.equal(veredictoProspecto(cuatro.map((o) => ({ ...o, ok: o.numero <= 3 }))).veredicto, 'dudosa');
  assert.equal(veredictoProspecto([], { minimo: 3 }).veredicto, 'dudosa');
});

test('revisarOpcion junta capturas, medición, relleno e IA', async () => {
  let vistas = [];
  const r = await revisarOpcion({ token: 'tok', nombre: 'Café Luna', giro: 'cafetería' }, { numero: 2, letra: 'B', url: 'https://x/propuestas/tok/B.html' }, {
    leer: async () => '<h1>Café Luna</h1><p>Horario: null</p>',
    capturas: async (url, ancho, tramos) => Array.from({ length: tramos }, (_, k) => `https://img/${ancho}-${k}.png`),
    objetivas: async () => ({ problemas: ['celular: texto chico (14px)', 'computadora: foto rota: a.jpg'] }),
    pedir: async ({ contenido }) => { vistas = contenido.filter((c) => c.type === 'image'); return { data: cumpleTodo() }; },
  });
  assert.equal(vistas.length, 5);
  assert.equal(r.ok, false);
  assert.ok(r.motivos.some((m) => /foto rota/.test(m)));
  assert.ok(!r.motivos.some((m) => /texto chico/.test(m)), 'solo cuentan las fallas técnicas medidas');
  assert.ok(r.motivos.some((m) => /null/.test(m)));
});

test('el correo de la operadora lleva el resultado de la IA', () => {
  const h = bloqueCorreo({ veredicto: 'dudosa', buenas: 1, total: 6, motivos: ['Propuesta 2: celular: <texto> encimado'] });
  assert.match(h, /1 de 6/);
  assert.match(h, /&lt;texto&gt;/);
  assert.equal(bloqueCorreo(null), '');
});

test('conteo de reglas que fallan y lote configurable', async () => {
  const { conteoReglas, loteConfigurado, LOTE_ACTUAL } = await import('../src/prospectos/revision_auto.js');
  const ia = cumpleTodo();
  const rev = { opciones: [
    { ok: true, reglas: ia.reglas, motivos: [] },
    { ok: false, reglas: { ...ia.reglas, celular: { estado: 'falla' }, jerarquia: { estado: 'falla' } }, motivos: ['se ve la palabra "undefined" (dato vacío)', 'roto: tarjeta vacía'] },
    { ok: false, reglas: { ...ia.reglas, celular: { estado: 'falla' } }, motivos: ['celular: foto rota en x'] },
  ] };
  assert.deepEqual(conteoReglas(rev), { celular: 2, jerarquia: 1, relleno: 1, roto: 1, tecnica: 1 });
  const antes = process.env.PROSPECCION_LOTE_REVISION;
  delete process.env.PROSPECCION_LOTE_REVISION;
  assert.deepEqual(loteConfigurado(), LOTE_ACTUAL);
  process.env.PROSPECCION_LOTE_REVISION = 'todas:900';
  assert.deepEqual(loteConfigurado(), { nombre: 'todas', limite: 900 });
  process.env.PROSPECCION_LOTE_REVISION = '0';
  assert.equal(loteConfigurado(), null);
  if (antes === undefined) delete process.env.PROSPECCION_LOTE_REVISION; else process.env.PROSPECCION_LOTE_REVISION = antes;
});

test('al generar, el relleno visible también se detecta (mismo detector)', async () => {
  const V = await import('../src/generador/revision_visual.js');
  const A = await import('../src/prospectos/revision_auto.js');
  assert.equal(V.buscarRelleno, A.buscarRelleno);
  assert.ok(V.buscarRelleno('<p>Teléfono: null</p>').length);
});

test('el "Ejemplo ilustrativo" del generador (falta el dato) no cuenta como relleno', async () => {
  const { buscarRelleno } = await import('../src/prospectos/revision_auto.js');
  assert.deepEqual(buscarRelleno('<p>Ejemplo ilustrativo: aquí va la descripción de tu platillo.</p>'), []);
  assert.ok(buscarRelleno('<p>Aquí va la descripción del servicio</p>').length);
});

test('iconos de redes en un renglón y letra legible: se agregan una sola vez a las propuestas guardadas', async () => {
  const fs = await import('node:fs/promises'); const os = await import('node:os'); const path = await import('node:path');
  const { redesEnLineaEnArchivos } = await import('../src/prospectos/revision_auto.js');
  const { enlacesRedes } = await import('../src/generador/iconos_redes.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'redes-'));
  await fs.mkdir(path.join(dir, 'tok'));
  await fs.writeFile(path.join(dir, 'tok', 'A.html'), `<html><head></head><body><p class="rs">${enlacesRedes([])}</p></body></html>`);
  await fs.writeFile(path.join(dir, 'tok', 'B.html'), '<html><head></head><body>sin redes</body></html>');
  assert.equal(await redesEnLineaEnArchivos(dir), 2); // A: redes y letra; B: solo letra legible
  assert.equal(await redesEnLineaEnArchivos(dir), 0);
  assert.match(await fs.readFile(path.join(dir, 'tok', 'A.html'), 'utf8'), /id="redes-linea"[\s\S]*flex-wrap:nowrap/);
});

test('letra legible: el piso se agrega una vez y antes de </body>', async () => {
  const { conLetraLegible } = await import('../src/generador/legibilidad.js');
  const h = conLetraLegible('<html><head></head><body><p>hola</p></body></html>');
  assert.match(h, /id="letra-legible"[\s\S]*<\/script><\/body>/);
  assert.equal(conLetraLegible(h), h);
});

test('letra legible: también en páginas sin </body>', async () => {
  const { conLetraLegible } = await import('../src/generador/legibilidad.js');
  const h = conLetraLegible('<!doctype html><html lang="es"><head></head><body><p>hola</p>');
  assert.match(h, /<p>hola<\/p><script id="letra-legible">/);
  assert.equal(conLetraLegible(h), h);
});

// 14-dic-2026 (Café La Habana): sus fotos se cambiaron por el logo y la revisión la daba por buena.
test('una propuesta sin las fotos del negocio no pasa la revisión', async () => {
  const { revisarFotos } = await import('../src/prospectos/revision_auto.js');
  const base = 'https://websites.timewins.ai/chat/archivos/';
  const fotos = ['a.jpg', 'b.jpg', 'rec-c.jpg', 'd.jpg'].map((f) => base + f);
  const logo = `${base}logo-wykczb.png`;
  const conFotos = `<header><img src="${logo}"></header><img src="${base}a.jpg"><div style="background-image:url('${base}rec-c.jpg')"></div><img src="${base}b.jpg">`;
  assert.deepEqual(revisarFotos(conFotos, { fotos, logo }), []);
  const soloLogo = `<header><img src="${logo}"></header>${`<img src="${logo}">`.repeat(7)}`;
  const m = revisarFotos(soloLogo, { fotos, logo });
  assert.ok(m.some((x) => /sin fotos del negocio: tiene 4/.test(x)));
  assert.ok(m.some((x) => /el logo se repite 8 veces/.test(x)));
  assert.ok(revisarFotos(`<img src="${base}a.jpg">`, { fotos, logo }).some((x) => /casi sin fotos/.test(x)));
  // Sin fotos del negocio no se exige nada (lo que falta no hace fallar).
  assert.deepEqual(revisarFotos('<h1>Hola</h1>', { fotos: [] }), []);
  // En revisarOpcion cuenta como falla aunque la IA diga que todo cumple.
  const r = await revisarOpcion({ token: 'tok', nombre: 'Café La Habana', logo_url: logo }, { numero: 6, letra: 'AG', url: 'https://x/p/6' }, {
    leer: async () => soloLogo, fotos,
    capturas: async (url, ancho, tramos) => Array.from({ length: tramos }, (_, k) => `https://img/${ancho}-${k}.png`),
    objetivas: async () => ({ problemas: [] }),
    pedir: async () => ({ data: cumpleTodo() }),
  });
  assert.equal(r.ok, false);
  assert.ok(r.motivos.some((x) => /sin fotos del negocio/.test(x)));
});

test('lo que Google enseña en su propio mapa no hace fallar a una página; algo encima del mapa, sí', async () => {
  const { soloMapaDeGoogle } = await import('../src/prospectos/revision_auto.js');
  for (const t of ['Google Maps muestra nombres de otros negocios', 'En el mapa se cortan los nombres de los vecinos', 'La tarjeta de Google corta un nombre en el mapa']) assert.ok(soloMapaDeGoogle(t), t);
  for (const t of ['El botón tapa el mapa', 'El mapa se sale de la pantalla', 'El nombre se corta en el celular', 'El mapa se ve vacío', 'Las tarjetas de servicios están vacías; el mapa carga bien', 'El menú está cortado en celular y el mapa también', 'El WhatsApp flotante cubre el mapa', 'El mapa se corta por el borde derecho', 'El mapa muestra otros negocios y el título está cortado', 'El mapa está mal']) assert.ok(!soloMapaDeGoogle(t), t);
});

test('lo que corta el borde de una captura no cuenta como falla; lo demás sí', async () => {
  const { soloBordeDeCaptura } = await import('../src/prospectos/revision_auto.js');
  assert.ok(soloBordeDeCaptura("En el tramo 3 del celular, el título aparece parcialmente cortado por el borde superior"));
  for (const t of ['En el tramo 3 el título aparece cortado por el borde derecho', 'En el tramo 2 el título aparece cortado por el borde superior y el botón tapa el texto', 'El título aparece cortado por el borde superior', 'En el tramo 3 el mapa sale cortado por el borde inferior']) assert.ok(!soloBordeDeCaptura(t), t);
});
