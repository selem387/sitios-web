// Calendarios de clientes que no vienen de Prospectos (calendario/clientes.js): La Trankera, enero de 2027.
process.env.NODE_ENV = 'test';
process.env.URL_CLIENTES = 'https://sitio.prueba';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
let base = null;
if (PG) { base = await (await import('./ayuda/pg.mjs')).basePropia('calclientes'); process.env.DATABASE_URL = base.url; process.env.ENTREVISTA_DB = base.db; }
const { Hono } = await import('hono');
const cal = await import('../src/calendario/index.js');
const K = await import('../src/calendario/clientes.js');
let operador = false;
const mira = async (c) => ({ operador, equipo: operador || c.req.query('eq') === '1' });
const app = new Hono();
cal.registerCalendarioRoutes(app, (h) => async (c) => { try { const r = await h(c); return r instanceof Response ? r : c.json(r); } catch (e) { return c.json({ error: e.message }, e.status || 500); } }, { mira, mismoSitio: () => true });
after(async () => { if (base) { const { poolFor } = await import('../src/db.js'); await poolFor(base.db).end().catch(() => {}); await base.borrar(); } setTimeout(() => process.exit(), 200).unref(); });

test('La Trankera: 30 publicaciones, del 2 al 31 de enero, con imagen, miniatura y texto', async () => {
  const d = cal.validar(await K.deCarpeta('latrankera', '2027-01'));
  assert.deepEqual(d.publicaciones.map((p) => p.dia), Array.from({ length: 30 }, (_, i) => i + 2));
  assert.equal(d.referencia, 'cliente:latrankera:2027-01'); assert.equal(d.negocio, 'La Trankera');
  for (const p of [...d.publicaciones.flatMap((p) => [p.imagen, p.mini]), d.logo]) {
    const r = await app.request(p.replace('https://sitio.prueba', '')); assert.equal(r.status, 200, p); assert.match(r.headers.get('content-type'), /^image\//);
  }
  // Los martes el restaurante descansa: ese día no se vende.
  for (const p of d.publicaciones.filter((x) => new Date(Date.UTC(2027, 0, x.dia)).getUTCDay() === 2)) { assert.match(p.texto, /descansamos/); assert.doesNotMatch(p.texto, /\$/); }
});

test('de la carpeta solo salen imágenes', async () => {
  for (const r of ['latrankera/2027-01.json', 'latrankera/..%2f..%2findex.js', '..%2f/02.jpg', 'latrankera/99.jpg', 'otro/02.jpg']) assert.equal((await app.request(`/calendario/clientes/${r}`)).status, 404, r);
});

test('el dueño aprueba sin ver planes; el equipo mira sin contar', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const [s] = await K.sembrar(), t = s.url.split('/').at(-1), pide = (r, b) => app.request(`/calendario/${t}/${r}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.match(s.url, /^https:\/\/sitio\.prueba\/calendario\/[\w-]{22}$/);
  const dueno = await (await app.request(`/calendario/${t}`)).text();
  assert.match(dueno, /Aprueba tus publicaciones de enero/); assert.match(dueno, /id="todas"/);
  for (const no of [/Elige tu plan/, /class="planes"/, /data-plan="/, /id="oferta"/, /Publicar mi enero/, /\$600|\$1,350|\$4,320/, /Vista del equipo/]) assert.doesNotMatch(dueno.replace(/<(script|style)>[^]*?<\/\1>/g, ''), no);
  for (const [, js] of dueno.matchAll(/<script>([^]*?)<\/script>/g)) new Function(js);

  // Equipo, por ?eq=1 o por su sesión: ve el resumen, no cuenta y no puede aprobar por él.
  for (const [q, op] of [['?eq=1', false], ['', true]]) {
    operador = op; const h = await (await app.request(`/calendario/${t}${q}`)).text();
    assert.match(h, /El dueño todavía no la abre/); assert.match(h, /Vio 0 de 30/); assert.doesNotMatch(h, /id="todas"|id="oferta"|data-plan="/);
    await pide(`evento${q}`, { tipo: 'abierto' }); await pide(`evento${q}`, { tipo: 'dia', dia: 2 }); assert.equal((await pide(`decidir${q}`, { dia: 2, que: 'aprobar' })).status, 403);
  }
  operador = false;
  let c = await cal.leer(t); assert.equal(c.abierto, null); assert.deepEqual(c.dias_vistos, []); assert.deepEqual(c.decisiones, {});

  // El dueño.
  await pide('evento', { tipo: 'abierto' }); await pide('evento', { tipo: 'dia', dia: 2 }); await pide('evento', { tipo: 'dia', dia: 3 });
  for (const b of [{ dia: 2, que: 'aprobar' }, { dia: 3, que: 'cambio', nota: 'Otra <b>foto</b>' }, { dia: 4, que: 'no' }, { dia: 5, que: 'texto', texto: 'Mi texto' }]) assert.equal((await pide('decidir', b)).status, 200);
  assert.equal((await pide('decidir', { dia: 1, que: 'aprobar' })).status, 400); assert.equal((await pide('decidir', { dia: 6, que: 'rehacer' })).status, 400);
  const eq = await (await app.request(`/calendario/${t}?eq=1`)).text();
  for (const x of ['La abrió por primera vez el ', 'Vio 2 de 30: 2, 3.', 'Aprobó 1: 2.', 'No quiere que salgan: 4.', 'Les cambió el texto: 5.', 'Pidió un cambio en la del 3: «Otra &lt;b&gt;foto&lt;/b&gt;»', 'Le faltan por decidir 27.']) assert.ok(eq.includes(x), x);
  assert.equal((await pide('decidir', { dia: 'todas', que: 'aprobar' })).status, 200);
  c = await cal.leer(t); assert.equal(Object.values(c.decisiones).filter((d) => d.estado === 'aprobada').length, 28); assert.equal(c.decisiones[3].estado, 'cambio');

  // Volver a arrancar no cambia la liga ni lo decidido.
  const [otra] = await K.sembrar(); assert.deepEqual([otra.url, otra.cambiaron], [s.url, []]); assert.deepEqual((await cal.leer(t)).decisiones, c.decisiones);
  // Y si una publicación cambia después de aprobada, esa vuelve a quedar por decidir.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cal-')); await fs.cp(path.join(K.DIR, 'latrankera'), path.join(dir, 'latrankera'), { recursive: true });
  const f = path.join(dir, 'latrankera', '2027-01.json'), j = JSON.parse(await fs.readFile(f, 'utf8')); j.publicaciones[0].texto += ' Nuevo.'; await fs.writeFile(f, JSON.stringify(j)); await fs.copyFile(path.join(dir, 'latrankera', '08.jpg'), path.join(dir, 'latrankera', '07.jpg'));
  await pide('decidir', { dia: 7, que: 'texto', texto: 'El 7 a mi modo' });
  // Si el arranque se corta a la mitad, al siguiente se completa.
  const { q: consulta } = await import('../src/entrevista/db.js'); let corta = true;
  await assert.rejects(K.sembrar({ dir, q: (sql, p) => { if (corta && /^INSERT INTO calendarios/.test(sql)) { corta = false; throw new Error('se cortó'); } return consulta(sql, p); } }), /se cortó/);
  assert.deepEqual((await K.sembrar({ dir }))[0].cambiaron, [2, 7]);
  c = await cal.leer(t); assert.equal(c.decisiones[2], undefined); assert.deepEqual(c.decisiones[7], { texto: 'El 7 a mi modo' }, 'solo cambió la foto: se queda su texto'); assert.equal(c.decisiones[8].estado, 'aprobada');

  // Cambiar el dominio no es cambiar las publicaciones.
  const { config } = await import('../src/config.js'); config.urlClientes = 'https://otro.prueba'; const [otroDominio] = await K.sembrar({ dir }); config.urlClientes = 'https://sitio.prueba';
  assert.deepEqual([otroDominio.cambiaron, otroDominio.url], [[], s.url.replace('sitio', 'otro')]); assert.equal((await cal.leer(t)).decisiones[8].estado, 'aprobada');

  // Aprobar no publica nada: lo que publica busca prospecto:<folio>:*.
  const { q } = await import('../src/entrevista/db.js'); assert.equal((await q("SELECT count(*)::int AS n FROM calendarios WHERE referencia LIKE 'prospecto:%'")).rows[0].n, 0); assert.ok(Object.values(c.decisiones).every((d) => !d.publicada_en));
  assert.equal((await app.request(`/calendario/${t}/listo`)).status, 404); assert.equal((await app.request(`/calendario/${t}/plan`)).status, 404);
});
