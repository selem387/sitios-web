// Las ideas calificadas dentro del mes de un negocio, con Postgres (PRUEBAS_PG_URL): apagadas todo sigue igual; encendidas se guardan y un
// reinicio no las vuelve a pedir. La IA está simulada; nada sale del servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APRUEBA } from './ayuda/revisor.mjs';

const PG = process.env.PRUEBAS_PG_URL;
test('Ideas calificadas en el mes', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async (t) => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('ideas');
  process.env.DATABASE_URL = base.url; process.env.PROSPECCION_DATABASE_URL = base.url; process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default, pool = new pg.Pool({ connectionString: base.url, max: 2 }), q = (s, p = []) => pool.query(s, p);
  await q('CREATE SCHEMA prospeccion');
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, place_id text NOT NULL UNIQUE, folio text NOT NULL UNIQUE, giro text NOT NULL, zona text NOT NULL, nombre text NOT NULL,
    tipo text, direccion text, telefono text, celular text, correo text, maps_url text, rating numeric, resenas int NOT NULL DEFAULT 0, redes jsonb, estado text NOT NULL DEFAULT 'nuevo', creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now())`);
  await (await import('../src/entrevista/db.js')).migrar();
  await (await import('../src/prospectos/negocios.js')).migrarNegocios();
  const G = await import('../src/mes/generar.js'), A = await import('../src/prospectos/automaticos.js'), { escribirConIdeas } = await import('../src/mes/ideas.js');
  t.after(async () => { await pool.end(); setTimeout(() => process.exit(), 300).unref(); });
  await q(`INSERT INTO prospeccion.negocios (place_id, folio, giro, zona, nombre, token) VALUES ('p1','aaaa11','restaurante','z','Nube Azul','tok1'), ('p2','bbbb11','restaurante','z','Nube Verde','tok2')`);

  const cosas = Array.from({ length: 40 }, (_, i) => `${'bcdfglmnpr'[i % 10]}${'aeio'[Math.floor(i / 10)]}${'tlmrsnpdcv'[i % 10]}ona`), letras = (n) => String(n).replace(/\d/g, (d) => 'qwertyuiop'[d]);
  const m = () => ({ nombre: 'Nube Azul', giro: 'Cafetería', giro_clave: 'restaurante', direccion: { ciudad: 'Mérida' }, whatsapp: '9991234567', redes: {}, logo: null, productos: cosas.map((nombre) => ({ nombre })), resenas: [], preguntas: [], publicaciones: [],
    fotos: Array.from({ length: 8 }, (_, i) => ({ id: String(i + 1), url: `https://x.mx/${i + 1}.jpg`, nombre: cosas[i], que: `${cosas[i]} servida` })) });
  const cuenta = { ideas: 0, siempre: 0, k: 0 };
  const pedir = async (o) => {
    if (o.schema.properties.ideas) { cuenta.ideas++; const ang = o.schema.properties.ideas.items.properties.angulo.enum, mitad = ang.includes('producto') ? 0 : 1;
      return { data: { ideas: cosas.map((c, i) => ({ angulo: ang[i % ang.length], tema: c, idea: `una de ${c} para llevar la plática`, concreto: c, cita: c, fotos: [] })).filter((_, i) => i % 2 === mitad) } }; }
    return { data: { publicaciones: [...o.contenido.matchAll(/^Idea (\d+)\. ángulo (\w+) \| tema: ([^|]+) \| .*?fuente\.cita: ([^|]+) \|/gm)].map(([, n, angulo, tema, cita]) => { const w = letras(cuenta.k++); return { idea: Number(n), angulo, tema: tema.trim(), fuente: { cita: cita.trim() },
      escenas: ['1', '2', '3'].map((foto, i) => ({ foto, pantalla: `Gancho ${w} ${'abc'[i]}`, voz: `Va ${w}` })), cta: { titulo: 'Ven', accion: 'Escríbenos', voz: 'Te esperamos.' }, texto: `${w} abre distinto para que ninguna empiece igual que otra y completa el largo que pide la revisión. #cafe` }; }) } };
  };
  let cayo = null, corta = Infinity; // al llegar a tantas se guarda y se cae: después de eso nadie más guarda, tampoco el otro carril
  const deps = { materialDe: async () => m(), catalogar: async (x) => x.fotos, ...APRUEBA, colores: async () => [],
    escribir: async (x, { cuantas, previas }) => { cuenta.siempre++; return { publicaciones: Array.from({ length: cuantas }, (_, i) => ({ angulo: 'producto', tema: `t${previas.length + i}`, fuente: { cita: 'x' }, texto: `Texto ${previas.length + i}`, escenas: ['1', '2'].map((foto) => ({ foto, pantalla: 'P', voz: 'v' })), cta: { titulo: 'a', accion: 'b', voz: 'c' } })) }; },
    escribirIdeas: (x, o) => escribirConIdeas(x, { ...o, pedir, comprueba: async (ps) => ({ buenas: ps, rechazos: [] }), alGuardar: async (l) => { if (corta === 0) { await cayo; throw new Error('se reinició'); } const aqui = l.length >= corta, va = o.alGuardar(l); if (aqui) { corta = 0; cayo = va; } await va; if (aqui) throw new Error('se reinició'); } }) };
  const fila = async (id) => (await q('SELECT * FROM prospeccion.meses WHERE id=$1', [id])).rows[0];

  await t.test('apagado (como llega): se escribe como siempre y no se pide ninguna idea', async () => {
    assert.equal((await A.interruptores({ fresco: true })).ideas, false);
    const id = (await G.encargar(1, { mes: '2027-02' })).id;
    await G.preparar(id, { deps, solo: 'guiones', log: () => {} });
    const f = await fila(id); assert.equal(f.publicaciones.length, 28); assert.equal(f.ideas, null); assert.deepEqual([cuenta.ideas, cuenta.siempre], [0, 1]);
  });
  await t.test('encendido: guarda las calificadas, y tras un reinicio sigue con las mismas', async () => {
    await A.cambiar('ideas', true);
    const id = (await G.encargar(2, { mes: '2027-01', flotante: true })).id;
    corta = 12; await assert.rejects(() => G.preparar(id, { deps, solo: 'guiones', log: () => {} }), /se reinició/);
    let f = await fila(id); const pedidas = cuenta.ideas, plan = f.ideas;
    assert.equal(plan.elegidas.length, 30); assert.ok(f.publicaciones.length >= 12 && f.publicaciones.length < 30); assert.ok(f.publicaciones.every((p) => p.idea.n));
    await new Promise((ok) => setTimeout(ok, 50)); corta = Infinity;
    await G.preparar(id, { deps, solo: 'guiones', log: () => {} });
    f = await fila(id); assert.equal(cuenta.ideas, pedidas, 'no propuso otra vez'); assert.equal(cuenta.siempre, 1);
    assert.equal(f.publicaciones.length, 30); assert.equal(f.estado, 'pendiente'); assert.deepEqual(f.ideas, plan);
    const ns = f.publicaciones.map((p) => p.idea.n); assert.equal(new Set(ns).size, 30); assert.ok(f.publicaciones.every((p) => p.formato && p.dia));
  });
  await t.test('un calendario ya escrito no cambia al encenderlo', async () => {
    const antes = (await q(`SELECT publicaciones FROM prospeccion.meses WHERE mes='2027-02'`)).rows[0].publicaciones, id = (await q(`SELECT id FROM prospeccion.meses WHERE mes='2027-02'`)).rows[0].id;
    await G.preparar(id, { deps, solo: 'guiones', log: () => {} });
    const quita = (l) => l.map(({ portada: _p, ...p }) => p); assert.deepEqual(quita((await fila(id)).publicaciones), quita(antes));
  });
  await t.test('si cambian las reglas de los guiones se califican de nuevo', async () => {
    const id = (await q(`SELECT id FROM prospeccion.meses WHERE mes='2027-01'`)).rows[0].id, antes = cuenta.ideas;
    await q('UPDATE prospeccion.meses SET guion_v=1, por_revisar=true WHERE id=$1', [id]);
    await G.preparar(id, { deps, solo: 'guiones', log: () => {} });
    assert.ok(cuenta.ideas > antes); assert.equal((await fila(id)).publicaciones.length, 30);
  });
});
