// Regla dura (30-dic-2026): un dominio asignado a un sitio siempre queda con su certificado, y no se anuncia ni se usa en
// ligas antes de comprobarlo. Aquí, la parte de la API; el pedido y la revisión se prueban en dominios/test.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PG = process.env.PRUEBAS_PG_URL;
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');

test('ningún otro archivo le pone el dominio a un sitio: todo pasa por dominio/certificados.js', () => {
  const malos = [];
  const ver = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) { ver(p); continue; }
    if (!/\.m?js$/.test(f.name) || p.endsWith(path.join('dominio', 'certificados.js'))) continue;
    const s = fs.readFileSync(p, 'utf8');
    if (/UPDATE sitios_vivos SET(?:(?!WHERE)[^`])*\bdominio\s*=/i.test(s) || /INSERT INTO sitios_vivos\s*\([^)]*\bdominio\b/i.test(s)) malos.push(path.relative(SRC, p));
    if (/asignarDominio\(\{[^}]*modo: 'vivo'/.test(s)) malos.push(`${path.relative(SRC, p)} (asignarDominio)`);
  } };
  ver(SRC);
  assert.deepEqual(malos, []);
});

test('el dominio se usa y se anuncia hasta que su certificado quedó', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('certs');
  Object.assign(process.env, { NODE_ENV: 'test', DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, PUBLIC_URL: 'https://api.prueba', DOMINIOS_API_KEY: 'x', DOMINIOS_URL: 'http://dominios.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  const pedidos = []; let trabajo = null;
  globalThis.fetch = async (url, o = {}) => {
    const x = String(url);
    if (x.startsWith('http://dominios.prueba')) {
      pedidos.push({ ruta: x.slice(22), cuerpo: o.body ? JSON.parse(o.body) : null });
      if (x.includes('/v1/certificados')) return new Response(JSON.stringify({ dominios: [], alertas: [] }));
      return new Response(JSON.stringify(trabajo || { error: 'sin trabajos' }), { status: trabajo ? 200 : 404 });
    }
    throw new Error(`sin red: ${x}`);
  };
  await edb.migrar();
  const S = await import('../src/panel/sitios.js'), C = await import('../src/dominio/certificados.js'), D = await import('../src/entrevista/dominio.js');
  await S.migrarPanel(); await (await import('../src/generador/dominios.js')).asignarDominio({ dominio: 'chat.prueba.mx', modo: 'chat' });
  const opcion = { etiqueta: 'A', letra: 'A', nombre: 'Uno', url: '', paleta: { bg: '#fff', fg: '#111', primary: '#123', secondary: '#345', muted: '#eee', accent: '#a30' }, tipografia: { titulos: 'Inter', cuerpo: 'Inter' } };
  const crear = async (tecnico = {}) => {
    const id = crypto.randomUUID();
    await edb.crear({ id, usuario_id: `u-${id.slice(0, 8)}`, canal: 'web' });
    await edb.guardar(id, { estado: 'completada', brief: { negocio: { nombre: `Casa ${id.slice(0, 4)}`, arquetipo: 'servicios' }, tecnico, marca: { propuestas: { estado: 'elegida', elegido: 'A', opciones: [opcion] } } } });
    const e = await edb.obtener(id); return { id, e, sv: await S.crearSitioVivo(e, {}) };
  };
  const sitio = async (id) => (await edb.q('SELECT * FROM sitios_vivos WHERE entrevista_id=$1', [id])).rows[0];
  const avisos = async (id) => (await edb.q('SELECT texto FROM avisos WHERE entrevista_id=$1 ORDER BY id', [id])).rows.map((x) => x.texto);

  const a = await crear();
  await C.ponerDominioEnSitio({ sv: a.sv, entrevista: a.e, dominio: 'https://www.uno.mx/' });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(pedidos.at(-1), { ruta: '/v1/certificados', cuerpo: { dominios: ['uno.mx'], ya: true } }, 'se revisa en cuanto se asigna');
  assert.equal((await sitio(a.id)).dominio, null);
  assert.match(S.urlPublica(await sitio(a.id), { previa: false }), /\/s\//, 'mientras, sus ligas son las de siempre');

  const vistos = [], alertas = [], vistasA = [];
  const cron = (listos, al = []) => C.cronCertificados({ configurada: () => true, avisar: async (...x) => alertas.push(x), vistas: async (h) => vistasA.push(...h), pedir: async (l) => { vistos.push(l); return { dominios: l.map((d) => ({ dominio: d, listo: listos.includes(d), hosts: [{ host: d, estado: listos.includes(d) ? 'listo' : 'pedido' }] })), alertas: al }; } });
  await cron([]);
  assert.deepEqual(vistos.at(-1), ['chat.prueba.mx', 'uno.mx']); assert.equal((await sitio(a.id)).dominio, null); assert.equal(alertas.length, 0);
  await cron(['uno.mx'], [{ host: 'www.tres.mx', dominio: 'tres.mx', estado: 'pedido', intentos: 3, error: 'x' }]);
  assert.equal((await sitio(a.id)).dominio, 'uno.mx'); assert.equal(S.urlPublica(await sitio(a.id)), 'https://uno.mx/');
  assert.equal(alertas.length, 1); assert.match(alertas[0][1], /www\.tres\.mx: no se ha logrado su certificado; se pidió 3 veces/); assert.deepEqual(vistasA, ['www.tres.mx']);

  // Cambia de dominio: el de antes sigue hasta que el nuevo quede, y ya no regresa.
  await C.ponerDominioEnSitio({ sv: await sitio(a.id), entrevista: a.e, dominio: 'dos.mx' });
  await cron(['uno.mx']); assert.equal((await sitio(a.id)).dominio, 'uno.mx');
  await cron(['uno.mx', 'dos.mx']); assert.equal((await sitio(a.id)).dominio, 'dos.mx');
  await cron(['uno.mx', 'dos.mx']); assert.equal((await sitio(a.id)).dominio, 'dos.mx');

  // Uno que se quedó a medias y luego eligió otro: el primero ya no se le pone aunque después sí quede.
  await C.ponerDominioEnSitio({ sv: await sitio(a.id), entrevista: a.e, dominio: 'medias.mx' }); await C.ponerDominioEnSitio({ sv: await sitio(a.id), entrevista: a.e, dominio: 'final.mx' });
  await cron(['final.mx']); await cron(['medias.mx', 'final.mx']); assert.equal((await sitio(a.id)).dominio, 'final.mx');
  await C.ponerDominioEnSitio({ sv: await sitio(a.id), entrevista: a.e, dominio: 'dos.mx' }); await cron(['dos.mx']);

  // El mismo dominio en dos sitios: no se lo quita al primero.
  const b = await crear(); await assert.rejects(C.ponerDominioEnSitio({ sv: b.sv, entrevista: b.e, dominio: 'dos.mx' }), /ya es de otro sitio/);
  await cron(['dos.mx']); assert.equal((await sitio(b.id)).dominio, null); assert.equal((await sitio(a.id)).dominio, 'dos.mx');

  // Dominio propio por el chat: no se anuncia mientras espera su certificado; si falta www, se pide solo ese registro, una vez.
  const c = await crear({ dominio_flujo: { modo: 'propio', dominio: 'cuatro.mx', estado: 'conectando', desde: new Date().toISOString(), conectando_desde: new Date().toISOString() } });
  await C.ponerDominioEnSitio({ sv: c.sv, entrevista: c.e, dominio: 'cuatro.mx' });
  trabajo = { estado: 'espera_certificado', resultado: {} }; await D.cronDominiosPropios(); assert.deepEqual(await avisos(c.id), []);
  trabajo = { estado: 'espera_certificado', resultado: { falta_www: true } }; await D.cronDominiosPropios(); await D.cronDominiosPropios();
  const v = await avisos(c.id); assert.equal(v.length, 1); assert.match(v[0], /\*CNAME\*, con nombre \*www\* y valor \*cuatro\.mx\*/); assert.doesNotMatch(v[0], /ya se ve|🎉/);
  assert.equal((await sitio(c.id)).dominio, null);
  // Si ya pagó, no se queda esperando: su página sale en nuestra dirección mientras.
  const EN = await import('../src/entrevista/entrega.js');
  await EN.cronEntregas(); assert.equal((await sitio(c.id)).url_publica, null, 'sin pago no se publica');
  await edb.q(`UPDATE entrevistas SET brief=brief||'{"pago_pagina":{"estado":"pagado","fuente":"stripe"}}'::jsonb WHERE id=$1`, [c.id]);
  await EN.cronEntregas(); assert.match((await sitio(c.id)).url_publica || '', /\/s\//); assert.equal((await sitio(c.id)).dominio, null);
  trabajo = { estado: 'listo', resultado: { url: 'https://cuatro.mx/' } }; await D.cronDominiosPropios();
  assert.equal((await sitio(c.id)).dominio, 'cuatro.mx'); assert.match((await avisos(c.id)).at(-1), /Tu página ya se ve en tu dirección/);
  assert.equal((await edb.obtener(c.id)).brief.tecnico.dominio_flujo.estado, 'lista');

  // El equipo le puso otra dirección mientras se conectaba la que pidió: no se anuncia la de antes.
  const d = await crear({ dominio_flujo: { modo: 'propio', dominio: 'cinco.mx', estado: 'conectando', desde: new Date().toISOString() } });
  await C.ponerDominioEnSitio({ sv: d.sv, entrevista: d.e, dominio: 'cinco.mx' }); await C.ponerDominioEnSitio({ sv: d.sv, entrevista: d.e, dominio: 'seis.mx' });
  await D.cronDominiosPropios(); assert.deepEqual(await avisos(d.id), []); assert.equal((await sitio(d.id)).dominio, null);
});
