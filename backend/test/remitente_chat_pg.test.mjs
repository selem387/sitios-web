// De punta a punta con Postgres real (PRUEBAS_PG_URL; en CI hay uno): la operadora escribe su correo de envío en el chat
// de revisión, le llega el código, lo escribe y queda validado, sin que la IA intervenga. Un mensaje normal sí va a la IA
// y ella ve en el ESTADO su correo de envío.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const PG = process.env.PRUEBAS_PG_URL;
test('chat de revisión: correo de envío y código de punta a punta', { skip: !PG && 'sin PRUEBAS_PG_URL' }, async () => {
  const base = await (await import('./ayuda/pg.mjs')).basePropia('chat');
  process.env.DATABASE_URL = base.url;
  process.env.PROSPECCION_DATABASE_URL = base.url;
  process.env.ENTREVISTA_DB = `${base.db}_entrevista`;
  const pg = (await import('pg')).default;
  const pool = new pg.Pool({ connectionString: base.url, max: 2 });
  const q = (s, p = []) => pool.query(s, p);
  await q(`CREATE SCHEMA prospeccion`);
  await q(`CREATE TABLE prospeccion.negocios (id serial PRIMARY KEY, folio text UNIQUE, nombre text, correo text, telefono text, giro text, estado text, creado timestamptz DEFAULT now())`);
  const edb = await import('../src/entrevista/db.js');
  const { procesarOperadora } = await import('../src/prospectos/agente_operadora.js');
  const R = await import('../src/prospectos/remitente.js');
  const pdb = await import('../src/prospectos/db.js');
  try {
    await edb.migrar();
    await (await import('../src/prospectos/operadora.js')).migrarOperadora();
    const n = (await q(`INSERT INTO prospeccion.negocios (folio, nombre, correo, giro) VALUES ('ppp111','Tacos Prueba','contacto@tacos.mx','restaurante') RETURNING *`)).rows[0];
    const usuario = `prueba-op-${crypto.randomUUID().slice(0, 8)}`;
    await edb.q(`INSERT INTO entrevistas (id, usuario_id, canal, metadata, estado) VALUES ($1,$2,'chat',$3,'en_curso')`,
      [crypto.randomUUID(), usuario, JSON.stringify({ motor: 'operadora', prospecto: { negocio_id: n.id } })]);
    const cuenta = { email: 'intiviso.lab@gmail.com' };
    const mandados = [];
    const llamadas = [];
    const deps = {
      llamar: async (x) => { llamadas.push(x); return { content: [{ type: 'text', text: JSON.stringify({ acciones: [], mensaje: 'Va.', botones: [] }) }] }; },
      remitente: { mx: async () => true, enviar: async (c, k) => { mandados.push([c, k]); return { entregado: true }; }, alValidar: async () => ({ dominio: false, enviados: 0 }) },
    };
    let r = await procesarOperadora({ usuario_id: usuario, texto: 'jessica@hotmail.com', cuenta }, deps);
    assert.match(r.respuestas[0], /No puede ser de Gmail, Hotmail/);
    r = await procesarOperadora({ usuario_id: usuario, texto: 'jessica@intiviso.com', cuenta }, deps);
    assert.match(r.respuestas[0], /Te mandé un código de 6 dígitos a jessica@intiviso\.com/);
    assert.equal(mandados.length, 1);
    assert.equal(llamadas.length, 0, 'la IA no interviene en el registro');
    r = await procesarOperadora({ usuario_id: usuario, texto: mandados[0][1], cuenta }, deps);
    assert.match(r.respuestas[0], /jessica@intiviso\.com quedó validado como tu correo de envío/);
    const rem = await R.remitenteDe('intiviso.lab@gmail.com');
    assert.equal(rem.correo, 'jessica@intiviso.com');
    // Lo demás sigue yendo a la IA, que ve su correo de envío.
    r = await procesarOperadora({ usuario_id: usuario, texto: 'cámbiale el color a la 1', cuenta }, deps);
    assert.equal(llamadas.length, 1);
    assert.match(JSON.stringify(llamadas[0].messages), /"correo_envio\\?":\\?"jessica@intiviso\.com/);
    assert.equal(r.respuestas[0], 'Va.');
    // Quedó en la plática de la sesión.
    const e = await edb.ultima(usuario);
    const hist = (await edb.ultimosMensajes(e.id, 20)).map((m) => m.contenido).join('\n');
    assert.match(hist, /quedó validado/);
  } finally {
    await pool.end();
    // La base se queda (prueba_chat_*): los pools de la app siguen conectados hasta quedar inactivos y borrarla a la
    // fuerza los rompe. En CI el Postgres es desechable.
  }
});
