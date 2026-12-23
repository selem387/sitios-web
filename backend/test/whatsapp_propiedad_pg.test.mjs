// Botón de WhatsApp en la ficha de cada propiedad (23-dic-2026, pedido de Sebastián): la página servida de verdad, con el
// número de cada asesor. Con Postgres real (PRUEBAS_PG_URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PG = process.env.PRUEBAS_PG_URL;
const boton = (h) => { const m = h.match(/<a class="wa-ficha" href="([^"]+)"/); return m && new URL(m[1].replace(/&amp;/g, '&')); };

test('ficha de propiedad: botón con el número de cada asesor y el nombre de la propiedad', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('waprop');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'waprop-'));
  Object.assign(process.env, { DATABASE_URL: base.url, ENTREVISTA_DB: `${base.db}_entrevista`, DATA_DIR: dir, PUBLIC_URL: 'https://api.prueba' });
  const edb = await import('../src/entrevista/db.js');
  const S = await import('../src/panel/sitios.js');
  const P = await import('../src/panel/propiedades.js');
  const { ponerWhatsapp } = await import('../src/semillas/index.js');
  const { registerPanelRoutes } = await import('../src/panel/index.js');
  const { Hono } = await import('hono');
  try {
    await edb.migrar();
    const app = new Hono();
    registerPanelRoutes(app, (fn) => fn);
    const asesor = async (nombre) => {
      const id = crypto.randomUUID();
      await edb.crear({ id, usuario_id: `u-${nombre}`, canal: 'web' });
      const opcion = { etiqueta: 'A', letra: 'A', paleta: { bg: '#fff', fg: '#111', primary: '#1E3A8A' }, tipografia: { titulos: 'Playfair Display', cuerpo: 'Montserrat' } };
      await edb.guardar(id, { brief: { negocio: { nombre, arquetipo: 'inmobiliaria' }, contacto: { email: `hola@${nombre}.test` }, marca: { propuestas: { elegido: 'A', opciones: [opcion] } } } });
      let sv = await S.crearSitioVivo(await edb.obtener(id), {});
      await edb.q(`UPDATE sitios_vivos SET contenido = contenido || '{"plantilla_propia":"angelesalatorre"}' WHERE id=$1`, [sv.id]);
      sv = await S.porId(sv.id);
      return { sv, e: await edb.obtener(id) };
    };
    const abrir = async (sv, p) => { const r = await app.request(`/s/${sv.slug}/propiedad/${p.slug}`); assert.equal(r.status, 200); return r.text(); };

    const a = await asesor('ana'), b = await asesor('beto');
    const casa = await P.crear(a.sv.id, { titulo: 'Casa en Chelem', clave: 'IA-1', precio: 1500000 });
    const depto = await P.crear(a.sv.id, { titulo: 'Depto en renta', clave: 'IA-2', operacion: 'renta', precio: 9000 });
    const lote = await P.crear(b.sv.id, { titulo: 'Lote en Ucú', clave: 'IA-3' });

    assert.equal(boton(await abrir(a.sv, casa)), null, 'sin número no hay botón');

    // Número sembrado: queda en Contacto del panel sin perder el correo, y solo se aplica una vez.
    assert.equal(await ponerWhatsapp(a.sv, a.e, '529991112233'), '529991112233');
    let sv = await S.porId(a.sv.id);
    assert.equal(S.contenidoActual(a.e, sv).contacto.whatsapp, '529991112233');
    assert.equal(S.contenidoActual(a.e, sv).contacto.email, 'hola@ana.test');
    assert.equal(sv.contenido.plantilla_propia, 'angelesalatorre');
    assert.equal(await ponerWhatsapp(sv, a.e, '529991112233'), null);

    for (const p of [casa, depto]) {
      const l = boton(await abrir(sv, p));
      assert.equal(l.pathname, '/529991112233');
      assert.ok(l.searchParams.get('text').includes(`"${p.datos.titulo}" (${p.datos.clave})`));
      assert.ok(l.searchParams.get('text').endsWith(`/propiedad/${p.slug}`));
    }

    // Lo que el asesor escribe en su panel manda, y no toca al otro asesor.
    const contacto = (n) => ({ ...S.contenidoActual(a.e, sv).contacto, whatsapp: n });
    sv = await S.guardarSeccion(sv, 'contacto', contacto('999 444 5566'));
    assert.equal(boton(await abrir(sv, casa)).pathname, '/529994445566');
    assert.equal(await ponerWhatsapp(sv, a.e, '529991112233'), null, 'reiniciar no pisa lo del panel');
    sv = await S.guardarSeccion(sv, 'contacto', contacto(''));
    assert.equal(boton(await abrir(sv, casa)), null, 'si lo borra, no queda un botón roto');
    assert.equal(boton(await abrir(b.sv, lote)), null);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }); // la base se queda: borrarla a la fuerza rompe los pools de la app
  }
});
